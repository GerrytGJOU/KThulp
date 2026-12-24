# KThulp — afspraken voor Claude

## Algemeen
- Alle leerling-gerichte tekst en alle communicatie: in het Nederlands.
- Apps zijn offline-first, één enkel HTML-bestand (HTML/CSS/JS), geen frameworks.
  Externe CDN's alleen waar nodig: Tone.js, SheetJS, Firebase, Gemini.
- Latijn- en Grieks-apps zijn parallelle paren: pas je iets aan in de één,
  stel dezelfde wijziging voor in de ander.
  Uitzondering: certamen/ bedient Latijn én Grieks al binnen één en dezelfde
  codebase (geen aparte Latijn-/Grieks-versie) — daar is dus geen "andere app"
  om de wijziging in te dupliceren.

## Modus-documentatie (certamen/)
De grote spelmodi binnen `certamen/` hebben elk een eigen masterplan in de
repo-root (`CASTRA_HEROUM.md` — Castra Heroum, in ontwerp, zie onder; Boss Battle
staat sinds 2026-10-19 niet meer op het hoofdmenu maar alleen nog als speltype
binnen Battle Mode). Dat masterplan is telkens de **enige bron van waarheid** voor die
modus en vervangt eerdere schetsen/`.docx`-bestanden. Raadpleeg het bijbehorende
document vóór je aan een modus werkt, en werk het bij na elke wijziging die de
spelregels, features of het datamodel raakt:
- `BATTLE_MODE.md` — klas-vs-klas woordkennis-arena (twee teams, Actiepunten).
- `BOSS_BATTLE.md` — coöperatief PvE: de hele klas tegen één mythologische baas.
- `TOTAL_WAR.md` — doorlopende veldtocht: elke klas is een beschaving en
  verovert samen de kaart van Europa.
