/* ============================================================================
   CASTRA HEROUM — PROELIUM: VIJANDROLLEN, MISSIEREGELS (EDICTA) EN EXTRA KAARTEN
   ----------------------------------------------------------------------------
   Vier vijandrollen (naast de gewone soldaatvormen) die de speler dwingen zijn
   opstelling aan te passen; ze komen pas in latere missies:
     velox      snelle verkenner (veel sneller, weinig levenspunten)         vanaf m2
     gravis     zware krijger (langzaam, veel levenspunten, 20% pantser)     vanaf ro1
     scutarius  schilddrager (naburige vijanden krijgen 35% minder schade)   vanaf gm1
     medicus    genezer (herstelt naburige vijanden)                         vanaf g1
   Boogschutters mikken eerst op genezers en schilddragers (castra-proelium.js).
   Missieregels ("edicta", vanaf ro2): een of twee regels per missie die het gevecht
   veranderen (nacht, wind, regen, smalle linie, geen helden, ...). Zodra een rol of
   regel voor het eerst in beeld komt, pauzeert het spel met een korte uitleg tot de
   speler op "Intellexi" tikt (CASTRA.seenTD). Extra kaartlayouts c t/m h, ook met
   twee banen (vijanden verdelen zich om en om). De simulatie blijft deterministisch.
   Laadt NA castra-legio.js (of in elk geval na castra-battle.js).
   ============================================================================ */

/* ---------- rollen ---------- */
const CASTRA_P_ROLES = {
  velox:     { icon:"🏃", la:"Velox",     nl:"Snelle verkenner", hp:0.55, spd:1.6,  red:0,  leak:0, prio:0, frac:0.5,  maxk:4,
               ex:{ la:"Hostis celer est. Cito currit, sed infirmus est.", nl:"Een snelle vijand. Hij rent veel sneller dan de rest, maar heeft weinig levenspunten.",
                    tip:"Tip: boogschutters en soldaten met een vertragende arte pakken hem het best aan." } },
  gravis:    { icon:"💪", la:"Gravis",    nl:"Zware krijger",    hp:1.8,  spd:0.8,  red:20, leak:1, prio:0, frac:0.4,  maxk:3,
               ex:{ la:"Hostis gravis est. Tardus est, sed fortis.", nl:"Een zware krijger: langzaam, veel levenspunten en een pantser (jouw schade is 20% lager). Breekt hij door, dan kost dat 2 levens in plaats van 1.",
                    tip:"Tip: laat sterke soldaten dichtbij elkaar schieten; zwakke aanvallers richten weinig uit." } },
  scutarius: { icon:"🔰", la:"Scutarius", nl:"Schilddrager",     hp:1.3,  spd:0.95, red:0,  leak:0, prio:1, frac:0.25, maxk:2, radius:1700, prot:35,
               ex:{ la:"Scutarius socios tegit.", nl:"Een schilddrager: vijanden in zijn buurt krijgen 35% minder schade.",
                    tip:"Tip: boogschutters schieten eerst op schilddragers en genezers. Ruim hem snel op." } },
  medicus:   { icon:"⚕️", la:"Medicus",   nl:"Genezer",          hp:0.8,  spd:0.95, red:0,  leak:0, prio:2, frac:0.2,  maxk:2, radius:1800, heal:6, every:40, cap:60,
               ex:{ la:"Medicus socios sanat.", nl:"Een genezer: elke 2 seconden herstelt hij 6% van de levenspunten van vijanden in zijn buurt (een vijand kan zo in totaal maximaal 60% van zijn levenspunten terugkrijgen).",
                    tip:"Tip: boogschutters mikken eerst op genezers. Breng de genezer snel uit het spel, anders duurt het gevecht eindeloos." } },
};

