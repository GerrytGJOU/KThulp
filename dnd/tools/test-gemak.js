#!/usr/bin/env node
/* Test van gemak.js: digitaal gooien, voorleestekst, leesinstellingen en tikbare namen. Gebruik: node dnd/tools/test-gemak.js */
"use strict";
const assert = require("assert");
const G = require("../gemak.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { G._reset(); f(); pass++; } catch (e) { fail++; console.log("FAIL:", n, "\n   ", e.message); } };
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

t("dezelfde sleutel gooit niet opnieuw", () => { const a = G.d20("c|1|k|0|init", seq(7, 15)); assert.deepStrictEqual(a, [7, 15]); assert.deepStrictEqual(G.d20("c|1|k|0|init", seq(20, 20)), [7, 15]); });
t("andere ronde gooit wel opnieuw", () => { G.d20("c|1", seq(3, 4)); assert.deepStrictEqual(G.d20("c|2", seq(9, 10)), [9, 10]); });
t("herkent een digitale worp, ook met voordeel", () => { G.d20("x", seq(7, 15)); assert(G.isD20("x", "7", null)); assert(G.isD20("x", 7, 15)); assert(!G.isD20("x", 8, null)); assert(!G.isD20("x", 7, 14)); assert(!G.isD20("y", 7, null)); });
t("schade geeft de losse ogen en blijft staan", () => { assert.strictEqual(G.damage("s", "2d6", seq(4, 1)), "4+1"); assert.strictEqual(G.damage("s", "2d6", seq(6, 6)), "4+1"); assert(G.isDamage("s", "2d6", "4+1")); assert(!G.isDamage("s", "2d6", "6+6")); });
t("critical heeft een eigen worp", () => { G.damage("s", "1d12", seq(5)); assert.strictEqual(G.damage("s", "2d12", seq(9, 2)), "9+2"); });
t("geen dobbels: niets", () => assert.strictEqual(G.damage("s", ""), ""));
t("echte worpen blijven binnen 1..20", () => { for (let i = 0; i < 300; i++) G.d20("r" + i).forEach(n => assert(n >= 1 && n <= 20)); });

t("voorleestekst zonder opmaak", () => assert.strictEqual(G.speechText("## Kop\n**Vet** en *schuin* [worp: x]"), "Kop\nVet en schuin"));
t("voorlezen in korte stukken zonder tekst te verliezen", () => {
  const src = "Een zin. Nog een zin! \"Wie daar?\" vroeg hij.\n\n" + "woord ".repeat(100) + "einde.";
  const c = G.speechChunks(src, 60); assert(c.every(x => x.length <= 60), "te lang");
  assert.strictEqual(c.join(" ").replace(/\s+/g, ""), src.replace(/\s+/g, ""));
});
t("lege tekst", () => assert.deepStrictEqual(G.speechChunks(""), []));

t("onbekende instellingen vallen terug op standaard", () => assert.deepStrictEqual(G.clean({ size: "9", theme: "roze", rate: "x", voice: 3 }), { size: 1, theme: "perkament", scene: "groot", rate: 1, voice: "" }));
t("geldige instellingen blijven", () => assert.deepStrictEqual(G.clean({ size: 1.3, theme: "wit", scene: "klein", rate: "0.8", voice: "v" }), { size: 1.3, theme: "wit", scene: "klein", rate: 0.8, voice: "v" }));

const E = [{ kind: "p", key: "elrond", name: "Elrond" }, { kind: "p", key: "bilbo_baggins", name: "Bilbo Baggins" }, { kind: "p", key: "frodo_baggins", name: "Frodo Baggins" },
  { kind: "p", key: "gloin", name: "Glóin" }, { kind: "p", key: "oude_wilg", name: "Oude Wilg" }, { kind: "l", key: "huis_van_elrond", name: "Huis van Elrond" }];
const ids = h => (h.match(/data-nm="([^"]+)"/g) || []).map(x => x.slice(9, -1));
t("alleen de eerste vermelding per bericht", () => { const L = G.linker(E), seen = new Set(); const a = L("Elrond knikt. Elrond zwijgt.", seen), b = L("Elrond gaat.", seen); assert.deepStrictEqual(ids(a), ["p:elrond"]); assert.deepStrictEqual(ids(b), []); });
t("langste naam wint: de plek, niet de persoon", () => assert.deepStrictEqual(ids(G.linker(E)("In het Huis van Elrond.", new Set())), ["l:huis_van_elrond"]));
t("voornaam koppelt, gedeelde familienaam niet", () => assert.deepStrictEqual(ids(G.linker(E)("Bilbo en de familie Baggins.", new Set())), ["p:bilbo_baggins"]));
t("geen deel van een ander woord, accenten tellen als letter", () => { assert.deepStrictEqual(ids(G.linker(E)("Elronds huis en Glóinsson.", new Set())), []); assert.deepStrictEqual(ids(G.linker(E)("Glóin.", new Set())), ["p:gloin"]); });
t("algemene woorden worden geen koppeling", () => assert.deepStrictEqual(ids(G.linker(E)("Oude verhalen. Wilg en riet.", new Set())), ["p:oude_wilg"]));
t("opmaak blijft heel", () => { const h = G.linker([{ kind: "p", key: "br", name: "Bree" }, { kind: "p", key: "br2", name: "br" }])("a<br><b>Bree</b>", new Set()); assert(h.startsWith("a<br><b><span"), h); });
t("namen met aanhalingstekens of haakjes", () => { const h = G.linker([{ kind: "p", key: "t", name: "Tom \"de Lange\" Bok (smid)" }])("Tom &quot;de Lange&quot; Bok lacht.", new Set()); assert.deepStrictEqual(ids(h), ["p:t"]); });
t("zonder namen blijft de tekst gelijk", () => assert.strictEqual(G.linker([])("abc", new Set()), "abc"));

console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
