/* Portretten en locatiebeelden. Oud: het beeld staat als tekst in het record (`img`). Nieuw: het record heeft `imgRef` = "<pad>|<versie>"
   en het beeld staat apart op dat pad (dnd/img/… of dnd/campaigns/{cid}/img/…). Beide werken. Een apart beeld wordt pas opgehaald als
   het lege vlak ervan in beeld komt, en op het apparaat bewaard (IndexedDB). Of nieuwe beelden apart worden opgeslagen bepaalt dnd/config/beelden.
   Eén bestand voor de browser en Node (tools en tests). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DNDBeelden = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const PAD = /^dnd\/(img|campaigns\/[A-Za-z0-9_-]+\/img)\/(npcs|locations)\/[^.#$\[\]\/|]+$/;
  const DATA = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+\/=]+$/;
  const padVan = ref => String(ref).split("|")[0];
  const apart = rec => !!(rec && typeof rec.imgRef === "string" && PAD.test(padVan(rec.imgRef)));
  const heeft = rec => !!(rec && (rec.img || apart(rec)));
  /* pad van het aparte beeld bij een tabel (dnd/npcs, dnd/campaigns/X/locations) en sleutel */
  const imgPad = (base, key) => String(base).replace(/\/$/, "").replace(/(npcs|locations)$/, "img/$1") + "/" + key;

  /* losse paden om een beeld te zetten (data) of te wissen (data = null); `nieuw` = de schakelaar staat aan */
  function schrijf(base, key, data, rec, nieuw, nu) {
    const r = String(base).replace(/\/$/, "") + "/" + key, ip = imgPad(base, key), eigen = apart(rec) && padVan(rec.imgRef) === ip;
    if (data && nieuw) return { [ip]: data, [r + "/imgRef"]: ip + "|" + nu, [r + "/img"]: null };
    const up = { [r + "/img"]: data || null };
    if (rec && rec.imgRef) { up[r + "/imgRef"] = null; if (eigen) up[ip] = null; } /* alleen het eigen beeld wissen: een kopie kan naar een ander record wijzen */
    return up;
  }
  /* losse paden om een heel record te wissen, met zijn eigen aparte beeld */
  function wis(base, key, rec) {
    const up = { [String(base).replace(/\/$/, "") + "/" + key]: null }, ip = imgPad(base, key);
    if (apart(rec) && padVan(rec.imgRef) === ip) up[ip] = null;
    return up;
  }

  /* leeg vlak van dezelfde maat als het beeld, uniek per versie, zodat het straks vervangen kan worden zonder dat de tekst verspringt */
  function vlak(id) {
    const loc = /\/locations\//.test(id), w = loc ? 640 : 360, h = loc ? 427 : 360;
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '"><desc>' + id.replace(/[<>&]/g, "") + "</desc></svg>");
  }

  /* een tabel kopiëren (nieuw verhaal), met eigen kopieën van de aparte beelden: wissen of vervangen in de ene tabel raakt de andere niet */
  async function kopie(tabel, base, get, nu) {
    const up = {}, t = {};
    await Promise.all(Object.entries(tabel).map(async ([k, rec]) => {
      t[k] = rec;
      if (!apart(rec)) return;
      const d = await get(padVan(rec.imgRef)), ip = imgPad(base, k);
      if (DATA.test(d || "")) { up[ip] = d; t[k] = Object.assign({}, rec, { imgRef: ip + "|" + nu }); }
    }));
    up[base] = t;
    return up;
  }

  /* o.get(pad) → Promise van de beeldtekst; o.store = bewaarplaats op het apparaat (mag null); o.klaar(vlak, data) zet het beeld in beeld */
  function create(o) {
    const mem = new Map(), bezig = new Map(), wacht = new Map();
    function load(rec) {
      if (!rec) return Promise.resolve("");
      if (rec.img) return Promise.resolve(rec.img);
      if (!apart(rec)) return Promise.resolve("");
      const id = rec.imgRef;
      if (mem.has(id)) return Promise.resolve(mem.get(id));
      if (bezig.has(id)) return bezig.get(id);
      const p = (async () => {
        let d = null;
        if (o.store) { try { d = await o.store.get(id); } catch (e) { d = null; } }
        if (!DATA.test(d || "")) {
          d = await o.get(padVan(id));
          if (DATA.test(d || "") && o.store) Promise.resolve(o.store.set(id, d)).catch(() => { /* vol of geblokkeerd: dan haalt een volgende keer het weer op */ });
        }
        const v = DATA.test(d || "") ? d : "";
        mem.set(id, v);
        return v;
      })().catch(e => { console.warn("beeld laden mislukt:", e && e.message); return ""; }).finally(() => bezig.delete(id)); /* bij een fout probeert de volgende tekenbeurt het opnieuw */
      bezig.set(id, p);
      return p;
    }
    function src(rec) {
      if (!rec) return "";
      if (rec.img) return rec.img;
      if (!apart(rec)) return "";
      const id = rec.imgRef;
      if (mem.get(id)) return mem.get(id);
      const v = vlak(id);
      wacht.set(v, rec);
      return v;
    }
    /* het lege vlak is in beeld: haal het beeld op en zet het op zijn plek */
    function toon(leeg) {
      const rec = wacht.get(leeg);
      if (!rec) return Promise.resolve("");
      return load(rec).then(v => { if (v && o.klaar) o.klaar(leeg, v); return v; });
    }
    return { src, load, toon, wacht: leeg => wacht.has(leeg) };
  }

  /* houdt bij welke lege vlakken in beeld komen; een dichtgeklapte lijst haalt dus niets op. Kaartfiguren (svg <image>) meteen. */
  function bewaak(doc, b) {
    const win = doc.defaultView;
    const io = win.IntersectionObserver ? new win.IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { io.unobserve(e.target); b.toon(e.target.getAttribute("src")); }
    }), { rootMargin: "300px" }) : null;
    const zie = el => {
      const svg = el.tagName.toLowerCase() === "image", v = el.getAttribute(svg ? "href" : "src");
      if (!v || !b.wacht(v)) return;
      if (io && !svg) { io.unobserve(el); io.observe(el); } else b.toon(v);
    };
    const boom = n => {
      if (n.nodeType !== 1) return;
      if (/^(img|image)$/i.test(n.tagName)) zie(n);
      n.querySelectorAll("img, image").forEach(zie);
    };
    new win.MutationObserver(ms => ms.forEach(m => { if (m.type === "attributes") boom(m.target); else m.addedNodes.forEach(boom); }))
      .observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "href"] });
    boom(doc.body);
  }

  /* bewaren op het apparaat; lukt het openen niet (privévenster) of blijft het hangen, dan werkt alles zonder */
  function idbStore(idb) {
    if (!idb) return null;
    let open = null;
    const tijd = p => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error("opslag reageert niet")), 3000); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
    const db = () => open || (open = tijd(new Promise((res, rej) => {
      const r = idb.open("dnd-beelden", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("b");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    })));
    const doe = (mode, werk) => db().then(d => tijd(new Promise((res, rej) => {
      const tx = d.transaction("b", mode), q = werk(tx.objectStore("b"));
      tx.oncomplete = () => res(q ? q.result : undefined);
      tx.onerror = tx.onabort = () => rej(tx.error);
    })));
    return {
      get: id => doe("readonly", s => s.get(id)),
      set: (id, v) => doe("readwrite", s => { s.delete(IDBKeyRange.bound(padVan(id) + "|", padVan(id) + "|￿")); s.put(v, id); }) /* oudere versies weg */
    };
  }

  /* een opgehaald beeld invullen op elke plek die nu het lege vlak toont */
  function domKlaar(doc) {
    return (leeg, data) => doc.querySelectorAll("img, image").forEach(el => {
      const a = el.tagName.toLowerCase() === "image" ? "href" : "src";
      if (el.getAttribute(a) === leeg) el.setAttribute(a, data);
    });
  }

  return { heeft, apart, imgPad, schrijf, wis, kopie, vlak, create, bewaak, idbStore, domKlaar, PAD, DATA };
});
