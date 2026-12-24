/* ============================================================================
   CASTRA HEROUM — FABRICA: ONDERZOEKSBOOM DIE BLIJFT TUSSEN MISSIES (zoals de upgrades in Kingdom Rush)
   ----------------------------------------------------------------------------
   Een gebouw in het kamp (CASTRA_BUILDINGS: fabrica, je zet het zelf neer). In de Fabrica onderzoek je verbeteringen per soort
   soldaat; ze gelden in elke solomissie van de tower defence (niet in het Colosseum en de Legio, daar telt alleen je slagorde).
   Per tak (voetvolk, afstand, ruiterij, ondersteuning, mythisch):
     - Arma: +4% schade per niveau (max 5);
     - een tweede eigenschap per soort (uithouding, bereik of tempo), ook max 5;
     - één bijzonder onderzoek (één keer): vraagt Arma op niveau 3, Fabrica-niveau 6 en 20 sterren, en kost ook roem.
   Een gewoon onderzoek gaat nooit hoger dan het niveau van de Fabrica en vraagt sterren uit de missies: niveau L vraagt
   4×(L−1) sterren in totaal. Kosten in grondstoffen, meteen klaar. Opslag: CASTRA.fabrica = { knoop-id: niveau }.
   Effecten in de simulatie (castra-proelium.js): t.resDmg, t.resSta, t.resBlock, t.resPierce, bereik en tempo bij het
   neerzetten (castraPMakeTower); sim.resFortPm (na elke golf herstel per ondersteuner). Laadt NA castra-hostes.js.
   ============================================================================ */
