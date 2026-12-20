// VAKT «forlatte tog og fly» (20. des, brukeren: «lag enda flere 3D-modeller»): togene på sporene i 3D (spill/tog3d.js) og flyene på
// oppstillingsplassene (spill/fly3d.js, del 5), og utstyret ved industribyggene (spill/industri3d.js, del 6). Krever at de sju
// vogntypene finnes med hjørnefarger, rimelig antall trekanter og riktig lengde; at et prøvespor får et tog i scenen (ett instansnett
// per vogntype, vognene på skinnetoppen over bakken); at vognene stopper deg når du går (R3.hindre); og at alt er borte igjen når
// togene i utsnittet settes tilbake (selvtest). 3D-delene hoppes over når 3D er av.
module.exports = { navn: 'forlatte tog og fly, industriutstyr, lekeplasser', kjør: async (pg) => {
  await pg.evaluate(require('../provehus.js'));
  const d = await pg.evaluate(async () => {
    const ut = { feil: [], målt: {}, i3d: false }, krev = (ok, tekst) => { if (!ok) ut.feil.push(tekst); return !!ok; };
    const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
    const T = window.Tog3d; if (!krev(T && T.plasser && T.vis && T.VOGNER, 'Tog3d mangler')) return ut;
    const R = typeof R3 !== 'undefined' && R3 && R3.ut && typeof THREE !== 'undefined' ? R3 : null, u = R && R.ut;
    if (!R) { ut.merk = '3D er av – modellene kan ikke lages (THREE mangler)'; return ut; }
    ut.i3d = true;
    try {
      // 1. modellene
      const tr = {}; for (const t in T.VOGNER) { const g = T.modell(t); tr[t] = Math.round(tri(g)); g.computeBoundingBox(); const b = g.boundingBox, L = b.max.x - b.min.x;
        krev(g.attributes.color && tr[t] > 300 && tr[t] < 2500, `vogna «${t}»: ${tr[t]} trekanter`);
        krev(Math.abs(L - T.VOGNER[t].l) < 1.2 && b.min.z >= -.01 && b.max.z > 3 && b.max.z < 5.6 && b.max.y - b.min.y < 3.4, `vogna «${t}» har feil mål (lengde ${L.toFixed(1)} m, høyde ${b.max.z.toFixed(1)} m)`); }
      ut.målt.vogner = tr;
      // 2. et prøvespor på 400 m der det er plass, med høyden fra bakken – og et tog på det
      const [sx, sy] = PrøveSted(R, 0, 0, 420, 30), z = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R.EX, P = [];
      for (let i = 0; i <= 80; i++) P.push([sx + i * 5, sy + 15, z(sx + i * 5, sy + 15)]);
      const tog = T.plasser([{ P, el: true }], { cx: u.cx, cy: u.cy, sjanse: 1, maksTog: 1 }), V = [].concat(...tog.map(t => t.vogner));
      if (krev(tog.length === 1 && V.length >= 2, `prøvesporet fikk ikke tog (${tog.length} tog, ${V.length} vogner)`)) {
        T.vis(R, { tog, vogner: V }); const nett = T.nett(), n = nett.reduce((s, m) => s + m.count, 0);
        krev(nett.length >= 2 && nett.every(m => m.parent === R.scene && m.userData.kilde === 'tog3d.js') && n === V.length && T.antall().vogner === V.length, `toget står ikke i scenen (${nett.length} nett, ${n} av ${V.length} vogner)`);
        krev(V.every(v => v.z >= z(v.x, v.y) - 1.2 && v.z < z(v.x, v.y) + 3), 'vognene står ikke på bakken');
        // 3. vognene stopper deg når du går, og ved siden av er det fritt
        const v = V[0], nx = -Math.sin(v.a), ny = Math.cos(v.a);
        krev(hindring3d(v.x, v.y) && !hindring3d(v.x + nx * 6, v.y + ny * 6), 'vogna stopper deg ikke (eller sperrer ved siden av sporet)');
        ut.målt.tog = V.map(q => q.type).join(',');
        R.renderer.render(R.scene, R.cam); const gl = R.renderer.getContext().getError(); krev(gl === 0, 'GL-feil ' + gl); ut.gl = gl;
        // 4. selvtest: togene i utsnittet settes tilbake – prøvetoget og hindringene er borte
        T.vis(R, u.tog3d || null); const igjen = T.antall().vogner, ekte = u.tog3d ? u.tog3d.vogner.length : 0;
        krev(igjen === ekte && !(R.hindre.get(Math.floor(v.x / 20) + ',' + Math.floor(v.y / 20)) || []).some(q => q.tog && !ekte), `prøvetoget står igjen (${igjen} vogner, ${ekte} ekte)`);
        ut.målt.ryddet = true;
      }
      // 5. flyene: modellene, en prøveplass på 160 × 120 m med fly i scenen, flykroppen stopper deg, og alt settes tilbake
      const F = window.Fly3d; if (krev(F && F.plasser && F.vis, 'Fly3d mangler')) {
        const ft = {}; for (const t in F.TYPER) { const g = F.modell(t); ft[t] = Math.round(tri(g)); g.computeBoundingBox(); const b = g.boundingBox;
          krev(g.attributes.color && ft[t] > 200 && ft[t] < 2500 && Math.abs(b.max.x - b.min.x - F.TYPER[t].l) < 1.5 && Math.abs(b.max.y - b.min.y - F.TYPER[t].spenn) < 1.5 && b.min.z > -.05 && b.min.z < .3, `flyet «${t}»: ${ft[t]} trekanter, lengde ${(b.max.x - b.min.x).toFixed(1)} m, spenn ${(b.max.y - b.min.y).toFixed(1)} m`); }
        ut.målt.fly = ft;
        const [fx, fy] = PrøveSted(R, 0, 0, 160, 120), PL = [[fx, fy], [fx + 160, fy], [fx + 160, fy + 120], [fx, fy + 120]], fly = F.plasser(PL, { cx: u.cx, cy: u.cy });
        const zb = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R.EX; for (const f of fly) f.z = zb(f.x, f.y);
        if (krev(fly.length >= 2 && fly.some(f => f.type === 'rutefly'), `prøveplassen fikk ikke fly (${fly.length})`)) {
          F.vis(R, { fly }); const nett = F.nett(), n = nett.reduce((q, m) => q + m.count, 0), f0 = fly[0];
          krev(nett.length === 2 && nett.every(m => m.parent === R.scene && m.userData.kilde === 'fly3d.js') && n === fly.length && F.antall().fly === fly.length, `flyene står ikke i scenen (${nett.length} nett, ${n} av ${fly.length})`);
          krev(hindring3d(f0.x, f0.y) && !hindring3d(f0.x + Math.cos(f0.a + 1.57) * 9, f0.y + Math.sin(f0.a + 1.57) * 9), 'flykroppen stopper deg ikke (eller sperrer under vingen)');
          R.renderer.render(R.scene, R.cam); const gl2 = R.renderer.getContext().getError(); krev(gl2 === 0, 'GL-feil ' + gl2);
          F.vis(R, u.fly3d || null); krev(F.antall().fly === (u.fly3d ? u.fly3d.fly.length : 0) && !hindring3d(f0.x, f0.y), 'prøveflyene står igjen');
          ut.målt.flyplass = fly.length; }
      }
      // 6. utstyret ved industribyggene: de 14 gruppene og pipa, en prøveplass ved en tenkt vegg, og alt settes tilbake
      const I3 = window.Industri3d; if (krev(I3 && I3.plass && I3.vis, 'Industri3d mangler')) {
        const it = {}; for (const n of [...Object.keys(I3.NAVN).map(Number), 'pipe']) { const g = I3.modell(n); it[n] = Math.round(tri(g)); g.computeBoundingBox(); const b = g.boundingBox;
          krev(g.attributes.color && it[n] > 100 && it[n] < 1600 && b.min.z > -.1 && (n === 'pipe' ? b.max.z > 28 && b.max.x < 2 : b.max.x - b.min.x < 12.5 && b.max.y - b.min.y < 9.5 && b.max.z < 12.5), `industrigruppen «${n}»: ${it[n]} trekanter, ${(b.max.x - b.min.x).toFixed(1)} × ${(b.max.y - b.min.y).toFixed(1)} × ${b.max.z.toFixed(1)} m`); }
        ut.målt.industri = Object.keys(it).length;
        const [ix, iy] = PrøveSted(R, 0, 0, 40, 40), vegg = [[ix, iy], [ix + 40, iy], [ix + 40, iy + 14], [ix, iy + 14]], s = I3.plass(vegg, (x, y) => !(x >= ix && x <= ix + 40 && y >= iy && y <= iy + 14));
        if (krev(s && (s[1] < iy || s[1] > iy + 14), 'prøvebygget fikk ingen gårdsplass utenfor veggen')) { const zb = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R.EX;
          I3.vis(R, { bygg: 1, plasser: [{ ind: 1, x: s[0], y: s[1], z: zb(s[0], s[1]), a: s[2], f: .5 }], piper: [{ x: s[0] + 7, y: s[1], z: zb(s[0] + 7, s[1]), h: 1 }] });
          const nett = I3.nett(); krev(nett.length === 2 && nett.every(m => m.parent === R.scene && m.userData.kilde === 'industri3d.js') && I3.antall().plasser === 1 && I3.antall().piper === 1, `industriutstyret står ikke i scenen (${nett.length} nett)`);
          R.renderer.render(R.scene, R.cam); const gl3 = R.renderer.getContext().getError(); krev(gl3 === 0, 'GL-feil ' + gl3);
          I3.vis(R, u.industri3d || null); krev(I3.antall().plasser === (u.industri3d ? u.industri3d.plasser.length : 0), 'prøveutstyret står igjen'); ut.målt.gårdsplass = true; }
      }
      // 7. lekeplassene: modellene, utstyr på en prøveflate i scenen, og alt settes tilbake
      const L3 = window.Lek3d; if (krev(L3 && L3.lekeplass && L3.vis, 'Lek3d mangler')) {
        const lt = {}; for (const n of [...L3.SLAG, 'tennisnett']) { const g = L3.modell(n); lt[n] = Math.round(tri(g)); g.computeBoundingBox(); const b = g.boundingBox;
          krev(g.attributes.color && lt[n] > 40 && lt[n] < 700 && b.min.z > -.05 && b.max.z < 4, `lekeutstyret «${n}»: ${lt[n]} trekanter, ${b.max.z.toFixed(1)} m høyt`); }
        const [lx, ly] = PrøveSted(R, 0, 0, 30, 24), flate = [[lx, ly], [lx + 30, ly], [lx + 30, ly + 24], [lx, ly + 24]], ting = L3.lekeplass(flate, { cx: u.cx, cy: u.cy });
        if (krev(ting.length >= 3 && ting[0].slag === 'huske', `prøvelekeplassen fikk ikke utstyr (${ting.length})`)) { for (const t of ting) t.z = (hoyde3d(t.x + u.cx, t.y + u.cy, u) - u.h0) * R.EX;
          L3.vis(R, { ting, nett: [], plasser: 1 }); const nett = L3.nett();
          krev(nett.length >= 3 && nett.every(m => m.parent === R.scene && m.userData.kilde === 'lek3d.js') && L3.antall().ting === ting.length, `lekeutstyret står ikke i scenen (${nett.length} nett)`);
          R.renderer.render(R.scene, R.cam); const gl4 = R.renderer.getContext().getError(); krev(gl4 === 0, 'GL-feil ' + gl4);
          L3.vis(R, u.lek3d || null); krev(L3.antall().ting === (u.lek3d ? u.lek3d.ting.length : 0), 'prøveutstyret på lekeplassen står igjen'); ut.målt.lekeplass = ting.length; }
      }
    } catch (e) { krev(false, 'feil: ' + e.message + ' ' + String(e.stack || '').split('\n')[1]); }
    finally { try { T.vis(R, u.tog3d || null); if (window.Fly3d) Fly3d.vis(R, u.fly3d || null); if (window.Industri3d) Industri3d.vis(R, u.industri3d || null); if (window.Lek3d) Lek3d.vis(R, u.lek3d || null); } catch (e) { /* ryddingen er ikke viktig */ } if (typeof skitten !== 'undefined') skitten = true; }
    return ut;
  });
  const navn = Object.keys(d.målt || {});
  if (!d.i3d) return { ok: !d.feil.length, tekst: d.feil.length ? d.feil.join('; ') : 'hoppet over: ' + (d.merk || '3D er av') };
  return { ok: !d.feil.length && navn.length >= 8, tekst: d.feil.length ? d.feil.join('; ') : `målt: ${navn.map(n => n + (d.målt[n] === true ? '' : ' ' + JSON.stringify(d.målt[n]))).join(', ')}, GL ${d.gl}` };
} };
