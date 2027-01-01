#!/usr/bin/env node
/* Claude als DM voor de rollenspel-app in dnd/ (Midden-aarde en andere settings; D&D 2024 of een ander spelsysteem).
   Lokaal hulpmiddel voor een Claude Code-sessie; draait via de Firebase CLI (al ingelogd).
   Opdrachten:
     status                              welke verhalen wachten op een beurt
     canon <cid> <id,id>                  enkele canon-documenten lezen
     context <cid> [--canon[=alles|id,id]] [--delta] [--stil]  alles wat de DM moet weten (canon alleen als index, tenzij --canon: regels en
                                          verhaal plus wat in beeld is; --canon=alles is alles); wacht het verhaal op Claude,
                                        dan zien de spelers "De DM is bezig" (niet bij --stil: alleen meekijken)
     prompt <cid>                        de volledige DM-systeemprompt van dit verhaal (spelregels, Stand-schema, uitvoerformaat) voor de setting en het spelsysteem van het verhaal
     apply <cid> <bestand.json> [--force] [--buiten-beurt]  schrijf de beurt terug naar de database (--force: meldingen over de inhoud negeren)
     retell <cid> <bestand.txt>          vervang alleen de tekst van de laatste vertelling (worpen, Stand en beurt blijven)
     summary <cid> <totRonde> <bestand>  bewaar een samenvatting
     summary-todo [cid] [--force]        welke samenvattingen zijn nodig (eerdere samenvatting, nieuwe berichten, schrijfregels)
     canon-put <cid> <id> <titel> <bestand> [--opening] [--keywords=a,b]
     log <cid> [--van=N] [--tot=M]       toon logboekregels met sleutel (voor opschonen)
     log-edit <cid> <bestand.json>        verwijder/vervang oude logregels: {"delete":[sleutels],"replace":[{"keys":[..],"fact":"..","inGameDate":".."}]}
     state-patch <cid> <bestand.json> [--nogmaals]  deep-merge in de Stand (lijsten vervangen, null verwijdert); "dmNotes" gaat naar de DM-notities
                                          (de missiekaart gaat ook zo: "missie", zie CLAUDE_DM.md; apply werkt hetzelfde via statePatch.missie)
     memory-add <cid> <tekst>            voeg een Herinnering toe
     level-up <cid> <speler|personage> <naarLevel> [notitie]  kondig een level-up aan: de speler doet hem zelf op het karakterblad (knop + stip)
     level-up-ack <cid> <speler|personage>  na verwerking in de Stand: haal de level-up-melding van het blad (en laat actieve companions meestijgen)
     companion-variant <cid> <CMP-id>     kies vóór de rekrutering de alternatieve uitwerking van een companion (record.variant)
     companion-level <cid> [level] [CMP-id,...]  laat companions meestijgen volgens hun progressie (standaard: actieve companions, naar het level van de PC's); HP, AC, hulpbronnen, features en de Stand
     table-set <cid> <bestand.json>      open/werk de Tafel der Draden bij: {open,phase,title,intro,cands:{"Naam":{role,demands,wants,fears,slotInfo:{reis:"..."}}}} (partyTable, zie M11)
     table-reply <cid> <bestand.json>    antwoorden van kandidaten op gesprekken: {replies:[{player,npc,text,done,summary}],dossier:[{npc,line}],phase,final:{npc:{slot,note}}}
     table-show <cid>                    toon gesprekken, keuzes en onthulling van de Tafel der Draden
     new <titel> [--from=<verhaal>]      maak een nieuw verhaal (standaard het canon-sjabloon, of de canon van --from; wereldsjabloon, DM-notities) waarvan Claude de opening speelt
     new <titel> --setting=<id> --party=Speler=personagesleutel[,..] [--start="startsituatie"]   idem in een andere setting (en dus mogelijk een ander spelsysteem); canon en regelreferentie komen uit de setting
   Geen geheimen in dit bestand: alleen het (openbare) projectnummer. */
