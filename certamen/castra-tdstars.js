/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: STERREN PER MISSIE (zoals in Kingdom Rush)
   ----------------------------------------------------------------------------
   Een gewonnen missie geeft 1 tot 3 sterren, op basis van wat het fort overhoudt: ★★★ bij minstens 90% van zijn levenspunten,
   ★★ bij minstens 50%, anders ★. Het beste resultaat per missie wordt bewaard (CASTRA.proelium.stars = { missie-id: 1-3 }).
   Elke nieuwe ster levert één keer een beloning op: 15 aes per moeilijkheidstrap en 2 roem. In de missielijst staan de
   sterren per missie en het totaal. Niet in de wekelijkse uitdaging, het Colosseum en de Legio.
   Laadt NA castra-tdblock.js.
   ============================================================================ */
const CASTRA_STARS = { three:90, two:50, aesPerTier:15, gloria:2 };
function castraStarsFor(sim){
  if(!sim || sim.over!=="win") return 0;
  const max = sim.fortMax || (CASTRA_P.baseHp*CASTRA_P_FORT.perLife), hp = sim.fortHp==null ? max : sim.fortHp, pct = 100*hp/Math.max(1, max);
  return pct >= CASTRA_STARS.three ? 3 : pct >= CASTRA_STARS.two ? 2 : 1;
}
function castraStarsGet(id){ return ((CASTRA.proelium && CASTRA.proelium.stars) || {})[id] || 0; }
function castraStarsTotal(){ const st = (CASTRA.proelium && CASTRA.proelium.stars) || {}; return CASTRA_P_MISSIONS.reduce((a,m)=>a+(st[m.id]||0), 0); }
function castraStarsStr(n, size){ return `<span style="letter-spacing:1px;font-size:${size||16}px;color:#f4d27a;text-shadow:0 0 4px rgba(244,210,122,.6)">${"★".repeat(n)}<span style="opacity:.25">${"★".repeat(3-n)}</span></span>`; }

// Sterren bewaren en de beloning voor nieuwe sterren geven; geeft { prev, fresh, rw }.
function castraStarsAward(m, n){
  const prev = castraStarsGet(m.id), fresh = Math.max(0, n - prev), rw = {};
  const pc = CASTRA.proelium || (CASTRA.proelium = { done:{} }); pc.stars = pc.stars || {};
  if(n > prev) pc.stars[m.id] = n;
  if(fresh){ const tier = typeof castraPTier==="function" ? castraPTier(m) : 1; rw.aes = CASTRA_STARS.aesPerTier*tier*fresh; rw.gloria = CASTRA_STARS.gloria*fresh;
    const cap = typeof castraWalletCap==="function" ? castraWalletCap() : 1e9;
    CASTRA.res.aes = Math.min(cap, (CASTRA.res.aes||0) + rw.aes); CASTRA.res.gloria = (CASTRA.res.gloria||0) + rw.gloria; }
  return { prev, fresh, rw };
}
const _castraBFinishStars0 = castraBFinish;
castraBFinish = function(){
  const B = CASTRA_B, m = B && B.mission, s = B && B.sim;
  let info = null;
  if(B && !B.endless && !B.legio && m && !m.weekly && s && s.over==="win"){
    const n = castraStarsFor(s), a = castraStarsAward(m, n), prev = a.prev, fresh = a.fresh, rw = a.rw;
    info = { n, prev, fresh, rw, pct: Math.round(100*(s.fortHp==null ? 1 : s.fortHp/Math.max(1, s.fortMax))) };
    castraSave();
  }
  const r = _castraBFinishStars0.apply(this, arguments);
  if(info){ const box = el("cbResult"), p = box && box.querySelector(".panel");
    if(p){ const d = document.createElement("div"); d.style.cssText = "text-align:center;margin:0 0 8px";
      d.innerHTML = `<div class="cbstars">${[1,2,3].map(i=>`<span class="${i<=info.n?"on":""}" style="animation-delay:${0.15+0.25*i}s">★</span>`).join("")}</div>
        <div style="font-size:14px">Het fort hield ${info.pct}% over${info.n<3 ? ` · ${info.n===1?"50":"90"}% of meer = ${info.n===1?"★★":"★★★"}` : ""}${info.prev ? ` · eerder: ${"★".repeat(info.prev)}` : ""}</div>
        ${info.fresh ? `<div class="note" style="margin-top:4px">Nieuwe ster${info.fresh>1?"ren":""}! ${castraRes("aes").icon} +${info.rw.aes} · ${castraRes("gloria").icon} +${info.rw.gloria}</div>` : ""}`;
      p.insertBefore(d, p.firstChild); castraStarsCss(); } }
  return r;
};
function castraStarsCss(){
  if(document.getElementById("castraStarsCss")) return;
  const st = document.createElement("style"); st.id = "castraStarsCss"; st.textContent = `
.cbstars{display:flex;justify-content:center;gap:10px;font-size:46px;line-height:1;margin:2px 0 6px}
.cbstars span{color:#3a3020;text-shadow:0 2px 3px rgba(0,0,0,.6)}
.cbstars span.on{color:#f4d27a;text-shadow:0 0 12px rgba(244,210,122,.9),0 2px 3px rgba(0,0,0,.6);animation:cbStarIn .45s cubic-bezier(.2,1.6,.4,1) both}
@keyframes cbStarIn{from{transform:scale(0) rotate(-90deg);opacity:0}to{transform:none;opacity:1}}`;
  document.head.appendChild(st);
}
