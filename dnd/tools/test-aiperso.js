#!/usr/bin/env node
/* Test van personage maken met een andere AI: opdracht per spelsysteem en setting, en het inlezen van het antwoord. Gebruik: node dnd/tools/test-aiperso.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), vm = require("vm");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert(a >= 0 && b > a, "niet gevonden: " + from); return html.slice(a, b); };
const line = start => { const a = html.indexOf("\n" + start) + 1; assert(a > 0, "niet gevonden: " + start); return html.slice(a, html.indexOf("\n", a)); };
const A = require("../aiperso.js"), Settings = require("../settings-all.js"), Rulesets = require("../settings-rulesets.js"), GenSheet = require("../gensheet.js");
const ctx = {}; vm.createContext(ctx);
vm.runInContext([line("const ABIL="), line("const SKILLS="), cut("/* ---------- Character Creator: regeldata", "const CC_APPR")].join("\n"), ctx);
const D = vm.runInContext("({abil:ABIL,dnd:{classes:CC_CLASSES,bg:CC_BG,feats:CC_FEATS,styles:CC_STYLES,weapons:CC_W,armor:CC_ARMOR,slots:CC_SLOTS,skills:SKILLS}})", ctx);
const env = cur => ({ rulesets: Rulesets, current: cur, abil: D.abil, skills: D.dnd.skills });
const rs = id => Settings.get(id).ruleset || "dnd2024";
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("FAIL:", n, "\n   ", e.message.split("\n").slice(0, 8).join(" ")); } };
const wrap = o => "Hier is je personage!\n```json\n" + JSON.stringify(o, null, 2) + "\n```\nVeel plezier.";

t("Avatar Legends: playbooks, technieken en stappen in de opdracht, en een ingevuld antwoord komt goed binnen", () => {
  const R = Rulesets.get("avatar"), p = A.prompt({ R, S: Settings.get("avatar-tla-legends") });
  Object.entries(R.sheet.playbooks).forEach(([n, x]) => assert(p.includes("### " + n) && p.includes(x.technique) && R.sheet.choices[n], n));
  ["Water Whip", "Smoke Bomb", "Wilderness", "precies 2 playbook moves", "Moves (kies 2"].forEach(w => assert(p.includes(w), w));
  const bad = p.match(/.{0,40}(martial|magische spells|D&D|Common Sign|point buy).{0,20}/i); assert(!bad, bad && bad[0]);
  const ex = A.example(R); Object.assign(ex, { name: "Kallik", profession: "Guardian", stats: { Creativity: -1, Focus: 1, Harmony: 1, Passion: 1 }, extra: "Suspicious Mind | Focus", training: "Waterbending\nDivert (Defend and Maneuver) — mastered", feats: "Move: Suspicious Mind", lists: { principles: [{ name: "Self-Reliance", score: 1 }, { name: "Trust", score: -1 }] } });
  const r = A.parse(wrap(ex), env("avatar")); assert.strictEqual(r.warnings.length, 0, r.warnings.join());
  const c = r.rec; assert.deepStrictEqual(GenSheet.principles(c).map(x => x.name + x.val), ["Self-Reliance1", "Trust-1"]);
  assert(c.feats === "Move: Suspicious Mind" && GenSheet.rollList(R, c).some(x => x.label === "Suspicious Mind" && x.target === 1)); assert(!Object.keys(c.meterMax).length);
});
t("elke setting levert een volledige opdracht met regels, wereld en antwoordvorm", () => Settings.list().forEach(s => {
  const S = Settings.get(s.id), R = Rulesets.get(rs(s.id)), p = A.prompt({ R, S, dnd: D.dnd });
  assert(p.includes(R.label) && p.includes("# SETTING: " + S.name) && p.includes("# REGELS") && p.includes('"formaat": "verhalenvuur-personage"') && p.includes("```json"), s.id);
  assert(!/undefined|\[object Object\]|NaN/.test(p), s.id + ": " + (p.match(/.{40}(undefined|\[object Object\]|NaN).{20}/) || [])[0]);
  assert(p.length < 130000, s.id + ": " + p.length);
  if (!R.sheet) Object.keys(S.creator.species || {}).forEach(k => assert(p.includes(k), s.id + " species " + k));
}));
t("geen Midden-aarde in andere settings", () => Settings.list().filter(s => s.id !== "middenaarde").forEach(s => {
  const p = A.prompt({ R: Rulesets.get(rs(s.id)), S: Settings.get(s.id), dnd: D.dnd }), m = p.match(/.{0,40}(Midden-aarde|Tolkien|Rivendell|Gondor|Beorn|Dúnedain|Istari|Radagast).{0,20}/);
  assert(!m, s.id + ": " + (m && m[0]));
}));
t("andere spelsystemen krijgen geen D&D-keuzes uit de setting", () => Settings.list().filter(s => rs(s.id) !== "dnd2024").forEach(s => {
  const p = A.prompt({ R: Rulesets.get(rs(s.id)), S: Settings.get(s.id), dnd: D.dnd }), sec = p.slice(p.indexOf("# SETTING"), p.indexOf("## Wereldinformatie"));
  const m = sec.match(/.{0,60}(point buy|D&D 2024|Toegestane species|Resourceful|Barbarian|Paladin|Warlock).{0,30}/i);
  assert(!m, s.id + ": " + (m && m[0]));
}));
t("D&D: classes, backgrounds en skills staan erin; zonder setting ook", () => {
  const p = A.prompt({ R: Rulesets.get("dnd2024"), S: null, dnd: D.dnd });
  ["Barbarian", "Wizard", "Point Buy", "Soldier", "sleight of hand", "Longbow", "Geen vaste setting"].forEach(x => assert(p.includes(x), x));
  assert(!p.includes("Midden-aarde"), "setting-tekst zonder setting");
});
t("alleen openbare werelddocumenten", () => {
  const p = A.prompt({ R: Rulesets.get("dnd2024"), S: { id: "x", name: "X", creator: {}, canon: { s1_wereld: { text: "OPENBAAR" }, c1_geheim: { text: "GEHEIM" } } }, dnd: D.dnd });
  assert(p.includes("OPENBAAR") && !p.includes("GEHEIM"));
});
t("geen hoofdstukken voor de spelleider", () => {
  Settings.list().forEach(s => { const p = A.prompt({ R: Rulesets.get(rs(s.id)), S: Settings.get(s.id), dnd: D.dnd }); assert(!/^## (DM\b|AI-spelleider|Open vragen)/m.test(p), s.id); });
  const p = A.prompt({ R: Rulesets.get("dnd2024"), S: { id: "x", name: "X", creator: {}, canon: { s1_a: { text: "# S1\n## Wereld\nVOOR\n## DM\nNIET\n## Magie\nNA" } } }, dnd: D.dnd });
  assert(p.includes("VOOR") && p.includes("NA") && !p.includes("NIET"));
});
t("D&D inlezen: waarden, skills en aanvallen; onzin wordt begrensd of gemeld", () => {
  const r = A.parse(wrap({ ruleset: "dnd2024", name: "Ilse", level: "3", class: "Rogue", abilities: { Strength: 10, DEX: 17, con: 14, int: 12, wis: 11, cha: 9999 }, saves: ["dex", "Intelligence", "x"], skills: { "Sleight of Hand": 2, stealth: 1, Zweven: 1 }, attacks: [{ name: "Dagger | x", ability: "DEX", damage: "1d4+3" }, "onzin"], hpMax: 24, ac: 15, equipment: ["Dagger", "Touw"], features: { Sneak: "2d6" }, onbekend: "weg", player: "iemand" }), env("coc"));
  const c = r.rec;
  assert.strictEqual(r.ruleset, "dnd2024"); assert.deepStrictEqual([c.abilities.str, c.abilities.dex, c.abilities.cha], [10, 17, 30]);
  assert.deepStrictEqual(c.saves, ["dex", "int"]); assert.deepStrictEqual(c.skills, { "sleight of hand": 2, stealth: 1 });
  assert(r.warnings.some(w => w.includes("Zweven"))); assert.strictEqual(c.attacks.length, 1); assert.strictEqual(c.attacks[0].name, "Dagger / x");
  assert.strictEqual(c.equipment, "Dagger\nTouw"); assert(!("onbekend" in c) && !("player" in c) && !("ruleset" in c)); assert.strictEqual(c.createdBy, "ai-gesprek");
});
t("het voorbeeld uit elke opdracht is zelf weer in te lezen, met een bruikbaar blad", () => Rulesets.list().forEach(x => {
  const R = Rulesets.get(x.id), o = A.example(R); o.name = "Test";
  const r = A.parse(wrap(o), env("dnd2024")); assert.strictEqual(r.ruleset, x.id);
  if (R.sheet) { R.sheet.stats.forEach(k => assert(Number.isFinite(r.rec.stats[k]), x.id + " " + k)); assert(GenSheet.sheetText(R, r.rec).includes("Test")); assert(GenSheet.rollList(R, r.rec).length > 0); assert.deepStrictEqual(r.rec.meterMax, {}, x.id); }
}));
t("ander spelsysteem: onbekende skill wordt een extra skill; lege maxima blijven berekend", () => {
  const r = A.parse('{"name":"Jan","ruleset":"coc","stats":{"str":50},"skills":{"accounting":60,"Bijenhouden":30},"meterMax":{"hp":null}}', env("dnd2024"));
  assert.strictEqual(r.rec.skills.Accounting, 60); assert.strictEqual(r.rec.extra, "Bijenhouden | 30"); assert.strictEqual(r.rec.stats.STR, 50); assert(r.warnings.length >= 2);
});
t("slordige antwoorden: zonder codeblok, met komma te veel of krulaanhalingstekens", () => {
  assert.strictEqual(A.extract('bla {"name":"A","saves":["str",],} bla').name, "A");
  assert.strictEqual(A.extract("```\n{“name”: “B”}\n```").name, "B");
  assert.strictEqual(A.extract('```json\n{"name":"oud"}\n```\nbeter:\n```json\n{"name":"nieuw"}\n```').name, "nieuw");
});
t("duidelijke foutmeldingen", () => {
  [["", /Plak eerst/], ["geen json", /geen geldig/], ['{"name":""}', /naam/], ['{"name":"A","ruleset":"gurps"}', /Onbekend spelsysteem/]].forEach(([x, re]) => assert.throws(() => A.parse(x, env("dnd2024")), re, x));
});
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
