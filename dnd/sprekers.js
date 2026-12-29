/* Sprekermarkeringen in de vertelling van de DM (dnd/).
   Eén bestand dat zowel in de browser (window.DNDSprekers) als in Node (require) werkt.
   De DM zet aan het begin van een alinea {{Naam}} (portret van precies die NPC) of {{-}} (bewust geen portret).
   Berichten zonder enige markering (oudere berichten) blijven de oude methode van de app gebruiken; dat zit in index.html.
   Dit bestand haalt de markeringen uit de tekst, koppelt ze aan een NPC en controleert ze voor claude-dm.js. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDSprekers = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MARK = /\{\{([^{}]*)\}\}/;
  const MARK_G = /\{\{[^{}]*\}\}[ \t]*/g;
  const STOP = /^(heer|vrouwe|vrouw|meester|de|het|een|van|der|den|von|the|lord|lady|master)$/;
  const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 60) || "x";

  /* staat er minstens één volledige markering in? */
  function has(text) { return MARK.test(String(text || "")); }
  /* de tekst zonder markeringen (voor logboek, samenvatting, voorlezen, zoeken, export) */
  function strip(text) { return String(text == null ? "" : text).replace(MARK_G, ""); }

  /* markering van een alinea: null (geen), "-" (bewust geen portret) of de naam */
  function markerOf(block) { const m = MARK.exec(block); if (!m) return null; const n = m[1].trim(); return n === "" ? null : n; }

  /* Welke NPC bedoelt de DM? npcs = {sleutel: {name, ...}} (sleutel = slug van de naam).
     Volgorde: sleutel (slug) > volledige naam > één ondubbelzinnig naamdeel ("Rúna" voor "Rúna Eldsdóttir"). Anders null. */
  function resolve(name, npcs) {
    const n = String(name || "").trim(); if (!n || n === "-" || !npcs) return null;
    const k = slug(n); if (npcs[k] && typeof npcs[k] === "object") return k;
    const low = n.toLowerCase(), ents = Object.entries(npcs).filter(([, v]) => v && typeof v === "object" && v.name);
    const full = ents.filter(([, v]) => String(v.name).toLowerCase() === low); if (full.length === 1) return full[0][0];
    const part = ents.filter(([, v]) => String(v.name).toLowerCase().split(/[^a-zà-ž0-9]+/).some(w => w.length >= 3 && !STOP.test(w) && slug(w) === k));
    return part.length === 1 ? part[0][0] : null;
  }

  /* De alinea's van een bericht met hun portret: [{b: tekst zonder markering, pt: [sleutel, naam] | null, mark: null|"-"|naam}].
     Alleen een alinea mét markering krijgt een portret, en alleen als die NPC een afbeelding heeft. Een onbekende naam geeft geen portret. */
  function blocks(text, npcs) {
    const out = [];
    String(text || "").split(/\n\s*\n/).forEach(raw => {
      if (!raw.trim()) return;
      const mark = markerOf(raw), b = strip(raw).trim(); if (!b) return;
      let pt = null;
      if (mark && mark !== "-") { const k = resolve(mark, npcs); if (k && (npcs[k].img || npcs[k].imgRef)) pt = [k, npcs[k].name]; }
      out.push({ b, pt, mark });
    });
    return out;
  }

  /* Controle voor apply/retell: { errors: [kapotte markeringen], unknown: [{name, para}], warnings: [..] }.
     known = {sleutel: {name}} met NPC's én PC's van het verhaal (en nieuwe NPC's van deze beurt). */
  function check(text, known) {
    const res = { errors: [], unknown: [], warnings: [] }, t = String(text || "");
    const snip = b => { const s = strip(b).replace(/\s+/g, " ").trim(); return s.length > 70 ? s.slice(0, 70) + "…" : s; };
    t.split(/\n\s*\n/).forEach(raw => {
      if (!raw.trim()) return;
      const rest = raw.replace(/\{\{[^{}]*\}\}/g, "");
      if (/\{\{|\}\}/.test(rest)) res.errors.push("kapotte markering (een {{Naam}} mist een { of }) in de alinea: " + snip(rest.replace(/\{\{|\}\}/g, "")));
      if (/\{\{\s*\}\}/.test(raw)) res.errors.push("lege markering {{}} in de alinea: " + snip(raw) + " (gebruik {{-}} voor geen portret)");
      const m = MARK.exec(raw); if (!m || !m[1].trim()) return;
      const n = m[1].trim();
      if (n !== "-" && !resolve(n, known)) res.unknown.push({ name: n, para: snip(raw) });
    });
    if (!has(t) && /["“”«»]/.test(t)) res.warnings.push("geen enkele {{Naam}}-markering in een vertelling met directe rede: zonder markering krijgt geen enkele alinea een portret (zie CLAUDE_DM.md, Sprekers koppelen)");
    return res;
  }

  return { has, strip, markerOf, resolve, blocks, check, slug };
});
