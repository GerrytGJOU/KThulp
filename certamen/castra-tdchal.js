/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: UITDAGINGEN PER MISSIE (medailles, zoals de challenges in Kingdom Rush)
   ----------------------------------------------------------------------------
   Elke campagnemissie heeft drie uitdagingen: altijd "Castra intacta" (geen enkele vijand bij het fort) en twee andere, per
   missie vast gekozen (zaad = mission.seed) uit wat in die missie kan (een regel die ruiters verbiedt, maakt "zonder ruiters"
   zinloos). Win je de missie (gewoon of zwaarder) en hield je je aan een uitdaging, dan krijg je één keer een medaille 🎖️ en
   20 aes per moeilijkheidstrap en 2 roem. Tijdens het gevecht staat onder de balk welke uitdagingen nog lukken (✓), al mislukt
   zijn (✗) of nog moeten gebeuren (⏳). Opslag: CASTRA.proelium.chal = { missie: { uitdaging: 1 } }.
   Alleen de campagne (niet de wekelijkse uitdaging, het Colosseum of de Legio). Laadt NA castra-tdbossla.js.
   ============================================================================ */
const CASTRA_CHAL = { aesPerTier:20, gloria:2, pauci:4, festina:2,
  list:{
    intacta:  { icon:"🏰", la:"Castra intacta",       nl:"geen enkele vijand bereikt het fort" },
    sine_eq:  { icon:"🐎", la:"Sine equitibus",       nl:"win zonder ruiters",              type:"cav" },
    sine_sag: { icon:"🏹", la:"Sine sagittariis",     nl:"win zonder boogschutters",        type:"rng" },
    sine_ped: { icon:"⚔️", la:"Sine peditibus",       nl:"win zonder voetvolk",             type:"inf" },
    pauci:    { icon:"👥", la:"Pauci contra multos",  nl:"win met hoogstens {n} soldaten" },
    sine_auro:{ icon:"🪙", la:"Sine auro",            nl:"win zonder je soldaten te verbeteren" },
    sine_imp: { icon:"📯", la:"Sine imperio",         nl:"win zonder bevelen" },
    sine_don: { icon:"🃏", la:"Sine donis",           nl:"win zonder kaarten te kiezen" },
    sine_her: { icon:"⭐", la:"Sine heroe",            nl:"win zonder held uit de Heldenzaal (ook niet als aanvoerder)" },
    festina:  { icon:"⏭️", la:"Festina!",             nl:"start minstens {f} keer een golf vroeg" },
  } };
