/* Vær og årstider: regler uten DOM (Node: require('./vaer'); nettleser: globalThis.Vaer).
 * Årstiden velges i ☰ (sommer ved start). Været skifter av seg selv hver 1–4 spilltime etter årstidens sannsynligheter,
 * eller låses i menyen. Været gir sikt (faktor på lagenes siktvidde), dis (faktor på 3D-disen), skydekke og nedbør.
 * Snø på bakken over en snøgrense som følger årstiden; i snøvær faller snøgrensen ned i dalen. Tallene er forslag.
 */
(function (rot) {
  'use strict';
  // felles tilfeldighet (spill/tilfeldig.js, M0 i docs/plan-flerspiller.md): samme frø gir samme svar på alle maskiner
  const TILFELDIG = (typeof globalThis !== 'undefined' && globalThis.Tilfeldig) || (typeof require === 'function' ? require('./tilfeldig') : null);
  const tilf = TILFELDIG ? TILFELDIG.verden : Math.random;
  // regn/snø: nedbør (0–1), vind: ekstra vind (m/s), dt: tåke i dalbunnen om morgenen (faktor), dh: tåke i dalen hele dagen
  const VÆR = {
    klart: { navn: 'Klart', sikt: 1, dis: 1, sky: .1, nedbør: null, vind: 0, dt: 1, dh: 0 },
    skyet: { navn: 'Skyet', sikt: .95, dis: .75, sky: .8, nedbør: null, vind: 1.5, dt: .6, dh: 0 },
    regn: { navn: 'Regn', sikt: .7, dis: .4, sky: 1, nedbør: 'regn', vind: 4, dt: .2, dh: 0 },
    snø: { navn: 'Snø', sikt: .55, dis: .3, sky: 1, nedbør: 'snø', vind: 3, dt: 0, dh: 0 },
    tåke: { navn: 'Tåke', sikt: .3, dis: .1, sky: .6, nedbør: null, vind: -2, dt: 1, dh: .85 },
    // storm (12. nov, brukeren: «legg til bølger, vind og tåke»): kuling med regn (snø om vinteren), store bølger og skum på sjøen
    storm: { navn: 'Storm', sikt: .6, dis: .45, sky: 1, nedbør: 'regn', vind: 10, dt: 0, dh: 0 },
    // FØRSTE SNØ (R19-1, 24. nov, brukerens bilder fra en fjelltur sent på høsten): en lett snøbyge som legger et tynt, flekkvis lag
    // langt ned i dalen også høst og vår (mengde = hvor tykt laget blir, 0–1; Claudes forslag). Om sommeren faller den som regn.
    snøpudder: { navn: 'Lett snø', sikt: .8, dis: .55, sky: .9, nedbør: 'snø', vind: 2, dt: .3, dh: 0, mengde: .35 },
  };
  // dag: dagen i året spillet går på; snøgrense i moh.; temp: [natt, dag] i dalen (Dombås, ca. 650 moh.); vær: sannsynligheter;
  // fukt: hvor lett det blir morgentåke i dalen; nordlys: andelen klare netter med nordlys
  const ÅRSTIDER = {
    vinter: { navn: 'Vinter', dag: 31, snøgrense: -1000, høst: 0, temp: [-16, -6], fukt: .3, nordlys: .4, vær: { klart: .28, skyet: .3, snø: .24, snøpudder: .06, tåke: .07, storm: .05 } },
    vår: { navn: 'Vår', dag: 125, snøgrense: 1050, høst: 0, temp: [-2, 9], fukt: .55, nordlys: .2, vær: { klart: .31, skyet: .35, regn: .15, snø: .07, snøpudder: .04, tåke: .08 } },
    sommer: { navn: 'Sommer', dag: 200, snøgrense: 1900, høst: 0, temp: [6, 18], fukt: .4, nordlys: 0, vær: { klart: .45, skyet: .3, regn: .18, tåke: .07 } },
    høst: { navn: 'Høst', dag: 268, snøgrense: 1350, høst: 1, temp: [0, 10], fukt: .85, nordlys: .3, vær: { klart: .25, skyet: .3, regn: .17, snø: .03, snøpudder: .08, tåke: .1, storm: .07 } },
  };
  // FØRSTESNØEN per årstid (Claudes forslag): grense = hvor langt ned (moh.) en lett snøbyge legger snø (en svak byge når ikke så langt
  // ned: + svak · 250 m), smelt = hvor mange spilltimer det tynne laget ligger når det ikke snør (regn tar det tre ganger så fort),
  // legg = hvor mange spillminutter en byge bruker på å legge hele laget sitt.
  const PUDDER = { vinter: { grense: 0, smelt: 48 }, vår: { grense: 450, smelt: 6 }, sommer: { grense: 1500, smelt: 2 }, høst: { grense: 200, smelt: 20 }, legg: 90, svak: 250 };
  const REKKE = ['sommer', 'høst', 'vinter', 'vår'], VÆRREKKE = ['auto', 'klart', 'skyet', 'regn', 'snøpudder', 'snø', 'tåke', 'storm'];
  const FELT = ['sikt', 'dis', 'sky', 'regn', 'snø', 'vind', 'dt', 'dh'];

  // fra: verdiene været skifter fra (blandet), start/varighet: overgangen i spillminutter; styrke: hvor kraftig været er (torden ved kraftig regn)
  // pudder: det tynne snølaget fra lette snøbyger (0–1), pg: hvor langt ned det ligger (moh.)
  function ny(årstid = 'sommer') { return { årstid, vær: 'klart', låst: null, til: 120, fra: null, start: 0, varighet: 0, styrke: .6, våt: 0, sistT: null, pudder: 0, pg: null }; }
  function trekk(vekter, r) { let s = 0; for (const [k, v] of Object.entries(vekter)) { s += v; if (r < s) return k; } return Object.keys(vekter)[0]; }
  const glatt = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const trinn = (a, b, x) => glatt((x - a) / (b - a));
  // Verdiene for én værtype i årstiden (om sommeren faller snøen som regn i dalen)
  function verdier(S, vær) {
    const V = VÆR[vær], å = ÅRSTIDER[S.årstid]; let regn = V.nedbør === 'regn' ? 1 : 0, snø = V.nedbør === 'snø' ? 1 : 0;
    if (vær === 'snøpudder') { snø = V.mengde; if (å.snøgrense > 1800) { snø = 0; regn = V.mengde; } }
    else if (snø && å.snøgrense > 700) { snø = 0; regn = 1; }
    if (regn && vær === 'storm' && å.snøgrense < 0) { regn = 0; snø = 1; }
    return { sikt: V.sikt, dis: V.dis, sky: V.sky, regn, snø, vind: V.vind, dt: V.dt, dh: V.dh };
  }
  // Blandingen ved spillminutt t: myk overgang (glatt kurve) fra de gamle verdiene til det nye været over S.varighet minutter.
  function blandet(S, t) {
    const mål = verdier(S, S.vær); if (!S.fra || !S.varighet || t == null) return mål;
    const k = glatt((t - S.start) / S.varighet); if (k >= 1) return mål;
    const ut = {}; for (const f of FELT) ut[f] = S.fra[f] + (mål[f] - S.fra[f]) * k; return ut;
  }
  // (runde 6, 19. nov: fraVær = været det skifter fra, så statuslinja kan si «Klart → regn» mens overgangen pågår – før sto «Regn» øverst
  // mens 3D fortsatt viste blå himmel tidlig i overgangen)
  function skift(S, nytt, t, varighet) { S.fra = t == null ? null : blandet(S, t); S.fraVær = S.vær; S.start = t || 0; S.varighet = varighet; S.vær = nytt; }
  // Hvor langt overgangen er kommet (0–1; 1 = ferdig eller ingen overgang)
  function overgang(S, t) { if (!S.fra || !S.varighet || t == null) return 1; return Math.max(0, Math.min(1, (t - S.start) / S.varighet)); }
  // Ett steg: t i spillminutter. Gir true når været skiftet. Bakken blir våt i regnet (ca. 25 min) og tørker sakte (ca. 2,5 t).
  function steg(S, t, rnd = tilf) {
    const dt = S.sistT == null ? 0 : Math.max(0, Math.min(600, t - S.sistT)); S.sistT = t;
    const b = blandet(S, t), mål = b.regn * (.55 + .45 * S.styrke);
    S.våt = S.våt < mål ? Math.min(mål, S.våt + dt / 25) : Math.max(mål, S.våt - dt / 150);
    pudderSteg(S, b, dt);
    if (S.låst) { if (S.vær === S.låst) return false; skift(S, S.låst, t, 0); return true; }
    if (t < S.til) return false;
    S.til = t + 60 + rnd() * 180; const nytt = trekk(ÅRSTIDER[S.årstid].vær, rnd());
    if (nytt === S.vær) return false;
    // overgangen: 25–45 spillminutter (Claudes forslag; før 45–90, som ved 1× = sanntid ga nesten halvannen time med blå himmel og «Regn» øverst)
    skift(S, nytt, t, 25 + rnd() * 20); S.styrke = .35 + rnd() * .65; return true;
  }
  // Førstesnøen: mens det snør, legger laget seg opp mot bygens mengde (b.snø) på PUDDER.legg minutter; ellers smelter det på
  // årstidens smelt-timer (raskere i regn). Grensen settes når et nytt lag begynner å legge seg.
  function pudderSteg(S, b, dt) {
    if (S.pudder == null) S.pudder = 0; const P = PUDDER[S.årstid] || PUDDER.høst;
    if (b.snø > .02 && S.pudder < b.snø) {
      if (S.pudder < .02 || S.pg == null) S.pg = P.grense + (1 - (S.styrke == null ? .6 : S.styrke)) * PUDDER.svak;
      S.pudder = Math.min(b.snø, S.pudder + dt / PUDDER.legg);
    } else if (b.snø <= .02 && S.pudder > 0) {
      S.pudder = Math.max(0, S.pudder - dt / (60 * P.smelt) * (b.regn > .3 ? 3 : 1));
      if (S.pudder === 0) S.pg = null;
    }
  }
  function settÅrstid(S, å, t) { S.årstid = å; S.fra = null; if (!S.låst) { const v = ÅRSTIDER[å].vær; if (!v[S.vær]) { S.vær = 'skyet'; } S.til = t + 30; } }
  // Låst vær fra menyen kommer med en gang (visningen glatter det over noen sekunder)
  function låsVær(S, v) { S.låst = v === 'auto' ? null : v; if (S.låst) { S.vær = S.låst; S.fra = null; S.fraVær = null; } }
  // Høyden over horisonten (grader) for deklinasjon dekl (grader) og timevinkel ω (timer fra sør) på bredde 62,1° N (Dombås)
  function høyde(dekl, ω, bredde = 62.1) {
    const δ = dekl * Math.PI / 180, φ = bredde * Math.PI / 180, w = ω * 15 * Math.PI / 180;
    return Math.asin(Math.sin(φ) * Math.sin(δ) + Math.cos(φ) * Math.cos(δ) * Math.cos(w)) * 180 / Math.PI;
  }
  const deklinasjon = dag => 23.44 * Math.sin(2 * Math.PI * (284 + dag) / 365);
  // Solhøyden i grader (bredde 62,1° N = Dombås), dag i året og klokketime (lokal soltid ~ klokka − 0,6 t om sommeren).
  function solHøyde(dag, time, bredde = 62.1) { return høyde(deklinasjon(dag), time - 12.6 - (dag > 85 && dag < 302 ? 1 : 0), bredde); }
  // Månefasen 0–1 (0 = ny, 0,5 = full) for dag i året og klokketime i år 2023 (spillet foregår i 2023). Kjent nymåne 6. jan. 2000 18:14 UTC.
  function måneFase(dag, time = 12, år = 2023) {
    const jd = 2451544.5 + (Date.UTC(år, 0, 1) - Date.UTC(2000, 0, 1)) / 864e5 + (dag - 1) + (time - 1) / 24;
    return (((jd - 2451550.26) / 29.530588853) % 1 + 1) % 1;
  }
  // Månen: fasen, hvor mye av skiva som lyser (0–1), høyden (grader) og hvor mange timer den ligger etter sola på himmelen.
  // Forenklet: månen står fase · 360° øst for sola langs ekliptikken (deklinasjonen som sola har fase · ett år senere).
  function måne(dag, time, år = 2023) {
    const fase = måneFase(dag, time, år), lys = (1 - Math.cos(2 * Math.PI * fase)) / 2, etter = fase * 24.84;
    return { fase, lys, etter, høyde: høyde(deklinasjon(dag + fase * 365.25), time - etter - 12.6 - (dag > 85 && dag < 302 ? 1 : 0)) };
  }
  // Hvor mørkt det er (0 dag – 1 natt) etter solhøyden: overgangen går fra 4° over til 8° under horisonten.
  const mørke = e => trinn(4, -8, e);
  // Andelen lyse vinduer om kvelden og natta (folk legger seg, noen står tidlig opp)
  function vinduAndel(time) {
    const h = ((time % 24) + 24) % 24;
    if (h >= 15 && h < 22.5) return .5; if (h >= 22.5) return .5 - .3 * (h - 22.5) / 1.5;
    if (h < 1.5) return .2 - .08 * h / 1.5; if (h < 5) return .1; if (h < 7.5) return .1 + .3 * (h - 5) / 2.5; return .4 - .3 * Math.min(1, (h - 7.5) / 2);
  }
  // fast tilfeldig tall 0–1 per heltall (samme natt gir samme svar)
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // Nordlys (0–1): bare noen klare netter i den mørke årstiden, sterkest rundt kl. 23
  function nordlys(årstid, dagNr, time, e, sky) {
    const å = ÅRSTIDER[årstid]; if (!å.nordlys || hash(dagNr * 3 + REKKE.indexOf(årstid)) > å.nordlys) return 0;
    const fra23 = Math.abs((((time - 23) % 24) + 36) % 24 - 12);
    return (.55 + .45 * hash(dagNr + 99)) * (1 - trinn(1.5, 4.5, fra23)) * trinn(-8, -14, e) * (1 - trinn(.35, .75, sky));
  }
  // Vinden (m/s, retningen den blåser MOT som vinkel i kartet: 0 = øst, π/2 = nord) skifter sakte med tiden og etter været
  function vind(t, ekstra) {
    const fart = Math.max(.3, 2.6 + 1.8 * Math.sin(t / 377) + .9 * Math.sin(t / 131 + 1) + ekstra);
    return { fart, retning: .45 + .7 * Math.sin(t / 911) + .3 * Math.sin(t / 263 + 2) };
  }
  // Det som visningen trenger: sikt, dis, sky, nedbør, snøgrense (moh.), høstfarge (0–1), temperatur i dalen (°C). Med t (spillminutter)
  // blandes været mykt mellom to værtyper; ellers verdiene til været slik det står nå.
  function tilstand(S, time, t) {
    const V = VÆR[S.vær], Å = ÅRSTIDER[S.årstid], b = blandet(S, t);
    // (R19-1) en lett snøbyge (snøpudder) er også nedbør, men flytter ikke den faste snøgrensen – den legger sitt eget tynne lag (pudder)
    const lett = S.vær === 'snøpudder', nedbør = b.regn >= .5 ? 'regn' : b.snø >= .5 ? 'snø' : lett && b.snø >= .2 ? 'snø' : lett && b.regn >= .2 ? 'regn' : null;
    const snøgrense = Å.snøgrense + (Math.min(Å.snøgrense, 300) - Å.snøgrense) * (lett ? 0 : b.snø);
    const døgn = .5 - .5 * Math.cos((time - 3) / 24 * 2 * Math.PI), temp = Math.round(Å.temp[0] + (Å.temp[1] - Å.temp[0]) * døgn - 2 * trinn(.6, .8, b.sky));
    const dagNr = t == null ? 0 : Math.floor((6 + t / 60) / 24), morgen = trinn(3, 5, time) * (1 - trinn(8.5, 11, time));
    const dalTåke = Math.min(1, Math.max(b.dh, morgen * Å.fukt * b.dt * 1.15));
    const torden = b.regn * (S.styrke > .72 ? 1 : 0) * ({ sommer: 1, høst: .5, vår: .3 }[S.årstid] || 0);
    // navnNå: det statuslinja viser – i første halvdel av en overgang «Klart → regn», ellers navnet på været
    // (19. des, Ingrid r8 #19: «3D viser regn mens været sier Klart») – går det fra nedbør til opphold, står «Regn → klart» til nedbøren
    // faktisk har gitt seg (blandet regn/snø under 0,12), ikke bare til overgangen er halvveis
    const k = overgang(S, t), fra = S.fraVær && S.fraVær !== S.vær && VÆR[S.fraVær] ? VÆR[S.fraVær].navn : null, henger = !!fra && k < 1 && !V.nedbør && Math.max(b.regn, b.snø) > .12,
      navnNå = (k < .5 || henger) && fra ? fra + ' → ' + V.navn.toLowerCase() : V.navn;
    return { vær: S.vær, navn: V.navn, navnNå, overgang: k, årstid: S.årstid, årstidNavn: Å.navn, dag: Å.dag, dato: Å.dag + dagNr, dagNr, sikt: b.sikt, dis: b.dis, sky: b.sky, nedbør,
      regn: b.regn, snø: b.snø, snøgrense, høst: Å.høst, temp, pudder: S.pudder || 0, pudderGrense: S.pg == null ? PUDDER[S.årstid].grense : S.pg, vind: vind(t || 0, b.vind), våt: S.våt || 0, dalTåke, torden, styrke: S.styrke };
  }
  // DISEN I 3D OVENFRA (runde 8, 20. nov, kritikken: «3D-kartet ovenfra er nesten helt grått i regn»). Før ble disens avstander
  // ganget med været (regn 0,4) også når kameraet var høyt oppe: bakken midt i bildet lå da bak disens ytterkant, og alt ble grått.
  // Nå: nede ved bakken (går, lavt kamera) som før; høyt oppe begynner disen et stykke før bakken midt i bildet og tetner bortover,
  // så landskapet synes, med mer dis jo lenger unna. D = avstanden fra kameraet til punktet det ser på (meter).
  // Claudes forslag (alle tallene): lav/høy = kameraavstanden der overgangen begynner og er ferdig; nær = disens begynnelse som andel
  // av D (bunn + dis × nærDis); fjern = hvor mye av rommet bak bakken som beholdes (bunn + (1 − bunn) × dis).
  const DIS3D = { lav: 160, høy: 1400, nærBunn: .45, nærDis: .45, fjernBunn: .3 };
  // dis3d(near, far, dis, D): disens nye { near, far } når været gir faktoren dis (1 = klart). near/far er kameraets egne (uten vær).
  function dis3d(near, far, dis, D) {
    if (!(dis < 1)) return { near, far };
    const lavFar = Math.max(140, far * dis), lavNear = Math.min(near * dis, lavFar * .25), w = trinn(DIS3D.lav, DIS3D.høy, D || 0);
    if (w <= 0) return { near: lavNear, far: lavFar };
    const hNear = D * (DIS3D.nærBunn + DIS3D.nærDis * dis), hFar = D + Math.max(50, far - D) * (DIS3D.fjernBunn + (1 - DIS3D.fjernBunn) * dis);
    return { near: lavNear + (hNear - lavNear) * w, far: lavFar + (hFar - lavFar) * w };
  }
  const api = { skift, VÆR, ÅRSTIDER, PUDDER, pudderSteg, REKKE, VÆRREKKE, ny, steg, settÅrstid, låsVær, solHøyde, tilstand, blandet, overgang, måneFase, måne, mørke, vinduAndel, nordlys, vind, trinn, DIS3D, dis3d };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else rot.Vaer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