/* ---------- missieregels ---------- */
const CASTRA_EDICTA = {
  ventus: { icon:"💨", la:"Ventus",         nl:"Wind",          ex:{ la:"Ventus flat. Hostes celeriores sunt.", nl:"Het waait hard: alle vijanden lopen 15% sneller." }, mods:{ spd:1.15 } },
  nox:    { icon:"🌙", la:"Nox",            nl:"Nacht",         ex:{ la:"Nox est. Milites minus vident.", nl:"Het is nacht: je soldaten hebben 25% minder bereik." }, mods:{ rng:0.75 } },
  pluvia: { icon:"🌧️", la:"Pluvia",         nl:"Regen",         ex:{ la:"Pluvia cadit. Arcus madidi sunt.", nl:"Het regent: boogschutters doen 30% minder schade." }, type:{ rng:-30 } },
  aestus: { icon:"☀️", la:"Aestus",         nl:"Hitte",         ex:{ la:"Aestus magnus est. Equites fessi sunt.", nl:"Het is erg heet: cavalerie doet 30% minder schade." }, type:{ cav:-30 } },
  frigus: { icon:"❄️", la:"Frigus",         nl:"Kou",           ex:{ la:"Frigus est. Milites lentius pugnant.", nl:"Het is koud: al je soldaten schieten 20% langzamer." }, mods:{ cd:1.2 } },
  acies:  { icon:"⚔️", la:"Acies angusta",  nl:"Smalle linie",  ex:{ la:"Acies angusta est. Quinque milites sufficiunt.", nl:"De linie is smal: je mag maximaal 5 soldaten plaatsen." }, cap:5 },
  sine_h: { icon:"🚫", la:"Sine heroibus",  nl:"Geen helden",   ex:{ la:"Heroes hodie non pugnant.", nl:"Helden mogen deze missie niet meedoen." }, banHero:true },
  sine_s: { icon:"🏹", la:"Sine sagittariis", nl:"Geen boogschutters", ex:{ la:"Sagittarii hodie non pugnant.", nl:"Boogschutters mogen deze missie niet meedoen." }, banTypes:["rng"] },
  sine_d: { icon:"🎁", la:"Sine donis",     nl:"Geen gunsten",  ex:{ la:"Hodie dona non sunt.", nl:"Na een golf krijg je geen gunst om uit te kiezen." }, noDona:true },
};
// Samengevoegde invloed van de regels van een missie (ook voor de balansproef in tools/castra-balance-td.js).
function castraEdictSimSetup(m){
  const out = { mods:{}, cap:99, banTypes:[], banHero:false, noDona:false };
  (m.edicta||[]).forEach(id=>{
    const E = CASTRA_EDICTA[id]; if(!E) return;
    if(E.mods) Object.keys(E.mods).forEach(k=>{ out.mods[k] = (out.mods[k]||1)*E.mods[k]; });
    if(E.type){ out.mods.type = out.mods.type || {}; Object.keys(E.type).forEach(t=>{ out.mods.type[t] = (out.mods.type[t]||0)+E.type[t]; }); }
    if(E.cap) out.cap = Math.min(out.cap, E.cap);
    if(E.banTypes) out.banTypes = out.banTypes.concat(E.banTypes);
    if(E.banHero) out.banHero = true;
    if(E.noDona) out.noDona = true;
  });
  return out;
}
function castraEdictApply(B){
  const ed = castraEdictSimSetup(B.mission); B.ed = ed;
  const m = B.sim.mods; m.type = m.type || {};
  Object.keys(ed.mods).forEach(k=>{ if(k==="type") Object.keys(ed.mods.type).forEach(t=>{ m.type[t] = (m.type[t]||0)+ed.mods.type[t]; }); else m[k] = Math.round(m[k]*ed.mods[k]*1000)/1000; });
}
function castraBBanned(s){
  const B = CASTRA_B; if(!B || !B.ed) return false;
  const ty = s.hero ? CASTRA_HERO_DATA[s.h.id].type : s.dux ? "inf" : castraLine(s.line).type;
  if(s.hero && B.ed.banHero) return true;
  return B.ed.banTypes.indexOf(ty)>=0;
}
function castraEdictChips(m){
  const l = (m.edicta||[]).map(id=>CASTRA_EDICTA[id]).filter(Boolean);
  if(!l.length) return "";
  return `<div style="font-size:13px;margin:2px 0 6px">${l.map(E=>`<span title="${esc(E.ex.nl)}" style="display:inline-block;margin:2px 6px 2px 0;padding:1px 8px;border:1px solid var(--hi-dim,#8a6d2f);border-radius:10px;background:rgba(212,175,55,.12)">${E.icon} ${esc(E.la)}</span>`).join("")}</div>`;
}

