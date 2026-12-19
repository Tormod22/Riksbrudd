// Forlatte tog på sporene (spill/tog3d.js): reglene uten DOM.  node pipeline/fliser/test_tog3d.js
const T = require('../../site/dovre-fliser/spill/tog3d.js');
let feil = 0; const ok = (b, t) => { console.log((b ? 'ok   ' : 'FEIL ') + t); if (!b) feil++; };

// 1 togsettene
const alle = []; for (let i = 0; i < 400; i++) alle.push(T.sett(i / 400, i % 2 === 0));
ok(alle.every(s => s.length >= 3 && s.length <= 9 && s.every(t => T.VOGNER[t])), 'togsett: 3–9 vogner av kjente typer');
ok(alle.every((s, i) => !s.includes(i % 2 === 0 ? 'diesellok' : 'ellok')), 'togsett: el-lok på elektrisk bane, diesellok ellers');
ok(alle.every(s => s.slice(1).every(t => t !== 'ellok' && t !== 'diesellok')), 'togsett: loket står bare forrest');
ok(alle.some(s => s[1] === 'person') && alle.some(s => s.includes('tank')) && alle.some(s => s.includes('tømmer')) && alle.some(s => s.includes('container')) && alle.some(s => s[0] === 'gods' || s[0] === 'tank' || s[0] === 'tømmer' || s[0] === 'container'),
  'togsett: persontog, godstog med alle vognslagene og hensatte vogner uten lok finnes');
ok(alle.every(s => s[1] !== 'person' || s.slice(1).every(t => t === 'person')), 'togsett: et persontog har bare personvogner');
ok(JSON.stringify(T.sett(.37, true)) === JSON.stringify(T.sett(.37, true)), 'togsett: samme tall gir samme tog');

// 2 langs linja
const P = [[0, 0, 0], [100, 0, 1], [100, 100, 3]], L = T.lengder(P);
ok(L[2] === 200 && T.langs(P, L, 50)[0] === 50 && Math.abs(T.langs(P, L, 50)[2] - .5) < 1e-9 && T.langs(P, L, 150)[1] === 50 && T.langs(P, L, 999)[1] === 100 && T.langs(P, L, -5)[0] === 0, 'langs: punktet s meter ut langs linja, med høyden');

