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

// fotballbanen: hjørneflagg og innbytterbenker
{ const f = { sx: 100, sy: 50, ux: 1, uy: 0, vx: 0, vy: 1, lu: 100, lv: 64 }, F = L.fotball(f), fl = F.filter(t => t.slag === 'hjørneflagg'), ib = F.filter(t => t.slag === 'innbytter');
  ok(fl.length === 4 && fl.every(t => Math.abs(Math.abs(t.x - 100) - 49.4) < 1e-6 && Math.abs(Math.abs(t.y - 50) - 31.4) < 1e-6), 'fire hjørneflagg i hjørnene');
  ok(ib.length === 2 && ib.every(t => Math.abs(t.y - (50 + 32 + 2.6)) < 1e-6 && Math.abs(Math.abs(t.x - 100) - 7) < 1e-6), 'to innbytterbenker utenfor sidelinja, 7 m fra midtlinja');
  // forsiden (+y i modellen) peker inn mot banen
  ok(ib.every(t => Math.abs(-Math.sin(t.a)) < 1e-9 && Math.abs(Math.cos(t.a) + 1) < 1e-9), 'benkene vender mot banen');
  const ib2 = L.fotball(f, (x, y) => y < 80).filter(t => t.slag === 'innbytter'); ok(ib2.length === 2 && ib2.every(t => t.y < 20 && Math.abs(Math.cos(t.a) - 1) < 1e-9), 'opptatt på den ene siden: benkene står på den andre');
  ok(L.fotball(f, () => false).filter(t => t.slag === 'innbytter').length === 0 && L.fotball(f, () => false).length === 4, 'ikke ledig på noen side: bare hjørneflagg');
  ok(L.fotball({ sx: 0, sy: 0, ux: 1, uy: 0, vx: 0, vy: 1, lu: 30, lv: 18 }).length === 0 && L.fotball(null).length === 0, 'små baner får ingenting');
  const skrå = L.fotball({ sx: 0, sy: 0, ux: .6, uy: .8, vx: -.8, vy: .6, lu: 100, lv: 60 }).filter(t => t.slag === 'innbytter');
  ok(skrå.every(t => { const fx = -Math.sin(t.a), fy = Math.cos(t.a); return fx * t.x + fy * t.y < -30; }), 'skrå bane: benkene vender inn mot midten'); }

