/* Test van dnd/gensheet.js en de d100-regelsets: node dnd/tools/test-gensheet.js */
"use strict";
require("../settings-all.js");
const RS = require("../settings-rulesets.js"), G = require("../gensheet.js");
let ok = 0, bad = 0;
const eq = (n, a, b) => { if (a === b) ok++; else { bad++; console.log("FOUT:", n, "→", JSON.stringify(a), "≠", JSON.stringify(b)); } };

/* Delta Green */
const dg = RS.get("dg"), c = G.blank(dg, "Gerben");
c.name = "Eva Reed"; c.profession = "Federal Agent"; c.stats = { STR: 12, CON: 13, DEX: 13, INT: 13, POW: 12, CHA: 10 };
c.skills = { Firearms: 50, Alertness: 50, Search: 60 }; c.lists.bonds = [{ name: "Partner", score: 10 }];
const mm = G.meterMax(dg, c);
eq("dg hp", mm.hp, 13); eq("dg wp", mm.wp, 12); eq("dg san max", mm.san, 99);
const dv = G.derived(dg, c); eq("dg bp", dv.find(d => d.k === "bp").val, 48); eq("dg dmg", dv.find(d => d.k === "dmg").val, "+0");
eq("dg skill base", G.skillVal(dg, c, dg.sheet.skills.find(s => s.k === "Stealth")), 10);
const rl = G.rollList(dg, c);
eq("dg stat×5", rl.find(r => r.key === "stat:STR").target, 60);
eq("dg skill", rl.find(r => r.key === "skill:Firearms").target, 50);
const e1 = G.evaluate(dg, c, rl.find(r => r.key === "skill:Alertness"), { nat: 34, mod: 0 });
eq("dg worp", e1.line, "Alertness: 34 vs 50 = Success");
const e2 = G.evaluate(dg, c, rl.find(r => r.key === "skill:Alertness"), { nat: 34, mod: 20 });
/* digitaal gooien per spelsysteem: één keer per worp, herkenbaar, en kiezen van een bonus gooit niets opnieuw */
RS.list().map(r => RS.get(r.id)).filter(R => R.sheet).forEach(R => {
  const els = {}, root = { querySelector: s => els[s] || (els[s] = { value: s === "#rdif" ? "2" : "", style: {} }) };
  const p = G.blank(R, "x"), keys = G.rollList(R, p).map(r => r.key), kept = {}, memo = { get: s => kept[s] || null, set: (s, v) => { kept[s] = v; } };
  const o = { key: keys[0] };
  G.rowDigital(R, p, root, o, memo); const a = G.rowUpdate(R, p, root, o);
  eq(R.id + " digitale worp geeft een regel", a !== "", true);
  eq(R.id + " herkend als digitaal", G.isDigital(R, p, o, memo), true);
  G.rowDigital(R, p, root, o, memo); eq(R.id + " tweede tik geeft hetzelfde", G.rowUpdate(R, p, root, o), a);
  const first = root.querySelector("#rnat").value || root.querySelector("#rsu").value;
  const modeBox = R.sheet.kind === "d20" ? "#rmode" : (G.kindOf(R) === "d100" && R.sys !== "dg" ? "#rmod" : "");
  if (modeBox) { root.querySelector(modeBox).value = R.sheet.kind === "d20" ? "adv" : "bonus"; G.rowUpdate(R, p, root, o); G.rowDigital(R, p, root, o, memo); eq(R.id + " bonus kiezen gooit niet opnieuw", root.querySelector("#rnat").value, first); eq(R.id + " met bonus nog digitaal", G.isDigital(R, p, Object.assign(o, {}), memo) && G.rowUpdate(R, p, root, o) !== "", true); }
  const nat = G.kindOf(R) === "pool" ? "#rsu" : "#rnat"; root.querySelector(nat).value = String(Number(root.querySelector(nat).value) % 4 + 1 === Number(root.querySelector(nat).value) ? 5 : Number(root.querySelector(nat).value) % 4 + 1); G.rowUpdate(R, p, root, o);
  eq(R.id + " zelf ingevuld telt niet als digitaal", G.isDigital(R, p, o, memo), false);
  G.rowClear(R, root, o); eq(R.id + " vakjes leeg te maken", root.querySelector(nat).value, "");
});
/* tabbladen op het blad van elk spelsysteem */
RS.list().map(r => RS.get(r.id)).filter(R => R.sheet).forEach(R => {
  const p = G.blank(R, "x"); p.name = "Proef"; p.equipment = "touw"; p.personality = "stil"; (R.sheet.extraText || []).forEach(x => { p[x[0]] = "inhoud " + x[0]; });
  const html = G.viewHtml(R, p, { me: "x", open: {}, tab: "uitrusting" }), tabs = [...html.matchAll(/data-shtab="(\w+)"/g)].map(m => m[1]), panes = [...html.matchAll(/data-shpane="(\w+)"( hidden)?/g)];
  const spells = (R.sheet.extraText || []).some(x => /^(spells|magicschool)$/.test(x[0]));
  eq(R.id + " tabbladen", tabs.join(), ["acties", "spreuken", "uitrusting", "verhaal"].filter(t => t !== "spreuken" || spells).join());
  eq(R.id + " alleen het gekozen tabblad zichtbaar", panes.filter(m => !m[2]).map(m => m[1]).join(), "uitrusting");
  eq(R.id + " elke tekst staat er nog", ["touw", "stil"].concat((R.sheet.extraText || []).map(x => "inhoud " + x[0])).every(t => html.indexOf(t) >= 0), true);
  eq(R.id + " onbekend tabblad valt terug op acties", /data-shpane="acties">/.test(G.viewHtml(R, p, { open: {}, tab: "spreukjes" })), true);
});
eq("dg worp +20", e2.line, "Alertness: 34 vs 70 (+20) = Success");
eq("dg ongeldig", G.evaluate(dg, c, rl[0], { nat: 0 }), null);
eq("dg 22 crit", G.evaluate(dg, c, rl.find(r => r.key === "skill:Search"), { nat: 22 }).j.label, "Critical Success");
eq("dg check POW×5", G.matchCheck(dg, c, "POW×5, omdat hij gebeld wordt"), "stat:POW");
eq("dg check Alertness", G.matchCheck(dg, c, "Alertness, om de schaduw te zien"), "skill:Alertness");
eq("dg Firearms niet Fire", G.matchCheck(dg, c, "Firearms"), "skill:Firearms");
const tx = G.sheetText(dg, c); eq("dg tekst bonds", /Bonds: Partner 10/.test(tx), true); eq("dg tekst skill", /Firearms 50/.test(tx), true);

