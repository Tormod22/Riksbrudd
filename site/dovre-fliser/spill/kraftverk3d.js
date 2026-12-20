/* Vannkraftverk i 3D (spill/kraftverk3d.js). Kraftverkene i INFRA.kraft (NVE: punkt, navn og ytelse i MW) var bare et merke i kartet.
 * Nå: en RØRGATE fra kraftverket og opp lia (trykkrøret ned fra inntaket) der terrenget stiger nok – røret følger den bratteste vegen
 * oppover i steg, ligger på betongfundamenter og har ankerblokker – og en STASJONSHALL i betong med porter, vinduer og koblingsanlegg
 * når kartet ikke har et bygg der fra før. Dataene sier ikke hvor røret går eller om stasjonen ligger i fjell: dette er Claudes
 * anslag etter terrenget (alle tallene i REGLER er Claudes forslag). Reglene øverst uten DOM (test_kraftverk3d.js); 3D nederst
 * (KROKER.bygg3d og sett3d, når S ≤ 4200). Hallen stopper deg når du går (R3.hindre), røret gjør det ikke. */
(function (rot) {
  'use strict';
  const REGLER = { maks: 12, ring: 60, retninger: 16, minStigRing: 7, steg: 12, sving: .35, maksLengde: 420, minLengde: 60, minFall: 25, minStig: .7, start: 9,
    over: .45, blokk: 3, husNær: 40, rydd: 4,
    // de største kraftverkene ligger nesten alltid i fjell med tunnel i stedet for rør i dagen: ingen rørgate fra denne ytelsen (MW)
    rørMaksMW: 100,
    // NVE-punktet for et kraftverk i fjell ligger oppe i lia over fjellhallen. En stasjon i dagen ligger nede ved elva, vannet eller
    // sjøen: faller terrenget mer enn «ned» meter innen «nedRing» meter fra punktet, regnes stasjonen som et fjellanlegg – da tegnes
    // verken rør eller hall
    nedRing: 100, ned: 14 };
  const klem = (v, a, b) => Math.max(a, Math.min(b, v));
  // rørets diameter etter ytelsen (MW)
  const diameter = mw => klem(.7 + (mw || 0) / 40, .7, 2.4);
  // stasjonshallen [lengde, bredde, høyde] etter ytelsen
  const hall = mw => !(mw >= 1) ? [7, 5, 4] : mw < 10 ? [12, 8, 6] : mw < 50 ? [18, 11, 8] : [26, 14, 10];
  // Retningen der terrenget stiger mest fra (x, y), prøvd i en ring REGLER.ring meter ut. høyde(x, y) i meter (NaN/null = ukjent).
  // Gir { a (vinkel, 0 = +x), stig (meter over ringen) } eller null når det stiger for lite.
  function oppover(x, y, høyde) {
    const h0 = høyde(x, y); if (!Number.isFinite(h0)) return null; let best = null;
    for (let k = 0; k < REGLER.retninger; k++) { const a = k * 2 * Math.PI / REGLER.retninger, h = høyde(x + Math.cos(a) * REGLER.ring, y + Math.sin(a) * REGLER.ring);
      if (Number.isFinite(h) && (!best || h - h0 > best.stig)) best = { a, stig: h - h0 }; }
    return best && best.stig >= REGLER.minStigRing ? best : null;
  }
  // Ligger punktet nede i dalbunnen (ved elva, vannet eller sjøen)? Terrenget rundt faller høyst REGLER.ned meter innen REGLER.nedRing.
  function iDalbunn(x, y, høyde) {
    const h0 = høyde(x, y); if (!Number.isFinite(h0)) return false; let lavest = h0;
    for (let k = 0; k < REGLER.retninger; k++) { const a = k * 2 * Math.PI / REGLER.retninger, h = høyde(x + Math.cos(a) * REGLER.nedRing, y + Math.sin(a) * REGLER.nedRing); if (Number.isFinite(h) && h < lavest) lavest = h; }
    return h0 - lavest <= REGLER.ned;
  }
  // Rørgata fra kraftverket i (x, y): starter REGLER.start meter fra stasjonen og går oppover i steg på REGLER.steg meter, hver gang
  // den av tre retninger (rett fram og ± REGLER.sving) som stiger mest. Stopper der det ikke stiger lenger, der fri(x, y) sier nei
  // (vann, hus, kanten av utsnittet) eller etter REGLER.maksLengde. Gir [{ x, y, z }] (z = bakken) eller null når røret blir for kort
  // eller fallet for lite (da ligger stasjonen trolig i fjell eller ved elva – ingen rørgate).
  function rørgate(x, y, høyde, fri = () => true) {
    const o = oppover(x, y, høyde); if (!o) return null; let a = o.a, px, py, pz, funnet = false;
    // røret begynner like ved stasjonen – står stasjonsbygget fra kartet i vegen, begynner det på den andre siden av bygget
    for (const d of [REGLER.start, 20, 32, 45]) { px = x + Math.cos(a) * d; py = y + Math.sin(a) * d; pz = høyde(px, py); if (Number.isFinite(pz) && fri(px, py)) { funnet = true; break; } }
    if (!funnet) return null; const P = [{ x: px, y: py, z: pz }]; let L = 0;
    while (L < REGLER.maksLengde) { let best = null;
      for (const d of [0, -REGLER.sving, REGLER.sving]) { const b = a + d, nx = px + Math.cos(b) * REGLER.steg, ny = py + Math.sin(b) * REGLER.steg, nz = høyde(nx, ny);
        if (Number.isFinite(nz) && fri(nx, ny) && (!best || nz > best.z)) best = { x: nx, y: ny, z: nz, a: b }; }
      if (!best || best.z - pz < REGLER.minStig) break;
      a = best.a; px = best.x; py = best.y; pz = best.z; P.push({ x: px, y: py, z: pz }); L += REGLER.steg; }
    if (L < REGLER.minLengde || P[P.length - 1].z - P[0].z < REGLER.minFall) return null;
    return P;
  }
  // punktene i rørgata som får ankerblokk: det første, det siste og hvert REGLER.blokk-te imellom
  const blokker = P => P.map((p, i) => i).filter(i => i === 0 || i === P.length - 1 || i % REGLER.blokk === 0);
  // er det et bygg fra kartet innen REGLER.husNær meter? omriss: liste av polygoner (meter fra utsnittets midte), (x, y) likeså
  function harBygg(omriss, x, y) { for (const P of omriss || []) for (const p of P) if (Math.hypot(p[0] - x, p[1] - y) < REGLER.husNær) return true; return false; }
  // hallens omriss (rektangel l × b dreid a rundt (x, y))
  function hallOmriss(x, y, a, l, b) { const c = Math.cos(a), s = Math.sin(a); return [[-l / 2, -b / 2], [l / 2, -b / 2], [l / 2, b / 2], [-l / 2, b / 2]].map(([p, q]) => [x + c * p - s * q, y + s * p + c * q]); }

  let mesh = [], tall = { kraftverk: 0, rør: 0, haller: 0, meter: 0, trekanter: 0 };
  const Kraftverk3d = { REGLER, diameter, hall, oppover, iDalbunn, rørgate, blokker, harBygg, hallOmriss, antall: () => tall, nett: () => mesh };
  rot.Kraftverk3d = Kraftverk3d; if (typeof module !== 'undefined') module.exports = Kraftverk3d;
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  // ---------- kraftverkene i utsnittet ----------
  KROKER.bygg3d.push(async u => {
    u.kraftverk3d = null; if (typeof INFRA === 'undefined' || !INFRA || !INFRA.kraft || u.S > 4200) return;
    const høyde = (x, y) => hoyde3d(x, y, u), ut = [], soner = [];
    const fri = (x, y) => { const rx = x - u.cx, ry = y - u.cy; return Math.abs(rx) < u.S - 8 && Math.abs(ry) < u.S - 8 && !((typeof iVann3d === 'function' && iVann3d(u, rx, ry)) || (typeof nærHus === 'function' && nærHus(u, rx, ry))); };
    for (const o of INFRA.kraft) { if (ut.length >= REGLER.maks) break; const a = o.deler && o.deler[0]; if (!a) continue; const x = a[0], y = a[1];
      if (!(Math.abs(x - u.cx) < u.S - 30 && Math.abs(y - u.cy) < u.S - 30)) continue; const z = høyde(x, y); if (!Number.isFinite(z)) continue;
      // fjellanlegg (punktet ligger oppe i lia) får ingenting; pumpestasjoner (negativ ytelse) og de største får ikke rør
      if (!iDalbunn(x, y, høyde)) continue;
      const mw = (o.e && o.e.mw) || 0, rør = mw > 0 && mw < REGLER.rørMaksMW ? rørgate(x, y, høyde, fri) : null, rx = x - u.cx, ry = y - u.cy;
      const iVann = typeof iVann3d === 'function' && iVann3d(u, rx, ry), bygg = harBygg(u.hus && u.hus.omriss, rx, ry);
      // hallen står med langsiden på tvers av røret (eller øst–vest uten rør); ikke i vann, og ikke der kartet alt har et bygg
      const ret = rør ? Math.atan2(rør[1].y - rør[0].y, rør[1].x - rør[0].x) + Math.PI / 2 : 0, H = hall(mw);
      const k = { id: o.e && o.e.id, navn: o.e && o.e.navn, mw, x, y, z, rør, d: diameter(mw), hall: !iVann && !bygg ? { a: ret, l: H[0], b: H[1], h: H[2] } : null };
      if (!k.rør && !k.hall) continue; ut.push(k);
      // der røret krysser en veg eller et spor, går det under (stykket tegnes ikke): p.under på punktet stykket ender i
      if (rør) { const påVeg = (px, py) => !!((u.vegNær && u.vegNær(px - u.cx, py - u.cy, 1.5)) || (u.påVeg && u.påVeg(px - u.cx, py - u.cy)) || (u.påBane && u.påBane(px - u.cx, py - u.cy)));
        for (let i = 1; i < rør.length; i++) { const p = rør[i - 1], q = rør[i]; for (let t = 0; t <= 4 && !q.under; t++) if (påVeg(p.x + (q.x - p.x) * t / 4, p.y + (q.y - p.y) * t / 4)) q.under = true; } }
      if (rør) for (let i = 1; i < rør.length; i++) soner.push([rør[i - 1].x - u.cx, rør[i - 1].y - u.cy, rør[i].x - u.cx, rør[i].y - u.cy, REGLER.rydd + k.d / 2]);
      if (k.hall) soner.push([rx, ry, rx, ry, Math.hypot(H[0], H[1]) / 2 + 2]);
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    if (!ut.length) return; u.kraftverk3d = ut;
    // trær, busker og steiner ryddes langs røret og der hallen står
    if (u.S <= 2200 && rot.Punkter3d && Punkter3d.rydd) Punkter3d.rydd(u, soner);
  });

  KROKER.sett3d.push((u, R) => vis(R, u, u.kraftverk3d));
  // setter kraftverkene A i scenen (og tar bort dem som sto der); A = null tar bare bort
  function vis(R, u, A) {
    for (const m of mesh) { R.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } mesh = []; tall = { kraftverk: 0, rør: 0, haller: 0, meter: 0, trekanter: 0 };
    if (R.hindre) for (const [k, l] of R.hindre) { const f = l.filter(q => !q.kraftverk); if (f.length !== l.length) { if (f.length) R.hindre.set(k, f); else R.hindre.delete(k); } }
    if (!A || !A.length || !u) return;
    const pos = [], kol = [], Z = z => (z - u.h0) * R3.EX;
    const tre = (a, b, c, f) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let k = 0; k < 3; k++) kol.push(f[0], f[1], f[2]); };
    const fire = (a, b, c, d, f) => { tre(a, b, c, f); tre(a, c, d, f); };
    // kasse med midten (x, y), bunnen z0 og toppen z1, dreid a
    const kasse = (x, y, z0, z1, l, b, a, f, tak) => { const c = Math.cos(a), s = Math.sin(a), H = [[-l / 2, -b / 2], [l / 2, -b / 2], [l / 2, b / 2], [-l / 2, b / 2]].map(([p, q]) => [x + c * p - s * q, y + s * p + c * q]);
      for (let i = 0; i < 4; i++) { const p = H[i], q = H[(i + 1) % 4], k = i % 2 ? .9 : 1; fire([p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], [f[0] * k, f[1] * k, f[2] * k]); }
      const t = tak || f; fire([H[0][0], H[0][1], z1], [H[1][0], H[1][1], z1], [H[2][0], H[2][1], z1], [H[3][0], H[3][1], z1], t); return H; };
    let rør = 0, haller = 0, meter = 0; const N = 10;
    for (const k of A) { const cx = k.x - u.cx, cy = k.y - u.cy, r = k.d / 2;
      if (k.rør) { rør++; const P = k.rør.map(p => [p.x - u.cx, p.y - u.cy, Z(p.z) + REGLER.over + r]);
        // røret: ringer med N kanter rundt hvert punkt, vinkelrett på rørets retning der
        const ring = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
          const s = new THREE.Vector3(-d.y, d.x, 0).normalize(), o = new THREE.Vector3().crossVectors(d, s).normalize(), ut = [];
          for (let q = 0; q < N; q++) { const v = q * 2 * Math.PI / N, cs = Math.cos(v) * r, sn = Math.sin(v) * r; ut.push([p[0] + s.x * cs + o.x * sn, p[1] + s.y * cs + o.y * sn, p[2] + s.z * cs + o.z * sn, .72 + .28 * Math.max(0, Math.sin(v) * (o.z > 0 ? 1 : -1))]); } return ut; });
        const lokk = e => { const m = P[e]; for (let q = 0; q < N; q++) tre(m, ring[e][q], ring[e][(q + 1) % N], [.2, .22, .21]); };
        for (let i = 1; i < ring.length; i++) { if (k.rør[i].under) { lokk(i - 1); lokk(i); continue; } meter += REGLER.steg; for (let q = 0; q < N; q++) { const a = ring[i - 1][q], b = ring[i - 1][(q + 1) % N], c = ring[i][(q + 1) % N], d = ring[i][q], l = (a[3] + b[3]) / 2; fire(a, b, c, d, [.3 * l, .36 * l, .33 * l]); } }
        // endene lukkes, og en flens (lys ring) ved hver skjøt
        lokk(0); lokk(ring.length - 1);
        // fundamenter under hvert punkt og større ankerblokker
        const B = new Set(blokker(k.rør)); for (let i = 0; i < P.length; i++) { const p = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], ret = Math.atan2(b[1] - a[1], b[0] - a[0]), stor = B.has(i);
          if (k.rør[i].under && (i === P.length - 1 || k.rør[i + 1].under)) continue;
          kasse(p[0], p[1], p[2] - r - REGLER.over - 1.2, p[2] - r * (stor ? -.25 : .55), stor ? 2.2 : .9, k.d + (stor ? 1.4 : .7), ret, stor ? [.62, .62, .6] : [.56, .56, .54]); }
        // inntakshuset øverst
        const t = P[P.length - 1], t0 = P[P.length - 2], ra = Math.atan2(t[1] - t0[1], t[0] - t0[0]); kasse(t[0] + Math.cos(ra) * 2.2, t[1] + Math.sin(ra) * 2.2, t[2] - r - 2, t[2] + r + 1.6, 4, k.d + 2.4, ra, [.6, .6, .58], [.3, .31, .32]); }
      if (k.hall) { haller++; const h = k.hall, z0 = Z(k.z), a = h.a, c = Math.cos(a), s = Math.sin(a), pk = (p, q) => [cx + c * p - s * q, cy + s * p + c * q];
        const H = kasse(cx, cy, z0 - 2.5, z0 + h.h, h.l, h.b, a, [.68, .67, .64], [.34, .35, .36]);
        // gesims, sokkel, port i gavlen og høye vinduer langs langsidene
        kasse(cx, cy, z0 + h.h, z0 + h.h + .35, h.l + .5, h.b + .5, a, [.5, .5, .49]); kasse(cx, cy, z0 - 2.5, z0 + .5, h.l + .3, h.b + .3, a, [.5, .5, .48]);
        { const [x, y] = pk(h.l / 2 + .04, 0), pb = Math.min(4.2, h.b * .5), ph = Math.min(4.6, h.h * .62); kasse(x, y, z0 + .1, z0 + ph, .12, pb, a, [.22, .3, .36]); }
        const nv = Math.max(2, Math.floor(h.l / 3.4)); for (const sd of [-1, 1]) for (let q = 0; q < nv; q++) { const [x, y] = pk(-h.l / 2 + (q + .5) * h.l / nv, sd * (h.b / 2 + .04)); kasse(x, y, z0 + h.h * .34, z0 + h.h * .86, 1.3, .1, a, [.2, .27, .33]); }
        // koblingsanlegg ved siden av hallen: transformator og to portaler med liner
        const bakke = (x, y) => { const hh = hoyde3d(x + u.cx, y + u.cy, u); return Z(Number.isFinite(hh) ? hh : k.z); };
        { const [tx, ty] = pk(-h.l * .2, h.b / 2 + 4.5), zt = bakke(tx, ty); kasse(tx, ty, zt - 1, zt + 2.2, 3, 2.2, a, [.42, .46, .44]); kasse(tx, ty, zt + 2.2, zt + 2.9, 1.2, 1.2, a, [.75, .74, .7]);
          for (const e of [-1, 1]) { const [qx, qy] = pk(-h.l * .2 + e * 4, h.b / 2 + 4.5), zq = bakke(qx, qy); kasse(qx, qy, zq - 1, zq + 6.5, .28, .28, a, [.55, .57, .58]); kasse(qx, qy, zq + 6.2, zq + 6.5, .3, 3.2, a, [.55, .57, .58]); } }
        if (R.hindre) { const n = new Set(H.map(([x, y]) => Math.floor(x / 20) + ',' + Math.floor(y / 20))); n.add(Math.floor(cx / 20) + ',' + Math.floor(cy / 20));
          for (const key of n) { if (!R.hindre.has(key)) R.hindre.set(key, []); R.hindre.get(key).push({ P: H, kraftverk: true }); } } }
    }
    if (!pos.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(kol, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.frustumCulled = false; m.userData.kilde = 'kraftverk3d.js'; R.scene.add(m); mesh.push(m);
    tall = { kraftverk: A.length, rør, haller, meter, trekanter: pos.length / 9 };
  }
  Kraftverk3d.vis = vis;
})(typeof window !== 'undefined' ? window : globalThis);
