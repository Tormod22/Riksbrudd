// Test: et overtatt hus gjør nytte etter bygningstypen fra Matrikkelen (site/dovre-fliser/spill/husfunksjon.js) og større tak i overtak.js.
// node pipeline/fliser/test_husfunksjon.js
const S = '../../site/dovre-fliser/spill/';
const HF = require(S + 'husfunksjon.js'), OT = require(S + 'overtak.js'), BT = require(S + 'bygningstype.js');
let feil = 0; const sjekk = (ok, t) => { if (!ok) feil++; console.log((ok ? 'ok   ' : 'FEIL ') + t); };
sjekk(HF.av(719) === 'sykehus' && HF.av(731) === 'helse' && HF.av(822) === 'brann' && HF.av(216) === 'vann' && HF.av(221) === 'kraft' && HF.av(323) === 'drivstoff' && HF.av(111) === null && HF.av(0) === null, 'funksjonene etter koden');
// hver kode i tabellen har et navn i bygningstype.js (ellers vet ikke spilleren hva huset er)
const uten = Object.keys(HF.KODE).filter(k => !BT.NAVN[k]); sjekk(!uten.length, 'alle kodene har navn i Bygningstype' + (uten.length ? ' – mangler ' + uten.join(', ') : ''));
// en kode hører bare til én funksjon
const sett = {}; let dobbel = 0; for (const F of Object.values(HF.FUNKSJON)) for (const k of F.koder) { if (sett[k]) dobbel++; sett[k] = 1; }
sjekk(!dobbel, 'ingen kode i to funksjoner');
sjekk(HF.tekst(822).startsWith('Brannstasjon:') && HF.tekst(111) === '', 'teksten til panelet');
const t = HF.tillegg(221); sjekk(t.kr > 0 && t.timer > 0 && HF.tillegg(111).kr === 0, 'istandsettingen av funksjonen koster');
// summen: to samlingssteder gir ikke dobbel moral; kraft og drivstoff legges sammen; tak på moral
const u = HF.samlet([{ f: 'samling', x: 0, y: 0 }, { f: 'samling', x: 50, y: 0 }, { f: 'kraft', x: 0, y: 0 }, { f: 'trafo', x: 0, y: 0 }, { f: 'drivstoff', x: 0, y: 0 }, { f: 'drivstoff', x: 9, y: 9 }, { f: 'vann', x: 0, y: 0 }]);
sjekk(u.moral === 3 && u.kw === 40 && u.diesel === 8000 && u.vann === true, `summen (moral ${u.moral}, ${u.kw} kW, ${u.diesel} l, vann ${u.vann})`);
const u2 = HF.samlet([{ f: 'helse', x: 1, y: 2 }, { f: 'brann', x: 3, y: 4 }, { f: 'radar', x: 5, y: 6 }, { f: 'tilflukt', x: 7, y: 8 }, { f: 'kjøl', x: 0, y: 0 }, { f: 'arrest', x: 0, y: 0 }]);
sjekk(u2.leging.length === 1 && u2.slokk.length === 1 && u2.ser.length === 1 && u2.vern.length === 1 && u2.mat < 1 && u2.fangevakt > 0 && u2.moral === 5, 'leging, slokking, radar, vern, kjøl og arrest');
sjekk(HF.samlet([]).kw === 0 && HF.samlet([]).mat === 1 && !HF.samlet([]).vann, 'uten hus: ingenting');
// et bygg i et tettsted dere holder (lokal): bare virkningen på stedet
{ const u3 = HF.samlet([{ f: 'kraft', lokal: true, x: 0, y: 0 }, { f: 'sykehus', lokal: true, x: 5, y: 5 }, { f: 'tilflukt', lokal: true, x: 0, y: 0 }]);
  sjekk(u3.kw === 0 && u3.helse === 0 && u3.moral === 0 && u3.leging.length === 1 && u3.vern.length === 1, 'tettsted dere holder: leging og vern på stedet, ikke strøm, helse eller moral'); }
// leging og slokking over tid
sjekk(Math.abs(HF.leg(.5, .3, 60) - .8) < 1e-9 && HF.leg(.95, .3, 60) === 1, 'legingen per time og taket på full helse');
sjekk(Math.abs(HF.slokkSjanse(.45, 10) - .45) < 1e-9 && HF.slokkSjanse(.45, 20) > .45 && HF.slokkSjanse(.45, 0) === 0, 'sjansen for å slokke');
// større tak: hotell gir flere senger, kjøpesenter mer lager
const m = { etasjer: [{ møbler: Array.from({ length: 30 }, () => ({ tilstand: 'hel', type: 'køyeseng' })), rom: [{ id: 1, rolle: 'lager', areal: 2000, P: [[0, 0], [1, 0], [1, 1]] }] }] };
sjekk(OT.senger(m, 'utpost') === 24 && OT.senger(m, 'utpost', HF.maks(511)) === 48, 'hotellet har plass til flere senger');
// (11. des) som kaserne vokser taket med gulvarealet: 2000 m² / 40 = 50 senger
sjekk(OT.senger(m, 'kaserne') === 50 && OT.senger(m, 'kaserne', HF.maks(511)) === 50, 'en stor kaserne har plass til flere enn 24: ' + OT.senger(m, 'kaserne'));
sjekk(OT.lager(m, 'lager') === 300 && OT.lager(m, 'lager', HF.maks(321)) === 700 && OT.lager(m, 'lager', HF.maks(111)) === 300, 'kjøpesenteret har mer lagerplass');
// brannstasjonen (lagerklassen med kode 822) har vognhall med utrykningskjøretøy, et vanlig lager har paller
{ const I = require(S + 'interior.js'), Ind = require(S + 'industri.js'); Ind.koble(I);
  const P = [[0, 0], [30, 0], [30, 20], [0, 20]], dør = { x: 15, y: 0, ux: 1, uy: 0, w: 3 };
  const b = I.plan(P, { i: 4711, kl: 'lager', h: 8, mt: 822, dør }), l = I.plan(P, { i: 4711, kl: 'lager', h: 8, dør });
  const nb = b.møbler.filter(m => m.type === 'utrykningsbil').length, nl = l.møbler.filter(m => m.type === 'utrykningsbil').length;
  sjekk(nb >= 2 && !nl && b.rom.some(r => r.rolle === 'vognhall'), `brannstasjonen har vognhall med ${nb} utrykningskjøretøy (lageret ${nl})`); }
// krigskartet: viktige bygg i et tettsted, det viktigste først
{ const V = require(S + 'viktigebygg.js'), o = V.oppsummer([111, 721, 822, 721, 719, 181]);
  sjekk(o.antall === 4 && o.tekst === 'Sykehus, Sykehjem ×2, Brannstasjon' && V.oppsummer([111]).antall === 0, `viktige bygg: «${o.tekst}»`); }
// bygg uten Matrikkel-kode: koden fra OpenStreetMap-typen (13 sykehus, 15 sykehjem, 16 legevakt)
sjekk(HF.av(HF.fraType(13)) === 'sykehus' && HF.av(HF.fraType(16)) === 'helse' && HF.av(HF.fraType(15)) === 'helse' && HF.fraType(0) === 0, 'koden fra OSM-typen');
process.exit(feil ? 1 : 0);
