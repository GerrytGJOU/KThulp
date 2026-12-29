#!/usr/bin/env node
/* Test van aantallen in de inventory (dnd/voorraad.js) en wat de app daarvan meldt. Gebruik: node dnd/tools/test-voorraad.js */
"use strict";
const assert = require("assert"), V = require("../voorraad.js"), T = require("../tracker.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const eq = (a, b) => assert.deepStrictEqual(a, b);

t("aantal uit oude tekst; geen geld en geen lengtes", () => {
  eq(["36 Arrows", "10 dagen Rations", "2 Oil Flasks", "11 pijlen met Dwarf-punten"].map(x => [V.count(x), V.label(x)]), [[36, "Arrows"], [10, "Rations"], [2, "Oil Flasks"], [11, "pijlen met Dwarf-punten"]]);
  eq(["50 ft Rope", "42 GP, 9 SP, 9 CP", "47 GP", "Shortbow"].map(x => V.count(x)), [null, null, null, null]);
  eq(V.label("50 ft Rope"), "50 ft Rope");
});
t("object, voorraadteller en (N porties)", () => {
  eq(V.count({ name: "Arrows", qty: 35 }), 35);
  eq(V.count({ name: "Koekjes", uses: { per: "voorraad", max: 5 } }, 2), 3);
  eq(V.count({ name: "Koekjes", qty: 4, uses: { per: "voorraad", max: 5 } }, 2), 4);
  eq(V.count({ name: "Ring", uses: { per: "dag", max: 1 } }), null);
  eq(V.label({ name: "Lembas (10 porties)" }), "Lembas");
});
t("aantal zetten: getal of verschil, nooit onder nul, naam zonder getal", () => {
  const inv = ["Shortbow", "36 Arrows"];
  const r = V.set(inv, "Arrows", "-1"); eq([r.from, r.to, r.inventory[1]], [36, 35, { name: "Arrows", qty: 35 }]);
  eq(V.set(r.inventory, "arrows", -5), null || V.set(r.inventory, "arrows", -5));
  eq(V.set(r.inventory, "Arrows", "-99").to, 0); eq(V.set(r.inventory, "Arrows", 12).to, 12); eq(V.set(r.inventory, "Arrows", "+2").to, 37);
  eq([V.set(inv, "Onbekend", 3), V.set(inv, "Shortbow", "-1"), V.set(inv, "Arrows", "veel")], [null, null, null]);
  eq(inv[1], "36 Arrows");
});
t("voorraadteller: rekent met wat al af was en houdt regels", () => {
  const item = { name: "Lembas (10 porties)", rules: "eten", uses: { per: "voorraad", max: 10 } };
  const r = V.set([item], "Lembas (10 porties)", "-1", { used: 3 }); eq([r.from, r.to, r.inventory[0].name, r.inventory[0].rules], [7, 6, "Lembas", "eten"]);
});
t("een onderdeel uit een pak: het pak wordt uitgepakt", () => {
  const r = V.set(["Explorer's Pack"], "10 dagen Rations", 9, { pack: { name: "Explorer's Pack", parts: ["Backpack", "10 dagen Rations", "10 Torches"] } });
  eq(r.inventory, ["Backpack", { name: "Rations", qty: 9 }, { name: "Torches", qty: 10 }]);
});
t("de korte weg van de DM: pcs.<naam>.qty", () => {
  const s = { pcs: { Tharon: { inventory: ["36 Arrows", { name: "Koekjes", uses: { per: "voorraad", max: 5 } }], qty: { Arrows: "-1", Koekjes: "-1" } } } };
  eq(V.apply(s, (pc, n) => n === "Koekjes" ? 1 : 0), []);
  eq(s.pcs.Tharon.inventory.map(x => [x.name, x.qty]), [["Arrows", 35], ["Koekjes", 3]]);
  eq("qty" in s.pcs.Tharon, false);
  eq(V.apply({ pcs: { A: { inventory: [], qty: { Niets: 1 } } } }).length, 1);
});
t("melding onder de vertelling: alleen het aantal, niet weg en weer erbij", () => {
  const a = { pcs: { Tharon: { inventory: ["36 Arrows", "Shortbow"] } } }, b = { pcs: { Tharon: { inventory: [{ name: "Arrows", qty: 35 }, "Shortbow", "3 Torches"] } } };
  const c = T.changes(a, b).join(" | ");
  assert(/Arrows 36 → 35/.test(c) && /\+ 3 Torches/.test(c) && !/−/.test(c), c);
});
t("geld: losse munten uit oude tekst, dubbele opgeteld, andere tekst blijft", () => {
  eq(V.split(["Spear", "42 GP, 9 SP, 9 CP", { name: "GP", qty: 3 }, "Buidel met 10 GP erin"]), ["Spear", { name: "GP", qty: 45 }, { name: "SP", qty: 9 }, { name: "CP", qty: 9 }, "Buidel met 10 GP erin"]);
});
t("geld: aanpassen, nieuwe muntsoort en omzetten bij de DM", () => {
  const r = V.set(["66 GP"], "GP", "-6"); eq([r.from, r.to, r.inventory], [66, 60, [{ name: "GP", qty: 60 }]]);
  eq(V.set(["66 GP"], "SP", "+5").inventory, [{ name: "GP", qty: 66 }, { name: "SP", qty: 5 }]);
  const s = { pcs: { A: { inventory: ["47 GP"], qty: { GP: "-5" } }, B: { inventory: ["66 GP, 8 SP"] } } };
  eq(V.apply(s), []);
  eq([s.pcs.A.inventory, s.pcs.B.inventory.map(x => x.qty)], [[{ name: "GP", qty: 42 }], [66, 8]]);
});
t("geld: onder de vertelling alleen wat er echt veranderde", () => {
  const a = { pcs: { B: { inventory: ["66 GP"] } } };
  eq(T.changes(a, { pcs: { B: { inventory: [{ name: "GP", qty: 66 }] } } }).filter(x => /GP/.test(x)), []);
  const c = T.changes(a, { pcs: { B: { inventory: ["66 GP, 8 SP"] } } }).join(" | ");
  assert(/\+ 8 SP/.test(c) && !/66/.test(c), c);
  assert(/GP 66 → 60/.test(T.changes(a, { pcs: { B: { inventory: [{ name: "GP", qty: 60 }] } } }).join(" | ")));
});
t("aanvullen: kennis achteraan, niet dubbel; nieuw voorwerp erbij; lijst blijft verder gelijk", () => {
  const s = { pcs: { A: { knowledge: ["Weg » oud"], inventory: ["Shortbow"], knowledgeAdd: ["Brug » nieuw", "weg »  oud", "Weg » later"], inventoryAdd: [{ name: "Ring", rules: "r" }, "3 Torches"] } } };
  eq(V.apply(s), []);
  eq(s.pcs.A.knowledge, ["Weg » oud", "Brug » nieuw", "Weg » later"]);
  eq(s.pcs.A.inventory, ["Shortbow", { name: "Ring", rules: "r" }, "3 Torches"]);
  eq(["knowledgeAdd", "inventoryAdd", "inventoryRemove"].filter(k => k in s.pcs.A), []);
  const leeg = { pcs: { B: { knowledgeAdd: "Weg » een", inventoryAdd: "Touw" } } }; eq(V.apply(leeg), []); eq([leeg.pcs.B.knowledge, leeg.pcs.B.inventory], [["Weg » een"], ["Touw"]]);
});
t("weghalen: ook uit equipped; samen met toevoegen is vervangen; daarna werkt qty", () => {
  const s = { pcs: { A: { inventory: ["Shortsword", "36 Arrows", { name: "Cloak", rules: "oud" }], equipped: ["Shortsword", "Cloak"], inventoryRemove: ["shortsword", "Cloak"], inventoryAdd: [{ name: "Cloak", rules: "nieuw" }, { name: "Lembas", qty: 2 }], qty: { Lembas: "+3", Arrows: "-1" } } } };
  eq(V.apply(s), []);
  eq(s.pcs.A.inventory, [{ name: "Arrows", qty: 35 }, { name: "Cloak", rules: "nieuw" }, { name: "Lembas", qty: 5 }]);
  eq(s.pcs.A.equipped, ["Cloak"]);
});
t("aanvullen: fouten worden gemeld en niets verdwijnt stil", () => {
  const s = { pcs: { A: { inventory: ["36 Arrows", "Dagger", "GP"], inventoryRemove: ["Niets"], inventoryAdd: ["Dagger", "3 Arrows", "5 GP", { rules: "x" }], knowledgeAdd: [{ a: 1 }] } } };
  const e = V.apply(s); eq(e.length, 6);
  eq(s.pcs.A.inventory, ["36 Arrows", "Dagger", "GP"]);
});
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