/* ---------- uitleg bij eerste verschijning (pauzeert het gevecht) ---------- */
function castraTDSeen(){ return CASTRA.seenTD || (CASTRA.seenTD = {}); }
function castraIntroData(it){ return it.k==="hostis" ? { icon:"⚔️", la:it.id, nl:"", ex:{ la:"", nl:"" } } : it.k==="role" ? CASTRA_P_ROLES[it.id] : it.k==="edict" ? CASTRA_EDICTA[it.id] : it.k==="syn" ? CASTRA_P_SYNINFO[it.id] : it.k==="via" ? CASTRA_P_VIAINFO[it.id] : CASTRA_P_CMDINFO[it.id]; }
function castraBIntroStart(){
  const B = CASTRA_B; if(!B || B.legio || B.endless) return;
  B.introQ = B.introQ || [];
  if(B.sim.cmdOn && !castraTDSeen()["c:cmd"]) B.introQ.push({ k:"cmd", id:"cmd" });
  (B.mission.edicta||[]).forEach(id=>{ if(!castraTDSeen()["e:"+id]) B.introQ.push({ k:"edict", id }); });
  castraViaIntroIds(B).forEach(id=>{ if(!castraTDSeen()["v:"+id]) B.introQ.push({ k:"via", id }); });
  if(B.introQ.length){ B.paused = true; castraBIntroNext(); }
}
function castraBIntroRole(role){
  const B = CASTRA_B; if(!B || B.legio || B.endless || castraTDSeen()["r:"+role]) return false;
  if(B.introQ && B.introQ.some(x=>x.k==="role" && x.id===role)) { B.paused = true; return true; }
  (B.introQ = B.introQ || []).push({ k:"role", id:role }); B.paused = true;
  if(!document.getElementById("cbIntro")) castraBIntroNext();
  return true;
}
function castraBIntroNext(){
  const B = CASTRA_B; if(!B) return;
  const items = (B.introQ||[]).splice(0);          // alles wat nog wacht in één venster
  if(!items.length){ B.paused = false; const o = document.getElementById("cbIntro"); if(o) o.remove(); return; }
  castraBIntroShow(items, true, items);
}
function castraBIntroShow(items, mark, cur){
  let o = document.getElementById("cbIntro"); if(o) o.remove();
  o = document.createElement("div"); o.id = "cbIntro";
  o.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:100000;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:16px";
  const card = it=>{
    if(it.k==="hostis" && typeof castraHostisCard==="function") return castraHostisCard(it, items.length>1);   // vijandkaartje (castra-hostes.js)
    const D = castraIntroData(it);
    if(it.k==="role" && mark && typeof castraClueCard==="function"){ const c = castraClueCard(it, D, items.length===1); if(c) return c; }   // Latijn eerst, dan vraag, dan uitleg (castra-clue.js)
    return `<div style="margin:8px 0;padding-bottom:6px;${items.length>1?"border-bottom:1px solid rgba(138,109,47,.4)":""}">
      <div style="font-size:20px;font-weight:bold;margin-bottom:4px">${D.icon} ${esc(D.la)} <small style="font-weight:normal;opacity:.75">— ${esc(D.nl)}</small></div>
      <div style="font-size:18px">${castraLaHTML(D.ex.la, D.ex.nl, "intro_"+it.k+"_"+it.id)}</div>
      <div style="font-size:15px;margin-top:6px">${esc(D.ex.nl)}</div>
      ${D.ex.tip?`<div style="font-size:14px;margin-top:6px;opacity:.9">${esc(D.ex.tip)}</div>`:""}</div>`;
  };
  const kinds = {}; items.forEach(i=>{ kinds[i.k] = 1; if(i.k==="via" && (i.id==="volans" || i.id==="dux" || i.id==="mare")) kinds.nieuw = 1; }); const one = Object.keys(kinds).length===1 ? items[0].k : null;   // vliegers en bazen (castra-tdboss.js) zijn geen "wegen"
  const title = mark ? (one ? ({ role:"Nieuwe vijand!", hostis:"Hostis novus! · Nieuwe vijand", edict:"Nieuwe regel voor deze missie!", syn:"Nieuwe synergie!", cmd:"Bevelen!", via:"Nieuwe wegen!" })[one] : "Nieuw in dit gevecht") : "Vijanden, regels en synergieën";
  o.innerHTML = `<div style="max-width:520px;width:100%;max-height:90vh;overflow:auto;background:var(--parch,#f1e6c4);color:var(--parch-ink,#2b1d0e);border:3px solid var(--hi-dim,#8a6d2f);border-radius:14px;padding:16px 18px;box-shadow:0 8px 30px rgba(0,0,0,.6)">
    <div style="font-size:13px;letter-spacing:.06em;text-transform:uppercase;opacity:.7">${title}</div>${items.map(card).join("")}
    <button class="btn btn-gold" style="min-height:48px;margin-top:8px;width:100%;font-size:18px" onclick="castraBIntroClose(${mark?"true":"false"})">Intellexi <small>(begrepen)</small></button></div>`;
  document.body.appendChild(o);
  o._cur = cur || null;
}
function castraBIntroClose(mark){
  const o = document.getElementById("cbIntro"), cur = o && o._cur;
  if(o) o.remove();
  if(mark && cur){ (Array.isArray(cur)?cur:[cur]).forEach(it=>{ castraTDSeen()[({ role:"r:", hostis:"h:", edict:"e:", syn:"s:", cmd:"c:", via:"v:" })[it.k]+it.id] = 1; }); castraSave(); }
  if(mark) castraBIntroNext();
}
// Overzicht van alle rollen en regels in de lopende missie (knop ⓘ).
function castraBInfo(){
  const B = CASTRA_B; if(!B) return;
  const roles = {}; B.mission.waves.forEach(w=>w.forEach(g=>{ if(g.role) roles[g.role] = 1; }));
  const lines = {}; B.mission.waves.forEach(w=>w.forEach(g=>{ lines[g.line] = 1; }));
  const items = (typeof castraHostisCard==="function" ? Object.keys(lines).map(id=>({ k:"hostis", id })) : []).concat(Object.keys(roles).map(id=>({ k:"role", id }))).concat((B.mission.edicta||[]).map(id=>({ k:"edict", id })))
    .concat(Object.keys(CASTRA_P_SYNINFO).map(id=>({ k:"syn", id }))).concat(B.sim.cmdOn ? [ { k:"cmd", id:"cmd" } ] : []).concat(castraViaIntroIds(B).map(id=>({ k:"via", id })));
  castraBIntroShow(items, false, null);
}

