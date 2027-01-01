/* Kaartgegevens voor de Kaart-tab van de D&D-app (dnd/): plaatsen met pixelcoördinaten op dnd/assets/middle-earth-map.jpg
   (2000 x 1091), alias-namen om een locatienaam uit het spel aan een plaats te koppelen, en regio-middelpunten als terugval.
   Geen geheimen: alleen Tolkien-geografie en de (voorgestelde) campagneplaatsen. Eén bestand voor browser (window.DNDMap) en Node.
   Coördinaten zijn gecontroleerd met een raster-overlay (dnd/tools/map-overlay.js); wijzig ze nooit op gevoel. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDMap = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const MAP = { file: "assets/middle-earth-map.jpg", w: 2000, h: 1091 };
  /* id, naam, [x, y], regio, aliassen (kleine letters, deelstring-match), optioneel: fictional (campagne-eigen plaats) */
  const P = (id, name, x, y, region, alias, extra) => Object.assign({ id: id, name: name, x: x, y: y, region: region, alias: alias || [] }, extra || {});
  /* Detailkaarten om in te zoomen: Midden-aarde -> streek (Breeland, Trollshaws, ...) -> plek (Bree, Rivendell, ...). De afbeeldingen zijn niet van ons en staan daarom niet in de openbare repo,
     maar in de database (dnd/maps/{db}/img, alleen voor ingelogde spelers). parent + at: de knop "Open kaart" staat bij die plaats op de bovenliggende kaart.
     unlock: de kaart is pas zichtbaar als een van deze plaatsen bezocht is (of een kaart eronder). spots: plekken waarop de PC's worden aangewezen op basis van hun locatie in de Stand; gate: de locatie moet in dit dorp liggen. */
  const S = (name, x, y, alias) => ({ name: name, x: x, y: y, alias: alias });
  const DETAIL = {
    shire: { name: "De Shire", w: 1024, h: 768, parent: "middenaarde", at: "hobbiton", db: "shire", unlock: ["hobbiton"] },
    breeland: { name: "Breeland", w: 1280, h: 1024, parent: "middenaarde", at: "bree", db: "breeland", unlock: ["bree", "midgewater"] },
    northdowns: { name: "North Downs", w: 1024, h: 768, parent: "middenaarde", at: "fornost", db: "northdowns", unlock: ["fornost"] },
    lonelands: { name: "Lone-lands", w: 1024, h: 768, parent: "middenaarde", at: "weathertop", db: "lonelands", unlock: ["weathertop", "weather_hills", "last_bridge"] },
    trollshaws: { name: "Trollshaws", w: 1024, h: 768, parent: "middenaarde", at: "trollshaws", db: "trollshaws", unlock: ["trollshaws", "drie_elzen", "oude_brug", "schaapskooi", "wachttoren", "last_bridge", "ford_bruinen"] },
    misty: { name: "Misty Mountains", w: 1024, h: 768, parent: "middenaarde", at: "hoge_pas", db: "misty", unlock: ["hoge_pas"] },
    anduin: { name: "Vales of Anduin", w: 1024, h: 768, parent: "middenaarde", at: "anduin_vales", db: "anduin", unlock: ["anduin_vales", "carrock", "gladden", "grimbeorn", "old_ford", "laiquarnando", "hofstede"] },
    lorien: { name: "Lothlórien", w: 1024, h: 768, parent: "middenaarde", at: "lorien", db: "lorien", unlock: ["lorien", "dimrill", "caras_galadhon"] },
    mirkwood: { name: "Mirkwood", w: 1024, h: 768, parent: "middenaarde", at: "mirkwood", db: "mirkwood", unlock: ["mirkwood", "dol_guldur"] },
    ironhills: { name: "Iron Hills", w: 1024, h: 768, parent: "middenaarde", at: "iron_hills", db: "ironhills", unlock: ["iron_hills"] },
    caras: { name: "Caras Galadhon", w: 1024, h: 768, parent: "lorien", at: "caras_galadhon", db: "caras", unlock: ["caras_galadhon"], gate: ["caras galadhon"], spots: [
      S("Caras Galadhon", 530, 455, ["caras galadhon"])
    ] },
    dolguldur: { name: "Dol Guldur", w: 1024, h: 768, parent: "mirkwood", at: "dol_guldur", db: "dolguldur", unlock: ["dol_guldur"] },
    rivendell: { name: "Rivendell", w: 1434, h: 1080, parent: "trollshaws", at: "rivendell", db: "rivendell", unlock: ["rivendell"], gate: ["rivendell", "imladris"], spots: [
      S("Het Laatste Gastvrije Huis", 996, 638, ["rivendell", "imladris"])
    ] },
    meadhollow: { name: "Grimbeorns huis", w: 1024, h: 768, parent: "anduin", at: "grimbeorn", db: "meadhollow", unlock: ["grimbeorn"] },
    bree: { name: "Bree", w: 1280, h: 1280, parent: "breeland", at: "bree", db: "bree", unlock: ["bree"], gate: ["bree", "prancing pony"], spots: [
      S("The Prancing Pony", 510, 540, ["prancing pony", "dansende pony", "gelagkamer"]),
      S("Wolfskuil", 566, 80, ["wolfskuil", "wolf pit"]),
      S("Noordpoort", 442, 222, ["noordpoort", "north gate"]),
      S("Hobbitnederzetting", 1068, 98, ["hobbitnederzetting", "hobbit settlement"]),
      S("Boomgaardboerderij", 325, 312, ["boomgaard", "orchard", "lavendel", "eikenbosje"]),
      S("Stadhuis", 808, 258, ["stadhuis", "town hall"]),
      S("Graanschuur", 978, 312, ["graanschuur", "granary"]),
      S("Westpoort", 107, 522, ["westpoort", "west gate"]),
      S("Oud huisje", 741, 486, ["oud huisje", "oude huisje", "old cabin"]),
      S("Gevangenis", 944, 500, ["gevangenis", "prison"]),
      S("Markt", 1192, 522, ["markt", "market"]),
      S("Kleine boerderij", 470, 682, ["kleine boerderij", "small farm"]),
      S("Groene Oog", 355, 872, ["groene oog", "green eye"]),
      S("Verlaten houtzagerij", 92, 902, ["houtzagerij", "sawmill"]),
      S("Grote boerderij", 485, 1015, ["grote boerderij", "big farm"]),
      S("Zuidpoort", 1003, 1036, ["zuidpoort", "south gate", "greenway", "zuidkant", "ferny"]),
      S("Cardolan-ruïnes", 170, 1128, ["cardolan"])
    ] }
  };
  const PLACES = [
    P("rivendell", "Rivendell (Imladris)", 974, 293, "REG-RIVENDELL", ["rivendell", "imladris", "last homely house", "gastvrije huis", "laatste gastvrije"], { also: { trollshaws: [850, 195], rivendell: [995, 640], misty: [285, 610] } }),
    P("bree", "Bree", 736, 312, "REG-ERIADOR", ["bree", "prancing pony", "dansende pony"], { also: { breeland: [625, 590] } }),
    P("hobbiton", "De Shire (Hobbiton)", 655, 330, "REG-SHIRE", ["shire", "hobbiton", "bag end", "hobbitstee", "bij de waterkant"], { also: { shire: [486, 428] } }),
    P("grey_havens", "Grey Havens (Mithlond)", 530, 293, "REG-ERIADOR", ["grey havens", "mithlond", "grijze havens"]),
    P("weathertop", "Weathertop (Amon Sûl)", 858, 286, "REG-ERIADOR", ["weathertop", "amon sul", "amon sûl", "windbergen"], { also: { lonelands: [320, 332] } }),
    P("weather_hills", "De Weather Hills", 800, 285, "REG-ERIADOR", ["weather hills", "weerheuvels"], { also: { lonelands: [385, 243] } }),
    P("last_bridge", "De Last Bridge (Hoarwell)", 892, 292, "REG-ERIADOR", ["last bridge", "laatste brug", "hoarwell", "mitheithel"], { also: { lonelands: [956, 438], trollshaws: [300, 320] } }),
    P("ford_bruinen", "De Ford van Bruinen", 960, 302, "REG-RIVENDELL", ["ford of bruinen", "ford van bruinen", "bruinen", "loudwater", "doorwaadbare plaats"], { also: { trollshaws: [660, 318] } }),
    P("fornost", "Fornost", 735, 232, "REG-ERIADOR", ["fornost", "norbury"], { also: { northdowns: [215, 165] } }),
    P("tharbad", "Tharbad", 770, 445, "REG-ERIADOR", ["tharbad"]),
    P("midgewater", "Midgewater-moeras", 778, 293, "REG-ERIADOR", ["midgewater", "muggenmoeras"], { also: { breeland: [955, 665] } }),
    P("trollshaws", "De Trollshaws", 940, 290, "REG-ERIADOR", ["trollshaws", "trollenbossen", "east bridge"], { also: { trollshaws: [420, 255] } }),
    P("drie_elzen", "Huis van de Drie Elzen", 895, 309, "REG-ERIADOR", ["drie elzen", "three elms", "huis van de drie"], { fictional: true , also: { trollshaws: [335, 362] } }),
    P("oude_brug", "De oude brug en de holle wilg", 913, 317, "REG-ERIADOR", ["de oude brug", "oude brug", "holle wilg"], { fictional: true , also: { trollshaws: [420, 392] } }),
    P("schaapskooi", "De oude schaapskooi", 929, 309, "REG-ERIADOR", ["schaapskooi"], { fictional: true , also: { trollshaws: [498, 362] } }),
    P("wachttoren", "De gebroken wachttoren", 943, 318, "REG-ERIADOR", ["gebroken wachttoren"], { fictional: true , also: { trollshaws: [568, 396] } }),
    P("hoge_pas", "De Hoge Pas", 1050, 268, "REG-MISTY", ["hoge pas", "high pass", "bergpas"], { also: { misty: [800, 480] } }),
    P("gundabad", "Mount Gundabad", 1000, 128, "REG-MISTY", ["gundabad"]),
    P("moria", "Moria (Khazad-dûm)", 925, 432, "REG-MISTY", ["moria", "khazad", "dimrill", "nimrodel"], { also: { lorien: [115, 368] } }),
    P("dimrill", "Dimrill Dale", 1030, 415, "REG-MISTY", ["dimrill dale", "azanulbizar"], { also: { lorien: [215, 432] } }),
    P("grimbeorn", "Grimbeorns huis", 1106, 250, "REG-ANDUIN", ["grimbeorns huis", "huis van grimbeorn", "grimbeorn's house", "bij grimbeorn", "meadhollow"], { also: { anduin: [690, 62], meadhollow: [632, 418] } }),
    P("carrock", "De Carrock", 1095, 258, "REG-ANDUIN", ["carrock", "beorns", "beorn"], { also: { anduin: [575, 131] } }),
    P("anduin_vales", "De Vales van Anduin", 1068, 340, "REG-ANDUIN", ["vales of anduin", "vales van anduin", "anduin", "oude voorde", "overtocht"], { also: { anduin: [665, 375] } }),
    P("old_ford", "Old Ford", 1082, 276, "REG-ANDUIN", ["old ford"], { also: { anduin: [627, 248] } }),
    P("hofstede", "Hofstede van Eadmund", 1099, 286, "REG-ANDUIN", ["hofstede van eadmund", "eadmunds hofstede", "wulfgrims hofstede"], { fictional: true, also: { anduin: [712, 272] } }),
    P("laiquarnando", "Laiquarnando", 1064, 328, "REG-ANDUIN", ["laiquarnando"], { fictional: true, also: { anduin: [535, 300] } }),
    P("gladden", "Gladden Fields", 1122, 372, "REG-ANDUIN", ["gladden", "loeg ningloron", "irisbloem"], { also: { anduin: [515, 432] } }),
    P("caras_galadhon", "Caras Galadhon", 1040, 492, "REG-ANDUIN", ["caras galadhon"], { also: { lorien: [672, 495], caras: [530, 455] } }),
    P("lorien", "Lothlórien", 1028, 490, "REG-ANDUIN", ["lorien", "lórien", "lothlorien", "lothlórien"], { also: { lorien: [640, 320] } }),
    P("mirkwood", "Mirkwood (Greenwood the Great)", 1180, 262, "REG-MIRKWOOD", ["mirkwood", "greenwood", "demsterwoud", "boswachters van", "woudland"], { also: { mirkwood: [520, 390] } }),
    P("dol_guldur", "Dol Guldur", 1152, 458, "REG-MIRKWOOD", ["dol guldur", "necromancer", "buitenpost"], { also: { mirkwood: [905, 415], dolguldur: [700, 345] } }),
    P("eryn_thurin", "Eryn Thurin (Silvan-gemeenschap)", 1130, 305, "REG-MIRKWOOD", ["eryn thurin", "tawarwaith"], { fictional: true }),
    P("erebor", "Erebor (de Lonely Mountain)", 1257, 182, "REG-EREBOR", ["erebor", "lonely mountain", "eenzame berg", "dwergenrijk"]),
    P("dale", "Dale", 1250, 196, "REG-EREBOR", ["dale"]),
    P("thranduils_zalen", "Zalen van Thranduil", 1213, 201, "REG-MIRKWOOD", ["zalen van thranduil", "thranduils zalen", "zalen van de elvenkoning"]),
    P("esgaroth", "Esgaroth (Laketown)", 1268, 214, "REG-EREBOR", ["esgaroth", "laketown", "meerstad"]),
    P("iron_hills", "De Iron Hills", 1455, 168, "REG-EREBOR", ["iron hills", "ijzerheuvels"], { also: { ironhills: [470, 368] } }),
    P("isengard", "Isengard (Orthanc)", 890, 592, "REG-ROHAN", ["isengard", "orthanc", "nan curunir"]),
    P("fangorn", "Fangorn", 990, 612, "REG-ROHAN", ["fangorn", "entwoud"]),
    P("dunland", "Dunland", 880, 530, "REG-ROHAN", ["dunland"]),
    P("helms_deep", "Helm's Deep", 942, 672, "REG-ROHAN", ["helm's deep", "helms deep", "helmsdiepte", "hoornburg", "hornburg"]),
    P("edoras", "Edoras", 958, 708, "REG-ROHAN", ["edoras", "meduseld", "rohan"]),
    P("minas_tirith", "Minas Tirith", 1215, 760, "REG-GONDOR", ["minas tirith", "witte stad", "pelennor"]),
    P("osgiliath", "Osgiliath", 1232, 805, "REG-GONDOR", ["osgiliath"]),
    P("pelargir", "Pelargir", 1190, 862, "REG-GONDOR", ["pelargir"]),
    P("dol_amroth", "Dol Amroth", 975, 878, "REG-GONDOR", ["dol amroth"]),
    P("minas_morgul", "Minas Morgul", 1262, 768, "REG-GONDOR", ["minas morgul", "morgul"]),
    P("mount_doom", "Orodruin (de Doemberg)", 1310, 748, "REG-GONDOR", ["orodruin", "doemberg", "mount doom"]),
    P("barad_dur", "Barad-dûr", 1385, 752, "REG-GONDOR", ["barad-dûr", "barad-dur", "mordor"])
  ];
  /* middelpunten van de regio's in het wereldregister (terugval als een plaats niet bekend is) */
  const REGIONS = {
    "REG-RIVENDELL": { name: "Rivendell", x: 974, y: 293, primary: "rivendell" }, "REG-ERIADOR": { name: "Eriador", x: 780, y: 340, primary: "bree" }, "REG-SHIRE": { name: "De Shire", x: 655, y: 330, primary: "hobbiton" },
    "REG-MISTY": { name: "De Misty Mountains", x: 1010, y: 380, primary: "hoge_pas" }, "REG-ANDUIN": { name: "De Vales van Anduin", x: 1068, y: 340, primary: "anduin_vales" }, "REG-MIRKWOOD": { name: "Mirkwood", x: 1180, y: 262, primary: "mirkwood" },
    "REG-EREBOR": { name: "Erebor en Dale", x: 1257, y: 190, primary: "erebor" }, "REG-ROHAN": { name: "Rohan", x: 1000, y: 650, primary: "edoras" }, "REG-GONDOR": { name: "Gondor", x: 1200, y: 790, primary: "minas_tirith" }
  };
  const byId = {}; PLACES.forEach(p => { byId[p.id] = p; });
  const lc = s => String(s == null ? "" : s).toLowerCase();

  /* Koppel een plaats aan: een expliciete id, een locatienaam/tekst (alias-deelstring; langste alias wint) of een regio. */
  function resolvePlace(opts) {
    opts = opts || {};
    if (opts.id && byId[opts.id]) return byId[opts.id];
    const texts = [opts.name, opts.text].map(lc).filter(Boolean);
    let best = null, bl = 0;
    texts.forEach(tx => PLACES.forEach(p => p.alias.forEach(a => { if (a.length > bl && tx.indexOf(a) >= 0) { best = p; bl = a.length; } })));
    if (best) return best;
    if (opts.region && REGIONS[opts.region]) { const r = REGIONS[opts.region]; return { id: "regio:" + opts.region, name: r.name, x: r.x, y: r.y, region: opts.region, alias: [], regionOnly: true }; }
    return null;
  }
  /* Welke plaats hoort bij deze beurt? Eerst de door de DM gekozen id, dan de naam van de nieuwe locatie, dan de locatietekst van de Stand, dan de regio. */
  function determinePlace(o) {
    o = o || {};
    let p = resolvePlace({ id: o.id });
    if (p) return p;
    p = resolvePlace({ name: o.locName }); if (p) return p;
    p = resolvePlace({ text: o.sceneText }); if (p) return p;
    return resolvePlace({ region: o.region });
  }
  /* Een bezoek vastleggen: geeft de paden (relatief onder campaigns/<cid>/) en de vorige waarden (voor Terug) terug. mapNow = huidige map-tak of null. */
  function planVisit(mapNow, place, date, locSlug, nowMs) {
    const out = { set: {}, prev: [] }; if (!place) return out;
    const m = mapNow || {}, cur = m.current || null, vis = m.visited || {}, ex = vis[place.id] || null;
    if (place.regionOnly && cur && cur.region === place.region) return out; /* nog in dezelfde streek: blijf op de huidige plaats */
    const get = p => { const k = p.replace(/^map\//, "").split("/"); let c = m; for (const x of k) { if (c == null) return null; c = c[x]; } return c == null ? null : c; };
    const put = (p, v) => { out.prev.push({ p: p, v: get(p) }); out.set[p] = v; };
    const base = "map/visited/" + place.id + "/";
    const arrival = !cur || cur.id !== place.id;
    put("map/current", { id: place.id, name: place.name, region: place.region || null, at: nowMs || null });
    if (!ex) { put(base + "name", place.name); put(base + "region", place.region || null); if (date) put(base + "first", date); }
    if (date) put(base + "last", date);
    if (arrival || !ex) put(base + "n", ((ex && ex.n) || 0) + 1);
    if (locSlug && !(ex && ex.locs && ex.locs[locSlug])) put(base + "locs/" + locSlug, true);
    return out;
  }
  const norm = p => ({ x: p.x / MAP.w, y: p.y / MAP.h });
  return { MAP: MAP, DETAIL: DETAIL, PLACES: PLACES, REGIONS: REGIONS, byId: byId, resolvePlace: resolvePlace, determinePlace: determinePlace, planVisit: planVisit, norm: norm, ids: PLACES.map(p => p.id) };
});
