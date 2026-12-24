/* Test van de Latijnse uitspraken van de bazen (castra-tdbossla.js: CASTRA_BOSSLA, castraBossLaMake, castraBossLaPick).
   node tools/castra-tdbossla-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const SENT = [];
const w = load({ fbDB:{ ref:()=>({ update:u=>{ SENT.push(u); return { catch(){} }; } }) }, BM_IDENT:{ klascode:"TEST1" }, firebase:{ database:{ ServerValue:{ increment:v=>v } } } }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;`);

console.log("1. elke baas, drie uitspraken");
{ const r = R(`(function(){ const ids = Object.keys(CASTRA_P_BOSS.list), out = { missing:[], miss:{} };
    ids.forEach(id=>["adest","vocat","furit"].forEach(k=>{ const S = CASTRA_BOSSLA.say[id] && CASTRA_BOSSLA.say[id][k]; if(!S || !S[0] || !S[1]) out.missing.push(id+":"+k);
      else S[0].split(/\\s+/).forEach(p=>{ const n = castraNorm(p); if(n && !(CASTRA_GLOSS[n] || castraNameGloss(n) || castraFormGloss(n))) out.miss[n] = 1; }); }));
    out.extra = Object.keys(CASTRA_BOSSLA.say).filter(k=>ids.indexOf(k)<0); out.miss = Object.keys(out.miss); return out; })()`);
  ok(!r.missing.length && !r.extra.length, "alle elf bazen hebben drie uitspraken ("+r.missing.join(",")+")");
  ok(!r.miss.length, "elk woord tikbaar ("+r.miss.join(" ")+")");
}
console.log("2. keuzes");
{ const r = R(`(function(){ const out = []; for(let i=0;i<30;i++){ const it = castraBossLaMake("t2", ["adest","vocat","furit"][i%3]); out.push({ n:it.opts.length, right:it.opts[it.ans]===it.nl, uniq:new Set(it.opts).size===3, other:it.opts.filter((o,k)=>k!==it.ans).every(o=>o!==it.nl) }); } return [out, castraBossLaMake("m1","adest")]; })()`);
  ok(r[0].every(x=>x.n===3 && x.right && x.uniq && x.other), "drie verschillende keuzes, het goede antwoord ertussen");
  ok(r[1]===null, "geen uitspraak zonder baas");
}
console.log("3. antwoord en bonus");
{ const r = R(`(function(){ const m = CASTRA_P_MISSIONS.find(x=>x.id==="ga2"), s = castraPSim(m, []); s.cmdOn = true; s.energy = 0; s.upOn = true; s.aurum = 0;
    CASTRA_B = { mission:m, sim:s }; CASTRA_B.bossLa = castraBossLaMake("ga2","adest"); castraBossLaPick(CASTRA_B.bossLa.ans); const e1 = s.energy;
    CASTRA_B.bossLa = castraBossLaMake("ga2","vocat"); castraBossLaPick((CASTRA_B.bossLa.ans+1)%3); const e2 = s.energy;
    s.cmdOn = false; CASTRA_B.bossLa = castraBossLaMake("ga2","furit"); castraBossLaPick(CASTRA_B.bossLa.ans); const gold = s.aurum, st = CASTRA_B.bossLaStat; CASTRA_B = null; return { e1, e2, gold, st }; })()`);
  ok(r.e1===1 && r.e2===1, "goed = een extra bevel, fout = niets");
  ok(r.gold===R(`CASTRA_BOSSLA.gold`), "zonder bevelen: goud");
  ok(r.st.n===3 && r.st.good===2, "telt mee voor het rapport");
  const o = {}; SENT.forEach(u=>Object.keys(u).forEach(k=>{ const kk = k.split("/").slice(3).join("/"); o[kk] = (o[kk]||0)+u[k]; }));
  ok(o["bossla/ok"]===2 && o["bossla/bad"]===1, "meetpunten voor de docent: "+J(o));
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