// 3 plassering: et rett spor på 3 km (punkt hver 5. m) gjennom mange ruter
const spor = (x0, y0, dx, dy, n, el) => ({ el, P: Array.from({ length: n }, (_, i) => [x0 + dx * i, y0 + dy * i, i * .01]) });
const b1 = spor(-1500, 40, 5, 0, 601, true), tog = T.plasser([b1], { cx: 1000, cy: 2000, by: () => true });
ok(tog.length >= 1 && tog.length <= T.REGLER.maksTog, `plassering: 3 km spor i tettsted gir tog (${tog.length})`);
const V = [].concat(...tog.map(t => t.vogner));
ok(V.every(v => Math.abs(v.y - 40) < 1e-6 && v.x > -1500 && v.x < 1500), 'plassering: vognene står på sporet');
ok(V.every(v => Math.abs(v.a) < 1e-6 && Math.abs(v.st - Math.atan2(.01, 5)) < 1e-3), 'plassering: retning og stigning følger sporet');
ok(V.every(v => Math.abs(v.z - ((v.x + 1500) / 5 * .01 + T.REGLER.skinne)) < .02), 'plassering: vogna står på skinnetoppen');
let overlapp = false; for (const t of tog) for (let i = 1; i < t.vogner.length; i++) { const a = t.vogner[i - 1], b = t.vogner[i]; if (Math.abs(b.x - a.x) < (T.VOGNER[a.type].l + T.VOGNER[b.type].l) / 2 + .5) overlapp = true; }
ok(!overlapp, 'plassering: vognene står etter hverandre uten å gå i hverandre');
ok(tog.every(t => { const p = t.vogner.filter(v => v.type === 'person'); return p.every(v => v.f === p[0].f); }), 'plassering: personvognene i ett tog har samme farge');
let kryss = false; for (let i = 0; i < tog.length; i++) for (let j = i + 1; j < tog.length; j++) if (tog[i].fra < tog[j].til && tog[i].til > tog[j].fra) kryss = true;
ok(!kryss, 'plassering: to tog på samme spor står ikke i hverandre');
ok(JSON.stringify(T.plasser([spor(-1500, 40, 5, 0, 601, true)], { cx: 1000, cy: 2000, by: () => true })) === JSON.stringify(tog), 'plassering: samme sted gir samme tog');
// et annet utsnitt over det samme sporet (flyttet 300 m): togene midt i står på samme sted i kartet
const tog2 = T.plasser([spor(-1800, 40, 5, 0, 721, true)], { cx: 1300, cy: 2000, by: () => true, maksTog: 99, maksVogner: 999 }), togA = T.plasser([b1], { cx: 1000, cy: 2000, by: () => true, maksTog: 99, maksVogner: 999 });
const verden = (tg, cx) => new Set([].concat(...tg.map(t => t.vogner)).map(v => Math.round(v.x + cx) + ':' + v.type));
const A = verden(togA, 1000), B = verden(tog2, 1300), felles = [...A].filter(k => B.has(k)).length;
ok(felles >= A.size * .6, `plassering: flyttes utsnittet, står togene på samme sted i kartet (${felles} av ${A.size} vogner felles)`);
// utenfor tettsted er det færre tog
let by = 0, land = 0; for (let k = 0; k < 40; k++) { const b = spor(-1500, 40 + k * 700, 5, 0, 601, false); by += T.plasser([b], { cx: 0, cy: 0, by: () => true, maksTog: 99, maksVogner: 999 }).length; land += T.plasser([spor(-1500, 40 + k * 700, 5, 0, 601, false)], { cx: 0, cy: 0, maksTog: 99, maksVogner: 999 }).length; }
ok(land > 0 && by > land * 1.5, `plassering: flere tog i tettstedene (${by}) enn utenfor (${land})`);
// et kort spor får ingen tog, og toget stopper foran en veg
ok(T.plasser([spor(0, 0, 5, 0, 8, true)], { by: () => true }).length === 0, 'plassering: et kort sporstykke (35 m) får ikke tog');
const fri = T.plasser([b1], { cx: 1000, cy: 2000, by: () => true, maksTog: 1 })[0], x1 = fri.vogner[1].x;
const sperret = T.plasser([spor(-1500, 40, 5, 0, 601, true)], { cx: 1000, cy: 2000, by: () => true, maksTog: 99, opptatt: (x) => Math.abs(x - (x1 + 30)) < 4 });
ok(sperret.every(t => t.vogner.every(v => Math.abs(v.x - (x1 + 30)) > T.VOGNER[v.type].l * .34)), 'plassering: ingen vogn står over vegen som krysser sporet');
// taket
const mange = Array.from({ length: 30 }, (_, k) => spor(-1500, 40 + k * 510, 5, 0, 601, true)), tak = T.plasser(mange, { by: () => true });
ok(tak.length <= T.REGLER.maksTog && [].concat(...tak.map(t => t.vogner)).length <= T.REGLER.maksVogner, 'plassering: taket på tog og vogner holdes');

// 4 omrisset til hindringene
const o = T.omriss({ type: 'person', x: 10, y: 20, a: Math.PI / 2 });
ok(o.length === 4 && o.every(p => Math.abs(p[0] - 10) <= 1.5 + 1e-9 && Math.abs(p[1] - 20) <= 12 + 1e-9) && o.some(p => Math.abs(p[1] - 20) > 11.9), 'omriss: rektangel i vognas lengde, dreid etter retningen');

console.log(feil ? `${feil} FEIL` : 'tog3d ok'); process.exit(feil ? 1 : 0);
