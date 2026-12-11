/* OVERTAK – ta over et hus i kartet (fase B7 i docs/plan-selskap-okonomi.md, kapittel 5.4 «Ta over et hus»; 28. nov, ut5-kampvegger).
 * Regler uten DOM (Node: require('./overtak'); nettleser: window.Overtak). Visningen: spill/husvern-visning.js (huspanelet,
 * plantegningen, kartet, Leir.plasser og lagerplassen).
 *  - Et hus innen REGLER.maksAvstand fra leiren kan tas over og brukes som utpost, lager, verksted eller kaserne.
 *  - Sengene i modellen (seng, køyeseng, dobbeltseng, sykeseng) teller som plasser i leiren; som kaserne også madrasser på gulvet.
 *  - Rom merket lager (lager, bod, garasje, kjeller …) gir lagerplass som rommene i byggesettet (m³ per m²); brukt som lager teller alle rom.
 *  - Endringene i huset (riving, nye åpninger, barrikader) går som før gjennom husendring – modellen regnes ut på nytt med dem.
 * Lagring i visningen: localStorage «riksbrudd-overtak» = { v: 1, leir: 'x,y', hus: { [husnr]: { bruk, tid, senger, lager, navn } } } per leir.
 * Alle tallene her er Claudes forslag (REGLER).
 */
