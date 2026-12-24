/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: GELUID
   ----------------------------------------------------------------------------
   Korte, zachte synthgeluiden (WebAudio, geen bestanden), op het bestaande systeem van castra-fx.js (castraSfx, CASTRA_SFX,
   aan/uit = localStorage castra_sound, ook via ☰ → Sonus). Gekoppeld aan de gebeurtenissen van de simulatie (sim.events) en aan
   een paar knoppen. Elk geluid heeft een minimale tussentijd (CASTRA_TDSND.gap), zodat het bij 3× snelheid en veel soldaten niet
   gaat ratelen; treffers hebben daarbovenop een maximum per seconde. In het gevecht staat een knop 🔊/🔇 bij de bediening.
   Laadt NA castra-tdboss.js (en castra-fx.js).
   ============================================================================ */
const CASTRA_TDSND = { hitsPerSec:7, gap:{ hit_rng:90, hit_inf:110, hit_cav:120, hit_myth:140, hit_sup:150, kill:90, fortHit:220, fortShot:260, ballista:300, block:400, trap:200, burn:300,
  clauHit:250, cornu:600, waveEnd:600, coin:120, nope:200, up:150, spec:300, pw:300, place:120, boss:1500, bossPhase:1200, bossDown:1500, gate:300, gateBreak:800, early:600, victoria:2000, clades:2000, intro:600 } };
