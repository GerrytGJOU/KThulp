/* Continuïteit van de DM-beurt (D&D-app, dnd/): één overzicht van vaste feiten voor de context en controles voor `apply`.
   Eén bestand voor Node (claude-dm.js en de test); werkt ook in de browser (window.DNDContinu).
   Alles wordt afgeleid uit de Stand (state.npcs, state.inGame, state.pcs): er komt niets nieuws in de database.
   Fouten (errors) stoppen apply (omzeilen met --force); meldingen (warnings) worden alleen getoond.
   Geen geheimen in dit bestand. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDContinu = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const obj = x => (x && typeof x === "object" && !Array.isArray(x)) ? x : {};
  const low = s => String(s == null ? "" : s).toLowerCase();
  const MONTHS = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
  const SPEECH = "zegt|zei|zeiden|vraagt|vroeg|antwoordt|antwoordde|roept|riep|fluistert|fluisterde|mompelt|mompelde|gromt|gromde|snauwt|snauwde|waarschuwt|waarschuwde|lacht|lachte|grijnst|grijnsde|zucht|zuchtte|knikt|knikte|fronst|stelt|legt uit|spreekt|sprak|beweert|antwoord";
  const RELEASED = /vrijgelaten|bevrijd|ontsnapt|vrijgekomen|vrij\b|losgelaten|vertrokken/i;

  /* gevangen of vastgehouden: uit de groep of de status van een NPC in de Stand */
  function isPrisoner(n) {
    n = obj(n);
    if (/gevang|vastgehouden|opgesloten|geboeid|in boeien|cel\b/i.test(String(n.group || ""))) return !RELEASED.test(String(n.status || ""));
    return /^\s*(gevangen|vastgehouden|opgesloten|geboeid|in boeien)/i.test(String(n.status || "")) && !RELEASED.test(String(n.status || "")); /* alleen als de status ermee begint: "namen de gevangenen over" is geen gevangene */
  }
  const DEAD = /(^|\W)(dood|overleden|gestorven|gesneuveld|omgekomen|vermoord|gedood|begraven)/i;
  const isDead = n => DEAD.test(String(obj(n).status || ""));

  /* "De Prancing Pony, Bree" en "Bree" horen bij elkaar: een deel van de ene staat in de andere; null = onbekend */
  const parts = s => low(s).split(/[,(]/).map(x => x.replace(/[).]/g, "").trim()).filter(x => x.length >= 3);
  function samePlace(a, b) {
    const pa = parts(a), pb = parts(b); if (!pa.length || !pb.length) return null;
    return pa.some(x => pb.some(y => x.includes(y) || y.includes(x)));
  }
  const scenePlaces = st => [obj(st.inGame).location, obj(st.inGame).area].filter(x => typeof x === "string" && x.trim());
  function inScene(place, st) { const sp = scenePlaces(st); if (!sp.length || !String(place || "").trim()) return null; return sp.some(x => samePlace(place, x)); }

  /* strenger dan samePlace: alle delen van de NPC-plek moeten in de PC-plek voorkomen ("Bree" past bij "Bree, de markt", "Bree, de markt" niet bij "Bree, het eikenbosje") */
  function sameSpot(a, b) {
    const pa = parts(a), pb = parts(b); if (!pa.length || !pb.length) return null;
    return pa.every(x => pb.some(y => x === y || y.includes(x) || x.includes(y)));
  }
  function npcList(st) {
    const out = [];
    ["npcs", "companions"].forEach(kind => Object.entries(obj(st[kind])).forEach(([k, v]) => { if (v && typeof v === "object") out.push({ kind, key: k, name: String(v.name || k), v }); }));
    return out;
  }

  /* ---------- vaste feiten voor de context ---------- */
  function facts(state, opts) {
    const st = obj(state), g = obj(st.inGame), list = npcList(st), lines = [];
    lines.push("Nu: " + [g.date, g.timeOfDay].filter(Boolean).join(", ") + (g.location ? " · party: " + g.location : "") + (g.area ? " · gebied: " + g.area : ""));
    /* zijn de plekken van de PC's bekend, dan telt alleen wie op (of binnen) de plek van een PC is; anders de plek van de party */
    const pcAt = {}; Object.entries(obj(st.pcs)).forEach(([nm, p]) => { const loc = String(obj(p).location || "").trim(); if (loc) (pcAt[loc] = pcAt[loc] || []).push(nm); });
    const pcPlaces = Object.keys(pcAt);
    const live = list.filter(n => n.kind === "npcs" && !isDead(n.v) && !isPrisoner(n.v));
    const nearPlace = n => pcPlaces.find(pl => sameSpot(n.v.location, pl) === true);
    let here;
    if (pcPlaces.length) {
      const groups = {}; live.forEach(n => { const pl = nearPlace(n); if (pl) (groups[pl] = groups[pl] || []).push(n.name); });
      here = Object.keys(groups).map(pl => "Bij " + pcAt[pl].join(" en ") + " (" + pl.slice(0, 45) + "): " + groups[pl].join(", "));
      if (here.length) lines.push("Hier bij de PC's (alleen wie op dezelfde plek is; wie niet bij een PC staat, staat onder Elders):\n- " + here.join("\n- "));
    } else {
      here = live.filter(n => inScene(n.v.location, st) === true).map(n => n.name);
      if (here.length) lines.push("Hier in de scène: " + here.join(", "));
    }
    const pris = list.filter(n => isPrisoner(n.v)).map(n => n.name + " (" + (n.v.location || "plek onbekend") + (n.v.status ? "; " + String(n.v.status).slice(0, 50) : "") + ")");
    if (pris.length) lines.push("Gevangen of vastgehouden (mogen NIET elders optreden zolang hun vrijlating niet is vastgelegd): " + pris.join("; "));
    const dead = list.filter(n => isDead(n.v)).map(n => n.name);
    ((opts && opts.deadWorld) || []).forEach(x => { if (dead.indexOf(x) < 0) dead.push(x); });
    if (dead.length) lines.push("Overleden (spreken en handelen niet meer): " + dead.join(", "));
    const away = live.filter(n => n.v.location && (pcPlaces.length ? !nearPlace(n) : inScene(n.v.location, st) === false)).map(n => n.name + " (" + String(n.v.location).slice(0, 40) + ")");
    if (away.length) lines.push("Elders (niet bij een PC; ook elders in dezelfde plaats): " + away.join("; "));
    const comp = list.filter(n => n.kind === "companions").map(n => n.name + (n.v.status ? " (" + String(n.v.status).slice(0, 30) + ")" : ""));
    if (comp.length) lines.push("Metgezellen: " + comp.join(", "));
    return lines.join("\n");
  }

  /* ---------- controles op een beurt ---------- */
  function dateNo(s) {
    const m = /(\d{1,2})\s+([a-zë]+)\s+(\d{3,4})/i.exec(String(s || "")); if (!m) return null;
    const mo = MONTHS.indexOf(m[2].toLowerCase()); if (mo < 0) return null;
    return Number(m[3]) * 372 + mo * 31 + Number(m[1]);
  }
  const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  /* wie spreekt of handelt in de vertelling: markering {{Naam}} of de naam kort voor een spreekwerkwoord */
  function speakers(text, names, marked) {
    const t = String(text || ""), out = {}; (marked || []).forEach(m => { out[low(m)] = m; });
    names.forEach(n => {
      const variants = [n]; const f = n.split(/\s+/)[0]; if (f.length >= 4 && f !== n) variants.push(f);
      variants.forEach(v => {
        const re = new RegExp("(^|[^\\p{L}])" + esc(v) + "(?![\\p{L}])[^.!?\"“”\\n]{0,45}?(?<![\\p{L}])(?:" + SPEECH + ")(?![\\p{L}])", "iu");
        if (re.test(t)) out[low(n)] = n;
      });
    });
    return Object.values(out);
  }
  const tokens = s => low(s).split(/[^\p{L}\p{N}]+/u).filter(x => x.length >= 4);
  const isCoin = n => /^(gp|sp|cp|ep|pp)$/i.test(String(n).trim());
  /* plain items per PC: naam -> true; voorwerpen met een aantal (qty) laat Stock zelf bijhouden */
  function plainItems(pc) {
    const out = {}; (Array.isArray(obj(pc).inventory) ? pc.inventory : []).forEach(it => {
      const name = typeof it === "string" ? it : it && it.name; if (!name || isCoin(name)) return;
      if (it && typeof it === "object" && (it.qty != null || it.items || it.contents)) return;
      out[String(name)] = true;
    });
    return out;
  }

  /* prev/next = de Stand vóór en na de beurt; ctx = { narration, marked: [namen uit {{…}}], hay: tekst die voorwerpen mag noemen } */
  function check(prev, next, ctx) {
    prev = obj(prev); next = obj(next); ctx = ctx || {};
    const errors = [], warnings = [], list = npcList(next), names = list.map(n => n.name);
    const talk = speakers(ctx.narration, names, ctx.marked);
    talk.forEach(nm => {
      const n = list.find(x => low(x.name) === low(nm)); if (!n) return;
      const here = inScene(n.v.location, next);
      if (isPrisoner(n.v)) {
        if (here === false) errors.push(nm + " zit gevangen (" + (n.v.location || "plek onbekend") + ") maar treedt op in een scène elders (" + scenePlaces(next).join(" / ") + "). Leg eerst vast dat " + nm + " vrij is of meegevoerd wordt (statePatch.npcs." + nm + ": status en location, en haal hem uit de groep Gevangenen), of haal hem uit de vertelling.");
        else if (here === null) warnings.push(nm + " zit gevangen maar treedt op, en de plek van " + nm + " staat niet in de Stand; zet statePatch.npcs." + nm + ".location.");
      } else if (isDead(n.v)) {
        errors.push(nm + " is overleden (" + String(n.v.status).slice(0, 50) + ") maar spreekt of handelt in de vertelling.");
      } else if (here === false && n.kind === "npcs") {
        warnings.push(nm + " treedt op, maar de Stand zet " + nm + " elders (" + String(n.v.location).slice(0, 50) + ") en de scène is " + scenePlaces(next).join(" / ") + ". Klopt de plek nog, of is " + nm + " gearriveerd (location bijwerken)?");
      }
    });
    const d0 = dateNo(obj(prev.inGame).date), d1 = dateNo(obj(next.inGame).date);
    if (d0 != null && d1 != null && d1 < d0) warnings.push("De datum gaat terug: " + obj(prev.inGame).date + " → " + obj(next.inGame).date + ".");
    const hay = low(ctx.hay || ctx.narration || "");
    Object.entries(obj(next.pcs)).forEach(([who, pc]) => {
      const before = plainItems(obj(prev.pcs)[who]), after = plainItems(pc), mentioned = nm => tokens(nm).some(t => hay.indexOf(t) >= 0);
      Object.keys(before).forEach(i => { if (!after[i] && !mentioned(i)) warnings.push(who + ": ‘" + i + "’ is uit de inventory verdwenen zonder dat de vertelling, het logboek of de acties het noemen."); });
      Object.keys(after).forEach(i => { if (!before[i] && !mentioned(i)) warnings.push(who + ": nieuw voorwerp ‘" + i + "’ in de inventory zonder dat de vertelling, het logboek of de acties het noemen."); });
    });
    return { errors, warnings };
  }

  return { isPrisoner, isDead, samePlace, sameSpot, inScene, facts, speakers, check, dateNo };
});
