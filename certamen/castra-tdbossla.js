/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: BAZEN SPREKEN LATIJN (Dux loquitur)
   ----------------------------------------------------------------------------
   Elke baas (CASTRA_P_BOSS.list) zegt iets in het Latijn als hij komt, als hij hulp roept en als hij woest wordt. Er verschijnt
   een tekstballon bovenaan de kaart met zijn woorden (tikbaar) en de vraag "Wat zegt hij?" met drie Nederlandse keuzes. Het
   gevecht loopt door. Goed = een bonus: één extra bevel-energie (⚡, als je bevelen hebt), anders 10 goud. Je hebt tot de
   volgende uitspraak of 25 seconden; daarna verdwijnt de ballon. De ballon komt pas als de grote melding van de baas weg is (3,6 s). De foute keuzes zijn uitspraken van andere bazen op hetzelfde
   moment (zelfde soort zin). Meetpunt per klas: bossla/ok, bossla/bad (castra-metrics.js). Laadt NA castra-tdexp.js.
   ============================================================================ */
const CASTRA_BOSSLA = { secs:25, gold:10, delay:3600,
  say:{
    m3:  { adest:["Ego sum Turnus, rex Rutulorum! Lavinia mea est!", "Ik ben Turnus, koning van de Rutuliërs! Lavinia is van mij!"],
           vocat:["Rutuli, venite! Adiuvate me!", "Rutuliërs, kom! Help mij!"],
           furit:["Numquam cedo! Aeneas me non vincet!", "Ik geef nooit op! Aeneas zal mij niet verslaan!"] },
    ro2: { adest:["Ego sum Spartacus! Servi liberi erunt!", "Ik ben Spartacus! De slaven zullen vrij zijn!"],
           vocat:["Gladiatores, ad arma!", "Gladiatoren, te wapen!"],
           furit:["Libertas aut mors!", "Vrijheid of de dood!"] },
    ga2: { adest:["Ego sum Vercingetorix, rex Gallorum!", "Ik ben Vercingetorix, de koning van de Galliërs!"],
           vocat:["Galli, pugnate pro patria!", "Galliërs, vecht voor het vaderland!"],
           furit:["Alesia numquam cadet!", "Alesia zal nooit vallen!"] },
    gm2: { adest:["Romani in silvis nostris pereunt!", "De Romeinen komen om in onze bossen!"],
           vocat:["Germani, ex silvis venite!", "Germanen, kom uit de bossen!"],
           furit:["Varum vici, vos quoque vincam!", "Ik heb Varus verslagen, jullie zal ik ook verslaan!"] },
    g2:  { adest:["Ego sum Polyphemus! Nemo me vincit!", "Ik ben Polyphemus! Niemand verslaat mij!"],
           vocat:["Fratres Cyclopes, venite!", "Broeders cyclopen, kom!"],
           furit:["Oculus meus! Nemo me laesit!", "Mijn oog! Niemand heeft mij verwond!"] },
    la2: { adest:["Spartani numquam fugiunt!", "Spartanen vluchten nooit!"],
           vocat:["Spartani, ad me!", "Spartanen, naar mij toe!"],
           furit:["Aut cum scuto aut in scuto!", "Met je schild of op je schild!"] },
    t2:  { adest:["Ego sum Hector, Priami filius!", "Ik ben Hector, de zoon van Priamus!"],
           vocat:["Troiani, defendite muros!", "Trojanen, verdedig de muren!"],
           furit:["Pro Troia et pro Andromacha!", "Voor Troje en voor Andromache!"] },
    th2: { adest:["Ego sum Hippolyte, regina Amazonum!", "Ik ben Hippolyte, de koningin van de Amazones!"],
           vocat:["Amazones, equos conscendite!", "Amazones, stijg op jullie paarden!"],
           furit:["Cingulum meum numquam habebitis!", "Mijn gordel zullen jullie nooit krijgen!"] },
    pe2: { adest:["Ego sum Xerxes, rex regum!", "Ik ben Xerxes, de koning der koningen!"],
           vocat:["Immortales, venite!", "Onsterfelijken, kom!"],
           furit:["Sagittae nostrae solem obscurabunt!", "Onze pijlen zullen de zon verduisteren!"] },
    ae2: { adest:["Quis somnum meum turbat?", "Wie verstoort mijn slaap?"],
           vocat:["Servi mei, surgite!", "Mijn dienaren, sta op!"],
           furit:["Maledictio pharaonis vos capiet!", "De vloek van de farao zal jullie grijpen!"] },
    af2: { adest:["Ego sum Hannibal! Alpes superavi!", "Ik ben Hannibal! Ik ben over de Alpen getrokken!"],
           vocat:["Elephanti, procedite!", "Olifanten, vooruit!"],
           furit:["Aut viam inveniam aut faciam!", "Ik zal een weg vinden, of ik maak er een!"] },
  } };
