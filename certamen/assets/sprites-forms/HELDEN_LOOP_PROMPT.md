# Opdracht voor het beeldgesprek: lopende helden (Castra Heroum)

Stand 2026-12-21. Doel: de helden lopen in de tower defence net zo echt als je eigen avatar.

## Waarom

- Je eigen avatar (de Dux) is een RPG Maker-loopsprite: per richting drie beeldjes (linkervoet voor, staand, rechtervoet voor). Daardoor zie je hem echt stappen.
- De helden hebben nu per richting maar één beeldje (`hero_<vorm>_td_down/side/up.webp`, uit blad A). Het spel laat dat beeldje een beetje huppelen, maar de benen bewegen niet.
- Met een nieuw **blad L** per held (negen beeldjes) krijgen ze dezelfde stapbeweging. Het spel kan dat gebruiken voor de held op het veld en voor helden die als toren staan.

## Wat er per held gemaakt wordt

Eén afbeelding per vorm: **blad L**, staand formaat **1024 x 1536**, een onzichtbaar raster van **3 kolommen x 3 rijen** (cellen van ongeveer 341 x 512).

| | kolom 1 | kolom 2 | kolom 3 |
|---|---|---|---|
| rij 1: loopt naar de camera toe | linkervoet naar voren | staand (beide voeten naast elkaar) | rechtervoet naar voren |
| rij 2: loopt naar RECHTS (profiel) | linkervoet naar voren | staand | rechtervoet naar voren |
| rij 3: loopt van de camera af (rug) | linkervoet naar voren | staand | rechtervoet naar voren |

Naar links lopen hoeft niet: het spel spiegelt rij 2.

Bestandsnaam: `hero_<vorm>_L.png` (bijvoorbeeld `hero_aeneas_L.png`, `hero_aeneas_dux_L.png`), in `_sprites-bron/` in de repo-root.

Aantal: 20 basisvormen eerst. De 82 specialisatie- en prestigevormen kunnen later. Tot er een blad L is, blijft het spel het huidige huppelende beeldje gebruiken, dus je kunt held voor held werken.

## Uploaden per prompt (nieuw gesprek per held)

1. `_sprites-bron/hero_<vorm>_A.png`: het bestaande blad A van die held. Dit is de **referentie voor de figuur** (gezicht, haar, kleding, wapen, kleuren, stijl).
2. `certamen/assets/sprites-forms/prompts/hero_loop_referentie.png`: drie rijen van de lopende avatar-sprite (Aeneas uit de avatareditor). Dit is **alleen** de referentie voor de indeling en de stapbeweging, niet voor de stijl: die avatar heeft een groot hoofd (chibi), de helden niet.

## Prompt (kopieer per held; vervang de twee regels tussen [ ])