"use strict";
const { spawnSync, spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const PROJECT = "kthulp-certamen";
const World = require("../world.js");
const Archive = require("../archive.js"); /* stukken: nieuwe markeren, lange tekst inkorten */
const Tracker = require("../tracker.js"); /* hulpbronnen, concentratie, death saves */
const Sturing = require("../sturing.js"); /* grenzen en feedback van de spelers */
const Stock = require("../voorraad.js"); /* aantallen in de inventory */
const Stats = require("../stats.js"); /* statistieken en ranglijsten (statePatch.stats.log.r<ronde>) */
const Missie = require("../missie.js"); /* missiekaart (statePatch.missie): controle en verloop */
function missieControle(patch, state, lib, force) {
  if (!patch || patch.missie === undefined) return;
  const r = Missie.check(patch, state, lib);
  r.warnings.forEach(w => console.log("let op (missie):", w));
  if (r.errors.length && !force) throw new Error("missiekaart ongeldig:\n- " + r.errors.join("\n- ") + "\nCorrigeer statePatch.missie en probeer opnieuw (niets is opgeslagen).");
}
const usedOf = chars => (pc, name) => { const c = vals(chars).find(x => x && x.name === pc); return c && Number((c.itemUse || {})[slug(name)]) || 0; };
const BattleMap = require("../battlemap.js"); /* gevechtskaart: controle en tekstweergave */
const MapData = require("../map-data.js"), MapLib = require("../map-lib.js");
let MAPL = null; /* kaartlaag van de setting van deze campagne (null = geen kaart) */
function buildMapLib(S) { const m = S.map; if (!m || m.enabled === false) return null; if (m.maps) return MapLib.make(m); return MapLib.make(MapLib.fromLegacy(MapData)); }
const PT = require("../partytable.js");
const Gasten = require("../gasten.js");
const Sprekers = require("../sprekers.js"); /* {{Naam}}-markeringen aan het begin van een alinea */
const Continu = require("../continu.js"); /* vaste feiten en continuïteitscontroles (gevangenen, plekken, datum, voorwerpen) */
const Taal = require("../taal.js"); /* goedkope taalcontrole op de vertelling (vertaalfouten, leestekens) */
const Delta = require("../ctxdelta.js"); /* context --delta: alleen wat veranderd is sinds de vorige lezing */
const Keuze = require("../canonkeuze.js"); /* welke canon-documenten vanzelf meekomen */
const Notities = require("../notities.js"); /* DM-notities in lagen voor de context (archief, ingekort, volledig) */

/* ---------- Firebase CLI ---------- */
/* Heel af en toe weigert de Firebase CLI de aanmelding terwijl de volgende aanroep gewoon werkt: dan één keer opnieuw.
   Bij een netwerkfout proberen we alleen lezen opnieuw (bij schrijven weten we niet of het is aangekomen). */
const AUTH_ERR = /credentials are no longer valid|Authentication Error/i, NET_ERR = /ETIMEDOUT|ECONNRESET|ENOTFOUND|EAI_AGAIN|socket hang up|fetch failed/i;
function fb(args) {
  const reading = /^database:get\b/.test(args);
  if (!reading) READ_CACHE.clear(); /* na een schrijfactie is het geheugen verouderd */
  const t0 = Date.now();
  const run = () => spawnSync("firebase " + args + " --project " + PROJECT, { shell: true, encoding: "utf8", maxBuffer: 1 << 28, env: require("./fb-cred.js").env() }); /* in de cloud: serviceaccount (fb-cred.js) */
  let r = run();
  if (r.status !== 0) { const why = String(r.stderr || "") + String(r.stdout || ""); if (AUTH_ERR.test(why) || (reading && NET_ERR.test(why))) { console.error("let op: firebase weigerde even; nog een keer geprobeerd."); r = run(); } }
  if (process.env.DM_TIJD) console.error("[tijd] " + String(Math.round((Date.now() - t0) / 100) / 10).padStart(5) + " s  " + args.slice(0, 90));
  if (r.status !== 0) throw new Error("firebase " + args.split(" ")[0] + " faalde: " + (r.stderr || r.stdout || "").trim().slice(0, 400));
  return r.stdout;
}
/* Eén firebase-aanroep kost seconden. Binnen één commando lezen we hetzelfde pad maar één keer (geheugen); elke schrijfactie leegt dat geheugen.
   Controles vlak voor het schrijven (race met de app) lezen met get(pad, null, true), nooit uit het geheugen. */
const READ_CACHE = new Map();
function get(p, extra, fresh) {
  const key = p + "\u0000" + (extra || "");
  let out = !fresh && READ_CACHE.has(key) ? READ_CACHE.get(key) : null;
  if (out === null && !fresh && !extra) out = fromParent(p);
  if (out === null) { out = fb("database:get \"" + p + "\"" + (extra ? " " + extra : "")).trim(); READ_CACHE.set(key, out); }
  if (!out || out === "null") return null;
  try { return JSON.parse(out); } catch (e) { throw new Error("Geen JSON van " + p + ": " + out.slice(0, 200)); }
}
/* een pad dat al als deel van een eerder gelezen bovenliggend pad binnen is (bijv. campaignIndex/{cid}/presence uit campaignIndex/{cid}) */
function fromParent(p) {
  const seg = p.split("/").filter(Boolean);
  for (let n = seg.length - 1; n >= 2; n--) {
    const raw = READ_CACHE.get("/" + seg.slice(0, n).join("/") + "\u0000"); if (raw === undefined) continue;
    let v; try { v = !raw || raw === "null" ? null : JSON.parse(raw); } catch (e) { return null; }
    for (let i = n; i < seg.length && v != null; i++) v = typeof v === "object" ? v[seg[i]] : null;
    return v == null ? "null" : JSON.stringify(v);
  }
  return null;
}
/* Alle firebase-aanroepen die een commando nodig heeft tegelijk starten (elke aanroep kost ±5 s opstarttijd, ongeacht de grootte); wat mislukt wordt later gewoon alsnog gelezen. */
function prefetch(list, max) {
  const queue = list.slice(), width = max || 8; /* niet alles tegelijk: elke firebase-aanroep is een eigen Node-proces */
  const one = ([p, extra]) => new Promise(res => {
    const key = p + "\u0000" + (extra || ""); if (READ_CACHE.has(key)) return res();
    let buf = "", c;
    try { c = spawn("firebase database:get \"" + p + "\"" + (extra ? " " + extra : "") + " --project " + PROJECT, { shell: true, env: require("./fb-cred.js").env() }); } catch (e) { return res(); }
    c.stdout.on("data", d => { buf += d; }); c.on("error", () => res());
    c.on("close", code => { if (code === 0) READ_CACHE.set(key, buf.trim()); res(); });
  });
  const worker = async () => { while (queue.length) await one(queue.shift()); };
  return Promise.all(Array.from({ length: Math.min(width, queue.length) }, worker));
}
function prefetchFor(cmd, cid, flags) {
  if (!cid || !/^(context|apply|state-patch)$/.test(cmd || "")) return null;
  const c = "/dnd/campaigns/" + cid + "/", ix = "/dnd/campaignIndex/" + cid;
  const l = [[ix], [c + "setting"], [c + "turn"], [c + "state"], [c + "pending"], [c + "dmnotes"], [c + "world"], [c + "players"], [c + "partyTable"], ["/dnd/characters"], ["/dnd/npcs"], [c + "npcs"]];
  if (cmd === "context") l.push([c + "canon"], [c + "memories"], [c + "summaries"], [c + "log", "--order-by-key --limit-to-last 40"], [c + "messages", "--order-by-key --limit-to-last 24"]);
  if (cmd === "apply") l.push([c + "scene"], [c + "map"], [c + "stands", "--order-by-key --limit-to-last 1"], ["/dnd/npcs", "--shallow"], ["/dnd/locations", "--shallow"], [c + "npcs", "--shallow"], [c + "locations", "--shallow"]);
  return prefetch(l);
}
const Settings = require("../settings-all.js"); const Rulesets = require("../settings-rulesets.js"), GenSheet = require("../gensheet.js"), Sw = require("../sw.js"); /* regelsets en generiek blad (niet-D&D) */ /* setting per campagne (campaignIndex/{cid}/settingId); zonder id: Midden-aarde */
let SETTING = Settings.get(Settings.DEFAULT_ID);
/* Voorrang: de snapshot van het verhaal (campaigns/{cid}/setting, JSON-tekst), dan een eigen setting uit dnd/settings/{id}/json, dan de ingebouwde setting. */
function useSetting(cid) {
  let id = null, snap = null;
  try { const raw = get("/dnd/campaigns/" + cid + "/setting"); snap = raw ? JSON.parse(raw) : null; } catch (e) { snap = null; }
  if (snap && snap.id) { SETTING = Settings.resolve(snap); World.configure(SETTING.world); MAPL = buildMapLib(SETTING); return snap.id; }
  try { id = get("/dnd/campaignIndex/" + cid + "/settingId"); } catch (e) { id = null; } id = id || Settings.DEFAULT_ID;
  if (!Settings.SETTINGS[id]) { try { const raw = get("/dnd/settings/" + id + "/json"); if (raw) Settings.registerCustom(Object.assign(JSON.parse(raw), { id: id })); } catch (e) { /* onbekend: terugval op Midden-aarde */ } }
  SETTING = Settings.get(id); World.configure(SETTING.world); MAPL = buildMapLib(SETTING); return id;
}
/* Blok voor de context als de campagne NIET in Midden-aarde speelt: de DM-regels in CLAUDE_DM.md zijn op Midden-aarde geschreven. */
function settingBlock(id) {
  if (id === Settings.DEFAULT_ID) return null; const p = SETTING.prompt, regs = {}; Object.keys((SETTING.world && SETTING.world.travel) || {}).forEach(k => k.split("|").forEach(x => { regs[x] = true; }));
  return ["# SETTING: " + SETTING.name + " (NIET Midden-aarde)",
    "Deze campagne speelt in " + p.world + ". Waar CLAUDE_DM.md of de prompts naar Tolkien/Midden-aarde, TOL-figuren of Eriador verwijzen: lees dat als deze setting en gebruik de canon van de campagne (S1 e.d.).",
    "- Namen: " + p.naming, "- " + p.noOvershadow, "- Geografie: " + p.geoCheck, "- Loot: passend bij " + p.lootTone + "; " + p.lootNo + ".", "- " + p.bookFigures,
    "- Register-id's: " + p.idLegend + "; " + p.noCreateFig + "; " + p.canonName + " (als event met divergence:true en een cause).",
    "- Regio-id's: " + (Object.keys(regs).join(", ") || "(vrij, REG-LETTERS)") + ". Voorbeeldjaar in de kalender: " + p.exYear + ".",
    SETTING.map && SETTING.map.enabled === false ? "- Er is geen kaart: laat place op null." : ""].filter(Boolean).join("\n");
}
/* Blok voor de context als de campagne een ander spelsysteem dan D&D 2024 gebruikt (settings-rulesets-d100.js). */
function rulesetBlock() {
  const R = Rulesets.get(SETTING.ruleset); if (R.id === "dnd2024") return null;
  return ["# REGELSET: " + R.label + " (NIET D&D 5e)", "De D&D-regels in CLAUDE_DM.md (d20, Advantage, AC, Hit Dice, level, milestone, Death Saves, Proficiency) gelden hier NIET; speel " + R.label + " volgens R1 (canon). Rol van de spelleider: " + R.role + ".",
    "- Spelerworpen: " + R.playerRolls, "- Dobbelstenen en checks: " + R.dice, "- Stand per PC (pcs.<naam>, in plaats van hp/resources/conditions uit de D&D-regels): " + R.pcStats, "- Rolls-chips (rolls): " + R.rollEx, "- " + R.crit, R.guide].filter(Boolean).join("\n");
}
/* De setting van een verhaal zonder SETTING te wijzigen: snapshot, anders de ingebouwde of eigen setting, anders Midden-aarde. */
function settingOf(cid) {
  let snap = null, id = null;
  try { const raw = get("/dnd/campaigns/" + cid + "/setting"); snap = raw ? JSON.parse(raw) : null; } catch (e) { snap = null; }
  if (snap && snap.id) return Settings.resolve(snap);
  try { id = get("/dnd/campaignIndex/" + cid + "/settingId"); } catch (e) { id = null; } id = id || Settings.DEFAULT_ID;
  if (!Settings.SETTINGS[id]) { try { const raw = get("/dnd/settings/" + id + "/json"); if (raw) Settings.registerCustom(Object.assign(JSON.parse(raw), { id: id })); } catch (e) { /* onbekend */ } }
  return Settings.get(id);
}
const T = require("./tables.js")(get); /* NPC-/locatietabel per campagne: globaal of campaigns/{cid}/… (ownTables) */
function update(updates) {
  const tmp = path.join(os.tmpdir(), "dnd-update-" + Date.now() + ".json");
  fs.writeFileSync(tmp, JSON.stringify(updates));
  try { fb("database:update /dnd \"" + tmp + "\" --force"); } finally { fs.unlinkSync(tmp); }
}
const cp = (cid, p) => "campaigns/" + cid + "/" + p;

/* ---------- helpers (gelijk aan de app) ---------- */
const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 60) || "x";
function deepMerge(t, p) {
  if (p === null || typeof p !== "object" || Array.isArray(p)) return p;
  const out = (t && typeof t === "object" && !Array.isArray(t)) ? { ...t } : {};
  for (const k of Object.keys(p)) { if (p[k] === null) delete out[k]; else out[k] = deepMerge(out[k], p[k]); }
  return out;
}
const PUSH = "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";
let lastPush = 0, lastRand = [];
function pushId() {
  let now = Date.now(); const dup = now === lastPush; lastPush = now;
  const ts = new Array(8); for (let i = 7; i >= 0; i--) { ts[i] = PUSH.charAt(now % 64); now = Math.floor(now / 64); }
  let id = ts.join("");
  if (!dup) { lastRand = []; for (let i = 0; i < 12; i++) lastRand[i] = Math.floor(Math.random() * 64); }
  else { let i; for (i = 11; i >= 0 && lastRand[i] === 63; i--) lastRand[i] = 0; lastRand[i]++; }
  for (let i = 0; i < 12; i++) id += PUSH.charAt(lastRand[i]);
  return id;
}
const ABIL = [["str", "Strength", "STR"], ["dex", "Dexterity", "DEX"], ["con", "Constitution", "CON"], ["int", "Intelligence", "INT"], ["wis", "Wisdom", "WIS"], ["cha", "Charisma", "CHA"]];
const SKILLS = [["acrobatics", "Acrobatics", "dex"], ["animal handling", "Animal Handling", "wis"], ["arcana", "Arcana", "int"], ["athletics", "Athletics", "str"], ["deception", "Deception", "cha"], ["history", "History", "int"], ["insight", "Insight", "wis"], ["intimidation", "Intimidation", "cha"], ["investigation", "Investigation", "int"], ["medicine", "Medicine", "wis"], ["nature", "Nature", "int"], ["perception", "Perception", "wis"], ["performance", "Performance", "cha"], ["persuasion", "Persuasion", "cha"], ["religion", "Religion", "int"], ["sleight of hand", "Sleight of Hand", "dex"], ["stealth", "Stealth", "dex"], ["survival", "Survival", "wis"]];
const sgn = n => (n >= 0 ? "+" : "-") + Math.abs(n);
const amod = (c, k) => Math.floor((((c.abilities || {})[k]) || 10) / 2 - 5);
const pbOf = c => Math.floor(((Number(c.level) || 1) - 1) / 4) + 2;
function sheetText(c) {
  const pb = pbOf(c);
  const sk = SKILLS.filter(s => (c.skills || {})[s[0]]).map(s => s[1] + " " + sgn(amod(c, s[2]) + pb * c.skills[s[0]])).join(", ");
  const sv = ABIL.filter(a => (c.saves || []).includes(a[0])).map(a => a[2] + " " + sgn(amod(c, a[0]) + pb)).join(", ");
  return "## " + c.name + " (speler: " + c.player + ") - Level " + c.level + " " + [c.species, c.class + (c.subclass ? " (" + c.subclass + ")" : ""), c.background].filter(Boolean).join(", ") + "\n" +
    "AC " + c.ac + ", max HP " + c.hpMax + ", Speed " + c.speed + " ft, Proficiency +" + pb + ". " + ABIL.map(a => a[2] + " " + ((c.abilities || {})[a[0]] || 10) + " (" + sgn(amod(c, a[0])) + ")").join(", ") + "\n" +
    "Saves: " + (sv || "-") + ". Skills: " + (sk || "-") + ".\n" +
    ((c.attacks || []).length ? "Aanvallen: " + c.attacks.map(a => a.name + " " + sgn(amod(c, a.ability || "str") + (a.prof === false ? 0 : pb) + (Number(a.extra) || 0)) + (a.damage ? " (" + a.damage + ")" : "")).join("; ") + "\n" : "") +
    (c.spellInfo || c.spells ? "Spellcasting: " + [c.spellInfo, c.spells].filter(Boolean).join(" ").replace(/\n+/g, " ") + "\n" : "") +
    (c.appearance ? "Uiterlijk: " + String(c.appearance).replace(/\n+/g, " ").slice(0, 400) + "\n" : "") + (c.features ? "Features: " + c.features.replace(/\n+/g, " ") + "\n" : "") + (c.equipment ? "Uitrusting: " + c.equipment.replace(/\n+/g, " ") + "\n" : "");
}
const rollDice = () => { const r = (s, n) => Array.from({ length: n }, () => 1 + crypto.randomInt(s)), o = {}; Rulesets.get(SETTING.ruleset).preDice.forEach(([k, s, n]) => { o[k] = r(s, n); }); return o; };
const isGen = c => !!(c && c.ruleset && c.ruleset !== "dnd2024" && Rulesets.has(c.ruleset) && Rulesets.get(c.ruleset).sheet);
const vals = o => o ? Object.values(o) : [];
const sortedVals = o => o ? Object.keys(o).sort().map(k => o[k]) : [];

