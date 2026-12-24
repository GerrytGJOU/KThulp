/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: TIK OP EEN VIJAND (informatiepaneel, zoals in Kingdom Rush)
   ----------------------------------------------------------------------------
   Tik tijdens het gevecht op een vijand: er komt een paneel onder de kaart met zijn plaatje, naam, soort en volk, zijn
   levenspunten (live), level, snelheid, pantser en wat hij nu doet (vliegt, wordt tegengehouden, staat bij het fort of de
   deur, is vertraagd, baas in fase 1/2), plus de Latijnse zin en de tip van het vijandkaartje (castra-hostes.js).
   Een gouden ring volgt hem op de kaart. Valt hij, dan staat er even "Victus est!" en gaat het paneel dicht.
   Tikken op de sluisdeur, een eigen soldaat of een lege plek werkt zoals altijd. Alleen weergave: de simulatie verandert niet.
   Laadt NA castra-tdsnd.js.
   ============================================================================ */
const CASTRA_FOE = { r:30, flyLift:17 };     // tikafstand in pixels (kaart), vliegers zweven hoger
function castraFoeCss(){
  if(document.getElementById("castraFoeCss")) return;
  const st = document.createElement("style"); st.id = "castraFoeCss"; st.textContent = `
#cbFoe{margin:8px 0 0;padding:10px;border:2px solid #a3261c;border-radius:12px;background:linear-gradient(#2e1a14,#1d110d);color:#f3e6bd;display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}
#cbFoe .pic{flex:0 0 72px;height:72px;position:relative;border-radius:10px;background:radial-gradient(circle,rgba(255,255,255,.25),rgba(0,0,0,.2));overflow:hidden}
#cbFoe .bd{flex:1;min-width:200px}
#cbFoe .nm{font-size:19px;font-weight:bold;color:#ffcf6a}#cbFoe .sub{font-size:13px;opacity:.85}
#cbFoe .hpb{position:relative;height:14px;margin:6px 0 4px;border-radius:7px;background:#2a1010;overflow:hidden;box-shadow:inset 0 0 0 1px #6b1a12}
#cbFoe .hpb i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(#e0533f,#9c2216);transition:width .15s}
#cbFoe .hpb span{position:absolute;left:0;right:0;top:0;text-align:center;font-size:11px;line-height:14px;color:#fff;text-shadow:0 0 2px #000}
#cbFoe .st{font-size:13px;margin:2px 0}#cbFoe .chips span{display:inline-block;margin:2px 4px 2px 0;padding:1px 7px;border-radius:8px;border:1px solid #8a6d2f;background:rgba(212,175,55,.12);font-size:12px}
#cbFoe .la{font-size:16px;margin-top:6px}#cbFoe .tip{font-size:13px;opacity:.9;margin-top:4px}
#cbFoe.dead{opacity:.75}#cbFoe .vic{font-size:20px;color:#7fe08a;font-weight:bold}
#cbFoeRing{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #ffcf6a;box-shadow:0 0 10px rgba(255,207,106,.9);pointer-events:none;z-index:5;animation:cbFoeRing 1s ease-in-out infinite}
@keyframes cbFoeRing{0%,100%{transform:scale(1)}50%{transform:scale(1.15)}}`;
  document.head.appendChild(st);
}
// Welke vijand ligt onder een tik (kaartpixels)? De dichtstbijzijnde binnen CASTRA_FOE.r, of null.
function castraFoeAt(sim, px, py){
  let best = null, bd = CASTRA_FOE.r*CASTRA_FOE.r;
  sim.enemies.forEach(e=>{ if(e.hp<=0) return; const ex = e.x*48/1000, ey = e.y*48/1000 - (e.fly ? CASTRA_FOE.flyLift : 0), d = (ex-px)**2 + (ey-py)**2; if(d <= bd){ bd = d; best = e; } });
  return best;
}
function castraFoeSelect(id){
  const B = CASTRA_B; if(!B) return;
  B.foeSel = id; B.foeDead = false; B.foeSig = null;
  if(id!=null && B.upSel!=null && typeof castraUpSelect==="function") castraUpSelect(null);   // het verbeterpaneel van een soldaat gaat dicht
  castraFoeRender(true);
}
const _castraBMapTapFoe0 = castraBMapTap;
castraBMapTap = function(e){
  const B = CASTRA_B;
  if(B && B.sim && !B.sim.over && !B.paused && !B.legio){
    const r = el("cbMap").getBoundingClientRect(), s = B.scale||1, px = (e.clientX-r.left)/s, py = (e.clientY-r.top)/s, cx = Math.floor(px/48), cy = Math.floor(py/48);
    const onGate = B.sim.clau && B.sim.clau.at[0]===cx && B.sim.clau.at[1]===cy, onTower = B.sim.towers.some(t=>t.x===cx && t.y===cy);
    const foe = (!onGate && !onTower) ? castraFoeAt(B.sim, px, py) : null;
    if(foe){ castraFoeSelect(B.foeSel===foe.id ? null : foe.id); return; }
    if(B.foeSel!=null) castraFoeSelect(null);
  }
  return _castraBMapTapFoe0.apply(this, arguments);
};
function castraFoeSpeed(e){ return (Math.round(e.speed*20/100)/10).toString().replace(".",","); }   // tegels per seconde (20 tikken per seconde)
function castraFoeState(B, e){
  const s = B.sim, out = [], R = e.role && typeof CASTRA_P_ROLES!=="undefined" ? CASTRA_P_ROLES[e.role] : null;
  if(R) out.push(R.icon+" "+R.la+" ("+R.nl.toLowerCase()+")");
  if(e.boss){ const D = typeof castraPBossOf==="function" ? castraPBossOf(s.mission) : null; out.push("👑 baas"+(D ? ": "+D.la : "")+(e.furor ? " · woest" : e.boss.ph ? " · riep hulp" : "")); }
  if(e.called) out.push("📯 door de baas geroepen");
  if(e.fly) out.push("🪽 vliegt: alleen afstand, hulptroepen, mythisch en het fort raken hem");
  if(e.atFort) out.push("🏰 hakt op het fort in");
  else if(e.atGate) out.push("🚪 staat voor de sluisdeur");
  else if(e.blockedBy!=null) out.push("🛡️ wordt tegengehouden");
  if(e.slowUntil > s.tick) out.push("🐢 vertraagd ("+(e.slowPct||0)+"%)");
  const arm = Math.max(e.red||0, 0) + (e.prot||0); if(arm) out.push("🛡️ pantser "+arm+"%");
  return out;
}
function castraFoeRender(force){
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || !B.sim) return;
  let p = document.getElementById("cbFoe"), ring = document.getElementById("cbFoeRing");
  const e = B.foeSel!=null ? B.sim.enemies.find(x=>x.id===B.foeSel) : null;
  if(B.foeSel==null || (!e && !B.foeDead) || B.sim.over){ if(p) p.remove(); if(ring) ring.remove(); if(B.foeSel!=null && !B.foeDead) B.foeSel = null; return; }
  castraFoeCss();
  // ring op de kaart
  const units = el("cbUnits");
  if(e && units){ if(!ring){ ring = document.createElement("div"); ring.id = "cbFoeRing"; units.parentNode.appendChild(ring); }
    ring.style.left = (e.x*48/1000)+"px"; ring.style.top = (e.y*48/1000 - (e.fly ? CASTRA_FOE.flyLift : 0) + 8)+"px"; }
  else if(ring) ring.remove();
  if(!p){ p = document.createElement("div"); p.id = "cbFoe"; const cmd = el("cbCmd"); if(cmd) cmd.insertAdjacentElement("beforebegin", p); else return; }
  if(!e){   // gevallen: even tonen, dan dicht
    if(!p.classList.contains("dead")){ p.classList.add("dead"); const bd = p.querySelector(".bd"); if(bd) bd.insertAdjacentHTML("afterbegin", `<div class="vic">🏆 Victus est! <small style="font-size:13px;opacity:.85">(verslagen)</small></div>`);
      const id = B.foeSel; setTimeout(()=>{ if(CASTRA_B===B && B.foeSel===id){ B.foeSel = null; B.foeDead = false; castraFoeRender(true); } }, 1600); }
    return;
  }
  const I = typeof castraHostisInfo==="function" ? castraHostisInfo(e.line) : { f:{ nm:e.line, tier:1 }, t:{ sg:e.type, nl_sg:e.type }, lore:{ la:"", nl:"" }, tip:"", folk:"" };
  const pct = Math.max(0, Math.round(100*e.hp/e.maxHp)), state = castraFoeState(B, e);
  const sig = [e.id, pct, state.join("|"), e.speed].join("#");
  if(!force && sig===B.foeSig) return; B.foeSig = sig;
  if(p.dataset.id !== String(e.id)){   // nieuw paneel: alles tekenen
    p.dataset.id = String(e.id); p.classList.remove("dead");
    const pic = (typeof castraTdFrameHTML==="function" && typeof castraPLook==="function") ? castraTdFrameHTML(e.line, "idle", 72, castraAvatarHTML(castraPLook(e.line), "down", 1, 72)) : "";
    p.innerHTML = `<div class="pic">${pic}</div>
      <div class="bd"><div class="nm">${esc(I.f.nm)}${e.boss ? " 👑" : ""}</div>
        <div class="sub">${esc(I.t.sg)} · ${esc(I.t.nl_sg)}${I.folk ? " · "+esc(I.folk) : ""} · level ${e.lvl}</div>
        <div class="hpb"><i></i><span></span></div>
        <div class="st"></div><div class="chips"></div>
        ${I.lore.la ? `<div class="la">${castraLaHTML(I.lore.la, I.lore.nl, "hostis_"+e.line)}</div>` : ""}
        ${I.tip ? `<div class="tip">${esc(I.tip)}</div>` : ""}</div>
      <button class="btn" style="min-height:44px" onclick="castraFoeSelect(null)">✕</button>`;
  }
  p.querySelector(".hpb i").style.width = pct+"%";
  p.querySelector(".hpb span").textContent = Math.max(0, Math.ceil(e.hp))+" / "+e.maxHp+" levenspunten";
  p.querySelector(".st").textContent = "🏃 "+castraFoeSpeed(e)+" tegels per seconde · ⚔️ aanval "+(e.st.impetus||0)+" · 🛡️ verdediging "+(e.st.tutela||0);
  p.querySelector(".chips").innerHTML = state.map(x=>`<span>${esc(x)}</span>`).join("");
}
// gevallen vijand herkennen
const _castraPStepFoe0 = castraPStep;
castraPStep = function(sim){
  _castraPStepFoe0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim || B.foeSel==null) return;
  if(sim.events.some(ev=>ev.k==="kill" && ev.e===B.foeSel)) B.foeDead = true;
};
const _castraBDrawUnitsFoe0 = castraBDrawUnits;
castraBDrawUnits = function(){ _castraBDrawUnitsFoe0.apply(this, arguments); castraFoeRender(false); };
const _castraBStartFoe0 = castraBStart;
castraBStart = function(){ _castraBStartFoe0.apply(this, arguments); if(CASTRA_B){ CASTRA_B.foeSel = null; CASTRA_B.foeDead = false; } };
