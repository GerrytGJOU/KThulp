/* Test van het vijandkaartje (castra-hostes.js: CASTRA_HOSTIS_LORE, castraHostisInfo, castraHostisCard, castraBIntroHostis).
   node tools/castra-hostes-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;`);

console.log("1. elke vijand in de missies heeft een Latijnse zin");
{ const r = R(`(function(){ const ids = {}; CASTRA_P_MISSIONS.forEach(m=>m.waves.forEach(w=>w.forEach(g=>{ ids[g.line] = 1; }))); const all = Object.keys(ids);
    const noLore = all.filter(i=>!CASTRA_HOSTIS_LORE[i] && !CASTRA_CODEX_LORE[i]); const extra = Object.keys(CASTRA_HOSTIS_LORE).filter(i=>!CASTRA_FORMS[i]);
    const gl = {}; all.forEach(i=>{ const L = castraHostisLore(i); L.la.split(/\\s+/).forEach(p=>{ const k = castraNorm(p); if(k && !(CASTRA_GLOSS[k] || castraNameGloss(k) || castraFormGloss(k))) gl[k] = 1; }); });
    const empty = all.filter(i=>{ const L = castraHostisLore(i); return !L.la || !L.nl; });
    return { n:all.length, noLore, extra, gl:Object.keys(gl), empty, codex:all.every(i=>!!CASTRA_CODEX_LORE[i]) }; })()`);
  ok(r.n>=80, "ruim 80 vijandsoorten ("+r.n+")");
  ok(!r.noLore.length, "geen vijand zonder zin ("+r.noLore.join(",")+")");
  ok(!r.extra.length, "alle sleutels bestaan als vorm ("+r.extra.join(",")+")");
  ok(!r.empty.length, "Latijn en Nederlands ingevuld");
  ok(!r.gl.length, "elk Latijns woord is tikbaar ("+r.gl.join(" ")+")");
  ok(r.codex, "de zinnen staan ook in de codex");
}
console.log("2. tip per soort");
{ const r = R(`(function(){ const o = {}; ["rom_hastatus","rom_eques","rom_veles","rom_capsarius","myt_draco"].forEach(i=>{ o[i] = castraHostisInfo(i).tip; }); return o; })()`);
  ok(/boogschutters doen extra schade tegen voetsoldaten/.test(r.rom_hastatus), "voetvolk: boogschutters ("+r.rom_hastatus+")");
  ok(/voetsoldaten doen extra schade tegen ruiters/.test(r.rom_eques), "ruiters: voetvolk");
  ok(/ruiters doen extra schade tegen boogschutters/.test(r.rom_veles), "boogschutters: ruiters");
  ok(/hulptroepen/.test(r.rom_capsarius) && /mythische/.test(r.myt_draco), "hulptroepen en mythische wezens");
}
console.log("3. kaartje");
{ const h = R(`castraHostisCard({ k:"hostis", id:"gla_retiarius" }, false)`);
  ok(h.indexOf("Retiarius")>=0 && h.indexOf("rete")>=0 && h.indexOf("cl-i")>=0, "naam, Latijnse zin met vertaalknop");
  const r = R(`(function(){ CASTRA_B = { mission:{}, sim:{}, introQ:[] }; const a = castraBIntroHostis("rom_veles"), b = castraBIntroHostis("rom_veles"); const q = CASTRA_B.introQ.length;
    CASTRA.seenTD = { "h:rom_eques":1 }; CASTRA_B.introQ = []; const c = castraBIntroHostis("rom_eques"); CASTRA_B.legio = true; const d = castraBIntroHostis("rom_princeps"); CASTRA_B = null; return [a, b, q, c, d]; })()`);
  ok(r[0] && r[2]===1, "nieuwe vijand komt één keer in de rij");
  ok(!r[3] && !r[4], "niet als al gezien, niet in de Legio");
  ok(R(`String(typeof _castraBIntroShowSnd0==="function" ? _castraBIntroShowSnd0 : castraBIntroShow).indexOf("castraHostisCard")>=0 && String(castraBInfo).indexOf("hostis")>=0`), "uitlegvenster en ⓘ-overzicht tonen het kaartje");
}
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
