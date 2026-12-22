/* Test van de Latijnse vraag tussen de golven (castra-tdlatin.js, Quaestio aurea).
   node tools/castra-tdlatin-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm"), fs = require("fs"), path = require("path");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
["../assets/vocab/vocab-core.js","../assets/vocab/vocab-la.js","vocab.js"].forEach(f=>vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8").replace(/^const VOCAB_LA/m,"var VOCAB_LA").replace(/^const VOCAB_EL/m,"var VOCAB_EL"), w.ctx));
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  function fakeB(mi){ const s = castraPSim(CASTRA_P_MISSIONS[mi], []); s.upOn = true; s.aurum = 20; return { sim:s, mission:s.mission }; }`);

console.log("1. woorden per moeilijkheidstrap");
{ const n = R(`[1,2,3,4,5].map(t=>castraLqPool(t).length)`);
  ok(n[0] >= 100 && n.every((v,i)=>!i || v>n[i-1]), "de woordenpot groeit met de trap ("+n.join(", ")+")");
  const p = R(`castraLqPool(1).slice(0,40).map(w=>w.la+"="+w.nl)`);
  ok(p.every(x=>!/\\n|^\\S+=\\s*$|=\\d\\./.test(x)), "betekenissen zijn opgeschoond ("+p.slice(0,6).join(" · ")+")"); }

console.log("2. vragen");
{ const q = R(`(function(){ const out = []; for(let i=0;i<300;i++){ const B = fakeB(i%2 ? 21 : 0); out.push(castraLqMake(B)); } return out; })()`);
  ok(q.every(x=>x && x.opts[x.ans]===(x.rev ? x.la : x.nl)), "het goede antwoord staat altijd bij de keuzes");
  ok(q.every(x=>new Set(x.opts).size===x.opts.length), "geen dubbele keuzes");
  const t1 = q.filter((x,i)=>i%2===0), t5 = q.filter((x,i)=>i%2===1);
  ok(!t1.some(x=>x.rev) && t1.every(x=>x.opts.length===3), "trap 1: alleen Latijn → Nederlands, drie keuzes");
  ok(t5.some(x=>x.rev) && t5.every(x=>x.opts.length===4), "trap 5: ook Nederlands → Latijn, vier keuzes"); }

console.log("3. goud");
{ const g = R(`(function(){ const B = fakeB(21); B.lq = { tier:5 }; const a = castraLqGold(B); B.lqStreak = 2; const b = castraLqGold(B); B.lqStreak = 9; const c = castraLqGold(B); B.lq = { tier:1 }; B.lqStreak = 0; return [a,b,c,castraLqGold(B)]; })()`);
  ok(J(g)===J([25,35,40,13]), "10 + 3 per trap + reeksbonus tot 15 ("+J(g)+")"); }

console.log("\n" + checks + " controles, " + fails + " fouten");
process.exit(fails ? 1 : 0);