const CASTRA_FAB_TYPES = ["inf","rng","cav","sup","myth"];
const CASTRA_FAB = { dmg:4, sta:10, rng:4, cd:4, max:5, starsPer:4, costExp:1.5, spec:{ arma:3, fab:6, stars:20 } };
const CASTRA_FAB_NODES = [
  { id:"inf_arma",  ty:"inf",  icon:"⚔️", la:"Gladii acuti",   nl:"scherpere zwaarden: schade",  base:{ aes:50, lignum:30 },  eff:L=>"+"+(CASTRA_FAB.dmg*L)+"% schade" },
  { id:"inf_scuta", ty:"inf",  icon:"🛡️", la:"Scuta firma",    nl:"sterkere schilden: uithouding bij het tegenhouden", base:{ aes:30, lignum:50 }, eff:L=>"+"+(CASTRA_FAB.sta*L)+"% uithouding" },
  { id:"inf_vet",   ty:"inf",  icon:"🎖️", la:"Veterani",       nl:"voetvolk houdt één vijand extra tegen", one:true, cost:{ aes:500, lignum:300, gloria:15 }, eff:L=>L ? "+1 vijand tegenhouden" : "nog niet" },
  { id:"rng_arma",  ty:"rng",  icon:"🏹", la:"Sagittae ferreae", nl:"ijzeren pijlpunten: schade", base:{ aes:50, lignum:30 },  eff:L=>"+"+(CASTRA_FAB.dmg*L)+"% schade" },
  { id:"rng_arcus", ty:"rng",  icon:"🎯", la:"Arcus longi",    nl:"langere bogen: bereik",        base:{ aes:30, lignum:50 },  eff:L=>"+"+(CASTRA_FAB.rng*L)+"% bereik" },
  { id:"rng_pierce",ty:"rng",  icon:"🪡", la:"Cuspides acutae", nl:"pijlen gaan door pantser: de helft van de verdediging van de vijand telt niet", one:true, cost:{ aes:500, lignum:300, gloria:15 }, eff:L=>L ? "−50% pantser van de vijand" : "nog niet" },
  { id:"cav_arma",  ty:"cav",  icon:"🗡️", la:"Spathae longae", nl:"lange ruiterzwaarden: schade", base:{ aes:50, lignum:30 },  eff:L=>"+"+(CASTRA_FAB.dmg*L)+"% schade" },
  { id:"cav_equi",  ty:"cav",  icon:"🐎", la:"Equi veloces",   nl:"snellere paarden: aanvalstempo", base:{ aes:40, lignum:40 }, eff:L=>(CASTRA_FAB.cd*L)+"% sneller aanvallen" },
  { id:"cav_vet",   ty:"cav",  icon:"🎖️", la:"Equites veterani", nl:"ervaren ruiters: nog eens +15% schade", one:true, cost:{ aes:500, lignum:300, gloria:15 }, eff:L=>L ? "+15% schade" : "nog niet" },
  { id:"sup_arma",  ty:"sup",  icon:"🔨", la:"Instrumenta",    nl:"beter gereedschap: schade",    base:{ aes:50, lignum:30 },  eff:L=>"+"+(CASTRA_FAB.dmg*L)+"% schade" },
  { id:"sup_exerc", ty:"sup",  icon:"📯", la:"Exercitatio",    nl:"oefening: aanvalstempo",       base:{ aes:40, lignum:40 },  eff:L=>(CASTRA_FAB.cd*L)+"% sneller aanvallen" },
  { id:"sup_med",   ty:"sup",  icon:"⚕️", la:"Medicina",       nl:"na elke golf herstelt het fort 2% per ondersteuner op het veld", one:true, cost:{ aes:500, lignum:300, gloria:15 }, eff:L=>L ? "+2% fort per ondersteuner" : "nog niet" },
  { id:"myth_arma", ty:"myth", icon:"⚡", la:"Arma divina",    nl:"goddelijke wapens: schade",    base:{ aes:60, lignum:40 },  eff:L=>"+"+(CASTRA_FAB.dmg*L)+"% schade" },
  { id:"myth_amb",  ty:"myth", icon:"👁️", la:"Visus divinus",  nl:"goddelijke blik: bereik",      base:{ aes:40, lignum:60 },  eff:L=>"+"+(CASTRA_FAB.rng*L)+"% bereik" },
  { id:"myth_fav",  ty:"myth", icon:"🌟", la:"Favor deorum",   nl:"de goden helpen: nog eens +15% schade", one:true, cost:{ aes:600, lignum:400, gloria:20 }, eff:L=>L ? "+15% schade" : "nog niet" },
];
const CASTRA_FAB_TYPE_NM = { inf:["Pedites","Voetvolk","⚔️"], rng:["Sagittarii","Afstand","🏹"], cav:["Equites","Ruiterij","🐎"], sup:["Auxilia","Ondersteuning","✨"], myth:["Monstra","Mythisch","🐉"] };
function castraFabNode(id){ return CASTRA_FAB_NODES.find(n=>n.id===id); }
function castraFabLvl(id){ return ((CASTRA && CASTRA.fabrica)||{})[id] || 0; }
function castraFabMax(n){ return n.one ? 1 : CASTRA_FAB.max; }
function castraFabStars(){ return typeof castraStarsTotal==="function" ? castraStarsTotal() : 0; }
function castraFabCost(n){
  if(n.one) return { ...n.cost };
  const L = castraFabLvl(n.id)+1, c = {}; Object.keys(n.base).forEach(r=>{ c[r] = Math.round(n.base[r]*Math.pow(L, CASTRA_FAB.costExp)); }); return c;
}
// Waarom kan dit onderzoek (nu) niet? null = het kan.
function castraFabBlock(n){
  const L = castraFabLvl(n.id), fab = castraLvl("fabrica"), stars = castraFabStars();
  if(L >= castraFabMax(n)) return "max";
  if(fab < 1) return "Bouw eerst de Fabrica in je kamp.";
  if(n.one){ const S = CASTRA_FAB.spec, arma = CASTRA_FAB_NODES.find(x=>x.ty===n.ty && /_arma$/.test(x.id));
    if(castraFabLvl(arma.id) < S.arma) return "Eerst "+arma.la+" op niveau "+S.arma+".";
    if(fab < S.fab) return "Eerst de Fabrica op niveau "+S.fab+".";
    if(stars < S.stars) return "Je hebt "+S.stars+" sterren nodig (nu "+stars+").";
  } else {
    if(L+1 > fab) return "De Fabrica moet eerst niveau "+(L+1)+" zijn.";
    const need = CASTRA_FAB.starsPer*L; if(stars < need) return "Niveau "+(L+1)+" vraagt "+need+" sterren uit de missies (nu "+stars+").";
  }
  if(!castraCanPay(castraFabCost(n))) return "Te weinig grondstoffen.";
  return null;
}
function castraFabResearch(id){
  const n = castraFabNode(id); if(!n || castraFabBlock(n)) return false;
  castraPay(castraFabCost(n)); (CASTRA.fabrica || (CASTRA.fabrica = {}))[id] = castraFabLvl(id)+1; castraSave(); return true;
}
// Wat het onderzoek doet voor een soort soldaat (ook voor het scherm).
function castraFabBonus(ty){
  const L = id=>castraFabLvl(id), o = { dmg:0, sta:0, rng:0, cd:0, block:0, pierce:0, fortPm:0 };
  if(ty==="inf"){ o.dmg = CASTRA_FAB.dmg*L("inf_arma"); o.sta = CASTRA_FAB.sta*L("inf_scuta"); o.block = L("inf_vet") ? 1 : 0; }
  else if(ty==="rng"){ o.dmg = CASTRA_FAB.dmg*L("rng_arma"); o.rng = CASTRA_FAB.rng*L("rng_arcus"); o.pierce = L("rng_pierce") ? 50 : 0; }
  else if(ty==="cav"){ o.dmg = CASTRA_FAB.dmg*L("cav_arma") + (L("cav_vet") ? 15 : 0); o.cd = CASTRA_FAB.cd*L("cav_equi"); }
  else if(ty==="sup"){ o.dmg = CASTRA_FAB.dmg*L("sup_arma"); o.cd = CASTRA_FAB.cd*L("sup_exerc"); o.fortPm = L("sup_med") ? 20 : 0; }
  else if(ty==="myth"){ o.dmg = CASTRA_FAB.dmg*L("myth_arma") + (L("myth_fav") ? 15 : 0); o.rng = CASTRA_FAB.rng*L("myth_amb"); }
  return o;
}
function castraFabApplyTower(t){
  const o = castraFabBonus(t.type);
  if(o.dmg) t.resDmg = o.dmg; if(o.sta) t.resSta = o.sta; if(o.block) t.resBlock = o.block; if(o.pierce) t.resPierce = o.pierce;
  if(o.rng) t.range = Math.round(t.range*(100+o.rng)/100);
  if(o.cd) t.cooldown = Math.max(CASTRA_P.cdMin, Math.round(t.cooldown*(100-o.cd)/100));
  return t;
}
function castraFabTotal(){ return CASTRA_FAB_NODES.reduce((a,n)=>a+castraFabLvl(n.id), 0); }

