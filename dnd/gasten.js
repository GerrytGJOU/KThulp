/* Spelers en gasten (drop-in, drop-out) van de D&D-app (dnd/).
   Eén bestand dat in de browser (window.DNDGasten) en in Node (require, voor claude-dm.js en de test) werkt.
   Gegevens: dnd/campaignIndex/{id}/presence/{spelernaam} = {guest:true?, off:true?, until:ronde?}.
   - geen record: vaste speler die gewoon meespeelt;
   - guest:true: gastspeler (staat ook in party/{naam}, met een personage);
   - off:true: speelt nu niet mee (komt niet in awaiting; het personage blijft op de achtergrond);
   - until:N: laatste ronde waarin de speler meespeelt; daarna telt hij als niet meespelend (zonder dat iemand iets hoeft te schrijven).
   De party zelf (campaignIndex/{id}/party) verandert hier niet: wie niet speelt blijft er dus gewoon in staan, met zijn personage.
   Geen geheimen in dit bestand. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDGasten = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const rec = (presence, name) => (presence && presence[name] && typeof presence[name] === "object") ? presence[name] : null;

  /* speelt deze speler mee in de ronde die hij nog moet beantwoorden? */
  function isActive(presence, name, round) {
    const p = rec(presence, name); if (!p) return true;
    if (p.off) return false;
    if (p.until != null && Number(round) > Number(p.until)) return false;
    return true;
  }
  const isGuest = (presence, name) => !!(rec(presence, name) && rec(presence, name).guest);

  /* alle namen uit de party die in `round` meespelen (round = de ronde waarvoor je awaiting bepaalt) */
  function activeNames(names, presence, round) { return (names || []).filter(n => isActive(presence, n, round)); }

  /* een gast speelt alleen nog de lopende ronde: hierna valt hij af (voor een tekstje aan de DM) */
  function leavesAfter(presence, name, round) {
    const p = rec(presence, name); return !!(p && !p.off && p.until != null && Number(p.until) === Number(round));
  }

  /* awaiting opschonen: alleen wie meespeelt; blijft er niemand over, dan alle meespelers */
  function filterAwaiting(aw, names, presence, round) {
    const act = activeNames(names, presence, round);
    const l = (aw || []).filter(n => act.includes(n));
    return l.length ? l : act.slice();
  }

  /* de tekst bij een speler in het SPELERS-blok van de DM; `round` = de ronde die nu beantwoord wordt (de volgende is round+1) */
  function dmNote(presence, name, round, hasChar) {
    const p = rec(presence, name), next = Number(round) + 1; if (!p) return "";
    if (!isActive(presence, name, next)) {
      if (p.off || (p.until != null && Number(round) > Number(p.until))) return " [SPEELT NU NIET MEE" + (p.guest ? " (gastspeler)" : "") + ": zet deze speler nooit in awaiting en bestuur dit personage niet; het blijft op de achtergrond bij de groep of blijft logisch achter, doet niets belangrijks, loopt geen levensgevaar op en kan niet sterven; vertel het zonder drama, desnoods in een bijzin]";
      return " [verlaat het verhaal na deze ronde: " + (p.guest ? "gastspeler" : "speler") + ", zet hem of haar niet meer in awaiting; laat het personage op een natuurlijke manier achterblijven of weggaan]";
    }
    if (p.guest) return " [GASTSPELER" + (hasChar ? "" : ", nog zonder personage") + (p.until != null ? ", speelt t/m ronde " + p.until + " mee" : ", speelt mee tot de beheerder hem uitzet") + (p.since != null && Number(round) <= Number(p.since) ? "; NIEUW aan tafel: laat het personage zo snel en natuurlijk mogelijk bij de groep aansluiten, zet het in statePatch.pcs en geef deze speler snel iets te doen" : "") + "]";
    return "";
  }

  /* gast toevoegen: schrijfpaden voor een multi-path update (nooit een geneste container) */
  function addGuestPaths(base, name, charKey, round, beurten) {
    const up = {}, n = Math.floor(Number(beurten));
    up[base + "/party/" + name] = charKey || "";
    up[base + "/presence/" + name] = { guest: true, since: Number(round) || 0, until: n > 0 ? (Number(round) || 0) + n : null, off: null };
    return up;
  }
  function removePaths(base, name) { const up = {}; up[base + "/party/" + name] = null; up[base + "/presence/" + name] = null; return up; }
  function setOffPaths(base, name, off, existing) {
    const up = {}, p = Object.assign({}, rec({ x: existing }, "x") || {});
    if (off) p.off = true; else { delete p.off; delete p.until; }
    up[base + "/presence/" + name] = Object.keys(p).length ? p : null;
    return up;
  }
  function setBeurtenPaths(base, name, round, beurten, existing) {
    const up = {}, p = Object.assign({}, rec({ x: existing }, "x") || {}), n = Math.floor(Number(beurten));
    delete p.off; if (n > 0) p.until = Number(round) + n; else delete p.until;
    up[base + "/presence/" + name] = Object.keys(p).length ? p : null;
    return up;
  }

  /* korte tekst voor de lijst */
  function label(presence, name, round) {
    const p = rec(presence, name);
    if (!p) return "Vaste speler";
    if (p.off) return (p.guest ? "Gast" : "Vaste speler") + ", doet nu niet mee";
    if (p.until != null && Number(round) > Number(p.until)) return (p.guest ? "Gast" : "Vaste speler") + ", klaar (t/m ronde " + p.until + ")";
    if (p.until != null && Number(round) === Number(p.until)) return (p.guest ? "Gast" : "Vaste speler") + ", speelt nu de laatste beurt";
    if (p.until != null) { const k = Number(p.until) - Number(round) + 1; return (p.guest ? "Gast" : "Vaste speler") + ", nog " + k + " beurt" + (k === 1 ? "" : "en") + " (t/m ronde " + p.until + ")"; }
    return p.guest ? "Gast, tot je hem uitzet" : "Vaste speler";
  }

  return { isActive, isGuest, activeNames, leavesAfter, filterAwaiting, dmNote, addGuestPaths, removePaths, setOffPaths, setBeurtenPaths, label };
});
