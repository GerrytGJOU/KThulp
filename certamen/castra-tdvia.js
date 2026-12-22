/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: POORTEN EN SPLITSINGEN (weergave)
   ----------------------------------------------------------------------------
   Simulatie: castra-proelium.js (castraPViaInfo, castraPGateSched, castraPLaneFor); kaarten i/j/k en uitleg
   (CASTRA_P_VIAINFO) in castra-roles.js. Hier:
   - aanzetten in solo-missies (niet in Colosseum en Legio, daar blijven de vijanden om en om over de banen lopen);
   - bij elke poort een bordje met een Romeins cijfer; open voor de (volgende) golf = rode, wapperende vlag;
   - bij een splitsing 🐎 op de brede omweg en ⚔️ op de korte weg;
   - onder de kaart in eenvoudig Latijn door welke poort de volgende golf komt.
   Laadt NA castra-tdstars.js.
   ============================================================================ */
const CASTRA_VIA_ROM = ["I","II","III","IV"];
const _castraBStartVia0 = castraBStart;
castraBStart = function(){
  _castraBStartVia0.apply(this, arguments);
  const B = CASTRA_B; if(!B || B.legio || B.endless || !B.sim || !B.sim.fortOn) return;
  B.sim.viaOn = true;
  // uitleg bij de eerste missie met poorten of een splitsing (het introvenster is al geopend vóór viaOn aan stond)
  const ids = (typeof castraViaIntroIds==="function" ? castraViaIntroIds(B) : []).filter(id=>!castraTDSeen()["v:"+id]);
  if(ids.length){ (B.introQ = B.introQ || []); ids.forEach(id=>B.introQ.push({ k:"via", id })); B.paused = true;
    if(!document.getElementById("cbIntro")) castraBIntroNext(); }
  castraViaDraw();
};
function castraViaCss(){
  if(document.getElementById("castraViaCss")) return;
  const st = document.createElement("style"); st.id = "castraViaCss"; st.textContent = `
#cbVia .vg{position:absolute;width:48px;height:48px;display:flex;align-items:center;justify-content:center;flex-direction:column;font-family:Palatino,serif}
#cbVia .vg b{font-size:13px;line-height:1;padding:1px 5px;border-radius:6px;background:rgba(30,20,10,.78);color:#e9d9a8;border:1px solid #8a6d2f}
#cbVia .vg .fl{font-size:22px;line-height:1;filter:drop-shadow(0 1px 2px #000)}
#cbVia .vg.open .fl{animation:cbViaWave 1s ease-in-out infinite;transform-origin:20% 90%}
#cbVia .vg.open b{background:#a3261c;color:#fff;border-color:#ffcf6a;box-shadow:0 0 8px rgba(255,90,60,.8)}
#cbVia .vg.shut{opacity:.55}
#cbVia .vf{position:absolute;width:48px;height:48px;display:flex;align-items:center;justify-content:center}
#cbVia .vf span{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:19px;background:rgba(30,20,10,.72);border:2px solid #d4af37;box-shadow:0 1px 4px rgba(0,0,0,.6)}
@keyframes cbViaWave{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(8deg)}}
#cbViaMsg{margin-top:6px;font-size:15px}`;
  document.head.appendChild(st);
}
// Alle tegels langs een baan, in looprichting.
function castraViaCells(P){
  const out = [];
  for(let i=0;i<P.length-1;i++){ const [x0,y0] = P[i], [x1,y1] = P[i+1], dx = Math.sign(x1-x0), dy = Math.sign(y1-y0);
    let x = x0, y = y0; if(i===0) out.push([x,y]); while(x!==x1 || y!==y1){ x += dx; y += dy; out.push([x,y]); } }
  return out;
}
// Waar de omweg zich afsplitst: de eerste tegel waar de twee banen uit elkaar gaan.
function castraViaFork(mp, a, b){
  const L = mp.lanes || [mp.path], A = castraViaCells(L[a]), C = castraViaCells(L[b]);
  for(let i=0;i<Math.min(A.length, C.length);i++) if(A[i][0]!==C[i][0] || A[i][1]!==C[i][1]) return { main:A[i], cav:C[i] };
  return null;
}
// Welke poorten horen bij de golf die nu loopt, of anders bij de volgende.
function castraViaOpen(sim){
  const W = sim.mission.waves.length, w = sim.waveActive ? sim.wave : sim.wave+1;
  if(w<0 || w>=W) return { w, open:[] };
  return { w, open:castraPGatesFor(sim, w) };
}
function castraViaMsgLa(open, n){
  const R = open.map(i=>CASTRA_VIA_ROM[i]||String(i+1));
  if(open.length>=n && n>1) return { la:"per omnes portas", nl:"door alle poorten" };
  if(open.length===1) return { la:"per portam "+R[0], nl:"door poort "+R[0] };
  return { la:"per portas "+R.slice(0,-1).join(", ")+" et "+R[R.length-1], nl:"door poort "+R.slice(0,-1).join(", ")+" en "+R[R.length-1] };
}
function castraViaDraw(){
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || !B.sim || !B.sim.viaOn) return;
  const s = B.sim, map = document.getElementById("cbMap"); if(!map) return;
  const G = s.gates || []; if(G.length<2 && !G.some(g=>g.cav!=null)) return;
  const o = castraViaOpen(s), sig = s.wave+"|"+s.waveActive+"|"+(s.over||"")+"|"+o.open.join(",");
  let box = document.getElementById("cbVia");
  if(box && box._sig===sig) return;
  castraViaCss();
  if(!box){ box = document.createElement("div"); box.id = "cbVia"; box.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;z-index:3;pointer-events:none"; map.appendChild(box); }
  box._sig = sig;
  const mp = CASTRA_P_MAPS[s.mission.map]; let h = "";
  if(G.length>1) G.forEach((g,i)=>{ const op = o.open.indexOf(i)>=0;
    h += `<div class="vg ${op?"open":"shut"}" style="left:${g.at[0]*48}px;top:${g.at[1]*48}px"><span class="fl">${op?"🚩":"🔒"}</span><b>${CASTRA_VIA_ROM[i]||i+1}</b></div>`; });
  G.forEach(g=>{ if(g.cav==null) return; const f = castraViaFork(mp, g.lanes[0], g.cav); if(!f) return;
    h += `<div class="vf" style="left:${f.cav[0]*48}px;top:${f.cav[1]*48}px" title="brede omweg: ruiters en snelle vijanden"><span>🐎</span></div>`
       + `<div class="vf" style="left:${f.main[0]*48}px;top:${f.main[1]*48}px" title="korte weg: de andere vijanden"><span>⚔️</span></div>`; });
  box.innerHTML = h;
  // tekst onder de kaart (alleen bij meer dan één poort, en zolang er nog een golf komt)
  let msg = document.getElementById("cbViaMsg");
  if(!msg){ const hud = document.getElementById("cbWrap"); if(!hud) return; msg = document.createElement("div"); msg.id = "cbViaMsg"; msg.className = "note"; hud.insertAdjacentElement("afterend", msg); }
  if(G.length<2 || s.over || !o.open.length){ msg.style.display = "none"; return; }
  const t = castraViaMsgLa(o.open, G.length);
  const la = (s.waveActive ? "Haec ala " : "Proxima ala ")+t.la+" venit.", nl = (s.waveActive ? "Deze golf komt " : "De volgende golf komt ")+t.nl+".";
  msg.style.display = ""; msg.innerHTML = "🚩 "+castraLaHTML(la, nl, "via_"+o.w);
}
const _castraBDrawUnitsVia0 = castraBDrawUnits;
castraBDrawUnits = function(){ _castraBDrawUnitsVia0.apply(this, arguments); castraViaDraw(); };
const _castraBBuildMapVia0 = castraBBuildMap;
castraBBuildMap = function(){ _castraBBuildMapVia0.apply(this, arguments); castraViaDraw(); };
