/* DM-notities in lagen voor de context van claude-dm.js (D&D-app, dnd/).
   De database verandert niet: dit bepaalt alleen wat `context` toont.
   - recent (rondenotitie van de laatste rondes) en relevant (sleutel of een zeldzame naam komt in de scène voor): volledig
   - kort (≤ 160 tekens): volledig
   - overig: ingekort tot een regel met de aanhef en het aantal tekens
   - rondenotities (r123, r123b, …_r123) ouder dan `recent` rondes: archief, alleen via `notes <cid> <zoekwoord>`
   Eén bestand voor Node (claude-dm.js en de test). Geen geheimen in dit bestand. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDNotities = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const low = s => String(s == null ? "" : s).toLowerCase();
  const ALWAYS = /^(kenniscontrole|standcontrole|klok|klokken)/i;
  const SHORT = 120, GIST = 110;

  /* ronde waar een notitie bij hoort: r268, r268b of iets_r268; anders null */
  function roundOf(key) {
    const m = /^r(\d+)[a-z]?$/i.exec(key) || /_r(\d+)[a-z]?$/i.exec(key);
    return m ? Number(m[1]) : null;
  }
  const keyTokens = key => low(key).replace(/\d+/g, " ").split(/[^a-zë]+/).filter(x => x.length >= 4);
  const properNouns = text => (String(text).match(/(?:^|[^\p{L}])(\p{Lu}[\p{L}'’-]{4,})/gu) || []).map(x => low(x.replace(/^[^\p{L}]+/u, "")));

  function layer(notes, opts) {
    opts = opts || {};
    const entries = Object.entries(notes || {}).map(([k, v]) => [k, String(v == null ? "" : v)]);
    const recent = opts.recent == null ? 8 : opts.recent, round = Number(opts.round) || 0, hay = low(opts.hay || "");
    const df = {}; entries.forEach(([, v]) => { new Set(properNouns(v)).forEach(t => { df[t] = (df[t] || 0) + 1; }); });
    const stats = { full: 0, gist: 0, archived: 0 }, lines = [], arch = [];
    entries.forEach(([k, v]) => {
      const r = roundOf(k);
      if (r != null && round && round - r > recent) { stats.archived++; arch.push(r); return; }
      const relevant = ALWAYS.test(k) || r != null || v.length <= SHORT || keyTokens(k).some(t => hay.indexOf(t) >= 0) || properNouns(v).some(t => df[t] <= 6 && hay.indexOf(t) >= 0);
      if (relevant) { stats.full++; lines.push("- " + k + ": " + v); return; }
      stats.gist++;
      const cut = v.slice(0, GIST).replace(/\s+\S*$/, "");
      lines.push("- " + k + ": " + cut + " … [+" + (v.length - cut.length) + " tekens; lees met `notes <cid> " + k + "`]");
    });
    let head = "";
    if (stats.archived) head = "Archief: " + stats.archived + " rondenotities (r" + Math.min.apply(null, arch) + "–r" + Math.max.apply(null, arch) + ") staan niet in deze lijst. Zoek ze met `node dnd/tools/claude-dm.js notes <cid> <zoekwoord>` (bijvoorbeeld een naam of plek) voordat je iets uit een eerdere ronde aanneemt.\n";
    if (stats.gist) head += stats.gist + " oudere notities zijn ingekort; de eerste regel zegt waar ze over gaan. Lees er een volledig met `notes <cid> <sleutel>` zodra hij kan raken aan wat er speelt.\n";
    return { text: head + (lines.join("\n") || "(nog geen)"), stats };
  }

  /* alle notities waarvan de sleutel of de tekst het zoekwoord bevat (hoofdletterongevoelig); zonder zoekwoord: alleen een index */
  function search(notes, term) {
    const entries = Object.entries(notes || {}).map(([k, v]) => [k, String(v == null ? "" : v)]), t = low(term).trim();
    if (!t) return entries.map(([k, v]) => k + " (" + v.length + ")").join("\n") || "(geen notities)";
    const hit = entries.filter(([k, v]) => low(k) === t || low(k).indexOf(t) >= 0 || low(v).indexOf(t) >= 0);
    return hit.length ? hit.map(([k, v]) => "- " + k + ": " + v).join("\n") : "(geen notitie met ‘" + term + "’)";
  }

  return { roundOf, layer, search };
});
