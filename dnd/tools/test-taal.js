#!/usr/bin/env node
/* Test van de lokale taalcontrole (dnd/taal.js). Verzonnen zinnen, geen campagnegegevens. */
"use strict";
const T = require("../taal.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "onwaar"); };
const has = (text, re) => { const r = T.check(text); ok(r.some(x => re.test(x)), "verwacht " + re + " in " + JSON.stringify(r)); };
const none = text => { const r = T.check(text); ok(r.length === 0, "verwacht niets, kreeg " + JSON.stringify(r)); };

t("schone tekst geeft niets", () => {
  none("De avond is stil. Marle zet een kan neer en zegt: \"Dat kost drie koperstukken, of 3,5 als je de kaas wilt.\" Hij wacht op een antwoord…\n\n{{Marle}} \"Nou, ja, dat is het dan,\" zegt hij zacht.");
  none("J.R.R. schreef er niets over. Hij zei “goed” en liep weg — zonder om te kijken.");
  none("“Ja ja,” zegt ze, “ik kom al.” Ze zucht en pakt haar tas, dat is alles.");
});
t("mechanisch: dubbele spatie, spatie voor leesteken, ontbrekende spaties, dubbel woord", () => {
  has("Hij loopt  weg.", /dubbele spatie/); has("Hij loopt weg .", /spatie vóór leesteken/); has("Hij zegt,dat het klopt.", /spatie ontbreekt na leesteken/);
  has("Hij loopt weg.Zij blijft.", /spatie ontbreekt na punt/); has("Hij ging naar de de deur.", /woord dubbel/);
});
t("aanhalingstekens", () => {
  has("Hij zegt: \"Kom mee.", /zonder tegenhanger/); has("Hij zegt: “Kom mee. Dan gaan we", /kloppen niet/);
});
t("Engelse woorden in de vertelling", () => { has("Ze pakt the zwaard en loopt weg.", /Engels woord “the”/); none("In The Prancing Pony is het druk."); });
t("bekende vertaalfouten", () => {
  has("Dat maakt zin.", /makes sense/); has("Hij nam een diepe ademhaling.", /took a breath/); has("Ze wachtte voor de deur.", /wachten op/);
  has("Hij zocht voor zijn tas.", /zoeken naar/); has("Ze is bang van de hond.", /bang voor/); has("De meeste van de mannen blijven.", /de meeste/);
  has("Het ding is dat we weg moeten.", /het punt is/);
});
t("goede varianten worden niet gemeld", () => { none("Ze wacht op hem. Hij zoekt naar zijn tas. Hij haalt diep adem. Ze is bang voor de hond."); });
t("sprekermarkering telt niet mee", () => { none("{{Rúna}} \"Kom,\" zegt ze.\n\n{{-}} \"Ja.\""); });

t("'wacht' als zelfstandig naamwoord wordt niet gemeld", () => { none("Jehans wacht voor de laatste dag is bijna om. De wacht voor de poort wisselt. Een lange wacht voor het huis."); has("Haleth wacht voor de deur.", /wachten op/); has("Hij wacht voor het huis.", /wachten op/); });
console.log(fail ? "MISLUKT: " + fail + " van " + (pass + fail) : "OK: " + pass + " tests geslaagd");
process.exit(fail ? 1 : 0);
