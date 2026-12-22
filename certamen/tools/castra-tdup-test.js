/* Test van het verbeteren van soldaten tijdens het gevecht (castra-proelium.js: CASTRA_P_UP, castraPUpgrade).
   node tools/castra-tdup-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`function SP(t){ return castraPSpecs(t)[0].id; }`);
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  var SOL = { id:"s1", line:CASTRA_P_MISSIONS[0].waves[0][0].line, lvl:10, indoles:{}, ingenium:"fortis" };
  function mk(up){ const s = castraPSim(CASTRA_P_MISSIONS[1], [{ s:SOL, x:4, y:6 }]); s.mods = { dmg:1, cd:1, rng:1, spd:1 }; if(up){ s.upOn = true; s.aurum = CASTRA_P_UP.start; } return s; }`);

console.log("1. goud en kosten");
{ const r = R(`(function(){ const s = mk(true); const a0 = s.aurum; castraPStartWave(s); let k0 = 0; for(let i=0;i<4000 && !s.over && s.waveActive;i++){ castraPStep(s); } return { a0, a1:s.aurum, kills:s.kills, wave:s.waveActive }; })()`);
  ok(r.a0===20, "je begint met 20 goud");
  ok(r.a1 >= r.a0 + r.kills*3 + 15 - 0, "goud per verslagen vijand en per golf ("+J(r)+")");
  const off = R(`(function(){ const s = mk(false); castraPStartWave(s); for(let i=0;i<3000;i++) castraPStep(s); return [s.aurum, castraPUpgrade(s, s.towers[0].id, SP(s.towers[0]))]; })()`);
  ok(J(off)===J([0,false]), "zonder upOn (Colosseum, Legio, tests) geen goud en geen verbeteringen"); }

console.log("2. verbeteren");
{ const r = R(`(function(){ const s = mk(true); const t = s.towers[0], r0 = t.range, c0 = t.cooldown;
    const a = castraPUpgrade(s, t.id, SP(t)), dub = castraPUpgrade(s, t.id, SP(t)); castraPStep(s);
    const after1 = { up:t.up, aur:s.aurum, range:t.range, cd:t.cooldown };
    const b = castraPUpgrade(s, t.id, SP(t));
    s.aurum = 1000; castraPUpgrade(s, t.id, SP(t)); castraPStep(s); castraPUpgrade(s, t.id, SP(t)); castraPStep(s); const c = castraPUpgrade(s, t.id, SP(t));
    return { r0, c0, a, dub, after1, b, max:t.up, cost:castraPUpCost(t), c, spent:t.upSpent }; })()`);
  ok(r.a===true && r.dub===false, "één verzoek tegelijk per soldaat");
  ok(r.after1.up===1 && r.after1.aur===0, "niveau I kost 20 goud ("+J(r.after1)+")");
  ok(r.after1.range > r.r0 && r.after1.cd < r.c0, "groter bereik en sneller ("+r.r0+"→"+r.after1.range+", "+r.c0+"→"+r.after1.cd+")");
  ok(r.b===false, "zonder goud kun je niet verder");
  ok(r.max===3 && r.cost===null && r.c===false && r.spent===130, "maximaal niveau III, totaal 130 goud");
  const d = R(`(function(){ function dmg(up){ const s = mk(true); if(up){ s.aurum = 999; for(let i=0;i<3;i++){ castraPUpgrade(s, s.towers[0].id, SP(s.towers[0])); castraPStep(s); } } castraPStartWave(s); let tot = 0; for(let i=0;i<1500;i++){ castraPStep(s); s.events.forEach(e=>{ if(e.k==="hit") tot += e.dmg; }); } return tot; } return [dmg(false), dmg(true)]; })()`);
  ok(d[1] > d[0]*1.3, "een verbeterde soldaat doet duidelijk meer schade ("+J(d)+")"); }

console.log("3. doelkeuze");
{ const r = R(`(function(){ function pick(mode){ const s = mk(true); castraPStartWave(s); for(let i=0;i<3000 && s.enemies.length<3;i++) castraPStep(s);
      if(mode) castraPSetTarget(s, s.towers[0].id, mode); const t = s.towers[0]; t.cd = 0; t.range = 99000;
      castraPStep(s); const ev = s.events.find(e=>e.k==="hit" && e.t===t.id); return ev ? ev.e : null; }
    const s0 = mk(true); return { first:pick(null), last:pick("last"), strong:pick("strong"), near:pick("near"), bad:castraPSetTarget(s0, s0.towers[0].id, "random") }; })()`);
  ok(r.first!=null && r.last!=null && r.first!==r.last, "eerste en laatste zijn verschillende doelwitten ("+J(r)+")");
  ok(r.strong!=null && r.near!=null && r.bad===false, "sterkste en dichtstbij werken, een onbekende keuze niet");
  const t = R(`(function(){ const s = mk(true); castraPSetTarget(s, s.towers[0].id, "strong"); castraPStep(s); const a = s.towers[0].tgt; castraPSetTarget(s, s.towers[0].id, "first"); castraPStep(s); return [a, s.towers[0].tgt||"first"]; })()`);
  ok(J(t)===J(["strong","first"]), "de keuze wordt in de volgende tik toegepast en kan terug ("+J(t)+")"); }

console.log("4. vast verloop");
{ const play = `(function(){ const s = mk(true); let g=0; while(!s.over && g++<20000){ if(!s.waveActive) castraPStartWave(s); if(s.tick%300===0) castraPUpgrade(s, s.towers[0].id, SP(s.towers[0])); castraPStep(s); } return [s.over, s.tick, s.aurum, s.towers[0].up, s.kills]; })()`;
  ok(J(R(play))===J(R(play)), "twee keer hetzelfde spel geeft dezelfde uitkomst"); }

console.log("\n" + checks + " controles, " + fails + " fouten");
process.exit(fails ? 1 : 0);
