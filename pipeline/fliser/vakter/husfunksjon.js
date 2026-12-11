// VAKT «husfunksjon» (11. des): et overtatt hus gjør nytte etter bygningstypen fra Matrikkelen (spill/husfunksjon.js,
// husfunksjon-visning.js). Legger prøvehus rett inn i «riksbrudd-overtak» (HusvernSpill.overtatt()) langt fra leiren og måler:
// strøm fra kraftstasjonen, plass til diesel, radar, leging ved sykehuset, slokking ved brannstasjonen, moral fra tilfluktsrommet,
// vann fra vannverket – og at et hus uten betalt funksjon (o.fb) eller som ennå settes i stand, ikke gjør noe. Selvtest: med
// funksjonene slått av (tom liste) skal målingene ikke slå ut. Setter alt tilbake.
module.exports = { navn: 'husfunksjon: overtatte hus virker etter bygningstypen', kjør: async (pg) => {
  const d = await pg.evaluate(async () => {
    const ut = { feil: [], målt: {} }, krev = (ok, tekst) => { if (!ok) ut.feil.push(tekst); };
    const HS = window.HusfunksjonSpill, HV = window.HusvernSpill, L = window.LeirSpill && LeirSpill.tilstand(), S = window.OppstartSpill && OppstartSpill.tilstand();
    if (!HS || !HV || !HV.overtatt || !L || !S || !S.leir) { krev(false, 'HusfunksjonSpill/HusvernSpill/leiren mangler'); return ut; }
    const OL = HV.overtatt(), husFør = JSON.stringify(OL.hus), X = S.leir.x + 40000, Y = S.leir.y + 40000;
    const lag = ENHETER.find(s => s.side === 'blå' && levende(s) && !s.karakter && Array.isArray(s.menn) && s.menn.length);
    const lagFør = lag && { x: lag.x, y: lag.y, sti: lag.sti, hp: lag.menn.map(m => m.hp) };
    const V = window.VerdenSpill && VerdenSpill.tilstand ? VerdenSpill.tilstand() : null, brannFør = V && V.brann ? JSON.stringify(V.brann) : null;
    const fiende = (dx, dy) => ({ navn: 'Prøvefiende', side: 'rød', x: X + dx, y: Y + dy, menn: [{ hp: 1 }] });
    const ser = e => KROKER.ser.some(f => { try { return f(e); } catch (er) { return false; } });
    const måling = () => { HS.oppdater(); return { kw: Leir.nettKW ? Leir.nettKW(L) : 0, tank: Leir.kapasitet ? Leir.kapasitet(L) : 0, ser: ser(fiende(4000, 0)), moral: (FolkSpill.valg().moralTillegg || 0),
      vann: window.OverlevSpill && OverlevSpill.brønner ? OverlevSpill.brønner() : null }; };
    try {
      HS.kobl();
      for (const k of Object.keys(OL.hus)) delete OL.hus[k];
      const før = måling();
      // hus uten betalt funksjon og hus som settes i stand: ingenting
      OL.hus[990001] = { bruk: 'utpost', navn: 'Prøve uten funksjon', c: [X, Y], mt: 221, senger: 0, lager: 0 };
      OL.hus[990002] = { bruk: 'utpost', navn: 'Prøve i arbeid', c: [X, Y], mt: 221, fb: true, klar: (typeof tid !== 'undefined' ? tid : 0) + 600, senger: 0, lager: 0 };
      const ingen = måling(); krev(ingen.kw === før.kw, `hus uten betalt funksjon eller i arbeid ga strøm (${før.kw} -> ${ingen.kw} kW)`);
      for (const k of Object.keys(OL.hus)) delete OL.hus[k];
      const legg = (i, mt, dx, dy) => { OL.hus[i] = { bruk: 'utpost', navn: 'Prøvehus ' + mt, c: [X + dx, Y + dy], mt, fb: true, senger: 0, lager: 0 }; };
      legg(990011, 221, 0, 0); legg(990012, 323, 0, 0); legg(990013, 824, 0, 0); legg(990014, 719, 0, 0); legg(990015, 822, 0, 0); legg(990016, 825, 0, 0); legg(990017, 216, 0, 0);
      const etter = måling(); ut.før = før; ut.etter = etter;
      if (Math.abs(etter.kw - før.kw - Husfunksjon.FUNKSJON.kraft.kw) < 1e-6) ut.målt.kraft = etter.kw - før.kw; else krev(false, `kraftstasjonen ga ${etter.kw - før.kw} kW`);
      if (Math.abs(etter.tank - før.tank - Husfunksjon.FUNKSJON.drivstoff.diesel) < 1e-6) ut.målt.diesel = etter.tank - før.tank; else krev(false, `bensinstasjonen ga ${etter.tank - før.tank} l plass`);
      if (!før.ser && etter.ser) ut.målt.radar = true; else krev(false, `radaren: før ${før.ser}, etter ${etter.ser}`);
      if (etter.moral - før.moral >= 4.9) ut.målt.moral = etter.moral - før.moral; else krev(false, `tilfluktsrommet ga moral ${etter.moral - før.moral}`);
      if (før.vann != null) { if (etter.vann > før.vann) ut.målt.vann = true; else krev(false, `vannverket: brønner ${før.vann} -> ${etter.vann}`); }
      // leging: et lag med sårede ved sykehuset
      if (lag) { lag.x = X + 20; lag.y = Y; lag.sti = null; for (const m of lag.menn) m.hp = .5; HS.steg(60);
        const snitt = lag.menn.reduce((s, m) => s + m.hp, 0) / lag.menn.length; if (snitt > .7) ut.målt.leging = snitt; else krev(false, `sykehuset leget ikke (snitt ${snitt.toFixed(2)})`); }
      // slokking: ei brannrute ved brannstasjonen
      if (V && V.brann && V.brann.celler && window.Verden) { const r = Verden.REGLER.brann.rute, k = Math.floor(X / r) + ',' + Math.floor(Y / r); V.brann.celler[k] = { fra: 0, til: 1e9 };
        for (let n = 0; n < 40 && V.brann.celler[k]; n++) HS.steg(10); if (!V.brann.celler[k]) ut.målt.brann = true; else krev(false, 'brannstasjonen slokket ikke brannruta på 400 min'); }
      // et tettsted dere holder, med sykehus (spill/viktigebygg.js): lokal leging der, men ingen strøm eller moral
      if (window.ViktigebyggSpill && typeof INFRA !== 'undefined' && INFRA && INFRA.tettsted && INFRA.tettsted.length && window.TETTSTEDER) {
        const by = INFRA.tettsted[0], hadde = TETTSTEDER.has(by.e.id), tFør = TETTSTEDER.get(by.e.id), nk = 'id' + by.e.id, bufFør = ViktigebyggSpill.buffer().get(nk);
        try { for (const k of Object.keys(OL.hus)) delete OL.hus[k];
          ViktigebyggSpill.buffer().set(nk, { antall: 1, tekst: 'Sykehus', bygg: [{ mt: 719, x: X + 900, y: Y, i: 990077 }] }); TETTSTEDER.set(by.e.id, { ...(tFør || { inntar: null }), eier: 'blå' });
          await new Promise(r => setTimeout(r, 3100)); HS.oppdater(); const lok = HS.aktive().filter(q => q.lokal), m = måling();
          if (lok.some(q => q.f === 'sykehus') && m.kw === før.kw && m.moral === før.moral) ut.målt.tettsted = true; else krev(false, `tettstedet med sykehus: ${JSON.stringify(lok)} kw ${m.kw} moral ${m.moral}`);
        } finally { if (hadde) TETTSTEDER.set(by.e.id, tFør); else TETTSTEDER.delete(by.e.id); if (bufFør) ViktigebyggSpill.buffer().set(nk, bufFør); else ViktigebyggSpill.buffer().delete(nk); }
      }
      // selvtest: uten husene er alt som før
      for (const k of Object.keys(OL.hus)) delete OL.hus[k];
      const tom = måling(); krev(tom.kw === før.kw && tom.tank === før.tank && tom.ser === før.ser, 'selvtest: uten husene er målingene ikke som før');
      // panelet i plantegningen sier hva huset gjør
      try { const h = { i: 990099, m: { etasjer: [] }, Pv: [[X, Y], [X + 10, Y], [X + 10, Y + 10], [X, Y + 10]], info: { mt: 719 } }; const html = HV.rad(h, 0) || ''; if (/Sykehus:/.test(html)) ut.målt.panel = true; else krev(false, 'plantegningens rad nevner ikke funksjonen'); } catch (e) { krev(false, 'rad: ' + e.message); }
      ut.antall = Object.keys(ut.målt).length;
    } finally {
      for (const k of Object.keys(OL.hus)) delete OL.hus[k]; Object.assign(OL.hus, JSON.parse(husFør)); HV.lagre && HV.lagre(); HS.oppdater();
      if (lag && lagFør) { lag.x = lagFør.x; lag.y = lagFør.y; lag.sti = lagFør.sti; lag.menn.forEach((m, i) => { m.hp = lagFør.hp[i]; }); }
      if (V && brannFør) V.brann = JSON.parse(brannFør);
    }
    return ut;
  });
  const navn = Object.keys(d.målt || {});
  return { ok: !d.feil.length && navn.length >= 6, tekst: d.feil.length ? d.feil.join('; ') : `målt: ${navn.join(', ')}` };
} };
