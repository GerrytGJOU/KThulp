/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: NIEUWE POWER-UPS ALS DE MOEILIJKHEID STIJGT
   ----------------------------------------------------------------------------
   Elke missie heeft een moeilijkheidstrap (1-5, uit het hoogste vijandniveau: Latium 1, Roma/Gallia 2, Germania/Graecia/
   Laconia 3, Troia/Themiscyra/Persis 4, Aegyptus/Africa 5). Kaarten tussen de golven (castra-dona.js) hebben een trap; in
   zwaardere streken komen er nieuwe bij, met een rood "Nieuw!"-label de eerste keer dat je ze ziet:
     trap 2: Ignis (vuurkuil op het pad), Signum aquilae (adelaarsstandaard: soldaten eromheen +20% schade);
     trap 3: Fulmen Iovis (eenmalig: bliksem op de 5 sterkste vijanden), Ballista (een werpgeschut erbij, met spatschade);
     trap 4: Pluvia sagittarum (eenmalig: pijlenregen over de hele kaart), Aegis (eenmalig: 8 s geen schade aan het fort);
     trap 5: Ira deorum (eenmalig: alle vijanden −30% en het fort +10%).
   Eenmalige krachten verzamel je in een balk onder de kaart en gebruik je wanneer je wilt (tijdens een golf).
   Simulatie: castra-proelium.js (CASTRA_P_PW, castraPAddStandard, castraPPowerUse, ignis in CASTRA_P_TRAP).
   Opslag: CASTRA.donaSeen = { kaart-id: true }. Laadt NA castra-tdup.js.
   ============================================================================ */
function castraPTier(m){
  if(!m || !m.waves) return 1;
  const L = Math.max(...m.waves.flat().map(g=>g.lvl||1));
  return L <= 14 ? 1 : L <= 26 ? 2 : L <= 41 ? 3 : L <= 48 ? 4 : 5;
}
const CASTRA_PW_INFO = {
  fulmen: { icon:"⚡", la:"Fulmen Iovis",      nl:"de 5 sterkste vijanden verliezen 30% van hun levenspunten" },
  pluvia: { icon:"🏹", la:"Pluvia sagittarum", nl:"alle vijanden −12% en 3 s trager" },
  aegis:  { icon:"🛡️", la:"Aegis",             nl:"8 s lang geen schade aan het fort" },
  ira:    { icon:"🌋", la:"Ira deorum",        nl:"alle vijanden −30%, fort +10%" },
};
CASTRA_DONA2.push(
  { id:"ignis",   tier:2, r:1, icon:"🔥", la:"Ignis",            nl:"een vuurkuil op een tegel van het pad: wie erover loopt, brandt (samen met Fossa extra sterk)", trap:"ignis" },
  { id:"aquila",  tier:2, r:2, icon:"🦅", la:"Signum aquilae",   nl:"zet een adelaarsstandaard op een vrije tegel: soldaten binnen 2 tegels +20% schade", place:"signum" },
  { id:"fulmen",  tier:3, r:2, icon:"⚡", la:"Fulmen Iovis",     nl:"eenmalig, wanneer jij wilt: de 5 sterkste vijanden verliezen 30% van hun levenspunten", pw:"fulmen" },
  { id:"ballista",tier:3, r:3, icon:"🎯", la:"Ballista",         nl:"een werpgeschut op een vrije tegel, met spatschade; telt niet mee voor je slagorde", place:"ballista" },
  { id:"pluvia",  tier:4, r:2, icon:"🏹", la:"Pluvia sagittarum",nl:"eenmalig: pijlenregen over de hele kaart, alle vijanden −12% en even trager", pw:"pluvia" },
  { id:"aegis",   tier:4, r:2, icon:"🛡️", la:"Aegis",            nl:"eenmalig: 8 seconden lang raakt geen enkele slag het fort", pw:"aegis" },
  { id:"ira",     tier:5, r:3, icon:"🌋", la:"Ira deorum",       nl:"eenmalig: de toorn der goden, alle vijanden −30% en het fort +10%", pw:"ira" },
);
Object.assign(CASTRA_GLOSS, { "ignis":"vuur", "signum":"standaard", "aquilae":"van de adelaar", "fulmen":"bliksem", "iovis":"van Jupiter", "pluvia":"regen", "sagittarum":"van pijlen", "ira":"toorn", "deorum":"van de goden" });

