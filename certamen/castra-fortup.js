/* ============================================================================
   CASTRA HEROUM — HET FORT VERSTERKEN (upgradeboom, zoals de "fortress"-boom in Raid Rush)
   ----------------------------------------------------------------------------
   Het fort aan het eind van het tower-defence-pad (castra-proelium.js, CASTRA_P_FORT) wordt sterker met deze boom. Twee takken:
     Aanval:      Vis (schade), Celeritas (schiettempo), Ambitus (bereik); daarna Sagittae geminae (twee doelen) en Ballista (zware bout).
     Verdediging: Murus (levenspunten); daarna Refectio (herstel na elke golf) en Oleum fervens (kokende olie op aanvallers).
   Een gewone knoop gaat per level omhoog, maar nooit boven het level van het Praetorium: het hoofdgebouw van het kamp is ook het fort.
   De bijzondere knopen (één keer kopen) vragen een level van hun tak en een Praetorium-level, en kosten ook roem.
   Kosten in grondstoffen, meteen klaar (geen bouwtijd). Opslag: CASTRA.fortUp = { id: level }.
   castraFortApply(sim) zet bij de start van een gevecht de waarden in de simulatie (castraBStart). Laadt NA castra-battle.js.
   ============================================================================ */
const CASTRA_FORT_NODES = [
  // Aanval
  { id:"vis",       br:"atk", icon:"⚔️", la:"Vis",              nl:"schade van het fort",                        max:10, base:{ aes:40, lignum:20 },
    eff:L=>L ? "+"+(10*L)+"% schade" : "geen bonus" },
  { id:"celeritas", br:"atk", icon:"🏹", la:"Celeritas",        nl:"schiettempo",                                max:8,  base:{ aes:40, lignum:30 },
    eff:L=>L ? (6*L)+"% sneller schieten" : "geen bonus" },
  { id:"ambitus",   br:"atk", icon:"🎯", la:"Ambitus",          nl:"bereik",                                     max:5,  base:{ aes:30, lignum:40 },
    eff:L=>L ? "+"+(8*L)+"% bereik" : "geen bonus" },
  { id:"sagittae",  br:"atk", icon:"🏹", la:"Sagittae geminae", nl:"het fort schiet op twee vijanden tegelijk",   max:1,  cost:{ aes:400, lignum:200, gloria:10 }, req:{ node:"vis", lvl:5, prae:5 },
    eff:L=>L ? "schiet op twee vijanden" : "nog niet" },
  { id:"ballista",  br:"atk", icon:"🗡️", la:"Ballista",         nl:"elk vijfde schot is een zware bout (driemaal zo veel schade)", max:1, cost:{ aes:600, lignum:400, gloria:15 }, req:{ node:"celeritas", lvl:4, prae:6 },
    eff:L=>L ? "elk 5e schot ×3" : "nog niet" },
  // Verdediging
  { id:"murus",     br:"def", icon:"🧱", la:"Murus",            nl:"levenspunten van het fort",                   max:10, base:{ aes:20, lignum:50 },
    eff:L=>L ? "+"+(80*L)+" levenspunten" : "geen bonus" },
  { id:"refectio",  br:"def", icon:"🔧", la:"Refectio",         nl:"na elke golf herstelt het fort 5% van zijn levenspunten", max:1, cost:{ lignum:500, aes:200, gloria:10 }, req:{ node:"murus", lvl:5, prae:5 },
    eff:L=>L ? "+5% na elke golf" : "nog niet" },
  { id:"oleum",     br:"def", icon:"🔥", la:"Oleum fervens",    nl:"wie op het fort inhakt, krijgt kokende olie over zich heen (3% van zijn levenspunten per slag)", max:1, cost:{ aes:500, lignum:300, gloria:15 }, req:{ node:"murus", lvl:8, prae:8 },
    eff:L=>L ? "3% per slag" : "nog niet" },
];
const CASTRA_FORT_COST_EXP = 1.5;
function castraFortNode(id){ return CASTRA_FORT_NODES.find(n=>n.id===id); }
function castraFortLvl(id){ return ((CASTRA.fortUp||{})[id])||0; }
function castraFortCost(n){
  if(n.max===1) return { ...n.cost };
  const L = castraFortLvl(n.id)+1, c = {}; Object.keys(n.base).forEach(r=>{ c[r] = Math.round(n.base[r]*Math.pow(L, CASTRA_FORT_COST_EXP)); }); return c;
}
// Waarom kan deze knoop (nu) niet omhoog? null = het kan.
function castraFortBlock(n){
  const L = castraFortLvl(n.id), prae = castraLvl("praetorium");
  if(L >= n.max) return "max";
  if(n.req){
    if(castraFortLvl(n.req.node) < n.req.lvl) return "Eerst "+castraFortNode(n.req.node).la+" op level "+n.req.lvl+".";
    if(prae < n.req.prae) return "Eerst het Praetorium op level "+n.req.prae+".";
  } else if(L+1 > prae) return "Het Praetorium moet eerst level "+(L+1)+" zijn.";
  if(!castraCanPay(castraFortCost(n))) return "Te weinig grondstoffen.";
  return null;
}
function castraFortUpgrade(id){
  const n = castraFortNode(id); if(!n || castraFortBlock(n)) return false;
  castraPay(castraFortCost(n));
  (CASTRA.fortUp || (CASTRA.fortUp = {}))[id] = castraFortLvl(id)+1;
  castraSave(); return true;
}
// De waarden voor de simulatie (bij de start van een gevecht).
function castraFortApply(sim){
  if(!sim || !sim.fortOn) return sim;
  const F = CASTRA_P_FORT, L = id=>castraFortLvl(id);
  sim.fortPm = Math.round((F.pm + 5*castraLvl("praetorium")) * (100 + 10*L("vis")) / 100);
  sim.fortCdBase = Math.max(5, Math.round(F.cd * (100 - 6*L("celeritas")) / 100));
  sim.fortRange = Math.round(F.range * (100 + 8*L("ambitus")) / 100);
  sim.fortExtra = 80*L("murus");
  sim.fortMulti = L("sagittae") ? 2 : 1;
  sim.fortBallista = L("ballista") ? 5 : 0;
  sim.fortRegenPm = L("refectio") ? 50 : 0;
  sim.fortBurnPm = L("oleum") ? 30 : 0;
  return sim;
}
// Samenvatting van het fort zoals het nu is (voor het scherm).
function castraFortStats(){
  const sim = castraFortApply({ fortOn:true }), F = CASTRA_P_FORT;
  return { hp: 10*F.perLife + sim.fortExtra, pm: sim.fortPm, perSec: Math.round(20/sim.fortCdBase*10)/10 * (sim.fortMulti||1), range: Math.round(sim.fortRange/100)/10,
           specials: CASTRA_FORT_NODES.filter(n=>n.max===1 && castraFortLvl(n.id)).map(n=>n.la) };
}

