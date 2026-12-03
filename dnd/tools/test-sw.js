/* Star Wars (sw.js) met verzonnen regeldata: de echte data staat alleen in de database. Gebruik: node dnd/tools/test-sw.js */
const Sw = require("../sw.js"), Rulesets = require("../settings-rulesets.js"), G = require("../gensheet.js"), Ai = require("../aiperso.js");
require("../settings-rulesets-d100.js"); require("../settings-rulesets-other.js");
let n = 0, fail = 0; const t = (name, ok) => { n++; if (!ok) { fail++; console.log("FOUT: " + name); } };

const stats = { Brawn: 2, Agility: 3, Intellect: 2, Cunning: 2, Willpower: 2, Presence: 1 };
const tree = [["GRIT", "TOUGHENED", "DODGE", "BRACE"], ["QUICK DRAW", "GRIT", "JUMP UP", "SIDE STEP"], ["A", "B", "C", "D"], ["E", "F", "G", "H"], ["I", "J", "K", "L"]];
const data = {
  species: [{ name: "Testling", ch: stats, wt: 11, st: 9, xp: 100, skills: ["Cool"], traits: ["1 rank Cool (bij creatie niet boven rank 2).", "Start met 1 rank Test Gift."] },
    { name: "Plain", ch: stats, wt: 10, st: 10, xp: 110, skills: [], traits: ["1 rank in twee verschillende non-career skills naar keuze (bij creatie niet boven rank 2)."] }],
  careers: {
    Tester: { books: ["EotE"], skills: ["Athletics", "Brawl", "Charm", "Computers", "Deception", "Stealth", "Survival", "Vigilance"], free: 4, force: 0, specs: { Checker: { skills: ["Mechanics", "Medicine", "Perception", "Stealth"], tree, links: [[0, 0, "d"], [1, 0, "r"], [0, 2, "d"]] } } },
    Mystery: { books: ["FaD"], skills: ["Discipline"], free: 3, force: 1, specs: { Seer: { skills: [], tree, links: [] } } },
    Universal: { books: ["EotE"], skills: [], free: 0, force: 0, specs: { "Force Test Exile": { skills: [], tree, links: [] } } }
  },
  talents: { GRIT: "+1 strain threshold.", TOUGHENED: "Meer wounds.", DODGE: "Ontwijken.", "QUICK DRAW": "Snel trekken.", "TEST GIFT": "Gratis gave." }
};

t("zonder data niet bruikbaar", !Sw.ok(null) && !Sw.ok({}) && Sw.rulesText(null) === "" && Sw.check(null, {}).length === 0);
t("namen netjes", Sw.title("MASTER OF SHADOWS") === "Master of Shadows" && Sw.title("QUICK DRAW") === "Quick Draw");
t("characteristic kost 10 x waarde per stap", Sw.charCost(2, 4) === 70);
t("talent kost naar rij", Sw.talentCost(0) === 5 && Sw.talentCost(4) === 25);

const c = { species: "testling", career: "Tester", specialization: "Checker" };
const r = Sw.apply(data, c);
t("startwaarden", c.stats.Agility === 3 && c.skills.Cool === 1 && c.nums.wtbase === 11 && c.nums.stbase === 9 && c.nums.xp === 100 && c.nums.credits === 500 && c.nums.force === 0);
t("profession en species-talent", c.profession === "Testling · Tester · Checker" && c.talents === "Test Gift");
t("vrije keuzes gemeld", /Kies 4 gratis ranks/.test(r.message) && /Kies 2 gratis ranks/.test(r.message));
t("ontbrekende keuze", /species/i.test(Sw.apply(data, {}).error) && /specialization/.test(Sw.apply(data, { species: "Plain", career: "Tester" }).error));
const f = { species: "Plain", career: "Mystery", specialization: "Seer" }; Sw.apply(data, f);
t("Force Rating van de career", f.nums.force === 1);

t("career skills", Sw.careerSkills(data, c).has("Mechanics") && Sw.careerSkills(data, c).has("Athletics") && !Sw.careerSkills(data, c).has("Cool"));
t("talents lezen", JSON.stringify(Sw.talentsOnSheet(data, { talents: "Grit x2\n- Quick Draw — snel\nDodge (1)\nOnbekend" })) === JSON.stringify({ "QUICK DRAW": 1, GRIT: 2, DODGE: 1 }) || Sw.talentsOnSheet(data, { talents: "Grit x2\nQuick Draw — snel\nDodge (1)\nOnbekend" }).GRIT === 2);
t("kopen via verbindingen", Sw.buyTalents(data.careers.Tester.specs.Checker, { GRIT: 2, "QUICK DRAW": 1 }).xp === 5 + 10 + 10);
t("niet verbonden", Sw.buyTalents(data.careers.Tester.specs.Checker, { "SIDE STEP": 1 }).left[0] === "SIDE STEP");

