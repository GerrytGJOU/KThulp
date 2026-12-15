# Battle Mode — Volledig visiondocument

## Kern-idee

Twee teams strijden in realtime om woordkennis. Elk correct antwoord levert **Actiepunten (AP)** op (voorheen "Battle Energy/BE"; hernoemd op 2026-10-05 omdat leerlingen de afkorting verwarrend vonden — samen met HP vormt AP nu een duidelijk paar. Alleen de zichtbare tekst is hernoemd: code-identifiers zoals `BM_BE_MAX`, `teamBE`, `bmClampBE()` en de Firebase-velden blijven ongewijzigd). AP besteed je aan acties: aanvallen, verdedigen of helen. Het team waarvan de **Army Health** als eerste op nul staat, verliest. De docent is host en ziet beide legers op het projectiescherm.

---

## Identiteitssysteem

Leerlingen loggen in met een **klascode** (van de docent) en een **zelf gekozen leerlingcode**. Geen Google- of Apple-account nodig.

- Pad in Firebase RTDB: `/identities/{klascode}/{leerlingcode}`
- Velden: `name`, `coins`, `xp`, `avatar`, `color`, `classHistory`, `achievements`
- Lokaal opgeslagen in `localStorage` onder sleutel `certamen_battle_identity`

**Weergavenaam is optioneel** (`SCREENS.battleIdentity`, `bmIdentDoLogin()`). Een leerling hoeft geen vrije tekst in te typen — leeg gelaten genereert `bmAutoName()` een badge uit een willekeurige vechtklasse + volgnummer (bv. "Priester 86", uit dezelfde `BM_CLASSES`-lijst als de klassekeuze in het gevecht). Dit voorkomt dat leerlingen gedwongen worden een herkenbare of ongepaste naam te kiezen, terwijl de naam nog steeds vrij aan te passen blijft via "Mijn profiel" (`bmRenameSelf()`). Zie de benchmark-toetsing (`benchmark-toetsing/00-checklist-per-modus.md`, checklistpunt 3) voor de aanleiding.

### Cross-device sync (ook buiten Battle Mode)

**Principe: opgebouwde progressie (xp, en later coins/andere resources) hoort
online opgeslagen te worden, zodat elk toestel met dezelfde identiteit
hetzelfde laat zien.** Puur lokale (`localStorage`-only) opslag is alleen
acceptabel voor spelers zonder gekoppelde identiteit — zodra er een klascode +
leerlingcode is, is Firebase de bron van waarheid.

Dit is doorgevoerd voor **xp**, ook voor het algemene profiel (`P` in
`core.js`) dat oorspronkelijk puur lokaal was en dus tussen toestellen kon
verschillen:

- `certamen/core.js`: `profileIdentity()` / `profileIsLinked()` hergebruiken
  dezelfde identiteit als Battle Mode (`bmIdentLoad()`) — geen los systeem.
  `addXP(n, skipSync)` roept `syncXpDelta(n)` aan, die de xp-winst zowel lokaal
  (`P.xp`) als in `/identities/{klas}/{lcode}/xp` (via een Firebase
  `transaction()`, dus veilig bij bijna-gelijktijdige schrijfacties vanaf
  meerdere toestellen) bijwerkt. `skipSync=true` wordt gebruikt door
  aanroepers die de identiteit al zelf hebben weggeschreven (bv.
  `bmAwardBattle`), om dubbeltelling te voorkomen.
  `syncProfileFromCloud(rerenderScreen)` haalt de laatste stand op zodat een
  toestel dat al even een tabblad open had staan zichzelf bijwerkt.
- `certamen/games.js`: `SCREENS.collection` ("Mijn profiel", buiten Battle
  Mode) toont een koppel-status en roept `syncProfileFromCloud("collection")`
  aan. Nog geen identiteit? Dan verschijnt "Koppel dit toestel" (hergebruikt
  `bmIdentDoLogin`, dezelfde klascode/leerlingcode-flow als Battle Mode) —
  koppelen is nooit verplicht; zonder koppeling blijft alles lokaal werken
  zoals voorheen.

**✅ Gebouwd:** hetzelfde patroon is toegepast op `P.coins` — `addCoins(n,
skipSync)`/`syncCoinsDelta(n)`/`syncProfileFromCloud()` (`certamen/core.js`)
spiegelen exact `addXP`/`syncXpDelta`. Daarbij is `P.coins` bewust
samengevoegd met Battle Mode se eigen, al bestaande gesynced muntensysteem
(`BM_IDENT.coins`, gebruikt in de avatar-shop) — beide lazen/schreven al
hetzelfde Firebase-veld `identities/{klas}/{lcode}/coins`, dus vanaf nu is er
één rijksbrede munteenheid i.p.v. twee gescheiden lokale potjes: muntjes uit
Snelvuur/Marathon/Touwtrekken/Training Mode zijn ook besteedbaar aan Battle
Mode-avataronderdelen en omgekeerd. Elke bestaande schrijfplek
(`bmAwardBattle()`, `bmBuyPart()`, `bmGrantHostTrait()` in `certamen/
battle.js`; `buyOrEquip()` in `certamen/games.js`) spiegelt nu ook lokaal naar
`P.coins`, met dezelfde `skipSync`-guard tegen dubbeltelling als bij xp.

---

## Actiepunten (AP)

| Situatie | AP-winst |
|---|---|
| Correct antwoord | +3 AP |
| Correct én snel (binnen het eerste kwart van de tijd, `BM_FAST_FRACTION`) | +4 AP |
| Fout antwoord | 0 AP |
| Hopliet kiest Verdedigen (passief) | +1 extra AP |

AP accumuleert over rondes. Acties kosten AP; als je niet genoeg hebt, kun je die actie niet kiezen.

---

## Klassen (M3: 8 gebouwd · M6: 4 extra facties-klassen gepland, nog niet gebouwd)

Alle balanswaarden staan in `BM_CLASSES`, `BM_SYNERGY` en `BM_COMBOS` in
`certamen/battle-data.js`. Elke klasse heeft 5 abilities (2× basic, 2×
medium, 1× legendary-tier) — de tabel hieronder toont per klasse één
representatief voorbeeld per kolom (Basis/Geavanceerd/Ultiem), niet alle 5.

### Alle 8 klassen

| Klasse | Passief | Basis (AP) | Geavanceerd (AP) | Ultiem (AP) |
|---|---|---|---|---|
| **Hopliet** | +1 AP bij Verdedigen | Schildmuur +4 schild (2) | Formatie team +2 AP (5) | Achilleshiel bypass +6 (9) |
| **Spartaan** | +20% aanvalsschade | Speeraanval +6 dmg (3) | Berserk +9 dmg (5) | Leeuwensprong bypass +14 (10) |
| **Boogschutter** | +1 schade bij aanval | Pijlregen +5 dmg (3) | Zwak punt +7/+17 dmg (5) | Dodenarrow +13 dmg (9) |
| **Cavalerie** | +2 AP bij snel correct | Charge +7 dmg (3) | Flankbeweging +5 dmg +3 schild (5) | Stormloop +13 dmg (9) |
| **Priester** | +1 heling bij helen | Gebed +9 heal (3) | Zegen team +3 AP (5) | Godenvuur +12 heal +4 dmg (9) |
| **Centurio** | +1 AP per ronde (altijd) | Bevel +3 schild (2) | Strijdformatie team +3 AP (4) | Testudo +7 schild + team +2 AP (8) |
| **Genie** | Aanvallen -2 vijandelijk schild | Katapult +5 dmg (3) | Valgreppel -6 vijandelijk schild (4) | Vuurtoren +9 dmg -4 schild (8) |
| **Verkenner** | Basis-abilities -1 AP | Verkenning +4 dmg -2 schild (2) | Sabotage -6 vijandelijk schild (4) | Hinderlaag +10 dmg +3 schild (7) |

### M6-klassen (gepland)

Farao, Druide, Augur, Pontifex (fractieklassen -- zie Facties)

---

## Ability-typen (resolutie-engine)

| Type | Effect |
|---|---|
| `attack` | Schade op vijandelijk team (passieven: atk_flat, atk_bonus) |
| `attack_bypass` | Schade die tegenschild volledig omzeilt |
| `attack_weakspot` | Schade; bonus als vijand <= 30% HP |
| `attack_and_defend` | Schade + schild voor eigen team |
| `attack_and_shld_remove` | Schade + verwijder vijandelijk schild |
| `attack_siege` | Schade + verwijder vijandelijk schild |
| `team_shield` | Schild voor eigen team |
| `heal` | Heling voor eigen team |
| `heal_and_attack` | Heling + schade |
| `team_be` | Bonus AP voor alle teamgenoten |
| `testudo` | Schild + team AP |
| `shield_remove` | Verwijder vijandelijk schild |

Schild absorbeert inkomende schade voor berekening. Bypass-schade telt apart. Niet bestede AP blijft behouden.

---

## Synergie (M3)

Flat AP-bonus per speler per ronde op basis van klassendiversiteit in het team:

| Unieke klassen in team | AP-bonus per speler per ronde |
|---|---|
| >= 3 | +2 AP |
| >= 5 | +4 AP |
| >= 7 | +6 AP |

Waarden in `BM_SYNERGY` in de code (aanpasbaar).

---

## Combo-abilities (M3)

Beide spelers kiezen "Combo" in dezelfde ronde; de host detecteert het bij resolutie.

| Combo | Klassen | Kosten | Effect |
|---|---|---|---|
| Schildmuur met Schieten | Hopliet + Boogschutter | 4 AP elk | +6 schild + +6 dmg |
| Strijdszegen | Priester + Spartaan | 4 AP elk | Heel team +5 AP |
| Vuursalvo | Genie + Boogschutter | 4 AP elk | +12 dmg |
| Testudo-formatie | Centurio + Hopliet | 4 AP elk | +10 schild voor team |
| Hinderlaag & Aanval | Verkenner + Cavalerie | 4 AP elk | +13 dmg + -3 vijandelijk schild |
| Genezende Vesting | Priester + Genie | 4 AP elk | +10 heal + -4 vijandelijk schild |
| Verkende Aanval | Verkenner + Boogschutter | 4 AP elk | +10 dmg + -4 vijandelijk schild |

Waarden in `BM_COMBOS` (`certamen/battle-data.js`) in de code (aanpasbaar).

---

## Facties / Thema's (M4)

De docent kiest vóór het gevecht een **factie**. Dit herthemert de volledige presentatie — teamnamen, kleuren, iconen, slagvelduitstraling — terwijl de spellogica identiek blijft.

### Startfacties (`BM_FACTIONS` in de code)

| Id | Naam | Team A | Team B |
|---|---|---|---|
| `rome_gaul` | Romeinen vs Galliërs *(vaste fallback)* | Legio Romani (rood) | Gallische Stam (groen) |
| `athene_sparta` | Athene vs Sparta | Atheners (blauw) | Spartanen (donkerrood) |
| `grieken_perzen` | Grieken vs Perzen | Hellenen (blauw) | Perzen (paars) |
| `rome_carthago` | Romeinen vs Carthago | Legio Romani (rood) | Carthago (goud) |
| `grieken_trojanen` | Grieken vs Trojanen | Grieken (blauw) | Trojanen (goud) |
| `goden_titanen` | Goden vs Titanen | Olympiërs (goud) | Titanen (dieppaars) |

### Voorgestelde default rouleert per week

`rome_gaul` (`default:true`) is alleen nog de fallback als er geen weekgebonden
factie te bepalen valt (bv. corrupte/onbekende `theme`-id, zie `bmFaction()`).
De **voorgestelde** default in `battleHostSettings` en bij het aanmaken van
een nieuw gevecht wordt bepaald door `bmWeekFactionId()`: een kalenderweek-
gebaseerde rotatie over `BM_FACTIONS` (`week-nummer % aantal facties`). Dit
bestrijdt novelty-verval (elke week automatisch een andere sfeer, zonder dat
de docent eraan hoeft te denken) — zie `benchmark-toetsing/00-checklist-per-modus.md`,
checklistpunt 7. De docent kan de voorgestelde factie nog altijd handmatig
overschrijven via de bestaande dropdown; er is geen nieuwe instelling nodig.

### CSS-themasysteem

Elke factie overschrijft CSS-variabelen op `:root`:
- `--teamA`, `--glowA`: kleur en glow van team A
- `--teamB`, `--glowB`: kleur en glow van team B
- Optioneel: `--stone`/`--stone2`/`--stone3`/`--stone4` (bijv. Goden vs Titanen gebruikt een paars steenpalet)

`bmApplyTheme(id)` slaat de huidige waarden op en overschrijft ze. `bmClearTheme()` zet ze terug (aangeroepen door `bmLeave()`). Alle M1–M3-schermen pikken de theming automatisch op via de CSS-variabelen.

### Klasse-labeloverschrijvingen

Facties kunnen optioneel weergavenamen van klassen aanpassen (`classLabels`), bijv. `priester → Orakel` bij Goden vs Titanen. De onderliggende class-id's blijven ongewijzigd.

### Opslag

De geselecteerde factie wordt opgeslagen als `meta.theme` in de Firebase-kamer (host-gestuurd). Leerlingen ontvangen de theming automatisch via hun bestaande `meta`-abonnement.

### Nieuwe factie toevoegen

Voeg één entry toe aan `BM_FACTIONS` — geen andere code wijzigen.

---

## Slagveld-animaties (M5)

### Architectuur

Animaties draaien volledig **client-side**. De enige Firebase-sync is het log-event dat de host schrijft na resolutie (`rooms/{code}/log`). Clients abonneren via `.limitToLast(1).on("child_added")` en triggeren lokaal `bmPlayAnimations(entry)`. Geen enkele animatietoestand wordt gesynchroniseerd.

### Formatie-indeling (host-scherm)

