/* Riksbrudd – tak over jernbanesporene i 3D (20. des 2026, feil funnet ved Bryne stasjon: perrongtaket sto som et langt, massivt hus
 * tvers over sporene). I kartdataene er et perrongtak (OpenStreetMap «building=roof») et bygg som alle andre. Et bygg som ligger over
 * et jernbanespor (minst tre prøvepunkter på sporet inne i omrisset, ikke høyere enn 12 m, og uten bygningstype fra Matrikkelen –
 * lokstaller og stasjonshaller er ekte bygg), tegnes derfor ikke som hus: hus3d i
 * index.html hopper over det (Sportak3d.test) og legger det i u.sportak, og her blir det et flatt tak på stolper – stolpene langs
 * kantene, aldri i sporet. Spor i tunnel teller ikke (bygg oppå en tunnel er vanlige bygg). Du går rett under taket.
 * Det samme gjelder perrongtak som står VED SIDEN AV sporet (på perrongen): et langt, smalt bygg uten bygningstype fra Matrikkelen
 * tett inntil sporet – det får én rad stolper midt under taket.
 * Reglene øverst er uten DOM (pipeline/fliser/test_sportak3d.js). Bare når jernbanen vises i 3D (S ≤ 2200, «Jernbane» på, utveg-flisene
 * finnes) – ellers tegnes byggene som før. Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { minPunkt: 3, steg: 3, maksHøyde: 12, takHøyde: [4.4, 6.5], tykk: .35, stolpe: 8, sporFri: 2.1, inn: .5, celle: 24, maks: 60,
    perrong: { lengde: 20, bredde: 9, nær: 7, minPunkt: 8, typer: [1, 5] } };
  // prøvepunkter langs linjene, hver `steg` meter: linjer = [[[x, y], …], …] -> [[x, y], …]
  function prøvepunkter(linjer, steg = REGLER.steg) {
    const ut = [];
    for (const L of linjer || []) for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / steg));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) ut.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    return ut;
  }
  // rutenett over punktene, så et omriss bare prøves mot punktene i nærheten
  function rutenett(punkter, celle = REGLER.celle) { const M = new Map(); for (const p of punkter) { const k = Math.floor(p[0] / celle) + ',' + Math.floor(p[1] / celle); if (!M.has(k)) M.set(k, []); M.get(k).push(p); } return { celle, M, n: punkter.length }; }
  function inni(P, x, y) { let inne = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inne = !inne; } return inne; }
  // hvor mange prøvepunkter som ligger inne i omrisset P (stopper ved `nok`)
  function antallInni(P, G, nok = Infinity) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of P) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    let n = 0; const c = G.celle;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(y0 / c); j <= Math.floor(y1 / c); j++) { const L = G.M.get(i + ',' + j); if (!L) continue;
      for (const p of L) if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1 && inni(P, p[0], p[1]) && ++n >= nok) return n; }
    return n;
  }
  // er bygget et tak over sporet? P = omrisset, h = byggets høyde, G = rutenettet med prøvepunktene
  function erTak(P, h, G) { return !!(G && G.n && P && P.length >= 3 && !(h > REGLER.maksHøyde) && antallInni(P, G, REGLER.minPunkt) >= REGLER.minPunkt); }
  // Perrongtak ved siden av sporet (Bryne stasjon: et 70 m langt og 6,5 m bredt «uthus» på perrongen mellom sporene): et langt, smalt
  // bygg uten bygningstype fra Matrikkelen (e.mt mangler – tak er ikke bygg der) av typen uthus/annet, med minst åtte prøvepunkter
  // (24 m spor) innen 7 m fra omrisset. e = byggets egenskaper ({ t, mt }). Lagerbygg og lokstaller langs sporet har type og er hus.
  function mål(P) { let A = 0, L = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; for (let j = i + 1; j < P.length; j++) L = Math.max(L, Math.hypot(P[j][0] - a[0], P[j][1] - a[1])); }
    A = Math.abs(A) / 2; return { areal: A, lengde: L, bredde: L > 0 ? A / L : 0 }; }
  function kantAvstand(P, x, y) { let d = Infinity; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)) : 0;
    d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y)); } return d; }
  function antallNær(P, G, r, nok = Infinity) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of P) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    x0 -= r; y0 -= r; x1 += r; y1 += r; let n = 0; const c = G.celle;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(y0 / c); j <= Math.floor(y1 / c); j++) { const L = G.M.get(i + ',' + j); if (!L) continue;
      for (const p of L) if (p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1 && (inni(P, p[0], p[1]) || kantAvstand(P, p[0], p[1]) <= r) && ++n >= nok) return n; }
    return n;
  }
  function erPerrongtak(P, e, G) { const R = REGLER.perrong; if (!G || !G.n || !P || P.length < 3 || !e || e.mt || !R.typer.includes(e.t | 0) || (e.h || 0) > REGLER.maksHøyde) return false;
    const m = mål(P); return m.lengde >= R.lengde && m.bredde <= R.bredde && antallNær(P, G, R.nær, R.minPunkt) >= R.minPunkt; }
  // stolpene under et perrongtak: én rad midt under taket langs den lengste kanten, hver `stolpe` meter
  function midtstolper(P) {
    let mx = 0, my = 0, best = 0, ux = 1, uy = 0; for (const p of P) { mx += p[0]; my += p[1]; } mx /= P.length; my /= P.length;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; ux = (b[0] - a[0]) / l; uy = (b[1] - a[1]) / l; } }
    let s0 = Infinity, s1 = -Infinity; for (const p of P) { const t = (p[0] - mx) * ux + (p[1] - my) * uy; if (t < s0) s0 = t; if (t > s1) s1 = t; }
    const ut = [], n = Math.max(1, Math.round((s1 - s0 - 4) / REGLER.stolpe)); for (let k = 0; k <= n; k++) { const t = s0 + 2 + (s1 - s0 - 4) * k / n; ut.push([mx + ux * t, my + uy * t]); }
    return ut;
  }
  // Stolpene: i hjørnene og hver `stolpe` meter langs kantene, trukket `inn` mot midten av omrisset; aldri nærmere et spor enn
  // sporFri (avst(x, y) = meter til nærmeste spor). Gir [[x, y], …].
  function stolper(P, avst) {
    let mx = 0, my = 0; for (const p of P) { mx += p[0]; my += p[1]; } mx /= P.length; my /= P.length; const ut = [];
    const legg = (x, y) => { const d = Math.hypot(mx - x, my - y) || 1, k = Math.min(REGLER.inn, d * .4) / d, px = x + (mx - x) * k, py = y + (my - y) * k;
      if (avst(px, py) < REGLER.sporFri || ut.some(q => Math.hypot(q[0] - px, q[1] - py) < 1.5)) return; ut.push([px, py]); };
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / REGLER.stolpe));
      for (let k = 0; k < n; k++) legg(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); }
    return ut;
  }
  // høyden på taket over bakken (byggets høyde, men som et perrongtak: mellom 4,4 og 6,5 m)
  const takHøyde = h => Math.max(REGLER.takHøyde[0], Math.min(REGLER.takHøyde[1], h || 0));

  const Sportak3d = { REGLER, prøvepunkter, rutenett, inni, antallInni, erTak, mål, kantAvstand, antallNær, erPerrongtak, midtstolper, stolper, takHøyde, antall: () => tall, nett: () => mesh };
  rot.Sportak3d = Sportak3d; if (typeof module !== 'undefined') module.exports = Sportak3d;
  let mesh = null, tall = { tak: 0, stolper: 0 };
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  // ---------- prøven hus3d bruker: sporene i utsnittet fra utveg-flisene (de samme som spill/bane3d.js henter) ----------
  // Gir en funksjon (P, h, e) -> 'over' (tak over sporet) | 'perrong' (perrongtak ved siden av sporet) | null, eller null når
  // jernbanen ikke vises i 3D.
  Sportak3d.test = async u => {
    if (!u || u.S > 2200 || typeof VIS === 'undefined' || !VIS.bane || typeof LAGFILER === 'undefined' || !LAGFILER || !LAGFILER.utveg) return null;
    const z = 11, sp = span(z), [x0, y0, x1, y1] = flisområde([u.cx - u.S, u.cy - u.S, u.cx + u.S, u.cy + u.S], z), fl = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fl.push(hentFlis('utveg', z, x, y).then(t => [x, y, t]));
    const linjer = [];
    for (const [x, y, t] of await Promise.all(fl)) { if (!t || !t.bane) continue; const mx = G.x0 + x * sp, my = G.y0 - y * sp, e = t.bane.ext || 4096;
      // spor i tunnel (u = 1) teller ikke: bygg oppå en tunnel er vanlige bygg
      for (const o of t.bane.obj) if (!o.e.u) for (const d of o.deler) linjer.push(d.map(([a, b]) => [mx + a / e * sp - u.cx, my - b / e * sp - u.cy])); }
    if (!linjer.length) return null;
    const R = rutenett(prøvepunkter(linjer)); let n = 0;
    // et bygg med bygningstype fra Matrikkelen (e.mt) er et ekte bygg (lokstall, stasjonshall) og tegnes som hus selv om sporet går inn i det
    return (P, h, e) => { if (n >= REGLER.maks) return null; const slag = !(e && e.mt) && erTak(P, h, R) ? 'over' : erPerrongtak(P, e, R) ? 'perrong' : null; if (slag) n++; return slag; };
  };

  // ---------- visningen: ett nett for alle takene (plate, kant, underside og stolper) ----------
  KROKER.sett3d.push((u, R) => vis(R, u, u.sportak));
  function vis(R, u, A) {
    if (mesh) { R.scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; } tall = { tak: 0, stolper: 0 };
    if (!A || !A.length || !u) return;
    const pos = [], kol = [], zb = (x, y) => (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R3.EX;
    const tre = (a, b, c, f) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let k = 0; k < 3; k++) kol.push(f[0], f[1], f[2]); };
    const fire = (a, b, c, d, f) => { tre(a, b, c, f); tre(a, c, d, f); };
    const TAK = [.4, .42, .44], KANT = [.86, .86, .84], UNDER = [.7, .7, .68], STÅL = [.5, .52, .54];
    const avst = (x, y) => (rot.Stasjon3d && Stasjon3d.sporAvstand && u.baner && u.baner.length ? Stasjon3d.sporAvstand(u.baner, x, y) : Infinity);
    let nStolper = 0;
    for (const t of A) { const P = t.P; let z0 = -Infinity; for (const p of P) z0 = Math.max(z0, zb(p[0], p[1]));
      const zt = z0 + takHøyde(t.h), zu = zt - REGLER.tykk, V = P.map(p => new THREE.Vector2(p[0], p[1]));
      let I; try { I = THREE.ShapeUtils.triangulateShape(V, []); } catch (e) { I = []; }
      for (const [a, b, c] of I) { tre([P[a][0], P[a][1], zt], [P[b][0], P[b][1], zt], [P[c][0], P[c][1], zt], TAK); tre([P[a][0], P[a][1], zu], [P[c][0], P[c][1], zu], [P[b][0], P[b][1], zu], UNDER); }
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; fire([a[0], a[1], zu], [b[0], b[1], zu], [b[0], b[1], zt], [a[0], a[1], zt], KANT); }
      for (const [x, y] of (t.slag === 'perrong' ? midtstolper(P) : stolper(P, avst))) { const g = zb(x, y) - .3, s = .11; nStolper++;
        const H = [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s]];
        for (let i = 0; i < 4; i++) { const a = H[i], b = H[(i + 1) % 4]; fire([a[0], a[1], g], [b[0], b[1], g], [b[0], b[1], zu], [a[0], a[1], zu], STÅL); } } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(kol, 3)); geo.computeVertexNormals();
    mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.userData.kilde = 'sportak3d.js'; R.scene.add(mesh);
    tall = { tak: A.length, stolper: nStolper };
  }
  Sportak3d.vis = vis;
})(typeof window !== 'undefined' ? window : globalThis);
