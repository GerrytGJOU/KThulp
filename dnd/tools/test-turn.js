#!/usr/bin/env node
/* Test dat een DM-beurt wordt weggeschreven, langs beide routes ("claude-dm.js apply" en resolve() in index.html),
   dat gelijktijdige pogingen nooit tot een dubbele beurt leiden, en dat "Terug" alles herstelt zonder latere wijzigingen ongemerkt te wissen.
   Alles met testdubbels en een verzonnen verhaal; er gaat niets naar Firebase of een AI-model.
   Gebruik: node dnd/tools/test-turn.js */
"use strict";
const fs = require("fs"), path = require("path");
const parts = p => String(p || "").split("/").filter(Boolean);
const getP = (db, p) => parts(p).reduce((o, k) => (o == null ? undefined : o[k]), db);
function setP(db, p, v) { const a = parts(p), l = a.pop(); let o = db; a.forEach(k => { if (typeof o[k] !== "object" || !o[k]) o[k] = {}; o = o[k]; }); if (v === null || v === undefined) delete o[l]; else o[l] = JSON.parse(JSON.stringify(v)); }
const lastKeys = (v, n) => v && n ? Object.fromEntries(Object.keys(v).sort().slice(-n).map(k => [k, v[k]])) : v;

/* ---------- als voorlader (node -r) vervangt dit bestand de Firebase CLI door een lokaal JSON-bestand ---------- */
if (process.env.DND_FAKEDB && require.main !== module) {
  const file = process.env.DND_FAKEDB;
  let raced = false, failed = false;
  require("child_process").spawnSync = cmd => {
    const m = cmd.match(/^firebase database:(get|update) "?([^" ]+)"?(?: "([^"]+)")?/);
    if (!m) return { status: 1, stderr: "testdubbel kent dit niet: " + cmd };
    const db = JSON.parse(fs.readFileSync(file, "utf8")), lim = cmd.match(/--limit-to-last (\d+)/);
    if (m[1] === "get") {
      const v = lastKeys(getP(db, m[2]), lim && Number(lim[1])), out = JSON.stringify(v === undefined ? null : v);
      /* DND_RACE: direct nadat de beurt voor het eerst gelezen is, neemt iemand anders hem over */
      if (process.env.DND_RACE && !raced && /\/turn$/.test(m[2])) { raced = true; setP(db, m[2] + "/status", process.env.DND_RACE); fs.writeFileSync(file, JSON.stringify(db)); }
      return { status: 0, stdout: out };
    }
    /* DND_FAIL: de eerste schrijfactie wordt geweigerd zoals bij een verlopen aanmelding */
    if (process.env.DND_FAIL && !failed) { failed = true; return { status: 1, stderr: "Authentication Error: Your credentials are no longer valid." }; }
    const u = JSON.parse(fs.readFileSync(m[3], "utf8")); Object.keys(u).forEach(k => setP(db, m[2] + "/" + k, u[k])); fs.writeFileSync(file, JSON.stringify(db)); return { status: 0, stdout: "" };
  };
  /* claude-dm.js leest ook parallel met spawn (prefetch): zonder deze dubbel zou de test de echte database lezen */
  const { EventEmitter } = require("events"), child = require("child_process");
  child.spawn = cmd => {
    const c = new EventEmitter(); c.stdout = new EventEmitter();
    process.nextTick(() => { const r = child.spawnSync(cmd); if (r.stdout) c.stdout.emit("data", r.stdout); c.emit("close", r.status); });
    return c;
  };
  return;
}

const assert = require("assert"), os = require("os"), vm = require("vm"), { spawnSync } = require("child_process");
const DND = path.join(__dirname, "..");
const World = require("../world.js"), DNDPromptAdapt = require("../prompt-adapt.js"), BattleMap = require("../battlemap.js"), Tracker = require("../tracker.js"), Archive = require("../archive.js"), Undo = require("../undo.js"), DNDSturing = require("../sturing.js"), MapData = require("../map-data.js"), MapLib = require("../map-lib.js");
const mapLib = MapLib.make(MapLib.fromLegacy(MapData)), PLACE = mapLib.ids[0];
let pushed = 0;

