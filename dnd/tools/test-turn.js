#!/usr/bin/env node
/* Test dat een DM-beurt wordt weggeschreven, langs beide routes: "claude-dm.js apply" en resolve() in index.html.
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
  require("child_process").spawnSync = cmd => {
    const m = cmd.match(/^firebase database:(get|update) "?([^" ]+)"?(?: "([^"]+)")?/);
    if (!m) return { status: 1, stderr: "testdubbel kent dit niet: " + cmd };
    const db = JSON.parse(fs.readFileSync(file, "utf8")), lim = cmd.match(/--limit-to-last (\d+)/);
    if (m[1] === "get") { const v = lastKeys(getP(db, m[2]), lim && Number(lim[1])); return { status: 0, stdout: JSON.stringify(v === undefined ? null : v) }; }
    const u = JSON.parse(fs.readFileSync(m[3], "utf8")); Object.keys(u).forEach(k => setP(db, m[2] + "/" + k, u[k])); fs.writeFileSync(file, JSON.stringify(db)); return { status: 0, stdout: "" };
  };
  return;
}

const assert = require("assert"), os = require("os"), vm = require("vm"), { spawnSync } = require("child_process");
const DND = path.join(__dirname, "..");
const World = require("../world.js"), BattleMap = require("../battlemap.js"), Tracker = require("../tracker.js"), Archive = require("../archive.js"), MapData = require("../map-data.js"), MapLib = require("../map-lib.js");
const mapLib = MapLib.make(MapLib.fromLegacy(MapData)), PLACE = mapLib.ids[0];

const seed = status => ({ dnd: { config: { dmMode: "gemini", geminiKey: "test" }, characters: { aria: { name: "Aria", player: "Anna", level: 3, abilities: {}, hpMax: 12 } },
  campaignIndex: { T1: { title: "Testverhaal", round: 1, party: { Anna: "aria" } } },
  campaigns: { T1: { turn: { round: 1, status, awaiting: null }, state: JSON.stringify({ pcs: { Aria: { player: "Anna", hp: { current: 12, max: 12 } } } }), world: { lastRound: 1, calendar: { y: 3018, m: 10, d: 24 } },
    canon: { a1: { title: "A1", text: "testcanon" } }, pending: { u1: { round: 1, name: "Anna", text: "Ik kijk rond.", t: 1 } } } } } });
const dmTurn = { narration: "Buiten begint het te regenen.", place: PLACE, statePatch: { documents: { briefje: { title: "Briefje", kind: "brief", text: "Kom morgen." } } }, logEntries: [{ fact: "Het regent." }], nextTurn: { awaiting: ["Anna"], prompt: "Wat doet Aria?" } };

/* gemeenschappelijke eisen aan een verwerkte beurt */
function checkTurn(c) {
  assert.strictEqual(c.turn.round, 2, "ronde is niet opgehoogd");
  assert.strictEqual(c.turn.status, "waiting");
  const narr = Object.values(c.messages || {}).filter(m => m.type === "narration");
  assert.strictEqual(narr.length, 1, "geen vertelling weggeschreven");
  assert.deepStrictEqual(narr[0].docs, ["briefje"], "nieuw stuk niet gemeld bij het bericht");
  assert.strictEqual(JSON.parse(c.state).documents.briefje.round, 2);
  assert(c.map && JSON.stringify(c.map).includes(PLACE), "kaartplaats niet bijgewerkt");
  const undo = c.stands["00002"].undo;
  assert(Array.isArray(undo.mapPrev) && undo.mapPrev.length, "kaart staat niet in het terugdraairecord");
}

