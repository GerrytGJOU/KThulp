#!/usr/bin/env node
/* Firebase-toegang voor een Claude Code-cloudsessie (geen laptop nodig; zie dnd/tools/CLOUD_DM.md).
   In de cloud is de Firebase CLI niet ingelogd. De sleutel van een serviceaccount staat dan als omgevingsvariabele
   FIREBASE_SA_B64 (base64 van het JSON-bestand) in de persoonlijke cloudomgeving, nooit in deze repo.
   Dit script zet die sleutel één keer per sessie op de standaardplek voor Application Default Credentials
   (~/.config/gcloud/application_default_credentials.json), zodat ALLE dnd-tools met `firebase database:…` zonder
   aanpassing werken. Het toont de sleutel nooit; alleen het e-mailadres van het serviceaccount ter controle.
   Gebruik: node dnd/tools/fb-cred.js            (installeren + controleren)
            node dnd/tools/fb-cred.js --wis      (sleutelbestand weer weghalen)
   Als module: require("./fb-cred.js").env() geeft process.env met GOOGLE_APPLICATION_CREDENTIALS als het bestand er is.
   Op de laptop (CLI al ingelogd, geen FIREBASE_SA_B64) doet dit niets. */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const FILE = path.join(os.homedir(), ".config", "gcloud", "application_default_credentials.json");

function decode() {
  const raw = process.env.FIREBASE_SA_B64 || "";
  if (!raw.trim()) return null;
  let txt = raw.trim();
  if (!txt.startsWith("{")) txt = Buffer.from(txt.replace(/\s+/g, ""), "base64").toString("utf8");
  const j = JSON.parse(txt);
  if (j.type !== "service_account" || !j.client_email || !j.private_key) throw new Error("FIREBASE_SA_B64 is geen geldige serviceaccountsleutel.");
  return j;
}
function install() {
  const j = decode();
  if (!j) return null;
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(j), { mode: 0o600 });
  return j.client_email;
}
function env() {
  const e = { ...process.env, MSYS_NO_PATHCONV: "1" };
  if (!e.GOOGLE_APPLICATION_CREDENTIALS && fs.existsSync(FILE)) {
    try { if (JSON.parse(fs.readFileSync(FILE, "utf8")).type === "service_account") e.GOOGLE_APPLICATION_CREDENTIALS = FILE; } catch (x) { /* geen geldig bestand */ }
  }
  return e;
}
module.exports = { env, install, FILE };

if (require.main === module) {
  if (process.argv.includes("--wis")) { if (fs.existsSync(FILE)) fs.unlinkSync(FILE); console.log("Sleutelbestand verwijderd."); process.exit(0); }
  let who;
  try { who = install(); } catch (e) { console.error(e.message); process.exit(1); }
  if (!who) { console.log("Geen FIREBASE_SA_B64 gevonden: niets geïnstalleerd (op de laptop is dat goed: daar is de CLI zelf ingelogd)."); process.exit(0); }
  const { spawnSync } = require("child_process");
  const r = spawnSync("firebase database:get /dnd/config/dmMode --project kthulp-certamen", { shell: true, encoding: "utf8", env: env() });
  if (r.status !== 0) { console.error("Sleutel staat klaar (" + who + "), maar de proefleesactie faalde:\n" + (r.stderr || r.stdout || "").trim().slice(0, 400) + "\nControleer de netwerktoegang van de cloudomgeving (zie CLOUD_DM.md) en of firebase-tools geïnstalleerd is."); process.exit(2); }
  console.log("Firebase-toegang werkt (serviceaccount " + who + ").");
}
