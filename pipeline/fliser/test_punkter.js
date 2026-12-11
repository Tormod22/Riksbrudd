// Test: punktene i kartet (master, vindturbiner, bunkere …) – site/dovre-fliser/spill/punkter.js og funksjonene i husfunksjon.js.
// node pipeline/fliser/test_punkter.js
const S = '../../site/dovre-fliser/spill/';
const P = require(S + 'punkter.js'), HF = require(S + 'husfunksjon.js');
let feil = 0; const sjekk = (ok, t) => { if (!ok) feil++; console.log((ok ? 'ok   ' : 'FEIL ') + t); };
// hver type med funksjon finnes i Husfunksjon.FUNKSJON (ellers gir «Ta i bruk» ingenting)
const mangler = Object.entries(P.TYPER).filter(([, T]) => (T.funksjon && !HF.FUNKSJON[T.funksjon]) || (T.lokal && !HF.FUNKSJON[T.lokal])).map(([p]) => p);
sjekk(!mangler.length, 'funksjonene finnes i Husfunksjon' + (mangler.length ? ' – mangler ' + mangler : ''));
sjekk([2, 3, 4, 5, 6, 7, 8, 9].every(p => P.TYPER[p] && P.TYPER[p].navn && P.TYPER[p].tekst), 'alle typene har navn og tekst');
sjekk(P.nøkkel({ p: 3, x: 10.4, y: -2.6 }) === '3:10:-3', 'nøkkelen');
const q = { p: 3, x: 0, y: 0 };
sjekk(P.kanTaIBruk(q, 1200, {}).ok, 'vindturbin innen 3 km');
sjekk(!P.kanTaIBruk(q, 3500, {}).ok && /For langt/.test(P.kanTaIBruk(q, 3500, {}).feil), 'for langt fra leiren');
sjekk(!P.kanTaIBruk({ p: 6, x: 0, y: 0 }, 10, {}).ok, 'fjellhytta kan ikke «tas i bruk»');
const b = {}; for (let i = 0; i < 4; i++) b[P.nøkkel({ p: 3, x: i * 100, y: 0 })] = { p: 3 };
sjekk(!P.kanTaIBruk({ p: 3, x: 999, y: 0 }, 10, b).ok && P.kanTaIBruk({ p: 2, x: 999, y: 0 }, 10, b).ok, `høyst ${P.REGLER.maksTurbiner} vindturbiner (masta går fint)`);
sjekk(!P.kanTaIBruk({ p: 3, x: 0, y: 0 }, 10, b).ok && /alt i bruk/.test(P.kanTaIBruk({ p: 3, x: 0, y: 0 }, 10, b).feil), 'samme turbin to ganger');
sjekk(P.trening(0, 60) === 15 && P.trening(110, 100) === P.TRENING.maks && P.trening(200, 10) === 200, 'treningen på skytebanen (tak, aldri ned)');
const L = P.nyLogg('L1'); L.brukt.x = { p: 2 };
sjekk(P.lesLogg(JSON.stringify(L), 'L1').brukt.x && !P.lesLogg(JSON.stringify(L), 'L2').brukt.x && P.lesLogg('søppel', 'L1').v === 1, 'lagringen per leir');
// virkningene: turbin gir strøm, masta radio, vanntårnet vann; bunkeren bare lokalt vern
const u = HF.samlet([{ f: 'vindturbin', x: 0, y: 0 }, { f: 'vindturbin', x: 9, y: 0 }, { f: 'mast', x: 0, y: 0 }, { f: 'vanntårn', x: 0, y: 0 }, { f: 'bunker', x: 5, y: 5, lokal: true }]);
sjekk(u.kw === 40 && u.radio >= 10000 && u.vann === true && u.vern.length === 1, `virkningene (${u.kw} kW, radio ${u.radio} m, vann ${u.vann}, vern ${u.vern.length})`);
// leting på campingplass og i gruve: lag innen 80 m, én gang; fast frø per sted
sjekk(P.kanLete({ p: 7, x: 0, y: 0 }, 50, false).ok && !P.kanLete({ p: 7, x: 0, y: 0 }, 50, true).ok && !P.kanLete({ p: 7, x: 0, y: 0 }, 120, false).ok && !P.kanLete({ p: 2, x: 0, y: 0 }, 10, false).ok, 'leting: avstand, én gang, bare der det finnes noe');
sjekk(P.tall('7:1:2') === P.tall('7:1:2') && P.tall('7:1:2') !== P.tall('7:1:3'), 'fast frø per sted');
sjekk(P.TYPER[9].lokal === 'bunker' && HF.FUNKSJON.bunker, 'gruveåpningen gir vern som en bunker');
console.log(feil ? `${feil} FEIL` : 'Alt i orden'); process.exit(feil ? 1 : 0);
