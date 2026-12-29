#!/usr/bin/env node
/* Test van de genezingsworp van Hand of Healing (functies uit dnd/index.html). Gebruik: node dnd/tools/test-heal.js */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const a = html.indexOf("function healInfo(c){"), b = html.indexOf("/* de eerdere worpen van de eigen beurt", a);
assert(a > 0 && b > a, "healInfo niet gevonden in index.html");
const ctx = { isGen: () => false, monkDie: L => (L >= 5 ? "1d8" : "1d6"), amod: (c, k) => Math.floor((c.abilities[k] - 10) / 2), sgn: n => (n < 0 ? "−" : "+") + Math.abs(n) };
vm.createContext(ctx); vm.runInContext(html.slice(a, b) + ";this.healInfo=healInfo;this.healText=healText;", ctx);
const c = { class: "Monk", subclass: "Warrior of Mercy", level: 4, abilities: { wis: 16 } };
const h = ctx.healInfo(c);
assert.deepStrictEqual({ ...h }, { die: "1d6", mod: 3, flurryN: 2 });
assert.strictEqual(ctx.healInfo({ ...c, level: 2 }), null);
assert.strictEqual(ctx.healInfo({ ...c, subclass: "Warrior of Shadow" }), null);
assert.strictEqual(ctx.healInfo({ ...c, class: "Fighter" }), null);
assert.strictEqual(ctx.healText(h, 4, "Mara", 0), "Hand of Healing op Mara: 7 HP (1d6 4 +3 WIS, Magic action, 1 Focus Point)");
assert.strictEqual(ctx.healText(h, 1, " [x] ", 1), "Hand of Healing op x: 4 HP (1d6 1 +3 WIS, vervangt slag 1/2 van Flurry of Blows, 1 Focus Point voor de Flurry)");
const s2 = ctx.healText(h, 6, "", 2);
assert(/^Hand of Healing: 9 HP .*geen extra Focus Point\)$/.test(s2), s2);
/* de tekst telt als gebruikte Flurry-slag en niet als Hand of Harm, Bonus Action-slag of reactie */
assert((s2.match(/Flurry of Blows/g) || []).length === 1 && !/Hand of Harm|\(Bonus Action\)|\bReaction[),]/.test(s2));
console.log("test-heal: geslaagd");
