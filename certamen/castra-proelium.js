/* ============================================================================
   CASTRA HEROUM — PROELIUM (tower defence met je eigen soldaten)
   ----------------------------------------------------------------------------
   Poort: porta praetoria -> campagnelijst -> gevecht. Vijanden lopen een pad af
   naar je kamp; jij plaatst je soldaten als verdedigers (alle soldaten zijn
   "torens" met bereik uit ambitus, schade uit impetus, tempo uit celeritas).
   Het Latijnse verkenningsbericht noemt per golf (ala) welke typen komen:
   wie leest, plaatst de juiste soldaten (infanterie > ruiterij > afstand >
   infanterie). Zonder soldaat verdedigt de dux zelf.

   DE SIMULATIE IS DETERMINISTISCH (voorbereiding op de coöperatieve
   lockstep-modus in de Legio, zie CASTRA_HEROUM.md): vaste tick (50 ms),
   gehele getallen in duizendste tegels, geen Math.random — alleen de seeded
   RNG van de missie. castraPSim()/castraPStep() raken de DOM niet aan.
   Laadt NA castra-map.js, castra-venatio.js en castra-campus.js.
   ============================================================================ */

const CASTRA_P = {
  tickMs: 50, baseHp: 10, startDelay: 20,
  rangeBase: 700, rangePerAmb: 300,   // bereik = base + ambitus*perAmb (duizendste tegels)
  speedBase: 50, speedPerCel: 7,      // duizendste tegels per tick
  cdBase: 40, cdPerCel: 3, cdMin: 6,
  buffPct: 25, buffRadius: 1500,
  enemyHpMult: 1.0,           // schaalt de vita van vijanden (per missie overschreven)
  cols:16, rows:11,
};
/* Het fort aan het eind van het pad (solo-missies en de wekelijkse uitdaging; niet in de Colosseum-runs en de Legio, die hun eigen
   telling houden). Vijanden die het fort bereiken, lopen niet weg maar hakken erop in tot ze verslagen zijn; het fort schiet zelf terug.
   Je verliest als de levenspunten van het fort op zijn. Eén "leven" (baseHp, zoals de rest van het spel het kent) = perLife punten;
   baseHp volgt het fort, en wat baseHp van buitenaf verandert (kaarten, gunsten) telt mee. */
const CASTRA_P_FORT = {
  perLife:100,            // levenspunten per leven: 10 levens = 1000
  hitEvery:20,            // een vijand bij het fort slaat elke seconde
  hit:8, mythMul:2, roleHit:8,   // schade per slag: 8 (mythisch 16, plus 8 per extra "lek" van een vijandrol)
  stop:1700,              // vijanden blijven 1,7 tegel voor het eindpunt staan: vlak voor het fort (dat aan de rand van de kaart staat), niet erop
  range:2300,             // het fort schiet tot 2,3 tegels van het eindpunt
  cd:15,                  // elke 0,75 s
  pm:60,                  // schade per schot: 60 promille van de levenspunten van het doelwit (+6 per Praetorium-level, zie castraBStart)
};
/* Synergieën en bevelen (alles in gehele getallen, deterministisch; uitleg en namen in castra-roles.js). */
const CASTRA_P_SYN = {
  muriR:3000, muriSlow:25, muriTicks:30,     // infanterie vertraagt vijanden als er een boogschutter binnen 3 tegels staat
  persN:3, persD:2,                          // cavalerie: ×3/2 schade tegen vijanden onder de helft van hun levenspunten
  aciesPct:115,                              // boogschutter bij een ondersteuner: 115% bereik
};
const CASTRA_P_CMD = {
  energyMax:3, energyStart:1, perKills:15, perWave:1,
  impeteTicks:160, impeteDmg:125, impeteCd:70,   // Impete!: 8 s lang 25% meer schade en 30% snellere aanvallen
  stateTicks:80, stateSpd:40,                    // State!: 4 s lang lopen alle vijanden op 40% snelheid
};

/* De held op het veld (zoals in Raid Rush): één aanvoerder die je over het veld laat lopen door op een plek te tikken. Hij vecht met
   wat er in de buurt is (de dichtstbijzijnde vijand binnen bereik) en heeft twee vaardigheden met een wachttijd: Ictus voor iedereen,
   en een tweede die bij zijn soort past. Alleen in solo-missies en de wekelijkse uitdaging (castraBStart zet sim.hero); de
   simulatie blijft deterministisch: bevelen voor de held gaan via sim.hero.q en worden in de volgende tik uitgevoerd. */
const CASTRA_P_HERO = {
  spd:90,                         // duizendste tegels per tik (1,8 tegel per seconde); ruiters 30% sneller
  start:2800,                     // beginplek: 2,8 tegel voor het eindpunt, op het pad
  second:{ inf:"testudo", rec:"testudo", rng:"imber", cav:"rush", sup:"sanatio", myth:"fulmen" },
  sk:{
    ictus:   { icon:"⚔️", la:"Ictus",            nl:"zware slag rondom de held (5× schade, 1,6 tegel)",       cd:400 },
    testudo: { icon:"🛡️", la:"Testudo",          nl:"vijanden rondom de held lopen 5 s op 40% snelheid",      cd:500 },
    imber:   { icon:"🏹", la:"Imber sagittarum", nl:"pijlenregen: 3× schade op alle vijanden binnen 3 tegels", cd:500 },
    rush:    { icon:"🐎", la:"Impetus equitum",  nl:"6 s lang driemaal zo snel aanvallen en dubbel zo snel lopen", cd:500 },
    sanatio: { icon:"✨", la:"Sanatio",          nl:"het fort herstelt 8% van zijn levenspunten",              cd:600 },
    fulmen:  { icon:"⚡", la:"Fulmen",           nl:"bliksem op de sterkste vijand: 35% van zijn levenspunten", cd:400 },
  },
};
function castraPMakeHero(sim, def){
  const st = def.st, sk = castraSkillAgg(def.skIds||[]), H = CASTRA_P_HERO;
  const range = Math.round((CASTRA_P.rangeBase + st.ambitus*CASTRA_P.rangePerAmb)*(100+sk.rng)/100);
  const cooldown = Math.max(CASTRA_P.cdMin, Math.round((CASTRA_P.cdBase - st.celeritas*CASTRA_P.cdPerCel)*(100-sk.cd)/100));
  const P = sim.paths[0], p = castraPPos(P, Math.max(0, P.len-1-H.start));
  return { id:sim.nextId++, hero:true, sid:def.sid, line:def.line||null, spr:def.spr||null, look:def.look||null, type:def.type||"inf", st, sk, skIds:def.skIds||[],
           range, cooldown, cd:0, x:p[0], y:p[1], cx:p[0], cy:p[1], tx:null, ty:null, spd:Math.round(H.spd*(def.type==="cav"?13:10)/10),
           skills:["ictus", H.second[def.type]||"testudo"], ready:{}, q:[], rush:0, buffed:false, aura:0, hits:0, charge:0 };
}
// Bevelen aan de held (weergave roept deze aan; uitgevoerd in de volgende tik).
function castraPHeroMove(sim, x, y){
  const h = sim.hero; if(!h || sim.over) return false;
  h.q.push({ k:"move", x:Math.max(300, Math.min(CASTRA_P.cols*1000-300, Math.round(x))), y:Math.max(300, Math.min(CASTRA_P.rows*1000-300, Math.round(y))) });
  return true;
}
function castraPHeroReady(sim, id){ const h = sim.hero; return !!h && h.skills.includes(id) && sim.tick >= (h.ready[id]||0); }
function castraPHeroCast(sim, id){
  const h = sim.hero; if(!h || sim.over || !sim.waveActive || !castraPHeroReady(sim, id)) return false;
  h.q.push({ k:"skill", id }); return true;
}
function castraPHeroStep(sim, hitOne){
  const h = sim.hero, H = CASTRA_P_HERO, near = (r)=>{ const r2 = r*r; return sim.enemies.filter(e=>{ if(e.hp<=0) return false; const dx=e.x-h.x, dy=e.y-h.y; return dx*dx+dy*dy <= r2; }); };
  while(h.q.length){
    const c = h.q.shift();
    if(c.k==="move"){ h.tx = c.x; h.ty = c.y; continue; }
    if(c.k!=="skill" || !sim.waveActive || !castraPHeroReady(sim, c.id)) continue;
    const id = c.id; h.ready[id] = sim.tick + Math.round(H.sk[id].cd*(h.skPct||100)/100); sim.events.push({ k:"hskill", id });
    sim.stat.hsk = (sim.stat.hsk||0) + 1;
    if(id==="ictus") near(1600).forEach(e=>{ const d = castraPApply(sim, h, e, hitOne(h, e, 5)); sim.events.push({ k:"hhit", e:e.id, dmg:d, big:true }); });
    else if(id==="imber") near(3000).forEach(e=>{ const d = castraPApply(sim, h, e, hitOne(h, e, 3)); sim.events.push({ k:"hhit", e:e.id, dmg:d, big:true }); });
    else if(id==="testudo") near(2500).forEach(e=>{ e.slowPct = Math.max(e.slowPct||0, 60); e.slowUntil = Math.max(e.slowUntil||0, sim.tick+100); });
    else if(id==="rush") h.rush = sim.tick + 120;
    else if(id==="sanatio"){
      if(sim.fortOn && sim.fortHp!=null){ sim.fortHp = Math.min(sim.fortMax, sim.fortHp + Math.floor(sim.fortMax*8/100)); sim.baseHp = Math.ceil(sim.fortHp/CASTRA_P_FORT.perLife); sim._bh = sim.baseHp; }
      else if(sim.baseHp < CASTRA_P.baseHp) sim.baseHp++;
    }
    else if(id==="fulmen"){
      let best = null; sim.enemies.forEach(e=>{ if(e.hp>0 && (!best || e.hp > best.hp || (e.hp===best.hp && e.id<best.id))) best = e; });
      if(best){ const d = castraPApply(sim, h, best, Math.max(1, Math.floor(castraPHpRef(best)*35/100))); sim.events.push({ k:"hhit", e:best.id, dmg:d, big:true, bolt:true }); }
    }
  }
  // lopen
  if(h.tx!=null){
    const dx = h.tx-h.x, dy = h.ty-h.y, d = Math.round(Math.sqrt(dx*dx+dy*dy)), sp = h.rush>sim.tick ? h.spd*2 : h.spd;
    if(d <= sp){ h.x = h.tx; h.y = h.ty; h.tx = h.ty = null; }
    else { h.x += Math.round(dx*sp/d); h.y += Math.round(dy*sp/d); }
    h.cx = h.x; h.cy = h.y;
  }
  // vechten: de dichtstbijzijnde vijand binnen bereik
  if(h.cd>0){ h.cd--; return; }
  const r2 = h.range*h.range; let best = null, bd = 0;
  sim.enemies.forEach(e=>{ if(e.hp<=0) return; const dx=e.x-h.x, dy=e.y-h.y, q = dx*dx+dy*dy; if(q<=r2 && (!best || q<bd)){ best = e; bd = q; } });
  if(!best) return;
  h.hits++;
  const dmg = castraPApply(sim, h, best, hitOne(h, best, 1));
  const mods = sim.mods; let cd = mods && mods.cd ? Math.round(h.cooldown*mods.cd) : h.cooldown;
  if(h.rush>sim.tick) cd = Math.round(cd/3);
  if(sim.cmd.impete>sim.tick) cd = Math.round(cd*CASTRA_P_CMD.impeteCd/100);
  h.cd = Math.max(CASTRA_P.cdMin>>1, cd);
  sim.events.push({ k:"hhit", e:best.id, dmg });
}

/* Voetvolk blokkeert (zoals de kazernes in Kingdom Rush): een infanterist naast het pad houdt een vijand die langskomt tegen.
   De vijand blijft staan en slaat op de soldaat in (elke seconde, schade uit zijn impetus min de helft van de tutela van de
   soldaat, met de typedriehoek); de soldaat heeft uithoudingsvermogen (vita × 3). Is dat op, dan gaat de soldaat 5 s neer
   (geen aanvallen, niet blokkeren) en de vijand loopt door; daarna staat hij weer op met vol uithoudingsvermogen.
   Een soldaat houdt 1 vijand tegen, 2 vanaf verbeterniveau II. De held op het veld blokkeert ook 1 vijand (hij raakt niet op).
   Alleen in solo-missies en de wekelijkse uitdaging (sim.blockOn, gezet door castraBStart via castra-tdblock.js). */
