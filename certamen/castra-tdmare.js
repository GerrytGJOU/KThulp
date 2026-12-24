/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: ZEEMISSIES (Mare)
   ----------------------------------------------------------------------------
   Drie kaarten met water (s, t, u) en drie zeeslagen, elk na de tweede missie van een kustregio en niet nodig voor de rest
   van de campagne: Salamis (Persis, 480 v.C.), Actium (Aegyptus, 31 v.C.) en Mylae (Africa, 260 v.C.).
   Regels (simulatie, castra-proelium.js):
   - een baan in M.sea is een zeeroute: wie daar komt, vaart in een schip (e.ship);
   - voetvolk en ruiters op het land kunnen schepen niet raken en niet tegenhouden; boogschutters, hulptroepen, mythische
     soldaten, de held en het fort wel;
   - op het water kan alleen de vloot staan (tak Vloot uit de Navalia: Remex, Classiarius, Navarchus) en de zeewezens
     (Hippocampus, Nereis, Naias, Siren); zij heten "naval" en kunnen schepen raken; vloot-voetvolk op het water houdt
     schepen tegen (en geen vijanden op het land);
   - schepen gaan over vallen heen.
   Weergave: water met oevers, de zeeroute als stippellijn, schepen met een romp onder de vijand, de vloot met een boot.
   Laadt NA castra-tdobsidio.js.
   ============================================================================ */
const CASTRA_MARE = { naval:["myt_hippocampus","myt_nereis","myt_naias","myt_siren"] };
function castraPIsNaval(line){ const f = CASTRA_FORMS[line]; return !!(f && (f.tak==="Vloot" || CASTRA_MARE.naval.indexOf(line)>=0)); }

/* ---------- kaarten ---------- */
(function(){
  const C = CASTRA_P.cols, R = CASTRA_P.rows;
  const defs = {
    // Mylae: twee zeeroutes langs een eiland naar de haven rechts
    s: { lanes:[ [[0,2],[11,2],[11,5],[15,5]], [[0,7],[11,7],[11,5],[15,5]] ], sea:[0,1], seed:3311,
         land:(x,y)=>y===0 || y>=9 || (x>=5 && x<=9 && y>=4 && y<=6) || x===15 || (x===14 && !(y>=4 && y<=6)) },
    // Salamis: een zeestraat tussen twee kusten; een landweg over de noordkust
    t: { lanes:[ [[0,5],[3,5],[3,3],[8,3],[8,7],[12,7],[12,5],[15,5]], [[0,1],[15,1],[15,5]] ], sea:[0], seed:3312,
         land:(x,y)=>y<=2 || y>=8 || x===15 || (x===14 && !(y>=4 && y<=6)) },
    // Actium: de vloot over de golf, het leger over de kust
    u: { lanes:[ [[0,2],[8,2],[8,5],[15,5]], [[0,9],[12,9],[12,7],[15,7],[15,5]] ], sea:[0], seed:3313,
         land:(x,y)=>!((x<=10 && y<=6) || (y===5 && x>=11 && x<=14)) },
  };
  Object.keys(defs).forEach(id=>{
    const d = defs[id], water = {};
    for(let y=0;y<R;y++) for(let x=0;x<C;x++) if(!d.land(x,y)) water[x+","+y] = 1;
    const trees = castraPGenTrees(d.lanes, d.seed, 20).filter(t=>!water[t[0]+","+t[1]] && !water[t[0]+","+(t[1]-1)]).slice(0, 12);
    CASTRA_P_MAPS[id] = { path:d.lanes[0], lanes:d.lanes, trees, water, sea:d.sea.slice() };
  });
})();
function castraPWaterOf(mapId){ const M = CASTRA_P_MAPS[mapId]; return (M && M.water) || null; }

/* ---------- missies ----------
   hpMult gekozen met tools/castra-balance-td.js (referentieteam zonder vloot, alleen op het land; poorten, vliegers en
   blokkeren aan): Salamis 7,5 en Actium 7 (team op missielevel wint met 10 levens, ook 5 levels lager), Mylae 8,5 (alleen
   schepen: 7 levens, 5 levels lager 6). Spelers met veel voetvolk en ruiters hebben het op zee zwaarder: dat is de bedoeling. */
