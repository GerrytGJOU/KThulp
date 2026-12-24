/* Test van "vroeg starten levert goud op" (castra-proelium.js: CASTRA_P_EARLY, castraPCallEarly, castraPEarlyDo).
   node tools/castra-tdearly-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  var SOL = { id:"s1", line:CASTRA_P_MISSIONS[0].waves[0][0].line, lvl:10, indoles:{}, ingenium:"fortis" };
  function mk(up){ const s = castraPSim(CASTRA_P_MISSIONS[1], [{ s:SOL, x:4, y:6 }]); s.mods = { dmg:1, cd:1, rng:1, spd:1 }; s.fortOn = false; s.baseHp = 9999; if(up){ s.upOn = true; s.aurum = CASTRA_P_UP.start; } return s; }
  function toSpawned(s){ castraPStartWave(s); let g = 0; while(s.queue.length && g++<5000) castraPStep(s); return s; }`);

console.log("1. wanneer mag het");
{ const r = R(`(function(){ const s = mk(true); const pre = castraPEarlyOk(s); castraPStartWave(s); castraPStep(s); const spawning = castraPEarlyOk(s);
    let g = 0; while(s.queue.length && g++<5000) castraPStep(s); const after = castraPEarlyOk(s), n = s.enemies.length;
    const o = toSpawned(mk(false)); return { pre, spawning, after, n, off:castraPEarlyOk(o), offCall:castraPCallEarly(o) }; })()`);
  ok(!r.pre, "niet vóór de eerste golf");
  ok(!r.spawning, "niet zolang er nog vijanden moeten komen");
  ok(r.n===0 || r.after, "wel zodra alle vijanden op het veld staan");
  ok(!r.off && !r.offCall, "niet zonder goud (Colosseum, Legio)");
}
console.log("2. bonus en beloning van de pauze");
{ const r = R(`(function(){ const s = toSpawned(mk(true)); const n = s.enemies.length, a0 = s.aurum, w0 = s.wave, b = castraPEarlyBonus(s);
    const c = castraPCallEarly(s), c2 = castraPCallEarly(s); castraPStep(s); const ev = s.events.find(e=>e.k==="early");
    return { n, a0, a1:s.aurum, w0, w1:s.wave, b, c, c2, ev, active:s.waveActive, q:s.queue.length, st:s.stat.early, sn:s.stat.earlyN }; })()`);
  ok(r.n>0, "er lopen nog vijanden ("+r.n+")");
  ok(r.b===Math.min(25, 5+2*r.n), "bonus = 5 + 2 per vijand, max 25 ("+r.b+")");
  ok(r.c && !r.c2, "één keer roepen per golf");
  ok(r.w1===r.w0+1 && r.active && r.q>0, "de volgende golf is begonnen");
  ok(r.a1 - r.a0 >= r.b + 15, "goud: bonus + de gewone 15 van de golf (+"+(r.a1-r.a0)+")");
  ok(r.ev && r.ev.bonus===r.b && r.ev.from===r.w0, "gebeurtenis 'early' voor de weergave");
  ok(r.st===r.b && r.sn===1, "telt mee in het rapport");
}
console.log("3. laatste golf en einde");
{ const r = R(`(function(){ const s = mk(true); const W = s.mission.waves.length; let calls = 0, g = 0, lastOk = false;
    while(!s.over && g++<40000){ if(!s.waveActive) castraPStartWave(s); if(castraPCallEarly(s)) calls++; if(s.wave===W-1 && castraPEarlyOk(s)) lastOk = true; castraPStep(s); }
    return { over:s.over, calls, W, lastOk, wave:s.wave }; })()`);
  ok(r.over==="win", "de missie wordt gewoon gewonnen ("+r.over+")");
  ok(r.calls===r.W-1, "elke golf behalve de eerste kan vroeg ("+r.calls+"/"+(r.W-1)+")");
  ok(!r.lastOk, "tijdens de laatste golf is er geen volgende om te roepen");
}
console.log("4. deterministisch");
{ const play = `(function(){ const s = mk(true); let g = 0; while(!s.over && g++<40000){ if(!s.waveActive) castraPStartWave(s); if(s.tick%7===0) castraPCallEarly(s); castraPStep(s); } return [s.over, s.tick, s.aurum, s.kills, s.stat.early||0]; })()`;
  const a = R(play), b = R(play); ok(J(a)===J(b), "twee keer hetzelfde: "+J(a));
}
console.log("5. weergave: knop, doorgeschoven kaart");
{ const r = R(`(function(){ const src = String(castraBOfer) + String(_castraBDrawUnitsEarly0 && castraEarlyRender);
    return [typeof castraEarlyRender, typeof castraEarlyEvent, src.indexOf("donaDebt")>=0, typeof _castraBDrawUnitsEarly0==="function"]; })()`);
  ok(r[0]==="function" && r[1]==="function", "castra-tdearly.js geladen");
  ok(r[2] && r[3], "wrappers op castraBOfer en castraBDrawUnits");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
