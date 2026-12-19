/* K2 – leiren: regler uten DOM (Node: require('./leir'); nettleser: globalThis.Leir).
 * Byggene koster kroner, materialer (tre, betong, stål) og spilltid (1× = ekte tid; brukeren 9. nov), og står der du plasserer dem
 * (hvor som helst, ikke i vann eller oppå et annet bygg). Strøm: aggregat (drivstoff fra tanken) og solcellepaneler gir strøm;
 * kontrollrom, kameramaster, radiomast, verksted, sykestue, drivhus og brakker bruker strøm. Er det for lite, får byggene strøm i
 * prioritert rekkefølge. Prisene og tidene er Claudes forslag, godkjent av brukeren som utgangspunkt. Se docs/plan-kollaps.md (K2).
 * Forbedret byggesystem (11. nov, brukeren: «forbedre byggesystemet» – rive og flytte, bedre plassering, bedre gjerde, mer dybde):
 *  - riv (30 % tilbake, 90 % og materialene hvis bygget ikke er ferdig) og flytt (25 % av prisen, 30 % av tiden, virker ikke imens);
 *  - nivå 2 og 3 for noen bygg (mer strøm, flere senger, større tank og lager, lengre radio); oppgradering koster 60 % / 100 %;
 *  - byggelag: ett lag + ett per ferdig brakke, resten av jobbene står i kø;
 *  - materialer kjøpes og lagres (grunnlager + lagertelt og containere);
 *  - skade (fra fiender i leiren) og reparasjon; under halvt helt bygg virker halvparten, helt ødelagt forsvinner;
 *  - gjerde i flere ledd (også lukket ring), og porter som settes i gjerdet lager en åpning.
 * Plassering og planlegging (12. nov, brukeren: «bedre å plassere bygg og planlegge leiren»):
 *  - snapp(): nye bygg legger seg inntil nærmeste bygg med 2 m mellomrom eller retter seg etter kanten/midten (innen 3 m), med hjelpelinjer;
 *  - for bratt grunn avvises (mer enn 3 m høydeforskjell under bygget, når v.høyde finnes);
 *  - planen: gratis skisser (L.plan) som holder plassen, kan flyttes og fjernes, og bygges én og én eller alle (byggPlan);
 *  - maler: tilMal() lagrer leiren (bygg + plan) rundt et midtpunkt, planMal() legger den inn i planen et annet sted, også rotert.
 * Brukerens valg etter feiljakten (12. nov):
 *  - utposter er lov: du kan bygge hvor som helst, men byggelaget må reise dit fra leirens midte (L.midt) før arbeidet begynner
 *    (reise(): de første 300 m koster ingen tid, så 10 km/t i luftlinje; et lag som alt arbeider innen 300 m, reiser ikke på nytt);
 *  - radiomasten: nivå 1, 2 og 3 gir feltradioene 15, 25 og 40 km (spill/kontrollrom.js);
 *  - byggeplasser (bygg under bygging eller i kø) kan skades; blir en ødelagt, legges materialene som ikke var brukt, tilbake (skad());
 *  - leirens diesel (liter, for kroner) er noe annet enn kjøretøyenes olje (tonn, fra basen): tekstene sier «diesel» i leiren.
 */
