/* Goedkope taalcontrole voor de vertelling van de DM (D&D-app, dnd/): mechanische fouten en bekende vertaalfouten uit het Engels.
   Alleen meldingen (nooit een blokkade): `apply` en `taalcheck` tonen ze, de DM beslist. Eén bestand voor Node (claude-dm.js en de test).
   De lijst RULES groeit mee: meldt Gerben een taalfout, voeg dan een regel toe (patroon, uitleg, voorstel) en een test.
   Geen geheimen in dit bestand. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDTaal = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* [patroon, wat er mis is, voorstel, (optioneel) bewaker(tekst, index) die false teruggeeft als het geen fout is] */
  /* "wacht" kan ook het zelfstandig naamwoord zijn ("de wacht", "Jehans wacht voor de laatste dag"): alleen melden als er een onderwerp voor staat */
  const DET = /^(de|het|een|zijn|haar|hun|onze|ons|mijn|jouw|uw|die|deze|dit|dat|elke|iedere|eerste|tweede|derde|laatste|volgende|nachtelijke|korte|lange|eigen)$/i;
  const SUBJ = /^(hij|zij|ze|ik|jij|je|u|wij|we|jullie|men|er|het)$/i;
  const verbWacht = (t, i) => {
    if (!/^wacht\b/i.test(t.slice(i))) return true; /* wachtte, wachten, wachtend: altijd werkwoord */
    const w = (/([\p{L}'’-]+)\s+$/u.exec(t.slice(Math.max(0, i - 30), i)) || [])[1]; if (!w) return true;
    if (DET.test(w)) return false; if (SUBJ.test(w)) return true;
    return /^\p{Lu}/u.test(w) && !/s$/i.test(w); /* een naam als onderwerp ("Haleth wacht voor"); "Jehans wacht" is genitief */
  };
  const RULES = [
    [/\bmaakt?\s+(?:totaal\s+)?zin\b/iu, "letterlijk vertaald (\"makes sense\")", "klopt / is logisch"],
    [/\bnam(?:en)?\s+een\s+(?:diepe\s+)?ademhaling\b/iu, "letterlijk vertaald (\"took a breath\")", "haalde (diep) adem"],
    [/\bnam(?:en)?\s+(?:een\s+)?zitplaats\b/iu, "letterlijk vertaald (\"took a seat\")", "nam plaats / ging zitten"],
    [/\bwacht(?:e|te|ten|en|t)?\s+voor\b/iu, "verkeerd voorzetsel", "wachten op", verbWacht],
    [/\bzoek(?:t|en)?\s+voor\b|\bzocht(?:en)?\s+voor\b/iu, "verkeerd voorzetsel", "zoeken naar"],
    [/\bbang(?:e)?\s+van\b/iu, "verkeerd voorzetsel", "bang voor"],
    [/\btrots(?:e)?\s+van\b/iu, "verkeerd voorzetsel", "trots op"],
    [/\bverliefd(?:e)?\s+(?:van|voor)\b/iu, "verkeerd voorzetsel", "verliefd op"],
    [/\bde\s+meeste\s+van\s+de\b/iu, "letterlijk vertaald (\"most of the\")", "de meeste"],
    [/\b(?:kijk(?:t|en)?|keek(?:en)?)\s+uit\s+voor\b/iu, "letterlijk vertaald (\"watch out for\")", "pas op voor / let op"],
    [/\bhet\s+ding\s+is\b/iu, "letterlijk vertaald (\"the thing is\")", "het punt is / feit is"]
  ];
  const ENGLISH = /(?<![\p{L}'’-])(the|and|with|you|your|they|from|into|which|would)(?![\p{L}'’-])/u; /* kleine letters: eigennamen als "The Prancing Pony" blijven buiten beeld */
  const INTERJ = /^(ja|nee|zo|hé|he|ha|oh|nou|wat|toe|ho|hee|kom|jaja|ach|bah)$/i;

  const snip = (t, i) => (i > 18 ? "…" : "") + t.slice(Math.max(0, i - 18), i + 34).replace(/\s+/g, " ") + "…";

  function check(text) {
    const raw = String(text == null ? "" : text), out = [];
    const t = raw.replace(/\{\{[^}\n]*\}\}\s*/g, ""); /* sprekermarkeringen zijn geen tekst */
    const add = (msg, i) => out.push(msg + " — “" + snip(t, i) + "”");
    let m;
    const re = (r, f) => { r.lastIndex = 0; while ((m = r.exec(t))) f(m); };
    re(/[^\s\n] {2,}[^\s\n]/g, x => add("dubbele spatie", x.index));
    re(/[^\s\d.…] +(?:[,;:!?](?![.!?])|\.(?![.\d]))/g, x => add("spatie vóór leesteken", x.index));
    re(/[,;:][^\s\d"”’'»)\]\u2026,.!?-]/g, x => add("spatie ontbreekt na leesteken", x.index));
    re(/(?<![\p{L}]\p{L})(?<![.])[\p{Ll}ë]{2,}[.!?][\p{Lu}]/gu, x => add("spatie ontbreekt na punt", x.index));
    re(/(?<![\p{L}])(\p{L}{2,})\s+\1(?![\p{L}])/giu, x => { if (!INTERJ.test(x[1])) add("woord dubbel", x.index); });
    t.split(/\n\s*\n|\n/).forEach(p => {
      const straight = (p.match(/"/g) || []).length, open = (p.match(/[“„]/g) || []).length, close = (p.match(/”/g) || []).length;
      if (straight % 2) out.push("aanhalingsteken zonder tegenhanger — “" + p.slice(0, 50).replace(/\s+/g, " ") + "…”");
      else if (open !== close) out.push("openend en sluitend aanhalingsteken kloppen niet (" + open + " tegen " + close + ") — “" + p.slice(0, 50).replace(/\s+/g, " ") + "…”");
      const en = ENGLISH.exec(p); if (en) out.push("Engels woord “" + en[1] + "” in de vertelling — “" + snip(p, en.index) + "”");
    });
    RULES.forEach(([rx, why, fix, guard]) => { const g = new RegExp(rx.source, rx.flags.replace("g", "") + "g"); re(g, x => { if (guard && !guard(t, x.index)) return; out.push(why + ": “" + x[0] + "” → " + fix + " — “" + snip(t, x.index) + "”"); }); });
    return out;
  }

  return { RULES, check };
});
