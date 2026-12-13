#!/usr/bin/env node
/* Synchroniseert het privé DM-materiaal (dnd/_prive/, staat niet in git) en de D&D-geheugenbestanden van Claude Code
   tussen de laptop en een Claude Code-cloudsessie, via de afgeschermde Firebase-tak /dndPrive/files.
   Die tak heeft geen regel in certamen/database.rules.json, dus de browser (en dus elke speler) kan hem niet lezen
   of schrijven; alleen de Firebase CLI met beheerderstoegang kan erbij. Zie dnd/tools/CLOUD_DM.md.
   Alleen tekstbestanden (md, json, js, txt, py; max 400 kB). Niet: boeken/, backups/ (kunnen leerlingdata bevatten),
   maps-origineel/, verslag/ en alle afbeeldingen.
   Opdrachten:
     status          wat verschilt er tussen hier en Firebase
     push [--force]  stuur hier gewijzigde bestanden naar Firebase (slaat over wat aan de andere kant óók gewijzigd is)
     pull            haal in Firebase gewijzigde bestanden op; bij een conflict komt de andere versie ernaast als <bestand>.cloud
   Geheugenbestanden: op de laptop de map memory/ van Claude Code (dnd-*.md en kthulp-firebase-*.md), in de cloud
   dnd/_prive/geheugen/. Geen geheimen in dit bestand. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const { spawnSync } = require("child_process");
const Cred = require("./fb-cred.js");
const PROJECT = "kthulp-certamen";
const ROOT = path.resolve(__dirname, "..", "..");
const PRIVE = path.join(ROOT, "dnd", "_prive");
const MANIFEST = path.join(PRIVE, ".prive-sync.json");
const SKIP_DIRS = new Set(["boeken", "backups", "maps-origineel", "verslag", "geheugen"]);
const EXT = /\.(md|json|js|txt|py)$/i;
const MAX = 400 * 1024;
const MEMDIR = path.join(os.homedir(), ".claude", "projects", ROOT.replace(/[^A-Za-z0-9]/g, "-"), "memory");
const MEM_OK = n => /^(dnd-.*|kthulp-firebase-.*)\.md$/.test(n);
const HAS_MEM = fs.existsSync(MEMDIR);
const WHO = process.env.CLAUDE_CODE_REMOTE === "true" ? "cloud" : "laptop";

function fb(args) {
  const r = spawnSync("firebase " + args + " --project " + PROJECT, { shell: true, encoding: "utf8", maxBuffer: 1 << 28, env: Cred.env() });
  if (r.status !== 0) throw new Error("firebase faalde: " + (r.stderr || r.stdout || "").trim().slice(0, 400));
  return r.stdout.trim();
}
const sha = s => crypto.createHash("sha256").update(s).digest("hex").slice(0, 20);
const key = p => p.replace(/[.#$\[\]\/%]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());
const rel = abs => path.relative(PRIVE, abs).split(path.sep).join("/");

/* logisch pad ("regels/x.md", "geheugen/dnd-y.md") -> bestand op deze machine */
function localPath(p) {
  if (p.startsWith("geheugen/") && HAS_MEM) return path.join(MEMDIR, p.slice(9));
  return path.join(PRIVE, ...p.split("/"));
}
function walk(dir, out) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, d.name);
    if (d.isDirectory()) { if (!(dir === PRIVE && SKIP_DIRS.has(d.name))) walk(abs, out); continue; }
    if (!EXT.test(d.name) || d.name === ".prive-sync.json" || fs.statSync(abs).size > MAX) continue;
    out.push(rel(abs));
  }
  return out;
}
function localFiles() {
  const list = fs.existsSync(PRIVE) ? walk(PRIVE, []) : [];
  const memSrc = HAS_MEM ? MEMDIR : path.join(PRIVE, "geheugen");
  if (fs.existsSync(memSrc)) for (const n of fs.readdirSync(memSrc)) if (MEM_OK(n)) list.push("geheugen/" + n);
  const m = {};
  for (const p of list) { const t = fs.readFileSync(localPath(p), "utf8"); m[p] = { content: t, sha: sha(t) }; }
  return m;
}
function remoteFiles() {
  const out = fb("database:get /dndPrive/files");
  if (!out || out === "null") return {};
  const j = JSON.parse(out), m = {};
  for (const k in j) if (j[k] && j[k].path) m[j[k].path] = j[k];
  return m;
}
const readManifest = () => { try { return JSON.parse(fs.readFileSync(MANIFEST, "utf8")); } catch (e) { return {}; } };
function writeManifest(m) { fs.mkdirSync(PRIVE, { recursive: true }); fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 1)); }

