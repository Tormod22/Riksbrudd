// Perronger ved jernbanestasjonene (spill/stasjon3d.js): reglene uten DOM.
const S = require('../../site/dovre-fliser/spill/stasjon3d.js');
let feil = 0, n = 0; const ok = (b, t) => { n++; if (!b) { feil++; console.log('FEIL', t); } };
const R = S.REGLER;
// rett spor langs x (z stiger svakt), og et hus 14 m nord for sporet
const rett = { P: Array.from({ length: 81 }, (_, i) => [i * 5 - 200, 0, i * .01]) };
const hus = (x, y, w = 10, h = 8, mt = 412, i = 7) => ({ O: [[x - w, y - h / 2], [x + w, y - h / 2], [x + w, y + h / 2], [x - w, y + h / 2]], i, mt });
const L = S.lengder(rett.P); ok(Math.abs(L[80] - 400) < 1e-9, 'lengder');
const nn = S.nær(rett.P, L, 10, 14); ok(Math.abs(nn.s - 210) < 1e-6 && Math.abs(nn.d - 14) < 1e-6 && nn.side === 1, 'nærmeste punkt og side (venstre)');
ok(S.nær(rett.P, L, 10, -9).side === -1, 'høyre side');
const f = S.finnSpor([rett], hus(0, 18).O); ok(f && f.bi === 0 && Math.abs(f.d - 14) < 1e-6 && f.side === 1, 'finner sporet fra omrisset');
ok(S.finnSpor([rett], hus(0, 90).O) === null, 'for langt fra sporet: ingen');
// perrongen
const pr = S.perrong(rett, 200, 1, { lengde: 100 });
ok(pr && Math.abs(pr.lengde - 100) < 1e-6 && pr.bredde === R.bredde && pr.pts.length >= 20, 'perrong med ønsket lengde og full bredde');
ok(pr.pts.every(p => Math.abs(p.nx) < 1e-9 && Math.abs(p.ny - 1) < 1e-9), 'normalen peker mot byggets side');
ok(pr.pts.every(p => Math.abs(p.z - (langsZ(p.s) + R.skinne + R.høyde)) < 1e-6), 'oversiden ligger over skinnetoppen');
function langsZ(s) { return S.langs(rett.P, L, s)[2]; }
const prH = S.perrong(rett, 200, -1, { lengde: 100 }); ok(prH.pts.every(p => Math.abs(p.ny + 1) < 1e-9), 'andre siden');
// kuttes av et hus som stikker inn i perrongen, og blir smalere når ytterkanten er sperret
const sperre = (x, y) => !(x > 230 - 200 && y > 0);
const kutt = S.perrong(rett, 200, 1, { lengde: 100, fri: sperre }); ok(kutt && kutt.til <= 230 + .01 && kutt.fra < 160, 'kuttes der det ikke er fritt');
const smal = S.perrong(rett, 200, 1, { lengde: 100, fri: (x, y) => y < R.kant + R.smal + .2 }); ok(smal && smal.bredde === R.smal, 'smalere når ytterkanten er sperret');
ok(S.perrong(rett, 200, 1, { lengde: 100, fri: () => false }) === null, 'ingen perrong når ingenting er fritt');
ok(S.perrong({ P: [[0, 0, 0], [30, 0, 0]] }, 15, 1, { lengde: 100 }) === null, 'for kort spor: ingen');
// et annet spor på perrongens side sperrer
const nabo = { P: Array.from({ length: 81 }, (_, i) => [i * 5 - 200, 3.5, 0]) };
ok(S.perrong(rett, 200, 1, { lengde: 100, baner: [rett, nabo], bi: 0 }) === null, 'ikke oppå et annet spor');
// spor nr. 2 på den andre siden får perrong på utsiden
const spor2 = { P: Array.from({ length: 81 }, (_, i) => [i * 5 - 200, -4.5, 0]) }; S.lengder(spor2.P);
const a2 = S.andreSpor([rett, spor2], 0, f, 1); ok(a2 && a2.bi === 1 && a2.side === -1, 'finner sporet ved siden av og utsiden av det');
ok(S.andreSpor([rett, nabo], 0, f, 1) === null, 'et spor på byggets side er ikke «det andre sporet»');
const skrå = { P: Array.from({ length: 81 }, (_, i) => [i * 5 - 200, -5 - (i - 40) * 2, 0]) };
ok(S.andreSpor([rett, skrå], 0, f, 1) === null, 'et spor som krysser på skrå, teller ikke');
// utstyret
const ting = S.utstyr(pr, .37, true), slag = t => ting.filter(q => q.slag === t);
ok(slag('leskur').length === 1 && slag('skilt').length === 2 && slag('klokke').length === 1 && slag('automat').length === 1 && slag('benk').length >= 1 && slag('lykt').length >= 4, 'leskur, to skilt, klokke, automat, benker og lykter');
ok(ting.every(t => t.s > pr.fra && t.s < pr.til && t.v > 0 && t.v < pr.bredde), 'alt står på perrongen');
ok(ting.every(t => Math.abs(t.y - (R.kant + t.v)) < 1e-6 && Math.abs(t.a) < 1e-9), 'riktig avstand fra sporet, og vendt mot sporet');
const BR = { leskur: 4.4, skilt: 2.8, klokke: .6, automat: 1, benk: 1.9, søppel: .6, lykt: .4 };
ok(ting.every((a, i) => ting.every((b, j) => i >= j || Math.abs(a.s - b.s) >= (BR[a.slag] + BR[b.slag]) / 2 + .5)), 'ingenting står i hverandre');
ok(JSON.stringify(S.utstyr(pr, .37, true)) === JSON.stringify(ting), 'samme perrong gir samme utstyr');
ok(!S.utstyr(smal, .37, false).some(t => t.slag === 'leskur' || t.slag === 'klokke'), 'smal perrong på utsiden: ingen leskur eller klokke');
ok(S.utstyr(prH, .2, true).every(t => Math.abs(Math.abs(t.a) - Math.PI) < 1e-9 && t.y < 0), 'på den andre siden er utstyret snudd');
// høyden til gange
const z0 = pr.pts[10].z; ok(Math.abs(S.høyde(pr, pr.pts[10].x, R.kant + 1) - z0) < 1e-6, 'oppå perrongen');
ok(S.høyde(pr, pr.pts[10].x, R.kant - .3) === null && S.høyde(pr, pr.pts[10].x, R.kant + R.bredde + .3) === null && S.høyde(pr, pr.pts[10].x, -3) === null, 'ikke i sporet, bak perrongen eller på andre siden');
const e = pr.pts[pr.pts.length - 1], hr = S.høyde(pr, e.x + R.rampe / 2, R.kant + 1); ok(hr !== null && hr < e.z - .3 && hr > e.z - 1, 'rampa heller ned');
ok(S.høyde(pr, e.x + R.rampe + 1, R.kant + 1) === null, 'forbi rampa: bakken');
const f0 = pr.pts[0]; ok(S.høyde(pr, f0.x - R.rampe + .2, R.kant + 1) < f0.z - .7, 'rampa i den andre enden er nesten nede');
// buet spor: perrongen følger buen
const bue = { P: Array.from({ length: 121 }, (_, i) => { const v = i / 120 * 1.2; return [Math.sin(v) * 300, 300 - Math.cos(v) * 300, 0]; }) };
const pb = S.perrong(bue, 180, 1, { lengde: 120 }); ok(pb && pb.pts.every(p => Math.abs(Math.hypot(p.x, p.y - 300) - 300) < .2 && Math.abs(Math.hypot(p.x + p.nx * 2, p.y + p.ny * 2 - 300) - 298) < .2), 'følger buen, på innsiden');
const midt = S.punkt(pb, 180, 2); ok(S.høyde(pb, midt.x, midt.y) !== null, 'punkt på buet perrong er oppå den');
let hull = 0; for (let s = pb.fra + .5; s < pb.til; s += .37) { const q = S.punkt(pb, s, 1.3); if (S.høyde(pb, q.x, q.y) === null) hull++; } ok(hull === 0, 'ingen hull i dekket langs buen (' + hull + ')');
// stasjonene i utsnittet
const A = S.plasser([hus(0, 18), hus(40, 18, 6, 6, 412, 8), hus(100, 18, 6, 6, 111, 9)], [rett, spor2], { navn: () => 'Bryne' });
ok(A.length === 1 && A[0].navn === 'Bryne' && A[0].perronger.length === 2 && A[0].perronger[0].hoved && !A[0].perronger[1].hoved, 'én stasjon (to bygg nær hverandre), to perronger');
ok(A[0].perronger[1].pts.every(p => p.ny < 0) && A[0].perronger[1].bredde < R.bredde, 'perrong nr. 2 ligger på utsiden og er smalere');
ok(S.plasser([hus(100, 18, 6, 6, 111, 9)], [rett]).length === 0, 'bare stasjonsbygg gir perrong');
ok(S.dekke(A, 0, R.kant + 1) !== null && S.dekke(A, 0, 40) === null && S.dekke(null, 0, 0) === null, 'dekke() finner perrongen');
const O = S.omriss(A[0].perronger[0]); ok(O.length === A[0].perronger[0].pts.length * 2, 'omrisset har inner- og ytterkant');
// sporet er delt i biter som overlapper i skjøtene (som i kartet), og stasjonen ligger ved en skjøt
const bit = (x0, x1, y = 0) => ({ P: Array.from({ length: Math.round((x1 - x0) / 5) + 1 }, (_, i) => [x0 + i * 5, y, 0]) });
const biter = [bit(-200, 5), { P: bit(-10, 100).P.slice().reverse() }, bit(95, 300)];
const fb = S.finnSpor(biter, hus(0, 18).O); ok(fb && fb.d < 14.01, 'finner sporet ved skjøten');
const kj = S.kjede(biter, fb.bi, fb.s, 70); ok(Math.abs(S.lengder(kj.P).pop() - 140) < .01 && kj.brukt.size >= 2 && Math.abs(kj.s0 - 70) < .01, 'kjeden går over skjøtene (' + S.lengder(kj.P).pop().toFixed(1) + ' m, ' + kj.brukt.size + ' biter)');
const fram = kj.P[kj.P.length - 1][0] > kj.P[0][0] ? 1 : -1;
ok(kj.P.every((p, i) => i === 0 || (p[0] - kj.P[i - 1][0]) * fram > -1e-9) && Math.abs(Math.abs(kj.P[0][0]) - 70) < 12 && Math.abs(Math.abs(kj.P[kj.P.length - 1][0]) - 70) < 12, 'kjeden går samme vei hele tida, også over en bit som er snudd');
const Ab = S.plasser([hus(0, 18)], biter, {}); ok(Ab.length === 1 && Ab[0].perronger[0].lengde >= 60 && Ab[0].perronger[0].pts.every(p => p.ny > .99), 'perrong over skjøtene, selv om bitene ligger oppå hverandre (' + (Ab[0] && Math.round(Ab[0].perronger[0].lengde)) + ' m)');
ok(S.sporAvstand(biter, 0, 3.5, 0, 0, 0) > 90 && S.sporAvstand(biter, 0, 3.5, 0) < 3.6 && S.sporAvstand([rett, spor2], 0, 3.5, 0, 0, 0) === 8, 'biter av samme spor telles ikke som et annet spor');
// dobbeltspor i biter: perrong nr. 2 på utsiden
const dobbel = [...biter, bit(-200, 40, -4.5), bit(35, 300, -4.5)], Ad = S.plasser([hus(0, 18)], dobbel, {});
ok(Ad.length === 1 && Ad[0].perronger.length === 2 && Ad[0].perronger[1].pts.every(p => p.ny < -.99 && Math.abs(p.y + 4.5) < 1e-6) && Ad[0].perronger[1].lengde >= 60, 'dobbeltspor i biter: perrong på utsiden av spor 2');
// sporet slutter (buttspor): kjeden stopper der
const kb = S.kjede([bit(0, 60)], 0, 50, 70); ok(Math.abs(S.lengder(kb.P).pop() - 60) < .01 && Math.abs(kb.s0 - 50) < .01, 'kjeden stopper der sporet slutter');
console.log(feil ? `${feil} av ${n} FEIL` : `stasjon3d: ${n} sjekker ok`); process.exit(feil ? 1 : 0);
