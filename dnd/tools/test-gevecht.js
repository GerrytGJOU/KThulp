#!/usr/bin/env node
/* Test van gevecht.js: wat er veranderde op de gevechtskaart en de acties per beurt. Gebruik: node dnd/tools/test-gevecht.js */
"use strict";
const assert = require("assert");
const G = require("../gevecht.js"), B = require("../battlemap.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("FAIL:", n, "\n   ", e.message); } };
const eq = (a, b) => assert.deepStrictEqual(a, b);
const map = (pos, grid) => ({ grid: grid || ["....", "...."], tokens: Object.entries(pos).map(([name, p]) => ({ name, x: p[0], y: p[1], side: /^Orc/.test(name) ? "foe" : "pc", out: !!p[2] })) });
const list = (o) => Object.entries(o).map(([name, v]) => Object.assign({ o: { name }, foe: /^Orc/.test(name), pct: null, hp: null, gone: false }, v));
const A = () => G.snapshot(map({ "Orc 1": [3, 0], Mira: [0, 0] }), list({ Mira: { hp: { cur: 20, max: 30 }, pct: 66 }, "Orc 1": { pct: 100 } }));
const na = (pos, l) => G.snapshot(map(pos), list(l));

t("niets veranderd: niets te herhalen", () => eq(G.changes(A(), A()), []));
t("zonder vorige stand of op een andere kaart: niets", () => { eq(G.changes(null, A()), []); eq(G.changes(A(), G.snapshot(map({ Mira: [1, 1] }, ["..."]), [])), []); });
t("schade bij een personage als getal, bij een vijand alleen in woorden", () => {
  const ev = G.changes(A(), na({ "Orc 1": [3, 0], Mira: [0, 0] }, { Mira: { hp: { cur: 13, max: 30 }, pct: 43 }, "Orc 1": { pct: 60 } }));
  eq(ev.map(e => [e.name, e.text, e.kind]), [["Mira", "−7", "schade"], ["Orc 1", "geraakt", "schade"]]);
  assert(!ev.some(e => e.name === "Orc 1" && /\d/.test(e.text)), "geen getallen bij vijanden");
});
t("volgorde volgt de initiatief", () => eq(Object.keys(na({ "Orc 1": [3, 0], Mira: [0, 0] }, { "Orc 1": {}, Mira: {} }).t), ["Orc 1", "Mira"]));
t("genezing", () => eq(G.changes(A(), na({ "Orc 1": [3, 0], Mira: [0, 0] }, { Mira: { hp: { cur: 25, max: 30 }, pct: 83 }, "Orc 1": { pct: 100 } })).map(e => [e.text, e.kind]), [["+5", "goed"]]));
t("verslagen, gevlucht en uitgeschakeld met schade", () => {
  const l = { Mira: { hp: { cur: 0, max: 30 }, pct: 0 }, "Orc 1": { pct: 0 } };
  eq(G.changes(A(), na({ "Orc 1": [3, 0, true], Mira: [0, 0, true] }, l)).map(e => e.text).sort(), ["verslagen", "−20 · uitgeschakeld"]);
  eq(G.changes(A(), na({ "Orc 1": [3, 0, true], Mira: [0, 0] }, { Mira: { hp: { cur: 20, max: 30 }, pct: 66 }, "Orc 1": { pct: 100, gone: true } })).map(e => [e.text, e.kind]), [["gevlucht", ""]]);
});
t("lopen, ook zonder tekst; je eigen zet niet nog eens", () => {
  const cur = na({ "Orc 1": [1, 1], Mira: [0, 1] }, { Mira: { hp: { cur: 20, max: 30 }, pct: 66 }, "Orc 1": { pct: 100 } });
  eq(G.changes(A(), cur, "Mira"), [{ name: "Orc 1", from: [3, 0], to: [1, 1], text: "", kind: "" }]);
  eq(G.changes(A(), cur).length, 2);
});
t("een nieuw token verschijnt", () => eq(G.changes(A(), na({ "Orc 1": [3, 0], Mira: [0, 0], "Orc 2": [2, 1] }, { Mira: { hp: { cur: 20, max: 30 }, pct: 66 }, "Orc 1": { pct: 100 }, "Orc 2": { pct: 100 } })).map(e => [e.name, e.text]), [["Orc 2", "verschijnt"]]));
t("omschrijving", () => eq(G.describe({ name: "Orc 1", from: [3, 0], to: [1, 1], text: "geraakt" }, B.sq), "Orc 1: D1 → B2, geraakt"));
t("acties: vrij bij je beurt in een nieuwe ronde, bewaard binnen de ronde en buiten je beurt", () => {
  let s = G.economy(null, 4, true); eq(s, { round: 4, used: {} });
  s = G.toggle(G.toggle(s, "action"), "reaction"); eq(G.economy(s, 4, true).used, { action: true, reaction: true });
  eq(G.economy(s, 5, false).used, { action: true, reaction: true });
  eq(G.economy(s, 5, true), { round: 5, used: {} });
  eq(G.toggle(s, "action").used, { reaction: true });
});
t("van de kaart gehaald: gevlucht, verslagen of weg, met een kopie om af te spelen", () => {
  const zonder = l => na({ Mira: [0, 0] }, Object.assign({ Mira: { hp: { cur: 20, max: 30 }, pct: 66 } }, l));
  const een = l => G.changes(A(), zonder(l))[0];
  eq([een({ "Orc 1": { gone: true } }).leave, een({ "Orc 1": { down: true } }).die, een({}).leave], ["gevlucht", true, "weg"]);
  eq(een({ "Orc 1": { down: true } }).ghost, { size: 1, side: "foe" });
  eq(een({ "Orc 1": { down: true } }).to, [3, 0]);
});
t("wie al uitgeschakeld was en verdwijnt, speelt niet opnieuw", () => eq(G.changes(na({ "Orc 1": [3, 0, true] }, { "Orc 1": {} }), na({}, {})), []));
t("eerst lopen en raken, dan sneuvelen, dan vluchten", () => {
  const voor = na({ "Orc 1": [3, 0], "Orc 2": [2, 0], Mira: [0, 0] }, { "Orc 1": { pct: 50 }, "Orc 2": { pct: 50 }, Mira: {} });
  const nu = na({ "Orc 2": [2, 0], Mira: [1, 0] }, { "Orc 1": { gone: true }, "Orc 2": { pct: 0 }, Mira: {} });
  nu.t["Orc 2"].out = true;
  eq(G.changes(voor, nu).map(e => e.name), ["Mira", "Orc 2", "Orc 1"]);
});
t("verslagenen blijven liggen, gevluchten mogen van de kaart", () => {
  const merge = (a, p) => { const r = Object.assign({}, a, p); if (p.battle) r.battle = Object.assign({}, a.battle, p.battle); if (p.battle && p.battle.pos) { r.battle.pos = Object.assign({}, a.battle.pos, p.battle.pos); Object.keys(r.battle.pos).forEach(k => { if (r.battle.pos[k] === null) delete r.battle.pos[k]; }); } return r; };
  const prev = { initiative: { order: [{ name: "Orc 1" }, { name: "Orc 2" }] }, battle: { grid: ["....", "...."], pos: { "Orc 1": "A1", "Orc 2": "B1" } } };
  const na2 = B.advance(prev, [], { initiative: { order: [{ name: "Orc 1", health: 0, status: "verslagen" }, { name: "Orc 2", status: "gevlucht" }] }, battle: { pos: { "Orc 1": null, "Orc 2": null } } }, merge).state;
  eq(na2.battle.pos, { "Orc 1": "A1" });
});
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
