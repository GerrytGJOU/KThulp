/* Test van de upgradeboom van het fort (castra-fortup.js): kosten, de grens van het Praetorium, bijzondere knopen en het effect in de simulatie.
   node tools/castra-fortup-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
const fresh = (prae)=>run(`CASTRA = castraNewState(); CASTRA.dev = true; CASTRA.res = { aes:1e6, lignum:1e6, frumentum:1e6, gloria:1e4 }; CASTRA.b.praetorium.lvl = ${prae||1};`);

console.log("1. kosten en de grens van het Praetorium");
{ fresh(1);
  const c1 = R(`castraFortCost(castraFortNode("vis"))`);
  ok(run(`castraFortUpgrade("vis")`)===true && R(`castraFortLvl("vis")`)===1, "met Praetorium 1 mag Vis naar level 1");
  ok(run(`castraFortUpgrade("vis")`)===false && /Praetorium/.test(R(`castraFortBlock(castraFortNode("vis"))`)), "level 2 vraagt eerst Praetorium 2");
  run(`CASTRA.b.praetorium.lvl = 2;`); const c2 = R(`castraFortCost(castraFortNode("vis"))`);
  ok(c2.aes > c1.aes && c2.lignum > c1.lignum, "het tweede level kost meer ("+J(c1)+" → "+J(c2)+")");
  const aes0 = R("CASTRA.res.aes"); run(`castraFortUpgrade("vis")`); ok(R("CASTRA.res.aes")===aes0-c2.aes, "de kosten gaan van de grondstoffen af");
  run(`CASTRA.res = { aes:0, lignum:0, frumentum:0, gloria:0 };`); ok(/Te weinig/.test(R(`castraFortBlock(castraFortNode("murus"))`)), "zonder grondstoffen gaat het niet"); }

console.log("2. bijzondere knopen");
{ fresh(10);
  ok(/Vis op level 5/.test(R(`castraFortBlock(castraFortNode("sagittae"))`)), "Sagittae geminae vraagt eerst Vis 5");
  for(let i=0;i<5;i++) run(`castraFortUpgrade("vis")`);
  ok(run(`castraFortUpgrade("sagittae")`)===true && R(`castraFortLvl("sagittae")`)===1, "daarna kun je ze kopen");
  ok(run(`castraFortUpgrade("sagittae")`)===false, "een bijzondere knoop koop je maar één keer");
  fresh(4); for(let i=0;i<4;i++) run(`castraFortUpgrade("celeritas")`);
  ok(/Praetorium op level 6/.test(R(`castraFortBlock(castraFortNode("ballista"))`)), "de Ballista vraagt ook Praetorium 6"); }

console.log("3. het effect in de simulatie");
{ fresh(10);
  const base = R(`(function(){ const s = castraFortApply(castraPSim(CASTRA_P_MISSIONS[1], [])); return { pm:s.fortPm, cd:s.fortCdBase, rng:s.fortRange, extra:s.fortExtra, multi:s.fortMulti }; })()`);
  ["vis","vis","vis","celeritas","celeritas","ambitus","murus","murus"].forEach(id=>run(`castraFortUpgrade("${id}")`));
  for(let i=0;i<3;i++) run(`castraFortUpgrade("vis")`); for(let i=0;i<3;i++) run(`castraFortUpgrade("murus")`);   // Vis 6, Murus 5
  run(`castraFortUpgrade("sagittae"); castraFortUpgrade("refectio");`);
  const up = R(`(function(){ const s = castraFortApply(castraPSim(CASTRA_P_MISSIONS[1], [])); return { pm:s.fortPm, cd:s.fortCdBase, rng:s.fortRange, extra:s.fortExtra, multi:s.fortMulti, regen:s.fortRegenPm }; })()`);
  ok(up.pm > base.pm && up.cd < base.cd && up.rng > base.rng, "Vis, Celeritas en Ambitus maken het fort sterker ("+J(base)+" → "+J(up)+")");
  ok(up.extra===400 && up.multi===2 && up.regen===50, "Murus 5 geeft 400 punten, Sagittae geminae twee doelen, Refectio herstel");
  const hp = R(`(function(){ const s = castraFortApply(castraPSim(CASTRA_P_MISSIONS[1], [])); castraPStep(s); return [s.fortHp, s.fortMax, s.baseHp]; })()`);
  ok(hp[0]===1400 && hp[1]===1400 && hp[2]===14, "het fort begint met 1400 punten = 14 levens ("+J(hp)+")");
  const two = R(`(function(){ const s = castraFortApply(castraPSim(CASTRA_P_MISSIONS[1], [])); castraPStartWave(s); let most = 0; for(let i=0;i<3000 && !s.over;i++){ castraPStep(s); let n = 0; s.events.forEach(e=>{ if(e.k==="fort") n++; }); most = Math.max(most, n); if(!s.waveActive && !s.over) castraPStartWave(s); } return most; })()`);
  ok(two===2, "met Sagittae geminae schiet het fort soms op twee vijanden in één keer ("+two+")");
  const solo = R(`(function(){ const s = castraPSim(CASTRA_P_MISSIONS[1], []); return [s.fortMulti, s.fortExtra]; })()`);
  ok(J(solo)===J([1,0]), "zonder castraFortApply blijft het fort gewoon (Colosseum, tests)"); }

console.log("4. ballista en kokende olie");
{ fresh(10); for(let i=0;i<4;i++) run(`castraFortUpgrade("celeritas")`); run(`castraFortUpgrade("ballista")`);
  for(let i=0;i<8;i++) run(`castraFortUpgrade("murus")`); run(`castraFortUpgrade("oleum")`);
  const r = R(`(function(){ const s = castraFortApply(castraPSim(CASTRA_P_MISSIONS[1], [])); castraPStartWave(s); let big = 0, burn = 0; for(let i=0;i<3000 && !s.over;i++){ castraPStep(s); s.events.forEach(e=>{ if(e.k==="fort" && e.big) big++; if(e.k==="burn") burn++; }); if(!s.waveActive && !s.over) castraPStartWave(s); } return { big, burn }; })()`);
  ok(r.big>0, "de Ballista schiet zware bouten ("+r.big+")"); ok(r.burn>0, "kokende olie raakt de vijanden die op het fort inhakken ("+r.burn+")"); }

console.log("\n" + checks + " controles, " + fails + " fouten");
process.exit(fails ? 1 : 0);