/* Call of Cthulhu */
const coc = RS.get("coc"), k = G.blank(coc, "Maurits");
k.name = "Clara"; k.stats = { STR: 45, CON: 55, SIZ: 50, DEX: 65, APP: 60, INT: 75, POW: 60, EDU: 70 }; k.skills = { "Spot Hidden": 55 };
const cm = G.meterMax(coc, k);
eq("coc hp", cm.hp, 10); eq("coc mp", cm.mp, 12); eq("coc san", cm.san, 99);
const cd = G.derived(coc, k); eq("coc build", cd.find(d => d.k === "build").val, "0"); eq("coc db", cd.find(d => d.k === "db").val, "0"); eq("coc mov", cd.find(d => d.k === "mov").val, 8);
eq("coc dodge basis DEX/2", G.skillVal(coc, k, coc.sheet.skills.find(s => s.k === "Dodge")), 32);
eq("coc taal basis EDU", G.skillVal(coc, k, coc.sheet.skills.find(s => s.k === "Language (Own)")), 70);
const cr = G.rollList(coc, k);
eq("coc stat 1:1", cr.find(r => r.key === "stat:POW").target, 60);
eq("coc worp", G.evaluate(coc, k, cr.find(r => r.key === "skill:Spot Hidden"), { nat: 34 }).line, "Spot Hidden: 34 vs 55 = Regular Success");
const eb = G.evaluate(coc, k, cr.find(r => r.key === "skill:Spot Hidden"), { nat: 34, mode: "bonus", ext: "1" });
eq("coc bonus 14", eb.roll, 14); eq("coc bonus niveau", eb.j.label, "Hard Success");
eq("coc bonus zonder tiental", G.evaluate(coc, k, cr[0], { nat: 34, mode: "bonus", ext: "" }), null);
k.extra = "Science (Pharmacy) | 40\nLanguage (Latin) | 30";
eq("coc extra", G.extraSkills(coc, k).length, 2);
eq("coc extra roll", G.rollList(coc, k).find(r => r.key === "extra:1").target, 30);
eq("coc boven basis telt extra", G.aboveBase(coc, k) >= 70, true);
eq("coc luck rolbaar", cr.some(r => r.key === "luck"), true);