const seed = status => ({ dnd: { config: { dmMode: "gemini", geminiKey: "test" }, characters: { aria: { name: "Aria", player: "Anna", level: 3, abilities: {}, hpMax: 12 } },
  campaignIndex: { T1: { title: "Testverhaal", round: 1, party: { Anna: "aria" } } },
  campaigns: { T1: { turn: { round: 1, status, awaiting: null }, scene: "poort", state: JSON.stringify({ pcs: { Aria: { player: "Anna", hp: { current: 12, max: 12 }, resources: { "Second Wind": "2/2" } } }, npcs: { Wim: { status: "nors" } } }), world: { lastRound: 1, calendar: { y: 3018, m: 10, d: 24 } },
    canon: { a1: { title: "A1", text: "testcanon" } }, pending: { u1: { round: 1, name: "Anna", text: "Ik kijk rond.", t: 1 } } } } } });
const dmTurn = { narration: "Buiten begint het te regenen.", why: { Aria: "je glijdt uit" }, place: PLACE, location: { name: "Kelder", description: "d", visual: "v" }, newNpcs: [{ name: "Nel", visual: "x" }], statePatch: { pcs: { Aria: { hp: { current: 7 }, resources: { "Second Wind": "1/2" } } }, documents: { briefje: { title: "Briefje", kind: "brief", text: "Kom morgen." } } }, logEntries: [{ fact: "Het regent." }], nextTurn: { awaiting: ["Anna"], prompt: "Wat doet Aria?" } };

/* gemeenschappelijke eisen aan een verwerkte beurt */
function checkTurn(c) {
  assert.strictEqual(c.turn.round, 2, "ronde is niet opgehoogd");
  assert.strictEqual(c.turn.status, "waiting");
  const narr = Object.values(c.messages || {}).filter(m => m.type === "narration");
  assert.strictEqual(narr.length, 1, "geen vertelling weggeschreven");
  assert.deepStrictEqual(narr[0].docs, ["briefje"], "nieuw stuk niet gemeld bij het bericht");
  assert.strictEqual(JSON.parse(c.state).documents.briefje.round, 2);
  assert(c.map && JSON.stringify(c.map).includes(PLACE), "kaartplaats niet bijgewerkt");
  assert.deepStrictEqual(narr[0].changes, ["Aria: HP 12 → 7, Second Wind 2/2 → 1/2 (je glijdt uit)"], "wijzigingen niet bij het bericht");
  const undo = c.stands["00002"].undo;
  assert.deepStrictEqual(undo.created.slice().sort(), ["locations/kelder", "npcs/nel"]);
  assert(Array.isArray(undo.mapPrev) && undo.mapPrev.length, "kaart staat niet in het terugdraairecord");
  assert(!undo.turn.claim && !undo.turn.writing && !c.turn.claim && !c.turn.writing, "claim blijft achter in de beurt");
}

