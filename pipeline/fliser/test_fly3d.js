// Forlatte fly på oppstillingsplassene (spill/fly3d.js): reglene uten DOM.  node pipeline/fliser/test_fly3d.js
const F = require('../../site/dovre-fliser/spill/fly3d.js');
let feil = 0; const ok = (b, t) => { console.log((b ? 'ok   ' : 'FEIL ') + t); if (!b) feil++; };
const rekt = (x0, y0, w, h) => [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];

ok(F.areal(rekt(0, 0, 100, 50)) === 5000 && F.areal(rekt(0, 0, 100, 50).reverse()) === 5000, 'areal: uavhengig av retningen omrisset er tegnet');
ok(F.inni(rekt(0, 0, 100, 50), 50, 25) && !F.inni(rekt(0, 0, 100, 50), 150, 25) && !F.inni(rekt(0, 0, 100, 50), 50, -1), 'inni: punkt i og utenfor omrisset');

// en stor plass (300 × 150 m) får både rutefly og småfly
const stor = rekt(-150, -75, 300, 150), A = F.plasser(stor, { cx: 5000, cy: 9000 });
const typer = t => A.filter(f => f.type === t);
ok(typer('rutefly').length >= 1 && typer('rutefly').length <= F.REGLER.maksStore && typer('lett').length >= 2 && typer('lett').length <= F.REGLER.maksSmå, `stor plass: ${typer('rutefly').length} rutefly og ${typer('lett').length} småfly`);
ok(A.every(f => { const r = F.TYPER[f.type].spenn / 2; return f.x - r >= -150 && f.x + r <= 150 && f.y - r >= -75 && f.y + r <= 75; }), 'flyene står helt inne på plassen (med vingene)');
let nær = false; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) if (Math.hypot(A[i].x - A[j].x, A[i].y - A[j].y) < (F.TYPER[A[i].type].spenn + F.TYPER[A[j].type].spenn) / 2) nær = true;
ok(!nær, 'ingen fly står i hverandre');
ok(A.every(f => Math.abs(Math.cos(f.a)) < .3), 'flyene står på tvers av plassens lengderetning (litt skjevt)');
ok(JSON.stringify(F.plasser(rekt(-150, -75, 300, 150), { cx: 5000, cy: 9000 })) === JSON.stringify(A), 'samme plass gir samme fly');
// omrisset tegnet andre veien, og utsnittet flyttet: flyene står på samme sted i kartet
const B = F.plasser(rekt(-150, -75, 300, 150).reverse(), { cx: 5000, cy: 9000 }), C = F.plasser(rekt(-150 - 40, -75 + 25, 300, 150), { cx: 5040, cy: 8975 });
const sted = (L, cx, cy) => L.map(f => f.type + Math.round(f.x + cx) + ',' + Math.round(f.y + cy)).sort().join(' ');
ok(sted(B, 5000, 9000) === sted(A, 5000, 9000), 'omrisset tegnet andre veien gir de samme flyene');
ok(sted(C, 5040, 8975) === sted(A, 5000, 9000), 'flyttes utsnittet, står flyene på samme sted i kartet');
// jetfly bare på de største plassene (over 30 000 m²)
let jet = 0, jetLiten = 0; for (let k = 0; k < 20; k++) { jet += F.plasser(rekt(-200, -100, 400, 200), { cx: k * 1300, cy: k * 700 }).filter(f => f.type === 'jetfly').length; jetLiten += F.plasser(rekt(-80, -60, 160, 120), { cx: k * 1300, cy: k * 700 }).filter(f => f.type === 'jetfly').length; }
ok(jet >= 10 && jet <= 20 * F.REGLER.maksJet && jetLiten === 0, `jetfly står bare på plasser over 30 000 m² (${jet} på 20 store, ${jetLiten} på 20 mellomstore)`);
// små plasser
ok(F.plasser(rekt(0, 0, 25, 25)).length === 0, 'en plass under 900 m² får ingen fly');
const liten = F.plasser(rekt(0, 0, 90, 60), { cx: 123, cy: 456 });
ok(liten.every(f => f.type === 'lett'), 'en liten plass (5400 m²) får bare småfly');
let noen = 0; for (let k = 0; k < 30; k++) noen += F.plasser(rekt(0, 0, 90, 60), { cx: k * 977, cy: k * 313 }).length;
ok(noen >= 15 && noen <= 30 * F.REGLER.maksSmå, `småplasser har fly her og der (${noen} på 30 plasser)`);
// hindringer: ingen fly der det ikke er fritt
const sperret = F.plasser(stor, { cx: 5000, cy: 9000, fri: (x) => x < 0 });
ok(sperret.every(f => f.x + F.TYPER[f.type].spenn / 2 < 2), 'ingen fly der det ikke er fritt (hus, veg)');
// omrisset til hindringene
const o = F.omriss({ type: 'rutefly', x: 10, y: 20, a: 0 });
ok(o.length === 4 && Math.abs(o[1][0] - o[0][0] - F.TYPER.rutefly.l) < 1e-9 && Math.abs(o[2][1] - o[1][1] - 3) < 1e-9, 'omriss: flykroppens lengde og bredde');

console.log(feil ? `${feil} FEIL` : 'fly3d ok'); process.exit(feil ? 1 : 0);
