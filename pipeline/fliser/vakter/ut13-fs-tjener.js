// Vakt «flerspiller: reglene for eget selskap» (ut13-fs-tjener, 30. nov – docs/plan-flerspiller.md kapittel 9).
// Tjeneren selv prøves i Node (pipeline/fliser/test_tjener_v2.js). Her sjekkes at de samme reglene (spill/flerspiller.js) virker i
// nettleseren: REGLER, diplomati med krigsvarsel, allianse krever begge, avstemningen, handelssjekken, utsnittsjekken og leirLovlig.
// Finnes Spillere-API-et (spill/spillere.js), må det egne utsnittet bestå sjekkUtsnitt – ellers avviser tjeneren det.
// Selvtest (årsak H): et ødelagt utsnitt og et tilbud uten mottaker må avvises. Rører ingenting i spillet.
module.exports = {
  navn: 'flerspiller: reglene for eget selskap (diplomati, fart, handel, utsnitt, leir)',
  kjør: async (pg) => {
    const d = await pg.evaluate(() => {
      const ut = { feil: [] }, krev = (b, t) => { if (!b) ut.feil.push(t); };
      const F = window.Flerspiller;
      if (!F || !F.REGLER || typeof F.nyDiplomati !== 'function') return { feil: ['Flerspiller.REGLER/nyDiplomati mangler i nettleseren'] };
      const R = F.REGLER;
      krev(R.krigsvarselMin === 30 && R.leirAvstand === 2000 && R.farter.join() === '1,10,60' && R.stemmeFristS === 60 && R.maksSpillere === 5, 'REGLER');
      let D = F.nyDiplomati({ par: {} }, 'a', 'b', 'krig', 10);
      krev(!D.feil && F.forhold(D, 'a', 'b', 39) === 'fred' && F.forhold(D, 'b', 'a', 40) === 'krig', 'krig etter 30 spillminutter');
      D = F.nyDiplomati({ par: {} }, 'a', 'c', 'allianse', 0);
      krev(F.forhold(D, 'a', 'c', 0) === 'fred', 'allianse krever begge (ett forslag er ikke nok)');
      D = F.nyDiplomati(D, 'c', 'a', 'allianse', 1);
      krev(F.forhold(D, 'a', 'c', 1) === 'allianse', 'allianse når begge vil');
      krev(F.tellStemmer({ tempo: 10, av: 'a', ja: ['a'], frist: 1e15 }, ['a', 'b'], 0) === 'venter'
        && F.tellStemmer({ tempo: 10, av: 'a', ja: ['a', 'b'], frist: 1e15 }, ['a', 'b'], 0) === 'ja', 'avstemningen');
      krev(F.sjekkHandel({ til: 'b', gir: { penger: 100 }, ber: { varer: { diesel: 5 } } }).ok, 'gyldig handel');
      krev(F.leirLovlig(0, 0, [{ x: 2500, y: 0 }]) && !F.leirLovlig(0, 0, [{ leir: { x: 1500, y: 0 } }]), 'leirLovlig');
      // selvtest: kontrollene må slå ut
      krev(!F.sjekkUtsnitt({ lag: [{ nid: 'x', x: 'nord', y: 0 }] }).ok, 'selvtest: ødelagt utsnitt ble godtatt');
      krev(!F.sjekkHandel({ gir: { penger: 5 } }).ok, 'selvtest: tilbud uten mottaker ble godtatt');
      // spillerens eget utsnitt (fra Spillere-API-et, hvis det finnes) må tåle tjenerens sjekk
      if (window.Spillere && typeof Spillere.utsnitt === 'function') {
        let u = null;
        try { u = Spillere.utsnitt(); } catch (e) { ut.feil.push('Spillere.utsnitt() kastet: ' + e.message); }
        if (u) {
          const r = F.sjekkUtsnitt(u);
          krev(r.ok, 'eget utsnitt avvises av tjeneren: ' + r.feil);
          ut.utsnitt = { lag: (u.lag || []).length, kjøretøy: (u.kjøretøy || []).length, bygg: u.leir && u.leir.bygg ? u.leir.bygg.length : 0, byte: JSON.stringify(u).length };
        }
      } else ut.utsnitt = 'Spillere-API-et finnes ikke her (bare reglene sjekket)';
      return ut;
    });
    return { ok: d.feil.length === 0, tekst: d.feil.length ? d.feil.join('; ') : 'reglene virker i nettleseren', data: d };
  },
};
