'use strict';
// Test: STABIL BRANSJE (ut11-fabrikk2). Samme bygg skal få samme industritype hver gang – uansett hvilke kartfliser som tilfeldigvis er lest,
// i hvilken rekkefølge dataene kommer, og etter F5 (det huskede svaret). Kjør: node pipeline/fliser/test_industristabil.js
const I = require('../../site/dovre-fliser/spill/industri.js');
let feil = 0; const ok = (v, t) => { if (!v) { feil++; console.log('FEIL:', t); } else console.log('ok:', t); };

// et lite «kart»: en havn 300 m unna, et tettsted ved sjøen, høyden en fast funksjon (som høydeflisene på ett nivå)
const infra = { olje: [], kraft: [{ deler: [[5000, 5000]] }], ferjekai: [{ deler: [[300, 0]] }], tettsted: [{ bb: [-500, -500, 500, 500], e: { folk: 1200 } }] };
const høyde = (x, y) => 4 + Math.abs(x) * .01 + Math.abs(y) * .005;
const k = { høyde, infra, kaiKlar: true, kai: null, sentre: [[0, 0, 7], [40, 0, 8], [0, 60, 9], [400, 400, 10]], i: 7 };

// 1) mangler noe, gis ikke et svar (visningen venter) – og sier hva som mangler
ok(I.omgFra(0, 0, { ...k, infra: null }).mangler.includes('infrastruktur'), 'uten infrastruktur: ikke noe svar ennå');
ok(I.omgFra(0, 0, { ...k, kaiKlar: false }).mangler.includes('kaier'), 'kaiene ikke lest: ikke noe svar ennå');
ok(I.omgFra(0, 0, { ...k, sentre: null }).mangler.includes('hus'), 'husene rundt ikke lest: ikke noe svar ennå');
ok(I.omgFra(0, 0, { ...k, høyde: (x, y) => (x === 0 && y === 0 ? undefined : høyde(x, y)) }).mangler.includes('høyde'), 'høyden ikke lest: ikke noe svar ennå');
ok(!!I.omgFra(0, 0, { ...k, sentre: null, utenHus: true }).o, 'siden har ingen husdata: svaret kommer likevel (tett = 0)');

// 2) alt lest: samme svar hver gang, og fast = true
const a = I.omgFra(0, 0, k).o, b = I.omgFra(0, 0, { ...k }).o;
ok(a && a.fast && JSON.stringify(a) === JSON.stringify(b), 'samme kilder gir samme omgivelser');
ok(a.tett === 2, 'tettheten er husene innen 100 m uten bygget selv (2): ' + a.tett);
ok(a.kai === 300 && a.fiskevær === true && Number.isFinite(a.moh) && Number.isFinite(a.bratt), 'kai, fiskevær, høyde og helning er med');

// 3) typen fra de faste omgivelsene avhenger ikke av info.moh / info.tett (som er ulike i 2D, 3D og huspanelet)
const typ = (moh, tett) => I.type(Object.assign({ i: 6155, kl: 'industri', h: 8, areal: 1442, moh, tett }, { moh: undefined, tett: a.tett }), a);
ok(new Set([typ(2, 0), typ(40, 12), typ(undefined, 3), typ(700, 40)]).size === 1, 'samme type uansett info.moh/info.tett i forInfo');

// 4) forInfo: api.fast (fabrikkens bransje / det huskede svaret) går foran anslaget, api.husk får det endelige svaret
const husket = [];
I.omgivelser = () => a; I.fast = info => (info.i === 42 ? 1 : 0); I.husk = (info, t, omg) => husket.push([info.i, t, !!(omg && omg.fast)]);
ok(I.forInfo({ i: 42, kl: 'industri', X: 0, Y: 0 }) === 1, 'forInfo bruker det som alt er bestemt (api.fast)');
const t1 = I.forInfo({ i: 6155, kl: 'industri', h: 8, X: 0, Y: 0, moh: 3, tett: 0 }), t2 = I.forInfo({ i: 6155, kl: 'industri', h: 8, X: 0, Y: 0, moh: 90, tett: 30 });
ok(t1 === t2, 'forInfo: samme type fra plantegningen (moh 3) og 3D (moh 90)');
ok(husket.length === 2 && husket.every(q => q[0] === 6155 && q[2]), 'forInfo husker det endelige svaret (api.husk med fast omgivelser)');
ok(I.forInfo({ i: 6155, ind: 5, kl: 'industri', X: 0, Y: 0 }) === 5, 'ind fra dataene går alltid foran');
I.omgivelser = null; I.fast = null; I.husk = null;

// 5) lagringen: huskes per bygg, sjekker plassen, ny husdata-versjon (tag) gir tomt lager, og tåler ødelagt tekst
const D = I.nyttLager('kart-hus-a'); ok(I.huskI(D, { i: 6155, X: -17498, Y: 6521383 }, 7), 'huskI lagrer');
const D2 = I.lesLager(JSON.stringify(D), 'kart-hus-a');
ok(I.slåOpp(D2, { i: 6155, X: -17495, Y: 6521380 }) === 7, 'etter F5: samme svar (mølle)');
ok(I.slåOpp(D2, { i: 6155 }) === 7, 'uten plass: svaret etter nummeret');
ok(I.slåOpp(D2, { i: 6155, X: -10000, Y: 6521380 }) === 0, 'et annet bygg med samme nummer (langt unna) får ikke svaret');
ok(Object.keys(I.lesLager(JSON.stringify(D), 'kart-hus-b').hus).length === 0, 'nye husdata (annen tag): lageret er tomt');
ok(Object.keys(I.lesLager('{ødelagt', 'kart-hus-a').hus).length === 0, 'ødelagt lagring gir tomt lager');
ok(!I.huskI(D, { i: 6155, X: -17498, Y: 6521383 }, 7), 'samme svar to ganger lagres ikke på nytt');
for (let n = 0; n < I.LAGRET.maks + 50; n++) I.huskI(D, { i: 100000 + n, X: 0, Y: 0 }, 8);
ok(Object.keys(D.hus).length === I.LAGRET.maks, 'lageret holdes under ' + I.LAGRET.maks + ' bygg');

// 6) selvtest: et annet sted gir (som oftest) andre omgivelser – sammenligningen ser forskjell
const c = I.omgFra(2000, 2000, k).o; ok(JSON.stringify(c) !== JSON.stringify(a), 'selvtest: et annet sted gir andre omgivelser');

console.log(feil ? `${feil} FEIL` : 'alle ok'); process.exit(feil ? 1 : 0);
