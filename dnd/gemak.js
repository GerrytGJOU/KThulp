/* Gemak in het spel (dnd/): digitaal gooien, voorlezen, leesinstellingen en tikbare namen.
   Eén bestand voor browser (window.DNDGemak) en Node (tests: node dnd/tools/test-gemak.js). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./dobbel.js"));
  else root.DNDGemak = factory(root.DNDDice);
})(typeof self !== "undefined" ? self : this, function (Dice) {
  "use strict";
  const g = typeof self !== "undefined" ? self : globalThis;
  const store = (kind) => { try { return g[kind] || null; } catch (e) { return null; } };
  const read = (kind, k) => { try { return JSON.parse(store(kind).getItem(k) || "null"); } catch (e) { return null; } };
  const write = (kind, k, v) => { try { store(kind).setItem(k, JSON.stringify(v)); } catch (e) { /* privévenster */ } };

  /* ---------- digitaal gooien ----------
     Elke worp wordt per sleutel (verhaal, ronde, soort worp) één keer gegooid en onthouden:
     opnieuw tikken of van keuze wisselen geeft dezelfde ogen, ook na herladen. */
  const DKEY = "dnd_digiworpen";
  let digi = null;
  function cache() { if (!digi) digi = read("sessionStorage", DKEY) || {}; return digi; }
  function keep(k, v) { const c = cache(); c[k] = v; const keys = Object.keys(c); keys.slice(0, Math.max(0, keys.length - 80)).forEach(x => delete c[x]); write("sessionStorage", DKEY, c); return v; }
  /* twee d20's tegelijk, zodat later voordeel of nadeel kiezen niets opnieuw gooit */
  function d20(key, rng) { const r = rng || Dice.rnd; return cache()[key] || keep(key, [r(20), r(20)]); }
  function isD20(key, nat, nat2) { const v = cache()[key]; return !!v && Number(nat) === v[0] && (nat2 == null || Number(nat2) === v[1]); }
  /* schade: "2d6" geeft "4+1" (de losse ogen, zoals je ze zelf zou invullen) */
  function damage(key, expr, rng) {
    const k = key + "|" + expr; if (cache()[k]) return cache()[k];
    const r = Dice.roll(expr, rng); return r && r.dice.length ? keep(k, r.dice.join("+")) : "";
  }
  function isDamage(key, expr, value) { const v = cache()[key + "|" + expr]; return !!v && v === String(value).trim(); }

  /* voor de andere spelsystemen (gensheet.js): de ingevulde vakjes van een digitale worp onder een sleutel bewaren */
  const kept = key => cache()[key] || null;
  const hold = (key, values) => keep(key, values);

  /* ---------- voorlezen ---------- */
  function speechText(md) {
    return String(md || "")
      .replace(/\[(worp|kaart|gebied):[^\]]*\]/gi, " ")
      .replace(/^#{1,6}\s*/gm, "").replace(/\*+/g, "").replace(/_{2,}/g, "").replace(/^>\s?/gm, "")
      .replace(/[ \t]+/g, " ").trim();
  }
  /* korte stukken: sommige browsers breken een lange uiting na een tiental seconden af */
  function speechChunks(md, max) {
    const lim = max || 220, out = [];
    speechText(md).split(/\n+/).forEach(par => {
      const parts = par.match(/[^.!?…]+(?:[.!?…]+["'”’»)]*|$)\s*/g) || [];
      let cur = "";
      const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ""; };
      parts.forEach(s => {
        if (cur && (cur + s).length > lim) push();
        while (s.length > lim) { let i = s.lastIndexOf(" ", lim); if (i < lim / 2) i = lim; out.push(s.slice(0, i).trim()); s = s.slice(i); }
        cur += s;
      });
      push();
    });
    return out;
  }
  const canSpeak = () => !!(g.speechSynthesis && g.SpeechSynthesisUtterance);
  let speaking = "", onSpeakChange = null, run = 0, held = [];
  const voices = () => canSpeak() ? g.speechSynthesis.getVoices().filter(v => /^nl([-_]|$)/i.test(v.lang)) : [];
  function setSpeaking(k) { speaking = k; if (onSpeakChange) onSpeakChange(k); }
  function stop() { run++; held = []; if (canSpeak()) g.speechSynthesis.cancel(); if (speaking) setSpeaking(""); }
  function speak(key, md) {
    if (!canSpeak()) return false;
    stop(); const list = speechChunks(md); if (!list.length) return false;
    const mine = ++run, p = prefs(), all = voices();
    const voice = all.find(v => v.voiceURI === p.voice) || all.find(v => /^nl[-_]nl/i.test(v.lang)) || all[0] || null;
    held = list.map((t, i) => { /* verwijzing bewaren: anders ruimt Chrome de uiting op en komt onend nooit */
      const u = new g.SpeechSynthesisUtterance(t); u.lang = voice ? voice.lang : "nl-NL"; if (voice) u.voice = voice; u.rate = p.rate;
      if (i === list.length - 1) u.onend = () => { if (mine === run) setSpeaking(""); };
      u.onerror = () => { if (mine === run) stop(); };
      return u;
    });
    setSpeaking(key); held.forEach(u => g.speechSynthesis.speak(u)); return true;
  }

  /* ---------- leesinstellingen (per apparaat) ---------- */
  const PKEY = "dnd_lezen";
  const SIZES = [["1", "Normaal"], ["1.15", "Groot"], ["1.3", "Extra groot"], ["1.5", "Grootst"]];
  const THEMES = [["perkament", "Perkament (standaard)"], ["donker", "Donker"], ["wit", "Wit met zwarte letters"]];
  const SCENES = [["groot", "Groot"], ["klein", "Klein"], ["uit", "Uit (alleen de plaatsnaam)"]];
  const RATES = [["0.8", "Rustig"], ["1", "Normaal"], ["1.2", "Vlot"], ["1.4", "Snel"]];
  function clean(p) {
    p = p || {};
    const pick = (list, v) => list.some(x => x[0] === String(v)) ? String(v) : null;
    return { size: Number(pick(SIZES, p.size) || 1), theme: pick(THEMES, p.theme) || "perkament", scene: pick(SCENES, p.scene) || "groot", rate: Number(pick(RATES, p.rate) || 1), voice: typeof p.voice === "string" ? p.voice : "" };
  }
  let mem = null;
  function prefs() { if (!mem) mem = clean(read("localStorage", PKEY)); return mem; }
  function apply() {
    if (!g.document || !g.document.body) return;
    const p = prefs(), b = g.document.body;
    b.style.setProperty("--lees", String(p.size));
    THEMES.forEach(t => b.classList.toggle("lees-" + t[0], t[0] === p.theme));
    SCENES.forEach(t => b.classList.toggle("scene-" + t[0], t[0] === p.scene));
  }
  function setPref(k, v) { mem = clean(Object.assign({}, prefs(), { [k]: v })); write("localStorage", PKEY, mem); apply(); }

  /* ---------- tikbare namen ----------
     entities: [{kind:"p"|"l", key, name}] met uitsluitend wat de spelers al kennen. */
  const STOP = /^(heer|vrouwe|vrouw|meester|meesteres|de|het|een|van|der|den|von|the|of|lord|lady|master|mistress|sir|dame|king|queen|koning|koningin|prins|prinses|prince|captain|kapitein|oude|jonge|old|young|elder|grey|gray|white|black|red|grijze|witte|zwarte|rode|grote|kleine|great|little|noord|zuid|oost|west|north|south|east)$/i;
  function aliases(entities) {
    const full = new Map(), part = new Map();
    (entities || []).forEach(e => {
      const name = String(e.name || "").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim(); if (name.length < 3) return;
      if (!full.has(name)) full.set(name, e);
      if (e.kind !== "p") return; /* van plaatsen alleen de hele naam: "Brug" of "Huis" zou overal raken */
      const w = name.split(" "); if (w.length < 2) return;
      new Set([w[0], w[w.length - 1]]).forEach(t => {
        if (t.length < 3 || STOP.test(t) || !/^\p{Lu}/u.test(t)) return;
        part.set(t, part.has(t) && part.get(t) !== e ? null : e); /* twee dragers van dezelfde naam: niet koppelen */
      });
    });
    part.forEach((e, t) => { if (e && !full.has(t)) full.set(t, e); });
    return full;
  }
  const escHtml = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  /* Geeft een functie (html, seen) die per persoon of plek de eerste vermelding in een bericht aantikbaar maakt. */
  function linker(entities) {
    const map = aliases(entities); if (!map.size) return html => html;
    const byHtml = new Map(); map.forEach((e, n) => byHtml.set(escHtml(n), e));
    const re = new RegExp("(?<![\\p{L}\\p{N}])(" + [...byHtml.keys()].sort((a, b) => b.length - a.length).map(escRe).join("|") + ")(?![\\p{L}\\p{N}])", "gu");
    return (html, seen) => String(html).split(/(<[^>]*>)/).map(seg => seg.charAt(0) === "<" ? seg : seg.replace(re, (m) => {
      const e = byHtml.get(m), id = e.kind + ":" + e.key; if (seen && seen.has(id)) return m; if (seen) seen.add(id);
      return '<span class="nm" role="button" tabindex="0" data-nm="' + escHtml(id) + '">' + m + "</span>";
    })).join("");
  }

  return { d20, isD20, damage, isDamage, held: kept, hold, speechText, speechChunks, canSpeak, speak, stop, voices, speaking: () => speaking, onSpeak: f => { onSpeakChange = f; },
    SIZES, THEMES, SCENES, RATES, clean, prefs, setPref, apply, aliases, linker, _reset: () => { digi = {}; mem = null; } };
});