/* Dark Ages: geen moderne skills */
const cda = RS.get("cda");
eq("cda geen Firearms", cda.sheet.skills.some(s => /Firearms|Drive Auto|Electrical/.test(s.k)), false);
eq("cda Status", cda.sheet.skills.some(s => s.k === "Status"), true);
eq("cda eigen taal", cda.sheet.skills.filter(s => s.k === "Language (Own)").length, 1);

/* alle regelsets hebben de promptvelden die systemPrompt gebruikt */
["name", "terms", "role", "guide", "dice", "pcStats", "lootPower", "rollEx", "crit", "playerRolls", "passive", "preDice"].forEach(f => RS.list().forEach(r => { if (RS.get(r.id)[f] == null) { bad++; console.log("FOUT: ruleset", r.id, "mist", f); } }));
/* stats rollen binnen bereik */
for (let i = 0; i < 100; i++) { const s = G.rollStats(coc, G.blank(coc)); if (s.STR < 15 || s.STR > 90 || s.SIZ < 40 || s.SIZ > 90) { bad++; console.log("FOUT: coc stat buiten bereik", s); break; } const d = G.rollStats(dg, G.blank(dg)); if (d.STR < 3 || d.STR > 18) { bad++; console.log("FOUT: dg stat buiten bereik", d); break; } }

/* Avatar Legends (2d6 + stat) */
const av = RS.get("avatar"), a = G.blank(av, "Gerben");
a.name = "Mei"; a.stats = { Creativity: 1, Focus: 0, Harmony: 1, Passion: 2 };
const al = G.rollList(av, a), mv = k => al.find(r => r.key === "skill:" + k);
eq("av move bonus", mv("Assess a Situation").target, 1); eq("av move stat Passion", mv("Intimidate").target, 2);
eq("av strong hit", G.evaluate(av, a, mv("Assess a Situation"), { nat: 4, d2: 5, mod: 0 }).line, "Assess a Situation: 2d6(4,5)+1 = 10, strong hit");
eq("av weak hit", G.evaluate(av, a, mv("Trick"), { nat: 3, d2: 4, mod: 0 }).line, "Trick: 2d6(3,4)+1 = 8, weak hit");
eq("av miss met -2", G.evaluate(av, a, mv("Rely on Your Skills and Training"), { nat: 2, d2: 4, mod: -2 }).line, "Rely on Your Skills and Training: 2d6(2,4)-2 = 4, miss");
eq("av ongeldige dobbelsteen", G.evaluate(av, a, mv("Trick"), { nat: 7, d2: 2 }), null);
a.extra = "Rooted Stance | Focus"; eq("av extra move", G.rollList(av, a).find(r => r.key === "extra:0").target, 0);
{ const b = G.blank(av, "Gerben"); b.name = "Kallik"; b.profession = "guardian";
  eq("av playbook invullen", G.applyPick(av, b, { playbook: true }), ""); eq("av startstats", [b.profession, b.stats.Creativity, b.stats.Passion, b.lists.principles.map(p => p.name).join("/"), b.training].join(";"), "Guardian;-1;1;Self-Reliance/Trust;Divert (Defend and Maneuver) — mastered");
  G.applyPick(av, b, { move: "Suspicious Mind|Focus" }); eq("av playbook-move rolbaar", G.rollList(av, b).find(r => r.key === "extra:0").label, "Suspicious Mind");
  b.stats.Focus = 3; b._live = { balance: { current: -2, max: 3, min: -3 }, conditions: { Guilty: true, Troubled: false } };
  const k = key => G.findRoll(av, b, key);
  eq("av principle-worp uit de Stand", [k("move:live:0").target, k("move:live:1").target].join(), "-2,2");
  eq("av Guilty: -2 op Push Your Luck, +2 op Deny", [k("skill:Push Your Luck").cond, k("move:deny:0").cond].join(), "-2,2");
  eq("av grens +4", G.evaluate(av, b, k("stat:Focus"), { nat: 1, d2: 1, mod: 4 }).line, "Focus: 2d6(1,1)+4 = 6, miss (begrensd op +4)");
  eq("av grens -3", G.evaluate(av, b, k("skill:Push Your Luck"), { nat: 6, d2: 6, mod: -4 }).line, "Push Your Luck: 2d6(6,6)-3 = 9, weak hit (Guilty −2; begrensd op −3)");
  eq("av vraag: deny met principle", G.matchCheck(av, b, "Deny a Callout (Trust)"), "move:deny:1"); eq("av vraag: resist", G.matchCheck(av, b, "Resist Shifting Your Balance"), "move:resist");
}
eq("av extra move stat", G.extraSkills(av, a)[0].stat, "Focus");
eq("av meters", G.meterMax(av, a).fatigue, 5);
eq("av tekst", /Assess a Situation \+1/.test(G.sheetText(av, a)), true);
eq("av geen stat-dobbel", av.sheet.statDice, undefined);

