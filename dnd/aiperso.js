/* Personage maken met een andere AI (dnd/): bouwt de opdracht die de speler in een ander gesprek plakt (spelsysteem, setting, regels, antwoordvorm)
   en leest het JSON-antwoord weer in als karakterblad. Alleen openbare gegevens: regelset en setting, nooit iets uit een lopend verhaal.
   Eén bestand voor browser (window.DNDAiPerso) en Node (tools/test-aiperso.js). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./sw.js"));
  else root.DNDAiPerso = factory(root.DNDSw);
})(typeof self !== "undefined" ? self : this, function (Sw) {
  "use strict";
  const FORMAT = "verhalenvuur-personage";
  const arr = x => Array.isArray(x) ? x : [];
  const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
  const plain = s => String(s == null ? "" : s).replace(/&amp;/g, "&");
  const list = (a, f) => arr(a).map(f).join("\n");
  const kindOf = R => (R.sheet && R.sheet.kind) || "d100";

  /* ---------- de opdracht ---------- */
  /* De creatorgegevens van een setting zijn voor D&D geschreven. Bij een ander spelsysteem gaan alleen de wereldteksten mee die niet over
     D&D-regels gaan; settings zonder eigen creator erven die van Midden-aarde, en die hoort nergens anders thuis. */
  const DNDTALK = /D&D|D&amp;D|point buy|Origin Feat|species|\bclass(es)?\b|subclass|spellcasting/i;
  const CLASSES = /Barbarian|Bard|Cleric|Druid|Fighter|Monk|Paladin|Ranger|Rogue|Sorcerer|Warlock|Wizard|class/;
  function creatorFor(S, R) {
    let c = S.creator || {};
    if (S.id !== "middenaarde" && /Midden-aarde/.test(c.intro || "")) return {};
    if (!R || !R.sheet) return c;
    const o = {};
    ["intro", "bgNote", "langsTip", "spellTip", "magicTip", "aanleiding"].forEach(k => { if (c[k]) { const t = String(c[k]).split(/(?<=\.)\s+/).filter(z => !DNDTALK.test(z)).join(" "); if (t) o[k] = t; } });
    if (!arr(R.sheet.extraText).some(x => x[0] === "spells")) delete o.spellTip; /* zonder spreuken op het blad is spreukadvies D&D-taal */
    o.langs = c.langs;
    o.inspiration = arr(c.inspiration).map(x => CLASSES.test(x) ? String(x).replace(/\s+—\s+[^:]*(?=:|$)/, "") : x);
    return o;
  }
  /* hoofdstukken voor de spelleider (DM-aanwijzingen, open bronvragen) horen niet bij het maken van een personage */
  const forPlayer = t => String(t).split(/\n(?=## )/).filter(z => !/^## (DM\b|AI-spelleider|Open vragen)/.test(z)).join("\n").trim();
  function settingBlock(S, R) {
    if (!S) return "# SETTING\nGeen vaste setting. Vraag de speler in welke wereld en tijd het verhaal speelt en pas het personage daarop aan.";
    const c = creatorFor(S, R), p = S.prompt || {}, out = ["# SETTING: " + S.name, [p.world, S.blurb].filter(Boolean)[0] || "", plain(c.intro)];
    const sp = Object.entries(c.species || {});
    if (sp.length) out.push("## Toegestane species of volken\n" + sp.map(([k, v]) => "- " + k + (v.label && v.label !== k ? " — " + v.label : "") + " (speed " + v.speed + ", " + v.size + ")" + (v.tolk ? ": " + v.tolk : "") + "\n" + list(v.traits, t => "  • " + t[0] + ": " + String(t[1]).replace("(al verwerkt)", "(tel dit mee in de max HP)"))).join("\n"));
    if (Object.keys(c.lineage || {}).length) out.push("## Lineages\n" + Object.entries(c.lineage).map(([k, v]) => "- " + k + ": " + v).join("\n"));
    const tips = [c.speciesTip, c.bgNote, c.langsTip, arr(c.langs).length && "Talen om uit te kiezen: " + c.langs.join(", "), c.spellTip, c.magicTip, c.aanleiding && "Vraag ook: " + c.aanleiding].filter(Boolean);
    if (tips.length) out.push("## Aandachtspunten\n" + tips.map(t => "- " + plain(t)).join("\n"));
    if (arr(c.inspiration).length) out.push("## Voorbeeldconcepten (ter inspiratie)\n" + list(c.inspiration, x => "- " + plain(x)));
    /* alleen de openbare werelddocumenten (sleutel s1_, s2_, ...) */
    Object.keys(S.canon || {}).filter(k => /^s\d/.test(k)).sort().forEach(k => { const d = S.canon[k]; if (d && d.text) out.push("## Wereldinformatie\n" + forPlayer(d.text).slice(0, 16000)); });
    return out.filter(Boolean).join("\n\n");
  }
  /* de classgegevens van de app bevatten Midden-aarde-opmerkingen; die horen alleen bij die setting */
  const ME = /Midden-aarde|Tolkien|Beorn|Rohirrim|Valar|Radagast|Istari|Elfen|elfen|Dúnedain|Gondor|DM-check|DM-goedkeuring/;
  const neutral = t => String(t).replace(/\s*\([^()]*\)/g, x => ME.test(x) ? "" : x).split(/(?<=\.)\s+/).filter(z => !ME.test(z)).join(" ").trim();
  function dndRules(d, S) {
    const clean = S && S.id === "middenaarde" ? String : neutral;
    const tolk = (S && S.creator && S.creator.classTolk) || {};
    const skills = d.skills.map(s => s[0]).join(", ");
    const out = ["# REGELS: D&D 5e (2024)",
      "Gebruik de Engelse 2024-spelregeltermen. Standaard startlevel is 3 (1 t/m 5 mogelijk; vraag het). De samenvattingen hieronder gaan voor op wat jij onthoudt; ontbreekt iets, zeg dat dan en verzin geen regels.",
      "## Ability Scores\n- Point Buy, 27 punten, waarden 8 t/m 15 (kosten: 8=0, 9=1, 10=2, 11=3, 12=4, 13=5, 14=7, 15=9), of Standard Array 15, 14, 13, 12, 10, 8.\n- Daarna de background: +2 en +1 op twee van de drie genoemde abilities, of +1 op alle drie. Maximum 20.\n- Level 4: Ability Score Improvement (+2 verdelen) of een feat.\n- Proficiency Bonus +2 (level 1-4), +3 (level 5). Max HP: hit die + CON-modifier op level 1, daarna per level het gemiddelde (die/2 + 1) + CON-modifier.",
      "## Skills (precies deze sleutels)\n" + skills,
      "## Classes\n" + Object.entries(d.classes).map(([n, c]) => {
        const l = ["### " + n + " — Hit Die d" + c.hd + "; saves " + c.saves.join(", ") + "; kies " + c.skillN + " skills uit " + (c.skills ? c.skills.join(", ") : "alle skills") + "; armor: " + (c.armor.join(", ") || "geen") + "; wapens: " + ({ SM: "Simple en Martial", S: "Simple", SMl: "Simple en Martial met Light", SMf: "Simple en Martial met Finesse of Light" })[c.wp] + (c.tools && c.tools !== "—" ? "; tools: " + c.tools : "")];
        if (tolk[n] || (S && S.id === "middenaarde" && c.tolk)) l.push("In deze setting: " + (tolk[n] || c.tolk));
        if (c.eqA) l.push("Startuitrusting A: " + c.eqA.items.join(", ") + " en " + c.eqA.gp + " GP. Of B: " + c.eqB + " GP.");
        if (c.choice) l.push(c.choice.label + (c.choice.opts ? ": " + c.choice.opts.map(o => o[0] + " (" + o[1] + ")").join("; ") : ": kies een Fighting Style"));
        Object.keys(c.feats || {}).forEach(lv => arr(c.feats[lv]).forEach(f => l.push("- level " + lv + " " + f[0] + ": " + clean(f[1]))));
        if (c.caster) l.push("Spellcasting (" + c.sab + "): cantrips per level 1-5: " + (c.cant ? c.cant.join("/") : "geen") + "; voorbereide spells: " + arr(c.prep).join("/") + "; slots per level 1-5 (per spell level): " + (d.slots[c.caster] || []).map(x => x.join("+")).join(" / ") + (c.caster === "pact" ? " (aantal slots, slot level)" : ""));
        if (c.subs) l.push("Subclasses (vanaf level 3): " + c.subs.map(s => s[0] + " — " + clean(s[1])).join(" | "));
        return l.join("\n");
      }).join("\n\n"),
      "## Backgrounds\n" + Object.entries(d.bg).map(([n, b]) => "- " + n + ": abilities " + b.ab.join("/") + "; skills " + b.sk.join(", ") + "; Origin Feat " + b.feat + "; tool " + b.tool + "; uitrusting " + b.eq.join(", ") + " en " + b.gp + " GP (of 50 GP)").join("\n"),
      "## Origin Feats\n" + Object.entries(d.feats).map(([n, t]) => "- " + n + ": " + clean(t)).join("\n"),
      "## Fighting Styles\n" + Object.entries(d.styles).map(([n, t]) => "- " + n + ": " + t).join("\n"),
      "## Wapens (naam, categorie, melee/ranged, schade, eigenschappen, mastery)\n" + list(d.weapons, w => "- " + w[0] + ", " + (w[1] === "S" ? "Simple" : "Martial") + ", " + (w[2] === "m" ? "melee" : "ranged") + ", " + w[3] + " " + w[4] + (w[5] ? ", " + w[5] : "") + ", " + w[6]),
      "## Armor (basis-AC, max DEX-bonus, soort)\n" + list(d.armor, a => "- " + a[0] + ": " + a[2] + ", " + (a[3] === null ? "volledige DEX" : "DEX max " + a[3]) + ", " + a[4]) + "\nShield: +2 AC."];
    return out.join("\n\n");
  }
  /* spelsystemen met playbooks (Avatar Legends): alle keuzes die bij het maken horen */
  function playbookRules(sh) {
    const pbs = Object.entries(sh.playbooks).map(([n, p]) => {
      const c = (sh.choices || {})[n] || {}, sg = v => (v > 0 ? "+" : "") + v;
      return ["### " + n, "- Startstats: " + sh.stats.map(k => k + " " + sg(p.stats[k])).join(", "), "- Principles (eerste is de plus-kant): " + p.principles.join(" / "), c.demeanor && "- Demeanor: " + c.demeanor, c.feature && "- Playbook-kenmerk: " + c.feature,
        "- Moves (kies 2; met stat = rolbaar): " + p.moves.map(m => m.replace("|", " [") + (m.indexOf("|") >= 0 ? "]" : "")).join("; "), "- Playbooktechniek: " + p.technique].filter(Boolean).join("\n");
    });
    return ["## Stappen, in deze volgorde\n" + (sh.steps || []).map((x, i) => (i + 1) + ". " + x).join("\n"),
      "## Playbooks\nGebruik precies deze gegevens. Wat een move of techniek doet staat hier niet: verzin dat niet, maar zeg dat ik het in mijn boek nakijk.\n\n" + pbs.join("\n\n"),
      "## Advanced techniques (alleen namen, per training en approach)\n" + Object.entries(sh.techniques || {}).map(([g, a]) => "### " + g + "\n" + Object.entries(a).map(([k, l]) => "- " + k + ": " + l.join(", ")).join("\n")).join("\n")].join("\n\n");
  }
  /* sw: de privé regeldata van Star Wars (sw.js); zonder die data blijft de korte regelsamenvatting over */
  function sheetRules(R, sw) {
    const full = R.sheet && R.sheet.picks && Sw && Sw.ok(sw);
    const sh = R.sheet, kind = kindOf(R), dice = sh.statDice;
    const out = ["# REGELS: " + R.label, R.terms ? "Termen: " + R.terms : "", sh.playbooks || full ? "" : sh.note || "",
      "## Kenmerken (sleutels in stats)\n" + sh.stats.map(k => "- " + k + (sh.statLabels && sh.statLabels[k] ? " (" + sh.statLabels[k] + ")" : "") + (dice && dice[k] ? ": " + dice[k] : "")).join("\n") + (sh.statHint ? "\n" + sh.statHint : "") + (dice ? "\nWorden er dobbelstenen gebruikt, laat de speler dan zelf gooien of vraag of jij mag gooien." : "") + ((sh.statMult > 1) ? "\nVul in stats de waarde 3–18 in, niet het vermenigvuldigde getal." : (sh.statGenMult > 1 ? "\nVul in stats het eindgetal in (na vermenigvuldigen)." : ""))];
    if (full) out.push(Sw.rulesText(sw));
    if (arr(sh.professions).length && !full) out.push("## " + (sh.professionLabel || "Profession") + " (veld profession), bijvoorbeeld\n" + sh.professions.join(", "));
    if (kind !== "2d6") out.push("## Skills (precies deze namen als sleutel in skills; neem alleen op wat van de basis afwijkt)\n" + sh.skills.map(s => "- " + s.k + (kind === "d100" || kind === "ose" ? " (basis " + s.base + (s.x6 ? ", x-in-6" : "") + ")" : kind === "d20" ? " (" + s.stat + "; 0 = niet, 1 = proficient, 2 = expertise)" : " (" + s.ch + "; rank 0 t/m 5)")).join("\n"));
    else out.push("## Moves (staan vast, niet invullen in skills)\n" + sh.skills.map(s => "- " + s.k + " (" + s.stat + ")").join("\n"));
    if (sh.skillSpecs) out.push("## Extra skills (veld extra, één per regel)\n" + sh.skillSpecs);
    if (sh.playbooks) out.push(playbookRules(sh));
    /* met de Star Wars-data gaan de gegevens hierboven voor; de referentie zelf noemt species, trees en careers nog als ontbrekend */
    if (R.ref) out.push("## Regelreferentie\n" + (full ? "Algemene samenvatting. Waar die iets ‘[ONTBREEKT]’ noemt of afwijkt van de regels en gegevens hierboven, gelden die hierboven.\n" + forPlayer(R.ref).split(/\n(?=## \d+\. Personage maken)/).map((z, i) => i ? z.replace(/^## \d+\. Personage maken[\s\S]*?(?=\n## |$)/, "") : z).join("\n") : forPlayer(R.ref)));
    return out.filter(Boolean).join("\n\n");
  }
  /* voorbeeld van het antwoord, met precies de velden die het blad kent */
  function example(R) {
    if (!R.sheet) return { formaat: FORMAT, ruleset: "dnd2024", name: "", level: 3, class: "", subclass: "", species: "", background: "", alignment: "", abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, saves: ["str", "con"], skills: { perception: 1, stealth: 2 }, ac: 14, hpMax: 28, speed: 30, initiativeBonus: 0, hitDice: "3d10",
      attacks: [{ name: "Longsword", ability: "str", prof: true, damage: "1d8+3 slashing", notes: "", extra: 0 }], features: "", spellInfo: "", spells: "", equipment: "", currency: { gp: 0, sp: 0, cp: 0 }, languages: "", proficiencies: "", appearance: "", personality: "", backstory: "", concept: "", secrets: "", dmHooks: "" };
    const sh = R.sheet, o = { formaat: FORMAT, ruleset: R.id, name: "" };
    if (sh.picks) sh.picks.forEach(p => { o[p[0]] = ""; }); else o.profession = "";
    if (!sh.noAge) o.age = 25;
    o.stats = {}; sh.stats.forEach(k => { o.stats[k] = 0; });
    if (kindOf(R) !== "2d6") o.skills = { [sh.skills[0].k]: kindOf(R) === "d100" ? 40 : 1 };
    o.extra = "";
    o.meterMax = {}; sh.meters.forEach(m => { o.meterMax[m.k] = null; });
    if (arr(sh.numbers).length) { o.nums = {}; sh.numbers.forEach(n => { o.nums[n.k] = n.def; }); }
    if (arr(sh.lists).length) { o.lists = {}; sh.lists.forEach(l => { o.lists[l.k] = [{ name: "", score: 0 }]; }); }
    o.equipment = ""; arr(sh.extraText).forEach(x => { o[x[0]] = ""; });
    return Object.assign(o, { personality: "", appearance: "", backstory: "", secrets: "", dmHooks: "" });
  }
  function fieldNotes(R) {
    const n = ["Alle tekstvelden zijn gewone tekst (regeleinden als \\n), geen lijsten of objecten.", "secrets = geheimen van het personage voor de DM; dmHooks = haken en open vragen waar de DM iets mee kan."];
    if (!R.sheet) n.push("features: per regel één feature met korte uitleg, ook die van species en feats.", "spellInfo: ability, Spell Save DC, Spell Attack en slots op één regel (leeg als je niet kunt casten). spells: cantrips en spells met korte uitleg.", "skills: alleen proficient (1) of expertise (2). abilities zijn de eindwaarden, inclusief background.", "attacks: ability is str, dex, con, int, wis of cha; damage inclusief modifier.");
    else {
      arr(R.sheet.extraText).forEach(x => n.push(x[0] + ": " + x[1]));
      arr(R.sheet.lists).forEach(l => n.push("lists." + l.k + " (" + l.label + "): " + (l.hint || "naam en score")));
      arr(R.sheet.numbers).forEach(x => n.push("nums." + x.k + ": " + x.label));
      if (R.sheet.picks) n.push(R.sheet.picks.map(p => p[0]).join(", ") + ": precies de namen uit de regels hierboven (Engels).", "stats en skills: de eindwaarden, inclusief gratis ranks en gekochte verhogingen.", "talents: één talent per regel met precies de naam uit de tree (\"Grit x2\" bij twee ranks), ook het gratis talent van je species; geen uitleg erachter.", "duty: Obligation, Duty of Morality met soort en waarde, en je Motivation. nums.xp = de niet bestede XP.");
      n.push("meterMax (" + R.sheet.meters.map(m => m.k + " = " + m.label).join(", ") + "): het maximum; null = de app berekent het.");
      if (R.sheet.playbooks) n.push("profession = de playbooknaam precies zoals hierboven. stats = startstats plus de vrije +1 (en eventuele move-bonus). meterMax: laat alles op null.",
        "lists.principles: precies twee, in de volgorde van het playbook; score = de startpositie van de balance bij de eerste (-1, 0 of 1), bij de tweede het tegengestelde.",
        "training: eerste regel de training en fighting style, daarna per regel een advanced technique als \"Naam (Approach) — mastered\" of \"— learned\".",
        "feats: per regel \"Move: naam\", daarna de keuzes van het playbook-kenmerk, backgrounds, demeanor, hometown en de twee connections.",
        "extra: alleen de gekozen moves met een stat, per regel \"Naam | Stat\". conditions blijft leeg; growth = groepsdoel (group focus).", "backstory: de antwoorden op de history-vragen.");
    }
    return n.map(x => "- " + x).join("\n");
  }
  /* o = {R: regelset, S: setting of null, dnd: regeldata (alleen D&D)} */
  function prompt(o) {
    const R = o.R;
    return ["Je bent mijn gids bij het maken van een personage voor een rollenspel (" + R.label + (o.S ? ", setting " + o.S.name : "") + ").",
      "# WERKWIJZE\n- Spreek Nederlands; spelregeltermen blijven Engels.\n- Ga stap voor stap: stel per bericht één vraag of een klein groepje vragen, geef bij elke keuze een paar passende opties met één zin uitleg, en wacht op mijn antwoord.\n- Volgorde: eerst concept, dan de regelkeuzes (zoals de regels hieronder ze vragen), uitrusting, en tot slot persoonlijkheid, uiterlijk, backstory, geheimen en haken.\n- Wat ik zelf vaststel verander je niet; eigen invullingen stel je eerst voor. Reken alles na en meld het als iets niet volgens de regels is.\n- Blijf trouw aan de setting. De wereldinformatie hieronder is jouw achtergrond: vertel mij geen geheimen of latere gebeurtenissen die mijn personage niet kan weten. Aanwijzingen daarin voor een spelleider gelden niet voor dit gesprek.\n- Geef aan het eind eerst een korte samenvatting. Ben ik akkoord, geef dan het personage als ÉÉN JSON-codeblok in precies de vorm onderaan, zonder commentaar in de JSON. Ik plak dat in de app.\n\nBegin nu met je eerste vraag.",
      settingBlock(o.S, R),
      R.sheet ? sheetRules(R, o.sw) : dndRules(o.dnd, o.S),
      "# ANTWOORDVORM (pas aan het eind)\nZelfde sleutels, jouw waarden:\n```json\n" + JSON.stringify(example(R), null, 1) + "\n```\n" + fieldNotes(R)].join("\n\n");
  }

  /* ---------- het antwoord inlezen ---------- */
  function extract(text) {
    const s = String(text || "").trim(); if (!s) throw new Error("Plak eerst het antwoord van de AI.");
    const tries = [], re = /```[a-zA-Z]*[ \t]*\r?\n([\s\S]*?)```/g; let m;
    while ((m = re.exec(s))) tries.unshift(m[1]); /* het laatste blok eerst */
    const a = s.indexOf("{"), b = s.lastIndexOf("}"); if (a >= 0 && b > a) tries.push(s.slice(a, b + 1));
    for (const t of tries) {
      for (const v of [t, t.replace(/[“”]/g, '"'), t.replace(/,(\s*[}\]])/g, "$1")]) {
        try { const o = JSON.parse(v.trim()); if (isObj(o) && o.name !== undefined) return o; } catch (e) { /* volgende poging */ }
      }
    }
    throw new Error("Ik vind geen geldig personage (JSON). Kopieer het hele codeblok, of vraag de AI om de JSON opnieuw te geven.");
  }
  const str = (v, n) => { if (v == null) return ""; if (Array.isArray(v)) v = v.map(x => isObj(x) ? Object.values(x).join(": ") : x).join("\n"); else if (isObj(v)) v = Object.entries(v).map(([k, x]) => k + ": " + x).join("\n"); return String(v).slice(0, n || 8000); };
  const line = v => str(v, 200).replace(/\s+/g, " ").trim();
  const int = (v, d, lo, hi) => { const n = Math.round(Number(v)); return v === null || v === "" || !isFinite(n) ? d : Math.max(lo, Math.min(hi, n)); };
  const find = (keys, k) => { const norm = x => String(x).toLowerCase().replace(/[^a-z0-9]/g, ""); return keys.find(x => norm(x) === norm(k)); };

  function parseDnd(o, env) {
    const w = [], ab = env.abil, c = {};
    const abKey = k => { const t = String(k).toLowerCase(); const a = ab.find(x => x[0] === t || x[1].toLowerCase() === t || x[2].toLowerCase() === t); return a && a[0]; };
    c.name = line(o.name);
    ["class", "subclass", "species", "background", "alignment", "hitDice", "spellInfo"].forEach(k => { c[k] = line(o[k]); });
    c.level = int(o.level, 3, 1, 20); c.ac = int(o.ac, 10, 1, 40); c.hpMax = int(o.hpMax, 10, 1, 999); c.speed = int(o.speed, 30, 0, 200); c.initiativeBonus = int(o.initiativeBonus, 0, -20, 20);
    c.abilities = {}; ab.forEach(a => { c.abilities[a[0]] = 10; });
    const got = {}; Object.entries(isObj(o.abilities) ? o.abilities : {}).forEach(([k, v]) => { const a = abKey(k); if (a) { c.abilities[a] = int(v, 10, 1, 30); got[a] = true; } });
    if (Object.keys(got).length < ab.length) w.push("Niet alle ability scores stonden erin; ontbrekende staan op 10.");
    c.saves = [...new Set(arr(o.saves).map(abKey).filter(Boolean))];
    c.skills = {}; const bad = [];
    const sk = Array.isArray(o.skills) ? Object.fromEntries(o.skills.map(x => [x, 1])) : (isObj(o.skills) ? o.skills : {});
    Object.entries(sk).forEach(([k, v]) => { const s = find(env.skills.map(x => x[0]), k); if (!s) { bad.push(k); return; } const r = int(v, 1, 0, 2); if (r) c.skills[s] = r; });
    if (bad.length) w.push("Onbekende skills overgeslagen: " + bad.slice(0, 8).join(", "));
    c.rageSkills = /barbarian/i.test(c.class) && c.level >= 3 ? ["acrobatics", "intimidation", "perception", "stealth", "survival"] : [];
    c.attacks = arr(o.attacks).filter(isObj).slice(0, 20).map(a => ({ name: line(a.name).replace(/\|/g, "/") || "Aanval", ability: abKey(a.ability) || "str", prof: a.prof !== false && a.prof !== "n", damage: line(a.damage).replace(/\|/g, "/"), notes: line(a.notes).replace(/\|/g, "/"), extra: int(a.extra, 0, -20, 20) }));
    const cur = isObj(o.currency) ? o.currency : {}; c.currency = { gp: int(cur.gp, 0, 0, 1e6), sp: int(cur.sp, 0, 0, 1e6), cp: int(cur.cp, 0, 0, 1e6) };
    ["features", "spells", "equipment", "languages", "proficiencies", "appearance", "personality", "backstory", "concept", "secrets", "dmHooks"].forEach(k => { c[k] = str(o[k]); });
    return { rec: c, warnings: w };
  }
  function parseGen(o, R) {
    const w = [], sh = R.sheet, kind = kindOf(R), c = { ruleset: R.id, name: line(o.name), profession: line(o.profession), age: line(o.age), stats: {}, skills: {}, lists: {}, meterMax: {}, nums: {} };
    const stats = isObj(o.stats) ? o.stats : {}, missing = [];
    if (sh.picks) { sh.picks.forEach(p => { c[p[0]] = line(o[p[0]]); }); c.profession = sh.picks.map(p => c[p[0]]).filter(Boolean).join(" · ") || c.profession; }
    sh.stats.forEach(k => { const f = find(Object.keys(stats), k), d = sh.statDefault != null ? sh.statDefault : (R.sys === "dg" ? 10 : 50); if (f === undefined) missing.push(k); c.stats[k] = int(f === undefined ? d : stats[f], d, -10, 999); });
    if (missing.length) w.push("Ontbrekende kenmerken staan op de standaardwaarde: " + missing.join(", "));
    const extra = str(o.extra).split("\n").map(x => x.trim()).filter(Boolean);
    if (kind !== "2d6") Object.entries(isObj(o.skills) ? o.skills : {}).forEach(([k, v]) => {
      const s = find(sh.skills.map(x => x.k), k) || (sh.skills.find(x => find([x.label], k)) || {}).k, max = kind === "pool" ? 5 : kind === "d20" ? 2 : 99;
      if (s) c.skills[s] = int(v, 0, 0, max);
      else { extra.push(line(k).replace(/\|/g, "/") + " | " + int(v, 0, 0, max)); w.push("‘" + line(k) + "’ staat bij de extra skills."); }
    });
    c.extra = extra.join("\n");
    const mm = isObj(o.meterMax) ? o.meterMax : {}; sh.meters.forEach(m => { const v = int(mm[m.k], null, 0, 9999); if (v !== null) c.meterMax[m.k] = v; });
    const nm = isObj(o.nums) ? o.nums : {}; arr(sh.numbers).forEach(n => { const v = int(nm[n.k], null, -999, 1e7); if (v !== null) c.nums[n.k] = v; });
    arr(sh.lists).forEach(l => { c.lists[l.k] = arr(o.lists && o.lists[l.k]).slice(0, 30).map(x => ({ name: line(isObj(x) ? x.name : x).replace(/\|/g, "/"), score: int(isObj(x) ? x.score : 0, 0, -999, 999) })).filter(x => x.name); });
    ["equipment", "personality", "appearance", "backstory", "secrets", "dmHooks"].concat(arr(sh.extraText).map(x => x[0])).forEach(k => { c[k] = str(o[k]); });
    return { rec: c, warnings: w };
  }
  /* env = {rulesets: DNDRulesets, current: gekozen spelsysteem, abil, skills} */
  function parse(text, env) {
    const o = extract(text), id = String(o.ruleset || env.current || "dnd2024");
    if (!env.rulesets.list().some(r => r.id === id)) throw new Error("Onbekend spelsysteem in het antwoord: " + id);
    const R = env.rulesets.get(id), res = R.sheet ? parseGen(o, R) : parseDnd(o, env);
    if (R.sheet && R.sheet.picks && Sw && Sw.ok(env.sw)) { const rec = res.rec, so = Sw.speciesOf(env.sw, rec.species); if (so) Object.assign(rec.nums, { wtbase: so.wt, stbase: so.st }); if (!rec.speciestraits && so) rec.speciestraits = Object.values(so.traits).join("\n"); res.warnings.push(...Sw.check(env.sw, rec)); }
    if (!res.rec.name) throw new Error("Het personage heeft nog geen naam.");
    res.rec.createdBy = "ai-gesprek";
    return { ruleset: id, rec: res.rec, warnings: res.warnings };
  }
  return { FORMAT: FORMAT, prompt: prompt, parse: parse, extract: extract, example: example };
});
