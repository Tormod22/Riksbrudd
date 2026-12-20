// Reglene for oljeterminalene i 3D (spill/terminal3d.js): hvilke anlegg som får utstyr, og hvor enhetene settes.
const T = require('../../site/dovre-fliser/spill/terminal3d.js');
let n = 0; const ok = (b, t) => { n++; if (!b) { console.error('FEIL: ' + t); process.exitCode = 1; } };
const o = (navn, type, fase, funksjon, x, y) => ({ e: { navn, type, fase, funksjon }, deler: [[x, y]], bb: [x, y, x, y] });
const OLJE = [o('OSEBERG A', 0, 'in service', 'drilling - processing', -166348, 6768090), o('KÅRSTØ', 3, 'in service', 'landfall - processing', -39159, 6608909),
  o('NATURKRAFT', 3, 'in service', 'gas power plant', -39159, 6608909), o('KLAB', 3, 'in service', 'export point', -39159, 6608905), o('KALSTØ', 3, 'in service', 'landfall', -56639, 6618244),
  o('SLAGENTANGEN', 3, 'shut down', 'processing', 245659, 6584000), o('STURE', 3, 'in service', 'landfall - processing', -54019, 6763461), o('LISTA', 3, 'in service', null, 8165, 6479049),
  { e: { navn: 'UTEN STED', type: 3, fase: 'in service', funksjon: 'processing' } }];
const S = T.steder(OLJE);
ok(S.length === 2, 'to anlegg (Kårstø og Sture), fikk ' + S.length);
ok(S[0].navn.join() === 'KÅRSTØ,NATURKRAFT' && S[0].x === -39159, 'Kårstø og Naturkraft er ett anlegg: ' + JSON.stringify(S[0]));
ok(!S.some(s => /KALSTØ|SLAGEN|LISTA|OSEBERG|KLAB|UTEN/.test(s.navn.join())), 'ilandføring uten prosess, nedlagt, plattform og anlegg uten sted er ikke med');
ok(T.steder(null).length === 0 && T.steder([]).length === 0, 'tom liste');

// alt ledig: fullt anlegg
const sted = { x: -39159, y: 6608909 }, alt = () => true, E = T.enheter(sted, alt);
const fakler = E.filter(e => e.type === 'fakkel'), R = T.REGLER;
ok(E.length === R.maks + 1, 'maks enheter + fakkel, fikk ' + E.length);
ok(fakler.length === 1 && E[E.length - 1].type === 'fakkel', 'én fakkel, sist');
ok(Math.hypot(fakler[0].X - sted.x, fakler[0].Y - sted.y) > R.radius * R.fakkelFra, 'fakkelen står i ytterkanten');
ok(E.every(e => Math.hypot(e.X - sted.x, e.Y - sted.y) <= R.radius), 'alle innenfor radien');
ok(E.every(e => e.X % R.rute === 0 && e.Y % R.rute === 0), 'tomtene ligger i rutenettet som står fast i kartet');
ok(E.every((a, i) => E.every((b, j) => i === j || Math.hypot(a.X - b.X, a.Y - b.Y) >= R.rute)), 'ingen tomter oppå hverandre');
ok(['kolonner', 'tank', 'kuler', 'rør'].every(t => E.some(e => e.type === t)), 'alle slagene er med');
ok(E.every(e => e.f >= 0 && e.f < 1), 'f mellom 0 og 1');
// samme svar hver gang, og nesten det samme når midten flyttes litt (rutenettet står fast)
ok(JSON.stringify(T.enheter(sted, alt)) === JSON.stringify(E), 'samme svar hver gang');
const E2 = T.enheter({ x: sted.x + 7, y: sted.y - 5 }, alt), felles = E2.filter(e => E.some(q => q.X === e.X && q.Y === e.Y && q.type === e.type)).length;
ok(felles >= E.length - 6, 'flyttet midt gir nesten de samme enhetene (' + felles + ' av ' + E.length + ')');
// nærmest midten først (utenom fakkelen)
const D = E.slice(0, -1).map(e => Math.hypot(e.X - sted.x, e.Y - sted.y));
ok(D.every((d, i) => i === 0 || d >= D[i - 1] - 1e-9), 'nærmest midten først');
// ledig bare øst for midten: ingenting vest, og fri spørres med radien
let spurt = 0, radOk = true; const øst = (X, Y, r) => { spurt++; if (r !== R.fri) radOk = false; return X > sted.x + 30; };
const E3 = T.enheter(sted, øst);
ok(E3.length > 3 && E3.every(e => e.X > sted.x + 30), 'bare ledige tomter brukes');
ok(spurt > 100 && radOk, 'fri spørres for hver tomt med tomtens radius');
// ingenting ledig, og for få til fakkel
ok(T.enheter(sted, () => false).length === 0, 'ingenting ledig gir ingenting');
let k = 0; const få = T.enheter(sted, () => ++k <= 3);
ok(!få.some(e => e.type === 'fakkel'), 'under ' + R.minst + ' enheter: ingen fakkel');
ok(T.enheter(sted, alt, { maks: 5 }).filter(e => e.type !== 'fakkel').length === 5, 'eget tak');
// andelene summerer under 1 (noen tomter står tomme)
ok(R.andel.reduce((s, a) => s + a[1], 0) < 1, 'noen tomter står tomme');
// tankens omriss
const P = T.tankOmriss(10, 20); ok(P.length === 8 && P.every(p => Math.abs(Math.hypot(p[0] - 10, p[1] - 20) - 16.8) < 1e-9), 'åttekant rundt tanken');
if (!process.exitCode) console.log('terminal3d ok (' + n + ' sjekker)');
