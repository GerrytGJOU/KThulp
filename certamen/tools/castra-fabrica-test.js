/* Test van de onderzoeksboom in de Fabrica (castra-fabrica.js: CASTRA_FAB_NODES, castraFabBlock, castraFabResearch, castraFabApplyTower).
   node tools/castra-fabrica-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true; CASTRA.res = { aes:99999, lignum:99999, gloria:999, frumentum:9999 };
  function setFab(L){ CASTRA.b.fabrica = { lvl:L, t:0 }; }
  function stars(n){ CASTRA.proelium = CASTRA.proelium || { done:{} }; CASTRA.proelium.stars = {}; CASTRA_P_MISSIONS.slice(0, Math.ceil(n/3)).forEach((m,i)=>{ CASTRA.proelium.stars[m.id] = Math.min(3, n-3*i); }); }
  var SOL = t=>({ id:"s_"+t, line:{ inf:"rom_hastatus", rng:"rom_veles", cav:"rom_eques", sup:"rom_faber" }[t], lvl:20, indoles:{}, ingenium:"fortis" });`);

console.log("1. gebouw en boom");
{ const r = R(`(function(){ const b = castraBuilding("fabrica"); return { phase:b.phase, start:b.start, slot:b.slot, art:!!CASTRA_BUILDING_ART.fabrica, look:!!CASTRA_TIER_LOOK.fabrica, need:CASTRA_BUILD_NEED.fabrica, lvl:castraLvl("fabrica"),
    n:CASTRA_FAB_NODES.length, per:CASTRA_FAB_TYPES.map(t=>CASTRA_FAB_NODES.filter(n=>n.ty===t).length), ones:CASTRA_FAB_NODES.filter(n=>n.one).length, ids:new Set(CASTRA_FAB_NODES.map(n=>n.id)).size }; })()`);
  ok(r.phase===1 && r.start===0 && r.slot===null, "Fabrica staat in het spel, begint op 0 en je zet hem zelf neer");
  ok(r.art && r.look && r.need===5, "tegelkunst, uiterlijk per tier, in de bouwlijst vanaf Castra-niveau 5");
  ok(r.lvl===0, "nieuw spel: Fabrica nog niet gebouwd");
  ok(r.per.every(x=>x===3) && r.ones===5 && r.ids===r.n, "vijf takken met elk drie onderzoeken, één bijzonder");
}
console.log("2. regels");
{ const r = R(`(function(){ CASTRA.fabrica = {}; setFab(0); stars(0); const n = castraFabNode("inf_arma"), s = castraFabNode("inf_vet");
    const a = castraFabBlock(n); setFab(1); const b = castraFabBlock(n); const c1 = castraFabResearch("inf_arma"); const c2 = castraFabBlock(n);
    setFab(3); const d = castraFabBlock(n); stars(4); const e = castraFabBlock(n); const cost2 = castraFabCost(n); castraFabResearch("inf_arma");
    const sp0 = castraFabBlock(s); stars(8); castraFabResearch("inf_arma"); const sp1 = castraFabBlock(s); setFab(6); const sp2 = castraFabBlock(s); stars(20); const sp3 = castraFabBlock(s);
    const before = CASTRA.res.gloria; const sp4 = castraFabResearch("inf_vet"); return { a, b, c1, c2, d, e, cost2, L:castraFabLvl("inf_arma"), sp0, sp1, sp2, sp3, sp4, vet:castraFabLvl("inf_vet"), paid:before-CASTRA.res.gloria, again:castraFabBlock(s) }; })()`);
  ok(/Bouw eerst de Fabrica/.test(r.a), "zonder Fabrica niets ("+r.a+")");
  ok(r.b===null && r.c1, "niveau 1 kan met Fabrica 1");
  ok(/Fabrica moet eerst niveau 2/.test(r.c2), "niet hoger dan de Fabrica ("+r.c2+")");
  ok(/4 sterren/.test(r.d) && r.e===null, "niveau 2 vraagt 4 sterren");
  ok(r.cost2.aes===Math.round(50*Math.pow(2,1.5)), "kosten stijgen per niveau");
  ok(/Eerst Gladii acuti op niveau 3/.test(r.sp0), "bijzonder: eerst Arma op 3 ("+r.sp0+")");
  ok(/Fabrica op niveau 6/.test(r.sp1) && /20 sterren/.test(r.sp2) && r.sp3===null, "bijzonder: Fabrica 6 en 20 sterren");
  ok(r.sp4 && r.vet===1 && r.paid===15 && r.again==="max", "bijzonder één keer, kost roem");
}
console.log("3. effect in het gevecht");
{ const r = R(`(function(){ CASTRA.fabrica = { inf_arma:5, inf_scuta:5, inf_vet:1, rng_arcus:5, rng_pierce:1, cav_equi:5, sup_med:1 };
    const m = CASTRA_P_MISSIONS[1]; const mk = on=>{ const s = castraPSim(m, []); s.resOn = on; return s; };
    const out = {}; ["inf","rng","cav"].forEach(t=>{ const a = castraPMakeTower(mk(false), SOL(t), 4, 6), b = castraPMakeTower(mk(true), SOL(t), 4, 6);
      out[t] = { r0:a.range, r1:b.range, c0:a.cooldown, c1:b.cooldown, dmg:b.resDmg||0, sta:b.resSta||0, blk:castraPBlockCap(b)-castraPBlockCap(a), pierce:b.resPierce||0 }; });
    const cbal = castraPMakeTower({ nextId:1 }, SOL("inf"), 0, 0); out.cbal = !cbal.resDmg; return out; })()`);
  ok(r.inf.dmg===20 && r.inf.sta===50 && r.inf.blk===1, "voetvolk: +20% schade, +50% uithouding, +1 tegenhouden");
  ok(r.rng.r1 > r.rng.r0 && r.rng.pierce===50, "afstand: meer bereik ("+r.rng.r0+" → "+r.rng.r1+"), pantser telt half");
  ok(r.cav.c1 <= r.cav.c0, "ruiterij: sneller (of al op het minimum)");
  ok(r.cbal && r.inf.r0===r.inf.r1, "zonder resOn (Colosseum, Legio, balanstool) verandert er niets");
}
console.log("4. meer schade en herstel van het fort");
{ const r = R(`(function(){ function dmg(on){ CASTRA.fabrica = on ? { inf_arma:5 } : {}; const s = castraPSim(CASTRA_P_MISSIONS[1], []); s.resOn = true; s.mods = { dmg:1, cd:1, rng:1, spd:1 };
      s.towers.push(castraPMakeTower(s, SOL("inf"), 4, 6)); castraPStartWave(s); let tot = 0; for(let i=0;i<1500;i++){ castraPStep(s); s.events.forEach(e=>{ if(e.k==="hit") tot += e.dmg; }); } return tot; }
    function heal(on){ CASTRA.fabrica = on ? { sup_med:1 } : {}; const s = castraPSim(CASTRA_P_MISSIONS[1], []); s.resOn = true; s.resFortPm = castraFabBonus("sup").fortPm; s.mods = { dmg:1, cd:1, rng:1, spd:1 };
      s.towers.push(castraPMakeTower(s, SOL("sup"), 4, 6)); s.towers.push(castraPMakeTower(s, SOL("inf"), 5, 6)); castraPStep(s); s.fortHp = Math.floor(s.fortMax/2); castraPWaveRewards(s); return s.stat.resFort||0; }
    return [dmg(false), dmg(true), heal(false), heal(true)]; })()`);
  ok(r[1] > r[0], "Gladii acuti 5: meer schade ("+r[0]+" → "+r[1]+")");
  ok(r[2]===0 && r[3]>0, "Medicina: het fort herstelt na een golf ("+r[3]+")");
}
console.log("5. deterministisch");
{ const play = `(function(){ CASTRA.fabrica = { inf_arma:3, rng_arcus:2 }; const s = castraPSim(CASTRA_P_MISSIONS[2], []); s.resOn = true; s.mods = { dmg:1, cd:1, rng:1, spd:1 };
    s.towers.push(castraPMakeTower(s, SOL("inf"), 4, 6)); s.towers.push(castraPMakeTower(s, SOL("rng"), 5, 4)); let g = 0; while(!s.over && g++<40000){ if(!s.waveActive) castraPStartWave(s); castraPStep(s); } return [s.over, s.tick, s.kills]; })()`;
  const a = R(play), b = R(play); ok(J(a)===J(b), "twee keer hetzelfde: "+J(a));
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