/* ---------- poorten en splitsingen (simulatie: castra-proelium.js, weergave: castra-tdvia.js) ---------- */
const CASTRA_P_VIAINFO = {
  porta: { icon:"🚩", la:"Portae", nl:"Poorten",
           ex:{ la:"Hostes non semper per eandem portam veniunt.", nl:"De vijanden komen niet altijd door dezelfde poort. In de pauze zie je bij de rode vlag waar de volgende golf binnenkomt. De laatste golf komt door alle poorten tegelijk.",
                tip:"Tip: tussen twee golven kun je soldaten terugnemen en opnieuw neerzetten, dicht bij de poort die open gaat." } },
  furca: { icon:"🐎", la:"Via lata", nl:"De brede omweg",
           ex:{ la:"Equites viam latam petunt, pedites viam brevem.", nl:"Het pad splitst zich. Ruiters en snelle vijanden nemen de brede omweg (🐎), alle andere vijanden de korte weg (⚔️).",
                tip:"Tip: kijk welke vijanden er komen. Veel ruiters? Zet dan ook soldaten langs de omweg." } },
};
CASTRA_P_VIAINFO.mutatio = { icon:"🧱", la:"Via mutatur", nl:"De weg verandert",
  ex:{ la:"In hac pugna via mutari potest.", nl:"In deze missie verandert de weg halverwege: een muur stort in of er gaat een nieuwe poort open. Waar nu nog een 🧱 of 🚧 staat, kunnen straks vijanden lopen. Na die golf zie je het meteen op de kaart.",
       tip:"Tip: houd een paar soldaten of wat goud achter de hand, zodat je na de verandering snel kunt bijplaatsen." } };
CASTRA_P_VIAINFO.claustra = { icon:"🚪", la:"Cataracta", nl:"De sluisdeur",
  ex:{ la:"Tu portam claudere et aperire potes.", nl:"Op deze kaart staat een zware sluisdeur (🚪) op een van de wegen. Tik op de deur of op de knop om hem dicht of open te doen. Is hij dicht, dan blijven de vijanden op die weg in een rij ervoor staan en hakken de voorsten erop in. Nieuwe vijanden nemen dan, als dat kan, een andere weg. Breekt de deur, dan staat hij open tot het eind van de golf. Na elke golf is hij weer heel.",
       tip:"Tip: zet soldaten rond de deur. Zo vecht je tegen vijanden die stilstaan." } };
// Welke uitleg past bij deze missie (alleen solo, als de poorten aan staan).
function castraViaIntroIds(B){
  if(!B || !B.sim || !B.sim.viaOn) return [];
  const g = B.sim.gates || [], out = [];
  if(g.length>1) out.push("porta");
  if(g.some(x=>x.cav!=null)) out.push("furca");
  if(typeof castraPChange==="function" && castraPChange(B.mission)) out.push("mutatio");
  if(CASTRA_P_MAPS[B.mission.map] && CASTRA_P_MAPS[B.mission.map].claustra) out.push("claustra");
  return out;
}

