/* Korte regeluitleg (D&D 2024) in eigen woorden voor de app (dnd/). Geen volledige regeltekst: bij twijfel geldt het Player's Handbook.
   Spreuken: "Naam|level (0 = cantrip)|tijd (A = Action, B = Bonus Action, R = Reaction, L = langer)|bereik|duur (C = concentratie)|uitleg" */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDRegels = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const SPELLS = `
Acid Splash|0|A|60 ft|direct|Bol van 5 ft: DEX save of 1d6 acid.
Blade Ward|0|A|jezelf|C 1 min|Wie jou aanvalt trekt 1d4 van zijn aanvalsworp af.
Chill Touch|0|A|aanraking|direct|Melee spell attack: 1d10 necrotic; het doelwit kan tot het eind van je volgende beurt niet genezen.
Dancing Lights|0|A|120 ft|C 1 min|Vier zwevende lichtjes die je als Bonus Action verplaatst.
Druidcraft|0|A|30 ft|direct of 1 ronde|Klein natuureffect: weer voorspellen, een bloem laten openen, een zintuiglijk effect of een vlammetje aan of uit.
Eldritch Blast|0|A|120 ft|direct|Ranged spell attack: 1d10 force. Vanaf level 5 twee stralen.
Elementalism|0|A|30 ft|direct|Klein effect met lucht, aarde, vuur of water.
Fire Bolt|0|A|120 ft|direct|Ranged spell attack: 1d10 fire; brandbare spullen die niemand draagt vatten vlam.
Friends|0|A|10 ft|C 1 min|WIS save of het doelwit is even Charmed.
Guidance|0|A|aanraking|C 1 min|Kies een skill: het doelwit telt 1d4 op bij ability checks met die skill.
Light|0|A|aanraking|1 uur|Een voorwerp geeft 20 ft helder en nog 20 ft zwak licht.
Mage Hand|0|A|30 ft|1 min|Zwevende hand die voorwerpen tot 10 lb pakt of bedient; kan niet aanvallen.
Mending|0|L|aanraking|direct|Herstelt in 1 minuut één breuk of scheur van hoogstens 1 voet.
Message|0|A|120 ft|1 ronde|Fluisterbericht aan één wezen, dat zacht kan antwoorden.
Mind Sliver|0|A|60 ft|1 ronde|INT save of 1d6 psychic en 1d4 eraf bij de volgende saving throw.
Minor Illusion|0|A|30 ft|1 min|Een geluid of een stilstaand beeld; doorzien met een Investigation-check.
Poison Spray|0|A|30 ft|direct|Ranged spell attack: 1d12 poison.
Prestidigitation|0|A|10 ft|tot 1 uur|Kleine trucjes: schoonmaken, opwarmen, een vonk of een tekentje.
Produce Flame|0|B|jezelf|10 min|Vlam in je hand als licht; met een Magic action werp je vuur (60 ft, 1d8 fire).
Ray of Frost|0|A|60 ft|direct|Ranged spell attack: 1d8 cold en 10 ft minder snelheid tot je volgende beurt.
Resistance|0|A|aanraking|C 1 min|Kies een schadetype: eenmaal per beurt 1d4 minder van die schade.
Sacred Flame|0|A|60 ft|direct|DEX save of 1d8 radiant; cover helpt niet.
Shillelagh|0|B|jezelf|1 min|Je knots of staf slaat met je spellcasting ability en doet meer schade.
Shocking Grasp|0|A|aanraking|direct|Melee spell attack: 1d8 lightning; het doelwit kan even geen Opportunity Attacks doen.
Sorcerous Burst|0|A|120 ft|direct|Ranged spell attack: 1d8 van een gekozen type; een 8 geeft een extra dobbelsteen.
Spare the Dying|0|A|15 ft|direct|Stabiliseert een wezen op 0 hit points.
Starry Wisp|0|A|60 ft|direct|Ranged spell attack: 1d8 radiant; het doelwit licht op en kan niet onzichtbaar zijn.
Thaumaturgy|0|A|30 ft|tot 1 min|Klein wonder: een bulderende stem, flakkerende vlammen, een deur die dichtslaat.
Thorn Whip|0|A|30 ft|direct|Melee spell attack: 1d6 piercing en trek een Large of kleiner wezen 10 ft naar je toe.
Thunderclap|0|A|5 ft rondom|direct|CON save of 1d6 thunder voor wie om je heen staat; luid.
Toll the Dead|0|A|60 ft|direct|WIS save of 1d8 necrotic (d12 als het doelwit al gewond is).
True Strike|0|A|jezelf|direct|Eén wapenaanval met je spellcasting ability; de schade mag radiant zijn.
Vicious Mockery|0|A|60 ft|direct|WIS save of 1d6 psychic en disadvantage op de volgende aanval.
Word of Radiance|0|A|5 ft rondom|direct|CON save of 1d6 radiant voor gekozen wezens om je heen.
Alarm|1|L|30 ft|8 uur|Bewaakt een deur, raam of plek: een alarm als iets binnenkomt. Ritueel.
Animal Friendship|1|A|30 ft|24 uur|WIS save of een Beast is Charmed.
Armor of Agathys|1|B|jezelf|1 uur|5 temporary hit points; wie je in melee raakt zolang je die hebt, krijgt cold-schade.
Arms of Hadar|1|A|10 ft rondom|direct|STR save of 2d6 necrotic en geen Reactions.
Bane|1|A|30 ft|C 1 min|Tot drie wezens: CHA save of 1d4 eraf bij aanvallen en saves.
Bless|1|A|30 ft|C 1 min|Drie wezens tellen 1d4 op bij aanvallen en saving throws.
Burning Hands|1|A|15 ft kegel|direct|DEX save: 3d6 fire (helft bij succes).
Charm Person|1|A|30 ft|1 uur|WIS save of een mensachtige is Charmed.
Chromatic Orb|1|A|90 ft|direct|Ranged spell attack: 3d8 van een gekozen type; bij gelijke dobbels springt de bol over.
Color Spray|1|A|15 ft kegel|1 ronde|CON save of Blinded.
Command|1|A|60 ft|1 ronde|WIS save of het doelwit voert je bevel van één woord uit.
Compelled Duel|1|B|30 ft|C 1 min|WIS save of het doelwit richt zich op jou.
Comprehend Languages|1|A|jezelf|1 uur|Je begrijpt gesproken en geschreven taal. Ritueel.
Create or Destroy Water|1|A|30 ft|direct|Maakt of verwijdert water.
Cure Wounds|1|A|aanraking|direct|Geneest 2d8 + je spellcasting modifier; per hoger slot 2d8 meer.
Detect Evil and Good|1|A|jezelf|C 10 min|Voelt bijzondere wezens (o.a. Undead, Fiends, Fey) binnen 30 ft.
Detect Magic|1|A|jezelf|C 10 min|Voelt magie binnen 30 ft. Ritueel.
Detect Poison and Disease|1|A|jezelf|C 10 min|Voelt gif, giftige wezens en ziekte binnen 30 ft. Ritueel.
Disguise Self|1|A|jezelf|1 uur|Je lijkt iemand anders; doorzien met een Investigation-check, aanraken verraadt het.
Dissonant Whispers|1|A|60 ft|direct|WIS save of 3d6 psychic en het doelwit vlucht met zijn Reaction.
Divine Favor|1|B|jezelf|1 min|Je wapenaanvallen doen 1d4 radiant extra.
Divine Smite|1|B|jezelf|direct|Direct na een melee-treffer: 2d8 radiant extra, meer tegen Undead en Fiends.
Ensnaring Strike|1|B|jezelf|C 1 min|Na een wapentreffer: STR save of Restrained, met schade elke beurt.
Entangle|1|A|90 ft|C 1 min|Planten in een vlak van 20 ft: difficult terrain; STR save of Restrained.
Expeditious Retreat|1|B|jezelf|C 10 min|Je kunt Dash als Bonus Action doen.
Faerie Fire|1|A|60 ft|C 1 min|DEX save of oplichten: aanvallen tegen hen met advantage.
False Life|1|A|jezelf|direct|2d4 + 4 temporary hit points.
Feather Fall|1|R|60 ft|1 min|Tot vijf vallende wezens dalen langzaam en komen ongedeerd neer.
Find Familiar|1|L|10 ft|direct|Roept een dierlijke helper op. Ritueel.
Fog Cloud|1|A|120 ft|C 1 uur|Mistbol met straal 20 ft: Heavily Obscured. Per hoger slot 20 ft groter.
Goodberry|1|A|jezelf|24 uur|Tien bessen; als Bonus Action eten geneest 1 hit point.
Grease|1|A|60 ft|1 min|Glad vlak van 10 ft: DEX save of Prone.
Guiding Bolt|1|A|120 ft|1 ronde|Ranged spell attack: 4d6 radiant; de volgende aanval op het doelwit heeft advantage.
Hail of Thorns|1|B|jezelf|direct|Bonus Action, direct nadat je raakt met een ranged wapen: het doelwit en elk wezen binnen 5 ft ervan doen een Dexterity save; 1d10 piercing, de helft bij een geslaagde save. Per hoger slot 1d10 meer.
Healing Word|1|B|60 ft|direct|Geneest 2d4 + je spellcasting modifier.
Hellish Rebuke|1|R|60 ft|direct|Als je geraakt wordt: DEX save, 2d10 fire (helft bij succes).
Heroism|1|A|aanraking|C 1 min|Immuun voor Frightened en elke beurt temporary hit points.
Hex|1|B|90 ft|C 1 uur|1d6 necrotic extra bij je treffers; disadvantage op checks met een gekozen ability.
Hideous Laughter|1|A|30 ft|C 1 min|WIS save of lachend op de grond: Prone en Incapacitated.
Hunter's Mark|1|B|90 ft|C 1 uur|1d6 force extra bij je treffers op het doelwit; advantage op Perception en Survival om het te vinden. Valt het, dan verplaats je het merk met een Bonus Action.
Ice Knife|1|A|60 ft|direct|Ranged spell attack: 1d10 piercing; daarna spat het ijs uiteen (DEX save, 2d6 cold).
Identify|1|L|aanraking|direct|Onthult wat een magisch voorwerp doet. Ritueel.
Illusory Script|1|L|aanraking|10 dagen|Geheim schrift dat alleen de bedoelde lezer ziet. Ritueel.
Inflict Wounds|1|A|aanraking|direct|CON save: 2d10 necrotic (helft bij succes).
Jump|1|B|aanraking|1 min|Eenmaal per beurt 30 ft ver springen voor 10 ft beweging.
Longstrider|1|A|aanraking|1 uur|10 ft meer snelheid.
Mage Armor|1|A|aanraking|8 uur|Zonder armor wordt AC 13 + DEX.
Magic Missile|1|A|120 ft|direct|Drie pijltjes die altijd raken, elk 1d4 + 1 force.
Protection from Evil and Good|1|A|aanraking|C 10 min|Bescherming tegen o.a. Undead, Fiends en Fey.
Purify Food and Drink|1|A|10 ft|direct|Maakt eten en drinken vrij van gif en bederf. Ritueel.
Ray of Sickness|1|A|60 ft|1 ronde|Ranged spell attack: 2d8 poison en Poisoned.
Sanctuary|1|B|30 ft|1 min|Wie het doelwit wil aanvallen moet eerst een WIS save halen.
Searing Smite|1|B|jezelf|1 min|Na een melee-treffer: extra fire, die blijft branden tot een CON save lukt.
Shield|1|R|jezelf|1 ronde|+5 AC tot je volgende beurt, ook tegen de treffer die je net kreeg.
Shield of Faith|1|B|60 ft|C 10 min|+2 AC.
Silent Image|1|A|60 ft|C 10 min|Bewegend beeld zonder geluid.
Sleep|1|A|60 ft|C 1 min|Bol van 5 ft: WIS save of Incapacitated; mislukt de tweede save, dan Unconscious.
Speak with Animals|1|A|jezelf|10 min|Je praat met Beasts. Ritueel.
Thunderous Smite|1|B|jezelf|direct|Na een melee-treffer: 2d6 thunder extra; STR save of 10 ft geduwd en Prone.
Thunderwave|1|A|15 ft kubus|direct|CON save: 2d8 thunder en 10 ft geduwd (helft schade bij succes).
Unseen Servant|1|A|60 ft|1 uur|Onzichtbare knecht voor simpele klusjes. Ritueel.
Witch Bolt|1|A|60 ft|C 1 min|Ranged spell attack: 2d12 lightning; daarna elke beurt als Bonus Action nog schade.
Wrathful Smite|1|B|jezelf|1 min|Na een melee-treffer: extra necrotic; WIS save of Frightened.
Aid|2|A|30 ft|8 uur|Drie wezens krijgen 5 hit points erbij (huidig en maximum).
Animal Messenger|2|A|30 ft|24 uur|Een klein dier bezorgt een bericht. Ritueel.
Arcane Lock|2|A|aanraking|tot opgeheven|Magisch slot op een deur of kist.
Augury|2|L|jezelf|direct|Een voorteken over een plan binnen het komende halfuur. Ritueel.
Barkskin|2|B|aanraking|1 uur|AC wordt minstens 17.
Beast Sense|2|A|aanraking|C 1 uur|Je kijkt en luistert door een Beast. Ritueel.
Blindness/Deafness|2|A|120 ft|1 min|CON save of Blinded of Deafened.
Blur|2|A|jezelf|C 1 min|Aanvallen tegen jou hebben disadvantage.
Calm Emotions|2|A|60 ft|C 1 min|Dempt angst, betovering of vijandigheid.
Cordon of Arrows|2|A|aanraking|8 uur|Pijlen in de grond die op indringers schieten.
Darkness|2|A|60 ft|C 10 min|Magisch duister met straal 15 ft.
Darkvision|2|A|aanraking|8 uur|Het doelwit ziet 150 ft in het donker.
Detect Thoughts|2|A|jezelf|C 1 min|Je leest oppervlakkige gedachten.
Enhance Ability|2|A|aanraking|C 1 uur|Advantage op checks met een gekozen ability.
Enlarge/Reduce|2|A|30 ft|C 1 min|Maakt een wezen of voorwerp groter of kleiner.
Find Traps|2|A|120 ft|direct|Voelt of er een val in de buurt is.
Flaming Sphere|2|A|60 ft|C 1 min|Rollende vuurbol: DEX save, 2d6 fire; verplaatsen als Bonus Action.
Gentle Repose|2|A|aanraking|10 dagen|Houdt een lichaam goed en beschermt tegen ondood worden. Ritueel.
Gust of Wind|2|A|60 ft lijn|C 1 min|Harde wind die wezens wegduwt.
Heat Metal|2|A|60 ft|C 1 min|Gloeiend metaal: 2d8 fire, daarna opnieuw als Bonus Action.
Hold Person|2|A|60 ft|C 1 min|WIS save of een mensachtige is Paralyzed.
Invisibility|2|A|aanraking|C 1 uur|Onzichtbaar tot je aanvalt, schade doet of een spreuk cast.
Knock|2|A|60 ft|direct|Opent een slot of grendel, met een luide klop.
Lesser Restoration|2|B|aanraking|direct|Heft Blinded, Deafened, Paralyzed of Poisoned op.
Levitate|2|A|60 ft|C 10 min|Laat een wezen of voorwerp zweven.
Locate Animals or Plants|2|A|jezelf|direct|Wijst de weg naar een soort dier of plant. Ritueel.
Locate Object|2|A|jezelf|C 10 min|Voelt de richting van een voorwerp.
Magic Mouth|2|L|30 ft|tot geactiveerd|Een bericht dat later wordt uitgesproken. Ritueel.
Magic Weapon|2|B|aanraking|1 uur|Een wapen wordt magisch en krijgt +1.
Melf's Acid Arrow|2|A|90 ft|1 ronde|Ranged spell attack: acid-schade nu en aan het eind van de volgende beurt.
Mirror Image|2|A|jezelf|1 min|Drie spiegelbeelden die treffers kunnen opvangen.
Misty Step|2|B|jezelf|direct|Teleporteer tot 30 ft naar een plek die je ziet.
Moonbeam|2|A|120 ft|C 1 min|Maanstraal: CON save, 2d10 radiant; verplaatsbaar.
Pass without Trace|2|A|jezelf|C 1 uur|Jij en gekozen bondgenoten dichtbij: +10 op Stealth en geen sporen.
Prayer of Healing|2|L|30 ft|direct|Na 10 minuten krijgen tot vijf wezens de voordelen van een Short Rest en genezing.
Protection from Poison|2|A|aanraking|1 uur|Heft vergiftiging op en beschermt tegen gif.
Ray of Enfeeblement|2|A|60 ft|C 1 min|Verzwakt de aanvallen van het doelwit.
Scorching Ray|2|A|120 ft|direct|Drie vuurstralen, elk een ranged spell attack van 2d6 fire.
See Invisibility|2|A|jezelf|1 uur|Je ziet het onzichtbare.
Shatter|2|A|60 ft|direct|Bol van 10 ft: CON save, 3d8 thunder (helft bij succes).
Silence|2|A|120 ft|C 10 min|Bol van 20 ft zonder geluid; geen spreuken met woorden. Ritueel.
Spider Climb|2|A|aanraking|C 1 uur|Klimmen op muren en plafonds.
Spike Growth|2|A|150 ft|C 10 min|Doornig terrein: 2d4 piercing per 5 ft die je erdoorheen gaat.
Spiritual Weapon|2|B|60 ft|C 1 min|Zwevend wapen dat als Bonus Action aanvalt.
Suggestion|2|A|30 ft|C 8 uur|WIS save of het doelwit volgt een redelijk klinkend voorstel.
Summon Beast|2|A|90 ft|C 1 uur|Roept een dierlijke geest op die met je meevecht.
Warding Bond|2|A|aanraking|1 uur|Beschermt een bondgenoot; jij voelt de schade mee.
Web|2|A|60 ft|C 1 uur|Kleverig web: DEX save of Restrained.
Zone of Truth|2|A|60 ft|10 min|CHA save of in dit gebied niet kunnen liegen.
Call Lightning|3|A|120 ft|C 10 min|Onweerswolk: roep elke beurt een bliksem (DEX save).
Conjure Animals|3|A|60 ft|C 10 min|Een troep dierlijke geesten die vijanden aanvalt.
Counterspell|3|R|60 ft|direct|Onderbreekt een spreuk; de caster doet een CON save.
Daylight|3|A|60 ft|1 uur|Groot gebied vol helder daglicht.
Dispel Magic|3|A|120 ft|direct|Beëindigt een magisch effect.
Fireball|3|A|150 ft|direct|Bol van 20 ft: DEX save, 8d6 fire (helft bij succes).
Fly|3|A|aanraking|C 10 min|Het doelwit kan 60 ft per beurt vliegen.
Haste|3|A|30 ft|C 1 min|Sneller, +2 AC en een extra actie; daarna even uitgeput.
Lightning Arrow|3|B|jezelf|direct|Je afstandsaanval wordt een bliksemschicht met schade eromheen.
Mass Healing Word|3|B|60 ft|direct|Geneest tot zes wezens een beetje.
Nondetection|3|A|aanraking|8 uur|Verbergt tegen waarzegmagie.
Plant Growth|3|A|150 ft|direct|Planten groeien wild en maken het terrein zwaar begaanbaar.
Protection from Energy|3|A|aanraking|C 1 uur|Resistance tegen één elementaire schadesoort.
Revivify|3|A|aanraking|direct|Brengt iemand terug die korter dan een minuut dood is.
Speak with Plants|3|A|jezelf|10 min|Je praat met planten.
Spirit Guardians|3|A|15 ft rondom|C 10 min|Geesten om je heen: vertragen en verwonden vijanden (WIS save).
Water Breathing|3|A|30 ft|24 uur|Onder water ademen. Ritueel.
Water Walk|3|A|30 ft|1 uur|Over water lopen. Ritueel.
Wind Wall|3|A|120 ft|C 1 min|Muur van wind die pijlen en gassen tegenhoudt.
`;
  const TIME = { A: "Action", B: "Bonus Action", R: "Reaction", L: "Langer dan een actie" };
  const spells = SPELLS.trim().split("\n").map(l => { const p = l.split("|"); return { name: p[0], level: Number(p[1]), time: p[2], range: p[3], dur: p[4].replace(/^C /, ""), conc: /^C /.test(p[4]), text: p[5] }; });

  /* Regeltermen: [naam, uitleg, andere schrijfwijzen] */
  const TERMS = [
    ["Action", "Het belangrijkste dat je op je beurt doet: aanvallen, een spreuk, Dash, Disengage, Dodge, Help, Hide, Influence, Magic, Ready, Search, Study of Utilize.", ["Actions"]],
    ["Bonus Action", "Een extra, snelle handeling. Alleen mogelijk als iets op je blad er een geeft; hoogstens één per beurt.", ["Bonus Actions"]],
    ["Reaction", "Een handeling buiten je beurt als er iets gebeurt, zoals een Opportunity Attack. Eén per ronde; terug aan het begin van je beurt.", ["Reactions"]],
    ["Attack action", "Een aanval met een wapen of een Unarmed Strike."],
    ["Magic action", "Een spreuk casten of een magische kracht gebruiken die een actie kost."],
    ["Dash", "Je mag deze beurt nog eens je hele snelheid bewegen."],
    ["Disengage", "Je beweging lokt deze beurt geen Opportunity Attacks uit."],
    ["Dodge", "Tot je volgende beurt: aanvallen tegen jou met disadvantage en advantage op DEX saves."],
    ["Help", "Geef een bondgenoot advantage op een check, of op de eerstvolgende aanval tegen een vijand binnen 5 ft van jou."],
    ["Hide", "Verstop je met een DC 15 Stealth-check, als je uit zicht kunt."],
    ["Influence", "Iemand overhalen, misleiden, intimideren of een dier sturen."],
    ["Ready", "Kies een aanleiding en bereid een handeling voor die je dan met je Reaction uitvoert."],
    ["Search", "Zoeken en waarnemen (Wisdom-check)."],
    ["Study", "Nadenken of onderzoeken (Intelligence-check)."],
    ["Utilize", "Een voorwerp gebruiken."],
    ["Opportunity Attack", "Als een vijand die je ziet uit je bereik loopt, mag je met je Reaction één melee-aanval doen.", ["Opportunity Attacks"]],
    ["Advantage", "Gooi twee d20's en neem de hoogste.", ["voordeel"]],
    ["Disadvantage", "Gooi twee d20's en neem de laagste.", ["nadeel"]],
    ["Saving Throw", "Een worp om iets te weerstaan: d20 + ability modifier, met je proficiency bonus als je die save beheerst.", ["Saving Throws", "saving throw", "saving throws"]],
    ["Ability Check", "Een worp om iets te doen: d20 + ability modifier, soms met je proficiency bonus.", ["Ability Checks", "ability check", "ability checks"]],
    ["Proficiency Bonus", "Bonus voor wat je goed kunt: +2 op level 1–4, +3 op level 5–8.", ["proficiency bonus"]],
    ["Armor Class", "Wat een aanval minstens moet halen om je te raken."],
    ["Hit Points", "Je levenskracht. Op 0 val je bewusteloos en doe je death saves.", ["hit points"]],
    ["Temporary Hit Points", "Een buffer die eerst verdwijnt. Niet optellen: je houdt de hoogste.", ["temporary hit points", "Temp HP"]],
    ["Hit Dice", "Dobbelstenen die je tijdens een Short Rest uitgeeft om te genezen.", ["Hit Die"]],
    ["Short Rest", "Een uur rust: Hit Dice gebruiken; sommige krachten komen terug.", ["Short Rests"]],
    ["Long Rest", "Acht uur rust: hit points en spell slots terug, en de meeste krachten.", ["Long Rests"]],
    ["Initiative", "De DEX-worp die de volgorde in een gevecht bepaalt."],
    ["Critical Hit", "Een 20 op de aanvalsworp: raakt altijd en je gooit de schadedobbels dubbel."],
    ["Death Saving Throw", "Op 0 hit points gooi je elke beurt een d20: 10 of hoger telt als succes. Drie successen: stabiel. Drie missers: dood.", ["death saves", "death save", "Death Saves"]],
    ["Heroic Inspiration", "Eén keer een dobbelsteen opnieuw gooien."],
    ["Concentration", "Sommige spreuken houd je vast met aandacht: één tegelijk. Neem je schade, dan doe je een CON save (DC 10 of de helft van de schade). Incapacitated breekt de concentratie.", ["concentratie"]],
    ["Ritual", "Een spreuk 10 minuten langer casten zonder spell slot te gebruiken, als je dat mag.", ["Ritueel", "ritueel"]],
    ["Cantrip", "Een eenvoudige spreuk die je onbeperkt kunt casten.", ["Cantrips", "cantrips", "cantrip"]],
    ["Spell Slot", "De brandstof voor spreuken van level 1 en hoger; komt terug na een Long Rest.", ["Spell Slots", "spell slots", "spell slot"]],
    ["Spell Save DC", "Wat het doelwit moet halen om je spreuk te weerstaan."],
    ["Spell Attack", "De aanvalsworp van een spreuk: d20 + je spell attack bonus.", ["spell attack"]],
    ["Passive Perception", "Wat je opmerkt zonder te zoeken: 10 + je Perception."],
    ["Difficult Terrain", "Zwaar begaanbaar: elke voet kost er twee.", ["difficult terrain"]],
    ["Cover", "Dekking: half geeft +2, driekwart +5 op AC en DEX saves; volledig betekent niet raakbaar.", []],
    ["Heavily Obscured", "Niets te zien: wie erin kijkt is in feite Blinded."],
    ["Lightly Obscured", "Slecht zicht: disadvantage op Perception-checks die op zien berusten."],
    ["Darkvision", "In het donker zie je binnen het bereik als in schemer, zonder kleur."],
    ["Resistance", "Resistance tegen een schadetype halveert die schade."],
    ["Vulnerability", "Vulnerability verdubbelt die schade."],
    ["Weapon Mastery", "Extra effect van wapens die je hebt gekozen, zoals Vex, Sap, Nick of Cleave."],
    ["Emanation", "Een gebied dat vanuit een wezen alle kanten op gaat."],
    ["Exhaustion", "Per niveau -2 op d20-worpen en -5 ft snelheid; niveau 6 is dodelijk."]
  ].map(t => ({ name: t[0], text: t[1], alt: t[2] || [] }));

  return { spells, terms: TERMS, TIME };
});
