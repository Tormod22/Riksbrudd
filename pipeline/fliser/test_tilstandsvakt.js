// Test for pipeline/fliser/tilstandsvakt.js (ut14, 3. des): reglene for hva en vakt ikke får etterlate seg.
// Kjør: node pipeline/fliser/test_tilstandsvakt.js
const { etterlattAvVakt, KORT_MED_VALG, ro3d, tilbake3d, glemHus, grunn3d, GRUNN3D } = require('./tilstandsvakt');
const vm = require('vm');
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
// VENTINGEN PÅ SIDEN (7. des): ro3d og tilbake3d kjøres her mot en liksom-side (vm). Mens det bygges, skal scenen ikke tegnes
// (renderer.render byttet ut), og tegningen skal være tilbake når funksjonen svarer – også når byggingen aldri blir ferdig.
(async () => {
  const side = (R3, ekstra = {}) => { const ctx = vm.createContext({ R3, på3d: true, skitten: false, performance, setTimeout, clearTimeout, Promise, Math, JSON, String, Object,
    requestAnimationFrame: f => setTimeout(f, 5), ...ekstra }); return { ctx, evaluate: async kode => vm.runInContext(kode, ctx) }; };
  let bilder = 0; const ekte = () => { bilder++; return 'tegnet'; };
  // liksom-spilløkka: tegner det som står i R3.renderer.render hvert 10. ms
  const løkke = R3 => setInterval(() => { try { R3.renderer.render(); } catch (e) { /* ingen tegning */ } }, 10);
  // 1) en bygging som blir ferdig etter 120 ms: uten tegning imens, med tegning etterpå
  { const R3 = { ut: {}, bygger: true, neste: null, renderer: { render: ekte } }, pg = side(R3), l = løkke(R3); let underveis = null, bilderUnderveis = -1, b0 = bilder;
    setTimeout(() => { underveis = R3.renderer.render; bilderUnderveis = bilder - b0; b0 = bilder; R3.bygger = false; }, 120);
    const r = await ro3d(pg, 3000); clearInterval(l);
    krev(r.ferdig === true && underveis !== ekte && typeof underveis === 'function' && R3.renderer.render === ekte, 'ro3d bygger uten tegning: ' + JSON.stringify(r) + ' underveis ' + (underveis === ekte));
    krev(bilderUnderveis === 0, 'ro3d: ' + bilderUnderveis + ' bilder ble tegnet mens det ble bygget');
    krev(bilder - b0 >= 2, 'ro3d svarte før to ekte bilder var tegnet etter byggingen: ' + (bilder - b0)); }
  // 2) en bygging som aldri blir ferdig: ferdig false, og tegningen er tilbake
  { const R3 = { ut: {}, bygger: true, neste: null, renderer: { render: ekte } }, r = await ro3d(side(R3), 300);
    krev(r.ferdig === false && r.ventet >= 300 && R3.renderer.render === ekte, 'ro3d som ikke blir ferdig: ' + JSON.stringify(r)); }
  // 3) rolig fra før: tegningen røres ikke, og svaret kommer straks
  { const R3 = { ut: {}, bygger: false, neste: null, renderer: { render: ekte } }; let rørt = false;
    Object.defineProperty(R3.renderer, 'render', { get: () => ekte, set: () => { rørt = true; } });
    const r = await ro3d(side(R3), 3000); krev(r.ferdig === true && r.ventet < 1000 && !rørt, 'ro3d i ro: ' + JSON.stringify(r) + ' rørt ' + rørt); }
  // 4) 3D av: svarer straks
  { const pg = side({ ut: null, bygger: false, renderer: { render: ekte } }); pg.ctx.på3d = false; const r = await ro3d(pg, 3000); krev(r.ferdig === true && r.av === true, 'ro3d med 3D av: ' + JSON.stringify(r)); }
  // 5) tilbake3d: utsnittet ligger et annet sted -> bygges på nytt uten tegning, kameraet settes tilbake, tegningen er på igjen
  { const R3 = { ut: { cx: 100, cy: 200, S: 1700 }, bygger: false, neste: null, fot: null, bane: { x: 9, y: 9, avst: 40, yaw: 1, pitch: .2 }, renderer: { render: ekte } }; let underBygg = null, bestilt = null;
    const pg = side(R3, { nytt3dUtsnitt: async (cx, cy, S) => { bestilt = [cx, cy, S]; R3.bygger = true; await new Promise(r => setTimeout(r, 60)); underBygg = R3.renderer.render; R3.ut = { cx, cy, S }; R3.bygger = false; } });
    const f = { d3: true, utsnitt: [196400, 6898900, 3828], bane: { x: 0, y: 0, avst: 3000, yaw: 0, pitch: .75 }, marked: 'x'.repeat(50) };
    const l = løkke(R3), b0 = bilder, g = await tilbake3d(pg, f, 5000); clearInterval(l);
    krev(bilder - b0 >= 2, 'tilbake3d svarte før to ekte bilder var tegnet: ' + (bilder - b0));
    krev(/bygget på nytt/.test(g.join()) && bestilt && bestilt[2] === 3828 && underBygg !== ekte && R3.renderer.render === ekte && R3.bane.avst === 3000 && R3.bane.yaw === 0 && R3.ut.S === 3828, 'tilbake3d bygger på nytt: ' + JSON.stringify(g) + ' ' + JSON.stringify(R3.bane)); }
  // 6) tilbake3d: bare kameraet er flyttet -> ingen bygging
  { const R3 = { ut: { cx: 196400, cy: 6898900, S: 3828 }, bygger: false, neste: null, fot: null, bane: { x: 30, y: -20, avst: 3000, yaw: 0, pitch: .75 }, renderer: { render: ekte } }; let bygget = false;
    const g = await tilbake3d(side(R3, { nytt3dUtsnitt: async () => { bygget = true; } }), { d3: true, utsnitt: [196400, 6898900, 3828], bane: { x: 0, y: 0, avst: 3000, yaw: 0, pitch: .75 } }, 5000);
    krev(/kameraet satt tilbake/.test(g.join()) && !bygget && R3.bane.x === 0 && R3.renderer.render === ekte, 'tilbake3d flytter bare kameraet: ' + JSON.stringify(g)); }
  // 7) tilbake3d: byggingen kaster -> meldes, og tegningen er tilbake
  { const R3 = { ut: { cx: 1, cy: 2, S: 3 }, bygger: false, neste: null, fot: null, bane: { x: 0, y: 0, avst: 1, yaw: 0, pitch: 0 }, renderer: { render: ekte } };
    const g = await tilbake3d(side(R3, { nytt3dUtsnitt: async () => { throw new Error('nei'); } }), { d3: true, utsnitt: [5, 6, 7], bane: { x: 0, y: 0, avst: 1, yaw: 0, pitch: 0 } }, 5000);
    krev(/feil: nei/.test(g.join()) && R3.renderer.render === ekte, 'tilbake3d når byggingen kaster: ' + JSON.stringify(g)); }
  // 8) glemHus: husmodellene glemmes mellom vaktene – huset i fokus og registrerte prøvehus beholdes, lista over nære hus følger med
  { const hus = i => ({ i }), P2 = { HUS: new Map([[4242, hus(4242)], [7, hus(7)], [8, hus(8)], [9, hus(9)]]), S: { fokus: { i: 7 }, prøve: new Map([[9, {}]]), nær: [hus(4242), hus(7), hus(8)], sist: 'x' } };
    const n = await glemHus(side({}, { Plantegning2D: P2 }));
    krev(n === 2 && !P2.HUS.has(4242) && !P2.HUS.has(8) && P2.HUS.has(7) && P2.HUS.has(9), 'glemHus glemmer alt unntatt fokus og prøvehus: ' + n + ' ' + [...P2.HUS.keys()]);
    krev(P2.S.nær.length === 1 && P2.S.nær[0].i === 7 && P2.S.sist === null, 'glemHus rydder lista over nære hus og ber om ny leting: ' + JSON.stringify(P2.S.nær) + ' ' + P2.S.sist);
    krev(await glemHus(side({}, { Plantegning2D: P2 })) === 0 && P2.S.nær.length === 1, 'glemHus en gang til gjør ingenting');
    krev(await glemHus(side({})) === 0, 'glemHus uten plantegningen svarer 0'); }
  // 9) tilbake3d etter et langt hopp (vakta «gå» lot utsnittet ligge 1894 m unna): spilløkka måler farten til kameraet og bestiller et
  //    utsnitt «foran deg» når kameraet flytter seg langt mellom to bilder – et hopp fra kontrollen skal ikke telle som fart
  { const R3 = { ut: { cx: 201571, cy: 6923683, S: 6000 }, bygger: false, neste: null, fot: null, bane: { x: 1644, y: -940, avst: 7920, yaw: 0, pitch: .75 }, renderer: { render: ekte }, forut: null, forutT: 0 };
    const bestilt = [];
    // som spillets nytt3dUtsnitt: en bestilling mens det bygges, legges i kø og vinner; kameraet beholder plassen sin i verden
    const nytt = async (cx, cy, S) => { if (R3.bygger) { R3.neste = [cx, cy, S]; return; } R3.bygger = true; bestilt.push([cx, cy]); await new Promise(r => setTimeout(r, 40));
      if (!R3.neste) { const u = R3.ut; R3.bane.x += u.cx - cx; R3.bane.y += u.cy - cy; R3.ut = { cx, cy, S }; } R3.bygger = false;
      if (R3.neste) { const n = R3.neste; R3.neste = null; await nytt(...n); } };
    // som forut3d i spilløkka: mer enn 500 m mellom to bilder = «du flyr fort» -> et utsnitt 43 m foran bestilles
    const forut = setInterval(() => { const u = R3.ut, x = u.cx + R3.bane.x, y = u.cy + R3.bane.y; if (!R3.forut) R3.forut = { x, y }; const F = R3.forut, d = Math.hypot(x - F.x, y - F.y); F.x = x; F.y = y; R3.forutT = 1;
      if (d > 500 && !R3.bygger) nytt(Math.round(x) + 43, Math.round(y), u.S); }, 7);
    const l = løkke(R3), mål = [203215.4, 6922743.3, 6000], g = await tilbake3d(side(R3, { nytt3dUtsnitt: nytt }), { d3: true, utsnitt: mål, bane: { x: 0, y: 0, avst: 7920, yaw: 0, pitch: .75 } }, 8000);
    await new Promise(r => setTimeout(r, 150)); clearInterval(l); clearInterval(forut);
    krev(Math.abs(R3.ut.cx - mål[0]) < .5 && Math.abs(R3.ut.cy - mål[1]) < .5 && R3.bane.x === 0 && R3.bane.y === 0 && !R3.bygger, 'tilbake3d etter et langt hopp: utsnittet havnet i ' + JSON.stringify(R3.ut) + ' ' + JSON.stringify(R3.bane) + ' bestilt ' + JSON.stringify(bestilt) + ' ' + JSON.stringify(g));
    krev(bestilt.length === 1 && /bygget på nytt/.test(g.join()), 'tilbake3d etter et langt hopp skal bygge én gang: ' + JSON.stringify(bestilt) + ' ' + JSON.stringify(g)); }
  // 10) grunn3d: 3D settes ved leiren før første vakt (hoveddelen lot den stå 25 km unna) – ikke uten 3D eller uten leir
  { const lagR3 = () => ({ ut: { cx: 203215.4, cy: 6922743.3, S: 6000 }, bygger: false, neste: null, fot: null, bane: { x: 12, y: 3, avst: 7920, yaw: .4, pitch: .75 }, renderer: { render: ekte } });
    const nyttFor = R3 => async (cx, cy, S) => { R3.bygger = true; await new Promise(r => setTimeout(r, 30)); R3.ut = { cx, cy, S }; R3.bygger = false; };
    const Opp = { tilstand: () => ({ leir: { x: 196400, y: 6898900 } }) };
    { const R3 = lagR3(), l = løkke(R3), g = await grunn3d(side(R3, { nytt3dUtsnitt: nyttFor(R3), OppstartSpill: Opp }), 5000); clearInterval(l);
      krev(g && /bygget på nytt/.test(g.join()) && R3.ut.cx === 196400 && R3.ut.cy === 6898900 && R3.ut.S === GRUNN3D.S && R3.bane.x === 0 && R3.bane.y === 0 && R3.bane.avst === GRUNN3D.avst && R3.bane.yaw === 0, 'grunn3d setter 3D ved leiren: ' + JSON.stringify(g) + ' ' + JSON.stringify(R3.ut) + ' ' + JSON.stringify(R3.bane)); }
    { const R3 = lagR3(), pg = side(R3, { nytt3dUtsnitt: nyttFor(R3), OppstartSpill: Opp }); pg.ctx.på3d = false; const g = await grunn3d(pg, 5000);
      krev(g === null && R3.ut.cx === 203215.4, 'grunn3d uten 3D skal ikke gjøre noe: ' + JSON.stringify(g)); }
    { const R3 = lagR3(), g = await grunn3d(side(R3, { nytt3dUtsnitt: nyttFor(R3), OppstartSpill: { tilstand: () => null } }), 5000);
      krev(g === null && R3.ut.cx === 203215.4, 'grunn3d uten leir skal ikke gjøre noe: ' + JSON.stringify(g)); } }
  console.log(feil ? `${feil} FEIL i test_tilstandsvakt` : 'ok  test_tilstandsvakt: 50 sjekker');
  process.exit(feil ? 1 : 0);
})();