const CASTRA_P_BLOCK = { r:1150, staminaMul:3, every:20, down:100, heroR:900 };
function castraPBlockCap(t){ return (t.hero ? 1 : t.spec==="murus" ? CASTRA_P_SPEC.inf[0].block : 1 + ((t.up||0) >= 2 ? 1 : 0)) + (t.resBlock||0); }   // resBlock: onderzoek (castra-fabrica.js)
function castraPBlockStep(sim){
  const B = CASTRA_P_BLOCK, r2 = B.r*B.r, hr2 = B.heroR*B.heroR;
  const blockers = sim.towers.filter(t=>t.type==="inf");
  blockers.forEach(t=>{ const want = Math.max(10, (t.st.vita||20)*B.staminaMul) * (t.spec==="murus" ? CASTRA_P_SPEC.inf[0].stamina : 1) * (100+(t.resSta||0))/100;
    if(t.stamina==null){ t.staminaMax = want; t.stamina = t.staminaMax; t.blk = 0; }
    else if(t.staminaMax!==want){ t.stamina = Math.max(0, t.stamina + want - t.staminaMax); t.staminaMax = want; }   // Schildmuur (specialisatie)
    if(t.downUntil && t.downUntil <= sim.tick){ t.downUntil = 0; t.stamina = t.staminaMax; sim.events.push({ k:"rise", t:t.id }); } });
  const cnt = {}; sim.enemies.forEach(e=>{ if(e.blockedBy!=null) cnt[e.blockedBy] = (cnt[e.blockedBy]||0)+1; });
  // loslaten als de blokkeerder weg of neer is
  sim.enemies.forEach(e=>{ if(e.blockedBy==null) return; const b = e.blockedBy==="hero" ? sim.hero : sim.towers.find(t=>t.id===e.blockedBy);
    if(!b || b.downUntil || (e.blockedBy==="hero" && (b.tx!=null || ((b.x-e.x)**2+(b.y-e.y)**2) > hr2*1.5))){ cnt[e.blockedBy]--; e.blockedBy = null; } });
  // nieuwe blokkades: de voorste vijanden eerst
  sim.enemies.slice().sort((a,b)=>b.prog-a.prog || a.id-b.id).forEach(e=>{
    if(e.hp<=0 || e.atFort || e.fly || e.blockedBy!=null || (e.unblock||0) > sim.tick) return;   // vliegers kun je niet tegenhouden
    const h = sim.hero;
    if(h && h.tx==null && !e.ship && !(cnt.hero>=1)){ const dx=e.x-h.x, dy=e.y-h.y; if(dx*dx+dy*dy <= hr2){ e.blockedBy = "hero"; cnt.hero = 1; e.bh = B.every>>1; sim.stat.block = (sim.stat.block||0)+1; sim.events.push({ k:"block", e:e.id, t:"hero" }); return; } }
    const t = blockers.find(t=>!t.downUntil && (e.ship ? (t.onWater && t.naval) : !t.onWater) && (cnt[t.id]||0) < castraPBlockCap(t) && ((e.x-t.cx)**2+(e.y-t.cy)**2) <= r2);   // schepen houdt alleen de vloot op het water tegen
    if(t){ e.blockedBy = t.id; cnt[t.id] = (cnt[t.id]||0)+1; e.bh = B.every>>1; sim.stat.block = (sim.stat.block||0)+1; sim.events.push({ k:"block", e:e.id, t:t.id }); }
  });
  // geblokkeerde vijanden slaan op hun blokkeerder
  sim.enemies.forEach(e=>{
    if(e.blockedBy==null || e.blockedBy==="hero" || e.hp<=0) return;
    if(--e.bh > 0) return; e.bh = B.every;
    const t = sim.towers.find(x=>x.id===e.blockedBy); if(!t) return;
    const m = castraPTypeMul(e.type, "inf"); let d = Math.max(2, Math.floor(e.st.impetus*m[0]/m[1]) - Math.floor((t.st.tutela||0)/2));
    if(e.role) d += CASTRA_P_ROLES[e.role].leak*2;
    t.stamina -= d; sim.events.push({ k:"blowHit", t:t.id, e:e.id, dmg:d });
    if(t.stamina <= 0){ t.stamina = 0; t.downUntil = sim.tick + B.down; sim.stat.downs = (sim.stat.downs||0)+1; sim.events.push({ k:"down", t:t.id });
      sim.enemies.forEach(o=>{ if(o.blockedBy===t.id){ o.blockedBy = null; o.unblock = sim.tick + 30; } }); }
  });
}

/* Torens verbeteren tijdens het gevecht (zoals in Raid Rush): met goud (aurum) dat je verdient met elke verslagen vijand en elke
   golf, krijgt een geplaatste soldaat voor de rest van de missie een hoger niveau (I-III): meer schade, groter bereik, sneller.
   Alleen in solo-missies en de wekelijkse uitdaging (castra-tdup.js zet sim.upOn). Deterministisch: castraPUpgrade zet een
   verzoek in sim.upQ, de volgende tik voert het uit. */
/* Doelkeuze per soldaat (zoals in Bloons TD): first = de vijand die het verst op het pad is (standaard; boogschutters kiezen
   daarbij eerst genezers en schilddragers), last = de achterste, strong = met de meeste levenspunten, near = de dichtstbijzijnde.
   Wijzigen via castraPSetTarget (sim.tgtQ, volgende tik), dus deterministisch. Voetvolk slaat altijd eerst wie het tegenhoudt. */
const CASTRA_P_TGT = ["first","last","strong","near"];
function castraPSetTarget(sim, tid, mode){
  if(sim.over || CASTRA_P_TGT.indexOf(mode)<0 || !sim.towers.some(t=>t.id===tid)) return false;
  (sim.tgtQ || (sim.tgtQ = [])).push({ t:tid, m:mode }); return true;
}
const CASTRA_P_UP = { max:3, cost:[20,40,70], dmg:25, rng:10, cd:12, kill:3, wave:15, start:20, refund:50 };
function castraPUpCost(t){ return (t.up||0) < CASTRA_P_UP.max ? CASTRA_P_UP.cost[t.up||0] : null; }
/* Specialisatie bij niveau III (zoals de laatste upgrade in Kingdom Rush/Bloons TD): bij de derde verbetering kies je één van
   twee richtingen, per soort soldaat. Bovenop de gewone +25% schade/+10% bereik/12% sneller van niveau III. */
const CASTRA_P_SPEC = {
  inf:[ { id:"murus",  ic:"🛡️", la:"Murus scutorum", nl:"Schildmuur",  ex:"houdt 3 vijanden tegelijk tegen en heeft twee keer zoveel uithouding", block:3, stamina:2 },
        { id:"ferox",  ic:"🗡️", la:"Ferox",          nl:"Woesteling",  ex:"+50% schade en raakt bij elke klap 2 vijanden", dmg:50, double:1 } ],
  rng:[ { id:"certus", ic:"🎯", la:"Sagittarius certus", nl:"Scherpschutter", ex:"+40% bereik en +40% schade; pantser en schilden helpen niet tegen zijn pijlen", rng:40, dmg:40, pierce:1 },
        { id:"imber",  ic:"🌧️", la:"Imber sagittarum",   nl:"Pijlenregen",    ex:"elke pijl raakt ook de vijanden binnen anderhalve tegel (60% schade)", splash:{ radius:1500, pct:60 } } ],
  cav:[ { id:"impetus",ic:"💥", la:"Impetus",     nl:"Stormloop",      ex:"elke derde aanval doet drie keer zoveel schade", nth:{ n:3, mult:3 } },
        { id:"turma",  ic:"💨", la:"Turma velox", nl:"Snelle ruiters", ex:"30% sneller aanvallen; elke klap vertraagt de vijand 1 seconde (30%)", cd:30, slow:{ pct:30, ticks:20 } } ],
  sup:[ { id:"signifer",ic:"🚩", la:"Signifer",          nl:"Vaandeldrager", ex:"soldaten binnen 2 tegels doen 25% meer schade", aura:{ r:2000, dmg:25 } },
        { id:"medicus", ic:"⚕️", la:"Medicus castrensis", nl:"Veldarts",      ex:"voetvolk binnen 2 tegels krijgt elke seconde 10% uithouding terug; na elke golf herstelt het fort 3%", heal:{ r:2000, pct:10, every:20 }, fortPm:30 } ],
  myth:[ { id:"fulmen", ic:"⚡", la:"Fulmen", nl:"Bliksem", ex:"elke aanval springt over op 2 andere vijanden binnen 2 tegels (50% schade)", chain:{ n:2, pct:50, r:2000 } },
         { id:"terror", ic:"😱", la:"Terror", nl:"Schrik",  ex:"alle vijanden binnen zijn bereik lopen 25% langzamer", terror:25 } ],
  rec:[ { id:"vires",  ic:"💪", la:"Vires",       nl:"Kracht",     ex:"+50% schade", dmg:50 },
        { id:"oculus", ic:"👁️", la:"Oculus acer", nl:"Scherp oog", ex:"+40% bereik en 15% sneller aanvallen", rng:40, cd:15 } ],
};
function castraPSpecs(t){ return CASTRA_P_SPEC[t.type] || CASTRA_P_SPEC.rec; }
function castraPSpecOf(t){ return (t && t.spec) ? (castraPSpecs(t).find(x=>x.id===t.spec) || null) : null; }
// spec: verplicht bij de laatste verbetering (niveau III), anders genegeerd
function castraPUpgrade(sim, tid, spec){
  const t = sim.towers.find(x=>x.id===tid), c = t && castraPUpCost(t);
  if(!sim.upOn || sim.over || c==null || sim.aurum < c || sim.upQ.some(q=>q.t===tid)) return false;
  const last = (t.up||0) === CASTRA_P_UP.max-1;
  if(last && !castraPSpecs(t).some(x=>x.id===spec)) return false;
  sim.upQ.push(last ? { t:tid, spec } : { t:tid }); return true;
}
function castraPUpApply(t){
  const U = CASTRA_P_UP, L = t.up||0, S = castraPSpecOf(t);
  if(t.baseRange==null){ t.baseRange = t.range; t.baseCd = t.cooldown; }
  t.range = Math.round(t.baseRange*(100+U.rng*L+(S && S.rng || 0))/100);
  const mn = (S && S.cd) ? Math.round(CASTRA_P.cdMin*(100-S.cd)/100) : CASTRA_P.cdMin;   // een snelheidsspecialisatie mag onder het gewone minimum
  t.cooldown = Math.max(mn, Math.round(t.baseCd*(100-U.cd*L-(S && S.cd || 0))/100));
}

/* Vallen op het pad (kaarten tussen de golven, castra-dona.js): Tribuli (kraaienpoten: elke vijand verliest één keer een deel van
   zijn levenspunten) en Fossa (kuil met modder: vijanden lopen daar op halve snelheid). Eén val per tegel; alleen op het pad. */
const CASTRA_P_TRAP = { tribuli:{ pm:120 }, fossa:{ slow:50 }, ignis:{ pm:50, every:4 } };   // ignis: vuurkuil, 5% van de levenspunten elke 0,2 s zolang een vijand erop staat
/* Power-ups voor zwaardere missies (kaarten vanaf moeilijkheidstrap 2, castra-tdpw.js):
   - signa (adelaarsstandaard op een vrije tegel): soldaten binnen 2 tegels +20% schade;
   - eenmalige krachten (sim.pw = { id: aantal }, gebruiken via castraPPowerUse → sim.pwQ):
     fulmen (Jupiters bliksem: de 5 sterkste vijanden verliezen 30% van hun levenspunten),
     pluvia (pijlenregen over de hele kaart: alle vijanden −12% en 3 s 30% trager),
     aegis (8 s lang raakt geen enkele slag het fort), ira (toorn der goden: alle vijanden −30%, fort +10%). */
