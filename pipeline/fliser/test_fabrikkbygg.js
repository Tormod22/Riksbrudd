// Test for spill/fabrikkbygg.js (ta et industribygg i kartet i bruk som fabrikk, ut10-fabrikkbygg). Kjør: node pipeline/fliser/test_fabrikkbygg.js
'use strict';
const path = require('path');
const SP = path.join(__dirname, '../../site/dovre-fliser/spill');
const Leir = require(SP + '/leir.js'); globalThis.Leir = Leir;
const PR = require(SP + '/produksjon.js'); globalThis.Produksjon = PR;
const FB = require(SP + '/fabrikkbygg.js'), I = require(SP + '/industri.js'), BR = require(SP + '/baering.js');
let feil = 0; const ok = (v, t) => { console.log((v ? 'ok   ' : 'FEIL ') + t); if (!v) feil++; };
const nær = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// 1) typene: alle maskiner i MASKINER finnes som fabrikkbygg i Leir.BYGG og som regler i produksjon.js
ok(FB.registrer(Leir), 'registrer(Leir)');
for (const [ind, ms] of Object.entries(FB.MASKINER)) for (const mt of ms) { const B = Leir.BYGG[FB.typeFor(mt)];
  ok(B && B.del && B.maskin && B.maskinType === mt && PR.REGLER.maskiner[mt] && B.kw === -PR.REGLER.maskiner[mt].kw, `${I.navn(+ind)}: ${FB.typeFor(mt)} er en maskin (${B && B.kw} kW)`); }
// bransjene uten regel: forklart, og ingen bransje er glemt
ok(I.ALLE.every(t => FB.MASKINER[t] || FB.UTEN[t]), 'hver bransje har enten maskiner eller en forklaring (lager/verksted)');
ok(Object.keys(FB.MASKINER).every(t => I.IND[t].prod === undefined || FB.MASKINER[t].includes(I.IND[t].prod)), 'maskinene stemmer med Industri.IND[t].prod');
// 2) kanTa
ok(FB.kanTa({ ind: 1, avstand: 900 }).ok, 'sagbruk 900 m fra leiren kan tas');
ok(!FB.kanTa({ ind: 1, avstand: 20000 }).ok && /for langt/.test(FB.kanTa({ ind: 1, avstand: 20000 }).feil), 'for langt unna: ' + FB.kanTa({ ind: 1, avstand: 20000 }).feil);
// (ut11-fabrikk2) mellom 1,5 og 15 km: fabrikk lenger unna
ok(FB.kanTa({ ind: 1, avstand: 2500 }).ok && FB.kanTa({ ind: 1, avstand: 2500 }).fjern && !FB.kanTa({ ind: 1, avstand: 900 }).fjern, '2,5 km: kan tas som fabrikk lenger unna (fjern), 900 m: vanlig');
ok(!FB.kanTa({ ind: 11, avstand: 100 }).ok && /lager eller verksted/.test(FB.kanTa({ ind: 11, avstand: 100 }).feil), 'lagerbygg: ' + FB.kanTa({ ind: 11, avstand: 100 }).feil);
ok(!FB.kanTa({ ind: 1, avstand: 100, alt: true }).ok && !FB.kanTa({ ind: 1, avstand: 100, revet: true }).ok, 'alt fabrikk / revet avvises');
// 3) maskinene og istandsettingen
ok(FB.maskinerFor(1, 300).join() === 'sagbruk' && FB.maskinerFor(1, 800).join() === 'sagbruk,flishogger' && FB.maskinerFor(11, 800).length === 0, 'lite sagbruk: saga, stort: saga + flishogger, lagerbygg: ingen');
{ const a = FB.istand(['sagbruk']), b = FB.istand(['sagbruk', 'flishogger']); ok(a.kr < Leir.BYGG.sagbruk.pris && b.kr > a.kr && a.timer > 0 && b.timer > a.timer, `istandsetting: ${a.kr / 1e6} mill./${a.timer} t (nytt sagbruk ${Leir.BYGG.sagbruk.pris / 1e6} mill.), to maskiner ${b.kr / 1e6} mill./${b.timer} t`); }
// 4) byggene står der møblene står
{ const møbler = [{ type: 'tømmerstabel', x: 10, y: 10, a: 0 }, { type: 'sagbenk', x: 20, y: 12, a: 1.57 }, { type: 'flishogger', x: 30, y: 12, a: 0 }];
  const B = FB.lagBygg({ ind: 1, areal: 800, møbler, c: [25, 15], hus: 77, id0: 500 });
  ok(B.length === 2 && B[0].type === 'fb_sagbruk' && B[0].x === 20 && B[0].ret === 1.57 && B[1].type === 'fb_flishogger' && B[1].x === 30 && B.every(b => b.fabrikk === 77 && b.igjen > 0), 'lagBygg: saga ved sagbenken, flishoggeren ved sin modell, istandsetting som jobb: ' + JSON.stringify(B.map(b => [b.type, b.x, b.igjen])));
  const C = FB.lagBygg({ ind: 5, areal: 200, møbler: [], c: [5, 6], hus: 1, id0: 9, straks: true }); ok(C.length === 1 && C[0].x === 5 && C[0].y === 6 && C[0].igjen === 0, 'uten møblene: midt i bygget'); }