function runApply(data, race, turn, args, fail, snapDir) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dnd-turn-")), db = path.join(dir, "db.json"), dm = path.join(dir, "dm.json");
  fs.writeFileSync(db, JSON.stringify(data)); fs.writeFileSync(dm, JSON.stringify(turn || dmTurn));
  try {
    const r = spawnSync(process.execPath, ["-r", __filename, path.join(__dirname, "claude-dm.js"), "apply", "T1", dm].concat(args || []), { encoding: "utf8", env: Object.assign({}, process.env, { DND_FAKEDB: db, DND_RACE: race || "", DND_FAIL: fail || "", DND_SNAPDIR: snapDir || dir }) });
    const all = JSON.parse(fs.readFileSync(db, "utf8")).dnd;
    return { code: r.status, out: (r.stderr || r.stdout || "").trim(), camp: all.campaigns.T1, npcs: all.npcs, locations: all.locations };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
function applyTwice() {
  for (const args of [[], ["--force"]]) {
    const r = runApply(seed("waiting"), null, null, args);
    assert.notStrictEqual(r.code, 0, "apply schreef een al verwerkte beurt (" + args + ")"); assert(/al verwerkt/.test(r.out), r.out);
    assert(!r.camp.messages && r.camp.turn.round === 1, "er is toch iets weggeschreven");
  }
}
function applyOutsideTurn() {
  const r = runApply(seed("waiting"), null, null, ["--buiten-beurt"]);
  assert.strictEqual(r.code, 0, r.out); assert.strictEqual(r.camp.turn.round, 2);
}
function authRetry() {
  const r = runApply(seed("claude"), null, null, null, "auth");
  assert.strictEqual(r.code, 0, r.out); checkTurn(r.camp);
}
/* een verhaal met state-patch na state-patch op dezelfde database */
function patcher(data) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dnd-turn-")), db = path.join(dir, "db.json"), p = path.join(dir, "p.json");
  fs.writeFileSync(db, JSON.stringify(data));
  return {
    run: (patch, args) => { fs.writeFileSync(p, JSON.stringify(patch)); const r = spawnSync(process.execPath, ["-r", __filename, path.join(__dirname, "claude-dm.js"), "state-patch", "T1", p].concat(args || []), { encoding: "utf8", env: Object.assign({}, process.env, { DND_FAKEDB: db, DND_SNAPDIR: dir }) }); return { code: r.status, out: (r.stderr || "") + (r.stdout || "") }; },
    camp: () => JSON.parse(fs.readFileSync(db, "utf8")).dnd.campaigns.T1,
    edit: fn => { const d = JSON.parse(fs.readFileSync(db, "utf8")); fn(d.dnd.campaigns.T1); fs.writeFileSync(db, JSON.stringify(d)); },
    done: () => fs.rmSync(dir, { recursive: true, force: true })
  };
}
function patchTwice() {
  const data = seed("waiting"); data.dnd.campaigns.T1.state = JSON.stringify({ pcs: { Aria: { inventory: [{ name: "GP", qty: 10 }] } } });
  const x = patcher(data), pay = { pcs: { Aria: { qty: { GP: "-3" } } } }, gp = () => JSON.parse(x.camp().state).pcs.Aria.inventory[0].qty;
  try {
    let r = x.run(pay); assert.strictEqual(r.code, 0, r.out); assert.strictEqual(gp(), 7);
    r = x.run(pay); assert.notStrictEqual(r.code, 0, "dezelfde betaling ging twee keer"); assert.strictEqual(gp(), 7);
    r = x.run(pay, ["--nogmaals"]); assert.strictEqual(r.code, 0, r.out); assert.strictEqual(gp(), 4);
    x.edit(c => { c.turn.round = 2; }); r = x.run(pay); assert.strictEqual(r.code, 0, "in een volgende ronde moet het wel kunnen: " + r.out); assert.strictEqual(gp(), 1);
  } finally { x.done(); }
}
function patchNotes() {
  const data = seed("waiting"); data.dnd.campaigns.T1.stands = { "00001": { round: 1, undo: { prevNotes: { oud: "a" } } } };
  const x = patcher(data), lang = "b".repeat(900), teLang = "c".repeat(2100);
  try {
    let n = x.run({ dmNotes: { lang: lang, te_lang: teLang } }); assert.strictEqual(n.code, 0, n.out);
    assert.strictEqual(x.camp().dmnotes.lang, lang, "notitie ongemerkt ingekort"); assert.strictEqual(x.camp().dmnotes.te_lang.length, 2000); assert(/afgekapt/.test(n.out), n.out);
    assert.strictEqual(x.camp().stands["00001"].undo.prevNotes.lang, lang, "Terug zou de notitie wissen"); assert.strictEqual(x.camp().stands["00001"].undo.prevNotes.oud, "a");
    const r = x.run({ dmNotes: { "Klok A": "1/6" } }); assert.strictEqual(r.code, 0, r.out);
    assert.strictEqual(x.camp().dmnotes.klok_a, "1/6"); assert(!/dmNotes|1\/6/.test(x.camp().state), "DM-notitie staat in de Stand");
  } finally { x.done(); }
}
function viaClaudeDm() {
  const r = runApply(seed("claude"));
  assert.strictEqual(r.code, 0, r.out);
  checkTurn(r.camp);
  assert.deepStrictEqual([r.npcs.nel.round, r.locations.kelder.round], [2, 2], "ronde ontbreekt bij nieuwe persoon of plek");
}
function claudeDmYields() {
  const r = runApply(seed("claude"), "resolving");
  assert.notStrictEqual(r.code, 0, "apply schreef toch terwijl de app de beurt had overgenomen");
  assert(!r.camp.messages && r.camp.turn.round === 1, "er is toch iets weggeschreven");
}

