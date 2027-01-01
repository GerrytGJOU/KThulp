/* Welke canon-documenten de DM (claude-dm.js) vanzelf leest. Alles over regels en verhaal komt altijd mee. Alleen statblocks (s_),
   companion-dossiers (cmp_), persoonlijke lijnen (m13…), plekdossiers (plek_) en de Bree-kaart wachten tot een van hun trefwoorden in de scène voorkomt.
   Documenten die in dit gesprek gelezen zijn, staan met hun lengte in de momentopname: een gewijzigd document komt opnieuw mee.
   Canon van andere settings heeft deze id's niet en wordt dus altijd helemaal gelezen. Eén bestand voor Node; geen geheimen. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDCanonKeuze = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SCOPED = /^(s_|cmp_|m13[a-z]|bree_|plek_)/;
  const GATED = /^(s_|cmp_)/; /* figuren: niet over ze vertellen zonder hun document gelezen te hebben */
  const keywords = d => String((d && d.keywords) || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const word = (text, k) => new RegExp("(^|[^\\p{L}\\p{N}])" + esc(k) + "($|[^\\p{L}\\p{N}])", "u").test(text);

  /* id's die bij deze scène horen; hay = de tekst van wat er nu speelt */
  function select(canon, hay) {
    const h = String(hay || "").toLowerCase();
    return Object.keys(canon || {}).filter(id => {
      const d = canon[id]; if (!d || d.off) return false;
      const kw = keywords(d); return !SCOPED.test(id) || !kw.length || kw.some(k => h.includes(k));
    });
  }
  /* wat de momentopname onthoudt: gelezen documenten (id → lengte) en de figuren die nog niet gelezen zijn (voor de controle bij apply) */
  function record(canon, ids, prev) {
    const read = Object.assign({}, prev);
    ids.forEach(id => { if (canon[id]) read[id] = String(canon[id].text || "").length; });
    const unread = {};
    Object.keys(canon || {}).forEach(id => {
      const d = canon[id]; if (!d || d.off || !GATED.test(id) || read[id] !== undefined) return;
      const kw = keywords(d).filter(k => k.length >= 4 && !/^cmp-/.test(k)); if (kw.length) unread[id] = kw;
    });
    return { read, unread };
  }
  /* documenten die nu in beeld zijn maar in dit gesprek nog niet (in deze vorm) gelezen */
  function fresh(canon, hay, read) {
    return select(canon, hay).filter(id => (read || {})[id] !== String(canon[id].text || "").length);
  }
  /* ongelezen figuren die in de vertelling als heel woord genoemd worden */
  function mentioned(unread, text) {
    const t = String(text || "").toLowerCase();
    return Object.keys(unread || {}).filter(id => unread[id].some(k => word(t, k)));
  }

  return { SCOPED, select, record, fresh, mentioned, keywords };
});