// barnehagen: inngjerdet uteområde inntil en vegg
{ const hus = rekt(-10, -6, 20, 12), g = L.gård(hus), B = L.REGLER.barnehage;
  ok(g && g.b === 14 && g.d === 9, 'barnehagen får det største uteområdet (14 × 9 m) når det er plass');
  // rektangelet ligger utenfor huset, B.luft fra veggen
  const ut = Math.abs(g.x) > 10 ? Math.abs(g.x) - 10 : Math.abs(g.y) - 6;
  ok(Math.abs(ut - (B.luft + g.d / 2)) < 1e-9, `uteområdet ligger ${B.luft} m fra veggen`);
  const T = L.barnehage(g, 77), lek = T.filter(t => t.slag !== 'stakitt'), st = T.filter(t => t.slag === 'stakitt');
  ok(lek.length === 4 && new Set(lek.map(t => t.slag)).size === 4 && lek.some(t => t.slag === 'sandkasse') && lek.some(t => t.slag === 'huske') && lek.some(t => t.slag === 'sklie'), 'fire ulike lekeapparater på 14 m (sandkasse, huske og sklie er med)');
  const lokal = t => [(t.x - g.x) * g.tx + (t.y - g.y) * g.ty, (t.x - g.x) * g.nx + (t.y - g.y) * g.ny];
  ok(lek.every(t => { const [p, q] = lokal(t); return Math.abs(p) < g.b / 2 - 1.5 && Math.abs(q) < 1; }), 'apparatene står inne i uteområdet');
  let tett = false; for (let i = 0; i < lek.length; i++) for (let j = i + 1; j < lek.length; j++) if (Math.hypot(lek[i].x - lek[j].x, lek[i].y - lek[j].y) < 3.4) tett = true;
  ok(!tett, 'apparatene står ikke oppå hverandre');
  ok(st.length >= 12 && st.every(t => { const [p, q] = lokal(t); return Math.abs(Math.abs(p) - g.b / 2) < 1e-6 || Math.abs(q - g.d / 2) < 1e-6; }), `stakitt på de tre sidene som ikke vender mot bygget (${st.length} biter)`);
  ok(!st.some(t => { const [p, q] = lokal(t); return Math.abs(q - g.d / 2) < 1e-6 && Math.abs(p) < B.port / 2; }), 'åpning (port) midt på yttersiden');
  ok(JSON.stringify(L.barnehage(g, 77)) === JSON.stringify(T) && JSON.stringify(L.barnehage(g, 78).map(t => t.slag)) !== undefined, 'samme bygg gir samme uteområde');
  // ikke foran døra, og ikke der det ikke er fritt
  const g2 = L.gård(hus, () => true, null, { x: g.x - g.nx * (B.luft + g.d / 2), y: g.y - g.ny * (B.luft + g.d / 2) });
  ok(g2 && (Math.abs(g2.x - g.x) > 1 || Math.abs(g2.y - g.y) > 1), 'uteområdet legges ikke foran døra');
  ok(L.gård(hus, () => false) === null, 'ingen ledig plass: ikke noe uteområde');
  const g3 = L.gård(hus, (x, y) => y < -6);
  ok(g3 && g3.y < -6 && g3.ny < 0, 'bare ledig på sørsiden: uteområdet ligger der');
  // et lite bygg får et mindre område
  const g4 = L.gård(rekt(-4, -4, 8, 8));
  ok(g4 && g4.b === 8 && L.barnehage(g4, 5).filter(t => t.slag !== 'stakitt').length === 2, 'et lite bygg (8 m vegger) får 8 × 6 m med to apparater'); }


// skolegården: basketkurver, bordtennisbord og benker inntil en vegg
{ const skole = rekt(-20, -8, 40, 16), S = L.REGLER.skole, g = L.gård(skole, () => true, null, null, S);
  ok(g && g.b === 16 && g.d === 10, 'skolen får den største skolegården (16 × 10 m)');
  const T = L.skolegård(g, 9), kurv = T.filter(t => t.slag === 'kurv'), bord = T.filter(t => t.slag === 'bordtennis'), benk = T.filter(t => t.slag === 'benk');
  ok(kurv.length === 2 && bord.length === 1 && benk.length === 2, 'to kurver, ett bordtennisbord og to benker');
  // kurvene vender mot hverandre: modellens +x peker mot den andre kurven
  const mot = (a, b) => Math.cos(a.a) * (b.x - a.x) + Math.sin(a.a) * (b.y - a.y);
  ok(mot(kurv[0], kurv[1]) > 10 && mot(kurv[1], kurv[0]) > 10, 'kurvene vender mot hverandre');
  // benkene vender ut i gården (modellens +y = bort fra veggen)
  ok(benk.every(t => Math.abs(-Math.sin(t.a) - g.nx) < 1e-9 && Math.abs(Math.cos(t.a) - g.ny) < 1e-9), 'benkene vender ut i gården');
  const lokal = t => [(t.x - g.x) * g.tx + (t.y - g.y) * g.ty, (t.x - g.x) * g.nx + (t.y - g.y) * g.ny];
  ok(T.every(t => { const [p, q] = lokal(t); return Math.abs(p) <= g.b / 2 && Math.abs(q) <= g.d / 2; }), 'alt står inne i skolegården');
  ok(L.gård(rekt(-4, -4, 8, 8), () => true, null, null, S) === null, 'et bygg med korte vegger får ingen skolegård');
  ok(JSON.stringify(L.skolegård(g, 9)) === JSON.stringify(T), 'samme skole gir samme skolegård'); }

console.log(feil ? `${feil} FEIL` : 'lek3d ok'); process.exit(feil ? 1 : 0);
