#!/usr/bin/env node
/* Maakt een kort regeldocument voor Avatar Legends uit het openbare dossier en het uitgebreide privédocument.
   Gebruik: node dnd/tools/avatar-r1-kort.js [--playbooks=Guardian,Rogue] [--training=Waterbending,Technology]
   Zonder opties: alle tien playbooks en alle trainingen. Met opties: alleen wat de PC's gebruiken (Universal en Group blijven erbij).
   Bron: dnd/_prive/regels/avatar-r1.md; uitvoer: avatar-r1-kort.md in dezelfde map (niet in git). */
"use strict";
const fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "..", "_prive", "regels");
const flag = n => { const a = process.argv.find(x => x.startsWith("--" + n + "=")); return a ? a.split("=")[1].split(",").map(x => x.trim().toLowerCase()).filter(Boolean) : null; };
const wantPb = flag("playbooks"), wantTr = flag("training");
const read = f => fs.readFileSync(f, "utf8").replace(/\r/g, "");
const full = read(path.join(DIR, "avatar-r1.md"));
const core = read(path.join(__dirname, "dossiers", "avatar-legends-regeldossier.md"))
  .split(/^(?=## )/m).slice(1).filter(s => !/^## (Bronnen|6\.|12\.|AI-spelleider)/.test(s)).map(s => s.trim().replace(/^## /, "### ")).join("\n\n");
/* een stuk tekst vanaf een kop tot de volgende kop van hetzelfde of een hoger niveau */
function section(text, head) {
  const lines = text.split("\n"), i = lines.findIndex(l => l === head); if (i < 0) return "";
  const level = head.match(/^#+/)[0].length; let j = i + 1;
  while (j < lines.length && !(/^#+ /.test(lines[j]) && lines[j].match(/^#+/)[0].length <= level)) j++;
  return lines.slice(i + 1, j).join("\n").trim();
}
const cells = l => l.split("|").slice(1, -1).map(x => x.trim());
const rows = block => block.split("\n").filter(l => l.startsWith("|") && !/^\|[-| ]+\|$/.test(l)).slice(1).map(cells);
const short = a => a.replace("Defend and Maneuver", "DM");

/* technieken: één regel per stuk */
const GROUPS = ["Universeel", "Group (alleen NPC-groepen; PC's kunnen ze nooit leren)", "Waterbending", "Earthbending", "Firebending", "Airbending", "Weapons", "Technology"];
const tech = GROUPS.filter(g => !wantTr || /^(Universeel|Group)/.test(g) || wantTr.includes(g.toLowerCase())).map(g => {
  const r = rows(section(full, "### " + g));
  return "### " + g.split(" (")[0] + "\n" + r.map(c => { const [name, , appr, cond, cost, eff] = c; const m = [short(appr), cost !== "—" && cost, !/^(—|groep|playbook)$/.test(cond) && cond].filter(Boolean).join("; "); return "- " + name + " [" + m + "]: " + eff.replace(/ *$/, ""); }).join("\n");
}).join("\n\n");

/* playbooks: principles, kenmerk, moves, groeivraag en techniek */
const NAMES = ["Adamant", "Bold", "Guardian", "Hammer", "Icon", "Idealist", "Pillar", "Prodigy", "Rogue", "Successor"];
const books = NAMES.filter(n => !wantPb || wantPb.includes(n.toLowerCase())).map(n => {
  const s = section(full, "### The " + n); if (!s) throw new Error("Playbook niet gevonden: " + n);
  const part = (from, to) => { const a = s.indexOf(from); if (a < 0) return ""; const b = s.indexOf(to, a + from.length); return s.slice(a, b < 0 ? undefined : b).trim(); };
  const principles = part("**Principles**", "**Playbook-kenmerk").replace("**Principles**", "").split("\n").map(l => l.replace(/^- /, "").replace(/\*\*/g, "").trim()).filter(Boolean).join(" | ");
  let feature = part("**Playbook-kenmerk", "| Playbook move |");
  /* lange keuzelijsten (zoals de drives) staan al op het blad van de speler */
  feature = feature.replace(/\nDe \d+ drives[\s\S]*$/, "").replace(/\n(\d+\. [^\n]*\n){8,}/g, "\n").replace(/\n- Op het blad:[^\n]*/g, "").replace(/\n\*Op het blad[^\n]*/g, "");
  const moves = rows(part("| Playbook move |", "**Moves kiezen")).map(c => "- " + c[0] + ": " + c[1]).join("\n");
  const growth = (s.match(/\*\*Groeivraag\.\*\* ([^\n]*)/) || [])[1] || "";
  const start = (s.match(/Starttechniek: ([\s\S]*?)(?=\n\n|$)/) || [])[1] || "";
  return "### " + n + "\nPrinciples: " + principles + "\n" + feature + "\nMoves:\n" + moves + "\nGroeivraag: " + growth + "\nTechniek: " + start.trim();
}).join("\n\n");
const gm = ["### 1. Agenda, baselines, guidelines en moves"].map(h => { const s = section(full, h); const t = s.slice(s.indexOf("**Wanneer een GM move")); return t.replace(/\| GM move \| Betekenis \|\n\|[-| ]+\|\n/, "").replace(/^\| ([^|]+) \| ([^|]+) \|$/gm, "- $1: $2"); })[0];

const clean = t => t.replace(/ ?`\[(?:B|G)[:\]][^`]*`/g, "").replace(/\n{3,}/g, "\n\n").trim();
const out = clean(["# R1 Regelreferentie — Avatar Legends (kort, privé)\nEigen samenvatting voor eigen gebruik; niet publiceren. [?] = onzeker. Staat iets hier niet, verzin het niet maar vraag het de speler.\nDM = Defend and Maneuver; F = fatigue.",
  "## Kernregels\n" + core,
  "## Spelleider\nAgenda: de wereld voelt echt; de verhalen van de PC's doen ertoe; spelen om te ontdekken wat er gebeurt. Spreek de personages aan, wees hun grootste fan, geef NPC's drives, gebruik onbalans in plaats van kwaad en andere gevolgen dan de dood.\n" + gm,
  "## Advanced techniques\n" + tech,
  "## Playbooks\n" + books].join("\n\n")) + "\n";
const target = path.join(DIR, "avatar-r1-kort.md");
fs.writeFileSync(target, out);
console.log("geschreven:", target, "(" + out.length + " tekens; uitgebreid: " + full.length + ")");
