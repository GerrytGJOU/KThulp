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
  function snapshot(map, list) {
    const t = {}, order = (list || []).map(e => low(e.o.name));
    const rank = n => { const i = order.indexOf(low(n)); return i < 0 ? order.length : i; };
    map.tokens.slice().sort((a, b) => rank(a.name) - rank(b.name)).forEach(k => {
      const e = (list || []).find(x => low(x.o.name) === low(k.name));
      const foe = e ? !!e.foe : k.side === "foe";
      t[k.name] = { x: k.x, y: k.y, foe, hp: !foe && e && e.hp ? num(e.hp.cur) : null, pct: e ? num(e.pct) : null, out: !!k.out, gone: !!(e && e.gone) };
    });
    return { grid: JSON.stringify(map.grid), t };
  }

  /* Gebeurtenissen tussen twee momentopnamen, in initiatiefvolgorde. Van vijanden nooit getallen, alleen geraakt, hersteld of verslagen.
     skip: je eigen token (die zet heb je zelf gedaan). Een andere kaart is een nieuw gevecht: dan is er niets te herhalen. */
  function changes(old, cur, skip) {
    if (!old || !cur || old.grid !== cur.grid) return [];
    const out = [];
    Object.keys(cur.t).forEach(name => {
      const b = cur.t[name], a = old.t[name];
      if (!a) return out.push({ name, from: null, to: [b.x, b.y], text: "verschijnt", kind: "" });
      const moved = (a.x !== b.x || a.y !== b.y) && !(skip && low(skip) === low(name));
      let text = "", kind = "";
      if (b.out && !a.out) { text = b.gone ? "gevlucht" : b.foe ? "verslagen" : "uitgeschakeld"; kind = b.gone ? "" : "schade"; }
      else if (b.foe) {
        if (a.pct != null && b.pct != null && a.pct !== b.pct) { text = b.pct < a.pct ? "geraakt" : "hersteld"; kind = b.pct < a.pct ? "schade" : "goed"; }
      }
      if (!b.foe && a.hp != null && b.hp != null && a.hp !== b.hp) {
        const d = b.hp - a.hp;
        text = (d < 0 ? "−" + (-d) : "+" + d) + (text ? " · " + text : ""); kind = d < 0 ? "schade" : "goed";
      }
      if (moved || text) out.push({ name, from: moved ? [a.x, a.y] : null, to: [b.x, b.y], text, kind });
    });
    return out;
  }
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

  return { snapshot, changes, describe, ACTIONS, economy, toggle };
});