/* ---------- synergieën ---------- */
const CASTRA_P_SYNINFO = {
  muri:   { icon:"🧱", la:"Murus et sagittae", nl:"Muur en pijlen",
            ex:{ la:"Pedites hostes tardant, et sagittarii eos feriunt.", nl:"Infanterie vertraagt vijanden met 25% zolang er een boogschutter binnen 3 tegels staat. De boogschutter heeft zo meer tijd om te schieten.",
                 tip:"Tip: zet een infanterist vlak naast een boogschutter. De verbonden soldaten zie je met een gouden lijn." } },
  pers:   { icon:"🐎", la:"Persecutio", nl:"Achtervolging",
            ex:{ la:"Equites hostes fessos persequuntur.", nl:"Cavalerie doet 50% extra schade aan vijanden die nog maar de helft van hun levenspunten hebben.",
                 tip:"Tip: laat eerst andere soldaten schade doen en bewaar de cavalerie voor het eind van het pad." } },
  acies:  { icon:"🏹", la:"Acies sagittariorum", nl:"Slagorde van boogschutters",
            ex:{ la:"Signifer sagittarios adiuvat.", nl:"Een boogschutter binnen het bereik van een ondersteuner krijgt 15% extra bereik, naast de gewone buff van de ondersteuner.",
                 tip:"Tip: zet je ondersteuner in het midden van je boogschutters." } },
};
// Welke synergieën zijn actief voor deze torens? (zelfde regels als de simulatie, alleen voor weergave.)
function castraSynLinks(towers){
  const out = { muri:[], acies:[], pers:[] }, R2 = CASTRA_P_SYN.muriR*CASTRA_P_SYN.muriR, B2 = CASTRA_P.buffRadius*CASTRA_P.buffRadius;
  towers.forEach(a=>{
    if(a.type==="inf"){ const b = towers.find(x=>x.type==="rng" && (a.cx-x.cx)**2+(a.cy-x.cy)**2 <= R2); if(b) out.muri.push([a,b]); }
    else if(a.type==="rng"){ const b = towers.find(x=>x.type==="sup" && (a.cx-x.cx)**2+(a.cy-x.cy)**2 <= B2); if(b) out.acies.push([a,b]); }
    else if(a.type==="cav") out.pers.push([a,a]);
  });
  return out;
}
function castraBRenderSyn(notify){
  const B = CASTRA_B, svg = document.getElementById("cbSyn"); if(!B || !svg) return;
  const L = castraSynLinks(B.sim.towers);
  const line = (a,b,col)=>`<line x1="${a.x*48+24}" y1="${a.y*48+24}" x2="${b.x*48+24}" y2="${b.y*48+24}" stroke="${col}" stroke-width="3" stroke-dasharray="6 5" opacity=".75"/>`;
  svg.innerHTML = L.muri.map(([a,b])=>line(a,b,"#e9c46a")).join("") + L.acies.map(([a,b])=>line(a,b,"#8ecae6")).join("")
    + L.pers.map(([a])=>`<circle cx="${a.x*48+24}" cy="${a.y*48+24}" r="22" fill="none" stroke="#e76f51" stroke-width="3" stroke-dasharray="3 4" opacity=".7"/>`).join("");
  const on = Object.keys(L).filter(k=>L[k].length), chips = el("cbSynChips");
  B.synOn = on;
  if(chips) chips.innerHTML = on.map(k=>`<span title="${esc(CASTRA_P_SYNINFO[k].ex.nl)}" style="display:inline-block;margin:2px 6px 2px 0;padding:1px 8px;border:1px solid var(--hi-dim,#8a6d2f);border-radius:10px;background:rgba(212,175,55,.12)">✨ ${esc(CASTRA_P_SYNINFO[k].la)}</span>`).join("");
  if(notify && !B.pvp) on.forEach(k=>{ if(!castraTDSeen()["s:"+k] && !(B.introQ||[]).some(x=>x.k==="syn" && x.id===k)){ (B.introQ = B.introQ || []).push({ k:"syn", id:k }); B.paused = true; if(!document.getElementById("cbIntro")) castraBIntroNext(); } });
}

