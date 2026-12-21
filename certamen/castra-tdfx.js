/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: SCHERPER BEELD, PROJECTIELEN EN HET FORT
   ----------------------------------------------------------------------------
   Gerben: "de tower defence is wat blokkerig en houterig, en alle pijltjes zijn witte blokjes". Dus:
   - Soldaten en vijanden staan groter in beeld (72 resp. 60 px op een tegel van 48) en worden op hun eigen resolutie (96 px)
     getekend en zacht verkleind, in plaats van hard terug naar 48 px geschaald; een schaduw onder de voeten, een rustige ademhaling,
     een korte uitval bij een aanval, en vijanden glijden vloeiend in plaats van per tik te verspringen.
   - Projectielen per soort: pijlen (boogschutters), stenen (slingeraars), speren (ruiters), een gloeiende bol (hulptroepen),
     paarse magie (monsters), een zwaardslag bij het doelwit (voetvolk), pijlen van het fort; met een boog in de vlucht, een inslag
     en het getal van de schade. Ze worden per beeldje (requestAnimationFrame) op dubbele resolutie getekend.
   - Het fort (castra-proelium.js, CASTRA_P_FORT) staat aan het eind van het pad, met een levensbalk; het trilt als het geraakt wordt.
   De simulatie verandert hierdoor niet (alles hier is weergave). Laadt NA castra-battle.js, castra-roles.js en castra-legio.js.
   ============================================================================ */
const CASTRA_TDFX = {
  tower:72, enemy:60, dpr:2,
  ms:{ rng:260, sling:260, cav:300, sup:340, myth:340, inf:170, fort:300, heal:420 },
  col:{ rng:"#f6dd8e", sling:"#cfcfcf", cav:"#9ad0ff", sup:"#ffd35a", myth:"#d98cff", inf:"#ffffff", fort:"#ffb070", heal:"#7fe08a" },
  fortImg:"assets/tilesets/td_fort.webp?v=1",
};
function castraTdfxCss(){
  if(document.getElementById("castraTdfxCss")) return;
  const st = document.createElement("style"); st.id = "castraTdfxCss";
  st.textContent = `
#cbUnits img{image-rendering:auto}
.cbtw{position:absolute;width:72px;height:72px;pointer-events:none}
.cbtw .sh,.cben .sh{position:absolute;left:50%;bottom:4px;width:46px;height:12px;margin-left:-23px;border-radius:50%;background:radial-gradient(ellipse at center,rgba(0,0,0,.45),rgba(0,0,0,0) 70%)}
.cbtw .bd{position:absolute;left:0;top:0;width:72px;height:72px;transform-origin:50% 92%;animation:cbBreath 2.6s ease-in-out infinite;transition:transform .12s ease-out}
@keyframes cbBreath{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.035)}}
.cben{position:absolute;left:0;top:0;width:60px;height:60px;transition:transform 60ms linear;will-change:transform}
.cben .bd{position:absolute;left:0;top:0;width:60px;height:60px;filter:drop-shadow(0 0 3px rgba(200,40,40,.85)) saturate(1.15)}
.cben.atk .bd{animation:cbHack .5s ease-in-out infinite}
@keyframes cbHack{0%,100%{transform:translateX(0)}40%{transform:translateX(6px) rotate(4deg)}}
.cben .hpb{position:absolute;left:12px;top:-4px;width:36px;height:5px;background:#2a1010;border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.5)}
.cben .hpb i{display:block;height:100%;background:#d8452f;border-radius:3px;transition:width .15s}
#cbFort{position:absolute;pointer-events:none;z-index:3}
#cbFort img{position:absolute;left:0;bottom:0;width:100%;height:auto;image-rendering:auto;filter:drop-shadow(0 4px 4px rgba(0,0,0,.45))}
#cbFort.hit img{animation:cbFortHit .25s ease-out}
@keyframes cbFortHit{0%{transform:translateX(0);filter:brightness(1.6) drop-shadow(0 0 6px #f44)}50%{transform:translateX(-3px)}100%{transform:none}}
#cbFort .fhp{position:absolute;left:50%;bottom:-9px;width:64px;margin-left:-32px;height:7px;background:#2a1010;border-radius:4px;box-shadow:0 0 0 1px rgba(0,0,0,.6)}
#cbFort .fhp i{display:block;height:100%;border-radius:4px;background:linear-gradient(#7fd06b,#3f9d52);transition:width .2s}`;
  document.head.appendChild(st);
}

