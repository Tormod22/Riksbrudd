'use strict';
/* Riksbrudd – ÉN FELLES TAKT FOR GRENSESNITTET (29. nov natt, pakke «ut12-takt»).
 *  Problemet (brukeren: «litt hakkete»; målt på telefon med CPU × 4): grensesnittet hadde over hundre egne setInterval-er (hver 100.,
 *  120., 150., 250. … ms). Det ga 200–280 små oppgaver i sekundet ved siden av bildene; mange av dem skrev til siden (samme tekst,
 *  samme klasse) eller leste plassen til elementer (getBoundingClientRect/getComputedStyle) rett etter at en annen hadde skrevet –
 *  og da må nettleseren regne ut stil og oppsett på nytt hver gang.
 *  Løsningen:
 *   1. ÉN takt: Takt.hver(ms, fn, valg) legger jobben i én felles plan. Alle jobbene står på samme rutenett (tiden delt på ms), så de
 *      som har forfall samtidig, kjøres i SAMME oppgave – høyst én oppgave per 50 ms i stedet for én per jobb.
 *   2. Først les, så skriv: en jobb kan ha valg.les (leser plassen/stilen) – i en takt kjøres alle les-delene før alle skriv-delene,
 *      så siden regnes ut høyst én gang per takt.
 *   3. Hopper over det som ikke synes: skjult fane (document.hidden) hopper over alt som ikke har valg.skjult; valg.når = () => bool
 *      hopper over jobben når den er false (lukket panel, 2D/3D, ikke telefon …). valg.iPause = false hopper over den i pausen.
 *   4. Budsjett: blir det for mye i én takt (målt tid per jobb), venter resten til neste takt (de mest forsinkede går først).
 *   5. Skriv bare når noe er endret: Takt.tekst/klasse/skjul/attr/stil/html skriver bare når verdien er en annen enn den som står der.
 *  En feil i en jobb meldes som før (som fra en setInterval: synes på skjermen og i testene), men stopper ikke de andre.
 *  Reglene (planleggeren) er uten DOM: pipeline/fliser/test_takt.js. window.Takt.
 *  Telling for vakta (pipeline/fliser/vakter/ut12-takt.js): Takt.tell teller hvor mange tidtakere (setTimeout/setInterval) og bilder
 *  (requestAnimationFrame) som faktisk går, uansett hvem som laget dem.
 */
