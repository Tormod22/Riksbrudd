// Demningene i 3D (spill/dam3d.js): reglene uten DOM.
const D = require('../../site/dovre-fliser/spill/dam3d.js');
let n = 0; const ok = (b, t) => { n++; if (!b) { console.error('FEIL: ' + t); process.exitCode = 1; } };
const R = D.REGLER;
// damlinja fra den flate lista
const P = D.linje([0, 0, 60, 0, 60, 40]); ok(P.length === 3 && P[2][0] === 60 && P[2][1] === 40 && D.lengde(P) === 100, 'linje og lengde');
ok(D.linje(null).length === 0 && D.linje([1]).length === 0 && D.lengde([[1, 1]]) === 0, 'tom eller for kort liste');
// punkter hver fjerde meter, endene med, retningen følger linja rundt hjørnet
const T = D.tett(P); ok(T.length === 26 && T[0].x === 0 && T[0].y === 0 && Math.abs(T[25].x - 60) < 1e-9 && Math.abs(T[25].y - 40) < 1e-9, 'punkter langs linja (' + T.length + ')');
ok(T.every((p, i) => i === 0 || Math.abs(Math.hypot(p.x - T[i - 1].x, p.y - T[i - 1].y) - 4) < .7), 'jevnt mellom punktene');
ok(T[3].tx === 1 && T[3].ty === 0 && T[22].tx === 0 && T[22].ty === 1 && T[0].t === 0 && T[25].t === 1 && Math.abs(T[13].s - 52) < 1e-9, 'retning, s og t');
ok(D.tett([[0, 0]]).length === 0 && D.tett([[0, 0], [0, 0]]).length === 0, 'ingen punkter uten lengde');
// kronen: 90-persentilen + litt
const h = [100, 101, 99, 90, 80, 70, 80, 90, 99, 101, 100]; ok(D.krone(h) === 101 + R.over, 'kronen ligger ved toppen av terrenget langs linja');
ok(Number.isNaN(D.krone([])) && D.krone([5, NaN, 5.5]) === 5.5 + R.over, 'tomme og ukjente høyder');
// en dam i en skråning (linja går oppover lia): kronen følger den laveste enden, ikke toppen
ok(D.krone([100, 102, 104, 106, 108, 110]) === 100 + R.endeOver + R.over && D.krone([110, 108, 104, 100]) === 100 + R.endeOver + R.over, 'kronen står høyst en meter over den laveste enden');
ok(D.type(80) === 'betong' && D.type(149) === 'betong' && D.type(150) === 'fylling' && D.type(900) === 'fylling', 'korte dammer er betong, lange er steinfylling');
// en rett dam langs x-aksen over en dal som faller mot −y: vannet (flatt, 99 moh.) ligger på +y-siden, lufta på −y-siden
const dal = (x, y) => (y > 0 ? 99 : Math.max(60, 99 + y * .8)), rett = D.tett([[0, 0], [80, 0]]);
ok(D.luftside(rett, dal) === -1, 'luftsiden er siden der terrenget er lavest (høyre for retningen her)');
ok(D.luftside(rett, (x, y) => dal(x, -y)) === 1 && D.luftside(rett, () => NaN) === 1, 'speilvendt dal, og ukjent terreng');
const z = 100, s = D.snitt(rett[10], z, R.betong, -1, dal);
ok(Math.abs(s.kv[1] - 2) < 1e-9 && Math.abs(s.kl[1] + 2) < 1e-9 && s.kv[0] === rett[10].x, 'kronen er ' + R.betong.krone + ' m bred, vannsiden mot vannet');
ok(s.luft[1] < -2 && s.luft[2] < z - 5 && s.luft[2] <= dal(s.luft[0], s.luft[1]) - .3 && s.luft[2] >= dal(s.luft[0], s.luft[1]) - R.ned - .1, 'foten på luftsiden går ned i terrenget: ' + JSON.stringify(s.luft.map(v => +v.toFixed(1))));
ok(Math.abs((-s.luft[1] - 2) / (z - s.luft[2]) - R.betong.ned) < 1e-9, 'luftsiden heller 0,75 : 1');
ok(s.vann[1] > 2 && s.vann[1] < 2.6 && Math.abs(s.vann[2] - (99 - R.ned)) < .2, 'vannsiden er nesten loddrett og går litt under vannflaten');
const f = D.snitt(rett[10], z, R.fylling, -1, dal);
ok(-f.luft[1] > -s.luft[1] + 5 && Math.abs(f.kv[1] - 3.5) < 1e-9, 'fyllingsdammen er bredere og slakere');
// flatt terreng i kronehøyde (enden av dammen): foten ligger rett under kanten
const e = D.snitt(rett[0], z, R.betong, -1, () => 100); ok(Math.abs(e.luft[2] - (z - R.ned)) < 1e-9 && Math.abs(-e.luft[1] - (2 + R.betong.ned * R.ned)) < 1e-9, 'i enden går dammen bare litt ned i bakken');
// gapet i en sprengt dam: midten
ok(D.iGap(.45, .5) && D.iGap(.6, .66) && !D.iGap(.1, .14) && !D.iGap(.7, .74) && !D.iGap(.3, .34), 'gapet ligger midt på dammen');
if (!process.exitCode) console.log('dam3d ok (' + n + ' sjekker)');