// Kaart toepassen: eenmalige krachten in de balk, plaatsbare voorwerpen via een tik; "gezien" bijhouden voor het label Nieuw!
const _castraDonaApplyPw0 = castraDonaApply;
castraDonaApply = function(B, d){
  _castraDonaApplyPw0.apply(this, arguments);
  (CASTRA.donaSeen || (CASTRA.donaSeen = {}))[d.id] = true; castraSave();
  if(d.pw){ B.sim.pw[d.pw] = (B.sim.pw[d.pw]||0) + 1; castraPwRender(true); }
  if(d.place){ B.objPlace = d.place; toast(d.icon+" "+d.la, "Tik op een vrije tegel (geen pad) om hem neer te zetten."); }
};
// Bij de start: meld nieuwe kaarten in een zwaardere streek
const _castraBStartPw0 = castraBStart;
castraBStart = function(){
  _castraBStartPw0.apply(this, arguments);
  const B = CASTRA_B; if(!B || B.legio || B.endless) return;
  if(CASTRA_DONA2.some(d=>d.id==="ballista") && typeof castraFsprProbeTD==="function") castraFsprProbeTD(["rom_ballistarius"], null);
  const T = castraPTier(B.mission), fresh = CASTRA_DONA2.filter(d=>(d.tier||1)>1 && (d.tier||1)<=T && !(CASTRA.donaSeen||{})[d.id]);
  if(fresh.length && typeof castraUnlocked==="function" && castraUnlocked("dona")) setTimeout(()=>toast("⚠️ Moeilijker terrein (trap "+T+")", "Er kunnen nieuwe kaarten verschijnen: "+fresh.map(d=>d.icon+" "+d.la).join(", ")+"."), 1200);
};

/* ---------- plaatsen: standaard en ballista op een vrije tegel ---------- */
const _castraBMapTapPw0 = castraBMapTap;
castraBMapTap = function(e){
  const B = CASTRA_B;
  if(B && B.objPlace && !B.sim.over){
    const r = el("cbMap").getBoundingClientRect(), s = B.scale||1;
    const x = Math.floor((e.clientX-r.left)/s/48), y = Math.floor((e.clientY-r.top)/s/48);
    if(!castraBTileFree(x,y) || B.sim.standards.some(q=>q.x===x && q.y===y)){ toast("📍", "Dat kan alleen op een vrije tegel naast het pad."); return; }
    if(B.objPlace==="signum"){ castraPAddStandard(B.sim, x, y); }
    else if(B.objPlace==="ballista"){
      const L = Math.max(...B.mission.waves.flat().map(g=>g.lvl||1));
      const st = castraStats({ line:"rom_ballistarius", lvl:L, indoles:{ vita:7, impetus:7, tutela:7, celeritas:7, ambitus:7 }, ingenium:"fortis" });
      st.impetus = Math.round(st.impetus*1.3);
      const t = castraPMakeTower(B.sim, { id:"machina_"+B.sim.nextId, line:"rom_ballistarius", snap:{ st, type:"rng", look:null, sk:[] } }, x, y);
      t.machina = true; t.sk = Object.assign({}, t.sk, { splash:{ radius:1000, pct:50 } });
      B.sim.towers.push(t); B.capPlus = (B.capPlus||0) + 1; castraBDrawTower(t); castraBRenderHud();
    }
    B.objPlace = null; B.ctlSig = null; castraPwDrawObjs(); castraBRenderCtl(); return;
  }
  return _castraBMapTapPw0.apply(this, arguments);
};
// Een ballista blijft staan (geen soldaat om terug te nemen)
const _castraBRemoveTowerPw0 = castraBRemoveTower;
castraBRemoveTower = function(tw){ if(tw && tw.machina){ toast("🎯", "De ballista blijft de hele missie staan."); return; } return _castraBRemoveTowerPw0.apply(this, arguments); };
// Wachten met de volgende golf zolang je nog iets moet neerzetten
const _castraBStartWavePw0 = castraBStartWave;
castraBStartWave = function(){ const B = CASTRA_B; if(B && B.objPlace){ toast("📍", "Zet eerst je kaart neer op een vrije tegel."); return; } return _castraBStartWavePw0.apply(this, arguments); };
const _castraDonaHTMLPw0 = castraDonaHTML;
castraDonaHTML = function(B){
  if(B.objPlace){ const d = CASTRA_DONA2.find(x=>x.place===B.objPlace); return `<div class="cbdona" style="text-align:center;font-size:16px">${d.icon} <b>${esc(d.la)}</b>: tik op een vrije tegel naast het pad (oplichtend) om hem neer te zetten.</div>`; }
  return _castraDonaHTMLPw0.apply(this, arguments);
};
const _castraBRenderCtlPw0 = castraBRenderCtl;
castraBRenderCtl = function(){ const B = CASTRA_B; if(B && B._objShown !== (B.objPlace||"")){ B._objShown = B.objPlace||""; B.ctlSig = null; setTimeout(castraPwDrawObjs, 0); } return _castraBRenderCtlPw0.apply(this, arguments); };

