'use strict';
// Liv i 3D (nær kameraet, utsnitt S ≤ 2200): ekte veger med asfalt og oppmerking, fortau med kantstein i tettstedene,
// biltrafikk, folk som går på fortauene, fugler, røyk fra pipene og vind i trærne.
// Kroker i index.html: KROKER.bygg3d (henter vegene), KROKER.sett3d (lager nettene), KROKER.ramme3d (beveger alt hver ramme).
(function () {
  const BREDDE = { E: 8, R: 7.5, F: 6.5, K: 5.5, P: 4, S: 3.5 }, LØFT = { E: .16, R: .15, F: .14, K: .13, P: .12, S: .11 };
  const r3 = () => (typeof R3 !== 'undefined' ? R3 : null);
  let liv = null, sist = 0;

  // ---------- vegene fra vektorflisene (z13, ca. 2 m) ----------
  // Reglene ligger i spill/veg.js (uten DOM): vegene klippes til flisen og skjøtes til hele veger, gang- og sykkelvegene skilles ut
  // (u.gangveger), biter i tunnel tas bort, og vegbanen legges flatt på tvers i høyden til det høyeste punktet under den.
  // u.veger er bilvegene: kategori k, vegtype t (1 svingefelt, 2 rampe, 3 rundkjøring), by, halv bredde w, punktene P med høyde og
  // «åpen» (enden står i en tunnelportal eller ved kanten av utsnittet). Punkter på en bru får et fjerde tall (spill/infra3d.js).
  const tunnelLinjer = u => { const ut = []; if (!u.infra) return ut;
    for (const o of u.infra) if (o.lag === 'tunnel') for (const d of o.deler) { const P = []; for (let i = 0; i < d.length; i += 2) P.push([d[i] - u.cx, d[i + 1] - u.cy]); if (P.length > 1) ut.push(Veg.tunnel(P)); }
    return ut; };
  // (runde 11) Senker høydegitteret u.H under vegene (Veg.skjær) og flytter det som alt står på bakken der (trær, steiner, busker,
  // parkerte biler, flagg) like mye ned. Gitterpunkter inntil et hus (nærHus) senkes ikke – da løftes heller vegen (se over).
  // Etterpå lages nettHoyde sitt nett på nytt (u.nett), og terrengnettet som tegnes (terrengGeo) leser det endrede gitteret.
  // SKJÆR_PÅ.på = false gir vegene som før (høyeste punkt under vegbanen) – for sammenligning og vaktas selvtest.
  const SKJÆR_PÅ = { på: true };
  // Terrengnettet slik det tegnes (nettHoyde i index.html) som vekter på gitterpunktene: trekanten i nettet (tre hjørner), og hvert
  // hjørne bilineært i gitteret – så skjær() kan kreve at det TEGNEDE nettet ligger under vegen (nettet er grovere enn gitteret ute).
  function nettVekter(u) {
    const { M, gt } = nett3d(u), X = new Float64Array(M), bil = Veg.bilineær(u.N, u.steg, -u.S, u.S), k4 = new Int32Array(4), w4 = new Float64Array(4);
    for (let i = 0; i < M; i++) X[i] = u.S * gt(-1 + 2 * i / (M - 1));
    const finn = v => { let a = 0, b = M - 1; while (b - a > 1) { const m = (a + b) >> 1; if (X[m] <= v) a = m; else b = m; } return a; };
    return (x, y, K, W) => {
      const i = finn(Math.max(-u.S, Math.min(u.S, x))), j = finn(Math.max(-u.S, Math.min(u.S, -y)));
      const fx = Math.max(0, Math.min(1, (x - X[i]) / (X[i + 1] - X[i]))), fy = Math.max(0, Math.min(1, (-y - X[j]) / (X[j + 1] - X[j])));
      const hj = fx + fy <= 1 ? [[i, j, 1 - fx - fy], [i + 1, j, fx], [i, j + 1, fy]] : [[i + 1, j + 1, fx + fy - 1], [i, j + 1, 1 - fx], [i + 1, j, 1 - fy]];
      let n = 0;
      for (const [a, b, beta] of hj) { if (beta <= 0) continue; bil(X[a], -X[b], k4, w4);
        for (let m = 0; m < 4; m++) { const v = beta * w4[m]; if (v <= 0) continue; let q = 0; while (q < n && K[q] !== k4[m]) q++; if (q === n) { K[n] = k4[m]; W[n++] = v; } else W[q] += v; } }
      return n; };
  }
  async function skjærBakken(u, biter) {
    const EX = (typeof R3 !== 'undefined' && R3 && R3.EX) || 1, krav = [], t0 = performance.now();
    for (const b of biter) Veg.skjærKrav(b.B, b.w, Array.from(b.h, z => z / EX + u.h0), krav);
    if (børPuste()) await pust();
    // et gitterpunkt nærmere et hus enn ca. 0,6 rute + 2 m senkes ikke: bakken mellom punktene er lineær, så et senket punkt et stykke
    // fra huset drar også bakken ved husveggen ned (huset ville stått på en sokkel av luft)
    const sh = u.steg * .6, låst = u.hus && u.hus.omriss && typeof nærHus === 'function' ? (i, j) => { const x = -u.S + i * u.steg, y = u.S - j * u.steg;
      return nærHus(u, x, y) || nærHus(u, x + sh, y + sh) || nærHus(u, x - sh, y + sh) || nærHus(u, x + sh, y - sh) || nærHus(u, x - sh, y - sh); } : null;
    const vekter = [Veg.bilineær(u.N, u.steg, -u.S, u.S)]; if (typeof nett3d === 'function') vekter.push(nettVekter(u));
    const endret = typeof kjørAsynk === 'function' ? await kjørAsynk(Veg.skjærG(u.H, u.N, u.steg, -u.S, u.S, krav, låst, Veg.SKJÆR, vekter)) : Veg.skjær(u.H, u.N, u.steg, -u.S, u.S, krav, låst, Veg.SKJÆR, vekter);
    u.nett = null;
    let maks = 0; for (const d of endret.values()) if (d > maks) maks = d;
    if (endret.size) { const flytt = (data, st) => { if (!data) return; for (let k = 0; k < data.length; k += st) { const d = Veg.senket(endret, u.N, u.steg, -u.S, u.S, data[k], data[k + 1]); if (d) data[k + 2] -= d * EX; } };
      if (u.trær) for (const a in u.trær) flytt(u.trær[a], 5);
      if (u.smått) { flytt(u.smått.stein, 5); flytt(u.smått.busk, 5); }
      if (u.hus) { flytt(u.hus.biler, 5); flytt(u.hus.flagg, 4); } }
    return { punkter: endret.size, krav: krav.length / 3, maks: +maks.toFixed(2), ms: Math.round(performance.now() - t0), endret };
  }
  KROKER.bygg3d.push(async u => {
    if (u.S > 2200 || !VIS.veg) return;
    const z = 13, sp = span(z), [x0, y0, x1, y1] = flisområde([u.cx - u.S, u.cy - u.S, u.cx + u.S, u.cy + u.S], z), rå = [];
    const fl = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fl.push(hentFlis('vektor', z, x, y).then(t => [x, y, t]));
    const byer = INFRA && INFRA.tettsted && window.Garnison ? INFRA.tettsted.filter(t => t.bb[2] > u.cx - u.S && t.bb[0] < u.cx + u.S && t.bb[3] > u.cy - u.S && t.bb[1] < u.cy + u.S) : [];
    for (const [x, y, t] of await Promise.all(fl)) {
      if (børPuste()) await pust();
      if (!t || !t.veg) continue; const mx = G.x0 + x * sp - u.cx, my = G.y0 - y * sp - u.cy, e = t.veg.ext;
      for (const o of t.veg.obj) { const k = o.e.k; if (!BREDDE[k] || o.e.t === 4) continue;
        for (const d of o.deler) for (const P of Veg.klipp(d.map(([a, b]) => [mx + a / e * sp, my - b / e * sp]), mx, my - sp, mx + sp, my)) rå.push({ k, g: o.e.g ? 1 : 0, gå: o.e.g === 2 ? 1 : 0, t: o.e.t || 0, P });
      }
    }
    // hele veger med jevne kurver og punkt hver ~2,5 m; eldre fliser uten vegtype: gjett gang- og sykkelveger og svingefelt
    // (pust: byggingen skal ikke holde hovedtråden lenge i ett strekk – se pusterom i index.html)
    await pust(); const skjøtet = Veg.skjøt(rå), hele = []; await pust();
    for (const v of skjøtet) { hele.push({ ...v, P: Veg.jevn(v.P) }); if (børPuste()) await pust(); }
    u.vegtype = rå.some(v => v.g || v.t); if (!u.vegtype) await kjørAsynk(Veg.gjettSteg(hele)); else Veg.kanal(hele);
    await pust();
    // rundkjøringene (midtpunkt, radius, halv bredde) – kantstein rundt midtøya og vikelinjer lages i lagVeger
    u.rundt = Veg.rundkjøringer(hele).map(r => ({ x: r.x, y: r.y, r: r.r, w: r.w, k: r.k }));
    // i tettsted eller ikke: svaret huskes i ruter på 4 m (tettstedsflatene har tusenvis av hjørner – i Bergen tok oppslagene 70 ms)
    const byMinne = new Map(), iBy = (x, y) => { const k = Math.floor(x / 4) * 65536 + Math.floor(y / 4); let v = byMinne.get(k);
      if (v === undefined) { v = byer.some(b => Garnison.inni(b, x + u.cx, y + u.cy)); byMinne.set(k, v); } return v; };
    const tun = VIS.infra ? tunnelLinjer(u) : [], zf = (x, y) => nettHoyde(u, x, y);
    const veger = [], gang = [], biter2 = [], skjærInn = !!(Veg.skjær && u.H && SKJÆR_PÅ.på);
    for (const v of hele) { if (børPuste()) await pust(); const w = Veg.halv(v);
      for (const T of Veg.utenTunnel(v.P, tun)) {
        // klipp ved kanten av utsnittet (utenfor finnes ikke terreng), del opp i biter som ligger inne
        const biter = []; let bit = [], fra = 0;
        T.P.forEach((p, i) => { if (Math.abs(p[0]) < u.S - 4 && Math.abs(p[1]) < u.S - 4) { if (!bit.length) fra = i; bit.push(p); } else { if (bit.length > 1) biter.push([bit, fra]); bit = []; } });
        if (bit.length > 1) biter.push([bit, fra]);
        for (const [B, i0] of biter) {
          // i tettsted eller ikke (prøves hver 10. m); et skifte kortere enn 25 m teller ikke
          const by = B.map((p, i) => i % 4 ? null : iBy(p[0], p[1])); for (let i = 0; i < by.length; i++) if (by[i] === null) by[i] = by[i - (i % 4)];
          for (let i = 0; i < by.length;) { let j = i; while (j < by.length && by[j] === by[i]) j++; if (j - i < 10 && i > 0) by.fill(by[i - 1], i, j); i = j; }
          biter2.push({ v, w, B, i0, T, by, h: skjærInn ? Veg.senterHøyder(B, w, zf) : Veg.høyder(B, w, zf) });
        }
      }
    }
    // (runde 11) vegen skåret inn i lia: høydegitteret senkes under og like ved vegbanen (Veg.skjær), så bakken ikke stikker opp gjennom
    // asfalten – så legges vegbanen i den endelige høyden: senterhøyden, eller høyere der bakken (slik nettet tegnes) fortsatt ligger over.
    if (skjærInn) { await pust(); if (window.SKJÆR_DEBUG) { u.Hfør = u.H.slice(); u.biterDbg = biter2; biter2.forEach(b => { b.mål = Float64Array.from(b.h); }); } u.skjær = await skjærBakken(u, biter2); await pust();
      for (const b of biter2) { if (børPuste()) await pust(); const etter = Veg.tversMaks(b.B, b.w, zf); for (let i = 0; i < b.h.length; i++) if (etter[i] > b.h[i]) b.h[i] = etter[i]; } }
    for (const { v, w, B, i0, T, by, h } of biter2) {
      for (let i = 0; i < B.length;) { let j = i; while (j < B.length && by[j] === by[i]) j++; const til = Math.min(B.length, j + 1);
        if (til - i > 1) (v.g ? gang : veger).push({ k: v.k, g: v.g, t: v.t, by: !!by[i], w, P: B.slice(i, til).map(([a, b], q) => [a, b, h[i + q] + LØFT[v.k]]),
          åpen: [i === 0 && (i0 > 0 || T.kutt[0]), til === B.length && (i0 + B.length < T.P.length || T.kutt[1])] });
        i = j; }
    }
    u.veger = veger; u.gangveger = gang;
    // (runde 15, by) gågatene (spill/gagate3d.js) tas ut av bilvegene og gangvegene: ingen asfalt, kantlinjer, fortau eller biler der
    u.gågater = window.Gagate3d ? Gagate3d.skill(u, veger, gang) : [];
    const alle = veger.concat(gang, u.gågater);
    // vegmaske (1024 × 1024): ingen stein, busker, trær eller gress i vegbanen og på fortauet
    const W = 1024, m = new Uint8Array(W * W), celle = 2 * u.S / W;
    // 1 = grus (P/S), 2 = asfalt/fortau (E/R/F/K og gang- og sykkelveger) – lyd.js lar fottrinnene knase på grus
    for (const v of alle) { if (børPuste()) await pust(); const r = v.w + (v.by && Veg.vanlig(v) ? 2.6 : v.t === 3 ? 2 : .8), rc = Math.ceil(r / celle), kode = v.g || 'ERFK'.includes(v.k) ? 2 : 1;
      for (let i = 1; i < v.P.length; i++) { const [ax, ay] = v.P[i - 1], [bx, by] = v.P[i], l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(l / celle));
        for (let s2 = 0; s2 <= n; s2++) { const x = ax + (bx - ax) * s2 / n, y = ay + (by - ay) * s2 / n, ci = Math.floor((x + u.S) / celle), cj = Math.floor((u.S - y) / celle);
          for (let dj = -rc; dj <= rc; dj++) for (let di = -rc; di <= rc; di++) { const a2 = ci + di, b2 = cj + dj; if (a2 < 0 || b2 < 0 || a2 >= W || b2 >= W || (di * di + dj * dj) * celle * celle > r * r) continue; if (m[b2 * W + a2] < kode) m[b2 * W + a2] = kode; } } } }
    const påVeg = (x, y) => { const i = Math.floor((x + u.S) / celle), j = Math.floor((u.S - y) / celle); return i >= 0 && j >= 0 && i < W && j < W && m[j * W + i] > 0; };
    u.påVeg = påVeg;
    u.vegType = (x, y) => { const i = Math.floor((x + u.S) / celle), j = Math.floor((u.S - y) / celle); return i >= 0 && j >= 0 && i < W && j < W && m[j * W + i] === 2 ? 'asfalt' : 'grus'; };
    const sil = data => { const ut = []; for (let k = 0; k < data.length; k += 5) if (!påVeg(data[k], data[k + 1])) for (let q = 0; q < 5; q++) ut.push(data[k + q]); return new Float32Array(ut); };
    if (u.smått) { u.smått.stein = sil(u.smått.stein); u.smått.busk = sil(u.smått.busk); }
    if (u.trær) for (const k in u.trær) u.trær[k] = sil(u.trær[k]);
    // (21. nov, brukeren: «flaggstenger havner i vegen») flaggstanga i hagen (hus3d: 4 tall per stang) tas bort når den står i vegbanen,
    // på fortauet eller under 1,2 m fra kanten – prøvd i midten og fire punkter rundt
    if (u.hus && u.hus.flagg && u.hus.flagg.length) { const F = u.hus.flagg, ut = []; for (let k = 0; k < F.length; k += 4) { const x = F[k], y = F[k + 1];
        if (![[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([dx, dy]) => påVeg(x + dx, y + dy))) for (let q = 0; q < 4; q++) ut.push(F[k + q]); }
      u.hus.flaggBort = (F.length - ut.length) / 4; if (ut.length !== F.length) u.hus.flagg = new Float32Array(ut); }
    if (u.bunn) { const B = u.bunn; for (let j = 0; j < B.W; j++) for (let i = 0; i < B.W; i++) { const x = -u.S + (i + .5) / B.W * 2 * u.S, y = u.S - (j + .5) / B.W * 2 * u.S; if (påVeg(x, y)) B.gress[j * B.W + i] = 0; } }
    // gatelysene følger de ferdige vegene: aldri i en vegbane, på en gangveg, i et kryss, i et hus eller i vann
    u.lys = null;
    if (byer.length) { await pust(); const kryssL = Veg.finnKryssG ? await kjørAsynk(Veg.finnKryssG(veger)) : Veg.finnKryss(veger); await pust(); const ru = Veg.rute(alle), nr = new Map(alle.map((v, i) => [v, i])), vann = window.Infra3d && Infra3d.iVann;
      // (pust mellom vegene: Veg.lykterG, 18. nov)
      const lo = { ru, nr: v => nr.get(v), kryss: kryssL, ok: (x, y) => !(u.hus && u.hus.omriss && nærHus(u, x, y)) && !(vann && vann(u, x, y)) };
      await pust(); const L = Veg.lykterG ? await kjørAsynk(Veg.lykterG(veger, lo)) : Veg.lykter(veger, lo), ut = [];
      for (let q = 0; q < L.length; q += 3) ut.push(L[q], L[q + 1], zf(L[q], L[q + 1]), L[q + 2]);
      if (ut.length) u.lys = new Float32Array(ut); }
  });

  // ---------- teksturer ----------
  const tekst = {};
  // (runde 10, brukerens bilder: «vegen er en flat, mørk stripe») grunnfargen på asfalten var 62/255 – i skyggen nesten svart. Nå en
  // middels grå asfalt; kryssflaten har samme farge som asfalten (før mørkere: «mørke rektangler» i kryssene). Claudes forslag (fargene):
  const VEG_FARGE = { asfalt: [84, 85, 88], kommunal: [88, 87, 86], gs: [92, 86, 82] };
  // bakkens farge (0–1) i lokale meter fra u.bunn (512 × 512, kartbildets farger), snitt av 3 × 3 punkter, lysere (Claudes forslag: 1,22 – bakkens skyggelegger gjør gresset nær deg lysere enn kartfargen)
  function bunnFarge(u) { const B = u.bunn, W = B.W, f = 1.22 / 255 / 9;
    return (x, y) => { const i = Math.floor((x + u.S) / (2 * u.S) * W), j = Math.floor((u.S - y) / (2 * u.S) * W); let r = 0, g = 0, b = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const k = (Math.min(W - 1, Math.max(0, j + dj)) * W + Math.min(W - 1, Math.max(0, i + di))) * 3; r += B.rgb[k]; g += B.rgb[k + 1]; b += B.rgb[k + 2]; }
      return [Math.min(1, r * f), Math.min(1, g * f), Math.min(1, b * f)]; }; }
  function vegTekstur(type) {
    if (tekst[type]) return tekst[type];
    const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'), im = g.createImageData(128, 512); let f = 7 + type.length;
    const rnd = () => (f = (f * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, grus = type === 'grus' || type === 'grusflate', fortau = type === 'fortau';
    for (let q = 0; q < 128 * 512; q++) { const n = rnd(), base = type === 'skulder' ? [128, 118, 100] : grus ? [118, 104, 82] : fortau ? [150, 148, 142] : type === 'gs' ? VEG_FARGE.gs : type === 'fylling' ? [86, 88, 62] : type === 'fyllingLys' ? [226, 224, 216] : type === 'bykant' ? [112, 109, 103] : type === 'kommunal' ? VEG_FARGE.kommunal : VEG_FARGE.asfalt, v = (n - .5) * (grus || type === 'skulder' ? 46 : 18);
      im.data[q * 4] = base[0] + v; im.data[q * 4 + 1] = base[1] + v; im.data[q * 4 + 2] = base[2] + v; im.data[q * 4 + 3] = 255; }
    // dobbel oppløsning (128 × 512); tegningen under er i de gamle enhetene (64 × 256)
    g.putImageData(im, 0, 0); g.scale(2, 2);
    if (type === 'asfalt') { g.fillStyle = '#e8e6df'; g.fillRect(3, 0, 3, 256); g.fillRect(58, 0, 3, 256); g.fillStyle = '#d9b43a'; g.fillRect(30, 0, 4, 64); }   // kantlinjer + gul midtlinje 3 m av 12
    if (type === 'rampe') { g.fillStyle = '#e8e6df'; g.fillRect(3, 0, 3, 256); g.fillRect(58, 0, 3, 256); }   // rampe: bare kantlinjer
    if (type === 'kommunal') { g.fillStyle = 'rgba(40,40,42,.5)'; g.fillRect(14, 0, 8, 256); g.fillRect(42, 0, 8, 256); }   // hjulspor
    if (fortau) { g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 64, 2); g.fillStyle = '#bdbab2'; g.fillRect(0, 0, 6, 256); }   // fuger + kantstein
    // småstein med skygge, så grusen ser skarp ut nær (brukeren 12. nov: «bakken ser blurry ut på nært hold»)
    // (12. nov: steinene var 8–28 cm og så ut som brostein; nå mest 1–4 cm grus med noen få større, lavere kontrast)
    if (grus || type === 'skulder') for (let k = 0; k < 5200; k++) { const x = rnd() * 64, y = rnd() * 256, stor = rnd() < .04, r = stor ? .6 + rnd() * .5 : .18 + rnd() * .38, l = 92 + rnd() * 70;
      g.fillStyle = 'rgba(40,34,26,.35)'; g.beginPath(); g.ellipse(x + .25, y + .35, r, r * .75, 0, 0, 6.283); g.fill();
      g.fillStyle = `rgb(${l + 8},${l + 1},${l - 10})`; g.beginPath(); g.ellipse(x, y, r, r * (.55 + rnd() * .35), rnd() * 3, 0, 6.283); g.fill(); }
    if (type === 'grus') { g.fillStyle = 'rgba(70,90,40,.35)'; g.fillRect(28, 0, 8, 256); }   // gress i midten
    // (runde 10) den lyse fyllingen (fargen fra bakken per hjørne): korte strå og noen mørkere flekker, ganges med bakkens farge
    if (type === 'fyllingLys') { for (let k = 0; k < 1400; k++) { const x = rnd() * 64, y = rnd() * 256, l = 150 + rnd() * 105, a = rnd() * 3.14;
        g.strokeStyle = `rgba(${l | 0},${l | 0},${(l * .9) | 0},.6)`; g.lineWidth = .4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 1.6, y - 1 - rnd() * 2); g.stroke(); }
      for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(40,40,30,.08)'; g.beginPath(); g.ellipse(rnd() * 64, rnd() * 256, 2 + rnd() * 6, 3 + rnd() * 9, 0, 0, 6.283); g.fill(); } }
    // (runde 10) asfalten: svake, store flekker (lappet og slitt asfalt), litt mørkere i hjulsporene og noen tynne sprekker – så vegen
    // ikke er en flat stripe. Bare på asfalt (ikke i kryssflaten, som skal gå i ett med vegen den ligger på).
    if (['asfalt', 'rampe', 'kommunal', 'gs'].includes(type)) {
      for (let k = 0; k < 26; k++) { const lys = rnd() < .45; g.fillStyle = lys ? 'rgba(255,255,250,.05)' : 'rgba(10,10,14,.07)';
        g.beginPath(); g.ellipse(rnd() * 64, rnd() * 256, 4 + rnd() * 12, 6 + rnd() * 26, 0, 0, 6.283); g.fill(); }
      if (type !== 'gs') { g.fillStyle = 'rgba(20,20,24,.07)'; for (const x of [10, 22, 38, 50]) g.fillRect(x, 0, 5, 256); }
      g.strokeStyle = 'rgba(25,25,28,.35)'; g.lineWidth = .35;
      for (let k = 0; k < 9; k++) { let x = rnd() * 64, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (rnd() - .5) * 5; y += 2 + rnd() * 4; g.lineTo(x, y); } g.stroke(); }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return (tekst[type] = t);
  }

  // ---------- nettene: vegbånd (u på tvers, v = meter / 12) og fortau (2 m, 15 cm høyt med kantstein) ----------
  // Fortauet (runde 15, Claudes forslag etter bilder av norske fortau): kantsteinen står 12 cm over vegbanen (vanlig synlig høyde for
  // granitt-/betongkantstein; 15 cm før), senkes til 2 cm de siste 1,5 m ved kryss og gangfelt (nedsenket kantstein)
  const KANTSTEIN = .12, NEDSENKET = .02, RAMPE = 1.5;
  function bånd(P, a, b, løft0, ut, kant, ramp) {
    // a, b: avstand fra midtlinjen (meter, venstre = negativ); ut = { pos, uv, idx }
    // ramp (runde 15, brukeren: «ser fortau bra ut?»): de siste ramp meterne i hver ende senkes til NEDSENKET over vegbanen – nedsenket
    // kantstein der fortauet slutter ved kryss og gangfelt, og ingen åpen kant/glippe under fortauet i enden
    const n0 = ut.pos.length / 3; let L = 0, Lt = 0; if (ramp) for (let i = 1; i < P.length; i++) Lt += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      if (i) L += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
      const løft = ramp ? NEDSENKET + (løft0 - NEDSENKET) * Math.min(1, L / ramp, (Lt - L) / ramp) : løft0;
      ut.pos.push(p[0] + nx * a, p[1] + ny * a, p[2] + løft, p[0] + nx * b, p[1] + ny * b, p[2] + løft); ut.uv.push(0, L / 12, 1, L / 12);
      if (kant) { ut.pos.push(p[0] + nx * a, p[1] + ny * a, p[2] - .05, p[0] + nx * a, p[1] + ny * a, p[2] + løft); ut.uv.push(0, L / 12, .08, L / 12); }
    }
    const per = kant ? 4 : 2;
    for (let i = 0; i < P.length - 1; i++) { const a0 = n0 + i * per, b0 = a0 + per; ut.idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); if (kant) ut.idx.push(a0 + 2, b0 + 2, a0 + 3, a0 + 3, b0 + 2, b0 + 3); }
  }
  // (18. nov, hakk: normalene for vegnettene tok opptil 280 ms i ett strekk i Bergen – nettG regner dem i biter med normalerG fra
  // index.html, samme svar som computeVertexNormals; nett() gjør alt i ett)
  function nett(ut, type, offset) { return kjørRett(nettG(ut, type, offset)); }
  function* nettG(ut, type, offset) {
    if (!ut.idx.length) { if (ut.idx.slipp) { ut.pos.slipp(); ut.uv.slipp(); ut.idx.slipp(); } if (ut.col && ut.col.slipp) ut.col.slipp(); return null; }
    const g = new THREE.BufferGeometry(), medFarge = !!(ut.col && ut.col.length && ut.col.length === ut.pos.length);
    // (runde 9) gruppene er Tallrekke.Rekke (se tomR): de samme tallene, uten store vanlige lister
    if (ut.idx.ferdigIndeks) { g.setAttribute('position', new THREE.BufferAttribute(ut.pos.ferdig(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(ut.uv.ferdig(), 2)); g.setIndex(new THREE.BufferAttribute(ut.idx.ferdigIndeks(), 1)); }
    else { g.setAttribute('position', new THREE.Float32BufferAttribute(ut.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(ut.uv, 2)); g.setIndex(ut.idx); }
    // (runde 10) fyllingen: bakkens farge per hjørne (se byggVeger)
    if (medFarge) g.setAttribute('color', ut.col.ferdig ? new THREE.BufferAttribute(ut.col.ferdig(), 3) : new THREE.Float32BufferAttribute(ut.col, 3)); else if (ut.col && ut.col.slipp) ut.col.slipp();
    if (typeof normalerG === 'function') yield* normalerG(g); else g.computeVertexNormals();
    // (runde 10) fyllingen er bratt (1 : 1,5) og lå mørk i skyggesiden som et felt i gresset: normalene bøyes mot loddrett (Claudes
    // forslag: 0,35 av skråningens egen + loddrett), så den får omtrent lyset til bakken rundt
    if (medFarge) { const N = g.attributes.normal.array; for (let k = 0; k < N.length; k += 3) { const x = N[k] * .35, y = N[k + 1] * .35, z = Math.abs(N[k + 2] * .35) + 1, l = Math.hypot(x, y, z); N[k] = x / l; N[k + 1] = y / l; N[k + 2] = z / l; } }
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: vegTekstur(medFarge ? 'fyllingLys' : type), vertexColors: medFarge, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset, side: THREE.DoubleSide }));
    // (normalene peker alltid opp nå: begge sider får forsidens lys – forsideLys i index.html)
    if (medFarge && typeof forsideLys === 'function') { m.material.onBeforeCompile = forsideLys; m.material.customProgramCacheKey = () => 'fylling-forside'; }
    return m;
  }
  // Kanten utenfor vegbanen: fra a meter fra midtlinjen (i vegens høyde + løft) og «bredde» meter ut. Der bakken ligger lavere enn
  // vegen (fylling i en skråning), går kanten skrått ned til bakken (1 : 1,5), så vegen ikke svever. bareFall: bare der den svever.
  // Skulderen (flat) legges i «ut»; fyllingen (skråningen) i «fyll» med jord- og gressfarge – før var hele kilen lys grus og sto
  // som brune flak ved gangvegene og rundkjøringen (14. nov).
  // (runde 10) fri(x, y): fyllingen legges bare der foten ikke står på en annen veg – en innkjørsels fylling lå som et grønt bånd over vegen
  function kant(P, sd, a, bredde, løft, ut, zf, bareFall, fyll, fri) {
    let L = 0, forrige = -1, forrigeF = -1; const F = fyll || ut;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * sd, ny = dx / l * sd;
      if (i) L += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
      const zi = p[2] + løft, x0 = p[0] + nx * (a + bredde), y0 = p[1] + ny * (a + bredde), fall = p[3] ? 0 : zi - zf(x0, y0);
      if (bredde > 0 && !bareFall) { const n0 = ut.pos.length / 3; ut.pos.push(p[0] + nx * a, p[1] + ny * a, zi, x0, y0, zi); ut.uv.push(0, L / 12, 1, L / 12);
        if (forrige >= 0) ut.idx.push(forrige, n0, forrige + 1, forrige + 1, n0, n0 + 1); forrige = n0; }
      const e = Math.min(6, fall * 1.5), x1 = x0 + nx * e, y1 = y0 + ny * e;
      if (fall > (bareFall ? .25 : .12) && (!fri || fri(x1, y1))) { const z1 = Math.min(zi, zf(x1, y1) + .02), n0 = F.pos.length / 3;
        F.pos.push(x0, y0, zi, x1, y1, z1); F.uv.push(0, L / 12, 1, L / 12); if (F.col) { const a = F.farge(x0, y0), b = F.farge(x1, y1); F.col.push(a[0], a[1], a[2], b[0], b[1], b[2]); } if (forrigeF >= 0) F.idx.push(forrigeF, n0, forrigeF + 1, forrigeF + 1, n0, n0 + 1); forrigeF = n0; }
      else forrigeF = -1;
    }
  }
  const tom = () => ({ pos: [], uv: [], idx: [] });
  // RUNDE 9 (20. nov, hakk når du flyr): de store vegnettene samles i Tallrekke.Rekke (spill/tallrekke.js) – voksende tallrekker med
  // plass som gjenbrukes til neste utsnitt – i stedet for vanlige lister, som var store søppelhauger for hvert utsnitt. Samme tall ut
  // (ferdig/ferdigIndeks gir det new Float32Array(liste) og setIndex(liste) ga). Skinnene i vegutstyr endres etterpå (pos[k] -= …) og
  // står derfor fortsatt i vanlige lister (tom).
  const tomR = navn => typeof Tallrekke !== 'undefined' ? { pos: new Tallrekke.Rekke('F', 'veg.pos.' + navn), uv: new Tallrekke.Rekke('F', 'veg.uv.' + navn), idx: new Tallrekke.Rekke('U', 'veg.idx.' + navn) } : tom();
  // (15. nov) Vegene bygges som en generator (yield mellom vegene), så det tunge kan gjøres i små biter FØR utsnittet byttes
  // (KROKER.forbered3d, kjørAsynk i index.html). Gir { nett: ferdige nett, ruter: [data, deler] til ruteNett }; settVeger() legger dem
  // inn i scenen. I Bergen tok dette 0,2–0,3 s midt i byttet, og bildet sto stille så lenge.
  function* byggVeger(u) {
    const ut = { nett: [], ruter: [] };
    const grupper = {}; for (const n of ['fylling', 'bykant', 'skulder', 'gs', 'grus', 'kommunal', 'asfalt', 'rampe', 'kryss', 'fortau']) grupper[n] = tomR(n);
    const gang = u.gangveger || [], alle = u.veger.concat(gang), ru = Veg.rute(alle), zf = (x, y) => nettHoyde(u, x, y);
    // (runde 10, brukerens bilder: «mørke felt» langs vegen) fyllingen (skråningen fra vegkanten ned til bakken) hadde én fast mørk
    // olivenfarge og lå som mørke bånd i gresset. Nå får hvert hjørne bakkens farge der det ligger (u.bunn, snitt av 3 × 3 punkter), og
    // teksturen er lys og nøytral med strå – fyllingen går i ett med bakken rundt.
    if (u.bunn) { const F = grupper.fylling; F.col = typeof Tallrekke !== 'undefined' ? new Tallrekke.Rekke('F', 'veg.col.fylling') : []; F.farge = bunnFarge(u); }
    const kryss = Veg.finnKryssG ? yield* Veg.finnKryssG(u.veger) : Veg.finnKryss(u.veger); u.kryss = kryss; u.vegRute = { ru, alle };
    for (let li = 0; li < u.veger.length; li++) { const v = u.veger[li]; yield;
      // ramper, svingefelt og ringen i en rundkjøring: asfalt med hvite kantlinjer, uten midtlinje
      const w = v.w, type = v.t ? 'rampe' : 'ERF'.includes(v.k) ? 'asfalt' : v.k === 'K' ? 'kommunal' : 'grus';
      // rette strekk i jevn stigning trenger ikke et punkt hver 2,5 m (Veg.tynn): vegene var 142 000 av 640 000 trekanter ved Dombås
      bånd(Veg.tynn(v.P), -w, w, 0, grupper[type], false);
      const friFot = (x, y) => ru.klaring(x, y, li, 8) > .6;
      if (!Veg.vanlig(v) || !'ERFK'.includes(v.k)) { for (const sd of [1, -1]) kant(v.P, sd, w, 0, -.02, grupper.skulder, zf, true, grupper.fylling, friFot); continue; }
      if (v.by && 'RFK'.includes(v.k)) for (const sd of [1, -1]) {
        // fortauet stopper ved kryssene og der det ville ligget på en annen veg eller gang- og sykkelveg; korte rester (under 6 m) droppes
        const biter = []; let b = [];
        for (let i = 0; i < v.P.length; i++) { const p = v.P[i], q = v.P[Math.min(v.P.length - 1, i + 1)], o = v.P[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, x = p[0] - (q[1] - o[1]) / l * sd * (w + 1), y = p[1] + (q[0] - o[0]) / l * sd * (w + 1);
          if ((i & 31) === 31) yield;
          if (kryss.nær(p[0], p[1], 2.2) || ru.klaring(x, y, li, 10) < 1.1) { if (b.length > 1) biter.push(b); b = []; } else b.push(p); }
        if (b.length > 1) biter.push(b);
        for (const B of biter) { if (Veg.lengde(B) < 6) continue; bånd(Veg.tynn(B), sd * w, sd * (w + 2), KANTSTEIN, grupper.fortau, true, RAMPE);
          // skråkanten bak fortauet er grå i tettstedene (15. nov: den var gressgrønn midt i Oslo sentrum)
          kant(B, sd, w + 2, 0, .13, grupper.skulder, zf, true, grupper.bykant); }
      } else { const Pt = Veg.tynn(v.P, .06, .05, 7.5); for (const sd of [1, -1]) kant(Pt, sd, w, .8, -.04, grupper.skulder, zf, false, grupper.fylling, friFot); }
    }
    // gang- og sykkelvegene: smal asfalt uten oppmerking (gangfeltene, t = 5, er striper og ikke asfalt)
    for (const v of gang) if (v.t !== 5) { yield; bånd(Veg.tynn(v.P), -v.w, v.w, 0, grupper.gs, false); for (const sd of [1, -1]) kant(v.P, sd, v.w, 0, -.02, grupper.skulder, zf, true, grupper.fylling); }
    // rundkjøringene: en brolagt kant med kantstein rundt midtøya (høyden følger ringens vegbane)
    for (const rk of u.rundt || []) { const ri = rk.r - rk.w, ap = Math.max(.8, Math.min(1.6, ri * .25)); if (ri < 3 || Math.abs(rk.x) > u.S - 30 || Math.abs(rk.y) > u.S - 30) continue;
      const ringP = []; for (const v of u.veger) if (v.t === 3) for (const p of v.P) if (Math.abs(Math.hypot(p[0] - rk.x, p[1] - rk.y) - rk.r) < 3) ringP.push(p);
      if (ringP.length < 6) continue;
      const n = Math.max(16, Math.round(2 * Math.PI * ri / 1.5)), C = [];
      for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, x = rk.x + Math.cos(a) * ri, y = rk.y + Math.sin(a) * ri; let best = ringP[0], bd = Infinity;
        for (const p of ringP) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; best = p; } } C.push([x, y, best[2]]); }
      bånd(C, 0, ap, .12, grupper.fortau, true); }
    yield* vegutstyr(u, ut, kryss, ru);
    // rekkefølgen når flater ligger oppå hverandre: skulder nederst, så gangveg, grus, kommunal veg, asfalt, svingefelt og fortau øverst
    const OFF = { fylling: -1.5, bykant: -1.5, skulder: -2, gs: -3, grus: -3.5, kommunal: -4, asfalt: -5, rampe: -5, kryss: -6, fortau: -7 };
    for (const [type, g] of Object.entries(grupper)) { yield; const m = yield* nettG(g, type, OFF[type]); if (m) ut.nett.push(m); }
    // kryssene: asfalt uten oppmerking langs hver arm (grusveger møtes på grus), og fotgjengerfeltene som hvite striper
    const flate = tomR('flate'), grusflate = tomR('grusflate'), felt = { pos: [], idx: [] };
    // (runde 10: hjørner som ville svevd over bakken eller ligget begravd droppes – Veg.kryssFlate med bakken slik den tegnes)
    for (const n of kryss) { yield; Veg.kryssFlate(n, u.veger, n.armer.some(a => 'ERFK'.includes(a.k)) ? flate : grusflate, zf); }
    // (runde 10: forskyvningen var −10 – så mye at flaten kunne tegnes gjennom en liten kul i bakken foran den når du ser langs bakken.
    // −6 er nok til å ligge over vegbanen (−5) og under fortauet (−7).)
    for (const [g, type] of [[flate, 'kryss'], [grusflate, 'grusflate']]) { const m = yield* nettG(g, type, -6); if (m) ut.nett.push(m); }
    yield;
    // gangfeltene fra NVDB (t = 5): stripene der gangfeltet ligger i en vegbane. Uten vegtype i dataene: felt ved kryssene i tettstedene.
    u.gangfelt = [];
    if (u.vegtype) { for (const v of gang) { if (v.t !== 5) continue;
        const bil = li => li < u.veger.length, inne = v.P.map(p => { const b = ru.nærmest(p[0], p[1], 5, bil); return !!b && b.d < alle[b.li].w; });
        for (let i = 0; i < inne.length;) { if (!inne[i]) { i++; continue; } let j = i; while (j + 1 < inne.length && inne[j + 1]) j++;
          const a = v.P[i], b = v.P[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (l > 2) { Veg.striper(a[0], a[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, l, 3, Math.max(a[2], b[2]) + .05, felt); u.gangfelt.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }); }
          i = j + 1; } } }
    else for (const f of Veg.gangfelt(kryss)) { Veg.striper(f.x + f.dy * f.w, f.y - f.dx * f.w, -f.dy, f.dx, 2 * f.w, 3, f.z + .05, felt); u.gangfelt.push({ x: f.x, y: f.y }); }
    // vikelinjer: der en veg går inn i en rundkjøring, en rad hvite merker tvers over innkjøringsfeltet (ikke over utkjøringen)
    for (const n of kryss) { if (!n.armer.some(a => a.t === 3)) continue;
      let rk = null, rd = Infinity; for (const r of u.rundt || []) { const d = Math.hypot(r.x - n.x, r.y - n.y); if (d < rd) { rd = d; rk = r; } }
      if (!rk || rd > rk.r + 8) continue;
      // (tx, ty): kjøreretningen i ringen (mot klokka) der armen møter den
      const tx = -(n.y - rk.y) / (rd || 1), ty = (n.x - rk.x) / (rd || 1);
      for (const a of n.armer) { if (a.t === 3 || !'ERFK'.includes(a.k)) continue; const med = a.dx * tx + a.dy * ty; if (med > .25) continue;
        // enveis innkjøring: hele bredden; tovegs arm: halvdelen til venstre sett utover (de som kjører inn mot ringen)
        const hel = med < -.25, lx = -a.dy, ly = a.dx, fra = hel ? -a.w + .15 : .1, lang = (hel ? 2 * a.w : a.w) - (hel ? .3 : .2), x0 = a.x + lx * fra, y0 = a.y + ly * fra, z = a.z + .05;
        // merker på 0,5 × 0,6 m med 0,25 m mellomrom
        for (let m = 0; m + .5 <= lang + 1e-6; m += .75) { const n0 = felt.pos.length / 3;
          for (const [q, h] of [[m, -.3], [m + .5, -.3], [m + .5, .3], [m, .3]]) felt.pos.push(x0 + lx * q + a.dx * h, y0 + ly * q + a.dy * h, z);
          felt.idx.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3); } } }
    if (felt.idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(felt.pos, 3)); g.setIndex(felt.idx); g.computeVertexNormals();
      const mg = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xecebe5, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12, side: THREE.DoubleSide }));
      ut.nett.push(mg); }
    return ut;
  }
  // de ferdige vegnettene inn i scenen (i selve byttet av utsnitt)
  function settVeger(klar, R) {
    for (const m of klar.nett) { R.scene.add(m); liv.mesh.push(m); }
    for (const [data, deler] of klar.ruter) { const n = data.length / 4; for (const [g, farge] of deler) {
      const gr = ruteNett(R, n, (k, o) => { o.position.set(data[k * 4], data[k * 4 + 1], data[k * 4 + 2]); o.rotation.set(0, 0, data[k * 4 + 3]); }, g, new THREE.MeshLambertMaterial({ color: farge }), { celle: 160, maks: 380 });
      liv.mesh.push(...gr.mesh); } }
  }

  // Rekkverk langs E- og R-veg og brøytestikker (oransje topp) hver 25. meter langs de vanlige vegene utenfor tettstedene.
  // Ingenting i kryssene eller der det ville stått i en annen vegbane eller på en gang- og sykkelveg (klaring under 0,4 m).
  function* vegutstyr(u, ut, kryss, ru) {
    const stolper = [], stikker = [], skinne = tom();
    for (let li = 0; li < u.veger.length; li++) { const v = u.veger[li]; yield;
      if (v.by || !Veg.vanlig(v) || !'ERFK'.includes(v.k)) continue; const w = v.w, fri = (x, y) => ru.klaring(x, y, li, 8) > .4;
      let L = 0, nesteStikk = 12, nesteStolpe = 0, bit = [];
      const slutt = () => { if (bit.length > 1) bånd(bit, w + .85, w + .85, 0, skinne, false); bit = []; };
      for (let i = 1; i < v.P.length; i++) {
        const a = v.P[i - 1], b = v.P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!l) continue; const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, ret = Math.atan2(b[1] - a[1], b[0] - a[0]);
        for (; nesteStikk < L + l; nesteStikk += 25) { const f = (nesteStikk - L) / l, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f;
          if (kryss.nær(x, y, 2)) continue;
          for (const sd of [-1, 1]) if (fri(x + nx * sd * (w + 1.1), y + ny * sd * (w + 1.1))) stikker.push(x + nx * sd * (w + 1.1), y + ny * sd * (w + 1.1), z - .1, ret); }
        if ('ER'.includes(v.k)) { for (; nesteStolpe < L + l; nesteStolpe += 4) { const f = (nesteStolpe - L) / l, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f;
            if (kryss.nær(x, y, 3) || !fri(x + nx * (w + .9), y + ny * (w + .9))) continue;
            stolper.push(x + nx * (w + .9), y + ny * (w + .9), z - .1, ret); }
          // skinnen: der stolpene står
          if (kryss.nær(a[0], a[1], 3) || !fri(a[0] + nx * (w + .9), a[1] + ny * (w + .9))) slutt(); else bit.push([a[0], a[1], a[2] + .45]); }
        L += l;
      }
      slutt();
    }
    // skinnen: en loddrett stripe (0,3 m høy) langs høyre side
    if (skinne.pos.length) { for (let k = 0; k < skinne.pos.length; k += 6) skinne.pos[k + 5] -= .3; const m = nett(skinne, 'fortau', -1); m.material.color.setRGB(.75, .77, .8); ut.nett.push(m); }
    // stolpene og brøytestikkene ligger i ruter (ruteNett i index.html): bare rutene i synsfeltet og nærmere enn 380 m tegnes
    const lag = (data, deler) => { if (data.length) ut.ruter.push([data, deler]); };
    lag(stolper, [[kasse(0, 0, 0, .1, .1, .75), 0x8a8d90]]);
    lag(stikker, [[kasse(0, 0, 0, .05, .05, 1.6), 0x2a2a2a], [kasse(0, 0, 1.6, .055, .055, .35), 0xe8641c]]);
  }

  // ---------- trafikk og folk ----------
  // avstanden langs linjen til hvert punkt (D); regnet på forhånd i forbered3d-kroken (u.vegD, vegAvstander) eller her
  const avstander = v => { const D = [0]; for (let i = 1; i < v.P.length; i++) D.push(D[i - 1] + Math.hypot(v.P[i][0] - v.P[i - 1][0], v.P[i][1] - v.P[i - 1][1])); return D; };
  function velgLinjer(u, krav, liste) { return kjørRett(velgLinjerG(u, krav, liste)); }
  // (generator: samme linjer, yield for hver 64. veg – forbered3d-kroken lager dem på forhånd, u.livLinjer)
  function* velgLinjerG(u, krav, liste) { const ut = []; let n = 0;
    for (const v of (liste || u.veger)) { if ((++n & 63) === 0) yield; if (!krav(v)) continue; const D = (u.vegD && u.vegD.get(v)) || avstander(v); const l = { ...v, D, L: D[D.length - 1] }; if (l.L > 80) ut.push(l); }
    return ut; }
  // hvilke linjer bilene og folkene bruker
  const KRAV_BIL = v => 'ERFK'.includes(v.k) && Veg.vanlig(v), KRAV_GATE = v => v.by && 'RFK'.includes(v.k) && Veg.vanlig(v), KRAV_GS = v => v.by && v.t !== 5;
  // (18. nov, hakk: i Bergen tok velgLinjer 80 ms i selve byttet – nå regnes avstandene på forhånd, med yield mellom vegene)
  function* vegAvstander(u) { const m = new Map(); for (const v of (u.veger || []).concat(u.gangveger || [])) { m.set(v, avstander(v)); yield; } return m; }
  function punkt(v, s, side) {   // posisjon s meter langs linjen, «side» meter til høyre for kjøreretningen
    let i = 1; while (i < v.D.length - 1 && v.D[i] < s) i++;
    const a = v.P[i - 1], b = v.P[i], f = Math.max(0, Math.min(1, (s - v.D[i - 1]) / (v.D[i] - v.D[i - 1] || 1))), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [a[0] + dx * f + dy / l * side, a[1] + dy * f - dx / l * side, a[2] + (b[2] - a[2]) * f, Math.atan2(dy, dx)];
  }
  const kasse = (x, y, z, sx, sy, sz) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z + sz / 2); return g; };
  function instanser(R, deler, n) { return deler.map(([g, farge]) => { const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial(farge ? { color: farge } : {}), n);
    if (!farge) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.frustumCulled = false; m.count = 0; R.scene.add(m); liv.mesh.push(m); return m; }); }
  let kjegleBilde = null;
  // (runde 11, brukerens bilder: «ser ikke bra nok ut») bilene i trafikken: avrundet karosseri (lakken i instansfargen), glasshus som
  // smalner oppover med skrå frontrute, tak, støtfangere og runde dekk (Kjoretoy3d.form, samme former som feltbilen). To nett: lakken
  // (instansfarge) og resten (hjørnefarger: glass, dekk, støtfangere, grill). Ca. 800 trekanter per bil (før ca. 200 i klosser).
  // Uten Kjoretoy3d: klossene som før.
  function bilNett(R, n) {
    if (!window.Kjoretoy3d || !Kjoretoy3d.form || !window.MODELLER) { const hjul = []; for (const [x, y] of [[1.35, .82], [1.35, -.82], [-1.35, .82], [-1.35, -.82]]) { const g = new THREE.CylinderGeometry(.33, .33, .22, 10); g.translate(x, y, .33); hjul.push(g); }
      return instanser(R, [[samle([kasse(0, 0, .3, 4.4, 1.78, .62), kasse(-.25, 0, 1.45, 2.2, 1.6, .08), kasse(1.55, 0, .88, 1.2, 1.7, .12)])], [kasse(-.25, 0, .9, 2.3, 1.66, .55), 0x1f262e], [samle(hjul), 0x101010]], n); }
    const F = Kjoretoy3d.form, H = [1, 1, 1], GL = [.16, .19, .23], SV = [.07, .07, .08], GR = [.2, .2, .21], FE = [.34, .35, .37], A = [], B = [];
    // karosseriet: lavt og langt, fronten heller litt bakover; panseret og bagasjelokket litt lavere enn beltelinja
    F.rundBoks(A, 0, 0, .36, 4.4, 1.78, .54, .2, H, { skrå: .35 });
    // glasshuset (smalner oppover, skrå frontrute og bakrute) og taket
    F.rundBoks(B, -.32, 0, .9, 2.4, 1.6, .5, .18, GL, { smal: .84, skrå: .95 }); F.rundBoks(A, -.5, 0, 1.34, 1.62, 1.4, .13, .06, H);
    // støtfangere, grill og dekk (felgen bare på yttersiden)
    const kl = (x, y, z, sx, sy, sz, c) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z + sz / 2); B.push(F.farg(g, c)); };
    for (const e of [-1, 1]) kl(e * 2.17, 0, .3, .14, 1.74, .18, SV);
    kl(2.18, 0, .52, .06, .8, .14, GR);
    // dekkene er for det meste skjult av karosseriet: en enkel sylinder med felgen som skive på yttersiden
    for (const [x, y] of [[1.35, .8], [1.35, -.8], [-1.35, .8], [-1.35, -.8]]) { const g = new THREE.CylinderGeometry(.33, .33, .24, 10); g.translate(x, y, .33); B.push(F.farg(g, SV));
      const f = new THREE.CircleGeometry(.17, 8); f.rotateX(-Math.sign(y) * Math.PI / 2); f.translate(x, y + Math.sign(y) * .125, .33); B.push(F.farg(f, FE)); }
    const lakk = MODELLER.samle(A), rest = MODELLER.samle(B), mA = new THREE.InstancedMesh(lakk, new THREE.MeshLambertMaterial(), n), mB = new THREE.InstancedMesh(rest, new THREE.MeshLambertMaterial({ vertexColors: true }), n);
    mA.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    for (const m of [mA, mB]) { m.frustumCulled = false; m.count = 0; m.userData.kilde = 'liv3d.js'; R.scene.add(m); liv.mesh.push(m); }
    return [mA, mB];
  }
  // folkene på fortauene er den felles, avrundede figuren (spill/figur3d.js) – én flokk (nær og fjern), gangen i skyggeleggeren.
  // Claudes forslag: klær, hår og hud å velge mellom, og hvor mange som har lue, langt hår eller sekk
  const FOLK = { jakker: [[.6, .12, .1], [.15, .25, .45], [.85, .78, .6], [.25, .35, .2], [.2, .2, .22], [.7, .55, .2], [.5, .5, .55], [.35, .15, .35], [.12, .3, .32], [.78, .78, .74]],
    bukser: [[.16, .18, .24], [.12, .12, .13], [.3, .27, .22], [.22, .26, .36], [.4, .38, .34]], hår: [[.18, .13, .09], [.32, .22, .12], [.08, .07, .06], [.62, .5, .3], [.5, .48, .45]],
    hud: [[.88, .71, .58], [.8, .62, .48], [.62, .44, .32], [.42, .3, .22], [.92, .76, .64]], lue: .2, langt: .3, sekk: .25,
    // folk lenger unna kameraet enn dette (m) tegnes ikke – de er knapt et punkt, og bevegelsen i skyggeleggeren koster per hjørne
    synlig: 320 };
  // (19. des, brukeren: «lag enda flere 3D-modeller») Trafikken har flere biltyper: hver bil får en fast type (buss bare på europa-,
  // riks- og fylkesveg), og hver type har sitt par instansnett (lakk + resten). Lyktene er felles nett som strekkes til bilens lengde.
  function bilTyper(R) { const T = Biler3d.TRAFIKK, grupper = {};
    liv.biler.forEach((b, k) => { let t = T[(k * 7 + 3) % T.length]; if (t === 'buss' && !/^[ERF]$/.test(b.v.k)) t = 'sedan'; b.k = k; (grupper[t] || (grupper[t] = [])).push(b); });
    for (const t of Object.keys(grupper)) { const g = Biler3d.geo(t, 't'), I = grupper[t];
      const mA = new THREE.InstancedMesh(g.lakk, new THREE.MeshLambertMaterial(), I.length), mB = new THREE.InstancedMesh(g.rest, new THREE.MeshLambertMaterial({ vertexColors: true }), I.length);
      I.forEach((b, j) => { b.nett = [mA, mB]; b.nr = j; b.type = t; b.lf = (g.L / 2 + .02) / 2.21; b.kf = g.L / 2 - 2.2; mA.setColorAt(j, new THREE.Color(...b.farge)); });
      for (const m of [mA, mB]) { m.frustumCulled = false; m.count = 0; m.userData.kilde = 'liv3d.js'; m.userData.antall = I.length; m.userData.biltype = t; R.scene.add(m); liv.mesh.push(m); liv.bilMesh.push(m); } }
    liv.bilVar = true; }
  function startLiv(u, R) {
    let f = 4242; const rnd = () => (f = (f * 1664525 + 1013904223) >>> 0) / 4294967296, mob = VW < 700;
    // biler: lakk (instansfarge), ruter, hjul
    const LL = u.livLinjer; u.livLinjer = null;
    const veg = LL ? LL.veg : velgLinjer(u, KRAV_BIL);
    // ender i en tunnelportal eller ved kanten av utsnittet: bilen kommer inn igjen et annet slikt sted i stedet for å snu
    liv.åpne = []; for (const v of veg) for (const e of [0, 1]) if (v.åpen && v.åpen[e]) liv.åpne.push([v, e]);
    if (veg.length) {
      // (19. des) flere biltyper i trafikken (spill/biler3d.js): et par nett per type; uten Biler3d: én type som før
      const flereTyper = !!(window.Biler3d && Biler3d.klar());
      liv.bilMesh = flereTyper ? [] : bilNett(R, mob ? 12 : 32);
      // (17. nov, brukeren: «det er for mye biltrafikk på øde veier») antall biler følger vegene: mest i tettstedene, noe på riks- og
      // europaveger, nesten ingenting på øde veger – og bilene velger veg etter samme vekt (tak som før: 32 PC / 12 mobil).
      const vekt = veg.map(v => { const q = v.P && v.P[v.P.length >> 1], by = !!(q && u.iBy && u.iBy(q[0], q[1])); return v.L / 1000 * (by ? 4 : v.k === 'E' ? .5 : v.k === 'R' ? .3 : .06); }), sumV = vekt.reduce((a, b) => a + b, 0), nBil = Math.max(1, Math.min(mob ? 12 : 32, Math.round(sumV)));
      const velgVeg = () => { let t = rnd() * sumV; for (let i = 0; i < veg.length; i++) { t -= vekt[i]; if (t <= 0) return veg[i]; } return veg[veg.length - 1]; }; liv.bilTak = nBil;
      liv.biler = Array.from({ length: nBil }, () => { const v = velgVeg(); return { v, s: rnd() * v.L, dir: rnd() < .5 ? 1 : -1, fart: (v.k === 'K' ? 8 : 13) + rnd() * 5, farge: BILFARGER[Math.floor(rnd() * BILFARGER.length)] }; });
      if (flereTyper) bilTyper(R); else liv.biler.forEach((b, k) => { liv.bilMesh[0].setColorAt(k, new THREE.Color(...b.farge)); });
      // frontlys og baklys (lyser om kvelden, spill/natt3d.js gir mørket) og lyskjegler på vegen foran bilen
      const n = liv.biler.length, front = samle([kasse(2.21, .6, .5, .05, .32, .13), kasse(2.21, -.6, .5, .05, .32, .13)]), bak = samle([kasse(-2.21, .62, .55, .05, .28, .12), kasse(-2.21, -.62, .55, .05, .28, .12)]);
      const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.Float32BufferAttribute([2.3, -.9, .08, 16, -3.2, .08, 16, 3.2, .08, 2.3, -.9, .08, 16, 3.2, .08, 2.3, .9, .08], 3));
      kg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
      // (bildet av lyskjeglen tegnes én gang og brukes av alle utsnitt – 2048 småruter med fargetekst hver gang før)
      const kc = kjegleBilde || (kjegleBilde = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const kgx = c.getContext('2d'); for (let x = 0; x < 64; x++) for (let y = 0; y < 32; y++) {
        const a = Math.pow(1 - x / 64, 1.4) * Math.sin(Math.PI * (y + .5) / 32) ** 2; kgx.fillStyle = `rgba(255,240,200,${a.toFixed(3)})`; kgx.fillRect(x, y, 1, 1); } return c; })());
      const lag = (g, mat) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.count = 0; R.scene.add(m); liv.mesh.push(m); liv.bilMesh.push(m); return m; };
      liv.lys = { front: lag(front, new THREE.MeshBasicMaterial({ color: 0xb4b4ae })), bak: lag(bak, new THREE.MeshBasicMaterial({ color: 0x700e0a })),
        kjegle: lag(kg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(kc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })) };
      liv.lys.kjegle.material.userData.egetKart = true;
    }
    // folk på fortauene i tettstedene: klær i tilfeldige farger
    const gate = LL ? LL.gate : velgLinjer(u, KRAV_GATE).concat(velgLinjer(u, KRAV_GS, (u.gangveger || []).concat(u.gågater || [])));
    if (gate.length) {
      const N = mob ? 16 : 45;
      liv.folk = Array.from({ length: N }, () => { const v = gate[Math.floor(rnd() * gate.length)]; return { v, s: rnd() * v.L, dir: rnd() < .5 ? 1 : -1, fart: 1.1 + rnd() * .5, side: v.g ? .6 : v.w + .9, gs: !!v.g, fase: rnd() * 6 }; });
      if (window.Figur3d) { const D = Figur3d.DEL, valg = l => l[Math.floor(rnd() * l.length)];
        liv.folkFlokk = Figur3d.flokk(R, { maks: N, kilde: 'liv3d.js', deler: D.hår | D.langt | D.lue | D.sekk });
        liv.folk.forEach(p => { p.farger = Figur3d.farger(valg(FOLK.jakker), valg(FOLK.bukser), valg(FOLK.hår), valg(FOLK.hud)); p.str = .93 + rnd() * .13;
          p.maske = (rnd() < FOLK.lue ? D.lue : rnd() < FOLK.langt ? D.hår | D.langt : D.hår) | (rnd() < FOLK.sekk ? D.sekk : 0); }); }
      else { const bein = samle([kasse(0, .1, 0, .14, .14, .84), kasse(0, -.1, 0, .14, .14, .84)]), kropp = kasse(0, 0, .84, .26, .42, .62), hode = new THREE.SphereGeometry(.11, 10, 8); hode.translate(0, 0, 1.6);
        liv.folkMesh = instanser(R, [[bein, 0x2a2c33], [kropp], [hode, 0xd2a888]], N); liv.folk.forEach((p, k) => liv.folkMesh[1].setColorAt(k, new THREE.Color(...FOLK.jakker[k % FOLK.jakker.length]))); }
    }
    liv.start = JSON.stringify([(liv.biler || []).map(b => [b.v.k, b.v.L.toFixed(2), b.s.toFixed(3), b.dir]), (liv.folk || []).map(p => [p.v.k, p.v.L.toFixed(2), p.s.toFixed(3), p.dir])]);
    // fugler: tre flokker som sirkler over utsnittet
    const vinge = new THREE.BufferGeometry(); vinge.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -.3, .9, .08, .25, 0, 0, 0, 0, 0, .25, 0, 0, -.3, -.9, .08], 3)); vinge.computeVertexNormals();
    liv.fuglMesh = instanser(R, [[vinge, 0x1c1c1c]], 24); liv.fugler = Array.from({ length: 24 }, (_, k) => ({ flokk: k % 3, nr: Math.floor(k / 3), fase: rnd() * 6 }));
    liv.flokker = [0, 1, 2].map(() => ({ x: (rnd() - .5) * u.S, y: (rnd() - .5) * u.S, r: 150 + rnd() * 300, h: 70 + rnd() * 80, v: (rnd() < .5 ? 1 : -1) * (.05 + rnd() * .04) }));
    // røyk fra noen av pipene (dem nærmest midten)
    const piper = (u.hus && u.hus.piper) || [], valgt = [];
    for (let k = 0; k + 2 < piper.length && valgt.length < (mob ? 12 : 30); k += 3) if ((k / 3) % 3 === 0) valgt.push([piper[k], piper[k + 1], piper[k + 2]]);
    if (valgt.length) {
      const N = valgt.length * 8, pos = new Float32Array(N * 3), c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(225,225,228,.55)'); gr.addColorStop(1, 'rgba(225,225,228,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      liv.røyk = { piper: valgt, alder: Array.from({ length: N }, () => rnd() * 10), punkter: new THREE.Points(geo, new THREE.PointsMaterial({ size: 3.2, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })) };
      liv.røyk.punkter.material.userData.egetKart = true;
      liv.røyk.punkter.frustumCulled = false; R.scene.add(liv.røyk.punkter); liv.mesh.push(liv.røyk.punkter);
    }
    // vind i trærne: toppen svaier litt, hvert tre i sin egen takt
    liv.vind = [];
    for (const m of R.treMesh || []) if (m.geometry === TREGEO.gran || m.geometry === TREGEO['løv']) {
      // vinden (spill/vind3d.js): svaiingen og takten følger vindfarten, og trærne heller med vinden
      m.material.onBeforeCompile = sh => { sh.uniforms.uTid = { value: 0 }; Object.assign(sh.uniforms, Vind3d.U()); liv.vind.push(sh);
        sh.vertexShader = Vind3d.DEKL + 'uniform float uTid;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float vh = max(0.0, transformed.z), fx = instanceMatrix[3].x, fy = instanceMatrix[3].y;
          transformed.x += sin(uVindT * 1.3 + fx * .05 + fy * .07) * .035 * uVindK * vh * vh; transformed.y += cos(uVindT * 1.1 + fx * .06) * .02 * uVindK * vh * vh;`)
          .replace('#include <project_vertex>', Vind3d.prosjekt(1)); };
      m.material.needsUpdate = true;
    }
  }
  // teksturene som lages på nytt for hvert utsnitt (lyskjegle, røyk) frigjøres med materialet; de andre teksturene er felles og beholdes
  function fjern(R) { if (liv && liv.folkFlokk) liv.folkFlokk.kast(); if (liv) for (const m of liv.mesh) { R.scene.remove(m); m.geometry.dispose(); if (m.material.userData.egetKart && m.material.map) m.material.map.dispose(); m.material.dispose(); } liv = { mesh: [] }; }
  if (KROKER.forbered3d) KROKER.forbered3d.push(async u => { u.vegKlar = u.veger && u.veger.length ? await kjørAsynk(byggVeger(u)) : null; u.vegD = u.S <= 2200 ? await kjørAsynk(vegAvstander(u)) : null;
    u.livLinjer = u.S <= 2200 && u.veger ? { veg: await kjørAsynk(velgLinjerG(u, KRAV_BIL)), gate: (await kjørAsynk(velgLinjerG(u, KRAV_GATE))).concat(await kjørAsynk(velgLinjerG(u, KRAV_GS, (u.gangveger || []).concat(u.gågater || [])))) } : null; });
  KROKER.sett3d.push((u, R) => { fjern(R); if (u.veger && u.veger.length) settVeger(u.vegKlar || kjørRett(byggVeger(u)), R); u.vegKlar = null; if (u.S <= 2200) startLiv(u, R.ut === u ? R : R); u.vegD = null; });

  // ---------- hver ramme ----------
  let d = null;
  KROKER.ramme3d.push(R => {
    if (!liv || !R.ut) return; if (!d) d = new THREE.Object3D(); const nå = performance.now() / 1000, dt = Math.min(.1, nå - (sist || nå)); sist = nå; const u = R.ut;
    for (const sh of liv.vind || []) sh.uniforms.uTid.value = nå;
    // fig: (person, matrise) for figurene (Figur3d-flokken) i stedet for mesh; de går uten hopp (gangen er i skyggeleggeren)
    const flytt = (liste, mesh, høyde, fig) => liste.forEach((o, k) => {
      o.s += o.fart * dt * o.dir;
      if (o.s > o.v.L || o.s < 0) { const e = o.s < 0 ? 0 : 1;
        if (!høyde && o.v.åpen && o.v.åpen[e] && liv.åpne.length > 1) { const [v2, e2] = liv.åpne[Math.floor(Math.random() * liv.åpne.length)]; o.v = v2; o.s = e2 ? v2.L : 0; o.dir = e2 ? -1 : 1; }
        else { o.s = e ? o.v.L : 0; o.dir = e ? -1 : 1; } }
      const [x, y, z, v] = punkt(o.v, o.s, (o.side || 1.7) * o.dir), bob = høyde && !fig ? Math.abs(Math.sin(nå * 7 + (o.fase || 0))) * .04 : 0;
      // z er vegbanens høyde (flat på tvers, løftet opp på bruene av infra3d.js); fortauet ligger 15 cm over
      d.position.set(x, y, z + (høyde && !o.gs ? .17 : .02) + bob); d.rotation.set(0, 0, v + (o.dir < 0 ? Math.PI : 0)); d.scale.setScalar(o.str || 1); d.updateMatrix();
      if (fig) fig(o, d.matrix); else for (const m of mesh) m.setMatrixAt(k, d.matrix); });
    if (liv.lys) { const m = window.NATT ? Math.max(0, Math.min(1, (NATT.mørke - .25) / .4)) : 0;
      liv.lys.front.material.color.setRGB(.7 + .3 * m, .7 + .27 * m, .68 + .17 * m); liv.lys.bak.material.color.setRGB(.44 + .56 * m, .055 + .07 * m, .04 + .05 * m);
      liv.lys.kjegle.visible = m > .01; liv.lys.kjegle.material.opacity = m * .42; }
    if (liv.biler) {
      if (liv.bilVar && liv.lys) flytt(liv.biler, null, false, (o, m) => { o.nett[0].setMatrixAt(o.nr, m); o.nett[1].setMatrixAt(o.nr, m);
        // lyktene strekkes til bilens lengde, lyskjeglen flyttes fram til fronten
        d.scale.set(o.lf, 1, 1); d.updateMatrix(); liv.lys.front.setMatrixAt(o.k, d.matrix); liv.lys.bak.setMatrixAt(o.k, d.matrix);
        d.scale.set(1, 1, 1); d.translateX(o.kf); d.updateMatrix(); liv.lys.kjegle.setMatrixAt(o.k, d.matrix); });
      else flytt(liv.biler, liv.bilMesh, false);
      for (const m of liv.bilMesh) { m.count = m.userData.antall !== undefined ? m.userData.antall : liv.biler.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    if (liv.folk && liv.folkFlokk) { const fl = liv.folkFlokk; fl.start(); flytt(liv.folk, null, true, (o, m) => { o.fase += o.fart * dt * 4.2; const e = m.elements, c = R.cam.position; if ((e[12] - c.x) ** 2 + (e[13] - c.y) ** 2 + (e[14] - c.z) ** 2 > FOLK.synlig * FOLK.synlig) return; fl.legg(m, { fase: o.fase, sving: 1, maske: o.maske, farger: o.farger }); }); fl.slutt(); }
    else if (liv.folk) { flytt(liv.folk, liv.folkMesh, true); for (const m of liv.folkMesh) { m.count = liv.folk.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
    if (liv.fugler) { liv.fugler.forEach((f, k) => { const F = liv.flokker[f.flokk], a = nå * F.v + f.nr * .05, rr = F.r + (f.nr % 3) * 6;
        d.position.set(F.x + Math.cos(a) * rr - (f.nr % 2) * 4, F.y + Math.sin(a) * rr, (hoyde3d(F.x + u.cx, F.y + u.cy) - u.h0) * R.EX + F.h + Math.sin(nå + f.nr) * 2);
        d.rotation.set(0, 0, a + (F.v > 0 ? Math.PI : 0)); d.scale.set(1.2, 1.2, 1 + Math.sin(nå * 9 + f.fase) * 2.5); d.updateMatrix(); liv.fuglMesh[0].setMatrixAt(k, d.matrix); });
      liv.fuglMesh[0].count = liv.fugler.length; liv.fuglMesh[0].instanceMatrix.needsUpdate = true; }
    if (liv.røyk) { const p = liv.røyk.punkter.geometry.attributes.position;
      liv.røyk.alder.forEach((a, k) => { a = (a + dt) % 10; liv.røyk.alder[k] = a; const [x, y, z] = liv.røyk.piper[Math.floor(k / 8)]; p.setXYZ(k, x + a * .35, y + a * .15 + Math.sin(a + k) * .3, z + a * .55); });
      p.needsUpdate = true; }
  });
  // kryssene kan også finnes av andre moduler (spill/gate3d.js: benker og søppelkasser ved fotgjengerfeltene)
  // Vegbanen eller brudekket under et punkt (Gå-modus går oppå dem): høyden, eller null når punktet ikke ligger på en veg eller bru.
  function dekke(u, x, y) {
    let z = null;
    if (u.vegRute) { const b = u.vegRute.ru.nærmest(x, y, 6); if (b) { const v = u.vegRute.alle[b.li]; if (b.d < v.w + .3) { const p = v.P[b.i - 1], q = v.P[b.i]; z = p[2] + (q[2] - p[2]) * b.f; } } }
    for (const m of u.bruer3d || []) { if (x < m.bb[0] || x > m.bb[2] || y < m.bb[1] || y > m.bb[3]) continue;
      const pr = Bruer.projiser(m.P2, x, y); if (pr.d < m.W / 2 && pr.s > 0 && pr.s < m.L && !(m.sprengt && pr.s > m.L * Bruer.GAP[0] && pr.s < m.L * Bruer.GAP[1])) { const zb = m.zPå(pr.s) + .03; if (z === null || zb > z) z = zb; } }
    return z;
  }
  // start(): hvor bilene og folkene startet i siste utsnitt (veg, plass, retning) – for prøvene (likt utsnitt før og etter)
  // trafikk(): bilene og folkene nå (for vakten pipeline/fliser/vakter/figurer.js og prøvene), punkt(): plassen langs en linje
  const trafikk = () => ({ biler: (liv && liv.biler) || [], folk: (liv && liv.folk) || [], bilNett: (liv && liv.bilMesh) || [], flokk: (liv && liv.folkFlokk) || null, punkt });
  window.Liv3d = { trafikk, finnKryss: v => Veg.finnKryss(v), dekke, SKJÆR_PÅ, start: () => liv && liv.start, byggVeger, VEG_FARGE };
})();
