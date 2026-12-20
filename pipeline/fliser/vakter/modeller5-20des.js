// VAKT «oljeterminaler i 3D» (20. des, brukeren: «lag enda flere 3D-modeller»; spill/terminal3d.js). Krever at reglene velger
// anleggene på land som prosesserer (og slår sammen flere navn på samme sted), at enhetene bare settes på ledige tomter med en
// fakkel i ytterkanten; at modellene (prosesstårn, tank, kuletanker, rørgate, fakkel og flamme) finnes med hjørnefarger og rimelige
// mål; at et tenkt anlegg står i scenen med flammen som eget nett uten lys, at tankene stopper deg (R3.hindre), og at alt er borte
// igjen når utsnittets egne enheter settes tilbake (selvtest). Også: et bygg over et jernbanespor blir tak på stolper
// (spill/sportak3d.js). 3D-delene hoppes over når 3D er av.
module.exports = { navn: 'oljeterminaler, perrongtak og havnelager i 3D', kjør: async (pg) => {
  const d = await pg.evaluate(async () => {
    const ut = { feil: [], målt: {}, i3d: false }, krev = (ok, tekst) => { if (!ok) ut.feil.push(tekst); return !!ok; };
    const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
    const T = window.Terminal3d; if (!krev(T && T.steder && T.enheter && T.vis, 'Terminal3d mangler')) return ut;
    // 1. reglene (også uten 3D)
    const o = (navn, type, fase, funksjon, x, y) => ({ e: { navn, type, fase, funksjon }, deler: [[x, y]], bb: [x, y, x, y] });
    const S = T.steder([o('A', 3, 'in service', 'landfall - processing', 1000, 2000), o('B', 3, 'in service', 'gas power plant', 1010, 2000), o('C', 3, 'in service', 'landfall', 9000, 0), o('D', 0, 'in service', 'processing', 0, 9000), o('E', 3, 'shut down', 'processing', 0, 0)]);
    krev(S.length === 1 && S[0].navn.join() === 'A,B', 'reglene valgte feil anlegg: ' + JSON.stringify(S));
    const E = T.enheter({ x: 1000, y: 2000 }, (X, Y) => X >= 1000), F = E.filter(e => e.type === 'fakkel');
    krev(E.length > 6 && E.every(e => e.X >= 1000) && F.length === 1 && Math.hypot(F[0].X - 1000, F[0].Y - 2000) > T.REGLER.radius * T.REGLER.fakkelFra, 'enhetene sto ikke bare på ledige tomter med fakkelen ytterst');
    krev(T.enheter({ x: 1000, y: 2000 }, () => false).length === 0, 'enheter uten ledig tomt');
    ut.målt.regler = E.length + ' enheter';
    if (typeof INFRA !== 'undefined' && INFRA && INFRA.olje) ut.målt.anlegg = T.steder(INFRA.olje).length;
    const R = typeof R3 !== 'undefined' && R3 && R3.ut && typeof THREE !== 'undefined' ? R3 : null, u = R && R.ut;
    if (!R) { ut.merk = '3D er av – bare reglene prøvd'; return ut; }
    ut.i3d = true;
    try {
      // 2. modellene
      const M = {}; for (const [n, lav, høy, topp0, topp1] of [['kolonner', 800, 4000, 40, 50], ['tank', 300, 2000, 14, 18], ['kuler', 400, 2500, 15, 19], ['rør', 500, 3500, 8, 12], ['fakkel', 400, 2500, 66, 76], ['flamme', 20, 200, 6, 9]]) {
        const g = T.modell(n); g.computeBoundingBox(); const b = g.boundingBox, r = Math.max(Math.hypot(b.min.x, b.min.y), Math.hypot(b.max.x, b.max.y));
        krev(g.attributes.color && tri(g) >= lav && tri(g) <= høy, `«${n}»: ${tri(g)} trekanter`); krev(b.max.z >= topp0 && b.max.z <= topp1, `«${n}» er ${b.max.z.toFixed(1)} m høy`);
        krev(n === 'tank' ? Math.max(b.max.x, b.max.y) <= T.REGLER.fri : r <= T.REGLER.fri + 1.5, `«${n}» går utenfor tomten (${r.toFixed(1)} m)`);
        if (n !== 'flamme') krev(b.min.z <= -2, `«${n}» har ikke såle ned i bakken`); M[n] = tri(g); }
      ut.målt.modeller = M;
      // 3. et tenkt anlegg i scenen
      const mine = () => R.scene.children.filter(m => m.userData && m.userData.kilde === 'terminal3d.js').length, før = mine(), hindreFør = [...R.hindre.values()].reduce((s, l) => s + l.length, 0);
      const A = { steder: 1, enheter: [{ type: 'tank', x: 40, y: 40, z: 1, a: 0, f: .2 }, { type: 'tank', x: 90, y: 40, z: 1, a: 0, f: .8 }, { type: 'kolonner', x: 40, y: 90, z: 1, a: .3, f: .5 }, { type: 'kuler', x: 90, y: 90, z: 1, a: 0, f: .5 },
        { type: 'rør', x: 140, y: 40, z: 1, a: 0, f: .5 }, { type: 'fakkel', x: 140, y: 90, z: 1, a: 0, f: .5 }] };
      T.vis(R, A);
      const N = T.nett(), flamme = N.find(m => m.userData.terminal === 'flamme');
      krev(N.length === 6 && N.every(m => m.parent === R.scene && m.isInstancedMesh), 'enhetene står ikke i scenen: ' + N.length + ' nett');
      krev(flamme && flamme.material.isMeshBasicMaterial && flamme.count === 1, 'flammen er ikke et eget nett uten lys');
      const a = T.antall(); krev(a.enheter === 5 && a.fakler === 1 && a.steder === 1, 'tellingen: ' + JSON.stringify(a));
      const tankHindre = new Set(); for (const l of R.hindre.values()) for (const q of l) if (q.terminal) tankHindre.add(q.P);
      krev(tankHindre.size === 2 && [...tankHindre].every(P => P.length === 8), 'tankene ligger ikke i hindringene (' + tankHindre.size + ')');
      // flammen blafrer: matrisen endres i ramme3d
      const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(); flamme.getMatrixAt(0, m0); await new Promise(r => setTimeout(r, 700)); flamme.getMatrixAt(0, m1);
      const pos = new THREE.Vector3().setFromMatrixPosition(m1); krev(Math.abs(pos.z - (1 + T.REGLER.fakkelHøyde + 3.2)) < .01, 'flammen sitter ikke på toppen av fakkelen');
      ut.målt.flamme = m0.equals(m1) ? 'står' : 'blafrer';
      ut.målt.trekanter = N.reduce((s, m) => s + tri(m.geometry) * m.count, 0);
      // 4. selvtest: utsnittets egne enheter tilbake, det tenkte anlegget og hindringene er borte
      T.vis(R, u.terminal3d || null);
      const hindreEtter = [...R.hindre.values()].reduce((s, l) => s + l.length, 0), egne = u.terminal3d ? T.nett().length : 0;
      krev(mine() === før && hindreEtter === hindreFør, `ikke ryddet: ${mine()} mot ${før} nett i scenen, ${hindreEtter} mot ${hindreFør} hindringer`);
      krev(!N.some(m => m.parent), 'de tenkte nettene står igjen i scenen'); ut.målt.ryddet = true; ut.målt.egne = egne;
      // 5. tak over jernbanesporene (spill/sportak3d.js): et tenkt perrongtak over et tenkt spor blir tak på stolper, og ryddes igjen
      const ST = window.Sportak3d; if (krev(ST && ST.erTak && ST.vis && ST.test, 'Sportak3d mangler')) {
        const G = ST.rutenett(ST.prøvepunkter([[[0, 0], [120, 0]]])), tak = [[30, -4], [70, -4], [70, 7], [30, 7]];
        krev(ST.erTak(tak, 5, G) && !ST.erTak([[30, 9], [70, 9], [70, 20], [30, 20]], 5, G) && !ST.erTak(tak, 25, G), 'reglene for tak over spor');
        const tak3 = () => R.scene.children.filter(m => m.userData && m.userData.kilde === 'sportak3d.js').length, før2 = tak3(); ST.vis(R, u, [{ P: tak, h: 5, i: 1 }]);
        const m = ST.nett(), a2 = ST.antall(); krev(m && m.parent === R.scene && tri(m.geometry) > 40 && a2.tak === 1 && a2.stolper >= 4, 'taket står ikke i scenen: ' + JSON.stringify(a2));
        if (m) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, bakke = (hoyde3d(50 + u.cx, 1 + u.cy, u) - u.h0) * R.EX; krev(b.max.z - bakke > 4 && b.max.z - bakke < 12, 'taket ligger ' + (b.max.z - bakke).toFixed(1) + ' m over bakken'); }
        ST.vis(R, u, u.sportak || null); krev(tak3() === før2, `ikke ryddet etter prøvetaket: ${tak3()} mot ${før2} i scenen`);
        krev(!m || !m.parent, 'prøvetaket står igjen i scenen'); ut.målt.sportak = a2.stolper + ' stolper, egne: ' + (u.sportak ? u.sportak.length : 0); }
      // 6. havnelageret (spill/havn3d.js) og hjullasteren ved pukkverkene (spill/industri3d.js)
      if (krev(window.Havn3d && Havn3d.lagerModell && Havn3d.plasser, 'Havn3d.lagerModell mangler')) { const g = Havn3d.lagerModell(); g.computeBoundingBox(); const b = g.boundingBox;
        krev(g.attributes.color && tri(g) >= 250 && tri(g) < 1200 && b.max.z > 6.5 && b.max.z < 8 && b.max.x < 12.5 && b.min.x > -8.4 && Math.abs(b.min.y) < 5.6 && b.max.y < 5.6, `havnelageret: ${tri(g)} trekanter, ${JSON.stringify([b.min.x, b.max.x, b.max.z].map(v => +v.toFixed(1)))}`);
        const pl = Havn3d.plasser(0, 0, (x, y) => y >= 2, () => 1.5, 8, 3); krev(pl && pl.lager && pl.lager.length === 5, 'havna fikk ikke lager på åpen plass'); ut.målt.havnelager = Math.round(tri(g)); g.dispose(); }
      if (window.Industri3d && Industri3d.modell) { const g = Industri3d.modell(5); krev(tri(g) > 500 && tri(g) < 1500, `pukkverket med hjullaster: ${tri(g)} trekanter`); ut.målt.pukkverk = Math.round(tri(g)); }
    } catch (e) { ut.feil.push('unntak: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
    return ut;
  });
  const n = Object.keys(d.målt || {}).length;
  return { ok: !d.feil.length && (!d.i3d || n >= 9), tekst: d.feil.length ? d.feil.join('; ') : (d.merk ? d.merk + ' · ' : '') + JSON.stringify(d.målt) };
} };