/* resolve() en parseDM() komen letterlijk uit index.html; de rest van de app is hier een dubbel. Alle "apparaten" delen dezelfde database. */
function device(data, llm) {
  const html = fs.readFileSync(path.join(DND, "index.html"), "utf8");
  const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert(a >= 0 && b > a, "niet gevonden in index.html: " + from); return html.slice(a, b); };
  const code = cut("function parseDM(", "/* ---------- Stand lezen") + "\n" + cut("async function undoLast(", "const LOCSTYLE_END");
  const confirms = [], alerts = []; let say = true;
  const warnings = [], copy = v => v === undefined ? null : JSON.parse(JSON.stringify(v));
  const snap = (v, key) => ({ key, val: () => copy(v), forEach: f => { Object.keys(v || {}).sort().forEach(k => f(snap(v[k], k))); } });
  const ref = (p, lim) => ({ limitToLast: x => ref(p, x), orderByKey: () => ref(p, lim), get: async () => snap(lastKeys(getP(data, p), lim)),
    set: async v => setP(data, p || "", v), update: async u => { Object.keys(u).forEach(k => setP(data, (p ? p + "/" : "") + k, u[k])); },
    transaction: async fn => { const nx = fn(copy(getP(data, p))); if (nx === undefined) return { committed: false }; setP(data, p, nx); return { committed: true }; },
    push: () => ({ key: "-k" + String(++pushed).padStart(4, "0") }) });
  const chars = data.dnd.characters;
  const ctx = { console: { log: () => {}, warn: (...a) => warnings.push(a.join(" ")), error: (...a) => warnings.push(a.join(" ")) }, window: { DNDWorld: World }, DNDWorld: World, DNDPromptAdapt, heeftBeeld: r => require("../beelden.js").heeft(r), BattleMap, Tracker, Archive, DNDSturing,
    DNDStock: require("../voorraad.js"), DNDGasten: require("../gasten.js"), DNDSprekers: require("../sprekers.js"),
    db: { ref: p => ref(p || "") }, cid: "T1", index: data.dnd.campaignIndex, me: { uid: "u1", name: "Anna" }, cfg: data.dnd.config, npcs: {}, locs: {}, chars, sceneKey: "", bigNext: false, curDM: null, LEASE_MS: 3 * 60 * 1000,
    cp: (p, C) => "dnd/campaigns/" + (C || "T1") + "/" + p, tblPath: k => "dnd/" + k, keyOk: () => true, provider: () => "gemini", partyOf: () => data.dnd.campaignIndex.T1.party,
    campChars: () => Object.values(chars), pcMap: () => ({ Aria: "Anna" }), isGen: () => false, sheetText: c => c.name, listOf: x => x || [], mapOn: () => true, MapL: () => mapLib,
    rollDice: () => ({}), systemPrompt: () => "", curSetting: () => ({}), DNDRulesets: { get: () => ({}) }, summarize: async () => {},
    slug: s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_"),
    deepMerge: function dm(t, p) { if (p === null || typeof p !== "object" || Array.isArray(p)) return p; const o = t && typeof t === "object" && !Array.isArray(t) ? Object.assign({}, t) : {}; Object.keys(p).forEach(k => { if (p[k] === null) delete o[k]; else o[k] = dm(o[k], p[k]); }); return o; },
    callLLM: llm || (async () => answer()), msgs: [], editKey: null, editDraft: "", retelling: false, retold: "", renderGame: () => {}, Undo, confirm: m => { confirms.push(m); return say; }, alert: m => alerts.push(m) };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return { ctx, retell: ctx.retell, resolve: ctx.resolve, undo: ctx.undoLast, warnings, confirms, alerts, answer: v => { say = v; } };
}
const answer = () => ({ txt: JSON.stringify(dmTurn), model: "test", usage: {} });
/* een DM-antwoord dat pas komt als de test dat wil */
function slow() { let done, fail, n = 0; const p = new Promise((a, b) => { done = a; fail = b; }); p.catch(() => {}); return { llm: () => { n++; return p; }, ok: () => done(answer()), fail: () => fail(new Error("testfout")), calls: () => n }; }
const tick = () => new Promise(r => setTimeout(r, 20));
const camp = d => d.dnd.campaigns.T1;
const stale = d => { camp(d).turn.resolvingSince = Date.now() - 4 * 60 * 1000; };
const narrations = d => Object.values(camp(d).messages || {}).filter(m => m.type === "narration").length;

