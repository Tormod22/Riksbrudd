/* Riksbrudd – båtene dine som ordentlige 3D-modeller (19. des 2026, brukeren: «lag enda flere 3D-modeller»; docs/modeller-liste.md
 * nr. 137 RIB-båt og 140 lekter).
 *
 * Båtene spilleren kjøper og bruker (spill/sjo.js: småbåt, sjark, lekter med slepebåt, forsyningsbåten og ferja du tar) var kasser med
 * hjørnefarger i spill/sjo-visning.js. Her har de skrog med baug, spring og kimming (skrog() – tverrsnitt langs båten), dekk og overbygg:
 *   småbåt  – 7 m RIB: grå pongtonger, styrekonsoll med bøyle, påhengsmotor
 *   sjark   – 11 m fiskebåt: hvitt skrog med stripe, styrehus akter, mast med bom, garnhaler, fiskekasser
 *   lekter  – 30 m: flat lekter med lav karm og pullerter, og en liten slepebåt som skyver akter
 *   frakt   – 26 m forsyningsbåt: mørkt skrog, lasteluker, kran forut, hus med bru og skorstein akter
 *   ferje   – ruteferja (Infra3d.ferjeGeo) når den finnes, ellers en enkel bilferje
 * Baugen peker mot +y, vannlinja ligger i z = 0, midten i origo (som de gamle modellene). Ett nett med hjørnefarger per type.
 * Reglene (målene) er uten THREE: Bater3d.MÅL, Bater3d.tverrsnitt – pipeline/fliser/test_bater3d.js. Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  // lengde, bredde, fribord (dekket over vannet) og dypgang per type
  const MÅL = { småbåt: { L: 7, B: 2.6, F: .55, T: .35 }, sjark: { L: 11, B: 3.6, F: 1.0, T: .9 }, lekter: { L: 30, B: 8, F: 1.1, T: .8 }, frakt: { L: 26, B: 6.4, F: 1.6, T: 1.6 }, ferje: { L: 70, B: 14, F: 2.2, T: 2 } };
  // Tverrsnittet ved t (−1 akter … 1 i baugen): { y, b (halv bredde), dekk (høyde), kjøl (dyp, negativ), kim (halv bredde ved kimmingen) }
  // baug = hvor spiss baugen er (0 = butt som en lekter, 1 = spiss), spring = hvor mye dekket løfter seg forut
  function tverrsnitt(M, t, baug = 1, spring = .3) {
    const f = t > .15 ? Math.max(.05, 1 - Math.pow((t - .15) / .85, 1.7) * (.25 + .7 * baug)) : .9 + .1 * Math.min(1, (t + 1) / .5);
    const b = M.B / 2 * f, løft = t > 0 ? t * t : 0;
    return { y: t * M.L / 2, b, dekk: M.F * (1 + spring * løft), kjøl: -M.T * (1 - .75 * Math.pow(Math.max(0, t), 3) * baug) * (t < -.8 ? .7 : 1), kim: b * (.78 - .2 * løft * baug) };
  }
  const api = { MÅL, tverrsnitt, typer: Object.keys(MÅL) };
  rot.Bater3d = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  const GEO = {};
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz, vri = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (vri) g.rotateZ(vri); g.translate(x, y, z + sz / 2); return farg(g, c); };
  const syl = (c, x, y, z, r, h, seg = 10, rTopp = r) => { const g = new THREE.CylinderGeometry(rTopp, r, h, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); return farg(g, c); };
  const HVIT = [.9, .9, .87], MØRK = [.16, .17, .19], GRÅ = [.5, .52, .54], DEKK = [.56, .5, .4], BUNN = [.36, .13, .1], GLASS = [.14, .2, .26], ORANSJE = [.85, .4, .1], STÅL = [.62, .64, .66], TRE = [.5, .38, .24], GUL = [.8, .66, .16];
  // SKROG: n tverrsnitt fra akter til baug; sider (over kimmingen i skrogfargen, under i bunnstoffet), dekk og akterspeil
  function skrog(M, farge, valg = {}) {
    const n = valg.n || 12, P = [], C = [], S = [], dekkF = valg.dekk || DEKK, list = valg.list || farge, baug = valg.baug === undefined ? 1 : valg.baug, spring = valg.spring === undefined ? .3 : valg.spring;
    for (let i = 0; i <= n; i++) S.push(tverrsnitt(M, -1 + 2 * i / n, baug, spring));
    const tri = (a, b, c, f) => { for (const p of [a, b, c]) { P.push(...p); C.push(...f); } }, fir = (a, b, c, d, f) => { tri(a, b, c, f); tri(a, c, d, f); };
    for (let i = 0; i < n; i++) { const a = S[i], b = S[i + 1];
      for (const sg of [-1, 1]) {
        // skroget over vannlinja i to felt (lista øverst), og bunnen under
        const g0 = [sg * a.b, a.y, a.dekk], g1 = [sg * b.b, b.y, b.dekk], l0 = [sg * a.b, a.y, a.dekk - .16], l1 = [sg * b.b, b.y, b.dekk - .16], v0 = [sg * a.kim, a.y, -.05], v1 = [sg * b.kim, b.y, -.05], k0 = [0, a.y, a.kjøl], k1 = [0, b.y, b.kjøl];
        fir(g0, g1, l1, l0, list); fir(l0, l1, v1, v0, farge); fir(v0, v1, k1, k0, BUNN); }
      fir([-a.b, a.y, a.dekk], [a.b, a.y, a.dekk], [b.b, b.y, b.dekk], [-b.b, b.y, b.dekk], dekkF); }
    const a = S[0]; fir([-a.b, a.y, a.dekk], [a.b, a.y, a.dekk], [a.kim, a.y, -.05], [-a.kim, a.y, -.05], farge); tri([-a.kim, a.y, -.05], [a.kim, a.y, -.05], [0, a.y, a.kjøl], BUNN);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
  }
  // rekke langs dekkskanten (stolper og en list) fra t0 til t1
  function rekke(L, M, t0, t1, h, c, spring = .3) { const n = Math.max(2, Math.round((t1 - t0) * M.L / 2 / 1.6)), S = [];
    for (let i = 0; i <= n; i++) S.push(tverrsnitt(M, t0 + (t1 - t0) * i / n, 1, spring));
    for (const s of S) for (const sg of [-1, 1]) L.push(fb(c, sg * (s.b - .08), s.y, s.dekk, .05, .05, h));
    for (let i = 0; i < n; i++) { const a = S[i], b = S[i + 1];
      for (const sg of [-1, 1]) { const dx = sg * (b.b - a.b), dy = b.y - a.y, l = Math.hypot(dx, dy), g = new THREE.BoxGeometry(.04, l, .04); g.rotateZ(-Math.atan2(dx, dy)); g.translate(sg * ((a.b + b.b) / 2 - .08), (a.y + b.y) / 2, (a.dekk + b.dekk) / 2 + h); L.push(farg(g, c)); } } }
  const hus = (L, c, x, y, z, sx, sy, sz, tak = MØRK) => { L.push(fb(c, x, y, z, sx, sy, sz), fb(tak, x, y, z + sz, sx + .16, sy + .16, .07));
    // vindusbånd rundt
    L.push(fb(GLASS, x, y + sy / 2 + .005, z + sz * .52, sx * .86, .02, sz * .3), fb(GLASS, x, y - sy / 2 - .005, z + sz * .52, sx * .7, .02, sz * .3), fb(GLASS, x + sx / 2 + .005, y, z + sz * .52, .02, sy * .8, sz * .3), fb(GLASS, x - sx / 2 - .005, y, z + sz * .52, .02, sy * .8, sz * .3)); };
  function lag(type) {
    if (GEO[type]) return GEO[type]; const M = MÅL[type] || MÅL.sjark, L = [], F = rot.Kjoretoy3d && Kjoretoy3d.form, hl = M.L / 2;
    if (type === 'småbåt') {
      L.push(skrog(M, GRÅ, { dekk: [.3, .31, .32], list: MØRK, spring: .2, n: 10 }));
      // pongtongene (rør langs ripa) og baugrøret
      for (const sg of [-1, 1]) { if (F && F.rundBoks) F.rundBoks(L, sg * 1.12, -.5, .28, .5, 5.2, .46, .22, [.2, .21, .22]); else L.push(fb([.2, .21, .22], sg * 1.12, -.5, .28, .5, 5.2, .46)); }
      for (const sg of [-1, 1]) { const g = new THREE.BoxGeometry(.46, 1.9, .44); g.rotateZ(sg * .5); g.translate(sg * .62, 2.7, .58); L.push(farg(g, [.2, .21, .22])); }
      // styrekonsoll med vindskjerm og ratt, sete, bøyle med lanterne, påhengsmotor og bensintank
      L.push(fb(HVIT, 0, .3, .52, .8, .6, .75), fb(GLASS, 0, .58, 1.27, .74, .03, .34), fb(MØRK, 0, .05, 1.1, .3, .06, .3), fb([.22, .22, .24], 0, -.75, .52, .9, .5, .5), fb(MØRK, 0, -1.02, .9, .9, .08, .42));
      for (const sg of [-1, 1]) L.push(fb(STÅL, sg * .85, -2.3, .5, .06, .06, 1.5)); L.push(fb(STÅL, 0, -2.3, 2.0, 1.76, .06, .06), fb(HVIT, 0, -2.3, 2.06, .12, .12, .1));
      L.push(fb(MØRK, 0, -3.62, .15, .42, .5, 1.0), fb([.75, .75, .76], 0, -3.62, 1.15, .46, .56, .28), fb(MØRK, 0, -3.7, -.45, .08, .3, .6), fb([.6, .12, .1], -.6, -2.7, .52, .4, .5, .3)); }
    else if (type === 'sjark') {
      L.push(skrog(M, HVIT, { list: [.12, .3, .42], spring: .45 }));
      rekke(L, M, -.95, .9, .55, STÅL, .45);
      // styrehuset akter (med dør), mast med bom og lanterne, garnhaler forut, luke og fiskekasser, redningsflåte på taket
      hus(L, HVIT, 0, -2.6, 1.0, 2.2, 2.4, 2.0, [.12, .3, .42]); L.push(fb(MØRK, 1.11, -3.1, 1.05, .02, .6, 1.6), fb(ORANSJE, .4, -2.9, 3.07, .7, .9, .3));
      L.push(syl(STÅL, 0, -1.2, 3.07, .06, 2.6, 6), fb(STÅL, 0, -.2, 3.9, .06, 2.2, .06), fb(HVIT, 0, -1.2, 5.6, .1, .1, .12), fb(STÅL, 0, -1.2, 4.9, .9, .04, .04));
      L.push(syl(GUL, 1.25, 1.2, 1.05, .28, .25, 10), syl(MØRK, 1.25, 1.2, 1.3, .12, .5, 8), fb([.3, .32, .34], 0, .8, 1.02, 1.5, 1.6, .22));
      for (let i = 0; i < 4; i++) L.push(fb(i % 2 ? [.2, .42, .6] : [.75, .2, .15], -.9 + (i % 2) * .62, 2.3 + Math.floor(i / 2) * .62, 1.12, .56, .56, .32));
      L.push(fb(TRE, 0, 4.2, 1.34, .12, 1.5, .1), fb(MØRK, 0, -5.2, .2, .1, .5, .9)); }
    else if (type === 'lekter') {
      // lekteren: butt baug med skrå forkant, lav karm rundt, pullerter og kjørerampe forut
      const Ml = { L: 21, B: M.B, F: M.F, T: M.T }, g = skrog(Ml, [.24, .26, .28], { baug: 0, spring: .12, dekk: [.4, .4, .4], list: [.75, .6, .12], n: 8 }); g.translate(0, 4.5, 0); L.push(g);
      for (const sg of [-1, 1]) L.push(fb([.3, .31, .33], sg * 3.75, 3.6, 1.1, .14, 17.5, .6));
      for (const y of [-3.5, 2, 7.5, 12.5]) for (const sg of [-1, 1]) L.push(syl(MØRK, sg * 3.3, y, 1.12, .12, .4, 8), fb(MØRK, sg * 3.3, y, 1.44, .34, .1, .08));
      const r = new THREE.BoxGeometry(5.2, 3.2, .14); r.rotateX(.5); r.translate(0, 15.9, 1.95); L.push(farg(r, [.34, .35, .37])); for (const sg of [-1, 1]) L.push(fb(GUL, sg * 2.7, 14.6, 1.2, .1, .1, 1.8));
      // slepebåten akter (8 m): skrog, styrehus, skorstein, fender i baugen, slepekrok
      const Mt = { L: 8, B: 3.4, F: 1.0, T: 1.1 }, t = skrog(Mt, [.55, .14, .1], { spring: .4, list: MØRK, n: 8 }); t.translate(0, -10.6, 0); L.push(t);
      hus(L, HVIT, 0, -10.9, 1.05, 2.0, 2.4, 1.9, [.55, .14, .1]); L.push(syl(MØRK, 0, -12.6, 1.05, .28, 1.5, 10), syl([.55, .14, .1], 0, -12.6, 2.2, .3, .25, 10), syl(STÅL, 0, -10.4, 3.02, .04, 1.6, 6));
      L.push(fb([.08, .08, .08], 0, -6.75, .5, 1.6, .35, .8), fb(STÅL, 0, -13.3, 1.05, .5, .3, .35)); }
    else if (type === 'frakt') {
      L.push(skrog(M, [.14, .2, .3], { list: [.7, .7, .68], spring: .5, dekk: [.36, .25, .2] }));
      rekke(L, M, -.95, .92, .8, STÅL, .5);
      // hus akter i to etasjer med bru, skorstein, mast; to lasteluker; kran forut; livbåt
      hus(L, HVIT, 0, -9.2, 1.62, 5.2, 5, 2.3); hus(L, HVIT, 0, -8.6, 3.99, 4.2, 3.2, 2.1, [.14, .2, .3]);
      L.push(syl([.14, .2, .3], 0, -10.9, 3.99, .5, 2.4, 10), syl(MØRK, 0, -10.9, 6.39, .52, .3, 10), syl(STÅL, 0, -7.9, 6.16, .06, 2.6, 6), fb(STÅL, 0, -7.9, 8.0, 1.6, .05, .05), fb(ORANSJE, 2.0, -10.6, 4.0, .9, 2.4, .8));
      for (const y of [-3, 3.4]) L.push(fb([.5, .5, .5], 0, y, 1.75, 4.2, 5, .5), fb([.42, .42, .42], 0, y, 2.25, 4.4, 5.2, .1));
      L.push(syl(GUL, 0, 7.6, 1.85, .28, 3.6, 8)); const bom = new THREE.BoxGeometry(.2, 6, .22); bom.rotateX(.35); bom.translate(0, 4.9, 4.5); L.push(farg(bom, GUL));
      L.push(fb(MØRK, 0, 10.6, 2.05, 1.2, .9, .6), fb(MØRK, 0, -13, .3, .12, .6, 1.5)); }
    else if (type === 'ferje' && rot.Infra3d && Infra3d.ferjeGeo) {
      const G = Infra3d.ferjeGeo(M.L, 1), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(G.kol, 3)); g.rotateZ(Math.PI / 2); g.computeVertexNormals(); L.push(g); }
    else {
      // enkel bilferje: skrog likt i begge ender, bildekk, hus på hver side, bru på tvers og to skorsteiner
      L.push(skrog(M, HVIT, { baug: .35, spring: .08, list: [.1, .25, .45], dekk: [.3, .31, .32] }));
      for (const sg of [-1, 1]) { L.push(fb(HVIT, sg * 5.6, 0, 2.25, 2.4, 44, 5.2), fb(GLASS, sg * 6.81, 0, 4.9, .02, 40, 1.1), fb([.1, .25, .45], sg * 5.6, -8, 9.9, 1.5, 2.6, 2.6)); }
      L.push(fb(HVIT, 0, 0, 7.45, 13.6, 12, 2.4), fb(GLASS, 0, 6.01, 8.2, 12.6, .02, 1.1), fb(GLASS, 0, -6.01, 8.2, 12.6, .02, 1.1), fb(MØRK, 0, 0, 9.85, 13.8, 12.2, .1), syl(STÅL, 0, 0, 9.95, .08, 3, 6));
      for (const y of [-hl + 2.5, hl - 2.5]) L.push(fb(GUL, 0, y, 2.25, 9, .2, .9)); }
    return (GEO[type] = rot.MODELLER && MODELLER.samle ? MODELLER.samle(L) : L[0]);
  }
  Object.assign(api, { geo: lag, klar: () => typeof THREE !== 'undefined' && !!(rot.MODELLER && MODELLER.samle), trekanter: type => lag(type).attributes.position.count / 3 });
})(typeof window !== 'undefined' ? window : globalThis);
