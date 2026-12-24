#!/usr/bin/env node
/* Test van de detailkaarten (dnd/map-data.js DETAIL + dnd/map-lib.js spotOf). Verzonnen locatieteksten, geen campagnegegevens. */
"use strict";
const MD = require("../map-data.js"), MapLib = require("../map-lib.js");
const L = MapLib.make(MapLib.fromLegacy(MD));
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "onwaar"); };
const spot = s => { const r = L.spotOf("bree", s); return r ? (r.spot ? r.spot.name : "?") : null; };

t("elke detailkaart hangt via parent aan Midden-aarde en opent vanaf een bestaande plaats", () => {
  ok(L.mapIds.length === 16, L.mapIds.join());
  L.mapIds.slice(1).forEach(k => { const m = L.maps[k]; ok(L.chain(k)[0] === "middenaarde", "keten " + k); ok(L.byId[m.at], "plaats " + m.at); ok(L.pos(L.byId[m.at], m.parent), k + ": " + m.at + " staat niet op " + m.parent); });
});
t("knoppen boven de kaart", () => {
  ok(L.navFor("bree").join() === "middenaarde,breeland,bree", L.navFor("bree").join());
  ok(L.navFor("trollshaws").join() === "middenaarde,trollshaws,rivendell", L.navFor("trollshaws").join());
  ok(L.navFor("middenaarde").indexOf("rivendell") < 0 && L.navFor("middenaarde").length === 11);
  ok(L.navFor("caras").join() === "middenaarde,lorien,caras"); ok(L.openFrom("middenaarde", "lorien").join() === "lorien");
  ok(L.openFrom("middenaarde", "bree").join() === "breeland,bree"); ok(L.openFrom("breeland", "bree").join() === "bree"); ok(L.openFrom("bree", "bree").length === 0);
});
t("alle extra pins vallen binnen hun kaart", () => L.PLACES.forEach(p => Object.keys(p.also || {}).forEach(k => { const m = L.maps[k], a = p.also[k]; ok(m && a[0] > 0 && a[0] < m.w && a[1] > 0 && a[1] < m.h, p.id + " op " + k); })));
t("kaarten pas zichtbaar na een bezoek", () => {
  const open = (seen, locs) => L.mapIds.filter(k => L.unlocked(k, seen, locs));
  ok(open({}, []).join() === "middenaarde", open({}, []).join());
  ok(open({ bree: 1, rivendell: 1, drie_elzen: 1 }, []).sort().join() === "bree,breeland,middenaarde,rivendell,trollshaws", open({ bree: 1, rivendell: 1, drie_elzen: 1 }, []).join());
  ok(open({ rivendell: 1 }, []).indexOf("misty") < 0, "een buurkaart gaat niet mee open");
  ok(open({ caras_galadhon: 1 }, []).sort().join() === "caras,lorien,middenaarde");
  ok(open({}, ["Bree, de markt"]).sort().join() === "bree,breeland,middenaarde", "PC ter plaatse opent de kaart");
  L.mapIds.slice(1).forEach(k => L.maps[k].unlock.forEach(id => ok(L.byId[id], k + ": onbekende plaats " + id)));
});
t("Rivendell wijst elke PC daar aan", () => { ok(L.spotOf("rivendell", "Rivendell, de stallen").spot); ok(L.spotOf("rivendell", "Bree, de stal") === null); });
t("Bree staat op Midden-aarde en op Breeland", () => { const b = L.byId.bree; ok(L.pos(b, "middenaarde") && L.pos(b, "breeland")); ok(!L.pos(b, "bree")); });
t("locaties in het dorp", () => {
  const cases = { "Bree, de stal achter The Prancing Pony": "The Prancing Pony", "Bree, de kamer in The Prancing Pony": "The Prancing Pony", "Het Groene Oog, Bree-land": "Groene Oog", "Bree, de Boomgaardboerderij (eikenbosje)": "Boomgaardboerderij", "Bree, zuidkant (bij Ferny's huis)": "Zuidpoort", "Bree, op het pad naar de Greenway": "Zuidpoort", "Bree, de markt": "Markt" };
  Object.entries(cases).forEach(([k, v]) => ok(spot(k) === v, k + " -> " + spot(k)));
});
t("onbekende plek in Bree en plekken buiten Bree", () => { ok(spot("Bree, de smidse van Borgrim") === "?"); ok(spot("Rivendell, de stallen") === null); ok(spot("De Great East Road, voor de rotsengte") === null); ok(spot("") === null); });
t("alle plekken vallen binnen de kaart", () => L.maps.bree.spots.forEach(s => ok(s.x > 0 && s.x < 1280 && s.y > 0 && s.y < 1280, s.name)));

console.log(fail ? "FOUT: " + fail + " mislukt, " + pass + " geslaagd" : "OK: " + pass + " tests geslaagd");
process.exit(fail ? 1 : 0);
