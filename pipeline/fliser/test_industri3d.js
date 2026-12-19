// Utstyr ute ved industribyggene (spill/industri3d.js): reglene uten DOM.  node pipeline/fliser/test_industri3d.js
const I = require('../../site/dovre-fliser/spill/industri3d.js'), Ind = require('../../site/dovre-fliser/spill/industri.js');
let feil = 0; const ok = (b, t) => { console.log((b ? 'ok   ' : 'FEIL ') + t); if (!b) feil++; };
const rekt = (x0, y0, w, h) => [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];

// 1 hvem som får utstyr
const IND = (Ind.Industri || Ind).IND || Ind.IND;
ok(IND && Object.keys(IND).filter(n => +n > 0).every(n => I.NAVN[n]), 'alle bransjene i industri.js (1–14) har utstyr');
ok(Object.keys(I.NAVN).every(n => IND[n]), 'ingen utstyr for en bransje som ikke finnes');
ok(I.velg({ kl: 'industri', ind: 1, i: 5 }, 400) && I.velg({ kl: 'lager', ind: 11, i: 5 }, 400).ind === 11, 'industri- og lagerbygg med kjent bransje får utstyr');
ok(!I.velg({ kl: 'industri', ind: 0, i: 5 }, 400) && !I.velg({ kl: 'industri', i: 5 }, 400) && !I.velg({ kl: 'bolig', ind: 1, i: 5 }, 400) && !I.velg({ kl: 'industri', ind: 1, i: 5 }, 100) && !I.velg(null, 400), 'ukjent bransje, andre bygg og små bygg får ingenting');
let piper = 0, feilPipe = 0; for (let i = 0; i < 400; i++) { if (I.velg({ kl: 'industri', ind: 8, i }, 2000).pipe) piper++; if (I.velg({ kl: 'industri', ind: 1, i }, 2000).pipe || I.velg({ kl: 'industri', ind: 8, i }, 800).pipe) feilPipe++; }
ok(piper > 140 && piper < 260 && feilPipe === 0, `pipe: omtrent annethvert store bygg i metall (${piper} av 400), aldri sagbruk eller små bygg`);
ok(I.velg({ kl: 'industri', ind: 3, i: 77 }, 2000).pipe === I.velg({ kl: 'industri', ind: 3, i: 77 }, 2000).pipe, 'samme bygg gir samme svar');

// 2 gårdsplassen: ved den lengste veggen, utenfor bygget, med +y bort fra veggen
const P = rekt(0, 0, 40, 20), s = I.plass(P, () => true), r = I.REGLER.radius + I.REGLER.luft;
ok(s && Math.abs(s[0] - 20) < 1e-9 && (Math.abs(s[1] + r) < 1e-9 || Math.abs(s[1] - 20 - r) < 1e-9), 'plassen ligger midt på den lengste veggen, radius + luft ut fra den');
const bort = [-Math.sin(s[2]), Math.cos(s[2])], ut = s[1] < 0 ? -1 : 1;
ok(Math.abs(bort[0]) < 1e-9 && Math.abs(bort[1] - ut) < 1e-9, 'modellens +y peker bort fra veggen');
const s2 = I.plass(rekt(0, 0, 40, 20).reverse(), () => true), bort2 = [-Math.sin(s2[2]), Math.cos(s2[2])];
ok(s2[1] < 0 === (bort2[1] < 0) && (s2[1] < 0 || s2[1] > 20), 'omrisset tegnet andre veien: fortsatt utenfor, med +y bort fra veggen');
// sperret på den ene siden: plassen havner på en annen vegg; sperret overalt: ingen plass
const s3 = I.plass(P, (x, y) => y > -1), s4 = I.plass(P, () => false);
ok(s3 && s3[1] > 20 && s4 === null, 'sperret side gir plass ved en annen vegg; ingen ledig plass gir null');
ok(I.plass(rekt(0, 0, 6, 6), () => true) === null, 'bygg uten en vegg på 9 m får ingen gårdsplass');
// L-formet bygg: plassen ligger ikke inne i bygget
const Lf = [[0, 0], [30, 0], [30, 12], [12, 12], [12, 30], [0, 30]], inni = (Q, x, y) => { let inn = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[i], b = Q[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inn = !inn; } return inn; };
const s5 = I.plass(Lf, (x, y) => !inni(Lf, x, y));
ok(s5 && !inni(Lf, s5[0], s5[1]), 'L-formet bygg: plassen ligger utenfor omrisset');

console.log(feil ? `${feil} FEIL` : 'industri3d ok'); process.exit(feil ? 1 : 0);