(function(){
  const F = (v,n)=>castraFormByName(v,n).id;
  const add = (after, m)=>{ const i = CASTRA_P_MISSIONS.findIndex(x=>x.id===after); CASTRA_P_MISSIONS.splice(i<0 ? CASTRA_P_MISSIONS.length : i+1, 0, m); };
  add("pe2", { id:"pe3", region:"persis", nm:"Salamis", nl:"De zeeslag bij Salamis", map:"t", seed:6303, hpMult:7.5, needs:"pe2", sea:true,
    waves:[ [ {line:F("per","Sparabara"),n:7,gap:14,lvl:48} ],
            [ {line:F("per","Sagittarius Scytha"),n:5,gap:14,lvl:48}, {line:F("per","Immortalis"),n:2,gap:14,lvl:48,role:"scutarius"}, {line:F("per","Immortalis"),n:3,gap:14,lvl:48} ],
            [ {line:F("per","Eques Persa"),n:6,gap:14,lvl:48}, {line:F("per","Magus"),n:2,gap:20,lvl:48,role:"medicus"}, {line:F("per","Magus"),n:1,gap:20,lvl:48} ],
            [ {line:F("per","Immortalis"),n:5,gap:12,lvl:48}, {line:F("per","Immortalis"),n:2,gap:12,lvl:48,role:"gravis"}, {line:F("per","Melophorus"),n:3,gap:18,lvl:48}, {line:F("per","Archimagus"),n:2,gap:20,lvl:48} ] ],
    reward:{ aes:800, frumentum:550, gloria:40 } });
  add("ae2", { id:"ae3", region:"aegyptus", nm:"Actium", nl:"De zeeslag bij Actium", map:"u", seed:5303, hpMult:7, needs:"ae2", sea:true,
    waves:[ [ {line:F("aeg","Machimus"),n:8,gap:12,lvl:50} ],
            [ {line:F("aeg","Sagittarius Nubius"),n:6,gap:14,lvl:50}, {line:F("aeg","Satelles"),n:2,gap:14,lvl:50,role:"scutarius"}, {line:F("aeg","Satelles"),n:2,gap:14,lvl:50} ],
            [ {line:F("aeg","Bellator curru Aegyptius"),n:5,gap:16,lvl:50}, {line:F("aeg","Sacerdos Isidis"),n:2,gap:20,lvl:50,role:"medicus"}, {line:F("aeg","Sacerdos Isidis"),n:1,gap:20,lvl:50} ],
            [ {line:F("aeg","Custos Pharaonis"),n:4,gap:16,lvl:50}, {line:F("aeg","Satelles"),n:4,gap:12,lvl:50}, {line:F("aeg","Satelles"),n:2,gap:12,lvl:50,role:"gravis"}, {line:F("aeg","Sagittarius Nubius"),n:4,gap:14,lvl:50} ] ],
    reward:{ aes:600, frumentum:420, gloria:32 } });
  add("af2", { id:"af3", region:"africa", nm:"Mylae", nl:"De zeeslag bij Mylae", map:"s", seed:7303, hpMult:8.5, needs:"af2", sea:true,
    waves:[ [ {line:F("car","Libyus"),n:8,gap:14,lvl:50} ],
            [ {line:F("car","Funditor Balearicus"),n:7,gap:14,lvl:50}, {line:F("car","Veteranus Libyus"),n:2,gap:14,lvl:50,role:"scutarius"}, {line:F("car","Veteranus Libyus"),n:1,gap:14,lvl:50} ],
            [ {line:F("car","Eques Numida"),n:6,gap:14,lvl:50}, {line:F("car","Veteranus Libyus"),n:3,gap:14,lvl:50}, {line:F("car","Veteranus Libyus"),n:2,gap:14,lvl:50,role:"medicus"} ],
            [ {line:F("car","Miles sacer"),n:6,gap:12,lvl:50}, {line:F("car","Veteranus Libyus"),n:4,gap:12,lvl:50}, {line:F("car","Veteranus Libyus"),n:2,gap:12,lvl:50,role:"gravis"}, {line:F("car","Funditor Balearicus"),n:4,gap:14,lvl:50} ] ],
    reward:{ aes:980, frumentum:680, gloria:48 } });
})();

/* ---------- simulatie: water, zeeroutes en de vloot ---------- */
const _castraPSimMare0 = castraPSim;
castraPSim = function(mission){
  const sim = _castraPSimMare0.apply(this, arguments), M = CASTRA_P_MAPS[mission.map];
  if(M && M.sea){ sim.water = M.water; sim.seaLanes = {}; M.sea.forEach(i=>{ sim.seaLanes[i] = true; }); sim.towers.forEach(t=>castraMareTower(sim, t)); }
  return sim;
};
function castraMareTower(sim, t){ t.naval = castraPIsNaval(t.line) || !!(t.spr && castraPIsNaval(t.spr)); t.onWater = !!(sim.water && sim.water[t.x+","+t.y]); return t; }
const _castraPMakeTowerMare0 = castraPMakeTower;
castraPMakeTower = function(sim, s, x, y){ const t = _castraPMakeTowerMare0.apply(this, arguments); if(sim && sim.water) castraMareTower(sim, t); return t; };

