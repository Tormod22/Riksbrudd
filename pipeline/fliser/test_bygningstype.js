// Test: bygningstypen fra Matrikkelen i spillet (site/dovre-fliser/spill/bygningstype.js) og at lut og leting bruker den.
// node pipeline/fliser/test_bygningstype.js
const S = '../../site/dovre-fliser/spill/';
const BT = require(S + 'bygningstype.js'), Lut = require(S + 'lut.js'), Leting = require(S + 'leting.js');
let feil = 0; const sjekk = (ok, t) => { if (!ok) feil++; console.log((ok ? 'ok   ' : 'FEIL ') + t); };
sjekk(BT.navn({ mt: 821 }) === 'Politistasjon' && BT.navn({ mt: 731 }) === 'Legekontor eller legevakt' && BT.navn({ mt: 323 }) === 'Bensinstasjon' && BT.navn({}) === null, 'navnene');
sjekk(Object.keys(BT.NAVN).length >= 120, `navn for ${Object.keys(BT.NAVN).length} koder`);
sjekk(BT.merknad({ sf: 1 }).includes('SEFRAK') && BT.merknad({ sf: 2 }) === 'kulturminne' && BT.merknad({}) === '', 'gammelt bygg og kulturminne');
// skapene: et kontorbygg som er politistasjon, har mer våpen enn et vanlig kontorbygg
const tell = (i, kat) => { let n = 0; for (let k = 0; k < 40; k++) for (const type of ['garderobe', 'skap', 'reol', 'skrivebord', 'pult', 'arkivskap', 'kjøkkenskap'])
  for (const [id, a] of Object.entries(Lut.innhold('kontor', type, i + k * 7, 0).t)) if (Lut.GJENSTANDER[id] && Lut.GJENSTANDER[id].kat === kat) n += a; return n; };
let vanlig = 0, politi = 0;
for (let i = 1; i < 60; i++) vanlig += tell(i * 1000, 'våpen') + tell(i * 1000, 'ammo');
for (let i = 1; i < 60; i++) for (let k = 0; k < 40; k++) BT.husk(i * 1000 + k * 7, { mt: 821 });
for (let i = 1; i < 60; i++) politi += tell(i * 1000, 'våpen') + tell(i * 1000, 'ammo');
sjekk(politi > vanlig * 2, `politistasjonen har mer våpen og ammunisjon i skapene (${politi} mot ${vanlig})`);
// letingen: bensinstasjonen har mer diesel, banken mer penger
let d0 = 0, d1 = 0, p0 = 0, p1 = 0;
for (let i = 1; i < 400; i++) { d0 += Leting.funn('butikk', 300, i).diesel || 0; d1 += Leting.funn('butikk', 300, i, { mt: 323 }).diesel || 0;
  p0 += Leting.funn('kontor', 300, i).penger || 0; p1 += Leting.funn('kontor', 300, i, { mt: 312 }).penger || 0; }
sjekk(d1 >= d0 && p1 > p0 * 2, `bensinstasjon diesel ${d1} (vanlig ${d0}), bank penger ${p1} (vanlig ${p0})`);
const a = Leting.funn('hus', 120, 77), b = Leting.funn('hus', 120, 77, { mt: 111 });
sjekk(JSON.stringify(a) === JSON.stringify(b), 'vanlig bolig gir samme funn som før');
sjekk(BT.leting(0, 1).tre === 1.3, 'SEFRAK-bygg har mer tømmer');
// klassen for innsiden: politi- og brannstasjoner er ikke skoler (t 3 ga «skole»), små bygg og ukjente koder som før
sjekk(BT.klasse(821, 500) === 'kontor' && BT.klasse(822, 500) === 'lager' && BT.klasse(672, 300) === 'kirke' && BT.klasse(511, 900) === 'leil' && BT.klasse(822, 30) === null && BT.klasse(111, 120) === null && BT.klasse(0, 100) === null, 'klassen for innsiden etter typen');
const ukjent = Object.keys(BT.KLASSE).filter(k => !BT.NAVN[k]); sjekk(!ukjent.length, 'alle kodene med egen klasse har navn' + (ukjent.length ? ': mangler ' + ukjent : ''));
process.exit(feil ? 1 : 0);
