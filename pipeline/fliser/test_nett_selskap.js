// Test av reglene for eget selskap i en felles verden (site/dovre-fliser/spill/nett-selskap.js). Kjør: node pipeline/fliser/test_nett_selskap.js
const R = require('../../site/dovre-fliser/spill/nett-selskap.js');
let feil = 0; const sjekk = (ok, t) => { if (!ok) { feil++; console.log('FEIL: ' + t); } };
// klokka
sjekk(Math.abs(R.klokkeNå({ tid: 100, tempo: 10, mottatt: 0 }, 60000) - 110) < 1e-9, 'tjenerens tid går med farten');
sjekk(R.klokkeNå({ tid: 100, tempo: 1, mottatt: 5000 }, 1000) === 100, 'aldri bakover før mottatt');
let j = R.juster(100, 100.5, 1); sjekk(!j.fram && j.tid > 100 && j.tid < 100.5 && j.tempo === 1, 'litt bak: skyves mykt fram ' + JSON.stringify(j));
j = R.juster(100, 100.005, 10); sjekk(j.tid === 100.005 && j.tempo === 10, 'nesten likt: settes likt');
j = R.juster(100, 99, 1); sjekk(j.tid === 100 && j.tempo < 1 && !j.fram, 'foran: aldri bakover, farten dempes');
j = R.juster(100, 99.99, 1); sjekk(j.tid === 100 && j.tempo === 1, 'litt foran: som før');
j = R.juster(100, 200, 1); sjekk(j.fram && j.tempo === 600 && j.tid === 100, 'langt bak: regn fram i 600×');
j = R.juster(100, 100 + 7 * 60, 1); sjekk(j.fram && j.tempo === 3600, 'mer enn seks timer: 3600×');
// diplomatiet
const D = { par: { [R.parNøkkel('a', 'b')]: { forhold: 'krig', krigFra: 130 }, [R.parNøkkel('a', 'c')]: { forhold: 'allianse' } } };
sjekk(R.parNøkkel('b', 'a') === R.parNøkkel('a', 'b'), 'parNøkkel er lik begge veier');
sjekk(R.forhold(D, 'a', 'b', 100) === 'fred' && R.forhold(D, 'b', 'a', 131) === 'krig', 'krigen gjelder først fra krigFra');
sjekk(R.krigOm(D, 'a', 'b', 100) === 30 && R.krigOm(D, 'a', 'b', 140) === null, 'nedtelling til krigen');
sjekk(R.forhold(D, 'a', 'c', 0) === 'allianse' && R.forhold(D, 'b', 'c', 0) === 'fred' && R.forhold(null, 'a', 'b', 0) === 'fred', 'allianse og fred');
// handel
const h = { id: 1, fra: 'a', til: 'b', gir: { penger: 1e6, varer: { tre: 5, gull: 3, betong: -2 } }, ber: { varer: { mat: 20 } } };
const da = R.handelDeler(h, 'a'), db = R.handelDeler(h, 'b');
sjekk(da.ut.penger === 1e6 && da.ut.varer.tre === 5 && !da.ut.varer.gull && !('betong' in da.ut.varer) && da.inn.varer.mat === 20 && da.med === 'b', 'avsenderen gir «gir» ' + JSON.stringify(da));
sjekk(db.ut.varer.mat === 20 && db.inn.penger === 1e6 && db.med === 'a', 'mottakeren gir «ber»');
sjekk(R.handelDeler(h, 'c') === null, 'andre er ikke med');
sjekk(R.kanGi(da.ut, { penger: 2e6, varer: { tre: 5 } }) === null, 'kan gi');
sjekk(/penger/.test(R.kanGi(da.ut, { penger: 1, varer: { tre: 9 } }) || ''), 'for lite penger');
sjekk(/planker/.test(R.kanGi(da.ut, { penger: 2e6, varer: { tre: 1 } }) || ''), 'for lite planker');
sjekk(R.tomDel(R.rensDel({})) && !R.tomDel(R.rensDel({ penger: 5 })), 'tom del');
sjekk(R.delTekst(R.rensDel({ penger: 2500000, varer: { diesel: 500 } })) === '2,5 mill. kr, 500 l diesel', 'delTekst: ' + R.delTekst(R.rensDel({ penger: 2500000, varer: { diesel: 500 } })));
// fristen
sjekk(R.fristSek({ frist: 1.7e12 + 61000 }, 0, 0, 1.7e12 + 1000) === 60, 'frist i ms siden 1970');
sjekk(R.fristSek({ frist: 60 }, 0, 10000, 0) === 50, 'frist i sekunder fra da klokka kom');
// leirene
const n = R.nærmesteLeir(0, 0, [{ x: 1500, y: 0, navn: 'Kari' }, { x: 5000, y: 0 }]); sjekk(n.m === 1500 && n.hvem === 'Kari', 'nærmeste leir');
sjekk(R.nærmesteLeir(0, 0, []) === null, 'ingen andre leirer');
// utsnittet (reserven)
const u = R.lagUtsnitt([{ nid: 'l1', navn: 'Lag 1', side: 'blå', x: 1.4, y: 2.6, menn: [{ hp: 1 }, { hp: .5 }, { hp: 0 }], sti: [[0, 0], [10.2, 20.7]] },
  { nid: 'l2', navn: 'Fiende', side: 'rød', x: 0, y: 0, menn: [{ hp: 1 }] }, { nid: 'l3', side: 'blå', spøkelse: true, x: 0, y: 0, menn: [{ hp: 1 }] }],
  [{ nid: 'k1', type: 'lastebil', x: 5, y: 5 }, { navn: 'r', side: 'rød', x: 0, y: 0 }], { x: 100.4, y: 200.6 }, [{ id: 3, type: 'brakke', x: 1, y: 2, ret: 0.123, hp: 0.8 }]);
