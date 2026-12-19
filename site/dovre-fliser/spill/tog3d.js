/* Riksbrudd – forlatte tog på sporene i 3D (20. des 2026, brukeren: «lag enda flere 3D-modeller»; docs/modeller-liste.md nr. 208
 * togvogner og 209 godsvogner).
 *
 * Etter kollapsen går det ingen tog, men de står der de stoppet. Sporene i 3D (spill/bane3d.js, u.baner) får her og der et tog:
 * landet er delt i ruter på 500 m, og en rute med spor har et tog med en fast sjanse (større i tettstedene). Toget står der sporet
 * er nærmest midten av ruta og strekker seg framover langs sporet – persontog (lok og 2–5 vogner), godstog (lok og 3–8 vogner av
 * lukket vogn, tankvogn, tømmervogn og containervogn) eller en rekke hensatte godsvogner uten lok. Elektrisk bane får el-lok med
 * strømavtaker, ellers diesellok. Toget stopper foran en veg som krysser sporet. Samme sted gir samme tog (hash av ruta).
 * Vognene stopper deg når du går (R3.hindre). Reglene øverst er uten DOM (pipeline/fliser/test_tog3d.js); visningen har ett
 * instansnett per vogntype (KROKER.bygg3d og sett3d, bare der sporene tegnes: S ≤ 2200). Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { rute: 500, sjanse: .16, sjanseBy: .42, kobling: .9, kant: 3, maksTog: 4, maksVogner: 30, skinne: .5 };
  // lengde over buffere (m)
  const VOGNER = { ellok: { l: 18.5 }, diesellok: { l: 16.5 }, person: { l: 24 }, gods: { l: 14 }, tank: { l: 14 }, tømmer: { l: 14 }, container: { l: 14 } };
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // Hvilke vogner toget har. f: et tall 0–1 (fast per rute), el: elektrisk bane. Gir en liste av vogntyper, forrest først.
  function sett(f, el) {
    const r = k => hash(Math.floor(f * 1e6), k, 5), lok = el ? 'ellok' : 'diesellok', slag = r(1);
    if (slag < .38) { const n = 2 + Math.floor(r(2) * 4), ut = [lok]; for (let i = 0; i < n; i++) ut.push('person'); return ut; }
    const G = ['gods', 'gods', 'tank', 'tømmer', 'container'], n = 3 + Math.floor(r(3) * 6), ut = slag < .8 ? [lok] : [];
    // godsvogner kommer gjerne i grupper av samme slag
    let t = G[Math.floor(r(4) * G.length)]; for (let i = 0; i < n; i++) { if (r(10 + i) < .45) t = G[Math.floor(r(30 + i) * G.length)]; ut.push(t); }
    return ut;
  }
  // samlet lengde langs en linje P ([[x, y, z], …]) fram til hvert punkt
  function lengder(P) { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return L; }
  // punktet s meter ut langs linja (L = lengder(P)); utenfor endene gis endepunktet
  function langs(P, L, s) {
    if (s <= 0) return P[0].slice(); const n = P.length; if (s >= L[n - 1]) return P[n - 1].slice();
    let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= s) a = m; else b = m; }
    const t = (s - L[a]) / ((L[b] - L[a]) || 1), p = P[a], q = P[b]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, (p[2] || 0) + ((q[2] || 0) - (p[2] || 0)) * t];
  }
  // Vognene i et persontog har samme farge (f er lik for alle personvognene i toget); godsvogner og lok har hver sin.
  // Togene i utsnittet. baner: [{ P, el }] (u.baner), o: { cx, cy (utsnittets midte i kartets meter), by(x, y), opptatt(x, y),
  // maksTog, maksVogner, sjanse (til prøving: 1 = tog i hver rute) }. Gir [{ vogner: [{ type, x, y, z, a (retning), st (stigning), f (0–1) }], bane, fra, til }].
  function plasser(baner, o = {}) {
    const R = REGLER, cx = o.cx || 0, cy = o.cy || 0, ruter = new Map();
    baner.forEach((b, bi) => { const P = b.P;
      for (let i = R.kant; i < P.length - R.kant; i++) { const X = P[i][0] + cx, Y = P[i][1] + cy, rx = Math.floor(X / R.rute), ry = Math.floor(Y / R.rute), k = rx + ',' + ry,
        d = Math.hypot(X - (rx + .5) * R.rute, Y - (ry + .5) * R.rute), e = ruter.get(k); if (!e || d < e.d) ruter.set(k, { bi, i, d, rx, ry }); } });
    // nærmest midten av utsnittet først (da er det de samme togene som blir med når taket nås), ellers etter ruta
    const K = [...ruter.values()].sort((p, q) => { const dp = Math.hypot((p.rx + .5) * R.rute - cx, (p.ry + .5) * R.rute - cy), dq = Math.hypot((q.rx + .5) * R.rute - cx, (q.ry + .5) * R.rute - cy); return dp - dq || p.rx - q.rx || p.ry - q.ry; });
    const tog = [], brukt = new Map(); let antall = 0; const maksTog = o.maksTog || R.maksTog, maksVogner = o.maksVogner || R.maksVogner;
    for (const k of K) {
      if (tog.length >= maksTog || antall >= maksVogner) break;
      const b = baner[k.bi], P = b.P, p0 = P[k.i], iBy = o.by ? !!o.by(p0[0], p0[1]) : false;
      if (hash(k.rx, k.ry, 11) >= (o.sjanse !== undefined ? o.sjanse : iBy ? R.sjanseBy : R.sjanse)) continue;
      const L = b.L || (b.L = lengder(P)), slutt = L[P.length - 1] - 4, typer = sett(hash(k.rx, k.ry, 12), !!b.el), vogner = []; let s = L[k.i];
      for (let v = 0; v < typer.length && antall + vogner.length < maksVogner; v++) { const t = typer[v], l = VOGNER[t].l; if (s + l > slutt) break;
        const a = langs(P, L, s + l * .15), c = langs(P, L, s + l * .85), m = langs(P, L, s + l / 2);
        if (o.opptatt && (o.opptatt(a[0], a[1]) || o.opptatt(m[0], m[1]) || o.opptatt(c[0], c[1]))) break;
        const dx = c[0] - a[0], dy = c[1] - a[1], dl = Math.hypot(dx, dy) || 1;
        vogner.push({ type: t, x: (a[0] + c[0]) / 2, y: (a[1] + c[1]) / 2, z: (a[2] + c[2]) / 2 + R.skinne, a: Math.atan2(dy, dx), st: Math.atan2(c[2] - a[2], dl), f: t === 'person' ? hash(k.rx, k.ry, 14) : hash(k.rx * 31 + v, k.ry, 13) });
        s += l + R.kobling; }
      if (vogner.length < 2) continue;
      // to tog på samme spor står ikke i hverandre
      const fra = L[k.i], til = s, B = brukt.get(k.bi) || []; if (B.some(([f, t]) => fra < t + 12 && til > f - 12)) continue;
      B.push([fra, til]); brukt.set(k.bi, B); tog.push({ vogner, bane: k.bi, fra, til }); antall += vogner.length;
    }
    return tog;
  }
  // vognas omriss på bakken (til hindringene): et rektangel l × 3 m
  function omriss(v) { const l = VOGNER[v.type].l / 2, w = 1.5, c = Math.cos(v.a), s = Math.sin(v.a); return [[-l, -w], [l, -w], [l, w], [-l, w]].map(([p, q]) => [v.x + c * p - s * q, v.y + s * p + c * q]); }

  const Tog3d = { REGLER, VOGNER, hash, sett, lengder, langs, plasser, omriss, antall: () => tall, nett: () => mesh, modell: t => (typeof THREE !== 'undefined' ? geo(t) : null) };
  rot.Tog3d = Tog3d; if (typeof module !== 'undefined') module.exports = Tog3d;
  let mesh = [], tall = { tog: 0, vogner: 0 };
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  const mobil = () => typeof VW !== 'undefined' && VW < 900;
  // ---------- hvor togene står (etter at bane3d.js har lagt sporene i u.baner) ----------
  KROKER.bygg3d.push(async u => {
    u.tog3d = null; if (!u.baner || !u.baner.length || u.S > 2200) return;
    const tog = plasser(u.baner, { cx: u.cx, cy: u.cy, by: u.iBy || null, opptatt: (x, y) => !!((u.påVeg && u.påVeg(x, y)) || (u.vegNær && u.vegNær(x, y))),
      maksTog: mobil() ? 2 : REGLER.maksTog, maksVogner: mobil() ? 14 : REGLER.maksVogner });
    u.tog3d = { tog, vogner: [].concat(...tog.map(t => t.vogner)) };
  });

  // ---------- modellene: lengderetningen er +x, z = 0 er skinnetoppen ----------
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z + sz / 2); return farg(g, c); };
  // sylinder med aksen langs x (lengde l), midt i (x, y, z)
  const rør = (c, x, y, z, r, l, seg = 12, sz = 1) => { const g = new THREE.CylinderGeometry(r, r, l, seg); g.rotateZ(Math.PI / 2); if (sz !== 1) g.scale(1, 1, sz); g.translate(x, y, z); return farg(g, c); };
  // stag mellom to punkter
  const stag = (c, a, b, t = .06) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1, g = new THREE.BoxGeometry(l, t, t);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return farg(g, c); };
  const SV = [.13, .13, .14], STÅL = [.3, .31, .32], RUST = [.42, .27, .2], GLASS = [.16, .2, .24], H = [1, 1, 1];
  // boggi med fire hjul (hjulene står på skinnetoppen), og buffere/kobling i hver ende
  function boggi(L, x, aksel = 1.1) { L.push(fb(SV, x, 0, .3, aksel * 2 + 1.1, 2.1, .42));
    for (const dx of [-aksel, aksel]) for (const sy of [-1, 1]) { const g = new THREE.CylinderGeometry(.46, .46, .13, 12); g.translate(x + dx, sy * .75, .46); L.push(farg(g, STÅL)); } }
  function ender(L, l, z = 1.05) { for (const sx of [-1, 1]) { for (const sy of [-1, 1]) L.push(rør(STÅL, sx * (l / 2 - .22), sy * .88, z, .1, .44, 8), rør(SV, sx * (l / 2 - .02), sy * .88, z, .2, .06, 10)); L.push(fb(SV, sx * (l / 2 - .2), 0, z - .28, .4, .3, .22)); } }
  const GEO = {};
  function geo(t) {
    if (GEO[t]) return GEO[t]; const L = [], l = VOGNER[t].l, k = l - .9;
    if (t === 'person') {
      // personvogn: vognkasse i vognas farge (instansfargen), grått tak, mørkt vindusbånd og dører i hver ende
      boggi(L, -l / 2 + 3.4); boggi(L, l / 2 - 3.4); ender(L, l);
      L.push(fb(SV, 0, 0, .62, k - 5.5, 2.3, .42), fb(H, 0, 0, 1.0, k, 2.9, 1.15), fb(H, 0, 0, 2.95, k, 2.9, .65), fb([.5, .5, .5], 0, 0, 2.15, k, 2.86, .8));
      L.push(rør([.36, .37, .38], 0, 0, 3.6, 1.45, k, 14, .34));
      for (const sy of [-1, 1]) { const n = 9, w = (k - 5) / n; for (let q = 0; q < n; q++) L.push(fb(GLASS, -((n - 1) / 2) * w + q * w, sy * 1.44, 2.18, w - .42, .04, .74));
        for (const sx of [-1, 1]) L.push(fb([.78, .78, .76], sx * (k / 2 - 1.2), sy * 1.455, 1.02, .95, .03, 2.3), fb(GLASS, sx * (k / 2 - 1.2), sy * 1.47, 2.2, .5, .03, .7));
        L.push(fb([.8, .78, .7], 0, sy * 1.455, 1.72, k - .1, .02, .12)); }
      for (const sx of [-1, 1]) L.push(fb(SV, sx * (k / 2 + .12), 0, 1.1, .26, 1.5, 2.3));
    } else if (t === 'ellok' || t === 'diesellok') {
      boggi(L, -l / 2 + 3.6, 1.35); boggi(L, l / 2 - 3.6, 1.35); ender(L, l); L.push(fb(SV, 0, 0, .62, k - 6.5, 2.4, .5));
      if (t === 'ellok') {
        // el-lok: kasse med skrå front i begge ender, frontruter, takutstyr og strømavtaker (senket på den ene, oppe på den andre)
        L.push(fb(H, 0, 0, 1.0, k - 1.6, 2.95, 2.75), fb([.3, .31, .33], 0, 0, 3.75, k - 3.2, 2.5, .22));
        for (const sx of [-1, 1]) { L.push(fb(H, sx * (k / 2 - .4), 0, 1.0, .8, 2.9, 1.3));
          const f = new THREE.BoxGeometry(1.1, 2.86, 1.5); f.rotateY(sx * .32); f.translate(sx * (k / 2 - .62), 0, 2.95); L.push(farg(f, H));
          const r = new THREE.BoxGeometry(.06, 2.3, .86); r.rotateY(sx * .32); r.translate(sx * (k / 2 - .2), 0, 2.98); L.push(farg(r, GLASS));
          for (const sy of [-1, 1]) L.push(fb(GLASS, sx * (k / 2 - 1.6), sy * 1.48, 2.5, .8, .03, .7), fb([.95, .93, .8], sx * (k / 2 + .01), sy * .9, 1.35, .04, .26, .2));
          L.push(fb([.85, .7, .12], sx * (k / 2 + .01), 0, 1.0, .03, 2.9, .28), fb(STÅL, sx * 3.4, 0, 3.97, 2.2, 1.5, .18)); }
        for (const sy of [-1, 1]) for (let q = -2; q <= 2; q++) L.push(fb(SV, q * 1.9, sy * 1.485, 2.2, 1.0, .02, .7));
        // strømavtakeren foran er oppe (5,4 m over skinnetoppen), den bak ligger nede
        const P1 = [3.4, 0, 4.15]; L.push(stag(STÅL, P1, [2.5, 0, 4.85], .07), stag(STÅL, [2.5, 0, 4.85], [3.5, 0, 5.36], .06), fb(SV, 3.5, 0, 5.34, .3, 1.7, .06));
        L.push(stag(STÅL, [-3.9, 0, 4.2], [-2.7, 0, 4.36], .07), fb(SV, -2.9, 0, 4.36, .3, 1.7, .06));
      } else {
        // diesellok: gangbord, langt panser, førerhus bak midten og kort panser, med eksos og rekkverk
        L.push(fb(STÅL, 0, 0, 1.0, k, 2.9, .22), fb(H, 1.9, 0, 1.22, k - 6.6, 2.1, 2.1), fb(H, -3.2, 0, 1.22, 2.9, 2.85, 2.7), fb(H, -6.1, 0, 1.22, 2.6, 2.1, 1.7), fb([.3, .31, .33], -3.2, 0, 3.92, 3.2, 2.95, .14));
        for (const sy of [-1, 1]) { L.push(fb(GLASS, -3.2, sy * 1.435, 2.9, 2.1, .03, .75)); for (let q = 0; q < 5; q++) L.push(fb(SV, -.6 + q * 1.5, sy * 1.06, 1.9, 1.0, .02, 1.0));
          L.push(stag(STÅL, [-k / 2 + .1, sy * 1.4, 2.05], [k / 2 - .1, sy * 1.4, 2.05], .05)); for (let q = 0; q < 6; q++) L.push(fb(STÅL, -k / 2 + .2 + q * (k - .4) / 5, sy * 1.4, 1.22, .05, .05, .84)); }
        for (const sx of [-1, 1]) L.push(fb(GLASS, -3.2 + sx * 1.46, 0, 2.9, .03, 2.2, .75), fb([.85, .7, .12], sx * (k / 2), 0, 1.0, .05, 2.9, .5), fb([.95, .93, .8], sx * (k / 2 + .03), 0, 2.0, .04, .3, .22));
        L.push(fb(SV, 4.2, 0, 3.32, .5, .5, .5), fb(SV, 1.2, 0, 3.32, 1.6, 1.4, .16), fb(SV, 6.9, 0, 1.4, .1, 1.9, 1.6));
      }
    } else {
      // godsvognene: to boggier og en ramme
      boggi(L, -l / 2 + 2.6, .9); boggi(L, l / 2 - 2.6, .9); ender(L, l); L.push(fb(SV, 0, 0, .78, k, 2.5, .3));
      if (t === 'gods') { L.push(fb(H, 0, 0, 1.08, k - .2, 2.8, 2.55), rør([.4, .41, .42], 0, 0, 3.6, 1.4, k - .2, 12, .2));
        for (const sy of [-1, 1]) { L.push(fb([.82, .82, .82], 0, sy * 1.41, 1.2, 4.2, .04, 2.3), fb(SV, 0, sy * 1.435, 1.14, 4.6, .03, .08), fb(SV, 0, sy * 1.435, 3.5, 4.6, .03, .08));
          for (const q of [-5.2, -3.6, 3.6, 5.2]) L.push(fb([.7, .7, .7], q, sy * 1.41, 1.1, .1, .04, 2.5)); } }
      else if (t === 'tank') { L.push(rør(H, 0, 0, 2.55, 1.42, k - 2.6, 16));
        for (const sx of [-1, 1]) { const g = new THREE.SphereGeometry(1.42, 12, 8); g.scale(.38, 1, 1); g.translate(sx * (k / 2 - 1.3), 0, 2.55); L.push(farg(g, H)); L.push(fb(SV, sx * 3.6, 0, 1.08, .5, 2.4, .5)); }
        const dom = new THREE.CylinderGeometry(.45, .45, .4, 12); dom.rotateX(Math.PI / 2); dom.translate(0, 0, 4.1); L.push(farg(dom, STÅL));
        L.push(fb(STÅL, 0, 0, 3.95, 3.2, .7, .05), fb(SV, 0, 1.44, 2.5, k - 3, .03, .1), fb(SV, 0, -1.44, 2.5, k - 3, .03, .1));
        for (const q of [-.35, .35]) L.push(stag(STÅL, [1.7, 1.2 + q * .0, 1.1], [1.7, .5, 3.95], .05)); L.push(fb([.85, .45, .1], k / 2 - 2.3, 1.36, 2.2, .7, .03, .5)); }
      else if (t === 'tømmer') { for (const q of [-5, -2.5, 0, 2.5, 5]) for (const sy of [-1, 1]) L.push(fb(RUST, q, sy * 1.3, 1.08, .14, .14, 2.3));
        const T = [[.47, .34, .2], [.52, .38, .23], [.43, .31, .18]]; let n = 0;
        for (let rad = 0; rad < 4; rad++) for (let q = 0; q < 5 - (rad % 2); q++) { const r = .22 + ((n * 7) % 5) * .012, g = new THREE.CylinderGeometry(r, r * .9, k - 1.2 - ((n * 5) % 4) * .25, 7); g.rotateZ(Math.PI / 2);
          g.translate(((n * 3) % 5 - 2) * .08, -1.0 + q * .5 + (rad % 2) * .25, 1.32 + rad * .42); L.push(farg(g, T[n % 3])); n++; } }
      else { // containervogn: to containere (rustrød og blå) på flatvogna
        const C = [[.5, .2, .14], [.16, .3, .46]]; [-3.15, 3.15].forEach((x, q) => { L.push(fb(C[q], x, 0, 1.08, 6.06, 2.44, 2.59), fb([C[q][0] * .7, C[q][1] * .7, C[q][2] * .7], x + 3.04, 0, 1.2, .02, 2.2, 2.3));
          for (let r = -2; r <= 2; r++) L.push(fb([C[q][0] * .8, C[q][1] * .8, C[q][2] * .8], x + r * 1.1, 0, 3.67, .06, 2.44, .03)); }); }
    }
    return (GEO[t] = MODELLER.samle(L));
  }
  // Vognfarger (instansfargen ganges med modellens farger): dempede, værslitte. Lok, personvogner og lukkede godsvogner har
  // vognkassen hvit i modellen og får fargen her; tømmer- og containervogner får bare et svakt skjær.
  const FARGER = { person: [[.5, .16, .14], [.2, .27, .36], [.36, .38, .36]], ellok: [[.56, .17, .13], [.2, .3, .25], [.24, .26, .3]], diesellok: [[.6, .42, .1], [.52, .17, .13], [.2, .3, .38]],
    gods: [[.45, .22, .16], [.36, .3, .22], [.3, .33, .32]], tank: [[.42, .43, .44], [.2, .2, .21], [.5, .46, .36]], tømmer: [[.9, .88, .84]], container: [[.92, .9, .88]] };

  KROKER.sett3d.push((u, R) => vis(R, u.tog3d));
  // setter togene A = { tog, vogner } i scenen (og tar bort dem som sto der); A = null tar bare bort
  function vis(R, A) {
    for (const m of mesh) { R.scene.remove(m); if (m.material.dispose) m.material.dispose(); } mesh = []; tall = { tog: 0, vogner: 0 };
    if (R.hindre) for (const [k, l] of R.hindre) { const f = l.filter(q => !q.tog); if (f.length !== l.length) { if (f.length) R.hindre.set(k, f); else R.hindre.delete(k); } }
    if (!A || !A.vogner.length || !rot.MODELLER || !MODELLER.samle) return;
    const d = new THREE.Object3D(), c = new THREE.Color(); d.rotation.order = 'ZYX';
    for (const t in VOGNER) { const V = A.vogner.filter(v => v.type === t); if (!V.length) continue;
      const m = new THREE.InstancedMesh(geo(t), new THREE.MeshLambertMaterial({ vertexColors: true }), V.length), F = FARGER[t];
      V.forEach((v, k) => { d.position.set(v.x, v.y, v.z); d.rotation.set(0, -v.st, v.a); d.updateMatrix(); m.setMatrixAt(k, d.matrix);
        const f = F[Math.floor(v.f * F.length) % F.length], s = .82 + ((v.f * 97) % 1) * .18; m.setColorAt(k, c.setRGB(f[0] * s, f[1] * s, f[2] * s)); });
      m.frustumCulled = false; m.userData.kilde = 'tog3d.js'; m.userData.tog = t; R.scene.add(m); mesh.push(m); }
    // vognene stopper deg når du går
    if (R.hindre) for (const v of A.vogner) { const P = omriss(v), n = new Set(P.map(([x, y]) => Math.floor(x / 20) + ',' + Math.floor(y / 20))); n.add(Math.floor(v.x / 20) + ',' + Math.floor(v.y / 20));
      for (const k of n) { if (!R.hindre.has(k)) R.hindre.set(k, []); R.hindre.get(k).push({ P, tog: true }); } }
    tall = { tog: A.tog.length, vogner: A.vogner.length };
  }
  Tog3d.vis = vis;
})(typeof window !== 'undefined' ? window : globalThis);
