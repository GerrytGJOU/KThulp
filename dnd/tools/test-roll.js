#!/usr/bin/env node
/* Test van de spreukworpen in het worpmenu (index.html). Gebruik: node dnd/tools/test-roll.js */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), vm = require("vm");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert(a >= 0 && b > a, "niet gevonden: " + from); return html.slice(a, b); };
const ctx = {
  CC_CLASSES: { Ranger: { caster: "half", sab: "wis" }, Wizard: { caster: "full", sab: "int" }, Barbarian: {} },
  amod: (c, k) => Math.floor((((c.abilities || {})[k]) || 10) / 2 - 5), pbOf: c => Math.floor(((Number(c.level) || 1) - 1) / 4) + 2,
  attacksOf: () => [], skillBonus: () => 0, ABIL: [["wis", "Wisdom", "WIS"]], ABNL: {}, SKILLS: [["perception", "Perception", "wis"]], SKNL: {}
};
vm.createContext(ctx);
let loaded = null;
try { vm.runInContext(cut("function spellStats(", "function rollText("), ctx); } catch (e) { loaded = e; }
let pass = 0, fail = 0;
const t = (n, f) => { try { if (loaded) throw loaded; f(); pass++; } catch (e) { fail++; console.log("FAIL:", n, "\n   ", e.message); } };
const plain = v => JSON.parse(JSON.stringify(v));
t("waarden van het blad gaan voor", () => assert.deepStrictEqual(plain(ctx.spellStats({ class: "Ranger", level: 4, abilities: { wis: 14 }, spellInfo: "Spellcasting-ability Wisdom: Spell Save DC 13, Spell Attack +5; 3 slots." })), { atk: 5, dc: 13 }));
t("zonder opgave: berekend uit de class", () => assert.deepStrictEqual(plain(ctx.spellStats({ class: "Wizard", level: 5, abilities: { int: 16 } })), { atk: 6, dc: 14 }));
t("geen spreukgebruiker: niets", () => { assert.strictEqual(ctx.spellStats({ class: "Barbarian", level: 4, spellInfo: "" }), null); assert(!ctx.rollList({ class: "Barbarian" }).some(r => r.key === "spell:atk")); });
t("worpmenu toont de spreukaanval met DC", () => { const r = ctx.rollList({ class: "Ranger", level: 4, abilities: { wis: 14 } }).find(x => x.key === "spell:atk"); assert.deepStrictEqual([r.bonus, r.group, r.label], [4, "Spell (Save DC 12)", "Spell attack"]); });
t("een gevraagde spreukaanval wordt voorgeselecteerd", () => { assert.strictEqual(ctx.matchCheck("Spell attack tegen de wolf"), "spell:atk"); assert.strictEqual(ctx.matchCheck("een spreukaanval"), "spell:atk"); assert.strictEqual(ctx.matchCheck("Perception"), "skill:perception"); });
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
