/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: POORTEN EN SPLITSINGEN (weergave)
   ----------------------------------------------------------------------------
   Simulatie: castra-proelium.js (castraPViaInfo, castraPGateSched, castraPLaneFor); kaarten i/j/k en uitleg
   (CASTRA_P_VIAINFO) in castra-roles.js. Hier:
   - aanzetten in solo-missies (niet in Colosseum en Legio, daar blijven de vijanden om en om over de banen lopen);
   - bij elke poort een bordje met een Romeins cijfer; open voor de (volgende) golf = rode, wapperende vlag;
   - bij een splitsing 🐎 op de brede omweg en ⚔️ op de korte weg;
   - onder de kaart in eenvoudig Latijn door welke poort de volgende golf komt.
   - een pad dat halverwege verandert (M.change): versperring 🧱/🚧 op een weg die later opengaat, 🚫 op een weg die dichtging,
     een grote melding op de kaart en de Latijnse zin onder de kaart in de pauze waarin het nieuwe pad ingaat.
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
#cbViaMsg{margin-top:6px;font-size:15px}
.cbViaEvt{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:8;pointer-events:none;text-align:center;padding:14px 26px;border-radius:14px;background:rgba(30,18,8,.86);border:3px solid #d4af37;color:#f3e3b0;font-family:Palatino,serif;box-shadow:0 6px 24px rgba(0,0,0,.7);animation:cbViaEvt 3.6s ease-out forwards}
.cbViaEvt .ic{font-size:40px;line-height:1.1}.cbViaEvt .la{font-size:26px;font-weight:bold;color:#ffcf6a;white-space:nowrap}.cbViaEvt .nl{font-size:16px;opacity:.9}
@keyframes cbViaEvt{0%{opacity:0;transform:translate(-50%,-50%) scale(.6)}10%{opacity:1;transform:translate(-50%,-50%) scale(1.08)}18%{transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0}}
#cbMap.cbShake{animation:cbShake .5s ease-in-out}
@keyframes cbShake{0%,100%{translate:0 0}20%{translate:-6px 2px}40%{translate:5px -3px}60%{translate:-4px 3px}80%{translate:3px -1px}}`;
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
  const G = s.gates || [], C = castraPChange(s.mission); if(G.length<2 && !G.some(g=>g.cav!=null) && !C) return;
  const o = castraViaOpen(s), sig = s.wave+"|"+s.waveActive+"|"+(s.over||"")+"|"+o.open.join(",");
  let box = document.getElementById("cbVia");
  if(box && box._sig===sig) return;
  castraViaCss();
  if(!box){ box = document.createElement("div"); box.id = "cbVia"; box.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;z-index:3;pointer-events:none"; map.appendChild(box); }
  box._sig = sig;
  const mp = CASTRA_P_MAPS[s.mission.map], L = mp.lanes || [mp.path], wq = Math.max(0, Math.min(o.w, s.mission.waves.length-1)); let h = "";
  const avail = castraPGateAvail(s.mission, G, wq), gateCells = {};
  if(G.length>1) G.forEach((g,i)=>{ const op = o.open.indexOf(i)>=0, av = avail.indexOf(i)>=0; gateCells[g.at[0]+","+g.at[1]] = 1;
    h += `<div class="vg ${op?"open":"shut"}" style="left:${g.at[0]*48}px;top:${g.at[1]*48}px"><span class="fl">${op?"🚩":av?"🔒":"🚧"}</span><b>${CASTRA_VIA_ROM[i]||i+1}</b></div>`; });
  G.forEach(g=>{ if(g.cav==null) return; const f = castraViaFork(mp, g.lanes[0], g.cav); if(!f) return;
    h += `<div class="vf" style="left:${f.cav[0]*48}px;top:${f.cav[1]*48}px" title="brede omweg: ruiters en snelle vijanden"><span>🐎</span></div>`
       + `<div class="vf" style="left:${f.main[0]*48}px;top:${f.main[1]*48}px" title="korte weg: de andere vijanden"><span>⚔️</span></div>`; });
  // pad dat halverwege verandert: een versperring op de eerste tegel van elke dichte baan die niet bij een open baan hoort
  if(C){ const openCells = {}; L.forEach((P,i)=>{ if(castraPLaneOpen(s.mission, i, wq)) castraViaCells(P).forEach(c=>{ openCells[c[0]+","+c[1]] = 1; }); });
    L.forEach((P,i)=>{ if(castraPLaneOpen(s.mission, i, wq)) return; const c = castraViaCells(P).find(c=>!openCells[c[0]+","+c[1]]); if(!c || gateCells[c[0]+","+c[1]]) return;
      const later = wq < C.wave;   // gaat later open (versperring) of is net dichtgegaan
      h += `<div class="vf" style="left:${c[0]*48}px;top:${c[1]*48}px" title="${later?"versperd: kan later opengaan":"deze weg wordt niet meer gebruikt"}"><span${later?"":" style=\"opacity:.7\""}>${later?(C.icon||"🧱"):"🚫"}</span></div>`; });
    // de verandering zelf: één keer een grote melding op de kaart, in de pauze vóór de golf waarin het nieuwe pad geldt
    if(!s.waveActive && !s.over && o.w===C.wave && B.viaEvt!==C.wave){ B.viaEvt = C.wave; castraViaEvent(C); } }
  box.innerHTML = h;
  // tekst onder de kaart: de verandering (in die pauze) en door welke poort de golf komt (bij meer dan één poort)
  let msg = document.getElementById("cbViaMsg");
  if(!msg){ const hud = document.getElementById("cbWrap"); if(!hud) return; msg = document.createElement("div"); msg.id = "cbViaMsg"; msg.className = "note"; hud.insertAdjacentElement("afterend", msg); }
  const parts = [];
  if(C && !s.over && o.w===C.wave && !s.waveActive) parts.push((C.icon||"🧱")+" <b>"+castraLaHTML(C.la, C.nl, "via_mut_"+s.mission.map)+"</b>");
  if(G.length>1 && !s.over && o.open.length){ const t = castraViaMsgLa(o.open, G.length);
    const la = (s.waveActive ? "Haec ala " : "Proxima ala ")+t.la+" venit.", nl = (s.waveActive ? "Deze golf komt " : "De volgende golf komt ")+t.nl+".";
    parts.push("🚩 "+castraLaHTML(la, nl, "via_"+o.w)); }
  if(!parts.length){ msg.style.display = "none"; return; }
  msg.style.display = ""; msg.innerHTML = parts.join("<br>");
}
// Grote melding midden op de kaart (verdwijnt vanzelf).
function castraViaEvent(C){
  const map = document.getElementById("cbMap"); if(!map) return; castraViaCss();
  const d = document.createElement("div"); d.className = "cbViaEvt";
  d.innerHTML = `<div class="ic">${C.icon||"🧱"}</div><div class="la">${esc(C.la.split("!")[0]+"!")}</div><div class="nl">${esc(C.nl.split("!")[0]+"!")}</div>`;
  (document.getElementById("cbWrap") || map).appendChild(d); map.classList.remove("cbShake"); void map.offsetWidth; map.classList.add("cbShake");
  setTimeout(()=>{ d.remove(); map.classList.remove("cbShake"); }, 3600);
}
const _castraBDrawUnitsVia0 = castraBDrawUnits;
castraBDrawUnits = function(){ _castraBDrawUnitsVia0.apply(this, arguments); castraViaDraw(); };
const _castraBBuildMapVia0 = castraBBuildMap;
castraBBuildMap = function(){ _castraBBuildMapVia0.apply(this, arguments); castraViaDraw(); };
