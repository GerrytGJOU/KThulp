/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: KAARTKEUZE TUSSEN DE GOLVEN (Dona, zoals de kaartendraft in Raid Rush)
   ----------------------------------------------------------------------------
   Na elke golf (behalve de laatste) trek je drie kaarten en kies je er één; die geldt voor de rest van de missie. Kaarten hebben
   een zeldzaamheid (gewoon, zeldzaam, episch; in latere golven vaker zeldzaam of episch). Eén keer per missie mag je opnieuw trekken.
   Soorten: bonussen voor alle soldaten of één soort, vijanden trager, het fort herstellen, extra plek in de slagorde, energie voor
   bevelen, kaarten voor de held op het veld (castra-tdhero.js) en vallen die je op het pad legt (Tribuli, Fossa; simulatie in
   castra-proelium.js, castraPAddTrap). Alleen in solo-missies en de wekelijkse uitdaging, vanaf Castra-niveau 6 (vrijspeelbaar "dona").
   castra-battle.js roept castraDonaDraw / castraDonaApply / castraDonaHTML aan. Laadt NA castra-tdhero.js.
   ============================================================================ */
const CASTRA_DONA2 = [
  // gewoon (r:1)
  { id:"vires",      r:1, icon:"⚔️", la:"Vires",          nl:"alle soldaten +15% schade",                          mods:{ dmg:1.15 } },
  { id:"celeritas",  r:1, icon:"💨", la:"Celeritas",      nl:"alle soldaten slaan 15% sneller",                    mods:{ cd:0.85 } },
  { id:"acies",      r:1, icon:"🎯", la:"Acies",          nl:"alle soldaten +10% bereik",                          mods:{ rng:1.10 } },
  { id:"gelu",       r:1, icon:"❄️", la:"Gelu",           nl:"vijanden lopen 10% langzamer",                       mods:{ spd:0.90 } },
  { id:"murus",      r:1, icon:"🧱", la:"Murus",          nl:"het fort herstelt 20% van zijn levenspunten",        fortHeal:20 },
  { id:"praeda",     r:1, icon:"💰", la:"Praeda",         nl:"+25% beloning na de missie",                         reward:1.25 },
  { id:"tribuli",    r:1, icon:"📌", la:"Tribuli",        nl:"kraaienpoten op een tegel van het pad: elke vijand die erover loopt, verliest 12% van zijn levenspunten", trap:"tribuli" },
  { id:"aurum",      r:1, icon:"🪙", la:"Aurum",          nl:"+40 goud om je soldaten in dit gevecht te verbeteren", gold:40, needUp:true },
  { id:"energia",    r:1, icon:"⚡", la:"Energia",        nl:"+2 energie voor bevelen (Impete!, State!)",          energy:2, needCmd:true },
  // zeldzaam (r:2)
  { id:"sagittarii", r:2, icon:"🏹", la:"Sagittarii",     nl:"boogschutters en slingeraars +30% schade",           type:{ rng:30 } },
  { id:"pedites",    r:2, icon:"🛡️", la:"Pedites",        nl:"voetvolk +30% schade",                               type:{ inf:30 } },
  { id:"equites",    r:2, icon:"🐎", la:"Equites",        nl:"ruiterij +30% schade",                               type:{ cav:30 } },
  { id:"fossa",      r:2, icon:"🕳️", la:"Fossa",          nl:"een modderkuil op een tegel van het pad: vijanden lopen daar op halve snelheid", trap:"fossa" },
  { id:"miles",      r:2, icon:"➕", la:"Miles additus",  nl:"je mag één soldaat extra opstellen",                 cap:1 },
  { id:"virtus",     r:2, icon:"👑", la:"Virtus ducis",   nl:"je held op het veld +40% schade",                    hero:{ dmg:40 }, needHero:true },
  // episch (r:3)
  { id:"furor",      r:3, icon:"🔥", la:"Furor",          nl:"alle soldaten +30% schade",                          mods:{ dmg:1.30 } },
  { id:"tempestas",  r:3, icon:"🌩️", la:"Tempestas",      nl:"vijanden lopen 25% langzamer",                       mods:{ spd:0.75 } },
  { id:"restitutio", r:3, icon:"🏰", la:"Restitutio",     nl:"het fort is weer helemaal heel en krijgt er 100 levenspunten bij", fortHeal:100, fortMax:100 },
  { id:"animus",     r:3, icon:"✨", la:"Animus",         nl:"de vaardigheden van je held zijn meteen klaar en laden voortaan 30% sneller", hero:{ cdPct:30, reset:true }, needHero:true },
];
const CASTRA_DONA_R = { 1:{ nm:"gewoon", w:60, col:"#b08a4a", bg:"linear-gradient(#3a2c1c,#241a10)" },
                        2:{ nm:"zeldzaam", w:30, col:"#5b9bd8", bg:"linear-gradient(#1d2c44,#121b2b)" },
                        3:{ nm:"episch", w:10, col:"#b678e8", bg:"linear-gradient(#35204a,#1d1229)" } };