const CASTRA_P_PW = { signaR:2000, signaDmg:20, fulmen:{ n:5, pm:300 }, pluvia:{ pm:120, slow:30, ticks:60 }, aegis:{ ticks:160 }, ira:{ pm:300, fort:10 } };
function castraPAddStandard(sim, x, y){
  const cells = castraPPathCells(sim.mission.map);
  if(sim.over || cells[x+","+y] || sim.towers.some(t=>t.x===x && t.y===y) || sim.standards.some(s=>s.x===x && s.y===y)) return false;
  sim.standards.push({ x, y, cx:x*1000+500, cy:y*1000+500 }); return true;
}
function castraPPowerUse(sim, id){
  if(sim.over || !sim.waveActive || !(sim.pw[id] > 0) || sim.pwQ.some(q=>q===id)) return false;
  sim.pwQ.push(id); return true;
}
function castraPPowerStep(sim){
  const P = CASTRA_P_PW, hit = (e, d)=>{ d = Math.max(1, d); e.hp -= d; sim.stat.pw = (sim.stat.pw||0) + d; sim.events.push({ k:"pwhit", e:e.id, dmg:d }); };
  while(sim.pwQ.length){
    const id = sim.pwQ.shift(); if(!(sim.pw[id] > 0)) continue;
    sim.pw[id]--; sim.events.push({ k:"pw", id });
    const live = sim.enemies.filter(e=>e.hp>0);
    if(id==="fulmen") live.slice().sort((a,b)=>b.hp-a.hp || a.id-b.id).slice(0, P.fulmen.n).forEach(e=>hit(e, Math.floor(castraPHpRef(e)*P.fulmen.pm/1000)));
    else if(id==="pluvia") live.forEach(e=>{ hit(e, Math.floor(castraPHpRef(e)*P.pluvia.pm/1000)); e.slowPct = Math.max(e.slowUntil>sim.tick ? (e.slowPct||0) : 0, P.pluvia.slow); e.slowUntil = Math.max(e.slowUntil||0, sim.tick+P.pluvia.ticks); });
    else if(id==="aegis") sim.aegis = sim.tick + P.aegis.ticks;
    else if(id==="ira"){ live.forEach(e=>hit(e, Math.floor(castraPHpRef(e)*P.ira.pm/1000)));
      if(sim.fortOn && sim.fortHp!=null){ sim.fortHp = Math.min(sim.fortMax, sim.fortHp + Math.floor(sim.fortMax*P.ira.fort/100)); sim.baseHp = Math.ceil(sim.fortHp/CASTRA_P_FORT.perLife); sim._bh = sim.baseHp; } }
  }
}
function castraPAddTrap(sim, kind, x, y){
  if(!CASTRA_P_TRAP[kind] || sim.over) return false;
  const cells = castraPPathCells(sim.mission.map);
  if(!cells[x+","+y] || sim.traps.some(t=>t.x===x && t.y===y)) return false;
  sim.traps.push({ id:sim.nextId++, kind, x, y }); return true;
}
function castraPTrapStep(sim){
  const at = {}; sim.traps.forEach(t=>{ at[t.x+","+t.y] = t; });
  sim.enemies.forEach(e=>{
    if(e.hp<=0 || e.atFort || e.fly || e.ship) return;   // vliegers en schepen gaan over de vallen heen
    const t = at[Math.floor(e.x/1000)+","+Math.floor(e.y/1000)]; if(!t) return;
    if(t.kind==="tribuli"){
      const hit = e.trapHit || (e.trapHit = {}); if(hit[t.id]) return; hit[t.id] = 1;
      const d = Math.max(1, Math.floor(castraPHpRef(e)*CASTRA_P_TRAP.tribuli.pm/1000)); e.hp -= d; sim.stat.trap = (sim.stat.trap||0) + d; sim.events.push({ k:"trap", e:e.id, dmg:d });
    } else if(t.kind==="ignis"){
      if(sim.tick % CASTRA_P_TRAP.ignis.every) return;
      const d = Math.max(1, Math.floor(castraPHpRef(e)*CASTRA_P_TRAP.ignis.pm/1000)); e.hp -= d; sim.stat.trap = (sim.stat.trap||0) + d; sim.events.push({ k:"trap", e:e.id, dmg:d, fire:true });
    } else if(t.kind==="fossa"){ e.slowPct = Math.max(e.slowUntil>sim.tick ? (e.slowPct||0) : 0, CASTRA_P_TRAP.fossa.slow); e.slowUntil = Math.max(e.slowUntil||0, sim.tick+2); }
  });
}

/* Het pad (waypoints in tegels) en hindernissen; twee lay-outs. */
const CASTRA_P_MAPS = {
  a: { path:[[0,1],[13,1],[13,5],[2,5],[2,9],[15,9]],
       trees:[[5,3],[6,3],[9,3],[10,3],[7,7],[8,7],[11,7],[14,3],[1,3],[4,10],[12,10],[14,7],[0,10]] },
  b: { path:[[0,9],[3,9],[3,2],[10,2],[10,7],[14,7],[14,1],[15,1]],
       trees:[[6,5],[7,5],[6,6],[12,4],[12,5],[1,5],[1,6],[5,10],[8,9],[9,9],[13,9],[7,0],[5,0]] },
};

/* Missies. waves: [ [ {line: vorm-id, n, gap, lvl} ] ] — gap = ticks tussen twee vijanden. De vijanden zijn vormen uit de
   troepenbomen (tier en level groeien mee met de regio); hpMult stemt de zwaarte af (gesimuleerd, zie CASTRA_HEROUM.md). */
