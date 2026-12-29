#!/usr/bin/env node
/* Test van de aanpassing van de DM-systeemprompt per spelsysteem en van de status voor Avatar Legends. Gebruik: node dnd/tools/test-prompt-adapt.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const A = require("../prompt-adapt.js"), S = require("../settings-all.js"), Rs = require("../settings-rulesets.js"), BM = require("../battlemap.js"), T = require("../tracker.js");
const h = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8"), a = h.indexOf("function systemPrompt("), b = h.indexOf("`; }", a) + 4;
const sys = new Function("DNDRulesets", "BattleMap", h.slice(a, b) + "; return systemPrompt;")(Rs, BM);
const raw = id => { const s = S.get(id); return { p: sys(s.prompt, Rs.get(s.ruleset || "dnd2024")), R: Rs.get(s.ruleset || "dnd2024"), s }; };
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("FAIL:", n, "\n   ", e.message.split("\n").slice(0, 6).join(" ")); } };
t("elke vervanging is nog raak in de Avatar-prompt", () => { const lines = raw("avatar-tla-legends").p.split("\n").map(l => l.replace(/^\s+/, "")); A.LINES_2D6.forEach(x => assert(lines.some(l => l.startsWith(x[0])), "niet gevonden: " + x[0])); });
t("Avatar: geen D&D-gevechtsregels meer", () => { const x = raw("avatar-tla-legends"), p = A.adapt(x.p, x.R);
  const m = p.match(/.{0,60}(Cleave|Rage|GREAT WEAPON|death save|DEATH SAVES|concentration|"hp"|HP in dmNotes|"battle":|"initiative":\{|Weapon Mastery|canon M9|Perception|Constitution|GEVECHTSKAART|B-document|D1 Wereldstatus|\d+ GP").{0,40}/i); assert(!m, m && m[0]);
  ["COMBAT EXCHANGE", "Fatigue", "Beloning", "Mercer", "worldDelta", "HET DAGBOEK", "OPDRACHTEN ZIJN", '"why"'].forEach(w => assert(p.includes(w), w)); });
t("de prompt voor Claude Code: elke vervanging is raak, ook in de Avatar-prompt", () => ["dnd2024", "avatar"].forEach(k => {
  const x = raw(k === "avatar" ? "avatar-tla-legends" : S.DEFAULT_ID), p = A.adapt(x.p, x.R), q = A.forClaude(p);
  A.PARTS_CLAUDE.forEach(part => assert(p.includes(part[0]) && q.includes(part[1]), k + ": niet vervangen: " + part[0]));
  assert(!/laat je aan Claude Code over|bij twijfel liever wel/.test(q)); }));
t("andere spelsystemen blijven ongewijzigd", () => S.list().forEach(s => { const x = raw(s.id); if (x.R.family !== "2d6") assert.strictEqual(A.adapt(x.p, x.R), x.p, s.id); }));
t("regeldocument A1 van Avatar spreekt zichzelf niet tegen", () => { const d = S.canonDocs ? S.canonDocs("avatar-tla-legends") : require("../settings-data.js").canonDocs("avatar-tla-legends"), x = d.a1_spelregels_en_besluiten.text; assert(!/HP en andere meters|rolt voor alle NPC/.test(x)); assert(/rolt normaal niet/.test(x) && /benoem vooraf de Move/.test(x)); });
t("status: conditions houden hun vorm, fatigue blijft binnen 0 en 5", () => {
  let s = { pcs: { Sela: { fatigue: { current: 0, max: 5 }, conditions: { Afraid: false, Angry: false } } } };
  s = T.apply(s, "Sela", {}, { op: "condition", name: "Afraid" }).state; assert.deepStrictEqual(s.pcs.Sela.conditions, { Afraid: true, Angry: false }); assert.deepStrictEqual(T.conditions(s.pcs.Sela), ["Afraid"]);
  assert.strictEqual(T.apply(s, "Sela", {}, { op: "meter", name: "fatigue", delta: -1, max: 5 }), null);
  const m = T.apply(s, "Sela", {}, { op: "meter", name: "fatigue", delta: 1, max: 5 }); assert.deepStrictEqual(m.state.pcs.Sela.fatigue, { current: 1, max: 5 });
  const n = JSON.parse(JSON.stringify(m.state)); n.pcs.Sela.fatigue.current = 9; n.pcs.Sela.conditions.Angry = true;
  const g = T.guard(m.state, n, []); assert.strictEqual(g.state.pcs.Sela.fatigue.current, 5); assert(g.errors.length === 1);
  assert(T.changes(s, g.state).join().includes("+ Angry"));
});
t("status: balance en center vanaf -3, growth tot 4, statuses aan en uit", () => {
  let s = { pcs: { Sela: { balance: { current: 0, max: 3 }, center: 0, growth: 4, conditions: { Afraid: false } } } };
  const go = op => { const r = T.apply(s, "Sela", {}, op); if (r) s = r.state; return r; };
  for (let i = 0; i < 4; i++) go({ op: "meter", name: "balance", delta: -1, max: 3, min: -3 });
  assert.strictEqual(s.pcs.Sela.balance.current, -3); go({ op: "meter", name: "center", delta: -1, max: 3, min: -3, plain: true }); assert.strictEqual(s.pcs.Sela.center, -1);
  assert.strictEqual(go({ op: "meter", name: "growth", delta: 1, max: 4, min: 0, plain: true }), null);
  go({ op: "status", name: "Impaired" }); assert.deepStrictEqual(s.pcs.Sela.statuses, ["Impaired"]); go({ op: "status", name: "Impaired" }); assert.deepStrictEqual(s.pcs.Sela.statuses, []);
  const n = JSON.parse(JSON.stringify(s)); n.pcs.Sela.balance.current = -7; n.pcs.Sela.center = 5; const g = T.guard(s, n, []);
  assert.deepStrictEqual([g.state.pcs.Sela.balance.current, g.state.pcs.Sela.center, g.errors.length], [-3, 3, 2]);
});
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
