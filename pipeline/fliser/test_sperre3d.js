// Reglene for vegsperrer, røverposter og droner i 3D (spill/sperre3d.js): node pipeline/fliser/test_sperre3d.js
const assert = require('assert'), S = require('../../site/dovre-fliser/spill/sperre3d.js');
let n = 0; const ok = (v, t) => { assert(v, t); n++; };
// nærmeste veg: punktet 6 m fra en veg langs x
const veger = [{ w: 3.5, P: [[0, 0, 1], [100, 0, 3]] }, { w: 2, P: [[0, 80, 0], [0, 200, 0]] }];
const v = S.vegVed(veger, 40, 6, 45);
ok(v && Math.abs(v.d - 6) < 1e-9 && v.x === 40 && v.y === 0 && v.r === 0 && v.w === 3.5 && Math.abs(v.z - 1.8) < 1e-9, 'nærmeste veg, retning og høyde');
ok(S.vegVed(veger, 50, 60, 45) === null, 'ingen veg innen 45 m');
ok(S.vegVed(veger, -3, 150, 45).r === Math.PI / 2, 'vegen langs y har retning 90°');
ok(S.vegVed([], 0, 0, 45) === null && S.vegVed(null, 0, 0, 45) === null, 'uten veger');
// vegsperra: to biler på hver sin halvdel av vegen, på tvers; blokker på begge sider; skilt i begge retninger
const L = S.sperre(40, 0, 0, 3.5, 3);
ok(L.biler.length === 2 && L.blokker.length === 4 && L.dekk.length === 4 && L.tønner.length === 3 && L.skilt.length === 2 && L.bål.length === 1 && L.telt.length === 1, 'delene i sperra');
ok(L.biler[0][1] < 0 && L.biler[1][1] > 0 && L.biler.every(b => Math.abs(b[1]) < 3.5 && S.BILER.includes(b[3])), 'bilene står på hver sin halvdel av kjørebanen');
// på tvers: retningen er nær ±90° fra vegens
ok(L.biler.every(b => Math.abs(Math.abs(Math.sin(b[2])) - 1) < .05), 'bilene står på tvers av vegen');
// bilene står ikke i hverandre (minst 2 m mellom midtene langs vegen)
ok(Math.abs(L.biler[1][0] - L.biler[0][0]) >= 2, 'bilene står ikke i hverandre');
ok(L.blokker.some(b => b[0] < 40) && L.blokker.some(b => b[0] > 40), 'betongblokker foran og bak');
ok(L.tønner.filter(t => t[3]).length === 1, 'ei tønne brenner');
// alt utenom biler og blokker står utenfor kjørebanen
ok([...L.dekk, ...L.tønner, ...L.skilt, ...L.bål, ...L.telt, ...L.kasser].every(q => Math.abs(q[1]) > 3.5), 'resten står utenfor kjørebanen');
// samme sted og frø gir samme sperre; en dreid veg gir en dreid sperre
ok(JSON.stringify(S.sperre(40, 0, 0, 3.5, 3)) === JSON.stringify(L), 'fast for samme sted');
const D = S.sperre(0, 0, Math.PI / 2, 3.5, 3); ok(D.biler.every(b => Math.abs(b[0]) < 3.5), 'dreid veg: bilene ligger langs x');
// smal og bred veg: bredden holdes mellom 2,6 og 5 m
ok(S.sperre(0, 0, 0, 1, 1).biler.every(b => Math.abs(b[1]) >= 1.2) && S.sperre(0, 0, 0, 12, 1).biler.every(b => Math.abs(b[1]) <= 2.6), 'vegbredden holdes innenfor');
// røverposten: bål i midten, telt i ring, sandsekkbue, pickup
const P = S.post(10, 20, 2);
ok(P.bål.length === 1 && P.bål[0][0] === 10 && P.bål[0][1] === 20 && P.telt.length >= 2 && P.telt.length <= 3 && P.voll.length === 7 && P.biler.length === 1 && P.biler[0][3] === 'pickup', 'delene i posten');
ok(P.telt.every(t => { const d = Math.hypot(t[0] - 10, t[1] - 20); return d > 5 && d < 10; }), 'teltene står 6–9 m fra bålet');
ok(P.voll.every(q => Math.abs(Math.hypot(q[0] - 10, q[1] - 20) - 11) < 1e-6), 'vollen ligger 11 m ut');
ok(P.skilt.length === 0 && P.blokker.length === 0, 'posten har ikke skilt og blokker');
// den forlatte tankbilen: bilen i punktet, tønner og kasse bak
const T = S.forlattTankbil(100, 200, 0, 4);
ok(T.tankbil.length === 1 && T.tankbil[0][0] === 100 && T.tankbil[0][1] === 200 && T.tønner.length === 2 && T.kasser.length === 1 && T.biler.length === 0, 'delene ved tankbilen');
ok(T.tønner.every(q => q[0] < 95) && T.kasser.every(q => q[0] < 95), 'tønner og kasse står bak bilen');
// dronen: på vei = der den er; over målet = i sirkel, med krenging
const a = S.droneSted({ x: 5, y: 6, retning: 1, fase: 'flyr' }, 3); ok(a.x === 5 && a.y === 6 && a.r === 1 && a.krenging === 0, 'drone på vei');
const b = S.droneSted({ x: 0, y: 0, fase: 'over målet' }, 7), c = S.droneSted({ x: 0, y: 0, fase: 'over målet' }, 7 + S.REGLER.droneOmløp);
ok(Math.abs(Math.hypot(b.x, b.y) - S.REGLER.droneSirkel) < 1e-6 && b.krenging > 0 && Math.abs(b.x - c.x) < .05 && Math.abs(b.y - c.y) < .05, 'drone over målet sirkler');
// røverposten: mitraljøsa står på lasteplanet til pickupen (1,55 m bak midten av bilen)
{ const Pm = S.post(300, 400, 7), bil = Pm.biler[0], m = Pm.mitr[0];
  ok(Pm.mitr.length === 1 && bil[3] === 'pickup' && Math.abs(Math.hypot(m[0] - bil[0], m[1] - bil[1]) - 1.55) < 1e-6 && Math.abs((bil[0] - m[0]) * Math.sin(bil[2]) - (bil[1] - m[1]) * Math.cos(bil[2])) < 1e-6, 'mitraljøsa står på lasteplanet til pickupen'); }
console.log(`ok – vegsperre, røverpost og drone (${n} sjekker)`);
