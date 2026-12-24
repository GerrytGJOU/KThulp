#!/usr/bin/env node
/* Test van de continuïteitscontroles (dnd/continu.js) en de gelaagde DM-notities (dnd/notities.js). Verzonnen voorbeelden, geen campagnegegevens. */
"use strict";
const C = require("../continu.js"), N = require("../notities.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "onwaar"); };
const eq = (a, b) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + " != " + JSON.stringify(b));

const base = () => ({
  inGame: { date: "9 november 3018", timeOfDay: "avond", location: "De Gouden Kan, Veldhoven" },
  npcs: {
    Marle: { location: "De Gouden Kan, Veldhoven", status: "waakzaam", group: "Herberg" },
    Dorn: { location: "De stal achter De Gouden Kan", status: "gevangen in de stal", group: "Gevangenen" },
    Oste: { location: "Het fort", status: "gevangene van de wacht", group: "Gevangenen" },
    Wim: { location: "De Gouden Kan, Veldhoven", status: "dood; heette Wim" },
    Brand: { location: "De smidse, Thornby", status: "aan het werk" },
    Ruiter: { location: "Onderweg", status: "zijn mannen namen de gevangenen over", group: "Wacht" }
  },
  companions: { Tess: { status: "actief" } },
  pcs: { Aldo: { inventory: ["Rope", "Torch", { name: "GP", qty: 5 }, { name: "Arrows", qty: 10 }] } }
});

