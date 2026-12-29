#!/usr/bin/env node
/* Test van het apart opslaan en laden van beelden (dnd/beelden.js). Gebruik: node dnd/tools/test-beelden.js */
"use strict";
const assert = require("assert"), B = require("../beelden.js");
let pass = 0, fail = 0;
const t = async (n, f) => { try { await f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const eq = (a, b) => assert.deepStrictEqual(a, b);
const PIC = "data:image/jpeg;base64,AAAA", PIC2 = "data:image/jpeg;base64,BBBB";
const rec = v => ({ name: "Mara", imgRef: "dnd/img/npcs/mara|" + (v || 1) });
const mem = () => { const m = new Map(); return { m, get: async k => m.get(k), set: async (k, v) => { m.set(k, v); } }; };
function maak(db, store) {
  const log = [], ready = [];
  const b = B.create({ store: store === undefined ? mem() : store, klaar: (leeg, d) => ready.push([leeg, d]), get: async p => { log.push(p); if (db[p] instanceof Error) throw db[p]; return db[p] || null; } });
  return { b, log, ready };
}
const rust = () => new Promise(r => setTimeout(r, 10));

(async () => {
  await t("oud record: het beeld zelf, niets opgehaald", async () => {
    const x = maak({}); eq(x.b.src({ img: PIC }), PIC); eq(await x.b.load({ img: PIC }), PIC); eq(x.log, []);
    eq([B.heeft({ img: PIC }), B.heeft(rec()), B.heeft({ name: "x" }), B.heeft(null), x.b.src({ name: "x" })], [true, true, false, false, ""]);
  });
  await t("apart beeld: leeg vlak van de juiste maat; pas opgehaald als het in beeld komt, en maar een keer", async () => {
    const x = maak({ "dnd/img/npcs/mara": PIC });
    const eerst = x.b.src(rec()); assert(eerst.startsWith("data:image/svg+xml,") && /360/.test(eerst), eerst); eq(x.b.src(rec()), eerst);
    await rust(); eq(x.log, []); eq([x.b.wacht(eerst), x.b.wacht(PIC)], [true, false]);
    await Promise.all([x.b.toon(eerst), x.b.toon(eerst)]); eq(x.b.src(rec()), PIC); eq(x.log, ["dnd/img/npcs/mara"]); eq(x.ready, [[eerst, PIC], [eerst, PIC]]);
    await x.b.toon(eerst); eq(x.log.length, 1); eq(x.ready.length, 3); /* een vlak dat later nog op het scherm komt, wordt ook gevuld */
    assert(/640/.test(B.vlak("dnd/img/locations/bree|1")));
    assert(B.vlak("dnd/img/npcs/a|1") !== B.vlak("dnd/img/npcs/b|1"), "vlakken niet uniek");
  });
  await t("op het apparaat bewaard: een volgende keer geen download; een nieuwe versie wel", async () => {
    const store = mem(), a = maak({ "dnd/img/npcs/mara": PIC }, store); eq(await a.b.load(rec()), PIC); await rust();
    const b = maak({ "dnd/img/npcs/mara": PIC2 }, store); eq(await b.b.load(rec()), PIC); eq(b.log, []);
    eq(await b.b.load(rec(2)), PIC2); eq(b.log, ["dnd/img/npcs/mara"]);
  });
  await t("zonder bewaarplaats of met een kapotte: het werkt nog steeds", async () => {
    eq(await maak({ "dnd/img/npcs/mara": PIC }, null).b.load(rec()), PIC);
    eq(await maak({ "dnd/img/npcs/mara": PIC }, { get: async () => { throw new Error("vol"); }, set: async () => { throw new Error("vol"); } }).b.load(rec()), PIC);
  });
  await t("fout bij ophalen: later opnieuw; ontbrekend of vreemd beeld: niet blijven proberen", async () => {
    const db = { "dnd/img/npcs/mara": new Error("geen verbinding") }, x = maak(db), warn = console.warn; console.warn = () => {};
    try { eq(await x.b.load(rec()), ""); } finally { console.warn = warn; }
    db["dnd/img/npcs/mara"] = PIC; eq(await x.b.load(rec()), PIC);
    const y = maak({ "dnd/img/npcs/mara": 'data:image/jpeg;base64,AA" onerror="alert(1)' }); eq(await y.b.load(rec()), ""); const v = y.b.src(rec()); assert(v.startsWith("data:image/svg")); eq(await y.b.toon(v), ""); eq([y.log.length, y.ready.length], [1, 0]);
  });
  await t("alleen paden onder de beeldtakken worden gelezen", async () => {
    eq([B.heeft({ imgRef: "dnd/characters/x|1" }), B.heeft({ imgRef: "dnd/img/npcs/a/b|1" }), B.heeft({ imgRef: "dnd/campaigns/-Abc_1/img/locations/bree|9" })], [false, false, true]);
  });
  await t("schrijven: oud zoals nu; nieuw in een eigen tak; wissen alleen het eigen beeld", async () => {
    eq(B.imgPad("dnd/npcs", "mara"), "dnd/img/npcs/mara"); eq(B.imgPad("dnd/campaigns/C1/locations", "bree"), "dnd/campaigns/C1/img/locations/bree");
    eq(B.schrijf("dnd/npcs", "mara", PIC, { name: "Mara" }, false, 5), { "dnd/npcs/mara/img": PIC });
    eq(B.schrijf("dnd/npcs", "mara", PIC, rec(), false, 5), { "dnd/npcs/mara/img": PIC, "dnd/npcs/mara/imgRef": null, "dnd/img/npcs/mara": null });
    eq(B.schrijf("dnd/npcs", "mara", PIC, {}, true, 5), { "dnd/img/npcs/mara": PIC, "dnd/npcs/mara/imgRef": "dnd/img/npcs/mara|5", "dnd/npcs/mara/img": null });
    eq(B.schrijf("dnd/npcs", "mara", null, { img: PIC }, false, 5), { "dnd/npcs/mara/img": null });
    eq(B.schrijf("dnd/npcs", "kopie", null, rec(), true, 5), { "dnd/npcs/kopie/img": null, "dnd/npcs/kopie/imgRef": null });
    eq(B.wis("dnd/npcs", "mara", rec()), { "dnd/npcs/mara": null, "dnd/img/npcs/mara": null });
    eq([B.wis("dnd/npcs", "kopie", rec()), B.wis("dnd/npcs", "mara", { img: PIC })], [{ "dnd/npcs/kopie": null }, { "dnd/npcs/mara": null }]);
  });
  await t("nieuw verhaal: de kopie krijgt eigen beelden", async () => {
    const up = await B.kopie({ mara: rec(), oud: { img: PIC2 }, kwijt: { imgRef: "dnd/img/npcs/kwijt|1" } }, "dnd/campaigns/C2/npcs", async p => p === "dnd/img/npcs/mara" ? PIC : null, 7);
    eq(up, { "dnd/campaigns/C2/img/npcs/mara": PIC, "dnd/campaigns/C2/npcs": { mara: { name: "Mara", imgRef: "dnd/campaigns/C2/img/npcs/mara|7" }, oud: { img: PIC2 }, kwijt: { imgRef: "dnd/img/npcs/kwijt|1" } } });
  });
  await t("verhuizen: kopiëren, opruimen en terug zonder dat er een teken verandert", async () => {
    const { verhuis } = require("./verhuis-beelden.js");
    const tree = { npcs: { mara: { name: "Mara", img: PIC }, leeg: { name: "Leeg" } }, locations: { bree: { name: "Bree", img: PIC2 } }, campaigns: { C1: { npcs: { mara: { name: "Mara", img: PIC } } } } };
    const kloon = x => x === undefined ? null : JSON.parse(JSON.stringify(x));
    const writes = [];
    const db = { get: p => kloon(p.split("/").reduce((o, k) => (o || {})[k], tree)), keys: p => Object.keys(db.get(p) || {}),
      update: up => { writes.push(Object.keys(up).length); for (const [p, v] of Object.entries(up)) { const d = p.split("/"), k = d.pop(), o = d.reduce((x, s) => x[s] || (x[s] = {}), tree); if (v === null) delete o[k]; else o[k] = v; } } };
    const begin = kloon(tree), bewaard = [], run = stap => verhuis(db, stap, 9, () => {}, x => bewaard.push(x));
    eq(run(""), { ok: true }); eq([writes.length, bewaard.length], [0, 0]);
    eq(run("kopieer"), { ok: true });
    eq(tree.npcs.mara, { name: "Mara", img: PIC, imgRef: "dnd/img/npcs/mara|9" }); eq(tree.img.npcs.mara, PIC); eq(tree.campaigns.C1.img.npcs.mara, PIC); eq(tree.img.locations.bree, PIC2);
    const n = writes.length; run("kopieer"); eq(writes.length, n);
    tree.npcs.mara.img = PIC2; /* een oude app vervangt het beeld na het kopiëren */
    eq(run("opruimen"), { ok: true });
    eq(tree.npcs.mara, { name: "Mara", imgRef: "dnd/img/npcs/mara|9" }); eq(tree.img.npcs.mara, PIC2); eq(tree.config.beelden, true); eq(tree.npcs.leeg, { name: "Leeg" });
    eq(run("terug"), { ok: true }); tree.npcs.mara.img = PIC;
    eq([tree.npcs, tree.locations, tree.campaigns.C1.npcs, tree.config], [begin.npcs, begin.locations, begin.campaigns.C1.npcs, {}]); eq(bewaard.length, 4);
  });
  console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
})();
