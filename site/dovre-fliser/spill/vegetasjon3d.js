'use strict';
// Treslag, busker, blomster, bregner og siv i 3D (brukeren 10. nov: «legg til blomster og flere forskjellige tresorter»).
// Reglene (hvilket treslag og hvilke blomster hvor) ligger i spill/vegetasjon.js uten DOM (test: pipeline/fliser/test_vegetasjon.js).
// bygg3d-kroken fordeler trærne fra trær3d (gran/løv) på åtte treslag etter høyde, tregrense, helning, vann, myr og hei, og setter
// einer, vier og fjellbjørk på åpen mark. sett3d-kroken lager furu, osp, rogn, fjellbjørk, selje/vier og einer som instanser med
// detaljnivå (R3.treLOD, samme lodTrær som gran og bjørk), vind og årstid (høstfarger, nakne løvtrær om vinteren, snø).
// Hver ramme: blomster, bregner og siv rundt kameraet når du er nær bakken (som gresset), bare i sommerhalvåret.
(function () {
  const V = window.Vegetasjon; if (!V || typeof KROKER === 'undefined') return;
  const r3 = () => (typeof R3 !== 'undefined' ? R3 : null), mob = () => VW < 700;
  const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = Math.imul(n, 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
  const NYE = ['furu', 'osp', 'rogn', 'fjellbjørk', 'selje', 'einer'];

  // ---------- vannet i utsnittet ----------
  // vannmasken (bygg3d, halv oppløsning) lest én gang; samme form som gange.js bruker (u.vannData)
  function vannData(u) {
    if (!u.vannData) { try { const W = u.vann.width; u.vannData = { W, d: u.vann.getContext('2d').getImageData(0, 0, W, W).data }; } catch (e) { u.vannData = { W: 0 }; } }
    return u.vannData;
  }
  // vannet: vannmasken, og bekkene fra spill/bekker-visning.js (u.iBekk) så trær og blomster ikke står i bekken
  const iVann = (u, x, y) => { if (u.iBekk && u.iBekk(x, y)) return true; const D = vannData(u); if (!D.W) return false; const i = Math.floor((x + u.S) / (2 * u.S) * D.W), j = Math.floor((u.S - y) / (2 * u.S) * D.W);
    return i >= 0 && j >= 0 && i < D.W && j < D.W && D.d[(j * D.W + i) * 4] > 127; };
  // avstand til nærmeste vann i meter, i et rutenett på 256 × 256 (to omganger med «chamfer»-avstand)
  // (runde 9: som generator – yield for hver 32. rad og mellom omgangene; 50 ms i ett strekk i Stavanger. vannAvstand = den kjørt i ett.)
  function vannAvstand(u) { return kjørRett(vannAvstandG(u)); }
  function* vannAvstandG(u) {
    const D = vannData(u), G = 256, c = 2 * u.S / G, A = new Float32Array(G * G).fill(1e9);
    if (D.W) { const st = D.W / G;
      for (let j = 0; j < G; j++) { if ((j & 31) === 31) yield; for (let i = 0; i < G; i++) { let v = false;
        for (let b = 0; b < st && !v; b += Math.max(1, st >> 2)) for (let a = 0; a < st && !v; a += Math.max(1, st >> 2)) if (D.d[((Math.floor(j * st + b)) * D.W + Math.floor(i * st + a)) * 4] > 127) v = true;
        if (v) A[j * G + i] = 0; } } }
    yield; const d2 = c * Math.SQRT2;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = j * G + i; let v = A[k];
      if (i) v = Math.min(v, A[k - 1] + c); if (j) { v = Math.min(v, A[k - G] + c); if (i) v = Math.min(v, A[k - G - 1] + d2); if (i < G - 1) v = Math.min(v, A[k - G + 1] + d2); } A[k] = v; }
    yield;
    for (let j = G - 1; j >= 0; j--) for (let i = G - 1; i >= 0; i--) { const k = j * G + i; let v = A[k];
      if (i < G - 1) v = Math.min(v, A[k + 1] + c); if (j < G - 1) { v = Math.min(v, A[k + G] + c); if (i < G - 1) v = Math.min(v, A[k + G + 1] + d2); if (i) v = Math.min(v, A[k + G - 1] + d2); } A[k] = v; }
    return (x, y) => { const i = Math.max(0, Math.min(G - 1, Math.floor((x + u.S) / c))), j = Math.max(0, Math.min(G - 1, Math.floor((u.S - y) / c))); return A[j * G + i]; };
  }

  // Det samme som Vegetasjon.vegRute (spill/vegetasjon.js: samme rutenett, samme bredder, samme oppslag), men med pust mellom vegene
  // (18. nov, hakk: ca. 60 ms i ett strekk i Bergen). Endres vegRute der, må dette endres likt – vakta lys sammenligner dem.
  async function vegRuteAsynk(veger) {
    const C = 8, rute = new Map(), VB = V.VEGBREDDE, klemme = t => (t < 0 ? 0 : t > 1 ? 1 : t);
    for (const v of veger || []) { if (børPuste()) await pust(); const r = (VB[v.k] || 4) / 2 + (v.by ? 2.5 : .8);
      for (let i = 1; i < v.P.length; i++) { const a = v.P[i - 1], b = v.P[i];
        for (let cx = Math.floor((Math.min(a[0], b[0]) - r - 3) / C); cx <= Math.floor((Math.max(a[0], b[0]) + r + 3) / C); cx++)
          for (let cy = Math.floor((Math.min(a[1], b[1]) - r - 3) / C); cy <= Math.floor((Math.max(a[1], b[1]) + r + 3) / C); cy++) {
            const k = cx * 100003 + cy; let l = rute.get(k); if (!l) rute.set(k, (l = [])); l.push(a[0], a[1], b[0], b[1], r); } } }
    return (x, y, ekstra = 0) => { const l = rute.get(Math.floor(x / C) * 100003 + Math.floor(y / C)); if (!l) return false;
      for (let q = 0; q < l.length; q += 5) { const ax = l[q], ay = l[q + 1], vx = l[q + 2] - ax, vy = l[q + 3] - ay, t = klemme(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1));
        if (Math.hypot(ax + vx * t - x, ay + vy * t - y) < l[q + 4] + Math.min(ekstra, 3)) return true; }
      return false; };
  }

  // ---------- bygg3d: treslag ----------
  KROKER.bygg3d.push(async (u, { px, TW }) => {
    // nøyaktig avstand til vegene og fortauene (for blomster og gress – vegmasken u.påVeg er for grov i store utsnitt)
    u.vegNær = u.veger && u.veger.length ? await vegRuteAsynk(u.veger) : null; await pust();
    // bryteren VEG_AV på window slår dette av: som før (bare gran og bjørk, ingen blomster) – for å måle og sammenligne
    if (!u.trær || !u.trær.gran || window.VEG_AV) return;
    const kv = await lagVindu([u.cx - u.S - 60, u.cy - u.S - 60, u.cx + u.S + 60, u.cy + u.S + 60], false, 9);
    const klasse = (X, Y) => { const a = Math.floor((X - kv.x0) / kv.r), c = Math.floor((kv.y0 - Y) / kv.r); return a >= 0 && c >= 0 && a < kv.w && c < kv.h ? kv.K[c * kv.w + a] : 255; };
    // andel myr og hei i de ni rutene rundt (ca. 100 × 100 m)
    const rundt = (X, Y) => { let myr = 0, hei = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = klasse(X + a * kv.r, Y + b * kv.r); if (k === 6) myr++; else if (k === 2 || k === 0) hei++; } return [myr / 9, hei / 9]; };
    const helning = (X, Y) => { const dx = hoyde3d(X + 6, Y, u) - hoyde3d(X - 6, Y, u), dy = hoyde3d(X, Y + 6, u) - hoyde3d(X, Y - 6, u); return Math.atan(Math.hypot(dx, dy) / 12) * 180 / Math.PI; };
    await pust(); const vann = await kjørAsynk(vannAvstandG(u)), tg = V.tregrense(u.cy, u.cx), ut = {}; for (const k of V.REKKE) ut[k] = []; await pust();
    let arb = 0;
    for (const kilde of ['gran', 'løv']) { const d = u.trær[kilde];
      for (let k = 0; k < d.length; k += 5) {
        if ((++arb & 63) === 0 && børPuste()) await pust();
        const x = d[k], y = d[k + 1], X = x + u.cx, Y = y + u.cy; if (iVann(u, x, y)) continue;   // aldri i vannet (vannmasken)
        const [myr, hei] = rundt(X, Y);
        const art = V.treslag({ moh: d[k + 2] / R3.EX + u.h0, tg, helning: helning(X, Y), vann: vann(x, y), myr, hei }, hash((Math.round(X * 4) * 73856093) ^ (Math.round(Y * 4) * 19349663)));
        ut[art].push(x, y, d[k + 2], d[k + 3] * V.TRESLAG[art].høyde, d[k + 4]);
      } }
    // einer, vier og fjellbjørk på åpen mark (hei, myr, beite, vannkanten): bare nær (S ≤ 2200), med tak på antallet
    if (u.S <= 2200) {
      const MAKS = mob() ? 1500 : 4000, mpp = 2 * u.S / TW; let n = 0, arb2 = 0;
      // (runde 9: pust for hver 128. rute – einer, vier og fjellbjørk på åpen mark ble satt i ett strekk; samme rekkefølge, samme svar)
      for (let j = 0; j < kv.h && n < MAKS; j++) for (let i = 0; i < kv.w && n < MAKS; i++) {
        if ((++arb2 & 127) === 0 && børPuste()) await pust();
        const K = kv.K[j * kv.w + i]; if (K === 1 || K === 3 || K === 255) continue;
        const X = kv.x0 + (i + .5) * kv.r, Y = kv.y0 - (j + .5) * kv.r; if (Math.abs(X - u.cx) > u.S - 20 || Math.abs(Y - u.cy) > u.S - 20) continue;
        const moh = hoyde3d(X, Y, u), rel = moh / tg;
        for (const [art, antall] of V.åpenMark(K, rel, vann(X - u.cx, Y - u.cy))) for (let q = 0; q < Math.ceil(antall); q++) {
          const frø = ((i * 7919 + j * 104729) * 8 + q) ^ art.length * 977, a = hash(frø), c = hash(frø + 1e6), e = hash(frø + 2e6); if (e > antall - q) continue;
          const x = X + (a - .5) * kv.r - u.cx, y = Y + (c - .5) * kv.r - u.cy, p = (Math.floor((u.S - y) / mpp) * TW + Math.floor((x + u.S) / mpp)) * 4;
          const R = px[p], G = px[p + 1], B = px[p + 2];
          if ((B > R + 18 && B > G + 4) || Math.abs(R - G) + Math.abs(G - B) < 14 || iVann(u, x, y) || (u.påVeg && u.påVeg(x, y))) continue;   // ikke vann, veg eller hus
          if (u.hus && u.hus.omriss && typeof nærHus === 'function' && nærHus(u, x, y)) continue;
          // (runde 15) ikke på fotballbaner og andre anlegg (spill/anleggfri.js)
          if (u.påAnlegg && u.påAnlegg(x, y)) continue;
          const h = (8 + hash(frø + 3e6) * 12) * (1 - Math.max(0, Math.min(1, (rel - .8) / .3)) * .5) * V.TRESLAG[art].høyde;
          ut[art].push(x, y, (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R3.EX, h, hash(frø + 4e6)); n++;
        }
      }
    }
    for (const k of V.REKKE) u.trær[k] = new Float32Array(ut[k]);
    // til blomstene: sted (0 ingen, 1 eng, 2 hei, 3 skog, 4 veikant) og om det er nær vann (siv), 512 × 512
    const W = 512, sted = new Uint8Array(W * W), nærVann = new Uint8Array(W * W), B = u.bunn, c = 2 * u.S / W;
    for (let j = 0; j < W; j++) { if ((j & 7) === 0 && børPuste()) await pust();
      for (let i = 0; i < W; i++) {
        const x = -u.S + (i + .5) * c, y = u.S - (j + .5) * c, k = j * W + i, g = B ? B.gress[Math.floor(j * B.W / W) * B.W + Math.floor(i * B.W / W)] : 0, K = klasse(x + u.cx, y + u.cy);
        const dv = vann(x, y); if (dv < 14 && !iVann(u, x, y)) nærVann[k] = 1;
        if (dv < 1 || (u.påVeg && u.påVeg(x, y))) continue;
        // grått i kartet under er asfalt, parkeringsplass, heller eller tak: der vokser ingenting (12. nov: blomster over hele
        // parkeringsplassen i Dombås – hei-ruta på 32 m fikk blomster uansett hva som lå der)
        if (B && !g) { const q = (Math.floor(j * B.W / W) * B.W + Math.floor(i * B.W / W)) * 3, r0 = B.rgb[q], g0 = B.rgb[q + 1], b0 = B.rgb[q + 2];
          if (Math.abs(r0 - g0) + Math.abs(g0 - b0) < 14 || r0 + g0 + b0 >= 600) continue; }
        if (g === 2) sted[k] = 3; else if (K === 2 || (K === 0 && g)) sted[k] = 2; else if (g === 1) sted[k] = 1; else continue;
        if (sted[k] !== 3 && u.påVeg && (u.påVeg(x + 4, y) || u.påVeg(x - 4, y) || u.påVeg(x, y + 4) || u.påVeg(x, y - 4))) sted[k] = 4;
      } }
    u.vegKart = { W, sted, nærVann };
  });

  // ---------- modellene (høyde 1, z opp, foten i 0), farger i hjørnene ----------
  const GEO = {};
  function lagGeo(art) {
    if (GEO[art]) return GEO[art];
    const deler = [];
    const legg = (g, farge) => { if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, k = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const f = farge(p.getX(i), p.getY(i), p.getZ(i)); k[i * 3] = f[0]; k[i * 3 + 1] = f[1]; k[i * 3 + 2] = f[2]; }
      g.setAttribute('color', new THREE.BufferAttribute(k, 3)); deler.push(g); };
    // stamme fra foten (x, y) med lengde h, hellende v radianer mot retningen r; farge(z) etter høyden
    const stamme = (r0, r1, h, farge, x = 0, y = 0, v = 0, r = 0, seg = 5) => { const g = new THREE.CylinderGeometry(r1, r0, h, seg, seg >= 6 ? 2 : 1, true); g.translate(0, h / 2, 0); g.rotateZ(v); g.rotateY(r); g.translate(x, 0, -y); g.rotateX(Math.PI / 2);
      legg(g, (a, b, z) => farge(z)); };
    // klump i kronen: polyeder med runde normaler (myk krone), strukket med (sx, sz)
    // hjørnene skyves litt ut og inn (samme hjørne får samme forskyvning) så kronene ikke ser ut som glatte tallerkener eller kuler
    const klump = (x, y, z, r, farge, sx = 1, sz = 1, detalj = 0) => { const g = new THREE.IcosahedronGeometry(r, detalj), p = g.attributes.position, nr = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r, b = p.getY(i) / r, c = p.getZ(i) / r, f = 1 + .2 * Math.sin(a * 12.9 + b * 7.3 + c * 4.1 + x * 31 + y * 17); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); }
      for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) || 1; nr[i * 3] = p.getX(i) / l; nr[i * 3 + 1] = p.getY(i) / l; nr[i * 3 + 2] = p.getZ(i) / l; }
      g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.scale(sx, sz, sx); g.translate(x, z, -y); g.rotateX(Math.PI / 2);
      legg(g, (a, b, zz) => farge(Math.max(0, Math.min(1, (zz - z + r * sz) / (2 * r * sz))), a, b, zz)); };
    const blad = (m, l) => (t, a, b, z) => { const n = .5 + .5 * Math.sin(a * 41 + b * 29 + z * 17); return [m[0] + (l[0] - m[0]) * t + .025 * n, m[1] + (l[1] - m[1]) * t + .03 * n, m[2] + (l[2] - m[2]) * t]; };
    // krone med blader (18. nov): en mørk kjerne (den første klumpen, litt krympet) og en klase kort med bladtekstur rundt hver
    // klump (TreDeler i index.html) – rundere og luftigere enn bare klumper, og færre trekanter. ant = kort per klump.
    const krone = (liste, f, sx, sz, felt = 'blad', ant = 4, st = 1.75) => {
      let mx = 0, my = 0, mz = 0; for (const [x, y, z] of liste) { mx += x; my += y; mz += z; } const midt = [mx / liste.length, my / liste.length, mz / liste.length - .05];
      const [x0, y0, z0, r0] = liste[0]; klump(x0, y0, z0, r0 * .78, (t, a, b, z) => f(t, a, b, z).map(v => v * .6), sx, sz);
      for (const [x, y, z, r] of liste) TreDeler.klase(deler, [x, y, z], r, ant, felt, (a, b, zz) => f(Math.max(0, Math.min(1, (zz - z + r * sz) / (2 * r * sz))), a, b, zz), x * 3.1 + y * 7.7 + z, midt, sx, sz, st);
    };
    const fin = !mob();
    if (art === 'furu') {
      // høy, rett stamme: gråbrun nede, rødoransje oppover; flat, mørk krone høyt oppe
      stamme(.024, .013, .8, z => z < .3 ? [.31, .26, .22] : [.48, .34, .25], 0, 0, 0, 0, 6);
      const f = blad([.08, .15, .1], [.18, .27, .15]);
      krone(fin ? [[0, 0, .86, .15], [.13, .05, .78, .12], [-.12, -.07, .8, .12], [.05, -.14, .7, .11], [-.05, .12, .93, .1], [.1, .12, .64, .09], [-.1, .02, .7, .09]] : [[0, 0, .84, .17], [.13, .05, .74, .13], [-.12, -.08, .77, .12]], f, 1.05, .92, 'bar', 3, 2.1);
    } else if (art === 'furuEnkel') {
      stamme(.026, .016, .76, () => [.46, .33, .24]); klump(0, 0, .82, .2, blad([.08, .15, .1], [.16, .25, .14]), 1, .8);
    } else if (art === 'osp') {
      // lys, grågrønn stamme, rund og litt høy krone i friskt grønt
      stamme(.03, .018, .72, () => [.63, .63, .59]);
      const f = blad([.24, .38, .1], [.38, .52, .16]);
      krone(fin ? [[0, 0, .72, .2], [0, 0, .88, .15], [.11, .08, .62, .15], [-.11, -.06, .64, .15], [.06, -.11, .78, .14], [-.06, .1, .8, .13]] : [[0, 0, .72, .22], [0, 0, .88, .16], [.1, .05, .62, .16]], f, 1, 1.15);
    } else if (art === 'ospEnkel') {
      stamme(.03, .02, .6, () => [.63, .63, .59]); klump(0, 0, .72, .22, blad([.26, .4, .11], [.36, .5, .15]), 1, 1.35);
    } else if (art === 'rogn') {
      // kort, grå stamme, bred rund krone og klaser av røde bær ute i kronen
      stamme(.045, .025, .45, () => [.42, .4, .37]); stamme(.025, .015, .3, () => [.42, .4, .37], .02, 0, .5, 1);
      const f = blad([.16, .28, .09], [.28, .4, .14]);
      krone(fin ? [[0, 0, .64, .25], [.2, .1, .56, .2], [-.2, -.1, .57, .2], [.08, -.2, .6, .19], [-.08, .2, .68, .18]] : [[0, 0, .62, .28], [.18, .08, .55, .2], [-.18, -.1, .56, .2]], f, 1, .9);
      if (fin) for (let k = 0; k < 6; k++) { const a = k * 2.4, rr = .3 + .04 * (k % 2), g = new THREE.OctahedronGeometry(.034); g.translate(Math.cos(a) * rr, .5 + .05 * (k % 3), -Math.sin(a) * rr); g.rotateX(Math.PI / 2); legg(g, () => [.86, .14, .07]); }
    } else if (art === 'rognEnkel') {
      stamme(.04, .03, .45, () => [.42, .4, .37]); klump(0, 0, .6, .3, blad([.17, .29, .09], [.27, .39, .14]), 1, .85);
    } else if (art === 'fjellbjørk') {
      // krokete og lav: tre hvite stammer som heller ut, små klumper med blader
      for (const [v, r] of [[.38, .3], [-.32, 1.8], [.18, 3.9]]) stamme(.026, .014, .6, z => z < .15 ? [.36, .33, .3] : [.7, .68, .64], 0, 0, v, r);
      const f = blad([.17, .28, .09], [.3, .42, .14]);
      krone(fin ? [[.2, -.06, .6, .21], [-.17, .08, .56, .2], [.04, .1, .76, .19], [-.02, -.14, .5, .18]] : [[.15, 0, .58, .2], [-.14, .06, .55, .18], [0, 0, .76, .16]], f, 1, .8);
    } else if (art === 'fjellbjørkEnkel') {
      stamme(.035, .02, .5, () => [.8, .78, .74]); klump(0, 0, .6, .3, blad([.18, .29, .1], [.28, .4, .14]), 1, .7);
    } else if (art === 'selje') {
      // busk med flere stammer fra roten og en bred, grågrønn krone (selje, vier)
      for (let k = 0; k < 4; k++) stamme(.03, .015, .55, () => [.42, .38, .32], 0, 0, .42, k * 1.57 + .4);
      const f = blad([.24, .32, .18], [.38, .46, .27]);
      { const L = [[0, 0, .6, .22]]; for (let k = 0; k < (fin ? 6 : 4); k++) { const a = k * 6.283 / (fin ? 6 : 4), rr = .22; L.push([Math.cos(a) * rr, Math.sin(a) * rr, .45 + .12 * (k % 2), .2]); } krone(L, f, 1, .85, 'blad', 3); }
    } else if (art === 'seljeEnkel') {
      klump(0, 0, .45, .4, blad([.25, .33, .19], [.36, .44, .26]), 1, .75);
    } else if (art === 'einer') {
      // smal, mørk søyle med ujevn kant
      const g = new THREE.CylinderGeometry(.08, .19, .82, fin ? 8 : 6, 3, false), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = .82 + .3 * Math.abs(Math.sin(i * 2.3 + p.getY(i) * 9)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      g.computeVertexNormals(); g.translate(0, .46, 0); g.rotateX(Math.PI / 2);
      legg(g, (a, b, z) => { const n = .5 + .5 * Math.sin(a * 53 + b * 31 + z * 23); return [.07 + .05 * z + .02 * n, .14 + .07 * z + .03 * n, .1 + .03 * z]; });
      const t = new THREE.ConeGeometry(.08, .16, fin ? 8 : 6, 1, true); t.translate(0, .95, 0); t.rotateX(Math.PI / 2); legg(t, () => [.13, .22, .14]);
    } else if (art === 'einerEnkel') {
      const g = new THREE.ConeGeometry(.17, 1, 5, 1, true); g.translate(0, .5, 0); g.rotateX(Math.PI / 2); legg(g, z => [.1, .18, .12]);
    }
    const geo = TreDeler.samle(deler);
    geo.userData.treslag = art;
    return (GEO[art] = geo);
  }

  // ---------- vind og årstid i trærne (felles uniformer, oppdateres hver ramme) ----------
  const U = { uTid: { value: 0 }, uHostV: { value: 0 }, uNakenV: { value: 0 }, uSnoGrV: { value: 1900 }, uH0V: { value: 0 } };
  const glf = v => (Number.isInteger(v) ? v + '.0' : String(v));
  function treMateriale(art, enkel) {
    const T = V.TRESLAG[art], m = new THREE.MeshLambertMaterial({ vertexColors: true }), vind = enkel ? 0 : art === 'einer' ? .01 : art === 'furu' ? .02 : .035;
    const høst = T.høst ? `vec3(${T.høst.map(glf).join(', ')})` : '';
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U, Vind3d.U());
      sh.vertexShader = Vind3d.DEKL + 'uniform float uTid;\nuniform float uH0V;\nvarying float vTOpp;\nvarying float vTMoh;\nvarying float vTFro;\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vTOpp = objectNormal.z; vTMoh = instanceMatrix[3].z + uH0V; vTFro = fract(sin(instanceMatrix[3].x * 12.9898 + instanceMatrix[3].y * 78.233) * 43758.5453);`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        float vh = max(0.0, transformed.z), fx = instanceMatrix[3].x, fy = instanceMatrix[3].y;
        transformed.x += sin(uVindT * 1.3 + fx * 0.05 + fy * 0.07) * ${glf(vind)} * uVindK * vh * vh; transformed.y += cos(uVindT * 1.1 + fx * 0.06) * ${glf(vind * .6)} * uVindK * vh * vh;`)
        .replace('#include <project_vertex>', Vind3d.prosjekt(vind ? 1 : .4));
      sh.fragmentShader = 'uniform float uHostV;\nuniform float uNakenV;\nuniform float uSnoGrV;\nvarying float vTOpp;\nvarying float vTMoh;\nvarying float vTFro;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float blad = step(diffuseColor.r + 0.015, diffuseColor.g);
        float tSno = smoothstep(uSnoGrV - 60.0, uSnoGrV + 60.0, vTMoh) * smoothstep(-0.1, 0.6, vTOpp);
        ${T.løv ? `diffuseColor.rgb = mix(diffuseColor.rgb, ${høst} * (0.8 + 0.3 * vTFro), uHostV * (0.6 + 0.35 * vTFro) * blad);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.4, 0.36, 0.32), uNakenV * 0.88 * blad);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.93, 0.96), tSno * uNakenV * 0.5);
        #ifdef USE_ALPHAMAP
        if (uNakenV > 0.5 && vUv.x < 0.5 && vUv.y > 0.5 && fract(sin(dot(floor(vUv * 46.0), vec2(12.9898, 78.233))) * 43758.5453) > 0.22) discard;
        #endif` : `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.92, 0.95), tSno * 0.72);`}`);
    };
    m.customProgramCacheKey = () => 'vegetasjon|' + art + '|' + (enkel ? 1 : 0);
    return m;
  }

  // ---------- sett3d: instansene med detaljnivå ----------
  // Matrisene og fargene for de nye treslagene (18. nov, hakk: ca. 23 ms i selve byttet i Bergen). Generator: lages i forbered3d-kroken
  // (u.treslagKlar, yield for hvert 1024. tre), og sett3d lager dem i ett når de mangler – de samme tallene.
  function* treslagMatriser(u) {
    const d = new THREE.Object3D(), ut = {};
    for (const art of NYE) {
      const data = u.trær[art], n = data ? data.length / 5 : 0; if (!n) continue;
      const M = new Float32Array(n * 16), C = new Float32Array(n * 3), skjev = art === 'fjellbjørk' ? .35 : art === 'selje' ? .15 : .08;
      for (let k = 0; k < n; k++) { if ((k & 1023) === 1023) yield; const x = data[k * 5], y = data[k * 5 + 1], z = data[k * 5 + 2], h = data[k * 5 + 3], v = data[k * 5 + 4], b = h * (.85 + .3 * ((v * 13.7) % 1));
        d.position.set(x, y, z - (art === 'einer' ? .1 : .25)); d.scale.set(b, b, h); d.rotation.set((v - .5) * skjev, ((v * 7.3) % 1 - .5) * skjev, v * 6.283); d.updateMatrix();
        d.matrix.toArray(M, k * 16); const f = .84 + v * .32; C[k * 3] = f * (.96 + v * .08); C[k * 3 + 1] = f; C[k * 3 + 2] = f * (1.04 - v * .08); }
      ut[art] = { data, M, C }; yield;
    }
    return ut;
  }
  if (KROKER.forbered3d) KROKER.forbered3d.push(async u => { u.treslagKlar = u.trær ? await kjørAsynk(treslagMatriser(u)) : null; });
  KROKER.sett3d.push((u, R) => {
    const klar = u.treslagKlar; u.treslagKlar = null;
    if (!u.trær) return;
    // (de forberedte gjelder bare så lenge listene er de samme – en krok som har endret u.trær etterpå, får dem laget på nytt)
    const ferdig = klar && NYE.every(a => !klar[a] || klar[a].data === u.trær[a]) && NYE.every(a => klar[a] || !(u.trær[a] && u.trær[a].length)) ? klar : kjørRett(treslagMatriser(u));
    for (const art of NYE) {
      if (!ferdig[art]) continue; const { data, M, C } = ferdig[art], n = data.length / 5;
      const lag = (geo, enkel) => { const m = new THREE.InstancedMesh(geo, TreDeler.materiale(treMateriale(art, enkel), geo), n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        m.count = 0; m.frustumCulled = false; m.userData.treslag = art; if (!enkel) TreDeler.skygge(m); R.scene.add(m); R.treMesh.push(m); return m; };
      // små treslag (einer, rogn, fjellbjørk, selje) med alle detaljene bare nær kameraet (lodTrær leser G2)
      const G2 = ['einer', 'rogn', 'fjellbjørk', 'selje'].includes(art) ? (mob() ? 80 : 130) ** 2 : undefined;
      R.treLOD.push({ n, M, C, data, G2, nær: lag(lagGeo(art), false), fjern: lag(lagGeo(art + 'Enkel'), true) });
    }
    R.lodVed = null; U.uH0V.value = u.h0; vekstSenter = null;
  });

  // ---------- blomster, bregner og siv nær kameraet ----------
  const TEX = {};
  function tekstur(type) {
    if (TEX[type]) return TEX[type];
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); let f = 31 + type.length * 7; const rnd = () => (f = (f * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    if (type === 'blomst') {
      // stilker i mørkt grønt (farges ikke) og hvite blomsterhoder (får blomstens farge i skyggeleggeren)
      for (let i = 0; i < 4; i++) { const x = 12 + i * 13 + rnd() * 6, top = 6 + rnd() * 22;
        g.strokeStyle = 'rgb(58,92,40)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + (rnd() - .5) * 8, 40, x + (rnd() - .5) * 6, top + 5); g.stroke();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x, top + 4, 4.5 + rnd() * 2.5, 0, 6.283); g.fill(); g.fillStyle = 'rgb(235,190,60)'; g.beginPath(); g.arc(x, top + 4, 1.4, 0, 6.283); g.fill(); }
    } else if (type === 'bregne') {
      // et bregneblad: midtribbe med småblad på hver side, bøyd ut mot toppen
      for (let s = 0; s < 3; s++) { const x0 = 18 + s * 14; g.strokeStyle = 'rgb(170,215,120)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0 + 4, 64); g.quadraticCurveTo(x0, 30, x0 + (s - 1) * 10, 4); g.stroke();
        for (let t = .12; t < .95; t += .07) { const y = 64 - t * 60, x = x0 + 4 - 4 * t + (s - 1) * 10 * t * t, l = 9 * (1 - t * .7);
          g.strokeStyle = `rgb(${150 + rnd() * 40 | 0},${205 + rnd() * 40 | 0},${100 + rnd() * 30 | 0})`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l, y - 3); g.moveTo(x, y); g.lineTo(x + l, y - 3); g.stroke(); } }
    } else {
      // siv: smale strå, noen med brun dunkolle
      c.width = c.height = 128; g.lineCap = 'round';
      for (let i = 0; i < 30; i++) { const x = 10 + rnd() * 108, h = 66 + rnd() * 58, b = (rnd() - .5) * 26; g.strokeStyle = `rgb(${175 + rnd() * 45 | 0},${200 + rnd() * 40 | 0},${135 + rnd() * 35 | 0})`; g.lineWidth = 1.3 + rnd() * 1.4;
        g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + b * .2, 128 - h * .6, x + b, 128 - h); g.stroke();
        if (i % 9 === 0) { g.fillStyle = 'rgb(96,66,42)'; g.fillRect(x + b - 1.8, 128 - h, 3.6, 11); } }
    }
    return (TEX[type] = new THREE.CanvasTexture(c));
  }
  // kryssede firkanter (2 eller 3 plan), foten i 0, høyde 1
  function kryss(plan) {
    const pos = [], uv = [], idx = [];
    for (let p = 0; p < plan; p++) { const a = p * Math.PI / plan, cx = Math.cos(a) * .5, cy = Math.sin(a) * .5, o = pos.length / 3;
      pos.push(-cx, -cy, 0, cx, cy, 0, cx, cy, 1, -cx, -cy, 1); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setIndex(idx); return g;
  }
  // Her kan en blomst, bregne eller sivtust stå: ikke i vann eller bekk, ikke i vegbanen eller på fortauet (vegmasken u.påVeg og i
  // tillegg nøyaktig avstand til vegene, u.vegNær), ikke i jernbanesporet (u.påBane fra bane3d.js) og ikke inntil husveggene (12. nov: blomster på fortauet og
  // helt inn til veggene, bregner mellom svillene).
  function fri(u, x, y) {
    // ikke inne i leirens egne bygg (spill/interior3d.js)
    if (window.Interior3d && Interior3d.iLeirbygg(x, y)) return false;
    if (iVann(u, x, y) || (u.vegNær && u.vegNær(x, y, .3)) || (u.påVeg && u.påVeg(x, y)) || (u.påBane && u.påBane(x, y))) return false;
    if (u.hus && u.hus.omriss && typeof nærHus === 'function' && nærHus(u, x, y)) return false;
    // (runde 15) ikke blomster, bregner eller busker på fotballbaner og andre anlegg (spill/anleggfri.js)
    if (u.påAnlegg && u.påAnlegg(x, y)) return false;
    // (runde 5) også hus som er lagt inn etter at utsnittet ble bygget (prøvehus, leirens bygg, byggesettets vegger): R3.hindre
    const R = r3(); if (R && R.hindre && typeof hindring3d === 'function' && hindring3d(x, y, R.hindre)) return false;
    return !iLeir(u, x, y);
  }
  // Leirens bygg (alle, også telt, tanker og bygg under arbeid – Interior3d.iLeirbygg har bare dem med interiør): fotavtrykkene fra
  // Leir.hjørner som mangekanter i utsnittets meter, med 0,4 m margin, lest på nytt høyst hvert sekund. (Runde 5: gresset vokste opp
  // gjennom lagerteltet i leiren.)
  let leirP = [], leirLest = 0, leirU = null;
  function leirFot(u) {
    const nå = performance.now(); if (u === leirU && nå - leirLest < 1000) return leirP; leirU = u; leirLest = nå; leirP = [];
    const L = window.LeirSpill && LeirSpill.tilstand ? LeirSpill.tilstand() : null, LB = window.Leir; if (!L || !L.bygg || !LB || !LB.hjørner) return leirP;
    for (const b of L.bygg) { const B = LB.BYGG[b.type]; if (!B || B.linje || !B.fot) continue;
      const P = LB.hjørner(b).map(([x, y]) => [x - u.cx, y - u.cy]); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < -u.S || x0 > u.S || y1 < -u.S || y0 > u.S) continue; leirP.push({ P, bb: [x0 - .4, y0 - .4, x1 + .4, y1 + .4] }); }
    return leirP;
  }
  function iLeir(u, x, y) {
    for (const { P, bb } of leirFot(u)) { if (x < bb[0] || x > bb[2] || y < bb[1] || y > bb[3]) continue;
      let inn = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inn = !inn; }
      if (inn) return true;
      // (margin: nær en kant)
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)); if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < .4) return true; } }
    return false;
  }
  // LEIREN SETT FRA LUFTA (runde 14, kritiker I: «leiren er nesten bare trær, brakka er en grå klump, navnene står i skogen»): når
  // utsnittet bygges, tas trær, busker og steiner bort innen LEIR_RYDD.kant m fra hvert av leirens bygg og innen LEIR_RYDD.midt m fra
  // midten av leiren (leir-visning.js rydder bare 5 m og 30 m), så leiren ligger i en lysning. Claudes forslag (meter).
  const LEIR_RYDD = { kant: 14, midt: 42 };
  function leirLysning(u) {
    const sp = window.OppstartSpill && OppstartSpill.tilstand ? OppstartSpill.tilstand() : null, L = sp && sp.leir; if (!L || L.x == null) return null;
    const lx = L.x - u.cx, ly = L.y - u.cy; if (Math.abs(lx) > u.S + 200 || Math.abs(ly) > u.S + 200) return null;
    const bb = leirFot(u).map(f => [f.bb[0] - LEIR_RYDD.kant, f.bb[1] - LEIR_RYDD.kant, f.bb[2] + LEIR_RYDD.kant, f.bb[3] + LEIR_RYDD.kant]);
    return (x, y) => Math.hypot(x - lx, y - ly) < LEIR_RYDD.midt || bb.some(b => x > b[0] && x < b[2] && y > b[1] && y < b[3]);
  }
  KROKER.bygg3d.push(async u => {
    leirLest = 0; const inni = leirLysning(u); if (!inni) return;
    const sil = d => { if (!d || !d.length) return d; const ut = []; for (let k = 0; k < d.length; k += 5) if (!inni(d[k], d[k + 1])) for (let q = 0; q < 5; q++) ut.push(d[k + q]); return ut.length === d.length ? d : new Float32Array(ut); };
    if (u.trær) for (const k in u.trær) u.trær[k] = sil(u.trær[k]);
    if (u.smått) { if (u.smått.stein) u.smått.stein = sil(u.smått.stein); if (u.smått.busk) u.smått.busk = sil(u.smått.busk); }
  });
  // Et lite merke for hindringene (antall ting i R3.hindre): endres det – et hus er lagt til eller tatt bort –, settes plantene og
  // gresset rundt kameraet på nytt (ellers sto de til du hadde gått 12 m). Leses høyst hvert 0,7 s.
  let hindreMerke = -1, hindreLest = 0;
  function hindreEndret(R) {
    const nå = performance.now(); if (nå - hindreLest < 700 || !R.hindre) return false; hindreLest = nå;
    let n = 0; for (const l of R.hindre.values()) n += l.length;
    const L = window.LeirSpill && LeirSpill.tilstand ? LeirSpill.tilstand() : null; if (L && L.bygg) n += L.bygg.length * 100003;
    leirLest = 0;
    const endret = hindreMerke >= 0 && n !== hindreMerke; hindreMerke = n; return endret;
  }
  let vekst = null, vekstSenter = null, vekstNøkkel = '';
  function lagVekst(R) {
    const lag = (type, plan, maks) => {
      const mat = new THREE.MeshLambertMaterial({ map: tekstur(type), alphaTest: .45, side: THREE.DoubleSide });
      // (runde 10) begge sider får forsidens lys (forsideLys i index.html): baksiden var mørk som en flate som vender ned
      const fs = sh => { if (typeof forsideLys === 'function') forsideLys(sh); };
      // blomstene: bare de lyse blomsterhodene får blomstens farge, stilkene beholder sitt grønne
      if (type === 'blomst') { mat.onBeforeCompile = sh => { fs(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#ifdef USE_COLOR
        diffuseColor.rgb *= mix(vec3(1.0), vColor, step(0.55, min(diffuseColor.r, diffuseColor.b)));
        #endif`); }; mat.customProgramCacheKey = () => 'blomst-forside'; }
      else { mat.onBeforeCompile = fs; mat.customProgramCacheKey = () => 'vekst-forside'; }
      const m = new THREE.InstancedMesh(kryss(plan), mat, maks); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maks * 3), 3);
      m.count = 0; m.frustumCulled = false; m.userData.vekst = type; R.scene.add(m); return m; };
    return { blomst: lag('blomst', 2, mob() ? 2200 : 6000), bregne: lag('bregne', 3, mob() ? 260 : 700), siv: lag('siv', 2, mob() ? 600 : 1600) };
  }
  // (29. nov, ut12-hakk3d – brukeren: «spillet er litt hakkete») plantene rundt deg settes i biter som gresset (gressG i index.html):
  // 18 000 forsøk i ett strekk tok 60–90 ms i ett bilde hver 12. meter du gikk. Nå regnes de i en generator (vekstG) ca. VEKST_MS ms per
  // bilde inn i egne tallrekker, og de gamle plantene står til de nye er klare. Samme regning og samme tilfeldighet i samme rekkefølge.
  // På en svært treg maskin (over VEKST_TREG ms per bilde i snitt – programvare-grafikk og testene) regnes alt i ett strekk som før.
  // Claudes forslag (ms).
  const VEKST_MS = 4, VEKST_TREG = 120;
  let vekstJobb = null;
  function oppdaterVekst(R) {
    const u = R.ut, K = u && u.vegKart; if (!K) return;
    const nær = R.fot || R.bane.avst < 110 || !!(window.Vegetasjon3d && Vegetasjon3d.tving), c = R.cam.position;
    if (!vekst || vekst.blomst.parent !== R.scene) { vekst = lagVekst(R); vekstJobb = null; }
    const VR = window.VAER || { årstid: 'sommer', høst: 0, snøgrense: 1900 }, å = VR.årstid || 'sommer', bakke = hoyde3d(u.cx + c.x, u.cy + c.y);
    const synlig = nær && å !== 'vinter' && bakke < VR.snøgrense && (!window.KVAL || KVAL.p.blomster);
    for (const m of Object.values(vekst)) m.visible = synlig;
    if (!synlig) { vekstJobb = null; return; }
    // en jobb for et annet utsnitt eller etter en nullstilling (vekstSenter = null) begynner på nytt
    if (vekstJobb && (vekstJobb.u !== u || vekstJobb.v !== vekst || vekstSenter === null)) vekstJobb = null;
    if (vekstJobb) { vekstBit(R); return; }
    const nøkkel = å + '|' + (R.fot ? 1 : 0);
    if (vekstSenter && nøkkel === vekstNøkkel && Math.hypot(c.x - vekstSenter[0], c.y - vekstSenter[1]) < 12) return;
    vekstSenter = [c.x, c.y]; vekstNøkkel = nøkkel;
    vekstJobb = { u, v: vekst, it: vekstG(R, u, K, c.x, c.y, VR, å) }; vekstBit(R);
  }
  function vekstBit(R) {
    const J = vekstJobb, H = window.Hakk3d, treg = H && H.biter != null ? !H.biter : (R.rammeSnitt || 16) > VEKST_TREG, slutt = performance.now() + (H && H.vekstMs != null ? H.vekstMs : VEKST_MS);
    while (!J.it.next().done) if (!treg && performance.now() > slutt) return;
    if (vekstJobb === J) vekstJobb = null;
  }
  function* vekstG(R, u, K, cx, cy, VR, å) {
    const v = vekst, c = { x: cx, y: cy };
    const RAD = R.fot ? 45 : 70, d = new THREE.Object3D(), W = K.W, bl = V.blomstring(å), høst = å === 'høst', tg = V.tregrense(u.cy, u.cx);
    let f = (Math.floor(c.x) * 73856093 ^ Math.floor(c.y) * 19349663) >>> 0; const rnd = () => (f = (f * 1664525 + 1013904223) >>> 0) / 4294967296;
    // midlertidige tallrekker per type (legges inn i nettene når alt er regnet)
    const T = {}; for (const [type, m] of Object.entries(v)) T[type] = m.userData.tmp || (m.userData.tmp = { M: new Float32Array(m.instanceMatrix.count * 16), C: new Float32Array(m.instanceMatrix.count * 3) });
    const n = { blomst: 0, bregne: 0, siv: 0 }, STED = [null, 'eng', 'hei', 'skog', 'veikant'];
    const sett = (type, x, y, s, h, farge, moh) => { const m = v[type]; if (n[type] >= m.instanceMatrix.count || !fri(u, x, y)) return;
      d.position.set(x, y, (moh - u.h0) * R.EX - .04); d.rotation.set(0, 0, rnd() * 3.14); d.scale.set(s, s, h); d.updateMatrix();
      d.matrix.toArray(T[type].M, n[type] * 16); T[type].C[n[type] * 3] = farge[0]; T[type].C[n[type] * 3 + 1] = farge[1]; T[type].C[n[type] * 3 + 2] = farge[2]; n[type]++; };
    const forsøk = v.blomst.instanceMatrix.count * 3;
    for (let t = 0; t < forsøk; t++) {
      if ((t & 63) === 63) yield;
      const a = rnd() * 6.283, rr = RAD * Math.pow(rnd(), .7), x = c.x + Math.cos(a) * rr, y = c.y + Math.sin(a) * rr;
      const i = Math.floor((x + u.S) / (2 * u.S) * W), j = Math.floor((u.S - y) / (2 * u.S) * W); if (i < 0 || j < 0 || i >= W || j >= W) continue;
      const k = j * W + i, st = K.sted[k], r = rnd();
      // høyden over havet mot tregrensen: glisnere oppover i fjellet, og ingenting i ura høyt oppe (Vegetasjon.vekst)
      const moh = hoyde3d(x + u.cx, y + u.cy), rel = moh / tg, vk = V.vekst(rel);
      if (K.nærVann[k] && r < .5 && vk > .5) {
        // siv i vannkanten: på land, men med vann innen 3 m
        if (!iVann(u, x, y) && (iVann(u, x + 3, y) || iVann(u, x - 3, y) || iVann(u, x, y + 3) || iVann(u, x, y - 3))) { const l = .85 + rnd() * .3;
          sett('siv', x, y, .7 + rnd() * .5, .9 + rnd() * .7, høst ? [.78 * l, .66 * l, .4 * l] : [.55 * l, .66 * l, .38 * l], moh); continue; }
      }
      if (!st || !vk) continue;
      if (st === 3) { if (r < .14) { const l = .7 + rnd() * .3; sett('bregne', x, y, .5 + rnd() * .5, .35 + rnd() * .4, høst ? [.68 * l, .48 * l, .26 * l] : [.46 * l, .64 * l, .34 * l], moh); continue; } }
      // (runde 15) på dyrket mark (beite og slåtteeng – spill/bakkefarge.js) er det eng med flere blomster, ikke hei
      const dyrk = window.Bakkefarge && Bakkefarge.verdi ? Bakkefarge.verdi(u, x, y) : 0;
      const sted = dyrk > .5 && (st === 1 || st === 2) ? 'eng' : V.stedIHøyden(STED[st], rel);
      if (rnd() > V.STEDTETTHET[sted] * bl * vk * (dyrk > .5 ? 1.4 : 1)) continue;
      const art = V.blomst(sted, å, rnd()); if (!art) continue;
      const fa = V.BLOMSTER[art].farge, l = .88 + rnd() * .24, høy = art === 'geitrams' ? .7 + rnd() * .5 : art === 'røsslyng' ? .16 + rnd() * .1 : .2 + rnd() * .22;
      sett('blomst', x, y, art === 'røsslyng' ? .35 : .22 + rnd() * .12, høy * (.6 + .4 * vk), fa.map(q => Math.min(1, q * l)), moh);
    }
    if (vekst !== v || R.ut !== u) return;
    for (const [type, m] of Object.entries(v)) { const k = n[type];
      m.instanceMatrix.array.set(T[type].M.subarray(0, k * 16)); m.instanceColor.array.set(T[type].C.subarray(0, k * 3));
      m.count = k; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }

  // ---------- NÆRSKOG MENS DU GÅR (runde 8, 20. nov) ----------
  // Kritikken: «3D-lia ved leiren var en glatt, gul flate med bregner og ingen trær, selv om leirvalget og 2D sa skog: mye». Utsnittet
  // du så ovenfra var for stort til trær (trær3d bare når utsnittet er høyst 4200 m), og når du trykker Gå, bygges et mindre utsnitt
  // med trær – på en treg maskin tok det over ett minutt, og så lenge sto du i en tom li (gresset og lyngtuene rundt kameraet kommer
  // straks, så det så ut som bregner på en bar flate). Nå settes trærne rundt deg med en gang når utsnittet ikke har egne trær: samme
  // 5 m-gitter og samme regel som trær3d og 2D-kartet (treVed, TRE_TETT, treIHøyden), så det er de samme trærne som kommer med det nye
  // utsnittet. De tas bort så snart utsnittet har trær. Claudes forslag: radius (m), flytt (m før de regnes på nytt), nær (m med alle
  // greinene, enklere form lenger ute), maks antall [PC, mobil], leir (m ryddet rundt leirens midte, som leir-visning.js), høyde (m over
  // bakken kameraet høyst kan være).
  const NÆRSKOG = { radius: 240, flytt: 80, nær: 70, maks: [7000, 3000], leir: 30, høyde: 30 };
  let skog = null, skogArb = false;
  function fjernSkog(R) { if (!skog) return; for (const m of skog.mesh) { R.scene.remove(m); m.material.dispose(); if (m.dispose) m.dispose(); } skog = null; }
  async function lagSkog(R, u, cx, cy) {
    const r = NÆRSKOG.radius, X = cx + u.cx, Y = cy + u.cy, S5 = TRE_RUTE, G3 = window.hash;
    const kv = await lagVindu([X - r - 40, Y - r - 40, X + r + 40, Y + r + 40], false, 9);
    if (R.ut !== u || !R.fot) return;
    const klasse = (A, B) => { const i = Math.floor((A - kv.x0) / kv.r), j = Math.floor((kv.y0 - B) / kv.r); return i < 0 || j < 0 || i >= kv.w || j >= kv.h ? 255 : kv.K[j * kv.w + i]; };
    const sp = window.OppstartSpill && OppstartSpill.tilstand(), L = sp && sp.leir, maks = NÆRSKOG.maks[mob() ? 1 : 0];
    const ut = { granN: [], granF: [], løvN: [], løvF: [] }; let n = 0;
    for (let j = Math.floor((Y - r) / S5); j <= Math.ceil((Y + r) / S5) && n < maks; j++) {
      if (børPuste()) await pust(); if (R.ut !== u) return;
      for (let i = Math.floor((X - r) / S5); i <= Math.ceil((X + r) / S5); i++) {
        if (G3(i, j, 7) >= TRE_TETT) continue; const t = treVed(i, j, klasse); if (!t) continue;
        const x = t.X - u.cx, y = t.Y - u.cy, d = Math.hypot(x - cx, y - cy); if (d > r || Math.abs(x) >= u.S - 1 || Math.abs(y) >= u.S - 1) continue;
        if (iVann(u, x, y) || (u.påVeg && u.påVeg(x, y)) || (u.vegNær && u.vegNær(x, y, 1)) || iLeir(u, x, y) || (u.påAnlegg && u.påAnlegg(x, y))) continue;
        if (typeof nærHus === 'function' && u.hus && u.hus.omriss && nærHus(u, x, y)) continue;
        if (L && Math.hypot(t.X - L.x, t.Y - L.y) < NÆRSKOG.leir) continue;
        const moh = hoyde3d(t.X, t.Y, u); if (!treIHøyden(t.d, moh)) continue;
        const fjell = Math.max(0, Math.min(1, (moh - 900) / 250)), h = (1 - fjell * .55) * (8 + t.d * 12), z = (moh - u.h0) * R3.EX;
        const gran = t.k === 1 && G3(i, j, 5) >= .15 && moh < 880, nær = d < NÆRSKOG.nær;
        (gran ? (nær ? ut.granN : ut.granF) : (nær ? ut.løvN : ut.løvF)).push(x, y, z, h, t.d); n++;
      } }
    if (R.ut !== u || !R.fot) return;
    fjernSkog(R); const mesh = [];
    for (const [data, smal, navn, slag] of [[ut.granN, .3, 'gran', 'gran'], [ut.granF, .3, 'granEnkel', 'gran'], [ut.løvN, .5, 'løv', 'løv'], [ut.løvF, .5, 'løvEnkel', 'løv']]) {
      const k = data.length / 5; if (!k) continue;
      const geo = treGeo(navn), { M, C } = kjørRett(treMatriser(new Float32Array(data), smal, null, false));
      const m = new THREE.InstancedMesh(geo, TreDeler.materiale(new THREE.MeshLambertMaterial({ vertexColors: true }), geo), k);
      m.instanceMatrix.array.set(M); m.instanceMatrix.needsUpdate = true; m.instanceColor = new THREE.InstancedBufferAttribute(C, 3);
      m.frustumCulled = false; m.userData.nærskog = true; m.userData.treslag = slag; R.scene.add(m); mesh.push(m);
      if (window.VaerSpill && VaerSpill.treVær) VaerSpill.treVær(m, slag);
    }
    skog = { mesh, u, x: cx, y: cy, n };
  }
  KROKER.sett3d.push((u, R) => fjernSkog(R));
  KROKER.ramme3d.push(R => {
    const u = R.ut; if (!u || !window.THREE) return;
    const harTrær = !!u.trær && Object.values(u.trær).some(d => d && d.length);
    // bare nede ved bakken (ikke i helikopteret – der ville det stått en ring av skog under deg i et utsnitt uten trær)
    const c = R.cam.position, over = R.fot ? c.z - (hoyde3d(u.cx + c.x, u.cy + c.y, u) - u.h0) * R3.EX : Infinity;
    if (!R.fot || harTrær || !VIS.traer || over > NÆRSKOG.høyde) { if (skog) fjernSkog(R); return; }
    if (skogArb || (skog && skog.u === u && Math.hypot(c.x - skog.x, c.y - skog.y) < NÆRSKOG.flytt)) return;
    skogArb = true; lagSkog(R, u, c.x, c.y).catch(e => console.warn('nærskog:', e)).finally(() => { skogArb = false; });
  });

  // ---------- hver ramme ----------
  KROKER.ramme3d.push(R => {
    if (!R.ut) return;
    const VR = window.VAER; U.uTid.value = performance.now() / 1000;
    U.uHostV.value = VR ? VR.høst : 0; U.uNakenV.value = VR && VR.årstid === 'vinter' ? 1 : 0; U.uSnoGrV.value = VR ? VR.snøgrense : 1900;
    if (hindreEndret(R)) { vekstSenter = null; R.gressSenter = null; if (typeof gress3d === 'function') gress3d(); }
    oppdaterVekst(R);
  });

  // for testene (sjekk.js) og for å se etter: hvilke treslag som står i scenen og et utvalg av plantene
  window.Vegetasjon3d = {
    // vegRuteAsynk(veger): som Vegetasjon.vegRute, i biter (vakta lys sammenligner svarene)
    vegRuteAsynk,
    // vannAvstandG(u): avstanden til vann som generator (runde 9; vakta lys: i biter = i ett strekk)
    vannAvstandG,
    treslag: () => { const R = r3(); const s = new Set(); if (R && R.treMesh) for (const m of R.treMesh) { const g = m.geometry, a = m.userData.treslag || (g === TREGEO.gran || g === TREGEO.granEnkel ? 'gran' : g === TREGEO['løv'] || g === TREGEO['løvEnkel'] ? 'løv' : null); if (a && m.count > 0) s.add(a); } return [...s]; },
    antall: () => { const R = r3(), u = R && R.ut; if (!u || !u.trær) return {}; return Object.fromEntries(Object.entries(u.trær).map(([k, v]) => [k, v.length / 5])); },
    // utvalg: [x, y, art] for trær (alle slag) og planter (blomster, bregner, siv) slik de står i scenen nå
    utvalg: (maks = 3000) => { const R = r3(), u = R && R.ut, ut = []; if (!u) return ut;
      for (const [art, d] of Object.entries(u.trær || {})) for (let k = 0, steg = Math.max(1, Math.floor(d.length / 5 / (maks / 10))); k < d.length / 5; k += steg) ut.push([d[k * 5], d[k * 5 + 1], art]);
      if (vekst) { const M = new THREE.Matrix4(), p = new THREE.Vector3(); for (const [type, m] of Object.entries(vekst)) for (let k = 0; k < m.count; k += Math.max(1, Math.floor(m.count / 300))) { m.getMatrixAt(k, M); p.setFromMatrixPosition(M); ut.push([p.x, p.y, type]); } }
      return ut; },
    iVann: (x, y) => { const R = r3(); return !!(R && R.ut && iVann(R.ut, x, y)); },
    // plantene rundt kameraet nå: [x, y, slag] for alle – vakten i sjekk.js teller dem på veg/fortau, i sporet, inntil hus og på asfalt
    planter: () => { const ut = []; if (!vekst) return ut; const M = new THREE.Matrix4(), p = new THREE.Vector3();
      for (const [type, m] of Object.entries(vekst)) if (m.visible) for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, M); p.setFromMatrixPosition(M); ut.push([p.x, p.y, type]); }
      return ut; },
    fri: (x, y) => { const R = r3(); return !!(R && R.ut && fri(R.ut, x, y)); },
    // (runde 5) inne i et av leirens bygg (gress3d i index.html spør også her)
    iLeir: (x, y) => { const R = r3(); return !!(R && R.ut && iLeir(R.ut, x, y)); },
    // (runde 8) trærne som står rundt deg mens et utsnitt uten trær vises: { n, x, y } eller null
    // (29. nov, ut12-hakk3d) sant mens plantene rundt deg regnes i biter (vakta ut12-hakk3d)
    vekstJobb: () => !!vekstJobb,
    // (vakta) tving = true: plantene settes rundt kameraet også fra lufta; nyVekst() begynner på nytt der kameraet er
    tving: false, nyVekst: () => { vekstSenter = null; },
    nærskog: () => (skog ? { n: skog.n, x: Math.round(skog.x), y: Math.round(skog.y) } : null), NÆRSKOG, LEIR_RYDD,
    leirLysning: (x, y) => { const R = r3(), f = R && R.ut && leirLysning(R.ut); return !!(f && f(x, y)); },
  };
})();