// 4b) (ut10-fabrikkekte) istandsettingen i samme enhet som andre bygg: Leir.bygg gir igjen = timer * 60 (spillminutter), og Leir.steg trekker
//     dt spillminutter. Før sto fabrikkbygget i timer, så «5 t» var ferdig på 5 spillminutter (prøvd på et ekte bygg ved Egersund).
{ const mt = FB.maskinerFor(1, 800), I2 = FB.istand(mt), B = FB.lagBygg({ ind: 1, areal: 800, møbler: [], c: [0, 0], hus: 3, id0: 1 });
  const sum = B.reduce((s, b) => s + b.igjen, 0), tot = B.reduce((s, b) => s + b.totalt, 0);
  ok(nær(sum, I2.timer * 60) && nær(tot, I2.timer * 60), `istandsettingen er ${sum} arbeidsminutter (${I2.timer} t × 60)`);
  const L = Leir.ny(); L.bygg.push(...B); const lag0 = Leir.folkLag; Leir.folkLag = () => 1; Leir.steg(L, 60, 1);
  ok(B.every(b => b.igjen > 0), `etter én spilltime med ett byggelag er istandsettingen ikke ferdig (igjen ${B.map(b => Math.round(b.igjen)).join(', ')} min)`);
  for (let k = 0; k < I2.timer + 1; k++) Leir.steg(L, 60, 1); Leir.folkLag = lag0;
  ok(B.every(b => b.igjen === 0), `etter ${I2.timer + 1} spilltimer er den ferdig`);
  const n = Leir.ny(); Object.assign(n.lager, { tre: 99, betong: 99, stål: 99 }); Leir.bygg(n, { type: 'sagbruk', x: 0, y: 0 }, () => true); const nb = n.bygg[0];
  ok(nb && nær(nb.totalt, Leir.kostnad('sagbruk', 1).timer * 60), 'et vanlig bygg bruker også timer × 60 (samme enhet)'); }
// 5) i leiren: istandsettingen er en jobb for byggelaget; ferdig går maskinen med de vanlige reglene (folk, råvare, lager)
{ const L = Leir.ny(); const B = FB.lagBygg({ ind: 1, areal: 300, møbler: [], c: [200, 300], hus: 5, id0: 100 }); L.bygg.push(...B);
  ok(Leir.jobber(L).some(j => j.b.id === 100), 'istandsettingen står i jobblista');
  ok(!PR.maskinene(L).length, 'før istandsettingen er ferdig går den ikke');
  B[0].igjen = 0; L.lager.tømmer = 10; const P = PR.ny(), s = PR.steg(P, L, 60, { kraft: 3 }).status[100];
  ok(s && s.går && nær(L.lager.tre, 1.1) && nær(L.lager.tømmer, 8), `saga i fabrikkbygget: ${s && s.tekst}, planker ${L.lager.tre}, tømmer ${L.lager.tømmer}`);
  const s2 = PR.steg(PR.ny(), L, 60, { kraft: 0 }).status[100]; ok(s2 && !s2.går && s2.grunn === 'folk', 'uten folk: «' + (s2 && s2.tekst) + '»');
  // strømmen: saga trekker fra leirens nett som en vanlig maskin
  const st = Leir.steg(L, 1, 1); ok(st && st.behov >= 15 && st.mangler.has(100), `strømmen: leiren må gi ${st && st.behov} kW, og uten aggregat mangler saga strøm`);
  // bærerne og operatørene: plassene ligger rundt maskinen
  const pl = BR.plasser(B[0]); ok(pl && pl.bruks.length === 3 && pl.bruks.every(q => Math.hypot(q.x - 200, q.y - 300) < 8), 'bruksplassene ved saga: ' + JSON.stringify(pl.bruks.map(q => [Math.round(q.x), Math.round(q.y)]))); }
