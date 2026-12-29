/* Aantallen in de inventory: een voorwerp is "naam + getal" ({name:"Arrows", qty:35}), zodat speler en DM alleen het getal aanpassen.
   Oude tekst ("36 Arrows") en voorraadtellers (uses.per "voorraad" met itemUse) worden als aantal gelezen en bij de eerste wijziging omgezet.
   Eén bestand voor browser (window.DNDStock) en Node (tests: node dnd/tools/test-voorraad.js). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDStock = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const low = s => String(s).toLowerCase();
  const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
  const rawName = x => String(isObj(x) ? x.name || x.naam || x.title || "" : x == null ? "" : x).trim();
  const num = v => v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Math.max(0, Math.round(Number(v)));
  /* "36 Arrows", "10 dagen Rations", "2 Oil Flasks"; niet "50 ft Rope" en niet geld */
  const COUNTED = /^(\d+)(?!\s*(?:ft|feet|foot|m|meter|lb|lbs|kg|gp|sp|cp|pp|ep)\b)(?:\s*[x×])?\s+(?:(?:dagen|porties|days|portions)\s+)?(\D.*)$/i;
  const parts = s => { const m = COUNTED.exec(s); return m && !/\b\d+\s*(gp|sp|cp|pp|ep)\b/i.test(s) ? { qty: Number(m[1]), name: m[2].trim() } : null; };
  /* geld is een aantal per muntsoort: {name:"GP", qty:47}. Oude tekst ("42 GP, 9 SP") wordt zo gesplitst. */
  const COIN = /^(pp|gp|ep|sp|cp)$/i;
  const MONEY = /^\d+\s*(pp|gp|ep|sp|cp)(\s*(,|\+|en|and)\s*\d+\s*(pp|gp|ep|sp|cp))*\s*\.?$/i;
  const isCoin = x => COIN.test(rawName(x));
  const moneyText = x => { if (isObj(x) && Object.keys(x).some(k => k !== "name" && k !== "naam")) return null; const s = rawName(x); return MONEY.test(s) ? s : null; };
  /* losse munten, dubbele soorten opgeteld, op de plek waar het geld stond */
  function split(inventory) {
    const out = [], at = {};
    const add = (unit, qty) => { const u = unit.toUpperCase(); if (at[u] === undefined) { at[u] = out.length; out.push({ name: u, qty }); } else out[at[u]] = { name: u, qty: out[at[u]].qty + qty }; };
    (inventory || []).forEach(x => {
      const m = moneyText(x);
      if (m) (m.match(/\d+\s*(pp|gp|ep|sp|cp)/gi) || []).forEach(p => add(p.replace(/[\d\s]/g, ""), parseInt(p, 10)));
      else if (isCoin(x) && isObj(x) && num(x.qty) !== null) add(rawName(x), num(x.qty));
      else out.push(x);
    });
    return out;
  }

  /* de naam zonder het aantal ervoor of "(10 porties)" erachter */
  function label(x) { const n = rawName(x), p = parts(n); return (p ? p.name : n).replace(/\s*\(\d+[^)]*\)\s*$/, "").trim() || n; }
  const stockMax = x => isObj(x) && x.uses && x.uses.per === "voorraad" && Number(x.uses.max) > 0 ? Number(x.uses.max) : null;
  /* het aantal van een voorwerp, of null als het geen aantal heeft; used = wat er van een voorraadteller al af is */
  function count(x, used, max) {
    if (isObj(x) && num(x.qty) !== null) return num(x.qty);
    const m = stockMax(x) || Number(max) || null;
    if (m) return Math.max(0, m - (Number(used) || 0));
    const p = parts(rawName(x)); return p ? p.qty : null;
  }
  const same = (x, name) => low(rawName(x)) === low(name) || low(label(x)) === low(name);
  const find = (inv, name) => { const i = inv.findIndex(x => low(rawName(x)) === low(name)); return i >= 0 ? i : inv.findIndex(x => same(x, name)); };
  const counted = (x, qty) => isObj(x) ? Object.assign({}, x, { name: label(x) === rawName(x) ? rawName(x) : label(x), qty }) : { name: label(x), qty };
  /* een onderdeel van een pak ("10 Torches") als los voorwerp */
  const loose = s => { const p = parts(s); return p ? { name: label(s), qty: p.qty } : s; };

  /* nieuw aantal voor één voorwerp; value: getal, of "+2" / "-1". pack = {name, parts:[tekst]} als het voorwerp nog in een pak zit: dat pak wordt dan uitgepakt.
     Geeft {inventory, from, to, name} of null als het voorwerp er niet is. */
  function set(inventory, name, value, opts) {
    const o = opts || {}, coin = COIN.test(String(name)); let inv = coin ? split(inventory) : (inventory || []).slice(), i = find(inv, name);
    if (i < 0 && coin) i = inv.push({ name: String(name).toUpperCase(), qty: 0 }) - 1; /* een nieuwe muntsoort */
    if (i < 0 && o.pack) {
      const at = find(inv, o.pack.name);
      if (at >= 0 && o.pack.parts.some(p => same(p, name))) { inv.splice(at, 1, ...o.pack.parts.map(loose)); i = find(inv, label(name)); }
    }
    if (i < 0) return null;
    const from = count(inv[i], o.used, o.max), delta = typeof value === "string" && /^\s*[+\-−]/.test(value);
    const v = Number(String(value).replace("−", "-").replace(/\s/g, ""));
    if (!isFinite(v) || String(value).trim() === "" || (delta && from === null)) return null;
    const to = num(delta ? from + v : v), next = counted(inv[i], to);
    inv[i] = next;
    return { inventory: inv, from, to, name: label(next) };
  }

  /* de korte weg voor de DM om een lijst aan te vullen zonder hem te herschrijven: pcs.<naam>.inventoryRemove = ["naam"], inventoryAdd = [voorwerp],
     knowledgeAdd = ["Onderwerp » regel"]. Verwerkt in die volgorde (weghalen en toevoegen samen = vervangen) en daarna weer weggehaald. */
  const asList = v => v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];
  const arr = v => Array.isArray(v) ? v.slice() : isObj(v) ? Object.values(v) : v ? [v] : [];
  const flat = s => low(s).replace(/\s+/g, " ").trim();
  function lists(pc, p, errors) {
    const gone = [];
    if (p.inventoryRemove !== undefined) {
      const inv = arr(p.inventory);
      asList(p.inventoryRemove).forEach(x => {
        const name = rawName(x), i = name ? find(inv, name) : -1;
        if (i < 0) errors.push(pc + ": inventoryRemove \"" + name + "\" staat niet in de inventory"); else gone.push(inv.splice(i, 1)[0]);
      });
      p.inventory = inv; delete p.inventoryRemove;
    }
    if (p.inventoryAdd !== undefined) {
      const inv = arr(p.inventory);
      asList(p.inventoryAdd).forEach(x => {
        const name = rawName(x);
        if (!name) errors.push(pc + ": inventoryAdd bevat een voorwerp zonder naam");
        else if (moneyText(x)) errors.push(pc + ": geld bijschrijven gaat met qty, niet met inventoryAdd (\"" + name + "\")");
        else if (find(inv, name) >= 0 || (parts(name) && find(inv, parts(name).name) >= 0)) errors.push(pc + ": \"" + name + "\" staat al in de inventory (ander aantal: qty; vervangen: ook inventoryRemove)");
        else inv.push(x);
      });
      p.inventory = inv; delete p.inventoryAdd;
    }
    /* wat echt weg is, is ook niet meer in gebruik */
    if (gone.length && Array.isArray(p.equipped)) p.equipped = p.equipped.filter(e => !(gone.some(g => same(g, rawName(e))) && find(p.inventory, rawName(e)) < 0));
    if (p.knowledgeAdd !== undefined) {
      const known = arr(p.knowledge), have = new Set(known.map(flat));
      asList(p.knowledgeAdd).forEach(s => {
        if (typeof s !== "string" || !s.trim()) errors.push(pc + ": knowledgeAdd verwacht tekstregels");
        else if (!have.has(flat(s))) { have.add(flat(s)); known.push(s.trim()); }
      });
      p.knowledge = known; delete p.knowledgeAdd;
    }
  }

  /* de korte weg voor de DM: pcs.<naam>.qty = {"Arrows": "-1", "Lembas": 8} wordt in de inventory verwerkt en weer weggehaald.
     usedOf(pc, naam) = wat er van een oude voorraadteller al af is. Geeft de meldingen over wat niet kon. */
  function apply(state, usedOf) {
    const errors = [];
    Object.entries((state && state.pcs) || {}).forEach(([pc, p]) => {
      if (!isObj(p)) return;
      if (Array.isArray(p.inventory) && p.inventory.some(x => moneyText(x))) p.inventory = split(p.inventory);
      lists(pc, p, errors);
      if (p.qty === undefined) return;
      Object.entries(isObj(p.qty) ? p.qty : {}).forEach(([name, value]) => {
        const i = find(p.inventory || [], name), item = i >= 0 ? p.inventory[i] : null;
        const r = set(p.inventory, name, value, { used: item && usedOf ? usedOf(pc, rawName(item)) : 0 });
        if (r) p.inventory = r.inventory; else errors.push(pc + ": \"" + name + "\" staat niet in de inventory of het getal klopt niet (" + value + ")");
      });
      delete p.qty;
    });
    return errors;
  }

  return { label, count, set, apply, parts, stockMax, split, isCoin };
});