/* ---------- het scherm ---------- */
function castraFortOpen(){ go("castraFort"); }
function castraFortBuy(id){
  const n = castraFortNode(id), why = castraFortBlock(n);
  if(why && why!=="max"){ toast("🏰 "+n.la, why); return; }
  if(castraFortUpgrade(id)){ toast("🏰 "+n.la+(n.max>1 ? " → level "+castraFortLvl(id) : ""), n.eff(castraFortLvl(id))); SCREENS.castraFort(); }
}
function castraFortCard(n){
  const L = castraFortLvl(n.id), why = castraFortBlock(n), cost = castraFortCost(n), done = L>=n.max;
  const costTxt = Object.keys(cost).map(r=>`${castraRes(r).icon} ${cost[r]}`).join("  ");
  const pips = n.max>1 ? `<div class="cfpips">${Array.from({length:n.max}, (_,i)=>`<i class="${i<L?"on":""}"></i>`).join("")}</div>` : "";
  const locked = why && why!=="max" && why.indexOf("Te weinig")!==0;
  const btn = done ? `<div class="cfdone">✔ ${n.max>1 ? "maximaal" : "gekocht"}</div>`
    : `<button class="btn ${why?"":"btn-gold"}" style="min-height:42px;width:100%" ${why?"disabled":""} onclick="castraFortBuy('${n.id}')">${n.max>1 ? "Level "+(L+1) : "Kopen"} — ${costTxt}</button>`
      + (why ? `<div class="cfwhy">${esc(why)}</div>` : "");
  return `<div class="cfnode ${n.max===1?"sp":""} ${locked?"lock":""} ${done?"done":""}">
    <div class="cfic">${n.icon}</div>
    <div class="cfbody"><div class="cfhd"><b>${esc(n.la)}</b> <span>${n.max>1 ? "level "+L+" / "+n.max : (L ? "gekocht" : "bijzonder")}</span></div>
      <div class="cfnl">${esc(n.nl)}</div>${pips}
      <div class="cfeff">Nu: <b>${esc(n.eff(L))}</b>${!done && n.max>1 ? ` · daarna: ${esc(n.eff(L+1))}` : ""}</div>${btn}</div></div>`;
}
// stijl van het fortscherm (ook gebruikt door de Fabrica, castra-fabrica.js)
function castraFortCss(){
  if(!document.getElementById("castraFortCss")){ const st = document.createElement("style"); st.id = "castraFortCss"; st.textContent = `
.cfhero{display:flex;gap:14px;align-items:center;padding:12px;border:2px solid var(--hi,#c9a24a);border-radius:12px;background:linear-gradient(#2a2016,#1b150e);margin-bottom:12px}
.cfhero img{height:120px;filter:drop-shadow(0 4px 6px rgba(0,0,0,.6))}
.cfstat{display:grid;grid-template-columns:repeat(2,minmax(120px,1fr));gap:4px 14px;font-size:14px;color:#f3e6bd}
.cfstat b{color:#f4d27a}
.cfcols{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px}
.cfcol h3{margin:4px 0 8px;color:#f4d27a}
.cfnode{position:relative;display:flex;gap:10px;padding:10px;margin-bottom:12px;border-radius:12px;border:2px solid #6b5630;background:linear-gradient(#3a2c1c,#2a2016);color:#f3e6bd}
.cfnode:not(:last-child)::after{content:"";position:absolute;left:34px;bottom:-14px;width:4px;height:12px;background:#c9a24a;border-radius:2px}
.cfnode.sp{border-color:#8a2b34;background:linear-gradient(#4a1f24,#2e1418)}
.cfnode.lock{opacity:.6}
.cfnode.done{border-color:#3f9d52}
.cfic{flex:0 0 52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:28px;border-radius:10px;background:radial-gradient(circle,#f3c96a,#a67c22);box-shadow:inset 0 0 0 2px rgba(0,0,0,.35)}
.cfnode.sp .cfic{background:radial-gradient(circle,#e07a6a,#7a1c14)}
.cfbody{flex:1;min-width:0}
.cfhd{display:flex;justify-content:space-between;gap:8px;font-size:17px}.cfhd span{font-size:12px;opacity:.85}
.cfnl{font-size:13px;opacity:.85;margin:2px 0 6px}
.cfeff{font-size:13px;margin:4px 0 8px}
.cfpips{display:flex;gap:3px;margin:2px 0}.cfpips i{flex:1;height:6px;border-radius:3px;background:#1b150e;box-shadow:inset 0 0 0 1px #6b5630}.cfpips i.on{background:linear-gradient(#f4d27a,#c99a1e)}
.cfwhy{font-size:12px;margin-top:4px;color:#e8a090}
.cfdone{font-size:14px;color:#7fe08a;font-weight:bold}`; document.head.appendChild(st); }
}
SCREENS.castraFort = function(){
  if(!CASTRA) castraLoad();
  castraFortCss();
  const S = castraFortStats(), prae = castraLvl("praetorium");
  const res = ["aes","lignum","gloria"].map(r=>`${castraRes(r).icon} ${CASTRA.res[r]||0}`).join("  ·  ");
  const col = (br, title)=>`<div class="cfcol"><h3>${title}</h3>${CASTRA_FORT_NODES.filter(n=>n.br===br).map(castraFortCard).join("")}</div>`;
  H(brand(true)+`
  <div class="scrhead"><button class="back" onclick="go('castraHome')">${iconSVG("shield",20,"currentColor")}</button><h2>🏰 ${castraLaHTML("Castra munire", "Het fort versterken", "fort_munire")}</h2></div>
  <div class="cfhero"><img src="${CASTRA_TDFX ? CASTRA_TDFX.fortImg : "assets/tilesets/td_fort.webp"}" alt="">
    <div style="flex:1"><div style="font-size:15px;margin-bottom:6px">Het fort staat aan het eind van het pad in de tower defence. Vijanden hakken erop in; het schiet terug. Praetorium: <b>level ${prae}</b> (een gewone versterking gaat nooit hoger dan het Praetorium).</div>
      <div class="cfstat"><span>❤️ Levenspunten: <b>${S.hp}</b></span><span>⚔️ Schade per schot: <b>${(S.pm/10).toFixed(1)}%</b> van de vijand</span>
        <span>🏹 Schoten per seconde: <b>${S.perSec}</b></span><span>🎯 Bereik: <b>${S.range}</b> tegels</span>
        <span style="grid-column:1/-1">✨ Bijzonder: <b>${S.specials.length ? esc(S.specials.join(", ")) : "nog niets"}</b></span></div>
      <div style="font-size:13px;opacity:.85;margin-top:6px">${res}</div></div></div>
  <div class="cfcols">${col("atk","⚔️ Aanval")}${col("def","🛡️ Verdediging")}</div>
  <div style="margin-top:10px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn" style="min-height:44px" onclick="go('castraHome')">🏕️ Naar het kamp</button><button class="btn" style="min-height:44px" onclick="go('castraProelium')">⚔️ Naar de missies</button></div>
  ${foot()}`);
};
Object.assign(CASTRA_GLOSS, { "munire":"versterken", "vis":"kracht", "murus":"muur", "refectio":"herstel", "oleum":"olie", "fervens":"kokend", "sagittae":"pijlen", "geminae":"dubbele", "ballista":"werpgeschut" });
