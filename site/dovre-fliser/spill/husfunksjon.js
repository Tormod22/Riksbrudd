/* HUSFUNKSJON – et hus du tar over, gjør nytte etter hva slags bygg det er (11. des 2026; brukeren ville ha flere bygningstyper fra
 * kartdataene, og Norge ble bygget på nytt med typen fra Matrikkelen – se docs/kartdata-bygg.md). Regler uten DOM
 * (Node: require('./husfunksjon'); nettleser: window.Husfunksjon; test: pipeline/fliser/test_husfunksjon.js).
 * Visningen (krokene i spillet): spill/husfunksjon-visning.js. Huset tas over som før (overtak.js, husvern-visning.js: utpost, lager,
 * verksted, kaserne); funksjonen kommer i tillegg når huset er satt i stand, og koster litt mer å sette i stand (utstyr, reparasjon).
 *
 *   FUNKSJON[navn]  { navn, tekst, koder, ... virkningen }
 *   av(mt)          funksjonen til matrikkelkoden (navnet i FUNKSJON) eller null
 *   samlet(liste)   summen av funksjonene som virker: liste = [{ f, x, y, mt, lokal }] (lokal = bare virkningen på stedet) -> { kw, vann, fangevakt, moral, helse, mat, diesel,
 *                   leging: [{ x, y, r, hp }], slokk: [{ x, y, r, p }], ser: [{ x, y, r }], vern: [{ x, y, r, f }] }
 *   maks(mt)        { senger, lager } – større tak for hotell (senger) og lagerbygg (lager); null = vanlig tak
 *   tillegg(mt)     ekstra kroner og timer for å sette i stand funksjonen
 *   tekst(mt)       én linje til panelet: «Sykestue: leger sårede soldater …» (tom uten funksjon)
 * Alle tallene er Claudes forslag.
 */
