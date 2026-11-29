'use strict';
// VAKT «hakk i 3D» (ut12-hakk3d, 29. nov – brukeren: «Spillet er litt hakkete, fiks det.»; spill/hakk3d.js og rettingene i notatet
// docs/natt/ut12-hakk3d.md).
// (1) Uten 3D: Hakk3d finnes, og plantene rundt deg (vegetasjon3d.js) kan settes i biter (Hakk3d.biter).
// (2) I 3D – SKYGGEPROGRAMMENE: et prøvemateriale lages, tegnes (renderer.compile), frigjøres, og et likt materiale lages på nytt:
//     med holdet (Hakk3d.på) skal det ikke lages et nytt program (gl.linkProgram telles). SELVTEST: med holdet slått av lages det et
//     nytt – ellers ville sjekken ikke se forskjell.
// (3) I 3D – BUDSJETT PER BILDE: tegningen slås av (render = ingenting, så programvare-grafikken ikke fyller tråden), kameraet flyr en
//     liten runde i utsnittet (ikke så langt at et nytt bygges – Gå ble prøvd, men utsnittet for gangen bygges i over ett minutt med
//     programvare-grafikk og forstyrret vaktene etter), plantene og gresset settes rundt kameraet (Vegetasjon3d.tving) og regnes på nytt
//     to ganger, og Hakk3d.mål måler tiden i hver krok i KROKER.ramme3d og KROKER.tegn3d: snittet per bilde skal være under BUDSJETT.snitt
//     og ingen krok over BUDSJETT.krok ms i ett bilde (forvarmingen unntatt). SELVTEST: en krok som bruker 80 ms én gang, skal fanges.
// (3b) Plantene regnes i biter over flere bilder (Vegetasjon3d.vekstJobb); SELVTEST: med Hakk3d.biter = false i ett strekk.
// Setter alt tilbake: tegningen, krokene, kameraet, tempo, Hakk3d.biter, Vegetasjon3d.tving og prøvematerialene.
// Claudes forslag (ms). Før rettingen: plantene 45 ms på Dovre-testsiden og 60–90 ms med leir og ekte kartdata; etter: under 12 ms.
const BUDSJETT = { snitt: 8, krok: 35 };
module.exports = {
  navn: 'hakk i 3D (skyggeprogrammer, budsjett per bilde)',
  kjør: async (pg, profil) => {
    const r = await pg.evaluate(async B => {
      const ut = { feil: [] }, ok = (v, t) => { if (!v) ut.feil.push(t); }, vent = ms => new Promise(r => setTimeout(r, ms)), H = window.Hakk3d;
      ok(H && H.mål && H.tall && 'biter' in H, 'Hakk3d mangler (spill/hakk3d.js lastes etter kvalitet.js)');
      if (!H) return ut;
      const i3d = typeof på3d !== 'undefined' && på3d && typeof R3 !== 'undefined' && R3 && R3.ut && R3.renderer && window.THREE;
      if (!i3d) { ut.i3d = false; return ut; }
      const R = R3, rend = R.renderer, gl = rend.getContext(), lp0 = gl.linkProgram, render0 = rend.render, tempo0 = tempo, biter0 = H.biter, på0 = H.på;
      let link = 0; gl.linkProgram = function (p) { link++; return lp0.call(this, p); };
      try {
        // (2) programmene
        const sc = new THREE.Scene(), geo = new THREE.BoxGeometry(1, 1, 1), nr = Math.floor(Math.random() * 1e6);
        const prøv = (n, holdPå) => { H.på = holdPå; const m1 = new THREE.MeshBasicMaterial({ color: 0x334455 }); m1.defines = { UT12_PROVE: n }; const me = new THREE.Mesh(geo, m1); sc.add(me);
          rend.compile(sc, R.cam); H.holdNå(R); sc.remove(me); m1.dispose();
          const m2 = new THREE.MeshBasicMaterial({ color: 0x334455 }); m2.defines = { UT12_PROVE: n }; me.material = m2; sc.add(me);
          const før = link; rend.compile(sc, R.cam); const nye = link - før; sc.remove(me); m2.dispose(); return nye; };
        ut.medHold = prøv(nr, true); ut.utenHold = prøv(nr + 1, false); H.på = på0; geo.dispose();
        ok(ut.medHold === 0, 'et likt materiale etter en frigjøring lagde et nytt skyggeprogram (' + ut.medHold + ') – holdet virker ikke');
        ok(ut.utenHold === 1, 'selvtest: uten holdet skulle det komme ett nytt program (' + ut.utenHold + ')');
        // (3) budsjettet: kameraet flyr en liten runde i utsnittet (ikke så langt at et nytt bygges), plantene og gresset settes rundt
        // kameraet (Vegetasjon3d.tving) og regnes på nytt to ganger
        if (!/render/.test(window.__UT12_UTEN || '')) rend.render = function () {}; tempo = 1; H.biter = true;
        const V3 = window.Vegetasjon3d, b0 = { x: R.bane.x, y: R.bane.y, yaw: R.bane.yaw };
        if (V3) { V3.tving = true; if (V3.nyVekst) V3.nyVekst(); }
        await vent(400);
        const t0 = link, komp = setInterval(() => { try { rend.compile(R.scene, R.cam); } catch (e) {} }, 500);
        H.mål(true);
        for (let k = 0; k < 8; k++) { await vent(450); R.bane.yaw += .25; R.bane.x += 6; if ((k === 2 || k === 5) && V3 && V3.nyVekst) { V3.nyVekst(); R.gressSenter = null; } }
        clearInterval(komp);
        const T = H.tall(); H.mål(false);
        ut.bilder = T.n; ut.snitt = +T.snitt.toFixed(2); ut.maks = +T.maks.toFixed(1); ut.nyeProgrammer = link - t0;
        ut.forvarm = +(H.varmTid() || 0).toFixed(0); ut.verst = T.kroker.slice(0, 4).map(k => k.k.slice(0, 50) + ' ' + k.maks.toFixed(1) + ' ms');
        const over = T.kroker.filter(k => k.maks > B.krok && !/forvarmKrok/.test(k.k));
        ok(T.n >= 20, 'for få bilder målt (' + T.n + ')');
        ok(T.snitt < B.snitt, 'krokene bruker ' + T.snitt.toFixed(1) + ' ms per bilde i snitt (budsjett ' + B.snitt + ')');
        ok(!over.length, 'kroker over ' + B.krok + ' ms i ett bilde: ' + over.map(k => k.k.slice(0, 60) + ' ' + k.maks.toFixed(0)).join('; '));
        // (3b) plantene regnes i biter (her 0,3 ms per bilde, så det synes også der det er få planter): rett etter en ny start skal jobben
        // gå over flere bilder (med biter av: i ett strekk – selvtest)
        const biterSett = async (b) => { H.biter = b; H.vekstMs = .3; V3.nyVekst(); let sett = 0; for (let k = 0; k < 20; k++) { await new Promise(r => requestAnimationFrame(r)); if (V3.vekstJobb()) sett++; } return sett; };
        if (V3 && V3.vekstJobb && V3.nyVekst && R.ut && R.ut.vegKart) { ut.planteBiter = await biterSett(true); ut.planteStrekk = await biterSett(false); H.biter = true; H.vekstMs = null;
          ok(ut.planteBiter > 0, 'plantene rundt deg ble regnet i ett strekk (ingen bilder med jobben i gang)');
          ok(ut.planteStrekk === 0, 'selvtest: med biter av skulle jobben være ferdig i samme bilde (' + ut.planteStrekk + ')'); }
        else ut.planteBiter = 'ikke prøvd (ingen planter her)';
        R.bane.x = b0.x; R.bane.y = b0.y; R.bane.yaw = b0.yaw;
        // selvtest: en krok som bruker 80 ms én gang skal fanges av målingen
        let brukt = false; const tung = () => { if (brukt) return; brukt = true; const s = performance.now(); while (performance.now() - s < 80); };
        KROKER.ramme3d.push(tung); H.mål(true); await vent(600); const T2 = H.tall(); H.mål(false); const i = KROKER.ramme3d.indexOf(tung); if (i >= 0) KROKER.ramme3d.splice(i, 1);
        ut.selvtestKrok = +((T2.kroker[0] || {}).maks || 0).toFixed(0);
        ok(T2.kroker.some(k => k.maks > B.krok), 'selvtest: en krok på 80 ms ble ikke sett (' + ut.selvtestKrok + ')');
      } finally {
        gl.linkProgram = lp0; rend.render = render0; tempo = tempo0; H.biter = biter0; H.vekstMs = null; H.på = på0; H.mål(false);
        if (window.Vegetasjon3d) Vegetasjon3d.tving = false;
      }
      return ut;
    }, BUDSJETT);
    return { ok: !r.feil.length, tekst: (r.feil.length ? r.feil.join(' | ') : r.i3d === false ? 'Hakk3d finnes (3D er av – programmer og budsjett ikke prøvd)' : `holdet virker (likt materiale: ${r.medHold} nye, selvtest ${r.utenHold}); ${r.bilder} bilder mens kameraet fløy: ${r.snitt} ms i snitt, verste bilde ${r.maks} ms, ${r.nyeProgrammer} nye programmer; plantene over ${r.planteBiter} bilder; selvtest ${r.selvtestKrok} ms fanget`) + (r.ventetPåBygging != null ? `; ventet ${r.ventetPåBygging} s på 3D etterpå` : ''), data: r };
  },
};
