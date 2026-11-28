// Test for bransjene gass, kraft, verft, bryggeri og kjemi (ut11-bransjer, 28. nov): maskinene i spill/produksjon.js, varene i spill/bransjer.js,
// industribyggene i spill/fabrikkbygg.js (bransje -> maskin) og delene i byggesettet (spill/byggesett.js).
// Kjør: node pipeline/fliser/test_bransjer.js
'use strict';
const path = require('path');
const SP = path.join(__dirname, '../../site/dovre-fliser/spill');
const Leir = require(SP + '/leir.js'); globalThis.Leir = Leir;
const BS = require(SP + '/byggesett.js'), PR = require(SP + '/produksjon.js'), FB = require(SP + '/fabrikkbygg.js'), BR = require(SP + '/bransjer.js');
const I = require(SP + '/industri.js'), M = require(SP + '/maskiner.js'), Ting = require(SP + '/ting.js'), VL = require(SP + '/varelager.js');
let feil = 0; const ok = (v, t) => { console.log((v ? 'ok   ' : 'FEIL ') + t); if (!v) feil++; };
const nær = (a, b, e = 1e-6) => Math.abs(a - b) < e;
FB.registrer(Leir);

// 1) hver av de fem bransjene har en maskin i fabrikkbygg-tabellen, og maskinen har regler, navn og møbel i hallen
const BRANSJE = { 4: 'gassanlegg', 9: 'verft', 10: 'kraftstasjon', 13: 'bryggeri', 14: 'kjemianlegg' };
for (const [ind, mt] of Object.entries(BRANSJE)) {
  ok(FB.kan(+ind) && FB.MASKINER[ind][0] === mt && !FB.UTEN[ind], `${I.navn(+ind)} -> ${mt} (kan tas i bruk som fabrikk)`);
  ok(PR.REGLER.maskiner[mt] && PR.REGLER.rekkefølge.includes(mt) && FB.NAVN[mt] && BR.MASKINER[mt] === +ind, `${mt}: regler, rekkefølge og navn`);
  const rolle = Object.values(I.IND[ind] || {}).find(v => typeof v === 'string' && M.LINJER[v]);
  const linje = rolle ? [].concat(...M.LINJER[rolle].map(q => Array.isArray(q) ? q : [String(q).replace('?', '')])) : [];
  ok(FB.MØBEL[mt].some(t => linje.includes(t)), `${mt} står ved et møbel som finnes i hallen (${rolle}: ${FB.MØBEL[mt].filter(t => linje.includes(t)).join(', ')})`);
  ok(M.LIV[FB.typeFor(mt)], `${FB.typeFor(mt)} har bevegelige deler`);
  ok(PR.oppskrift(mt).length > 10 && !/fjellet/.test(PR.oppskrift(mt)), `oppskrift: ${PR.oppskrift(mt)}`);
}
ok(FB.kanTa({ ind: 13, avstand: 400 }).ok && FB.kanTa({ ind: 10, avstand: 400 }).ok, 'bryggeri og kraftbygg kan tas over');