// Drie verschillende kaarten trekken (UI-keuze, geen invloed op het vaste verloop van de simulatie zelf).
function castraDonaDraw(B){
  const s = B.sim, wave = Math.max(0, s.wave);
  const pool = CASTRA_DONA2.filter(d=>(!d.needHero || s.hero) && (!d.needCmd || s.cmdOn) && (!d.needUp || s.upOn) && (d.tier||1) <= (typeof castraPTier==="function" ? castraPTier(B.mission) : 1) && !(d.cap && (B.capPlus||0)>=2));
  const w = d=>CASTRA_DONA_R[d.r].w + (d.r===3 ? 4*wave : d.r===2 ? 3*wave : 0);   // later in de missie vaker zeldzaam of episch
  const out = [];
  while(out.length<3 && pool.length){
    const tot = pool.reduce((a,d)=>a+w(d),0); let x = Math.random()*tot, i = 0;
    for(; i<pool.length-1; i++){ x -= w(pool[i]); if(x<0) break; }
    out.push(pool.splice(i,1)[0]);
  }
  return out;
}
function castraDonaReroll(){
  const B = CASTRA_B; if(!B || !B.pick || (B.rerolls==null ? 1 : B.rerolls) <= 0) return;
  B.rerolls = (B.rerolls==null ? 1 : B.rerolls) - 1; B.pick = castraDonaDraw(B); B.ctlSig = null; castraBRenderCtl();
}
function castraDonaApply(B, d){
  const s = B.sim, m = s.mods;
  if(d.mods) Object.keys(d.mods).forEach(x=>{ m[x] = Math.round(m[x]*d.mods[x]*1000)/1000; });
  if(d.type){ m.type = m.type || {}; Object.keys(d.type).forEach(t=>{ m.type[t] = (m.type[t]||0) + d.type[t]; }); }
  if(d.reward) B.rewardMult *= d.reward;
  if(d.energy) s.energy = Math.min(CASTRA_P_CMD.energyMax + 2, s.energy + d.energy);
  if(d.gold) s.aurum += d.gold;
  if(d.cap) B.capPlus = (B.capPlus||0) + d.cap;
  if(d.fortHeal || d.fortMax){
    if(s.fortOn){
      if(s.fortHp==null) castraPFortSync(s);
      if(d.fortMax){ s.fortMax += d.fortMax; }
      s.fortHp = Math.min(s.fortMax, s.fortHp + Math.ceil(s.fortMax*d.fortHeal/100) + (d.fortMax||0));
      s.baseHp = Math.ceil(s.fortHp/CASTRA_P_FORT.perLife); s._bh = s.baseHp;
    } else s.baseHp += 2;
  }
  if(d.hero && s.hero){
    const h = s.hero;
    if(d.hero.dmg) h.sk = Object.assign({}, h.sk, { dmg:(h.sk.dmg||0) + d.hero.dmg });
    if(d.hero.cdPct) h.skPct = Math.max(30, (h.skPct||100) - d.hero.cdPct);
    if(d.hero.reset) h.ready = {};
  }
  if(d.trap){ B.trapPlace = d.trap; if(typeof toast==="function") toast(d.icon+" "+d.la, "Tik op een tegel van het pad om ze neer te leggen."); }
}

