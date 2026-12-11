/* PUNKTER I KARTET – ting som ikke er bygg (11. des 2026; brukeren: «enda mer ting … som kan legges inn»). Byggjobben
 * (pipeline/fliser/bygninger.py, spesialpunkt()) legger dem i laget «punkt» i hus-flisene (z13) fra OpenStreetMap (ODbL):
 * p 2 radio-/telemast eller tårn, 3 vindturbin, 4 bunker, 5 vanntårn, 6 fjellhytte, 7 campingplass, 8 skytebane, 9 gruve eller stoll
 * (p 1 er bensinstasjonene, som før). Regler uten DOM (Node: require; test: pipeline/fliser/test_punkter.js); visningen er
 * spill/punkter-visning.js (panel, «Ta i bruk», trening, kroker) og spill/punkter3d.js (modellene i 3D).
 *   TYPER[p]        { navn, tekst, funksjon (navnet i Husfunksjon.FUNKSJON, når den kan tas i bruk), trening, lokal }
 *   nøkkel(q)       fast nøkkel for et punkt ('p:x:y' i hele meter)
 *   kanTaIBruk(q, avstand, brukt)  { ok } eller { ok: false, feil }
 *   trening(erf, dt) erfaringen etter dt spillminutter på skytebanen (taket TRENING.maks)
 * Alle tallene er Claudes forslag.
 */
(function (rot) {
  'use strict';
  const TYPER = {
    2: { navn: 'Mast', best: 'Masta', lang: 'Radio- eller telemast', funksjon: 'mast', tekst: 'kan tas i bruk: feltradioene når 10 km lenger' },
    3: { navn: 'Vindturbin', best: 'Vindturbinen', lang: 'Vindturbin', funksjon: 'vindturbin', tekst: 'kan settes i gang igjen: 20 kW strøm til leiren' },
    4: { navn: 'Bunker', lang: 'Bunker', lokal: 'bunker', tekst: 'lag som står ved bunkeren, tar bare en firedel av skaden' },
    5: { navn: 'Vanntårn', best: 'Vanntårnet', lang: 'Vanntårn', funksjon: 'vanntårn', tekst: 'kan tas i bruk: vann til leiren når vannverket svikter' },
    6: { navn: 'Fjellhytte', lang: 'Fjellhytte', tekst: 'ly i fjellet – gå inn og let, eller hvil der' },
    7: { navn: 'Campingplass', lang: 'Campingplass', let: { kl: 'hytte', areal: 400 }, tekst: 'hytter og vogner – et lag innen 80 m kan lete gjennom dem (én gang)' },
    8: { navn: 'Skytebane', lang: 'Skytebane', trening: true, tekst: 'lag som står her, trener og blir erfarne fortere' },
    9: { navn: 'Gruve', lang: 'Gruve eller stoll', lokal: 'bunker', let: { kl: 'industri', areal: 150 }, tekst: 'gamle gruveganger: lag som står i åpningen, tar bare en firedel av skaden, og et lag innen 80 m kan lete etter verktøy og diesel (én gang)' },
  };
  const REGLER = { maksAvstand: 3000, maksTurbiner: 4, treningR: 150, letR: 80 };
  // skytebanen: erfaring (minutter i kamp, se formasjon.js) per spillminutt på banen, opp til «veteran» (120) – aldri elite
  const TRENING = { perMin: .25, maks: 120 };
  const nøkkel = q => `${q.p}:${Math.round(q.x)}:${Math.round(q.y)}`;
  // fast tall per punkt (frøet til funnet: samme sted gir samme funn)
  const tall = k => { let h = 2166136261; for (const c of String(k)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  // kan et lag lete her? { ok } eller { ok: false, feil }; avstand = nærmeste egne lag (meter), lett = punktet er gjennomsøkt
  function kanLete(q, avstand, lett) { const T = TYPER[q && q.p]; if (!T || !T.let) return { ok: false, feil: 'Her er det ingenting å lete i.' };
    if (lett) return { ok: false, feil: 'Dere har alt lett gjennom stedet.' };
    if (!(avstand <= REGLER.letR)) return { ok: false, feil: `Et eget lag må stå innen ${REGLER.letR} m (nærmeste er ${Number.isFinite(avstand) ? (avstand < 1000 ? Math.round(avstand) + ' m' : (avstand / 1000).toFixed(1).replace('.', ',') + ' km') + ' unna' : 'langt unna'}).` };
    return { ok: true }; }
  function kanTaIBruk(q, avstand, brukt) {
    const T = TYPER[q && q.p]; if (!T || !T.funksjon) return { ok: false, feil: 'Dette kan ikke tas i bruk.' };
    if ((brukt || {})[nøkkel(q)]) return { ok: false, feil: `${T.best || T.navn} er alt i bruk.` };
    if (!(avstand <= REGLER.maksAvstand)) return { ok: false, feil: `For langt fra leiren (${(avstand / 1000).toFixed(1).replace('.', ',')} km – høyst ${REGLER.maksAvstand / 1000} km).` };
    if (q.p === 3 && Object.values(brukt || {}).filter(b => b.p === 3).length >= REGLER.maksTurbiner) return { ok: false, feil: `Leiren kan bare koble til ${REGLER.maksTurbiner} vindturbiner.` };
    return { ok: true };
  }
  const trening = (erf, dt) => { const e = +erf || 0; return e >= TRENING.maks ? e : Math.min(TRENING.maks, e + TRENING.perMin * dt); };
  function nyLogg(leir) { return { v: 1, leir: leir || '', brukt: {} }; }
  function lesLogg(tekst, leir) { try { const d = JSON.parse(tekst || 'null'); if (d && d.v === 1 && d.leir === (leir || '') && d.brukt && typeof d.brukt === 'object') return d; } catch (e) { /* start på nytt */ } return nyLogg(leir); }
  const api = { TYPER, REGLER, TRENING, nøkkel, tall, kanTaIBruk, kanLete, trening, nyLogg, lesLogg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else rot.Punkter = api;
})(typeof window !== 'undefined' ? window : globalThis);
