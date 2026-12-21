/* Test van de kaartkeuze tussen de golven (castra-dona.js) en de vallen op het pad (castra-proelium.js: castraPAddTrap).
   node tools/castra-dona-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  function fakeB(hero){ const s = castraPSim(CASTRA_P_MISSIONS[1], []); s.mods = { dmg:1, cd:1, rng:1, spd:1 }; s.cmdOn = true; s.energy = 1;
    if(hero) s.hero = castraPMakeHero(s, { sid:"dux", type:"inf", st:{ vita:60, impetus:30, tutela:10, celeritas:7, ambitus:2 } });
    return { sim:s, mission:s.mission, rewardMult:1, boons:[] }; }`);

console.log("1. trekken");
{ const r = R(`(function(){ const out = []; for(let i=0;i<300;i++){ const B = fakeB(false); B.sim.wave = i%3; out.push(castraDonaDraw(B).map(d=>d.id)); } return out; })()`);
  ok(r.every(a=>a.length===3 && new Set(a).size===3), "altijd drie verschillende kaarten");
  ok(!r.some(a=>a.includes("virtus") || a.includes("animus")), "zonder held geen heldenkaarten");
  const all = new Set([].concat(...r)); ok(all.size >= 12, "er komen veel verschillende kaarten voor ("+all.size+")");
  const ep = R(`(function(){ let a=0,b=0; for(let i=0;i<2000;i++){ const B = fakeB(true); B.sim.wave = 0; a += castraDonaDraw(B).filter(d=>d.r===3).length; B.sim.wave = 3; b += castraDonaDraw(B).filter(d=>d.r===3).length; } return [a,b]; })()`);
  ok(ep[1] > ep[0], "later in de missie vaker epische kaarten ("+J(ep)+")"); }

console.log("2. toepassen");
{ const card = id=>`CASTRA_DONA2.find(d=>d.id==="${id}")`;
  const a = R(`(function(){ const B = fakeB(true); castraDonaApply(B, ${card("furor")}); castraDonaApply(B, ${card("sagittarii")}); castraDonaApply(B, ${card("energia")}); castraDonaApply(B, ${card("miles")}); castraDonaApply(B, ${card("virtus")}); castraDonaApply(B, ${card("animus")});
    return { dmg:B.sim.mods.dmg, rng:B.sim.mods.type.rng, en:B.sim.energy, cap:B.capPlus, hd:B.sim.hero.sk.dmg, pct:B.sim.hero.skPct }; })()`);
  ok(a.dmg===1.3 && a.rng===30 && a.en===3 && a.cap===1 && a.hd===40 && a.pct===70, "bonussen komen goed aan ("+J(a)+")");
  const f = R(`(function(){ const B = fakeB(false); castraPStep(B.sim); B.sim.fortHp -= 500; castraDonaApply(B, ${card("murus")}); const a1 = B.sim.fortHp; castraDonaApply(B, ${card("restitutio")}); return [a1, B.sim.fortHp, B.sim.fortMax, B.sim.baseHp]; })()`);
  ok(f[0]===700 && f[1]===1100 && f[2]===1100 && f[3]===11, "Murus herstelt 20%, Restitutio maakt het fort heel en +100 ("+J(f)+")");
  const t = R(`(function(){ const B = fakeB(false); castraDonaApply(B, ${card("tribuli")}); return B.trapPlace; })()`); ok(t==="tribuli", "een valkaart vraagt om een plek op het pad"); }

console.log("3. vallen");
{ const r = R(`(function(){ const s = castraPSim(CASTRA_P_MISSIONS[1], []); return [castraPAddTrap(s, "tribuli", 0, 0), castraPAddTrap(s, "tribuli", 3, 5), castraPAddTrap(s, "fossa", 3, 5), s.traps.length]; })()`);
  ok(J(r)===J([false,true,false,1]), "alleen op een vrije tegel van het pad ("+J(r)+")");
  const tr = R(`(function(){ const s = castraPSim(CASTRA_P_MISSIONS[1], []); castraPAddTrap(s, "tribuli", 3, 7); castraPStartWave(s); let hits = 0, ids = {}; for(let i=0;i<1500;i++){ castraPStep(s); s.events.forEach(e=>{ if(e.k==="trap"){ hits++; ids[e.e] = (ids[e.e]||0)+1; } }); } return [hits, Math.max(0, ...Object.values(ids)), s.stat.trap||0]; })()`);
  ok(tr[0]>0 && tr[1]===1, "Tribuli raken elke vijand één keer ("+J(tr)+")");
  const fo = R(`(function(){ function t(trap){ const s = castraPSim(CASTRA_P_MISSIONS[1], []); if(trap) castraPAddTrap(s, "fossa", 3, 6); castraPStartWave(s); let first = 0; for(let i=0;i<3000 && !first;i++){ castraPStep(s); if(s.enemies.some(e=>e.prog>12000)) first = s.tick; } return first; } return [t(false), t(true)]; })()`);
  ok(fo[1] > fo[0], "Fossa houdt vijanden op ("+J(fo)+" tikken tot 12 tegels)"); }

console.log("\n" + checks + " controles, " + fails + " fouten");
process.exit(fails ? 1 : 0);