const _fid = (v,n)=>castraFormByName(v,n).id;
const CASTRA_P_MISSIONS = [
  { id:"m1", nm:"Defensio castrorum", nl:"De verdediging van het kamp", map:"a", seed:1101, hpMult:0.45,
    waves:[ [ {line:_fid("rom","Hastatus"),n:4,gap:26,lvl:3} ],
            [ {line:_fid("rom","Eques"),n:3,gap:22,lvl:3} ],
            [ {line:_fid("rom","Veles"),n:4,gap:24,lvl:3}, {line:_fid("rom","Hastatus"),n:2,gap:26,lvl:3} ] ],
    reward:{ aes:40, frumentum:30, gloria:3 } },
  { id:"m2", nm:"Via Latina", nl:"De Latijnse weg", map:"b", seed:1202, hpMult:1.64, needs:"m1",
    waves:[ [ {line:_fid("rom","Eques"),n:4,gap:20,lvl:10} ],
            [ {line:_fid("rom","Hastatus"),n:5,gap:24,lvl:10}, {line:_fid("rom","Veles"),n:1,gap:24,lvl:10} ],
            [ {line:_fid("rom","Veles"),n:5,gap:20,lvl:10} ],
            [ {line:_fid("rom","Eques"),n:3,gap:18,lvl:10}, {line:_fid("rom","Veles"),n:3,gap:20,lvl:10}, {line:_fid("rom","Hastatus"),n:3,gap:22,lvl:10} ] ],
    reward:{ aes:70, frumentum:50, gloria:5 } },
  { id:"m3", nm:"Oppugnatio Ardeae", nl:"De aanval op Ardea", map:"a", seed:1303, hpMult:1.09, needs:"m2",
    waves:[ [ {line:_fid("rom","Princeps"),n:6,gap:22,lvl:14} ],
            [ {line:_fid("myt","Satyrus"),n:4,gap:20,lvl:14}, {line:_fid("rom","Funditor"),n:3,gap:20,lvl:14} ],
            [ {line:_fid("rom","Decurio"),n:5,gap:16,lvl:14} ],
            [ {line:_fid("rom","Optio"),n:2,gap:24,lvl:14}, {line:_fid("rom","Princeps"),n:6,gap:20,lvl:14}, {line:_fid("rom","Funditor"),n:4,gap:18,lvl:14} ] ],
    reward:{ aes:110, frumentum:80, gloria:8 } },
  /* Roma (opent na m3) */
  { id:"ro1", region:"roma", nm:"Forum Romanum", nl:"Het Forum", map:"a", seed:8101, hpMult:3.23, needs:"m3",
    waves:[ [ {line:_fid("rom","Hastatus"),n:6,gap:16,lvl:17} ],
            [ {line:_fid("rom","Veles"),n:6,gap:14,lvl:17}, {line:_fid("rom","Capsarius"),n:2,gap:20,lvl:17} ],
            [ {line:_fid("rom","Princeps"),n:5,gap:14,lvl:17} ],
            [ {line:_fid("rom","Optio"),n:3,gap:20,lvl:17}, {line:_fid("rom","Hastatus"),n:6,gap:12,lvl:17}, {line:_fid("rom","Funditor"),n:3,gap:16,lvl:17} ] ],
    reward:{ aes:1000, frumentum:700, gloria:50 } },
  { id:"ro2", region:"roma", nm:"Arena", nl:"De arena", map:"b", seed:8202, hpMult:5.06, needs:"ro1",
    waves:[ [ {line:_fid("gla","Murmillo"),n:6,gap:14,lvl:20}, {line:_fid("gla","Retiarius"),n:4,gap:16,lvl:20} ],
            [ {line:_fid("gla","Thraex"),n:6,gap:12,lvl:20}, {line:_fid("gla","Secutor"),n:4,gap:14,lvl:20} ],
            [ {line:_fid("gla","Dimachaerus"),n:5,gap:12,lvl:20}, {line:_fid("gla","Essedarius"),n:4,gap:14,lvl:20} ],
            [ {line:_fid("gla","Primus palus"),n:4,gap:18,lvl:20}, {line:_fid("gla","Hoplomachus"),n:6,gap:12,lvl:20}, {line:_fid("gla","Rudiarius"),n:3,gap:16,lvl:20} ] ],
    reward:{ aes:1100, frumentum:770, gloria:54 } },
  /* Gallia (opent na ro2) */
  { id:"ga1", region:"gallia", nm:"Silva Gallica", nl:"Het Gallische woud", map:"b", seed:4101, hpMult:5.81, needs:"ro2",
    waves:[ [ {line:_fid("gal","Gaesatus"),n:6,gap:20,lvl:23} ],
            [ {line:_fid("gal","Eques Gallus"),n:5,gap:18,lvl:23} ],
            [ {line:_fid("gal","Bardus"),n:5,gap:18,lvl:23}, {line:_fid("gal","Bellator Gallus"),n:4,gap:20,lvl:23} ],
            [ {line:_fid("ger","Frameatus"),n:6,gap:16,lvl:23}, {line:_fid("ger","Eques Germanus"),n:4,gap:16,lvl:23} ] ],
    reward:{ aes:340, frumentum:230, gloria:20 } },
  { id:"ga2", region:"gallia", nm:"Alesia", nl:"Het beleg van Alesia", map:"a", seed:4202, hpMult:3.73, needs:"ga1",
    waves:[ [ {line:_fid("gal","Bellator Gallus"),n:7,gap:16,lvl:26} ],
            [ {line:_fid("gal","Eques nobilis"),n:6,gap:16,lvl:26}, {line:_fid("gal","Druida"),n:3,gap:20,lvl:26} ],
            [ {line:_fid("ger","Centenus"),n:7,gap:14,lvl:26} ],
            [ {line:_fid("gal","Soldurius"),n:3,gap:20,lvl:26}, {line:_fid("ger","Batavus"),n:5,gap:14,lvl:26}, {line:_fid("gal","Bellator Gallus"),n:6,gap:14,lvl:26} ] ],
    reward:{ aes:420, frumentum:290, gloria:24 } },
  /* Germania (opent na ga2) */
  { id:"gm1", region:"germania", nm:"Saltus Teutoburgiensis", nl:"Het Teutoburgerwoud", map:"b", seed:10101, hpMult:2.55, needs:"ga2",
    waves:[ [ {line:_fid("ger","Centenus"),n:7,gap:14,lvl:29} ],
            [ {line:_fid("ger","Batavus"),n:6,gap:14,lvl:29}, {line:_fid("ger","Saga"),n:3,gap:20,lvl:29} ],
            [ {line:_fid("ger","Centenus"),n:7,gap:12,lvl:29}, {line:_fid("myt","Lupus Martius"),n:3,gap:20,lvl:29} ],
            [ {line:_fid("ger","Comes"),n:3,gap:20,lvl:29}, {line:_fid("ger","Batavus"),n:6,gap:12,lvl:29}, {line:_fid("ger","Vates Germana"),n:3,gap:18,lvl:29} ] ],
    reward:{ aes:1400, frumentum:980, gloria:66 } },
  { id:"gm2", region:"germania", nm:"Ad Rhenum", nl:"Aan de Rijn", map:"a", seed:10202, hpMult:5.69, needs:"gm1",
    waves:[ [ {line:_fid("ger","Comes"),n:6,gap:12,lvl:32} ],
            [ {line:_fid("ger","Batavus"),n:8,gap:10,lvl:32}, {line:_fid("ger","Vates Germana"),n:3,gap:18,lvl:32} ],
            [ {line:_fid("ger","Centenus"),n:9,gap:10,lvl:32} ],
            [ {line:_fid("ger","Comes"),n:5,gap:14,lvl:32}, {line:_fid("ger","Batavus"),n:8,gap:10,lvl:32}, {line:_fid("myt","Draco"),n:2,gap:26,lvl:32} ] ],
    reward:{ aes:1500, frumentum:1050, gloria:70 } },
  /* Graecia (opent na gm2, per schip vanuit Latium) */
  { id:"g1", region:"graecia", nm:"Labor primus", nl:"De eerste labor", map:"b", seed:2101, hpMult:25.43, needs:"gm2",
    waves:[ [ {line:_fid("gra","Epilectus"),n:5,gap:22,lvl:35} ],
            [ {line:_fid("gra","Toxota"),n:5,gap:20,lvl:35} ],
            [ {line:_fid("gra","Prodromus"),n:4,gap:18,lvl:35}, {line:_fid("gra","Peltasta"),n:4,gap:20,lvl:35} ],
            [ {line:_fid("gra","Epilectus"),n:4,gap:20,lvl:35}, {line:_fid("myt","Silenus"),n:3,gap:20,lvl:35} ] ],
    reward:{ aes:150, frumentum:100, gloria:10 } },
  { id:"g2", region:"graecia", nm:"Labyrinthus", nl:"Het labyrint", map:"a", seed:2202, hpMult:5.18, needs:"g1",
    waves:[ [ {line:_fid("gra","Peltasta"),n:6,gap:18,lvl:37} ],
            [ {line:_fid("gra","Epilectus"),n:6,gap:20,lvl:37}, {line:_fid("gra","Toxota"),n:3,gap:20,lvl:37} ],
            [ {line:_fid("gra","Prodromus"),n:6,gap:16,lvl:37} ],
            [ {line:_fid("myt","Gryps"),n:3,gap:24,lvl:37}, {line:_fid("gra","Lochagus"),n:6,gap:18,lvl:37}, {line:_fid("gra","Peltasta"),n:4,gap:18,lvl:37} ] ],
    reward:{ aes:190, frumentum:130, gloria:12 } },
  /* Laconia (opent na g2) */
  { id:"la1", region:"laconia", nm:"Thermopylae", nl:"Thermopylae", map:"b", seed:9101, hpMult:17.17, needs:"g2",
    waves:[ [ {line:_fid("spa","Spartiates"),n:7,gap:14,lvl:39} ],
            [ {line:_fid("spa","Sciritas"),n:6,gap:14,lvl:39}, {line:_fid("spa","Perioecus"),n:4,gap:14,lvl:39} ],
            [ {line:_fid("spa","Trecentus"),n:6,gap:12,lvl:39} ],
            [ {line:_fid("spa","Polemarchus"),n:3,gap:18,lvl:39}, {line:_fid("spa","Trecentus"),n:6,gap:12,lvl:39}, {line:_fid("spa","Sciritas"),n:4,gap:12,lvl:39} ] ],
    reward:{ aes:1200, frumentum:840, gloria:58 } },
  { id:"la2", region:"laconia", nm:"Sparta", nl:"De strijd om Sparta", map:"a", seed:9202, hpMult:12.72, needs:"la1",
    waves:[ [ {line:_fid("spa","Trecentus"),n:8,gap:12,lvl:41} ],
            [ {line:_fid("spa","Sciritas"),n:8,gap:10,lvl:41}, {line:_fid("spa","Polemarchus"),n:2,gap:20,lvl:41} ],
            [ {line:_fid("spa","Trecentus"),n:7,gap:10,lvl:41}, {line:_fid("myt","Lupus Martius"),n:3,gap:20,lvl:41} ],
            [ {line:_fid("spa","Polemarchus"),n:5,gap:14,lvl:41}, {line:_fid("spa","Trecentus"),n:8,gap:10,lvl:41}, {line:_fid("spa","Sciritas"),n:6,gap:10,lvl:41} ] ],
    reward:{ aes:1300, frumentum:910, gloria:62 } },
  /* Troia (opent na la2) */
  { id:"t1", region:"troia", nm:"Muri Troiae", nl:"De muren van Troje", map:"b", seed:3101, hpMult:8.23, needs:"la2",
    waves:[ [ {line:_fid("tro","Propugnator"),n:6,gap:20,lvl:43} ],
            [ {line:_fid("tro","Bellator curru"),n:5,gap:18,lvl:43}, {line:_fid("tro","Sagittarius Lycius"),n:4,gap:18,lvl:43} ],
            [ {line:_fid("tro","Sagittarius Lycius"),n:6,gap:16,lvl:43} ],
            [ {line:_fid("tro","Custos Pergami"),n:6,gap:16,lvl:43}, {line:_fid("tro","Bellator curru"),n:4,gap:16,lvl:43}, {line:_fid("gra","Lochagus"),n:2,gap:20,lvl:43} ] ],
    reward:{ aes:240, frumentum:160, gloria:14 } },
  { id:"t2", region:"troia", nm:"Equus ligneus", nl:"Het houten paard", map:"a", seed:3202, hpMult:3.49, needs:"t1",
    waves:[ [ {line:_fid("tro","Bellator curru"),n:7,gap:16,lvl:44} ],
            [ {line:_fid("tro","Custos Pergami"),n:7,gap:18,lvl:44}, {line:_fid("tro","Sagittarius Lycius"),n:4,gap:18,lvl:44} ],
            [ {line:_fid("myt","Harpyia"),n:4,gap:20,lvl:44}, {line:_fid("tro","Propugnator"),n:6,gap:16,lvl:44} ],
            [ {line:_fid("myt","Gryps"),n:3,gap:22,lvl:44}, {line:_fid("tro","Bellator curru"),n:6,gap:14,lvl:44}, {line:_fid("tro","Custos Pergami"),n:6,gap:16,lvl:44} ] ],
    reward:{ aes:300, frumentum:200, gloria:18 } },
  /* Themiscyra (opent na t2) */
  { id:"th1", region:"themiscyra", nm:"Themiscyra", nl:"Het rijk van de Amazones", map:"a", seed:11101, hpMult:12.29, needs:"t2",
    waves:[ [ {line:_fid("ama","Sagittaria"),n:8,gap:14,lvl:45} ],
            [ {line:_fid("ama","Peltasta Amazon"),n:7,gap:14,lvl:45} ],
            [ {line:_fid("ama","Sagittaria equestris"),n:6,gap:14,lvl:45}, {line:_fid("ama","Sagittaria"),n:4,gap:14,lvl:45} ],
            [ {line:_fid("ama","Securifera"),n:6,gap:14,lvl:45}, {line:_fid("ama","Sagittaria equestris"),n:5,gap:12,lvl:45} ] ],
    reward:{ aes:1600, frumentum:1120, gloria:74 } },
  { id:"th2", region:"themiscyra", nm:"Hippolyte", nl:"De strijd om Hippolyte", map:"b", seed:11202, hpMult:3.33, needs:"th1",
    waves:[ [ {line:_fid("ama","Securifera"),n:8,gap:12,lvl:46} ],
            [ {line:_fid("ama","Sagittaria equestris"),n:8,gap:10,lvl:46}, {line:_fid("ama","Peltasta Amazon"),n:4,gap:14,lvl:46} ],
            [ {line:_fid("ama","Sagittaria"),n:9,gap:10,lvl:46}, {line:_fid("myt","Gryps"),n:3,gap:20,lvl:46} ],
            [ {line:_fid("ama","Securifera"),n:7,gap:10,lvl:46}, {line:_fid("ama","Sagittaria equestris"),n:7,gap:10,lvl:46}, {line:_fid("myt","Equus alatus"),n:3,gap:20,lvl:46} ] ],
    reward:{ aes:1800, frumentum:1260, gloria:80 } },
  /* Persis (opent na th2) */
  { id:"pe1", region:"persis", nm:"Via regia", nl:"De koningsweg", map:"b", seed:6101, hpMult:12.35, needs:"th2",
    waves:[ [ {line:_fid("per","Sparabara"),n:7,gap:16,lvl:47} ],
            [ {line:_fid("per","Eques Persa"),n:6,gap:14,lvl:47}, {line:_fid("per","Magus"),n:3,gap:20,lvl:47} ],
            [ {line:_fid("per","Sagittarius Scytha"),n:7,gap:14,lvl:47} ],
            [ {line:_fid("per","Immortalis"),n:6,gap:14,lvl:47}, {line:_fid("per","Cataphractus"),n:4,gap:16,lvl:47} ] ],
    reward:{ aes:640, frumentum:440, gloria:34 } },
  { id:"pe2", region:"persis", nm:"Persepolis", nl:"Persepolis", map:"a", seed:6202, hpMult:5.06, needs:"pe1",
    waves:[ [ {line:_fid("per","Immortalis"),n:8,gap:12,lvl:48} ],
            [ {line:_fid("per","Cataphractus"),n:6,gap:12,lvl:48}, {line:_fid("per","Archimagus"),n:3,gap:18,lvl:48} ],
            [ {line:_fid("per","Sagittarius Scytha"),n:8,gap:10,lvl:48} ],
            [ {line:_fid("per","Melophorus"),n:4,gap:16,lvl:48}, {line:_fid("per","Clibanarius"),n:5,gap:14,lvl:48}, {line:_fid("per","Immortalis"),n:6,gap:12,lvl:48} ] ],
    reward:{ aes:740, frumentum:510, gloria:38 } },
  /* Aegyptus (opent na pe2) */
  { id:"ae1", region:"aegyptus", nm:"Ad Nilum", nl:"Aan de Nijl", map:"a", seed:5101, hpMult:36.26, needs:"pe2",
    waves:[ [ {line:_fid("aeg","Machimus"),n:6,gap:18,lvl:49} ],
            [ {line:_fid("aeg","Sagittarius Aegyptius"),n:6,gap:16,lvl:49} ],
            [ {line:_fid("aeg","Auriga Aegyptius"),n:5,gap:16,lvl:49}, {line:_fid("aeg","Scriba"),n:3,gap:20,lvl:49} ],
            [ {line:_fid("aeg","Satelles"),n:5,gap:16,lvl:49}, {line:_fid("aeg","Sagittarius Nubius"),n:4,gap:16,lvl:49} ] ],
    reward:{ aes:480, frumentum:330, gloria:26 } },
  { id:"ae2", region:"aegyptus", nm:"Pyramides", nl:"De piramiden", map:"b", seed:5202, hpMult:4.25, needs:"ae1",
    waves:[ [ {line:_fid("aeg","Satelles"),n:7,gap:14,lvl:50} ],
            [ {line:_fid("aeg","Bellator curru Aegyptius"),n:6,gap:14,lvl:50}, {line:_fid("aeg","Sacerdos Isidis"),n:3,gap:20,lvl:50} ],
            [ {line:_fid("aeg","Sagittarius Nubius"),n:7,gap:12,lvl:50} ],
            [ {line:_fid("aeg","Custos Pharaonis"),n:3,gap:20,lvl:50}, {line:_fid("aeg","Bellator curru Aegyptius"),n:6,gap:12,lvl:50}, {line:_fid("aeg","Satelles"),n:6,gap:12,lvl:50} ] ],
    reward:{ aes:560, frumentum:390, gloria:30 } },
  /* Africa (opent na ae2) */
  { id:"af1", region:"africa", nm:"Carthago", nl:"Het beleg van Carthago", map:"a", seed:7101, hpMult:8.83, needs:"ae2",
    waves:[ [ {line:_fid("car","Libyus"),n:7,gap:16,lvl:50} ],
            [ {line:_fid("car","Funditor Balearicus"),n:7,gap:14,lvl:50} ],
            [ {line:_fid("car","Eques Numida"),n:6,gap:14,lvl:50}, {line:_fid("car","Veteranus Libyus"),n:4,gap:18,lvl:50} ],
            [ {line:_fid("car","Elephantus bellicus"),n:3,gap:24,lvl:50}, {line:_fid("car","Veteranus Libyus"),n:6,gap:14,lvl:50} ] ],
    reward:{ aes:820, frumentum:570, gloria:42 } },
  { id:"af2", region:"africa", nm:"Ad Zamam", nl:"Bij Zama", map:"b", seed:7202, hpMult:6.86, needs:"af1",
    waves:[ [ {line:_fid("car","Veteranus Libyus"),n:8,gap:12,lvl:50} ],
            [ {line:_fid("car","Numida nobilis"),n:7,gap:12,lvl:50}, {line:_fid("car","Funditor Balearicus"),n:5,gap:14,lvl:50} ],
            [ {line:_fid("car","Elephantus bellicus"),n:5,gap:18,lvl:50} ],
            [ {line:_fid("car","Elephantus turritus"),n:3,gap:24,lvl:50}, {line:_fid("car","Miles sacer"),n:6,gap:12,lvl:50}, {line:_fid("car","Numida nobilis"),n:5,gap:12,lvl:50} ] ],
    reward:{ aes:920, frumentum:640, gloria:46 } },
];
for(const m of CASTRA_P_MISSIONS){ if(!m.region) m.region = "latium"; }

/* Uiterlijk per vorm: avatar-lagen per volk, rol en tier (castraFormLook, castra-troops.js). */
function castraPLook(lineId){ return castraFormLook(castraLine(lineId)); }

/* ---------- pad ---------- */
function castraPPathFrom(poly){
  const pts = poly.map(p=>[p[0]*1000+500, p[1]*1000+500]);
  const seg = []; let len = 0;
  for(let i=0;i<pts.length-1;i++){
    const d = Math.abs(pts[i+1][0]-pts[i][0]) + Math.abs(pts[i+1][1]-pts[i][1]);
    seg.push({ a:pts[i], b:pts[i+1], d, start:len }); len += d;
  }
  return { pts, seg, len };
}
function castraPPath(mapId){ return castraPPathFrom(CASTRA_P_MAPS[mapId].path); }
// Een kaart kan meerdere banen hebben (lanes): vijanden verdelen zich om en om over de banen (deterministisch).
function castraPPaths(mapId){ const M = CASTRA_P_MAPS[mapId]; return (M.lanes || [M.path]).map(castraPPathFrom); }
/* Poorten en splitsingen (alleen solo, sim.viaOn; weergave in castra-tdvia.js).
   Banen met hetzelfde beginpunt vormen samen één poort. Een baan die in M.cav staat, is de brede omweg van die poort:
   ruiters en snelle vijanden (rol velox) nemen die, de rest de gewone weg. Per golf zijn alleen bepaalde poorten open. */
