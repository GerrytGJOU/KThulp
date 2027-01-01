/* Terugdraaien van de laatste DM-beurt zonder latere wijzigingen ongemerkt te wissen.
   prev = Stand van voor de beurt, next = Stand zoals de beurt hem wegschreef, cur = Stand nu.
   Een veld dat de beurt niet aanraakte en daarna is gewijzigd (correctie, eigen status) blijft staan; heeft de beurt het veld zelf
   ook gewijzigd, dan gaat het terug naar prev. Beide worden genoemd (alleen de plek, nooit de inhoud). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.Undo = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  /* vergelijken zonder op sleutelvolgorde te letten */
  const canon = v => Array.isArray(v) ? v.map(canon) : isObj(v) ? Object.keys(v).sort().reduce((o, k) => (o[k] = canon(v[k]), o), {}) : v;
  const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
  const TOP = { pcs: "", npcs: "persoon", companions: "metgezel", quests: "opdrachten", inGame: "scène", factions: "partijen", initiative: "gevechtsvolgorde", battle: "gevechtskaart", missie: "missiekaart" };
  /* leesbare plek: "Aria › resources › Second Wind"; stukken zonder sleutel, want die kan iets verklappen */
  function label(path) {
    if (path[0] === "documents") return "een stuk";
    const p = path.slice(0, path[0] === "pcs" || path[0] === "quests" ? 4 : 3);
    if (p[0] === "pcs") p.shift(); else if (TOP[p[0]]) p[0] = TOP[p[0]];
    return p.join(" › ") || "de Stand";
  }
  function merge(prev, next, cur) {
    const kept = [], lost = [];
    const note = (list, path) => { if (path.indexOf("selfLog") >= 0) return; const l = label(path); if (list.indexOf(l) < 0) list.push(l); };
    function walk(p, n, c, path) {
      if (same(c, n) || same(c, p)) return p; /* niets later gewijzigd, of al terug zoals het was */
      if (isObj(p) && isObj(n) && isObj(c)) { /* zo diep mogelijk, zodat de genoemde plek precies is */
        const out = {};
        Object.keys(Object.assign({}, p, c, n)).forEach(k => { const v = walk(p[k], n[k], c[k], path.concat(k)); if (v !== undefined) out[k] = v; });
        return out;
      }
      if (same(p, n)) { note(kept, path); return c; }
      note(lost, path); return p;
    }
    return { state: walk(prev || {}, next || {}, cur || {}, []) || {}, kept: kept, lost: lost };
  }
  /* tekst onder de bevestigingsvraag */
  function describe(r) {
    const list = l => l.slice(0, 8).map(x => "• " + x).join("\n") + (l.length > 8 ? "\n• en nog " + (l.length - 8) : "");
    const out = ["Teruggezet: de vertelling, de Stand, het logboek, de wereldstatus, de kaart en wat de beurt nieuw aanmaakte. Tellers op het karakterblad blijven zoals ze nu zijn."];
    if (r.kept.length) out.push("Na deze beurt gewijzigd, BLIJFT staan:\n" + list(r.kept));
    if (r.lost.length) out.push("Na deze beurt gewijzigd, VERDWIJNT (de beurt had dit zelf ook veranderd):\n" + list(r.lost));
    return out.join("\n\n");
  }
  return { merge: merge, describe: describe, label: label };
});
