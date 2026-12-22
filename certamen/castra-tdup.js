/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: SOLDATEN VERBETEREN TIJDENS HET GEVECHT (weergave en bediening)
   ----------------------------------------------------------------------------
   Zoals de torenupgrades in Raid Rush: je verdient goud (aurum) met elke verslagen vijand (+3, rol of mythisch +2) en elke golf
   (+15), en begint met 20. Tik op een geplaatste soldaat: er verschijnt zijn bereik en een paneel met "Verbeteren" (niveau I-III:
   +25% schade, +10% bereik, 12% sneller per niveau; 20/40/70 goud) en, tussen de golven, "Terugnemen" (je krijgt de helft van
   het goud terug). Bij niveau III kies je een specialisatie (CASTRA_P_SPEC, twee per soort). Het niveau geldt alleen voor deze missie. Simulatie: castra-proelium.js (CASTRA_P_UP, castraPUpgrade).
   Alleen in solo-missies en de wekelijkse uitdaging. Laadt NA castra-dona.js.
   ============================================================================ */
function castraUpOn(B){ return !!(B && !B.legio && !B.endless && B.sim && B.sim.fortOn); }

const _castraBStartUp0 = castraBStart;
castraBStart = function(){
  _castraBStartUp0.apply(this, arguments);
  const B = CASTRA_B; if(!castraUpOn(B)) return;
  B.sim.upOn = true; B.sim.aurum = CASTRA_P_UP.start; B.upSel = null;
  castraBRenderHud();
};

/* ---------- tikken: een eigen soldaat opent het paneel ---------- */
const _castraBMapTapUp0 = castraBMapTap;
castraBMapTap = function(e){
  const B = CASTRA_B;
  if(castraUpOn(B) && !B.sel && !B.trapPlace && !B.sim.over && !B.paused){
    const r = el("cbMap").getBoundingClientRect(), s = B.scale||1;
    const x = Math.floor((e.clientX-r.left)/s/48), y = Math.floor((e.clientY-r.top)/s/48);
    const tw = B.sim.towers.find(t=>t.x===x && t.y===y);
    if(tw){ castraUpSelect(B.upSel===tw.id ? null : tw.id); return; }
    if(B.upSel!=null){ castraUpSelect(null); return; }       // tik ernaast: paneel dicht (de volgende tik laat de held lopen)
  }
  return _castraBMapTapUp0.apply(this, arguments);
};
function castraUpSelect(id){ const B = CASTRA_B; if(!B) return; B.upSel = id; castraUpRender(true); }
function castraUpBuy(spec){
  const B = CASTRA_B, t = B && B.sim.towers.find(x=>x.id===B.upSel); if(!t) return;
  const c = castraPUpCost(t);
  if(c==null) return;
  if(B.sim.aurum < c){ toast("🪙", "Nog te weinig goud: je hebt "+B.sim.aurum+" en dit kost "+c+"."); return; }
  if(castraPUpgrade(B.sim, t.id, spec)){ B.upPend = t.id; castraUpRender(true); }
}
function castraUpTake(){
  const B = CASTRA_B, t = B && B.sim.towers.find(x=>x.id===B.upSel); if(!t || B.sim.waveActive) return;
  B.upSel = null; castraBRemoveTower(t); castraUpRender(true);
}
const _castraBRemoveTowerUp0 = castraBRemoveTower;
castraBRemoveTower = function(tw){
  const B = CASTRA_B;
  if(castraUpOn(B) && tw && tw.upSpent){ const back = Math.floor(tw.upSpent*CASTRA_P_UP.refund/100); B.sim.aurum += back; toast("🪙", "+"+back+" goud terug (de helft van de verbeteringen)."); }
  return _castraBRemoveTowerUp0.apply(this, arguments);
};

