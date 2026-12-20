// Kirkegårder ved kirkene (spill/kirkegard3d.js): reglene uten DOM.
const K = require('../../site/dovre-fliser/spill/kirkegard3d.js');
let feil = 0, n = 0; const ok = (b, t) => { n++; if (!b) { feil++; console.log('FEIL', t); } };
const R = K.REGLER;
// kirke 24 × 12 m, mot klokka og med klokka
const kirke = [[0, 0], [24, 0], [24, 12], [0, 12]], kirkeMed = kirke.slice().reverse();
const inni = (x, y) => x > 0 && x < 24 && y > 0 && y < 12, fri = (x, y) => !inni(x, y);
for (const [P, navn] of [[kirke, 'mot klokka'], [kirkeMed, 'med klokka']]) {
  const k = K.plass(P, fri); ok(k && k.b === 18 && k.d === 11, navn + ': største plass når alt er fritt');
  ok(k && Math.abs(k.x - 12) < 1e-6 && (Math.abs(k.y - (-R.luft - 5.5)) < 1e-6 || Math.abs(k.y - (12 + R.luft + 5.5)) < 1e-6), navn + ': midt på en langvegg, utenfor kirka');
  ok(k && Math.abs(k.nx) < 1e-9 && Math.abs(k.ny) === 1 && Math.sign(k.ny) === Math.sign(k.y - 6), navn + ': normalen peker bort fra kirka');
  // plassens y-akse (modellenes forside) er normalen
  ok(k && Math.abs(-Math.sin(k.a) - k.nx) < 1e-9 && Math.abs(Math.cos(k.a) - k.ny) < 1e-9 && Math.abs(k.tx - Math.cos(k.a)) < 1e-9, navn + ': y-aksen peker ut fra veggen');
  const G = K.gravene(k, 77);
  ok(G.steiner.length >= 30 && G.steiner.length <= 60, navn + ': rimelig antall graver (' + G.steiner.length + ')');
  const lok = s => [(s.x - k.x) * k.tx + (s.y - k.y) * k.ty, (s.x - k.x) * k.nx + (s.y - k.y) * k.ny];
  ok(G.steiner.every(s => { const [p, q] = lok(s); return Math.abs(p) <= k.b / 2 - .9 && Math.abs(q) <= k.d / 2 - .9 && !inni(s.x, s.y); }), navn + ': alle gravene ligger inne på kirkegården');
  ok(G.steiner.every(s => Math.abs(lok(s)[0]) > .7), navn + ': gangen midt på er fri');
  ok(G.steiner.every((a, i) => G.steiner.every((b, j) => i >= j || Math.hypot(a.x - b.x, a.y - b.y) > 1.05)), navn + ': ingen steiner oppå hverandre');
  ok(new Set(G.steiner.map(s => s.slag)).size >= 3 && G.steiner.every(s => K.SLAG.includes(s.slag) && s.s > .8 && s.s < 1.2 && Math.abs(s.h) < .09), navn + ': flere fasonger, størrelse og helling innenfor');
  ok(G.mur.every(m => { const [p, q] = lok(m); return (Math.abs(Math.abs(p) - k.b / 2) < .01 || Math.abs(q - k.d / 2) < .01) && m.s > .7 && m.s < 1.4; }), navn + ': muren går langs kortsidene og ytterkanten');
  ok(!G.mur.some(m => { const [p, q] = lok(m); return Math.abs(q + k.d / 2) < .5 && Math.abs(p) < k.b / 2 - 1; }), navn + ': ingen mur mot kirka');
  ok(!G.mur.some(m => { const [p, q] = lok(m); return Math.abs(q - k.d / 2) < .01 && Math.abs(p) < R.port / 2; }) && Math.abs(lok(G.port)[0]) < 1e-6 && Math.abs(lok(G.port)[1] - k.d / 2) < 1e-6, navn + ': porten står i åpningen midt på');
  ok(JSON.stringify(K.gravene(k, 77)) === JSON.stringify(G) && JSON.stringify(K.gravene(k, 78)) !== JSON.stringify(G), navn + ': samme kirke gir samme kirkegård, en annen kirke en annen');
}
// trangt: bare en liten plass er ledig på nordsiden, sørsiden er sperret
const trang = (x, y) => fri(x, y) && y > 0 && y < 12 + R.luft + 7.5 && x > 4 && x < 20;
const kt = K.plass(kirke, trang); ok(kt && kt.b === 9 && kt.d === 7 && kt.y > 12, 'liten plass når det er trangt');
ok(K.plass(kirke, () => false) === null, 'ingen plass: ingen kirkegård');
ok(K.plass([[0, 0], [5, 0], [5, 5], [0, 5]], () => true) === null, 'for korte vegger: ingen');
let kall = 0; K.plass(kirke, () => false, () => kall++); ok(kall === 3 * 4 * 3, 'start() kalles før hvert forsøk (' + kall + ')');
// hvem får kirkegård
ok(K.velg({ kl: 'kirke', mt: 671 }, 400) && K.velg({ kl: 'kirke', mt: 673 }, 200) && K.velg({ kl: 'kirke', t: 8 }, 400), 'kirker, gravkapell og kartets kirker uten kode får kirkegård');
ok(!K.velg({ kl: 'kirke', mt: 672, t: 3 }, 400) && !K.velg({ kl: 'kirke', mt: 674 }, 400) && !K.velg({ kl: 'kirke', t: 3 }, 400) && !K.velg({ kl: 'kirke', mt: 671 }, 80) && !K.velg({ kl: 'hus', mt: 671 }, 400) && !K.velg(null, 400), 'bedehus, moskeer, små bygg og andre bygg får ingen');
// døra midt på sørveggen: kirkegården legges ikke foran den
const kd = K.plass(kirke, fri, null, { x: 12, y: 0 }); ok(kd && (kd.y > 12 || Math.abs(kd.x - 12) > kd.b / 2 + 1.4), 'ikke foran døra (' + Math.round(kd.x) + ', ' + Math.round(kd.y) + ')');
const kd2 = K.plass(kirke, (x, y) => fri(x, y) && y < 3, null, { x: 12, y: 0 }); ok(kd2 === null || Math.abs(kd2.x - 12) > kd2.b / 2 + 1.4, 'bare døras side er ledig: til siden for døra eller ingen kirkegård');
console.log(feil ? `${feil} av ${n} FEIL` : `kirkegard3d: ${n} sjekker ok`); process.exit(feil ? 1 : 0);
