/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: DE HELD OP HET VELD (weergave en bediening)
   ----------------------------------------------------------------------------
   Zoals in Raid Rush: in solo-missies en de wekelijkse uitdaging loopt er één aanvoerder over het veld. Tik op een plek (zonder
   dat je een soldaat gekozen hebt) en hij loopt erheen; hij vecht met de dichtstbijzijnde vijand en heeft twee vaardigheden met
   een wachttijd (knoppen onder de kaart). De simulatie staat in castra-proelium.js (CASTRA_P_HERO, castraPHeroStep).
   Aanvoerder: je eigen Dux (je avatar, sterker naarmate je Castra-niveau stijgt) of een van je helden; kiezen vóór de eerste golf.
   Een held als aanvoerder telt mee voor het maximum aantal helden per gevecht en krijgt na een overwinning ervaring.
   Laadt NA castra-tdfx.js.
   ============================================================================ */
const CASTRA_TDH = { size:76 };

// Wie kan aanvoerder zijn? De Dux altijd; helden die je hebt.
function castraTdhLeaders(){
  return [{ id:"dux", nm:"Dux (jij)" }].concat((CASTRA.heroes||[]).map(h=>({ id:"hero_"+h.id, nm:CASTRA_HERO_DATA[h.id].nm, h })));
}
function castraTdhDef(id){
  if(id && id.indexOf("hero_")===0){
    const h = castraHero(id.slice(5));
    if(h){ const d = CASTRA_HERO_DATA[h.id]; return { sid:id, st:castraHeroStats(h), type:d.type, look:d.look||null, spr:(typeof castraHeroFormId==="function" ? castraHeroFormId(h) : null), skIds:castraHeroSkillIds(h) }; }
  }
  // even sterk als een goede soldaat van je hoogste level (niet je Castra-niveau: dat loopt veel verder op dan de soldaten)
  const L = Math.max(1, ...(CASTRA.soldiers||[]).map(x=>x.lvl||1), ...(CASTRA.heroes||[]).map(x=>x.lvl||1));
  const look = (typeof BM_IDENT!=="undefined" && BM_IDENT && BM_IDENT.avatar) ? BM_IDENT.avatar : (typeof bmAvatarDefaults==="function" ? bmAvatarDefaults() : null);
  return { sid:"dux", line:"rom_hastatus", type:"inf", look, skIds:[],
           st:{ vita:40+4*L, impetus:Math.round(10+1.6*L), tutela:6+L, celeritas:Math.min(10, 6+Math.floor(L/8)), ambitus:2 } };
}
function castraTdhOn(B){ return !!(B && !B.legio && !B.endless && B.sim && B.sim.fortOn); }
function castraTdhSetLeader(id){
  const B = CASTRA_B; if(!castraTdhOn(B) || B.sim.wave>=0 || B.sim.waveActive) return;
  if(id.indexOf("hero_")===0 && B.placed[id]){ toast("⭐", "Deze held staat al in de slagorde. Neem hem eerst terug."); return; }
  const old = B.sim.hero, h = castraPMakeHero(B.sim, castraTdhDef(id));
  if(old){ h.x = h.cx = old.x; h.y = h.cy = old.y; }
  B.sim.hero = h; (CASTRA.opts || (CASTRA.opts = {})).leader = id; castraSave();
  const d = document.getElementById("cbHero"); if(d) d.remove();
  castraBRenderCards(); castraTdhRenderSk(true);
}

/* ---------- start van het gevecht ---------- */
const _castraBStartTdh0 = castraBStart;
castraBStart = function(missionId){
  _castraBStartTdh0.apply(this, arguments);
  const B = CASTRA_B; if(!castraTdhOn(B)) return;
  let id = (CASTRA.opts && CASTRA.opts.leader) || "dux";
  if(id.indexOf("hero_")===0 && !castraHero(id.slice(5))) id = "dux";
  B.sim.hero = castraPMakeHero(B.sim, castraTdhDef(id));
  castraBRenderCards(); castraTdhRenderSk(true);
};

