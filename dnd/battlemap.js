/* Gevechtskaart: gedeelde logica (app en DM-script) en het tekenen ervan (alleen in de browser).
   De kaart staat in de Stand: state.battle = {title, grid:["..TT..",...], pos:{"Wulfgrim":"G6"}, size:{"Warg":2}, speed:{"Orc 1":30}, from:{}}.
   Optioneel battle.height: regels van dezelfde maat als grid met per vak een niveau 0-9 (1 niveau = 10 ft); voorlopig alleen beeld.
   Spelers sturen hun zet mee in hun actie als "[kaart: Naam G6>K5, 20 ft, Dash]"; advance() verwerkt die vóór de wijzigingen van de DM. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.BattleMap = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const BLOCK = { T: "boom", R: "rots", "#": "muur", H: "dichte heg", D: "dichte deur", "^": "gebouw met strodak", "=": "gebouw met leistenen dak", "+": "gebouw met houten dak", C: "vuur", x: "obstakel", W: "diep water of afgrond", v: "kloof" };
  const HARD = { w: "ondiep water", b: "struiken of puin", L: "lage muur", i: "glad ijs", n: "diepe sneeuw", r: "riet", z: "spinrag", K: "kantelen" };
  const OPEN = { ".": "gras of grond", p: "pad", s: "stenen vloer", e: "kale aarde", a: "zand", m: "weergang" };
  /* zicht staat los van lopen: 3 = geen zichtlijn, 2 = driekwart dekking, 1 = halve dekking, niets = vrij zicht */
  const SIGHT = { "#": 3, H: 3, D: 3, "^": 3, "=": 3, "+": 3, T: 2, R: 2, K: 2, x: 1, L: 1, b: 1, r: 1 };
  const COVER = ["", "halve dekking", "driekwart dekking", "geen zichtlijn"];
  const ROOFS = { "^": "dak-stro", "=": "dak-leisteen", "+": "dak-hout" };
  const MAXW = 30, MAXH = 24;

  /* ---------- afbeeldingen (gesneden door tools/slice-battle-sheets.py) ---------- */
  const ART = "assets/battle/", ARTV = "?v=5";
  const art = f => ART + f + ".webp" + ARTV;
  /* battle.floor = ondergrond onder "." en onder voorwerpen */
  const FLOORS = { gras: "gras", bos: "bos", aarde: "aarde", keien: "keien", plavuis: "plavuis", grot: "grot", planken: "planken", sneeuw: "sneeuw", zand: "zand", moeras: "moeras", puin: "puingrond", berghal: "bergvloer", as: "as", donkerwoud: "donkerwoud", sneeuwkeien: "sneeuwkeien", ruine: "ruinevloer" };
  /* battle.decor = {"C4":"tent"}; de waarde is de schaal ten opzichte van een vak */
  const PROPS = { loofboom: 1.5, den: 1.5, dodeboom: 1.5, stronk: 1.1, rots: 1.2, rotsblokken: 1.1, struik: 1.15, doornstruik: 1.15, boomstam: 1.5, riet: 1.1, waterlelies: 1, paddenstoelen: .9, varens: 1.15, wortels: 1.15, brandhout: 1, graspol: 1,
    kampvuur: 1.15, tent: 1.6, slaaprol: 1, kist: .95, ton: .95, kratten: 1.05, tafel: 1.15, kar: 1.5, zuil: 1.4, muurstuk: 1.3, puin: 1.15, sokkel: 1.05, put: 1.2, vuurkorf: 1, altaar: 1.2, deur: 1,
    bed: 1.5, stoel: .8, bank: 1.2, boekenkast: 1.15, haard: 1.4, toonbank: 1.6, kleed: 1.7, kandelaar: .7, aambeeld: .95, wapenrek: 1.1, zakken: 1, hooibaal: 1.1, drinkbak: 1.1, kaarttafel: 1.35, bijenkorf: .85, wenteltrap: 1.6,
    brugsteen: 1, brughout: 1, brugkapot: 1, steiger: 1, palissade: 1, stapelmuur: 1, hek: 1, haag: 1, poort: 1, opendeur: 1, trap: 1.4, vlot: 1.6, roeiboot: 1.8, wegwijzer: 1.1, rondezuil: 1, standbeeld: 1.2,
    stalagmieten: 1.2, grotopening: 1.7, afgrond: 1.4, kei: 1.5, staandesteen: 1.1, steenkring: 1.8, grafsteen: 1.05, botten: 1, spinnenweb: 1.5, nest: 1.5, hulst: 1.15, els: 1.5, eik: 2, sneeuwden: 1.5, sneeuwhoop: 1.2, bron: 1.5,
    ijsschots: 1.2, wak: 1.3, sneeuwrots: 1.25, waterval: 1.8, dam: 1, stapstenen: 1.1, veerpont: 2.2, boot: 1.8, woudreus: 2.8, touwbrug: 1, kantelen: 1, muurtoren: 2.6, pijler: 1.6, ijzerendeur: 1, seinvuur: 1.4, vlammen: 1.2 };
  /* plat op de grond: zonder slagschaduw */
  const NOSHADOW = "waterlelies deur kleed brugsteen brughout brugkapot steiger palissade stapelmuur hek haag poort opendeur trap wenteltrap grotopening afgrond steenkring spinnenweb botten vlot roeiboot bron grafsteen ijsschots wak waterval dam stapstenen veerpont boot touwbrug kantelen ijzerendeur vlammen".split(" ");
  /* "brughout" of gedraaid "brughout:90" */
  function prop(v) { const [name, a, more] = String(v).split(":"), rot = a === undefined ? 0 : Number(a); return !more && Object.prototype.hasOwnProperty.call(PROPS, name) && [0, 90, 180, 270].indexOf(rot) >= 0 ? { name, rot } : null; }
  /* standaardvoorwerp per terreinteken */
  const THING = { T: ["loofboom", "den"], R: ["rots", "rots", "rotsblokken"], b: ["struik", "struik", "varens", "doornstruik"], x: ["kratten", "ton", "kist"], C: ["kampvuur"], r: ["riet"], z: ["spinnenweb"] };
  /* portret voor een niet-speler zonder eigen portret, op naam; eerste treffer telt */
  const FOES = [[/^(het )?paard van\b/, "paard"], /* los paard: niet op de naam van de ruiter letten */
    [/nazg|ringwraith|ringgeest|\bschim\b|zwarte ruiter|black rider/, "schim"], [/balrog|vuurdemon/, "vuurdemon"], [/vliegbeest|fell beast|gevleugeld|\bdraak\b|wyvern/, "vliegbeest"], [/adelaar|eagle/, "adelaar"], [/warg.*(ruiter|rider|berijder)|(ruiter|rider).*warg/, "wargruiter"], [/\bwarg/, "warg"], [/\b(wolf|wolven)\b/, "wolf"], [/goblin|snaga/, "goblin"],
    [/half-?or[ck]/, "halfork"], [/\bor[ck].*(verkenner|spoorzoeker)/, "orkverkenner"], [/\bor[ck].*fakkel/, "orkfakkel"],
    [/beorning.*vrouw/, "beorningvrouw"], [/beorning/, "beorning"], [/woudvrouw|woodman.?vrouw/, "woudvrouw"], [/woudman|woodm[ae]n/, "woudman"],
    [/stads-?(boog)?schutter/, "stadsschutter"], [/stads-?(soldaat|wacht)/, "stadssoldaat"], [/schipper|veerman|veerlui/, "schipper"],
    [/elfenwacht|silvan-?wacht/, "elfwacht"], [/dwergvrouw|dwergin\b/, "dwergvrouw"], [/dwerg-?(krijger|strijder)/, "dwergkrijger"], [/dunlending.*(krijger|strijder)/, "heuvelkrijger"], [/sluipmoord|huurmoordenaar/, "moordenaar"], [/vluchteling/, "vluchteling"],
    [/\bor[ck].*(boog|schutter|archer)/, "orkboog"], [/\bor[ck].*(hoofd|aanvoerder|kapitein|captain|leider)/, "orkhoofd"], [/\buruk|\bor[ck].*(zwaar|grote?\b|gepantserd)|(zware|grote) or[ck]/, "orkzwaar"], [/\b(orcs?|ork(s|en)?)\b/, "ork"],
    [/\btroll?(en)?\b/, "trol"], [/\b(reuzen)?spin(nen)?\b|spider/, "spin"], [/grafgeest|wight|wraith/, "grafgeest"], [/skelet|skeleton/, "skelet"], [/rover|bandiet|bandit/, "rover"],
    [/oosterling|easterling|haradrim|southron/, "oosterling"], [/vleermui[sz]|\bbats\b/, "vleermuizen"], [/gestalte|onbekende/, "gestalte"],
    [/\b(bruine )?(beer|beren)\b/, "beer"], [/pony|\bezel|muildier|lastdier/, "pony"], [/paard|hengst|merrie/, "paard"], [/\b(hert|ree)\b/, "hert"], [/heuvelman|dunlending/, "heuvelman"], [/huurling/, "huurling"], [/wachter|schildwacht|\bwacht\b/, "wachter"], [/soldaat/, "soldaat"],
    [/hobbit(vrouw|meisje)/, "hobbitvrouw"], [/hobbit|halfling/, "hobbit"], [/elfenvrouw|\belfin\b/, "elfin"], [/\belf\b/, "elf"], [/\bdwerg|\bdwarf/, "dwerg"], [/dorpsvrouw|\bboerin\b|\bwaardin\b/, "vrouw"], [/herbergier|\bwaard\b/, "waard"], [/koopman|handelaar/, "koopman"], [/dorpeling|\bboer\b|boogmaker/, "dorpeling"], [/koerier|boodschapper|\bbode\b/, "bode"], [/reiziger|pelgrim/, "reiziger"], [/ruiter|rider/, "ruiter"], [/jager|boogschutter/, "jager"], [/\bsmid\b/, "smid"], [/\b(raaf|raven|kraai)\b|crebain/, "raaf"], [/zwijn/, "zwijn"], [/slang|\badder\b/, "slang"], [/hond/, "hond"], [/grijsaard|oude man/, "grijsaard"], [/\bkind\b|jongetje|meisje/, "kind"], [/\bvrouw\b/, "vrouw"]];
  const foeArt = name => { const f = FOES.find(x => x[0].test(String(name).toLowerCase())); return f ? art("v-" + f[1]) : ""; };

  /* ---------- vakjes ---------- */
  const col = x => (x >= 26 ? "A" : "") + String.fromCharCode(65 + x % 26);
  const sq = (x, y) => col(x) + (y + 1);
  function parse(s) {
    const m = /^\s*([A-Za-z]{1,2})\s*(\d{1,2})\s*$/.exec(String(s || "")); if (!m) return null;
    const c = m[1].toUpperCase(), x = c.length === 1 ? c.charCodeAt(0) - 65 : (c.charCodeAt(0) - 64) * 26 + c.charCodeAt(1) - 65;
    return [x, Number(m[2]) - 1];
  }

  /* ---------- model uit de Stand ---------- */
  const lower = s => String(s).toLowerCase();
  const find = (obj, name) => { const w = lower(name); const e = Object.entries(obj || {}).find(([k, v]) => lower(k) === w || lower((v && v.name) || "") === w); return e ? (e[1] || {}) : null; };
  function order(state) { const i = state && state.initiative; return (Array.isArray(i) ? i : (i && Array.isArray(i.order) ? i.order : [])).map(o => typeof o === "string" ? { name: o } : o).filter(o => o && o.name); }
  function hasGrid(b) { return !!(b && Array.isArray(b.grid) && b.grid.length && b.grid.every(r => typeof r === "string")); }
  function active(state) { return hasGrid(state && state.battle) && order(state).length > 0; }
  /* speeds: {naam: voet} van de karakterbladen */
  function model(state, speeds) {
    const b = state && state.battle; if (!hasGrid(b)) return null;
    const grid = b.grid.slice(0, MAXH).map(r => r.slice(0, MAXW)), W = Math.max.apply(null, grid.map(r => r.length)), H = grid.length;
    const ord = order(state), tokens = [];
    Object.entries(b.pos || {}).forEach(([name, at]) => {
      const p = parse(at); if (!p) return;
      const o = ord.find(x => lower(x.name) === lower(name)), pc = find(state.pcs, name), comp = find(state.companions, name);
      let side = pc ? "pc" : comp ? "ally" : !o ? "neutral" : (o.enemy === false || o.ally === true) ? "ally" : "foe";
      if (o && o.enemy === true) side = "foe";
      const hp = pc && pc.hp, cur = hp && typeof hp === "object" ? (hp.current != null ? hp.current : hp.cur) : typeof hp === "number" ? hp : null;
      const out = !!o && (/gevlucht|overgegeven|verslagen|dood|gedood|bewusteloos|uitgeschakeld/i.test(String(o.status || "")) || (o.health != null && Number(o.health) === 0)) || cur === 0;
      const size = Math.max(1, Math.min(4, Number((b.size || {})[name]) || 1));
      const speed = Number((b.speed || {})[name]) || Number((speeds || {})[name]) || 30;
      const fled = !!o && /gevlucht/i.test(String(o.status || ""));
      tokens.push({ name, x: p[0], y: p[1], size, side, out, fled, speed });
    });
    /* dichte deuren: het teken D, of een deur of poort op een geblokkeerd vak */
    const doors = new Set();
    grid.forEach((r, y) => r.split("").forEach((ch, x) => { if (ch === "D") doors.add(x + "," + y); }));
    Object.entries(b.decor || {}).forEach(([at, v]) => { const p = parse(at), d = prop(v); if (p && d && ["deur", "poort", "ijzerendeur"].indexOf(d.name) >= 0 && BLOCK[(grid[p[1]] || "")[p[0]]]) doors.add(p[0] + "," + p[1]); });
    return { grid, W, H, tokens, doors, height: heights(b.height, W, H), title: String(b.title || ""), from: b.from || {}, floor: FLOORS[b.floor] ? b.floor : "gras", decor: b.decor || {} };
  }
  /* niveaus per vak als getallen; null als er geen hoogteverschil is opgegeven (dan verandert er niets) */
  function heights(rows, W, H) {
    if (!Array.isArray(rows)) return null;
    const h = [...Array(H)].map((_, y) => [...Array(W)].map((_, x) => Number(/^\d$/.exec(String(rows[y] || "").charAt(x)) || 0)));
    return h.some(r => r.some(v => v > 0)) ? h : null;
  }
  const feetText = level => level ? "+" + level * 10 + " ft" : "0 ft";
  /* "+10 ft" voor een vak; leeg als de kaart geen hoogtes heeft */
  const heightText = (m, x, y) => m.height && m.height[y] && m.height[y][x] != null ? feetText(m.height[y][x]) : "";
  const terrain = (m, x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H) ? "" : (m.grid[y][x] || ".");
  const door = (m, x, y) => !!(m.doors && m.doors.has(x + "," + y));
  /* after = de zet komt na een actie: dan mag de route door een dichte deur (die maak je eerst open) */
  const wall = (m, x, y, after) => { const c = terrain(m, x, y); return !c || (!!BLOCK[c] && !(after && door(m, x, y))); };
  const cells = (t, x, y) => { const r = []; for (let i = 0; i < t.size; i++) for (let j = 0; j < t.size; j++) r.push([(x == null ? t.x : x) + i, (y == null ? t.y : y) + j]); return r; };
  const occ = (m, x, y, not) => m.tokens.find(t => t !== not && !t.out && cells(t).some(c => c[0] === x && c[1] === y));
  const foes = (a, b) => a.side !== "neutral" && b.side !== "neutral" && (a.side === "foe") !== (b.side === "foe");
  /* afstand in vakjes (diagonaal telt als 1, zoals op een 5e-raster) */
  function dist(a, b, ax, ay) { let d = 999; cells(a, ax, ay).forEach(p => cells(b).forEach(q => { d = Math.min(d, Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]))); })); return d; }
  /* goedkoopste routes: 5 ft per vak, moeilijk terrein 10; muren blokkeren, vijanden mag je niet passeren, bondgenoten wel.
     Na een actie (after) mag de route ook door een dichte deur of langs waar een vijand stond: die ga je eerst opzij zetten. */
  function routes(m, t, max, after) {
    const best = {}, q = [{ x: t.x, y: t.y, c: 0, k: 0, prev: null }]; best[t.x + "," + t.y] = q[0];
    while (q.length) {
      q.sort((a, b) => a.c - b.c || a.k - b.k); const n = q.shift(); if (n !== best[n.x + "," + n.y]) continue;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const x = n.x + dx, y = n.y + dy, cs = cells(t, x, y);
        if (cs.some(([a, b]) => { if (wall(m, a, b, after)) return true; const o = occ(m, a, b, t); return !after && !!o && foes(o, t); })) continue;
        if (dx && dy && (wall(m, n.x + dx, n.y, after) || wall(m, n.x, n.y + dy, after))) continue; /* niet schuin langs een hoek */
        const c = n.c + (cs.some(([a, b]) => HARD[terrain(m, a, b)]) ? 10 : 5); if (c > max) continue;
        const k = x + "," + y, kk = n.k + (dx && dy ? 1 : 0);
        if (!best[k] || c < best[k].c || (c === best[k].c && kk < best[k].k)) { best[k] = { x, y, c, k: kk, prev: n }; q.push(best[k]); }
      }
    }
    return best;
  }
  const canStop = (m, t, x, y, after) => !cells(t, x, y).some(([a, b]) => wall(m, a, b, after) || occ(m, a, b, t));
  const pathOf = n => { const p = []; for (; n; n = n.prev) p.unshift([n.x, n.y]); return p; };
  /* vijanden uit wier bereik (5 ft) deze route wegloopt */
  function opportunity(m, t, path) {
    const r = [];
    for (let i = 1; i < path.length; i++) m.tokens.filter(o => !o.out && foes(o, t)).forEach(o => { if (dist(t, o, path[i - 1][0], path[i - 1][1]) <= 1 && dist(t, o, path[i][0], path[i][1]) > 1 && r.indexOf(o.name) < 0) r.push(o.name); });
    return r;
  }
  /* wat staat er op de zichtlijn tussen twee tokens? Het zwaarste telt. Lage dingen vlak voor de aanvaller (daar kijkt hij overheen) tellen niet. */
  function coverInfo(m, a, b) {
    const ax = a.x + a.size / 2, ay = a.y + a.size / 2, bx = b.x + b.size / 2, by = b.y + b.size / 2;
    const inside = (t, x, y) => x >= t.x && x < t.x + t.size && y >= t.y && y < t.y + t.size;
    const next = (t, x, y) => x >= t.x - 1 && x <= t.x + t.size && y >= t.y - 1 && y <= t.y + t.size;
    let best = null;
    for (let i = 1; i < 60; i++) {
      const x = Math.floor(ax + (bx - ax) * i / 60), y = Math.floor(ay + (by - ay) * i / 60), c = terrain(m, x, y), level = door(m, x, y) ? 3 : SIGHT[c];
      if (!level || inside(a, x, y) || inside(b, x, y) || (level === 1 && next(a, x, y) && !next(b, x, y))) continue;
      if (!best || level > best.level) best = { level, what: door(m, x, y) ? BLOCK.D : BLOCK[c] || HARD[c], label: COVER[level] };
    }
    return best;
  }
  const cover = (m, a, b) => { const k = coverInfo(m, a, b); return k ? k.what : null; };

  /* ---------- afstand meten en spreukgebieden ---------- */
  /* [naam, vorm, voet] */
  const AREAS = [["Cirkel, straal 5 ft", "circle", 5], ["Cirkel, straal 10 ft", "circle", 10], ["Cirkel, straal 15 ft", "circle", 15], ["Cirkel, straal 20 ft (bv. Fog Cloud)", "circle", 20],
    ["Kegel 15 ft", "cone", 15], ["Kegel 30 ft", "cone", 30], ["Lijn 30 ft", "line", 30], ["Lijn 60 ft", "line", 60], ["Kubus 10 ft", "cube", 10], ["Kubus 15 ft", "cube", 15], ["Kubus 20 ft (bv. Entangle)", "cube", 20]];
  const feet = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) * 5;
  const fromToken = shape => shape === "cone" || shape === "line";
  /* vakjes in een gebied. area = {shape, ft, at:[x,y]}; kegel en lijn beginnen bij "from" (een token) en wijzen naar "at". Muren houden niets tegen. */
  function areaCells(m, area, from) {
    const r = area.ft / 5, at = area.at, out = [];
    if (area.shape === "cube") { const n = Math.max(1, Math.round(r)), sx = at[0] - Math.floor((n - 1) / 2), sy = at[1] - Math.floor((n - 1) / 2); for (let y = sy; y < sy + n; y++) for (let x = sx; x < sx + n; x++) if (x >= 0 && y >= 0 && x < m.W && y < m.H) out.push([x, y]); return out; }
    let ox, oy, ux = 0, uy = 0, reach = r;
    if (fromToken(area.shape)) {
      if (!from) return out; ox = from.x + from.size / 2; oy = from.y + from.size / 2; const dx = at[0] + .5 - ox, dy = at[1] + .5 - oy, len = Math.hypot(dx, dy); if (len < .3) return out; ux = dx / len; uy = dy / len; reach = r + (from.size - 1) / 2;
    }
    const own = from && fromToken(area.shape) ? cells(from).map(c => c.join(",")) : [];
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      if (area.shape === "circle") { if (Math.hypot(x - at[0], y - at[1]) <= r + .01) out.push([x, y]); continue; }
      if (own.indexOf(x + "," + y) >= 0) continue;
      const vx = x + .5 - ox, vy = y + .5 - oy, along = vx * ux + vy * uy, side = Math.abs(vx * uy - vy * ux);
      /* de lengte telt in vakjes zoals op het raster: schuin is even ver als recht */
      if (along <= 0 || Math.max(Math.abs(vx), Math.abs(vy)) > reach + .01) continue;
      if (area.shape === "cone" ? side <= along * .5 + .3 : side <= .51) out.push([x, y]);
    }
    return out;
  }
  const areaTokens = (m, list) => { const set = new Set(list.map(c => c.join(","))); return m.tokens.filter(t => !t.out && cells(t).some(c => set.has(c.join(",")))).map(t => t.name); };
  function areaTag(m, area, from) {
    const a = AREAS.find(x => x[1] === area.shape && x[2] === area.ft), hit = areaTokens(m, areaCells(m, area, from));
    return (a ? a[0].replace(/ \(.*\)$/, "") : area.shape + " " + area.ft + " ft") + (fromToken(area.shape) && from ? " vanaf " + sq(from.x, from.y) + " richting " : " op ") + sq(area.at[0], area.at[1]) + ": raakt " + (hit.length ? hit.join(", ") : "niemand");
  }

  /* ---------- zetten van spelers ---------- */
  function moveTag(mv) { return mv.name + " " + mv.from + ">" + mv.to + ", " + mv.ft + " ft" + (mv.dash ? ", Dash" : "") + (mv.disengage ? ", Disengage" : "") + (mv.after ? ", na de actie" : "") + (mv.oa && mv.oa.length ? ", lokt Opportunity Attack uit van " + mv.oa.join(" en ") : ""); }
  function parseMoves(text) {
    const r = [], re = /\[kaart:\s*([^\]]*?)\s+([A-Za-z]{1,2}\d{1,2})>([A-Za-z]{1,2}\d{1,2}),\s*(\d+)\s*ft([^\]]*)\]/gi; let x;
    while ((x = re.exec(String(text || "")))) r.push({ name: x[1].trim(), from: x[2].toUpperCase(), to: x[3].toUpperCase(), ft: Number(x[4]), dash: /\bDash\b/.test(x[5]), disengage: /Disengage/.test(x[5]), after: /na de actie/.test(x[5]), oa: (/uit van ([^,\]]+)/.exec(x[5]) || [, ""])[1].split(" en ").filter(Boolean) });
    return r;
  }

  /* ---------- controle ---------- */
  function check(state, prev) {
    const errors = [], warnings = [], b = state && state.battle; if (!b) return { errors, warnings, bad: [] };
    const bad = [];
    if (!hasGrid(b)) { errors.push("battle.grid ontbreekt of is geen lijst tekstregels"); return { errors, warnings, bad }; }
    const w = b.grid[0].length;
    if (b.grid.length > MAXH || w > MAXW) errors.push("de kaart is te groot (hoogstens " + MAXW + " breed en " + MAXH + " hoog)");
    if (b.grid.some(r => r.length !== w)) errors.push("niet alle regels van battle.grid zijn even lang");
    const onbekend = [...new Set(b.grid.join("").split(""))].filter(c => !BLOCK[c] && !HARD[c] && !OPEN[c]);
    if (onbekend.length) errors.push("onbekende terreintekens: " + onbekend.join(" "));
    if (b.height != null) {
      const h = b.height;
      if (!Array.isArray(h) || !h.every(r => typeof r === "string")) errors.push("battle.height is geen lijst tekstregels");
      else {
        if (h.length !== b.grid.length || h.some((r, y) => r.length !== (b.grid[y] || "").length)) errors.push("battle.height is niet even groot als battle.grid (" + b.grid.length + " regels van " + w + " tekens)");
        if (h.some(r => /\D/.test(r))) errors.push("battle.height bevat iets anders dan de cijfers 0 t/m 9");
      }
    }
    if (b.floor && !FLOORS[b.floor]) errors.push("onbekende battle.floor \"" + b.floor + "\" (kies uit: " + Object.keys(FLOORS).join(", ") + ")");
    Object.entries(b.decor || {}).forEach(([at, n]) => {
      const p = parse(at);
      if (!p || p[0] >= w || p[1] < 0 || p[1] >= b.grid.length) errors.push("battle.decor: vakje \"" + at + "\" ligt niet op de kaart");
      if (!prop(n)) errors.push("battle.decor: onbekend voorwerp \"" + n + "\" (kies uit: " + Object.keys(PROPS).join(", ") + "; draaien met :90, :180 of :270)");
    });
    Object.entries(b.pos || {}).forEach(([n, at]) => { if (!parse(at)) { errors.push(n + ": ongeldig vakje \"" + at + "\""); bad.push(n); } });
    const m = model(state); const names = order(state).map(o => o.name);
    m.tokens.forEach((t, i) => {
      const c = cells(t);
      if (c.some(([x, y]) => wall(m, x, y))) { errors.push(t.name + " staat op " + sq(t.x, t.y) + " buiten de kaart of op " + (BLOCK[terrain(m, t.x, t.y)] || "een blokkade")); bad.push(t.name); }
      if (!t.out) m.tokens.slice(i + 1).forEach(o => { if (!o.out && cells(o).some(([x, y]) => c.some(p => p[0] === x && p[1] === y))) { errors.push(t.name + " en " + o.name + " staan op hetzelfde vakje"); bad.push(o.name); } });
    });
    names.filter(n => !Object.keys(b.pos || {}).some(k => lower(k) === lower(n))).forEach(n => warnings.push(n + " staat in initiative maar niet op de kaart (battle.pos)"));
    m.tokens.filter(t => t.side === "neutral").forEach(t => warnings.push(t.name + " staat op de kaart maar niet in initiative"));
    const pm = prev && hasGrid(prev.battle) ? model(prev) : null;
    if (pm) m.tokens.forEach(t => {
      const o = pm.tokens.find(x => x.name === t.name); if (!o || (o.x === t.x && o.y === t.y)) return;
      const r = routes(pm, o, o.speed * 2)[t.x + "," + t.y];
      if (!r) warnings.push(t.name + " verplaatst van " + sq(o.x, o.y) + " naar " + sq(t.x, t.y) + ": verder dan met Dash kan, of geen vrije route");
      else if (r.c > o.speed) warnings.push(t.name + " loopt " + r.c + " ft bij snelheid " + o.speed + ": dat vraagt Dash");
    });
    return { errors: [...new Set(errors)], warnings, bad: [...new Set(bad)] };
  }
  /* dezelfde kaart met een paar vakken anders (een deur gaat open) is geen nieuwe kaart */
  function sameMap(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    let n = 0;
    for (let y = 0; y < a.length; y++) { if (a[y].length !== b[y].length) return false; for (let x = 0; x < a[y].length; x++) if (a[y][x] !== b[y][x]) n++; }
    return n <= 8;
  }
  /* wie verslagen is, blijft op de kaart liggen (ook als de beurt hem uit pos haalt); wie gevlucht of overgegeven is, mag eraf */
  function keepFallen(prev, state) {
    const old = prev && hasGrid(prev.battle) ? prev.battle : null, b = state.battle;
    if (!old || !hasGrid(b) || !sameMap(old.grid, b.grid)) return;
    Object.entries(old.pos || {}).forEach(([n, at]) => {
      if (Object.keys(b.pos || {}).some(k => lower(k) === lower(n))) return;
      const o = order(state).find(x => lower(x.name) === lower(n)); if (!o) return;
      const st = String(o.status || "");
      if (!/gevlucht|overgegeven/i.test(st) && (/verslagen|dood|gedood|bewusteloos|uitgeschakeld/i.test(st) || (o.health != null && Number(o.health) === 0))) (b.pos || (b.pos = {}))[n] = at;
    });
  }
  /* nieuwe Stand na een beurt: eerst de zetten van de spelers, dan de wijzigingen van de DM (die gaan voor), daarna het spoor ("from") */
  function advance(prev, actions, patch, merge) {
    const base = JSON.parse(JSON.stringify(prev || {}));
    const later = [], keyOf = (pos, name) => Object.keys(pos || {}).find(n => lower(n) === lower(name));
    if (hasGrid(base.battle)) (actions || []).forEach(a => parseMoves(a && a.text).forEach(mv => { if (mv.after) return later.push(mv); const k = keyOf(base.battle.pos, mv.name); if (k) base.battle.pos[k] = mv.to; }));
    const state = merge(base, patch || {});
    /* een zet na een actie gaat pas door als de weg na de wijzigingen van de DM vrij is (deur open, vijand weg); zet de DM zelf een plek, dan geldt die */
    const blocked = [];
    if (hasGrid(state.battle)) later.forEach(mv => {
      const pos = state.battle.pos || {}, k = keyOf(pos, mv.name), placed = patch && patch.battle && patch.battle.pos && keyOf(patch.battle.pos, mv.name);
      if (!k || placed) return;
      const m = model(state), t = m.tokens.find(x => x.name === k), to = parse(mv.to);
      if (t && to && routes(m, t, t.speed * 2)[to[0] + "," + to[1]] && canStop(m, t, to[0], to[1])) pos[k] = mv.to;
      else blocked.push(k + ": de zet " + mv.from + ">" + mv.to + " na de actie is niet uitgevoerd (de weg is niet vrij). Is de actie gelukt, open dan de deur in battle.grid of zet battle.pos zelf.");
    });
    if (state.battle && !order(state).length) delete state.battle; /* gevecht voorbij: kaart weg */
    if (!state.battle) return { state, errors: [], warnings: [], bad: [] };
    keepFallen(prev, state);
    const res = check(state, prev);
    res.warnings.push.apply(res.warnings, blocked);
    if (hasGrid(state.battle)) {
      const from = {}, old = prev && prev.battle && sameMap(prev.battle.grid, state.battle.grid) ? prev.battle.pos || {} : {};
      Object.entries(state.battle.pos || {}).forEach(([n, at]) => { if (old[n] && String(old[n]).toUpperCase() !== String(at).toUpperCase()) from[n] = old[n]; });
      state.battle.from = from;
    }
    return Object.assign({ state }, res);
  }

  /* ---------- tekstweergave voor de DM ---------- */
  function ascii(state, speeds) {
    const m = model(state, speeds); if (!m) return "";
    const mark = "123456789abcdefghijklmnopqrstuvwyz", g = m.grid.map(r => r.padEnd(m.W, ".").split(""));
    m.tokens.forEach((t, i) => cells(t).forEach(([x, y]) => { if (g[y] && x < m.W) g[y][x] = mark[i] || "?"; }));
    const head = [...Array(m.W)].map((_, x) => col(x).slice(-1)).join("");
    const out = [(m.title ? m.title + " " : "") + "(" + m.W + "x" + m.H + ", 1 vak = 5 ft)", "    " + head].concat(g.map((r, y) => String(y + 1).padStart(3) + " " + r.join("")));
    out.push("Lopen: . p s e a m = vrij; w b L i n r z K = moeilijk; T R # H D ^ = + x C W v = geblokkeerd.");
    out.push("Zicht: # H D ^ = + = geen zichtlijn; T R K = driekwart dekking; x L b r = halve dekking; verder vrij.");
    if (m.height) out.push.apply(out, ["Hoogte (niveau per vak, 1 niveau = 10 ft; alleen beeld, telt niet voor lopen, afstand, zicht of dekking):", "    " + head].concat(m.height.map((r, y) => String(y + 1).padStart(3) + " " + r.join(""))));
    m.tokens.forEach((t, i) => {
      const near = m.tokens.filter(o => !o.out && foes(o, t)).map(o => o.name + " " + dist(t, o) * 5 + " ft" + (dist(t, o) > 1 && coverInfo(m, t, o) ? " (" + coverInfo(m, t, o).label + ")" : ""));
      out.push((mark[i] || "?") + " = " + t.name + " [" + t.side + (t.out ? ", uitgeschakeld" : "") + (t.size > 1 ? ", " + t.size + "x" + t.size : "") + "] " + sq(t.x, t.y) + (m.height ? ", hoogte " + heightText(m, t.x, t.y) : "") + ", snelheid " + t.speed + (!t.out && near.length ? " | tot: " + near.join(", ") : ""));
    });
    return out.join("\n");
  }

  /* ---------- tekenen (browser) ---------- */
  const S = 50;
  function el(tag, a, parent) { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in a) e.setAttribute(k, a[k]); if (parent) parent.appendChild(e); return e; }
  const rocky = m => m.floor === "grot" || m.floor === "berghal";
  /* grondtegel: eigen tegel per teken; onder een voorwerp de meest voorkomende vrije grond ernaast */
  function ground(m, x, y) {
    const own = { ".": FLOORS[m.floor], p: FLOORS[m.floor], s: "plavuis", e: "aarde", a: "zand", m: "weergang", K: "weergang", i: "ijs", n: "diepsneeuw", r: "moeras", v: "kloof", w: "water", W: "diepwater", "#": rocky(m) ? "rotswand" : "muur" };
    const ch = terrain(m, x, y) || ".";
    if (own[ch]) return own[ch];
    if (ROOFS[ch]) return ROOFS[ch];
    if (ch === "H") return "heg";
    const n = {}; let best = FLOORS[m.floor], max = 1;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const c = terrain(m, x + dx, y + dy); if (OPEN[c] && c !== "p") { n[c] = (n[c] || 0) + 1; if (n[c] > max) { max = n[c]; best = own[c]; } } });
    return best;
  }
  /* voorwerpen met hun vakje; decor vervangt het standaardvoorwerp van dat vak */
  function things(m) {
    const at = {}, line = (x, y, set) => set.indexOf(terrain(m, x, y) || "?") >= 0;
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const c = terrain(m, x, y), l = THING[c]; if (l) at[x + "," + y] = { x, y, name: l[((((x + 1) * 73856093) ^ ((y + 1) * 19349663)) >>> 4) % l.length] };
      /* een lage muur, een deur en kantelen lopen mee met de muur waar ze in staan */
      if (c === "L" || c === "D" || c === "K") { const set = "#LDK^=+H", up = line(x, y - 1, set) || line(x, y + 1, set), side = line(x - 1, y, set) || line(x + 1, y, set); at[x + "," + y] = { x, y, name: c === "L" ? "stapelmuur" : c === "K" ? "kantelen" : "poort", rot: up && !side ? 90 : 0 }; } }
    Object.entries(m.decor || {}).forEach(([k, v]) => { const p = parse(k), d = prop(v); if (p && d && p[0] < m.W && p[1] >= 0 && p[1] < m.H) at[p[0] + "," + p[1]] = { x: p[0], y: p[1], name: d.name, rot: d.rot }; });
    /* platte stukken eerst, zodat bomen en rotsen er overheen vallen */
    const flat = o => NOSHADOW.indexOf(o.name) >= 0 ? 0 : 1;
    return Object.values(at).sort((a, b) => flat(a) - flat(b) || a.y - b.y || a.x - b.x);
  }
  /* tegel van het pad: kale aarde, of keien als de ondergrond zelf al aarde of zand is */
  const pathTile = m => ["aarde", "zand", "puin"].includes(m.floor) ? "keien" : "aarde";
  const TILE = { muur: 100, planken: 100 }; /* hoe groot een grondtegel herhaalt (1 vak = 50) */
  const FLAT = { gras: "#8f9440", bos: "#555a2c", aarde: "#9a7248", karrenpad: "#71543a", keien: "#a2937b", plavuis: "#a89a80", grot: "#6f6558", planken: "#7a5230", water: "#587b6c", diepwater: "#143c3e", heg: "#2f4a20", "dak-stro": "#b08d46", "dak-leisteen": "#63707c", "dak-hout": "#8a5c32", ijs: "#a9c6d6", diepsneeuw: "#e8edf5", kloof: "#17140f", weergang: "#9a9282", bergvloer: "#5f564b", as: "#7d766c", donkerwoud: "#2b3322", sneeuwkeien: "#c4c6c8", ruinevloer: "#85795f", sneeuw: "#dfe4ee", zand: "#cfa968", moeras: "#5b5a30", puingrond: "#8d7a64", muur: "#a89878", rotswand: "#6c675f" };
  /* het pad als doorlopende strook met zachte randen: een masker van rondjes en verbindingen, licht vervaagd */
  function drawPath(g, m, defs, pattern) {
    const is = (x, y) => terrain(m, x, y) === "p", cellsP = [];
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (is(x, y)) cellsP.push([x, y]);
    if (!cellsP.length) return;
    const full = { x: -22, y: -22, width: m.W * S + 44, height: m.H * S + 44 };
    const blur = el("filter", Object.assign({ id: "bmzacht", filterUnits: "userSpaceOnUse" }, full), defs); el("feGaussianBlur", { stdDeviation: 4 }, blur);
    const mask = el("mask", Object.assign({ id: "bmpad", maskUnits: "userSpaceOnUse" }, full), defs), mg = el("g", { filter: "url(#bmzacht)", stroke: "#fff", "stroke-width": 44, "stroke-linecap": "round", fill: "#fff" }, mask);
    const c = n => n * S + S / 2;
    cellsP.forEach(([x, y]) => {
      el("circle", { cx: c(x), cy: c(y), r: 2 }, mg);
      /* naar rechts, omlaag en schuin; schuin alleen als er geen rechte verbinding is */
      [[1, 0], [0, 1], [1, 1], [-1, 1]].forEach(([dx, dy]) => { if (is(x + dx, y + dy) && !(dx && dy && (is(x + dx, y) || is(x, y + dy)))) el("line", { x1: c(x), y1: c(y), x2: c(x + dx), y2: c(y + dy) }, mg); });
      /* loopt het pad de kaart uit, trek het dan door tot de rand */
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { if (!terrain(m, x + dx, y + dy) && is(x - dx, y - dy)) el("line", { x1: c(x), y1: c(y), x2: c(x + dx), y2: c(y + dy) }, mg); });
      /* een vlak van 2 x 2 padvakken helemaal vullen */
      if (is(x + 1, y) && is(x, y + 1) && is(x + 1, y + 1)) el("rect", { x: c(x), y: c(y), width: S, height: S, stroke: "none" }, mg);
    });
    const layer = el("g", { mask: "url(#bmpad)" }, g), area = { x: 0, y: 0, width: m.W * S, height: m.H * S };
    el("rect", Object.assign({ fill: pattern(pathTile(m)) }, area), layer);
    el("rect", Object.assign({ fill: "#ffe6b0", "fill-opacity": .12 }, area), layer);
  }
  function drawTerrain(svg, m, defs) {
    const g = el("g", {}, svg), used = {}, ink = "#241a0e";
    el("rect", { x: -22, y: -22, width: m.W * S + 30, height: m.H * S + 30, fill: "#2a2118" }, g);
    const pattern = t => { if (used[t]) return "url(#bmg-" + t + ")"; used[t] = true; const d = TILE[t] || 150, p = el("pattern", { id: "bmg-" + t, patternUnits: "userSpaceOnUse", width: d, height: d }, defs); el("image", { href: art("g-" + t), width: d + .5, height: d + .5, preserveAspectRatio: "none" }, p); return "url(#bmg-" + t + ")"; };
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const t = ground(m, x, y), a = { x: x * S, y: y * S, width: S + .5, height: S + .5 };
      pattern(t);
      el("rect", Object.assign({ fill: FLAT[t] }, a), g); /* kleur eronder zolang de afbeelding laadt */
      el("rect", Object.assign({ fill: "url(#bmg-" + t + ")" }, a), g);
    }
    drawPath(g, m, defs, pattern);
    /* muren donkerder dan de vloer, met een slagschaduw eronder; gebouwmuren ook een lichte bovenkant, grotmuren blijven rots */
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      if (terrain(m, x, y) !== "#") continue; const X = x * S, Y = y * S, below = terrain(m, x, y + 1);
      const rock = rocky(m);
      el("rect", { x: X, y: Y, width: S + .5, height: S + .5, fill: "#14100b", "fill-opacity": rock ? .58 : .48 }, g);
      if (!rock) el("rect", { x: X + 6, y: Y + 5, width: S - 12, height: S - 15, rx: 4, fill: "#fff3d6", "fill-opacity": .16, stroke: "#fff3d6", "stroke-opacity": .35, "stroke-width": 1.5 }, g);
      if (below && below !== "#") el("rect", { x: X, y: Y + S, width: S + .5, height: 11, fill: "#000", "fill-opacity": .35 }, g);
    }
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const up = terrain(m, x, y - 1); if (terrain(m, x, y) === "v" && up && up !== "v") el("rect", { x: x * S, y: y * S, width: S + .5, height: 14, fill: "#000", "fill-opacity": .6 }, g);
    }
    /* rand om muren en diep water, zodat blokkades goed te zien zijn */
    let edge = "";
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const c = terrain(m, x, y); if (c !== "#" && c !== "W" && c !== "v" && c !== "H" && !ROOFS[c]) continue;
      const X = x * S, Y = y * S, open = (a, b) => { const o = terrain(m, a, b); return o && o !== c; };
      if (open(x, y - 1)) edge += "M" + X + " " + Y + "h" + S; if (open(x, y + 1)) edge += "M" + X + " " + (Y + S) + "h" + S;
      if (open(x - 1, y)) edge += "M" + X + " " + Y + "v" + S; if (open(x + 1, y)) edge += "M" + (X + S) + " " + Y + "v" + S;
    }
    /* gebouwen: een nok over de lange kant, de ene helft in de schaduw, en een slagschaduw onder dak en heg */
    const seenRoof = {};
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const c = terrain(m, x, y), below = terrain(m, x, y + 1);
      if ((ROOFS[c] || c === "H") && below && below !== c) el("rect", { x: x * S, y: (y + 1) * S, width: S + .5, height: 11, fill: "#000", "fill-opacity": .35 }, g);
      if (!ROOFS[c] || seenRoof[x + "," + y]) continue;
      const q = [[x, y]], box = [x, y, x, y]; seenRoof[x + "," + y] = true;
      for (let i = 0; i < q.length; i++) { const [a, b] = q[i];
        box[0] = Math.min(box[0], a); box[1] = Math.min(box[1], b); box[2] = Math.max(box[2], a); box[3] = Math.max(box[3], b);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const k = (a + dx) + "," + (b + dy); if (!seenRoof[k] && terrain(m, a + dx, b + dy) === c) { seenRoof[k] = true; q.push([a + dx, b + dy]); } }); }
      const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1;
      if (q.length !== w * h || q.length < 2) continue; /* alleen een rechthoekig dak krijgt een nok */
      const X = box[0] * S, Y = box[1] * S, W = w * S, Hh = h * S, wide = w >= h;
      el("rect", { x: wide ? X : X + W / 2, y: wide ? Y + Hh / 2 : Y, width: wide ? W : W / 2, height: wide ? Hh / 2 : Hh, fill: "#000", "fill-opacity": .24 }, g);
      el("line", { x1: wide ? X + 4 : X + W / 2, y1: wide ? Y + Hh / 2 : Y + 4, x2: wide ? X + W - 4 : X + W / 2, y2: wide ? Y + Hh / 2 : Y + Hh - 4, stroke: "#2a1a0c", "stroke-width": 7, "stroke-linecap": "round" }, g);
      el("line", { x1: wide ? X + 6 : X + W / 2 - 1, y1: wide ? Y + Hh / 2 - 2 : Y + 6, x2: wide ? X + W - 6 : X + W / 2 - 1, y2: wide ? Y + Hh / 2 - 2 : Y + Hh - 6, stroke: "#fff0c8", "stroke-opacity": .45, "stroke-width": 2, "stroke-linecap": "round" }, g);
    }
    if (edge) el("path", { d: edge, stroke: ink, "stroke-width": 5, "stroke-linecap": "round", fill: "none" }, g);
    /* voorwerpen bovenop, zodat ze over de vakrand mogen steken */
    things(m).forEach(o => {
      const d = S * PROPS[o.name], cx = o.x * S + S / 2, cy = o.y * S + S / 2;
      if (NOSHADOW.indexOf(o.name) < 0) el("ellipse", { cx: cx + 5, cy: cy + 8, rx: d * .38, ry: d * .3, fill: "#000", opacity: .22 }, g);
      const img = el("image", { href: art("o-" + o.name), x: cx - d / 2, y: cy - d / 2, width: d, height: d }, g);
      if (o.rot) img.setAttribute("transform", "rotate(" + o.rot + " " + cx + " " + cy + ")");
    });
    const lines = el("g", { stroke: "#3c2f1c", "stroke-width": 1, opacity: .28 }, svg);
    for (let x = 0; x <= m.W; x++) el("line", { x1: x * S, y1: 0, x2: x * S, y2: m.H * S }, lines);
    for (let y = 0; y <= m.H; y++) el("line", { x1: 0, y1: y * S, x2: m.W * S, y2: y * S }, lines);
    for (let x = 0; x < m.W; x++) el("text", { x: x * S + S / 2, y: -7, "text-anchor": "middle", "font-size": 13, fill: "#c8a24a" }, svg).textContent = col(x);
    for (let y = 0; y < m.H; y++) el("text", { x: -12, y: y * S + S / 2 + 5, "text-anchor": "middle", "font-size": 13, fill: "#c8a24a" }, svg).textContent = y + 1;
  }
  /* ---------- hoogte (alleen beeld) ---------- */
  /* vaste pseudo-willekeur: dezelfde kaart geeft altijd dezelfde vorm */
  const rnd = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  /* vloeiende ruis van -1 tot 1 */
  function noise(x, y, seed) {
    const i = Math.floor(x), j = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), mix = (a, b, t) => a + (b - a) * t;
    return mix(mix(rnd(i, j, seed), rnd(i + 1, j, seed), u), mix(rnd(i, j + 1, seed), rnd(i + 1, j + 1, seed), u), v) * 2 - 1;
  }
  /* de omtrekken van alles op niveau L of hoger, als gesloten lussen van punten (in beeldmaat); het hogere vlak ligt rechts van de looprichting.
     Buiten de kaart loopt elk niveau PAD vakken door, zodat de omtrek pas buiten beeld sluit.
     Elk punt schuift hoogstens 0,3 vak, zodat het midden van elk vak aan zijn eigen kant blijft. */
  const PAD = 2;
  function loops(m, L) {
    const lv = (x, y) => m.height[Math.max(0, Math.min(m.H - 1, y))][Math.max(0, Math.min(m.W - 1, x))];
    const on = (x, y) => x >= -PAD && y >= -PAD && x < m.W + PAD && y < m.H + PAD;
    const from = new Map(), edges = [];
    for (let y = -PAD; y < m.H + PAD; y++) for (let x = -PAD; x < m.W + PAD; x++) {
      if (lv(x, y) < L) continue;
      [[0, -1, x, y, 1, 0], [1, 0, x + 1, y, 0, 1], [0, 1, x + 1, y + 1, -1, 0], [-1, 0, x, y + 1, 0, -1]].forEach(([nx, ny, ex, ey, dx, dy]) => {
        const out = !on(x + nx, y + ny); if (!out && lv(x + nx, y + ny) >= L) return;
        const e = { x: ex, y: ey, dx, dy, lo: out ? L - 1 : lv(x + nx, y + ny), hi: out ? L : lv(x, y) }, k = ex + "," + ey;
        edges.push(e); if (!from.has(k)) from.set(k, []); from.get(k).push(e);
      });
    }
    const point = e => {
      const px = e.x + e.dx / 2, py = e.y + e.dy / 2, n = e.hi - e.lo, wave = seed => noise(px / 1.9 + seed * 7.31, py / 1.9 + seed * 3.17, seed);
      /* een enkele trede golft vrij; meer treden op dezelfde rand liggen achter elkaar en golven ongeveer samen */
      const off = n === 1 ? .22 * wave(L) + .08 * (rnd(px * 2, py * 2, L) * 2 - 1) : .2 - .4 * (L - e.lo - 1) / (n - 1) + .07 * wave(0) + .03 * wave(L);
      return [(px + e.dy * off) * S, (py - e.dx * off) * S];
    };
    const res = [], used = new Set();
    edges.forEach(start => {
      if (used.has(start)) return;
      const pts = []; let e = start;
      do {
        used.add(e); pts.push(point(e));
        const next = from.get((e.x + e.dx) + "," + (e.y + e.dy)) || [], d = e;
        /* raken twee vlakken elkaar op een hoekpunt, dan houdt elk zijn eigen lus: eerst rechtsaf */
        e = [[-d.dy, d.dx], [d.dx, d.dy], [d.dy, -d.dx]].map(([dx, dy]) => next.find(n => n.dx === dx && n.dy === dy && (n === start || !used.has(n)))).find(Boolean);
      } while (e && e !== start);
      res.push(pts);
    });
    return res;
  }
  /* de Catmull-Rom-kromme door een gesloten lus als beziers: [begin, stuurpunt, stuurpunt, eind] */
  const beziers = p => p.map((b, i) => {
    const n = p.length, a = p[(i + n - 1) % n], c = p[(i + 1) % n], d = p[(i + 2) % n];
    return [b, [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6], c];
  });
  /* punten op de kromme, om de ongeveer "step" lang: [x, y, richting x, richting y] */
  function walk(loop, step) {
    const res = []; let left = step / 2, last = loop[0];
    beziers(loop).forEach(([a, b, c, d]) => {
      for (let i = 1; i <= 16; i++) {
        const t = i / 16, u = 1 - t, q = [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
        const dx = q[0] - last[0], dy = q[1] - last[1], len = Math.hypot(dx, dy);
        let at = left; for (; at <= len; at += step) res.push([last[0] + dx * at / len, last[1] + dy * at / len, dx / len, dy / len]);
        left = at - len; last = q;
      }
    });
    return res;
  }
  const num = v => Math.round(v * 10) / 10;
  const curve = loop => "M" + loop[0].map(num).join(" ") + beziers(loop).map(b => "C" + b.slice(1).map(p => p.map(num).join(" ")).join(" ")).join("") + "Z";
  /* [{level, loops}] voor elk niveau boven het laagste vak van de kaart */
  function contours(m) {
    if (!m.height) return [];
    const all = [].concat.apply([], m.height), res = [];
    for (let L = Math.min.apply(null, all) + 1; L <= Math.max.apply(null, all); L++) res.push({ level: L, loops: loops(m, L) });
    return res;
  }
  /* elk aaneengesloten vlak van gelijke hoogte met het vak voor zijn label: liefst vrij van tokens, ver van een rand, open grond, in het midden */
  function heightAreas(m) {
    if (!m.height) return [];
    const seen = new Set(), res = [], h = m.height;
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      if (seen.has(x + "," + y)) continue;
      const level = h[y][x], q = [[x, y]]; seen.add(x + "," + y);
      for (let i = 0; i < q.length; i++) [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([dx, dy]) => {
        const [px, py] = q[i], a = px + dx, b = py + dy; if (a < 0 || b < 0 || a >= m.W || b >= m.H || h[b][a] !== level || seen.has(a + "," + b)) return;
        /* schuin hoort bij hetzelfde vlak, tenzij de omtrek ertussendoor loopt (beide hoekvakken lager) */
        if (dx && dy && h[py][a] < level && h[b][px] < level) return;
        seen.add(a + "," + b); q.push([a, b]);
      });
      const cx = q.reduce((s, c) => s + c[0], 0) / q.length, cy = q.reduce((s, c) => s + c[1], 0) / q.length;
      const depth = ([a, b]) => { for (let r = 1; r <= 2; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (h[b + j] && h[b + j][a + i] != null && h[b + j][a + i] !== level) return r - 1; return 2; };
      const score = c => (occ(m, c[0], c[1]) ? 0 : 1000) + depth(c) * 100 + (BLOCK[terrain(m, c[0], c[1])] ? 0 : 50) - Math.hypot(c[0] - cx, c[1] - cy);
      const best = q.map(c => [score(c), c]).reduce((a, b) => b[0] > a[0] ? b : a)[1];
      res.push({ level, x: best[0], y: best[1], cells: q });
    }
    return res;
  }
  /* boven het terrein, onder de tokens: hoger is lichter, de schaduw en de streepjes liggen aan de lage kant */
  function drawHeight(svg, m, defs) {
    const list = contours(m); if (!list.length) return;
    const W = m.W * S, H = m.H * S, m2 = (PAD + 1) * S, full = { x: -m2, y: -m2, width: W + 2 * m2, height: H + 2 * m2 };
    const outer = "M" + -m2 + " " + -m2 + "h" + full.width + "v" + full.height + "h" + -full.width + "Z";
    el("rect", { x: 0, y: 0, width: W, height: H }, el("clipPath", { id: "bmh-kaart" }, defs));
    el("feGaussianBlur", { stdDeviation: 13 }, el("filter", Object.assign({ id: "bmh-blur", filterUnits: "userSpaceOnUse" }, full), defs));
    const g = el("g", { "clip-path": "url(#bmh-kaart)", "pointer-events": "none", class: "bmhoogte" }, svg);
    list.forEach(({ level, loops }) => {
      const d = loops.map(curve).join("");
      el("path", { d, fill: "#ffe9b0", "fill-opacity": .1, "fill-rule": "evenodd" }, g);
      el("path", { d: outer + d, "clip-rule": "evenodd" }, el("clipPath", { id: "bmh-laag-" + level }, defs));
      el("path", { d, fill: "none", stroke: "#000", "stroke-opacity": .72, "stroke-width": .6 * S, "stroke-linejoin": "round", filter: "url(#bmh-blur)" }, el("g", { "clip-path": "url(#bmh-laag-" + level + ")" }, g));
      el("path", { d, fill: "none", stroke: "#e9d6a0", "stroke-opacity": .35, "stroke-width": 1.5 }, g);
      let ticks = "";
      loops.forEach((loop, n) => walk(loop, 13).forEach(([x, y, dx, dy], i) => {
        if (x < 0 || y < 0 || x > W || y > H) return;
        const len = 6 + 5 * rnd(level, n, i);
        ticks += "M" + num(x) + " " + num(y) + "l" + num(dy * len) + " " + num(-dx * len);
      }));
      if (ticks) el("path", { d: ticks, fill: "none", stroke: "#000", "stroke-opacity": .5, "stroke-width": 1.2 }, g);
    });
  }
  function drawHeightLabels(g, m) {
    g.innerHTML = "";
    heightAreas(m).forEach(a => { el("text", { x: a.x * S + S / 2, y: a.y * S + S / 2 + 4, "text-anchor": "middle", "font-size": 12, "font-weight": "bold", fill: "#fff1c4", stroke: "#000", "stroke-width": 3, "paint-order": "stroke" }, g).textContent = feetText(a.level); });
  }
  function drawToken(parent, t, pic) {
    const d = t.size * S, r = d / 2 - 3, c = d / 2;
    const g = el("g", { class: "bmtok" }, parent), color = t.side === "pc" ? "#4f8fc4" : t.side === "ally" ? "#5aa86a" : t.side === "foe" ? "#c0523a" : "#9a917f";
    el("circle", { cx: c + 2, cy: c + 3, r: r + 1, fill: "#000", opacity: .35 }, g); el("circle", { cx: c, cy: c, r, fill: "#3a1812" }, g);
    if (pic) el("image", { href: pic, x: c - r, y: c - r, width: 2 * r, height: 2 * r, "clip-path": "url(#bmrond)", preserveAspectRatio: "xMidYMid slice" }, g);
    else { const p = t.name.split(" "), nr = /^(\d+|[A-Z])$/.test(p[p.length - 1]) && p.length > 1 ? p[p.length - 1] : ""; el("text", { x: c, y: c + (t.size > 1 ? 14 : 7), "text-anchor": "middle", "font-size": t.size > 1 ? 40 : nr ? 17 : 22, fill: "#f2d9c8" }, g).textContent = t.name[0] + nr; }
    const ring = el("circle", { cx: c, cy: c, r, fill: "none", stroke: color, "stroke-width": 4 }, g);
    const o = { g, ring, glow: el("circle", { cx: c, cy: c, r: r + 5, fill: "none", stroke: "#ffd86b", "stroke-width": 3, class: "bmpulse" }, g), back: el("rect", { x: c - 22, y: d - 8, width: 44, height: 6, rx: 3, fill: "#000" }, g), bar: el("rect", { x: c - 21, y: d - 7, height: 4, rx: 2 }, g) };
    el("text", { x: c, y: d + 8, "text-anchor": "middle", "font-size": 11, fill: "#fff", stroke: "#000", "stroke-width": 3, "paint-order": "stroke" }, g).textContent = t.name.length > 16 ? t.name.slice(0, 15) + "…" : t.name;
    return o;
  }
  /* view = {marks(naam), pic(naam), pct(naam), current:[namen], budget:{routes, left} | null, path, target, mover} */
  function render(svg, m, view) {
    const sig = JSON.stringify([m.grid, m.floor, m.decor, m.height]);
    if (svg._sig !== sig) {
      svg._sig = sig; svg.innerHTML = ""; svg._tok = {};
      svg.setAttribute("viewBox", "-22 -22 " + (m.W * S + 30) + " " + (m.H * S + 30));
      const defs = el("defs", {}, svg), clip = el("clipPath", { id: "bmrond", clipPathUnits: "objectBoundingBox" }, defs); el("circle", { cx: .5, cy: .5, r: .5 }, clip);
      /* zwart-wit voor wie uitgeschakeld is (een SVG-filter werkt ook op de iPad) */
      el("feColorMatrix", { type: "saturate", values: 0 }, el("filter", { id: "bmgrijs" }, defs));
      drawTerrain(svg, m, defs);
      drawHeight(svg, m, defs);
      svg._hl = el("g", { "pointer-events": "none" }, svg);
      svg._hi = el("g", { "pointer-events": "none" }, svg); svg._tg = el("g", {}, svg); svg._over = el("g", { "pointer-events": "none" }, svg);
    }
    svg._pic = view.pic;
    drawHeightLabels(svg._hl, m);
    const hi = svg._hi, over = svg._over; hi.innerHTML = ""; over.innerHTML = "";
    const mid = (x, y, size) => [(x + size / 2) * S, (y + size / 2) * S];
    /* zicht en lopen apart: de kleur zegt of je erdoor kunt, de rand wat je erdoorheen ziet */
    if (view.sight) for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const k = squareKind(m, x, y); if (!k.move && !k.sight) continue;
      const a = { x: x * S + 4, y: y * S + 4, width: S - 8, height: S - 8, rx: 5, fill: MOVE_COLOR[k.move] || "none", "fill-opacity": k.move ? .34 : 0 };
      if (k.sight) Object.assign(a, { stroke: "#fff", "stroke-width": k.sight === 3 ? 5 : 3, "stroke-dasharray": k.sight === 3 ? "none" : k.sight === 2 ? "14 6" : "4 7" });
      el("rect", a, hi);
    }
    if (view.budget) Object.values(view.budget.routes).forEach(n => {
      const t = view.mover; if ((n.x === t.x && n.y === t.y) || !canStop(m, t, n.x, n.y, view.after)) return; const g = n.c <= view.budget.left;
      el("rect", { x: n.x * S + 3, y: n.y * S + 3, width: S - 6, height: S - 6, rx: 6, fill: g ? "#3d8fe6" : "#e8a02a", "fill-opacity": g ? .17 : 0, stroke: g ? "#8cc4ff" : "#e8a02a", "stroke-opacity": g ? .45 : .5, "stroke-width": 1.2, "stroke-dasharray": g ? "none" : "3 5" }, hi);
    });
    /* spoor: waar wie vandaan kwam */
    m.tokens.forEach(t => { const f = parse(m.from[t.name]); if (!f) return; const a = mid(f[0], f[1], t.size), b = mid(t.x, t.y, t.size);
      const c = t.side === "foe" ? "#9c2414" : "#1f5e9c";
      el("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: c, "stroke-width": 4, "stroke-dasharray": "3 9", "stroke-linecap": "round", opacity: .8 }, hi);
      el("circle", { cx: a[0], cy: a[1], r: 7, fill: "none", stroke: c, "stroke-width": 3, opacity: .8 }, hi); });
    const seen = {};
    m.tokens.forEach(t => {
      seen[t.name] = true;
      const d = t.size * S, pic = view.pic(t.name, t.side), key = (pic ? "p" : "t") + t.size + t.side;
      let o = svg._tok[t.name];
      if (!o || o.key !== key) {
        if (o) o.g.remove();
        o = Object.assign({ key }, drawToken(svg._tg, t, pic));
        svg._tok[t.name] = o;
      }
      o.g.style.transform = "translate(" + t.x * S + "px," + t.y * S + "px)";
      fallen(o.g, t.out); o.g.style.display = t.fled ? "none" : "";
      /* uitgeschakelden liggen onder wie nog staat */
      if (t.out && !o.low) svg._tg.insertBefore(o.g, svg._tg.firstChild);
      o.low = t.out;
      const pct = view.pct(t.name);
      o.back.style.display = o.bar.style.display = pct == null ? "none" : "";
      if (pct != null) { o.bar.setAttribute("width", 42 * pct / 100); o.bar.setAttribute("fill", pct > 60 ? "#5aa86a" : pct > 25 ? "#c9a13b" : "#c0523a"); }
      o.glow.style.display = view.current.indexOf(t.name) >= 0 && !t.out ? "" : "none";
      /* tekentjes voor condities, concentratie en 0 HP, rechtsboven op het token */
      /* een mark met een beeld (te paard) staat altijd rechtsboven */
      const all = view.marks ? view.marks(t.name) : [], horse = all.find(x => x.art), mk = (horse ? [horse] : []).concat(all.filter(x => x !== horse).slice(0, horse ? 3 : 4)), sig = JSON.stringify(mk);
      const unseen = !t.out && all.some(x => x.unseen);
      if (unseen) { o.g.style.opacity = .55; o.ring.setAttribute("stroke-dasharray", "7 6"); } else o.ring.removeAttribute("stroke-dasharray");
      if (o.mk !== sig) { o.mk = sig; if (o.mg) o.mg.remove(); o.mg = el("g", {}, o.g);
        mk.forEach((x, i) => { const g = el("g", {}, o.mg); el("title", {}, g).textContent = x.label;
          if (x.art) { const c = { cx: d - 15, cy: 15, r: 15 }; el("circle", Object.assign({ fill: "#3a1812" }, c), g); el("image", { href: art(x.art), x: d - 30, y: 0, width: 30, height: 30, "clip-path": "url(#bmrond)", preserveAspectRatio: "xMidYMid slice" }, g); el("circle", Object.assign({ fill: "none", stroke: "#f2e4c0", "stroke-width": 1.5 }, c), g); return; }
          /* naast het paardje; op een klein token is daar geen plek, dan links onder elkaar */
          const n = horse ? i - 1 : i, klein = horse && t.size < 2, cx = klein ? 8 : d - (horse ? 39 : 8) - n * 15, cy = klein ? 8 + n * 15 : 8;
          el("circle", { cx, cy, r: 8.5, fill: x.color, stroke: "#f2e4c0", "stroke-width": 1.2 }, g); el("text", { x: cx, y: cy + 3.5, "text-anchor": "middle", "font-size": x.t.length > 1 ? 9 : 12, fill: "#fff" }, g).textContent = x.t; }); }
    });
    Object.keys(svg._tok).forEach(n => { if (!seen[n]) { svg._tok[n].g.remove(); delete svg._tok[n]; } });
    (view.areas || []).forEach(a => a.cells.forEach(([x, y]) => el("rect", { x: x * S + 1, y: y * S + 1, width: S - 2, height: S - 2, rx: 5, fill: a.color, "fill-opacity": .28, stroke: a.color, "stroke-opacity": .9, "stroke-width": 2 }, over)));
    (view.pins || []).forEach(p => { const [cx, cy] = mid(p.x, p.y, 1);
      el("circle", { cx, cy, r: S / 2 - 3, fill: "none", stroke: p.color, "stroke-width": 5, class: "bmpulse" }, over); el("circle", { cx, cy, r: 7, fill: p.color, stroke: "#fff", "stroke-width": 2 }, over);
      el("text", { x: cx, y: cy - S / 2 - 2, "text-anchor": "middle", "font-size": 15, fill: "#fff", stroke: "#000", "stroke-width": 4, "paint-order": "stroke" }, over).textContent = "📍 " + p.label; });
    if (view.measure) { const a = mid(view.measure.a[0], view.measure.a[1], 1), b = view.measure.b ? mid(view.measure.b[0], view.measure.b[1], 1) : null;
      el("circle", { cx: a[0], cy: a[1], r: 9, fill: "#fff4c4", stroke: "#000", "stroke-width": 2 }, over);
      if (b) { el("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: "#fff4c4", "stroke-width": 4, "stroke-linecap": "round" }, over); el("circle", { cx: b[0], cy: b[1], r: 9, fill: "#fff4c4", stroke: "#000", "stroke-width": 2 }, over);
        el("text", { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 - 8, "text-anchor": "middle", "font-size": 22, fill: "#fff", stroke: "#000", "stroke-width": 5, "paint-order": "stroke" }, over).textContent = feet(view.measure.a, view.measure.b) + " ft"; } }
    if (view.path) { el("polyline", { points: view.path.map(([x, y]) => mid(x, y, view.mover.size).join(",")).join(" "), fill: "none", stroke: "#fff4c4", "stroke-width": 5, "stroke-dasharray": "10 7", "stroke-linecap": "round", "stroke-linejoin": "round" }, over);
      const l = view.path[view.path.length - 1], p = mid(l[0], l[1], view.mover.size); el("circle", { cx: p[0], cy: p[1], r: view.mover.size * S / 2 - 5, fill: "#fff4c4", "fill-opacity": .35, stroke: "#fff4c4", "stroke-width": 3 }, over); }
    if (view.target) {
      const t = view.target, b = mid(t.x, t.y, t.size);
      el("circle", { cx: b[0], cy: b[1], r: t.size * S / 2 + 3, fill: "none", stroke: "#ff5b44", "stroke-width": 4, class: "bmpulse" }, over);
      if (view.aim) { const a = mid(view.aim.x, view.aim.y, view.aim.size);
        el("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: "#c0261a", "stroke-width": 3, "stroke-dasharray": "4 6" }, over);
        el("text", { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 - 6, "text-anchor": "middle", "font-size": 17, fill: "#fff", stroke: "#000", "stroke-width": 4, "paint-order": "stroke" }, over).textContent = dist(view.aim, t) * 5 + " ft"; }
    }
  }
  /* per vak: lopen (0 vrij, 1 moeilijk, 2 geblokkeerd) en zicht (0 vrij, 1 half, 2 driekwart, 3 geen zichtlijn) */
  const MOVE_COLOR = [null, "#e8a02a", "#d23a22"], MOVE_TEXT = ["vrij", "moeilijk (dubbel)", "niet"];
  function squareKind(m, x, y) {
    const c = terrain(m, x, y), d = door(m, x, y);
    return { key: d ? "D" : c, name: d ? BLOCK.D : BLOCK[c] || HARD[c] || "", move: d || BLOCK[c] ? 2 : HARD[c] ? 1 : 0, sight: d ? 3 : SIGHT[c] || 0 };
  }
  /* de terreinsoorten die op deze kaart voorkomen, voor de legenda */
  function legend(m) {
    const seen = new Map();
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const k = squareKind(m, x, y); if ((k.move || k.sight) && !seen.has(k.key)) seen.set(k.key, k); }
    return [...seen.values()].sort((a, b) => b.sight - a.sight || b.move - a.move || a.name.localeCompare(b.name))
      .map(k => ({ name: k.name, move: k.move, sight: k.sight, color: MOVE_COLOR[k.move] || "transparent", moveText: MOVE_TEXT[k.move], sightText: k.sight ? COVER[k.sight] : "vrij" }));
  }
  function fallen(g, out) { g.style.opacity = out ? .6 : 1; if (out) g.setAttribute("filter", "url(#bmgrijs)"); else g.removeAttribute("filter"); }
  /* herhaling van wat er veranderde (events uit gevecht.js): na elkaar lopen en een tekst boven het token. De tokens staan al op hun nieuwe plek.
     Wie in deze beurt sneuvelt of weggaat, speelt als kopie (ghost): die staat er eerst nog gewoon en wordt op zijn moment grijs of verdwijnt.
     Geeft de totale duur in milliseconden. */
  function replay(svg, m, events) {
    if (!svg || !svg._tok) return 0;
    if (!svg._fx || svg._fx.parentNode !== svg) svg._fx = el("g", { "pointer-events": "none" }, svg);
    const clear = () => { (svg._fxT || []).forEach(clearTimeout); svg._fxT = []; if (svg._fx) svg._fx.innerHTML = ""; Object.values(svg._tok).forEach(o => { o.g.style.visibility = ""; }); };
    clear();
    let at = .2; const moved = [], place = (x, y) => "translate(" + x * S + "px," + y * S + "px)";
    events.forEach(ev => {
      let t = m.tokens.find(x => x.name === ev.name), o = svg._tok[ev.name], wrap = null;
      if (ev.ghost && (ev.leave || ev.die)) {
        if (o) o.g.style.visibility = "hidden";
        t = { name: ev.name, x: ev.to[0], y: ev.to[1], size: ev.ghost.size, side: ev.ghost.side };
        wrap = el("g", {}, svg._fx); o = drawToken(wrap, t, svg._pic && svg._pic(t.name, t.side));
        o.glow.style.display = o.back.style.display = o.bar.style.display = "none";
        o.g.style.transform = place(t.x, t.y);
      }
      if (!t || !o) return;
      if (ev.from) {
        o.g.style.transition = "none"; o.g.style.transform = place(ev.from[0], ev.from[1]);
        o.g.getBoundingClientRect(); /* beginstand vastleggen voordat de overgang start */
        o.g.style.transition = "transform .8s ease " + at + "s"; o.g.style.transform = place(t.x, t.y); if (!wrap) moved.push(o.g); at += .8;
      }
      if (ev.text) {
        const w = el("g", { class: "bmzweef" }, svg._fx); w.style.animationDelay = at + "s";
        el("text", { x: (t.x + t.size / 2) * S, y: t.y * S + 6, "text-anchor": "middle", "font-size": ev.text.length > 6 ? 17 : 26, "font-weight": "bold",
          fill: ev.kind === "schade" ? "#ff8a73" : ev.kind === "goed" ? "#9fe6a8" : "#fff4c4", stroke: "#000", "stroke-width": 5, "paint-order": "stroke" }, w).textContent = ev.text;
        at += .5;
      }
      if (ev.die && wrap) { const g = o.g; svg._fxT.push(setTimeout(() => fallen(g, true), Math.round(at * 1000))); at += .5; }
      if (ev.leave && wrap) {
        /* wegschuiven naar de dichtstbijzijnde kaartrand en vervagen */
        const e = [[t.x, -1, 0], [m.W - t.x - t.size, 1, 0], [t.y, 0, -1], [m.H - t.y - t.size, 0, 1]].sort((p, q) => p[0] - q[0])[0];
        wrap.getBoundingClientRect();
        wrap.style.transition = "transform 1s ease-in " + at + "s, opacity 1s ease-in " + at + "s";
        if (ev.leave === "gevlucht") wrap.style.transform = "translate(" + e[1] * S * 1.5 + "px," + e[2] * S * 1.5 + "px)";
        wrap.style.opacity = 0; at += 1;
      }
    });
    const ms = Math.round((at + 1.8) * 1000);
    svg._fxT.push(setTimeout(() => { moved.forEach(g => { g.style.transition = ""; }); clear(); }, ms));
    return ms;
  }
  /* vakje onder de muis of vinger */
  function cellAt(svg, ev) { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse()); return [Math.floor(q.x / S), Math.floor(q.y / S)]; }

  return { heightText, feetText, contours, walk, heightAreas, AREAS, feet, fromToken, areaCells, areaTokens, areaTag, replay, BLOCK, HARD, OPEN, SIGHT, COVER, ROOFS, door, coverInfo, sameMap, legend, FLOORS, PROPS, S, prop, art, foeArt, ground, things, col, sq, parse, order, hasGrid, active, model, terrain, wall, cells, occ, foes, dist, routes, canStop, pathOf, opportunity, cover, moveTag, parseMoves, check, advance, ascii, render, cellAt };
});
