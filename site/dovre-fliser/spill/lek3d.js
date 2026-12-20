/* Riksbrudd – lekeplasser og tennisnett i 3D (20. des 2026, brukeren: «lag enda flere 3D-modeller»).
 *
 * Kartdataene har lekeplassene (anlegg a = 5) og tennisbanene (a = 2) som flater i bakken, men i 3D sto det ingenting der.
 * Lekeplassene får nå utstyr: først en huske, en sklie og en sandkasse, så vippe, klatrestativ og benk – i ruter på 6 m som ligger fast
 * i kartet, bare der det er plass inne på flata (høyst 7 ting per lekeplass). Tennisbanene får nett på tvers midt på banen.
 * Tingene er pynt: de stopper deg ikke når du går. Reglene øverst er uten DOM (pipeline/fliser/test_lek3d.js); visningen har ett
 * instansnett per slag (KROKER.bygg3d og sett3d, bare når S ≤ 2200). Fotballbaner på minst 50 m får hjørneflagg og to innbytterbenker. Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { minAreal: 60, rute: 6, kant: 2.2, maksPer: 7, maksPlasser: 50, tennisMin: 350, tennisMaks: 900, fotballMin: 50,
    // barnehagene (Matrikkel-kode 612): inngjerdet uteområde inntil en vegg – mål [langs veggen, ut fra veggen], de største først
    barnehage: { koder: [612], minAreal: 150, mål: [[14, 9], [11, 7], [8, 6]], luft: 2.4, felt: 3.5, gjerde: 2, port: 2, fall: 2.2, maks: 24 },
    // skolene (613–619): skolegård inntil en vegg med basketkurver, bordtennisbord og benker – uten gjerde
    skole: { koder: [613, 614, 615, 616, 619], minAreal: 300, mål: [[16, 10], [12, 8]], luft: 2.4, fall: 1.8, maks: 16 } };
  const SLAG = ['huske', 'sklie', 'sandkasse', 'vippe', 'klatre', 'benk'];
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function areal(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); }
  function inni(P, x, y) { let inn = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inn = !inn; } return inn; }
  const midt = P => { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } return [x / P.length, y / P.length]; };
  // Utstyret på én lekeplass. P: omrisset (meter fra utsnittets midte), o: { cx, cy, fri(x, y) }. Gir [{ slag, x, y, a }].
  function lekeplass(P, o = {}) {
    if (P.length < 3 || !(areal(P) >= REGLER.minAreal)) return [];
    const cx = o.cx || 0, cy = o.cy || 0, fri = o.fri || (() => true), d = REGLER.rute, k = REGLER.kant, ut = [];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of P) { x0 = Math.min(x0, p[0] + cx); x1 = Math.max(x1, p[0] + cx); y0 = Math.min(y0, p[1] + cy); y1 = Math.max(y1, p[1] + cy); }
    // rutene nærmest midten av lekeplassen først, så de viktigste tingene står midt på
    const [mx, my] = midt(P), R = [];
    for (let i = Math.floor(x0 / d); i <= Math.floor(x1 / d); i++) for (let j = Math.floor(y0 / d); j <= Math.floor(y1 / d); j++) { const X = (i + .5) * d + (hash(i, j, 41) - .5) * 1.6, Y = (j + .5) * d + (hash(i, j, 42) - .5) * 1.6; R.push({ i, j, x: X - cx, y: Y - cy }); }
    R.sort((p, q) => Math.hypot(p.x - mx, p.y - my) - Math.hypot(q.x - mx, q.y - my) || p.i - q.i || p.j - q.j);
    for (const r of R) { if (ut.length >= REGLER.maksPer) break; let ok = true;
      for (let q = 0; q < 5 && ok; q++) { const dx = q === 4 ? 0 : Math.cos(q * 1.571) * k, dy = q === 4 ? 0 : Math.sin(q * 1.571) * k; ok = inni(P, r.x + dx, r.y + dy) && fri(r.x + dx, r.y + dy); }
      if (!ok) continue; const n = ut.length;
      ut.push({ slag: n < 3 ? SLAG[n] : SLAG[3 + Math.floor(hash(r.i, r.j, 43) * 3) % 3], x: r.x, y: r.y, a: Math.floor(hash(r.i, r.j, 44) * 8) * .785 }); }
    return ut;
  }
  // Nettet på en tennisbane: midt på banen, på tvers av lengderetningen. Gir { x, y, a (nettets retning), l (lengde) } eller null.
  function tennis(P) {
    const A = areal(P); if (P.length < 4 || A < REGLER.tennisMin || A > REGLER.tennisMaks) return null;
    let best = 0, vx = 1, vy = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best) { best = l; vx = (q[0] - p[0]) / l; vy = (q[1] - p[1]) / l; } }
    const [x, y] = midt(P); return { x, y, a: Math.atan2(vx, -vy), l: Math.min(12.8, A / best) };
  }

  // Fotballbanen f ({ sx, sy (midten), ux, uy (lengderetningen), vx, vy, lu, lv }): hjørneflagg i de fire hjørnene og to innbytterbenker
  // utenfor den ene langsiden (den som er ledig; fri(x, y)), 7 m til hver side for midtlinja – bare baner på minst REGLER.fotballMin
  // meter. Gir [{ slag: 'hjørneflagg' | 'innbytter', x, y, a }]; innbytterbenkene vender mot banen.
  function fotball(f, fri = () => true) {
    const ut = []; if (!f || !(f.lu >= REGLER.fotballMin) || !(f.lv >= 20)) return ut;
    const pk = (p, q) => [f.sx + f.ux * p + f.vx * q, f.sy + f.uy * p + f.vy * q];
    for (const su of [-1, 1]) for (const sv of [-1, 1]) { const [x, y] = pk(su * (f.lu / 2 - .6), sv * (f.lv / 2 - .6)); ut.push({ slag: 'hjørneflagg', x, y, a: Math.atan2(f.uy, f.ux) }); }
    for (const sv of [1, -1]) { const B = [-7, 7].map(p => pk(p, sv * (f.lv / 2 + 2.6)));
      if (!B.every(([x, y]) => fri(x, y) && fri(x + f.ux * 2, y + f.uy * 2) && fri(x - f.ux * 2, y - f.uy * 2))) continue;
      // modellens forside (+y) skal peke inn mot banen: −v·sv
      for (const [x, y] of B) ut.push({ slag: 'innbytter', x, y, a: Math.atan2(-sv * f.vy, -sv * f.vx) - Math.PI / 2 }); break; }
    return ut;
  }
  // Barnehagens uteområde: et rektangel b × d inntil en vegg (b langs veggen), de lengste veggene og de største målene først.
  // fri(x, y) prøves i et rutenett på ca. 3 m; start() kalles før hvert forsøk; dør: { x, y } – ikke foran døra.
  // Gir { x, y (midten), tx, ty (langs veggen), nx, ny (ut fra veggen), b, d } | null.
  function gård(P, fri = () => true, start, dør, B = REGLER.barnehage) {
    const n = P.length; let A2 = 0; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; A2 += p[0] * q[1] - q[0] * p[1]; }
    const sg = A2 >= 0 ? 1 : -1, V = [];
    for (let i = 0; i < n; i++) { const a = P[i], q = P[(i + 1) % n], dx = q[0] - a[0], dy = q[1] - a[1], l = Math.hypot(dx, dy); if (l >= 7) V.push({ a, dx: dx / l, dy: dy / l, l }); }
    V.sort((p, q) => q.l - p.l);
    for (const [b, d] of B.mål) for (const v of V) { if (v.l < b - 2) continue; const nx = sg * v.dy, ny = -sg * v.dx;
      for (const t of [.5, .3, .7]) { const mx = v.a[0] + v.dx * v.l * t + nx * (B.luft + d / 2), my = v.a[1] + v.dy * v.l * t + ny * (B.luft + d / 2); let ok = true; if (start) start();
        if (dør) { const p = (dør.x - mx) * v.dx + (dør.y - my) * v.dy, q = (dør.x - mx) * nx + (dør.y - my) * ny; if (Math.abs(p) < b / 2 + 1.5 && q > -d / 2 - B.luft - 2 && q < d / 2) continue; }
        const ni = Math.max(2, Math.round(b / 3)), nj = Math.max(2, Math.round(d / 3));
        for (let i = 0; ok && i <= ni; i++) for (let j = 0; ok && j <= nj; j++) { const p = (i / ni - .5) * b, q = (j / nj - .5) * d; ok = fri(mx + v.dx * p + nx * q, my + v.dy * p + ny * q); }
        if (ok) return { x: mx, y: my, tx: v.dx, ty: v.dy, nx, ny, b, d }; } }
    return null;
  }
  // Det som står i uteområdet g (fra gård), i: byggets nummer. Lekeapparater i felt langs veggen (sandkasse, huske, sklie og
  // klatrestativ eller vippe – rekkefølgen fast per bygg), huske, sklie og vippe med lengden ut fra veggen, og stakitt på de tre
  // sidene som ikke vender mot bygget, med en åpning (porten) midt på yttersiden. Gir [{ slag, x, y, a }].
  function barnehage(g, i) {
    const B = REGLER.barnehage, ut = [], pk = (p, q) => [g.x + g.tx * p + g.nx * q, g.y + g.ty * p + g.ny * q], langs = Math.atan2(g.ty, g.tx);
    const felt = Math.max(2, Math.floor(g.b / B.felt)), bredde = g.b / felt, L = ['sandkasse', 'huske', 'sklie', hash(i, 5, 61) < .5 ? 'klatre' : 'vippe'], r = Math.floor(hash(i, 3, 62) * 4);
    for (let f = 0; f < felt; f++) { const slag = L[(f + r) % 4], [x, y] = pk(-g.b / 2 + (f + .5) * bredde, -.3);
      ut.push({ slag, x, y, a: slag === 'sandkasse' || slag === 'klatre' ? langs : langs + Math.PI / 2 }); }
    // stakittet: biter på B.gjerde meter langs yttersiden (åpning midt på) og de to endene
    const nb = Math.round(g.b / B.gjerde), nd = Math.round(g.d / B.gjerde);
    for (let k = 0; k < nb; k++) { const p = -g.b / 2 + (k + .5) * g.b / nb; if (Math.abs(p) < B.port / 2) continue; const [x, y] = pk(p, g.d / 2); ut.push({ slag: 'stakitt', x, y, a: langs, s: g.b / nb / B.gjerde }); }
    for (const e of [-1, 1]) for (let k = 0; k < nd; k++) { const [x, y] = pk(e * g.b / 2, -g.d / 2 + (k + .5) * g.d / nd); ut.push({ slag: 'stakitt', x, y, a: langs + Math.PI / 2, s: g.d / nd / B.gjerde }); }
    return ut;
  }
  // Skolegården g (fra gård med REGLER.skole): en basketkurv i hver ende som vender mot hverandre, et bordtennisbord og to benker
  // inntil veggen som vender ut i gården. Gir [{ slag: 'kurv' | 'bordtennis' | 'benk', x, y, a }].
  function skolegård(g, i) {
    const ut = [], pk = (p, q) => [g.x + g.tx * p + g.nx * q, g.y + g.ty * p + g.ny * q], langs = Math.atan2(g.ty, g.tx), utover = Math.atan2(g.ny, g.nx) - Math.PI / 2;
    for (const e of [-1, 1]) { const [x, y] = pk(e * (g.b / 2 - .9), .6); ut.push({ slag: 'kurv', x, y, a: e < 0 ? langs : langs + Math.PI }); }
    { const side = hash(i, 7, 71) < .5 ? -1 : 1, [x, y] = pk(side * g.b * .2, g.d / 2 - 1.6); ut.push({ slag: 'bordtennis', x, y, a: langs }); }
    for (const e of [-1, 1]) { const [x, y] = pk(e * g.b * .22, -g.d / 2 + .5); ut.push({ slag: 'benk', x, y, a: utover }); }
    return ut;
  }
  const Lek3d = { REGLER, SLAG, hash, areal, inni, lekeplass, tennis, fotball, gård, barnehage, skolegård, antall: () => tall, nett: () => mesh, modell: n => (typeof THREE !== 'undefined' ? lag(n) : null) };
  rot.Lek3d = Lek3d; if (typeof module !== 'undefined') module.exports = Lek3d;
  let mesh = [], tall = { lekeplasser: 0, ting: 0, tennisnett: 0 };
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  KROKER.bygg3d.push(async u => {
    u.lek3d = null; if (u.S > 2200 || !((u.lekeplasser && u.lekeplasser.length) || (u.fotball && u.fotball.length) || (u.hus && u.hus.omriss && u.hus.omriss.length))) return;
    const fri = (x, y) => Math.abs(x) < u.S - 10 && Math.abs(y) < u.S - 10 && !((typeof nærHus === 'function' && nærHus(u, x, y)) || (u.påVeg && u.påVeg(x, y)) || (typeof iVann3d === 'function' && iVann3d(u, x, y)));
    const z = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R3.EX, ting = [], nett = [], sett = new Set(); let plasser = 0;
    for (const P of u.lekeplasser || []) { const [mx, my] = midt(P), n = P.a + ':' + Math.round((mx + u.cx) / 3) + ',' + Math.round((my + u.cy) / 3); if (sett.has(n)) continue; sett.add(n);
      if (P.a === 2) { const t = tennis(P); if (t && fri(t.x, t.y)) nett.push({ slag: 'tennisnett', x: t.x, y: t.y, z: z(t.x, t.y), a: t.a, s: t.l / 12.8 }); continue; }
      if (plasser >= REGLER.maksPlasser) continue; const L = lekeplass(P, { cx: u.cx, cy: u.cy, fri }); if (!L.length) continue; plasser++;
      for (const t of L) { t.z = z(t.x, t.y); ting.push(t); }
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    // fotballbanene: hjørneflagg og innbytterbenker (benkene bare der det er ledig utenfor sidelinja)
    let baner = 0; for (const f of u.fotball || []) { const F = fotball(f, fri); if (!F.length) continue; baner++; for (const t of F) { t.z = z(t.x, t.y); ting.push(t); } }
    // barnehagene: inngjerdet uteområde med lekeapparater inntil en ledig vegg (ikke foran døra, på veg, spor, bane eller parkering)
    let hager = 0; const BH = REGLER.barnehage, tatt = [];
    const park = (x, y) => { const L = rot.Parkering3d && Parkering3d.planer; if (!L) return false; for (const { P } of L) if (inni(P, x, y)) return true; return false; };
    const SK = REGLER.skole; let skoler = 0;
    for (const P of (u.hus && u.hus.omriss) || []) { const e = P.bygg; if (!e) continue;
      const skole = SK.koder.includes(e.mt | 0), B = skole ? SK : BH; if (!skole && !BH.koder.includes(e.mt | 0)) continue;
      if ((skole ? skoler : hager) >= B.maks || areal(P) < B.minAreal) continue;
      let z0 = Infinity, z1 = -Infinity;
      const friB = (x, y) => { if (!fri(x, y) || (u.vegNær && u.vegNær(x, y)) || (u.påBane && u.påBane(x, y)) || (u.påAnlegg && u.påAnlegg(x, y)) || park(x, y) || tatt.some(t => Math.hypot(t.x - x, t.y - y) < t.r + 2)) return false;
        const h = z(x, y); if (h < z0) z0 = h; if (h > z1) z1 = h; return z1 - z0 <= B.fall; };
      const g = gård(P, friB, () => { z0 = Infinity; z1 = -Infinity; }, P.dør || null, B); if (!g) continue; if (skole) skoler++; else hager++; tatt.push({ x: g.x, y: g.y, r: Math.hypot(g.b, g.d) / 2 });
      for (const t of skole ? skolegård(g, e.i | 0) : barnehage(g, e.i | 0)) { t.z = z(t.x, t.y); ting.push(t); }
      // trær, busker og steiner ryddes i uteområdet
      if (rot.Punkter3d && Punkter3d.rydd) { const hb = Math.max(0, g.b / 2 - g.d / 2); Punkter3d.rydd(u, [[g.x - g.tx * hb, g.y - g.ty * hb, g.x + g.tx * hb, g.y + g.ty * hb, g.d / 2 + 1]]); }
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    if (!ting.length && !nett.length) return;
    u.lek3d = { ting, nett, plasser, baner, barnehager: hager, skoler };
  });

  // ---------- modellene (z = 0 er bakken) ----------
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz, vri = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (vri) g.rotateZ(vri); g.translate(x, y, z + sz / 2); return farg(g, c); };
  const stag = (c, a, b, t = .07) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1, g = new THREE.BoxGeometry(l, t, t);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return farg(g, c); };
  const RØD = [.7, .16, .12], GUL = [.86, .68, .14], BLÅ = [.16, .36, .6], GRØNN = [.2, .5, .26], TRE = [.52, .4, .25], STÅL = [.6, .62, .64], SAND = [.8, .72, .52], MØRK = [.13, .13, .14];
  const GEO = {};
  function lag(n) {
    if (GEO[n]) return GEO[n]; const L = [];
    if (n === 'huske') { // huskestativ: to A-bukker, bom øverst, to husker i kjetting
      for (const x of [-1.6, 1.6]) for (const s of [-1, 1]) L.push(stag(RØD, [x, s * 1.0, 0], [x, 0, 2.3], .09)); L.push(stag(RØD, [-1.7, 0, 2.3], [1.7, 0, 2.3], .1));
      for (const x of [-.7, .7]) { L.push(stag(STÅL, [x - .22, 0, 2.3], [x - .22, .12, .55], .025), stag(STÅL, [x + .22, 0, 2.3], [x + .22, .12, .55], .025), fb(MØRK, x, .12, .5, .5, .2, .05)); } }
    else if (n === 'sklie') { // sklie: stige, plattform med rekkverk og renne ned til bakken
      for (const s of [-1, 1]) { L.push(fb(BLÅ, -1.2, s * .32, 0, .07, .07, 2.3), fb(BLÅ, -.5, s * .32, 0, .07, .07, 2.3), stag(BLÅ, [-1.2, s * .32, 2.2], [-.5, s * .32, 2.2], .05), stag(GUL, [-.5, s * .36, 1.62], [2.2, s * .36, .28], .12)); }
      L.push(fb(TRE, -.85, 0, 1.5, .8, .72, .08)); for (let q = 0; q < 5; q++) L.push(fb(STÅL, -1.24, 0, .25 + q * .27, .04, .6, .04));
      const r = new THREE.BoxGeometry(2.95, .64, .05); r.rotateY(.46); r.translate(.85, 0, .86); L.push(farg(r, GUL)); L.push(fb(GUL, 2.35, 0, .12, .5, .64, .05)); }
    else if (n === 'sandkasse') { // sandkasse: tømmerramme med sand, bøtte og spade
      L.push(fb(SAND, 0, 0, 0, 2.9, 2.9, .16)); for (const s of [-1, 1]) L.push(fb(TRE, 0, s * 1.5, 0, 3.2, .2, .3), fb(TRE, s * 1.5, 0, 0, .2, 3.2, .3));
      const b = new THREE.CylinderGeometry(.13, .1, .2, 8); b.rotateX(Math.PI / 2); b.translate(.5, -.4, .26); L.push(farg(b, RØD)); L.push(fb(GUL, -.5, .5, .16, .28, .06, .04, .5), fb(BLÅ, -.3, -.6, .16, .2, .2, .12, .3)); }
    else if (n === 'vippe') { // vippe: planke på bukk, skrått, med håndtak og seter
      L.push(fb(STÅL, 0, 0, 0, .3, .5, .6), stag(GRØNN, [-1.55, 0, .32], [1.55, 0, .92], .16));
      for (const [x, z] of [[-1.25, .38], [1.25, .86]]) L.push(fb(RØD, x, 0, z + .08, .4, .3, .05), fb(STÅL, x * .78, 0, z + .02, .04, .36, .32)); }
    else if (n === 'klatre') { // klatrestativ: tårn av stolper og sprosser med lite tak, og klatrenett på den ene siden
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) L.push(fb(TRE, sx * .9, sy * .9, 0, .12, .12, 2.6));
      for (const z of [.5, 1.0, 1.5]) for (const s of [-1, 1]) L.push(stag(GUL, [-.9, s * .9, z], [.9, s * .9, z], .05)); L.push(fb(TRE, 0, 0, 1.6, 1.9, 1.9, .08));
      for (const q of [-.6, 0, .6]) L.push(stag(MØRK, [.95, q, 0], [.95, q, 1.6], .03)); for (const z of [.4, .8, 1.2]) L.push(stag(MØRK, [.95, -.85, z], [.95, .85, z], .03));
      const t1 = new THREE.BoxGeometry(1.5, 2.2, .06); t1.rotateY(-.6); t1.translate(-.55, 0, 2.95); const t2 = new THREE.BoxGeometry(1.5, 2.2, .06); t2.rotateY(.6); t2.translate(.55, 0, 2.95); L.push(farg(t1, RØD), farg(t2, [.62, .14, .1])); }
    else if (n === 'benk') { L.push(fb(TRE, 0, 0, .42, 1.7, .42, .05), fb(TRE, 0, -.24, .62, 1.7, .05, .38)); for (const x of [-.7, .7]) L.push(fb(MØRK, x, 0, 0, .06, .4, .42), fb(MØRK, x, -.24, .42, .06, .05, .58)); }
    else if (n === 'hjørneflagg') { L.push(fb([.9, .9, .88], 0, 0, 0, .04, .04, 1.5)); const g = new THREE.BoxGeometry(.38, .012, .26); g.translate(.2, 0, 1.35); L.push(farg(g, [.85, .2, .14])); }
    else if (n === 'innbytter') { // innbytterbenk: skur med buet tak og vegger i klar plast (lys blågrå), benk inni – åpen mot banen (+y)
      const GL = [.62, .7, .74]; L.push(fb(GL, 0, -.55, 0, 4.2, .04, 1.75), fb(GL, -2.1, 0, 0, .04, 1.1, 1.75), fb(GL, 2.1, 0, 0, .04, 1.1, 1.75));
      const tak = new THREE.BoxGeometry(4.4, 1.45, .06); tak.rotateX(.22); tak.translate(0, .1, 1.95); L.push(farg(tak, [.3, .34, .4]));
      for (const x of [-2.1, 0, 2.1]) L.push(fb(STÅL, x, -.55, 0, .06, .06, 1.8), fb(STÅL, x, .55, 0, .06, .06, 2.1));
      L.push(fb(TRE, 0, -.25, .45, 3.9, .38, .05)); for (const x of [-1.7, 0, 1.7]) L.push(fb(MØRK, x, -.25, 0, .06, .34, .45)); }
    else if (n === 'kurv') { // basketkurv: stolpe med arm, hvit plate med mørk firkant og oransje ring (3,05 m), mot +x
      L.push(fb(STÅL, 0, 0, 0, .14, .14, 3.4), stag(STÅL, [0, 0, 3.3], [.9, 0, 3.35], .1), fb([.93, .93, .9], .92, 0, 2.9, .05, 1.8, 1.05), fb(MØRK, .95, 0, 3.05, .02, .6, .45), fb([.93, .93, .9], .96, 0, 3.1, .02, .5, .35));
      for (let q = 0; q < 8; q++) { const a0 = q * Math.PI / 4, a1 = (q + 1) * Math.PI / 4, r = .23; L.push(stag([.9, .4, .1], [1.2 + Math.cos(a0) * r, Math.sin(a0) * r, 3.05], [1.2 + Math.cos(a1) * r, Math.sin(a1) * r, 3.05], .03)); }
      for (let q = 0; q < 8; q += 2) { const a0 = q * Math.PI / 4, r = .23; L.push(stag([.9, .9, .88], [1.2 + Math.cos(a0) * r, Math.sin(a0) * r, 3.05], [1.2 + Math.cos(a0) * r * .6, Math.sin(a0) * r * .6, 2.65], .015)); } }
    else if (n === 'bordtennis') { // bordtennisbord i betong: plate 2,74 × 1,52 m på to vanger, hvit midtlinje og stålnett
      L.push(fb([.36, .5, .46], 0, 0, .7, 2.74, 1.52, .07), fb([.9, .9, .88], 0, 0, .772, 2.74, .03, .004), fb(STÅL, 0, 0, .77, .03, 1.7, .15));
      for (const x of [-.85, .85]) L.push(fb([.62, .62, .6], x, 0, 0, .16, 1.2, .7)); }
    else if (n === 'stakitt') { // 2 m stakitt: to stolper, to rigler og spiler i friske farger (barnehagen)
      const F = [RØD, GUL, BLÅ, GRØNN]; for (const x of [-1, 1]) L.push(fb(TRE, x * .97, 0, 0, .09, .09, 1.05)); for (const z of [.25, .75]) L.push(fb(TRE, 0, 0, z, 2, .05, .07));
      for (let q = 0; q < 10; q++) L.push(fb(F[q % 4], -.9 + q * .2, .04, .08, .1, .025, .9)); }
    else if (n === 'tennisnett') { // nett (12,8 m) mellom to stolper, hvit kant øverst – mørkt og halvt gjennomsiktig kan vi ikke ha i samme nett, så maskene er striper
      L.push(fb(STÅL, -6.4, 0, 0, .09, .09, 1.1), fb(STÅL, 6.4, 0, 0, .09, .09, 1.1), fb([.92, .92, .9], 0, 0, .95, 12.8, .03, .07));
      for (let q = 0; q < 6; q++) L.push(fb([.16, .18, .17], 0, 0, .12 + q * .14, 12.8, .012, .03)); for (let q = -15; q <= 15; q++) L.push(fb([.16, .18, .17], q * .42, 0, .1, .012, .012, .86)); }
    return (GEO[n] = MODELLER.samle(L));
  }

  KROKER.sett3d.push((u, R) => vis(R, u.lek3d));
  // setter utstyret A = { ting, nett, plasser } i scenen (og tar bort det som sto der); A = null tar bare bort
  function vis(R, A) {
    for (const m of mesh) { R.scene.remove(m); if (m.material.dispose) m.material.dispose(); } mesh = []; tall = { lekeplasser: 0, ting: 0, tennisnett: 0 };
    if (!A || !(A.ting.length + A.nett.length) || !rot.MODELLER || !MODELLER.samle) return;
    const d = new THREE.Object3D(), grupper = {}; for (const t of [...A.ting, ...A.nett]) (grupper[t.slag] || (grupper[t.slag] = [])).push(t);
    for (const slag of Object.keys(grupper)) { const I = grupper[slag], m = new THREE.InstancedMesh(lag(slag), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), I.length);
      I.forEach((t, k) => { d.position.set(t.x, t.y, t.z || 0); d.rotation.set(0, 0, t.a || 0); d.scale.set(t.s || 1, 1, 1); d.updateMatrix(); m.setMatrixAt(k, d.matrix); });
      m.frustumCulled = false; m.userData.kilde = 'lek3d.js'; m.userData.lek = slag; R.scene.add(m); mesh.push(m); }
    tall = { lekeplasser: A.plasser || 0, ting: A.ting.length, tennisnett: A.nett.length, barnehager: A.barnehager || 0, skoler: A.skoler || 0 };
  }
  Lek3d.vis = vis;
})(typeof window !== 'undefined' ? window : globalThis);
