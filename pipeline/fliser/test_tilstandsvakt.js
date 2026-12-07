// Test for pipeline/fliser/tilstandsvakt.js (ut14, 3. des): reglene for hva en vakt ikke får etterlate seg.
// Kjør: node pipeline/fliser/test_tilstandsvakt.js
const { etterlattAvVakt, KORT_MED_VALG } = require('./tilstandsvakt');
let feil = 0; const krev = (b, t) => { if (!b) { feil++; console.log('FEIL ' + t); } };
const før = () => ({ karakter: 1, karakterLever: true, karakterHp: [1], lagnavn: ['1. lag', '2. lag', 'Kari (deg)', 'Patrulje (rød)'], blåMenn: 13, kjøretøy: 2, tempo: 1, fartsknapp: 'sp1', tid: 4000,
  ai: false, d3: true, går: false, kort: [], kortTekst: '', kortkø: [], angrep: 0, penger: 40000000, folk: 10, bygg: 12, modus: [true, 'ute'], prøveflagg: ['StortKjøp'], kroker: 'sim:40,tegn:30', valgt: null, nøkler: 50, frø: 1 });
const sjekk = (endring, rx, hva, antall = 1) => { const e = etterlattAvVakt(før(), { ...før(), ...endring }); krev(e.feil.length === antall && (!rx || rx.test(e.feil.join('; '))), `${hva}: ${JSON.stringify(e)}`); return e; };
// uendret, og det som går av seg selv (tid, penger, frø, lagringsnøkler), er ikke brudd
{ const e = etterlattAvVakt(før(), { ...før(), tid: 4010, penger: 39990000, frø: 99, nøkler: 53, valgt: '1. lag' }); krev(!e.feil.length && !e.merk.length, 'tid, penger, frø og nøkler regnes som brudd: ' + JSON.stringify(e)); }
// de tre feilene fra den store kontrollen (30. nov–3. des)
sjekk({ karakterLever: false, karakterHp: [0], blåMenn: 12 }, /karakteren er død \(helse 1 -> 0\)/, 'død karakter (lokke-r3-angrep)');
sjekk({ kort: ['hendelse'], kortTekst: 'I leiren Kari vil ha fri' }, /kort står oppe: #hendelse \(«I leiren/, 'kort som står igjen (lokke-r3-angrep)');
sjekk({ tempo: 0 }, /farten er 0× \(var 1×\)/, 'farten på pause (r17-ui)');
// de andre bruddene
sjekk({ karakter: 0, karakterLever: false, karakterHp: null, lagnavn: ['1. lag', '2. lag', 'Patrulje (rød)'], blåMenn: 12 }, /karakteren er borte/, 'karakteren tatt ut av lista', 2);
sjekk({ kortkø: ['morgenkort'] }, /venter i køen: morgenkort/, 'kort i køen');
sjekk({ ai: true }, /AI-en er på/, 'AI-en');
sjekk({ prøveflagg: ['SpilletSpill', 'StortKjøp'] }, /på SpilletSpill/, 'prøveflagg på');
sjekk({ prøveflagg: [] }, /av StortKjøp/, 'prøveflagg av');
sjekk({ angrep: 7 }, /røverbølgen .* er 7/, 'røverbølge i gang');
sjekk({ lagnavn: [...før().lagnavn, 'Røvere 8.1 (rød)'] }, /nye Røvere 8\.1 \(rød\) \(4 -> 5\)/, 'lag etterlatt');
sjekk({ lagnavn: før().lagnavn.slice(0, 2).concat(['Kari (deg)']) }, /borte Patrulje \(rød\)/, 'lag tatt bort');
sjekk({ blåMenn: 11 }, /2 av våre menn falt/, 'falne');
sjekk({ går: true }, /«Gå» er på/, 'Gå står på');
sjekk({ modus: [true, 'kontrollrom'] }, /kontrollrommet/, 'kontrollrommet');
// bare til opplysning (ingen FEIL): 3D av/på, antall kjøretøy/folk/bygg og kroker; knappen som lyser meldes ikke
{ const e = etterlattAvVakt(før(), { ...før(), d3: false, kjøretøy: 3, folk: 11, bygg: 13, kroker: 'sim:41,tegn:30', fartsknapp: 'sp0' }); krev(!e.feil.length && e.merk.length === 5 && /3D er av/.test(e.merk[0]), 'merknadene: ' + JSON.stringify(e)); }
// flere på en gang, og en tilstand som ikke lot seg lese
krev(etterlattAvVakt(før(), { ...før(), tempo: 60, kort: ['samfunnkort'], ai: true }).feil.length === 3, 'tre brudd på en gang');
krev(etterlattAvVakt(før(), { feil: 'siden svarte ikke' }).feil.length === 1 && !etterlattAvVakt({ feil: 'x' }, før()).feil.length, 'ulest tilstand');
// et kort som sto oppe før vakta, er ikke vaktas feil
krev(!etterlattAvVakt({ ...før(), kort: ['hendelse'] }, { ...før(), kort: ['hendelse'] }).feil.length, 'kort fra før regnes som nytt');
// markedet: flyttet = merk og «marked» (kontrollen setter det tilbake), salgsandelen alene = brudd
{ const m = JSON.stringify({ flis: 1 }), e = etterlattAvVakt({ ...før(), marked: m, salg: .5 }, { ...før(), marked: JSON.stringify({ flis: .95 }), salg: .5 });
  krev(!e.feil.length && e.marked === true && /markedet flyttet prisene/.test(e.merk.join()), 'markedet flyttet: ' + JSON.stringify(e));
  const u = etterlattAvVakt({ ...før(), marked: m, salg: .5 }, { ...før(), marked: m, salg: .5 }); krev(!u.feil.length && !u.merk.length && u.marked === false, 'markedet uendret: ' + JSON.stringify(u));
  const s2 = etterlattAvVakt({ ...før(), marked: m, salg: .5 }, { ...før(), marked: m, salg: .33 }); krev(s2.feil.length === 1 && /salgsandelen er 0.33/.test(s2.feil[0]), 'salgsandelen: ' + JSON.stringify(s2)); }
// 3D (7. des): av/på, utsnittet og kameraet gir «d3» (kontrollen setter det tilbake) og merk – ikke FEIL; mens du går meldes bare «Gå»
{ const u = [196400, 6898900, 3828], b = { x: 0, y: 0, avst: 3000, yaw: 0, pitch: .75 }, f3 = { ...før(), utsnitt: u, bane: b };
  const lik = etterlattAvVakt(f3, { ...f3, utsnitt: u.slice(), bane: { ...b } }); krev(!lik.d3 && !lik.merk.length && !lik.feil.length, '3D uendret: ' + JSON.stringify(lik));
  const av = etterlattAvVakt(f3, { ...f3, d3: false, utsnitt: null, bane: null }); krev(av.d3 === true && /3D er av/.test(av.merk.join()) && !av.feil.length, '3D slått av: ' + JSON.stringify(av));
  const fl = etterlattAvVakt(f3, { ...f3, utsnitt: [196430, 6898880, 3828] }); krev(fl.d3 === true && /utsnittet er flyttet 36 m/.test(fl.merk.join()) && !fl.feil.length, 'utsnittet flyttet: ' + JSON.stringify(fl));
  const sm = etterlattAvVakt(f3, { ...f3, utsnitt: [196400, 6898900, 1200] }); krev(sm.d3 === true && /bredde 3828 -> 1200/.test(sm.merk.join()), 'utsnittet mindre: ' + JSON.stringify(sm));
  const ka = etterlattAvVakt(f3, { ...f3, bane: { ...b, x: 30, y: -20 } }); krev(ka.d3 === true && /kameraet er flyttet 36 m/.test(ka.merk.join()) && !ka.feil.length, 'kameraet flyttet: ' + JSON.stringify(ka));
  const vr = etterlattAvVakt(f3, { ...f3, bane: { ...b, yaw: .4 } }); krev(vr.d3 === true, 'kameraet vridd: ' + JSON.stringify(vr));
  const gå = etterlattAvVakt(f3, { ...f3, går: true, bane: { ...b, x: 42, y: 61, avst: 3 } }); krev(!gå.d3 && gå.feil.length === 1 && /«Gå» er på/.test(gå.feil[0]), 'går: ' + JSON.stringify(gå));
  const d2 = etterlattAvVakt({ ...før(), d3: false }, { ...før(), d3: false }); krev(!d2.d3 && !d2.merk.length, '2D uendret: ' + JSON.stringify(d2)); }
krev(KORT_MED_VALG.includes('hendelse') && KORT_MED_VALG.includes('morgenkort'), 'kortlista');
console.log(feil ? `${feil} FEIL i test_tilstandsvakt` : 'ok  test_tilstandsvakt: 31 sjekker');
process.exit(feil ? 1 : 0);