(function (rot) {
  'use strict';
  // Priser justert 23. nov (docs/balanse-r18.md, «Forslag for leirbyggene»): startleiren kostet 76 % av startpengene.
  // fot: omrisset i meter rundt modellens origo [x0, x1, y0, y1] (fronten mot +x); kw: + produserer, − bruker; tid i spilltimer;
  // mat: materialer { tre, betong, stål }; nivå: verdiene for nivå 1, 2, 3 (bare byggene som kan oppgraderes)
  const BYGG = {
    // (balansen 18. nov, Claudes forslag: 15 → 9 mill. kr – brakke, aggregat, dieseltank og kontrollrom med materialer og 500 l
    // diesel kostet 39 av 40 mill.; nå ca. 33 mill. Betonghylla i markedet er større, så de 48 m³ fås første dag.)
    kontrollrom: { navn: 'Kontrollrom', pris: 6e6, tid: 3, kw: -8, modell: 'hovedhus', fot: [-5.1, 5.8, -6.5, 6.5], mat: { tre: 10, betong: 40, stål: 8 }, tekst: 'Kartet, kameraene og radioen' },
    brakke: { navn: 'Brakke', pris: 4e6, tid: 2, kw: -1, modell: 'brakke', fot: [-3.4, 4.2, -6.4, 6.4], mat: { tre: 25, betong: 5 }, nivå: { plasser: [8, 14, 20] }, tekst: 'Sengeplasser og ett byggelag til' },
    vakttårn: { navn: 'Vakttårn', pris: 1.5e6, tid: 1, kw: 0, modell: 'vakttårn', fot: [-1.6, 1.6, -1.9, 1.6], mat: { tre: 12, stål: 1 }, tekst: 'Utsikt og lyskaster' },
    port: { navn: 'Port med vaktbu', pris: 1.5e6, tid: 1, kw: 0, modell: 'port', fot: [-2.3, 2.3, -7.1, 3.9], mat: { stål: 3, betong: 2 }, port: true, tekst: 'Settes i gjerdet og lager en åpning' },
    // BATTERI (brukeren 16. nov: «bedre system for strøm»): lagrer overskudd fra sol og nett og gir det tilbake når det trengs
    batteri: { navn: 'Batteribank', pris: 3e6, tid: 1.5, kw: 0, modell: 'batteri', fot: [-2, 2, -1.2, 1.2], mat: { stål: 2, betong: 1 }, nivå: { kwt: [40, 80, 160] }, tekst: 'Lagrer strøm: sol om dagen, lys om natta' },
    // VEG (brukeren 16. nov: «gjør det mulig å bygge veier»): grusveg punkt for punkt som gjerdet. Feltbilen kjører fort på den.
    veg: { navn: 'Grusveg', prisPerMeter: 6000, tidPerMeter: .008, kw: 0, modell: 'veg', linje: true, veg: true, bredde: 5, matPerMeter: {}, tekst: 'Trykk punkt for punkt. Bilen kjører fort på veg, og skogen ryddes' },
    gjerde: { navn: 'Gjerde', prisPerMeter: 8000, tidPerMeter: .02, kw: 0, modell: 'gjerde', linje: true, matPerMeter: { stål: .02 }, tekst: 'Trykk punkt for punkt; «Lukk ringen» for et gjerde rundt' },
    lagertelt: { navn: 'Lagertelt', pris: 2e6, tid: 1, kw: 0, modell: 'lagertelt', fot: [-4.3, 4.3, -3.8, 3.8], mat: { tre: 4, stål: 1 }, nivå: { lager: [100, 200, 300] }, tekst: 'Lager for materialer' },
    container: { navn: 'Container', pris: 5e5, tid: .5, kw: 0, modell: 'container', fot: [-3, 3.1, -1.2, 1.2], mat: { stål: 2 }, nivå: { lager: [40, 70, 100] }, tekst: 'Lite lager for materialer' },
    verksted: { navn: 'Verksted', pris: 7e6, tid: 3, kw: -4, modell: 'verksted', fot: [-6.3, 12, -7.3, 7.3], mat: { tre: 10, betong: 25, stål: 10 }, tekst: 'Reparerer kjøretøy' },
    sykestue: { navn: 'Sykestue', pris: 6e6, tid: 3, kw: -3, modell: 'sykestue', fot: [-3.9, 7.5, -5.9, 5.9], mat: { tre: 15, betong: 10, stål: 2 }, tekst: 'Stell av sårede' },
    drivstofftank: { navn: 'Dieseltank', pris: 1.5e6, tid: 1, kw: 0, modell: 'drivstofftank', fot: [-2.2, 3.7, -4, 4], mat: { stål: 6, betong: 3 }, nivå: { liter: [5000, 10000, 20000] }, tekst: 'Rommer leirens diesel (til aggregat og fyring – ikke til kjøretøyene)' },
    aggregat: { navn: 'Aggregat', pris: 3.5e6, tid: 1, kw: 20, modell: 'aggregat', fot: [-1.6, 1.6, -1, 1], mat: { stål: 4 }, nivå: { kw: [20, 35, 50] }, tekst: 'Gir strøm, bruker diesel fra leirens tank' },
    solcelle: { navn: 'Solcellepaneler', pris: 2e6, tid: .5, kw: 5, modell: 'solcelle', fot: [-4, 4, -2, 2], mat: { stål: 2 }, sol: true, nivå: { kw: [5, 9, 14] }, tekst: 'Gir strøm i dagslys' },
    kameramast: { navn: 'Kameramast', pris: 5e5, tid: .5, kw: -.5, modell: 'kameramast', fot: [-.5, .5, -.5, .5], mat: { stål: 1 }, nivå: { rekkevidde: [300, 500, 800] }, tekst: 'Kamera (K4)' },
    radiomast: { navn: 'Radiomast', pris: 2e6, tid: 2, kw: -1, modell: 'radiomast', fot: [-1, 1, -1, 1], mat: { stål: 5, betong: 2 }, nivå: { rekkevidde: [15000, 25000, 40000] }, tekst: 'Feltradioene når 15, 25 og 40 km (nivå 1–3) i stedet for 8 km' },
    drivhus: { navn: 'Drivhus', pris: 2.5e6, tid: 2, kw: -1, modell: 'drivhus', fot: [-3, 3, -5, 5], mat: { tre: 6, stål: 2 }, tekst: 'Dyrker mat' },
    helikopterplass: { navn: 'Helikopterplass', pris: 4e6, tid: 2, kw: 0, modell: 'helikopterplass', fot: [-10.9, 15.6, -10.9, 10.9], mat: { betong: 60 }, tekst: 'Landingsplass' },
    sandsekkvoll: { navn: 'Sandsekkvoll', pris: 2e5, tid: .5, kw: 0, modell: 'sandsekkvoll', fot: [-.3, .2, -4, 4], mat: {}, tekst: 'Dekning' },
    // MASKINENE (Ø1, 28. nov – pris, folk og strøm fra planen, kapittel 4.2; tid og materialer er Claudes forslag). De går bare med folk
    // på «maskin», strøm og råvare – reglene står i spill/produksjon.js (maskin: true). Fyrkjelen bruker ikke strøm, den GIR 30 kW.
    sagbruk: { navn: 'Sagbruk', pris: 6e6, tid: 3, kw: -15, modell: 'verksted', fot: [-6.3, 12, -7.3, 7.3], mat: { tre: 12, betong: 15, stål: 6 }, maskin: true, tekst: 'Sager tømmer til planker og flis (3 folk, 15 kW)' },
    vedkløyver: { navn: 'Vedkløyver', pris: 8e5, tid: 1, kw: -3, modell: 'container', fot: [-3, 3.1, -1.2, 1.2], mat: { tre: 2, stål: 2 }, maskin: true, tekst: 'Kløyver flis og avkapp til ved (1 folk, 3 kW)' },
    fyrkjele: { navn: 'Fyrkjele', pris: 4e6, tid: 2, kw: 0, modell: 'aggregat', fot: [-1.6, 1.6, -1, 1], mat: { tre: 4, betong: 6, stål: 5 }, maskin: true, tekst: 'Brenner flis eller ved: gir 30 kW og varme i stedet for diesel (1 folk)' },
    // (ut6-kjeder 28. nov, fase Ø9 – planen 4.2) FLERE KJEDER. Pris, folk og strøm fra planens tabell der den har dem (steinknuser, fiskemottak,
    // mølle, raffineri, smie); steinbruddet og betongblanderen, tid og materialer er Claudes forslag. Reglene: spill/produksjon.js og spill/kjeder.js
    // (plassreglene: steinbruddet ved fjell, fiskemottaket ved kai og med fryselager fra Ytterø Sjømat, smia ved verkstedet).
    steinbrudd: { navn: 'Steinbrudd', pris: 2.5e6, tid: 1.5, kw: -5, modell: 'sandsekkvoll', fot: [-5, 5, -5, 5], mat: { stål: 3, betong: 2 }, maskin: true, tekst: 'Bryter stein i fjellsiden (2 folk, 5 kW) – må stå ved fjell' },
    steinknuser: { navn: 'Steinknuser', pris: 5e6, tid: 2, kw: -20, modell: 'container', fot: [-3, 3.1, -1.2, 1.2], mat: { stål: 6, betong: 4 }, maskin: true, tekst: 'Knuser stein til pukk (2 folk, 20 kW)' },
    betongblander: { navn: 'Betongblander', pris: 1.2e6, tid: 1, kw: -5, modell: 'container', fot: [-3, 3.1, -1.2, 1.2], mat: { stål: 2 }, maskin: true, tekst: 'Blander pukk og sement til betong (1 folk, 5 kW)' },
    fiskemottak: { navn: 'Fiskemottak', pris: 7e6, tid: 3, kw: -25, modell: 'verksted', fot: [-6.3, 12, -7.3, 7.3], mat: { tre: 6, betong: 20, stål: 8 }, maskin: true, tekst: 'Fryser fisk fra båtene (3 folk, 25 kW) – ved kai, krever fryselager' },
    mølle: { navn: 'Mølle', pris: 3e6, tid: 2, kw: -10, modell: 'brakke', fot: [-3.4, 4.2, -6.4, 6.4], mat: { tre: 8, betong: 6, stål: 3 }, maskin: true, tekst: 'Maler korn til mel – kjøkkenet lager mat av melet (2 folk, 10 kW)' },
    raffineri: { navn: 'Lite raffineri', pris: 18e6, tid: 4, kw: -40, modell: 'drivstofftank', fot: [-2.2, 3.7, -4, 4], mat: { stål: 20, betong: 12 }, maskin: true, tekst: 'Gjør olje fra basen om til diesel i leirens tank (4 folk, 40 kW)' },
    smie: { navn: 'Smie', pris: 2.5e6, tid: 1.5, kw: -10, modell: 'container', fot: [-3, 3.1, -1.2, 1.2], mat: { tre: 2, betong: 4, stål: 2 }, maskin: true, tekst: 'Verkstedet utvidet: skrap blir stål og deler (2 folk, 10 kW) – trenger et verksted' },
  };
  // RUNDE 13 (kritiker H: «arbeid 8 mill. kr» av 8,4 mill. kr for et aggregat – «men arbeidet gjøres av mine egne folk»): grunnprisen
  // (BYGG[t].pris) betaler utstyret og de ferdige delene (aggregatet, lyskasteren, vinduer, beslag) – arbeidet gjør byggelagene dine uten
  // lønn, det koster bare tid. PRISDEL er navnet og forklaringen visningen bruker. Reglene er uendret.
  const PRISDEL = { navn: 'utstyr og deler', forklaring: 'Prisen kjøper utstyret og de ferdige delene. Arbeidet gjør byggelagene dine uten lønn – det koster bare tid.', arbeid: 'byggelagene dine' };
  // VARER OG SAGBRUK (28. nov, fase Ø1 i docs/plan-selskap-okonomi.md, kapittel 4; spørsmål 1 i kapittel 18 – brukt forslaget):
  // det leiren kalte «tre», heter nå PLANKER for spilleren. Nøkkelen er fortsatt `tre`, så gamle lagringer, bygg og kontrakter virker som før.
  // Nye varer med egen lagerplass (som de andre): TØMMER (hogst, kjøpes billig), FLIS og VED (fra sagbruket og vedkløyveren, spill/produksjon.js).
  // Prisene på tømmer, flis og ved er Claudes forslag (tømmer 8 000 kr/m³ fra planen; flis og ved: Claudes eget anslag).
  const MATERIALER = { tre: { navn: 'Planker', enhet: 'm³', pris: 20000 }, betong: { navn: 'Betong', enhet: 'm³', pris: 30000 }, stål: { navn: 'Stål', enhet: 't', pris: 60000 },
    tømmer: { navn: 'Tømmer', enhet: 'm³', pris: 8000 }, flis: { navn: 'Flis', enhet: 'm³', pris: 6000 }, ved: { navn: 'Ved', enhet: 'm³', pris: 12000 },
    // (ut6-kjeder, fase Ø9) VARENE I DE NYE KJEDENE – prisene er Claudes forslag (regnet så hver maskin i full drift gir omtrent det samme
    // som saga per arbeider, se docs/natt/ut6-kjeder.md). kjede: true = vises i Leir → Lager bare når dere har noe eller en maskin som bruker det.
    stein: { navn: 'Stein', enhet: 'm³', pris: 2500, kjede: true }, pukk: { navn: 'Pukk', enhet: 'm³', pris: 12000, kjede: true },
    sement: { navn: 'Sement', enhet: 't', pris: 40000, kjede: true }, skrap: { navn: 'Skrap', enhet: 't', pris: 8000, kjede: true },
    deler: { navn: 'Deler', enhet: 't', pris: 90000, kjede: true }, fisk: { navn: 'Fisk', enhet: 't', pris: 15000, kjede: true },
    frossenfisk: { navn: 'Frossen fisk', enhet: 't', pris: 30000, kjede: true }, korn: { navn: 'Korn', enhet: 't', pris: 5000, kjede: true },
    mel: { navn: 'Mel', enhet: 't', pris: 14000, kjede: true }, olje: { navn: 'Råolje', enhet: 't', pris: 20000, kjede: true },
    // (ut11-bransjer 28. nov) varene fra gassanlegget, verftet, bryggeriet og kjemianlegget (spill/bransjer.js) – prisene er Claudes forslag:
    // propan som 100 l diesel per tonn, en sjark som en ny sjark (2 mill. – ellers kunne du kjøpe den billig her og sjøsette den),
    // en kasse øl = 24 bokser, en kasse medisin = 20 esker
    propan: { navn: 'Propan', enhet: 't', pris: 300000, kjede: true }, båt: { navn: 'Sjark (fra verftet)', enhet: 'stk.', pris: 2000000, kjede: true },
    øl: { navn: 'Øl', enhet: 'kasser', pris: 10000, kjede: true }, medisin: { navn: 'Medisin', enhet: 'kasser', pris: 12000, kjede: true } };
  // (ut4-balanse2 28. nov, Claudes forslag) flis 3 000 -> 6 000 og ved 9 000 -> 12 000 kr/m³: med 3 000 kr var strømmen fra fyrkjelen
  // ca. 20 ganger billigere enn diesel i timen (1 200 mot 27 000 kr for 30 kW) og 2–3 ganger billigere enn solceller over tid. Nå koster
  // brenselet noe (kjelen brenner også litt mer, spill/produksjon.js), og over tid er en kWt fra kjelen omtrent som fra solcellene
  // (docs/natt/ut4-balanse2.md). Ved er dyrere enn flis per m³ (tettere, mer varme). Saga i full drift gir nå 1,3 × lønna til ti.
  const GRUNNLAGER = 60;   // så mye av hvert materiale leiren kan ha uten lagertelt og containere
  // hvem får strøm først når det er for lite
  const PRIORITET = ['kontrollrom', 'radiomast', 'kameramast', 'sykestue', 'verksted', 'drivhus', 'brakke', 'vedkløyver', 'sagbruk'];
  // Leirens diesel (liter, kjøpes for kroner): driver aggregatene og fyrer om vinteren. Kjøretøyene bruker IKKE denne – de fylles med
  // olje (tonn) på basen (spill/forsyning.js). Brukeren 12. nov: to systemer, men spillet skal si tydelig hva som er hva.
  // PRISEN (runde 6, kritikken 19. nov: «diesel til 8 000 kr literen, blakk på dag 2–3»): plan-kollaps.md hadde 8 000 kr literen da
  // spillet startet med 100 mill. kr og maten kostet 15 000 kr. Nå starter det med 40 mill. og maten koster 3 000 kr, så dieselen er satt
  // ned i samme forhold: 3 000 kr literen (Claudes forslag). 500 l = 1,5 mill. kr; et aggregat på 9 kW bruker ca. 65 l (ca. 200 000 kr) i døgnet.
  // Markedet flytter prisen ±12 % i døgnet og legger på inflasjon (spill/spillet.js). Aggregatet har en liten egen tank.
  const DRIVSTOFF = { prisPerLiter: 3000, literPerKWt: .3, iAggregat: 200 };
  const REGLER = { rivFerdig: .3, rivUferdig: .9, flyttPris: .25, flyttTid: .3, oppgrader: [.6, 1], oppgraderTid: .5, reparerPris: .25, reparerTid: .3, halvSkade: .5,
    reise: { fri: 300, kmt: 10 },
    salg: .5 };   // det du får for overskudd av materialer, som andel av innkjøpsprisen (Claudes tall, 16. nov)   // utposter: meter fra leirens midte uten reisetid, og byggelagets fart i km/t (luftlinje)

  // LØPENDE DRIFT (R2-løkka 26. nov, kritikken: «økonomien biter bare første dag – kassa vokste uten at jeg måtte prioritere»).
  // Claudes forslag: hvert ferdig bygg koster REGLER.vedlikehold av det det kostet å bygge (grunnprisen + oppgraderingene, b.pris) per
  // døgn i vedlikehold, reservedeler og slitasje. Startleiren (ca. 15 mill. kr i grunnpris) koster da ca. 150 000 kr i døgnet – omtrent
  // som lønna til ti personer. Bygg som er slått av, koster halvparten. Trekkes hver spilltime i spill/penger-visning.js.
  REGLER.vedlikehold = .01; REGLER.vedlikeholdAv = .5;
  // (ut4-balanse2 28. nov, Claudes forslag: 1 % -> 0,3 %) MASKINENE (maskin: true) slites allerede med driften og repareres for
  // reparerPris (25 %) av prisen ganger skaden (spill/produksjon.js: slitasje) – det ER vedlikeholdet deres. Med 1 % i døgnet i tillegg
  // betalte saga det to ganger (ca. 60 000 + 54 000 kr i døgnet). Nå betaler de 0,3 % for selve bygget (tak, vegger, gulv).
  REGLER.vedlikeholdMaskin = .003;
  // { perDøgn (kr), antall (bygg), bygg: [{ id, navn, kr }] (dyrest først) }
  function vedlikehold(L) {
    const ut = { perDøgn: 0, antall: 0, bygg: [] }; if (!L || !Array.isArray(L.bygg)) return ut;
    for (const b of L.bygg) { const B = BYGG[b.type]; if (!B || !(b.igjen <= 0)) continue; const grunn = Number.isFinite(b.pris) && b.pris > 0 ? b.pris : (B.pris || 0);
      const kr = grunn * (B.maskin && Number.isFinite(REGLER.vedlikeholdMaskin) ? REGLER.vedlikeholdMaskin : REGLER.vedlikehold) * (b.av ? REGLER.vedlikeholdAv : 1); if (!(kr > 0)) continue; ut.perDøgn += kr; ut.antall++; ut.bygg.push({ id: b.id, navn: B.navn, kr: Math.round(kr) }); }
    ut.perDøgn = Math.round(ut.perDøgn); ut.bygg.sort((a, b) => b.kr - a.kr); return ut;
  }

  function ny() { return { versjon: 2, bygg: [], neste: 1, nesteJobb: 1, drivstoff: 0, lager: { tre: 0, betong: 0, stål: 0, tømmer: 0, flis: 0, ved: 0 }, plan: [], nestePlan: 1 }; }
  const lengde = (P, lukket) => { let l = 0; const Q = lukket ? [...P, P[0]] : P; for (let i = 1; i < Q.length; i++) l += Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]); return l; };
  // Pris, tid og materialer for et bygg (gjerdet etter lengden). bonus.bygg (ingeniør) gjør byggingen raskere.
  function kostnad(type, l = 0, bonus = {}) {
    const B = BYGG[type]; if (!B) return null;
    const pris = B.linje ? Math.round(B.prisPerMeter * l) : B.pris, timer = (B.linje ? B.tidPerMeter * l : B.tid) / (bonus.bygg || 1);
    const mat = {}; for (const [k, v] of Object.entries(B.linje ? B.matPerMeter : B.mat || {})) mat[k] = Math.ceil((B.linje ? v * l : v) * 10) / 10;
    return { pris, timer, mat };
  }
  // Hjørnene til et bygg i kartet (meter) – b: { type, x, y, ret }
  function hjørner(b) {
    const B = BYGG[b.type]; if (B.linje) return b.punkter;
    const [x0, x1, y0, y1] = B.fot, c = Math.cos(b.ret || 0), s = Math.sin(b.ret || 0);
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([u, v]) => [b.x + u * c - v * s, b.y + u * s + v * c]);
  }
  // To konvekse mangekanter overlapper (skilleakse-testen)
  function overlapper(A, B) {
    for (const P of [A, B]) for (let i = 0; i < P.length; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], nx = by - ay, ny = ax - bx;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const [x, y] of A) { const d = x * nx + y * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
      for (const [x, y] of B) { const d = x * nx + y * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
      if (a1 <= b0 || b1 <= a0) return false; }
    return true;
  }
  // Punktene et gjerde sjekkes i: knekkpunktene og et punkt hver `steg` meter langs leddene (også det siste leddet i en lukket ring).
  // Før ble bare knekkpunktene sjekket, så et gjerde kunne gå tvers over et vann eller gjennom et hus (feiljakt 12. nov).
  function gjerdePunkter(P, lukket, steg = 8) {
    const Q = lukket && P.length > 2 ? [...P, P[0]] : P, ut = [];
    for (let i = 0; i < Q.length; i++) { ut.push([Q[i][0], Q[i][1]]); if (i + 1 >= Q.length) break;
      const [ax, ay] = Q[i], [bx, by] = Q[i + 1], l = Math.hypot(bx - ax, by - ay), n = Math.floor(l / steg);
      for (let k = 1; k <= n; k++) { const t = k * steg / l; if (t < 1 - 1e-9) ut.push([ax + (bx - ax) * t, ay + (by - ay) * t]); } }
    return ut;
  }
  const iMangekant = (P, x, y) => { let inn = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) inn = !inn; return inn; };
  const krysser = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  // Går linjestykket a–b gjennom mangekanten P (et bygg)?
  const linjeGjennom = (a, b, P) => iMangekant(P, a[0], a[1]) || iMangekant(P, b[0], b[1]) || P.some((c, i) => krysser(a, b, c, P[(i + 1) % P.length]));
  // Kan bygget stå her? v = { klasse(x, y) (3 = vann, 255 = utenfor kartet), iHus(x, y) -> true } (fra kartet). unntatt: id som flyttes.
  // Skissene i planen holder plassen (unntatt skissen som bygges eller flyttes, planUnntatt). Høyden i kartet gir bratt-sjekken.
  // (17. nov, brukeren: «det må ikke være helt upraktisk og stygt å bygge hvor det er litt bratt») Bygg i skråning står på en
  // GRUNNMUR: bygget legges i høyde med det høyeste punktet under seg, og muren fyller ned til bakken. Derfor tåler byggingen nå
  // 8 m høydeforskjell (før 3 m). grunn(b, høyde) gir topp, bunn og forskjell for et bygg.
  const BRATT = 8;
  // (22. nov, R17 funn 12) Bilveger og gang- og sykkelveger fra kartet er hindringer: en brakke ble godtatt midt på bilvegen ved
  // leiren. v.veger = [{ k (vegkategori E/R/F/K/P/S), g (1 = gang- og sykkelveg), P: [[x, y] …] (midtlinja) }] fra vektorflisene.
  // Halve bredden + VEG_KLARING meter rundt midtlinja er vegen. Egne grusveger (Leir.BYGG.veg) og porter er ikke med (de kan krysse).
  // Breddene er de samme som i bruer.js/vegetasjon.js; gangvegen og klaringen er Claudes forslag.
  const VEGBREDDE = { E: 8, R: 7.5, F: 6.5, K: 5.5, P: 4, S: 3.5 }, GANGVEG = 2.5, VEG_KLARING = .5;
  const vegHalv = r => (r.g ? GANGVEG : VEGBREDDE[r.k] || 4) / 2 + VEG_KLARING;
  const tilStrek = (x, y, a, c) => { const vx = c[0] - a[0], vy = c[1] - a[1], l2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / l2));
    return Math.hypot(a[0] + vx * t - x, a[1] + vy * t - y); };
  // står mangekanten P (bygget) på en av vegene? -> vegen eller null
  function påKartveg(P, veger) {
    if (!veger || !veger.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (const r of veger) { const w = vegHalv(r), Q = r.P; if (!Q || Q.length < 2) continue;
      for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], c = Q[i];
        if (Math.max(a[0], c[0]) < x0 - w || Math.min(a[0], c[0]) > x1 + w || Math.max(a[1], c[1]) < y0 - w || Math.min(a[1], c[1]) > y1 + w) continue;
        if (linjeGjennom(a, c, P)) return r;
        for (let j = 0; j < P.length; j++) { const p = P[j], q = P[(j + 1) % P.length];
          if (tilStrek(p[0], p[1], a, c) < w || tilStrek(a[0], a[1], p, q) < w || tilStrek(c[0], c[1], p, q) < w) return r; } } }
    return null;
  }
  function kanBygge(L, b, v = {}, unntatt = null, o = {}) {
    const B = BYGG[b.type]; if (!B) return 'Ukjent bygg.';
    if (B.linje) { if (!b.punkter || b.punkter.length < 2) return 'Gjerdet trenger minst to punkter.'; const l = lengde(b.punkter, b.lukket); if (l < 2) return 'Gjerdet er for kort.'; if (l > 3000) return 'Gjerdet er for langt (høyst 3 km om gangen).'; }
    const P = hjørner(b), punkter = B.linje ? gjerdePunkter(b.punkter, b.lukket) : [...P, [b.x, b.y]];
    for (const [x, y] of punkter) { const k = v.klasse ? v.klasse(x, y) : 2; if (k === 3) return 'Kan ikke bygge i vann.'; if (k === 255 || k === undefined) return 'Her finnes det ikke kart.'; }
    if (v.iHus && punkter.some(([x, y]) => v.iHus(x, y))) return B.linje ? `${B.veg ? 'Vegen' : 'Gjerdet'} går gjennom et hus.` : 'Det står et hus her.';
    // gjerdet kan ikke gå gjennom egne bygg (porter står i gjerdet, og delene i byggesettet har sine egne regler)
    if (B.linje) { const Q = b.lukket && b.punkter.length > 2 ? [...b.punkter, b.punkter[0]] : b.punkter;
      for (const a of L.bygg) { const A = BYGG[a.type]; if (A.linje || A.port || A.del) continue; const H = hjørner(a);
        for (let i = 1; i < Q.length; i++) if (linjeGjennom(Q[i - 1], Q[i], H)) return `${B.veg ? 'Vegen' : 'Gjerdet'} går gjennom ${A.navn.toLowerCase()}.`; } }
    // delene i byggesettet (del: true) står inntil og oppå hverandre; plassene deres sjekkes i byggesett.js
    if (!B.linje) for (const a of L.bygg) if (a.id !== unntatt && !BYGG[a.type].linje && !(B.del && BYGG[a.type].del) && overlapper(P, hjørner(a))) return `For nær ${BYGG[a.type].navn.toLowerCase()}.`;
    if (!B.linje) for (const a of L.plan || []) if (a.pid !== o.planUnntatt && !BYGG[a.type].linje && !(B.del && BYGG[a.type].del) && overlapper(P, hjørner(a))) return `For nær planlagt ${BYGG[a.type].navn.toLowerCase()}.`;
    if (!B.linje && !B.port && v.veger && påKartveg(P, v.veger)) return `${B.navn} står på vegen. Flytt bygget til siden av vegen.`;
    if (!B.linje && v.høyde) { const { d, grense } = bratt(b, v.høyde);
      if (d > grense) return `For bratt her (${Math.round(d)} m høydeforskjell under bygget).`; }
    // (ut6-kjeder) egne plassregler for enkelte bygg (steinbruddet ved fjell, fiskemottaket ved kai …): api.kanByggeEkstra(L, b, v) -> feil | null
    if (api.kanByggeEkstra) { const f = api.kanByggeEkstra(L, b, v); if (f) return f; }
    return null;
  }
  // Bratt-sjekken for seg (runde 8: helling i kartet og leirvalget, spill/helling.js, bruker den samme regelen): høydeforskjellen d mellom
  // hjørnene og grensa for bygget – BRATT, eller 35 % av diagonalen for store bygg (planering). d > grense = «For bratt her».
  function brattGrense(b) { const P = hjørner(b); return Math.max(BRATT, .35 * Math.hypot(P[2][0] - P[0][0], P[2][1] - P[0][1])); }
  function bratt(b, høyde) {
    const P = hjørner(b), h = P.map(([x, y]) => høyde(x, y)).filter(z => z !== null && z !== undefined && z === z);
    return { d: h.length > 1 ? Math.max(...h) - Math.min(...h) : 0, grense: brattGrense(b), n: h.length };
  }
  // ---------- lager og materialer ----------
  const virker = b => b.igjen <= 0 && !(b.arbeid && b.arbeid.hva === 'flytt') && b.hp > 0;
  const ferdig = b => b.igjen <= 0;
  // Verdiene for et bygg nå: nivået, og halvparten når det er hardt skadet
  function effekt(b) {
    const B = BYGG[b.type], n = (b.nivå || 1) - 1, f = virker(b) ? (b.hp < REGLER.halvSkade ? .5 : 1) : 0, N = B.nivå || {};
    const v = k => (N[k] ? N[k][n] : B[k] || 0) * f;
    return { kw: B.kw > 0 ? v('kw') : B.kw < 0 && virker(b) ? B.kw : 0, plasser: v('plasser'), liter: v('liter'), lager: v('lager'), rekkevidde: v('rekkevidde'), kwt: v('kwt') };
  }
  // lagerplass.ekstra: tillegg utenfra (egenbygde rom brukt som lager, spill/byggesett.js)
  const lagerplass = L => GRUNNLAGER + L.bygg.reduce((s, b) => s + effekt(b).lager, 0) + (lagerplass.ekstra ? lagerplass.ekstra(L) || 0 : 0);
  const harMat = (L, mat) => Object.entries(mat).every(([k, v]) => (L.lager[k] || 0) + 1e-9 >= v);
  const trekk = (L, mat) => { for (const [k, v] of Object.entries(mat)) { L.lager[k] = Math.max(0, (L.lager[k] || 0) - v); varer(L, k, 'brukt'); } };
  const manglerTekst = (L, mat) => Object.entries(mat).filter(([k, v]) => (L.lager[k] || 0) < v).map(([k, v]) => `${String(Math.ceil((v - (L.lager[k] || 0)) * 10) / 10).replace('.', ',')} ${MATERIALER[k].enhet} ${MATERIALER[k].navn.toLowerCase()}`).join(', ');
  function kjøpMateriale(L, type, mengde, betal) {
    const plass = Math.max(0, lagerplass(L) - (L.lager[type] || 0)), m = Math.min(mengde, Math.floor(plass * 10) / 10);
    if (m <= 0) return { feil: 'Lageret er fullt: bygg lagertelt eller containere.' };
    const pris = Math.round(m * MATERIALER[type].pris); if (!betal(pris)) return { feil: `Ikke nok penger (${kroner(pris)}).` };
    L.lager[type] = (L.lager[type] || 0) + m; varer(L, type, 'kjøpt'); return { mengde: m, pris };
  }
  // ---------- utposter: byggelaget må reise ----------
  // Brukeren 12. nov: «Utposter er lov» – du kan bygge hvor som helst, men byggelaget må reise dit først, så det tar lengre tid jo
  // lenger unna. Regelen: reisetiden regnes i luftlinje fra leirens midte (L.midt med x og y, satt av visningen). De første 300 m
  // koster ingen tid, resten går i 10 km/t (6 min per km). Reisen kommer før arbeidet og opptar byggelaget. Arbeider et byggelag alt
  // innen 300 m fra stedet (en jobb der laget er kommet fram), trengs ingen ny reise – når laget kommer fram, gjelder det også de
  // andre jobbene på stedet (delene i et hus, flere bygg i samme utpost). Uten L.midt (testene, før spillet er startet): ingen reisetid.
  // Gir { meter (fra leiren), min (spillminutter reise), full (reisen uten unntaket), påStedet }.
  const jobbDel = j => (j.hva === 'bygg' ? j.b : j.b.arbeid);
  function reise(L, x, y, unntatt = null) {
    const m = L && L.midt; if (!m || !(x === x) || !(y === y)) return { meter: 0, min: 0, full: 0, påStedet: false };
    const R = REGLER.reise, meter = Math.hypot(x - m.x, y - m.y), full = Math.max(0, meter - R.fri) / 1000 / R.kmt * 60;
    const påStedet = full > 0 && jobber(L).some(j => j.b.id !== unntatt && !(jobbDel(j).reise > 0) && Math.hypot(j.b.x - x, j.b.y - y) <= R.fri);
    return { meter, min: påStedet ? 0 : full, full, påStedet };
  }
  // Reisen for et bygg som skal settes opp (b: { type, x, y } eller gjerde med punkter): det første punktet gjelder for gjerdet
  const reiseFor = (L, b, unntatt = null) => (b.punkter && b.punkter.length ? reise(L, b.punkter[0][0], b.punkter[0][1], unntatt) : reise(L, b.x, b.y, unntatt));
  // Tekstene visningen bruker (plasseringsbanneret, byggpanelet, byggesettet): «52 min», «1,7 t», og forklaringen av reisen
  const tidTekst = min => (min >= 60 ? (min / 60).toLocaleString('nb-NO', { maximumFractionDigits: 1 }) + ' t' : Math.ceil(min) + ' min');
  const kmTekst = m => (m / 1000).toLocaleString('nb-NO', { maximumFractionDigits: 1 }) + ' km';
  function reiseTekst(rs) {
    if (!rs || !(rs.full > 0)) return '';
    return rs.påStedet ? `Utpost ${kmTekst(rs.meter)} fra leiren: et byggelag arbeider alt her, så det blir ingen ny reise`
      : `Utpost ${kmTekst(rs.meter)} fra leiren: byggelaget reiser ${tidTekst(rs.min)} før arbeidet begynner (${REGLER.reise.kmt} km/t)`;
  }
  // ---------- bygge ----------
  // Legger til et bygg og trekker penger og materialer (betal(beløp) -> true når det går). Gir { bygg, reise } eller { feil }.
  function bygg(L, b, betal, bonus = {}, v = {}, o = {}) {
    const f = kanBygge(L, b, v, null, o); if (f) return { feil: f };
    const B = BYGG[b.type], k = kostnad(b.type, B.linje ? lengde(b.punkter, b.lukket) : 0, bonus);
    if (!harMat(L, k.mat)) return { feil: `Mangler materialer: ${manglerTekst(L, k.mat)}.`, mangler: k.mat };
    if (!betal(k.pris)) return { feil: `Ikke nok penger (${kroner(k.pris)}).` };
    trekk(L, k.mat); const rs = reiseFor(L, b);
    const ny = { id: L.neste++, type: b.type, x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, ret: +(b.ret || 0).toFixed(3), igjen: k.timer * 60, totalt: k.timer * 60,
      pris: k.pris, mat: k.mat, nivå: 1, hp: 1, nr: L.nesteJobb++, arbeid: null };
    if (b.punkter) { ny.punkter = b.punkter.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]); ny.x = ny.punkter[0][0]; ny.y = ny.punkter[0][1]; ny.lukket = !!b.lukket; }
    if (rs.min > 0) ny.reise = rs.min;
    L.bygg.push(ny); return { bygg: ny, reise: rs };
  }
  const finn = (L, id) => L.bygg.find(b => b.id === id);
  // Riv: gir tilbake { penger } (og materialene hvis bygget ikke var ferdig)
  function riv(L, id) {
    const b = finn(L, id); if (!b) return { feil: 'Finnes ikke.' };
    const uferdig = b.igjen > 0, penger = Math.round(b.pris * (uferdig ? REGLER.rivUferdig : REGLER.rivFerdig));
    // (leggInn: så langt lagerplassen rekker, og lageret minker aldri – før kunne et overfullt lager bli kuttet ned her)
    if (uferdig && b.mat) for (const [k, v] of Object.entries(b.mat)) leggInn(L, k, v);
    L.bygg = L.bygg.filter(q => q !== b);
    // drivstoffet blir liggende i de andre tankene; det som ikke får plass, selges tilbake til innkjøpspris (før forsvant det uten varsel)
    const over = Math.max(0, (L.drivstoff || 0) - kapasitet(L)), drivstoffPenger = Math.round(over * DRIVSTOFF.prisPerLiter);
    if (over > 0) L.drivstoff -= over;
    return { penger: penger + drivstoffPenger, uferdig, bygg: penger, drivstoff: over, drivstoffPenger };
  }
  // Flytt: koster 25 % av grunnprisen og 30 % av byggetiden; bygget virker ikke før det er flyttet
  function flytt(L, id, til, betal, bonus = {}, v = {}) {
    const b = finn(L, id); if (!b || BYGG[b.type].linje) return { feil: 'Kan ikke flyttes.' }; if (b.arbeid) return { feil: 'Bygget er opptatt.' };
    const f = kanBygge(L, { type: b.type, x: til.x, y: til.y, ret: til.ret }, v, b.id); if (f) return { feil: f };
    const B = BYGG[b.type], pris = Math.round(B.pris * REGLER.flyttPris); if (!betal(pris)) return { feil: `Ikke nok penger (${kroner(pris)}).` };
    b.x = Math.round(til.x * 10) / 10; b.y = Math.round(til.y * 10) / 10; b.ret = +(til.ret || 0).toFixed(3);
    const t = B.tid * REGLER.flyttTid / (bonus.bygg || 1) * 60; b.arbeid = { hva: 'flytt', igjen: t, totalt: t, nr: L.nesteJobb++ };
    const rs = reise(L, b.x, b.y, b.id); if (rs.min > 0) b.arbeid.reise = rs.min; return { pris, reise: rs };
  }
  const maksNivå = type => (BYGG[type].nivå ? Object.values(BYGG[type].nivå)[0].length : 1);
  function oppgraderKostnad(b, bonus = {}) {
    const B = BYGG[b.type], n = b.nivå || 1; if (n >= maksNivå(b.type)) return null; const f = REGLER.oppgrader[n - 1];
    const mat = {}; for (const [k, v] of Object.entries(B.mat || {})) mat[k] = Math.ceil(v * f * 10) / 10;
    return { pris: Math.round(B.pris * f), timer: B.tid * REGLER.oppgraderTid / (bonus.bygg || 1), mat, til: n + 1 };
  }
  function oppgrader(L, id, betal, bonus = {}) {
    const b = finn(L, id); if (!b) return { feil: 'Finnes ikke.' }; if (!ferdig(b) || b.arbeid) return { feil: 'Bygget er ikke klart.' };
    const k = oppgraderKostnad(b, bonus); if (!k) return { feil: 'Høyeste nivå.' };
    if (!harMat(L, k.mat)) return { feil: `Mangler materialer: ${manglerTekst(L, k.mat)}.`, mangler: k.mat };
    if (!betal(k.pris)) return { feil: `Ikke nok penger (${kroner(k.pris)}).` };
    // (materialene huskes på jobben: blir bygget ødelagt mens det oppgraderes, kommer de ubrukte tilbake)
    trekk(L, k.mat); b.pris += k.pris; b.arbeid = { hva: 'oppgrader', igjen: k.timer * 60, totalt: k.timer * 60, nr: L.nesteJobb++, mat: k.mat };
    const rs = reise(L, b.x, b.y, b.id); if (rs.min > 0) b.arbeid.reise = rs.min; return { ...k, reise: rs };
  }
  // Skade fra fiender. Også byggeplasser (bygg under bygging eller i kø) kan skades (brukeren 12. nov). Blir en byggeplass ødelagt,
  // legges materialene som ikke var brukt, tilbake i lageret: andelen av arbeidet som gjensto (alt for et bygg i kø eller der
  // byggelaget ikke er kommet fram) – også når lageret er fullt, de ligger jo der. Pengene er tapt. Det samme gjelder materialene
  // til en oppgradering som var i gang. Gir { hp, ødelagt, byggeplass, mat: { tre, betong, stål } som kom tilbake } (null: finnes ikke).
  function skad(L, id, mengde) {
    const b = finn(L, id); if (!b) return null; b.hp = Math.max(0, b.hp - mengde);
    if (b.hp > 0) return { hp: b.hp, ødelagt: false, byggeplass: b.igjen > 0, mat: {} };
    const ut = { hp: 0, ødelagt: true, byggeplass: b.igjen > 0, mat: {} };
    const gi = (mat, andel) => { for (const [k, v] of Object.entries(mat || {})) { const m = Math.round(v * Math.max(0, Math.min(1, andel)) * 10) / 10; if (!(m > 0) || !MATERIALER[k]) continue;
      L.lager[k] = Math.round(((L.lager[k] || 0) + m) * 10) / 10; ut.mat[k] = Math.round(((ut.mat[k] || 0) + m) * 10) / 10; varer(L, k, 'tilbake'); } };
    if (b.igjen > 0) gi(b.mat, b.totalt > 0 ? b.igjen / b.totalt : 1);
    else if (b.arbeid && b.arbeid.mat) gi(b.arbeid.mat, b.arbeid.totalt > 0 ? b.arbeid.igjen / b.arbeid.totalt : 1);
    L.bygg = L.bygg.filter(q => q !== b); return ut;
  }
  // (som før: 'ødelagt' eller hvor helt bygget er)
  function skade(L, id, mengde) { const r = skad(L, id, mengde); return r ? (r.ødelagt ? 'ødelagt' : r.hp) : null; }
  function reparerKostnad(b, bonus = {}) { const B = BYGG[b.type], s = 1 - b.hp; if (s <= 0) return null; const grunn = B.linje ? b.pris : B.pris;
    return { pris: Math.round(grunn * REGLER.reparerPris * s), timer: (B.linje ? b.totalt / 60 : B.tid) * REGLER.reparerTid * s / (bonus.bygg || 1) }; }
  function reparer(L, id, betal, bonus = {}) {
    const b = finn(L, id); if (!b) return { feil: 'Finnes ikke.' }; if (b.arbeid) return { feil: 'Bygget er opptatt.' };
    const k = reparerKostnad(b, bonus); if (!k) return { feil: 'Bygget er helt.' }; if (!betal(k.pris)) return { feil: `Ikke nok penger (${kroner(k.pris)}).` };
    b.arbeid = { hva: 'reparer', igjen: k.timer * 60, totalt: k.timer * 60, nr: L.nesteJobb++ };
    const rs = reise(L, b.x, b.y, b.id); if (rs.min > 0) b.arbeid.reise = rs.min; return { ...k, reise: rs };
  }
  // ---------- porter i gjerdet ----------
  // Nærmeste gjerdeledd innen 8 m: porten festes midt på linja og snus langs den (portens y-akse langs gjerdet)
  function festTilGjerde(L, x, y) {
    let best = null;
    for (const g of L.bygg) { if (!BYGG[g.type].linje || BYGG[g.type].veg) continue; const P = g.lukket ? [...g.punkter, g.punkter[0]] : g.punkter;
      for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
        const px = ax + dx * t, py = ay + dy * t, d = Math.hypot(x - px, y - py); if (d < 8 && (!best || d < best.d)) best = { d, x: px, y: py, ret: Math.atan2(dy, dx) - Math.PI / 2, gjerde: g.id }; } }
    return best;
  }
  // Leddene i et gjerde med åpninger der portene står: [[[x, y], [x, y]], ...]
  function gjerdeLedd(L, g) {
    const P = g.lukket ? [...g.punkter, g.punkter[0]] : g.punkter, porter = BYGG[g.type].veg ? [] : L.bygg.filter(b => BYGG[b.type].port), ut = [];
    for (let i = 1; i < P.length; i++) {
      const [ax, ay] = P[i - 1], [bx, by] = P[i], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); if (l < .3) continue; const ux = dx / l, uy = dy / l; let hull = [];
      for (const p of porter) { const s = (p.x - ax) * ux + (p.y - ay) * uy, d = Math.abs((p.x - ax) * -uy + (p.y - ay) * ux); if (d < 1.5 && s > -8 && s < l + 8) hull.push([s + BYGG.port.fot[2], s + BYGG.port.fot[3]]); }
      hull.sort((a, b) => a[0] - b[0]); let s0 = 0;
      for (const [h0, h1] of hull) { if (h0 > s0 + .3) ut.push([[ax + ux * s0, ay + uy * s0], [ax + ux * Math.min(h0, l), ay + uy * Math.min(h0, l)]]); s0 = Math.max(s0, h1); }
      if (s0 < l - .3) ut.push([[ax + ux * s0, ay + uy * s0], [bx, by]]);
    }
    return ut;
  }
  // ---------- plassering: snapping til naboen ----------
  // Legger bygget inntil nærmeste bygg (eller planlagte bygg) innen 60 m: side mot side med `gap` meter mellom, eller kant/midte på linje,
  // når det er innen `rad` meter. Bare når byggene står i samme retning (eller 90° på tvers). Gir { x, y, linjer, nabo, avstand }.
  function snapp(L, b, o = {}) {
    const gap = o.gap === undefined ? 2 : o.gap, rad = o.rad || 3, B = BYGG[b.type]; if (!B || B.linje) return { x: b.x, y: b.y, linjer: [] };
    const andre = [...L.bygg.filter(a => a.id !== o.unntatt), ...(L.plan || []).filter(a => a.pid !== o.unntattPid)].filter(a => !BYGG[a.type].linje && !BYGG[a.type].del);
    let n = null, best = 60; for (const a of andre) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < best) { best = d; n = a; } }
    if (!n) return { x: b.x, y: b.y, linjer: [] };
    const dr = (((b.ret || 0) - (n.ret || 0)) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2);
    const c = Math.cos(n.ret || 0), s = Math.sin(n.ret || 0), lok = ([x, y]) => [(x - n.x) * c + (y - n.y) * s, -(x - n.x) * s + (y - n.y) * c], verd = ([u, w]) => [n.x + u * c - w * s, n.y + u * s + w * c];
    const [nx0, nx1, ny0, ny1] = BYGG[n.type].fot;
    const boks = q => { const P = hjørner(q).map(lok); return [Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1]))]; };
    let [bx0, bx1, by0, by1] = boks(b);
    const avst = () => Math.hypot(Math.max(0, bx0 - nx1, nx0 - bx1), Math.max(0, by0 - ny1, ny0 - by1));
    if (Math.min(dr, Math.PI / 2 - dr) > .02) return { x: b.x, y: b.y, linjer: [], nabo: n, avstand: avst() };
    // kandidatene per akse: [forskyvning, linjens koordinat]
    const akse = (a0, a1, m0, m1) => [[m1 + gap - a0, m1 + gap], [m0 - gap - a1, m0 - gap], [m0 - a0, m0], [m1 - a1, m1], [(m0 + m1) / 2 - (a0 + a1) / 2, (m0 + m1) / 2]]
      .filter(([d]) => Math.abs(d) < rad).sort((p, q) => Math.abs(p[0]) - Math.abs(q[0]))[0];
    const sx = akse(bx0, bx1, nx0, nx1), sy = akse(by0, by1, ny0, ny1);
    const [ux, uy] = lok([b.x, b.y]), du = sx ? sx[0] : 0, dw = sy ? sy[0] : 0;
    bx0 += du; bx1 += du; by0 += dw; by1 += dw;
    // ikke snapp inn i naboen (to kanter på linje på begge akser kan legge bygget oppå)
    if (!(bx1 <= nx0 || nx1 <= bx0 || by1 <= ny0 || ny1 <= by0)) return { x: b.x, y: b.y, linjer: [], nabo: n, avstand: avst() };
    const [x, y] = verd([ux + du, uy + dw]), linjer = [];
    if (sx) linjer.push([...verd([sx[1], Math.min(by0, ny0) - 2]), ...verd([sx[1], Math.max(by1, ny1) + 2])]);
    if (sy) linjer.push([...verd([Math.min(bx0, nx0) - 2, sy[1]]), ...verd([Math.max(bx1, nx1) + 2, sy[1]])]);
    return { x, y, linjer, nabo: n, avstand: avst() };
  }
  // ---------- planen (gratis skisser som holder plassen) ----------
  const planFinn = (L, pid) => (L.plan || []).find(a => a.pid === pid);
  const planKopi = b => { const q = { type: b.type, x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, ret: +(b.ret || 0).toFixed(3) };
    if (b.punkter) { q.punkter = b.punkter.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]); q.x = q.punkter[0][0]; q.y = q.punkter[0][1]; q.lukket = !!b.lukket; } return q; };
  function planLegg(L, b, v = {}) {
    if (!L.plan) L.plan = []; const f = kanBygge(L, b, v); if (f) return { feil: f };
    const q = { pid: L.nestePlan = (L.nestePlan || 1), ...planKopi(b) }; L.nestePlan++; L.plan.push(q); return { plan: q };
  }
  function planFlytt(L, pid, til, v = {}) {
    const a = planFinn(L, pid); if (!a || BYGG[a.type].linje) return { feil: 'Kan ikke flyttes.' };
    const f = kanBygge(L, { type: a.type, x: til.x, y: til.y, ret: til.ret }, v, null, { planUnntatt: pid }); if (f) return { feil: f };
    Object.assign(a, planKopi({ type: a.type, x: til.x, y: til.y, ret: til.ret })); return { plan: a };
  }
  function planFjern(L, pid) { const n = (L.plan || []).length; L.plan = (L.plan || []).filter(a => a.pid !== pid); return L.plan.length < n; }
  // Hva planen koster til sammen (byggetiden er summen; med flere byggelag går det fortere)
  function planKostnad(L, bonus = {}) {
    const ut = { antall: 0, pris: 0, timer: 0, mat: {} };
    for (const a of L.plan || []) { const B = BYGG[a.type], k = kostnad(a.type, B.linje ? lengde(a.punkter, a.lukket) : 0, bonus); ut.antall++; ut.pris += k.pris; ut.timer += k.timer;
      for (const [m, v] of Object.entries(k.mat)) ut.mat[m] = Math.round(((ut.mat[m] || 0) + v) * 10) / 10; }
    return ut;
  }
  // Bygger planlagte bygg (alle, eller pids) i den rekkefølgen de ble planlagt. Stopper ikke ved én feil. Gir { bygget, feil: [[pid, tekst]] }.
  function byggPlan(L, betal, bonus = {}, v = {}, pids = null) {
    const bygget = [], feil = [];
    for (const a of (L.plan || []).slice()) { if (pids && !pids.includes(a.pid)) continue;
      const r = bygg(L, a, betal, bonus, v, { planUnntatt: a.pid }); if (r.feil) { feil.push([a.pid, r.feil]); continue; }
      planFjern(L, a.pid); bygget.push(r.bygg); }
    return { bygget, feil };
  }
  // ---------- maler ----------
  // Leiren som mal rundt (cx, cy): byggene (ikke ødelagte) og planen, med plass og retning i forhold til midten
  function tilMal(L, cx, cy, navn = 'Mal') {
    const del = b => { const q = { type: b.type, dx: Math.round((b.x - cx) * 10) / 10, dy: Math.round((b.y - cy) * 10) / 10, ret: +(b.ret || 0).toFixed(3) };
      if (b.punkter) { q.punkter = b.punkter.map(([x, y]) => [Math.round((x - cx) * 10) / 10, Math.round((y - cy) * 10) / 10]); q.lukket = !!b.lukket; } return q; };
    // delene i byggesettet (del: true) er ikke med: de står i et fast rutenett og kan ikke settes ut et annet sted som vanlige bygg
    // (før ble de usynlige deler som kostet penger, feiljakt 12. nov)
    return { versjon: 1, navn, bygg: [...L.bygg.filter(b => b.hp > 0), ...(L.plan || [])].filter(b => !BYGG[b.type].del).map(del) };
  }
  // Byggene i en mal satt ut med midten i (x, y) og dreid `rot` radianer
  function fraMal(mal, x, y, rot = 0) {
    const c = Math.cos(rot), s = Math.sin(rot), p = ([u, w]) => [x + u * c - w * s, y + u * s + w * c];
    return (mal && mal.bygg || []).filter(q => BYGG[q.type] && !BYGG[q.type].del).map(q => { const [bx, by] = p([q.dx, q.dy]), b = { type: q.type, x: bx, y: by, ret: (q.ret || 0) + rot };
      if (q.punkter) { b.punkter = q.punkter.map(p); b.lukket = !!q.lukket; b.x = b.punkter[0][0]; b.y = b.punkter[0][1]; } return b; });
  }
  // Legger malen inn i planen (det som ikke får plass, hoppes over). v(b) kan gi kartsjekken per bygg.
  function planMal(L, mal, x, y, rot = 0, v = () => ({})) {
    const lagt = [], feil = [];
    for (const b of fraMal(mal, x, y, rot)) { const r = planLegg(L, b, v(b)); if (r.feil) feil.push([b.type, r.feil]); else lagt.push(r.plan); }
    return { lagt, feil };
  }
  // ---------- tid, strøm og drivstoff ----------
  // byggelagene: fra folket på oppgaven «bygg» når leiren har folk (spill/folk.js setter folkLag/folkTempo), ellers ett + ett per brakke
  const byggelag = L => { const n = api.folkLag ? api.folkLag(L) : null; return n === null || n === undefined ? 1 + L.bygg.filter(b => b.type === 'brakke' && virker(b)).length : n; };
  // Jobbene i køen (ny bygging, oppgradering, flytting, reparasjon) i den rekkefølgen de ble bestilt
  function jobber(L) {
    const j = [];
    for (const b of L.bygg) { if (b.igjen > 0) j.push({ b, nr: b.nr || b.id, hva: 'bygg', reise: b.reise > 0 ? b.reise : 0 }); else if (b.arbeid) j.push({ b, nr: b.arbeid.nr, hva: b.arbeid.hva, reise: b.arbeid.reise > 0 ? b.arbeid.reise : 0 }); }
    return j.sort((a, c) => a.nr - c.nr);
  }
  // Ett steg på dt spillminutter. sol: 0–1. Gir { prod, behov, mangler: Set av id-er uten strøm, liter, nyFerdig: [bygg], ferdigArbeid: [[bygg, hva]],
  // framme: [bygg] der byggelaget kom fram i dette steget }
  function steg(L, dt, sol = 1) {
    const nyFerdig = [], ferdigArbeid = [], framme = [], J = jobber(L), aktive = J.slice(0, byggelag(L)), fart = api.folkTempo ? api.folkTempo(L) : 1, db = dt * fart;
    for (const j of aktive) {
      const { b, hva } = j, del = jobbDel(j);
      // utpost: byggelaget reiser først (reisen går like fort uansett hvor flinke byggerne er). Framme gjelder for alle jobbene på stedet.
      if (del.reise > 0) { del.reise = Math.max(0, del.reise - dt); if (del.reise > 0) continue; delete del.reise; framme.push(b);
        for (const q of J) { const d2 = jobbDel(q); if (q !== j && d2.reise > 0 && Math.hypot(q.b.x - b.x, q.b.y - b.y) <= REGLER.reise.fri) delete d2.reise; }
        continue; }
      if (hva === 'bygg') { b.igjen = Math.max(0, b.igjen - db); if (b.igjen === 0) nyFerdig.push(b); }
      else { b.arbeid.igjen = Math.max(0, b.arbeid.igjen - db);
        if (b.arbeid.igjen === 0) { if (hva === 'oppgrader') b.nivå = (b.nivå || 1) + 1; if (hva === 'reparer') b.hp = 1; ferdigArbeid.push([b, hva]); b.arbeid = null; } }
    }
    // (R18-B) andre bygg kan også lage strøm: B.diesel (generatorhus, bærbar generator) går som aggregat, B.sol som solceller
    // (spill/leirvirkning.js setter flaggene); nettFaktor (transformatoren) ganges med strømmen fra nettet
    const klare = L.bygg.filter(virker), agg = klare.filter(b => b.type === 'aggregat' || (BYGG[b.type].diesel && BYGG[b.type].kw > 0)), sc = klare.filter(b => b.type === 'solcelle' || (BYGG[b.type].sol && BYGG[b.type].kw > 0));
    const solKW = sc.reduce((s, b) => s + effekt(b).kw, 0) * Math.max(0, Math.min(1, sol));
    // BRYTERE: et bygg som er slått av (b.av), bruker ikke strøm og virker ikke (det står i «mangler» som de uten strøm)
    const avslått = klare.filter(b => BYGG[b.type].kw < 0 && b.av);
    // (Ø1) en maskin som står (tom for råvare, ingen folk, fullt lager – api.hviler fra spill/produksjon.js), bruker ikke strøm
    const brukere = klare.filter(b => BYGG[b.type].kw < 0 && !b.av && !(api.hviler && api.hviler(L, b))).sort((a, b) => PRIORITET.indexOf(a.type) - PRIORITET.indexOf(b.type));
    const behov = brukere.reduce((s, b) => s - BYGG[b.type].kw, 0), tank = kapasitet(L);
    L.drivstoff = Math.min(L.drivstoff, tank);
    // aggregatene dekker det sola ikke klarer, så lenge det er drivstoff
    // strømnettet (spill/overlev.js: virker de første døgnene) dekker litt før aggregatene må gå
    // (Ø1) fyrkjelene gir strøm som nettet (api.maskinKW: kW fra kjelene som brenner nå, spill/produksjon.js)
    const nettKW = (api.nettKW ? api.nettKW(L) : 0) * (api.nettFaktor ? api.nettFaktor(L) || 1 : 1), maskinKW = api.maskinKW ? Math.max(0, api.maskinKW(L) || 0) : 0, nett = nettKW + maskinKW;
    // BATTERIET: overskudd fra sol og nett lader det, underskudd tappes derfra før aggregatene må gå (dt i spillminutter -> kWt)
    const batKap = klare.reduce((s, b) => s + effekt(b).kwt, 0); L.batteri = Math.max(0, Math.min(batKap, L.batteri || 0));
    const fritt = solKW + nett - behov; let batKW = 0;
    if (fritt > 0) { const inn = Math.min(fritt, batKap > 0 ? (batKap - L.batteri) * 60 / dt : 0); L.batteri += inn * dt / 60; batKW = -inn; }
    else if (fritt < 0 && L.batteri > 0) { batKW = Math.min(-fritt, L.batteri * 60 / dt); L.batteri = Math.max(0, L.batteri - batKW * dt / 60); }
    const batUt = Math.max(0, batKW);
    const aggInst = agg.reduce((s, b) => s + effekt(b).kw, 0), aggMaks = L.drivstoff > 0 ? aggInst : 0, aggKW = Math.min(aggMaks, Math.max(0, behov - solKW - nett - batUt));
    const liter = aggKW * DRIVSTOFF.literPerKWt * dt / 60; L.drivstoff = Math.max(0, L.drivstoff - liter);
    let igjen = solKW + aggKW + nett + batUt; const mangler = new Set(avslått.map(b => b.id));
    for (const b of brukere) { const k = -BYGG[b.type].kw; if (igjen + 1e-9 >= k) igjen -= k; else mangler.add(b.id); }
    return { agg: aggKW, aggMaks, aggInst, aggAntall: agg.length, batteri: L.batteri, batKap, batKW, avslått: avslått.length, nett: nettKW, maskin: maskinKW, prod: solKW + aggKW + nett + batUt, kapasitet: solKW + aggMaks + nett + batUt, behov, mangler, liter, nyFerdig, ferdigArbeid, framme, sol: solKW, kø: Math.max(0, J.length - aktive.length), aktive: aktive.length };
  }
  // Hvor mye drivstoff leiren kan ha: tankene + en liten tank i hvert aggregat
  // (drivstoffet blir liggende i tanken mens den flyttes eller er skadet, så ferdige tanker teller med full størrelse)
  const kapasitet = L => L.bygg.filter(ferdig).reduce((s, b) => s + (b.type === 'drivstofftank' ? BYGG.drivstofftank.nivå.liter[(b.nivå || 1) - 1] : 0) + (b.type === 'aggregat' || (BYGG[b.type].diesel && BYGG[b.type].kw > 0) ? DRIVSTOFF.iAggregat : 0), 0) + (api.tankEkstra ? Math.max(0, +api.tankEkstra(L) || 0) : 0);   // tankEkstra: overtatte bensinstasjoner (husfunksjon-visning.js)
  // Kjøp drivstoff: så mye som får plass, gir { liter, pris } eller { feil }
  // Selg overskudd av et materiale: gir mengden som ble solgt og pengene (REGLER.salg av innkjøpsprisen). gi(kr) legger pengene i kassa.
  function selgMateriale(L, type, mengde, gi) {
    if (!MATERIALER[type]) return { feil: 'Ukjent materiale.' };
    const m = Math.min(mengde, Math.floor((L.lager[type] || 0) * 10) / 10); if (!(m > 0)) return { feil: `Ingen ${MATERIALER[type].navn.toLowerCase()} å selge.` };
    const pris = Math.round(m * MATERIALER[type].pris * REGLER.salg); L.lager[type] = Math.max(0, (L.lager[type] || 0) - m); varer(L, type, 'solgt'); if (gi) gi(pris); return { mengde: m, pris };
  }
  function kjøpDrivstoff(L, liter, betal) {
    const plass = Math.max(0, kapasitet(L) - L.drivstoff), l = Math.min(liter, Math.floor(plass)); if (l <= 0) return { feil: 'Ingen plass til mer diesel: bygg en dieseltank (eller et aggregat).' };
    const pris = l * DRIVSTOFF.prisPerLiter; if (!betal(pris)) return { feil: `Ikke nok penger (${kroner(pris)}).` };
    L.drivstoff += l; varer(L, 'diesel', 'kjøpt'); return { liter: l, pris };
  }
  const plasser = L => L.bygg.reduce((s, b) => s + effekt(b).plasser, 0);
  const mastRekkevidde = L => L.bygg.filter(b => b.type === 'radiomast').reduce((m, b) => Math.max(m, effekt(b).rekkevidde), 0);
  const framdrift = b => (b.igjen > 0 ? (b.totalt ? Math.max(0, Math.min(1, 1 - b.igjen / b.totalt)) : 1) : b.arbeid ? Math.max(0, Math.min(1, 1 - b.arbeid.igjen / b.arbeid.totalt)) : 1);
  // hardt mellomrom før «mill.» og «kr», så «kr» aldri står alene på ny linje (gjennomspillingen 19. nov)
  function kroner(n) { const nf = (v, d) => v.toLocaleString('nb-NO', { maximumFractionDigits: d }); return Math.abs(n) >= 1e6 ? nf(n / 1e6, 1) + '\u00a0mill.\u00a0kr' : nf(Math.round(n), 0) + '\u00a0kr'; }
  const tilJSON = L => JSON.stringify(L);
  // Leser lagringen (versjon 1 fra K2 gjøres om: nivå 1, helt, tomt lager)
  function fraJSON(t) {
    try { const L = JSON.parse(t); if (!L || !(L.versjon === 1 || L.versjon === 2) || !Array.isArray(L.bygg)) return null;
      const n = { ...ny(), ...L, versjon: 2 }; n.lager = { ...ny().lager, ...(L.lager || {}) };
      n.bygg = L.bygg.filter(b => BYGG[b.type]).map(b => ({ nivå: 1, hp: 1, nr: b.id, arbeid: null, mat: {}, ...b }));
      n.plan = Array.isArray(L.plan) ? L.plan.filter(a => BYGG[a.type]) : []; n.nestePlan = Math.max(n.nestePlan || 1, ...n.plan.map(a => a.pid + 1));
      n.nesteJobb = Math.max(n.nesteJobb || 1, ...n.bygg.map(b => (b.nr || 0) + 1), ...n.bygg.map(b => (b.arbeid ? b.arbeid.nr + 1 : 1)));
      return n; } catch (e) { return null; }
  }
  // Slå et bygg som bruker strøm av eller på. Gir den nye tilstanden (true = av), eller null når bygget ikke bruker strøm.
  function bryter(L, id, av) { const b = finn(L, id); if (!b || !(BYGG[b.type].kw < 0)) return null; b.av = av === undefined ? !b.av : !!av; if (!b.av) delete b.av; return !!b.av; }
  // Hvor lenge dieselen rekker med dagens forbruk i aggregatene (spilltimer), eller Infinity
  const dieselTimer = (L, aggKW) => (aggKW > 0 ? L.drivstoff / (aggKW * DRIVSTOFF.literPerKWt) : Infinity);
  // DIESELPROGNOSEN (runde 6, kritikken 19. nov: dagsrapporten sa «rekker ca. 5,4 døgn» mens Lager samtidig sa «Rekker 14 døgn» – to
  // ulike regnestykker). Nå én beregning som brukes overalt (dagsrapporten, Lager, varselbrikkene): det tanken faktisk har sunket per
  // spilltime de siste 24 spilltimene (aggregatene og fyringen, også om natta når sola ikke hjelper). Før det finnes tre hele timer med
  // målinger, brukes forbruket akkurat nå. L.dieselLogg = { l: [liter i hver av de 24 siste spilltimene], h: timen nå, n: hele timer målt }.
  function dieselMål(L, liter, tidMin) {
    const h = Math.floor(tidMin / 60); let D = L.dieselLogg;
    // ny logg første gang, når tiden har gått bakover (et eldre lagret spill) eller når det er gått mer enn to døgn uten målinger
    if (!D || !Array.isArray(D.l) || D.l.length !== 24 || !(h >= D.h) || h - D.h > 48) D = L.dieselLogg = { l: new Array(24).fill(0), h, n: 0 };
    while (D.h < h) { D.h++; D.l[D.h % 24] = 0; D.n = Math.min(23, D.n + 1); }
    if (liter > 0) D.l[h % 24] += liter;
    return D;
  }
  // Det leiren høyst kan ha BRUKT på dt spillminutter (aggregatene på fullt + fyringen, med god margin). Synker tanken mer enn dette i ett
  // steg, er resten solgt, byttet bort eller stjålet – det er ikke forbruk og skal ikke inn i prognosen (19. des: 400 l solgt til
  // handelsmannen ga «rekker ca. 0,2 døgn» med et forbruk på 7 l i døgnet). FYRING_TAK liter per spilltime er Claudes tall.
  const FYRING_TAK = 10;
  const dieselTak = (aggInstKW, dt) => ((Math.max(0, aggInstKW || 0) * DRIVSTOFF.literPerKWt + FYRING_TAK) * Math.max(0, dt || 0) / 60) * 1.5;
  const dieselBrukt = (sank, aggInstKW, dt) => Math.max(0, Math.min(sank || 0, dieselTak(aggInstKW, dt)));
  // Gir { timer (Infinity når ingenting brukes), perDøgn (liter), målt (true = snittet av målingene) }. nåLiterTime: forbruket akkurat nå.
  function dieselRekker(L, nåLiterTime = 0) {
    const D = L.dieselLogg, d = Math.max(0, L.drivstoff || 0); let perTime = Math.max(0, nåLiterTime || 0), målt = false;
    if (D && Array.isArray(D.l) && D.n >= 3) { let s = 0; for (let k = 1; k <= D.n; k++) s += D.l[((D.h - k) % 24 + 24) % 24]; perTime = s / D.n; målt = true; }
    return { timer: perTime > 1e-6 ? d / perTime : Infinity, perDøgn: perTime * 24, målt };
  }
  // DELEGERE (brukeren 16. nov): sett en jobb først i køen – byggelagene tar den først. Gir false når bygget ikke har noen jobb.
  function prioriter(L, id) { const J = jobber(L), j = J.find(q => q.b.id === id); if (!j) return false; let nr = Math.min(...J.map(q => q.nr)) - 1; if (nr === 0) nr = -1;   // (0 leses som «ikke satt» i jobber())
    if (j.hva === 'bygg') j.b.nr = nr; else j.b.arbeid.nr = nr; return true; }
  // Avstanden fra (x, y) til nærmeste egne veg (ferdig hvis bareFerdig), eller Infinity. påVeg: innen halve bredden + en halv meter.
  function vegAvstand(L, x, y, bareFerdig = true) { let best = Infinity;
    for (const g of L.bygg) { const B = BYGG[g.type]; if (!B.veg || !g.punkter || (bareFerdig && !ferdig(g))) continue; const P = g.punkter;
      for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), d = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (d < best) best = d; } }
    return best; }
  const påVeg = (L, x, y) => vegAvstand(L, x, y) <= BYGG.veg.bredde / 2 + .5;
  // Legger materialer fra verden (hogst, riving) i lageret, så langt lagerplassen rekker. Gir det som ble lagt inn.
  function leggInn(L, type, mengde) {
    if (!MATERIALER[type] || !(mengde > 0)) return 0;
    const m = Math.max(0, Math.min(mengde, lagerplass(L) - (L.lager[type] || 0))); L.lager[type] = (L.lager[type] || 0) + m; if (m > 0) varer(L, type, 'lagt inn'); return m;
  }
  // VARER MED PLASS (G4, 28. nov, docs/plan-selskap-okonomi.md 13.2 – spill/varelager.js): hver vare ligger i enheter med plass (hauger,
  // paller, fat) i lagerbyggene eller ute. Tallet i L.lager er fortsatt fasiten; hver endring her meldes til varelageret (api.varer, satt av
  // Varelager.koble), som legger til eller tar bort enheter så summen alltid stemmer. Uten varelageret (testene for leir.js) som før.
  function varer(L, type, grunn) { if (api.varer) try { api.varer(L, type, grunn); } catch (e) { /* varelageret skal aldri stoppe leiren */ } }
  // Tar ut inntil mengde av en vare (bruk, salg, frakt): gir det som ble tatt ut. Går gjennom varelageret som leggInn.
  function uttak(L, type, mengde, grunn) {
    if (!MATERIALER[type] || !(mengde > 0)) return 0;
    const m = Math.min(mengde, L.lager[type] || 0); if (!(m > 0)) return 0; L.lager[type] = Math.max(0, (L.lager[type] || 0) - m); varer(L, type, grunn || 'brukt'); return m;
  }
  // (R3-løkka 26. nov, kritikken: «Bålplassen fikk ‹skrå grunn: 4 m grunnmur›, og i 3D står bålet oppå en svart blokk høyere enn en mann»)
  // Små og åpne ting har ingen grunnmur – de FØLGER BAKKEN: de står i bakkens høyde midt under seg (som før grunnmuren kom), og
  // grunn() gir forskjell 0 for dem. Lista er Claudes forslag; et bygg kan også ha bakke: true i BYGG.
  const FØLGER_BAKKEN = new Set(['bålplass', 'flaggstang', 'flaggrekke', 'skilt', 'sandsekkvoll', 'gassflasker', 'jerrykanner', 'skytebane', 'hinderløype', 'parkering', 'kameramast']);
  const følgerBakken = type => !!(type && (FØLGER_BAKKEN.has(type) || (BYGG[type] && BYGG[type].bakke)));
  function grunn(b, høyde) {
    if (b && følgerBakken(b.type)) { let m = høyde(b.x, b.y); if (m === null || m === undefined || m !== m) { const z = hjørner(b).map(([x, y]) => høyde(x, y)).filter(v => v !== null && v !== undefined && v === v); m = z.length ? z.reduce((a, v) => a + v, 0) / z.length : 0; }
      return { topp: m, bunn: m, forskjell: 0, bakke: true }; }
    const z = [...hjørner(b), [b.x, b.y]].map(([x, y]) => høyde(x, y)).filter(v => v !== null && v !== undefined && v === v); if (!z.length) return { topp: 0, bunn: 0, forskjell: 0 }; const topp = Math.max(...z), bunn = Math.min(...z); return { topp, bunn, forskjell: topp - bunn }; }
  // (runde 12, kritiker F: materialene til brakka kostet 974 195 kr i banneret, 974 293 kr i byggemenyen og 975 000 kr i loggen) –
  // ÉN regel for det som må kjøpes: det som mangler på lageret, rundet OPP til 0,1 (slik kjøpMateriale selger), og prisen er summen av
  // det kjøpMateriale tar for hvert av dem. Prisen flytter seg da bare når lageret får (eller mister) en hel tidel.
  function manglerMat(L, mat) { const ut = {}; for (const [k, v] of Object.entries(mat || {})) { const m = Math.ceil(Math.max(0, (+v || 0) - ((L && L.lager && L.lager[k]) || 0)) * 10 - 1e-6) / 10; if (m > 0 && MATERIALER[k]) ut[k] = m; } return ut; }
  function manglerPris(L, mat) { return Object.entries(manglerMat(L, mat)).reduce((s, [k, m]) => s + Math.round(m * MATERIALER[k].pris), 0); }
  const api = { hviler: null, maskinKW: null, tankEkstra: null, kanByggeEkstra: null, varer: null, uttak, vedlikehold, manglerMat, manglerPris, grunn, følgerBakken, FØLGER_BAKKEN, hjørner, bryter, dieselTimer, dieselMål, dieselRekker, dieselTak, dieselBrukt, prioriter, vegAvstand, påVeg, påKartveg, VEGBREDDE, leggInn, BYGG, MATERIALER, GRUNNLAGER, PRIORITET, DRIVSTOFF, REGLER, ny, kostnad, hjørner, overlapper, kanBygge, bygg, riv, flytt, oppgrader, oppgraderKostnad, maksNivå,
    skade, skad, reise, reiseFor, reiseTekst, tidTekst, kmTekst, reparer, reparerKostnad, festTilGjerde, gjerdeLedd, gjerdePunkter, ferdig, virker, effekt, framdrift, steg, jobber, byggelag, kapasitet, kjøpDrivstoff, kjøpMateriale, selgMateriale, lagerplass,
    PRISDEL, harMat, manglerTekst, plasser, mastRekkevidde, lengde, finn, kroner, tilJSON, fraJSON, BRATT, bratt, brattGrense, snapp, planFinn, planLegg, planFlytt, planFjern, planKostnad, byggPlan, tilMal, fraMal, planMal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else rot.Leir = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
