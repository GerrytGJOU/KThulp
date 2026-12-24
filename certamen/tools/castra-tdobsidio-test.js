/* Test van Obsidio, de belegering van de week (castra-tdobsidio.js: week, zaad, run, record, ranglijst).
   node tools/castra-tdobsidio-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const WRITES = [];
const fakeDb = { ref:p=>({ set:v=>{ WRITES.push([p, v]); return Promise.resolve(); }, once:()=>Promise.resolve({ val:()=>({ a1:{ n:"Bram", w:9, k:50, t:2 }, a2:{ n:"Anna", w:12, k:40, t:3 }, a3:{ n:"Cas", w:12, k:60, t:4 } }) }) }) };
const box = { innerHTML:"", scrollIntoView(){} }, ctl = { innerHTML:"" };
const w = load({ el:id=>id==="cbResult" ? box : id==="cbCtl" ? ctl : null, castraLegioDb:()=>fakeDb, BM_IDENT:{ klascode:"klas1", leerlingcode:"anna1", name:"Anna" } }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
Object.assign(w.ctx, { __db:fakeDb, box });
run(`CASTRA = castraNewState(); CASTRA.dev = false; castraColoDev = ()=>false; castraLegioDb = function(){ return __db; };`);

console.log("1. week en zaad");
{ const r = R(`[castraObsWeek(new Date(2026,11,24)), castraObsWeek(new Date(2027,0,1)), castraObsWeek(new Date(2026,11,28)), castraObsSeed("2026-W52","KLAS1")===castraObsSeed("2026-W52","KLAS1"), castraObsSeed("2026-W52","KLAS1")!==castraObsSeed("2026-W53","KLAS1"), castraObsSeed("2026-W52","KLAS1")!==castraObsSeed("2026-W52","KLAS2")]`);
  ok(r[0]==="2026-W52" && r[1]==="2026-W53" && r[2]==="2026-W53", "ISO-weeknummers ("+r.slice(0,3).join(", ")+")");
  ok(r[3] && r[4] && r[5], "zaad: vast per week en klas, anders voor een andere week of klas");
  const m = R(`(function(){ const a = castraObsMission("2026-W52","KLAS1"), b = castraObsMission("2026-W52","KLAS1"); return { id:a.id, ob:a.obsidio, endless:a.endless, same:JSON.stringify(a.waves.slice(0,10))===JSON.stringify(b.waves.slice(0,10)), n:a.waves.length }; })()`);
  ok(m.id==="obsidio" && m.ob && m.endless && m.same && m.n>=100, "dezelfde eindeloze golven voor de hele klas");
}
console.log("2. toegang");
{ const r = R(`(function(){ CASTRA.proelium = { done:{} }; const a = castraObsOpen(), c0 = castraObsCard(); CASTRA.proelium.done.m3 = true; const b = castraObsOpen(), c1 = castraObsCard(); return [a, b, c0, c1.indexOf("Obsidio")>=0, castraColoCard().indexOf("Obsidio")>=0]; })()`);
  ok(!r[0] && r[1], "open na Latium (m3 gewonnen)");
  ok(r[2]==="" && r[3] && r[4], "kaart in de missielijst (via het Colosseum-blok)");
}
console.log("3. een run en het weekrecord");
{ const r = R(`(function(){ const week = castraObsWeek(), m = castraObsMission(week, "KLAS1"), s = castraPSim(m, []); s.wave = 11; s.kills = 77; s.over = "lose";
    CASTRA_B = { mission:m, sim:s, obsidio:{ week, klas:"KLAS1" }, timer:0 }; const g0 = CASTRA.res.gloria||0; castraObsFinish(); const a = { best:CASTRA.obsidio.best, gloria:(CASTRA.res.gloria||0)-g0, html:box.innerHTML };
    s.wave = 5; s.kills = 10; castraObsFinish(); const b = { best:CASTRA.obsidio.best, html:box.innerHTML }; CASTRA_B = null; return { a, b, week }; })()`);
  ok(r.a.best.w===12 && r.a.best.k===77 && r.a.gloria===6, "nieuw weekrecord: golf 12, +6 roem");
  ok(/Nieuw weekrecord/.test(r.a.html) && /ranglijst van je klas/.test(r.a.html), "uitslag met record en ranglijst");
  ok(r.b.best.w===12 && /Je record deze week: golf 12/.test(r.b.html), "een slechtere run verandert het record niet");
  ok(WRITES.length===1 && WRITES[0][0]==="castraObsidio/KLAS1/"+r.week+"/anna1" && WRITES[0][1].w===12 && WRITES[0][1].n==="Anna", "alleen het record gaat naar de ranglijst: "+J(WRITES.map(x=>x[0])));
}
console.log("4. ranglijst");
{ const r = R(`castraObsRank({ a1:{ n:"Bram", w:9, k:50, t:2 }, a2:{ n:"Anna", w:12, k:40, t:3 }, a3:{ n:"Cas", w:12, k:60, t:4 }, x:{ n:"?", k:1 } }).map(x=>x.n)`);
  ok(J(r)===J(["Cas","Anna","Bram"]), "volgorde: golf, dan verslagen; onvolledige regels weg: "+J(r));
  const t = R(`castraObsTable(castraObsRank({ a1:{ n:"Bram", w:9, k:50, t:2 }, a2:{ n:"Anna", w:12, k:40, t:3 } }), "a2")`);
  ok(/🥇/.test(t) && /font-weight:bold/.test(t), "medailles voor de top en jouw regel gemarkeerd");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
