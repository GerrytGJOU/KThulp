# DM spelen in een Claude Code-cloudsessie (zonder laptop)

Een cloudsessie van Claude Code (claude.ai/code, of het tabblad Code in de Claude-app op de telefoon) draait op een server
van Anthropic met een verse kopie van deze repo. Er zijn dan twee dingen anders dan op de laptop:

1. **De Firebase CLI is niet ingelogd.** In de persoonlijke cloudomgeving staat de sleutel van een Firebase-serviceaccount als
   omgevingsvariabele `FIREBASE_SA_B64`. `node dnd/tools/fb-cred.js` zet die klaar. Daarna werken `claude-dm.js` en de
   andere tools net als op de laptop.
2. **`dnd/_prive/` bestaat niet** (staat niet in git, want de repo is openbaar). Het tekstmateriaal daaruit, plus de
   D&D-afspraken uit het geheugen van Claude Code, staat in de afgeschermde Firebase-tak `/dndPrive/files`. Die tak heeft
   geen regel in de database-rules, dus spelers kunnen hem niet lezen. `node dnd/tools/prive-sync.js pull` haalt het op.

Er staan geen geheimen in dit bestand en ook geen spoilers. Lees de DM-geheimen pas in de sessie zelf.

## Begin van elke cloudsessie (eenmalig per sessie)

```bash
node dnd/tools/fb-cred.js              # Firebase-toegang; meldt "Firebase-toegang werkt"
node dnd/tools/prive-sync.js pull      # dnd/_prive/ vullen (overdracht, kaarten, regels, geheugen/)
```

Lees daarna, in deze volgorde:
- `dnd/tools/CLAUDE_DM.md` (de vaste werkwijze);
- `dnd/_prive/geheugen/dnd-dm-werkwijze.md` en alle andere bestanden in `dnd/_prive/geheugen/` (Gerbens afspraken: stijl,
  regels, valkuilen; op de laptop is dit het geheugen van Claude Code);
- `dnd/_prive/overdracht-dm-gesprek.md` (stand en afspraken van het lopende DM-gesprek).

## Per beurt

Precies zoals op de laptop (zie CLAUDE_DM.md). `MSYS_NO_PATHCONV` is in de cloud (Linux) niet nodig. Bijvoorbeeld:
`git pull`, dan `node dnd/tools/claude-dm.js status`, dan `context <cid>`, de beurt-JSON schrijven, nalezen en `apply`.
De missiekaart werkt daar hetzelfde: `statePatch.missie` in de beurt of `state-patch` (zie "Missiekaart" in CLAUDE_DM.md).
Het chatantwoord blijft kort en spoilervrij: Gerben leest op zijn telefoon mee.

Heb je iets in `dnd/_prive/` gewijzigd (overdracht, `KAARTPLAN.md`, `kaarten/`, een nieuwe of aangepaste afspraak in
`geheugen/`)? Sluit dan af met `node dnd/tools/prive-sync.js push`. Nieuwe afspraken van Gerben zet je in de cloud als
nieuw bestand in `dnd/_prive/geheugen/` (zelfde opmaak als de andere) en daarna doe je `push`. Het eigen geheugen van een
cloudsessie verdwijnt namelijk met de sessie.

Commit en push in de cloud alleen codewijzigingen waar Gerben om vraagt, rechtstreeks op `main`. Een beurt spelen
verandert niets in git.

## Laptop en cloud door elkaar

- **Begin op de laptop** met `node dnd/tools/prive-sync.js pull`. Dan komen de wijzigingen uit de cloud binnen, en ook
  nieuwe geheugenbestanden, die rechtstreeks in de memory-map van Claude Code terechtkomen; zet er een regel voor in
  MEMORY.md. **Eindig** met `push`.
- Aan beide kanten gewijzigd? Dan zet `pull` de andere versie ernaast als `<bestand>.cloud`. Voeg ze samen, verwijder
  de `.cloud` en doe `push`. `push` slaat een conflict over, tenzij je `--force` gebruikt.
- Laat nooit twee DM-sessies (laptop en cloud) tegelijk aan dezelfde beurt werken.
- Wat **niet** meegaat: afbeeldingen, `boeken/`, `backups/` (die kunnen leerlingdata bevatten), `maps-origineel/` en
  `verslag/`. Werk dat die bestanden nodig heeft (beelden maken, het verslag, back-ups) blijft voor de laptop.

## Eenmalige inrichting (door Gerben)

1. **Serviceaccountsleutel maken:** Firebase Console → project kthulp-certamen → ⚙ Projectinstellingen →
   Serviceaccounts → "Nieuwe privésleutel genereren". Er wordt een JSON-bestand gedownload.
2. **Omzetten naar één regel en op het klembord zetten** (PowerShell; pas de bestandsnaam aan):
   `[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\Downloads\<bestand>.json")) | Set-Clipboard`
   Verwijder het gedownloade bestand daarna.
3. **Cloudomgeving maken** op claude.ai/code (of in de app): een nieuwe *persoonlijke* omgeving, bijvoorbeeld
   "KThulp DM", voor de repo GerrytGJOU/KThulp, met:
   - **Netwerktoegang:** *Limited* met deze extra domeinen (één per regel), of anders *Full*:
     ```
     *.firebasedatabase.app
     *.firebaseio.com
     *.googleapis.com
     ```
   - **Omgevingsvariabelen:** `FIREBASE_SA_B64=` gevolgd door het geplakte klembord.
   - **Setup-script:**
     ```bash
     #!/bin/bash
     npm install -g firebase-tools --silent
     ```
4. **Eerste sessie starten** in die omgeving met de openingsopdracht hieronder. Daarna kun je in die ene sessie blijven
   doorspelen. Is de sessie na lange tijd stilgezet, dan voer je in een nieuwe sessie de opening opnieuw uit.

Openingsopdracht voor een nieuwe cloudsessie:
> Je bent de DM van De Stille Wegen in een cloudsessie. Volg dnd/tools/CLOUD_DM.md: draai fb-cred.js en prive-sync.js
> pull, lees de werkwijze, het geheugen en de overdracht. Meld daarna alleen of alles werkt. Daarna speel je een beurt
> zodra ik "speel de beurt" zeg.

**Veiligheid:** de serviceaccountsleutel is volledige beheerderstoegang tot de hele database, inclusief de leerlingdata.
Gebruik hem alleen in een persoonlijke omgeving, nooit in een gedeelde. Bij twijfel trek je hem in: Google Cloud Console
→ IAM → Serviceaccounts → firebase-adminsdk → Sleutels → verwijderen. Daarna maak je een nieuwe.
