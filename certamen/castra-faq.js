/* ============================================================================
   CASTRA HEROUM — HANDLEIDING / FAQ (voor leerlingen)
   ----------------------------------------------------------------------------
   Bereikbaar op drie plekken: (1) Certamen-hoofdmenu → tegel "Handleiding" → keuze per spel (SCREENS.helpHub),
   (2) in het spel via het menu ☰ → Handleiding, (3) in het spel via de knop ? → "Volledige handleiding".
   De secties staan als data in CASTRA_FAQ; werk ze bij als de spelregels veranderen (zie CLAUDE.md).
   Laadt NA castra-menu.js en castra-stage.js.
   ============================================================================ */
let CASTRA_FAQ_FROM = "helpHub";
const CASTRA_FAQ = [
  { id:"start", t:"Wat is Castra Heroum?", open:true, b:`
    <p>Je bouwt een Romeins kamp, verzamelt soldaten en legendarische helden en trekt erop uit door Latium, Graecia, Troia en andere landen.
    Alle teksten zijn in <b>eenvoudig Latijn</b> met een Nederlandse vertaling: tik of klik op een woord voor de betekenis, op het ⓘ-teken voor de hele zin.
    Wie goed leest, weet wat er gevraagd wordt.</p>
    <p>Het spel bestaat uit vier delen: het <b>kamp</b> (gebouwen en grondstoffen), de <b>jacht</b> (vijanden verslaan en vangen), de <b>tower defence</b> (je kamp verdedigen) en <b>opdrachten</b> van mensen in de wereld.</p>` },
  { id:"bediening", t:"Lopen en bediening", b:`
    <ul><li><b>Telefoon of tablet:</b> sleep met je duim over de kaart (er verschijnt een joystick), of tik ergens om daarheen te lopen.</li>
    <li><b>Laptop:</b> pijltjestoetsen of W A S D. Tik of klik ergens om daarheen te lopen.</li>
    <li><b>Gebouwen:</b> tik op een gebouw om het te openen. Met het toetsenbord sta je ervoor en druk je op Enter of spatie. Er opent niets meer als je er alleen tegenaan loopt.</li>
    <li><b>Praten:</b> staat er iemand naast je, dan verschijnt rechtsonder de knop <b>💬 Praat</b> (of druk op Enter). Je kunt ook tegen de persoon aan lopen of erop tikken.</li>
    <li><b>Deuren:</b> staat er een deur naast je, dan verschijnt de knop <b>🚪 Binnen</b>. Je kunt ook op het huis tikken.</li>
    <li><b>Zones:</b> gestippelde vlakken met een naam (bos, weg, veld) zijn zones. Opdrachten tellen vijanden alleen in de juiste zone; het chipje bovenaan zegt waar je staat en waar je heen moet.</li>
    <li><b>Gesprek per ongeluk gestart?</b> Loop gewoon weg: het sluit vanzelf en je kunt later opnieuw beginnen.</li>
    <li><b>Menu ☰</b> (rechtsboven): je team, helden, voorraad, het Diarium met opdrachten, de Codex en deze handleiding.</li>
    <li><b>⛶ Full-screen:</b> verbergt de balk zodat de kaart het hele scherm vult. Linksboven staan dan knoppen om weer terug te gaan, voor uitleg (?) en om het spel te verlaten (‹).</li></ul>` },
  { id:"kamp", t:"Het kamp: gebouwen en grondstoffen", b:`
    <p>Je hebt vier grondstoffen: <b>frumentum</b> (graan), <b>lignum</b> (hout), <b>aes</b> (brons) en <b>gloria</b> (roem). Hout en brons groeien vanzelf in de Lignatio en het Metallum; tik op het gebouw om te verzamelen. De opslag is na een paar uur vol, maar er is geen straf als je later terugkomt.</p>
    <p><b>Bellen en bouwers:</b> boven een gebouw staat een bel. 🪵 <b>+40</b> betekent dat er oogst klaarligt (vanaf een kwartier opbrengst; tik op de bel om meteen te verzamelen), <b>vol!</b> betekent dat de opslag vol zit en er niets meer bijkomt, <b>🔨 + tijd</b> is een gebouw in aanbouw (de tijd loopt live af) en een groene <b>▲</b> betekent dat je het nu kunt verbeteren. Bovenaan zie je per bouwer wat hij bouwt en hoe lang nog; een vrije bouwer kan meteen een nieuwe klus aan. Een tweede bouwer krijg je met Praetorium 4, een derde met 8.</p>
    <p><b>Menu:</b> onderaan staan vijf knoppen: <b>Milites</b> (je team), <b>Heroes</b>, <b>Tabula</b> (wereldkaart), <b>Diarium</b> (opdrachten; een ❗ betekent dat er iets nieuws of afgerond is) en <b>Sacculus</b> (voorraad). Alles wat je minder vaak nodig hebt zit achter ☰ rechtsboven; opslaan, geluid, deze handleiding, opnieuw beginnen en afsluiten staan daarin onder <b>Systema</b>. Rechts op de kaart staat een kort lijstje met je lopende opdrachten.</p>
    <p><b>Gebouwen veranderen mee:</b> vanaf niveau 4 wordt een gebouw een houten of bakstenen huis, vanaf niveau 7 een stenen huis met een gekleurd dak.</p>
    <p><b>Zelf bouwen:</b> je kamp begint leeg. Met de knop 🔨 linksonder kies je een gebouw en tik je op het gras waar de <b>ingang</b> (de onderkant) moet komen: een groen kader mag, een rood kader niet. Je kunt geen paden, poorten of gebouwen afsluiten: zo'n plek wordt geweigerd. Met <b>✥ Verplaats een gebouw</b> zet je een gebouw later ergens anders neer. Naarmate je Praetorium hoger wordt, groeit het kamp mee (nieuwe ruimte rechts en onderaan, bij niveau 4, 7 en 10) en komen er gebouwen in de lijst.</p>
    <p><b>Kamp inrichten:</b> met de knop 🎨 linksonder zet je bloemen, bomen, tonnen, hekken en een put op vrije grasvakken. Tik op iets wat je plaatste om het weg te halen (de helft van de kosten krijg je terug). Bestaande planten ruim je op voor 2 brons; een boom kappen kost 25 brons, duurt 2 minuten (ook als je het spel sluit) en levert 25 hout op. Hoe hoger je Praetorium, hoe meer voorwerpen er passen.</p>
    <p>Met grondstoffen bouw en verbeter je gebouwen. Het <b>Praetorium</b> bepaalt hoe hoog de andere gebouwen mogen worden. Het <b>Contubernium</b> bepaalt hoeveel soldaten je kunt hebben, het <b>Heroum</b> hoeveel helden tegelijk mee mogen het gevecht in.</p>
    <p><b>Labor</b> (vanaf niveau 5): zet soldaten aan het werk in het Praetorium, de Lignatio of het Metallum. Een werkende soldaat levert extra grondstoffen op, maar doet niet mee aan gevechten tot je hem terugroept.</p>` },
  { id:"soldaten", t:"Soldaten: groeien en evolueren", b:`
    <p>Soldaten werf je in het kamp en krijg je door te jagen. Ze hebben een <b>vorm</b> met een tier (1 tot 4), een volk en een type: infanterie, afstand, ruiterij of ondersteuner. Door te vechten krijgen ze ervaring (XP) en gaan ze een <b>gradus</b> (level) omhoog; sommige vormen kunnen evolueren naar een sterkere vorm, soms met een keuze tussen twee wegen.</p>
    <p>Elke soldaat leert vanaf bepaalde levels <b>artes</b> (vaardigheden). Je kiest er maximaal vier. In de <b>Codex</b> zie je alle vormen die je al hebt ontmoet. Rustende soldaten krijgen ook een beetje XP via het Contubernium.</p>
    <p>Een gewonde soldaat kan niet vechten tot hij hersteld is (Valetudinarium, of betaal om meteen te genezen).</p>` },
  { id:"eenheden", t:"Eenheden vergeleken: wie is waar goed in?", b:`
    <p>Elke soldaat en held heeft een <b>soort</b> en (als hij artes leert) een <b>klasse</b>. Het soort bepaalt wat hij van nature kan; de klasse wat hij erbij leert.</p>
    <h4 style="margin:10px 0 4px">De soorten</h4>
    <div style="overflow-x:auto"><table style="border-collapse:collapse;font-size:14px;min-width:560px"><thead><tr style="text-align:left;border-bottom:2px solid var(--stone4,#6b5630)"><th style="padding:4px 8px">Soort</th><th style="padding:4px 8px">Sterk</th><th style="padding:4px 8px">Zwak</th><th style="padding:4px 8px">Bereik*</th></tr></thead><tbody>
      <tr style="border-top:1px solid var(--stone4,#6b5630)"><td style="padding:4px 8px"><b>🛡️ Infanterie</b></td><td style="padding:4px 8px">veel levenspunten en verdediging, stevig</td><td style="padding:4px 8px">kort bereik, weinig tempo</td><td style="padding:4px 8px">±1,6 tegels</td></tr>
      <tr style="border-top:1px solid var(--stone4,#6b5630)"><td style="padding:4px 8px"><b>🏹 Afstand</b></td><td style="padding:4px 8px">groot bereik, goede schade</td><td style="padding:4px 8px">weinig levenspunten en verdediging</td><td style="padding:4px 8px">±5 tegels (met artes tot ±7)</td></tr>
      <tr style="border-top:1px solid var(--stone4,#6b5630)"><td style="padding:4px 8px"><b>🐎 Ruiterij</b></td><td style="padding:4px 8px">de meeste schade en het hoogste tempo; extra sterk tegen verzwakte vijanden</td><td style="padding:4px 8px">kort bereik</td><td style="padding:4px 8px">±1,6 tegels</td></tr>
      <tr style="border-top:1px solid var(--stone4,#6b5630)"><td style="padding:4px 8px"><b>✨ Ondersteuning</b></td><td style="padding:4px 8px">maakt anderen sterker, geneest; commandanten en bouwers</td><td style="padding:4px 8px">zelf weinig schade</td><td style="padding:4px 8px">±3,4 tegels</td></tr>
      <tr style="border-top:1px solid var(--stone4,#6b5630)"><td style="padding:4px 8px"><b>🐉 Mythisch</b></td><td style="padding:4px 8px">gemengd: vlot, vertraagt vijanden, raakt meer vijanden tegelijk</td><td style="padding:4px 8px">niet de beste in één ding</td><td style="padding:4px 8px">gemiddeld</td></tr>
      <tr style="border-top:1px solid var(--stone4,#6b5630)"><td style="padding:4px 8px"><b>Rekruut</b></td><td style="padding:4px 8px">beginsoldaat, alles gemiddeld; evolueert naar een soort</td><td style="padding:4px 8px">nog zwak</td><td style="padding:4px 8px">kort</td></tr></tbody></table></div>
    <p class="note" style="margin-top:4px">* Bereik van een soldaat van tier 3 op gradus 10 in de tower defence; het groeit mee met zijn stats en zijn artes.</p>
    <h4 style="margin:12px 0 4px">Steen, papier, schaar</h4>
    <p><b>Infanterie</b> wint van <b>ruiterij</b>, <b>ruiterij</b> van <b>afstand</b> en <b>afstand</b> van <b>infanterie</b>. Heeft je eenheid voordeel, dan doet hij 50% meer schade; heeft hij nadeel, dan maar 75%. In de jacht zie je dat aan een ▲ of ▼ bij een move.</p>
    <h4 style="margin:12px 0 4px">Samenwerken in de tower defence</h4>
    <ul><li><b>Muri et sagittae:</b> staat een boogschutter binnen 3 tegels van infanterie, dan vertraagt de infanterie vijanden met 25%.</li>
    <li><b>Acies:</b> een boogschutter naast ondersteuning (binnen 1,5 tegels) krijgt 15% meer bereik.</li>
    <li><b>Steun:</b> torens binnen 1,5 tegels van ondersteuning doen 25% meer schade.</li>
    <li><b>Persecutio:</b> ruiterij doet 50% extra schade aan vijanden die al minder dan de helft van hun levenspunten hebben.</li></ul>
    <p>Een goede opstelling mengt de soorten: infanterie aan de bocht (vertraagt), boogschutters daarachter met bereik over de weg, ruiterij bij het einde van de weg om te vellen wat nog doorkomt, en ondersteuning in het midden.</p>
    <h4 style="margin:12px 0 4px">De klassen (artes)</h4>
    <p>Vanaf bepaalde levels leert een eenheid artes van zijn klasse; je kiest er vier. De schuine tekst achter elke klasse zegt waar ze het best in is.</p>
    <ul><li><b>Hopliet</b> (zware infanterie): vertraagt vijanden, geeft torens in de buurt extra schade, later +20% bereik en +1 leven voor het kamp na elke golf. <i>Verdediger en frontlijn.</i></li>
    <li><b>Spartaan</b> (voorvechter): veel extra schade, slagen negeren een deel van het pantser, de eerste treffers van elke golf doen driedubbele schade. <i>Pure schade op korte afstand.</i></li>
    <li><b>Boogschutter:</b> negeert de helft van het pantser, schiet sneller en dubbel, groter bereik en treft ook vijanden naast het doelwit. <i>Bereik en tempo.</i></li>
    <li><b>Cavalerie:</b> eerste treffers van een golf dubbele schade, veel tempo, negeert 40% pantser, elke vijfde treffer driedubbel. <i>Snelle uitvallen.</i></li>
    <li><b>Priester:</b> torens in de buurt en alle torens doen meer schade, genezing voor het kamp na elke golf, extra beloning. <i>Steun voor het hele team.</i></li>
    <li><b>Centurio</b> (commandant): grote en zeer grote kringen met extra schade voor je torens, alle torens +5%, extra beloning. <i>Aura en leiding.</i></li>
    <li><b>Genie</b> (bouwers, machines): +30% bereik, schoten die het pantser negeren, schade aan meerdere vijanden. <i>Het grootste bereik van allemaal.</i></li>
    <li><b>Verkenner:</b> extra bereik, vertraagt vijanden elke tweede treffer, extra beloning. <i>Vertragen en buit.</i></li>
    <li><b>Myth</b> (mythische wezens): vertraagt, treft meerdere vijanden, geneest het kamp, en alle torens een beetje sterker. <i>Veelzijdig.</i></li></ul>
    <h4 style="margin:12px 0 4px">Tier en level</h4>
    <p>Een soldaat van <b>tier 1 tot 4</b> heeft ongeveer 1, 1,6, 2,4 en 3,2 keer de basisstats van zijn soort. Elke <b>gradus</b> (level) geeft er 2,5% bij. <b>Helden</b> zijn nog sterker (ongeveer als een tier 4-soldaat vanaf level 1) en hebben een eigen vaardigheid; zie het kopje over helden.</p>` },
  { id:"helden", t:"Helden: zeldzaam en uniek", b:`
    <p>Helden zijn legendarische soldaten met een eigen verhaal en een eigen vaardigheid vanaf het begin. Ze zijn sterk, dus <b>moeilijk te krijgen</b>:</p>
    <ul><li>Een held verschijnt pas vanaf een bepaald <b>Castra-niveau</b> (Aeneas direct, anderen later) en nadat je zijn spoor hebt gevonden tijdens het jagen.</li>
    <li>Je doorloopt zijn keten: vijanden verslaan, een gevecht winnen en hem in het Latijn overtuigen. Daarna woont hij in je Heroum.</li>
    <li>Praat met je helden in het Heroum voor <b>fides</b> (vertrouwen): daarmee mag hij hoger levelen.</li>
    <li>Per gevecht doen maximaal 1 tot 3 helden mee, afhankelijk van het niveau van je Heroum. De rest van je legertje bestaat uit soldaten.</li>
    <li>Op <b>gradus 25</b> vraagt een held om een persoonlijke opdracht; daarna kies je één van twee (Ulixes: drie) specialisaties. Op <b>gradus 40</b> volgt een tweede opdracht en wordt hij een prestigevorm met een unieke arte.</li></ul>` },
  { id:"jacht", t:"Op jacht: vechten en vangen", b:`
    <p>Loop door het <b>hoge, donkere gras</b>: daar kun je vijanden ontmoeten. Het gevecht gaat in beurten. Kies een aanval (<b>moves</b>): <b>Oppugna</b> is gratis, de andere moves hebben beperkte punten (PP) en verschillen in kracht en nauwkeurigheid. <b>Defende</b> halveert de schade van de vijand deze beurt.</p>
    <p><b>Vangen:</b> een verzwakte vijand kun je vangen. Een vraag over een Latijns woord (uit de frequentielijst: wat betekent het?) goed beantwoorden verhoogt de kans, maar is niet verplicht. De kans hangt af van zijn levenspunten, zijn tier en je level; een <b>slapende</b> of <b>bange</b> vijand is makkelijker te vangen, en zeldzame wezens (draken, feniks, gevleugelde paarden) zijn lastiger te werven dan gewone vijanden. Bazen kun je niet vangen.</p>
    <p>Na het gevecht krijg je XP en soms grondstoffen. Wie vlucht verliest niets, maar krijgt ook niets.</p>
    <p><b>Levenspunten blijven:</b> een soldaat of held houdt wat hij in het gevecht verloren heeft (je ziet een balkje bij zijn naam). Valt hij om, dan is hij een tijd buiten gevecht en komt hij terug met een kwart van zijn leven. Genezen kan bij de <b>put</b>, in het <b>Hospitium</b>, bij de <b>rustplekken</b> in de landen, bij het <b>altaar</b> (veldactie) en bij de genezer van het Valetudinarium. Langzaam herstellen ze ook vanzelf (ongeveer een half procent per minuut). De dux vecht altijd met vol leven.</p>` },
  { id:"gevecht", t:"Het gevecht: elementen, statussen en stages", b:`
    <p><b>Schade</b> hangt af van de <b>aanval</b> (impetus) van jou tegenover de <b>verdediging</b> (tutela) van de vijand, de kracht van de move en een beetje toeval (de schade schommelt 15%). Een hoge verdediging maakt je sterk, maar nooit onaantastbaar. Wie sneller is (<b>celeritas</b>) gaat eerst; bij gelijke snelheid beslist het toeval.</p>
    <p><b>Elementen:</b> mythische wezens en helden hebben een of twee elementen: <b>ignis</b> 🔥 (vuur), <b>aqua</b> 💧 (water), <b>terra</b> 🪨 (aarde), <b>aer</b> 🌬️ (lucht), <b>umbra</b> 🌑 (schaduw) en <b>lux</b> ☀️ (licht). Water wint van vuur, vuur van aarde, aarde van lucht en lucht van water. Licht en schaduw zijn elkaars tegenpool. Een move met een element is <b>1,5× zo sterk</b> tegen een element dat hij verslaat en <b>0,75×</b> tegen een element dat hem weerstaat (bij twee elementen tellen ze samen). Hoort het element van je move bij je eenheid zelf, dan krijg je 25% extra (<b>STAB</b>). Gewone soldaten hebben geen element en vechten met hun wapen: infanterie wint van ruiterij, ruiterij van afstand, afstand van infanterie. Een ▲ of ▼ bij een move laat zien hoe sterk hij nu is.</p>
    <p><b>Elke move met een element heeft een kleine bijwerking:</b> ignis kan een <b>brandwond</b> geven, aqua maakt de vijand <b>trager</b>, terra verlaagt zijn <b>verdediging</b>, aer zijn <b>nauwkeurigheid</b>, umbra maakt hem <b>bang</b> en lux kan hem in <b>slaap</b> brengen.</p>
    <p><b>Statussen</b> (maximaal één tegelijk, alleen in dit gevecht):</p>
    <ul><li>🩸 <b>Vulnus</b> (wond): aan het eind van elke beurt verlies je 1/16 van je levenspunten.</li>
      <li>🔥 <b>Ustio</b> (brandwond): zelfde schade als bij een wond, en je aanval is de helft zo sterk.</li>
      <li>💤 <b>Somnus</b> (slaap): 1 tot 3 beurten kun je niets doen, daarna word je wakker.</li>
      <li>😨 <b>Pavor</b> (schrik): je bent half zo snel en slaat 1 op de 4 keer een beurt over.</li></ul>
    <p><b>Stages:</b> aanval, verdediging, snelheid, nauwkeurigheid en ontwijken kunnen stap voor stap stijgen (⬆) of dalen (⬇), tot zes stappen. Elke stap is ongeveer anderhalf keer zo veel of zo weinig. Je ziet ze naast de naam. Ze blijven tot het gevecht voorbij is of je wisselt van soldaat. Een voltreffer 💥 negeert jouw dalende stages en de stijgende stages van de vijand.</p>` },
  { id:"saccus", t:"Saccus: voorwerpen, mercator, ontmoetingen en vissen", b:`
    <p>In je <b>saccus</b> (menu ☰ → Sacculus) zitten voorwerpen die echt bij de Romeinen hoorden. Elk voorwerp heeft een Latijnse naam en een korte uitleg:</p>
    <ul><li>🍶 <b>Posca</b> (zure wijn met water, de drank van soldaten): geneest 30%. 🥖 <b>Buccellatum</b> (soldatenbeschuit): 15%. 🍯 <b>Mulsum</b> (honingwijn): 60%.</li>
    <li>⚗️ <b>Theriaca</b> (het wondermiddel van Romeinse artsen): zet een gewonde soldaat of held weer op de been, met de helft van zijn leven.</li>
    <li>🌿 <b>Suffimentum</b> (rookwerk van kruiden): 100 stappen lang komen zwakkere wilde vijanden niet op je pad (alleen vijanden met een lager level dan je eerste soldaat).</li>
    <li>🪙 <b>Viaticum</b> (het reisgeld van een rekruut) en 💰 <b>Donativum</b> (het geldgeschenk aan soldaten): geef het mee als je een vijand wilt werven. +15% en +30% kans, ook als het niet lukt is het geschenk weg.</li>
    <li>🎣 <b>Hamus</b> (vishaak): hiermee kun je aan het water vissen. Hij blijft in je saccus.</li></ul>
    <p><b>Kopen</b> doe je bij de <b>mercator</b> in het kamp (☰ → Sacculus, onder "Mercator"). <b>Vinden</b> kan ook: in verborgen vondsten, en trainers en kampioenen geven soms een posca of mulsum. In het gevecht heeft het menu een knop <b>Saccus</b>: je gebruikt dan een geneesmiddel voor je soldaat, maar dat kost je beurt.</p>
    <p><b>Ontmoetingen:</b> in elk soort terrein hoort een vaste lijst van twaalf soorten vijanden, met vaste kansen (gewone vijanden vaak, zeldzame zelden, een enkele heel zelden). De eerste drie stappen na het betreden van een kaart of na een gevecht zijn veilig. Hoe hoger je praetorium, hoe hoger de vijanden die je tegenkomt.</p>
    <p><b>Vissen:</b> heb je een hamus, loop dan tegen het water aan (of tik op het water naast je). Er kan iets bijten dat in dat water thuishoort. Niet elk land heeft viswater.</p>` },
  { id:"nundinae", t:"Marktdag (nundinae) en een wereld die verandert", b:`
    <p>De Romeinen hielden om de acht dagen een <b>marktdag</b>, de <i>nundinae</i>. Dat doen wij ook: elke achtste dag (voor iedereen dezelfde dag) is het marktdag. Je ziet dan een chip <b>🏺 Nundinae</b> in de balk bovenin. Op marktdag:</p>
    <ul><li>staat er in elk land een <b>marktkraam</b> bij de reisplek (praat met de mercator): je kunt daar je saccus vullen, ook buiten het kamp;</li>
    <li>is alles <b>20% goedkoper</b>, en is er <b>libum</b> (offerkoek) te koop, alleen op marktdag;</li>
    <li>liggen er <b>twee extra verborgen vondsten</b> in elk land (er is veel volk op de been).</li></ul>
    <p>Het menu van de saccus vertelt hoeveel dagen het nog duurt tot de volgende marktdag.</p>
    <p><b>Een wereld die verandert:</b> grote gebeurtenissen laten sporen na. Heb je Ardea verdedigd, het labyrint van Kreta schoongemaakt, Alesia of Thermopylae meegemaakt, dan praten de mensen op die plek anders: eerst bezorgd, daarna opgelucht. Spreek ze aan en lees wat ze zeggen. Kom je daarna een land weer binnen, dan meldt het spel de verandering.</p>` },
  { id:"tabulae", t:"Tabulae: kaarten met bonussen", b:`
    <p>Vanaf <b>Castra-niveau 5</b> krijg je de <b>Tabulae</b>: kaarten die <b>blijvende bonussen</b> geven aan je hele account. Je opent ze met het menu ☰ → <b>Tabulae</b>. Aeneas kondigt ze aan als je niveau 5 haalt en schenkt je een eerste trekking.</p>
    <h4 style="margin:12px 0 4px">Kaarten trekken</h4>
    <ul><li>De <b>eerste trekking van elke dag is gratis</b> (🎁).</li>
    <li>Daarna gebruik je eerst je <b>kaartentrekkingen</b> (🎟️), die je verdient met opdrachten, missies en nieuwe helden, en anders betaal je <b>5 roem</b> (🏆) per trekking. Roem win je met missies.</li>
    <li>Elke trekking geeft één kaart: eerst bepaalt het toeval hoe zeldzaam ze is (<b>gewoon 60%</b>, <b>bijzonder 28%</b>, <b>zeldzaam 12%</b>), daarna welke kaart binnen die zeldzaamheid (elke kaart is even waarschijnlijk).</li>
    <li><b>Medelijden:</b> als je 9 trekkingen achter elkaar geen zeldzame kaart had, is de 10e zeker zeldzaam.</li></ul>
    <h4 style="margin:12px 0 4px">Sterren</h4>
    <p>Trek je een kaart die je al hebt, dan wordt ze sterker. Het aantal exemplaren bepaalt de sterren:</p>
    <p style="text-align:center"><b>1</b> exemplaar = ★ · <b>2</b> = ★★ · <b>4</b> = ★★★ · <b>7</b> = ★★★★ · <b>12</b> = ★★★★★</p>
    <p>De bonus is het aantal sterren maal de waarde per ster, en de bonussen van al je kaarten tellen op. Zeldzamere kaarten zijn sterker en specialistischer, maar je trekt ze minder vaak.</p>
    <h4 style="margin:12px 0 4px">De kaarten</h4>
    ${typeof CASTRA_CARDS!=="undefined" ? (()=>{ const n = r=>CASTRA_CARDS.filter(c=>c.rar===r).length;
      return `<table style="width:100%;border-collapse:collapse;font-size:14px"><tr style="text-align:left"><th>Kaart</th><th>Soort</th><th>Kans per trekking</th><th>Bonus per ster</th><th>Op ★5</th></tr>` + CASTRA_CARDS.map(c=>{
        const R = CASTRA_CARD_RARITY[c.rar], p = Math.round(R.w/n(c.rar)*10)/10, clean = t=>t.replace(/(\d)\.(\d)/g,"$1,$2").replace(/ \(geldt[^)]*\)/,"").replace(/ \(1 per 2 sterren\)/,""), per = c.eff==="lives" ? "+½ leven (1 per 2 sterren)" : clean(c.txt(c.per)), max = c.eff==="lives" ? "+"+Math.floor(c.per*5)+" levens voor het kamp" : clean(c.txt(c.per*5));
        return `<tr style="border-top:1px solid #c2a96f"><td><b>${esc(c.la)}</b></td><td style="color:${R.col}">${R.nm}</td><td>${String(p).replace(".",",")}%</td><td>${esc(per)}</td><td>${esc(max)}</td></tr>`; }).join("") + `</table>`; })() : ""}
    <p class="note" style="margin-top:6px">Een gewone kaart naar ★5 vraagt gemiddeld rond de honderd trekkingen, een zeldzame ruim vierhonderd. Daar hoef je niet naar te streven: ook ★1 en ★2 helpen al.</p>
    <h4 style="margin:12px 0 4px">Waar werken ze?</h4>
    <ul><li>De <b>gevechtskaarten</b> (Vires, Celeritas, Acies, Gelu, Murus, Praeda en de vijf typekaarten) werken in de gewone tower defence. Je ziet ze samengevat onder de kaart, en in de Legio tellen ze niet mee, zodat iedereen daar dezelfde regels heeft.</li>
    <li><b>Horrea</b> verhoogt de productie van je producenten, <b>Disciplina</b> de ervaring van je soldaten en helden, en <b>Fabri</b> laat gebouwen in het kamp sneller bouwen (voor bouwwerken die je daarna start).</li>
    <li>Kaarten die je nog niet hebt, staan met een ❔ in het menu, met de waarde per ster, zodat je weet waar je naar zoekt.</li></ul>`},
  { id:"berg", t:"Bergen, ledges, rotsen en geluid", b:`
    <p>In sommige landen loop je niet over een vlakte maar langs <b>terrassen in de berg</b> (nu: de bergen van Graecia, linksboven). Een <b>klifwand</b> houdt je tegen, maar er zijn <b>hellingen</b> (zandpaden) om omhoog te lopen, en <b>ledges</b>:</p>
    <ul><li>⛰️ <b>Ledge</b> (een rand met kleine pijltjes): loop er in de richting van het pijltje tegenaan en je <b>springt</b> over de rand en landt twee tegels verder. Zo ga je snel naar beneden. Terug omhoog kan niet: dan neem je de helling.</li>
    <li>🪨 <b>Rots</b>: heb je een <b>hopliet of spartaan</b> in je leger, dan duw je een rots één tegel door er tegenaan te lopen. Hij kan niet op een helling of een ledge. Met een rots uit de weg bereik je vaak een kist die niet op je route ligt. Verlaat je de kaart en kom je terug, dan staat de rots weer op zijn plek. Zonder sterke eenheid is hij te zwaar (<i>Saxum grave est</i>).</li>
    <li>De terrassen zelf zijn bergterrein (<b>Mons</b>): daar kun je vijanden ontmoeten, op de zandpaden niet.</li></ul>
    <p><b>Sparta, de bergstad:</b> in Laconia loop je langs <b>terrassen met trappen</b>: een plateau met een rand van rotsblokjes, een klifwand eronder en een trap erdoorheen. Op een tweede niveau erbovenop kom je alleen via een tweede trap. Van opzij kun je er niet op.</p>
    <p><b>Kronkelende paden, meertjes en bossen:</b> alleen Latium, Roma en Gallia hebben nog rechte (Romeinse) wegen. In de andere landen kronkelt de weg door het landschap, met meertjes (in de woestijn oases) en bossen eromheen. De weg loopt nog steeds langs de poorten, de trainers en de deuren, en je kunt bij een meertje vissen als je een hamus hebt.</p>
    <p><b>Het menu van het jachtgevecht:</b> zoals in Pokémon heeft het gevecht vier grote knoppen. <b>Pugna</b> (vechten) opent je aanvallen en <b>Defende</b>; <b>Saccus</b> (zak) opent je voorwerpen en <b>Capere</b> (vangen); <b>Milites</b> (soldaten) laat je van soldaat wisselen; <b>Fuga</b> (vlucht) is direct. Links vraagt het scherm wat je soldaat gaat doen.</p>
    <p><b>Het fort in de tower defence:</b> aan het eind van het pad staat je fort. Vijanden die het bereiken, lopen niet weg maar hakken erop in tot je ze verslaat; het fort schiet zelf ook terug, harder naarmate je Praetorium hoger is. Je verliest pas als de levenspunten van het fort op zijn (10 levens = 1000 punten; een gunst als Murus geeft er punten bij). Zet dus ook een paar soldaten vlak bij het fort, dan maak je vijanden af die erop inhakken. In het Colosseum en de Legio telt nog het oude systeem: elke vijand die doorbreekt, kost een leven.</p>
    <p><b>De held op het veld (Dux in acie):</b> in de missies en de wekelijkse uitdaging loopt er een aanvoerder met een gouden kring en een kroontje over het veld. Tik op een plek op de kaart (zonder dat je een soldaat gekozen hebt) en hij loopt erheen; hij vecht met de vijand die het dichtst bij hem staat. Vóór de eerste golf kies je wie het is: je eigen <b>Dux</b> (even sterk als je beste soldaat) of een van je helden (die telt dan mee voor het maximum aantal helden en krijgt na een overwinning ervaring). Onder de kaart staan zijn twee vaardigheden; na gebruik moeten ze weer opladen. <b>Ictus</b> (iedereen): een zware slag rondom de held. De tweede hangt af van zijn soort: <b>Testudo</b> (voetvolk, vijanden in de buurt vertragen), <b>Imber sagittarum</b> (afstand, pijlenregen), <b>Impetus equitum</b> (ruiterij, een tijd veel sneller), <b>Sanatio</b> (ondersteuning, het fort herstellen) of <b>Fulmen</b> (mythisch, bliksem op de sterkste vijand). Tip: laat hem de vijanden opvangen die bij het fort aankomen.</p>
    <p><b>Sterren per missie:</b> een gewonnen missie geeft één tot drie sterren, afhankelijk van wat het fort overhoudt: ★★★ bij minstens 90% van zijn levenspunten, ★★ bij minstens 50%, anders ★. Je beste resultaat blijft bewaard; in de missielijst zie je per missie je sterren en bovenaan het totaal. Elke nieuwe ster levert één keer aes (15 per moeilijkheidstrap) en 2 roem op. Een missie opnieuw spelen voor meer sterren loont dus.</p>
    <p><b>Poorten en splitsingen:</b> op sommige kaarten komen de vijanden door meer dan één poort. Bij elke poort staat een bordje met een Romeins cijfer (I, II, III). In de pauze wappert een rode vlag 🚩 bij de poort waar de volgende golf binnenkomt; dichte poorten hebben een slot 🔒. Onder de kaart staat het ook in het Latijn, bijvoorbeeld <i>Proxima ala per portam II venit</i> (de volgende golf komt door poort II). Elke missie heeft een vast rooster: de eerste golf komt door poort I, daarna wisselt het, en de laatste golf komt door alle poorten tegelijk. Op andere kaarten splitst het pad zich: ruiters en snelle vijanden nemen de brede omweg (🐎), alle andere vijanden de korte weg (⚔️). Tip: tussen twee golven kun je soldaten terugnemen en opnieuw neerzetten bij de poort die open gaat. In het Colosseum en de Legio lopen de vijanden nog om en om over alle banen.</p>
    <p><b>Voetvolk houdt vijanden tegen:</b> in de missies houdt een infanterist die direct naast het pad staat een vijand tegen die langskomt (⚔️ boven de vijand). De vijand blijft staan en slaat op je soldaat; daarbij verschijnt een blauwe uithoudingsbalk. Is die leeg, dan ligt je soldaat 5 seconden neer (💫) en loopt de vijand door; daarna staat hij weer op. Een infanterist houdt één vijand tegen, vanaf verbeterniveau II twee. Ook je held op het veld houdt een vijand tegen als hij op of vlak naast het pad staat (en niet loopt). Zet dus voetvolk vooraan langs het pad en boogschutters erachter: die schieten op de vijanden die staan te vechten. Ruiters slaan minder hard op voetvolk (infanterie verslaat ruiterij).</p>
    <p><b>Latijn levert goud op (Quaestio aurea):</b> in de missies staat tussen de golven (en vóór de eerste) een woordvraag klaar. Goed = goud om je soldaten te verbeteren: 10 plus 3 per moeilijkheidstrap, en bij meerdere goede antwoorden op rij een reeksbonus (tot +15). Per pauze kun je tot drie vragen doen. Fout kost niets: je ziet de goede betekenis en het woord komt later terug. Hoe zwaarder de streek, hoe minder gewone woorden; vanaf trap 3 vraagt het spel soms ook andersom (Nederlands → Latijn) en vanaf trap 4 zijn er vier keuzes. Zolang er een vraag openstaat, start de volgende golf niet vanzelf.</p>
    <p><b>Nieuwe kaarten in zwaardere streken:</b> elke missie heeft een moeilijkheidstrap van 1 (Latium) tot 5 (Aegyptus en Africa). Hoe zwaarder, hoe meer soorten kaarten er tussen de golven kunnen verschijnen; de eerste keer staat er een rood label <b>Nieuw!</b> op. Trap 2: <b>Ignis</b> (een vuurkuil op het pad; samen met Fossa extra sterk) en <b>Signum aquilae</b> (een adelaarsstandaard op een vrije tegel: soldaten binnen 2 tegels +20% schade). Trap 3: <b>Fulmen Iovis</b> (bliksem op de 5 sterkste vijanden) en <b>Ballista</b> (een werpgeschut met spatschade dat niet meetelt voor je slagorde). Trap 4: <b>Pluvia sagittarum</b> (pijlenregen over de hele kaart) en <b>Aegis</b> (8 seconden geen schade aan het fort). Trap 5: <b>Ira deorum</b> (alle vijanden −30%, het fort +10%). Fulmen, Pluvia, Aegis en Ira zijn eenmalige krachten: ze komen in een balk onder de kaart en je gebruikt ze wanneer jij wilt, tijdens een golf. Een standaard of ballista zet je neer door op een oplichtende vrije tegel te tikken.</p>
    <p><b>Soldaten verbeteren tijdens het gevecht:</b> in de missies en de wekelijkse uitdaging verdien je <b>goud</b> (🪙, links in de balk): je begint met 20, krijgt 3 per verslagen vijand (genezers, schilddragers en mythische wezens meer) en 15 na elke golf. Tik op een soldaat die al staat: je ziet zijn bereik en een paneel. Met <b>Verbeteren</b> gaat hij een niveau omhoog (★ tot ★★★, voor 20, 40 en 70 goud): per niveau +25% schade, +10% bereik en 12% sneller. Dat kan ook midden in een golf. Het niveau geldt alleen voor deze missie. Tussen de golven kun je hem ook <b>terugnemen</b>; je krijgt dan de helft van het goud terug. De kaart <b>Aurum</b> geeft 40 goud extra.</p>
    <p><b>Doelkeuze per soldaat:</b> in hetzelfde paneel kies je onder 🎯 <b>Doel</b> waar een soldaat op mikt: <b>Primus</b> (eerste: de vijand die het verst op het pad is; standaard, en boogschutters kiezen dan eerst genezers en schilddragers), <b>Ultimus</b> (de achterste), <b>Fortissimus</b> (de vijand met de meeste levenspunten) of <b>Proximus</b> (de dichtstbijzijnde). Het spel onthoudt je keuze per soldaat, ook in volgende missies. Voetvolk slaat altijd eerst de vijand die het tegenhoudt.</p>
    <p><b>Kaarten tussen de golven (Dona):</b> vanaf Castra-niveau 6 trek je na elke golf (behalve de laatste) drie kaarten en kies je er één; die geldt voor de rest van de missie. Kaarten zijn <b>gewoon</b> (bruin), <b>zeldzaam</b> (blauw) of <b>episch</b> (paars); hoe verder in de missie, hoe vaker zeldzaam of episch. Eén keer per missie mag je <b>opnieuw trekken</b>. Er zijn bonussen voor al je soldaten of voor één soort (Sagittarii, Pedites, Equites), kaarten die vijanden vertragen (Gelu, Tempestas), het fort herstellen (Murus, Restitutio), een extra plek in de slagorde (Miles additus), energie voor bevelen, kaarten voor je held (Virtus ducis, Animus) en <b>vallen</b>: Tribuli (kraaienpoten, elke vijand verliest één keer 12% van zijn levenspunten) en Fossa (een modderkuil, vijanden lopen daar op halve snelheid). Een val leg je door op een oplichtende tegel van het pad te tikken; de volgende golf start pas als hij ligt.</p>
    <p><b>Het fort versterken:</b> in het Praetorium (en na elk gevecht) vind je de knop <b>🏰 Het fort versterken</b>. Daar maak je het fort sterker met grondstoffen, zonder bouwtijd. Aanval: <b>Vis</b> (meer schade), <b>Celeritas</b> (sneller schieten), <b>Ambitus</b> (groter bereik). Verdediging: <b>Murus</b> (meer levenspunten). Een gewone versterking gaat nooit hoger dan het level van je Praetorium. Daarna komen bijzondere versterkingen die je één keer koopt: <b>Sagittae geminae</b> (op twee vijanden tegelijk schieten, vanaf Vis 5 en Praetorium 5), <b>Ballista</b> (elk vijfde schot een zware bout, vanaf Celeritas 4 en Praetorium 6), <b>Refectio</b> (na elke golf 5% herstel, vanaf Murus 5 en Praetorium 5) en <b>Oleum fervens</b> (kokende olie op wie op het fort inhakt, vanaf Murus 8 en Praetorium 8). Het gevechtsrapport laat zien hoeveel levenspunten het fort nog had en hoeveel schade het zelf deed.</p>
    <p><b>Vluchten en vangen in het jachtgevecht:</b> met <b>Fuga</b> (vlucht) probeer je te ontsnappen. Dat kost een beurt: lukt het niet, dan valt de vijand gratis aan. Sneller dan de vijand betekent meer kans, en elke nieuwe poging maakt de kans groter. Voor een trainer kun je niet vluchten. Ook een <b>Capere</b>-poging (via Saccus) is een volledige beurt: breekt het touw, dan grijpt de vijand zijn kans. Je hebt drie pogingen per gevecht. Onder de levensbalk van je eigen soldaat staat een blauwe <b>ervaringsbalk</b>: zo zie je hoever je bent naar het volgende level.</p>
    <p><b>Bouwen kost tijd:</b> alle gebouwen in het kamp gaan tot level 10. Elke verbetering kost grondstoffen en echte tijd, en die tijd loopt flink op: van twee minuten voor level 2 tot bijna twee dagen voor level 10. De bouw loopt door als je weg bent. Je hebt één bouwer; een tweede krijg je met Praetorium 4 en een derde met Praetorium 8. Een gebouw gaat nooit boven het level van het Praetorium. De kaart Fabri (bij de Tabulae) laat je gebouwen tot 15% sneller bouwen; dat geldt voor bouwwerken die je daarna start.</p>
    <p><b>Verborgen plekken voor mythische wezens:</b> mythische wezens (satyrs, nimfen, centauren, sirenen, de feniks, adelaars van Iuppiter en meer) leven niet in het gewone gras. Je vindt ze alleen in grotten en op <b>verborgen plekken</b>: kleine stukken hoog gras die er niet anders uitzien, bij een bron, een eik, een kust of een oud monument die bij het wezen horen. De eerste keer dat je zo'n plek betreedt, meldt het spel haar naam. Sommige wezens laten zich alleen op bepaalde tijden zien: sirenen bij avond en nacht, de feniks en de adelaars overdag. Ze komen niet vaak voor, dus blijf zoeken.</p>
    <p><b>Het kerkhof van Roma:</b> ten zuiden van de trap naar de catacomben ligt een kerkhof. Alleen daar (en in de catacomben) vind je schimmen: de Umbra, de Lemur en de Larva. Ze komen niet vaak voor, dus loop er rustig rond.</p>
    <p><b>Afsluitingen:</b> de versperringen (poorten) zitten niet meer in een rechte rij bomen. Een bosrand kronkelt over de kaart, of de doorgang loopt als een smal pad tussen twee meertjes; de opening is één tegel breed en daar staat de versperring.</p>
    <p><b>Levende omgeving:</b> hoog gras ritselt als je erdoorheen loopt, water glinstert en rimpelt, zand krijgt voetstappen, een sprong geeft een stofwolkje, en er fladderen overdag vlinders (in groene landen) en 's nachts vuurvliegjes rond. Heeft je apparaat "minder beweging" aan, dan zie je die effecten niet.</p>
    <p><b>Geluid:</b> kleine, zachte geluidjes voor stappen, een sprong, een rots, een vondst en een aankoop. Aan of uit zet je in het menu ☰ → <b>Sonus</b>. Er is nog geen muziek.</p>` },
  { id:"contub", t:"Je contubernium, wisselen, trainers en insignia", b:`
    <p>Een <b>contubernium</b> waren acht legionairs die één tent deelden. Zo heet ook je groep van maximaal <b>acht soldaten</b>. Alleen zij kunnen op jacht mee; beheer ze in het menu ☰ → <b>Contubernium</b> (erin of eruit, vooraan zetten). Wie niet meegaat, rust in de barakken en krijgt toch een beetje ervaring.</p>
    <p><b>Wisselen:</b> in een gevecht kun je met 🔄 <b>Wissel</b> een andere soldaat uit je contubernium inzetten. Dat kost je beurt: de vijand slaat toe. Valt je soldaat om en heb je nog een gezonde reserve, dan kies je meteen een nieuwe, zonder beurt te verliezen. Pas als niemand meer kan vechten, verlies je. Wie omviel is gewond; wie meevocht en overleefde krijgt de helft van de ervaring.</p>
    <p><b>Trainers:</b> langs de weg staan jagers die naar de weg kijken. Sta je in hun rij (tot vier tegels ver, zonder boom of rots ertussen) of naast hen, dan roepen ze <b>!</b> en lopen ze naar je toe om je uit te dagen. Naast of achter hen ziet een trainer je niet. Een trainer heeft <b>twee of drie soldaten</b>: eerst zie je hoeveel (de schilden onder zijn naam), daarna komen ze een voor een het veld in. Na elke verslagen soldaat kies je opnieuw wie je stuurt. Beantwoord eerst een Latijnse vraag (goed = extra gloria), en vecht dan. Trainers kun je niet vangen. Morgen zijn ze weer klaar voor een rematch; de bode (<i>tabellarius</i>) meldt dat in het lijstje van vandaag.</p>
    <p><b>Insignia:</b> de kampioen in het huis van elk land geeft je bij de eerste overwinning een insigne. Alle elf maakt je tot <i>Imperator</i>. Bekijk ze in het menu ☰ → Insignia.</p>` },
  { id:"td", t:"Tower defence: je kamp verdedigen", b:`
    <p>Via de <b>Porta praetoria</b> kom je bij de campagnekaart met missies. In een missie lopen vijanden langs een weg naar je kamp. Je zet soldaten en helden als <b>torens</b> naast de weg. Ze schieten zelf op alles binnen hun <b>bereik</b>.</p>
    <ul><li><b>Scherm:</b> de kaart vult het scherm; je eenheden en knoppen staan onderin. Met <b>⛶ Full-screen</b> wordt de kaart nog groter (op een telefoon werkt het het best liggend).</li>
    <li><b>Plaatsen:</b> kies een eenheid onderin en tik op een lege plek. Een cirkel laat het bereik zien (groen = hier mag je staan).</li>
    <li><b>Verplaatsen:</b> tik op een eenheid om zijn bereik te zien. Tik dan op een lege plek om hem te verplaatsen, of nogmaals op hem om hem terug te nemen. Dit kan zolang er geen golf loopt.</li>
    <li><b>Golven:</b> start een golf als je klaar bent. Elke vijand die je kamp bereikt kost een leven. Win je de laatste golf, dan krijg je de beloning.</li>
    <li><b>Impete! en State!:</b> met energie geef je je torens tijdelijk meer schade of vertraag je alle vijanden.</li>
    <li><b>Samen sterk:</b> sommige combinaties (bijvoorbeeld een ondersteuner naast boogschutters) geven extra bonussen. Onderaan zie je welke actief zijn.</li></ul>` },
  { id:"opdrachten", t:"Opdrachten (❗ 💬 ❓)", b:`
    <p>Mensen in de wereld geven opdrachten. Je herkent ze aan een teken boven hun hoofd:</p>
    <ul><li><b>❗</b> iemand heeft een nieuwe opdracht voor je. <b>Hoe accepteer je die?</b> Loop naar die persoon (of tik op hem) en praat met hem: druk op <b>💬 Praat</b>. Hij vertelt wat hij nodig heeft, daarna kies je <b>Accipio</b> (aannemen) of <b>Nunc non</b> (nu niet).</li>
    <li><b>💬</b> hier moet je praten voor een stap van een lopende opdracht.</li>
    <li><b>❓</b> de opdracht is klaar: ga terug naar de gever voor je beloning.</li></ul>
    <p>Bewoners die rondlopen (boeren, soldaten, kinderen) hebben ook opdrachten; blijf even staan als ze bewegen. Je lopende opdrachten zie je bovenaan het scherm en in het <b>Diarium</b> (menu ☰). Opdrachten passen bij de persoon: een boer mist een dier, een soldaat vraagt om een gevecht.</p>` },
  { id:"veld", t:"Versperringen en veldacties", b:`
    <p>Elk land heeft <b>heggen</b> dwars over de kaart met één opening op de weg. Daar staat een <b>versperring</b> die je met de juiste klasse in je leger opruimt:</p>
    <ul><li>🪨 <b>Rots</b>: een hopliet of spartaan breekt hem.</li>
    <li>🪵 <b>Omgevallen boom</b>: een genie (bouwer) ruimt hem op.</li>
    <li>🗿 <b>Vervloekt altaar</b>: een priester of mythisch wezen reinigt het (en geneest je gewonde soldaten).</li>
    <li>⛺ <b>Verlaten legerplaats</b>: een centurio voert de soldaten aan.</li></ul>
    <p>Loop ertegenaan of tik erop: het spel vraagt of je wilt beginnen en kiest de beste eenheid. Heb je de klasse niet, dan kun je <b>arbeiders inhuren</b> voor grondstoffen, dus je komt nooit vast te zitten. Een opgeruimde versperring blijft weg.</p>
    <p>Daarnaast liggen er in elk land <b>veldacties</b> (rots, boom, altaar, legerplaats en 👣 sporen voor een verkenner of ruiter) die elke dag terugkomen en grondstoffen opleveren.</p>
    <p><b>Verborgen voorwerpen:</b> op elke kaart ligt per dag een paar kleine vondsten verstopt: een muntje, aren graan, droog hout, soms een oude fibula. Je ziet ze niet, maar als je dichtbij komt (twee tegels) glimt er een klein ✦. Loop erover en je vindt iets. De volgende dag liggen ze ergens anders.</p>
    <p><b>De markeringen boven personen en deuren:</b> een gouden <b>!</b> betekent dat hier een <b>nieuwe opdracht</b> is, een blauwe <b>💬</b> dat je hier moet praten voor een opdracht die al loopt, en een groene <b>?</b> dat een opdracht <b>klaar</b> is en je je hier kunt melden. Loop naar de persoon toe en tik op hem (of druk op de knop 💬) om te praten. Zie je zo'n teken boven een deur, dan staat zulk iemand binnen. Wie je nog niet kunt zien (sommige dingen in de wereld gaan pas open op een hoger Castra-niveau), heeft ook geen teken.</p>
    <p><b>Opdrachten in het Diarium:</b> een opdracht is <i>nog dicht</i>, <i>beschikbaar</i>, <i>bezig</i>, <i>klaar om in te leveren</i> of <i>afgerond</i>. Het Diarium zegt hoeveel opdrachten nog dicht zijn; open nieuwe landen om ze te ontdekken.</p>
    <p><b>Terugknop:</b> de knop ‹ linksboven en het schildje ernaast gaan altijd naar het hoofdmenu van Certamen. Eerst vraagt het spel of je wilt opslaan (in je profiel, zodat je op een ander apparaat verder kunt). Op dit apparaat wordt je voortgang altijd bewaard. Naar het kamp ga je met het menu ☰ → Castra (snelle reis).</p>` },
  { id:"latijn", t:"Latijn lezen", b:`
    <p>Tik op een onderstreept woord voor de Nederlandse betekenis, en op ⓘ voor de hele zin. Zo leer je vanzelf: de teksten gebruiken steeds dezelfde eenvoudige woorden en zinnen. Het spel houdt bij welke woorden je opzoekt; je docent ziet alleen een optelling per woord, geen namen.</p>
    <p>Je <b>metgezel</b> in het kamp stelt soms een korte vraag over een lastig woord. Goede antwoorden leveren beloningen op; je kunt altijd op "Later" tikken.</p>` },
  { id:"wereld", t:"Landen, poorten en het paard", b:`
    <p>Via de <b>Porta decumana</b> ga je naar de jacht, via de <b>Porta praetoria</b> naar de campagnekaart. Nieuwe landen (Graecia, Troia, Gallia, Aegyptus, Persis, Africa, Roma, Laconia, Germania, Themiscyra) openen als je missies wint. In elk land vind je eigen vijanden, grotten, huizen en bewoners.</p>
    <p><b>Dag en nacht:</b> het spel volgt de klok van je apparaat: <i>aurora</i> (dageraad), <i>dies</i> (dag), <i>vesper</i> (avond) en <i>nox</i> (nacht). 's Nachts verschijnen vaker mythische wezens en zijn wilde vijanden iets sterker; overdag verandert er niets. Rechtsboven in de balk zie je het moment van de dag.</p>
    <p>Met de opdracht <b>Equus perditus</b> verdien je een <b>paard</b>: met de knop 🐎 linksboven in de wereld rij je twee keer zo snel (binnen loop je altijd).</p>` },
  { id:"klas", t:"Legio, Colosseum en je klas", b:`
    <p><b>Legio</b> is een klassenevenement dat je docent start: de hele klas verdedigt samen één kamp, elke leerling zet zijn eenheden neer. <b>Colosseum</b> (vanaf niveau 20) is het spel tegen andere spelers: kies een duel of een vierkamp, zet in en win. Je klas en je docent zien de ranglijst per klas.</p>` },
  { id:"opslaan", t:"Opslaan, inloggen en problemen", b:`
    <p>Je voortgang wordt vanzelf opgeslagen op dit apparaat. Meld je aan via <b>Meedoen</b> met je klas- en leerlingcode om je voortgang ook online te bewaren en op een ander apparaat verder te spelen. Als gast blijft alles alleen op dit apparaat.</p>
    <ul><li><b>Het scherm scrolt of de joystick blijft hangen?</b> Ververs de pagina; je voortgang blijft bewaard.</li>
    <li><b>Ik zie een tekst niet?</b> Gebruik de knop ? voor uitleg of de Full-screen-knop voor meer ruimte.</li>
    <li><b>Een held komt niet in beeld?</b> Controleer je Castra-niveau (menu ☰ → je kaart) en jaag in het land van de held om zijn spoor te vinden.</li></ul>` },
];

