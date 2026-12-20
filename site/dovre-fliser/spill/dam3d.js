/* Riksbrudd – demningene i 3D (20. des 2026, brukeren: «lag enda flere 3D-modeller»; utenom lista i docs/modeller-liste.md).
 * Dammene fra NVE (INFRA.dam – ekte damlinjer) var bare en strek malt på bakken i 3D. Nå står det en dam langs linja: kronen ligger
 * vannrett (90-persentilen av terrenghøydene langs linja, høyst en meter over den laveste enden, + 0,8 m – terrengmodellen har selve
 * dammen som en avrundet rygg), med
 * kjørebane og brystning, og sidene skrår ned til terrenget på begge sider. Dammer med krone under 150 m er betongdammer (nesten
 * loddrett mot vannet, 0,75 : 1 på luftsiden), lengre er steinfyllingsdammer (1,6 : 1 på begge sider) – dataene sier ikke damtypen,
 * så dette er Claudes forslag. Luftsiden er siden der terrenget ligger lavest. En sprengt dam (INFRA_TILSTAND 'dam:id') har et gap
 * midt på. Reglene øverst er uten DOM (pipeline/fliser/test_dam3d.js); visningen er ett nett for alle dammene i utsnittet
 * (KROKER.bygg3d og sett3d). Ingen kollisjon – du går over kronen på terrenget som før. */
