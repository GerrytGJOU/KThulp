/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: VOETVOLK BLOKKEERT (weergave)
   ----------------------------------------------------------------------------
   Simulatie: castra-proelium.js (CASTRA_P_BLOCK, castraPBlockStep). Hier: aanzetten in solo-missies, en in beeld
   - een vijand die wordt tegengehouden, staat stil en hakt (zelfde animatie als bij het fort), met ⚔️ erboven;
   - de infanterist krijgt een blauwe uithoudingsbalk zodra hij klappen krijgt, schudt bij een klap en toont de schade;
   - is zijn uithoudingsvermogen op, dan ligt hij 5 s neer (grijs, scheef, 💫 met aftellen) en loopt de vijand door.
   Laadt NA castra-tdlatin.js.
   ============================================================================ */
const _castraBStartBlk0 = castraBStart;
castraBStart = function(){
  _castraBStartBlk0.apply(this, arguments);
  const B = CASTRA_B; if(B && !B.legio && !B.endless && B.sim && B.sim.fortOn) B.sim.blockOn = true;
};
function castraBlkCss(){
  if(document.getElementById("castraBlkCss")) return;
  const st = document.createElement("style"); st.id = "castraBlkCss"; st.textContent = `
.cbtw .stb{position:absolute;left:50%;bottom:-2px;width:40px;height:5px;margin-left:-20px;background:#0f1a2a;border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.6)}
.cbtw .stb i{display:block;height:100%;border-radius:3px;background:linear-gradient(#8fd0ff,#3d86c9);transition:width .15s}
.cbtw.down .bd{filter:grayscale(1) brightness(.75)!important;transform:rotate(-70deg) translate(6px,10px);transition:transform .25s}
.cbtw .dz{position:absolute;left:50%;top:6px;transform:translateX(-50%);font-size:16px;text-shadow:0 0 3px #000;color:#fff;white-space:nowrap}
.cbtw.blow .bd{animation:cbBlow .22s ease-out}
@keyframes cbBlow{0%{transform:translateX(0)}35%{transform:translateX(-3px)}70%{transform:translateX(2px)}100%{transform:none}}
.cben .clash{position:absolute;left:50%;top:-16px;transform:translateX(-50%);font-size:13px;text-shadow:0 0 3px #000}`;
  document.head.appendChild(st);
}
const _castraBDrawUnitsBlk0 = castraBDrawUnits;
castraBDrawUnits = function(){
  _castraBDrawUnitsBlk0.apply(this, arguments);
  const B = CASTRA_B; if(!B || !B.sim.blockOn) return; castraBlkCss();
  const s = B.sim;
  s.enemies.forEach(e=>{ const u = B.units[e.id]; if(!u) return; const blk = e.blockedBy!=null;
    if(blk) u.d.classList.add("atk");
    let c = u.d.querySelector(".clash"); if(blk && !c){ c = document.createElement("div"); c.className = "clash"; c.textContent = "⚔️"; u.d.appendChild(c); } else if(!blk && c) c.remove(); });
  s.towers.forEach(t=>{ if(t.type!=="inf" || t.stamina==null) return; const d = document.getElementById("cbT"+t.id); if(!d) return;
    const hurt = t.stamina < t.staminaMax || t.downUntil;
    let b = d.querySelector(".stb"); if(hurt && !b){ b = document.createElement("div"); b.className = "stb"; b.innerHTML = "<i></i>"; d.appendChild(b); } else if(!hurt && b){ b.remove(); b = null; }
    if(b) b.firstChild.style.width = Math.round(100*t.stamina/Math.max(1,t.staminaMax))+"%";
    d.classList.toggle("down", !!t.downUntil);
    let z = d.querySelector(".dz"); if(t.downUntil){ if(!z){ z = document.createElement("div"); z.className = "dz"; d.appendChild(z); } z.textContent = "💫 "+Math.max(1, Math.ceil((t.downUntil - s.tick)/20)); } else if(z) z.remove(); });
};
const _castraPStepBlk0 = castraPStep;
castraPStep = function(sim){
  _castraPStepBlk0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim || !sim.blockOn) return;
  sim.events.forEach(ev=>{
    if(ev.k==="blowHit"){ const d = document.getElementById("cbT"+ev.t); if(d){ d.classList.remove("blow"); void d.offsetWidth; d.classList.add("blow"); }
      const t = sim.towers.find(x=>x.id===ev.t); if(t && B.floats) B.floats.push({ x:t.cx*48/1000+8, y:t.cy*48/1000-36, t0:performance.now(), txt:"−"+ev.dmg, col:"#9fd4ff" }); }
    else if(ev.k==="down"){ const t = sim.towers.find(x=>x.id===ev.t); if(t && B.floats) B.floats.push({ x:t.cx*48/1000, y:t.cy*48/1000-44, t0:performance.now(), txt:"💫", col:"#fff" }); }
  });
};
// Gevechtsrapport: hoe vaak tegengehouden
if(typeof castraBReportHTML==="function"){
  const _castraBReportHTMLBlk0 = castraBReportHTML;
  castraBReportHTML = function(B){
    const out = _castraBReportHTMLBlk0.apply(this, arguments), st = B && B.sim && B.sim.stat;
    if(!st || !st.block || typeof out!=="string") return out;
    return out.replace("📊 Gevechtsrapport</h3>", `📊 Gevechtsrapport</h3><div class="note" style="text-align:center">🛡️ ${st.block}× een vijand tegengehouden${st.downs ? " · "+st.downs+"× een soldaat neergeslagen" : ""}</div>`);
  };
}
