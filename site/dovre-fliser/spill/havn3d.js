'use strict';
// (19. des 2026, brukeren: «lag enda flere 3D-modeller») HAVNENE I 3D (docs/modeller-liste.md nr. 204–205): ved hver havn i kaidataene
// (spill/kaier.js: type 3 havn og 4 ferjeterminal, eller kai på minst 150 m) står det containere i stabler på land og en kaikran ved
// kanten. Stedet letes opp rundt kaipunktet: på land under 8 moh., ikke i vann, ikke inntil hus eller på veg, med plass til stabelen.
// Alt fast etter plassen (samme havn ser lik ut hver gang). Ett instansnett for containerne (fargen per container) og ett for kranene.
// Kroker: KROKER.bygg3d (plassene, rydder trær), KROKER.sett3d (nettene). Bare når utsnittet er nært (S ≤ 2200). Tallene er Claudes forslag.
(function (rot) {
  const R_HAVN = { havner: 8, containere: 140, ring: [14, 24, 36, 50, 66], lavt: 8 };
  const FARGER = [[.55, .16, .12], [.14, .3, .5], [.2, .42, .3], [.72, .45, .12], [.5, .5, .52], [.82, .8, .74], [.3, .2, .16]];
  let mesh = [], tall = { havner: 0, containere: 0, kraner: 0 };
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // Plassene for én havn: { containere: [x, y, z, ret, farge], kran: [x, y, z, ret, 0] | null } – eller null når det ikke er plass.
  // fri(x, y) = kan det stå noe her; z3(x, y) = høyden i 3D; (kx, ky) = kaipunktet (lokale meter)
  function plasser(kx, ky, fri, z3, lavt, frø) {
    const romslig = (x, y, r) => fri(x, y) && [0, 1, 2, 3, 4, 5].every(q => fri(x + Math.cos(q * 1.047) * r, y + Math.sin(q * 1.047) * r));
    let sted = null; for (const d of R_HAVN.ring) { for (let q = 0; q < 12 && !sted; q++) { const a = (q + hash(kx, ky, 1) * 12) / 12 * 6.283, x = kx + Math.cos(a) * d, y = ky + Math.sin(a) * d; if (romslig(x, y, 9) && z3(x, y) < lavt) sted = [x, y, a]; } if (sted) break; }
    if (!sted) return null;
    // stabelen ligger på tvers av retningen mot kaia: 3 × 2 plasser, 1–3 i høyden
    const [sx, sy, a] = sted, ret = a + Math.PI / 2, ca = Math.cos(ret), sa = Math.sin(ret), z = z3(sx, sy), C = [];
    for (let i = -1; i <= 1; i++) for (let j = 0; j < 2; j++) { const lx = i * 6.5, ly = (j - .5) * 2.9, x = sx + lx * ca - ly * sa, y = sy + lx * sa + ly * ca, n = 1 + Math.floor(hash(x * 3, y * 3, frø) * 3);
      if (!fri(x, y)) continue; for (let e = 0; e < n; e++) C.push(x, y, z + e * 2.6, ret, Math.floor(hash(x * 3, y * 3, 7 + e) * FARGER.length)); }
    // kranen: det første stedet på land fra kaipunktet mot stabelen, vendt mot kaia
    let kran = null; for (let t = .15; t < .8 && !kran; t += .1) { const x = kx + (sx - kx) * t, y = ky + (sy - ky) * t; if (fri(x, y) && z3(x, y) < lavt) kran = [x, y, z3(x, y), a + Math.PI, 0]; }
    // havnelageret (modellista nr. 206): en hall på 16 × 10 m i forlengelsen av stabelen, på den siden det er plass
    let lager = null; for (const side of hash(kx, ky, 5) < .5 ? [1, -1] : [-1, 1]) { const x = sx + ca * 21 * side, y = sy + sa * 21 * side;
      if (!(romslig(x, y, 9.5) && romslig(x, y, 5) && z3(x, y) < lavt)) continue;
      // porten (gaffeltrucken og pallene står foran den) vender mot en ende der det er ledig
      const foran = r => [-3.5, 0, 3.5].every(t => { const px = x + Math.cos(r) * 11.5 - Math.sin(r) * t, py = y + Math.sin(r) * 11.5 + Math.cos(r) * t; return fri(px, py) && z3(px, py) < lavt; });
      const lr = foran(ret) ? ret : foran(ret + Math.PI) ? ret + Math.PI : null; if (lr === null) continue;
      lager = [x, y, z3(x, y), lr, Math.floor(hash(kx, ky, 6) * 4)]; break; }
    return { containere: C, kran, sted: [sx, sy], lager };
  }
  rot.Havn3d = { R_HAVN, plasser, antall: () => Object.assign({}, tall), nett: () => mesh, lagerModell: () => (typeof THREE !== 'undefined' ? lagerGeo() : null) };
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') { if (typeof module !== 'undefined' && module.exports) module.exports = rot.Havn3d; return; }

  KROKER.bygg3d.push(async u => {
    u.havn3d = null; const K = rot.KaierSpill && KaierSpill.data(); if (!K || u.S > 2200) return;
    const z3 = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R3.EX, lavt = (R_HAVN.lavt - u.h0) * R3.EX;
    const fri = (x, y) => Math.abs(x) < u.S - 15 && Math.abs(y) < u.S - 15 && !iVann3d(u, x, y) && !(u.hus && nærHus(u, x, y)) && !(u.påVeg && u.påVeg(x, y)) && !(u.påBane && u.påBane(x, y));
    const C = [], kraner = [], lagre = [], soner = []; let n = 0;
    for (let i = 0; i < K.n && n < R_HAVN.havner; i++) { const x = K.x[i] - u.cx, y = K.y[i] - u.cy; if (Math.abs(x) > u.S - 80 || Math.abs(y) > u.S - 80) continue; if (!(K.t[i] >= 3 || K.l[i] >= 150)) continue;
      const p = plasser(x, y, fri, z3, lavt, i); if (!p || !p.containere.length) continue; if (C.length / 5 + p.containere.length / 5 > R_HAVN.containere) break;
      C.push(...p.containere); if (p.kran) kraner.push(...p.kran); if (p.lager) { lagre.push(...p.lager); soner.push([p.lager[0], p.lager[1], p.lager[0], p.lager[1], 10.5]); } soner.push([p.sted[0], p.sted[1], p.sted[0], p.sted[1], 13]); if (p.kran) soner.push([p.kran[0], p.kran[1], p.kran[0], p.kran[1], 7]); n++;
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    u.havn3d = { containere: new Float32Array(C), kraner: new Float32Array(kraner), lagre: new Float32Array(lagre), havner: n };
    if (soner.length && rot.Punkter3d && Punkter3d.rydd) Punkter3d.rydd(u, soner);
  });

  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z + sz / 2); return farg(g, c); };
  // CONTAINER (6,06 × 2,44 × 2,59 m): kassen i containerens farge (hvit – instansfargen), mørkere hjørnestolper og dører i den ene enden
  function containerGeo() { const H = [1, 1, 1], M = [.62, .62, .62], L = [fb(H, 0, 0, 0, 6.06, 2.44, 2.59), fb(M, 3.035, 0, .15, .02, 2.2, 2.3), fb([.4, .4, .4], 3.05, 0, .3, .02, .05, 2.0)];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) L.push(fb(M, sx * 3.0, sy * 1.19, 0, .14, .1, 2.62)); for (let q = -2; q <= 2; q++) L.push(fb(M, q * 1.1, 0, 2.59, .06, 2.44, .03));
    return MODELLER.samle(L); }
  // KAIKRAN (portalkran, ca. 22 m): fire bein på skinnevogner, maskinhus, førerhus og en utligger over kaikanten (+x) med lodd og krok
  function kranGeo() { const G = [.78, .6, .12], S = [.3, .32, .33], L = [];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { L.push(fb(G, sx * 3, sy * 3.5, 0, .5, .5, 12), fb(S, sx * 3, sy * 3.5, 0, 1.4, .7, .5)); }
    for (const sy of [-1, 1]) L.push(fb(G, 0, sy * 3.5, 11.6, 6.5, .5, .6), fb(G, 0, sy * 3.5, 6, 6.2, .3, .3)); for (const sx of [-1, 1]) L.push(fb(G, sx * 3, 0, 11.6, .5, 7.2, .6));
    L.push(fb(S, -.5, 0, 12.2, 5, 4, 2.6), fb([.5, .62, .7], 2.2, 1.2, 12.6, .9, 1.4, 1.5), fb(G, 0, 0, 14.8, .6, .6, 5));
    const bom = new THREE.BoxGeometry(22, .7, .9); bom.rotateY(-.42); bom.translate(8.5, 0, 18.6); L.push(farg(bom, G));
    const stag = new THREE.BoxGeometry(11, .12, .12); stag.rotateY(.5); stag.translate(-3.4, 0, 17.2); L.push(farg(stag, S));
    L.push(fb(S, -5.2, 0, 13.2, 2.2, 3, 1.6), fb(S, 18.2, 0, 14, .1, .1, 9), fb(S, 18.2, 0, 13.4, .5, .5, .6));
    return MODELLER.samle(L); }
  // HAVNELAGER (16 × 10 m, 6 m til gesimsen): hall i blikk med slakt saltak, stor port og gangdør i gavlen mot +x, lysplater i taket,
  // og utenfor porten en gaffeltruck og to pallestabler. Veggene er blågrå; instansfargen gir et svakt skjær per hall.
  function lagerGeo() { const V = [.6, .66, .72], T = [.36, .38, .4], M = [.2, .21, .22], L = [fb(V, 0, 0, 0, 16, 10, 6), fb([.52, .52, .5], 0, 0, 0, 16.1, 10.1, .5)];
    for (const sy of [-1, 1]) { const g = new THREE.BoxGeometry(16.4, 5.4, .16); g.rotateX(-sy * .2); g.translate(0, sy * 2.6, 6.5); L.push(farg(g, T)); }
    for (const sx of [-1, 1]) { const g = new THREE.BufferGeometry(); const x = sx * 8; g.setAttribute('position', new THREE.Float32BufferAttribute(sx > 0 ? [x, -5, 6, x, 5, 6, x, 0, 7.05] : [x, 5, 6, x, -5, 6, x, 0, 7.05], 3)); g.computeVertexNormals(); L.push(farg(g, V)); }
    L.push(fb(M, 8.03, -1.2, 0, .06, 4.2, 4.4), fb([.7, .7, .68], 8.05, -1.2, 4.4, .06, 4.4, .14), fb(M, 8.03, 3.4, 0, .06, 1, 2.1));
    for (const x of [-5, 0, 5]) for (const sy of [-1, 1]) { const g = new THREE.BoxGeometry(1.2, 2.2, .04); g.rotateX(-sy * .2); g.translate(x, sy * 2.6, 6.62); L.push(farg(g, [.78, .82, .84])); }
    // gaffeltruck: kasse, mast, gafler, førervern og fire små hjul
    const G = [.85, .55, .1], gx = 10.2, gy = 2.6;
    L.push(fb(G, gx, gy, .25, 1.9, 1.1, .75), fb(M, gx - .5, gy, 1.0, .8, 1.0, .1), fb(M, gx + 1.0, gy - .4, .1, .08, .08, 2.3), fb(M, gx + 1.0, gy + .4, .1, .08, .08, 2.3), fb(M, gx + 1.5, gy - .3, .12, 1.0, .1, .05), fb(M, gx + 1.5, gy + .3, .12, 1.0, .1, .05));
    for (const [dx, dy] of [[-.7, -.55], [-.7, .55], [.1, -.55], [.1, .55]]) L.push(fb(M, gx + dx, gy + dy, 2.05 - .97, .06, .06, .97));
    L.push(fb(M, gx - .3, gy, 2.02, 1.0, 1.2, .06)); for (const [dx, dy] of [[-.6, -.56], [-.6, .56], [.6, -.56], [.6, .56]]) L.push(fb([.07, .07, .08], gx + dx, gy + dy, 0, .5, .2, .5));
    for (const [x, y, n] of [[9.4, -3.6, 3], [10.9, -3.6, 2]]) for (let i = 0; i < n; i++) L.push(fb(i % 2 ? [.66, .58, .42] : [.74, .74, .7], x, y, i * .95, 1.2, .8, .9), fb([.5, .4, .26], x, y, i * .95, 1.25, .85, .1));
    return MODELLER.samle(L); }
  // svake skjær (instansfargen ganges med alt i modellen – også gaffeltrucken – så de er nesten hvite)
  const LAGERFARGER = [[1, 1, 1], [.92, .9, .86], [1, .88, .8], [.86, .96, .9]];
  KROKER.sett3d.push((u, R) => {
    for (const m of mesh) { R.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } mesh = []; tall = { havner: 0, containere: 0, kraner: 0, lagre: 0 };
    if (R.hindre) for (const [k, l] of R.hindre) { const f = l.filter(q => !q.havn); if (f.length !== l.length) { if (f.length) R.hindre.set(k, f); else R.hindre.delete(k); } }
    const A = u.havn3d; if (!A || !rot.MODELLER || !MODELLER.samle) return; const d = new THREE.Object3D(), c = new THREE.Color();
    const lag = (geo, data, farger) => { const n = data.length / 5; if (!n) { geo.dispose(); return 0; } const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), n);
      for (let k = 0; k < n; k++) { d.position.set(data[k * 5], data[k * 5 + 1], data[k * 5 + 2]); d.rotation.set(0, 0, data[k * 5 + 3]); d.updateMatrix(); m.setMatrixAt(k, d.matrix); if (farger) m.setColorAt(k, c.setRGB(...farger[(data[k * 5 + 4] | 0) % farger.length])); }
      m.frustumCulled = false; m.userData.kilde = 'havn3d.js'; R.scene.add(m); mesh.push(m); return n; };
    tall = { havner: A.havner, containere: lag(containerGeo(), A.containere, FARGER), kraner: lag(kranGeo(), A.kraner), lagre: A.lagre ? lag(lagerGeo(), A.lagre, LAGERFARGER) : 0 };
    // hallen stopper deg når du går
    if (R.hindre && A.lagre) for (let k = 0; k < A.lagre.length; k += 5) { const x = A.lagre[k], y = A.lagre[k + 1], ca = Math.cos(A.lagre[k + 3]), sa = Math.sin(A.lagre[k + 3]);
      const P = [[-8, -5], [8, -5], [8, 5], [-8, 5]].map(([a, b]) => [x + a * ca - b * sa, y + a * sa + b * ca]), n = new Set(P.map(([a, b]) => Math.floor(a / 20) + ',' + Math.floor(b / 20))); n.add(Math.floor(x / 20) + ',' + Math.floor(y / 20));
      for (const q of n) { if (!R.hindre.has(q)) R.hindre.set(q, []); R.hindre.get(q).push({ P, havn: true }); } }
  });
})(typeof window !== 'undefined' ? window : globalThis);
