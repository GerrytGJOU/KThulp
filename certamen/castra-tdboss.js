/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: VLIEGENDE VIJANDEN EN BAZEN MET FASES (weergave)
   ----------------------------------------------------------------------------
   Simulatie: castra-proelium.js (CASTRA_P_FLY, castraPFlyLane; CASTRA_P_BOSS, castraPBossStep). Hier:
   - aanzetten in solo-missies (sim.flyOn, sim.bossOn; niet in Colosseum en Legio);
   - vliegers zweven boven de grond, met een schaduw en een 🪽;
   - de baas is groter, draagt een kroon en heeft een balk bovenaan de kaart met zijn naam, levenspunten en de fases (66% en 33%);
   - grote meldingen in het Latijn als de baas komt, hulp roept of woest wordt;
   - uitleg bij de eerste missie met vliegers of een baas (soort "via" in castra-roles.js: volans, dux).
   Laadt NA castra-fabrica.js.
   ============================================================================ */
CASTRA_P_VIAINFO.volans = { icon:"🪽", la:"Hostes volantes", nl:"Vliegende vijanden",
  ex:{ la:"Quidam hostes volant. Pedites et equites eos non tangunt.", nl:"Sommige vijanden vliegen. Ze vliegen in een rechte lijn naar het fort, over bochten, vallen en je voetvolk heen. Voetvolk en ruiters kunnen ze niet raken; boogschutters, hulptroepen, mythische soldaten, je held en het fort wel.",
       tip:"Tip: zet boogschutters langs de rechte lijn van de poort naar het fort." } };
CASTRA_P_VIAINFO.dux = { icon:"👑", la:"Dux hostium", nl:"De vijandelijke aanvoerder",
  ex:{ la:"In ultima ala dux hostium venit.", nl:"In de laatste golf komt een aanvoerder: een baas met heel veel levenspunten. Bij twee derde roept hij hulp, bij een derde wordt hij woest (sneller en met pantser). Bij het fort slaat hij vier keer zo hard, en wat een deel van de levenspunten afhaalt (het fort, kaarten, vallen) doet bij hem minder.",
       tip:"Tip: houd een power-up of een bevel achter de hand voor de baas." } };
