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
console.log(`ok – ${n} sjekker (havn3d)`);
