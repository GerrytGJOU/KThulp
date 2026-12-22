/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: LATIJN LEVERT GOUD OP (Quaestio aurea)
   ----------------------------------------------------------------------------
   Tussen de golven (ook vóór de eerste) staat in de missies een Latijnse woordvraag klaar. Goed = goud om je soldaten te
   verbeteren (castra-tdup.js): 10 + 3 per moeilijkheidstrap, plus een reeksbonus van +5 per goed antwoord op rij (max +15).
   Per pauze mag je tot 3 vragen doen. Fout kost niets; het woord komt later terug (hwNote, zelfde geheugen als Schola/Training).
   Woorden: eerst lastige woorden van de speler (cxHardPairs), anders de gedeelde frequentielijst (VOCAB_LA), met een
   moeilijkheid die meegroeit met de trap van de missie (trap 1: de 150 meest gebruikte woorden ... trap 5: alle ±1000).
   Vanaf trap 3 komt ook de omgekeerde vraag (Nederlands → Latijn) voor, vanaf trap 4 met vier keuzes.
   Niet in de wekelijkse uitdaging (die heeft zijn eigen Quaestio, crossmode2.js), het Colosseum en de Legio.
   Laadt NA crossmode2.js (en castra-tdup.js, castra-tdpw.js).
   ============================================================================ */