function diff() {
  const L = localFiles(), R = remoteFiles(), M = readManifest();
  const rows = [];
  for (const p of new Set([...Object.keys(L), ...Object.keys(R)])) {
    const l = L[p], r = R[p], base = M[p];
    if (l && r && l.sha === r.sha) { rows.push({ p, s: "gelijk", l, r }); continue; }
    const lChanged = l && l.sha !== base, rChanged = r && r.sha !== base;
    let s;
    if (l && !r) s = "alleen-hier";
    else if (r && !l) s = "alleen-firebase";
    else if (lChanged && rChanged) s = "conflict";
    else if (lChanged) s = "hier-gewijzigd";
    else s = "firebase-gewijzigd";
    rows.push({ p, s, l, r });
  }
  return { rows, M };
}

function cmdStatus() {
  const { rows } = diff();
  const groups = {};
  for (const x of rows) (groups[x.s] = groups[x.s] || []).push(x.p);
  for (const s of ["alleen-hier", "hier-gewijzigd", "alleen-firebase", "firebase-gewijzigd", "conflict"]) if (groups[s]) console.log(s + " (" + groups[s].length + "):\n  " + groups[s].sort().join("\n  "));
  console.log("gelijk: " + ((groups.gelijk || []).length) + " bestanden.");
}
function cmdPush(force) {
  const { rows, M } = diff();
  const upd = {}; let n = 0; const skipped = [];
  for (const x of rows) {
    if (x.s === "gelijk") { M[x.p] = x.l.sha; continue; }
    if (!x.l) continue;
    if (x.s === "conflict" && !force) { skipped.push(x.p); continue; }
    if (x.s === "firebase-gewijzigd" && !force) continue;
    upd[key(x.p)] = { path: x.p, content: x.l.content, sha: x.l.sha, t: Date.now(), by: WHO };
    M[x.p] = x.l.sha; n++;
  }
  if (n) {
    const tmp = path.join(os.tmpdir(), "prive-sync-" + Date.now() + ".json");
    fs.writeFileSync(tmp, JSON.stringify(upd));
    try { fb("database:update /dndPrive/files \"" + tmp + "\" --force"); } finally { fs.unlinkSync(tmp); }
  }
  writeManifest(M);
  console.log(n + " bestand(en) naar Firebase gestuurd." + (skipped.length ? "\nConflict, overgeslagen (eerst pull, dan samenvoegen; of push --force): " + skipped.join(", ") : ""));
}
function cmdPull() {
  const { rows, M } = diff();
  let n = 0; const conflicts = [], newMem = [];
  for (const x of rows) {
    if (x.s === "gelijk") { M[x.p] = x.r.sha; continue; }
    if (x.s !== "alleen-firebase" && x.s !== "firebase-gewijzigd" && x.s !== "conflict") continue;
    const dest = localPath(x.p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (x.s === "conflict") { fs.writeFileSync(dest + ".cloud", x.r.content); conflicts.push(x.p); continue; }
    if (x.s === "alleen-firebase" && x.p.startsWith("geheugen/") && HAS_MEM) newMem.push(x.p.slice(9));
    fs.writeFileSync(dest, x.r.content); M[x.p] = x.r.sha; n++;
  }
  writeManifest(M);
  console.log(n + " bestand(en) opgehaald.");
  if (conflicts.length) console.log("Conflict (aan beide kanten gewijzigd); de Firebase-versie staat ernaast als .cloud — voeg samen, verwijder de .cloud en doe push:\n  " + conflicts.join("\n  "));
  if (newMem.length) console.log("Nieuwe geheugenbestanden uit de cloud (zet er een regel voor in MEMORY.md):\n  " + newMem.join("\n  "));
}

const [cmd, ...rest] = process.argv.slice(2);
try {
  if (cmd === "status") cmdStatus();
  else if (cmd === "push") cmdPush(rest.includes("--force"));
  else if (cmd === "pull") cmdPull();
  else { console.log("Gebruik: node dnd/tools/prive-sync.js status | push [--force] | pull"); process.exit(1); }
} catch (e) { console.error(e.message); process.exit(1); }
