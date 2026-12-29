/* Gevecht bijhouden: condities, concentratie, death saves, hulpbronnen en rusten (D&D 2024).
   Gedeelde logica voor app en DM-script. Alles staat in de Stand: state.pcs.<naam> = {hp, resources, conditions,
   concentration, deathSaves:{success,fail}, selfLog:[...]}. selfLog = wat de speler zelf aanpaste sinds de laatste beurt. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./voorraad.js")); else root.Tracker = factory(root.DNDStock);
})(typeof self !== "undefined" ? self : this, function (Stock) {
  "use strict";
  /* conditie, afkorting op de kaart, korte uitleg */
  const CONDITIONS = [
    ["Blinded", "Bl", "Ziet niets: aanvallen tegen jou met voordeel, jouw aanvallen met nadeel."],
    ["Charmed", "Ch", "Je kunt de betoverer niet aanvallen; die heeft voordeel op sociale checks tegen jou."],
    ["Deafened", "Df", "Je hoort niets."],
    ["Exhaustion", "Ex", "Per niveau -2 op d20-worpen en -5 ft snelheid; niveau 6 is dodelijk."],
    ["Hidden", "Hi", "Verborgen (Stealth): wie je niet vindt, weet niet waar je bent; voordeel op je aanval, nadeel op aanvallen tegen jou. Aanvallen, roepen of gezien worden verraadt je."],
    ["Frightened", "Fr", "Nadeel op checks en aanvallen zolang je de bron ziet; je kunt er niet naartoe."],
    ["Grappled", "Gr", "Snelheid 0; nadeel op aanvallen tegen anderen dan wie je vasthoudt."],
    ["Incapacitated", "In", "Geen Action, Bonus Action of Reaction; concentratie breekt."],
    ["Invisible", "Iv", "Voordeel op je aanvallen, nadeel op aanvallen tegen jou."],
    ["Paralyzed", "Pa", "Incapacitated; aanvallen met voordeel, treffers binnen 5 ft zijn crits."],
    ["Petrified", "Pe", "Versteend en incapacitated; resistance tegen alle schade."],
    ["Poisoned", "Po", "Nadeel op aanvallen en ability checks."],
    ["Prone", "Pr", "Liggend: opstaan kost de helft van je snelheid; nadeel op je aanvallen."],
    ["Restrained", "Re", "Snelheid 0; aanvallen tegen jou met voordeel, jouw aanvallen met nadeel."],
    ["Stunned", "St", "Incapacitated; faalt STR- en DEX-saves; aanvallen met voordeel."],
    ["Unconscious", "Un", "Bewusteloos en prone; treffers binnen 5 ft zijn crits."]
  ];
  /* geen 5e-conditie, wel zichtbaar op de kaart: daar komt een paardje in plaats van letters */
  const RIDING = ["Te paard", "te", "Zit op een paard: 2x2 vakken (Large) en snelheid 60 ft."];
  const CONC = ["Hunter's Mark", "Fog Cloud", "Detect Magic", "Detect Poison and Disease", "Pass without Trace", "Guidance", "Entangle", "Ensnaring Strike", "Spike Growth", "Silence", "Beast Sense", "Summon Beast", "Protection from Evil and Good", "Bless", "Faerie Fire", "Hex", "Shield of Faith", "Moonbeam", "Enhance Ability", "Heroism", "Bane", "Spirit Guardians", "Call Lightning", "Wind Wall"];
  const num = v => (v === 0 || v) && isFinite(Number(v)) ? Number(v) : null;
  const lower = s => String(s).toLowerCase();
  const conMod = c => Math.floor(((Number(((c || {}).abilities || {}).con) || 10)) / 2 - 5);
  const hitDiceMax = c => { const m = /(\d+)\s*d\s*(\d+)/i.exec(String((c || {}).hitDice || "")); return m ? { n: Number(m[1]), die: Number(m[2]) } : null; };
  /* "3/3", "4d10", "1" of {current,max} -> {cur,max,die} (null = niet aantikbaar) */
  function parseRes(name, v, c) {
    if (v && typeof v === "object") { const cur = num(v.current != null ? v.current : v.cur); return cur === null ? null : { cur, max: num(v.max), die: 0 }; }
    const s = String(v == null ? "" : v).trim(); let m;
    if (/hit dic?e/i.test(name)) { m = /^(\d+)\s*(?:d\s*(\d+))?(?:\s*\/\s*\d+\s*(?:d\s*\d+)?)?$/i.exec(s); const h = hitDiceMax(c); if (!m) return null; const die = Number(m[2]) || (h && h.die) || 8; return { cur: Number(m[1]), max: Math.max(h ? h.n : 0, Number(m[1])), die }; }
    if ((m = /^(\d+)\s*\/\s*(\d+)$/.exec(s))) return { cur: Number(m[1]), max: Number(m[2]), die: 0 };
    if ((m = /^(\d+)$/.exec(s))) return { cur: Number(m[1]), max: Math.max(1, Number(m[1])), die: 0 };
    return null;
  }
  function formatRes(name, old, r) {
    if (old && typeof old === "object") return Object.assign({}, old, old.cur != null ? { cur: r.cur } : { current: r.cur });
    if (r.die) return r.cur + "d" + r.die;
    return /\//.test(String(old)) ? r.cur + "/" + r.max : String(r.cur);
  }
  const hpCur = p => { const h = p && p.hp; return h && typeof h === "object" ? num(h.current != null ? h.current : h.cur) : num(h); };
  const hpMax = (p, c) => (p && p.hp && typeof p.hp === "object" && num(p.hp.max)) || num((c || {}).hpMax) || 0;
  function setHp(p, c, v) { const h = p.hp && typeof p.hp === "object" ? Object.assign({}, p.hp) : { max: hpMax(p, c) }; if (h.cur != null) h.cur = v; else h.current = v; p.hp = h; }
  const conditions = p => (Array.isArray(p && p.conditions) ? p.conditions : p && p.conditions && typeof p.conditions === "object" ? Object.keys(p.conditions).filter(k => p.conditions[k]) : []).map(String);
  /* spreuken van het blad die concentratie vragen */
  function concentrationSpells(c) { const t = lower(String((c || {}).spells || "") + " " + String((c || {}).features || "")); return CONC.filter(n => t.includes(lower(n))); }

  /* ---------- handelingen op een PC in de Stand (p wordt aangepast); geeft de logregel of null ---------- */
  const OPS = {
    res(p, c, o) {
      const k = o.name, r = parseRes(k, (p.resources || {})[k], c); if (!r) return null;
      const nv = Math.max(0, r.max == null ? r.cur + o.delta : Math.min(r.max, r.cur + o.delta)); if (nv === r.cur) return null;
      const old = p.resources[k], val = formatRes(k, old, Object.assign({}, r, { cur: nv }));
      p.resources = Object.assign({}, p.resources, { [k]: val });
      return k + ": " + r.cur + " → " + nv;
    },
    condition(p, c, o) {
      /* sommige systemen (Avatar Legends) bewaren condities als aan/uit-vakjes: die vorm blijft behouden */
      if (p.conditions && typeof p.conditions === "object" && !Array.isArray(p.conditions)) {
        const k = Object.keys(p.conditions).find(x => lower(x) === lower(o.name)) || o.name, on = !p.conditions[k];
        p.conditions = Object.assign({}, p.conditions, { [k]: on });
        return "conditie " + k + (on ? " erbij" : " weg");
      }
      const l = conditions(p), has = l.find(x => lower(x).split(/[ (]/)[0] === lower(o.name));
      p.conditions = has ? l.filter(x => x !== has) : l.concat(o.name);
      if (!has && /^(incapacitated|paralyzed|petrified|stunned|unconscious)$/i.test(o.name) && p.concentration) { const s = p.concentration; delete p.concentration; return "conditie " + o.name + " erbij; concentratie op " + s + " verbroken"; }
      return "conditie " + o.name + (has ? " weg" : " erbij");
    },
    /* een teller rechtstreeks op de PC, bv. fatigue {current,max} */
    /* o.min: ondergrens (balance en center lopen vanaf -3); o.plain: de waarde blijft een los getal */
    meter(p, c, o) {
      const v = p[o.name], cur = v && typeof v === "object" ? num(v.current != null ? v.current : v.cur) : num(v), max = (v && typeof v === "object" ? num(v.max) : null) || o.max || null;
      const min = o.min || 0, old = cur === null ? 0 : cur, nv = Math.max(min, max === null ? old + o.delta : Math.min(max, old + o.delta)); if (nv === old) return null;
      if (v && typeof v === "object") p[o.name] = Object.assign({}, v, v.cur != null ? { cur: nv } : { current: nv }, min ? { min: min } : {});
      else p[o.name] = o.plain ? nv : Object.assign({ current: nv, max: max }, min ? { min: min } : {});
      return o.name + ": " + old + " → " + nv;
    },
    status(p, c, o) {
      const l = Array.isArray(p.statuses) ? p.statuses : [], has = l.some(x => lower(x) === lower(o.name));
      p.statuses = has ? l.filter(x => lower(x) !== lower(o.name)) : l.concat(o.name);
      return "status " + o.name + (has ? " weg" : " erbij");
    },
    concentrate(p, c, o) {
      const nw = String(o.spell || "").trim().slice(0, 60), old = p.concentration || "";
      if (nw === old) return null;
      if (nw) p.concentration = nw; else delete p.concentration;
      return nw ? "concentreert op " + nw + (old ? " (" + old + " stopt)" : "") : "stopt met concentratie op " + old;
    },
    deathSave(p, c, o) {
      const n = Number(o.nat); if (hpCur(p) !== 0 || !(n >= 1 && n <= 20)) return null;
      const d = Object.assign({ success: 0, fail: 0 }, p.deathSaves);
      if (d.success >= 3 || d.fail >= 3) return null;
      if (n === 20) { setHp(p, c, 1); delete p.deathSaves; p.conditions = conditions(p).filter(x => !/^unconscious/i.test(x)); return "death save " + n + ": weer bij met 1 HP"; }
      if (n === 1) d.fail = Math.min(3, d.fail + 2); else if (n >= 10) d.success++; else d.fail++;
      p.deathSaves = d;
      return "death save " + n + ": " + d.success + " gelukt, " + d.fail + " mislukt" + (d.fail >= 3 ? " (dood)" : d.success >= 3 ? " (stabiel)" : "");
    },
    /* korte rust: o.rolls = uitslagen van de gebruikte Hit Dice */
    shortRest(p, c, o) {
      if (hpCur(p) === 0) return null;
      const res = Object.assign({}, p.resources), done = [];
      const hk = Object.keys(res).find(k => /hit dic?e/i.test(k)), h = hk && parseRes(hk, res[hk], c);
      const rolls = (o.rolls || []).map(Number).filter(x => x >= 1 && h && x <= h.die);
      if (rolls.length) {
        if (rolls.length > h.cur) return null;
        const heal = rolls.reduce((a, x) => a + Math.max(1, x + conMod(c)), 0), cur = hpCur(p), nv = Math.min(hpMax(p, c), cur + heal);
        setHp(p, c, nv); res[hk] = formatRes(hk, res[hk], Object.assign({}, h, { cur: h.cur - rolls.length }));
        done.push(rolls.length + " Hit Dice (" + rolls.join(", ") + "), HP " + cur + " → " + nv);
      }
      Object.keys(res).forEach(k => {
        const r = parseRes(k, res[k], c); if (!r || r.max == null || r.cur >= r.max) return;
        const nv = /^(rage|second wind|channel divinity|wild shape)/i.test(k) ? r.cur + 1 : /pact|focus|action surge|superiority/i.test(k) ? r.max : r.cur; /* Pact slots, Focus Points (Monk), Action Surge en superiority dice (Fighter) zijn na een korte rust vol */
        if (nv !== r.cur) { res[k] = formatRes(k, res[k], Object.assign({}, r, { cur: nv })); done.push(k + " " + r.cur + " → " + nv); }
      });
      p.resources = res;
      return "korte rust" + (done.length ? ": " + done.join("; ") : "");
    },
    longRest(p, c) {
      if (hpCur(p) === 0) return null;
      const res = Object.assign({}, p.resources);
      Object.keys(res).forEach(k => {
        const r = parseRes(k, res[k], c); if (!r || r.max == null) return;
        if (/heroic inspiration/i.test(k)) { if (/resourceful/i.test(String((c || {}).features || ""))) res[k] = formatRes(k, res[k], Object.assign({}, r, { cur: 1 })); return; }
        res[k] = formatRes(k, res[k], Object.assign({}, r, { cur: r.max }));
      });
      p.resources = res; setHp(p, c, hpMax(p, c)); if (p.hp.temp) p.hp.temp = 0;
      delete p.deathSaves; delete p.concentration;
      /* een niveau Exhaustion minder */
      p.conditions = conditions(p).map(x => { const m = /^exhaustion\D*(\d+)?/i.exec(x); if (!m) return x; const n = (Number(m[1]) || 1) - 1; return n > 0 ? "Exhaustion " + n : null; }).filter(x => x && !/^unconscious/i.test(x));
      return "lange rust: HP en hulpbronnen vol";
    }
  };
  /* voert een handeling uit op de Stand; geeft {state, log} of null als er niets verandert */
  function apply(state, name, c, op) {
    const s = JSON.parse(JSON.stringify(state || {})), p = s.pcs && s.pcs[name]; if (!p || !OPS[op.op]) return null;
    const log = OPS[op.op](p, c, op); if (!log) return null;
    p.selfLog = (Array.isArray(p.selfLog) ? p.selfLog : []).concat(log).slice(-12);
    return { state: s, log };
  }
  /* na een beurt van de DM: het logje is verwerkt; wie weer HP heeft is niet meer stervende, wie op 0 staat concentreert niet meer */
  function settle(state) {
    Object.values((state && state.pcs) || {}).forEach(p => { if (!p) return; delete p.selfLog; if (hpCur(p) > 0) delete p.deathSaves; else if (hpCur(p) === 0) delete p.concentration; /* wie neergaat verliest zijn concentratie */ });
    return state;
  }
  /* regels voor de DM-context */
  function report(state) {
    return Object.entries((state && state.pcs) || {}).map(([n, p]) => {
      const l = [];
      if (p.concentration) l.push("concentreert op " + p.concentration);
      if (hpCur(p) === 0) { const d = p.deathSaves || {}; l.push("0 HP, death saves " + (d.success || 0) + " gelukt / " + (d.fail || 0) + " mislukt"); }
      if (Array.isArray(p.selfLog) && p.selfLog.length) l.push("ZELF AANGEPAST sinds jouw laatste beurt (al verwerkt, niet nogmaals aftrekken): " + p.selfLog.join(" | "));
      return l.length ? n + ": " + l.join("; ") : "";
    }).filter(Boolean).join("\n");
  }
  /* tekentjes bij een token op de kaart: [{t, label, color}] */
  /* de conditie bij een regel uit de Stand; "Verborgen" en "Stealth" tellen als Hidden */
  function conditionOf(x) { const s = lower(x).replace(/^(verborgen|stealth|in stealth)/, "hidden"); return CONDITIONS.find(k => s.indexOf(lower(k[0])) === 0) || (/^te paard\b/.test(s) ? RIDING : null); }
  function marks(p) {
    const r = [];
    if (p && hpCur(p) === 0) r.push({ t: "☠", label: "0 HP", color: "#7a1f14" });
    if (p && p.concentration) r.push({ t: "◎", label: "Concentratie: " + p.concentration, color: "#2c5f8a" });
    conditions(p).forEach(x => { const d = conditionOf(x), unseen = !!d && (d[0] === "Hidden" || d[0] === "Invisible"); r.push(Object.assign({ t: d ? d[1] : x.slice(0, 2), label: x, color: unseen ? "#3d3560" : "#6b4a12", unseen }, d === RIDING ? { art: "v-paard" } : null)); });
    return r;
  }

  /* ---------- controle op de beurt van de DM ----------
     Kijkt alleen naar wat de beurt veranderde. errors = onmogelijke waarden (in "state" begrensd of teruggezet);
     warnings = opvallend maar mogelijk (niet aangepast). */
  const changed = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const itemName = x => String(isObj(x) ? x.name || x.title || "" : x == null ? "" : x).trim();
  function guard(prev, next, chars) {
    const state = JSON.parse(JSON.stringify(next || {})), old = prev || {}, errors = [], warnings = [];
    const err = (who, what, fix) => errors.push(who + ": " + what + " (" + fix + ")");
    /* HP van een personage of metgezel: huidige tussen 0 en maximum, temp niet negatief */
    function checkHp(who, p, o, sheetMax) {
      if (!changed(p.hp, o.hp)) return;
      const oldCur = hpCur(o);
      if (hpCur(p) === null) { if (oldCur !== null) { err(who, "HP is geen getal meer", "teruggezet"); p.hp = o.hp; } return; }
      const h = isObj(p.hp) ? p.hp : null, oldMax = num(o.hp && o.hp.max);
      if (h && h.max !== undefined && !(num(h.max) > 0) && oldMax) { err(who, "maximum HP " + h.max, "teruggezet op " + oldMax); h.max = oldMax; }
      const max = (h && num(h.max)) || oldMax || num(sheetMax), cur = hpCur(p), set = v => { if (h) setHp(p, null, v); else p.hp = v; };
      if (oldMax && max !== oldMax) warnings.push(who + ": maximum HP van " + oldMax + " naar " + max);
      if (cur < 0) { err(who, "HP " + cur, "op 0 gezet"); set(0); }
      else if (max && cur > max) { err(who, "HP " + cur + " bij een maximum van " + max, "op " + max + " gezet"); set(max); }
      if (h && num(p.hp.temp) < 0) { err(who, "tijdelijke HP " + p.hp.temp, "op 0 gezet"); p.hp.temp = 0; }
    }
    function checkRes(who, name, v, c) {
      const clamp = (cur, max) => Math.max(0, max === null ? cur : Math.min(max, cur));
      const bad = (shown, fixed) => err(who, name + " " + shown, "op " + fixed + " gezet");
      if (typeof v === "number") { if (v < 0) { bad(v, 0); return 0; } return v; }
      if (isObj(v)) { const k = v.current !== undefined ? "current" : "cur", cur = num(v[k]); if (cur === null) return v; const n = clamp(cur, num(v.max)); if (n === cur) return v; bad(cur + "/" + v.max, n); return Object.assign({}, v, { [k]: n }); }
      const s = String(v); let m;
      if ((m = /^(\s*)(-?\d+)(\s*\/\s*(-?\d+).*)$/.exec(s))) { const max = Math.max(0, Number(m[4])), n = clamp(Number(m[2]), max); if (n === Number(m[2])) return v; const out = m[1] + n + m[3]; bad(s, out); return out; }
      if ((m = /^(\s*)(-?\d+)(\s*d\s*\d+.*)?$/i.exec(s))) {
        const h = hitDiceMax(c), max = /hit dic?e/i.test(name) ? (h && h.n) || num((c || {}).level) : null, n = clamp(Number(m[2]), max);
        if (n === Number(m[2])) return v; const out = m[1] + n + (m[3] || ""); bad(s, out); return out;
      }
      return v; /* vrije tekst: niet te beoordelen */
    }
    const sheet = name => (chars || []).find(c => c && lower(c.name || "") === lower(name)) || {};
    Object.keys(old.pcs || {}).forEach(n => { if (old.pcs[n] && !(state.pcs && isObj(state.pcs[n]))) { err(n, "verdwijnt uit de Stand", "teruggezet"); state.pcs = Object.assign({}, state.pcs, { [n]: old.pcs[n] }); } });
    Object.entries(state.pcs || {}).forEach(([n, p]) => {
      if (!isObj(p)) return;
      const o = (old.pcs || {})[n] || {}, c = sheet(n);
      checkHp(n, p, o, c.hpMax);
      Object.entries(p.resources || {}).forEach(([k, v]) => { if (v != null && changed(v, (o.resources || {})[k])) p.resources[k] = checkRes(n, k, v, c); });
      if (p.fatigue != null && changed(p.fatigue, o.fatigue)) p.fatigue = checkRes(n, "fatigue", p.fatigue, c);
      /* Avatar Legends: balance en center -3 t/m 3, growth 0 t/m 4 */
      [["balance", -3, 3], ["center", -3, 3], ["growth", 0, 4]].forEach(([k, lo, hi]) => {
        if (!p.conditions || Array.isArray(p.conditions) || p[k] == null || !changed(p[k], o[k])) return;
        const v = p[k], key = isObj(v) ? (v.current !== undefined ? "current" : "cur") : null, cur = num(key ? v[key] : v); if (cur === null) return;
        const nv = Math.max(lo, Math.min(hi, cur)); if (nv === cur) return;
        err(n, k + " " + cur, "op " + nv + " gezet"); p[k] = key ? Object.assign({}, v, { [key]: nv }) : nv;
      });
      if (Array.isArray(o.inventory) && changed(p.inventory, o.inventory)) {
        if (!Array.isArray(p.inventory)) { err(n, "inventaris is geen lijst meer", "teruggezet"); p.inventory = o.inventory; return; }
        const now = Stock.split(p.inventory).map(x => lower(Stock.label(x))), gone = Stock.split(o.inventory).map(x => Stock.label(x)).filter(x => x && now.indexOf(lower(x)) < 0);
        if (gone.length >= 3 || (o.inventory.length >= 2 && gone.length === o.inventory.length)) warnings.push(n + ": " + gone.length + " van " + o.inventory.length + " voorwerpen verdwenen (" + gone.slice(0, 5).join(", ") + (gone.length > 5 ? ", …" : "") + ")");
      }
    });
    Object.entries(state.companions || {}).forEach(([n, p]) => { if (isObj(p)) checkHp(n, p, (old.companions || {})[n] || {}, null); });
    ((state.initiative || {}).order || []).forEach((x, i) => {
      if (!isObj(x)) return;
      const o = (((old.initiative || {}).order) || []).find(y => y && y.name === x.name) || {};
      if (x.health !== undefined && changed(x.health, o.health)) { const h = num(x.health), n = h === null ? 100 : Math.max(0, Math.min(100, h)); if (h !== n) { err(x.name || "deelnemer " + (i + 1), "health " + x.health, "op " + n + " gezet"); x.health = n; } }
      if (x.hp !== undefined) checkHp(x.name || "deelnemer " + (i + 1), x, o, null);
    });
    return { state, errors, warnings };
  }
  /* tekst voor de DM-notities (null = niets te melden) */
  function guardNote(r) {
    if (!r.errors.length && !r.warnings.length) return null;
    return ((r.errors.length ? "De vorige beurt had onmogelijke waarden: " + r.errors.join("; ") + ". " : "") + (r.warnings.length ? "Controleer: " + r.warnings.join("; ") + ". " : "") + "De spelers zien deze melding niet.").slice(0, 500);
  }

  /* ---------- wat veranderde deze beurt (voor onder de vertelling) ----------
     Eén regel per personage of metgezel, plus de opdrachten. Alleen wat de spelers ook in de app zien. */
  const PC_KNOWN = ["player", "name", "hp", "resources", "inventory", "equipped", "statuses", "conditions", "concentration", "deathSaves", "selfLog", "location", "knowledge"];
  const shown = v => isObj(v) && (v.current !== undefined || v.cur !== undefined) ? (v.current !== undefined ? v.current : v.cur) + (v.max != null ? "/" + v.max : "") : isObj(v) ? JSON.stringify(v).slice(0, 30) : String(v).slice(0, 30);
  function pcChanges(o, p) {
    const out = [], arrow = (label, a, b) => out.push(label + " " + (a === null || a === undefined || a === "" ? "?" : a) + " → " + b);
    const oh = isObj(o.hp) ? o.hp : {}, nh = isObj(p.hp) ? p.hp : {};
    if (hpCur(p) !== null && hpCur(p) !== hpCur(o)) arrow("HP", hpCur(o), hpCur(p));
    if (num(nh.max) !== null && num(oh.max) !== null && num(nh.max) !== num(oh.max)) arrow("max HP", num(oh.max), num(nh.max));
    if ((num(nh.temp) || 0) !== (num(oh.temp) || 0)) arrow("tijdelijke HP", num(oh.temp) || 0, num(nh.temp) || 0);
    const or = o.resources || {}, nr = p.resources || {};
    Object.keys(Object.assign({}, or, nr)).forEach(k => {
      if (!changed(or[k], nr[k])) return;
      if (nr[k] == null) out.push(k + " vervalt"); else if (or[k] == null) out.push(k + " " + shown(nr[k])); else arrow(k, shown(or[k]), shown(nr[k]));
    });
    const stocks = l => { const m = new Map(); Stock.split(Array.isArray(l) ? l : []).forEach(x => { if (itemName(x)) m.set(lower(Stock.label(x)), { name: Stock.label(x), qty: Stock.count(x) }); }); return m; };
    const os0 = stocks(o.inventory), ns0 = stocks(p.inventory);
    ns0.forEach((v, k) => { const a = os0.get(k); if (!a) out.push("+ " + (v.qty === null ? "" : v.qty + " ") + v.name); else if (v.qty !== null && a.qty !== v.qty) arrow(v.name, a.qty === null ? "?" : String(a.qty), v.qty); });
    os0.forEach((v, k) => { if (!ns0.has(k)) out.push("− " + v.name); });
    if (changed(o.equipped, p.equipped) && Array.isArray(p.equipped)) out.push("in gebruik: " + p.equipped.map(itemName).join(", "));
    const oc = conditions(o), nc = conditions(p);
    nc.filter(x => oc.indexOf(x) < 0).forEach(x => out.push("+ " + x)); oc.filter(x => nc.indexOf(x) < 0).forEach(x => out.push("− " + x));
    const os = Array.isArray(o.statuses) ? o.statuses.map(String) : [], ns = Array.isArray(p.statuses) ? p.statuses.map(String) : [];
    ns.filter(x => os.indexOf(x) < 0).forEach(x => out.push("+ " + x)); os.filter(x => ns.indexOf(x) < 0).forEach(x => out.push("− " + x));
    if ((p.concentration || "") !== (o.concentration || "")) out.push(p.concentration ? "concentreert op " + p.concentration : "concentratie gestopt");
    if (p.location && p.location !== o.location) out.push("plek: " + p.location);
    Object.keys(p).filter(k => PC_KNOWN.indexOf(k) < 0 && changed(o[k], p[k]) && p[k] != null).forEach(k => { if (o[k] == null) out.push(k + " " + shown(p[k])); else arrow(k, shown(o[k]), shown(p[k])); });
    if (Array.isArray(p.knowledge) && p.knowledge.some(x => (o.knowledge || []).map(String).indexOf(String(x)) < 0)) out.push("weet iets nieuws");
    return out;
  }
  /* redenen van de DM per personage (en "Opdrachten"): alleen korte tekst, sleutels zonder hoofdletterverschil */
  function why(raw) {
    const out = {};
    if (isObj(raw)) Object.entries(raw).slice(0, 12).forEach(([k, v]) => { if (typeof v !== "string") return; const t = v.replace(/\s+/g, " ").trim().slice(0, 120); if (t) out[lower(k)] = t; });
    return out;
  }
  function changes(prev, next, reasons) {
    const out = [], w = why(reasons), because = n => w[lower(n)] ? " (" + w[lower(n)] + ")" : "";
    ["pcs", "companions"].forEach(kind => Object.entries((next && next[kind]) || {}).forEach(([n, p]) => {
      const o = ((prev && prev[kind]) || {})[n]; if (!isObj(p) || !isObj(o)) return;
      const c = pcChanges(o, p); if (c.length) out.push(n + ": " + c.join(", ") + because(n));
    }));
    const titles = (s, k) => (((s && s.quests) || {})[k] || []).map(q => typeof q === "string" ? q : (q && q.title) || "").filter(Boolean);
    const fresh = titles(next, "open").filter(t => titles(prev, "open").indexOf(t) < 0), done = titles(next, "completed").filter(t => titles(prev, "completed").indexOf(t) < 0);
    const q = fresh.map(t => "nieuw ‘" + t + "’").concat(done.map(t => "afgerond ‘" + t + "’"));
    if (q.length) out.push("Opdrachten: " + q.join(", ") + because("Opdrachten"));
    return out;
  }

  return { changes, why, CONDITIONS, conditionOf, CONC, parseRes, conditions, concentrationSpells, hpCur, hitDiceMax, apply, settle, report, marks, guard, guardNote };
});
