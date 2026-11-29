#!/usr/bin/env node
/* Test van sturing.js (grenzen en feedback), de koppeling met de DM en het manifest. Gebruik: node dnd/tools/test-sturing.js */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const S = require("../sturing.js");
const DND = path.join(__dirname, "..");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("FAIL:", n, "\n   ", e.message); } };
const mem = {
  a: { text: "Rivendell ligt in Eriador", by: "Anna", t: 1 },
  g: S.boundary("  Spinnen  ", "nooit", 2),
  b: S.boundary("Marteling", "beeld", 3),
  f: S.feedback({ dir: "meer", msg: "m1", round: 3, by: "Anna", narration: "**Elrond** spreekt.\n\nLang.", note: "de gesprekken" }, 4)
};

t("grens: net opgeschoond en zonder naam", () => { assert.strictEqual(mem.g.topic, "Spinnen"); assert(!("by" in mem.g)); assert.strictEqual(S.boundary("   ", "nooit", 1), null); assert.strictEqual(S.boundary("x", "onzin", 1).level, "nooit"); assert(S.boundary("y".repeat(500), "beeld", 1).topic.length <= 120); });
t("feedback: opmaak weg, ingekort en leesbaar", () => { assert.strictEqual(mem.f.about, "Elrond spreekt. Lang."); assert.strictEqual(mem.f.text, "Feedback van Anna op ronde 3: meer hiervan (de gesprekken)."); assert(S.feedback({ dir: "minder", msg: "m", narration: "a ".repeat(400) }, 1).about.length <= 160); });
t("feedbacksleutel is geldig in Firebase en per speler", () => { assert(!/[.#$/[\]]/.test(S.feedbackKey("-Ab.c", "u/1"))); assert.notStrictEqual(S.feedbackKey("m", "u1"), S.feedbackKey("m", "u2")); });
t("herinneringen, grenzen en feedback apart", () => { const s = S.split(mem); assert.deepStrictEqual([s.memories.length, s.boundaries.length, s.feedback.length], [1, 2, 1]); assert.strictEqual(S.split(null).memories.length, 0); });
t("DM-context: drie blokken, grenzen niet tussen de herinneringen", () => {
  const b = S.dmBlocks(mem); assert.strictEqual(b.length, 3);
  assert(b[0].startsWith("# HERINNERINGEN") && b[0].indexOf("Spinnen") < 0 && b[0].indexOf("Feedback") < 0);
  assert(/NOOIT: Spinnen/.test(b[1]) && /ALLEEN BUITEN BEELD: Marteling/.test(b[1]));
  assert(/Anna, ronde 3: MEER hiervan: "de gesprekken"/.test(b[2]));
});
t("zonder grenzen en feedback blijft alleen het oude blok", () => assert.deepStrictEqual(S.dmBlocks(null), ["# HERINNERINGEN VAN DE SPELERS (bindend)\n(geen)"]));
t("alleen de nieuwste feedback gaat mee", () => { const m = {}; for (let i = 0; i < 20; i++) m["f" + i] = S.feedback({ dir: "meer", msg: "m" + i, round: i, by: "A" }, i); const x = S.dmFeedback(m); assert.strictEqual(x.split("\n").length, 9); assert(x.indexOf("ronde 19") > 0 && x.indexOf("ronde 11:") < 0); });
t("app en claude-dm.js gebruiken dezelfde blokken", () => {
  const html = fs.readFileSync(path.join(DND, "index.html"), "utf8"), cli = fs.readFileSync(path.join(DND, "tools", "claude-dm.js"), "utf8");
  assert(html.indexOf("DNDSturing.dmBlocks(meS.val())") > 0 && html.indexOf("DNDSturing.dmBoundaries(") > 0 && cli.indexOf("Sturing.dmBlocks(mem)") > 0);
});
t("manifest klopt en de iconen bestaan in de opgegeven maat", () => {
  const m = JSON.parse(fs.readFileSync(path.join(DND, "manifest.webmanifest"), "utf8")); assert.strictEqual(m.display, "standalone");
  m.icons.forEach(i => { const b = fs.readFileSync(path.join(DND, i.src)); assert.strictEqual(b.readUInt32BE(16) + "x" + b.readUInt32BE(20), i.sizes, i.src); });
});

console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
