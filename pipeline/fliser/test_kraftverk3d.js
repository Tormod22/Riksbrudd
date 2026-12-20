// Vannkraftverk i 3D (spill/kraftverk3d.js): reglene uten DOM.  node pipeline/fliser/test_kraftverk3d.js
const K = require('../../site/dovre-fliser/spill/kraftverk3d.js');
let feil = 0; const ok = (b, t) => { console.log((b ? 'ok   ' : 'FEIL ') + t); if (!b) feil++; };
const R = K.REGLER;

// diameter og hall etter ytelsen
ok(K.diameter(0) === .7 && K.diameter(20) === 1.2 && K.diameter(500) === 2.4, 'rørets diameter vokser med ytelsen (0,7–2,4 m)');
ok(K.hall(.4)[0] < K.hall(5)[0] && K.hall(5)[0] < K.hall(30)[0] && K.hall(30)[0] < K.hall(200)[0] && K.hall(undefined)[0] === 7, 'hallen vokser med ytelsen');

// en jevn li som stiger mot øst: 0,25 m per meter
const li = (x, y) => x * .25;
const o = K.oppover(0, 0, li);
ok(o && Math.abs(o.a) < 1e-9 && Math.abs(o.stig - 15) < 1e-9, 'bratteste retning er øst (15 m stigning over ringen)');
ok(K.oppover(0, 0, () => 100) === null && K.oppover(0, 0, (x, y) => x * .05) === null, 'flatt eller slakt terreng: ingen retning');
ok(K.oppover(0, 0, () => NaN) === null, 'ukjent høyde: ingen retning');

const P = K.rørgate(0, 0, li);
ok(P && P.length === R.maksLengde / R.steg + 1, `rørgata går oppover til den er ${R.maksLengde} m (${P && P.length} punkter)`);
ok(P.every((p, i) => !i || p.z > P[i - 1].z) && Math.abs(P[0].x - R.start) < 1e-9 && P.every(p => Math.abs(p.y) < 1e-6), 'hvert punkt ligger høyere enn det forrige, rett opp lia');
ok(Math.abs(P[P.length - 1].z - P[0].z - R.maksLengde * .25) < 1e-6, 'fallet stemmer med lia');
// lia flater ut etter 200 m: røret stopper der
const topp = (x, y) => Math.min(x, 200) * .3, P2 = K.rørgate(0, 0, topp);
ok(P2 && P2[P2.length - 1].x <= 200 + R.steg && P2[P2.length - 1].x >= 190, `røret stopper der lia flater ut (${Math.round(P2[P2.length - 1].x)} m)`);
// for kort eller for lite fall: ingen rørgate
ok(K.rørgate(0, 0, (x, y) => Math.min(x, 50) * .3) === null, 'en bakke på 50 m gir ingen rørgate');
ok(K.rørgate(0, 0, (x, y) => Math.min(x, 150) * .14) === null, 'under 25 m fall gir ingen rørgate');
// sperret (vann, hus): røret stopper, og blir det for kort, kommer det ikke
ok(K.rørgate(0, 0, li, x => x < 40) === null, 'sperret etter 40 m: ingen rørgate');
const P3 = K.rørgate(0, 0, li, x => x < 150); ok(P3 && P3[P3.length - 1].x < 150, 'røret stopper foran en sperring');
// stasjonsbygget står i vegen de første 25 m: røret begynner bak bygget
const P5 = K.rørgate(0, 0, li, x => x > 25); ok(P5 && Math.abs(P5[0].x - 32) < 1e-9, 'står et bygg i vegen, begynner røret bak det (32 m)');
// en dal som svinger: røret følger den bratteste vegen (svinger mot nord)
const sving = (x, y) => x * .2 + Math.max(0, x - 60) * y * .004, P4 = K.rørgate(0, 0, sving);
ok(P4 && P4[P4.length - 1].y > 30, `røret svinger dit det er brattest (y = ${P4 && Math.round(P4[P4.length - 1].y)})`);
ok(JSON.stringify(K.rørgate(0, 0, sving)) === JSON.stringify(P4), 'samme terreng gir samme rørgate');

// dalbunnen: en stasjon ved elva (terrenget stiger til begge sider, elva faller slakt) – ikke et punkt oppe i lia
const dal = (x, y) => 20 + Math.abs(y) * .4 + x * .03;
ok(K.iDalbunn(0, 0, dal) && !K.iDalbunn(0, 0, li) && !K.iDalbunn(0, 0, (x, y) => 600 - Math.hypot(x, y) * .3), 'nede ved elva er dalbunn; midt i lia og på en topp er det ikke');
ok(K.iDalbunn(0, 0, () => 5) && !K.iDalbunn(0, 0, () => NaN), 'flatt ved sjøen er dalbunn; ukjent høyde er det ikke');
// ankerblokker: første, siste og hvert tredje
const B = K.blokker(P);
ok(B[0] === 0 && B[B.length - 1] === P.length - 1 && B.includes(3) && B.includes(6) && !B.includes(4), 'ankerblokker i begge ender og ved hvert tredje punkt');

// bygg i nærheten
const hus = [[[10, 10], [20, 10], [20, 20], [10, 20]]];
ok(K.harBygg(hus, 0, 0) && !K.harBygg(hus, 80, 80) && !K.harBygg([], 0, 0) && !K.harBygg(null, 0, 0), 'bygg innen 40 m regnes som stasjonsbygget');
const O = K.hallOmriss(100, 50, Math.PI / 2, 12, 8);
ok(O.length === 4 && O.every(p => Math.abs(Math.abs(p[0] - 100) - 4) < 1e-9 && Math.abs(Math.abs(p[1] - 50) - 6) < 1e-9), 'hallens omriss dreies med hallen');

console.log(feil ? `${feil} FEIL` : 'kraftverk3d ok'); process.exit(feil ? 1 : 0);