function castraFaqHTML(){
  const sec = s=>`<details ${s.open?"open":""} style="margin-bottom:8px"><summary class="eyebrow l" style="cursor:pointer;list-style:revert;font-size:15px">${s.t}</summary><div class="panel" style="margin-top:6px;font-size:15px;line-height:1.5">${s.b}</div></details>`;
  return CASTRA_FAQ.map(sec).join("");
}
SCREENS.castraFAQ = function(){
  document.body.classList.remove("greek");
  H(brand(true)+`
  <div class="scrhead"><button class="back" onclick="castraFaqBack()">${iconSVG("shield",20,"currentColor")}</button><h2>📖 Handleiding Castra Heroum</h2></div>
  <div class="panel"><div class="note">Alles over het kamp, de jacht, de tower defence, helden en opdrachten. Tik op een kopje om het te openen.</div></div>
  ${castraFaqHTML()}
  ${foot()}`);
};
function castraFaqOpen(from){ CASTRA_FAQ_FROM = from || "helpHub"; try{ if(CASTRA_MENU && CASTRA_MENU.open) castraMenuClose(); }catch(_){} go("castraFAQ"); }
function castraFaqBack(){ go(CASTRA_FAQ_FROM==="game" ? "castraHome" : "helpHub"); }

// Hoofdmenu van de handleidingen: één plek voor alle spellen van Certamen.
SCREENS.helpHub = function(){
  document.body.classList.remove("greek");
  H(brand(true)+`
  <div class="scrhead"><button class="back" onclick="go('home')">${iconSVG("shield",20,"currentColor")}</button><h2>📖 Handleiding</h2></div>
  <div class="panel"><div class="note">Kies een spel voor uitleg en veelgestelde vragen.</div></div>
  <button class="tile" onclick="go('battleFAQ')"><span class="ic">${iconSVG("eagle",44,"currentColor")}</span><h3>⚔️ Battle Mode</h3><p>Klassen, combo's, helden en hoe een gevecht werkt.</p></button>
  <button class="tile" onclick="castraFaqOpen('helpHub')"><span class="ic">${iconSVG("tent",44,"currentColor")}</span><h3>🏕️ Castra Heroum</h3><p>Kamp, jacht, tower defence, helden en opdrachten.</p></button>
  <div class="panel"><div class="note">Voor Total War en Chronica Classica volgt een eigen handleiding.</div></div>
  ${foot()}`);
};

/* ---------- ingangen in het spel ---------- */
(function(){
  const i = CASTRA_MENU_ITEMS.findIndex(x=>x.id==="servare");
  CASTRA_MENU_ITEMS.splice(i<0 ? CASTRA_MENU_ITEMS.length : i, 0, { id:"faq", la:"Handleiding", nl:"uitleg en FAQ" });
})();
const _castraMenuViewFaq0 = castraMenuView;
castraMenuView = function(id){
  if(id==="faq") return `<h3 style="margin:0 0 6px">Handleiding <small>uitleg en FAQ</small></h3>
    <div style="font-size:14px;margin-bottom:8px">Hoe loop je, hoe accepteer je een opdracht, hoe werkt de tower defence? Alles staat in de handleiding.</div>
    <button class="btn btn-gold" style="min-height:44px" onclick="castraFaqOpen('game')">📖 Open de handleiding</button>`;
  return _castraMenuViewFaq0(id);
};
