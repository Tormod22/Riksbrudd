// VAKT «hele anlegget» (11. des): et overtatt hus tilbyr «Ta over hele anlegget» for nabobygg av samme slag som henger sammen med det
// (spill/husvern-visning.js anlegg/taAnlegg). Testsiden har ingen husdata, så vakta legger inn fire prøvehus (sykehus, t 13) ved leiren:
// tre som står inntil hverandre (4 m mellom) og ett 60 m unna, i tillegg til en bolig (t 0) inntil det første. Den krever at anlegget er de to
// sykehusbyggene inntil (ikke boligen og ikke det fjerne), at knappen står i raden, og at «Ta over hele anlegget» tar dem over med samme bruk.
// Selvtest: med en terskel på 0 m (ANLEGG_GAP brukes ikke av vakta – i stedet flyttes et hus 200 m unna) faller det huset ut.
// Setter alt tilbake (overtakelsene, prøvehusene, pengene, kameraet).
module.exports = { navn: 'hele anlegget: nabobygg tas over samlet', kjør: async (pg) => {
  const d = await pg.evaluate(async () => {
    const ut = { feil: [] }, krev = (ok, tekst) => { if (!ok) ut.feil.push(tekst); }, vent = ms => new Promise(r => setTimeout(r, ms));
    const P2 = window.Plantegning2D, HS = window.HusvernSpill, S0 = window.OppstartSpill && OppstartSpill.tilstand();
    if (!P2 || !HS || !HS.anlegg || !S0 || !S0.leir) { krev(false, 'Plantegning2D/HusvernSpill.anlegg/leiren mangler'); return ut; }
    const kam0 = { x: kam.x, y: kam.y, m: kam.m }, kr0 = OppstartSpill.tilstand().penger, ot0 = JSON.stringify(HS.overtatt().hus);
    const rekt = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], lx = S0.leir.x + 300, ly = S0.leir.y - 260;
    const def = [[0, 0, 30, 20, 991101, 13], [34, 0, 25, 20, 991102, 13], [34, 24, 25, 18, 991103, 13], [120, 0, 20, 20, 991104, 13], [0, -26, 12, 9, 991105, 0]];
    const hus = def.map(([dx, dy, w, h, i, t]) => { const Pv = rekt(lx + dx, ly + dy, w, h), e = { i, t, h: t === 13 ? 12 : 6 }; P2.prøvehus(Pv, e); P2.nyttHus(Pv, e, 0); P2.modell(i); return { Pv, e }; });
    // plantegningen tegnes bare i 2D: 3D slås av mens vakta går og på igjen etterpå
    const var3d = typeof på3d !== 'undefined' && på3d; if (var3d && typeof slå3d === 'function') { slå3d(false); await vent(300); }
    const nære = hus.filter(q => q.e.i !== 991104);
    try {
      P2.seInn(hus[0]); for (let n = 0; n < 200; n++) { await vent(100); if (nære.every(q => P2.S.nær.some(h => h.i === q.e.i && h.klar))) break; }
      const klare = P2.S.nær.filter(h => h.klar && nære.some(q => q.e.i === h.i)).length; krev(klare === nære.length, `bare ${klare} av ${nære.length} prøvehus fikk modell i plantegningen`);
      if (klare < nære.length) return ut;
      const a = HS.kjør({ type: 'husOvertak', hus: 991101, bruk: 'utpost' }); krev(a && a.ok, 'det første huset ble ikke tatt over: ' + (a && a.feil));
      const h0 = P2.S.nær.find(h => h.i === 991101), A = h0 ? HS.anlegg(h0).map(x => x.i).sort() : [];
      ut.anlegg = A; krev(JSON.stringify(A) === JSON.stringify([991102, 991103]), `anlegget ble ${JSON.stringify(A)}, ventet de to sykehusbyggene inntil`);
      const html = h0 ? HS.rad(h0, 1) : ''; ut.knapp = (html.match(/Ta over hele anlegget[^<]*/) || [''])[0]; krev(/\(3 bygg\) som utpost/.test(ut.knapp), 'knappen «Ta over hele anlegget (3 bygg)» mangler: ' + ut.knapp);
      HS.taAnlegg(); const OL = HS.overtatt().hus; ut.tatt = [991102, 991103, 991104, 991105].filter(i => OL[i]).map(i => i + ':' + OL[i].bruk);
      krev(OL[991102] && OL[991103] && OL[991102].bruk === 'utpost' && OL[991103].bruk === 'utpost', 'nabobyggene ble ikke tatt over som utpost');
      krev(!OL[991104] && !OL[991105], 'det fjerne sykehusbygget eller boligen ble tatt over');
      // selvtest: et sykehusbygg 200 m unna hører ikke til anlegget
      for (const i of [991102, 991103]) HS.kjør({ type: 'husOvertak', hus: i, slipp: true });
      const h2 = P2.S.nær.find(h => h.i === 991102); if (!h2) { krev(false, 'selvtest: huset 991102 er ikke i plantegningen'); return ut; } const bb = h2.bb.slice(); h2.bb = [bb[0] + 200, bb[1], bb[2] + 200, bb[3]];
      const A2 = HS.anlegg(h0).map(x => x.i); h2.bb = bb; ut.selvtest = !A2.includes(991102); krev(ut.selvtest, 'selvtest: et bygg 200 m unna ble regnet med i anlegget');
    } finally {
      for (const q of hus) { if (HS.overtatt().hus[q.e.i]) HS.kjør({ type: 'husOvertak', hus: q.e.i, slipp: true }); if (P2.fjernPrøve) P2.fjernPrøve(q.e.i); }
      { const OL = HS.overtatt().hus, før = JSON.parse(ot0); for (const k of Object.keys(OL)) if (!før[k]) delete OL[k]; Object.assign(OL, før); if (HS.lagre) HS.lagre(); }
      { const dk = kr0 - OppstartSpill.tilstand().penger; if (dk > 0) OppstartSpill.gi(dk); }
      if (P2.lukk) P2.lukk(); kam.x = kam0.x; kam.y = kam0.y; kam.m = kam0.m; skitten = true; if (var3d && typeof slå3d === 'function') slå3d(true);
    }
    return ut;
  });
  return { ok: !d.feil.length, tekst: d.feil.length ? d.feil.join('; ') : `anlegget ${JSON.stringify(d.anlegg)}, «${d.knapp}», tatt over ${d.tatt.join(', ')}, selvtest ${d.selvtest}` };
} };
