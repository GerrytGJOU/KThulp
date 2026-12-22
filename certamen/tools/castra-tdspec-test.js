/* Test van de specialisaties bij verbeterniveau III (castra-proelium.js: CASTRA_P_SPEC, castraPUpgrade met spec).
   node tools/castra-tdspec-test.js   (vanuit certamen/; exitcode 1 bij fouten) */
const { load } = require("./castra-colo-node.js"), vm = require("vm");
const w = load({ H(){} }); if(w.errs.length){ console.error(w.errs); process.exit(1); }
const run = s => vm.runInContext(s, w.ctx), J = x => JSON.stringify(x), R = s => JSON.parse(J(run(s)));
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
run(`CASTRA = castraNewState(); CASTRA.dev = true;
  var F = { inf:castraFormByName("rom","Hastatus").id, rng:castraFormByName("rom","Veles").id, cav:castraFormByName("rom","Eques").id, sup:castraFormByName("rom","Faber").id, myth:castraFormByName("myt","Satyrus").id };
  function sol(type, lvl){ return { id:"s"+type+Math.random(), line:F[type], lvl:lvl||30, indoles:{}, ingenium:"fortis" }; }
  // missie m2 (kaart b): tegel (4,6) staat naast het pad
  function mk(list, opts){ opts = opts||{}; const s = castraPSim(CASTRA_P_MISSIONS[1], list.map(q=>({ s:sol(q[0], q[3]), x:q[1], y:q[2] }))); s.mods = { dmg:1, cd:1, rng:1, spd:1 };
    s.upOn = true; s.aurum = 9999; s.blockOn = !!opts.blk; if(opts.hp) s.mission = Object.assign({}, s.mission, { hpMult:opts.hp }); return s; }
  function up3(s, t, spec){ for(let i=0;i<3;i++){ castraPUpgrade(s, t.id, spec); castraPStep(s); } return t; }
  function play(s, n){ castraPStartWave(s); const ev = []; for(let i=0;i<(n||1500) && !s.over;i++){ castraPStep(s); s.events.forEach(e=>ev.push(e)); } return ev; }`);

console.log("1. keuze bij niveau III");
{ const r = R(`(function(){ const s = mk([["rng",4,6]]), t = s.towers[0];
    castraPUpgrade(s, t.id); castraPStep(s); castraPUpgrade(s, t.id); castraPStep(s);
    const none = castraPUpgrade(s, t.id), wrong = castraPUpgrade(s, t.id, "murus"), good = castraPUpgrade(s, t.id, "certus"); castraPStep(s);
    return { none, wrong, good, up:t.up, spec:t.spec }; })()`);
  ok(r.none===false && r.wrong===false, "zonder of met een verkeerde specialisatie geen niveau III");
  ok(r.good===true && r.up===3 && r.spec==="certus", "met een passende keuze: niveau III en de specialisatie ("+J(r)+")");
  const tab = R(`Object.keys(CASTRA_P_SPEC).map(k=>[k, CASTRA_P_SPEC[k].length, CASTRA_P_SPEC[k].every(x=>x.la && x.nl && x.ex && x.ic)])`);
  ok(tab.every(x=>x[1]===2 && x[2]), "twee volledig beschreven keuzes per soort ("+J(tab)+")");
  const ids = R(`[].concat(...Object.values(CASTRA_P_SPEC)).map(x=>x.id)`); ok(new Set(ids).size===ids.length, "alle namen uniek");
  const low = R(`(function(){ const s = mk([["rng",4,6]]), t = s.towers[0]; castraPUpgrade(s, t.id, "imber"); castraPStep(s); return [t.up, t.spec||null]; })()`);
  ok(J(low)===J([1,null]), "bij niveau I telt de keuze niet mee"); }

console.log("2. afstand: scherpschutter en pijlenregen");
{ const r = R(`(function(){ const a = mk([["rng",4,6]]), b = mk([["rng",4,6]]); up3(a, a.towers[0], "certus"); up3(b, b.towers[0], "imber"); return [a.towers[0].range, b.towers[0].range]; })()`);
  ok(r[0] > r[1], "scherpschutter heeft meer bereik ("+J(r)+")");
  const p = R(`(function(){ const s = mk([["rng",4,6]]), t = up3(s, s.towers[0], "certus"); const e = { hp:1000, maxHp:1000, red:50, prot:30, st:{} }; const d = castraPApply(s, t, e, 100);
    const o = mk([["rng",4,6]]), u = up3(o, o.towers[0], "imber"); const e2 = { hp:1000, maxHp:1000, red:50, prot:30, st:{} }; const d2 = castraPApply(o, u, e2, 100); return [d, d2]; })()`);
  ok(p[0]===100 && p[1]<100, "pantser en schilden helpen niet tegen de scherpschutter ("+J(p)+")");
  const sp = R(`(function(){ const s = mk([["rng",5,7],["inf",4,6]], { hp:20, blk:true }); up3(s, s.towers[0], "imber"); return play(s).filter(e=>e.k==="hit" && e.splash).length; })()`);
  ok(sp>0, "pijlenregen raakt ook vijanden ernaast ("+sp+")"); }

