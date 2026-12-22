/* Test van de power-ups voor zwaardere missies (castra-proelium.js: CASTRA_P_PW, castra-tdpw.js: trappen en kaarten).
   node tools/castra-tdpw-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  function mk(mi){ const s = castraPSim(CASTRA_P_MISSIONS[mi||1], []); s.mods = { dmg:1, cd:1, rng:1, spd:1 }; return s; }
  function fakeB(mi){ const s = mk(mi); s.cmdOn = true; s.upOn = true; return { sim:s, mission:s.mission, rewardMult:1, boons:[] }; }
  function until(s, f, n){ for(let i=0;i<(n||2000) && !f();i++) castraPStep(s); }`);

console.log("1. moeilijkheidstrap en kaarten");
{ const t = R(`CASTRA_P_MISSIONS.map(castraPTier)`);
  ok(t[0]===1 && t[t.length-1]===5 && t.every((v,i)=>!i || v>=t[i-1]), "trap 1 tot 5, oplopend over de missies ("+t.join("")+")");
  const seen = R(`(function(){ const out = {}; [0,4,8,14,21].forEach(mi=>{ const ids = new Set(); for(let i=0;i<400;i++){ const B = fakeB(mi); B.sim.wave = 3; castraDonaDraw(B).forEach(d=>ids.add(d.id)); } out[mi] = [...ids]; }); return out; })()`);
  ok(!seen[0].some(i=>["ignis","aquila","fulmen","ballista","pluvia","aegis","ira"].includes(i)), "in Latium (trap 1) geen nieuwe kaarten");
  ok(seen[4].includes("ignis") && !seen[4].includes("fulmen"), "trap 2: Ignis wel, Fulmen nog niet");
  ok(seen[21].includes("ira") && seen[21].includes("ballista"), "trap 5: alle kaarten, ook Ira deorum"); }

console.log("2. vallen en standaard");
{ const ig = R(`(function(){ const s = mk(1); castraPAddTrap(s, "ignis", 3, 7); castraPStartWave(s); let hits = 0; for(let i=0;i<1500;i++){ castraPStep(s); s.events.forEach(e=>{ if(e.k==="trap" && e.fire) hits++; }); } return hits; })()`);
  ok(ig >= 4, "Ignis brandt vijanden meerdere keren ("+ig+")");
  const st = R(`(function(){ const s = mk(1); const SOL = { id:"s1", line:CASTRA_P_MISSIONS[0].waves[0][0].line, lvl:10, indoles:{}, ingenium:"fortis" }; s.towers.push(castraPMakeTower(s, SOL, 4, 6));
    const bad = castraPAddStandard(s, 3, 7), good = castraPAddStandard(s, 5, 6); castraPStartWave(s); castraPStep(s); return [bad, good, s.towers[0].aura]; })()`);
  ok(J(st)===J([false,true,20]), "standaard niet op het pad, wel ernaast: +20% voor soldaten dichtbij ("+J(st)+")"); }

console.log("3. eenmalige krachten");
{ const f = R(`(function(){ const s = mk(1); s.pw.fulmen = 1; const pre = castraPPowerUse(s, "fulmen"); castraPStartWave(s); until(s, ()=>s.enemies.length>=3); const hp0 = s.enemies.map(e=>e.hp); const a = castraPPowerUse(s, "fulmen"), b = castraPPowerUse(s, "fulmen"); castraPStep(s); return { pre, a, b, left:s.pw.fulmen, hit:s.enemies.filter((e,i)=>e.hp < hp0[i]).length, dmg:s.stat.pw||0 }; })()`);
  ok(f.pre===false && f.a===true && f.b===false && f.left===0, "alleen tijdens een golf, één keer per kaart");
  ok(f.hit>=3 && f.dmg>0, "Fulmen raakt de sterkste vijanden ("+J(f)+")");
  const ae = R(`(function(){ const s = mk(1); s.pw.aegis = 1; castraPStartWave(s); until(s, ()=>s.enemies.some(e=>e.atFort), 4000); castraPPowerUse(s, "aegis"); castraPStep(s); const h0 = s.fortHp; for(let i=0;i<150;i++) castraPStep(s); const h1 = s.fortHp; for(let i=0;i<120;i++) castraPStep(s); return [h0, h1, s.fortHp]; })()`);
  ok(ae[1]===ae[0] && ae[2] < ae[1], "Aegis: 8 s geen schade aan het fort, daarna weer wel ("+J(ae)+")");
  const pl = R(`(function(){ const s = mk(1); s.pw.pluvia = 1; s.pw.ira = 1; castraPStartWave(s); until(s, ()=>s.enemies.length>=2); castraPPowerUse(s, "pluvia"); castraPStep(s); const slow = s.enemies.every(e=>e.slowUntil>s.tick); s.fortHp -= 200; castraPPowerUse(s, "ira"); const f0 = s.fortHp; castraPStep(s); return [slow, s.fortHp > f0]; })()`);
  ok(J(pl)===J([true,true]), "Pluvia vertraagt iedereen, Ira herstelt het fort ("+J(pl)+")");
  const det = `(function(){ const s = mk(2); s.pw.fulmen = 2; let g=0; while(!s.over && g++<20000){ if(!s.waveActive) castraPStartWave(s); if(s.tick%500===0) castraPPowerUse(s,"fulmen"); castraPStep(s); } return [s.over, s.tick, s.kills, s.stat.pw||0]; })()`;
  ok(J(R(det))===J(R(det)), "vast verloop met krachten"); }

console.log("\n" + checks + " controles, " + fails + " fouten");
process.exit(fails ? 1 : 0);
