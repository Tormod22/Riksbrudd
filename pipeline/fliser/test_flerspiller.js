// Test av reglene for flerspilleren (site/dovre-fliser/spill/flerspiller.js). Kjør: node pipeline/fliser/test_flerspiller.js
const F = require('../../site/dovre-fliser/spill/flerspiller.js');
let feil = 0; const sjekk = (ok, t) => { if (!ok) { feil++; console.log('FEIL: ' + t); } };
// lenke
const ln = F.lagLenke('https://riksbrudd.vercel.app/norge#gammel', 'wss://abc-def.trycloudflare.com', 'K7P2QX');
sjekk(ln === 'https://riksbrudd.vercel.app/norge#spill=wss%3A%2F%2Fabc-def.trycloudflare.com&kode=K7P2QX', 'lagLenke ' + ln);
const l = F.lesLenke(ln); sjekk(l && l.adresse === 'wss://abc-def.trycloudflare.com' && l.kode === 'K7P2QX', 'lesLenke');
sjekk(F.lesLenke('https://x/#spill=wss://a.b&kode=k7p2qx').kode === 'K7P2QX', 'kode med små bokstaver');
sjekk(F.lesLenke('https://x/#venn=abc') === null, 'annen lenke gir null');
sjekk(F.lesLenke('#spill=wss://a.b&kode=ABC') === null, 'for kort kode');
sjekk(F.rensAdresse('https://abc.trycloudflare.com/') === 'wss://abc.trycloudflare.com', 'https -> wss');
sjekk(F.rensAdresse('192.168.1.20') === 'ws://192.168.1.20:8787', 'ip -> ws med port');
sjekk(F.rensAdresse('') === null, 'tom adresse');
sjekk(F.statusAdresse('ws://localhost:8787') === 'http://localhost:8787/status', 'statusadresse');
sjekk(F.kanKoble('https:', 'ws://localhost:8787') && F.kanKoble('https:', 'wss://a.b') && !F.kanKoble('https:', 'ws://192.168.1.20:8787') && F.kanKoble('http:', 'ws://192.168.1.20:8787'), 'kanKoble');
sjekk(F.rensNavn('<b>Ola</b>') === 'bOla/b' && F.rensNavn('') === 'Spiller' && F.rensNavn('x'.repeat(40)).length === 24, 'rensNavn');
const vl = F.lesVertLenke('https://riksbrudd.vercel.app/norge#vert=wss%3A%2F%2Fa-b.trycloudflare.com');
sjekk(vl && vl.adresse === 'wss://a-b.trycloudflare.com' && F.lesVertLenke('#spill=x&kode=ABCDEF') === null, 'vertslenke');
// bildet og bruken av det
const mann = () => ({ navn: 'Per Dahl', rolle: 'rifle', hp: 1 });
const sti = []; for (let i = 0; i < 1000; i++) sti.push([i * 3.3, 7]);
const lag = [
  { nid: 'l1', navn: '1. lag', side: 'blå', x: 100.04, y: 200, retning: 1, leder: 0, menn: [mann(), mann()], sti, seg: 400, eier: 'g1' },
  { nid: 'l2', navn: 'Fiende synlig', side: 'rød', x: 5, y: 5, menn: [mann()] },
  { nid: 'l3', navn: 'Fiende skjult', side: 'rød', x: 9, y: 9, menn: [mann()] },
];
const b = F.bilde({ lag, kj: [{ navn: 'Lastebil', type: 'lastebil', side: 'blå', antall: 2, x: 1, y: 2, retning: 0 }, { navn: 'Fiendebil', type: 'lastebil', side: 'rød', antall: 1, x: 0, y: 0 }],
  tid: 123.4567, tempo: 10, ser: e => e.navn !== 'Fiende skjult' && e.navn !== 'Fiendebil', leir: { x: 1, y: 2, navn: 'Leir' } });