/* Star Wars (dobbelpool) */
const sw = RS.get("sw"), s = G.blank(sw, "Maurits");
s.name = "Venn"; s.stats = { Brawn: 2, Agility: 3, Intellect: 2, Cunning: 3, Willpower: 2, Presence: 2 }; s.skills = { "Piloting (Space)": 2, Cool: 1 };
const sl = G.rollList(sw, s), ps = sl.find(r => r.key === "skill:Piloting (Space)");
eq("sw ch/rank", ps.ch + "/" + ps.rank, "3/2");
eq("sw worp succes", G.evaluate(sw, s, ps, { dif: 2, rsu: 2, rth: 1 }).line, "Piloting (Space): 2Y 1G 2P -> 2 Success, 1 Threat = Success");
eq("sw worp failure", G.evaluate(sw, s, ps, { dif: 2, rsu: 1, rfa: 3 }).line, "Piloting (Space): 2Y 1G 2P -> 2 Failure = Failure");
eq("sw triumph telt als success", G.evaluate(sw, s, ps, { dif: 1, rtr: 1 }).line, "Piloting (Space): 2Y 1G 1P -> 1 Success, 1 Triumph = Success");
eq("sw despair telt als failure", G.evaluate(sw, s, ps, { dif: 1, rsu: 1, rde: 1 }).j.label, "Failure");
eq("sw gelijk is mislukt", G.evaluate(sw, s, ps, { dif: 1, rsu: 1, rfa: 1 }).j.label, "Failure");
eq("sw lege invoer", G.evaluate(sw, s, ps, { dif: 2 }), null);
eq("sw challenge upgrade", G.evaluate(sw, s, ps, { dif: 3, chl: 1, rsu: 1 }).line, "Piloting (Space): 2Y 1G 2P 1R -> 1 Success = Success");
eq("sw boost en setback", G.evaluate(sw, s, ps, { dif: 2, bst: 1, sbk: 2, rsu: 1 }).line, "Piloting (Space): 2Y 1G 1B 2P 2K -> 1 Success = Success");
const st = sl.find(r => r.key === "stat:Cunning"); eq("sw characteristic-worp", G.evaluate(sw, s, st, { dif: 1, rsu: 1 }).line, "Cunning: 3G 1P -> 1 Success = Success");
eq("sw meters", G.meterMax(sw, s).wounds + "/" + G.meterMax(sw, s).strain, "12/12");
eq("sw skills", sw.sheet.skills.length, 35);
["G", "Y", "P", "R", "B", "K"].forEach((k, i) => eq("sw gezichten " + k, require("../dobbel.js").SW_FACES[k].length, [8, 12, 8, 12, 6, 6][i]));
eq("sw netto", JSON.stringify(require("../dobbel.js").swNet({ s: 1, f: 2, a: 3, t: 1, r: 1, d: 0 })), JSON.stringify({ success: false, ns: 0, na: 2, triumph: 1, despair: 0 }));
for (let i = 0; i < 200; i++) { const t = require("../dobbel.js").swRoll({ Y: 2, G: 1, P: 2, R: 1, B: 1, K: 1 }); if (t.s + t.r > 7 || t.f + t.d > 7) { bad++; console.log("FOUT: swRoll buiten bereik", t); break; } }
eq("sw tekst", /Piloting \(Space\) 2/.test(G.sheetText(sw, s)), true);

