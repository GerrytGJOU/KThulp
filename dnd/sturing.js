/* Samen sturen (dnd/): grenzen per verhaal en feedback per DM-beurt.
   Beide staan bij de Herinneringen (campaigns/{cid}/memories) met een veld "kind", zodat er geen nieuwe databaseregels nodig zijn:
     grens:    {kind:"grens", level:"nooit"|"beeld", topic, text, t}                    (bewust zonder naam: wie hem zette blijft onbekend)
     feedback: {kind:"feedback", dir:"meer"|"minder", msg, round, by, about, note, text, t}
   Eén bestand voor browser (window.DNDSturing) en Node (claude-dm.js en tests: node dnd/tools/test-sturing.js). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDSturing = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const LEVELS = [["nooit", "Komt niet voor"], ["beeld", "Alleen buiten beeld"]];
  const SUGGESTIONS = ["Gedetailleerd bloed en verminking", "Marteling", "Kinderen die iets ergs overkomt", "Dierenleed", "Spinnen en insecten", "Seksuele inhoud", "Zelfbeschadiging", "Opsluiting en levend begraven"];
  const MAXTOPIC = 120, MAXNOTE = 300, MAXFEEDBACK = 8;
  const clip = (s, n) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).trim() + "…" : t; };
  const list = mem => Object.entries(mem || {}).map(([k, v]) => Object.assign({ k }, v)).filter(x => x && typeof x === "object").sort((a, b) => (a.t || 0) - (b.t || 0));

  /* memories: de hele tak uit de database. Geeft gewone herinneringen, grenzen en feedback apart. */
  function split(mem) {
    const out = { memories: [], boundaries: [], feedback: [] };
    list(mem).forEach(x => {
      if (x.kind === "grens") { if (x.topic) out.boundaries.push(x); }
      else if (x.kind === "feedback") { if (x.dir) out.feedback.push(x); }
      else if (x.text) out.memories.push(x);
    });
    return out;
  }
  const levelLabel = l => (LEVELS.find(x => x[0] === l) || LEVELS[0])[1];
  function boundary(topic, level, now) {
    const t = clip(topic, MAXTOPIC); if (!t) return null;
    const l = level === "beeld" ? "beeld" : "nooit";
    return { kind: "grens", level: l, topic: t, text: "Grens (" + levelLabel(l).toLowerCase() + "): " + t, t: now };
  }
  function feedbackText(f) { return "Feedback van " + f.by + " op ronde " + f.round + ": " + f.dir + " hiervan" + (f.note ? " (" + f.note + ")" : "") + "."; }
  /* o: {dir, msg, round, by, narration, note} */
  function feedback(o, now) {
    const f = { kind: "feedback", dir: o.dir === "minder" ? "minder" : "meer", msg: String(o.msg), round: Number(o.round) || 0, by: String(o.by || "speler"),
      about: clip(String(o.narration || "").replace(/[*#]/g, ""), 160), note: clip(o.note, MAXNOTE), t: now };
    f.text = feedbackText(f); return f;
  }
  const feedbackKey = (msg, uid) => ("fb_" + msg + "_" + uid).replace(/[.#$/[\]]/g, "_");

  /* tekst voor de DM; leeg als er niets is */
  function dmBoundaries(mem) {
    const b = split(mem).boundaries; if (!b.length) return "";
    return "# GRENZEN VAN DE SPELERS (bindend; gaan boven canon, setting en feedback; noem ze nooit in het verhaal)\n" +
      b.map(x => "- " + (x.level === "beeld" ? "ALLEEN BUITEN BEELD: " + x.topic + " (mag gebeuren, maar niet beschrijven: kort aanduiden en verder)" : "NOOIT: " + x.topic + " (komt niet voor, ook niet terloops, als gerucht of herinnering)")).join("\n");
  }
  function dmFeedback(mem) {
    const f = split(mem).feedback.slice(-MAXFEEDBACK); if (!f.length) return "";
    return "# FEEDBACK VAN DE SPELERS OP EERDERE BEURTEN (voorkeur, geen opdracht: stuur er geleidelijk op bij; grenzen, canon en regels gaan voor; reageer er niet zichtbaar op)\n" +
      f.map(x => "- " + x.by + ", ronde " + x.round + ": " + (x.dir === "minder" ? "MINDER" : "MEER") + " hiervan" + (x.note ? ': "' + x.note + '"' : "") + (x.about ? ' (bij de vertelling: "' + x.about + '")' : "")).join("\n");
  }
  /* de drie blokken voor de DM-context; herinneringen staan er altijd, de andere alleen als ze gevuld zijn */
  function dmBlocks(mem) {
    const m = split(mem).memories;
    return ["# HERINNERINGEN VAN DE SPELERS (bindend)\n" + (m.map(x => "- " + x.text).join("\n") || "(geen)"), dmBoundaries(mem), dmFeedback(mem)].filter(Boolean);
  }

  return { LEVELS, SUGGESTIONS, split, levelLabel, boundary, feedback, feedbackText, feedbackKey, dmBoundaries, dmFeedback, dmBlocks };
});
