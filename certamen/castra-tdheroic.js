/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: ZWAARDERE VERSIE PER MISSIE (Proelium durius, zoals Heroic in Kingdom Rush)
   ----------------------------------------------------------------------------
   Heb je een missie gewonnen, dan kun je hem ook in een zwaardere versie spelen: sterkere vijanden (factor per missie, CASTRA_HEROIC.f) en een
   extra laatste golf (de laatste golf nog eens, met 30% meer vijanden en 2 levels hoger). De gewone beloning is anderhalf keer
   zo groot; de eerste overwinning geeft een lauwerkrans 🏅 (CASTRA.proelium.heroic = { missie-id: true }) en eenmalig extra
   aes en roem. Sterren tellen gewoon mee. Alleen de campagnemissies (niet de wekelijkse uitdaging, Colosseum of Legio).
   Start: castraBStart(id, { heroic:1 }) (castra-battle.js maakt dan een kopie met castraHeroicMission). Laadt NA castra-tdstars.js.
   ============================================================================ */
/* Factor voor de levenspunten per missie: gezocht met tools/castra-balance-td.js (CBAL) zodat het referentieteam van 5 levels boven
   de missie de zwaardere versie (met de extra golf) wint met ongeveer de helft van het fort; begrensd op 2,5. Ontbreekt een missie, dan 1,4.
   De missies met een baas (CASTRA_P_BOSS.list) zijn opnieuw gezocht mét vliegers, poorten en baas (2026-12-24); daar kan de factor onder 1 liggen:
   de extra golf en de baas maken het dan al zwaar genoeg. De baas zelf wordt in de zwaardere versie niet nog eens sterker (heroicF). */
const CASTRA_HEROIC = { hp:1.4, extraN:1.3, extraLvl:2, reward:1.5, aesPerTier:30, gloria:5,
  f:{ m1:2.5, m2:2.5, m3:2.5, ro1:2.5, ro2:2.5, ga1:2.5, ga2:2.5, gm1:2.5, gm2:1.45, g1:1.55, g2:1.7, la1:1, la2:0.8, t1:1.95, t2:1.2, th1:1.35, th2:1.25, pe1:1.55, pe2:1.25, ae1:2, ae2:0.9, af1:2, af2:0.65 } };
