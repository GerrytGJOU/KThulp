#!/usr/bin/env node
/* Test van stukken en zoeken (dnd/archive.js). */
"use strict";
const A = require("../archive.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "onwaar"); };
const eq = (a, b) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + " != " + JSON.stringify(b));
const st = () => ({
  documents: { a: { title: "Brief van Éothain", kind: "brief", text: "De oude brug is niet veilig.", round: 3 }, b: { title: "Geheim briefje", text: "alleen voor jou", for: "Tharon", round: 5 }, c: { title: "Schets", text: "x".repeat(300) } },
  pcs: { Wulfgrim: { inventory: ["Rope", { name: "Slijpsteen", origin: "uit Erebor", rules: "+1" }], knowledge: ["De smid kent het merk."] }, Tharon: { inventory: [], knowledge: ["Tharon weet iets over de brug."] } },
  npcs: { Mara: { attitude: "wantrouwig", dmSecret: "verrader" } }
});
t("stukken: alleen wat dit personage mag zien, nieuwste eerst", () => {
  eq(A.documents(st(), "Wulfgrim").map(d => d.key), ["a", "c"]); eq(A.documents(st(), "Tharon").map(d => d.key), ["b", "a", "c"]); eq(A.documents({}, "x"), []);
});
t("bijzondere voorwerpen, gewone niet", () => { eq(A.items(st()).map(x => x.owner + ":" + x.name), ["Wulfgrim:Slijpsteen"]); });
t("nieuwe stukken krijgen de ronde; bestaande houden hun ronde", () => {
  const p = st(), n = st(); n.documents.d = { title: "Nieuw", text: "y" }; n.documents.a = { title: "Brief van Éothain", text: "aangevuld" };
  eq(A.stamp(p, n, 9), ["d"]); eq([n.documents.d.round, n.documents.a.round], [9, 3]);
});
t("inkorten voor de DM zonder de Stand te veranderen", () => { const s = st(), c = A.compact(s); ok(/ingekort/.test(c.documents.c.text) && s.documents.c.text.length === 300 && c.documents.a.text === s.documents.a.text); });
const data = pc => ({ state: st(), pc, messages: [{ type: "narration", text: "Bij de brug wacht een veerman.", round: 7 }, { type: "action", author: "Maurits", text: "Ik loop naar de brug. [kaart: Tharon A1>B2, 5 ft]", round: 6 }, { type: "system", text: "brug", round: 8 }], log: [{ fact: "De veerman heet Tavin.", inGameDate: "1 nov" }], summaries: [] });
t("zoeken: zonder accenten en hoofdletters, alle woorden, nieuwste eerst, met fragment", () => {
  const r = A.search(A.entries(data("Wulfgrim")), "BRUG");
  eq(r.hits.map(h => h.type), ["Verhaal", "Verhaal", "Stuk"]); eq(r.hits[0].snippet[1], "brug"); ok(!/kaart:/.test(r.hits[1].text));
  eq(A.search(A.entries(data("Wulfgrim")), "eothain veilig").total, 1); eq(A.search([{ type: "Stuk", title: "x", text: "De **oude brug** staat.", round: 1 }], "oude brug").hits[0].snippet.join(""), "De oude brug staat."); eq(A.search(A.entries(data("Wulfgrim")), "a").total, 0); eq(A.search(A.entries(data("Wulfgrim")), "veerman brug").total, 1);
});
t("zoeken verraadt niets: geen briefje of kennis van de ander, geen geheime velden", () => {
  const e = A.entries(data("Wulfgrim"));
  eq(A.search(e, "alleen voor jou").total, 0); eq(A.search(e, "Tharon weet").total, 0); eq(A.search(e, "verrader").total, 0); eq(A.search(e, "wantrouwig").total, 1);
  eq(A.search(A.entries(data("Tharon")), "alleen voor jou").total, 1);
});
t("afbeelding alleen uit assets/docs", () => { eq(A.image({ image: "schets_brug.webp" }), "assets/docs/schets_brug.webp"); eq([A.image({ image: "../x.webp" }), A.image({ image: "https://x.nl/a.png" }), A.image({})], ["", "", ""]); });
t("Standweergave: stukken van een ander eruit, en bij opslaan weer terug", () => {
  const s = st(), r = A.hideOthers(s, "Wulfgrim");
  ok(!r.state.documents.b && r.state.documents.a, "verkeerde stukken verborgen"); eq(r.count, 1); ok(s.documents.b, "oorspronkelijke Stand aangepast");
  const edited = JSON.parse(JSON.stringify(r.state)); edited.documents.a.title = "Nieuw"; delete edited.documents.c;
  const back = A.restoreHidden(edited, s, "Wulfgrim"); eq(back.documents.b, s.documents.b); eq(back.documents.a.title, "Nieuw"); ok(!back.documents.c, "eigen verwijdering teruggedraaid");
  eq(A.hideOthers(s, "Tharon").count, 0); eq(A.hideOthers(s, undefined).count, 1); eq(A.restoreHidden({}, s, "Wulfgrim").documents, { b: s.documents.b });
});
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