sjekk(b.lag.length === 2 && !b.lag.some(q => q.navn === 'Fiende skjult'), 'tåka: skjult fiende sendes ikke');
sjekk(b.kj.length === 1, 'tåka: skjult kjøretøy sendes ikke');
sjekk(b.lag[0].sti.length <= F.tynnSti({ sti, seg: 400 }).length && b.lag[0].sti.length <= 301 && b.lag[0].sti[0][0] === Math.round(400 * 3.3) && b.lag[0].sti[b.lag[0].sti.length - 1][0] === Math.round(999 * 3.3), 'ruta tynnes og slutter i målet');
sjekk(JSON.stringify(b).length < 12000, 'bildet er lite: ' + JSON.stringify(b).length);
const hos = [{ nid: 'l1', navn: 'gammelt', x: 0, y: 0, menn: [] }, { nid: 'lX', navn: 'borte', x: 0, y: 0, menn: [] }], før = hos[0];
const r = F.brukBilde(JSON.parse(JSON.stringify(b)), hos, q => ({ navn: q.navn, x: q.x, y: q.y, menn: [] }));
sjekk(r.ok && hos.length === 2, 'brukBilde: lista byttes');
sjekk(hos[0] === før && hos[0].navn === '1. lag' && hos[0].eier === 'g1' && hos[0].menn.length === 2 && hos[0].siktSkitten, 'brukBilde: samme objekt oppdateres');
sjekk(hos[1].nid === 'l2' && hos[1].side === 'rød', 'brukBilde: nytt lag');
sjekk(!F.brukBilde({ v: 99, lag: [] }, hos, () => ({})).ok && hos.length === 2, 'feil versjon røres ikke');
// kommandoer
const k = (o, fra) => F.sjekkKommando(o, fra, lag);
sjekk(k({ type: 'ordre', lag: 'l1', x: 1, y: 2 }, 'g1').ok, 'eier kan gi ordre');
sjekk(!k({ type: 'ordre', lag: 'l1', x: 1, y: 2 }, 'g2').ok, 'annen gjest kan ikke');
sjekk(!k({ type: 'ordre', lag: 'l2', x: 1, y: 2 }, 'g1').ok, 'ikke fiendens lag');
sjekk(!k({ type: 'ordre', lag: 'l1', x: 'a', y: 2 }, 'g1').ok && !k({ type: 'sprenge' }, 'g1').ok && !k(null, 'g1').ok, 'ugyldige kommandoer');
sjekk(k({ type: 'stopp', lag: 'l1' }, 'g1').type === 'stopp' && !k({ type: 'stopp', lag: 'l1' }, 'g2').ok, 'stopp bare for eieren');
sjekk(k({ type: 'pos', x: 1, y: 2, går: 1 }, 'gx').type === 'pos' && !k({ type: 'pos', x: 'a', y: 2 }, 'gx').ok, 'pos');
sjekk(F.bilde({ lag: [], tid: 0, tempo: 1, ser: () => true, spillere: [{ id: 'a', navn: 'Ola', x: 1.4, y: 2, går: true }, { id: 'b', navn: 'x', x: NaN, y: 0 }] }).sp.length === 1, 'spillernes steder i bildet');
const bb = F.bilde({ lag: [], tid: 0, tempo: 1, ser: () => true, bygg: [{ type: 'brakke', x: 10, y: 20, ret: Math.PI / 2, igjen: 0 }, { type: 'gjerde', x: 0, y: 0, punkter: [[0, 0], [10.4, 0]], igjen: 30 }] });
sjekk(bb.bygg.length === 2 && bb.bygg[0].f === 1 && bb.bygg[1].f === 0 && bb.bygg[1].p[1][0] === 10, 'leirbygg i bildet');
const hj = F.hjørner({ x: 10, y: 20, r: Math.PI / 2 }, [-1, 2, -3, 3]);
sjekk(Math.abs(hj[0][0] - 13) < 1e-9 && Math.abs(hj[0][1] - 19) < 1e-9 && Math.abs(hj[1][1] - 22) < 1e-9, 'hjørnene dreies');
// eier og tid
const g = [{ id: 'a' }, { id: 'b' }];
sjekk(F.nesteEier(null, g) === 'a' && F.nesteEier('a', g) === 'b' && F.nesteEier('b', g) === null && F.nesteEier('borte', g) === null, 'nesteEier');
sjekk(F.framTid(60) === 0 && F.framTid(3600) === 60 && F.framTid(1e9) === 7 * 24 * 60, 'framTid');
// R18-D: gjester i vertens leir – tillatelsen, leirbildet og loggtekstene
sjekk(F.rensTillat('tull') === 'alt' && F.rensTillat('se') === 'se' && F.TILLAT_STANDARD === 'alt', 'tillatelsen renses (standard «alt»)');
sjekk(/bare se/.test(F.leirLov('se', 'bygg')) && F.leirLov('bygg', 'bygg') === null && F.leirLov('bygg', 'folk') === null, 'bare se avviser, bygge og folk slipper bygg og folk');
sjekk(/rive/.test(F.leirLov('bygg', 'riv')) && /tropper/.test(F.leirLov('bygg', 'troppOpprett')) && F.leirLov('alt', 'riv') === null && F.leirLov('alt', 'troppOpprett') === null, 'riving og tropper bare med «alt»');
const pl = F.pakkLeir({ L: '{"versjon":2,"bygg":[]}', ver: 3, penger: 1234.6, tillat: 'x', leir: { x: 1.26, y: 2 }, navn: 'Olas vakt', kvitt: { g1: 4 } });
sjekk(pl.ver === 3 && pl.penger === 1235 && pl.tillat === 'alt' && pl.leir.x === 1.3 && pl.kvitt.g1 === 4 && F.pakkLeir({}) === null, 'pakkLeir');
sjekk(F.brukLeirNå(pl, 'g1', 4, 0, 1e9) && !F.brukLeirNå(pl, 'g1', 5, 1000, 2000) && F.brukLeirNå(pl, 'g1', 5, 1000, 1000 + F.REGLER_LEIR.ventMaks + 1) && F.brukLeirNå(pl, 'g2', 0, 0, 0) && !F.brukLeirNå({ v: 0 }, 'g1', 0, 0, 0), 'brukLeirNå venter på kvitteringen, men ikke for alltid');
sjekk(F.leirTekst({ type: 'bygg' }, { bygg: 'Brakke', ny: true }) === 'bygger en brakke' && F.leirTekst({ type: 'folk', oppgave: 'vakt' }, { person: 'Kari Nilsen', oppgave: '«vakt»' }) === 'setter Kari Nilsen på «vakt»'
  && F.leirTekst({ type: 'riv' }, { bygg: 'Brakke' }) === 'river brakke' && F.leirTekst({ type: 'ukjent' }) === null, 'leirTekst');