```
[ Achter (ranged) | Midden (support) | Voor (tanks) ]  vs  [ Voor (tanks) | Midden (support) | Achter (ranged) ]
  Boogschutter        Priester           Hopliet              Hopliet          Priester          Boogschutter
  Verkenner           Genie              Voorvechter          Voorvechter      Genie             Verkenner
                      Cavalerie          Bevelvoerder         Bevelvoerder     Cavalerie
```

Cavalerie staat bewust in het **midden** en niet achteraan: ruiters vechten van dichtbij,
dus ze horen vóór de boogschutters en verkenners. Een speler zonder gekozen klasse valt
terug op het middenblok.

Team A staat links (front rechts, richting vijand), Team B staat rechts (front links, richting vijand).
Ook het spelersgrid onder aan het docentscherm en de spelerslijst in de lobby
staan in twee teamkolommen — zelfde volgorde als op het slagveld — zodat de
klas op de projector ziet bij wie ze horen en tegen wie ze spelen
(`bmRenderHostLobby()` / `bmHostUpdatePlayers()` in `certamen/battle.js`,
`.bm-lteam` / `.bm-pteam` in `certamen/index.html`).

**Raster-opstelling (RPG Maker MV-stijl).** Binnen elke groep (achter/midden/voor)
staan de spelers niet in één verticale kolom boven elkaar, maar in een raster van
**lanen** (breedte) × **rijen** (diepte) — vergelijk MV's
`Sprite_Actor.setActorHome(600 + index*32, 280 + index*48)`. Per rij naar achteren
staat een poppetje hoger op het scherm, 5,5 % kleiner en iets verder van de vijand,
en het krijgt een lagere `z-index`; zo staat een groep achter elkáár op de grond in
plaats van te zweven. Normaal 4 rijen diep, dus 16 spelers per team vormen een
4×4-groep. Zit er meer volk op één helft — Boss Battle (hele klas, tot 32) of een
uitzonderlijk grote klas met meer dan 16 in één team — dan gaat het raster automatisch
5 rijen diep (`BM_GRID_ROWS_BOSS`), zodat het aantal lanen niet uit de hand loopt. Er
is geen bovengrens: meer spelers levert simpelweg meer lanen op, die zichzelf
samenknijpen.

- `bmGridSlots(n, rowsMax)` (`certamen/battle.js`) verdeelt een groep **rijsgewijs**
  over lanen × rijen: eerst de voorste rij vullen, dan de rij daarachter. Rij 0 is de
  voorste rij (op de grond, dichtst bij de vijand).
- `bmSlotAvHTML()` schrijft per poppetje `--gl` (laan-index) en `--d` (diepte vanaf
  de voorste rij), plus een eigen `--bm-idle`-vertraging zodat de groep niet
  synchroon deint.
- `bmFormationHTML()` wikkelt alles in `.bm-gridform` met `--gap` (laanafstand) en
  `--dmax`. `--gap` is `min(--bm-lanegap, (96 % − spritebreedte − rij-verspringing −
  marge) / aantal laan-stappen)`, met `--bm-mingap` als ondergrens: bij veel lanen
  knijpt de opstelling zichzelf samen zodat een leger altijd op de eigen veldhelft
  blijft, en bij extreem veel spelers op een smal scherm schuiven de poppetjes verder
  over elkaar heen in plaats van het veld uit te lopen. Getest tot 32 v 32.
  `--rg` (rijafstand) wordt bij 5 rijen diep automatisch 22 % kleiner, zodat de
  opstelling niet boven het veld uit groeit.
- De vertaling naar `left`/`right`, `bottom`, schaal en labelbreedte staat in de
  `.bm-gridform`-regels in `certamen/index.html`; de maatvoering zit in de
  CSS-variabelen `--bm-uw/--bm-lanegap/--bm-rowgap/--bm-rowshift/--bm-pad` op
  `.bm-form` (met een eigen set vanaf 900 px breed).
- In Boss Battle krijgt helft A meer breedte (`#bmField.bm-boss #bmFormA{flex:1.7}`);
  de baas zelf staat nog als losse `.bm-fcol`-kolom in `#bmFormB` (zie
  `bmBossSpriteHTML()` in `bossbattle.js`).

### Rangorde binnen een blok: wie bijdraagt, staat vooraan

Binnen een formatieblok bepaalt niet de volgorde van binnenkomst de plek, maar de
**bijdrage** — `bmContribCompare()`:

1. aantal **goede antwoorden** (`correct`). Dat is waar het spel over gaat, en het is
   klasse-neutraal: een Priester kan net zo goed vooraan komen als een Voorvechter.
2. bij gelijke stand: **schade + heling + schild** (`damage + healing + shielding`).

`shielding` wordt daarvoor per speler bijgehouden in `bmResolve()`; zonder dat veld zou
een Hopliet die het hele gevecht schildt altijd achteraan blijven staan.

De rangorde wordt **één keer per ronde** vastgezet (`_bmRankRound`/`_bmRankMap` in
`core.js`). Dat moet: tijdens de vraagfase verandert `correct` bij elk antwoord, en zonder
die bevriezing wisselden de poppetjes van plaats terwijl de klas nog zat te antwoorden.
Bij gelijke stand is de sortering stabiel, dus aan het begin van een gevecht (iedereen op
nul) staat gewoon de volgorde van binnenkomst.

Wil je op iets anders sorteren — bijvoorbeeld puur op spelbijdrage — dan is
`bmContribCompare()` de enige plek die je hoeft te wijzigen.

### HP is altijd een heel getal

`newHA`/`newHB` worden afgerond weggeschreven. Dat moet: de Hydra-regen is 2 % van zijn
maximum en dus zelden rond, waardoor er `725.5999999999999/840 HP` op het scorebord
kwam te staan.

### Slagveld-achtergronden (battleback)

De docent kiest een decor uit `assets/battlebacks/`. Dat zijn RPG Maker MV-paren:
`…1.png` is de **vloer**, `…2.png` de **muur**. Beide 1000×740; de onderste helft van
elke muur is transparant — gemeten houdt de tekening op tussen 43 % (Fort2) en 64 %
(Sky2). Dáár hoort de vloer doorheen te schijnen.

De CSS tekent ze daarom in dezelfde volgorde als MV zelf: **eerst de vloer over het
héle veld** (`.bm-back1`, `center bottom`, z-index 0), **dan de muur erbovenop**
(`.bm-back2`, `center top`, z-index 1). De overgang is dus de rand die de tekenaar zelf
heeft getekend — geen masker of hoogteberekening nodig.

Dat ging eerder mis: de muur stond op `center 45%` én erónder, en de vloer was maar
62 % hoog met een vervagend masker. De transparante muurrand viel dan hóger dan waar de
vloer begon te dekken, met op elk getest schermformaat een zwarte strook van 29 tot
50 px ertussen (het ergst bij Fort, Underworld, Grassland en Temple — de muren met de
kortste tekening).

**Laagvolgorde in `#bmField`**: vloer 0 · muur 1 · commandant-schim 2 · strijders 3 ·
effecten (`#bmBfx`) 10. De schim stond op dezelfde z-index als de vloer én wordt als
eerste kind ingevoegd, waardoor de vloer eroverheen tekende en de commandant onzichtbaar
bleef.

### Animatie-overzicht

| Type | CSS-keyframe | Trigger |
|---|---|---|
| Idle | `bmIdle` — 2px op-neer (per rasterplek uit de pas via `--bm-idle`) | Altijd actief tussen rondes |
| Correct antwoord | `bmOk` — schaal + sprong | `bmAnswer()` op spelerscherm |
| Fout antwoord | `bmBad` — schud horizontaal | `bmAnswer()` op spelerscherm |
| Aanval (melee) | `bmAtkR`/`bmAtkL` — 20px naar vijand | Log-event `anim:"attack"` |
| Charge (Cavalerie) | `bmChgR`/`bmChgL` — 32px, terugstoot | Log-event, klasse `cavalerie` |
| Geraakt | `bmHit` — schuiven + opacity flash | Na aanval-animatie (+320ms) |
| Heling | `bmHeal` — schaal + groene kleurshift | Log-event `anim:"heal"` |
| Schild | `bmShld` — blauwe glow ring | Log-event `anim:"shield"` |
| Combo flash | `bmCombo` — schaal + brightness burst | Log-event `type:"combo"` |
| Overwinning | `bmWin` — springen (3×) | Na `winner` in log |
| Nederlaag | `bmLose` — zakken + fade out | Na `winner` in log (verliezend team) |
| Kritieke health (<25%) | `bmCrit` — health-balk pulseert rood | `bmBuildBattlefield()` |

### Projectielen

| Klasse | Emoji | Animatie |
|---|---|---|
| Boogschutter | 🏹 | Lineaire vlucht (`bmProjR`/`bmProjL`) |
| Genie | 🪨 | Boog-traject (`bmArcR`/`bmArcL`) |
| Verkenner | ⚡ | Lineaire vlucht (sneller) |
| Combo | ✨ | Lineaire vlucht |

### Prestaties — Chromebook-overwegingen

- **Geen layout-reflow**: alle animaties gebruiken uitsluitend `transform` en `opacity` (GPU-pad).
- **`will-change: transform`** op `.bm-av .avc` voor pre-compositing.
- **Stagger**: idle-animaties hebben per avatar een versprongen `animation-delay` (0–2.1 s) zodat ze niet synchroon lopen.
- **30 spelers**: 30 avatar-elementen × 1 idle-keyframe per 2,6 s. Meetbaar verwaarloosbaar op moderne Chromebooks (2021+). Op Chromebook gen. 1 (2013–2015) wordt `meta.animations=false` aanbevolen.
- **Animaties uit**: klasse `.bm-noanim` op `#bmField` onderdrukt alle keyframes en verbergt projectielen/gloed. Instelling `meta.animations=false` in de host-instellingen; doorgegeven via Firebase-meta.
- **Floating text**: maximaal 4 gelijktijdige `bm-float`-elementen; ze verwijderen zichzelf na 1,4 s.
- **Log-backfill**: `bmSubscribeLog` slaat de initiële Firebase-`child_added` over (backfill-guard) zodat geen animaties afspelen bij herverbinding.

### Log-entry structuur (na M5)

```
/rooms/{code}/log/{pushId}/
  round     — rondenummer
  events[]  — per speler: { pid, abilityId, team, dmg, heal, shld, cls, anim }
              per combo:  { type:"combo", comboId, team }
  efA, efB  — effectieve schade op team A resp. B
  healA, healB — totale heling per team
  newHA, newHB — nieuwe HP na ronde
```

`cls` en `anim` zijn M5-toevoegingen zodat clients de juiste animatie kunnen kiezen zonder `BM_PLAYERS` te kennen.

### `meta.animations` schakelaar

Instelbaar in de host-instellingen vóór het aanmaken van de kamer. Standaard: `true`. Bij `false`:
- Klasse `.bm-noanim` onderdrukt alle CSS-keyframes via `animation:none!important`
- Projectielen en gloed-effecten krijgen `display:none!important`
- Drijvende getallen worden niet aangemaakt

---

## Facties (M6 — persistent, ONTWERP, nog niet gebouwd)

> **Status: alleen ontwerp.** Niets hieronder bestaat in de code — geen
> faction-XP-veld, geen van de vier klassen (Farao/Druide/Augur/Pontifex,
> zie ["M6-klassen (gepland)"](#m6-klassen-gepland) hierboven, waarmee deze
> tabel nu consistent is gehouden). Niet te verwarren met `BM_FACTIONS`
> (`certamen/battle-data.js`) — dat is een **volledig ander, wél gebouwd**
> systeem: puur cosmetische thema's/kleuren voor één los gevecht (zie
> "Facties/Thema's (M4)" hierboven), geen persistente leerlinggroep.

Langdurige groepen waartoe leerlingen behoren, ongeacht het actuele gevecht. Elke factie heeft een eigen identiteit en faction-klasse:

| Factie | Sfeer | Exclusieve klasse |
|---|---|---|
| Legio Romani | Orde, discipline | Centurio (bestaande klasse) |
| Agora Athenai | Kennis, list | Augur (uit "M6-klassen (gepland)") |
| Sparta Kryptos | Kracht, geheimhouding | Spartaan (bestaande klasse) |
| Memphis Papyri | Magie, herstel | Farao (uit "M6-klassen (gepland)") |

Faction-XP en -rang zouden persistent moeten zijn (blijven over gevechtssessies heen) — ook dat is nog niet gebouwd.

---

## Rondelus

```
[Vraagfase]       Elke speler krijgt eigen vraag. Timer: instelbaar (8–15 s).
     ↓
[Actiefase]       Elke speler kiest een actie (max 10 s). Geen keuze = sparen.
     ↓
[Resolutie]       Host berekent schade/heling/schild. Schrijft teams.health naar RTDB.
     ↓
[Volgende ronde]  Host verdeelt nieuwe vragen (adaptief). Timer herstart.
```

**Host-autoritair**: alleen de host schrijft `teams.A.health` en `teams.B.health`. Nooit clientside.

**Volgorde binnen de resolutie**: eerst álle schade van de ronde (spelers, schild-
absorptie, heldenmodus-routering, en in Boss Battle ook de klap van de baas), dáárna
pas de heling, en pas helémaal op het eind klemmen op `0..maxHealth` (`rawHA`/`rawHB`
→ `newHA`/`newHB` in `bmResolve()`). Voorheen werd in Boss Battle `tick.classDamage`
pás ná het klemmen verrekend: een Priester die healde terwijl de balk nog vol stond
zag zijn heling verdampen, waarna de klap alsnog binnenkwam.

**Foutbestendig**: `bmResolve()` heeft een `catch` die de fout logt, de docent een
melding geeft en tóch de volgende ronde uitdeelt. Een uitzondering middenin de
resolutie liet voorheen het hele gevecht bevriezen — timer stil, geen nieuwe vragen
(zie de `targetMinion`-bug in BOSS_BATTLE.md).

---

## RTDB-datamodel