/* ---------- plaatsen: op het water alleen de vloot ---------- */
function castraMareCanStand(s0, x, y){
  const B = CASTRA_B, W = B && B.sim && B.sim.water; if(!W || !W[x+","+y]) return true;
  if(!s0 || s0.dux) return false;
  const line = s0.hero ? (typeof castraHeroFormId==="function" ? castraHeroFormId(s0.h) : "") : s0.line;
  return castraPIsNaval(line);
}
const _castraBMapTapMare0 = castraBMapTap;
castraBMapTap = function(e){
  const B = CASTRA_B;
  if(B && B.sim && B.sim.water && B.sel && !B.sim.over && !B.paused){
    const r = el("cbMap").getBoundingClientRect(), s = B.scale||1, x = Math.floor((e.clientX-r.left)/s/48), y = Math.floor((e.clientY-r.top)/s/48);
    const s0 = castraBHealthy().find(q=>q.id===B.sel);
    if(B.sim.water[x+","+y] && !(B.cells && B.cells[x+","+y]) && !castraMareCanStand(s0, x, y)){ toast("🌊", "Op het water kan alleen de vloot staan (Remex, Classiarius, Navarchus) of een zeewezen. Zet deze soldaat op het land."); return; }
  }
  return _castraBMapTapMare0.apply(this, arguments);
};