/* ---------- torens: groter, met schaduw en ademhaling ---------- */
function castraTdfxSprite(t, frame, size, flip){
  const sid = (t.spr && castraHasTdFrames(t.spr)) ? t.spr : null;
  if(sid) return castraTdFrameHTML(sid, frame, size, "", flip);
  if(t.look) return castraAvatarHTML(t.look, "down", 1, size);
  return castraTdFrameHTML(t.line, frame, size, castraAvatarHTML(castraPLook(t.line), "down", 1, size), flip);
}
castraBDrawTower = function(t){
  castraTdfxCss();
  const box = el("cbUnits"); if(!box) return; const S = CASTRA_TDFX.tower;
  const d = document.createElement("div"); d.id = "cbT"+t.id; d.className = "cbtw";
  d.style.left = (t.x*48 + 24 - S/2)+"px"; d.style.top = (t.y*48 + 44 - S)+"px";
  d.innerHTML = `<div class="sh"></div><div class="bd cbs">${castraTdfxSprite(t, "idle", S, false)}</div>` + (t.type==="sup"?`<div style="position:absolute;top:2px;right:6px;font-size:13px">✨</div>`:"");
  box.appendChild(d);
};
castraBTowerFlash = function(t, e){
  const d = document.getElementById("cbT"+t.id), c = d && d.querySelector(".bd"); if(!c || c._flash) return;
  const S = CASTRA_TDFX.tower, dx = e.x - t.cx, dy = e.y - t.cy, len = Math.max(1, Math.hypot(dx, dy)), k = t.type==="inf" || t.type==="cav" ? 7 : 3;
  c._flash = true; c.style.transform = `translate(${Math.round(dx/len*k)}px,${Math.round(dy/len*k)}px)`;
  const sid = (t.spr && castraHasTdFrames(t.spr)) ? t.spr : (t.look ? null : t.line);
  if(sid && castraHasTdFrames(sid)) c.innerHTML = castraTdFrameHTML(sid, "attack", S, "", e.x < t.cx);
  setTimeout(()=>{ c._flash = false; c.style.transform = ""; if(sid && castraHasTdFrames(sid)) c.innerHTML = castraTdFrameHTML(sid, "idle", S, ""); }, 200);
};

/* ---------- vijanden: groter, vloeiend glijden, inhakken op het fort ---------- */
castraBDrawUnits = function(){
  castraTdfxCss();
  const B = CASTRA_B, box = el("cbUnits"); if(!box) return; const tick = B.sim.tick, S = CASTRA_TDFX.enemy;
  const live = {};
  B.sim.enemies.forEach(e=>{
    live[e.id] = 1;
    let u = B.units[e.id];
    const px = e.x*48/1000, py = e.y*48/1000;
    if(!u){
      const d = document.createElement("div"); d.className = "cben";
      const rb = (e.role && typeof CASTRA_P_ROLES!=="undefined") ? `<div style="position:absolute;left:4px;top:-14px;font-size:15px;line-height:1;text-shadow:0 0 3px #000">${CASTRA_P_ROLES[e.role].icon}</div>` : "";
      d.innerHTML = `<div class="sh"></div><div class="bd av"></div>${rb}<div class="hpb"><i class="hp"></i></div>`;
      d.style.transition = "none"; d.style.transform = `translate(${px-S/2}px,${py-S+14}px)`;
      box.appendChild(d); u = B.units[e.id] = { d, px, py, dir:"down", frame:-1 };
      requestAnimationFrame(()=>{ d.style.transition = ""; });
    }
    const dx = px-u.px, dy = py-u.py;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx>0?"right":"left") : (dy>0?"down":(dy<0?"up":u.dir));
    const frame = e.atFort ? 1 : [0,1,2,1][(tick>>2)&3];
    if(dir!==u.dir || frame!==u.frame){
      u.dir = dir; u.frame = frame;
      const av = u.d.querySelector(".av"), hop = `transform:translateY(${frame===1?0:-2}px)`;
      if(castraHasTdFrames(e.line)){
        const fr = dir==="up" ? "up" : dir==="down" ? "down" : "side";
        av.innerHTML = `<div style="${hop}">${castraTdFrameHTML(e.line, fr, S, "", dir==="left")}</div>`;
      } else if(castraFsprHas(e.line,"td")===true){
        av.innerHTML = `<div style="${hop}">${castraFsprHTML(e.line,"td",S,"",dir==="left")}</div>`;
      } else av.innerHTML = castraAvatarHTML(castraPLook(e.line), dir, frame, S);
    }
    u.d.classList.toggle("atk", !!e.atFort);
    u.px = px; u.py = py;
    const sp = e.atFort ? [((e.id%3)-1)*8, ((e.id>>2)%3-1)*7] : [0,0];          // aanvallers bij het fort staan een beetje verspreid, niet precies op elkaar
    u.d.style.transform = `translate(${px-S/2+sp[0]}px,${py-S+14+sp[1]}px)`;
    const hp = u.d.querySelector(".hp"); if(hp) hp.style.width = Math.max(0, Math.round(100*e.hp/e.maxHp))+"%";
  });
  Object.keys(B.units).forEach(id=>{ if(!live[id]){ B.units[id].d.remove(); delete B.units[id]; } });
  castraTdfxFortHud();
};