// De uitspraak en drie keuzes (de foute: andere bazen, zelfde moment).
function castraBossLaMake(id, kind, rnd){
  const R = rnd || Math.random, S = CASTRA_BOSSLA.say[id] && CASTRA_BOSSLA.say[id][kind]; if(!S) return null;
  const pool = Object.keys(CASTRA_BOSSLA.say).filter(k=>k!==id).map(k=>CASTRA_BOSSLA.say[k][kind][1]), wrong = [];
  while(wrong.length < 2 && pool.length){ const x = pool.splice(Math.floor(R()*pool.length),1)[0]; if(x!==S[1]) wrong.push(x); }
  const opts = [S[1]].concat(wrong), order = opts.map((o,i)=>i).sort(()=>R()-0.5);
  return { id, kind, la:S[0], nl:S[1], opts:order.map(i=>opts[i]), ans:order.indexOf(0), picked:null };
}
function castraBossLaCss(){
  if(document.getElementById("castraBossLaCss")) return;
  const st = document.createElement("style"); st.id = "castraBossLaCss"; st.textContent = `
#cbBossSay{position:absolute;left:50%;top:58px;transform:translateX(-50%);z-index:9;width:min(480px,92%);padding:8px 10px;border-radius:12px;background:rgba(244,232,200,.96);color:#2b1d0e;border:2px solid #a3261c;box-shadow:0 4px 16px rgba(0,0,0,.6);font-family:Palatino,serif}
#cbBossSay:before{content:"";position:absolute;top:-10px;left:50%;margin-left:-8px;border:8px solid transparent;border-bottom-color:#a3261c;border-top:0}
#cbBossSay .q{font-size:13px;margin:4px 0 2px}#cbBossSay .la{font-size:18px;font-style:italic}
#cbBossSay button.o{display:block;width:100%;text-align:left;margin:3px 0;min-height:36px;padding:3px 8px;border-radius:8px;border:1px solid #8a6d2f;background:#fffaf0;color:#2b1d0e;font-family:inherit;font-size:14px;cursor:pointer}
#cbBossSay .x{position:absolute;right:4px;top:2px;border:0;background:none;font-size:16px;cursor:pointer;color:#6b4a22}
#cbBossSay .t{height:3px;background:#a3261c;border-radius:2px;margin-top:5px;transition:width 1s linear}`;
  document.head.appendChild(st);
}
function castraBossLaShow(kind){
  const B = CASTRA_B; if(!B || !B.sim) return; const it = castraBossLaMake(B.sim.mission.id, kind); if(!it) return;
  it.showAt = Date.now() + CASTRA_BOSSLA.delay; it.until = it.showAt + CASTRA_BOSSLA.secs*1000; B.bossLa = it; castraBossLaRender(true);   // na de grote melding (castra-tdboss.js)
}
function castraBossLaWords(la){ return la.split(/(\s+)/).map(p=>!p.trim() ? p : `<span class="cl-w" data-w="${esc(castraNorm(p))}" onclick="castraTapWord(event,this)" style="cursor:pointer;border-bottom:1px dotted #8a6d2f">${esc(p)}</span>`).join(""); }
function castraBossLaRender(force){
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null, wrap = el("cbWrap"); if(!B || !wrap) return;
  let box = document.getElementById("cbBossSay"); const it = B.bossLa;
  if(!it || B.sim.over || Date.now() > it.until){ if(box) box.remove(); if(it && it.picked===null && !B.sim.over && typeof castraTDSync==="function"){ castraTDSync({ "bossla/miss":1 }); } if(it) B.bossLa = null; return; }
  if(it.showAt && Date.now() < it.showAt){ if(box) box.remove(); return; }
  castraBossLaCss();
  if(!box){ box = document.createElement("div"); box.id = "cbBossSay"; wrap.appendChild(box); force = true; }
  const left = Math.max(0, Math.min(1, (it.until - Date.now())/(CASTRA_BOSSLA.secs*1000)));
  if(!force){ const t = box.querySelector(".t"); if(t) t.style.width = Math.round(100*left)+"%"; return; }
  const D = typeof castraPBossOf==="function" ? castraPBossOf(B.sim.mission) : null, done = it.picked!==null, ok = done && it.picked===it.ans;
  box.innerHTML = `<button class="x" onclick="castraBossLaClose()" title="Sluiten">✕</button>
    <div class="la">👑 <b>${esc(D ? D.la : "Dux")}:</b> "${castraBossLaWords(it.la)}"</div>
    ${done ? `<div class="q">${ok ? "Recte! "+esc(it.reward) : "Niet helemaal."} <i>${esc(it.nl)}</i></div>`
      : `<div class="q">Wat zegt hij? <small>(goed = ${B.sim.cmdOn ? "⚡ +1 bevel" : "🪙 +"+CASTRA_BOSSLA.gold})</small></div>${it.opts.map((o,k)=>`<button class="o" onclick="castraBossLaPick(${k})">${esc(o)}</button>`).join("")}`}
    <div class="t" style="width:${Math.round(100*left)}%"></div>`;
}
function castraBossLaPick(k){
  const B = CASTRA_B, it = B && B.bossLa; if(!it || it.picked!==null) return;
  it.picked = k; const ok = k===it.ans, st = B.bossLaStat || (B.bossLaStat = { n:0, good:0 }); st.n++;
  if(ok){ st.good++;
    if(B.sim.cmdOn){ B.sim.energy = Math.min(CASTRA_P_CMD.energyMax, (B.sim.energy||0) + 1); it.reward = "⚡ +1 bevel."; if(typeof castraBRenderCmd==="function") castraBRenderCmd(); }
    else { B.sim.aurum = (B.sim.aurum||0) + CASTRA_BOSSLA.gold; it.reward = "🪙 +"+CASTRA_BOSSLA.gold+" goud."; castraBRenderHud(); }
    try{ if(typeof castraMasterXp==="function") castraMasterXp(1, 0, "Dux loquitur"); }catch(e){} }
  if(typeof castraTDSync==="function") castraTDSync({ ["bossla/"+(ok ? "ok" : "bad")]:1 });
  if(typeof castraTdSfx==="function") castraTdSfx(ok ? "coin" : "nope");
  it.until = Math.min(it.until, Date.now() + 4000);    // na het antwoord nog even de vertaling
  castraBossLaRender(true);
}
function castraBossLaClose(){ const B = CASTRA_B; if(B && B.bossLa) B.bossLa.until = 0; castraBossLaRender(true); }
const _castraPStepBossLa0 = castraPStep;
castraPStep = function(sim){
  _castraPStepBossLa0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim || !sim.bossOn) return;
  sim.events.forEach(ev=>{ if(ev.k==="boss") castraBossLaShow("adest"); else if(ev.k==="bossPhase") castraBossLaShow(ev.kind); });
};
const _castraBDrawUnitsBossLa0 = castraBDrawUnits;
castraBDrawUnits = function(){ _castraBDrawUnitsBossLa0.apply(this, arguments); castraBossLaRender(false); };
if(typeof castraBReportHTML==="function"){
  const _castraBReportHTMLBossLa0 = castraBReportHTML;
  castraBReportHTML = function(B){
    const out = _castraBReportHTMLBossLa0.apply(this, arguments), st = B && B.bossLaStat;
    if(!st || !st.n || typeof out!=="string") return out;
    return out.replace("📊 Gevechtsrapport</h3>", `📊 Gevechtsrapport</h3><div class="note" style="text-align:center">👑 De baas verstaan: ${st.good} van ${st.n}</div>`);
  };
}
Object.assign(CASTRA_GLOSS, { "adiuvate":"helpen jullie!", "alpes":"de Alpen", "aut":"of", "cadet":"zal vallen", "capiet":"zal grijpen", "cedo":"ik geef op, ik wijk", "cingulum":"gordel", "conscendite":"stijg op!",
  "defendite":"verdedig!", "equos":"paarden (4e naamval mv.)", "erunt":"zullen zijn", "faciam":"ik zal maken", "fugiunt":"vluchten", "galli":"Galliërs", "habebitis":"jullie zullen hebben", "inveniam":"ik zal vinden",
  "laesit":"heeft verwond", "lavinia":"Lavinia", "liberi":"vrij (mv.)", "libertas":"vrijheid", "maledictio":"vloek", "mors":"dood", "nostrae":"onze", "nostris":"onze (6e naamval mv.)", "obscurabunt":"zullen verduisteren",
  "pereunt":"komen om", "priami":"van Priamus", "procedite":"ga vooruit!", "pugnate":"vecht!", "regum":"der koningen", "rutuli":"Rutuliërs", "rutulorum":"van de Rutuliërs", "scuto":"schild (6e naamval)",
  "servi":"slaven, dienaren", "solem":"zon (4e naamval)", "somnum":"slaap (4e naamval)", "spartani":"Spartanen", "superavi":"ik ben overgetrokken, ik heb overwonnen", "surgite":"sta op!", "turbat":"verstoort",
  "varum":"Varus (4e naamval)", "venite":"kom!", "vincam":"ik zal verslaan", "vincet":"zal verslaan", "vos":"jullie", "loquitur":"spreekt" });