/* ---------- opdrachten ---------- */
function cmdStatus() {
  const idx = get("/dnd/campaignIndex") || {}, cfg = get("/dnd/config") || {};
  console.log("DM-modus in de app:", cfg.dmMode || "gemini");
  for (const [cid, v] of Object.entries(idx)) {
    const t = get("/dnd/" + cp(cid, "turn"));
    console.log("-", cid, "|", v.title, "| ronde", v.round || 0, "| status:", t ? t.status : "(nog niet gestart)", t && t.status === "claude" ? "<== WACHT OP CLAUDE" : "");
  }
}
/* Tafel der Draden (canon M11): openstaande gesprekken en keuzes voor de DM */
function tableBlock(pt, players) {
  const L = ["# TAFEL DER DRADEN (partyvorming, canon M11; fase: " + (pt.phase || "gesprekken") + ")"], pend = PT.pendingTalks(pt, players);
  L.push("Beantwoord elk openstaand gesprek in karakter met 'table-reply' (kort, 2-4 zinnen, eerlijk over voorwaarden, geen geheimen; geef na het tweede bericht de bevestiging done:true en een neutrale summary voor de ander). Het is GEEN verhaalbeurt: de beurtvertelling blijft los hiervan.");
  L.push(pend.length ? pend.map(p => "- " + p.player + " tegen " + ((pt.cands || {})[p.npc] || {}).name + ": " + p.msgs.map(m => (m.from === "speler" ? "[speler] " : "[kandidaat] ") + m.text).join(" | ")).join("\n") : "(geen openstaande gesprekken)");
  const rd = pt.ready || {}; L.push("Klaar met leggen: " + players.map(p => p + "=" + (rd[PT.keyOf(p)] === true ? "ja" : "nee")).join(", ") + (PT.allReady(pt, players) ? " (onthuld)" : ""));
  if (PT.allReady(pt, players)) L.push(PT.compare(pt, players).map(r => "- " + r.name + ": " + Object.entries(r.by).map(([p, s]) => p + "=" + s).join(", ") + (r.agree ? " (gelijk)" : " (VERSCHIL)")).join("\n"));
  const vs = pt.voorspraak || {}; if (Object.keys(vs).length) L.push("Voorspraak: " + Object.entries(vs).map(([p, k]) => p + " voor " + ((pt.cands || {})[k] || {}).name).join(", "));
  const br = pt.beraad || {}; Object.keys(br).forEach(p => Object.entries(br[p] || {}).forEach(([k, t]) => L.push("Beraad " + p + " over " + ((pt.cands || {})[k] || {}).name + ": " + t)));
  return L.join("\n");
}
/* level-up: de DM kondigt aan in het verhaal, de speler kiest op het karakterblad (dnd/levelup.js), de DM verwerkt het in de Stand */
function resolveChar(cid, who) {
  const allC = get("/dnd/characters") || {}, party = (get("/dnd/campaignIndex/" + cid) || {}).party || {};
  const k = party[who] || (allC[who] ? who : Object.keys(allC).find(x => slug(allC[x].name) === slug(who) || slug(allC[x].player || "") === slug(who)));
  if (!k || !allC[k]) throw new Error("personage niet gevonden: " + who); return { key: k, c: allC[k] };
}
function cmdLevelUp(cid, who, to, note) {
  const { key, c } = resolveChar(cid, who), L = Number(to); if (!(L >= 2 && L <= 12)) throw new Error("naarLevel moet 2 t/m 12 zijn");
  if (Number(c.level) !== L - 1) throw new Error(c.name + " is level " + c.level + "; een level-up gaat één level per keer (naar " + (Number(c.level) + 1) + ")");
  update({ ["characters/" + key + "/levelUp"]: { status: "announced", to: L, note: String(note || "").slice(0, 600), t: Date.now(), by: "Claude" } });
  console.log("Level-up aangekondigd voor " + c.name + " (naar level " + L + "): de knop en de stip verschijnen op het karakterblad van " + c.player + ".");
}
function cmdLevelUpAck(cid, who) {
  const { key, c } = resolveChar(cid, who); update({ ["characters/" + key + "/levelUp"]: null }); console.log("Level-up-melding van " + c.name + " verwijderd.");
  cmdCompanionLevel(cid, null, null);
}
/* Alternatieve uitwerking (record.variant: {name, hp, ac, resources, progression}), alleen zolang de companion nog kandidaat is. */
function cmdCompanionVariant(cid, id) {
  if (!cid || !id) throw new Error("gebruik: companion-variant <cid> <CMP-id>");
  const r = get("/dnd/" + cp(cid, "world/companions/" + id));
  if (!r || !r.variant) throw new Error(id + " heeft geen variant (of die is al gekozen)");
  if (r.stage !== "candidate") throw new Error("Kiezen kan alleen vóór de rekrutering (stage " + r.stage + ")");
  const v = r.variant, next = Object.assign({}, r, { hp: v.hp, ac: v.ac, resources: v.resources, progression: v.progression, variantChosen: v.name });
  delete next.variant;
  update({ [cp(cid, "world/companions/" + id)]: next });
  console.log(id + ": variant '" + v.name + "' gekozen.");
}
/* Level van de PC's in dit verhaal (het laagste). */
function partyLevelOf(cid) {
  const party = (get("/dnd/campaignIndex/" + cid) || {}).party || null;
  return World.partyLevel(partyFilter(get("/dnd/characters") || {}, party));
}
/* Companions meeleveren buiten een beurt om: wereldrecord en Stand; ronde, status en aan-zet blijven onaangeroerd. */
function cmdCompanionLevel(cid, level, ids) {
  if (!cid) throw new Error("gebruik: companion-level <cid> [level] [CMP-id,...]");
  useSetting(cid);
  const world = get("/dnd/" + cp(cid, "world")); if (!world || !world.companions) return console.log("Geen companions in dit verhaal.");
  const pl = partyLevelOf(cid), to = level ? Number(level) : pl;
  if (!Number.isInteger(to)) throw new Error("geen level: geef het mee of controleer de karakterbladen");
  const list = ids ? ids.split(",") : Object.keys(world.companions).filter(id => world.companions[id].stage === "active");
  const ops = [];
  list.forEach(id => {
    const r = world.companions[id]; if (!r) throw new Error("onbekende companion " + id);
    const t = World.companionTarget(r, to);
    if (t) ops.push({ id, op: "level", level: t });
    if ((t || r.level) < to || !Number.isInteger(r.level)) console.log("let op: " + id + " haalt level " + to + " niet (geen progressie)");
  });
  if (!ops.length) return console.log("Companions: niets te doen (level " + to + ").");
  const now = Date.now(), v = World.validateDelta(world, { companions: ops }, { partyLevel: pl });
  if (!v.ok) throw new Error(v.errors.join("\n- "));
  const cm = World.commitPaths(world, v.plan, { now, newKey: pushId }), up = {};
  Object.keys(cm.set).forEach(p => { up[cp(cid, p)] = cm.set[p]; });
  const stateStr = get("/dnd/" + cp(cid, "state"));
  if (stateStr) {
    const state = JSON.parse(typeof stateStr === "string" ? stateStr : JSON.stringify(stateStr));
    if (World.syncStandCompanions(state, v.plan.companions, world.npcs, world.companions).length) {
      up[cp(cid, "state")] = JSON.stringify(state);
      const lastS = get("/dnd/" + cp(cid, "stands"), "--order-by-key --limit-to-last 1"), k = lastS ? Object.keys(lastS)[0] : null;
      if (k) up[cp(cid, "stands/" + k + "/json")] = up[cp(cid, "state")];
    }
  }
  update(up);
  console.log("Companions meegestegen: " + ops.map(o => o.id + " naar level " + o.level).join(", ") + ". Details staan in 'context' onder # COMPANION-LEVEL.");
}
function levelBlock(allC) {
  const L = Object.values(allC).filter(c => c && c.levelUp); if (!L.length) return null;
  return "# LEVEL-UP (de speler doet hem zelf op het karakterblad; jij kondigt aan met 'level-up' en verwerkt daarna de Stand)\n" + L.map(c => "- " + c.name + " (" + c.player + "): " + (c.levelUp.status === "announced"
    ? "aangekondigd naar level " + c.levelUp.to + ", wacht op de speler" : "GEDAAN: " + (c.levelUp.summary || "") + ". Werk de Stand bij (pcs." + c.name + ".hp.max en .current, resources Hit Dice, features, spell slots) met state-patch, vertel het kort in de volgende beurt en bevestig daarna met 'level-up-ack'.")).join("\n");
}
function cmdTableSet(cid, file) {
  const d = JSON.parse(fs.readFileSync(file, "utf8")), up = {}, base = cp(cid, "partyTable/");
  ["open", "phase", "title", "intro"].forEach(k => { if (d[k] !== undefined) up[base + k] = d[k]; });
  if (d.phase && !PT.PHASES.includes(d.phase)) throw new Error("fase moet een van " + PT.PHASES.join(", ") + " zijn");
  Object.entries(d.cands || {}).forEach(([name, c]) => { const k = PT.keyOf(name); up[base + "cands/" + k + "/name"] = name;
    ["role", "demands", "wants", "fears"].forEach(f => { if (c[f] !== undefined) up[base + "cands/" + k + "/" + f] = c[f]; });
    Object.entries(c.slotInfo || {}).forEach(([s, t]) => { if (!PT.SLOT_IDS.includes(s)) throw new Error("onbekende plek " + s); up[base + "cands/" + k + "/slotInfo/" + s] = t; }); });
  update(up); console.log("Tafel bijgewerkt (" + Object.keys(up).length + " velden).");
}
function cmdTableReply(cid, file) {
  const d = JSON.parse(fs.readFileSync(file, "utf8")), up = {}, base = cp(cid, "partyTable/"), now = Date.now();
  (d.replies || []).forEach((r, i) => { const pk = PT.keyOf(r.player), ck = PT.keyOf(r.npc); if (!r.text) throw new Error("antwoord zonder tekst"); const k = pushId();
    up[base + "talks/" + pk + "/" + ck + "/msgs/" + k] = { from: "npc", text: String(r.text).slice(0, 1200), t: now + i }; up[base + "talks/" + pk + "/" + ck + "/state"] = r.done ? "done" : "answered";
    if (r.summary) up[base + "talks/" + pk + "/" + ck + "/summary"] = String(r.summary).slice(0, 300); });
  (d.dossier || []).forEach((x, i) => { up[base + "cands/" + PT.keyOf(x.npc) + "/dossier/" + pushId()] = { text: String(x.line).slice(0, 300), t: now + i }; });
  Object.entries(d.final || {}).forEach(([npc, f]) => { if (!PT.SLOT_IDS.includes(f.slot)) throw new Error("onbekende plek " + f.slot); up[base + "final/" + PT.keyOf(npc)] = { slot: f.slot, note: String(f.note || "").slice(0, 400) }; });
  if (d.phase) { if (!PT.PHASES.includes(d.phase)) throw new Error("onbekende fase"); up[base + "phase"] = d.phase; }
  update(up); console.log("Tafel: " + (d.replies || []).length + " antwoord(en), " + (d.dossier || []).length + " dossierregel(s)" + (d.final ? ", uitkomst vastgelegd" : "") + ".");
}
function cmdTableShow(cid) {
  const pt = get("/dnd/" + cp(cid, "partyTable")); if (!pt) return console.log("Geen Tafel der Draden voor dit verhaal.");
  const pl = ((get("/dnd/campaignIndex/" + cid) || {}).party && Object.keys(get("/dnd/campaignIndex/" + cid).party)) || ["Gerben", "Maurits"];
  console.log(tableBlock(pt, pl));
}
/* Toont de DM-systeemprompt zoals de app hem voor dit verhaal gebruikt (dezelfde functie als in index.html). */
function cmdPrompt(cid) {
  if (!cid) throw new Error("gebruik: prompt <cid>");
  useSetting(cid);
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8"), a = html.indexOf("function systemPrompt("), b = html.indexOf("`; }", a) + 4;
  if (a < 0 || b < a) throw new Error("systemPrompt niet gevonden in index.html");
  const f = new Function("DNDRulesets", "BattleMap", html.slice(a, b) + "; return systemPrompt;")(Rulesets, BattleMap);
  const PA = require("../prompt-adapt.js"), R = Rulesets.get(SETTING.ruleset);
  console.log("# DM-SYSTEEMPROMPT (setting: " + SETTING.name + "; spelsysteem: " + R.label + ")\n" + PA.forClaude(PA.adapt(f(SETTING.prompt, R), R)));
}
function cmdContext(cid, flags) {
  const sid = useSetting(cid);
  const turn = get("/dnd/" + cp(cid, "turn"));
  if (turn && turn.status === "claude" && !flags.stil) { try { update({ [cp(cid, "turn/busy")]: Date.now() }); } catch (err) { console.error("let op: 'DM is bezig' niet gezet: " + err.message); } }
  if (!turn) return console.log("Dit verhaal is nog niet gestart (geen turn).");
  const canon = get("/dnd/" + cp(cid, "canon")) || {};
  const state = JSON.parse(get("/dnd/" + cp(cid, "state")) || "{}");
  const notes = get("/dnd/" + cp(cid, "dmnotes")) || {};
  const pend = Object.values(get("/dnd/" + cp(cid, "pending")) || {}).filter(p => p.round === turn.round).sort((a, b) => a.t - b.t);
  const mem = get("/dnd/" + cp(cid, "memories")), sums = get("/dnd/" + cp(cid, "summaries"));
  const logs = get("/dnd/" + cp(cid, "log"), "--order-by-key --limit-to-last 40");
  const msgs = get("/dnd/" + cp(cid, "messages"), "--order-by-key --limit-to-last 24");
  const allChars = get("/dnd/characters") || {}, npcs = get("/dnd/" + T(cid, "npcs")) || {};
  const party = (get("/dnd/campaignIndex/" + cid) || {}).party || null, chars = partyFilter(allChars, party);
  const presence = (get("/dnd/campaignIndex/" + cid + "/presence")) || null;
  const wacht = party ? Object.entries(party).filter(([n, k]) => !k || !allChars[k]).map(([n]) => n) : [];
  const first = !Object.keys(state).length;
  const world0 = get("/dnd/" + cp(cid, "world"));
  const out = [];
  { const sb = settingBlock(sid); if (sb) out.push(sb); const rb = rulesetBlock(); if (rb) out.push(rb); }
  if (turn.handoff && turn.handoff.to === "claude") out.push("# OVERDRACHT (dit is een groot moment)\n" + turn.handoff.reason + ". Neem de tijd voor een thematisch sterke, rijke scène (mag langer dan 180 woorden), gebruik alle canon en de wereldstatus, en zet daarna nextTurn.handoff op null, tenzij het grote moment meerdere beurten duurt.");
  out.push("# TURN\nronde " + turn.round + ", status " + turn.status + (turn.prompt ? ", laatste vraag: " + turn.prompt : "") + (turn.checks ? ", gevraagde checks: " + JSON.stringify(turn.checks) : "") + (first ? "\n(LET OP: Stand is leeg: dit is de openingsbeurt; neem de beginsituatie uit D1/Stand #1 over)" : ""));
  out.push("# SPELERS (nextTurn.awaiting bevat altijd de SPELERNAAM, nooit de naam van het personage; de vraag in nextTurn.prompt richt je aan dezelfde speler)\n" + (party ? Object.entries(party).map(([n, k]) => n + (k && allChars[k] ? " (speelt " + allChars[k].name + ")" : " (heeft nog geen personage)") + Gasten.dmNote(presence, n, turn.round, !!(k && allChars[k]))) : [...new Set([...vals(get("/dnd/" + cp(cid, "players"))), ...vals(chars).map(c => c.player).filter(Boolean)])].map(n => { const c = vals(chars).find(x => x.player === n); return n + (c ? " (speelt " + c.name + ")" : ""); })).join(", ") + (wacht.length ? "\n(LET OP: " + wacht.join(", ") + " heeft nog geen personage; speel de opening pas als alle spelers een personage hebben, en zeg dat tegen Gerben)" : ""));
  /* wat er nu speelt: de laatste berichten, de acties, wie in de scène staat en de plek (niet de hele Stand en niet de notities) */
  const hereNames = Object.entries(state.npcs || {}).filter(([k, v]) => v && Continu.inScene(v.location, state) === true).map(([k, v]) => String(v.name || k)).join(" ");
  const sceneText = n => sortedVals(msgs).slice(-n).map(m => m.text).join(" ") + " " + pend.map(p => p.text).join(" ") + " " + hereNames + " " + JSON.stringify(state.inGame || {}) + " " + String(turn.prompt || "");
  const hayV = sceneText(4).toLowerCase();
  /* voor de canon ruimer: ook de recente rondenotities (daar staan de plannen), actieve companions en een open Tafel */
  const canonHay = [sceneText(10), state.initiative ? "initiative combat" : "",
    Object.entries(notes).filter(([k]) => { const r = Notities.roundOf(k); return r !== null && r > turn.round - 3; }).map(([k, v]) => v).join(" "),
    Object.values((world0 && world0.companions) || {}).filter(r => r && r.stage === "active").map(r => (((world0.npcs || {})[r.id] || {}).name || "") + " " + r.id).join(" "),
    (() => { const pt = get("/dnd/" + cp(cid, "partyTable")); return pt && pt.open ? Object.keys(pt.cands || {}).join(" ") : ""; })()].join(" ");
  const want = typeof flags.canon === "string" && flags.canon !== "true" ? flags.canon.split(",") : null;
  const alles = !!want && want[0] === "alles";
  const chosen = !flags.canon ? [] : alles ? Object.keys(canon) : want || Keuze.select(canon, canonHay);
  const meta = (id, d) => "[" + id + (d.off ? ", UIT" : "") + (d.opening ? ", alleen opening" : "") + (d.keywords ? ", trefwoorden" : "") + "]";
  const indexLine = (id, d) => "- " + d.title + " " + meta(id, d) + ", " + d.text.length + " tekens";
  const fullDoc = (id, d) => "### " + d.title + " " + meta(id, d) + "\n" + d.text;
  const indexPart = ["# CANON (alleen index; een document lezen: `node dnd/tools/claude-dm.js canon <cid> id,id`)\n" + Object.entries(canon).map(([id, d]) => indexLine(id, d)).join("\n")];
  if (!flags.canon) out.push(...indexPart);
  else {
    const set = new Set(chosen), rest = Object.entries(canon).filter(([id]) => !set.has(id));
    out.push(alles ? "# CANON (alles)" : want ? "# CANON (gevraagde documenten; de rest als index)" : "# CANON (regels en verhaal volledig, plus de figuren en lijnen die nu in beeld zijn)");
    out.push(Object.entries(canon).filter(([id]) => set.has(id)).map(([id, d]) => fullDoc(id, d)).join("\n\n"));
    if (rest.length) out.push("# CANON NIET IN BEELD (nog niet gelezen; lees vóór je erover vertelt met `canon <cid> id,id`, alles met `--canon=alles`)\n" + rest.map(([id, d]) => indexLine(id, d)).join("\n"));
  }
  const sw = vals(chars).some(c => c.player && isGen(c) && Rulesets.get(c.ruleset).sheet.picks) ? get("/dnd/rules/sw") : null;
  const genText = c => { const R = Rulesets.get(c.ruleset), uit = R.sheet.picks && Sw.ok(sw) ? Sw.talentText(sw, c) : ""; return GenSheet.sheetText(R, c) + (uit ? "\nTalents:\n" + uit : ""); };
  out.push("# KARAKTERBLADEN\n" + vals(chars).filter(c => c.player).map(c => isGen(c) ? genText(c) : sheetText(c)).join("\n") || "(geen)");
  out.push("# SAMENVATTINGEN\n" + (sortedVals(sums).map(s => "(ronde " + s.fromRound + "-" + s.toRound + ") " + s.text).join("\n") || "(geen)"));
  Sturing.dmBlocks(mem).forEach(b => out.push(b)); /* herinneringen, grenzen en feedback van de spelers */
  out.push("# BEKENDE NPC'S (exacte namen voor speakers en voor de {{Naam}}-markering aan het begin van elke alinea met directe rede; {{-}} = bewust geen portret)\n" + (vals(npcs).filter(n => !n.forPlayer).map(n => n.name).join(", ") || "(geen)"));
  const visN = vals(npcs).filter(n => !n.forPlayer && n.visual && n.name && hayV.includes(String(n.name).toLowerCase()));
  out.push("# UITERLIJK VAN NPC'S IN BEELD (veld visual; beschrijf uiterlijk altijd hiernaar, verzin geen kleur, leeftijd of kleding die ermee botst; bij twijfel niets noemen; wie hier niet staat maar opduikt: `node dnd/tools/claude-dm.js npc <cid> <naam>`)\n" + (visN.map(n => "- " + n.name + ": " + String(n.visual).replace(/\n+/g, " ").slice(0, 320)).join("\n") || "(geen)"));
  out.push("# LOGBOEK (laatste 40)\n" + (sortedVals(logs).map(l => "- [" + (l.inGameDate || "") + "] " + l.fact).join("\n") || "(leeg)"));
  { const wd = world0 ? Object.values(world0.npcs || {}).filter(n => n && n.status === "deceased" && n.name).map(n => n.name) : []; out.push("# VASTE FEITEN (automatisch uit de Stand en de wereld; toets elke vertelling hieraan, `apply` controleert het ook)\n" + Continu.facts(state, { deadWorld: wd })); }
  out.push("# ACTUELE STAND\n" + JSON.stringify(Archive.compact(state)));
  { const rp = Tracker.report(state); if (rp) out.push("# BIJHOUDEN DOOR DE SPELERS\n" + rp); }
  { const speeds = {}; vals(allChars).forEach(c => { if (c.name) speeds[c.name] = Number(c.speed) || 30; });
    if (BattleMap.active(state)) { const na = BattleMap.advance(state, pend, {}, deepMerge).state, mv = pend.flatMap(p => BattleMap.parseMoves(p.text));
      out.push("# GEVECHTSKAART (de zetten van de spelers van deze ronde zijn hierin al verwerkt; verzet jij vijanden en companions via statePatch.battle.pos)\n" + BattleMap.ascii(na, speeds) + (mv.length ? "\nZetten deze ronde: " + mv.map(BattleMap.moveTag).join("; ") : ""));
    } else if (BattleMap.order(state).length) out.push("# GEVECHTSKAART\nEr loopt een gevecht zonder kaart: zet in deze beurt statePatch.battle (zie GEVECHTSKAART in de systeemprompt)."); }
  out.push("# OPEN OPDRACHTEN (een echt nieuwe scène sluit hierop aan; gewone beurten en dialoog hoeven dat niet)\n" + (((state.quests || {}).open || []).map(x => "- " + (typeof x === "string" ? x : (x.title || "") + (x.detail ? ": " + x.detail : ""))).join("\n") || "(geen)"));
  const world = get("/dnd/" + cp(cid, "world"));
  out.push("# WERELDSTATUS (stabiele IDs; wijzig alleen via worldDelta)\n" + (world ? World.worldContext(world, { hay: (sortedVals(msgs).slice(-6).map(m => m.text).join(" ") + " " + pend.map(p => p.text).join(" ")).toLowerCase(), region: world.sceneRegion, maxChars: 6000 }) : "(niet actief)"));
  if (MAPL) out.push("# KAARTPLAATSEN (kies hieruit het id voor \"place\")\n" + MAPL.ids.join(", "));
  const nl = Notities.layer(notes, { round: turn.round, hay: hayV });
  out.push("# DM-NOTITIES (privé; " + Object.keys(notes).length + " in totaal: " + nl.stats.full + " volledig, " + nl.stats.gist + " ingekort, " + nl.stats.archived + " in het archief)\n" + nl.text);
  out.push("# RECENTE GESCHIEDENIS\n" + (sortedVals(msgs).filter(m => m.type !== "system").slice(-10).map(m => (m.type === "narration" ? "DM" : m.author) + ": " + m.text).join("\n\n") || "(begin van het verhaal)"));
  { const lb = levelBlock(allChars); if (lb) out.push(lb); }
  { const pl = World.partyLevel(chars), cs = world ? World.companionSheets(world, pl) : ""; if (cs) out.push("# COMPANION-LEVEL (level van de PC's: " + pl + "; actieve companions zijn altijd van dit level. Dit komt BOVENOP het canon-statblock en gaat bij verschil voor)\n" + cs); }
  { const pt = get("/dnd/" + cp(cid, "partyTable")); if (pt && pt.open) out.push(tableBlock(pt, party ? Object.keys(party) : ["Gerben", "Maurits"])); }
  out.push("# VOORGEGOOIDE DOBBELSTENEN VOOR NPC/VIJAND (in volgorde gebruiken)\n" + JSON.stringify(rollDice()));
  out.push("# ACTIES DEZE RONDE\n" + (pend.length ? pend.map(p => p.name + ": " + p.text).join("\n") : "(geen: open het verhaal)"));
  const full = out.join("\n\n"), snapFile = localFile(cid, "");
  /* de momentopname bewaart altijd de index van de canon: een volgende delta somt dan niet de hele canontekst als "verdwenen" op */
  const canonAt = out.findIndex(x => x.startsWith("# CANON")), forSnap = out.slice();
  if (flags.canon) { const eind = out.findIndex((x, i) => i > canonAt && x.startsWith("# KARAKTERBLADEN")); forSnap.splice(canonAt, eind - canonAt, ...indexPart); }
  const cur = Delta.sections(forSnap);
  let snap = readSnap(cid);
  let text = full, mode = "volledig";
  if (flags.delta) {
    const why = Delta.mustBeFull(snap, { cid, round: turn.round, canon: !!flags.canon, handoff: !!(turn.handoff && turn.handoff.to === "claude") });
    if (why) { text = "# VOLLEDIGE LEZING (geen delta: " + why + ")\n\n" + full; mode = "volledig (" + why + ")"; }
    else { mode = "delta"; text = "# DELTA-CONTEXT (ronde " + turn.round + "; vorige lezing ronde " + snap.round + "). Alles hieronder is nieuw of gewijzigd; de rest staat al in dit gesprek. Twijfel je, of is dit gesprek samengevat of opnieuw begonnen: gebruik `context <cid>` zonder --delta.\n\n" + Delta.delta(snap.sections, cur); }
  }
  console.log(text);
  /* gelezen canon bijhouden; bij --delta komt wat nieuw in beeld is er vanzelf bij */
  const before = snap && snap.cid === cid ? snap.canon : null;
  let kept = before || null;
  if (flags.canon) kept = Keuze.record(canon, chosen, want && !alles && before ? before.read : {});
  else if (before) {
    const nieuw = flags.delta ? Keuze.fresh(canon, canonHay, before.read) : [];
    if (nieuw.length) console.log("\n# CANON NIEUW IN BEELD (in dit gesprek nog niet gelezen)\n" + nieuw.map(id => fullDoc(id, canon[id])).join("\n\n"));
    kept = Keuze.record(canon, nieuw, before.read);
  }
  const reads = mode === "delta" ? (snap.reads || 1) + 1 : 1;
  if (!flags.stil) { try { fs.mkdirSync(path.dirname(snapFile), { recursive: true }); fs.writeFileSync(snapFile, JSON.stringify({ v: Delta.VERSION, cid, round: turn.round, fullRound: mode === "delta" ? snap.fullRound : turn.round, reads, t: Date.now(), sections: cur, canon: kept || undefined })); } catch (e) { console.error("let op: momentopname niet bewaard (" + e.message + "); --delta werkt de volgende keer niet."); } }
  if (flags.delta && reads >= 12) console.log("\n# ADVIES\nDit DM-gesprek heeft nu " + reads + " beurten gelezen. Het gesprek loopt vol en wordt straks samengevat, waarbij details verloren gaan. Rond deze beurt af (`node dnd/tools/prive-sync.js push` als `_prive/` of het geheugen veranderd is) en zeg Gerben in één regel dat een vers DM-gesprek de kwaliteit hoog houdt (startprompt: dnd/tools/CLOUD_DM.md).");
  if (flags.maten) { const rows = out.map(x => [x.length, x.split("\n")[0].slice(0, 60)]).sort((a, b) => b[0] - a[0]); console.error("CONTEXT-GROOTTE (" + mode + "): " + text.length + " tekens (±" + Math.round(text.length / 3.6) + " tokens); volledig zou " + full.length + " zijn\n" + rows.slice(0, 8).map(r => String(r[0]).padStart(7) + "  " + r[1]).join("\n")); }
}
/* Taalcontrole vóór apply: de lokale regels uit dnd/taal.js op de vertelling en de slotvraag (geen extern model; de DM is Claude Code zelf). */
async function cmdTaalcheck(file, flags) {
  if (!file) throw new Error("gebruik: taalcheck <bestand.json of .txt> (het beurtbestand dat je aan apply geeft)");
  const raw = fs.readFileSync(file, "utf8"); let text = raw;
  try { const o = JSON.parse(raw); text = [o.narration, o.nextTurn && o.nextTurn.prompt].filter(x => typeof x === "string" && x).join("\n\n"); } catch (e) { /* gewone tekst */ }
  text = text.replace(/\{\{[^}\n]*\}\}\s*/g, "");
  const local = Taal.check(text);
  console.log(local.length ? "Lokale taalcontrole (" + local.length + "):\n- " + local.join("\n- ") : "Lokale taalcontrole: geen meldingen.");
  console.log("Beoordeel zelf: pas alleen aan wat echt fout of onnatuurlijk is; laat stijl, namen en inhoud staan.");
}
/* DM-notities lezen: zonder zoekwoord een index, met zoekwoord de volledige notities waarvan sleutel of tekst het bevat */
function cmdNotes(cid, term) { useSetting(cid); console.log(Notities.search(get("/dnd/" + cp(cid, "dmnotes")) || {}, term || "")); }
/* enkele canon-documenten lezen zonder de hele context opnieuw; ze tellen daarna als gelezen */
function cmdCanon(cid, ids) {
  useSetting(cid);
  const canon = get("/dnd/" + cp(cid, "canon")) || {}, list = String(ids || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!list.length) throw new Error("gebruik: canon <cid> <id,id>");
  const onbekend = list.filter(id => !canon[id]); if (onbekend.length) throw new Error("onbekend canon-document: " + onbekend.join(", "));
  console.log(list.map(id => "### " + canon[id].title + " [" + id + "]\n" + canon[id].text).join("\n\n"));
  const snap = readSnap(cid);
  if (snap && snap.cid === cid && snap.canon) { snap.canon = Keuze.record(canon, list, snap.canon.read); try { fs.writeFileSync(localFile(cid, ""), JSON.stringify(snap)); } catch (e) { console.error("let op: niet als gelezen bewaard (" + e.message + ")"); } }
}
/* uiterlijk (visual) van een NPC uit de bibliotheek */
function cmdNpc(cid, name) {
  useSetting(cid); const q = String(name || "").toLowerCase().trim(); if (!q) throw new Error("gebruik: npc <cid> <naam>");
  const hit = Object.values(get("/dnd/" + T(cid, "npcs")) || {}).filter(n => n && n.name && String(n.name).toLowerCase().includes(q));
  console.log(hit.map(n => n.name + ": " + String(n.visual || "(geen uiterlijk vastgelegd)").replace(/\n+/g, " ")).join("\n") || "Geen NPC met ‘" + name + "’.");
}
/* DM-notities uit een beurt of patch: sleutels klein; null of "" wist. Een te lange notitie wordt afgekapt, maar nooit ongemerkt. */
const NOTE_MAX = 2000;
function cleanNotes(dn) {
  const res = {};
  if (dn && typeof dn === "object" && !Array.isArray(dn)) for (const [k, v] of Object.entries(dn).slice(0, 30)) { const kk = String(k).toLowerCase().replace(/[^a-z0-9_]+/g, "_").slice(0, 40); if (!kk) continue; if (v === null || v === "") res[kk] = null; else if (typeof v === "string" || typeof v === "number") { const s = String(v); if (s.length > NOTE_MAX) console.log("let op: DM-notitie '" + kk + "' is afgekapt op " + NOTE_MAX + " tekens (was " + s.length + "); splits hem als het einde belangrijk is."); res[kk] = s.slice(0, NOTE_MAX); } }
  return res;
}
/* lokaal (niet in git): momentopname voor context --delta en de al toegepaste +/- patches */
const SNAPDIR = process.env.DND_SNAPDIR || path.join(__dirname, "..", "_prive", "dm-snap");
const localFile = (cid, suffix) => path.join(SNAPDIR, String(cid).replace(/[^A-Za-z0-9_-]/g, "_") + suffix + ".json");
const readSnap = cid => { try { return JSON.parse(fs.readFileSync(localFile(cid, ""), "utf8")); } catch (e) { return null; } };
function parseDM(o, names, chars, presence, round) {
  if (typeof o.narration !== "string" || !o.narration) throw new Error("narration ontbreekt");
  o.statePatch = o.statePatch && typeof o.statePatch === "object" ? o.statePatch : {};
  o.logEntries = Array.isArray(o.logEntries) ? o.logEntries : [];
  o.place = (typeof o.place === "string" && MAPL && MAPL.byId[o.place]) ? o.place : null;
  o.worldDelta = (o.worldDelta && typeof o.worldDelta === "object" && !Array.isArray(o.worldDelta)) ? o.worldDelta : null;
  o.speakers = Array.isArray(o.speakers) ? o.speakers.filter(s => typeof s === "string").slice(0, 12) : [];
  o.newNpcs = Array.isArray(o.newNpcs) ? o.newNpcs.filter(n => n && typeof n.name === "string" && n.name.trim()) : [];
  o.rolls = Array.isArray(o.rolls) ? o.rolls.filter(r => r && typeof r.who === "string" && typeof r.what === "string" && r.total != null && isFinite(Number(r.total))).slice(0, 12).map(r => ({ who: r.who.slice(0, 40), what: r.what.slice(0, 60), natural: (r.natural != null && isFinite(Number(r.natural))) ? Number(r.natural) : null, mod: isFinite(Number(r.mod)) ? Number(r.mod) : 0, total: Number(r.total), dice: r.dice ? String(r.dice).slice(0, 20) : "", result: r.result ? String(r.result).slice(0, 100) : "", target: (r.target != null && isFinite(Number(r.target))) ? Number(r.target) : null })) : [];
  o.extraLocations = (Array.isArray(o.extraLocations) ? o.extraLocations : []).filter(x => x && typeof x.name === "string" && x.name.trim()).slice(0, 3).map(x => ({ name: x.name.trim().slice(0, 80), description: String(x.description || "").slice(0, 400), visual: String(x.visual || "").slice(0, 1500) }));
  const lc = o.location; o.location = (lc && typeof lc.name === "string" && lc.name.trim()) ? { name: lc.name.trim().slice(0, 80), description: String(lc.description || "").slice(0, 400), visual: String(lc.visual || "").slice(0, 1500) } : null;
  o.dmNotes = cleanNotes(o.dmNotes);
  const nt = o.nextTurn || {};
  const pcs = {}; Object.values(chars || {}).forEach(c => { if (c && c.player && c.name) pcs[c.name] = c.player; });
  const fa = World.fixAwaiting(nt, names, pcs);
  let aw = fa.awaiting;
  if (!aw.length) aw = names.slice();
  if (presence) aw = Gasten.filterAwaiting(aw, names, presence, Number(round) + 1); /* alleen wie meespeelt (gasten en afwezigen) */
  if (fa.note) console.log("let op: " + fa.note);
  o.nextTurn = { awaiting: aw, blind: !!nt.blind, prompt: String(nt.prompt || "Wat doen jullie?"), checks: nt.checks && typeof nt.checks === "object" ? nt.checks : null, handoff: (nt.handoff && nt.handoff.to === "claude") ? { to: "claude", reason: String(nt.handoff.reason || "groot moment").slice(0, 200) } : null };
  return o;
}
/* alleen de personages van deze campagne (campaignIndex/{id}/party = {speler: sleutel}); zonder party (oud verhaal): alles */
function partyFilter(chars, party) { if (!party) return chars; const keys = Object.values(party); return Object.fromEntries(Object.entries(chars).filter(([k]) => keys.includes(k))); }
/* Controle van de {{Naam}}-markeringen in een vertelling. Kapotte markering: fout (niets wordt opgeslagen). Onbekende naam: duidelijke waarschuwing.
   Geeft de namen uit de markeringen terug (voor de controle of de spreker in de scène is). */
function checkMarkers(cid, text, chars, extra, flags) {
  if (!Sprekers.has(text) && !/\{\{|\}\}/.test(text)) { Sprekers.check(text, {}).warnings.forEach(w => console.log("let op (sprekers):", w)); return []; }
  const known = {}, add = (n, v) => { if (n) known[slug(n)] = { name: String(n) }; };
  Object.entries(get("/dnd/" + T(cid, "npcs")) || {}).forEach(([k, v]) => { if (v && v.name) known[k] = { name: v.name }; });
  vals(chars).forEach(c => c && add(c.name)); (extra || []).forEach(add);
  const world = get("/dnd/" + cp(cid, "world")); if (world) Object.values(world.npcs || {}).forEach(n => n && add(n.name));
  const r = Sprekers.check(text, known);
  if (r.errors.length) throw new Error("kapotte {{Naam}}-markering in de vertelling:\n- " + r.errors.join("\n- ") + "\nSchrijf {{Naam}} met twee accolades aan elke kant (of {{-}} voor geen portret) en probeer opnieuw (niets is opgeslagen).");
  r.unknown.forEach(u => console.log("let op (sprekers): onbekende naam {{" + u.name + "}} in de alinea \"" + u.para + "\": geen portret (typfout? gebruik de naam uit de NPC-lijst, of {{-}}). Verbeter dit met retell."));
  r.warnings.forEach(w => console.log("let op (sprekers):", w));
  return [...new Set(String(text).split(/\n\s*\n/).map(Sprekers.markerOf).filter(n => n && n !== "-"))];
}
function cmdApply(cid, file, flags) {
  useSetting(cid);
  const turn = get("/dnd/" + cp(cid, "turn"));
  if (turn) { delete turn.busy; delete turn.claim; } /* niet bewaren in het terugdraairecord */
  if (!turn) throw new Error("Verhaal niet gestart.");
  /* bewust los van --force: wie een continuiteitsmelding wegdrukt, mag niet ongemerkt een beurt dubbel schrijven */
  if (turn.status !== "claude" && !flags["buiten-beurt"]) throw new Error("Status is '" + turn.status + "', niet 'claude': de beurt is waarschijnlijk al verwerkt. Niets is opgeslagen. Wil je bewust buiten een beurt schrijven, gebruik dan --buiten-beurt.");
  const round = turn.round, now = Date.now();
  const party = (get("/dnd/campaignIndex/" + cid) || {}).party || null;
  const chars = partyFilter(get("/dnd/characters") || {}, party);
  const names = party ? Object.keys(party) : [...new Set([...vals(get("/dnd/" + cp(cid, "players"))), ...vals(chars).map(c => c.player).filter(Boolean)])];
  const out = parseDM(JSON.parse(fs.readFileSync(file, "utf8")), names, chars, (get("/dnd/campaignIndex/" + cid + "/presence")) || null, round);
  Missie.normalize(out.statePatch);
  const markNames = checkMarkers(cid, out.narration, chars, out.newNpcs.map(n => n.name), flags);
  { const snap = readSnap(cid), ongelezen = snap && snap.cid === cid && snap.canon ? Keuze.mentioned(snap.canon.unread, out.narration + " " + markNames.join(" ")) : [];
    if (ongelezen.length && !flags.force) throw new Error("de vertelling noemt figuren van wie je het document in dit gesprek nog niet las (niets is opgeslagen). Lees: node dnd/tools/claude-dm.js canon " + cid + " " + ongelezen.join(",") + " — controleer daarna de tekst en draai apply opnieuw."); }
  const pendE = Object.entries(get("/dnd/" + cp(cid, "pending")) || {}).filter(([k, p]) => p.round === round);
  const pend = pendE.map(e => e[1]).sort((a, b) => a.t - b.t);
  { const ec = World.echoCheck(out.narration, pend.map(p => p.text)); if (ec && !flags.force) throw new Error("De vertelling herhaalt letterlijk wat een speler zei of deed (\"" + ec + "\"). Laat de wereld reageren met nieuwe informatie; niets is opgeslagen."); }
  const stateStr = get("/dnd/" + cp(cid, "state")) || "{}";
  const state = JSON.parse(typeof stateStr === "string" ? stateStr : JSON.stringify(stateStr));
  const notes = get("/dnd/" + cp(cid, "dmnotes")) || {};
  const npcs = get("/dnd/" + T(cid, "npcs"), "--shallow") || {}, locs = get("/dnd/" + T(cid, "locations"), "--shallow") || {};
  const lastS = get("/dnd/" + cp(cid, "stands"), "--order-by-key --limit-to-last 1");
  const lastKey = lastS ? Object.keys(lastS)[0] : null;
  const up = {}, msgKeys = [], logKeys = [];
  if (lastKey) up[cp(cid, "stands/" + lastKey + "/undo")] = null;
  pend.forEach((p, i) => { const k = pushId(); msgKeys.push(k); up[cp(cid, "messages/" + k)] = { type: p.pass ? "pass" : "action", author: p.name, text: p.text, round, t: now + i }; });
  const nm = { type: "narration", author: "dm", dm: "claude", text: out.narration, round: round + 1, t: now + pend.length + 1 };
  if (out.speakers.length) nm.speakers = out.speakers;
  if (out.rolls.length) nm.rolls = out.rolls;
  const nk = pushId(); msgKeys.push(nk);
  out.logEntries.forEach(l => { if (l && l.fact) { const k = pushId(); logKeys.push(k); up[cp(cid, "log/" + k)] = { fact: String(l.fact), inGameDate: String(l.inGameDate || ""), round: round + 1, t: now }; } });
  /* voor Terug: de vorige scène en wat deze beurt nieuw in de bibliotheek zet */
  const scenePrev = get("/dnd/" + cp(cid, "scene")) || null, created = []; let sceneUndo = null;
  out.newNpcs.forEach(n => { const k = slug(n.name); if (!npcs[k]) { created.push("npcs/" + k); up[T(cid, "npcs") + "/" + k] = { name: n.name.trim(), visual: String(n.visual || "").slice(0, 1500), t: now, from: cid, round: round + 1 }; } });
  out.extraLocations.forEach(x => { const xk = slug(x.name); if (xk && !locs[xk] && !up[T(cid, "locations") + "/" + xk]) { created.push("locations/" + xk); up[T(cid, "locations") + "/" + xk] = { name: x.name, desc: x.description, visual: x.visual, t: now, from: cid, round: round + 1 }; } });
  if (out.location) { const lk = slug(out.location.name); sceneUndo = { from: scenePrev, to: lk }; if (!locs[lk]) { created.push("locations/" + lk); up[T(cid, "locations") + "/" + lk] = { name: out.location.name, desc: out.location.description, visual: out.location.visual, t: now, from: cid, round: round + 1 }; nm.newLoc = lk; } else nm.loc = lk; up[cp(cid, "scene")] = lk; }
  up[cp(cid, "messages/" + nk)] = nm;
  const world = get("/dnd/" + cp(cid, "world"));
  let wplan = null;
  if (world) { const sp = World.checkSpeakers(world, [...new Set(out.speakers.concat(markNames))], out.worldDelta && out.worldDelta.region); if (sp.errors.length) throw new Error("sprekers ongeldig:\n- " + sp.errors.join("\n- ") + "\nCorrigeer het JSON-bestand en probeer opnieuw (niets is opgeslagen)."); }
  if (world && out.worldDelta) {
    const v = World.validateDelta(world, out.worldDelta, { round: round + 1, partyLevel: World.partyLevel(chars), hasPortrait: n => { try { const r = "/dnd/" + T(cid, "npcs") + "/" + slug(n.name); return !!(get(r + "/imgRef") || get(r + "/img")); } catch (e) { return false; } } });
    if (!v.ok) throw new Error("worldDelta ongeldig:\n- " + v.errors.join("\n- ") + "\nCorrigeer het JSON-bestand en probeer opnieuw (niets is opgeslagen).");
    wplan = v.plan; v.warnings.forEach(w => console.log("let op:", w));
  }
  { const own = names.length ? Object.values(chars).map(c => c.name).filter(Boolean) : [];
    Stats.check(out.statePatch.stats, own).forEach(w => console.log("let op (statistieken):", w));
    if (state.stats && Stats.needsEntry(pend.map(p => p.text)) && !(((out.statePatch.stats || {}).log || {})["r" + round])) console.log("let op (statistieken): er zijn aanvallen, schade of healing in deze ronde, maar statePatch.stats.log.r" + round + " ontbreekt (zie CLAUDE_DM.md, Statistieken)."); }
  const adv = BattleMap.advance(state, pend, out.statePatch, deepMerge), newState = adv.state;
  missieControle(out.statePatch, newState, MAPL, flags.force);
  const qtyErr = Stock.apply(newState, usedOf(chars));
  if (qtyErr.length && !flags.force) throw new Error("inventory of lijsten kloppen niet:\n- " + qtyErr.join("\n- ") + "\nGebruik de naam zoals in de inventory (niets is opgeslagen).");
  const guard = Tracker.guard(state, newState, vals(chars));
  if (guard.errors.length && !flags.force) throw new Error("onmogelijke waarden in statePatch:\n- " + guard.errors.map(e => e.replace(/ \([^()]*\)$/, "")).join("\n- ") + "\nCorrigeer het JSON-bestand en probeer opnieuw (niets is opgeslagen). Klopt het toch, gebruik --force.");
  if (world) guard.warnings.push(...World.deadCheck(Object.assign({}, world.npcs, wplan && wplan.npcs), state, newState));
  guard.warnings.push(...World.questCheck(world && Object.assign({}, world.quests, wplan && wplan.quests), state, newState));
  guard.warnings.forEach(w => console.log("let op (stand):", w));
  { const co = Continu.check(state, newState, { narration: out.narration, marked: markNames, hay: [out.narration, out.logEntries.map(l => l && l.fact).join(" "), pend.map(p => p.text).join(" "), String(out.why || "")].join(" ") });
    co.warnings.forEach(w => console.log("let op (continuïteit):", w));
    { const tl = Taal.check(out.narration + "\n\n" + out.nextTurn.prompt); tl.slice(0, 8).forEach(w => console.log("let op (taal):", w)); if (tl.length > 8) console.log("let op (taal): nog " + (tl.length - 8) + " meldingen; draai `taalcheck` voor de rest."); }
    if (co.errors.length && !flags.force) throw new Error("continuïteitsfout:\n- " + co.errors.join("\n- ") + "\nCorrigeer het JSON-bestand en probeer opnieuw (niets is opgeslagen). Klopt het toch, gebruik --force."); }
  Tracker.settle(newState);
  Stats.updateLow(newState);
  Missie.stamp(state, newState, round + 1, Missie.dateOf(newState)).forEach(t => console.log("missiekaart:", t));
  const newDocs = Archive.stamp(state, newState, round + 1);
  if (newDocs.length) nm.docs = newDocs;
  if (adv.errors.length && !flags.force) throw new Error("gevechtskaart ongeldig:\n- " + adv.errors.join("\n- ") + "\nCorrigeer statePatch.battle en probeer opnieuw (niets is opgeslagen).");
  adv.warnings.forEach(w => console.log("let op (kaart):", w));
  if (BattleMap.order(newState).length && !newState.battle) console.log("let op: gevecht zonder gevechtskaart (statePatch.battle ontbreekt).");
  if (wplan && wplan.companions) World.syncStandCompanions(newState, wplan.companions, Object.assign({}, world.npcs, wplan.npcs), world.companions);
  const newNotes = { ...notes }; for (const [k, v] of Object.entries(out.dmNotes)) { if (v === null) delete newNotes[k]; else newNotes[k] = v; }
  const kn = World.knowledgeNote(World.knowledgeCheck(newState));
  if (kn) { newNotes.kenniscontrole = kn; console.log("let op:", kn); } else delete newNotes.kenniscontrole;
  { const sn = Tracker.guardNote({ errors: [], warnings: guard.warnings }); if (sn) newNotes.standcontrole = sn; else delete newNotes.standcontrole; }
  up[cp(cid, "dmnotes")] = Object.keys(newNotes).length ? newNotes : null;
  const worldPrev = []; let mapPrev = [];
  if (MAPL) try {
    const mapNow = get("/dnd/" + cp(cid, "map")), nc = (wplan && wplan.calendar) || (world && world.calendar) || null;
    const sc = (out.statePatch && out.statePatch.inGame && out.statePatch.inGame.location) || (state.inGame && state.inGame.location) || "";
    const pl = MAPL.determinePlace({ id: out.place, locName: out.location && out.location.name, sceneText: sc, region: (out.worldDelta && out.worldDelta.region) || (world && world.sceneRegion) || null });
    const vis = MAPL.planVisit(mapNow, pl, nc && nc.y ? { y: nc.y, m: nc.m, d: nc.d } : null, out.location ? slug(out.location.name) : null, now);
    Object.keys(vis.set).forEach(p => { up[cp(cid, p)] = vis.set[p]; }); mapPrev = vis.prev;
  } catch (e) { console.log("let op: kaart niet bijgewerkt (" + e.message + ")"); }
  if (world && (wplan || (out.worldDelta && out.worldDelta.region))) {
    const cm = World.commitPaths(world, wplan || { npcs: {}, quests: {}, clocks: {}, calendar: null, divergences: [], events: [] }, { now: now, region: out.worldDelta && out.worldDelta.region, newKey: pushId });
    Object.keys(cm.set).forEach(pth => { up[cp(cid, pth)] = cm.set[pth]; });
    cm.prev.forEach(x => worldPrev.push(x));
  }
  { const ch = Tracker.changes(state, newState, out.why); if (ch.length) nm.changes = ch; }
  const sj = JSON.stringify(newState), rk = String(round + 1).padStart(5, "0");
  up[cp(cid, "state")] = sj;
  up[cp(cid, "stands/" + rk)] = { json: sj, round: round + 1, t: now, undo: { nextState: sj, scene: sceneUndo, created: created, mapPrev: mapPrev, worldPrev: worldPrev, prevNotes: Object.keys(notes).length ? notes : null, prevState: typeof stateStr === "string" ? stateStr : "{}", turn, pend: pendE.map(([k, p]) => ({ uid: k, ...p })), msgs: msgKeys, logs: logKeys } };
  up[cp(cid, "usage/" + rk)] = { prompt: 0, cached: 0, out: 0, model: "claude-code" };
  up[cp(cid, "pending")] = null;
  up["campaignIndex/" + cid + "/lastPlayed"] = now; up["campaignIndex/" + cid + "/round"] = round + 1;
  const aw = {}; out.nextTurn.awaiting.forEach(n => { aw[n] = true; });
  const major = (wplan && wplan.major) || [];
  const hand = out.nextTurn.handoff || (major.length ? { to: "claude", reason: "Na een groot moment: " + major.slice(0, 3).join("; "), auto: true } : null);
  up[cp(cid, "turn")] = { handoff: hand, round: round + 1, status: "waiting", awaiting: aw, prompt: out.nextTurn.prompt, blind: out.nextTurn.blind, checks: out.nextTurn.checks || null, mode: out.nextTurn.awaiting.length > 1 ? "all" : "single" };
  if (flags.proef) { console.log("Proef gelukt: alle controles zijn gedaan en er is niets geschreven. Laat --proef weg om de beurt op te slaan."); return; }
  /* vlak voor het schrijven opnieuw kijken: heeft de app de beurt intussen overgenomen of is hij al verwerkt? */
  { const nu = get("/dnd/" + cp(cid, "turn"), null, true); if (!nu || nu.round !== round || (!flags["buiten-beurt"] && nu.status !== "claude")) throw new Error("De beurt is intussen veranderd (ronde " + (nu && nu.round) + ", status " + (nu && nu.status) + "); niets is opgeslagen."); }
  update(up);
  console.log("Beurt geschreven: ronde " + (round + 1) + ", aan zet: " + out.nextTurn.awaiting.join(", ") + " (" + out.nextTurn.prompt + ")");
  if ((round + 1) % 10 === 0) console.log("Tip: maak nu een samenvatting (summary-opdracht); er zijn 10 tot 15 rondes sinds de vorige.");
}
/* Anders vertellen: alleen de woorden van de laatste vertelling; wat er gebeurde verandert niet. */
function cmdRetell(cid, file, flags) {
  if (!cid || !file) throw new Error("gebruik: retell <cid> <bestand.txt>");
  const text = fs.readFileSync(file, "utf8").trim(); if (!text) throw new Error("de nieuwe tekst is leeg");
  const turn = get("/dnd/" + cp(cid, "turn"));
  if ((!turn || turn.status !== "waiting") && !flags.force) throw new Error("De beurt wacht niet op de spelers (status " + (turn && turn.status) + "); niets is gewijzigd.");
  { const idx = get("/dnd/campaignIndex/" + cid) || {}, allChars = get("/dnd/characters") || {}; checkMarkers(cid, text, partyFilter(allChars, idx.party || null), [], flags); }
  const msgs = get("/dnd/" + cp(cid, "messages"), "--order-by-key --limit-to-last 20") || {};
  const k = Object.keys(msgs).sort().reverse().find(x => msgs[x].type === "narration"); if (!k) throw new Error("geen vertelling gevonden");
  const nums = t => String(t).match(/[0-9]+/g) || [], missing = [...new Set(nums(msgs[k].text).filter(n => nums(text).indexOf(n) < 0))];
  if (missing.length) console.log("let op: deze getallen uit de oude tekst ontbreken in de nieuwe: " + missing.join(", "));
  update({ [cp(cid, "messages/" + k + "/text")]: text });
  console.log("Vertelling van ronde " + msgs[k].round + " herschreven (worpen, Stand en beurt ongewijzigd).");
}
function cmdSummary(cid, upTo, file) {
  const ss = get("/dnd/" + cp(cid, "summaries")) || {}; let covered = 0; vals(ss).forEach(s => { if ((s.toRound || 0) < Number(upTo)) covered = Math.max(covered, s.toRound || 0); }); /* een samenvatting t/m dezelfde ronde overschrijven mag, zonder dat fromRound verschuift */
  update({ [cp(cid, "summaries/" + String(upTo).padStart(5, "0"))]: { fromRound: covered + 1, toRound: Number(upTo), text: fs.readFileSync(file, "utf8").trim(), t: Date.now() } });
  console.log("Samenvatting opgeslagen t/m ronde " + upTo);
}
/* Welke samenvattingen moeten nog gemaakt worden? Toont per verhaal de eerdere samenvatting en de nieuwe berichten, plus de schrijfregels uit de app. */
function cmdSummaryTodo(cid, flags) {
  const idx = get("/dnd/campaignIndex") || {};
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const i0 = html.indexOf("const SUMSYS='"), i1 = i0 < 0 ? -1 : html.indexOf("';", i0);
  const rules = i1 > i0 ? html.slice(i0 + 14, i1).split("\\'").join("'") : "Vat de nieuwe berichten samen in helder Nederlands, maximaal 180 woorden.";
  const rulesFor = (id, txt) => { const S0 = settingOf(id), R0 = Rulesets.get(S0.ruleset); return txt.replace("D&D-campagne", R0.id === "dnd2024" ? "D&D-campagne" : R0.name + "-campagne").replace("Midden-aarde", S0.prompt.world); };
  const min = flags.force ? 4 : 10, max = 15; /* per 10 tot 15 rondes; nooit losse kleine stukjes */ let n = 0;
  for (const [id, v] of Object.entries(idx)) {
    if (cid && cid !== id) continue;
    const ss = get("/dnd/" + cp(id, "summaries")) || {}; let covered = 0; vals(ss).forEach(s => { covered = Math.max(covered, s.toRound || 0); });
    let msgs = sortedVals(get("/dnd/" + cp(id, "messages"), "--order-by-key --limit-to-last 500")).filter(x => x.type !== "system" && x.round > covered);
    const latest = msgs.reduce((a, x) => Math.max(a, x.round || 0), 0);
    if (!flags.force && latest - covered >= min) msgs = msgs.filter(x => x.round <= covered + max);
    const upTo = msgs.reduce((a, x) => Math.max(a, x.round || 0), 0);
    if (upTo - covered < min || msgs.length < 4) { console.log("- " + id + " | " + v.title + ": nog niets te doen (gedekt t/m ronde " + covered + ", laatste ronde " + upTo + ")"); continue; }
    n++;
    console.log(["", "===== " + id + " | " + v.title + " | samenvatting nodig voor ronde " + (covered + 1) + " t/m " + upTo + " =====", "# SCHRIJFREGELS", rulesFor(id, rules), "", "# EERDERE SAMENVATTING", sortedVals(ss).map(s => s.text).join("\n\n") || "(geen)", "", "# NIEUWE BERICHTEN", msgs.map(x => (x.type === "narration" ? "DM" : x.author) + ": " + x.text).join("\n\n"), "", "# OPSLAAN", "Schrijf de samenvatting (zonder kopjes) naar een tijdelijk bestand en draai: node dnd/tools/claude-dm.js summary " + id + " " + upTo + " <bestand>"].join("\n"));
  }
  if (!n) console.log("Geen samenvattingen nodig (gebruik --force om vanaf 4 berichten toch samen te vatten).");
}
function cmdCanonPut(cid, id, title, file, flags) {
  const old = get("/dnd/" + cp(cid, "canon/" + id)) || {};
  const rec = { ...old, title, text: fs.readFileSync(file, "utf8"), t: Date.now() };
  if (flags.opening) rec.opening = true;
  if (typeof flags.keywords === "string") rec.keywords = flags.keywords;
  update({ [cp(cid, "canon/" + id)]: rec });
  console.log("Canon-document '" + id + "' opgeslagen (" + rec.text.length + " tekens)");
}
function cmdNew(title, flags) {
  if (!title) throw new Error("Geef een titel: new \"Titel\" [--from=c1] [--setting=<id> --party=Speler=personagesleutel,...]");
  if (typeof flags.setting === "string" && flags.setting !== Settings.DEFAULT_ID) return cmdNewOther(title, flags);
  const tpl = get("/dnd/worldTemplate"), src = typeof flags.from === "string" ? flags.from : "sjabloon", canon = src === "sjabloon" ? (tpl && tpl.canon) : get("/dnd/" + cp(src, "canon"));
  if (!canon) throw new Error("Geen canon gevonden (" + src + "); draai build-world-template.js of gebruik --from=<verhaal>");
  if (!tpl || !tpl.world) throw new Error("Wereldsjabloon ontbreekt (draai build-world-template.js)");
  const id = pushId(), now = Date.now(), up = {};
  up["campaignIndex/" + id] = { title: title, created: now, lastPlayed: now, round: 0, openingBy: "claude" };
  up[cp(id, "canon")] = canon; up[cp(id, "world")] = tpl.world; if (tpl.dmnotes) up[cp(id, "dmnotes")] = tpl.dmnotes;
  up[cp(id, "turn")] = { round: 0, status: "claude", awaiting: null, handoff: { to: "claude", reason: "Openingsbeurt van het verhaal" } };
  update(up);
  console.log("Verhaal aangemaakt: " + id + " (" + title + "). Speel de opening: node dnd/tools/claude-dm.js context " + id + " --canon");
}
/* Nieuw verhaal in een andere setting dan Midden-aarde (zelfde opbouw als "Nieuw verhaal" in de app): canon uit de setting (A1, R1 van het spelsysteem, C1, S1-S3), leeg wereldregister, snapshot van de setting. */
function cmdNewOther(title, flags) {
  const sid = flags.setting;
  if (!Settings.SETTINGS[sid]) { try { const raw = get("/dnd/settings/" + sid + "/json"); if (raw) Settings.registerCustom(Object.assign(JSON.parse(raw), { id: sid })); } catch (e) { /* onbekend */ } }
  if (!Settings.SETTINGS[sid]) throw new Error("Onbekende setting: " + sid + " (bekend: " + Settings.list().map(x => x.id).join(", ") + ")");
  const S = Settings.get(sid), cd = Settings.canonDocs(sid); if (!cd) throw new Error("Deze setting heeft geen canon.");
  const R = Rulesets.get(S.ruleset);
  if (R.id === "dnd2024") { const r1 = get("/dnd/worldTemplateBijbel/canon/r1_regels_2024"); if (r1) cd.r1_regels_2024 = r1; }
  const party = {}; String(flags.party || "").split(",").map(x => x.trim()).filter(Boolean).forEach(x => { const i = x.indexOf("="); party[i < 0 ? x : x.slice(0, i)] = i < 0 ? "" : x.slice(i + 1); });
  if (!Object.keys(party).length) throw new Error("Geef de spelers: --party=Gerben=<personagesleutel>[,Maurits=<sleutel>] (een lege sleutel = nog een personage te maken)");
  const id = pushId(), now = Date.now(), up = {};
  if (typeof flags.start === "string" && flags.start.trim()) cd.p1_startsituatie = { title: "P1 Startsituatie (opgegeven door de spelers)", text: "# P1 Startsituatie\n" + flags.start.trim(), t: now };
  up["campaignIndex/" + id] = { title: title, created: now, lastPlayed: now, round: 0, party: party, ownTables: true, settingId: sid, snap: true, openingBy: "claude" };
  /* een uitgebreid regeldocument dat niet in de openbare repo mag (dnd/_prive/regels/<spelsysteem>-r1.md) gaat voor */
  const eigen = ["-r1-kort.md", "-r1.md"].map(x => require("path").join(__dirname, "..", "_prive", "regels", R.id + x)).find(f => require("fs").existsSync(f));
  if (cd.r1_regelreferentie && eigen) { cd.r1_regelreferentie.text = require("fs").readFileSync(eigen, "utf8"); console.log("Privé-regeldocument gebruikt als R1 (" + cd.r1_regelreferentie.text.length + " tekens)"); }
  up[cp(id, "canon")] = cd; up[cp(id, "world")] = { lastRound: 0 }; up[cp(id, "setting")] = JSON.stringify(S);
  up[cp(id, "turn")] = { round: 0, status: "claude", awaiting: null, handoff: { to: "claude", reason: "Openingsbeurt van het verhaal" } };
  update(up);
  console.log("Verhaal aangemaakt: " + id + " (" + title + "; setting " + S.name + ", spelsysteem " + R.label + "). Speel de opening: node dnd/tools/claude-dm.js context " + id + " --canon");
}
/* Een patch met "+2" of "-1" telt bij elke keer draaien opnieuw; de rest van een patch mag gerust nog eens. */
const relativePatch = patch => Object.values((patch && patch.pcs) || {}).some(p => p && p.qty && Object.values(p.qty).some(v => typeof v === "string" && /^\s*[+\-\u2212]/.test(v)));
const stable = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(n => [n, x[n]])) : x);
/* Losse statePatch (bijv. dagboek aanvullen) zonder beurt: deep merge in de Stand en in de laatste Stand-versie; ronde, status en aan-zet blijven onaangeroerd. */
function cmdStatePatch(cid, file, flags) {
  const patch = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) throw new Error("Patch moet een JSON-object zijn.");
  const notes = cleanNotes(patch.dmNotes); delete patch.dmNotes; /* DM-notities horen niet in de Stand: die zien de spelers */
  let seenFile = null, seen = {}, seenKey = "";
  if (relativePatch(patch)) {
    const turn = get("/dnd/" + cp(cid, "turn")) || {};
    seenKey = (turn.round || 0) + ":" + crypto.createHash("sha1").update(stable(patch)).digest("hex"); seenFile = localFile(cid, "-patches");
    try { seen = JSON.parse(fs.readFileSync(seenFile, "utf8")); } catch (e) { /* nog niets toegepast */ }
    if (seen[seenKey] && !flags.nogmaals) throw new Error("Deze wijziging met +/- is in deze ronde al toegepast (" + new Date(seen[seenKey]).toLocaleTimeString("nl-NL") + "); niets is opgeslagen. Is het echt een tweede keer (bv. nog eens betaald), voeg dan --nogmaals toe.");
  }
  const stateStr = get("/dnd/" + cp(cid, "state")) || "{}";
  Missie.normalize(patch);
  const mergedState = deepMerge(JSON.parse(typeof stateStr === "string" ? stateStr : JSON.stringify(stateStr)), patch);
  if (patch.missie !== undefined) {
    missieControle(patch, mergedState, buildMapLib(settingOf(cid)), flags.force);
    const ronde = (get("/dnd/" + cp(cid, "turn")) || {}).round || 0;
    Missie.stamp(JSON.parse(typeof stateStr === "string" ? stateStr : JSON.stringify(stateStr)), mergedState, ronde, Missie.dateOf(mergedState)).forEach(t => console.log("missiekaart:", t));
  }
  { const e = Stock.apply(mergedState, usedOf(get("/dnd/characters"))); if (e.length && !flags.force) throw new Error("inventory of lijsten kloppen niet:\n- " + e.join("\n- ") + "\nNiets is opgeslagen."); }
  Stats.updateLow(mergedState);
  const merged = JSON.stringify(mergedState);
  { const g = Tracker.guard(JSON.parse(typeof stateStr === "string" ? stateStr : JSON.stringify(stateStr)), mergedState, vals(get("/dnd/characters")));
    if (g.errors.length && !flags.force) throw new Error("onmogelijke waarden:\n- " + g.errors.map(e => e.replace(/ \([^()]*\)$/, "")).join("\n- ") + "\nNiets is opgeslagen. Klopt het toch, gebruik --force.");
    g.warnings.concat(World.questCheck(get("/dnd/" + cp(cid, "world/quests")), JSON.parse(typeof stateStr === "string" ? stateStr : JSON.stringify(stateStr)), mergedState), World.deadCheck(get("/dnd/" + cp(cid, "world/npcs")), JSON.parse(typeof stateStr === "string" ? stateStr : JSON.stringify(stateStr)), mergedState)).forEach(w => console.log("let op (stand):", w)); }
  const kn = World.knowledgeNote(World.knowledgeCheck(mergedState));
  /* vlak voor het schrijven opnieuw kijken: is intussen een beurt weggeschreven, dan zou deze patch die overschrijven */
  if ((get("/dnd/" + cp(cid, "state"), null, true) || "{}") !== stateStr) throw new Error("De Stand is intussen veranderd (waarschijnlijk is er net een beurt geschreven); niets is opgeslagen. Voer de opdracht opnieuw uit.");
  const up = { [cp(cid, "state")]: merged, [cp(cid, "dmnotes/kenniscontrole")]: kn };
  if (kn) console.log("let op:", kn);
  const lastS = get("/dnd/" + cp(cid, "stands"), "--order-by-key --limit-to-last 1");
  const lastKey = lastS ? Object.keys(lastS)[0] : null;
  if (lastKey) up[cp(cid, "stands/" + lastKey + "/json")] = merged;
  Object.entries(notes).forEach(([k, v]) => {
    up[cp(cid, "dmnotes/" + k)] = v;
    if (lastKey && lastS[lastKey].undo) up[cp(cid, "stands/" + lastKey + "/undo/prevNotes/" + k)] = v; /* anders wist "Terug" de notitie weer */
  });
  update(up);
  if (seenFile) try { seen[seenKey] = Date.now(); fs.mkdirSync(SNAPDIR, { recursive: true }); fs.writeFileSync(seenFile, JSON.stringify(seen)); } catch (e) { console.error("let op: niet onthouden dat deze patch is toegepast (" + e.message + "); draai hem niet nog eens."); }
  console.log("Stand bijgewerkt (ronde, status en aan-zet ongewijzigd)." + (Object.keys(notes).length ? " DM-notities: " + Object.keys(notes).length + "." : ""));
}
function cmdMemory(cid, text) { update({ [cp(cid, "memories/" + pushId())]: { text, by: "Claude", t: Date.now() } }); console.log("Herinnering toegevoegd."); }

/* Logboek bekijken en opschonen (Dagboek, tabblad Logboek). Alleen voor oudere rondes; verwijder of vervang nooit regels van de lopende ronde (Terug verwijdert die op sleutel). */
function cmdLog(cid, flags) {
  const L = get("/dnd/" + cp(cid, "log")) || {};
  const van = flags.van ? Number(flags.van) : 0, tot = flags.tot ? Number(flags.tot) : 1e9;
  Object.keys(L).sort().filter(k => (L[k].round || 0) >= van && (L[k].round || 0) <= tot).forEach(k => console.log(k + " | r" + (L[k].round || "?") + " | " + (L[k].inGameDate || "") + " | " + (L[k].fact || "")));
}
function cmdLogEdit(cid, file) {
  const ed = JSON.parse(fs.readFileSync(file, "utf8"));
  const L = get("/dnd/" + cp(cid, "log")) || {};
  const bak = path.join(os.tmpdir(), "dnd-log-backup-" + Date.now() + ".json"); fs.writeFileSync(bak, JSON.stringify(L));
  const up = {}; let del = 0, rep = 0;
  (ed.delete || []).forEach(k => { if (!L[k]) throw new Error("onbekende sleutel " + k); up[cp(cid, "log/" + k)] = null; del++; });
  (ed.replace || []).forEach(r => {
    const ks = r.keys || []; if (!ks.length || !r.fact) throw new Error("replace heeft keys en fact nodig");
    ks.forEach(k => { if (!L[k]) throw new Error("onbekende sleutel " + k); });
    up[cp(cid, "log/" + ks[0] + "/fact")] = String(r.fact);
    if (r.inGameDate) up[cp(cid, "log/" + ks[0] + "/inGameDate")] = String(r.inGameDate);
    ks.slice(1).forEach(k => { up[cp(cid, "log/" + k)] = null; del++; }); rep++;
  });
  if (!Object.keys(up).length) { console.log("Niets te doen."); return; }
  update(up);
  console.log("Logboek bijgewerkt: " + rep + " samengevoegd/vervangen, " + del + " verwijderd. Back-up van de oude log: " + bak);
}

/* Star Wars opzoeken in de privé regeldata: een talent, species, career of specialization */
function cmdSw(name) {
  const d = get("/dnd/rules/sw"); if (!Sw.ok(d)) return console.log("Geen Star Wars-regeldata in dnd/rules/sw.");
  if (!name) return console.log("Species: " + vals(d.species).map(s => s.name).join(", ") + "\nCareers: " + Object.entries(d.careers).map(([k, v]) => k + " (" + Object.keys(v.specs || {}).join(", ") + ")").join("; ") + "\nTalents: " + Object.keys(d.talents).length + " (zoek met: sw <naam>)");
  const out = [], so = Sw.speciesOf(d, name), cr = Sw.careerOf(d, name), q = Sw.norm(name);
  if (so) out.push(so.name + ": " + Object.entries(so.ch).map(([k, v]) => k + " " + v).join(", ") + "; Wound " + so.wt + " + Brawn, Strain " + so.st + " + Willpower, " + so.xp + " XP\n" + vals(so.traits).join("\n"));
  if (cr) out.push(cr.name + ": career skills " + (vals(cr.skills).join(", ") || "geen") + "; specializations " + Object.keys(cr.specs || {}).join(", "));
  Object.entries(d.careers).forEach(([c, v]) => Object.entries(v.specs || {}).forEach(([k, s]) => { if (Sw.norm(k) === q) out.push(k + " (" + c + "): skills " + (vals(s.skills).join(", ") || "geen") + "\n" + Sw.treeText(s)); }));
  Object.entries(d.talents).filter(([k]) => Sw.norm(k).includes(q)).forEach(([k, t]) => out.push(Sw.title(k) + ": " + t));
  console.log(out.join("\n\n") || "Niets gevonden voor: " + name);
}

/* ---------- main ---------- */
const argv = process.argv.slice(2), flags = {}, pos = [];
for (const a of argv) { if (a.startsWith("--")) { const i = a.indexOf("="), k = i < 0 ? a.slice(2) : a.slice(2, i); flags[k] = i < 0 ? true : a.slice(i + 1); } else pos.push(a); } /* waarde = alles na het eerste = (ook --party=Gerben=sleutel) */
function main() { try {
  const cmd = pos[0];
  if (cmd === "status") cmdStatus();
  else if (cmd === "context") cmdContext(pos[1], flags);
  else if (cmd === "prompt") cmdPrompt(pos[1]);
  else if (cmd === "taalcheck") cmdTaalcheck(pos[1], flags).catch(e => { console.error("FOUT:", e.message); process.exit(1); });
  else if (cmd === "notes") cmdNotes(pos[1], pos.slice(2).join(" "));
  else if (cmd === "npc") cmdNpc(pos[1], pos.slice(2).join(" "));
  else if (cmd === "canon") cmdCanon(pos[1], pos.slice(2).join(","));
  else if (cmd === "apply") cmdApply(pos[1], pos[2], flags);
  else if (cmd === "summary") cmdSummary(pos[1], pos[2], pos[3]);
  else if (cmd === "summary-todo") cmdSummaryTodo(pos[1], flags);
  else if (cmd === "canon-put") cmdCanonPut(pos[1], pos[2], pos[3], pos[4], flags);
  else if (cmd === "state-patch") cmdStatePatch(pos[1], pos[2], flags);
  else if (cmd === "log") cmdLog(pos[1], flags);
  else if (cmd === "log-edit") cmdLogEdit(pos[1], pos[2]);
  else if (cmd === "retell") cmdRetell(pos[1], pos[2], flags);
  else if (cmd === "memory-add") cmdMemory(pos[1], pos[2]);
  else if (cmd === "level-up") cmdLevelUp(pos[1], pos[2], pos[3], pos.slice(4).join(" "));
  else if (cmd === "level-up-ack") cmdLevelUpAck(pos[1], pos[2]);
  else if (cmd === "companion-level") cmdCompanionLevel(pos[1], pos[2], pos[3]);
  else if (cmd === "companion-variant") cmdCompanionVariant(pos[1], pos[2]);
  else if (cmd === "table-set") cmdTableSet(pos[1], pos[2]);
  else if (cmd === "table-reply") cmdTableReply(pos[1], pos[2]);
  else if (cmd === "table-show") cmdTableShow(pos[1]);
  else if (cmd === "new") cmdNew(pos[1], flags);
  else if (cmd === "sw") cmdSw(pos.slice(1).join(" "));
  else console.log("Gebruik: status | context <cid> [--canon] | canon <cid> <id,id> | apply <cid> <json> [--force] [--buiten-beurt] | state-patch <cid> <json> [--nogmaals] | summary <cid> <totRonde> <bestand> | canon-put <cid> <id> <titel> <bestand> | memory-add <cid> <tekst>");
} catch (e) { console.error("FOUT:", e.message); process.exit(1); } }
{ const pf = prefetchFor(pos[0], pos[1], flags); if (pf) pf.then(main, main); else main(); }
