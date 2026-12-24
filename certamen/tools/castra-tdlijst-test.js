/* Test van de docentenlijst in de goudvraag (castra-tdlijst.js: castraTlParse, castraTlRefresh, castraTlPool, castraLqMake).
   node tools/castra-tdlijst-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const DATA = {
  a1:{ name:"Week 3", lang:"la", updatedAt:200, shared:true, words:[ {la:"agricola",nl:"boer"},{la:"puella",nl:"meisje"},{la:"via, viae",nl:"weg"},{la:"silva",nl:"bos"},{la:"aqua",nl:"water"},{la:"terra",nl:"aarde, land"} ] },
  a0:{ name:"Week 2", lang:"la", updatedAt:100, shared:true, words:[ {la:"bellum",nl:"oorlog"},{la:"donum",nl:"geschenk"} ] },
  g1:{ name:"Grieks", lang:"el", updatedAt:300, shared:true, words:[ {la:"λόγος",nl:"woord"} ] } };
let CALLS = 0;
const FBNet = { getSharedWordlists:k=>{ CALLS++; return Promise.resolve(k==="TEST1" ? DATA : {}); } };
const w = load({ FBNet, BM_IDENT:{ klascode:"test1" } }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;`);

(async ()=>{
console.log("1. ophalen en bewaren");
{ const a = R(`castraTlPool()`); ok(a===null, "zonder bewaarde lijst geen docentenwoorden");
  run(`castraTlRefresh(true)`); await new Promise(r=>setTimeout(r, 20));
  const c = R(`castraTlCache()`);
  ok(c && c.klas==="TEST1" && c.lists.length===2, "twee Latijnse lijsten bewaard, de Griekse niet");
  ok(c.lists[0].name==="Week 3" && c.lists[0].words.find(x=>x.la==="via") && c.lists[0].words.find(x=>x.la==="terra").nl==="aarde", "nieuwste eerst, woorden opgeschoond");
  run(`castraTlRefresh(false)`); await new Promise(r=>setTimeout(r, 20)); ok(CALLS===1, "niet opnieuw ophalen binnen 10 minuten");
  const p = R(`castraTlPool()`); ok(p.length===6 && p.every(x=>x.src==="Week 3"), "woorden uit de nieuwste lijst ("+p.length+")");
  run(`BM_IDENT.klascode = "ANDERS"`); ok(R(`castraTlPool()`)===null, "een andere klas ziet de bewaarde lijst niet"); run(`BM_IDENT.klascode = "test1"`);
}
console.log("2. in de goudvraag");
{ const r = R(`(function(){ const B = { mission:CASTRA_P_MISSIONS[1], sim:{} }; let tl = 0, lab = 0, n = 200; const keep = Math.random;
    for(let i=0;i<n;i++){ const it = castraLqMake(B); if(it && it.src){ tl++; if(castraLqHTML(Object.assign(B, { lq:it })).indexOf("📜 Week 3")>=0) lab++; } }
    const it = (function(){ let x = null; for(let i=0;i<50 && !(x && x.src);i++) x = castraLqMake(B); return x; })();
    const words = ["agricola","puella","via","silva","aqua","terra"], optsOk = it.rev ? it.opts.every(o=>words.indexOf(o)>=0) : true;
    return { tl, lab, n, optsOk, cnt:B.lqTl && B.lqTl.n }; })()`);
  ok(r.tl > r.n*0.25 && r.tl < r.n*0.65, "ongeveer de helft uit de docentenlijst ("+r.tl+" van "+r.n+")");
  ok(r.lab===r.tl, "elke vraag uit de lijst heeft het label met de naam");
  ok(r.optsOk, "keuzes komen ook uit de lijst");
  ok(r.cnt>=r.tl, "telt mee voor het rapport");
}
console.log("3. korte lijst: alle lijsten samen");
{ run(`localStorage.setItem(CASTRA_TL.key, JSON.stringify({ klas:"TEST1", t:Date.now(), lists:castraTlParse({ x:{ name:"Kort", lang:"la", updatedAt:999, words:[{la:"rosa",nl:"roos"},{la:"lupus",nl:"wolf"}] }, a1:${J(DATA.a1)} }) }))`);
  const p = R(`castraTlPool()`); ok(p && p.length===8 && p.some(x=>x.src==="Kort") && p.some(x=>x.src==="Week 3"), "minder dan 5 woorden: alle lijsten samen ("+(p&&p.length)+")");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
})();
