// Ting i hagene (spill/hage3d.js): reglene uten DOM.
const H = require('../../site/dovre-fliser/spill/hage3d.js');
let feil = 0, n = 0; const ok = (b, t) => { n++; if (!b) { feil++; console.log('FEIL', t); } };
const R = H.REGLER;
// hvem får hva
const tell = (tett) => { const T = { trampoline: 0, møbler: 0, stativ: 0, mc: 0, ved: 0, atv: 0, ingen: 0 }; for (let i = 1; i <= 4000; i++) T[H.velg({ kl: 'hus', i, tett }, 120) || 'ingen']++; return T; };
const land = tell(5), by = tell(60);
ok(Math.abs(land.trampoline / 4000 - R.andel.trampoline) < .03 && Math.abs(land.møbler / 4000 - R.andel.møbler) < .03 && Math.abs(land.stativ / 4000 - R.andel.stativ) < .03, 'andelene stemmer: ' + JSON.stringify(land));
ok(Math.abs(land.mc / 4000 - R.andel.mc) < .02 && Math.abs(land.atv / 4000 - R.landAtv) < .02 && by.atv === 0, 'motorsykler ved eneboligene, firehjulinger bare på landet: ' + JSON.stringify([land.mc, land.atv, by.atv]));
ok(by.trampoline === 0 && by.møbler + by.stativ < (land.møbler + land.stativ) * .6 && by.møbler > 0, 'færre i bykjernen, og ingen trampoliner: ' + JSON.stringify(by));
ok(H.velg({ kl: 'leil', i: 3 }, 120) === null && H.velg({ kl: 'hus', i: 3 }, 40) === null && H.velg({ kl: 'hus', i: 3 }, 500) === null && H.velg(null, 100) === null, 'bare eneboliger av vanlig størrelse');
ok(H.velg({ kl: 'hus', i: 77, tett: 3 }, 100) === H.velg({ kl: 'hus', i: 77, tett: 3 }, 180), 'samme hus gir samme ting');
// plassen
const hus = [[0, 0], [12, 0], [12, 8], [0, 8]], inni = (x, y) => x > -2 && x < 14 && y > -2 && y < 10, fri = (x, y) => !inni(x, y);
for (const [P, navn] of [[hus, 'mot klokka'], [hus.slice().reverse(), 'med klokka']]) for (const i of [1, 2, 3, 4, 5, 6]) {
  const p = H.plass(P, fri, 2.3, i); ok(p && !inni(p[0], p[1]) && (p[0] < -4 || p[0] > 16 || p[1] < -4 || p[1] > 12), navn + ' hus ' + i + ': står utenfor huset med luft');
  ok(p && Math.min(Math.abs(p[0] + (R.luft + 2.3)), Math.abs(p[0] - 12 - (R.luft + 2.3)), Math.abs(p[1] + (R.luft + 2.3)), Math.abs(p[1] - 8 - (R.luft + 2.3))) < 1e-6, navn + ' hus ' + i + ': rett ut fra en vegg'); }
