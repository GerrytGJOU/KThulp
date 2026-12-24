/* Test van de sluisdeur die je zelf sluit (castra-proelium.js: CASTRA_P_CLAU, castraPClauMake, castraPClauToggle, castraPClauMove).
   node tools/castra-tdgate-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  function msn(id){ return CASTRA_P_MISSIONS.find(m=>m.id===id); }
  function mk(id, gate){ const s = castraPSim(msn(id), []); s.mods = { dmg:1, cd:1, rng:1, spd:1 }; s.viaOn = true; s.fortOn = false; s.baseHp = 9999; if(gate) s.clau = castraPClauMake(s); return s; }
  function toggleNow(s){ castraPClauToggle(s); castraPStep(s); }`);

console.log("1. kaarten en missies");
{ const r = R(`(function(){ const maps = Object.keys(CASTRA_P_MAPS).filter(k=>CASTRA_P_MAPS[k].claustra); const out = {};
    maps.forEach(k=>{ const ms = CASTRA_P_MISSIONS.filter(m=>m.map===k).map(m=>m.id); const s = ms.length ? mk(ms[0], true) : null;
      const cells = castraPPathCells(k), at = CASTRA_P_MAPS[k].claustra.at; out[k] = { ms, made:!!(s && s.clau), onPath:!!cells[at[0]+","+at[1]], prog:s && s.clau && s.clau.prog }; }); return out; })()`);
  const ks = Object.keys(r); ok(ks.length===3, "drie kaarten met een sluisdeur ("+ks.join(",")+")");
  ks.forEach(k=>{ ok(r[k].ms.length>=1, k+": gebruikt in een missie ("+r[k].ms.join(",")+")"); ok(r[k].made && r[k].prog>0, k+": deur staat op de baan"); ok(r[k].onPath, k+": deurtegel ligt op het pad"); });
  const off = R(`(function(){ const s = castraPSim(msn("m1"), []); return castraPClauMake(s); })()`); ok(off===null, "geen deur op een kaart zonder claustra");
}
console.log("2. sluiten en openen");
{ const r = R(`(function(){ const s = mk("t2", true); const a = s.clau.closed; const t1 = castraPClauToggle(s), t2 = castraPClauToggle(s); castraPStep(s); const b = s.clau.closed;
    const early = castraPClauToggle(s); for(let i=0;i<CASTRA_P_CLAU.cd;i++) castraPStep(s); const later = castraPClauToggle(s); castraPStep(s); return { a, t1, t2, b, early, later, c:s.clau.closed, n:s.stat.clauN }; })()`);
  ok(!r.a && r.t1 && !r.t2 && r.b, "eerst open; één tik sluit hem");
  ok(!r.early && r.later && !r.c, "korte wachttijd, daarna weer open");
  ok(r.n===2, "telt de keren");
}
console.log("3. vijanden wachten en hakken");
{ const r = R(`(function(){ const s = mk("t2", true), c = s.clau; s.gateSched = s.mission.waves.map(()=>[1]); toggleNow(s); castraPStartWave(s);
    let maxProg = 0, waited = 0, hits = 0, g = 0; let broke = false, tB = 0; while(g++<6000 && !c.broken){ castraPStep(s); s.events.forEach(ev=>{ if(ev.k==="clauHit") hits++; }); if(c.broken){ broke = true; break; } s.enemies.forEach(e=>{ if(e.lane===c.lane) maxProg = Math.max(maxProg, e.prog); if(e.atGate) waited++; }); }
    const tBreak = s.tick, hp0 = c.hp; let passed = false; for(let i=0;i<400;i++){ castraPStep(s); if(s.enemies.some(e=>e.lane===c.lane && e.prog > c.prog)) passed = true; }
    return { cap:c.prog - CASTRA_P_CLAU.stand, maxProg, waited, hits, broken:broke, hp:hp0, closed:c.closed, passed, tBreak, st:s.stat.clauBreak }; })()`);
  ok(r.maxProg <= r.cap, "niemand komt voorbij de dichte deur ("+r.maxProg+" ≤ "+r.cap+")");
  ok(r.waited>0 && r.hits>0, "vijanden staan stil en hakken erop in ("+r.hits+" slagen)");
  ok(r.broken && r.hp===0 && !r.closed && r.st===1, "de deur breekt na genoeg slagen");
  ok(r.passed, "daarna lopen ze door");
  const tog = R(`(function(){ const s = mk("t2", true); s.clau.hp = 0; s.clau.broken = true; return castraPClauToggle(s); })()`); ok(!tog, "een kapotte deur kun je niet sluiten");
}
console.log("3b. in een rij, alleen de voorste drie hakken");
{ const r = R(`(function(){ const s = mk("t2", true), c = s.clau; c.hp = c.max = 99999; s.gateSched = s.mission.waves.map(()=>[1]); toggleNow(s); castraPStartWave(s); let best = null, g = 0;
    while(g++<4000){ castraPStep(s); const at = s.enemies.filter(e=>e.atGate); const hit = s.events.filter(e=>e.k==="clauHit").map(e=>e.e); if(at.length>=5){ best = { n:at.length, progs:at.map(e=>e.prog), hitters:[] }; break; } }
    for(let i=0;i<60;i++){ castraPStep(s); s.events.forEach(e=>{ if(e.k==="clauHit" && best.hitters.indexOf(e.e)<0) best.hitters.push(e.e); }); } return best; })()`);
  ok(r && new Set(r.progs).size===r.n, "vijanden staan achter elkaar ("+(r&&r.progs.join(","))+")");
  ok(r && r.hitters.length>0 && r.hitters.length<=3, "hoogstens drie hakken tegelijk ("+(r&&r.hitters.length)+")");
}
console.log("4. hersteld na de golf");
{ const r = R(`(function(){ const s = mk("t2", true), c = s.clau; s.gateSched = s.mission.waves.map(()=>[1]); toggleNow(s); castraPStartWave(s); let g = 0, fix = null;
    while(g++<20000 && s.waveActive){ castraPStep(s); s.events.forEach(ev=>{ if(ev.k==="clauFix") fix = ev; }); }
    return { active:s.waveActive, hp:c.hp, max:c.max, broken:c.broken, fix }; })()`);
  ok(!r.active, "golf afgelopen");
  ok(r.hp===r.max && !r.broken && r.fix, "deur weer heel (golfbeloning)");
}
console.log("5. omleiden bij een splitsing (kaart i: deur op de omweg)");
{ const r = R(`(function(){ function lanes(close){ const s = mk("ga2", true); if(close) toggleNow(s); const seen = {}; let g = 0;
      while(g++<40000 && !s.over && s.wave < s.mission.waves.length-1 || s.waveActive){ if(!s.waveActive) castraPStartWave(s); castraPStep(s); s.enemies.forEach(e=>{ seen[e.id] = e.lane; }); if(g>40000) break; } return { lanes:Object.values(seen), re:s.stat.clauRe||0, lane:s.clau.lane }; }
    return [lanes(false), lanes(true)]; })()`);
  const L = r[0].lane, open = r[0].lanes.filter(x=>x===L).length, shut = r[1].lanes.filter(x=>x===L).length;
  ok(open>0, "open deur: sommige vijanden nemen de omweg ("+open+")");
  ok(shut===0 && r[1].re===open, "dichte deur: iedereen neemt de korte weg ("+r[1].re+" omgeleid)");
}
console.log("6. deterministisch en zonder deur onveranderd");
{ const play = `(function(){ const s = mk("ae2", true); let g = 0; while(!s.over && g++<40000){ if(!s.waveActive) castraPStartWave(s); if(s.tick%300===0) castraPClauToggle(s); castraPStep(s); } return [s.over, s.tick, s.kills, s.stat.clauT||0, s.stat.clauBreak||0]; })()`;
  const a = R(play), b = R(play); ok(J(a)===J(b), "twee keer hetzelfde: "+J(a));
  const same = R(`(function(){ function go(g){ const s = mk("ae2", g); let n = 0; while(!s.over && n++<40000){ if(!s.waveActive) castraPStartWave(s); castraPStep(s); } return [s.over, s.tick, s.kills]; } return [go(false), go(true)]; })()`);
  ok(J(same[0])===J(same[1]), "een deur die open blijft verandert niets");
}
console.log("7. weergave geladen");
{ const r = R(`[typeof castraGateDraw, typeof castraGateToggle, castraViaIntroIds({ sim:{ viaOn:true, gates:[] }, mission:{ map:"k" } }).indexOf("claustra")>=0, !!CASTRA_P_VIAINFO.claustra]`);
  ok(r[0]==="function" && r[1]==="function", "castra-tdgate.js geladen"); ok(r[2] && r[3], "uitleg bij de eerste missie met een deur");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
