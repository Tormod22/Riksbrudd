/* Riksbrudd – forlatte fly på flyplassene i 3D (20. des 2026, brukeren: «lag enda flere 3D-modeller»; docs/modeller-liste.md nr. 133
 * transportfly på bakken og 134 lett fly).
 *
 * Oppstillingsplassene ved flyplassene (anlegg a = 9 i husflisene, u.flyplass fra spill/anlegg3d.js) var tomme asfaltflater. Her
 * parkeres det fly på dem: plassen deles i ruter langs den lengste kanten – store ruter (46 m) for et tomotors propellfly der det
 * er plass, enda større (64 m) for et jetfly på plasser over 30 000 m², små ruter (17 m) for småfly – og omtrent hver tredje rute har et fly (fast per sted i kartet: hash av koordinatene).
 * Ingen fly på rullebanen eller taksebanene, i hus eller på veg. Flykroppen stopper deg når du går (R3.hindre).
 * Reglene øverst er uten DOM (pipeline/fliser/test_fly3d.js); visningen har ett instansnett per flytype (KROKER.bygg3d og
 * sett3d). Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { minAreal: 900, storAreal: 9000, jetAreal: 30000, andelLiten: .36, andelStor: .5, andelJet: .5, maksStore: 2, maksJet: 2, maksSmå: 9, maksAlt: 26 };
  // lengde, vingespenn og ruta flyet trenger (m)
  const TYPER = { lett: { l: 8.2, spenn: 11, rute: 17 }, rutefly: { l: 22.5, spenn: 25, rute: 46 }, jetfly: { l: 37, spenn: 34, rute: 64 } };
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function areal(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); }
  function inni(P, x, y) { let inn = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inn = !inn; } return inn; }
  // Flyene på én oppstillingsplass. P: omrisset (meter fra utsnittets midte), o: { cx, cy (utsnittets midte i kartet), fri(x, y) }.
  // Gir [{ type, x, y, a (nesa peker dit), f (0–1) }].
  function plasser(P, o = {}) {
    const A = areal(P); if (!(A >= REGLER.minAreal) || P.length < 3) return [];
    const cx = o.cx || 0, cy = o.cy || 0, fri = o.fri || (() => true);
    // retningen: den lengste kanten
    let best = 0, vx = 1, vy = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best) { best = l; vx = (q[0] - p[0]) / l; vy = (q[1] - p[1]) / l; } }
    // retningen er den samme uansett hvilken vei kanten er tegnet
    if (vx < 0 || (vx === 0 && vy < 0)) { vx = -vx; vy = -vy; }
    const nx = -vy, ny = vx, ut = [], tatt = [];
    const plass = (x, y, r) => { for (let k = 0; k < 9; k++) { const q = k === 8 ? [0, 0] : [Math.cos(k * .785) * r, Math.sin(k * .785) * r]; if (!inni(P, x + q[0], y + q[1]) || !fri(x + q[0], y + q[1])) return false; } return !tatt.some(t => Math.hypot(t[0] - x, t[1] - y) < t[2] + r + 2); };
    const runde = (type, andel, maks, nr) => { const T = TYPER[type], d = T.rute, r = T.spenn / 2 + 1; let n = 0;
      // rutenettet ligger fast i kartet (ikke i utsnittet), dreid etter plassens retning
      let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity; for (const p of P) { const X = p[0] + cx, Y = p[1] + cy, s = X * vx + Y * vy, t = X * nx + Y * ny; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
      for (let i = Math.floor(s0 / d); i <= Math.floor(s1 / d) && n < maks; i++) for (let j = Math.floor(t0 / d); j <= Math.floor(t1 / d) && n < maks; j++) {
        const s = (i + .5) * d, t = (j + .5) * d, X = s * vx + t * nx, Y = s * vy + t * ny, x = X - cx, y = Y - cy;
        if (hash(X, Y, nr) >= andel || !plass(x, y, r)) continue;
        // nesa peker på tvers av plassens lengderetning, mot den ene eller andre siden – og litt skjevt
        const h = hash(X, Y, nr + 1); ut.push({ type, x, y, a: Math.atan2(ny, nx) + (h < .5 ? 0 : Math.PI) + (hash(X, Y, nr + 2) - .5) * .5, f: hash(X, Y, nr + 3) }); tatt.push([x, y, r]); n++; } };
    if (A >= REGLER.jetAreal) runde('jetfly', REGLER.andelJet, REGLER.maksJet, 11);
    if (A >= REGLER.storAreal) runde('rutefly', REGLER.andelStor, REGLER.maksStore, 21);
    runde('lett', REGLER.andelLiten, REGLER.maksSmå, 31);
    return ut;
  }
  // flykroppens omriss på bakken (til hindringene): lengden × kroppens bredde
  function omriss(v) { const l = TYPER[v.type].l / 2, w = v.type === 'jetfly' ? 2 : v.type === 'rutefly' ? 1.5 : .8, c = Math.cos(v.a), s = Math.sin(v.a); return [[-l, -w], [l, -w], [l, w], [-l, w]].map(([p, q]) => [v.x + c * p - s * q, v.y + s * p + c * q]); }

  const Fly3d = { REGLER, TYPER, hash, areal, inni, plasser, omriss, antall: () => tall, nett: () => mesh, modell: t => (typeof THREE !== 'undefined' ? geo(t) : null) };
  rot.Fly3d = Fly3d; if (typeof module !== 'undefined') module.exports = Fly3d;
  let mesh = [], tall = { fly: 0, lett: 0, rutefly: 0, jetfly: 0 };
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;
  const mobil = () => typeof VW !== 'undefined' && VW < 900;

  // ---------- hvor flyene står (etter at anlegg3d.js har lagt flatene i u.flyplass) ----------
  KROKER.bygg3d.push(async u => {
    u.fly3d = null; if (!u.flyplass || !u.flyplass.length) return;
    const fri = (x, y) => !((typeof nærHus === 'function' && nærHus(u, x, y)) || (u.påVeg && u.påVeg(x, y)) || (typeof iVann3d === 'function' && iVann3d(u, x, y))) && Math.abs(x) < u.S - 20 && Math.abs(y) < u.S - 20;
    const fly = [], tak = mobil() ? 10 : REGLER.maksAlt;
    for (const P of u.flyplass) { if (P.a !== 9 || fly.length >= tak) continue; for (const f of plasser(P, { cx: u.cx, cy: u.cy, fri })) { if (fly.length >= tak) break;
        // ikke to fly oppå hverandre der to flater overlapper
        if (fly.some(q => Math.hypot(q.x - f.x, q.y - f.y) < (TYPER[q.type].spenn + TYPER[f.type].spenn) / 2 + 2)) continue;
        f.z = (hoyde3d(f.x + u.cx, f.y + u.cy, u) - u.h0) * R3.EX; fly.push(f); }
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    u.fly3d = { fly };
  });

  // ---------- modellene: nesa mot +x, z = 0 er bakken ----------
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z + sz / 2); return farg(g, c); };
  // kroppsdel: avkortet kjegle langs x fra x0 (radius r0) til x1 (radius r1), midten i høyden z0 → z1; sz flater den i høyden
  const kropp = (c, x0, r0, z0, x1, r1, z1, seg = 12, sy = 1) => { const l = Math.abs(x1 - x0), g = new THREE.CylinderGeometry(r1, r0, l, seg); g.rotateZ(-Math.PI / 2); if (sy !== 1) g.scale(1, sy, 1);
    // skjev: bakre ende ligger i z0, fremre i z1
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) / l + .5; p.setX(i, x0 + (x1 - x0) * t); p.setZ(i, p.getZ(i) + z0 + (z1 - z0) * t); }
    g.computeVertexNormals(); return farg(g, c); };
  // vinge (begge halvdeler): rot ved y = 0, tipp ved ±spenn/2. x = forkanten ved rota, sveip = hvor langt bak tippen ligger, opp = v-form
  function vinge(c, x, z, spenn, rot_, tipp, t, sveip = 0, opp = 0) { const ut = [];
    for (const h of [1, -1]) { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), ute = vy > 0, k = ute ? tipp : rot_;
        p.setXYZ(i, x - (ute ? sveip : 0) - (vx + .5) * k, h * (ute ? spenn / 2 : 0), z + (ute ? opp : 0) + vz * t * (ute ? .55 : 1)); }
      // den speilvendte halvdelen får trekantene snudd, så flatene vender ut
      if (h < 0) for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, a[0], a[1], a[2]); }
      g.deleteAttribute('uv'); g.computeVertexNormals(); ut.push(farg(g, c)); }
    return ut; }
  // halefinne: stående plate fra (x, z) med lengde nede l0, oppe l1, høyde h, sveipt bakover
  function finne(c, x, z, l0, l1, h, sveip, t = .12) { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), oppe = p.getZ(i) > 0, k = oppe ? l1 : l0; p.setXYZ(i, x - (oppe ? sveip : 0) - (vx + .5) * k, vy * t * (oppe ? .6 : 1), z + (oppe ? h : 0)); }
    g.deleteAttribute('uv'); g.computeVertexNormals(); return farg(g, c); }
  const hjul = (L, x, y, z, r, w = .14) => { const g = new THREE.CylinderGeometry(r, r, w, 10); g.translate(x, y, z); L.push(farg(g, [.1, .1, .11])); };
  const stag = (c, a, b, t = .06) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1, g = new THREE.BoxGeometry(l, t, t);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return farg(g, c); };
  const H = [1, 1, 1], GLASS = [.14, .18, .22], STÅL = [.42, .43, .45], SV = [.12, .12, .13], STRIPE = [.55, .16, .14];
  const GEO = {};
  function geo(t) {
    if (GEO[t]) return GEO[t]; const L = [];
    if (t === 'lett') {
      // høyvinget småfly (fire seter): motordeksel, kabin, halebom, vinge på stag, hale, propell og tre hjul
      L.push(kropp(H, 2.0, .6, 1.38, 3.5, .42, 1.32, 10), kropp(H, -.4, .64, 1.42, 2.0, .6, 1.38, 10, 1.0), kropp(H, -4.2, .14, 1.62, -.4, .62, 1.42, 10), fb(H, .55, 0, 1.5, 2.0, 1.16, .62));
      L.push(...vinge(H, 1.55, 2.2, 11, 1.62, 1.2, .17, .12, .12), ...vinge(H, -3.3, 1.66, 3.5, 1.0, .68, .09, .12), finne(H, -3.2, 1.7, 1.25, .62, 1.45, .55));
      for (const sy of [-1, 1]) { L.push(stag(STÅL, [.9, sy * .56, .98], [.75, sy * 2.5, 2.12], .07), fb(GLASS, .75, sy * .585, 1.56, 1.5, .02, .5), fb(STRIPE, .2, sy * .63, 1.32, 5.2, .02, .12));
        L.push(stag(STÅL, [.5, sy * .45, .95], [.45, sy * 1.15, .3], .08)); hjul(L, .45, sy * 1.15, .24, .24); }
      const fr = new THREE.BoxGeometry(.05, 1.06, .62); fr.rotateY(-.5); fr.translate(1.62, 0, 1.86); L.push(farg(fr, GLASS));
      L.push(stag(STÅL, [2.6, 0, .95], [2.75, 0, .28], .07)); hjul(L, 2.75, 0, .2, .2, .1);
      const pr = new THREE.BoxGeometry(.05, .14, 1.9); pr.rotateX(.6); pr.translate(3.56, 0, 1.32); L.push(farg(pr, SV)); L.push(kropp(STÅL, 3.5, .2, 1.32, 3.78, .04, 1.32, 8));
    } else if (t === 'jetfly') {
      // tomotors jetfly (ca. 37 m): lav, sveipt vinge med vingetipper, motorer under vingene, sveipt hale, vindusrekke og stripe
      L.push(kropp(H, 13.2, 1.9, 3.3, 18.4, .5, 3.0, 16), kropp(H, -8.5, 1.9, 3.3, 13.2, 1.9, 3.3, 16), kropp(H, -18.5, .45, 4.3, -8.5, 1.9, 3.3, 16));
      L.push(...vinge([.82, .83, .85], 4.2, 2.3, 34, 6.4, 1.7, .5, 6.6, 1.3), finne(H, -11.8, 4.6, 6.0, 2.4, 6.4, 5.2, .3), ...vinge([.82, .83, .85], -13.6, 4.5, 12.6, 3.2, 1.3, .22, 2.6, .5));
      for (const sy of [-1, 1]) { const y = sy * 5.6;
        const m1 = kropp([.7, .71, .73], -1.2, .82, 1.75, 2.9, .98, 1.75, 12), m2 = kropp([.2, .21, .23], 2.9, .98, 1.75, 3.2, .8, 1.75, 12), m3 = kropp([.3, .31, .33], -2.3, .5, 1.75, -1.2, .82, 1.75, 12); for (const g of [m1, m2, m3]) { g.translate(0, y, 0); L.push(g); }
        L.push(fb([.7, .71, .73], .2, y, 2.5, 2.2, .22, .5));
        // vingetipp, hovedhjul, vinduer, stripe og dører
        L.push(finne([.82, .83, .85], -2.9, 3.55, 1.5, .7, 1.5, .9, .1)); L[L.length - 1].translate(0, sy * 16.95, 0);
        L.push(stag(STÅL, [-.8, sy * 2.6, 2.3], [-.8, sy * 2.6, .6], .2)); hjul(L, -.8, sy * 2.6 - .32, .55, .55, .26); hjul(L, -.8, sy * 2.6 + .32, .55, .55, .26);
        for (let q = 0; q < 22; q++) L.push(fb(GLASS, 11.6 - q * .95, sy * 1.885, 3.75, .36, .04, .34));
        L.push(fb(STRIPE, 2, sy * 1.9, 3.1, 23, .03, .28), fb([.8, .8, .8], 12.6, sy * 1.89, 2.75, .95, .03, 1.85), fb([.8, .8, .8], -7.2, sy * 1.89, 2.75, .95, .03, 1.85), fb(GLASS, 14.2, sy * 1.66, 3.9, 1.0, .04, .5)); }
      const fr = new THREE.BoxGeometry(.06, 2.4, .7); fr.rotateY(-.8); fr.translate(15.25, 0, 4.1); L.push(farg(fr, GLASS));
      L.push(stag(STÅL, [13.4, 0, 1.6], [13.4, 0, .48], .16)); hjul(L, 13.4, -.22, .42, .42, .18); hjul(L, 13.4, .22, .42, .42, .18);
    } else {
      // tomotors propellfly med høy vinge og T-hale (ca. 22 m): nese, kropp, halekjegle, motorgondoler under vingen, understell
      L.push(kropp(H, 7.6, 1.3, 2.75, 10.9, .38, 2.5, 14), kropp(H, -4.5, 1.3, 2.75, 7.6, 1.3, 2.75, 14), kropp(H, -11.4, .36, 3.35, -4.5, 1.3, 2.75, 14));
      L.push(...vinge(H, 2.6, 4.0, 25, 3.0, 1.5, .34, .5, .25), finne(H, -7.4, 3.6, 3.4, 2.0, 4.2, 2.3, .22), ...vinge(H, -9.7, 7.86, 7.6, 1.9, 1.2, .14, .45));
      L.push(fb([.75, .76, .78], 1.2, 0, 3.7, 3.4, 2.0, .5));
      for (const sy of [-1, 1]) { const y = sy * 4.0;
        L.push(kropp(STÅL, -1.4, .3, 3.5, 3.9, .62, 3.45, 10), kropp(SV, 3.9, .62, 3.45, 4.3, .2, 3.45, 10)); L[L.length - 1].translate(0, y, 0); L[L.length - 2].translate(0, y, 0);
        for (const v of [0, Math.PI / 2]) { const pr = new THREE.BoxGeometry(.07, .26, 3.7); pr.rotateX(v + .4); pr.translate(4.22, y, 3.45); L.push(farg(pr, SV)); }
        L.push(stag(STÅL, [.6, y, 3.0], [.6, y, .5], .16)); hjul(L, .6, y - .28, .46, .46, .2); hjul(L, .6, y + .28, .46, .46, .2);
        // vinduer, dør og stripe langs kroppen
        for (let q = 0; q < 9; q++) L.push(fb(GLASS, 5.6 - q * 1.05, sy * 1.285, 3.0, .42, .04, .4));
        L.push(fb(STRIPE, 1.4, sy * 1.3, 2.52, 12.4, .03, .22), fb([.8, .8, .8], 7.0, sy * 1.29, 1.9, .9, .03, 1.7)); }
      const fr = new THREE.BoxGeometry(.06, 1.7, .6); fr.rotateY(-.75); fr.translate(8.86, 0, 3.32); L.push(farg(fr, GLASS));
      for (const sy of [-1, 1]) L.push(fb(GLASS, 8.3, sy * 1.16, 3.1, .8, .04, .5));
      L.push(stag(STÅL, [8.2, 0, 1.7], [8.2, 0, .42], .14)); hjul(L, 8.2, -.2, .38, .38, .16); hjul(L, 8.2, .2, .38, .38, .16);
    }
    return (GEO[t] = MODELLER.samle(L));
  }
  // lyse, værslitte lakkfarger (instansfargen ganges med modellens farger)
  const FARGER = [[.9, .9, .88], [.86, .84, .76], [.78, .82, .86], [.88, .86, .7], [.74, .76, .76]];

  KROKER.sett3d.push((u, R) => vis(R, u.fly3d));
  // setter flyene A = { fly } i scenen (og tar bort dem som sto der); A = null tar bare bort
  function vis(R, A) {
    for (const m of mesh) { R.scene.remove(m); if (m.material.dispose) m.material.dispose(); } mesh = []; tall = { fly: 0, lett: 0, rutefly: 0, jetfly: 0 };
    if (R.hindre) for (const [k, l] of R.hindre) { const f = l.filter(q => !q.fly); if (f.length !== l.length) { if (f.length) R.hindre.set(k, f); else R.hindre.delete(k); } }
    if (!A || !A.fly.length || !rot.MODELLER || !MODELLER.samle) return;
    const d = new THREE.Object3D(), c = new THREE.Color();
    for (const t in TYPER) { const V = A.fly.filter(v => v.type === t); if (!V.length) continue;
      const m = new THREE.InstancedMesh(geo(t), new THREE.MeshLambertMaterial({ vertexColors: true }), V.length);
      V.forEach((v, k) => { d.position.set(v.x, v.y, v.z || 0); d.rotation.set(0, 0, v.a); d.updateMatrix(); m.setMatrixAt(k, d.matrix); m.setColorAt(k, c.setRGB(...FARGER[Math.floor(v.f * FARGER.length) % FARGER.length])); });
      m.frustumCulled = false; m.userData.kilde = 'fly3d.js'; m.userData.fly = t; R.scene.add(m); mesh.push(m); tall[t] = V.length; }
    if (R.hindre) for (const v of A.fly) { const P = omriss(v), n = new Set(P.map(([x, y]) => Math.floor(x / 20) + ',' + Math.floor(y / 20))); n.add(Math.floor(v.x / 20) + ',' + Math.floor(v.y / 20));
      for (const k of n) { if (!R.hindre.has(k)) R.hindre.set(k, []); R.hindre.get(k).push({ P, fly: true }); } }
    tall.fly = A.fly.length;
  }
  Fly3d.vis = vis;
})(typeof window !== 'undefined' ? window : globalThis);
