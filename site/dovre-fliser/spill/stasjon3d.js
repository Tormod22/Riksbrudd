/* Riksbrudd – perronger ved jernbanestasjonene i 3D (20. des 2026, brukeren: «lag enda flere 3D-modeller»; docs/modeller-liste.md
 * nr. 207 jernbanestasjon).
 *
 * Stasjonsbygningene finnes fra før (husene i kartet), men sporet gikk forbi dem uten perrong. Bygg som Matrikkelen kaller
 * jernbanestasjon (bygningstype 412) og som står nær et spor (spill/bane3d.js, u.baner), får en perrong langs det nærmeste sporet,
 * på byggets side: asfaltdekke med kantstein og gul sikkerhetslinje, rampe ned i hver ende, leskur, benker, lykter, klokke,
 * billettautomat og stasjonsskilt med navnet på tettstedet. Går det et spor til like ved siden av, får det en smalere perrong på
 * utsiden. Perrongen kuttes der den ville gått inn i et hus, over en veg eller oppå et annet spor. Du kan gå opp på perrongen
 * (rampene). Reglene øverst er uten DOM (pipeline/fliser/test_stasjon3d.js); visningen er ett nett for dekket og ett instansnett
 * per slag utstyr (KROKER.bygg3d og sett3d, bare der sporene tegnes: S ≤ 2200). Tallene er Claudes forslag. */
