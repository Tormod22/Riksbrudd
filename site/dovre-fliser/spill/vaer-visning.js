'use strict';
// Vær og årstider i kartet (regler: spill/vaer.js). ☰ har «Årstid» og «Vær» (automatisk eller låst). Øverst: været og temperaturen.
// 3D: regn og snø rundt kameraet, tåke og grå himmel (lys3d leser window.VAER), snø over snøgrensen og høstfarger i bakken (VAER_U),
// snø på grantrærne, gule og røde bjørker om høsten og nakne om vinteren. Sikten til lagene korter inn (oppdaterSikt leser VAER.sikt).
(function () {
  const S = Vaer.ny('sommer'), r3 = () => (typeof R3 !== 'undefined' ? R3 : null);
  let fall = null, sistT = 0;
  // hvor mye av førstesnøens lag som blir liggende på greinene (Claudes forslag: litt – snøen drysser av)
  const PUDDER_TRE = '0.55';
  const TRE_U = { uTreSno: { value: 0 }, uHostLov: { value: 0 }, uNaken: { value: 0 } };

  // Været blandes mykt over spilltiden (spill/vaer.js). 3D viser i tillegg en glattet kopi (vist) som tar igjen været på et par
  // sekunder, så også et vær valgt i menyen kommer gradvis. Sikten til lagene bruker reglenes verdi direkte.
  const VIST = ['sky', 'dis', 'regn', 'snø', 'våt', 'dalTåke', 'torden'];
  let vist = null;
  function settVist() {
    const V = window.VAER; if (!V || !vist) return;
    for (const f of VIST) V[f] = vist[f];
    V.nøkkel = S.årstid + '|' + Math.round(vist.sky * 40) + '|' + Math.round(vist.dis * 40);
  }
  // teksten om sikten etter en værmelding: nå, og om den blir bedre eller dårligere (målet = sikten i det nye været)
  function siktTekst(V) {
    const nå = Math.round(V.sikt * 100), m = Vaer.VÆR[S.vær] && isFinite(Vaer.VÆR[S.vær].sikt) ? Math.round(Vaer.VÆR[S.vær].sikt * 100) : nå;
    if (Math.abs(m - nå) < 5) return nå < 100 ? ` Sikten er ${nå} % av vanlig.` : '';
    return m > nå ? ` Sikten er ${nå} % av vanlig nå og blir bedre den neste timen.` : ` Sikten går ned mot ${m} % av vanlig (nå ${nå} %).`;
  }
  function oppdater(melding) {
    const h = (6 + tid / TIME) % 24, V = Vaer.tilstand(S, h, tid), før = window.VAER;
    // (runde 6, 19. nov – «Regn» øverst, men blå himmel i 3D): den glattede kopien ble bare oppdatert i 3D-bildene. Regnet det
    // mens du var i 2D, viste 3D det gamle været til kopien hadde tatt det igjen – og med trege bilder tok det over et minutt.
    // Nå følger kopien reglene direkte så lenge 3D ikke vises.
    const i3d = typeof på3d !== 'undefined' && på3d && r3() && R3.ut;
    if (!vist || !i3d) vist = {}; for (const f of VIST) if (vist[f] == null) vist[f] = V[f];
    window.VAER = { ...V, regel: { ...V }, mål: S.årstid + '|' + S.vær + '|' + Math.round(V.sikt * 20) }; settVist();
    VAER_U.uSno.value = 1; VAER_U.uSnoGrense.value = V.snøgrense; VAER_U.uHost.value = V.høst;
    // (R19-1) førstesnøen: det tynne laget fra lette snøbyger (spill/vaer.js pudder) – bakken, trærne, fjernterrenget og minikartet
    if (VAER_U.uPudder) { VAER_U.uPudder.value = V.pudder || 0; VAER_U.uPudderGrense.value = V.pudderGrense || 0; }
    snø2d(V);
    TRE_U.uHostLov.value = V.høst; TRE_U.uNaken.value = S.årstid === 'vinter' ? 1 : 0;
    if (!før || før.mål !== window.VAER.mål) {
      for (const s of ENHETER) s.siktSkitten = true;
      // (løkka r1, kritiker I: «Det klarner opp. Sikten er 30 % av vanlig») været blandes over en time eller to (Vaer.blandet), så
      // sikten nå kan være langt fra sikten i det nye været: teksten sier hvor den er nå og hvilken vei den går
      if (melding) logg(melding + siktTekst(V));
      skitten = true;
    }
    knappÅ.textContent = 'Årstid: ' + V.årstidNavn; knappV.textContent = 'Vær: ' + (S.låst ? V.navn : 'automatisk (' + V.navn.toLowerCase() + ')');
    document.getElementById('sVaer').textContent = værTekst(V); document.getElementById('sAar').textContent = V.årstidNavn.toLowerCase();
  }
  // (15. des) en byge som driver over deg i 3D (spill/luft3d.js, window.BYGE) står i værbrikka: «Skyet, 13 °C · regnbyge». Før regnet
  // det rundt kameraet mens statuslinja sa «Skyet» eller «Klart».
  function bygeNå(V) { const B = window.BYGE; if (!B || typeof på3d === 'undefined' || !på3d) return '';
    if (B.snø > .02 && !(V.snø > .02)) return 'snøbyge'; if (B.regn > .02 && !(V.regn > .02)) return 'regnbyge'; return ''; }
  function værTekst(V) { const b = bygeNå(V); return `${V.navnNå || V.navn}, ${V.temp} °C` + (b ? ' · ' + b : ''); }
  let sistByge = '';
  (window.Takt && Takt.intervall ? Takt.intervall : (f, ms) => setInterval(f, ms))(() => { const V = window.VAER, e = document.getElementById('sVaer'); if (!V || !e || V.temp === undefined) return; const b = bygeNå(V); if (b === sistByge) return; sistByge = b; e.textContent = værTekst(V); }, 1000);

  // ---------- 2D: snøen i kartflisene ----------
  // (R19-1) kartflisene (kartflis.js) maler snøen inn med samme regel som 3D (spill/snodekke.js), etter høyden og helningen i flisen.
  // VIS.snø går med hver flis til bakgrunnstråden. Når snøen er endret nok til å synes (grensen 50 m, laget 0,1), lages flisene på
  // nytt – høyst hvert 20. sekund, så smeltingen ved 60× ikke lager alle flisene om og om igjen (Claudes forslag).
  let snøNøkkel = null, snøSist = -1e9;
  function snø2d(V) {
    if (typeof VIS === 'undefined') return;
    const ny = V.snøgrense < 2600 || V.pudder > .02 ? { grense: Math.round(V.snøgrense / 50) * 50, pudder: Math.round((V.pudder || 0) * 10) / 10, pg: Math.round((V.pudderGrense || 0) / 50) * 50 } : null;
    const nøkkel = ny ? ny.grense + '|' + ny.pudder + '|' + ny.pg : '';
    if (nøkkel === snøNøkkel) return; const nå = performance.now();
    // små endringer (smelting, spoling) høyst hvert 20. sekund; store (ny byge, ny årstid, menyen) straks
    const g = VIS.snø, stor = !g !== !ny || !g || Math.abs(g.pudder - ny.pudder) >= .15 || Math.abs(g.grense - ny.grense) >= 200 || Math.abs(g.pg - ny.pg) >= 100;
    if (snøNøkkel !== null && nå - snøSist < 20000 && !stor) return;
    const første = snøNøkkel === null; snøNøkkel = nøkkel; snøSist = nå; VIS.snø = ny;
    if (!første && typeof FERDIG !== 'undefined') { FERDIG.clear(); skitten = true; }
  }

  // ---------- meny og statuslinje ----------
  const lk = document.getElementById('lagmeny'), knappÅ = document.createElement('button'), knappV = document.createElement('button');
  knappÅ.onclick = () => { const i = Vaer.REKKE.indexOf(S.årstid); Vaer.settÅrstid(S, Vaer.REKKE[(i + 1) % Vaer.REKKE.length], tid); oppdater(`Det er ${Vaer.ÅRSTIDER[S.årstid].navn.toLowerCase()}.`); };
  knappV.onclick = () => { const i = Vaer.VÆRREKKE.indexOf(S.låst || 'auto'); Vaer.låsVær(S, Vaer.VÆRREKKE[(i + 1) % Vaer.VÆRREKKE.length]); S.til = tid + 60; oppdater(`Været: ${Vaer.VÆR[S.vær].navn.toLowerCase()}.`); };
  lk.append(knappÅ, knappV);
  const st = document.createElement('div'); st.innerHTML = '<b id="sVaer">Klart</b> <span id="sAar">sommer</span>'; document.querySelector('.stats').appendChild(st);
  oppdater();

  KROKER.sim.push(() => {
    if (tid - sistT < 1 && tid >= sistT) return; sistT = tid;
    const før = S.vær; Vaer.steg(S, tid);
    oppdater(S.vær !== før ? { klart: 'Det klarner opp.', skyet: 'Det skyer over.', regn: 'Det begynner å regne.', snø: 'Det begynner å snø.', tåke: 'Tåka kommer sigende.', storm: 'Det blåser opp til storm.' }[S.vær] : null);
  });

  // ---------- 2D: tåke og nedbør som et slør over kartet ----------
  KROKER.tegn.push(g => {
    const V = window.VAER; if (!V || (!V.nedbør && V.vær !== 'tåke')) return;
    g.save(); g.fillStyle = V.vær === 'tåke' ? 'rgba(205,208,210,.28)' : V.nedbør === 'snø' ? 'rgba(235,238,242,.12)' : 'rgba(120,130,140,.12)'; g.fillRect(0, 0, VW, VH); g.restore();
  });

  // ---------- 3D: trær, gress, dis og nedbør ----------
  // Grantrærne får snø på greinene over snøgrensen, bjørkene høstfarger (hver sin tone) eller står nakne om vinteren.
  // Buskene (einer, dvergbjørk) blir rødbrune om høsten og ligger som snødekte tuer med litt kvist om vinteren, og steinene får
  // snø oppå (12. nov: buskene lå igjen som mørkegrønne flekker på snøen). slag: 'gran', 'løv', 'busk' eller 'stein'.
  // (R19-1) førstesnøen på trærne: lite snø på greinene (tPud = laget × PUDDER_TRE, Claudes forslag), steinene og buskene litt mer
  function treVær(m, slag) {
    const før = m.material.onBeforeCompile;
    const farge = {
      løv: `vec3 lovFarge = mix(vec3(0.95, 0.72, 0.18), vec3(0.85, 0.32, 0.1), step(0.7, vTFro)) * (0.75 + 0.35 * vTFro);
        diffuseColor.rgb = mix(diffuseColor.rgb, lovFarge, uHostLov * (0.55 + 0.4 * vTFro));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.37, 0.33), uNaken * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.93, 0.96), tSno * uNaken * 0.5);
        #ifdef USE_ALPHAMAP
        // (18. nov, bladkort fra TreDeler i index.html) nakne trær om vinteren: det meste av løvet faller – bare noen dotter henger igjen
        if (uNaken > 0.5 && vUv.x < 0.5 && vUv.y > 0.5 && fract(sin(dot(floor(vUv * 46.0), vec2(12.9898, 78.233))) * 43758.5453) > 0.22) discard;
        #endif`,
      busk: `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.27, 0.1) * (0.7 + 0.5 * vTFro), uHostLov * step(0.45, vTFro) * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.31, 0.28), uNaken * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.91, 0.93, 0.96), max(smoothstep(uSnoGrense - 60.0, uSnoGrense + 60.0, vTMoh), tPud * 1.3 * step(0.4, vTFro)) * smoothstep(-0.35, 0.35, vTOpp) * 0.93);`,
      stein: `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.91, 0.93, 0.96), max(smoothstep(uSnoGrense - 60.0, uSnoGrense + 60.0, vTMoh), min(1.0, tPud * 2.2) * step(0.3, vTFro)) * smoothstep(0.05, 0.6, vTOpp) * 0.92);`,
      gran: `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.92, 0.95), max(tSno * 0.72, tPud * smoothstep(0.2, 0.7, vTOpp) * (0.6 + 0.4 * vTFro)));`,
    }[slag];
    m.material.onBeforeCompile = (sh, r) => { if (før) før(sh, r); Object.assign(sh.uniforms, TRE_U, { uSnoGrense: VAER_U.uSnoGrense, uH0: VAER_U.uH0, uPudder: VAER_U.uPudder, uPudderGrense: VAER_U.uPudderGrense });
      sh.vertexShader = 'uniform float uH0;\nvarying float vTOpp;\nvarying float vTMoh;\nvarying float vTFro;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vTOpp = objectNormal.z; vTMoh = instanceMatrix[3].z + uH0; vTFro = fract(sin(instanceMatrix[3].x * 12.9898 + instanceMatrix[3].y * 78.233) * 43758.5453);`);
      sh.fragmentShader = 'uniform float uSnoGrense;\nuniform float uPudder;\nuniform float uPudderGrense;\nuniform float uHostLov;\nuniform float uNaken;\nvarying float vTOpp;\nvarying float vTMoh;\nvarying float vTFro;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float tSno = smoothstep(uSnoGrense - 60.0, uSnoGrense + 60.0, vTMoh) * smoothstep(-0.1, 0.6, vTOpp);
        float tPud = uPudder * ${PUDDER_TRE} * smoothstep(uPudderGrense - 60.0, uPudderGrense + 60.0, vTMoh);
        ${farge}`);
    };
    // samme funksjonstekst for alle slagene: egen nøkkel, ellers deler de program i three.js-hurtigbufferen
    m.material.customProgramCacheKey = () => 'vær2|' + slag + '|' + !!før;
    m.material.needsUpdate = true;
  }
  KROKER.sett3d.push((u, R) => {
    VAER_U.uH0.value = u.h0;
    const SLAG = new Map([[TREGEO.gran, 'gran'], [TREGEO.granEnkel, 'gran'], [TREGEO['løv'], 'løv'], [TREGEO['løvEnkel'], 'løv'], [TREGEO.busk, 'busk'], [TREGEO.buskEnkel, 'busk'], [TREGEO.stein, 'stein']]);
    for (const m of R.treMesh || []) { const slag = SLAG.get(m.geometry); if (slag) treVær(m, slag); }
  });

  function lagFall(R) {
    const mob = VW < 700, nR = mob ? 1500 : 4000, nS = mob ? 1500 : 3500;
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nR * 6), 3));
    const regn = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaab4bf, transparent: true, opacity: .45, depthWrite: false }));
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'), gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 16, 16);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nS * 3), 3));
    const snø = new THREE.Points(sg, new THREE.PointsMaterial({ size: .14, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    for (const o of [regn, snø]) { o.frustumCulled = false; o.visible = false; R.scene.add(o); }
    let f = 99; const rnd = () => (f = (f * 16807) % 2147483647) / 2147483647, B = 45, H = 36;
    const dråper = Array.from({ length: nR }, () => [(rnd() - .5) * 2 * B, (rnd() - .5) * 2 * B, rnd() * H]);
    const fnugg = Array.from({ length: nS }, () => [(rnd() - .5) * 2 * B, (rnd() - .5) * 2 * B, rnd() * H, rnd() * 6]);
    return { regn, snø, dråper, fnugg, B, H };
  }
  let sist = 0;
  KROKER.ramme3d.push(R => {
    const V = window.VAER; if (!V || !R.ut) return;
    const nå = performance.now() / 1000, dtEkte = nå - (sist || nå), dt = Math.min(.1, dtEkte); sist = nå;
    // den glattede kopien tar igjen reglene (ca. 1,5 s), uavhengig av tempoet – regnet i ekte tid (før høyst 0,1 s per bilde, så med
    // ett bilde i sekundet tok det femten ganger så lang tid); etter en pause på over 3 s (3D nettopp åpnet) kommer været straks
    if (vist && V.regel) { const k = dtEkte > 3 ? 1 : Math.min(1, dtEkte / 1.5); for (const f of VIST) vist[f] += (V.regel[f] - vist[f]) * k; settVist(); }
    // dis: tåke og nedbør trekker disen inn mot kameraet (kamera3d setter den på nytt hver ramme). Høyt oppe (runde 8) etter avstanden
    // til bakken midt i bildet (Vaer.dis3d): landskapet synes, med mer dis bortover – før ble 3D-kartet ovenfra nesten helt grått i regn.
    if (V.dis < 1) { const fog = R.scene.fog, D = !R.fot && R.bane ? R.bane.avst : 0, n = Vaer.dis3d(fog.near, fog.far, V.dis, D); fog.near = n.near; fog.far = n.far; }
    const c = R.cam.position, bakke = hoyde3d(R.ut.cx + c.x, R.ut.cy + c.y) ;
    if (R.gressMesh && bakke > V.snøgrense) R.gressMesh.visible = false;   // gresset ligger under snøen
    // (R19-2) en byge som driver over der du står (spill/luft3d.js, window.BYGE), gir regnet eller snøen rundt kameraet en stund
    const BY = window.BYGE, vRegn = Math.max(V.regn, BY ? BY.regn : 0), vSnø = Math.max(V.snø, BY ? BY.snø : 0);
    if (!fall && (vRegn > .02 || vSnø > .02)) fall = lagFall(R);
    if (!fall) return;
    if (fall.regn.parent !== R.scene) { R.scene.add(fall.regn, fall.snø); }
    const regn = vRegn > .02, snø = vSnø > .02, høyt = c.z - (bakke - R.ut.h0) * R.EX > 600;
    const vx = Math.cos(V.vind.retning) * V.vind.fart, vy = Math.sin(V.vind.retning) * V.vind.fart;
    fall.regn.visible = regn && !høyt; fall.snø.visible = snø && !høyt; if (høyt || (!regn && !snø)) return;
    const { B, H } = fall, wrap = (v, m) => ((v + m) % (2 * m) + 2 * m) % (2 * m) - m;
    if (regn) { const p = fall.regn.geometry.attributes.position.array;
      // regndråpene driver med vinden og står på skrå (toppen mot vinden)
      const sx = -vx * .06, sy = -vy * .06;
      fall.dråper.forEach((d, k) => { d[2] -= 9 * dt; if (d[2] < 0) d[2] += H; d[0] += vx * dt * .8; d[1] += vy * dt * .8;
        const x = c.x + wrap(d[0] - c.x, B), y = c.y + wrap(d[1] - c.y, B), z = c.z - H / 2 + d[2];
        p.set([x, y, z, x + sx, y + sy, z + .55], k * 6); });
      fall.regn.geometry.setDrawRange(0, 2 * Math.round(fall.dråper.length * Math.min(1, vRegn * (.5 + .5 * (V.styrke || .6)))));
      fall.regn.geometry.attributes.position.needsUpdate = true; }
    if (snø) { const p = fall.snø.geometry.attributes.position.array;
      fall.fnugg.forEach((d, k) => { d[2] -= 1.1 * dt; if (d[2] < 0) d[2] += H; d[3] += dt; d[0] += vx * dt * .6; d[1] += vy * dt * .6;
        const x = c.x + wrap(d[0] + Math.sin(d[3]) * .6 - c.x, B), y = c.y + wrap(d[1] + Math.cos(d[3] * .8) * .5 - c.y, B);
        p[k * 3] = x; p[k * 3 + 1] = y; p[k * 3 + 2] = c.z - H / 2 + d[2]; });
      fall.snø.geometry.setDrawRange(0, Math.round(fall.fnugg.length * Math.min(1, vSnø)));
      fall.snø.geometry.attributes.position.needsUpdate = true; }
  });
  // straks(): 3D viser været med en gang (testene og skjermbildene)
  // treVær(m, slag): snø, høst og nakne løvtrær også på trær som legges til etter at utsnittet er satt (nærskogen i vegetasjon3d.js)
  window.VaerSpill = { S, oppdater, straks() { vist = null; oppdater(); }, treVær };
})();
