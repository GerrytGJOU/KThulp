/* Test van "tik op een vijand" (castra-tdfoe.js: castraFoeAt, castraFoeState, castraFoeSpeed, castraBMapTap-wrapper).
   node tools/castra-tdfoe-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ el:id=>id==="cbMap" ? { getBoundingClientRect:()=>({ left:0, top:0 }) } : null }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  function E(id, x, y, extra){ return Object.assign({ id, x, y, hp:50, maxHp:100, speed:150, line:"rom_hastatus", type:"inf", lvl:5, st:{ impetus:10, tutela:4 }, red:0, prot:0 }, extra||{}); }`);

console.log("1. welke vijand ligt onder de tik");
{ const r = R(`(function(){ const sim = { enemies:[ E(1, 5000, 5000), E(2, 6000, 5000), E(3, 9000, 3000, { fly:true }), E(4, 2000, 2000, { hp:0 }) ] }; const at = (x,y)=>{ const e = castraFoeAt(sim, x, y); return e ? e.id : null; };
    return [ at(240,240), at(250,240), at(290,240), at(240,300), at(432,144-17), at(432,144+25), at(96,96) ]; })()`);
  ok(r[0]===1 && r[1]===1 && r[2]===2, "de dichtstbijzijnde vijand binnen de tikafstand");
  ok(r[3]===null, "te ver weg: niets");
  ok(r[4]===3 && r[5]===null, "een vlieger tik je op de plek waar hij zweeft");
  ok(r[6]===null, "een verslagen vijand niet");
}
console.log("2. wat hij doet");
{ const r = R(`(function(){ const B = { sim:{ tick:100, mission:CASTRA_P_MISSIONS.find(m=>m.id==="ga2") } };
    return { a:castraFoeState(B, E(1,0,0,{ role:"gravis", red:20, blockedBy:7 })), b:castraFoeState(B, E(2,0,0,{ fly:true, slowUntil:200, slowPct:30 })), c:castraFoeState(B, E(3,0,0,{ boss:{ ph:2 }, furor:true, atFort:true })), sp:castraFoeSpeed(E(4,0,0)) }; })()`);
  ok(r.a.some(x=>/Gravis/.test(x)) && r.a.some(x=>/tegengehouden/.test(x)) && r.a.some(x=>/pantser 20%/.test(x)), "rol, tegengehouden, pantser: "+J(r.a));
  ok(r.b.some(x=>/vliegt/.test(x)) && r.b.some(x=>/vertraagd \(30%\)/.test(x)), "vliegt en vertraagd");
  ok(r.c.some(x=>/baas: Vercingetorix · woest/.test(x)) && r.c.some(x=>/fort/.test(x)), "baas in fase 2 bij het fort: "+J(r.c));
  ok(r.sp==="3", "snelheid in tegels per seconde (150 × 20 / 1000 = 3)");
}
console.log("3. tikken in het gevecht");
{ const r = R(`(function(){ const m = CASTRA_P_MISSIONS[1], s = castraPSim(m, []); s.enemies.push(E(11, 5000, 5000)); s.clau = null;
    CASTRA_B = { mission:m, sim:s, scale:1, units:{}, foeSel:null }; let through = 0; const keep = _castraBMapTapFoe0; _castraBMapTapFoe0 = function(){ through++; };
    castraBMapTap({ clientX:240, clientY:240 }); const a = CASTRA_B.foeSel; castraBMapTap({ clientX:240, clientY:240 }); const b = CASTRA_B.foeSel;
    castraBMapTap({ clientX:240, clientY:240 }); castraBMapTap({ clientX:40, clientY:600 }); const c = CASTRA_B.foeSel;
    _castraBMapTapFoe0 = keep; CASTRA_B = null; return { a, b, c, through }; })()`);
  ok(r.a===11, "tik op de vijand: geselecteerd");
  ok(r.b===null, "nog eens tikken: weer dicht");
  ok(r.c===null && r.through===1, "tik ernaast: paneel dicht en de gewone tik gaat door (soldaat zetten, held lopen)");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
