/* Riksbrudd – KRIG (nattarbeidet 18. nov): regler uten DOM (Node: require('./krig'); nettleser: globalThis.Krig).
 * Flanke og rygg, dekning bak hus, sårede som bæres, fanger og overgivelse, fiendens førere og væremåte, røvernes varianter,
 * etterretning, natt og nattsikt, røyk/lys/støy, bakhold på veg, beleiring, våpenhvile, bygdevern og helikopterfrakt.
 * Visningen ligger i spill/krig-visning.js. ALLE TALLENE ER CLAUDES FORSLAG (brukeren har ikke bestemt dem).
 */
(function (rot) {
  'use strict';
  // Claudes forslag – samlet på ett sted
  const REGLER = {
    // retningen laget vender: innenfor «front» grader fra nesa er det forfra, over «rygg» er det bakfra, ellers i flanken.
    // snu: grader per spillminutt et lag som står stille, snur seg mot den som skyter. nedgravd: så mye av overtaket som er igjen.
    flanke: { front: 60, rygg: 120, flankeF: 1.25, ryggF: 1.5, nedgravd: .5, snu: 12 },
    // et lag som står stille i tettbebyggelse (terrengklasse 7), har hus å gjemme seg bak
    hus: { klasse: 7, tar: .7, nær: 14 },
    // sårede bæres: farten synker per såret (ned til «minst»); ved leiren blir én frisk per «leir» minutter, med sykestue per «sykestue»
    sårede: { per: .06, minst: .6, sykestue: 30, leir: 180, avstand: 300 },
    // overgivelse: knust = så mange ute av kamp, og en fiende innen «nær» meter; omringet = fiender på to sider (minst «vinkel»
    // grader mellom dem) innen «omringet» meter, og styrkeforholdet under «forhold». Seige førere tåler «seig» ute av kamp.
    overgi: { knust: 6, nær: 300, omringet: 600, vinkel: 120, forhold: .5, seig: 8, fangeFart: .9, avstandLeir: 300 },
    // etterretning: avhør tar «avhør» minutter og gjelder i «varer»; radiomasten fanger opp en melding hvert «hver» minutt med
    // «sjanse» per lag innen «rekkevidde», og stedet er «feil» meter unøyaktig; det egne lag ser, huskes i «sett» minutter.
    etterretning: { avhør: 60, varer: 240, hver: 30, sjanse: .35, rekkevidde: 15000, feil: 500, sett: 180, radioVarer: 90 },
    // natt: fra «kveld» til «morgen» ser alle «sikt» ganger så langt (glir over «skumring» timer). Nattsikt (utstyr) opphever det.
    natt: { kveld: 22, morgen: 4.5, skumring: 1.5, sikt: .45, nattsiktPris: 400000 },
    // røyk skjuler (færre treff på den som står i røyken, og dårligere ild ut av den), lysrakett opphever natta rundt seg,
    // støy trekker fiendens lag som hører den, til stedet. «antall» av hver per lag; fylles opp ved leiren.
    røyk: { radius: 120, varer: 15, tar: .4, ild: .5, antall: 2 }, lys: { radius: 800, varer: 10, antall: 2 },
    støy: { kast: 1500, hører: 3000, varer: 30, antall: 2 },
    // bakhold på veg: et lag som ligger stille i bakhold, stopper fiendens kjøretøy innen «avstand» meter; de som sitter på, tar
    // en ildrunde med «ild» ganger så mange treff, og kjøretøyet tas når ingen forsvarer det.
    bakhold: { avstand: 200, ild: 2 },
    // beleiring: egne lag på to sider (minst «vinkel» grader) innen «ring» meter fra tettstedet. Etter «svekket» minutter skyter
    // garnisonen dårligere («ild») og får ikke ammunisjon; etter «girSeg» minutter gir den seg. Uten strøm (et sprengt kraftverk
    // innen «kraft» meter) går tiden «utenStrøm» ganger så fort.
    beleiring: { ring: 1500, vinkel: 100, svekket: 360, girSeg: 720, utenStrøm: 1.5, ild: .7, kraft: 10000 },
    // våpenhvile: prisen i kroner, hvor lenge (spillminutter), prisen øker for hver avtale og dobles etter et brudd
    fred: { pris: 5e6, varer: 1440, økning: 1.5, brudd: 2 },
    // bygdevern i tettsteder ingen eier: én mann per «perFolk» innbyggere (mellom «minst» og «høyst»), treffsjanse per mann og
    // runde; en avtale koster «kr» per innbygger (mellom «krMinst» og «krHøyst»). Å knuse vernet koster «moral» i leiren. etterOppdrag: spillminutter egne lag får på å gå ut etter en levert kontrakt (Claudes forslag, 3 t).
    vern: { perFolk: 150, minst: 3, høyst: 14, treff: .04, motTreff: .06, kr: 2000, krMinst: 5e5, krHøyst: 8e6, moral: 5, etterOppdrag: 180 },
    // helikopterfrakt: fart i km/t, lengste tur i meter, pris per tur i kroner
    heli: { fart: 200, radius: 60000, pris: 50000, plasser: 12 },
    // drone i kameravakta: varsler om samme lag høyst hvert «varsel» minutt
    drone: { varsel: 20 },
    // røverne: sabotørene må stå «sabotasje» meter fra bygget, skaden de gjør, og hvor langt unna de er borte
    røvere: { sabotasje: 60, skade: .6, flukt: 2000, venterHøyst: 480 },
    // (runde 4) dekning bak leirens egne bygg: et eget lag som står stille innen «nær» meter fra et ferdig bygg, med bygget mellom
    // seg og den som skyter, tar «tar» av treffene («lett» bak telt, drivhus, solceller og vakttårn). Sandsekkvollen har sin egen
    // regel (spill/folk-visning.js); gjerder, porter, veger, master og helikopterplassen gir ingen dekning.
    leirbygg: { nær: 6, tar: .55, lett: .8, lette: ['lagertelt', 'drivhus', 'solcelle', 'vakttårn'],
      ingen: ['sandsekkvoll', 'gjerde', 'port', 'veg', 'kameramast', 'radiomast', 'helikopterplass'] },
    // (runde 4) fanger. bytte: «pris» kr per fange fra motstanderen, eller én mot én mot egne de har tatt.
    // arbeid: en fange er en halv arbeider («arbeid») på oppgaven, men bare der minst én av dine arbeider (høyst «maksF» ganger så
    // mye). Rømming per døgn for en fange i arbeid: «rømBase», pluss opptil «rømLav» når ingen vokter (én vakt holder «perVakt»).
    // god behandling: «mat» rasjoner per fange per døgn. Etter «døgn» døgn med god behandling kan de spørres om å bli med: sjansen
    // er «ja» + «jaMoral» × moralen/100, og «forræder» av dem som blir med, arbeider egentlig for fienden. Nei: spør igjen om
    // «nyttForsøk» døgn. De nye er mer trofaste («lojal») enn fanger som slippes rett inn (spill/samfunn.js).
    fange: { pris: 150000, arbeid: .5, maksF: 2, oppgaver: ['bygg', 'hogst', 'riving', 'frakt'], rømBase: .03, rømLav: .25, perVakt: 4,
      mat: 1, døgn: 3, ja: .3, jaMoral: .3, forræder: .1, nyttForsøk: 1, lojal: [.4, .6],
      // (runde 4, del 2) motstanderen foreslår selv et bytte når begge har fanger: prøver hvert «forslagHver» spillminutt med sjansen
      // «forslagSjanse»; forslaget står i «forslagVarer» minutter
      forslagHver: 360, forslagSjanse: .5, forslagVarer: 720 },
  };
  const RAD = Math.PI / 180;
  // minste vinkel mellom to retninger (0–π)
  const vinkel = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };

  // ---------- flanke og rygg ----------
  // b vender mot «retning» og blir skutt på fra (ax, ay). Gir { f, hva }.
  function flanke(retning, bx, by, ax, ay, nedgravd) {
    const R = REGLER.flanke, v = vinkel(retning || 0, Math.atan2(ay - by, ax - bx)) / RAD;
    let f = 1, hva = 'front'; if (v > R.rygg) { f = R.ryggF; hva = 'rygg'; } else if (v > R.front) { f = R.flankeF; hva = 'flanke'; }
    if (nedgravd && f > 1) f = 1 + (f - 1) * R.nedgravd;
    return { f, hva };
  }
  // laget snur seg mot «mål» (radianer) i «minutter»
  function snu(retning, mål, minutter) {
    const maks = REGLER.flanke.snu * RAD * minutter; let d = (mål - retning) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d) <= maks ? mål : retning + Math.sign(d) * maks;
  }
  // ---------- dekning bak hus ----------
  // vedHus: laget står i eller inntil et ekte bygg (husomrissene, når de er lastet)
  const husVern = (klasse, marsj, vedHus) => (!marsj && (klasse === REGLER.hus.klasse || vedHus) ? REGLER.hus.tar : 1);
  // punktene som sjekkes mot husomrissene: midten og en ring rundt laget
  const husPunkter = (x, y) => { const r = REGLER.hus.nær, ut = [[x, y]]; for (let i = 0; i < 8; i++) ut.push([x + Math.cos(i * Math.PI / 4) * r, y + Math.sin(i * Math.PI / 4) * r]); return ut; };
  // ---------- sårede ----------
  const sårede = menn => (menn || []).filter(m => m.hp > 0 && m.hp < 1).length;
  const sårFart = menn => Math.max(REGLER.sårede.minst, 1 - REGLER.sårede.per * sårede(menn));
  // stell ved leiren: akk = minutter spart opp. Gir { friske: [navn], akk }.
  function stell(menn, minutter, sykestue, akk) {
    const per = sykestue ? REGLER.sårede.sykestue : REGLER.sårede.leir, friske = []; akk = (akk || 0) + minutter;
    if (!sårede(menn)) return { friske, akk: 0 };
    while (akk >= per) { const m = (menn || []).find(q => q.hp > 0 && q.hp < 1); if (!m) { akk = 0; break; } m.hp = 1; friske.push(m.navn); akk -= per; }
    return { friske, akk };
  }
  // ---------- overgivelse ----------
  // fiender: [{ x, y }] innen rekkevidde. Omringet = to av dem står i hver sin retning (minst «vinkel» grader fra hverandre).
  function omringet(lag, fiender) {
    const R = REGLER.overgi, nær = (fiender || []).filter(f => Math.hypot(f.x - lag.x, f.y - lag.y) <= R.omringet).map(f => Math.atan2(f.y - lag.y, f.x - lag.x));
    for (let i = 0; i < nær.length; i++) for (let j = i + 1; j < nær.length; j++) if (vinkel(nær[i], nær[j]) / RAD >= R.vinkel) return true;
    return false;
  }
  // o: { ute, nær (meter til nærmeste fiende, null = ingen), omringet, forhold (egen styrke / fiendens), seig }. Gir grunnen eller null.
  function girSeg(o) {
    const R = REGLER.overgi, knust = o.seig ? R.seig : R.knust;
    if (o.ute >= knust && o.nær !== null && o.nær !== undefined && o.nær <= R.nær) return 'laget er knust, og fienden står like ved';
    if (o.omringet && o.forhold < R.forhold && o.ute >= 2) return 'laget er omringet og underlegent';
    return null;
  }
  // Egne lag (stridsvalget «overgi» = ja): knust OG omringet av fiender. o: { ute, omringet }.
  const egetGirSeg = o => o.ute >= REGLER.overgi.knust && !!o.omringet;
  // ---------- fiendens førere ----------
  // ild: faktor på lagets ild; tar: faktor på treffene det tar. Væremåten følger førerens navn (samme navn gir samme væremåte).
  const VÆREMÅTER = {
    pågående: { navn: 'pågående', tekst: 'går rett på – skyter mer, men tar flere treff, og angriper også når det er jevnt', ild: 1.1, tar: 1.1, overtak: .85 },
    forsiktig: { navn: 'forsiktig', tekst: 'holder seg i dekning – vanskeligere å treffe, og angriper bare med klart overtak', ild: .95, tar: .88, overtak: 1.25 },
    slu: { navn: 'slu', tekst: 'går rundt og tar deg i flanken – flankeangrepene hans er verre', ild: 1, tar: 1, flanke: 1.2 },
    seig: { navn: 'seig', tekst: 'gir seg ikke før laget er nesten borte', ild: 1, tar: 1, seig: true },
  };
  const VM = Object.keys(VÆREMÅTER);
  const hash = t => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; };
  const væremåte = navn => VÆREMÅTER[VM[hash(navn) % VM.length]];
  // ---------- røverne varierer ----------
  const SABOTASJE_FRA = { bølge: 4, dag: 4 };
  // bølge 1 er alltid et vanlig angrep; siden går det på rundgang, men om natta kommer de alltid rett på (i mørket).
  const VARIANTER = {
    rett: { navn: 'rett på', tekst: '' }, to: { navn: 'fra to kanter', tekst: 'Røverne kommer fra to kanter!' },
    natt: { navn: 'venter på mørket', tekst: 'Røverne er sett i terrenget, men de venter – de kommer trolig når det blir mørkt.' },
    sabotasje: { navn: 'sabotasje', tekst: 'Noen av røverne er ute etter å ødelegge i leiren, ikke å slåss.' },
  };
  // antall: hvor mange røverlag bølgen har – «fra to kanter» krever minst to (ellers sabotasje).
  // dag: spilldøgnet fra 0 (balansen 18. nov, Claudes forslag): med dag kommer sabotørene tidligst i bølge 4 og fra dag 5
  // (SABOTASJE_FRA) – i gjennomspillingen veltet en sabotør i bølge 3 hele leiren på dag 4. Uten dag som før.
  function røverVariant(bølge, time, antall, dag) {
    if (bølge <= 1) return 'rett'; const natta = natt(time) > .5; let r = ['to', 'sabotasje', 'natt', 'rett'][(bølge - 2) % 4];
    if (r === 'to' && antall !== undefined && antall < 2) r = 'sabotasje';
    if (r === 'sabotasje' && dag !== undefined && (bølge < SABOTASJE_FRA.bølge || dag < SABOTASJE_FRA.dag)) r = 'rett';
    return r === 'natt' && natta ? 'rett' : r;
  }
  // ---------- natt ----------
  // time: klokka 0–24. Gir mørket 0 (dag) – 1 (natt), med glidende overgang.
  function natt(time) {
    const R = REGLER.natt, t = ((time % 24) + 24) % 24, s = R.skumring;
    if (t >= R.kveld || t <= R.morgen - s) return 1;
    if (t > R.kveld - s) return (t - (R.kveld - s)) / s;
    if (t < R.morgen) return (R.morgen - t) / s;
    return 0;
  }
  // faktoren på siktvidden: nattsikt eller lys rundt laget opphever natta
  const nattSikt = (time, harNattsikt, iLys) => (harNattsikt || iLys ? 1 : 1 - (1 - REGLER.natt.sikt) * natt(time));
  const klokkeTime = tid => (6 + tid / 60) % 24;
  // ---------- røyk ----------
  // skyer: [{ x, y, til }]. Faktoren når a skyter på b.
  function røykFaktor(a, b, skyer, tid) {
    const R = REGLER.røyk; let f = 1;
    for (const q of skyer || []) { if (q.til <= tid) continue; if (Math.hypot(b.x - q.x, b.y - q.y) <= R.radius) f = Math.min(f, R.tar); else if (Math.hypot(a.x - q.x, a.y - q.y) <= R.radius) f = Math.min(f, R.ild); }
    return f;
  }
  const iLys = (s, lys, tid) => (lys || []).some(q => q.til > tid && Math.hypot(s.x - q.x, s.y - q.y) <= REGLER.lys.radius);
  // ---------- beleiring ----------
  // by: { x, y }, lag: egne lag [{ x, y }]. Beleiret = lag på to sider innen ringen.
  function beleiret(by, lag) {
    const R = REGLER.beleiring, v = (lag || []).filter(s => Math.hypot(s.x - by.x, s.y - by.y) <= R.ring).map(s => Math.atan2(s.y - by.y, s.x - by.x));
    for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (vinkel(v[i], v[j]) / RAD >= R.vinkel) return true;
    return false;
  }
  const beleiringSteg = (min, minutter, utenStrøm) => min + minutter * (utenStrøm ? REGLER.beleiring.utenStrøm : 1);
  const beleiringNå = min => (min >= REGLER.beleiring.girSeg ? 'girSeg' : min >= REGLER.beleiring.svekket ? 'svekket' : min > 0 ? 'holder' : null);
  // ---------- våpenhvile ----------
  const fredPris = (antall, brudd) => Math.round(REGLER.fred.pris * Math.pow(REGLER.fred.økning, antall || 0) * Math.pow(REGLER.fred.brudd, brudd || 0) / 1e5) * 1e5;
  // ---------- bygdevern ----------
  const vernMenn = folk => Math.max(REGLER.vern.minst, Math.min(REGLER.vern.høyst, Math.round((folk || 0) / REGLER.vern.perFolk)));
  const vernPris = folk => Math.max(REGLER.vern.krMinst, Math.min(REGLER.vern.krHøyst, Math.round((folk || 0) * REGLER.vern.kr / 1e5) * 1e5));
  // én runde mellom vernet (n mann) og laget (friske = antall kampklare). Gir { motLaget, motVernet }.
  function vernRunde(n, friske, rng) {
    const R = REGLER.vern; let a = 0, b = 0; for (let i = 0; i < n; i++) if (rng() < R.treff) a++; for (let i = 0; i < friske; i++) if (rng() < R.motTreff) b++;
    return { motLaget: a, motVernet: Math.min(n, b) };
  }
  // ---------- helikopter ----------
  // minutter for en strekning i meter
  const heliMin = d => d / 1000 / REGLER.heli.fart * 60;
  // ---------- etterretning ----------
  // E: liste med meldinger { navn, side, x, y, t, kilde, hva }. Samme lag oppdateres. Gir meldingen.
  function meld(E, o) {
    let m = E.find(q => q.navn === o.navn); if (!m) { m = { navn: o.navn }; E.push(m); }
    Object.assign(m, { side: o.side, x: Math.round(o.x), y: Math.round(o.y), t: o.t, kilde: o.kilde, hva: o.hva || m.hva || '', til: o.t + (o.varer || REGLER.etterretning.sett) });
    return m;
  }
  const rydd = (E, tid) => { for (let i = E.length - 1; i >= 0; i--) if (E[i].til <= tid) E.splice(i, 1); return E; };
  // radiomasten: fanger opp et lag innen rekkevidden med en viss sjanse. Gir stedet (unøyaktig) eller null.
  function oppfang(lag, leir, rng) {
    const R = REGLER.etterretning; if (Math.hypot(lag.x - leir.x, lag.y - leir.y) > R.rekkevidde || rng() >= R.sjanse) return null;
    const v = rng() * 2 * Math.PI, r = R.feil * rng(); return { x: lag.x + Math.cos(v) * r, y: lag.y + Math.sin(v) * r };
  }
  const alder = min => (min < 1 ? 'nå' : min < 60 ? `${Math.round(min)} min siden` : `${Math.round(min / 60)} t siden`);

  // ---------- (runde 4) dekning bak leirens egne bygg ----------
  // P: hjørnene til et bygg ([[x, y], …], Leir.hjørner). Avstand fra et punkt til mangekanten (0 når punktet er inni).
  function inni(x, y, P) { let inn = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inn = !inn; } return inn; }
  function polyAvst(x, y, P) {
    if (inni(x, y, P)) return 0; let d = Infinity;
    for (let i = 0; i < P.length; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
      const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy)); }
    return d;
  }
  // linjestykket a–b krysser en kant i mangekanten
  function krysser(ax, ay, bx, by, P) {
    const k = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
    for (let i = 0; i < P.length; i++) { const [cx, cy] = P[i], [dx, dy] = P[(i + 1) % P.length];
      if (k(ax, ay, bx, by, cx, cy) * k(ax, ay, bx, by, dx, dy) < 0 && k(cx, cy, dx, dy, ax, ay) * k(cx, cy, dx, dy, bx, by) < 0) return true; }
    return false;
  }
  // Hvilken dekning en bygningstype gir (1 = ingen)
  const byggDekning = type => (REGLER.leirbygg.ingen.includes(type) ? 1 : REGLER.leirbygg.lette.includes(type) ? REGLER.leirbygg.lett : REGLER.leirbygg.tar);
  // b (laget som blir skutt på) står stille ved et av byggene, og bygget ligger mellom b og a (skytteren).
  // bygg: [{ P, tar, navn }]. Gir { f, navn } – f = 1 og navn = null når ingen bygg dekker.
  function leirVern(b, a, bygg) {
    let f = 1, navn = null; const R = REGLER.leirbygg;
    for (const q of bygg || []) { if (!(q.tar < f)) continue; if (polyAvst(b.x, b.y, q.P) > R.nær) continue; if (!krysser(a.x, a.y, b.x, b.y, q.P)) continue; f = q.tar; navn = q.navn || null; }
    return { f, navn };
  }
  // ---------- (runde 4) fanger: bytte, arbeid og rekruttering ----------
  const byttePris = n => Math.max(0, Math.round(n || 0)) * REGLER.fange.pris;
  // fangerIArbeid halve arbeidere på en oppgave der «arbeidere» av dine er: faktoren på arbeidstempoet
  const arbeidF = (arbeidere, fangerIArbeid) => (arbeidere > 0 && fangerIArbeid > 0 ? Math.min(REGLER.fange.maksF, (arbeidere + REGLER.fange.arbeid * fangerIArbeid) / arbeidere) : 1);
  // sjansen per døgn for at én fange i arbeid rømmer, med «vakter» som vokter «fanger» i arbeid
  const rømSjanse = (fanger, vakter) => { const F = REGLER.fange; if (!(fanger > 0)) return 0; return F.rømBase + F.rømLav * Math.max(0, 1 - (vakter || 0) * F.perVakt / fanger); };
  // hvor mange av n fanger i arbeid som rømmer i løpet av «minutter»
  function rømmer(n, vakter, minutter, rng) { const s = rømSjanse(n, vakter), p = 1 - Math.pow(1 - s, minutter / 1440); let k = 0; for (let i = 0; i < n; i++) if (rng() < p) k++; return k; }
  // kan fangene spørres om å bli med? f: { god, godMin, nei }
  const kanSpørres = (f, tid) => !!f && !!f.god && (f.godMin || 0) >= REGLER.fange.døgn * 1440 && !((f.nei || 0) > tid);
  const jaSjanse = moral => Math.max(0, Math.min(1, REGLER.fange.ja + REGLER.fange.jaMoral * Math.max(0, Math.min(100, moral || 0)) / 100));
  // n fanger spørres: hvor mange som vil, og hvem av dem som er forrædere. Gir { ja, forrædere: [indeks blant dem som sa ja] }
  // hvor mange motstanderen vil bytte: én mot én, så mange som begge har (0 = ikke noe forslag)
  const forslagBytte = (dineFanger, deresFanger) => Math.max(0, Math.min(Math.floor(dineFanger || 0), Math.floor(deresFanger || 0)));
  function spør(n, moral, rng) { const s = jaSjanse(moral), ut = { ja: 0, forrædere: [] }; for (let i = 0; i < n; i++) if (rng() < s) { if (rng() < REGLER.fange.forræder) ut.forrædere.push(ut.ja); ut.ja++; } return ut; }

  // (runde 8, «lappene til fiendelag ligger oppå hverandre») meldte fiender som står nær hverandre på skjermen, får én lapp. merker: [{ x, y, side,
  // navn, t }] (skjermpunkter). Gir grupper [{ x, y (det nederste merket), side, n, navn (ett lag), t (nyeste) }]; r = KLYNGE px (Claudes forslag 46).
  function klynger(merker, r = 46) { const brukt = new Set(), ut = [];
    for (const a of merker) { if (brukt.has(a)) continue; const gr = merker.filter(b => !brukt.has(b) && b.side === a.side && Math.hypot(b.x - a.x, b.y - a.y) <= r); gr.forEach(b => brukt.add(b));
      ut.push({ x: gr.reduce((s, b) => s + b.x, 0) / gr.length, y: Math.max(...gr.map(b => b.y)), side: a.side, n: gr.length, navn: a.navn, t: Math.max(...gr.map(b => b.t)) }); }
    return ut; }
  // teksten til en gruppe: «Ravnsunds 3. lag · nå» eller «Ravnsund: 2 lag · 5 min siden»
  const klyngeTekst = (k, tid, fraksjon) => (k.n === 1 ? `${k.navn} · ${alder(tid - k.t)}` : `${fraksjon || 'Fienden'}: ${k.n} lag · ${alder(tid - k.t)}`);
  // ---------- RUTER UTENOM FIENDTLIGE TETTSTEDER (R1-løkka 26. nov) ----------
  // Kritikken: «marsjen til Kvam gikk rett gjennom Otta, og laget havnet i ildkamp med bygdevernet der – ingenting advarte». Marsjruta
  // (Terreng.ruteTil) prøves på nytt med tettstedene som er fiendtlige (bygdevern som ikke har gitt opp eller gjort avtale, eller en
  // motstanders tettsted) sperret, når den første ruta går gjennom dem. Claudes forslag: omvegen brukes når den tar høyst «omveg» ganger
  // så lang tid; ellers går laget den første ruta, og spilleren får en advarsel. «steg» = avstand i meter mellom punktene som prøves.
  REGLER.rute = { omveg: 2.5, steg: 40 };
  // sti: [[X, Y], …]; byer: [{ by (med bb og deler), … }] – de fiendtlige; inni(by, x, y) = Garnison.inni. Gir de byene ruta går
  // gjennom, i rekkefølge (hver én gang).
  function gjennomByer(sti, byer, inni, R = REGLER.rute) {
    const ut = [], sett = new Set(); if (!sti || sti.length < 2 || !byer || !byer.length) return ut;
    for (let i = 1; i < sti.length; i++) { const [ax, ay] = sti[i - 1], [bx, by_] = sti[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by_ - ay) / R.steg));
      for (let q = 0; q <= n; q++) { const x = ax + (bx - ax) * q / n, y = ay + (by_ - ay) * q / n;
        for (const b of byer) { if (sett.has(b)) continue; const bb = b.by.bb; if (x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3]) continue; if (inni(b.by, x, y)) { sett.add(b); ut.push(b); } } } }
    return ut;
  }
  // En kopi av vinduet v (Terreng) der rutene inne i byene er sperret (klasse 255 «ingen data», ingen veg). Bare K og V kopieres.
  function sperrByer(v, byer, inni) {
    const K = new Uint8Array(v.K), V = new Uint8Array(v.V); let n = 0;
    for (const b of byer) { const bb = b.by.bb, i0 = Math.max(0, Math.floor((bb[0] - v.x0) / v.r)), i1 = Math.min(v.w - 1, Math.floor((bb[2] - v.x0) / v.r)),
      j0 = Math.max(0, Math.floor((v.y0 - bb[3]) / v.r)), j1 = Math.min(v.h - 1, Math.floor((v.y0 - bb[1]) / v.r));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = v.x0 + (i + .5) * v.r, y = v.y0 - (j + .5) * v.r; if (inni(b.by, x, y)) { const k = j * v.w + i; K[k] = 255; V[k] = 0; n++; } } }
    return { v: Object.assign({}, v, { K, V }), sperret: n };
  }
  // er omvegen god nok? (timer for ruta gjennom og utenom)
  const omvegOk = (gjennom, utenom, R = REGLER.rute) => Number.isFinite(utenom) && utenom <= gjennom * R.omveg;
  const api = { gjennomByer, sperrByer, omvegOk, klynger, klyngeTekst, REGLER, vinkel, flanke, snu, husVern, husPunkter, egetGirSeg, sårede, sårFart, stell, omringet, girSeg, VÆREMÅTER, væremåte, VARIANTER, røverVariant, SABOTASJE_FRA, natt, nattSikt, klokkeTime,
    røykFaktor, iLys, beleiret, beleiringSteg, beleiringNå, fredPris, vernMenn, vernPris, vernRunde, heliMin, meld, rydd, oppfang, alder,
    inni, polyAvst, krysser, byggDekning, leirVern, byttePris, arbeidF, rømSjanse, rømmer, kanSpørres, jaSjanse, spør, forslagBytte };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else rot.Krig = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