- `CASTRA_HEROUM.md` — Castra Heroum: kamp-hub met soldaten/helden verzamelen,
  jagen (venatio), tower defence (proelium) en klassenevenementen (legio),
  alles in eenvoudig Latijn. Status (2026-10-25): fase 1-3 gebouwd (kamp,
  venatio, campus, proelium, heroum met 15 helden, drie regio's), Legio nog
  niet; klastest-voorbereiding in `CASTRA_KLASTEST.md` (checklist, bekende
  gaten, docent-testkit) en `CASTRA_LEERLINGTEST.md` (script voor leerlingen).
  De avatar-sprites voor de top-down weergave staan in
  `certamen/assets/sprites-topdown/` (README daar).
- `CASTRA_TROEPENBOMEN.md` — troepenbomen per volk met 151 vormen (Mount & Blade-stijl) die de
  soldatenlijnen van Castra Heroum vervangen. Status (2026-10-30): M1–M5 gebouwd (catalogus, stabula/navalia, wild en werving per volk, codex, Certamen-klassen, sprites-pijplijn, en alle M7-regio's: Gallia, Aegyptus, Persis, Africa, Roma, Laconia, Germania, Themiscyra).
- `CASTRA_COLOSSEUM.md` — PvP in Castra Heroum: eigen baan per speler met steeds sterkere
  vijanden, inzet en uitbetaling (duel / vierkamp). Status (2026-12-13): alle vier de mijlpalen gebouwd en
  open voor spelers vanaf Castra-niveau 20 (deur in Roma, binnenruimte met Praeco, lobby voor duel en vierkamp met AI,
  ranglijst per klas, oefenmodus, prestaties); tak `castraColosseum/{klas}/{match}` in de rules. Tests:
  `certamen/tools/castra-colo-*.js`.
- `Chronica.md` — Single Player Mode "Chronica Classica": narratieve,
  offline-first RPG (proloog t/m Hoofdstuk 16 speelbaar, Hoofdstuk 17
  gebouwd maar nog niet gekoppeld; campagne-metadata loopt door tot
  Hoofdstuk 29 + Finale — zie de hoofdstuktabel in Chronica.md §0 voor de
  actuele stand, dit getal wijzigt regelmatig). Gebruikt Battle Mode's
  klasse-, avatar- en profielsysteem; klassekeuze en eretitels werken door
  in de andere modi.
- `CERTAMEN_CROSSMODE.md` — wat de modi met elkaar delen (profiel, eretitel-bonussen uit Chronica, Castra-XP voor
  Latijn-acties, klasse-affiniteit, woordenbrug, stijlvariabelen). Werk dit bij als een modus iets deelt met een andere.

## Conventies
- Naamval-volgorde altijd: nominativus, genitivus, dativus, accusativus,
  (ablativus), vocativus.
- Footer van elke app: "[Appnaam] · © Gerben de Jong · [jaar]".
  Footer van portalen: "[Portaalnaam] · © Gerben de Jong · [jaar]".
  Gebruik altijd het ©-teken (of `&copy;` als het bestand al `&middot;`-entities
  gebruikt in plaats van het letterlijke "·" teken — volg de stijl die in dat
  bestand al gangbaar is). Controleer bij een nieuwe app of aanpassing altijd
  dat deze regel er staat; ontbreekt hij, voeg 'm toe.
- Elke app (geen portaal) krijgt linksboven een "Terug naar portaal"-knop:
  `<a class="portal-back" href="../" aria-label="Terug naar portaal">` met
  pijl-SVG, position:fixed top-left, z-index 9999. Zie frequentie/ of certamen/
  voor de exacte markup en CSS.
  Uitzondering: `dnd/` (verborgen Midden-aarde-D&D-app voor twee spelers, Firebase-pad
  `dnd/…`, toegang via `dndAccess`/`dndAccessEmail`) heeft bewust GEEN link naar het
  portaal; de knop linksboven gaat alleen binnen de app terug, en de browser-terugknop
  blijft in de app. Voeg daar nooit een portal-back-link aan toe.
- iPad-veilig: zichtbare <label>-bestandskiezers (nooit display:none + .click()),
  viewport met maximum-scale.
- Na elke wijziging aan een scriptblok: `node --check` draaien voordat je oplevert.
- Gemini-aanroepen altijd met thinkingBudget:0.
- In de Battle Mode avatar-editor staan opties altijd gesorteerd: altijd-vrije opties eerst, daarna oplopend op vereist niveau.
- Battle Mode heeft een ingebouwde Handleiding/FAQ (`SCREENS.battleFAQ` in
  certamen/battle.js). De klassen-, combo- en synergiesecties zijn data-gedreven
  (uit BM_CLASSES/BM_COMBOS/BM_SYNERGY) en lopen vanzelf mee; de prozasecties
  (spelverloop, AP, heldenmodus, profiel, docent-instellingen) niet. Werk bij
  elke Battle Mode-wijziging die de spelregels, klassen of features raakt ook
  deze FAQ bij.
- Castra Heroum heeft een eigen Handleiding/FAQ (`certamen/castra-faq.js`, `CASTRA_FAQ`; bereikbaar via het Certamen-hoofdmenu → Handleiding en in het spel via ☰ en ?). Werk die bij elke wijziging aan spelregels, bediening, helden, jacht, tower defence of opdrachten bij.
- Skill-trees (Battle Mode/Boss Battle/Total War, sinds 2026-10-05, live voor alle leerlingen sinds 2026-10-06 — standaard aan, `config/skillTrees/enabled:false` is alleen een noodrem): data in
  `certamen/skilltree-data.js`, scherm in `skilltree.js`, gevechtseffecten in
  `skilltree-engine.js` — zie BATTLE_MODE.md §Skill-trees. Wijzig je een
  knooppunt, werk dan ook de balanssimulatie (`certamen/tools/
  skilltree-balance.js`) en de FAQ-sectie "🌳 Skill-trees" bij.

- Gedeelde woordenlijsten (sinds 2026-11-04): de frequentielijst (±1000 woorden per
  taal) staat één keer in `assets/vocab/` (`vocab-la.js`, `vocab-el.js`, kern
  `vocab-core.js`, zie README daar) en wordt door Ludus, Agora, Verba (Latijn +
  Grieks) en Certamen (`certamen/vocab.js`) geladen. Voeg woorden dáár toe, nooit
  in een app. Bij een wijziging: `?v=`-cachebuster in alle laders ophogen.
  Casusdata, stamtijden en werkwoordsvormen zijn nog aparte datasets.

## Stijl
- Donkere steen-achtergrond, goud; oxblood-accent voor Latijn,
  Aegeïsch blauw voor Grieks. Palatino in apps.

## Hosting
- GitHub Pages: https://GerrytGJOU.github.io/KThulp/

## Firebase-rules
- De canonieke, actuele Realtime Database-regels staan in `certamen/database.rules.json`
  (het enige Firebase-project is `kthulp-certamen`, gebruikt door certamen/).
  Dit bestand MOET altijd gelijk zijn aan wat er live staat in Firebase Console
  → Build → Realtime Database → tabblad "Regels". Na elke wijziging in de
  Console: het bestand hier bijwerken (en omgekeerd, na elke wijziging hier:
  de nieuwe inhoud plakken en publiceren in de Console, of via
  `firebase deploy --only database --project kthulp-certamen` met de Firebase
  CLI — `.firebaserc`/`firebase.json` in de repo-root wijzen al naar dit
  bestand, sinds 2026-09-08. Dit repo deployt nog steeds niet automatisch
  (geen CI-hook); publiceren is en blijft een bewuste, losse actie).
- D&D-regels (live sinds 2026-11-14): de `dnd`-tak in `certamen/database.rules.json` heeft een strengere structuurcontrole
  van `world/*` (de browser mag het wereldregister niet wissen of overschrijven; `worldTemplate`, factions, locations en
  profiles zijn alleen via de Firebase CLI te wijzigen, die de regels omzeilt). Gegenereerd door `dnd/tools/build-dnd-rules.js`
  (schrijft `certamen/database.rules.proposed.json`, eerst daar wijzigen en testen), getest met `dnd/tools/test-rules.js`
  (regelsimulator zonder emulator). Doorlopende regels (dode NPC's blijven dood, tijd gaat niet terug) staan bewust alleen in
  `dnd/world.js`, omdat ze "Terug" zouden blokkeren.
- Bij elke wijziging aan Firebase-rules: geef altijd het volledige nieuwe
  regelsbestand (oude + nieuwe regels samen), zodat het in één keer te
  kopiëren is. Nooit alleen het toegevoegde fragment losstaand tonen.
- Leerlingen loggen in Certamen/Battle Mode NOOIT in via Firebase Auth — alleen
  docenten (e-mail/wachtwoord, tak `teachers/{uid}`). Leerlingdata onder
  `identities/{klas}/{lid}` is dus per ontwerp benaderbaar zonder auth (de
  klascode+leerlingcode werkt als gedeeld toegangswoord); rules kunnen dat
  gegeven niet wegnemen zonder de inlogflow zelf te veranderen. Houd hier
  rekening mee bij elke wijziging aan rules of aan de klascode/identity-flow.
- Per-docent scheiding is inmiddels opgelost (commit `fc16c55`,
  2026-07-06 — de twee punten hierboven uit het gesprek van 2026-07-04
  zijn dus niet meer open): `klascodes/{code}` heeft nu een `ownerUid`
  (`certamen/database.rules.json`), en `identities/{klas}.read` +
  `klascodes/{code}.write` zijn rules-gescoped op die eigenaar (met een
  legacy-uitzondering voor codes van vóór deze wijziging). `createKlascode`
  (`certamen/net.js`) is een transactie geworden i.p.v. een blinde `set()`.
  Restpunt inmiddels opgelost: `FBNet.getKlascodes()`/`getKlascodeCounts()`
  (`certamen/net.js`) lezen niet langer de volledige `identities`-tak, maar
  een lichte index `usedKlascodes/{klas}: <aantal>` (`certamen/
  database.rules.json` heeft er een eigen regelsblok voor gekregen). Eenmalig
  self-healing gevuld door `FBNet._ensureUsedKlascodesIndex()` (leest de oude
  volledige boom precies één keer ooit, via `usedKlascodes/_seeded`), daarna
  groeit de index vanzelf mee via een `.transaction()` in `bmIdentCreate()`
  (`certamen/battle.js`) bij elke nieuwe leerling.
- Rollensysteem docent/admin (sinds 2026-09-08): `admins/{uid}: true` wijst de
  globale beheerder(s) aan — geen selfservice-pad, de eerste admin (Gerben)
  wordt eenmalig handmatig in de Firebase Console gezet, daarna kan een admin
  via `teacherStatus/{uid}.status` (`"pending"`/`"approved"`/`"revoked"`)
  andere docenten goedkeuren/intrekken. Nieuwe docenten registreren zelf
  (`FBNet.signupTeacher`, `certamen/net.js`) en komen op `"pending"` te staan;
  ze kunnen dat veld zelf alleen aanmaken (nooit wijzigen) — alleen een admin
  mag de status daarna zetten. `klascodes/{code}.write` en `teachers/{uid}.write`
  eisen naast de bestaande ownerUid-check ook `status === "approved"` (of
  admin), met een legacy-uitzondering voor accounts van vóór dit systeem
  (geen `teacherStatus`-record maar wel al bestaande data) zodat die niet
  ineens worden buitengesloten. Admin krijgt via `teachers/{uid}.read` en de
  al wereld-leesbare `klascodes`-boom een overzicht (`SCREENS.adminOverview`,
  `certamen/games.js`) van wie docent is, hun klassen/leerlingaantallen
  (bestaande `usedKlascodes`-index) en eigen woordenlijsten — bewust alleen
  titels/aantallen, nooit leerlingnamen of woordinhoud. "Laatst actief" per
  klas komt uit het nieuwe `klascodeMeta/{code}/lastActive`
  (best-effort-stempel bij `bmIdentCreate`/`bmAwardBattle` in
  `certamen/battle.js`, zelfde losse-index-patroon als `usedKlascodes`).
  Sinds de site-brede inlog (`assets/site-auth.js`, zie hieronder) heeft dat
  bestand een eigen kopie van `signupTeacher`/`getTeacherStatus`/`isAdmin` die
  dezelfde `admins/`/`teacherStatus/`-paden gebruikt (net als `certamen/net.js`
  al zijn eigen kopie van de docent-login had vóór dit rollensysteem) — het
  hoofdmenu-widgetje en `profiel/index.html` tonen zo ook "wacht op
  goedkeuring"/"ingetrokken" voor docenten buiten Certamen. Werk bij een
  wijziging aan het rollensysteem **beide kopieën** bij.
- Site-brede inlog (`assets/site-auth.js`, sinds commit `727b2b5`,
  2026-09-08): één gedeeld script, met `<script src="…/assets/site-auth.js">`
  in élke Latijn/Grieks-app plus het hoofdmenu en `profiel/index.html`
  ingesloten, hergebruikt bewust dezelfde leerling-identiteit
  (`certamen_battle_identity` in localStorage, `identities/{klas}/{lid}`) en
  dezelfde docent-Firebase Auth als Certamen. Het is een zelfstandige kopie
  van certamen/net.js's inlog-logica (net.js hangt te veel aan de rest van
  Certamen om los in te sluiten), dus login-/rollensysteem-wijzigingen daar
  moeten hier bewust herhaald worden. De 16 losse apps schrijven hun score
  naar `identities/{klas}/{lid}/apps/{appId}` via `KTScores.save()`.
- Total War is sinds 2026-09-09 multi-tenant (op verzoek): geen platte
  `/totalwar/{provinces,...}` meer, maar `/totalwar/campaigns/{ownerUid}/
  {provinces,civs,klasCivs,season,stats,history,klasSize,meta}` — elke
  goedgekeurde docent heeft zijn eigen, onafhankelijke campagne, alleen
  zichtbaar/speelbaar voor zijn eigen klassen. `/totalwar/showcaseUid` is het
  publieke uithangbord (voorlopig altijd Gerbens uid) voor niet-ingelogde
  bezoekers en leerlingen zonder eigen-docent-campagne — een latere stap kan
  ook dát nog afschermen. Zie `TOTAL_WAR.md` §9.7 voor het volledige
  datamodel en `twResolveViewerCampaign()`/`twResolveHofOwner()`
  (`certamen/totalwar.js`) voor hoe elk scherm bepaalt welke campagne het
  toont. Campagnes blijven wereld-leesbaar (zelfde afweging als klascodes/
  identities hierboven); alleen de eigenaar-docent (of admin) mag zijn eigen
  campagne beheren (klasCivs/season/history/meta) — gameplay-paden
  (provinces/civs/klasSize/stats) blijven wereld-schrijfbaar voor leerlingen
  zonder auth.
- Docent-wachtwoordherstel + Google-koppeling (sinds 2026-09-16):
  `FBNet.resetTeacherPassword()` stuurt een standaard Firebase-resetlink;
  `FBNet.linkTeacherGoogle()`/`loginTeacherWithGoogle()` koppelen een Google-
  account aan een bestaand docentaccount via gewone Firebase-provider-linking
  (géén eigen opzoektabel zoals bij de leerling-Google-koppeling, want
  docenten hebben al een echt Firebase Auth-account). Beide gespiegeld in
  `assets/site-auth.js`. `certamen/index.html`'s init rondt de redirect af via
  een eigen intent-sleutel (`TEACHER_GOOGLE_REDIRECT_KEY`, net.js) en
  navigeert terug naar het scherm van vóór de redirect.
- Leerlingwachtwoorden (sinds 2026-10-02): leerlingen loggen nog steeds NIET in
  via Firebase Auth, maar hebben nu naast de leerlingcode een wachtwoord —
  tegen "even inloggen als een klasgenoot", géén harde beveiliging
  (identities/{klas}/{lid} blijft wereld-schrijfbaar). Opslag:
  `identities/.../pwHash` ("v1$salt$sha256", wereld-leesbaar maar gehasht, enige
  plek waartegen bij login gecontroleerd wordt) + `studentSecrets/{klas}/{lid}`
  (het wachtwoord zelf: leesbaar voor de docent-eigenaar van de klas, en voor de
  leerling zelf via zijn Google-sessie/`googleLinks`; schrijven is open).
  Nieuw profiel of oud profiel zónder hash: het ingevulde wachtwoord wordt het
  wachtwoord. Docent kan per leerling opzoeken/kopiëren/resetten
  (`FBNet.resetStudentPassword`, `tpRenderRoster` in games.js). Google-login
  omzeilt het wachtwoord bewust. E-mailen van wachtwoorden kan niet (geen
  backend) — de leerling ziet het op "Mijn profiel" na Google-login. Helpers
  staan dubbel: net.js (`ktPw*`) en assets/site-auth.js (`pwMake/pwCheck/...`).
  Leerlingcodes zijn in Certamen kleine letters; site-auth zoekt eerst de
  kleine-letter-variant en valt terug op een oud hoofdletterprofiel.
  `identities/.../lastActive` wordt gestempeld bij login, gevecht, Training en
  score-sync (docent ziet "laatst actief" per leerling).
- Castra Heroum (sinds 2026-10-21, `CASTRA_HEROUM.md`): spelvoortgang staat als één
  JSON-string in `identities/{klas}/{lid}/castra` (max 40000 tekens, rules in
  `certamen/database.rules.json`); de vertaalhulp-statistiek voor de docent staat
  geaggregeerd per klas/maand in `classAnalyticsCastra/{klas}/{YYYY-MM}/{w_woord|s_zin}`
  (`{p,k,c}`, geen leerlingnamen; geschreven door `castraHelpSync()` in
  `certamen/castra-latin.js`, getoond door `tpRenderCastraAnalytics()` in
  `certamen/games.js`). Zelfde afweging als de rest: wereld-schrijfbaar zonder auth.
  De weekranglijst van Obsidio (eindeloze belegering, `certamen/castra-tdobsidio.js`, live sinds 2026-12-24) staat in
  `castraObsidio/{KLAS}/{week}/{leerlingcode} = {n, w, k, t}`: per klas leesbaar, alleen een betere run mag een oude
  overschrijven, wissen kan niet (rules in `certamen/database.rules.json`, test `certamen/tools/castra-obsidio-rules-test.js`).
- Docentlijsten in Ludus/Agora: `latijn/ludus` en `grieks/agora` tonen voor een
  ingelogde leerling de gedeelde Certamen-woordenlijsten van de eigen klas
  (`klascodes/{KLAS}/wordlists`, lang la resp. el) als "Docent: …"-set; lokaal
  gecachet per klas. Castra Heroum doet hetzelfde in de goudvraag van de tower defence
  (`certamen/castra-tdlijst.js`: ongeveer de helft van de vragen uit de nieuwste gedeelde Latijnse lijst).
- `assets/site-auth.js` wordt in alle insluitende pagina's geladen met een
  `?v=`-cachebuster (sinds 2026-09-16, ontbrak daarvoor overal) — bij elke
  wijziging aan dat bestand ook deze versie ophogen, anders blijven
  terugkerende bezoekers een oude cache draaien. Zelfde geldt natuurlijk al
  langer voor de `?v=`-strings van certamen se eigen scripts
  (net.js/games.js/battle.js/totalwar.js/training.js in certamen/index.html).
