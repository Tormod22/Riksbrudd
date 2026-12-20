/* Riksbrudd – kirkegårder ved kirkene i 3D (20. des 2026, brukeren: «lag enda flere 3D-modeller»; utenom lista i
 * docs/modeller-liste.md).
 *
 * Kirkene sto alene på en plen. Kirker og kapell (Matrikkel-koden 671 og gravkapell 673 – ikke bedehus, moskeer eller klostre;
 * uten kode: kartets kirketype) på minst 120 m² får en kirkegård inntil den lengste veggen der det er ledig, aldri foran døra: rader av gravsteiner (tre fasonger og enkle kors, noen skjeve, her og der en tom plass), en lav steinmur rundt de tre
 * sidene som ikke vender mot kirka, og en port med to stolper midt på langsiden. Plassen prøves i tre størrelser (18 × 11, 13 × 9
 * og 9 × 7 m) – aldri i hus, på veg, på spor, i vann eller på en idrettsbane, og ikke der bakken faller mer enn 3,5 m over plassen.
 * Hver stein og hver murbit står på bakken der den er. Samme kirke gir samme kirkegård (hash av byggets nummer). Trær, busker og
 * steiner ryddes inne på kirkegården. Reglene øverst er uten DOM (pipeline/fliser/test_kirkegard3d.js); visningen har ett
 * instansnett per slag (KROKER.bygg3d og sett3d, bare når S ≤ 2200). Ingen kollisjon. Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { minAreal: 120, koder: [671, 673], mål: [[18, 11], [13, 9], [9, 7]], luft: 2.6, rad: 2.3, mellom: 1.45, kant: 1.3, tom: .2, kors: .14, murbit: 2, port: 2.2, fall: 3.5, maks: 14, maksSteiner: 520 };
  const SLAG = ['bue', 'lav', 'høy', 'kors'];
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function areal(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  // Får bygget kirkegård? b: { kl, t, mt }, A: grunnflaten. Bedehus (672), moskeer, klostre og andre religiøse bygg får ingen.
  function velg(b, A) { if (!b || b.kl !== 'kirke' || !(A >= REGLER.minAreal)) return false; return b.mt ? REGLER.koder.includes(b.mt) : b.t === 8; }
  // Plassen: et rektangel b × d inntil en vegg (b langs veggen, d ut fra den, luft til veggen), de lengste veggene først og de
  // største målene først. fri(x, y) prøves i et rutenett på ca. 3 m over hele rektangelet; start() kalles før hvert forsøk.
  // dør: { x, y } – plassen legges ikke foran døra (døra skal ha fri vei rett ut).
  // Gir { x, y (midten), a (veggens retning: plassens x-akse), nx, ny (ut fra veggen), b, d } | null.
  function plass(P, fri, start, dør) {
    const n = P.length, sg = areal(P) >= 0 ? 1 : -1, V = [];
    for (let i = 0; i < n; i++) { const a = P[i], q = P[(i + 1) % n], dx = q[0] - a[0], dy = q[1] - a[1], l = Math.hypot(dx, dy); if (l >= 7) V.push({ a, dx: dx / l, dy: dy / l, l }); }
    V.sort((p, q) => q.l - p.l);
    for (const [b, d] of REGLER.mål) for (const v of V) { const nx = sg * v.dy, ny = -sg * v.dx;
      for (const t of [.5, .3, .7]) { const mx = v.a[0] + v.dx * v.l * t + nx * (REGLER.luft + d / 2), my = v.a[1] + v.dy * v.l * t + ny * (REGLER.luft + d / 2); let ok = true; if (start) start();
        if (dør) { const p = (dør.x - mx) * v.dx + (dør.y - my) * v.dy, q = (dør.x - mx) * nx + (dør.y - my) * ny; if (Math.abs(p) < b / 2 + 1.5 && q > -d / 2 - REGLER.luft - 2 && q < d / 2) continue; }
        const ni = Math.max(2, Math.round(b / 3)), nj = Math.max(2, Math.round(d / 3));
        for (let i = 0; ok && i <= ni; i++) for (let j = 0; ok && j <= nj; j++) { const p = (i / ni - .5) * b, q = (j / nj - .5) * d; ok = fri(mx + v.dx * p + nx * q, my + v.dy * p + ny * q); }
        // plassens x-akse går langs veggen slik at y-aksen (modellenes forside) peker ut fra veggen
        if (ok) { const a = Math.atan2(ny, nx) - Math.PI / 2; return { x: mx, y: my, a, tx: Math.cos(a), ty: Math.sin(a), nx, ny, b, d }; } } }
    return null;
  }
  // Gravene og muren på plassen k (fra plass), i: byggets nummer. Gir { steiner: [{ slag, x, y, a, s (størrelse), h (helling) }],
  // mur: [{ x, y, a }], port: { x, y, a } }. Steinene står i rader langs veggen og vender bort fra kirka; en gang midt på fører
  // fra porten inn mot kirka.
  function gravene(k, i) {
    const R = REGLER, steiner = [], mur = [], pk = (p, q) => [k.x + k.tx * p + k.nx * q, k.y + k.ty * p + k.ny * q];
    const rader = Math.max(1, Math.floor((k.d - 2 * R.kant) / R.rad) + 1), per = Math.max(1, Math.floor((k.b - 2 * R.kant) / R.mellom) + 1);
    for (let r = 0; r < rader; r++) for (let c = 0; c < per; c++) {
      const p = -((per - 1) * R.mellom) / 2 + c * R.mellom, q = -((rader - 1) * R.rad) / 2 + r * R.rad; if (Math.abs(p) < .95) continue;
      const f = hash(i * 31 + r, c, 3); if (f < R.tom) continue;
      const g = hash(i * 31 + r, c, 5), slag = g < R.kors ? 'kors' : g < .5 ? 'bue' : g < .78 ? 'lav' : 'høy', [x, y] = pk(p + (hash(i, r * 40 + c, 7) - .5) * .25, q);
      steiner.push({ slag, x, y, a: k.a + (hash(i, r * 40 + c, 9) - .5) * .22, s: .82 + hash(i, r * 40 + c, 11) * .36, h: (hash(i, r * 40 + c, 13) - .5) * .16 }); }
    // muren: de to kortsidene og langsiden ytterst, i biter på murbit meter, med åpning til porten midt på langsiden
    const bit = (p0, q0, p1, q1) => { const l = Math.hypot(p1 - p0, q1 - q0), n = Math.max(1, Math.round(l / R.murbit));
      for (let j = 0; j < n; j++) { const t = (j + .5) / n, [x, y] = pk(p0 + (p1 - p0) * t, q0 + (q1 - q0) * t), [ax, ay] = pk(p0, q0), [bx, by] = pk(p1, q1); mur.push({ x, y, a: Math.atan2(by - ay, bx - ax), s: l / n / R.murbit }); } };
    const hb = k.b / 2, hd = k.d / 2; bit(-hb, -hd, -hb, hd); bit(hb, -hd, hb, hd); bit(-hb, hd, -R.port / 2, hd); bit(R.port / 2, hd, hb, hd);
    const [px, py] = pk(0, hd);
    return { steiner, mur, port: { x: px, y: py, a: k.a } };
  }
  const Kirkegard3d = { REGLER, SLAG, hash, areal, velg, plass, gravene, antall: () => tall, nett: () => mesh, modell: n => (typeof THREE !== 'undefined' ? lag(n) : null) };
  rot.Kirkegard3d = Kirkegard3d; if (typeof module !== 'undefined') module.exports = Kirkegard3d;
  let mesh = [], tall = { kirkegårder: 0, steiner: 0, mur: 0 };
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  // ---------- hvor kirkegårdene ligger (husomrissene fra hus3d: u.hus.omriss med P.bygg.kl) ----------
  KROKER.bygg3d.push(async u => {
    u.kirkegard3d = null; if (u.S > 2200 || !u.hus || !u.hus.omriss) return;
    const z = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R3.EX, tatt = [];
    // parkeringsplassene (spill/parkering3d.js) er opptatt
    const park = (x, y) => { const L = rot.Parkering3d && Parkering3d.planer; if (!L) return false; for (const { P } of L) { let inne = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inne = !inne; } if (inne) return true; } return false; };
    const fri0 = (x, y) => Math.abs(x) < u.S - 12 && Math.abs(y) < u.S - 12 && !((typeof nærHus === 'function' && nærHus(u, x, y)) || (u.påVeg && u.påVeg(x, y)) || (u.vegNær && u.vegNær(x, y)) || (u.påBane && u.påBane(x, y))
      || (typeof iVann3d === 'function' && iVann3d(u, x, y)) || (u.påAnlegg && u.påAnlegg(x, y)) || park(x, y) || tatt.some(t => Math.hypot(t.x - x, t.y - y) < t.r + 2));
    const K = []; for (const P of u.hus.omriss) { if (velg(P.bygg, Math.abs(areal(P)))) K.push(P); }
    K.sort((p, q) => Math.abs(areal(q)) - Math.abs(areal(p)));
    const steiner = [], mur = [], porter = [], soner = []; let n = 0;
    for (const P of K) { if (n >= REGLER.maks || steiner.length >= REGLER.maksSteiner) break;
      // bakken må ikke falle for mye over plassen
      let z0 = Infinity, z1 = -Infinity; const fri = (x, y) => { if (!fri0(x, y)) return false; const h = z(x, y); if (h < z0) z0 = h; if (h > z1) z1 = h; return z1 - z0 <= REGLER.fall; };
      const k = plass(P, fri, () => { z0 = Infinity; z1 = -Infinity; }, P.dør || null); if (!k) continue; const G = gravene(k, P.bygg.i); n++; tatt.push({ x: k.x, y: k.y, r: Math.hypot(k.b, k.d) / 2 });
      for (const s of G.steiner) { s.z = z(s.x, s.y); steiner.push(s); } for (const m of G.mur) { m.z = z(m.x, m.y); mur.push(m); } G.port.z = z(G.port.x, G.port.y); porter.push(G.port);
      const hb = k.b / 2 - k.d / 2; soner.push([k.x - k.tx * Math.max(0, hb), k.y - k.ty * Math.max(0, hb), k.x + k.tx * Math.max(0, hb), k.y + k.ty * Math.max(0, hb), k.d / 2 + 1]);
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    if (!n) return;
    u.kirkegard3d = { steiner, mur, porter, antall: n };
    if (rot.Punkter3d && Punkter3d.rydd) Punkter3d.rydd(u, soner);
  });

  // ---------- modellene (x langs raden, forsiden mot +y, z = 0 er bakken; litt av steinen står nede i jorda) ----------
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz, vri = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (vri) g.rotateZ(vri); g.translate(x, y, z + sz / 2); return farg(g, c); };
  const GRÅ = [.56, .56, .55], MØRKGRÅ = [.36, .37, .38], LYS = [.72, .71, .68], SVART = [.12, .12, .13], MOSE = [.36, .42, .3], JERN = [.16, .16, .17];
  const GEO = {};
  function lag(n) {
    if (GEO[n]) return GEO[n]; const L = [];
    if (n === 'bue') { // stående stein med buet topp, på en lav sokkel
      L.push(fb(MØRKGRÅ, 0, 0, -.15, .7, .3, .27), fb(GRÅ, 0, 0, .1, .56, .14, .62)); const t = new THREE.CylinderGeometry(.28, .28, .14, 12, 1, false, 0, Math.PI); t.rotateY(-Math.PI / 2); t.translate(0, 0, .72); L.push(farg(t, GRÅ));
      L.push(fb(LYS, 0, .072, .36, .36, .01, .2)); }
    else if (n === 'lav') { // lav, bred stein i mørk granitt med lys plate
      L.push(fb(GRÅ, 0, 0, -.15, .95, .34, .25), fb(SVART, 0, 0, .1, .82, .2, .5), fb(LYS, 0, .102, .26, .5, .01, .22)); }
    else if (n === 'høy') { // høy, smal støtte som smalner oppover, med liten spiss
      L.push(fb(MØRKGRÅ, 0, 0, -.15, .6, .5, .3)); const s = new THREE.CylinderGeometry(.13, .2, 1.15, 4); s.rotateX(Math.PI / 2); s.rotateZ(Math.PI / 4); s.translate(0, 0, .15 + .575); L.push(farg(s, LYS));
      const sp = new THREE.CylinderGeometry(0, .13, .18, 4); sp.rotateX(Math.PI / 2); sp.rotateZ(Math.PI / 4); sp.translate(0, 0, 1.39); L.push(farg(sp, LYS)); }
    else if (n === 'kors') { // enkelt kors i smijern eller tre på liten sokkel
      L.push(fb(MØRKGRÅ, 0, 0, -.12, .4, .3, .2), fb(JERN, 0, 0, .08, .08, .06, 1.0), fb(JERN, 0, 0, .72, .5, .06, .08)); }
    else if (n === 'mur') { // en bit lav steinmur (2 m): to skift stein med mosegrodd topp, står godt ned i bakken
      L.push(fb([.5, .5, .48], 0, 0, -.5, 2.04, .5, .95), fb([.58, .57, .54], 0, 0, .45, 2.04, .56, .2), fb(MOSE, 0, 0, .65, 2.04, .5, .04));
      for (const x of [-.66, 0, .66]) L.push(fb([.44, .44, .43], x, .255, .0, .03, .01, .45), fb([.44, .44, .43], x, -.255, .0, .03, .01, .45)); }
    else if (n === 'port') { // to murte stolper med hette, og en lav smijernsport som står halvåpen
      for (const x of [-1.25, 1.25]) L.push(fb([.56, .55, .52], x, 0, -.5, .5, .56, 1.75), fb(MØRKGRÅ, x, 0, 1.25, .62, .68, .1));
      const blad = (x0, vri) => { const B = []; B.push(fb(JERN, .5, 0, .12, 1.0, .04, .05), fb(JERN, .5, 0, .9, 1.0, .04, .05)); for (let q = 0; q <= 5; q++) B.push(fb(JERN, q * .2, 0, .12, .03, .03, .9 + (q % 2) * .08));
        for (const g of B) { g.rotateZ(vri); g.translate(x0, 0, 0); L.push(g); } };
      blad(-1.0, .9); blad(1.0, Math.PI - .25); }
    return (GEO[n] = MODELLER.samle(L));
  }
  // steinfarger (instansfargen ganges med modellens): grå, lysgrå, mørk og mosegrønn patina
  const TONER = [[1, 1, 1], [.86, .86, .84], [.74, .76, .74], [.9, .94, .86], [.8, .78, .74]];

  KROKER.sett3d.push((u, R) => vis(R, u.kirkegard3d));
  // setter kirkegårdene A = { steiner, mur, porter, antall } i scenen (og tar bort dem som sto der); A = null tar bare bort
  function vis(R, A) {
    for (const m of mesh) { R.scene.remove(m); if (m.material.dispose) m.material.dispose(); } mesh = []; tall = { kirkegårder: 0, steiner: 0, mur: 0 };
    if (!A || !A.steiner.length || !rot.MODELLER || !MODELLER.samle) return;
    const d = new THREE.Object3D(), c = new THREE.Color(), grupper = {}; d.rotation.order = 'ZYX';
    for (const s of A.steiner) (grupper[s.slag] || (grupper[s.slag] = [])).push(s); grupper.mur = A.mur; grupper.port = A.porter;
    for (const slag of Object.keys(grupper)) { const I = grupper[slag]; if (!I || !I.length) continue;
      const m = new THREE.InstancedMesh(lag(slag), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), I.length);
      I.forEach((t, k) => { d.position.set(t.x, t.y, t.z || 0); d.rotation.set(t.h || 0, 0, t.a || 0); const s = t.s || 1; d.scale.set(s, slag === 'mur' ? 1 : s, slag === 'mur' ? 1 : s); d.updateMatrix(); m.setMatrixAt(k, d.matrix);
        const f = TONER[Math.floor(hash(Math.round(t.x * 10), Math.round(t.y * 10), 3) * TONER.length)]; m.setColorAt(k, c.setRGB(f[0], f[1], f[2])); });
      m.frustumCulled = false; m.userData.kilde = 'kirkegard3d.js'; m.userData.kirkegård = slag; R.scene.add(m); mesh.push(m); }
    tall = { kirkegårder: A.antall || 0, steiner: A.steiner.length, mur: A.mur.length };
  }
  Kirkegard3d.vis = vis;
})(typeof window !== 'undefined' ? window : globalThis);
