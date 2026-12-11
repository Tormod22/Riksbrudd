// HUSFUNKSJON, visningen (11. des 2026). Reglene og tabellen: spill/husfunksjon.js. Et hus som er tatt over (husvern-visning.js,
// «riksbrudd-overtak») og satt i stand, virker etter bygningstypen fra Matrikkelen (o.mt, o.fb = funksjonen er betalt):
//  - sykestue/sykehus: sårede i egne lag innen r m leges hvert spillminutt; gjengen friskere (SamfunnSpill.valg helseTillegg)
//  - brannstasjon: brannrutene (VerdenSpill.tilstand().brann.celler) innen r m slokkes
//  - arrest: Krig.rømmer får ekstra fangevakter
//  - vannverk: overlev.js spør samlet().vann (som en brønn)
//  - kraftstasjon/transformator: Leir.nettKW får kW i tillegg
//  - tilfluktsrom/samlingssted: moral (SamfunnSpill.valg moralTillegg), lag ved tilfluktsrommet tar mindre skade (KROKER.ild)
//  - radar/utkikk: fiender innen r m vises (KROKER.ser)
//  - drivstofflager: Leir.tankEkstra (plass til mer diesel); kjølelager: matFaktor
// Uten overtatte hus med funksjon er alt som før (alle tillegg 0, faktorene 1).
(function () {
  'use strict';
  const HF = window.Husfunksjon, LB = window.Leir; if (!HF || typeof KROKER === 'undefined') return;
  const tilfV = (typeof Tilfeldig !== 'undefined' && Tilfeldig.verden) || (() => .5);
  const nå = () => (typeof tid !== 'undefined' ? tid : 0);
  const si = t => { if (typeof logg === 'function') logg(t); };
  const OL = () => { try { return window.HusvernSpill && HusvernSpill.overtatt ? HusvernSpill.overtatt() : null; } catch (e) { return null; } };
  // husene som virker nå: [{ i, f, x, y, mt, navn }]
  function aktive() {
    const ol = OL(); if (!ol || !ol.hus) return []; const u = [];
    for (const i of Object.keys(ol.hus)) { const o = ol.hus[i]; if (!o || !o.fb || !o.mt || !o.c) continue; if (window.HUS_BORT && HUS_BORT.has(+i)) continue;
      if (Number.isFinite(+o.klar) && +o.klar > nå()) continue; const f = HF.av(o.mt); if (!f) continue;
      // et hus som også er tatt i bruk som fabrikk (fabrikkbygg-visning.js), gir ikke strøm to ganger
      if ((f === 'kraft' || f === 'trafo') && window.FabrikkbyggSpill && FabrikkbyggSpill.tilstand && (FabrikkbyggSpill.tilstand().hus || {})[i]) continue;
      u.push({ i: +i, f, x: o.c[0], y: o.c[1], mt: o.mt, navn: o.navn || 'Huset' }); }
    // byggene i tettstedene dere holder: bare virkningen på stedet (spill/viktigebygg.js)
    if (window.ViktigebyggSpill && ViktigebyggSpill.eide) for (const q of ViktigebyggSpill.eide()) if (!u.some(v => v.i === q.i)) u.push(q);
    // ting i kartet som er tatt i bruk (master, vindturbiner, vanntårn) og bunkerne (spill/punkter-visning.js)
    if (window.PunkterSpill && PunkterSpill.aktive) for (const q of PunkterSpill.aktive()) u.push(q);
    return u;
  }
  let A = [], U = HF.samlet([]), sist = -1;
  function oppdater(tvang) { const t = performance.now(); if (!tvang && t - sist < 500) return; sist = t; A = aktive(); U = HF.samlet(A); }
  const samlet = () => { oppdater(); return U; };

  // ---------- koblingene (pakkes inn én gang, og på nytt hvis noen bytter funksjonen ut) ----------
  function kobl() {
    if (LB) {
      if (!LB.nettKW || !LB.nettKW.__hf) { const før = LB.nettKW; const ny = L => (før ? +før(L) || 0 : 0) + samlet().kw; ny.__hf = true; LB.nettKW = ny; }
      if (!LB.tankEkstra || !LB.tankEkstra.__hf) { const før = LB.tankEkstra; const ny = L => (før ? +før(L) || 0 : 0) + samlet().diesel; ny.__hf = true; LB.tankEkstra = ny; }
    }
    const SA = window.SamfunnSpill;
    if (SA && SA.valg && !SA.valg.__hf) { const før = SA.valg;
      const ny = g => { const v = før(g), u = samlet(); if (!u.moral && !u.helse && u.mat === 1) return v;
        return { ...v, moralTillegg: (v.moralTillegg || 0) + u.moral, helseTillegg: (v.helseTillegg || 0) + u.helse, matFaktor: (v.matFaktor > 0 ? v.matFaktor : 1) * u.mat }; };
      // merkene til de andre innpakningene (leirvirkning, morgenmøtet) følger med
      for (const k of Object.keys(før)) ny[k] = før[k]; ny.__hf = true; SA.valg = ny; }
    const K = window.Krig;
    if (K && K.rømmer && !K.rømmer.__hf) { const før = K.rømmer; const ny = (n, vakter, min, rng) => før(n, (vakter || 0) + samlet().fangevakt, min, rng); for (const k of Object.keys(før)) ny[k] = før[k]; ny.__hf = true; K.rømmer = ny; }
  }

  // ---------- kroker for kamp og syn ----------
  KROKER.ild.push((a, b) => { if (!b || b.side !== 'blå') return 1; const u = samlet(); for (const v of u.vern) if (Math.hypot(b.x - v.x, b.y - v.y) <= v.r) return v.f; return 1; });
  KROKER.ser.push(e => { if (!e || e.side === 'blå' || !Number.isFinite(e.x)) return false; const u = samlet(); for (const s of u.ser) if (Math.hypot(e.x - s.x, e.y - s.y) <= s.r) return true; return false; });

  // ---------- hvert spillminutt: leging og slokking ----------
  const målt = { leging: 0, slokket: 0 };   // det som er gitt (vakta leser det)
  const meldt = new Set(); let førsteRunde = true;
  function minutt(dt) {
    oppdater(true);
    // meld når en funksjon blir klar (ikke for dem som alt virket da spillet ble lastet)
    // et tettsted dere tar, med et bygg med funksjon: én linje per slag og sted
    for (const q of A) { if (!q.lokal || meldt.has(q.i)) continue; meldt.add(q.i); const k = q.navn + ':' + q.f; if (førsteRunde || meldt.has(k)) continue; meldt.add(k);
      const F = HF.FUNKSJON[q.f], bn = window.Bygningstype && Bygningstype.NAVN[q.mt]; si(`${q.navn} er deres – ${(bn || F.navn).toLowerCase()} der: ${F.tekst}.`); }
    for (const q of A) { if (meldt.has(q.i)) continue; meldt.add(q.i); if (!førsteRunde && !q.lokal && !String(q.i).startsWith('pk:')) { const F = HF.FUNKSJON[q.f]; si(`${F.navn}${q.navn && q.navn !== F.navn ? ` (${q.navn})` : ''} er satt i stand: ${F.tekst}.`); } }
    førsteRunde = false;
    if (!A.length) return;
    if (U.leging.length && typeof ENHETER !== 'undefined') for (const s of ENHETER) {
      if (s.side !== 'blå' || !Array.isArray(s.menn)) continue; let best = 0;
      for (const l of U.leging) if (Math.hypot(s.x - l.x, s.y - l.y) <= l.r) best = Math.max(best, l.hp);
      if (!best) continue; for (const m of s.menn) if (m.hp > 0 && m.hp < 1) { const før = m.hp; m.hp = HF.leg(m.hp, best, dt); målt.leging += m.hp - før; }
    }
    if (U.slokk.length && window.VerdenSpill && VerdenSpill.tilstand) { const V = VerdenSpill.tilstand(), C = V && V.brann && V.brann.celler; if (C) {
      const W = window.Verden, r = W && W.REGLER && W.REGLER.brann ? W.REGLER.brann.rute : 64; let ute = 0;
      for (const k of Object.keys(C)) { const [i, j] = k.split(',').map(Number), x = (i + .5) * r, y = (j + .5) * r;
        const s = U.slokk.find(q => Math.hypot(x - q.x, y - q.y) <= q.r); if (!s) continue;
        if (tilfV() < HF.slokkSjanse(s.p, dt)) { delete C[k]; if (V.brann.brent) V.brann.brent[k] = Math.round(nå()); ute++; } }
      if (ute) { målt.slokket += ute; if (!C || !Object.keys(C).length) si('Brannmannskapet har slokket brannen.'); } } }
  }
  let akk = 0;
  KROKER.sim.push(dt => { kobl(); akk += dt; if (akk < 1) return; const d = akk; akk = 0; minutt(d); });
  window.addEventListener('riksbrudd-spill', () => { kobl(); oppdater(true); for (const q of A) meldt.add(q.i); });

  // (11. des, kritikken: «leirvalget nevner ikke nyttige bygg i nærheten») bygg med en funksjon innen r meter fra (x, y), nærmeste per
  // funksjon: [{ navn, f, d }] (høyst seks, nærmest først). Leser hus-flisene (z13); svarer [] når de ikke finnes.
  async function nærHer(x, y, r = 3000) {
    if (typeof hentFlis !== 'function' || typeof span !== 'function' || !window.Husfunksjon || typeof LAGFILER === 'undefined' || !LAGFILER || !LAGFILER.hus) return [];
    const HF = window.Husfunksjon, z = 13, sp = span(z), [x0, y0, x1, y1] = flisområde([x - r, y - r, x + r, y + r], z), best = {};
    const fl = []; for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) fl.push(hentFlis('hus', z, tx, ty).then(t => [tx, ty, t]).catch(() => [tx, ty, null]));
    for (const [tx, ty, t] of await Promise.all(fl)) { if (!t || !t.hus) continue; const minx = G.x0 + tx * sp, maxy = G.y0 - ty * sp, k = sp / 4096;
      for (const o of t.hus.obj) { const mt = o.e.mt || HF.fraType(o.e.t), f = mt ? HF.av(mt) : null; if (!f || !o.deler[0] || !o.deler[0][0]) continue;
        const [a, b] = o.deler[0][0], X = minx + a * k, Y = maxy - b * k, d = Math.hypot(X - x, Y - y); if (d > r || (best[f] && best[f].d <= d)) continue;
        best[f] = { f, d, x: X, y: Y, navn: (window.Bygningstype && Bygningstype.navn(o.e)) || HF.FUNKSJON[f].navn }; } }
    // (11. des, Jonas r2 #13: lista begynte med «Bedehus») – de viktigste funksjonene først, så avstanden (rekkefølgen er Claudes forslag)
    const VIKTIG = ['sykehus', 'helse', 'vann', 'kraft', 'brann', 'drivstoff', 'trafo', 'kjøl', 'tilflukt', 'radar', 'arrest', 'utkikk', 'samling'], v = f => { const i = VIKTIG.indexOf(f); return i < 0 ? VIKTIG.length : i; };
    return Object.values(best).sort((a, b) => v(a.f) - v(b.f) || a.d - b.d).slice(0, 6);
  }
  window.HusfunksjonSpill = { nærHer, samlet, aktive: () => { oppdater(true); return A.slice(); }, oppdater: () => oppdater(true), kobl, steg: dt => { kobl(); minutt(dt); }, målt: () => ({ ...målt }) };
})();