// 6) alle fabrikkmaskinene lager det de skal (en time, nok råvare og folk)
for (const [ind, ms] of Object.entries(FB.MASKINER)) for (const mt of ms) { const R = PR.REGLER.maskiner[mt], L = Leir.ny(), b = FB.lagBygg({ ind: +ind, areal: 900, møbler: [], c: [0, 0], hus: 1, id0: 1, straks: true }).find(q => q.type === FB.typeFor(mt));
  L.bygg.push(b); for (const v of Object.keys(R.inn[0] || {})) L.lager[v] = 50; const s = PR.steg(PR.ny(), L, 60, { kraft: R.folk + 1 }).status[b.id];
  ok(s && s.går, `${FB.typeFor(mt)} går med råvare og folk (${s && s.tekst})`); }
// 7) lagringen per leir
{ const d = FB.nyLogg('1,2'); d.hus[5] = { ind: 1, maskiner: [100] }; const t = JSON.stringify(d); ok(FB.lesLogg(t, '1,2').hus[5].maskiner[0] === 100 && !FB.lesLogg(t, '9,9').hus[5] && !Object.keys(FB.lesLogg('søppel', '1,2').hus).length, 'lagring: bare for samme leir, tåler søppel'); }

// 8) (ut11-fabrikk2) FABRIKK LENGER UNNA: stasjonerte folk, egen strøm, frakt
{
  const FF = require(SP + '/fjernfabrikk.js');
  const lag = (ind = 1, areal = 300, d = 8000) => FF.ny({ d, maskiner: FB.lagBygg({ ind, areal, møbler: [], c: [0, 0], hus: 77, id0: 1, straks: false }) });
  const leir = () => { const L = Leir.ny(); L.lager.tømmer = 40; L.drivstoff = 3000; return L; };
  const time = (F, ctx, t = 60, dt = 1) => { let r = null; const m = []; for (let k = 0; k < t / dt; k++) { r = FF.steg(F, dt, ctx); m.push(...r.melding); } r.alle = m; return r; };
  // uten folk: ingenting skjer, og panelet sier det
  { const F = lag(), r = time(F, { camp: leir() }, 120); const b = FF.maskiner(F)[0];
    ok(b.igjen > 0 && r.mangler.includes('ingen stasjonerte folk') && r.mangler.includes('ingen strøm ved fabrikken'), 'uten stasjonerte folk og strøm: maskinen settes ikke i stand, panelet sier «' + r.mangler.join(' · ') + '»'); }
  // med folk: istandsettingen går (stasjonerte folk, ikke leirens byggelag)
  { const F = lag(), b = FF.maskiner(F)[0], før = b.igjen; time(F, { folk: { alle: 3, her: 3, arbeider: 3 }, camp: leir() }, 60);
    ok(b.igjen < før, `de stasjonerte folkene setter maskinen i stand (${Math.round(før)} -> ${Math.round(b.igjen)} min igjen)`); }
  // strøm: uten aggregat står maskinen for strøm; med aggregat og diesel går den, og bruker fabrikkens diesel (ikke leirens)
  { const F = lag(); FF.maskiner(F)[0].igjen = 0; F.L.lager.tømmer = 30; const camp = leir(), ctx = { folk: { alle: 4, her: 4, arbeider: 4 }, camp, biler: 0 };
    let r = time(F, ctx, 10); const b = FF.maskiner(F)[0];
    ok(!r.status[b.id].går && r.status[b.id].grunn === 'strøm', 'uten aggregat: sagbruket står for strøm (' + r.status[b.id].tekst + ')');
    const k = FF.kjøp(F, 'aggregat', 5, 5); ok(k.bygg && k.pris === Leir.BYGG.aggregat.pris && k.bygg.igjen > 0, 'aggregatet kan kjøpes ved fabrikken (samme pris som i leiren)');
    ok(FF.kjøp(F, 'aggregat').feil, 'bare ett aggregat'); FF.kjøp(F, 'drivstofftank', 9, 9);
    r = time(F, ctx, 240); ok(r.mangler.includes('tom for diesel ved fabrikken') || r.alle.some(t => /frakt/i.test(t)) || F.L.drivstoff > 0, 'aggregatet satt opp: diesel mangler eller kommer med frakten');
    F.L.drivstoff = 500; F.frakt = null; F.L.lager.tømmer = 30; const dieselLeir = camp.drivstoff;
    r = time(F, { ...ctx, camp: { ...camp, drivstoff: 0, lager: { ...camp.lager } } }, 30);
    ok(r.status[b.id].går && F.L.drivstoff < 500, `med aggregat og diesel går sagbruket (${r.status[b.id].tekst}) og bruker fabrikkens diesel (${Math.round(F.L.drivstoff)} l igjen)`);
    ok(camp.drivstoff === dieselLeir, 'leirens diesel brukes ikke av fabrikkens aggregat');
    ok(F.L.lager.tre > 0, `plankene legges i fabrikkens eget lager (${Math.round(F.L.lager.tre * 10) / 10} m³)`); }
  // fyrkjele ved fabrikken: brenner flisen fra saga, så saga går uten diesel
  { const F = lag(); FF.maskiner(F)[0].igjen = 0; F.L.lager.tømmer = 30; F.L.lager.flis = 3; const k = FF.kjøp(F, 'fyrkjele'); k.bygg.igjen = 0;
    const r = time(F, { folk: { alle: 4, her: 4, arbeider: 4 }, camp: null }, 60), b = FF.maskiner(F)[0];
    ok(r.status[b.id].går && F.L.drivstoff === 0 && (F.L.lager.tre || 0) > 0, `fyrkjele ved fabrikken: saga går på flisen (${r.status[b.id].tekst}, ${Math.round(F.L.lager.tre * 10) / 10} m³ planker, ingen diesel)`);
    ok(!FF.varer(F).ut.includes('flis'), 'flisen blir ved fabrikken (fyrkjelen bruker den), plankene fraktes'); }
  // strømnettet: kabelen gir strøm bare mens nettet virker
  { const F = lag(); FF.maskiner(F)[0].igjen = 0; F.L.lager.tømmer = 30; F.nett = true; const ctx = { folk: { alle: 3, her: 3, arbeider: 3 }, camp: leir() };
    let r = time(F, { ...ctx, nettKW: 20 }, 10); const b = FF.maskiner(F)[0]; ok(r.status[b.id].går, 'koblet til strømnettet som virker: sagbruket går');
    r = time(F, { ...ctx, nettKW: 0 }, 10); ok(!r.status[b.id].går && r.mangler.some(t => /strømnettet virker ikke/.test(t)), 'nettet virker ikke lenger: «' + r.mangler.join(' · ') + '»'); }
  // frakt: med lastebil kommer plankene til leiren og tømmer og diesel til fabrikken; tida følger avstanden
  { const F = lag(1, 300, 9000); FF.maskiner(F)[0].igjen = 0; FF.kjøp(F, 'aggregat'); F.L.bygg.forEach(b => { b.igjen = 0; }); F.L.drivstoff = 100; F.L.lager.tre = 5; F.L.lager.tømmer = 0;
    const camp = leir(), ctx = { folk: { alle: 3, her: 3, arbeider: 3 }, camp, biler: 1 }; const t0 = camp.lager.tre || 0;
    const T = FF.startFrakt(F, camp, ctx); ok(T && T.med === 'bil' && Math.abs(T.igjen - (9000 / FF.REGLER.bil.fart / 60 + FF.REGLER.bil.laste)) < 1e-6, `lastebilen kjører (${Math.round(T.igjen)} min hver vei for 9 km)`);
    ok(F.L.lager.tre < 1e-6, 'plankene er lastet på'); F.frakt = T;
    const r = time(F, ctx, Math.ceil(T.igjen * 2 + 4)), b = FF.maskiner(F)[0];
    ok((camp.lager.tre || 0) - t0 >= 5 - 1e-6, `plankene er framme i leiren (+${Math.round(((camp.lager.tre || 0) - t0) * 10) / 10} m³)`);
    ok((F.L.lager.tømmer || 0) + (FF.REGLER.råTimer * 2) * 0 > 0 || r.status[b.id].går, 'tømmeret kom til fabrikken (sagbruket kan gå)');
    ok(camp.drivstoff < 3000 && F.L.drivstoff > 100, `dieselen kom med frakten (${Math.round(F.L.drivstoff)} l ved fabrikken)`); }
  // uten lastebil og uten folk: «venter på frakt»; bærere er mye tregere enn bilen
  { const F = lag(); FF.maskiner(F)[0].igjen = 0; F.L.lager.tre = 6; const r = FF.steg(F, 1, { camp: leir(), biler: 0 });
    ok(r.mangler.some(t => /venter på frakt/.test(t)), 'uten lastebil og bærere: «' + r.mangler.join(' · ') + '»');
    ok(FF.vei(F, 'bærere') > FF.vei(F, 'bil') * 3, `bærere bruker ${Math.round(FF.vei(F, 'bærere'))} min hver vei mot bilens ${Math.round(FF.vei(F, 'bil'))}`);
    const T = FF.startFrakt(F, leir(), { folk: { arbeider: 2 } }); ok(T && T.med === 'bærere' && T.folk === 1, 'de stasjonerte bærer (halvparten) når det ikke er lastebil');
    const før = FF.steg(F, 1, { folk: { alle: 2, her: 2, arbeider: 2 }, camp: leir() }); ok(før.mangler.some(t => /frakt på vei/.test(t)), 'panelet sier at frakten er på vei'); }
  // fiender og røvere
  { const F = lag(); FF.maskiner(F)[0].igjen = 0; const b = FF.maskiner(F)[0]; time(F, { fiender: 1, camp: leir() }, 60); ok(b.hp < 1, `fiender nær fabrikken skader maskinen (hp ${Math.round(b.hp * 100)} %)`);
    F.L.lager.tre = 10; let r = FF.steg(F, 60, { camp: null, røverTrekk: 0 }); ok(r.røvere && F.L.lager.tre < 10, 'røvere tar varer fra fabrikken uten vakt');
    F.L.lager.tre = 10; r = FF.steg(F, 1, { camp: null }); ok(!r.røvere && F.L.lager.tre === 10, 'uten røvertrekk (testene) skjer ingenting av seg selv'); }
  // lagring
  { const F = lag(); FF.kjøp(F, 'aggregat'); F.nett = true; F.utpost = 4; F.L.lager.tre = 2; F.frakt = { med: 'bil', fase: 'fra', igjen: 12, last: { tømmer: 3 }, folk: 0 };
    const G = FF.fraJSON(JSON.parse(JSON.stringify(FF.tilJSON(F))));
    ok(G && G.utpost === 4 && G.nett && G.L.bygg.length === 2 && G.L.bygg.some(b => b.type === 'fb_sagbruk') && G.frakt.last.tømmer === 3 && G.L.lager.tre === 2, 'lagring: maskiner, aggregat, nett, utpost, lager og frakt kommer tilbake');
    ok(FF.fraJSON({ v: 9 }) === null && FF.fraJSON(null) === null, 'ødelagt lagring gir null'); }
}
console.log(feil ? feil + ' FEIL' : 'alle testene for fabrikkbygg er ok'); process.exit(feil ? 1 : 0);