console.log("3. voetvolk: schildmuur en woesteling");
{ const r = R(`(function(){ const s = mk([["inf",4,6]], { blk:true, hp:20 }), t = up3(s, s.towers[0], "murus"); castraPStartWave(s); let m = 0; for(let i=0;i<1500;i++){ castraPStep(s); m = Math.max(m, s.enemies.filter(e=>e.blockedBy===t.id).length); }
    const o = mk([["inf",4,6]], { blk:true }); const u = up3(o, o.towers[0], "ferox"); castraPStartWave(o); for(let i=0;i<5;i++) castraPStep(o);
    return { m, cap:castraPBlockCap(t), st:t.staminaMax, st2:u.staminaMax }; })()`);
  ok(r.cap===3 && r.m>=3, "schildmuur houdt 3 vijanden tegen ("+J(r)+")");
  ok(r.st === 2*r.st2, "schildmuur: twee keer zoveel uithouding");
  const d = R(`(function(){ const s = mk([["inf",4,6]], { hp:20 }); const t = up3(s, s.towers[0], "ferox"); const ev = play(s); const byT = {}; ev.filter(e=>e.k==="hit").forEach(e=>{ byT[e.e] = 1; }); return Object.keys(byT).length; })()`);
  ok(d>=2, "woesteling raakt meer vijanden ("+d+")"); }

console.log("4. ruiterij: stormloop en snelle ruiters");
{ const r = R(`(function(){ const s = mk([["cav",4,6]], { hp:20 }); up3(s, s.towers[0], "impetus"); return play(s).filter(e=>e.k==="spec" && e.id==="impetus").length; })()`);
  ok(r>0, "stormloop: elke derde aanval extra hard ("+r+")");
  const c = R(`(function(){ const a = mk([["cav",4,6]]), b = mk([["cav",4,6]]); up3(a, a.towers[0], "turma"); up3(b, b.towers[0], "impetus"); return [a.towers[0].cooldown, b.towers[0].cooldown]; })()`);
  ok(c[0] < c[1], "snelle ruiters vallen sneller aan ("+J(c)+")");
  const sl = R(`(function(){ const s = mk([["cav",4,6]], { hp:20 }); up3(s, s.towers[0], "turma"); castraPStartWave(s); let n = 0; for(let i=0;i<1500;i++){ castraPStep(s); if(s.enemies.some(e=>e.slowUntil>s.tick && e.slowPct===30)) n++; } return n; })()`);
  ok(sl>0, "elke klap vertraagt de vijand"); }

console.log("5. ondersteuning: vaandeldrager en veldarts");
{ const r = R(`(function(){ const s = mk([["sup",3,7],["rng",4,6]]); up3(s, s.towers[0], "signifer"); castraPStep(s); return s.towers[1].aura; })()`);
  ok(r>=25, "vaandeldrager: buurman +25% schade ("+r+")");
  const h = R(`(function(){ const s = mk([["sup",3,7],["inf",4,6,2]], { blk:true }); up3(s, s.towers[0], "medicus"); const t = s.towers[1]; castraPStep(s); castraPStep(s); t.stamina = 1; const s0 = t.stamina; for(let i=0;i<40;i++) castraPStep(s); return [s0, t.stamina, t.staminaMax]; })()`);
  ok(h[1] > h[0], "veldarts: voetvolk krijgt uithouding terug ("+J(h)+")");
  const f = R(`(function(){ const s = mk([["sup",3,7],["rng",4,6]]); up3(s, s.towers[0], "medicus"); castraPStep(s); s.fortHp = Math.floor(s.fortMax/2); s.baseHp = Math.ceil(s.fortHp/CASTRA_P_FORT.perLife); s._bh = s.baseHp; const h0 = s.fortHp;
    castraPStartWave(s); for(let i=0;i<6000 && s.waveActive && !s.over;i++) castraPStep(s); return [h0, s.fortHp, s.stat.spFort||0]; })()`);
  ok(f[2]>0, "veldarts: het fort herstelt na een golf ("+J(f)+")"); }

console.log("6. mythisch: bliksem en schrik");
{ const r = R(`(function(){ const s = mk([["myth",4,6]], { hp:20 }); up3(s, s.towers[0], "fulmen"); return play(s).filter(e=>e.k==="hit" && e.chain).length; })()`);
  ok(r>0, "bliksem springt over ("+r+")");
  const t = R(`(function(){ const s = mk([["myth",4,6]], { hp:20 }); up3(s, s.towers[0], "terror"); castraPStartWave(s); let n = 0; for(let i=0;i<1500;i++){ castraPStep(s); if(s.enemies.some(e=>e.slowUntil>=s.tick && e.slowPct===25)) n++; } return n; })()`);
  ok(t>0, "schrik vertraagt vijanden binnen bereik ("+t+")"); }

console.log("7. vast verloop");
{ const a = R(`(function(){ const s = mk([["myth",4,6],["rng",5,7]], { hp:20 }); up3(s, s.towers[0], "fulmen"); up3(s, s.towers[1], "imber"); const ev = play(s); return [s.kills, s.tick, ev.length]; })()`);
  const b = R(`(function(){ const s = mk([["myth",4,6],["rng",5,7]], { hp:20 }); up3(s, s.towers[0], "fulmen"); up3(s, s.towers[1], "imber"); const ev = play(s); return [s.kills, s.tick, ev.length]; })()`);
  ok(J(a)===J(b), "zelfde keuzes = zelfde uitkomst ("+J(a)+")"); }

console.log(checks+" controles, "+fails+" fouten"); process.exit(fails?1:0);
