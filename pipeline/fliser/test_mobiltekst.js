'use strict';
// Test for spill/mobiltekst.js (regelen for korte meldinger og knapper på telefon i 3D): ordne() og overlapp().
const M = require('../../site/dovre-fliser/spill/mobiltekst.js');
let feil = 0; const ok = (v, t) => { if (!v) { feil++; console.log('FEIL:', t); } };
const r = (l, t, w, h) => ({ l, t, r: l + w, b: t + h });
const W = 390, H = 844, flytt = (p, s) => ({ l: p.l + s.dx, t: p.t + s.dy, r: p.r + s.dx, b: p.b + s.dy });

// 1: ingenting i veien – ingenting flyttes
{ const s = M.ordne([{ id: 'a', r: r(10, 100, 100, 30), pri: 50 }], W, H, []); ok(s.a.dx === 0 && s.a.dy === 0 && !s.a.vent, 'ledig lapp står i ro'); }
// 2: to lapper på samme sted: den viktigste står, den andre flyttes og ligger ikke oppå
{ const L = [{ id: 'hjelp', r: r(40, 150, 300, 50), pri: M.PRI.sted }, { id: 'treg', r: r(40, 160, 200, 30), pri: M.PRI.logg }];
  const s = M.ordne(L, W, H, []); ok(s.hjelp.dy === 0, 'den viktigste blir stående');
  ok(!M.over(flytt(L[0].r, s.hjelp), flytt(L[1].r, s.treg)), 'ingen overlapp etter ordningen'); ok(s.treg.dy > 0, 'lapp i øvre halvdel flyttes ned'); }
// 3: fiende vinner over en knapp: knappen flyttes (oppover i nedre halvdel)
{ const L = [{ id: 'knapp', r: r(100, 600, 190, 44), pri: M.PRI.knapp }, { id: 'fiende', r: r(90, 610, 210, 40), pri: M.PRI.fiende }];
  const s = M.ordne(L, W, H, []); ok(s.fiende.dy === 0 && s.knapp.dy < 0, 'fienden står, knappen flyttes opp: ' + JSON.stringify(s)); }
// 4: faste ting flyttes aldri, lappen går rundt dem
{ const fast = [r(0, 0, 390, 80)], L = [{ id: 'a', r: r(10, 60, 200, 30), pri: 90 }]; const s = M.ordne(L, W, H, fast);
  ok(s.a.dy >= 80 - 60 + M.REGLER.luft - 1, 'lappen går under statuslinja: ' + s.a.dy); }
// 5: utenfor skjermen skyves inn
{ const s = M.ordne([{ id: 'a', r: r(300, 820, 200, 40), pri: 10 }], W, H, []); const q = flytt(r(300, 820, 200, 40), s.a);
  ok(q.r <= W && q.b <= H && q.l >= 0, 'skjøvet inn på skjermen: ' + JSON.stringify(q)); }
// 6: ingen plass: den minst viktige venter
{ const fast = [r(0, 0, 390, 400), r(0, 450, 390, 394)], L = [{ id: 'x', r: r(10, 405, 100, 34), pri: 80 }, { id: 'y', r: r(10, 405, 100, 34), pri: 20 }];
  const s = M.ordne(L, W, H, fast); ok(!s.x.vent && s.y.vent, 'den minst viktige venter: ' + JSON.stringify(s)); }
// 7: stabel: fem like lapper oppå hverandre blir en kolonne uten overlapp
{ const L = [1, 2, 3, 4, 5].map(i => ({ id: 'l' + i, r: r(20, 200, 250, 30), pri: 40 })); const s = M.ordne(L, W, H, []);
  const ut = L.map(p => ({ id: p.id, r: flytt(p.r, s[p.id]) })); ok(M.overlapp(ut).length === 0 && ut.every(p => p.r.t >= 0 && p.r.b <= H), 'stabelen uten overlapp'); }
// 8: liggende skjerm (844 × 390), mange ting – alt innenfor og uten overlapp (eller venter)
{ const W2 = 844, H2 = 390, fast = [r(0, 0, 844, 40), r(320, 44, 200, 30), r(730, 280, 110, 100)];
  const L = [['alarm', 100, r(150, 50, 540, 40)], ['inne', 80, r(240, 100, 360, 40)], ['kjor', 80, r(330, 100, 180, 44)], ['hint', 60, r(310, 330, 400, 50)], ['lapp', 60, r(340, 300, 160, 22)], ['varsler', 40, r(10, 48, 300, 70)], ['treg', 20, r(8, 140, 200, 40)]]
    .map(([id, pri, q]) => ({ id, pri, r: q }));
  const s = M.ordne(L, W2, H2, fast), ut = L.filter(p => !s[p.id].vent).map(p => ({ id: p.id, r: flytt(p.r, s[p.id]) }));
  ok(M.overlapp(ut.concat(fast.map((q, i) => ({ id: 'fast' + i, r: q })))).length === 0, 'liggende: ingen overlapp ' + JSON.stringify(M.overlapp(ut)));
  ok(ut.every(p => p.r.l >= 0 && p.r.r <= W2 && p.r.t >= 0 && p.r.b <= H2), 'liggende: alt innenfor'); ok(!s.alarm.vent, 'alarmen vises'); }
// 10: et banner som så vidt går inn i minikartet, flyttes litt til siden (ikke langt ned)
{ const fast = [r(12, 79, 366, 50), r(278, 138, 104, 104)], L = [{ id: 'alarm', r: r(68, 133, 254, 47), pri: 100 }]; const s = M.ordne(L, W, H, fast);
  ok(Math.abs(s.alarm.dy) <= 10 && s.alarm.dx < 0 && s.alarm.dx >= -M.REGLER.side, 'banneret flyttes til siden: ' + JSON.stringify(s.alarm)); }
// 9: selvtest – overlapp() finner to lapper som ligger oppå hverandre
ok(M.overlapp([{ id: 'a', r: r(0, 0, 50, 50) }, { id: 'b', r: r(40, 40, 50, 50) }]).length === 1, 'selvtest: overlapp() fant ikke overlappet');

console.log(feil ? `${feil} feil` : 'test_mobiltekst: alt riktig'); process.exit(feil ? 1 : 0);
