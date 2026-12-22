/* Test van de sterren per missie (castra-tdstars.js).
   node tools/castra-tdstars-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;`);
console.log("1. sterren uit de levenspunten van het fort");
{ const r = R(`[1000, 900, 899, 500, 499, 10].map(h=>castraStarsFor({ over:"win", fortHp:h, fortMax:1000 })).concat([castraStarsFor({ over:"lose", fortHp:0, fortMax:1000 })])`);
  ok(J(r)===J([3,3,2,2,1,1,0]), "≥90% ★★★, ≥50% ★★, anders ★, verlies 0 ("+J(r)+")"); }
console.log("2. bewaren en beloning");
{ const r = R(`(function(){ CASTRA.res = { aes:0, lignum:0, frumentum:0, gloria:0 }; const m = CASTRA_P_MISSIONS[3];
    return [castraStarsAward(m, 2), castraStarsAward(m, 3), castraStarsAward(m, 1), castraStarsGet(m.id), castraStarsTotal()]; })()`);
  ok(r[0].fresh===2 && r[0].rw.gloria===4 && r[0].rw.aes===60, "eerste keer ★★: 2 nieuwe sterren, 60 aes (15 × trap 2 × 2) en 4 roem ("+J(r[0])+")");
  ok(r[1].fresh===1 && r[1].rw.gloria===2, "daarna ★★★: één nieuwe ster erbij ("+J(r[1])+")");
  ok(r[2].fresh===0 && !r[2].rw.gloria && r[3]===3, "slechter resultaat haalt niets weg en geeft niets ("+J(r[2])+")");
  ok(r[4]===3, "totaal sterren klopt");
  const fin = R(`(function(){ const m = CASTRA_P_MISSIONS[4]; CASTRA_B = { mission:m, sim:{ over:"win", fortHp:950, fortMax:1000, towers:[], stat:{}, baseHp:10 }, boons:[] }; try{ castraBFinish(); }catch(e){} return castraStarsGet(m.id); })()`);
  ok(fin===3, "na een gewonnen gevecht staan de sterren bewaard ("+fin+")"); }
console.log("\n" + checks + " controles, " + fails + " fouten");
process.exit(fails ? 1 : 0);