/* ---------- tikken: zonder gekozen soldaat loopt de held naar de plek ---------- */
const _castraBMapTapTdh0 = castraBMapTap;
castraBMapTap = function(e){
  const B = CASTRA_B;
  if(B && castraTdhOn(B) && B.sim.hero && !B.sel && !B.sim.over && !B.paused){
    const r = el("cbMap").getBoundingClientRect(), s = B.scale||1;
    const fx = (e.clientX-r.left)/s/48, fy = (e.clientY-r.top)/s/48, x = Math.floor(fx), y = Math.floor(fy);
    const tw = B.sim.towers.find(t=>t.x===x && t.y===y);
    if(!tw || B.sim.waveActive){ castraPHeroMove(B.sim, fx*1000, fy*1000); B.heroMark = { x:fx*48, y:fy*48, t0:performance.now() }; return; }
  }
  // held als toren: de aanvoerder telt mee voor het maximum aantal helden
  if(B && castraTdhOn(B) && B.sim.hero && B.sel && String(B.sel).indexOf("hero_")===0 && String(B.sim.hero.sid).indexOf("hero_")===0){
    if(B.sim.towers.filter(t=>String(t.sid).indexOf("hero_")===0).length + 1 >= castraHeroFieldCap()){
      toast("⭐", "Je aanvoerder telt mee: je mag "+castraHeroFieldCap()+" held"+(castraHeroFieldCap()>1?"en":"")+" tegelijk inzetten."); return; }
  }
  return _castraBMapTapTdh0.apply(this, arguments);
};

/* ---------- kaartjes: keuze van de aanvoerder (vóór de eerste golf) ---------- */
const _castraBRenderCardsTdh0 = castraBRenderCards;
castraBRenderCards = function(){
  _castraBRenderCardsTdh0.apply(this, arguments);
  const B = CASTRA_B, box = el("cbCards"); if(!box) return;
  let lead = document.getElementById("cbLead");
  if(!castraTdhOn(B) || !B.sim.hero){ if(lead) lead.remove(); return; }
  if(!lead){ lead = document.createElement("div"); lead.id = "cbLead"; box.parentNode.insertBefore(lead, box); }
  const cur = B.sim.hero.sid, pre = B.sim.wave<0 && !B.sim.waveActive;
  // de aanvoerder zelf kan niet ook als toren
  if(String(cur).indexOf("hero_")===0) box.querySelectorAll("button.tile").forEach(b=>{ if((b.getAttribute("onclick")||"").indexOf("'"+cur+"'")>=0){ b.disabled = true; b.style.opacity = ".45"; b.querySelector("h3").insertAdjacentHTML("afterbegin", "👑 "); } });
  const L = castraTdhLeaders();
  lead.innerHTML = `<div class="cbtdh-lead"><div style="font-size:14px;margin-bottom:4px">👑 <b>Dux in acie</b> · aanvoerder op het veld. ${pre ? "Kies vóór de eerste golf wie het is." : ""} Tik op het veld (zonder soldaat gekozen) en hij loopt erheen.</div>
    ${pre ? L.map(o=>`<button class="btn ${o.id===cur?"btn-gold":""}" style="min-height:40px;margin:2px 6px 2px 0" ${B.placed[o.id]?"disabled":""} onclick="castraTdhSetLeader('${o.id}')">${o.id==="dux"?"🛡️":"⭐"} ${esc(o.nm)}</button>`).join("") : ""}</div>`;
};

