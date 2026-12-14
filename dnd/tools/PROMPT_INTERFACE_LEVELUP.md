# Prompt: de speelinterface bijwerken na een level-up of nieuwe vaardigheid

Gebruik dit als een personage een level stijgt, een nieuwe feat, subclass of manoeuvre kiest, of een voorwerp krijgt met een eigen regel
(zoals Blackhewer). Plak alles onder de streep in een nieuw Claude Code-gesprek in deze map. Zet op de eerste regel wie er veranderd is, bv.:
"Wulfgrim is level 5 geworden." of "Tharon heeft de feat Crossbow Expert." of "Jehan heeft Blackhewer gekregen."

## Wat gaat al vanzelf (hoeft niet opnieuw)

Bij een level-up via het karakterblad (`dnd/levelup.js`, tot level 12):
- HP, Hit Dice, ability scores, feats, Weapon Mastery-keuzes, Alert (Initiative mee met de Proficiency Bonus).
- Barbarian: Rage-gebruik en Rage-schade (ook de "(Rage: …)"-variant van je aanvallen), Fast Movement (+10 ft op 5).
- Ranger: voorbereide spreuken en slots, Roving (+10 ft op 6); Dreadful Strike wordt vanzelf 2d8 op 11.
- Monk: Martial Arts-dobbel (d8 op 5, d10 op 11) op Unarmed Strike en monk-wapens, Unarmored Movement, Unarmored Defense,
  Stunning Strike verschijnt op 5, Flurry of Blows wordt 3 slagen op 10.
- Fighter / Battle Master: nieuwe manoeuvres kiezen op 7 en 10 (die verschijnen vanzelf in de worp-balk en in "Wat kan ik doen?"),
  superiority dice en d10 op 10, Second Wind-gebruik.
- Spreuken met "(vanaf level N)" op het blad verschijnen pas vanaf dat level.

Alles wat een nieuwe soort handeling is (een nieuwe knop, een herworp, een andere schadesoort, een beperking per beurt), moet je
wél laten bouwen. Dat doet deze prompt.

## Wat er de komende levels nog aan komt (checklist, bijwerken als het gebouwd is)

| Personage | Level | Nieuw | Interface nodig? |
|---|---|---|---|
| Wulfgrim (Barbarian, Wild Heart) | 5 | Extra Attack, Fast Movement | nee (➕ Nog een worp; snelheid gaat vanzelf) |
| | 6 | Aspect of the Wilds (Owl/Panther/Salmon) | alleen tekst in "Wat kan ik doen?" |
| | 7 | Feral Instinct (voordeel op Initiative), Instinctive Pounce | ja: voordeel bij Initiative, Pounce bij Rage |
| | 9 | Brutal Strike (voordeel van Reckless opgeven voor +1d10 en een effect) | ja: vinkje in de worp-balk |
| | 10 | Nature Speaker | nee |
| | 11 | Relentless Rage | alleen tekst |
| | — | Blackhewer: één herworp van de schade per lange rust | ja: vinkje (nog niet gebouwd) |
| Tharon (Ranger, Gloom Stalker) | 5 | Extra Attack, level 2-spreuken, Pass without Trace | nee |
| | 7 | Iron Mind (Wisdom saves) | alleen blad |
| | 9 | Expertise | alleen blad |
| | 10 | Tireless | alleen tekst |
| | 11 | Stalker's Flurry (na een misser een extra aanval of effect) | ja |
| Bauldog (Monk, Mercy) | 5 | Extra Attack, Stunning Strike, d8 | nee (al gebouwd) |
| | 6 | Empowered Strikes (force), Physician's Touch (Hand of Harm maakt Poisoned) | ja: keuze force-schade; Poisoned in het label |
| | 7 | Evasion | alleen tekst |
| | 11 | Flurry of Healing and Harm (Hand of Harm zonder FP bij Flurry) | ja: kostenlabel aanpassen |
| Jehan (Fighter, Battle Master) | 5 | Extra Attack, Tactical Shift | nee |
| | 7 | Know Your Enemy, 2 manoeuvres | nee (gaat vanzelf), Know Your Enemy alleen tekst |
| | 9 | Indomitable (save opnieuw met +level), Tactical Master (Mastery wisselen) | ja: knop bij saves, keuze bij Mastery |

---

Werk de speelinterface van de D&D-app (`dnd/`) bij voor de verandering hierboven. Alles in het Nederlands; regels volgens het Player's
Handbook 2024 (bij twijfel: zeg het, verzin niets).

Voorbereiding
1. `git pull`. Lees `CLAUDE.md` (afspraken), `dnd/tools/CLAUDE_DM.md` (kopjes Monk, Battle Master, Ranger/Barbarian) en dit bestand.
2. Haal het blad op: `MSYS_NO_PATHCONV=1 firebase database:get "/dnd/characters/<sleutel>" --project kthulp-certamen --instance kthulp-certamen-default-rtdb`
   (sleutels: wulfgrim, tharon, bauldog_aelthiri_vauldiel, chevalier_jehan_de_saint_pol). De Stand staat als JSON-string in
   `/dnd/campaigns/-P6QzdDuMRRFxhHi2-Oc/state` (pcs.<volle naam>: resources, concentration, inventory, equipped). Alleen lezen.