/* 4 career + 2 spec gratis, species Cool; daarbovenop 1 betaalde rank (Mechanics 2: 10 XP), Agility 4 (40) en Grit (5) */
const legal = Object.assign({}, c, { stats: Object.assign({}, c.stats, { Agility: 4 }), skills: { Cool: 1, Athletics: 1, Brawl: 1, Charm: 1, Computers: 1, Mechanics: 2, Perception: 1 }, talents: "Test Gift\nGrit", nums: Object.assign({}, c.nums, { xp: 45 }) });
t("geldig personage zonder meldingen: " + Sw.check(data, legal).join(" | "), Sw.check(data, legal).length === 0);
t("te hoog", Sw.check(data, Object.assign({}, legal, { skills: Object.assign({}, legal.skills, { Brawl: 3 }) })).some(x => /rank 3/.test(x)));
t("te veel XP", Sw.check(data, Object.assign({}, legal, { stats: Object.assign({}, c.stats, { Brawn: 5, Agility: 5 }) })).some(x => /XP besteed/.test(x)));
t("open gratis ranks", Sw.check(data, Object.assign({}, legal, { skills: { Cool: 1 } })).some(x => /gratis skill ranks/.test(x)));
t("verkeerde career", Sw.check(data, Object.assign({}, legal, { specialization: "Seer" })).some(x => /moet bij de career/.test(x)));
t("overgebleven XP klopt niet", Sw.check(data, Object.assign({}, legal, { nums: { xp: 100 } })).some(x => /XP over/.test(x)) && !Sw.check(data, Object.assign({}, legal, { nums: { xp: 55 } })).some(x => /XP over/.test(x)));
t("prompt vraagt om XP-overzicht", /XP-overzicht/.test(Sw.rulesText(data)));
const plain = { species: "Plain", career: "Tester", specialization: "Checker", stats, skills: { Athletics: 1, Brawl: 1, Charm: 1, Computers: 1, Mechanics: 1, Perception: 1, Cool: 1, Coercion: 1 } };
t("twee non-career ranks van de species: " + Sw.check(data, plain).join(" | "), Sw.check(data, plain).length === 0);

const rt = Sw.rulesText(data);
t("opdracht bevat species, tree en talents", /### Testling/.test(rt) && /rij 1 \(5 XP\): A Grit/.test(rt) && /A1-A2, A2-B2/.test(rt) && /- Quick Draw: Snel trekken/.test(rt));

/* blad en opdracht voor een andere AI */
const R = Rulesets.get("sw");
t("thresholds uit species", G.meterMax(R, c).wounds === 11 + 2 && G.meterMax(R, c).strain === 9 + 2);
t("oud blad houdt 10 als basis", G.meterMax(R, { stats: { Brawn: 3, Willpower: 2 } }).wounds === 13);
t("max-vakjes blijven leeg zodat ze de characteristics volgen", /id="g_mm_wounds" value=""/.test((() => { const el = { innerHTML: "", querySelector: () => null }; G.render(el, { c: Object.assign({ name: "X" }, c), R, sw: data, edit: true }); return el.innerHTML; })()));
t("DM-tekst noemt keuzes", /Career: Tester/.test(G.sheetText(R, Object.assign({ name: "X", player: "P" }, c))));
const ctx = { c: Object.assign({ name: "X" }, c), R, sw: data, open: {} };
const view = G.viewHtml(R, ctx.c, ctx);
t("blad toont talentuitleg en career skills", /Talentuitleg/.test(view) && /Gratis gave/.test(view) && /◆ = career skill/.test(view));
t("blad zonder data", !/Talentuitleg/.test(G.viewHtml(R, ctx.c, { open: {} })));
const withData = Ai.prompt({ R, S: null, sw: data }), without = Ai.prompt({ R, S: null });
t("prompt met data", /### Testling/.test(withData) && !/Species, Career en Specialization kies je hierboven/.test(withData) && /"specialization": ""/.test(withData) && !/"profession"/.test(withData));
t("prompt zonder data", !/### Testling/.test(without) && /## Skills/.test(without));
t("andere systemen houden profession", /"profession"/.test(Ai.prompt({ R: Rulesets.get("coc"), S: null, sw: data })));
const parsed = Ai.parse(JSON.stringify(Object.assign({ ruleset: "sw", name: "Y" }, { species: "Testling", career: "Tester", specialization: "Checker", stats: legal.stats, skills: legal.skills, talents: legal.talents })), { rulesets: Rulesets, sw: data });
t("inlezen: keuzes, thresholds en eigenschappen", parsed.rec.career === "Tester" && parsed.rec.profession === "Testling · Tester · Checker" && parsed.rec.nums.wtbase === 11 && /Test Gift/.test(parsed.rec.speciestraits));
t("inlezen zonder meldingen: " + parsed.warnings.join(" | "), parsed.warnings.length === 0);

console.log((fail ? fail + " van " + n + " mislukt" : "alle " + n + " tests geslaagd")); process.exit(fail ? 1 : 0);