/* ---------- vaardigheidsknoppen ---------- */
function castraTdhCss(){
  if(document.getElementById("castraTdhCss")) return;
  const st = document.createElement("style"); st.id = "castraTdhCss"; st.textContent = `
.cbtdh-lead{padding:8px 10px;margin:0 0 8px;border:2px solid #c9a24a;border-radius:10px;background:rgba(201,162,74,.10)}
#cbHeroSk{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:8px 0 0}
.cbsk{position:relative;width:64px;height:64px;border:none;padding:0;cursor:pointer;background:none;touch-action:manipulation}
.cbsk .hx{position:absolute;inset:0;clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%);background:linear-gradient(#f4d27a,#a67c22)}
.cbsk .in{position:absolute;inset:4px;clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%);background:radial-gradient(circle at 50% 35%,#5a4426,#241a0e);display:flex;align-items:center;justify-content:center;font-size:28px}
.cbsk .cdv{position:absolute;inset:4px;clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%);background:conic-gradient(rgba(0,0,0,.72) var(--p,0%),rgba(0,0,0,0) 0);pointer-events:none}
.cbsk .sec{position:absolute;left:0;right:0;top:50%;margin-top:-11px;text-align:center;color:#fff;font:bold 18px Palatino,serif;text-shadow:0 0 4px #000;pointer-events:none}
.cbsk.rdy .hx{animation:cbSkGlow 1.4s ease-in-out infinite}
@keyframes cbSkGlow{0%,100%{filter:brightness(1)}50%{filter:brightness(1.35) drop-shadow(0 0 6px #ffd76a)}}
.cbsk[disabled]{cursor:default}
.cbsk-lbl{font-size:12px;line-height:1.15;max-width:120px}
#cbHero{position:absolute;left:0;top:0;width:${CASTRA_TDH.size}px;height:${CASTRA_TDH.size}px;pointer-events:none;z-index:2;transition:transform 60ms linear;will-change:transform}
#cbHero .ring{position:absolute;left:50%;bottom:2px;width:54px;height:18px;margin-left:-27px;border-radius:50%;border:3px solid rgba(255,215,106,.95);box-shadow:0 0 10px rgba(255,215,106,.8),inset 0 0 8px rgba(255,215,106,.6);animation:cbRing 1.6s ease-in-out infinite}
@keyframes cbRing{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(1.12);opacity:.6}}
#cbHero .bd{position:absolute;left:0;top:0;width:100%;height:100%;filter:drop-shadow(0 0 4px rgba(255,215,106,.9))}
#cbHero .crown{position:absolute;left:50%;top:-8px;margin-left:-9px;font-size:17px;text-shadow:0 0 4px #000}
#cbHero.rush .bd{filter:drop-shadow(0 0 8px rgba(255,140,40,1))}
#cbHeroMark{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border:3px solid #ffd76a;border-radius:50%;pointer-events:none;z-index:2;animation:cbMark .6s ease-out forwards}
@keyframes cbMark{from{transform:scale(1.6);opacity:1}to{transform:scale(.6);opacity:0}}`;
  document.head.appendChild(st);
}
function castraTdhRenderSk(force){
  const B = CASTRA_B; if(!B || !el("cbCmd")) return;
  let box = document.getElementById("cbHeroSk");
  if(!castraTdhOn(B) || !B.sim.hero){ if(box) box.remove(); return; }
  castraTdhCss();
  if(!box){ box = document.createElement("div"); box.id = "cbHeroSk"; el("cbCmd").insertAdjacentElement("afterend", box); }
  const s = B.sim, h = s.hero;
  const info = h.skills.map(id=>{ const S = CASTRA_P_HERO.sk[id], left = Math.max(0, (h.ready[id]||0) - s.tick); return { id, S, left, pct:Math.round(100*left/S.cd) }; });
  const sig = info.map(i=>i.id+":"+Math.ceil(i.left/20)).join("|")+"|"+s.waveActive+"|"+s.over+"|"+h.sid+"|"+(B.paused?1:0);
  if(!force && sig===B.tdhSig) return; B.tdhSig = sig;
  box.innerHTML = info.map(i=>{
    const ok = !i.left && s.waveActive && !s.over && !B.paused;
    return `<div style="display:flex;align-items:center;gap:6px"><button class="cbsk ${ok?"rdy":""}" ${ok?"":"disabled"} title="${esc(i.S.la)}: ${esc(i.S.nl)}" onclick="castraTdhCast('${i.id}')">
      <span class="hx"></span><span class="in">${i.S.icon}</span>${i.left ? `<span class="cdv" style="--p:${i.pct}%"></span><span class="sec">${Math.ceil(i.left/20)}</span>` : ""}</button>
      <div class="cbsk-lbl"><b>${esc(i.S.la)}</b><br><span style="opacity:.85">${esc(i.S.nl)}</span></div></div>`;
  }).join("");
}
function castraTdhCast(id){
  const B = CASTRA_B; if(!B || B.paused) return;
  if(castraPHeroCast(B.sim, id)) castraTdhRenderSk(true);
}