sjekk(F.BARE_HOS_VERTEN.includes('troppOpprett') && !F.BARE_HOS_VERTEN.includes('bygg'), 'tropper kjøres bare hos verten');
// ===== F1 (30. nov): eget selskap i en felles verden – REGLER, diplomati, avstemning, handel, utsnitt, leir =====
const RG = F.REGLER;
sjekk(RG.krigsvarselMin === 30 && RG.leirAvstand === 2000 && RG.farter.join() === '1,10,60' && RG.stemmeFristS === 60 && RG.maksSpillere === 5, 'REGLER');
sjekk(F.parNøkkel('b', 'a') === 'a|b' && F.parNøkkel('a', 'b') === 'a|b', 'parNøkkel sorterer');
let D = { par: {} };
sjekk(F.forhold(D, 'a', 'b', 0) === 'fred', 'fred når de møtes');
// krig: én side bestemmer, gjelder etter 30 spillminutter
let D2 = F.nyDiplomati(D, 'a', 'b', 'krig', 100);
sjekk(!D2.feil && D2.par['a|b'].krigFra === 130 && D.par['a|b'] === undefined, 'krig erklært med varsel (gammel tilstand urørt)');
sjekk(F.forhold(D2, 'a', 'b', 129.9) === 'fred' && F.forhold(D2, 'b', 'a', 130) === 'krig' && F.krigVarsel(D2, 'a', 'b', 110) === 130, 'krigen gjelder først etter varselet');
sjekk(F.nyDiplomati(D2, 'b', 'a', 'krig', 110).feil && F.nyDiplomati(D2, 'b', 'a', 'allianse', 110).feil, 'ikke krig to ganger, ikke allianse under krig');
sjekk(F.forhold(F.nyDiplomati(D2, 'a', 'b', 'fred', 110), 'a', 'b', 200) === 'fred', 'den som erklærte krig, kan ta den tilbake før den begynner');
const D3 = JSON.parse(JSON.stringify(D2)); sjekk(F.startKriger(D3, 131).join() === 'a|b' && D3.par['a|b'].forhold === 'krig' && D3.par['a|b'].krigFra === undefined && F.forhold(D3, 'a', 'b') === 'krig', 'startKriger');
// fred etter krig krever begge
let D4 = F.nyDiplomati(D3, 'a', 'b', 'fred', 140);
sjekk(F.forhold(D4, 'a', 'b', 140) === 'krig' && D4.par['a|b'].forslag.av === 'a', 'fred etter krig: først et forslag');
sjekk(F.nyDiplomati(D4, 'a', 'b', 'fred', 141).feil, 'samme forslag to ganger gir feil');
D4 = F.nyDiplomati(D4, 'b', 'a', 'fred', 142);
sjekk(F.forhold(D4, 'a', 'b', 142) === 'fred' && !D4.par['a|b'].forslag, 'fred når begge vil');
// allianse krever begge, og kan brytes av én
let D5 = F.nyDiplomati(D, 'a', 'c', 'allianse', 5);
sjekk(F.forhold(D5, 'a', 'c', 5) === 'fred' && D5.par['a|c'].forslag.vil === 'allianse', 'allianse: først forslag');
D5 = F.nyDiplomati(D5, 'c', 'a', 'allianse', 6);
sjekk(F.forhold(D5, 'c', 'a', 6) === 'allianse', 'allianse når begge vil');
sjekk(F.forhold(F.nyDiplomati(D5, 'c', 'a', 'fred', 7), 'a', 'c', 7) === 'fred', 'én side kan bryte alliansen');
const D6 = F.nyDiplomati(D5, 'a', 'c', 'krig', 8);
sjekk(F.forhold(D6, 'a', 'c', 8) === 'fred' && F.forhold(D6, 'a', 'c', 38) === 'krig', 'krigserklæring bryter alliansen straks, krig etter varselet');
sjekk(F.nyDiplomati(D, 'a', 'a', 'krig', 0).feil && F.nyDiplomati(D, 'a', 'b', 'venner', 0).feil && F.nyDiplomati(D, 'a', 'b', 'fred', 0).feil, 'ugyldige diplomati-ønsker');
// avstemning om fart
const fs1 = { tempo: 10, av: 'a', ja: ['a'], frist: 1000 };
sjekk(F.tellStemmer(fs1, ['a', 'b'], 500) === 'venter' && F.tellStemmer({ ...fs1, ja: ['a', 'b'] }, ['a', 'b'], 500) === 'ja', 'alle påloggede må si ja');
sjekk(F.tellStemmer(fs1, ['a'], 500) === 'ja' && F.tellStemmer(fs1, ['a', 'b'], 1001) === 'nei' && F.tellStemmer({ ...fs1, nei: ['b'] }, ['a', 'b'], 0) === 'nei' && F.tellStemmer(null, ['a']) === 'nei', 'frist og nei');
sjekk(F.gyldigTempo(60) && !F.gyldigTempo(600) && !F.gyldigTempo('x'), 'bare 1, 10 og 60');
// handel
const h1 = F.sjekkHandel({ til: 'b', gir: { penger: 1000.4, varer: { diesel: 200 } }, ber: { varer: { '<b>stål</b>': 2 } }, tekst: 'Til brua' });
sjekk(h1.ok && h1.tilbud.gir.penger === 1000 && h1.tilbud.gir.varer.diesel === 200 && h1.tilbud.ber.penger === 0 && h1.tilbud.ber.varer['bstål/b'] === 2, 'sjekkHandel renser');
sjekk(!F.sjekkHandel({ til: 'b', gir: {}, ber: {} }).ok && !F.sjekkHandel({ gir: { penger: 1 } }).ok && !F.sjekkHandel({ til: 'b', gir: { penger: -5 } }).ok
  && !F.sjekkHandel({ til: 'b', gir: { varer: { stål: 0 } } }).ok && !F.sjekkHandel({ til: 'b', gir: { penger: 1e12 } }).ok, 'sjekkHandel avviser tomt, negativt og for stort');
