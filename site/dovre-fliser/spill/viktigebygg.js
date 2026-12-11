// VIKTIGE BYGG I TETTSTEDENE (11. des 2026): krigskartet sier hvilke bygg med funksjon et tettsted har (sykehus, brannstasjon,
// politistasjon, vannverk, kraftstasjon, tilfluktsrom …) – fra bygningstypen i Matrikkelen. Bygg med funksjon kan tas over når leiren
// er innen 3 km (spill/husfunksjon.js). Reglene øverst (Node: require; test i test_husfunksjon.js), visningen nederst (nettleser).
//   oppsummer(koder) -> { tekst: 'Brannstasjon, Politistasjon, Sykehjem ×3', antall }   (koder = matrikkelkodene i stedet)
(function (rot) {
  'use strict';
  const HF = () => rot.Husfunksjon || (typeof require === 'function' ? require('./husfunksjon.js') : null);
  const BT = () => rot.Bygningstype || (typeof require === 'function' ? require('./bygningstype.js') : null);
  // rekkefølgen i teksten: det som betyr mest i krig først
  const VEKT = { sykehus: 1, helse: 2, brann: 3, arrest: 4, kraft: 5, trafo: 6, vann: 7, radar: 8, tilflukt: 9, drivstoff: 10, kjøl: 11, utkikk: 12, samling: 13 };
  function oppsummer(koder) {
    const H = HF(), B = BT(), per = new Map(); let n = 0;
    for (const k of koder || []) { const f = H && H.av(k); if (!f) continue; n++; const navn = (B && B.NAVN[k]) || H.FUNKSJON[f].navn;
      const q = per.get(navn) || { navn, n: 0, v: VEKT[f] || 99 }; q.n++; per.set(navn, q); }
    const L = [...per.values()].sort((a, b) => a.v - b.v || b.n - a.n || a.navn.localeCompare(b.navn));
    return { antall: n, tekst: L.map(q => q.navn + (q.n > 1 ? ' ×' + q.n : '')).join(', ') };
  }
  const api = { oppsummer };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  rot.Viktigebygg = api;

  // ---------- visningen: tillegget i krigskartet ----------
  const BUF = new Map(), I_GANG = new Set(), nøkkel = by => (by.e && by.e.id != null ? 'id' + by.e.id : by.id != null ? by.id : (by.e && by.e.navn) + ':' + Math.round(by.bb ? by.bb[0] : 0));
  async function finn(by) {
    const id = nøkkel(by); if (I_GANG.has(id)) return; I_GANG.add(id);
    try {
      if (typeof hentFlis !== 'function' || typeof span !== 'function' || typeof G === 'undefined' || !by.bb) return;
      const z = 13, sp = span(z); let x0 = Math.floor((by.bb[0] - G.x0) / sp), x1 = Math.floor((by.bb[2] - G.x0) / sp), y0 = Math.floor((G.y0 - by.bb[3]) / sp), y1 = Math.floor((G.y0 - by.bb[1]) / sp);
      // store byer: bare et utsnitt på høyst 10 × 10 fliser rundt midten («i sentrum»)
      let sentrum = false; const M = 10;
      if (x1 - x0 + 1 > M || y1 - y0 + 1 > M) { sentrum = true; const cx = Math.floor((((by.x != null ? by.x : (by.bb[0] + by.bb[2]) / 2)) - G.x0) / sp), cy = Math.floor((G.y0 - (by.y != null ? by.y : (by.bb[1] + by.bb[3]) / 2)) / sp);
        x0 = Math.max(x0, cx - M / 2); x1 = Math.min(x1, x0 + M - 1); y0 = Math.max(y0, cy - M / 2); y1 = Math.min(y1, y0 + M - 1); }
      const koder = [], sett = new Set(), bygg = [];
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const t = await hentFlis('hus', z, x, y); if (!t || !t.hus) continue; const minx = G.x0 + x * sp, maxy = G.y0 - y * sp, k = sp / 4096;
        for (const o of t.hus.obj) { const mt = o.e && o.e.mt; if (!mt || sett.has(o.e.i) || !rot.Husfunksjon || !Husfunksjon.av(mt)) continue; const d = o.deler[0]; if (!d || !d.length) continue;
          let cx = 0, cy = 0; for (const [a, b] of d) { cx += a; cy += b; } cx = minx + cx / d.length * k; cy = maxy - cy / d.length * k;
          if (rot.Garnison && Garnison.inni && !Garnison.inni(by, cx, cy)) continue; sett.add(o.e.i); koder.push(mt); bygg.push({ mt, x: Math.round(cx), y: Math.round(cy), i: o.e.i }); } }
      BUF.set(id, Object.assign(oppsummer(koder), { sentrum, bygg }));
    } catch (e) { /* prøv igjen neste gang */ } finally { I_GANG.delete(id); }
  }
  function tillegg(by, eier) {
    if (!by) return null; const id = nøkkel(by), q = BUF.get(id);
    if (!q) { finn(by); return null; }
    if (!q.antall) return null;
    return `Viktige bygg ${q.sentrum ? 'i sentrum' : 'her'}: ${q.tekst}.`;
  }
  const KT = rot.KRIG_TILLEGG = rot.KRIG_TILLEGG || {}; (KT.by = KT.by || []).push(tillegg);
  // byggene i tettstedene dere holder (Garnison: TETTSTEDER) – husfunksjon-visning.js gir dem virkningen på stedet (lokal)
  const LOKAL = new Set(['helse', 'sykehus', 'brann', 'tilflukt', 'radar', 'utkikk']);
  let eideSist = 0, eideListe = [];
  function eide() {
    const nå = Date.now(); if (nå - eideSist < 3000) return eideListe; eideSist = nå; const ut = [];
    try {
      const byer = (typeof INFRA !== 'undefined' && INFRA && INFRA.tettsted) || [];
      if (!rot.Garnison || !rot.TETTSTEDER || !rot.Husfunksjon) return (eideListe = ut);
      for (const by of byer) { if (!by || !by.e || Garnison.tilstand(TETTSTEDER, by.e.id).eier !== 'blå') continue;
        const q = BUF.get(nøkkel(by)); if (!q) { if (I_GANG.size < 2) finn(by); continue; }
        for (const b of q.bygg || []) { const f = Husfunksjon.av(b.mt); if (f && LOKAL.has(f)) ut.push({ f, x: b.x, y: b.y, mt: b.mt, i: b.i, lokal: true, navn: by.e.navn }); } }
    } catch (e) { /* neste gang */ }
    return (eideListe = ut);
  }
  rot.ViktigebyggSpill = { tillegg, finn, eide, buffer: () => BUF };
})(typeof window !== 'undefined' ? window : globalThis);