async function viaApp() {
  const data = seed("resolving"), a = device(data);
  await a.resolve(false);
  assert.deepStrictEqual(a.warnings, [], "waarschuwingen tijdens resolve()");
  assert.notStrictEqual(camp(data).turn.status, "error", camp(data).turn.lastError);
  checkTurn(camp(data));
  assert.deepStrictEqual([data.dnd.npcs.nel.round, data.dnd.locations.kelder.round], [2, 2], "ronde ontbreekt bij nieuwe persoon of plek");
}
async function twoRetries() {
  const data = seed("resolving"); stale(data);
  const x = slow(), y = slow(), a = device(data, x.llm), b = device(data, y.llm);
  const pa = a.resolve(true), pb = b.resolve(true); await tick();
  const calls = x.calls() + y.calls();
  x.ok(); y.ok(); await Promise.all([pa, pb]);
  assert.strictEqual(calls, 1, "beide apparaten vragen de DM om dezelfde beurt");
  assert.strictEqual(narrations(data), 1); checkTurn(camp(data));
}
async function slowOriginalLoses() {
  for (const how of ["ok", "fail"]) for (const order of ["oud eerst", "nieuw eerst"]) {
    const data = seed("resolving"), x = slow(), y = slow(), a = device(data, x.llm), b = device(data, y.llm), label = " (oude poging " + how + ", " + order + ")";
    const pa = a.resolve(false); await tick(); stale(data);
    const pb = b.resolve(true); await tick();
    assert.strictEqual(y.calls(), 1, "herkansing na verlopen wachttijd start niet" + label);
    if (order === "oud eerst") { x[how](); await pa; assert.strictEqual(camp(data).turn.status, "resolving", "oude poging verstoort de nieuwe" + label); assert.strictEqual(narrations(data), 0, "oude poging schreef toch" + label); y.ok(); await pb; }
    else { y.ok(); await pb; x[how](); await pa; }
    assert.strictEqual(narrations(data), 1, "aantal vertellingen" + label); checkTurn(camp(data));
  }
}
async function errorThenRetry() {
  const data = seed("resolving"), a = device(data, async () => { throw new Error("testfout"); });
  await a.resolve(false);
  assert.strictEqual(camp(data).turn.status, "error");
  await device(data).resolve(true);
  checkTurn(camp(data));
}
async function geminiTakesOver() {
  const data = seed("claude"), a = device(data);
  await a.resolve(true, true);
  checkTurn(camp(data));
}
async function lateCallerDoesNothing() {
  const data = seed("waiting"), x = slow(), a = device(data, x.llm);
  const p = a.resolve(true); await tick(); const calls = x.calls(); x.ok(); await p;
  assert.strictEqual(calls, 0, "een herkansing op een al verwerkte beurt vraagt toch de DM");
  assert.strictEqual(camp(data).turn.status, "waiting"); assert.strictEqual(narrations(data), 0);
}

