// Tester plasseringen av containere og kaikran ved en havn (site/dovre-fliser/spill/havn3d.js): node pipeline/fliser/test_havn3d.js
const assert = require('assert'), H = require('../../site/dovre-fliser/spill/havn3d.js');
let n = 0; const ok = (b, t) => { assert.ok(b, t); n++; };
// kaia ligger i (0, 0); sjøen er alt med y < 0, land ellers; et hus ligger rett nord for kaia
const land = (x, y) => y >= 2, hus = (x, y) => Math.abs(x) < 12 && y > 8 && y < 30, fri = (x, y) => land(x, y) && !hus(x, y), flatt = () => 1.5;
const p = H.plasser(0, 0, fri, flatt, 8, 3);
ok(p && p.containere.length >= 5 * 3 && p.containere.length % 5 === 0, 'havna får en stabel containere');
for (let k = 0; k < p.containere.length; k += 5) ok(fri(p.containere[k], p.containere[k + 1]), 'ingen container i sjøen eller i huset');
ok(p.containere.some((v, i) => i % 5 === 2 && v > 2), 'noen containere står oppå andre');
ok(p.kran && fri(p.kran[0], p.kran[1]) && Math.hypot(p.kran[0], p.kran[1]) < Math.hypot(p.sted[0], p.sted[1]), 'kranen står på land mellom kaia og stabelen');
ok(JSON.stringify(H.plasser(0, 0, fri, flatt, 8, 3)) === JSON.stringify(p), 'samme havn gir samme plasser');
ok(H.plasser(0, 0, () => false, flatt, 8, 3) === null, 'ingen plass: ingen havn');
ok(H.plasser(0, 0, fri, () => 40, 8, 3) === null, 'for høyt over sjøen: ingen havn');
// havnelageret: i forlengelsen av stabelen der det er plass, med porten mot en ledig ende
const åpen = (x, y) => y >= 2, p2 = H.plasser(0, 0, åpen, flatt, 8, 3);
ok(p2.lager && p2.lager.length === 5 && åpen(p2.lager[0], p2.lager[1]) && Math.abs(Math.hypot(p2.lager[0] - p2.sted[0], p2.lager[1] - p2.sted[1]) - 21) < 1e-6, 'lageret står 21 m fra stabelen, på land');
{ const fri = åpen, [lx, ly, , r] = p2.lager; ok(fri(lx + Math.cos(r) * 11.5, ly + Math.sin(r) * 11.5), 'porten vender mot ledig plass'); ok([0, 1, 2, 3, 4, 5].every(q => fri(lx + Math.cos(q * 1.047) * 9.5, ly + Math.sin(q * 1.047) * 9.5)), 'hallen har plass rundt seg'); }
// trangt (bare en stripe på 24 m langs kaia): stabel, men ikke noe lager
const trang = H.plasser(0, 0, (x, y) => åpen(x, y) && Math.hypot(x - p2.sted[0], y - p2.sted[1]) < 12, flatt, 8, 3);
ok(trang && trang.containere.length && trang.lager === null, 'uten plass til hallen: bare stabelen');
console.log(`ok – ${n} sjekker (havn3d)`);