function castraPwCss(){
  if(document.getElementById("castraPwCss")) return;
  const st = document.createElement("style"); st.id = "castraPwCss"; st.textContent = `
.cbsig{position:absolute;width:48px;height:48px;pointer-events:none;display:flex;align-items:flex-end;justify-content:center}
.cbsig .pole{position:absolute;left:23px;top:6px;width:3px;height:38px;background:linear-gradient(#e9c46a,#8a5a1c);border-radius:2px}
.cbsig .ea{position:absolute;left:50%;top:-6px;transform:translateX(-50%);font-size:24px;filter:drop-shadow(0 0 4px rgba(255,215,106,.9))}
.cbsig .rg{position:absolute;left:50%;top:50%;width:192px;height:192px;margin:-96px 0 0 -96px;border-radius:50%;border:2px dotted rgba(255,215,106,.45)}
#cbPlace.objmode .pf{position:absolute;width:48px;height:48px;box-shadow:inset 0 0 0 2px rgba(140,220,140,.9);background:rgba(140,220,140,.15);animation:cbPc 1s ease-in-out infinite}
#cbPw{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:8px 0 0}
#cbPw .pwb{position:relative;min-height:56px;padding:6px 12px 6px 8px;border-radius:12px;border:2px solid #b678e8;background:linear-gradient(#35204a,#1d1229);color:#f3e6bd;display:flex;gap:8px;align-items:center;cursor:pointer;font-family:Palatino,serif}
#cbPw .pwb .i{font-size:26px} #cbPw .pwb .n{position:absolute;top:-8px;right:-8px;min-width:22px;height:22px;border-radius:11px;background:#e8452f;color:#fff;font-size:13px;font-weight:bold;display:flex;align-items:center;justify-content:center}
#cbPw .pwb[disabled]{opacity:.5;cursor:default}
#cbFort.aegis img{filter:drop-shadow(0 0 10px rgba(120,200,255,1)) brightness(1.15)}`;
  document.head.appendChild(st);
}
function castraPwDrawObjs(){
  const B = CASTRA_B, pl = el("cbPlace"); if(!B || !pl) return; castraPwCss();
  pl.querySelectorAll(".cbsig,.pf").forEach(n=>n.remove());
  B.sim.standards.forEach(s=>{ const d = document.createElement("div"); d.className = "cbsig"; d.style.left = s.x*48+"px"; d.style.top = s.y*48+"px"; d.innerHTML = `<div class="rg"></div><div class="pole"></div><div class="ea">🦅</div>`; pl.appendChild(d); });
  pl.classList.toggle("objmode", !!B.objPlace);
  if(B.objPlace) for(let x=0;x<CASTRA_P.cols;x++) for(let y=0;y<CASTRA_P.rows;y++){ if(!castraBTileFree(x,y) || B.sim.standards.some(q=>q.x===x && q.y===y)) continue;
    const c = document.createElement("div"); c.className = "pf"; c.style.left = x*48+"px"; c.style.top = y*48+"px"; pl.appendChild(c); }
}
const _castraBBuildMapPw0 = castraBBuildMap;
castraBBuildMap = function(){ _castraBBuildMapPw0.apply(this, arguments); castraPwDrawObjs(); };