/* ---------- Terug ---------- */
const stateOf = d => JSON.parse(camp(d).state);
const editState = (d, fn) => { const st = stateOf(d); fn(st); camp(d).state = JSON.stringify(st); };
async function played() { const data = seed("resolving"), a = device(data); await a.resolve(false); return { data, a }; }
function checkUndone(d, before) {
  const c = camp(d);
  assert.strictEqual(c.turn.round, 1); assert.strictEqual(c.turn.status, "waiting");
  assert.strictEqual(narrations(d), 0, "vertelling bleef staan");
  assert.strictEqual(c.scene, "poort", "scène niet teruggezet");
  assert(!d.dnd.locations || !d.dnd.locations.kelder, "nieuwe locatie bleef staan");
  assert(!d.dnd.npcs || !d.dnd.npcs.nel, "nieuwe NPC bleef staan");
  assert(!JSON.stringify(c.map || {}).includes("first"), "kaartbezoek bleef staan");
  if (before) assert.deepStrictEqual(stateOf(d), before);
}
async function undoRestoresAll() {
  const before = JSON.parse(seed("x").dnd.campaigns.T1.state), { data, a } = await played();
  await a.undo("back");
  assert.strictEqual(a.confirms.length, 1); assert(!/BLIJFT|VERDWIJNT/.test(a.confirms[0]), "meldt latere wijzigingen die er niet zijn");
  checkUndone(data, before);
}
async function undoKeepsLater() {
  const { data, a } = await played();
  editState(data, st => { st.npcs.Wim.status = "vriendelijk"; st.pcs.Aria.resources["Second Wind"] = "0/2"; });
  data.dnd.locations.kelder.img = "data:plaatje";
  await a.undo("back");
  const st = stateOf(data), m = a.confirms[0];
  assert.strictEqual(st.npcs.Wim.status, "vriendelijk", "handmatige correctie verdwenen");
  assert.strictEqual(st.pcs.Aria.resources["Second Wind"], "2/2"); assert.strictEqual(st.pcs.Aria.hp.current, 12);
  assert(/BLIJFT staan:\n• persoon › Wim › status/.test(m), "behouden wijziging niet genoemd: " + m);
  assert(/VERDWIJNT[^\n]*\n• Aria › resources › Second Wind/.test(m), "verloren wijziging niet genoemd: " + m);
  assert(!m.includes("vriendelijk"), "inhoud staat in de vraag");
  assert(data.dnd.locations.kelder, "locatie met een geüpload plaatje is gewist");
}
async function undoCancelled() {
  const { data, a } = await played(), snapshot = JSON.stringify(data);
  a.answer(false); await a.undo("back");
  assert.strictEqual(JSON.stringify(data), snapshot);
}
async function undoStale() {
  const { data, a } = await played();
  camp(data).turn.status = "resolving"; const snapshot = JSON.stringify(data);
  await a.undo("back");
  assert.strictEqual(JSON.stringify(data), snapshot, "teruggedraaid terwijl de volgende beurt al loopt");
}
function undoAfterClaudeDm() {
  const r = runApply(seed("claude")); assert.strictEqual(r.code, 0, r.out);
  const data = seed("claude"); data.dnd.campaigns.T1 = r.camp; data.dnd.locations = r.locations; data.dnd.npcs = r.npcs;
  /* correctie door de DM met state-patch: die past ook de bewaarde versie aan */
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dnd-turn-")), db = path.join(dir, "db.json"), p = path.join(dir, "p.json");
  fs.writeFileSync(db, JSON.stringify(data)); fs.writeFileSync(p, JSON.stringify({ npcs: { Wim: { status: "gecorrigeerd" } } }));
  const x = spawnSync(process.execPath, ["-r", __filename, path.join(__dirname, "claude-dm.js"), "state-patch", "T1", p], { encoding: "utf8", env: Object.assign({}, process.env, { DND_FAKEDB: db }) });
  const after = JSON.parse(fs.readFileSync(db, "utf8")); fs.rmSync(dir, { recursive: true, force: true });
  assert.strictEqual(x.status, 0, x.stderr);
  const a = device(after);
  return a.undo("back").then(() => { checkUndone(after); assert.strictEqual(stateOf(after).npcs.Wim.status, "gecorrigeerd"); assert.strictEqual(stateOf(after).pcs.Aria.hp.current, 12); });
}
async function undoOldRecord() {
  const { data, a } = await played(), u = camp(data).stands["00002"].undo;
  delete u.nextState; delete u.scene; delete u.created;
  await a.undo("back");
  assert.strictEqual(stateOf(data).pcs.Aria.hp.current, 12); assert.strictEqual(camp(data).turn.round, 1);
}
async function undoThenRegen() {
  const { data, a } = await played();
  await a.undo("regen"); await tick(); await tick();
  assert.strictEqual(narrations(data), 1); assert.strictEqual(camp(data).turn.round, 2); assert.strictEqual(camp(data).scene, "kelder"); assert(data.dnd.locations.kelder);
}
function mergeUnit() {
  const r = Undo.merge({ a: { x: 1, y: 1 }, list: [1] }, { a: { x: 2, y: 1 }, list: [1], documents: { geheim_stuk: { title: "t" } } }, { a: { y: 5, x: 2 }, list: [1, 2], documents: { geheim_stuk: { title: "u" } } });
  assert.deepStrictEqual(r.state, { a: { x: 1, y: 5 }, list: [1, 2] }); assert.deepStrictEqual(r.kept, ["a › y", "list"]); assert.deepStrictEqual(r.lost, ["een stuk"]);
}

/* ---------- onmogelijke waarden ---------- */
const wild = { narration: "Vreemd licht.", statePatch: { pcs: { Aria: { hp: { current: 999 }, resources: { "Second Wind": "-4/2" }, inventory: ["Zwaard van Alles"] } } }, nextTurn: { awaiting: ["Anna"] } };
function wildClaude() {
  const r = runApply(seed("claude"), null, wild);
  assert.notStrictEqual(r.code, 0, "apply schreef HP 999 weg"); assert(/HP 999/.test(r.out) && /Second Wind/.test(r.out), r.out);
  assert(!r.camp.messages && r.camp.turn.round === 1, "er is toch iets weggeschreven");
}
async function wildApp() {
  const data = seed("resolving"); await device(data, async () => ({ txt: JSON.stringify(wild), usage: {} })).resolve(false);
  const p = stateOf(data).pcs.Aria; assert.deepStrictEqual([p.hp.current, p.resources["Second Wind"]], [12, "0/2"]);
  assert(/HP 999/.test(camp(data).dmnotes.standcontrole), "geen melding in de DM-notities");
  camp(data).turn = { round: 2, status: "resolving" }; await device(data, async () => ({ txt: JSON.stringify({ narration: "Rust.", nextTurn: { awaiting: ["Anna"] } }), usage: {} })).resolve(false);
  assert(!(camp(data).dmnotes || {}).standcontrole, "oude melding blijft staan");
}

