#!/usr/bin/env node
/* Test van hulp.js en hulp-regels.js: regeluitleg, tikbare woorden en "Wat kan ik doen?". Gebruik: node dnd/tools/test-hulp.js */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const H = require("../hulp.js"), R = require("../hulp-regels.js"), Tracker = require("../tracker.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("FAIL:", n, "\n   ", e.message); } };
const rules = h => (h.match(/data-rule="([^"]+)"/g) || []).map(x => x.slice(11, -1).replace(/&#39;/g, "'"));

H.setConditions(Tracker.CONDITIONS);
t("elke spreuk is volledig en uniek", () => { const seen = new Set(); R.spells.forEach(s => { assert(s.name && s.range && s.dur && s.text && R.TIME[s.time] && s.level >= 0 && s.level <= 3, "onvolledig: " + s.name); assert(!seen.has(s.name), "dubbel: " + s.name); seen.add(s.name); }); });
t("elke concentratiespreuk uit de statusbijhouder staat in de uitleg als concentratie", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "tracker.js"), "utf8"), list = JSON.parse(src.match(/const CONC = (\[.*?\]);/)[1]);
  list.forEach(n => { const s = H.findSpell(n); assert(s, "ontbreekt: " + n); assert(s.conc, "geen concentratie: " + n); });
});
t("elke basisactie heeft uitleg", () => H.actionPlan({ char: {} }).sections.forEach(s => (s.basic || s.items).forEach(i => { if (i.rule) assert(H.ruleHtml(i.rule), i.rule); })));
t("condities uit de statusbijhouder zijn opzoekbaar", () => assert(H.findTerm("Prone") && H.findTerm("Restrained")));
t("alternatieve schrijfwijze", () => assert.strictEqual(H.findTerm("death saves").name, "Death Saving Throw"));

t("regeltermen worden tikbaar, de langste eerst", () => assert.deepStrictEqual(rules(H.linkTerms("Bonus Action: Temporary Hit Points.")), ["term:Bonus Action", "term:Temporary Hit Points"]));
t("gewone woorden blijven gewone tekst", () => assert.deepStrictEqual(rules(H.linkTerms("Help, ik zoek voordeel en attack.")), []));
t("spreuken van meer woorden ook in gewone tekst, losse woorden niet", () => assert.deepStrictEqual(rules(H.linkTerms("Speak with Animals en een Shield bij het Light armor.")), ["spell:Speak with Animals"]));
t("tekst wordt veilig ge-escaped", () => assert(H.linkTerms("<img> & \"x\"").indexOf("<img>") < 0));
t("spreuken met apostrof", () => assert(rules(H.linkSpells("Hunter's Mark (via Favored Enemy)")).indexOf("spell:Hunter's Mark") >= 0));

const SPELLS = "Ranger: Alarm, Detect Poison and Disease, Detect Magic; Hunter's Mark (via Favored Enemy).\nWood Elf: Druidcraft; Longstrider.\nMagic Initiate (Druid): Guidance, Mending, Cure Wounds.\nLevel 4 (Ranger): Fog Cloud";
t("spreuken van het blad worden herkend", () => assert.deepStrictEqual(H.spellsIn(SPELLS).map(s => s.name), ["Druidcraft", "Guidance", "Mending", "Alarm", "Cure Wounds", "Detect Magic", "Detect Poison and Disease", "Fog Cloud", "Hunter's Mark", "Longstrider"]));
t("een langere naam telt niet ook als de korte", () => assert.deepStrictEqual(H.spellsIn("Mass Healing Word").map(s => s.name), ["Mass Healing Word"]));

t("featureblokken met kopregel of dubbele punt", () => assert.deepStrictEqual(H.featureBlocks("SECOND WIND\nAls Bonus Action genees je.\nTough: meer HP.").map(b => b.name), ["SECOND WIND", "Tough"]));
t("actieplan verdeelt spreuken en features", () => {
  const p = H.actionPlan({ char: { spells: SPELLS, features: "SECOND WIND\nAls Bonus Action genees je jezelf.", speed: 35 }, attacks: [{ label: "Shortbow", bonus: "+5", damage: "1d6+3", key: "atk:0" }],
    classFeats: [["Rage", "Bonus Action, max 10 min."], ["Weapon Mastery", "Gebruik de mastery."]], resources: ["slots: 2/3", ""] });
  const by = n => p.sections.find(s => s.title === n).items.map(i => i.name);
  assert(by("Action").indexOf("Shortbow") === 0 && by("Action").indexOf("Cure Wounds") > 0);
  assert.deepStrictEqual(by("Bonus Action"), ["Hunter's Mark", "Rage", "Second Wind"]);
  assert.deepStrictEqual(by("Reaction"), ["Opportunity Attack"]);
  assert(by("Langer dan een actie").indexOf("Alarm") >= 0);
  assert.deepStrictEqual(p.resources, ["slots: 2/3"]); assert.strictEqual(p.speed, 35);
});
t("zonder spreuken of features toch de basis", () => { const p = H.actionPlan({ char: {} }); assert.deepStrictEqual(p.sections.map(s => s.title), ["Action", "Reaction"]); assert(p.sections[0].basic.length > 5); });

t("zoeken vindt naam eerst", () => assert.strictEqual(H.search("fog")[0].id, "spell:Fog Cloud"));
t("zoeken op Nederlands woord", () => assert(H.search("concentratie").some(h => h.id === "term:Concentration")));
t("te korte zoekterm", () => assert.deepStrictEqual(H.search("a"), []));
t("extra class-opties en Reactie in Nederlands", () => {
  const p = H.actionPlan({ char: { features: "Deflect Attacks: Reactie: schade verminderen." }, extra: [{ section: "Bonus Action", name: "Flurry of Blows", text: "x", key: "atk:1", monk: "flurry" }, { section: "Bij een treffer", name: "Hand of Harm", text: "y" }] });
  assert.deepStrictEqual(p.sections.map(s => s.title), ["Action", "Bonus Action", "Bij een treffer", "Reaction"]);
  assert.strictEqual(p.sections[1].items[0].monk, "flurry"); assert(p.sections[3].items.some(i => i.name === "Deflect Attacks"));
});
t("spreuk met (vanaf level N) pas vanaf dat level", () => {
  const sp = "Wood Elf: Druidcraft; Longstrider (vanaf level 3); Pass without Trace (vanaf level 5).";
  const names = lv => H.actionPlan({ char: { spells: sp, level: lv } }).sections.flatMap(s => s.items.map(i => i.name));
  assert(names(4).includes("Longstrider")); assert(!names(4).includes("Pass without Trace")); assert(names(5).includes("Pass without Trace"));
});
t("onbekende regel", () => assert.strictEqual(H.ruleHtml("spell:Bestaat Niet"), null));

console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
