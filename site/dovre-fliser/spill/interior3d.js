'use strict';
// Interiør i 3D (brukeren 15. nov: «Alle bygg skal ha interiør, og en skal kunne gå inn i dem» og «det må se mye bedre ut»).
// Reglene står i spill/interior.js. Mens du går (Gå), får byggene innen 30 m et interiør. Det lages ett bygg om gangen (høyst
// hvert kvarte sekund) og tas bort igjen når du er over 50 m unna, så det koster lite – også på telefon.
// hus3d i index.html legger døra og klassen på omrisset, og her får omrisset planen sin («inne»), som hindring3d bruker for
// vegger, døråpning og møbler. Gulvet og trappa foran døra hentes av gange.js herfra.
// UTSEENDET: gulv per rom (parkett, fliser, betong, teppe), malte vegger eller panel i rommets farge med mørkere hjørner og
// gulvlist, dørkarmer med overstykke og åpent dørblad, vinduer du ser ut av, med karm, vinduspost og gardiner, taklamper med lys på
// gulvet, dagslys innenfor vinduene, myke skygger under møblene og langs veggene, tepper og bilder på veggene.
// Alle mønstrene tegnes i koden (ingen bildefiler). Ett nett per bygg med åtte stoffer, pluss fire små nett for lys og skygge.
// Bare første etasje. Vinduene er ekte hull: du ser landskapet utenfor (ytterveggene tegnes bare utenfra mens du er inne).
(function () {
  const r3 = () => (typeof R3 !== 'undefined' ? R3 : null);
  const NÆR = 30, BORT = 50, MAKS = 10;
  // BYGGING I BITER (20. nov natt, hakk når du går: ett bygg tok 160–370 ms i ett strekk). Byggingen er en generator (byggG) som
  // gjøres noen millisekunder per bilde i en egen requestAnimationFrame (etter spilløkka, før bildet tegnes). Interiører som du har
  // gått fra (over BORT), hviler en stund uten å bli kastet, så de kommer tilbake straks når du snur. Huset blir likt bit for bit
  // med det som bygges i ett strekk (bygg = byggG kjørt ferdig, som bygOm, vaktene og oppdater(true) bruker).
  // Tallene er Claudes forslag: ms = arbeid per bilde, hvile = hvor mange interiører som hviler (PC/telefon), foran = hvor langt
  // foran deg (i blikkets retning) et hus regnes som nært, så husene du går mot bygges først.
  const BIT = { ms: 6, hvile: 6, hvileMobil: 3, foran: 8 };
  const aktive = new Map(), hvile = new Map();
  let forU = null, sist = 0, M = null, jobb = null, rafNr = 0, versjon = 0, FUNN_GEO = null;
  const STAT = { bygget: 0, biter: 0, lengst: 0, gjenbrukt: 0, kastet: 0, steg: {}, sist: null };
  // stoffene i hovednettet og hvor mange meter mønsteret dekker
  // (runde 12) 'planke': brede, loddrette bord med sprekker, kvister og ulik tone – låver og uthus (vegger, gulv og himling)
  const STOFFER = ['glatt', 'parkett', 'flis', 'betong', 'malt', 'panel', 'tre', 'tøy', 'planke'], NR = Object.fromEntries(STOFFER.map((n, i) => [n, i]));
  const TRE = [.56, .4, .25], LYST_TRE = [.8, .66, .46], HVIT = [.93, .93, .91], GRÅ = [.55, .56, .57], MØRK = [.16, .16, .18], STÅL = [.66, .68, .7], MESSING = [.8, .68, .3];
  const TØY = [[.36, .42, .54], [.56, .32, .3], [.42, .48, .36], [.62, .56, .46], [.3, .33, .38], [.68, .5, .32], [.5, .4, .52], [.75, .7, .62]];
  const PARKETT = [[.82, .64, .44], [.64, .46, .3], [.88, .76, .58], [.52, .37, .25]];
  const MALING = [[.94, .91, .85], [.86, .9, .86], [.92, .87, .8], [.85, .88, .92], [.93, .89, .8], [.9, .85, .83], [.88, .9, .84]];
  // pakkefarger i butikkreolene (sterke, som på ekte hyller)
  const VARER = [[.86, .12, .1], [.95, .78, .12], [.15, .35, .75], [.96, .96, .94], [.2, .6, .25], [.92, .45, .1], [.55, .2, .5], [.85, .82, .6], [.1, .1, .12], [.3, .65, .85]];
  const UTEN_VINDU = { låve: 1, uthus: 1, lager: 1, hangar: 1 };
  const hash = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

  // ---------- mønstrene ----------
  function lerret(n, tegn) { const c = document.createElement('canvas'); c.width = c.height = n; let s = 12345; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; tegn(c.getContext('2d'), n, rnd); return c; }
  const grå = v => { const q = Math.round(Math.max(0, Math.min(255, v))); return `rgb(${q},${q},${q})`; };
  const MØNSTER = {
    parkett: (g, n, r) => { const rad = n / 8; for (let j = 0; j < 8; j++) { let x = -r() * n * .5; while (x < n) { const w = n * (.35 + r() * .3), v = 225 + (r() - .5) * 34;
      g.fillStyle = `rgb(${v | 0},${v * .97 | 0},${v * .93 | 0})`; g.fillRect(x, j * rad, w, rad); g.fillStyle = 'rgba(60,40,20,.5)'; g.fillRect(x + w - 1, j * rad, 1.4, rad); x += w; }
      g.fillStyle = 'rgba(60,40,20,.42)'; g.fillRect(0, j * rad, n, 1.2); }
      g.globalAlpha = .06; g.fillStyle = '#3a2512'; for (let k = 0; k < 220; k++) g.fillRect(r() * n, r() * n, 20 + r() * 60, 1); g.globalAlpha = 1; },
    flis: (g, n, r) => { g.fillStyle = grå(168); g.fillRect(0, 0, n, n); const t = n / 4; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = grå(236 + (r() - .5) * 14); g.fillRect(i * t + 1.5, j * t + 1.5, t - 3, t - 3); }
      g.globalAlpha = .05; g.fillStyle = '#000'; for (let k = 0; k < 300; k++) g.fillRect(r() * n, r() * n, 2, 2); g.globalAlpha = 1; },
    betong: (g, n, r) => { g.fillStyle = grå(226); g.fillRect(0, 0, n, n); for (let k = 0; k < 3000; k++) { g.fillStyle = `rgba(${r() > .5 ? 255 : 0},${r() > .5 ? 255 : 0},${r() > .5 ? 255 : 0},.05)`; g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2); }
      g.globalAlpha = .05; g.fillStyle = '#000'; for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(r() * n, r() * n, 20 + r() * 40, 10 + r() * 30, r() * 3, 0, 6.3); g.fill(); } g.globalAlpha = 1; },
    malt: (g, n, r) => { g.fillStyle = grå(246); g.fillRect(0, 0, n, n); for (let k = 0; k < 2500; k++) { g.fillStyle = r() > .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.014)'; g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2); } },
    panel: (g, n, r) => { const rad = n / 8; for (let j = 0; j < 8; j++) { const v = 228 + (r() - .5) * 26; g.fillStyle = `rgb(${v | 0},${v * .97 | 0},${v * .92 | 0})`; g.fillRect(0, j * rad, n, rad);
      g.fillStyle = 'rgba(50,30,12,.55)'; g.fillRect(0, j * rad, n, 2); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, j * rad + 2, n, 1.5);
      if (r() > .5) { g.fillStyle = 'rgba(70,40,15,.35)'; g.beginPath(); g.ellipse(r() * n, j * rad + rad * .55, 5, 3, 0, 0, 6.3); g.fill(); } }
      g.globalAlpha = .07; g.fillStyle = '#3a2512'; for (let k = 0; k < 200; k++) g.fillRect(r() * n, r() * n, 30 + r() * 70, 1); g.globalAlpha = 1; },
    tre: (g, n, r) => { g.fillStyle = grå(236); g.fillRect(0, 0, n, n); g.fillStyle = '#3a2512'; for (let k = 0; k < 420; k++) { g.globalAlpha = .012 + r() * .03; g.fillRect(r() * n, r() * n, 40 + r() * 120, 1 + r()); } g.globalAlpha = 1; },
    tøy: (g, n) => { g.fillStyle = grå(232); g.fillRect(0, 0, n, n); for (let j = 0; j < n; j += 4) for (let i = 0; i < n; i += 4) { g.fillStyle = (i + j) % 8 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.1)'; g.fillRect(i, j, 2, 4); g.fillRect(i + 2, j + 2, 2, 2); } },
    // (runde 12, kritikken: «flate brune vegger uten tekstur» i låven) seks bord per rute (ca. 20 cm), mørk sprekk mellom, årer
    // langs bordet, kvister, værslitt lysere/mørkere tone per bord og en skjøt på tvers her og der
    planke: (g, n, r) => { const N = 6, w = n / N;
      for (let i = 0; i < N; i++) { const v = 214 + (r() - .5) * 46, x = i * w; g.fillStyle = `rgb(${v | 0},${v * .96 | 0},${v * .9 | 0})`; g.fillRect(x, 0, w, n);
        g.fillStyle = 'rgba(40,24,10,.08)'; for (let k = 0; k < 26; k++) { const ax = x + 2 + r() * (w - 4); g.fillRect(ax, 0, .8 + r() * .8, n); }
        let q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, 'rgba(0,0,0,.16)'); q.addColorStop(.12, 'rgba(0,0,0,0)'); q.addColorStop(.85, 'rgba(255,255,255,.05)'); q.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = q; g.fillRect(x, 0, w, n);
        g.fillStyle = 'rgba(25,14,6,.85)'; g.fillRect(x, 0, 2.2, n);
        for (let k = 0; k < 2; k++) if (r() > .45) { const kx = x + w * (.25 + r() * .5), ky = r() * n; g.fillStyle = 'rgba(70,40,15,.5)'; g.beginPath(); g.ellipse(kx, ky, 3 + r() * 2, 5 + r() * 4, 0, 0, 6.3); g.fill(); g.fillStyle = 'rgba(40,20,8,.6)'; g.beginPath(); g.ellipse(kx, ky, 1.4, 2.4, 0, 0, 6.3); g.fill(); }
        if (r() > .6) { const sy = r() * n; g.fillStyle = 'rgba(25,14,6,.7)'; g.fillRect(x, sy, w, 1.6); } }
      g.globalAlpha = .05; g.fillStyle = '#000'; for (let k = 0; k < 900; k++) g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 3); g.globalAlpha = 1; },
    // utsikten i vinduene: himmel, åser og mark
    utsikt: (g, n) => { let q = g.createLinearGradient(0, 0, 0, n * .62); q.addColorStop(0, '#a9cbea'); q.addColorStop(1, '#e9f1f6'); g.fillStyle = q; g.fillRect(0, 0, n, n);
      g.fillStyle = '#8fa89a'; g.beginPath(); g.moveTo(0, n); for (let x = 0; x <= n; x += 4) g.lineTo(x, n * (.58 - .06 * Math.sin(x * .05) - .04 * Math.sin(x * .13 + 1))); g.lineTo(n, n); g.fill();
      g.fillStyle = '#6f8f6c'; g.beginPath(); g.moveTo(0, n); for (let x = 0; x <= n; x += 4) g.lineTo(x, n * (.68 - .03 * Math.sin(x * .08 + 2))); g.lineTo(n, n); g.fill();
      q = g.createLinearGradient(0, n * .72, 0, n); q.addColorStop(0, '#7f9f62'); q.addColorStop(1, '#5f8249'); g.fillStyle = q; g.fillRect(0, n * .74, n, n); },
    glød: (g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); q.addColorStop(0, '#fff'); q.addColorStop(.35, '#999'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, n, n); },
    // skygge: venstre halvdel er en kant som tones ut mot høyre, høyre halvdel en myk firkant
    skygge: (g, n) => { g.clearRect(0, 0, n, n); let q = g.createLinearGradient(0, 0, n / 2, 0); q.addColorStop(0, 'rgba(0,0,0,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, n / 2, n);
      g.save(); g.beginPath(); g.rect(n / 2, 0, n / 2, n); g.clip(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = n * .13; g.shadowOffsetX = n; g.fillStyle = '#000'; g.fillRect(n * .5 + n * .13 - n, n * .26, n * .24, n * .48); g.restore(); },
  };
  const METER = { glatt: 1, parkett: 1, flis: 1.2, betong: 2.4, malt: 2, panel: 1.12, tre: 1, tøy: .4, planke: 1.2 };
  // stoffene lages første gang et interiør bygges – ett mønster per bit (de tegnes i koden og tar litt tid)
  function* stoffeneG() {
    if (M) return M;
    const tex = (navn, n, gjenta) => { const t = new THREE.CanvasTexture(lerret(n, MØNSTER[navn])); if (gjenta) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
    const hoved = [];
    for (const n of STOFFER) { hoved.push(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x201e1b, map: n === 'glatt' ? null : tex(n, 256, true) })); yield 'mønster'; }
    // (et bygg som ble bygget i ett strekk imens, har alt laget dem)
    if (M) { for (const m of hoved) { if (m.map) m.map.dispose(); m.dispose(); } return M; }
    M = { hoved,
      vindu: new THREE.MeshBasicMaterial({ color: 0xdfeaf2, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, fog: false }),
      skygge: new THREE.MeshBasicMaterial({ map: tex('skygge', 64), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      lampe: new THREE.MeshBasicMaterial({ map: tex('glød', 64), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: 0x6a5a3a }),
      åpning: new THREE.MeshBasicMaterial({ color: 0x15120e, side: THREE.DoubleSide }),
      dag: new THREE.MeshBasicMaterial({ map: M_GLØD(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: 0x404040 }) };
    return M;
  }
  // en generator kjørt ferdig i ett strekk
  const iEtt = it => { let r; while (!(r = it.next()).done); return r.value; };
  function stoffene() { return M || iEtt(stoffeneG()); }
  let glødTex = null; function M_GLØD() { if (!glødTex) glødTex = new THREE.CanvasTexture(lerret(64, MØNSTER.glød)); return glødTex; }

  // ---------- møblene: kasser [x0, x1, y0, y1, z0, z1, farge, stoff, rund] i meter i møbelets akser (y fra ryggen −d/2 til fronten +d/2) ----------
  // (ut9-mobler3) TINGENE I LEIRENS BYGG: hyllene i kjøkkenet, brakka, sykestua, kontrollrommet og verkstedet viser det leiren har av det rommet
  // bruker (alle plassene i tinglageret); lagerteltet og containeren det som ligger på deres egen plass. Claudes forslag: 120 l = full hylle.
  const LEIR_KAT = { kjøkken: ['mat', 'drikke', 'kjøkken'], brakke: ['klær', 'hygiene', 'fritid'], sykestue: ['medisin', 'hygiene'], kontrollrom: ['kontor', 'elektro'], verksted: ['verktøy', 'elektro'] };
  function leirVarer(P) {
    const HY = window.Hyller, TS = window.TinglagerSpill, T = TS && TS.T && TS.T(), Ti = window.Ting; if (!HY || !T || !Ti || !P || !P.leir || !P.bygg) return null;
    const K = LEIR_KAT[P.leir], id = 'b' + (P.bygg.i - 9000000);
    if (!K) { const egen = TS.plasser ? TS.plasser().find(q => q.id === id) : null; if (egen) { const v = HY.innhold(T, id, egen.liter, Ti.TING); if (v.fyll > 0) return v; } }
    const sum = {}; let tot = 0; for (const q of T.s) { const g = Ti.TING[q.t]; if (!g || (K && !K.includes(g.kat))) continue; const v = g.vol * q.n; sum[g.kat] = (sum[g.kat] || 0) + v; tot += v; }
    if (!(tot > 0)) return { fyll: 0, kat: [] };
    return { fyll: Math.max(HY.REGLER.minstSynlig, Math.min(1, tot / 120)), kat: Object.entries(sum).map(([kat, v]) => ({ kat, andel: v / tot })).sort((a, b) => b.andel - a.andel) };
  }
  function deler(m) {
    const b = m.b / 2, d = m.d / 2, h = m.h, f = TØY[Math.floor(m.f * TØY.length) % TØY.length], f2 = TØY[Math.floor(m.f * 31) % TØY.length], K = [];
    const k = (x0, x1, y0, y1, z0, z1, c, s = 'glatt', rund = false) => K.push([x0, x1, y0, y1, z0, z1, c, s, rund]);
    const t = (x0, x1, y0, y1, z0, z1, c = TRE) => k(x0, x1, y0, y1, z0, z1, c, 'tre'), s = (x0, x1, y0, y1, z0, z1, c = f) => k(x0, x1, y0, y1, z0, z1, c, 'tøy');
    const bein = (z, c = MØRK, q = .05, st = 'glatt') => { for (const sx of [-1, 1]) for (const sy of [-1, 1]) k(sx * (b - q) - q / 2, sx * (b - q) + q / 2, sy * (d - q) - q / 2, sy * (d - q) + q / 2, 0, z, c, st); };
    const lys = v => f.map(x => Math.min(1, x * v));
    // (ut9-mobler) tingene på hyllene (spill/hyller.js): fyllingen fast per møbel (m.fyll/m.kat kan settes utenfra), hva etter rommet
    const HY = window.Hyller, husFyll = butikk => (m.fyll !== undefined ? m.fyll : HY ? HY.husFyll(m.f, butikk) : .6), husKatt = () => m.kat || (HY ? HY.husKat(m.type, m.rolle) : [{ kat: 'mat', andel: 1 }]);
    const hylleVarer = o => { if (!HY) return; for (const q of HY.varer(Object.assign({ f: m.f, fyll: husFyll(o.butikk || m.rolle === 'butikk'), kat: husKatt(), maks: 16 }, o))) k(q[0], q[1], q[2], q[3], q[4], q[5], q[6]); };
    // (ut9-mobler3) ÅPNE SKAP: når du har åpnet skapet (LutSpill-panelet, se spill/hyller-visning.js), står døra/lokket åpent og innholdet synes
    // (ut10-skap) z0 = bunnen (veggskap), og tingene følger det som faktisk ligger der (m.innKat fra tinglageret i leirens bygg)
    const åpentSkap = (c, nv, kat, z0 = 0, hv = .3) => { k(-b, b, -d, -d + .04, z0, h, c); k(-b, -b + .04, -d, d - .03, z0, h, c); k(b - .04, b, -d, d - .03, z0, h, c); k(-b, b, -d, d - .03, z0, z0 + .06, c); k(-b, b, -d, d - .03, h - .06, h, c);
      for (const z of nv) k(-b + .04, b - .04, -d + .04, d - .06, z - .015, z, c.map(v => v * .9)); hylleVarer({ l: m.b - .12, d: m.d - .14, y0: -d + .06, nivåer: nv, hv, fyll: m.innFyll === undefined ? .6 : m.innFyll > 0 ? Math.max(.3, m.innFyll) : 0, kat: m.innKat && m.innKat.length ? m.innKat : kat }); };
    // en skuff som er trukket ut: kasse foran møbelet i høyden z, med tingene oppi
    const åpenSkuff = (c, z, hs, kat) => { const y0 = d, y1 = d + Math.min(.45, m.d * .8); k(-b + .04, b - .04, y0, y1, z, z + .02, c); k(-b + .04, -b + .06, y0, y1, z, z + hs, c); k(b - .06, b - .04, y0, y1, z, z + hs, c); k(-b + .04, b - .04, y1 - .02, y1, z, z + hs + .02, c);
      hylleVarer({ l: m.b - .14, d: y1 - y0 - .05, y0: y0 + .02, nivåer: [z + .02], hv: Math.max(.05, hs - .03), fyll: m.innFyll === undefined ? .6 : m.innFyll, kat: m.innKat && m.innKat.length ? m.innKat : kat, maks: 8 }); };
    switch (m.type) {
      case 'sofa': case 'lenestol': { const arm = m.type === 'sofa' ? .2 : .15, n = m.type === 'sofa' ? Math.max(2, Math.round(m.b / .75)) : 1, w = (m.b - 2 * arm) / n;
        s(-b, b, -d, d, .1, .3); s(-b, b, -d, -d + .2, .3, h); s(-b, -b + arm, -d, d, .3, .6); s(b - arm, b, -d, d, .3, .6); bein(.1, MØRK, .06);
        for (let i = 0; i < n; i++) { const x = -b + arm + i * w; s(x + .02, x + w - .02, -d + .2, d - .02, .3, .46, lys(1.1)); s(x + .03, x + w - .03, -d + .2, -d + .36, .46, h - .04, lys(1.07)); }
        s(-b + arm + .05, -b + arm + .45, -d + .34, -d + .5, .47, .8, f2); if (m.type === 'sofa') s(b - arm - .45, b - arm - .05, -d + .34, -d + .5, .47, .8, TØY[Math.floor(m.f * 53) % TØY.length]); break; }
      case 'salongbord': t(-b, b, -d, d, h - .05, h, LYST_TRE); bein(h - .05, MØRK, .05); t(-b + .08, b - .08, -d + .08, d - .08, .12, .15, LYST_TRE);
        k(-.14, .14, -.1, .1, h, h + .03, f2); k(.2, .32, -.06, .06, h, h + .11, HVIT, 'glatt', true); break;
      case 'tvbenk': t(-b, b, -d, d, .08, h, LYST_TRE); bein(.08, MØRK, .05); k(-b * .78, b * .78, -.05, .0, h + .06, h + .78, [.05, .05, .07]); k(-b * .78 + .03, b * .78 - .03, .0, .012, h + .09, h + .75, [.1, .13, .18]);
        k(-.16, .16, -.1, .1, h, h + .06, MØRK); k(-b + .05, -b + .25, -d + .06, d - .06, h, h + .22, MØRK); break;
      case 'bokhylle': case 'hylle': { const c = m.type === 'hylle' ? LYST_TRE : TRE; t(-b, b, -d, -d + .03, 0, h, c); t(-b, -b + .03, -d, d, 0, h, c); t(b - .03, b, -d, d, 0, h, c); t(-b, b, -d, d, h - .03, h, c);
        const nv = []; for (let z = .05, n = 0; z < h - .1; z += .38, n++) { t(-b, b, -d, d, z, z + .03, c); nv.push(z + .03); if (m.type === 'hylle') continue;
          for (let x = -b + .05, j = 0; x < b - .1; j++) { const w = .03 + hash(n * 31 + j, m.f * 1e6) * .05, hb = .2 + hash(j * 7 + n, m.f * 1e6 + 3) * .1; if (hash(j + n * 13, m.f * 1e6 + 9) > .18) k(x, x + w, -d + .06, d - .05, z + .03, z + .03 + hb, TØY[(j * 5 + n * 3) % TØY.length]); x += w + .004; } }
        // (ut9-mobler) hyllene i boder, garasjer og lagre: ting fra rommet (spill/hyller.js) i stedet for bøker – noen er tomme
        if (m.type === 'hylle') hylleVarer({ l: m.b - .1, d: m.d - .06, y0: -d + .04, nivåer: nv, hv: .32 }); break; }
      case 'spisebord': t(-b, b, -d, d, h - .05, h, LYST_TRE); bein(h - .05, LYST_TRE, .07, 'tre'); t(-b + .1, b - .1, -d + .1, d - .1, h - .13, h - .05, LYST_TRE);
        k(-.13, .13, -.13, .13, h, h + .14, [.7, .78, .8], 'glatt', true); k(-.1, .1, -.1, .1, h + .14, h + .36, [.3, .52, .28], 'glatt', true); break;
      case 'pult': t(-b, b, -d, d, h - .04, h, LYST_TRE); k(-b + .03, -b + .08, -d + .05, d - .05, 0, h - .04, STÅL); t(b - .5, b - .04, -d + .04, d - .04, .08, h - .04, LYST_TRE);
        for (const z of [.3, .52]) k(b - .34, b - .2, d - .04, d - .02, z, z + .02, STÅL);
        k(-.3, .22, -.14, -.1, h + .12, h + .46, [.06, .06, .08]); k(-.28, .2, -.1, -.092, h + .14, h + .44, [.16, .22, .3]); k(-.08, 0, -.16, -.08, h, h + .12, MØRK); k(-.22, .12, .05, .2, h, h + .015, MØRK); break;
      case 'kateter': t(-b, b, -d, d, h - .04, h, LYST_TRE); t(-b, -b + .04, -d, d, 0, h - .04, LYST_TRE); t(b - .04, b, -d, d, 0, h - .04, LYST_TRE); t(-b, b, -d, -d + .03, .15, h - .04, LYST_TRE); k(-.2, .2, -.1, .15, h, h + .05, f2); break;
      case 'arbeidsbenk': t(-b, b, -d, d, h - .06, h, [.5, .4, .28]); bein(h - .06, STÅL, .06); t(-b, b, -d, d, .16, .2, [.5, .4, .28]); k(-b + .1, -b + .5, -.15, .15, h, h + .24, [.72, .2, .15]);
        k(b - .5, b - .15, -.1, .1, h, h + .1, STÅL); k(-b, b, -d, -d + .03, h, h + .6, [.42, .34, .25], 'tre'); for (let i = 0; i < 4; i++) k(-b + .2 + i * .3, -b + .24 + i * .3, -d + .03, -d + .05, h + .15, h + .5, STÅL); break;
      case 'stol': t(-b, b, -d, d, .42, .46, LYST_TRE); bein(.42, LYST_TRE, .04, 'tre'); t(-b, -b + .04, -d, -d + .04, .46, h, LYST_TRE); t(b - .04, b, -d, -d + .04, .46, h, LYST_TRE); t(-b, b, -d, -d + .03, h - .18, h, LYST_TRE); t(-b, b, -d, -d + .03, .58, .64, LYST_TRE); break;
      case 'kontorstol': s(-b, b, -d + .04, d, .44, .52, [.2, .22, .26]); s(-b + .03, b - .03, -d, -d + .07, .56, h, [.2, .22, .26]); k(-.03, .03, -.03, .03, .1, .44, STÅL, 'glatt', true);
        k(-b, b, -.03, .03, .05, .1, MØRK); k(-.03, .03, -d, d, .05, .1, MØRK); break;
      case 'plante': k(-.17, .17, -.17, .17, 0, .3, [.72, .44, .32], 'glatt', true); k(-.15, .15, -.15, .15, .3, .32, [.25, .18, .12], 'glatt', true);
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + m.f * 6, r = .1 + (i % 3) * .05, x = Math.cos(a) * r, y = Math.sin(a) * r, z = .34 + (i % 4) * .17; k(x - .13, x + .13, y - .13, y + .13, z, z + .26, [.18 + (i % 3) * .04, .44 + (i % 2) * .08, .2], 'glatt', true); }
        k(-.02, .02, -.02, .02, .3, h - .2, [.3, .24, .14]); break;
      case 'kjøkkenbenk': { const n = Math.max(2, Math.round(m.b / .6)), w = m.b / n; k(-b, b, -d + .02, d - .02, .1, h - .04, HVIT); k(-b, b, -d + .06, d - .08, 0, .1, MØRK); t(-b, b, -d, d + .02, h - .04, h, [.36, .3, .25]);
        for (let i = 0; i < n; i++) { const x = -b + i * w; k(x + .015, x + w - .015, d - .02, d - .005, .13, h - .07, [.97, .97, .95]); k(x + w / 2 - .07, x + w / 2 + .07, d - .005, d + .012, h - .14, h - .12, STÅL); }
        // vask og kran, fliser bak benken, overskap
        k(-.28, .22, -.18, .2, h - .005, h + .004, STÅL); k(-.24, .18, -.14, .16, h - .1, h - .004, [.5, .52, .55]); k(-.04, 0, -d + .06, -d + .1, h, h + .26, STÅL); k(-.04, 0, -d + .06, -d + .22, h + .23, h + .26, STÅL);
        k(-b, b, -d, -d + .012, h, 1.42, [.88, .92, .93], 'flis');
        for (let i = 0; i < n; i++) { const x = -b + i * w; k(x + .01, x + w - .01, -d, -d + .34, 1.42, 2.12, [.97, .97, .95]); k(x + w - .08, x + w - .06, -d + .34, -d + .352, 1.47, 1.6, STÅL); } break; }
      case 'kjøleskap': if (m.åpen) { åpentSkap([.9, .91, .92], [.3, .7, 1.1, 1.45], [{ kat: 'mat', andel: .6 }, { kat: 'drikke', andel: .4 }]); k(b - .03, b, d - .03, d - .03 + m.b - .02, .02, h - .01, [.95, .95, .96]); break; }
        k(-b, b, -d, d - .03, 0, h, [.9, .91, .92]); k(-b + .01, b - .01, d - .03, d, .02, h * .62, [.95, .95, .96]); k(-b + .01, b - .01, d - .03, d, h * .63, h - .01, [.95, .95, .96]);
        k(b - .08, b - .05, d, d + .025, h * .3, h * .56, STÅL); k(b - .08, b - .05, d, d + .025, h * .68, h * .88, STÅL); break;
      case 'komfyr': k(-b, b, -d, d - .02, 0, h, HVIT); k(-b + .04, b - .04, d - .02, d, .15, .62, [.12, .12, .14]); k(-b + .06, b - .06, d, d + .02, .66, .69, STÅL); k(-b, b, -d, d, h, h + .01, [.1, .1, .11]);
        for (const [x, y] of [[-.14, -.13], [.14, -.13], [-.14, .13], [.14, .13]]) k(x - .09, x + .09, y - .09, y + .09, h + .01, h + .014, [.24, .24, .26], 'glatt', true);
        k(-b, b, -d, -d + .3, 1.55, 1.68, STÅL); k(-.12, .12, -d, -d + .2, 1.68, 2.2, STÅL); break;
      case 'seng': case 'dobbeltseng': case 'sykeseng': { const syk = m.type === 'sykeseng', dobb = m.type === 'dobbeltseng', z0 = syk ? .34 : .14, zm = h;
        if (syk) { bein(z0, STÅL, .05); k(-b, b, -d, d, z0, z0 + .06, STÅL); k(-b, b, -d, -d + .04, z0, zm + .5, STÅL); k(-b, b, d - .04, d, z0, zm + .25, STÅL); }
        else { t(-b, b, -d, d, z0, z0 + .14); bein(z0, TRE, .07, 'tre'); t(-b, b, -d, -d + .06, 0, zm + .55); t(-b + .1, b - .1, -d - .001, -d + .07, zm + .15, zm + .45, LYST_TRE); }
        k(-b + .03, b - .03, -d + .06, d - .03, z0 + (syk ? .06 : .14), zm, [.95, .95, .93]);
        s(-b + .01, b - .01, -d + .7, d - .02, zm, zm + .09, syk ? [.82, .88, .9] : f); s(-b + .01, b - .01, -d + .62, -d + .78, zm, zm + .11, syk ? [.95, .96, .96] : lys(1.25));
        for (const x of dobb ? [-b / 2, b / 2] : [0]) s(x - .3, x + .3, -d + .12, -d + .52, zm, zm + .12, [.97, .97, .96]);
        if (!syk) s(-b + .05, b - .05, d - .5, d - .08, zm + .09, zm + .13, f2); break; }
      case 'nattbord': t(-b, b, -d, d, .1, h, LYST_TRE); bein(.1, LYST_TRE, .04, 'tre'); k(-b + .03, b - .03, d, d + .01, h - .2, h - .04, [.86, .74, .54]); k(-.02, .02, d + .01, d + .03, h - .13, h - .11, STÅL);
        k(-.06, .06, -.06, .06, h, h + .03, MØRK, 'glatt', true); k(-.012, .012, -.012, .012, h + .03, h + .22, MESSING); k(-.1, .1, -.1, .1, h + .2, h + .36, [.96, .9, .72], 'glatt', true); break;
      case 'skap': if (m.åpen) { åpentSkap(HVIT, [.9, 1.65], [{ kat: 'klær', andel: .8 }, { kat: 'hygiene', andel: .2 }]); for (const sx of [-1, 1]) k(sx * b - .01, sx * b + .01, d - .02, d - .02 + m.b / 2, .06, h - .02, [.97, .97, .95]); break; }
        k(-b, b, -d, d - .02, 0, h, HVIT); k(-b + .01, -.005, d - .02, d, .06, h - .02, [.97, .97, .95]); k(.005, b - .01, d - .02, d, .06, h - .02, [.97, .97, .95]);
        k(-.06, -.04, d, d + .02, h * .42, h * .56, STÅL); k(.04, .06, d, d + .02, h * .42, h * .56, STÅL); k(-b, b, -d + .03, d - .03, 0, .06, MØRK); break;
      case 'arkivskap': if (m.åpen) { k(-b, b, -d, d - .02, 0, h, [.6, .62, .64]); åpenSkuff([.66, .68, .7], h - .42, .32, [{ kat: 'kontor', andel: 1 }]); break; }
        k(-b, b, -d, d - .02, 0, h, [.6, .62, .64]); for (let i = 0; i < 3; i++) { const z = .05 + i * (h - .08) / 3; k(-b + .02, b - .02, d - .02, d, z, z + (h - .08) / 3 - .02, [.68, .7, .72]); k(-.1, .1, d, d + .015, z + .2, z + .22, STÅL); } break;
      case 'toalett': k(-b * .8, b * .8, -d, -d + .19, .3, .82, HVIT); k(-b * .7, b * .7, -d + .17, d, 0, h - .06, HVIT, 'glatt', true); k(-b * .82, b * .82, -d + .15, d + .02, h - .06, h, [.97, .97, .96], 'glatt', true);
        k(-.05, .05, -d + .05, -d + .12, .82, .84, STÅL); break;
      case 'vask': k(-b, b, -d, d, .5, h - .03, [.8, .7, .56], 'tre'); k(-b - .01, b + .01, -d, d + .01, h - .03, h, HVIT); k(-b * .7, b * .7, -d + .08, d - .06, h - .02, h + .004, [.86, .88, .9]);
        k(-.02, .02, -d + .03, -d + .07, h, h + .16, STÅL); k(-.02, .02, -d + .03, -d + .17, h + .14, h + .16, STÅL);
        k(-b * .85, b * .85, -d, -d + .02, 1.15, 1.85, [.72, .82, .88]); k(-b * .85 - .02, b * .85 + .02, -d - .001, -d + .012, 1.13, 1.87, HVIT); break;
      case 'dusj': k(-b, b, -d, d, 0, .05, HVIT); k(-b, -b + .015, -d, d, .05, h, [.74, .86, .9]); k(-b, b, d - .015, d, .05, h, [.74, .86, .9]); k(b - .08, b - .05, -d + .02, -d + .05, .9, h, STÅL); k(b - .22, b - .05, -d + .02, -d + .2, h - .03, h, STÅL); break;
      case 'skohylle': t(-b, b, -d, d, .16, .19, LYST_TRE); t(-b, b, -d, d, h - .03, h, LYST_TRE); t(-b, -b + .03, -d, d, 0, h, LYST_TRE); t(b - .03, b, -d, d, 0, h, LYST_TRE);
        k(-b + .1, -b + .22, -d + .04, d - .02, .19, .29, MØRK); k(-b + .25, -b + .37, -d + .04, d - .02, .19, .29, MØRK); k(.08, .2, -d + .04, d - .02, .19, .31, [.45, .28, .16]); k(.23, .35, -d + .04, d - .02, .19, .31, [.45, .28, .16]); break;
      case 'knagger': t(-b, b, -d, -d + .03, 1.6, 1.7, LYST_TRE); for (let i = 0; i < 5; i++) k(-b + .1 + i * .2, -b + .13 + i * .2, -d + .03, -d + .1, 1.62, 1.65, STÅL);
        s(-b + .12, -b + .5, -d + .03, d + .1, .85, 1.63, f); s(.05, .42, -d + .03, d + .08, 1, 1.63, f2); t(-b, b, -d, -d + .3, 1.82, 1.85, LYST_TRE); k(-.1, .25, -d + .04, -d + .26, 1.85, 1.95, f2); break;
      case 'skranke': t(-b, b, -d, d - .1, 0, h - .04, LYST_TRE); k(-b - .03, b + .03, -d - .03, d + .03, h - .04, h, HVIT); k(-b, b, d - .1, d - .08, .1, h - .1, [.3, .36, .44]);
        k(-.25, .2, -d + .05, -d + .09, h, h + .32, [.06, .06, .08]); break;
      case 'benk': t(-b, b, -d + .08, d, .4, .45, LYST_TRE); t(-b, b, -d, -d + .05, .55, h + .35, LYST_TRE); for (const x of [-b + .08, b - .14]) k(x, x + .06, -d, d, 0, .4, MØRK); break;
      case 'kirkebenk': t(-b, b, -d + .12, d, .42, .47); t(-b, b, -d, -d + .06, .1, h); t(-b, -b + .06, -d, d, 0, h + .08); t(b - .06, b, -d, d, 0, h + .08); t(-b, b, -d - .1, -d, h - .14, h - .1); break;
      case 'seterad': { const n = Math.max(2, Math.round(m.b / .6)), w = m.b / n; k(-b, b, -.04, .04, .32, .38, STÅL); for (const x of [-b + .1, b - .14]) k(x, x + .04, -d, d, 0, .34, STÅL);
        for (let i = 0; i < n; i++) { const x = -b + i * w; s(x + .04, x + w - .04, -d + .1, d, .38, .45, [.24, .32, .46]); s(x + .04, x + w - .04, -d, -d + .08, .45, h, [.24, .32, .46]); } break; }
      case 'skolepult': t(-b, b, -d + .25, d, h - .04, h, LYST_TRE); k(-b + .05, -b + .09, -d + .3, d - .05, 0, h - .04, STÅL); k(b - .09, b - .05, -d + .3, d - .05, 0, h - .04, STÅL);
        k(-.2, .2, -d - .2, -d + .2, .42, .46, [.3, .42, .58]); k(-.2, .2, -d - .2, -d - .16, .46, .82, [.3, .42, .58]); for (const x of [-.17, .17]) k(x - .02, x + .02, -d - .18, -d + .18, 0, .42, STÅL);
        k(-.12, .1, -.02, .16, h, h + .012, HVIT); break;
      case 'tavle': k(-b, b, -d, d, .9, .9 + h, [.13, .27, .2]); t(-b - .04, b + .04, -d, d + .01, .86, .9, LYST_TRE); t(-b - .04, b + .04, -d, d + .01, .9 + h, .94 + h, LYST_TRE); t(-b - .04, -b, -d, d + .01, .9, .9 + h, LYST_TRE); t(b, b + .04, -d, d + .01, .9, .9 + h, LYST_TRE);
        k(-b, b, d, d + .07, .84, .86, LYST_TRE, 'tre'); k(-b * .6, -b * .1, d, d + .004, 1.5, 1.52, [.8, .85, .8]); k(-b * .5, b * .3, d, d + .004, 1.3, 1.32, [.8, .85, .8]); break;
      case 'reol': case 'pallereol': { const reol = m.type === 'reol', c = reol ? [.92, .92, .9] : [.88, .46, .1], st = reol ? GRÅ : [.14, .3, .62];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) k(sx * b - (sx > 0 ? .06 : 0), sx * b + (sx > 0 ? 0 : .06), sy * d - (sy > 0 ? .06 : 0), sy * d + (sy > 0 ? 0 : .06), 0, h, st);
        // (runde 15, sammenlignet med bilder fra norske butikker: tette hyller med sterke pakkefarger, hvit bakplate, prislist i hyllekanten)
        if (reol) k(-b + .06, b - .06, -.015, .015, 0, h, [.94, .94, .92]);
        // (ut9-mobler) plyndret: en del av varene er borte (fast per reol, spill/hyller.js)
        const rf = Math.max(.05, husFyll(true)); const dz = reol ? .33 : 1.3; for (let z = reol ? .12 : .1, n = 0; z < h - .2; z += dz, n++) { k(-b, b, -d, d, z, z + .04, c); if (reol) for (const sy of [-1, 1]) k(-b, b, sy * d - .012, sy * d + .012, z - .03, z + .04, [.18, .2, .24]);
          // varene i grupper (en vare i 2–4 fjes side om side = én kloss), så en reol ikke blir mange tusen trekanter
          const hv = Math.min(dz - .1, reol ? .25 : .95), w0 = reol ? .145 : 1.1;
          for (let x = -b + .08, j = 0; x < b - .1; j++) { const w = reol ? w0 * (2 + (j * 5 + n * 3 + Math.floor(m.f * 7)) % 3) : w0, steg = reol ? w + .015 : 1.3; if (x + w > b - .05) break; const hh = hv * (.6 + ((j + n) % 3) * .2);
            if (reol) { if ((j * 7 + n * 3 + Math.floor(m.f * 9)) % 9 && hash(j * 13 + n * 5, m.f * 1e6 + 21) < rf) for (const y of [-d + .04, .02]) k(x, x + w, y, y + d - .06, z + .04, z + .04 + hh, VARER[(j * 3 + n * 5 + Math.floor(m.f * 13) + (y > 0 ? 4 : 0)) % VARER.length]); }
            else if ((j * 7 + n * 3 + Math.floor(m.f * 9)) % 6) { t(x, x + w, -d + .06, d - .06, z + .05, z + .17, LYST_TRE); k(x + .05, x + w - .05, -d + .1, d - .1, z + .17, z + .17 + hh, [.72, .58, .4], 'tøy'); }
            x += steg; } } break; }
      case 'kasse': k(-b, b, -d, d, 0, h - .1, [.34, .36, .4]); k(-b, b * .45, -d + .08, d - .08, h - .1, h - .08, MØRK); k(-b, b, -d - .01, d + .01, h - .1, h - .06, STÅL); k(b * .55, b * .95, -.16, .16, h - .06, h + .28, [.1, .1, .12]);
        k(b * .57, b * .93, -.14, -.135, h - .02, h + .25, [.2, .3, .4]); k(b * .2, b * .45, .1, .3, h - .06, h + .06, [.2, .2, .22]); break;
      case 'kjøledisk': k(-b, b, -d, d, 0, .7, HVIT); k(-b, b, -d, -d + .08, .7, h, HVIT); k(-b, b, -d, d, h - .05, h, HVIT); k(-b + .04, b - .04, -d + .08, d - .04, .7, .78, [.8, .9, .94]);
        for (let i = 0; i < 6; i++) k(-b + .1 + i * (m.b - .2) / 6, -b + .1 + (i + .8) * (m.b - .2) / 6, -d + .12, d - .1, .78, .92 + (i % 2) * .08, TØY[(i * 3 + 1) % TØY.length]);
        k(-b + .02, b - .02, d - .03, d - .015, .78, h - .05, [.78, .88, .92]); break;
      // plantebed: karm av planker, jord, og planter i ulik høyde (fast per bed)
      case 'plantebed': k(-b, b, -d, d, 0, h * .8, LYST_TRE); k(-b + .05, b - .05, -d + .05, d - .05, h * .8, h * .86, [.24, .17, .11]);
        for (let i = 0; i < 9; i++) { const px = -b + .2 + (i % 5) * (2 * b - .4) / 4, py = (i < 5 ? -1 : 1) * d * .42, ph = .12 + ((m.f * 7 + i * .37) % 1) * .45;
          k(px - .11, px + .11, py - .11, py + .11, h * .86, h * .86 + ph, i % 4 === 3 ? [.42, .6, .2] : [.2, .5, .18], 'tøy'); } break;
      case 'pall': for (const x of [-b, -.05, b - .1]) t(x, x + .1, -d, d, 0, .1, LYST_TRE); t(-b, b, -d, d, .1, .14, LYST_TRE); { const hh = h * (.6 + m.f * .4);
        k(-b + .03, b - .03, -d + .03, d - .03, .14, hh, [.74, .6, .42], 'tøy'); k(-b + .02, b - .02, -d + .02, d - .02, hh * .45, hh * .5, [.86, .88, .9]); } break;
      // (17. nov: «gjør alt mer detaljert») tre ulike maskiner i stedet for én kloss: dreiebenk, søyleboremaskin og kompressor
      case 'maskin': { const GR = [.2, .4, .34], GR2 = [.26, .48, .4], GUL = [.86, .7, .1], SV = [.12, .14, .16], v = Math.floor(m.f * 3) % 3;
        k(-b, b, -d - .02, d + .02, 0, .04, GUL);
        if (v === 0) { k(-b, -b + .5, -d * .8, d * .8, .04, .8, GR); k(b - .4, b, -d * .8, d * .8, .04, .8, GR); k(-b, b, -d * .7, d * .7, .7, .86, GR2); k(-b + .5, b - .4, -d * .5, d * .5, .1, .16, SV);
          k(-b, -b + .55, -d * .75, d * .6, .86, 1.36, GR2); k(-b + .55, -b + .72, -.16, .16, .96, 1.28, STÅL, 'glatt', true); k(-b + .72, -b + .8, -.06, .06, 1.06, 1.18, SV);
          k(-b + .55, b - .1, -.12, -.06, .86, .92, STÅL); k(-b + .55, b - .1, .06, .12, .86, .92, STÅL); k(-.1, .25, -d * .6, d * .7, .92, 1.0, SV); k(0, .14, -.1, .1, 1.0, 1.14, GR); k(.03, .11, d * .5, d * .8, 1.0, 1.05, STÅL);
          k(b - .45, b - .12, -.16, .16, .92, 1.22, GR2); k(b - .6, b - .45, -.03, .03, 1.09, 1.15, STÅL); k(b - .12, b - .02, -.1, .1, 1.04, 1.24, SV, 'glatt', true);
          k(-b + .08, -b + .46, d * .6, d * .62, .98, 1.3, SV); for (let q = 0; q < 3; q++) k(-b + .14 + q * .11, -b + .2 + q * .11, d * .62, d * .64, 1.2, 1.26, q === 0 ? [.8, .1, .1] : q === 1 ? [.2, .7, .25] : GUL, 'glatt', true);
          k(-b + .1, -b + .3, -d * .75, -d * .5, 1.36, 1.7, SV); k(-b + .18, -b + .22, -d * .62, -d * .6, 1.7, 1.9, STÅL); k(-b + .1, -b + .3, -d * .7, -d * .35, 1.88, 1.96, GUL); }
        else if (v === 1) { k(-.35, .35, -d * .7, d * .7, .04, .12, GR); k(-.07, .07, -d * .5, -d * .5 + .14, .12, h + .1, STÅL, 'glatt', true); k(-.28, .28, -d * .45, d * .35, .82, .88, SV); k(-.2, .2, -d * .3, d * .2, .88, .9, STÅL);
          k(-.2, .2, -d * .65, d * .35, h - .28, h + .12, GR2); k(-.16, .16, -d * .95, -d * .6, h - .2, h + .1, GR, 'glatt', true); k(-.04, .04, d * .0, d * .08, 1.12, h - .28, STÅL, 'glatt', true); k(-.012, .012, d * .03, d * .05, .98, 1.12, SV);
          k(.2, .46, d * .0, d * .04, h - .12, h - .08, SV); k(.44, .5, d * .0, d * .04, h - .16, h - .04, [.8, .1, .1], 'glatt', true); k(-.18, .18, d * .35, d * .37, h - .2, h + .05, SV); k(-.1, -.02, d * .37, d * .39, h - .06, h, [.2, .7, .25], 'glatt', true); k(.02, .1, d * .37, d * .39, h - .06, h, [.8, .1, .1], 'glatt', true);
          k(-.12, .12, -d * .2, d * .1, .9, 1.0, [.42, .3, .2], 'tre'); k(-b * .9, -b * .9 + .5, -d * .6, d * .2, .04, .7, [.72, .14, .12]); for (let q = 0; q < 3; q++) k(-b * .9 + .02, -b * .9 + .48, d * .2, d * .22, .12 + q * .2, .26 + q * .2, [.8, .2, .16]); }
        else { k(-.36, .36, -.36, .36, .16, 1.2, [.7, .16, .12], 'glatt', true); k(-.38, .38, -.38, .38, .3, .34, SV, 'glatt', true); k(-.38, .38, -.38, .38, 1.0, 1.04, SV, 'glatt', true); for (const sx of [-1, 1]) k(sx * .28 - .04, sx * .28 + .04, -.3, .3, .04, .16, SV);
          k(-.26, .1, -.2, .2, 1.2, 1.5, SV); k(.1, .34, -.14, .14, 1.22, 1.46, STÅL, 'glatt', true); k(-.24, .08, -.22, -.2, 1.24, 1.46, GUL); k(-.05, .05, .2, .24, 1.26, 1.36, HVIT, 'glatt', true); k(-.3, -.26, -.03, .03, 1.5, 1.62, STÅL);
          k(.42, b * .95, -d * .7, d * .7, .04, .9, GR); k(.42, b * .95, -d * .7, d * .7, .9, .94, [.5, .4, .28], 'tre'); k(.5, .7, -d * .3, -d * .1, .94, 1.06, [.72, .2, .15]); k(.5, .9, d * .1, d * .5, .94, .98, STÅL); k(.42, .44, d * .7, d * .72, .2, .8, SV);
          k(-b * .95, -.44, -d * .5, d * .5, .04, .5, [.74, .6, .42], 'tøy'); k(-b * .9, -.5, -d * .4, d * .4, .5, .56, [.2, .2, .22], 'glatt', true); }
        break; }
      case 'tønne': if (m.åpen) { k(-b, b, -d, d, 0, h - .02, m.f > .5 ? [.18, .3, .52] : [.55, .2, .14], 'glatt', true); k(-b + .03, b - .03, -d + .03, d - .03, h - .02, h, [.12, .14, .16], 'glatt', true);
          hylleVarer({ l: m.b - .2, d: m.d - .2, nivåer: [h - .28], hv: .3, fyll: m.innFyll === undefined ? .6 : m.innFyll, kat: [{ kat: 'drikke', andel: .7 }, { kat: 'mat', andel: .3 }], maks: 5 }); k(b + .03, b + .07, -d, d, 0, .62, MØRK, 'glatt', true); break; }
        k(-b, b, -d, d, 0, h, m.f > .5 ? [.18, .3, .52] : [.55, .2, .14], 'glatt', true); for (const z of [.2, h - .25]) k(-b - .012, b + .012, -d - .012, d + .012, z, z + .04, MØRK, 'glatt', true); break;
      case 'høyball': k(-b, b, -d, d, 0, h, [.82, .7, .36], 'tøy'); for (const x of [-b * .45, b * .45]) k(x - .02, x + .02, -d - .005, d + .005, 0, h + .005, [.4, .3, .15]); break;
      case 'bås': t(-b, -b + .08, -d, d, 0, h); t(b - .08, b, -d, d, 0, h); t(-b, b, -d, -d + .08, 0, h); for (const z of [.4, .8]) t(-b, b, d - .06, d, z, z + .1); k(-b + .2, b - .2, -d + .2, -d + .7, .45, .75, GRÅ);
        k(-b + .1, b - .1, -d + .1, d - .1, 0, .06, [.8, .68, .34], 'tøy'); break;
      case 'traktor': k(-b * .55, b * .55, -d * .1, d * .9, .75, 1.45, [.78, .14, .1]); k(-b * .7, b * .7, -d * .9, -d * .1, .8, 1.5, [.78, .14, .1]); k(-b * .62, b * .62, -d * .85, -d * .15, 1.5, 2.25, [.6, .74, .8]); k(-b * .66, b * .66, -d * .88, -d * .12, 2.25, h, [.78, .14, .1]);
        k(-.06, .06, d * .55, d * .65, 1.45, 2.1, MØRK, 'glatt', true); k(-b * .5, b * .5, d * .88, d * .92, .85, 1.35, [.1, .1, .1]);
        for (const sx of [-1, 1]) { k(sx * b - (sx > 0 ? .45 : 0), sx * b + (sx > 0 ? 0 : .45), -d * .95, -d * .12, 0, 1.55, MØRK); k(sx * b * .9 - (sx > 0 ? .26 : 0), sx * b * .9 + (sx > 0 ? 0 : .26), d * .4, d * .92, 0, .9, MØRK);
          k(sx * b - (sx > 0 ? .47 : -.02), sx * b + (sx > 0 ? -.02 : .47), -d * .7, -d * .37, .5, 1.05, [.86, .7, .1]); } break;
      case 'bil': { const c = TØY[Math.floor(m.f * TØY.length) % TØY.length]; k(-b, b, -d, d, .32, .82, c); k(-b * .88, b * .88, -d * .5, d * .32, .82, h, [.5, .62, .7]); k(-b * .9, b * .9, -d * .46, d * .26, h - .05, h, c);
        k(-b * .92, b * .92, d - .02, d + .01, .5, .68, [.9, .88, .7]); k(-b * .92, b * .92, -d - .01, -d + .02, .55, .7, [.7, .1, .1]); k(-b * .6, b * .6, d - .01, d + .03, .36, .46, MØRK);
        for (const sx of [-1, 1]) for (const sy of [-.62, .62]) k(sx * b - (sx > 0 ? .22 : -.02), sx * b + (sx > 0 ? -.02 : .22), sy * d - .33, sy * d + .33, 0, .66, [.08, .08, .09]); break; }
      case 'utrykningsbil': { const R = [.72, .09, .07], G = [.5, .62, .7], H = [.92, .9, .86];
        k(-b, b, -d, d * .44, .45, h, R); k(-b, b, d * .5, d, .45, h * .78, R); k(-b * .92, b * .92, d - .02, d + .01, 1.55, h * .74, G); k(-b - .01, b + .01, d * .58, d * .95, 1.6, h * .72, G);
        k(-b - .01, b + .01, -d, d * .44, 1.05, 1.2, H); k(-b * .7, b * .7, d * .68, d * .86, h * .78, h * .78 + .12, [.15, .3, .9]); k(-b * .42, b * .42, -d, d * .4, h, h + .1, [.75, .75, .78]);
        k(-b, b, d, d + .08, .38, .68, MØRK); k(-b * .92, b * .92, d + .01, d + .03, .8, .95, [.9, .88, .7]);
        for (const sx of [-1, 1]) for (const sy of [-.72, -.42, .66]) k(sx * b - (sx > 0 ? .3 : -.02), sx * b + (sx > 0 ? -.02 : .3), sy * d - .48, sy * d + .48, 0, .95, [.08, .08, .09]); break; }
      case 'vedstabel': for (let z = 0, n = 0; z < h; z += .15, n++) for (let x = -b + (n % 2) * .07; x < b - .1; x += .15) k(x, x + .13, -d, d, z, z + .13, hash(n * 17 + x * 100, 3) > .5 ? [.66, .5, .32] : [.56, .4, .25], 'tre', true); break;
      case 'alter': k(-b, b, -d, d, 0, h, HVIT); k(-b - .06, b + .06, -d - .06, d + .06, h, h + .03, [.62, .12, .15], 'tøy'); k(-b - .06, b + .06, d + .04, d + .06, h - .3, h, [.62, .12, .15], 'tøy');
        k(-.035, .035, -.035, .035, h + .03, h + .85, MESSING); k(-.24, .24, -.035, .035, h + .55, h + .62, MESSING); for (const x of [-b * .6, b * .6]) { k(x - .04, x + .04, -.04, .04, h + .03, h + .2, MESSING, 'glatt', true); k(x - .015, x + .015, -.015, .015, h + .2, h + .45, [.97, .95, .88]); } break;
      case 'prekestol': t(-b, b, -d, d, 0, .5); t(-b, b, -d, -d + .06, .5, h); t(-b, -b + .06, -d, d, .5, h); t(b - .06, b, -d, d, .5, h); t(-b * .5, b * .5, d - .3, d, h, h + .05, LYST_TRE); break;
      case 'fly': k(-.6, .6, -d, d * .8, .9, 2, HVIT); k(-.58, .58, d * .3, d * .7, 1.5, 2.02, [.4, .55, .7]); k(-b, b, -.7, .5, 1.8, 1.95, HVIT); k(-b, -b + 1.2, -.7, .5, 1.8, 1.96, [.75, .15, .1]); k(b - 1.2, b, -.7, .5, 1.8, 1.96, [.75, .15, .1]);
        k(-1.6, 1.6, -d, -d + .9, 1.6, 1.7, HVIT); k(-.06, .06, -d, -d + 1, 1.7, h + .3, [.75, .15, .1]);
        k(-.1, .1, d * .8, d * .8 + .05, .5, 2.4, MØRK); for (const sx of [-1.2, 1.2]) k(sx - .1, sx + .1, -.3, .1, 0, .9, MØRK); k(-.1, .1, d * .5, d * .6, 0, .9, MØRK); break;
      case 'verktøyvogn': if (m.åpen) { k(-b, b, -d, d, .12, h, [.72, .14, .12]); åpenSkuff([.8, .2, .16], h - .2, .12, [{ kat: 'verktøy', andel: 1 }]); bein(.12, MØRK, .05); break; }
        k(-b, b, -d, d, .12, h, [.72, .14, .12]); for (let i = 0; i < 4; i++) k(-b + .03, b - .03, d, d + .01, .18 + i * .18, .32 + i * .18, [.8, .2, .16]); k(-b - .02, b + .02, -d - .02, d + .02, h, h + .03, MØRK); bein(.12, MØRK, .05); break;
      case 'køyeseng': for (const sx of [-1, 1]) for (const sy of [-1, 1]) k(sx * b - (sx > 0 ? .06 : 0), sx * b + (sx > 0 ? 0 : .06), sy * d - (sy > 0 ? .06 : 0), sy * d + (sy > 0 ? 0 : .06), 0, h, [.3, .34, .3]);
        for (const z of [.35, 1.15]) { k(-b, b, -d, d, z, z + .06, [.3, .34, .3]); k(-b + .04, b - .04, -d + .06, d - .04, z + .06, z + .2, [.93, .93, .9]); s(-b + .03, b - .03, -d + .7, d - .03, z + .2, z + .27, z > 1 ? f2 : f); s(-.28, .28, -d + .12, -d + .5, z + .2, z + .3, [.95, .95, .93]); }
        k(b - .05, b, -d + .2, -d + .26, .4, h, [.3, .34, .3]); break;
      case 'ovn': k(-b * .8, b * .8, -d * .8, d * .8, .12, h, [.12, .12, .13]); bein(.12, MØRK, .05); k(-b * .5, b * .5, d * .8, d * .82, .35, .7, [.9, .45, .12]); k(-.07, .07, -d * .5, -d * .2, h, 2.5, [.2, .2, .21], 'glatt', true); break;
      case 'kartbord': t(-b, b, -d, d, h - .06, h, [.42, .32, .22]); bein(h - .06, [.3, .22, .15], .09, 'tre'); k(-b + .15, b - .15, -d + .12, d - .12, h, h + .006, [.78, .8, .7]); k(-b * .5, -b * .1, -d * .4, d * .1, h + .006, h + .01, [.55, .66, .5]);
        k(b * .1, b * .55, -d * .2, d * .45, h + .006, h + .01, [.6, .68, .76]); for (const [x, y, c] of [[-.5, .2, [.2, .35, .7]], [.3, -.2, [.75, .2, .15]], [.7, .3, [.2, .55, .25]]]) k(x - .04, x + .04, y - .04, y + .04, h + .01, h + .07, c, 'glatt', true);
        k(b - .5, b - .2, d - .4, d - .15, h, h + .12, MØRK); break;
      case 'radio': k(-b, b, -d, d, 0, .8, [.26, .3, .26]); k(-b, b, -d, d, .8, h, [.2, .24, .2]); for (let i = 0; i < 4; i++) k(-b + .1 + i * .26, -b + .16 + i * .26, d, d + .02, .95, 1.01, i % 2 ? [.8, .2, .15] : [.3, .8, .35], 'glatt', true);
        k(-b + .1, b * .1, d, d + .012, 1.08, 1.22, [.12, .2, .16]); k(b - .08, b - .05, -.03, 0, h, h + 1.1, STÅL); k(b * .3, b * .8, d, d + .03, .3, .6, MØRK); break;
      case 'langbord': t(-b, b, -d, d, h - .05, h, LYST_TRE); bein(h - .05, LYST_TRE, .07, 'tre'); for (const sy of [-1, 1]) { t(-b + .1, b - .1, sy * (d + .38) - .15, sy * (d + .38) + .15, .42, .46, LYST_TRE); for (const x of [-b + .25, b - .31]) t(x, x + .06, sy * (d + .38) - .13, sy * (d + .38) + .13, 0, .42, LYST_TRE); }
        for (const x of [-b * .5, 0, b * .5]) k(x - .1, x + .1, -.1, .1, h, h + .015, HVIT, 'glatt', true); break;
      // (runde 15) butikk, fjøs, industri, helse, kontor og kirke
      case 'fruktdisk': t(-b, b, -d, d, 0, .62, LYST_TRE); for (let i = 0; i < 4; i++) { const x = -b + .05 + i * (m.b - .1) / 4, c = [[.78, .12, .1], [.92, .55, .12], [.35, .62, .2], [.92, .82, .2]][(i + Math.floor(m.f * 4)) % 4];
          t(x, x + (m.b - .1) / 4 - .04, -d + .05, d - .05, .62, .7, [.62, .48, .3]); k(x + .03, x + (m.b - .1) / 4 - .07, -d + .1, d - .1, .7, .8, c, 'tøy'); } t(-b, b, -d, -d + .06, .62, .95, LYST_TRE); break;
      case 'fryseboks': if (m.åpen) { k(-b, b, -d, d, .05, h - .32, HVIT); for (const sy of [-1, 1]) k(-b, b, sy * d - (sy > 0 ? .05 : 0), sy * d + (sy > 0 ? 0 : .05), h - .32, h, HVIT); for (const sx of [-1, 1]) k(sx * b - (sx > 0 ? .05 : 0), sx * b + (sx > 0 ? 0 : .05), -d, d, h - .32, h, HVIT);
          hylleVarer({ l: m.b - .14, d: m.d - .14, nivåer: [h - .32], hv: .22, fyll: m.innFyll === undefined ? .6 : m.innFyll, kat: [{ kat: 'mat', andel: 1 }], maks: 10 }); k(-b, b, -d - .04, -d, h, h + m.d * .9, [.62, .76, .86]); break; }
        k(-b, b, -d, d, .05, h - .06, HVIT); k(-b + .04, b - .04, -d + .04, d - .04, h - .06, h, [.62, .76, .86], 'glatt'); k(-b, b, -d, d, 0, .05, MØRK); break;
      case 'båsrekke': { const kanal = .6, før = .5, n = Math.max(1, Math.round(m.b / 1.2));
          k(-b, b, -d, -d + kanal, 0, .02, [.24, .21, .17]); k(-b, b, -d + kanal, d - før, 0, .05, [.32, .32, .33], 'tøy');
          for (let i = 0; i <= n; i++) { const x = -b + i * m.b / n; k(x - .03, x + .03, -d + kanal + .3, d - før - .1, .25, .3, STÅL); k(x - .03, x + .03, -d + kanal + .3, -d + kanal + .36, 0, 1.1, STÅL); k(x - .03, x + .03, d - før - .16, d - før - .1, 0, 1.1, STÅL); }
          k(-b, b, d - før - .16, d - før - .1, .95, 1.02, STÅL); k(-b, b, d - før - .16, d - før - .1, 1.15, 1.22, STÅL);
          k(-b, b, d - før, d, 0, .42, [.64, .63, .6], 'betong'); k(-b + .06, b - .06, d - før + .06, d - .06, .42, .5, [.82, .7, .36], 'tøy'); break; }
      case 'melketank': k(-b, b, -d, d, .35, h, STÅL, 'glatt', true); k(-b * .4, b * .4, -d * .4, d * .4, h, h + .12, STÅL, 'glatt', true); bein(.35, STÅL, .06); break;
      case 'fôrvogn': k(-b, b, -d, d, .3, h, [.22, .46, .26]); k(-b + .05, b - .05, -d + .05, d - .05, h - .05, h + .05, [.82, .7, .36], 'tøy'); for (const sy of [-d * .6, d * .6]) for (const sx of [-b - .02, b - .08]) k(sx, sx + .1, sy - .2, sy + .2, 0, .4, MØRK); break;
      case 'sagbenk': k(-b, b, -d * .55, d * .55, .7, .88, [.36, .37, .38]); for (let x = -b + .1; x < b; x += 1.4) for (const sy of [-1, 1]) k(x, x + .1, sy * d * .5 - .05, sy * d * .5 + .05, 0, .7, MØRK);
          k(-.42, .42, -.012, .012, .62, 1.3, STÅL); k(-.5, .5, -d * .55, -d * .4, .88, 1.5, [.78, .6, .12]); t(-b * .9, b * .25, -.22, .22, .88, 1.28, [.55, .4, .25]); for (let i = 0; i < 3; i++) t(b * .35 + i * .5, b * .35 + i * .5 + .4, -d * .5, d * .5, .88, .92, [.85, .7, .48]); break;
      case 'plankestabel': for (let z = 0, j = 0; z < h; z += .09, j++) { if (j % 4 === 3) { for (let x = -b; x < b; x += .9) t(x, x + .05, -d, d, z, z + .04, [.45, .34, .22]); continue; } t(-b, b, -d, d, z, z + .05, j % 2 ? [.82, .68, .46] : [.76, .62, .42]); } break;
      case 'tørkestativ': for (const sx of [-1, 1]) for (const sy of [-1, 1]) t(sx * b - (sx > 0 ? .08 : 0), sx * b + (sx > 0 ? 0 : .08), sy * d - (sy > 0 ? .08 : 0), sy * d + (sy > 0 ? 0 : .08), 0, h, [.45, .34, .22]);
          for (let z = .4; z < h - .1; z += .45) for (let y = -d + .1; y < d - .1; y += .2) t(-b + .1, b - .1, y, y + .14, z, z + .03, [.85, .72, .5]); break;
      case 'traverskran': { const z = h; k(-b, b, -.25, .25, z - .7, z - .15, [.86, .66, .12]); for (const sx of [-1, 1]) k(sx * b - (sx > 0 ? .5 : 0), sx * b + (sx > 0 ? 0 : .5), -d, d, z - .6, z - .1, [.86, .66, .12]);
          const tx = (m.f - .5) * b; k(tx - .45, tx + .45, -.35, .35, z - 1, z - .65, MØRK); k(tx - .02, tx + .02, -.02, .02, Math.max(2.6, z - 4), z - 1, MØRK); k(tx - .12, tx + .12, -.06, .06, Math.max(2.4, z - 4.25), Math.max(2.6, z - 4), [.86, .66, .12]);
          k(-b * .5, -b * .5 + .6, -.26, .26, z - .55, z - .3, [.1, .1, .1]); break; }
      case 'sveisebås': k(-b, b, -d, -d + .05, 0, h, [.16, .3, .22]); for (const sx of [-1, 1]) k(sx * b - (sx > 0 ? .05 : 0), sx * b + (sx > 0 ? 0 : .05), -d, d, 0, h, [.16, .3, .22]);
          k(-b, -b + .7, d - .04, d, .1, h - .1, [.2, .38, .26], 'tøy'); k(-.6, .6, -d * .4, d * .1, .76, .82, STÅL); bein(.76, MØRK, .05); k(b - .6, b - .2, -d + .2, -d + .5, 0, .8, [.72, .14, .12]); k(b - .5, b - .3, -d + .3, -d + .4, .8, 1.3, [.3, .5, .3], 'glatt', true); break;
      case 'stålplater': k(-b, b, -d, d, 0, .12, [.5, .4, .28], 'tre'); for (let z = .12, j = 0; z < h; z += .04, j++) k(-b + .02 + (j % 3) * .02, b - .02 - (j % 2) * .03, -d + .02, d - .02, z, z + .035, j % 2 ? [.5, .52, .55] : [.42, .44, .47]); break;
      case 'tank': k(-b, b, -d, d, 0, h, [.84, .84, .82], 'glatt', true); for (const z of [.8, h * .5, h - .6]) k(-b - .03, b + .03, -d - .03, d + .03, z, z + .06, [.6, .6, .6], 'glatt', true);
          k(-b * .5, b * .5, -d * .5, d * .5, h, h + .25, [.7, .7, .7], 'glatt', true); k(b - .02, b + .06, -.2, .2, 0, h, STÅL); break;
      case 'rørgate': for (let x = -b + .2; x < b; x += 1.5) { k(x, x + .1, -d, -d + .1, 0, h - .1, [.42, .42, .44]); k(x, x + .1, d - .1, d, 0, h - .1, [.42, .42, .44]); k(x, x + .1, -d, d, h - .45, h - .38, [.42, .42, .44]); }
          [[.85, .66, .14], [.6, .62, .64], [.7, .16, .12]].forEach((c, i) => k(-b, b, -d + .12 + i * (m.d - .24) / 3, -d + .12 + (i + 1) * (m.d - .24) / 3 - .06, h - .38, h - .1, c, 'glatt')); break;
      case 'ventil': k(-.11, .11, -.11, .11, 0, h - .3, [.66, .66, .68], 'glatt', true); k(-b * .6, b * .6, -.12, .12, h * .45, h * .45 + .22, [.66, .66, .68]); k(-.06, .06, -.06, .06, h - .3, h - .05, MØRK); k(-.3, .3, -.3, .3, h - .05, h, [.8, .12, .1], 'glatt', true); break;
      case 'tavlepanel': k(-b, b, -d, d, 0, h, [.74, .76, .78]); for (let i = 0; i < Math.floor(m.b / .6); i++) { const x = -b + .1 + i * .6; k(x, x + .45, d, d + .012, 1.15, 1.55, [.08, .16, .12]); for (let j = 0; j < 3; j++) k(x + .05 + j * .13, x + .1 + j * .13, d, d + .02, .95, 1, j === 1 ? [.2, .8, .3] : j ? [.9, .7, .1] : [.85, .15, .1], 'glatt', true); } break;
      case 'beboerbad': k(-b, b, -d, d, 0, h, [.93, .93, .9]); k(-.42, .42, d, d + .025, .01, 2.02, [.86, .84, .78], 'tre'); k(.28, .36, d + .025, d + .05, 1, 1.03, STÅL); k(-b - .005, b + .005, -d - .005, d + .005, h - .04, h, [.85, .85, .82]); break;
      case 'undersøkelsesbenk': k(-b, b, -d, d, .58, .72, [.36, .52, .58], 'tøy'); k(-b + .04, b - .04, -d + .04, -d + .55, .72, .78, [.4, .56, .62], 'tøy'); k(-b + .05, b - .05, -d + .6, d - .05, .72, .725, HVIT); bein(.58, STÅL, .05); break;
      case 'medisinskap': if (m.åpen) { åpentSkap(HVIT, [.5, .95, 1.4], [{ kat: 'medisin', andel: .8 }, { kat: 'hygiene', andel: .2 }]); k(b - .01, b + .01, d - .03, d - .03 + m.b, .05, h - .05, HVIT); break; }
        k(-b, b, -d, d, 0, h, HVIT); k(-.12, .12, d, d + .012, 1.38, 1.44, [.8, .12, .12]); k(-.03, .03, d, d + .012, 1.29, 1.53, [.8, .12, .12]); k(b - .12, b - .08, d, d + .03, .9, 1.1, STÅL); break;
      case 'døpefont': k(-.22, .22, -.22, .22, 0, .78, [.84, .82, .78], 'glatt', true); k(-b, b, -d, d, .78, h, [.84, .82, .78], 'glatt', true); k(-b * .75, b * .75, -d * .75, d * .75, h - .02, h + .005, [.5, .62, .7], 'glatt', true); break;
      case 'kopimaskin': k(-b, b, -d, d, 0, h, [.85, .85, .83]); k(-b + .05, b - .05, -d + .05, d - .05, h, h + .06, MØRK); k(-b * .6, b * .2, d - .02, d + .1, h - .3, h - .25, HVIT); break;
      // ---------- (ut9-mobler, 28. nov) DE NYE MØBLENE (brukeren: «flere forskjellige hyller, flere forskjellige møbler») ----------
      // Tingene på hyllene kommer fra spill/hyller.js (vare/hylleVarer under): fyllingen er fast per møbel, noen hyller er tomme.
      case 'hjørnesofa': { const sd = Math.min(.92, m.d - .2); k(-b, b, -d, -d + sd, 0, .18, MØRK); k(b - sd, b, -d + sd, d, 0, .18, MØRK); s(-b, b, -d, -d + sd, .18, .44); s(b - sd, b, -d + sd, d, .18, .44);
        s(-b, b, -d, -d + .2, .44, h); s(b - .2, b, -d + .2, d, .44, h); s(-b, -b + .18, -d + .2, -d + sd, .44, .62);
        for (let i = 0; i < 3; i++) { const x0 = -b + .22 + i * (m.b - .5) / 3; s(x0, x0 + (m.b - .5) / 3 - .04, -d + .22, -d + .42, .44, .72, lys(1.12)); } break; }
      case 'peis': { const ST = m.f > .5 ? [.56, .54, .52] : [.6, .4, .32]; k(-b - .1, b + .1, -d, d + .35, 0, .05, [.3, .3, .32], 'betong'); k(-b, b, -d, d, .05, h - .08, ST, 'betong');
        k(-b * .55, b * .55, d - .01, d + .004, .3, .82, [.07, .06, .06]); k(-b * .42, b * .42, d - .15, d - .02, .31, .38, [.86, .42, .12]); t(-b - .06, b + .06, -d, d + .07, h - .08, h, TRE);
        k(-b * .45, b * .45, -d, d - .12, h, 2.2, ST, 'betong'); if (m.f * 7 % 1 < .6) for (let i = 0; i < 3; i++) t(b + .12, b + .3, d + .05 + i * .1, d + .14 + i * .1, .05, .14 + (i % 2) * .05, [.5, .36, .22]); break; }
      case 'vitrineskap': { const c = m.f > .55 ? HVIT : TRE; t(-b, b, -d, -d + .02, 0, h, c); t(-b, -b + .04, -d, d, 0, h, c); t(b - .04, b, -d, d, 0, h, c); t(-b, b, -d, d, h - .05, h, c); t(-b, b, -d, d, 0, .86, c);
        k(-.006, .006, d, d + .01, .08, .8, MØRK); for (const x of [-.06, .03]) k(x, x + .03, d, d + .025, .7, .74, MESSING);
        for (const z of [1.22, 1.56]) t(-b + .04, b - .04, -d + .02, d - .03, z - .02, z, c); k(-.012, .012, d - .025, d, .86, h - .05, c);
        hylleVarer({ l: m.b - .1, d: m.d - .08, y0: -d + .03, nivåer: [.86, 1.22, 1.56], hv: .28 }); break; }
      case 'gyngestol': { for (const sx of [-1, 1]) { t(sx * b - .03, sx * b + .03, -d, d, .02, .08, TRE); t(sx * b - .03, sx * b + .03, -d * .7, -d * .4, .08, .4, TRE); t(sx * b - .03, sx * b + .03, d * .4, d * .7, .08, .4, TRE); t(sx * b - .03, sx * b + .03, -d * .5, d * .6, .6, .64, TRE); }
        s(-b + .04, b - .04, -d * .6, d * .6, .4, .48); t(-b + .04, b - .04, -d * .65, -d * .55, .48, h, TRE); s(-b + .08, b - .08, -d * .55, -d * .45, .5, h - .1, lys(1.1)); break; }
      case 'piano': { const P2 = m.f > .7 ? [.36, .22, .14] : [.07, .06, .06]; k(-b, b, -d, d - .24, 0, h, P2); k(-b, b, d - .24, d, .68, .76, P2); k(-b + .05, b - .05, d - .22, d - .03, .76, .785, [.94, .93, .9]);
        for (let i = 0; i < 7; i++) { const x = -b + .12 + i * (m.b - .24) / 7; k(x, x + .1, d - .22, d - .12, .785, .8, [.06, .06, .06]); }
        for (const sx of [-1, 1]) k(sx * (b - .04) - .03, sx * (b - .04) + .03, d - .24, d - .02, 0, .68, P2); k(-b * .4, b * .4, d - .3, d - .24, .95, 1.15, P2); break; }
      case 'skjenk': { const c = m.f > .5 ? TRE : LYST_TRE; t(-b, b, -d, d, .12, h, c); bein(.12, c, .04, 'tre'); const n = 3;
        for (let i = 0; i < n; i++) { const x0 = -b + .02 + i * (m.b - .04) / n; t(x0 + .01, x0 + (m.b - .04) / n - .01, d, d + .012, .16, h - .05, lys(.9).map((v, q) => c[q] * 1.05)); k(x0 + .1, x0 + .13, d + .012, d + .03, h - .2, h - .14, MESSING); } break; }
      case 'overskap': { const z0 = 1.42, n = Math.max(1, Math.round(m.b / .6)), w = m.b / n, c = m.f > .4 ? HVIT : [.62, .7, .66];
        if (m.åpen) { åpentSkap(c, [z0 + .06, z0 + .38], [{ kat: 'mat', andel: .7 }, { kat: 'kjøkken', andel: .3 }], z0, .26); for (let i = 0; i < n; i++) k(-b + i * w + .01, -b + i * w + .03, d - .015, d - .015 + w - .02, z0 + .01, h - .01, c); break; } k(-b, b, -d, d - .015, z0, h, c);
        for (let i = 0; i < n; i++) { const x0 = -b + i * w; k(x0 + .008, x0 + w - .008, d - .015, d, z0 + .01, h - .01, c.map(v => Math.min(1, v * 1.04))); } k(-b + .02, b - .02, d, d + .015, z0 + .03, z0 + .045, STÅL); break; }
      case 'kjøkkenøy': { k(-b, b, -d + .05, d - .05, .1, h - .04, HVIT); k(-b + .04, b - .04, -d + .08, d - .08, 0, .1, MØRK); k(-b - .04, b + .04, -d - .04, d + .04, h - .04, h, [.3, .3, .32]);
        for (let i = 0; i < 3; i++) { const x0 = -b + .03 + i * (m.b - .06) / 3; k(x0 + .01, x0 + (m.b - .06) / 3 - .01, d - .05, d - .04, .14, h - .1, [.96, .96, .94]); k(x0 + .15, x0 + .35, d - .04, d - .02, h - .16, h - .14, STÅL); } break; }
      case 'vifte': { const z0 = 1.62; k(-b, b, -d, d, z0, z0 + .1, STÅL); k(-b + .02, b - .02, -d + .02, d - .02, z0 - .01, z0, [.3, .3, .32]); k(-.13, .13, -d, -d + .26, z0 + .1, h, STÅL); break; }
      case 'oppvaskmaskin': k(-b, b, -d, d - .02, .08, h - .04, HVIT); k(-b + .04, b - .04, -d + .06, d - .06, 0, .08, MØRK); k(-b + .01, b - .01, d - .02, d, .1, h - .06, [.93, .93, .91]);
        k(-b + .1, b - .1, d, d + .025, h - .16, h - .13, STÅL); k(-b, b, -d, d + .02, h - .04, h, [.3, .3, .32]); break;
      case 'krydderhylle': { const z0 = 1.38, c = LYST_TRE; t(-b, b, -d, d, z0, z0 + .02, c); t(-b, b, -d, d, z0 + .24, z0 + .26, c); t(-b, -b + .02, -d, d, z0, z0 + .45, c); t(b - .02, b, -d, d, z0, z0 + .45, c);
        k(-b + .02, b - .02, d - .02, d - .01, z0 + .05, z0 + .07, MØRK); hylleVarer({ l: m.b - .06, d: m.d - .02, nivåer: [z0 + .02, z0 + .26], hv: .18, maks: 9 }); break; }
      case 'barneseng': { const c = m.f > .5 ? HVIT : LYST_TRE; for (const sx of [-1, 1]) for (const sy of [-1, 1]) t(sx * b - (sx > 0 ? .04 : 0), sx * b + (sx > 0 ? 0 : .04), sy * d - (sy > 0 ? .04 : 0), sy * d + (sy > 0 ? 0 : .04), 0, h, c);
        for (const sx of [-1, 1]) { t(sx * b - .02, sx * b + .02, -d, d, h - .05, h, c); t(sx * b - .02, sx * b + .02, -d, d, .2, .24, c); for (let i = 1; i < 5; i++) t(sx * b - .012, sx * b + .012, -d + i * m.d / 5 - .012, -d + i * m.d / 5 + .012, .24, h - .05, c); }
        for (const sy of [-1, 1]) t(-b, b, sy * d - .02, sy * d + .02, .2, h, c); s(-b + .04, b - .04, -d + .04, d - .04, .24, .36, [.9, .9, .86]); s(-b + .05, b - .05, -d * .1, d - .06, .36, .4, lys(1.2)); break; }
      case 'kommode': { const c = m.f > .6 ? HVIT : m.f > .3 ? LYST_TRE : TRE;
        if (m.åpen) { t(-b, b, -d, d, .08, h, c); k(-b + .04, b - .04, -d + .04, d - .04, 0, .08, MØRK); åpenSkuff(c, h - .28, .2, [{ kat: 'klær', andel: .7 }, { kat: 'hygiene', andel: .3 }]); break; } t(-b, b, -d, d, .08, h, c); k(-b + .04, b - .04, -d + .04, d - .04, 0, .08, MØRK);
        for (let i = 0; i < 3; i++) { const z = .12 + i * (h - .16) / 3; t(-b + .03, b - .03, d, d + .012, z + .01, z + (h - .16) / 3 - .01, c); k(-.06, .06, d + .012, d + .025, z + (h - .16) / 6 - .012, z + (h - .16) / 6 + .012, MESSING); } break; }
      case 'garderobe': { const c = m.f > .5 ? HVIT : LYST_TRE, n = Math.max(2, Math.round(m.b / .7));
        if (m.åpen) { åpentSkap(c, [.9, 1.7], [{ kat: 'klær', andel: 1 }]); k(b - .01, b + .01, d - .03, d - .03 + m.b / n, .05, h - .05, c); break; } k(-b, b, -d, d - .03, 0, h, c, 'tre');
        for (let i = 0; i < n; i++) { const x0 = -b + i * m.b / n, sp = i === Math.floor(n / 2) && m.f * 9 % 1 < .5; k(x0 + .005, x0 + m.b / n - .005, d - .03 + (i % 2) * .012, d - .012 + (i % 2) * .012, .05, h - .05, sp ? [.72, .8, .86] : c.map(v => v * .97)); }
        k(-b, b, -d, d + .01, h - .04, h, c); break; }
      case 'sminkebord': { t(-b, b, -d, d, h - .04, h, HVIT); bein(h - .04, HVIT, .04, 'tre'); t(-b + .05, b - .05, d - .02, d, h - .16, h - .05, HVIT); k(-b * .55, b * .55, -d, -d + .03, h + .04, h + .72, HVIT);
        k(-b * .5, b * .5, -d + .03, -d + .035, h + .08, h + .68, [.74, .84, .9]); for (let i = 0; i < 3; i++) k(b * .2 + i * .07, b * .2 + i * .07 + .04, -d + .1, -d + .14, h, h + .08 + i * .03, [[.86, .6, .7], [.9, .9, .86], [.5, .3, .5]][i]); break; }
      case 'badekar': k(-b, b, -d, d, 0, h, HVIT); k(-b + .07, b - .07, -d + .07, d - .07, h - .012, h + .002, [.8, .86, .9]); k(-b + .08, -b + .14, -.03, .03, h, h + .22, STÅL); k(-b + .08, -b + .2, -.02, .02, h + .19, h + .22, STÅL); break;
      case 'vaskemaskin': k(-b, b, -d, d - .02, 0, h, HVIT); k(-.19, .19, d - .02, d + .01, .2, .58, [.3, .33, .36]); k(-.13, .13, d + .01, d + .016, .26, .52, [.6, .66, .7]);
        k(-b, b, d - .02, d + .004, h - .12, h - .02, [.86, .86, .84]); k(b - .16, b - .08, d + .004, d + .02, h - .1, h - .04, MØRK); break;
      case 'speilskap': { const z0 = 1.3; k(-b, b, -d, d - .01, z0, h, HVIT); k(-b + .02, b - .02, d - .01, d, z0 + .03, h - .03, [.72, .82, .88]); k(-b + .04, b - .04, d - .03, d + .01, h, h + .03, [.98, .95, .8]); break; }
      case 'skoskap': { const c = m.f > .5 ? HVIT : LYST_TRE;
        if (m.åpen) { k(-b, b, -d, d, 0, .05, MØRK); åpentSkap(c, [.12, .58], [{ kat: 'klær', andel: 1 }], .05, .25); break; } k(-b, b, -d, d, 0, .05, MØRK); t(-b, b, -d, d, .05, h, c); for (const x0 of [-b + .02, .01]) { t(x0, x0 + b - .03, d, d + .012, .1, h - .05, c); k(x0 + b * .4, x0 + b * .6, d + .012, d + .03, h - .12, h - .09, STÅL); } break; }
      case 'permreol': case 'stålreol': { const st = m.type === 'stålreol', c = st ? [.72, .74, .76] : LYST_TRE, nv = st ? [.1, .52, .94, 1.36, 1.78] : [.05, .43, .81, 1.19, 1.57];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) k(sx * b - (sx > 0 ? .04 : 0), sx * b + (sx > 0 ? 0 : .04), sy * d - (sy > 0 ? .04 : 0), sy * d + (sy > 0 ? 0 : .04), 0, h, st ? [.56, .58, .6] : c, st ? 'glatt' : 'tre');
        if (!st) t(-b, b, -d, -d + .02, 0, h, c); for (const z of nv) k(-b, b, -d, d, z - .03, z, c, st ? 'glatt' : 'tre'); k(-b, b, -d, d, h - .03, h, c, st ? 'glatt' : 'tre');
        hylleVarer({ l: m.b - .1, d: m.d - .06, nivåer: nv, hv: .34 }); break; }
      case 'vannkjøler': k(-b, b, -d, d, 0, h - .38, [.88, .88, .86]); k(-.14, .14, -.14, .14, h - .38, h - .02, [.5, .7, .88], 'glatt', true); k(-.15, .15, -.15, .15, h - .4, h - .36, [.4, .55, .7]);
        k(-.1, -.04, d, d + .04, .9, .96, [.2, .4, .8]); k(.04, .1, d, d + .04, .9, .96, [.8, .2, .15]); k(-b + .04, b - .04, d - .1, d + .02, .72, .74, MØRK); break;
      case 'safe': k(-b, b, -d, d, 0, h, [.22, .24, .26]); k(-b + .04, b - .04, d, d + .015, .04, h - .04, [.28, .3, .32]); k(-.07, .07, d + .015, d + .03, h * .55, h * .55 + .14, STÅL);
        k(.12, .2, d + .015, d + .04, h * .4, h * .4 + .03, STÅL); break;
      case 'gondol': { const fyll = husFyll(true), kat = husKatt(); k(-b, b, -d, d, 0, .12, [.3, .32, .36]); k(-b, b, -.02, .02, .12, h, [.92, .92, .9]); for (const sx of [-1, 1]) k(sx * b - (sx > 0 ? .05 : 0), sx * b + (sx > 0 ? 0 : .05), -d, d, 0, h, GRÅ);
        k(-b, b, -.04, .04, h - .04, h, GRÅ); const nv = [.12, .5, .88];
        for (const sy of [-1, 1]) { for (const z of nv.slice(1)) { k(-b, b, sy > 0 ? .02 : -d, sy > 0 ? d : -.02, z - .03, z, [.9, .9, .88]); k(-b, b, sy * d - .012, sy * d + .012, z - .05, z, [.18, .2, .24]); }
          if (window.Hyller) for (const q of Hyller.varer({ l: m.b - .12, d: d - .05, y0: .03, nivåer: nv, hv: .3, fyll, kat, f: (m.f + (sy > 0 ? .37 : .71)) % 1, maks: 24 })) k(q[0], q[1], sy > 0 ? q[2] : -q[3], sy > 0 ? q[3] : -q[2], q[4], q[5], q[6]); }
        break; }
      case 'frysedisk': { k(-b, b, -d, d, .05, h - .06, HVIT); k(-b + .04, b - .04, -d + .04, d - .04, 0, .05, MØRK); k(-b + .05, b - .05, -d + .05, d - .05, h - .36, h - .34, [.82, .9, .95]);
        if (window.Hyller) for (const q of Hyller.varer({ l: m.b - .14, d: m.d - .14, nivåer: [h - .34], hv: .2, fyll: husFyll(true), kat: [{ kat: 'mat', andel: .8 }, { kat: 'drikke', andel: .2 }], f: m.f, maks: 14 })) k(q[0], q[1], q[2], q[3], q[4], q[5], q[6]);
        for (const y of [-d, -.015, d - .03]) k(-b, b, y, y + .03, h - .06, h - .03, STÅL); for (const x of [-b, -.015, b - .03]) k(x, x + .03, -d, d, h - .06, h - .03, STÅL); break; }
      case 'drikkekjøler': { const c = m.f > .5 ? [.78, .12, .1] : [.92, .92, .9]; k(-b, b, -d, -d + .05, 0, h, c); for (const sx of [-1, 1]) k(sx * b - (sx > 0 ? .05 : 0), sx * b + (sx > 0 ? 0 : .05), -d, d, 0, h, c);
        k(-b, b, -d, d, 0, .1, c); k(-b, b, -d, d, h - .22, h, c); k(-b + .05, b - .05, -d + .05, -d + .06, .1, h - .22, [.9, .95, .97]); const nv = [.1, .48, .86, 1.24];
        for (const z of nv.slice(1)) k(-b + .05, b - .05, -d + .05, d - .06, z - .02, z, [.7, .74, .76]); hylleVarer({ l: m.b - .14, d: m.d - .14, y0: -d + .06, nivåer: nv, hv: .3, butikk: true });
        k(-b + .05, b - .05, d - .03, d, h - .25, h - .22, GRÅ); k(-b + .05, b - .05, d - .03, d, .1, .13, GRÅ); k(b - .1, b - .06, d, d + .04, .8, 1.3, STÅL); break; }
      case 'vognrekke': { const n = 4; for (let i = 0; i < n; i++) { const x0 = -b + i * .14; k(x0, x0 + .62, -d + .04, d - .04, .42 + i * .01, .9 + i * .01, [.6, .62, .65]); k(x0 + .02, x0 + .6, -d + .07, d - .07, .9 + i * .01, .905 + i * .01, [.3, .32, .34]);
          k(x0 + .58, x0 + .62, -d, d, .92, 1, [.78, .12, .1]); } k(-b, b, -d + .05, d - .05, .1, .13, STÅL); for (const x of [-b + .05, b - .1]) for (const y of [-d + .04, d - .1]) k(x, x + .06, y, y + .06, 0, .1, MØRK); break; }
      case 'verktøyvegg': { const c = m.f > .5 ? [.72, .58, .4] : [.5, .52, .54]; k(-b, b, -d, d - .04, .9, h, c, 'tre'); k(-b, b, -d, d - .03, h - .04, h, MØRK);
        const V = [[.72, .14, .12], STÅL, MØRK, [.86, .68, .14]]; for (let i = 0; i < 9; i++) { const x = -b + .15 + (i % 5) * (m.b - .3) / 4, z = 1.1 + Math.floor(i / 5) * .38 + (i % 2) * .06, w = .05 + (i % 3) * .05, hh = .12 + ((i * 7) % 4) * .06;
          if (Math.sin((m.f + 1) * (i + 3) * 37) > -.6) k(x - w / 2, x + w / 2, d - .04, d, z, z + hh, V[(i + Math.floor(m.f * 5)) % 4]); } break; }
      case 'verkstedbenk': { const R2 = [.72, .14, .12]; t(-b, b, -d, d, h - .06, h, [.62, .48, .32]); k(b - .62, b - .04, -d + .04, d - .04, .05, h - .06, R2); for (let i = 0; i < 4; i++) k(b - .6, b - .06, d - .04, d - .03, .1 + i * .2, .27 + i * .2, [.8, .2, .16]);
        for (const sy of [-1, 1]) k(-b + .04, -b + .1, sy * d - (sy > 0 ? .06 : 0), sy * d + (sy > 0 ? 0 : .06), 0, h - .06, STÅL); t(-b + .05, b - .64, -d + .05, d - .05, .14, .17, [.62, .48, .32]);
        k(-b + .15, -b + .38, d - .14, d + .04, h, h + .1, [.2, .32, .5]); k(-b + .15, -b + .38, d - .02, d + .04, h + .1, h + .16, [.2, .32, .5]); k(-b + .24, -b + .29, d + .04, d + .22, h + .05, h + .07, STÅL); break; }
      case 'luftkompressor': k(-b, b, -d * .75, d * .75, .1, .44, [.82, .2, .14]); k(-b * .4, b * .3, -d * .5, d * .5, .44, .68, [.2, .2, .22]); k(b * .4, b * .7, -.04, .04, .44, .52, STÅL, 'glatt', true);
        for (const x of [-b + .06, b - .14]) k(x, x + .08, -d, d, 0, .12, MØRK); k(-b - .02, -b + .04, -d * .6, d * .6, .44, .75, STÅL); break;
      case 'dekkstativ': { for (const sx of [-1, 1]) k(sx * b - (sx > 0 ? .04 : 0), sx * b + (sx > 0 ? 0 : .04), -d, d, 0, h, [.4, .42, .46]); for (const z of [.03, .7]) { k(-b, b, -d, -d + .04, z, z + .03, [.4, .42, .46]); k(-b, b, d - .04, d, z, z + .03, [.4, .42, .46]);
        const n = Math.floor(husFyll() * 5); for (let i = 0; i < n; i++) { const x = -b + .08 + i * .22; k(x, x + .19, -d + .03, d - .03, z + .03, z + .65, [.1, .1, .11]); k(x - .004, x + .194, -.1, .1, z + .24, z + .44, [.58, .6, .62]); } } break; }
      // (ut8-industri) industrimaskinene: kasse-modellene i spill/industri.js (Industri.MODELLER kan byttes ut)
      default: if (!(window.Industri && Industri.deler(m, k))) k(-b, b, -d, d, 0, h, GRÅ);
    }
    // SMÅTING (17. nov, brukeren: «forbedre innsiden av bygg enda mer»): ting som står på bord og benker – tallerkener, kopper, bøker,
    // ark, kjeler, lamper. Fast per møbel (m.f), så samme hus ser likt ut hver gang. De sperrer ikke og er bare klosser i samme nett.
    { const r = n => { const v = Math.sin((m.f + 1.3) * (n + 1) * 91.7) * 43758.5; return v - Math.floor(v); }, hv = [.95, .95, .93];
      const tallerken = (x, y) => k(x - .11, x + .11, y - .11, y + .11, h, h + .015, hv, 'glatt', true), kopp = (x, y, c = [.82, .3, .25]) => k(x - .04, x + .04, y - .04, y + .04, h, h + .09, c, 'glatt', true);
      const bok = (x, y, n = 1) => { for (let q = 0; q < n; q++) k(x - .1 + q * .01, x + .1 + q * .01, y - .07, y + .07, h + q * .03, h + q * .03 + .028, TØY[Math.floor(r(20 + q) * TØY.length)]); }, ark = (x, y) => k(x - .105, x + .105, y - .15, y + .15, h, h + .004, hv);
      const lampe = (x, y, c = [.95, .86, .55]) => { k(x - .05, x + .05, y - .05, y + .05, h, h + .03, MØRK, 'glatt', true); k(x - .012, x + .012, y - .012, y + .012, h + .03, h + .26, MØRK); k(x - .1, x + .1, y - .1, y + .1, h + .24, h + .4, c, 'tøy', true); };
      switch (m.type) {
        case 'spisebord': case 'langbord': { const n = Math.max(2, Math.min(8, Math.round(m.b / .7))); for (let q = 0; q < n; q++) { const x = -b + (q + .5) * m.b / n; for (const sy of [-1, 1]) if (r(q * 2 + sy + 9) < .6) { tallerken(x, sy * (d - .2)); if (r(q + sy + 30) < .5) kopp(x + .16, sy * (d - .22)); } }
          if (r(50) < .6) { k(-.08, .08, -.08, .08, h, h + .13, [.3, .5, .62], 'glatt', true); k(-.02, .02, -.02, .02, h + .13, h + .3, [.3, .55, .25]); } break; }
        case 'salongbord': if (r(6) < .5) k(-b * .2 - .2, -b * .2 + .2, d * .2 - .14, d * .2 + .14, h, h + .008, [.86, .85, .8]); if (r(1) < .8) bok(-b * .4, 0, 1 + Math.floor(r(2) * 3)); if (r(3) < .6) kopp(b * .4, d * .3); if (r(4) < .5) k(b * .1, b * .1 + .15, -d * .5, -d * .5 + .045, h, h + .02, MØRK); break;
        case 'pult': case 'kateter': ark(-b * .3, 0); if (r(1) < .7) ark(-b * .3 + .2, .05); if (r(2) < .7) kopp(b * .5, -d * .45, [.2, .35, .6]); if (r(3) < .6) bok(b * .15, d * .35, 2); if (r(4) < .55) lampe(-b * .75, -d * .5); break;
        case 'skolepult': if (r(1) < .6) ark(0, d * .3); if (r(2) < .4) bok(b * .4, d * .4, 1); break;
        case 'kjøkkenbenk': { let x = -b + .2; for (let q = 0; q < 6 && x < b - .15; q++) { const v = r(q + 3);
            if (v < .2) { k(x - .09, x + .09, -d + .12, -d + .3, h, h + .16, [.75, .76, .78], 'glatt', true); k(x - .11, x + .11, -d + .19, -d + .23, h + .1, h + .13, MØRK); }          // kjele
            else if (v < .34) k(x - .16, x + .16, -d + .1, -d + .34, h, h + .02, [.7, .52, .32], 'tre');                                                                  // skjærefjøl
            else if (v < .5) for (let j = 0; j < 3; j++) k(x - .12 + j * .09, x - .05 + j * .09, -d + .08, -d + .15, h, h + .11 + j * .03, [.8, .7 - j * .15, .3 + j * .1], 'glatt', true);   // krukker
            else if (v < .6) { k(x - .1, x + .1, -d + .08, -d + .26, h, h + .2, hv); k(x - .07, x + .07, -d + .26, -d + .27, h + .04, h + .16, MØRK); }                   // brødrister/mikro
            // (ut9-mobler3) hverdagsting: kaffetrakter (fot, tank, glasskanne) og brødboks
            else if (v < .74) { k(x - .09, x + .09, -d + .08, -d + .3, h, h + .03, MØRK); k(x - .09, x + .09, -d + .06, -d + .14, h, h + .34, MØRK); k(x - .06, x + .06, -d + .16, -d + .27, h + .03, h + .17, [.42, .3, .2]); }
            else if (v < .86) { k(x - .17, x + .17, -d + .08, -d + .3, h, h + .14, r(q + 40) < .5 ? [.66, .16, .14] : [.86, .84, .78]); k(x - .17, x + .17, -d + .3, -d + .31, h + .03, h + .11, [.6, .6, .6]); }
            x += .35 + r(q + 12) * .5; } break; }
        case 'komfyr': if (r(1) < .6) { k(-b * .4 - .1, -b * .4 + .1, -.02, .18, h, h + .12, [.2, .2, .22], 'glatt', true); k(-b * .4 + .1, -b * .4 + .26, .06, .1, h + .08, h + .1, MØRK); } break;
        case 'nattbord': if (r(1) < .75) lampe(0, -d * .2, [.9, .8, .6]); if (r(2) < .5) bok(b * .3, d * .4, 1); break;
        case 'tvbenk': if (r(1) < .7) k(b * .5, b * .5 + .22, -.12, .1, h, h + .06, MØRK); if (r(2) < .5) bok(-b * .75, 0, 2);
          // (ut9-mobler3) en potteplante på benken
          if (r(3) < .5) { k(-b * .9, -b * .9 + .14, -.07, .07, h, h + .12, [.66, .4, .28]); k(-b * .9 - .03, -b * .9 + .17, -.1, .1, h + .12, h + .34, [.28, .5, .24], 'tøy'); } break;
        case 'arbeidsbenk': k(-b * .7, -b * .7 + .34, -d * .3, -d * .3 + .18, h, h + .16, [.72, .14, .12]); for (let q = 0; q < 4; q++) if (r(q + 5) < .7) k(-b * .2 + q * .28, -b * .2 + q * .28 + .22, d * .2 - q * .05, d * .2 - q * .05 + .035, h, h + .025, q % 2 ? STÅL : MØRK); if (r(11) < .6) kopp(b * .8, -d * .4, [.9, .8, .2]); break;
        case 'skranke': k(-b * .3, -b * .3 + .32, -d * .3, d * .2, h, h + .2, MØRK); k(-b * .3 + .04, -b * .3 + .28, d * .2, d * .2 + .02, h + .2, h + .42, [.15, .2, .25]); if (r(1) < .7) ark(b * .4, 0); break;
        case 'vask': k(-b * .8, b * .8, -d - .005, -d + .015, 1.25, 1.85, [.72, .84, .9]); k(-b * .85, b * .85, -d - .006, -d + .01, 1.22, 1.88, hv); k(b * .5, b * .5 + .06, -d * .5, -d * .5 + .06, h, h + .12, [.3, .6, .5], 'glatt', true);
          // (ut9-mobler3) på badet: tannkrus med to tannbørster og et håndkle på knaggen ved siden av vasken
          if (m.rolle === 'bad') { k(-b * .6 - .03, -b * .6 + .03, -d * .5 - .03, -d * .5 + .03, h, h + .1, [.82, .88, .92]); k(-b * .6 - .015, -b * .6 - .005, -d * .5 - .005, -d * .5 + .005, h + .08, h + .2, [.3, .6, .9]); k(-b * .6 + .005, -b * .6 + .015, -d * .5 - .005, -d * .5 + .005, h + .08, h + .19, [.9, .35, .3]);
            if (r(7) < .8) k(b + .06, b + .4, -d, -d + .035, .85, 1.45, TØY[Math.floor(r(8) * TØY.length)], 'tøy'); } break;
        case 'toalett': k(-b - .16, -b - .04, -d + .02, -d + .12, .6, .72, hv, 'glatt', true); break;
        // (ut9-mobler) småting på de nye møblene
        case 'skjenk': case 'kommode': if (r(4) < .5) { k(-b * .75, -b * .75 + .14, -d * .3, -d * .3 + .02, h, h + .18, MØRK); k(-b * .75 + .015, -b * .75 + .125, -d * .3 + .02, -d * .3 + .025, h + .02, h + .16, [.75, .7, .6]); } if (r(1) < .6) lampe(b * .55, -d * .2); if (r(2) < .5) k(-b * .4 - .12, -b * .4 + .12, -.1, .1, h, h + .06, [.7, .5, .3], 'glatt', true); if (r(3) < .4) bok(0, d * .2, 2); break;
        // (ut9-mobler3) hverdagsting: bamse og leker ved barnesenga, vaskemiddel på vaskemaskinen, avis på salongbordet
        case 'barneseng': k(-.08, .08, d - .38, d - .24, .4, .54, [.62, .44, .26], 'tøy'); k(-.06, .06, d - .36, d - .26, .54, .65, [.62, .44, .26], 'tøy');
          for (let q = 0; q < 3; q++) if (r(q + 2) < .7) k(-b + .1 + q * .22, -b + .2 + q * .22, d + .12 + (q % 2) * .1, d + .22 + (q % 2) * .1, 0, .09, [[.8, .2, .15], [.92, .76, .2], [.2, .4, .75]][q]); break;
        case 'vaskemaskin': if (r(1) < .6) k(-b * .6, -b * .6 + .12, -d * .5, -d * .5 + .08, h, h + .2, [.25, .45, .75]); break;
        case 'kjøkkenøy': if (r(1) < .6) { k(-.15, .15, -.12, .12, h, h + .07, [.86, .84, .78], 'glatt', true); for (let q = 0; q < 3; q++) k(-.08 + q * .07, -.03 + q * .07, -.05, .0, h + .05, h + .1, [[.8, .2, .15], [.9, .7, .2], [.4, .6, .2]][q], 'glatt', true); } if (r(2) < .5) kopp(b * .6, 0); break;
        case 'skoskap': if (r(1) < .5) k(-b * .3, -b * .3 + .14, -.06, .06, h, h + .03, MESSING); if (r(2) < .4) lampe(b * .5, 0); break;
        case 'verkstedbenk': for (let q = 0; q < 3; q++) if (r(q + 5) < .7) k(-b * .1 + q * .3, -b * .1 + q * .3 + .22, d * .1 - q * .05, d * .1 - q * .05 + .035, h, h + .025, q % 2 ? STÅL : MØRK); break;
        case 'skohylle': for (let q = 0; q < 3; q++) if (r(q) < .8) for (const dy of [-.07, .07]) k(-b + .1 + q * .28, -b + .19 + q * .28, dy - .05 + d * .1, dy + .05 + d * .1, .19, .28, q % 2 ? [.3, .2, .14] : MØRK); break;
      } }
    return K;
  }

  // ---------- rommenes utseende ----------
  function romStil(pl, r, nr) {
    const kl = pl.kl, tone = PARKETT[Math.floor(hash(pl.i, 7) * PARKETT.length)], maling = MALING[Math.floor(hash(pl.i, 11 + nr * 3) * MALING.length)];
    const S = { gulv: ['parkett', tone], vegg: ['malt', maling], lampe: 1 };
    switch (r.rolle) {
      case 'bad': S.gulv = ['flis', [.7, .75, .78]]; S.vegg = ['flis', [.95, .97, .97]]; break;
      case 'kjøkken': if (hash(pl.i, 5) > .5) S.gulv = ['flis', [.84, .8, .72]]; break;
      case 'kontor': case 'resepsjon': if (kl !== 'lager' && kl !== 'terminal') S.gulv = ['tøy', [.42, .46, .52]]; else S.gulv = ['betong', [.66, .66, .64]]; S.vegg = ['malt', [.93, .93, .91]]; break;
      case 'klasserom': S.gulv = ['betong', [.66, .72, .62]]; S.vegg = ['malt', [.95, .92, .8]]; break;
      case 'sykerom': S.gulv = ['betong', [.74, .8, .78]]; S.vegg = ['malt', [.92, .96, .94]]; break;
      case 'butikk': case 'terminal': S.gulv = ['flis', [.86, .85, .82]]; S.vegg = ['malt', [.95, .95, .93]]; S.lampe = 2; break;
      case 'lager': case 'verksted': case 'lagerhall': case 'hangar': S.gulv = ['betong', [.64, .64, .62]]; S.vegg = ['betong', [.76, .76, .74]]; S.lampe = 2; break;
      case 'garasje': S.gulv = ['betong', [.6, .6, .58]]; S.vegg = ['panel', [.72, .6, .44]]; break;
      // (runde 12) låven og boden: plankevegger og plankegulv (mørkere, slitt)
      case 'låve': case 'bod': S.gulv = ['planke', [.52, .42, .3]]; S.vegg = ['planke', [.7, .54, .38]]; S.lampe = r.rolle === 'låve' ? 2 : 1; break;
      case 'kirke': S.gulv = ['parkett', [.46, .32, .22]]; S.vegg = ['malt', [.95, .93, .87]]; S.lampe = 2; break;
      case 'brakke': S.gulv = ['parkett', [.62, .52, .38]]; S.vegg = ['panel', [.78, .76, .62]]; break;
      case 'kontrollrom': S.gulv = ['betong', [.5, .54, .56]]; S.vegg = ['malt', [.86, .88, .86]]; S.lampe = 2; break;
      case 'drivhus': S.gulv = ['betong', [.5, .46, .4]]; S.vegg = ['malt', [.86, .92, .9]]; break;
      case 'storkjøkken': S.gulv = ['flis', [.8, .78, .72]]; S.vegg = ['malt', [.95, .93, .86]]; break;
      // (runde 15) nye romtyper
      case 'vindfang': S.gulv = ['flis', [.56, .54, .5]]; break;
      case 'vaskerom': case 'melkerom': S.gulv = ['flis', [.7, .72, .72]]; S.vegg = ['flis', [.93, .95, .95]]; break;
      case 'korridor': S.gulv = ['betong', [.72, .74, .7]]; S.vegg = ['malt', [.93, .92, .88]]; S.lampe = 2; break;
      case 'møterom': case 'pauserom': case 'kontorlandskap': case 'arkiv': S.gulv = r.rolle === 'arkiv' ? ['betong', [.62, .62, .6]] : ['tøy', [.42, .46, .52]]; S.vegg = ['malt', [.93, .93, .91]]; break;
      case 'lærerrom': case 'grupperom': S.gulv = ['betong', [.66, .72, .62]]; S.vegg = ['malt', [.95, .92, .8]]; break;
      case 'beboerrom': case 'dagligstue': S.gulv = ['parkett', [.74, .62, .46]]; S.vegg = ['malt', [.95, .92, .84]]; break;
      case 'vaktrom': case 'venterom': case 'behandlingsrom': S.gulv = ['betong', [.74, .8, .78]]; S.vegg = ['malt', [.92, .96, .94]]; S.lampe = 2; break;
      case 'fjøs': S.gulv = ['betong', [.5, .5, .48]]; S.vegg = ['betong', [.86, .85, .8]]; S.lampe = 2; break;
      case 'sag': case 'tørkeloft': S.gulv = ['betong', [.56, .54, .5]]; S.vegg = ['planke', [.7, .56, .4]]; S.lampe = 2; break;
      case 'maskinhall': case 'prosesshall': S.gulv = ['betong', [.6, .61, .6]]; S.vegg = ['betong', [.74, .75, .74]]; S.lampe = 2; break;
      case 'kontrollrom_olje': S.gulv = ['betong', [.5, .54, .56]]; S.vegg = ['malt', [.86, .88, .86]]; S.lampe = 2; break;
      case 'sakristi': S.gulv = ['parkett', [.46, .32, .22]]; S.vegg = ['malt', [.95, .93, .87]]; break;
      case 'gang': if (kl === 'skole') { S.gulv = ['betong', [.66, .72, .62]]; S.vegg = ['malt', [.95, .92, .8]]; } break;
      // (ut8-industri) hallene og bakrommene i industribyggene (Industri.ROMSTIL)
      default: { const st = window.Industri && Industri.romStil(r.rolle); if (st) Object.assign(S, st); }
    }
    if (kl === 'sykehus' && !/^(sykerom|beboerrom|dagligstue|kjøkken|bad)$/.test(r.rolle)) { S.gulv = ['betong', [.74, .8, .78]]; S.vegg = ['malt', [.92, .96, .94]]; }
    if (kl === 'hytte' && r.rolle !== 'bad') S.vegg = ['panel', [.86, .7, .48]];
    return S;
  }

  // Bygger interiøret i P og gir { plan, nett, ytre, funn, trekanter } – nettene er IKKE lagt i scenen (legg() gjør det).
  // yield mellom stegene (navnet på steget, så målingen ser hvilket steg som er lengst); ingenting fra three.js lages før siste steg
  // utenom stoffene, så en jobb som avbrytes, etterlater ingenting.
  function bygg(R, u, P) { return iEtt(byggG(R, u, P)); }
  function* byggG(R, u, P) {
    const terr = (x, y) => (hoyde3d(u.cx + x, u.cy + y, u) - u.h0) * R.EX, D = P.dør;
    // døra må ligge på omrisset (saltakshus tegnes som et rettet rektangel): flytt den til nærmeste kant
    let best = null; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1.4) continue;
      const ex = (b[0] - a[0]) / L, ey = (b[1] - a[1]) / L, w = Math.min(D.w, L * .7), t = Math.max(w / 2 + .1, Math.min(L - w / 2 - .1, (D.x - a[0]) * ex + (D.y - a[1]) * ey)), x = a[0] + ex * t, y = a[1] + ey * t, av = Math.hypot(x - D.x, y - D.y);
      if (!best || av < best.av) best = { av, x, y, ux: ex, uy: ey, w }; }
    if (!best) return null;
    if (!M) yield* stoffeneG();
    yield 'start';
    // planen i biter (Interior.planG), ellers i ett strekk
    // (runde 15) det dataene har om bygget går videre til planen: byggeår, OSM-merker, navn, tetthet, kjede og høyden over havet
    const B = P.bygg, info = { i: B.i, kl: B.kl, h: B.h, dør: best, senger: B.senger, år: B.år, am: B.am, navn: B.navn, industri: B.industri, ind: B.ind, X: B.X, Y: B.Y, tett: B.tett, k: B.k, mt: B.mt,
      moh: P.leir ? undefined : hoyde3d(u.cx + P[0][0], u.cy + P[0][1], u) }, pl = Interior.planG ? yield* Interior.planG(P, info) : Interior.plan(P, info);
    yield 'plan';
    // (28. nov, B2) hus med flere etasjer: byggemodellen (spill/etasjer3d.js) – samme 1. etasje som i 2D, hull der trappene går
    if (window.Etasjer3d && !P.leir) { const sv = yield* Etasjer3d.modellG(R, u, P); if (sv) Etasjer3d.tilpass(pl, P, u, sv); }
    // (18. nov kveld) krokene får planen før den bygges: møbler som er flyttet (spill/mobler-visning.js) tas ut eller settes inn her
    for (const f of window.INTERIOR_PLAN || []) { try { f(pl, P, u); } catch (e) { console.warn('interiør-krok:', e); } }
    yield 'kroker';
    const I = pl.inngang, A = pl.akse;
    let maks = -Infinity, mx = 0, my = 0; for (const [x, y] of P) { maks = Math.max(maks, terr(x, y)); mx += x; my += y; } maks = Math.max(maks, terr(mx / P.length, my / P.length));
    // gulvet ligger over det høyeste terrenget under bygget (ellers stikker bakken opp gjennom gulvet); trappa foran døra er lang nok
    // til at du kan gå opp (høyst 0,6 m stigning per meter), og høyst 3,5 m høy
    const ute0 = terr(I.x + I.nx * 1.5, I.y + I.ny * 1.5); pl.gulv = P.gulvFast !== undefined ? Math.max(P.gulvFast, Math.min(maks + .06, (P.veggTopp || P.gulvFast + 2.6) - 2)) : Math.min(Math.max(maks + .08, D.z0 + .05), ute0 + 3.5);
    // himlingen holder seg under der ytterveggen slutter (ellers stikker rommet ut gjennom taket når gulvet er løftet i en skråning)
    // (runde 15, brukeren: «rar takhøyde – det må være skikkelig») Interior.takhøyde: fast spenn per type (bolig 2,4–2,7, butikk/kontor 3–4,
    // full høyde i haller), aldri over veggtoppen, aldri under 2,2 m; ved saltak rett under veggtoppen. Gulvet senkes heller enn at himlingen
    // kommer under 2,2 m (høyst 0,6 m under det høyeste terrenget).
    { const topp = P.veggTopp !== undefined ? P.veggTopp : P.topp, salt = P.veggTopp !== undefined, luft = salt ? .06 : .35;
      if (topp !== undefined && topp === topp) { const min = (Interior.TAK_MIN || 2.2) + luft; if (topp - pl.gulv < min) pl.gulv = Math.max(Math.min(pl.gulv, topp - min), maks - .6); }
      if (pl.takRegel && Interior.takhøyde) pl.tak = Interior.takhøyde(pl.takRegel, { vegg: topp !== undefined && topp === topp ? topp - pl.gulv : undefined, saltak: salt, stilTak: pl.stilTak, h: P.bygg.h });
      else if (topp !== undefined && topp === topp) pl.tak = Math.max(1.95, Math.min(pl.tak, topp - pl.gulv - .06)); }
    pl.trapp = Math.max(1.5, Math.min(6, (pl.gulv - ute0) / .6)); const ute = terr(I.x + I.nx * pl.trapp, I.y + I.ny * pl.trapp);
    // trapp foran hver av de andre dørene også (bakdør, vareinngang, nødutgang)
    for (const q of pl.innganger || []) { if (q === I) continue; const u0q = terr(q.x + q.nx * 1.5, q.y + q.ny * 1.5); q.trapp = Math.max(1.5, Math.min(6, (pl.gulv - u0q) / .6)); q.ute = terr(q.x + q.nx * q.trapp, q.y + q.ny * q.trapp); }
    const g0 = pl.gulv, tak = pl.tak, kl = pl.kl;
    // nettene: hovednettet i åtte stoffer, og de små for vinduer, skygge, lampelys og dagslys
    const G = STOFFER.map(() => ({ pos: [], kol: [], uv: [] })), V = { pos: [], uv: [] }, SK = { pos: [], uv: [] }, LA = { pos: [], uv: [] }, DA = { pos: [], uv: [] }, YT = { pos: [], uv: [] };
    const tri = (g, a, b, c, fa, fb, fc, ta, tb, tc) => { g.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); if (g.kol) g.kol.push(fa[0], fa[1], fa[2], fb[0], fb[1], fb[2], fc[0], fc[1], fc[2]); g.uv.push(ta[0], ta[1], tb[0], tb[1], tc[0], tc[1]); };
    // firkant: f er én farge eller fire (en per hjørne), t er fire uv-par
    const fk = (g, a, b, c, d, f, t) => { const F = f && f.length === 4 && f[0].length ? f : [f, f, f, f]; tri(g, a, b, c, F[0], F[1], F[2], t[0], t[1], t[2]); tri(g, a, c, d, F[0], F[2], F[3], t[0], t[2], t[3]); };
    const UV0 = [[0, 0], [1, 0], [1, 1], [0, 1]], mørk = (f, v) => [f[0] * v, f[1] * v, f[2] * v];
    // firkant med én farge (f ganget med sk) som to trekanter – det fk(g, a, b, c, d, mørk(f, sk), uv) gjorde, uten tabeller
    const firkant = (g, x1, y1, z1, x2, y2, z2, x3, y3, z3, x4, y4, z4, f, sk, u1, v1, u2, v2, u3, v3, u4, v4) => { const r = f[0] * sk, gr = f[1] * sk, b = f[2] * sk;
      g.pos.push(x1, y1, z1, x2, y2, z2, x3, y3, z3, x1, y1, z1, x3, y3, z3, x4, y4, z4); g.kol.push(r, gr, b, r, gr, b, r, gr, b, r, gr, b, r, gr, b, r, gr, b); g.uv.push(u1, v1, u2, v2, u3, v3, u1, v1, u3, v3, u4, v4); };
    // en kasse i møbelets akser: midt (x, y), retning a, sidene litt mørkere enn toppen
    const kasse = (x, y, a, [x0, x1, y0, y1, z0, z1, f, st = 'glatt', rund = false]) => {
      // hvitmalt tre har ingen synlige årer
      if (st === 'tre' && f[0] > .84 && f[2] > .84) st = 'malt';
      const c = Math.cos(a), s = Math.sin(a), g = G[NR[st]], m = METER[st];
      if (rund) { const p = (lx, ly, z) => [x + lx * c - ly * s, y + lx * s + ly * c, g0 + z], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, n = 8, T = p(cx, cy, z1);
        for (let i = 0; i < n; i++) { const v0 = i / n * 6.2832, v1 = (i + 1) / n * 6.2832, a0 = [cx + Math.cos(v0) * rx, cy + Math.sin(v0) * ry], a1 = [cx + Math.cos(v1) * rx, cy + Math.sin(v1) * ry], sk = .78 + .2 * Math.abs(Math.cos(v0 + .6));
          fk(g, p(a0[0], a0[1], z0), p(a1[0], a1[1], z0), p(a1[0], a1[1], z1), p(a0[0], a0[1], z1), mørk(f, sk), UV0); tri(g, T, p(a0[0], a0[1], z1), p(a1[0], a1[1], z1), f, f, f, [.5, .5], [0, 0], [1, 0]); } return; }
      // (20. nov natt, søppeltømming) kassen uten mellomtabeller: de samme tallene i samme rekkefølge som p/flate/fk/tri ga før
      // (hjørnene A = (x0, y0), B = (x1, y0), C = (x1, y1), D = (x0, y1); zA nede, zB oppe; fargen = mørk(f, sk), uv = mål / m)
      const ax = x + x0 * c - y0 * s, ay = y + x0 * s + y0 * c, bx = x + x1 * c - y0 * s, by = y + x1 * s + y0 * c, cx = x + x1 * c - y1 * s, cy = y + x1 * s + y1 * c,
        dx = x + x0 * c - y1 * s, dy = y + x0 * s + y1 * c, zA = g0 + z0, zB = g0 + z1, X0 = x0 / m, X1 = x1 / m, Y0 = y0 / m, Y1 = y1 / m, Z0 = z0 / m, Z1 = z1 / m;
      firkant(g, ax, ay, zB, bx, by, zB, cx, cy, zB, dx, dy, zB, f, 1, X0, Y0, X1, Y0, X1, Y1, X0, Y1);
      firkant(g, ax, ay, zA, bx, by, zA, bx, by, zB, ax, ay, zB, f, .8, X0, Z0, X1, Z0, X1, Z1, X0, Z1);
      firkant(g, bx, by, zA, cx, cy, zA, cx, cy, zB, bx, by, zB, f, .9, Y0, Z0, Y1, Z0, Y1, Z1, Y0, Z1);
      firkant(g, cx, cy, zA, dx, dy, zA, dx, dy, zB, cx, cy, zB, f, .86, X1, Z0, X0, Z0, X0, Z1, X1, Z1);
      firkant(g, dx, dy, zA, ax, ay, zA, ax, ay, zB, dx, dy, zB, f, .93, Y1, Z0, Y0, Z0, Y0, Z1, Y1, Z1);
      if (z0 > .3) firkant(g, ax, ay, zA, bx, by, zA, cx, cy, zA, dx, dy, zA, f, .6, X0, Y0, X1, Y0, X1, Y1, X0, Y1);
    };
    // en skygge på gulvet: myk firkant rundt et fotavtrykk (midt, retning, halve mål)
    const blob = (x, y, a, hb, hd, z = .012) => { const c = Math.cos(a), s = Math.sin(a), p = (lx, ly) => [x + lx * c - ly * s, y + lx * s + ly * c, g0 + z];
      fk(SK, p(-hb, -hd), p(hb, -hd), p(hb, hd), p(-hb, hd), null, [[.52, .02], [.98, .02], [.98, .98], [.52, .98]]); };
    // en lysflekk på gulvet (lampe eller dagslys)
    const flekk = (g, x, y, a, hb, hd, z) => { const c = Math.cos(a), s = Math.sin(a), p = (lx, ly) => [x + lx * c - ly * s, y + lx * s + ly * c, g0 + z]; fk(g, p(-hb, -hd), p(hb, -hd), p(hb, hd), p(-hb, hd), null, UV0); };
    // rommet på et sted, og rommenes stil
    const romVed = (x, y) => { const pu = x * A.ux + y * A.uy, pv = x * A.vx + y * A.vy; return pl.rom.find(r => pu >= r.u0 && pu <= r.u1 && pv >= r.v0 && pv <= r.v1) || pl.rom[0]; };
    const stiler = new Map(pl.rom.map((r, n) => [r, romStil(pl, r, n)])), stilVed = (x, y) => stiler.get(romVed(x, y));
    // en veggflate fra A til B (sett fra rommet): mønster i meter, mørkere nede og i hjørnene, gulvlist
    const veggflate = (ax, ay, bx, by, z0, z1, [st, f], hjA, hjB, list) => {
      const L = Math.hypot(bx - ax, by - ay); if (L < .02 || z1 - z0 < .02) return; const m = METER[st], g = G[NR[st]], ex = (bx - ax) / L, ey = (by - ay) / L, T = [0];
      if (hjA && L > .9) T.push(.4); if (hjB && L > .9) T.push(L - .4); T.push(L);
      for (let i = 0; i < T.length - 1; i++) { const t0 = T[i], t1 = T[i + 1], k0 = hjA && t0 === 0 ? .7 : 1, k1 = hjB && t1 === L ? .7 : 1, ned = z0 < .1 ? .8 : .95, opp = z1 > tak - .1 ? .92 : 1;
        fk(g, [ax + ex * t0, ay + ey * t0, g0 + z0], [ax + ex * t1, ay + ey * t1, g0 + z0], [ax + ex * t1, ay + ey * t1, g0 + z1], [ax + ex * t0, ay + ey * t0, g0 + z1],
          [mørk(f, ned * k0), mørk(f, ned * k1), mørk(f, opp * k1), mørk(f, opp * k0)], [[t0 / m, z0 / m], [t1 / m, z0 / m], [t1 / m, z1 / m], [t0 / m, z1 / m]]); }
      if (list && z0 < .01) { const nx = -ey * .012, ny = ex * .012, w = st === 'panel' || st === 'betong' ? null : HVIT;
        if (w) fk(G[0], [ax + nx, ay + ny, g0], [bx + nx, by + ny, g0], [bx + nx, by + ny, g0 + .08], [ax + nx, ay + ny, g0 + .08], w, UV0); }
    };
    // skygge langs en vegg: stripe 0,4 m ut på gulvet (n = retningen inn i rommet)
    const veggskygge = (ax, ay, bx, by, nx, ny) => fk(SK, [ax, ay, g0 + .01], [bx, by, g0 + .01], [bx + nx * .4, by + ny * .4, g0 + .01], [ax + nx * .4, ay + ny * .4, g0 + .01], null, [[.02, .1], [.02, .9], [.48, .9], [.48, .1]]);

    // gulvet per rom: omrisset klippet mot rommets firkant (i byggets akser)
    const Puv = P.map(([x, y]) => [x * A.ux + y * A.uy, x * A.vx + y * A.vy]);
    const klipp = (S, akse, grense, større) => { const ut = [], inne = p => større ? p[akse] >= grense : p[akse] <= grense;
      for (let i = 0; i < S.length; i++) { const a = S[i], b = S[(i + 1) % S.length], ia = inne(a), ib = inne(b);
        if (ia) ut.push(a); if (ia !== ib) { const t = (grense - a[akse]) / (b[akse] - a[akse]); ut.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return ut; };
    // (B2) trapphull i gulvet (trappa ned til kjelleren): rommets gulv deles rundt hullet (Etasjer.hull)
    const gulvHull = pl.hullUV && pl.hullUV.gulv.length && window.Etasjer ? pl.hullUV.gulv : null;
    for (const r of pl.rom) { yield 'gulv'; const S0 = klipp(klipp(klipp(klipp(Puv, 0, r.u0, true), 0, r.u1, false), 1, r.v0, true), 1, r.v1, false); if (S0.length < 3) continue;
     for (const S of gulvHull ? Etasjer.hull(S0, gulvHull) : [S0]) { if (S.length < 3) continue;
      const [st, f] = stiler.get(r).gulv, g = G[NR[st]], m = METER[st] * (st === 'flis' && (r.rolle === 'butikk' || r.rolle === 'terminal') ? 1.6 : 1); let T;
      try { T = THREE.ShapeUtils.triangulateShape(S.map(p => new THREE.Vector2(p[0], p[1])), []); } catch (e) { continue; }
      const xy = p => [p[0] * A.ux + p[1] * A.vx, p[0] * A.uy + p[1] * A.vy, g0];
      for (const [a, b, c] of T) tri(g, xy(S[a]), xy(S[b]), xy(S[c]), f, f, f, [S[a][0] / m, S[a][1] / m], [S[b][0] / m, S[b][1] / m], [S[c][0] / m, S[c][1] / m]); } }
    // himlingen (B2: med hull der trappa går opp – omrisset deles rundt hullet i byggets akser)
    { const g = G[kl === 'låve' || kl === 'uthus' ? NR.planke : NR.malt], f = kl === 'låve' || kl === 'uthus' ? [.5, .4, .3] : [.96, .96, .94];
      const deler = pl.hullUV && pl.hullUV.tak.length && window.Etasjer ? Etasjer.hull(Puv, pl.hullUV.tak).map(S => S.map(q => [q[0] * A.ux + q[1] * A.vx, q[0] * A.uy + q[1] * A.vy])) : [P];
      for (const Q of deler) { let T; try { T = THREE.ShapeUtils.triangulateShape(Q.map(p => new THREE.Vector2(p[0], p[1])), []); } catch (e) { continue; }
        for (const [a, b, c] of T) tri(g, [Q[a][0], Q[a][1], g0 + tak], [Q[c][0], Q[c][1], g0 + tak], [Q[b][0], Q[b][1], g0 + tak], f, f, f, [Q[a][0] / 2, Q[a][1] / 2], [Q[c][0] / 2, Q[c][1] / 2], [Q[b][0] / 2, Q[b][1] / 2]); } }

    // ytterveggenes innside (3 cm innenfor veggen), delt der skilleveggene møter dem, med åpning ved inngangen og vinduer
    const dørH = Math.min(tak - .1, Math.max(2, D.hh || 2.1)), ender = pl.vegger.flatMap(v => [[v.ax, v.ay], [v.bx, v.by]]), dagslys = kl !== 'låve';
    yield 'himling';
    for (let i = 0; i < P.length; i++) { yield 'yttervegg'; const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) continue;
      const ex = (b[0] - a[0]) / L, ey = (b[1] - a[1]) / L, nx = -ey, ny = ex, pt = (t, inn) => [a[0] + ex * t + nx * inn, a[1] + ey * t + ny * inn];
      // taklist langs ytterveggene i boliger, kontorer og hytter (gir rommene en avslutning mot taket)
      if (/^(hus|leil|kontor|hytte|skole|sykehus)$/.test(kl) && L > .6) { const tm = pt(L / 2, .055); kasse(tm[0], tm[1], Math.atan2(ey, ex), [-L / 2 + .03, L / 2 - .03, -.025, .025, tak - .07, tak - .002, [.96, .96, .94]]); }
      // (runde 15) dørene på denne veggen: hovedinngangen og de andre (bakdør, vareinngang, nødutgang)
      const HD = []; for (const q of pl.innganger || [I]) { const td = (q.x - a[0]) * ex + (q.y - a[1]) * ey, avD = Math.abs((q.x - a[0]) * ey - (q.y - a[1]) * ex);
        if (avD < .05 && td > 0 && td < L && Math.abs(ex * q.ux + ey * q.uy) > .99) HD.push({ q, td, p0: Math.max(0, td - q.w / 2), q0: Math.min(L, td + q.w / 2) }); }
      const T = [0, L]; for (const h of ender) { const t = (h[0] - a[0]) * ex + (h[1] - a[1]) * ey, av = Math.abs((h[0] - a[0]) * ey - (h[1] - a[1]) * ex); if (av < .25 && t > .3 && t < L - .3) T.push(t); }
      for (const h of HD) T.push(h.p0, h.q0);
      // vinduene på denne veggen (EKTE HULL: ytterveggen tegnes ikke innenfra mens du er inne, så du ser ut – se oppdater())
      const kirke = kl === 'kirke', butikk = kl === 'butikk' || kl === 'terminal', vz0 = kirke ? 1.2 : butikk ? .5 : P.leir ? .9 : pl.vinduNed || .9,
        // (runde 15) vinduene etter stilen: eldre smale, nyere bredere, moderne store og lave (pl.vindu, pl.vinduNed fra Interior.STILER)
        vz1 = Math.min(tak - .25, kirke ? 4.5 : butikk ? 2.6 : pl.stil === 'moderne' && !P.leir ? 2.3 : 2.1), bw = butikk ? 2 : P.leir ? 1.1 : pl.vindu || 1.1, vinduer = [];
      if (!UTEN_VINDU[kl] && L >= 2.6) { const n = Math.max(1, Math.floor(L / 3.2));
        for (let j = 0; j < n; j++) { const t = L * (j + .5) / n; if (HD.some(h => Math.abs(t - h.td) < h.q.w / 2 + bw / 2 + .35)) continue;
          const X = a[0] + ex * t, Y = a[1] + ey * t; if (ender.some(h => Math.hypot(h[0] - X, h[1] - Y) < bw / 2 + .3)) continue; vinduer.push(t); T.push(t - bw / 2, t + bw / 2); } }
      T.sort((x, y) => x - y);
      for (let k = 0; k < T.length - 1; k++) { const t0 = T[k], t1 = T[k + 1]; if (t1 - t0 < .03) continue; const A0 = pt(t0, .03), B0 = pt(t1, .03), mid = pt((t0 + t1) / 2, .4), S = stilVed(mid[0], mid[1]), iDør = HD.some(h => t0 >= h.p0 - .01 && t1 <= h.q0 + .01);
        const iVindu = vinduer.some(t => t0 >= t - bw / 2 - .01 && t1 <= t + bw / 2 + .01), vkant = t => vinduer.some(v => Math.abs(t - (v - bw / 2)) < .01 || Math.abs(t - (v + bw / 2)) < .01);
        const hj0 = !HD.some(h => Math.abs(t0 - h.q0) < .01) && !vkant(t0), hj1 = !HD.some(h => Math.abs(t1 - h.p0) < .01) && !vkant(t1);
        if (iDør) veggflate(A0[0], A0[1], B0[0], B0[1], dørH, tak, S.vegg, false, false, false);
        else if (iVindu) { veggflate(A0[0], A0[1], B0[0], B0[1], 0, vz0, S.vegg, false, false, true); veggflate(A0[0], A0[1], B0[0], B0[1], vz1, tak, S.vegg, false, false, false); veggskygge(A0[0], A0[1], B0[0], B0[1], nx, ny); }
        else { veggflate(A0[0], A0[1], B0[0], B0[1], 0, tak, S.vegg, hj0, hj1, true); veggskygge(A0[0], A0[1], B0[0], B0[1], nx, ny); } }
      for (const { q: Iq, td, p0, q0 } of HD) { const hoved = Iq === I;
        // døråpningen: dagen utenfor (innenfra), en mørk åpning og et åpent dørblad (utenfra), karm rundt
        // (den mørke åpningen ligger i et eget lite nett som bare vises når du står utenfor – innenfra ser du ut gjennom døra)
        const y0 = pt(p0, -.07), y1 = pt(q0, -.07); fk(YT, [y0[0], y0[1], g0], [y1[0], y1[1], g0], [y1[0], y1[1], g0 + dørH], [y0[0], y0[1], g0 + dørH], null, UV0);
        const va = Math.atan2(ey, ex);
        for (const t of [p0, q0]) { const c = pt(t, .0); kasse(c[0], c[1], va, [-.05, .05, -.1, .1, 0, dørH, HVIT, 'tre']); } { const c = pt(td, 0); kasse(c[0], c[1], va, [-Iq.w / 2, Iq.w / 2, -.1, .1, dørH, dørH + .08, HVIT, 'tre']); }
        if (Iq.w < 2.4) { const h = pt(p0 + .05, .06), bw = Math.min(1, Iq.w) - .1; kasse(h[0], h[1], va + 1.75, [0, bw, -.022, .022, .01, dørH - .03, [.86, .84, .78], 'tre']); kasse(h[0], h[1], va + 1.75, [bw - .13, bw - .03, -.06, .06, 1, 1.03, STÅL]);
          const hu = pt(q0 - .05, -.09); const zu = hoved ? D.z0 - g0 : Math.min(0, (Iq.ute !== undefined ? Iq.ute : g0) - g0); kasse(hu[0], hu[1], va + Math.PI - 1.9, [0, bw, -.022, .022, zu, zu + dørH - .03, Iq.type === 'nød' ? [.75, .75, .72] : [.5, .36, .24], 'tre']); }
        // dørmatte
        const dm = pt(td, .55); if (hoved || Iq.type === 'bak') kasse(dm[0], dm[1], va, [-.4, .4, -.25, .25, .003, .02, [.3, .26, .2], 'tøy']);
        // nødutgangen: grønt skilt over døra
        if (Iq.type === 'nød') { const sk = pt(td, .05); kasse(sk[0], sk[1], va, [-.22, .22, -.02, .02, dørH + .12, dørH + .3, [.1, .7, .3], 'glatt']); }
        if (hoved && !P.leir && /^(hus|leil|hytte)$/.test(kl)) { const sk = pt(td + I.w / 2 + .25, .28); for (const dx of [-.07, .07]) kasse(sk[0], sk[1], va + hash(pl.i, 61) * .5, [dx - .05, dx + .05, -.13, .13, 0, .09, hash(pl.i, 62) > .5 ? [.25, .17, .12] : MØRK]);
          if (hash(pl.i, 63) < .6) { const vk = pt(td - I.w / 2 - .3, .3); kasse(vk[0], vk[1], va, [-.2, .2, -.1, .1, 0, .3, TØY[Math.floor(hash(pl.i, 64) * TØY.length)], 'tøy']); kasse(vk[0], vk[1], va, [-.12, .12, -.02, .02, .3, .42, MØRK]); } }
      }
      const z0 = vz0, z1 = vz1;
      for (const t of vinduer) { yield 'vindu';
        // glasset: en svak, lys hinne (ingen bilde – du ser det som faktisk er utenfor)
        const w0 = pt(t - bw / 2, .02), w1 = pt(t + bw / 2, .02);
        fk(V, [w0[0], w0[1], g0 + z0], [w1[0], w1[1], g0 + z0], [w1[0], w1[1], g0 + z1], [w0[0], w0[1], g0 + z1], null, UV0);
        // karm, sprosser og vinduspost
        const va = Math.atan2(ey, ex), c = pt(t, .06), kb = bw / 2;
        for (const [x0, x1, q0z, q1z] of [[-kb - .06, kb + .06, z0 - .06, z0], [-kb - .06, kb + .06, z1, z1 + .06], [-kb - .06, -kb, z0, z1], [kb, kb + .06, z0, z1], [-.02, .02, z0, z1]]) kasse(c[0], c[1], va, [x0, x1, -.015, .02, q0z, q1z, HVIT, 'tre']);
        if (!butikk && !kirke) kasse(c[0], c[1], va, [-kb, kb, -.015, .02, (z0 + z1) / 2 - .015, (z0 + z1) / 2 + .015, HVIT, 'tre']);
        kasse(c[0], c[1], va, [-kb - .1, kb + .1, -.02, .14, z0 - .09, z0 - .06, HVIT, 'tre']);
        // gardiner i boliger og kontorer, i rommets farge
        const S = stilVed(pt(t, .5)[0], pt(t, .5)[1]), rolle = romVed(pt(t, .5)[0], pt(t, .5)[1]).rolle;
        if (!butikk && !kirke && rolle !== 'bad' && S.vegg[0] === 'malt' && kl !== 'skole' && kl !== 'sykehus') { const gf = TØY[Math.floor(hash(pl.i, 91 + pl.rom.indexOf(romVed(pt(t, .5)[0], pt(t, .5)[1]))) * TØY.length)].map(v => Math.min(1, v * 1.25 + .1)), gc = pt(t, .1);
          for (const sx of [-1, 1]) for (let q = 0; q < 3; q++) kasse(gc[0], gc[1], va, [sx * (kb + .16) - (sx > 0 ? .1 * (q + 1) : -.1 * q), sx * (kb + .16) - (sx > 0 ? .1 * q : -.1 * (q + 1)), q % 2 ? .0 : .025, q % 2 ? .03 : .055, z0 - .25, z1 + .14, mørk(gf, q % 2 ? .9 : 1), 'tøy']);
          kasse(gc[0], gc[1], va, [-kb - .3, kb + .3, .02, .045, z1 + .14, z1 + .165, MØRK]); }
        // radiator under vinduet i boliger, kontorer, skoler og sykehus (ikke på badet)
        if (z0 >= .8 && !butikk && !kirke && rolle !== 'bad' && /^(hus|leil|kontor|skole|sykehus|hytte)$/.test(kl)) { const rc = pt(t, .1), rb = Math.min(kb * .85, .5);
          kasse(rc[0], rc[1], va, [-rb, rb, -.03, .04, .14, z0 - .2, [.93, .93, .91]]); for (let q = -rb + .06; q < rb; q += .09) kasse(rc[0], rc[1], va, [q, q + .02, .04, .05, .16, z0 - .22, [.78, .78, .77]]); }
        if (dagslys) { const dc = pt(t, 1.05); flekk(DA, dc[0], dc[1], va, bw / 2 + .5, 1.15, .022); }
      }
    }
    // skilleveggene: 10 cm tykke, hver side i sitt roms farge, og bilder på noen av dem
    for (const [vn, v] of pl.vegger.entries()) { yield 'skillevegg'; const L = Math.hypot(v.bx - v.ax, v.by - v.ay); if (L < .05) continue; const ex = (v.bx - v.ax) / L, ey = (v.by - v.ay) / L, nx = -ey, ny = ex, va = Math.atan2(ey, ex);
      for (const s of [1, -1]) { const ox = nx * .05 * s, oy = ny * .05 * s, mid = [(v.ax + v.bx) / 2 + nx * .4 * s, (v.ay + v.by) / 2 + ny * .4 * s], S = stilVed(mid[0], mid[1]);
        const fri = e => !pl.dører.some(d => Math.hypot(d[0] - e[0], d[1] - e[1]) < d[4] / 2 + .2);
        veggflate(v.ax + ox, v.ay + oy, v.bx + ox, v.by + oy, 0, tak, S.vegg, fri([v.ax, v.ay]), fri([v.bx, v.by]), true); veggskygge(v.ax + ox, v.ay + oy, v.bx + ox, v.by + oy, nx * s, ny * s);
        // bilde: ramme og motiv, midt på veggen
        if (L > 1.7 && S.vegg[0] === 'malt' && hash(pl.i, vn * 7 + (s > 0 ? 1 : 2)) < .6) { const bw = .5 + hash(pl.i, vn * 13 + s) * .45, bh = .4 + hash(pl.i, vn * 17 + s) * .35, c = [(v.ax + v.bx) / 2 + nx * .052 * s, (v.ay + v.by) / 2 + ny * .052 * s], a2 = s > 0 ? va : va + Math.PI, m1 = TØY[Math.floor(hash(pl.i, vn * 23 + s) * TØY.length)], m2 = TØY[Math.floor(hash(pl.i, vn * 29 + s) * TØY.length)];
          kasse(c[0], c[1], a2, [-bw / 2 - .03, bw / 2 + .03, 0, .02, 1.5 - bh / 2 - .03, 1.5 + bh / 2 + .03, hash(pl.i, vn) > .5 ? MØRK : LYST_TRE, 'tre']); kasse(c[0], c[1], a2, [-bw / 2, bw / 2, .02, .026, 1.5 - bh / 2, 1.5 + bh / 2, [.94, .93, .9]]);
          kasse(c[0], c[1], a2, [-bw / 2 + .05, bw / 2 - .05, .026, .03, 1.5 - bh / 2 + .05, 1.5 + bh * .05, m1]); kasse(c[0], c[1], a2, [-bw / 2 + .05, bw / 2 - .05, .026, .03, 1.5 + bh * .05, 1.5 + bh / 2 - .05, mørk(m2, 1.2)]);
          kasse(c[0], c[1], a2, [bw * .05, bw * .3, .03, .033, 1.5 + bh * .12, 1.5 + bh * .32, [.95, .85, .5]]); } }
      // endene
      for (const [x, y, s] of [[v.ax, v.ay, -1], [v.bx, v.by, 1]]) { const f = stilVed(x + ex * .3 * s, y + ey * .3 * s).vegg[1];
        fk(G[NR.malt], [x - nx * .05, y - ny * .05, g0], [x + nx * .05, y + ny * .05, g0], [x + nx * .05, y + ny * .05, g0 + tak], [x - nx * .05, y - ny * .05, g0 + tak], mørk(f, .85), UV0); }
    }
    // døråpningene mellom rommene: overstykke opp til taket, karm, og et dørblad som står åpent
    for (const [dn, d] of pl.dører.entries()) { yield 'dør'; const [x, y, ex, ey, w] = d, va = Math.atan2(ey, ex), nx = -ey, ny = ex, H = Math.min(2.05, tak - .15);
      for (const s of [1, -1]) { const S = stilVed(x + nx * .4 * s, y + ny * .4 * s); veggflate(x - ex * w / 2 + nx * .05 * s, y - ey * w / 2 + ny * .05 * s, x + ex * w / 2 + nx * .05 * s, y + ey * w / 2 + ny * .05 * s, H, tak, S.vegg, false, false, false); }
      fk(G[0], [x - ex * w / 2 - nx * .05, y - ey * w / 2 - ny * .05, g0 + H], [x + ex * w / 2 - nx * .05, y + ey * w / 2 - ny * .05, g0 + H], [x + ex * w / 2 + nx * .05, y + ey * w / 2 + ny * .05, g0 + H], [x - ex * w / 2 + nx * .05, y - ey * w / 2 + ny * .05, g0 + H], [.7, .7, .68], UV0);
      if (w > 1.4 || kl === 'låve' || kl === 'uthus') continue;
      for (const s of [-1, 1]) kasse(x + ex * s * (w / 2 - .02), y + ey * s * (w / 2 - .02), va, [-.03, .03, -.07, .07, 0, H, HVIT, 'tre']); kasse(x, y, va, [-w / 2, w / 2, -.07, .07, H - .05, H, HVIT, 'tre']);
      // terskel og dørblad (hengslet i den ene karmen, står åpent ca. 100° inn i det ene rommet)
      kasse(x, y, va, [-w / 2, w / 2, -.06, .06, 0, .015, LYST_TRE, 'tre']);
      const s = hash(pl.i, dn * 5 + 1) > .5 ? 1 : -1, t = hash(pl.i, dn * 5 + 2) > .5 ? 1 : -1, hx = x + ex * s * (w / 2 - .06) + nx * .06 * t, hy = y + ey * s * (w / 2 - .06) + ny * .06 * t, åpen = va + (s > 0 ? Math.PI : 0) + t * s * -1.8, bw = w - .14, df = hash(pl.i, 3) > .5 ? [.95, .95, .93] : [.8, .66, .46];
      kasse(hx, hy, åpen, [0, bw, -.02, .02, .012, H - .06, df, 'tre']); kasse(hx, hy, åpen, [.08, bw - .08, -.024, .024, .2, H * .45, mørk(df, .95), 'tre']); kasse(hx, hy, åpen, [.08, bw - .08, -.024, .024, H * .5, H - .25, mørk(df, .95), 'tre']);
      kasse(hx, hy, åpen, [bw - .14, bw - .04, -.06, .06, 1, 1.025, STÅL]);
    }
    // trapp foran døra når gulvet ligger over bakken: trinn på ca. 18 cm, så langt ut som trappa går
    // (runde 15) trapp foran alle dørene
    for (const [I, uteQ, trappQ] of [[pl.inngang, ute, pl.trapp], ...(pl.innganger || []).filter(q => q !== pl.inngang && q.ute !== undefined).map(q => [q, q.ute, q.trapp])]) if (pl.gulv - uteQ > .12) { const n = Math.max(1, Math.round((pl.gulv - uteQ) / .18)), a = Math.atan2(I.uy, I.ux), dl = trappQ / n;
      for (let j = 0; j < n; j++) kasse(I.x + I.nx * dl * (j + .5), I.y + I.ny * dl * (j + .5), a, [-I.w / 2 - .15, I.w / 2 + .15, -dl / 2, dl / 2, uteQ - g0 - .4, (uteQ - g0) + (pl.gulv - uteQ) * (1 - (j + .5) / n), [.62, .62, .6], 'betong']); }
    // møblene, med skygge under og teppe under salongbordet
    // (runde 12) høyballene og traktoren i låven tegnes avrundet av spill/lave3d.js (Lave3d.tegner) – her bare skyggen under dem
    const låvenTegner = !!(window.Lave3d && Lave3d.tegner && Lave3d.slag(pl) === 'låve');
    // (ut9-mobler3) leirens bygg: tingene fra tinglageret på hyllene; et åpnet skap (window.MØBEL_ÅPEN = { i, type, k, fyll }) står åpent
    const leirV = P.leir ? leirVarer(P) : null, ÅP = window.MØBEL_ÅPEN && P.bygg && window.MØBEL_ÅPEN.i === P.bygg.i ? window.MØBEL_ÅPEN : null, telÅ = {};
    for (const m of pl.møbler) { if (leirV) { m.fyll = leirV.fyll; m.kat = leirV.kat; } if (!m.flyttet) { const k2 = telÅ[m.type] = (telÅ[m.type] || 0) + 1; m.åpen = !!ÅP && m.type === ÅP.type && k2 - 1 === ÅP.k; if (m.åpen) { m.innFyll = ÅP.fyll; m.innKat = ÅP.kat || null; } } }
    for (const m of pl.møbler) { yield 'møbel'; if (låvenTegner && Lave3d.tegner[m.type]) { blob(m.x, m.y, m.a, m.b / 2 + .22, m.d / 2 + .22); continue; } let nK = 0; for (const K of deler(m)) { kasse(m.x, m.y, m.a, K); if (++nK % 48 === 0) yield 'møbeldel'; }
      if (m.h > .15 && m.type !== 'tavle' && m.type !== 'knagger' && !(Interior.VEGGHENGT && Interior.VEGGHENGT[m.type])) blob(m.x, m.y, m.a, m.b / 2 + .22, m.d / 2 + .22);
      if (m.type === 'salongbord') { const tf = TØY[Math.floor(hash(pl.i, 41) * TØY.length)], tw = Math.min(1.1, m.b / 2 + .5), td2 = .8;
        kasse(m.x, m.y, m.a, [-tw, tw, -td2, td2, .004, .014, tf, 'tøy']); kasse(m.x, m.y, m.a, [-tw + .12, tw - .12, -td2 + .12, td2 - .12, .014, .017, mørk(tf, 1.25), 'tøy']); } }
    // FORLATT (17. nov): spor etter at folk dro – ark og esker på gulvet og en mørk flekk her og der. Fast per bygg og rom; ikke i leiren din.
    if (!P.leir) for (const [n, r] of pl.rom.entries()) { yield 'forlatt'; if (r.andel < .6 || r.areal < 5) continue; const rh = q => hash(pl.i, 700 + n * 17 + q);
      const punkt = q => { for (let f = 0; f < 6; f++) { const pu = r.u0 + .5 + rh(q * 7 + f) * Math.max(.1, r.u1 - r.u0 - 1), pv = r.v0 + .5 + rh(q * 7 + f + 3) * Math.max(.1, r.v1 - r.v0 - 1), x = pu * A.ux + pv * A.vx, y = pu * A.uy + pv * A.vy; if (Interior.inni(P, x, y) && Interior.avstKant(P, x, y) > .4 && !Interior.blokkert(pl, x, y)) return [x, y]; } return null; };
      const papir = /kontor|klasserom|stue|gang|resepsjon|butikk/.test(r.rolle) ? 2 + Math.floor(rh(1) * 4) : rh(1) < .4 ? 1 : 0;
      for (let q = 0; q < papir; q++) { const p = punkt(q); if (p) kasse(p[0], p[1], rh(40 + q) * 6.28, [-.105, .105, -.15, .15, .003, .006, [.93, .92, .88]]); }
      if (rh(2) < .5) { const p = punkt(11); if (p) blob(p[0], p[1], rh(3) * 6.28, .5 + rh(4) * .6, .35 + rh(5) * .5, .008); }
      const esker = /stue|soverom|bod|lager|kontor|garasje|verksted/.test(r.rolle) ? Math.floor(rh(6) * 3) : 0;
      for (let q = 0; q < esker; q++) { const p = punkt(20 + q); if (!p) continue; const e = .2 + rh(60 + q) * .15, v = rh(50 + q) * 6.28; kasse(p[0], p[1], v, [-e, e, -e * .8, e * .8, 0, e * 1.3, [.66, .52, .36], 'tøy']); kasse(p[0], p[1], v, [-e, e, -.025, .025, e * 1.3, e * 1.3 + .004, [.82, .72, .52]]); blob(p[0], p[1], v, e + .12, e * .8 + .12); } }
    // (R18-F) FORLATTE STEDER: spor som forteller hva som skjedde i huset (karantenelapp, barnetegning, koffert, planker, seng i stua,
    // tomme skap, kalender, brev …) og lappen du kan lese – spill/spor-visning.js; planen får pl.spor
    if (!P.leir && window.SporSpill && SporSpill.inne) yield* SporSpill.inne({ pl, P, kasse, blob, tak, dørH });
    // takbjelker i hytter, låver og uthus (rom som er hele firkanter)
    if (/^(hytte|låve|uthus)$/.test(kl)) for (const r of pl.rom) { if (r.andel < .97) continue; const lv = r.v1 - r.v0, vb = Math.atan2(A.vy, A.vx);
      for (let pu = r.u0 + .8; pu < r.u1 - .4; pu += 1.5) { const pv = (r.v0 + r.v1) / 2; kasse(pu * A.ux + pv * A.vx, pu * A.uy + pv * A.vy, vb, [-lv / 2 + .04, lv / 2 - .04, -.06, .06, tak - .17, tak - .005, [.36, .26, .17], 'tre']); } }
    // taklamper: én midt i hvert rom (haller: lysrør i rekker), med varmt lys på gulvet under
    yield 'bjelker';
    for (const r of pl.rom) { yield 'lampe'; if (r.andel < .5) continue; const S = stiler.get(r), lu = r.u1 - r.u0, lv = r.v1 - r.v0, sted = [];
      if (S.lampe === 2) { for (let pu = r.u0 + 3; pu < r.u1 - 1.5; pu += 6) for (let pv = r.v0 + 3; pv < r.v1 - 1.5; pv += 6) sted.push([pu, pv]); if (!sted.length) sted.push([(r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2]); }
      else sted.push([(r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2]);
      for (const [pu, pv] of sted) { const x = pu * A.ux + pv * A.vx, y = pu * A.uy + pv * A.vy; if (!Interior.inni(P, x, y) || Interior.avstKant(P, x, y) < .5) continue;
        // (B2) ingen taklampe over trapphullet
        if (pl.hullUV && pl.hullUV.tak.some(q => pu > q.u0 - .5 && pu < q.u1 + .5 && pv > q.v0 - .5 && pv < q.v1 + .5)) continue; const va = Math.atan2(A.uy, A.ux);
        if (S.lampe === 2) { kasse(x, y, va, [-.75, .75, -.09, .09, tak - .12, tak - .05, [1, 1, .96]]); kasse(x, y, va, [-.8, .8, -.12, .12, tak - .05, tak, STÅL]); flekk(LA, x, y, va, 3.4, 3.4, .024); }
        else if (tak > 2.9) { kasse(x, y, va, [-.012, .012, -.012, .012, tak - .6, tak, MØRK]); kasse(x, y, va, [-.2, .2, -.2, .2, tak - .85, tak - .6, [1, .95, .8], 'glatt', true]); flekk(LA, x, y, va, Math.min(2.4, lu * .55), Math.min(2.4, lv * .55), .024); }
        else { kasse(x, y, va, [-.19, .19, -.19, .19, tak - .09, tak - .01, [1, .97, .86], 'glatt', true]); kasse(x, y, va, [-.21, .21, -.21, .21, tak - .02, tak, STÅL, 'glatt', true]); flekk(LA, x, y, va, Math.min(2.2, lu * .55), Math.min(2.2, lv * .55), .024); } } }

    yield 'sett sammen';
    // sett sammen: hovednettet med en gruppe per stoff (rett i tallrekker – samme tall som før)
    let nPos = 0, nUv = 0; for (const g of G) { nPos += g.pos.length; nUv += g.uv.length; }
    const pos = new Float32Array(nPos), kol = new Float32Array(nPos), uv = new Float32Array(nUv), grupper = [];
    { let o3 = 0, o2 = 0; for (const [n, g] of G.entries()) { if (!g.pos.length) continue; grupper.push([o3 / 3, g.pos.length / 3, n]); pos.set(g.pos, o3); kol.set(g.kol, o3); uv.set(g.uv, o2); o3 += g.pos.length; o2 += g.uv.length; yield 'tallrekker'; } }
    const ST = stoffene(), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(kol, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (const [fra, antall, n] of grupper) geo.addGroup(fra, antall, n);
    yield 'normaler';
    // normalene i biter (normalerG i index.html = three.js sin computeVertexNormals, bit for bit – vakta lys sjekker det)
    if (typeof normalerG === 'function') { for (const v of normalerG(geo)) yield v || 'normaler'; } else geo.computeVertexNormals();
    const nett = [new THREE.Mesh(geo, ST.hoved)]; nett[0].userData.interior = true;
    const lite = (d, mat, orden) => { if (!d.pos.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2)); const m = new THREE.Mesh(g, mat); m.renderOrder = orden; nett.push(m); return m; };
    lite(V, ST.vindu, 0); lite(SK, ST.skygge, 2); lite(LA, ST.lampe, 3); lite(DA, ST.dag, 3); const ytre = lite(YT, ST.åpning, 0) || null;
    // FORSYNINGSKASSA: i hus som kan gjennomsøkes, står en kasse innenfor døra til huset er gjennomsøkt (o.funn skjules da i oppdater()).
    // Kassa er lik i alle hus: én geometri (FUNN_GEO) som deles, flyttet og dreid med nettets plass.
    let funn = null;
    if (!P.leir && window.MODELLER) { const d = FUNN_GEO ? null : [], b3 = (x, y, z, sx, sy, sz, c) => { const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed(); g.translate(x, y, z + sz / 2); const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); d.push(g); }, gr = [.3, .36, .24];
      if (d) { b3(0, 0, 0, .62, .4, .3, gr); b3(0, 0, .3, .66, .44, .05, [.24, .29, .19]); for (const sx of [-.24, .24]) b3(sx, 0, .02, .05, .42, .3, [.18, .2, .15]); b3(0, .205, .12, .22, .01, .1, [.85, .8, .6]); for (const sx of [-.33, .33]) b3(sx, 0, .16, .03, .16, .03, [.12, .12, .12]);
      b3(.5, .1, 0, .2, .2, .22, [.66, .52, .36]); b3(-.48, -.05, 0, .12, .12, .16, [.75, .76, .78]); FUNN_GEO = MODELLER.samle(d); for (const g of d) g.dispose(); }
      const side = hash(pl.i, 77) > .5 ? 1 : -1, fx = I.inn[0] - I.nx * 1.1 + I.ny * side * .9, fy = I.inn[1] - I.ny * 1.1 - I.nx * side * .9, ok = Interior.inni(P, fx, fy) && Interior.avstKant(P, fx, fy) > .35, x = ok ? fx : I.inn[0] - I.nx * .9, y = ok ? fy : I.inn[1] - I.ny * .9;
      if (!STfunn) STfunn = new THREE.MeshLambertMaterial({ vertexColors: true }); funn = new THREE.Mesh(FUNN_GEO, STfunn); funn.userData.delt = true; funn.position.set(x, y, g0); funn.rotation.z = hash(pl.i, 78) * 6.28; nett.push(funn); }
    for (const m of nett) m.userData.kilde = 'interior3d';
    return { plan: pl, nett, ytre, funn, trekanter: (pos.length + V.pos.length + SK.pos.length + LA.pos.length + DA.pos.length) / 9 };
  }
  let skjultId = -1;
  function modellSynlig(R, id) { if (id === skjultId && id < 0) return; for (const m of R.scene.children) if (m.userData && !m.userData.plan && (m.userData.id === skjultId || m.userData.id === id)) m.visible = m.userData.id !== id; skjultId = id; }
  function husSide(R, side) { for (const m of R.husMesh || []) for (const mat of [].concat(m.material)) if (mat && mat.side !== side) { mat.side = side; mat.needsUpdate = true; } }
  let STfunn = null;
  // frigjør nettene i et interiør (kassa deler geometri med de andre – den frigjøres i tøm)
  function kast(o) { for (const m of o.nett) if (!m.userData.delt) m.geometry.dispose(); STAT.kastet++; }
  // legg et ferdig interiør i scenen
  function legg(R, P, o) { for (const m of o.nett) R.scene.add(m); aktive.set(P, o); P.inne = o.plan; }
  // ta interiøret ut av scenen; hvil = la det hvile (ikke frigjort), så det kan settes inn igjen straks når du kommer tilbake
  function fjern(R, P, hvil) { const o = aktive.get(P); if (!o) return; for (const m of o.nett) R.scene.remove(m); delete P.inne; aktive.delete(P);
    if (!hvil) { kast(o); return; }
    hvile.delete(P); hvile.set(P, { o, versjon });
    const maks = typeof VW !== 'undefined' && VW < 900 ? BIT.hvileMobil : BIT.hvile;
    while (hvile.size > maks) { const [eldst, h] = hvile.entries().next().value; hvile.delete(eldst); kast(h.o); } }
  function glemHvile() { for (const [, h] of hvile) kast(h.o); hvile.clear(); }
  function tøm(R) { for (const P of [...aktive.keys()]) fjern(R, P); glemHvile(); jobb = null; if (FUNN_GEO) { FUNN_GEO.dispose(); FUNN_GEO = null; }
    forU = null; if (typeof THREE !== 'undefined') husSide(R, THREE.DoubleSide); if (R.scene) modellSynlig(R, -1); }
  const avstand = (P, x, y) => { let d = Infinity; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; d = Math.min(d, Interior.avstSeg(x, y, a[0], a[1], b[0], b[1])); } return Interior.inni(P, x, y) ? 0 : d; };

  // LEIRENS EGNE BYGG (16. nov: «alle bygg skal ha interiør» gjelder også leiren): brakka, kontrollrommet, sykestua, kjøkkenet,
  // verkstedet og lagerteltet.
  // Modellene (spill/modeller.js) tegnes bare utenfra, så veggene er borte sett innenfra. Her får hvert ferdige bygg et omriss
  // (kroppen av modellen, uten trapp og utstikk), en dør der modellen har sin, og et fast gulv oppå grunnmuren. Omrisset legges i
  // R.hindre, så byggene også stopper deg når du går mot veggen.
  // per type: kroppen i modellens akser [x0, x1, y0, y1], døra (midt, på +x-veggen), bredden, grunnmurens høyde og vegghøyden
  const LEIRBYGG = { brakke: { kl: 'brakke', r: [-3, 3, -6, 6], dør: [3, 0], w: 1, s: .45, H: 2.6 }, kontrollrom: { kl: 'kontrollrom', r: [-4.5, 4.5, -6, 6], dør: [4.5, 0], w: 1.2, s: .4, H: 2.7 },
    sykestue: { kl: 'sykehus', r: [-3.5, 3.5, -5.5, 5.5], dør: [3.5, .4], w: 1.4, s: .45, H: 2.8 }, kjøkken: { kl: 'storkjøkken', r: [-3.2, 2.4, -4.2, 4.2], dør: [2.4, -1.3], w: 1, s: .25, H: 2.6 },
    // verkstedet har sidedøra på +y-veggen (portene er stengt), lagerteltet åpningen i +x-enden (teltduken skrår, så rommet er litt smalere)
    verksted: { kl: 'industri', r: [-6, 6, -7, 7], dør: [4, 7], side: 'y+', w: 1, s: .15, H: 5.3 }, lagertelt: { kl: 'lager', r: [-4, 4, -2.25, 2.25], dør: [4, 0], w: 1.7, s: 0, H: 1.9 },
    // containeren har dørene i +x-enden, drivhuset får inngang i +y-gavlen
    container: { kl: 'lager', r: [-3.03, 3.03, -1.22, 1.22], dør: [3.03, 0], w: 1.4, s: .16, H: 2.4, skjul: true }, drivhus: { kl: 'drivhus', r: [-2.9, 2.9, -4.9, 4.9], dør: [0, 4.9], side: 'y+', w: 1.1, s: .3, H: 2.4, skjul: true } };
  let egne = [], egneNøkkel = '', egneHindre = null;
  function leirbygg(R, u) {
    const L = window.LeirSpill && LeirSpill.tilstand(), liste = L && window.Leir ? L.bygg.filter(b => LEIRBYGG[b.type] && Leir.ferdig(b)) : [];
    const nøkkel = liste.map(b => [b.id, Math.round(b.x), Math.round(b.y), (b.ret || 0).toFixed(2), b.nivå || 1].join(':')).join('|');
    if (nøkkel === egneNøkkel && egneHindre === R.hindre) return;
    for (const e of egne) { fjern(R, e.P); if (egneHindre) for (const k of e.nøkler) { const A = egneHindre.get(k), i = A ? A.indexOf(e.o) : -1; if (i >= 0) A.splice(i, 1); } }
    egne = []; egneNøkkel = nøkkel; egneHindre = R.hindre;
    for (const b of liste) { const T = LEIRBYGG[b.type], k = 1 + ((b.nivå || 1) - 1) * .08, c = Math.cos(b.ret || 0), s = Math.sin(b.ret || 0), X = b.x - u.cx, Y = b.y - u.cy; if (Math.abs(X) > u.S - 20 || Math.abs(Y) > u.S - 20) continue;
      const pk = (lx, ly) => [X + (lx * c - ly * s) * k, Y + (lx * s + ly * c) * k], [x0, x1, y0, y1] = T.r, P = [pk(x0, y0), pk(x1, y0), pk(x1, y1), pk(x0, y1)], z = (window.LeirSpill && LeirSpill.grunn3d ? LeirSpill.grunn3d(b, u, R).topp : (hoyde3d(b.x, b.y, u) - u.h0) * R.EX) - .05, d = pk(T.dør[0], T.dør[1]);
      P.gulvFast = z + T.s * k + .03; P.veggTopp = P.topp = z + (T.s + T.H) * k; P.leir = b.type; P.bygg = { i: 9000000 + b.id, t: -1, h: T.H, kl: T.kl, senger: b.type === 'brakke' && window.Leir && Leir.BYGG.brakke.nivå ? Leir.BYGG.brakke.nivå.plasser[(b.nivå || 1) - 1] : 0 };
      P.dør = T.side === 'y+' ? { x: d[0], y: d[1], ux: -c, uy: -s, w: T.w, hh: 2.05, z0: P.gulvFast } : { x: d[0], y: d[1], ux: -s, uy: c, w: T.w, hh: 2.05, z0: P.gulvFast };
      const o = { P }, nøkler = []; let ax = Infinity, ay = Infinity, bx = -Infinity, by = -Infinity; for (const p of P) { ax = Math.min(ax, p[0]); bx = Math.max(bx, p[0]); ay = Math.min(ay, p[1]); by = Math.max(by, p[1]); }
      for (let a = Math.floor(ax / 20); a <= Math.floor(bx / 20); a++) for (let q = Math.floor(ay / 20); q <= Math.floor(by / 20); q++) { const kk = a + ',' + q; if (!R.hindre.has(kk)) R.hindre.set(kk, []); R.hindre.get(kk).push(o); nøkler.push(kk); }
      egne.push({ P, o, nøkler, bb: [ax - .5, ay - .5, bx + .5, by + .5] }); }
  }
  function oppdater(R, tving) {
    const u = R.ut;
    // (leirens bygg registreres også når du ikke går: gress og blomster skal ikke stå inne i dem)
    if (u && R.hindre) leirbygg(R, u);
    if (!R.fot || !u || !R.hindre) { if (aktive.size || hvile.size || jobb || FUNN_GEO) tøm(R); return; }
    if (forU !== u) { tøm(R); forU = u; }
    // oppdater(true) (vaktene, møbelflytting): en jobb som er i gang, gjøres ferdig nå, og det neste bygget bygges i ett strekk
    if (tving && jobb) steg(R, Infinity);
    const nå = performance.now(); if (!tving && nå - sist < 250) return; sist = nå;
    const x = R.bane.x, y = R.bane.y;
    for (const [P] of [...aktive]) if (avstand(P, x, y) > BORT) fjern(R, P, true);
    for (const [P, h] of [...hvile]) if (h.versjon !== versjon || avstand(P, x, y) > BORT * 2) { hvile.delete(P); kast(h.o); }
    // lyset følger dagen: utsikten og dagslyset på gulvet etter himmelen, lampene sterkere når det er mørkt
    if (M) { const mørke = window.NATT && typeof NATT.mørke === 'number' ? Math.max(0, Math.min(1, NATT.mørke)) : 0, dag = 1 - mørke;
      M.vindu.opacity = .06 + .1 * mørke; M.dag.color.setScalar(.26 * dag); M.lampe.color.setRGB(.2 + .34 * mørke, .17 + .27 * mørke, .1 + .14 * mørke); }
    // EKTE VINDUER: mens du står inne i et bygg, tegnes husenes yttervegger bare fra utsiden. Da er veggen rundt deg borte sett
    // innenfra, og gjennom hullene i innerveggen ser du landskapet og nabohusene som de er. Ute tegnes veggene fra begge sider som før.
    { const her = inne(x, y); husSide(R, her ? THREE.FrontSide : THREE.DoubleSide); for (const [P, o] of aktive) { if (o.ytre) o.ytre.visible = P !== her; if (o.funn) o.funn.visible = !(window.LeteSpill && P.bygg && LeteSpill.lett().has(P.bygg.i)); }
      // modeller med skiver tvers gjennom (containerens ribber, drivhusets spanter) skjules mens du står inne i dem
      modellSynlig(R, her && her.leir && LEIRBYGG[her.leir].skjul ? her.bygg.i - 9000000 : -1); }
    // ett bygg om gangen: mens en jobb går, letes det ikke etter flere
    if (jobb) return;
    // nærmeste bygg uten interiør innen NÆR (rutenettet på 20 m fra hindringer()). Et hus BIT.foran meter foran deg (der du ser)
    // regnes som like nært, så det du går mot, er klart før du kommer dit.
    const f = R.fot, fx = f ? -Math.sin(f.a) * BIT.foran : 0, fy = f ? Math.cos(f.a) * BIT.foran : 0;
    let best = null, bd = NÆR, bv = NÆR; const sett = new Set();
    for (let a = Math.floor((x - NÆR) / 20); a <= Math.floor((x + NÆR) / 20); a++) for (let c = Math.floor((y - NÆR) / 20); c <= Math.floor((y + NÆR) / 20); c++)
      for (const o of R.hindre.get(a + ',' + c) || []) { const P = o.P; if (!P || sett.has(P) || aktive.has(P) || !P.dør || !P.bygg || P.utenInne) continue; sett.add(P);
        const d = avstand(P, x, y); if (d >= NÆR) continue; const v = Math.min(d, avstand(P, x + fx, y + fy)); if (v < bv) { bv = v; bd = d; best = P; } }
    if (!best) return;
    if (aktive.size >= MAKS) { let lengst = null, ld = bd; for (const [P] of aktive) { const d = avstand(P, x, y); if (d > ld) { ld = d; lengst = P; } } if (!lengst) return; fjern(R, lengst, true); }
    // hvilte det, settes det inn igjen straks (samme geometri)
    const h = hvile.get(best); if (h) { hvile.delete(best); legg(R, best, h.o); STAT.gjenbrukt++; return; }
    jobb = { P: best, u, it: byggG(R, u, best), biter: 0, ms: 0, lengst: 0, steg: {}, t0: nå };
    if (tving) steg(R, Infinity); else { steg(R, nå + BIT.ms); planlegg(); }
  }
  // Én bit av jobben (til fristen): byggG går videre til den er ferdig eller tiden er brukt. Ferdig: nettene legges i scenen.
  function steg(R, frist) {
    const j = jobb; if (!j) return;
    if (!R.fot || R.ut !== j.u || forU !== j.u || aktive.has(j.P)) { jobb = null; return; }
    const t0 = performance.now(); let t = t0, ferdig = false, o = null;
    try { for (;;) { const r = j.it.next(), n = performance.now(), navn = r.done ? 'slutt' : r.value; j.steg[navn] = Math.max(j.steg[navn] || 0, n - t); t = n;
      if (r.done) { ferdig = true; o = r.value; break; } if (n >= frist) break; } }
    catch (e) { console.warn('interiør:', e); ferdig = true; o = null; }
    j.biter++; j.ms += t - t0; j.lengst = Math.max(j.lengst, t - t0); R.nærtNr = (R.nærtNr || 0) + 1;
    if (!ferdig) return;
    jobb = null;
    if (!o) { j.P.utenInne = true; return; }
    if (aktive.size >= MAKS) { kast(o); return; }
    legg(R, j.P, o);
    STAT.bygget++; STAT.biter += j.biter; STAT.lengst = Math.max(STAT.lengst, j.lengst);
    for (const [k, v] of Object.entries(j.steg)) STAT.steg[k] = Math.max(STAT.steg[k] || 0, v);
    STAT.sist = { kl: o.plan.kl, biter: j.biter, ms: Math.round(j.ms), lengst: Math.round(j.lengst * 10) / 10, varte: Math.round(performance.now() - j.t0), trekanter: o.trekanter };
  }
  // neste bit i neste bilde (etter spilløkka, før bildet tegnes)
  function planlegg() { if (rafNr || !jobb) return; rafNr = requestAnimationFrame(() => { rafNr = 0; const R = r3(); if (!R || !jobb) return; steg(R, performance.now() + BIT.ms); planlegg(); }); }
  KROKER.ramme3d.push(R => oppdater(R));
  // INNGANGENE: når du går ute, får dørene på de nærmeste byggene (innen 28 m) et lite merke «Inngang» (med hake når huset er gjennomsøkt), så du ser hvor du går inn
  KROKER.tegn3d.push((g, proj3) => { const R = r3(); if (!R || !R.fot || !R.ut || !aktive.size) return; const x = R.bane.x, y = R.bane.y; if (inne(x, y)) return;
    const sett = window.LeteSpill ? LeteSpill.lett() : null;
    const L = []; for (const [P, o] of aktive) { const I = o.plan.inngang, d = Math.hypot(I.x - x, I.y - y); if (d < 28 && d > 1.5) L.push([d, I, !!(sett && P.bygg && sett.has(P.bygg.i))]); }
    L.sort((a, b) => a[0] - b[0]); g.save(); g.font = '600 12px "Cormorant Garamond",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [d, I, lett] of L.slice(0, 3)) { const p = proj3(R.ut.cx + I.x + I.nx * .7, R.ut.cy + I.y + I.ny * .7); if (!p) continue;
      const py = p[1] - Math.min(120, 900 / Math.max(3, d)), t = lett ? 'Inngang ✓' : 'Inngang', w = g.measureText(t).width + 14; g.globalAlpha = d < 6 ? .95 : .78;
      g.fillStyle = 'rgba(28,23,15,.85)'; g.strokeStyle = '#c9b26a'; g.lineWidth = 1; g.beginPath(); g.rect(p[0] - w / 2, py - 9, w, 18); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(p[0] - 5, py + 9); g.lineTo(p[0], py + 15); g.lineTo(p[0] + 5, py + 9); g.closePath(); g.fillStyle = '#c9b26a'; g.fill();
      g.fillStyle = '#f0e2b0'; g.fillText(t, p[0], py + .5); }
    g.restore(); });
  // Høyden du står på inne og på trappa foran døra (ellers null)
  // (B2) i et hus med flere etasjer spør spill/etasjer3d.js først (etasjen du står i, trappene)
  function høyde(x, y, terreng) { if (window.Etasjer3d) { const h = Etasjer3d.høyde(x, y); if (h !== null) return h; } for (const [, o] of aktive) { const h = Interior.høyde(o.plan, x, y, terreng); if (h !== null) return h; } return null; }
  const påTrapp = (x, y) => { if (window.Etasjer3d && Etasjer3d.påTrapp(x, y)) return true; for (const [, o] of aktive) if (Interior.påTrapp(o.plan, x, y)) return true; return false; };
  function inne(x, y) { for (const [P] of aktive) if (Interior.inni(P, x, y)) return P; return null; }
  // (18. nov kveld) bygg interiøret i bygget med nummer i på nytt nå (et møbel er flyttet): gir sant når bygget hadde interiør
  function bygOm(i) { const R = r3(); if (!R || !R.ut) return false;
    // (20. nov) planen kan ha endret seg: hvilende interiører glemmes, og en jobb for dette bygget begynner på nytt senere
    versjon++; glemHvile(); if (jobb && jobb.P.bygg && jobb.P.bygg.i === i) jobb = null;
    for (const [P] of [...aktive]) { if (!P.bygg || P.bygg.i !== i) continue; fjern(R, P); let o = null; try { o = bygg(R, R.ut, P); } catch (e) { console.warn('interiør:', e); } if (o) legg(R, P, o); return true; }
    return false; }
  // et møbel som eget nett (spøkelset når du bærer det, møbler ute): midten i origo, gulvet i z = 0, hjørnefarger
  function møbelGeo(m) { const d = [];
    for (const [x0, x1, y0, y1, z0, z1, c, , rund] of deler(m)) { let g;
      if (rund) { g = new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed(); g.rotateX(Math.PI / 2); g.scale(Math.max(.005, (x1 - x0) / 2), Math.max(.005, (y1 - y0) / 2), Math.max(.005, z1 - z0)); }
      else g = new THREE.BoxGeometry(Math.max(.005, x1 - x0), Math.max(.005, y1 - y0), Math.max(.005, z1 - z0)).toNonIndexed();
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const n = g.attributes.position.count, f = new Float32Array(n * 3); for (let q = 0; q < n; q++) f.set(c, q * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); d.push(g); }
    const ut = MODELLER.samle(d); for (const g of d) g.dispose(); return ut; }
  window.Interior3d = { leirVarer, funn: P => { const o = aktive.get(P); return o && o.funn ? o.funn.visible : null; }, LEIRBYGG, egne: () => egne,
    // sant når (x, y) ligger inne i (eller en halv meter fra) et av leirens bygg – gress og blomster settes ikke der
    // (29. nov, ut12-hakk3d) en rask boks-test først (byggets ytterkant + 0,5 m): samme svar, men blomstene rundt deg prøver 18 000 steder
    iLeirbygg: (x, y) => { for (const e of egne) { const P = e.P, b = e.bb; if (b && (x < b[0] || x > b[2] || y < b[1] || y > b[3])) continue; if (Interior.inni(P, x, y) || Interior.avstKant(P, x, y) < .5) return true; } return false; }, høyde, inne, påTrapp, oppdater: tving => r3() && oppdater(R3, tving), bygOm, møbelGeo,
    // (20. nov) byggingen i biter: tall for målingen og vakta (bygget, biter, lengste bit i ms, lengste steg per navn, siste bygg)
    stat: () => JSON.parse(JSON.stringify(Object.assign({ jobb: !!jobb, hvile: hvile.size }, STAT))), nullstillStat: () => { Object.assign(STAT, { bygget: 0, biter: 0, lengst: 0, gjenbrukt: 0, kastet: 0, steg: {}, sist: null }); },
    jobb: () => (jobb ? { i: jobb.P.bygg && jobb.P.bygg.i, biter: jobb.biter } : null), BIT, glem: P => { const R = r3(); if (R && aktive.has(P)) fjern(R, P); const h = hvile.get(P); if (h) { hvile.delete(P); kast(h.o); } if (jobb && jobb.P === P) jobb = null; }, drivBit: ms => { const R = r3(); if (R && jobb) steg(R, performance.now() + (ms || BIT.ms)); return !!jobb; },
    // til vakta: bygg interiøret i P i ett strekk eller i biter (uten scenen) og gi nettene; kast(o) frigjør dem
    prøvBygg: (P, biter) => { const R = r3(), it = byggG(R, R.ut, P); if (!biter) return { o: iEtt(it), biter: 1 }; let r, n = 0; while (!(r = it.next()).done) n++; return { o: r.value, biter: n }; }, kast, aktivP: () => [...aktive.keys()], aktive: () => [...aktive.values()], antall: () => aktive.size, deler, STOFFER,
    // til vakten: alle interiørene nå – rom, møbler, trekanter, stoffer i bruk, og om inngangen er fri
    sjekk: () => [...aktive.values()].map(o => ({ kl: o.plan.kl, rom: o.plan.rom.length, møbler: o.plan.møbler.length, trekanter: o.trekanter, nett: o.nett.length, stoffer: o.nett[0].geometry.groups.length, gulv: o.plan.gulv, inngang: o.plan.inngang,
      fri: !Interior.blokkert(o.plan, o.plan.inngang.inn[0], o.plan.inngang.inn[1]) })) };
})();
