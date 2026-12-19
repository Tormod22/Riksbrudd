// VAKT «nye 3D-modeller» (19. des, brukeren: «lag enda flere 3D-modeller»): tankbil og tømmerbil (spill/kjoretoy3d.js), vrak etter
// ødelagte kjøretøy (spill/vrak.js), sivile biltyper (spill/biler3d.js) og campingplass, skytebane, gruve og bunker (spill/punkter3d.js).
// Krever at modellene finnes, har hjørnefarger og et rimelig antall trekanter; at en «Tankbil …» tegnes med tankbilmodellen; at et
// ødelagt kjøretøy etterlater vrak (og ikke gjør det når det er slått av – selvtest); at parkerte biler blir flere typer med traktor.
// Setter alt tilbake (kjøretøy, vrak, kratere, nettene i scenen). 3D-delene hoppes over og meldes når 3D er av.
module.exports = { navn: 'nye 3D-modeller: tankbil, tømmerbil, vrak, biler, camping, skytebane, gruve', kjør: async (pg) => {
  await pg.evaluate(require('../provehus.js'));
  const d = await pg.evaluate(async () => {
    const ut = { feil: [], målt: {}, i3d: false }, krev = (ok, tekst) => { if (!ok) ut.feil.push(tekst); return !!ok; };
    const tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
    const R = typeof R3 !== 'undefined' && R3 && R3.ut && typeof THREE !== 'undefined' ? R3 : null, u = R && R.ut;
    if (!R) { ut.merk = '3D er av – modellene kan ikke lages (THREE mangler)'; return ut; }
    ut.i3d = true;
    const K3 = window.Kjoretoy3d, B3 = window.Biler3d, P3 = window.Punkter3d, VS = window.VrakSpill;
    if (!krev(K3 && K3.vrak && K3.modellFor && B3 && P3 && P3.modeller && VS, 'Kjoretoy3d.vrak/Biler3d/Punkter3d.modeller/VrakSpill mangler')) return ut;
    const vrakFør = VS.liste().slice(), testFør = VS.test, krFør = window.Effekter3d && Effekter3d.kratere ? Effekter3d.kratere().length : 0, nye = [];
    try {
      // 1. kjøretøymodellene
      for (const t of ['tankbil', 'tømmerbil']) { const n = K3.trekanter(t); krev(K3.typer.includes(t) && n > 400 && n < 6000, `${t}: ${n} trekanter`); const g = K3.modell(t); krev(g !== K3.modell('lastebil') && !!g.attributes.color, `${t} har ikke egen modell med farger`); }
      krev(K3.modellFor({ type: 'lastebil', navn: 'Tankbilen for Prøve AS' }) === 'tankbil' && K3.modellFor({ type: 'lastebil', navn: 'Kolonne 1' }) === 'lastebil' && K3.modellFor({ type: 'tømmerbil', navn: 'x' }) === 'tømmerbil' && K3.modellFor({ type: 'ukjent' }) === 'lastebil', 'modellFor velger feil modell');
      ut.målt.kjøretøy = true;
      // 2. vrakmodellene: egne geometrier, mørke (svidd)
      for (const t of ['lastebil', 'stridsvogn', 'speiderbil', 'tankbil']) { const g = K3.vrak(t), C = g.attributes.color.array; let s = 0; for (let i = 0; i < C.length; i++) s += C[i];
        krev(g !== K3.modell(t) && s / C.length < .25 && tri(g) > 300, `vraket av ${t} er ikke svidd (snittfarge ${(s / C.length).toFixed(2)})`); }
      ut.målt.vrakmodell = true;
      // 3. sivile biler
      for (const t of B3.typer) { const n = B3.trekanter(t); krev(n > 300 && n < (t === 'traktorhenger' ? 2600 : 2000), `bil ${t}: ${n} trekanter`); }
      krev(B3.typer.length >= 7 && tri(B3.utbrent()) > 200 && B3.parkertType(5, 5, 104) === 'traktor' && B3.parkertType(5, 5, 203) === 'traktorhenger' && B3.parkertType(12, 30, 2) === B3.parkertType(12, 30, 2), 'biltypene/utbrent/traktor mangler');
      ut.målt.biltyper = B3.typer.length;
      // 4. campingplass, skytebane, gruve, bunker
      const M = P3.modeller(); for (const n of ['bunker', 'campingvogn', 'telt', 'resepsjon', 'standplass', 'skiver', 'gruveportal', 'steintipp']) { krev(M[n] && M[n].attributes.color && tri(M[n]) > 20 && tri(M[n]) < 1500, `modellen «${n}» mangler eller er for stor`); if (M[n]) M[n].dispose(); }
      const [sx, sy] = PrøveSted(R, 0, 0, 60, 60), z0 = (hoyde3d(sx + u.cx, sy + u.cy, u) - u.h0) * R.EX;
      const U = P3.utlegg(u, [sx, sy, z0, 0, 0], [sx, sy, z0, .5, 0], [sx, sy, z0, 0, 0]);
      krev(U.hytte.length <= 5 && U.stand.length === 5 && U.portal.length === 5 && Array.isArray(U.soner) && U.soner.length >= 2, 'utlegget gir ikke standplass, portal og ryddesoner');
      krev(P3.iSone([[0, 0, 100, 0, 9]], 50, 5) && !P3.iSone([[0, 0, 100, 0, 9]], 50, 12) && !P3.iSone([[0, 0, 100, 0, 9]], 115, 0), 'ryddesonen (skytefeltet) regnes feil');
      ut.målt.utlegg = { hytte: U.hytte.length / 5, vogner: U.vogn.length / 5, telt: U.telt.length / 5, skiver: U.skiver.length / 5, tipp: U.tipp.length / 5, soner: U.soner.length };
      // 5. tankbilen tegnes med sin egen modell
      const k = Kjoretoy.ny({ navn: 'Tankbilen for Vakta', type: 'lastebil', antall: 1, x: u.cx + sx, y: u.cy + sy }); KJORETOY.push(k); nye.push(k); kjøretøy3d();
      krev(R.kjMesh.tankbil && R.kjMesh.tankbil.count >= 1 && R.kjMesh.tankbil.geometry === K3.modell('tankbil'), 'tankbilen tegnes ikke med tankbilmodellen'); ut.målt.tankbil = true;
      KJORETOY.splice(KJORETOY.indexOf(k), 1); nye.pop();
      // 6. vrak: selvtest (slått av -> ingen vrak), så et ødelagt kjøretøy -> vrak i lista og i scenen
      // (treffene deles på kolonnen – en stridsvogn tåler mange: skyt til den er borte)
      const ødelegg = k => { for (let i = 0; i < 400 && KJORETOY.includes(k); i++) skadKjoretoy(k, 99, false, 'vakta'); return !KJORETOY.includes(k); };
      VS.tøm(); VS.test = false;
      const k1 = Kjoretoy.ny({ navn: 'Vakt A', type: 'speiderbil', antall: 1, side: 'rød', x: u.cx + sx + 30, y: u.cy + sy }); KJORETOY.push(k1); nye.push(k1); ødelegg(k1);
      krev(!KJORETOY.includes(k1), 'prøvebilen ble ikke ødelagt'); krev(VS.liste().length === 0, 'selvtest: det ble vrak selv om vrak er slått av i testene');
      VS.test = true;
      const k2 = Kjoretoy.ny({ navn: 'Vakt B', type: 'stridsvogn', antall: 2, side: 'rød', x: u.cx + sx + 30, y: u.cy + sy + 30 }); KJORETOY.push(k2); nye.push(k2); ødelegg(k2);
      krev(VS.liste().length === 2 && VS.liste().every(v => v.type === 'stridsvogn'), `to ødelagte stridsvogner ga ${VS.liste().length} vrak`);
      VS.oppdater3d(R); const nett = VS.nett();
      krev(VS.antall3d() === 2 && nett.length === 1 && nett[0].geometry === K3.vrak('stridsvogn') && nett[0].parent === R.scene, `vrakene står ikke i scenen (${VS.antall3d()})`);
      const lagret = Vrak.fraLagring(JSON.parse(JSON.stringify(Vrak.tilLagring(VS.liste())))); krev(lagret.length === 2, 'vrakene overlever ikke lagringen');
      ut.målt.vrak = VS.antall3d();
      // 7. parkerte biler i flere typer, med traktor
      const data = [], før = R.småMesh.length; for (let i = 0; i < 14; i++) data.push(sx + i * 6, sy - 20, z0, 0, i === 13 ? 101 : i % 9);
      const gr = B3.parker(R, new Float32Array(data), BILFARGER), lagt = R.småMesh.slice(før);
      krev(Object.keys(gr).length >= 3 && gr.traktor && gr.traktor.length === 1 && lagt.length === Object.keys(gr).length * 2 && lagt.reduce((a, m) => a + m.count, 0) === 28, 'parkerte biler: typene eller nettene stemmer ikke ' + JSON.stringify(Object.keys(gr)));
      ut.målt.parkert = Object.keys(gr).join('/');
      // tegn ett bilde med alt det nye i scenen: ingen GL-feil
      R.renderer.render(R.scene, R.cam); const gl = R.renderer.getContext().getError(); krev(gl === 0, 'GL-feil ' + gl); ut.gl = gl;
      for (const m of lagt) { R.scene.remove(m); m.material.dispose(); } R.småMesh.length = før;
    } catch (e) { krev(false, 'feil: ' + e.message + ' ' + String(e.stack || '').split('\n')[1]); }
    finally {
      for (const k of nye) { const i = KJORETOY.indexOf(k); if (i >= 0) KJORETOY.splice(i, 1); }
      VS.tøm(); for (const v of vrakFør) VS.liste().push(v); VS.test = testFør; VS.oppdater3d(R); VS.lagre();
      if (window.Effekter3d && Effekter3d.kratere) { const K = Effekter3d.kratere(); while (K.length > krFør) K.pop(); }
      kjøretøy3d();
    }
    return ut;
  });
  const navn = Object.keys(d.målt || {});
  if (!d.i3d) return { ok: true, tekst: 'hoppet over: ' + (d.merk || '3D er av') };
  return { ok: !d.feil.length && navn.length >= 7, tekst: d.feil.length ? d.feil.join('; ') : `målt: ${navn.map(n => n + (d.målt[n] === true ? '' : ' ' + JSON.stringify(d.målt[n]))).join(', ')}, GL ${d.gl}` };
} };
