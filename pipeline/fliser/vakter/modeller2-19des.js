// VAKT «flere 3D-modeller, del 2» (19. des, brukeren: «lag enda flere 3D-modeller»): vegsperre, røverpost og drone (spill/sperre3d.js),
// båtene dine (spill/bater3d.js) og siloene ved gårdene (spill/silo3d.js). Krever at modellene finnes med hjørnefarger og et rimelig
// antall trekanter; at et lag med s.sperre får en sperre i scenen og et lag med e.post en røverpost; at de forsvinner når laget tas
// bort (selvtest); at en drone får et fly i lufta. Setter alt tilbake (lagene, dronene, nettene). 3D-delene hoppes over når 3D er av.
module.exports = { navn: 'flere 3D-modeller: vegsperre, røverpost, drone, båter, silo', kjør: async (pg) => {
  await pg.evaluate(require('../provehus.js'));
  const d = await pg.evaluate(async () => {
    const ut = { feil: [], målt: {}, i3d: false }, krev = (ok, tekst) => { if (!ok) ut.feil.push(tekst); return !!ok; };
    const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3, vent = ms => new Promise(r => setTimeout(r, ms));
    const R = typeof R3 !== 'undefined' && R3 && R3.ut && typeof THREE !== 'undefined' ? R3 : null, u = R && R.ut;
    const S3 = window.Sperre3d, B3 = window.Bater3d, SI = window.Silo3d;
    if (!krev(S3 && S3.sperre && B3 && B3.MÅL && SI && SI.velg, 'Sperre3d, Bater3d eller Silo3d mangler')) return ut;
    if (!R) { ut.merk = '3D er av – modellene kan ikke lages (THREE mangler)'; return ut; }
    ut.i3d = true; const nye = [], droner = [];
    try {
      // 1. delene i sperra og posten, og dronen
      for (const n of ['dekk', 'blokk', 'tønne', 'branntønne', 'bål', 'telt', 'kasse', 'skilt', 'voll', 'mitr', 'drone']) { const g = S3.modell(n); krev(g && g.attributes.color && tri(g) >= 10 && tri(g) < 3500, `modellen «${n}»: ${g ? tri(g) : 'mangler'} trekanter`); }
      ut.målt.deler = 11;
      // 2. båtene
      const bt = {}; for (const t of B3.typer) { const g = B3.geo(t); bt[t] = Math.round(tri(g)); krev(g.attributes.color && bt[t] > 150 && bt[t] < 9000, `båten «${t}»: ${bt[t]} trekanter`);
        g.computeBoundingBox(); const b = g.boundingBox, L = b.max.y - b.min.y; krev(Math.abs(L - B3.MÅL[t].L) < B3.MÅL[t].L * .2 && b.min.z < 0 && b.max.z > B3.MÅL[t].F, `båten «${t}» har feil mål (lengde ${L.toFixed(1)} m)`); }
      ut.målt.båter = bt;
      // 3. siloene
      for (let v = 0; v < SI.REGLER.utgaver; v++) { const g = SI.modell(v); g.computeBoundingBox(); krev(g.attributes.color && tri(g) > 150 && tri(g) < 2500 && g.boundingBox.max.z > 9, `silo ${v}: ${tri(g)} trekanter`); }
      ut.målt.silo = SI.antall();
      // 4. en vegsperre og en røverpost i scenen
      const [sx, sy] = PrøveSted(R, 0, 0, 70, 70), før = S3.antall();
      const a = nyttLag('Vaktas vegsperre', u.cx + sx, u.cy + sy, 'rød'); a.sperre = true; a.kontrakt = 'vakt19'; a.ingenAI = true; ENHETER.push(a); nye.push(a);
      const b = nyttLag('Vaktas røverpost', u.cx + sx + 45, u.cy + sy + 45, 'rød'); b.post = 'vakt19'; b.ingenAI = true; ENHETER.push(b); nye.push(b);
      S3.oppdater3d(R); const etter = S3.antall(), nett = S3.nett();
      krev(etter.sperrer === før.sperrer + 1 && etter.poster === før.poster + 1 && etter.deler >= før.deler + 12 && nett.length >= 6 && nett.every(m => m.parent === R.scene), `sperra/posten står ikke i scenen: ${JSON.stringify(etter)}`);
      krev(nett.some(m => m.userData.sperre === 'flamme') && nett.some(m => m.userData.sperre === 'blokk') && nett.some(m => m.userData.sperre === 'voll'), 'flammer, betongblokker eller sandsekker mangler');
      ut.målt.sperre = { deler: etter.deler - før.deler, nett: nett.length };
      // 5. en drone i lufta (nettet lages i ramme-kroken)
      const dr = Enheter.nyDrone({ navn: 'Vaktas drone', x: u.cx + sx, y: u.cy + sy, mål: [u.cx + sx, u.cy + sy] }); dr.fase = 'over målet'; DRONER.push(dr); droner.push(dr);
      for (let i = 0; i < 40 && S3.droneNett().length < DRONER.length; i++) await vent(100);
      const dn = S3.droneNett(); krev(dn.length === DRONER.length && dn.every(m => m.parent === R.scene), `dronen fikk ikke fly i scenen (${dn.length} av ${DRONER.length})`);
      if (dn.length) { const m = dn[dn.length - 1], bakke = (hoyde3d(dr.x, dr.y, u) - u.h0) * R.EX; krev(m.visible && m.position.z > bakke + 60, 'dronen flyr ikke over bakken'); }
      ut.målt.drone = dn.length;
      R.renderer.render(R.scene, R.cam); const gl = R.renderer.getContext().getError(); krev(gl === 0, 'GL-feil ' + gl); ut.gl = gl;
      // 6. selvtest: uten lagene og dronen er alt borte igjen
      for (const s of nye.splice(0)) { const i = ENHETER.indexOf(s); if (i >= 0) ENHETER.splice(i, 1); } for (const q of droner.splice(0)) { const i = DRONER.indexOf(q); if (i >= 0) DRONER.splice(i, 1); }
      S3.oppdater3d(R); const tom = S3.antall(); krev(tom.sperrer === før.sperrer && tom.poster === før.poster && tom.deler === før.deler, 'sperra står igjen etter at laget er borte: ' + JSON.stringify(tom));
      for (let i = 0; i < 40 && S3.droneNett().length > DRONER.length; i++) await vent(100);
      krev(S3.droneNett().length === DRONER.length, 'flyet står igjen etter at dronen er borte');
      ut.målt.ryddet = true;
    } catch (e) { krev(false, 'feil: ' + e.message + ' ' + String(e.stack || '').split('\n')[1]); }
    finally {
      for (const s of nye) { const i = ENHETER.indexOf(s); if (i >= 0) ENHETER.splice(i, 1); } for (const q of droner) { const i = DRONER.indexOf(q); if (i >= 0) DRONER.splice(i, 1); }
      try { S3.oppdater3d(R); } catch (e) { /* ryddingen er ikke viktig */ } if (typeof skitten !== 'undefined') skitten = true;
    }
    return ut;
  });
  const navn = Object.keys(d.målt || {});
  if (!d.i3d) return { ok: !d.feil.length, tekst: d.feil.length ? d.feil.join('; ') : 'hoppet over: ' + (d.merk || '3D er av') };
  return { ok: !d.feil.length && navn.length >= 6, tekst: d.feil.length ? d.feil.join('; ') : `målt: ${navn.map(n => n + (d.målt[n] === true ? '' : ' ' + JSON.stringify(d.målt[n]))).join(', ')}, GL ${d.gl}` };
} };
