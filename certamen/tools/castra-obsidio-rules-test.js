/* Test van de Obsidio-regels (castraObsidio) in certamen/database.rules.proposed.json, met dezelfde kleine regel-interpreter als
   tools/castra-colo-rules-test.js (geen Firebase-emulator). node tools/castra-obsidio-rules-test.js
   Controleer na het publiceren ook in de Console -> Realtime Database -> Regels -> Simulator. */
String.prototype.matches = function(re){ return re.test(String(this)); };   // Firebase-stringmethode
const fs = require("fs"), path = require("path");
// Leest het VOORSTEL (database.rules.proposed.json) zolang de Obsidio-regels nog niet live staan; daarna dezelfde inhoud als database.rules.json.
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "database.rules.proposed.json"), "utf8")).rules;

class Snap {
  constructor(root, p){ this.root = root; this.p = p; }
  node(){ let o = this.root; for(const k of this.p){ if(o==null || typeof o!=="object") return null; o = o[k]; } return o===undefined ? null : o; }
  child(c){ return new Snap(this.root, this.p.concat(String(c).split("/").filter(Boolean))); }
  parent(){ return new Snap(this.root, this.p.slice(0, -1)); }
  val(){ const n = this.node(); return n; }
  exists(){ return this.node()!==null; }
  hasChild(c){ return this.child(c).exists(); }
  hasChildren(l){ const n = this.node(); if(n==null || typeof n!=="object") return false; return l ? l.every(k=>n[k]!==undefined) : Object.keys(n).length>0; }
  isNumber(){ return typeof this.node()==="number"; } isString(){ return typeof this.node()==="string"; } isBoolean(){ return typeof this.node()==="boolean"; }
}
const cache = new Map();
function compile(expr, vars){
  if(typeof expr==="boolean") return ()=>expr;
  const key = expr+"|"+vars.join(",");
  if(!cache.has(key)) cache.set(key, new Function("data","newData","root","now","auth", ...vars, "return ("+expr+");"));
  return cache.get(key);
}
// zoek de regelknoop voor een locatie; geeft {node, vars} of null als er onderweg geen knoop meer is
function ruleAt(segs){
  let node = RULES, vars = {};
  for(const k of segs){
    if(node[k] && typeof node[k]==="object" && !k.startsWith(".")) node = node[k];
    else { const w = Object.keys(node).find(x=>x.startsWith("$")); if(!w) return null; vars[w] = k; node = node[w]; }
  }
  return { node, vars };
}
function evalRule(kind, segs, oldRoot, newRoot, now){
  const r = ruleAt(segs); if(!r || r.node[kind]===undefined) return undefined;
  const names = Object.keys(r.vars), fn = compile(r.node[kind], names);
  try { return !!fn(new Snap(oldRoot, segs), new Snap(newRoot, segs), new Snap(newRoot, []), now, null, ...names.map(n=>r.vars[n])); }
  catch(e){ throw new Error("regel-fout ("+kind+" op /"+segs.join("/")+"): "+e.message); }
}
function setPath(root, segs, v){
  if(!segs.length) return v;
  const out = JSON.parse(JSON.stringify(root||{})); let o = out;
  for(let i = 0; i < segs.length-1; i++){ if(o[segs[i]]==null || typeof o[segs[i]]!=="object") o[segs[i]] = {}; o = o[segs[i]]; }
  if(v===null) delete o[segs[segs.length-1]]; else o[segs[segs.length-1]] = v;
  return out;
}
function* walk(node, segs){ if(node!=null){ yield segs; if(typeof node==="object") for(const k of Object.keys(node)) yield* walk(node[k], segs.concat(k)); } }
// writes: [{path:"a/b", value}] atomisch; geeft {ok, why}
function attempt(db, writes, now, strict){
  let nr = db; writes.forEach(w=>{ nr = setPath(nr, w.path.split("/").filter(Boolean), w.value===undefined ? null : w.value); });
  for(const w of writes){
    const segs = w.path.split("/").filter(Boolean); let granted = false;
    for(let i = 0; i <= segs.length && !granted; i++){ const v = evalRule(".write", segs.slice(0, i), db, nr, now); if(v) granted = true; }
    if(!granted) return { ok:false, why:"geen schrijfrecht op /"+w.path };
    const locs = Array.from(walk(new Snap(nr, segs).node(), segs));                      // de geschreven plek en alles eronder
    if(strict) for(let i = 0; i < segs.length; i++) locs.push(segs.slice(0, i));          // strikt: ook de ouders zelf (niet hun andere kinderen)
    for(const loc of locs){
      const v = evalRule(".validate", loc, db, nr, now);
      if(v===false) return { ok:false, why:"validate faalt op /"+loc.join("/") };
    }
  }
  return { ok:true };
}
let fails = 0, checks = 0; const ok = (c, m)=>{ checks++; if(!c){ fails++; console.log("  FOUT  " + m); } };
const NOW = 1_800_000_000_000, P = "castraObsidio/KLAS1/2026-W52/abc";
const rec = (w, k, extra)=>Object.assign({ n:"Anna", w, k, t:NOW }, extra||{});
console.log("castraObsidio");
let db = {};
let r = attempt(db, [{ path:P, value:rec(12, 80) }], NOW, true); ok(r.ok, "eerste run mag ("+r.why+")"); db = { castraObsidio:{ KLAS1:{ "2026-W52":{ abc:rec(12, 80) } } } };
ok(attempt(db, [{ path:P, value:rec(14, 70) }], NOW, true).ok, "een hogere golf mag");
ok(attempt(db, [{ path:P, value:rec(12, 90) }], NOW, true).ok, "zelfde golf, meer verslagen mag");
ok(!attempt(db, [{ path:P, value:rec(11, 200) }], NOW, true).ok, "een lagere golf mag niet");
ok(!attempt(db, [{ path:P, value:rec(12, 80) }], NOW, true).ok, "precies hetzelfde mag niet (geen verbetering)");
ok(!attempt(db, [{ path:P, value:null }], NOW, true).ok, "wissen mag niet");
ok(!attempt({}, [{ path:P, value:rec(250, 1) }], NOW, true).ok, "golf boven 200 mag niet");
ok(!attempt({}, [{ path:P, value:rec(5, 1, { x:1 }) }], NOW, true).ok, "geen extra velden");
ok(!attempt({}, [{ path:P, value:{ n:"A", w:5, k:1 } }], NOW, true).ok, "t is verplicht");
ok(!attempt({}, [{ path:P, value:rec(5, 1, { n:"x".repeat(41) }) }], NOW, true).ok, "naam hoogstens 40 tekens");
ok(!attempt({}, [{ path:P, value:rec("5", 1) }], NOW, true).ok, "golf moet een getal zijn");
ok(!attempt({}, [{ path:"castraObsidio/KLAS1/week52/abc", value:rec(5, 1) }], NOW, true).ok, "weeknaam moet JJJJ-Wnn zijn");
ok(!attempt({}, [{ path:"castraObsidio/KLAS1/2026-W52", value:{ abc:rec(5,1), def:rec(6,1) } }], NOW, true).ok, "een hele week in één keer schrijven mag niet (alleen per leerling)");
console.log(`\n${checks} controles, ${fails} fouten`); process.exit(fails ? 1 : 0);