```
/rooms/{code}/
  meta/       game:"battle", lang, armyHealth, answerTimer, adaptive, theme, status
  pool/       [array van woordobjecten]
  state/      status, round:{ n, phase, deadline }, winner
  teams/      A:{ health, maxHealth }  B:{ health, maxHealth }
  players/{pid}/
              name, color, avatar, team, class
              be, correct, wrong, damage, healing
              answeredRound, lockedAction, currentQ, online
              identityKey  ("{klascode}:{leerlingcode}")
  log/{pushId}/  round, events[], dmgA, dmgB, healA, healB, newHA, newHB

/identities/{klascode}/{leerlingcode}/
              name, coins, xp, avatar, color, classHistory, achievements
```

---

## Balansgetallen — overzicht voor de docent

Dit zijn alle getallen die je kunt bijstellen zonder in de logica te hoeven zitten. Alles staat in de configuratietabellen in `certamen/battle-data.js` (zie [Overzicht configuratietabellen](#overzicht-configuratietabellen-battle-datajs)).

### AP-economie (antwoordfase)
| Situatie | AP |
|---|---|
| Correct antwoord | +3 |
| Correct én snel (binnen het eerste kwart van de tijd, `BM_FAST_FRACTION`) | +4 (standaard) |
| Cavalerie: correct én snel | +5 (passief be_on_fast: +2) |
| Fout antwoord | −`BM_WRONG_BE_PENALTY` (= 2), nooit onder 0 |

De passieve rondebonus (synergie + klassepassief + mastery + traits, zie hieronder)
wordt in `bmDistributeQs()` alléén uitgekeerd aan spelers die de vórige ronde góéd
beantwoordden (`lastAnswerOk`/`lastAnswerRound` op het player-node; ronde 1 is de
uitzondering, want dan heeft nog niemand kunnen antwoorden). Zonder die voorwaarde
kwam een fout antwoord alsnog positief uit: −2 AP, en aan het begin van de volgende
ronde onvoorwaardelijk +4 terug.

### Klassekeuze: vrij in de lobby, vast tijdens het gevecht

In de **lobby** mag een leerling zo vaak van klasse wisselen als hij wil. Zodra het
gevecht **loópt** ligt de keuze vast — `bmPickClass()` weigert dan een wissel. De reden
is de **class mastery**: die telt rondes, schade en heling per klásse op
(`identities/{klas}/{lcode}/classHistory`), en wie halverwege een gevecht wisselt
schrijft zijn bijdrage aan de verkeerde klasse bij.

Wie op dat moment nog **géén** klasse heeft — vergeten in de lobby, of later ingestroomd
— krijgt tijdens het gevecht precies één keuze, naast de basisacties hieronder.

De guard is `_screen==="battlePlayerGame" && huidige klasse`. De huidige stand komt uit
`BM_PLAYERS[BM_PID].class` (dus uit Firebase) en niet alleen uit de lokale variabele,
zodat een herladen tabblad de keuze ook kent.

Bij **"Nieuw gevecht — zelfde spelers"** gaat iedereen terug naar de lobby met zijn
klasse nog ingevuld: niemand hóéft opnieuw te kiezen, maar wie wil kan er vóór de start
alsnog een andere kiezen.

### Valkuil: `undefined` in een Firebase-schrijfactie laat de ronde stranden

Firebase weigert elke schrijfactie waar ergens een `undefined` in zit
(*"contains undefined in property …"*). Gebeurt dat middenin `bmResolve()`, dan wordt
de ronde nooit afgerond — de vangnet-`catch` meldt "Ronde overgeslagen" en deelt de
volgende ronde uit.

Zo ging het mis bij de basisacties: een speler zonder gekozen klasse wordt aangemaakt
met `class:null`, en **Firebase slaat `null` niet op**. Bij het teruglezen ontbreekt het
veld dus en is `p.class` `undefined`. Dat ging één op één mee in het log-event
(`cls:p.class`) en dus in de push. Herkenbaar patroon in de klas: de melding kwam in de
eerste twee à drie rondes en daarna niet meer — precies zolang er nog leerlingen zonder
klasse meespeelden.

Twee dingen daartegen: het veld schrijft nu `p.class||null`, en het hele log-bericht
gaat door `bmGeenUndefined()`, dat elke `undefined` in `null` verandert. De inhoud van
dat bericht komt uit een stuk of vijf plekken (abilities, combo's, chain-bonus,
baas-mechanics), dus daar niet op vertrouwen is verstandiger dan het per veld afvangen.

De foutmelding toont sindsdien ook de echte tekst van de fout: een docent kan midden in
een les geen console openen.

### Basisacties: niemand zit werkloos toe te kijken

`BM_BASIC_ACTIONS` (`battle-data.js`) zijn drie gratis acties die iédereen kan doen,
ook zonder gekozen klasse en met 0 AP:

| Actie | Effect |
|---|---|
| Steen gooien | aanval +2 |
| Dekking zoeken | schild +1 voor het team |
| Aanmoedigen | +1 AP voor het team |

Ze bestaan om één reden: een leerling zonder klasse (late instapper — die joint met
`class:null` — of iemand die het in de lobby vergat) kreeg in de actiefase alleen de
melding "kies eerst een klasse" en kon een heel gevecht lang niets doen. Sinds de
AP-boete bij een fout antwoord overkwam dat ook spelers **mét** klasse die even niets
konden betalen.

Ze zijn bewust zwakker dan de goedkoopste klasse-ability (die doet ≥4 schade voor 2-3
AP), zodat je eigen klasse altijd de betere keuze blijft. Gratis is geen probleem: je
kunt toch maar één actie per ronde vergrendelen. De teamBE-grens
(`BM_TEAMBE_ROUND_CAP`) vangt op dat een halve klas tegelijk "Aanmoedigen" kiest.

De opzoeklogica valt in `bmResolve()` en `bmChooseAbility()` terug op deze lijst als de
speler geen klasse heeft: `cls?.abilities.find(...) || BM_BASIC_ACTIONS.find(...)`.
`bmCalcAbilityEffect()` kon al zonder `cls` — die leest alleen `cls?.passive`.

Daarnaast kan een leerling **tijdens** het gevecht alsnog een klasse kiezen:
`bmPickClass()` ververst dan het spelerspaneel in plaats van terug te springen naar de
lobby, dus vanaf datzelfde moment staan de eigen vaardigheden er.

### Grenzen aan de AP-economie (`battle-data.js`)

In een gevecht met een hele klas liep de AP volledig uit de hand: leerlingen hadden
65 AP of meer terwijl de duurste ability 10 kost. Twee oorzaken, allebei meegegroeid
met de klasgrootte:

1. De **synergiebonus** is per speler per ronde en hangt af van klasdiversiteit. Met
   17 spelers per team zijn alle acht klassen altijd vertegenwoordigd, dus werd de
   hoogste trap (+6) gegarandeerd basisinkomen in plaats van een zeldzame beloning.
2. **`team_be`-abilities** (Centurio's "Strijdformatie", +3 AP voor het team) geven AP
   aan élke teamgenoot. Drie Centurio's leveren iedereen +9 op — die stapeling schaalt
   lineair met de teamgrootte.

Daarom drie grenzen, alle drie los in te stellen:

| Constante | Waarde | Wat het begrenst |
|---|---|---|
| `BM_BE_MAX` | 15 | Maximale AP-voorraad per speler (duurste ability kost 10). Alles daarboven vervalt. |
| `BM_BE_ROUND_BONUS_CAP` | 4 | Passief AP per ronde: synergie + klassepassief + mastery + traits samén. |
| `BM_TEAMBE_ROUND_CAP` | 4 | Wat `team_be`-abilities en combo's samen per ronde aan één teamgenoot geven. |

Alle AP-schrijfacties lopen via `bmClampBE()` (host én client), dus de bovengrens geldt
overal: antwoorden, rondebonus, ability-kosten, combo's, team-AP en bots.

### Ability-kosten en -effecten per klasse
Zie tabel in §Klassen hierboven. Aanpassen: zoek de klasse in `BM_CLASSES` en wijzig `cost`, `dmg`, `heal`, `shld` of `teamBE`.

### Passief-waarden
| Klasse | Passief-type | Huidige waarde | Wat het doet |
|---|---|---|---|
| Hopliet | be_on_defend | 1 | Extra AP wanneer team_shield-ability gekozen |
| Spartaan | atk_bonus | 0.20 | Vermenigvuldigt aanvalsschade met (1 + val) |
| Boogschutter | atk_flat | 1 | Telt op bij elke aanval |
| Cavalerie | be_on_fast | 2 | Extra AP bovenop de standaard snelheidsbonus |
| Priester | heal_flat | 1 | Telt op bij elke healing-ability |
| Centurio | be_passive | 1 | Elke ronde gratis AP (ook zonder actie) |
| Genie | shld_pierce | 2 | Elke aanval verwijdert ook vijandelijk schild |
| Verkenner | cost_reduce | 1 | Verlaagt kosten van basic-tier abilities (min. 1) |

### Synergiebonus
In `BM_SYNERGY`: `{ minClasses, beBonus }`. Huidige waarden: 3 klassen → +2 AP, 5 → +4 AP, 7 → +6 AP per speler per ronde.

### Combo-kosten en -effecten
In `BM_COMBOS`: elke combo heeft `cost` (per speler), en effect-velden `dmg`, `shld`, `heal`, `teamBE`, `shldRemove`. Huidige standaard: 4 AP per speler.

### Legersterktes (instelbaar via host-settings)
50 / 100 / 150 / 200 HP. Aanpassen: `battleHostSettings`-scherm of de chips in de code.

**Schaalt mee met het aantal tegenstanders.** Een leger gaat kapot aan de schade
van de óverkant, dus `bmTeamHP()` schaalt de HP van een team met het aantal
spelers **daar** — niet met de eigen teamgrootte:

```
HP(A) = basis × aantal spelers in B / BM_HP_REF_TEAM      (BM_HP_REF_TEAM = 4)
HP(B) = basis × aantal spelers in A / BM_HP_REF_TEAM
```

Alleen zo kost het beide teams evenveel rondes om verslagen te worden, ongeacht
of de teams even groot zijn. Uiterste voorbeeld: 1 speler tegen 100. De honderd
delen per ronde honderd keer zoveel schade uit; met gelijke HP is die ene speler
kansloos vóór hij één vraag beantwoord heeft. Met deze formule krijgt hij honderd
keer zoveel HP en duurt het aan beide kanten even lang. In de praktijk gaat het
om kleinere verschillen — 16 tegen 17 geeft 6 % — maar ook één speler verschil
telt door.

De gekozen waarde blijft de **ondergrens voor het zwakste leger**. Die ondergrens
werkt op beide legers tegelijk (dezelfde factor), anders zou het verschil dat we
hier juist willen maken weer platgedrukt worden.

| A vs B | HP A | HP B | rondes A | rondes B |
|---|---|---|---|---|
| 8 vs 8 | 200 | 200 | gelijk | gelijk |
| 16 vs 17 | 425 | 400 | gelijk | gelijk |
| 10 vs 20 | 500 | 250 | gelijk | gelijk |
| 1 vs 100 | 10000 | 100 | gelijk | gelijk |

Het schalen gebeurt in `bmStartGame()` en niet bij het aanmaken van de kamer,
want pas bij de start is het echte spelersaantal bekend. Twee gevolgen om te
kennen: de lobby meldt het als de teams ongelijk zijn (anders lijken de twee
HP-balken een fout), en de HP-grafiek in de analytics tekent elk team als
percentage van zijn **eigen** legersterkte — met één gedeelde schaal zou de lijn
van het team met weinig HP plat op de bodem liggen. Een leerling die halverwege
instapt versterkt zijn team zonder dat de tegenstander HP bijkrijgt; bij één
speler op zestien is dat ~6 % en dat laten we lopen.

Boss Battle heeft geen tegenstander-team en rekent apart (`N*100` klas-HP, zie
BOSS_BATTLE.md).

### Antwoordtimer
8 / 10 / 12 / 15 seconden. De "snelheidsbonus" geldt voor een goed antwoord binnen het eerste kwart van de tijd
(`BM_FAST_FRACTION` = 0.25 in `battle-data.js`; bij 10 s dus binnen 2,5 s). Tot 2026-10-05 was dat "meer dan de
helft van de tijd over" — te ruim: vrijwel elk goed antwoord telde als snel, waardoor de bonus (+1 AP, het
Cavalerie-passief en de Ciceronianus-trait) eigenlijk een vaste toeslag was in plaats van een beloning.

---

> **Verwijderd (was hier): "Architectuurhaken"/"War Mode — toekomstige
> systemen"** — een lijst lege hook-stubs voor moreel/momentum/voorraden/
> fortificaties/doelwitkeuze/respawn/burchtstorm/mist-van-oorlog/campagne/
> gilden. Overbodig geworden: Total War (TOTAL_WAR.md) is inmiddels het
> daadwerkelijke "meerdere gevechten, één campagne · permanente
> facties · burchtstorm als einddoel"-systeem geworden, en losse stukjes zijn
> al elders concreet gebouwd — doelwitkeuze (Minion Summon, zie
> BOSS_BATTLE.md §4) en respawn (Heldenmodus, `bmRespawnProgress()`). Geen van
> de overige hooks (moreel/momentum/voorraden/mist-van-oorlog/gilden) is
> alsnog gepland.

---

## Mijlpalenplan

| M | Inhoud | Status |
|---|---|---|
| **M1** | Identiteit · 3 klassen · 3 acties · rondelus · host panel · eindscherm | ✅ Gebouwd |
| **M2** | Klaslokaal-bestendig: harde deadlines · idempotente resolutie · reconnect · late join · scoped listeners · Chromebook-perf | ✅ Gebouwd |
| **M3** | 8 klassen · data-gedreven abilities · synergie · combo's · class mastery | ✅ Gebouwd |
| **M4** | Factie/thema-systeem · 6 startfacties · CSS-variabelen theming · docentkeuze via dropdown | ✅ Gebouwd |
| **M5** | Slagveld-animaties · formatie-layout · log-gestuurde client-side animaties · `meta.animations` schakelaar | ✅ Gebouwd |
| **M6** | Avatar-aanpassing (15 onderdelen) · XP/niveau 1–10 + Legioenster-prestige · class mastery ★–★★★★★ · achievements | ✅ Gebouwd — **behalve** de persistente facties-laag (Legio Romani/Agora Athenai/e.a., §"Facties (M6 — persistent)" hierboven): die bestaat alleen als ontwerp, geen code |
| **M7** | Snel setup-scherm · Live dashboard (avatar-kaarten, participatiebalk, pauze/sla over/herstart) · Award-ceremony · Analytics (HP-chart, top 5 gemiste woorden, leerlingentabel) · CSV-export | ✅ Gebouwd |
| **M8** | Modularisering (inmiddels 8 bestanden, zie [Definitieve bestandsstructuur](#definitieve-bestandsstructuur)) | ✅ Gebouwd — de destijds gedocumenteerde "War Mode-hooks" zijn verwijderd (overbodig geworden door Total War, zie de noot bij §Balansgetallen) |
| **M9** | Verborgen traits (92 eerbewijzen totaal, 20 `cat:"geheim"`) · eerbewijs-ontgrendel-pop-up met lichtgloed | ✅ Gebouwd |
| **M10** | P.coins cross-device sync (samengevoegd met BM_IDENT.coins) · Boss Battle anti-carry (Inspiratie-buff · brede-deelname-bonus) · Minion Summon · AoE-vaardigheden (Pijlregen/Vuurtoren) · Boss-Battle-eigen scorebord · Total War-slijtageslag-reparatie · comeback-eerbewijs "Wederopstanding" · `usedKlascodes`-bandbreedte-index | ✅ Gebouwd — zie BOSS_BATTLE.md/TOTAL_WAR.md voor detail per feature |
| *(toekomstig)* | Campaign builder voor docenten | — |

---

## Firebase verbindingslimiet (Spark-plan)

Het gratis Firebase Spark-plan staat **100 gelijktijdige verbindingen** toe per database.

| Scenario | Verbindingen |
|---|---|
| 1 host | 1 |
| 30 leerlingen | 30 |
| 50 leerlingen | 50 |
| **Totaal (50 leerlingen)** | **51** ✅ ruim binnen de limiet |

Elke browsertab telt als één verbinding. Bij 50 leerlingen + 1 host = 51 verbindingen — ruim onder de grens van 100. Pas bij ~90 leerlingen wordt upgraden naar Blaze relevant. Op Blaze geldt $0,06 per GB download en geen verbindingslimiet.

**Scoped listeners (M2):** spelers luisteren uitsluitend naar `state/round`, `state/status`, eigen `players/{pid}` en `teams`. Niet naar het volledige `players`-object (dat doet alleen de host). Dit beperkt ook de bandbreedte bij grote klassen.

---

## Speler-weergave (telefoon/Chromebook)

### Alleen je eigen held op je eigen scherm

Het spelerscherm toonde de vólledige opstelling van beide teams — hetzelfde beeld als
op de beamer. Op een telefoon is dat niet te lezen, en het was verreweg het zwaarste
wat er op een Chromebook gebeurde: bij 35 spelers 35 poppetjes van acht spritelagen,
die bij elk antwoord van elke klasgenoot opnieuw getekend werden.

`BM_FIELD_SOLO` (gezet in `SCREENS.battlePlayerGame`, uit in `battleHostGame`) laat
`bmBuildBattlefield()` alleen de eigen held tekenen (`bmSoloFieldHTML()`), groot en
gecentreerd. De hash die bepaalt of er hertekend wordt hangt in die stand **alleen aan
de eigen speler**, dus een antwoord van een klasgenoot raakt dit toestel niet meer.

Je eigen held blijft wél bewegen: `bmAnimAv()` zoekt de sprite op id, dus aanvallen,
treffers en helingen spelen gewoon af. Team-brede animaties roepen `bmAnimAv()` voor
elke speler aan; voor de klasgenoten die hier niet getekend staan is dat een no-op
(`bmAnimTmp()` en de motion-lookup vangen een ontbrekend element af).

De HP-balken van beide legers staan boven in het paneel, als **percentage** — sinds
`bmTeamHP()` kunnen de twee maxima ver uit elkaar liggen en zeggen "10000" en "100"
naast elkaar niets. Onder de 25 % kleurt het percentage rood.

`.bm-player-wrap` is een kolom van `.bm-player-field` (slagveld) en
`.bm-player-panel` (vraag + antwoordknoppen). Het paneel krijgt de hoogte die het
nódig heeft (`flex:0 1 auto`) en het slagveld krimpt mee (`flex:1 1 auto`,
`min-height:18vh`), zodat alle vier de antwoorden altijd in beeld staan. Eerder
had het veld een vaste 55 vh en het paneel een max van 45 vh — dan viel de
onderste antwoordknop buiten beeld en moest een leerling scrollen om te
antwoorden. De hoogtes gebruiken `dvh` met een `vh`-fallback, want op mobiel
telt `vh` de adresbalk mee. Binnen het paneel staan compactere varianten van
`.qcard` en `.choice`, met vanaf `max-height:700px` nog een tandje kleiner.

---

## Helm × haarstijl: uitstekende plukken verbergen

Drie haarstijlen steken door de bedekkende helmen heen. Nagemeten op de sprites zelf —
aantal haarpixels bóven de bovenste helmpixel in dezelfde kolom, frame 1:

| haar | standaard | open | hopliet | |
|---|---|---|---|---|
| kort | 1 | 2 | 0 | ok |
| kaal | 0 | 0 | 0 | ok |
| hanekam | 0 | 1 | 0 | zit onder de helm, ok |
| lang | 0 | 1 | 9 | alleen in de nek, ok |
| vlecht | 0 | 1 | 15 | alleen in de nek, ok |
| **middel** | 6 | 8 | 16 | pluk naar voren — verbergen |
| **wild** | 40 | 48 | 27 | steekt uit — verbergen |
| **knot** | 69 | 125 | 53 | steekt uit — verbergen |

`bmZichtbaarHaar()` (`certamen/battle.js`) toont voor die drie tijdelijk `kort` zolang
een helm uit `BM_HELM_BEDEKT` op is. **De keuze van de speler wordt niet aangeraakt**:
het is puur weergave in `_bmPixelLayers()`, dus bij "Geen helm", "Bandana" of "Kroon"
staat het eigen kapsel er meteen weer. De avatar-editor zet er een regel bij als de
gekozen stijl op dat moment verstopt zit, anders lijkt het alsof de keuze niet werkt.

Bandana en Kroon staan bewust niet in `BM_HELM_BEDEKT`: die hóren haar te laten zien.

## Avatar-weergave: elke optie een eigen vorm

`bmAvatarSVG()` (`certamen/battle.js`) tekent de gestileerde SVG-avatar die in de
avatar-editor, de lobbylijst en het profiel gebruikt wordt. **Elke id uit
`BM_AVATAR_PARTS` moet daar een eigen vorm hebben.** Ontbreekt er een, dan valt de
optie via de `??`-fallback terug op een andere en lijken twee keuzes identiek.

Zo "verdween" de Knuppel: die stond niet in de `weapons`-tabel en viel dus terug op
het zwaard. Op niveau 1 valt dat niemand op — maar zodra een leerling niveau 2 haalde
en het échte Zwaard erbij kwam, stonden er twee identieke zwaarden en leek de Knuppel
weg. Hetzelfde gold voor Geen helm, Geen schild, Bandana, Hopliet-helm, Baard en snor,
Sik en snor, vijf haarstijlen (die renderden als kaal), de drie vleugelcapes en de
harnaskleuren van Vodden/Mantel/Hopliet.

Let op de valstrik die dat verergerde: "geen" is een lége string, en die is falsy.
`helms[a.helm]||helms.standard` gaf dus óók een helm bij "Geen helm". Daarom staat er
nu overal `??` in plaats van `||`.

Bij het toevoegen van een nieuwe avatar-optie hoort dus altijd een vorm in
`bmAvatarSVG()`. Een snelle controle: render elke optie van een categorie en
vergelijk de SVG-strings — twee identieke strings betekent twee opties die er
hetzelfde uitzien.

---

## Eigen naam wijzigen

`bmRenameSelf(terugScherm)` laat een leerling zelf de naam aanpassen die klasgenoten
en de docent zien. De knop staat op het profielscherm én in de spelerslobby (waar het
er het meest toe doet: vlak voor een gevecht). De klascode en leerlingcode blijven
gelijk, dus de leerling blijft dezelfde identiteit met dezelfde XP, munten en
eerbewijzen. De naam gaat naar `identities/{klas}/{lcode}/name` én — als de leerling
al in een kamer zit — naar `rooms/{code}/players/{pid}/name`, zodat de nieuwe naam
meteen in de lobby, op het slagveld en op het docentscherm staat.

---

## Technische conventies

- Screens: `battleHome`, `battleIdentity`, `battleJoin`, `battleHostSettings`, `battleHostLobby`, `battleHostGame`, `battlePlayerLobby`, `battlePlayerGame`, `battleResult`, `battleProfile`, `battleAvatarEdit`
- Alle leerling-gerichte tekst: Nederlands
- Code-identificatoren: Engels
- Firebase SDK: compat v10.12.5 (RTDB, geen Firestore)
- `node --check` na elke wijziging aan scriptblok
- Geen M2 beginnen zonder goedkeuring
- **`Net` (net.js) is uitsluitend voor de klassieke spellen** (touwtrekken/
  marathon/snelvuur) — alleen `chooseNet()` (`games.js`, aangeroepen vanuit
  `createRoom()`/`joinDetectGame()`) zet 'm, en dat gebeurt nooit ergens in
  de Battle Mode/Boss Battle-flow. Battle Mode is sowieso Firebase-only, dus
  gebruik daar altijd rechtstreeks `FBNet`/`fbDB`, nooit de gedeelde `Net`-
  variabele — die is er dan gewoon nog niet gezet (`null`), wat een
  synchrone `TypeError` geeft vóórdat een `.catch()` er ooit aan te pas
  komt. Bugfix 2026-09-09: `bmHostFinish()` deed precies dit
  (`Net.deleteRoom()`), waardoor de "Afsluiten"-knop na een gevecht
  stilzwijgend niets deed.

---

## M6 — Avatar & Progressiesysteem ✅

### Avatar

Elke leerling heeft een vectoravatar opgebouwd uit **16 onderdelen**
(`BM_AVATAR_PARTS`, `certamen/battle-data.js`) — vier ontgrendel-types door
elkaar (niveau, mastery, Legioenster-prestige, munten):

| Onderdeel | Basisopties (geen ontgrendeling) | Vereist ontgrendeling |
|---|---|---|
| `huid` | Zeer licht, Licht, Getint, Olijf, Brons, Donker | — |
| `oogkleur` | Blauw, Bruin, Donkerbruin, Groen, Grijs, Amber | — |
| `borstband` | Zonder, Met | — |
| `armor` (Wapenrusting) | Vodden, Mantel | Licht (Niv. 2), Middel (Niv. 5), Hopliet (Niv. 7), Zwaar (Niv. 9), Ceremonieel (Mastery ★★★★★) |
| `helm` | Geen, Bandana | Standaard (Niv. 2), Open (Niv. 4), Hopliet (Niv. 8), Kroon (Niv. 10) |
| `schild` | Geen | Rond (Niv. 3), Puntig (Niv. 3), Metaal Rond (Niv. 6), Metaal Puntig (Niv. 6) |
| `wapen` | Knuppel, Hooivork | Zwaard (Niv. 2), Speer (Niv. 2), Boog (Niv. 4), Staf (Niv. 4) |
| `haar` | Kort, Lang, Kaal | Wild (Niv. 5), Vlecht/Middel (Niv. 6), Knot/Hanekam (Niv. 7) |
| `haarkleur` | Blond, Bruin, Zwart, Grijs, Wit, Rood | Blauw, Groen (beide Niv. 8) |
| `baard` (Gezichtshaar) | Geen, Snor, Baard, Baard en snor | Sik en snor (Niv. 7) |
| `cape` | Geen | Kort (Niv. 5), Lang (Niv. 7), Engelen-/Duivels-/Vlindervleugels (elk Legioenster ★1) |
| `capekleur` | 6 kleuren | — |
| `victoryAnim` (Overwinningsanimatie) | Juichen | Zwaard heffen (Niv. 5) |
| `extra` | Geen | 7 cosmetische opties, elk met munten (60–200) |
| `legendary` (Legendarische strijder) | Geen | Achilles/Ajax (500 munten), Odysseus/Aeneas (600 munten) — zie [M8: Legendarische bonussen](#overzicht-configuratietabellen-battle-datajs) |
| `prestige` (Legioensglans) | Geen | 7 gouden herkleuringen, elk bij het voltooien van één volledige eerbewijs-categorie (`achCategory`) |

De avatar wordt gerenderd als inline SVG via `bmAvatarSVG(av, size)`. Backward-compat: pre-M6 string-avatars worden via `bmAvatarMerge()` omgezet naar het nieuwe objectformaat.

Opgeslagen in `/identities/{klas}/{code}/avatar` (object).

#### Identiteitsonderdelen zijn nooit ontgrendelbaar (2026-08-28)

`huid`, `oogkleur`, `haarkleur` en `borstband` hebben bewust géén `requires`:
dat is hoe een leerling eruitziet, niet iets om te verdienen. (Blauw, groen en
**oranje** haar blijven wél op niveau 8 — dat zijn fantasiekleuren, geen
identiteit; oranje is feller dan een natuurlijke haarkleur.)
Ze staan alle vier ook in `SP_AVATAR_FREE_PARTS` (`certamen/singleplayer-data.js`),
zodat Chronica Classica ze vanaf de proloog vrijgeeft — daar geldt de
niveau-eis dus niet, net zomin als voor blauw en groen.

#### Rood haar vraagt een kleurmatrix, geen `hue-rotate`

De haarsprites zijn blond en elke haarkleur is een CSS-filter erover
(`BM_HAARKLEUR_FILTER`). Voor rood werkt dat niet: de lichtste pixels in het
blonde haar hebben nauwelijks tint om te draaien, dus die bleven grijs en het
geheel bleef **oranje** — precies wat er jarenlang onder de naam "Rood" stond,
terwijl het kleurbolletje in de editor een echte roodtint liet zien.

Rood gebruikt daarom `url(#haar-rood)`: een `feColorMatrix` (inline SVG in
`index.html`, buiten `#app` omdat `H()` de inhoud daarvan vervangt). De
coëfficiënten zijn met kleinste kwadraten gepast op 4400 echte haar- en
baardpixels uit negen sprites, met als doel "zelfde lichtheid, tint 6°,
verzadiging 0,65". Gemiddelde afwijking 3,3 per kanaal, tegen 23 voor de beste
CSS-filterketen die een zoektocht over 11 varianten opleverde.

Het oude oranje is niet verdwenen: dat is nu de aparte optie **Oranje**.
`color-interpolation-filters="sRGB"` op de filter is nodig — SVG rekent
standaard in linearRGB, en daar is de matrix niet op gepast.

#### `geslacht` vervallen → losse `borstband`

Tot 2026-08-28 koos `geslacht` (Man/Vrouw) een compleet andere lichaamssprite
(`base_*_female.png`). Een pixelvergelijking liet zien dat die sprites alleen
in de **borstband** verschilden — silhouet, houding en schaduwen waren identiek,
en wat op wimpers leek was enkel een iets fellere blauwe iris. De band is er
daarom als eigen laag uit gelicht en is nu een losse schakelaar, zodat elke
combinatie van huidtint, oogkleur en band kan.

`bmAvatarMigrate(a, saved)` (`certamen/battle.js`) zet oude profielen om:
`geslacht:"vrouw"` zonder eigen `borstband` wordt `borstband:"aan"`. De functie
krijgt bewust óók de rúwe opgeslagen avatar mee, want de defaults vullen
`borstband` altijd in — aan het samengevoegde object alleen kun je niet meer
zien of de speler er ooit zelf iets voor koos. `spAvatarMerge()`
(`certamen/singleplayer.js`) roept dezelfde functie aan.

#### De sprites zijn gegenereerd, niet getekend

`certamen/tools/gen_sprites.js` maakt de zes lichamen, zes ooglagen en de
borstband uit één bron: `assets/sprites/base_light.png`. Dat kan omdat
`base_dark.png` een exacte palet-omwisseling van `base_light.png` bleek (zes
huidkleuren, al het andere byte-identiek) en de iris uit precies twee
paletkleuren bestaat. `licht` en `donker` komen er pixelgelijk aan de oude
sprites uit, dus bestaande avatars veranderen niet van uiterlijk.

Draai `node tools/gen_sprites.js` vanuit `certamen/` en verhoog daarna
`SPRITE_VER` in `battle.js`. `base_light.png` en `base_light_female.png` blijven
in de map staan als bron voor de generator; het spel laadt ze niet meer.

Laagvolgorde met de nieuwe lagen: cape → wapen → base → **ogen** →
**borstband** → haar → pantser → baard → schild → helm. De band zit dus onder
de wapenrusting en is alleen zichtbaar bij vodden of een mantel.

### XP en niveaus (1–10)

XP-winst per gevecht (`bmAwardBattle()`, `certamen/battle.js`):

| Situatie | XP |
|---|---|
| Per correct antwoord | +2 |
| Deelname (vast, ongeacht resultaat) | +5 |
| Per beantwoorde ronde | +1 |
| Gewonnen als team | +15 |
| Scholar (≥90% correct, min. 5 vragen) | +8 |

**Korting bij een door een leerling zelf gehost gevecht (nieuw, 2026-09-11).**
Zonder controle kon een leerling XP "boeren" door zelf onbeperkt Battle Mode/
Boss Battle-gevechten te hosten (`ROLE="host"` is voor iedereen bereikbaar,
niet alleen docenten — er was geen enkele registratie van wie een kamer
aanmaakte). `bmCreateRoom()` zet nu `meta.hostedByTeacher` op basis van
`teacherNet().isTeacherLoggedIn()` op het moment van aanmaken; `bmAwardBattle()`
vermenigvuldigt `xpEarned` met `BM_SELF_HOST_XP_MULT` (0.5, richtwaarde) zodra
die vlag `false` is. Munten blijven ongewijzigd. Een Total War-belegering is
hierdoor automatisch nooit gekort: `twStartAttack()` (`certamen/totalwar.js`)
is uitsluitend bereikbaar vanaf het docent-only `SCREENS.totalWarPreview`,
dus `isTeacherLoggedIn()` staat daar altijd al op `true`.

Niveaus en titels staan in `BM_LEVELS` (`certamen/battle-data.js`) — **10
niveaus** (Tiro → Imperator), niet 20. Bij niveau-omhoog worden cosmetics
ontgrendeld; alle ontgrendeling-checks via `bmIsUnlocked(opt, ident)`. Voorbij
niveau 10 loopt XP door als Legioenster-prestige (★, zie `calcPrestige()`/
`xpBarInfo()` in `certamen/core.js`) — dat systeem ontgrendelt onder meer de
drie vleugel-capes hierboven.

### Class Mastery (0–10 sterren, sinds 2026-10-02 per gevecht)

Sterren per klasse komen uit onzichtbare **klasse-XP** (`classHistory/{cls}/mxp`),
tegen de drempels in `BM_MASTERY_TIERS` (`certamen/battle-data.js`), berekend
door `bmCalcMastery()`/`bmMasteryXp()`.

- **Per gevecht, niet per ronde** — de lengte van een gevecht doet er niet toe.
  `bmMasteryXpForBattle()` (aangeroepen in `bmAwardBattle()`, in dezelfde
  transactie als de gewone XP): `(BM_MASTERY_XP.base 10 + win 5) × share × act`,
  met `share` = deel van het gevecht meegemaakt (zelfde als de gewone XP),
  `act` = beantwoorde vragen / (helft van je rondes), max 1. Zonder één antwoord
  0; zelf-gehost × `BM_SELF_HOST_XP_MULT`. Gemiddeld ±12 per gevecht.
- **Exponentiële drempels** `[10, 25, 47, 79, 125, 185, 275, 405, 595, 875]`
  (gaten 10/15/22/32/46 | 60/90/130/190/280): ★5 na ±10 gevechten met
  dezelfde klasse, ★10 na ±73 (sinds 2026-10-08 steiler vanaf ★7).
- **Vroeger** telde `rounds` dubbel (host per ronde in het inmiddels verwijderde
  `bmUpdateMastery()` + speler per gevecht in `bmAwardBattle()`), dus de sterren
  gingen veel te snel. Oude profielen zonder `mxp` krijgen eenmalig
  `rounds / BM_MASTERY_LEGACY_DIV (3)` als startwaarde; `rounds`/`damage`/`healing`
  lopen als statistiek gewoon door.
- Na een gevecht met een nieuwe ster: toast ("Ster n als …", "Meester als …",
  "Prestige ★n/10", "Prestigeklasse!").

- **★★★+**: +1 AP per ronde met die klasse (geschreven als `masteryBonus` op het player-node bij klassekeuze, `bmPickClass()`)
- **★★★★★ — meester (sinds 2026-10-02)**: versterkte passief van die klasse
  (`passive.masterVal`/`masterTiers`/`masterDesc` in `BM_CLASSES`, gelezen via `bmPassiveVal()`;
  host-side via de vlag `masterPassive` op het player-node, client-side via
  `bmMyMaster()` voor AP-kosten en de snel-antwoord-AP):

  | Klasse | Normaal | Meester |
  |---|---|---|
  | Hopliet | +1 AP bij Verdedigen | +2 |
  | Voorvechter | +20% aanvalsschade | +30% |
  | Boogschutter | +1 schade bij aanval | +2 |
  | Cavalerie | +2 AP bij snel correct antwoord | +3 |
  | Priester | +1 heling bij helen | +2 |
  | Bevelvoerder | +1 AP per ronde | +2 |
  | Genie | aanvallen: vijandschild −2 | −3 |
  | Verkenner | basis-abilities −1 AP | ook medium-abilities −1 AP (`masterTiers`; basis kost al het minimum van 1) |

  Daarnaast: cosmetic unlock `kampioen`-wapenrusting (★5 in één willekeurige klasse).
- **★6–★10 — prestige**: blijf je dezelfde klasse spelen, dan "upgraden" de
  vijf sterren één voor één van goud naar paars (`bmStars()`, `BM_PRESTIGE_COLOR`).
  Bij **★10 (`BM_MASTERY_PRESTIGE`) = prestigeklasse** komt per klasse een extra
  `tier:"prestige"`-vaardigheid vrij (in `BM_CLASSES.abilities`, gefilterd via
  `bmClassAbilities(cls, stars)`; host-side alleen met de vlag `prestigeClass`
  op het player-node, gezet in `bmPickClass()`; bots gebruiken hem nooit; telt
  als ultimate voor de CommanderSpectre-animatie):

  | Klasse | Prestige-vaardigheid | AP | Effect |
  |---|---|---|---|
  | Hopliet | Thermopylae | 13 | schild +14 én aanval +8 |
  | Voorvechter | Aristeia | 13 | aanval +20, omzeilt schild |
  | Boogschutter | Pijlen van Apollo | 13 | AoE +14, omzeilt schild |
  | Cavalerie | Charge van Alexander | 13 | aanval +16 én vijandschild −6 |
  | Priester | Hand van Asklepios | 13 | heling +20 én schade +6 |
  | Bevelvoerder | Triumphus | 13 | schild +10, team +3 AP, heling +6 |
  | Genie | Spiegels van Archimedes | 13 | AoE +14 én schild −8 |
  | Verkenner | Teutoburgerwoud | 12 | aanval +15 én schild +5 |

- Alle spelbonussen (★3, ★5 en de ★10-vaardigheid) volgen de docent-schakelaar `masteryBonuses`.

Mastery-voortgang staat in `/identities/{klas}/{code}/classHistory/{cls}`.

### Achievements (92 stuks, 74 daarvan Battle Mode-specifiek)

Alle eerbewijzen staan in één gedeelde `ACHIEVEMENTS_DEF` (`certamen/core.js`)
voor de hele app, niet alleen Battle Mode — verdeeld over de categorieën
(`cat:`) `algemeen` (8), `klassiek` (7), `battle` (8), `mastery` (17,
klasse-mastery ★3/★5 × 8 klassen + grootmeester), `boss` (5), `totalwar` (27,
inclusief de 22 vlaggenschip-eerbewijzen, zie TOTAL_WAR.md §3.7) en `geheim`
(20 verborgen traits, zie [M9](#m9--verborgen-traits-crusader-kings-stijl)).
Battle Mode-specifieke items (`mode:"battle"` — dus zichtbaar op
`battleProfile`) worden gecontroleerd na elk gevecht in
`bmCheckAchievements()`; de rest via het algemene `checkAch()` (core.js),
vanuit elke spelmodus. Opgeslagen als array van id-strings, ofwel
`/identities/{klas}/{code}/achievements` (Battle Mode, cross-device) ofwel
lokaal in `P.achievements` (overige modi, zie M9's architectuurregel).

### Nieuwe schermen

- **`battleProfile`** — niveau, XP-balk, class mastery per klasse, achievement-overzicht
- **`battleAvatarEdit`** — live SVG-preview per onderdeel, vergrendelde opties zichtbaar maar disabled

---

## Skill-trees (gebouwd 2026-10-05, live voor iedereen sinds 2026-10-06)

Per klasse een skill-tree die de klassebeheersing vervangt als bron van
spelvoordeel. Volledig ontwerp per knooppunt: `certamen/skilltree-data.js`
(commentaarblokken per klasse). Balans: `certamen/tools/skilltree-balance.js`
(simulatie, geijkt op het echte Cycloop-gevecht) + `-report.md`.

**Structuur.** ★1–4: per ster een keuze A/B; 3–4× A of B = dat pad, 2/2 =
hybride pad (16 + 8 hybride paden). ★5: het bestaande meesterpassief (geen
keuze). ★6–9: per pad een keuze a/b (hybride kiest tussen A.a en B.a). ★10:
keuze tussen twee prestige-varianten (vervangt de oude `tier:"prestige"`-
vaardigheid). De oude ★3-bonus (+1 AP per ronde) vervalt als de skill-trees
meedoen. Alles volgt de docent-schakelaar `masteryBonuses`.

**Bestanden.**
- `skilltree-data.js` — `BM_SKILLTREES` (8 bomen), `skilltreePathOf()`,
  `skilltreeOptionsFor()`, iconprompts (`SKILLTREE_ICON_PROMPT`; iconen in
  `assets/skills/<node>.png`, plaatshouder-glyph zolang ze ontbreken).
- `skilltree.js` — scherm `SCREENS.skillTree` (tempel-achtergrond, tooltips),
  opslag in `identities/{klas}/{lid}/skillTrees/{cls}/picks`, gratis respec
  behalve tijdens een lopend gevecht (`bmRoomPlaying()`), beheerder-
  schakelaar `config/skillTrees/enabled` — standaard aan; alleen `enabled:false` is een noodrem (rules: iedereen leest, alleen admin
  schrijft). Toegang: Mijn profiel (Class Mastery-tegels) en de knop
  "🌳 Skill-tree" per klasse in de lobby.
  De FAQ-sectie "🌳 Skill-trees" sluit af met "De klassen en hun paden"
  (`bmFaqSkillPathsHTML()`): per klasse de drie paden met hun korte
  `desc` uit `BM_SKILLTREES.paths` — data-gedreven, dus een nieuwe
  omschrijving van een pad hoeft alleen in `skilltree-data.js` te veranderen.
  Onder de boom: "Acties in het gevecht" (`bmStActionsRender`/`bmStAbilityStats`)
  — alle vaardigheden met de vaste boombonussen in het getal doorgerekend
  (spiegelt `bmCalcAbilityEffect`/`bmGetAbilityCost` + `bmStApplyEffect`/
  `bmStCost`); voorwaardelijke knooppunten als regel per kaart, de rest onder
  "Altijd actief uit je boom". Pas dit mee aan bij nieuwe ability_mod-velden.
- `skilltree-engine.js` — effecten in het gevecht, alleen actief als de kamer
  met `BM_META.skillTrees` is aangemaakt (gezet in de room-meta zolang de
  schakelaar aanstaat). Aanhaakpunten in `battle.js`: `bmPickClass` (stuurt
  `players/{pid}/st` = gekozen knooppunten mee), `bmGetAbilityCost` (4e param
  speler), `bmCalcAbilityEffect` → `bmStApplyEffect`, `bmResolve` (teamstaat
  `rooms/{code}/st`, `bmStAfterPass1`, `bmStTeamBE`, `bmStAbsorb`,
  `bmStBossHit`, `bmStFinishRound`), `bmDistributeQs` (`bmStRoundSelfBonus`,
  `bmStRoundTeamGifts`), `bmFinishAnswer` (snel-drempel, foutboete, reeksen,
  "moeilijk woord").

**Nieuwe mechanismen.** Merkteken (sterkste telt, max. per ronde), vloek
(vlak in PvP; tegen bazen een % van de gewone baasklap, nooit maaltijd/
Enrage/het extra van Hydra-koppen), muur (eigen stenen HP-balk na het
rondeschild, vangt ook baasklappen op, telt níet mee voor het schild tegen
maaltijd/Enrage, plafond 12), val, werktuigen (vuren alleen als de eigenaar
goed antwoordt), sabotage in lagen van de Saboteur (schild → muur →
werktuigen → doorwerken), heling over tijd (`stS.hot` = lijst {a,l}: Ambrosia
laat Godenvuur direct 4 minder helen maar +4 in de 2 rondes erna; de
Priester-knooppunten Zegenstroom, Lichtmantel en Gemeenschap staan in
`skilltree-data.js`/`skilltree-engine.js` en in de balanssimulatie), een
team-schadebonus (`ctx.team[t].rally`: Aanvalsbevel en Victoria van de
Aanvoerder), geblokkeerde schade die heelt (Herstelde Linie, Falanx), Menos
dat het team beschermt (Heldenschild, Aristeia), een vloek na een Aanloop-aanval
(Schokgolf, Cavalerie) en AP voor de zwakste teamgenoot na een snel antwoord
(Koerierdienst). In beeld: muur-balk/val/vloek onder de legerbalk
(`bmStTeamExtrasHTML`), palissade-stadia `assets/bosses/palissade_midden_1-3.png`
tussen de legers en werktuigen achter het eigen leger (`bmStRenderField`).

**Baasschaal.** Met skill-trees aan groeien baas-HP en -klap +3% per
gemiddelde ster van de klas (zie BOSS_BATTLE.md §2).

**Ontwerpregel (2026-10-07).** Elke klasse heeft minstens twee dimensies
(niet alleen "meer schild", "meer schade" of "meer heling"), elke
specialisatie heeft een eigen niche waarin hij de hybride én de andere
specialisatie verslaat, en de twee prestige-varianten verschillen van profiel
(niet één die in alle scenario's wint). Controleer dat met
`ONLY_CLASS=<klasse> node certamen/tools/skilltree-balance.js 150` na elke
wijziging van een boom.

**Getest** (2026-10-05, met een nagebootste Firebase): rondes Team-vs-Team en
Cycloop met de echte `bmResolve`; met skill-trees uit is het gedrag gelijk
aan vroeger.

## M7 — Docent-dashboard & Analytics ✅

### Setup-scherm (< 30 sec)

Twee zones:
1. **Snelle instellingen** (altijd zichtbaar): factie/thema, antwoordtijd, knop "Gevecht aanmaken"
2. **Geavanceerde instellingen** (inklapbaar via `BM_ADV_OPEN`): legersterkte, adaptief leren, combo's, mastery-bonussen, animaties, geluidseffecten

### Teams verdelen in de lobby

Naast het ⇄-knopje kun je leerlingen **slepen** tussen de twee teamkolommen
(`bmDragStart`/`bmDragOver`/`bmDropTeam` in `certamen/battle.js`, `bmSetTeam()` schrijft
`players/{pid}/team`). Bij een hele klas is dat een stuk sneller dan per leerling
klikken. Het knopje blijft bestaan: HTML5-slepen werkt niet op een aanraakscherm, dus
op een tablet is dat nog steeds de enige weg.

### Live dashboard (`battleHostGame`)

- **Avatar-kaarten** (`.bm-pcard`): inline SVG-avatar + naam + klasse per speler, in
  **twee teamkolommen** (`.bm-pteam`, team A links / team B rechts — zelfde volgorde als
  op het slagveld erboven). Boss Battle heeft één team en dus één brede rij.
- **Schermindeling bij een volle klas**: het spelersgrid is begrensd op 26 vh en scrollt
  zelf; `#bmField` heeft binnen `.bm-host-wrap` een `min-height` van 34 vh. Zonder die twee
  drukte een klas van 36 het slagveld tot een streepje samen. Vanaf 20 spelers krijgt het
  grid `.bm-dense` (kleinere kaartjes; de ⇄/✕-knopjes verschijnen dan pas bij hover),
  vanaf 25 spelers worden ook de avatar-iconen kleiner.
- **Spelersaantal per team** (`.bm-hp-cnt`): naast elke teamnaam in de HP-balk, en in
  compacte vorm ook op het spelerscherm. Maakt meteen zichtbaar waarom de twee
  legersterktes verschillen — die schalen met het aantal tegenstanders (`bmTeamHP`).
  De spelers-listener werkt de balken nu ook bij, niet alleen de teams-listener.
- **Spelcode** (`.bm-cb-code`): blijft tijdens het gevecht linksboven staan, zodat een
  leerling die te laat is of eruit vloog alsnog kan instappen. `bmDoJoin()` stond dat al
  toe (late join → kleinste team, huidige ronde overslaan); alleen was de code nergens
  meer te zien zodra het gevecht liep.
- **Late instappers in balans** (`bmHostBalanceLate()`, begin van elke `bmResolve()`): een speler
  zonder team komt in het team met de minste leden (gelijk aantal → team A; Boss Battle blijft
  altijd team A). Daarna wordt de legersterkte opnieuw met `bmTeamHP()` berekend en de HP van
  beide legers evenredig bijgesteld (gezondheid-percentage blijft staan, alleen de schaal
  verandert). De host krijgt een toast "Teams in balans".
- **Statuspunt** (`.bm-pdot`): groen = antwoord gegeven · goud = actie vergrendeld · grijs = wacht
- **Participatiebalk**: visuele voortgangsbalk + "X/Y (Z%)" teller
- **Controlepaneel** (host-only):
  - ⏸ Pauzeer / ▶ Hervatten — bevriest deadline in Firebase, herstelt resterende tijd
  - ⏭ Sla ronde over — roept `bmDistributeQs(n+1)` aan
  - 🔄 Vervang vraag — nieuwe vraagdistributie voor dezelfde rondenummering
  - ↩ Herstart ronde — reset `answeredRound` + `lockedAction` van alle spelers, nieuwe deadline
  - ✕ Beëindig gevecht

### Award-ceremony (`battleHostAwards`)

Sequentieel onthullen (~3,5s per kaart) met `bmNextAward()`:
1. Winnaar-overlay (animatie)
2. Zes awards berekend via `bmComputeAwards(players, log)` — elk met een eigen
   `icon` uit de app-iconenset (`iconSVG`), zodat ze in huisstijl staan en niet
   afhangen van de emoji-font van een toestel. `bmAwardIcon()` valt terug op het
   emoji-veld voor eerbewijzen die (nog) geen icoon hebben:
   - ⚔️ Meeste Schade — hoogste `damage`
   - 🛡️ Beste Verdediger — meeste schild-events in log
   - 💚 Beste Support — hoogste `healing`
   - 📚 Scholar — hoogste correctheid (min. 3 vragen)
   - ⚡ Snelste Denker — laagste gemiddelde responstijd (min. 2 rondes)
   - 🤝 Beste Teamspeler — meeste combo-participaties (via `pids` in log-events)
3. **Erepodium** (`bmRenderPodium()`) — daarna komen alle eerbewijzen nóg een keer
   samen in beeld, met de winnaar erboven en de **totaalscore van de klas** eronder:
   hoeveel woorden er samen goed vertaald zijn (het grote getal), het percentage juist,
   het aantal vragen, rondes en spelers, en de opgetelde schade/heling/schild.
   Dit scherm blijft staan — géén timer die doorspringt. De ceremonie toont elk
   eerbewijs maar 3,5 seconde; wie even niet keek miste zijn eigen naam, en juist die
   leerling moet 'm alsnog kunnen zien. De knop "Volgende" verandert hier in
   "Klassenoverzicht" en "Sla over" verdwijnt.
4. Doorsturen naar Analytics

Data-flow: `BM_PLAYERS` wordt bewaard als `BM_AWARD_DATA` vóór `cleanup()`. Log wordt async opgehaald uit `/rooms/{code}/log`.

### Handmatig beëindigen loopt door dezelfde afronding

"✕ Beëindig" sprong vroeger regelrecht naar het hoofdmenu én wiste de kamer. Een
docent die halverwege stopte — les afgelopen, of gewoon genoeg gespeeld — zag daardoor
nooit wie er goed had gespeeld. `bmEndGame()` schrijft nu alleen
`status:"finished"` + `winner:"_stopped"` en roept `bmHostResult()` aan, dus een
handmatig einde krijgt dezelfde afronding als een gewonnen gevecht: eerbewijzen,
erepodium, klasscore en statistieken. De ceremonie en het podium tonen bij
`_stopped` "Gevecht gestopt" in plaats van een winnaar; `bmComputeAwards()` levert
gewoon minder winnaars op als er weinig gespeeld is.

**Kamer opruimen verplaatst.** De kamer werd 5 seconden na het einde gewist — ook bij
een normaal einde. Dat botste met twee dingen die er later bij kwamen: de
award-ceremonie en de statistieken lezen `rooms/{code}/log`, en "Nieuw gevecht —
zelfde spelers" heeft de `players`-tak nodig. Opruimen gebeurt daarom in
`bmHostFinish()`, als de docent de nabespreking verlaat (de terugpijl of de knop
"Afsluiten — kamer sluiten" op het statistiekenscherm).

### Automatisch terug naar het gevecht bij "Start" (kamer-wachter, sinds 2026-10-05)

De statusluisteraars van lobby, gevecht en resultaatscherm horen bij dat
scherm en worden door `cleanup()` opgeruimd zodra een leerling ergens anders
heen gaat. Wie in de lobby even zijn avatar of profiel opende, miste daardoor
de start. Nu draait er per leerling een **kamer-wachter** (`bmRoomWatchStart()`
in `battle.js`) die buiten `cleanup()`/`BM_UNSUBS` valt: zodra
`state/status` op `"playing"` springt en de leerling niet op een kamerscherm
staat (`BM_ROOM_SCREENS`), haalt `bmRoomPullIn()` hem terug via `bmRejoin()`.
Een open avatar-ontwerp (`BM_AV_EDIT`) wordt eerst bewaard.
- Start bij `bmDoJoin()` en `bmRejoin()`; na herladen opnieuw via
  `bmRoomWatchResume()` (index.html-init, leest `sessionStorage.bm_session`).
  Loopt het gevecht al, dan gaat de leerling er meteen weer in.
- Wie zelf weggaat (terugknop → `bmLeave()`) krijgt `left:true` in
  `bm_session` en wordt niet teruggetrokken; "Heraansluiten" wist die vlag.
- Ook bij het **einde** (`status` → `"finished"`): wie dan niet op een
  kamerscherm staat, gaat via `bmRoomShowResult()` naar `battleResult`, waar
  `bmAwardBattle()` de XP/munten/klasse-XP uitkeert. Zonder dit liep een
  leerling die op dat moment in profiel/avatar/skill-tree zat zijn beloning
  mis (gevonden in het proefgevecht van 2026-10-06).
- De avatar-knop in de lobby keert na opslaan terug naar de lobby
  (`BM_AV_RETURN`), niet naar het profiel.

### Nieuw gevecht met dezelfde spelers (`bmNewMatchSamePlayers()`)

Zowel het award- als het analytics-scherm heeft een knop **"↻ Nieuw gevecht — zelfde
spelers"**. Die hergebruikt dezelfde kamer en dezelfde `players`-tak: alleen de
wedstrijdgegevens (`state`, `log`, `boss`, `teams` en per speler `be`/`correct`/`wrong`/
`damage`/`healing`/`answeredRound`/`lockedAction`/`currentQ`/`missed`/`inspired` plus de
heldenmodus-velden) worden gewist, en `state/status` gaat terug naar `"lobby"`. Naam,
avatar, eretitel, team, klasse, mastery- en traitvlaggen blijven staan.

**XP-guard: per gevecht, niet per kamer.** `bmAwardBattle()` gebruikt een
`sessionStorage`-sleutel om te voorkomen dat XP en munten dubbel worden bijgeschreven.
Die sleutel stond op de spelcode — maar omdat een rematch de kamer (en dus de code)
hergebruikt, kreeg vanaf het tweede gevecht in dezelfde kamer niemand nog XP of munten.
`bmDistributeQs()` schrijft daarom bij ronde 1 van elk gevecht een verse
`state/matchId`, en de guard heet nu `bm_award_{code}_{matchId}`. Ontbreekt `matchId`
(kamer van vóór deze wijziging), dan valt hij terug op de oude sleutel.

Twee dingen die daarbij horen: `bmAwardBattle()` legt de eigen cijfers (goed/fout,
schade, heling, winst) vast **vóór** zijn eerste `await`, zodat een snelle
`bmResetMatchLocals()` de uitkering niet halverwege op nul zet; en `battleResult` toont
nu altijd een regel — ook als er niets is bijgeschreven — in plaats van een leeg vak.

### Later instappen: XP naar rato

`bmDoJoin()` schrijft `joinRound` op het player-node (1 = vanaf het begin). `bmAwardBattle()`
rekent daaruit een **aandeel** uit: `(rondes − joinRound + 1) / rondes`. De drie vaste
bonussen (deelname +5, winst +15, scholar +8 XP; 3 + 10 munten) worden met dat aandeel
vermenigvuldigd; wat een leerling zélf deed (+2 per goed antwoord, +1 per beantwoorde
vraag) telt onverkort mee. Zonder dat onderscheid leverde instappen in de laatste ronde
van een gewonnen gevecht evenveel op als het hele gevecht meespelen.

Ter illustratie, bij een gevecht van 10 rondes met 8 goed en 2 fout:

| Situatie | Aandeel | XP | Munten |
|---|---|---|---|
| Hele gevecht, gewonnen | 1,0 | 46 | 13 |
| Hele gevecht, verloren | 1,0 | 31 | 3 |
| Instap ronde 8, gewonnen (2 goed, 1 fout) | 0,3 | 13 | 4 |
| Instap laatste ronde, gewonnen (1 goed) | 0,1 | 5 | 1 |

Er is altijd een ondergrens van 1 XP en 1 munt, zodat instappen nooit helemáál niets
oplevert. Het resultaatscherm legt de aftrek uit zodra het aandeel onder 1 ligt.

### XP-winst in beeld (`bmRenderXpGain()`)

Het resultaatscherm laat de winst zien als **huidig + verdiend = nieuw totaal**, met
oplopende getallen (`bmCountTo()`), een XP-balk die meegroeit en — bij een niveau-
omhoog — eerst volloopt, terugspringt en verder telt op het nieuwe niveau. Daarna
verschijnen de niveau-melding, nieuwe eerbewijzen en een eventuele legendarische bonus.

Dat is niet alleen mooi: het is de reden dát leerlingen op het scherm blijven. Zolang
`bmAwardBattle()` loopt staat er "Je XP en {munten} worden bijgeschreven… blijf even op
dit scherm", en zijn de twee wegklik-knoppen **disabled**. Ze gaan open zodra de
uitkering rond is, maar op zijn vroegst na `BM_RESULT_MIN_MS` (3 s) — het bijschrijven
duurt meestal minder dan een seconde, en zonder die ondergrens klikte een snelle
leerling door vóórdat hij zijn eigen winst had zien oplopen (de animatie loopt ~1,8 s).
Een vangnet-timer opent ze na 6 seconden hoe dan ook, zodat niemand opgesloten raakt
als het netwerk hapert. `bmAwardBattle()`
levert daarvoor `oldXp`/`newXp` en `oldCoins`/`newCoins` mee terug. Met
`meta.animations:false` verschijnen alle eindwaarden meteen, zonder tellen.

`battlePlayerGame` vangt de status `"lobby"` ook zelf op, voor het geval een toestel de
tussenliggende `"finished"`-stand mist (netwerkhikje, scherm op slot): dan blijft het
niet hangen zonder vragen. Dat toestel loopt de XP van dat ene gevecht wel mis — de
uitkering is client-side en hangt aan het resultaatscherm.

Aan de leerlingkant luistert `SCREENS.battleResult` op `state/status`: springt die terug
naar `"lobby"` (of meteen naar `"playing"`), dan gaat de leerling vanzelf terug naar de
lobby van dezelfde kamer — **zonder opnieuw in te loggen**. `bmResetMatchLocals()` zet
daarbij de lokale per-gevecht-tellers op nul. Voorheen verliet de docent de kamer na
afloop en moest de hele klas spelcode + leerlingcode opnieuw invoeren.

### Analytics (`battleHostAnalytics`)

**Klas-tab:**
- SVG lijndiagram HP-verloop per ronde (`bmHPChart`) — geen externe libraries
- Gemiddelde accuratesse klasse
- Top 5 gemiste woorden (opgeteld over alle spelers, uit `player.missed`)

**Leerlingen-tab:**
- Tabel standaard gesorteerd op accuratesse; klikbaar voor detailpopup
- Sorteerbaar via de kolomkoppen Goed% / Bijdr. / Actief (`BM_ANALYTICS_SORT`:
  `"acc"`/`"contrib"`/`"act"`, sinds 2026-09-30); actieve kop goud met ▼, altijd
  aflopend. Bij gelijke stand beslist Actief (bij Goed%) of Goed% (bij de andere
  twee); leerlingen zonder antwoorden staan bij Goed% onderaan. De statkolommen
  met balkjes zijn bewust niet sorteerbaar. De keuze blijft staan tot de pagina
  herladen wordt.
- "Actief" = goed + fout = aantal rondes waarin de leerling antwoordde (max. één
  antwoord per ronde; een antwoord betekent niet per se een actie — fout kost AP,
  en zonder genoeg AP of zonder gekozen vaardigheid valt er niets). Getoond als
  `x/totaal` (sinds 2026-09-30); totaal = aantal afgehandelde rondes in de log,
  of het hoogste aantal antwoorden als dat hoger is (handmatig gestopt midden in
  een ronde). Laatkomers tellen dus mee tegen het totaal van het hele gevecht.
- Kolommen Goed% / Bijdr. / Actief (platte getallen), met rechts daarvan
  RPG-achtige statkolommen met vollopende balkjes (sinds 2026-09-30):
  ⚔️ Schade (`damage`), 💚 Healing (`healing`), 🛡️ Schild (`shielding`),
  🤝 Combo (sinds 2026-10-02; zichtbaar in Team vs Team én Boss Battle zodra combo's in de instellingen aanstaan, ook bij 0 combo's — aantal combo's als
  balk, eronder het gedeelde effect, bv. "⚔️6 🛡️6"; berekend door
  `bmComboStats()` uit de `combo`-events in de log. Combo-effecten gaan in
  `bmResolve()` rechtstreeks naar het team en tellen bij géén van beide spelers
  mee in Schade/Schild/Healing/Bijdr.; in deze kolom krijgen beide partners het
  volledige gedeelde effect op hun naam),
  🎯 Handlangers (`minionDamage`, alleen Boss Battle en alleen als er
  handlangers waren), 🔥 Reeks (`bestCorrectStreak`) en ⚡ Snelheid
  (gem. responstijd). Elke balk is relatief t.o.v. de beste leerling in die
  kolom (die krijgt een volle balk + gouden getal); bij Snelheid is dat
  omgekeerd — snelste = volle balk. Goed% heeft ook een balk, maar absoluut
  (balk = het percentage zelf; groen ≥80%, goud ≥55%, anders rood). De tabel scrollt horizontaal op smalle
  schermen. `bestCorrectStreak` wordt daarvoor nu in álle modi bijgehouden
  (was alleen Boss Battle), en "↻ Nieuw gevecht — zelfde spelers" zet
  streak-, responstijd-, `minionDamage`- en `chainCount`-velden weer op nul
  (liepen voorheen door naar het volgende gevecht).
- Detailpopup: avatar, accuratesse, gem. responstijd, schade, healing, combo's
  (sinds 2026-10-02: per combo + partner hoe vaak, met het gedeelde effect, uit
  de `combo`-events in de log; sectie verborgen als combo's uitstaan), top-5
  gemiste woorden

**Handleiding/FAQ** (`SCREENS.battleFAQ`): de sectie "Combo-aanvallen" legt uit hoe combo's na afloop
meetellen (eigen kolom, niet in Schade/Schild/Healing), en "Voor docenten" beschrijft het Klassenoverzicht
(kolommen, sorteren, Actief x/totaal, balkjes, detailpopup, CSV). Bijwerken bij elke wijziging hierboven.

**CSV-export** via `bmExportCSV()` (SheetJS) — kolommen: Naam, Klas, Klasse, Goed%, Goed, Fout, Gemiste woorden, Schade, Healing, Rondes actief, Rondes totaal, Combo's, Combo-schade/-schild/-healing (gedeeld) (zelfde totaal als "Actief x/totaal" in de tabel; bewust als aparte getalkolom, want Excel leest tekst als "5/12" als datum).

### Datamodel-uitbreidingen (M7)

Nieuw per player-node in Firebase:
- `missed/{wordKey}/c` — aantal keer fout
- `missed/{wordKey}/p` — originele Latijnse/Griekse vorm
- `missed/{wordKey}/a` — correct antwoord
- `totalResponseMs` — cumulatieve responstijd in ms
- `respondCount` — aantal rondes beantwoord

Nieuw per log-entry:
- `participants` — aantal spelers dat de ronde beantwoordde
- `events[].pids` — array van PIDs bij combo-events

---

## M8 — Modularisering & Architectuurhaken ✅

### Definitieve bestandsstructuur

Sindsdien verder gesplitst — dit is de actuele structuur (regelaantallen zijn
momentopnames, groeien mee; `certamen/vocab.js` en de Total War-bestanden
staan hier niet in, zie het bestandsoverzicht in [CLAUDE.md](CLAUDE.md) resp.
TOTAL_WAR.md voor die):

```
certamen/
  index.html      HTML-skelet, CSS (incl. eerbewijs-pop-up), Firebase-config, CDN-tags, init-script (774 regels)
  core.js         Helpers, ACHIEVEMENTS_DEF, profiel (P), iconen, geluid, toast/eerbewijs-pop-up, router (637 regels)
  net.js          Firebase-init, FBNet, DemoNet, Net=null                                              (429 regels)
  games.js        Touwtrekken, Marathon, Snelvuur, docentenportaal — host- en speler-schermen           (1377 regels)
  battle-data.js  Battle Mode-configuratietabellen (zie hieronder) — puur data, geen logica              (365 regels)
  bossbattle.js   Boss Battle-presets + scripted baas-resolutie (bmBossResolveTick, zie BOSS_BATTLE.md) (263 regels)
  battle-motion.js BattleMotion state machine (avatar-aanvalsanimaties, hergebruikt door Training Mode)  (201 regels)
  battle.js       Battle Mode/Boss Battle-logica + alle schermen, War Mode-hooks                        (3634 regels)
```

Laadvolgorde in index.html: `Firebase CDN → core.js → net.js → games.js → battle-data.js → bossbattle.js → battle-motion.js → battle.js → map/provinces.js → totalwar.js → training.js → freepractice.js → init`.

Alle globale variabelen zijn gedefinieerd in core.js (SCREENS, go, cleanup, DRAFT, P, etc.) en zijn beschikbaar in alle modules die daarna laden.

### Overzicht configuratietabellen (battle-data.js)

| Tabel | Variabele | Inhoud |
|---|---|---|
| Klassen | `BM_CLASSES` | 8 klassen, elk met passive (+ meesterversie) + 5 abilities + 1 prestige-ability (★10) |
| Synergieën | `BM_SYNERGY` | Teambonus bij specifieke klassencombinatie |
| Combo-abilities | `BM_COMBOS` | 7 combo's: vereisen 2 klassen + teamgenoot |
| Facties/Thema's | `BM_FACTIONS` | 6 facties (zie §Facties hierboven) + CSS-vars |
| Avatar-onderdelen | `BM_AVATAR_PARTS` | 15 secties, ontgrendelbaar via niveau/mastery/prestige/munten (zie M6) |
| Legendarische bonussen | `BM_LEGENDARY_BONUS` | 4 legendarische strijders, elk met een vaste %-gevechtsbonus |
| Eenmalige trait-munten | `TRAIT_COIN_BONUS` | Munten-bonus bij het ontgrendelen van bepaalde M9-traits |
| Niveaudrempels | `BM_LEVELS` | 10 niveaus (Tiro–Imperator), XP-drempel + titel per niveau |
| Mastery-tiers | `BM_MASTERY_TIERS`, `BM_MASTERY_XP`, `BM_MASTERY_PRESTIGE` | 10 klasse-XP-drempels (★1–★5 + prestige ★6–★10), XP per gevecht, prestige-ster |

Eerbewijzen (`ACHIEVEMENTS_DEF`, 92 stuks) staan **niet** in battle-data.js
maar in `certamen/core.js` — gedeeld met alle spelmodi, zie M6/M9 hierboven.

### Bekende beperkingen

- **Battle Mode vereist Firebase.** De drie bestaande modi werken ook in oefenmodus (DemoNet).
- **Host-autoritair patroon.** Alle HP-mutaties gaan via de hostbrowser. Bij host-disconnect stopt het gevecht.
- **Adaptief leren blijft sessie-lokaal.** Gemiste woorden komen vaker terug via gewicht in `bmPersonalPool()`, en sinds de vervalteller (`missed/{woord}/due`, geschreven in `bmAnswer()`) pas ná een oplopend aantal rondes (1/2/3+) weer extra gewicht geeft, is er nu ook echte spreiding bínnen één gevecht — maar het register verdwijnt nog steeds bij het verlaten van de kamer, geen persistentie over gevechten heen.
- **Geen woord kort na elkaar (sinds 2026-09-30).** `bmDistributeQs()` trekt per speler via `makeQuestion(pool, null, POOL, "bm:"+pid)` / `vfqMake*Question(pool, "bm:"+pid)`, dat de Certamen-brede anti-herhaling `pickFresh()` (`certamen/core.js`) gebruikt: de laatst gevraagde woorden van díe speler (venster = helft van het aantal unieke woorden in de pool, max. 15) worden uit de trekking gehouden. Geldt voor Battle Mode, Boss Battle en Total War-belegeringen, en in dezelfde vorm voor de kernspellen, Vrij Oefenen, Training Mode en Chronica's RACE. Gemiste woorden komen via het adaptieve gewicht nog steeds vaker terug, alleen niet meteen. Het geheugen leeft host-side, dus verdwijnt bij herladen van het docentscherm.
- **Moeilijke woorden over sessies heen (sinds 2026-09-30, alle Certamen-modi).** `hwNote(q, ok)` (`certamen/core.js`) houdt per leerling een score per woord bij (fout +2, goed −1, max. 6; bij 0 valt het woord weg; max. 150 woorden, de laagste scores vallen eerst af). Opslag bij een gekoppelde leerling in `identities/{klas}/{lid}/hardWords/{sleutel}` (+ lokaal gespiegeld in de identiteit, dus mee over toestellen), anders in localStorage `certamen_hard_words`. Sleutels komen uit `recentKeyOf()` (`w:<lemma>` of `v:<taal>:<vorm>`, Firebase-veilig); elke vraag draagt die als `q.key`. `pickFresh()` trekt met kans min(`HW_SHARE` = 15%, aantal moeilijke woorden × `HW_SHARE_PER_WORD` = 0,75%; sinds 2026-12-15, eerder vast 30% waardoor een volle lijst de rest van de pool verdrong) uit de moeilijke woorden die in de huidige pool zitten (gewogen naar score) — onafhankelijk van poolgrootte merkbaar vaker, maar nooit binnen het recent-venster. Voor de speler op het eigen toestel krijgen woorden die nog nooit (gewicht +5) of één keer (+2,5) gevraagd zijn voorrang in de gewone trekking (teller 0/1/2+ in localStorage `certamen_seen_{klas}_{lid}`, `seenMap()`/`seenNote()` in core.js). In Battle/Boss/Total War trekt de docent-host de vragen, dus geeft de leerling zijn kaart mee als `players/{pid}/hard` (bij `bmDoJoin`/`bmRejoin`, en per antwoord bijgewerkt in `bmFinishAnswer`); `bmDistributeQs()` gebruikt die alleen als **Adaptief leren** aanstaat. Geen rules-wijziging nodig: `identities/{klas}/{lid}` is al schrijfbaar voor de leerling, `rooms` volledig open. De leerling-hint "🎯 Je oefent nu extra op: …" (`bmAdaptiveHintHTML()`) toont naast de fouten van deze les ook tot 6 woorden "(uit eerdere lessen)": de host schrijft per speler `players/{pid}/hardHint` (`bmHardHintFor()`, alleen moeilijke woorden die in de huidige POOL zitten, want de leerling kent de pool niet) in `bmDistributeQs()`, alleen bij een wijziging.
- **Maximale schaalgrootte niet getest boven 50 spelers.** Firebase-listeners zijn per room, maar rendering in `bmHostUpdatePlayers()` vervangt de volledige grid bij elke update.
- **Geen persistentie van Analytics.** Alle analytics worden client-side berekend uit het Firebase-log. Als de host de sessie afsluit vóór de analytics-pagina, is het log niet meer beschikbaar.

---

## M9 — Verborgen Traits (Crusader Kings-stijl)

Alle `cat:"geheim"`-eerbewijzen (`ACHIEVEMENTS_DEF`, core.js) hebben een
verborgen, complexe voorwaarde én een kleine **vlakke, niet-stapelende**
spelbonus zodra ze ontgrendeld zijn (op `geheim_rij` na — algemeen/cross-mode
en dus zonder gameplay-hook, zie tabel). Bewust géén %-multipliers (past niet
bij de bestaande anti-snowball-lijn, zie TOTAL_WAR.md §3.7 "vlaggenschipbonus
is bewust niet-stapelend"): dezelfde schaal als de bestaande `masteryBonus`
(★★★+ mastery → vlak +1 startBE).

**Onthulling**: `nm`/`ds` in `ACHIEVEMENTS_DEF` bevatten nu de echte naam/
voorwaarde (niet langer permanent `"???"`) — verborgen blijft alleen wát
ze zijn vóór ontgrendelen (`a.secret&&!got` in de renderfuncties toont dan
`🔒 ???`); ná ontgrendelen tonen profielscherm én de nieuwe pop-up (zie
onderaan) de echte tekst.

| Trait (id) | Voorwaarde | Bonus | Waar |
|---|---|---|---|
| `geheim_rij` ("Onfeilbare Reeks") | 20 vragen op rij goed, in élke spelmodus (`s.bestStreak`) | Eenmalig +15 munten (geen passief effect — algemeen, geen Battle Mode-economie om aan te haken) | `checkAch()`, core.js |
| `geheim_groot` ("Massale Slag") | Meegevochten in een Battle Mode-gevecht met ≥12 spelers (`totalPlayers`) | Vlak +1 AP per ronde | `bmDistributeQs()`, via `p.traitGroot` |
| `geheim_heal` ("Levensbron") | ≥40 HP genezen in één gevecht (`BM_MY_HEAL`) | Vlak +1 heling bij elke heal-ability | `bmCalcAbilityEffect()`, via `p.traitHeal` |
| `geheim_norage` ("IJzeren Kalmte") | Boss Battle gewonnen zonder dat de baas se rage-meter ooit vol liep (`rageMaxed`, sticky) | Vlak +1 AP per ronde | `bmDistributeQs()`, via `p.traitNorage` |
| `trait_ciceronianus` ("Ciceronianus") | 5 opeenvolgende antwoorden correct én binnen de laatste 5 sec. van de timer, in één gevecht (`BM_MY_CLUTCH_STREAK`/`BM_MY_CLUTCH_BEST`) | +1 extra AP bij elk snel-correct antwoord | `bmAnswer()` (client-side; de speler kent zijn eigen `BM_IDENT.achievements` al) |
| `trait_laconisch` ("Laconische Breviteit") | Gevecht gewonnen als Voorvechter (`spartaan`) zonder ooit een ability/combo te kiezen (`BM_MY_ABILITIES_USED===0`) | Vlak +1 schild bij elke `team_shield`/`testudo`-ability | `bmCalcAbilityEffect()`, via `p.traitLaconisch` |
| `trait_feniks` ("Feniks") | Minstens 1x herrezen in Heldenmodus (`p.timesRevived`, zie `bmRespawnProgress()`) én die speler eindigt als MVP (hoogste `damage`) van het winnende team | 1 herrijzing eerder nodig (`respawnRequired-1`, min. 1) | Uniek: **host-granted**, niet player-side. `bmCheckHostTraits()` draait direct na `bmComputeAwards()` in `battleHostAwards` en schrijft het eerbewijs rechtstreeks naar `identities/{klas}/{lcode}/achievements` via het player-node se `identityKey` — de speler hoeft dit zelf niet te kunnen detecteren of uitlezen (spelers zien elkaars stats nooit live, zie M2 "scoped listeners") |

Alle Battle Mode-trait-vlaggen (`traitLaconisch`/`traitFeniks`/`traitHeal`/
`traitGroot`/`traitNorage`/`traitPacifist`) worden op het player-node
geschreven in `bmPickClass()`, uitgelezen uit `BM_IDENT.achievements` —
zelfde reden als `masteryBonus`: `bmCalcAbilityEffect()`/`bmDistributeQs()`/
`bmRespawnProgress()` draaien host-side op het Firebase player-record, dat
geen `achievements`-array bevat. `geheim_groot`/`geheim_heal` waren vóór deze
sessie **nooit te behalen** (hun oude voorwaarde, `ctx.largeGame`/
`ctx.healOnly` in `checkAch()`, werd nergens ooit gezet) — nu verplaatst naar
`bmCheckAchievements()` met echte matchdata.

### Batch 2 — 13 extra traits (bewust soms "vreemd/onlogisch")

Puur-toeval-eerbewijzen naast de gebruikelijke skill-gebaseerde. Architectuur-
regel: alles wat uit een Battle Mode-gevecht komt hoort in de Firebase-
identity-pipeline (`mode:"battle"`, `bmCheckAchievements()`), **niet** in het
lokale `checkAch()`/`P.achievements` — dat blijft voorbehouden aan traits die
uitsluitend vanuit Training Mode ontstaan (`trait_zondagsrust`,
`trait_eenzame_bouwer`, die zelfs vereist dat er *nooit* Battle Mode gespeeld
is).

| Trait (id) | Voorwaarde | Bonus | Waar |
|---|---|---|---|
| `trait_exacte_nul` ("Exacte Nul") | Gevecht gewonnen met precies 0 AP over (`BM_MY_BE`) | Geen (badge) | `bmCheckAchievements()` |
| `trait_drieling` ("Drieling") | 3 gevechten op rij gewonnen met exact dezelfde eigen restant-HP (`P.stats.lastWinMargins`, lokaal, cap 3, reset bij verlies) | Eenmalig +10 munten | `bmAwardBattle()` |
| `trait_balans` ("Perfect in Balans") | Echt gelijktijdige dubbele-KO (`newHA<=0&&newHB<=0` in `bmResolve()`, nieuw veld `state.exactTie`) | Eenmalig +10 munten | **Host-granted**, voor alle spelers in de kamer, via `bmCheckHostTraits()` |
| `trait_stijlvol_verlies` ("Verlies met Stijl") | Hoogste schade van het hele gevecht (beide teams), maar op het verliezende team | Eenmalig +5 munten (troostprijs) | **Host-granted**, via `bmCheckHostTraits()` |
| `trait_stille_kracht` ("Stille Kracht") | Gevecht gewonnen met 0 eigen correcte antwoorden | Geen | `bmCheckAchievements()` |
| `trait_middelmatig` ("Bewust Middelmatig") | Alle 8 klassen gespeeld, nooit boven 1★ mastery (spiegelbeeld van `grootmeester`) | Geen | `bmCheckAchievements()` |
| `trait_pacifist` ("Pacifistische Priester") | Gevecht gewonnen als Priester zonder ooit een ability met een schade-`type` (`BM_DMG_TYPES`) te kiezen | Vlak +1 schild bij `team_shield`/`testudo` (`p.traitPacifist`) | `bmChooseAbility()` (tracking) + `bmCalcAbilityEffect()` (bonus) |
| `trait_nachtwacht` ("Nachtwacht") | Gevecht afgerond tussen 00:00–05:00 systeemtijd | Eenmalig +10 munten | `bmAwardBattle()` |
| `trait_marathonzitting` ("Marathonzitting") | 3 afgeronde gevechten binnen 1 uur (`P.stats.recentBattleTimestamps`, lokaal, geprund tot laatste uur) | Eenmalig +15 munten | `bmAwardBattle()` |
| `trait_draaideur` ("Draaideur") | ≥6 klassewissels in de lobby vóór het gevecht start (`BM_MY_CLASS_PICKS`) | Geen | `bmPickClass()` (tracking) |
| `trait_volledige_cirkel` ("De Volledige Cirkel") | Alle 8 klassen ooit voor het eerst gespeeld, in exact alfabetische volgorde van hun klasse-id (`ident.classPlayOrder`, Firebase, bijgewerkt in de `identRef.transaction()` van `bmAwardBattle()`) | Eenmalig +30 munten (grootste, want zeldzaamst) | `bmCheckAchievements()` |
| `trait_zondagsrust` ("Zondagsrust Doorbroken") | Trainingspunten verdiend op een zondag (`new Date().getDay()===0`) | Eenmalig +10 munten | `checkAch()`, vanuit `trAnswer()` (training.js) |
| `trait_eenzame_bouwer` ("Eenzame Bouwer") | ≥5 verschillende trainingsdagen (`P.stats.trainingPlayDates`, los van de algemene `playDates`) én nog nooit een Battle Mode-gevecht gespeeld (`battlesPlayed===0`) | Eenmalig +15 munten | `checkAch()`, vanuit `trAnswer()` |

Eenmalige munten-bonussen staan in `TRAIT_COIN_BONUS` (battle-data.js, naast
`BM_LEGENDARY_BONUS`) en worden na `bmCheckAchievements()`/
`bmCheckHostTraits()` toegepast via een losse `coins`-transaction — dus altijd
ná de gewone deelname/winst-munten, nooit dubbel bij een reeds ontgrendeld
trait.

### Eerbewijs-ontgrendel-pop-up

`toastAch(a)` (core.js) toont niet langer alleen de kleine `.toast`-balk
onderin, maar een prominente, gecentreerde pop-up (`#achpopBg`/`.achpop` in
index.html): medaillon met een pulserende lichtgloed erachter
(`.achpop-glow::before`, radial-gradient + `@keyframes achGlowPulse`), naam en
voorwaarde. Een wachtrij (`_achPopQueue`) toont meerdere gelijktijdig
ontgrendelde eerbewijzen na elkaar (3,2s zichtbaar, tikken op de pop-up
dismisst direct). Dit is dezelfde functie die al overal werd aangeroepen
(`checkAch()` voor alle spelmodi, nu óók `bmAwardBattle()`/
`bmCheckAchievements()` voor Battle Mode/traits) — geen aparte notificatie-
route per spelmodus nodig.

---

*© Gerben de Jong · 2026*

## Woordbronnen (sinds 2026-10-06)
Bronkeuze (`SCREENS.hostSource`, games.js; zelfde volgorde in Training/Vrij oefenen):
Werkwoorden — Naamvallen — Frequentielijst Latijn — Frequentielijst Grieks — Eigen lijsten
(laatste altijd uiterst rechts). Alle bronnen leveren een pool via `srcPoolFor()` (casusquiz.js).
**Naamvallen** (`certamen/casusquiz.js`, data `casusdata.js` = kopie van de paradigma's uit
`latijn/casus` en `grieks/casus`): docent kiest taal, declinaties, losse woorden, naamvallen
(incl. voc; abl alleen Latijn) en vraagvorm: *determineren* (vorm → naamval, dan ev/mv; elke geldige
combinatie telt goed, `q.mode==="naamval"`), *juiste vorm kiezen* ("Geef de gen. ev. van rex", 4–6 opties,
`q.mode==="nvkies"`) of gemengd. Wijzig je paradigma's in een Casus Trainer, spiegel ze in `casusdata.js`.
