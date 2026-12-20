/* Riksbrudd – oljeterminaler og prosessanlegg på land i 3D (20. des 2026, modellista nr. 199; brukeren: «lag enda flere 3D-modeller»).
 * Anleggene på land i dataene fra Sokkeldirektoratet (INFRA.olje, type 3 – Kårstø, Sture, Mongstad, Kollsnes, Nyhamna, Tjeldbergodden,
 * Melkøya) var bare vanlige hus langs et rutenett av veger: det som gjør et slikt anlegg til et anlegg (prosesstårn, tanker, rørgater og
 * fakkel) er ikke bygg i kartet. Rundt hvert anlegg som er i drift og prosesserer, settes det ut enheter på de ledige tomtene:
 * prosesstårn med rørgate, store lagertanker i ringmur, kuletanker for gass, rørgater med luftkjølere, og ett fakkeltårn med flamme
 * (lyser om natta) litt for seg selv. Tomtene ligger i et rutenett som står fast i kartet (samme sted hver gang), og en enhet settes bare
 * der det er ledig (ikke i hus, på veg, spor, vann, parkering eller i bratt terreng) – enhetene dreies etter nærmeste veg.
 * Reglene øverst er uten DOM (pipeline/fliser/test_terminal3d.js). Visningen: ett instansnett per slag (KROKER.bygg3d, sett3d og
 * ramme3d, bare når S ≤ 2200). Trær, busker og steiner ryddes der enhetene står; tankene stopper deg når du går (R3.hindre).
 * Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { radius: 520, rute: 48, fri: 19, maks: 40, maksFall: 2.6, minst: 3, slå: 600, fakkelFra: .55, fakkelHøyde: 68,
    andel: [['kolonner', .3], ['tank', .26], ['kuler', .16], ['rør', .12]] };
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // Anleggene som får utstyr: på land (type 3), i drift, og med prosessering eller gasskraft. Flere navn på samme sted (Kårstø, Naturkraft,
  // Rogass …) er ett anlegg. olje = INFRA.olje ([{ e: { navn, type, fase, funksjon }, deler: [[x, y]], bb }]). Gir [{ navn: [...], x, y }].
  function steder(olje) {
    const ut = [];
    for (const o of olje || []) { const e = o && o.e; if (!e || e.type !== 3 || String(e.fase || '').toLowerCase() !== 'in service') continue;
      if (!/processing|power plant/i.test(String(e.funksjon || ''))) continue;
      const p = o.deler && o.deler[0], x = p ? +p[0] : o.bb ? +o.bb[0] : NaN, y = p ? +p[1] : o.bb ? +o.bb[1] : NaN; if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const navn = String(e.navn || '').trim(), s = ut.find(q => Math.hypot(q.x - x, q.y - y) < REGLER.slå);
      if (s) { if (navn && !s.navn.includes(navn)) s.navn.push(navn); } else ut.push({ navn: navn ? [navn] : [], x, y }); }
    return ut;
  }
  // Enhetene rundt et anlegg. sted = { x, y } i kartets meter; fri(X, Y, r) sier om en tomt med radius r er ledig (kartets meter).
  // Tomtene er rutene i et rutenett på REGLER.rute meter som står fast i kartet; slaget følger en hash av ruta, og noen ruter står tomme.
  // Fakkelen: en ledig tomt i ytterkanten (utenfor fakkelFra av radien), bare når anlegget fikk minst REGLER.minst enheter.
  // Gir [{ type, X, Y, f }] – nærmest midten først, fakkelen sist.
  function enheter(sted, fri, o = {}) {
    const R = REGLER, q = R.rute, n = Math.ceil(R.radius / q), i0 = Math.round(sted.x / q), j0 = Math.round(sted.y / q), K = [], maks = o.maks || R.maks;
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) { const X = i * q, Y = j * q, d = Math.hypot(X - sted.x, Y - sted.y); if (d <= R.radius) K.push({ X, Y, d, i, j, h: hash(i, j, 41) }); }
    K.sort((a, b) => a.d - b.d || a.h - b.h);
    const ledig = K.filter(k => fri(k.X, k.Y, R.fri)), ytre = ledig.filter(k => k.d > R.radius * R.fakkelFra).sort((a, b) => a.h - b.h)[0] || null, ut = [];
    for (const k of ledig) { if (ut.length >= maks) break; if (k === ytre) continue; let a = 0, t = null;
      for (const [navn, andel] of R.andel) { a += andel; if (k.h < a) { t = navn; break; } }
      if (t) ut.push({ type: t, X: k.X, Y: k.Y, f: hash(k.i, k.j, 43) }); }
    if (ytre && ut.length >= R.minst) ut.push({ type: 'fakkel', X: ytre.X, Y: ytre.Y, f: hash(ytre.i, ytre.j, 43) });
    return ut;
  }
  // åttekanten rundt en tank (til hindringene når du går)
  function tankOmriss(x, y, r = 16.8) { const P = []; for (let k = 0; k < 8; k++) P.push([x + Math.cos(k * Math.PI / 4 + .39) * r, y + Math.sin(k * Math.PI / 4 + .39) * r]); return P; }

  const Terminal3d = { REGLER, hash, steder, enheter, tankOmriss, antall: () => tall, nett: () => mesh, modell: n => (typeof THREE !== 'undefined' ? lag(n) : null) };
  rot.Terminal3d = Terminal3d; if (typeof module !== 'undefined') module.exports = Terminal3d;
  let mesh = [], flammer = null, tall = { steder: 0, enheter: 0, fakler: 0 };
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  // ---------- hvor enhetene står ----------
  KROKER.bygg3d.push(async u => {
    u.terminal3d = null; if (u.S > 2200 || typeof INFRA === 'undefined' || !INFRA || !INFRA.olje) return;
    const S = steder(INFRA.olje).filter(s => Math.abs(s.x - u.cx) < u.S + REGLER.radius && Math.abs(s.y - u.cy) < u.S + REGLER.radius); if (!S.length) return;
    const park = (x, y) => { const L = rot.Parkering3d && Parkering3d.planer; if (!L) return false; for (const { P } of L) { let inne = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inne = !inne; } if (inne) return true; } return false; };
    const opptatt = (x, y) => !!((typeof nærHus === 'function' && nærHus(u, x, y)) || (u.påVeg && u.påVeg(x, y)) || (u.vegNær && u.vegNær(x, y, 1)) || (u.påBane && u.påBane(x, y)) || (typeof iVann3d === 'function' && iVann3d(u, x, y)) || (u.påAnlegg && u.påAnlegg(x, y)) || park(x, y));
    const z = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R3.EX;
    const andre = (u.industri3d && u.industri3d.plasser) || [];
    const RING = [[.5, 8], [.75, 12], [1, 16]];
    let sist = null;
    // en tomt er ledig når midten og tre ringer er fri, den ligger innenfor utsnittet, og bakken er flat nok (høyden huskes til enheten)
    const fri = (X, Y, r) => { const x = X - u.cx, y = Y - u.cy; sist = null; if (Math.abs(x) > u.S - r - 12 || Math.abs(y) > u.S - r - 12 || opptatt(x, y)) return false;
      if (andre.some(p => Math.hypot(p.x - x, p.y - y) < r + 7)) return false;
      if (!(hoyde3d(X, Y, u) > 1.2)) return false; const h0 = z(x, y); let lav = h0, høy = h0;
      for (const [d, n] of RING) for (let k = 0; k < n; k++) { const a = k * 6.2832 / n, px = x + Math.cos(a) * r * d, py = y + Math.sin(a) * r * d; if (opptatt(px, py)) return false;
        if (d === 1 && k % 2 === 0) { const h = z(px, py); if (h < lav) lav = h; if (h > høy) høy = h; if (høy - lav > REGLER.maksFall) return false; } }
      sist = { z: høy }; return true; };
    const ut = [], soner = [], høyder = new Map(), friHusk = (X, Y, r) => { const ok = fri(X, Y, r); if (ok) høyder.set(X + ',' + Y, sist.z); return ok; };
    let nSteder = 0;
    for (const s of S) { const E = enheter(s, friHusk); if (!E.length) continue; nSteder++;
      for (const e of E) { const x = e.X - u.cx, y = e.Y - u.cy, v = rot.Sperre3d && Sperre3d.vegVed && u.veger ? Sperre3d.vegVed(u.veger, x, y, 150) : null;
        ut.push({ type: e.type, x, y, z: høyder.get(e.X + ',' + e.Y), a: v ? v.r : 0, f: e.f }); soner.push([x, y, x, y, REGLER.fri + 1]); }
      if (typeof børPuste === 'function' && børPuste()) await pust(); }
    if (!ut.length) return;
    u.terminal3d = { enheter: ut, steder: nSteder };
    if (rot.Punkter3d && Punkter3d.rydd) Punkter3d.rydd(u, soner);
  });

  // ---------- modellene: z = 0 er bakken (sålen går 2,8 m ned, så ingenting svever i svakt skrånende terreng), alt innenfor 19 m ----------
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz, vri = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (vri) g.rotateZ(vri); g.translate(x, y, z + sz / 2); return farg(g, c); };
  const syl = (c, x, y, z, r, h, seg = 12, rTopp = r, åpen = false) => { const g = new THREE.CylinderGeometry(rTopp, r, h, seg, 1, åpen); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); return farg(g, c); };
  // liggende sylinder langs x (vri dreier den i planet)
  const ligg = (c, x, y, z, r, l, seg = 10, vri = 0) => { const g = new THREE.CylinderGeometry(r, r, l, seg); g.rotateZ(Math.PI / 2); if (vri) g.rotateZ(vri); g.translate(x, y, z); return farg(g, c); };
  const kule = (c, x, y, z, r, seg = 14, ring = 9) => { const g = new THREE.SphereGeometry(r, seg, ring); g.rotateX(Math.PI / 2); g.translate(x, y, z); return farg(g, c); };
  const stag = (c, a, b, t = .2) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1, g = new THREE.BoxGeometry(l, t, t);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize())));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return farg(g, c); };
  const HVIT = [.88, .88, .86], STÅL = [.66, .68, .7], MØRK = [.22, .23, .25], BET = [.6, .6, .58], GUL = [.82, .64, .14], RØD = [.72, .17, .12], GRØNN = [.24, .42, .3], RUST = [.5, .3, .2], LYS = [.78, .8, .82];
  const SÅLE = 2.8;
  const GEO = {};
  function lag(n) {
    if (GEO[n]) return GEO[n]; const L = [];
    // rørgate langs x: portaler hver 6. m, to høyder med rør
    const rørgate = (y, l, b = 2.8, h = 6.4) => {
      for (let x = -l / 2; x <= l / 2 + .01; x += 6) { L.push(fb(STÅL, x, y - b / 2, 0, .28, .28, h), fb(STÅL, x, y + b / 2, 0, .28, .28, h), fb(STÅL, x, y, 4.3, .22, b + .3, .22), fb(STÅL, x, y, h - .1, .22, b + .3, .22)); }
      const F = [LYS, GUL, STÅL, HVIT, RUST, LYS, GRØNN];
      for (let k = 0; k < 4; k++) L.push(ligg(F[k], 0, y - b / 2 + .45 + k * (b - .9) / 3, 4.3 + .22 + .2, .2 + (k % 2) * .06, l, 6));
      for (let k = 0; k < 3; k++) L.push(ligg(F[k + 4], 0, y - b / 2 + .6 + k * (b - 1.2) / 2, h + .12 + .26, .26, l, 6));
    };
    if (n === 'kolonner') { // PROSESSENHET: tre tårn med plattformer og leider, to liggende beholdere, rørgate og et lite kontrollhus
      L.push(fb(BET, 0, 0, -SÅLE, 30, 24, SÅLE + .15));
      const tårn = (x, y, r, h, c) => { L.push(syl(BET, x, y, .15, r + .5, .9, 12), syl(c, x, y, 1, r, h, 12), syl(c, x, y, h + 1, r, r * .7, 12, r * .25), fb(MØRK, x + r + .12, y, 1, .1, .55, h));
        for (let zz = 9; zz < h; zz += 9) L.push(syl(MØRK, x, y, zz, r + 1.15, .12, 12), syl(GUL, x, y, zz + .12, r + 1.15, 1, 12, r + 1.15, true));
        L.push(stag(LYS, [x, y + r, h * .7], [x, y + r + 1.2, h * .7], .32), stag(LYS, [x, y + r + 1.2, h * .7], [x, 9.4, 6.9], .32)); };
      tårn(-9, 1.5, 1.7, 37, LYS); tårn(-.5, 2.5, 2.3, 26, HVIT); tårn(8, 1.5, 1.3, 45, LYS);
      for (const x of [-7, 5]) { L.push(ligg(HVIT, x, -6.5, 3.1, 1.5, 9, 12), kule(HVIT, x - 4.5, -6.5, 3.1, 1.5, 10, 6), kule(HVIT, x + 4.5, -6.5, 3.1, 1.5, 10, 6), fb(BET, x - 2.6, -6.5, .15, .7, 2.6, 1.6), fb(BET, x + 2.6, -6.5, .15, .7, 2.6, 1.6)); }
      rørgate(9.6, 28);
      L.push(fb([.74, .72, .66], 12, -8.5, .15, 5, 4.4, 3), fb(MØRK, 12, -8.5, 3.15, 5.4, 4.8, .2), fb(MØRK, 9.48, -8.5, .15, .06, 1, 2.1));
      for (const x of [-3, 0, 3]) L.push(fb(GRØNN, x, -10.3, .15, 1.2, .7, .8), ligg(MØRK, x, -9.5, .7, .3, 1, 6, Math.PI / 2));
    } else if (n === 'tank') { // LAGERTANK: 33 m i diameter, 14 m høy, svakt kjegletak, vindringer, trapp rundt og ringmur
      L.push(syl(BET, 0, 0, -SÅLE, 18.9, SÅLE + .1, 24), syl(BET, 0, 0, .1, 18.8, 1.1, 24, 18.8, true), syl(HVIT, 0, 0, .1, 16.5, 14, 24), syl(LYS, 0, 0, 14.1, 16.5, 1.5, 24, .8));
      for (const zz of [9.6, 13.7]) L.push(syl(STÅL, 0, 0, zz, 16.68, .26, 24));
      L.push(syl(GUL, 0, 0, 14.1, 16.5, 1, 24, 16.5, true));
      for (let k = 0; k < 16; k++) { const a = -.5 + k * .075, zz = .4 + k * .86; L.push(fb(MØRK, Math.cos(a) * 17.05, Math.sin(a) * 17.05, zz, .9, 1.35, .1, a)); }
      L.push(ligg(LYS, -17.6, -3, .9, .32, 2.6, 8), fb(RØD, -18.1, -3, .5, .5, .5, .9), fb(MØRK, 0, 0, 15.6, 1.4, 1.4, .5));
    } else if (n === 'kuler') { // KULETANKER FOR GASS: to kuler på bein, trappetårn og gangbru mellom toppene
      L.push(fb(BET, 0, 0, -SÅLE, 32, 17, SÅLE + .15));
      for (const cx of [-8.2, 8.2]) { L.push(kule(HVIT, cx, 0, 9.4, 6.6), syl(MØRK, cx, 0, 15.9, 1.6, .12, 10), syl(GUL, cx, 0, 16, 1.6, .9, 10, 1.6, true), ligg(LYS, cx, -6, .7, .22, 5, 6, Math.PI / 2));
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .39; L.push(syl(STÅL, cx + Math.cos(a) * 6.1, Math.sin(a) * 6.1, .15, .26, 9.4, 6)); } }
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.push(fb(STÅL, x, y, .15, .18, .18, 16.6));
      for (let zz = 3.4; zz < 17; zz += 3.3) L.push(fb(MØRK, 0, 0, zz, 2.3, 2.3, .1));
      L.push(fb(MØRK, 0, 0, 15.9, 14, 1, .1), fb(GUL, 0, .5, 16.9, 14, .05, .05), fb(GUL, 0, -.5, 16.9, 14, .05, .05), fb(RØD, 0, -7.4, .15, 3, .5, .9));
    } else if (n === 'rør') { // RØRGATE MED LUFTKJØLERE: tre rørgater, fire kjølere med vifter oppå, pumper på bakken
      L.push(fb(BET, 0, 0, -SÅLE, 34, 15, SÅLE + .15)); rørgate(0, 30, 5.4, 7.2); rørgate(-5.4, 30, 2.4, 5.2);
      for (const x of [-10.5, -3.5, 3.5, 10.5]) { L.push(fb(STÅL, x, 0, 8.3, 6, 5.6, 1.1), fb(MØRK, x, 0, 9.4, 6.1, 5.7, .08)); for (const dx of [-1.5, 1.5]) L.push(syl(MØRK, x + dx, 0, 9.48, 1.15, .1, 10), syl(LYS, x + dx, 0, 9.58, .22, .22, 6)); }
      for (const x of [-12, -6, 0, 6, 12]) L.push(fb(GRØNN, x, 5.4, .15, 1.3, .8, .8), ligg(MØRK, x + .9, 5.4, .65, .32, .9, 6), fb(BET, x, 5.4, .15, 2.6, 1.3, .12));
    } else if (n === 'fakkel') { // FAKKELTÅRN: fagverkstårn i rødt og hvitt med fakkelrøret i midten, væskeutskiller ved foten
      const H = REGLER.fakkelHøyde, N = 8, dz = H / N, b = t => 3.3 + (.75 - 3.3) * t;
      L.push(fb(BET, 0, 0, -SÅLE, 9, 9, SÅLE + .2), syl(MØRK, 0, 0, .2, .45, H + 1.5, 8), syl(STÅL, 0, 0, H + 1.7, .8, 1.7, 8, .65));
      for (let k = 0; k < N; k++) { const z0 = .2 + k * dz, z1 = z0 + dz, b0 = b(k / N), b1 = b((k + 1) / N), c = k % 2 ? HVIT : RØD, H4 = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
        for (let q = 0; q < 4; q++) { const [sx, sy] = H4[q], [tx, ty] = H4[(q + 1) % 4];
          L.push(stag(c, [sx * b0, sy * b0, z0], [sx * b1, sy * b1, z1], .3), stag(c, [sx * b1, sy * b1, z1], [tx * b1, ty * b1, z1], .18), stag(c, [sx * b0, sy * b0, z0], [tx * b1, ty * b1, z1], .14)); } }
      L.push(ligg(HVIT, 6.2, 0, 1.6, 1.25, 5, 10, Math.PI / 2), fb(BET, 6.2, -1.6, .2, 1.8, .5, .7), fb(BET, 6.2, 1.6, .2, 1.8, .5, .7), stag(LYS, [5, 0, 1.6], [.4, 0, 1.6], .3));
    } else if (n === 'flamme') { // flammen på toppen (eget nett uten lys – lyser om natta)
      const ytre = new THREE.CylinderGeometry(.15, 1.5, 7.5, 8); ytre.rotateX(Math.PI / 2); ytre.translate(0, 0, 3.75); const indre = new THREE.CylinderGeometry(.1, .85, 4.6, 6); indre.rotateX(Math.PI / 2); indre.translate(0, 0, 2.4);
      L.push(farg(ytre, [1, .5, .1]), farg(indre, [1, .9, .45]));
    }
    return (GEO[n] = MODELLER.samle(L));
  }

  KROKER.sett3d.push((u, R) => vis(R, u.terminal3d));
  // setter enhetene A = { enheter, steder } i scenen (og tar bort dem som sto der); A = null tar bare bort
  function vis(R, A) {
    for (const m of mesh) { R.scene.remove(m); if (m.material.dispose) m.material.dispose(); } mesh = []; flammer = null; tall = { steder: 0, enheter: 0, fakler: 0 };
    if (R.hindre) for (const [k, l] of R.hindre) { const f = l.filter(q => !q.terminal); if (f.length !== l.length) { if (f.length) R.hindre.set(k, f); else R.hindre.delete(k); } }
    if (!A || !A.enheter.length || !rot.MODELLER || !MODELLER.samle) return;
    const d = new THREE.Object3D(), c = new THREE.Color(), grupper = {}; for (const e of A.enheter) (grupper[e.type] || (grupper[e.type] = [])).push(e);
    const nett = (navn, I, mat, sett) => { const m = new THREE.InstancedMesh(lag(navn), mat, I.length); I.forEach((e, k) => { sett(e); d.updateMatrix(); m.setMatrixAt(k, d.matrix); const s = navn === 'tank' ? .8 + e.f * .2 : .9 + e.f * .1, v = navn === 'tank' && e.f > .7 ? .93 : 1; m.setColorAt(k, c.setRGB(s, s * (v === 1 ? 1 : .97), s * v)); });
      m.frustumCulled = false; m.userData.kilde = 'terminal3d.js'; m.userData.terminal = navn; R.scene.add(m); mesh.push(m); return m; };
    for (const t of Object.keys(grupper)) nett(t, grupper[t], new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), e => { d.position.set(e.x, e.y, e.z); d.rotation.set(0, 0, e.type === 'tank' ? e.f * 6.283 : e.a); d.scale.set(1, 1, 1); });
    const F = grupper.fakkel || [];
    if (F.length) { flammer = nett('flamme', F, new THREE.MeshBasicMaterial({ vertexColors: true }), e => { d.position.set(e.x, e.y, e.z + REGLER.fakkelHøyde + 3.2); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); }); flammer.userData.liste = F; }
    if (R.hindre) for (const e of grupper.tank || []) { const P = tankOmriss(e.x, e.y), n = new Set(P.map(([x, y]) => Math.floor(x / 20) + ',' + Math.floor(y / 20))); n.add(Math.floor(e.x / 20) + ',' + Math.floor(e.y / 20));
      for (const k of n) { if (!R.hindre.has(k)) R.hindre.set(k, []); R.hindre.get(k).push({ P, terminal: true }); } }
    tall = { steder: A.steder || 0, enheter: A.enheter.length - F.length, fakler: F.length };
  }
  Terminal3d.vis = vis;
  // flammen blafrer og heller med vinden
  let sistT = 0;
  KROKER.ramme3d.push(R => {
    if (!flammer || !flammer.userData.liste) return; const t = performance.now() / 1000; if (t - sistT < .07) return; sistT = t;
    const d = new THREE.Object3D(), V = rot.Vind3d && Vind3d.VIND, fart = V && Number.isFinite(V.fart) ? V.fart : 3, vl = V ? Math.hypot(V.vx || 0, V.vy || 0) : 0, vx = vl > .01 ? V.vx / vl : 1, vy = vl > .01 ? V.vy / vl : 0, hell = Math.min(.9, fart * .06);
    flammer.userData.liste.forEach((e, k) => { const s = 1 + Math.sin(t * 9 + k * 2.1) * .14 + Math.sin(t * 23 + k) * .08;
      d.position.set(e.x, e.y, e.z + REGLER.fakkelHøyde + 3.2); d.rotation.set(-vy * hell, vx * hell, 0); d.scale.set(1 + (s - 1) * .5, 1 + (s - 1) * .5, s); d.updateMatrix(); flammer.setMatrixAt(k, d.matrix); });
    flammer.instanceMatrix.needsUpdate = true;
  });
})(typeof window !== 'undefined' ? window : globalThis);
