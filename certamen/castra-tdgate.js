/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: EEN SLUISDEUR DIE JE ZELF SLUIT (weergave en bediening)
   ----------------------------------------------------------------------------
   Op sommige kaarten (M.claustra in castra-roles.js: i, j en k) staat een zware sluisdeur (cataracta) op een van de wegen.
   Tik op de deur of op de knop "Claude portam!" / "Aperi portam!". Dicht: vijanden op die weg blijven ervoor staan en hakken
   erop in; nieuwe vijanden van dezelfde poort nemen, als die er is, de andere weg. Breekt hij, dan staat hij open tot het eind
   van de golf; na elke golf is hij weer heel. Simulatie: castra-proelium.js (CASTRA_P_CLAU, castraPClauToggle, castraPClauMove).
   Alleen in solo-missies (sim.viaOn). Laadt NA castra-tdearly.js.
   ============================================================================ */
const _castraBStartGate0 = castraBStart;
castraBStart = function(){
  _castraBStartGate0.apply(this, arguments);
  const B = CASTRA_B; if(!B || !B.sim || !B.sim.viaOn) return;
  B.sim.clau = castraPClauMake(B.sim);
  if(B.sim.clau) castraGateDraw(true);
};
function castraGateCss(){
  if(document.getElementById("castraGateCss")) return;
  const st = document.createElement("style"); st.id = "castraGateCss"; st.textContent = `
#cbClau{position:absolute;left:0;top:0;width:100%;height:100%;z-index:4;pointer-events:none}
#cbClau .gd{position:absolute;width:48px;height:48px}
#cbClau .gd .fr{position:absolute;left:3px;right:3px;top:2px;bottom:2px;border:3px solid #6b4a22;border-top-width:6px;border-radius:6px 6px 2px 2px;background:rgba(40,28,14,.35);box-shadow:0 2px 5px rgba(0,0,0,.6)}
#cbClau .gd .bars{position:absolute;left:3px;right:3px;top:0;border-radius:2px;background:repeating-linear-gradient(90deg,#4a3418 0 4px,#8a6a3a 4px 6px,transparent 6px 10px),repeating-linear-gradient(0deg,transparent 0 9px,#5a4020 9px 12px);transition:height .35s ease-out}
#cbClau .gd.shut .bars{height:calc(100% - 3px)}
#cbClau .gd.open .bars{height:22%}
#cbClau .gd.open .fr{border-color:#8a6d2f}
#cbClau .gd.shut .fr{border-color:#d4af37;box-shadow:0 0 10px rgba(212,175,55,.75)}
#cbClau .gd.broken .bars{height:30%;transform:rotate(-12deg);opacity:.6}
#cbClau .gd .ic{position:absolute;right:-6px;top:-10px;font-size:15px;filter:drop-shadow(0 1px 2px #000)}
#cbClau .gd .hpb{position:absolute;left:4px;right:4px;top:-8px;height:5px;background:#2a1010;border-radius:3px;overflow:hidden}
#cbClau .gd .hpb i{display:block;height:100%;background:#d4af37}
#cbClau .gd.hit .fr{animation:cbGateHit .25s}
@keyframes cbGateHit{0%,100%{translate:0 0}50%{translate:2px 0}}
#cbGateBtn{display:inline-flex;align-items:center;gap:6px;min-height:44px;margin:0 6px 6px 0;padding:4px 12px;border-radius:10px;border:2px solid #8a6d2f;background:linear-gradient(#3b2d1a,#251c10);color:#f3e6bd;font-family:Palatino,serif;font-size:15px;cursor:pointer}
#cbGateBtn.shut{border-color:#f4d27a;box-shadow:0 0 8px rgba(244,210,122,.5)}
#cbGateBtn b{color:#ffd76a}#cbGateBtn small{display:block;font-size:11px;opacity:.85;line-height:1.1}
#cbGateBtn:disabled{opacity:.5;cursor:default}`;
  document.head.appendChild(st);
}
function castraGateToggle(){
  const B = CASTRA_B, c = B && B.sim && B.sim.clau; if(!c || B.paused || B.finished) return;
  if(c.broken){ toast("💥", "De deur is kapot. Na deze golf is hij weer heel."); return; }
  if(castraPClauToggle(B.sim)) castraGateDraw(true);
}
// De deur op de kaart en de knop in het bedieningsblok (dat soms helemaal opnieuw getekend wordt, dus elke tik nakijken).
function castraGateDraw(force){
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null, s = B && B.sim, c = s && s.clau; if(!c) return;
  const map = document.getElementById("cbMap"); if(!map) return; castraGateCss();
  const st = c.broken ? "broken" : c.closed ? "shut" : "open", wait = c.cdUntil > s.tick, pend = !!s.clauQ;
  const sig = st+"|"+Math.ceil(c.hp/8)+"|"+(wait?1:0)+"|"+(pend?1:0)+"|"+(s.over?1:0)+"|"+(B.paused?1:0);
  let box = document.getElementById("cbClau");
  if(!box){ box = document.createElement("div"); box.id = "cbClau"; map.appendChild(box); }
  if(box._sig!==sig || force){ box._sig = sig;
    const hp = (c.closed || c.hp < c.max) && !c.broken ? `<div class="hpb"><i style="width:${Math.round(100*c.hp/c.max)}%"></i></div>` : "";
    box.innerHTML = `<div class="gd ${st}" style="left:${c.at[0]*48}px;top:${c.at[1]*48}px" title="Sluisdeur: tik om hem dicht of open te doen"><div class="fr"></div><div class="bars"></div>${hp}<span class="ic">${c.broken?"💥":c.closed?"🔒":"🔓"}</span></div>`; }
  const ctl = el("cbCtl"); if(!ctl || B.legio) return;
  let b = document.getElementById("cbGateBtn");
  if(s.over){ if(b) b.remove(); return; }
  if(!b){ b = document.createElement("button"); b.id = "cbGateBtn"; b.onclick = castraGateToggle; ctl.insertAdjacentElement("afterbegin", b); b._sig = null; }
  if(b._sig===sig && !force) return; b._sig = sig;
  b.className = c.closed ? "shut" : ""; b.disabled = c.broken || wait || pend || !!B.paused;
  const la = c.closed ? ["Aperi portam!", "Doe de deur open!"] : ["Claude portam!", "Sluit de deur!"];
  b.innerHTML = `🚪 <span><b>${castraLaHTML(la[0], la[1], c.closed ? "clau_aperi" : "clau_claude")}</b><small>${c.broken ? "Kapot: na deze golf weer heel" : c.closed ? "Dicht · "+c.hp+"/"+c.max : "Open"}</small></span>`;
}
// tik op de deur zelf
const _castraBMapTapGate0 = castraBMapTap;
castraBMapTap = function(e){
  const B = CASTRA_B, c = B && B.sim && B.sim.clau;
  if(c && !B.sim.over && !B.paused){
    const r = el("cbMap").getBoundingClientRect(), sc = B.scale||1;
    const x = Math.floor((e.clientX-r.left)/sc/48), y = Math.floor((e.clientY-r.top)/sc/48);
    if(x===c.at[0] && y===c.at[1]){ castraGateToggle(); return; }
  }
  return _castraBMapTapGate0.apply(this, arguments);
};
function castraGateBanner(icon, la, nl){
  const wrap = el("cbWrap"), map = document.getElementById("cbMap"); if(!wrap || typeof castraViaCss!=="function") return; castraViaCss();
  const d = document.createElement("div"); d.className = "cbViaEvt";
  d.innerHTML = `<div class="ic">${icon}</div><div class="la">${esc(la)}</div><div class="nl">${esc(nl)}</div>`;
  wrap.appendChild(d); if(map){ map.classList.remove("cbShake"); void map.offsetWidth; map.classList.add("cbShake"); }
  setTimeout(()=>{ d.remove(); if(map) map.classList.remove("cbShake"); }, 3600);
}
const _castraPStepGate0 = castraPStep;
castraPStep = function(sim){
  _castraPStepGate0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim || !sim.clau) return;
  const c = sim.clau, gx = c.at[0]*48+24, gy = c.at[1]*48;
  sim.events.forEach(ev=>{
    if(ev.k==="clauHit"){ if(B.floats) B.floats.push({ x:gx, y:gy-6, t0:performance.now(), txt:"−"+ev.dmg, col:"#e9c27a" });
      const g = document.querySelector("#cbClau .gd"); if(g){ g.classList.remove("hit"); void g.offsetWidth; g.classList.add("hit"); } }
    else if(ev.k==="clauBreak") castraGateBanner("💥", "Cataracta fracta est!", "De deur is kapot! Hij staat open tot het eind van de golf.");
    else if(ev.k==="clauFix" && ev.broken) toast("🚪", "De sluisdeur is weer heel.");
    else if(ev.k==="clau" && B.floats) B.floats.push({ x:gx, y:gy-14, t0:performance.now(), txt:ev.closed?"🔒":"🔓", col:"#fff" });
  });
};
const _castraBDrawUnitsGate0 = castraBDrawUnits;
castraBDrawUnits = function(){ _castraBDrawUnitsGate0.apply(this, arguments); castraGateDraw(false); };
const _castraBBuildMapGate0 = castraBBuildMap;
castraBBuildMap = function(){ _castraBBuildMapGate0.apply(this, arguments); const b = document.getElementById("cbClau"); if(b) b.remove(); castraGateDraw(true); };
// gevechtsrapport
if(typeof castraBReportHTML==="function"){
  const _castraBReportHTMLGate0 = castraBReportHTML;
  castraBReportHTML = function(B){
    const out = _castraBReportHTMLGate0.apply(this, arguments);
    const st = B && B.sim && B.sim.clau && B.sim.stat; if(!st || !(st.clauN) || typeof out!=="string") return out;
    const parts = [Math.round((st.clauT||0)/20)+" vijand-seconden tegengehouden"];
    if(st.clauRe) parts.push(st.clauRe+" vijanden omgeleid"); if(st.clauBreak) parts.push(st.clauBreak+"× kapotgeslagen");
    return out.replace("📊 Gevechtsrapport</h3>", `📊 Gevechtsrapport</h3><div class="note" style="text-align:center">🚪 Sluisdeur: ${parts.join(" · ")}</div>`);
  };
}
Object.assign(CASTRA_GLOSS, { "claude":"sluit!", "aperi":"open!", "cataracta":"sluisdeur, valpoort", "fracta":"gebroken", "est":"is", "tu":"jij", "claudere":"sluiten", "aperire":"openen", "potes":"je kunt", "et":"en" });