function castraPViaInfo(mapId){
  const M = CASTRA_P_MAPS[mapId], L = M.lanes || [M.path], gates = [];
  L.forEach((P,i)=>{ const k = P[0][0]+","+P[0][1]; let g = gates.find(x=>x.k===k);
    if(!g){ g = { k, at:P[0], lanes:[], cav:null, n:0 }; gates.push(g); }
    if(M.cav && M.cav.indexOf(i)>=0 && g.cav==null) g.cav = i; else g.lanes.push(i); });
  gates.forEach(g=>{ if(!g.lanes.length){ g.lanes.push(g.cav); g.cav = null; } });
  return gates;
}
// Een pad dat halverwege verandert (M.change = { wave, open:[banen die pas vanaf golf `wave` open gaan], close:[banen die dan dichtgaan] }).
function castraPChange(mission){ const M = CASTRA_P_MAPS[mission.map], c = M && M.change; return (c && c.wave>0 && c.wave < mission.waves.length) ? c : null; }
function castraPLaneOpen(mission, lane, w){ const c = castraPChange(mission); if(!c) return true; return w >= c.wave ? c.close.indexOf(lane)<0 : c.open.indexOf(lane)<0; }
function castraPGateAvail(mission, gates, w){
  const out = []; gates.forEach((G,i)=>{ if(G.lanes.concat(G.cav!=null ? [G.cav] : []).some(l=>castraPLaneOpen(mission, l, w))) out.push(i); });
  return out.length ? out : [0];
}
// Poortrooster: welke poorten per golf open zijn. Vast per missie (eigen rng, de rest van de simulatie verandert niet);
// de laatste golf komt uit alle (beschikbare) poorten, bij drie poorten de voorlaatste uit twee.
function castraPGateSched(mission, nG, gates){
  const W = mission.waves.length;
  if(mission.gates) return mission.gates.map(a=>a.slice());
  const all = Array.from({length:nG},(_,i)=>i), avail = w=>gates ? castraPGateAvail(mission, gates, w) : all;
  if(nG<2) return mission.waves.map(()=>[0]);
  const rng = castraRng(((mission.seed|0)*7+13)|0), out = []; let prev = -1;
  for(let w=0; w<W; w++){
    const av = avail(w), n = av.length;
    if(w===W-1 && W>1){ out.push(av.slice()); continue; }
    if(n===1){ out.push([av[0]]); prev = av[0]; continue; }
    let gi = w===0 ? 0 : Math.floor(rng()*n); if(av[gi]===prev) gi = (gi+1)%n;
    if(n>=3 && w===W-2 && W>2){ const hi = (gi+1+Math.floor(rng()*(n-1)))%n; out.push([av[gi],av[hi]].sort()); prev = -1; continue; }
    out.push([av[gi]]); prev = av[gi];
  }
  return out;
}
function castraPGatesFor(sim, w){
  if(!sim.gateSched) sim.gateSched = castraPGateSched(sim.mission, sim.gates.length, sim.gates);
  return sim.gateSched[Math.max(0, Math.min(w, sim.gateSched.length-1))] || [0];
}
function castraPIsFast(line, role){ return role==="velox" || castraLine(line).type==="cav"; }
function castraPLaneFor(sim, q){
  if(q.gate==null || !sim.gates[q.gate]){ const lane = sim.paths.length>1 ? sim.spawnN % sim.paths.length : 0; return lane; }
  const G = sim.gates[q.gate], w = q.w==null ? sim.wave : q.w, op = l=>castraPLaneOpen(sim.mission, l, w);
  const main = G.lanes.filter(op), cav = (G.cav!=null && op(G.cav)) ? G.cav : null;
  if(cav!=null && (castraPIsFast(q.line, q.role) || !main.length)) return cav;
  if(!main.length) return G.lanes[0];
  return main[(G.n++) % main.length];
}
/* Sluisdeur (cataracta) die je zelf dichtdoet: M.claustra = { lane, at:[x,y] } (alleen solo; sim.clau wordt gezet in castra-tdgate.js).
   Dicht: vijanden op die baan blijven vóór de deur staan en hakken erop in (zoals bij het fort: 8 per slag); nieuwe vijanden van
   dezelfde poort nemen, als die er is, de andere weg. Breekt de deur, dan blijft hij open tot het eind van de golf; na elke golf
   is hij weer heel. Openen en sluiten kan altijd, met een korte wachttijd (cd). */
const CASTRA_P_CLAU = { hp:400, cd:40, stand:450, gap:300, front:3 };
function castraPClauMake(sim){
  const M = CASTRA_P_MAPS[sim.mission.map], C = M && M.claustra; if(!C || !sim.paths[C.lane]) return null;
  const P = sim.paths[C.lane], cx = C.at[0]*1000+500, cy = C.at[1]*1000+500, inR = (v,a,b)=>v>=Math.min(a,b) && v<=Math.max(a,b);
  const s = P.seg.find(s=>(s.a[0]===s.b[0] && cx===s.a[0] && inR(cy, s.a[1], s.b[1])) || (s.a[1]===s.b[1] && cy===s.a[1] && inR(cx, s.a[0], s.b[0])));
  if(!s) return null;
  return { lane:C.lane, at:C.at.slice(), prog:s.start + Math.abs(cx-s.a[0]) + Math.abs(cy-s.a[1]), hp:CASTRA_P_CLAU.hp, max:CASTRA_P_CLAU.hp, closed:false, broken:false, cdUntil:0 };
}
function castraPClauToggle(sim){ const c = sim.clau; if(!c || sim.over || c.broken || sim.clauQ || c.cdUntil > sim.tick) return false; sim.clauQ = true; return true; }
// Met een dichte deur: een andere weg van dezelfde poort, als die er is.
const _castraPLaneForClau0 = castraPLaneFor;
castraPLaneFor = function(sim, q){
  const L = _castraPLaneForClau0(sim, q), c = sim.clau;
  if(!c || !c.closed || L!==c.lane || q.gate==null || !sim.gates[q.gate]) return L;
  const G = sim.gates[q.gate], w = q.w==null ? sim.wave : q.w;
  const alt = G.lanes.concat(G.cav!=null ? [G.cav] : []).filter(l=>l!==L && castraPLaneOpen(sim.mission, l, w));
  if(alt.length){ sim.stat.clauRe = (sim.stat.clauRe||0)+1; return alt[0]; }
  return L;
};
/* Vliegende vijanden (alleen solo, sim.flyOn; weergave castra-tdboss.js): ze vliegen in een rechte lijn van hun poort naar het fort,
   over bochten, vallen, de sluisdeur en het voetvolk heen. Voetvolk en ruiters kunnen ze niet raken; boogschutters, hulptroepen,
   mythische soldaten, de held en het fort wel. Ze vliegen langzamer dan ze zouden lopen (spd %), want hun weg is korter. */
const CASTRA_P_FLY = { lines:["myt_harpyia","myt_gryps","myt_equusalatus","myt_draco","myt_draco2","myt_aquila","myt_aquilaiovis","myt_phoenix","myt_pullusalatus","myt_pullusgrypis"], spd:70, cantHit:["inf","cav"] };
function castraPIsFlyer(sim, line){ return !!(sim.flyOn && CASTRA_P_FLY.lines.indexOf(line)>=0); }
function castraPFlyLane(sim, L){
  const fl = sim.flyLanes || (sim.flyLanes = {}); if(fl[L]!=null) return fl[L];
  const P = sim.paths[L], a = P.pts[0], b = P.pts[P.pts.length-1], d = Math.abs(b[0]-a[0]) + Math.abs(b[1]-a[1]);
  sim.paths.push({ pts:[a, b], seg:[{ a, b, d, start:0 }], len:d, fly:true });
  return (fl[L] = sim.paths.length-1);
}
/* Bazen met fases (alleen solo, sim.bossOn): in de laatste golf van de tweede missie van elke regio komt na de andere vijanden een
   aanvoerder (CASTRA_P_BOSS.list). Veel levenspunten, slaat het fort vier keer zo hard. Fase 1 bij 66%: hij roept hulp (vocat:
   een paar soldaten verschijnen vlak achter hem). Fase 2 bij 33%: hij wordt woest (furit: sneller en met pantser). */
const CASTRA_P_BOSS = { hp:12, lvlPlus:2, fortMul:4, pctDiv:5, gap:40, phases:[ { at:66, k:"vocat", n:3 }, { at:33, k:"furit", spd:35, red:35 } ],
  list:{
    m3: { line:"rom_optio",            hp:12, la:"Turnus",          nl:"de koning van de Rutuliërs" },
    ro2:{ line:"gla_primuspalus",      hp:16, la:"Spartacus",       nl:"de opstandige gladiator" },
    ga2:{ line:"gal_soldurius",        hp:6, la:"Vercingetorix",   nl:"de koning van de Galliërs" },
    gm2:{ line:"ger_comes",            hp:16, la:"Arminius",        nl:"de aanvoerder van de Germanen" },
    g2: { line:"myt_cyclopspastor",    hp:16, la:"Polyphemus",      nl:"de cycloop" },
    la2:{ line:"spa_polemarchus",      hp:6, la:"Leonidas",        nl:"de koning van Sparta" },
    t2: { line:"tro_custospergami",    hp:14, la:"Hector",          nl:"de held van Troje" },
    th2:{ line:"ama_securifera",       hp:16, la:"Hippolyte",       nl:"de koningin van de Amazones" },
    pe2:{ line:"per_melophorus",       hp:16, la:"Xerxes",          nl:"de koning van de Perzen" },
    ae2:{ line:"myt_mumia",            hp:10, la:"Mumia regis",     nl:"de mummie van de koning" },
    af2:{ line:"car_elephantusturrit", hp:16, la:"Hannibal",        nl:"de veldheer van Carthago" },
  } };
