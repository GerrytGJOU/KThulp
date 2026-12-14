#!/usr/bin/env node
/* Test van versturen, verbindingsmelding en het bewaarde concept (index.html), met testdubbels.
   Gebruik: node dnd/tools/test-send.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), vm = require("vm");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
function code() {
  const a = html.indexOf("/* ---------- verbinding, concept en versturen"), b = html.indexOf("async function removeAwaiting(", a);
  assert(a >= 0 && b > a, "blok 'verbinding, concept en versturen' niet gevonden in index.html"); return html.slice(a, b);
}
/* een "tabblad": eigen variabelen, gedeelde opslag van het apparaat */
function tab(store, opts) {
  opts = opts || {};
  const writes = [], timers = [], el = { netbar: { textContent: "" }, send: {}, pass: {}, compose: { innerHTML: "" }, act: { value: "" } };
  const ctx = {
    cid: "T1", me: { uid: "u1", name: "Anna" }, turn: { round: 4 }, draft: "", rollDraft: "", rollKey: null, rollNat: "", rollNat2: "", rollAdv: "", rollExtras: [], rollFree: "", rollDmg: "", rollDmgX: "", rollTgt: "", rollMonk: "", rollHarm: false, rollStun: false, rollDmgH: "", rollMan: "", rollSup: "", rollAddOn: [], rollAddV: {}, rollReck: false, rollSav: false, rollDmg2: "", rollCleave: false, rollHew: false, rollRage: false, rollO: {},
    localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    $: s => el[s.slice(1)] || null, BMUI: { tags: () => "", sent: () => {} }, rollTags: l => l.map(x => " [worp: " + x + "]").join(""), rollAll: () => ctx.rollDraft ? [ctx.rollDraft] : [], rollReset: () => { ctx.rollKey = null; ctx.rollNat = ""; ctx.rollExtras = []; ctx.rollFree = ""; ctx.rollDraft = ""; },
    cp: p => p, db: { ref: p => ({ set: v => { writes.push([p, v]); return opts.set ? opts.set() : Promise.resolve(); } }) },
    saveDmChoice: async () => {}, removeAwaiting: async () => { writes.push(["awaiting"]); return "ok"; }, resolve: () => {}, renderGame: () => {}, alert: m => writes.push(["alert", m]), confirm: () => true,
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout: i => { if (timers[i - 1]) timers[i - 1].f = null; }
  };
  vm.createContext(ctx); vm.runInContext(code(), ctx);
  return { ctx, writes, el, store, run: ms => timers.forEach(t => { if (t.f && t.ms <= ms) { const f = t.f; t.f = null; f(); } }) };
}
const tick = () => new Promise(r => setImmediate(r));
const type = (t, text) => { t.ctx.draft = text; t.ctx.saveDraft(); };

const tests = [
  ["concept overleeft herladen, alleen in dezelfde ronde", () => {
    const store = {}, a = tab(store); a.ctx.rollNat = "14"; a.ctx.rollKey = "skill:perception"; a.ctx.rollExtras = ["schade 7"]; type(a, "Half getypt");
    const b = tab(store); b.ctx.loadDraft();
    assert.deepStrictEqual([b.ctx.draft, b.ctx.rollNat, b.ctx.rollKey, b.ctx.rollExtras.join()], ["Half getypt", "14", "skill:perception", "schade 7"]);
    const c = tab(store); c.ctx.turn = { round: 5 }; c.ctx.loadDraft(); assert.strictEqual(c.ctx.draft, "");
    const d = tab(store); d.ctx.cid = "T2"; d.ctx.loadDraft(); assert.strictEqual(d.ctx.draft, "");
    type(a, ""); a.ctx.rollNat = ""; a.ctx.rollExtras = []; a.ctx.saveDraft(); assert.deepStrictEqual(Object.keys(store), []);
  }],
  ["gelukt versturen wist het concept", async () => {
    const t = tab({}); type(t, "Ik ga."); await t.ctx.submit(false);
    assert.strictEqual(t.writes.filter(w => w[0] === "pending/u1").length, 1); assert.strictEqual(t.ctx.draft, ""); assert.deepStrictEqual(Object.keys(t.store), []);
  }],
  ["dubbele klik verstuurt een keer, zonder melding", async () => {
    const t = tab({}); type(t, "Ik ga."); await Promise.all([t.ctx.submit(false), t.ctx.submit(false)]);
    assert.strictEqual(t.writes.filter(w => w[0] === "pending/u1").length, 1); assert.strictEqual(t.writes.filter(w => w[0] === "awaiting").length, 1); assert(!t.writes.some(w => w[0] === "alert"));
    type(t, "Nog iets."); await t.ctx.submit(false); assert.strictEqual(t.writes.filter(w => w[0] === "pending/u1").length, 2, "na versturen blijft de knop dicht");
  }],
  ["zonder verbinding: melding, niets verstuurd, tekst blijft", async () => {
    const t = tab({}); type(t, "Ik ga."); t.ctx.setOnline(false);
    assert.strictEqual(t.el.netbar.textContent, "", "melding flitst al bij een korte hapering"); t.run(5000); assert(/Geen verbinding/.test(t.el.netbar.textContent));
    await t.ctx.submit(false); assert.strictEqual(t.writes.length, 0); assert(/niet verstuurd/.test(t.el.netbar.textContent)); assert.strictEqual(t.ctx.draft, "Ik ga."); assert(Object.keys(t.store).length === 1);
    t.ctx.setOnline(true); assert.strictEqual(t.el.netbar.textContent, ""); await t.ctx.submit(false); assert.strictEqual(t.writes.filter(w => w[0] === "pending/u1").length, 1);
  }],
  ["korte hapering geeft geen melding", () => { const t = tab({}); t.ctx.setOnline(false); t.ctx.setOnline(true); t.run(5000); assert.strictEqual(t.el.netbar.textContent, ""); }],
  ["mislukte schrijfactie: melding en tekst blijft", async () => {
    const t = tab({}, { set: () => Promise.reject(new Error("netwerk weg")) }); type(t, "Ik ga."); await t.ctx.submit(false);
    assert(/niet gelukt.*netwerk weg/.test(t.el.netbar.textContent)); assert.strictEqual(t.ctx.draft, "Ik ga."); assert(!t.writes.some(w => w[0] === "awaiting")); assert.strictEqual(t.el.send.disabled, false);
  }],
  ["geen antwoord van de server: na de wachttijd een melding", async () => {
    const t = tab({}, { set: () => new Promise(() => {}) }); type(t, "Ik ga."); const p = t.ctx.submit(false); await tick(); assert.strictEqual(t.el.send.disabled, true);
    t.run(15000); await p; assert(/niet gelukt/.test(t.el.netbar.textContent)); assert.strictEqual(t.ctx.draft, "Ik ga."); assert.strictEqual(t.el.send.disabled, false);
  }]
];
(async () => {
  let pass = 0, fail = 0;
  for (const [name, fn] of tests) { try { await fn(); pass++; } catch (e) { fail++; console.log("FAIL:", name, "\n   ", e.message.split("\n").slice(0, 6).join(" ")); } }
  console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
})();