/* ---------- bevelen (energia) ---------- */
const CASTRA_P_CMDINFO = {
  cmd: { icon:"⚡", la:"Imperia", nl:"Bevelen",
         ex:{ la:"Imperator, imperia tua milites iuvant!", nl:"Tijdens een golf kun je twee bevelen geven. Impete! (Val aan!): 8 seconden lang +25% schade en 30% snellere aanvallen. State! (Houd stand!): 4 seconden lang lopen alle vijanden op 40% snelheid. Elk bevel kost 1 energie (⚡): je begint met 1 en krijgt er 1 bij na elke golf en na elke 15 verslagen vijanden (max. 3).",
              tip:"Tip: bewaar je energie voor het moment dat een zware golf bijna doorbreekt." } },
};
function castraBCmd(id){
  const B = CASTRA_B; if(!B || B.sim.over || !B.sim.cmdOn || B.paused) return;
  if(B.sim.energy<1 || !B.sim.waveActive) return;
  if(B.mission.cmdMax!=null && (B.cmdUsed||0) >= B.mission.cmdMax) return;      // wekelijkse uitdaging: beperkt aantal bevelen
  { const s = B.sim, front = s.enemies.reduce((m,e)=>Math.max(m, e.prog), 0), path = s.paths[0], dist = Math.max(0, Math.round((path.len-front)/1000));
    (B.cmdMeta = B.cmdMeta || []).push({ id, hp:s.baseHp, dist: s.enemies.length ? dist : 99, wave:s.wave+1 }); }
  B.sim.cmdQ.push({ at:B.sim.tick+1, id });
  B.cmdUsed = (B.cmdUsed||0)+1; B.cmdIds = B.cmdIds || {}; B.cmdIds[id] = (B.cmdIds[id]||0)+1;
}
function castraBCmdFlash(id){
  const w = el("cbWrap"); if(w){ w.style.boxShadow = id==="impete" ? "0 0 18px 4px rgba(233,196,106,.9)" : "0 0 18px 4px rgba(120,190,255,.9)"; }
  castraToastBattle(id==="impete" ? "⚔️ Impete!" : "🛡️ State!");
}
function castraToastBattle(t){ let d = document.getElementById("cbFlashTxt"); const map = el("cbWrap"); if(!map) return;
  if(!d){ d = document.createElement("div"); d.id = "cbFlashTxt"; d.style.cssText = "position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:7;padding:4px 16px;border-radius:12px;background:rgba(20,14,6,.85);color:#f6dd8e;font-size:22px;font-weight:bold;pointer-events:none;transition:opacity .6s"; map.appendChild(d); }
  d.textContent = t; d.style.opacity = "1"; clearTimeout(d._t); d._t = setTimeout(()=>{ d.style.opacity = "0"; }, 900);
}
function castraBRenderCmd(){
  const B = CASTRA_B, c = el("cbCmd"); if(!B || !c) return; const s = B.sim;
  if(!s.cmdOn || B.legio){ c.innerHTML = ""; return; }
  const a = s.waveActive, i = s.cmd.impete>s.tick, st = s.cmd.state>s.tick;
  const w = el("cbWrap"); if(w && !i && !st && w.style.boxShadow) w.style.boxShadow = "";
  const lim = B.mission.cmdMax!=null && (B.cmdUsed||0) >= B.mission.cmdMax;
  const sig = [s.energy, a, i, st, B.paused?1:0, s.over, B.cmdUsed||0].join("|"); if(sig===B.cmdSig) return; B.cmdSig = sig;
  const pips = Array.from({length:CASTRA_P_CMD.energyMax}, (_,k)=>`<span style="font-size:22px;${k<s.energy?"":"opacity:.25;filter:grayscale(1)"}">⚡</span>`).join("");
  const btn = (id, la, nl, on)=>`<button class="btn ${on?"btn-gold":""}" ${(!a || s.energy<1 || s.over || B.paused || lim)?"disabled":""} style="min-height:48px;flex:1;min-width:130px" onclick="castraBCmd('${id}')"><b>${la}</b> <small>${nl}${on?" ✓":""}</small></button>`;
  c.innerHTML = `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span title="Energia">${pips}</span>
    ${btn("impete","Impete!","val aan",i)}${btn("state","State!","houd stand",st)}</div>
    ${B.mission.cmdMax!=null ? `<div style="font-size:13px;margin-top:4px">⚡ In deze uitdaging mag je maximaal ${B.mission.cmdMax} ${B.mission.cmdMax===1?"bevel":"bevelen"} geven (${Math.max(0,B.mission.cmdMax-(B.cmdUsed||0))} over).</div>` : ""}
`;
}

