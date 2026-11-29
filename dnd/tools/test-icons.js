#!/usr/bin/env node
/* Test van icons.js: elke emoji in de bediening heeft een eigen icoon. Gebruik: node dnd/tools/test-icons.js */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const I = require("../icons.js");
const DND = path.join(__dirname, "..");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("FAIL:", n, "\n   ", e.message); } };

t("elk gekoppeld icoon is getekend", () => Object.values(I.EMOJI).concat(Object.values(I.NAV)).forEach(n => assert(I.PATHS[n], "geen pad: " + n)));
t("paden bevatten alleen geldige tekentekens", () => Object.entries(I.PATHS).forEach(([n, d]) => assert(/^M[MmLlHhVvCcSsQqTtAaZz0-9 .,\-]+$/.test(d), n)));
t("iedere navigatieknop heeft een icoon", () => {
  const html = fs.readFileSync(path.join(DND, "index.html"), "utf8"), nav = html.match(/<nav>(.*?)<\/nav>/)[1];
  const keys = [...nav.matchAll(/data-t="(\w+)"/g)].map(m => m[1]); assert(keys.length >= 5); keys.forEach(k => assert(I.NAV[k] && I.css().indexOf('data-t="' + k + '"') > 0, k));
});
t("geen emoji in de bediening zonder icoon", () => {
  const missing = new Set();
  fs.readdirSync(DND).filter(f => (/\.(js|html)$/.test(f)) && !/^(settings-(?!editor)|map-data|world|icons)/.test(f)).forEach(f => {
    (fs.readFileSync(path.join(DND, f), "utf8").match(/\p{Extended_Pictographic}/gu) || []).forEach(e => { if ("©®‼⁉✓✕".indexOf(e) < 0 && !I.EMOJI[e]) missing.add(e + " in " + f); });
  });
  assert.deepStrictEqual([...missing], []);
});
t("tekst opdelen, ook met variatieteken", () => assert.deepStrictEqual(I.split("⚠️ Let op 🎲"), [{ icon: "warning" }, " Let op ", { icon: "die" }]));
t("gewone tekst blijft heel", () => assert.deepStrictEqual(I.split("Ronde 3 · Wacht op: —"), ["Ronde 3 · Wacht op: —"]));
t("keuzelijsten verliezen het teken", () => assert.strictEqual(I.strip("🎲 Geen worp meegeven"), "Geen worp meegeven"));
t("icoon is onzichtbaar voor de schermlezer", () => assert(/aria-hidden="true"/.test(I.svg("die"))));

console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
