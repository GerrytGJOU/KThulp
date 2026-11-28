# Prompt voor ChatGPT: tweede ronde kaartafbeeldingen

Plak alles onder de streep in het gesprek waarin de eerste vier bladen zijn gemaakt (dan blijft de stijl gelijk).
Zet de bladen in `dnd/_prive/kaartbladen/` met de bestandsnamen uit de prompt.

---

Maak nog vier bladen voor dezelfde gevechtskaart, in precies dezelfde stijl als de vorige vier. Eén blad per keer; wacht na elk blad op mijn "volgende".

REGELS VOOR ALLE BLADEN
- Vierkant blad in een raster van precies 4 x 4 gelijke cellen, in de volgorde van de lijst (rij voor rij, van links naar rechts).
- Eén onderwerp per cel, gecentreerd, met ruime marge. Geen tekst, rasterlijnen, kaders of watermerken.
- Blad 5, 6 en 7: STRIKT recht van boven (plattegrond, geen schuine kijkhoek), egale felmagenta achtergrond (#FF00FF), geen slagschaduw, zelf geen magenta of roze gebruiken.
- Eigen ontwerpen, geen gelijkenis met films of games.

BLAD 5 (interieur.png):
1 houten bed, 2 houten stoel, 3 lange bank, 4 volle boekenkast,
5 stenen open haard met vuur, 6 toonbank van een herberg, 7 kleed, 8 kandelaar op standaard,
9 aambeeld, 10 wapenrek, 11 stapel zakken, 12 hooibaal,
13 drinkbak, 14 ronde tafel met kaart erop, 15 bijenkorf van stro, 16 houten wenteltrap

BLAD 6 (bouwwerken.png): deze stukken moeten naast elkaar kunnen aansluiten; laat ze daarom tot aan de linker- en rechterrand van de cel doorlopen waar dat bij het voorwerp past (cel 1 t/m 8).
1 stenen brugdek, 2 houten brugdek, 3 ingestort brugdek, 4 houten palissade,
5 dichte doornhaag, 6 lage stapelmuur, 7 houten hek, 8 rechte stenen trap,
9 gesloten dubbele poort, 10 open houten deur, 11 houten vlot, 12 roeiboot,
13 houten steiger, 14 wegwijzer, 15 staande rechtopstaande zuil (van boven: rond), 16 stenen beeld

BLAD 7 (grot-en-wildernis.png):
1 groep stalagmieten, 2 donkere grotopening, 3 rotsrand van een afgrond, 4 grote kei,
5 staande steen, 6 kring van kleine stenen, 7 oude grafsteen, 8 hoop botten,
9 groot spinnenweb, 10 groot nest van takken, 11 hulststruik met bessen, 12 elzenboom,
13 grote oude eik, 14 sneeuwbedekte den, 15 sneeuwhoop, 16 bron met helder water

BLAD 8 (figuren.png): portretten voor ronde speelstukken, zoals blad 4: hoofd en schouders, driekwart, gezicht in het midden en binnen een denkbeeldige cirkel, egale donkerbruine achtergrond, geen ring.
1 bruine beer, 2 rijpaard, 3 pakpony, 4 hert,
5 ruige heuvelman met speer, 6 huurling in versleten maliën, 7 poortwachter met helm, 8 dorpeling,
9 reiziger met kap, 10 ruiter met helm en paardenstaartpluim, 11 jager met boog, 12 smid,
13 grote raaf, 14 everzwijn, 15 slang, 16 zwarte hond

---

Later toegevoegd in hetzelfde gesprek: `interieur.png`, `bouwwerken.png`, `grot-en-wildernis.png`, `figuren.png` en de
correctiebladen `correctie-1.png` en `correctie-2.png`. Wat in welke cel staat: `NAMES` in `slice-battle-sheets.py`.
Les: vraag voor voorwerpen expliciet "orthografisch, de camera hangt loodrecht erboven, alleen bovenkanten" en beschrijf
per voorwerp wat je van bovenaf ziet; anders tekent het model veel voorwerpen van voren.