t("isPrisoner: groep of status aan het begin, geen vrijgelaten", () => {
  ok(C.isPrisoner({ group: "Gevangenen", status: "wacht" }));
  ok(C.isPrisoner({ status: "gevangen in de stal" }));
  ok(!C.isPrisoner({ status: "zijn mannen namen de gevangenen over" }), "tekst met gevangenen is geen gevangene");
  ok(!C.isPrisoner({ group: "Gevangenen", status: "vrijgelaten" }));
});
t("samePlace: delen van de plaatsnaam", () => {
  eq(C.samePlace("De Gouden Kan, Veldhoven", "Veldhoven"), true);
  eq(C.samePlace("Het fort", "Veldhoven"), false);
  eq(C.samePlace("", "Veldhoven"), null);
});
t("facts: gevangenen, overledenen en wie hier is", () => {
  const f = C.facts(base(), { deadWorld: ["Aldric"] });
  ok(/Hier in de scène: Marle/.test(f), f); ok(/Gevangen of vastgehouden.*Dorn/.test(f) && /Oste/.test(f), f);
  ok(!/Ruiter \(Onderweg; zijn mannen/.test(f), "Ruiter is geen gevangene"); ok(/Overleden.*Wim.*Aldric/.test(f), f); ok(/Metgezellen: Tess/.test(f), f);
});
t("gevangene elders die spreekt: fout", () => {
  const r = C.check(base(), base(), { narration: "{{Oste}} \"Laat mij gaan,\" zegt hij.", marked: ["Oste"] });
  eq(r.errors.length, 1); ok(/Oste zit gevangen/.test(r.errors[0]), r.errors[0]);
});
t("gevangene in de eigen scène (verhoor): geen fout", () => {
  const s = base(); s.npcs.Dorn.location = "De Gouden Kan, Veldhoven";
  eq(C.check(s, s, { narration: "Dorn antwoordt niet.", marked: [] }).errors.length, 0);
});
t("gevangene zonder plek: melding, geen fout", () => {
  const s = base(); delete s.npcs.Oste.location;
  const r = C.check(s, s, { narration: "Oste fluistert iets.", marked: [] }); eq(r.errors.length, 0); eq(r.warnings.length, 1);
});
t("vrijlating in dezelfde beurt vastgelegd: geen fout", () => {
  const p = base(), n = base(); n.npcs.Oste = { location: "De Gouden Kan, Veldhoven", status: "vrijgelaten", group: "Gevangenen" };
  eq(C.check(p, n, { narration: "{{Oste}} \"Dank,\" zegt hij.", marked: ["Oste"] }).errors.length, 0);
});
t("overleden NPC die spreekt: fout", () => {
  const r = C.check(base(), base(), { narration: "Wim zegt iets.", marked: [] }); ok(r.errors.some(e => /Wim is overleden/.test(e)), JSON.stringify(r));
});
t("NPC op een andere plek die optreedt: melding", () => {
  const r = C.check(base(), base(), { narration: "Brand legt uit hoe het zit.", marked: [] }); eq(r.errors.length, 0); ok(r.warnings.some(w => /Brand treedt op/.test(w)), JSON.stringify(r));
});
t("naam alleen genoemd, geen spreker: niets", () => {
  const r = C.check(base(), base(), { narration: "Je denkt aan Oste en aan Dorn, ver weg.", marked: [] }); eq(r.errors.length + r.warnings.length, 0);
});
t("datum die teruggaat: melding", () => {
  const n = base(); n.inGame.date = "8 november 3018";
  ok(C.check(base(), n, { narration: "x" }).warnings.some(w => /datum gaat terug/.test(w)));
  const m = base(); m.inGame.date = "10 november 3018"; eq(C.check(base(), m, { narration: "x" }).warnings.length, 0);
});
t("voorwerp stil verdwenen of verschenen: melding; genoemd of met aantal: niets", () => {
  const n = base(); n.pcs.Aldo.inventory = ["Torch", "Amulet", { name: "GP", qty: 1 }, { name: "Arrows", qty: 2 }];
  const r = C.check(base(), n, { narration: "Aldo steekt de torch aan.", hay: "Aldo steekt de torch aan." });
  eq(r.warnings.length, 2); ok(/‘Rope’ is uit de inventory verdwenen/.test(r.warnings[0]) && /nieuw voorwerp ‘Amulet’/.test(r.warnings[1]), JSON.stringify(r.warnings));
  eq(C.check(base(), n, { narration: "", hay: "het touw rope is doorgesneden, de amulet gevonden" }).warnings.length, 0);
});

/* ---------- notities ---------- */
const notes = () => {
  const o = { kenniscontrole: "controle", klok_storm: "x".repeat(300), mara_plan: "Mara wil iets doen en dat blijft geheim " + "y".repeat(200), oud_verhaal: "Het oude verhaal van Zephyr en de grot " + "z".repeat(300), korte: "kort" };
  for (let r = 100; r <= 140; r++) o["r" + r] = "ronde " + r + " " + "n".repeat(50);
  o.na_gevecht_r120 = "gevecht"; return o;
};
t("notities: archief, recent, kort, relevant, ingekort", () => {
  const r = N.layer(notes(), { round: 140, hay: "mara praat met de hoofdman" });
  ok(r.stats.archived >= 32 && r.stats.archived <= 34, JSON.stringify(r.stats));
  ok(/- r140: ronde 140/.test(r.text), "recente ronde ontbreekt"); ok(!/- r100:/.test(r.text), "oude ronde hoort in het archief");
  ok(/- kenniscontrole: controle/.test(r.text) && /- korte: kort/.test(r.text) && /- klok_storm: x{300}/.test(r.text), "kort of klok niet volledig");
  ok(/- mara_plan: Mara wil iets doen en dat blijft geheim y{10,}/.test(r.text), "relevante notitie (sleutel in de scène) niet volledig");
  ok(/- oud_verhaal: Het oude verhaal van Zephyr .* … \[\+\d+ tekens/.test(r.text), "niet-relevante notitie niet ingekort");
  ok(/Archief: \d+ rondenotities/.test(r.text) && /notes <cid>/.test(r.text), "uitleg over het archief ontbreekt");
});
t("notities: een zeldzame naam in de scène maakt de notitie volledig", () => {
  const r = N.layer(notes(), { round: 140, hay: "bij de grot staat zephyr" }); ok(/- oud_verhaal: .*z{50}/.test(r.text), "Zephyr hoort de notitie volledig te tonen");
});
t("notities: zoeken", () => {
  ok(/- r100: ronde 100/.test(N.search(notes(), "r100")));
  ok(/zephyr/i.test(N.search(notes(), "ZEPHYR"))); ok(/geen notitie/.test(N.search(notes(), "bestaatniet")));
  ok(/korte \(4\)/.test(N.search(notes(), "")));
});
t("notities: roundOf", () => { eq(N.roundOf("r268b"), 268); eq(N.roundOf("hinderlaag_r12"), 12); eq(N.roundOf("quest_beloningen"), null); });

t("facts: alleen NPC's op de plek van een PC staan bij 'Hier'", () => {
  const s = base(); s.pcs.Aldo.location = "Veldhoven, het marktplein"; s.pcs.Bea = { location: "Veldhoven, de molen" };
  s.npcs.Marle.location = "Veldhoven, het marktplein"; s.npcs.Kees = { location: "Veldhoven, de molen", status: "maalt" }; s.npcs.Els = { location: "Veldhoven, de kerk", status: "bidt" }; s.npcs.Stads = { location: "Veldhoven", status: "wandelt" };
  const f = C.facts(s, {});
  ok(/Bij Aldo \(Veldhoven, het marktplein\): .*Marle/.test(f), f); ok(/Bij Bea \(Veldhoven, de molen\): .*Kees/.test(f), f);
  ok(!/Bij [^\n]*Els/.test(f) && /Elders[^\n]*Els \(Veldhoven, de kerk\)/.test(f), "Els staat bij geen PC: " + f); ok(/Bij Aldo[^\n]*Stads/.test(f), "alleen de plaatsnaam telt als dichtbij: " + f);
  ok(C.sameSpot("Bree, de markt", "Bree, het eikenbosje") === false && C.sameSpot("Bree", "Bree, de markt") === true, "sameSpot");
});
console.log(fail ? "MISLUKT: " + fail + " van " + (pass + fail) : "OK: " + pass + " tests geslaagd");
process.exit(fail ? 1 : 0);