// Effecten die een percentage van de levenspunten afhalen (fort, held, kaarten, vallen) doen bij een baas maar een deel (pctDiv).
function castraPHpRef(e){ return e.boss ? Math.floor(e.maxHp/CASTRA_P_BOSS.pctDiv) : e.maxHp; }
function castraPBossOf(mission){ return (mission && CASTRA_P_BOSS.list[mission.id]) || null; }
// de soldaten die de baas te hulp roept: de eerste gewone (niet vliegende, zonder rol) soort uit de laatste golf
function castraPBossCallLine(mission){ const last = mission.waves[mission.waves.length-1], g = last.find(x=>!x.role && CASTRA_P_FLY.lines.indexOf(x.line)<0) || last[0]; return g; }
// Na de laatste golf de baas in de rij zetten (door dezelfde poort als de laatste vijand).
const _castraPStartWaveBoss0 = castraPStartWave;
castraPStartWave = function(sim){
  const ok = _castraPStartWaveBoss0.apply(this, arguments);
  const D = sim.bossOn && castraPBossOf(sim.mission);
  if(ok && D && sim.wave === sim.mission.waves.length-1){
    let lvl = 1; sim.mission.waves.forEach(w=>w.forEach(g=>{ lvl = Math.max(lvl, g.lvl); }));
    const lastQ = sim.queue.reduce((a,q)=>!a || q.at > a.at ? q : a, null);
    const q = { at:(lastQ ? lastQ.at : sim.tick) + CASTRA_P_BOSS.gap, line:D.line, lvl:lvl + CASTRA_P_BOSS.lvlPlus, hp:Math.round(100*(D.hp || CASTRA_P_BOSS.hp)/(sim.mission.heroicF||1))/100, role:null, boss:sim.mission.id };
    if(lastQ && lastQ.gate!=null){ q.gate = lastQ.gate; q.w = lastQ.w; }
    sim.queue.push(q); sim.queue.sort((a,b)=>a.at-b.at);
  }
  return ok;
};
function castraPBossInit(sim, e, q){ e.boss = { id:q.boss, ph:0 }; sim.events.push({ k:"boss", e:e.id, id:q.boss }); }
function castraPBossStep(sim){
  sim.enemies.forEach(e=>{
    if(!e.boss || e.hp<=0) return; const P = CASTRA_P_BOSS.phases[e.boss.ph]; if(!P || e.hp*100 > P.at*e.maxHp) return;
    e.boss.ph++;
    if(P.k==="vocat"){
      const g = castraPBossCallLine(sim.mission), R = g.role ? CASTRA_P_ROLES[g.role] : null;
      for(let i=0;i<P.n;i++){
        const st = castraPEnemyStats(g.line, g.lvl, sim.rng, sim.mission.hpMult*CASTRA_P.enemyHpMult*(g.hp||1));
        const p = Math.max(0, e.prog - 500*(i+1)), pos = castraPPos(sim.paths[e.lane||0], p);
        sim.enemies.push({ id:sim.nextId++, line:g.line, type:castraLine(g.line).type, lvl:g.lvl, st, hp:st.vita, maxHp:st.vita, prog:p,
          speed: Math.round((CASTRA_P.speedBase + st.celeritas*CASTRA_P.speedPerCel) * ((sim.mods&&sim.mods.spd)||1)), x:pos[0], y:pos[1], fly:false,
          lane:e.lane, role:null, red:0, prot:0, hc:0, called:true });
      }
    } else if(P.k==="furit"){ e.speed = Math.round(e.speed*(100+P.spd)/100); e.red = Math.max(e.red||0, P.red); e.furor = true; }
    sim.stat.bossPh = (sim.stat.bossPh||0)+1; sim.events.push({ k:"bossPhase", e:e.id, ph:e.boss.ph, kind:P.k });
  });
}
// Bewegen met de deur: maximaal tot vlak voor de deur; wie daar staat, hakt erop in.
function castraPClauMove(sim, e, sp){
  const c = sim.clau;
  if(!c || !c.closed || e.lane!==c.lane || e.prog > c.prog - CASTRA_P_CLAU.stand){ e.atGate = false; e.prog += sp; return; }
  // in een rij voor de deur: de eerste vooraan, elke volgende 0,3 tegel verder terug
  const cap = Math.max(0, c.prog - CASTRA_P_CLAU.stand - CASTRA_P_CLAU.gap*(c.q||0));
  e.prog = Math.max(e.prog, Math.min(e.prog + sp, cap)); e.atGate = e.prog >= cap;
  if(!e.atGate) return; const rank = c.q||0; c.q = rank+1;
  sim.stat.clauT = (sim.stat.clauT||0)+1;
  if(rank >= CASTRA_P_CLAU.front) return;      // alleen de voorste drie kunnen bij de deur
  const F = CASTRA_P_FORT; if(e.gh==null) e.gh = F.hitEvery>>1;
  if(--e.gh > 0) return; e.gh = F.hitEvery;
  const d = F.hit*(e.type==="myth"?F.mythMul:1) + (e.role ? CASTRA_P_ROLES[e.role].leak*F.roleHit : 0);
  c.hp -= d; sim.events.push({ k:"clauHit", e:e.id, dmg:d });
  if(c.hp<=0){ c.hp = 0; c.closed = false; c.broken = true; sim.stat.clauBreak = (sim.stat.clauBreak||0)+1; sim.events.push({ k:"clauBreak" }); sim.enemies.forEach(o=>{ o.atGate = false; o.gh = null; }); }
}
function castraPPos(path, prog){
  const p = Math.min(prog, path.len-1);
  const s = path.seg.find(x=>p < x.start + x.d) || path.seg[path.seg.length-1];
  const t = s.d ? (p - s.start) / s.d : 0;
  return [ Math.floor(s.a[0] + (s.b[0]-s.a[0])*t), Math.floor(s.a[1] + (s.b[1]-s.a[1])*t) ];
}
function castraPPathCells(mapId){
  const cells = {}, M = CASTRA_P_MAPS[mapId];
  (M.lanes || [M.path]).forEach(P=>{
    for(let i=0;i<P.length-1;i++){
      const [x0,y0] = P[i], [x1,y1] = P[i+1];
      for(let x=Math.min(x0,x1); x<=Math.max(x0,x1); x++) for(let y=Math.min(y0,y1); y<=Math.max(y0,y1); y++) cells[x+","+y] = 1;
    }
  });
  return cells;
}

/* ---------- Latijns verkenningsbericht (leesopdracht) ---------- */
const CASTRA_P_ORD = [ ["Prima","Eerste"], ["Secunda","Tweede"], ["Tertia","Derde"], ["Quarta","Vierde"] ];
function castraPScout(m){
  const la = [], nl = [];
  m.waves.forEach((w,i)=>{
    const types = []; w.forEach(g=>{ const t = castraLine(g.line).type; if(!types.includes(t)) types.push(t); });
    const L = types.map(t=>CASTRA_TYPE_LA[t].pl), N = types.map(t=>CASTRA_TYPE_LA[t].nl_pl);
    const o = CASTRA_P_ORD[i] || CASTRA_P_ORD[3];
    la.push(`${o[0]} ala: ${L.join(" et ")} veniunt.`);
    nl.push(`${o[1]} golf: ${N.join(" en ")} komen.`);
  });
  return { la: la.join(" "), nl: nl.join(" ") };
}

