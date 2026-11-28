/* BRANSJER – visningen (28. nov, ut11-bransjer). Reglene: spill/bransjer.js (varene), spill/produksjon.js (maskinene), spill/fabrikkbygg.js
 * (industribygg -> maskin). window.BransjeSpill. Lastes rett etter bransjer.js (etter fabrikkbygg-visning.js).
 *  - KROKER.sim: propanen fra gassanlegget på leirens tank (aggregatene går på den), øl og medisin inn i hyllene (tinglageret) så langt leiren
 *    trenger det, olje fra basen til gassanlegget/kjemianlegget og korn fra byene til bryggeriet når leiren ikke har raffineri/mølle
 *    (det som skjer av seg selv – olje og korn – bare når !navigator.webdriver || BransjeSpill.test; varene som leiren alt har laget, flyttes alltid).
 *  - SJØSETTING: kjøper du en sjark ved en kai og har en ferdig sjark fra verftet, tar kjøpet båten fra lageret i stedet for pengene (Sjo.kjøp).
 *  - Leir-menyen, fanen Lager: «Bransjene» – det maskinene har laget og hva det brukes til.
 *  - Ikonene for de nye delene i byggesettet (bs_kompressor, bs_bryggekjele, bs_reaktor) og strømprioriteten.
 * Alle tall er Claudes forslag (Bransjer.REGLER).
 */