/* ---------- Anders vertellen ---------- */
async function retellSetup(reply) {
  const { data } = await played(), c = camp(data), calls = [];
  const [key, m] = Object.entries(c.messages).find(([k, x]) => x.type === "narration");
  m.text = "De wachter treft je (aanval 17, raak) en je verliest 5 HP."; m.rolls = [{ who: "Wachter", what: "aanval", total: 17 }];
  const a = device(data, async (sys, user, n, json) => { calls.push({ sys, user, json }); return { txt: reply, usage: {} }; });
  a.ctx.msgs = Object.entries(c.messages).map(([k, x]) => Object.assign({ _k: k }, JSON.parse(JSON.stringify(x))));
  return { data, a, key, calls };
}
async function retellProposesOnly() {
  const { data, a, key, calls } = await retellSetup("  Met een klap raakt de wachter je (aanval 17): 5 HP kwijt.  "), snapshot = JSON.stringify(data);
  await a.retell(key);
  assert.strictEqual(JSON.stringify(data), snapshot, "er is al iets opgeslagen voordat de speler akkoord is");
  assert.strictEqual(a.ctx.editKey, key); assert.strictEqual(a.ctx.editDraft, "Met een klap raakt de wachter je (aanval 17): 5 HP kwijt.");
  assert.strictEqual(calls.length, 1); assert.strictEqual(calls[0].json, false);
  assert(calls[0].user.includes("Ik kijk rond.") && calls[0].user.includes("Wachter aanval: 17") && calls[0].user.includes("verliest 5 HP"), "context ontbreekt");
  assert.strictEqual(a.alerts.length, 0);
}
async function retellWarnsNumbers() {
  const { a, key } = await retellSetup("De wachter raakt je hard.");
  await a.retell(key);
  assert(a.alerts.length === 1 && /17/.test(a.alerts[0]) && /5/.test(a.alerts[0]), "geen waarschuwing over verdwenen getallen");
}
async function retellFails() {
  const { data, key } = await retellSetup("x"), snapshot = JSON.stringify(data);
  const a = device(data, async () => { throw new Error("testfout"); }); a.ctx.msgs = [Object.assign({ _k: key }, camp(data).messages[key])];
  await a.retell(key);
  assert.strictEqual(JSON.stringify(data), snapshot); assert(!a.ctx.editKey && /testfout/.test(a.alerts[0] || ""));
}
function retellClaudeDm() {
  const r = runApply(seed("claude")); assert.strictEqual(r.code, 0, r.out);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dnd-turn-")), db = path.join(dir, "db.json"), txt = path.join(dir, "t.txt");
  const data = seed("claude"); data.dnd.campaigns.T1 = r.camp; fs.writeFileSync(db, JSON.stringify(data)); fs.writeFileSync(txt, "Regen tikt tegen de ruiten.\n");
  const x = spawnSync(process.execPath, ["-r", __filename, path.join(__dirname, "claude-dm.js"), "retell", "T1", txt], { encoding: "utf8", env: Object.assign({}, process.env, { DND_FAKEDB: db }) });
  const after = JSON.parse(fs.readFileSync(db, "utf8")).dnd.campaigns.T1; fs.rmSync(dir, { recursive: true, force: true });
  assert.strictEqual(x.status, 0, x.stderr || x.stdout);
  const expect = JSON.parse(JSON.stringify(r.camp)); Object.values(expect.messages).filter(m => m.type === "narration").forEach(m => { m.text = "Regen tikt tegen de ruiten."; });
  assert.deepStrictEqual(after, expect, "retell veranderde meer dan de tekst");
}

/* ---------- overleden personages ---------- */
const alive = { narration: "Iemand zwaait.", statePatch: { npcs: { Wim: { status: "springlevend" } } }, nextTurn: { awaiting: ["Anna"] } };
const dead = data => { camp(data).world.npcs = { "NPC-1": { id: "NPC-1", name: "Wim", status: "deceased" } }; return data; };
function deadClaude() {
  const r = runApply(dead(seed("claude")), null, alive);
  assert.strictEqual(r.code, 0, r.out); assert(/Wim is overleden/.test(r.camp.dmnotes.standcontrole), "geen melding in de DM-notities");
}
async function deadApp() {
  const data = dead(seed("resolving")); await device(data, async () => ({ txt: JSON.stringify(alive), usage: {} })).resolve(false);
  assert(/Wim is overleden/.test(camp(data).dmnotes.standcontrole), "geen melding in de DM-notities");
}