/* ---------- simulatie (deterministisch, geen DOM) ---------- */
function castraPEnemyStats(lineId, lvl, rng, hpMult){
  const indoles = {}; CASTRA_STATS.forEach(st=>{ indoles[st.id] = Math.floor(rng()*8); });
  const ing = CASTRA_INGENIA[Math.floor(rng()*CASTRA_INGENIA.length)].id;
  const s = { line:lineId, lvl, indoles, ingenium:ing };
  const st = castraStats(s);
  st.vita = Math.max(1, Math.round(st.vita * hpMult));
  return st;
}
function castraPSim(mission, towerSoldiers){
  const paths = castraPPaths(mission.map), path = paths[0];
  const sim = {
    mission, path, paths, gates: castraPViaInfo(mission.map), gateSched:null, viaOn:false, spawnN:0, tick:0, rng: castraRng(mission.seed), baseHp: CASTRA_P.baseHp, wave:-1, waveActive:false,
    queue:[], enemies:[], towers:[], hero:null, traps:[], upOn:false, aurum:0, upQ:[], earlyQ:false, clau:null, clauQ:false, standards:[], pw:{}, pwQ:[], aegis:0, blockOn:false, nextId:1, kills:0, leaked:0, over:null, events:[],
    stat:{ dmg:{}, prev:0, heal:0, pers:0, imp:0, muri:0, leaks:[] },      // gevechtsstatistiek voor het rapport (geen invloed op de uitkomst)
    cmdOn:false, energy:0, cmd:{ impete:0, state:0 }, cmdQ:[], cmdLog:[],      // bevelen (alleen aan in solo-gevechten, zie castraBStart)
    fortOn: !mission.endless && mission.id!=="legio" && mission.fort!==false, fortHp:null, fortMax:0, fortPm:CASTRA_P_FORT.pm, fortCd:0,
    // versterkingen van het fort (castra-fortup.js zet ze bij de start): extra punten, tempo, bereik, aantal doelen, ballista, herstel, kokende olie
    fortExtra:0, fortCdBase:CASTRA_P_FORT.cd, fortRange:CASTRA_P_FORT.range, fortMulti:1, fortBallista:0, fortShots:0, fortRegenPm:0, fortBurnPm:0,
  };
  towerSoldiers.forEach(t=>sim.towers.push(castraPMakeTower(sim, t.s, t.x, t.y)));
  return sim;
}
function castraPMakeTower(sim, s, x, y){
  let st, type, look = null, skIds = [];
  if(s.snap){ st = s.snap.st; type = s.snap.type; look = s.snap.look || null; skIds = s.snap.sk || []; }
  else if(s.hero){ st = castraHeroStats(s.h); type = CASTRA_HERO_DATA[s.h.id].type; look = CASTRA_HERO_DATA[s.h.id].look; skIds = castraHeroSkillIds(s.h); }
  else { st = s.dux ? { ...CASTRA_V_BAL.dux } : castraStats(s); type = castraLine(s.line).type; if(!s.dux) skIds = castraSkillIds(s); }
  const sk = castraSkillAgg(skIds);
  const range = Math.round((CASTRA_P.rangeBase + st.ambitus*CASTRA_P.rangePerAmb)*(100+sk.rng)/100);
  const cooldown = Math.max(CASTRA_P.cdMin, Math.round((CASTRA_P.cdBase - st.celeritas*CASTRA_P.cdPerCel)*(100-sk.cd)/100));
  return { id:sim.nextId++, sid:s.id, line:s.line, spr:(s.hero ? castraHeroFormId(s.h) : null), look, type, owner:s.owner||null, x, y, cx:x*1000+500, cy:y*1000+500, st, cd:0,
           range, cooldown, buffed:false, sk, skIds, hits:0, charge: sk.charge ? sk.charge.hits : 0, aura:0 };
}
// Automatische golf (eindeloze Colosseum-modus): golf k start op een vaste tick, ook als de vorige nog loopt.
function castraPAutoWave(sim){
  sim.wave++; sim.waveActive = true;
  sim.towers.forEach(t=>{ if(t.sk && t.sk.charge) t.charge = t.sk.charge.hits; });
  let t = sim.tick + CASTRA_P.startDelay;
  sim.mission.waves[sim.wave].forEach(g=>{
    for(let i=0;i<g.n;i++){ sim.queue.push({ at:t, line:g.line, lvl:g.lvl, hp:g.hp, role:g.role }); t += g.gap; }
  });
  sim.queue.sort((a,b)=>a.at-b.at);
}
// Start de volgende golf (maakt de spawnrij).
function castraPStartWave(sim){
  if(sim.over || sim.waveActive) return false;
  sim.wave++;
  if(sim.wave >= sim.mission.waves.length){ sim.wave = sim.mission.waves.length-1; return false; }
  sim.waveActive = true;
  sim.towers.forEach(t=>{ if(t.sk && t.sk.charge) t.charge = t.sk.charge.hits; });
  let t = sim.tick + CASTRA_P.startDelay, k = 0;
  const open = sim.viaOn ? castraPGatesFor(sim, sim.wave) : null;
  sim.mission.waves[sim.wave].forEach(g=>{
    for(let i=0;i<g.n;i++){ const q = { at:t, line:g.line, lvl:g.lvl, hp:g.hp, role:g.role }; if(open){ q.gate = open[(k++) % open.length]; q.w = sim.wave; } sim.queue.push(q); t += g.gap; }
  });
  sim.queue.sort((a,b)=>a.at-b.at);
  return true;
}
function castraPTypeMul(att, def){
  const A = CASTRA_TYPES[att], D = CASTRA_TYPES[def];
  if(A && A.beats===def) return [3,2];
  if(D && D.beats===att) return [3,4];
  return [1,1];
}
/* ---------- vijandrollen (data: castra-roles.js) ---------- */
// Schade na verdediging van de vijand (zware krijger: eigen pantser; schilddrager: aura voor naburige vijanden).
function castraPDmgTaken(e, dmg){
  const d0 = dmg;
  if(e.red) dmg = Math.max(1, Math.floor(dmg*(100-e.red)/100));
  if(e.prot) dmg = Math.max(1, Math.floor(dmg*(100-e.prot)/100));
  return dmg;
}
// Schade toebrengen aan een vijand (met pantser/schild) en bijhouden voor het rapport.
function castraPApply(sim, t, e, d){
  const f = ((e.red||e.prot) && !(t && t.spec==="certus")) ? castraPDmgTaken(e, d) : d;   // Scherpschutter: pantser en schilden helpen niet
  if(f<d) sim.stat.prev += d-f;
  sim.stat.dmg[t.id] = (sim.stat.dmg[t.id]||0) + Math.max(0, Math.min(f, e.hp));
  e.hp -= f; return f;
}
// Per tik: schilddragers beschermen naburige vijanden, genezers herstellen ze (deterministisch, vaste volgorde).
function castraPRoles(sim){
  const en = sim.enemies, A = CASTRA_P_ROLES;
  en.forEach(e=>{ e.prot = 0; });
  en.forEach(s=>{
    if(s.role!=="scutarius") return; const R = A.scutarius, r2 = R.radius*R.radius;
    en.forEach(o=>{ if(o!==s){ const dx=o.x-s.x, dy=o.y-s.y; if(dx*dx+dy*dy <= r2 && R.prot > o.prot) o.prot = R.prot; } });
  });
  en.forEach(m=>{
    if(m.role!=="medicus" || m.hp<=0) return; const R = A.medicus;
    if(m.hc>0){ m.hc--; return; }
    const r2 = R.radius*R.radius; let did = false;
    en.forEach(o=>{ if(o!==m && o.hp>0 && o.hp<o.maxHp){ const dx=o.x-m.x, dy=o.y-m.y;
      if(dx*dx+dy*dy <= r2){
        const room = Math.floor(o.maxHp*R.cap/100) - (o.healed||0);       // één vijand kan in totaal maar een deel van zijn levenspunten terugkrijgen
        const amt = Math.min(room, Math.max(1, Math.floor(o.maxHp*R.heal/100)), o.maxHp-o.hp);
        if(amt>0){ o.hp += amt; o.healed = (o.healed||0)+amt; sim.stat.heal += amt; sim.events.push({ k:"heal", m:m.id, e:o.id }); did = true; } } } });
    if(did) m.hc = R.every;
  });
}
// Het fort: de levenspunten volgen baseHp (wat van buitenaf aan baseHp verandert, telt mee) en worden aan het eind van de tik teruggeschreven.
function castraPFortSync(sim){
  const F = CASTRA_P_FORT;
  if(sim.fortHp==null){ sim.fortHp = sim.baseHp*F.perLife + (sim.fortExtra||0); sim.fortMax = sim.fortHp; sim.baseHp = Math.ceil(sim.fortHp/F.perLife); sim._bh = sim.baseHp; return; }
  if(sim.baseHp !== sim._bh){ const d = (sim.baseHp - sim._bh)*F.perLife; sim.fortHp += d; if(sim.fortHp > sim.fortMax) sim.fortMax = sim.fortHp; sim._bh = sim.baseHp; }
}
function castraPFortEnd(lane, sim){ const P = sim.paths[lane||0]; return castraPPos(P, P.len-1); }
function castraPStep(sim){
  if(sim.over) return;
  sim.tick++; sim.events.length = 0;
  if(sim.fortOn) castraPFortSync(sim);
  while(sim.cmdQ.length && sim.cmdQ[0].at <= sim.tick){
    const c = sim.cmdQ.shift();
    if(sim.cmdOn && sim.energy>=1 && (c.id==="impete" || c.id==="state")){
      sim.energy--; sim.cmd[c.id] = sim.tick + (c.id==="impete" ? CASTRA_P_CMD.impeteTicks : CASTRA_P_CMD.stateTicks);
      sim.cmdLog.push({ at:sim.tick, id:c.id }); sim.events.push({ k:"cmd", id:c.id });
    }
  }
  if(sim.tgtQ && sim.tgtQ.length){ sim.tgtQ.forEach(q=>{ const t = sim.towers.find(x=>x.id===q.t); if(t) t.tgt = q.m==="first" ? undefined : q.m; }); sim.tgtQ.length = 0; }
  while(sim.upQ.length){ const q = sim.upQ.shift(), t = sim.towers.find(x=>x.id===q.t), c = t && castraPUpCost(t);
    if(t && c!=null && sim.aurum >= c){ sim.aurum -= c; t.up = (t.up||0)+1; t.upSpent = (t.upSpent||0)+c; if(q.spec && t.up===CASTRA_P_UP.max) t.spec = q.spec; castraPUpApply(t); sim.stat.up = (sim.stat.up||0)+1; sim.events.push({ k:"up", t:t.id, lvl:t.up, spec:t.spec||null }); } }
  if(sim.pwQ.length) castraPPowerStep(sim);
  if(sim.earlyQ){ sim.earlyQ = false; castraPEarlyDo(sim); }
  if(sim.clauQ){ sim.clauQ = false; const c = sim.clau;
    if(c && !c.broken && c.cdUntil <= sim.tick){ c.closed = !c.closed; c.cdUntil = sim.tick + CASTRA_P_CLAU.cd; sim.stat.clauN = (sim.stat.clauN||0)+1; sim.events.push({ k:"clau", closed:c.closed });
      if(!c.closed) sim.enemies.forEach(o=>{ o.atGate = false; o.gh = null; }); } }
  { const aw = sim.mission.autoWaves; if(aw && sim.wave+1 < sim.mission.waves.length && sim.tick >= aw.first + (sim.wave+1)*aw.interval) castraPAutoWave(sim); }
  // spawns
  while(sim.queue.length && sim.queue[0].at <= sim.tick){
    const q = sim.queue.shift(), R = q.role ? CASTRA_P_ROLES[q.role] : null;
    const st = castraPEnemyStats(q.line, q.lvl, sim.rng, sim.mission.hpMult*CASTRA_P.enemyHpMult*(q.hp||1)*(R?R.hp:1));
    let lane = castraPLaneFor(sim, q); sim.spawnN++; const fly = castraPIsFlyer(sim, q.line); if(fly) lane = castraPFlyLane(sim, lane);   // vliegers: rechte lijn naar het fort
    sim.enemies.push({ id:sim.nextId++, line:q.line, type:castraLine(q.line).type, lvl:q.lvl, st, hp:st.vita, maxHp:st.vita,
      prog:0, speed: Math.round((CASTRA_P.speedBase + st.celeritas*CASTRA_P.speedPerCel) * ((sim.mods&&sim.mods.spd)||1) * (R?R.spd:1) * (fly ? CASTRA_P_FLY.spd/100 : 1)), x:0, y:0, fly,
      lane, role:q.role||null, red:R?R.red:0, prot:0, hc:0 });
    if(q.boss) castraPBossInit(sim, sim.enemies[sim.enemies.length-1], q);
    if(sim.seaLanes && sim.seaLanes[lane]) sim.enemies[sim.enemies.length-1].ship = true;   // over zee: een schip (castra-tdmare.js)
    if(R){ sim.hasRoles = true; sim.events.push({ k:"newrole", role:q.role }); }
  }
  // bewegen
  if(sim.blockOn) castraPBlockStep(sim);
  if(sim.clau) sim.clau.q = 0;
  sim.enemies.forEach(e=>{ if(e.atFort || e.blockedBy!=null) return; let sp = (e.slowUntil>sim.tick ? Math.round(e.speed*(100-e.slowPct)/100) : e.speed); if(sim.cmd.state>sim.tick) sp = Math.round(sp*CASTRA_P_CMD.stateSpd/100); if(sim.clau) castraPClauMove(sim, e, sp); else e.prog += sp; const p = castraPPos(sim.paths[e.lane||0], e.prog); e.x = p[0]; e.y = p[1]; });
  if(sim.traps.length) castraPTrapStep(sim);
  if(sim.hasRoles) castraPRoles(sim);
  // support-buff (sup-type verhoogt de schade van torens in de buurt)
  sim.towers.forEach(t=>{ t.buffed = false; });
  sim.towers.filter(t=>t.type==="sup").forEach(b=>{
    sim.towers.forEach(t=>{ if(t!==b){ const dx=t.cx-b.cx, dy=t.cy-b.cy; if(dx*dx+dy*dy <= CASTRA_P.buffRadius*CASTRA_P.buffRadius) t.buffed = true; } });
  });
  // auras (vaardigheden): torens in de buurt van een aura-toren krijgen extra schade; "global" geldt voor iedereen
  let gsum = 0;
  sim.towers.forEach(t=>{ t.aura = 0; if(t.sk) gsum += t.sk.global; });
  sim.towers.forEach(b=>{
    if(!b.sk || !b.sk.auraDmg) return; const r2 = b.sk.auraRadius*b.sk.auraRadius;
    sim.towers.forEach(t=>{ if(t!==b){ const dx=t.cx-b.cx, dy=t.cy-b.cy; if(dx*dx+dy*dy <= r2) t.aura += b.sk.auraDmg; } });
  });
  sim.towers.forEach(b=>{ const S = castraPSpecOf(b); if(!S || !S.aura) return; const r2 = S.aura.r*S.aura.r;   // Vaandeldrager (specialisatie)
    sim.towers.forEach(t=>{ if(t!==b){ const dx=t.cx-b.cx, dy=t.cy-b.cy; if(dx*dx+dy*dy <= r2) t.aura += S.aura.dmg; } }); });
  if(sim.tick % CASTRA_P_SPEC.sup[1].heal.every === 0) sim.towers.forEach(b=>{ if(b.spec!=="medicus") return; const H = CASTRA_P_SPEC.sup[1].heal, r2 = H.r*H.r;   // Veldarts
    sim.towers.forEach(t=>{ if(t.type!=="inf" || t.stamina==null || t.downUntil || t.stamina>=t.staminaMax) return; const dx=t.cx-b.cx, dy=t.cy-b.cy;
      if(dx*dx+dy*dy <= r2){ const a = Math.min(t.staminaMax-t.stamina, Math.max(1, Math.floor(t.staminaMax*H.pct/100))); t.stamina += a; sim.stat.spHeal = (sim.stat.spHeal||0)+a; } }); });
  if(sim.standards.length){ const r2 = CASTRA_P_PW.signaR*CASTRA_P_PW.signaR;                          // adelaarsstandaard (castraPAddStandard)
    sim.towers.forEach(t=>{ if(sim.standards.some(s=>{ const dx=t.cx-s.cx, dy=t.cy-s.cy; return dx*dx+dy*dy <= r2; })) t.aura += CASTRA_P_PW.signaDmg; }); }
  // synergieën (vaste regels op basis van type en plek)
  sim.towers.forEach(t=>{ t.synMuri = false; t.synAcies = false; });
  sim.towers.forEach(a=>{
    if(a.type==="inf") sim.towers.some(b=>{ if(b.type==="rng"){ const dx=a.cx-b.cx, dy=a.cy-b.cy; if(dx*dx+dy*dy <= CASTRA_P_SYN.muriR*CASTRA_P_SYN.muriR){ a.synMuri = true; return true; } } return false; });
    else if(a.type==="rng") sim.towers.some(b=>{ if(b.type==="sup"){ const dx=a.cx-b.cx, dy=a.cy-b.cy; if(dx*dx+dy*dy <= CASTRA_P.buffRadius*CASTRA_P.buffRadius){ a.synAcies = true; return true; } } return false; });
  });
  // aanvallen: kies de vijand die het verst op het pad is binnen bereik
  const mods = sim.mods || null, rr = mods && mods.rng ? Math.round(1000*mods.rng)/1000 : 1;
  const hitOne = (t, e, mult)=>{
    const m = castraPTypeMul(t.type, e.type), sk = t.sk;
    let dmg = Math.floor(t.st.impetus*m[0]/m[1]) - Math.floor(e.st.tutela*2/5*Math.max(0, 100-sk.pierce-(t.resPierce||0))/100);
    dmg = Math.max(1, dmg);
    if(t.buffed) dmg = Math.max(1, Math.floor(dmg*(100+CASTRA_P.buffPct)/100));
    const pct = sk.dmg + t.aura + gsum + (mods && mods.type ? (mods.type[t.type]||0) : 0); if(pct) dmg = Math.max(1, Math.floor(dmg*(100+pct)/100));
    if(mods && mods.dmg) dmg = Math.max(1, Math.floor(dmg*mods.dmg));
    if(t.type==="cav" && e.hp*CASTRA_P_SYN.persD < e.maxHp){ const b0 = dmg; dmg = Math.max(1, Math.floor(dmg*CASTRA_P_SYN.persN/CASTRA_P_SYN.persD)); sim.stat.pers += dmg-b0; }   // Persecutio
    if(sim.cmd.impete>sim.tick){ const b1 = dmg; dmg = Math.max(1, Math.floor(dmg*CASTRA_P_CMD.impeteDmg/100)); sim.stat.imp += dmg-b1; }                                          // Impete!
    if(t.up) dmg = Math.max(1, Math.floor(dmg*(100+CASTRA_P_UP.dmg*t.up)/100));                                                                                                 // verbeterd (castraPUpgrade)
    if(t.spec){ const S = castraPSpecOf(t); if(S && S.dmg) dmg = Math.max(1, Math.floor(dmg*(100+S.dmg)/100)); }                                                                 // specialisatie
    if(t.resDmg) dmg = Math.max(1, Math.floor(dmg*(100+t.resDmg)/100));                                                                                                         // onderzoek (castra-fabrica.js)
    return Math.max(1, Math.floor(dmg*(mult||1)));
  };
  sim.towers.forEach(t=>{
    if(t.downUntil) return;                                                       // neergeslagen (castraPBlockStep)
    const SP = t.spec ? castraPSpecOf(t) : null;
    if(SP && SP.terror){ const tr = t.range*rr, tr2 = tr*tr; sim.enemies.forEach(e=>{ const dx=e.x-t.cx, dy=e.y-t.cy; if(dx*dx+dy*dy <= tr2){ e.slowPct = Math.max(e.slowUntil>sim.tick ? (e.slowPct||0) : 0, SP.terror); e.slowUntil = Math.max(e.slowUntil||0, sim.tick+2); } }); }   // Schrik
    if(t.cd>0){ t.cd--; return; }
    let best = null, second = null;
    const trr = t.synAcies ? t.range*rr*CASTRA_P_SYN.aciesPct/100 : t.range*rr, rng2 = trr*trr;
    let bestR = 0, secondR = 0;
    sim.enemies.forEach(e=>{
      if(e.fly && CASTRA_P_FLY.cantHit.indexOf(t.type)>=0) return;   // voetvolk en ruiters kunnen niet bij vliegers
      if(e.ship && !t.naval && CASTRA_P_FLY.cantHit.indexOf(t.type)>=0) return;   // en niet bij schepen, behalve de vloot
      const dx=e.x-t.cx, dy=e.y-t.cy;
      if(dx*dx+dy*dy <= rng2){
        const md = t.tgt;
        const base = !md ? e.prog + (t.type==="rng" && e.role ? (CASTRA_P_ROLES[e.role].prio||0)*1000000 : 0)
                   : md==="last" ? 1000000 - e.prog : md==="strong" ? e.hp*10 : 40000000 - (dx*dx+dy*dy)/1000;   // doelkeuze (castraPSetTarget)
        const rk = base + (e.blockedBy===t.id ? 500000000 : 0);   // voetvolk slaat eerst wie het tegenhoudt   // boogschutters mikken eerst op genezers en schilddragers
        if(!best || rk > bestR){ second = best; secondR = bestR; best = e; bestR = rk; } else if(!second || rk > secondR){ second = e; secondR = rk; }
      }
    });
    if(!best) return;
    const sk = t.sk; t.hits++;
    let mult = 1;
    if(sk.nth && t.hits % sk.nth.n === 0) mult *= sk.nth.mult;
    if(t.charge > 0){ mult *= sk.charge.mult; t.charge--; }
    if(SP && SP.nth && t.hits % SP.nth.n === 0){ mult *= SP.nth.mult; sim.events.push({ k:"spec", t:t.id, id:SP.id }); }   // Stormloop
    const dmg = hitOne(t, best, mult);
    castraPApply(sim, t, best, dmg); t.cd = mods && mods.cd ? Math.max(CASTRA_P.cdMin, Math.round(t.cooldown*mods.cd)) : t.cooldown;
    if(sim.cmd.impete>sim.tick) t.cd = Math.max(CASTRA_P.cdMin, Math.round(t.cd*CASTRA_P_CMD.impeteCd/100));
    if(t.synMuri){ sim.stat.muri++; best.slowPct = Math.max(best.slowPct||0, CASTRA_P_SYN.muriSlow); best.slowUntil = Math.max(best.slowUntil||0, sim.tick + CASTRA_P_SYN.muriTicks); }   // Murus et sagittae
    sim.events.push({ k:"hit", t:t.id, e:best.id, dmg });
    if(sk.slow && t.hits % sk.slow.every === 0){ best.slowPct = Math.max(best.slowPct||0, sk.slow.pct); best.slowUntil = sim.tick + sk.slow.ticks; }
    if(sk.doubleEvery && second && t.hits % sk.doubleEvery === 0){ const d2 = hitOne(t, second, mult); castraPApply(sim, t, second, d2); sim.events.push({ k:"hit", t:t.id, e:second.id, dmg:d2 }); }
    if(SP){   // specialisatie bij niveau III (CASTRA_P_SPEC)
      if(SP.double && second && second.hp>0){ const d2 = hitOne(t, second, mult); castraPApply(sim, t, second, d2); sim.events.push({ k:"hit", t:t.id, e:second.id, dmg:d2 }); }
      if(SP.slow){ best.slowPct = Math.max(best.slowUntil>sim.tick ? (best.slowPct||0) : 0, SP.slow.pct); best.slowUntil = Math.max(best.slowUntil||0, sim.tick + SP.slow.ticks); }
      if(SP.splash){ const r2 = SP.splash.radius*SP.splash.radius;
        sim.enemies.forEach(o=>{ if(o!==best && o.hp>0){ const dx=o.x-best.x, dy=o.y-best.y; if(dx*dx+dy*dy <= r2){ const sd = Math.max(1, Math.floor(dmg*SP.splash.pct/100)); castraPApply(sim, t, o, sd); sim.events.push({ k:"hit", t:t.id, e:o.id, dmg:sd, splash:true }); } } }); }
      if(SP.chain){ const r2 = SP.chain.r*SP.chain.r, near = sim.enemies.filter(o=>o!==best && o.hp>0 && ((o.x-best.x)**2+(o.y-best.y)**2) <= r2)
          .sort((a,b)=>(((a.x-best.x)**2+(a.y-best.y)**2) - ((b.x-best.x)**2+(b.y-best.y)**2)) || a.id-b.id).slice(0, SP.chain.n);
        near.forEach(o=>{ const cd2 = Math.max(1, Math.floor(dmg*SP.chain.pct/100)); castraPApply(sim, t, o, cd2); sim.events.push({ k:"hit", t:t.id, e:o.id, dmg:cd2, chain:best.id }); }); }
    }
    if(sk.splash){
      const r2 = sk.splash.radius*sk.splash.radius;
      sim.enemies.forEach(o=>{ if(o!==best && o.hp>0){ const dx=o.x-best.x, dy=o.y-best.y; if(dx*dx+dy*dy <= r2){ const sd = Math.max(1, Math.floor(dmg*sk.splash.pct/100)); castraPApply(sim, t, o, sd); } } });
    }
  });
  if(sim.hero) castraPHeroStep(sim, hitOne);
  // het fort schiet: op de vijand die het dichtst bij het fort is (of erop inhakt), binnen zijn bereik
  if(sim.fortOn){
    if(sim.fortCd>0) sim.fortCd--;
    else {
      const F = CASTRA_P_FORT, rng = sim.fortRange||F.range, r2 = rng*rng, cand = [];
      sim.enemies.forEach(e=>{ if(e.hp<=0) return; const p = castraPFortEnd(e.lane, sim), dx = e.x-p[0], dy = e.y-p[1]; if(dx*dx+dy*dy <= r2) cand.push(e); });
      if(cand.length){
        cand.sort((a,b)=>b.prog-a.prog || a.id-b.id);                         // de vijand die het dichtst bij het fort is eerst
        cand.slice(0, Math.max(1, sim.fortMulti||1)).forEach(tgt=>{
          sim.fortShots++;
          let d = Math.max(1, Math.floor(castraPHpRef(tgt)*sim.fortPm/1000)), big = false;   // een baas: maar een deel (castraPHpRef)
          if(sim.fortBallista && sim.fortShots % sim.fortBallista === 0){ d *= 3; big = true; }           // de ballista: een zware bout
          tgt.hp -= d; sim.stat.fort = (sim.stat.fort||0) + d; sim.events.push({ k:"fort", e:tgt.id, dmg:d, big });
        });
        sim.fortCd = sim.fortCdBase||F.cd;
      }
    }
  }
  if(sim.bossOn) castraPBossStep(sim);   // bazen: fases bij 66% en 33%
  // doden en doorbraken
  const alive = [];
  sim.enemies.forEach(e=>{
    if(e.hp<=0){ sim.kills++; if(sim.upOn) sim.aurum += CASTRA_P_UP.kill + (e.role ? 2 : 0) + (e.type==="myth" ? 2 : 0); sim.events.push({ k:"kill", e:e.id }); if(sim.cmdOn && sim.kills % CASTRA_P_CMD.perKills === 0) sim.energy = Math.min(CASTRA_P_CMD.energyMax, sim.energy+1); }
    else if(sim.fortOn && e.prog >= sim.paths[e.lane||0].len-1-CASTRA_P_FORT.stop){
      // bij het fort: blijven staan en inhakken tot hij verslagen is
      const F = CASTRA_P_FORT;
      if(!e.atFort){ e.atFort = true; e.prog = sim.paths[e.lane||0].len-1-F.stop; { const p = castraPPos(sim.paths[e.lane||0], e.prog); e.x = p[0]; e.y = p[1]; } e.fh = F.hitEvery>>1; sim.leaked++; sim.stat.leaks.push({ role:e.role||null, type:e.type, wave:sim.wave }); sim.events.push({ k:"atFort", e:e.id }); }
      if(--e.fh <= 0){ e.fh = F.hitEvery; const d = sim.aegis > sim.tick ? 0 : (F.hit*(e.type==="myth"?F.mythMul:1) + (e.role ? CASTRA_P_ROLES[e.role].leak*F.roleHit : 0)) * (e.boss ? CASTRA_P_BOSS.fortMul : 1); sim.fortHp -= d; sim.events.push({ k:d ? "fortHit" : "aegisHit", e:e.id, dmg:d });
        if(sim.fortBurnPm){ const b = Math.max(1, Math.floor(castraPHpRef(e)*sim.fortBurnPm/1000)); e.hp -= b; sim.stat.fort = (sim.stat.fort||0) + b; sim.events.push({ k:"burn", e:e.id, dmg:b }); } }   // kokende olie van de muur
      alive.push(e);
    }
    else if(e.prog >= sim.paths[e.lane||0].len-1){ sim.baseHp -= (e.type==="myth"?2:1) + (e.role ? CASTRA_P_ROLES[e.role].leak : 0); sim.leaked++; sim.stat.leaks.push({ role:e.role||null, type:e.type, wave:sim.wave }); sim.events.push({ k:"leak", e:e.id }); }
    else alive.push(e);
  });
  sim.enemies = alive;
  if(sim.fortOn){ if(sim.fortHp < 0) sim.fortHp = 0; sim.baseHp = Math.ceil(sim.fortHp/CASTRA_P_FORT.perLife); sim._bh = sim.baseHp; }
  if(sim.baseHp<=0){ sim.baseHp = 0; sim.over = "lose"; return; }
  if(sim.waveActive && !sim.queue.length && !sim.enemies.length){
    sim.waveActive = false;
    castraPWaveRewards(sim);
    if(sim.wave >= sim.mission.waves.length-1) sim.over = "win";
  }
}
/* Vroeg starten (zoals "call early" in Kingdom Rush): zodra alle vijanden van de golf op het veld staan, mag je de volgende
   golf al roepen. Je krijgt de beloningen van de overgeslagen pauze meteen, plus extra goud: hoe meer vijanden er nog lopen,
   hoe meer. Alleen in solo-missies met goud (sim.upOn). De pauze zelf (bouwen, kaart, Latijnse vraag) sla je wel over. */