/* Old-School Essentials */
const os = RS.get("ose"), b = G.blank(os, "Gerben");
b.name = "Borin"; b.profession = "Fighter"; b.stats = { STR: 13, INT: 10, WIS: 10, DEX: 12, CON: 13, CHA: 10 }; b.nums = { ab: 0, ac: 4, aac: 15 };
const ol = G.rollList(os, b), ok2 = k => ol.find(r => r.key === k);
eq("ose melee bonus (STR 13 = +1)", ok2("atk:melee").target, 1); eq("ose missile bonus (DEX 12 = 0)", ok2("atk:missile").target, 0);
eq("ose attack-regel", G.evaluate(os, b, ok2("atk:melee"), { nat: 14, mod: 0 }).line, "Attack (melee): 14 +1 = 15");
eq("ose attack met situatiebonus", G.evaluate(os, b, ok2("atk:melee"), { nat: 14, mod: 2 }).line, "Attack (melee): 14 +3 = 17");
eq("ose save slaagt", G.evaluate(os, b, ok2("save:spells"), { nat: 16, mod: 0 }).line, "Save vs Spells/Rods/Staves: 16 vs 16 = Success");
eq("ose save mislukt", G.evaluate(os, b, ok2("save:death"), { nat: 11, mod: 0 }).j.label, "Failure");
eq("ose x-in-6", G.evaluate(os, b, ok2("skill:Open Doors"), { nat: 2 }).line, "Open Doors: 2 on 1d6 vs 2-in-6 = Success");
eq("ose x-in-6 mislukt", G.evaluate(os, b, ok2("skill:Open Doors"), { nat: 3 }).j.label, "Failure");
eq("ose d6 buiten bereik", G.evaluate(os, b, ok2("skill:Open Doors"), { nat: 7 }), null);
eq("ose ability check", G.evaluate(os, b, ok2("stat:STR"), { nat: 13 }).line, "STR check: 13 vs 13 = Success");
eq("ose ability check mislukt", G.evaluate(os, b, ok2("stat:STR"), { nat: 14 }).j.label, "Failure");
b.skills = { "Climb Sheer Surfaces": 87 }; eq("ose thief-skill", G.evaluate(os, b, G.rollList(os, b).find(r => r.key === "skill:Climb Sheer Surfaces"), { nat: 34 }).line, "Climb Sheer Surfaces: 34 vs 87 = Success");
eq("ose HP-max", G.meterMax(os, b).hp, 5);
eq("ose modifier-tabel", [3, 5, 8, 12, 15, 17, 18].map(os.sheet.mod).join(), "-3,-2,-1,0,1,2,3");
eq("ose tekst", /AC \(descending\) 4/.test(G.sheetText(os, b)) && /Climb Sheer Surfaces 87/.test(G.sheetText(os, b)), true);
eq("ose getal-default", G.rollList(os, G.blank(os)).find(r => r.key === "save:wands").target, 13);

/* SAN-worp tegen de actuele SAN uit de Stand */
const dgc = G.blank(RS.get("dg")); dgc.stats = { STR: 12, CON: 13, DEX: 13, INT: 14, POW: 12, CHA: 11 };
eq("san zonder live = startwaarde (POW×5)", G.rollList(RS.get("dg"), dgc).find(r => r.key === "san").target, 60);
dgc._live = { san: { current: 52, max: 99 } };
const sanR = G.rollList(RS.get("dg"), dgc).find(r => r.key === "san");
eq("san met live", sanR.target, 52); eq("san-worp", G.evaluate(RS.get("dg"), dgc, sanR, { nat: 48 }).line, "SAN: 48 vs 52 = Success"); eq("san-worp mislukt", G.evaluate(RS.get("dg"), dgc, sanR, { nat: 53 }).j.label, "Failure");
eq("san-check uit DM-vraag", G.matchCheck(RS.get("dg"), dgc, "SAN check: 0/1d4"), "san");
const cocc = G.blank(RS.get("coc")); cocc._live = { san: 44, luck: { current: 35, max: 99 } };
eq("coc san als getal", G.rollList(RS.get("coc"), cocc).find(r => r.key === "san").target, 44); eq("coc luck live", G.rollList(RS.get("coc"), cocc).find(r => r.key === "luck").target, 35);

