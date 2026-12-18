/* Stukken (brieven, vondsten, notities) en zoeken in het verhaal.
   Stukken staan in de Stand: state.documents = {sleutel:{title, kind, text, from, date, found, for}}.
   Alleen wat spelers mogen zien wordt doorzocht: nooit canon of DM-notities. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.Archive = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const KINDS = { brief: "✉ Brief", vondst: "🔎 Vondst", kaart: "🗺 Kaart of schets", notitie: "📝 Notitie", lied: "🎵 Lied of vers" };
  /* tekst zonder accenten en hoofdletters; elk teken blijft op zijn plek, zodat fragmenten kloppen */
  const norm = s => Array.from(String(s == null ? "" : s)).map(c => (c.normalize("NFD")[0] || c).toLowerCase()[0] || c).join("");
  /* alleen een bestandsnaam uit assets/docs/, nooit een los adres */
  const image = d => d && /^[a-z0-9_-]{1,60}\.(webp|jpg|png)$/.test(String(d.image || "")) ? "assets/docs/" + d.image : "";
  /* de ruwe Stand tonen zonder stukken die alleen voor een ander zijn, en ze bij opslaan weer terugzetten */
  const forOther = (d, pc) => !!(d && typeof d === "object" && d.for && !(pc && norm(d.for) === norm(pc)));
  const pickDocs = (state, test) => Object.entries((state && state.documents) || {}).filter(([k, d]) => test(d)).reduce((o, [k, d]) => (o[k] = d, o), {});
  function hideOthers(state, pc) {
    const count = Object.keys(pickDocs(state, d => forOther(d, pc))).length;
    return { state: count ? Object.assign({}, state, { documents: pickDocs(state, d => !forOther(d, pc)) }) : state, count };
  }
  function restoreHidden(edited, current, pc) {
    const hidden = pickDocs(current, d => forOther(d, pc));
    return Object.keys(hidden).length ? Object.assign({}, edited, { documents: Object.assign({}, edited && edited.documents, hidden) }) : edited;
  }
  const itemText = x => x == null ? "" : typeof x !== "object" ? String(x) : String(x.name || x.title || "");
  /* stukken die dit personage mag zien (zonder "for": allebei), nieuwste eerst */
  function documents(state, pc) {
    return Object.entries((state && state.documents) || {}).map(([key, d]) => d && typeof d === "object" ? Object.assign({ key }, d) : null)
      .filter(d => d && d.title && (!d.for || (pc && norm(d.for) === norm(pc))))
      .map((d, i) => Object.assign({ i }, d)).sort((a, b) => (b.round || 0) - (a.round || 0) || b.i - a.i);
  }
  /* bijzondere voorwerpen die de PC's nu bij zich hebben */
  function items(state) {
    const out = [];
    Object.entries((state && state.pcs) || {}).forEach(([owner, p]) => (Array.isArray(p && p.inventory) ? p.inventory : []).forEach(x => {
      if (!x || typeof x !== "object" || !(x.origin || x.rules || x.magic)) return;
      out.push({ owner, name: itemText(x), origin: String(x.origin || ""), rules: String(x.rules || x.effect || x.note || ""), magic: !!x.magic });
    }));
    return out;
  }
  /* na een beurt: nieuwe stukken krijgen het rondenummer; geeft de nieuwe sleutels (alleen voor iedereen zichtbare) */
  function stamp(prev, next, round) {
    const old = (prev && prev.documents) || {}, nw = [];
    Object.entries((next && next.documents) || {}).forEach(([k, d]) => {
      if (!d || typeof d !== "object") return;
      if (old[k]) { if (old[k].round && !d.round) d.round = old[k].round; return; }
      d.round = round; if (d.title) nw.push(k);
    });
    return nw;
  }
  /* voor de DM-context: lange stukken inkorten (de volledige tekst blijft in de Stand staan) */
  function compact(state, max) {
    if (!state || !state.documents) return state;
    const m = max || 140, docs = {};
    Object.entries(state.documents).forEach(([k, d]) => { docs[k] = d && String(d.text || "").length > m ? Object.assign({}, d, { text: String(d.text).slice(0, m) + "… (ingekort)" }) : d; });
    return Object.assign({}, state, { documents: docs });
  }
  /* alles wat doorzocht kan worden: [{type, title, text, round}] */
  function entries(data) {
    const out = [], st = data.state || {};
    const add = (type, title, text, round) => { const t = String(text || "").replace(/\s*\[(worp|kaart|gebied):[^\]]*\]/gi, "").trim(); if (t) out.push({ type, title: String(title || ""), text: t, round: Number(round) || 0 }); };
    documents(st, data.pc).forEach(d => add("Stuk", d.title, [d.text, d.from && "Van: " + d.from, d.found && "Gevonden: " + d.found].filter(Boolean).join("\n"), d.round));
    items(st).forEach(x => add("Voorwerp", x.name + " (" + x.owner + ")", [x.name, x.origin, x.rules].filter(Boolean).join("\n"), 0));
    (data.messages || []).forEach(m => { if (m && m.type !== "system") add("Verhaal", m.type === "narration" ? "De DM" : m.author, String(m.text == null ? "" : m.text).replace(/\{\{[^{}]*\}\}[ \t]*/g, ""), m.round); });
    (data.log || []).forEach(l => l && add("Logboek", l.inGameDate, l.fact, l.round));
    (data.summaries || []).forEach(s => s && add("Samenvatting", "ronde " + s.fromRound + " t/m " + s.toRound, s.text, s.toRound));
    Object.entries(st.npcs || {}).forEach(([n, v]) => add("Persoon", n, [n].concat(typeof v === "string" ? [v] : ["location", "status", "attitude", "group"].map(k => (v || {})[k]).filter(x => typeof x === "string" && x)).join(" · "), 0));
    const own = ((st.pcs || {})[data.pc] || {}).knowledge;
    (Array.isArray(own) ? own : []).forEach(k => add("Wat je weet", data.pc, itemText(k), 0));
    return out;
  }
  /* alle zoekwoorden moeten voorkomen; nieuwste eerst; "snippet" = [voor, treffer, na] */
  function search(list, query, limit) {
    const words = norm(query).split(/\s+/).filter(w => w.length > 1); if (!words.length) return { total: 0, hits: [] };
    const hits = [];
    list.forEach((e, i) => {
      /* zonder opmaaktekens zoeken en fragmenten maken */
      const plain = e.text.replace(/\*+|^#+\s*/gm, ""), hay = norm(e.title + "\n" + plain); if (!words.every(w => hay.includes(w))) return;
      const chars = Array.from(plain), n = norm(plain), at = words.map(w => [n.indexOf(w), w.length]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0])[0];
      let snippet = [chars.slice(0, 180).join("") + (chars.length > 180 ? "…" : ""), "", ""];
      if (at) { const p = Array.from(n.slice(0, at[0])).length, a = Math.max(0, p - 80), b = p + at[1];
        snippet = [(a ? "…" : "") + chars.slice(a, p).join(""), chars.slice(p, b).join(""), chars.slice(b, b + 120).join("") + (chars.length > b + 120 ? "…" : "")]; }
      hits.push(Object.assign({ snippet, i }, e));
    });
    hits.sort((a, b) => b.round - a.round || a.i - b.i);
    return { total: hits.length, hits: hits.slice(0, limit || 40) };
  }
  return { KINDS, image, norm, hideOthers, restoreHidden, documents, items, stamp, compact, entries, search };
});
