#!/usr/bin/env node
/* Verhuist portretten en locatiebeelden uit de records naar dnd/img (en campaigns/{cid}/img); zie dnd/beelden.js.
   Voorwaarden: de nieuwe regels staan live (anders kan de app straks geen beelden vervangen) en de nieuwe app staat online.
     node dnd/tools/verhuis-beelden.js             alleen tonen wat er staat
     node dnd/tools/verhuis-beelden.js --kopieer   back-up, beelden kopiëren, controleren; `img` blijft staan
     node dnd/tools/verhuis-beelden.js --opruimen  back-up, `img` uit de records halen en nieuwe beelden voortaan apart opslaan
                                                   (pas als iedereen de app een keer ververst heeft)
     node dnd/tools/verhuis-beelden.js --terug     back-up, beelden weer in de records zetten en apart opslaan uitzetten
   Elke stap mag opnieuw gedraaid worden. Back-ups komen in dnd/_prive/backups/. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const B = require("../beelden.js");

const rel = p => p.replace(/^dnd\//, "");
const van = ref => rel(String(ref).split("|")[0]);

/* db = { get(pad), keys(pad), update({pad:waarde}) }, paden onder /dnd */
function verhuis(db, stap, nu, log, bewaar) {
  const tabellen = ["npcs", "locations"];
  for (const cid of db.keys("campaigns")) tabellen.push("campaigns/" + cid + "/npcs", "campaigns/" + cid + "/locations");
  const lees = () => tabellen.map(t => [t, db.get(t) || {}]).filter(x => Object.keys(x[1]).length);
  const beeldTak = t => rel(B.imgPad("dnd/" + t, "x")).replace(/\/x$/, "");
  const schrijf = up => { const e = Object.entries(up); for (let i = 0; i < e.length; i += 40) db.update(Object.fromEntries(e.slice(i, i + 40))); };

  let tabel = lees();
  for (const [t, recs] of tabel) {
    const r = Object.values(recs);
    log(t + ": " + r.length + " records, " + r.filter(x => x.img).length + " met beeld in het record, " + r.filter(x => x.imgRef).length + " met apart beeld");
  }
  if (!stap) return { ok: true };
  bewaar({ tabellen: Object.fromEntries(tabel), beelden: Object.fromEntries(tabel.map(([t]) => [beeldTak(t), db.get(beeldTak(t))])), config: db.get("config") });

  if (stap === "terug") {
    const up = {};
    for (const [t, recs] of tabel) for (const [k, rec] of Object.entries(recs)) {
      if (!rec.imgRef) continue;
      if (!rec.img) {
        const d = db.get(van(rec.imgRef));
        if (!B.DATA.test(d || "")) { log("LET OP: geen beeld gevonden voor " + t + "/" + k + "; blijft zoals het is"); continue; }
        up[t + "/" + k + "/img"] = d;
      }
      up[t + "/" + k + "/imgRef"] = null;
    }
    up["config/beelden"] = null;
    schrijf(up);
    log("Beelden staan weer in de records; nieuwe beelden worden niet meer apart opgeslagen.");
    return { ok: true };
  }

  /* kopiëren: alles wat nog niet gelijk in de beeldtak staat */
  const up = {}; let n = 0, overgeslagen = 0;
  for (const [t, recs] of tabel) {
    const staat = db.get(beeldTak(t)) || {};
    for (const [k, rec] of Object.entries(recs)) {
      if (!rec.img) continue;
      if (!B.DATA.test(rec.img)) { log("LET OP: onbekend beeldformaat bij " + t + "/" + k + "; blijft in het record"); overgeslagen++; continue; }
      const ip = B.imgPad("dnd/" + t, k);
      if (staat[k] === rec.img && rec.imgRef && String(rec.imgRef).split("|")[0] === ip) continue;
      up[rel(ip)] = rec.img; up[t + "/" + k + "/imgRef"] = ip + "|" + nu; n++;
    }
  }
  schrijf(up);

  /* controle: teken voor teken */
  tabel = lees();
  const fout = [], goed = [];
  for (const [t, recs] of tabel) {
    const staat = db.get(beeldTak(t)) || {};
    for (const [k, rec] of Object.entries(recs)) {
      if (!rec.img || !B.DATA.test(rec.img)) continue;
      if (staat[k] === rec.img && rec.imgRef && String(rec.imgRef).split("|")[0] === B.imgPad("dnd/" + t, k)) goed.push(t + "/" + k);
      else fout.push(t + "/" + k);
    }
  }
  log(n + " beelden gekopieerd, " + goed.length + " gecontroleerd en gelijk" + (overgeslagen ? ", " + overgeslagen + " overgeslagen" : ""));
  if (fout.length) { log("AFGEBROKEN: niet gelijk: " + fout.join(", ")); return { ok: false }; }

  if (stap === "opruimen") {
    const weg = { "config/beelden": true };
    goed.forEach(p => { weg[p + "/img"] = null; });
    schrijf(weg);
    log("`img` uit " + goed.length + " records gehaald; nieuwe beelden worden voortaan apart opgeslagen.");
  }
  return { ok: true };
}
module.exports = { verhuis };

if (require.main === module) {
  const { spawnSync } = require("child_process");
  const fb = args => {
    const r = spawnSync("firebase " + args + " --project kthulp-certamen", { shell: true, encoding: "utf8", maxBuffer: 1 << 28, env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
    if (r.status !== 0) throw new Error("firebase faalde: " + (r.stderr || r.stdout || "").trim().slice(0, 400));
    return r.stdout.trim();
  };
  const json = out => (!out || out === "null" ? null : JSON.parse(out));
  const db = {
    get: p => json(fb('database:get "/dnd/' + p + '"')),
    keys: p => Object.keys(json(fb('database:get "/dnd/' + p + '" --shallow')) || {}),
    update: up => {
      const tmp = path.join(os.tmpdir(), "dnd-beelden-" + process.pid + ".json");
      fs.writeFileSync(tmp, JSON.stringify(up));
      try { fb('database:update /dnd "' + tmp + '" --force'); } finally { fs.unlinkSync(tmp); }
    }
  };
  const stap = ["kopieer", "opruimen", "terug"].find(s => process.argv.includes("--" + s)) || "";
  const bewaar = data => {
    const map = path.join(__dirname, "..", "_prive", "backups");
    fs.mkdirSync(map, { recursive: true });
    const f = path.join(map, "beelden-" + stap + "-" + new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15) + ".json");
    fs.writeFileSync(f, JSON.stringify(data));
    console.log("Back-up: " + f);
  };
  process.exit(verhuis(db, stap, Date.now(), console.log, bewaar).ok ? 0 : 1);
}