/* ---------- de kaarten in beeld ---------- */
function castraDonaCss(){
  if(document.getElementById("castraDonaCss")) return;
  const st = document.createElement("style"); st.id = "castraDonaCss"; st.textContent = `
.cbdona{margin:8px 0;padding:10px;border:2px solid #d4af37;border-radius:12px;background:rgba(20,14,6,.55)}
.cbdona-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px}
.cbcard{position:relative;width:150px;min-height:200px;padding:10px 8px 10px;border-radius:12px;border:3px solid var(--rc);background:var(--rb);color:#f3e6bd;cursor:pointer;
  display:flex;flex-direction:column;align-items:center;text-align:center;box-shadow:0 6px 14px rgba(0,0,0,.45),inset 0 0 18px rgba(0,0,0,.4);
  transition:transform .15s ease-out,box-shadow .15s;animation:cbCardIn .35s ease-out both;font-family:Palatino,serif}
.cbcard:hover,.cbcard:focus{transform:translateY(-6px) scale(1.03);box-shadow:0 10px 20px rgba(0,0,0,.55),0 0 14px var(--rc)}
.cbcard:nth-child(2){animation-delay:.08s}.cbcard:nth-child(3){animation-delay:.16s}
@keyframes cbCardIn{from{opacity:0;transform:translateY(24px) rotateY(70deg)}to{opacity:1;transform:none}}
.cbcard .ic{width:74px;height:74px;margin:6px 0 8px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:40px;
  background:radial-gradient(circle at 50% 38%,rgba(255,255,255,.18),rgba(0,0,0,.35));box-shadow:0 0 0 3px var(--rc),0 0 16px var(--rc)}
.cbcard .nm{font-size:18px;font-weight:bold;color:#f4d27a;line-height:1.1}
.cbcard .ds{font-size:13px;line-height:1.25;margin-top:6px;opacity:.95}
.cbcard .rr{position:absolute;top:-11px;left:50%;transform:translateX(-50%);padding:1px 10px;border-radius:10px;font-size:11px;letter-spacing:1px;text-transform:uppercase;background:var(--rc);color:#120c06;font-weight:bold;white-space:nowrap}
.cbcard.r3{animation:cbCardIn .35s ease-out both,cbEpic 2s ease-in-out .4s infinite}
@keyframes cbEpic{0%,100%{box-shadow:0 6px 14px rgba(0,0,0,.45),0 0 8px #b678e8}50%{box-shadow:0 6px 14px rgba(0,0,0,.45),0 0 22px #d9a8ff}}
.cbtrap{position:absolute;width:48px;height:48px;display:flex;align-items:center;justify-content:center;pointer-events:none}
.cbtrap.ignis b{font-size:26px;filter:drop-shadow(0 0 6px rgba(255,120,30,.95));animation:cbFire .6s ease-in-out infinite alternate}
@keyframes cbFire{from{transform:scale(.92)}to{transform:scale(1.08) translateY(-2px)}}
.cbcard .nw{position:absolute;top:8px;right:-6px;transform:rotate(12deg);padding:1px 7px;border-radius:8px;background:#e8452f;color:#fff;font-size:11px;font-weight:bold;box-shadow:0 0 8px rgba(232,69,47,.8)}
.cbtrap.tribuli{font-size:15px;letter-spacing:-3px;filter:drop-shadow(0 1px 1px #000)}
.cbtrap.fossa span{width:40px;height:30px;border-radius:50%;background:radial-gradient(ellipse at 50% 45%,#3b2a14,#5a4120 60%,rgba(90,65,32,0) 72%);box-shadow:inset 0 3px 6px rgba(0,0,0,.6)}
#cbPlace.trapmode .pc{position:absolute;width:48px;height:48px;box-shadow:inset 0 0 0 2px rgba(255,215,106,.85);background:rgba(255,215,106,.18);animation:cbPc 1s ease-in-out infinite}
@keyframes cbPc{0%,100%{opacity:.5}50%{opacity:1}}`;
  document.head.appendChild(st);
}
function castraDonaHTML(B){
  castraDonaCss();
  if(B.trapPlace){
    const d = CASTRA_DONA2.find(x=>x.trap===B.trapPlace);
    return `<div class="cbdona" style="text-align:center;font-size:16px">${d.icon} <b>${esc(d.la)}</b>: tik op een tegel van het pad (oplichtend) om ${d.trap==="fossa"?"de kuil":"ze"} neer te leggen.</div>`;
  }
  if(!B.pick) return "";
  const rr = B.rerolls==null ? 1 : B.rerolls;
  return `<div class="cbdona"><div style="font-size:16px;text-align:center">${castraLaHTML("Elige donum!", "Kies een kaart voor de rest van de missie!", "donum_elige")}</div>
    <div class="cbdona-row">${B.pick.map((d,k)=>{ const R = CASTRA_DONA_R[d.r];
      return `<button class="cbcard r${d.r}" style="--rc:${R.col};--rb:${R.bg}" onclick="castraBPick(${k})"><span class="rr">${R.nm}</span>${(d.tier||1)>1 && !((CASTRA.donaSeen||{})[d.id]) ? `<span class="nw">Nieuw!</span>` : ""}<span class="ic">${d.icon}</span><span class="nm">${esc(d.la)}</span><span class="ds">${esc(d.nl)}</span></button>`; }).join("")}</div>
    <div style="text-align:center;margin-top:8px"><button class="btn" style="min-height:40px" ${rr>0?"":"disabled"} onclick="castraDonaReroll()">🔄 Opnieuw trekken (${rr}× per missie)</button></div></div>`;
}

