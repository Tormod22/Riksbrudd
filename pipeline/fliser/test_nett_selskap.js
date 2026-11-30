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
console.log(feil ? feil + ' feil' : 'test_nett_selskap: alt i orden'); process.exit(feil ? 1 : 0);
