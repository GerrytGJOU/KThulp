/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: DE WOORDENLIJST VAN DE DOCENT IN DE GOUDVRAAG (Quaestio aurea)
   ----------------------------------------------------------------------------
   Een ingelogde leerling krijgt in de goudvraag tussen de golven (castra-tdlatin.js) ook woorden uit de Latijnse lijsten die
   zijn docent met de klas deelt (Certamen → eigen woordenlijsten, "delen met mijn klassen"; zelfde pad als Ludus:
   klascodes/{KLAS}/wordlists, gelezen met FBNet.getSharedWordlists). Ongeveer de helft van de vragen komt dan uit de nieuwste
   gedeelde lijst (bijgewerkt = updatedAt; met minder dan 5 woorden: alle gedeelde lijsten samen), met een label met de naam
   van de lijst. De lijsten worden lokaal bewaard per klas (castra_tlists_v1), zodat het ook offline werkt; ophalen gebeurt
   op de achtergrond bij de start van een missie, hoogstens eens per 10 minuten. Laadt NA castra-tdlatin.js.
   ============================================================================ */
const CASTRA_TL = { key:"castra_tlists_v1", share:0.5, minWords:5, refreshMs:10*60*1000 };
let CASTRA_TL_BUSY = false;
function castraTlKlas(){ try{ return (typeof BM_IDENT!=="undefined" && BM_IDENT && BM_IDENT.klascode) ? String(BM_IDENT.klascode).toUpperCase() : ""; }catch(e){ return ""; } }
function castraTlCache(){ try{ const c = JSON.parse(localStorage.getItem(CASTRA_TL.key)||"null"); return (c && c.klas===castraTlKlas()) ? c : null; }catch(e){ return null; } }
// Ruwe Firebase-gegevens → [{ id, name, at, words:[{la,nl,pos}] }], alleen Latijn, nieuwste eerst.
function castraTlParse(v){
  return Object.entries(v||{}).filter(([,l])=>l && l.lang==="la").map(([id,l])=>{
    const raw = Array.isArray(l.words) ? l.words : Object.values(l.words||{});
    const words = raw.filter(w=>w && w.la && w.nl).map(w=>({ la:String(w.la).split(/[,(]/)[0].trim(), nl:castraLqClean(w.nl), pos:w.pos||"" })).filter(w=>w.la && w.nl);
    return { id, name:String(l.name||"Lijst").slice(0,60), at:l.updatedAt||l.createdAt||0, words };
  }).filter(l=>l.words.length).sort((a,b)=>b.at-a.at);
}
function castraTlRefresh(force){
  const klas = castraTlKlas(); if(!klas || CASTRA_TL_BUSY || typeof FBNet==="undefined" || !FBNet.getSharedWordlists) return;
  const c = castraTlCache(); if(!force && c && Date.now()-(c.t||0) < CASTRA_TL.refreshMs) return;
  CASTRA_TL_BUSY = true;
  try{
    FBNet.getSharedWordlists(klas).then(v=>{ CASTRA_TL_BUSY = false;
      try{ localStorage.setItem(CASTRA_TL.key, JSON.stringify({ klas, t:Date.now(), lists:castraTlParse(v) })); }catch(e){} })
    .catch(()=>{ CASTRA_TL_BUSY = false; });
  }catch(e){ CASTRA_TL_BUSY = false; }
}
// De woorden voor de goudvraag: de nieuwste lijst, of alle lijsten samen als die te kort is.
function castraTlPool(){
  const c = castraTlCache(); if(!c || !c.lists || !c.lists.length) return null;
  let words = c.lists[0].words.map(w=>Object.assign({ src:c.lists[0].name }, w));
  if(words.length < CASTRA_TL.minWords){ const seen = {}; words = [];
    c.lists.forEach(l=>l.words.forEach(w=>{ if(!seen[w.la]){ seen[w.la] = 1; words.push(Object.assign({ src:l.name }, w)); } })); }
  return words.length >= CASTRA_TL.minWords ? words : null;
}
// In de goudvraag: ongeveer de helft van de vragen uit de docentenlijst (de lastige woorden van de speler gaan nog steeds voor).
let CASTRA_TL_NEXT = false;
const _castraLqPoolTl0 = castraLqPool;
castraLqPool = function(tier){
  if(CASTRA_TL_NEXT){ const p = castraTlPool(); if(p) return p; }
  return _castraLqPoolTl0.apply(this, arguments);
};
const _castraLqMakeTl0 = castraLqMake;
castraLqMake = function(B){
  CASTRA_TL_NEXT = !!castraTlPool() && Math.random() < CASTRA_TL.share;
  let it = null;
  try{ it = _castraLqMakeTl0.apply(this, arguments); } finally { const used = CASTRA_TL_NEXT; CASTRA_TL_NEXT = false;
    if(it && used){ const p = castraTlPool() || [], w = p.find(x=>x.la===it.la); if(w){ it.src = w.src; const st = B.lqTl || (B.lqTl = { n:0 }); st.n++; } } }
  return it;
};
const _castraLqHTMLTl0 = castraLqHTML;
castraLqHTML = function(B){
  const h = _castraLqHTMLTl0.apply(this, arguments);
  if(!B || !B.lq || !B.lq.src) return h;
  return h.replace("🎓 <b>Quaestio aurea</b>", `🎓 <b>Quaestio aurea</b> <span style="display:inline-block;padding:0 7px;border-radius:8px;border:1px solid #8a6d2f;background:rgba(212,175,55,.18);font-size:12px">📜 ${esc(B.lq.src)}</span>`);
};
const _castraBStartTl0 = castraBStart;
castraBStart = function(){ _castraBStartTl0.apply(this, arguments); castraTlRefresh(false); };
// het gevechtsrapport noemt hoeveel vragen uit de lijst van de docent kwamen
if(typeof castraBReportHTML==="function"){
  const _castraBReportHTMLTl0 = castraBReportHTML;
  castraBReportHTML = function(B){
    const out = _castraBReportHTMLTl0.apply(this, arguments);
    if(!B || !B.lqTl || !B.lqTl.n || typeof out!=="string") return out;
    return out.replace(/(🎓 Latijn: [^<]*)/, "$1 · 📜 "+B.lqTl.n+" uit de lijst van je docent");
  };
}