/* ---------- het fort ---------- */
function castraTdfxFortPos(B){
  const P = B.sim.paths[0], p = castraPPos(P, P.len-1);
  return p;                                                   // duizendste tegels
}
const _castraBBuildMapFx0 = castraBBuildMap;
castraBBuildMap = function(){
  _castraBBuildMapFx0.apply(this, arguments);
  castraTdfxCss();
  const B = CASTRA_B; if(!B || !B.sim || !B.sim.fortOn) return;
  const p = castraTdfxFortPos(B); B.fortPos = p;
  const W = CASTRA_P.cols*48, H = CASTRA_P.rows*48, w = 72, h = 140;
  const cx = Math.max(w/2, Math.min(W-w/2, p[0]*48/1000)), cy = Math.min(H, p[1]*48/1000 + 30);
  const d = document.createElement("div"); d.id = "cbFort";
  d.style.cssText = `left:${Math.round(cx-w/2)}px;top:${Math.round(cy-h)}px;width:${w}px;height:${h}px`;
  d.innerHTML = `<img src="${CASTRA_TDFX.fortImg}" alt="" draggable="false"><div class="fhp"><i></i></div>`;
  const units = el("cbUnits"); if(units) units.parentNode.insertBefore(d, units);
  castraTdfxFortHud();
};
function castraTdfxFortHud(){
  const B = CASTRA_B, f = document.getElementById("cbFort"); if(!B || !f || !B.sim.fortOn) return;
  const s = B.sim, max = s.fortMax || (s.baseHp*CASTRA_P_FORT.perLife), hp = s.fortHp==null ? max : s.fortHp, pct = Math.max(0, Math.round(100*hp/Math.max(1,max)));
  const i = f.querySelector(".fhp i"); if(i){ i.style.width = pct+"%"; i.style.background = pct>50 ? "linear-gradient(#7fd06b,#3f9d52)" : pct>20 ? "linear-gradient(#f2cf5b,#c99a1e)" : "linear-gradient(#f07a6a,#c8392a)"; }
}

