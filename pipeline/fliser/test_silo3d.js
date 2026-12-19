// Reglene for siloene ved gårdene (spill/silo3d.js): node pipeline/fliser/test_silo3d.js
const assert = require('assert'), S = require('../../site/dovre-fliser/spill/silo3d.js');
let n = 0; const ok = (v, t) => { assert(v, t); n++; };
const låve = [[0, 0], [20, 0], [20, 12], [0, 12]], med = låve.slice().reverse();
ok(S.areal(låve) === 240 && S.areal(med) === -240, 'flateinnholdet med fortegn');
// små låver og låver i høyden får aldri silo; omtrent hver fjerde av de andre
ok(S.velg(150, 100, 5) === null && S.velg(400, 700, 5) === null, 'for liten eller for høyt');
let med1 = 0; const utg = new Set(); for (let i = 0; i < 4000; i++) { const v = S.velg(300, 100, i); if (v) { med1++; utg.add(v.utgave); ok(v.høyde >= .85 && v.høyde <= 1.2, 'høyden'); } }
ok(med1 > 4000 * .2 && med1 < 4000 * .32, 'omtrent hver fjerde låve: ' + med1); ok(utg.size === 3, 'tre utgaver');
ok(JSON.stringify(S.velg(300, 100, 42)) === JSON.stringify(S.velg(300, 100, 42)), 'fast per bygg');
// stedet: utenfor låven, radius + luft fra den lengste veggen – uansett hvilken vei omrisset går
for (const P of [låve, med]) { const p = S.plass(P, () => true), d = S.REGLER.radius + S.REGLER.luft;
  ok(p && Math.abs(p[0] - 10) < 1e-9 && (Math.abs(p[1] + d) < 1e-9 || Math.abs(p[1] - 12 - d) < 1e-9), 'midt på langveggen, rett ut: ' + p); }
// er midten av langveggen opptatt, prøves en tredel inn og så neste vegg
const p2 = S.plass(låve, (x, y) => !(Math.abs(x - 10) < 3.5)); ok(p2 && Math.abs(p2[0] - 10) > 3.5, 'flyttet langs veggen: ' + p2);
ok(S.plass(låve, () => false) === null, 'ingen ledig plass');
ok(S.plass([[0, 0], [5, 0], [5, 5], [0, 5]], () => true) === null, 'for korte vegger');
// siloen står aldri inne i låven
for (let k = 0; k < 50; k++) { const a = k * .3, P = låve.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]), p = S.plass(P, () => true);
  const lx = p[0] * Math.cos(-a) - p[1] * Math.sin(-a), ly = p[0] * Math.sin(-a) + p[1] * Math.cos(-a); ok(lx < -2 || lx > 22 || ly < -2 || ly > 14, 'dreid låve: siloen står utenfor'); }
console.log(`ok – siloene ved gårdene (${n} sjekker)`);