const CASTRA_P_EARLY = { base:5, per:2, max:25 };
function castraPEarlyOk(sim){ return !!(sim.upOn && !sim.over && sim.waveActive && !sim.queue.length && sim.enemies.length && sim.wave+1 < sim.mission.waves.length && !sim.mission.autoWaves); }
function castraPEarlyBonus(sim){ return Math.min(CASTRA_P_EARLY.max, CASTRA_P_EARLY.base + CASTRA_P_EARLY.per*sim.enemies.length); }
function castraPCallEarly(sim){ if(!castraPEarlyOk(sim) || sim.earlyQ) return false; sim.earlyQ = true; return true; }
function castraPEarlyDo(sim){
  if(!castraPEarlyOk(sim)) return false;
  const b = castraPEarlyBonus(sim), w = sim.wave;
  sim.aurum += b; sim.stat.early = (sim.stat.early||0) + b; sim.stat.earlyN = (sim.stat.earlyN||0) + 1;
  castraPWaveRewards(sim);
  sim.waveActive = false; castraPStartWave(sim);
  sim.events.push({ k:"early", bonus:b, from:w, wave:sim.wave });
  return true;
}
// Beloningen aan het eind van een golf (goud, bevel-energie, herstel van het fort).
function castraPWaveRewards(sim){
  {
    if(sim.upOn) sim.aurum += CASTRA_P_UP.wave;
    if(sim.clau && (sim.clau.broken || sim.clau.hp < sim.clau.max)){ const fx = sim.clau.broken; sim.clau.hp = sim.clau.max; sim.clau.broken = false; sim.events.push({ k:"clauFix", broken:fx }); }   // de sluisdeur is na elke golf weer heel
    if(sim.cmdOn) sim.energy = Math.min(CASTRA_P_CMD.energyMax, sim.energy + CASTRA_P_CMD.perWave);
    let rg = 0; sim.towers.forEach(t=>{ if(t.sk) rg += t.sk.regen; });
    if(sim.fortOn){ const pm = sim.towers.filter(t=>t.spec==="medicus").length * CASTRA_P_SPEC.sup[1].fortPm;   // Veldarts: het fort herstelt na een golf
      if(pm && sim.fortHp < sim.fortMax){ const a = Math.min(sim.fortMax - sim.fortHp, Math.floor(sim.fortMax*pm/1000)); sim.fortHp += a; sim.stat.spFort = (sim.stat.spFort||0)+a; sim.baseHp = Math.ceil(sim.fortHp/CASTRA_P_FORT.perLife); sim._bh = sim.baseHp; } }
    if(sim.fortOn && sim.fortRegenPm && sim.fortHp < sim.fortMax){ sim.fortHp = Math.min(sim.fortMax, sim.fortHp + Math.floor(sim.fortMax*sim.fortRegenPm/1000)); sim.baseHp = Math.ceil(sim.fortHp/CASTRA_P_FORT.perLife); sim._bh = sim.baseHp; }   // herstel na een golf
    if(rg && sim.fortOn){ sim.fortHp = Math.min(sim.fortMax, sim.fortHp + rg*CASTRA_P_FORT.perLife); sim.baseHp = Math.ceil(sim.fortHp/CASTRA_P_FORT.perLife); sim._bh = sim.baseHp; }
    else if(rg && sim.baseHp < CASTRA_P.baseHp) sim.baseHp = Math.min(CASTRA_P.baseHp, sim.baseHp + rg);
  }
}
// Voor tests: laat de hele missie lopen met vaste torenplaatsing.
function castraPRunHeadless(mission, towers, maxTicks=20000){
  const sim = castraPSim(mission, towers);
  while(!sim.over && sim.tick<maxTicks){ if(!sim.waveActive) castraPStartWave(sim); castraPStep(sim); }
  return sim;
}
