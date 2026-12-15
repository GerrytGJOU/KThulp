#!/usr/bin/env node
/* Test van de statistieken (dnd/stats.js): optellen, worpen uit berichten, ranglijst, dagen en geld.
   Zonder browser of Firebase. Gebruik: node dnd/tools/test-stats.js */
"use strict";
const S = require("../stats.js");
let pass = 0, fail = 0;
function t(n, f) { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || "") + " verwacht " + JSON.stringify(b) + " kreeg " + JSON.stringify(a)); };

const stats = { start: { y: 3018, m: 10, d: 24 }, log: {
  r10: { fight: "Toren", pc: { Tharon: { dmg: 13, hit: 13, kills: 1, arrows: 1 } } },
  r9: { fight: "Toren", pc: { Tharon: { dmg: 4, hit: 4 }, "Bauldog Aelthiri Vaüldiël": { ko: 1 } }, money: { found: { gp: 14 } } },
  r20: { pc: { Wulfgrim: { dmg: 17, hit: 17 } }, money: { found: { gp: 34, sp: 6 }, lost: { gp: 66 } } } } };

t("optellen, grootste klap is het maximum, gevechten op volgorde van ronde", () => {
  const r = S.totals(stats);
  eq(r.pc.Tharon.dmg, 17); eq(r.pc.Tharon.hit, 13); eq(r.pc.Tharon.kills, 1); eq(r.pc.Bauldog.ko, 1, "lange naam wordt ingekort");
  eq(r.money.found, { gp: 48, sp: 6, cp: 0 }); eq(r.money.lost.gp, 66);
  eq(r.fights.length, 1); eq([r.fights[0].from, r.fights[0].to], [9, 10]); eq(r.fights[0].pc.Tharon.dmg, 17);
});
t("leeg of kapot logboek geeft nullen", () => { eq(S.totals(null).fights, []); eq(S.totals({ log: { r1: null } }).pc, {}); });
t("d20-worpen: natural, voordeel, schade en hit dice tellen niet", () => {
  eq(S.d20Rolls("[worp: Blackhewer (attack) → Ruiter 5: 20 + 7 = 27 · schade: 1 + 9 = 10 slashing]").map(x => [x.nat, x.total]), [[20, 27]]);
  eq(S.d20Rolls("[worp: Persuasion (voordeel: 20 en 4): 20 + 0 = 20]")[0].label, "Persuasion");
  eq(S.d20Rolls("[worp: Investigation: 17 − 1 = 16]")[0].nat, 17);
  eq(S.d20Rolls("[worp: Schade 1+3=4] [worp: Hit die: 8+3 en 3+3] [worp: 7+5+5=17 (crit)] [worp: Stealth: 1 + 6 = 7 (digitaal)]").map(x => x.nat), [1]);
});
t("uit berichten: per personage, woorden zonder worpblokken", () => {
  const r = S.fromMessages([{ type: "action", author: "Gerben", text: "Ik ren weg [worp: Athletics: 20 + 6 = 26]" }, { type: "narration", text: "x" }], { Gerben: "Wulfgrim" });
  eq(r.Wulfgrim.actions, 1); eq(r.Wulfgrim.words, 3); eq(r.Wulfgrim.nat20, 1); eq([r.Wulfgrim.best, r.Wulfgrim.bestLabel], [26, "Athletics"]);
});
t("dagen en geld op zak", () => {
  eq(S.daysBetween(stats.start, { y: 3018, m: 11, d: 5 }), 12); eq(S.daysBetween(null, { y: 1, m: 1, d: 1 }), null);
  eq(S.purse({ A: { inventory: [{ name: "GP", qty: 77 }, "Spear", { name: "SP", qty: 5 }] }, B: { inventory: [{ name: "GP", qty: 3 }] } }, ["A"]), { gp: 77, sp: 5 });
  eq(S.coins({ gp: 48, sp: 0, cp: 6 }), "48 GP, 6 CP");
});
t("ranglijst: gelijke stand deelt een plek", () => { const v = { a: 2, b: 5, c: 2 }; eq(S.rank(["a", "b", "c"], n => v[n]).map(r => r.name + r.place), ["b1", "a2", "c2"]); });
t("controle voor de DM", () => {
  eq(S.check({ log: { r5: { pc: { Wulfgrim: { dmg: 3 } } } } }, ["Wulfgrim"]), []);
  eq(S.check({ log: { x: { pc: { Wulfgrim: { schade: 3 } } } } }, ["Wulfgrim"]).length, 2);
  eq(S.needsEntry(["[worp: Boog (attack): 3 + 9 = 12]"]), true); eq(S.needsEntry(["ik slaap"]), false);
});
t("scherm: bevat ranglijsten en ontsnapt namen", () => {
  const h = S.html({ stats, names: ["Tharon", "Wulfgrim"], calendar: { y: 3018, m: 11, d: 5 }, messages: [], players: {}, esc: s => String(s).replace(/</g, "&lt;") });
  if (!/Ranglijsten/.test(h) || !/dagen verlopen/.test(h) || !/Toren/.test(h)) throw new Error("onderdeel mist");
});
t("laagste HP: alleen een dieper punt telt, zonder statistieken gebeurt er niets", () => {
  const st = { stats: { low: { Tharon: { hp: 16, max: 36 } } }, pcs: { Tharon: { hp: { current: 30, max: 36 } }, "Bauldog Aelthiri": { hp: { current: 25, max: 31 } }, Wulfgrim: { hp: { current: 53, max: 53 } } } };
  eq(S.updateLow(st).stats.low, { Tharon: { hp: 16, max: 36 }, Bauldog: { hp: 25, max: 31 } });
  eq(S.updateLow({ pcs: st.pcs }).stats, undefined);
});
t("scherm: Friendly Fire en woorden per beurt, geen Rage meer", () => {
  const h = S.html({ stats: { log: { r1: { pc: { Tharon: { ff: 7, rage: 3 } } } } }, names: ["Tharon"], messages: [{ type: "action", author: "Tharon", text: "een twee drie vier" }, { type: "action", author: "Tharon", text: "vijf zes" }] });
  ["Friendly Fire", "Woorden per beurt", "7"].forEach(x => { if (h.indexOf(x) < 0) throw new Error("mist " + x); });
  if (h.indexOf("Rage") >= 0) throw new Error("Rage hoort weg");
  if (h.indexOf('<span class="vl">3</span>') < 0) throw new Error("gemiddelde 3 woorden verwacht");
});
t("scherm: trefzekerheid, redders, reizen en bekenden", () => {
  const h = S.html({ stats: { departed: { y: 3018, m: 10, d: 30 }, saved: { linde: { who: "Linde", by: ["Tharon"] } }, log: { r1: { pc: { Tharon: { att: 4, hits: 3 } } } } }, names: ["Tharon"], calendar: { y: 3018, m: 11, d: 5 }, npcs: { A: {}, B: { group: "Gevangenen" } }, map: { visited: { x: { name: "Bree", locs: { a: true, b: true }, first: { d: 1, m: 11, y: 3018 } } } }, messages: [] });
  ["75%", "3 van 4", "Linde", "Bree", "bekenden", "dagen op reis", "plekken bezocht"].forEach(x => { if (h.indexOf(x) < 0) throw new Error("mist " + x); });
  eq(S.check({ log: { r5: { pc: { Tharon: { att: 1, hits: 2 } } } } }, ["Tharon"]).length, 1);
});
t("lot van de vijanden: optellen, tonen en controleren", () => {
  const st = { log: { r1: { fight: "A", foes: { killed: 3, captured: 1 } }, r2: { fight: "A", foes: { freed: 2 } } } };
  eq(S.totals(st).foes, { killed: 3, captured: 1, freed: 2 }); eq(S.totals(st).fights[0].foes.killed, 3);
  const h = S.html({ stats: st, names: [], messages: [] });
  if (h.indexOf("<b>3</b> gedood tegenover <b>3</b> in leven gelaten") < 0) throw new Error("kaart mist");
  eq(S.check({ log: { r5: { foes: { dood: 1 } } } }, []).length, 1);
});
console.log(pass + " geslaagd, " + fail + " mislukt");
process.exit(fail ? 1 : 0);