/* ---------- vallen leggen en tekenen ---------- */
const _castraBMapTapDona0 = castraBMapTap;
castraBMapTap = function(e){
  const B = CASTRA_B;
  if(B && B.trapPlace && !B.sim.over){
    const r = el("cbMap").getBoundingClientRect(), s = B.scale||1;
    const x = Math.floor((e.clientX-r.left)/s/48), y = Math.floor((e.clientY-r.top)/s/48);
    if(castraPAddTrap(B.sim, B.trapPlace, x, y)){ B.trapPlace = null; B.ctlSig = null; castraDonaDrawTraps(); castraBRenderCtl(); }
    else if(typeof toast==="function") toast("📌", "Dat kan alleen op een vrije tegel van het pad.");
    return;
  }
  return _castraBMapTapDona0.apply(this, arguments);
};
function castraDonaDrawTraps(){
  const B = CASTRA_B, pl = el("cbPlace"); if(!B || !pl) return; castraDonaCss();
  pl.querySelectorAll(".cbtrap,.pc").forEach(n=>n.remove());
  B.sim.traps.forEach(t=>{ const d = document.createElement("div"); d.className = "cbtrap "+t.kind; d.style.left = t.x*48+"px"; d.style.top = t.y*48+"px";
    d.innerHTML = t.kind==="tribuli" ? "📌📌<br>📌" : t.kind==="ignis" ? "<b>🔥</b>" : "<span></span>"; pl.appendChild(d); });
  pl.classList.toggle("trapmode", !!B.trapPlace);
  if(B.trapPlace){ const cells = castraPPathCells(B.mission.map); Object.keys(cells).forEach(k=>{ const [x,y] = k.split(",").map(Number); if(B.sim.traps.some(t=>t.x===x && t.y===y)) return;
    const c = document.createElement("div"); c.className = "pc"; c.style.left = x*48+"px"; c.style.top = y*48+"px"; pl.appendChild(c); }); }
}
const _castraBBuildMapDona0 = castraBBuildMap;
castraBBuildMap = function(){ _castraBBuildMapDona0.apply(this, arguments); castraDonaDrawTraps(); };
const _castraBRenderCtlDona0 = castraBRenderCtl;
castraBRenderCtl = function(){ const B = CASTRA_B, was = B && B._trapShown; _castraBRenderCtlDona0.apply(this, arguments); if(B && was !== (B.trapPlace||"")){ B._trapShown = B.trapPlace||""; castraDonaDrawTraps(); } };
// schade door Tribuli als getal in beeld
const _castraPStepDona0 = castraPStep;
castraPStep = function(sim){
  _castraPStepDona0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim || !sim.traps.length) return;
  sim.events.forEach(ev=>{ if(ev.k==="trap"){ const e = sim.enemies.find(x=>x.id===ev.e); if(e) B.fx.push({ k:"burn", x:e.x, y:e.y, dmg:ev.dmg, trap:true }); } });
};
