#!/usr/bin/env node
/* Test van de sprekermarkeringen {{Naam}} / {{-}} (dnd/sprekers.js) en van het ongewijzigd blijven van de oude methode (narrBlocks in dnd/index.html). */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const S = require("../sprekers.js");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("MISLUKT: " + n + "\n  " + e.message); } };
const ok = (v, m) => { if (!v) throw new Error(m || "onwaar"); };
const eq = (a, b) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + " != " + JSON.stringify(b));
const npcs = {
  runa: { name: "Rúna Eldsdóttir", img: "data:runa" }, erestan: { name: "Erestan", img: "data:erestan" }, haleth: { name: "Haleth", img: "data:haleth" },
  lirien: { name: "Lírien", img: "data:lirien" }, gloin: { name: "Glóin", img: "data:gloin" }, boromir: { name: "Boromir", img: "data:boromir" },
  bree1: { name: "Harry Goatleaf", img: "data:harry" }, bree2: { name: "Harry Butterbur", img: "data:harry2" }, zonder: { name: "Zonder Beeld" }
};
/* de oude methode, rechtstreeks uit index.html gehaald */
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8").replace(/\r\n/g, "\n"); /* ook met CRLF-regeleinden (Windows) */
const grab = (re) => { const m = re.exec(html); if (!m) throw new Error("niet gevonden in index.html: " + re); return m[0]; };
const ctx = {}; vm.createContext(ctx);
vm.runInContext([grab(/const NAME_STOP=[^\n]*/), grab(/function hasDialogue\(b\)\{[^\n]*/), grab(/function narrBlocks\(txt,pts\)\{[\s\S]*?\n\}\n/)].join("\n"), ctx);
const oud = (txt, pts) => ctx.narrBlocks(txt, pts);

t("markeringen worden uit de tekst gehaald", () => {
  eq(S.strip('{{Rúna}} "Hallo," zegt ze.'), '"Hallo," zegt ze.');
  eq(S.strip("Geen markering."), "Geen markering."); eq(S.strip(null), "");
  eq(S.strip('{{-}} "Hm."\n\n{{Erestan}} "Zo."'), '"Hm."\n\n"Zo."');
  ok(S.has("{{-}} x") && S.has("{{Rúna}} x") && !S.has("niets {{ half") && !S.has('"citaat" zonder'));
});
t("bericht met markeringen: {{Naam}}, {{-}} en een alinea zonder aanhalingstekens", () => {
  const tx = '{{Rúna}} "Op de boerderij ziet niemand ze," zegt ze.\n\n{{-}} "Wij hebben niets gezien," bromt een boer.\n\nDe wind steekt op over het veld.';
  const b = S.blocks(tx, npcs);
  eq(b.length, 3);
  eq(b[0].pt, ["runa", "Rúna Eldsdóttir"]); eq(b[0].b, '"Op de boerderij ziet niemand ze," zegt ze.');
  eq(b[1].pt, null); eq(b[1].mark, "-");
  eq(b[2].pt, null); eq(b[2].mark, null);
  ok(b.every(x => x.b.indexOf("{{") < 0), "markering zichtbaar");
});
t("zonder markering krijgt een alinea met een naam GEEN portret meer (in een bericht mét markeringen)", () => {
  const b = S.blocks('{{Erestan}} "Kom."\n\nHaleth knikt en zegt: "Goed."', npcs);
  eq(b[0].pt && b[0].pt[0], "erestan"); eq(b[1].pt, null);
});
t("meer dan vier sprekers, ook niet in speakers, krijgen elk hun eigen portret", () => {
  const tx = ["Rúna", "Erestan", "Haleth", "Lírien", "Glóin", "Boromir"].map(n => "{{" + n + '}} "Ik ben het," zegt hij.').join("\n\n");
  const b = S.blocks(tx, npcs);
  eq(b.map(x => x.pt && x.pt[0]), ["runa", "erestan", "haleth", "lirien", "gloin", "boromir"]);
});
t("dezelfde spreker twee alinea's achter elkaar krijgt twee keer zijn portret; wisselen werkt", () => {
  const b = S.blocks('{{Haleth}} "Een."\n\n{{Haleth}} "Twee."\n\n{{Glóin}} "Drie."', npcs);
  eq(b.map(x => x.pt[0]), ["haleth", "haleth", "gloin"]);
});
t("onbekende naam: geen portret, niets kapot, tekst blijft schoon", () => {
  const b = S.blocks('{{Rúnna}} "Hoi."\n\n{{Erestan}} "Dag."', npcs);
  eq(b[0].pt, null); eq(b[0].b, '"Hoi."'); eq(b[1].pt[0], "erestan");
  eq(S.blocks('{{Zonder Beeld}} "Hm."', npcs)[0].pt, null); /* wel bekend, maar geen portret */
  eq(S.blocks('{{Rúna}} "Hm."', {})[0].pt, null); eq(S.blocks('{{Rúna}} "Hm."', null)[0].pt, null);
});
t("naam vinden: slug, volledige naam, ondubbelzinnig naamdeel; dubbelzinnig of onbekend niet", () => {
  eq(S.resolve("Rúna", npcs), "runa"); eq(S.resolve("runa", npcs), "runa"); eq(S.resolve("Rúna Eldsdóttir", npcs), "runa");
  eq(S.resolve("Eldsdóttir", npcs), "runa"); eq(S.resolve("Glóin", npcs), "gloin"); eq(S.resolve("GLOIN", npcs), "gloin");
  eq(S.resolve("Harry", npcs), null); eq(S.resolve("Harry Butterbur", npcs), "bree2"); eq(S.resolve("Butterbur", npcs), "bree2");
  eq(S.resolve("Niemand", npcs), null); eq(S.resolve("-", npcs), null); eq(S.resolve("", npcs), null);
});
t("kapotte markering: fout, met de alinea erbij", () => {
  const a = S.check('{{Rúna "Hoi," zegt ze.', npcs);
  eq(a.errors.length, 1); ok(/Hoi/.test(a.errors[0]), a.errors[0]);
  eq(S.check('Rúna}} "Hoi."', npcs).errors.length, 1);
  eq(S.check('{{}} "Hoi."', npcs).errors.length, 1);
  eq(S.check('{Rúna}} "Hoi."', npcs).errors.length, 1);
  eq(S.check('{{Rúna}} "Hoi."\n\n{{Erestan "Dag."', npcs).errors.length, 1);
  eq(S.check('{{Rúna}} "Hoi."\n\n{{-}} "Dag."', npcs).errors.length, 0);
});
t("onbekende naam in de controle: naam en alinea worden gemeld; {{-}} en bekende namen niet", () => {
  const r = S.check('{{Rúna}} "Goed."\n\n{{Erestn}} "Dag, allemaal, en nog veel meer woorden om de alinea lang genoeg te maken voor inkorten."\n\n{{-}} "Hm."', npcs);
  eq(r.errors.length, 0); eq(r.unknown.length, 1); eq(r.unknown[0].name, "Erestn"); ok(/^"Dag, allemaal/.test(r.unknown[0].para) && r.unknown[0].para.length <= 71);
  eq(S.check('{{Wulfgrim}} "Ik."', { wulfgrim: { name: "Wulfgrim" } }).unknown.length, 0); /* een PC mag */
});
t("waarschuwing als een vertelling met directe rede geen enkele markering heeft", () => {
  eq(S.check('Hij zegt: "Hoi."', npcs).warnings.length, 1);
  eq(S.check("Het regent.", npcs).warnings.length, 0);
  eq(S.check('{{-}} "Hoi."', npcs).warnings.length, 0);
});
t("oud bericht (zonder enige markering) gebruikt de oude methode en blijft hetzelfde", () => {
  const tx = 'Erestan loopt naar voren. "Kom mee," zegt hij.\n\nHaleth snuift. "Eerst eten."\n\nDe nacht valt.';
  ok(!S.has(tx));
  const pts = [["erestan", "Erestan"], ["haleth", "Haleth"]];
  const r = oud(tx, pts);
  eq(r.map(x => x.pt && x.pt[0]), ["erestan", "haleth", null]);
  eq(r.map(x => x.b), tx.split("\n\n"));
  eq(S.strip(tx), tx); /* niets veranderd aan de tekst zelf */
});
t("oude methode: sprekers zonder naam in de alinea krijgen nog steeds de vorige spreker", () => {
  const r = oud('Erestan kijkt op. "Kom."\n\n"Nu meteen!"', [["erestan", "Erestan"], ["haleth", "Haleth"]]);
  eq(r.map(x => x.pt && x.pt[0]), ["erestan", null]); /* zelfde portret achter elkaar: één keer tonen */
});
t("index.html en de tools gebruiken de module", () => {
  ok(/<script src="sprekers\.js/.test(html), "scripttag ontbreekt");
  ok(html.indexOf("DNDSprekers.blocks(rawTxt,npcs)") > 0 && html.indexOf("DNDSprekers.strip(") > 0);
  ok(fs.readFileSync(path.join(__dirname, "claude-dm.js"), "utf8").indexOf("checkMarkers(cid, out.narration") > 0);
});
t("logboek/zoeken (archive.js) toont geen markeringen", () => {
  const A = require("../archive.js");
  const e = A.entries({ state: {}, pc: "X", messages: [{ type: "narration", text: '{{Rúna}} "Hoi," zegt ze.\n\n{{-}} "Hm."', round: 3 }] });
  const v = e.filter(x => x.type === "Verhaal")[0];
  ok(v && v.text.indexOf("{{") < 0 && /Hoi/.test(v.text), JSON.stringify(v));
});
console.log(fail ? "MISLUKT: " + fail + " van " + (pass + fail) : "OK: " + pass + " tests geslaagd");
process.exit(fail ? 1 : 0);