sjekk(u.lag.length === 1 && u.lag[0].menn === 2 && u.lag[0].hp === 0.75 && u.lag[0].mål[0] === 10 && u.lag[0].x === 1, 'egne lag, avrundet ' + JSON.stringify(u.lag));
sjekk(u.kjøretøy.length === 1 && u.leir.x === 100 && u.leir.bygg[0].ret === 0.12 && u.leir.bygg[0].nivå === 1, 'kjøretøy og leir');
sjekk(R.lagUtsnitt([], [], null, []).leir === null, 'uten leir');
// ---------- F2a: varsler, tettstedene mot tjenerens tabell, stillingen ----------
{
  const DV = { par: { [R.parNøkkel('a', 'b')]: { forhold: 'fred', krigFra: 130, erklærtAv: 'b' }, [R.parNøkkel('a', 'c')]: { forhold: 'fred', krigFra: 110 }, [R.parNøkkel('a', 'd')]: { forhold: 'krig' } } };
  const SP = [{ id: 'a', navn: 'Meg' }, { id: 'b', navn: 'Ola', selskap: 'Ola AS', farge: '#112233' }, { id: 'c', navn: 'Per' }, { id: 'd', navn: 'Liv' }];
  const v = R.varsler(DV, 'a', SP, 100);
  sjekk(v.length === 2 && v[0].id === 'c' && v[0].minIgjen === 10 && v[0].navn === 'Per' && v[1].id === 'b' && v[1].navn === 'Ola AS' && v[1].farge === '#112233' && v[1].minIgjen === 30, 'varsler: den nærmeste først ' + JSON.stringify(v));
  sjekk(R.varsler(DV, 'a', SP, 131).length === 0 && R.varsler(null, 'a', SP, 0).length === 0 && R.varsler(DV, 'a', null, 0).length === 0, 'varsler: ingen når krigen har begynt eller ingenting er varslet');
  sjekk(R.erSp('sp:x') && !R.erSp('blå') && !R.erSp(null), 'erSp');
  // tettPlan
  let p = R.tettPlan({ 1: 'blå', 2: null, 3: 'rød' }, {}, 'a');
  sjekk(p.send.length === 1 && p.send[0].id === '1' && p.send[0].tar === true && !p.sett.length, 'ditt hos deg, ingen eier på tjeneren: meldes');
  p = R.tettPlan({ 1: 'blå', 2: null }, { 1: 'a', 2: 'b' }, 'a');
  sjekk(!p.send.length && p.sett.length === 1 && p.sett[0].id === '2' && p.sett[0].eier === 'sp:b', 'en annens tettsted vises som sp:<id> hos deg');
  p = R.tettPlan({ 1: 'rød' }, { 1: 'a' }, 'a');
  sjekk(p.send.length === 1 && p.send[0].tar === false && !p.sett.length, 'Ravnsund tok det hos deg: meldes tapt');
  p = R.tettPlan({ 1: null }, { 1: 'a' }, 'a');
  sjekk(p.send.length === 1 && p.send[0].tar === false, 'ikke ditt hos deg lenger: meldes tapt');
  p = R.tettPlan({ 1: 'blå' }, { 1: 'b' }, 'a', { 1: 'a' });
  sjekk(p.sett.length === 1 && p.sett[0].eier === 'sp:b' && p.sett[0].tapt === true && !p.send.length, 'tjeneren ga det til en annen (før = du): du har mistet det');
  p = R.tettPlan({ 1: 'blå' }, { 1: 'b' }, 'a', { 1: 'b' });
  sjekk(p.send.length === 1 && p.send[0].tar === true && !p.sett.length, 'du tok det nettopp hos deg fra en annen: meldes (tjeneren avgjør)');
  p = R.tettPlan({ 1: 'blå' }, { 1: 'b' }, 'a', null);
  sjekk(p.send.length === 1 && p.send[0].tar === true, 'uten «før»: meldes');
  p = R.tettPlan({ 1: 'sp:b', 2: 'sp:c', 3: 'sp:b' }, { 2: 'd', 3: 'a' }, 'a');
  sjekk(p.sett.length === 3 && p.sett.find(q => q.id === '1').eier === null && p.sett.find(q => q.id === '2').eier === 'sp:d' && p.sett.find(q => q.id === '3').eier === 'blå' && !p.send.length, 'gamle sp-eiere rettes etter tjeneren');
  p = R.tettPlan({ 1: 'rød' }, { 1: 'b', 99: 'b' }, 'a');
  sjekk(p.sett.length === 1 && p.sett[0].id === '1' && p.sett[0].eier === 'sp:b', 'en annen spillers tettsted går foran Ravnsund hos deg; tettsteder som ikke finnes i kartet her, røres ikke');
  sjekk(R.tettPlan({}, null, 'a').send.length === 0 && R.tettPlan(null, { 1: 'b' }, 'a').sett.length === 0, 'tomme tabeller');
  // stillingen
  const st = R.stillingTall({ penger: 1000000.4, bygg: [{ pris: 5e6, igjen: 0 }, { pris: 9e6, igjen: 2 }, { pris: 1e6 }], personer: 12,
    lag: [{ menn: [{ hp: 1 }, { hp: 0 }] }, { menn: [{ hp: 0 }] }, { menn: [{ hp: .5 }, { hp: 1 }] }], tettsteder: 2, rykte: 55.4 });
  sjekk(st.penger === 1000000 && st.verdi === 7000000 && st.bygg === 2 && st.folk === 12 && st.lag === 2 && st.mann === 3 && st.tettsteder === 2 && st.rykte === 55, 'stillingTall: ' + JSON.stringify(st));
  sjekk(R.stillingTall(null).verdi === 0 && R.stillingTall({}).lag === 0, 'stillingTall uten noe');
  sjekk(R.kortKr(41500000) === '41,5 mill.' && R.kortKr(1.2e9) === '1,2 mrd.' && R.kortKr(-3e6) === '-3 mill.' && /^350.000$/.test(R.kortKr(350000)), 'kortKr: ' + R.kortKr(41500000) + ' / ' + R.kortKr(350000));
}
// like farger skilles
{ const k = R.skillFarger([{ id: 'a', farge: '#1d3557' }, { id: 'b', farge: '#1d3557' }, { id: 'c', farge: '#20385a' }, { id: 'd', farge: '#e0e000' }], 'a', '#1d3557', ['#b5503d', '#6f9a5f']);
  sjekk(!k.a && k.b !== '#1d3557' && k.c !== '#20385a' && k.b !== k.c && k.d === '#e0e000', 'skillFarger: like farger får hver sin reserve ' + JSON.stringify(k));
  sjekk(R.fargeAvstand(k.b, '#1d3557') >= 70 && R.fargeAvstand(k.b, k.c) >= 70 && R.fargeAvstand(k.c, '#b5503d') >= 70, 'skillFarger: langt nok fra hverandre og fra Ravnsund');
  const k2 = R.skillFarger([{ id: 'x', farge: '#b5503d' }, { id: 'y' }], 'meg', '#335577', ['#b5503d']);
  sjekk(k2.x !== '#b5503d' && !!k2.y && k2.x !== k2.y, 'skillFarger: Ravnsunds farge og manglende farge ' + JSON.stringify(k2));
  const k3 = R.skillFarger([{ id: 'b', farge: '#1d3557' }, { id: 'a', farge: '#aa2222' }], 'meg', '#ffffff', []);
  sjekk(k3.a === '#aa2222' && k3.b === '#1d3557', 'skillFarger: ulike farger står urørt'); }
console.log(feil ? feil + ' feil' : 'test_nett_selskap: alt i orden'); process.exit(feil ? 1 : 0);