/* ---------- gebeurtenissen van de held omzetten in beeld ---------- */
const _castraPStepTdh0 = castraPStep;
castraPStep = function(sim){
  _castraPStepTdh0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null;
  if(!B || B.sim!==sim || !sim.hero) return;
  const h = sim.hero;
  sim.events.forEach(ev=>{
    if(ev.k==="hhit"){
      const e = sim.enemies.find(x=>x.id===ev.e); if(!e) return;
      if(ev.bolt) (B.tdhFx || (B.tdhFx = [])).push({ k:"bolt", x:e.x*48/1000, y:e.y*48/1000, t0:performance.now() });
      B.fx.push({ x1:h.x, y1:h.y, x2:e.x, y2:e.y, e:e.id, ttl:3, type:h.type, line:h.line, dmg:ev.dmg, big:ev.big });
      B.tdhAtk = performance.now(); B.tdhAtkLeft = e.x < h.x;
    } else if(ev.k==="hskill"){
      const S = CASTRA_P_HERO.sk[ev.id];
      if(typeof castraToastBattle==="function") castraToastBattle(S.icon+" "+S.la+"!");
      const r = ev.id==="ictus" ? 1.6 : ev.id==="imber" ? 3 : ev.id==="testudo" ? 2.5 : 0;
      if(r) (B.tdhFx || (B.tdhFx = [])).push({ k:"ring", x:h.x*48/1000, y:h.y*48/1000, r:r*48, col: ev.id==="testudo" ? "#8fc8ff" : ev.id==="imber" ? "#f6dd8e" : "#ffd76a", t0:performance.now() });
      if(ev.id==="sanatio" && B.fortPos) (B.tdhFx || (B.tdhFx = [])).push({ k:"heal", x:B.fortPos[0]*48/1000, y:B.fortPos[1]*48/1000-40, t0:performance.now() });
    }
  });
};

/* ---------- de held tekenen ---------- */
const _castraBDrawUnitsTdh0 = castraBDrawUnits;
castraBDrawUnits = function(){
  _castraBDrawUnitsTdh0.apply(this, arguments);
  const B = CASTRA_B; if(!B) return;
  castraTdhRenderSk(false);
  const box = el("cbUnits"); if(!box || !castraTdhOn(B) || !B.sim.hero) return;
  castraTdhCss();
  const h = B.sim.hero, S = CASTRA_TDH.size, px = h.x*48/1000, py = h.y*48/1000;
  let d = document.getElementById("cbHero");
  if(!d){ d = document.createElement("div"); d.id = "cbHero"; d.innerHTML = `<div class="ring"></div><div class="bd"></div><div class="crown">👑</div>`; box.appendChild(d); B.tdhU = { dir:"down", frame:-1, k:"" }; }
  const u = B.tdhU || (B.tdhU = { dir:"down", frame:-1, k:"" });
  const moving = h.tx!=null, dx = px-(u.px==null?px:u.px), dy = py-(u.py==null?py:u.py);
  if(moving && (Math.abs(dx)+Math.abs(dy))>0.2) u.dir = Math.abs(dx) > Math.abs(dy) ? (dx>0?"right":"left") : (dy>0?"down":"up");
  u.px = px; u.py = py;
  const atk = B.tdhAtk && performance.now()-B.tdhAtk < 200;
  const step = (B.sim.tick>>2)&3, frame = moving ? [0,1,2,1][step] : 1;
  const spr = h.spr && castraHasTdFrames(h.spr) ? h.spr : null, walk = spr && castraHasTdWalk(spr);
  const key = [u.dir, frame, step, atk?1:0, moving?1:0, spr||"", h.sid].join("|");
  if(key!==u.k){
    u.k = key; const bd = d.querySelector(".bd");
    if(walk && moving && !atk){                                    // echte stappen (blad L)
      const row = u.dir==="up" ? "up" : u.dir==="down" ? "down" : "side";
      bd.innerHTML = castraTdWalkHTML(spr, row, step, S, u.dir==="left");
    } else if(spr){
      const fr = atk ? "attack" : !moving ? "idle" : u.dir==="up" ? "up" : u.dir==="down" ? "down" : "side";
      bd.innerHTML = `<div style="transform:translateY(${moving && frame!==1 ? -2 : 0}px)">${castraTdFrameHTML(spr, fr, S, "", atk ? B.tdhAtkLeft : u.dir==="left")}</div>`;
    } else if(h.look) bd.innerHTML = castraAvatarHTML(h.look, atk ? (B.tdhAtkLeft?"left":"right") : u.dir, frame, S);
    else bd.innerHTML = castraTdFrameHTML(h.line||"rom_hastatus", "idle", S, castraAvatarHTML(castraPLook(h.line||"rom_hastatus"), "down", 1, S));
  }
  d.classList.toggle("rush", h.rush > B.sim.tick);
  d.style.transform = `translate(${px-S/2}px,${py-S+16}px)`;
  if(B.heroMark){ const m = document.createElement("div"); m.id = "cbHeroMark"; m.style.left = B.heroMark.x+"px"; m.style.top = B.heroMark.y+"px"; const o = document.getElementById("cbHeroMark"); if(o) o.remove(); box.appendChild(m); B.heroMark = null; setTimeout(()=>m.remove(), 650); }
};
// Ook zonder lopende golf (de tik tekent dan ook, maar de knoppen moeten meteen verschijnen)
const _castraBBuildMapTdh0 = castraBBuildMap;
castraBBuildMap = function(){ _castraBBuildMapTdh0.apply(this, arguments); const B = CASTRA_B; if(B){ B.tdhU = null; setTimeout(()=>castraTdhRenderSk(true), 0); } };

