'use strict';
// Byhus (brukeren 12. nov: «få ting til å se penere ut også i hele Norge»): fasader, farger og tak for større bygg i byene.
// Reglene her er uten DOM (test: node pipeline/fliser/test_byhus.js); teksturene males av Byhus.tekstur (bare i 3D, THREE finnes da).
// hus3d i index.html spør Byhus.stil(...) for hvert bygg og lager veggene etter svaret.
//
// Fasadetyper (gruppe i hus3d = tekstur):
//   murgard – pusset bygård (før ca. 1930): høye vinduer med omramming, gesims øverst
//   tegl    – teglstein med hvite vinduer og lyse stikk over
//   funkis  – 1930-talls funkis: hvit/lys puss med båndvinduer
//   plate   – nyere bygg (fra ca. 1990): plater og store glassfelt
//   leil    – blokk med balkonger (som før), kontor – kontorvinduer med etasjebånd (som før)
//   gate    – butikkvinduer i 1. etasje langs gatene i sentrum
// Tak: 'flatt' (takpapp, noen grønne tak), 'valm' og 'mansard' (eldre bygårder i byene), eller null (= reglene i hus3d som før).
(function (rot) {
  // frø per bygg (samme som hash i kartflis.js), så hvert bygg ser likt ut hver gang
  function hash(a, b, c) {
    let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
  }
  const velg = (r, liste) => { let s = 0; for (const [, w] of liste) s += w; let x = r * s; for (const [n, w] of liste) { x -= w; if (x < 0) return n; } return liste[liste.length - 1][0]; };
  // meter per felt langs veggen og høyden på en etasje (m)
  const MÅL = { murgard: [3.2, 3.3], tegl: [3, 3.1], funkis: [4, 3], plate: [2.4, 3.3], leil: [7.2, 2.9], kontor: [3.2, 3.4], gate: [4.5, 4.2],
    // (21. nov, runde 15) stein = naturstein med spissbuevindu (store kirker), pleie = sykehjem: lys puss, vindu og altan per rom
    stein: [4.5, 6], pleie: [3.6, 3] };
  // dempede, naturlige farger (norske bygårder): oker, gul, lys grå, rødbrun, hvit, beige, grønngrå, støvrosa, terrakotta.
  // Ingen blåaktige vegger (natt3d.js tenner vinduer der teksturen er blåere enn rød).
  const FARGER = {
    murgard: ['#c9a66e', '#d6c18c', '#bdb9af', '#9a6150', '#e0dbcf', '#cdb999', '#aeb19c', '#c2a596', '#b77d5f', '#d9cdb4', '#a98f72'],
    tegl: ['#ffffff', '#f2e6dc', '#e8d8c8', '#d9cfc6', '#fff4e6'],
    funkis: ['#e6e2d8', '#d4d0c6', '#ddd2b0', '#d9c6b6', '#c9cbbf'],
    plate: ['#8c8d8b', '#626463', '#a8885f', '#bab7af', '#7c5e4a', '#d2cfc6'],
    leil: ['#d6cfbf', '#bda88a', '#a8a59c', '#c9b28a', '#9e6a55', '#ddd6c6'],
    kontor: ['#c9c4b8', '#a9a69e', '#b9a48a', '#d8d2c4', '#8e8a82'],
    // fargen ganges med teksturen: stein har sine egne grå, pleie er lys puss eller hvitmalt (Claudes forslag etter bilder fra Fitjar og Vestby)
    stein: ['#ffffff', '#f2efe8', '#e8e6e0'], pleie: ['#efece4', '#e6dfd0', '#ddd6c4', '#f4f2ec', '#d8cbb4']
  };
  const TAKPAPP = ['#55524e', '#615d57', '#4d4b48', '#68635c', '#5a554e'], GRØNT = ['#5e6c43', '#687547', '#55623d'];
  const BYTAK = ['#3c3b3a', '#4a4440', '#6b4535', '#5a3a30', '#535659'];   // skifer, blikk, tegl på bygårdene
  const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

  // Hvilken fasade, hvor mange etasjer og hvilket tak. kl = klassen fra hus3d (leil, kontor, butikk, skole …), t = OSM-typen,
  // i = byggets nummer, h = høyde (m), A = grunnflate (m²), tett = bygg innen 100 m, enkel = nesten rektangulært omriss.
  function stil(kl, t, i, h, A, tett, enkel) {
    const by = tett >= 25, sentrum = tett >= 40, r = hash(i, 31, 7), r2 = hash(i, 17, 11), r3 = hash(i, 5, 23);
    let fasade = null;
    if (kl === 'leil') {
      fasade = h > 30 ? velg(r, [['plate', 6], ['leil', 4]])
        : by && h <= 24 ? velg(r, [['murgard', 45], ['tegl', 20], ['funkis', 15], ['leil', 10], ['plate', 10]])
        : by ? velg(r, [['plate', 4], ['leil', 4], ['tegl', 2]])
        : velg(r, [['leil', 40], ['funkis', 25], ['tegl', 15], ['plate', 20]]);
    } else if (kl === 'kontor') {
      fasade = h > 30 ? velg(r, [['plate', 7], ['kontor', 3]])
        : by ? velg(r, [['murgard', 30], ['tegl', 20], ['plate', 25], ['kontor', 15], ['funkis', 10]])
        : velg(r, [['kontor', 45], ['plate', 30], ['tegl', 25]]);
    } else if (kl === 'butikk' && h > 7.5) {
      fasade = by ? velg(r, [['murgard', 40], ['tegl', 20], ['funkis', 15], ['plate', 25]]) : velg(r, [['plate', 5], ['tegl', 3], ['funkis', 2]]);
    } else if (kl === 'skole') fasade = velg(r, [['tegl', 45], ['kontor', 40], ['funkis', 15]]);
    // (21. nov, runde 15) helsebygg: sykehjem i lys puss med altaner (eller tegl), legevakt/legesenter som nyere plate/kontor
    else if (kl === 'sykehjem') fasade = velg(r, [['pleie', 70], ['tegl', 20], ['funkis', 10]]);
    else if (kl === 'legevakt') fasade = velg(r, [['plate', 45], ['kontor', 35], ['tegl', 20]]);
    // sykehus (bilde av Stavanger universitetssjukehus): lyse betongbånd med vindusbånd (funkis), nyere fløyer i plate/glass
    else if (kl === 'sykehus') fasade = velg(r, [['funkis', 55], ['plate', 30], ['tegl', 15]]);
    if (!fasade) return null;
    // etasjene: høyden fra dataene delt i hele etasjer (vinduene passer etasjehøyden)
    const gate = h >= 7.5 && (kl === 'butikk' || (sentrum && kl !== 'skole' && fasade !== 'plate' && r2 < .7));
    const [du, eh] = MÅL[fasade], over = Math.max(2, h - .5 - (gate ? MÅL.gate[1] : 0)), etasjer = Math.max(1, Math.round(over / eh));
    const farge = FARGER[fasade][Math.floor(r3 * FARGER[fasade].length)];
    const gesims = (fasade === 'murgard' || fasade === 'tegl') && h <= 30;
    // tak: eldre bygårder i byene (murgård/tegl, 9–24 m) får ofte valmtak eller mansard; resten flatt med takpapp
    let tak = null; const rt = hash(i, 41, 3);
    if (by && enkel && (fasade === 'murgard' || fasade === 'tegl') && h >= 8 && h <= 26 && A >= 120 && A <= 2500) tak = rt < .3 ? 'mansard' : rt < .62 ? 'valm' : null;
    const grønt = !tak && (fasade === 'plate' || fasade === 'funkis') && hash(i, 3, 59) < .14;
    return { fasade, du, etasjer, gate, farge: rgb(farge), gesims, tak, grønt };
  }
  // Takfarger: takpapp på flate tak (noen grønne tak med sedum), skifer/blikk/tegl på bygårdene
  const takpapp = i => rgb(TAKPAPP[Math.floor(hash(i, 13, 2) * TAKPAPP.length)]);
  const grøntTak = i => rgb(GRØNT[Math.floor(hash(i, 19, 2) * GRØNT.length)]);
  const byTak = i => rgb(BYTAK[Math.floor(hash(i, 23, 4) * BYTAK.length)]);
  // Takhus på flate tak: 1–4 bokser (ventilasjon, heis/trapperom, takoppbygg) med fast plass per bygg, i meter fra midten (du langs, dv på tvers).
  function takhus(i, lu, lv, A) {
    if (A < 120) return [];
    const n = A < 300 ? 1 : 1 + Math.floor(hash(i, 7, 77) * (A > 1500 ? 4 : 3)), ut = [];
    for (let k = 0; k < n; k++) {
      const a = hash(i, k, 101), b = hash(i, k, 202), c = hash(i, k, 303), heis = k === 0 && A > 300;
      const w = heis ? 1.6 + c * 1.2 : .6 + c * Math.min(2.4, Math.sqrt(A) * .06), d = heis ? 1.6 + a * 1 : .5 + b * 1.4, hh = heis ? 2.6 + b * .6 : .7 + a * 1.1;
      const du = (a - .5) * Math.max(0, lu - 2 * w - 2), dv = (b - .5) * Math.max(0, lv - 2 * d - 2);
      ut.push({ du, dv, w, d, hh, mørk: heis || c < .3 });
    }
    return ut;
  }
  const FASADER = ['murgard', 'tegl', 'funkis', 'plate', 'gate', 'mansard', 'stein', 'pleie'];

  // ---------- teksturene (bare i nettleseren) ----------
  // Ett felt per tekstur (u = ett felt langs veggen, v = én etasje), hvit = veggens farge (fargen ganges inn per hjørne).
  // Glasset er blågrått og mørkt (natt3d.js tenner det om kvelden).
  const TEX = {};
  function tekstur(type) {
    if (TEX[type]) return TEX[type];
    // (tegnes større enn målene her når index.html har tekstLerret – skarpere fasader; målene i koden er de samme)
    const W = 64, H = type === 'gate' ? 80 : 64, lz = typeof tekstLerret === 'function' ? tekstLerret(W, H) : null, c = lz ? lz.c : document.createElement('canvas');
    if (!lz) { c.width = W; c.height = H; } const g = lz ? lz.g : c.getContext('2d');
    let f = 9 + type.length * 7; const rnd = () => (f = (f * 16807) % 2147483647) / 2147483647;
    const glass = (x, y, w, h) => { if (typeof glassRute === 'function') return glassRute(g, x, y, w, h, '#93a4b5', '#4c5a68', '#2b333b');
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#93a4b5'); gr.addColorStop(.45, '#4c5a68'); gr.addColorStop(1, '#2b333b'); g.fillStyle = gr; g.fillRect(x, y, w, h); };
    const puss = (styrke) => { const id = g.getImageData(0, 0, c.width, c.height), d = id.data; for (let q = 0; q < d.length; q += 4) { const v = 1 - rnd() * styrke; d[q] *= v; d[q + 1] *= v; d[q + 2] *= v; } g.putImageData(id, 0, 0); };
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    if (type === 'murgard') {
      // pusset vegg med svak fuge (kvaderpuss) i nedre del av feltet, høyt vindu med lys omramming, sålbenk og fronton-stripe
      puss(.05);
      g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 62, W, 2); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, 60, W, 1);
      g.fillStyle = '#f4f1ea'; g.fillRect(17, 6, 30, 44); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(17, 49, 30, 1);
      g.fillStyle = '#efebe2'; g.fillRect(15, 4, 34, 4); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(15, 8, 34, 1);
      glass(21, 10, 22, 36); g.fillStyle = '#ebe7de'; g.fillRect(31, 10, 2, 36); g.fillRect(21, 22, 22, 2);
      g.fillStyle = '#d9d5cc'; g.fillRect(16, 50, 32, 3); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(16, 53, 32, 2);
    } else if (type === 'tegl') {
      // teglstein (rødbrun med variasjon, lyse fuger), hvitt vindu med lyst stikk over og sålbenk
      g.fillStyle = '#a8a29a'; g.fillRect(0, 0, W, H);
      for (let y = 0, rad = 0; y < H; y += 4, rad++) for (let x = -(rad % 2) * 4; x < W; x += 8) {
        const v = .72 + rnd() * .28, rr = 140 * v + rnd() * 16, gg = 60 * v + rnd() * 10, bb = 44 * v + rnd() * 8;
        g.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`; g.fillRect(x, y, 7, 3); }
      g.fillStyle = '#e6e1d6'; g.fillRect(18, 9, 28, 3); g.fillStyle = '#f2f0ea'; g.fillRect(20, 12, 24, 34);
      glass(22, 14, 20, 30); g.fillStyle = '#f2f0ea'; g.fillRect(31, 14, 2, 30); g.fillRect(22, 24, 20, 2);
      g.fillStyle = '#cfcac0'; g.fillRect(19, 46, 26, 3); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(19, 49, 26, 1);
    } else if (type === 'funkis') {
      // lys puss med båndvindu som går over hele feltet (sammenhengende langs veggen), smale poster
      puss(.035);
      glass(0, 20, W, 22); g.fillStyle = '#f0eee8'; g.fillRect(0, 18, W, 2); g.fillRect(0, 42, W, 2); g.fillRect(0, 20, 2, 22); g.fillRect(31, 20, 2, 22); g.fillRect(62, 20, 2, 22);
      g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 44, W, 2);
    } else if (type === 'plate') {
      // nyere bygg: store glassfelt nesten fra gulv til tak, mørkt brystningsfelt, plateskjøter og en smal finne
      for (let x = 0; x < W; x += 16) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, 0, 1, H); }
      glass(6, 8, 52, 44); g.fillStyle = 'rgba(30,32,34,.55)'; g.fillRect(6, 52, 52, 8);
      g.fillStyle = '#e8e8e6'; g.fillRect(4, 6, 56, 2); g.fillRect(4, 6, 2, 54); g.fillRect(58, 6, 2, 54); g.fillRect(31, 8, 2, 44);
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 62, W, 2);
    } else if (type === 'mansard') {
      // bratt mansardtak (skifer/blikk, fargen ganges inn) med falsede plater og en takark med vindu midt i feltet
      for (let x = 0; x < W; x += 8) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 1, H); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 1, 0, 1, H); }
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(20, 14, 26, 36);
      g.fillStyle = '#f4f2ec'; g.fillRect(19, 12, 26, 36); glass(22, 16, 20, 30); g.fillStyle = '#f4f2ec'; g.fillRect(31, 16, 2, 30);
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(17, 8, 30, 4);
    } else if (type === 'stein') {
      // naturstein i ujevne skift (grå, blågrå og rustbrune steiner, mørke fuger) med et høyt spissbuevindu i blyglass midt i feltet
      g.fillStyle = '#4e4d4a'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; ) { const hh = 3 + Math.floor(rnd() * 4); for (let x = -Math.floor(rnd() * 6); x < W; ) { const ww = 4 + Math.floor(rnd() * 8), v = .62 + rnd() * .3, brun = rnd() < .18;
          const rr = (brun ? 150 : 128) * v, gg = (brun ? 122 : 128) * v, bb = (brun ? 98 : 124) * v; g.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`; g.fillRect(x + .5, y + .5, ww - 1, hh - 1); x += ww; } y += hh; }
      g.fillStyle = '#9a968e'; g.beginPath(); g.moveTo(22, 56); g.lineTo(22, 26); g.quadraticCurveTo(22, 12, 32, 6); g.quadraticCurveTo(42, 12, 42, 26); g.lineTo(42, 56); g.fill();
      const gr = g.createLinearGradient(0, 8, 0, 56); gr.addColorStop(0, '#7f8fa3'); gr.addColorStop(1, '#2e3540'); g.fillStyle = gr;
      g.beginPath(); g.moveTo(24, 55); g.lineTo(24, 26); g.quadraticCurveTo(24, 14, 32, 9); g.quadraticCurveTo(40, 14, 40, 26); g.lineTo(40, 55); g.fill();
      g.fillStyle = 'rgba(160,160,150,.8)'; g.fillRect(31, 12, 2, 43); for (let y = 20; y < 55; y += 7) g.fillRect(24, y, 16, 1);
    } else if (type === 'pleie') {
      // sykehjem: lys puss, stort vindu per rom og en altan med hvitt rekkverk i halve feltene (fargen ganges inn)
      puss(.04);
      g.fillStyle = '#f6f4ee'; g.fillRect(12, 10, 40, 34); glass(14, 12, 18, 30); glass(34, 12, 16, 22); g.fillStyle = '#f6f4ee'; g.fillRect(32, 12, 2, 30);
      g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(12, 44, 40, 2);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(8, 46, 48, 3); g.fillStyle = '#f4f3ef'; g.fillRect(8, 49, 48, 11);
      g.fillStyle = 'rgba(0,0,0,.18)'; for (let x = 10; x < 56; x += 4) g.fillRect(x, 50, 1, 10); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(8, 60, 48, 2);
    } else if (type === 'gate') {
      // butikkfront: fasadebånd øverst (mørkere), stort utstillingsvindu med karm, lav sokkel
      g.fillStyle = '#d8d4cc'; g.fillRect(0, 0, W, 16); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 15, W, 2);
      g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(6, 4, 52, 8);
      g.fillStyle = '#3d3f40'; g.fillRect(3, 19, 58, 52); glass(5, 21, 54, 48);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(9, 23, 10, 40);
      g.fillStyle = '#3d3f40'; g.fillRect(30, 21, 3, 48);
      g.fillStyle = '#9a9690'; g.fillRect(0, 71, W, 9);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return (TEX[type] = t);
  }
  // ---------- småhus og kirker (21. nov, runde 15: «bygg fra virkeligheten») ----------
  // Hvitmalte trehus: i eldre småbyer og tette strøk (Gamle Stavanger, Bryggen-området, kystbyene) er nesten alle trehus hvite, på
  // landet er rødt, gult og grått vanligere. husFarge(kl, i, tett) gir en hvit nyanse for andelen HVIT etter tettheten (bygg innen 100 m),
  // ellers null (= typens vanlige farger). Tallene er Claudes forslag.
  // Vestlandet og Sørlandet (X under VEST i EPSG:25833 – Rogaland, Hordaland, Agder-kysten) har hvite hus også på landet (Hå gamle prestegard).
  const HVIT = { tett: [[40, .78], [15, .66], [6, .5], [0, .38]], vest: .62, VEST: 80000, farger: ['#eeebe3', '#f2f0ea', '#e7e3d8', '#ebe8df'] };
  function husFarge(kl, i, tett, X) {
    if (kl !== 'hus') return null;
    let a = 0; for (const [n, v] of HVIT.tett) if (tett >= n) { a = v; break; }
    if (X !== undefined && X < HVIT.VEST) a = Math.max(a, HVIT.vest);
    return hash(i, 41, 13) < a ? rgb(HVIT.farger[Math.floor(hash(i, 43, 3) * HVIT.farger.length)]) : null;
  }
  // Takene på småhusene i tette strøk: teglrødt (oransjerødt) tak på ca. halvparten, som i Gamle Stavanger og andre eldre trehusstrøk;
  // ellers typens vanlige (mørke) takfarger. Claudes forslag.
  const TEGLTAK = { andel: [[15, .5], [6, .3], [0, .15]], farger: ['#9a4a34', '#8c4130', '#a5553a', '#83402f'] };
  function husTak(kl, i, tett) {
    if (kl !== 'hus') return null;
    let a = 0; for (const [n, v] of TEGLTAK.andel) if (tett >= n) { a = v; break; }
    return hash(i, 53, 19) < a ? rgb(TEGLTAK.farger[Math.floor(hash(i, 59, 7) * TEGLTAK.farger.length)]) : null;
  }
  // Steinkirker: store kirker (grunnflate over ca. 700 m²: domkirker, byenes langkirker) er murt i stein eller tegl; små kirker er trekirker.
  // Vegghøyden (til raftet) holdes nede – OSM-høyden for kirker er ofte tårnet eller et anslag (cathedral = 30 m) – og taket er bratt.
  const KIRKE = { steinAreal: 700, maksVegg: 12, møne: .62, maksMøne: 16 };
  const steinKirke = (A, i) => A >= KIRKE.steinAreal || (A >= 350 && hash(i, 47, 5) < .35);
  // Takvinkler per type: møne = halve bredden × faktor (0,84 ≈ 40°), med et tak i meter. Claudes forslag etter bilder.
  const TAKVINKEL = { hus: [.84, 5.5], hytte: [.6, 3.5], låve: [.72, 8], kirke: [1.24, 16], sykehjem: [.6, 4.5], uthus: [.7, 3.5] };

  // ---------- bensinstasjoner (21. nov, runde 15, brukeren: «mindre steder er ofte bare en pumpestasjon, mens andre kan være med tak») ----------
  // Tre slags (Claudes forslag etter bilder fra Commons): 'automat' = 1–2 pumper og en betalingsautomat uten tak og butikk (bygda, fylkes-
  // og kommunale veger), 'vanlig' = tak over to pumpeøyer og en butikk (tettsted, riksveg), 'stor' = langt tak over tre pumpeøyer, butikk
  // med kafé og vaskehall (E-veg, og noen riksveger utenfor tettsted). k = nærmeste veg (E/R/F/K), by = vegen går i et tettsted, x/y = plassen.
  const BENSIN_ANDEL = { E: { stor: .8 }, Rby: { vanlig: .8 }, R: { stor: .35, vanlig: .45 }, by: { vanlig: .75 }, bygd: { automat: .7 } };
  function bensinType(k, by, x, y) {
    const r = hash(Math.round(x), Math.round(y), 61);
    if (k === 'E') return r < BENSIN_ANDEL.E.stor ? 'stor' : 'vanlig';
    if (k === 'R') return by ? (r < BENSIN_ANDEL.Rby.vanlig ? 'vanlig' : 'stor') : (r < BENSIN_ANDEL.R.stor ? 'stor' : r < BENSIN_ANDEL.R.stor + BENSIN_ANDEL.R.vanlig ? 'vanlig' : 'automat');
    if (by) return r < BENSIN_ANDEL.by.vanlig ? 'vanlig' : 'automat';
    return r < BENSIN_ANDEL.bygd.automat ? 'automat' : 'vanlig';
  }

  // ---------- gatetrær (bare i nettleseren): løvtrær langs gatene med fortau i tettstedene, der det er plass ----------
  // Hver 12. m på begge sider like bak fortauet (vegbredde/2 + 2,9 m), ikke i/inntil hus, ikke på en annen veg eller i vann.
  // Kroken kjører etter liv3d.js (u.veger, u.påVeg) og vegetasjon3d.js (treslagene) – byhus.js lastes etter dem.
  const BREDDE = { E: 8, R: 7.5, F: 6.5, K: 5.5 };
  const gatetrær = { antall: 0 };
  if (typeof window !== 'undefined' && typeof KROKER !== 'undefined') KROKER.bygg3d.push(async u => {
    gatetrær.antall = 0;
    if (!u.veger || !u.trær || !u.påVeg || !u.hus || u.S > 2200) return;
    // (18. nov, hakk: 250–300 ms i ett strekk i Bergen – nå vannmaskens punkter fra bygg3d (u.vannData, de samme som bildet), pust
    // mellom vegene, og de billige prøvene før nærHus; samme trær)
    const maks = typeof VW !== 'undefined' && VW < 900 ? 500 : 1500, ny = [], vann = u.vann && u.vann.getContext ? (() => { try { const W = u.vann.width, d = u.vannData && u.vannData.W === W && u.vannData.d ? u.vannData.d : u.vann.getContext('2d').getImageData(0, 0, W, W).data;
      return (x, y) => { const i = Math.floor((x + u.S) / (2 * u.S) * W), j = Math.floor((u.S - y) / (2 * u.S) * W); return i >= 0 && j >= 0 && i < W && j < W && d[(j * W + i) * 4] > 128; }; } catch (e) { return () => false; } })() : () => false;
    const satt = new Map(), nær = (x, y) => { for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) for (const [a, b] of satt.get((Math.floor(x / 8) + di) + ',' + (Math.floor(y / 8) + dj)) || []) if (Math.hypot(a - x, b - y) < 7) return true; return false; };
    // bare der det er bymessig tett (minst 10 bygg innen 80 m): ikke langs vegene i bygder og villastrøk
    const sentre = new Map(), C = 40;
    for (const P of u.hus.omriss) { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } x /= P.length; y /= P.length; const kk = Math.floor(x / C) + ',' + Math.floor(y / C); if (!sentre.has(kk)) sentre.set(kk, []); sentre.get(kk).push(x, y); }
    const tett = (x, y) => { let n = 0; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const l = sentre.get((Math.floor(x / C) + di) + ',' + (Math.floor(y / C) + dj)); if (l) for (let q = 0; q < l.length; q += 2) if (Math.hypot(l[q] - x, l[q + 1] - y) < 80) n++; } return n; };
    for (const v of u.veger) {
      if (børPuste()) await pust();
      if (!v.by || !'RFK'.includes(v.k) || ny.length / 5 >= maks * 4) continue;
      const off = BREDDE[v.k] / 2 + 2.9; let d = 6;
      for (let q = 1; q < v.P.length; q++, d = Math.max(0, d)) {
        const [ax, ay] = v.P[q - 1], [bx, by] = v.P[q], L = Math.hypot(bx - ax, by - ay); if (L < .01) continue;
        const nx = (by - ay) / L, ny2 = -(bx - ax) / L;
        for (; d < L; d += 12) {
          const x0 = ax + (bx - ax) * d / L, y0 = ay + (by - ay) * d / L;
          for (const side of [1, -1]) { const x = x0 + nx * off * side, y = y0 + ny2 * off * side, r = hash(Math.round(x * 3), Math.round(y * 3), 71);
            if (r < .2 || Math.abs(x) > u.S - 10 || Math.abs(y) > u.S - 10 || u.påVeg(x, y) || vann(x, y) || nær(x, y) || tett(x, y) < 10 || nærHus(u, x, y)) continue;
            const z = (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * R3.EX, kk = Math.floor(x / 8) + ',' + Math.floor(y / 8);
            if (!satt.has(kk)) satt.set(kk, []); satt.get(kk).push([x, y]); ny.push(x, y, z, 8 + r * 5, r); }
        }
        d -= L;
      }
    }
    if (!ny.length) return;
    // nærmest midten (kameraet) først, så taket ikke brukes opp i utkanten av utsnittet
    if (ny.length / 5 > maks) { const idx = Array.from({ length: ny.length / 5 }, (_, k) => k).sort((a, b) => Math.hypot(ny[a * 5], ny[a * 5 + 1]) - Math.hypot(ny[b * 5], ny[b * 5 + 1])).slice(0, maks);
      const ut = []; for (const k of idx) for (let q = 0; q < 5; q++) ut.push(ny[k * 5 + q]); ny.length = 0; ny.push(...ut); }
    const gml = u.trær.løv || new Float32Array(0), alle = new Float32Array(gml.length + ny.length); alle.set(gml); alle.set(ny, gml.length); u.trær.løv = alle;
    gatetrær.antall = ny.length / 5;
  });
  const Byhus = { gatetrær, stil, takpapp, grøntTak, byTak, takhus, FASADER, MÅL, FARGER, tekstur, TEX, hash, husFarge, husTak, TEGLTAK, bensinType, BENSIN_ANDEL, HVIT, KIRKE, steinKirke, TAKVINKEL };
  if (typeof module !== 'undefined' && module.exports) module.exports = Byhus; else rot.Byhus = Byhus;
})(typeof window !== 'undefined' ? window : this);