// Welke drie uitdagingen horen bij deze missie (vast per missie).
function castraChalFor(m){
  if(!m || m.weekly || m.endless) return [];
  const ed = typeof castraEdictSimSetup==="function" ? castraEdictSimSetup(m) : { banTypes:[], banHero:false, cap:99, noDona:false };
  const ok = id=>{ const C = CASTRA_CHAL.list[id];
    if(C.type && ed.banTypes.indexOf(C.type)>=0) return false;
    if(id==="sine_her" && ed.banHero) return false;
    if(id==="sine_don" && ed.noDona) return false;
    if(id==="pauci" && ed.cap <= CASTRA_CHAL.pauci) return false;
    if(id==="festina" && m.waves.length < 3) return false;
    return true; };
  const pool = Object.keys(CASTRA_CHAL.list).filter(id=>id!=="intacta" && ok(id)), rng = castraRng(((m.seed|0)*31+7)|0), out = ["intacta"];
  while(out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rng()*pool.length),1)[0]);
  return out;
}
function castraChalText(id){ const C = CASTRA_CHAL.list[id]; return C.nl.replace("{n}", CASTRA_CHAL.pauci).replace("{f}", CASTRA_CHAL.festina); }
function castraChalDone(mid, id){ return !!(CASTRA && CASTRA.proelium && CASTRA.proelium.chal && CASTRA.proelium.chal[mid] && CASTRA.proelium.chal[mid][id]); }
function castraChalTotal(){ return CASTRA_P_MISSIONS.reduce((a,m)=>a+castraChalFor(m).filter(id=>castraChalDone(m.id, id)).length, 0); }
function castraChalMax(){ return CASTRA_P_MISSIONS.reduce((a,m)=>a+castraChalFor(m).length, 0); }
// Bijhouden tijdens het gevecht: welke soorten soldaten er stonden, hoeveel tegelijk, of er een held was.
function castraChalTrack(B){
  const s = B.sim, T = B.chalT || (B.chalT = { types:{}, max:0, hero:false });
  s.towers.forEach(t=>{ T.types[t.type] = 1; if(String(t.sid).indexOf("hero_")===0) T.hero = true; });
  T.max = Math.max(T.max, s.towers.length); if(s.hero && String(s.hero.sid).indexOf("hero_")===0) T.hero = true;   // de aanvoerder telt alleen als het een held is (niet de Dux zelf)
  return T;
}
// "ok" = lukt nog, "broken" = mislukt, "todo" = moet nog gebeuren (festina).
function castraChalState(B, id){
  const s = B.sim, T = castraChalTrack(B), C = CASTRA_CHAL.list[id];
  if(id==="intacta") return s.leaked > 0 ? "broken" : "ok";
  if(C.type) return T.types[C.type] ? "broken" : "ok";
  if(id==="pauci") return T.max > CASTRA_CHAL.pauci ? "broken" : "ok";
  if(id==="sine_auro") return (s.stat.up||0) > 0 ? "broken" : "ok";
  if(id==="sine_imp") return (B.cmdUsed||0) > 0 ? "broken" : "ok";
  if(id==="sine_don") return (B.boons||[]).length > 0 ? "broken" : "ok";
  if(id==="sine_her") return T.hero ? "broken" : "ok";
  if(id==="festina") return (s.stat.earlyN||0) >= CASTRA_CHAL.festina ? "ok" : "todo";
  return "ok";
}
function castraChalOn(B){ return !!(B && !B.legio && !B.endless && B.mission && !B.mission.weekly && castraChalFor(B.mission).length); }

/* ---------- in het gevecht: een rij met de uitdagingen ---------- */
function castraChalRender(){
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!castraChalOn(B) || !B.sim) return;
  const hud = el("cbHud"); if(!hud) return;
  const ids = castraChalFor(B.mission), st = ids.map(id=>castraChalState(B, id)), sig = st.join("|")+"|"+(B.sim.stat.earlyN||0);
  let row = document.getElementById("cbChal");
  if(row && row._sig===sig) return;
  if(!row){ row = document.createElement("div"); row.id = "cbChal"; row.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;margin:4px 0;font-size:12px"; hud.insertAdjacentElement("afterend", row); }
  row._sig = sig;
  row.innerHTML = `<span style="opacity:.8;align-self:center">🎖️ Uitdagingen:</span>` + ids.map((id,i)=>{ const C = CASTRA_CHAL.list[id], done = castraChalDone(B.mission.id, id), S = st[i];
    const mark = S==="broken" ? "✗" : S==="todo" ? "⏳ "+(B.sim.stat.earlyN||0)+"/"+CASTRA_CHAL.festina : "✓";
    const col = S==="broken" ? "#8a4a3a;opacity:.6" : done ? "#d4af37" : "#6b8a4a";
    return `<span title="${esc(C.la)}: ${esc(castraChalText(id))}${done ? " (medaille al behaald)" : ""}" style="padding:1px 7px;border-radius:9px;border:1px solid ${col};background:rgba(0,0,0,.25)">${C.icon} ${esc(C.la)} <b>${mark}</b>${done ? " 🎖️" : ""}</span>`; }).join("");
}
const _castraBDrawUnitsChal0 = castraBDrawUnits;
castraBDrawUnits = function(){ _castraBDrawUnitsChal0.apply(this, arguments); const B = CASTRA_B; if(B && B.sim && castraChalOn(B)){ castraChalTrack(B); castraChalRender(); } };
const _castraBStartChal0 = castraBStart;
castraBStart = function(){ _castraBStartChal0.apply(this, arguments); if(CASTRA_B){ CASTRA_B.chalT = null; } };