const mange = {}; for (let i = 0; i < 21; i++) mange['v' + i] = 1;
sjekk(!F.sjekkHandel({ til: 'b', gir: { varer: mange } }).ok, 'høyst 20 varer');
// utsnitt
const us = { lag: [{ nid: 'l1', navn: '1. lag', x: 100.4, y: 200.6, mål: [300, 400], menn: 6, hp: 5.123, type: 'rifle', ekstra: 'tas bort' }], kjøretøy: [{ nid: 'k1', type: 'lastebil', x: 1, y: 2, mål: null }],
  leir: { x: 196400, y: 6898900, bygg: [{ id: 'b1', type: 'brakke', x: 196410.04, y: 6898905, ret: 1.5, nivå: 2, hp: 0.9 }] } };
const su = F.sjekkUtsnitt(us);
sjekk(su.ok && su.u.lag[0].x === 100 && su.u.lag[0].y === 201 && su.u.lag[0].hp === 5.12 && su.u.lag[0].ekstra === undefined && su.u.lag[0].mål[1] === 400 && su.u.kjøretøy[0].mål === null && su.u.leir.bygg[0].x === 196410, 'sjekkUtsnitt renser og runder av');
sjekk(F.sjekkUtsnitt({ lag: [], kjøretøy: [], leir: null }).ok && F.sjekkUtsnitt({}).ok, 'tomt utsnitt er lov');
sjekk(!F.sjekkUtsnitt({ lag: [{ nid: 'l', x: 'a', y: 1 }] }).ok && !F.sjekkUtsnitt({ lag: [{ x: 1, y: 1 }] }).ok && !F.sjekkUtsnitt({ lag: [{ nid: 'l', x: 1, y: 1, mål: [1] }] }).ok && !F.sjekkUtsnitt(null).ok, 'sjekkUtsnitt avviser feil felt');
const storU = { lag: [] }; for (let i = 0; i < 101; i++) storU.lag.push({ nid: 'l' + i, x: 1, y: 1 });
sjekk(!F.sjekkUtsnitt(storU).ok, 'for mange lag');
sjekk(/for stort/.test(F.sjekkUtsnitt({ lag: [], fyll: 'x'.repeat(70000) }).feil), 'for stort utsnitt');
// leiren minst 2 km fra de andre
sjekk(F.leirLovlig(0, 0, []) && F.leirLovlig(0, 0, [{ x: 2000, y: 0 }]) && !F.leirLovlig(0, 0, [{ x: 1999, y: 0 }]), 'leirLovlig 2 km');
sjekk(!F.leirLovlig(0, 0, [{ leir: null }, { leir: { x: 1000, y: 1000 } }]) && F.leirLovlig(0, 0, [{ leir: null }]) && !F.leirLovlig(NaN, 0, []), 'leirLovlig med spillerlista');
if (feil) { console.log(feil + ' feil'); process.exit(1); } console.log('ok');
