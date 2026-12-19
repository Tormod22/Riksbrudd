// Målene og tverrsnittene for båtmodellene (spill/bater3d.js): node pipeline/fliser/test_bater3d.js
const assert = require('assert'), B = require('../../site/dovre-fliser/spill/bater3d.js'), SJ = require('../../site/dovre-fliser/spill/sjo.js');
let n = 0; const ok = (v, t) => { assert(v, t); n++; };
// alle båttypene i sjøreglene har en modell, med samme lengde
const TY = SJ.TYPER || SJ.TY || (SJ.REGLER && SJ.REGLER.typer) || null;
ok(B.typer.length === 5 && ['småbåt', 'sjark', 'lekter', 'frakt', 'ferje'].every(t => B.MÅL[t]), 'fem båttyper');
if (TY) for (const t of Object.keys(TY)) { ok(B.MÅL[t], 'båttypen ' + t + ' mangler modell'); ok(B.MÅL[t].L === TY[t].lengde, t + ': lengden er ' + B.MÅL[t].L + ', reglene sier ' + TY[t].lengde); }
for (const t of B.typer) { const M = B.MÅL[t], S = []; for (let i = 0; i <= 20; i++) S.push(B.tverrsnitt(M, -1 + i / 10));
  ok(Math.abs(S[0].y + M.L / 2) < 1e-9 && Math.abs(S[20].y - M.L / 2) < 1e-9, t + ': fra akter til baug');
  ok(S.every(s => s.b > 0 && s.b <= M.B / 2 + 1e-9 && s.kim <= s.b && s.kjøl < 0 && s.dekk >= M.F - 1e-9), t + ': bredde, kimming, kjøl og dekk');
  ok(Math.abs(S[10].b - M.B / 2) < 1e-9 && S[20].b < M.B * .1, t + ': bredest midtskips, spiss baug');
  // baugen smalner jevnt (ingen hopp), og dekket løfter seg forut
  for (let i = 12; i <= 20; i++) ok(S[i].b <= S[i - 1].b + 1e-9, t + ': baugen smalner');
  ok(S[20].dekk > S[10].dekk && S[20].kjøl > S[10].kjøl, t + ': spring og kjølen stiger forut'); }
// en butt baug (lekter) er bredere forut enn en spiss
ok(B.tverrsnitt(B.MÅL.lekter, .9, 0).b > B.tverrsnitt(B.MÅL.lekter, .9, 1).b * 2, 'butt baug er bredere');
console.log(`ok – båtmodellene (${n} sjekker)`);