/* ---------- koppeling met het gevecht (alleen solo) ---------- */
const _castraBStartFab0 = castraBStart;
castraBStart = function(){
  _castraBStartFab0.apply(this, arguments);
  const B = CASTRA_B; if(!B || B.legio || B.endless || !B.sim || !B.sim.fortOn) return;
  B.sim.resOn = true; B.sim.resFortPm = castraFabBonus("sup").fortPm;
};
const _castraPMakeTowerFab0 = castraPMakeTower;
castraPMakeTower = function(sim){
  const t = _castraPMakeTowerFab0.apply(this, arguments);
  if(sim && sim.resOn) castraFabApplyTower(t);
  return t;
};
// Medicina: na elke golf herstelt het fort per ondersteuner op het veld
const _castraPWaveRewardsFab0 = castraPWaveRewards;
castraPWaveRewards = function(sim){
  _castraPWaveRewardsFab0.apply(this, arguments);
  if(!sim.resFortPm || !sim.fortOn || !(sim.fortHp < sim.fortMax)) return;
  const n = sim.towers.filter(t=>t.type==="sup").length; if(!n) return;
  const a = Math.min(sim.fortMax - sim.fortHp, Math.floor(sim.fortMax*sim.resFortPm*n/1000));
  sim.fortHp += a; sim.stat.resFort = (sim.stat.resFort||0)+a; sim.baseHp = Math.ceil(sim.fortHp/CASTRA_P_FORT.perLife); sim._bh = sim.baseHp;
};