// 2) én time i full drift gir det den skal; uten råvare står den
const R1 = { gassanlegg: [{ olje: 5 }, 'propan', .1], verft: [{ tre: 5, stål: 5 }, 'båt', .015], bryggeri: [{ korn: 5 }, 'øl', .75], kjemianlegg: [{ olje: 5 }, 'medisin', .6] };
for (const [mt, [inn, ut, m]] of Object.entries(R1)) {
  const L = Leir.ny(), b = FB.lagBygg({ ind: BR.MASKINER[mt], areal: 900, møbler: [], c: [0, 0], hus: 1, id0: 1, straks: true })[0]; L.bygg.push(b); Object.assign(L.lager, inn);
  const s = PR.steg(PR.ny(), L, 60, { kraft: 9 }).status[b.id];
  ok(s && s.går && nær(L.lager[ut], m, 1e-6), `${mt}: én time gir ${L.lager[ut]} ${ut} (${s && s.tekst})`);
  const L2 = Leir.ny(); const b2 = Object.assign({}, b); L2.bygg.push(b2); const s2 = PR.steg(PR.ny(), L2, 60, { kraft: 9 }).status[b2.id];
  ok(s2 && !s2.går && s2.grunn === 'tom' && /tom for/.test(s2.tekst), `${mt} uten råvare: «${s2 && s2.tekst}»`);
}
// kraftstasjonen: strøm uten brensel, ingen varme, men folk trengs
{ const L = Leir.ny(), b = FB.lagBygg({ ind: 10, areal: 900, møbler: [], c: [0, 0], hus: 1, id0: 1, straks: true })[0]; L.bygg.push(b);
  const r = PR.steg(PR.ny(), L, 60, { kraft: 2 }); ok(r.kw === 60 && r.varme === 0 && r.status[b.id].går, `kraftstasjonen gir ${r.kw} kW og ${r.varme} varme`);
  const r0 = PR.steg(PR.ny(), L, 60, { kraft: 0 }); ok(r0.kw === 0 && r0.status[b.id].grunn === 'folk', 'uten folk: ingen strøm');
  ok(PR.merke('kraftstasjon', r.status[b.id]) === '60 kW', 'merket i kartet: ' + PR.merke('kraftstasjon', r.status[b.id])); }
ok(PR.merke('verft', { går: true, drift: 1 }) === '0,02 stk./t' || PR.merke('verft', { går: true, drift: 1 }) === '0,01 stk./t', 'verftets merke: ' + PR.merke('verft', { går: true, drift: 1 }));

// 3) varene: priser, lager og ting
for (const v of Object.keys(BR.VARER)) ok(Leir.MATERIALER[v] && Leir.MATERIALER[v].pris > 0 && Leir.MATERIALER[v].kjede && PR.VARENAVN[v] && VL.REGLER.enhet[v] && VL.REGLER.ute.blokk[v], `${v}: pris, navn, enhet i varelageret`);
ok(Ting.TING[BR.REGLER.øl.ting] && Ting.TING[BR.REGLER.medisin.ting] && Ting.TING.smertestillende.h, 'tingene øl og smertestillende finnes i katalogen');
// varelageret: enhetene stemmer med tallet for de nye varene
{ const L = Leir.ny(); Object.assign(L.lager, { propan: 1.3, øl: 45, medisin: 12, båt: 2 }); const V = VL.ny(); VL.avstem(Leir, L, V);
  const sum = v => V.e.filter(u => u.v === v).reduce((s, u) => s + u.m, 0);
  ok(['propan', 'øl', 'medisin', 'båt'].every(v => nær(sum(v), L.lager[v], 1e-6)), `varelageret har enhetene (${['propan', 'øl', 'medisin', 'båt'].map(v => v + ' ' + sum(v)).join(', ')})`); }

// 4) propan på tanken: 1 t = 100 l, bare det som får plass
{ const L = { lager: { propan: .5 }, drivstoff: 180 }; const r = BR.propanTilTank(L, 200);
  ok(nær(r.liter, 20) && nær(r.tonn, .2) && nær(L.lager.propan, .3) && nær(L.drivstoff, 200), `propan: ${r.liter} l på tanken, ${L.lager.propan} t igjen`);
  const r2 = BR.propanTilTank(L, 200); ok(r2.liter === 0 && nær(L.lager.propan, .3), 'full tank: propanen blir i lageret'); }
// 5) øl og medisin i hyllene: så mye leiren trenger, høyst det som finnes og det folkene bærer
{ const a = BR.tilHylla('øl', { iLager: 10, iHylla: 0, personer: 10 }); ok(a.kasser === 2 && a.ting === 48, `øl til 10 personer: ${a.kasser} kasser (${a.ting} bokser)`);
  ok(BR.tilHylla('øl', { iLager: 10, iHylla: 30, personer: 10 }).kasser === 0, 'nok øl i hyllene: ingenting flyttes');
  ok(BR.tilHylla('øl', { iLager: .6, iHylla: 0, personer: 10 }).kasser === 0, 'under én kasse i lageret: ingenting');
  ok(BR.tilHylla('øl', { iLager: 50, iHylla: 0, personer: 300, timer: .1 }).kasser === 1, 'folkene bærer høyst noen kasser om gangen');
  const m = BR.tilHylla('medisin', { iLager: 3, iHylla: 0, personer: 2 }); ok(m.kasser === 1 && m.ting === 20, `medisin: minst ${BR.REGLER.medisin.minst} esker selv i en liten leir (${m.ting})`); }
