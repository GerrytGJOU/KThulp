/* Test van de zeemissies (castra-tdmare.js: kaarten s/t/u, Salamis, Actium, Mylae, schepen en de vloot).
   node tools/castra-tdmare-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  function msn(id){ return CASTRA_P_MISSIONS.find(m=>m.id===id); }
  var SOL = (line, id)=>({ id:id||line, line, lvl:40, indoles:{}, ingenium:"fortis" });
  function shipSim(towers){ const m = Object.assign({}, msn("af3"), { waves:[ [ { line:"car_libyus", n:1, gap:20, lvl:20 } ] ], hpMult:60 }); const s = castraPSim(m, []); s.mods = { dmg:1, cd:1, rng:1, spd:1 }; s.fortOn = false; s.baseHp = 999; s.blockOn = true;
    (towers||[]).forEach(t=>s.towers.push(castraPMakeTower(s, SOL(t[0], t[0]+t[1]+t[2]), t[1], t[2]))); return s; }
  function play(s, n){ castraPStartWave(s); const ev = { hit:0, block:0 }; for(let i=0;i<(n||1500) && (s.queue.length || s.enemies.length);i++){ castraPStep(s); s.events.forEach(e=>{ if(e.k==="hit") ev.hit++; if(e.k==="block") ev.block++; }); } return ev; }`);

console.log("1. kaarten en missies");
{ const r = R(`(function(){ const out = {}; ["s","t","u"].forEach(id=>{ const M = CASTRA_P_MAPS[id], bad = [];
      M.lanes.forEach((L,i)=>{ const sea = M.sea.indexOf(i)>=0; for(let k=0;k<L.length-1;k++){ const [x0,y0]=L[k],[x1,y1]=L[k+1]; for(let x=Math.min(x0,x1);x<=Math.max(x0,x1);x++) for(let y=Math.min(y0,y1);y<=Math.max(y0,y1);y++){ const wtr = !!M.water[x+","+y], end = x===15; if(sea && !wtr && !end) bad.push(i+"@"+x+","+y); if(!sea && wtr) bad.push(i+"@"+x+","+y); } } });
      const end = M.path[M.path.length-1]; out[id] = { bad, fortLand:!M.water[end[0]+","+end[1]], trees:M.trees.every(t=>!M.water[t[0]+","+t[1]]), water:Object.keys(M.water).length }; });
    const ids = CASTRA_P_MISSIONS.map(m=>m.id); return { out, order:[ids.indexOf("pe3")-ids.indexOf("pe2"), ids.indexOf("ae3")-ids.indexOf("ae2"), ids.indexOf("af3")-ids.indexOf("af2")], needs:["pe3","ae3","af3"].map(id=>msn(id).needs), chain:[msn("ae1").needs, msn("af1").needs] }; })()`);
  ["s","t","u"].forEach(id=>ok(!r.out[id].bad.length && r.out[id].fortLand && r.out[id].trees && r.out[id].water>30, "kaart "+id+": zeeroute over water, landweg over land, fort en bomen op het land ("+r.out[id].bad.join(" ")+")"));
  ok(J(r.order)===J([1,1,1]) && J(r.needs)===J(["pe2","ae2","af2"]), "Salamis, Actium en Mylae direct na de tweede missie van hun regio");
  ok(J(r.chain)===J(["pe2","ae2"]), "de rest van de campagne hangt er niet van af");
}
console.log("2. schepen");
{ const r = R(`(function(){ const s = shipSim(); castraPStartWave(s); let g = 0; while(!s.enemies.length && g++<200) castraPStep(s); const e = s.enemies[0]; const l = castraPSim(msn("pe2"), []); castraPStartWave(l); g = 0; while(!l.enemies.length && g++<200) castraPStep(l); return [!!e.ship, !!(l.enemies[0]||{}).ship]; })()`);
  ok(r[0] && !r[1], "op een zeeroute een schip, op een gewone kaart niet");
  const hits = R(`(function(){ return { inf:play(shipSim([["rom_hastatus",6,6],["rom_hastatus",8,6],["rom_hastatus",7,4]])), infW:play(shipSim([["rom_hastatus",4,1]])), cav:play(shipSim([["rom_eques",6,6],["rom_eques",8,6]])), rng:play(shipSim([["rom_veles",6,6],["rom_veles",8,6]])) }; })()`);
  ok(hits.inf.hit===0 && hits.inf.block===0, "voetvolk op het land raakt en blokkeert geen schepen");
  ok(hits.infW.hit===0 && hits.infW.block===0, "ook voetvolk dat toch op het water zou staan, houdt geen schepen tegen");
  ok(hits.cav.hit===0, "ruiters op het land raken geen schepen");
  ok(hits.rng.hit>0, "boogschutters wel ("+hits.rng.hit+")");
  const fleet = R(`(function(){ const s = shipSim([["rom_remex",4,1]]); const t = s.towers[0]; const ev = play(s); return { naval:t.naval, onWater:t.onWater, hit:ev.hit, block:ev.block }; })()`);
  ok(fleet.naval && fleet.onWater && fleet.hit>0 && fleet.block>0, "de vloot op het water raakt en blokkeert schepen ("+J(fleet)+")");
  const myth = R(`castraPIsNaval("myt_nereis") && castraPIsNaval("rom_navarchus") && !castraPIsNaval("rom_hastatus")`);
  ok(myth, "zeewezens en de hele vloot tellen als vloot");
  const trap = R(`(function(){ const s = shipSim(); castraPStartWave(s); let g = 0; while(!s.enemies.length && g++<300) castraPStep(s); for(let i=0;i<15;i++) castraPStep(s); const e = s.enemies[0]; s.traps.push({ id:1, kind:"tribuli", x:Math.floor(e.x/1000), y:Math.floor(e.y/1000) }); castraPStep(s); return s.stat.trap||0; })()`);
  ok(trap===0, "schepen gaan over vallen heen");
}
console.log("3. plaatsen");
{ const r = R(`(function(){ CASTRA_B = { sim:castraPSim(msn("af3"), []), cells:castraPPathCells("s") }; const a = castraMareCanStand(SOL("rom_hastatus"), 4, 1), b = castraMareCanStand(SOL("rom_remex"), 4, 1), c = castraMareCanStand(SOL("rom_hastatus"), 6, 5), d = castraMareCanStand({ dux:true }, 4, 1); CASTRA_B = null; return [a, b, c, d]; })()`);
  ok(!r[0] && r[1], "op het water: geen voetvolk, wel de vloot");
  ok(r[2], "op het eiland mag iedereen");
  ok(!r[3], "de Dux kan niet op het water");
}
console.log("4. deterministisch en uitleg");
{ const play2 = `(function(){ const s = castraPSim(msn("pe3"), [{ s:SOL("rom_veles","a"), x:5, y:2 }, { s:SOL("rom_remex","b"), x:5, y:4 }]); s.viaOn = true; let g = 0; while(!s.over && g++<40000){ if(!s.waveActive) castraPStartWave(s); castraPStep(s); } return [s.over, s.tick, s.kills]; })()`;
  const a = R(play2), b = R(play2); ok(J(a)===J(b), "twee keer hetzelfde: "+J(a));
  const ids = R(`castraViaIntroIds({ sim:{ viaOn:true, gates:[] }, mission:msn("ae3") })`); ok(ids.indexOf("mare")>=0, "uitleg over de zeeslag");
  const gl = R(`(function(){ const miss = []; CASTRA_P_VIAINFO.mare.ex.la.split(/\\s+/).forEach(p=>{ const n = castraNorm(p); if(n && !(CASTRA_GLOSS[n] || castraNameGloss(n) || castraFormGloss(n))) miss.push(n); }); return miss; })()`);
  ok(!gl.length, "Latijnse uitleg tikbaar ("+gl.join(" ")+")");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
