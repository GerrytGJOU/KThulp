/* Gevechtskaart in het spel: tonen, bewegen en richten. Logica en tekenwerk staan in battlemap.js.
   Gebruikt de globale gegevens van index.html (getState, turn, pending, me, npcs, chars, rollTgt, ...). */
const BMUI = (function () {
  "use strict";
  let round = null, moves = [], dest = null, cur = null, dash = false, diseng = false, editing = false, note = "", tab = "map", zoom = 0, ctx = null, drag = false, down = null, lastGrid = "";
  /* gereedschap: meetlat, markering en spreukgebied */
  let tool = "", mA = null, mB = null, areaKind = 3, areaSend = false, whole = false, pinch = null, pinched = 0;
  const COLORS = ["#ffd86b", "#7fd0ff", "#b7f07a", "#ff9ad5"];
  const q = s => document.querySelector(s), low = s => String(s).toLowerCase();
  function reset() { moves = []; cur = null; dest = null; dash = false; diseng = false; editing = false; note = ""; mA = mB = null; areaSend = false; }
  /* gedeelde markeringen: pending/mark_<uid>, zonder "round" zodat ze nergens als actie tellen; de beurt van de DM wist ze */
  const marksNow = () => Object.entries(pending || {}).filter(([k, p]) => p && p.mark && turn && p.mround === turn.round).map(([k, p]) => p);
  const myMark = () => marksNow().find(p => me && p.name === me.name) || null;
  async function saveMark(patch) {
    const old = myMark() || {}, v = Object.assign({ mark: true, name: me.name, mround: turn.round }, old, patch);
    if (!v.pin) delete v.pin; if (!v.area) delete v.area;
    const val = v.pin || v.area ? v : null;
    if (val) pending["mark_" + me.uid] = val; else delete pending["mark_" + me.uid];
    draw();
    try { await db.ref(cp("pending/mark_" + me.uid)).set(val); } catch (e) { note = "Delen mislukt: " + e.message; draw(); }
  }
  const areaFrom = name => { if (!ctx) return null; const k = Object.values(chars || {}).find(c => c && c.player === name), n = name === me.name && ctx.c ? ctx.c.name : k && k.name; return ctx.m.tokens.find(t => n && low(t.name) === low(n)) || null; };
  const canSend = () => !!(turn && turn.status === "waiting" && (awaitingNames().includes(me.name) || editing || myPend()));
  function setTool(t) { tool = tool === t ? "" : t; mA = mB = null; dest = null; note = ""; document.querySelectorAll("[data-tool]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === tool)); draw(); }
  /* Disengage en Opportunity Attacks bestaan alleen in D&D en het verwante Wizarding World-systeem */
  const dnd = () => { const c = myChar(); return !c || !isGen(c) || DNDGenSheet.kindOf(RSof(c)) === "d20"; };
  const speeds = () => { const r = {}; allChars().forEach(c => { if (c.name) r[c.name] = Number(c.speed) || 30; }); return r; };
  function pic(name, side) {
    let n = npcs[slug(name)]; if (n && n.img) return n.img;
    const p = String(name).split(" "); if (p.length > 1 && /^(\d+|[A-Z])$/.test(p[p.length - 1])) n = npcs[slug(p.slice(0, -1).join(" "))];
    return n && n.img ? n.img : side !== "pc" ? BattleMap.foeArt(name) : "";
  }
  /* condities en concentratie van wie op de kaart staat: PC of companion uit de Stand, anders uit initiative */
  function personOf(n) {
    const S = getState(), f = o => { const k = Object.keys(o || {}).find(x => low(x) === low(n)); return k ? o[k] : null; };
    const p = f(S.pcs) || f(S.companions), e = ctx && ctx.entry(n), o = e && e.o;
    if (p) return Object.assign({}, p, { conditions: [...new Set([].concat(Tracker.conditions(p), o ? Tracker.conditions(o) : []))] });
    return o ? { conditions: o.conditions, concentration: o.concentration } : null;
  }
  const myPend = () => me && turn && pending[me.uid] && pending[me.uid].round === turn.round ? pending[me.uid] : null;

  /* alles wat nu op de kaart te zien is: de Stand, daaroverheen de al verstuurde zetten en die van jou in wording */
  function build() {
    const S = getState(); if (!window.BattleMap || !BattleMap.active(S)) return null;
    if (turn && turn.round !== round) { round = turn.round; reset(); }
    const m = BattleMap.model(S, speeds()), c = myChar();
    const find = n => m.tokens.find(t => low(t.name) === low(n));
    const mine = c && c.name ? find(c.name) : null, sent = myPend();
    const waiting = !!(turn && turn.status === "waiting"), myTurn = waiting && awaitingNames().includes(me.name);
    const canMove = !!(mine && !mine.out && waiting && ((myTurn && !sent) || editing));
    const place = (t, at) => { const p = BattleMap.parse(at); if (t && p) { t.x = p[0]; t.y = p[1]; } };
    Object.values(pending || {}).filter(p => turn && p.round === turn.round).forEach(p => { if (editing && p.name === me.name) return; BattleMap.parseMoves(p.text).forEach(mv => { place(find(mv.name), mv.to); if (find(mv.name)) delete m.from[find(mv.name).name]; }); });
    if (canMove && moves.length) { place(mine, moves[moves.length - 1].to); delete m.from[mine.name]; }
    const info = combatInfo(S), list = info ? info.list : [], entry = n => list.find(x => low(x.o.name) === low(n));
    const target = rollTgt ? find(rollTgt) : null;
    return { S, m, c, mine, canMove, sent, entry, info, target: target && !target.out ? target : null };
  }
  const used = () => moves.reduce((a, x) => a + x.ft, 0);
  const left = () => ctx.mine.speed * (dash ? 2 : 1) - used();
  const reachRoutes = () => BattleMap.routes(ctx.m, ctx.mine, Math.max(0, left()) + (dash ? 0 : ctx.mine.speed));

  /* welke aanvallen van het blad halen het doelwit? */
  function weaponLine() {
    const { c, m, mine, target } = ctx; if (!target) return "";
    const from = dest && ctx.canMove ? Object.assign({}, mine, { x: dest.x, y: dest.y }) : mine;
    if (!from) return "🎯 <b>" + esc(target.name) + "</b>";
    const ft = BattleMap.dist(from, target) * 5, cov = ft > 5 ? BattleMap.cover(m, from, target) : null;
    const close = m.tokens.some(o => !o.out && BattleMap.foes(o, from) && BattleMap.dist(from, o) <= 1);
    let sharpAny = false;
    const parts = isGen(c) ? [] : attacksOf(c).map(a => {
      const base = low(a.base || a.name), w = CC_W.filter(x => base.indexOf(low(x[0])) >= 0).sort((x, y) => y[0].length - x[0].length)[0];
      const props = w ? w[5] : String(a.notes || ""), rm = /(\d+)\s*\/\s*(\d+)/.exec(props), ranged = !!w && w[2] === "r", reach = /\bReach\b/.test(props) ? 10 : 5;
      const sharp = ranged && featAtk(c, a).sharp; if (sharp) sharpAny = true;
      const nm = esc(a.name || "Aanval"), ok = t => '<span class="bmok">✔ ' + nm + t + "</span>", warn = t => '<span class="bmwarn">' + nm + t + "</span>", no = '<span class="bmbad">✖ ' + nm + "</span>";
      if (!ranged && ft <= reach) return ok("");
      if (rm && (ranged || /thrown|werp/i.test(props))) {
        if (ft > Number(rm[2])) return no;
        if (ft > Number(rm[1])) return sharp ? ok(" (ver, geen nadeel)") : warn(": ver (nadeel)");
        if (close && !sharp) return warn(": vijand naast je (nadeel)");
        return ok(ranged ? "" : " (werpen)");
      }
      return no;
    });
    const tc = window.Tracker ? Tracker.marks(personOf(target.name)).map(x => x.label) : [];
    return "🎯 <b>" + esc(target.name) + "</b>" + (tc.length ? " (" + esc(tc.join(", ")) + ")" : "") + " op " + ft + " ft" + (parts.length ? ": " + parts.join(" · ") : "") + (cov ? ' · <span class="bmwarn">dekking (' + cov + ")" + (sharpAny ? ", telt niet voor je boog (half of ¾)" : "") + "</span>" : "");
  }

  function bar() {
    const b = q("#bmbar"); if (!b) return;
    const { mine, canMove, sent, m, c } = ctx; let h = "";
    if (tool) h = toolBar();
    else if (canMove) {
      h += "<span><b>" + esc(mine.name) + "</b> · nog <b>" + Math.max(0, left()) + " ft</b> van " + mine.speed * (dash ? 2 : 1) + '</span><label><input type="checkbox" id="bmdash"' + (dash ? " checked" : "") + '>Dash</label>' + (dnd() ? '<label><input type="checkbox" id="bmdis"' + (diseng ? " checked" : "") + ">Disengage</label>" : "") + "";
      if (dest) {
        const over = dest.c > left(), oa = diseng || !dnd() ? [] : BattleMap.opportunity(m, mine, BattleMap.pathOf(dest));
        h += "<span>" + BattleMap.sq(mine.x, mine.y) + " → <b>" + BattleMap.sq(dest.x, dest.y) + "</b>, " + dest.c + " ft</span>" +
          (over ? '<span class="bmwarn">⚠ Alleen met Dash (kost je actie)</span>' : "") + (oa.length ? '<span class="bmbad">⚠ Opportunity Attack van ' + esc(oa.join(" en ")) + "</span>" : "") +
          '<button type="button" class="b sm" id="bmok">' + (over ? "Dash en loop" : "Loop") + '</button><button type="button" class="b alt sm" id="bmno">Annuleer</button>';
      } else if (moves.length) h += '<span class="bmok">👣 ' + moves.map(x => x.from + "→" + x.to).join(", ") + ' (gaat mee met je actie)</span><button type="button" class="b alt sm" id="bmundo">↶ Beweging terug</button>';
      else h += '<span class="bmmute">Tik een vakje of sleep je token. Tik een vijand om te richten.</span>';
    } else h += '<span class="bmmute">' + (!c ? "Je hebt geen personage op deze kaart." : !mine ? esc(c.name) + " staat nog niet op de kaart." : mine.out ? esc(mine.name) + " is uitgeschakeld." : sent ? 'Je actie is verstuurd. Wil je anders lopen: kies "wijzig".' : "Je kunt bewegen als je aan de beurt bent. Tik een vijand om afstanden te zien.") + "</span>";
    if (ctx.target && !tool) h += '<span class="bmline">' + weaponLine() + "</span>";
    if (note) h += '<span class="bmline bmbad">' + esc(note) + "</span>";
    if (b.innerHTML !== h) b.innerHTML = h; else return;
    wireTool(b);
    const d = q("#bmdash"); if (d) d.onchange = e => { if (!e.target.checked && used() > mine.speed) note = "Je loopt al verder dan je snelheid; zet eerst je beweging terug."; else { dash = e.target.checked; note = ""; } dest = null; b.innerHTML = ""; draw(); };
    const ds = q("#bmdis"); if (ds) ds.onchange = e => { diseng = e.target.checked; draw(); };
    const ok = q("#bmok"); if (ok) ok.onclick = commit;
    const no = q("#bmno"); if (no) no.onclick = () => { dest = null; draw(); };
    const u = q("#bmundo"); if (u) u.onclick = () => { moves = []; dest = null; dash = false; note = ""; draw(); };
  }
  function toolBar() {
    const done = '<button type="button" class="b alt sm" data-toolx="1">Klaar</button>', mine = myMark();
    if (tool === "measure") return "<span>📏 " + (!mA ? "Tik het beginpunt." : !mB ? "Tik het eindpunt." : "<b>" + BattleMap.feet(mA, mB) + " ft</b> van " + BattleMap.sq(mA[0], mA[1]) + " naar " + BattleMap.sq(mB[0], mB[1]) + ". Tik opnieuw voor een nieuwe meting.") + "</span>" + done;
    if (tool === "pin") return '<span>📍 Tik een vakje: de ander ziet je markering tot de volgende beurt van de DM.</span>' + (mine && mine.pin ? '<button type="button" class="b alt sm" data-unpin="1">Wis markering</button>' : "") + done;
    const a = mine && mine.area, kind = BattleMap.AREAS[areaKind], needs = BattleMap.fromToken(kind[1]);
    let h = '<span>✨</span><select id="bmarea" aria-label="Vorm van het gebied">' + BattleMap.AREAS.map((x, i) => '<option value="' + i + '"' + (i === areaKind ? " selected" : "") + ">" + esc(dnd() ? x[0] : x[0].replace(/ \(.*\)$/, "")) + "</option>").join("") + "</select>" +
      '<span class="bmmute">' + (needs ? (ctx.mine ? "Tik de richting; het gebied begint bij jouw token." : "Je staat niet op de kaart; kies een cirkel of kubus.") : "Tik het middelpunt.") + "</span>";
    if (a) h += '<span class="bmline">' + esc(BattleMap.areaTag(ctx.m, a, ctx.mine)) + "</span>" + (canSend() ? '<label><input type="checkbox" id="bmsend"' + (areaSend ? " checked" : "") + ">Meesturen met je actie</label>" : "") + '<button type="button" class="b alt sm" data-unarea="1">Wis gebied</button>';
    return h + done;
  }
  function wireTool(b) {
    const x = b.querySelector("[data-toolx]"); if (x) x.onclick = () => setTool(tool);
    const u = b.querySelector("[data-unpin]"); if (u) u.onclick = () => saveMark({ pin: null });
    const ua = b.querySelector("[data-unarea]"); if (ua) ua.onclick = () => { areaSend = false; saveMark({ area: null }); };
    const s = q("#bmarea"); if (s) s.onchange = () => { areaKind = Number(s.value); const a = (myMark() || {}).area; s.blur(); if (a) saveMark({ area: { shape: BattleMap.AREAS[areaKind][1], ft: BattleMap.AREAS[areaKind][2], at: a.at } }); else draw(); };
    const c = q("#bmsend"); if (c) c.onchange = () => { areaSend = c.checked; };
  }
  function commit() {
    if (!ctx || !dest || !ctx.canMove) return;
    if (dest.c > left()) dash = true;
    const t = ctx.mine;
    moves.push({ name: t.name, from: BattleMap.sq(t.x, t.y), to: BattleMap.sq(dest.x, dest.y), ft: dest.c, dash, disengage: diseng, oa: diseng || !dnd() ? [] : BattleMap.opportunity(ctx.m, t, BattleMap.pathOf(dest)) });
    dest = null; draw();
  }
  function setTarget(name) {
    const e = ctx && ctx.entry(name); if (e) name = String(e.o.name);
    rollTgt = rollTgt === name ? "" : name;
    if (q("#rsel")) updateRoll();
    draw();
  }
  function pick(x, y) {
    if (!ctx) return; const { m, mine, canMove } = ctx; note = ""; cur = null;
    if (tool) {
      if (x < 0 || y < 0 || x >= m.W || y >= m.H) return;
      if (tool === "measure") { if (!mA || mB) { mA = [x, y]; mB = null; } else mB = [x, y]; return draw(); }
      if (!turn) return;
      if (tool === "pin") { const p = (myMark() || {}).pin; return saveMark({ pin: p && p[0] === x && p[1] === y ? null : [x, y] }); }
      const k = BattleMap.AREAS[areaKind]; if (BattleMap.fromToken(k[1]) && !mine) return draw();
      if (!(myMark() || {}).area) areaSend = canSend();
      return saveMark({ area: { shape: k[1], ft: k[2], at: [x, y] } });
    }
    const o = BattleMap.occ(m, x, y);
    if (o && o !== mine) { if (o.side === "foe") setTarget(o.name); else { note = "Daar staat " + o.name + "; je kunt er niet eindigen."; dest = null; draw(); } return; }
    if (!canMove || (x === mine.x && y === mine.y)) { dest = null; draw(); return; }
    if (BattleMap.wall(m, x, y)) { note = "Daar kun je niet staan: " + (BattleMap.BLOCK[BattleMap.terrain(m, x, y)] || "buiten de kaart") + "."; dest = null; draw(); return; }
    const n = reachRoutes()[x + "," + y];
    if (!n || !BattleMap.canStop(m, mine, x, y)) { dest = null; note = BattleMap.sq(x, y) + (n ? " is bezet." : " is te ver, ook met Dash, of niet bereikbaar."); } else dest = n;
    draw();
  }
  /* met de pijltjestoetsen een bestemming kiezen: Enter loopt erheen, Escape annuleert */
  function key(e) {
    if (!ctx || tool) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === "Escape") { e.preventDefault(); cur = null; dest = null; note = ""; return draw(); }
    if (e.key === "Enter") { if (dest) { e.preventDefault(); cur = null; commit(); } return; }
    if (!d) return;
    e.preventDefault(); const { m, mine, canMove } = ctx; if (!canMove) return;
    const from = cur || (dest ? [dest.x, dest.y] : [mine.x, mine.y]);
    cur = [Math.max(0, Math.min(m.W - 1, from[0] + d[0])), Math.max(0, Math.min(m.H - 1, from[1] + d[1]))];
    const [x, y] = cur, name = BattleMap.sq(x, y); dest = null; note = "";
    if (x !== mine.x || y !== mine.y) {
      const n = reachRoutes()[x + "," + y], o = BattleMap.occ(m, x, y);
      if (BattleMap.wall(m, x, y)) note = name + ": daar kun je niet staan.";
      else if (o && o !== mine) note = name + ": daar staat " + o.name + ".";
      else if (!n || !BattleMap.canStop(m, mine, x, y)) note = name + (n ? " is bezet." : " is te ver, ook met Dash, of niet bereikbaar.");
      else dest = n;
    }
    draw();
  }
  function draw() {
    ctx = build(); const svg = q("#bmsvg"); if (!ctx || !svg) return;
    const { m, mine, canMove, entry, info } = ctx;
    if (!canMove) dest = null; else if (dest) { dest = reachRoutes()[dest.x + "," + dest.y] || null; }
    let current = [];
    if (turn && turn.status === "waiting") awaitingNames().forEach(n => { const k = (partyOf() || {})[n], c = k && chars[k]; const ch = c || allChars().find(x => x.player === n); if (ch) current.push(...m.tokens.filter(t => low(t.name) === low(ch.name)).map(t => t.name)); });
    if (!current.length && info) current = info.list.filter(x => x.act).map(x => m.tokens.find(t => low(t.name) === low(x.o.name))).filter(Boolean).map(t => t.name);
    BattleMap.render(svg, m, { marks: n => window.Tracker ? Tracker.marks(personOf(n)) : [], pic, pct: n => { const e = entry(n); return e ? e.pct : null; }, current, mover: mine,
      measure: tool === "measure" && mA ? { a: mA, b: mB } : null,
      pins: marksNow().filter(p => p.pin).map(p => ({ x: p.pin[0], y: p.pin[1], label: p.name, color: COLORS[p.name === me.name ? 0 : 1] })),
      areas: marksNow().filter(p => p.area).map(p => ({ cells: BattleMap.areaCells(m, p.area, areaFrom(p.name)), color: COLORS[p.name === me.name ? 0 : 1] })),
      budget: canMove && !tool ? { routes: reachRoutes(), left: left() } : null, path: dest ? BattleMap.pathOf(dest) : null,
      target: ctx.target, aim: ctx.target && mine ? (dest ? Object.assign({}, mine, { x: dest.x, y: dest.y }) : mine) : null });
    q("#bmtitle").textContent = m.title;
    bar();
  }
  function fit(keep) {
    const box = q("#bmscroll"), svg = q("#bmsvg"); if (!box || !svg || !ctx || !box.clientWidth) return;
    const vw = ctx.m.W * BattleMap.S + 30, vh = ctx.m.H * BattleMap.S + 30, narrow = innerWidth < 1000;
    const all = Math.min((box.clientWidth - 16) / vw, (box.clientHeight - 52) / vh);
    const k = narrow && !whole ? Math.max(all, Math.min((box.clientHeight - 52) / vh, .8), .5) : all;
    const z = Math.max(.2, k) * Math.pow(1.3, zoom); svg.style.width = vw * z + "px"; svg.style.height = vh * z + "px"; if (!keep) focus();
  }
  /* knijpen: het punt tussen je vingers blijft op zijn plaats */
  function wirePinch(box) {
    /* waar de kaart binnen het schuifvenster begint (offsetLeft bestaat niet op svg) */
    const origin = svg => { const a = svg.getBoundingClientRect(), b = box.getBoundingClientRect(); return [a.left - b.left + box.scrollLeft, a.top - b.top + box.scrollTop]; };
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), centre = t => { const r = box.getBoundingClientRect(); return [(t[0].clientX + t[1].clientX) / 2 - r.left, (t[0].clientY + t[1].clientY) / 2 - r.top]; };
    box.addEventListener("touchstart", e => { if (e.touches.length !== 2) return; e.preventDefault(); const svg = q("#bmsvg"), c = centre(e.touches), w = parseFloat(svg.style.width) || svg.clientWidth; drag = false; down = null; dest = null; pinched = Date.now(); const o = origin(svg); pinch = { d: dist(e.touches) || 1, w, zoom, c, at: [(box.scrollLeft + c[0] - o[0]) / w, (box.scrollTop + c[1] - o[1]) / w] }; }, { passive: false });
    box.addEventListener("touchmove", e => { if (!pinch || e.touches.length !== 2) return; e.preventDefault(); const f = Math.max(Math.pow(1.3, -3 - pinch.zoom), Math.min(Math.pow(1.3, 6 - pinch.zoom), dist(e.touches) / pinch.d)); zoom = pinch.zoom + Math.log(f) / Math.log(1.3); fit(true); const svg = q("#bmsvg"), w = parseFloat(svg.style.width), c = centre(e.touches); const o = origin(svg); box.scrollLeft = pinch.at[0] * w + o[0] - c[0]; box.scrollTop = pinch.at[1] * w + o[1] - c[1]; pinched = Date.now(); }, { passive: false });
    const end = e => { if (e.touches.length < 2 && pinch) { pinch = null; pinched = Date.now(); } };
    box.addEventListener("touchend", end); box.addEventListener("touchcancel", end);
  }
  /* als de kaart groter is dan het venster: schuif naar je eigen token */
  function focus() {
    const box = q("#bmscroll"), svg = q("#bmsvg"), t = ctx && (ctx.mine || ctx.m.tokens[0]); if (!t || !svg.style.width) return;
    const z = parseFloat(svg.style.width) / (ctx.m.W * BattleMap.S + 30), S = BattleMap.S;
    box.scrollLeft = (t.x * S + 22 + S / 2) * z - box.clientWidth / 2; box.scrollTop = (t.y * S + 22 + S / 2) * z - box.clientHeight / 2;
  }
  function setTab(t) {
    tab = t; const w = q("#gamewrap"); if (w) w.dataset.bt = t;
    document.querySelectorAll("#bmtabs button").forEach(b => b.classList.toggle("alt", b.dataset.bt !== t));
    if (t === "map") fit(); else { const th = q("#thread"); if (th) { seenNarr = null; renderGame(); } }
  }
  function mount(col) {
    col.innerHTML = '<div id="bmtitle"></div><div id="bmzoom"><button type="button" data-tool="measure" aria-pressed="false" title="Afstand meten" aria-label="Afstand meten">📏</button><button type="button" data-tool="pin" aria-pressed="false" title="Kijk hier: markeer een vakje" aria-label="Vakje markeren">📍</button><button type="button" data-tool="area" aria-pressed="false" title="Spreukgebied" aria-label="Spreukgebied">✨</button><button type="button" data-z="-1" aria-label="Uitzoomen">−</button><button type="button" data-z="0">Passend</button><button type="button" data-z="1" aria-label="Inzoomen">+</button></div><div id="bmscroll"><svg id="bmsvg" role="application" tabindex="0" aria-label="Gevechtskaart. Pijltjestoetsen kiezen waar je heen loopt, Enter loopt erheen, Escape annuleert."></svg></div><div id="bmbar" role="status" aria-live="polite"></div>';
    col.querySelectorAll("[data-z]").forEach(b => b.onclick = () => { const d = Number(b.dataset.z); if (d) zoom = Math.max(-3, Math.min(6, zoom + d)); else { zoom = 0; whole = innerWidth < 1000; } fit(); });
    col.querySelectorAll("[data-tool]").forEach(b => { b.onclick = () => setTool(b.dataset.tool); b.setAttribute("aria-pressed", b.dataset.tool === tool); });
    wirePinch(q("#bmscroll"));
    q("#bmsvg").addEventListener("keydown", key);
    const svg = q("#bmsvg"), own = c => ctx && !tool && ctx.canMove && c[0] === ctx.mine.x && c[1] === ctx.mine.y;
    svg.addEventListener("touchstart", e => { if (e.touches.length === 1 && own(BattleMap.cellAt(svg, e.touches[0]))) e.preventDefault(); }, { passive: false });
    svg.addEventListener("pointerdown", e => { const c = BattleMap.cellAt(svg, e); down = [e.clientX, e.clientY]; drag = own(c); if (drag) { try { svg.setPointerCapture(e.pointerId); } catch (err) {} } });
    svg.addEventListener("pointermove", e => { if (!drag || !down) return; const [x, y] = BattleMap.cellAt(svg, e), n = reachRoutes()[x + "," + y];
      const nw = n && (x !== ctx.mine.x || y !== ctx.mine.y) && BattleMap.canStop(ctx.m, ctx.mine, x, y) ? n : null;
      if ((nw && nw.x + "," + nw.y) !== (dest && dest.x + "," + dest.y)) { dest = nw; draw(); } });
    svg.addEventListener("pointerup", e => { if (!down) return; const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]), was = drag; down = null; drag = false; if (pinch || Date.now() - pinched < 350) return; if (was || moved < 10) pick(...BattleMap.cellAt(svg, e)); });
    svg.addEventListener("pointercancel", () => { down = null; drag = false; });
    /* verandert alleen de hoogte van de balk, dan blijft de kaart staan waar je hem had geschoven */
    new ResizeObserver(() => { const s = q("#bmsvg"); if (!pinch) fit(!!(s && s.style.width)); }).observe(q("#bmscroll"));
  }
  /* aangeroepen door renderGame */
  function render() {
    const wrap = q("#gamewrap"), col = q("#battlecol"), tabs = q("#bmtabs"); if (!wrap || !col) return;
    ctx = build();
    wrap.classList.toggle("battle", !!ctx);
    if (!ctx) { col.innerHTML = ""; tabs.innerHTML = ""; lastGrid = ""; delete wrap.dataset.bt; return; }
    const fresh = !q("#bmsvg"); if (fresh) mount(col);
    if (!tabs.innerHTML) { tabs.innerHTML = '<button type="button" class="b sm" data-bt="map">🗺 Kaart</button><button type="button" class="b sm" data-bt="story">📜 Verhaal</button>'; tabs.querySelectorAll("button").forEach(b => b.onclick = () => setTab(b.dataset.bt)); }
    wrap.dataset.bt = tab; tabs.querySelectorAll("button").forEach(b => b.classList.toggle("alt", b.dataset.bt !== tab));
    draw();
    const g = JSON.stringify(ctx.m.grid); if (fresh || g !== lastGrid) { lastGrid = g; fit(); }
  }
  /* op een smal scherm eerst het verhaal van een nieuwe beurt lezen */
  function showStory() { tab = "story"; const w = q("#gamewrap"); if (w && w.classList.contains("battle")) { w.dataset.bt = tab; document.querySelectorAll("#bmtabs button").forEach(b => b.classList.toggle("alt", b.dataset.bt !== tab)); } }
  /* bij versturen: de zetten als tekst; null = de speler wil eerst zijn zet afmaken */
  function tags() {
    if (!ctx) return "";
    const a = (myMark() || {}).area, area = areaSend && a ? "  [gebied: " + BattleMap.areaTag(ctx.m, a, ctx.mine) + "]" : "";
    if (!ctx.canMove) return area;
    if (dest && !confirm("Je hebt een zet klaarstaan die nog niet met \"Loop\" is vastgelegd. Toch versturen zonder die zet?")) return null;
    return moves.map(x => "  [kaart: " + BattleMap.moveTag(x) + "]").join("") + area;
  }
  function sent() { reset(); }
  /* "wijzig": de al verstuurde zetten weer bewerkbaar maken */
  function edit(text) { reset(); if (!window.BattleMap) return; moves = BattleMap.parseMoves(text); dash = moves.some(x => x.dash); diseng = moves.some(x => x.disengage); editing = true; areaSend = /\[gebied:/i.test(String(text)); }
  const strip = t => String(t || "").replace(/\s*\[(kaart|gebied):[^\]]*\]/gi, "");
  return { render, draw, tags, sent, edit, strip, showStory, reset, setTab };
})();
