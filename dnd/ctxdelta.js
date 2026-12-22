/* Delta-context voor claude-dm.js (D&D-app, dnd/): na de eerste volledige `context` in een DM-gesprek levert `context --delta`
   alleen wat er veranderd is sinds de vorige lezing. De database verandert niet; de momentopname staat lokaal in dnd/_prive/dm-snap/.
   Veiligheid: volledige verversing bij een groot moment (OVERDRACHT), na `maxAge` rondes sinds de laatste volledige lezing,
   na een Terug (ronde lager dan de momentopname), bij een ander verhaal of formaat, en altijd met --canon.
   Eén bestand voor Node (claude-dm.js en de test). Geen geheimen in dit bestand. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDCtxDelta = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const VERSION = 1;
  /* altijd volledig: klein of per beurt nieuw */
  const ALWAYS = /^# (TURN|ACTIES DEZE RONDE|VOORGEGOOIDE DOBBELSTENEN|VASTE FEITEN|OVERDRACHT|BIJHOUDEN DOOR DE SPELERS|GEVECHTSKAART|TAFEL DER DRADEN)/;
  const STATE = /^# ACTUELE STAND/;
  const PARA = /^# (RECENTE GESCHIEDENIS)/; /* alinea's gescheiden door een lege regel */

  const key = s => String(s).split("\n")[0].replace(/\s*\(.*$/, "").slice(0, 60);
  const isObj = x => x && typeof x === "object" && !Array.isArray(x);

  /* lijst blokken → { sleutel: tekst } (dubbele sleutels krijgen een volgnummer) */
  function sections(blocks) {
    const m = {}; blocks.forEach(b => { let k = key(b), i = 1; while (m[k + (i > 1 ? "#" + i : "")] != null) i++; m[k + (i > 1 ? "#" + i : "")] = String(b); });
    return m;
  }

  /* gewijzigde paden tussen twee objecten: objecten gaan diep in, lijsten en waarden gelden als één blok */
  function diffState(a, b, path, out) {
    path = path || ""; out = out || [];
    if (isObj(a) && isObj(b)) {
      Object.keys(Object.assign({}, a, b)).forEach(k => diffState(a[k], b[k], path ? path + "." + k : k, out));
    } else if (JSON.stringify(a) !== JSON.stringify(b)) out.push(b === undefined ? path + ": verwijderd" : path + " = " + JSON.stringify(b));
    return out;
  }
  function stateDelta(prevText, curText) {
    try {
      const a = JSON.parse(prevText.slice(prevText.indexOf("\n") + 1)), b = JSON.parse(curText.slice(curText.indexOf("\n") + 1)), d = diffState(a, b);
      return d.length ? d.join("\n") : null;
    } catch (e) { return curText.slice(curText.indexOf("\n") + 1); }
  }

  /* regels (of alinea's) die nieuw of gewijzigd zijn, en hoeveel er verdwenen zijn */
  function lineDelta(prevText, curText, para) {
    const sep = para ? /\n\s*\n/ : /\n/, split = t => t.split("\n").slice(1).join("\n").split(sep).filter(x => x.trim());
    const before = split(prevText), after = split(curText), set = new Set(before), now = new Set(after);
    return { added: after.filter(x => !set.has(x)), removed: before.filter(x => !now.has(x)) };
  }

  /* prev/cur = sections(); geeft de tekst voor de delta-uitvoer */
  function delta(prev, cur) {
    const out = [], same = [];
    Object.keys(cur).forEach(k => {
      const text = cur[k];
      if (ALWAYS.test(text)) { out.push(text); return; }
      if (prev[k] === text) { same.push(k.replace(/^# /, "")); return; }
      if (prev[k] == null) { out.push(text.split("\n")[0] + " [nieuw sinds de vorige lezing]\n" + text.split("\n").slice(1).join("\n")); return; }
      if (STATE.test(text)) { const d = stateDelta(prev[k], text); if (d) out.push("# ACTUELE STAND (alleen wijzigingen sinds de vorige lezing; pad = nieuwe waarde)\n" + d); else same.push("ACTUELE STAND"); return; }
      const d = lineDelta(prev[k], text, PARA.test(text));
      if (!d.added.length && !d.removed.length) { same.push(k.replace(/^# /, "")); return; }
      out.push(text.split("\n")[0].replace(/\s*\(.*$/, "") + " (alleen wijzigingen sinds de vorige lezing: +" + d.added.length + " nieuw of gewijzigd, " + d.removed.length + " verdwenen of vervangen)\n" +
        d.added.join(PARA.test(text) ? "\n\n" : "\n") + (d.removed.length ? "\n[verdwenen of vervangen: " + d.removed.map(x => x.replace(/\s+/g, " ").slice(0, 70)).join(" | ") + "]" : ""));
    });
    Object.keys(prev).forEach(k => { if (cur[k] == null) out.push("# " + k.replace(/^# /, "") + " [niet meer aanwezig]"); });
    out.push("# ONGEWIJZIGD sinds de vorige lezing (staat al in dit gesprek)\n" + same.join(", "));
    return out.join("\n\n");
  }

  /* moet dit een volledige lezing zijn? geeft de reden of null */
  function mustBeFull(snap, ctx) {
    if (!snap || snap.v !== VERSION) return "geen bruikbare momentopname";
    if (snap.cid !== ctx.cid) return "andere momentopname dan dit verhaal";
    if (ctx.canon) return "--canon gevraagd";
    if (ctx.handoff) return "groot moment (OVERDRACHT): volledige context";
    if (ctx.round < snap.round) return "de ronde is lager dan bij de vorige lezing (Terug?)";
    if (ctx.round - snap.fullRound >= (ctx.maxAge || 8)) return "periodieke verversing (" + (ctx.round - snap.fullRound) + " rondes sinds de laatste volledige lezing)";
    return null;
  }

  return { VERSION, sections, delta, diffState, lineDelta, mustBeFull, key };
});