const CASTRA_LQ = { perBreak:3, base:10, perTier:3, streak:5, streakMax:15, freq:[0,150,300,500,750,1100] };
function castraLqOn(B){ return !!(B && castraUpOn(B) && !B.mission.weekly); }
function castraLqClean(nl){ return String(nl||"").split(/\n/)[0].replace(/^\s*\d+\.\s*/, "").split(/[;,(]/)[0].trim().slice(0,32); }
function castraLqPool(tier){
  const max = CASTRA_LQ.freq[Math.min(5, Math.max(1, tier))];
  if(typeof VOCAB_LA!=="undefined" && VOCAB_LA.length){
    const seen = {}, out = [];
    VOCAB_LA.forEach(w=>{ if(!w || !w.la || (w.f||9999) > max) return; const la = String(w.la).split(/[,(]/)[0].trim(), nl = castraLqClean(w.nl);
      if(!la || !nl || seen[la] || /[\s+]/.test(la) || /^pf\.|^ppp|^zie /i.test(nl)) return; seen[la] = 1; out.push({ la, nl, pos:w.pos||"" }); });
    if(out.length >= 8) return out;
  }
  return (typeof CASTRA_QUIZ_WORDS!=="undefined" ? CASTRA_QUIZ_WORDS : []).map(w=>({ la:w[0], nl:w[1], pos:"" }));
}
function castraLqMake(B){
  const tier = typeof castraPTier==="function" ? castraPTier(B.mission) : 1, pool = castraLqPool(tier); if(pool.length < 5) return null;
  let w = null;
  if(Math.random() < 0.4 && typeof cxHardPairs==="function"){ try{ const h = cxHardPairs(30); if(h.length){ const p = h[Math.floor(Math.random()*Math.min(10,h.length))]; w = { la:p.la, nl:p.nl, pos:"", key:p.key }; } }catch(e){} }
  const recent = B.lqRecent || (B.lqRecent = []);
  if(!w){ for(let i=0;i<20;i++){ const c = pool[Math.floor(Math.random()*pool.length)]; if(!recent.includes(c.la)){ w = c; break; } } if(!w) w = pool[0]; }
  recent.push(w.la); if(recent.length > 12) recent.shift();
  const rev = tier >= 3 && Math.random() < 0.4, nOpt = tier >= 4 ? 4 : 3;
  const same = pool.filter(x=>x.la!==w.la && x.nl!==w.nl && (!w.pos || x.pos===w.pos)), other = pool.filter(x=>x.la!==w.la && x.nl!==w.nl);
  const src = same.length >= nOpt-1 ? same : other, wrong = [];
  while(wrong.length < nOpt-1 && src.length){ const x = src.splice(Math.floor(Math.random()*src.length),1)[0]; const v = rev ? x.la : x.nl; if(!wrong.includes(v)) wrong.push(v); }
  const right = rev ? w.la : w.nl, opts = wrong.concat([right]).sort(()=>Math.random()-0.5);
  return { la:w.la, nl:w.nl, rev, opts, ans:opts.indexOf(right), picked:null, tier, q: w.key ? { key:w.key } : (typeof cxQKey==="function" ? cxQKey(w.la) : null) };
}
function castraLqGold(B){ const t = B.lq ? B.lq.tier : 1; return CASTRA_LQ.base + CASTRA_LQ.perTier*t + Math.min(CASTRA_LQ.streakMax, CASTRA_LQ.streak*(B.lqStreak||0)); }

// Nieuwe vraag aan het begin van elke pauze (ook vóór golf 1), zolang er nog golven komen
function castraLqOffer(){
  const B = CASTRA_B, s = B && B.sim; if(!castraLqOn(B) || s.over || s.waveActive || s.wave >= B.mission.waves.length-1 || B.lqFor===s.wave) return;
  if(typeof castraUnlocked==="function" && !castraUnlocked("dona")) return;    // samen met de kaarten tussen de golven (Castra-niveau 6)
  B.lqFor = s.wave; B.lqN = 0; B.lq = castraLqMake(B); B.ctlSig = null;
}
const _castraBRenderCtlLq0 = castraBRenderCtl;
castraBRenderCtl = function(){
  const B = CASTRA_B; castraLqOffer();
  _castraBRenderCtlLq0.apply(this, arguments);
  try{
    const c = el("cbCtl"); if(!B || !c || !B.lq || !castraLqOn(B) || B.sim.waveActive || B.sim.over || c.querySelector("#cbLq")) return;
    c.insertAdjacentHTML("afterbegin", castraLqHTML(B));
  }catch(e){}
};
function castraLqHTML(B){
  const it = B.lq, done = it.picked!==null, ok = done && it.picked===it.ans, gold = castraLqGold(B);
  const btn = "margin:3px 6px 3px 0;min-height:46px;font-size:17px";
  const more = done && (B.lqN||0) < CASTRA_LQ.perBreak;
  const st = (B.lqStreak||0) >= 2 ? ` · 🔥 reeks ${B.lqStreak}` : "";
  return `<div id="cbLq" style="margin:8px 0;padding:10px;border:2px solid #d4af37;border-radius:12px;background:linear-gradient(rgba(212,175,55,.16),rgba(212,175,55,.06))">
    <div style="font-size:15px;margin-bottom:6px">🎓 <b>Quaestio aurea</b> <small>· goed = 🪙 +${gold}${st} · vraag ${Math.min(CASTRA_LQ.perBreak,(B.lqN||0)+(done?0:1))} van ${CASTRA_LQ.perBreak} in deze pauze</small></div>
    <div style="font-size:21px;margin-bottom:6px">${it.rev ? `Hoe zeg je <b>${esc(it.nl)}</b> in het Latijn?` : `Wat betekent <b><i>${esc(it.la)}</i></b>?`}</div>
    ${it.opts.map((o,k)=>`<button class="btn ${done&&k===it.ans?"btn-gold":""}" ${done?"disabled":""} style="${btn}${done&&it.picked===k&&k!==it.ans?";opacity:.55;text-decoration:line-through":""}" onclick="castraLqPick(${k})">${done&&k===it.ans?"✔ ":""}${it.rev?"<i>":""}${esc(o)}${it.rev?"</i>":""}</button>`).join("")}
    ${done ? `<div class="note" style="margin-top:4px">${ok ? `Recte! 🪙 +${B.lqLast} goud.` : `Niet erg: <i>${esc(it.la)}</i> = ${esc(it.nl)}. Dit woord komt later terug.`}</div>
      ${more ? `<button class="btn btn-gold" style="min-height:40px;margin-top:6px" onclick="castraLqNext()">Nog een vraag</button>` : ""}`
      : `<button class="btn" style="min-height:36px;font-size:13px" onclick="castraLqSkip()">Overslaan</button>`}
  </div>`;
}
function castraLqRefresh(){ const B = CASTRA_B; if(!B) return; const n = document.getElementById("cbLq"); if(n) n.remove(); B.ctlSig = null; castraBRenderCtl(); }
function castraLqPick(k){
  const B = CASTRA_B, it = B && B.lq; if(!it || it.picked!==null) return;
  it.picked = k; B.lqN = (B.lqN||0) + 1; const ok = k===it.ans;
  try{ if(it.q && typeof hwNote==="function") hwNote(it.q, ok); }catch(e){}
  const st = B.lqStat || (B.lqStat = { n:0, good:0, gold:0 }); st.n++;
  if(ok){
    const g = castraLqGold(B); B.lqLast = g; B.sim.aurum += g; st.good++; st.gold += g; B.lqStreak = (B.lqStreak||0) + 1;
    try{ if(typeof cxStatAdd==="function") cxStatAdd("quaestioGood"); if(typeof castraMasterXp==="function") castraMasterXp(1, 0, "Quaestio aurea"); }catch(e){}
    castraBRenderHud();
  } else B.lqStreak = 0;
  castraLqRefresh();
}
function castraLqNext(){ const B = CASTRA_B; if(!B || (B.lqN||0) >= CASTRA_LQ.perBreak || B.sim.waveActive) return; B.lq = castraLqMake(B); castraLqRefresh(); }
function castraLqSkip(){ const B = CASTRA_B; if(!B) return; B.lq = null; castraLqRefresh(); }
// De volgende golf start niet automatisch zolang er een onbeantwoorde vraag openstaat
const _castraBTickLq0 = castraBTick;
castraBTick = function(){
  const B = CASTRA_B;
  if(B && B.lq && B.lq.picked===null && B.auto && !B.sim.waveActive) B.autoT = 0;
  return _castraBTickLq0.apply(this, arguments);
};
// Het gevechtsrapport noemt hoe het Latijn ging
if(typeof castraBReportHTML==="function"){
  const _castraBReportHTMLLq0 = castraBReportHTML;
  castraBReportHTML = function(B){
    const out = _castraBReportHTMLLq0.apply(this, arguments), st = B && B.lqStat;
    if(!st || !st.n || typeof out!=="string") return out;
    return out.replace("📊 Gevechtsrapport</h3>", `📊 Gevechtsrapport</h3><div class="note" style="text-align:center">🎓 Latijn: ${st.good} van ${st.n} goed · 🪙 +${st.gold} goud</div>`);
  };
}
