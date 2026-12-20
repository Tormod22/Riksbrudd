/* Riksbrudd – ting i hagene i 3D (20. des 2026, brukeren: «lag enda flere 3D-modeller»; utenom lista i docs/modeller-liste.md).
 *
 * Eneboligene hadde bil, postkasse og flaggstang, men hagene var tomme. Omtrent hver tredje enebolig (klassen «hus», 60–300 m²)
 * får én ting i hagen inntil en vegg der det er ledig: trampoline med sikkerhetsnett (den vanligste), hagemøbler (bord, fire stoler
 * og parasoll) eller tørkestativ. I tett bebyggelse (bykjernen) er det færre, og ingen trampoliner. Tingen står aldri i hus, på
 * veg eller fortau, på spor, i vann, på en bane, i en bil eller ved flaggstanga, og ikke i bratt bakke. Samme hus gir samme ting
 * (hash av byggets nummer). Hyttene (klassen «hytte», 20–160 m²) får det som hører til der: vedstabel under tak (halvparten), utedo
 * (en av fem) eller bålplass med stokkbenker (en av ti); eneboliger på landet har av og til en vedstabel.
 * Kjøretøy (modellista nr. 129, 130 og 132): motorsykkel ved 4 % av eneboligene, firehjuling ved 12 % av hyttene og av og til på
 * landet, og over 600 moh. er hyttas firehjuling en snøscooter med slede. Utrykningskjøretøy: ambulanse ved sykehus og legevakt,
 * brannbil ved brannstasjonen og politibil ved politistasjonen (bygningstypen fra Matrikkelen, P.bygg.mt) – inntil en vegg, som resten. Bare husene innen 500 m fra midten av utsnittet får noe (du ser dem bare nær), høyst 110 (telefon 40).
 * Reglene øverst er uten DOM (pipeline/fliser/test_hage3d.js); visningen har ett instansnett per slag (KROKER.bygg3d og sett3d,
 * bare når S ≤ 2200). Ingen kollisjon. Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { areal: [60, 300], andel: { trampoline: .15, møbler: .1, stativ: .08, mc: .04 }, hytteAreal: [20, 160], hytte: { ved: .42, utedo: .18, bål: .1, atv: .12 }, snøMoh: 600, landTett: 6, landVed: .08, landAtv: .06, tett: 40, tettAndel: .4,
    radius: { trampoline: 2.3, møbler: 1.9, stativ: 1.4, ved: 1.5, utedo: 1.1, bål: 2.2, mc: 1.3, atv: 1.5, scooter: 2.9, ambulanse: 3.4, brannbil: 4.4, politibil: 2.7 },
    // utrykningskjøretøy ved bygg Matrikkelen kaller sykehus (719), legevakt (731), politistasjon (821) og brannstasjon (822)
    utrykning: { 719: 'ambulanse', 731: 'ambulanse', 821: 'politibil', 822: 'brannbil' }, utrykningAreal: 150, utrykningAndel: .85, luft: 2.7, minVegg: 5,
    fall: .9, radiusUt: 500, maks: 110, maksMobil: 40 };
  const SLAG = ['trampoline', 'møbler', 'stativ', 'ved', 'utedo', 'bål', 'mc', 'atv', 'scooter', 'ambulanse', 'brannbil', 'politibil'];
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function areal(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  // Hva huset får: 'trampoline' | 'møbler' | 'stativ' | 'ved' | 'utedo' | 'bål' | 'mc' | 'atv' | 'scooter' | null.
  // b: { kl, i, tett, moh }, A: grunnflaten. Firehjulingen ved en hytte er en snøscooter med slede når hytta ligger over snøMoh.
  function velg(b, A) {
    if (!b) return null; const f = hash(b.i, 61, 3); let s = 0;
    { const u = REGLER.utrykning[b.mt | 0]; if (u) return A >= REGLER.utrykningAreal && hash(b.i, 63, 5) < REGLER.utrykningAndel ? u : null; }
    if (b.kl === 'hytte') { if (!(A >= REGLER.hytteAreal[0] && A <= REGLER.hytteAreal[1])) return null; for (const n in REGLER.hytte) { s += REGLER.hytte[n]; if (f < s) return n === 'atv' && (b.moh || 0) >= REGLER.snøMoh ? 'scooter' : n; } return null; }
    if (b.kl !== 'hus' || !(A >= REGLER.areal[0] && A <= REGLER.areal[1])) return null;
    const by = (b.tett || 0) >= REGLER.tett, k = by ? REGLER.tettAndel : 1;
    for (const n in REGLER.andel) { if (by && n === 'trampoline') continue; s += REGLER.andel[n] * k; if (f < s) return n; }
    // på landet (få bygg rundt): av og til en vedstabel inntil veggen
    if ((b.tett || 0) < REGLER.landTett && f > 1 - REGLER.landVed) return 'ved';
    // … eller en firehjuling
    if ((b.tett || 0) < REGLER.landTett && f > 1 - REGLER.landVed - REGLER.landAtv) return 'atv';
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
    const K = []; for (const P of u.hus.omriss) { const b = P.bygg; if (!b) continue; const d = Math.hypot(P[0][0], P[0][1]); if (d > REGLER.radiusUt) continue; const s = velg(b.kl === 'hytte' ? Object.assign({}, b, { moh: hoyde3d(P[0][0] + u.cx, P[0][1] + u.cy, u) }) : b, Math.abs(areal(P))); if (s) K.push({ P, s, d }); }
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
  // hjul med akselen på tvers (langs y) og et lyst nav
  const hjul = (x, y, r, b) => { const g = new THREE.CylinderGeometry(r, r, b, 12); g.translate(x, y, r); return farg(g, [.09, .09, .1]); };
  const nav = (x, y, r, b) => { const g = new THREE.CylinderGeometry(r * .42, r * .42, b, 8); g.translate(x, y, r); return farg(g, [.62, .64, .66]); };
  const RØD = [.62, .14, .11];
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
    else if (n === 'politibil' || n === 'ambulanse' || n === 'brannbil') { // UTRYKNINGSKJØRETØY (modellista nr. 124 og 126 – her sivile): x er lengderetningen
      const pol = n === 'politibil', amb = n === 'ambulanse', l = pol ? 4.6 : amb ? 6 : 8, b = pol ? 1.85 : amb ? 2.1 : 2.5, hr = pol ? .33 : amb ? .38 : .5, GLASS = [.2, .26, .3], BLÅLYS = [.15, .35, .9];
      for (const x of [-l * .31, l * .31]) for (const y of [-(b / 2 - .12), b / 2 - .12]) L.push(hjul(x, y, hr, .24), nav(x, y, hr, .26));
      if (pol) { const K = [.92, .92, .9];
        L.push(fb(K, 0, 0, .3, l, b, .62), fb(K, -.25, 0, .92, l * .52, b - .16, .52), fb(GLASS, -.25, 0, .98, l * .525, b - .12, .36), fb(K, -.25, 0, 1.44, l * .5, b - .2, .04),
          fb([.12, .2, .5], 0, b / 2 + .005, .52, l * .96, .01, .2), fb([.12, .2, .5], 0, -b / 2 - .005, .52, l * .96, .01, .2), fb([.85, .75, .1], 0, b / 2 + .01, .56, l * .5, .01, .08), fb([.85, .75, .1], 0, -b / 2 - .01, .56, l * .5, .01, .08),
          fb(BLÅLYS, -.25, 0, 1.48, .3, 1.1, .1), fb(SVART, l / 2 + .01, 0, .32, .04, b * .9, .22), fb(HVIT, l / 2 + .02, b * .32, .6, .03, .3, .12), fb(HVIT, l / 2 + .02, -b * .32, .6, .03, .3, .12), fb([.7, .1, .08], -l / 2 - .02, b * .34, .62, .03, .26, .12), fb([.7, .1, .08], -l / 2 - .02, -b * .34, .62, .03, .26, .12)); }
      else { const K = amb ? [.9, .8, .1] : [.72, .1, .08], kl = amb ? 3.9 : 5.2, kh = amb ? 2.0 : 2.3, fx = l / 2 - (l - kl) / 2;
        // kassen bak (sykerommet / pumpe og utstyr) og førerhuset foran
        L.push(fb(K, -l / 2 + kl / 2, 0, .4, kl, b, kh), fb(amb ? K : [.9, .9, .88], fx, 0, .4, l - kl, b - .06, amb ? 1.55 : 1.9), fb(GLASS, fx + .12, 0, amb ? 1.25 : 1.5, l - kl - .2, b - .02, .55), fb(SVART, l / 2 + .01, 0, .42, .04, b * .92, .3),
          fb(BLÅLYS, fx - .3, b * .3, amb ? 1.96 : 2.31, .3, .34, .12), fb(BLÅLYS, fx - .3, -b * .3, amb ? 1.96 : 2.31, .3, .34, .12), fb(BLÅLYS, -l / 2 + .2, 0, .4 + kh, .2, b * .7, .1),
          fb(HVIT, l / 2 + .02, b * .34, .78, .03, .32, .14), fb(HVIT, l / 2 + .02, -b * .34, .78, .03, .32, .14));
        if (amb) { for (const sy of [-1, 1]) L.push(fb([.1, .45, .25], -l / 2 + kl / 2, sy * (b / 2 + .005), 1.0, kl * .96, .01, .34), fb([.75, .12, .1], -l / 2 + kl / 2, sy * (b / 2 + .01), 1.75, kl * .5, .01, .1), fb(GLASS, -l / 2 + kl * .72, sy * (b / 2 + .01), 1.5, .8, .01, .5));
          L.push(fb([.8, .8, .78], -l / 2 - .01, 0, .5, .03, b * .86, kh - .25), fb(SVART, -l / 2 - .03, 0, .5, .02, .04, kh - .25)); }
        else { for (const sy of [-1, 1]) for (let q = 0; q < 3; q++) L.push(fb([.72, .74, .76], -l / 2 + .7 + q * 1.5, sy * (b / 2 + .005), .95, 1.3, .01, 1.5));
          // stigen på taket, slangetrommel bak og en stripe langs siden
          L.push(fb(STÅL, -l / 2 + kl / 2, .5, .4 + kh, kl * .92, .06, .1), fb(STÅL, -l / 2 + kl / 2, -.1, .4 + kh, kl * .92, .06, .1));
          for (let q = 0; q < 9; q++) L.push(fb(STÅL, -l / 2 + .5 + q * (kl * .92 - .6) / 8, .2, .43 + kh, .05, .6, .05));
          for (const sy of [-1, 1]) L.push(fb([.92, .82, .12], 0, sy * (b / 2 + .012), .62, l * .9, .01, .16)); } } }
    else if (n === 'atv') { // firehjuling: fire brede hjul, skjermer, sete, styre og bagasjebrett foran og bak
      for (const x of [-.62, .62]) for (const y of [-.46, .46]) L.push(hjul(x, y, .3, .26), nav(x, y, .3, .28));
      L.push(fb(RØD, 0, 0, .34, 1.45, .46, .3), fb(RØD, .62, 0, .64, .72, 1.08, .09), fb(RØD, -.62, 0, .64, .72, 1.08, .09), fb(RØD, .28, 0, .64, .5, .42, .22), fb(SVART, -.22, 0, .7, .8, .38, .16));
      L.push(stag(SVART, [.52, 0, .8], [.44, 0, 1.06], .06), stag(SVART, [.44, -.4, 1.06], [.44, .4, 1.06], .05), fb(SVART, .88, 0, .76, .44, .8, .03), fb(SVART, -.88, 0, .76, .5, .8, .03), fb(HVIT, 1.0, 0, .5, .05, .34, .12), fb(STÅL, 1.02, 0, .3, .06, .7, .08)); }
    else if (n === 'mc') { // motorsykkel på sidestøtte: to hjul, gaffel, tank, sete, motor, eksos og styre – heller litt
      for (const x of [-.72, .72]) L.push(hjul(x, 0, .33, .12), nav(x, 0, .33, .14));
      L.push(stag(STÅL, [.72, 0, .33], [.38, 0, .98], .07), fb(BLÅ, .1, 0, .7, .52, .3, .24), fb(SVART, -.36, 0, .74, .62, .28, .12), fb(STÅL, .04, 0, .26, .46, .3, .4), fb(BLÅ, -.74, 0, .68, .46, .16, .06), fb(BLÅ, .72, 0, .68, .4, .14, .05));
      L.push(stag(STÅL, [-.95, .17, .42], [.12, .17, .3], .08), stag(SVART, [.38, -.36, 1.0], [.38, .36, 1.0], .04), fb(HVIT, .5, 0, .84, .1, .18, .18), stag(SVART, [0, -.06, .3], [0, -.32, .08], .03), stag(SVART, [-.36, 0, .5], [-.72, 0, .33], .06), fb([.7, .1, .08], -.98, 0, .66, .04, .12, .06));
      const g = MODELLER.samle(L); g.rotateX(.17); return (GEO[n] = g); }
    else if (n === 'scooter') { // snøscooter med slede: belte, ski, panser, vindskjerm og sete; trekkstang til en slede med kasse under presenning
      const o = 1;
      L.push(fb(SVART, o - .55, 0, 0, 1.5, .4, .28), fb(GRØNN, o - .5, 0, .28, 1.5, .46, .1), fb(SVART, o - .6, 0, .38, 1.0, .36, .2), fb(GRØNN, o + .5, 0, .22, 1.0, .62, .4), fb(GRØNN, o + 1.1, 0, .18, .3, .5, .26), fb(HVIT, o + 1.26, 0, .32, .03, .3, .1));
      { const v = new THREE.BoxGeometry(.04, .52, .34); v.rotateY(-.5); v.translate(o + .22, 0, .78); L.push(farg(v, [.55, .66, .72])); }
      L.push(stag(SVART, [o + .12, -.36, .78], [o + .12, .36, .78], .04), stag(SVART, [o + .3, 0, .6], [o + .12, 0, .78], .05));
      for (const y of [-.46, .46]) L.push(fb(SVART, o + .95, y, 0, 1.15, .14, .05), stag(SVART, [o + 1.5, y, .03], [o + 1.72, y, .2], .12), stag(STÅL, [o + .72, y * .6, .32], [o + .95, y, .06], .05));
      L.push(stag(STÅL, [o - 1.3, 0, .16], [o - 1.95, 0, .14], .05));
      for (const y of [-.36, .36]) { L.push(fb(TRE, o - 2.85, y, 0, 1.9, .06, .08), stag(TRE, [o - 1.9, y, .04], [o - 1.72, y, .2], .07)); for (const x of [-3.5, -2.85, -2.2]) L.push(fb(TRE, o + x, y, .08, .06, .06, .14)); }
      L.push(fb(TRE, o - 2.85, 0, .2, 1.75, .8, .04), fb(BLÅ, o - 2.85, 0, .24, 1.25, .66, .38), fb([.12, .25, .47], o - 2.85, 0, .62, 1.3, .7, .03), stag(HVIT, [o - 3.4, -.34, .5], [o - 2.3, .34, .5], .025)); }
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