(function (rot) {
  // Claudes forslag: rutenettet (ms; ingen jobb oftere enn dette), tidsbudsjettet per takt (ms) og hvor tungt en ny måling teller i
  // snittet for en jobb (glidende snitt), og hvor forsinket (ms, og minst to perioder) en jobb må være før den går uansett budsjett
  const REGLER = { grunn: 50, budsjett: 8, vekt: .2, sen: 400 };

  // lag(R, klokke): en planlegger uten DOM. klokke() gir tiden i ms.
  function lag(R0 = REGLER, klokke = () => Date.now(), meld = null) {
    const R = { ...REGLER, ...R0 }, jobber = []; let nr = 0;
    const rut = ms => Math.max(R.grunn, Math.round((+ms || 0) / R.grunn) * R.grunn);
    // neste plass på rutenettet etter t (jobber med samme ms – og ms som går opp i hverandre – faller på samme tid)
    const etter = (t, ms) => (Math.floor(t / ms) + 1) * ms;
    function hver(ms, fn, valg = {}) {
      if (fn && typeof fn === 'object') { valg = { ...fn, ...valg }; fn = fn.skriv; }
      // valg.leser: jobben bare leser (plass/stil) og skriver ingenting i siden – den kjøres sammen med les-delene, før alle skrivingene
      if (valg.leser && fn) { valg = { ...valg, les: fn }; fn = null; }
      const j = { id: ++nr, ms: rut(ms), skriv: fn || null, les: valg.les || null, når: valg.når || null, skjult: !!valg.skjult, iPause: valg.iPause !== false,
        navn: valg.navn || '', neste: etter(klokke(), rut(ms)), n: 0, hoppet: 0, tid: 0, kost: 0, maks: 0, feil: 0 };
      jobber.push(j); return j.id;
    }
    function stopp(id) { const i = jobber.findIndex(j => j.id === id); if (i >= 0) jobber.splice(i, 1); }
    // når neste jobb har forfall (ms), eller Infinity
    function neste() { let t = Infinity; for (const j of jobber) if (j.neste < t) t = j.neste; return t; }
    // forfalt(nå, tilstand { skjult, pause }): jobbene som skal kjøres nå (de mest forsinkede først, innenfor budsjettet). Jobber
    // som hoppes over (skjult fane, når() = false, pause), får neste plass på rutenettet.
    function forfalt(nå, T = {}) {
      const klare = [];
      for (const j of jobber) { if (j.neste > nå) continue;
        if ((T.skjult && !j.skjult) || (T.pause && !j.iPause)) { j.hoppet++; j.neste = etter(nå, j.ms); continue; }
        if (j.når) { let v = true; try { v = !!j.når(); } catch (e) { v = false; } if (!v) { j.hoppet++; j.neste = etter(nå, j.ms); continue; } }
        klare.push(j); }
      klare.sort((a, b) => (a.neste - b.neste) || (a.id - b.id));
      const ut = []; let sum = 0;
      // (en jobb som alt er forsinket med to perioder og minst R.sen ms, venter ikke – når bildene er trege, kommer taktene sjelden, og
      // da skulle grensesnittet ellers henge etter med flere takter)
      for (const j of klare) { if (ut.length && sum + j.kost > R.budsjett && nå - j.neste < Math.max(2 * j.ms, R.sen)) break; ut.push(j); sum += j.kost; }
      return ut;
    }
    // kjør(liste): først alle les-delene, så alle skriv-delene (hver for seg i try – én feil stopper ikke de andre)
    function kjør(liste, nå = klokke()) {
      const lest = new Map(), start = new Map();
      for (const j of liste) { const t0 = klokke(); start.set(j, 0); if (j.les) { try { lest.set(j, j.les()); } catch (e) { j.feil++; j.sisteFeil = e; lest.set(j, undefined); if (meld) meld(e); } } start.set(j, klokke() - t0); }
      for (const j of liste) { const t0 = klokke(); if (j.skriv) { try { j.skriv(lest.get(j)); } catch (e) { j.feil++; j.sisteFeil = e; if (meld) meld(e); } }
        const d = start.get(j) + (klokke() - t0); j.n++; j.tid += d; if (d > j.maks) j.maks = d; j.kost = j.n === 1 ? d : j.kost * (1 - R.vekt) + d * R.vekt;
        j.neste = etter(Math.max(nå, j.neste), j.ms); }
      return liste.length;
    }
    function steg(nå = klokke(), T = {}) { const l = forfalt(nå, T); return l.length ? kjør(l, nå) : 0; }
    const tall = () => jobber.map(j => ({ id: j.id, navn: j.navn, ms: j.ms, n: j.n, hoppet: j.hoppet, tid: Math.round(j.tid * 10) / 10, maks: Math.round(j.maks * 10) / 10, feil: j.feil }));
    return { R, jobber, hver, stopp, neste, forfalt, kjør, steg, tall };
  }

  // skriv bare når noe er endret (null/undefined-element: gjør ingenting). Gir true når det ble skrevet.
  const skrevet = { n: 0 };
  const tekst = (e, t) => { if (!e) return false; t = t == null ? '' : String(t); if (e.textContent === t) return false; e.textContent = t; skrevet.n++; return true; };
  const klasse = (e, k, på) => { if (!e) return false; på = !!på; if (e.classList.contains(k) === på) return false; e.classList.toggle(k, på); skrevet.n++; return true; };
  const skjul = (e, h) => { if (!e) return false; h = !!h; if (e.hidden === h) return false; e.hidden = h; skrevet.n++; return true; };
  const attr = (e, k, v) => { if (!e) return false; if (v == null) { if (!e.hasAttribute(k)) return false; e.removeAttribute(k); skrevet.n++; return true; } v = String(v); if (e.getAttribute(k) === v) return false; e.setAttribute(k, v); skrevet.n++; return true; };
  const stil = (e, k, v) => { if (!e) return false; v = v == null ? '' : String(v); if (e.style[k] === v) return false; e.style[k] = v; skrevet.n++; return true; };
  // innerHTML: sammenlignes med det som sist ble satt herfra (nettleseren kan skrive HTML-en litt om)
  const html = (e, h) => { if (!e) return false; h = String(h); if (e.__taktHtml === h && e.innerHTML.length) return false; e.__taktHtml = h; e.innerHTML = h; skrevet.n++; return true; };

  const api = { REGLER, lag, tekst, klasse, skjul, attr, stil, html, skrevet };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  rot.Takt = api;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // ---------- i nettleseren ----------
  // telling av alle tidtakere og bilder (for vakta og «Mål hakk»): tidtakere = setTimeout/setInterval som går (taktene her også), bilder = rAF-kall.
  // Lagt rundt de innebygde én gang; kostnaden er ett tall som økes. kilde = true (bare vakta) husker også hvor tidtakeren ble laget.
  const tell = api.tell = { tidtakere: 0, bilder: 0, takter: 0, kilde: false, kilder: new Map() };
  const st0 = window.setTimeout, si0 = window.setInterval, raf0 = window.requestAnimationFrame;
  const sted = () => { const s = String(new Error().stack || '').split('\n'); for (let i = 1; i < s.length; i++) { const m = s[i].match(/\/dovre-fliser\/([^?:)]*)(?:\?[^:]*)?:(\d+)/); if (m && !/takt\.js/.test(m[1])) return (m[1] || 'index.html') + ':' + m[2]; } return '?'; };
  const merk = k => { tell.kilder.set(k, (tell.kilder.get(k) || 0) + 1); };
  try {
    window.setTimeout = function (f, ms, ...a) { if (typeof f !== 'function') return st0.call(window, f, ms, ...a); const k = tell.kilde ? 'timeout ' + sted() : null;
      return st0.call(window, function () { tell.tidtakere++; if (k) merk(k); return f.apply(this, arguments); }, ms, ...a); };
    window.setInterval = function (f, ms, ...a) { if (typeof f !== 'function') return si0.call(window, f, ms, ...a); const fe = new Error(); let k = null;
      return si0.call(window, function () { tell.tidtakere++; if (tell.kilde) { if (!k) { const s = String(fe.stack || '').split('\n').slice(2).join('\n').match(/\/dovre-fliser\/([^?:)]*)(?:\?[^:]*)?:(\d+)/); k = 'interval ' + (s ? (s[1] || 'index.html') + ':' + s[2] : '?') + ' /' + ms; } merk(k); } return f.apply(this, arguments); }, ms, ...a); };
    window.requestAnimationFrame = function (f) { if (typeof f !== 'function') return raf0.call(window, f); return raf0.call(window, function (t) { tell.bilder++; return f(t); }); };
  } catch (e) { /* lar de innebygde være */ }

  const P = lag(REGLER, () => performance.now(), e => st0.call(window, () => { throw e; }, 0)); api.plan = P;
  let venter = 0, når0 = Infinity;
  const pause = () => typeof tempo !== 'undefined' && tempo === 0;
  // (tidtakeren kan gå et lite øyeblikk før planlagt tid – da regnes den planlagte tiden som nådd, ellers ble det en tom ekstra takt)
  function tikk() { const plan = når0; venter = 0; når0 = Infinity; tell.takter++; tell.tidtakere++;
    try { P.steg(Math.max(performance.now(), isFinite(plan) ? plan : 0), { skjult: document.hidden, pause: pause() }); } catch (e) { /* neste takt */ }
    planlegg(); }
  function planlegg() { const t = P.neste(); if (!isFinite(t)) return; if (venter && t >= når0) return; if (venter) clearTimeout(venter);
    når0 = t; venter = st0.call(window, tikk, Math.max(0, t - performance.now())); }
  // hver(ms, fn, { les, når, skjult, iPause, navn }) – fn får det les() ga. Gir en id (Takt.stopp(id)).
  api.hver = (ms, fn, valg) => { valg = valg || {}; if (!valg.navn) valg = { ...valg, navn: sted() }; const id = P.hver(ms, fn, valg); planlegg(); return id; };
  // intervall(fn, ms, valg): som setInterval(fn, ms), men i den felles takten (går også i skjult fane, som før) – for de enkle
  // setInterval-ene i modulene (byttet ut 29. nov). Gir en id (Takt.stopp(id)).
  api.intervall = (fn, ms, valg) => api.hver(ms, fn, { skjult: true, ...(valg || {}) });
  api.stopp = id => P.stopp(id);
  api.tall = () => P.tall();
  api.neste = () => P.neste();
  // for vakta: kjør alle jobbene som har forfall nå (som en takt)
  api.kjørNå = () => P.steg(performance.now(), { skjult: false, pause: pause() });
})(typeof globalThis !== 'undefined' ? globalThis : this);
