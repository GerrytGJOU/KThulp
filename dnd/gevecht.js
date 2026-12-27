/* Gevechtsscherm: wat er sinds de vorige keer veranderde (herhaling op de kaart) en je acties per beurt.
   Alleen logica; tonen gebeurt in battle-ui.js. Eén bestand voor browser (window.DNDGevecht) en Node (tests: node dnd/tools/test-gevecht.js). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDGevecht = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const low = s => String(s).toLowerCase();
  const num = v => v == null || v === "" || !isFinite(Number(v)) ? null : Number(v);

  /* momentopname: tokens uit de kaart (zonder nog niet verwerkte zetten) en list uit combatInfo (initiatiefvolgorde) */
  /* dezelfde kaart, ook als er een paar vakken veranderden (een deur ging open) */
  function sameMap(a, b) {
    if (a === b) return true;
    try { const p = JSON.parse(a), q = JSON.parse(b); if (p.length !== q.length) return false; let n = 0;
      for (let y = 0; y < p.length; y++) { if (p[y].length !== q[y].length) return false; for (let x = 0; x < p[y].length; x++) if (p[y][x] !== q[y][x]) n++; }
      return n <= 8; } catch (e) { return false; }
  }
  function snapshot(map, list) {
    const t = {}, order = (list || []).map(e => low(e.o.name));
    const rank = n => { const i = order.indexOf(low(n)); return i < 0 ? order.length : i; };
    map.tokens.slice().sort((a, b) => rank(a.name) - rank(b.name)).forEach(k => {
      const e = (list || []).find(x => low(x.o.name) === low(k.name));
      const foe = e ? !!e.foe : k.side === "foe";
      t[k.name] = { x: k.x, y: k.y, size: k.size || 1, side: k.side || (foe ? "foe" : "pc"), foe, hp: !foe && e && e.hp ? num(e.hp.cur) : null, pct: e ? num(e.pct) : null, out: !!k.out, gone: !!(e && e.gone), fled: !!k.fled };
    });
    /* wel in de initiatieflijst, niet (meer) op de kaart: daaruit volgt waarom iemand weg is */
    const off = {};
    (list || []).forEach(e => { const n = String(e.o.name); if (!t[n]) off[n] = { gone: !!e.gone, down: !!e.down }; });
    return { grid: JSON.stringify(map.grid), t, off };
  }

  /* Gebeurtenissen tussen twee momentopnamen, in initiatiefvolgorde. Van vijanden nooit getallen, alleen geraakt, hersteld of verslagen.
     skip: je eigen token (die zet heb je zelf gedaan). Een andere kaart is een nieuw gevecht: dan is er niets te herhalen. */
  function changes(old, cur, skip) {
    if (!old || !cur || !sameMap(old.grid, cur.grid)) return [];
    const out = [];
    Object.keys(cur.t).forEach(name => {
      const b = cur.t[name], a = old.t[name];
      if (!a) return out.push({ name, from: null, to: [b.x, b.y], text: "verschijnt", kind: "" });
      const moved = (a.x !== b.x || a.y !== b.y) && !(skip && low(skip) === low(name));
      let text = "", kind = "";
      const extra = {};
      if (b.out && !a.out) {
        text = b.gone ? "gevlucht" : b.foe ? "verslagen" : "uitgeschakeld"; kind = b.gone ? "" : "schade";
        if (b.fled) extra.leave = "gevlucht"; else if (!b.gone) extra.die = true;
        if (extra.leave || extra.die) extra.ghost = ghost(b);
      }
      else if (b.foe) {
        if (a.pct != null && b.pct != null && a.pct !== b.pct) { text = b.pct < a.pct ? "geraakt" : "hersteld"; kind = b.pct < a.pct ? "schade" : "goed"; }
      }
      if (!b.foe && a.hp != null && b.hp != null && a.hp !== b.hp) {
        const d = b.hp - a.hp;
        text = (d < 0 ? "−" + (-d) : "+" + d) + (text ? " · " + text : ""); kind = d < 0 ? "schade" : "goed";
      }
      if (moved || text) out.push(Object.assign({ name, from: moved ? [a.x, a.y] : null, to: [b.x, b.y], text, kind }, extra));
    });
    /* van de kaart verdwenen (wie al uitgeschakeld was, telt niet opnieuw) */
    Object.keys(old.t).forEach(name => {
      const a = old.t[name]; if (cur.t[name] || a.out) return;
      const why = (cur.off || {})[name] || {}, leave = why.gone ? "gevlucht" : why.down ? "verslagen" : "weg";
      const ev = { name, from: null, to: [a.x, a.y], text: leave, kind: leave === "verslagen" ? "schade" : "", ghost: ghost(a) };
      if (leave === "verslagen") ev.die = true; else ev.leave = leave;
      out.push(ev);
    });
    /* eerst lopen en raken, dan wie sneuvelt, als laatste wie vlucht of weggaat */
    const rank = e => e.leave ? 2 : e.die ? 1 : 0;
    return out.sort((x, y) => rank(x) - rank(y));
  }
  const ghost = k => ({ size: k.size || 1, side: k.side || (k.foe ? "foe" : "pc") });
  function describe(ev, sq) {
    const parts = [];
    if (ev.from) parts.push(sq(ev.from[0], ev.from[1]) + " → " + sq(ev.to[0], ev.to[1]));
    if (ev.text) parts.push(ev.text);
    return ev.name + ": " + parts.join(", ");
  }

  /* ---------- acties per beurt (alleen D&D) ----------
     state = {round, used:{action, bonus, reaction}}; begint jouw beurt in een nieuwe ronde, dan is alles weer vrij. */
  const ACTIONS = [["action", "Action"], ["bonus", "Bonus Action"], ["reaction", "Reaction"]];
  function economy(state, round, myTurn) {
    const s = state && typeof state === "object" ? { round: state.round, used: Object.assign({}, state.used) } : { round: null, used: {} };
    if (myTurn && s.round !== round) return { round, used: {} };
    return s;
  }
  function toggle(state, key) {
    const used = Object.assign({}, state.used); if (used[key]) delete used[key]; else used[key] = true;
    return { round: state.round, used };
  }

  return { sameMap, snapshot, changes, describe, ACTIONS, economy, toggle };
});