// 6) sjarken fra verftet
{ const L = { lager: { båt: 1.4 } }; ok(nær(BR.påBåt(L), .4) && BR.taBåt(L) && nær(L.lager.båt, .4) && !BR.taBåt(L), 'sjøsetting tar én ferdig sjark, ikke en halvferdig'); }
// 7) råvarene: olje og korn når leiren mangler raffineri/mølle
{ const L = Leir.ny(); L.bygg.push(...FB.lagBygg({ ind: 4, areal: 300, møbler: [], c: [0, 0], hus: 1, id0: 1, straks: true }));
  ok(BR.trengerOlje(Leir, L) && !BR.trengerKorn(Leir, L), 'gassanlegg uten raffineri trenger olje fra basen');
  L.bygg.push({ id: 50, type: 'raffineri', x: 0, y: 0, igjen: 0, hp: 1 }); ok(!BR.trengerOlje(Leir, L), 'med raffineri henter kjedene oljen');
  const L2 = Leir.ny(); L2.bygg.push({ id: 7, type: 'bs_bryggekjele_1', x: 0, y: 0, igjen: 0, hp: 1 }); ok(BR.trengerKorn(Leir, L2), 'bryggekjelen i byggesettet trenger korn'); }

// 8) delene i byggesettet: maskiner med samme regler, modell og liv
const DELER = { bs_kompressor: 'gassanlegg', bs_bryggekjele: 'bryggeri', bs_reaktor: 'kjemianlegg' };
for (const [d, mt] of Object.entries(DELER)) { const B = Leir.BYGG[d + '_1'];
  ok(BS.NYE[d] && B && B.maskinType === mt && PR.erMaskin(d + '_1') && PR.REGLER.maskiner[d + '_1'] === PR.REGLER.maskiner[mt], `${d}: del i byggesettet som går som ${mt}`);
  ok(BS.MASKINFANE.includes(d) && M.FABRIKK[d] && M.MODELLER[M.FABRIKK[d]] && M.LIV[d], `${d}: i fanen Maskiner, med modell og liv`); }

// 9) balansen: hver arbeider tjener omtrent som på saga (netto verdi per folk-time, MATERIALER-prisene; propan = diesel på tanken)
const pris = v => (v === 'diesel' ? Leir.DRIVSTOFF.prisPerLiter : (Leir.MATERIALER[v] || {}).pris || 0);
const netto = mt => { const R = PR.REGLER.maskiner[mt]; if (R.gir) return R.gir * Leir.DRIVSTOFF.literPerKWt * Leir.DRIVSTOFF.prisPerLiter * .25;
  return (Object.entries(R.ut).reduce((s, [v, m]) => s + m * pris(v), 0) - Object.entries(R.inn[0]).reduce((s, [v, m]) => s + m * pris(v), 0)) / R.folk; };
const sag = netto('sagbruk'), raff = netto('raffineri');
for (const mt of Object.keys(BR.MASKINER)) { const n = netto(mt); ok(n > sag * .5 && n <= Math.max(raff, sag * 6), `${mt}: ${Math.round(n)} kr per arbeider i timen (saga ${Math.round(sag)}, raffineriet ${Math.round(raff)})`); }
ok(nær(Leir.MATERIALER.propan.pris, BR.REGLER.propan.liter * Leir.DRIVSTOFF.prisPerLiter), 'prisen på propan = like mye diesel');
{ const Sjo = require(SP + '/sjo.js'); ok(Leir.MATERIALER.båt.pris >= Sjo.TYPER[BR.REGLER.båt.type].pris, 'en sjark kjøpt i lageret er ikke billigere enn en ny sjark (ellers: kjøp billig og sjøsett)'); }

console.log(feil ? feil + ' FEIL' : 'alle testene for bransjene er ok'); process.exit(feil ? 1 : 0);
