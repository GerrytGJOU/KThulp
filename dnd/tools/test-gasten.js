#!/usr/bin/env node
/* Test van de logica van spelers en gasten (dnd/gasten.js): wie speelt mee, awaiting opschonen, DM-tekst en schrijfpaden.
   Zonder browser of Firebase. Gebruik: node dnd/tools/test-gasten.js */
"use strict";
const G = require("../gasten.js");
let pass = 0, fail = 0;
function t(n, f) { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } }
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || "") + " verwacht " + JSON.stringify(b) + " kreeg " + JSON.stringify(a)); };
const names = ["Gerben", "Maurits", "Jean-Paul"];

t("zonder record speelt iedereen mee", () => { eq(G.activeNames(names, null, 5), names); eq(G.activeNames(names, {}, 5), names); });
t("off: speelt niet mee, ook niet later", () => { const p = { Maurits: { off: true } }; eq(G.activeNames(names, p, 5), ["Gerben", "Jean-Paul"]); eq(G.activeNames(names, p, 99), ["Gerben", "Jean-Paul"]); });
t("until: laatste ronde telt nog mee, daarna niet", () => { const p = { "Jean-Paul": { guest: true, until: 8 } }; eq(G.isActive(p, "Jean-Paul", 8), true); eq(G.isActive(p, "Jean-Paul", 9), false); eq(G.leavesAfter(p, "Jean-Paul", 8), true); eq(G.leavesAfter(p, "Jean-Paul", 7), false); });
t("filterAwaiting: haalt afwezigen weg en valt terug op de meespelers", () => {
  const p = { Maurits: { off: true } };
  eq(G.filterAwaiting(["Gerben", "Maurits"], names, p, 5), ["Gerben"]);
  eq(G.filterAwaiting(["Maurits"], names, p, 5), ["Gerben", "Jean-Paul"], "alleen afwezigen gevraagd");
});
t("gast toevoegen met aantal beurten", () => {
  const up = G.addGuestPaths("dnd/campaignIndex/c1", "Jean-Paul", "jp", 12, 3);
  eq(up["dnd/campaignIndex/c1/party/Jean-Paul"], "jp"); eq(up["dnd/campaignIndex/c1/presence/Jean-Paul"].until, 15); eq(up["dnd/campaignIndex/c1/presence/Jean-Paul"].guest, true);
  eq(G.addGuestPaths("b", "X", "", 4, 0)["b/presence/X"].until, null, "geen limiet");
});
t("uitzetten en weer aanzetten bewaart de gast-vlag", () => {
  const ex = { guest: true, until: 9 };
  eq(G.setOffPaths("b", "X", true, ex)["b/presence/X"], { guest: true, until: 9, off: true });
  eq(G.setOffPaths("b", "X", false, { guest: true, until: 9, off: true })["b/presence/X"], { guest: true });
  eq(G.setOffPaths("b", "M", false, { off: true })["b/presence/M"], null, "vaste speler weer gewoon: record weg");
});
t("beurten bijstellen", () => { eq(G.setBeurtenPaths("b", "X", 10, 2, { guest: true, off: true })["b/presence/X"], { guest: true, until: 12 }); eq(G.setBeurtenPaths("b", "X", 10, 0, { guest: true, until: 12 })["b/presence/X"], { guest: true }); });
t("verwijderen wist party en presence", () => { const up = G.removePaths("b", "X"); eq(up["b/party/X"], null); eq(up["b/presence/X"], null); });
t("DM-tekst", () => {
  eq(G.dmNote({}, "Gerben", 5, true), "");
  if (!/SPEELT NU NIET MEE/.test(G.dmNote({ M: { off: true } }, "M", 5, true))) throw new Error("off");
  if (!/GASTSPELER/.test(G.dmNote({ J: { guest: true } }, "J", 5, true))) throw new Error("gast");
  if (!/NIEUW aan tafel/.test(G.dmNote({ J: { guest: true, since: 5 } }, "J", 5, true))) throw new Error("nieuw");
  if (/NIEUW aan tafel/.test(G.dmNote({ J: { guest: true, since: 5 } }, "J", 6, true))) throw new Error("niet meer nieuw");
  if (!/verlaat het verhaal/.test(G.dmNote({ J: { guest: true, until: 5 } }, "J", 5, true))) throw new Error("vertrek");
});
t("labels", () => { eq(G.label({}, "G", 3), "Vaste speler"); eq(G.label({ J: { guest: true, until: 8 } }, "J", 6), "Gast, nog 3 beurten (t/m ronde 8)"); eq(G.label({ J: { guest: true, until: 8 } }, "J", 8), "Gast, speelt nu de laatste beurt"); eq(G.label({ J: { guest: true, until: 8 } }, "J", 9), "Gast, klaar (t/m ronde 8)"); });
console.log(pass + " geslaagd, " + fail + " mislukt"); process.exit(fail ? 1 : 0);
