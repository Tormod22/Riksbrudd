// Lekeplasser og tennisnett (spill/lek3d.js): reglene uten DOM.  node pipeline/fliser/test_lek3d.js
const L = require('../../site/dovre-fliser/spill/lek3d.js');
let feil = 0; const ok = (b, t) => { console.log((b ? 'ok   ' : 'FEIL ') + t); if (!b) feil++; };
const rekt = (x0, y0, w, h) => [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];

const P = rekt(-15, -12, 30, 24), A = L.lekeplass(P, { cx: 700, cy: 900 });
ok(A.length >= 4 && A.length <= L.REGLER.maksPer, `en lekeplass på 30 × 24 m får utstyr (${A.length} ting)`);
ok(A[0].slag === 'huske' && A[1].slag === 'sklie' && A[2].slag === 'sandkasse', 'huske, sklie og sandkasse kommer først');
ok(A.every(t => L.SLAG.includes(t.slag)) && A.slice(3).every(t => ['vippe', 'klatre', 'benk'].includes(t.slag)), 'resten er vippe, klatrestativ eller benk');
ok(A.every(t => t.x > -15 + 2 && t.x < 15 - 2 && t.y > -12 + 2 && t.y < 12 - 2), 'alt står inne på flata, med avstand til kanten');
let nær = false; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) if (Math.hypot(A[i].x - A[j].x, A[i].y - A[j].y) < 3.5) nær = true;
ok(!nær, 'tingene står ikke oppå hverandre');
ok(JSON.stringify(L.lekeplass(rekt(-15, -12, 30, 24), { cx: 700, cy: 900 })) === JSON.stringify(A), 'samme lekeplass gir samme utstyr');
// utsnittet flyttet: tingene står på samme sted i kartet
const B = L.lekeplass(rekt(-15 - 50, -12 + 30, 30, 24), { cx: 750, cy: 870 }), sted = (T, cx, cy) => T.map(t => t.slag + Math.round(t.x + cx) + ',' + Math.round(t.y + cy)).join(' ');
ok(sted(B, 750, 870) === sted(A, 700, 900), 'flyttes utsnittet, står utstyret på samme sted i kartet');
ok(L.lekeplass(rekt(0, 0, 6, 6)).length === 0, 'en flate under 60 m² får ingenting');
ok(L.lekeplass(P, { cx: 700, cy: 900, fri: () => false }).length === 0 && L.lekeplass(P, { cx: 700, cy: 900, fri: x => x < 0 }).every(t => t.x < 0), 'ingenting der det ikke er fritt');
// tennis: nettet midt på banen, på tvers av lengderetningen
const T = L.tennis(rekt(0, 0, 36, 18)), T2 = L.tennis(rekt(0, 0, 18, 36));
ok(T && Math.abs(T.x - 18) < 1e-9 && Math.abs(T.y - 9) < 1e-9 && Math.abs(Math.cos(T.a)) < 1e-9 && T.l === 12.8, 'tennisnettet står midt på banen, på tvers (bane langs x)');
ok(T2 && Math.abs(Math.sin(T2.a)) < 1e-9, 'bane langs y: nettet går langs x');
ok(L.tennis(rekt(0, 0, 100, 60)) === null && L.tennis(rekt(0, 0, 10, 10)) === null, 'for store og for små flater får ikke nett');

console.log(feil ? `${feil} FEIL` : 'lek3d ok'); process.exit(feil ? 1 : 0);
