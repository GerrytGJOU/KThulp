#!/usr/bin/env node
/* Test dat een DM-beurt wordt weggeschreven, langs beide routes ("claude-dm.js apply" en resolve() in index.html),
   en dat gelijktijdige pogingen nooit tot een dubbele beurt leiden.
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
  let raced = false;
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
    const u = JSON.parse(fs.readFileSync(m[3], "utf8")); Object.keys(u).forEach(k => setP(db, m[2] + "/" + k, u[k])); fs.writeFileSync(file, JSON.stringify(db)); return { status: 0, stdout: "" };
  };
  return;
}

const assert = require("assert"), os = require("os"), vm = require("vm"), { spawnSync } = require("child_process");
const DND = path.join(__dirname, "..");
const World = require("../world.js"), BattleMap = require("../battlemap.js"), Tracker = require("../tracker.js"), Archive = require("../archive.js"), MapData = require("../map-data.js"), MapLib = require("../map-lib.js");
const mapLib = MapLib.make(MapLib.fromLegacy(MapData)), PLACE = mapLib.ids[0];
let pushed = 0;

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
  assert(!undo.turn.claim && !undo.turn.writing && !c.turn.claim && !c.turn.writing, "claim blijft achter in de beurt");
}

function runApply(data, race) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dnd-turn-")), db = path.join(dir, "db.json"), dm = path.join(dir, "dm.json");
  fs.writeFileSync(db, JSON.stringify(data)); fs.writeFileSync(dm, JSON.stringify(dmTurn));
  try {
    const r = spawnSync(process.execPath, ["-r", __filename, path.join(__dirname, "claude-dm.js"), "apply", "T1", dm], { encoding: "utf8", env: Object.assign({}, process.env, { DND_FAKEDB: db, DND_RACE: race || "" }) });
    return { code: r.status, out: (r.stderr || r.stdout || "").trim(), camp: JSON.parse(fs.readFileSync(db, "utf8")).dnd.campaigns.T1 };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
function viaClaudeDm() {
  const r = runApply(seed("claude"));
  assert.strictEqual(r.code, 0, r.out);
  checkTurn(r.camp);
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
  const code = cut("function parseDM(", "/* ---------- Stand lezen");
  const warnings = [], copy = v => v === undefined ? null : JSON.parse(JSON.stringify(v));
  const snap = (v, key) => ({ key, val: () => copy(v), forEach: f => { Object.keys(v || {}).sort().forEach(k => f(snap(v[k], k))); } });
  const ref = (p, lim) => ({ limitToLast: x => ref(p, x), orderByKey: () => ref(p, lim), get: async () => snap(lastKeys(getP(data, p), lim)),
    set: async v => setP(data, p || "", v), update: async u => { Object.keys(u).forEach(k => setP(data, (p ? p + "/" : "") + k, u[k])); },
    transaction: async fn => { const nx = fn(copy(getP(data, p))); if (nx === undefined) return { committed: false }; setP(data, p, nx); return { committed: true }; },
    push: () => ({ key: "-k" + String(++pushed).padStart(4, "0") }) });
  const chars = data.dnd.characters;
  const ctx = { console: { log: () => {}, warn: (...a) => warnings.push(a.join(" ")), error: (...a) => warnings.push(a.join(" ")) }, window: { DNDWorld: World }, DNDWorld: World, BattleMap, Tracker, Archive,
    db: { ref: p => ref(p || "") }, cid: "T1", me: { uid: "u1", name: "Anna" }, cfg: data.dnd.config, npcs: {}, locs: {}, chars, sceneKey: "", bigNext: false, curDM: null, LEASE_MS: 3 * 60 * 1000,
    cp: (p, C) => "dnd/campaigns/" + (C || "T1") + "/" + p, tblPath: k => "dnd/" + k, keyOk: () => true, provider: () => "gemini", partyOf: () => data.dnd.campaignIndex.T1.party,
    campChars: () => Object.values(chars), pcMap: () => ({ Aria: "Anna" }), isGen: () => false, sheetText: c => c.name, listOf: x => x || [], mapOn: () => true, MapL: () => mapLib,
    rollDice: () => ({}), systemPrompt: () => "", curSetting: () => ({}), DNDRulesets: { get: () => ({}) }, summarize: async () => {},
    slug: s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_"),
    deepMerge: function dm(t, p) { if (p === null || typeof p !== "object" || Array.isArray(p)) return p; const o = t && typeof t === "object" && !Array.isArray(t) ? Object.assign({}, t) : {}; Object.keys(p).forEach(k => { if (p[k] === null) delete o[k]; else o[k] = dm(o[k], p[k]); }); return o; },
    callLLM: llm || (async () => answer()) };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return { resolve: ctx.resolve, warnings };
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

(async () => {
  let pass = 0, fail = 0;
  for (const [name, fn] of [["claude-dm.js apply schrijft de beurt weg", viaClaudeDm], ["apply wijkt als de app de beurt intussen overneemt", claudeDmYields], ["resolve() in de app schrijft de beurt en de kaart weg", viaApp],
    ["twee herkansingen tegelijk geven een beurt", twoRetries], ["een trage eerste poging verliest van de herkansing", slowOriginalLoses], ["na een fout werkt opnieuw proberen", errorThenRetry],
    ["Gemini kan een Claude-beurt overnemen", geminiTakesOver], ["een late herkansing doet niets", lateCallerDoesNothing]]) {
    try { await fn(); pass++; } catch (e) { fail++; console.log("FAIL:", name, "\n   ", e.message.split("\n").slice(0, 4).join(" ")); }
  }
  console.log(pass + " geslaagd, " + fail + " mislukt");
  process.exit(fail ? 1 : 0);
})();
