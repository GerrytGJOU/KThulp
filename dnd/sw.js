/* Star Wars RPG (FFG/Edge) in dnd/: koppelt de privé regeldata (database dnd/rules/sw: species, careers, talent trees, talentbeschrijvingen)
   aan het karakterblad, de opdracht voor personage maken en de spelleider. Hier staan alleen de rekenregels voor het maken van een personage;
   de boekinhoud komt uitsluitend uit de database (alleen voor toegelaten spelers). Zonder data blijft alles werken zoals voorheen.
   Eén bestand voor browser (window.DNDSw) en Node (DM-tools, tests). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDSw = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const arr = x => Array.isArray(x) ? x : (x && typeof x === "object" ? Object.values(x) : []);
  const norm = s => String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9]/g, "");
  const title = s => String(s || "").toLowerCase().replace(/(^|[\s(\/-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/ (Of|The|And) /g, m => m.toLowerCase());

  /* ---------- vaste rekenregels voor het maken van een personage ---------- */
  const START = {
    credits: 500, careerFree: { EotE: 4, AoR: 4, FaD: 3 }, specFree: 2, maxChar: 5, maxSkill: 2, morality: 50,
    obligation: { 2: 20, 3: 15, 4: 10, 5: 10, "6+": 5 }, duty: { 2: 20, 3: 15, 4: 10, "5+": 5 },
    extra: "elk hoogstens één keer: +5 XP (kost 5), +10 XP (kost 10), +1.000 credits (kost 5), +2.500 credits (kost 10)"
  };
  const OBLIGATIONS = ["Addiction", "Betrayal", "Blackmail", "Bounty", "Criminal", "Debt", "Dutybound", "Family", "Favor", "Oath", "Obsession", "Responsibility"];
  const DUTIES = ["Combat Victory", "Counter-Intelligence", "Intelligence", "Internal Security", "Personnel", "Political Support", "Recruiting", "Resource Acquisition", "Sabotage", "Space Superiority", "Support", "Tech Procurement"];
  const charCost = (from, to) => { let n = 0; for (let v = from + 1; v <= to; v++) n += 10 * v; return n; };
  const talentCost = row => 5 * (row + 1);

  /* ---------- opzoeken ---------- */
  const ok = d => !!(d && d.species && d.careers && d.talents);
  const find = (list, name, key) => list.find(x => norm(key ? x[key] : x) === norm(name));
  const speciesOf = (d, name) => ok(d) && name ? find(arr(d.species), name, "name") || null : null;
  function careerOf(d, name) {
    if (!ok(d) || !name) return null; const k = Object.keys(d.careers).find(x => norm(x) === norm(name));
    return k ? Object.assign({ name: k }, d.careers[k]) : null;
  }
  /* sommige specializations komen bij meer careers voor (Pilot, Mechanic, Scout, Slicer): eerst in de eigen career zoeken */
  function specOf(d, career, name) {
    if (!ok(d) || !name) return null;
    const own = careerOf(d, career), order = (own ? [own.name] : []).concat(Object.keys(d.careers));
    for (const c of order) { const specs = (d.careers[c] || {}).specs || {}, k = Object.keys(specs).find(x => norm(x) === norm(name)); if (k) return Object.assign({ name: k, career: c }, specs[k]); }
    return null;
  }
  const talentName = (d, text) => Object.keys((d && d.talents) || {}).find(k => norm(k) === norm(text)) || null;
  const isKnowledge = s => /^Knowledge/.test(s);
  function careerSkills(d, c) {
    const set = new Set(), cr = careerOf(d, c && c.career), sp = specOf(d, c && c.career, c && c.specialization), so = speciesOf(d, c && c.species);
    if (cr) arr(cr.skills).forEach(s => set.add(s));
    if (sp) arr(sp.skills).forEach(s => set.add(s));
    if (so && arr(so.traits).some(t => /alle Knowledge skills/i.test(t))) ["Core Worlds", "Education", "Lore", "Outer Rim", "Underworld", "Warfare", "Xenology"].forEach(k => set.add("Knowledge (" + k + ")"));
    return set;
  }
  /* wat een species gratis geeft, afgelezen uit de data */
  function speciesFree(so) {
    const o = { skills: arr(so && so.skills).slice(), choose: [], noncareer: 0, talents: [], careerRanks: 0, specRanks: 0 };
    arr(so && so.traits).forEach(t => {
      let m = t.match(/^1 rank (.+?) of (.+?) \(bij/); if (m) o.choose = [m[1], m[2]];
      if (/^1 rank in twee verschillende non-career/.test(t)) o.noncareer = 2;
      m = t.match(/^Start met 1 rank ([A-Z][A-Za-z' -]+?)\.?$/); if (m) o.talents.push(m[1]);
      m = t.match(/career (\d+) career skills .*specialization (\d+)/); if (m) { o.careerRanks = +m[1]; o.specRanks = +m[2]; }
    });
    return o;
  }
  const careerRanks = (cr, so) => speciesFree(so).careerRanks || (cr && cr.free) || START.careerFree[arr(cr && cr.books)[0]] || 4;
  const specRanks = so => speciesFree(so).specRanks || START.specFree;
  const forceStart = (cr, sp) => (cr && cr.force) || (sp && sp.career === "Universal" && /force/i.test(sp.name) ? 1 : 0);

  /* ---------- talents op het blad ---------- */
  /* per regel een talent: "Grit", "Grit x2", "Grit (2)" of "Grit — uitleg" */
  function talentsOnSheet(d, c) {
    const out = {}, keys = Object.keys((d && d.talents) || {}).sort((a, b) => norm(b).length - norm(a).length);
    String((c && c.talents) || "").split(/\n|;|,/).forEach(line => {
      const head = line.split(/—|–|:| - /)[0].replace(/^[\s•*-]+/, "");
      let n = 1; const m = head.match(/(?:\bx\s*(\d)|(\d)\s*x\b|\(\s*(\d)\s*\)|\brank\s*(\d))/i); if (m) n = +(m[1] || m[2] || m[3] || m[4]);
      const bare = norm(head.replace(/(?:\bx\s*\d|\d\s*x\b|\(\s*\d\s*\)|\brank\s*\d)/ig, ""));
      const k = bare && keys.find(x => norm(x) === bare); if (k) out[k] = (out[k] || 0) + n;
    });
    return out;
  }
  function talentLines(d, c) {
    return Object.entries(talentsOnSheet(d, c)).map(([k, n]) => ({ k, name: title(k), n, text: d.talents[k] || "" }));
  }
  const talentText = (d, c) => talentLines(d, c).map(t => "- " + t.name + (t.n > 1 ? " (x" + t.n + ")" : "") + ": " + t.text).join("\n");
  /* welke vakken van de tree verklaren de talents op het blad? Goedkoopste eerst, steeds vanaf de bovenste rij of een verbonden vak */
  function buyTalents(spec, want) {
    const left = Object.assign({}, want), have = new Set(); let xp = 0;
    const near = (r, c) => r === 0 || arr(spec.links).some(l => { const [a, b, dir] = l, r2 = dir === "d" ? a + 1 : a, c2 = dir === "r" ? b + 1 : b; return (a === r && b === c && have.has(r2 + "," + c2)) || (r2 === r && c2 === c && have.has(a + "," + b)); });
    for (let busy = true; busy;) {
      busy = false;
      for (let r = 0; r < 5 && !busy; r++) for (let c = 0; c < 4; c++) {
        const k = norm(arr(arr(spec.tree)[r])[c]), w = Object.keys(left).find(x => norm(x) === k && left[x] > 0);
        if (w && !have.has(r + "," + c) && near(r, c)) { have.add(r + "," + c); left[w]--; xp += talentCost(r); busy = true; break; }
      }
    }
    return { xp, left: Object.keys(left).filter(k => left[k] > 0) };
  }

  /* ---------- startwaarden op het blad zetten ---------- */
  function apply(d, c) {
    const so = speciesOf(d, c.species), cr = careerOf(d, c.career), sp = specOf(d, c.career, c.specialization);
    if (!so) return { error: "Kies eerst een species." };
    if (!cr) return { error: "Kies eerst een career." };
    if (!sp) return { error: "Kies eerst een specialization." };
    const free = speciesFree(so);
    c.species = so.name; c.career = cr.name; c.specialization = sp.name; c.profession = [so.name, cr.name, sp.name].join(" · ");
    c.stats = Object.assign({}, so.ch);
    c.skills = Object.assign({}, c.skills); free.skills.forEach(s => { if (!(Number(c.skills[s]) >= 1)) c.skills[s] = 1; });
    c.nums = Object.assign({}, c.nums, { wtbase: so.wt, stbase: so.st, xp: so.xp, credits: START.credits, force: forceStart(cr, sp) });
    c.meterMax = {};
    c.speciestraits = arr(so.traits).join("\n");
    const talents = String(c.talents || "").split("\n").filter(Boolean);
    free.talents.forEach(t => { const k = talentName(d, t), label = k ? title(k) : t; if (talents.indexOf(label) < 0) talents.push(label); });
    c.talents = talents.join("\n");
    const todo = ["Kies " + careerRanks(cr, so) + " gratis ranks uit je career skills: " + arr(cr.skills).join(", ") + "."];
    if (arr(sp.skills).length) todo.push("Kies " + specRanks(so) + " gratis ranks uit je specialization: " + arr(sp.skills).join(", ") + ".");
    if (free.choose.length) todo.push("Species: 1 gratis rank " + free.choose.join(" of ") + ".");
    if (free.noncareer) todo.push("Species: 1 gratis rank in " + free.noncareer + " verschillende non-career skills.");
    todo.push("Besteed " + so.xp + " XP aan characteristics, skills en talents.");
    return { message: todo.join("\n") };
  }

  /* ---------- nakijken van een nieuw personage ---------- */
  function check(d, c) {
    if (!ok(d) || !c) return [];
    const w = [], so = speciesOf(d, c.species), cr = careerOf(d, c.career), sp = specOf(d, c.career, c.specialization);
    if (!so) w.push("Species ‘" + (c.species || "—") + "’ staat niet in de regeldata.");
    if (!cr || cr.name === "Universal") w.push("Career ‘" + (c.career || "—") + "’ staat niet in de regeldata.");
    if (!sp) w.push("Specialization ‘" + (c.specialization || "—") + "’ staat niet in de regeldata.");
    else if (cr && sp.career !== cr.name) w.push("De start-specialization moet bij de career " + cr.name + " horen.");
    if (!so || !cr || !sp) return w;
    const free = speciesFree(so), cs = careerSkills(d, c), ranks = {};
    let xp = 0;
    Object.entries(so.ch).forEach(([k, base]) => {
      const v = Number((c.stats || {})[k]); if (!isFinite(v)) return;
      if (v < base) w.push(k + " " + v + " is lager dan de startwaarde van " + so.name + " (" + base + ").");
      if (v > START.maxChar) w.push(k + " " + v + " is bij creatie te hoog (maximum " + START.maxChar + ").");
      xp += charCost(base, v);
    });
    Object.entries(c.skills || {}).forEach(([k, v]) => { const n = Number(v) || 0; if (n > START.maxSkill) w.push(k + " rank " + n + " is bij creatie te hoog (maximum " + START.maxSkill + ")."); if (n > 0) ranks[k] = n; });
    free.skills.forEach(s => { if (!ranks[s]) w.push(so.name + " krijgt gratis 1 rank " + s + ", maar die ontbreekt."); });
    /* gratis ranks zo voordelig mogelijk verdelen: steeds op de hoogste nog betaalde rank */
    const paid = Object.assign({}, ranks), take = (names, n) => { const used = new Set(); for (let i = 0; i < n; i++) { const best = names.filter(s => paid[s] > 0 && !used.has(s)).sort((a, b) => paid[b] - paid[a])[0]; if (!best) return n - i; paid[best]--; used.add(best); } return 0; };
    take(free.skills, free.skills.length);
    if (free.choose.length) take(free.choose, 1);
    const open1 = take(arr(sp.skills), specRanks(so)), open2 = take(arr(cr.skills), careerRanks(cr, so));
    const open3 = free.noncareer ? take(Object.keys(paid).filter(s => !cs.has(s)), free.noncareer) : 0;
    if (open1 + open2 + open3) w.push("Nog niet alle gratis skill ranks zijn gebruikt (" + (open1 + open2 + open3) + " open).");
    Object.entries(paid).forEach(([s, n]) => { for (let r = ranks[s] - n + 1; r <= ranks[s]; r++) xp += 5 * r + (cs.has(s) ? 0 : 5); });
    const want = talentsOnSheet(d, c);
    free.talents.forEach(t => { const k = talentName(d, t); if (k && want[k]) want[k]--; });
    const buy = buyTalents(sp, want); xp += buy.xp;
    if (buy.left.length) w.push("Niet te kopen in de tree van " + sp.name + " (niet aanwezig, niet verbonden of te vaak): " + buy.left.map(title).join(", ") + ". Controleer dit; bij een tweede specialization klopt deze melding niet.");
    const extra = /Gand/.test(so.name) && /zonder longen|met longen/i.test(String(c.speciestraits || "") + String(c.feats || "")) ? 10 : 0;
    if (xp > so.xp + 15 + extra) w.push("Er is " + xp + " XP besteed; " + so.name + " heeft " + so.xp + " (met extra Obligation/Duty/Morality hoogstens " + (so.xp + 15 + extra) + ").");
    else if (xp > so.xp) w.push("Er is " + xp + " XP besteed bij " + so.xp + " start-XP: leg de " + (xp - so.xp) + " extra XP vast bij Obligation, Duty of Morality.");
    /* de overgebleven XP moet passen bij de aankopen (extra XP uit Obligation/Duty/Morality telt mee als speling) */
    const left = c.nums && c.nums.xp !== "" && c.nums.xp != null ? Number(c.nums.xp) : NaN;
    if (isFinite(left) && xp <= so.xp + 15 + extra && (left < Math.max(0, so.xp - xp) || left > so.xp + 15 + extra - xp))
      w.push("Er staat " + left + " XP over, maar volgens de aankopen (" + xp + " van " + so.xp + " XP besteed) hoort dat " + Math.max(0, so.xp - xp) + " te zijn, plus eventuele extra XP uit Obligation, Duty of Morality.");
    return w;
  }

  /* ---------- tekst voor de opdracht "personage maken" ---------- */
  const COL = "ABCD";
  function treeText(sp) {
    const rows = arr(sp.tree).map((row, r) => "  rij " + (r + 1) + " (" + talentCost(r) + " XP): " + arr(row).map((n, c) => COL[c] + " " + title(n)).join(" | "));
    const links = arr(sp.links).map(l => COL[l[1]] + (l[0] + 1) + "-" + (l[2] === "d" ? COL[l[1]] + (l[0] + 2) : COL[l[1] + 1] + (l[0] + 1)));
    return rows.concat("  verbindingen: " + links.join(", ")).join("\n");
  }
  function rulesText(d) {
    if (!ok(d)) return "";
    const out = [];
    out.push(["## Personage maken (volg deze regels)",
      "1. Concept en achtergrond. Vraag ook welke van de drie lijnen de groep speelt: Edge of the Empire (Obligation), Age of Rebellion (Duty) of Force and Destiny (Morality).",
      "2. Obligation, Duty of Morality (zie onder).",
      "3. Species: geeft characteristics, wound en strain threshold (basis + Brawn resp. Willpower), start-XP en eigenschappen.",
      "4. Career: de career skills; kies daaruit gratis 1 rank in 4 verschillende skills (Force and Destiny: 3). Force and Destiny-careers geven Force Rating 1.",
      "5. Specialization binnen de career: 4 extra career skills; kies daaruit gratis 1 rank in 2 verschillende. Droids: 6 resp. 3 gratis ranks.",
      "6. XP besteden: characteristic verhogen kost 10 × de nieuwe waarde, elke stap apart, alleen bij creatie, maximum " + START.maxChar + ". Skill rank kost 5 × de nieuwe rank (+5 voor een non-career skill), maximum rank " + START.maxSkill + " bij creatie. Talent kost 5, 10, 15, 20 of 25 XP naar de rij; alleen een vak op de bovenste rij of een vak met een verbindingslijn naar een al gekocht talent; elk vak één keer (hetzelfde talent in twee vakken geeft een extra rank). Extra specialization: 10 × het totale aantal specializations (inclusief de nieuwe), +10 als hij niet bij je career hoort; Universal specializations kosten als een career specialization en geven geen start-specialization.",
      "7. Afgeleid: Wound Threshold, Strain Threshold, Soak (Brawn + armor), Defense (meestal 0 zonder armor of talent).",
      "8. Motivation (Ambition, Cause of Relationship) en uitrusting: " + START.credits + " credits; Restricted (R) alleen met toestemming van de GM. Na het winkelen 1d100 extra zakgeld.",
      "Onbesteede XP blijft staan."].join("\n"));
    out.push(["## Obligation, Duty en Morality",
      "- Obligation (Edge), startwaarde naar aantal spelers: " + Object.entries(START.obligation).map(([k, v]) => k + " spelers " + v).join(", ") + ". Soorten: " + OBLIGATIONS.join(", ") + ". Extra Obligation, " + START.extra + "; niet meer extra dan de startwaarde.",
      "- Duty (Rebellion), startwaarde: " + Object.entries(START.duty).map(([k, v]) => k + " spelers " + v).join(", ") + ". Soorten o.a.: " + DUTIES.join(", ") + ". Duty inleveren voor dezelfde bonussen (zelfde bedragen), niet meer dan de startwaarde.",
      "- Morality (Force and Destiny): start " + START.morality + ", met een emotional strength en weakness. Kies één optie: +10 XP, of +2.500 credits, of +5 XP en +1.000 credits, of Morality 21 hoger of lager (29 of 71)."].join("\n"));
    out.push("## Species (gebruik precies deze gegevens)\n" + arr(d.species).map(s => "### " + s.name + "\n- " + Object.entries(s.ch).map(([k, v]) => k + " " + v).join(", ") + "; Wound " + s.wt + " + Brawn; Strain " + s.st + " + Willpower; " + s.xp + " XP\n" + arr(s.traits).map(t => "- " + t).join("\n")).join("\n"));
    out.push("## Careers en specializations\nRijen en kolommen van de talent tree: een verbinding A1-A2 is verticaal, A1-B1 horizontaal.\n" + Object.keys(d.careers).map(n => {
      const c = d.careers[n];
      return "### " + n + " (" + arr(c.books).join(", ") + ")" + (arr(c.skills).length ? "\nCareer skills: " + arr(c.skills).join(", ") : "\nGeen career: alleen extra aan te schaffen") + (c.force ? "\nForce Rating " + c.force : "") +
        "\n" + Object.keys(c.specs || {}).map(k => { const s = c.specs[k]; return "#### " + k + (arr(s.skills).length ? " — skills: " + arr(s.skills).join(", ") : "") + "\n" + treeText(s); }).join("\n");
    }).join("\n"));
    out.push("## Talents (korte uitleg; bij [?] zeg je dat ik het in het boek nakijk)\n" + Object.keys(d.talents).sort().map(k => "- " + title(k) + ": " + d.talents[k]).join("\n"));
    out.push("## Niet beschikbaar\nForce powers, de uitleg van skills en de uitrustingslijsten staan niet in deze opdracht. Verzin geen kosten of effecten: vraag mij wat er in het boek staat, of noteer de keuze met ‘nakijken’.");
    out.push(["## Controle vóór het JSON-blok",
      "Zet in de samenvatting een XP-overzicht: start-XP van de species, extra XP uit Obligation/Duty/Morality, elke aankoop met zijn prijs (characteristics, skill ranks, talents met rij en vak, extra specialization), het totaal en wat overblijft. Dat restant is nums.xp.",
      "Controleer daarna:",
      "- stats zijn de characteristics van de species plus gekochte verhogingen, geen enkele boven " + START.maxChar + ".",
      "- skills bevat elke rank: species-skill, de gratis career- en specialization-ranks en gekochte ranks; geen enkele boven rank " + START.maxSkill + ".",
      "- talents bevat alleen namen uit de tree van je specialization (plus het gratis species-talent), elk vak bereikbaar via een verbinding.",
      "- nums.wtbase en nums.stbase zijn de Wound- en Strain-basis van de species; nums.force is de Force Rating van de career (anders 0); meterMax laat je null.",
      "- duty noemt de soort en waarde van Obligation, Duty of Morality (met emotional strength en weakness) en de Motivation.",
      "- equipment: elk voorwerp met prijs; nums.credits = wat er na het winkelen over is. armor: armor, Soak en Defense."].join("\n"));
    return out.join("\n\n");
  }

  return { START, OBLIGATIONS, DUTIES, ok, norm, title, speciesOf, careerOf, specOf, careerSkills, speciesFree, careerRanks, specRanks, charCost, talentCost, talentsOnSheet, talentLines, talentText, buyTalents, apply, check, treeText, rulesText };
});
