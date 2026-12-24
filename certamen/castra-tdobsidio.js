/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: OBSIDIO, DE BELEGERING VAN DE WEEK (eindeloze solomodus met klasranglijst)
   ----------------------------------------------------------------------------
   Een eindeloze run op de motor van het Colosseum (castra-colosseum.js: castraColoBegin, castraColoMission): golven die vanzelf
   komen en steeds sterker worden, tot je kamp valt. Verschil met het Colosseum (vanaf Castra-niveau 20, eigen divisies):
   - open zodra je Latium hebt veroverd (missie m3 gewonnen);
   - de golven zijn een week lang voor de hele klas dezelfde (zaad = week + klascode), zodat je eerlijk kunt vergelijken;
   - altijd divisie 20 (soldaten en helden tellen hoogstens op level 20, hoogstens 8 soldaten);
   - je beste run van de week gaat naar de ranglijst van je klas: castraObsidio/{KLAS}/{week}/{leerlingcode} = { n, w, k, t }
     (naam, golf, verslagen vijanden, tijd); alleen een betere run overschrijft (ook in de regels). Zonder inlog speel je mee,
     maar alleen voor je eigen record.
   - een nieuw weekrecord geeft roem (de helft van de extra golven, minstens 1); de soldaten krijgen ervaring zoals in het Colosseum.
   Opslag lokaal: CASTRA.obsidio = { week, best:{ w, k } }. Laadt NA castra-tdchal.js.
   ============================================================================ */