/* ---------- paneel, bereikcirkel en sterren ---------- */
function castraUpCss(){
  if(document.getElementById("castraUpCss")) return;
  const st = document.createElement("style"); st.id = "castraUpCss"; st.textContent = `
#cbUpPanel{margin:8px 0 0;padding:10px;border:2px solid #d4af37;border-radius:12px;background:linear-gradient(#2e2416,#1d160d);color:#f3e6bd;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
#cbUpPanel .nm{font-size:17px;font-weight:bold;color:#f4d27a}
#cbUpPanel .lv{font-size:20px;letter-spacing:2px;color:#f4d27a;text-shadow:0 0 6px rgba(244,210,122,.6)}
#cbUpPanel .lv i{opacity:.25;font-style:normal}
#cbUpPanel .ef{font-size:13px;opacity:.95}
#cbUpPanel .tg{display:flex;gap:4px;align-items:center;flex-wrap:wrap;margin-top:6px;font-size:13px}
#cbUpPanel .tg button{min-height:40px;padding:3px 8px;border-radius:8px;border:2px solid #6b5630;background:#2a2016;color:#f3e6bd;display:flex;flex-direction:column;line-height:1.05;cursor:pointer;font-family:Palatino,serif}
#cbUpPanel .tg button small{font-size:11px;opacity:.8}
#cbUpPanel .sp{display:flex;gap:8px;flex-wrap:wrap;flex-basis:100%}
#cbUpPanel .sp button{flex:1;min-width:200px;min-height:64px;padding:6px 10px;border-radius:10px;border:2px solid #8a6d2f;background:linear-gradient(#3b2d1a,#251c10);color:#f3e6bd;text-align:left;cursor:pointer;font-family:Palatino,serif;line-height:1.2}
#cbUpPanel .sp button.can{border-color:#f4d27a;box-shadow:0 0 8px rgba(244,210,122,.45)}
#cbUpPanel .sp button b{font-size:15px;color:#f4d27a}#cbUpPanel .sp button small{display:block;font-size:12px;opacity:.9}
#cbUpPanel .spn{font-size:14px;color:#f4d27a;margin-top:2px}
.cbtw .ups .si{font-size:13px;margin-left:2px;letter-spacing:0}
#cbUpPanel .tg button.on{border-color:#f4d27a;background:linear-gradient(#5a4426,#3a2c1c);box-shadow:0 0 8px rgba(244,210,122,.5)}
#cbRange{position:absolute;border-radius:50%;pointer-events:none;z-index:2;border:2px dashed rgba(255,215,106,.9);background:radial-gradient(circle,rgba(255,215,106,.05),rgba(255,215,106,.16));box-shadow:0 0 12px rgba(255,215,106,.35)}
.cbtw .ups{position:absolute;left:50%;top:-4px;transform:translateX(-50%);font-size:12px;line-height:1;letter-spacing:-1px;color:#ffd76a;text-shadow:0 0 3px #000,0 0 6px rgba(255,200,60,.8);white-space:nowrap}
.cbtw.up1 .bd{filter:drop-shadow(0 0 3px rgba(255,215,106,.7))}
.cbtw.up2 .bd{filter:drop-shadow(0 0 5px rgba(255,200,60,.9))}
.cbtw.up3 .bd{filter:drop-shadow(0 0 7px rgba(255,170,40,1)) saturate(1.15)}
.cbtw.sel .sh{background:radial-gradient(ellipse at center,rgba(255,215,106,.8),rgba(255,215,106,0) 70%)}
.cbtw .upfx{position:absolute;left:50%;bottom:6px;width:60px;height:60px;margin-left:-30px;border-radius:50%;border:3px solid #ffd76a;animation:cbUpFx .7s ease-out forwards;pointer-events:none}
@keyframes cbUpFx{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}`;
  document.head.appendChild(st);
}
function castraUpRender(force){
  const B = CASTRA_B; if(!B) return;
  let p = document.getElementById("cbUpPanel"), rg = document.getElementById("cbRange");
  const t = B.upSel!=null ? B.sim.towers.find(x=>x.id===B.upSel) : null;
  if(!t || !castraUpOn(B) || B.sim.over){ if(p) p.remove(); if(rg) rg.remove(); if(B.upSel!=null && !t) B.upSel = null; castraUpMarks(); return; }
  castraUpCss();
  // bereik
  const units = el("cbUnits");
  if(units){ if(!rg){ rg = document.createElement("div"); rg.id = "cbRange"; units.parentNode.insertBefore(rg, units); }
    const R = t.range*48/1000, cx = t.cx*48/1000, cy = t.cy*48/1000;
    rg.style.cssText = `left:${cx-R}px;top:${cy-R}px;width:${2*R}px;height:${2*R}px`; }
  const c = castraPUpCost(t), L = t.up||0, U = CASTRA_P_UP, pend = B.sim.upQ.some(q=>q.t===t.id);
  const tg = castraUpTgtOf(B, t);
  const sig = [t.id, L, c, B.sim.aurum >= (c||0), B.sim.waveActive, pend, tg].join("|");
  if(!force && sig===B.upSig) return; B.upSig = sig;
  if(!p){ p = document.createElement("div"); p.id = "cbUpPanel"; const cmd = el("cbCmd"); if(cmd) cmd.insertAdjacentElement("beforebegin", p); }
  const nm = typeof castraRepName==="function" ? castraRepName(t) : "Soldaat";
  const stars = "★".repeat(L) + `<i>${"★".repeat(U.max-L)}</i>`;
  const last = c!=null && L===U.max-1, S = castraPSpecOf(t), can = c!=null && B.sim.aurum>=c && !pend;
  const next = c!=null ? `Niveau ${["I","II","III"][L]}: +${U.dmg}% schade, +${U.rng}% bereik, ${U.cd}% sneller`+(last ? " — en kies een specialisatie:" : "") : "Maximaal verbeterd";
  const spec = S ? `<div class="spn">${S.ic} <b>${esc(S.la)}</b> (${esc(S.nl)}): ${esc(S.ex)}</div>` : "";
  const choose = last ? `<div class="sp">${castraPSpecs(t).map(o=>`<button class="${can?"can":""}" ${pend?"disabled":""} onclick="castraUpBuy('${o.id}')"><b>${o.ic} ${esc(o.la)}</b> · ${esc(o.nl)} · 🪙 ${c}<small>${esc(o.ex)}</small></button>`).join("")}</div>` : "";
  p.innerHTML = `<div style="flex:1;min-width:180px"><div class="nm">${esc(nm)} <span class="lv">${stars}</span></div>
      <div class="ef">Nu: +${U.dmg*L}% schade · +${U.rng*L}% bereik · ${U.cd*L}% sneller</div>${spec}<div class="ef" style="opacity:.8">${next}</div>
      <div class="tg"><span>🎯 Doel:</span>${CASTRA_UP_TGT.map(o=>`<button class="${tg===o.id?"on":""}" title="${esc(o.nl)}" onclick="castraUpTarget('${o.id}')"><b>${o.la}</b><small>${o.nl}</small></button>`).join("")}</div></div>
    ${c!=null && !last ? `<button class="btn ${can?"btn-gold":""}" style="min-height:46px" ${pend?"disabled":""} onclick="castraUpBuy()">⬆️ Verbeteren · 🪙 ${c}</button>` : ""}
    ${!B.sim.waveActive ? `<button class="btn" style="min-height:46px" onclick="castraUpTake()">↩️ Terugnemen</button>` : ""}
    <button class="btn" style="min-height:46px" onclick="castraUpSelect(null)">✕</button>${choose}`;
  castraUpMarks();
}
// sterren boven verbeterde soldaten en een gouden gloed per niveau
function castraUpMarks(){
  const B = CASTRA_B; if(!B || !castraUpOn(B)) return; castraUpCss();
  B.sim.towers.forEach(t=>{
    const d = document.getElementById("cbT"+t.id); if(!d) return;
    const L = t.up||0, S = castraPSpecOf(t), want = "up"+L+(S?S.id:"")+(B.upSel===t.id?"s":"");
    if(d._up===want) return; d._up = want;
    d.classList.remove("up1","up2","up3"); if(L) d.classList.add("up"+L); d.classList.toggle("sel", B.upSel===t.id);
    let s = d.querySelector(".ups"); if(L){ if(!s){ s = document.createElement("div"); s.className = "ups"; d.appendChild(s); } s.innerHTML = "★".repeat(L) + (S ? `<span class="si">${S.ic}</span>` : ""); } else if(s) s.remove();
  });
}
// goud in de balk
const _castraBRenderHudUp0 = castraBRenderHud;
castraBRenderHud = function(){
  _castraBRenderHudUp0.apply(this, arguments);
  const B = CASTRA_B, h = el("cbHud"); if(!h || !castraUpOn(B)) return;
  h.insertAdjacentHTML("afterbegin", `<span title="Goud om je soldaten in dit gevecht te verbeteren (tik op een soldaat)">🪙 <b>${B.sim.aurum}</b></span>`);
};
// effect bij verbeteren, en paneel en sterren bijhouden
const _castraPStepUp0 = castraPStep;
castraPStep = function(sim){
  _castraPStepUp0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim || !sim.upOn) return;
  sim.events.forEach(ev=>{ if(ev.k!=="up") return;
    const d = document.getElementById("cbT"+ev.t); if(d){ d._up = null; const f = document.createElement("div"); f.className = "upfx"; d.appendChild(f); setTimeout(()=>f.remove(), 750); }
    const t = sim.towers.find(x=>x.id===ev.t);
    if(t && B.floats) B.floats.push({ x:t.cx*48/1000, y:t.cy*48/1000-40, t0:performance.now(), txt:"▲ "+["I","II","III"][ev.lvl-1]+(ev.spec && t ? " · "+((castraPSpecOf(t)||{}).nl||"") : ""), col:"#ffd76a" });
    if(B.upPend===ev.t) B.upPend = null;
  });
};
const _castraBDrawUnitsUp0 = castraBDrawUnits;
castraBDrawUnits = function(){ _castraBDrawUnitsUp0.apply(this, arguments); castraUpRender(false); };
// gevechtsrapport: hoe vaak verbeterd
if(typeof castraBReportHTML==="function"){
  const _castraBReportHTMLUp0 = castraBReportHTML;
  castraBReportHTML = function(B){
    const out = _castraBReportHTMLUp0.apply(this, arguments);
    const n = B && B.sim && B.sim.stat && B.sim.stat.up; if(!n || typeof out!=="string") return out;
    return out.replace("📊 Gevechtsrapport</h3>", `📊 Gevechtsrapport</h3><div class="note" style="text-align:center">⬆️ ${n}× een soldaat verbeterd</div>`);
  };
}

