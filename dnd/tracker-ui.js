/* Venster "Mijn status": condities, concentratie, death saves, hulpbronnen en rusten van je eigen personage.
   Logica in tracker.js. Gebruikt de globale gegevens van index.html (getState, turn, db, cp, cid, myChar, esc). */
const TrackUI = (function () {
  "use strict";
  let open = false, note = "", armed = false, rest = "", busy = false;
  const q = s => document.querySelector(s);
  const own = () => { const c = myChar(); if (!c) return null; const p = ((getState().pcs) || {})[c.name]; return p ? { c, p } : null; };
  const editable = () => !!(turn && turn.status === "waiting");
  /* concentratie, death saves, D&D-condities en rusten horen bij D&D en het verwante Wizarding World-systeem; andere spelsystemen houden alleen hulpbronnen over */
  const dnd = c => !isGen(c) || DNDGenSheet.kindOf(RSof(c)) === "d20";
  const twoD6 = c => isGen(c) && DNDGenSheet.kindOf(RSof(c)) === "2d6"; /* Avatar Legends: Fatigue en Conditions */
  const AVATAR = ["Afraid", "Angry", "Guilty", "Insecure", "Troubled"];
  const usable = o => dnd(o.c) || twoD6(o.c) || Object.keys(o.p.resources || {}).length > 0;

  /* regel onder de vraag van de DM: knop, plus wat nu aandacht vraagt */
  function line() {
    const o = window.Tracker && own(); if (!o || !usable(o)) return "";
    if (!dnd(o.c)) return '<div class="trkline"><button type="button" class="b alt sm" data-track="1">🩹 Mijn status</button>' + (twoD6(o.c) ? Tracker.conditions(o.p).map(x => '<span class="chip bad">' + esc(x) + "</span>").join("") : "") + "</div>";
    const dying = Tracker.hpCur(o.p) === 0, d = o.p.deathSaves || {};
    return '<div class="trkline"><button type="button" class="b alt sm" data-track="1">🩹 Mijn status</button>' +
      (dying ? '<span class="chip bad">☠ 0 HP · death saves ' + (d.success || 0) + " ✔ " + (d.fail || 0) + " ✘</span>" : "") +
      (o.p.concentration ? '<span class="chip" title="Neem je schade? Doe een Constitution save (DC 10, of de helft van de schade als dat hoger is).">◎ ' + esc(o.p.concentration) + "</span>" : "") +
      Tracker.conditions(o.p).map(x => '<span class="chip bad">' + esc(x) + "</span>").join("") + "</div>";
  }
  async function act(op) {
    const o = own(); if (!o || busy) return;
    if (!editable()) { note = "De DM is bezig; pas dit na de beurt aan."; return draw(); }
    busy = true; note = ""; let log = null;
    try {
      const r = await db.ref(cp("state")).transaction(cur => {
        if (cur == null) return cur;
        let s; try { s = JSON.parse(cur); } catch (e) { return; }
        const res = Tracker.apply(s, o.c.name, o.c, op); if (!res) { log = null; return; }
        log = res.log; return JSON.stringify(res.state);
      });
      note = r.committed && log ? "✔ " + log : "Er verandert niets.";
    } catch (e) { note = "Opslaan mislukt: " + e.message; }
    busy = false; draw();
  }
  function body(o) {
    const { c, p } = o, hp = p.hp && typeof p.hp === "object" ? p.hp : { current: p.hp }, cur = Tracker.hpCur(p), dis = editable() ? "" : " disabled";
    const btn = (attr, label, cls) => '<button type="button" class="b sm ' + (cls || "alt") + '" ' + attr + dis + ">" + label + "</button>";
    let h = "<h3>" + esc(c.name) + (twoD6(c) ? "" : ' <small>HP ' + esc(cur == null ? "?" : cur) + (hp.max ? " / " + esc(hp.max) : "") + (hp.temp ? " (+" + esc(hp.temp) + ")" : "") + "</small>") + "</h3>";
    if (!editable()) h += '<p class="trkwarn">De DM is bezig; je kunt nu alleen kijken.</p>';
    const full = dnd(c);
    if (full && cur === 0) {
      const d = p.deathSaves || {}, dots = (n, ch) => [0, 1, 2].map(i => i < (n || 0) ? ch : "○").join(" ");
      h += '<section class="trkdying"><b>☠ Death saves</b><div>Gelukt ' + dots(d.success, "●") + " · Mislukt " + dots(d.fail, "✘") + "</div>" +
        ((d.success || 0) >= 3 ? "<p>Je bent stabiel.</p>" : (d.fail || 0) >= 3 ? "<p>Drie keer mislukt: je personage sterft.</p>" :
          '<div class="trkrow">Aan het begin van je beurt: <input type="number" id="trknat" inputmode="numeric" min="1" max="20" placeholder="d20">' + btn('data-ds="1"', "Invoeren", "") + "</div><small>10 of hoger lukt; een 1 telt als twee mislukkingen; met een 20 sta je op met 1 HP.</small>") + "</section>";
    }
    if (twoD6(c)) {
      const f = p.fatigue && typeof p.fatigue === "object" ? p.fatigue : { current: p.fatigue }, fc = Number(f.current != null ? f.current : f.cur) || 0, on = Tracker.conditions(p).map(x => x.toLowerCase());
      h += '<section><b>Fatigue</b><div class="trkres"><span>Fatigue</span>' + btn('data-meter="fatigue" data-d="-1" aria-label="Fatigue wissen"', "−") + "<em>" + fc + " / " + esc(f.max || 5) + "</em>" + btn('data-meter="fatigue" data-d="1" aria-label="Fatigue markeren"', "+") + "</div></section>" +
        '<section><b>Conditions</b><div class="trkrow trkconds">' + AVATAR.map(n => { const a = on.includes(n.toLowerCase()); return btn('data-cond="' + n + '" aria-pressed="' + a + '"', n, a ? "red" : "alt"); }).join("") + "</div></section>";
      const val = k => { const v = p[k]; return Number(v && typeof v === "object" ? (v.current != null ? v.current : v.cur) : v) || 0; };
      const names = DNDGenSheet.principles(Object.assign({}, c, { _live: p })), side = n => n ? (n > 0 ? "+" : "−") + Math.abs(n) + " " + names[n > 0 ? 0 : 1].name : "midden";
      const track = (k, label, shown, min, max, plain) => '<div class="trkres"><span>' + label + "</span>" + btn('data-meter="' + k + '" data-d="-1" data-min="' + min + '" data-max="' + max + '"' + (plain ? ' data-plain="1"' : "") + ' aria-label="' + label + ' omlaag"', "−") + "<em>" + esc(shown) + "</em>" + btn('data-meter="' + k + '" data-d="1" data-min="' + min + '" data-max="' + max + '"' + (plain ? ' data-plain="1"' : "") + ' aria-label="' + label + ' omhoog"', "+") + "</div>";
      h += "<section><b>Balance</b>" + track("balance", "Balance", side(val("balance")), -3, 3) + track("center", "Center", side(val("center")), -3, 3, true) +
        "<small>+ schuift naar " + esc(names[0].name) + ", − naar " + esc(names[1].name) + ". Moet je verder dan 3, dan verlies je je balance: meld dat in je actie.</small></section>" +
        "<section><b>Growth</b>" + track("growth", "Growth", val("growth") + " / 4", 0, 4, true) + "<small>Bij 4: kies een advancement en zet growth terug op 0.</small></section>";
      const st = (Array.isArray(p.statuses) ? p.statuses : []).map(x => String(x).toLowerCase());
      h += '<section><b>Statuses</b><div class="trkrow trkconds">' + (RSof(c).sheet.statuses || []).map(n => { const a = st.includes(n.toLowerCase()); return btn('data-status="' + n + '" aria-pressed="' + a + '"', n, a ? "red" : "alt"); }).join("") + "</div></section>";
    }
    const spells = full ? Tracker.concentrationSpells(c) : [];
    if (full) { h += "<section><b>◎ Concentratie</b>";
    if (p.concentration) h += '<div class="trkrow"><span class="chip">' + esc(p.concentration) + "</span>" + btn('data-conc=""', "Stop") + "</div><small>Neem je schade? Constitution save: DC 10, of de helft van de schade als dat hoger is.</small>";
    h += '<div class="trkrow">' + spells.filter(s => s !== p.concentration).map(s => btn('data-conc="' + esc(s) + '"', esc(s))).join("") + '</div><div class="trkrow"><input type="text" id="trkspell" placeholder="Andere spreuk of effect" maxlength="60">' + btn('data-concfree="1"', "Concentreer") + "</div></section>"; }
    const res = Object.entries(p.resources || {});
    if (res.length) h += "<section><b>Hulpbronnen</b>" + res.map(([k, v]) => {
      const r = Tracker.parseRes(k, v, c);
      if (!r) return '<div class="trkres"><span>' + esc(k) + "</span><em>" + esc(typeof v === "object" ? JSON.stringify(v) : v) + "</em></div>";
      const val = r.die ? r.cur + (r.max ? " / " + r.max : "") + " d" + r.die : r.cur + (r.max != null ? " / " + r.max : "");
      return '<div class="trkres"><span>' + esc(k) + "</span>" + btn('data-res="' + esc(k) + '" data-d="-1" aria-label="' + esc(k) + ' gebruiken"', "−") + "<em>" + val + "</em>" + btn('data-res="' + esc(k) + '" data-d="1" aria-label="' + esc(k) + ' terug"', "+") + "</div>";
    }).join("") + "</section>";
    if (full) { const act = Tracker.conditions(p);
    h += '<section><b>Condities</b><div class="trkrow trkconds">' + Tracker.CONDITIONS.map(([n, , d]) => { const on = act.some(x => x.toLowerCase().indexOf(n.toLowerCase()) === 0); return btn('data-cond="' + n + '" title="' + esc(d) + '" aria-pressed="' + on + '"', n, on ? "red" : "alt"); }).join("") + "</div>" +
      act.map(x => { const d = Tracker.CONDITIONS.find(k => x.toLowerCase().indexOf(k[0].toLowerCase()) === 0); return d ? "<small><b>" + esc(x) + ":</b> " + esc(d[2]) + "</small>" : ""; }).join("") + "</section>";
    const hk = Object.keys(p.resources || {}).find(k => /hit dic?e/i.test(k));
    h += '<section><b>Rusten</b><small>Alleen als de DM in het verhaal een rust toestaat.</small><div class="trkrow">' + btn('data-rest="short"', "Korte rust") + btn('data-rest="long"', armed ? "Zeker? Lange rust" : "Lange rust") + "</div>" +
      (rest === "short" ? '<div class="trkrow">' + (hk ? '<input type="text" id="trkhd" inputmode="numeric" placeholder="Hit Dice-uitslagen, bv. 7 4">' : "") + btn('data-restgo="1"', "Korte rust uitvoeren", "") + "</div><small>Per Hit Die komt je Constitution-bonus erbij. Leeg laten mag.</small>" : "") + "</section>";
    }
    if (note) h += '<p class="trknote">' + esc(note) + "</p>";
    return h;
  }
  function draw() {
    let box = q("#trk");
    const o = open && window.Tracker && own();
    if (!o) { if (box) box.remove(); open = false; return; }
    if (!box) {
      box = document.createElement("div"); box.id = "trk"; box.innerHTML = '<div id="trkpanel" role="dialog" aria-label="Mijn status"><button type="button" id="trkx" aria-label="Sluiten">✕</button><div id="trkbody"></div></div>';
      document.body.appendChild(box);
      box.addEventListener("click", click);
    }
    const b = q("#trkbody");
    /* niet hertekenen terwijl je in een veld typt */
    if (document.activeElement && b.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return;
    const sc = q("#trkpanel").scrollTop; b.innerHTML = body(o); q("#trkpanel").scrollTop = sc;
  }
  function click(e) {
    if (e.target.id === "trk" || e.target.closest("#trkx")) { open = false; return draw(); }
    const el = e.target.closest("button"); if (!el || el.disabled) return;
    const d = el.dataset, val = id => { const i = q(id); return i ? i.value.trim() : ""; };
    let op = null;
    if (d.res !== undefined) op = { op: "res", name: d.res, delta: Number(d.d) };
    else if (d.cond) op = { op: "condition", name: d.cond };
    else if (d.meter) op = { op: "meter", name: d.meter, delta: Number(d.d), max: d.max ? Number(d.max) : 5, min: Number(d.min) || 0, plain: !!d.plain };
    else if (d.status) op = { op: "status", name: d.status };
    else if (d.conc !== undefined) op = { op: "concentrate", spell: d.conc };
    else if (d.concfree) { const s = val("#trkspell"); if (!s) return; op = { op: "concentrate", spell: s }; }
    else if (d.ds) { const n = Number(val("#trknat")); if (!(n >= 1 && n <= 20)) { note = "Vul je d20 in (1 t/m 20)."; el.blur(); return draw(); } op = { op: "deathSave", nat: n }; }
    else if (d.rest === "short") { rest = rest === "short" ? "" : "short"; armed = false; el.blur(); return draw(); }
    else if (d.rest === "long") { rest = ""; if (!armed) { armed = true; setTimeout(() => { if (armed) { armed = false; draw(); } }, 4000); el.blur(); return draw(); } armed = false; op = { op: "longRest" }; }
    else if (d.restgo) { op = { op: "shortRest", rolls: val("#trkhd").split(/[^0-9]+/).filter(Boolean).map(Number) }; rest = ""; }
    if (!op) return;
    if (document.activeElement) document.activeElement.blur();
    act(op);
  }
  function show() { open = true; note = ""; armed = false; rest = ""; draw(); }
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-track]")) show(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && open) { open = false; draw(); } });
  return { line, draw, show, close: () => { open = false; draw(); } };
})();