(function (rot) {
  'use strict';
  const REGLER = { steg: 4, minLengde: 12, maks: 40, maksNed: 80, endeOver: 1, fyllingFra: 150, over: .8, brystning: .9, ned: 1.5, side: 25, gap: [.36, .64],
    betong: { krone: 4, opp: .06, ned: .75 }, fylling: { krone: 7, opp: 1.6, ned: 1.6 } };
  // damlinja fra dataene (flat liste x0, y0, x1, y1 …) -> [[x, y], …]
  function linje(flat) { const P = []; for (let i = 0; flat && i + 1 < flat.length; i += 2) P.push([+flat[i], +flat[i + 1]]); return P; }
  function lengde(P) { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; }
  // punkter hver `steg` meter langs linja (endene er med): [{ x, y, tx, ty (retningen), s (meter fra starten), t (0–1) }]
  function tett(P, steg = REGLER.steg) {
    const L = lengde(P), ut = []; if (!(L > 0)) return ut; const n = Math.max(1, Math.round(L / steg)); let i = 1, s0 = 0, l = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]);
    for (let k = 0; k <= n; k++) { const s = L * k / n; while (i < P.length - 1 && s > s0 + l) { s0 += l; i++; l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); }
      const f = l > 0 ? Math.min(1, (s - s0) / l) : 0, a = P[i - 1], b = P[i]; ut.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, tx: l > 0 ? (b[0] - a[0]) / l : 1, ty: l > 0 ? (b[1] - a[1]) / l : 0, s, t: s / L }); }
    return ut;
  }
  // kronehøyden: 90-persentilen av terrenghøydene langs linja + litt (kronen er vannrett; endene går inn i terrenget)
  // … men aldri mer enn en meter over den laveste enden: en dam som ligger i en skråning (linja går oppover lia), ble ellers en kile
  // som stakk seks meter opp i den lave enden
  function krone(h) { const v = h.filter(Number.isFinite); if (!v.length) return NaN; const ender = Math.min(v[0], v[v.length - 1]) + REGLER.endeOver, s = v.slice().sort((a, b) => a - b);
    return Math.min(s[Math.min(s.length - 1, Math.floor(s.length * .9))], ender) + REGLER.over; }
  const type = L => (L >= REGLER.fyllingFra ? 'fylling' : 'betong');
  // luftsiden: +1 når terrenget er lavest til venstre for linjas retning, −1 til høyre. høyde(x, y) i meter.
  function luftside(T, høyde) { let v = 0, h = 0, n = 0; for (const p of T) { if (p.t < .25 || p.t > .75) continue; const a = høyde(p.x - p.ty * REGLER.side, p.y + p.tx * REGLER.side), b = høyde(p.x + p.ty * REGLER.side, p.y - p.tx * REGLER.side);
      if (Number.isFinite(a) && Number.isFinite(b)) { v += a; h += b; n++; } } return !n || v <= h ? 1 : -1; }
  // Tverrsnittet i ett punkt: kronen z, og foten på vannsiden og luftsiden. høyde(x, y) i meter over havet; side = luftside().
  // Gir { z, vann: [x, y, z], kv: [x, y], kl: [x, y], luft: [x, y, z] } – foten ligger REGLER.ned under terrenget der den treffer.
  function snitt(p, z, R, side, høyde) {
    const nx = -p.ty * side, ny = p.tx * side, b = R.krone / 2;
    const fot = (sx, sy, hell) => { let D = Math.max(0, z - høyde(p.x + sx * (b + 3), p.y + sy * (b + 3)));
      // foten flytter seg utover når terrenget faller – noen runder til den treffer (høyst 80 m ned)
      for (let k = 0; k < 8; k++) { const d = b + hell * D, t = høyde(p.x + sx * d, p.y + sy * d); if (Number.isFinite(t)) D = Math.min(REGLER.maksNed, Math.max(0, z - t)); }
      D += REGLER.ned; const d = b + hell * D; return [p.x + sx * d, p.y + sy * d, z - D]; };
    return { z, kv: [p.x - nx * b, p.y - ny * b], kl: [p.x + nx * b, p.y + ny * b], vann: fot(-nx, -ny, R.opp), luft: fot(nx, ny, R.ned) };
  }
  // er strekket (mellom punktene med t0 og t1) i gapet til en sprengt dam?
  const iGap = (t0, t1) => (t0 + t1) / 2 > REGLER.gap[0] && (t0 + t1) / 2 < REGLER.gap[1];

  const Dam3d = { REGLER, linje, lengde, tett, krone, type, luftside, snitt, iGap, antall: () => tall, nett: () => mesh };
  rot.Dam3d = Dam3d; if (typeof module !== 'undefined') module.exports = Dam3d;
  let mesh = null, tall = { dammer: 0, meter: 0, trekanter: 0 };
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  // ---------- dammene i utsnittet ----------
  KROKER.bygg3d.push(async u => {
    u.dam3d = null; if (typeof INFRA === 'undefined' || !INFRA || !INFRA.dam || u.S > 4200) return;
    const høyde = (x, y) => hoyde3d(x, y, u), ut = [];
    for (const o of INFRA.dam) { if (ut.length >= REGLER.maks) break; if (!o.bb || o.bb[2] < u.cx - u.S || o.bb[0] > u.cx + u.S || o.bb[3] < u.cy - u.S || o.bb[1] > u.cy + u.S) continue;
      for (const flat of o.deler || []) { const P = linje(flat), L = lengde(P); if (!(L >= REGLER.minLengde)) continue;
        const T = tett(P).filter(p => Math.abs(p.x - u.cx) < u.S - 6 && Math.abs(p.y - u.cy) < u.S - 6); if (T.length < 3) continue;
        const z = krone(T.map(p => høyde(p.x, p.y))); if (!Number.isFinite(z)) continue;
        const ty = type(L), R = REGLER[ty], side = luftside(T, høyde);
        ut.push({ id: o.e && o.e.id, navn: o.e && o.e.navn, type: ty, lengde: L, z, snitt: T.map(p => Object.assign(snitt(p, z, R, side, høyde), { t: p.t, s: p.s })) }); }
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    if (ut.length) u.dam3d = ut;
  });

  KROKER.sett3d.push((u, R) => vis(R, u, u.dam3d));
  const hash = (a, b) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // setter dammene A i scenen (og tar bort dem som sto der); A = null tar bare bort
  function vis(R, u, A) {
    if (mesh) { R.scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; } tall = { dammer: 0, meter: 0, trekanter: 0 };
    if (!A || !A.length || !u) return;
    const pos = [], kol = [], Z = z => (z - u.h0) * R3.EX, X = x => x - u.cx, Y = y => y - u.cy;
    const tre = (a, b, c, f) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let k = 0; k < 3; k++) kol.push(f[0], f[1], f[2]); };
    const fire = (a, b, c, d, f) => { tre(a, b, c, f); tre(a, c, d, f); };
    const sprengt = id => !!(rot.INFRA_TILSTAND && INFRA_TILSTAND.has('dam:' + id));
    let meter = 0;
    for (const d of A) { const betong = d.type === 'betong', gap = sprengt(d.id), S = d.snitt, zk = Z(d.z);
      const P = S.map(s => ({ v: [X(s.vann[0]), Y(s.vann[1]), Z(s.vann[2])], a: [X(s.kv[0]), Y(s.kv[1]), zk], b: [X(s.kl[0]), Y(s.kl[1]), zk], l: [X(s.luft[0]), Y(s.luft[1]), Z(s.luft[2])], t: s.t, s: s.s }));
      for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i]; if (q.s - p.s > REGLER.steg * 2.5 || (gap && iGap(p.t, q.t))) continue; meter += q.s - p.s;
        const k = .9 + hash(q.s * 7, d.z * 13) * .1, F = betong ? [.63 * k, .63 * k, .61 * k] : [.44 * k, .42 * k, .39 * k], V = betong ? [.56 * k, .57 * k, .56 * k] : [.4 * k, .39 * k, .37 * k];
        fire(p.v, q.v, q.a, p.a, V); fire(p.a, q.a, q.b, p.b, betong ? [.33, .33, .34] : [.5, .47, .42]); fire(p.b, q.b, q.l, p.l, F);
        // brystning på begge sider av kronen (betongdammer), kantstein på fyllingsdammer
        const h = betong ? REGLER.brystning : .35, K = betong ? [.74, .74, .72] : [.6, .58, .55];
        for (const e of ['a', 'b']) fire(p[e], q[e], [q[e][0], q[e][1], zk + h], [p[e][0], p[e][1], zk + h], K); }
      // endene lukkes (der linja slutter før terrenget når opp til kronen)
      if (P.length > 1) { const e0 = P[0], e1 = P[P.length - 1], E = betong ? [.58, .58, .56] : [.42, .4, .38]; fire(e0.l, e0.b, e0.a, e0.v, E); fire(e1.v, e1.a, e1.b, e1.l, E); }
      // sprengt: bruddflatene i gapet lukkes (mørk betong/stein)
      if (gap) for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], inne = iGap(p.t, q.t), før = i > 1 && iGap(P[i - 2].t, p.t), etter = i < P.length - 1 && iGap(q.t, P[i + 1].t);
        if (!inne && etter) fire(q.v, q.a, q.b, q.l, [.3, .3, .29]); if (!inne && før) fire(p.l, p.b, p.a, p.v, [.3, .3, .29]); } }
    if (!pos.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(kol, 3)); geo.computeVertexNormals();
    mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.userData.kilde = 'dam3d.js'; R.scene.add(mesh);
    tall = { dammer: A.length, meter: Math.round(meter), trekanter: pos.length / 9 };
  }
  Dam3d.vis = vis;
  // sprenges eller repareres en dam, tegnes dammene på nytt
  if (KROKER.ødelagt) KROKER.ødelagt.push(() => { try { if (typeof R3 !== 'undefined' && R3 && R3.ut && R3.scene) vis(R3, R3.ut, R3.ut.dam3d); } catch (e) { /* 3D er av */ } });
})(typeof window !== 'undefined' ? window : globalThis);