/* ---------- weergave ---------- */
const _castraDrawTdLayersMare0 = typeof castraDrawTdLayers==="function" ? castraDrawTdLayers : null;
if(_castraDrawTdLayersMare0) castraDrawTdLayers = function(built, cvBelow, cvAbove, B){
  const mp = B && B.mpDef; if(!mp || !mp.water) return _castraDrawTdLayersMare0.apply(this, arguments);
  // de gewone tekening, maar zonder weg over zee
  const land = (mp.lanes||[]).filter((L,i)=>mp.sea.indexOf(i)<0);
  _castraDrawTdLayersMare0.call(this, built, cvBelow, cvAbove, Object.assign({}, B, { mpDef:Object.assign({}, mp, { lanes:land, path:land[0] || mp.path }) }));
  const g = cvBelow.getContext("2d"), T = 48, W = mp.water, k = CASTRA_GROUND.water, im = CASTRA_TS_IMG[k.s];
  Object.keys(W).forEach(key=>{ const [x,y] = key.split(",").map(Number);
    if(im) g.drawImage(im, k.px, k.py, T, T, x*T, y*T, T, T); else { g.fillStyle = "#3f7fb0"; g.fillRect(x*T, y*T, T, T); } });
  // diepte: donkerder verder van de kust
  Object.keys(W).forEach(key=>{ const [x,y] = key.split(",").map(Number); let shore = 9;
    for(let dy=-3;dy<=3;dy++) for(let dx=-3;dx<=3;dx++){ if(!W[(x+dx)+","+(y+dy)] && x+dx>=0 && y+dy>=0 && x+dx<CASTRA_P.cols && y+dy<CASTRA_P.rows) shore = Math.min(shore, Math.max(Math.abs(dx),Math.abs(dy))); }
    if(shore>1){ g.fillStyle = "rgba(10,30,70,"+Math.min(0.28, 0.07*shore)+")"; g.fillRect(x*T, y*T, T, T); } });
  // oevers: zand en schuim langs de rand
  g.save(); g.lineCap = "round";
  Object.keys(W).forEach(key=>{ const [x,y] = key.split(",").map(Number);
    [[0,-1],[1,0],[0,1],[-1,0]].forEach(([dx,dy])=>{ const nx = x+dx, ny = y+dy; if(nx<0 || ny<0 || nx>=CASTRA_P.cols || ny>=CASTRA_P.rows || W[nx+","+ny]) return;
      const x0 = dx===1 ? (x+1)*T : x*T, y0 = dy===1 ? (y+1)*T : y*T, horiz = dy!==0;
      g.strokeStyle = "rgba(225,205,150,.95)"; g.lineWidth = 7; g.beginPath(); g.moveTo(x0, y0); g.lineTo(horiz ? x0+T : x0, horiz ? y0 : y0+T); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2; const o = 5*(dx||dy)*-1; g.beginPath(); g.moveTo(x0 + (horiz?0:o), y0 + (horiz?o:0)); g.lineTo((horiz ? x0+T : x0) + (horiz?0:o), (horiz ? y0 : y0+T) + (horiz?o:0)); g.stroke(); }); });
  g.restore();
  // de zeeroute als stippellijn
  g.save(); g.setLineDash([10, 9]); g.lineWidth = 4; g.strokeStyle = "rgba(235,245,255,.55)"; g.lineJoin = "round";
  mp.sea.forEach(i=>{ const L = mp.lanes[i]; g.beginPath(); L.forEach((p,j)=>{ const px = (j===0 && p[0]===0 ? 0 : p[0]+.5)*T, py = (p[1]+.5)*T; if(j) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke(); });
  g.restore();
};
function castraMareCss(){
  if(document.getElementById("castraMareCss")) return;
  const st = document.createElement("style"); st.id = "castraMareCss"; st.textContent = `
.cbShip .hull,.cbtw .hull{position:absolute;left:2px;right:2px;bottom:1px;height:15px;z-index:0;background:linear-gradient(#8a5a2c,#4a2a10);border-radius:2px 2px 20px 20px;border-top:3px solid #c08a4a;box-shadow:0 2px 3px rgba(0,0,0,.5)}
.cbShip .hull:before,.cbtw .hull:before{content:"";position:absolute;left:-4px;right:-4px;bottom:-4px;height:6px;border-radius:50%;background:rgba(255,255,255,.35)}
.cbShip .av{position:relative;z-index:1;animation:cbShipBob 1.6s ease-in-out infinite}
.cbtw.onWater .bd,.cbtw.onWater .cbs{animation:cbShipBob 1.8s ease-in-out infinite}
@keyframes cbShipBob{0%,100%{transform:translateY(-4px) rotate(-2deg)}50%{transform:translateY(-1px) rotate(2deg)}}`;
  document.head.appendChild(st);
}
const _castraBDrawUnitsMare0 = castraBDrawUnits;
castraBDrawUnits = function(){
  _castraBDrawUnitsMare0.apply(this, arguments);
  const B = CASTRA_B; if(!B || !B.sim || !B.sim.water || !B.units) return; castraMareCss();
  B.sim.enemies.forEach(e=>{ if(!e.ship) return; const u = B.units[e.id]; if(!u || !u.d || u.d._ship) return; u.d._ship = 1; u.d.classList.add("cbShip"); u.d.insertAdjacentHTML("afterbegin", `<div class="hull"></div>`); });
  B.sim.towers.forEach(t=>{ if(!t.onWater) return; const d = document.getElementById("cbT"+t.id); if(!d || d._ship) return; d._ship = 1; d.classList.add("cbtw","onWater"); d.insertAdjacentHTML("afterbegin", `<div class="hull"></div>`); });
};

/* ---------- uitleg ---------- */
CASTRA_P_VIAINFO.mare = { icon:"🌊", la:"Proelium navale", nl:"Een zeeslag",
  ex:{ la:"Hostes navibus veniunt. Pedites et equites naves non tangunt, sed classis potest.", nl:"De vijanden komen (ook) per schip, over de stippellijn op het water. Voetvolk en ruiters op het land kunnen schepen niet raken en niet tegenhouden; boogschutters, hulptroepen, mythische soldaten, je held en het fort wel. Op het water kan alleen de vloot uit de Navalia staan (Remex, Classiarius, Navarchus) of een zeewezen. Vlootsoldaten raken schepen, en op het water houden ze ze tegen.",
       tip:"Tip: zet boogschutters op het eiland of de kust vlak bij de zeeroute, en je vloot op het water ervoor." } };
const _castraViaIntroIdsMare0 = castraViaIntroIds;
castraViaIntroIds = function(B){ const out = _castraViaIntroIdsMare0.apply(this, arguments); const M = B && B.mission && CASTRA_P_MAPS[B.mission.map]; if(B && B.sim && B.sim.viaOn && M && M.sea) out.push("mare"); return out; };
Object.assign(CASTRA_GLOSS, { "navale":"op zee, zee-", "navibus":"met schepen", "naves":"schepen (4e naamval)", "classis":"vloot", "potest":"kan (het)", "tangunt":"raken", "mare":"zee" });
