/* ============================================================================
   CASTRA HEROUM — TOWER DEFENCE: VROEG STARTEN LEVERT GOUD OP (weergave en bediening)
   ----------------------------------------------------------------------------
   Zoals "call early" in Kingdom Rush: staan alle vijanden van de golf op het veld, dan verschijnt onder de kaart de knop
   "Voca alam proximam!" met het extra goud erbij (5 + 2 per vijand die nog loopt, max 25). Je krijgt dan meteen ook de
   gewone beloning van de overgeslagen pauze (goud, bevel-energie, herstel van het fort). De kaartkeuze van die pauze schuift
   door naar de volgende pauze (twee kaarten na elkaar); bij de laatste golf is er geen pauze meer en vervalt hij.
   Simulatie: castra-proelium.js (CASTRA_P_EARLY, castraPCallEarly, castraPEarlyDo). Alleen in solo-missies met goud.
   Laadt NA castra-tdvia.js.
   ============================================================================ */
function castraEarlyCss(){
  if(document.getElementById("castraEarlyCss")) return;
  const st = document.createElement("style"); st.id = "castraEarlyCss"; st.textContent = `
#cbEarly{display:inline-flex;align-items:center;gap:6px;min-height:44px;margin:0 6px 6px 0;padding:4px 12px;border-radius:10px;border:2px solid #f4d27a;background:linear-gradient(#5a4426,#3a2c1c);color:#f3e6bd;font-family:Palatino,serif;font-size:15px;cursor:pointer;box-shadow:0 0 10px rgba(244,210,122,.5);animation:cbEarlyPulse 1.4s ease-in-out infinite}
#cbEarly b{color:#ffd76a}#cbEarly small{display:block;font-size:11px;opacity:.85;line-height:1.1}
#cbEarly:disabled{opacity:.5;animation:none;cursor:default}
@keyframes cbEarlyPulse{0%,100%{box-shadow:0 0 6px rgba(244,210,122,.35)}50%{box-shadow:0 0 16px rgba(244,210,122,.85)}}
.cbEarlyEvt{position:absolute;left:50%;top:18%;transform:translateX(-50%);z-index:8;pointer-events:none;padding:8px 18px;border-radius:12px;background:rgba(30,18,8,.86);border:2px solid #d4af37;color:#ffd76a;font-family:Palatino,serif;font-size:22px;font-weight:bold;white-space:nowrap;animation:cbEarlyEvt 2.2s ease-out forwards}
@keyframes cbEarlyEvt{0%{opacity:0;transform:translateX(-50%) scale(.6)}12%{opacity:1;transform:translateX(-50%) scale(1.1)}22%{transform:translateX(-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translateX(-50%) translateY(-20px)}}`;
  document.head.appendChild(st);
}
function castraEarlyOn(B){ return !!(B && typeof castraUpOn==="function" && castraUpOn(B) && B.sim.upOn); }
function castraEarlyCall(){
  const B = CASTRA_B; if(!castraEarlyOn(B) || B.paused || B.finished) return;
  if(castraPCallEarly(B.sim)) castraEarlyRender(true);
}
// De knop staat in het bedieningsblok (#cbCtl); dat wordt soms helemaal opnieuw getekend, dus elke tik nakijken.
function castraEarlyRender(force){
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!castraEarlyOn(B)) return;
  const c = el("cbCtl"); if(!c) return;
  const s = B.sim, ok = castraPEarlyOk(s) && !B.paused, bonus = ok ? castraPEarlyBonus(s) : 0;
  let b = document.getElementById("cbEarly");
  if(!ok){ if(b) b.remove(); return; }
  castraEarlyCss();
  const sig = bonus+"|"+(s.earlyQ?1:0)+"|"+(s.wave+2);
  if(b && b._sig===sig && !force) return;
  if(!b){ b = document.createElement("button"); b.id = "cbEarly"; b.onclick = castraEarlyCall; c.insertAdjacentElement("afterbegin", b); }
  b._sig = sig; b.disabled = !!s.earlyQ;
  b.title = "Start de volgende golf nu al. Je krijgt extra goud, maar slaat de pauze over.";
  b.innerHTML = `⏭️ <span><b>${castraLaHTML("Voca alam proximam!", "Roep de volgende golf!", "early_voca")}</b> (${s.wave+2}/${s.mission.waves.length})<small>Nu starten: +🪙 ${bonus} extra</small></span>`;
}
function castraEarlyEvent(B, ev){
  const wrap = el("cbWrap"); castraEarlyCss();
  if(wrap){ const d = document.createElement("div"); d.className = "cbEarlyEvt"; d.textContent = "⏭️ +🪙 "+ev.bonus; wrap.appendChild(d); setTimeout(()=>d.remove(), 2300); }
  // de kaartkeuze van de overgeslagen pauze schuift door naar de volgende pauze (als die er nog komt)
  const dona = !B.legio && !B.endless && !(B.ed && B.ed.noDona) && !(typeof castraUnlocked==="function" && !castraUnlocked("dona"));
  if(dona && B.offeredFor!==ev.from && ev.wave < B.mission.waves.length-1){ B.donaDebt = (B.donaDebt||0)+1; B.offeredFor = ev.from; }
  B.sel = null; B.ctlSig = null; castraBRenderCtl(); castraBRenderCards(); castraBRenderHud();
}
const _castraPStepEarly0 = castraPStep;
castraPStep = function(sim){
  _castraPStepEarly0.apply(this, arguments);
  const B = (typeof CASTRA_B!=="undefined") ? CASTRA_B : null; if(!B || B.sim!==sim || !sim.upOn) return;
  sim.events.forEach(ev=>{ if(ev.k==="early") castraEarlyEvent(B, ev); });
};
// doorgeschoven kaart: na de gewone kaartkeuze meteen nog een keer kiezen
const _castraBOferEarly0 = castraBOfer;
castraBOfer = function(){
  _castraBOferEarly0.apply(this, arguments);
  const B = CASTRA_B, s = B && B.sim; if(!s || !(B.donaDebt>0)) return;
  if(B.pick || B.trapPlace || B.objPlace || s.over || s.waveActive || s.wave<0 || s.wave >= B.mission.waves.length-1 || B.offeredFor!==s.wave || typeof castraDonaDraw!=="function") return;
  B.donaDebt--; B.pick = castraDonaDraw(B); B.autoT = 0; B.ctlSig = null; castraBRenderCtl();
};
const _castraBDrawUnitsEarly0 = castraBDrawUnits;
castraBDrawUnits = function(){ _castraBDrawUnitsEarly0.apply(this, arguments); castraEarlyRender(false); };
// gevechtsrapport: hoe vaak vroeg gestart en hoeveel goud dat opleverde
if(typeof castraBReportHTML==="function"){
  const _castraBReportHTMLEarly0 = castraBReportHTML;
  castraBReportHTML = function(B){
    const out = _castraBReportHTMLEarly0.apply(this, arguments);
    const st = B && B.sim && B.sim.stat; if(!st || !st.earlyN || typeof out!=="string") return out;
    return out.replace("📊 Gevechtsrapport</h3>", `📊 Gevechtsrapport</h3><div class="note" style="text-align:center">⏭️ ${st.earlyN}× vroeg gestart: +🪙 ${st.early} extra goud</div>`);
  };
}
Object.assign(CASTRA_GLOSS, { "voca":"roep!", "alam":"golf, legerafdeling (4e naamval)", "proximam":"volgende (4e naamval)" });