function castraHeroicFactor(m){ const f = CASTRA_HEROIC.f[m.id]; return f==null ? CASTRA_HEROIC.hp : f; }
function castraHeroicOpen(m){ return !!(m && !m.weekly && !m.heroic && typeof castraPMissionDone==="function" && castraPMissionDone(m.id)); }
function castraHeroicDone(id){ return !!(CASTRA && CASTRA.proelium && CASTRA.proelium.heroic && CASTRA.proelium.heroic[id]); }
function castraHeroicTotal(){ return CASTRA_P_MISSIONS.filter(m=>castraHeroicDone(m.id)).length; }
// Een kopie van de missie: de echte missie verandert niet.
function castraHeroicMission(m){
  const H = CASTRA_HEROIC, last = m.waves[m.waves.length-1];
  const extra = last.map(g=>Object.assign({}, g, { n:Math.ceil(g.n*H.extraN), lvl:g.lvl + H.extraLvl }));
  const reward = {}; Object.keys(m.reward||{}).forEach(r=>{ reward[r] = Math.round(m.reward[r]*H.reward); });
  const out = Object.assign({}, m, { heroic:true, heroicF:castraHeroicFactor(m), hpMult:Math.round(m.hpMult*castraHeroicFactor(m)*100)/100, waves:m.waves.concat([extra]), reward });
  if(m.gates) out.gates = m.gates.concat([m.gates[m.gates.length-1].slice()]);
  return out;
}
function castraHeroicLabel(){ return castraLaHTML("Proelium durius", "Zwaarder gevecht", "heroic_lbl"); }
// knop en lauwerkrans in de missielijst (castra-battle.js)
function castraHeroicBtn(m){
  if(!castraHeroicOpen(m)) return "";
  const done = castraHeroicDone(m.id);
  return ` <button class="btn" style="min-height:44px;border-color:#c8392a;${done?"":"box-shadow:0 0 8px rgba(200,57,42,.5)"}" onclick="castraBStart('${m.id}',{heroic:1})" title="Sterkere vijanden en een extra golf. Beloning ×1,5; de eerste overwinning geeft een lauwerkrans.">🔥 Proelium durius${done?" 🏅":""} <small style="opacity:.8">(zwaarder)</small></button>`;
}
function castraHeroicMark(m){ return castraHeroicDone(m.id) ? ` <span title="Zwaardere versie gewonnen">🏅</span>` : ""; }
// in het gevecht: een rode chip in de balk en een melding bij de start
const _castraBRenderHudHeroic0 = castraBRenderHud;
castraBRenderHud = function(){
  _castraBRenderHudHeroic0.apply(this, arguments);
  const B = CASTRA_B, h = el("cbHud"); if(!h || !B || !B.mission.heroic) return;
  h.insertAdjacentHTML("afterbegin", `<span style="color:#ff9b8a;font-weight:bold" title="Sterkere vijanden en een extra golf">🔥 ${castraHeroicLabel()}</span>`);
};
const _castraBStartHeroic0 = castraBStart;
castraBStart = function(){
  _castraBStartHeroic0.apply(this, arguments);
  const B = CASTRA_B; if(B && B.mission && B.mission.heroic) toast("🔥", "Zwaardere versie: sterkere vijanden en een extra golf ("+B.mission.waves.length+" golven).");
};
// na een overwinning: lauwerkrans en eenmalige beloning
const _castraBFinishHeroic0 = castraBFinish;
castraBFinish = function(){
  const B = CASTRA_B, m = B && B.mission, s = B && B.sim; let info = null;
  if(B && m && m.heroic && !B.endless && !B.legio && s && s.over==="win"){
    const pc = CASTRA.proelium || (CASTRA.proelium = { done:{} }); pc.heroic = pc.heroic || {};
    if(!pc.heroic[m.id]){
      pc.heroic[m.id] = true;
      const tier = typeof castraPTier==="function" ? castraPTier(m) : 1, rw = { aes:CASTRA_HEROIC.aesPerTier*tier, gloria:CASTRA_HEROIC.gloria };
      const cap = typeof castraWalletCap==="function" ? castraWalletCap() : 1e9;
      CASTRA.res.aes = Math.min(cap, (CASTRA.res.aes||0) + rw.aes); CASTRA.res.gloria = (CASTRA.res.gloria||0) + rw.gloria;
      info = rw; castraSave();
    }
  }
  const r = _castraBFinishHeroic0.apply(this, arguments);
  const p = el("cbResult") && el("cbResult").querySelector(".panel");
  if(p && m && m.heroic && s && s.over==="win"){ const d = document.createElement("div"); d.style.cssText = "text-align:center;margin:0 0 8px;font-size:16px";
    d.innerHTML = info ? `<div style="font-size:40px;line-height:1.1">🏅</div><b>${castraLaHTML("Corona laurea tua est!", "De lauwerkrans is voor jou!", "heroic_win")}</b><div class="note">Zwaardere versie gewonnen · ${castraRes("aes").icon} +${info.aes} · ${castraRes("gloria").icon} +${info.gloria}</div>`
      : `🏅 Zwaardere versie opnieuw gewonnen (beloning ×${String(CASTRA_HEROIC.reward).replace(".",",")})`;
    p.insertBefore(d, p.firstChild); }
  return r;
};
Object.assign(CASTRA_GLOSS, { "proelium":"gevecht", "durius":"zwaarder", "corona":"krans", "laurea":"van laurier", "tua":"van jou", "est":"is" });
