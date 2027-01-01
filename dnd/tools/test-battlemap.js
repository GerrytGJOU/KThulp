#!/usr/bin/env node
/* Test van de gevechtskaart-logica (dnd/battlemap.js). Gebruik: node dnd/tools/test-battlemap.js */
"use strict";
const B = require("../battlemap.js");
const has = u => require("fs").existsSync(require("path").join(__dirname, "..", u.split("?")[0]));
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "onwaar"); };
const eq = (a, b) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + " != " + JSON.stringify(b));
const merge = (a, p) => { if (p === null || typeof p !== "object" || Array.isArray(p)) return p; const o = a && typeof a === "object" && !Array.isArray(a) ? { ...a } : {}; for (const k of Object.keys(p)) { if (p[k] === null) delete o[k]; else o[k] = merge(o[k], p[k]); } return o; };
const stand = () => ({
  pcs: { Wulfgrim: { hp: { current: 50, max: 53 } }, Tharon: { hp: { current: 36, max: 36 } } },
  companions: { Mereth: {} },
  initiative: { round: 1, order: [{ name: "Wulfgrim", init: 18 }, { name: "Orc 1", init: 15, enemy: true, health: 100 }, { name: "Tharon", init: 14 }, { name: "Mereth", init: 11 }, { name: "Warg", init: 8, enemy: true, health: 100 }] },
  battle: { title: "Open plek", grid: [
    "..........", "..T.......", "..#.......", "....w.....", "..........", ".........."],
    pos: { Wulfgrim: "B2", "Orc 1": "F2", Tharon: "A5", Mereth: "B5", Warg: "H4" }, size: { Warg: 2 } }
});
const at = (m, n) => m.tokens.find(x => x.name === n);
t("vakjes heen en terug, ook voorbij Z", () => { eq(B.parse("a1"), [0, 0]); eq(B.parse("AD24"), [29, 23]); eq(B.sq(29, 23), "AD24"); ok(!B.parse("11") && !B.parse("")); });
t("model: kanten, grootte, uitgeschakeld", () => {
  const s = stand(); s.initiative.order[1].health = 0; const m = B.model(s, { Wulfgrim: 30, Tharon: 35 });
  eq([at(m, "Wulfgrim").side, at(m, "Orc 1").side, at(m, "Mereth").side, at(m, "Warg").size, at(m, "Orc 1").out, at(m, "Tharon").speed], ["pc", "foe", "ally", 2, true, 35]);
  ok(B.active(s) && !B.active({ ...s, initiative: null }));
});
t("routes: moeilijk terrein dubbel, muur en vijand blokkeren, niet schuin langs een hoek", () => {
  const m = B.model(stand()), w = at(m, "Wulfgrim"), r = B.routes(m, w, 60);
  ok(!r["2,1"] && !r["2,2"] && !r["5,1"], "boom, muur, vijand"); eq(r["2,0"].c, 10, "om de boom heen");
  eq(r["4,3"].c - Math.min(r["3,3"].c, r["3,4"].c, r["4,4"].c, r["5,3"].c, r["3,2"].c, r["4,2"].c, r["5,4"].c), 10);
  ok(!B.canStop(m, w, 1, 4), "niet op een bondgenoot eindigen"); ok(B.canStop(m, w, 0, 0));
});
t("afstand tot een groot wezen, Opportunity Attack en dekking", () => {
  const s = stand(); s.battle.pos.Wulfgrim = "E2"; const m = B.model(s), w = at(m, "Wulfgrim");
  eq(B.dist(w, at(m, "Warg")), 3); eq(B.opportunity(m, w, [[4, 1], [3, 1]]), ["Orc 1"]); eq(B.opportunity(m, w, [[4, 1], [4, 0]]), []);
  eq(B.cover(m, { x: 0, y: 1, size: 1 }, { x: 5, y: 1, size: 1 }), "boom"); eq(B.cover(m, w, at(m, "Orc 1")), null);
});
t("zet als tekst en weer terug", () => {
  const mv = { name: "Wulfgrim", from: "B2", to: "E2", ft: 15, dash: true, oa: ["Orc 1", "Warg"] };
  const p = B.parseMoves("Ik hak. [kaart: " + B.moveTag(mv) + "]  [worp: Greataxe → Orc 1: 12]")[0];
  eq([p.name, p.from, p.to, p.ft, p.dash, p.disengage, p.oa], ["Wulfgrim", "B2", "E2", 15, true, false, ["Orc 1", "Warg"]]);
  eq(B.parseMoves("[kaart: Orc 1 A1>B2, 5 ft, Disengage]")[0].name, "Orc 1");
});
t("advance: zet van speler verwerkt, DM verzet vijand, spoor bijgehouden", () => {
  const r = B.advance(stand(), [{ text: "x [kaart: Wulfgrim B2>E2, 15 ft]" }], { battle: { pos: { "Orc 1": "F3" } } }, merge);
  eq(r.errors, []); eq([r.state.battle.pos.Wulfgrim, r.state.battle.pos["Orc 1"], r.state.battle.pos.Tharon], ["E2", "F3", "A5"]);
  eq(r.state.battle.from, { Wulfgrim: "B2", "Orc 1": "F2" });
});
t("advance: DM gaat voor, en het einde van het gevecht haalt de kaart weg", () => {
  const r = B.advance(stand(), [{ text: "[kaart: Wulfgrim B2>E2, 15 ft]" }], { battle: { pos: { Wulfgrim: "C1" } } }, merge); eq(r.state.battle.pos.Wulfgrim, "C1");
  ok(!B.advance(stand(), [], { initiative: null }, merge).state.battle);
});
t("controle: muur, dubbel vakje, onbekend teken, te ver, ontbrekende deelnemer", () => {
  const bad = B.advance(stand(), [], { battle: { pos: { "Orc 1": "C3", Mereth: "A5" } } }, merge);
  ok(bad.errors.some(e => /muur/.test(e)) && bad.errors.some(e => /hetzelfde vakje/.test(e)), bad.errors.join("; "));
  ok(B.check({ ...stand(), battle: { grid: ["..?", ".."], pos: {} } }).errors.length >= 2);
  const far = B.advance(stand(), [], { battle: { pos: { "Orc 1": "J6" } } }, merge); eq(far.errors, []); ok(B.advance(stand(), [], { battle: { pos: { Tharon: "J1" } } }, merge).warnings.some(w => /Tharon/.test(w)));
  const s = stand(); delete s.battle.pos.Tharon; ok(B.check(s).warnings.some(w => /Tharon staat in initiative/.test(w)));
});
t("afbeeldingen: elk bestand bestaat, ondergrond en decor gecontroleerd", () => {
  Object.keys(B.PROPS).forEach(n => ok(has(B.art("o-" + n)), n));
  [...Object.values(B.FLOORS), ...Object.values(B.ROOFS), "heg", "karrenpad", "water", "diepwater", "muur", "rotswand"].forEach(n => ok(has(B.art("g-" + n)), n));
  const s = stand(); s.battle.floor = "sneeuw"; s.battle.decor = { A1: "tent", C2: "dodeboom" }; eq(B.check(s).errors, []);
  const m = B.model(s), th = B.things(m); eq(B.ground(m, 2, 1), "sneeuw"); eq(th.filter(o => o.x === 2 && o.y === 1).map(o => o.name), ["dodeboom"]); ok(th.every(o => B.PROPS[o.name]), "onbekend voorwerp");
  s.battle.floor = "lava"; s.battle.decor = { Z99: "draak" }; eq(B.check(s).errors.length, 3);
});
t("draaien van decor", () => {
  eq([B.prop("brughout"), B.prop("hek:90"), B.prop("hek:45"), B.prop("draak"), B.prop("hek:90:1")], [{ name: "brughout", rot: 0 }, { name: "hek", rot: 90 }, null, null, null]);
  const s = stand(); s.battle.decor = { A1: "brughout:90" }; eq(B.check(s).errors, []); eq(B.things(B.model(s)).find(o => o.x === 0 && o.y === 0).rot, 90);
});
t("vijandportret op naam", () => {
  const f = n => (/v-(\w+)/.exec(B.foeArt(n)) || [, ""])[1];
  eq(["Orc 1", "Orc-boogschutter 2", "Orc-kapitein", "Uruk", "Goblin A", "Warg", "Warg-ruiter", "Wolf 3", "Trol", "Reuzenspin", "Struikrover"].map(f), ["ork", "orkboog", "orkhoofd", "orkzwaar", "goblin", "warg", "wargruiter", "wolf", "trol", "spin", "rover"]);
  ["Orc 1", "Skelet", "Grafgeest", "Oosterling", "Vleermuizen", "Gestalte"].forEach(n => ok(has(B.foeArt(n)), n));
  eq(["Bruine beer", "Pakpony", "Rijpaard", "Poortwachter 2", "Ruiter", "Jager", "Everzwijn", "Zwarte hond", "Heuvelman", "Dorpeling"].map(f), ["beer", "pony", "paard", "wachter", "ruiter", "jager", "zwijn", "hond", "heuvelman", "dorpeling"]);
  ["Beer", "Pony", "Paard", "Hert", "Heuvelman", "Huurling", "Wachter", "Dorpeling", "Reiziger", "Ruiter", "Jager", "Smid", "Raaf", "Zwijn", "Slang", "Hond"].forEach(n => ok(f(n) && has(B.foeArt(n)), n));
  eq(["De waard", "De oude koerier", "De boogmaker", "Koopman", "Soldaat 2", "Crebain (zwerm)"].map(f), ["waard", "bode", "dorpeling", "koopman", "soldaat", "raaf"]);
  eq(["Elf", "Elfenvrouw", "Dwerg", "Hobbit", "Hobbitvrouw", "Dorpsvrouw", "Kind", "Grijsaard", "Zwarte Ruiter", "Vliegbeest", "Balrog", "Grote adelaar"].map(f), ["elf", "elfin", "dwerg", "hobbit", "hobbitvrouw", "vrouw", "kind", "grijsaard", "schim", "vliegbeest", "vuurdemon", "adelaar"]);
  eq(["Wulfgrim", "Tharon", "Mereth", "Spinner", "Beorn"].map(f), ["", "", "", "", ""]);
});
t("tekstkaart voor de DM", () => { const a = B.ascii(stand(), { Wulfgrim: 30 }); ok(/ABCDEFGHIJ/.test(a) && /1 = Wulfgrim \[pc\] B2/.test(a) && /Orc 1 20 ft/.test(a), a); });
t("meten en spreukgebieden", () => {
  eq(B.feet([0, 0], [3, 1]), 15);
  const m = B.model(stand()), w = at(m, "Wulfgrim"), has = (l, x, y) => l.some(c => c[0] === x && c[1] === y);
  eq(B.areaCells(m, { shape: "circle", ft: 5, at: [4, 4] }).length, 5);
  eq(B.areaCells(m, { shape: "cube", ft: 15, at: [4, 3] }).length, 9);
  eq(B.areaCells(m, { shape: "cube", ft: 15, at: [0, 0] }).length, 4);
  const line = B.areaCells(m, { shape: "line", ft: 15, at: [8, 1] }, w); eq(line, [[2, 1], [3, 1], [4, 1]]);
  const cone = B.areaCells(m, { shape: "cone", ft: 15, at: [6, 1] }, w); ok(has(cone, 2, 1) && has(cone, 4, 0) && has(cone, 4, 2) && !has(cone, 1, 1) && !has(cone, 5, 1) && !has(cone, 2, 4), JSON.stringify(cone));
  const diag = B.areaCells(m, { shape: "line", ft: 15, at: [4, 4] }, w); eq(diag, [[2, 2], [3, 3], [4, 4]]);
  eq(B.areaCells(m, { shape: "cone", ft: 15, at: [1, 1] }, w), []);
  ok(/Cirkel, straal 20 ft op F2: raakt .*Orc 1/.test(B.areaTag(m, { shape: "circle", ft: 20, at: [5, 1] })));
  ok(/Lijn 30 ft vanaf B2 richting I2: raakt Orc 1/.test(B.areaTag(m, { shape: "line", ft: 30, at: [8, 1] }, w)));
});
t("herhaling zonder kaartelement doet niets", () => eq(B.replay(null, B.model(stand()), []), 0));
/* lopen en zicht staan los van elkaar */
const veld = rows => ({ pcs: { Wulfgrim: {} }, initiative: { round: 1, order: [{ name: "Wulfgrim" }, { name: "Orc 1", enemy: true, health: 100 }] }, battle: { title: "Erf", grid: rows, pos: { Wulfgrim: "A2", "Orc 1": "G2" } } });
t("lopen en zicht: lage muur, heg, struiken, muur en dak", () => {
  const k = ch => { const m = B.model(veld([".......", "..." + ch + "...", "......."])), w = at(m, "Wulfgrim"), r = B.routes(m, w, 100)["3,1"], c = B.coverInfo(m, w, at(m, "Orc 1")); return [r ? r.c : null, c ? c.level : 0]; };
  eq(k("."), [15, 0]); eq(k("L"), [20, 1]); eq(k("b"), [20, 1]); eq(k("x"), [null, 1]); eq(k("T"), [null, 2]); eq(k("W"), [null, 0]);
  ["#", "H", "D", "^", "=", "+"].forEach(c => eq(k(c), [null, 3]));
  eq(B.check(veld([".......", "H.L.D^=", "......+"])).errors.filter(e => /onbekende/.test(e)), []);
});
t("lage muur vlak voor de aanvaller geeft de ander geen dekking", () => {
  const near = B.model(veld([".......", ".L.....", "......."])), far = B.model(veld([".......", ".....L.", "......."]));
  eq(B.coverInfo(near, at(near, "Wulfgrim"), at(near, "Orc 1")), null); eq(B.coverInfo(far, at(far, "Wulfgrim"), at(far, "Orc 1")).level, 1);
  eq(B.coverInfo(near, at(near, "Orc 1"), at(near, "Wulfgrim")).level, 1);
});
t("legenda: alleen wat op de kaart staat", () => {
  eq(B.legend(B.model(veld([".......", "..#L...", "......."]))).map(k => [k.name, k.moveText, k.sightText]), [["muur", "niet", "geen zichtlijn"], ["lage muur", "moeilijk (dubbel)", "halve dekking"]]);
});
const zaal = () => veld(["...#...", "...D...", "...#..."]);
const loop = after => [{ text: "Ik trap de deur in. [kaart: " + B.moveTag({ name: "Wulfgrim", from: "A2", to: "E2", ft: 20, after }) + "]" }];
t("na de actie: de zet gaat pas door als de deur open is", () => {
  const m = B.model(zaal()), w = at(m, "Wulfgrim"); ok(!B.routes(m, w, 60)["4,1"] && B.routes(m, w, 60, true)["4,1"].c === 20);
  ok(B.parseMoves(loop(true)[0].text)[0].after && !B.parseMoves(loop(false)[0].text)[0].after);
  const dicht = B.advance(zaal(), loop(true), {}, merge); eq(dicht.state.battle.pos.Wulfgrim, "A2"); ok(dicht.warnings.some(x => /na de actie is niet uitgevoerd/.test(x)), dicht.warnings.join("; "));
  const open = B.advance(zaal(), loop(true), { battle: { grid: ["...#...", ".......", "...#..."] } }, merge); eq([open.state.battle.pos.Wulfgrim, open.state.battle.from], ["E2", { Wulfgrim: "A2" }]); eq(open.errors, []);
  eq(B.advance(zaal(), loop(true), { battle: { pos: { Wulfgrim: "C2" } } }, merge).state.battle.pos.Wulfgrim, "C2");
});
t("poort op een muurvak telt als dichte deur", () => { const s = veld(["...#...", "...#...", "...#..."]); s.battle.decor = { D2: "poort" }; const m = B.model(s); ok(B.door(m, 3, 1) && !B.door(m, 3, 0)); });
/* hoogte: alleen beeld, de vakken houden hun niveau */
const HOOG = ["0000000000", "0111100000", "0122100100", "0111110020", "0000110003", "0000000000"];
const hoog = () => { const s = stand(); s.battle.height = HOOG.slice(); return s; };
/* ligt het punt binnen de lussen (evenodd)? */
const binnen = (loops, px, py) => { let n = false; loops.forEach(l => { const p = B.walk(l, 2); p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if ((a[1] > py) !== (b[1] > py) && px < a[0] + (py - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) n = !n; }); }); return n; };
t("hoogte: controle op maat en tekens, en zonder veld verandert er niets", () => {
  eq(B.check(hoog()).errors, []);
  const fout = h => { const s = stand(); s.battle.height = h; return B.check(s).errors.join("; "); };
  ok(/even groot/.test(fout(HOOG.slice(1))) && /even groot/.test(fout(HOOG.map(r => r.slice(1)))) && /cijfers/.test(fout(HOOG.map(r => r.replace("3", "x")))) && /geen lijst/.test(fout("0000")));
  eq([B.model(stand()).height, B.contours(B.model(stand())), B.heightAreas(B.model(stand())), B.heightText(B.model(stand()), 0, 0)], [null, [], [], ""]);
  ok(!/Hoogte/.test(B.ascii(stand())));
});
t("hoogte: omtrekken per niveau, steeds dezelfde vorm, elk vakmidden aan zijn eigen kant", () => {
  const kaarten = [HOOG, ["0101010101", "1010101010", "0909090909", "0000990000", "3210000123", "9000000009"], ["1111111111", "1222222221", "1233333321", "1222222221", "1111111111", "5555500000"]];
  kaarten.forEach(rows => {
    const s = stand(); s.battle.height = rows; const m = B.model(s), c = B.contours(m);
    eq(c, B.contours(B.model(JSON.parse(JSON.stringify(s)))));
    c.forEach(({ level, loops }) => rows.forEach((r, y) => r.split("").forEach((v, x) => ok(binnen(loops, (x + .5) * B.S, (y + .5) * B.S) === (Number(v) >= level), "niveau " + level + " vak " + B.sq(x, y)))));
  });
  eq(B.contours(B.model(hoog())).map(c => c.level), [1, 2, 3]);
});
t("hoogte: een label per vlak, tekst en legenda, DM ziet de niveaus; lopen en dekking blijven gelijk", () => {
  const m = B.model(hoog()), areas = B.heightAreas(m);
  eq(areas.map(a => B.feetText(a.level)).sort(), ["+10 ft", "+10 ft", "+20 ft", "+20 ft", "+30 ft", "0 ft"]);
  ok(areas.every(a => m.height[a.y][a.x] === a.level), "label in het eigen vlak"); ok(areas.every(a => !B.occ(m, a.x, a.y) || a.cells.every(([x, y]) => B.occ(m, x, y))), "label niet onder een token");
  eq([B.heightText(m, 0, 0), B.heightText(m, 2, 2), B.heightText(m, 9, 4)], ["0 ft", "+20 ft", "+30 ft"]);
  const a = B.ascii(hoog()); ok(/Hoogte \(niveau per vak/.test(a) && a.includes("  3 0122100100") && /Wulfgrim \[pc\] B2, hoogte \+10 ft/.test(a), a);
  const vlak = B.model(stand()); eq(Object.keys(B.routes(m, at(m, "Wulfgrim"), 60)).sort(), Object.keys(B.routes(vlak, at(vlak, "Wulfgrim"), 60)).sort()); eq(B.cover(m, at(m, "Wulfgrim"), at(m, "Warg")), B.cover(vlak, at(vlak, "Wulfgrim"), at(vlak, "Warg")));
});
t("te paard: 2x2 en 60 ft; na afstijgen een eigen token met paardenportret", () => {
  const s = stand(); s.pcs.Tharon.conditions = ["te paard"]; s.battle.pos.Tharon = "F4"; s.battle.size.Tharon = 2; s.battle.speed = { Tharon: 60 };
  const m = B.model(s, { Tharon: 30 }), r = at(m, "Tharon"); eq([r.size, r.speed, B.check(s).errors], [2, 60, []]);
  const af = B.advance(s, [], { battle: { size: { Tharon: null, "Paard van Tharon": 2 }, speed: { Tharon: null }, pos: { Tharon: "E4", "Paard van Tharon": "F4" } } }, merge);
  eq(af.errors, []); const n = B.model(af.state, { Tharon: 30 }); eq([at(n, "Tharon").size, at(n, "Tharon").speed, at(n, "Paard van Tharon").size], [1, 30, 2]);
  ["Paard van Tharon", "Paard van Orc 1", "Het paard van de Elf"].forEach(x => ok(/v-paard\./.test(B.foeArt(x)), x));
});
/* latere aanvullingen: ijs, diepe sneeuw, riet, spinrag, kantelen, kloof, zand en weergang */
t("nieuw terrein: lopen en zicht", () => {
  const k = ch => { const m = B.model(veld([".......", "..." + ch + "...", "......."])), w = at(m, "Wulfgrim"), r = B.routes(m, w, 100)["3,1"], c = B.coverInfo(m, w, at(m, "Orc 1")); return [r ? r.c : null, c ? c.level : 0]; };
  eq(["i", "n", "z"].map(k), [[20, 0], [20, 0], [20, 0]]); eq(k("r"), [20, 1]); eq(k("K"), [20, 2]); eq(k("v"), [null, 0]); eq([k("a"), k("m")], [[15, 0], [15, 0]]);
  eq(B.check(veld([".......", "inrzKam", "v......"])).errors.filter(e => /onbekende/.test(e)), []);
  eq(B.legend(B.model(veld([".......", "..iv...", "......."]))).map(x => [x.name, x.moveText]), [["kloof", "niet"], ["glad ijs", "moeilijk (dubbel)"]]);
  ok(/moeilijk/.test(B.ascii(veld([".......", "..i....", "......."]))) && /w b L i n r z K = moeilijk/.test(B.ascii(veld([".......", "......."]))));
});
t("nieuw terrein: ondergrond, standaardvoorwerp en draaien van kantelen", () => {
  const s = veld([".......", ".invma.", ".rz....", "...K...", "...K...", ".KK...."]), m = B.model(s);
  eq([1, 2, 3, 4, 5].map(x => B.ground(m, x, 1)), ["ijs", "diepsneeuw", "kloof", "weergang", "zand"]);
  ["ijs", "diepsneeuw", "kloof", "weergang", "zand", "moeras"].forEach(n => ok(has(B.art("g-" + n)), n));
  const th = B.things(m), op = (x, y) => th.find(o => o.x === x && o.y === y);
  eq([op(1, 2).name, op(2, 2).name, op(3, 3).name, op(3, 3).rot, op(1, 5).rot, B.ground(m, 3, 3)], ["riet", "spinnenweb", "kantelen", 90, 0, "weergang"]);
});
t("nieuwe ondergronden en decorstukken bestaan en worden gecontroleerd", () => {
  ["berghal", "as", "donkerwoud", "sneeuwkeien", "ruine"].forEach(f => { const s = stand(); s.battle.floor = f; eq(B.check(s).errors, []); ok(has(B.art("g-" + B.FLOORS[f])), f); });
  const nieuw = "ijsschots wak sneeuwrots waterval dam stapstenen veerpont boot woudreus touwbrug kantelen muurtoren pijler ijzerendeur seinvuur vlammen".split(" ");
  nieuw.forEach(n => ok(B.PROPS[n] && has(B.art("o-" + n)), n));
  const s = stand(); s.battle.decor = Object.fromEntries(nieuw.map((n, i) => [B.sq(i % 10, i < 10 ? 4 : 5), n])); eq(B.check(s).errors, []);
});
t("ijzeren deur op een muurvak telt als dichte deur", () => { const s = veld(["...#...", "...#...", "...#..."]); s.battle.decor = { D2: "ijzerendeur:90" }; const m = B.model(s); ok(B.door(m, 3, 1) && !B.door(m, 3, 0)); });
t("figuren van latere aanvulling: op naam, met bestand, zonder bestaande namen te kapen", () => {
  const f = n => (/v-(\w+)/.exec(B.foeArt(n)) || [, ""])[1];
  const paren = [["Beorning-krijger 1", "beorning"], ["Beorning-vrouw", "beorningvrouw"], ["Woudman 2", "woudman"], ["Woodman-jager", "woudman"], ["Woudvrouw", "woudvrouw"], ["Stadssoldaat 3", "stadssoldaat"], ["Stadswacht", "stadssoldaat"], ["Stadsschutter", "stadsschutter"], ["Veerman", "schipper"], ["Schipper 2", "schipper"], ["Elfenwachter 2", "elfwacht"], ["Dwergkrijger", "dwergkrijger"], ["Dwergvrouw", "dwergvrouw"], ["Half-ork", "halfork"], ["Half-orc wachter", "halfork"], ["Ork-verkenner", "orkverkenner"], ["Orc met fakkel", "orkfakkel"], ["Sluipmoordenaar", "moordenaar"], ["Vluchteling", "vluchteling"], ["Dunlending-krijger", "heuvelkrijger"]];
  paren.forEach(([n, v]) => { eq(f(n), v); ok(has(B.foeArt(n)), n); });
  eq(["Beorn", "Dunlending", "Heuvelman", "Dwerg", "Elf", "Wachter", "Soldaat", "Orc 1", "Orc-boogschutter", "Warg-ruiter"].map(f), ["", "heuvelman", "heuvelman", "dwerg", "elf", "wachter", "soldaat", "ork", "orkboog", "wargruiter"]);
});
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