/* ---------- na een overwinning: medailles ---------- */
function castraChalAward(B){
  const m = B.mission, out = []; if(!castraChalOn(B) || B.sim.over!=="win") return out;
  const pc = CASTRA.proelium || (CASTRA.proelium = { done:{} }); pc.chal = pc.chal || {}; const mc = pc.chal[m.id] || (pc.chal[m.id] = {});
  const tier = typeof castraPTier==="function" ? castraPTier(m) : 1, cap = typeof castraWalletCap==="function" ? castraWalletCap() : 1e9;
  castraChalFor(m).forEach(id=>{ if(mc[id] || castraChalState(B, id)!=="ok") return;
    mc[id] = 1; const rw = { aes:CASTRA_CHAL.aesPerTier*tier, gloria:CASTRA_CHAL.gloria };
    CASTRA.res.aes = Math.min(cap, (CASTRA.res.aes||0) + rw.aes); CASTRA.res.gloria = (CASTRA.res.gloria||0) + rw.gloria; out.push({ id, rw }); });
  if(out.length) castraSave();
  return out;
}
const _castraBFinishChal0 = castraBFinish;
castraBFinish = function(){
  const B = CASTRA_B; let got = [];
  if(B && B.sim && B.sim.over==="win"){ castraChalTrack(B); got = castraChalAward(B); }
  const r = _castraBFinishChal0.apply(this, arguments);
  const p = el("cbResult") && el("cbResult").querySelector(".panel");
  if(p && B && castraChalOn(B) && B.sim.over==="win"){
    const ids = castraChalFor(B.mission), d = document.createElement("div"); d.className = "note"; d.style.cssText = "text-align:center;margin:0 0 8px";
    d.innerHTML = (got.length ? `<div style="font-size:17px">🎖️ ${got.length===1 ? "Nieuwe medaille" : got.length+" nieuwe medailles"}: <b>${got.map(g=>esc(CASTRA_CHAL.list[g.id].la)).join(", ")}</b> · ${castraRes("aes").icon} +${got.reduce((a,g)=>a+g.rw.aes,0)} · ${castraRes("gloria").icon} +${got.reduce((a,g)=>a+g.rw.gloria,0)}</div>` : "")
      + `<div>${ids.map(id=>`${CASTRA_CHAL.list[id].icon} ${esc(CASTRA_CHAL.list[id].la)} ${castraChalDone(B.mission.id, id) ? "🎖️" : "—"}`).join(" · ")}</div>`;
    p.insertBefore(d, p.firstChild);
  }
  return r;
};

/* ---------- in de missielijst ---------- */
function castraChalChips(m){
  const ids = castraChalFor(m); if(!ids.length || !castraPMissionDone(m.id)) return "";
  return `<div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 0;font-size:12px">${ids.map(id=>{ const C = CASTRA_CHAL.list[id], d = castraChalDone(m.id, id);
    return `<span title="${esc(C.la)}: ${esc(castraChalText(id))}" style="padding:1px 7px;border-radius:9px;border:1px solid ${d ? "#d4af37" : "#5a4a30"};${d ? "background:rgba(212,175,55,.18)" : "opacity:.75"}">${C.icon} ${esc(C.la)}${d ? " 🎖️" : ""} <small style="opacity:.8">· ${esc(castraChalText(id))}</small></span>`; }).join("")}</div>`;
}
Object.assign(CASTRA_GLOSS, { "castra":"legerkamp, fort", "intacta":"ongeschonden", "sine":"zonder", "equitibus":"ruiters (6e naamval)", "sagittariis":"boogschutters (6e naamval)", "peditibus":"voetsoldaten (6e naamval)",
  "pauci":"weinigen", "contra":"tegen", "multos":"velen (4e naamval)", "auro":"goud (6e naamval)", "imperio":"bevel (6e naamval)", "donis":"geschenken (6e naamval)", "heroe":"held (6e naamval)", "festina":"haast je!" });
