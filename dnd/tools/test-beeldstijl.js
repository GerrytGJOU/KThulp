#!/usr/bin/env node
/* Beeldprompts volgen de stijl van de setting, in de app (index.html) en in tools/jobs.js. Gebruik: node dnd/tools/test-beeldstijl.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const S = require("../settings-all.js");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8").replace(/\r\n/g, "\n");
const cut = (s, from, to) => { const a = s.indexOf(from), b = s.indexOf(to, a) + to.length; assert(a >= 0 && b > a, "niet gevonden: " + from); return s.slice(a, b); };
const h = read("index.html"), j = read("tools/jobs.js");
const app = id => new Function("curSetting", cut(h, "const STYLE=()=>", "\n}") + "\n" + cut(h, "const LOCSTYLE_END=", "\n}") + "\nreturn {p:makePrompt,l:makeLocPrompt};")(() => S.resolve(S.get(id)));
const jobs = new Function(cut(j, "const STYLE = \"", "\n}") + "\n" + cut(j, "function locPrompt(", "\n}") + "\nreturn {p:portraitPrompt,l:locPrompt};")();
const n = { name: "Sela", visual: "A young woman in a blue parka." };
let pass = 0, fail = 0;
const t = (name, f) => { try { f(); pass++; } catch (e) { fail++; console.log("FAIL:", name, "\n   ", e.message.split("\n")[0]); } };
["avatar-tla", "avatar-tla-legends"].forEach(id => {
  const st = S.get(id).style, a = app(id);
  [["app portret", a.p(n)], ["app locatie", a.l(n)], ["jobs portret", jobs.p(n.name, n.visual, st)], ["jobs locatie", jobs.l(n.name, n.visual, st)]].forEach(([wat, p]) => t(id + " " + wat, () => {
    assert(p.includes("Avatar: The Last Airbender") && p.includes("The Legend of Korra"), "stijl van de serie ontbreekt");
    assert(!/Tolkien|cartoon or anime look|painterly (Tolkien|fantasy)/i.test(p), "botsende stijlregel");
  }));
});
["star-wars-old-republic", "star-wars-old-republic-edge"].forEach(id => {
  const st = S.get(id).style, a = app(id);
  [["app portret", a.p(n)], ["app locatie", a.l(n)], ["jobs portret", jobs.p(n.name, n.visual, st)], ["jobs locatie", jobs.l(n.name, n.visual, st)]].forEach(([wat, p]) => t(id + " " + wat, () => {
    assert(p.includes("The High Republic") && p.includes("Old Republic"), "High Republic-stijl met tijdperk ontbreekt");
    assert(!/Tolkien|Airbender/.test(p), "botsende stijlregel");
  }));
});
t("Midden-aarde blijft Tolkien-stijl", () => { [app(S.DEFAULT_ID).p(n), jobs.p(n.name, n.visual, null), jobs.l(n.name, n.visual, null)].forEach(p => assert(/Tolkien/.test(p) && /cartoon or anime look/.test(p) && !/Airbender/.test(p))); });
t("app en jobs geven in Midden-aarde dezelfde portretprompt", () => assert.strictEqual(jobs.p(n.name, n.visual, null), app(S.DEFAULT_ID).p(n)));
t("andere settings houden de oude uitsluitregel", () => assert(/cartoon or anime look/.test(app("faerun").p(n))));
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
