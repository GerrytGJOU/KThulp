/* Test van vliegende vijanden en bazen met fases (castra-proelium.js: CASTRA_P_FLY, castraPFlyLane, CASTRA_P_BOSS, castraPBossStep).
   node tools/castra-tdboss-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  function msn(id){ return CASTRA_P_MISSIONS.find(m=>m.id===id); }
  var SOL = t=>({ id:"s_"+t, line:{ inf:"rom_hastatus", rng:"rom_veles", cav:"rom_eques" }[t], lvl:30, indoles:{}, ingenium:"fortis" });
  function mk(m, on, towers){ const s = castraPSim(m, []); s.mods = { dmg:1, cd:1, rng:1, spd:1 }; s.flyOn = on; s.bossOn = on; s.fortOn = false; s.baseHp = 9999; (towers||[]).forEach(t=>s.towers.push(castraPMakeTower(s, SOL(t[0]), t[1], t[2]))); return s; }
  function oneFlyer(on, towers){ const m = Object.assign({}, msn("m2"), { waves:[ [ { line:"myt_harpyia", n:1, gap:20, lvl:10 } ] ], hpMult:30 }); return mk(m, on, towers); }`);

console.log("1. vliegers vliegen recht naar het fort");
{ const r = R(`(function(){ const a = oneFlyer(true), b = oneFlyer(false); castraPStartWave(a); castraPStartWave(b); for(let i=0;i<60;i++){ castraPStep(a); castraPStep(b); }
    const ea = a.enemies[0], eb = b.enemies[0], P = a.paths[ea.lane], W = b.paths[eb.lane];
    return { fly:ea.fly, noFly:!eb.fly, straight:P.pts.length===2 && P.fly===true, shorter:P.len < W.len, end:J2(P.pts[1])===J2(W.pts[W.pts.length-1]), slower:ea.speed < eb.speed }; function J2(x){ return JSON.stringify(x); } })()`);
  ok(r.fly && r.noFly, "alleen met flyOn (solo) vliegt hij");
  ok(r.straight && r.shorter && r.end, "rechte lijn, korter dan het pad, zelfde eindpunt");
  ok(r.slower, "vliegt langzamer dan hij loopt");
}
console.log("2. wie kan ze raken");
{ const r = R(`(function(){ function hits(t){ const s = oneFlyer(true, [[t,4,6],[t,6,4],[t,8,6]]); s.blockOn = true; castraPStartWave(s); let n = 0, blk = 0; for(let i=0;i<1500 && s.enemies.length + s.queue.length;i++){ castraPStep(s); s.events.forEach(e=>{ if(e.k==="hit") n++; if(e.k==="block") blk++; }); } return [n, blk]; }
    return { inf:hits("inf"), cav:hits("cav"), rng:hits("rng") }; })()`);
  ok(r.inf[0]===0 && r.inf[1]===0, "voetvolk raakt en blokkeert ze niet");
  ok(r.cav[0]===0, "ruiters raken ze niet");
  ok(r.rng[0]>0, "boogschutters wel ("+r.rng[0]+" treffers)");
  const tr = R(`(function(){ const s = oneFlyer(true); const P = s.paths[0]; castraPStartWave(s); let g = 0; while(!s.enemies.length && g++<500) castraPStep(s); for(let i=0;i<20;i++) castraPStep(s); const e = s.enemies[0]; s.traps.push({ id:1, kind:"tribuli", x:Math.floor(e.x/1000), y:Math.floor(e.y/1000) }); castraPStep(s); return s.stat.trap||0; })()`);
  ok(tr===0, "vallen raken ze niet");
}
console.log("3. bazen");
{ const r = R(`(function(){ const ids = Object.keys(CASTRA_P_BOSS.list); const bad = ids.filter(id=>!msn(id) || !CASTRA_FORMS[CASTRA_P_BOSS.list[id].line]); return { n:ids.length, bad, hp:ids.map(id=>CASTRA_P_BOSS.list[id].hp) }; })()`);
  ok(r.n===11 && !r.bad.length, "11 bazen, alle missies en vormen bestaan ("+r.bad.join(",")+")");
  ok(r.hp.every(h=>h>=4 && h<=16), "sterkte per baas tussen 4 en 16");
  const s = R(`(function(){ const m = msn("ga2"), s = mk(m, true); s.fortOn = false; let boss = null, phases = [], called = 0, g = 0; s.wave = m.waves.length-2;
    castraPStartWave(s); const qBoss = s.queue.find(q=>q.boss); while(g++<20000 && s.waveActive){ castraPStep(s); const b = s.enemies.find(e=>e.boss); if(b && !boss) boss = { id:b.id, maxHp:b.maxHp, spd:b.speed, lvl:b.lvl };
      if(b){ b.prog = 2000; if(g%10===0) b.hp -= Math.floor(b.maxHp/60); }   // de test houdt hem op zijn plek en haalt zelf levenspunten af
      s.events.forEach(e=>{ if(e.k==="bossPhase") phases.push({ kind:e.kind, pct:Math.round(100*(s.enemies.find(x=>x.id===e.e)||{hp:0}).hp/boss.maxHp), spd:(s.enemies.find(x=>x.id===e.e)||{}).speed, red:(s.enemies.find(x=>x.id===e.e)||{}).red }); });
      called = Math.max(called, s.enemies.filter(e=>e.called).length); }
    const normal = castraPEnemyStats(CASTRA_P_BOSS.list.ga2.line, boss.lvl, castraRng(1), m.hpMult*CASTRA_P.enemyHpMult).vita;
    return { q:!!qBoss, boss, phases, called, ratio:Math.round(boss.maxHp/normal) }; })()`);
  ok(s.q && s.boss, "de baas komt in de laatste golf");
  ok(Math.abs(s.ratio - R(`CASTRA_P_BOSS.list.ga2.hp`)) <= 1, "levenspunten ≈ "+R(`CASTRA_P_BOSS.list.ga2.hp`)+"× een gewone vijand ("+s.ratio+"×)");
  ok(s.phases.length===2 && s.phases[0].kind==="vocat" && s.phases[1].kind==="furit", "twee fases: hulp roepen, dan woest");
  ok(s.phases[0].pct<=66 && s.phases[0].pct>55 && s.phases[1].pct<=33 && s.phases[1].pct>22, "bij 66% en 33% ("+s.phases.map(p=>p.pct).join(", ")+")");
  ok(s.called===3, "hij roept 3 soldaten");
  ok(s.phases[1].spd > s.boss.spd && s.phases[1].red>=35, "woest: sneller en met pantser");
  const off = R(`(function(){ const m = msn("ga2"), s = mk(m, false); s.wave = m.waves.length-2; castraPStartWave(s); return s.queue.some(q=>q.boss); })()`);
  ok(!off, "zonder bossOn geen baas (Colosseum, Legio)");
  const pct = R(`(function(){ return [castraPHpRef({ maxHp:1000, boss:{} }), castraPHpRef({ maxHp:1000 })]; })()`);
  ok(pct[0]===200 && pct[1]===1000, "fort, kaarten en vallen doen bij een baas een vijfde van hun percentage");
}
console.log("4. deterministisch en uitleg");
{ const play = `(function(){ const s = mk(msn("t2"), true, [["rng",5,4],["inf",8,5]]); s.fortOn = true; s.baseHp = 10; s.viaOn = true; let g = 0; while(!s.over && g++<40000){ if(!s.waveActive) castraPStartWave(s); castraPStep(s); } return [s.over, s.tick, s.kills, s.stat.bossPh||0]; })()`;
  const a = R(play), b = R(play); ok(J(a)===J(b), "twee keer hetzelfde: "+J(a));
  const ids = R(`(function(){ return [castraViaIntroIds({ sim:{ viaOn:true, gates:[] }, mission:msn("t2") }), castraViaIntroIds({ sim:{ viaOn:true, gates:[] }, mission:msn("m1") })]; })()`);
  ok(ids[0].indexOf("volans")>=0 && ids[0].indexOf("dux")>=0 && ids[1].indexOf("volans")<0 && ids[1].indexOf("dux")<0, "uitleg over vliegers en de baas waar ze voorkomen");
  const gl = R(`(function(){ const miss = []; ["volans","dux"].forEach(k=>CASTRA_P_VIAINFO[k].ex.la.split(/\\s+/).forEach(p=>{ const n = castraNorm(p); if(n && !(CASTRA_GLOSS[n] || castraNameGloss(n) || castraFormGloss(n))) miss.push(n); })); return miss; })()`);
  ok(!gl.length, "Latijnse uitleg helemaal tikbaar ("+gl.join(" ")+")");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