/* Wands & Wizards (5e 2014) */
const ww = RS.get("ww"), h = G.blank(ww, "Gerben");
h.name = "Alice Hart"; h.profession = "Intellect"; h.stats = { STR: 8, DEX: 14, CON: 13, INT: 16, WIS: 13, CHA: 10 }; h.nums = { level: 1, ac: 12 }; h.skills = { Investigation: 1, "Magical Theory": 1 };
const hl = G.rollList(ww, h), hr = k => hl.find(r => r.key === k);
eq("ww hp level 1 (d8+CON)", G.meterMax(ww, h).hp, 9);
const hd = G.derived(ww, h), hv = k => hd.find(d => d.k === k).val;
eq("ww pb", hv("pb"), "+2"); eq("ww spell DC", hv("dc"), 13); eq("ww spell attack", hv("satk"), "+5"); eq("ww slots", hv("slots"), "1:2");
eq("ww skill proficient", hr("skill:Magical Theory").target, 5); eq("ww skill niet proficient", hr("skill:Stealth").target, 2);
eq("ww save proficient INT", hr("save:INT").target, 5); eq("ww save niet proficient WIS", hr("save:WIS").target, 1);
eq("ww init", hr("init").target, 2); eq("ww spellatk in lijst", hr("spellatk").target, 5);
eq("ww worp", G.evaluate(ww, h, hr("skill:Magical Theory"), { nat: 12 }).line, "Magical Theory: 12 +5 = 17");
eq("ww disadvantage", G.evaluate(ww, h, hr("skill:Stealth"), { nat: 16, d2: 7, mode: "dis" }).line, "Stealth: disadvantage (16,7) +2 = 9");
eq("ww advantage", G.evaluate(ww, h, hr("skill:Stealth"), { nat: 3, d2: 18, mode: "adv", mod: 1 }).line, "Stealth: advantage (3,18) +3 = 21");
eq("ww advantage zonder 2e d20", G.evaluate(ww, h, hr("skill:Stealth"), { nat: 3, mode: "adv" }), null);
const wL5 = Object.assign({}, h, { nums: { level: 5 }, profession: "Willpower" });
eq("ww level 5 slots", G.derived(ww, wL5).find(d => d.k === "slots").val, "1:4 2:3 3:2"); eq("ww level 5 SP willpower", G.derived(ww, wL5).find(d => d.k === "sp").val, 5); eq("ww hp willpower L5", G.meterMax(ww, wL5).hp, 10 + 1 + 4 * (6 + 1));
eq("ww zonder stijl geen spell DC", G.derived(ww, G.blank(ww)).find(d => d.k === "dc").val, "—");
h.extra = "Parseltongue | 1 | CHA"; eq("ww extra skill", G.rollList(ww, h).find(r => r.key === "extra:0").target, 2);
eq("ww tekst", /Magical Theory \+5/.test(G.sheetText(ww, h)) && /Spell DC 13/.test(G.sheetText(ww, h)), true);
eq("ww check uit DM-vraag", G.matchCheck(ww, h, "Magical Theory, om de rune te lezen"), "skill:Magical Theory");

eq("ww volledige ability-naam in vraag", G.matchCheck(ww, h, "Dexterity Saving Throw, de vloek komt op je af"), "save:DEX");
eq("ww ability check in woorden", G.matchCheck(ww, h, "Intelligence check"), "stat:INT");

console.log(ok + " geslaagd, " + bad + " mislukt");
process.exitCode = bad ? 1 : 0;
