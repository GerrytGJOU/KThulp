/* Test van de uitdagingen per missie (castra-tdchal.js: castraChalFor, castraChalState, castraChalAward).
   node tools/castra-tdchal-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true; CASTRA.res = { aes:0, lignum:0, gloria:0, frumentum:0 };
  function msn(id){ return CASTRA_P_MISSIONS.find(m=>m.id===id); }
  function fakeB(id, extra){ const m = msn(id), s = castraPSim(m, []); s.over = "win"; s.leaked = 0; return Object.assign({ mission:m, sim:s, boons:[], cmdUsed:0 }, extra||{}); }`);

console.log("1. drie uitdagingen per missie");
{ const r = R(`(function(){ const out = {}; CASTRA_P_MISSIONS.forEach(m=>{ out[m.id] = castraChalFor(m); }); return { out, again:J2(castraChalFor(msn("t2")))===J2(out.t2), weekly:castraChalFor({ weekly:true }), max:castraChalMax() }; function J2(x){ return JSON.stringify(x); } })()`);
  const ids = Object.keys(r.out);
  ok(ids.every(id=>r.out[id].length===3 && r.out[id][0]==="intacta" && new Set(r.out[id]).size===3), "elke missie: Castra intacta en twee andere, verschillend");
  ok(r.again, "vast per missie (steeds dezelfde)");
  ok(new Set(ids.map(id=>r.out[id].slice(1).join(","))).size > 6, "afwisseling tussen missies");
  ok(r.weekly.length===0 && r.max===ids.length*3, "niet voor de wekelijkse uitdaging; maximum = 3 per missie");
  const ban = R(`(function(){ const bad = []; CASTRA_P_MISSIONS.forEach(m=>{ const ed = castraEdictSimSetup(m); castraChalFor(m).forEach(id=>{ const C = CASTRA_CHAL.list[id]; if(C.type && ed.banTypes.indexOf(C.type)>=0) bad.push(m.id+":"+id); if(id==="sine_her" && ed.banHero) bad.push(m.id+":"+id); }); }); return bad; })()`);
  ok(!ban.length, "geen uitdaging die door een missieregel vanzelf lukt ("+ban.join(",")+")");
}
console.log("2. lukt of mislukt");
{ const r = R(`(function(){ const st = (id, f)=>{ const B = fakeB("t2"); if(f) f(B); return castraChalState(B, id); };
    const T = (ty)=>B=>{ B.sim.towers.push({ type:ty, sid:"x" }); };
    return { a:st("intacta"), b:st("intacta", B=>{ B.sim.leaked = 1; }), c:st("sine_eq"), d:st("sine_eq", T("cav")), e:st("pauci", B=>{ for(let i=0;i<5;i++) B.sim.towers.push({ type:"inf", sid:"s"+i }); }),
      f:st("sine_auro", B=>{ B.sim.stat.up = 1; }), g:st("sine_imp", B=>{ B.cmdUsed = 1; }), h:st("sine_don", B=>{ B.boons = ["vires"]; }), i:st("sine_her", B=>{ B.sim.hero = { id:1, sid:"hero_aeneas" }; }), i2:st("sine_her", B=>{ B.sim.hero = { id:1, sid:"dux" }; }),
      j:st("festina"), k:st("festina", B=>{ B.sim.stat.earlyN = 2; }) }; })()`);
  ok(r.a==="ok" && r.b==="broken", "Castra intacta: mislukt zodra een vijand het fort bereikt");
  ok(r.c==="ok" && r.d==="broken", "zonder ruiters: mislukt als er een ruiter stond");
  ok(r.e==="broken" && r.f==="broken" && r.g==="broken" && r.h==="broken" && r.i==="broken", "te veel soldaten, verbeterd, bevel, kaart, held: mislukt");
  ok(r.i2==="ok", "de Dux zelf als aanvoerder telt niet als held");
  ok(r.j==="todo" && r.k==="ok", "Festina: pas na twee keer vroeg starten");
  const tr = R(`(function(){ const B = fakeB("t2"); B.sim.towers.push({ type:"cav", sid:"c" }); castraChalTrack(B); B.sim.towers = []; return castraChalState(B, "sine_eq"); })()`);
  ok(tr==="broken", "een ruiter die weer werd teruggenomen telt toch (bijgehouden tijdens het gevecht)");
}
console.log("3. medailles");
{ const r = R(`(function(){ CASTRA.proelium = { done:{ t2:true } }; const ids = castraChalFor(msn("t2")); const B = fakeB("t2"); const g1 = castraChalAward(B), a1 = CASTRA.res.aes, g2 = castraChalAward(fakeB("t2"));
    const L = fakeB("t2"); L.sim.over = "lose"; const g3 = castraChalAward(L); const chips = castraChalChips(msn("t2")); return { ids, g1:g1.map(x=>x.id), a1, g2:g2.length, g3:g3.length, tot:castraChalTotal(), chips:(chips.match(/🎖️/g)||[]).length, done:castraChalDone("t2","intacta") }; })()`);
  ok(r.g1.indexOf("intacta")>=0 && r.a1>0, "na een overwinning: medailles en aes ("+r.g1.join(",")+")");
  ok(r.g2===0 && r.g3===0, "niet nog eens, en niet bij verlies");
  ok(r.done && r.tot===r.g1.length && r.chips===r.g1.length, "bewaard, geteld en in de missielijst");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