/* ---------- projectielen, inslagen en getallen (per beeldje getekend) ---------- */
function castraTdfxKind(f){
  if(f.type==="fort") return "fort";
  if(f.col) return "heal";
  if(f.type==="rng" && /fundit|sling|balear/i.test(f.line||"")) return "sling";
  return ({ rng:"rng", cav:"cav", sup:"sup", myth:"myth", inf:"inf" })[f.type] || "inf";
}
castraBDrawFx = function(){
  const B = CASTRA_B, cv = el("cbFx"); if(!B || !cv) return;
  const D = CASTRA_TDFX.dpr, W = CASTRA_P.cols*48, H = CASTRA_P.rows*48;
  if(cv.width !== W*D){ cv.width = W*D; cv.height = H*D; cv.style.width = W+"px"; cv.style.height = H+"px"; }
  const now = performance.now();
  B.proj = B.proj || []; B.floats = B.floats || []; B.bursts = B.bursts || [];
  (B.fx||[]).forEach(f=>{
    if(f.k==="fortHit"){ const fe = document.getElementById("cbFort"); if(fe){ fe.classList.remove("hit"); void fe.offsetWidth; fe.classList.add("hit"); }
      if(B.fortPos) B.floats.push({ x:B.fortPos[0]*48/1000, y:B.fortPos[1]*48/1000-60, t0:now, txt:"−"+f.dmg, col:"#ff8a7a" }); return; }
    if(f.k==="burn"){ B.floats.push({ x:f.x*48/1000, y:f.y*48/1000-40, t0:now, txt:(f.trap?"📌":"🔥")+f.dmg, col:f.trap?"#e8e8e8":"#ffb347" }); B.bursts.push({ x:f.x*48/1000, y:f.y*48/1000-20, t0:now, col:f.trap?"#cfcfcf":"#ff8c2a", r:0 }); return; }
    const kind = castraTdfxKind(f);
    B.proj.push({ kind, x1:f.x1*48/1000, y1:f.y1*48/1000 - (kind==="fort" ? 70 : kind==="heal" ? 0 : 18), x2:f.x2*48/1000, y2:f.y2*48/1000, e:f.e, t0:now, dur:CASTRA_TDFX.ms[kind]||260, dmg:f.dmg, big:!!f.big });
  });
  B.fx = [];
  if(!B._fxLoop){ B._fxLoop = true; requestAnimationFrame(t=>castraTdfxFrame(B, t)); }
};
function castraTdfxFrame(B, now){
  const cv = el("cbFx"); if(!cv || CASTRA_B!==B){ B._fxLoop = false; return; }
  const g = cv.getContext("2d"), D = CASTRA_TDFX.dpr;
  g.setTransform(D,0,0,D,0,0); g.clearRect(0,0,cv.width,cv.height);
  const enemies = {}; (B.sim.enemies||[]).forEach(e=>{ enemies[e.id] = e; });
  // projectielen
  B.proj = (B.proj||[]).filter(p=>{
    const t = Math.min(1, (now - p.t0)/p.dur);
    const tgt = p.e!=null && enemies[p.e]; if(tgt){ p.x2 = tgt.x*48/1000; p.y2 = tgt.y*48/1000; }
    const tx = p.x2, ty = p.y2 - 16;
    if(t>=1){ castraTdfxImpact(B, p, tx, ty, now); return false; }
    castraTdfxDraw(g, p, t, tx, ty, now);
    return true;
  });
  // inslagen
  B.bursts = (B.bursts||[]).filter(b=>{
    const t = (now - b.t0)/260; if(t>=1) return false;
    g.save(); g.globalAlpha = 1-t; g.fillStyle = b.col;
    for(let i=0;i<7;i++){ const a = i/7*Math.PI*2 + b.r, r = 4 + 16*t; g.beginPath(); g.arc(b.x+Math.cos(a)*r, b.y+Math.sin(a)*r, 2.2*(1-t)+0.6, 0, Math.PI*2); g.fill(); }
    g.restore(); return true;
  });
  // getallen
  B.floats = (B.floats||[]).filter(f=>{
    const t = (now - f.t0)/700; if(t>=1) return false;
    g.save(); g.globalAlpha = t<0.7 ? 1 : (1-t)/0.3; g.font = "bold 15px Palatino, serif"; g.textAlign = "center"; g.lineWidth = 3; g.strokeStyle = "rgba(0,0,0,.75)"; g.fillStyle = f.col;
    const y = f.y - 22*t; g.strokeText(f.txt, f.x, y); g.fillText(f.txt, f.x, y); g.restore(); return true;
  });
  if(B.proj.length || B.bursts.length || B.floats.length || !B.finished) requestAnimationFrame(t=>castraTdfxFrame(B, t));
  else B._fxLoop = false;
}
function castraTdfxImpact(B, p, x, y, now){
  const col = CASTRA_TDFX.col[p.kind] || "#fff";
  if(p.kind!=="heal") B.bursts.push({ x, y, t0:now, col, r:Math.random()*6 });
  if(p.dmg && p.kind!=="heal") B.floats.push({ x, y:y-6, t0:now, txt:String(p.dmg), col: p.kind==="fort" ? "#ffd08a" : "#fff" });
}
function castraTdfxDraw(g, p, t, tx, ty, now){
  const C = CASTRA_TDFX.col, dx = tx - p.x1, dy = ty - p.y1, dist = Math.hypot(dx, dy);
  if(p.kind==="inf"){                                                        // zwaardslag bij het doelwit: een witte sikkel die doorzwaait
    const a0 = Math.atan2(dy, dx) - 1.2 + t*2.4;
    g.save(); g.globalAlpha = 1 - t*0.6; g.strokeStyle = "#fff"; g.lineWidth = 3.5; g.lineCap = "round";
    g.beginPath(); g.arc(tx, ty, 15, a0-0.9, a0); g.stroke(); g.strokeStyle = "rgba(255,230,160,.8)"; g.lineWidth = 1.5; g.beginPath(); g.arc(tx, ty, 11, a0-0.7, a0); g.stroke(); g.restore(); return;
  }
  if(p.kind==="heal"){                                                       // groene vonkjes van genezer naar gewonde
    g.save(); g.fillStyle = C.heal; g.globalAlpha = 0.9;
    for(let i=0;i<4;i++){ const tt = Math.max(0, Math.min(1, t - i*0.08)); g.beginPath(); g.arc(p.x1+dx*tt, p.y1+dy*tt - Math.sin(tt*Math.PI)*10, 2.4, 0, Math.PI*2); g.fill(); }
    g.restore(); return;
  }
  const arc = p.kind==="sup" || p.kind==="myth" ? 0.06 : p.kind==="sling" ? 0.22 : p.kind==="cav" ? 0.16 : 0.12;
  const h = dist*arc, x = p.x1 + dx*t, y = p.y1 + dy*t - Math.sin(t*Math.PI)*h;
  const vx = dx, vy = dy - Math.cos(t*Math.PI)*Math.PI*h, ang = Math.atan2(vy, vx);
  g.save(); g.translate(x, y); g.rotate(ang);
  if(p.kind==="fort" && p.big){                                              // ballista-bout: dik, lang, met ijzeren punt en een gloed
    g.shadowColor = "rgba(255,160,60,.9)"; g.shadowBlur = 8;
    g.strokeStyle = "#5c3a18"; g.lineWidth = 4; g.beginPath(); g.moveTo(-16,0); g.lineTo(10,0); g.stroke();
    g.fillStyle = "#e8e8e8"; g.beginPath(); g.moveTo(17,0); g.lineTo(9,-5); g.lineTo(9,5); g.closePath(); g.fill();
    g.fillStyle = "#c8392a"; g.beginPath(); g.moveTo(-16,0); g.lineTo(-21,-5); g.lineTo(-18,0); g.lineTo(-21,5); g.closePath(); g.fill();
  } else if(p.kind==="rng" || p.kind==="fort"){                              // pijl: schacht, punt en veren
    g.strokeStyle = "#7a4e22"; g.lineWidth = 2; g.beginPath(); g.moveTo(-9,0); g.lineTo(7,0); g.stroke();
    g.fillStyle = "#d9d9d9"; g.beginPath(); g.moveTo(11,0); g.lineTo(6,-3); g.lineTo(6,3); g.closePath(); g.fill();
    g.fillStyle = p.kind==="fort" ? "#c8392a" : "#f2efe6"; g.beginPath(); g.moveTo(-9,0); g.lineTo(-13,-3); g.lineTo(-11,0); g.lineTo(-13,3); g.closePath(); g.fill();
  } else if(p.kind==="sling"){                                               // slingersteen
    g.fillStyle = "#9a9a9a"; g.beginPath(); g.arc(0,0,3.4,0,Math.PI*2); g.fill(); g.fillStyle = "#e6e6e6"; g.beginPath(); g.arc(-1,-1,1.2,0,Math.PI*2); g.fill();
  } else if(p.kind==="cav"){                                                 // werpspeer
    g.strokeStyle = "#8a5a2b"; g.lineWidth = 2; g.beginPath(); g.moveTo(-14,0); g.lineTo(9,0); g.stroke();
    g.fillStyle = "#cfd6dd"; g.beginPath(); g.moveTo(15,0); g.lineTo(8,-2.6); g.lineTo(8,2.6); g.closePath(); g.fill();
  } else {                                                                   // gloeiende bol (hulptroepen goud, monsters paars), met staart
    g.rotate(-ang); const col = p.kind==="myth" ? C.myth : C.sup;
    for(let i=4;i>=1;i--){ g.globalAlpha = 0.12*i; g.fillStyle = col; g.beginPath(); g.arc(-Math.cos(ang)*i*3.2, -Math.sin(ang)*i*3.2, 3.5, 0, Math.PI*2); g.fill(); }
    g.globalAlpha = 1; const gr = g.createRadialGradient(0,0,0,0,0,7); gr.addColorStop(0,"#fff"); gr.addColorStop(0.35,col); gr.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(0,0,7,0,Math.PI*2); g.fill();
  }
  g.restore();
}