function viaClaudeDm() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dnd-turn-")), db = path.join(dir, "db.json"), dm = path.join(dir, "dm.json");
  fs.writeFileSync(db, JSON.stringify(seed("claude"))); fs.writeFileSync(dm, JSON.stringify(dmTurn));
  try {
    const r = spawnSync(process.execPath, ["-r", __filename, path.join(__dirname, "claude-dm.js"), "apply", "T1", dm], { encoding: "utf8", env: Object.assign({}, process.env, { DND_FAKEDB: db }) });
    assert.strictEqual(r.status, 0, (r.stderr || r.stdout || "").trim());
    checkTurn(JSON.parse(fs.readFileSync(db, "utf8")).dnd.campaigns.T1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/* resolve() en parseDM() komen letterlijk uit index.html; de rest van de app is hier een dubbel */
async function viaApp() {
  const html = fs.readFileSync(path.join(DND, "index.html"), "utf8");
  const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert(a >= 0 && b > a, "niet gevonden in index.html: " + from); return html.slice(a, b); };
  const code = cut("function parseDM(", "/* ---------- Stand lezen");
  const data = seed("resolving"), warnings = [];
  const snap = (v, key) => ({ key, val: () => v === undefined ? null : JSON.parse(JSON.stringify(v)), forEach: f => { Object.keys(v || {}).sort().forEach(k => f(snap(v[k], k))); } });
  let n = 0;
  const ref = (p, lim) => ({ limitToLast: x => ref(p, x), orderByKey: () => ref(p, lim), get: async () => snap(lastKeys(getP(data, p), lim)),
    set: async v => setP(data, p || "", v), update: async u => { Object.keys(u).forEach(k => setP(data, (p ? p + "/" : "") + k, u[k])); }, push: () => ({ key: "-k" + String(++n).padStart(4, "0") }) });
  const chars = data.dnd.characters;
  const ctx = { console: { warn: (...a) => warnings.push(a.join(" ")), error: (...a) => warnings.push(a.join(" ")) }, window: { DNDWorld: World }, DNDWorld: World, BattleMap, Tracker, Archive,
    db: { ref: p => ref(p || "") }, cid: "T1", me: { uid: "u1", name: "Anna" }, cfg: data.dnd.config, npcs: {}, locs: {}, chars, sceneKey: "", bigNext: false, curDM: null,
    cp: (p, C) => "dnd/campaigns/" + (C || "T1") + "/" + p, tblPath: k => "dnd/" + k, keyOk: () => true, provider: () => "gemini", partyOf: () => data.dnd.campaignIndex.T1.party,
    campChars: () => Object.values(chars), pcMap: () => ({ Aria: "Anna" }), isGen: () => false, sheetText: c => c.name, listOf: x => x || [], mapOn: () => true, MapL: () => mapLib,
    rollDice: () => ({}), systemPrompt: () => "", curSetting: () => ({}), DNDRulesets: { get: () => ({}) }, summarize: async () => {},
    slug: s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_"),
    deepMerge: function dm(t, p) { if (p === null || typeof p !== "object" || Array.isArray(p)) return p; const o = t && typeof t === "object" && !Array.isArray(t) ? Object.assign({}, t) : {}; Object.keys(p).forEach(k => { if (p[k] === null) delete o[k]; else o[k] = dm(o[k], p[k]); }); return o; },
    callLLM: async () => ({ txt: JSON.stringify(dmTurn), model: "test", usage: {} }) };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  await ctx.resolve(false, true);
  const c = data.dnd.campaigns.T1;
  assert.deepStrictEqual(warnings, [], "waarschuwingen tijdens resolve()");
  assert.notStrictEqual(c.turn.status, "error", c.turn.lastError);
  checkTurn(c);
}

(async () => {
  let pass = 0, fail = 0;
  for (const [name, fn] of [["claude-dm.js apply schrijft de beurt weg", viaClaudeDm], ["resolve() in de app schrijft de beurt en de kaart weg", viaApp]]) {
    try { await fn(); pass++; } catch (e) { fail++; console.log("FAIL:", name, "\n   ", e.message.split("\n").slice(0, 4).join(" ")); }
  }
  console.log(pass + " geslaagd, " + fail + " mislukt");
  process.exit(fail ? 1 : 0);
})();
