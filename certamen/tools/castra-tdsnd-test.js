/* Test van het geluid in de tower defence (castra-tdsnd.js: CASTRA_SFX-uitbreiding, castraTdSfx, castraTdSndFor).
   node tools/castra-tdsnd-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const CLK = { t:0 };
// een nep-AudioContext die alleen telt hoeveel klanken er gemaakt worden
function FakeAC(){ const node = ()=>({ connect(){}, start(){}, stop(){}, frequency:{ value:0, setValueAtTime(){}, exponentialRampToValueAtTime(){} }, gain:{ value:0, setValueAtTime(){}, exponentialRampToValueAtTime(){} }, Q:{ value:0 } });
  return { state:"running", currentTime:0, sampleRate:8000, destination:{}, createOscillator:()=>{ FakeAC.n++; return node(); }, createGain:node, createBiquadFilter:node,
    createBuffer:(c,n)=>({ getChannelData:()=>new Float32Array(n) }), createBufferSource:()=>{ FakeAC.n++; return node(); }, resume(){} }; }
FakeAC.n = 0;
const w = load({ AudioContext:FakeAC, performance:{ now:()=>CLK.t }, CLK }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true; localStorage.setItem("castra_sound","1");`);

console.log("1. alle geluiden bestaan en spelen");
{ const names = R(`Object.keys(CASTRA_TDSND.gap)`), bad = [];
  names.forEach(n=>{ const a = FakeAC.n; let err = null; try{ run(`castraSfx(${J(n)})`); }catch(e){ err = e.message; } if(err || FakeAC.n===a) bad.push(n+(err?": "+err:"")); });
  ok(names.length>=30 && !bad.length, names.length+" geluiden, allemaal met klank ("+bad.join(", ")+")");
}
console.log("2. niet te vaak");
{ CLK.t = 10000; const a = R(`castraTdSfx("kill")`), b = R(`castraTdSfx("kill")`); CLK.t += 100; const c = R(`castraTdSfx("kill")`);
  ok(a && !b && c, "hetzelfde geluid pas na de tussentijd opnieuw");
  CLK.t = 20000; let n = 0; for(let i=0;i<60;i++){ CLK.t += 16; if(R(`castraTdSfx(${J(["hit_rng","hit_inf","hit_cav","hit_myth"][i%4])})`)) n++; }
  ok(n>0 && n<=R(`CASTRA_TDSND.hitsPerSec`), "hoogstens "+R(`CASTRA_TDSND.hitsPerSec`)+" treffers per seconde ("+n+")");
  run(`localStorage.setItem("castra_sound","0")`); CLK.t += 5000; const off = R(`castraTdSfx("boss")`); ok(!off, "geluid uit: stil"); run(`localStorage.setItem("castra_sound","1")`);
}
console.log("3. welk geluid bij welke gebeurtenis");
{ const r = R(`(function(){ const sim = { towers:[ { id:1, type:"rng" }, { id:2, type:"cav" } ] }; const f = ev=>castraTdSndFor(sim, ev);
    return [f({k:"hit",t:1}), f({k:"hit",t:2}), f({k:"fort",big:true}), f({k:"fort"}), f({k:"up",spec:"imber"}), f({k:"up"}), f({k:"clauBreak"}), f({k:"boss"}), f({k:"move"})]; })()`);
  ok(J(r)===J(["hit_rng","hit_cav","ballista","fortShot","spec","up","gateBreak","boss",null]), "koppeling klopt: "+J(r));
}
console.log("4. een gevecht met geluid");
{ const r = R(`(function(){ const m = CASTRA_P_MISSIONS[2], s = castraPSim(m, []); s.mods = { dmg:1, cd:1, rng:1, spd:1 };
    s.towers.push(castraPMakeTower(s, { id:"a", line:"rom_veles", lvl:20, indoles:{}, ingenium:"fortis" }, 4, 6));
    CASTRA_B = { sim:s, mission:m, units:{} }; const cnt = {}; const keep = castraTdSfx; let t0 = 0;
    castraTdSfx = function(n){ const r = keep(n); if(r) cnt[n] = (cnt[n]||0)+1; return r; };
    let g = 0; while(!s.over && g++<30000){ if(!s.waveActive) castraPStartWave(s); CLK.t += 50; castraPStep(s); }
    castraTdSfx = keep; CASTRA_B = null; return { cnt, secs:Math.round(s.tick*50/1000) }; })()`);
  const hits = Object.keys(r.cnt).filter(k=>k.indexOf("hit_")===0).reduce((a,k)=>a+r.cnt[k],0);
  ok(hits>0 && hits <= r.secs*R(`CASTRA_TDSND.hitsPerSec`), "treffers hoorbaar maar begrensd ("+hits+" in "+r.secs+" s)");
  ok(r.cnt.kill>0 && r.cnt.waveEnd>0, "verslagen vijanden en het eind van een golf: "+J(r.cnt));
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
