/* Test van de held op het veld in de tower defence (castra-proelium.js: CASTRA_P_HERO, castraPMakeHero, castraPHeroStep).
   node tools/castra-tdhero-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  var DEF = { sid:"dux", line:"rom_hastatus", type:"inf", skIds:[], st:{ vita:60, impetus:40, tutela:10, celeritas:7, ambitus:2 } };
  function mk(mi, def){ const s = castraPSim(CASTRA_P_MISSIONS[mi], []); s.hero = castraPMakeHero(s, def || DEF); return s; }
  function stepN(s, n){ for(let i=0;i<n && !s.over;i++){ castraPStep(s); } }`);

console.log("1. de held staat op het veld en loopt");
{ const r = R(`(function(){ const s = mk(0); const p0 = [s.hero.x, s.hero.y]; castraPHeroMove(s, 3500, 4500); stepN(s, 1); const p1 = [s.hero.x, s.hero.y]; stepN(s, 200); return { p0, p1, p2:[s.hero.x, s.hero.y], tx:s.hero.tx, skills:s.hero.skills }; })()`);
  ok(r.p1[0]!==r.p0[0] || r.p1[1]!==r.p0[1], "na een bevel loopt de held ("+J(r.p0)+" → "+J(r.p1)+")");
  ok(J(r.p2)===J([3500,4500]) && r.tx===null, "hij komt precies aan op de gekozen plek ("+J(r.p2)+")");
  ok(J(r.skills)===J(["ictus","testudo"]), "voetvolk-aanvoerder heeft Ictus en Testudo");
  const c = R(`(function(){ const s = mk(0); castraPHeroMove(s, -5000, 99999); stepN(s, 400); return [s.hero.x, s.hero.y]; })()`);
  ok(c[0]===300 && c[1]===10700, "buiten de kaart tikken: hij blijft binnen de rand ("+J(c)+")"); }

console.log("2. de held vecht mee");
{ const r = R(`(function(){ const s = mk(0); castraPStartWave(s); stepN(s, 2500); return { dmg:s.stat.dmg[s.hero.id]||0, kills:s.kills }; })()`);
  ok(r.dmg>0, "de held doet schade aan vijanden in de buurt ("+r.dmg+")");
  const a = R(`(function(){ const s = castraPSim(CASTRA_P_MISSIONS[0], []); let g=0; while(!s.over && g++<20000){ if(!s.waveActive) castraPStartWave(s); castraPStep(s); } return { over:s.over, fort:s.fortHp }; })()`);
  const b = R(`(function(){ const s = mk(0); let g=0; while(!s.over && g++<20000){ if(!s.waveActive) castraPStartWave(s); castraPStep(s); } return { over:s.over, fort:s.fortHp }; })()`);
  ok(b.fort >= a.fort, "met een held houdt het fort minstens evenveel over (zonder "+J(a)+", met "+J(b)+")"); }

console.log("3. vaardigheden");
{ const r = R(`(function(){ const s = mk(0); const pre = castraPHeroCast(s, "ictus"); castraPStartWave(s); stepN(s, 1);
    const go = castraPHeroCast(s, "ictus"); stepN(s, 1); const again = castraPHeroCast(s, "ictus");
    const wait = s.hero.ready.ictus - s.tick; return { pre, go, again, wait, used:s.stat.hsk||0 }; })()`);
  ok(r.pre===false, "vóór de eerste golf kun je geen vaardigheid gebruiken");
  ok(r.go===true && r.used===1, "tijdens een golf wel");
  ok(r.again===false && r.wait>380, "daarna is er een wachttijd ("+r.wait+" tikken)");
  const ic = R(`(function(){ const s = mk(0); castraPStartWave(s); let g=0; while(!s.enemies.some(e=>e.prog>3000) && g++<800) castraPStep(s);
    const e = s.enemies.find(e=>e.prog>3000); s.hero.x = s.hero.cx = e.x; s.hero.y = s.hero.cy = e.y; s.hero.cd = 99; const hp0 = e.hp; castraPHeroCast(s, "ictus"); castraPStep(s);
    const e2 = s.enemies.find(x=>x.id===e.id); return { hp0, hp1: e2 ? e2.hp : 0 }; })()`);
  ok(ic.hp1 < ic.hp0, "Ictus raakt de vijand naast de held ("+J(ic)+")");
  const te = R(`(function(){ const s = mk(0); castraPStartWave(s); let g=0; while(!s.enemies.some(e=>e.prog>3000) && g++<800) castraPStep(s);
    const e = s.enemies.find(e=>e.prog>3000); s.hero.x = e.x; s.hero.y = e.y; castraPHeroCast(s, "testudo"); castraPStep(s); return [e.slowPct||0, (e.slowUntil||0)-s.tick]; })()`);
  ok(te[0]===60 && te[1]>90, "Testudo vertraagt vijanden rondom de held ("+J(te)+")");
  const sa = R(`(function(){ const s = mk(0, Object.assign({}, DEF, { type:"sup" })); castraPStartWave(s); castraPStep(s); s.fortHp -= 300; castraPStep(s); const a = s.fortHp; castraPHeroCast(s, "sanatio"); castraPStep(s); return [a, s.fortHp, s.hero.skills]; })()`);
  ok(sa[1] > sa[0] && sa[2][1]==="sanatio", "Sanatio (ondersteuner) herstelt het fort ("+J(sa)+")");
  const fu = R(`(function(){ const s = mk(0, Object.assign({}, DEF, { type:"myth" })); castraPStartWave(s); let g=0; while(!s.enemies.length && g++<200) castraPStep(s);
    const e = s.enemies[0], hp0 = e.hp; castraPHeroCast(s, "fulmen"); castraPStep(s); return [hp0, e.hp, e.maxHp]; })()`);
  ok(fu[0]-fu[1] >= Math.floor(fu[2]*0.35)-1, "Fulmen treft de sterkste vijand voor 35% ("+J(fu)+")");
  const ru = R(`(function(){ const s = mk(0, Object.assign({}, DEF, { type:"cav" })); castraPStartWave(s); castraPStep(s); castraPHeroCast(s, "rush"); castraPStep(s); return [s.hero.rush - s.tick, s.hero.spd]; })()`);
  ok(ru[0]>100 && ru[1]===117, "Impetus equitum (ruiter) maakt hem een tijd sneller ("+J(ru)+")"); }

console.log("4. vast verloop en zonder held hetzelfde als vroeger");
{ const play = `(function(){ const s = mk(1); let g=0; while(!s.over && g++<20000){ if(!s.waveActive) castraPStartWave(s); if(s.tick===300) castraPHeroMove(s, 6000, 5000); if(s.tick%450===0) castraPHeroCast(s, "ictus"); castraPStep(s); } return [s.over, s.tick, s.fortHp, s.kills, s.stat.dmg[s.hero.id]||0]; })()`;
  ok(J(R(play))===J(R(play)), "twee keer hetzelfde spel met de held geeft dezelfde uitkomst");
  ok(R(`castraPSim(CASTRA_P_MISSIONS[0], []).hero`)===null, "castraPSim maakt zelf geen held (Colosseum, Legio en de tests blijven gelijk)"); }

console.log("\n" + checks + " controles, " + fails + " fouten");
process.exit(fails ? 1 : 0);
