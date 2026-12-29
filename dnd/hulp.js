/* Hulp voor spelers (dnd/): regeluitleg op tik, "Wat kan ik doen?" en de uitleg van de app.
   Eén bestand voor browser (window.DNDHulp) en Node (tests: node dnd/tools/test-hulp.js). De teksten staan in hulp-regels.js. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./hulp-regels.js"), null);
  else root.DNDHulp = factory(root.DNDRegels, root);
})(typeof self !== "undefined" ? self : this, function (R, win) {
  "use strict";
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const low = s => String(s).toLowerCase();
  let conditions = []; /* [[naam, kort, uitleg]] uit tracker.js */

  function allTerms() {
    const have = new Set(R.terms.map(t => t.name));
    return R.terms.concat(conditions.filter(c => !have.has(c[0])).map(c => ({ name: c[0], text: c[2], alt: [] })));
  }
  const findSpell = n => R.spells.find(s => low(s.name) === low(n)) || null;
  const findTerm = n => allTerms().find(t => low(t.name) === low(n) || t.alt.some(a => low(a) === low(n))) || null;

  /* ---------- tikbare regelwoorden ----------
     In gewone tekst alleen termen die niet toevallig als gewoon woord voorkomen; spreuknamen alleen in de spreukenlijst. */
  const AMBIG = new Set(["action", "actions", "attack", "dash", "help", "hide", "influence", "ready", "search", "study", "utilize", "cover", "voordeel", "nadeel", "ritual", "ritueel", "initiative"]);
  function linker(entries, flags) {
    const map = new Map(); entries.forEach(e => { if (!map.has(esc(e[0]))) map.set(esc(e[0]), e[1]); });
    if (!map.size) return s => esc(s);
    const re = new RegExp("(?<![\\p{L}\\p{N}])(" + [...map.keys()].sort((a, b) => b.length - a.length).map(escRe).join("|") + ")(?![\\p{L}\\p{N}])", flags);
    const lower = flags.indexOf("i") >= 0 ? new Map([...map].map(([k, v]) => [low(k), v])) : null;
    return s => esc(s).replace(re, m => '<span class="nm" role="button" tabindex="0" data-rule="' + esc(lower ? lower.get(low(m)) : map.get(m)) + '">' + m + "</span>");
  }
  const termEntries = () => { const out = []; allTerms().forEach(t => [t.name].concat(t.alt).forEach(n => { if (!AMBIG.has(low(n))) out.push([n, "term:" + t.name]); })); return out; };
  /* tekst (nog niet ge-escaped) naar html met tikbare regeltermen */
  /* spreuknamen van meer woorden zijn ook in gewone tekst eenduidig ("Speak with Animals"; niet "Light" of "Shield") */
  const longSpells = () => R.spells.filter(s => s.name.indexOf(" ") > 0).map(s => [s.name, "spell:" + s.name]);
  function linkTerms(text) { return linker(longSpells().concat(termEntries()), "gu")(String(text || "")); }
  /* spreukenlijst van het blad: spreuknamen en regeltermen */
  function linkSpells(text) { return linker(R.spells.map(s => [s.name, "spell:" + s.name]).concat(termEntries()), "gu")(String(text || "")); }

  /* spreuken die letterlijk in de tekst van het blad staan */
  function spellsIn(text) {
    let t = String(text || ""); const found = [];
    R.spells.slice().sort((a, b) => b.name.length - a.name.length).forEach(s => {
      const re = new RegExp("(?<![\\p{L}\\p{N}])" + escRe(s.name) + "(?![\\p{L}\\p{N}])", "u");
      if (re.test(t)) { found.push(s); t = t.split(s.name).join(" "); }
    });
    return found.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  }

  /* ---------- regelkaart en zoeken ---------- */
  const levelName = l => l === 0 ? "Cantrip" : "Spreuk van level " + l;
  const NOTE = '<small class="hknote">Korte samenvatting. Bij twijfel geldt het Player\'s Handbook (2024).</small>';
  function ruleHtml(id) {
    const i = String(id).indexOf(":"), kind = id.slice(0, i), name = id.slice(i + 1);
    if (kind === "spell") {
      const s = findSpell(name); if (!s) return null;
      return "<h3>" + esc(s.name) + "</h3><small>" + levelName(s.level) + (s.conc ? " · " + linkTerms("Concentration") : "") + "</small>" +
        '<div class="hkfacts"><div><small>Casten</small> ' + esc(R.TIME[s.time]) + "</div><div><small>Bereik</small> " + esc(s.range) + "</div><div><small>Duur</small> " + esc(s.dur) + "</div></div><p>" + linkTerms(s.text) + "</p>" + NOTE;
    }
    const t = findTerm(name); if (!t) return null;
    return "<h3>" + esc(t.name) + "</h3><p>" + esc(t.text) + "</p>" + NOTE;
  }
  function search(q) {
    const s = low(String(q || "").trim()); if (s.length < 2) return [];
    const hit = (name, extra) => low(name).indexOf(s) >= 0 ? (low(name).indexOf(s) === 0 ? 0 : 1) : (extra && low(extra).indexOf(s) >= 0 ? 2 : -1);
    const out = [];
    allTerms().forEach(t => { const r = hit(t.name, t.alt.join(" ") + " " + t.text); if (r >= 0) out.push({ id: "term:" + t.name, name: t.name, sub: "Regel", r }); });
    R.spells.forEach(x => { const r = hit(x.name, x.text); if (r >= 0) out.push({ id: "spell:" + x.name, name: x.name, sub: levelName(x.level), r }); });
    return out.sort((a, b) => a.r - b.r || a.name.localeCompare(b.name)).slice(0, 30);
  }

  /* ---------- Wat kan ik doen? ---------- */
  /* features van het blad als blokken {name, text}: "Naam: uitleg" of een kopregel met uitleg eronder */
  function featureBlocks(raw) {
    const out = []; let head = null;
    String(raw || "").split("\n").forEach(l0 => {
      const l = l0.trim(); if (!l) return;
      const m = l.match(/^([^:.]{2,60}):\s+(.+)$/);
      if (m) { out.push({ name: m[1].trim(), text: m[2].trim() }); head = null; }
      else if (l.length <= 42 && !/[.;]$/.test(l)) { head = { name: l, text: "" }; out.push(head); }
      else if (head) head.text += (head.text ? " " : "") + l;
    });
    return out.filter(b => b.text);
  }
  const title = s => /[a-z]/.test(s) ? s : low(s).replace(/(^|[\s-])\p{L}/gu, m => m.toUpperCase());
  /* o: {char, attacks:[{label,bonus,damage,key}], classFeats:[[naam,uitleg]], resources:[tekst], speed, extra:[{section,name,sub,text,say,key,monk,man,covers}]}
     extra = class-opties die niet uit de features te halen zijn (bv. de Focus-opties van een Monk); een onbekende section komt na Bonus Action */
  function actionPlan(o) {
    const c = o.char || {}, lv = Number(c.level) || 0;
    /* "Pass without Trace (vanaf level 5)" telt pas vanaf dat level */
    const spells = spellsIn(c.spells).filter(s => { const m = new RegExp(s.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\(vanaf level (\\d+)\\)", "i").exec(String(c.spells || "")); return !m || !lv || Number(m[1]) <= lv; });
    const feats = new Map();
    (o.classFeats || []).forEach(f => feats.set(low(f[0]), { name: f[0], text: f[1] }));
    /* wat op het blad staat is specifieker dan de algemene klassetekst (bv. "Fighting Style: Protection ..." tegenover "Kies een Fighting Style") */
    featureBlocks(c.features).forEach(b => { if (!/\d$/.test(b.name) && !/^level \d+\b/i.test(b.name)) { /* "LEVEL 4 (...)": een level-up-samenvatting, geen eigen mogelijkheid */ const o = feats.get(low(b.name)); feats.set(low(b.name), { name: o ? o.name : title(b.name), text: b.text }); } });
    const withTime = t => spells.filter(s => s.time === t).map(s => ({ name: s.name, sub: (s.level ? "level " + s.level : "cantrip") + " · " + s.range + (s.conc ? " · concentratie" : ""), rule: "spell:" + s.name, say: "Ik cast " + s.name + "." }));
    const basic = names => names.map(n => ({ name: n[0], sub: "", rule: "term:" + n[0], say: n[1] }));
    const extra = (o.extra || []).filter(x => x && x.section && x.name);
    const extraIn = t => extra.filter(x => x.section === t).map(x => ({ name: x.name, sub: x.sub || "", text: x.text, say: x.say === null ? null : x.say || "Ik gebruik " + x.name + ".", key: x.key, monk: x.monk, man: x.man, heal: x.heal })); /* say null = iets passiefs, zonder Kies-knop */
    const own = new Set(extra.flatMap(x => [low(x.name)].concat((x.covers || []).map(low)))); /* covers: features die door deze opties al uitgelegd zijn */
    const feat = re => [...feats.values()].filter(f => re.test(f.text) && !own.has(low(f.name))).map(f => ({ name: f.name, sub: "", text: f.text, say: "Ik gebruik " + f.name + "." }));
    const sections = [
      { title: "Action", items: (o.attacks || []).map(a => ({ name: a.label, sub: a.bonus + (a.damage ? " · " + a.damage : ""), key: a.key, say: "Ik val aan met " + a.label + "." })).concat(withTime("A"), extraIn("Action")),
        basic: basic([["Dash", "Ik doe een Dash."], ["Disengage", "Ik doe Disengage."], ["Dodge", "Ik doe Dodge."], ["Help", "Ik help "], ["Hide", "Ik probeer me te verstoppen."], ["Influence", "Ik probeer te overtuigen: "], ["Ready", "Ik bereid voor: als "], ["Search", "Ik zoek "], ["Study", "Ik onderzoek "], ["Utilize", "Ik gebruik "]]) },
      { title: "Bonus Action", items: withTime("B").concat(extraIn("Bonus Action"), feat(/bonus action/i)) },
      ...[...new Set(extra.map(x => x.section))].filter(t => !["Action", "Bonus Action", "Reaction", "Langer dan een actie"].includes(t)).map(t => ({ title: t, items: extraIn(t) })),
      { title: "Reaction", items: basic([["Opportunity Attack", "Als een vijand uit mijn bereik loopt, doe ik een Opportunity Attack."]]).concat(withTime("R"), extraIn("Reaction"), feat(/\breacti(on|e)\b/i)) },
      { title: "Langer dan een actie", items: withTime("L") }
    ].filter(s => s.items.length || s.basic && s.title === "Action");
    return { sections, resources: (o.resources || []).filter(Boolean), speed: o.speed || c.speed || 30 };
  }

  /* ---------- uitleg van de app ---------- */
  const GUIDE = [
    ["Het verhaal", "Op <b>Spel</b> lees je wat de DM vertelt. Tik op een <u>gestippelde naam</u> voor wat je over die persoon of plek weet. Met <b>🔊</b> hoor je de tekst. Tik op een kaart in de partybalk voor hulpbronnen en condities."],
    ["Jouw beurt", "Typ onderin wat je doet, in gewone woorden. Vraagt de DM een worp, open dan <b>🎲 Worp</b>: kies de worp, vul je dobbelsteen in of tik <b>Gooi voor mij</b>. Daarna <b>Verstuur</b>."],
    ["Weet je niet wat kan?", "Speel je D&amp;D, tik dan <b>❔ Wat kan ik doen?</b> voor je aanvallen, spreuken en andere mogelijkheden. Alles wat je zelf bedenkt mag ook."],
    ["Het gevecht", "Op de gevechtskaart tik je een vakje om te lopen en een token om te zien wie het is; een vijand wordt dan je doelwit en je tikt eronder je aanval aan. Een rond paardje rechtsboven op een token betekent dat die te paard zit: het token is dan 2x2 vakken en loopt 60 ft. Tik in de initiatiefbalk op een naam om die op de kaart te vinden. <b>Laatste beurt</b> toont de worpen en herhaalt wat er gebeurde, en met <b>⤢</b> maak je de kaart groot."],
    ["Terugkijken", "<b>Dagboek</b> bewaart samenvattingen, opdrachten, brieven en wat je weet, met een zoekfunctie. <b>Karakter</b> is je blad, met tabbladen voor acties, spreuken, uitrusting en verhaal. <b>Kaart</b> opent bij de partij; met ⤢ zie je de hele wereld."],
    ["Samen sturen", "Onder de laatste vertelling geef je met <b>👍</b> en <b>👎</b> aan waar je meer of minder van wilt; onder <b>⋯</b> staan bewerken en terugdraaien. Onder <b>Meer → Grenzen van dit verhaal</b> zet je wat niet mag voorkomen. De DM houdt er rekening mee."],
    ["Instellen", "Onder <b>Meer → Instellingen</b> kies je lettergrootte, achtergrond, voorleesstem en een melding als je aan de beurt bent. Daar staat ook hoe je de app op je beginscherm zet."]
  ];
  /* rules false: een ander spelsysteem dan D&D 2024; dan geen stap en geen zoekveld over D&D-regels */
  const guideHtml = rules => GUIDE.filter(g => rules !== false || g[0] !== "Weet je niet wat kan?").map(g => '<div class="hkstep"><b>' + g[0] + "</b><div>" + g[1] + "</div></div>").join("");
  const SEEN = "dnd_uitleg_gezien";
  const seen = () => { try { return win.localStorage.getItem(SEEN) === "1"; } catch (e) { return true; } };
  const markSeen = () => { try { win.localStorage.setItem(SEEN, "1"); } catch (e) { /* privévenster */ } };

  /* ---------- venster ---------- */
  let stack = [], from = null;
  const el = () => win.document.getElementById("hk");
  function draw() {
    const o = el(), page = stack[stack.length - 1]; if (!o || !page) return;
    const box = o.firstChild;
    box.setAttribute("aria-label", page.label);
    box.innerHTML = (stack.length > 1 ? '<button type="button" class="b alt sm" data-hkback="1">‹ Terug</button>' : "") + page.html +
      '<div class="row" style="margin-top:12px"><button type="button" class="b alt" data-hkclose="1">Sluiten</button></div>';
    box.scrollTop = 0; if (page.wire) page.wire(box);
  }
  function close() { const o = el(); if (!o) return; o.remove(); stack = []; markSeen(); if (from && from.isConnected) from.focus(); from = null; }
  /* page: {label, html, wire(box)}; replace = nieuw venster in plaats van een stap dieper */
  function open(page, replace) {
    const d = win.document;
    if (!el()) {
      from = d.activeElement; stack = [];
      const o = d.createElement("div"); o.id = "hk"; o.innerHTML = '<div class="hkbox" role="dialog" aria-modal="true" tabindex="-1"></div>';
      o.addEventListener("click", ev => {
        if (ev.target === o || ev.target.closest("[data-hkclose]")) return close();
        if (ev.target.closest("[data-hkback]")) { stack.pop(); return draw(); }
      });
      d.body.appendChild(o);
    }
    if (replace) stack = [];
    stack.push(page); draw(); el().firstChild.focus();
  }
  const showRule = id => { const h = ruleHtml(id); if (h) open({ label: "Regeluitleg", html: h }); };
  function showHelp(first, opts) {
    const rules = !opts || opts.rules !== false;
    open({ label: "Uitleg", html: "<h3>" + (first ? "Welkom bij het vuur" : "Zo werkt het") + "</h3>" + guideHtml(rules) +
      (rules ? '<h3 style="margin-top:14px">Regels opzoeken</h3><input type="search" id="hkq" placeholder="bv. concentratie, Fog Cloud, Dash" aria-label="Regel of spreuk zoeken"><div id="hkres"></div>' : "") +
      (first ? '<small class="hknote">Je vindt deze uitleg terug met de knop <b>?</b> rechtsboven.</small>' : ""),
      wire: box => {
        const i = box.querySelector("#hkq"), r = box.querySelector("#hkres"); if (!i) return;
        const upd = () => { stack[stack.length - 1].q = i.value; const hits = search(i.value);
          r.innerHTML = hits.map(h => '<button type="button" class="hkhit" data-rule="' + esc(h.id) + '"><b>' + esc(h.name) + "</b><small>" + esc(h.sub) + "</small></button>").join("") || (i.value.trim().length > 1 ? '<small class="hknote">Niets gevonden.</small>' : ""); };
        i.addEventListener("input", upd); i.value = stack[stack.length - 1].q || ""; upd();
      } }, true);
  }
  /* plan uit actionPlan; use(item) zet de keuze in de actie (null als je niet aan de beurt bent) */
  function showActions(plan, use) {
    const list = [];
    const row = it => { const i = list.push(it) - 1;
      return '<div class="hkact"><button type="button" class="hkname" data-hkinfo="' + i + '"><b>' + esc(it.name) + "</b>" + (it.sub ? "<small>" + esc(it.sub) + "</small>" : "") + "</button>" +
        (use && it.say !== null ? '<button type="button" class="b sm" data-hkuse="' + i + '" aria-label="Zet in mijn actie: ' + esc(it.name) + '">Kies</button>' : "") + "</div>"; };
    const html = "<h3>Wat kan ik doen?</h3><small class=\"hknote\">Op je beurt: bewegen (tot " + esc(plan.speed) + " ft), één Action, soms een Bonus Action. Tik op een naam voor uitleg" + (use ? "; <b>Kies</b> zet hem in je actie." : ".") + "</small>" +
      (plan.resources.length ? '<div class="hkres">' + plan.resources.map(r => '<span class="chip">' + esc(r) + "</span>").join("") + "</div>" : "") +
      plan.sections.map(s => "<h2>" + esc(s.title) + "</h2>" + s.items.map(row).join("") + (s.basic ? "<details><summary>Altijd mogelijk</summary>" + s.basic.map(row).join("") + "</details>" : "")).join("") +
      '<small class="hknote">Dit lijstje komt van je karakterblad en is niet uitputtend. Iets anders bedenken mag altijd.</small>';
    open({ label: "Wat kan ik doen", html, wire: box => {
      box.querySelectorAll("[data-hkinfo]").forEach(b => b.addEventListener("click", () => { const it = list[b.dataset.hkinfo];
        if (it.rule) showRule(it.rule); else open({ label: it.name, html: "<h3>" + esc(it.name) + "</h3><p>" + linkTerms(it.text || it.sub) + "</p>" }); }));
      box.querySelectorAll("[data-hkuse]").forEach(b => b.addEventListener("click", () => { const it = list[b.dataset.hkuse]; close(); use(it); }));
    } }, true);
  }

  if (win && win.document) {
    win.document.addEventListener("click", e => { const t = e.target.closest("[data-rule]"); if (t) showRule(t.dataset.rule); });
    win.document.addEventListener("keydown", e => {
      if (e.key === "Escape") close();
      else if ((e.key === "Enter" || e.key === " ") && e.target.dataset && e.target.dataset.rule && e.target.tagName !== "BUTTON") { e.preventDefault(); showRule(e.target.dataset.rule); }
    });
  }

  return { setConditions: l => { conditions = l || []; }, findSpell, findTerm, linkTerms, linkSpells, spellsIn, ruleHtml, search, featureBlocks, actionPlan, guideHtml, seen, markSeen, open, close, showRule, showHelp, showActions };
});
