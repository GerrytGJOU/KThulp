#!/usr/bin/env node
/* Test van de delta-context (dnd/ctxdelta.js). Verzonnen voorbeelden, geen campagnegegevens. */
"use strict";
const D = require("../ctxdelta.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "onwaar"); };
const eq = (a, b) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + " != " + JSON.stringify(b));

const blocks = (o) => {
  o = o || {};
  const st = { inGame: { date: o.date || "9 november", loc: "Veldhoven" }, pcs: { Aldo: { hp: o.hp || 10, inventory: ["Rope", "Torch"] }, Bea: { hp: 7 } }, npcs: { Marle: { location: "Veldhoven" } } };
  return [
    "# TURN\nronde " + (o.round || 5) + ", status claude",
    "# CANON (alleen index; gebruik --canon)\n- A1, 100 tekens\n- A2, 200 tekens",
    "# LOGBOEK (laatste 40)\n- [1 nov] eerste feit\n- [2 nov] tweede feit" + (o.log ? "\n- [3 nov] " + o.log : ""),
    "# ACTUELE STAND\n" + JSON.stringify(st),
    "# RECENTE GESCHIEDENIS\nDM: oud bericht\n\nAldo: een actie" + (o.hist ? "\n\nDM: " + o.hist : ""),
    "# DM-NOTITIES (privé; 2)\n- a: een\n- b: twee" + (o.note ? "\n- c: " + o.note : ""),
    "# ACTIES DEZE RONDE\nAldo: " + (o.act || "kijkt rond")
  ];
};
const S = o => D.sections(blocks(o));

t("sections: sleutel is de kop zonder haakjes", () => { const s = S(); ok(s["# TURN"] && s["# CANON"] && s["# LOGBOEK"] && s["# ACTUELE STAND"], Object.keys(s).join()); });
t("delta zonder wijziging: alleen de vaste blokken en de lijst met ongewijzigd", () => {
  const d = D.delta(S(), S());
  ok(/# TURN/.test(d) && /# ACTIES DEZE RONDE/.test(d), "vaste blokken ontbreken");
  ok(!/eerste feit/.test(d) && !/een actie/.test(d), "ongewijzigde inhoud mag er niet in"); ok(/# ONGEWIJZIGD.*CANON.*LOGBOEK/s.test(d), d);
});
t("delta: nieuwe logregel en nieuw bericht", () => {
  const d = D.delta(S(), S({ log: "derde feit", hist: "nieuw antwoord", round: 6, act: "gaat weg" }));
  ok(/derde feit/.test(d) && !/eerste feit/.test(d), "alleen de nieuwe logregel"); ok(/nieuw antwoord/.test(d) && !/oud bericht/.test(d), "alleen het nieuwe bericht"); ok(/gaat weg/.test(d), "acties");
  ok(/\+1 nieuw/.test(d), d);
});
t("delta: gewijzigde en nieuwe notitie", () => {
  const d = D.delta(S(), S({ note: "drie" })); ok(/- c: drie/.test(d) && !/- a: een/.test(d), d);
});
t("delta van de Stand: alleen gewijzigde paden", () => {
  const d = D.delta(S(), S({ hp: 4, date: "10 november" }));
  ok(/pcs\.Aldo\.hp = 4/.test(d) && /inGame\.date = "10 november"/.test(d), d); ok(!/Marle/.test(d) && !/Bea/.test(d), "ongewijzigd hoort er niet in");
});
t("diffState: verwijderd en nieuw pad", () => {
  eq(D.diffState({ a: { b: 1, c: 2 } }, { a: { b: 1, d: 3 } }), ["a.c: verwijderd", "a.d = 3"]);
  eq(D.diffState({ l: [1, 2] }, { l: [1, 2, 3] }), ["l = [1,2,3]"]);
});
t("verdwenen regels worden genoemd", () => {
  const prev = S({ log: "derde feit" }), d = D.delta(prev, S()); ok(/verdwenen of vervangen: .*derde feit/.test(d), d);
});
t("mustBeFull: alle redenen", () => {
  const snap = { v: D.VERSION, cid: "x", round: 10, fullRound: 6 };
  eq(D.mustBeFull(snap, { cid: "x", round: 11 }), null);
  ok(D.mustBeFull(null, { cid: "x", round: 11 }), "geen snapshot"); ok(D.mustBeFull(snap, { cid: "y", round: 11 }), "ander verhaal");
  ok(D.mustBeFull(snap, { cid: "x", round: 11, canon: true }), "canon"); ok(D.mustBeFull(snap, { cid: "x", round: 11, handoff: true }), "overdracht");
  ok(D.mustBeFull(snap, { cid: "x", round: 9 }), "Terug"); ok(D.mustBeFull(snap, { cid: "x", round: 14 }), "periodiek na 8 rondes");
  ok(D.mustBeFull({ v: 0, cid: "x", round: 10, fullRound: 6 }, { cid: "x", round: 11 }), "ander formaat");
});

console.log(fail ? "MISLUKT: " + fail + " van " + (pass + fail) : "OK: " + pass + " tests geslaagd");
process.exit(fail ? 1 : 0);
