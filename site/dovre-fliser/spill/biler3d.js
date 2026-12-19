'use strict';
// (19. des 2026, brukeren: «lag enda flere 3D-modeller») SIVILE BILER i flere typer (docs/modeller-liste.md nr. 141–143 og 187):
// sedan, stasjonsvogn, SUV, varebil, pickup, buss og traktor – og en utbrent bil. Hver type er to nett: lakken (hvit – får bilens farge
// som instansfarge) og resten (hjørnefarger: glass, dekk, støtfangere, lykter). Fronten mot +x, origo midt under bilen, meter.
// Brukes av de parkerte bilene ved husene (småting 'bil' i index.html -> Biler3d.parker), trafikken (spill/liv3d.js) og vrakene
// (spill/vrak.js). Formene kommer fra Kjoretoy3d.form (avrundede bokser). THREE finnes først når 3D er åpnet: alt lages ved første bruk.
// Fordelingen mellom typene og traktorfargene er Claudes forslag.
(function (rot) {
  const GL = [.16, .19, .23], SV = [.07, .07, .08], GR = [.2, .2, .21], FE = [.34, .35, .37], H = [1, 1, 1], LYKT = [.93, .91, .82], RØD = [.6, .08, .06], GUL = [.9, .6, .12];
  // hvor ofte hver type står parkert / kjører i trafikken (trekkes med en fast hash per bil); buss bare i trafikken, traktor bare ved gårder
  const PARKERT = ['sedan', 'sedan', 'sedan', 'stasjonsvogn', 'stasjonsvogn', 'suv', 'suv', 'varebil', 'pickup'];
  const TRAFIKK = ['sedan', 'sedan', 'stasjonsvogn', 'stasjonsvogn', 'suv', 'suv', 'varebil', 'pickup', 'sedan', 'suv', 'buss'];
  const TRAKTORF = [[.18, .42, .16], [.62, .12, .1], [.14, .3, .55], [.75, .6, .1]];
  let F = null;
  const klar = () => !!(rot.THREE && rot.Kjoretoy3d && Kjoretoy3d.form && rot.MODELLER && MODELLER.samle);
  const kl = (d, x, y, z, sx, sy, sz, c) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z + sz / 2); d.push(F.farg(g, c)); };
  // dekket er for det meste skjult av karosseriet: en sylinder med felgen som skive på yttersiden
  function hjul(B, x, y, r, b) { const g = new THREE.CylinderGeometry(r, r, b, 10); g.translate(x, y, r); B.push(F.farg(g, SV));
    const f = new THREE.CircleGeometry(r * .52, 8); f.rotateX(-Math.sign(y) * Math.PI / 2); f.translate(x, y + Math.sign(y) * (b / 2 + .005), r); B.push(F.farg(f, FE)); }
  function fireHjul(B, x1, x2, y, r, b = .24) { for (const [x, s] of [[x1, 1], [x1, -1], [x2, 1], [x2, -1]]) hjul(B, x, s * y, r, b); }
  // støtfangere, grill og lykter foran og bak (L = lengden, w = bredden, z = høyden på lyktene)
  function ender(B, L, w, z, grill = .8) { const h = L / 2;
    for (const e of [-1, 1]) kl(B, e * (h - .03), 0, z - .22, .14, w - .04, .18, SV);
    if (grill) kl(B, h - .02, 0, z, .06, grill, .14, GR);
    for (const s of [-1, 1]) { kl(B, h - .02, s * (w / 2 - .3), z, .05, .32, .13, LYKT); kl(B, -h + .02, s * (w / 2 - .28), z + .05, .05, .28, .12, RØD); } }

  const LAG = {
    sedan(A, B) { F.rundBoks(A, 0, 0, .36, 4.4, 1.78, .54, .2, H, { skrå: .35 });
      F.rundBoks(B, -.32, 0, .9, 2.4, 1.6, .5, .18, GL, { smal: .84, skrå: .95 }); F.rundBoks(A, -.5, 0, 1.34, 1.62, 1.4, .13, .06, H);
      ender(B, 4.4, 1.78, .5); fireHjul(B, 1.35, -1.35, .8, .33); return 4.4; },
    stasjonsvogn(A, B) { F.rundBoks(A, 0, 0, .36, 4.7, 1.8, .56, .2, H, { skrå: .3 });
      F.rundBoks(B, -.58, 0, .92, 3.15, 1.62, .5, .16, GL, { smal: .86, skrå: .9 }); F.rundBoks(A, -.82, 0, 1.38, 2.5, 1.42, .1, .05, H);
      for (const s of [-1, 1]) kl(B, -.82, s * .6, 1.48, 2.2, .04, .05, SV);
      ender(B, 4.7, 1.8, .5); fireHjul(B, 1.45, -1.45, .81, .33); return 4.7; },
    suv(A, B) { F.rundBoks(A, 0, 0, .5, 4.6, 1.9, .66, .2, H, { skrå: .25 });
      F.rundBoks(B, -.42, 0, 1.16, 2.95, 1.72, .5, .16, GL, { smal: .88, skrå: .8 }); F.rundBoks(A, -.62, 0, 1.63, 2.35, 1.52, .1, .05, H);
      for (const s of [-1, 1]) { kl(B, -.62, s * .66, 1.73, 2.0, .04, .06, SV); kl(B, 0, s * .93, .46, 3.0, .06, .14, SV); }
      ender(B, 4.6, 1.9, .72, 1.0); fireHjul(B, 1.42, -1.42, .86, .4, .28); return 4.6; },
    varebil(A, B) { F.rundBoks(A, 0, 0, .4, 5.2, 1.95, .7, .18, H); F.rundBoks(A, -.45, 0, 1.08, 4.25, 1.9, 1.1, .16, H, { smal: .94 });
      // frontruta er en kile fra panseret opp til taket; siderutene i dørene
      F.rundBoks(B, 1.98, 0, 1.1, .92, 1.74, 1.04, .12, GL, { smal: .9, skrå: .8 });
      for (const s of [-1, 1]) { kl(B, 1.22, s * .925, 1.34, .72, .07, .5, GL); kl(B, .78, s * .955, .5, .03, .02, 1.5, SV); kl(B, -1.0, s * .955, .5, .03, .02, 1.6, SV); }
      kl(B, -2.602, 0, .5, .02, .03, 1.6, SV); kl(B, -2.602, 0, 1.2, .02, .5, .06, SV);
      ender(B, 5.2, 1.95, .62, 1.0); fireHjul(B, 1.62, -1.6, .88, .36, .26); return 5.2; },
    pickup(A, B) { F.rundBoks(A, 0, 0, .48, 5.2, 1.85, .6, .18, H, { skrå: .25 });
      F.rundBoks(B, .4, 0, 1.08, 1.95, 1.68, .52, .16, GL, { smal: .86, skrå: .85 }); F.rundBoks(A, .22, 0, 1.56, 1.45, 1.5, .1, .05, H);
      // lasteplanet: karmer i lakk, mørk bunn
      for (const s of [-1, 1]) kl(A, -1.55, s * .885, 1.07, 2.05, .08, .32, H); kl(A, -2.56, 0, 1.07, .08, 1.85, .32, H); kl(B, -1.55, 0, 1.075, 2.0, 1.7, .03, SV);
      ender(B, 5.2, 1.85, .68, 1.0); fireHjul(B, 1.6, -1.62, .84, .4, .28); return 5.2; },
    buss(A, B) { F.rundBoks(A, 0, 0, .42, 12, 2.55, 2.72, .22, H);
      for (const s of [-1, 1]) kl(B, -.3, s * 1.262, 1.55, 10.4, .04, .95, GL);
      kl(B, 5.985, 0, 1.25, .04, 2.25, 1.35, GL); kl(B, -5.985, 0, 1.75, .04, 2.0, .8, GL); kl(B, 5.99, 0, 2.72, .04, 1.7, .26, GUL);
      // dørene på høyre side (−y), mørk list nederst
      for (const x of [4.7, -.6]) kl(B, x, -1.27, .55, 1.1, .04, 2.0, [.1, .12, .15]);
      kl(B, 0, 0, .3, 11.7, 2.45, .14, SV);
      for (const s of [-1, 1]) { kl(B, 5.99, s * .95, .7, .05, .36, .16, LYKT); kl(B, -5.99, s * .95, .8, .05, .3, .3, RØD); }
      fireHjul(B, 3.9, -3.5, 1.1, .5, .34); return 12; },
    traktor(A, B) { kl(B, .25, 0, .55, 3.0, .5, .45, SV);
      F.rundBoks(A, .85, 0, .95, 1.9, .82, .62, .12, H); kl(B, 1.81, 0, 1.05, .03, .6, .4, GR);
      F.rundBoks(B, -.8, 0, 1.25, 1.3, 1.25, 1.25, .1, GL, { smal: .9 }); F.rundBoks(A, -.8, 0, 2.5, 1.5, 1.4, .12, .05, H);
      for (const s of [-1, 1]) { F.rundBoks(A, -.9, s * .86, 1.62, 1.5, .5, .1, .04, H); kl(B, 1.8, s * .28, 1.3, .05, .16, .12, LYKT); kl(B, -1.5, s * .5, 1.7, .05, .14, .1, RØD);
        F.rundHjul(B, -.9, s * .86, .8, .46, FE, GR, 12, s); F.rundHjul(B, 1.25, s * .74, .45, .28, FE, GR, 10, s); }
      const e = new THREE.CylinderGeometry(.045, .045, 1.1, 6); e.rotateX(Math.PI / 2); e.translate(1.1, .32, 2.1); B.push(F.farg(e, SV));
      kl(B, -1.75, 0, .6, .5, .9, .1, SV); return 3.8; },
    // (20. des) traktor med tilhenger: traktoren, og bak den en tippehenger med karmer, drag og to hjul – halvfull av høyballer
    traktorhenger(A, B) { LAG.traktor(A, B); const TRE = [.36, .27, .18], HØY = [.74, .66, .36];
      kl(B, -2.5, 0, .62, 1.5, .1, .1, SV); kl(B, -5.0, 0, .78, 4.2, 2.0, .12, FE);
      for (const s of [-1, 1]) { kl(B, -5.0, s * .98, .9, 4.2, .06, .6, TRE); F.rundHjul(B, -5.4, s * 1.06, .42, .42, FE, GR, 8, s); }
      kl(B, -2.92, 0, .9, .06, 2.0, .6, TRE); kl(B, -7.08, 0, .9, .06, 2.0, .6, TRE); kl(B, -5.4, 0, .5, .12, 1.9, .12, SV);
      for (const [x, y, z] of [[-3.7, -.45, .9], [-3.7, .5, .9], [-4.9, -.4, .9], [-4.9, .5, .9], [-4.3, .05, 1.5], [-6.1, .3, .9]]) kl(B, x, y, z, 1.1, .85, .58, HØY);
      return 9.2; },
  };
  // ENKLE UTGAVER til biler langt unna (parkeringsplassene i byene har hundrevis av biler): samme mål og form i fem–seks klosser
  // (ca. 60–70 trekanter mot 850–950). kropp [L, B, z, h], glass [x, l, b, z, h], tak [x, l, b, z], aksel-x og hjulradius
  const MÅL = {
    sedan: { k: [4.4, 1.78, .36, .54], g: [-.32, 2.3, 1.56, .9, .48], t: [-.5, 1.62, 1.4, 1.36], a: 1.35, r: .33 },
    stasjonsvogn: { k: [4.7, 1.8, .36, .56], g: [-.58, 3.05, 1.58, .92, .48], t: [-.82, 2.5, 1.42, 1.38], a: 1.45, r: .33 },
    suv: { k: [4.6, 1.9, .5, .66], g: [-.42, 2.85, 1.68, 1.16, .48], t: [-.62, 2.35, 1.52, 1.62], a: 1.42, r: .4 },
    varebil: { k: [5.2, 1.95, .4, .7], g: [2.0, .8, 1.7, 1.1, .9], t: [-.45, 4.25, 1.9, 1.1, 1.08], a: 1.6, r: .36 },
    pickup: { k: [5.2, 1.85, .48, .6], g: [.4, 1.85, 1.64, 1.08, .5], t: [.22, 1.45, 1.5, 1.56], a: 1.6, r: .4 },
  };
  function enkel(type, A, B) { const m = MÅL[type], [L, W, z, h] = m.k, g = m.g, t = m.t;
    kl(A, 0, 0, z, L, W, h, H); kl(B, g[0], 0, g[3], g[1], g[2], g[4], GL); kl(A, t[0], 0, t[3], t[1], t[2], t[4] || .1, H);
    // hjulene: en mørk kloss tvers over ved hver aksel, og en mørk list foran og bak
    for (const x of [m.a, -m.a]) kl(B, x, 0, 0, m.r * 2, W + .04, m.r * 2, SV);
    kl(B, 0, 0, z - .1, L + .06, W - .3, .2, SV); return L; }
  // { lakk, rest, L } for en type; bruk = hvem som eier geometrien (hver bruker får sin egen, så den kan frigjøres med utsnittet)
  const G = {};
  function geo(type, bruk = 'p') { if (!LAG[type]) type = 'sedan'; const n = type + ':' + bruk;
    if (!G[n]) { F = Kjoretoy3d.form; const A = [], B = [], L = bruk === 'fjern' && MÅL[type] ? enkel(type, A, B) : LAG[type](A, B); G[n] = { lakk: MODELLER.samle(A), rest: MODELLER.samle(B), L, type }; }
    return G[n]; }
  const trekanter = type => { const g = geo(type, 'mål'); return (g.lakk.attributes.position.count + g.rest.attributes.position.count) / 3; };
  // UTBRENT BIL: skallet av en sedan uten ruter (stolper og tak står igjen), på felgene, svidd som de andre vrakene
  let brent = null;
  function utbrent() { if (brent) return brent; F = Kjoretoy3d.form; const d = [];
    F.rundBoks(d, 0, 0, .2, 4.4, 1.78, .54, .2, H, { skrå: .35 }); F.rundBoks(d, -.5, 0, 1.18, 1.62, 1.4, .1, .05, H);
    for (const s of [-1, 1]) { kl(d, .55, s * .68, .7, .07, .07, .5, H); kl(d, -.5, s * .7, .7, .07, .07, .5, H); kl(d, -1.3, s * .68, .7, .07, .07, .5, H);
      for (const x of [1.35, -1.35]) { const g = new THREE.CylinderGeometry(.21, .21, .2, 8); g.translate(x, s * .8, .2); d.push(F.farg(g, H)); } }
    const p = new THREE.BoxGeometry(1.25, 1.6, .04); p.rotateY(-.5); p.translate(1.25, 0, 1.05); d.push(F.farg(p, H));
    return (brent = Kjoretoy3d.sot(MODELLER.samle(d), .03)); }

  const hash = (x, y) => { let h = (Math.round(x * 3) * 73856093) ^ (Math.round(y * 3) * 19349663); h = (h ^ (h >>> 13)) * 1274126177; return (h ^ (h >>> 16)) >>> 0; };
  // hvilken type en parkert bil er: fargetallet 100+ = traktor og 200+ = traktor med henger (lagt ut ved låver av hus3d), ellers fast etter plassen
  const parkertType = (x, y, fi) => (fi >= 200 ? 'traktorhenger' : fi >= 100 ? 'traktor' : PARKERT[hash(x, y) % PARKERT.length]);
  // PARKERTE BILER: data = [x, y, z, retning, farge] per bil (u.hus.biler). Ett par instansnett per type; nettene legges i R.småMesh.
  // (bilene nærmere midten av utsnittet enn NÆR meter får den fine modellen, resten den enkle – kameraet står nær midten, og utsnittet
  // flytter seg med det. Claudes forslag: 240 m på PC, 160 m på telefon; lavere grafikk = kortere)
  const nærGrense = () => { const mob = typeof VW !== 'undefined' && VW < 900, niv = rot.KVAL && KVAL.nivå; return (mob ? 160 : 240) * (niv === 'lav' ? .5 : niv === 'middels' ? .75 : 1); };
  function parker(R, data, farger) {
    const n = data.length / 5, d = new THREE.Object3D(), c = new THREE.Color(), grupper = {}, nær = nærGrense();
    for (let k = 0; k < n; k++) { const x = data[k * 5], y = data[k * 5 + 1], t = parkertType(x, y, data[k * 5 + 4]), fjern = MÅL[t] && Math.hypot(x, y) > nær; (grupper[t + (fjern ? ':fjern' : '')] || (grupper[t + (fjern ? ':fjern' : '')] = [])).push(k); }
    for (const tn of Object.keys(grupper)) { const I = grupper[tn], t = tn.split(':')[0], g = geo(t, tn.endsWith(':fjern') ? 'fjern' : 'p');
      const mA = new THREE.InstancedMesh(g.lakk, new THREE.MeshLambertMaterial(), I.length), mB = new THREE.InstancedMesh(g.rest, new THREE.MeshLambertMaterial({ vertexColors: true }), I.length);
      I.forEach((k, j) => { const q = k * 5, fi = data[q + 4] | 0; d.position.set(data[q], data[q + 1], data[q + 2]); d.rotation.set(0, 0, data[q + 3]); d.updateMatrix(); mA.setMatrixAt(j, d.matrix); mB.setMatrixAt(j, d.matrix);
        c.setRGB(...(fi >= 100 ? TRAKTORF[fi % 100 % TRAKTORF.length] || TRAKTORF[0] : farger[fi % farger.length])); mA.setColorAt(j, c); });
      for (const m of [mA, mB]) { m.frustumCulled = false; m.userData.kilde = 'biler3d.js'; m.userData.biltype = t; m.userData.fjern = tn.endsWith(':fjern'); R.scene.add(m); R.småMesh.push(m); } }
    return grupper;
  }
  rot.Biler3d = { klar, geo, utbrent, parker, parkertType, trekanter, nærGrense, enkleTyper: Object.keys(MÅL), typer: Object.keys(LAG), PARKERT, TRAFIKK, TRAKTORF };
})(window);
