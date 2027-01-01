#!/usr/bin/env node
/* Test van de canon-selectie van de DM (dnd/canonkeuze.js). Gebruik: node dnd/tools/test-canonkeuze.js */
"use strict";
const assert = require("assert"), K = require("../canonkeuze.js"), Delta = require("../ctxdelta.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const eq = (a, b) => assert.deepStrictEqual(a, b);
const canon = {
  a1_regels: { text: "regels" }, m1_verloop: { text: "verloop", keywords: "winter" }, m13_overzicht: { text: "tempo", keywords: "carrock" },
  m13t_lijn: { text: "lijn", keywords: "kopermolen" }, s_figuur: { text: "blok", keywords: "Brandt, orc" }, cmp_r01: { text: "dossier", keywords: "cmp-r01, Liesje" },
  bree_kaart: { text: "kaart", keywords: "bree" }, s_zonder: { text: "x" }, s_uit: { text: "y", keywords: "brandt", off: true },
};
t("regels en verhaal altijd; figuren, lijnen en kaart alleen in beeld", () => {
  eq(K.select(canon, "niets bijzonders"), ["a1_regels", "m1_verloop", "m13_overzicht", "s_zonder"]);
  eq(K.select(canon, "Brandt wacht bij de Kopermolen in Bree"), ["a1_regels", "m1_verloop", "m13_overzicht", "m13t_lijn", "s_figuur", "bree_kaart", "s_zonder"]);
});
t("canon van een andere setting (A1, R1, S1) komt altijd helemaal", () => {
  const c = { a1_spel: { text: "a" }, r1_regelreferentie: { text: "r", keywords: "vuur" }, s1_wereld: { text: "s", keywords: "niets" } };
  eq(K.select(c, ""), Object.keys(c));
});
t("gelezen en gewijzigd: alleen wat nieuw in beeld is of veranderde komt erbij", () => {
  const r = K.record(canon, K.select(canon, ""));
  eq(K.fresh(canon, "", r.read), []);
  eq(K.fresh(canon, "Liesje komt binnen", r.read), ["cmp_r01"]);
  eq(K.fresh(Object.assign({}, canon, { a1_regels: { text: "regels, nieuw" } }), "", r.read), ["a1_regels"]);
});
t("genoemd maar niet gelezen: hele woorden van figuren, niet van lijnen of korte trefwoorden", () => {
  const r = K.record(canon, ["a1_regels"]);
  eq(Object.keys(r.unread), ["s_figuur", "cmp_r01"]);
  eq(K.mentioned(r.unread, "Brandt knikt naar Liesje."), ["s_figuur", "cmp_r01"]);
  eq(K.mentioned(r.unread, "De brandtrap, een orc en de kopermolen in Bree."), []);
  eq(K.mentioned(K.record(canon, ["s_figuur"], r.read).unread, "Brandt knikt."), []);
});
t("delta na een volledige canon-lezing somt de canontekst niet op", () => {
  const index = "# CANON (alleen index)\n- Regels [a1], 6 tekens";
  const d = Delta.delta(Delta.sections([index]), Delta.sections([index]));
  assert(!/verdwenen/.test(d), d);
});
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
