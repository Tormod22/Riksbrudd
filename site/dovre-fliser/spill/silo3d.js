/* Riksbrudd – siloer ved gårdene i 3D (19. des 2026, brukeren: «lag enda flere 3D-modeller»; docs/modeller-liste.md nr. 201 kornsilo).
 *
 * Kartdataene har låvene (bygg av type 4, landbruk), men ikke siloene som står inntil dem. Her får en del av de større låvene en
 * tårnsilo ved en av langveggene: Silo3d.velg(areal, moh, i) – låver over 220 m² under 500 moh., omtrent hver fjerde (fast per bygg) –
 * og Silo3d.plass(P, fri) finner stedet: midt på en vegg som er lang nok, rett ut fra veggen, der det er fritt (ikke i et annet hus,
 * på veg eller i vann). Tre utgaver: blå stålsilo med kuppel, grå betongsilo med kjegletak, grønn glassfibersilo. Trær, busker og
 * steiner ryddes der siloen står. Reglene øverst er uten DOM (pipeline/fliser/test_silo3d.js); visningen har ett instansnett per
 * utgave (KROKER.bygg3d og sett3d, bare når S ≤ 2200). Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { minAreal: 220, maksMoh: 500, andel: .26, radius: 2.2, luft: 1.7, minVegg: 7, maks: 60, utgaver: 3 };
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // flateinnholdet av et omriss (med fortegn: positivt mot klokka)
  function areal(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  // skal låven (areal m², moh., byggnummer i) ha silo? Gir null eller { utgave 0–2, høyde (faktor .85–1.2) }
  function velg(A, moh, i) {
    if (!(A >= REGLER.minAreal) || !(moh < REGLER.maksMoh)) return null; if (hash(i, 77, 3) >= REGLER.andel) return null;
    return { utgave: Math.floor(hash(i, 78, 4) * REGLER.utgaver) % REGLER.utgaver, høyde: .85 + hash(i, 79, 5) * .35 };
  }
  // stedet: midt på (eller en tredel inn på) en vegg på minst minVegg meter, radius + luft rett ut fra veggen. De lengste veggene først.
  // fri(x, y) sier om et punkt er ledig; siloen prøves i midten og åtte steder 1,2 m utenfor kanten (takutstikket på låven skal ikke ta i siloen). Gir [x, y] eller null.
  function plass(P, fri) {
    const n = P.length, sg = areal(P) >= 0 ? 1 : -1, r = REGLER.radius, V = [];
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l >= REGLER.minVegg) V.push({ a, dx, dy, l }); }
    V.sort((p, q) => q.l - p.l);
    for (const v of V) { const nx = sg * v.dy / v.l, ny = -sg * v.dx / v.l;
      for (const t of [.5, .28, .72]) { const x = v.a[0] + v.dx * t + nx * (r + REGLER.luft), y = v.a[1] + v.dy * t + ny * (r + REGLER.luft); let ok = fri(x, y);
        for (let k = 0; ok && k < 8; k++) ok = fri(x + Math.cos(k * .785) * (r + 1.2), y + Math.sin(k * .785) * (r + 1.2));
        if (ok) return [x, y]; } }
    return null;
  }
  let tall = { siloer: 0, låver: 0 }, mesh = [];
  const api = { REGLER, areal, velg, plass, antall: () => Object.assign({}, tall), nett: () => mesh };
  rot.Silo3d = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  KROKER.bygg3d.push(async u => {
    u.silo3d = null; if (u.S > 2200 || !u.hus || !u.hus.omriss) return;
    const D = [], soner = []; let låver = 0;
    for (const P of u.hus.omriss) { if (!P || P.length < 3 || !P.bygg || P.bygg.kl !== 'låve' || D.length / 6 >= REGLER.maks) continue; låver++;
      let mx = 0, my = 0; for (const p of P) { mx += p[0]; my += p[1]; } mx /= P.length; my /= P.length; if (Math.abs(mx) > u.S - 20 || Math.abs(my) > u.S - 20) continue;
      const moh = hoyde3d(mx + u.cx, my + u.cy, u), v = velg(Math.abs(areal(P)), moh, P.bygg.i); if (!v) continue;
      // fritt = på land, ikke på veg eller spor, ikke i et hus (låven selv ligger r + luft unna, men nærHus har 2 m margin – prøv punktet)
      const fri = (x, y) => Math.abs(x) < u.S - 8 && Math.abs(y) < u.S - 8 && !iVann3d(u, x, y) && !(u.påVeg && u.påVeg(x, y)) && !(u.påBane && u.påBane(x, y)) && !(u.vegNær && u.vegNær(x, y)) && !iHus(u, x, y);
      const p = plass(P, fri); if (!p) continue;
      D.push(p[0], p[1], (hoyde3d(p[0] + u.cx, p[1] + u.cy, u) - u.h0) * R3.EX - .15, hash(P.bygg.i, 5, 6) * 6.283, v.utgave, v.høyde); soner.push([p[0], p[1], p[0], p[1], REGLER.radius + 1.6]);
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    u.silo3d = { data: new Float32Array(D), låver };
    if (soner.length && rot.Punkter3d && Punkter3d.rydd) Punkter3d.rydd(u, soner);
  });
  // er punktet inne i et husomriss (uten margin)? Rutenettet fra hindringene brukes når det finnes, ellers alle omrissene.
  function iHus(u, x, y) {
    for (const P of u.hus.omriss) { if (!P || P.length < 3) continue; if (!P.bbS) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of P) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } P.bbS = [x0, y0, x1, y1]; }
      const b = P.bbS; if ((x < b[0] - .6 || x > b[2] + .6 || y < b[1] - .6 || y > b[3] + .6)) continue;
      let inne = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], c = P[j]; if ((a[1] > y) !== (c[1] > y) && x < (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1]) + a[0]) inne = !inne; }
      if (inne) return true; }
    return false;
  }

  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z + sz / 2); return farg(g, c); };
  const syl = (c, x, y, z, r, h, seg = 14, rTopp = r) => { const g = new THREE.CylinderGeometry(rTopp, r, h, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); return farg(g, c); };
  const GEO = {};
  // SILO (radius 2,2 m, 10 m høy før skalering): 0 = blå stål med kuppel, 1 = grå betong med kjegletak, 2 = grønn glassfiber med flat hette
  function lag(n) {
    if (GEO[n]) return GEO[n]; const r = REGLER.radius, H = 10, L = [], BET = [.64, .63, .6], STÅL = [.62, .64, .66], MØRK = [.2, .21, .23];
    const kropp = n === 0 ? [.13, .2, .36] : n === 1 ? [.68, .67, .63] : [.2, .36, .27], bånd = n === 0 ? [.1, .15, .28] : n === 1 ? [.5, .49, .46] : [.14, .27, .2];
    L.push(syl(BET, 0, 0, 0, r + .25, .35), syl(kropp, 0, 0, .35, r, H));
    for (let z = 1.4; z < H; z += n === 1 ? 1.0 : 1.45) L.push(syl(bånd, 0, 0, .35 + z, r + .03, .07));
    if (n === 0) { const k = new THREE.SphereGeometry(r, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2); k.rotateX(Math.PI / 2); k.scale(1, 1, .5); k.translate(0, 0, H + .35); L.push(farg(k, [.74, .76, .78])); L.push(syl(STÅL, 0, 0, H + .35 + r * .5 - .05, .25, .3, 8)); }
    else if (n === 1) { L.push(syl([.42, .2, .16], 0, 0, H + .35, r + .2, 1.5, 14, .15), syl(STÅL, 0, 0, H + 1.85, .12, .35, 6)); }
    else { L.push(syl([.16, .3, .22], 0, 0, H + .35, r + .06, .3, 14), syl([.24, .42, .32], 0, 0, H + .65, r * .9, .45, 14, r * .35)); }
    // stige med ryggbøyler, fyllerør opp langs siden, luke nederst og en liten plattform øverst
    for (const sy of [-.22, .22]) L.push(fb(STÅL, r + .1, sy, .6, .04, .04, H - .2)); for (let z = .9; z < H; z += .38) L.push(fb(STÅL, r + .1, 0, z, .03, .46, .03));
    for (let z = 2.6; z < H; z += 1.5) L.push(fb(STÅL, r + .42, 0, z, .03, .7, .03), fb(STÅL, r + .26, -.35, z, .34, .03, .03), fb(STÅL, r + .26, .35, z, .34, .03, .03));
    L.push(fb(STÅL, r + .3, 0, H + .3, .7, .9, .05), syl(MØRK, -r * .72, -r * .72, .35, .13, H + .4, 8), fb(MØRK, 0, -r - .02, .5, .8, .06, 1.0), fb([.8, .66, .16], 0, r + .02, 6.5, .9, .03, .5));
    return (GEO[n] = MODELLER.samle(L));
  }
  KROKER.sett3d.push((u, R) => {
    for (const m of mesh) { R.scene.remove(m); m.material.dispose(); } mesh = []; tall = { siloer: 0, låver: 0 };
    const A = u.silo3d; if (!A || !rot.MODELLER || !MODELLER.samle) return; tall.låver = A.låver; const D = A.data, n = D.length / 6, d = new THREE.Object3D();
    for (let v = 0; v < REGLER.utgaver; v++) { const I = []; for (let k = 0; k < n; k++) if ((D[k * 6 + 4] | 0) === v) I.push(k); if (!I.length) continue;
      const m = new THREE.InstancedMesh(lag(v), new THREE.MeshLambertMaterial({ vertexColors: true }), I.length);
      I.forEach((k, j) => { d.position.set(D[k * 6], D[k * 6 + 1], D[k * 6 + 2]); d.rotation.set(0, 0, D[k * 6 + 3]); d.scale.set(1, 1, D[k * 6 + 5]); d.updateMatrix(); m.setMatrixAt(j, d.matrix); });
      m.frustumCulled = false; m.castShadow = true; m.userData.kilde = 'silo3d.js'; m.userData.silo = v; R.scene.add(m); mesh.push(m); tall.siloer += I.length; }
  });
  api.modell = lag;
})(typeof window !== 'undefined' ? window : globalThis);
