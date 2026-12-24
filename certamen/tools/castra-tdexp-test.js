/* Test van het verkennersbericht in het Latijn (castra-tdexp.js: castraExpSentence, castraExpWrong, castraExpMake, castraExpPick).
   node tools/castra-tdexp-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const SENT = [];
const w = load({ fbDB:{ ref:()=>({ update:u=>{ SENT.push(u); return { catch(){} }; } }) }, BM_IDENT:{ klascode:"TEST1" }, firebase:{ database:{ ServerValue:{ increment:v=>v } } } }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;`);

console.log("1. de Latijnse zin");
{ const r = R(`[castraExpSentence([["inf",5],["cav",3]]), castraExpSentence([["inf",1]]), castraExpSentence([["myth",3],["sup",1]]), castraExpSentence([["sup",3],["myth",1]]), castraExpSentence([["rng",2],["inf",4],["cav",1]], true), castraExpSentence([["inf",24]])]`); const r2 = r.splice(3,1)[0];   // [["sup",3],["myth",1]] apart
  ok(r[0].la==="Proxima ala: quinque pedites et tres equites veniunt." && r[0].nl==="Volgende golf: vijf voetsoldaten en drie ruiters komen.", "vijf voetsoldaten en drie ruiters: "+r[0].la);
  ok(r[1].la==="Proxima ala: unus pedes venit." && /komt\.$/.test(r[1].nl), "één: enkelvoud en venit: "+r[1].la);
  ok(r[2].la==="Proxima ala: tria monstra et unus auxiliarius veniunt.", "monstra onzijdig, één hulptroep mannelijk: "+r[2].la);
  ok(r2.la==="Proxima ala: tria auxilia et unum monstrum veniunt.", "auxilia meervoud onzijdig, unum monstrum: "+r2.la);
  ok(r[3].la==="Proxima ala: duo sagittarii, quattuor pedites et unus eques et dux hostium veniunt.", "drie soorten en een baas: "+r[3].la);
  ok(r[4].la.indexOf("plus quam viginti pedites")>=0, "meer dan twintig: "+r[4].la);
}
console.log("2. foute keuzes");
{ const r = R(`(function(){ const out = []; for(let i=0;i<50;i++){ const l = [["inf", 2+i%5],["cav", 1+i%3]]; const wr = castraExpWrong(l); out.push({ n:wr.length, diff:wr.every(x=>castraExpDesc(x)!==castraExpDesc(l)), uniq:new Set(wr.map(castraExpDesc)).size===wr.length }); } const one = castraExpWrong([["inf",4]]); return { out, one:one.length }; })()`);
  ok(r.out.every(x=>x.n===2 && x.diff && x.uniq), "altijd twee foute keuzes, anders dan het goede antwoord en anders dan elkaar");
  ok(r.one===2, "ook bij één soort vijand");
}
console.log("3. alle missies");
{ const r = R(`(function(){ const miss = {}, bad = []; CASTRA_P_MISSIONS.forEach(m=>m.waves.forEach((wv,i)=>{ const S = castraExpSentence(castraExpCount(m, i), i===m.waves.length-1 && !!castraPBossOf(m));
      if(!/^Proxima ala: .+ veni(unt|t)\\.$/.test(S.la)) bad.push(m.id+":"+i); S.la.split(/\\s+/).forEach(p=>{ const k = castraNorm(p); if(k && !(CASTRA_GLOSS[k] || castraNameGloss(k) || castraFormGloss(k))) miss[k] = 1; }); }));
    return { bad, miss:Object.keys(miss) }; })()`);
  ok(!r.bad.length, "voor elke golf een zin ("+r.bad.join(",")+")");
  ok(!r.miss.length, "elk woord tikbaar ("+r.miss.join(" ")+")");
}
console.log("4. in de pauze");
{ const r = R(`(function(){ const m = CASTRA_P_MISSIONS[1], s = castraPSim(m, []); s.upOn = true; s.aurum = 20;
    CASTRA_B = { mission:m, sim:s }; const it = castraExpMake(CASTRA_B); const opts = it.opts.slice(), ans = it.ans, right = castraExpDesc(castraExpCount(m, 0));
    CASTRA_B.exp = it; const a0 = s.aurum; castraExpPick(ans); const a1 = s.aurum, st = CASTRA_B.expStat;
    CASTRA_B.exp = castraExpMake(CASTRA_B); castraExpPick((CASTRA_B.exp.ans+1)%3); const a2 = s.aurum; CASTRA_B.exp = castraExpMake(CASTRA_B); castraExpSkip(); const gone = CASTRA_B.exp;
    const html = (function(){ CASTRA_B.exp = castraExpMake(CASTRA_B); return castraExpHTML(CASTRA_B); })(); CASTRA_B = null;
    return { w:it.w, n:opts.length, rightIn:opts[ans]===right, gold:a1-a0, wrongGold:a2-a1, st:{ n:st.n, good:st.good }, gone, ib:/cl-i/.test(html), words:/castraTapWord/.test(html) }; })()`);
  ok(r.w===0 && r.n===3 && r.rightIn, "vóór de eerste golf: drie keuzes, het goede antwoord ertussen");
  ok(r.gold===R(`castraExpGold({ mission:CASTRA_P_MISSIONS[1] })`) && r.wrongGold===0, "goed = goud ("+r.gold+"), fout = niets");
  ok(r.st.n===2 && r.st.good===1, "telt mee voor het rapport");
  ok(r.gone===null, "overslaan");
  ok(r.words && !r.ib, "woorden tikbaar, geen knop voor de hele vertaling");
  const o = {}; SENT.forEach(u=>Object.keys(u).forEach(k=>{ const kk = k.split("/").slice(3).join("/"); o[kk] = (o[kk]||0)+u[k]; }));
  ok(o["exp/ok"]===1 && o["exp/bad"]===1 && o["exp/skip"]===1, "meetpunten voor de docent: "+J(o));
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
