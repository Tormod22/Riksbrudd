/* Riksbrudd – REGLENE for det som gir spillet press og mål (16. nov, brukeren: «lag alle 7»): angrep på leiren (Trussel), marked
 * med priser som flytter seg (Marked), oppdrag (Oppdrag), kamp når du går selv (Kamp), hendelser i gjengen (Hendelser) og deling av
 * leiren med venner (Deling). Uten DOM; testes i pipeline/fliser/test_spillet.js. Visningene ligger i egne filer (…-visning.js).
 * Alle tall er Claudes forslag. Tid i spillminutter (1440 per døgn).
 */
(function (rot) {
  'use strict';
  const klem = (v, a, b) => Math.max(a, Math.min(b, v));
  const RETN = ['øst', 'nordøst', 'nord', 'nordvest', 'vest', 'sørvest', 'sør', 'sørøst'];
  const retning = (dx, dy) => RETN[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8];

  // ---------- TRUSSEL: røvere angriper leiren i bølger som vokser ----------
  const Trussel = {
    // BALANSEN (gjennomspillingen 18. nov: 4 røverlag på dag 7 mot ti personer, og 3–7 mill. kr i bytte per bølge – angrep var
    // hovedinntekten). Alle tallene er Claudes forslag:
    //  - bølgene vokser saktere (1, 1, 1, 2, 2, 2, 3 … høyst 6) og aldri over det spilleren kan møte (lagFor)
    //  - første bølge tidligst etter 24 spilltimer / 30 minutter spilling, siden 16–26 timer / 16–28 minutter mellom
    //  - byttet dekker skadene, ikke mer: 100 000 kr + 50 000 per bølge, høyst 400 000 kr. (ut2-balanse 28. nov, økonomitesten: med
    //    300 000 + 150 000 per bølge, høyst 1,5 mill., ga 40 bølger på 30 døgn 55 mill. til en som bare satt hjemme – mer enn byene. Nå
    //    dekker belønningen omtrent det forsvaret koster: en falt mann er 500 000 kr å erstatte, sårede trenger stell, bygg repareres.)
    //  - og aldri over det dagen tilsier: ett lag de tre første døgnene, så ett til hvert tredje døgn (dagerPerLag)
    BALANSE: { perLag: 3, først: { spill: 24 * 60, ekte: 30 }, mennPerLag: 8, dagerPerLag: 3, ekstra: 2, bytte: { fast: 1e5, perBølge: 5e4, tak: 4e5 } },
    // antall lag i bølge nr (1, 1, 1, 2, 2, 2, 3 … høyst 6)
    lag: nr => klem(1 + Math.floor((nr - 1) / Trussel.BALANSE.perLag), 1, 6),
    // … men ikke flere enn spilleren kan møte: ett røverlag per åtte soldater (minst ett), og ett til når han har stridsvogn eller
    // rakettartilleri. o: { soldater, tunge (antall tunge kjøretøy), dag (spilldøgn fra 0; uten dag gjelder ikke dagtaket),
    // faktor (vanskelighetsgraden: lett 0,6 – hard 1,5) }
    lagFor: (nr, o = {}) => { const B = Trussel.BALANSE, tak = Math.max(1, Math.ceil((o.soldater || 0) / B.mennPerLag)) + (o.tunge > 0 ? 1 : 0),
        dagTak = o.dag >= 0 ? 1 + Math.floor(o.dag / B.dagerPerLag) : 6;
      return Math.max(1, Math.round(Math.min(Trussel.lag(nr), tak, dagTak) * (o.faktor || 1))); },
    // mann per røverlag (runde 2 av balansen, Claudes forslag): 4 + 2 per bølge, 6–12 – kjøring 3 hadde ett lag på 12 mot to egne
    // lag på fire, og leiren falt i første bølge. Aldri mer enn soldatene dine + 2 (minst 5).
    // (runde 5, kjøring A: bølge 4 hadde to lag på 12 – 24 røvere mot 12 soldater –, og alle tre lagene ble slått ut. Taket gjelder nå
    // hele bølgen: n lag deler på (soldatene × faktor) + BALANSE.ekstra, faktor = vanskelighetsgraden (lett 0,6 – hard 1,5). Med ett lag og
    // faktor 1 som før.)
    menn: (nr, soldater, n = 1, faktor = 1) => klem(Math.min(4 + 2 * nr, Math.ceil(((soldater === undefined ? 99 : soldater) * (faktor || 1) + Trussel.BALANSE.ekstra) / Math.max(1, n || 1))), 5, 12),
    // ventetiden til neste bølge: spillminutter og ekte minutter med spilling (det som kommer først, gjelder)
    vent: nr => ({ spill: klem(27 - nr, 16, 26) * 60, ekte: klem(30 - nr * 2, 16, 28) }),
    // hvor de kommer fra: 3–4 km unna i en tilfeldig retning (19. nov, kritikken: «varselet kom da de var 50 m unna, framme om ca. 1 min».
    // Før 1,4–2,2 km = 20–30 spillminutter; nå ca. 40–60, så det er tid til å reagere. Claudes forslag.)
    start: (leir, r1, r2) => { const v = r1 * 6.2832, d = Trussel.VARSEL.start[0] + r2 * (Trussel.VARSEL.start[1] - Trussel.VARSEL.start[0]); return { x: leir.x + Math.cos(v) * d, y: leir.y + Math.sin(v) * d, retning: retning(Math.cos(v), Math.sin(v)), meter: d }; },
    belønning: nr => Math.min(Trussel.BALANSE.bytte.tak, Trussel.BALANSE.bytte.fast + Trussel.BALANSE.bytte.perBølge * nr),
    // NÅR ER BØLGEN OVER? (18. nov: røvere som var slått, trakk seg 3,9 km unna og ble stående – bølgen var «aktiv» for alltid, og det
    // kom aldri nye.) Et lag kan kjempe når det lever og ikke er slått ut. Bølgen er over når ingen kan kjempe ('slått'), eller når de
    // som kan, har holdt seg mer enn «borte» meter fra leiren i «borteMin» spillminutter ('unna'). Lag som venter på mørket (venter),
    // teller ikke som unna. lag: [{ lever, slåttUt, avstand, venter }], minutter: hvor lenge alle har vært unna. Tallene er Claudes forslag.
    borte: 2500, borteMin: 30,
    // VARSELET (19. nov, Claudes forslag): start = meter fra leiren røverne starter (3–4 km); kommerMaks = spillminutter et lag som ennå ikke
    // har vært innen «borte» m, teller som «på vei» (ikke «unna»); snart = minutter før ankomst farten senkes og det varsles igjen;
    // tårn = meter et bemannet vakttårn ser røverne på (vaktene uten tårn ser 400 m, med tårn 800 m – nå ser tårnet røverne alt på 1,5 km)
    // fart = m/s røverne i snitt kommer seg fram i terrenget (målt i gjennomspillingen 19. nov: 3,7 km tok over 80 min); brukes bare
    // før ruta deres er kjent – siden gir ruta (timerIgjen) anslaget
    VARSEL: { start: [3000, 4000], kommerMaks: 240, snart: 10, tårn: 1500, fart: .75 },
    // anslaget: minutter til et lag som startet «meter» unna for «gått» spillminutter siden, er framme
    anslag: (meter, gått, fart = Trussel.VARSEL.fart) => Math.max(0, (meter - Math.max(0, gått) * fart * 60) / fart / 60),
    // (runde 4) Lag som har herjet og trekker seg ut med byttet (trekker), kjemper ikke lenger: er ingen andre igjen, er bølgen over
    // som 'herjet' – ikke slått tilbake, og ingen belønning.
    ferdig: (lag, minutter) => { const k = (lag || []).filter(q => q.lever && !q.slåttUt && !q.trekker); if (!k.length) return (lag || []).some(q => q.trekker) ? 'herjet' : 'slått';
      if (k.every(q => q.avstand > Trussel.borte && !q.venter)) return (minutter || 0) >= Trussel.borteMin ? 'unna' : 'trekker'; return null; },
    // RØVERE SOM HAR HERJET (runde 4, 18. nov – kjøring 4: røverne i bølge 4 sto et døgn inne i leiren og ødela bygg etter bygg, og
    // ingen fikk has på dem). Et røverlag som har vært inne i leiren (innen «radius» m fra midten) i til sammen «min» spillminutter,
    // tar med seg et bytte fra kassa og lageret og trekker seg ut: marsjerer «borte» m bort og fjernes (senest etter «maksMin»
    // spillminutter). Byttet per lag: «penger.andel» av kassa (høyst «penger.tak»), og en andel av materialene, dieselen og maten.
    // «brudd»: et røverlag gir opp og flykter når så stor del av mennene er falt eller såret (Terreng regner et lag som slått ut
    // først ved 6 ute – et røverlag på 6 måtte slås helt ut). Alle tallene er Claudes forslag (justert etter kjøring 5: 45 min og
    // 800 000 kr var for strengt – bølge 1 endte med herjing mens to lag skjøt på røverne inne i leiren).
    // (dieselen kostet 8000 kr literen: 25 % av en full tank var over 1 mill. kr – nå 10 %; fra runde 6 koster den 3 000 kr)
    // (kjøring 6b: to lag mot seks røvere fikk bare én ute på en time – nå gir røverne opp ved en tredel ute, og herjer i halvannen time)
    HERJ: { radius: 150, min: 90, borte: 1800, maksMin: 90, moral: 4, brudd: 1 / 3, penger: { andel: .05, tak: 5e5 }, lager: .2, diesel: .1, mat: .15 },
    // har røverlaget gitt opp? menn: [{ hp }] – en tredel (brudd) eller flere er falt eller såret
    brutt: menn => { const n = (menn || []).length; return n > 0 && menn.filter(m => m.hp < 1).length >= Math.ceil(n * Trussel.HERJ.brudd); },
    // har laget herjet lenge nok? q: { inne (spillminutter innenfor radius) }
    herjet: q => (q.inne || 0) >= (q.tyv ? Trussel.PLAN.tyver.min : Trussel.HERJ.min),
    // (kritikerløkka r3, Jonas: «sist sett i leiren kl. 11:29 · kan være framme når som helst» i over to timer – ett røverlag sto 600 m
    // nordøst for leiren og gjorde ingenting, og bølgen ble aldri avsluttet) RØVERE SOM GÅR LEI: et lag som er kommet innen «nær» meter
    // av leiren (eller har vært i kamp), men så har stått utenfor leiren uten å skyte eller bli skutt på i «min» spillminutter til sammen,
    // gir opp og går sin vei (flykter – bølgen regnes da som slått tilbake). Lag som venter på mørket, teller ikke. Claudes forslag.
    // (ut8-kr-telefon, Jonas: bølge 2 sto fra 12:56 til 14:24 på «sist sett 420 m V … ikke sett siden», så kom den fra øst) – i tillegg:
    // et lag som ikke er kommet minst «fram» meter nærmere leiren på «stå» spillminutter (og ikke er i leiren, i kamp eller venter på
    // mørket), har gått seg fast eller gitt opp – det går også sin vei, uansett hvor langt unna det står. Claudes forslag.
    LEI: { nær: 1000, min: 60, stå: 45, fram: 100 },
    // q: { stille (spillminutter utenfor leiren uten kamp siden laget sist var i leiren eller i kamp), stå (minutter uten å komme nærmere) }
    lei: q => (q.stille || 0) >= Trussel.LEI.min || (q.stå || 0) >= Trussel.LEI.stå,
    // framSteg(q, d, dt): q = { nærmest (nærmeste avstand til leiren så langt), stå, inne, kamp, venter, går }, d = avstanden nå -> { nærmest, stå }
    // (et lag som går – en omvei rundt en fjord – teller halvt så fort som et som står)
    framSteg: (q, d, dt) => { const n = Number.isFinite(q.nærmest) ? q.nærmest : Infinity, stå = q.stå || 0;
      if (d <= n - Trussel.LEI.fram || !Number.isFinite(n)) return { nærmest: Math.min(n, d), stå: 0 };
      if (q.inne || q.kamp) return { nærmest: Math.min(n, d), stå: 0 };
      return { nærmest: n, stå: q.venter ? stå : stå + Math.max(0, dt || 0) * (q.går ? .5 : 1) }; },
    // ett steg for ett lag: e = { nærVært (har vært innen LEI.nær), inne (i leiren nå), kamp (skyter eller blir skutt på nå), venter
    // (venter på mørket), stille } – gir det nye tallet for stille
    stilleSteg: (e, dt) => (!e.nærVært || e.venter ? (e.stille || 0) : e.inne || e.kamp ? 0 : (e.stille || 0) + Math.max(0, dt || 0)),
    // hva ett lag tar med seg. h: { penger, lager: { tre, betong, stål }, diesel, mat } – det som finnes. Gir det samme med mengdene som
    // tas (penger i hele 1000 kr, materialer i tideler, diesel og mat i hele).
    bytte(h) { const H = Trussel.HERJ, l = h.lager || {}, ut = { penger: Math.floor(Math.min((h.penger || 0) * H.penger.andel, H.penger.tak) / 1000) * 1000, lager: {}, diesel: Math.floor((h.diesel || 0) * H.diesel), mat: Math.floor((h.mat || 0) * H.mat) };
      for (const k of Object.keys(l)) { const m = Math.floor((l[k] || 0) * H.lager * 10) / 10; if (m > 0) ut.lager[k] = m; }
      return ut; },
    // byttet som tekst: «640 000 kr, 3 m³ tre, 50 l diesel og 4 rasjoner»
    bytteTekst(b) { const d = [], tall = v => Math.round(v).toLocaleString('nb-NO'), ENH = { tre: 'm³ tre', betong: 'm³ betong', stål: 't stål', tømmer: 'm³ tømmer', flis: 'm³ flis', ved: 'm³ ved' };
      if (b.penger > 0) d.push(tall(b.penger) + ' kr'); for (const [k, v] of Object.entries(b.lager || {})) if (v > 0) d.push(String(v).replace('.', ',') + ' ' + (ENH[k] || k));
      if (b.diesel > 0) d.push(tall(b.diesel) + ' l diesel'); if (b.mat > 0) d.push(b.mat + (b.mat === 1 ? ' rasjon' : ' rasjoner'));
      return d.length ? (d.length > 1 ? d.slice(0, -1).join(', ') + ' og ' + d[d.length - 1] : d[0]) : 'ingenting'; },
    // ---------- (kritikerløkka r2, 26. nov, Ingrid: «andre gang gikk det nøyaktig likt») PLANEN for bølgen ----------
    // Hver bølge (fra bølge 2) får en plan, aldri den samme to ganger på rad. Små og trygge regler, alle tallene er Claudes forslag:
    //  rett:    som før – rett mot leiren.
    //  omvei:   røverne går først til et punkt omvei.meter fra leiren, omvei.vinkel (± tilfeldig del) til siden for der de startet,
    //           og kommer inn fra den kanten – forsvaret snur når ruta viser det (Forsvar.innfart).
    //  speider: et lite lag på speider.menn mann går foran fra en annen kant (speider.vinkel), starter nærmere (speider.start m) og
    //           prøver forsvaret – det flykter ved første tap (Trussel.brutt med så få menn).
    //  tyver:   bare om natta (tyver.natt: timene): røverne går rett mot lageret, er raskere ute igjen (tyver.min spillminutter inne i
    //           leiren) og tar bare varer, ikke penger.
    PLAN: { omvei: { meter: 1200, vinkel: 1.4, spenn: .5 }, speider: { menn: 3, vinkel: 1.6, spenn: .6, start: [2000, 2600] }, tyver: { min: 35, natt: [22, 5] } },
    PLANER: ['rett', 'omvei', 'speider', 'tyver'],
    PLAN_TEKST: { omvei: 'Vaktene tror de tar en omvei.', speider: 'Et lite lag går foran – trolig for å prøve forsvaret.', tyver: 'De er ute etter lageret i mørket.' },
    // velgPlan(nr, r, time, sist): r = tilfeldig tall 0–1, time = klokka (0–24) når de drar ut, sist = planen forrige bølge
    velgPlan(nr, r, time, sist) { if (nr <= 1) return 'rett'; const N = Trussel.PLAN.tyver.natt, natt = time >= N[0] || time < N[1];
      const mulige = Trussel.PLANER.filter(p => p !== sist && (p !== 'tyver' || natt)); return mulige[Math.min(mulige.length - 1, Math.floor(Math.max(0, r) * mulige.length))]; },
    // omveien: punktet de går via. leir, start: { x, y }; side: −1 eller 1; r: 0–1
    omveiPunkt(leir, start, side, r) { const O = Trussel.PLAN.omvei, v = Math.atan2(start.y - leir.y, start.x - leir.x) + side * (O.vinkel + (r - .5) * O.spenn);
      return { x: leir.x + Math.cos(v) * O.meter, y: leir.y + Math.sin(v) * O.meter }; },
    // speiderne: startstedet (en annen kant enn hovedlaget). side: −1 eller 1; r1, r2: 0–1
    speiderStart(leir, start, side, r1, r2) { const P = Trussel.PLAN.speider, v = Math.atan2(start.y - leir.y, start.x - leir.x) + side * (P.vinkel + (r1 - .5) * P.spenn), d = P.start[0] + r2 * (P.start[1] - P.start[0]);
      return { x: leir.x + Math.cos(v) * d, y: leir.y + Math.sin(v) * d, retning: retning(Math.cos(v), Math.sin(v)), meter: d }; },
    varsel: (nr, n, s) => `Varsel: ${n === 1 ? 'et røverlag' : n + ' røverlag'} er på vei mot leiren fra ${s.retning} (${(s.meter / 1000).toFixed(1).replace('.', ',')} km unna). Bølge ${nr}.`,
  };

  // ---------- MARKED: prisene flytter seg hver dag, og alt blir sakte dyrere ----------
  // (Ø1, 28. nov) tømmer, flis og ved er varer i markedet som de andre (spill/produksjon.js). Et lagret marked uten dem får faktor 1.
  const VARER = ['tre', 'betong', 'stål', 'diesel', 'mat', 'tømmer', 'flis', 'ved'];
  // (ut6-kjeder, fase Ø9) de nye kjedevarene (spill/produksjon.js): stein, pukk, sement, skrap, deler, fisk, frossen fisk, korn, mel og olje.
  // De står i en EGEN liste, så markedets terning (rng i steg) trekkes nøyaktig som før for de gamle varene – prisen deres flytter seg
  // med et fast tall av dagen og varen (ingen trekk). Hyller, kjøpere og grunnpriser er Claudes forslag.
  const KVARER = ['stein', 'pukk', 'sement', 'skrap', 'deler', 'fisk', 'frossenfisk', 'korn', 'mel', 'olje'];
  const ALLE = VARER.concat(KVARER);
  const fast = (dag, v) => { let h = 2166136261 ^ dag; for (const c of v) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };
  const en = () => Object.fromEntries(ALLE.map(v => [v, 1]));
  const Marked = {
    VARER, KVARER, ALLE, SALG: .8,
    ny: () => ({ f: en(), før: en(), infl: 1, dag: 0 }),
    // ett døgn: hver vare flytter seg opptil ±12 % og trekkes litt tilbake mot det vanlige; inflasjonen er INFL per døgn (høyst × 3).
    // (R18, balansen – Claudes forslag) 0,4 % → 1 % per døgn: plan-kollaps.md sier at kronen taper 1–2 % hver dag etter Kronekrakket,
    // og 0,4 % merktes ikke (4 % på ti døgn). Nå 10 % på ti døgn og ca. 35 % på en måned – det lønner seg å bruke pengene.
    INFL: 1.01,
    steg(M, rng) { for (const v of VARER) if (!(M.f[v] > 0)) M.f[v] = 1; M.før = { ...M.f }; M.solgt = {}; for (const v of VARER) M.f[v] = klem(M.f[v] * (1 + (rng() - .5) * .24) + (1 - M.f[v]) * .1, .55, 1.8); M.infl = Math.min(3, M.infl * Marked.INFL);
      for (const v of KVARER) { if (!(M.f[v] > 0)) M.f[v] = 1; M.før[v] = M.f[v]; M.f[v] = klem(M.f[v] * (1 + (fast(M.dag, v) - .5) * .24) + (1 - M.f[v]) * .1, .55, 1.8); }
      M.dag++; Marked.fyll(M, 1); return M; },
    // (ut6-kjeder) Marked.sesong(vare) -> faktor (årstidene: ved dyrere i kulda, spill/kjeder.js); uten den er prisen som før
    pris: (M, vare, grunnpris) => Math.max(100, Math.round(grunnpris * (M.f[vare] > 0 ? M.f[vare] : 1) * M.infl * (Marked.sesong ? Marked.sesong(vare) || 1 : 1) / 100) * 100),
    sesong: null,
    // endringen siden i går i prosent (med inflasjonen)
    endring: (M, vare) => (M.f[vare] > 0 && M.før[vare] > 0 ? Math.round((M.f[vare] * Marked.INFL / M.før[vare] - 1) * 100) : 0),
    // HYLLENE (natt til 18. nov, Claudes forslag): markedet har ikke alt hver dag. maks = fulle hyller, fyll = det som kommer per døgn.
    // Kjøper du hyllene tomme, må du vente – eller hogge, rive og holde tettsteder.
    // (Ø1) tømmer, flis og ved: Claudes forslag
    LAGER: { tre: { maks: 60, fyll: 15 }, betong: { maks: 60, fyll: 12 }, stål: { maks: 20, fyll: 5 }, diesel: { maks: 2500, fyll: 600 }, mat: { maks: 300, fyll: 80 },
      tømmer: { maks: 80, fyll: 30 }, flis: { maks: 40, fyll: 15 }, ved: { maks: 40, fyll: 12 },
      // (ut6-kjeder) Claudes forslag
      stein: { maks: 60, fyll: 20 }, pukk: { maks: 40, fyll: 10 }, sement: { maks: 30, fyll: 10 }, skrap: { maks: 30, fyll: 8 }, deler: { maks: 10, fyll: 2 },
      fisk: { maks: 20, fyll: 6 }, frossenfisk: { maks: 10, fyll: 2 }, korn: { maks: 40, fyll: 12 }, mel: { maks: 20, fyll: 5 }, olje: { maks: 20, fyll: 5 } },
    ENHET: { tre: 'm³', betong: 'm³', stål: 't', diesel: 'l', mat: 'rasjoner', tømmer: 'm³', flis: 'm³', ved: 'm³',
      stein: 'm³', pukk: 'm³', sement: 't', skrap: 't', deler: 't', fisk: 't', frossenfisk: 't', korn: 't', mel: 't', olje: 't' },
    // kjøpsprisen på tre, betong og stål er 1,5 × markedsprisen (frakt og mellommenn), så hogst og riving lønner seg klart
    PÅSLAG: 1.5,
    kjøpspris: (M, vare, grunnpris, dyrt) => Math.round(Marked.pris(M, vare, grunnpris) * (dyrt && Marked.erMateriale(vare) ? Marked.PÅSLAG : 1) / 100) * 100,
    erMateriale: vare => vare === 'tre' || vare === 'betong' || vare === 'stål' || vare === 'tømmer' || vare === 'flis' || vare === 'ved' || KVARER.includes(vare),
    // hyllene i et marked (gamle lagrede markeder får fulle hyller)
    hyller(M) { if (!M.lager) M.lager = {}; for (const v of ALLE) if (!(M.lager[v] >= 0)) M.lager[v] = Marked.LAGER[v].maks; return M.lager; },
    // nye varer: døgn = hvor mange døgn som er gått
    fyll(M, døgn = 1) { const H = Marked.hyller(M); for (const v of ALLE) H[v] = Math.min(Marked.LAGER[v].maks, H[v] + Marked.LAGER[v].fyll * døgn); return M; },
    // hvor mye av ønsket mengde du får kjøpt (mat og diesel i hele, resten i tideler)
    kan(M, vare, mengde) { const h = Marked.hyller(M)[vare] || 0, m = Math.min(mengde, h); return Marked.erMateriale(vare) ? Math.floor(m * 10 + 1e-6) / 10 : Math.floor(m + 1e-6); },
    ta(M, vare, mengde) { const H = Marked.hyller(M); H[vare] = Math.max(0, (H[vare] || 0) - mengde); return H[vare]; },
    // KJØPERNE (runde 6, gjennomspillingen 19. nov: én på hogst og salg av alt treet ga ca. 0,8 mill. kr det første døgnet, uten noen
    // grense): markedet kjøper høyst så mye av hvert materiale per døgn (tømmes når markedet går et døgn videre). Claudes forslag.
    // (Ø1) tømmer 40, flis 30, ved 20 m³ per døgn – Claudes forslag
    KJØPER: { tre: 25, betong: 15, stål: 6, tømmer: 40, flis: 30, ved: 20,
      // (ut6-kjeder) Claudes forslag – markedet tar imot så mye av de nye varene per døgn
      stein: 30, pukk: 30, sement: 10, skrap: 15, deler: 3, fisk: 10, frossenfisk: 8, korn: 20, mel: 10, olje: 10 },
    // hvor mye av `mengde` markedet tar imot i dag (tideler)
    kanSelge(M, vare, mengde) { const s = (M.solgt && M.solgt[vare]) || 0, tak = Marked.KJØPER[vare]; const igjen = tak === undefined ? mengde : Math.max(0, tak - s); return Math.floor(Math.min(mengde, igjen) * 10 + 1e-6) / 10; },
    selg(M, vare, mengde) { if (!M.solgt) M.solgt = {}; M.solgt[vare] = Math.round(((M.solgt[vare] || 0) + mengde) * 10) / 10; return M.solgt[vare]; },
    fulltSalg: (navn, vare) => `Markedet kjøper ikke mer ${navn} i dag (høyst ${Marked.KJØPER[vare]} ${Marked.ENHET[vare]} per døgn). Bruk det selv, eller selg i morgen.`,
    tomt: (vare) => `Markedet er tomt for ${vare === 'mat' ? 'mat' : vare} i dag. Det kommer mer i morgen – eller skaff det selv (hogst, riving, tettsteder).`,
    tekst(M) { const d = VARER.map(v => [v, Marked.endring(M, v)]).filter(q => Math.abs(q[1]) >= 5).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3);
      return d.length ? 'Markedet: ' + d.map(([v, e]) => `${v} ${e > 0 ? 'opp' : 'ned'} ${Math.abs(e)} %`).join(', ') + '.' : 'Markedet: små endringer i dag.'; },
  };

  // ---------- OPPDRAG ----------
  const OPPDRAG = {
    hent: { navn: 'Hent forsyninger', tekst: 'Et forlatt lager. Kom deg dit – selv eller med et lag – og ta med det som ligger der.', avst: [700, 2600] },
    redd: { navn: 'Redd overlevende', tekst: 'Noen har sendt nødsignal. Hent dem. Så mange blir med som det er ledige seter: til fots én, i bilen setene som ikke laget trenger (speiderbil 4, lastebil 12), med helikopter seks.', avst: [900, 3200] },
    post: { navn: 'Ta en røverpost', tekst: 'Røvere har slått seg ned. Slå dem ut, så er området tryggere – og kassa deres er din.', avst: [1500, 3600] },
  };
  const Oppdrag = {
    TYPER: OPPDRAG,
    // TAKTEN (runde 6, gjennomspillingen 19. nov: et nytt oppdrag kom straks et var gjort, så én tropp gjorde åtte oppdrag og tjente
    // ca. 5 mill. kr første døgn). Nå: to oppdrag ved start, høyst tre, og et nytt først 6–10 spilltimer (eller 8–14 minutter spilling,
    // det som kommer først) etter forrige nye. Claudes forslag.
    TAKT: { start: 2, maks: 3, ventSpill: [360, 600], ventEkte: [480, 840] },
    // vent(rng) gir { spill (spillminutter), ekte (sekunder) } til neste nye oppdrag
    vent: rng => { const T = Oppdrag.TAKT; return { spill: T.ventSpill[0] + rng() * (T.ventSpill[1] - T.ventSpill[0]), ekte: T.ventEkte[0] + rng() * (T.ventEkte[1] - T.ventEkte[0]) }; },
    // et nytt oppdrag: type etter rekkefølgen, sted i en ring rundt leiren, belønning etter avstand
    // (runde 6, kritikken: «ingen inntekt i sikte») det første oppdraget i et nytt spill er alltid «Hent forsyninger» i den nære
    // halvdelen av avstanden (700–1650 m), så en ny spiller har en trygg inntekt å gå etter de første døgnene. Claudes forslag.
    lag(leir, nr, rng, tid) { const type = nr <= 1 ? 'hent' : ['hent', 'redd', 'post'][Math.floor(rng() * 3)], T = OPPDRAG[type], v = rng() * 6.2832, d = T.avst[0] + rng() * (T.avst[1] - T.avst[0]) * (nr <= 1 ? .5 : 1);
      const o = { id: nr, type, x: Math.round(leir.x + Math.cos(v) * d), y: Math.round(leir.y + Math.sin(v) * d), meter: Math.round(d), retning: retning(Math.cos(v), Math.sin(v)), frist: tid + 3 * 1440, tatt: false };
      // BELØNNINGEN (R18, balansen – Claudes forslag): et ufarlig «hent» betalte 0,6–1,2 mill. kr og en røverpost opptil 6,6 mill. – mer enn
      // kontraktene (0,5–1,2 mill.), som skal være den røde tråden (plan-r18.md, spor A). Nå hent 0,3–0,6 mill. og røverpost 1,2–1,7 mill. per lag.
      if (type === 'hent') o.gir = { penger: Math.round((2e5 + d * 150) / 1e5) * 1e5, mat: 4 + Math.floor(rng() * 8), tre: Math.floor(rng() * 6), stål: Math.round(rng() * 20) / 10 };
      if (type === 'redd') o.gir = { folk: 1 + Math.floor(rng() * 3), penger: 3e5 };
      if (type === 'post') { o.fiender = 1 + (rng() < .35 ? 1 : 0); o.gir = { penger: Math.round((8e5 + d * 250) * o.fiender / 1e5) * 1e5 }; }
      return o; },
    // framme: et av punktene (lag, deg selv) er innen 60 m
    framme: (o, punkter) => punkter.some(p => Math.hypot(p.x - o.x, p.y - o.y) <= 60),
    // hvor mange du får med fra et redningsoppdrag: 1 til fots eller med et lag, ellers så mange kjøretøyet har plass til
    medFolk: (o, plasser) => Math.min(o.gir.folk, Math.max(1, plasser || 1)),
    belønning(g) { const d = []; if (g.folk) d.push(g.folk === 1 ? 'én person' : g.folk + ' personer'); if (g.penger) d.push((g.penger / 1e6).toFixed(1).replace('.', ',').replace(',0', '') + ' mill. kr'); if (g.mat) d.push(g.mat + ' rasjoner'); if (g.tre) d.push(g.tre + ' m³ tre'); if (g.stål) d.push(String(g.stål).replace('.', ',') + ' t stål'); return d.join(', '); },
    utløpt: (o, tid) => tid > o.frist,
  };

  // ---------- KAMP når du går selv ----------
  const Kamp = {
    VÅPEN: { magasin: 30, reserve: 120, takt: .14, lade: 2.2, rekkevidde: 350, skade: .6 },
    HELSE: { maks: 100, hvile: .35, fiendeRekkevidde: 220, skadePerMann: .35 },
    // treffer du? siktet må peke innen «bredden» av målet (3 m), og sjansen faller med avstanden
    sikter: (avst, vinkelFeil) => avst <= 350 && Math.abs(vinkelFeil) <= Math.atan2(3, Math.max(1, avst)) + .012,
    sjanse: avst => klem(1.1 - avst / 350, .15, .95),
    // skaden du tar per sekund fra fiender: [{ avst, menn }], mindre i kjøretøy og inne i hus
    skade(fiender, dekning) { let s = 0; for (const f of fiender) if (f.avst < Kamp.HELSE.fiendeRekkevidde) s += f.menn * Kamp.HELSE.skadePerMann * (1 - f.avst / Kamp.HELSE.fiendeRekkevidde); return s * (dekning === 'tilflukt' ? .08 : dekning === 'hus' ? .3 : dekning === 'kjøretøy' ? .45 : 1); },
  };

  // ---------- HENDELSER i gjengen: små valg som betyr noe ----------
  const HENDELSER = [
    { id: 'syk', tekst: n => `${n} har fått høy feber og hoster stygt.`, valg: [{ t: 'Gi medisiner (300 000 kr)', v: { penger: -3e5, moral: 3 } }, { t: 'La det gå over av seg selv', v: { helse: -.35, moral: -3 } }] },
    // RUNDE 13 (kritiker H: «Ingrid Rønning og en annen …» mens Ingrid var på speidertur): to = kortet gjelder to i leiren, begge navngis
    { id: 'krangel', to: true, tekst: (n, m) => `${n} og ${m || 'en annen'} har røket i tottene på hverandre om arbeidsfordelingen.`, valg: [{ t: 'Gi alle en fridag (mister et dagsverk)', v: { moral: 6, hvile: 1 } }, { t: 'Be dem skjerpe seg', v: { moral: -4 } }] },
    { id: 'vilDra', tekst: n => `${n} snakker om å dra sin vei.`, valg: [{ t: 'Betal en bonus (500 000 kr)', v: { penger: -5e5, moral: 2 } }, { t: 'La vedkommende gå', v: { folk: -1, moral: -2 } }], krav: f => f.folk > 4 },
    { id: 'vandrer', tekst: () => 'En sliten vandrer står ved porten og ber om å få bli.', valg: [{ t: 'Ta imot (trenger en ledig seng)', v: { folk: 1, moral: 2 } }, { t: 'Gi mat og send videre', v: { mat: -3, moral: 1 } }] },
    // RUNDE 14 (kritiker J: kortet sa ikke hva som var i kassa, og loggen hadde ingen sum): innholdet står i kortet (sum: kroner, Claudes forslag)
    { id: 'funn', sum: 8e5, tekst: n => `${n} fant en nedgravd kasse bak leiren. I den ligger kontanter, sølvtøy og sigaretter – verdt ca. 800 000 kr.`,
      valg: [{ t: 'Del med alle (folket får verdiene – bedre moral)', v: { moral: 6 }, logg: 'Verdiene for ca. 800 000 kr ble delt ut i leiren.' }, { t: 'Legg det i kassa (+800 000 kr)', v: { penger: 8e5, moral: -2 }, logg: '800 000 kr er lagt i kassa.' }] },
    // (kritikerløkka r1, Jonas: «… i natt» klokka 16:55) – tredje argument er klokka (timer 0–24) da kortet kom; teksten følger den
    { id: 'tyveri', tekst: (n, m, kl) => `Noen har forsynt seg av matlageret ${Hendelser.når(kl)}.`, valg: [{ t: 'Sett ut nattevakt (folk blir slitne)', v: { moral: -2, mat: -2 } }, { t: 'La det passere', v: { mat: -6 } }], krav: f => f.mat > 8 },
    { id: 'fest', tekst: () => 'Folk vil feire at leiren står. Det koster litt mat.', valg: [{ t: 'Ja, la dem feire', v: { mat: -8, moral: 10 } }, { t: 'Ikke nå', v: { moral: -3 } }], krav: f => f.mat > 12 },
    { id: 'handel', tekst: () => 'En omreisende handelsmann tilbyr 20 rasjoner til god pris.', valg: [{ t: 'Kjøp (30 000 kr)', v: { penger: -3e4, mat: 20 } }, { t: 'Nei takk', v: {} }] },
  ];
  const Hendelser = {
    LISTE: HENDELSER,
    // når noe skjedde, sett fra klokka kortet kom: «i natt» (kl. 22–11), «i løpet av dagen» (11–18), «i kveld» (18–22); uten klokke «i natt»
    når: kl => (!Number.isFinite(kl) ? 'i natt' : kl >= 11 && kl < 18 ? 'i løpet av dagen' : kl >= 18 && kl < 22 ? 'i kveld' : 'i natt'),
    // velg en hendelse som passer nå (f: { folk, mat, penger }), aldri den samme to ganger på rad
    velg(rng, f, sist) { const mulige = HENDELSER.filter(h => h.id !== sist && (!h.krav || h.krav(f))); return mulige[Math.floor(rng() * mulige.length)] || null; },
    // kan valget tas? (penger og mat må finnes)
    kan: (v, f) => !(v.penger < 0 && f.penger < -v.penger) && !(v.mat < 0 && f.mat < -v.mat),
  };

  // ---------- DELING: leiren som en kort kode i en lenke ----------
  const b64 = { til: s => (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    fra: s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); return typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'); } };
  const Deling = {
    // koden: navn, farge, sted og byggene (type, plass i hele meter fra leiren, retning i grader); høyst 80 bygg
    // (natt 18. nov) stilling = { byer: [tettsted-id …], andel (prosent av folket i området), dag }: det vennen holder i krigen – valgfritt
    kode(navn, farge, leir, bygg, stilling) { const b = bygg.filter(q => q.x !== undefined).slice(0, 80).map(q => [q.type, Math.round(q.x - leir.x), Math.round(q.y - leir.y), Math.round((q.ret || 0) * 57.3)]);
      const d = { v: 1, n: String(navn).slice(0, 40), f: farge, x: Math.round(leir.x), y: Math.round(leir.y), b };
      if (stilling) d.s = { t: (stilling.byer || []).slice(0, 60).map(String), a: Math.max(0, Math.min(100, Math.round(stilling.andel || 0))), d: Math.max(1, Math.round(stilling.dag || 1)) };
      return b64.til(JSON.stringify(d)); },
    // les en kode: gir { navn, farge, x, y, bygg } eller null når den ikke er gyldig
    les(kode, kjente) { try { const d = JSON.parse(b64.fra(String(kode).trim())); if (!d || d.v !== 1 || typeof d.x !== 'number' || typeof d.y !== 'number' || !Array.isArray(d.b)) return null;
      const bygg = d.b.filter(q => Array.isArray(q) && (!kjente || kjente(q[0])) && q.slice(1).every(t => typeof t === 'number' && Math.abs(t) < 5000)).slice(0, 80).map(q => ({ type: q[0], x: d.x + q[1], y: d.y + q[2], ret: q[3] / 57.3 }));
      const st = d.s && typeof d.s === 'object' && Array.isArray(d.s.t) ? { byer: d.s.t.filter(t => typeof t === 'string' || typeof t === 'number').slice(0, 60).map(String), andel: Math.max(0, Math.min(100, Math.round(+d.s.a || 0))), dag: Math.max(1, Math.round(+d.s.d || 1)) } : null;
      return { navn: String(d.n || 'Venn').slice(0, 40), farge: /^#[0-9a-f]{6}$/i.test(d.f) ? d.f : '#8fc2ef', x: d.x, y: d.y, bygg, stilling: st }; } catch (e) { return null; } },
  };

  const api = { Trussel, Marked, Oppdrag, Kamp, Hendelser, Deling, retning };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else rot.Spillet = api;
})(typeof window !== 'undefined' ? window : globalThis);