/* ---------- extra kaartlayouts (16 × 11) ---------- */
// Bomen worden vast (met een eigen seed) over de vrije tegels verdeeld; banen van één kaart eindigen op hetzelfde punt.
function castraPGenTrees(lanes, seed, n){
  const cells = {}; lanes.forEach(P=>{ for(let i=0;i<P.length-1;i++){ const [x0,y0]=P[i],[x1,y1]=P[i+1];
    for(let x=Math.min(x0,x1);x<=Math.max(x0,x1);x++) for(let y=Math.min(y0,y1);y<=Math.max(y0,y1);y++) cells[x+","+y]=1; } });
  const rng = castraRng(seed), out = [], used = {};
  let guard = 0;
  while(out.length<n && guard++<2000){
    const x = Math.floor(rng()*CASTRA_P.cols), y = 1+Math.floor(rng()*(CASTRA_P.rows-1)), k = x+","+y;
    if(cells[k] || used[k]) continue;
    // niet te dicht bij het pad: laat bouwplekken over
    let near = 0; for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) if(cells[(x+dx)+","+(y+dy)]) near++;
    if(near>=4 && rng()<0.7) continue;
    used[k] = 1; out.push([x,y]);
  }
  return out;
}
(function(){
  const defs = {
    c: { lanes:[ [[0,5],[3,5],[3,1],[7,1],[7,9],[11,9],[11,3],[15,3]] ], seed:3301 },                                 // zigzag
    d: { lanes:[ [[0,0],[14,0],[14,10],[1,10],[1,2],[11,2],[11,8],[8,8]] ], seed:3302 },                              // spiraal (lang)
    e: { lanes:[ [[0,0],[13,0],[13,2],[7,2],[7,5],[15,5]], [[0,10],[13,10],[13,8],[7,8],[7,5],[15,5]] ], seed:3303 }, // twee banen
    g: { lanes:[ [[0,2],[12,2],[12,8],[3,8],[3,5],[9,5]] ], seed:3304 },                                             // S-bocht
    h: { lanes:[ [[0,3],[6,3],[6,7],[15,7]], [[0,10],[10,10],[10,7],[15,7]] ], seed:3305 },                          // twee banen, samenkomend
    // poorten en splitsingen (castra-tdvia.js): cav = de brede omweg voor ruiters en snelle vijanden
    i: { lanes:[ [[0,5],[3,5],[3,7],[9,7],[9,5],[15,5]], [[0,5],[3,5],[3,1],[12,1],[12,5],[15,5]] ], cav:[1], seed:3306, claustra:{ lane:1, at:[7,1] } },       // één poort, splitsing; sluis op de omweg
    j: { lanes:[ [[0,3],[5,3],[5,6],[15,6]], [[0,3],[2,3],[2,9],[11,9],[11,6],[15,6]], [[13,0],[13,1],[7,1],[7,4],[10,4],[10,6],[15,6]] ], cav:[1], seed:3307, claustra:{ lane:0, at:[8,6] } }, // twee poorten, één met splitsing; sluis op de korte weg
    k: { lanes:[ [[0,5],[4,5],[4,7],[9,7],[9,5],[15,5]], [[3,0],[3,2],[11,2],[11,5],[15,5]], [[1,10],[1,9],[13,9],[13,5],[15,5]] ], seed:3308, claustra:{ lane:1, at:[7,2] } },          // drie poorten; sluis op de bovenste weg
    // pad verandert halverwege (castra-tdvia.js): vanaf golf `wave` (0 = eerste) gaan de banen in open open en die in close dicht
    l: { lanes:[ [[0,5],[4,5],[4,3],[11,3],[11,5],[15,5]], [[0,5],[2,5],[2,9],[13,9],[13,5],[15,5]] ], seed:3309,                                  // de muur stort in: korte weg
         change:{ wave:2, open:[0], close:[1], icon:"🧱", la:"Murus ruit! Hostes nunc per viam brevem veniunt.", nl:"De muur stort in! De vijanden nemen nu de korte weg." } },
    m: { lanes:[ [[0,2],[6,2],[6,8],[15,8]], [[12,0],[12,3],[9,3],[9,8],[15,8]] ], seed:3310,                                                      // een nieuwe poort gaat open
         change:{ wave:2, open:[1], close:[], icon:"🚪", la:"Porta nova aperta est! Hostes etiam per portam II veniunt.", nl:"Er is een nieuwe poort open! De vijanden komen nu ook door poort II." } },
  };
  Object.keys(defs).forEach(id=>{
    const d = defs[id], lanes = d.lanes.length>1 ? d.lanes : null;
    CASTRA_P_MAPS[id] = { path:d.lanes[0], trees:castraPGenTrees(d.lanes, d.seed, 13) };
    if(lanes) CASTRA_P_MAPS[id].lanes = lanes;
    if(d.cav) CASTRA_P_MAPS[id].cav = d.cav.slice();
    if(d.change) CASTRA_P_MAPS[id].change = d.change;
    if(d.claustra) CASTRA_P_MAPS[id].claustra = Object.assign({}, d.claustra);
  });
})();

