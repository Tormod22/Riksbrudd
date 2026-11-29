// HAKK I 3D (29. nov, ut12-hakk3d – brukeren: «Spillet er litt hakkete, fiks det.»)
// (1) SKYGGEPROGRAMMENE HOLDES: three.js (r128) kaster et skyggeprogram når det siste materialet som brukte det, frigjøres. Hver gang
//     et nytt 3D-utsnitt settes inn, frigjøres materialene i det gamle, og det nye utsnittet lager like materialer – målt 30–37 nye
//     programmer per innsetting (scratchpad natt/ut12-hakk3d/maal.js, «nye skyggeprogrammer»). Å lage et program er tregt på
//     grafikkortet (ANGLE/Direct3D på Windows, Safari på iPhone), og det skjer i det første bildet etter byttet. Her får hvert program
//     ett ekstra «bruk» (usedTimes) første gang det sees, så det aldri kastes: neste utsnitt bruker det samme programmet. Høyst
//     HOLD.maks programmer holdes (resten oppfører seg som før), så minnet ikke vokser uten grense.
// (1b) FORVARMING: et par bilder etter at et utsnitt er satt inn, lages programmene for ALT i scenen, også det som ikke vises ennå
//     (regn, snø, gress, blomster, nærskog, våpenet i hånda …) med renderer.compile – målt 21 nye programmer de første sekundene etter
//     at du begynte å gå. Da kommer de i ett bilde rett etter byttet (som uansett er tregt), ikke midt i gangen. Programmer som alt finnes
//     (de fleste etter første gang, takket være (1)), koster nesten ingenting.
// (2) MÅLING per krok (for vakta pipeline/fliser/vakter/ut12-hakk3d.js og for feilsøking): Hakk3d.mål(true) pakker inn hver funksjon i
//     KROKER.ramme3d og KROKER.tegn3d og summerer tiden; Hakk3d.mål(false) setter dem tilbake; Hakk3d.tall() gir { n, sum, maks, kroker }.
// Ingen regler med tall utenom HOLD – Claudes forslag.
(function () {
  'use strict';
  const HOLD = { maks: 220 };
  let holdt = 0, sistLengde = -1;
  const r3 = () => (typeof R3 !== 'undefined' && R3 ? R3 : null);
  // hold alle programmer som finnes nå (kalles hver ramme; billig: bare når lista har endret seg, og ellers hvert 30. bilde)
  let teller = 0;
  function hold(R) {
    if (!Hakk3d.på || !R || !R.renderer) return;
    const P = R.renderer.info && R.renderer.info.programs; if (!P) return;
    if (P.length === sistLengde && (++teller % 30)) return; sistLengde = P.length;
    for (const p of P) if (!p.__holdt && holdt < HOLD.maks) { p.usedTimes++; p.__holdt = true; holdt++; }
  }

  let varm = 0, varmTid = 0;
  function forvarm(R) {
    if (!varm || --varm > 0 || !Hakk3d.forvarm || !R || !R.renderer || !R.scene || !R.cam) return;
    const t = performance.now(); try { R.renderer.compile(R.scene, R.cam); } catch (e) { console.warn('forvarming:', e && e.message || e); }
    varmTid = performance.now() - t;
  }

  // ---------- måling ----------
  const M = { på: false, n: 0, sum: 0, maks: 0, kroker: new Map(), org: null };
  const navnPå = f => { const s = String(f).replace(/\s+/g, ' '); return s.slice(0, 70); };
  function mål(på) {
    if (på === M.på) return; M.på = på;
    if (på) { M.n = 0; M.sum = 0; M.maks = 0; M.startet = false; M.sumBilde = undefined; M.kroker.clear(); M.org = { ramme3d: KROKER.ramme3d.slice(), tegn3d: KROKER.tegn3d.slice() };
      for (const k of ['ramme3d', 'tegn3d']) for (let i = 0; i < KROKER[k].length; i++) { const f = KROKER[k][i]; if (f === rammeMål) continue; const nøkkel = k + ':' + (f.kilde || navnPå(f));
        const w = KROKER[k][i] = function () { const t = performance.now(); try { return f.apply(this, arguments); } finally { const d = performance.now() - t, e = M.kroker.get(nøkkel) || { sum: 0, maks: 0, n: 0 }; e.sum += d; e.n++; if (d > e.maks) e.maks = d; M.kroker.set(nøkkel, e); M.sumBilde += d; } }; w.__org = f; } }
    // tilbake: hver innpakket krok byttes med den opprinnelige; kroker som er lagt til imens, blir stående
    else { for (const k of ['ramme3d', 'tegn3d']) for (let i = 0; i < KROKER[k].length; i++) if (KROKER[k][i].__org) KROKER[k][i] = KROKER[k][i].__org; M.org = null; }
  }
  // først og sist i hver ramme: summen av krokene i ett bilde
  function rammeMål() { if (!M.på) return; if (M.sumBilde !== undefined && M.startet) { M.n++; M.sum += M.sumBilde; if (M.sumBilde > M.maks) M.maks = M.sumBilde; } M.sumBilde = 0; M.startet = true; }
  function tall() { return { n: M.n, snitt: M.n ? M.sum / M.n : 0, maks: M.maks, kroker: [...M.kroker].map(([k, e]) => ({ k, snitt: M.n ? e.sum / M.n : 0, maks: e.maks })).sort((a, b) => b.maks - a.maks) }; }

  // rammeMål først i lista (summerer bildet før), holdet og forvarmingen sist
  KROKER.ramme3d.unshift(rammeMål);
  // (forvarmingen er med vilje tung i ett bilde rett etter et bytte – vakta regner den ikke med i budsjettet per krok)
  KROKER.ramme3d.push(function forvarmKrok(R) { forvarm(R); hold(R); });
  KROKER.sett3d.push(() => { varm = 3; });

  window.Hakk3d = { på: true, forvarm: true, HOLD, mål, tall, holdt: () => holdt, varmTid: () => varmTid, holdNå: R => { sistLengde = -1; hold(R); },
    // for vakta: tving biter (true) eller ett strekk (false) i plantene rundt deg (vegetasjon3d.js); null = etter maskinens fart
    biter: null };
})();