const sider = new Set(); for (let i = 1; i <= 40; i++) { const p = H.plass(hus, fri, 2.3, i); sider.add(p[1] < 0 ? 's' : p[1] > 8 ? 'n' : p[0] < 0 ? 'v' : 'ø'); } ok(sider.size >= 3, 'ikke alltid samme side av huset (' + [...sider].join('') + ')');
// bare nordsiden er ledig
const pn = H.plass(hus, (x, y) => fri(x, y) && y > 9, 2.3, 9); ok(pn && pn[1] > 8, 'finner den ledige siden');
ok(H.plass(hus, () => false, 2.3, 9) === null && H.plass([[0, 0], [3, 0], [3, 3], [0, 3]], () => true, 2.3, 9) === null, 'ingen plass, eller for korte vegger: ingenting');
ok(JSON.stringify(H.plass(hus, fri, 2.3, 9)) === JSON.stringify(H.plass(hus, fri, 2.3, 9)), 'samme hus gir samme plass');
// aldri rett foran døra
let foran = 0; for (let i = 1; i <= 40; i++) { const d = { x: 6, y: 0 }, p = H.plass(hus, fri, 2.3, i, d); if (!p || Math.hypot(p[0] - d.x, p[1] - d.y) < 2.3 + R.luft + 2) foran++; } ok(foran === 0, 'ingen ting rett foran døra (' + foran + ')');
// hyttene: vedstabel, utedo, bålplass – ingen trampoliner; på landet av og til en vedstabel ved eneboligene
const hy = { ved: 0, utedo: 0, bål: 0, atv: 0, ingen: 0, annet: 0 }; for (let i = 1; i <= 4000; i++) { const v = H.velg({ kl: 'hytte', i }, 60); if (v === null) hy.ingen++; else if (v in hy) hy[v]++; else hy.annet++; }
ok(hy.annet === 0 && Math.abs(hy.ved / 4000 - R.hytte.ved) < .03 && Math.abs(hy.utedo / 4000 - R.hytte.utedo) < .03 && Math.abs(hy.bål / 4000 - R.hytte.bål) < .03 && Math.abs(hy.atv / 4000 - R.hytte.atv) < .03, 'hyttene: ' + JSON.stringify(hy));
// på fjellet er hyttas firehjuling en snøscooter med slede
let sc = 0, atvFjell = 0, atvLav = 0; for (let i = 1; i <= 4000; i++) { const f = H.velg({ kl: 'hytte', i, moh: 900 }, 60), l = H.velg({ kl: 'hytte', i, moh: 100 }, 60); if (f === 'scooter') sc++; if (f === 'atv') atvFjell++; if (l === 'atv') atvLav++; if ((f === 'scooter') !== (l === 'atv')) sc = -1e9; }
ok(sc === atvLav && sc > 300 && atvFjell === 0, 'snøscooter over ' + R.snøMoh + ' moh. (' + sc + ', ' + atvFjell + ')');
ok(H.velg({ kl: 'hus', i: 5, tett: 2, moh: 900 }, 120) !== 'scooter', 'ingen snøscooter ved eneboliger');
ok(H.velg({ kl: 'hytte', i: 3 }, 10) === null && H.velg({ kl: 'hytte', i: 3 }, 400) === null, 'bare hytter av vanlig størrelse');
let vedLand = 0, vedBy = 0; for (let i = 1; i <= 4000; i++) { if (H.velg({ kl: 'hus', i, tett: 2 }, 120) === 'ved') vedLand++; if (H.velg({ kl: 'hus', i, tett: 20 }, 120) === 'ved') vedBy++; }
ok(vedLand > 150 && vedLand < 480 && vedBy === 0, 'vedstabel ved eneboliger bare på landet (' + vedLand + ', ' + vedBy + ')');
// utrykningskjøretøy etter bygningstypen fra Matrikkelen
ok(H.velg({ kl: 'kontor', mt: 821, i: 4 }, 400) === 'politibil' && H.velg({ kl: 'lager', mt: 822, i: 4 }, 400) === 'brannbil' && H.velg({ kl: 'sykehus', mt: 719, i: 4 }, 4000) === 'ambulanse' && H.velg({ kl: 'kontor', mt: 731, i: 4 }, 300) === 'ambulanse', 'politibil, brannbil og ambulanse ved riktig bygg');
ok(H.velg({ kl: 'kontor', mt: 821, i: 4 }, 100) === null && H.velg({ kl: 'kontor', mt: 661, i: 4 }, 400) === null && H.velg({ kl: 'sykehus', i: 4 }, 4000) === null, 'ikke ved små bygg, andre bygningstyper eller uten bygningstype');
let utr = 0; for (let i = 1; i <= 1000; i++) if (H.velg({ kl: 'lager', mt: 822, i }, 400)) utr++; ok(Math.abs(utr / 1000 - R.utrykningAndel) < .04, 'de fleste brannstasjonene har en bil ute (' + utr + ')');
ok(H.SLAG.every(n => R.radius[n] > 0), 'alle slag har en radius');
console.log(feil ? `${feil} av ${n} FEIL` : `hage3d: ${n} sjekker ok`); process.exit(feil ? 1 : 0);
