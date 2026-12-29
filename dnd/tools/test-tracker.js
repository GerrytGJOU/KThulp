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
t("te paard: een paardje in plaats van letters, ook zonder initiative", () => {
  const m = T.marks({ conditions: ["Prone", "te paard"] }); eq(m.map(x => x.art || x.t), ["Pr", "v-paard"]); eq(T.conditionOf("Te paard (ruin)")[0], "Te paard");
  ok(!T.marks({ conditions: ["Prone"] })[0].art && !T.conditionOf("te voet"));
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
t("korte rust: Focus Points (Monk) weer vol", () => {
  const m = { name: "B", abilities: { con: 14 }, hitDice: "4d8", hpMax: 31, features: "" };
  const p = T.apply({ pcs: { B: { hp: { current: 31, max: 31 }, resources: { "Focus Points": "1/4" }, conditions: [] } } }, "B", m, { op: "shortRest", rolls: [] }).state.pcs.B;
  eq(p.resources["Focus Points"], "4/4");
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
/* ---------- controle op de beurt van de DM ---------- */
const guard = (patch, prev) => { const p = prev || st(), n = JSON.parse(JSON.stringify(p)); patch(n.pcs.Wulfgrim, n); return T.guard(p, n, [w, Object.assign({ name: "Tharon", hpMax: 36 }, th)]); };
t("guard: onmogelijke HP en hulpbronnen worden gemeld en begrensd", () => {
  let r = guard(p => { p.hp.current = 999; p.resources.Rage = "-4/3"; p.resources["Hit Dice"] = "9d12"; });
  eq(r.errors.length, 3); eq([r.state.pcs.Wulfgrim.hp.current, r.state.pcs.Wulfgrim.resources.Rage, r.state.pcs.Wulfgrim.resources["Hit Dice"]], [53, "0/3", "4d12"]);
  r = guard(p => { p.hp.current = -5; p.hp.temp = -1; p.resources.Rage = "5/3 (per rust)"; p.resources["Heroic Inspiration"] = -1; });
  eq([r.state.pcs.Wulfgrim.hp.current, r.state.pcs.Wulfgrim.hp.temp, r.state.pcs.Wulfgrim.resources.Rage, r.state.pcs.Wulfgrim.resources["Heroic Inspiration"]], [0, 0, "3/3 (per rust)", 0]);
  r = guard(p => { p.hp.current = "veel"; p.resources.Slots = { current: 5, max: 2 }; }); eq([r.state.pcs.Wulfgrim.hp.current, r.state.pcs.Wulfgrim.resources.Slots.current, r.errors.length], [20, 2, 2]);
});
t("guard: geldige wijzigingen gaan ongemoeid", () => {
  const r = guard(p => { p.hp = { current: 60, max: 60, temp: 8 }; p.resources.Rage = "4/4"; p.resources["Hit Dice"] = "0d12"; p.resources.Notitie = "anders"; p.resources.Nieuw = "2/2"; p.inventory = ["Bijl"]; });
  eq([r.errors, r.warnings.length], [[], 1]); ok(/maximum HP/.test(r.warnings[0]));
});
t("guard: oude vreemde waarden die de beurt niet aanraakt tellen niet", () => {
  const p = st(); p.pcs.Wulfgrim.hp.current = 80; p.pcs.Wulfgrim.resources.Rage = "7/3";
  eq(guard(x => { x.resources["Heroic Inspiration"] = "1"; }, p).errors, []);
});
t("guard: verdwenen personage en vervangen inventaris", () => {
  const p = st(); p.pcs.Wulfgrim.inventory = ["Bijl", { name: "Touw" }, "10 GP", "Mantel"];
  let r = guard((x, n) => { delete n.pcs.Tharon; x.inventory = ["Zwaard van Alles"]; }, p);
  ok(r.state.pcs.Tharon && r.errors.length === 1); eq(r.warnings.length, 1); ok(/Bijl/.test(r.warnings[0]));
  r = guard(x => { x.inventory = null; }, p); eq(r.state.pcs.Wulfgrim.inventory.length, 4);
  eq(guard(x => { x.inventory = ["Bijl", { name: "Touw" }, "12 GP", "Mantel", "Appel"]; }, p).warnings, []);
});
t("guard: metgezellen en vijanden", () => {
  const p = st(); p.companions = { Pony: { hp: { current: 5, max: 11 } } }; p.initiative = { order: [{ name: "Wolf", enemy: true, health: 100 }] };
  const r = guard((x, n) => { n.companions.Pony.hp.current = 40; n.initiative.order[0].health = -20; }, p);
  eq([r.state.companions.Pony.hp.current, r.state.initiative.order[0].health, r.errors.length], [11, 0, 2]);
});
t("changes: wat de beurt aan de personages en opdrachten veranderde", () => {
  const p = { pcs: { Aria: { hp: { current: 20, max: 28, temp: 0 }, resources: { Rage: "2/2", Slots: { current: 2, max: 2 }, Oud: "1" }, inventory: ["Touw", { name: "Potion" }], conditions: ["Prone"], knowledge: ["a"], location: "Poort", san: { current: 60, max: 99 } }, Ben: { hp: 5 } }, companions: { Pony: { hp: { current: 9, max: 11 } } }, quests: { open: [{ title: "Poort" }], completed: [] } };
  const n = JSON.parse(JSON.stringify(p)), a = n.pcs.Aria;
  a.hp = { current: 15, max: 30, temp: 4 }; a.resources = { Rage: "1/2", Slots: { current: 1, max: 2 }, Nieuw: "3/3" }; a.inventory = ["Touw", "Sleutel"]; a.conditions = ["Poisoned"]; a.knowledge = ["a", "b"]; a.location = "Hof"; a.concentration = "Bless"; a.san.current = 55;
  n.companions.Pony.hp.current = 3; n.quests = { open: [{ title: "Zoek de bode" }], completed: [{ title: "Poort" }] };
  const c = T.changes(p, n);
  eq(c, ["Aria: HP 20 → 15, max HP 28 → 30, tijdelijke HP 0 → 4, Rage 2/2 → 1/2, Slots 2/2 → 1/2, Oud vervalt, Nieuw 3/3, + Sleutel, − Potion, + Poisoned, − Prone, concentreert op Bless, plek: Hof, san 60/99 → 55/99, weet iets nieuws", "Pony: HP 9 → 3", "Opdrachten: nieuw ‘Zoek de bode’, afgerond ‘Poort’"]);
  eq(T.changes(p, JSON.parse(JSON.stringify(p))), []); eq(T.changes({}, {}), []);
});
t("changes: de reden van de DM komt achter de juiste regel", () => {
  const p = { pcs: { Aria: { hp: 10 }, Ben: { hp: 10 } }, quests: { open: [], completed: [] } }, n = JSON.parse(JSON.stringify(p));
  n.pcs.Aria.hp = 4; n.pcs.Ben.hp = 9; n.quests.open = [{ title: "Zoek" }];
  eq(T.changes(p, n, { aria: "de wolf bijt", Opdrachten: "de waard vraagt het", Onbekend: "x" }), ["Aria: HP 10 → 4 (de wolf bijt)", "Ben: HP 10 → 9", "Opdrachten: nieuw ‘Zoek’ (de waard vraagt het)"]);
  eq(T.changes(p, n, "onzin").length, 3); eq(T.why({ Aria: "  veel   tekst  ".repeat(40), x: 3, y: "" }).aria.length, 120); eq(Object.keys(T.why([1])), []);
});
t("Hidden: ook als Verborgen of Stealth, en het token telt als niet te zien", () => {
  eq(["Hidden (Stealth 18)", "Verborgen", "Stealth 15", "Invisible"].map(x => T.marks({ conditions: [x] })[0].unseen), [true, true, true, true]);
  eq(T.marks({ conditions: ["Prone"] })[0].unseen, false);
  eq(T.conditionOf("in stealth")[0], "Hidden");
});
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
