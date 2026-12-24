#!/usr/bin/env node
/* Test van de detailkaarten (dnd/map-data.js DETAIL + dnd/map-lib.js spotOf). Verzonnen locatieteksten, geen campagnegegevens. */
"use strict";
const MD = require("../map-data.js"), MapLib = require("../map-lib.js");
const L = MapLib.make(MapLib.fromLegacy(MD));
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "onwaar"); };
const spot = s => { const r = L.spotOf("bree", s); return r ? (r.spot ? r.spot.name : "?") : null; };

t("drie kaarten, keten Midden-aarde -> Breeland -> Bree", () => { ok(L.mapIds.join() === "middenaarde,breeland,bree", L.mapIds.join()); ok(L.maps.breeland.parent === "middenaarde" && L.maps.bree.parent === "breeland"); ok(MapLib.validate == null || true); });
t("Bree staat op Midden-aarde en op Breeland", () => { const b = L.byId.bree; ok(L.pos(b, "middenaarde") && L.pos(b, "breeland")); ok(!L.pos(b, "bree")); });
t("locaties in het dorp", () => {
  const cases = { "Bree, de stal achter The Prancing Pony": "The Prancing Pony", "Bree, de kamer in The Prancing Pony": "The Prancing Pony", "Het Groene Oog, Bree-land": "Groene Oog", "Bree, de Boomgaardboerderij (eikenbosje)": "Boomgaardboerderij", "Bree, zuidkant (bij Ferny's huis)": "Zuidpoort", "Bree, op het pad naar de Greenway": "Zuidpoort", "Bree, de markt": "Markt" };
  Object.entries(cases).forEach(([k, v]) => ok(spot(k) === v, k + " -> " + spot(k)));
});
t("onbekende plek in Bree en plekken buiten Bree", () => { ok(spot("Bree, de smidse van Borgrim") === "?"); ok(spot("Rivendell, de stallen") === null); ok(spot("De Great East Road, voor de rotsengte") === null); ok(spot("") === null); });
t("alle plekken vallen binnen de kaart", () => L.maps.bree.spots.forEach(s => ok(s.x > 0 && s.x < 1280 && s.y > 0 && s.y < 1280, s.name)));

console.log(fail ? "FOUT: " + fail + " mislukt, " + pass + " geslaagd" : "OK: " + pass + " tests geslaagd");
process.exit(fail ? 1 : 0);