/* ---------- doelkeuze (castraPSetTarget), onthouden per soldaat in CASTRA.tdTgt ---------- */
const CASTRA_UP_TGT = [ { id:"first", la:"Primus", nl:"eerste" }, { id:"last", la:"Ultimus", nl:"laatste" }, { id:"strong", la:"Fortissimus", nl:"sterkste" }, { id:"near", la:"Proximus", nl:"dichtstbij" } ];
function castraUpTgtOf(B, t){ const q = (B.sim.tgtQ||[]).filter(x=>x.t===t.id).pop(); return q ? q.m : (t.tgt || "first"); }
function castraUpTarget(mode){
  const B = CASTRA_B, t = B && B.sim.towers.find(x=>x.id===B.upSel); if(!t) return;
  if(castraPSetTarget(B.sim, t.id, mode)){ const m = CASTRA.tdTgt || (CASTRA.tdTgt = {}); if(mode==="first") delete m[t.sid]; else m[t.sid] = mode; castraSave(); castraUpRender(true); }
}
const _castraBDrawTowerTgt0 = castraBDrawTower;
castraBDrawTower = function(t){
  const r = _castraBDrawTowerTgt0.apply(this, arguments);
  const B = CASTRA_B, m = CASTRA.tdTgt && CASTRA.tdTgt[t.sid];
  if(B && castraUpOn(B) && m && !t._tgtInit){ t._tgtInit = true; castraPSetTarget(B.sim, t.id, m); }
  return r;
};
Object.assign(CASTRA_GLOSS, { "scutorum":"van de schilden", "ferox":"woest", "certus":"zeker, trefzeker", "imber":"regenbui", "sagittarum":"van pijlen", "impetus":"aanval, stormloop", "turma":"ruiterafdeling", "signifer":"vaandeldrager", "castrensis":"van het legerkamp", "fulmen":"bliksem", "terror":"schrik", "oculus":"oog", "acer":"scherp", "vires":"krachten", "primus":"eerste", "ultimus":"laatste", "fortissimus":"sterkste", "proximus":"dichtstbijzijnde" });