/* ---------- aanvullen van lijsten ---------- */
const addTurn = { narration: "Je vindt iets.", statePatch: { pcs: { Aria: { inventoryAdd: ["Sleutel"], inventoryRemove: ["Kaars"], knowledgeAdd: ["Poort » de sleutel past"] } } }, nextTurn: { awaiting: ["Anna"] } };
const withLists = status => { const d = seed(status), st = JSON.parse(camp(d).state); Object.assign(st.pcs.Aria, { inventory: ["Touw", "Kaars"], knowledge: ["Weg » oud"] }); camp(d).state = JSON.stringify(st); return d; };
function checkLists(c) { const p = JSON.parse(c.state).pcs.Aria; assert.deepStrictEqual([p.inventory, p.knowledge], [["Touw", "Sleutel"], ["Weg » oud", "Poort » de sleutel past"]]); assert(!("inventoryAdd" in p) && !("knowledgeAdd" in p) && !("inventoryRemove" in p), "hulpveld bleef in de Stand"); }
function addClaude() { const r = runApply(withLists("claude"), null, addTurn); assert.strictEqual(r.code, 0, r.out); checkLists(r.camp); }
async function addApp() { const data = withLists("resolving"); await device(data, async () => ({ txt: JSON.stringify(addTurn), usage: {} })).resolve(false); checkLists(camp(data)); }

/* ---------- canon: niet over een figuur vertellen zonder zijn document ---------- */
function canonGate() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "canon-")), turnFile = { narration: "Brandt de smid knikt.", nextTurn: { awaiting: ["Anna"] } };
  const snap = unread => fs.writeFileSync(path.join(dir, "T1.json"), JSON.stringify({ v: 1, cid: "T1", round: 1, sections: {}, canon: { read: {}, unread: unread } }));
  snap({ s_brandt: ["brandt"] });
  let r = runApply(seed("claude"), null, turnFile, [], null, dir);
  assert.notStrictEqual(r.code, 0, r.out); assert(/canon T1 s_brandt/.test(r.out), r.out);
  snap({}); r = runApply(seed("claude"), null, turnFile, [], null, dir); assert.strictEqual(r.code, 0, r.out);
}

(async () => {
  let pass = 0, fail = 0;
  for (const [name, fn] of [["claude-dm.js apply schrijft de beurt weg", viaClaudeDm], ["apply wijkt als de app de beurt intussen overneemt", claudeDmYields], ["resolve() in de app schrijft de beurt en de kaart weg", viaApp],
    ["twee herkansingen tegelijk geven een beurt", twoRetries], ["een trage eerste poging verliest van de herkansing", slowOriginalLoses], ["na een fout werkt opnieuw proberen", errorThenRetry],
    ["Gemini kan een Claude-beurt overnemen", geminiTakesOver], ["een late herkansing doet niets", lateCallerDoesNothing],
    ["samenvoegen bij Terug", mergeUnit], ["Terug herstelt alles", undoRestoresAll], ["Terug behoudt en noemt latere wijzigingen", undoKeepsLater], ["Terug afbreken verandert niets", undoCancelled],
    ["Terug wacht als de volgende beurt loopt", undoStale], ["Terug na een Claude-beurt met latere state-patch", undoAfterClaudeDm], ["Terug met een oud record", undoOldRecord], ["Opnieuw schrijft de beurt weer volledig", undoThenRegen],
    ["apply weigert onmogelijke waarden", wildClaude], ["de app begrenst onmogelijke waarden en meldt ze", wildApp],
    ["Anders vertellen stelt alleen een tekst voor", retellProposesOnly], ["Anders vertellen waarschuwt bij verdwenen getallen", retellWarnsNumbers], ["Anders vertellen bij een fout verandert niets", retellFails], ["claude-dm retell wijzigt alleen de tekst", retellClaudeDm],
    ["apply meldt een levende dode", deadClaude], ["de app meldt een levende dode", deadApp],
    ["apply schrijft een verwerkte beurt niet nog eens, ook niet met --force", applyTwice], ["apply buiten een beurt kan alleen bewust", applyOutsideTurn],
    ["een geweigerde aanmelding wordt een keer herhaald", authRetry], ["state-patch trekt niet twee keer af", patchTwice], ["state-patch zet DM-notities niet in de Stand", patchNotes],
    ["apply vult lijsten aan", addClaude], ["de app vult lijsten aan", addApp], ["apply eist het canon-document van een genoemde figuur", canonGate]]) {
    try { await fn(); pass++; } catch (e) { fail++; console.log("FAIL:", name, "\n   ", e.message.split("\n").slice(0, 4).join(" ")); }
  }
  console.log(pass + " geslaagd, " + fail + " mislukt");
  process.exit(fail ? 1 : 0);
})();
