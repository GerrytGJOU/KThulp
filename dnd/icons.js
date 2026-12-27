/* Eigen iconenset van de app (dnd/): lijniconen die de emoji in knoppen, koppen en balken vervangen, plus iconen in de navigatie.
   De sjablonen mogen gewoon emoji blijven gebruiken: deze module wisselt ze in beeld om. Verhaaltekst, berichten van spelers,
   invoervelden en teksten voor de DM blijven ongemoeid. Eén bestand voor browser (window.DNDIcons) en Node (tests: node dnd/tools/test-icons.js). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(null);
  else root.DNDIcons = factory(root);
})(typeof self !== "undefined" ? self : this, function (win) {
  "use strict";
  /* paden op een raster van 24 bij 24, getekend met een lijn van 1.8 */
  const P = {
    swords: "M4 4h3l10 10M4 4v3l10 10M20 4h-3l-4 4M20 4v3l-4 4M5 15l4 4M15 19l4-4M4 20l3-3M20 20l-3-3",
    bell: "M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4",
    play: "M7 4l13 8-13 8z", stop: "M6 6h12v12H6z", skip: "M5 5l9 7-9 7zM18 5v14", back: "M17 5L7 12l10 7z",
    plus: "M12 5v14M5 12h14", close: "M6 6l12 12M18 6L6 18", check: "M4 13l5 5L20 6",
    image: "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5h.01",
    gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
    globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
    sheet: "M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 15h7",
    wand: "M4 20L15 9M13 7l4 4M18 3v3M16.5 4.5h3M8 4v2M7 5h2M20 13v2M19 14h2",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1", pencil: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
    masks: "M4 5c3 2 6 2 9 0v6a4.5 4.5 0 0 1-9 0zM7 9h.01M10 9h.01M13 11c2 1 5 1 7-1v6a4 4 0 0 1-7.5 2",
    sparkle: "M12 3l2 6 6 3-6 3-2 6-2-6-6-3 6-3z",
    spool: "M7 4h10M7 20h10M9 4v16M15 4v16M9 8l6 3M9 12l6 3",
    people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20v-1.5A5 5 0 0 1 7.5 14h3a5 5 0 0 1 5 4.5V20M16 4.5a3.5 3.5 0 0 1 0 6.5M18.5 14.3A5 5 0 0 1 21.5 18.5V20",
    shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z",
    scroll: "M7 4h11a2 2 0 0 1 2 2v2h-4M16 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2h9v2M7 4a2 2 0 0 0-2 2v10M9 9h4M9 12h4",
    books: "M4 4h4v16H4zM10 4h4v16h-4zM16 6l3.5-1 3 14-3.5 1z",
    thumbUp: "M3 11h4v9H3zM7 11l4-8c2 0 3 1 2.5 3L13 10h6a2 2 0 0 1 2 2.4l-1.4 6A2 2 0 0 1 17.7 20H7",
    thumbDown: "M3 4h4v9H3zM7 13l4 8c2 0 3-1 2.5-3L13 14h6a2 2 0 0 0 2-2.4l-1.4-6A2 2 0 0 0 17.7 4H7",
    chat: "M4 5h16v11H10l-5 4v-4H4z",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    feet: "M8 4c2 0 3 2 3 5s-1 4-3 4-2-2-2-4 0-5 2-5zM7 16h3v2a1.5 1.5 0 0 1-3 0zM16 8c2 0 2 3 2 5s0 4-2 4-3-1-3-4 1-5 3-5zM14 20h3v.5a1.5 1.5 0 0 1-3 0z",
    die: "M12 2l9 5v10l-9 5-9-5V7zM12 7l5 9H7zM12 2v5M3 7l4 9M21 7l-4 9M7 16l5 6 5-6",
    redo: "M20 11a8 8 0 1 0-2 6M20 4v7h-7", undo: "M9 6L4 11l5 5M4 11h10a6 6 0 0 1 0 12h-2",
    pin: "M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12zM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z",
    bot: "M5 9h14v10H5zM12 9V5M12 4h.01M9 13h.01M15 13h.01M9 16h6M2 13v3M22 13v3",
    arrowRight: "M4 12h16M13 5l7 7-7 7", arrowUp: "M12 20V4M5 11l7-7 7 7",
    help: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.800.500-1.200 1-1.200 2M12 17h.01",
    warning: "M12 3l10 18H2zM12 10v5M12 18h.01",
    ring: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 12h.01",
    calendar: "M4 6h16v15H4zM4 10h16M8 3v5M16 3v5",
    burst: "M12 2l2 6 6-3-3 6 6 2-6 2 3 6-6-3-2 6-2-6-6 3 3-6-6-2 6-2-3-6 6 3z",
    speaker: "M4 9h4l5-5v16l-5-5H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12",
    bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.500c1 1 1 2 1 2h6s0-1 1-2A6 6 0 0 0 12 3z",
    search: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L21 21",
    expand: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7",
    crosshair: "M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 2v6M12 16v6M2 12h6M16 12h6",
    hourglass: "M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9",
    gift: "M4 9h16v4H4zM6 13v8h12v-8M12 9v12M12 9C9 9 7 7 8 5s4 0 4 4c0-4 3-6 4-4s-1 4-4 4z",
    compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.500 8.500l-2 5-5 2 2-5z",
    user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0",
    users: "M9 5a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM2 20a7 7 0 0 1 14 0M16 5a3.500 3.500 0 0 1 0 7M18 14a6 6 0 0 1 4 6",
    gem: "M6 4h12l3 5-9 11L3 9zM3 9h18M9 4l-1 5 4 11 4-11-1-5",
    book: "M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14",
    coins: "M9 4c3 0 6 1 6 2.500S12 9 9 9 3 8 3 6.500 6 4 9 4zM3 6.500v5C3 13 6 14 9 14M15 11c3 0 6 1 6 2.500S18 16 15 16s-6-1-6-2.500 3-2.500 6-2.500zM9 13.500v5C9 20 12 21 15 21s6-1 6-2.500v-5",
    skull: "M12 3a8 8 0 0 0-5 14v4h10v-4a8 8 0 0 0-5-14zM9 11h.01M15 11h.01M11 16h2M10 21v-2M14 21v-2",
    health: "M12 20S3 15 3 9a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 6-9 11-9 11zM12 9v6M9 12h6",
    lock: "M6 11h12v10H6zM9 11V7a3 3 0 0 1 6 0v4M12 15v2",
    phone: "M7 2h10v20H7zM11 18h2",
    bag: "M5 8h14v12H5zM9 8V5h6v3M5 13h14",
    bow: "M7 3c10 3 10 15 0 18M7 3v18M3 12h18M18 9l3 3-3 3",
    home: "M3 11l9-8 9 8M6 10v11h12V10M10 21v-6h4v6",
    hand: "M8 13V6a1.500 1.500 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v6l1-2a1.500 1.500 0 0 1 2.600 1.500L17 19a5 5 0 0 1-4 2h-1c-3 0-6-3-8-7a1.500 1.500 0 0 1 2.500-1.500z",
    ruler: "M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l3 3M13 7l2 2",
    map: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15",
    mail: "M3 5h18v14H3zM3 6l9 7 9-7",
    music: "M9 18V5l11-2v13M6.500 15.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM17.500 13.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z",
    flame: "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 1 1 2 1 3 2-2 2-5 2-8z",
    dots: "M5 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM19 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"
  };
  const EMOJI = {
    "⚔": "swords", "🔔": "bell", "▶": "play", "◀": "back", "⏹": "stop", "⏭": "skip", "＋": "plus", "➕": "plus", "✖": "close", "✔": "check", "✅": "check",
    "🖼": "image", "⚙": "gear", "🌍": "globe", "🧾": "sheet", "🧙": "wand", "⎘": "copy", "✎": "pencil", "✍": "pencil", "📝": "pencil", "🗑": "trash", "🎭": "masks", "🆕": "sparkle", "✨": "sparkle",
    "🧵": "spool", "👥": "people", "🛡": "shield", "📜": "scroll", "📚": "books", "👍": "thumbUp", "👎": "thumbDown", "💬": "chat", "👣": "feet", "🎲": "die", "↻": "redo", "↶": "undo", "↩": "undo",
    "📍": "pin", "🤖": "bot", "📋": "copy", "➡": "arrowRight", "⬆": "arrowUp", "↑": "arrowUp", "❔": "help", "⚠": "warning", "◎": "ring", "🎯": "target", "📅": "calendar", "💥": "burst",
    "🔊": "speaker", "🧠": "bulb", "🔍": "search", "🔎": "search", "⤢": "expand", "⌖": "crosshair", "⌛": "hourglass", "⏳": "hourglass", "🎁": "gift", "🧭": "compass",
    "👤": "user", "🤝": "users", "💎": "gem", "📖": "book", "💰": "coins", "☠": "skull", "🩹": "health", "🔒": "lock", "📱": "phone", "🧳": "bag", "🏹": "bow", "🏠": "home",
    "👋": "hand", "📏": "ruler", "🗺": "map", "👁": "eye", "✉": "mail", "🎵": "music"
  };
  const NAV = { game: "flame", diary: "book", sheet: "user", map: "map", more: "dots" };
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const SOURCE = "(" + Object.keys(EMOJI).sort((a, b) => b.length - a.length).map(esc).join("|") + ")[\\uFE0E\\uFE0F]?";
  const find = () => new RegExp(SOURCE, "gu");

  const svg = name => '<svg class="vicon vicon-' + name + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + P[name] + '"/></svg>';
  /* tekst opdelen in stukken: gewone tekst (string) en iconen ({icon}) */
  function split(text) {
    const out = []; let last = 0, m; const re = find();
    while ((m = re.exec(text))) { if (m.index > last) out.push(text.slice(last, m.index)); out.push({ icon: EMOJI[m[1]] }); last = m.index + m[0].length; }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }
  const strip = text => String(text).replace(find(), "").replace(/^\s+/, "");
  const maskUrl = name => "url(\"data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + P[name] + '"/></svg>') + "\")";
  const css = () => ".vicon{display:inline-block;width:1.15em;height:1.15em;vertical-align:-.22em;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}" +
    ".b.alt .vicon,h2 .vicon,h3 .vicon,summary .vicon,#scenebar .vicon,#goalbar .vicon{color:var(--gold)}.vicon-play,.vicon-stop,.vicon-back{fill:currentColor}header h1 .vicon{color:var(--gold)}" +
    /* platte onderbalk: icoon naast het woord; alleen op een smal scherm eronder */
    "nav button[data-t]{display:flex;align-items:center;justify-content:center;gap:7px;padding:6px 4px;line-height:1.2}" +
    "nav button[data-t]::before{content:\"\";flex:none;width:17px;height:17px;background:currentColor;-webkit-mask:var(--nav) center/contain no-repeat;mask:var(--nav) center/contain no-repeat}" +
    "@media(max-width:479px){nav button[data-t]{flex-direction:column;gap:0;padding:3px 2px 2px;font-size:11px;line-height:1.15}nav button[data-t]::before{width:16px;height:16px}}" +
    Object.keys(NAV).map(k => 'nav button[data-t="' + k + '"]{--nav:' + maskUrl(NAV[k]) + "}").join("");

  /* Alleen deze onderdelen van de bediening; nooit verhaaltekst, ingetypte tekst of tekenvlakken. */
  const ZONES = "button,h1,h2,h3,h4,summary,label,.chip,.rc,.edited,.trkline,.dmbusy,#scenebar,#statusbar,#goalbar,.msg.loc b,small,.invgold,.hkstep,#initbar";
  const SKIP = "textarea,input,select,svg,script,style,.mtxt,.mpar,.otheract>:not(summary)";
  function decorateText(node) {
    const text = node.nodeValue, parent = node.parentNode; if (!parent || !text || !find().test(text)) return;
    if (parent.nodeName === "OPTION") { if (parent.hasAttribute("value")) node.nodeValue = strip(text); return; }
    if (parent.closest(SKIP) || !parent.closest(ZONES)) return;
    const doc = node.ownerDocument, frag = doc.createDocumentFragment(), box = doc.createElement("span");
    split(text).forEach(part => {
      if (typeof part === "string") return frag.appendChild(doc.createTextNode(part));
      box.innerHTML = svg(part.icon); frag.appendChild(box.firstChild);
    });
    parent.replaceChild(frag, node);
  }
  function decorate(el) {
    if (el.nodeType === 3) return decorateText(el);
    if (el.nodeType !== 1) return;
    const doc = el.ownerDocument, walk = doc.createTreeWalker(el, 4 /* tekstknopen */), list = [];
    while (walk.nextNode()) list.push(walk.currentNode);
    list.forEach(decorateText);
  }
  function start() {
    const doc = win.document, style = doc.createElement("style"); style.textContent = css(); doc.head.appendChild(style);
    decorate(doc.body);
    new win.MutationObserver(muts => muts.forEach(m => { if (m.type === "characterData") decorateText(m.target); else m.addedNodes.forEach(decorate); }))
      .observe(doc.body, { childList: true, subtree: true, characterData: true });
  }
  if (win && win.document && win.document.body) start();

  return { PATHS: P, EMOJI, NAV, svg, split, strip, css, decorate };
});