```
Use the FIRST attached image as the exact reference for the character: same face, skin, hair, beard, clothing, armour, cape, weapon, colours, outline, pixel size, proportions and level of detail. It is the same hero, not a new design. [HERO: Aeneas, Trojan prince and founder of the Roman people.] [LOOKS: as in the first image.]

Use the SECOND attached image ONLY as a reference for the layout and the walking motion: a classic RPG Maker walk cycle with three frames per direction. Do NOT copy its art style: it has a big chibi head, our hero keeps the normal proportions of the first image.

Make a walk-cycle sprite sheet of this hero.
Canvas: 1024 x 1536 pixels (portrait), an invisible grid of 3 columns by 3 rows, every cell exactly the same size. Exactly one full-body figure per cell, nine figures in total, all the same size, feet on the same horizontal line in every cell of a row, centred in the cell, with empty margin around the figure.
Row 1 (top): the hero walks TOWARDS the camera, face and chest visible. Column 1: left foot forward. Column 2: standing with both feet together, arms relaxed. Column 3: right foot forward.
Row 2 (middle): the hero walks to the RIGHT of the image, pure side view in profile, facing right. Column 1: the leg nearest to the camera steps forward. Column 2: standing, feet together. Column 3: the far leg steps forward. The shield (if any) is on the far side.
Row 3 (bottom): the hero walks AWAY from the camera, seen from behind: back, cape and back of the helmet visible, no face. Column 1: left foot forward. Column 2: standing, feet together. Column 3: right foot forward.
The steps are clear but small, as in a classic 16-bit JRPG: the legs and the arms swing in opposite directions, the head stays at the same height (at most one pixel bob). The weapon is held the same way in all nine frames and does not change hand.

Style: 16-bit JRPG pixel-art like RPG Maker MV and classic Fire Emblem sprites, exactly matching the first image: visible chunky pixels, all pixels the same size, at most 24 colours, a 1-pixel dark brown outline around the whole figure, flat cel shading with at most two tones per colour. Camera: three-quarter top-down view, about 30 degrees above the figure.
Background: one flat magenta colour, hex #FF00FF, no gradient, no floor, no ground shadow. No magenta in the figure itself.

Avoid: text, letters, numbers, logos, watermark; frames, borders, grid lines or separator lines between the cells (the grid is invisible); a second character; changes of clothing, colour, weapon or hairstyle between frames; a chibi or big-head style; extra or missing limbs; a weapon that switches hands; motion blur; perspective changes between frames; cropped figures at the cell edges.
```

## Volgorde

1. **Proef: Aeneas.** Laat het resultaat zien en wacht op akkoord. Let op: staan alle negen figuren even groot, met de voeten op één lijn, en wisselen de benen echt?
2. Daarna de andere 19 basishelden, één nieuw gesprek per held: achilles, atalanta, camilla, cassandra, circe, cloelia, daedalus, hector, hercules, horatius, iason, medea, mucius, penthesilea, perseus, prometheus, romulus, theseus, ulixes.
3. Na akkoord eventueel de evolutievormen (`hero_<naam>_<spec>_L.png` en `_pr_L.png`), met hun eigen blad A als eerste bijlage.

## Stand (2026-12-21)

Alle 20 basishelden zijn gemaakt (ChatGPT, elk in één poging, bladen in `_sprites-bron/hero_<naam>_L.png`), gesneden en ingebouwd. Op 2026-12-22 volgden alle 82 evolutievormen (specialisaties en prestige), automatisch in twee ChatGPT-tabbladen; bereden en gevleugelde vormen (achilles_aur, camilla_eqs, cloelia_eq, penthesilea_eqa, perseus_eqa, daedalus_vol, met hun prestige) kregen een extra zin dat het dier of de vleugels in elk beeldje blijven en de pas door de benen van het dier gemaakt wordt. Alle 102 heldvormen hebben nu een loopblad.

## Snijden en in het spel

- Snijden: `python certamen/tools/castra-sprites-slice.py _sprites-bron/hero_<vorm>_L.png hero_<vorm> l certamen/assets/sprites-forms` → `hero_<vorm>_td_walk_<down|side|up>_<0|1|2>.webp` (96 x 96, zelfde schaal als blad A: de staande figuur naar de camera is even hoog als het rustbeeldje; voeten op één lijn; binnen een rij blijft de figuur op dezelfde plek staan zoals getekend).
- Spel: `castraFsprProbeTD` (castra-sprites.js) controleert voor heldvormen `td_walk_down_1` en daarna de andere acht; `castraHasTdWalk(id)` en `castraTdWalkHTML(id, dir, step, size, flip)`. De held op het veld (castra-tdhero.js) gebruikt ze tijdens het lopen (stap 0,1,2,1; links = gespiegelde zijrij); stilstaan en aanvallen blijven de bestaande beeldjes uit blad A.
- Bekende valkuilen van ChatGPT: soms zijn de negen figuren niet even groot of staan ze niet netjes in het raster. Een blad waarop een figuur een ander wapen of een andere kleur heeft, moet opnieuw.