function castraBossFlyIn(m){ return (m && m.waves || []).some(w=>w.some(g=>CASTRA_P_FLY.lines.indexOf(g.line)>=0)); }
const _castraViaIntroIdsBoss0 = castraViaIntroIds;
castraViaIntroIds = function(B){
  const out = _castraViaIntroIdsBoss0.apply(this, arguments);
  if(!B || !B.sim || !B.sim.viaOn) return out;
  if(castraBossFlyIn(B.mission)) out.push("volans");
  if(castraPBossOf(B.mission)) out.push("dux");
  return out;
};
// aanzetten vóór de eerste golf (de uitleg zelf zet castra-tdvia.js in de rij)
const _castraBStartBoss0 = castraBStart;
castraBStart = function(){
  _castraBStartBoss0.apply(this, arguments);
  const B = CASTRA_B; if(!B || B.legio || B.endless || !B.sim || !B.sim.fortOn) return;
  B.sim.flyOn = true; B.sim.bossOn = true; B.bossId = null; B.bossDown = false;
};
function castraBossCss(){
  if(document.getElementById("castraBossCss")) return;
  const st = document.createElement("style"); st.id = "castraBossCss"; st.textContent = `
.cbFly .av{animation:cbFlyBob 1.1s ease-in-out infinite;position:relative;z-index:1}
.cbFly .fsh{position:absolute;left:11px;top:40px;width:26px;height:9px;border-radius:50%;background:rgba(0,0,0,.38);filter:blur(1px)}
.cbFly .fwi{position:absolute;right:-4px;top:2px;font-size:13px;z-index:2;filter:drop-shadow(0 1px 1px #000)}
@keyframes cbFlyBob{0%,100%{transform:translateY(-14px)}50%{transform:translateY(-20px)}}
.cbBoss .av{transform:scale(1.45);transform-origin:50% 85%}
.cbBoss .bcr{position:absolute;left:50%;top:-30px;transform:translateX(-50%);font-size:20px;z-index:3;filter:drop-shadow(0 1px 2px #000)}
.cbBoss.furor .av{filter:drop-shadow(0 0 6px rgba(255,60,30,.95)) saturate(1.4)}
#cbBossBar{position:absolute;left:50%;top:6px;transform:translateX(-50%);z-index:7;width:min(440px,80%);padding:5px 10px 7px;border-radius:10px;background:rgba(30,14,8,.86);border:2px solid #a3261c;color:#f3e3b0;font-family:Palatino,serif;pointer-events:none;box-shadow:0 3px 12px rgba(0,0,0,.6)}
#cbBossBar .nm{display:flex;justify-content:space-between;font-size:15px;margin-bottom:4px}#cbBossBar .nm b{color:#ffcf6a}
#cbBossBar .bar{position:relative;height:12px;border-radius:6px;background:#2a1010;overflow:hidden;box-shadow:inset 0 0 0 1px #6b1a12}
#cbBossBar .bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(#e0533f,#9c2216);transition:width .2s}
#cbBossBar .bar u{position:absolute;top:0;bottom:0;width:2px;background:#ffcf6a;text-decoration:none}
#cbBossBar.furor{border-color:#ff7a3a;box-shadow:0 0 14px rgba(255,90,40,.7)}`;
  document.head.appendChild(st);
}
function castraBossBanner(icon, la, nl){
  const wrap = el("cbWrap"), map = document.getElementById("cbMap"); if(!wrap || typeof castraViaCss!=="function") return; castraViaCss();
  const d = document.createElement("div"); d.className = "cbViaEvt"; d.style.top = "58%";
  d.innerHTML = `<div class="ic">${icon}</div><div class="la">${esc(la)}</div><div class="nl">${esc(nl)}</div>`;
  wrap.appendChild(d); if(map){ map.classList.remove("cbShake"); void map.offsetWidth; map.classList.add("cbShake"); }
  setTimeout(()=>{ d.remove(); if(map) map.classList.remove("cbShake"); }, 3600);
}
// vliegers en de baas op de kaart, en de balk
function castraBossDraw(){
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || !B.sim || !(B.sim.flyOn || B.sim.bossOn) || !B.units) return;
  castraBossCss();
  let boss = null;
  B.sim.enemies.forEach(e=>{
    const u = B.units[e.id]; if(!u || !u.d) return;
    if(e.fly && !u.d._fly){ u.d._fly = 1; u.d.classList.add("cbFly"); u.d.insertAdjacentHTML("afterbegin", `<div class="fsh"></div>`); u.d.insertAdjacentHTML("beforeend", `<div class="fwi">🪽</div>`); }
    if(e.boss){ boss = e; if(!u.d._boss){ u.d._boss = 1; u.d.classList.add("cbBoss"); u.d.insertAdjacentHTML("beforeend", `<div class="bcr">👑</div>`); } u.d.classList.toggle("furor", !!e.furor); }
  });
  let bar = document.getElementById("cbBossBar");
  if(!boss){ if(bar) bar.remove(); return; }
  const D = castraPBossOf(B.sim.mission) || { la:"Dux", nl:"" }, pct = Math.max(0, Math.round(100*boss.hp/boss.maxHp));
  const sig = pct+"|"+boss.boss.ph+"|"+(boss.furor?1:0);
  if(!bar){ const wrap = el("cbWrap"); if(!wrap) return; bar = document.createElement("div"); bar.id = "cbBossBar"; wrap.appendChild(bar); }
  if(bar._sig===sig) return; bar._sig = sig; bar.classList.toggle("furor", !!boss.furor);
  const ph = boss.boss.ph===0 ? "" : boss.furor ? "😡 furit" : "📯 auxilia vocavit";
  bar.innerHTML = `<div class="nm"><span>👑 <b>${esc(D.la)}</b> <small style="opacity:.8">${esc(D.nl)}</small></span><span>${ph}</span></div>
    <div class="bar"><i style="width:${pct}%"></i>${CASTRA_P_BOSS.phases.map(p=>`<u style="left:${p.at}%"></u>`).join("")}</div>`;
}
const _castraPStepBoss0 = castraPStep;
castraPStep = function(sim){
  _castraPStepBoss0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim || !sim.bossOn) return;
  sim.events.forEach(ev=>{
    const D = castraPBossOf(sim.mission); if(!D) return;
    if(ev.k==="boss"){ B.bossId = ev.e; castraBossBanner("👑", D.la+" adest!", D.la+", "+D.nl+", is er! Hij heeft heel veel levenspunten."); }
    else if(ev.k==="bossPhase" && ev.kind==="vocat") castraBossBanner("📯", D.la+" auxilia vocat!", D.la+" roept hulp!");
    else if(ev.k==="bossPhase" && ev.kind==="furit") castraBossBanner("😡", D.la+" furit!", D.la+" wordt woest: sneller en met pantser!");
    else if(ev.k==="kill" && ev.e===B.bossId){ B.bossDown = true; castraBossBanner("🏆", D.la+" victus est!", D.la+" is verslagen!"); }
  });
};
const _castraBDrawUnitsBoss0 = castraBDrawUnits;
castraBDrawUnits = function(){ _castraBDrawUnitsBoss0.apply(this, arguments); castraBossDraw(); };
// gevechtsrapport
if(typeof castraBReportHTML==="function"){
  const _castraBReportHTMLBoss0 = castraBReportHTML;
  castraBReportHTML = function(B){
    const out = _castraBReportHTMLBoss0.apply(this, arguments);
    const D = B && B.sim && B.sim.bossOn && castraPBossOf(B.sim.mission); if(!D || !B.bossId || typeof out!=="string") return out;
    return out.replace("📊 Gevechtsrapport</h3>", `📊 Gevechtsrapport</h3><div class="note" style="text-align:center">👑 ${esc(D.la)} ${B.bossDown ? "verslagen" : "niet verslagen"}</div>`);
  };
}
Object.assign(CASTRA_GLOSS, { "hostes":"vijanden", "volantes":"vliegend", "quidam":"sommige", "volant":"vliegen", "pedites":"voetsoldaten", "equites":"ruiters", "eos":"hen", "tangunt":"raken",
  "dux":"aanvoerder", "hostium":"van de vijanden", "ultima":"laatste (6e naamval)", "adest":"is er, is aanwezig", "auxilia":"hulptroepen", "vocat":"roept", "vocavit":"heeft geroepen", "furit":"wordt woest, raast",
  "victus":"verslagen", "turnus":"Turnus", "spartacus":"Spartacus", "vercingetorix":"Vercingetorix", "arminius":"Arminius", "polyphemus":"Polyphemus", "leonidas":"Leonidas", "hector":"Hector", "hippolyte":"Hippolyte", "xerxes":"Xerxes", "hannibal":"Hannibal", "mumia":"mummie", "regis":"van de koning" });