/* ---------- het scherm ---------- */
function castraFabOpen(){ go("castraFabrica"); }
function castraFabBuy(id){
  const n = castraFabNode(id), why = castraFabBlock(n);
  if(why && why!=="max"){ toast("⚒️ "+n.la, why); return; }
  if(castraFabResearch(id)){ toast("⚒️ "+n.la+(n.one ? "" : " → niveau "+castraFabLvl(id)), n.eff(castraFabLvl(id))); SCREENS.castraFabrica(); }
}
function castraFabCard(n){
  const L = castraFabLvl(n.id), M = castraFabMax(n), why = castraFabBlock(n), cost = castraFabCost(n), done = L>=M;
  const costTxt = Object.keys(cost).map(r=>`${castraRes(r).icon} ${cost[r]}`).join("  ");
  const pips = !n.one ? `<div class="cfpips">${Array.from({length:M}, (_,i)=>`<i class="${i<L?"on":""}"></i>`).join("")}</div>` : "";
  const locked = why && why!=="max" && why.indexOf("Te weinig")!==0;
  const btn = done ? `<div class="cfdone">✔ ${n.one ? "onderzocht" : "maximaal"}</div>`
    : `<button class="btn ${why?"":"btn-gold"}" style="min-height:42px;width:100%" ${why?"disabled":""} onclick="castraFabBuy('${n.id}')">${n.one ? "Onderzoeken" : "Niveau "+(L+1)} — ${costTxt}</button>` + (why ? `<div class="cfwhy">${esc(why)}</div>` : "");
  return `<div class="cfnode ${n.one?"sp":""} ${locked?"lock":""} ${done?"done":""}">
    <div class="cfic">${n.icon}</div>
    <div class="cfbody"><div class="cfhd"><b>${esc(n.la)}</b> <span>${n.one ? (L ? "onderzocht" : "bijzonder") : "niveau "+L+" / "+M}</span></div>
      <div class="cfnl">${esc(n.nl)}</div>${pips}
      <div class="cfeff">Nu: <b>${esc(L||n.one ? n.eff(L) : "geen bonus")}</b>${!done && !n.one ? ` · daarna: ${esc(n.eff(L+1))}` : ""}</div>${btn}</div></div>`;
}
SCREENS.castraFabrica = function(){
  if(!CASTRA) castraLoad();
  if(typeof castraFortCss==="function") castraFortCss();   // stijl van het fortscherm
  const fab = castraLvl("fabrica"), stars = castraFabStars();
  const res = ["aes","lignum","gloria"].map(r=>`${castraRes(r).icon} ${CASTRA.res[r]||0}`).join("  ·  ");
  const col = ty=>{ const T = CASTRA_FAB_TYPE_NM[ty]; return `<div class="cfcol"><h3>${T[2]} ${esc(T[0])} <small style="font-weight:normal;opacity:.8">· ${esc(T[1])}</small></h3>${CASTRA_FAB_NODES.filter(n=>n.ty===ty).map(castraFabCard).join("")}</div>`; };
  H(brand(true)+`
  <div class="scrhead"><button class="back" onclick="go('castraHome')">${iconSVG("shield",20,"currentColor")}</button><h2>⚒️ ${castraLaHTML("Fabrica: arma meliora", "De smederij: betere wapens", "fab_titel")}</h2></div>
  <div class="cfhero" style="display:block">
    <div style="font-size:15px;margin-bottom:6px">${castraLaHTML("Hic fabri arma meliora faciunt.", "Hier maken de smeden betere wapens.", "fab_lat")}</div>
    <div style="font-size:15px">Wat je hier onderzoekt, blijft gelden in elke missie van de tower defence (niet in het Colosseum en de Legio). Fabrica: <b>niveau ${fab}</b> (een onderzoek gaat nooit hoger dan de Fabrica). Sterren uit de missies: <b>★ ${stars}</b> (hogere niveaus vragen meer sterren).</div>
    <div style="font-size:13px;opacity:.85;margin-top:6px">${res}</div></div>
  ${fab<1 ? `<div class="note" style="margin:0 0 10px">🔨 De Fabrica is nog niet gebouwd. Zet hem neer in je kamp (knop 🔨 linksonder) en bouw hem op niveau 1.</div>` : ""}
  <div class="cfcols">${CASTRA_FAB_TYPES.map(col).join("")}</div>
  <div style="margin-top:10px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn" style="min-height:44px" onclick="go('castraHome')">🏕️ Naar het kamp</button><button class="btn" style="min-height:44px" onclick="go('castraProelium')">⚔️ Naar de missies</button></div>
  ${foot()}`);
};
Object.assign(CASTRA_GLOSS, { "fabrica":"smederij, werkplaats", "fabricantur":"worden gemaakt", "fabri":"smeden", "faciunt":"maken", "arma":"wapens", "meliora":"betere", "gladii":"zwaarden", "acuti":"scherp", "scuta":"schilden", "firma":"stevig",
  "veterani":"ervaren soldaten", "ferreae":"ijzeren", "arcus":"bogen", "longi":"lang", "cuspides":"punten", "acutae":"scherp", "spathae":"lange zwaarden", "longae":"lang", "equi":"paarden", "veloces":"snel",
  "instrumenta":"gereedschap", "exercitatio":"oefening", "medicina":"geneeskunde", "divina":"goddelijk", "visus":"blik", "divinus":"goddelijk", "favor":"gunst", "deorum":"van de goden" });
