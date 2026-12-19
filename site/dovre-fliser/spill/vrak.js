'use strict';
// (19. des 2026, brukeren: «lag enda flere 3D-modeller») VRAK: et kjøretøy som blir ødelagt, blir liggende igjen der det sto
// (docs/modeller-liste.md nr. 187 «utbrent bil» og 188 «ødelagt stridsvogn»). Reglene øverst uten DOM (test_vrak.js), visningen nederst
// (window.VrakSpill, window.VRAK): vraket tegnes i 2D-kartet og som 3D-modell (Kjoretoy3d.vrak – lastebilen uten kalesje, stridsvogna
// med tårnet slått av, svidd til sot og rust), ryker den første tida, gir dekning når du går (som en bil) og lagres per leir
// («riksbrudd-vrak»). I testene (navigator.webdriver) blir det ingen vrak av seg selv før VrakSpill.test = true. Tallene er Claudes forslag.
(function (rot) {
  const REGLER = {
    // høyst så mange vrak huskes (de eldste forsvinner), og høyst så mange nye per treff
    maks: 40, perTreff: 3,
    // vraket ryker så lenge (sekunder med spilling) og tegnes i 2D-kartet når målestokken er under så mange meter per punkt
    røyk: 420, vis2d: 14, form2d: 2.5,
    // lengde og bredde i kartet (m) per modell; ukjente: lastebilen
    mål: { lastebil: [11, 2.6], tankbil: [10.5, 2.6], tømmerbil: [11, 2.6], speiderbil: [5.2, 2.2], stridsvogn: [7.7, 3.6], rakettartilleri: [10, 2.6], radar: [9, 2.5], bil: [4.4, 1.8] },
  };
  const tall = v => Number.isFinite(v);
  // Legger et vrak i lista: { x, y, r (retning i radianer), type, t (sekunder med spilling da det ble til) }. Gir vraket, eller null.
  function legg(liste, v, maks = REGLER.maks) {
    if (!v || !tall(v.x) || !tall(v.y)) return null; const ny = { x: v.x, y: v.y, r: tall(v.r) ? v.r : 0, type: REGLER.mål[v.type] ? v.type : 'lastebil', t: tall(v.t) ? v.t : 0 };
    liste.push(ny); while (liste.length > maks) liste.shift(); return ny;
  }
  // Hvor vrakene havner når en kolonne mister «antall» kjøretøy: plassene de sto på (de bakerste først), høyst perTreff
  // plasser = [{ x, y, retning }] for kolonnens kjøretøy før treffet, forrest først
  function fraKolonne(plasser, antall, type, t) {
    const ut = [], n = Math.min(antall, REGLER.perTreff, plasser.length);
    for (let i = 0; i < n; i++) { const p = plasser[plasser.length - 1 - i]; if (p && tall(p.x) && tall(p.y)) ut.push({ x: p.x, y: p.y, r: tall(p.retning) ? p.retning : 0, type, t }); }
    return ut;
  }
  const røyker = (v, nå) => nå - v.t < REGLER.røyk && nå >= v.t;
  const nær = (liste, x, y, radius) => liste.filter(v => Math.hypot(v.x - x, v.y - y) < radius);
  // Lagring: korte lister [x, y, r, type] (røyken lagres ikke – et vrak fra en tidligere økt ryker ikke)
  const tilLagring = liste => liste.slice(-REGLER.maks).map(v => [Math.round(v.x * 10) / 10, Math.round(v.y * 10) / 10, Math.round(v.r * 100) / 100, v.type]);
  function fraLagring(d) { const ut = []; if (!Array.isArray(d)) return ut;
    for (const v of d.slice(-REGLER.maks)) if (Array.isArray(v) && tall(v[0]) && tall(v[1])) legg(ut, { x: v[0], y: v[1], r: v[2], type: v[3], t: -1e9 });
    return ut; }
  const Vrak = { REGLER, legg, fraKolonne, røyker, nær, tilLagring, fraLagring };
  if (typeof module !== 'undefined' && module.exports) module.exports = Vrak;
  rot.Vrak = Vrak;
  if (typeof document === 'undefined') return;

  // ---------------- visningen ----------------
  const VRAK = rot.VRAK = [];
  const L = { nøkkel: 'riksbrudd-vrak', leir: '', klar: false, endret: false };
  let sek = 0, sistSek = performance.now(), versjon = 0, mesh = [], nøkkel = '', røykT = 0;
  const VS = { test: false, liste: () => VRAK, legg: v => { const ny = legg(VRAK, Object.assign({ t: sek }, v)); if (ny) { versjon++; L.endret = true; if (typeof skitten !== 'undefined') skitten = true; } return ny; },
    tøm() { VRAK.length = 0; versjon++; L.endret = true; }, antall3d: () => mesh.reduce((a, m) => a + (m.count || 0), 0), nett: () => mesh };
  rot.VrakSpill = VS;
  const auto = () => !navigator.webdriver || VS.test;
  const modell = k => (rot.Kjoretoy3d && Kjoretoy3d.modellFor ? Kjoretoy3d.modellFor(k) : k.type);

  // et kjøretøy som mister biler (window.skadKjoretoy), etterlater vrak der bilene sto
  function pakkSkade() {
    const før = rot.skadKjoretoy; if (typeof før !== 'function' || før.vrak) return;
    const ny = function (k, ...rest) {
      let plasser = null, antall = 0, type = 'lastebil';
      try { if (k && auto() && tall(k.x) && rot.Kjoretoy && Kjoretoy.TYPER[k.type]) { antall = k.antall || 0; type = modell(k); const T = Kjoretoy.TYPER[k.type]; plasser = [];
        for (let i = 0; i < antall; i++) plasser.push(Kjoretoy.posisjon ? Kjoretoy.posisjon(k, i * T.avstand) : { x: k.x, y: k.y, retning: k.retning || 0 }); } } catch (e) { plasser = null; }
      const svar = før.call(this, k, ...rest);
      try { if (plasser) { const igjen = typeof KJORETOY !== 'undefined' && KJORETOY.includes(k) ? k.antall || 0 : 0;
        for (const v of fraKolonne(plasser, antall - igjen, type, sek)) VS.legg(v); } } catch (e) { /* vraket er ikke viktig */ }
      return svar; };
    ny.vrak = true; if (før.effekter) ny.effekter = true; rot.skadKjoretoy = ny;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(pakkSkade, 0)); else setTimeout(pakkSkade, 0);

  // 2D: en svidd flekk med vraket som mørk form (nær), en liten mørk prikk lenger ute
  if (typeof KROKER !== 'undefined' && KROKER.tegn) KROKER.tegn.push((g, vx0, vy1) => {
    if (!VRAK.length || typeof kam === 'undefined' || !(kam.m < REGLER.vis2d)) return; g.save();
    for (const v of VRAK) { const x = (v.x - vx0) / kam.m, y = (vy1 - v.y) / kam.m; if (x < -40 || y < -40 || x > VW + 40 || y > VH + 40) continue;
      if (kam.m < REGLER.form2d) { const [l, b] = REGLER.mål[v.type] || REGLER.mål.lastebil, w = l / kam.m, h = b / kam.m;
        g.fillStyle = 'rgba(20,16,12,.38)'; g.beginPath(); g.arc(x, y, w * .75, 0, 6.283); g.fill();
        g.save(); g.translate(x, y); g.rotate(-v.r); g.fillStyle = '#2a1d15'; g.strokeStyle = '#0c0907'; g.lineWidth = 1; g.fillRect(-w / 2, -h / 2, w, h); g.strokeRect(-w / 2, -h / 2, w, h);
        g.fillStyle = '#4a2a18'; g.fillRect(-w * .1, -h * .3, w * .45, h * .6); g.restore(); }
      else { g.fillStyle = 'rgba(24,18,13,.85)'; g.beginPath(); g.arc(x, y, 2.5, 0, 6.283); g.fill(); } }
    g.restore();
  });

  // 3D: ett instansnett per vraktype, bygget på nytt når lista eller utsnittet endres; ferske vrak ryker
  function bygg3d(R) {
    const u = R.ut; for (const m of mesh) { R.scene.remove(m); m.material.dispose(); } mesh = [];
    if (!rot.Kjoretoy3d || !Kjoretoy3d.vrak) return; const grupper = {}, d = new THREE.Object3D();
    for (const v of VRAK) { if (Math.abs(v.x - u.cx) > u.S || Math.abs(v.y - u.cy) > u.S) continue; (grupper[v.type] || (grupper[v.type] = [])).push(v); }
    const zVed = (X, Y) => (hoyde3d(X, Y, u) - u.h0) * R.EX;
    for (const t of Object.keys(grupper)) { const I = grupper[t], geo = t === 'bil' && rot.Biler3d && Biler3d.klar() ? Biler3d.utbrent() : Kjoretoy3d.vrak(t), h = (REGLER.mål[t] || REGLER.mål.lastebil)[0] * .35;
      const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), I.length);
      I.forEach((v, j) => { const cv = Math.cos(v.r), sv = Math.sin(v.r), zf = zVed(v.x + cv * h, v.y + sv * h), zb = zVed(v.x - cv * h, v.y - sv * h);
        d.position.set(v.x - u.cx, v.y - u.cy, (zf + zb) / 2); d.rotation.set(0, -Math.atan2(zf - zb, 2 * h), v.r, 'ZYX'); d.updateMatrix(); m.setMatrixAt(j, d.matrix); });
      m.frustumCulled = false; m.castShadow = true; m.userData.kilde = 'vrak.js'; m.userData.vraktype = t; R.scene.add(m); mesh.push(m); }
  }
  if (typeof KROKER !== 'undefined' && KROKER.sett3d) KROKER.sett3d.push(() => { nøkkel = ''; });
  VS.oppdater3d = R => { nøkkel = ''; if (R && R.ut) { nøkkel = versjon + '|' + R.ut.cx + '|' + R.ut.cy + '|' + R.ut.S; bygg3d(R); } };
  if (typeof KROKER !== 'undefined' && KROKER.ramme3d) KROKER.ramme3d.push(R => {
    const u = R.ut; if (!u) return; const n = versjon + '|' + u.cx + '|' + u.cy + '|' + u.S;
    if (n !== nøkkel) { nøkkel = n; try { bygg3d(R); } catch (e) { console.error('vrak i 3D:', e); } }
    if (!VRAK.length || !rot.Effekter3d || !Effekter3d.røyk || performance.now() - røykT < 700) return; røykT = performance.now();
    const c = R.cam.position; for (const v of VRAK) if (røyker(v, sek) && Math.hypot(v.x - u.cx - c.x, v.y - u.cy - c.y) < 500) Effekter3d.røyk(v.x, v.y, 1);
  });

  // tida (sekunder med spilling – går ikke i pause), lagring per leir
  function lagre() { L.endret = false; if (!L.klar || !L.leir) return; try { localStorage.setItem(L.nøkkel, JSON.stringify({ leir: L.leir, vrak: tilLagring(VRAK) })); } catch (e) { /* fullt eller sperret */ } }
  function lastInn() { const S = rot.OppstartSpill && OppstartSpill.tilstand(); if (!S || !S.leir) return; L.leir = Math.round(S.leir.x) + ',' + Math.round(S.leir.y); let d = null;
    try { d = JSON.parse(localStorage.getItem(L.nøkkel) || 'null'); } catch (e) { d = null; }
    VRAK.length = 0; VRAK.push(...fraLagring(d && d.leir === L.leir ? d.vrak : null)); versjon++; L.klar = true; L.endret = false; }
  VS.lagre = lagre; VS.lastInn = lastInn;
  rot.addEventListener('riksbrudd-spill', () => setTimeout(lastInn, 0));
  rot.addEventListener('pagehide', () => { if (L.endret) lagre(); });
  const hver = (fn, ms) => (rot.Takt && Takt.intervall ? Takt.intervall(fn, ms) : setInterval(fn, ms));
  hver(() => { const nå = performance.now(), dt = Math.min(2, (nå - sistSek) / 1000); sistSek = nå; if (typeof tempo === 'undefined' || tempo > 0) sek += dt; if (L.endret) lagre(); }, 1000);
})(typeof window !== 'undefined' ? window : globalThis);
