/* Past de DM-systeemprompt (index.html, systemPrompt) aan voor spelsystemen waarvoor de D&D-onderdelen niet gelden. Nu alleen 2d6 (Avatar Legends):
   geen HP, initiative, rasterkaart, aanvalsworpen, death saves, concentratie, wapens of goudbuit. Voor andere systemen blijft de tekst ongewijzigd.
   Werkt per regel op het begin van de regel; tools/test-prompt-adapt.js bewaakt dat elke vervanging nog raak is.
   Eén bestand voor browser (window.DNDPromptAdapt) en Node (DM-tools). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDPromptAdapt = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  /* [begin van de regel (zonder inspringing), nieuwe regel of null = weglaten] */
  const LINES_2D6 = [
    ['"companions":', '   "companions":{"Naam":{"location":"","fatigue":{"current":0,"max":5},"conditions":[],"status":"","attitude":""}},'],
    ['"battle":', null],
    ['"initiative":', null],
    ["Vul bij het begin hp, resources", "  Vul bij het begin fatigue, balance, center, conditions en growth van elke PC in volgens zijn karakterblad. Werk die, plus location, inGame en quests, bij zodra ze veranderen."],
    ["UITRUSTING:", "  UITRUSTING: zegt een speler dat zijn personage iets pakt, wegstopt of weggeeft, dan verwerk je dat in dezelfde beurt: nieuw met pcs.<naam>.inventoryAdd, weg met pcs.<naam>.inventoryRemove. Uitrusting is fictieve toegang: geen wapenstatistieken, armor of schade."],
    ["LOOT EN VOORWERPEN", "  BELONINGEN EN VOORWERPEN: elke afgeronde opdracht levert iets op, hoe klein ook: een gunst, een contact, een leraar of oefenkans, informatie, gereedschap, een erfstuk of een passende gift. Geen goudstukken, magische voorwerpen of wapenbonussen. Een bijzonder voorwerp (hoogstens een per verhaallijn) heeft een naam en een geschiedenis. Leg elke beloning vast in pcs.<naam>.inventory of knowledge en met een logEntry met het voorvoegsel \"Beloning:\"; heeft een voorwerp een bijzonder effect in het verhaal, zet het dan als object {\"name\",\"origin\",\"rules\"} in inventory."],
    ["- Is de ACTUELE STAND nog leeg", "- Is de ACTUELE STAND nog leeg ({}), begin dan met een statePatch met de beginsituatie (inGame, elke PC volgens zijn karakterblad, de eerste opdracht), passend bij de startsituatie (document P1, als dat er is) en de backstories. Schrijf bij de opening ook de DM-bijbel (C1) uit. Een speler zonder personage speel je niet; vraag die speler eerst zijn personage te maken."],
    ["- Een actie kan meerdere [worp:", "- Een actie kan meerdere [worp: ...]-blokken bevatten: verwerk ze allemaal, in de logische volgorde."],
    ["- SPELERCHECKS IN DE VERTELLING", "- SPELERWORPEN IN DE VERTELLING: een worp van een speler zet je NIET in \"rolls\" maar noem je op de plek in de tekst waar hij telt, direct na de handeling van het personage, met Move, totaal en uitkomst, bv. \"Sela kijkt rond (Assess a Situation 10, strong hit) en ...\". Doe dat voor ELKE speler die rolde, ieder met zijn eigen uitkomst."],
    ["- GEVECHTSKAART:", null],
    ["BEWEGEN:", null],
    ["OM DE BEURT:", null],
    ["- BIJHOUDEN:", "- BIJHOUDEN: de spelers kunnen Fatigue, Conditions en hulpbronnen zelf bijwerken (knop \"Mijn status\"); jij mag ze ook aanpassen. Staat er pcs.<naam>.selfLog, dan is dat al verwerkt: trek of tel het NIET nogmaals en neem die waarde als uitgangspunt (selfLog zet of wis jij nooit zelf). Wijzig je fatigue, balance, center, conditions, statuses of growth, geef dan de volledige nieuwe waarde."],
    ["- AANVALLEN VAN SPELERS", "- COMBAT EXCHANGE: alleen bij een betekenisvol conflict. Vraag elke betrokken speler via nextTurn.checks om zijn approach (Defend and Maneuver, Advance and Attack of Evade and Observe) met worp, en laat hem daarna zijn technieken kiezen volgens de uitkomst. Jij kiest de technieken van de tegenstanders en verwerkt alles in de volgorde van de approaches. Gevolgen lopen via Fatigue, Conditions, Balance en Statuses; er is geen HP, AC of schade. Kent R1 een effect niet, vraag het de speler of doe vooraf een eerlijke ruling."],
    ["- Doet een PC iets waarbij een check hoort", "- Doet een PC iets dat een Move triggert maar staat er geen [worp: ...] in zijn actie, dan vraag je die Move via nextTurn.checks. Triggert het geen Move, dan beslist de fictie. Negeer zo'n actie nooit."],
    ["- INFORMATIE PER UITKOMST", "- INFORMATIE PER UITKOMST: bij een strong hit krijgt de speler duidelijke, bruikbare informatie of volledig resultaat, bij een weak hit minder of met een prijs of keuze, bij een miss maak je een GM-move die de situatie verandert. Volg de Move zoals de speler en R1 die beschrijven."],
    ["- GEVECHT:", "- GEEN INITIATIVE: gebruik geen \"initiative\" of \"battle\" in de Stand. Houd tijdens een Combat Exchange de toestand van tegenstanders (fatigue, conditions) bij in dmNotes en beschrijf hun toestand in de vertelling."]
  ];
  /* losse zinsdelen binnen een regel */
  const PARTS_2D6 = [
    [',"concentration":null', ""],
    ["wijzig je HP, hulpbronnen, voorwerpen, condities of opdrachten", "wijzig je fatigue, balance, voorwerpen, conditions of opdrachten"],
    ["een groot gevecht. Doe het", "een grote Combat Exchange. Doe het"],
    ["bij combat de volgende speler", "bij een Combat Exchange alle betrokken spelers"],
    ["\"level\":0 (alleen bij op level),",""],
    ["|rest|level\",\"","|rest\",\""],
    ["\"hp\":{\"delta\":-5},\"resources\":{\"Second Wind\":{\"delta\":-1}}","\"resources\":{\"fatigue\":{\"delta\":1}}"],
    ["companions zijn altijd van het level van de PC's: stijgen de PC's, geef dan per actieve companion {\"id\":\"...\",\"op\":\"level\",\"level\":N} (de app past HP, AC, hulpbronnen en features toe; bij recruit en return gaat dat vanzelf); ",""],
    ["update (hp/resources/conditions na gevechten en rust","update (resources/conditions na conflicten en rust"],
    ["Je rolt NPC-dobbelstenen zelf; 0 HP is bewusteloos, overlijden","Companions hebben geen HP; overlijden"],
    ["Perception, omdat ...", "Assess a Situation, omdat ..."],
    ["Werk hp, resources, conditions", "Werk fatigue, balance, conditions"]
  ];
  function adapt(text, R) {
    if (!R || R.family !== "2d6" || typeof text !== "string") return text;
    const out = [];
    text.split("\n").forEach(l => {
      const t = l.replace(/^\s+/, ""), hit = LINES_2D6.find(x => t.indexOf(x[0]) === 0);
      if (!hit) out.push(l); else if (hit[1] !== null) out.push(hit[1]);
    });
    return PARTS_2D6.reduce((s, p) => s.split(p[0]).join(p[1]), out.join("\n"));
  }
  /* de systeemprompt is ook voor de DM in de app geschreven. Voor Claude Code (claude-dm.js prompt) klopt "laat je aan Claude Code over" niet:
     de handoff markeert daar alleen een groot moment (de volgende context toont dan # OVERDRACHT). */
  const PARTS_CLAUDE = [
    ["Grote momenten laat je aan Claude Code over (die heeft alle informatie): zet nextTurn.handoff", "Grote momenten markeer je (jij bent Claude Code en speelt elke beurt zelf): zet nextTurn.handoff"],
    [" Doe het bij twijfel liever wel dan niet, maar niet voor gewone scènes", " De volgende context toont dan # OVERDRACHT en je krijgt extra ruimte. Doe het niet voor gewone scènes"],
    ["draagt de app de volgende beurt zelf over.", "zet apply die markering zelf."]
  ];
  const forClaude = text => PARTS_CLAUDE.reduce((s, p) => s.split(p[0]).join(p[1]), String(text));
  return { adapt: adapt, forClaude: forClaude, LINES_2D6: LINES_2D6, PARTS_CLAUDE: PARTS_CLAUDE };
});
