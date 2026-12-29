/* Gevechtskaart in het spel: tonen, bewegen en richten. Logica en tekenwerk staan in battlemap.js.
   Gebruikt de globale gegevens van index.html (getState, turn, pending, me, npcs, chars, rollTgt, ...). */
const BMUI = (function () {
  "use strict";
  let round = null, moves = [], dest = null, cur = null, spot = null, dash = false, diseng = false, after = false, editing = false, note = "", tab = "map", zoom = 0, ctx = null, drag = false, down = null, lastGrid = "";
  /* gereedschap: meetlat, markering en spreukgebied */
  let showSight = false, tool = "", mA = null, mB = null, areaKind = 3, areaSend = false, whole = false, pinch = null, pinched = 0;
  const COLORS = ["#ffd86b", "#7fd0ff", "#b7f07a", "#ff9ad5"];
  const q = s => document.querySelector(s), low = s => String(s).toLowerCase();
  /* tokenkaartje, herhaling, melding, acties per beurt en grote kaart */
  let placeT = null, card = "", last = null, lastFor = "", lastOpen = false, bannered = "", playT = null, bannerT = null, big = false;
  const G = window.DNDGevecht;
  const stored = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privévenster */ } };
  const snapKey = () => "dnd_kaartstand_" + cid + "_" + (me && me.uid), actKey = () => "dnd_acties_" + cid + "_" + (me && me.uid);
  const isMyTurn = () => !!(turn && turn.status === "waiting" && me && awaitingNames().includes(me.name));
  function economy() { const s = G.economy(stored(actKey()), turn ? turn.round : null, isMyTurn()); store(actKey(), s); return s; }
  /* de kaart is echt in beeld (niet het verhaal, niet een ander tabblad, app niet op de achtergrond) */
  const visible = () => { const b = q("#bmscroll"); return !!(b && b.clientWidth && b.clientHeight && !document.hidden); };
  function schedule() { clearTimeout(playT); playT = setTimeout(seeChanges, 60); }
  /* wat veranderde sinds je de kaart voor het laatst zag: één keer afspelen, daarna onthouden; daarna eventueel de melding dat je aan de beurt bent */
  function seeChanges() {
    if (!ctx || !G || !cid || !me) return;
    if (lastFor !== snapKey()) { lastFor = snapKey(); const s = stored(lastFor); last = s && s.events || null; }
    const snap = G.snapshot(BattleMap.model(ctx.S, speeds()), ctx.info ? ctx.info.list : []), old = stored(lastFor);
    let wait = 0;
    if (!old || !old.snap || !G.sameMap(old.snap.grid, snap.grid)) { last = null; store(lastFor, { snap, events: null }); lastStrip(); }
    else {
      const ev = G.changes(old.snap, snap, ctx.mine && ctx.mine.name);
      if (ev.length) { if (!visible()) return; last = ev; store(lastFor, { snap, events: ev }); wait = BattleMap.replay(q("#bmsvg"), ctx.m, ev); lastStrip(); }
      else if (JSON.stringify(old.snap) !== JSON.stringify(snap)) store(lastFor, { snap, events: last });
    }
    announce(wait);
  }
  function announce(wait) {
    if (!visible() || !ctx.mine || ctx.mine.out || !isMyTurn() || myPend()) return;
    const key = cid + "|" + turn.round; if (bannered === key) return; bannered = key;
    clearTimeout(bannerT);
    bannerT = setTimeout(() => {
      const b = q("#bmbanner"); if (!b || !isMyTurn()) return;
      b.textContent = "⚔ Jij bent aan de beurt"; b.hidden = false; focus();
      bannerT = setTimeout(() => { b.hidden = true; }, 2800);
    }, Math.max(0, wait - 1500));
  }
  /* de strook "Laatste beurt": de worpen van de laatste vertelling en wat er op de kaart veranderde */
  function lastStrip() {
    const box = q("#bmlast"); if (!box || !ctx) return;
    const n = msgs.slice().reverse().find(x => x.type === "narration"), rolls = (n && n.rolls) || [], ev = last || [];
    box.hidden = !rolls.length && !ev.length; if (box.hidden) return;
    const h = '<summary>Laatste beurt' + (rolls.length ? " · " + rolls.length + (rolls.length === 1 ? " worp" : " worpen") : "") + (ev.length ? " · " + ev.length + (ev.length === 1 ? " verandering" : " veranderingen") : "") + "</summary>" +
      (rolls.length ? '<div class="rolls">' + rolls.map(rollChip).join("") + "</div>" : "") +
      ev.map(e => "<div>" + esc(G.describe(e, BattleMap.sq)) + "</div>").join("") +
      (ev.length ? '<button type="button" class="b alt sm" data-replay="1">▶ Herhaal op de kaart</button>' : "");
    if (box.dataset.h !== h) { box.dataset.h = h; box.innerHTML = h; box.open = lastOpen; }
  }
  /* kaartje van een aangetikt token: alleen wat de spelers ook elders zien */
  function drawCard() {
    const el = q("#bmcard"); if (!el) return;
    const t = card && ctx.m.tokens.find(x => low(x.name) === low(card));
    if (!t) { card = ""; el.hidden = true; el.dataset.h = ""; return; }
    const e = ctx.entry(t.name), mine = ctx.mine, side = t.side === "pc" ? "Speler" : t.side === "foe" ? "Vijand" : t.side === "ally" ? "Bondgenoot" : "Onbekend";
    const state = e ? [hpText(e), hpLabel(e)].filter(Boolean).join(" · ") : "", note = e && e.o.note ? String(e.o.note) : "";
    const marks = window.Tracker ? Tracker.marks(personOf(t.name)) : [];
    const explain = x => { const d = window.Tracker && Tracker.conditionOf(x.label); return '<div class="bmc"><i style="background:' + (x.art ? "url(" + BattleMap.art(x.art) + ") center/cover" : x.color) + '">' + (x.art ? "" : esc(x.t)) + "</i><span><b>" + esc(x.label) + "</b>" + (d ? ": " + esc(d[2]) : "") + "</span></div>"; };
    const h = '<button type="button" class="bmx" data-cardx="1" aria-label="Sluiten">✕</button><b>' + esc(t.name) + "</b> <small>" + side +
      (mine && mine !== t ? " · op " + BattleMap.dist(mine, t) * 5 + " ft" : "") + " · vak " + BattleMap.sq(t.x, t.y) + high(t.x, t.y) + "</small>" +
      (state ? "<div>" + esc(state) + "</div>" : "") + (e ? hpBar(e) : "") + (note ? "<div>" + esc(note) + "</div>" : "") + marks.map(explain).join("") +
      (t.side === "foe" && !t.out ? '<button type="button" class="b sm' + (rollTgt && low(rollTgt) === low(t.name) ? " alt" : "") + '" data-aim="' + esc(t.name) + '">' + (rollTgt && low(rollTgt) === low(t.name) ? "Niet meer richten" : "🎯 Richt op " + esc(t.name)) + "</button>" : "");
    el.hidden = false; if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
    clearTimeout(placeT); placeT = setTimeout(() => placeCard(t.name), 0);
  }
  function placeCard(name) {
    const el = q("#bmcard"), box = q("#bmscroll"), svg = q("#bmsvg"), g = svg && svg._tok && svg._tok[name]; if (!el || el.hidden || !box || !g) return;
    const b = box.getBoundingClientRect(), k = g.g.getBoundingClientRect(), low2 = k.top + k.height / 2 > b.top + b.height / 2;
    el.classList.toggle("onder", !low2); /* token boven: kaartje onder, en andersom */
    el.style.bottom = low2 ? "auto" : (el.parentNode.getBoundingClientRect().bottom - b.bottom + 6) + "px"; el.style.top = low2 ? "" : "auto";
  }
  function actionRow() {
    if (!ctx.mine || !dnd() || !G) return "";
    const s = economy();
    return '<span class="bmacts" role="group" aria-label="Wat je deze beurt al gebruikt hebt">' + G.ACTIONS.map(([k, label]) => {
      const forced = k === "action" && dash, on = forced || !!s.used[k];
      return '<button type="button" data-econ="' + k + '" aria-pressed="' + on + '"' + (forced ? " disabled" : "") + ' title="' + (on ? "Gebruikt" : "Nog vrij") + '">' + (on ? "✔ " : "") + label + "</button>";
    }).join("") + "</span>";
  }
  function setBig(v) {
    big = v; const w = q("#gamewrap"); if (w) w.classList.toggle("bm-big", big);
    const b = q("[data-big]"); if (b) { b.setAttribute("aria-pressed", big); b.title = big ? "Kleine kaart" : "Grote kaart"; }
    fit();
  }
  /* vanuit de initiatieflijst: naar de kaart, het kaartje openen en het token in het midden zetten */
  function locate(name) {
    if (!q("#bmsvg") || !ctx) return false;
    const t = ctx.m.tokens.find(x => low(x.name) === low(name)); if (!t) return false;
    setTab("map"); card = t.name; draw(); focus(t); return true;
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) schedule(); });
  function reset() { moves = []; cur = null; dest = null; spot = null; dash = false; diseng = false; after = false; editing = false; note = ""; mA = mB = null; areaSend = false; }
  /* hoogte van een vak als stukje tekst; leeg op een kaart zonder hoogtes */
  const high = (x, y) => { const h = BattleMap.heightText(ctx.m, x, y); return h ? " · hoogte " + h : ""; };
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
    let n = npcs[slug(name)]; if (heeftBeeld(n)) return beeld(n);
    const p = String(name).split(" "); if (p.length > 1 && /^(\d+|[A-Z])$/.test(p[p.length - 1])) n = npcs[slug(p.slice(0, -1).join(" "))];
    return heeftBeeld(n) ? beeld(n) : side !== "pc" ? BattleMap.foeArt(name) : "";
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
  const reachRoutes = () => BattleMap.routes(ctx.m, ctx.mine, Math.max(0, left()) + (dash ? 0 : ctx.mine.speed), after);

  /* welke aanvallen van het blad halen het doelwit? */
  function weaponLine() {
    const { c, m, mine, target } = ctx; if (!target) return "";
    const from = dest && ctx.canMove ? Object.assign({}, mine, { x: dest.x, y: dest.y }) : mine;
    if (!from) return "🎯 <b>" + esc(target.name) + "</b>";
    const ft = BattleMap.dist(from, target) * 5, cov = ft > 5 ? BattleMap.coverInfo(m, from, target) : null;
    const close = m.tokens.some(o => !o.out && BattleMap.foes(o, from) && BattleMap.dist(from, o) <= 1);
    let sharpAny = false, ai = 0; const out = [];
    const parts = isGen(c) ? [] : attacksOf(c).map(a => {
      const base = low(a.base || a.name), w = CC_W.filter(x => base.indexOf(low(x[0])) >= 0).sort((x, y) => y[0].length - x[0].length)[0];
      const props = w ? w[5] : String(a.notes || ""), rm = /(\d+)\s*\/\s*(\d+)/.exec(props), ranged = !!w && w[2] === "r", reach = /\bReach\b/.test(props) ? 10 : 5;
      const sharp = ranged && featAtk(c, a).sharp; if (sharp) sharpAny = true;
      const i = ai++, nm = esc(a.name || "Aanval"), tap = canSend();
      const chip = (cls, t) => tap ? '<button type="button" class="bmwp ' + cls + '" data-atk="' + i + '" aria-pressed="' + (rollKey === "atk:" + i) + '" title="Zet deze aanval klaar">' + t + "</button>" : '<span class="' + cls + '">' + t + "</span>";
      const ok = t => chip("bmok", "✔ " + nm + t), warn = t => chip("bmwarn", nm + t), no = ""; const far = () => { out.push(nm); return no; };
      if (!ranged && ft <= reach) return ok("");
      if (rm && (ranged || /thrown|werp/i.test(props))) {
        if (ft > Number(rm[2])) return far();
        if (ft > Number(rm[1])) return sharp ? ok(" (ver, geen nadeel)") : warn(": ver (nadeel)");
        if (close && !sharp) return warn(": vijand naast je (nadeel)");
        return ok(ranged ? "" : " (werpen)");
      }
      return far();
    }).filter(Boolean);
    const tc = window.Tracker ? Tracker.marks(personOf(target.name)).map(x => x.label) : [];
    return "🎯 <b>" + esc(target.name) + "</b>" + (tc.length ? " (" + esc(tc.join(", ")) + ")" : "") + " op " + ft + " ft" + (cov ? ' · <span class="bmwarn">' + cov.label + " (" + cov.what + ")" + (sharpAny && cov.level < 3 ? ", telt niet voor je boog" : "") + "</span>" : "") +
      (parts.length ? '<span class="bmwrow">' + parts.join("") + "</span>" : "") + (out.length ? '<span class="bmfar">Niet in bereik: ' + out.join(", ") + "</span>" : "");
  }

  function bar() {
    const b = q("#bmbar"); if (!b) return;
    const { mine, canMove, sent, m, c } = ctx; let h = "";
    if (tool) h = toolBar();
    else if (canMove) {
      h += "<span><b>" + esc(mine.name) + "</b> · nog <b>" + Math.max(0, left()) + " ft</b> van " + mine.speed * (dash ? 2 : 1) + '</span><label><input type="checkbox" id="bmdash"' + (dash ? " checked" : "") + '>Dash</label>' + (dnd() ? '<label><input type="checkbox" id="bmdis"' + (diseng ? " checked" : "") + ">Disengage</label>" : "") + '<label title="Je doet eerst je actie uit je tekst (bv. een deur forceren of een vijand uitschakelen) en loopt daarna. Je mag dan door een dichte deur plannen."><input type="checkbox" id="bmafter"' + (after ? " checked" : "") + ">Eerst actie, dan lopen</label>";
      if (dest) {
        const over = dest.c > left(), oa = diseng || !dnd() ? [] : BattleMap.opportunity(m, mine, BattleMap.pathOf(dest));
        h += "<span>" + BattleMap.sq(mine.x, mine.y) + " → <b>" + BattleMap.sq(dest.x, dest.y) + "</b>, " + dest.c + " ft" + high(dest.x, dest.y) + "</span>" +
          (over ? '<span class="bmwarn">⚠ Alleen met Dash (kost je actie)</span>' : "") + (oa.length ? '<span class="bmbad">⚠ Opportunity Attack van ' + esc(oa.join(" en ")) + "</span>" : "") +
          '<button type="button" class="b sm" id="bmok">' + (over ? "Dash en loop" : "Loop") + '</button><button type="button" class="b alt sm" id="bmno">Annuleer</button>';
      } else if (moves.length) h += '<span class="bmok">👣 ' + moves.map(x => x.from + "→" + x.to + (x.after ? " (na je actie)" : "")).join(", ") + ' (gaat mee met je actie)</span><button type="button" class="b alt sm" id="bmundo">↶ Beweging terug</button>';
      else if (!ctx.target) h += '<span class="bmmute">Tik een vakje of sleep je token. Tik een vijand om te richten.</span>';
    } else h += '<span class="bmmute">' + (!c ? "Je hebt geen personage op deze kaart." : !mine ? esc(c.name) + " staat nog niet op de kaart." : mine.out ? esc(mine.name) + " is uitgeschakeld." : sent ? 'Je actie is verstuurd. Wil je anders lopen: kies "wijzig".' : "Je kunt bewegen als je aan de beurt bent. Tik een vijand om afstanden te zien.") + "</span>";
    if (ctx.target && !tool) h += '<span class="bmline bmwps">' + weaponLine() + "</span>";
    if (!tool && !dest && spot && m.height) h += '<span class="bmline bmmute">Vak ' + BattleMap.sq(spot[0], spot[1]) + high(spot[0], spot[1]) + "</span>";
    if (!tool) h += actionRow();
    if (note) h += '<span class="bmline bmbad">' + esc(note) + "</span>";
    if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; } else return;
    wireTool(b);
    b.querySelectorAll("[data-atk]").forEach(x => x.onclick = () => { card = ""; pickAttack(Number(x.dataset.atk)); });
    b.querySelectorAll("[data-econ]").forEach(x => x.onclick = () => { store(actKey(), G.toggle(economy(), x.dataset.econ)); draw(); });
    const d = q("#bmdash"); if (d) d.onchange = e => { if (!e.target.checked && used() > mine.speed) note = "Je loopt al verder dan je snelheid; zet eerst je beweging terug."; else { dash = e.target.checked; note = ""; } dest = null; b.dataset.h = ""; draw(); };
    const ds = q("#bmdis"); if (ds) ds.onchange = e => { diseng = e.target.checked; draw(); };
    const af = q("#bmafter"); if (af) af.onchange = e => { after = e.target.checked; dest = null; note = ""; draw(); };
    const ok = q("#bmok"); if (ok) ok.onclick = commit;
    const no = q("#bmno"); if (no) no.onclick = () => { dest = null; draw(); };
    const u = q("#bmundo"); if (u) u.onclick = () => { moves = []; dest = null; dash = false; after = false; note = ""; draw(); };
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
    moves.push({ name: t.name, from: BattleMap.sq(t.x, t.y), to: BattleMap.sq(dest.x, dest.y), ft: dest.c, dash, disengage: diseng, after, oa: diseng || !dnd() ? [] : BattleMap.opportunity(ctx.m, t, BattleMap.pathOf(dest)) });
    dest = null; draw();
  }
  function setTarget(name) {
    const e = ctx && ctx.entry(name); if (e) name = String(e.o.name);
    rollTgt = rollTgt === name ? "" : name;
    if (q("#rsel")) updateRoll();
    draw();
  }
  function pick(x, y) {
    if (!ctx) return; const { m, mine, canMove } = ctx; note = ""; cur = null; spot = null;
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
    if (o) { /* een token: kaartje tonen; een vijand wordt meteen je doelwit (nog een keer tikken haalt dat weg) */
      dest = null;
      if (o.side === "foe") { setTarget(o.name); card = rollTgt ? o.name : ""; } else card = card === o.name ? "" : o.name;
      return draw();
    }
    card = ""; spot = x >= 0 && y >= 0 && x < m.W && y < m.H ? [x, y] : null;
    if (!canMove || (x === mine.x && y === mine.y)) { dest = null; draw(); return; }
    if (BattleMap.wall(m, x, y, after)) { note = BattleMap.door(m, x, y) ? "Daar is een dichte deur. Vink \"Eerst actie, dan lopen\" aan als je hem eerst openmaakt." : "Daar kun je niet staan: " + (BattleMap.BLOCK[BattleMap.terrain(m, x, y)] || "buiten de kaart") + "."; dest = null; draw(); return; }
    const n = reachRoutes()[x + "," + y];
    if (!n || !BattleMap.canStop(m, mine, x, y, after)) { dest = null; note = BattleMap.sq(x, y) + (n ? " is bezet." : " is te ver, ook met Dash, of niet bereikbaar." + (!after && m.doors.size ? " Staat er een dichte deur in de weg? Vink \"Eerst actie, dan lopen\" aan." : "")); } else dest = n;
    draw();
  }
  /* met de pijltjestoetsen een bestemming kiezen: Enter loopt erheen, Escape annuleert */
  function key(e) {
    if (!ctx || tool) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === "Escape") { e.preventDefault(); cur = null; dest = null; note = ""; card = ""; return draw(); }
    if (e.key === "Enter") { if (dest) { e.preventDefault(); cur = null; commit(); } return; }
    if (!d) return;
    e.preventDefault(); const { m, mine, canMove } = ctx; if (!canMove) return;
    const from = cur || (dest ? [dest.x, dest.y] : [mine.x, mine.y]);
    cur = [Math.max(0, Math.min(m.W - 1, from[0] + d[0])), Math.max(0, Math.min(m.H - 1, from[1] + d[1]))];
    const [x, y] = cur, name = BattleMap.sq(x, y); dest = null; note = ""; spot = cur;
    if (x !== mine.x || y !== mine.y) {
      const n = reachRoutes()[x + "," + y], o = BattleMap.occ(m, x, y);
      if (BattleMap.wall(m, x, y, after)) note = name + ": daar kun je niet staan.";
      else if (o && o !== mine) note = name + ": daar staat " + o.name + ".";
      else if (!n || !BattleMap.canStop(m, mine, x, y, after)) note = name + (n ? " is bezet." : " is te ver, ook met Dash, of niet bereikbaar." + (!after && m.doors.size ? " Staat er een dichte deur in de weg? Vink \"Eerst actie, dan lopen\" aan." : ""));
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
    BattleMap.render(svg, m, { sight: showSight, after, marks: n => window.Tracker ? Tracker.marks(personOf(n)) : [], pic, pct: n => { const e = entry(n); return e ? e.pct : null; }, current, mover: mine,
      measure: tool === "measure" && mA ? { a: mA, b: mB } : null,
      pins: marksNow().filter(p => p.pin).map(p => ({ x: p.pin[0], y: p.pin[1], label: p.name, color: COLORS[p.name === me.name ? 0 : 1] })),
      areas: marksNow().filter(p => p.area).map(p => ({ cells: BattleMap.areaCells(m, p.area, areaFrom(p.name)), color: COLORS[p.name === me.name ? 0 : 1] })),
      budget: canMove && !tool ? { routes: reachRoutes(), left: left() } : null, path: dest ? BattleMap.pathOf(dest) : null,
      target: ctx.target, aim: ctx.target && mine ? (dest ? Object.assign({}, mine, { x: dest.x, y: dest.y }) : mine) : null });
    q("#bmtitle").textContent = m.title;
    drawLegend(m);
    bar(); drawCard(); lastStrip(); schedule();
  }
  /* legenda: alleen de soorten die op deze kaart voorkomen; de knop toont ook de markering op de kaart */
  function drawLegend(m) {
    const el = q("#bmlegend"), b = q("[data-legend]"); if (!el) return;
    if (b) b.setAttribute("aria-pressed", showSight);
    const was = el.hidden; el.hidden = !showSight; if (!showSight) { if (!was) fit(true); return; }
    /* soorten die hetzelfde doen staan op een regel */
    const groups = new Map();
    BattleMap.legend(m).forEach(k => { const key = k.move + " " + k.sight, g = groups.get(key) || { k, names: [] }; const n = k.name.startsWith("gebouw") ? "gebouw" : k.name; if (!g.names.includes(n)) g.names.push(n); groups.set(key, g); });
    const rows = [...groups.values()].map(({ k, names }) => '<li><i class="bmsw s' + k.sight + '" style="background:' + k.color + '"></i><span><b>' + esc(names.join(", ")) + "</b>: lopen " + esc(k.moveText) + ", zicht " + esc(k.sightText) + "</span></li>").join("");
    const levels = [...new Set(BattleMap.heightAreas(m).map(a => a.level))].sort((a, b) => a - b);
    const hoog = levels.length ? '<li><i class="bmsw bmhoog"></i><span><b>Hoogte</b> (' + levels.map(BattleMap.feetText).join(", ") + "): lichter is hoger, de streepjes wijzen omlaag. Telt nog niet voor lopen, afstand, zicht of dekking.</span></li>" : "";
    const horse = window.Tracker && m.tokens.map(t => Tracker.marks(personOf(t.name)).find(x => x.art)).find(Boolean);
    const paard = horse ? '<li><i class="bmsw bmpaard" style="background-image:url(' + BattleMap.art(horse.art) + ')"></i><span><b>Paardje</b> rechtsboven op een token: die zit te paard (2x2 vakken, snelheid 60 ft).</span></li>' : "";
    const h = (rows || hoog || paard ? "<ul>" + rows + hoog + paard + "</ul>" : "") + (rows ? "<small>Kleur is lopen (rood niet, oranje moeilijk), de witte rand is zicht (dicht: geen zichtlijn, gestreept: dekking).</small>" : "<small>Op deze kaart kun je overal lopen en zien.</small>");
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
    if (was) fit(true);
  }
  function fit(keep) {
    const box = q("#bmscroll"), svg = q("#bmsvg"); if (!box || !svg || !ctx || !box.clientWidth) return;
    const vw = ctx.m.W * BattleMap.S + 30, vh = ctx.m.H * BattleMap.S + 30, narrow = innerWidth < 1000;
    const room = box.clientHeight - (parseFloat(getComputedStyle(box).paddingTop) || 0) - 8; /* de knoppenrij heeft eigen ruimte */
    const all = Math.min((box.clientWidth - 16) / vw, room / vh);
    const k = narrow && !whole ? Math.max(all, Math.min(room / vh, .8), .5) : all;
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
  function focus(who) {
    const box = q("#bmscroll"), svg = q("#bmsvg"), t = ctx && (who || ctx.mine || ctx.m.tokens[0]); if (!t || !box || !svg || !svg.style.width) return;
    const z = parseFloat(svg.style.width) / (ctx.m.W * BattleMap.S + 30), S = BattleMap.S;
    box.scrollLeft = (t.x * S + 22 + S / 2) * z - box.clientWidth / 2; box.scrollTop = (t.y * S + 22 + S / 2) * z - box.clientHeight / 2;
  }
  function setTab(t) {
    tab = t; const w = q("#gamewrap"); if (w) w.dataset.bt = t;
    document.querySelectorAll("#bmtabs button").forEach(b => b.classList.toggle("alt", b.dataset.bt !== t));
    if (t === "map") { fit(); schedule(); } else { if (big) setBig(false); const th = q("#thread"); if (th) { seenNarr = null; renderGame(); } }
  }
  function mount(col) {
    col.innerHTML = '<div id="bmtitle"></div><div id="bmzoom"><button type="button" data-tool="measure" aria-pressed="false" title="Afstand meten" aria-label="Afstand meten">📏</button><button type="button" data-tool="pin" aria-pressed="false" title="Kijk hier: markeer een vakje" aria-label="Vakje markeren">📍</button><button type="button" data-tool="area" aria-pressed="false" title="Spreukgebied" aria-label="Spreukgebied">✨</button><button type="button" data-legend="1" aria-pressed="false" title="Legenda: waar kun je lopen en wat zie je" aria-label="Legenda zicht en lopen">👁</button><button type="button" data-z="-1" aria-label="Uitzoomen">−</button><button type="button" data-z="0">Passend</button><button type="button" data-z="1" aria-label="Inzoomen">+</button><button type="button" data-big="1" aria-pressed="false" title="Grote kaart" aria-label="Grote kaart">⤢</button></div><div id="bmbanner" role="status" hidden></div><div id="bmcard" hidden></div><div id="bmscroll"><svg id="bmsvg" role="application" tabindex="0" aria-label="Gevechtskaart. Pijltjestoetsen kiezen waar je heen loopt, Enter loopt erheen, Escape annuleert."></svg></div><div id="bmlegend" hidden></div><details id="bmlast" hidden></details><div id="bmbar" role="status" aria-live="polite"></div>';
    col.querySelectorAll("[data-z]").forEach(b => b.onclick = () => { const d = Number(b.dataset.z); if (d) zoom = Math.max(-3, Math.min(6, zoom + d)); else { zoom = 0; whole = innerWidth < 1000; } fit(); });
    col.querySelectorAll("[data-tool]").forEach(b => { b.onclick = () => setTool(b.dataset.tool); b.setAttribute("aria-pressed", b.dataset.tool === tool); });
    wirePinch(q("#bmscroll"));
    q("[data-big]").onclick = () => setBig(!big);
    q("[data-legend]").onclick = () => { showSight = !showSight; draw(); };
    q("#bmlast").addEventListener("toggle", e => { lastOpen = e.target.open; });
    q("#bmlast").addEventListener("click", e => { if (e.target.closest("[data-replay]") && last && ctx) BattleMap.replay(q("#bmsvg"), ctx.m, last); });
    q("#bmcard").addEventListener("click", e => { if (e.target.closest("[data-cardx]")) { card = ""; return draw(); } const a = e.target.closest("[data-aim]"); if (a) { setTarget(a.dataset.aim); card = ""; draw(); } });
    q("#bmsvg").addEventListener("keydown", key);
    const svg = q("#bmsvg"), own = c => ctx && !tool && ctx.canMove && c[0] === ctx.mine.x && c[1] === ctx.mine.y;
    svg.addEventListener("touchstart", e => { if (e.touches.length === 1 && own(BattleMap.cellAt(svg, e.touches[0]))) e.preventDefault(); }, { passive: false });
    svg.addEventListener("pointerdown", e => { const c = BattleMap.cellAt(svg, e); down = [e.clientX, e.clientY]; drag = own(c); if (drag) { try { svg.setPointerCapture(e.pointerId); } catch (err) {} } });
    svg.addEventListener("pointermove", e => { if (!drag || !down) return; const [x, y] = BattleMap.cellAt(svg, e), n = reachRoutes()[x + "," + y];
      const nw = n && (x !== ctx.mine.x || y !== ctx.mine.y) && BattleMap.canStop(ctx.m, ctx.mine, x, y, after) ? n : null;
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
    if (!ctx) { col.innerHTML = ""; tabs.innerHTML = ""; lastGrid = ""; card = ""; big = false; wrap.classList.remove("bm-big", "compose-hoog"); const gr = q("#sheetgrip"); if (gr) { gr.textContent = "▴ Meer worpvelden"; gr.setAttribute("aria-expanded", false); } delete wrap.dataset.bt; return; }
    wrap.classList.toggle("bm-big", big);
    const fresh = !q("#bmsvg"); if (fresh) mount(col);
    if (!tabs.innerHTML) { tabs.innerHTML = '<button type="button" class="b sm" data-bt="map">🗺 Kaart</button><button type="button" class="b sm" data-bt="story">📜 Verhaal</button>'; tabs.querySelectorAll("button").forEach(b => b.onclick = () => setTab(b.dataset.bt)); }
    if (fresh) setTimeout(() => { const b = q("[data-big]"); if (b) b.setAttribute("aria-pressed", big); }, 0);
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
  function edit(text) { reset(); if (!window.BattleMap) return; moves = BattleMap.parseMoves(text); dash = moves.some(x => x.dash); diseng = moves.some(x => x.disengage); after = moves.some(x => x.after); editing = true; areaSend = /\[gebied:/i.test(String(text)); }
  const strip = t => String(t || "").replace(/\s*\[(kaart|gebied):[^\]]*\]/gi, "");
  return { render, draw, tags, sent, edit, strip, showStory, reset, setTab, locate, pic };
})();
