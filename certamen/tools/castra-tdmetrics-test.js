/* Test van het docentenoverzicht per missie: de tellers (castra-metrics.js) en de tabel (games.js: tpCastraTDOverview).
   node tools/castra-tdmetrics-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm"), fs = require("fs"), path = require("path");
const SENT = [];
const fbDB = { ref:()=>({ update:u=>{ SENT.push(u); return { catch(){} }; } }) };
const w = load({ fbDB, BM_IDENT:{ klascode:"TEST1" }, firebase:{ database:{ ServerValue:{ increment:v=>v } } } }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
const sent = ()=>{ const o = {}; SENT.forEach(u=>Object.keys(u).forEach(k=>{ const kk = k.split("/").slice(3).join("/"); o[kk] = (o[kk]||0) + u[k]; })); SENT.length = 0; return o; };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  function fakeB(m, over, wave, extra){ const s = castraPSim(m, []); s.over = over; s.wave = wave; s.tick = 2400; s.fortOn = true; s.fortMax = 1000; s.fortHp = over==="win" ? 950 : 0;
    s.stat = Object.assign(s.stat, (extra && extra.stat) || {}); return Object.assign({ mission:m, sim:s, td:{ started:false, done:false, roles:[] }, cmdIds:{}, bossId:null }, extra && extra.B || {}); }
  function msn(id){ return CASTRA_P_MISSIONS.find(m=>m.id===id); }`);

console.log("1. tellers per poging");
{ run(`(function(){ const m = msn("t2"); let B = fakeB(m, "lose", 2); castraTDBegin(B); castraTDEnd(B); })()`);
  let o = sent();
  ok(o["m_t2/s"]===1 && o["m_t2/u"]===1 && o["m_t2/l"]===1 && o["m_t2/lw3"]===1, "eerste poging: speler, gestart, verloren in golf 3");
  run(`(function(){ const m = msn("t2"); const B = fakeB(m, "win", 3, { B:{ bossId:9, bossDown:true }, stat:{ earlyN:2, clauN:1, up:3 } }); castraTDBegin(B); castraTDEnd(B); })()`);
  o = sent();
  ok(!o["m_t2/u"] && o["m_t2/w"]===1, "tweede poging telt niet opnieuw als speler");
  ok(o["m_t2/pw"]===1 && o["m_t2/aw"]===2 && !o["m_t2/fw"], "eerste overwinning na 2 pogingen");
  ok(o["m_t2/st3"]===1 && o["m_t2/hp"]===95 && o["m_t2/hpn"]===1, "sterren en fort over (95%)");
  ok(o["m_t2/bs"]===1 && o["m_t2/bk"]===1 && o["m_t2/ec"]===2 && o["m_t2/gu"]===1 && o["m_t2/up"]===3, "baas, vroeg starten, sluisdeur, verbeteringen");
  run(`(function(){ const m = msn("t2"); const B = fakeB(m, "win", 3); castraTDBegin(B); castraTDEnd(B); })()`);
  o = sent(); ok(o["m_t2/w"]===1 && !o["m_t2/pw"], "later gewonnen: niet nog eens als eerste overwinning");
  run(`(function(){ const m = msn("m1"); const B = fakeB(m, "win", 2); castraTDBegin(B); castraTDEnd(B); })()`);
  o = sent(); ok(o["m_m1/fw"]===1 && o["m_m1/aw"]===1, "in één keer gewonnen");
  run(`(function(){ const m = msn("m2"); const B = fakeB(m, null, 1); castraTDBegin(B); castraTDAbort(B); })()`);
  o = sent(); ok(o["m_m2/a"]===1 && o["m_m2/xw2"]===1, "afgebroken in golf 2");
  run(`(function(){ const m = castraHeroicMission(msn("m1")); const B = fakeB(m, "win", 3); castraTDBegin(B); castraTDEnd(B); })()`);
  o = sent(); ok(o["m_m1_h/s"]===1 && o["m_m1_h/w"]===1 && !o["m_m1/s"], "zwaardere versie apart (m_m1_h)");
  const meta = R(`castraTDMeta()`); ok(meta.tries && meta.tries.m_t2===3 && meta.won.m_t2===1, "lokaal: pogingen en gewonnen per missie");
}
console.log("2. het overzicht voor de docent");
{ const src = fs.readFileSync(path.join(__dirname, "..", "games.js"), "utf8");
  const a = src.indexOf("function tpCastraTDOverview("), b = src.indexOf("function tpCastraTDCss(");
  ok(a>0 && b>a, "tpCastraTDOverview staat in games.js");
  run(src.slice(a, b));
  const D = { "m_m1":{ s:10, w:10, u:8, pw:8, fw:8, aw:8, st3:10, hp:960, hpn:10, t:24000 }, "m_m1_h":{ s:3, w:1, l:2, lw4:2 },
    "m_t2":{ s:20, w:6, l:10, a:4, u:7, pw:3, aw:12, fw:0, st1:4, st2:2, lw2:2, lw4:8, xw1:4, bs:6, bk:5, t:48000 } };
  const html = R(`tpCastraTDOverview(${J(D)}, id=>({ m1:"Defensio", t2:"Equus" })[id]||id, CASTRA_P_MISSIONS.map(m=>m.id))`);
  ok(html.indexOf("Defensio")>=0 && html.indexOf("🔥 zwaarder")>=0, "missie en zwaardere versie in de tabel");
  ok(/Equus<\/b> <span class="tdf hard"/.test(html), "lastige missie gemarkeerd");
  ok(/Defensio<\/b> <span class="tdf easy"/.test(html), "makkelijke missie gemarkeerd");
  ok(html.indexOf("Moeilijkst: <b>Equus</b> (38% gewonnen)")>=0, "samenvatting: moeilijkste missie");
  ok(html.indexOf("Meeste verlies: <b>Equus</b>, golf 4 (8×)")>=0, "samenvatting: golf met het meeste verlies");
  ok(html.indexOf("👑 5/6")>=0 && html.indexOf("<td>4</td>")>=0, "baas verslagen en pogingen tot winst (12/3 = 4)");
  ok((html.match(/class="tdw"/g)||[]).length===2, "balkjes per golf bij de missies met verlies");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