/* ---------- balk met eenmalige krachten ---------- */
function castraPwRender(force){
  const B = CASTRA_B; if(!B || !el("cbCmd")) return;
  let box = document.getElementById("cbPw"); const s = B.sim, ids = Object.keys(s.pw).filter(k=>s.pw[k]>0);
  if(!ids.length || s.over){ if(box) box.remove(); return; }
  castraPwCss();
  if(!box){ box = document.createElement("div"); box.id = "cbPw"; const after = document.getElementById("cbHeroSk") || el("cbCmd"); after.insertAdjacentElement("afterend", box); }
  const sig = ids.map(k=>k+s.pw[k]).join("|")+"|"+s.waveActive+"|"+(B.paused?1:0)+"|"+s.pwQ.join(",");
  if(!force && sig===B.pwSig) return; B.pwSig = sig;
  box.innerHTML = ids.map(k=>{ const I = CASTRA_PW_INFO[k], ok = s.waveActive && !B.paused && !s.pwQ.includes(k);
    return `<button class="pwb" ${ok?"":"disabled"} title="${esc(I.nl)}" onclick="castraPwUse('${k}')"><span class="i">${I.icon}</span><span><b>${esc(I.la)}</b><br><small>${esc(I.nl)}</small></span><span class="n">${s.pw[k]}</span></button>`; }).join("");
}
function castraPwUse(id){ const B = CASTRA_B; if(B && castraPPowerUse(B.sim, id)) castraPwRender(true); }
const _castraPStepPw0 = castraPStep;
castraPStep = function(sim){
  _castraPStepPw0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim) return;
  sim.events.forEach(ev=>{
    if(ev.k==="pw"){ const I = CASTRA_PW_INFO[ev.id]; if(typeof castraToastBattle==="function") castraToastBattle(I.icon+" "+I.la+"!");
      const w = el("cbWrap"); if(w){ w.style.transition = "box-shadow .2s"; w.style.boxShadow = ev.id==="aegis" ? "0 0 22px 6px rgba(120,200,255,.9)" : "0 0 22px 6px rgba(255,220,120,.95)"; setTimeout(()=>{ w.style.boxShadow = ""; }, 600); } }
    else if(ev.k==="pwhit"){ const e = sim.enemies.find(x=>x.id===ev.e); if(e){ if(B.floats) B.floats.push({ x:e.x*48/1000, y:e.y*48/1000-30, t0:performance.now(), txt:String(ev.dmg), col:"#ffe27a" }); (B.tdhFx || (B.tdhFx = [])).push({ k:"bolt", x:e.x*48/1000, y:e.y*48/1000, t0:performance.now() }); } }
    else if(ev.k==="aegisHit"){ if(B.fortPos && B.floats) B.floats.push({ x:B.fortPos[0]*48/1000, y:B.fortPos[1]*48/1000-60, t0:performance.now(), txt:"🛡️", col:"#9fd4ff" }); }
  });
};
const _castraBDrawUnitsPw0 = castraBDrawUnits;
castraBDrawUnits = function(){
  _castraBDrawUnitsPw0.apply(this, arguments);
  const B = CASTRA_B; if(!B) return; castraPwRender(false);
  const f = document.getElementById("cbFort"); if(f) f.classList.toggle("aegis", B.sim.aegis > B.sim.tick);
};
