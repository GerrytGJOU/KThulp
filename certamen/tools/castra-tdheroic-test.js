/* Test van de zwaardere versie per missie (castra-tdheroic.js: CASTRA_HEROIC, castraHeroicMission, castraHeroicOpen).
   node tools/castra-tdheroic-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true; function msn(id){ return CASTRA_P_MISSIONS.find(m=>m.id===id); }`);

console.log("1. de zwaardere kopie");
const BOSS = R(`Object.keys(CASTRA_P_BOSS.list)`);
{ const r = R(`(function(){ const out = []; CASTRA_P_MISSIONS.forEach(m=>{ const before = JSON.stringify(m), H = castraHeroicMission(m), f = castraHeroicFactor(m);
    const last = m.waves[m.waves.length-1], ex = H.waves[H.waves.length-1];
    out.push({ id:m.id, same:JSON.stringify(m)===before, heroic:H.heroic===true, sameId:H.id===m.id, waves:[m.waves.length, H.waves.length], f, hp:[m.hpMult, H.hpMult],
      more:ex.every((g,i)=>g.n>=last[i].n && g.lvl===last[i].lvl+CASTRA_HEROIC.extraLvl && g.line===last[i].line), rw:Object.keys(m.reward).every(k=>H.reward[k]===Math.round(m.reward[k]*CASTRA_HEROIC.reward)) }); }); return out; })()`);
  ok(r.every(x=>x.same), "de echte missies veranderen niet");
  ok(r.every(x=>x.heroic && x.sameId), "kopie met heroic:true en dezelfde id (sterren tellen mee)");
  ok(r.every(x=>x.waves[1]===x.waves[0]+1), "één extra golf");
  ok(r.every(x=>x.more), "extra golf = de laatste, meer vijanden, 2 levels hoger");
  ok(r.every(x=>x.f>=1 || BOSS.indexOf(x.id)>=0), "vijanden zijn minstens even sterk, behalve waar een baas de missie al zwaarder maakt ("+r.map(x=>x.id+" ×"+x.f).join(", ")+")");
  ok(r.every(x=>x.f>0.5 && x.f<=2.5), "factor tussen 0,5 en 2,5");
  ok(r.every(x=>x.rw), "beloning ×1,5");
}
console.log("2. pas na een gewonnen missie");
{ const r = R(`(function(){ const m = msn("m2"); CASTRA.proelium = { done:{} }; const a = castraHeroicOpen(m); CASTRA.proelium.done.m2 = true; const b = castraHeroicOpen(m);
    const c = castraHeroicOpen(castraHeroicMission(m)), d = castraHeroicOpen({ id:"weekly", weekly:true }); const btn = castraHeroicBtn(m), btn0 = castraHeroicBtn(msn("m3"));
    CASTRA.proelium.heroic = { m2:true }; return { a, b, c, d, btn:btn.indexOf("heroic:1")>=0, btn0, mark:castraHeroicMark(m), tot:castraHeroicTotal(), nested:/<button[^>]*>[^]*<button/.test(btn) }; })()`);
  ok(!r.a && r.b, "alleen open als de missie gewonnen is");
  ok(!r.c && !r.d, "niet voor een kopie of de wekelijkse uitdaging");
  ok(r.btn && r.btn0==="", "knop in de missielijst alleen bij een gewonnen missie");
  ok(!r.nested, "geen knop in een knop");
  ok(r.mark.indexOf("🏅")>=0 && r.tot===1, "lauwerkrans en totaal");
}
console.log("3. simulatie");
{ const play = `(function(){ const s = castraPSim(castraHeroicMission(msn("t1")), []); s.fortOn = false; s.baseHp = 1e6; let g = 0; while(!s.over && g++<60000){ if(!s.waveActive) castraPStartWave(s); castraPStep(s); } return [s.over, s.tick, s.wave, s.kills]; })()`;
  const a = R(play), b = R(play); ok(J(a)===J(b), "deterministisch: "+J(a));
  ok(a[2]===R(`msn("t1").waves.length`), "alle golven gespeeld, ook de extra");
  const g = R(`(function(){ const m = castraHeroicMission(msn("t2")), s = castraPSim(m, []); s.viaOn = true; return [castraPGateSched(m, s.gates.length, s.gates).length, m.waves.length]; })()`);
  ok(g[0]===g[1], "poortrooster loopt mee met de extra golf");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
