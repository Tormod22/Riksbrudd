// Tak over jernbanesporene (spill/sportak3d.js): reglene uten DOM.
const T = require('../../site/dovre-fliser/spill/sportak3d.js');
let n = 0; const ok = (b, t) => { n++; if (!b) { console.error('FEIL: ' + t); process.exitCode = 1; } };
const R = T.REGLER;
// prøvepunkter hver tredje meter langs sporet
const spor = [[[0, 0], [100, 0]], [[0, 5], [50, 5], [50, 60]]], Pk = T.prøvepunkter(spor);
ok(Pk.length > 60 && Pk.every((p, i) => i === 0 || Math.hypot(p[0] - Pk[i - 1][0], p[1] - Pk[i - 1][1]) <= R.steg + 1e-9 || p[1] !== Pk[i - 1][1]), 'punkter hver ' + R.steg + ' m (' + Pk.length + ')');
ok(Pk.some(p => p[0] === 100 && p[1] === 0) && Pk.some(p => p[0] === 50 && p[1] === 60), 'endepunktene er med');
ok(new Set(Pk.map(p => p.join())).size === Pk.length, 'ingen punkter to ganger i knekkene');
ok(T.prøvepunkter([]).length === 0 && T.prøvepunkter(null).length === 0, 'ingen spor: ingen punkter');
const G = T.rutenett(Pk);
// et tak tvers over sporet, et hus ved siden av, et hus som så vidt stikker inn over sporet
const tak = [[30, -4], [60, -4], [60, 9], [30, 9]], hus = [[30, 12], [45, 12], [45, 25], [30, 25]], hjørne = [[70, -12], [80, -12], [80, .4], [70, .4]];
ok(T.antallInni(tak, G) >= 15 && T.antallInni(hus, G) === 0, 'punktene inne i taket telles, ingen i huset ved siden av');
ok(T.erTak(tak, 5, G) && T.erTak(tak.slice().reverse(), 5, G), 'tak over sporet (begge omløpsretninger)');
ok(!T.erTak(hus, 5, G), 'hus ved siden av sporet er et hus');
ok(T.antallInni(hjørne, G) >= R.minPunkt && T.erTak(hjørne, 5, G), 'et bygg med ' + R.minPunkt + ' punkter inni regnes som tak');
ok(!T.erTak([[70, -12], [75, -12], [75, .4], [70, .4]], 5, G), 'et bygg som bare så vidt berører sporet (to punkter) er et hus');
ok(!T.erTak(tak, 20, G) && T.erTak(tak, 12, G), 'høye bygg over sporet er vanlige bygg');
ok(!T.erTak(tak, 5, null) && !T.erTak(tak, 5, T.rutenett([])) && !T.erTak(null, 5, G), 'uten spor eller omriss: ikke tak');
ok(T.antallInni(tak, G, 3) === 3, 'tellingen stopper når den har nok');
// rutenettet finner punktene også for omriss som går over flere ruter og negative koordinater
const G2 = T.rutenett(T.prøvepunkter([[[-200, -50], [200, -50]]]));
ok(T.erTak([[-150, -55], [150, -55], [150, -45], [-150, -45]], 5, G2), 'langt tak over flere ruter');
// stolpene: langs kantene, ikke i sporet
const avst = (x, y) => Math.min(Math.abs(y), Math.abs(y - 5)), S = T.stolper(tak, avst);
ok(S.length >= 4 && S.every(p => avst(p[0], p[1]) >= R.sporFri), 'ingen stolper i sporet (' + S.length + ')');
ok(S.every(p => T.inni(tak, p[0], p[1])), 'stolpene står innenfor takets kant');
ok(S.every((p, i) => S.every((q, j) => i === j || Math.hypot(p[0] - q[0], p[1] - q[1]) >= 1.5)), 'stolpene står ikke oppå hverandre');
ok(T.stolper(tak, () => 0).length === 0, 'bare spor under taket: ingen stolper');
const S2 = T.stolper(tak, () => 99); ok(S2.length >= 8 && S2.length <= 14, 'stolper hver ' + R.stolpe + ' m rundt et tak på 30 × 13 m (' + S2.length + ')');
// perrongtak ved siden av sporet: langt og smalt, uten bygningstype, tett inntil sporet
const pt = [[20, 3], [90, 3], [90, 9.5], [20, 9.5]], Gp = T.rutenett(T.prøvepunkter([[[0, 0], [120, 0]]]));
const m = T.mål(pt); ok(Math.abs(m.lengde - Math.hypot(70, 6.5)) < 1e-9 && Math.abs(m.bredde - 455 / m.lengde) < 1e-9, 'mål: ' + JSON.stringify(m));
ok(T.erPerrongtak(pt, { t: 1, h: 6 }, Gp) && T.erPerrongtak(pt, { t: 5 }, Gp), 'langt, smalt uthus inntil sporet er et perrongtak');
ok(!T.erTak(pt, 6, Gp), '… men det ligger ikke over sporet');
ok(!T.erPerrongtak(pt, { t: 1, mt: 415 }, Gp), 'bygg med bygningstype fra Matrikkelen er hus');
ok(!T.erPerrongtak(pt, { t: 12 }, Gp) && !T.erPerrongtak(pt, { t: 0 }, Gp), 'lager og boliger er hus');
ok(!T.erPerrongtak([[20, 3], [90, 3], [90, 20], [20, 20]], { t: 1 }, Gp), 'et bredt bygg er et hus');
ok(!T.erPerrongtak([[20, 3], [32, 3], [32, 9], [20, 9]], { t: 1 }, Gp), 'et kort bygg er et hus');
ok(!T.erPerrongtak(pt.map(p => [p[0], p[1] + 12]), { t: 1 }, Gp), 'langt fra sporet: hus');
ok(!T.erPerrongtak(pt, { t: 1, h: 20 }, Gp) && !T.erPerrongtak(pt, { t: 1 }, null) && !T.erPerrongtak(pt, null, Gp), 'høyt bygg, ingen spor eller ingen egenskaper: ikke perrongtak');
ok(Math.abs(T.kantAvstand(pt, 50, 0) - 3) < 1e-9 && T.kantAvstand(pt, 20, 3) === 0, 'avstand til kanten');
ok(T.antallNær(pt, Gp, 7) >= 20 && T.antallNær(pt, Gp, 1) === 0 && T.antallNær(pt, Gp, 7, 5) === 5, 'punkter innen 7 m fra omrisset');
const ms = T.midtstolper(pt); ok(ms.length >= 8 && ms.length <= 10 && ms.every(p => Math.abs(p[1] - 6.25) < 1e-9 && p[0] > 21 && p[0] < 89), 'én rad stolper midt under perrongtaket (' + ms.length + ')');
ok(ms.every((p, i) => i === 0 || Math.abs(p[0] - ms[i - 1][0] - (ms[1][0] - ms[0][0])) < 1e-9), 'jevnt mellom stolpene');
// takhøyden
ok(T.takHøyde(3) === R.takHøyde[0] && T.takHøyde(6) === 6 && T.takHøyde(11) === R.takHøyde[1] && T.takHøyde(undefined) === R.takHøyde[0], 'takhøyden holdes mellom ' + R.takHøyde.join(' og ') + ' m');
if (!process.exitCode) console.log('sportak3d ok (' + n + ' sjekker)');
