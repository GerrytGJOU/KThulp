/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: DE VERKENNER MELDT DE VOLGENDE GOLF IN HET LATIJN (Explorator nuntiat)
   ----------------------------------------------------------------------------
   In elke pauze vóór een golf meldt de verkenner in eenvoudig Latijn wat er komt, met aantallen:
     "Proxima ala: quinque pedites et tres equites veniunt."
   De leerling kiest uit drie Nederlandse beschrijvingen welke klopt. Goed = goud (5 + 2 per moeilijkheidstrap); daarna staat
   de vertaling erbij, zodat je je opstelling erop kunt afstemmen. De woorden zijn tikbaar (woordhulp), maar er is geen knop
   voor de hele vertaling: het lezen is de opdracht. Telwoorden 1-20 (daarboven "plus quam viginti"), met de juiste vorm bij
   1, 2 en 3 (unus/unum, duo, tres/tria). Een baas in de golf: "et dux hostium". Alleen waar ook de goudvraag is (solo met goud,
   niet de wekelijkse uitdaging, vanaf Castra-niveau 6). Meetpunt per klas: exp/ok, exp/bad (castra-metrics.js).
   Laadt NA castra-tdfoe.js.
   ============================================================================ */
const CASTRA_EXP = { base:5, perTier:2, order:["inf","rng","cav","sup","myth","rec"] };
const CASTRA_EXP_NUM = ["", "unus", "duo", "tres", "quattuor", "quinque", "sex", "septem", "octo", "novem", "decem", "undecim", "duodecim", "tredecim", "quattuordecim", "quindecim", "sedecim", "septendecim", "duodeviginti", "undeviginti", "viginti"];
const CASTRA_EXP_NL = ["", "één", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien", "elf", "twaalf", "dertien", "veertien", "vijftien", "zestien", "zeventien", "achttien", "negentien", "twintig"];
// onzijdig: monstrum/monstra altijd, auxilia alleen in het meervoud (één hulptroep = unus auxiliarius, mannelijk)
function castraExpNeuter(t, n){ return t==="myth" || (t==="sup" && n>1); }
// Hoeveel van elke soort komen er in golf w?
function castraExpCount(mission, w){
  const c = {}; (mission.waves[w]||[]).forEach(g=>{ const t = castraLine(g.line).type; c[t] = (c[t]||0) + g.n; });
  return CASTRA_EXP.order.filter(t=>c[t]).map(t=>[t, c[t]]);
}
function castraExpNumLa(n, t){
  if(n > 20) return "plus quam viginti";
  if(n===1) return castraExpNeuter(t, n) ? "unum" : "unus";
  if(n===3) return castraExpNeuter(t, n) ? "tria" : "tres";
  return CASTRA_EXP_NUM[n];
}
function castraExpPart(t, n){ const T = CASTRA_TYPE_LA[t]; return { la:castraExpNumLa(n, t)+" "+(n===1 ? T.sg : T.pl), nl:(n>20 ? "meer dan twintig" : CASTRA_EXP_NL[n])+" "+(n===1 ? T.nl_sg : T.nl_pl) }; }
function castraExpJoin(parts, sep, last){ return parts.length<2 ? parts.join("") : parts.slice(0,-1).join(sep)+" "+last+" "+parts[parts.length-1]; }
// De Latijnse zin en de Nederlandse vertaling voor een samenstelling [[type, aantal], ...].
function castraExpSentence(list, boss){
  const P = list.map(([t,n])=>castraExpPart(t, n)), single = list.length===1 && list[0][1]===1 && !boss;
  const la = "Proxima ala: "+castraExpJoin(P.map(p=>p.la), ", ", "et")+(boss ? " et dux hostium" : "")+(single ? " venit." : " veniunt.");
  const nl = "Volgende golf: "+castraExpJoin(P.map(p=>p.nl), ", ", "en")+(boss ? " en de vijandelijke aanvoerder" : "")+(single ? " komt." : " komen.");
  return { la, nl };
}
function castraExpDesc(list){ return castraExpJoin(list.map(([t,n])=>castraExpPart(t, n).nl), ", ", "en"); }
// Twee foute keuzes: aantallen omgedraaid, een aantal anders, of een andere soort.
function castraExpWrong(list, rnd){
  const R = rnd || Math.random, out = [], key = l=>l.map(x=>x.join(":")).sort().join("|"), seen = { [key(list)]:1 };
  const types = ["inf","rng","cav","sup","myth"];
  const tries = [
    ()=>{ if(list.length<2) return null; const l = list.map(x=>x.slice()); const n0 = l[0][1]; l[0][1] = l[1][1]; l[1][1] = n0; return l; },
    ()=>{ const l = list.map(x=>x.slice()), i = Math.floor(R()*l.length), d = R()<0.5 ? -2 : 2; l[i][1] = Math.max(1, l[i][1]+d); return l; },
    ()=>{ const l = list.map(x=>x.slice()), i = Math.floor(R()*l.length), free = types.filter(t=>!l.some(x=>x[0]===t)); if(!free.length) return null; l[i][0] = free[Math.floor(R()*free.length)]; return l; },
    ()=>{ const l = list.map(x=>x.slice()), i = Math.floor(R()*l.length); l[i][1] = l[i][1]+1+Math.floor(R()*3); return l; },
  ];
  for(let k=0; k<40 && out.length<2; k++){ const l = tries[k%tries.length](); if(!l) continue; const s = key(l); if(seen[s]) continue; seen[s] = 1; out.push(l); }
  return out;
}
function castraExpOn(B){ return !!(B && typeof castraLqOn==="function" && castraLqOn(B) && !(typeof castraUnlocked==="function" && !castraUnlocked("dona"))); }
function castraExpMake(B){
  const s = B.sim, w = s.wave+1; if(w >= B.mission.waves.length) return null;
  const list = castraExpCount(B.mission, w); if(!list.length) return null;
  const boss = !!(s.bossOn && w===B.mission.waves.length-1 && typeof castraPBossOf==="function" && castraPBossOf(B.mission));
  const S = castraExpSentence(list, boss), opts = [list].concat(castraExpWrong(list)).map(l=>castraExpDesc(l)+(boss ? " en de aanvoerder" : ""));
  const order = opts.map((o,i)=>i).sort(()=>Math.random()-0.5);
  return { w, la:S.la, nl:S.nl, opts:order.map(i=>opts[i]), ans:order.indexOf(0), picked:null };
}
function castraExpGold(B){ return CASTRA_EXP.base + CASTRA_EXP.perTier*(typeof castraPTier==="function" ? castraPTier(B.mission) : 1); }
// Latijn met tikbare woorden, zonder knop voor de hele vertaling
function castraExpWordsHTML(la){
  return la.split(/(\s+)/).map(p=>!p.trim() ? p : `<span class="cl-w" data-w="${esc(castraNorm(p))}" onclick="castraTapWord(event,this)" style="cursor:pointer;border-bottom:1px dotted #b8975a">${esc(p)}</span>`).join("");
}
function castraExpHTML(B){
  const it = B.exp, done = it.picked!==null, ok = done && it.picked===it.ans, btn = "margin:3px 6px 3px 0;min-height:46px;font-size:15px;text-align:left";
  return `<div id="cbExp" style="margin:8px 0;padding:10px;border:2px solid #8a6d2f;border-radius:12px;background:linear-gradient(rgba(120,90,40,.22),rgba(120,90,40,.08))">
    <div style="font-size:14px;margin-bottom:4px">🔭 <b>Explorator nuntiat</b> <small>· de verkenner meldt de volgende golf · goed = 🪙 +${castraExpGold(B)}</small></div>
    <div style="font-size:20px;margin-bottom:6px"><i>${castraExpWordsHTML(it.la)}</i></div>
    ${done ? `<div class="note">${ok ? "Recte! 🪙 +"+B.expLast+" goud." : "Niet helemaal."} <i>${esc(it.nl)}</i></div>`
      : `<div style="font-size:14px;margin-bottom:2px">Wat komt er?</div>${it.opts.map((o,k)=>`<button class="btn" style="${btn}" onclick="castraExpPick(${k})">${esc(o)}</button>`).join("")}
         <button class="btn" style="min-height:36px;font-size:13px" onclick="castraExpSkip()">Overslaan</button>`}
  </div>`;
}
function castraExpOffer(){
  const B = CASTRA_B, s = B && B.sim; if(!castraExpOn(B) || s.over || s.waveActive || B.expFor===s.wave) return;
  B.expFor = s.wave; B.exp = castraExpMake(B); B.ctlSig = null;
}
function castraExpRefresh(){ const B = CASTRA_B; if(!B) return; const n = document.getElementById("cbExp"); if(n) n.remove(); B.ctlSig = null; castraBRenderCtl(); }
function castraExpPick(k){
  const B = CASTRA_B, it = B && B.exp; if(!it || it.picked!==null) return;
  it.picked = k; const ok = k===it.ans, st = B.expStat || (B.expStat = { n:0, good:0, gold:0 }); st.n++;
  if(ok){ const g = castraExpGold(B); B.expLast = g; B.sim.aurum += g; st.good++; st.gold += g; castraBRenderHud();
    try{ if(typeof castraMasterXp==="function") castraMasterXp(1, 0, "Explorator"); }catch(e){} }
  if(typeof castraTDSync==="function") castraTDSync({ ["exp/"+(ok ? "ok" : "bad")]:1 });
  if(typeof castraTdSfx==="function") castraTdSfx(ok ? "coin" : "nope");
  castraExpRefresh();
}
function castraExpSkip(){ const B = CASTRA_B; if(!B || !B.exp) return; if(B.exp.picked===null && typeof castraTDSync==="function") castraTDSync({ "exp/skip":1 }); B.exp = null; castraExpRefresh(); }
const _castraBRenderCtlExp0 = castraBRenderCtl;
castraBRenderCtl = function(){
  const B = CASTRA_B; castraExpOffer();
  _castraBRenderCtlExp0.apply(this, arguments);
  try{
    const c = el("cbCtl"); if(!B || !c || !B.exp || !castraExpOn(B) || B.sim.over || c.querySelector("#cbExp")) return;
    if(B.sim.waveActive && B.exp.picked===null){ B.exp = null; return; }   // de golf is al begonnen: de vraag vervalt
    if(B.sim.waveActive) return;
    const lq = c.querySelector("#cbLq"); if(lq) lq.insertAdjacentHTML("beforebegin", castraExpHTML(B)); else c.insertAdjacentHTML("afterbegin", castraExpHTML(B));
  }catch(e){}
};
// niet automatisch de volgende golf starten zolang de verkenner op een antwoord wacht
const _castraBTickExp0 = castraBTick;
castraBTick = function(){ const B = CASTRA_B; if(B && B.exp && B.exp.picked===null && B.auto && !B.sim.waveActive) B.autoT = 0; return _castraBTickExp0.apply(this, arguments); };
if(typeof castraBReportHTML==="function"){
  const _castraBReportHTMLExp0 = castraBReportHTML;
  castraBReportHTML = function(B){
    const out = _castraBReportHTMLExp0.apply(this, arguments), st = B && B.expStat;
    if(!st || !st.n || typeof out!=="string") return out;
    return out.replace("📊 Gevechtsrapport</h3>", `📊 Gevechtsrapport</h3><div class="note" style="text-align:center">🔭 Verkenner gelezen: ${st.good} van ${st.n} goed · 🪙 +${st.gold}</div>`);
  };
}
Object.assign(CASTRA_GLOSS, { "explorator":"verkenner", "nuntiat":"meldt", "proxima":"volgende", "ala":"golf, legerafdeling", "veniunt":"komen", "venit":"komt", "et":"en",
  "unus":"één", "unum":"één (onzijdig)", "duo":"twee", "tres":"drie", "tria":"drie (onzijdig)", "quattuor":"vier", "quinque":"vijf", "sex":"zes", "septem":"zeven", "octo":"acht", "novem":"negen", "decem":"tien",
  "undecim":"elf", "duodecim":"twaalf", "tredecim":"dertien", "quattuordecim":"veertien", "quindecim":"vijftien", "sedecim":"zestien", "septendecim":"zeventien", "duodeviginti":"achttien", "undeviginti":"negentien", "viginti":"twintig",
  "plus":"meer", "quam":"dan", "pedes":"voetsoldaat", "pedites":"voetsoldaten", "eques":"ruiter", "equites":"ruiters", "sagittarius":"boogschutter", "sagittarii":"boogschutters", "auxiliarius":"hulptroep", "auxilia":"hulptroepen",
  "monstrum":"monster", "monstra":"monsters", "tiro":"rekruut", "tirones":"rekruten", "dux":"aanvoerder", "hostium":"van de vijanden" });