const CASTRA_OBS = { div:20, need:"m3", path:"castraObsidio" };
function castraObsWeek(d){
  const t = new Date(Date.UTC((d||new Date()).getFullYear(), (d||new Date()).getMonth(), (d||new Date()).getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear(), wk = Math.ceil(((t - Date.UTC(y,0,1))/86400000 + 1)/7);
  return y+"-W"+String(wk).padStart(2,"0");
}
function castraObsIdent(){ try{ if(typeof castraAdoptIdentity==="function") castraAdoptIdentity(); }catch(e){} const id = (typeof BM_IDENT!=="undefined") ? BM_IDENT : null; return (id && id.klascode && id.leerlingcode) ? id : null; }
function castraObsKlas(){ const id = castraObsIdent(); return id ? String(id.klascode).toUpperCase() : ""; }
// Zaad: een week lang hetzelfde voor de hele klas.
function castraObsSeed(week, klas){ let h = 2166136261; const s = week+"|"+(klas||""); for(let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h>>>0; }
function castraObsOpen(){ return !!(CASTRA && ((typeof castraPMissionDone==="function" && castraPMissionDone(CASTRA_OBS.need)) || (typeof castraColoDev==="function" && castraColoDev()))); }
function castraObsMine(){ const o = CASTRA.obsidio, wk = castraObsWeek(); return (o && o.week===wk) ? o.best : null; }
function castraObsMission(week, klas){
  const seed = castraObsSeed(week, klas), m = castraColoMission(CASTRA_OBS.div, seed);
  m.id = "obsidio"; m.nm = "Obsidio"; m.nl = "De belegering van de week"; m.obsidio = true;
  return m;
}
function castraObsStart(){
  if(!castraObsOpen()) return;
  const week = castraObsWeek(), klas = castraObsKlas(), m = castraObsMission(week, klas);
  castraColoBegin(CASTRA_OBS.div, m.seed, m, null);
  if(CASTRA_B) CASTRA_B.obsidio = { week, klas };
}
// balk en bediening: de Colosseum-teksten aanpassen
const _castraBRenderHudObs0 = castraBRenderHud;
castraBRenderHud = function(){
  _castraBRenderHudObs0.apply(this, arguments);
  const B = CASTRA_B, h = el("cbHud"); if(!B || !B.obsidio || !h) return;
  const last = h.lastElementChild, mine = castraObsMine();
  if(last) last.innerHTML = `♾️ Obsidio ${esc(B.obsidio.week)}${mine ? " · jouw record deze week: golf "+mine.w : ""}`;
};
const _castraBRenderCtlObs0 = castraBRenderCtl;
castraBRenderCtl = function(){
  _castraBRenderCtlObs0.apply(this, arguments);
  const B = CASTRA_B, c = el("cbCtl"); if(!B || !B.obsidio || !c) return;
  const n = c.querySelector(".note"); if(n && !n._obs){ n._obs = 1; n.innerHTML = `♾️ <b>Obsidio</b>: deze week heeft je hele klas dezelfde golven. Ze komen vanzelf en worden steeds sterker. Houd je kamp zo lang mogelijk overeind; je beste run telt voor de ranglijst van je klas. Verplaats je soldaten gerust tijdens het gevecht.`; }
};
// einde van een run
function castraObsFinish(){
  const B = CASTRA_B, s = B.sim, box = el("cbResult"); clearInterval(B.timer);
  const wave = s.wave+1, kills = s.kills, week = B.obsidio.week, o = CASTRA.obsidio && CASTRA.obsidio.week===week ? CASTRA.obsidio : (CASTRA.obsidio = { week, best:null, runs:0 });
  const prev = o.best || { w:0, k:0 }, rec = wave > prev.w || (wave===prev.w && kills > prev.k);
  o.runs = (o.runs||0)+1; let gloria = 0;
  if(rec){ gloria = Math.max(1, Math.floor((wave - prev.w)/2)); o.best = { w:wave, k:kills }; CASTRA.res.gloria = (CASTRA.res.gloria||0) + gloria; }
  const lines = [], xp = Math.min(60, 2*wave);
  s.towers.forEach(t=>{
    if(String(t.sid).indexOf("hero_")===0){ const hh = castraHero(String(t.sid).slice(5)); if(hh){ hh.xp += xp; if(castraHeroLevelUp(hh)) lines.push(CASTRA_HERO_DATA[hh.id].nm); } return; }
    const sol = CASTRA.soldiers.find(x=>x.id===t.sid); if(!sol) return; sol.xp += xp; if(castraLevelUp(sol)) lines.push(castraSoldierName(sol));
  });
  castraSave(); if(typeof castraPxpAdd==="function") castraPxpAdd(Math.min(30, wave));
  const id = castraObsIdent(); if(rec && id) castraObsSubmit(week, id, wave, kills);
  if(typeof castraTDSync==="function") castraTDSync({ "obs/n":1, "obs/w":wave });
  box.innerHTML = `<div class="panel"><div style="font-size:22px;margin-bottom:6px">♾️ Obsidio — ${esc(week)}</div>
    <div style="font-size:18px">Bereikt: golf <b>${wave}</b> · ☠️ ${kills} vijanden verslagen</div>
    <div class="note" style="margin-top:6px">${rec ? `🏆 Nieuw weekrecord! +${gloria} roem${id ? " · staat op de ranglijst van je klas" : " · log in met je klascode om op de ranglijst te komen"}` : `Je record deze week: golf ${prev.w} (${prev.k} verslagen)`}</div>
    ${lines.length ? `<div class="note">⭐ ${esc(lines.join(", "))} → ${castraLaText("gradus")}</div>` : ""}
    <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap"><button class="btn btn-gold" style="min-height:44px" onclick="castraObsStart()">Nog een run</button>
      <button class="btn" style="min-height:44px" onclick="castraObsBoard()">🏆 Ranglijst</button>
      <button class="btn" style="min-height:44px" onclick="castraBExit()">${castraLaText("perge")}</button></div></div>`;
  box.scrollIntoView({ behavior:"smooth", block:"nearest" });
  el("cbCtl").innerHTML = "";
}
const _castraColoFinishObs0 = castraColoFinish;
castraColoFinish = function(){ if(CASTRA_B && CASTRA_B.obsidio) return castraObsFinish(); return _castraColoFinishObs0.apply(this, arguments); };
const _castraBExitObs0 = castraBExit;
castraBExit = function(){
  const B = CASTRA_B;
  if(B && B.obsidio){ clearInterval(B.timer); window.removeEventListener("resize", B.resizeFn); CASTRA_B = null; go("castraProelium"); return; }
  return _castraBExitObs0.apply(this, arguments);
};
/* ---------- ranglijst ---------- */
let CASTRA_OBS_BOARD = { week:null, klas:null, rows:null, state:"idle" };
function castraObsDb(){ return typeof castraLegioDb==="function" ? castraLegioDb() : null; }
function castraObsSubmit(week, id, w, k){
  const db = castraObsDb(); if(!db) return;
  const klas = String(id.klascode).toUpperCase(), lid = String(id.leerlingcode);
  try{ db.ref(CASTRA_OBS.path+"/"+klas+"/"+week+"/"+lid).set({ n:String(id.name||"?").slice(0,40), w, k, t:Date.now() }).then(()=>{ CASTRA_OBS_BOARD.state = "idle"; }).catch(()=>{}); }catch(e){}
}
function castraObsLoad(force){
  const klas = castraObsKlas(), week = castraObsWeek(), db = castraObsDb(), B = CASTRA_OBS_BOARD;
  if(!klas || !db){ B.state = "nologin"; return; }
  if(!force && B.state!=="idle" && B.week===week && B.klas===klas) return;
  Object.assign(B, { week, klas, state:"loading" });
  try{ db.ref(CASTRA_OBS.path+"/"+klas+"/"+week).once("value").then(s=>{ B.rows = castraObsRank(s.val()); B.state = "ready"; if(_screen==="castraObsidio") SCREENS.castraObsidio(); else if(_screen==="castraProelium") SCREENS.castraProelium(); })
      .catch(()=>{ B.state = "error"; if(_screen==="castraObsidio") SCREENS.castraObsidio(); }); }catch(e){ B.state = "error"; }
}
function castraObsRank(v){ return Object.entries(v||{}).filter(([,r])=>r && typeof r.w==="number").map(([lid,r])=>({ lid, n:String(r.n||"?"), w:r.w, k:r.k||0, t:r.t||0 })).sort((a,b)=>b.w-a.w || b.k-a.k || a.t-b.t); }
function castraObsBoard(){ if(CASTRA_B && CASTRA_B.obsidio){ clearInterval(CASTRA_B.timer); window.removeEventListener("resize", CASTRA_B.resizeFn); CASTRA_B = null; } go("castraObsidio"); }
function castraObsTable(rows, me, max){
  if(!rows || !rows.length) return `<div class="note">Nog niemand van je klas heeft deze week een run gespeeld. Wees de eerste!</div>`;
  return `<table class="bm-tbl" style="width:100%"><thead><tr><th>#</th><th>Naam</th><th>Golf</th><th>Verslagen</th></tr></thead><tbody>${rows.slice(0, max||50).map((r,i)=>`<tr style="${r.lid===me?"background:rgba(212,175,55,.2);font-weight:bold":""}"><td>${i===0?"🥇":i===1?"🥈":i===2?"🥉":i+1}</td><td>${esc(r.n)}</td><td>${r.w}</td><td>${r.k}</td></tr>`).join("")}</tbody></table>`;
}
SCREENS.castraObsidio = function(){
  if(!CASTRA) castraLoad();
  castraObsLoad(false);
  const B = CASTRA_OBS_BOARD, week = castraObsWeek(), mine = castraObsMine(), id = castraObsIdent();
  const body = B.state==="nologin" ? `<div class="note">Log in met je klascode en leerlingcode (via Meedoen of Battle Mode) om de ranglijst van je klas te zien en erop te komen. Spelen kan ook zonder.</div>`
    : B.state==="loading" ? `<div class="note">Laden…</div>` : B.state==="error" ? `<div class="note">De ranglijst kon niet geladen worden. <button class="btn" onclick="castraObsLoad(true)">Opnieuw</button></div>`
    : castraObsTable(B.rows, id && String(id.leerlingcode));
  H(brand(true)+`
  <div class="scrhead"><button class="back" onclick="go('castraProelium')">${iconSVG("shield",20,"currentColor")}</button><h2>♾️ ${castraLaHTML("Obsidio: quis diutissime resistit?", "De belegering: wie houdt het langst stand?", "obs_titel")}</h2></div>
  <div class="panel"><div style="font-size:15px">Week <b>${esc(week)}</b> · deze week heeft je hele klas dezelfde golven. Jouw record: <b>${mine ? "golf "+mine.w+" ("+mine.k+" verslagen)" : "nog geen run"}</b>.</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px"><button class="btn btn-gold" style="min-height:44px" onclick="castraObsStart()">♾️ Start een run</button>
      ${B.state!=="nologin" ? `<button class="btn" style="min-height:44px" onclick="castraObsLoad(true)">↻ Ververs</button>` : ""}<button class="btn" style="min-height:44px" onclick="go('castraProelium')">⚔️ Naar de missies</button></div></div>
  <div class="panel"><h3>🏆 Ranglijst van je klas</h3>${body}<div class="note" style="margin-top:6px">Elke maandag begint een nieuwe week met nieuwe golven. Soldaten en helden tellen hoogstens op level ${CASTRA_OBS.div}; je mag hoogstens ${CASTRA_COLO.cap[CASTRA_OBS.div]} soldaten neerzetten.</div></div>
  ${foot()}`);
};
// kaart in de missielijst (boven het Colosseum)
function castraObsCard(){
  if(!castraObsOpen()) return "";
  castraObsLoad(false);
  const mine = castraObsMine(), B = CASTRA_OBS_BOARD, top = B.state==="ready" && B.rows && B.rows.length ? B.rows[0] : null;
  return `<div class="panel" style="border:2px solid #8a6d2f;background:linear-gradient(rgba(120,90,40,.18),rgba(0,0,0,0))"><h3>♾️ Obsidio <small>· de belegering van de week (${esc(castraObsWeek())})</small></h3>
    <div class="note">Eindeloze golven, voor je hele klas dezelfde. Jouw record: <b>${mine ? "golf "+mine.w : "—"}</b>${top ? ` · koploper: <b>${esc(top.n)}</b> (golf ${top.w})` : ""}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn btn-gold" style="min-height:44px" onclick="castraObsStart()">♾️ Start een run</button><button class="btn" style="min-height:44px" onclick="castraObsBoard()">🏆 Ranglijst</button></div></div>`;
}
if(typeof castraColoCard==="function"){
  const _castraColoCardObs0 = castraColoCard;
  castraColoCard = function(){ return castraObsCard() + _castraColoCardObs0.apply(this, arguments); };
}
Object.assign(CASTRA_GLOSS, { "obsidio":"belegering", "quis":"wie", "diutissime":"het langst", "resistit":"houdt stand" });
