/* Statistieken en ranglijsten van de D&D-app (dnd/).
   Eén bestand dat in de browser (window.DNDStats) en in Node (require, voor claude-dm.js en de test) werkt.

   Twee bronnen:
   1. De Stand, sleutel `stats` (bijgehouden door de DM, gaat dus mee met Terug en de Stand-versies):
      stats = { start:{y,m,d}, departed:{y,m,d}, low:{ Wulfgrim:{hp,max} }, saved:{ sleutel:{who,how,by:[...]} }, log:{ r231:{ fight:"De holle weg", pc:{ Wulfgrim:{dmg,hit,att,hits,kills,ko,heal,healn,taken,arrows,practice,ff} },
                money:{ found:{gp,sp,cp}, lost:{...}, given:{...} }, foes:{ killed, captured, freed } } } }
      Eén regel per ronde van de acties (sleutel r<ronde>); de app telt alles op, dus niemand hoeft totalen bij te houden.
      `low` (laagste HP ooit) zet claude-dm.js zelf bij elke apply en state-patch (updateLow).
   2. Vanzelf uit het verhaal: natural 20's en 1's, hoogste worp, beurten en woorden (uit de berichten), dagen (kalender),
      afgeronde opdrachten, bekenden en het geld dat nu op zak zit (Stand), bezochte plaatsen (kaart).
   Geen geheimen in dit bestand. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDStats = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const FIELDS = ["dmg", "hit", "att", "hits", "kills", "ko", "heal", "healn", "taken", "arrows", "practice", "ff"];
  const COINS = ["gp", "sp", "cp"];
  const FOES = ["killed", "captured", "freed"]; /* lot van de vijanden: gedood, gevangen genomen, laten gaan of gevlucht */
  const obj = x => (x && typeof x === "object" && !Array.isArray(x)) ? x : {};
  const num = x => { const n = Number(x); return isFinite(n) && n > 0 ? n : 0; };

  /* "Bauldog Aelthiri Vaüldiël" en "Bauldog" zijn dezelfde; bij een titel telt het tweede woord mee */
  const short = n => { const w = String(n == null ? "" : n).trim().split(/\s+/); return /^(chevalier|sir|lady|lord|broeder|zuster|meester)$/i.test(w[0]) && w[1] ? w[0] + " " + w[1] : w[0]; };

  /* ---------- logboek van de DM optellen ---------- */
  function totals(stats) {
    const log = obj(obj(stats).log), pc = {}, money = { found: {}, lost: {}, given: {} }, fights = [], foes = { killed: 0, captured: 0, freed: 0 };
    const byFight = {};
    Object.keys(log).map(k => [Number(String(k).replace(/\D/g, "")) || 0, log[k]]).sort((a, b) => a[0] - b[0]).forEach(([round, e]) => {
      e = obj(e);
      const name = e.fight ? String(e.fight) : "";
      let f = name ? byFight[name] : null;
      if (name && !f) { f = byFight[name] = { name, from: round, to: round, pc: {}, foes: { killed: 0, captured: 0, freed: 0 } }; fights.push(f); }
      if (f) f.to = round;
      Object.entries(obj(e.pc)).forEach(([who, v]) => {
        v = obj(v); who = short(who);
        [pc, f && f.pc].forEach(t => {
          if (!t) return;
          const r = t[who] || (t[who] = {});
          FIELDS.forEach(k => { r[k] = k === "hit" ? Math.max(r[k] || 0, num(v[k])) : (r[k] || 0) + num(v[k]); });
        });
      });
      FOES.forEach(k => { const n = num(obj(e.foes)[k]); foes[k] += n; if (f) f.foes[k] += n; });
      Object.keys(money).forEach(kind => COINS.forEach(c => { money[kind][c] = (money[kind][c] || 0) + num(obj(obj(e.money)[kind])[c]); }));
    });
    return { pc, money, fights, foes };
  }

  /* ---------- uit de berichten ---------- */
  /* d20-worpen uit "[worp: Label: 14 + 5 = 19 ...]"; schade, hit dice en losse optellingen tellen niet mee */
  function d20Rolls(text) {
    const out = [];
    (String(text || "").match(/\[worp:[^\]]*\]/g) || []).forEach(tag => {
      const body = tag.slice(6, -1).split(/·|\bschade\b\s*:/i)[0];
      const m = body.match(/^\s*([^\[\]=]*?):\s*(\d{1,2})\s*([+−-])\s*(\d{1,2})\s*=\s*(\d{1,3})/);
      if (!m) return;
      const label = m[1].replace(/\s*\(voordeel:.*$|\s*\(nadeel:.*$/i, "").trim(), nat = Number(m[2]);
      if (/^(schade|damage|hit die)/i.test(label) || nat < 1 || nat > 20) return;
      out.push({ label: label.replace(/\s*→.*$/, "").replace(/\s*\+.*$/, "").trim(), nat, total: Number(m[5]) });
    });
    return out;
  }
  const wordCount = t => (String(t || "").replace(/\[[^\]]*\]/g, " ").match(/[\p{L}\p{N}’'-]+/gu) || []).length;

  /* messages = lijst berichten; names = {spelernaam: personagenaam} */
  function fromMessages(messages, names) {
    const pc = {};
    (messages || []).forEach(m => {
      if (!m || m.type !== "action") return;
      const who = short(obj(names)[m.author] || m.author); if (!who) return;
      const r = pc[who] || (pc[who] = { actions: 0, words: 0, nat20: 0, nat1: 0, best: 0, bestLabel: "" });
      r.actions++; r.words += wordCount(m.text); r.avg = Math.round(r.words / r.actions);
      d20Rolls(m.text).forEach(x => {
        if (x.nat === 20) r.nat20++;
        if (x.nat === 1) r.nat1++;
        if (x.total > r.best) { r.best = x.total; r.bestLabel = x.label; }
      });
    });
    return pc;
  }

  /* ---------- tijd en geld ---------- */
  const dayNo = d => { const x = new Date(0); x.setUTCFullYear(Number(d.y), Number(d.m) - 1, Number(d.d)); x.setUTCHours(0, 0, 0, 0); return Math.round(x.getTime() / 864e5); };
  function daysBetween(start, now) { return (start && now && start.y && now.y) ? Math.max(0, dayNo(now) - dayNo(start)) : null; }

  /* wat de personages nu op zak hebben: inventory-regels GP, SP en CP */
  function purse(pcs, only) {
    const sum = {};
    Object.entries(obj(pcs)).forEach(([who, p]) => {
      if (only && only.length && only.indexOf(short(who)) < 0) return;
      (Array.isArray(obj(p).inventory) ? p.inventory : []).forEach(it => {
        const c = String((it && it.name) || "").toLowerCase();
        if (COINS.indexOf(c) >= 0) sum[c] = (sum[c] || 0) + num(it.qty);
      });
    });
    return sum;
  }
  const coins = o => COINS.filter(c => obj(o)[c] > 0).map(c => o[c] + " " + c.toUpperCase()).join(", ") || "0 GP";

  /* ---------- ranglijst: hoogste eerst, gelijke stand = gelijke plek ---------- */
  function rank(names, value) {
    const rows = names.map(n => ({ name: n, v: num(value(n)) })).sort((a, b) => b.v - a.v || String(a.name).localeCompare(String(b.name), "nl"));
    rows.forEach((r, i) => { r.place = i && rows[i - 1].v === r.v ? rows[i - 1].place : i + 1; });
    return rows;
  }

  /* ---------- laagste HP ooit ---------- */
  const lower = (a, b) => !b || a.hp / a.max < b.hp / b.max;
  const hpOf = p => { const h = obj(obj(p).hp), cur = Number(h.current), max = Number(h.max); return h.current != null && isFinite(cur) && max > 0 && cur < max ? { hp: Math.max(0, cur), max } : null; };
  /* opgeslagen dieptepunten, aangevuld met de HP van nu (de spelers passen die ook zelf aan) */
  function lows(stats, pcs) {
    const out = {};
    Object.entries(obj(obj(stats).low)).forEach(([who, v]) => { if (obj(v).max > 0) out[short(who)] = { hp: num(v.hp), max: num(v.max) }; });
    Object.entries(obj(pcs)).forEach(([who, p]) => { const v = hpOf(p); if (v && lower(v, out[short(who)])) out[short(who)] = v; });
    return out;
  }
  /* voor claude-dm.js: leg een nieuw dieptepunt vast in de Stand (alleen als die al statistieken bijhoudt) */
  function updateLow(state) {
    if (!state || !state.stats) return state;
    const low = lows(state.stats, state.pcs);
    if (Object.keys(low).length) state.stats = Object.assign({}, state.stats, { low });
    return state;
  }

  /* ---------- controle voor de DM: onbekende velden of niet-getallen in een nieuwe patch ---------- */
  function check(patchStats, knownPcs) {
    const out = [];
    Object.entries(obj(obj(patchStats).log)).forEach(([k, e]) => {
      if (e === null) return;
      if (!/^r\d+$/.test(k)) out.push("stats.log." + k + ": sleutel moet r<ronde> zijn");
      Object.entries(obj(obj(e).foes)).forEach(([f, n]) => { if (FOES.indexOf(f) < 0 || typeof n !== "number" || !isFinite(n) || n < 0) out.push("stats.log." + k + ".foes." + f + ": onbekend veld of geen getal"); });
      Object.entries(obj(obj(e).pc)).forEach(([who, v]) => {
        if (knownPcs && knownPcs.length && knownPcs.map(short).indexOf(short(who)) < 0) out.push("stats.log." + k + ": onbekend personage " + who);
        Object.entries(obj(v)).forEach(([f, n]) => { if (FIELDS.indexOf(f) < 0 || typeof n !== "number" || !isFinite(n) || n < 0) out.push("stats.log." + k + "." + who + "." + f + ": onbekend veld of geen getal"); });
        if (num(obj(v).hits) > num(obj(v).att)) out.push("stats.log." + k + "." + who + ": meer treffers (hits) dan aanvallen (att)");
      });
    });
    return out;
  }
  /* staan er aanvallen of schade in de acties, dan hoort er een regel in het logboek te komen */
  const needsEntry = actionTexts => (actionTexts || []).some(t => /\[worp:[^\]]*(attack|schade|damage|heal|cure)/i.test(t));

  /* ---------- scherm ---------- */
  const MEDAL = ["🥇", "🥈", "🥉"];
  /* o: {stats, pcs, npcs, map, names:[personages], players:{speler:personage}, calendar, inGameDate, quests, round, created, messages (null = laden), esc, now} */
  function html(o) {
    const esc = o.esc || (s => String(s)), t = totals(o.stats), m = o.messages ? fromMessages(o.messages, o.players) : null;
    const names = (o.names || []).slice(); Object.keys(t.pc).forEach(n => { if (names.indexOf(n) < 0) names.push(n); });
    const val = (src, field) => n => ((src && src[n]) || {})[field] || 0;
    const sum = field => names.reduce((a, n) => a + val(t.pc, field)(n), 0);
    const tile = (icon, big, label, sub) => '<div class="stattile"><span class="ti">' + icon + '</span><b>' + esc(big) + '</b><span>' + esc(label) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
    /* rows: [{name, place (0 = geen), text, width 0-100, extra}] */
    const card = (icon, title, sub, rows) => '<div class="card statboard"><h3>' + icon + ' ' + esc(title) + '</h3>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '<ol>' + rows.map(r =>
      '<li' + (r.place === 1 ? ' class="first"' : '') + '><span class="pl">' + (r.place ? (MEDAL[r.place - 1] || r.place + ".") : "–") + '</span><span class="nm">' + esc(r.name) + (r.extra ? ' <small>' + esc(r.extra) + '</small>' : '') + '</span><span class="vl">' + esc(r.text) + '</span><i style="width:' + Math.round(r.width) + '%"></i></li>').join("") + '</ol></div>';
    const board = (icon, title, src, field, unit, sub, extra) => {
      const rows = rank(names, val(src, field)), top = rows.length ? rows[0].v : 0;
      return card(icon, title, sub, rows.map(r => ({ name: r.name, place: r.v ? r.place : 0, text: r.v + (unit ? ' ' + unit : ''), width: top ? r.v / top * 100 : 0, extra: extra ? extra(r.name) : "" })));
    };
    /* trefzekerheid: aandeel rake aanvallen; wie nooit aanviel staat onderaan */
    const accuracy = () => {
      const pct = n => { const a = val(t.pc, "att")(n); return a ? Math.round(val(t.pc, "hits")(n) / a * 100) : 0; };
      return card("🎯", "Trefzekerheid", "Rake aanvallen in gevechten", rank(names, pct).map(r => { const a = val(t.pc, "att")(r.name); return { name: r.name, place: a ? r.place : 0, text: a ? r.v + "%" : "–", width: r.v, extra: a ? val(t.pc, "hits")(r.name) + " van " + a : "" }; }));
    };
    /* op het randje: hoe laag stond de HP op het slechtste moment (laagste aandeel eerst) */
    const edge = () => {
      const low = lows(o.stats, o.pcs), depth = n => low[n] ? Math.round((1 - low[n].hp / low[n].max) * 1000) : 0;
      return card("🩸", "Op het randje", "Laagste HP ooit", rank(names, depth).map(r => ({ name: r.name, place: low[r.name] ? r.place : 0, text: low[r.name] ? low[r.name].hp + " van " + low[r.name].max + " HP" : "nooit geraakt", width: r.v / 10 })));
    };
    const saved = Object.values(obj(obj(o.stats).saved)).filter(x => x && x.who);
    const savedBy = n => saved.filter(x => (Array.isArray(x.by) ? x.by : []).map(short).indexOf(n) >= 0).length;

    const days = daysBetween(obj(o.stats).start, o.calendar);
    const real = o.created ? Math.max(1, Math.ceil(((o.now || Date.now()) - o.created) / 864e5)) : null;
    const done = (obj(o.quests).completed || []).length;
    const practice = sum("practice");
    const known = Object.values(obj(o.npcs)), foes = known.filter(v => /vijand|gevang/i.test(String(obj(v).group || ""))).length;
    const road = daysBetween(obj(o.stats).departed, o.calendar);
    const visited = Object.values(obj(obj(o.map).visited)).filter(v => v && v.name).sort((a, b) => (a.first && b.first ? dayNo(a.first) - dayNo(b.first) : 0));
    const spots = visited.reduce((a, v) => a + Math.max(1, Object.keys(obj(v.locs)).length), 0);

    let h = '<div class="statgrid">' +
      (days != null ? tile("📅", days, days === 1 ? "dag verlopen" : "dagen verlopen", o.inGameDate ? "nu " + o.inGameDate : "") : "") +
      tile("⏳", o.round || 0, "rondes gespeeld", real ? "in " + real + " echte dagen" : "") +
      tile("⚔️", t.fights.length, t.fights.length === 1 ? "gevecht" : "gevechten", "") +
      tile("📜", done, "opdrachten afgerond", "") +
      tile("🏹", sum("arrows"), "pijlen verschoten", practice ? "plus " + practice + " op de oefenbaan" : "") +
      tile("💰", coins(t.money.found), "buitgemaakt", "nu op zak: " + coins(purse(o.pcs, o.names))) +
      (COINS.some(c => t.money.lost[c]) ? tile("🕳️", coins(t.money.lost), "afgepakt of verloren", "") : "") +
      (known.length ? tile("🤝", known.length, "bekenden", foes ? "waarvan " + foes + " vijand of gevangene" : "") : "") +
      (road != null ? tile("🧭", road, road === 1 ? "dag op reis" : "dagen op reis", "sinds het vertrek") : "") +
      (visited.length ? tile("🗺️", spots, "plekken bezocht", "in " + visited.length + " gebieden") : "") +
      (saved.length ? tile("🛟", saved.length, "keer iemand gered", "") : "") +
      '</div>';

    const fate = [["killed", "💀", "Gedood"], ["captured", "⛓️", "Gevangen genomen"], ["freed", "🕊️", "Laten gaan of ontsnapt"]];
    const foeTotal = fate.reduce((a, x) => a + t.foes[x[0]], 0);
    if (foeTotal) {
      const spared = t.foes.captured + t.foes.freed;
      h += '<h2>Lot van de vijanden</h2><div class="card statboard"><p><b>' + t.foes.killed + '</b> gedood tegenover <b>' + spared + '</b> in leven gelaten</p><ol>' +
        fate.map(x => '<li><span class="pl">' + x[1] + '</span><span class="nm">' + x[2] + '</span><span class="vl">' + t.foes[x[0]] + ' <small>(' + Math.round(t.foes[x[0]] / foeTotal * 100) + '%)</small></span><i style="width:' + Math.round(t.foes[x[0]] / foeTotal * 100) + '%"></i></li>').join("") +
        '</ol><small>Alle vijanden uit de gevechten, ook wie door een metgezel werd verslagen of gevangen. Dieren tellen niet mee.</small></div>';
    }

    h += '<h2>Ranglijsten</h2><div class="statboards">' +
      board("🗡️", "Schade", t.pc, "dmg", "", "Alle rake klappen bij elkaar") +
      accuracy() +
      board("💀", "Kills", t.pc, "kills", "", "") +
      board("💥", "Grootste klap", t.pc, "hit", "", "Meeste schade met één aanval") +
      board("🕊️", "Gespaard", t.pc, "ko", "", "Bewusteloos geslagen of tot overgave gebracht") +
      board("✚", "Genezen", t.pc, "heal", "HP", "HP teruggegeven aan anderen", n => val(t.pc, "healn")(n) ? "(" + val(t.pc, "healn")(n) + "× geholpen)" : "") +
      board("🤦", "Friendly Fire", t.pc, "ff", "", "Schade aan eigen partyleden") +
      board("🛡️", "Klappen geïncasseerd", t.pc, "taken", "HP", "Zelf opgelopen schade") +
      edge() +
      (saved.length ? card("🛟", "Redders", "Mensen bevrijd, gered of geholpen", rank(names, savedBy).map((r, i, all) => ({ name: r.name, place: r.v ? r.place : 0, text: r.v + " ×", width: all[0].v ? r.v / all[0].v * 100 : 0 }))) : "") +
      (m ? board("✨", "Natural 20's", m, "nat20", "×", "") +
        board("🫠", "Natural 1's", m, "nat1", "×", "") +
        board("🎲", "Hoogste worp", m, "best", "", "d20 met bonus", n => (m[n] && m[n].bestLabel) || "") +
        board("💬", "Meest aan het woord", m, "words", "", "Aantal woorden in de acties", n => m[n] ? m[n].actions + " beurten" : "") +
        board("📝", "Woorden per beurt", m, "avg", "", "Gemiddeld aantal woorden per actie")
        : '<div class="card"><p>Worpen en beurten tellen…</p></div>') +
      '</div>';

    if (saved.length) h += '<h2>Gered en geholpen</h2><div class="card">' + saved.map(x => '<p><b>' + esc(x.who) + '</b>' + (x.how ? ': ' + esc(x.how) : '') + ' <small>(' + esc((Array.isArray(x.by) ? x.by : []).join(", ")) + ')</small></p>').join("") + '</div>';
    if (visited.length) h += '<h2>Reisverslag</h2><details class="card"><summary><b>Bezochte gebieden</b> <small>' + visited.length + '</small></summary><table class="stattab"><tr><th>Gebied</th><th>Plekken</th><th>Eerste keer</th></tr>' +
      visited.map(v => '<tr><th>' + esc(v.name) + '</th><td>' + Math.max(1, Object.keys(obj(v.locs)).length) + '</td><td>' + (v.first ? v.first.d + "-" + v.first.m : "") + '</td></tr>').join("") + '</table></details>';

    if (t.fights.length) h += '<h2>Per gevecht</h2>' + t.fights.slice().reverse().map(f =>
      '<details class="card"><summary><b>' + esc(f.name) + '</b> <small>ronde ' + f.from + (f.to !== f.from ? "–" + f.to : "") + '</small></summary>' +
      (f.foes.killed + f.foes.captured + f.foes.freed ? '<p><small>Vijanden: ' + fate.filter(x => f.foes[x[0]]).map(x => f.foes[x[0]] + " " + x[2].toLowerCase()).join(", ") + '</small></p>' : '') +
      '<table class="stattab"><tr><th></th><th>Schade</th><th>Raak</th><th>Kills</th><th>Gespaard</th><th>Genezen</th></tr>' +
      names.filter(n => f.pc[n]).map(n => '<tr><th>' + esc(n) + '</th><td>' + f.pc[n].dmg + '</td><td>' + (f.pc[n].att ? f.pc[n].hits + "/" + f.pc[n].att : "–") + '</td><td>' + f.pc[n].kills + '</td><td>' + f.pc[n].ko + '</td><td>' + f.pc[n].heal + '</td></tr>').join("") +
      '</table></details>').join("");

    h += '<p><small>De DM telt mee tijdens het spel; worpen, beurten, tijd en geld op zak komen vanzelf uit het verhaal. Schade waarvoor niemand dobbelstenen gooide telt niet mee.' + (obj(o.stats).note ? ' ' + esc(o.stats.note) : '') + '</small></p>';
    return h;
  }

  return { FIELDS, short, lows, updateLow, totals, d20Rolls, fromMessages, daysBetween, purse, coins, rank, check, needsEntry, html };
});
