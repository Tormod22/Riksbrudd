// Tester reglene for vrak (site/dovre-fliser/spill/vrak.js): node pipeline/fliser/test_vrak.js
const assert = require('assert'), path = require('path');
const V = require(path.join(__dirname, '../../site/dovre-fliser/spill/vrak.js'));
let n = 0; const ok = (b, t) => { assert.ok(b, t); n++; };

// 1. legg: gyldige vrak legges inn, ukjente typer blir lastebil, taket holdes (de eldste forsvinner)
{ const L = []; ok(V.legg(L, { x: 10, y: 20, r: 1, type: 'stridsvogn', t: 5 }).type === 'stridsvogn', 'typen beholdes');
  ok(V.legg(L, { x: 1, y: 2, type: 'romskip' }).type === 'lastebil', 'ukjent type blir lastebil');
  ok(V.legg(L, { x: NaN, y: 2 }) === null && V.legg(L, null) === null && L.length === 2, 'ugyldige vrak avvises');
  for (let i = 0; i < 60; i++) V.legg(L, { x: i, y: 0, type: 'lastebil' }); ok(L.length === V.REGLER.maks, 'høyst ' + V.REGLER.maks + ' vrak');
  ok(L[L.length - 1].x === 59 && L[0].x === 60 - V.REGLER.maks, 'de eldste forsvinner først'); }

// 2. fraKolonne: de bakerste bilene blir vrak der de sto, høyst perTreff
{ const P = [0, 1, 2, 3, 4].map(i => ({ x: 100 - i * 20, y: 50, retning: .5 }));
  const en = V.fraKolonne(P, 1, 'lastebil', 7); ok(en.length === 1 && en[0].x === 20 && en[0].r === .5 && en[0].t === 7, 'den bakerste bilen blir vraket');
  const alle = V.fraKolonne(P, 5, 'tankbil', 0); ok(alle.length === V.REGLER.perTreff && alle.every(v => v.type === 'tankbil'), 'høyst perTreff vrak per treff');
  ok(V.fraKolonne(P, 0, 'lastebil', 0).length === 0 && V.fraKolonne([], 3, 'lastebil', 0).length === 0, 'ingen tap eller ingen plasser gir ingen vrak'); }

// 3. røyk: ferske vrak ryker, gamle og lagrede ikke
{ ok(V.røyker({ t: 100 }, 100 + V.REGLER.røyk - 1) && !V.røyker({ t: 100 }, 100 + V.REGLER.røyk + 1), 'vraket ryker bare den første tida');
  ok(!V.røyker({ t: -1e9 }, 50), 'et lagret vrak ryker ikke'); }

// 4. lagring: fram og tilbake, skadde data tåles
{ const L = []; V.legg(L, { x: 12.34, y: -7.89, r: 1.234, type: 'speiderbil', t: 3 }); V.legg(L, { x: 5, y: 6, r: 0, type: 'bil', t: 9 });
  const d = JSON.parse(JSON.stringify(V.tilLagring(L))), T = V.fraLagring(d);
  ok(T.length === 2 && T[0].type === 'speiderbil' && Math.abs(T[0].x - 12.3) < .01 && Math.abs(T[0].r - 1.23) < .01 && T[1].type === 'bil', 'lagringen gir de samme vrakene');
  ok(V.fraLagring(null).length === 0 && V.fraLagring([[1], 'x', [NaN, 2], [3, 4]]).length === 1, 'skadde data gir bare de gyldige'); }

// 5. nær
{ const L = []; V.legg(L, { x: 0, y: 0 }); V.legg(L, { x: 100, y: 0 }); ok(V.nær(L, 5, 5, 20).length === 1 && V.nær(L, 50, 0, 60).length === 2, 'nær finner vrakene innen radien'); }

console.log(`ok – ${n} sjekker (vrak)`);
