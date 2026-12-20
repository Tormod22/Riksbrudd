// VAKT «perronger ved jernbanestasjonene» (20. des, brukeren: «lag enda flere 3D-modeller»; spill/stasjon3d.js). Krever at
// utstyret (leskur, benk, søppelkasse, lykt, skilt, klokke, automat) finnes med hjørnefarger og rimelige mål; at et prøvespor med et
// tenkt stasjonsbygg ved siden av får perrong i scenen (dekket, utstyret og navneskiltet), at dekket ligger over skinnene og
// utstyret oppå dekket; at du kan gå oppå perrongen (Liv3d.dekke gir høyden der, og ingenting i sporet); og at alt er borte igjen
// når stasjonene i utsnittet settes tilbake (selvtest). 3D-delene hoppes over når 3D er av.
module.exports = { navn: 'perronger, kirkegårder, hageting og fotballbaner', kjør: async (pg) => {
  await pg.evaluate(require('../provehus.js'));
  const d = await pg.evaluate(async () => {
    const ut = { feil: [], målt: {}, i3d: false }, krev = (ok, tekst) => { if (!ok) ut.feil.push(tekst); return !!ok; };
    const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
    const S = window.Stasjon3d; if (!krev(S && S.plasser && S.vis && S.dekke, 'Stasjon3d mangler')) return ut;
    // reglene virker også uten 3D
    const rett = { P: Array.from({ length: 41 }, (_, i) => [i * 5, 0, 0]) }, hus0 = { O: [[90, 12], [110, 12], [110, 20], [90, 20]], i: 5, mt: 412 };
    const A0 = S.plasser([hus0], [rett], { navn: () => 'Prøve' });
    krev(A0.length === 1 && A0[0].perronger[0].pts.every(p => p.ny > .99) && A0[0].perronger[0].ting.some(t => t.slag === 'leskur'), 'reglene ga ikke perrong med leskur på byggets side');
    krev(S.plasser([Object.assign({}, hus0, { mt: 111 })], [rett]).length === 0, 'et bolighus fikk perrong');
    const R = typeof R3 !== 'undefined' && R3 && R3.ut && typeof THREE !== 'undefined' ? R3 : null, u = R && R.ut;
    if (!R) { ut.merk = '3D er av – modellene kan ikke lages (THREE mangler)'; return ut; }
    ut.i3d = true;
    try {
      // 1. modellene
      const MÅL = { leskur: [4.6, 3], benk: [2, 1.2], søppel: [.7, 1], lykt: [1.4, 5.6], skiltfot: [2.8, 3], klokke: [.9, 4], automat: [1, 2] }, tr = {};
      for (const n in MÅL) { const g = S.modell(n); tr[n] = Math.round(tri(g)); g.computeBoundingBox(); const b = g.boundingBox;
        krev(g.attributes.color && tr[n] >= 40 && tr[n] < 900 && b.min.z > -.05 && b.max.x - b.min.x <= MÅL[n][0] && b.max.z <= MÅL[n][1], `«${n}»: ${tr[n]} trekanter, ${(b.max.x - b.min.x).toFixed(1)} m bred, ${b.max.z.toFixed(1)} m høy`); }
      ut.målt.modeller = tr;
      // 2. et prøvespor på 200 m der det er plass, et tenkt stasjonsbygg 14 m fra sporet, og perrongen i scenen
      const [sx, sy] = PrøveSted(R, 0, 0, 210, 50), z = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R.EX, P = [];
      for (let i = 0; i <= 40; i++) P.push([sx + i * 5, sy + 10, z(sx + i * 5, sy + 10)]);
      const hus = { O: [[sx + 90, sy + 22], [sx + 110, sy + 22], [sx + 110, sy + 30], [sx + 90, sy + 30]], i: 4242412, mt: 412 };
      const A = S.plasser([hus], [{ P, el: true }], { navn: () => 'Prøvestad' });
      if (krev(A.length === 1 && A[0].perronger.length === 1 && A[0].perronger[0].lengde >= 60, `prøvesporet fikk ikke perrong (${A.length})`)) {
        const pr = A[0].perronger[0], før = u.stasjon3d || null; u.stasjon3d = A; S.vis(R, A);
        const nett = S.nett(), slag = nett.map(m => m.userData.stasjon), tall = S.antall();
        krev(nett.every(m => m.parent === R.scene && m.userData.kilde === 'stasjon3d.js') && ['dekke', 'leskur', 'skiltfot', 'lykt', 'lykthode', 'benk', 'klokke', 'automat', 'navn'].every(s => slag.includes(s)), 'perrongen står ikke i scenen: ' + slag.join(','));
        krev(tall.stasjoner === 1 && tall.perronger === 1 && tall.ting === pr.ting.length && tall.ting >= 9, 'feil antall: ' + JSON.stringify(tall));
        const navn = nett.find(m => m.userData.stasjon === 'navn'); krev(navn && navn.userData.navn === 'Prøvestad' && navn.material.map && tri(navn.geometry) === 8, 'navneskiltet mangler (to skilt med to sider)');
        // dekket ligger over skinnetoppen, og utstyret står oppå dekket
        krev(pr.pts.every(p => { const s = S.nær(P, S.lengder(P), p.x, p.y); return p.z > s.z + .9 && p.z < s.z + 1.3; }), 'dekket ligger ikke en drøy halvmeter over skinnetoppen');
        krev(pr.ting.every(t => Math.abs(S.høyde(pr, t.x, t.y) - t.z) < .05), 'utstyret står ikke oppå dekket');
        // 3. du går oppå perrongen: høyden der, ingenting i sporet eller bak perrongen
        const m = S.punkt(pr, pr.s0, 1.5), spor = S.punkt(pr, pr.s0, -1.7), bak = S.punkt(pr, pr.s0, pr.bredde + 1.5), D = Liv3d.dekke;
        krev(D.stasjon && Math.abs(D(u, m.x, m.y) - m.z) < .05 && (D(u, spor.x, spor.y) === null || D(u, spor.x, spor.y) < m.z - .4) && (D(u, bak.x, bak.y) === null || D(u, bak.x, bak.y) < m.z - .2), 'Liv3d.dekke gir ikke perrongens høyde (eller gir den i sporet)');
        const e = pr.pts[pr.pts.length - 1], rx = e.x + e.tx * 3.5 + e.nx * (S.REGLER.kant + 1.2), ry = e.y + e.ty * 3.5 + e.ny * (S.REGLER.kant + 1.2), hr = D(u, rx, ry);
        krev(hr !== null && hr < e.z - .25 && hr > e.z - .8, 'rampa i enden heller ikke ned (' + hr + ' mot ' + e.z + ')');
        R.renderer.render(R.scene, R.cam); const gl = R.renderer.getContext().getError(); krev(gl === 0, 'GL-feil ' + gl); ut.gl = gl;
        ut.målt.perrong = Math.round(pr.lengde) + ' m, ' + pr.ting.length + ' ting'; ut.målt.trekanter = Math.round(nett.reduce((s, q) => s + tri(q.geometry) * (q.count || 1), 0));
        krev(ut.målt.trekanter < 12000, 'for mange trekanter: ' + ut.målt.trekanter);
        // 4. selvtest: stasjonene i utsnittet settes tilbake – prøveperrongen er borte, og du går ikke lenger oppå den
        u.stasjon3d = før; S.vis(R, før);
        const igjen = S.antall().stasjoner, ekte = før ? før.length : 0, h2 = D(u, m.x, m.y);
        krev(igjen === ekte && (h2 === null || Math.abs(h2 - m.z) > .05 || ekte > 0), `prøveperrongen står igjen (${igjen} stasjoner, ${ekte} ekte)`);
        ut.målt.ryddet = true;
      }
      // 5. kirkegårdene (spill/kirkegard3d.js): modellene, en tenkt kirke der det er plass, gravene i scenen på bakken, og alt settes tilbake
      const KG = window.Kirkegard3d; if (krev(KG && KG.plass && KG.vis, 'Kirkegard3d mangler')) {
        const kt = {}; for (const n of ['bue', 'lav', 'høy', 'kors', 'mur', 'port']) { const g = KG.modell(n); kt[n] = Math.round(tri(g)); g.computeBoundingBox(); const b = g.boundingBox;
          krev(g.attributes.color && kt[n] >= 30 && kt[n] < 400 && b.min.z < -.05 && b.max.z > .5 && b.max.z < 1.6, `kirkegården «${n}»: ${kt[n]} trekanter, ${b.max.z.toFixed(2)} m høy`); }
        ut.målt.gravsteiner = kt;
        const [kx, ky] = PrøveSted(R, 0, 0, 40, 44), zb = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R.EX;
        const kirke = [[kx + 8, ky + 4], [kx + 32, ky + 4], [kx + 32, ky + 16], [kx + 8, ky + 16]], inni = (x, y) => x > kx + 8 && x < kx + 32 && y > ky + 4 && y < ky + 16;
        krev(KG.velg({ kl: 'kirke', mt: 671 }, 300) && !KG.velg({ kl: 'kirke', mt: 672 }, 300), 'bedehus får kirkegård (eller kirker får ingen)');
        const k = KG.plass(kirke, (x, y) => !inni(x, y) && y > ky + 10);
        if (krev(k && k.y > ky + 16 && k.b >= 9, 'den tenkte kirka fikk ingen kirkegård på nordsiden')) { const G = KG.gravene(k, 4242);
          for (const s of [...G.steiner, ...G.mur, G.port]) s.z = zb(s.x, s.y);
          KG.vis(R, { steiner: G.steiner, mur: G.mur, porter: [G.port], antall: 1 }); const nett = KG.nett(), tall = KG.antall();
          krev(nett.length >= 5 && nett.every(m => m.parent === R.scene && m.userData.kilde === 'kirkegard3d.js') && nett.reduce((s, m) => s + m.count, 0) === G.steiner.length + G.mur.length + 1, `kirkegården står ikke i scenen (${nett.length} nett)`);
          krev(tall.kirkegårder === 1 && tall.steiner === G.steiner.length && tall.steiner >= 15 && tall.mur >= 10, 'feil antall på kirkegården: ' + JSON.stringify(tall));
          krev(G.steiner.every(s => !inni(s.x, s.y) && Math.abs(s.z - zb(s.x, s.y)) < .01), 'gravsteinene står ikke på bakken utenfor kirka');
          const kTri = Math.round(nett.reduce((s, q) => s + tri(q.geometry) * q.count, 0)); krev(kTri < 9000, 'for mange trekanter på kirkegården: ' + kTri); ut.målt.kirkegård = G.steiner.length + ' graver, ' + kTri + ' trekanter';
          R.renderer.render(R.scene, R.cam); const gl3 = R.renderer.getContext().getError(); krev(gl3 === 0, 'GL-feil ' + gl3);
          KG.vis(R, u.kirkegard3d || null); krev(KG.antall().steiner === (u.kirkegard3d ? u.kirkegard3d.steiner.length : 0), 'prøvekirkegården står igjen'); }
      }
      // 6. tingene i hagene (spill/hage3d.js): modellene, et tenkt hus med en ting ved veggen, og alt settes tilbake
      const HG = window.Hage3d; if (krev(HG && HG.plass && HG.vis && HG.velg, 'Hage3d mangler')) {
        const ht = {}; for (const n of HG.SLAG) { const g = HG.modell(n); ht[n] = Math.round(tri(g)); g.computeBoundingBox(); const b = g.boundingBox;
          krev(g.attributes.color && ht[n] >= 100 && ht[n] < 1100 && b.min.z > -.05 && b.max.z > .6 && b.max.z < 3.4 && b.max.x - b.min.x < 8.6, `hagetingen «${n}»: ${ht[n]} trekanter, ${(b.max.x - b.min.x).toFixed(1)} m bred, ${b.max.z.toFixed(1)} m høy`); }
        ut.målt.hage = ht;
        const [hx, hy] = PrøveSted(R, 0, 0, 30, 28), zb = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R.EX;
        const hus = [[hx + 9, hy + 10], [hx + 21, hy + 10], [hx + 21, hy + 18], [hx + 9, hy + 18]], inni = (x, y) => x > hx + 7 && x < hx + 23 && y > hy + 8 && y < hy + 20;
        const p = HG.plass(hus, (x, y) => !inni(x, y), HG.REGLER.radius.trampoline, 4242);
        if (krev(p && !inni(p[0], p[1]), 'det tenkte huset fikk ingen plass i hagen')) {
          const ting = HG.SLAG.map((slag, k) => ({ slag, x: p[0] + k * .01, y: p[1], z: zb(p[0], p[1]), a: p[2], f: .4 })); HG.vis(R, ting); const nett = HG.nett();
          krev(nett.length === HG.SLAG.length && nett.length >= 6 && nett.every(m => m.parent === R.scene && m.userData.kilde === 'hage3d.js' && m.count === 1) && HG.antall().ting === HG.SLAG.length, `hagetingene står ikke i scenen (${nett.length} nett)`);
          R.renderer.render(R.scene, R.cam); const gl4 = R.renderer.getContext().getError(); krev(gl4 === 0, 'GL-feil ' + gl4);
          HG.vis(R, u.hage3d || null); krev(HG.antall().ting === (u.hage3d ? u.hage3d.length : 0), 'prøvetingene står igjen i hagen'); ut.målt.hageplass = true; }
        let tr = 0; for (let i = 1; i <= 400; i++) if (HG.velg({ kl: 'hus', i, tett: 60 }, 120) === 'trampoline' || HG.velg({ kl: 'hytte', i }, 60) === 'trampoline') tr++; krev(tr === 0, 'trampoliner i bykjernen eller ved hytter');
      }
      // 7. fotballbanene (spill/lek3d.js): hjørneflagg og innbytterbenker på en tenkt bane, og alt settes tilbake
      const LK = window.Lek3d; if (krev(LK && LK.fotball && LK.vis, 'Lek3d.fotball mangler')) {
        for (const n of ['hjørneflagg', 'innbytter']) { const g = LK.modell(n); g.computeBoundingBox(); krev(g.attributes.color && tri(g) >= 20 && tri(g) < 400 && g.boundingBox.max.z > 1.3 && g.boundingBox.max.z < 2.6, `fotballutstyret «${n}»: ${tri(g)} trekanter`); }
        const F = LK.fotball({ sx: 0, sy: 0, ux: 1, uy: 0, vx: 0, vy: 1, lu: 100, lv: 64 }); for (const t of F) t.z = 0;
        krev(F.filter(t => t.slag === 'hjørneflagg').length === 4 && F.filter(t => t.slag === 'innbytter').length === 2, 'banen fikk ikke fire flagg og to benker');
        LK.vis(R, { ting: F, nett: [], plasser: 0 }); krev(LK.nett().length === 2 && LK.nett().every(m => m.parent === R.scene), 'fotballutstyret står ikke i scenen');
        LK.vis(R, u.lek3d || null); ut.målt.fotball = F.length;
        // 8. barnehagens uteområde: lekeapparater og stakitt inntil en vegg på et tenkt bygg
        if (krev(LK.gård && LK.barnehage, 'Lek3d.gård mangler')) {
          const g = LK.gård([[-10, -6], [10, -6], [10, 6], [-10, 6]]), T = g ? LK.barnehage(g, 77) : []; for (const t of T) t.z = 0;
          const st = LK.modell('stakitt'); st.computeBoundingBox();
          krev(st.attributes.color && tri(st) >= 60 && tri(st) < 400 && st.boundingBox.max.z > .8 && st.boundingBox.max.z < 1.3, `stakittet: ${tri(st)} trekanter`);
          krev(g && T.filter(t => t.slag !== 'stakitt').length === 4 && T.filter(t => t.slag === 'stakitt').length >= 12, 'barnehagen fikk ikke fire apparater og stakitt');
          LK.vis(R, { ting: T, nett: [], plasser: 0, barnehager: 1 }); krev(LK.nett().length === 5 && LK.antall().barnehager === 1 && LK.nett().every(m => m.parent === R.scene), 'barnehagens uteområde står ikke i scenen');
          const sg = LK.gård([[-20, -8], [20, -8], [20, 8], [-20, 8]], () => true, null, null, LK.REGLER.skole), ST = sg ? LK.skolegård(sg, 9) : []; for (const t of ST) t.z = 0;
          const kv = LK.modell('kurv'); kv.computeBoundingBox(); krev(kv.attributes.color && tri(kv) >= 60 && tri(kv) < 500 && kv.boundingBox.max.z > 3 && kv.boundingBox.max.z < 4.3, `basketkurven: ${tri(kv)} trekanter`);
          krev(ST.filter(t => t.slag === 'kurv').length === 2 && ST.some(t => t.slag === 'bordtennis'), 'skolegården fikk ikke to kurver og bordtennisbord');
          LK.vis(R, { ting: ST, nett: [], plasser: 0, skoler: 1 }); krev(LK.nett().length === 3 && LK.antall().skoler === 1, 'skolegården står ikke i scenen');
          LK.vis(R, u.lek3d || null); ut.målt.barnehage = T.length; ut.målt.skolegård = ST.length; } }
    } catch (e) { ut.feil.push('unntak: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
    return ut;
  });
  const n = Object.keys(d.målt || {}).length;
  return { ok: !d.feil.length && (!d.i3d || n >= 11), tekst: d.feil.length ? d.feil.join('; ') : (d.merk ? d.merk + ' · ' : '') + JSON.stringify(d.målt) };
} };
