/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: KAARTJE IN HET LATIJN BIJ EEN NIEUWE VIJAND (zoals de vijandkaarten in Kingdom Rush)
   ----------------------------------------------------------------------------
   Verschijnt een vijandsoort (vorm) voor het eerst op het veld, dan pauzeert het gevecht en komt er een kaartje:
   plaatje, naam, soort en volk, een korte zin in eenvoudig Latijn (tikbaar, met vertaling) en een tip welke soldaten er
   extra schade tegen doen. Gezien = CASTRA.seenTD["h:"+vorm-id]. De zinnen staan ook in de codex (CASTRA_CODEX_LORE).
   Alleen solo (niet Colosseum of Legio). Gebruikt het uitlegvenster van castra-roles.js (soort "hostis"). Laadt NA castra-tdheroic.js.
   ============================================================================ */
const CASTRA_HOSTIS_LORE = {
  rom_hastatus:["Hastatus miles Romanus est. Pilum et scutum portat.","De hastatus is een Romeinse soldaat. Hij draagt een werpspeer en een schild."],
  rom_eques:["Eques Romanus equo celeri venit.","De Romeinse ruiter komt op een snel paard."],
  rom_veles:["Veles iuvenis est. Hastas leves procul mittit.","De veles is jong. Hij werpt lichte speren van ver."],
  rom_princeps:["Princeps miles fortis est. In secunda acie pugnat.","De princeps is een sterke soldaat. Hij vecht in de tweede linie."],
  myt_satyrus:["Satyrus cornua et caudam habet. In silvis saltat.","De sater heeft horens en een staart. Hij danst in de bossen."],
  rom_funditor:["Funditor lapides funda mittit.","De slingeraar werpt stenen met een slinger."],
  rom_decurio:["Decurio decem equites ducit.","De decurio leidt tien ruiters."],
  rom_optio:["Optio centurionem adiuvat. Milites in ordine tenet.","De optio helpt de centurio. Hij houdt de soldaten in het gelid."],
  rom_capsarius:["Capsarius medicus est. Vulnera militum curat.","De capsarius is een arts. Hij verzorgt de wonden van de soldaten."],
  gla_murmillo:["Murmillo galeam magnam cum pisce portat.","De murmillo draagt een grote helm met een vis erop."],
  gla_retiarius:["Retiarius rete et tridentem habet.","De retiarius heeft een net en een drietand."],
  gla_thraex:["Thraex gladium curvum et scutum parvum portat.","De Thraciër draagt een krom zwaard en een klein schild."],
  gla_secutor:["Secutor retiarium sequitur.","De secutor achtervolgt de retiarius."],
  gla_dimachaerus:["Dimachaerus duobus gladiis pugnat.","De dimachaerus vecht met twee zwaarden."],
  gla_essedarius:["Essedarius in curru pugnat.","De essedarius vecht vanaf een strijdwagen."],
  gla_primuspalus:["Primus palus optimus gladiator ludi est.","De primus palus is de beste gladiator van de school."],
  gla_hoplomachus:["Hoplomachus hastam et scutum rotundum portat.","De hoplomachus draagt een speer en een rond schild."],
  gla_rudiarius:["Rudiarius liber est. Nunc alios gladiatores docet.","De rudiarius is vrij. Nu leert hij andere gladiatoren vechten."],
  gal_gaesatus:["Gaesatus sine lorica pugnat.","De gaesatus vecht zonder harnas."],
  gal_equesgallus:["Eques Gallus equum velocem habet.","De Gallische ruiter heeft een snel paard."],
  gal_bardus:["Bardus carmina canit et Gallos animat.","De bard zingt liederen en moedigt de Galliërs aan."],
  gal_bellatorgallus:["Bellator Gallus magnum gladium portat.","De Gallische krijger draagt een groot zwaard."],
  ger_frameatus:["Frameatus frameam portat. Framea est hasta Germana.","De frameatus draagt een framea. Een framea is een Germaanse speer."],
  ger_equesgermanus:["Eques Germanus per silvas celeriter equitat.","De Germaanse ruiter rijdt snel door de bossen."],
  gal_equesnobilis:["Eques nobilis dives est et arma pulchra habet.","De adellijke ruiter is rijk en heeft mooie wapens."],
  gal_druida:["Druida sacerdos Gallorum est. Deos colit.","De druïde is de priester van de Galliërs. Hij vereert de goden."],
  ger_centenus:["Centenus cum centum comitibus pugnat.","De centenus vecht samen met honderd kameraden."],
  gal_soldurius:["Soldurius ducem suum numquam relinquit.","De soldurius laat zijn aanvoerder nooit in de steek."],
  ger_batavus:["Batavus cum equo flumina tranat.","De Bataaf zwemt met zijn paard door rivieren."],
  ger_saga:["Saga sapiens est et futura videt.","De zieneres is wijs en ziet de toekomst."],
  ger_comes:["Comes ducem Germanum semper defendit.","De gezel verdedigt de Germaanse aanvoerder altijd."],
  ger_vatesgermana:["Vates Germana deos interrogat.","De Germaanse zieneres ondervraagt de goden."],
  myt_draco:["Draco ignem ex ore emittit.","De draak spuwt vuur uit zijn bek."],
  gra_epilectus:["Epilectus miles Graecus electus est.","De epilectus is een uitgekozen Griekse soldaat."],
  gra_toxota:["Toxota arcu sagittas mittit.","De toxota schiet pijlen met een boog."],
  gra_prodromus:["Prodromus ante exercitum equitat.","De prodromus rijdt voor het leger uit."],
  gra_peltasta:["Peltasta scutum parvum et iacula habet.","De peltast heeft een klein schild en werpspiesen."],
  myt_silenus:["Silenus senex est et vinum amat.","Silenus is een oude man en houdt van wijn."],
  myt_gryps:["Gryps corpus leonis et alas aquilae habet.","De griffioen heeft het lijf van een leeuw en de vleugels van een adelaar."],
  gra_lochagus:["Lochagus agmen militum Graecorum ducit.","De lochagos leidt een groep Griekse soldaten."],
  spa_spartiates:["Spartiates numquam fugit.","Een Spartaan vlucht nooit."],
  spa_sciritas:["Sciritas in montibus habitat et celeriter currit.","De Sciriet woont in de bergen en rent snel."],
  spa_perioecus:["Perioecus prope Spartam habitat.","De perioike woont in de buurt van Sparta."],
  spa_trecentus:["Hic unus e trecentis Spartanis est.","Hij is een van de driehonderd Spartanen."],
  spa_polemarchus:["Polemarchus dux belli Spartanus est.","De polemarch is een Spartaanse legeraanvoerder."],
  tro_propugnator:["Propugnator muros Troiae defendit.","De verdediger beschermt de muren van Troje."],
  tro_bellatorcurru:["Bellator curru in proelium vehitur.","De wagenstrijder rijdt op een strijdwagen het gevecht in."],
  tro_sagittariuslyciu:["Sagittarius Lycius Troianos adiuvat.","De Lycische boogschutter helpt de Trojanen."],
  tro_custospergami:["Custos Pergami arcem Troiae servat.","De bewaker van Pergamon beschermt de burcht van Troje."],
  myt_harpyia:["Harpyia caput feminae et alas avis habet.","De harpij heeft het hoofd van een vrouw en de vleugels van een vogel."],
  ama_sagittaria:["Sagittaria Amazon arcu bene pugnat.","De Amazone-boogschutter vecht goed met haar boog."],
  ama_peltastaamazon:["Peltasta Amazon scutum lunatum portat.","De Amazone-peltast draagt een maanvormig schild."],
  ama_sagittariaequest:["Sagittaria equestris ex equo sagittas mittit.","De bereden boogschutter schiet pijlen vanaf haar paard."],
  ama_securifera:["Securifera securim duplicem portat.","De bijldraagster draagt een dubbele bijl."],
  myt_equusalatus:["Equus alatus per caelum volat.","Het gevleugelde paard vliegt door de lucht."],
  per_sparabara:["Sparabara scutum magnum e viminibus habet.","De sparabara heeft een groot schild van vlechtwerk."],
  per_equespersa:["Eques Persa in campis latis equitat.","De Perzische ruiter rijdt over de wijde vlakten."],
  per_magus:["Magus sacerdos Persarum est. Ignem sacrum servat.","De magiër is een Perzische priester. Hij bewaakt het heilige vuur."],
  per_sagittariusscyth:["Sagittarius Scytha ex equo retro sagittas mittit.","De Skythische boogschutter schiet vanaf zijn paard pijlen naar achteren."],
  per_immortalis:["Immortales semper decem milia sunt.","Er zijn altijd tienduizend Onsterfelijken."],
  per_cataphractus:["Cataphractus et equus loricam ferream gerunt.","De cataphract en zijn paard dragen een ijzeren harnas."],
  per_archimagus:["Archimagus princeps magorum est.","De aartsmagiër is de leider van de magiërs."],
  per_melophorus:["Melophorus regem Persarum custodit.","De melophoros bewaakt de koning van de Perzen."],
  per_clibanarius:["Clibanarius totus ferro tectus est.","De clibanarius is helemaal met ijzer bedekt."],
  aeg_machimus:["Machimus miles Aegyptius est.","De machimos is een Egyptische soldaat."],
  aeg_sagittariusaegyp:["Sagittarius Aegyptius prope Nilum habitat.","De Egyptische boogschutter woont bij de Nijl."],
  aeg_aurigaaegyptius:["Auriga currum celerem regit.","De wagenmenner bestuurt een snelle strijdwagen."],
  aeg_scriba:["Scriba litteras scribit et numerat.","De schrijver schrijft en telt."],
  aeg_satelles:["Satelles pharaonem comitatur.","De lijfwacht begeleidt de farao."],
  aeg_sagittariusnubiu:["Sagittarius Nubius arcu longo pugnat.","De Nubische boogschutter vecht met een lange boog."],
  aeg_bellatorcurruaeg:["Bellator Aegyptius hastam e curru mittit.","De Egyptische wagenstrijder werpt een speer vanaf zijn wagen."],
  aeg_sacerdosisidis:["Sacerdos Isidis deam Isidem colit.","De priesteres van Isis vereert de godin Isis."],
  aeg_custospharaonis:["Custos pharaonis numquam dormit.","De bewaker van de farao slaapt nooit."],
  car_libyus:["Libyus pro Carthagine pugnat.","De Libiër vecht voor Carthago."],
  car_funditorbalearic:["Funditor Balearicus ex insulis venit. Lapides longe mittit.","De Balearische slingeraar komt van de eilanden. Hij werpt stenen ver weg."],
  car_equesnumida:["Eques Numida sine freno equitat.","De Numidische ruiter rijdt zonder teugel."],
  car_veteranuslibyus:["Veteranus Libyus multa bella vidit.","De Libische veteraan heeft veel oorlogen gezien."],
  car_elephantusbellic:["Elephantus magnus est et omnia calcat.","De olifant is groot en vertrapt alles."],
  car_numidanobilis:["Numida nobilis equites Numidas ducit.","De Numidische edelman leidt de Numidische ruiters."],
  car_elephantusturrit:["Elephantus turritus turrim cum militibus portat.","De torenolifant draagt een toren met soldaten."],
  car_milessacer:["Miles sacer Carthaginem defendit.","De heilige soldaat verdedigt Carthago."],
};
// ook in de codex tonen (bestaande teksten blijven)
if(typeof CASTRA_CODEX_LORE!=="undefined") Object.keys(CASTRA_HOSTIS_LORE).forEach(id=>{ if(!CASTRA_CODEX_LORE[id]) CASTRA_CODEX_LORE[id] = { la:CASTRA_HOSTIS_LORE[id][0], nl:CASTRA_HOSTIS_LORE[id][1] }; });
function castraHostisLore(id){
  const L = CASTRA_HOSTIS_LORE[id]; if(L) return { la:L[0], nl:L[1] };
  const C = typeof CASTRA_CODEX_LORE!=="undefined" && CASTRA_CODEX_LORE[id]; if(C) return C;
  const f = CASTRA_FORMS[id], t = f && CASTRA_TYPE_LA[f.type];
  return f ? { la:f.nm+" "+(t ? t.sg : "hostis")+" est.", nl:f.nm+" is een "+(t ? t.nl_sg : "vijand")+"." } : { la:"Hostis novus est.", nl:"Dit is een nieuwe vijand." };
}
// Welke soort soldaat doet extra schade tegen dit type (castraPTypeMul: wie "beats" heeft, wint).
function castraHostisCounter(type){ const k = Object.keys(CASTRA_TYPES).find(x=>CASTRA_TYPES[x].beats===type); return k || null; }
function castraHostisInfo(id){
  const f = CASTRA_FORMS[id] || { nm:id, type:"inf", volk:"rom", tier:1 }, t = CASTRA_TYPE_LA[f.type] || { sg:f.type, nl_sg:f.type }, lore = castraHostisLore(id);
  const c = castraHostisCounter(f.type), ct = c && CASTRA_TYPE_LA[c], fk = CASTRA_FOLKS[f.volk];
  const beats = CASTRA_TYPES[f.type] && CASTRA_TYPES[f.type].beats, bt = beats && CASTRA_TYPE_LA[beats];
  const tip = (ct ? "Tip: "+ct.nl_pl+" doen extra schade tegen "+t.nl_pl+"." : f.type==="myth" ? "Tip: mythische wezens zijn sterk en slaan hard op het fort. Versla ze vóór ze aankomen." : "Tip: hulptroepen helpen de andere vijanden. Versla ze eerst.")
    + (bt ? " Pas op: zij doen zelf extra schade tegen jouw "+bt.nl_pl+"." : "")
    + ((typeof CASTRA_P_FLY!=="undefined" && CASTRA_P_FLY.lines.indexOf(id)>=0) ? " 🪽 Vliegt: voetvolk en ruiters kunnen er niet bij, boogschutters, hulptroepen, mythische soldaten en het fort wel." : "");
  return { f, t, lore, tip, folk: fk ? fk.nm : "" };
}
// Het kaartje (in het uitlegvenster van castra-roles.js).
function castraHostisCard(it, many){
  const I = castraHostisInfo(it.id), f = I.f;
  const pic = (typeof castraTdFrameHTML==="function" && typeof castraPLook==="function")
    ? castraTdFrameHTML(it.id, "idle", 72, castraAvatarHTML(castraPLook(it.id), "down", 1, 72)) : "";
  return `<div style="display:flex;gap:12px;align-items:flex-start;margin:8px 0;padding:8px;border:2px solid #8a2a1f;border-radius:12px;background:linear-gradient(rgba(140,40,30,.10),rgba(140,40,30,.02))${many?";margin-bottom:10px":""}">
    <div style="flex:0 0 72px;height:72px;position:relative;border-radius:10px;background:radial-gradient(circle,rgba(255,255,255,.5),rgba(0,0,0,.08));overflow:hidden">${pic}</div>
    <div style="flex:1;min-width:0">
      <div style="font-size:21px;font-weight:bold;line-height:1.15">${esc(f.nm)}</div>
      <div style="font-size:13px;opacity:.8;margin-bottom:4px">${esc(I.t.sg)} · ${esc(I.t.nl_sg)}${I.folk ? " · "+esc(I.folk) : ""} · tier ${f.tier||1}</div>
      <div style="font-size:18px">${castraLaHTML(I.lore.la, I.lore.nl, "hostis_"+it.id)}</div>
      <div style="font-size:14px;margin-top:6px">${esc(I.tip)}</div></div></div>`;
}
// eerste verschijning: in de rij van het uitlegvenster (pauzeert het gevecht)
function castraHostisSeen(id){ return !!castraTDSeen()["h:"+id]; }
function castraBIntroHostis(id){
  const B = CASTRA_B; if(!B || B.legio || B.endless || castraHostisSeen(id)) return false;
  B.introQ = B.introQ || []; if(B.introQ.some(x=>x.k==="hostis" && x.id===id)) return true;
  B.introQ.push({ k:"hostis", id }); B.paused = true;
  if(!document.getElementById("cbIntro")) castraBIntroNext();
  return true;
}
const _castraPStepHostis0 = castraPStep;
castraPStep = function(sim){
  _castraPStepHostis0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim || B.legio || B.endless || !CASTRA) return;
  const seen = B.hostisSeen || (B.hostisSeen = {});
  sim.enemies.forEach(e=>{ if(seen[e.line]) return; seen[e.line] = 1; if(!castraHostisSeen(e.line)) castraBIntroHostis(e.line); });
};
Object.assign(CASTRA_GLOSS, { "acie":"linie (6e naamval)", "agmen":"groep, colonne", "alios":"andere (4e naamval mv.)", "animat":"moedigt aan", "arcem":"burcht (4e naamval)", "arcu":"met een boog", "avis":"van een vogel",
  "bella":"oorlogen (4e naamval mv.)", "belli":"van de oorlog", "caelum":"lucht, hemel (4e naamval)", "calcat":"vertrapt", "campis":"vlakten (6e naamval mv.)", "canit":"zingt", "carthagine":"Carthago (6e naamval)",
  "carthaginem":"Carthago (4e naamval)", "caudam":"staart (4e naamval)", "celeri":"snel (6e naamval)", "centurionem":"centurio (4e naamval)", "colit":"vereert", "comitatur":"begeleidt", "comitibus":"kameraden (6e naamval mv.)",
  "cornua":"horens (4e naamval mv.)", "corpus":"lichaam", "curat":"verzorgt", "curvum":"krom (4e naamval)", "custodit":"bewaakt", "deam":"godin (4e naamval)", "decem":"tien", "dives":"rijk", "docet":"leert, onderwijst",
  "ducem":"aanvoerder (4e naamval)", "duobus":"twee (6e naamval)", "duplicem":"dubbel (4e naamval)", "e":"uit, van", "electus":"uitgekozen", "emittit":"stoot uit, spuwt", "equitat":"rijdt (te paard)",
  "ferream":"ijzeren (4e naamval)", "flumina":"rivieren (4e naamval mv.)", "framea":"framea (Germaanse speer)", "frameam":"framea (4e naamval)", "freno":"teugel (6e naamval)", "funda":"met een slinger",
  "futura":"de toekomst (letterlijk: wat komen gaat)", "gallorum":"van de Galliërs", "gallos":"Galliërs (4e naamval mv.)", "germanum":"Germaans (4e naamval)", "gerunt":"dragen", "gladiis":"zwaarden (6e naamval mv.)",
  "graecus":"Grieks", "hastas":"speren (4e naamval mv.)", "iacula":"werpspiesen (4e naamval mv.)", "immortales":"de Onsterfelijken", "insulis":"eilanden (6e naamval mv.)", "interrogat":"ondervraagt", "isidem":"Isis (4e naamval)",
  "lapides":"stenen (4e naamval mv.)", "latis":"wijd, breed (6e naamval mv.)", "leves":"licht (4e naamval mv.)", "liber":"vrij", "litteras":"letters, brieven (4e naamval mv.)", "longe":"ver", "longo":"lang (6e naamval)",
  "lorica":"harnas (6e naamval)", "loricam":"harnas (4e naamval)", "ludi":"van de (gladiatoren)school", "lunatum":"maanvormig (4e naamval)", "magorum":"van de magiërs", "milia":"duizenden", "militibus":"soldaten (6e naamval mv.)",
  "militum":"van de soldaten", "numerat":"telt", "numidas":"Numidisch (4e naamval mv.)", "optimus":"de beste", "ordine":"rij, gelid (6e naamval)", "ore":"mond, bek (6e naamval)", "parvum":"klein (4e naamval)",
  "pharaonem":"farao (4e naamval)", "pilum":"werpspeer (4e naamval)", "pisce":"vis (6e naamval)", "procul":"van ver, ver weg", "pulchra":"mooi (4e naamval mv.)", "regit":"bestuurt", "rete":"net", "retiarium":"retiarius (4e naamval)",
  "retro":"naar achteren", "romanus":"Romeins", "rotundum":"rond (4e naamval)", "saltat":"danst", "sapiens":"wijs", "scribit":"schrijft", "silvis":"bossen (6e naamval mv.)", "spartanis":"Spartanen (6e naamval mv.)",
  "spartanus":"Spartaans", "suum":"zijn (eigen) (4e naamval)", "tectus":"bedekt", "totus":"helemaal, geheel", "tranat":"zwemt over", "trecentis":"driehonderd (6e naamval)", "tridentem":"drietand (4e naamval)",
  "troianos":"Trojanen (4e naamval mv.)", "turrim":"toren (4e naamval)", "unus":"één", "vehitur":"wordt gereden, rijdt", "velocem":"snel (4e naamval)", "vidit":"heeft gezien", "viminibus":"vlechtwerk (6e naamval mv.)",
  "volat":"vliegt", "vulnera":"wonden (4e naamval mv.)", "hostis":"vijand", "novus":"nieuw" });