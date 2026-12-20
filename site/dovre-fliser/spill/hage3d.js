/* Riksbrudd – ting i hagene i 3D (20. des 2026, brukeren: «lag enda flere 3D-modeller»; utenom lista i docs/modeller-liste.md).
 *
 * Eneboligene hadde bil, postkasse og flaggstang, men hagene var tomme. Omtrent hver tredje enebolig (klassen «hus», 60–300 m²)
 * får én ting i hagen inntil en vegg der det er ledig: trampoline med sikkerhetsnett (den vanligste), hagemøbler (bord, fire stoler
 * og parasoll) eller tørkestativ. I tett bebyggelse (bykjernen) er det færre, og ingen trampoliner. Tingen står aldri i hus, på
 * veg eller fortau, på spor, i vann, på en bane, i en bil eller ved flaggstanga, og ikke i bratt bakke. Samme hus gir samme ting
 * (hash av byggets nummer). Hyttene (klassen «hytte», 20–160 m²) får det som hører til der: vedstabel under tak (halvparten), utedo
 * (en av fem) eller bålplass med stokkbenker (en av ti); eneboliger på landet har av og til en vedstabel. Bare husene innen 500 m fra midten av utsnittet får noe (du ser dem bare nær), høyst 110 (telefon 40).
 * Reglene øverst er uten DOM (pipeline/fliser/test_hage3d.js); visningen har ett instansnett per slag (KROKER.bygg3d og sett3d,
 * bare når S ≤ 2200). Ingen kollisjon. Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { areal: [60, 300], andel: { trampoline: .15, møbler: .1, stativ: .08 }, hytteAreal: [20, 160], hytte: { ved: .5, utedo: .2, bål: .1 }, landTett: 6, landVed: .08, tett: 40, tettAndel: .4, radius: { trampoline: 2.3, møbler: 1.9, stativ: 1.4, ved: 1.5, utedo: 1.1, bål: 2.2 }, luft: 2.7, minVegg: 5,
    fall: .9, radiusUt: 500, maks: 110, maksMobil: 40 };
  const SLAG = ['trampoline', 'møbler', 'stativ', 'ved', 'utedo', 'bål'];
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function areal(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  // Hva huset får: 'trampoline' | 'møbler' | 'stativ' | 'ved' | 'utedo' | 'bål' | null. b: { kl, i, tett }, A: grunnflaten.
  function velg(b, A) {
    if (!b) return null; const f = hash(b.i, 61, 3); let s = 0;
    if (b.kl === 'hytte') { if (!(A >= REGLER.hytteAreal[0] && A <= REGLER.hytteAreal[1])) return null; for (const n in REGLER.hytte) { s += REGLER.hytte[n]; if (f < s) return n; } return null; }
    if (b.kl !== 'hus' || !(A >= REGLER.areal[0] && A <= REGLER.areal[1])) return null;
    const by = (b.tett || 0) >= REGLER.tett, k = by ? REGLER.tettAndel : 1;
    for (const n in REGLER.andel) { if (by && n === 'trampoline') continue; s += REGLER.andel[n] * k; if (f < s) return n; }
    // på landet (få bygg rundt): av og til en vedstabel inntil veggen
    if ((b.tett || 0) < REGLER.landTett && f > 1 - REGLER.landVed) return 'ved';
    return null;
  }
  // Plassen: r + luft rett ut fra en vegg (minst minVegg lang), veggene i en rekkefølge som er fast per hus (ikke alltid den
  // lengste – da sto alt på samme side). fri(x, y) prøves i midten og seks steder på kanten; aldri rett foran døra (dør: { x, y }).
  // Gir [x, y, retning] | null.
  function plass(P, fri, r, i = 0, dør = null) {
    const n = P.length, sg = areal(P) >= 0 ? 1 : -1, V = [];
    for (let q = 0; q < n; q++) { const a = P[q], b = P[(q + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l >= REGLER.minVegg) V.push({ a, dx, dy, l, f: hash(i, q, 17) }); }
    V.sort((p, q) => p.f - q.f);
    for (const v of V) { const nx = sg * v.dy / v.l, ny = -sg * v.dx / v.l;
      for (const t of [.5, .28, .72]) { const x = v.a[0] + v.dx * t + nx * (r + REGLER.luft), y = v.a[1] + v.dy * t + ny * (r + REGLER.luft); let ok = fri(x, y) && !(dør && Math.hypot(dør.x - x, dør.y - y) < r + REGLER.luft + 2);
        for (let k = 0; ok && k < 6; k++) ok = fri(x + Math.cos(k * 1.047) * r, y + Math.sin(k * 1.047) * r);
        if (ok) return [x, y, Math.atan2(ny, nx) - Math.PI / 2 + (hash(i, 5, 19) - .5) * .5]; } }
    return null;
  }
  const Hage3d = { REGLER, SLAG, hash, areal, velg, plass, antall: () => tall, nett: () => mesh, modell: n => (typeof THREE !== 'undefined' ? lag(n) : null) };
  rot.Hage3d = Hage3d; if (typeof module !== 'undefined') module.exports = Hage3d;
  let mesh = [], tall = { ting: 0 };
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  const mobil = () => typeof VW !== 'undefined' && VW < 900;
  // ---------- hvor tingene står (husomrissene fra hus3d: u.hus.omriss med P.bygg) ----------
  KROKER.bygg3d.push(async u => {
    u.hage3d = null; if (u.S > 2200 || !u.hus || !u.hus.omriss) return;
    const z = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R3.EX, tatt = [];
    // biler og flaggstenger i hagen er opptatt
    const legg = (x, y, r) => tatt.push([x, y, r]);
    if (u.hus.flagg) for (let q = 0; q < u.hus.flagg.length; q += 4) legg(u.hus.flagg[q], u.hus.flagg[q + 1], 1.2);
    if (u.hus.biler) for (let q = 0; q < u.hus.biler.length; q += 5) legg(u.hus.biler[q], u.hus.biler[q + 1], 3.2);
    // parkeringsplassene (spill/parkering3d.js) er opptatt
    const park = (x, y) => { const L = rot.Parkering3d && Parkering3d.planer; if (!L) return false; for (const { P } of L) { let inne = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inne = !inne; } if (inne) return true; } return false; };
    const fri = (x, y) => Math.abs(x) < u.S - 8 && Math.abs(y) < u.S - 8 && !((typeof nærHus === 'function' && nærHus(u, x, y)) || (u.påVeg && u.påVeg(x, y)) || (u.vegNær && u.vegNær(x, y, 1)) || (u.påBane && u.påBane(x, y))
      || (typeof iVann3d === 'function' && iVann3d(u, x, y)) || (u.påAnlegg && u.påAnlegg(x, y)) || park(x, y) || tatt.some(t => Math.hypot(t[0] - x, t[1] - y) < t[2]));
    const K = []; for (const P of u.hus.omriss) { const b = P.bygg; if (!b) continue; const d = Math.hypot(P[0][0], P[0][1]); if (d > REGLER.radiusUt) continue; const s = velg(b, Math.abs(areal(P))); if (s) K.push({ P, s, d }); }
    K.sort((p, q) => p.d - q.d);
    const ut = [], soner = [], maks = mobil() ? REGLER.maksMobil : REGLER.maks;
    for (const k of K) { if (ut.length >= maks) break; const r = REGLER.radius[k.s];
      // bakken må være noenlunde flat der tingen står
      let z0 = Infinity, z1 = -Infinity; const flat = (x, y) => { if (!fri(x, y)) return false; const h = z(x, y); if (h < z0) z0 = h; if (h > z1) z1 = h; return z1 - z0 <= REGLER.fall; };
      const p = plass(k.P, (x, y) => flat(x, y), r, k.P.bygg.i, k.P.dør || null); if (!p) continue;
      ut.push({ slag: k.s, x: p[0], y: p[1], z: z(p[0], p[1]), a: p[2], f: hash(k.P.bygg.i, 62, 5) }); legg(p[0], p[1], r + 1); soner.push([p[0], p[1], p[0], p[1], r + .4]);
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    if (!ut.length) return;
    u.hage3d = ut; if (rot.Punkter3d && Punkter3d.rydd) Punkter3d.rydd(u, soner);
  });

  // ---------- modellene (z = 0 er bakken) ----------
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz, vri = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (vri) g.rotateZ(vri); g.translate(x, y, z + sz / 2); return farg(g, c); };
  const syl = (c, x, y, z, r, h, seg = 10, rT = r) => { const g = new THREE.CylinderGeometry(rT, r, h, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); return farg(g, c); };
  const stag = (c, a, b, t = .05) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1, g = new THREE.BoxGeometry(l, t, t);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return farg(g, c); };
  const ring = (c, r, rør, z, seg = 16) => { const g = new THREE.TorusGeometry(r, rør, 5, seg); g.translate(0, 0, z); return farg(g, c); };
  const TRE2 = [.4, .3, .2], STEIN = [.56, .56, .54];
  const STÅL = [.62, .64, .66], SVART = [.1, .1, .11], BLÅ = [.14, .3, .56], GRØNN = [.18, .4, .24], TRE = [.56, .43, .27], HVIT = [.9, .9, .88], NETT = [.2, .22, .22];
  const GEO = {};
  function lag(n) {
    if (GEO[n]) return GEO[n]; const L = [];
    if (n === 'trampoline') { // rund ramme på seks bein, svart duk, blå kantpute, seks nettstolper med ring øverst og nett som tynne striper
      const r = 1.85; L.push(syl(SVART, 0, 0, .78, r - .28, .03, 12), ring(BLÅ, r - .12, .13, .82, 12), ring(STÅL, r, .035, .76, 12));
      for (let q = 0; q < 6; q++) { const v = q * Math.PI / 3, x = Math.cos(v) * r, y = Math.sin(v) * r; L.push(stag(STÅL, [x, y, 0], [x * .93, y * .93, .76], .05), stag(STÅL, [x, y, .76], [x, y, 2.55], .04), fb(BLÅ, x, y, 1.9, .09, .09, .65));
        const v2 = (q + 1) * Math.PI / 3, x2 = Math.cos(v2) * r, y2 = Math.sin(v2) * r; L.push(stag(STÅL, [x, y, 0], [(x + x2) / 2, (y + y2) / 2, 0], .045));
        for (const h of [1.4, 2.0]) L.push(stag(NETT, [x, y, h], [x2, y2, h], .014)); for (const t of [.5]) L.push(stag(NETT, [x + (x2 - x) * t, y + (y2 - y) * t, .8], [x + (x2 - x) * t, y + (y2 - y) * t, 2.5], .012)); }
      L.push(ring(STÅL, r, .025, 2.52, 12)); }
    else if (n === 'møbler') { // hagebord med fire stoler og parasoll
      L.push(fb(TRE, 0, 0, .7, 1.5, .85, .05)); for (const [x, y] of [[-.65, -.35], [.65, -.35], [-.65, .35], [.65, .35]]) L.push(fb(TRE, x, y, 0, .06, .06, .7));
      for (const [x, y, v] of [[-.45, -.85, 0], [.45, -.85, 0], [-.45, .85, Math.PI], [.45, .85, Math.PI]]) { const s = Math.cos(v);
        L.push(fb(HVIT, x, y, .42, .46, .46, .04), fb(HVIT, x, y - s * .22, .46, .46, .04, .5)); for (const [dx, dy] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) L.push(fb(HVIT, x + dx, y + dy, 0, .035, .035, .42)); }
      L.push(syl(STÅL, 0, 0, 0, .025, 2.35, 6), syl([.3, .3, .32], 0, 0, 0, .22, .08, 10)); const p = new THREE.ConeGeometry(1.45, .5, 8); p.rotateX(Math.PI / 2); p.translate(0, 0, 2.2); L.push(farg(p, [.84, .76, .6])); }
    else if (n === 'stativ') { // tørkestativ (paraply): stolpe, fire armer på skrå og tre runder med snor, et par plagg
      L.push(syl(STÅL, 0, 0, 0, .03, 1.75, 6)); const E = [];
      for (let q = 0; q < 4; q++) { const v = q * Math.PI / 2 + .4, x = Math.cos(v), y = Math.sin(v); L.push(stag(STÅL, [0, 0, 1.5], [x * 1.25, y * 1.25, 1.8], .03)); E.push([x, y]); }
      for (const t of [.45, .72, 1]) for (let q = 0; q < 4; q++) { const a = E[q], b = E[(q + 1) % 4], h = 1.5 + .3 * t; L.push(stag(HVIT, [a[0] * 1.25 * t, a[1] * 1.25 * t, h], [b[0] * 1.25 * t, b[1] * 1.25 * t, h], .012)); }
      const pl = (q, t, c, w, hh) => { const a = E[q], b = E[(q + 1) % 4], mx = (a[0] + b[0]) / 2 * 1.25 * t, my = (a[1] + b[1]) / 2 * 1.25 * t, v = Math.atan2(b[1] - a[1], b[0] - a[0]); L.push(fb(c, mx, my, 1.5 + .3 * t - hh, w, .02, hh, v)); };
      pl(0, 1, [.75, .2, .18], .5, .6); pl(1, .72, HVIT, .45, .5); pl(2, 1, [.2, .32, .5], .7, .45); }
    else if (n === 'ved') { // vedstabel under et lite pulttak: to stolpepar, kløyvd ved i rader (endene lyse), takplater
      for (const x of [-1.25, 1.25]) L.push(fb(TRE2, x, -.28, 0, .09, .09, 1.55), fb(TRE2, x, .28, 0, .09, .09, 1.3));
      const tak = new THREE.BoxGeometry(2.9, .95, .05); tak.rotateX(-.38); tak.translate(0, 0, 1.5); L.push(farg(tak, [.3, .3, .32]));
      for (let rad = 0; rad < 4; rad++) for (let q = 0; q < 9; q++) { const x = -1.08 + q * .27 + (rad % 2) * .12, z = .08 + rad * .26, g = new THREE.CylinderGeometry(.13, .13, .52, 4); g.rotateY(.6 + q); g.translate(x, 0, z + .13); L.push(farg(g, (q + rad) % 3 ? [.62, .5, .33] : [.72, .6, .42])); }
      L.push(fb(TRE2, 0, 0, 0, 2.5, .5, .07)); }
    else if (n === 'utedo') { // utedo: lite skur med pulttak, bordkledning, dør med hjerte og en liten trapp
      L.push(fb([.5, .2, .16], 0, 0, .1, 1.25, 1.3, 2.0), fb(STEIN, 0, 0, 0, 1.35, 1.4, .12)); const tak = new THREE.BoxGeometry(1.6, 1.7, .06); tak.rotateX(.2); tak.translate(0, 0, 2.3); L.push(farg(tak, [.24, .24, .26]));
      L.push(fb([.42, .16, .13], 0, -.655, .15, .7, .02, 1.75), fb(SVART, 0, -.67, 1.45, .12, .01, .12, 0), fb(STÅL, .26, -.67, 1.0, .04, .02, .12), fb(TRE2, 0, -.9, 0, .8, .4, .12));
      for (const x of [-.63, .63]) for (let q = 0; q < 4; q++) L.push(fb([.44, .17, .14], x, -.45 + q * .3, .12, .012, .02, 1.95)); }
    else if (n === 'bål') { // bålplass: steinring med svidde kubber, to stokkbenker og en vedkubbe med øks
      for (let q = 0; q < 9; q++) { const v = q * .698, g = new THREE.SphereGeometry(.17, 6, 4); g.scale(1, 1, .7); g.translate(Math.cos(v) * .62, Math.sin(v) * .62, .08); L.push(farg(g, q % 2 ? STEIN : [.5, .5, .5])); }
      L.push(syl([.12, .11, .1], 0, 0, 0, .5, .04, 10), stag([.16, .13, .1], [-.3, -.12, .1], [.32, .15, .16], .1), stag([.2, .16, .12], [-.2, .25, .1], [.25, -.28, .2], .09));
      for (const [y, v] of [[-1.55, 0], [1.55, 0]]) { const g = new THREE.CylinderGeometry(.17, .17, 1.9, 7); g.rotateZ(Math.PI / 2); g.translate(0, y, .32); L.push(farg(g, TRE2)); for (const x of [-.6, .6]) L.push(fb(TRE2, x, y, 0, .2, .3, .2)); }
      L.push(syl([.6, .48, .32], 1.5, .3, 0, .2, .38, 7), stag(STÅL, [1.5, .3, .38], [1.72, .3, .75], .035), fb(STÅL, 1.5, .3, .36, .05, .16, .1)); }
    return (GEO[n] = MODELLER.samle(L));
  }
  // et svakt skjær per hage (instansfargen ganges med modellens farger)
  const TONER = [[1, 1, 1], [.95, .97, 1], [1, .96, .9], [.94, 1, .94]];

  KROKER.sett3d.push((u, R) => vis(R, u.hage3d));
  // setter tingene A = [{ slag, x, y, z, a, f }] i scenen (og tar bort dem som sto der); A = null tar bare bort
  function vis(R, A) {
    for (const m of mesh) { R.scene.remove(m); if (m.material.dispose) m.material.dispose(); } mesh = []; tall = { ting: 0 };
    if (!A || !A.length || !rot.MODELLER || !MODELLER.samle) return;
    const d = new THREE.Object3D(), c = new THREE.Color(), grupper = {}; for (const t of A) (grupper[t.slag] || (grupper[t.slag] = [])).push(t);
    for (const slag of Object.keys(grupper)) { const I = grupper[slag], m = new THREE.InstancedMesh(lag(slag), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), I.length);
      I.forEach((t, k) => { d.position.set(t.x, t.y, t.z || 0); d.rotation.set(0, 0, t.a || 0); d.updateMatrix(); m.setMatrixAt(k, d.matrix); const f = TONER[Math.floor((t.f || 0) * TONER.length) % TONER.length]; m.setColorAt(k, c.setRGB(f[0], f[1], f[2])); });
      m.frustumCulled = false; m.userData.kilde = 'hage3d.js'; m.userData.hage = slag; R.scene.add(m); mesh.push(m); }
    tall = { ting: A.length }; for (const s of Object.keys(grupper)) tall[s] = grupper[s].length;
  }
  Hage3d.vis = vis;
})(typeof window !== 'undefined' ? window : globalThis);