(function () {
  'use strict';
  if (typeof document === 'undefined' || !window.Bransjer || !window.Leir || !window.Produksjon) return;
  const B = window.Bransjer, LB = window.Leir, K = window.Kjeder;
  const api = { test: false }, auto = () => !navigator.webdriver || api.test;
  const L = () => (window.LeirSpill && LeirSpill.tilstand ? LeirSpill.tilstand() : null);
  const nf = (v, d = 1) => (Math.round((v || 0) * 10 ** d) / 10 ** d).toString().replace('.', ',');
  const årstid = () => (window.VAER && VAER.årstid) || 'sommer';
  const sist = { propan: 0, liter: 0, øl: 0, medisin: 0, olje: 0, korn: 0, båt: 0 }, meldt = {};
  const melde = (k, tekst) => { if (meldt[k]) return; meldt[k] = true; if (typeof logg === 'function') logg(tekst); };

  // strømprioriteten: delene i byggesettet og fabrikkbyggene etter de andre maskinene
  if (Array.isArray(LB.PRIORITET)) for (const t of ['bs_kompressor_1', 'bs_bryggekjele_1', 'bs_reaktor_1']) if (!LB.PRIORITET.includes(t)) LB.PRIORITET.push(t);

  // byene dere har handel eller medlemskap med (som i kjeder-visning.js)
  function handelsByer() {
    const S = window.ByavtaleSpill && ByavtaleSpill.tilstand ? ByavtaleSpill.tilstand() : null; if (!S || !S.byer) return 0;
    return Object.values(S.byer).filter(b => b && b.avtale && (b.avtale.trinn === 'handel' || b.avtale.trinn === 'medlem')).length;
  }
  // tingene i hyllene: hvor mange av tingen leiren har nå, og legg inn n
  const TL = () => window.Tinglager, TS = () => (window.TinglagerSpill && TinglagerSpill.klar && TinglagerSpill.klar() ? TinglagerSpill : null);
  function iHylla(id) { const S = TS(); if (!S || !TL()) return 0; const T = S.T(); return T ? TL().antall(T, id) : 0; }
  function tilHylla(id, n) { const S = TS(); if (!S || !TL()) return 0; const T = S.T(); if (!T) return 0; const r = TL().legg(T, S.plasser(), id, n, 0); if (S.lagre) S.lagre(); return (r || []).reduce((s, q) => s + (q.n || 0), 0); }
  const personer = () => { try { return window.FolkSpill && FolkSpill.tilstand ? FolkSpill.tilstand().personer.length : 0; } catch (e) { return 0; } };

  function simSteg(dt) {
    const l = L(); if (!l || !(dt > 0) || !l.lager) return;
    // propanen koster like mye som dieselen den erstatter (markedet flytter dieselprisen) – ellers kunne du kjøpe billig propan og fylle tanken
    if (LB.MATERIALER.propan && LB.DRIVSTOFF) LB.MATERIALER.propan.pris = Math.round(B.REGLER.propan.liter * LB.DRIVSTOFF.prisPerLiter);
    // propan på tanken (aggregatene går på den)
    if ((l.lager.propan || 0) > 1e-6 && LB.kapasitet) { const r = B.propanTilTank(l, LB.kapasitet(l)); if (r.liter > 0) { sist.propan += r.tonn; sist.liter += r.liter;
      melde('propan', `Propanen fra gassanlegget fyrer aggregatene: ${nf(r.liter, 0)} l på tanken (1 t propan = ${B.REGLER.propan.liter} l diesel).`); } }
    // øl og medisin inn i hyllene så langt leiren trenger det (folkene bærer noen kasser i timen)
    for (const v of ['øl', 'medisin']) { const R = B.REGLER[v]; if (!((l.lager[v] || 0) >= 1)) continue;
      const q = B.tilHylla(v, { iLager: l.lager[v], iHylla: iHylla(R.ting), personer: personer(), timer: dt / 60 }); if (!q.kasser) continue;
      const lagt = tilHylla(R.ting, q.ting); if (!(lagt > 0)) continue; const kasser = Math.min(q.kasser, Math.ceil(lagt / R.perKasse));
      l.lager[v] = Math.max(0, l.lager[v] - kasser); sist[v] += kasser;
      melde(v, v === 'øl' ? `Ølet fra bryggeriet står i hyllene (${lagt} bokser) – det løfter moralen. Resten kan selges i Leir → Lager.`
        : `Medisinen fra kjemianlegget står i hyllene (${lagt} esker smertestillende) – de syke blir fortere friske.`); }
    if (!auto()) return;
    // olje fra basen til gassanlegget og kjemianlegget når leiren ikke har raffineri (da gjør kjeder-visning.js det)
    if (K && B.trengerOlje(LB, l)) { const Bs = window.OLJE && OLJE.BASER && OLJE.BASER[0];
      if (Bs) { const t = K.oljeTilLeir(Bs.beholdning, l.lager.olje, LB.lagerplass(l) - (l.lager.olje || 0)); if (t > .01) { Bs.beholdning -= t; l.lager.olje = (l.lager.olje || 0) + t; sist.olje += t; } } }
    // korn fra byene dere handler med til bryggeriet når leiren ikke har mølle – betales med en gang
    if (K && B.trengerKorn(LB, l)) { const k = K.korn(handelsByer(), dt / 60, l.lager.korn, årstid());
      if (k.tonn > 1e-6 && window.OppstartSpill && OppstartSpill.betal(k.kr)) { LB.leggInn(l, 'korn', k.tonn); sist.korn += k.tonn; } }
  }
  if (typeof KROKER !== 'undefined') KROKER.sim.push(simSteg);

  // ---------- sjøsetting: en ferdig sjark fra verftet i stedet for pengene ----------
  (function pakkSjo(n) {
    const SJ = window.Sjo; if (!SJ || !SJ.kjøp) { if (n < 40) setTimeout(() => pakkSjo(n + 1), 500); return; } if (SJ.kjøp.verft) return;
    const k0 = SJ.kjøp;
    SJ.kjøp = function (S, type, kai, betal) {
      const l = L(), T = SJ.TYPER && SJ.TYPER[type];
      if (type !== B.REGLER.båt.type || !l || !T || !((l.lager.båt || 0) >= B.REGLER.båt.perStk)) return k0.apply(this, arguments);
      let tatt = false;
      const r = k0.call(this, S, type, kai, kr => (kr === T.pris && B.taBåt(l) ? (tatt = true) : betal(kr)));
      if (tatt && r && !r.feil) { sist.båt++;
        if (typeof logg === 'function') logg(`Sjarken fra verftet er sjøsatt ved ${(kai && kai.navn) || 'kaia'} – kjøpet kostet ingen penger.`); }
      return r;
    };
    SJ.kjøp.verft = true;
  })(0);

  // ---------- Leir-menyen (fanen Lager): bransjene ----------
  (window.LEIR_MENY = window.LEIR_MENY || []).push((hode, { el }) => {
    const l = L(); if (!l) return; const har = Object.keys(B.MASKINER).filter(mt => B.finnes(LB, l, mt)); if (!har.length) return;
    hode.append(el('h3', { 'data-fane': 'lager' }, 'Bransjene'));
    const ul = el('div', { klasse: 'rolig', id: 'bransjeliste', style: 'font-size:13px; line-height:1.3' });
    for (const mt of har) {
      const v = Object.keys(B.VARER).find(k => B.VARER[k] === mt), M = Produksjon.REGLER.maskiner[mt];
      const navn = (window.Fabrikkbygg && Fabrikkbygg.NAVN[mt]) || mt;
      let linje;
      if (mt === 'kraftstasjon') linje = `${navn}: ${M.gir} kW – ${B.BRUK.kraft}`;
      else { const MA = LB.MATERIALER[v] || {}, n = l.lager[v] || 0; linje = `${navn}: ${nf(n, n < 10 ? 2 : 0)} ${MA.enhet || ''} ${(MA.navn || v).toLowerCase()} i lageret – ${B.BRUK[v]}`;
        if (v === 'båt') linje += ` (neste sjark ${Math.round(B.påBåt(l) * 100)} % ferdig)`; }
      ul.append(el('p', { 'data-bransje': mt, style: 'margin:3px 0' }, linje));
    }
    hode.append(ul);
  });

  // ---------- ikonene for de nye delene i byggesettet ----------
  const IKON = { gass: "<path d='M9 3h6v3H9z'/><rect x='7' y='6' width='10' height='15' rx='4'/><path d='M10 12h4'/>",
    brygg: "<path d='M6 8h12l-1 12H7z'/><path d='M6 8c0-3 3-4 6-4s6 1 6 4'/><path d='M18 11h2v5h-2'/>",
    kjemi: "<path d='M10 3v6l-5 10a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2l-5-10V3'/><path d='M9 3h6M7.5 15h9'/>" };
  const IKONBYGG = {}; for (const [d, n] of [['bs_kompressor', 'gass'], ['bs_bryggekjele', 'brygg'], ['bs_reaktor', 'kjemi']]) { IKONBYGG[d] = n; IKONBYGG[d + '_1'] = n; }
  (function ikoner(n) { if (window.Ikoner && Ikoner.legg) Ikoner.legg(IKON, IKONBYGG); else if (n < 40) setTimeout(() => ikoner(n + 1), 500); })(0);

  Object.assign(api, { sist: () => Object.assign({}, sist), steg: simSteg, iHylla, handelsByer, nullstill: () => { for (const k of Object.keys(sist)) sist[k] = 0; for (const k of Object.keys(meldt)) delete meldt[k]; } });
  window.BransjeSpill = api;
})();
