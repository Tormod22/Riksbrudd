'use strict';
// (11. des 2026) Tingene i laget «punkt» i 3D (spill/punkter.js): radio-/telemaster (fagverk med antenner), vindturbiner (tårn, maskinhus og
// rotor som går rundt med vinden), bunkere (lav betongkloss, delvis i bakken) og vanntårn (søyle med tank). Fjellhyttene står alt som bygg.
// Kroker: KROKER.bygg3d (henter punktene fra hus-flisene z13), KROKER.sett3d (instansnett), KROKER.ramme3d (rotorene). THREE finnes først i 3D.
(function () {
  let mesh = [], rotor = null, turbiner = [], vinkel = 0, sistT = 0;
  const MAKS = { 2: 120, 3: 60, 4: 120, 5: 60 };
  KROKER.bygg3d.push(async u => {
    u.punkter3d = null; if (u.S > 4200 || typeof LAGFILER === 'undefined' || !LAGFILER || !LAGFILER.hus) return;
    const z = 13, sp = span(z), [x0, y0, x1, y1] = flisområde([u.cx - u.S, u.cy - u.S, u.cx + u.S, u.cy + u.S], z), ut = { 2: [], 3: [], 4: [], 5: [] }, sett = new Set();
    const fl = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fl.push(hentFlis('hus', z, x, y).then(t => [x, y, t]).catch(() => [x, y, null]));
    for (const [x, y, t] of await Promise.all(fl)) {
      if (!t || !t.punkt) continue; const minx = G.x0 + x * sp, maxy = G.y0 - y * sp, k = sp / 4096;
      for (const o of t.punkt.obj) { const p = o.e.p; if (!ut[p] || !o.deler[0]) continue; const [a, b] = o.deler[0][0], X = minx + a * k - u.cx, Y = maxy - b * k - u.cy;
        if (Math.abs(X) > u.S - 30 || Math.abs(Y) > u.S - 30) continue; const n = p + ':' + Math.round(X) + ':' + Math.round(Y); if (sett.has(n)) continue; sett.add(n);
        if (ut[p].length / 5 >= MAKS[p]) continue;
        const zz = (hoyde3d(X + u.cx, Y + u.cy, u) - u.h0) * R3.EX, h = +o.e.h || 0, ret = ((Math.abs(Math.round(X * 7 + Y * 13)) % 628) / 100);
        ut[p].push(X, Y, zz, ret, h); } }
    u.punkter3d = { mast: new Float32Array(ut[2]), turbin: new Float32Array(ut[3]), bunker: new Float32Array(ut[4]), tårn: new Float32Array(ut[5]) };
  });

  const boks = (x, y, z, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z + sz / 2); return g; };
  const sylinder = (x, y, z, r0, r1, h, n = 10) => { const g = new THREE.CylinderGeometry(r1, r0, h, n); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); return g; };
  // en stav (sylinder) fra a til b
  function stav(a, b, r) { const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length(), g = new THREE.CylinderGeometry(r, r, L, 4);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; }
  // fagverksmast med høyden 1 (skaleres i z): fire bein som smalner, stag hver tiende del, antenneplater øverst
  function mastGeo() {
    const L = [], b0 = .5, b1 = .12, n = 12;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) L.push(stav([sx * b0, sy * b0, 0], [sx * b1, sy * b1, 1], .016));
    for (let i = 1; i <= n; i++) { const t = i / (n + 1), w = (b0 + (b1 - b0) * t) * 2; L.push(boks(0, -w / 2, t, w, .012, .008), boks(0, w / 2, t, w, .012, .008), boks(-w / 2, 0, t, .012, w, .008), boks(w / 2, 0, t, .012, w, .008)); }
    L.push(boks(0, 0, 1, .02, .02, .08), boks(.13, 0, .9, .02, .12, .05), boks(-.13, 0, .9, .02, .12, .05), boks(0, .13, .84, .12, .02, .05));
    return samle(L);
  }
  KROKER.sett3d.push((u, R) => {
    for (const m of mesh) { R.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } mesh = []; rotor = null; turbiner = [];
    const A = u.punkter3d; if (!A) return;
    const d = new THREE.Object3D();
    const lag = (geo, farge, data, f) => { const n = data.length / 5; if (!n) { geo.dispose(); return null; } const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: farge }), n);
      for (let k = 0; k < n; k++) { f(d, data[k * 5], data[k * 5 + 1], data[k * 5 + 2], data[k * 5 + 3], data[k * 5 + 4]); d.updateMatrix(); m.setMatrixAt(k, d.matrix); }
      m.frustumCulled = false; m.userData.kilde = 'punkter3d.js'; R.scene.add(m); mesh.push(m); return m; };
    // master: høyden fra dataene (15–120 m), ellers 40 m; bredden følger høyden
    lag(mastGeo(), 0xb8bcc2, A.mast, (o, x, y, z, r, h) => { const H = Math.max(15, Math.min(120, h || 40)); o.position.set(x, y, z); o.rotation.set(0, 0, r); o.scale.set(H * .12, H * .12, H); });
    // vindturbiner: navet 0,62 av totalhøyden (ellers 80 m nav), tårnet smalner, maskinhuset peker mot vinden
    const vind = window.Vind3d && Vind3d.VIND ? Vind3d.VIND.retning || 0 : 0;
    lag(samle([sylinder(0, 0, 0, .042, .024, 1, 14), boks(-.02, 0, .985, .12, .045, .045)]), 0xe8e8e4, A.turbin, (o, x, y, z, r, h) => { const H = Math.max(40, Math.min(140, h ? h * .62 : 80)); o.position.set(x, y, z); o.rotation.set(0, 0, vind); o.scale.set(H, H, H);
      turbiner.push({ x: x + Math.cos(vind) * .055 * H, y: y + Math.sin(vind) * .055 * H, z: z + H * 1.007, H }); });
    if (turbiner.length) {
      const bl = []; for (let i = 0; i < 3; i++) { const g = boks(0, 0, .02, .015, .05, .5); g.rotateX(i * 2.094); bl.push(g); } bl.push(sylinder(0, 0, -.03, .03, .03, .06, 10).rotateY(Math.PI / 2));
      rotor = new THREE.InstancedMesh(samle(bl), new THREE.MeshLambertMaterial({ color: 0xf2f2ee }), turbiner.length); rotor.frustumCulled = false; rotor.userData.kilde = 'punkter3d.js'; rotor.userData.vind = vind;
      R.scene.add(rotor); mesh.push(rotor); snu(0); }
    // bunkere: betong, 6 × 4 m, 2,2 m høy, halvveis i bakken, med skyteskår
    lag(samle([boks(0, 0, -.9, 6, 4, 2.2), boks(2.95, 0, .55, .12, 2.2, .25)]), 0x8d8c86, A.bunker, (o, x, y, z, r) => { o.position.set(x, y, z); o.rotation.set(0, 0, r); o.scale.set(1, 1, 1); });
    // vanntårn: søyle og tank (22 m)
    lag(samle([sylinder(0, 0, 0, 1.6, 1.2, 15, 12), sylinder(0, 0, 15, 5.5, 6.5, 6, 16), sylinder(0, 0, 21, 6.5, 1, 1.6, 16)]), 0xc9c4b8, A.tårn, (o, x, y, z) => { o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); });
  });
  // rotorene: ca. 14 omdreininger i minuttet i frisk vind, stille i vindstille (Vind3d.VIND.fart m/s)
  function snu(a) {
    if (!rotor) return; const o = new THREE.Object3D(), r = rotor.userData.vind;
    for (let k = 0; k < turbiner.length; k++) { const t = turbiner[k]; o.position.set(t.x, t.y, t.z); o.rotation.set(0, 0, 0); o.rotateZ(r); o.rotateX(a + k * .7); o.scale.set(t.H, t.H, t.H); o.updateMatrix(); rotor.setMatrixAt(k, o.matrix); }
    rotor.instanceMatrix.needsUpdate = true;
  }
  KROKER.ramme3d.push(() => { if (!rotor) return; const t = performance.now() / 1000, dt = Math.min(.2, t - (sistT || t)); sistT = t;
    const v = window.Vind3d && Vind3d.VIND ? Vind3d.VIND.fart || 0 : 6; vinkel += dt * Math.min(1.6, Math.max(0, (v - 2) * .18)); snu(vinkel); });
  window.Punkter3d = { antall: () => mesh.reduce((s, m) => s + (m.count || 0), 0), turbiner: () => turbiner.length, vinkel: () => vinkel };
})();
