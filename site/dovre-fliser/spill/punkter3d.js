'use strict';
// (11. des 2026) Tingene i laget «punkt» i 3D (spill/punkter.js): radio-/telemaster (fagverk med antenner), vindturbiner (tårn, maskinhus og
// rotor som går rundt med vinden), bunkere (lav betongkloss, delvis i bakken) og vanntårn (søyle med tank). Fjellhyttene står alt som bygg.
// Kroker: KROKER.bygg3d (henter punktene fra hus-flisene z13), KROKER.sett3d (instansnett), KROKER.ramme3d (rotorene). THREE finnes først i 3D.
// (19. des 2026, brukeren: «lag enda flere 3D-modeller») Også campingplasser (resepsjonshytte, campingvogner og telt lagt ut rundt punktet,
// hver på sin høyde i terrenget), skytebaner (standplass med tak, skiver og kulefang 100 m unna) og gruver (portal vendt nedover lia,
// skinner med tippvogn og en steintipp) – og bunkeren er en ordentlig modell (betong med skyteskår, ståldør, jordvoller, luftepipe).
// Disse har hjørnefarger. Antall vogner/telt, avstander og mål er Claudes forslag.
(function () {
  let mesh = [], rotor = null, turbiner = [], vinkel = 0, sistT = 0;
  const MAKS = { 2: 120, 3: 60, 4: 120, 5: 60, 7: 12, 8: 12, 9: 20 };
  let sted = { camping: 0, skytebane: 0, gruve: 0 };
  KROKER.bygg3d.push(async u => {
    u.punkter3d = null; if (u.S > 4200 || typeof LAGFILER === 'undefined' || !LAGFILER || !LAGFILER.hus) return;
    const z = 13, sp = span(z), [x0, y0, x1, y1] = flisområde([u.cx - u.S, u.cy - u.S, u.cx + u.S, u.cy + u.S], z), ut = { 2: [], 3: [], 4: [], 5: [], 7: [], 8: [], 9: [] }, sett = new Set();
    const fl = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fl.push(hentFlis('hus', z, x, y).then(t => [x, y, t]).catch(() => [x, y, null]));
    for (const [x, y, t] of await Promise.all(fl)) {
      if (!t || !t.punkt) continue; const minx = G.x0 + x * sp, maxy = G.y0 - y * sp, k = sp / 4096;
      for (const o of t.punkt.obj) { const p = o.e.p; if (!ut[p] || !o.deler[0]) continue; const [a, b] = o.deler[0][0], X = minx + a * k - u.cx, Y = maxy - b * k - u.cy;
        if (Math.abs(X) > u.S - 30 || Math.abs(Y) > u.S - 30) continue; const n = p + ':' + Math.round(X) + ':' + Math.round(Y); if (sett.has(n)) continue; sett.add(n);
        if (ut[p].length / 5 >= MAKS[p]) continue;
        const zz = (hoyde3d(X + u.cx, Y + u.cy, u) - u.h0) * R3.EX, h = +o.e.h || 0, ret = ((Math.abs(Math.round(X * 7 + Y * 13)) % 628) / 100);
        ut[p].push(X, Y, zz, ret, h); } }
    u.punkter3d = { mast: new Float32Array(ut[2]), turbin: new Float32Array(ut[3]), bunker: new Float32Array(ut[4]), tårn: new Float32Array(ut[5]) };
    Object.assign(u.punkter3d, utlegg(u, ut[7], ut[8], ut[9]));
    // bunkerne står heller ikke i et tre
    for (let k = 0; k + 4 < ut[4].length; k += 5) u.punkter3d.soner.push([ut[4][k], ut[4][k + 1], ut[4][k], ut[4][k + 1], 6]);
    u.punkter3d.ryddet = rydd(u, u.punkter3d.soner);
  });
  // Legger ut det som hører til en campingplass, en skytebane og en gruve rundt punktet. Hver ting får sin egen høyde i terrenget og
  // settes ikke i vann, i hus eller der bakken ligger mer enn 4 m over/under punktet. Fast per sted (frø fra stedets plass).
  function utlegg(u, camp, bane, gruve) {
    const z3 = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R3.EX, inne = (x, y) => Math.abs(x) < u.S - 20 && Math.abs(y) < u.S - 20;
    const fri = (x, y) => inne(x, y) && !(typeof iVann3d === 'function' && iVann3d(u, x, y)) && !(typeof nærHus === 'function' && u.hus && nærHus(u, x, y)) && !(u.påVeg && u.påVeg(x, y));
    const A = { hytte: [], vogn: [], telt: [], stand: [], skiver: [], portal: [], tipp: [] };
    for (let k = 0; k + 4 < camp.length; k += 5) { const X = camp[k], Y = camp[k + 1], z = camp[k + 2], r = camp[k + 3], ca = Math.cos(r), sa = Math.sin(r);
      let f = (Math.abs(Math.round(X * 31 + Y * 17)) % 9973) + 7; const rnd = () => (f = (f * 1103515245 + 12345) >>> 0) / 4294967296;
      // resepsjonshytta: bare der det er ledig (campingplassens egne bygg i kartet står ofte akkurat i punktet) – ellers et ledig sted
      // 14–26 m unna, ellers ingen hytte (da er det alt et bygg der)
      const plass = (x, y) => fri(x, y) && [0, 1, 2, 3, 4, 5, 6, 7].every(q => fri(x + Math.cos(q * .785) * 6.5, y + Math.sin(q * .785) * 6.5));
      let hp = plass(X, Y) ? [X, Y] : null; for (let q = 0; q < 24 && !hp; q++) { const a = q / 8 * 6.283, d = q < 8 ? 16 : q < 16 ? 28 : 40, x = X + Math.cos(a) * d, y = Y + Math.sin(a) * d; if (plass(x, y) && Math.abs(z3(x, y) - z) < 3) hp = [x, y]; }
      if (hp) A.hytte.push(hp[0], hp[1], z3(hp[0], hp[1]), r, 0);
      // tre rader med plasser bak hytta: vogner i de to første, telt og vogner i den tredje
      for (let rad = 0; rad < 3; rad++) for (let i = 0; i < 6; i++) { if (rnd() < .2) continue; const lx = -22.5 + i * 9 + (rnd() - .5) * 2, ly = 14 + rad * 12 + (rnd() - .5) * 2, x = X + lx * ca - ly * sa, y = Y + lx * sa + ly * ca;
        if (!fri(x, y)) continue; const zz = z3(x, y); if (Math.abs(zz - z) > 4) continue;
        if (rad === 2 && rnd() < .6) A.telt.push(x, y, zz, r + rnd() * 6.283, Math.floor(rnd() * 5)); else A.vogn.push(x, y, zz, r + Math.PI / 2 + (rnd() - .5) * .3 + (rnd() < .5 ? Math.PI : 0), Math.floor(rnd() * 4)); } }
    for (let k = 0; k + 4 < bane.length; k += 5) { const X = bane[k], Y = bane[k + 1], z = bane[k + 2]; let r = bane[k + 3];
      // skyteretningen er ikke kjent fra kartet: av tolv retninger velges den med færrest hus, veger og vann i skytefeltet (den faste
      // retningen for stedet prøves først)
      let færrest = Infinity; for (let q = 0; q < 12; q++) { const a = bane[k + 3] + q / 12 * 6.283; let n = 0; for (let d = 12; d <= 108; d += 8) if (!fri(X + Math.cos(a) * d, Y + Math.sin(a) * d)) n++; if (n < færrest) { færrest = n; r = a; } }
      A.stand.push(X, Y, z, r, 0);
      // skivene 100 m unna i skyteretningen (50 m hvis det ikke er plass)
      for (const d of [100, 50]) { const x = X + Math.cos(r) * d, y = Y + Math.sin(r) * d; if (!fri(x, y)) continue; A.skiver.push(x, y, z3(x, y), r, d); break; } }
    for (let k = 0; k + 4 < gruve.length; k += 5) { const X = gruve[k], Y = gruve[k + 1], z = gruve[k + 2];
      // portalen vender dit bakken faller mest (laveste punkt på en ring 14 m ut)
      let best = 0, lav = Infinity; for (let q = 0; q < 12; q++) { const a = q / 12 * 6.283, h = z3(X + Math.cos(a) * 14, Y + Math.sin(a) * 14); if (h < lav) { lav = h; best = a; } }
      A.portal.push(X, Y, z, best, 0);
      // steintippen (ca. 7 m i radius) ved siden av sporet – bare der hele haugen får plass uten å ligge inntil hus, veg eller vann
      const romslig = (x, y) => fri(x, y) && [0, 1, 2, 3, 4, 5].every(q => fri(x + Math.cos(q * 1.047) * 8, y + Math.sin(q * 1.047) * 8));
      for (const [fram, side] of [[18, 7], [18, -7], [26, 9], [26, -9], [34, 0]]) { const tx = X + Math.cos(best) * fram - Math.sin(best) * side, ty = Y + Math.sin(best) * fram + Math.cos(best) * side;
        if (romslig(tx, ty)) { A.tipp.push(tx, ty, z3(tx, ty), best + .4, 0); break; } } }
    const ut = {}; for (const n of Object.keys(A)) ut[n] = new Float32Array(A[n]);
    // RYDDING: trær, busker og steiner fjernes der tingene står, og i skytefeltet mellom standplassen og skivene
    const soner = [], sirkel = (d, r) => { for (let k = 0; k + 4 < d.length; k += 5) soner.push([d[k], d[k + 1], d[k], d[k + 1], r]); };
    sirkel(A.hytte, 9); sirkel(A.vogn, 5); sirkel(A.telt, 3.5); sirkel(A.stand, 11); sirkel(A.skiver, 16); sirkel(A.tipp, 9);
    for (let k = 0; k + 4 < A.stand.length; k += 5) { const sk = [...Array(A.skiver.length / 5).keys()].map(i => i * 5).find(i => Math.hypot(A.skiver[i] - A.stand[k], A.skiver[i + 1] - A.stand[k + 1]) < 120);
      if (sk !== undefined) soner.push([A.stand[k], A.stand[k + 1], A.skiver[sk], A.skiver[sk + 1], 9]); }
    for (let k = 0; k + 4 < A.portal.length; k += 5) soner.push([A.portal[k], A.portal[k + 1], A.portal[k] + Math.cos(A.portal[k + 3]) * 14, A.portal[k + 1] + Math.sin(A.portal[k + 3]) * 14, 4]);
    ut.soner = soner; return ut;
  }
  // er (x, y) i en ryddesone? sonene er linjestykker med en halv bredde: [ax, ay, bx, by, r]
  function iSone(soner, x, y) { for (const [ax, ay, bx, by, r] of soner) { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < r) return true; } return false; }
  function rydd(u, soner) { if (!soner.length) return 0; let n = 0;
    const rens = d => { if (!d || !d.length || d.length % 5) return d; const ny = []; for (let k = 0; k < d.length; k += 5) { if (iSone(soner, d[k], d[k + 1])) { n++; continue; } for (let q = 0; q < 5; q++) ny.push(d[k + q]); } return ny.length === d.length ? d : new Float32Array(ny); };
    if (u.trær) for (const a of Object.keys(u.trær)) { const d = u.trær[a]; if (d && (Array.isArray(d) || ArrayBuffer.isView(d))) u.trær[a] = rens(d); }
    if (u.smått) { if (u.smått.busk) u.smått.busk = rens(u.smått.busk); if (u.smått.stein) u.smått.stein = rens(u.smått.stein); }
    return n; }

  const boks = (x, y, z, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z + sz / 2); return g; };
  const sylinder = (x, y, z, r0, r1, h, n = 10) => { const g = new THREE.CylinderGeometry(r1, r0, h, n); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); return g; };
  // en stav (sylinder) fra a til b
  function stav(a, b, r) { const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length(), g = new THREE.CylinderGeometry(r, r, L, 4);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; }
  // fagverksmast med høyden 1 (skaleres i z): fire bein som smalner, stag hver tiende del, antenneplater øverst
  function mastGeo() {
    const L = [], b0 = .5, b1 = .12, n = 12;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) L.push(stav([sx * b0, sy * b0, 0], [sx * b1, sy * b1, 1], .016));
    for (let i = 1; i <= n; i++) { const t = i / (n + 1), w = (b0 + (b1 - b0) * t) * 2; L.push(boks(0, -w / 2, t, w, .012, .008), boks(0, w / 2, t, w, .012, .008), boks(-w / 2, 0, t, .012, w, .008), boks(w / 2, 0, t, .012, w, .008)); }
    L.push(boks(0, 0, 1, .02, .02, .08), boks(.13, 0, .9, .02, .12, .05), boks(-.13, 0, .9, .02, .12, .05), boks(0, .13, .84, .12, .02, .05));
    return samle(L);
  }
  // ---- modeller med hjørnefarger (19. des) ----
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz, rz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(0, 0, sz / 2); if (rz) g.rotateZ(rz); g.translate(x, y, z); return farg(g, c); };
  const fs = (c, x, y, z, r0, r1, h, n = 10) => farg(sylinder(x, y, z, r0, r1, h, n), c);
  // avrundet boks når Kjoretoy3d.form finnes (ellers en vanlig boks)
  const rb = (L, c, x, y, z, sx, sy, sz, r, valg) => { const F = window.Kjoretoy3d && Kjoretoy3d.form; if (F) F.rundBoks(L, x, y, z, sx, sy, sz, r, c, valg); else L.push(fb(c, x, y, z, sx, sy, sz)); };
  // en haug (halv kule, strukket): jordvoll, kulefang, steintipp
  const haug = (c, x, y, z, rx, ry, rz, seg = 10) => { const g = new THREE.SphereGeometry(1, seg, Math.max(3, seg >> 1), 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(Math.PI / 2); g.scale(rx, ry, rz); g.translate(x, y, z); return farg(g, c); };
  // saltak: to skrå flater og to gavltrekanter (mønet langs x), lengde l, bredde b, raften i z0, mønet h over
  function saltak(c, x, y, z0, l, b, h) { const a = l / 2, w = b / 2, P = [-a, -w, 0, a, -w, 0, a, 0, h, -a, -w, 0, a, 0, h, -a, 0, h, -a, w, 0, -a, 0, h, a, 0, h, -a, w, 0, a, 0, h, a, w, 0, a, -w, 0, a, w, 0, a, 0, h, -a, w, 0, -a, -w, 0, -a, 0, h];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); g.translate(x, y, z0); return farg(g, c); }
  const flett = L => { const ut = L.flat(Infinity).filter(Boolean).map(g => (g.index ? g.toNonIndexed() : g)); if (window.MODELLER && MODELLER.samle) return MODELLER.samle(ut);
    const n = ut.reduce((a, g) => a + g.attributes.position.count, 0), p = new Float32Array(n * 3), no = new Float32Array(n * 3), c = new Float32Array(n * 3); let o = 0;
    for (const g of ut) { p.set(g.attributes.position.array, o * 3); no.set(g.attributes.normal.array, o * 3); c.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const BET = [.56, .56, .53], BET2 = [.44, .44, .42], MØRK = [.06, .06, .06], STÅL = [.3, .32, .32], JORD = [.34, .37, .24], TRE = [.42, .3, .2], TRE2 = [.55, .42, .28], TAK = [.2, .2, .21], GLASS = [.2, .26, .32], HVIT = [.92, .91, .86], RUST = [.42, .24, .14], STEIN = [.45, .44, .42];
  // BUNKER: betongkasse halvveis i bakken med takplate, skyteskår foran, ståldør og trappegrop bak, jordvoller langs sidene, luftepipe
  function bunkerGeo() { const L = [fb(BET, 0, 0, -.9, 6, 4, 2.2), fb(BET2, 0, 0, 1.3, 6.5, 4.5, .28), fb(MØRK, 2.96, 0, .62, .1, 2.4, .24), fb(BET2, 3.05, 0, .9, .16, 2.8, .1), fb(BET2, 3.05, 0, .5, .16, 2.8, .1),
      fb(STÅL, -3.01, .6, -.5, .06, .9, 1.7), fb(BET2, -3.6, .6, -.6, 1.2, 1.3, .12), fb(BET, -3.6, -.1, -.6, 1.2, .14, 1.3), fb(BET, -3.6, 1.3, -.6, 1.2, .14, 1.3),
      fs(STÅL, -1.6, -1.2, 1.5, .09, .09, .7, 8), fs(STÅL, -1.6, -1.2, 2.2, .16, .16, .08, 8), haug(JORD, 0, 2.6, -.2, 3.6, 1.6, 1.5), haug(JORD, 0, -2.6, -.2, 3.6, 1.6, 1.5)];
    return flett(L); }
  // CAMPINGVOGN (5,2 m): avrundet hvit kasse med stripe, vinduer, dør, takluke, hjul, drag med støttehjul
  function vognGeo() { const L = []; rb(L, HVIT, 0, 0, .55, 5.2, 2.2, 1.95, .3, { fin: true });
    for (const s of [-1, 1]) { L.push(fb(GLASS, .9, s * 1.105, 1.45, 1.3, .03, .6), fb(GLASS, -1.3, s * 1.105, 1.45, .8, .03, .6), fb([.25, .42, .6], 0, s * 1.108, 1.05, 4.6, .02, .16)); }
    for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(.33, .33, .2, 10); g.translate(-.3, s * .98, .33); L.push(farg(g, MØRK)); }
    L.push(fb(GLASS, 2.6, 0, 1.4, .03, 1.5, .65), fb(GLASS, -2.6, 0, 1.5, .03, 1.2, .5), fb([.8, .79, .74], -.2, -1.108, .62, .62, .03, 1.7), fb(BET2, .4, 0, 2.5, .6, .6, .08),
      fb(STÅL, 3.2, 0, .5, 1.3, .1, .1), fs(STÅL, 3.5, 0, 0, .05, .05, .5, 6), fb(BET2, 2.75, 0, .62, .3, .9, .5));
    return flett(L); }
  // TELT (ca. 3 × 2 m): mønetelt med lav vegg, åpning i gavlen – hvitt, får fargen sin som instansfarge
  function teltGeo() { const H = [1, 1, 1]; return flett([saltak(H, 0, 0, .25, 2.9, 2.0, 1.15), fb(H, 0, .98, 0, 2.9, .03, .26), fb(H, 0, -.98, 0, 2.9, .03, .26), fb([.25, .25, .25], 1.452, 0, .0, .02, .7, 1.0), fb([.6, .6, .6], 0, 0, 0, 3.0, 2.1, .03)]); }
  // RESEPSJONSHYTTE (7 × 4,5 m): rødmalt hytte med saltak, dør, vinduer, veranda, skilt på stolpe og en benk
  function hytteGeo() { const R2 = [.5, .19, .14], LIST = [.93, .92, .88];
    return flett([fb(BET2, 0, 0, 0, 7.1, 4.6, .3), fb(R2, 0, 0, .3, 7, 4.5, 2.5), saltak(TAK, 0, 0, 2.8, 7.7, 5.3, 1.5),
      fb(LIST, 1.2, -2.26, .3, 1.0, .04, 2.05), fb(TRE, 1.2, -2.29, .34, .86, .03, 1.95), fb(GLASS, -1.4, -2.26, 1.3, 1.3, .04, 1.0), fb(LIST, -1.4, -2.28, 1.26, 1.4, .02, .06), fb(GLASS, 3.51, 0, 1.3, .04, 1.2, 1.0), fb(GLASS, -3.51, 0, 1.3, .04, 1.2, 1.0),
      fb(TRE2, .4, -3.1, .2, 5.0, 1.6, .12), fb(TRE2, -1.9, -3.8, .3, .1, .1, 1.0), fb(TRE2, 2.7, -3.8, .3, .1, .1, 1.0), fb(TRE2, .4, -3.8, 1.2, 4.8, .08, .08),
      fb(TRE, 5.2, -3.0, 0, .12, .12, 2.6), fb(HVIT, 5.2, -3.08, 1.8, 1.5, .06, .7), fb([.15, .3, .5], 5.2, -3.12, 2.1, 1.3, .02, .22),
      fb(TRE2, -3.0, -3.0, .42, 1.6, .4, .06), fb(TRE, -3.6, -3.0, 0, .08, .36, .42), fb(TRE, -2.4, -3.0, 0, .08, .36, .42), fs(BET2, 2.2, 1.0, 4.0, .22, .22, .9, 6)]); }
  // STANDPLASS (14 × 4 m): plattform, bakvegg, pulttak på stolper mot skivene (+x), skytebenk, nummerskilt
  function standGeo() { const L = [fb(BET2, 0, 0, 0, 4.2, 14.2, .2), fb(TRE, -1.95, 0, .2, .12, 14, 2.5), fb(TRE2, .3, 0, .2, .5, 13.6, .75)];
    for (let q = -3; q <= 3; q++) { L.push(fb(TRE, 1.9, q * 2.25, .2, .14, .14, 2.05), fb(HVIT, .56, q * 2.25, .5, .02, .3, .3)); }
    for (const s of [-1, 1]) L.push(fb(TRE, 0, s * 7, .2, 4.0, .12, 2.3));
    const t = new THREE.BoxGeometry(4.9, 14.8, .12); t.rotateY(.11); t.translate(.1, 0, 2.62); L.push(farg(t, TAK));
    return flett(L); }
  // SKIVER OG KULEFANG: sju skiver (hvite med svart blink) på en ramme, nummertavler over, jordvoll bak (+x) og lave sidevoller
  function skiveGeo() { const L = [haug(JORD, 6, 0, -.3, 4.5, 12, 4.2, 12), fb(TRE, 0, 0, 0, .12, 15, .35), fb(TRE, 0, 0, 1.75, .1, 15, .1)];
    for (let q = -3; q <= 3; q++) { const y = q * 2.1; L.push(fb(TRE, 0, y - .5, 0, .08, .08, 1.8), fb(TRE, 0, y + .5, 0, .08, .08, 1.8), fb(HVIT, -.06, y, .55, .04, .9, .9), fb(MØRK, -.09, y, .82, .02, .36, .36), fb([.85, .7, .1], -.06, y, 1.9, .04, .5, .3)); }
    for (const s of [-1, 1]) L.push(haug(JORD, 2, s * 9.5, -.2, 5, 1.6, 1.6, 8));
    return flett(L); }
  // GRUVEPORTAL: tømret ramme med mørk åpning, støttemurer, skinner 12 m ut (+x) med sviller, tippvogn på skinnene, lykt over åpningen
  function portalGeo() { const L = [fb(MØRK, -.5, 0, 0, .8, 2.3, 2.3), fb(TRE, .0, 1.3, 0, .36, .36, 2.6), fb(TRE, .0, -1.3, 0, .36, .36, 2.6), fb(TRE, .0, 0, 2.5, .4, 3.4, .36), fb(TRE2, .12, 0, 2.86, .5, 3.0, .12),
      fb(STEIN, -.4, 2.6, 0, 1.2, 2.2, 1.9, .25), fb(STEIN, -.4, -2.6, 0, 1.2, 2.2, 1.9, -.25), fb(STEIN, -1.2, 0, 2.4, 1.6, 4.2, .9), fb([.9, .8, .4], .22, 0, 2.2, .06, .2, .16)];
    for (const s of [-1, 1]) L.push(fb(STÅL, 6, s * .38, .1, 12.4, .07, .1)); for (let q = 0; q < 13; q++) L.push(fb(TRE, .3 + q * .95, 0, .02, .2, 1.3, .09));
    // tippvogna: kar som vider seg ut oppover, understell og fire hjul
    const kar = new THREE.CylinderGeometry(.75, .45, .8, 4, 1).toNonIndexed(); kar.rotateY(Math.PI / 4); kar.rotateX(Math.PI / 2); kar.scale(1.5, 1, 1); kar.translate(7.2, 0, .85); L.push(farg(kar, RUST));
    L.push(fb(STÅL, 7.2, 0, .32, 1.7, .7, .14), fb(STEIN, 7.2, 0, 1.2, 1.2, .7, .16));
    for (const [x, s] of [[6.7, 1], [6.7, -1], [7.7, 1], [7.7, -1]]) { const g = new THREE.CylinderGeometry(.2, .2, .08, 8); g.translate(x, s * .38, .3); L.push(farg(g, MØRK)); }
    return flett(L); }
  // STEINTIPP: en kantete haug gråstein med en mindre ved siden av
  function tippGeo() { return flett([haug(STEIN, 0, 0, -.3, 7, 5, 3, 7), haug([.38, .37, .36], 4.5, 2.5, -.2, 3.5, 3, 1.6, 6), haug([.5, .49, .46], -3, -2.5, -.2, 2.5, 2.2, 1.1, 5)]); }
  const TELTF = [[.85, .45, .12], [.2, .45, .3], [.2, .35, .6], [.75, .7, .3], [.6, .15, .15]];

  KROKER.sett3d.push((u, R) => {
    for (const m of mesh) { R.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } mesh = []; rotor = null; turbiner = [];
    const A = u.punkter3d; if (!A) return;
    const d = new THREE.Object3D();
    const lag = (geo, farge, data, f) => { const n = data.length / 5; if (!n) { geo.dispose(); return null; } const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: farge }), n);
      for (let k = 0; k < n; k++) { f(d, data[k * 5], data[k * 5 + 1], data[k * 5 + 2], data[k * 5 + 3], data[k * 5 + 4]); d.updateMatrix(); m.setMatrixAt(k, d.matrix); }
      m.frustumCulled = false; m.userData.kilde = 'punkter3d.js'; R.scene.add(m); mesh.push(m); return m; };
    // master: høyden fra dataene (15–120 m), ellers 40 m; bredden følger høyden
    lag(mastGeo(), 0xb8bcc2, A.mast, (o, x, y, z, r, h) => { const H = Math.max(15, Math.min(120, h || 40)); o.position.set(x, y, z); o.rotation.set(0, 0, r); o.scale.set(H * .12, H * .12, H); });
    // vindturbiner: navet 0,62 av totalhøyden (ellers 80 m nav), tårnet smalner, maskinhuset peker mot vinden
    const vind = window.Vind3d && Vind3d.VIND ? Vind3d.VIND.retning || 0 : 0;
    lag(samle([sylinder(0, 0, 0, .042, .024, 1, 14), boks(-.02, 0, .985, .12, .045, .045)]), 0xe8e8e4, A.turbin, (o, x, y, z, r, h) => { const H = Math.max(40, Math.min(140, h ? h * .62 : 80)); o.position.set(x, y, z); o.rotation.set(0, 0, vind); o.scale.set(H, H, H);
      turbiner.push({ x: x + Math.cos(vind) * .055 * H, y: y + Math.sin(vind) * .055 * H, z: z + H * 1.007, H }); });
    if (turbiner.length) {
      const bl = []; for (let i = 0; i < 3; i++) { const g = boks(0, 0, .02, .015, .05, .5); g.rotateX(i * 2.094); bl.push(g); } bl.push(sylinder(0, 0, -.03, .03, .03, .06, 10).rotateY(Math.PI / 2));
      rotor = new THREE.InstancedMesh(samle(bl), new THREE.MeshLambertMaterial({ color: 0xf2f2ee }), turbiner.length); rotor.frustumCulled = false; rotor.userData.kilde = 'punkter3d.js'; rotor.userData.vind = vind;
      R.scene.add(rotor); mesh.push(rotor); snu(0); }
    // (19. des) modeller med hjørnefarger: bunker, campingplass, skytebane og gruve. farger = instansfarge per ting (stripe på vogna, teltduken)
    const c = new THREE.Color();
    const lagF = (geo, data, farger) => { const n = data ? data.length / 5 : 0; if (!n) { geo.dispose(); return null; } const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), n);
      for (let k = 0; k < n; k++) { d.position.set(data[k * 5], data[k * 5 + 1], data[k * 5 + 2]); d.rotation.set(0, 0, data[k * 5 + 3]); d.scale.set(1, 1, 1); d.updateMatrix(); m.setMatrixAt(k, d.matrix);
        if (farger) m.setColorAt(k, c.setRGB(...farger[(data[k * 5 + 4] | 0) % farger.length])); }
      m.frustumCulled = false; m.userData.kilde = 'punkter3d.js'; R.scene.add(m); mesh.push(m); return m; };
    lagF(bunkerGeo(), A.bunker);
    lagF(hytteGeo(), A.hytte); lagF(vognGeo(), A.vogn); lagF(teltGeo(), A.telt, TELTF);
    lagF(standGeo(), A.stand); lagF(skiveGeo(), A.skiver); lagF(portalGeo(), A.portal); lagF(tippGeo(), A.tipp);
    sted = { camping: A.hytte ? A.hytte.length / 5 : 0, vogner: A.vogn ? A.vogn.length / 5 : 0, telt: A.telt ? A.telt.length / 5 : 0, skytebane: A.stand ? A.stand.length / 5 : 0, skiver: A.skiver ? A.skiver.length / 5 : 0, gruve: A.portal ? A.portal.length / 5 : 0, tipp: A.tipp ? A.tipp.length / 5 : 0 };
    // vanntårn: søyle og tank (22 m)
    lag(samle([sylinder(0, 0, 0, 1.6, 1.2, 15, 12), sylinder(0, 0, 15, 5.5, 6.5, 6, 16), sylinder(0, 0, 21, 6.5, 1, 1.6, 16)]), 0xc9c4b8, A.tårn, (o, x, y, z) => { o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); });
  });
  // rotorene: ca. 14 omdreininger i minuttet i frisk vind, stille i vindstille (Vind3d.VIND.fart m/s)
  function snu(a) {
    if (!rotor) return; const o = new THREE.Object3D(), r = rotor.userData.vind;
    for (let k = 0; k < turbiner.length; k++) { const t = turbiner[k]; o.position.set(t.x, t.y, t.z); o.rotation.set(0, 0, 0); o.rotateZ(r); o.rotateX(a + k * .7); o.scale.set(t.H, t.H, t.H); o.updateMatrix(); rotor.setMatrixAt(k, o.matrix); }
    rotor.instanceMatrix.needsUpdate = true;
  }
  KROKER.ramme3d.push(() => { if (!rotor) return; const t = performance.now() / 1000, dt = Math.min(.2, t - (sistT || t)); sistT = t;
    const v = window.Vind3d && Vind3d.VIND ? Vind3d.VIND.fart || 0 : 6; vinkel += dt * Math.min(1.6, Math.max(0, (v - 2) * .18)); snu(vinkel); });
  window.Punkter3d = { antall: () => mesh.reduce((s, m) => s + (m.count || 0), 0), turbiner: () => turbiner.length, vinkel: () => vinkel, steder: () => Object.assign({}, sted), utlegg, iSone, rydd,
    // modellene (for testsiden og vakta): navn -> geometri
    modeller: () => ({ bunker: bunkerGeo(), campingvogn: vognGeo(), telt: teltGeo(), resepsjon: hytteGeo(), standplass: standGeo(), skiver: skiveGeo(), gruveportal: portalGeo(), steintipp: tippGeo() }) };
})();
