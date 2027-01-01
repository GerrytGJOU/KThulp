#!/usr/bin/env node
/* Test van de missiekaart (dnd/missie.js) en de weg via claude-dm.js (apply en state-patch). Alles verzonnen: een eigen setting
   met eigen kaart, geen campagnegegevens; Firebase is de testdubbel van test-turn.js. Gebruik: node dnd/tools/test-missie.js */
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), { spawnSync } = require("child_process");
const M = require("../missie.js"), MapLib = require("../map-lib.js"), Undo = require("../undo.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const eq = assert.deepStrictEqual, ok = assert;
const clone = o => JSON.parse(JSON.stringify(o));

const lib = MapLib.make({ start: "eilanden", maps: { eilanden: { name: "Eilanden", file: "assets/x.png", w: 1000, h: 500 }, haven: { name: "Haven", file: "assets/y.png", w: 400, h: 400, parent: "eilanden" } },
  places: [{ id: "noordhaven", name: "Noordhaven", map: "eilanden", x: 100, y: 50, alias: ["noordhaven"], also: { haven: [200, 200] } }, { id: "zoutburcht", name: "Zoutburcht", map: "eilanden", x: 900, y: 400, alias: ["zoutburcht"] }] });

const base = () => ({ inGame: { date: "3 Oogstmaand 412" }, missie: { open: true, titel: "De Vloot",
  plekken: { nh: { naam: "Noordhaven", stand: "betwist", nr: 1, plaats: "noordhaven", weten: ["De havenmeester twijfelt."], geeft: "schepen", vraagt: "graan", dreiging: "kapers", gezicht: "Oda, havenmeester" },
    zb: { naam: "Zoutburcht", stand: "onbekend", nr: 2 }, rif: { naam: "Het Rif", stand: "verloren", nr: 3, map: "eilanden", x: 500, y: 250 } },
  middelen: { loods: { naam: "Loods Bren", soort: "bondgenoot", herkomst: "uit Noordhaven", voorwaarde: "zijn broer vrij", plek: "nh" }, zout: { naam: "Zout", soort: "middel", aantal: 12 } } } });

/* ---------- lezen ---------- */
t("dicht tot de DM opent", () => { ok(!M.isOpen({})); ok(!M.isOpen({ missie: { plekken: {} } })); ok(!M.isOpen({ missie: { open: "ja" } })); ok(M.isOpen(base())); });
t("plekken op nummer, met vaste stand", () => {
  const s = base(); s.missie.plekken.raar = { naam: "Raar", stand: "kwijt" };
  eq(M.places(s).map(p => [p.key, p.stand]), [["nh", "betwist"], ["zb", "onbekend"], ["rif", "verloren"], ["raar", "onbekend"]]);
  eq(M.counts(base()), { ons: 0, betwist: 1, onbekend: 1, verloren: 1 });
});
t("positie: kaartplaats, naam, eigen x/y, detailkaart, onbekend", () => {
  const [nh, zb, rif] = M.places(base());
  eq(M.position(nh, lib, "eilanden"), { x: 100, y: 50 }); eq(M.position(nh, lib, "haven"), { x: 200, y: 200 });
  eq(M.placeId(zb, lib), "zoutburcht"); eq(M.position(zb, lib, "eilanden"), { x: 900, y: 400 });
  eq(M.position(rif, lib, "eilanden"), { x: 500, y: 250 }); eq(M.position(rif, lib, "haven"), null);
  eq(M.position({ naam: "Nergens" }, lib, "eilanden"), null); eq(M.position(nh, null, "eilanden"), null);
});

/* ---------- verloop ---------- */
t("verandering van stand en middelen komt in het verloop", () => {
  const a = base(), b = base();
  b.missie.plekken.nh.stand = "ons"; b.missie.plekken.nieuw = { naam: "Westkaap", stand: "betwist" }; b.missie.plekken.nog = { naam: "Oostkaap", stand: "onbekend" };
  b.missie.middelen.loods.verloren = "gevangen"; b.missie.middelen.touw = { naam: "Touw" };
  eq(M.stamp(a, b, 7, "4 Oogstmaand 412"), ["Noordhaven: van betwist naar aan onze kant", "Westkaap: betwist", "Oostkaap staat nu op de kaart", "Verloren: Loods Bren", "Gewonnen: Touw"]);
  const l = M.timeline(b); eq(l.length, 5); eq([l[0].r, l[0].datum, l[0].key], [7, "4 Oogstmaand 412", "r00007_05"]);
  eq(Object.keys(b.missie.log)[0], "r00007_01");
  const c = clone(b); delete c.missie.middelen.loods.verloren;
  eq(M.stamp(b, c, 7), ["Weer terug: Loods Bren"]); ok(c.missie.log.r00007_06 && !b.missie.log.r00007_06, "nummert door en laat de vorige Stand met rust");
});
t("niets veranderd: geen regels; vóór het openen geen geschiedenis", () => {
  const a = base(), b = base(); eq(M.stamp(a, b, 3), []); ok(!b.missie.log);
  const dicht = base(); dicht.missie.open = false; const open = base(); open.missie.plekken.nh.stand = "ons";
  eq(M.stamp(dicht, open, 3), []); eq(M.stamp({}, base(), 3), []); eq(M.stamp(a, {}, 3), []);
});
t("eigen regel krijgt ronde en datum; het verloop blijft kort", () => {
  const a = base(), b = base(); b.missie.log = { brug: { tekst: "De brug is hersteld" } };
  M.stamp(a, b, 9, "d"); eq(M.timeline(b)[0], { key: "brug", r: 9, datum: "d", tekst: "De brug is hersteld" });
  let s = base(); for (let r = 1; r <= 60; r++) { const n = clone(s); n.missie.plekken.nh.stand = r % 2 ? "ons" : "betwist"; M.stamp(s, n, r); s = n; }
  eq(M.timeline(s).length, 40); eq(M.timeline(s)[0].r, 60); eq(M.timeline(s)[39].r, 21);
});
t("Terug haalt ook het verloop terug", () => {
  const prev = base(), next = base(); next.missie.plekken.nh.stand = "ons"; M.stamp(prev, next, 4);
  eq(Undo.merge(prev, next, clone(next)).state, prev);
});

/* ---------- controle ---------- */
const chk = missie => { const patch = M.normalize({ missie: missie }); const merged = base(); const deep = (x, y) => { if (y === null || typeof y !== "object" || Array.isArray(y)) return y; const o = x && typeof x === "object" ? Object.assign({}, x) : {}; Object.keys(y).forEach(k => { if (y[k] === null) delete o[k]; else o[k] = deep(o[k], y[k]); }); return o; }; merged.missie = deep(merged.missie, patch.missie); return M.check(patch, merged, lib); };
t("geldige patch: geen fouten; 'aan onze kant' wordt 'ons'", () => {
  const p = { missie: { plekken: { nh: { stand: "Aan onze kant" } } } }; M.normalize(p); eq(p.missie.plekken.nh.stand, "ons");
  eq(chk({ plekken: { nh: { stand: "ons" }, zb: null }, middelen: { zout: { aantal: 8 } } }), { errors: [], warnings: [] });
  eq(M.check({ pcs: {} }, {}, lib), { errors: [], warnings: [] });
});
t("fouten: onbekend veld, slechte stand, naam weg, lijst, verkeerde soort", () => {
  const e = m => chk(m).errors.join("\n");
  ok(/onbekend veld missie\.geheim/.test(e({ geheim: "x" }))); ok(/onbekend veld missie\.plekken\.nh\.plan/.test(e({ plekken: { nh: { plan: "x" } } })));
  ok(/stand 'misschien'/.test(e({ plekken: { nh: { stand: "misschien" } } }))); ok(/naam ontbreekt/.test(e({ plekken: { x: { stand: "ons" } } })));
  ok(/geen lijst/.test(e({ plekken: [{ naam: "a" }] }))); ok(/soort moet/.test(e({ middelen: { zout: { soort: "goud" } } })));
  ok(/weten moet/.test(e({ plekken: { nh: { weten: { a: 1 } } } }))); ok(/geeft moet tekst/.test(e({ plekken: { nh: { geeft: 3 } } })));
});
t("waarschuwingen: geen plek op de kaart, onbekende kaartplaats, niet open", () => {
  ok(/geen plek op de kaart/.test(chk({ plekken: { x: { naam: "Nergens" } } }).warnings.join()));
  ok(/bestaat niet/.test(chk({ plekken: { x: { naam: "Nergens", plaats: "atlantis" } } }).warnings.join()));
  ok(/nog niet open/.test(chk({ open: false }).warnings.join()));
});

/* ---------- tekenen ---------- */
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const panel = (s, o) => M.panelHtml(s, Object.assign({ esc: esc, avatar: n => "<av " + esc(n) + ">" }, o));
t("paneel: plek met alles, gezicht, wat we hebben en verloop", () => {
  const s = base(), h = panel(s, { tab: "plek", sel: "nh", here: "nh" });
  ["De Vloot", "Wat we weten", "havenmeester twijfelt", "Geeft", "Vraagt", "Bekende dreiging", "<av Oda>", "Oda, havenmeester", "jullie zijn hier", "Loods Bren", "Alle plekken", "Het Rif"].forEach(x => ok(h.indexOf(x) >= 0, "mist " + x));
  const w = panel(s, { tab: "hebben" }); ["Bondgenoten (1)", "Middelen (1)", "Herkomst:", "Voorwaarde:", "Zout × 12"].forEach(x => ok(w.indexOf(x) >= 0, "mist " + x));
  s.missie.middelen.zout.verloren = "gezonken"; ok(/Verloren \(1\)[\s\S]*Verloren: gezonken/.test(panel(s, { tab: "hebben" })));
  ok(/Nog niets veranderd/.test(panel(s, { tab: "verloop" }))); ok(/Nog niets bekend/.test(panel(s, { sel: "zb" })));
});
t("vier standen: vier verschillende vormen", () => {
  const v = ["onbekend", "betwist", "ons", "verloren"].map(x => M.shape(x).replace(/class="mvorm s-\w+"/, ""));
  eq(new Set(v).size, 4); eq(new Set(v.map(x => (x.match(/<(?:path|circle) class="v"[^>]*>/) || [""])[0])).size, 4);
});
t("tekst van de DM wordt nooit als HTML gebruikt", () => {
  const s = { missie: { open: true, titel: "<zz>", plekken: { "\"><zz>": { naam: "<zz>", stand: "\"><zz>", weten: "<zz>", geeft: "<zz>", gezicht: "<zz>" } }, middelen: { a: { naam: "<zz>", herkomst: "<zz>", voorwaarde: "<zz>", verloren: "<zz>", aantal: "<zz>" } }, log: { a: { r: 1, datum: "<zz>", tekst: "<zz>" } } } };
  ["plek", "hebben", "verloop"].forEach(tab => { const h = panel(s, { tab: tab, sel: "\"><zz>" }); ok(h.indexOf("&lt;zz&gt;") >= 0 && h.indexOf("<zz") < 0, tab + ": " + h); });
  panel({ missie: { open: true, plekken: [null, 3], middelen: "x", log: 5 } }, {});
});

/* ---------- via claude-dm.js ---------- */
const seed = missie => ({ dnd: { config: {}, characters: { aria: { name: "Aria", player: "Anna", level: 3, abilities: {}, hpMax: 12 } },
  campaignIndex: { T1: { title: "Testverhaal", round: 1, party: { Anna: "aria" } } },
  campaigns: { T1: { turn: { round: 1, status: "claude", awaiting: null }, state: JSON.stringify(Object.assign({ inGame: { date: "3 Oogstmaand 412" }, pcs: { Aria: { player: "Anna", hp: { current: 12, max: 12 } } } }, missie ? { missie: missie } : {})),
    world: { lastRound: 1 }, canon: { a1: { title: "A1", text: "testcanon" } }, pending: { u1: { round: 1, name: "Anna", text: "Ik kijk rond.", t: 1 } }, stands: { "00001": { round: 1, json: "{}" } } } } } });
function run(cmd, data, body, args) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dnd-missie-")), db = path.join(dir, "db.json"), file = path.join(dir, "in.json");
  fs.writeFileSync(db, JSON.stringify(data)); fs.writeFileSync(file, JSON.stringify(body));
  try {
    const r = spawnSync(process.execPath, ["-r", path.join(__dirname, "test-turn.js"), path.join(__dirname, "claude-dm.js"), cmd, "T1", file].concat(args || []), { encoding: "utf8", env: Object.assign({}, process.env, { DND_FAKEDB: db, DND_SNAPDIR: dir }) });
    const camp = JSON.parse(fs.readFileSync(db, "utf8")).dnd.campaigns.T1;
    return { code: r.status, out: (r.stdout || "") + (r.stderr || ""), camp: camp, state: JSON.parse(camp.state) };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const turn = missie => ({ narration: "Buiten begint het te regenen.", statePatch: missie === undefined ? {} : { missie: missie }, nextTurn: { awaiting: ["Anna"], prompt: "Wat doet Aria?" } });
t("apply: missie openen via statePatch, daarna verandering in het verloop", () => {
  const first = run("apply", seed(), turn(base().missie));
  eq(first.code, 0, first.out); ok(first.state.missie.open && !first.state.missie.log, "bij het openen nog geen verloop");
  const r = run("apply", seed(base().missie), turn({ plekken: { nh: { stand: "aan onze kant" } } }));
  eq(r.code, 0, r.out); eq(r.state.missie.plekken.nh.stand, "ons"); eq(r.state.missie.plekken.nh.geeft, "schepen");
  eq(M.timeline(r.state).map(x => [x.r, x.datum, x.tekst]), [[2, "3 Oogstmaand 412", "Noordhaven: van betwist naar aan onze kant"]]);
  ok(/missiekaart: Noordhaven/.test(r.out), r.out);
  eq(JSON.parse(r.camp.stands["00002"].json).missie, r.state.missie); ok(!JSON.parse(r.camp.stands["00002"].undo.prevState).missie.log);
});
t("apply: ongeldige missie schrijft niets; zonder missie verandert er niets aan", () => {
  const r = run("apply", seed(base().missie), turn({ plekken: { nh: { stand: "misschien" } } }));
  ok(r.code !== 0 && /missiekaart ongeldig/.test(r.out), r.out); eq(r.camp.turn.round, 1); eq(r.state.missie, base().missie);
  const z = run("apply", seed(), turn()); eq(z.code, 0, z.out); ok(!("missie" in z.state));
  const b = run("apply", seed(base().missie), turn()); eq(b.code, 0, b.out); eq(b.state.missie, base().missie);
});
t("state-patch: zelfde controle en verloop, beurt blijft staan", () => {
  const r = run("state-patch", seed(base().missie), { missie: { middelen: { loods: { verloren: true } } } });
  eq(r.code, 0, r.out); eq(r.camp.turn, { round: 1, status: "claude", awaiting: null }); eq(M.timeline(r.state).map(x => [x.r, x.tekst]), [[1, "Verloren: Loods Bren"]]);
  eq(JSON.parse(r.camp.stands["00001"].json).missie, r.state.missie);
  const bad = run("state-patch", seed(base().missie), { missie: { plekken: { nh: { plan: "x" } } } }); ok(bad.code !== 0 && /onbekend veld/.test(bad.out), bad.out); eq(bad.state.missie, base().missie);
});

console.log(pass + " geslaagd, " + fail + " mislukt");
process.exit(fail ? 1 : 0);
