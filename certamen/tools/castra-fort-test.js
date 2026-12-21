/* Test van het fort in de tower defence (castra-proelium.js: CASTRA_P_FORT): vijanden bij het fort hakken erop in, het fort schiet terug,
   je verliest als het op 0 staat; Colosseum en Legio houden de oude telling.
   node tools/castra-fort-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run("CASTRA = castraNewState(); CASTRA.dev = true;");

console.log("1. wanneer het fort meedoet");
ok(R(`castraPSim(CASTRA_P_MISSIONS[0], []).fortOn`)===true, "een gewone missie heeft een fort");
ok(R(`castraPSim(Object.assign({}, CASTRA_P_MISSIONS[0], { endless:true }), []).fortOn`)===false, "een Colosseum-run (endless) houdt de oude telling");
ok(R(`castraPSim(Object.assign({}, CASTRA_P_MISSIONS[0], { id:"legio" }), []).fortOn`)===false, "de Legio houdt de oude telling");

console.log("2. vijanden hakken op het fort in en het fort schiet terug");
{ const r = R(`(function(){ const sim = castraPSim(CASTRA_P_MISSIONS[1], []); castraPStartWave(sim); let atFort = 0, hits = 0, shots = 0, minHp = 1e9, consistent = true;
    for(let i=0;i<3000 && !sim.over;i++){ castraPStep(sim); sim.events.forEach(e=>{ if(e.k==="atFort") atFort++; if(e.k==="fortHit") hits++; if(e.k==="fort") shots++; });
      if(sim.fortHp!=null){ minHp = Math.min(minHp, sim.fortHp); if(sim.baseHp !== Math.ceil(sim.fortHp/CASTRA_P_FORT.perLife)) consistent = false; }
      if(!sim.waveActive && !sim.over) castraPStartWave(sim); }
    return { atFort, hits, shots, minHp, consistent, over:sim.over, max:sim.fortMax, leaked:sim.leaked }; })()`);
  ok(r.max===1000, "het fort begint met 10 levens = 1000 punten ("+r.max+")");
  ok(r.atFort>0 && r.hits>0, "zonder soldaten bereiken vijanden het fort en hakken erop in ("+r.atFort+" vijanden, "+r.hits+" slagen)");
  ok(r.shots>0, "het fort schiet terug ("+r.shots+" schoten)");
  ok(r.minHp < 1000, "het fort verliest levenspunten (laagste "+r.minHp+")");
  ok(r.consistent, "baseHp volgt het fort (levens = punten / 100, naar boven afgerond)");
  ok(r.leaked===r.atFort, "elke vijand die het fort bereikt, telt als doorgebroken (voor rapport en uitdagingen)"); }

console.log("3. verliezen, gunsten en het Praetorium");
{ const lose = R(`(function(){ const m = Object.assign({}, CASTRA_P_MISSIONS[5], { hpMult:CASTRA_P_MISSIONS[5].hpMult*6 }), sim = castraPSim(m, []); let t = 0;
    while(!sim.over && t<20000){ if(!sim.waveActive) castraPStartWave(sim); castraPStep(sim); t++; } return { over:sim.over, hp:sim.fortHp, base:sim.baseHp }; })()`);
  ok(lose.over==="lose" && lose.hp===0 && lose.base===0, "met te sterke vijanden en geen soldaten valt het fort ("+J(lose)+")");
  const dona = R(`(function(){ const sim = castraPSim(CASTRA_P_MISSIONS[1], []); castraPStep(sim); const before = sim.fortHp; sim.baseHp += 2; castraPStep(sim); return [before, sim.fortHp, sim.fortMax, sim.baseHp]; })()`);
  ok(dona[1]===dona[0]+200 && dona[2]===1200 && dona[3]===12, "een gunst (+2 levens) geeft het fort 200 punten erbij ("+J(dona)+")");
  const dmg = pm=>R(`(function(){ const sim = castraPSim(CASTRA_P_MISSIONS[1], []); sim.fortPm = ${pm}; castraPStartWave(sim); let d = 0; for(let i=0;i<3000 && !sim.over;i++){ castraPStep(sim); sim.events.forEach(e=>{ if(e.k==="fort") d = Math.max(d, e.dmg); }); if(!sim.waveActive && !sim.over) castraPStartWave(sim); } return d; })()`);
  const a = dmg(60), b = dmg(110); ok(b > a, "een hoger Praetorium (meer promille) maakt de schoten van het fort sterker ("+a+" → "+b+")"); }

console.log("4. vast verloop (deterministisch)");
{ const once = ()=>R(`(function(){ const sim = castraPSim(CASTRA_P_MISSIONS[2], []); let t = 0; while(!sim.over && t<20000){ if(!sim.waveActive) castraPStartWave(sim); castraPStep(sim); t++; } return [sim.over, sim.fortHp, sim.tick, sim.kills]; })()`);
  ok(J(once())===J(once()), "zelfde missie, zelfde verloop"); }

console.log("\n" + checks + " controles, " + fails + " fouten");
process.exit(fails ? 1 : 0);