/* ---------- kringen en bliksem bij vaardigheden ---------- */
const _castraTdfxFrameTdh0 = castraTdfxFrame;
castraTdfxFrame = function(B, now){
  _castraTdfxFrameTdh0.apply(this, arguments);
  if(!B.tdhFx || !B.tdhFx.length) return;
  const cv = el("cbFx"); if(!cv) return; const g = cv.getContext("2d"), D = CASTRA_TDFX.dpr;
  g.save(); g.setTransform(D,0,0,D,0,0);
  B.tdhFx = B.tdhFx.filter(f=>{
    const t = (now - f.t0)/500; if(t>=1) return false;
    if(f.k==="ring"){ g.globalAlpha = 1-t; g.strokeStyle = f.col; g.lineWidth = 4*(1-t)+1; g.beginPath(); g.arc(f.x, f.y, f.r*(0.3+0.7*t), 0, Math.PI*2); g.stroke();
      g.globalAlpha = 0.18*(1-t); g.fillStyle = f.col; g.fill(); }
    else if(f.k==="bolt"){ g.globalAlpha = 1-t; g.strokeStyle = "#fff6a8"; g.lineWidth = 3; g.shadowColor = "#ffe94a"; g.shadowBlur = 12; g.beginPath();
      let x = f.x, y = 0; g.moveTo(x, y); for(let i=1;i<=6;i++){ y = f.y*i/6; x = f.x + (i<6 ? ((i*37)%17-8) : 0); g.lineTo(x, y); } g.stroke(); g.shadowBlur = 0; }
    else if(f.k==="heal"){ g.globalAlpha = 1-t; g.fillStyle = "#7fe08a"; for(let i=0;i<8;i++){ const a = i/8*Math.PI*2; g.beginPath(); g.arc(f.x+Math.cos(a)*24*t, f.y+Math.sin(a)*24*t - 10*t, 3, 0, Math.PI*2); g.fill(); } }
    return true;
  });
  g.restore();
  if(B.tdhFx.length && !B._fxLoop){ B._fxLoop = true; requestAnimationFrame(t=>castraTdfxFrame(B, t)); }
};

/* ---------- na het gevecht: ervaring voor een held-aanvoerder, en de aanvoerder in het rapport ---------- */
const _castraBFinishTdh0 = castraBFinish;
castraBFinish = function(){
  const B = CASTRA_B, s = B && B.sim, h = s && s.hero;
  if(h && s.over==="win" && !B.endless && String(h.sid).indexOf("hero_")===0){
    const hh = castraHero(String(h.sid).slice(5));
    if(hh){ hh.xp += castraCardXp(castraXpTd(B.mission, hh.lvl)); castraHeroLevelUp(hh); }
  }
  const r = _castraBFinishTdh0.apply(this, arguments);
  const sk = document.getElementById("cbHeroSk"); if(sk) sk.remove();
  return r;
};
if(typeof castraBReportData==="function"){
  const _castraBReportDataTdh0 = castraBReportData;
  castraBReportData = function(B){
    const s = B.sim; if(!s.hero) return _castraBReportDataTdh0.apply(this, arguments);
    const tw = s.towers; s.towers = tw.concat([s.hero]);
    try { return _castraBReportDataTdh0.apply(this, arguments); } finally { s.towers = tw; }
  };
}
const _castraRepNameTdh0 = castraRepName;
castraRepName = function(t){ const n = _castraRepNameTdh0.apply(this, arguments); return t && t.hero ? "👑 "+n : n; };