(function (rot) {
  'use strict';
  const REGLER = { koder: [412], maksAvstand: 60, kant: 1.7, bredde: 3.6, smal: 2.3, høyde: .55, skinne: .5, steg: 4, rampe: 7, minLengde: 32,
    lengde: [70, 150], ende: 6, maks: 4, spor2: [3.4, 7.5], sporFri: 2.3, lykt: 22 };
  const hash = (a, b, c = 0) => { let h = (Math.round(a) * 73856093) ^ (Math.round(b) * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function lengder(P) { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return L; }
  function langs(P, L, s) {
    if (s <= 0) return P[0].slice(); const n = P.length; if (s >= L[n - 1]) return P[n - 1].slice();
    let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= s) a = m; else b = m; }
    const t = (s - L[a]) / ((L[b] - L[a]) || 1), p = P[a], q = P[b]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, (p[2] || 0) + ((q[2] || 0) - (p[2] || 0)) * t];
  }
  // Nærmeste punkt på linja P til (x, y): { s (meter ut langs linja), d (avstand), x, y, z, tx, ty (retningen), side (+1 = punktet
  // ligger til venstre for kjøreretningen, −1 til høyre) }.
  function nær(P, L, x, y) {
    let best = null;
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; if (!l2) continue;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)), px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(x - px, y - py);
      if (!best || d < best.d) { const l = Math.sqrt(l2); best = { s: L[i - 1] + l * t, d, x: px, y: py, z: (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t, tx: dx / l, ty: dy / l, side: dx * (y - py) - dy * (x - px) >= 0 ? 1 : -1 }; } }
    return best;
  }
  // nærmeste spor til et bygg (omrisset O, [[x, y], …]): { bi, … nær() } | null når ingen spor er innen maksAvstand
  function finnSpor(baner, O) {
    let best = null; const mx = O.reduce((s, p) => s + p[0], 0) / O.length, my = O.reduce((s, p) => s + p[1], 0) / O.length;
    baner.forEach((b, bi) => { if (!b.P || b.P.length < 2) return; const L = b.L || (b.L = lengder(b.P));
      for (const p of [[mx, my], ...O]) { const n = nær(b.P, L, p[0], p[1]); if (n && (!best || n.d < best.d)) best = Object.assign(n, { bi }); } });
    if (!best || best.d > REGLER.maksAvstand) return null;
    // siden regnes fra byggets midte (et hjørne kan ligge skjevt i en sving)
    const m = nær(baner[best.bi].P, baner[best.bi].L, mx, my); best.side = m.side; return best;
  }
  // Avstanden fra (x, y) til nærmeste ANDRE spor. unntatt: banens nummer eller et sett av numre (sporet perrongen ligger langs).
  // Sporene i kartet er delt i biter, og bitene kan ligge oppå hverandre i skjøtene: et spor som går gjennom (cx, cy) – sporets
  // midte ved dette punktet – er det samme sporet og telles ikke.
  function sporAvstand(baner, x, y, unntatt, cx, cy) {
    let d = Infinity; const ute = unntatt instanceof Set ? unntatt : new Set([unntatt]);
    baner.forEach((b, bi) => { if (ute.has(bi) || !b.P || b.P.length < 2) return; const L = b.L || (b.L = lengder(b.P));
      if (cx !== undefined) { const m = nær(b.P, L, cx, cy); if (m && m.d < 1.2) return; }
      const n = nær(b.P, L, x, y); if (n && n.d < d) d = n.d; }); return d;
  }
  // Sporet som en sammenhengende linje rundt (bi, s0): banene i kartet er delt i biter (flisene, og hvert stykke i OpenStreetMap),
  // og en stasjon ligger gjerne ved en skjøt. Går fra s0 «halv» meter hver vei; i enden av en bit fortsetter linja på biten som går
  // videre i samme retning (innen 1,5 m, også når bitene overlapper). Gir { P, s0 (stedet på den nye linja), brukt (bitenes numre) }.
  function kjede(baner, bi, s0, halv) {
    const brukt = new Set([bi]);
    const gå = (bi, s, dir) => { const ut = []; let igjen = halv;
      for (let runde = 0; runde < 10 && igjen > .5; runde++) { const b = baner[bi], P = b.P, L = b.L || (b.L = lengder(P)), tot = L[P.length - 1], til = dir > 0 ? Math.min(tot, s + igjen) : Math.max(0, s - igjen);
        if (dir > 0) { for (let i = 0; i < P.length; i++) if (L[i] > s + .01 && L[i] < til - .01) ut.push(P[i]); } else for (let i = P.length - 1; i >= 0; i--) if (L[i] < s - .01 && L[i] > til + .01) ut.push(P[i]);
        const e = langs(P, L, til); ut.push(e); igjen -= Math.abs(til - s); if (igjen <= .5) break;
        const f = langs(P, L, dir > 0 ? Math.max(0, til - 2) : Math.min(tot, til + 2)), hx = e[0] - f[0], hy = e[1] - f[1], hl = Math.hypot(hx, hy) || 1; let neste = null;
        baner.forEach((c, cj) => { if (brukt.has(cj) || !c.P || c.P.length < 2) return; const n = nær(c.P, c.L || (c.L = lengder(c.P)), e[0], e[1]); if (!n || n.d > 1.5) return;
          const pr = (n.tx * hx + n.ty * hy) / hl; if (Math.abs(pr) < .9) return; const d2 = pr > 0 ? 1 : -1, rest = d2 > 0 ? c.L[c.P.length - 1] - n.s : n.s; if (rest < 3) return;
          if (!neste || rest > neste.rest) neste = { bi: cj, s: n.s, dir: d2, rest }; });
        if (!neste) break; bi = neste.bi; s = neste.s; dir = neste.dir; brukt.add(bi); }
      return ut; };
    const b = baner[bi], p0 = langs(b.P, b.L || (b.L = lengder(b.P)), s0), bak = gå(bi, s0, -1).reverse(), fram = gå(bi, s0, 1), P = [...bak, p0, ...fram];
    return { P, s0: lengder([...bak, p0]).pop(), brukt };
  }
  // Perrongen langs bane b rundt s0 på siden «side». o: { lengde, bredde, fri(x, y) (ikke hus, veg, vann), baner, bi eller unntatt (sett) }.
  // Gir { pts: [{ s, x, y (sporets midte), z (perrongens overside), tx, ty, nx, ny (ut fra sporet) }], bredde, side, fra, til, lengde } | null.
  function perrong(b, s0, side, o = {}) {
    const R = REGLER, P = b.P, L = b.L || (b.L = lengder(P)), tot = L[P.length - 1], ønsket = o.lengde || R.lengde[0];
    const fra = Math.max(R.ende, s0 - ønsket / 2), til = Math.min(tot - R.ende, s0 + ønsket / 2); if (til - fra < R.minLengde) return null;
    const n = Math.max(2, Math.round((til - fra) / R.steg)), steg = (til - fra) / n;
    for (const w of o.bredde ? [o.bredde] : [R.bredde, R.smal]) {
      const pts = [];
      for (let k = 0; k <= n; k++) { const s = fra + k * steg, p = langs(P, L, s), a = langs(P, L, Math.max(0, s - 1)), c = langs(P, L, Math.min(tot, s + 1));
        const dl = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, tx = (c[0] - a[0]) / dl, ty = (c[1] - a[1]) / dl, nx = -ty * side, ny = tx * side;
        const ix = p[0] + nx * (R.kant + .3), iy = p[1] + ny * (R.kant + .3), ux = p[0] + nx * (R.kant + w), uy = p[1] + ny * (R.kant + w), mx = (ix + ux) / 2, my = (iy + uy) / 2;
        let ok = !o.fri || (o.fri(ix, iy) && o.fri(mx, my) && o.fri(ux, uy));
        if (ok && o.baner) ok = sporAvstand(o.baner, mx, my, o.unntatt !== undefined ? o.unntatt : o.bi, p[0], p[1]) > R.sporFri + w / 2 - .3;
        pts.push({ s, x: p[0], y: p[1], z: p[2] + R.skinne + R.høyde, tx, ty, nx, ny, ok }); }
      // det sammenhengende stykket rundt s0
      let m = 0; for (let k = 1; k <= n; k++) if (Math.abs(pts[k].s - s0) < Math.abs(pts[m].s - s0)) m = k;
      if (!pts[m].ok) { let f = -1; for (let q = 1; q <= 3 && f < 0; q++) { if (pts[m - q] && pts[m - q].ok) f = m - q; else if (pts[m + q] && pts[m + q].ok) f = m + q; } if (f < 0) continue; m = f; }
      let a = m, c = m; while (a > 0 && pts[a - 1].ok) a--; while (c < n && pts[c + 1].ok) c++;
      const del = pts.slice(a, c + 1), lengde = del[del.length - 1].s - del[0].s; if (lengde < R.minLengde) continue;
      return { pts: del, bredde: w, side, fra: del[0].s, til: del[del.length - 1].s, lengde, s0: Math.max(del[0].s, Math.min(del[del.length - 1].s, s0)) };
    }
    return null;
  }
  // Et spor til ved siden av (på den andre siden av sporet enn bygget): { bi, s, side (siden perrongen skal ligge på, sett fra det sporet) } | null
  function andreSpor(baner, bi, pkt, side) {
    const R = REGLER, ute = bi instanceof Set ? bi : new Set([bi]); let best = null;
    baner.forEach((b, bj) => { if (ute.has(bj) || !b.P || b.P.length < 2) return; const n = nær(b.P, b.L || (b.L = lengder(b.P)), pkt.x, pkt.y); if (!n || n.d < R.spor2[0] || n.d > R.spor2[1]) return;
      // ligger det andre sporet på motsatt side av bygget? (pkt.tx/ty er retningen på hovedsporet, side er byggets side)
      const kryss = pkt.tx * (n.y - pkt.y) - pkt.ty * (n.x - pkt.x); if ((kryss >= 0 ? 1 : -1) === side) return;
      // og går det noenlunde parallelt?
      if (Math.abs(n.tx * pkt.tx + n.ty * pkt.ty) < .94) return;
      if (!best || n.d < best.d) best = { bi: bj, s: n.s, d: n.d, side: -n.side }; });
    return best;
  }
  // punktet (s langs, v meter inn fra kanten mot sporet) på perrongen: { x, y, z, a (retningen modellen skal ha: +y bort fra sporet) }
  function punkt(pr, s, v) {
    const p = pr.pts; let k = 0; while (k < p.length - 2 && p[k + 1].s < s) k++;
    const a = p[k], b = p[k + 1], t = Math.max(0, Math.min(1, (s - a.s) / ((b.s - a.s) || 1))), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
    let nx = a.nx + (b.nx - a.nx) * t, ny = a.ny + (b.ny - a.ny) * t; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    return { x: x + nx * (REGLER.kant + v), y: y + ny * (REGLER.kant + v), z, a: Math.atan2(-nx, ny) };
  }
  // Utstyret på perrongen. f: et tall 0–1 (fast per stasjon), hoved: perrongen ved stasjonsbygningen (ellers den smale på utsiden).
  // Gir [{ slag, x, y, z, a, s, v }]; leskur bare der perrongen er bred nok. Ingenting står nærmere hverandre enn 2,5 m langs perrongen.
  function utstyr(pr, f = 0, hoved = true) {
    const R = REGLER, ut = [], w = pr.bredde, l = pr.lengde, r = k => hash(Math.floor(f * 1e6), k, 7), s0 = pr.s0;
    const tatt = [], ledig = (s, b) => s > pr.fra + 1.5 && s < pr.til - 1.5 && !tatt.some(([q, c]) => Math.abs(q - s) < (b + c) / 2 + .6);
    const sett = (slag, s, v, b, vri = 0) => { if (!ledig(s, b)) return false; const p = punkt(pr, s, v); ut.push({ slag, x: p.x, y: p.y, z: p.z, a: p.a + vri, s, v }); tatt.push([s, b]); return true; };
    // leskuret står litt til siden for bygget (døra skal være fri), ellers midt på
    if (w >= 3) { const side = r(1) < .5 ? -1 : 1, d = hoved ? 9 + r(2) * 6 : 0; if (!sett('leskur', s0 + side * d, w - .85, 4.4)) sett('leskur', s0 - side * d, w - .85, 4.4); }
    // stasjonsskilt nær hver ende
    for (const q of [.2, .8]) sett('skilt', pr.fra + l * q, w - .22, 2.8);
    if (hoved) { sett('klokke', s0 - 2.2, w - .3, .6); sett('automat', s0 + 2.4, w - .45, 1.0); }
    // benker og søppelkasser
    for (const q of hoved ? [.34, .62] : [.5]) { const s = pr.fra + l * q + (r(10 + q * 10) - .5) * 4; if (sett('benk', s, w - .45, 1.9)) sett('søppel', s + 1.7, w - .35, .6); }
    // lykter med jevn avstand (flyttes litt når plassen er tatt)
    const n = Math.max(2, Math.round(l / R.lykt)); for (let k = 0; k < n; k++) { const s = pr.fra + l * (k + .5) / n; if (!sett('lykt', s, w - .25, .4)) if (!sett('lykt', s + 3.2, w - .25, .4)) sett('lykt', s - 3.2, w - .25, .4); }
    return ut;
  }
  // Perrongens overside under (x, y), eller null når punktet ikke er på perrongen eller rampene (til gange).
  function høyde(pr, x, y) {
    const R = REGLER, p = pr.pts, n = p.length; let best = null;
    for (let k = 0; k < n - 1; k++) { const a = p[k], b = p[k + 1], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; if (!l2) continue;
      let t = ((x - a.x) * dx + (y - a.y) * dy) / l2; const l = Math.sqrt(l2), lo = k === 0 ? -R.rampe / l : 0, hi = k === n - 2 ? 1 + R.rampe / l : 1; t = Math.max(lo, Math.min(hi, t));
      const px = a.x + dx * t, py = a.y + dy * t, tt = Math.max(0, Math.min(1, t)), nx = a.nx + (b.nx - a.nx) * tt, ny = a.ny + (b.ny - a.ny) * tt;
      const v = (x - px) * nx + (y - py) * ny, langsAvvik = Math.abs((x - px) * dx / l + (y - py) * dy / l); if (langsAvvik > .6) continue;
      if (v < R.kant || v > R.kant + pr.bredde) continue;
      const z = a.z + (b.z - a.z) * tt, ut = t < 0 ? -t * l : t > 1 ? (t - 1) * l : 0, h = z - (R.høyde + R.skinne - .12) * (ut / R.rampe), d = Math.abs(v);
      if (!best || d < best.d) best = { d, h }; }
    return best ? best.h : null;
  }
  // hjørnene i perrongens omriss (til rydding og prøving): innerkanten fram, ytterkanten tilbake
  function omriss(pr) { const R = REGLER, inn = pr.pts.map(p => [p.x + p.nx * R.kant, p.y + p.ny * R.kant]), ut = pr.pts.map(p => [p.x + p.nx * (R.kant + pr.bredde), p.y + p.ny * (R.kant + pr.bredde)]); return inn.concat(ut.reverse()); }
  // Stasjonene i utsnittet. hus: [{ O (omrisset), i (byggets nummer), mt }], baner: u.baner, o: { fri, navn(x, y), maks }.
  // Gir [{ i, navn, perronger: [{ … perrong, hoved, ting: utstyr }] }]. To stasjonsbygg ved samme spor nær hverandre gir én stasjon.
  function plasser(hus, baner, o = {}) {
    const R = REGLER, ut = [], maks = o.maks || R.maks;
    const K = hus.filter(h => h && h.O && h.O.length > 2 && R.koder.includes(h.mt)).map(h => ({ h, n: finnSpor(baner, h.O) })).filter(k => k.n).sort((a, b) => a.n.d - b.n.d || a.h.i - b.h.i);
    for (const k of K) { if (ut.length >= maks) break; const n = k.n;
      if (ut.some(q => Math.hypot(q.x - n.x, q.y - n.y) < R.lengde[1])) continue;
      const f = hash(k.h.i, 412, 3), lengde = R.lengde[0] + Math.round(f * (R.lengde[1] - R.lengde[0]) / 10) * 10;
      const kj = kjede(baner, n.bi, n.s, lengde / 2 + R.ende + 2);
      const hoved = perrong({ P: kj.P }, kj.s0, n.side, { lengde, fri: o.fri, baner, unntatt: kj.brukt }); if (!hoved) continue;
      const pr = [Object.assign(hoved, { hoved: true, bi: n.bi, ting: utstyr(hoved, f, true) })];
      const a = andreSpor(baner, kj.brukt, n, n.side);
      if (a) { const k2 = kjede(baner, a.bi, a.s, lengde / 2 + R.ende + 2), p2 = perrong({ P: k2.P }, k2.s0, a.side, { lengde: hoved.lengde, bredde: R.smal + .4, fri: o.fri, baner, unntatt: k2.brukt });
        if (p2) pr.push(Object.assign(p2, { hoved: false, bi: a.bi, ting: utstyr(p2, f + .37, false) })); }
      ut.push({ i: k.h.i, x: n.x, y: n.y, navn: o.navn ? o.navn(n.x, n.y) : null, perronger: pr });
    }
    return ut;
  }
  // høyden på en perrong under (x, y) blant stasjonene A (liste fra plasser), eller null
  function dekke(A, x, y) { if (!A) return null; for (const st of A) for (const pr of st.perronger) { const q = pr.pts, a = q[0], b = q[q.length - 1];
    if (Math.min(Math.hypot(x - a.x, y - a.y), Math.hypot(x - b.x, y - b.y)) > pr.lengde + 20) continue; const h = høyde(pr, x, y); if (h !== null) return h; } return null; }

  const Stasjon3d = { REGLER, hash, lengder, langs, nær, finnSpor, sporAvstand, perrong, kjede, andreSpor, punkt, utstyr, høyde, omriss, plasser, dekke,
    antall: () => tall, nett: () => mesh, modell: n => (typeof THREE !== 'undefined' ? lag(n) : null) };
  rot.Stasjon3d = Stasjon3d; if (typeof module !== 'undefined') module.exports = Stasjon3d;
  let mesh = [], tall = { stasjoner: 0, perronger: 0, ting: 0 }, hoder = null, nå = null;
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  // ---------- hvor perrongene ligger (etter at bane3d.js har lagt sporene i u.baner og hus3d omrissene i u.hus.omriss) ----------
  KROKER.bygg3d.push(async u => {
    u.stasjon3d = null; if (u.S > 2200 || !u.baner || !u.baner.length || !u.hus || !u.hus.omriss) return;
    const hus = []; for (const P of u.hus.omriss) { const b = P.bygg; if (b && REGLER.koder.includes(b.mt)) hus.push({ O: P, i: b.i, mt: b.mt }); }
    if (!hus.length) return;
    const fri = (x, y) => Math.abs(x) < u.S - 10 && Math.abs(y) < u.S - 10 && !((typeof nærHus === 'function' && nærHus(u, x, y)) || (u.påVeg && u.påVeg(x, y)) || (typeof iVann3d === 'function' && iVann3d(u, x, y)));
    const navn = (x, y) => { const byer = (typeof INFRA !== 'undefined' && INFRA && INFRA.tettsted) || []; if (!byer.length || !rot.Garnison || !Garnison.nærmeste) return null;
      const r = Garnison.nærmeste(byer, x + u.cx, y + u.cy); return r && r.navn && r.m < 1500 ? String(r.navn).split('/')[0].trim() : null; };
    const A = plasser(hus, u.baner, { fri, navn }); if (!A.length) return;
    u.stasjon3d = A;
    // trær, busker og steiner bort fra perrongene
    const soner = []; for (const st of A) for (const pr of st.perronger) for (let k = 0; k < pr.pts.length - 1; k++) { const a = pr.pts[k], b = pr.pts[k + 1], v = REGLER.kant + pr.bredde / 2;
      soner.push([a.x + a.nx * v, a.y + a.ny * v, b.x + b.nx * v, b.y + b.ny * v, pr.bredde / 2 + 1.2]); }
    if (rot.Punkter3d && Punkter3d.rydd) Punkter3d.rydd(u, soner);
    if (typeof børPuste === 'function' && børPuste()) await pust();
  });

  // ---------- modellene (x langs perrongen, +y bort fra sporet, z = 0 er perrongens overside) ----------
  const farg = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); return g; };
  const fb = (c, x, y, z, sx, sy, sz, vri = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (vri) g.rotateZ(vri); g.translate(x, y, z + sz / 2); return farg(g, c); };
  const syl = (c, x, y, z, r, h, seg = 10, rT = r) => { const g = new THREE.CylinderGeometry(rT, r, h, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z + h / 2); return farg(g, c); };
  const stag = (c, a, b, t = .06) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 1, g = new THREE.BoxGeometry(l, t, t);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize()))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return farg(g, c); };
  const STÅL = [.36, .38, .4], MØRK = [.14, .15, .16], GLASS = [.42, .5, .54], TRE = [.5, .38, .24], HVIT = [.88, .88, .86], BLÅ = [.1, .17, .34], RØD = [.6, .16, .12], BET = [.62, .62, .6];
  const GEO = {};
  function lag(n) {
    if (GEO[n]) return GEO[n]; const L = [];
    if (n === 'leskur') { // leskur: stålramme, glass bak og på sidene, flatt tak med utstikk mot sporet, benk inni
      for (const x of [-2, 0, 2]) L.push(fb(STÅL, x, .55, 0, .08, .08, 2.5)); for (const x of [-2, 2]) L.push(fb(STÅL, x, -.6, 0, .08, .08, 2.5));
      L.push(fb(GLASS, 0, .57, .35, 4, .03, 1.9), fb(MØRK, 0, .57, .25, 4, .05, .1), fb(MØRK, 0, .57, 2.25, 4, .05, .08));
      for (const x of [-2, 2]) L.push(fb(GLASS, x, 0, .35, .03, 1.1, 1.9), fb(MØRK, x, 0, 2.25, .05, 1.2, .08));
      L.push(fb([.24, .25, .27], 0, -.1, 2.5, 4.4, 1.7, .1), fb(STÅL, 0, -.93, 2.44, 4.4, .06, .12));
      L.push(fb(TRE, 0, .3, .45, 3.2, .4, .05), fb(TRE, 0, .5, .7, 3.2, .04, .3)); for (const x of [-1.4, 0, 1.4]) L.push(fb(MØRK, x, .3, 0, .06, .36, .45));
      L.push(fb(HVIT, -1.2, .545, 1.3, 1.0, .02, .7), fb(BLÅ, -1.2, .54, 1.95, 1.0, .02, .1)); }
    else if (n === 'benk') { L.push(fb(TRE, 0, 0, .43, 1.8, .42, .05), fb(TRE, 0, .22, .62, 1.8, .05, .36)); for (const x of [-.75, .75]) L.push(fb(MØRK, x, 0, 0, .06, .4, .43), fb(MØRK, x, .22, .43, .06, .05, .56), fb(MØRK, x, -.02, .62, .06, .46, .04)); }
    else if (n === 'søppel') { L.push(syl(STÅL, 0, 0, .08, .24, .72, 10), syl(MØRK, 0, 0, .8, .26, .05, 10), syl(MØRK, 0, 0, 0, .05, .1, 6)); }
    else if (n === 'lykt') { // lyktestolpe med arm inn over perrongen (hodet er et eget nett som lyser om kvelden)
      L.push(syl(STÅL, 0, 0, 0, .09, .5, 8), syl(STÅL, 0, 0, .5, .055, 4.6, 8, .045), stag(STÅL, [0, 0, 5.05], [0, -1.1, 5.2], .06)); }
    else if (n === 'lykthode') { L.push(fb(HVIT, 0, -1.25, 5.12, .26, .62, .1)); }
    else if (n === 'skiltfot') { for (const x of [-1.05, 1.05]) L.push(fb(STÅL, x, 0, 0, .07, .07, 2.75)); L.push(fb(BLÅ, 0, 0, 2.05, 2.5, .06, .66), fb(HVIT, 0, 0, 2.01, 2.56, .05, .04), fb(HVIT, 0, 0, 2.71, 2.56, .05, .04)); }
    else if (n === 'klokke') { // stasjonsklokke på stolpe: to hvite skiver med svart ring og visere
      L.push(syl(STÅL, 0, 0, 0, .06, 3.1, 8)); const hus = new THREE.CylinderGeometry(.36, .36, .18, 20); hus.translate(0, 0, 3.4); L.push(farg(hus, MØRK));
      for (const s of [-1, 1]) { const sk = new THREE.CylinderGeometry(.31, .31, .02, 20); sk.translate(0, s * .095, 3.4); L.push(farg(sk, HVIT));
        L.push(fb(MØRK, 0, s * .11, 3.4, .03, .012, .2), stag(MØRK, [0, s * .11, 3.4], [s * .2, s * .11, 3.5], .028));
        for (let q = 0; q < 12; q++) { const v = q * Math.PI / 6; L.push(fb(MØRK, Math.sin(v) * .26, s * .108, 3.385 + Math.cos(v) * .26, .025, .008, .03)); } } }
    else if (n === 'automat') { L.push(fb(RØD, 0, 0, 0, .75, .5, 1.75), fb(MØRK, 0, -.255, 1.05, .5, .02, .4), fb(HVIT, 0, -.255, .72, .4, .02, .14), fb(MØRK, 0, -.255, .3, .5, .02, .2), fb(STÅL, 0, 0, 1.75, .85, .6, .05)); }
    return (GEO[n] = MODELLER.samle(L));
  }

  // dekket: asfalt med kantstein mot sporet, gul sikkerhetslinje, forkant og bakkant ned i bakken, og rampe i hver ende
  const STRIPER = [[0, .38, [.68, .68, .66]], [.38, .8, [.3, .3, .32]], [.8, .98, [.78, .64, .16]], [.98, -.14, [.3, .3, .32]], [-.14, 0, [.6, .6, .58]]];
  function dekkeGeo(A) {
    const R = REGLER, pos = [], col = [];
    const tri = (a, b, c, f) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let q = 0; q < 3; q++) col.push(f[0], f[1], f[2]); };
    const firk = (a, b, c, d, f) => { tri(a, b, c, f); tri(a, c, d, f); };
    for (const st of A) for (const pr of st.perronger) { const w = pr.bredde, p = pr.pts, n = p.length;
      const pk = (q, v, dz = 0) => [q.x + q.nx * (R.kant + v), q.y + q.ny * (R.kant + v), q.z + dz], ned = R.høyde + R.skinne + .5;
      for (let k = 0; k < n - 1; k++) { const a = p[k], b = p[k + 1];
        for (const [v0, v1, f] of STRIPER) { const u0 = v0 < 0 ? w + v0 : v0, u1 = v1 <= 0 ? w + v1 : v1; firk(pk(a, u0), pk(b, u0), pk(b, u1), pk(a, u1), f); }
        firk(pk(a, 0), pk(b, 0), pk(b, 0, -ned), pk(a, 0, -ned), [.5, .5, .49]); firk(pk(a, 0, -.12), pk(b, 0, -.12), pk(b, -.12, -.12), pk(a, -.12, -.12), [.56, .56, .54]);
        firk(pk(a, w), pk(b, w), pk(b, w, -ned - .6), pk(a, w, -ned - .6), [.46, .46, .45]); }
      // rampene: fra enden og ned mot bakken langs sporet
      for (const [q, r] of [[p[0], -1], [p[n - 1], 1]]) { const fall = R.høyde + R.skinne - .12, e = v => { const c = pk(q, v); return [c[0] + q.tx * r * R.rampe, c[1] + q.ty * r * R.rampe, c[2] - fall]; };
        firk(pk(q, 0), pk(q, w), e(w), e(0), [.33, .33, .35]); tri(pk(q, 0), e(0), pk(q, 0, -fall), [.5, .5, .49]); tri(pk(q, w), e(w), pk(q, w, -fall), [.46, .46, .45]);
        firk(e(0), e(w), [e(w)[0], e(w)[1], e(w)[2] - .8], [e(0)[0], e(0)[1], e(0)[2] - .8], [.46, .46, .45]); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  // stasjonsskiltet: hvit skrift på mørk blå plate
  function skiltTex(navn) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#1a2b57'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#f2f0ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 78; g.font = `600 ${px}px Georgia, serif`;
    while (g.measureText(navn).width > 470 && px > 30) { px -= 4; g.font = `600 ${px}px Georgia, serif`; } g.fillText(navn, 256, 68);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }

  KROKER.sett3d.push((u, R) => vis(R, u.stasjon3d));
  // setter stasjonene A (fra plasser) i scenen (og tar bort dem som sto der); A = null tar bare bort
  function vis(R, A) {
    for (const m of mesh) { R.scene.remove(m); if (m.userData.egen && m.geometry) m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); if (m.material.dispose) m.material.dispose(); }
    mesh = []; hoder = null; nå = null; tall = { stasjoner: 0, perronger: 0, ting: 0 };
    if (!A || !A.length || !rot.MODELLER || !MODELLER.samle) return;
    const legg = (m, hva) => { m.frustumCulled = false; m.userData.kilde = 'stasjon3d.js'; m.userData.stasjon = hva; R.scene.add(m); mesh.push(m); return m; };
    const dekk = legg(new THREE.Mesh(dekkeGeo(A), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), 'dekke'); dekk.userData.egen = true;
    const ting = [].concat(...A.map(st => [].concat(...st.perronger.map(pr => pr.ting)))), d = new THREE.Object3D(), grupper = {};
    for (const t of ting) { const s = t.slag === 'skilt' ? 'skiltfot' : t.slag; (grupper[s] || (grupper[s] = [])).push(t); }
    if (grupper.lykt) grupper.lykthode = grupper.lykt;
    for (const slag of Object.keys(grupper)) { const I = grupper[slag], lys = slag === 'lykthode';
      const m = new THREE.InstancedMesh(lag(slag), lys ? new THREE.MeshBasicMaterial({ color: 0xb8b4a8 }) : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), I.length);
      I.forEach((t, k) => { d.position.set(t.x, t.y, t.z); d.rotation.set(0, 0, t.a); d.updateMatrix(); m.setMatrixAt(k, d.matrix); }); legg(m, slag); if (lys) hoder = m; }
    // navnet på skiltene (ett bilde per stasjon, to flater per skilt: mot sporet og mot byen)
    for (const st of A) { if (!st.navn) continue; const pos = [], uv = [];
      for (const pr of st.perronger) for (const t of pr.ting) if (t.slag === 'skilt') for (const s of [-1, 1]) { const ex = Math.cos(t.a), ey = Math.sin(t.a), mx = t.x - ey * s * .034, my = t.y + ex * s * .034, z0 = t.z + 2.1, z1 = t.z + 2.66;
        // sett fra sporet (s = −1) er høyre +x; sett fra byen er høyre −x
        const lx = mx + ex * 1.2 * s, ly = my + ey * 1.2 * s, hx = mx - ex * 1.2 * s, hy = my - ey * 1.2 * s;
        pos.push(lx, ly, z0, hx, hy, z0, hx, hy, z1, lx, ly, z0, hx, hy, z1, lx, ly, z1); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }
      if (!pos.length) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const m = legg(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: skiltTex(st.navn), side: THREE.DoubleSide })), 'navn'); m.userData.egen = true; m.userData.navn = st.navn; }
    nå = A; tall = { stasjoner: A.length, perronger: A.reduce((s, st) => s + st.perronger.length, 0), ting: ting.length };
  }
  Stasjon3d.vis = vis;
  // lyktene følger gatelysene (lyse om kvelden)
  KROKER.ramme3d.push(R => { if (hoder && R.lyktMat) hoder.material.color.copy(R.lyktMat.color); });
  // du går oppå perrongen: Liv3d.dekke (vegbanen og brudekkene) utvides med perrongene
  const kobl = () => { const L = rot.Liv3d; if (!L || !L.dekke || L.dekke.stasjon) return; const før = L.dekke;
    L.dekke = (u, x, y) => { const a = før(u, x, y), b = nå && u && u.stasjon3d === nå ? dekke(nå, x, y) : null; return b !== null && (a === null || b > a) ? b : a; }; L.dekke.stasjon = true; };
  kobl(); document.addEventListener('DOMContentLoaded', kobl);
})(typeof window !== 'undefined' ? window : globalThis);