function castraTdT(ac,t,d,f0,f1,g,w){ castraSndTone(ac,t,d,f0,f1,g,w); }
function castraTdN(ac,t,d,ty,f,g,q){ castraSndNoise(ac,t,d,ty,f,g,q); }
Object.assign(CASTRA_SFX, {
  hit_rng:  (ac,t)=>{ castraTdT(ac,t,0.06,900,500,0.18,"triangle"); castraTdN(ac,t,0.04,"highpass",4000,0.08); },                 // pijl: korte tik
  hit_inf:  (ac,t)=>{ castraTdT(ac,t,0.05,1400,1100,0.12,"square"); castraTdN(ac,t,0.05,"bandpass",3200,0.18,3); },              // zwaard: klang
  hit_cav:  (ac,t)=>{ castraTdT(ac,t,0.09,180,90,0.35,"sine"); castraTdN(ac,t,0.06,"lowpass",700,0.25); },                       // ruiter: dreun
  hit_myth: (ac,t)=>{ castraTdT(ac,t,0.12,1200,300,0.15,"sawtooth"); },                                                  // magie: zoef
  hit_sup:  (ac,t)=>{ castraTdT(ac,t,0.08,660,880,0.12,"sine"); },
  kill:     (ac,t)=>{ castraTdT(ac,t,0.10,320,140,0.22,"triangle"); castraTdN(ac,t,0.06,"lowpass",900,0.2); },
  fortHit:  (ac,t)=>{ castraTdT(ac,t,0.16,90,55,0.45,"sine"); castraTdN(ac,t,0.12,"lowpass",350,0.45); },                        // slag op de poort
  fortShot: (ac,t)=>{ castraTdT(ac,t,0.07,520,300,0.12,"triangle"); },
  ballista: (ac,t)=>{ castraTdN(ac,t,0.18,"lowpass",500,0.6); castraTdT(ac,t,0.2,150,60,0.4,"sawtooth"); },
  block:    (ac,t)=>{ castraTdT(ac,t,0.05,700,650,0.16,"square"); castraTdN(ac,t,0.05,"bandpass",2000,0.2,2); },                   // schild
  trap:     (ac,t)=>{ castraTdN(ac,t,0.08,"highpass",2500,0.25); },
  burn:     (ac,t)=>{ castraTdN(ac,t,0.25,"bandpass",900,0.3,0.7); },
  clauHit:  (ac,t)=>{ castraTdT(ac,t,0.12,140,90,0.3,"square"); castraTdN(ac,t,0.08,"lowpass",600,0.3); },
  gate:     (ac,t)=>{ castraTdN(ac,t,0.35,"bandpass",400,0.4,1.5); castraTdT(ac,t,0.3,110,70,0.25,"sawtooth"); },                    // valpoort: geratel
  gateBreak:(ac,t)=>{ castraTdN(ac,t,0.5,"lowpass",800,0.9); castraTdT(ac,t,0.4,120,40,0.5,"sawtooth"); },
  cornu:    (ac,t)=>{ castraTdT(ac,t,0.35,196,196,0.28,"sawtooth"); castraTdT(ac,t+0.3,0.5,262,262,0.3,"sawtooth"); },              // hoorn: een golf begint
  waveEnd:  (ac,t)=>{ castraTdT(ac,t,0.12,784,0,0.2,"triangle"); castraTdT(ac,t+0.1,0.2,1047,0,0.2,"triangle"); },
  coin:     (ac,t)=>{ castraTdT(ac,t,0.06,1319,0,0.25,"square"); castraTdT(ac,t+0.06,0.16,1760,0,0.22,"square"); },
  nope:     (ac,t)=>{ castraTdT(ac,t,0.18,220,180,0.18,"triangle"); },
  up:       (ac,t)=>{ [523,659,784].forEach((f,i)=>castraTdT(ac,t+i*0.06,0.12,f,0,0.22,"triangle")); },
  spec:     (ac,t)=>{ [523,659,784,1047,1319].forEach((f,i)=>castraTdT(ac,t+i*0.06,0.16,f,0,0.22,"triangle")); },
  pw:       (ac,t)=>{ castraTdT(ac,t,0.3,200,1600,0.2,"sawtooth"); castraTdN(ac,t,0.3,"bandpass",2500,0.2,0.6); },
  place:    (ac,t)=>{ castraTdT(ac,t,0.07,330,220,0.3,"square"); },
  early:    (ac,t)=>{ castraTdT(ac,t,0.06,1319,0,0.22,"square"); castraTdT(ac,t+0.06,0.12,1760,0,0.2,"square"); castraTdT(ac,t+0.18,0.4,262,262,0.25,"sawtooth"); },
  boss:     (ac,t)=>{ castraTdT(ac,t,0.6,98,98,0.4,"sawtooth"); castraTdT(ac,t+0.55,0.8,73,73,0.4,"sawtooth"); [0,0.25,0.5].forEach(d=>castraTdN(ac,t+d,0.15,"lowpass",200,0.7)); },
  bossPhase:(ac,t)=>{ castraTdT(ac,t,0.5,160,60,0.4,"sawtooth"); castraTdN(ac,t,0.4,"lowpass",400,0.5); },
  bossDown: (ac,t)=>{ [392,523,659,784].forEach((f,i)=>castraTdT(ac,t+i*0.12,0.25,f,0,0.3,"sawtooth")); },
  victoria: (ac,t)=>{ [[523,0],[659,0.15],[784,0.3],[1047,0.45],[784,0.7],[1047,0.85]].forEach(([f,d],i)=>castraTdT(ac,t+d,i===5?0.6:0.18,f,0,0.28,"triangle")); },
  clades:   (ac,t)=>{ [392,349,311,262].forEach((f,i)=>castraTdT(ac,t+i*0.22,0.3,f,0,0.25,"triangle")); },
  intro:    (ac,t)=>{ castraTdT(ac,t,0.12,660,0,0.2,"triangle"); castraTdT(ac,t+0.12,0.18,880,0,0.2,"triangle"); },
});
const CASTRA_TDSND_LAST = {}; let CASTRA_TDSND_HITS = [];
function castraTdSfx(name){
  try{
    if(typeof castraSndOn!=="function" || !castraSndOn()) return false;
    const now = (typeof performance!=="undefined" ? performance.now() : Date.now()), gap = CASTRA_TDSND.gap[name] || 100;
    if(now - (CASTRA_TDSND_LAST[name]||-1e9) < gap) return false;
    if(name.indexOf("hit_")===0){ CASTRA_TDSND_HITS = CASTRA_TDSND_HITS.filter(x=>now-x < 1000); if(CASTRA_TDSND_HITS.length >= CASTRA_TDSND.hitsPerSec) return false; CASTRA_TDSND_HITS.push(now); }
    CASTRA_TDSND_LAST[name] = now; castraSfx(name); return true;
  }catch(e){ return false; }
}
// Welk geluid hoort bij een gebeurtenis uit de simulatie (null = stil).
function castraTdSndFor(sim, ev){
  switch(ev.k){
    case "hit": { const t = sim.towers.find(x=>x.id===ev.t); return "hit_"+((t && t.type) || "inf"); }
    case "hhit": return "hit_inf";
    case "kill": return "kill";
    case "fortHit": return "fortHit";
    case "fort": return ev.big ? "ballista" : "fortShot";
    case "block": return "block";
    case "trap": return "trap";
    case "burn": return "burn";
    case "clauHit": return "clauHit";
    case "clau": return "gate";
    case "clauBreak": return "gateBreak";
    case "early": return "early";
    case "up": return ev.spec ? "spec" : "up";
    case "pw": return "pw";
    case "boss": return "boss";
    case "bossPhase": return "bossPhase";
    default: return null;
  }
}
const _castraPStepSnd0 = castraPStep;
castraPStep = function(sim){
  const was = sim.waveActive;
  _castraPStepSnd0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim) return;
  let bossDown = false;
  sim.events.forEach(ev=>{ if(ev.k==="kill" && B.bossId && ev.e===B.bossId) bossDown = true; const n = castraTdSndFor(sim, ev); if(n) castraTdSfx(n); });
  if(bossDown) castraTdSfx("bossDown");
  if(was && !sim.waveActive && !sim.over) castraTdSfx("waveEnd");
  if(!was && sim.waveActive) castraTdSfx("cornu");      // golf die binnen een tik start (vroeg starten heeft de hoorn al in "early")
};
// een golf starten met de knop
const _castraBStartWaveSnd0 = castraBStartWave;
castraBStartWave = function(){ const B = CASTRA_B, was = B && B.sim.waveActive; const r = _castraBStartWaveSnd0.apply(this, arguments); if(B && !was && B.sim.waveActive) castraTdSfx("cornu"); return r; };
// winst of verlies
const _castraBFinishSnd0 = castraBFinish;
castraBFinish = function(){ const B = CASTRA_B; const r = _castraBFinishSnd0.apply(this, arguments); if(B && B.sim) castraTdSfx(B.sim.over==="win" ? "victoria" : "clades"); return r; };
// een soldaat neerzetten
const _castraBMapTapSnd0 = castraBMapTap;
castraBMapTap = function(){ const B = CASTRA_B, n = B && B.sim ? B.sim.towers.length : 0; const r = _castraBMapTapSnd0.apply(this, arguments); if(B && B.sim && B.sim.towers.length > n) castraTdSfx("place"); return r; };
// de goudvraag
if(typeof castraLqPick==="function"){
  const _castraLqPickSnd0 = castraLqPick;
  castraLqPick = function(k){ const B = CASTRA_B, it = B && B.lq, open = it && it.picked===null; const r = _castraLqPickSnd0.apply(this, arguments); if(open) castraTdSfx(k===it.ans ? "coin" : "nope"); return r; };
}
// een uitlegvenster of vijandkaartje
const _castraBIntroShowSnd0 = castraBIntroShow;
castraBIntroShow = function(items, mark){ const r = _castraBIntroShowSnd0.apply(this, arguments); if(mark && CASTRA_B) castraTdSfx("intro"); return r; };
// knop 🔊/🔇 bij de bediening (het blok wordt soms helemaal opnieuw getekend, dus elke tik nakijken)
function castraTdSndToggle(){ const on = !castraSndOn(); castraSndSet(on); castraTdSndBtn(true); if(on) castraTdSfx("cornu"); }
function castraTdSndBtn(force){
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null, c = el("cbCtl"); if(!B || !c || B.legio || (B.sim && B.sim.over)) return;
  let b = document.getElementById("cbSnd"); const on = castraSndOn(), sig = on ? "1" : "0";
  if(b && b._sig===sig && !force) return;
  if(!b){ b = document.createElement("button"); b.id = "cbSnd"; b.className = "btn"; b.style.cssText = "min-height:44px"; b.onclick = castraTdSndToggle; c.appendChild(b); }
  b._sig = sig; b.title = on ? "Geluid uitzetten" : "Geluid aanzetten"; b.textContent = on ? "🔊 Sonus" : "🔇 Sonus";
}
const _castraBDrawUnitsSnd0 = castraBDrawUnits;
castraBDrawUnits = function(){ _castraBDrawUnitsSnd0.apply(this, arguments); castraTdSndBtn(false); };
