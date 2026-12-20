/* Riksbrudd – utstyr ute ved industribyggene i 3D (20. des 2026, brukeren: «lag enda flere 3D-modeller»; docs/modeller-liste.md nr. 196
 * fabrikk, 197 sagbruk, 198 smelteverk, 200 tankanlegg).
 *
 * Industribyggene var like haller uansett bransje. Bygg der kartdataene sier hvilken bransje det er (P.bygg.ind fra husflisene, se
 * spill/industri.js – ca. 19 000 bygg i landet), får nå en gårdsplass ved den lengste ledige veggen med det som hører bransjen til:
 * tømmerlunne og plankestabler ved sagbruk, plankestabler ved trevare, stående tanker ved olje, liggende trykktanker ved gass, pukk-
 * og sandhauger med transportbånd ved stein, fiskekar og kasser ved fisk, høye rustfrie siloer ved mat/meieri, stålbjelker og
 * skrapcontainer ved metall, en båt i krybbe ved verft, transformatorer ved kraft, containere og paller ved lager, åpne containere og
 * baller ved gjenvinning, gjæringstanker ved bryggeri, tank og væskebeholdere ved kjemi. Store bygg (over 1200 m²) i olje, metall, kraft
 * og kjemi har omtrent annenhver gang en høy pipe. Bygg uten kjent bransje får ingenting – vi gjetter ikke i 3D.
 * Reglene øverst er uten DOM (pipeline/fliser/test_industri3d.js); visningen har ett instansnett per bransje og ett for pipene
 * (KROKER.bygg3d og sett3d, bare når S ≤ 2200). Trær, busker og steiner ryddes på gårdsplassen. Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { minAreal: 150, radius: 5.5, luft: 2.6, minVegg: 9, maks: 70, pipeAreal: 1200, pipeAndel: .5, pipeInd: [3, 8, 10, 14], sammeAvstand: 75, pipeAvstand: 220 };
  const NAVN = { 1: 'tømmerlunne', 2: 'plankestabler', 3: 'oljetanker', 4: 'gasstanker', 5: 'pukkhauger', 6: 'fiskekar', 7: 'siloer', 8: 'stålbjelker', 9: 'båt i krybbe', 10: 'transformatorer',
    11: 'containere', 12: 'avfallscontainere', 13: 'gjæringstanker', 14: 'kjemitank' };
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function areal(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  // Hva bygget får: null, eller { ind, pipe (true/false) }. b: { kl, ind, i }, A: grunnflaten i m².
  function velg(b, A) {
    if (!b || (b.kl !== 'industri' && b.kl !== 'lager') || !(A >= REGLER.minAreal)) return null; const ind = b.ind | 0; if (!NAVN[ind]) return null;
    return { ind, pipe: A >= REGLER.pipeAreal && REGLER.pipeInd.includes(ind) && hash(b.i, 91, 7) < REGLER.pipeAndel };
  }
  // Gårdsplassen: midt på (eller en tredel inn på) en vegg på minst minVegg meter, radius + luft rett ut fra veggen, de lengste veggene
  // først. fri(x, y) sier om et punkt er ledig; plassen prøves i midten og åtte steder på kanten. Gir [x, y, veggens retning] eller null.
  function plass(P, fri, r = REGLER.radius) {
    const n = P.length, sg = areal(P) >= 0 ? 1 : -1, V = [];
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l >= REGLER.minVegg) V.push({ a, dx, dy, l }); }
    V.sort((p, q) => q.l - p.l);
    for (const v of V) { const nx = sg * v.dy / v.l, ny = -sg * v.dx / v.l;
      for (const t of [.5, .3, .7]) { const x = v.a[0] + v.dx * t + nx * (r + REGLER.luft), y = v.a[1] + v.dy * t + ny * (r + REGLER.luft); let ok = fri(x, y);
        for (let k = 0; ok && k < 8; k++) ok = fri(x + Math.cos(k * .785) * r, y + Math.sin(k * .785) * r);
        // modellens +y peker bort fra veggen: retningen er veggens retning dreid så utsiden ligger til venstre
        if (ok) return [x, y, Math.atan2(ny, nx) - Math.PI / 2]; } }
    return null;
  }

  const Industri3d = { REGLER, NAVN, hash, areal, velg, plass, antall: () => tall, nett: () => mesh, modell: n => (typeof THREE !== 'undefined' ? lag(n) : null) };
  rot.Industri3d = Industri3d; if (typeof module !== 'undefined') module.exports = Industri3d;
  let mesh = [], tall = { bygg: 0, plasser: 0, piper: 0 };
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  // ---------- hvor gårdsplassene ligger (husomrissene fra hus3d: u.hus.omriss med P.bygg) ----------
  KROKER.bygg3d.push(async u => {
    u.industri3d = null; if (u.S > 2200 || !u.hus || !u.hus.omriss) return;
    const fri = (x, y) => Math.abs(x) < u.S - 15 && Math.abs(y) < u.S - 15 && !((typeof nærHus === 'function' && nærHus(u, x, y)) || (u.påVeg && u.påVeg(x, y)) || (u.vegNær && u.vegNær(x, y)) || (u.påBane && u.påBane(x, y)) || (typeof iVann3d === 'function' && iVann3d(u, x, y)) || (u.påAnlegg && u.påAnlegg(x, y)));
    const K = []; let bygg = 0;
    for (const P of u.hus.omriss) { const b = P.bygg; if (!b || !(b.ind > 0)) continue; const v = velg(b, Math.abs(areal(P))); if (!v) continue; bygg++; K.push({ P, v, d: Math.hypot(P[0][0], P[0][1]) }); }
    const ut = [], piper = [], soner = [], tatt = [];
    // de største byggene først (da er det hovedbygget i et anlegg som får gårdsplassen), og to like gårdsplasser står ikke nærmere
    // hverandre enn sammeAvstand – et anlegg med tretti bygg i samme bransje får ikke tretti like stabler
    K.sort((p, q) => Math.abs(areal(q.P)) - Math.abs(areal(p.P)));
    for (const k of K) { if (ut.length >= REGLER.maks) break;
      if (ut.some(o => o.ind === k.v.ind && Math.hypot(o.x - k.P[0][0], o.y - k.P[0][1]) < REGLER.sammeAvstand)) continue;
      const s = plass(k.P, (x, y) => fri(x, y) && !tatt.some(t => Math.hypot(t[0] - x, t[1] - y) < REGLER.radius + 1)); if (!s) continue;
      const z = (hoyde3d(s[0] + u.cx, s[1] + u.cy, u) - u.h0) * R3.EX; ut.push({ ind: k.v.ind, x: s[0], y: s[1], z, a: s[2], f: hash(k.P.bygg.i, 92, 3) }); tatt.push(s); soner.push([s[0], s[1], s[0], s[1], REGLER.radius + .5]);
      // pipa står like utenfor enden av gårdsplassen, inntil veggen – bare når det er ledig der
      if (k.v.pipe) { const c = Math.cos(s[2]), sn = Math.sin(s[2]), px = s[0] + c * 6.6 + sn * 3.8, py = s[1] + sn * 6.6 - c * 3.8; if (fri(px, py) && !piper.some(q => Math.hypot(q.x - px, q.y - py) < REGLER.pipeAvstand)) piper.push({ x: px, y: py, z: (hoyde3d(px + u.cx, py + u.cy, u) - u.h0) * R3.EX, h: .8 + hash(k.P.bygg.i, 93, 5) * .5 }); }
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    u.industri3d = { plasser: ut, piper, bygg };
    if (soner.length && rot.Punkter3d && Punkter3d.rydd) Punkter3d.rydd(u, soner);
  });

  // ---------- modellene: x langs veggen, +y bort fra veggen, z = 0 er bakken; hver gruppe holder seg innenfor ca. 10 × 9 m ----------
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz, vri = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (vri) g.rotateZ(vri); g.translate(x, y, z + sz / 2); return farg(g, c); };
  // stående sylinder (rTopp kan være mindre: kjegle) og liggende sylinder langs x
  const syl = (c, x, y, z, r, h, seg = 12, rTopp = r) => { const g = new THREE.CylinderGeometry(rTopp, r, h, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); return farg(g, c); };
  const ligg = (c, x, y, z, r, l, seg = 10, vri = 0) => { const g = new THREE.CylinderGeometry(r, r, l, seg); g.rotateZ(Math.PI / 2 + vri); g.translate(x, y, z); return farg(g, c); };
  const stag = (c, a, b, t = .1) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1, g = new THREE.BoxGeometry(l, t, t);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return farg(g, c); };
  const kule = (c, x, y, z, r, sx = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 10, 6); g.scale(sx, 1, sz); g.translate(x, y, z); return farg(g, c); };
  const HVIT = [.86, .86, .84], STÅL = [.62, .64, .66], MØRK = [.2, .21, .23], RUST = [.45, .26, .17], TRE = [.62, .5, .32], TRE2 = [.45, .34, .21], BARK = [.36, .27, .18], BET = [.6, .6, .58], GUL = [.82, .62, .12],
    BLÅ = [.14, .32, .52], RØD = [.55, .17, .13], GRØNN = [.2, .4, .26], PUKK = [.47, .47, .46], SAND = [.66, .58, .42];
  const GEO = {};
  function lag(n) {
    if (GEO[n]) return GEO[n]; const L = [];
    const plank = (x, y, l, b, lagN) => { for (let i = 0; i < lagN; i++) { L.push(fb(i % 2 ? TRE : [.68, .56, .37], x, y, .12 + i * .3, l, b, .24)); } L.push(fb(TRE2, x - l * .3, y, 0, .1, b, .12), fb(TRE2, x + l * .3, y, 0, .1, b, .12)); };
    const container = (c, x, y, vri = 0) => { L.push(fb(c, x, y, 0, 6.06, 2.44, 2.59, vri), fb([c[0] * .7, c[1] * .7, c[2] * .7], x, y, 2.59, 6.1, 2.48, .04, vri)); };
    if (n === 1) { // SAGBRUK: tømmerlunne (tre lag stokker mellom støtter) og to plankestabler
      let k = 0; for (let rad = 0; rad < 3; rad++) for (let q = 0; q < 6 - rad; q++) { const r = .2 + ((k * 7) % 5) * .012; L.push(ligg(k % 3 ? BARK : [.42, .32, .2], -2.2 + ((k * 3) % 5 - 2) * .1, -2.6 + rad * .22 + q * .46, r + rad * .4, r, 5.2 - ((k * 5) % 4) * .2, 7)); k++; }
      for (const x of [-4.4, 0]) for (const y of [-2.9, -.2]) L.push(fb(TRE2, x, y, 0, .14, .14, 1.5));
      plank(2.6, -2.4, 3.8, 1.1, 4); plank(2.6, -.6, 3.8, 1.1, 3); plank(-1.5, 2.2, 4.4, 1.1, 5); L.push(syl([.74, .64, .42], 3.2, 2.4, 0, 1.7, 1.1, 10, .1)); }
    else if (n === 2) { plank(-2.4, -1.8, 4.2, 1.1, 5); plank(-2.4, -.4, 4.2, 1.1, 4); plank(2.4, -1.6, 3.6, 1.1, 3); plank(1.6, 1.8, 4.6, 1.1, 5); L.push(fb(TRE2, -2.8, 2.2, 0, 1.2, 1.0, .14), fb(HVIT, -2.8, 2.2, .14, 1.1, .9, .8)); }
    else if (n === 3 || n === 14) { // OLJE/KJEMI: stående tanker med rekkverk på toppen, rørgate og oppsamlingskant
      const T = n === 3 ? [[-2.4, -.6, 2.4, 7], [2.7, -.9, 2.1, 6]] : [[-2.2, -.8, 2.0, 5.5]];
      for (const [x, y, r, h] of T) { L.push(syl(HVIT, x, y, 0, r, h, 14), syl([.7, .7, .69], x, y, h, r, .35, 14, r * .2), syl(MØRK, x, y, h * .62, r + .02, .12, 14), fb(STÅL, x + r + .25, y, 0, .08, .5, h + .9));
        for (let q = 0; q < 6; q++) L.push(fb(GUL, x + Math.cos(q * 1.05) * r * .97, y + Math.sin(q * 1.05) * r * .97, h, .05, .05, .9)); }
      L.push(ligg(STÅL, 0, 2.2, .7, .12, 9), ligg(STÅL, 0, 2.5, .7, .09, 9), fb(BET, 0, -3.9, 0, 10, .2, .45), fb(BET, 0, 3.4, 0, 10, .2, .45));
      for (const x of [-3.6, 0, 3.6]) L.push(fb(STÅL, x, 2.35, 0, .12, .5, .7));
      if (n === 14) { for (const [x, y] of [[2.2, -1.6], [3.5, -1.6], [2.2, -.2], [3.5, -.2], [2.85, -.9]]) { const z = y === -.9 ? 1.25 : 0; if (y === -.9 && x !== 2.85) continue; L.push(fb(TRE2, x, y, z, 1.2, 1.0, .14), fb([.9, .9, .88], x, y, z + .14, 1.1, .9, 1.0), fb(STÅL, x, y, z + 1.14, 1.14, .94, .04)); }
        L.push(fb([.85, .45, .1], 2.85, -2.4, .6, 1.0, .04, .7)); } }
    else if (n === 4) { // GASS: to liggende trykktanker på sadler, med kuppelender og varselskilt
      for (const y of [-1.6, 1.2]) { L.push(ligg(HVIT, 0, y, 1.9, 1.15, 6.4, 12), kule(HVIT, -3.2, y, 1.9, 1.15, .6), kule(HVIT, 3.2, y, 1.9, 1.15, .6), syl(STÅL, .8, y, 3.0, .22, .35, 8), ligg(STÅL, 0, y, 3.12, .05, 5.5, 6));
        for (const x of [-2, 2]) L.push(fb(BET, x, y, 0, .5, 2.0, .9)); }
      L.push(fb(STÅL, -4.4, -3.4, 0, .08, .08, 1.9), fb(GUL, -4.4, -3.4, 1.3, .04, .7, .6), fb(BET, 0, -3.9, 0, 10, .2, .45)); }
    else if (n === 5) { // STEIN: pukkhaug og sandhaug, og et transportbånd på stativ opp til haugtoppen
      L.push(syl(PUKK, -2.4, -.4, 0, 3.3, 2.7, 12, .15), syl(SAND, 2.9, .6, 0, 2.5, 2.0, 12, .12));
      // hjullaster (modellista nr. 127) med skuffa mot pukkhaugen: fire store hjul, motor bak, førerhus, løftearmer og skuffe
      { const H = [], hj = (x, y) => { const g = new THREE.CylinderGeometry(.62, .62, .5, 12); g.translate(x, y, .62); H.push(farg(g, [.08, .08, .09])); const n = new THREE.CylinderGeometry(.26, .26, .54, 8); n.translate(x, y, .62); H.push(farg(n, GUL)); };
        for (const x of [.6, 2.9]) for (const y of [-.85, .85]) hj(x, y);
        H.push(fb(GUL, 2.85, 0, .62, 2.0, 1.6, 1.0), fb(MØRK, 3.86, 0, .8, .04, 1.2, .6), fb(GUL, .75, 0, .62, 1.4, 1.2, .75), fb([.3, .36, .4], 1.75, 0, 1.35, 1.15, 1.35, 1.25), fb(GUL, 1.75, 0, 2.6, 1.3, 1.5, .1), fb(MØRK, 1.75, 0, 1.0, 1.2, 1.4, .36));
        H.push(syl(MØRK, 3.3, .5, 1.62, .07, .7, 6), fb(MØRK, -1.05, 0, .12, .75, 2.3, .7), fb(MØRK, -.75, 0, .82, .2, 2.3, .14));
        for (const y of [-.55, .55]) H.push(stag(GUL, [1.0, y, 1.3], [-.7, y, .55], .2), stag(STÅL, [.6, y * .5, 1.25], [-.2, y * .5, .95], .1));
        for (const g of H) { g.rotateZ(.5); g.translate(1.9, -4.1, 0); L.push(g); } }
      const bånd = new THREE.BoxGeometry(6.6, .8, .22); bånd.rotateY(-.42); bånd.translate(-2.4, 3.0, 2.2); L.push(farg(bånd, MØRK));
      L.push(fb(GUL, -4.9, 3.0, 0, .14, .9, 1.0), fb(GUL, -2.4, 3.0, 0, .14, .9, 2.1), fb(GUL, .3, 3.0, 0, .14, .9, 3.3), fb(GUL, -5.6, 3.0, 0, 1.2, 1.2, .9)); }
    else if (n === 6) { // FISK: stabler av blå fiskekar, hvite kasser på paller og en liten issilo
      for (const [x, y, h] of [[-3.4, -2, 3], [-2.0, -2, 3], [-3.4, -.7, 2], [-2.0, -.7, 3], [-.6, -2, 2]]) for (let i = 0; i < h; i++) L.push(fb(i % 2 ? BLÅ : [.18, .38, .58], x, y, i * .72, 1.2, 1.0, .68), fb(MØRK, x, y, i * .72 + .68, 1.1, .9, .04));
      for (const [x, y] of [[1.4, -2], [2.7, -2], [1.4, -.6]]) { L.push(fb(TRE2, x, y, 0, 1.2, 1.0, .14)); for (let i = 0; i < 4; i++) L.push(fb(HVIT, x, y, .14 + i * .3, 1.1, .9, .27)); }
      L.push(syl(HVIT, 3.2, 2.1, 1.6, 1.3, 3.6, 12), syl(HVIT, 3.2, 2.1, 5.2, 1.3, .5, 12, .2), syl(STÅL, 3.2, 2.1, .7, .3, .9, 8, 1.3)); for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.push(fb(STÅL, 3.2 + dx * .9, 2.1 + dy * .9, 0, .12, .12, 1.7)); }
    else if (n === 7 || n === 13) { // MAT/MEIERI: to høye rustfrie siloer. BRYGGERI: tre gjæringstanker med kjeglebunn på bein
      const T = n === 7 ? [[-1.8, -1.2, 1.35, 9], [1.6, -1.2, 1.35, 8]] : [[-2.6, -1.4, .95, 4.2], [-.3, -1.4, .95, 4.2], [2.0, -1.4, .95, 4.2]];
      for (const [x, y, r, h] of T) { L.push(syl(STÅL, x, y, 1.5, r, h, 14), syl([.7, .72, .74], x, y, 1.5 + h, r, .6, 14, r * .15), syl(STÅL, x, y, .5, r * .2, 1.0, 12, r), syl(MØRK, x, y, 1.5 + h * .5, r + .02, .08, 14));
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.push(fb([.5, .52, .54], x + dx * r * .68, y + dy * r * .68, 0, .1, .1, 1.6)); L.push(fb([.5, .52, .54], x, y + r + .1, 1.5, .4, .04, h)); }
      L.push(ligg(STÅL, 0, .4, .5, .08, 6), fb(BET, 0, -1.2, 0, 8.4, 3.8, .12)); if (n === 13) for (const x of [-3.2, -2.3, -1.4]) L.push(syl([.5, .52, .5], x, 2.4, 0, .22, .6, 10), syl(MØRK, x, 2.4, .6, .2, .03, 10)); }
    else if (n === 8) { // METALL: stålbjelker i bunt, plater og en skrapcontainer
      for (let i = 0; i < 6; i++) L.push(fb(i % 2 ? RUST : [.38, .3, .26], -2.2, -2.4 + (i % 3) * .5, Math.floor(i / 3) * .36, 7, .32, .3)); for (const x of [-4.6, .2]) L.push(fb(TRE2, x, -1.9, -.02, .16, 1.7, .1));
      for (let i = 0; i < 4; i++) L.push(fb([.36 + i * .02, .37, .39], 2.8, -1.8, i * .09, 2.6, 1.5, .07));
      L.push(fb(BLÅ, -1.8, 2.0, 0, 4.4, 2.0, 1.3), fb([.1, .1, .11], -1.8, 2.0, 1.3, 4.2, 1.8, .02), fb(RUST, -1.4, 2.0, 1.2, 1.6, 1.0, .5, .4), fb([.4, .4, .42], -2.6, 1.9, 1.2, 1.2, .8, .4, -.3), syl(RUST, 3.0, 2.0, 0, .9, .1, 12), syl(RUST, 3.0, 2.0, .1, .9, .1, 12)); }
    else if (n === 9) { // VERFT: en båt på land i krybbe (skrog, kjøl, styrehus), stiger og tønner
      const sk = new THREE.SphereGeometry(1, 12, 8); sk.scale(4.2, 1.35, 1.2); sk.translate(0, 0, 2.0); const p = sk.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 2.2) p.setZ(i, 2.2); sk.computeVertexNormals();
      L.push(farg(sk, [.2, .3, .42]), fb(HVIT, .2, 0, 2.2, 6.6, 2.3, .1), fb(HVIT, -1.2, 0, 2.3, 1.8, 1.5, 1.4), fb([.16, .2, .24], -.28, 0, 2.9, .04, 1.3, .6), fb(RUST, 0, 0, .55, 6.4, .16, .5));
      for (const x of [-2.4, 0, 2.4]) { L.push(fb(TRE2, x, 0, 0, .2, 3.0, .2)); for (const s of [-1, 1]) { const st = new THREE.BoxGeometry(.14, .14, 2.0); st.rotateX(s * .42); st.translate(x, s * 1.25, 1.0); L.push(farg(st, TRE2)); } }
      L.push(fb(STÅL, 3.0, 1.9, 0, .5, .06, 2.6), syl(BLÅ, -3.8, 2.4, 0, .29, .88, 10), syl(RØD, -3.1, 2.5, 0, .29, .88, 10)); }
    else if (n === 10) { // KRAFT: to transformatorer med kjøleribber og isolatorer på en grusplate, bak nettinggjerde (stolper)
      L.push(fb([.5, .5, .49], 0, 0, 0, 9.4, 6.4, .1));
      for (const x of [-2.3, 2.3]) { L.push(fb([.4, .44, .42], x, 0, .3, 2.6, 1.8, 2.2), fb(BET, x, 0, .1, 3.0, 2.2, .2), syl([.4, .44, .42], x + .9, .5, 2.5, .3, .9, 10));
        for (let q = -3; q <= 3; q++) for (const s of [-1, 1]) L.push(fb([.34, .37, .36], x + q * .33, s * 1.15, .5, .06, .5, 1.7));
        for (const q of [-.7, 0, .7]) L.push(syl([.5, .32, .22], x + q, -.3, 2.5, .09, .8, 8), syl(STÅL, x + q, -.3, 3.3, .03, .25, 6)); }
      for (let q = 0; q < 8; q++) { const a = q * .785; L.push(fb(STÅL, Math.sign(Math.cos(a)) * (Math.abs(Math.cos(a)) > .5 ? 4.7 : 0), Math.sign(Math.sin(a)) * (Math.abs(Math.sin(a)) > .5 ? 3.2 : 0), 0, .08, .08, 2.2)); }
      L.push(fb(GUL, -4.7, 0, 1.2, .04, .6, .5)); }
    else if (n === 11) { // LAGER: to containere (en oppå en annen på skrå er for mye – to ved siden av hverandre) og pallestabler med plast
      container(RØD, -1.6, -2.2); container(BLÅ, -1.2, .5, .06);
      for (const [x, y, h] of [[3.4, -2.2, 3], [3.4, -.9, 2], [3.4, .4, 4], [-3.4, 2.9, 2], [-2.1, 2.9, 3]]) { for (let i = 0; i < h; i++) L.push(fb(TRE2, x, y, i * .16, 1.2, 1.0, .14)); }
      L.push(fb(HVIT, 1.2, 2.9, .14, 1.1, .9, 1.3), fb(TRE2, 1.2, 2.9, 0, 1.2, 1.0, .14), fb([.72, .6, .4], 2.6, 2.9, .14, 1.1, .9, .9), fb(TRE2, 2.6, 2.9, 0, 1.2, 1.0, .14)); }
    else if (n === 12) { // GJENVINNING: to åpne containere med avfall, pressede baller og en dekkhaug
      for (const [x, y, c] of [[-2.4, -1.8, GRØNN], [-2.4, 1.0, [.3, .32, .36]]]) { L.push(fb(c, x, y, 0, 5.2, 2.2, 1.5), fb([.1, .1, .1], x, y, 1.5, 5.0, 2.0, .02));
        for (let q = 0; q < 5; q++) L.push(fb([[.5, .3, .2], [.3, .4, .5], [.6, .6, .55], [.25, .25, .25], [.45, .42, .3]][q], x - 1.8 + q * .9, y + ((q * 7) % 3 - 1) * .4, 1.3, .8, .7, .35 + (q % 2) * .2, q * .5)); }
      for (const [x, y, h] of [[2.6, -2.2, 2], [3.8, -2.2, 3], [2.6, -1.0, 3]]) for (let i = 0; i < h; i++) L.push(fb([[.56, .5, .4], [.4, .45, .5], [.62, .62, .6]][(i + Math.round(x)) % 3], x, y, i * .82, 1.1, 1.1, .8));
      for (let i = 0; i < 5; i++) L.push(syl([.07, .07, .075], 3.0 + ((i * 3) % 4) * .3, 1.6 + ((i * 5) % 3) * .35, i * .2, .34, .2, 10)); }
    else if (n === 'pipe') { // HØY PIPE: avsmalnende betongpipe med røde og hvite bånd øverst, sokkel og stige
      L.push(syl(BET, 0, 0, 0, 1.5, 1.2, 12), syl([.66, .65, .62], 0, 0, 1.2, 1.15, 24, 12, .82), syl(RØD, 0, 0, 25.2, .82, 2.2, 12, .78), syl(HVIT, 0, 0, 27.4, .78, 2.2, 12, .74), syl(RØD, 0, 0, 29.6, .74, 2.2, 12, .7), syl([.1, .1, .1], 0, 0, 31.8, .6, .05, 12),
        fb(STÅL, 1.12, 0, 1.2, .04, .4, 30)); }
    return (GEO[n] = MODELLER.samle(L));
  }

  KROKER.sett3d.push((u, R) => vis(R, u.industri3d));
  // setter gårdsplassene A = { plasser, piper, bygg } i scenen (og tar bort dem som sto der); A = null tar bare bort
  function vis(R, A) {
    for (const m of mesh) { R.scene.remove(m); if (m.material.dispose) m.material.dispose(); } mesh = []; tall = { bygg: 0, plasser: 0, piper: 0 };
    if (!A || !A.plasser.length || !rot.MODELLER || !MODELLER.samle) return;
    const d = new THREE.Object3D(), c = new THREE.Color(), grupper = {}; for (const p of A.plasser) (grupper[p.ind] || (grupper[p.ind] = [])).push(p);
    const nett = (navn, I, sett) => { const m = new THREE.InstancedMesh(lag(navn), new THREE.MeshLambertMaterial({ vertexColors: true }), I.length); I.forEach((p, k) => { sett(p); d.updateMatrix(); m.setMatrixAt(k, d.matrix); const s = .86 + (p.f || 0) * .14; m.setColorAt(k, c.setRGB(s, s, s)); });
      m.frustumCulled = false; m.userData.kilde = 'industri3d.js'; m.userData.industri = navn; R.scene.add(m); mesh.push(m); };
    for (const ind of Object.keys(grupper)) nett(+ind, grupper[ind], p => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, p.a); d.scale.set(1, 1, 1); });
    if (A.piper.length) nett('pipe', A.piper, p => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, p.h); });
    tall = { bygg: A.bygg || 0, plasser: A.plasser.length, piper: A.piper.length };
  }
  Industri3d.vis = vis;
})(typeof window !== 'undefined' ? window : globalThis);