(function (rot) {
  'use strict';
  const REGLER = {
    // så langt fra leirens midte et hus kan tas over (meter; samme som hogst og riving)
    maksAvstand: 3000,
    // senger per møbel
    seng: { seng: 1, sykeseng: 1, dobbeltseng: 2, køyeseng: 2 },
    // som kaserne: madrasser på gulvet, én per så mange m² i rom uten senger (ikke bad, kjøkken, gang, trapperom)
    // (ut8-kr-penger, Jonas: «Kaserne ga 25 senger gratis») 8 -> 12 m²: madrassene må fraktes dit og det trengs plass til utstyret
    kaserneM2: 12,
    // lagerplass per m² gulv: i rom merket lager, og i alle rom når huset brukes som lager (som byggesettets lagerrom: 0,6)
    lagerM2: .6,
    // høyst så mye per hus (et stort bygg skal ikke gi hele leirens lager)
    // (ut8-kr-penger) maksSenger 40 -> 24
    maksSenger: 24, maksLager: 300, maksLagerAnnet: 100,   // (Ingrid r5 #16) utpost/verksted/kaserne: høyst 100 m³ (Claudes forslag)
    // (11. des, Ingrid r3 #12: et sykehus på 6 × 2 600 m² ga 24 senger som kaserne, like mye som et lite hus) som kaserne vokser taket med
    // gulvarealet: én seng per så mange m² gulv i alt, høyst maksKaserne. Claudes forslag.
    kaserneStor: 40, maksKaserne: 120,
    // ISTANDSETTING (ut8-kr-penger, Jonas Bakke: «"Ta over huset som: Kaserne" ga 25 senger og 99,6 m³ lager gratis, mens en brakke koster
    // 5 mill. for 8 senger»). Et overtatt hus må settes i stand: vinduer tettes, madrasser, ovner og hyller fraktes dit, og det må vaskes og
    // repareres. Prisen etter det huset gir: fast + per seng + per m³ lager; tiden likedan (spilltimer). Bytter dere bruk, betales bare
    // det nye (flere senger eller mer lager enn før). Claudes forslag: en kaserne med 16 senger og 100 m³ koster ca. 3,2 mill. og 9 timer
    // (en brakke: 5 mill. for 8 senger) – billigere per seng enn å bygge, men ikke gratis.
    istand: { fast: 200000, perSeng: 150000, perM3: 6000, timerFast: 2, timerPerSeng: .3, timerPerM3: .02 },
  };
  const BRUK = {
    utpost: { navn: 'Utpost', tekst: 'et sted å holde og forsvare – sengene teller i leiren' },
    lager: { navn: 'Lager', tekst: 'alle rommene er lagerplass' },
    verksted: { navn: 'Verksted', tekst: 'sengene og lagerrommene teller; verkstedet er et sted å bygge om' },
    kaserne: { navn: 'Kaserne', tekst: 'senger og madrasser i alle rommene' },
  };
  const LAGERROM = /lager|bod|garasje|kjeller|tilflukt|fyrrom|loft|låve|uthus/;
  const IKKE_SOVE = /bad|vask|dusj|toalett|kjøkken|gang|trapp|fyrrom|wc/;
  const brukbar = e => e && e.tilstand !== 'revet' && !e.stengt;
  const dekkeHelt = (e, r) => { const f = e.dekke && e.dekke.felt ? e.dekke.felt.find(q => q.rom === r.id) : null; return !f || (f.tilstand !== 'revet' && f.tilstand !== 'rast'); };
  // sengene i huset (bare hele møbler i etasjer som står)
  // tak (valgfritt) = { senger, lager }: større tak for hotell og lagerbygg (Husfunksjon.maks)
  function senger(m, bruk, tak) {
    if (!m || !m.etasjer) return 0; let n = 0, madrass = 0;
    for (const e of m.etasjer) { if (!brukbar(e)) continue;
      for (const q of e.møbler || []) if (q.tilstand === 'hel' && REGLER.seng[q.type]) n += REGLER.seng[q.type];
      if (bruk === 'kaserne') for (const r of e.rom || []) { if (!dekkeHelt(e, r) || IKKE_SOVE.test(r.rolle || '')) continue;
        const harSeng = (e.møbler || []).some(q => q.tilstand === 'hel' && REGLER.seng[q.type] && inni(r.P, q.x, q.y)); if (!harSeng) madrass += Math.floor((r.areal || 0) / REGLER.kaserneM2); } }
    let grense = (tak && tak.senger) || REGLER.maksSenger;
    if (bruk === 'kaserne') { let A = 0; for (const e of m.etasjer) { if (!brukbar(e)) continue; for (const r of e.rom || []) if (dekkeHelt(e, r)) A += r.areal || 0; }
      grense = Math.max(grense, Math.min(REGLER.maksKaserne, Math.floor(A / REGLER.kaserneStor))); }
    return Math.min(grense, n + madrass);
  }
  // lagerplass (m³) i huset
  function lager(m, bruk, tak) {
    if (!m || !m.etasjer) return 0; let A = 0;
    for (const e of m.etasjer) { if (!brukbar(e)) continue; for (const r of e.rom || []) { if (!dekkeHelt(e, r)) continue; if (bruk === 'lager' || LAGERROM.test(r.rolle || '') || (e.kjeller && bruk !== 'kaserne')) A += r.areal || 0; } }
    // (11. des, Ingrid r5 #16: utpost, lager og verksted ga samme 300 m³ i en stor barnehage) – bare «lager» får hele taket; ellers maksLagerAnnet
    return Math.min((tak && tak.lager) || (bruk === 'lager' ? REGLER.maksLager : REGLER.maksLagerAnnet), Math.round(A * REGLER.lagerM2 * 10) / 10);
  }
  function inni(P, x, y) { if (!P) return false; let inn = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) inn = !inn; return inn; }
  // kan huset tas over? avstand = meter fra leiren
  function kanTaOver(avstand, o = {}) {
    if (o.revet) return { ok: false, feil: 'Huset er revet.' };
    if (o.alt) return { ok: false, feil: 'Huset er alt en del av leiren.' };
    if (!(avstand <= REGLER.maksAvstand)) return { ok: false, feil: `Huset er for langt fra leiren (${(avstand / 1000).toFixed(1).replace('.', ',')} km – høyst ${REGLER.maksAvstand / 1000} km).` };
    return { ok: true };
  }
  // hva det koster å sette huset i stand for en bruk: K = { senger, lager } som huset gir; betalt = det som alt er satt i stand (eller null
  // for et nytt overtak). Gir { kr, timer, senger, lager } – senger/lager = det nye som må settes i stand
  function istandsetting(K, betalt) {
    const I = REGLER.istand, s = Math.max(0, (+K.senger || 0) - (betalt ? +betalt.senger || 0 : 0)), l = Math.max(0, (+K.lager || 0) - (betalt ? +betalt.lager || 0 : 0));
    if (betalt && !s && !l) return { kr: 0, timer: 0, senger: 0, lager: 0 };
    const kr = Math.round(((betalt ? 0 : I.fast) + s * I.perSeng + l * I.perM3) / 10000) * 10000;
    const timer = Math.round(((betalt ? 0 : I.timerFast) + s * I.timerPerSeng + l * I.timerPerM3) * 2) / 2;
    return { kr, timer, senger: s, lager: Math.round(l * 10) / 10 };
  }
  // summen for alle overtatte hus: { senger, lager, antall, iArbeid }. nå (spillminutter, valgfri): et hus som settes i stand (h.klar > nå),
  // teller ikke ennå (iArbeid = antallet)
  function sum(hus, nå) { const u = { senger: 0, lager: 0, antall: 0, iArbeid: 0 }; for (const k of Object.keys(hus || {})) { const h = hus[k]; if (!h) continue; u.antall++;
    if (Number.isFinite(nå) && Number.isFinite(+h.klar) && +h.klar > nå) { u.iArbeid++; continue; } u.senger += +h.senger || 0; u.lager += +h.lager || 0; } u.lager = Math.round(u.lager * 10) / 10; return u; }
  function nyLogg(leir) { return { v: 1, leir: leir || '', hus: {} }; }
  function lesLogg(tekst, leir) { try { const d = JSON.parse(tekst || 'null'); if (d && d.v === 1 && d.leir === (leir || '') && d.hus && typeof d.hus === 'object') return d; } catch (e) { /* ødelagt: start på nytt */ } return nyLogg(leir); }
  const api = { REGLER, BRUK, senger, lager, kanTaOver, sum, nyLogg, lesLogg, istandsetting };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else rot.Overtak = api;
})(typeof window !== 'undefined' ? window : globalThis);
