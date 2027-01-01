/* test: het portrettenscherm onthoudt de berichten en haalt daarna alleen het staartje op (dnd/index.html) */
const fs = require("fs"), path = require("path"), assert = require("assert");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const a = html.indexOf("const seenCache="), b = html.indexOf("async function loadSeen(", a);
assert.ok(a > 0 && b > a, "seenMessages niet gevonden in index.html");
const DNDSprekers = require("../sprekers.js");

let data = {}, reads = [];
const snap = keys => ({
  forEach: f => keys.forEach(k => { f({ key: k, val: () => data[k] }); }),
  child: k => ({ exists: () => keys.includes(k) })
});
const query = from => ({
  orderByKey: () => query(from), startAt: k => query(k),
  get: async () => { const keys = Object.keys(data).sort().filter(k => !from || k >= from); reads.push(keys.length); return snap(keys); }
});
const db = { ref: () => query(null) };
const maak = () => new Function("db", "cp", "DNDSprekers", html.slice(a, b) + "\nreturn seenMessages;")(db, p => p, DNDSprekers);
const id = i => "m" + String(i).padStart(4, "0");
const voices = r => new Set(Object.values(r).flatMap(e => e.v));
const text = r => Object.keys(r).sort().map(k => r[k].t).filter(Boolean).join("\n");
const zelfdeAlsVers = async r => { const v = await maak()("c"); assert.deepStrictEqual(text(r), text(v)); assert.deepStrictEqual([...voices(r)].sort(), [...voices(v)].sort()); };

(async () => {
  for (let i = 1; i <= 100; i++) data[id(i)] = { type: "narration", text: "{{Anna}} Beurt " + i + ".", speakers: ["Anna"] };
  data[id(50)] = { type: "system", text: "Mirabel wordt overgeslagen." };
  const lees = maak();
  let r = await lees("c");
  assert.strictEqual(reads.pop(), 100, "eerste keer alles");
  assert.ok(!text(r).includes("mirabel"), "systeemberichten tellen niet");

  data[id(101)] = { type: "narration", text: "{{Borin}} Hallo.", speakers: ["Borin"] };
  r = await lees("c");
  assert.ok(reads.pop() <= 31, "tweede keer alleen het staartje");
  assert.ok(voices(r).has("Borin")); await zelfdeAlsVers(r); reads = [];

  delete data[id(101)]; /* Terug */
  data[id(99)].text = "{{Cedric}} Herschreven."; data[id(99)].speakers = ["Cedric"];
  r = await lees("c");
  assert.ok(reads.length === 1 && reads[0] <= 30, "nog steeds alleen het staartje");
  assert.ok(!voices(r).has("Borin"), "teruggedraaid telt niet meer");
  assert.ok(voices(r).has("Cedric")); await zelfdeAlsVers(r);

  data[id(101)] = { type: "narration", text: "{{Dara}} Nieuw.", speakers: ["Dara"] };
  r = await lees("c"); reads = [];
  for (let i = 40; i <= 101; i++) delete data[id(i)]; /* ver teruggedraaid, voorbij het anker */
  r = await lees("c");
  assert.strictEqual(reads.pop(), 39, "alles opnieuw opgehaald");
  assert.ok(!voices(r).has("Dara")); await zelfdeAlsVers(r);

  data = {}; r = await lees("c");
  assert.deepStrictEqual(Object.keys(r), [], "leeg verhaal");
  console.log("test-optreden: geslaagd");
})().catch(e => { console.error("FAIL:", e.message); process.exit(1); });
