#!/usr/bin/env node
/* Test van de voorgemaakte personages: voor elke setting volledig en geldig. Gebruik: node dnd/tools/test-premade.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), vm = require("vm");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert(a >= 0 && b > a, "niet gevonden: " + from); return html.slice(a, b); };
const line = start => { const a = html.indexOf("\n" + start) + 1; assert(a > 0, "niet gevonden: " + start); return html.slice(a, html.indexOf("\n", a)); };
const Settings = require("../settings-all.js"), Rulesets = require("../settings-rulesets.js"), GenSheet = require("../gensheet.js");
const ctx = { DNDSettings: Settings, DNDRulesets: Rulesets, DNDGenSheet: GenSheet, me: { name: "Anna" }, cid: null, index: {}, campSet: null, cc: null, playerNames: () => ["Anna"] };
vm.createContext(ctx);
let load = null;
try {
  vm.runInContext([line("const ABIL="), line("const SKILLS="), line("function amod("), line("function pbOf("), line("function sgn("),
    line("function ccDefaultSet("), line("function ccSetting("), line("const CCS="), cut("/* ---------- Character Creator: regeldata", "/* ---------- Character Creator: scherm")].join("\n"), ctx);
} catch (e) { load = e; }
const run = code => vm.runInContext(code, ctx);
let pass = 0, fail = 0;
const t = (n, f) => { try { if (load) throw load; f(); pass++; } catch (e) { fail++; console.log("FAIL:", n, "\n   ", e.message.split("\n").slice(0, 8).join(" ")); } };
const rs = id => Settings.get(id).ruleset || "dnd2024";
const ids = Settings.list().map(s => s.id);

t("elke setting heeft minstens twee voorgemaakte personages", () => ids.forEach(id => { const l = run("premadeList(" + JSON.stringify(id) + ")"); assert(l.length >= 2, id + ": " + l.length); l.forEach(p => assert(p.id && p.label, id)); }));
t("D&D: compleet, geldig en zonder open punten, met soorten uit de setting", () => ids.filter(id => rs(id) === "dnd2024").forEach(id => {
  run("premadeList(" + JSON.stringify(id) + ")").forEach(p => {
    const r = JSON.parse(run("JSON.stringify((()=>{const s=premadeState(" + JSON.stringify(id) + "," + JSON.stringify(p.id) + ",'Anna'); cc=s; const R=ccCalc(s); cc=null; return {s,issues:R.issues,warn:R.warn,rec:premadeRecord(" + JSON.stringify(id) + "," + JSON.stringify(p.id) + ",'Anna'),species:Object.keys(DNDSettings.get(" + JSON.stringify(id) + ").creator.species)}})())"));
    const who = id + "/" + p.id;
    assert.deepStrictEqual([r.issues, r.warn], [[], []], who);
    assert(r.species.includes(r.s.species), who + ": soort " + r.s.species);
    const c = r.rec; assert(c.name && c.player === "Anna" && c.level === 3 && c.hpMax > 10 && c.ac >= 10 && c.attacks.length >= 2 && c.features && c.equipment && c.subclass !== undefined, who + " " + JSON.stringify([c.name, c.hpMax, c.ac, c.attacks.length]));
    assert(Object.values(c.abilities).every(v => v >= 8 && v <= 17), who + ": " + JSON.stringify(c.abilities));
  });
}));
t("andere spelsystemen: een blad van die regelset met beroep en kenmerken", () => ids.filter(id => rs(id) !== "dnd2024").forEach(id => {
  const R = Rulesets.get(rs(id));
  run("premadeList(" + JSON.stringify(id) + ")").forEach(p => {
    const c = JSON.parse(run("JSON.stringify(premadeRecord(" + JSON.stringify(id) + "," + JSON.stringify(p.id) + ",'Anna'))"));
    assert.strictEqual(c.ruleset, R.id); assert(c.name && c.player === "Anna" && c.profession, id + "/" + p.id);
    R.sheet.stats.forEach(k => assert(Number.isFinite(c.stats[k]), id + " " + k));
    assert(GenSheet.sheetText(R, c).includes(c.name)); assert(GenSheet.rollList(R, c).length > 0, id + ": geen worpen");
  });
}));
t("het maken laat de personagemaker met rust", () => { run("cc={name:'concept'}"); run("premadeRecord('faerun', premadeList('faerun')[0].id, 'Anna')"); assert.strictEqual(run("cc.name"), "concept"); run("cc=null"); });
t("sleutel botst niet met een bestaand personage", () => assert.deepStrictEqual(JSON.parse(run("JSON.stringify([premadeKey('Mira',{}),premadeKey('Mira',{mira:1,mira_2:1})])")).map(x => x), ["mira", "mira_3"]));
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
