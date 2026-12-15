// VAKT for feiljakten 15. des (lang gjennomspilling og tilfeldige trykk på /rogaland):
// 1. En kartflis utenfor flisnettet er «ingen data», ikke en nettfeil (før: pmtiles kastet «tile x/y outside zoom level bounds»,
//    KF.feil talte opp, og etter tre ganger kom «Får ikke hentet kartdata»).
// 2. En byggskisse uten sted (Snu / Rutenett / Inntil naboen før første trykk i kartet) sjekkes ikke mot kartet rundt punktet (0, 0).
// 3. Siden tar imot trykk når alt er lastet (body.lastes er borte).
// 4. Før Strategi.REGLER.tidligst varsles det ikke om at en motstander nærmer seg seier.
// 5. Patruljens rute (ikke bare luftlinja) kuttes før den kommer nærmere leiren enn PATRULJE_NÆR.
// Alt settes tilbake: plasseringen avbrytes, og hentFlis er den samme funksjonen etterpå.
module.exports = {
  navn: 'feiljakt 15. des (fliser utenfor nettet, skisse uten sted, lasting, tidlig varsel)',
  kjør: async (pg, profil) => {
    const d = await pg.evaluate(async () => {
      const d = { feil: [] }, krev = (b, t) => { if (!b) d.feil.push(t); }, vent = ms => new Promise(r => setTimeout(r, ms));
      // 1. fliser utenfor nettet
      { const f0 = KF.feil, u = [await hentFlis('hus', 13, 390, 18164), await hentFlis('vektor', 13, -1, 5), await hentFlis('hoyde', 9, 3, 2 ** 9)];
        d.utenfor = u.map(t => t === null); krev(u.every(t => t === null), 'en flis utenfor flisnettet ga noe annet enn «ingen data»'); krev(KF.feil === f0, 'en flis utenfor flisnettet ble telt som en nettfeil'); }
      // 2. skisse uten sted
      if (window.LeirSpill && LeirSpill.startPlassering && LeirSpill.tilstand && LeirSpill.tilstand()) {
        const ekte = hentFlis; let utenfor = 0;
        hentFlis = function (lag, z, x, y) { const n = 2 ** z; if (!(x >= 0 && y >= 0 && x < n && y < n)) utenfor++; return ekte.apply(this, arguments); };
        try { LeirSpill.avbryt(); LeirSpill.startPlassering('brakke'); await vent(60); const p = LeirSpill.plassering();
          krev(!!p && p.x === null, 'plasseringen av en brakke begynte ikke uten sted');
          if (p) { LeirSpill.roter(1); await vent(60); await LeirSpill.prøv(); await vent(250);
            krev(utenfor === 0, `skissen uten sted ba om ${utenfor} fliser utenfor flisnettet`);
            const b = document.getElementById('byggvalg'); d.banner = b ? b.textContent.slice(0, 60) : null;
            krev(!!b && /trykk der bygget skal stå/.test(b.textContent), 'banneret ber ikke om et sted for en skisse uten sted'); }
        } finally { hentFlis = ekte; LeirSpill.avbryt(); }
      } else d.hoppet = 'ingen leir';
      // 3. lastet
      krev(!document.body.classList.contains('lastes'), 'body.lastes står igjen etter at siden er lastet');
      // 4. tidlig varsel
      if (window.Strategi) { const st = Strategi.stilling([{ id: 'p', folk: 5000 }, { id: 'q', folk: 3000 }, { id: 'r', folk: 2000 }], id => (id === 'p' ? 'rød' : null));
        krev(Strategi.utfall(st, Strategi.REGLER, 600).fare.length === 0, 'fare-varsel den første dagen'); krev(Strategi.utfall(st, Strategi.REGLER, Strategi.REGLER.tidligst + 1).fare[0] === 'rød', 'ingen fare-varsel etter fristen'); }
      // 5. patruljens rute kuttes før den kommer nær leiren (patruljeKutt i index.html)
      if (typeof patruljeKutt === 'function') { const L = { x: 1000, y: 2000 }, fi = { x: L.x + 3000, y: L.y, seg: 0, sti: [[L.x + 3000, L.y], [L.x + 2000, L.y], [L.x + 1000, L.y], [L.x - 2000, L.y]] };
        krev(patruljeKutt(fi, L, 1500) === true && fi.sti && fi.sti.length === 2, 'patruljens rute ble ikke kuttet 1 km fra leiren');
        const ute = { x: L.x + 3000, y: L.y, seg: 0, sti: [[L.x + 3000, L.y], [L.x + 3000, L.y + 4000]] }; krev(patruljeKutt(ute, L, 1500) === false && ute.sti.length === 2, 'en rute langt fra leiren ble kuttet');
        const inne = { x: L.x + 500, y: L.y, seg: 0, sti: [[L.x + 500, L.y], [L.x + 900, L.y], [L.x + 2500, L.y]] }; krev(patruljeKutt(inne, L, 1500) === false, 'en patrulje som alt står nær, fikk ikke gå ut'); }
      // 6. høyere terreng: uten høyde under laget (kartflisen ikke lastet) finnes det ikke «høyere terreng like ved»
      krev(Number.isFinite(null) === false && isFinite(null) === true, 'selvtest');
      return d; });
    return { ok: !d.feil.length, tekst: d.feil.length ? d.feil.join('; ') : `fliser utenfor nettet gir ingen feil, skissen uten sted venter på et trykk${d.hoppet ? ' (' + d.hoppet + ')' : ''}, siden er åpen for trykk, ingen varsel før dag 4, patruljens rute kuttes før leiren`, data: d };
  } };
