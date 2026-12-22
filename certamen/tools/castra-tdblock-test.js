/* Test van voetvolk dat vijanden tegenhoudt (castra-proelium.js: CASTRA_P_BLOCK, castraPBlockStep).
   node tools/castra-tdblock-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  function sol(line, lvl){ return { id:"s"+Math.random(), line, lvl:lvl||10, indoles:{}, ingenium:"fortis" }; }
  // missie m2 (kaart b): pad loopt over x=3 van y=9 naar y=2; tegel (4,6) staat naast het pad
  function mk(blk, towers){ const s = castraPSim(CASTRA_P_MISSIONS[1], towers||[]); s.mods = { dmg:1, cd:1, rng:1, spd:1 }; s.blockOn = blk; return s; }
  var INF = castraFormByName("rom","Hastatus").id, RNG = castraFormByName("rom","Veles").id;`);

console.log("1. tegenhouden");
{ const r = R(`(function(){ const s = mk(true, [{ s:sol(INF,30), x:4, y:6 }]); castraPStartWave(s); let first = null, maxB = 0;
    for(let i=0;i<1500;i++){ castraPStep(s); const b = s.enemies.filter(e=>e.blockedBy!=null); maxB = Math.max(maxB, b.length); if(!first && b.length) first = { prog:b[0].prog, id:b[0].id }; }
    return { first, maxB, block:s.stat.block||0 }; })()`);
  ok(r.first && r.block>0, "een infanterist naast het pad houdt een vijand tegen ("+J(r)+")");
  ok(r.maxB===1, "één vijand tegelijk (niveau I)");
  const st = R(`(function(){ const s = mk(true, [{ s:sol(INF,30), x:4, y:6 }]); castraPStartWave(s); let p0 = null, p1 = null, id = null;
    for(let i=0;i<1500 && p1==null;i++){ castraPStep(s); const e = s.enemies.find(e=>e.blockedBy!=null); if(e && id==null){ id = e.id; p0 = e.prog; } else if(id!=null){ const f = s.enemies.find(x=>x.id===id); if(f && f.blockedBy!=null && s.tick%10===0) p1 = f.prog; } } return [p0, p1]; })()`);
  ok(st[0]!=null && st[0]===st[1], "de tegengehouden vijand staat stil ("+J(st)+")");
  const rng = R(`(function(){ const s = mk(true, [{ s:sol(RNG,30), x:4, y:6 }]); castraPStartWave(s); for(let i=0;i<1500;i++) castraPStep(s); return s.stat.block||0; })()`);
  ok(rng===0, "boogschutters houden niemand tegen");
  const off = R(`(function(){ const s = mk(false, [{ s:sol(INF,30), x:4, y:6 }]); castraPStartWave(s); for(let i=0;i<1500;i++) castraPStep(s); return s.stat.block||0; })()`);
  ok(off===0, "zonder blockOn (Colosseum, Legio) geen blokkade"); }

console.log("2. neergaan en opstaan");
{ const r = R(`(function(){ const s = mk(true, [{ s:sol(INF,2), x:4, y:6 }]); s.mission = Object.assign({}, s.mission, { hpMult:40 }); castraPStartWave(s);
    let down = null, rise = null, freed = false;
    for(let i=0;i<4000 && rise==null;i++){ castraPStep(s); s.events.forEach(e=>{ if(e.k==="down" && down==null){ down = s.tick; freed = !s.enemies.some(x=>x.blockedBy!=null); } if(e.k==="rise") rise = s.tick; }); }
    const t = s.towers[0]; return { down, rise, freed, st:t.stamina, max:t.staminaMax }; })()`);
  ok(r.down!=null && r.freed, "een zwakke soldaat gaat neer en laat de vijand los ("+J(r)+")");
  ok(r.rise!=null && r.rise - r.down === 100 && r.st===r.max, "na 5 s staat hij weer op met vol uithoudingsvermogen"); }

console.log("3. niveau II houdt er twee tegen, de held blokkeert ook");
{ const two = R(`(function(){ const s = mk(true, [{ s:sol(INF,30), x:4, y:6 }]); s.towers[0].up = 2; castraPStartWave(s); let m = 0; for(let i=0;i<1500;i++){ castraPStep(s); m = Math.max(m, s.enemies.filter(e=>e.blockedBy!=null).length); } return m; })()`);
  ok(two===2, "verbeterd tot niveau II: twee vijanden tegelijk ("+two+")");
  const h = R(`(function(){ const s = mk(true); s.hero = castraPMakeHero(s, { sid:"dux", type:"rng", st:{ vita:60, impetus:5, tutela:10, celeritas:7, ambitus:2 } }); const p = castraPPos(s.paths[0], 4000); s.hero.x = p[0]; s.hero.y = p[1];
    castraPStartWave(s); let b = 0; for(let i=0;i<600;i++){ castraPStep(s); if(s.enemies.some(e=>e.blockedBy==="hero")) b++; } return b; })()`);
  ok(h>0, "de held op het pad houdt een vijand tegen ("+h+" tikken)"); }

console.log("4. vast verloop");
{ const play = `(function(){ const s = mk(true, [{ s:sol(INF,12), x:4, y:6 }, { s:sol(RNG,12), x:5, y:4 }]); let g=0; while(!s.over && g++<20000){ if(!s.waveActive) castraPStartWave(s); castraPStep(s); } return [s.over, s.tick, s.kills, s.stat.block||0, s.stat.downs||0]; })()`;
  ok(J(R(play))===J(R(play)), "twee keer hetzelfde spel geeft dezelfde uitkomst"); }

console.log("\n" + checks + " controles, " + fails + " fouten");
process.exit(fails ? 1 : 0);
