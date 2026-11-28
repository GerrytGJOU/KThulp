#!/usr/bin/env node
/* Test van het bijhouden van condities, concentratie, death saves, hulpbronnen en rusten (dnd/tracker.js). */
"use strict";
const T = require("../tracker.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "onwaar"); };
const eq = (a, b) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + " != " + JSON.stringify(b));
const w = { name: "Wulfgrim", abilities: { con: 16 }, hitDice: "4d12", hpMax: 53, features: "Resourceful: Heroic Inspiration na een Long Rest. RAGE: 3 uses." };
const th = { spells: "Ranger: Alarm, Detect Magic; Hunter's Mark (via Favored Enemy). Level 4: Fog Cloud", features: "" };
const st = () => ({ pcs: { Wulfgrim: { hp: { current: 20, max: 53, temp: 3 }, resources: { Rage: "1/3", "Hit Dice": "2d12", "Heroic Inspiration": "0", Notitie: "veel" }, conditions: [] }, Tharon: { hp: { current: 36, max: 36 }, resources: { "Spell Slots (level 1)": "3/3" }, conditions: [] } } });
const go = (s, n, op, c) => T.apply(s, n, c || w, op);
t("hulpbronnen lezen", () => {
  eq(T.parseRes("Rage", "1/3", w), { cur: 1, max: 3, die: 0 }); eq(T.parseRes("Hit Dice", "2d12", w), { cur: 2, max: 4, die: 12 });
  eq(T.parseRes("Heroic Inspiration", "0", w), { cur: 0, max: 1, die: 0 }); ok(T.parseRes("Notitie", "veel", w) === null);
});
t("aantikken: binnen de grenzen, in dezelfde vorm, met logje; de oude Stand blijft heel", () => {
  const s = st(), r = go(s, "Wulfgrim", { op: "res", name: "Rage", delta: -1 }); eq(r.state.pcs.Wulfgrim.resources.Rage, "0/3"); eq(r.state.pcs.Wulfgrim.selfLog, ["Rage: 1 → 0"]); eq(s.pcs.Wulfgrim.resources.Rage, "1/3");
  ok(go(r.state, "Wulfgrim", { op: "res", name: "Rage", delta: -1 }) === null && go(s, "Wulfgrim", { op: "res", name: "Rage", delta: 5 }).state.pcs.Wulfgrim.resources.Rage === "3/3");
  eq(go(s, "Wulfgrim", { op: "res", name: "Hit Dice", delta: -1 }).state.pcs.Wulfgrim.resources["Hit Dice"], "1d12");
  ok(go(s, "Niemand", { op: "res", name: "Rage", delta: -1 }) === null);
});
t("condities en concentratie: aan en uit, uitschakelen breekt de concentratie", () => {
  let s = go(st(), "Tharon", { op: "concentrate", spell: "Hunter's Mark" }, th).state; eq(s.pcs.Tharon.concentration, "Hunter's Mark");
  s = go(s, "Tharon", { op: "condition", name: "Prone" }, th).state; eq(s.pcs.Tharon.conditions, ["Prone"]);
  s = go(s, "Tharon", { op: "condition", name: "Stunned" }, th).state; ok(!s.pcs.Tharon.concentration, "concentratie weg");
  s = go(s, "Tharon", { op: "condition", name: "Prone" }, th).state; eq(s.pcs.Tharon.conditions, ["Stunned"]);
  eq(T.concentrationSpells(th), ["Hunter's Mark", "Fog Cloud", "Detect Magic"]);
});
t("death saves: 10+ lukt, 1 telt dubbel, 20 geeft 1 HP, drie is klaar", () => {
  const s = st(); ok(go(s, "Wulfgrim", { op: "deathSave", nat: 12 }) === null, "niet bij HP boven 0"); s.pcs.Wulfgrim.hp.current = 0;
  let r = go(s, "Wulfgrim", { op: "deathSave", nat: 10 }); eq(r.state.pcs.Wulfgrim.deathSaves, { success: 1, fail: 0 });
  r = go(r.state, "Wulfgrim", { op: "deathSave", nat: 1 }); eq(r.state.pcs.Wulfgrim.deathSaves, { success: 1, fail: 2 });
  r = go(r.state, "Wulfgrim", { op: "deathSave", nat: 3 }); ok(/dood/.test(r.log) && go(r.state, "Wulfgrim", { op: "deathSave", nat: 15 }) === null);
  const up = go(s, "Wulfgrim", { op: "deathSave", nat: 20 }).state.pcs.Wulfgrim; ok(up.hp.current === 1 && !up.deathSaves);
});
t("korte rust: Hit Dice genezen met Constitution, Rage een terug", () => {
  const p = go(st(), "Wulfgrim", { op: "shortRest", rolls: [7, 4] }).state.pcs.Wulfgrim;
  eq([p.hp.current, p.resources["Hit Dice"], p.resources.Rage, p.resources["Heroic Inspiration"]], [20 + 10 + 7, "0d12", "2/3", "0"]);
  ok(go(st(), "Wulfgrim", { op: "shortRest", rolls: [1, 1, 1] }) === null, "meer dobbels dan over");
});
t("lange rust: alles vol, een niveau uitputting minder", () => {
  const s = st(); s.pcs.Wulfgrim.conditions = ["Exhaustion 2", "Prone"]; s.pcs.Wulfgrim.concentration = "x";
  const p = go(s, "Wulfgrim", { op: "longRest" }).state.pcs.Wulfgrim;
  eq([p.hp.current, p.hp.temp, p.resources.Rage, p.resources["Hit Dice"], p.resources["Heroic Inspiration"], p.resources.Notitie, p.conditions, p.concentration], [53, 0, "3/3", "4d12", "1", "veel", ["Exhaustion 1", "Prone"], undefined]);
});
t("na de beurt: logje weg, death saves weg zodra iemand HP heeft; rapport en tekentjes", () => {
  const s = go(st(), "Tharon", { op: "concentrate", spell: "Fog Cloud" }, th).state; s.pcs.Wulfgrim.hp.current = 0; s.pcs.Wulfgrim.conditions = ["Unconscious"];
  const rep = T.report(s); ok(/Tharon: concentreert op Fog Cloud/.test(rep) && /ZELF AANGEPAST/.test(rep) && /0 HP/.test(rep), rep);
  eq(T.marks(s.pcs.Wulfgrim).map(m => m.t), ["☠", "Un"]); eq(T.marks(s.pcs.Tharon).map(m => m.t), ["◎"]);
  s.pcs.Wulfgrim.deathSaves = { success: 1, fail: 1 }; s.pcs.Wulfgrim.hp.current = 5; T.settle(s); ok(!s.pcs.Tharon.selfLog && !s.pcs.Wulfgrim.deathSaves && s.pcs.Tharon.concentration);
  s.pcs.Tharon.hp.current = 0; T.settle(s); ok(!s.pcs.Tharon.concentration, "0 HP breekt concentratie");
});
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