(function (rot) {
  'use strict';
  const fra = (a, b) => { const u = []; for (let k = a; k <= b; k++) u.push(k); return u; };
  const FUNKSJON = {
    // helse: sårede i egne lag innen r m får igjen helse (hp per spilltime per mann); gjengen blir friskere (helseTillegg i Folk)
    helse: { navn: 'Sykestue', koder: [151, 721, 722, 729, 731, 732, 739], r: 150, hp: .18, helse: 2, kr: 1.2e6, timer: 3,
      tekst: 'leger sårede soldater i lag innen 150 m og gjør gjengen friskere' },
    sykehus: { navn: 'Sykehus', koder: [719, 723], r: 250, hp: .3, helse: 4, kr: 2.5e6, timer: 6,
      tekst: 'leger sårede soldater i lag innen 250 m raskt og gjør gjengen friskere' },
    // brann: slokker brannruter innen r m (sjansen p per rute per 10 spillminutter)
    brann: { navn: 'Brannstasjon', koder: [822], r: 2500, p: .45, kr: 1.5e6, timer: 3,
      tekst: 'brannmannskap slokker brann innen 2,5 km' },
    // arrest: fangene rømmer sjeldnere (som så mange ekstra fangevakter)
    arrest: { navn: 'Arrest', koder: [819, 821], fangevakt: 4, kr: .6e6, timer: 2,
      tekst: 'cellene holder på fangene – de rømmer sjelden' },
    // vann: leiren har vann når vannverket i bygda har sviktet (som en brønn)
    vann: { navn: 'Vannverk', koder: [216], vann: true, kr: 2e6, timer: 5,
      tekst: 'pumpene går igjen: leiren har vann selv når vannverket i bygda svikter' },
    // kraft: strøm fra nettet til leiren (kW) – også etter at strømnettet har sviktet
    kraft: { navn: 'Kraftstasjon', koder: [221], kw: 30, kr: 4e6, timer: 8,
      tekst: 'turbinene går: 30 kW strøm til leiren' },
    trafo: { navn: 'Transformatorstasjon', koder: [223, 229], kw: 10, kr: 1.5e6, timer: 4,
      tekst: 'kobler leiren til det som er igjen av nettet: 10 kW strøm' },
    // tilflukt: folk søker dekning ved angrep (moral), lag inntil rommet tar mindre skade
    tilflukt: { navn: 'Tilfluktsrom', koder: [825, 829], moral: 5, r: 40, vern: .4, kr: .5e6, timer: 2,
      tekst: 'folk vet hvor de kan søke dekning (moral +5); lag ved rommet tar 60 % mindre skade' },
    // utkikk: ser fiender innen r m fra bygget (radarstasjon, fyr, telebygg)
    radar: { navn: 'Radar', koder: [824], r: 6000, kr: 3e6, timer: 6, tekst: 'radaren ser fiender innen 6 km' },
    utkikk: { navn: 'Utkikk', koder: [823, 429], r: 2500, kr: .8e6, timer: 2, tekst: 'utkikken ser fiender innen 2,5 km' },
    // drivstoff: plass til mer diesel i leiren (tankene under bensinstasjonen)
    drivstoff: { navn: 'Drivstofflager', koder: [323], diesel: 4000, kr: 1e6, timer: 3,
      tekst: 'tankene under stasjonen: plass til 4000 l mer diesel' },
    // kjøl: mindre matsvinn (matFaktor i Folk)
    kjøl: { navn: 'Kjølelager', koder: [232], mat: .85, kr: 1.2e6, timer: 3, tekst: 'kjølerommene: 15 % mindre matsvinn' },
    // samling: et sted å samles (moral)
    samling: { navn: 'Samlingssted', koder: [662, 669, 671, 672, 679], moral: 3, kr: .3e6, timer: 1,
      tekst: 'et sted å samles: moral +3' },
    // (11. des) ting i kartet som ikke er bygg (laget «punkt» fra OpenStreetMap, spill/punkter.js): koder er tomme, de kobles med punktnummeret
    mast: { navn: 'Mast', koder: [], radio: 10000, kr: 1e6, timer: 3, tekst: 'antennene på masta: feltradioene når 10 km lenger' },
    vindturbin: { navn: 'Vindturbin', koder: [], kw: 20, kr: 2e6, timer: 6, tekst: 'turbinen settes i gang igjen: 20 kW strøm til leiren' },
    vanntårn: { navn: 'Vanntårn', koder: [], vann: true, kr: .8e6, timer: 2, tekst: 'vann til leiren når vannverket i bygda svikter' },
    bunker: { navn: 'Bunker', koder: [], r: 20, vern: .25, tekst: 'lag som står ved bunkeren, tar bare en firedel av skaden' },
  };
  const KODE = {};
  for (const [n, F] of Object.entries(FUNKSJON)) for (const k of F.koder) KODE[k] = n;
  const av = mt => KODE[+mt || 0] || null;
  // større tak for hus som er laget for mange folk eller mye varer (overtak.js REGLER.maksSenger 24 / maksLager 300)
  function maks(mt) {
    const k = +mt || 0; if (!k) return null;
    // (11. des, kritikken: hotellet ga 0 senger som utpost) hoteller og institusjoner er fulle av rom: minst så mange senger uansett bruk
    // (ikke som lager); en bensinstasjon har bare et lite personalrom. Claudes forslag.
    if (k >= 511 && k <= 529) return { senger: 48, minst: 24 };
    if (k === 152 || k === 193) return { senger: 36, minst: 16 };
    if (k === 323) return { senger: 4 };
    if (k === 321 || k === 231 || k === 239 || k === 415 || k === 416 || k === 431) return { lager: 700 };
    return null;
  }
  function tillegg(mt) { const F = FUNKSJON[av(mt)]; return F ? { kr: F.kr || 0, timer: F.timer || 0 } : { kr: 0, timer: 0 }; }
  function tekst(mt) { const F = FUNKSJON[av(mt)]; return F ? `${F.navn}: ${F.tekst}` : ''; }
  // summen av funksjonene som virker
  function samlet(liste) {
    const u = { kw: 0, vann: false, fangevakt: 0, moral: 0, helse: 0, mat: 1, diesel: 0, radio: 0, leging: [], slokk: [], ser: [], vern: [] };
    const brukt = new Set();
    for (const q of liste || []) { const F = FUNKSJON[q.f]; if (!F) continue;
      // lokal: et bygg i et tettsted dere holder (spill/viktigebygg.js) – bare virkningen på stedet (leging, slokking, syn, vern),
      // ikke strøm, vann, diesel eller det som gjelder hele gjengen
      if (F.kw && !q.lokal) u.kw += F.kw;
      if (F.vann && !q.lokal) u.vann = true;
      if (F.diesel && !q.lokal) u.diesel += F.diesel;
      if (F.radio && !q.lokal) u.radio = Math.max(u.radio, F.radio);   // meter; bare den beste masta
      // det som gjelder hele gjengen, teller én gang per slag (to samlingssteder gir ikke dobbel moral)
      if (!brukt.has(q.f) && !q.lokal) { brukt.add(q.f); if (F.fangevakt) u.fangevakt += F.fangevakt; if (F.moral) u.moral += F.moral; if (F.helse) u.helse += F.helse; if (F.mat) u.mat *= F.mat; }
      if (F.hp) u.leging.push({ x: q.x, y: q.y, r: F.r, hp: F.hp });
      if (F.p) u.slokk.push({ x: q.x, y: q.y, r: F.r, p: F.p });
      if (q.f === 'radar' || q.f === 'utkikk') u.ser.push({ x: q.x, y: q.y, r: F.r });
      if (F.vern) u.vern.push({ x: q.x, y: q.y, r: F.r, f: F.vern });
    }
    u.moral = Math.min(10, u.moral); u.helse = Math.min(6, u.helse);
    return u;
  }
  // leging av én mann: hp (0–1) etter dt spillminutter med rate hp per time
  const leg = (hp, rate, dt) => Math.min(1, hp + rate * dt / 60);
  // sjansen for å slokke en rute etter dt spillminutter (p per 10 min)
  const slokkSjanse = (p, dt) => 1 - Math.pow(1 - Math.min(.95, p), dt / 10);
  // Bygg uten kode fra Matrikkelen (OpenStreetMap-omriss uten bygningspunkt inni, 11. des: Levanger sykehus) får koden fra byggtypen
  // i OpenStreetMap: 13 sykehus, 15 sykehjem, 16 legevakt (bygninger.py). Ellers 0.
  const TYPE_KODE = { 13: 719, 15: 721, 16: 731 };
  const fraType = t => TYPE_KODE[+t] || 0;
  const api = { FUNKSJON, KODE, TYPE_KODE, av, maks, tillegg, tekst, samlet, leg, slokkSjanse, fraType };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else rot.Husfunksjon = api;
})(typeof window !== 'undefined' ? window : globalThis);
