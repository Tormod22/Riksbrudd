/* Riksbrudd – vegsperrer, røverposter og droner i 3D (19. des 2026, brukeren: «lag enda flere 3D-modeller»; docs/modeller-liste.md
 * nr. 135 stor drone og 192 sivil veisperring).
 *
 * VEGSPERRA i kontrakten «Rydd vegsperra» (et fiendelag med s.sperre, spill/selskap-visning.js) var bare et lagsymbol og seks figurer
 * midt på vegen. Nå står det en sperre der: to biler på tvers av vegen, betongblokker i sikksakk foran og bak, dekkstabler i vegkanten,
 * et håndmalt stoppskilt i hver retning, ei tønne det brenner i, og vaktplassen ved siden av (bål, presenningtelt, kasser).
 * RØVERPOSTEN i oppdraget «Ta røverposten» (lag med e.post, spill/spillet-visning.js): to–tre presenningtelt rundt et bål, en bue av
 * sandsekker mot den ene kanten, kasser, tønner og en pickup med en tung mitraljøse på lasteplanet.
 * DRONENE (window.DRONER, spill/enheter-visning.js) var et tegn i overlegget. Nå flyr et lite fly (vingespenn 5 m) 120 m over bakken,
 * og sirkler når det er over målet.
 *
 * Reglene øverst er uten DOM (pipeline/fliser/test_sperre3d.js): vegVed (nærmeste veg), sperre og post (hva som står hvor).
 * Visningen: alt bygges i KROKER.ramme3d når lista over steder eller utsnittet endres (som vrakene i spill/vrak.js) – ett instansnett
 * per slag. Stedet huskes fra første gang laget ses (en post flytter seg ikke selv om laget rykker ut). Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { nærVeg: 45, steder: 10, droneHøyde: 120, quadHøyde: 45, droneSirkel: 70, droneOmløp: 28, røykNær: 450 };
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // Nærmeste punkt på en veg (veger = [{ w, P: [[x, y, z], …] }], som u.veger) innen maks meter: { d, x, y, r (vegens retning), w, z } eller null
  function vegVed(veger, x, y, maks) {
    let best = null;
    for (const v of veger || []) { const P = v && v.P; if (!P) continue;
      for (let i = 1; i < P.length; i++) { const ax = P[i - 1][0], ay = P[i - 1][1], dx = P[i][0] - ax, dy = P[i][1] - ay, l2 = dx * dx + dy * dy; if (!l2) continue;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), px = ax + dx * t, py = ay + dy * t, d = Math.hypot(x - px, y - py);
        if (d < maks && (!best || d < best.d)) best = { d, x: px, y: py, r: Math.atan2(dy, dx), w: v.w || 3, z: (P[i - 1][2] || 0) + ((P[i][2] || 0) - (P[i - 1][2] || 0)) * t }; } }
    return best;
  }
  const tom = () => ({ biler: [], dekk: [], blokker: [], tønner: [], bål: [], telt: [], kasser: [], skilt: [], voll: [], tankbil: [], mitr: [] });
  const BILER = ['varebil', 'stasjonsvogn', 'sedan', 'pickup', 'suv'];
  // VEGSPERRE på vegen i (x, y) med retning r og halv vegbredde w. Alt i samme koordinater som (x, y): [x, y, retning, …].
  // biler: [x, y, retning, type, fargetall 0–1]; tønner: [x, y, 0, brenner 0/1]; langs vegen = «langs», på tvers = «tvers».
  // valg.side (−1/1) = hvilken side vaktplassen står på (ellers fast etter stedet), valg.ut = meter lenger ut fra vegen
  function sperre(x, y, r, w, frø = 0, valg = {}) {
    const c = Math.cos(r), s = Math.sin(r), P = (langs, tvers) => [x + c * langs - s * tvers, y + s * langs + c * tvers], h = n => hash(x * 2, y * 2, frø * 7 + n), tv = r + Math.PI / 2;
    const B = Math.max(2.6, Math.min(5, w || 3)), ut = tom();
    // to biler på tvers, snute mot hale, litt skjevt – de dekker hele kjørebanen
    ut.biler.push([...P(0, -B * .5), tv + (h(1) - .5) * .3, BILER[Math.floor(h(2) * 2)], h(3)], [...P(2.1 + h(4) * .8, B * .5), tv + Math.PI + (h(5) - .5) * .3, BILER[2 + Math.floor(h(6) * 3)], h(7)]);
    // betongblokker i sikksakk foran og bak (du må kjøre sakte i slalåm for å komme fram til bilene)
    ut.blokker.push([...P(-7, -B * .45), tv + .15], [...P(-11, B * .4), tv - .1], [...P(8, B * .45), tv + .1], [...P(12, -B * .4), tv - .15]);
    // dekkstabler i vegkanten på begge sider
    for (const sg of [-1, 1]) ut.dekk.push([...P(-.6 + h(9 + sg), sg * (B + .9)), h(11 + sg) * 6.28], [...P(-3.2, sg * (B + .7)), h(13 + sg) * 6.28]);
    // tønna det brenner i, og to vanlige tønner
    ut.tønner.push([...P(2.6, B + 1.6), 0, 1], [...P(-5, -(B + 1.2)), 0, 0], [...P(-5.8, -(B + 1.6)), 0, 0]);
    // stoppskilt mot dem som kommer, i begge retninger
    ut.skilt.push([...P(-16, B + .8), r + Math.PI], [...P(17, -(B + .8)), r]);
    // vaktplassen ved siden av vegen
    const side = valg.side || (h(15) < .5 ? -1 : 1), e = valg.ut || 0; ut.side = side; ut.bål.push([...P(4, side * (B + 6 + e)), 0]); ut.telt.push([...P(7, side * (B + 10 + e)), r + (h(16) - .5)]);
    ut.kasser.push([...P(1.5, side * (B + 5 + e)), h(17) * 3], [...P(2.5, side * (B + 5.7 + e)), h(18) * 3]);
    return ut;
  }
  // RØVERPOST i terrenget rundt (x, y): bål i midten, to–tre telt i ring, sandsekkbue mot «fram», kasser, tønner og en pickup
  function post(x, y, frø = 0) {
    const h = n => hash(x * 2, y * 2, frø * 11 + n), a0 = h(1) * 6.283, ut = tom(), n = 2 + (h(2) < .5 ? 1 : 0);
    ut.bål.push([x, y, 0]);
    for (let i = 0; i < n; i++) { const a = a0 + i * 2.1 + (h(3 + i) - .5) * .5, d = 6.5 + h(6 + i) * 2; ut.telt.push([x + Math.cos(a) * d, y + Math.sin(a) * d, a + Math.PI / 2]); }
    const f = a0 + Math.PI; for (let i = -3; i <= 3; i++) { const a = f + i * .2; ut.voll.push([x + Math.cos(a) * 11, y + Math.sin(a) * 11, a + Math.PI / 2]); }
    for (let i = 0; i < 3; i++) { const a = a0 + 1 + i * .45, d = 3.2 + h(10 + i); ut.kasser.push([x + Math.cos(a) * d, y + Math.sin(a) * d, h(14 + i) * 3]); }
    ut.tønner.push([x + Math.cos(a0 - 1) * 4, y + Math.sin(a0 - 1) * 4, 0, 0], [x + Math.cos(a0 - 1.2) * 4.4, y + Math.sin(a0 - 1.2) * 4.4, 0, 0]);
    const bx = x + Math.cos(a0 + 4.2) * 12, by = y + Math.sin(a0 + 4.2) * 12, br = a0 + 2.6;
    ut.biler.push([bx, by, br, 'pickup', h(20)]);
    // (20. des) røvernes pickup har en tung mitraljøse på lasteplanet (1,55 m bak midten av bilen), pekende bakover og litt til siden
    ut.mitr.push([bx - Math.cos(br) * 1.55, by - Math.sin(br) * 1.55, br + Math.PI + (h(21) - .5) * 1.2]);
    return ut;
  }
  // DEN FORLATTE TANKBILEN (morgenmøtets «En forlatt tankbil») i (x, y), med retning r: bilen, førerdøra står åpen, to tønner og en kasse bak
  function forlattTankbil(x, y, r, frø = 0) {
    const c = Math.cos(r), s = Math.sin(r), P = (langs, tvers) => [x + c * langs - s * tvers, y + s * langs + c * tvers], h = n => hash(x * 2, y * 2, frø * 13 + n), ut = tom();
    ut.tankbil = [[x, y, r]]; ut.tønner.push([...P(-6.2, 1.1), 0, 0], [...P(-6.9, .3), 0, 0]); ut.kasser.push([...P(-5.6, -1.3), h(1) * 3]); ut.dekk.push([...P(2, 2.6), h(2) * 6.28]);
    return ut;
  }
  // Hvor dronen tegnes: på vei = der den er, med kursen; over målet = i en sirkel rundt målet (t = sekunder). Gir { x, y, r, krenging }.
  function droneSted(d, t) {
    if (!d || d.fase !== 'over målet') return { x: d.x, y: d.y, r: d.retning || 0, krenging: 0 };
    const a = (t / REGLER.droneOmløp) * 6.283; return { x: d.x + Math.cos(a) * REGLER.droneSirkel, y: d.y + Math.sin(a) * REGLER.droneSirkel, r: a + Math.PI / 2, krenging: .35 };
  }
  const api = { REGLER, vegVed, sperre, post, forlattTankbil, droneSted, BILER };
  rot.Sperre3d = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  // ---------- modellene (hjørnefarger, ett materiale) ----------
  const GEO = {}; let mesh = [], flamme = null, droner = [], nøkkel = '', steder = new Map(), tall = { steder: 0, sperrer: 0, poster: 0, tankbiler: 0, deler: 0 }, røykT = 0, bål3 = [];
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz, vri = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (vri) g.rotateZ(vri); g.translate(x, y, z + sz / 2); return farg(g, c); };
  const syl = (c, x, y, z, r, h, seg = 10, rTopp = r) => { const g = new THREE.CylinderGeometry(rTopp, r, h, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); return farg(g, c); };
  const BET = [.66, .65, .62], GUMMI = [.07, .07, .075], RØD = [.62, .14, .11], HVIT = [.88, .87, .83], RUST = [.42, .22, .14], BLÅ = [.16, .26, .4], SOT = [.09, .08, .08], TRE = [.5, .38, .24],
    TRE2 = [.36, .27, .17], STEIN = [.42, .41, .39], DUK = [.3, .34, .24], DUK2 = [.36, .37, .36], SAND = [.62, .56, .42], GRÅ = [.56, .58, .6], MØRK = [.2, .21, .23];
  function lag(navn) {
    if (GEO[navn]) return GEO[navn]; const L = [];
    if (navn === 'dekk') { for (let i = 0; i < 4; i++) { const ox = (hash(i, 3, 1) - .5) * .08, oy = (hash(i, 5, 2) - .5) * .08; L.push(syl(GUMMI, ox, oy, i * .21, .34, .2, 12), syl([.02, .02, .02], ox, oy, i * .21 + .002, .19, .202, 10)); }
      L.push(syl(GUMMI, .62, .1, 0, .34, .2, 12), syl([.02, .02, .02], .62, .1, .002, .19, .202, 10)); }
    else if (navn === 'blokk') { L.push(fb(BET, 0, 0, 0, 2.4, .62, .22), fb(BET, 0, 0, .22, 2.4, .42, .3), fb(BET, 0, 0, .52, 2.4, .25, .3));
      for (const q of [-.8, 0, .8]) L.push(fb(q ? RØD : HVIT, q, 0, .56, .5, .27, .2)); }
    else if (navn === 'tønne') { L.push(syl(BLÅ, 0, 0, 0, .29, .88, 12), syl(MØRK, 0, 0, .27, .3, .03, 12), syl(MØRK, 0, 0, .58, .3, .03, 12), syl([.1, .12, .16], 0, 0, .875, .27, .012, 12)); }
    else if (navn === 'branntønne') { L.push(syl(RUST, 0, 0, 0, .29, .88, 12), syl(SOT, 0, 0, .27, .3, .03, 12), syl(SOT, 0, 0, .58, .3, .03, 12), syl(SOT, 0, 0, .84, .26, .05, 12));
      for (let i = 0; i < 5; i++) L.push(fb(SOT, Math.cos(i * 1.26) * .295, Math.sin(i * 1.26) * .295, .34, .02, .07, .07, i * 1.26)); }
    else if (navn === 'bål') { L.push(syl([.12, .11, .1], 0, 0, 0, .55, .04, 10));
      for (let i = 0; i < 8; i++) { const a = i * .785 + hash(i, 1, 3) * .3; L.push(fb(STEIN, Math.cos(a) * .62, Math.sin(a) * .62, 0, .26 + hash(i, 2, 4) * .1, .2, .16, a)); }
      for (let i = 0; i < 3; i++) { const g = new THREE.BoxGeometry(.95, .12, .12); g.rotateY(-.22); g.rotateZ(i * 2.09 + .3); g.translate(0, 0, .17); L.push(farg(g, i ? TRE2 : SOT)); }
      // en stubbe å sitte på og en kjele
      L.push(syl(TRE, 1.35, .3, 0, .22, .38, 9), syl(TRE2, 1.35, .3, .38, .21, .01, 9), syl(TRE, -.9, 1.1, 0, .2, .34, 9), syl(SOT, .15, -.95, 0, .13, .16, 8)); }
    else if (navn === 'telt') {
      // presenningtelt: møne langs x, åpent i +x-enden (mørk åpning), barduner i hjørnene
      const A = [[-1.5, -1.15, 0], [-1.5, 1.15, 0], [-1.5, 0, 1.45]], B = [[1.5, -1.15, 0], [1.5, 1.15, 0], [1.5, 0, 1.45]], P = [], C = [];
      const tri = (a, b, c, f) => { for (const p of [a, b, c]) { P.push(...p); C.push(...f); } }, fir = (a, b, c, d, f) => { tri(a, b, c, f); tri(a, c, d, f); };
      fir(A[0], B[0], B[2], A[2], DUK); fir(B[1], A[1], A[2], B[2], [DUK[0] * .82, DUK[1] * .82, DUK[2] * .82]); tri(A[1], A[0], A[2], [DUK[0] * .7, DUK[1] * .7, DUK[2] * .7]);
      tri([1.42, -1.0, 0], [1.42, 1.0, 0], [1.42, 0, 1.3], [.05, .05, .05]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); L.push(g);
      L.push(fb(TRE2, 1.52, 0, 0, .06, .06, 1.5), fb(TRE2, -1.52, 0, 0, .06, .06, 1.5), fb(DUK2, 2.3, 0, 0, 1.3, 1.6, .03));
      for (const [x, y] of [[-2.1, -1.5], [-2.1, 1.5], [2.1, -1.5], [2.1, 1.5]]) L.push(fb(TRE2, x, y, 0, .05, .05, .22)); }
    else if (navn === 'kasse') { L.push(fb(TRE, 0, 0, 0, .9, .6, .5), fb(TRE2, 0, 0, .5, .92, .62, .04), fb(TRE2, -.3, 0, .02, .05, .63, .46), fb(TRE2, .3, 0, .02, .05, .63, .46), fb([.3, .34, .26], .15, .05, .54, .55, .4, .32), fb(MØRK, .15, .05, .86, .57, .42, .03)); }
    else if (navn === 'skilt') { L.push(fb(GRÅ, 0, 0, 0, .08, .08, 2.15), fb(RØD, .05, 0, 1.35, .04, .8, .8), fb(HVIT, .075, 0, 1.66, .02, .6, .16), fb(TRE2, .05, 0, .75, .03, .7, .35), fb(HVIT, .07, 0, .86, .01, .5, .06)); }
    else if (navn === 'mitr') {
      // tung mitraljøse på søyle (står på lasteplanet): søyle, våpenkasse, løp med kjølekappe, ammunisjonskasse, håndtak og et lite skjold
      const ST = [.16, .17, .18], løp = new THREE.CylinderGeometry(.026, .026, 1.0, 8); løp.rotateZ(Math.PI / 2); løp.translate(.72, 0, .66);
      const kappe = new THREE.CylinderGeometry(.045, .045, .42, 8); kappe.rotateZ(Math.PI / 2); kappe.translate(.5, 0, .66);
      L.push(syl(ST, 0, 0, 0, .05, .56, 8), syl(ST, 0, 0, 0, .16, .03, 10), fb(ST, .02, 0, .58, .56, .11, .15), farg(løp, [.1, .1, .11]), farg(kappe, ST), fb([.24, .27, .2], .05, .17, .52, .3, .2, .2),
        fb(ST, -.34, .07, .6, .14, .03, .03), fb(ST, -.34, -.07, .6, .14, .03, .03), fb([.2, .22, .2], .26, 0, .44, .03, .62, .5)); }
    else if (navn === 'voll') {
      // et stykke sandsekkvoll (2,2 m): tre lag sekker i forband
      const F = rot.Kjoretoy3d && Kjoretoy3d.form, sekk = (x, y, z, v) => { if (F && F.rundBoks) F.rundBoks(L, x, y, z, .58, .34, .21, .085, [SAND[0] * v, SAND[1] * v, SAND[2] * v]); else L.push(fb([SAND[0] * v, SAND[1] * v, SAND[2] * v], x, y, z, .56, .32, .2)); };
      for (let i = 0; i < 4; i++) sekk(-.83 + i * .555, 0, 0, .9 + hash(i, 1, 9) * .15); for (let i = 0; i < 4; i++) sekk(-.83 + i * .555, .3, 0, .88 + hash(i, 2, 9) * .15);
      for (let i = 0; i < 4; i++) sekk(-.56 + i * .555 - .28, .15, .19, .92 + hash(i, 3, 9) * .15); for (let i = 0; i < 3; i++) sekk(-.56 + i * .555, .15, .38, .95 + hash(i, 4, 9) * .12); }
    else if (navn === 'quad') { // VAKTDRONE (modellista nr. 136): quadkopter med fire armer og rotorer, kamerakule under og landingsbein – 2,4 m bredt
      const M = [.16, .17, .18], G = [.3, .32, .34];
      L.push(fb(M, 0, 0, -.12, .7, .5, .24), fb(G, .3, 0, -.06, .16, .3, .1), fb([.08, .08, .09], .22, 0, -.3, .2, .2, .18));
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const ax = sx * .85, ay = sy * .85, g = new THREE.BoxGeometry(1.2, .08, .06); g.rotateZ(Math.atan2(sy, sx)); g.translate(ax / 2, ay / 2, 0); L.push(farg(g, M));
        const m = new THREE.CylinderGeometry(.09, .09, .16, 8); m.rotateX(Math.PI / 2); m.translate(ax, ay, .06); L.push(farg(m, G));
        const r = new THREE.CylinderGeometry(.5, .5, .015, 12); r.rotateX(Math.PI / 2); r.translate(ax, ay, .16); L.push(farg(r, [.55, .57, .6])); }
      for (const sy of [-1, 1]) L.push(fb(M, -.25, sy * .3, -.5, .04, .04, .38), fb(M, .25, sy * .3, -.5, .04, .04, .38), fb(M, 0, sy * .3, -.52, .8, .04, .04));
      L.push(fb([.75, .15, .1], -.36, 0, -.02, .04, .1, .06)); }
    else if (navn === 'drone') {
      const F = rot.Kjoretoy3d && Kjoretoy3d.form, LYS = [.74, .76, .78];
      if (F && F.rundBoks) { F.rundBoks(L, 0, 0, -.19, 2.3, .36, .38, .15, LYS, { fin: 1 }); F.rundBoks(L, .95, 0, -.12, .7, .3, .3, .13, LYS); } else L.push(fb(LYS, 0, 0, -.19, 2.3, .36, .38));
      // vingen (5 m), vingetupper, to halebommer, omvendt V-hale, skyvepropell, kamerakule og antenne
      L.push(fb(LYS, .12, 0, .19, .62, 5.0, .07), fb(MØRK, .12, 2.52, .16, .5, .05, .34), fb(MØRK, .12, -2.52, .16, .5, .05, .34));
      for (const sg of [-1, 1]) { L.push(fb(MØRK, -1.45, sg * .62, .14, 2.3, .07, .07));
        const h = new THREE.BoxGeometry(.42, .05, .86); h.rotateX(sg * .6); h.translate(-2.45, sg * .36, .5); L.push(farg(h, LYS)); }
      L.push(fb(SOT, -1.2, 0, -.05, .04, 1.25, .1), syl(MØRK, -1.17, 0, -.05, .07, .1, 8));
      const k = new THREE.SphereGeometry(.17, 10, 8); k.translate(.72, 0, -.27); L.push(farg(k, [.08, .09, .1]));
      L.push(fb(MØRK, -.2, 0, .19, .03, .03, .34), fb(RØD, .12, 2.47, .22, .2, .06, .04), fb([.2, .6, .25], .12, -2.47, .22, .2, .06, .04)); }
    return (GEO[navn] = MODELLER.samle(L));
  }
  const BILFARGE = [[.78, .78, .76], [.5, .52, .54], [.16, .18, .2], [.5, .14, .12], [.16, .26, .42], [.2, .34, .24], [.7, .64, .5]];

  // ---------- stedene: lag med s.sperre og e.post (stedet huskes fra første gang) ----------
  function finnSteder() {
    const sett = new Set();
    for (const s of typeof ENHETER !== 'undefined' ? ENHETER : []) { if (!s || !(s.sperre || s.post != null) || !Number.isFinite(s.x)) continue;
      const id = s.sperre ? 's' + (s.kontrakt != null ? s.kontrakt : s.navn) : 'p' + s.post; sett.add(id);
      if (!steder.has(id)) steder.set(id, { id, slag: s.sperre ? 'sperre' : 'post', x: s.x, y: s.y }); }
    // den forlatte tankbilen fra morgenmøtet (spill/morgen-visning.js: MorgenSpill.tilstand().tankbil) står der merket i kartet er
    try { const M = rot.MorgenSpill && MorgenSpill.tilstand && MorgenSpill.tilstand(), tb = M && M.tankbil;
      if (tb && Number.isFinite(tb.x) && Number.isFinite(tb.y)) { const id = 't' + Math.round(tb.x) + ',' + Math.round(tb.y); sett.add(id); if (!steder.has(id)) steder.set(id, { id, slag: 'tankbil', x: tb.x, y: tb.y }); } } catch (e) { /* uten morgenmøtet */ }
    for (const id of [...steder.keys()]) if (!sett.has(id)) steder.delete(id);
    return [...steder.values()];
  }
  function fjern(R) { for (const m of mesh) { R.scene.remove(m); if (m.material && m.material.dispose) m.material.dispose(); } mesh = []; flamme = null; bål3 = []; }
  function bygg3d(R) {
    const u = R.ut; fjern(R); tall = { steder: 0, sperrer: 0, poster: 0, tankbiler: 0, deler: 0 };
    if (!rot.MODELLER || !MODELLER.samle) return; const S = finnSteder().filter(s => Math.abs(s.x - u.cx) < u.S - 30 && Math.abs(s.y - u.cy) < u.S - 30).slice(0, REGLER.steder); if (!S.length) return;
    const zBakke = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R.EX, dekke = (x, y) => { const z = rot.Liv3d && Liv3d.dekke ? Liv3d.dekke(u, x, y) : null; return z === null || z === undefined ? null : z; };
    const zVed = (x, y) => { const b = zBakke(x, y), d = dekke(x, y); return d !== null && d > b - .5 ? Math.max(b, d) : b; };
    const fri = (x, y) => !(typeof iVann3d === 'function' && iVann3d(u, x, y)) && !(u.hus && typeof nærHus === 'function' && nærHus(u, x, y));
    const leir = (x, y) => fri(x, y) && !(u.påVeg && u.påVeg(x, y)) && !vegVed(u.veger, x, y, 5.5) && !vegVed(u.gangveger, x, y, 4) && !(u.påBane && u.påBane(x, y));
    const alle = tom(), fl = [], rydd = [];
    for (const s of S) { const x = s.x - u.cx, y = s.y - u.cy, frø = Math.round(hash(s.x, s.y, 5) * 1000); let L;
      if (s.slag === 'sperre') { const v = vegVed(u.veger, x, y, REGLER.nærVeg); L = v ? sperre(v.x, v.y, v.r, v.w, frø) : sperre(x, y, hash(s.x, s.y, 9) * 6.283, 3, frø); tall.sperrer++;
        // vaktplassen (bål, telt, kasser) skal stå på ledig mark: ikke på en gang- og sykkelveg, en annen veg, i et hus eller i vann –
        // prøv den andre siden, og lenger ut, før den får stå som den er
        if (v) { const plassOk = M => [...M.bål, ...M.telt, ...M.kasser].every(q => leir(q[0], q[1]));
          for (const [sd, e] of [[L.side, 0], [-L.side, 0], [L.side, 6], [-L.side, 6], [L.side, 12], [-L.side, 12]]) { const M = sperre(v.x, v.y, v.r, v.w, frø, { side: sd, ut: e }); if (plassOk(M)) { L = M; break; } } } }
      else if (s.slag === 'tankbil') { const v = vegVed(u.veger, x, y, 40); L = v && Math.hypot(v.x - x, v.y - y) > v.w + 2.6 ? forlattTankbil(x, y, v.r, frø) : forlattTankbil(x, y, hash(s.x, s.y, 9) * 6.283, frø); tall.tankbiler = (tall.tankbiler || 0) + 1; }
      else { L = post(x, y, frø); tall.poster++; }
      tall.steder++;
      // trær, busker og steiner ryddes der posten og vaktplassen står – én gang per sted og utsnitt
      if (!u.sperreRyddet) u.sperreRyddet = new Set();
      if (!u.sperreRyddet.has(s.id)) { u.sperreRyddet.add(s.id); if (s.slag === 'post') rydd.push([x, y, 13]); else if (s.slag === 'tankbil') rydd.push([x, y, 7]); else { for (const q of L.bål) rydd.push([q[0], q[1], 4.5]); for (const q of L.telt) rydd.push([q[0], q[1], 3.8]); } }
      // det som står utenfor vegen, settes bare der det er land og ikke hus; bilene og blokkene i sperra står på vegen
      for (const k of Object.keys(L)) if (Array.isArray(L[k])) for (const q of L[k]) { if ((s.slag === 'post' || !['biler', 'blokker'].includes(k)) && !fri(q[0], q[1])) continue; alle[k].push(q); } }
    if (rydd.length) ryddTrær(R, rydd);
    const d = new THREE.Object3D(), c = new THREE.Color(), mat = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const sett = (m, j, q, ekstra = 0) => { d.position.set(q[0], q[1], zVed(q[0], q[1]) + ekstra); d.rotation.set(0, 0, q[2] || 0); d.scale.set(1, 1, 1); d.updateMatrix(); m.setMatrixAt(j, d.matrix); };
    const nett = (navn, I, ekstra = 0) => { if (!I.length) return; const m = new THREE.InstancedMesh(lag(navn), mat(), I.length); I.forEach((q, j) => sett(m, j, q, ekstra));
      m.frustumCulled = false; m.castShadow = true; m.userData.kilde = 'sperre3d.js'; m.userData.sperre = navn; R.scene.add(m); mesh.push(m); tall.deler += I.length; };
    nett('dekk', alle.dekk); nett('blokk', alle.blokker); nett('tønne', alle.tønner.filter(q => !q[3])); nett('branntønne', alle.tønner.filter(q => q[3]));
    nett('bål', alle.bål); nett('telt', alle.telt); nett('kasse', alle.kasser); nett('skilt', alle.skilt); nett('voll', alle.voll); nett('mitr', alle.mitr, 1.1);
    // bilene (spill/biler3d.js): lakken får fargen, resten har hjørnefarger; heller med bakken langs bilen
    if (rot.Biler3d && Biler3d.klar && Biler3d.klar()) { const typer = {}; for (const q of alle.biler) (typer[q[3]] || (typer[q[3]] = [])).push(q);
      for (const t of Object.keys(typer)) { const I = typer[t], g = Biler3d.geo(t, 'p'), mA = new THREE.InstancedMesh(g.lakk, new THREE.MeshLambertMaterial(), I.length), mB = new THREE.InstancedMesh(g.rest, new THREE.MeshLambertMaterial({ vertexColors: true }), I.length);
        I.forEach((q, j) => { const cv = Math.cos(q[2]), sv = Math.sin(q[2]), zf = zVed(q[0] + cv * 1.6, q[1] + sv * 1.6), zb = zVed(q[0] - cv * 1.6, q[1] - sv * 1.6);
          d.position.set(q[0], q[1], (zf + zb) / 2); d.rotation.set(0, -Math.atan2(zf - zb, 3.2), q[2], 'ZYX'); d.scale.set(1, 1, 1); d.updateMatrix(); mA.setMatrixAt(j, d.matrix); mB.setMatrixAt(j, d.matrix);
          mA.setColorAt(j, c.setRGB(...BILFARGE[Math.floor((q[4] || 0) * BILFARGE.length) % BILFARGE.length])); });
        for (const m of [mA, mB]) { m.frustumCulled = false; m.castShadow = true; m.userData.kilde = 'sperre3d.js'; m.userData.sperre = 'bil'; R.scene.add(m); mesh.push(m); } tall.deler += I.length; } }
    // den forlatte tankbilen: modellen fra spill/kjoretoy3d.js, litt støvete (instansfargen), heller med bakken
    if (alle.tankbil.length && rot.Kjoretoy3d && Kjoretoy3d.modell) { const I = alle.tankbil, m = new THREE.InstancedMesh(Kjoretoy3d.modell('tankbil'), new THREE.MeshLambertMaterial({ vertexColors: true }), I.length);
      I.forEach((q, j) => { const cv = Math.cos(q[2]), sv = Math.sin(q[2]), zf = zVed(q[0] + cv * 3, q[1] + sv * 3), zb = zVed(q[0] - cv * 3, q[1] - sv * 3);
        d.position.set(q[0], q[1], (zf + zb) / 2); d.rotation.set(0, -Math.atan2(zf - zb, 6), q[2], 'ZYX'); d.scale.set(1, 1, 1); d.updateMatrix(); m.setMatrixAt(j, d.matrix); m.setColorAt(j, c.setRGB(.82, .8, .74)); });
      m.frustumCulled = false; m.castShadow = true; m.userData.kilde = 'sperre3d.js'; m.userData.sperre = 'tankbil'; R.scene.add(m); mesh.push(m); tall.deler += I.length; }
    // flammene: i bålene og i tønna det brenner i (ett lite nett uten lys – lyser også om natta)
    for (const q of alle.bål) fl.push([q[0], q[1], zVed(q[0], q[1]) + .12, 1]); for (const q of alle.tønner) if (q[3]) fl.push([q[0], q[1], zVed(q[0], q[1]) + .82, .7]);
    if (fl.length) { const g = new THREE.ConeGeometry(.24, .8, 6); g.rotateX(Math.PI / 2); g.translate(0, 0, .4);
      flamme = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: .9 }), fl.length); flamme.frustumCulled = false; flamme.userData.kilde = 'sperre3d.js'; flamme.userData.sperre = 'flamme';
      R.scene.add(flamme); mesh.push(flamme); bål3 = fl; flammeSteg(0); }
  }
  // trær, busker og steiner i sirklene [x, y, r] tas bort (som fiendens stillinger i spill/krig3d.js: matrisen nulles, detaljnivået
  // regnes på nytt). Parkerte biler og det denne fila selv har satt ut, røres ikke.
  function ryddTrær(R, S) {
    const inni = (x, y) => S.some(([px, py, r]) => (x - px) ** 2 + (y - py) ** 2 < r * r), null16 = new Float32Array(16); let n = 0;
    for (const t of R.treLOD || []) for (let k = 0; k < t.n; k++) if (inni(t.data[k * 5], t.data[k * 5 + 1])) { t.M.set(null16, k * 16); n++; }
    if (n) R.lodVed = null;
    const mm = new THREE.Matrix4(), v = new THREE.Vector3(), nullM = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const m of [...(R.treMesh || []), ...(R.småMesh || [])]) { if (!m.isInstancedMesh || m.userData.biltype || m.userData.kilde === 'sperre3d.js' || (R.treLOD || []).some(t => t.nær === m || t.fjern === m)) continue;
      let endret = false; for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, mm); v.setFromMatrixPosition(mm); if (inni(v.x, v.y)) { m.setMatrixAt(k, nullM); endret = true; } }
      if (endret) m.instanceMatrix.needsUpdate = true; }
    return n;
  }
  function flammeSteg(t) { if (!flamme || !bål3.length) return; const d = flammeSteg.d || (flammeSteg.d = new THREE.Object3D());
    bål3.forEach((q, j) => { const k = q[3] * (.85 + .25 * Math.sin(t * 9 + j * 2.1) + .12 * Math.sin(t * 23 + j)); d.position.set(q[0], q[1], q[2]); d.rotation.set(0, 0, t * 2 + j); d.scale.set(q[3], q[3], k); d.updateMatrix(); flamme.setMatrixAt(j, d.matrix); });
    flamme.instanceMatrix.needsUpdate = true; }

  // ---------- dronene: ett nett per drone, flyttes hver ramme ----------
  function droner3d(R, t) {
    const u = R.ut, D = (rot.DRONER || []).filter(d => d && d.fase !== 'tom');
    while (droner.length > D.length) { const m = droner.pop(); R.scene.remove(m); }
    if (!D.length) return; if (!rot.MODELLER || !MODELLER.samle) return;
    if (!droner3d.mat) droner3d.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    D.forEach((dr, i) => { let m = droner[i]; if (!m) { m = new THREE.Mesh(lag(dr.leirvakt ? 'quad' : 'drone'), droner3d.mat); m.name = 'drone'; m.userData.kilde = 'sperre3d.js'; m.frustumCulled = false; R.scene.add(m); droner[i] = m; }
      // (20. des) leirens vaktdroner er quadkoptere og flyr lavere; de andre er fly
      { const g = lag(dr.leirvakt ? 'quad' : 'drone'); if (m.geometry !== g) m.geometry = g; }
      const p = droneSted(dr, t), x = p.x - u.cx, y = p.y - u.cy; if (Math.abs(x) > u.S || Math.abs(y) > u.S) { m.visible = false; return; }
      let h = 0; try { h = hoyde3d(p.x, p.y, u); } catch (e) { h = u.h0; } if (!Number.isFinite(h)) h = u.h0;
      m.visible = true; m.position.set(x, y, (h + (dr.leirvakt ? REGLER.quadHøyde : REGLER.droneHøyde) - u.h0) * R.EX); m.rotation.set(dr.leirvakt ? 0 : -p.krenging, dr.leirvakt ? .12 : 0, p.r, 'ZYX'); });
  }

  if (KROKER.sett3d) KROKER.sett3d.push((u, R) => { nøkkel = ''; if (droner.length && R && R.scene) { for (const m of droner) R.scene.remove(m); droner = []; } });
  KROKER.ramme3d.push(R => {
    const u = R.ut; if (!u || typeof THREE === 'undefined') return; const t = performance.now() / 1000;
    const n = finnSteder().map(s => s.id).join() + '|' + u.cx + '|' + u.cy + '|' + u.S + '|' + (u.veger ? u.veger.length : 0);
    if (n !== nøkkel) { nøkkel = n; try { bygg3d(R); } catch (e) { console.error('vegsperre i 3D:', e); } }
    try { droner3d(R, t); } catch (e) { console.error('drone i 3D:', e); }
    if (flamme) { flammeSteg(t);
      if (rot.Effekter3d && Effekter3d.røyk && performance.now() - røykT > 900) { røykT = performance.now(); const c = R.cam.position;
        for (const q of bål3) if (Math.hypot(q[0] - c.x, q[1] - c.y) < REGLER.røykNær) Effekter3d.røyk(q[0] + u.cx, q[1] + u.cy, 1); } }
  });
  Object.assign(api, { antall: () => Object.assign({ droner: droner.filter(m => m.visible).length }, tall), nett: () => mesh, droneNett: () => droner, steder: () => [...steder.values()], modell: lag,
    oppdater3d: R => { nøkkel = ''; if (R && R.ut) { nøkkel = 'tvunget'; bygg3d(R); } } });
})(typeof window !== 'undefined' ? window : globalThis);