A. Klopt het blad?
3. Controleer tegen de 2024-regels: HP, AC, Initiative, saves, skills (en dubbele bronnen), aantal masteries/spreuken/manoeuvres,
   en dat de tekst van nieuwe features de 2024-versie is. Kijk ook of `attacks[].notes` de Mastery als "Mastery <naam>" noemt
   (anders ziet de app hem niet).
4. Fouten herstellen: eerst een back-up naar `dnd/_prive/backups/<naam>-<datum>-voor-<wat>.json`, dan `firebase database:update` met
   PADSLEUTELS (`"attacks/0/notes"`, `"skills/medicine"`), nooit een genest object (dat wist siblings). Daarna teruglezen.
   De Stand nooit tijdens een lopende DM-beurt wijzigen; liever de DM laten doen.

B. Kan de speler alles in de interface?
5. Loop elke nieuwe vaardigheid langs met de vraag: hoe gebruikt de speler dit in een beurt? Bouw wat nu alleen via tekst kan.
   Waar het zit:
   - Worp-balk (`dnd/index.html`): `rollRowHtml`/`dmgRowHtml` (HTML), `updateRoll` (labels, schade, wat zichtbaar is),
     `wireRoll` (bediening), `rxadd` in `wireRollExtra` (wat bij ➕ Nog een worp blijft staan).
     Bestaande bouwstenen om te hergebruiken: `addOpts` (extra schade-vinkje met eigen dobbelvak, één keer per beurt),
     `brutOpts` (Reckless/Savage), `fighterOpts` + `LevelUp.MANEUVERS` (keuzelijst met extra dobbel bij aanval of check),
     `monkInfo` (Monk). Eén keer per beurt bepaal je uit `rollExtras`.
     Nieuwe worp-variabelen ook toevoegen aan: `saveDraft`/`loadDraft`, `monkReset`, en de testcontext in `dnd/tools/test-send.js`.
   - "Wat kan ik doen?": `monkActions`, `fighterActions`, `rangerActions`, `barbActions`, `featActions` in `index.html`
     (items `{section, name, sub, text, say, key, monk, man, covers}`; `say:null` = passief, geen Kies-knop; `covers` verbergt de
     losse feature met die naam). Weergave in `dnd/hulp.js` (`actionPlan`).
   - Level-up: `FEATS`/`SUBFEATS`/`plan`/`apply` in `dnd/levelup.js` (keuzes, en wat vanzelf mee moet: snelheid, dobbels, schade).
   - Rust: `shortRest`/`longRest` in `dnd/tracker.js` (welke hulpbronnen na een korte rust terugkomen).
   - Personagemaker: `ccCalc`/`ccFeaturesText` in `index.html` (voor nieuwe personages met dezelfde keuze).
6. Vertel de DM wat nieuwe labels betekenen: de regel AANVALLEN VAN SPELERS in de systeemprompt (`index.html`, zoek "MONK:" of
   "BATTLE MASTER:") en een kopje in `dnd/tools/CLAUDE_DM.md`. Gebruik de nieuwe hulpbron ook in de Stand-uitleg als die erbij komt.

C. Controleren en opleveren
7. Na elke scriptwijziging: `node --check` op `hulp.js`, `levelup.js`, `tracker.js` en het inline-script van `index.html`
   (uitpakken naar de scratchpad). Draai alle `node dnd/tools/test-*.js` (`test-turn` faalde al vóór 2026-12-13) en voeg een test
   toe voor wat je bouwt. Hoog de `?v=` van elk gewijzigd script op in `dnd/index.html`.
8. Bekijk het in de browser (preview "kthulp", `/dnd/`): inloggen kan niet namens een speler, dus test zo: zet het blad en de Stand
   in een tijdelijk bestand `dnd/_test.json`, en in de pagina `myChar=()=>({k:'x',...blad}); getState=()=>({pcs:{[naam]:stand}});
   combatInfo=()=>null; renderGame=()=>draw();` met een eigen `draw()` die `rollRowHtml()+rollExtraHtml()` in een div zet en
   `wireRoll()` aanroept. Klik de nieuwe opties door, lees `rollDraft` en de labels, en open `openActions()` (met een verborgen
   `#act` voor de Kies-knoppen). Verwijder `dnd/_test.json` daarna.
9. Werk de checklist bovenaan dit bestand bij. Commit direct op main (met de Co-Authored-By-regel) en push.
10. Meld kort in het Nederlands: wat er nu kan (met een voorbeeld van een worp), wat er op het blad is veranderd, en welke keuzes
    de speler of DM nog moet maken.
