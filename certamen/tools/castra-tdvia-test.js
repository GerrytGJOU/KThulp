/* Test van poorten en splitsingen (castra-proelium.js: castraPViaInfo, castraPGateSched, castraPLaneFor; kaarten in castra-roles.js).
   node tools/castra-tdvia-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  function msn(id){ return CASTRA_P_MISSIONS.find(m=>m.id===id); }
  function mk(id, via){ const s = castraPSim(msn(id), []); s.mods = { dmg:1, cd:1, rng:1, spd:1 }; s.viaOn = via; s.fortOn = false; s.baseHp = 9999; return s; }
  // speel een golf zonder torens en noteer per vijand de baan
  function lanesOf(s){ castraPStartWave(s); const seen = {}; for(let i=0;i<3000 && (s.queue.length || s.enemies.length) && !s.over;i++){ castraPStep(s); s.enemies.forEach(e=>{ seen[e.id] = { lane:e.lane, type:e.type, role:e.role }; }); } return Object.values(seen); }`);

console.log("1. kaarten");
{ const r = R(`["i","j","k"].map(id=>{ const M = CASTRA_P_MAPS[id], L = M.lanes, end = L[0][L[0].length-1], c = castraPPathCells(id);
    return { id, sameEnd: L.every(P=>P[P.length-1][0]===end[0] && P[P.length-1][1]===end[1]), treeOnPath: M.trees.some(t=>c[t[0]+","+t[1]]), gates: castraPViaInfo(id).map(g=>({ n:g.lanes.length, cav:g.cav })) }; })`);
  r.forEach(m=>{ ok(m.sameEnd, m.id+": alle banen eindigen bij het fort"); ok(!m.treeOnPath, m.id+": geen boom op het pad"); });
  ok(J(r[0].gates)===J([{n:1,cav:1}]), "i: één poort met omweg ("+J(r[0].gates)+")");
  ok(r[1].gates.length===2 && r[1].gates[0].cav===1 && r[1].gates[1].cav===null, "j: twee poorten, de eerste met omweg");
  ok(r[2].gates.length===3, "k: drie poorten");
  const e = R(`castraPViaInfo("e").length`), a = R(`castraPViaInfo("a").length`);
  ok(e===2 && a===1, "oude kaarten: e heeft twee poorten, a één"); }

console.log("2. poortrooster");
{ const r = R(`CASTRA_P_MISSIONS.filter(m=>castraPViaInfo(m.map).length>1).map(m=>({ id:m.id, n:castraPViaInfo(m.map).length, s:castraPGateSched(m, castraPViaInfo(m.map).length) }))`);
  ok(r.length>=10, "genoeg missies met meer poorten ("+r.length+")");
  r.forEach(m=>{ const S = m.s, W = S.length;
    ok(S[0].length===1 && S[0][0]===0, m.id+": eerste golf door poort I");
    ok(S[W-1].length===m.n, m.id+": laatste golf door alle poorten");
    for(let i=1;i<W-1;i++) if(S[i].length===1 && S[i-1].length===1) ok(S[i][0]!==S[i-1][0], m.id+": niet twee keer achter elkaar dezelfde poort ("+J(S)+")"); });
  const again = R(`J1 = JSON.stringify(castraPGateSched(msn("t2"), 3)) === JSON.stringify(castraPGateSched(msn("t2"), 3))`);
  ok(again, "het rooster ligt vast per missie"); }

console.log("3. vijanden volgen de open poort");
{ const r = R(`(function(){ const s = mk("gm1", true), out = []; for(let w=0; w<msn("gm1").waves.length; w++){ const open = castraPGatesFor(s, w), L = lanesOf(s);
      out.push({ open, lanes:[...new Set(L.map(x=>x.lane))].sort() }); while(s.enemies.length && !s.over) castraPStep(s); s.waveActive = false; } return out; })()`);
  r.slice(0,-1).forEach((x,i)=>ok(x.open.length===1 && J(x.lanes)===J(x.open), "gm1 golf "+(i+1)+": alleen poort "+J(x.open)+" (banen "+J(x.lanes)+")"));
  ok(r[r.length-1].lanes.length===2, "gm1 laatste golf: beide poorten ("+J(r[r.length-1].lanes)+")");
  const off = R(`(function(){ const s = mk("gm1", false); return [...new Set(lanesOf(s).map(x=>x.lane))].sort(); })()`);
  ok(J(off)===J([0,1]), "zonder viaOn (Colosseum, Legio) om en om over beide banen ("+J(off)+")"); }

console.log("4. splitsing: ruiters nemen de omweg");
{ const r = R(`(function(){ const s = mk("ga2", true); let all = []; for(let w=0; w<msn("ga2").waves.length; w++){ all = all.concat(lanesOf(s)); while(s.enemies.length && !s.over) castraPStep(s); s.waveActive = false; } return all; })()`);
  const fast = r.filter(x=>x.type==="cav" || x.role==="velox"), slow = r.filter(x=>!(x.type==="cav" || x.role==="velox"));
  ok(fast.length>0 && fast.every(x=>x.lane===1), "ruiters en snelle vijanden op de omweg ("+fast.length+")");
  ok(slow.length>0 && slow.every(x=>x.lane===0), "voetvolk op de korte weg ("+slow.length+")"); }

console.log("5. vast verloop");
{ const a = R(`(function(){ const s = mk("t2", true); return lanesOf(s).map(x=>x.lane).join(""); })()`), b = R(`(function(){ const s = mk("t2", true); return lanesOf(s).map(x=>x.lane).join(""); })()`);
  ok(a===b && a.length>0, "zelfde missie = zelfde banen"); }

console.log("6. pad verandert halverwege");
{ const r = R(`(function(){ const out = {}; ["la1","g1"].forEach(id=>{ const s = mk(id, true), per = []; for(let w=0; w<msn(id).waves.length; w++){ const L = lanesOf(s); per.push([...new Set(L.map(x=>x.lane))].sort()); while(s.enemies.length && !s.over) castraPStep(s); s.waveActive = false; }
      out[id] = { per, change: castraPChange(msn(id)).wave, sched: s.gateSched }; }); return out; })()`);
  const l = r.la1, c = l.change;
  ok(l.per.slice(0,c).every(x=>J(x)===J([1])), "la1 (kaart l): vóór de verandering alleen de lange weg ("+J(l.per)+")");
  ok(l.per.slice(c).every(x=>J(x)===J([0])), "la1: na de verandering alleen de korte weg");
  const m = r.g1;
  ok(m.per.slice(0,m.change).every(x=>J(x)===J([0])), "g1 (kaart m): vóór de verandering alleen poort I ("+J(m.per)+")");
  ok(m.per.slice(m.change).some(x=>x.indexOf(1)>=0), "g1: daarna komt er ook iemand door poort II");
  ok(J(m.sched[m.sched.length-1])===J([0,1]), "g1: de laatste golf door beide poorten");
  const cells = R(`["l","m"].map(id=>{ const M = CASTRA_P_MAPS[id], c = castraPPathCells(id); return M.trees.some(t=>c[t[0]+","+t[1]]); })`);
  ok(!cells[0] && !cells[1], "geen boom op de nieuwe paden");
  const off = R(`(function(){ const s = mk("la1", false); return [...new Set(lanesOf(s).map(x=>x.lane))].sort(); })()`);
  ok(J(off)===J([0,1]), "zonder viaOn (Legio) gewoon om en om ("+J(off)+")"); }

console.log(checks+" controles, "+fails+" fouten"); process.exit(fails?1:0);
