// VAKT «punkter» (11. des): ting i kartet som ikke er bygg (spill/punkter.js, punkter-visning.js): en mast tatt i bruk gir radio, en
// vindturbin strøm, et vanntårn vann; en campingplass kan gjennomsøkes én gang av et lag innen 80 m, og gruveåpningen gir vern.
// Prøvepunktene legges rett inn i bufferen (PunkterSpill.buffer()) 40 km fra leiren. Selvtest: uten punktene slår ingenting ut.
// Setter alt tilbake (bufferen, «riksbrudd-punkter», lagets plass, pengene).
module.exports = { navn: 'punkter: master, turbiner, vanntårn, camping og gruver', kjør: async (pg) => {
  const d = await pg.evaluate(async () => {
    const ut = { feil: [], målt: {} }, krev = (ok, tekst) => { if (!ok) ut.feil.push(tekst); };
    const PS = window.PunkterSpill, HS = window.HusfunksjonSpill, L = window.LeirSpill && LeirSpill.tilstand(), S = window.OppstartSpill && OppstartSpill.tilstand();
    if (!PS || !HS || !L || !S || !S.leir) { krev(false, 'PunkterSpill/HusfunksjonSpill/leiren mangler'); return ut; }
    const BUF = PS.buffer(), D = PS.tilstand(), Dfør = JSON.stringify(D), bufFør = new Map(BUF), penger = S.penger, istand = PS.istandTest;
    const X = S.leir.x + 40000, Y = S.leir.y + 40000, lag = ENHETER.find(s => s.side === 'blå' && levende(s) && !s.karakter && Array.isArray(s.menn) && s.menn.length);
    const lagFør = lag && { x: lag.x, y: lag.y, sti: lag.sti };
    const måling = () => { HS.oppdater(); const s = HS.samlet(); return { kw: s.kw || 0, radio: s.radio || 0, vann: !!s.vann, vern: (s.vern || []).length }; };
    try {
      BUF.clear(); for (const k of Object.keys(D.brukt)) delete D.brukt[k]; D.lett = {};
      const før = måling();
      // punktene: nær leiren (kan tas i bruk) og camping/gruve langt unna (leting)
      const leg = (p, x, y, n) => { const q = { p, x, y, n: n || '', h: p === 2 ? 40 : 0 }; q.k = Punkter.nøkkel(q); BUF.set(q.k, q); return q; };
      const m = leg(2, S.leir.x + 500, S.leir.y), t = leg(3, S.leir.x + 600, S.leir.y + 100), v = leg(5, S.leir.x - 500, S.leir.y);
      const c = leg(7, X, Y, 'Prøvecamping'), g = leg(9, X + 300, Y);
      const tomt = måling(); krev(tomt.kw === før.kw && tomt.radio === før.radio, 'selvtest: punktene virker før de er tatt i bruk');
      S.penger = Math.max(S.penger, 50e6); PS.istandTest = false;
      for (const q of [m, t, v]) { const r = PS.kjør({ type: 'punktBruk', punkt: q.k }); krev(r.ok, `«Ta i bruk» ${Punkter.TYPER[q.p].navn}: ${r.feil}`); }
      for (const k of Object.keys(D.brukt)) delete D.brukt[k].klar;
      const etter = måling();
      if (etter.kw - tomt.kw >= 20) ut.målt.turbin = true; else krev(false, `vindturbinen gir ikke strøm (${tomt.kw} -> ${etter.kw} kW)`);
      if (etter.radio >= 10000) ut.målt.mast = true; else krev(false, `masta gir ikke radio (${etter.radio})`);
      if (etter.vann) ut.målt.vanntårn = true; else krev(false, 'vanntårnet gir ikke vann');
      if (etter.vern > før.vern) ut.målt.gruve = true; else krev(false, 'gruveåpningen gir ikke vern');
      // leting: for langt unna -> nei; lag ved campingplassen -> funn, én gang
      lag.x = X + 2000; lag.y = Y; lag.sti = null; const nei = PS.kjør({ type: 'punktLet', punkt: c.k }); krev(!nei.ok, 'leting tillatt uten lag i nærheten');
      lag.x = X + 30; lag.y = Y; const ja = PS.kjør({ type: 'punktLet', punkt: c.k }); krev(ja.ok && /lette gjennom/.test(ja.svar || ''), 'leting på campingplassen: ' + (ja.feil || ja.svar));
      const igjen = PS.kjør({ type: 'punktLet', punkt: c.k }); krev(!igjen.ok, 'campingplassen kunne gjennomsøkes to ganger'); if (ja.ok && !igjen.ok) ut.målt.leting = true;
      // panelet
      PS.visPanel(c); const panel = document.getElementById('panel'); if (/Gjennomsøkt/.test(panel.textContent)) ut.målt.panel = true; else krev(false, 'panelet sier ikke «Gjennomsøkt»');
      if (window.lukkPanel) lukkPanel(); else panel.classList.remove('på');
    } catch (e) { krev(false, 'feil: ' + e.message); }
    finally {
      BUF.clear(); for (const [k, q] of bufFør) BUF.set(k, q);
      const gammel = JSON.parse(Dfør); for (const k of Object.keys(D)) delete D[k]; Object.assign(D, gammel); PS.lagre(); S.penger = penger; PS.istandTest = istand; HS.oppdater();
      if (lag && lagFør) { lag.x = lagFør.x; lag.y = lagFør.y; lag.sti = lagFør.sti; }
    }
    return ut;
  });
  const navn = Object.keys(d.målt || {});
  return { ok: !d.feil.length && navn.length >= 6, tekst: d.feil.length ? d.feil.join('; ') : `målt: ${navn.join(', ')}` };
} };