/* ---------- toewijzing aan de missies ---------- */
// roles: welke rollen in deze missie voorkomen (de eerste golf blijft gewoon); edicta: missieregels; map: kaartlayout.
const CASTRA_P_PLAN = {
  m2:  { roles:["velox"] },
  m3:  { roles:["velox"] },
  ro1: { roles:["gravis"],                          map:"c" },
  ro2: { roles:["gravis","velox"], edicta:["ventus"], map:"d" },
  ga1: { roles:["velox","gravis"],                  map:"e" },
  ga2: { roles:["gravis","velox"], edicta:["nox"],  map:"i" },
  gm1: { roles:["scutarius","velox"],               map:"h" },
  gm2: { roles:["scutarius","gravis"], edicta:["pluvia"], map:"j" },
  g1:  { roles:["medicus","scutarius"],             map:"m" },
  g2:  { roles:["medicus","gravis","velox"], edicta:["acies"], map:"e" },
  la1: { roles:["scutarius","velox","gravis"], edicta:["sine_h"], map:"l" },
  la2: { roles:["medicus","gravis"], edicta:["aestus"], map:"i" },
  t1:  { roles:["medicus","scutarius","velox"], edicta:["frigus"], map:"h" },
  t2:  { roles:["medicus","gravis","scutarius"], edicta:["ventus","acies"], map:"k" },
  th1: { roles:["scutarius","medicus","velox"], edicta:["nox"], map:"m" },
  th2: { roles:["medicus","gravis"], edicta:["sine_s"], map:"j" },
  pe1: { roles:["medicus","scutarius","gravis","velox"], edicta:["pluvia"], map:"e" },
  pe2: { roles:["medicus","scutarius","gravis","velox"], edicta:["frigus","ventus"], map:"h" },
  ae1: { roles:["medicus","gravis","velox"], edicta:["aestus"], map:"d" },
  ae2: { roles:["medicus","scutarius","gravis","velox"], edicta:["acies"], map:"k" },
  af1: { roles:["medicus","scutarius","gravis","velox"], edicta:["nox","sine_d"], map:"h" },
  af2: { roles:["medicus","scutarius","gravis","velox"], edicta:["frigus","pluvia"], map:"l" },
};
(function(){
  CASTRA_P_MISSIONS.forEach(m=>{
    const P = CASTRA_P_PLAN[m.id]; if(!P) return;
    if(P.map) m.map = P.map;
    if(P.edicta) m.edicta = P.edicta.slice();
    // rollen: vanaf golf 2 krijgt telkens het grootste groepje een deel van zijn soldaten de rol (golf 1 blijft rustig)
    (P.roles||[]).forEach((role,i)=>{
      const w = 1 + (i % Math.max(1, m.waves.length-1)); if(w >= m.waves.length) return;
      const wave = m.waves[w]; let gi = 0; wave.forEach((g,j)=>{ if(!g.role && g.n > wave[gi].n) gi = j; });
      const g = wave[gi]; if(g.role) return;
      const R = CASTRA_P_ROLES[role], k = Math.max(1, Math.min(R.maxk, Math.round(g.n*R.frac)));
      const rg = { ...g, n:k, role }, rest = { ...g, n:g.n-k };
      wave.splice(gi, 1, ...(rest.n>0 ? (R.prio>0 ? [rg, rest] : [rest, rg]) : [rg]));
    });
  });
})();

/* ---------- woordenlijst (tikbare Latijnse uitleg) ---------- */
Object.assign(CASTRA_GLOSS, {
  "celer":"snel", "velox":"snel", "sine":"zonder", "heroibus":"helden (zonder helden)", "sagittariis":"boogschutters (zonder)", "donis":"gunsten (zonder)", "celeriores":"sneller", "cito":"snel", "currit":"rent", "sed":"maar", "infirmus":"zwak", "gravis":"zwaar", "tardus":"langzaam", "fortis":"sterk", "scutarius":"schilddrager", "socios":"kameraden (4e naamval)", "tegit":"beschermt",
  "medicus":"genezer, arts", "sanat":"geneest", "ventus":"wind", "flat":"blaast", "nox":"nacht", "minus":"minder", "vident":"zien", "pluvia":"regen", "cadit":"valt", "arcus":"bogen", "madidi":"nat",
  "aestus":"hitte", "magnus":"groot", "equites":"ruiters", "fessi":"moe", "frigus":"kou", "lentius":"langzamer", "pugnant":"vechten", "acies":"slagorde", "angusta":"smal", "quinque":"vijf", "sufficiunt":"zijn genoeg",
  "pedites":"voetsoldaten", "sagittae":"pijlen", "persecutio":"achtervolging", "sagittariorum":"van de boogschutters", "tardant":"vertragen", "sagittarii":"boogschutters", "feriunt":"treffen", "eos":"hen (4e naamval)", "persequuntur":"achtervolgen", "fessos":"vermoeide (4e naamval)", "signifer":"vaandeldrager", "sagittarios":"boogschutters (4e naamval)", "adiuvat":"helpt", "imperator":"bevelhebber", "imperia":"bevelen", "tua":"jouw", "milites":"soldaten", "iuvant":"helpen", "equites":"ruiters",
  "heroes":"helden", "hodie":"vandaag", "porta":"poort", "portam":"poort (4e naamval)", "portas":"poorten (4e naamval)", "portae":"poorten", "per":"door, via", "eandem":"dezelfde (4e naamval)", "semper":"altijd", "veniunt":"komen", "venit":"komt", "via":"weg", "lata":"breed", "viam":"weg (4e naamval)", "latam":"brede (4e naamval)", "brevem":"korte (4e naamval)", "petunt":"gaan naar, zoeken op", "proxima":"volgende", "haec":"deze", "murus":"muur", "ruit":"stort in", "nunc":"nu", "nova":"nieuw", "aperta":"geopend", "etiam":"ook", "hac":"deze (6e naamval)", "pugna":"gevecht", "mutari":"veranderd worden", "potest":"kan", "mutatur":"verandert", "in":"in", "ala":"golf (vleugel)", "omnes":"alle (4e naamval)", "et":"en", "sagittarii":"boogschutters", "dona":"gunsten", "sunt":"zijn", "est":"is", "non":"niet", "hostes":"vijanden", "hostis":"vijand",
});
