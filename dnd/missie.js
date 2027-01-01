/* Missiekaart van de D&D-app (dnd/): de stand van de grote missie als laag op de Kaart-tab.
   Eén bestand voor de browser (window.DNDMissie) en Node (claude-dm.js en de test). Geen geheimen en geen campagne-inhoud:
   alles komt uit de gegevens van het verhaal zelf, dus elke setting kan dit gebruiken.

   De gegevens staan in de Stand (state.missie), dus ze gaan mee met apply, state-patch, de Stand-versies en Terug.
   ALLES hierin kunnen de spelers zien: alleen wat ze in het verhaal hebben ontdekt.
     missie = {
       open: true,                       // pas dan verschijnt de laag in de app
       titel: "...",                     // optioneel, kop van het paneel
       plekken:  { sleutel: { naam, stand, nr?, plaats? | map?+x?+y?, weten?, geeft?, vraagt?, dreiging?, gezicht? } },
       middelen: { sleutel: { naam, soort: "bondgenoot"|"middel", herkomst?, voorwaarde?, aantal?, plek?, verloren? } },
       log:      { sleutel: { r, datum?, tekst } }   // vult stamp() zelf bij elke verandering
     }
   stand: onbekend | betwist | ons ("aan onze kant") | verloren. plaats = id van een plaats op de kaart van de setting. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDMissie = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const STANDS = { ons: "aan onze kant", betwist: "betwist", onbekend: "onbekend", verloren: "verloren" };
  const SYN = { "ons": "ons", "onze": "ons", "aan onze kant": "ons", "aan_onze_kant": "ons", "onbekend": "onbekend", "betwist": "betwist", "verloren": "verloren" };
  const SOORTEN = { bondgenoot: "Bondgenoten", middel: "Middelen" };
  const TOP = ["open", "titel", "plekken", "middelen", "log"];
  const PLEK = ["naam", "stand", "nr", "plaats", "map", "x", "y", "weten", "geeft", "vraagt", "dreiging", "gezicht"];
  const MIDDEL = ["naam", "soort", "herkomst", "voorwaarde", "aantal", "plek", "verloren"];
  const REGEL = ["r", "datum", "tekst"];
  const LOG_MAX = 40;

  const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
  const entries = o => Object.entries(isObj(o) ? o : {}).filter(e => isObj(e[1]));
  const txt = v => (typeof v === "string" || typeof v === "number") ? String(v).trim() : "";
  const lines = v => (Array.isArray(v) ? v : [v]).map(txt).filter(Boolean);
  const knownStand = v => SYN[String(v == null ? "" : v).trim().toLowerCase()] || null;
  const standOf = v => knownStand(v) || "onbekend";
  const isOpen = state => !!(state && isObj(state.missie) && state.missie.open === true);

  /* ---------- lezen ---------- */
  function places(state) {
    return entries(state && state.missie && state.missie.plekken)
      .map(([key, p], i) => Object.assign({}, p, { key: key, naam: txt(p.naam) || key, stand: standOf(p.stand), i: i }))
      .sort((a, b) => (Number(a.nr) || 999) - (Number(b.nr) || 999) || a.i - b.i);
  }
  function means(state) {
    return entries(state && state.missie && state.missie.middelen)
      .map(([key, m]) => Object.assign({}, m, { key: key, naam: txt(m.naam) || key, soort: m.soort === "bondgenoot" ? "bondgenoot" : "middel" }));
  }
  /* nieuwste eerst */
  function timeline(state) {
    return entries(state && state.missie && state.missie.log).filter(e => txt(e[1].tekst))
      .map(([key, l]) => ({ key: key, r: Number(l.r) || 0, datum: txt(l.datum), tekst: txt(l.tekst) }))
      .sort((a, b) => b.r - a.r || (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
  }
  function counts(state) {
    const c = { ons: 0, betwist: 0, onbekend: 0, verloren: 0 };
    places(state).forEach(p => { c[p.stand]++; });
    return c;
  }
  /* de kaartplaats van een plek (voor "jullie zijn hier"): de opgegeven id, anders op naam */
  function placeId(p, lib) {
    if (!lib || !p) return null;
    if (p.plaats && lib.byId[p.plaats]) return p.plaats;
    if (typeof p.x === "number") return null;
    const r = lib.resolvePlace({ name: p.naam });
    return r && !r.regionOnly ? r.id : null;
  }
  /* positie op een kaart in kaartpixels, anders null */
  function position(p, lib, mapId) {
    if (!lib || !p || !lib.maps[mapId]) return null;
    if (typeof p.x === "number" && typeof p.y === "number") return (p.map || lib.start) === mapId ? { x: p.x, y: p.y } : null;
    const id = placeId(p, lib);
    return id ? lib.pos(lib.byId[id], mapId) : null;
  }

  /* ---------- schrijven (DM) ---------- */
  /* "aan onze kant" e.d. naar de vaste waarde, in de patch zelf */
  function normalize(patch) {
    entries(patch && patch.missie && patch.missie.plekken).forEach(([k, p]) => { if (knownStand(p.stand)) p.stand = knownStand(p.stand); });
    return patch;
  }
  /* controle van wat de patch aanraakt; merged = de Stand na de patch, lib = kaartlaag van de setting of null */
  function check(patch, merged, lib) {
    const errors = [], warnings = [], out = { errors: errors, warnings: warnings };
    if (!patch || patch.missie === undefined) return out;
    const m = patch.missie, after = (merged && merged.missie) || {};
    if (m === null) { warnings.push("de hele missiekaart wordt gewist"); return out; }
    if (!isObj(m)) { errors.push("statePatch.missie moet een object zijn"); return out; }
    const unknown = (o, allowed, where) => Object.keys(o).forEach(k => { if (allowed.indexOf(k) < 0) errors.push("onbekend veld " + where + "." + k + " (kies uit " + allowed.join(", ") + "; alles in missie zien de spelers)"); });
    const text = (o, keys, where) => keys.forEach(k => { if (o[k] != null && typeof o[k] !== "string") errors.push(where + "." + k + " moet tekst zijn"); });
    unknown(m, TOP, "missie");
    const group = (name, allowed, each) => {
      if (m[name] == null) return;
      if (!isObj(m[name])) { errors.push("missie." + name + " moet een object met eigen sleutels zijn (geen lijst)"); return; }
      Object.entries(m[name]).forEach(([k, v]) => {
        if (v === null) return;
        const where = "missie." + name + "." + k;
        if (!isObj(v)) { errors.push(where + " moet een object zijn"); return; }
        unknown(v, allowed, where);
        each(v, ((after[name] || {})[k]) || v, where);
      });
    };
    group("plekken", PLEK, (v, full, where) => {
      if (!txt(full.naam)) errors.push(where + ": naam ontbreekt");
      if (v.stand != null && !knownStand(v.stand)) errors.push(where + ".stand '" + v.stand + "' bestaat niet (onbekend, betwist, ons, verloren)");
      text(v, ["naam", "plaats", "map", "geeft", "vraagt", "dreiging", "gezicht"], where);
      if (v.weten != null && !(typeof v.weten === "string" || (Array.isArray(v.weten) && v.weten.every(x => typeof x === "string")))) errors.push(where + ".weten moet tekst of een lijst met tekst zijn");
      if (lib) {
        if (full.plaats && !lib.byId[full.plaats]) warnings.push(where + ": kaartplaats '" + full.plaats + "' bestaat niet in deze setting");
        if (!lib.mapIds.some(id => position(full, lib, id))) warnings.push(where + ": geen plek op de kaart (geef plaats, of map met x en y); hij staat alleen in de lijst");
      }
    });
    group("middelen", MIDDEL, (v, full, where) => {
      if (!txt(full.naam)) errors.push(where + ": naam ontbreekt");
      if (v.soort != null && !SOORTEN[v.soort]) errors.push(where + ".soort moet bondgenoot of middel zijn");
      text(v, ["naam", "herkomst", "voorwaarde", "plek"], where);
      if (v.verloren != null && !(typeof v.verloren === "string" || typeof v.verloren === "boolean")) errors.push(where + ".verloren moet true, false of een korte reden zijn");
      if (v.plek && !(after.plekken || {})[v.plek]) warnings.push(where + ": plek '" + v.plek + "' staat niet in missie.plekken");
    });
    group("log", REGEL, (v, full, where) => { if (!txt(full.tekst)) errors.push(where + ": tekst ontbreekt"); });
    if (after.open !== true) warnings.push("de missiekaart is nog niet open: de spelers zien de laag niet (missie.open: true zodra hij in het verhaal is ingevoerd)");
    return out;
  }
  const dateOf = state => txt(state && state.inGame && state.inGame.date);
  /* Na een wijziging: veranderingen in het verloop zetten (alleen als de kaart al open was) en eigen regels een ronde geven.
     Past next.missie aan (als kopie) en geeft de nieuwe teksten terug. */
  function stamp(prev, next, round, datum) {
    const b = next && next.missie; if (!isObj(b)) return [];
    const a = (prev && isObj(prev.missie) && prev.missie) || {};
    const log = Object.assign({}, isObj(b.log) ? b.log : {}), added = [];
    let changed = false;
    Object.entries(log).forEach(([k, l]) => { if (isObj(l) && l.r == null) { log[k] = Object.assign({ r: round }, datum ? { datum: datum } : {}, l); changed = true; } });
    const add = tekst => {
      let i = 1, k;
      do { k = "r" + String(round).padStart(5, "0") + "_" + String(i++).padStart(2, "0"); } while (log[k]);
      log[k] = Object.assign({ r: round, tekst: tekst }, datum ? { datum: datum } : {});
      added.push(tekst); changed = true;
    };
    if (isOpen(prev) && isOpen(next)) {
      const oldP = a.plekken || {}, oldM = a.middelen || {};
      entries(b.plekken).forEach(([k, p]) => {
        const o = oldP[k], naam = txt(p.naam) || k, s = standOf(p.stand);
        if (!o) add(s === "onbekend" ? naam + " staat nu op de kaart" : naam + ": " + STANDS[s]);
        else if (standOf(o.stand) !== s) add(naam + ": van " + STANDS[standOf(o.stand)] + " naar " + STANDS[s]);
      });
      entries(b.middelen).forEach(([k, m]) => {
        const o = oldM[k], naam = txt(m.naam) || k;
        if (m.verloren && !(o && o.verloren)) add("Verloren: " + naam);
        else if (!o && !m.verloren) add("Gewonnen: " + naam);
        else if (o && o.verloren && !m.verloren) add("Weer terug: " + naam);
      });
    }
    if (!changed) return added;
    const keep = Object.keys(log).sort((x, y) => (Number((log[y] || {}).r) || 0) - (Number((log[x] || {}).r) || 0) || (x < y ? 1 : -1)).slice(0, LOG_MAX);
    next.missie = Object.assign({}, b, { log: keep.sort().reduce((o, k) => (o[k] = log[k], o), {}) });
    return added;
  }

  /* ---------- tekenen ---------- */
  /* elke stand heeft een eigen vorm én kleur */
  const SHAPES = {
    ons: '<path class="v" d="M16 2 28 7v8c0 7.5-5 12.5-12 15C9 27.5 4 22.5 4 15V7z"/><path class="t" d="m10 15.5 4.2 4.2L22.5 11"/>',
    betwist: '<path class="v" d="M16 1.5 30.5 16 16 30.5 1.5 16z"/><path class="t" d="M16 8.5v9M16 22.5v.6"/>',
    onbekend: '<circle class="v" cx="16" cy="16" r="13.5"/><path class="t" d="M12 12.5c0-5 8.2-5 8.2-.2 0 3.2-4.2 3.2-4.2 6.4M16 23.3v.6"/>',
    verloren: '<path class="v" d="M4 4h24v24H4z"/><path class="t" d="m10.5 10.5 11 11m0-11-11 11"/>'
  };
  const shape = stand => '<svg class="mvorm s-' + standOf(stand) + '" viewBox="0 0 32 32" aria-hidden="true">' + SHAPES[standOf(stand)] + "</svg>";
  const legendHtml = () => Object.keys(STANDS).map(s => "<span>" + shape(s) + STANDS[s] + "</span>").join("");

  function countsHtml(state) {
    const c = counts(state);
    return '<div class="msom">' + Object.keys(STANDS).filter(s => c[s]).map(s => "<span>" + shape(s) + "<b>" + c[s] + "</b> " + STANDS[s] + "</span>").join("") + "</div>";
  }
  function placeListHtml(state, o) {
    const l = places(state);
    if (!l.length) return '<p class="mleeg">Nog geen plekken op de missiekaart.</p>';
    return '<div class="mlijst">' + l.map(p => '<button type="button" class="mrij' + (p.key === o.sel ? " on" : "") + '" data-msel="' + o.esc(p.key) + '">' + shape(p.stand) +
      "<span><b>" + (p.nr != null ? o.esc(p.nr) + " · " : "") + o.esc(p.naam) + "</b><small>" + STANDS[p.stand] + (p.key === o.here ? " · jullie zijn hier" : "") + "</small></span></button>").join("") + "</div>";
  }
  function meanHtml(m, o) {
    const e = o.esc, lost = m.verloren ? (typeof m.verloren === "string" ? m.verloren : "") : null;
    return '<div class="card mmid' + (m.verloren ? " weg" : "") + '"><b>' + e(m.naam) + (m.aantal != null && m.aantal !== "" ? " × " + e(m.aantal) : "") + "</b>" +
      (txt(m.herkomst) ? "<div><i>Herkomst:</i> " + e(m.herkomst) + "</div>" : "") +
      (txt(m.voorwaarde) ? "<div><i>Voorwaarde:</i> " + e(m.voorwaarde) + "</div>" : "") +
      (m.verloren ? '<div class="mverlies">✕ Verloren' + (lost ? ": " + e(lost) : "") + "</div>" : "") + "</div>";
  }
  /* een plek: wat we weten, wat ze geeft en vraagt, bekende dreiging, het gezicht */
  function placeHtml(state, o) {
    const p = places(state).find(x => x.key === o.sel), e = o.esc;
    if (!p) return "";
    const part = (kop, v) => { const l = lines(v); return l.length ? "<h4>" + kop + "</h4>" + (l.length > 1 ? "<ul>" + l.map(x => "<li>" + e(x) + "</li>").join("") + "</ul>" : "<p>" + e(l[0]) + "</p>") : ""; };
    const face = txt(p.gezicht), body = part("Wat we weten", p.weten) + part("Geeft", p.geeft) + part("Vraagt", p.vraagt) + part("Bekende dreiging", p.dreiging) +
      (face ? '<h4>Gezicht</h4><div class="ppl mgez">' + (o.avatar ? o.avatar(face.split(",")[0].trim()) : "") + "<div><b>" + e(face) + "</b></div></div>" : "");
    const won = means(state).filter(m => m.plek === p.key);
    return '<div class="mplek"><h3>' + shape(p.stand) + " " + e(p.naam) + '</h3><span class="mstand s-' + p.stand + '">' + STANDS[p.stand] + "</span>" + (p.key === o.here ? ' <span class="mhier">jullie zijn hier</span>' : "") +
      (body || '<p class="mleeg">Nog niets bekend over deze plek.</p>') + (won.length ? "<h4>Van hier</h4>" + won.map(m => meanHtml(m, o)).join("") : "") + "</div>";
  }
  function meansHtml(state, o) {
    const all = means(state), lost = all.filter(m => m.verloren);
    if (!all.length) return '<p class="mleeg">Nog niets. Bondgenoten en middelen die jullie winnen, komen hier te staan.</p>';
    const group = (kop, l) => l.length ? "<h2>" + kop + " (" + l.length + ")</h2>" + l.map(m => meanHtml(m, o)).join("") : "";
    return Object.keys(SOORTEN).map(s => group(SOORTEN[s], all.filter(m => !m.verloren && m.soort === s))).join("") + group("Verloren", lost);
  }
  function timelineHtml(state, o) {
    const l = timeline(state);
    if (!l.length) return '<p class="mleeg">Nog niets veranderd.</p>';
    return '<ol class="mverloop">' + l.map(x => "<li><small>" + o.esc([x.datum, x.r ? "ronde " + x.r : ""].filter(Boolean).join(" · ")) + "</small>" + o.esc(x.tekst) + "</li>").join("") + "</ol>";
  }
  const TABS = { plek: "Plekken", hebben: "Wat we hebben", verloop: "Verloop" };
  /* het hele paneel naast (of onder) de kaart. o = { tab, sel, here, esc, avatar, extra (html boven de plekken) } */
  function panelHtml(state, o) {
    const tab = TABS[o.tab] ? o.tab : "plek", titel = txt(state && state.missie && state.missie.titel) || "De missie";
    const body = tab === "hebben" ? meansHtml(state, o) : tab === "verloop" ? timelineHtml(state, o)
      : (o.extra || "") + placeHtml(state, o) + "<h2>Alle plekken</h2>" + placeListHtml(state, o);
    return '<div class="mkop"><h3>⚑ ' + o.esc(titel) + "</h3>" + countsHtml(state) + '</div><div class="mtabs" role="tablist">' +
      Object.keys(TABS).map(t => '<button type="button" role="tab" aria-selected="' + (t === tab) + '" data-mtab="' + t + '"' + (t === tab ? ' class="on"' : "") + ">" + TABS[t] + "</button>").join("") + "</div>" + body;
  }

  return { STANDS: STANDS, isOpen: isOpen, places: places, means: means, timeline: timeline, counts: counts, placeId: placeId, position: position,
    normalize: normalize, check: check, stamp: stamp, dateOf: dateOf, shape: shape, legendHtml: legendHtml, placeHtml: placeHtml, panelHtml: panelHtml };
});
