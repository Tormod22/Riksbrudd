'use strict';
// VAKT «hakk i 3D» (ut12-hakk3d, 29. nov – brukeren: «Spillet er litt hakkete, fiks det.»; spill/hakk3d.js og rettingene i notatet
// docs/natt/ut12-hakk3d.md).
// (1) Uten 3D: Hakk3d finnes, og plantene rundt deg (vegetasjon3d.js) kan settes i biter (Hakk3d.biter).
// (2) I 3D – SKYGGEPROGRAMMENE: et prøvemateriale lages, tegnes (renderer.compile), frigjøres, og et likt materiale lages på nytt:
//     med holdet (Hakk3d.på) skal det ikke lages et nytt program (gl.linkProgram telles). SELVTEST: med holdet slått av lages det et
//     nytt – ellers ville sjekken ikke se forskjell.
// (3) I 3D – BUDSJETT PER BILDE: tegningen slås av (render = ingenting, så programvare-grafikken ikke fyller tråden), du går i ca. 4 s
//     (tasten W, og to sprang på 14 m så plantene og gresset rundt deg settes på nytt), og Hakk3d.mål måler tiden i hver krok i KROKER.ramme3d og KROKER.tegn3d: snittet per bilde skal være under BUDSJETT.snitt
//     og ingen krok over BUDSJETT.krok ms i ett bilde (før: plantene 60–90 ms hver 12. meter). SELVTEST: en krok som bruker 80 ms én gang,
//     skal fanges. Antall nye skyggeprogrammer mens du går (renderer.compile hvert halve sekund) står i dataene.
// Setter alt tilbake: tegningen, krokene, gangen, tempo, Hakk3d.biter og prøvematerialene.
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
      const R = R3, rend = R.renderer, gl = rend.getContext(), lp0 = gl.linkProgram, render0 = rend.render, tempo0 = tempo, biter0 = H.biter, varPå = !!R.fot, på0 = H.på;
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
        // (3) budsjettet mens du går. sprang(d): flytt deg d m østover (som vakta «gå»: kroppen og kameraet)
        const U = R.ut, sprang = d => { const kr = window.Gange && Gange.kropp && Gange.kropp(); if (!kr || !R.fot) return; const x = kr.x + d, y = kr.y;
          if (Math.abs(x) > U.S - 30) return; R.bane.x = x; R.bane.y = y; kr.x = x; kr.y = y; kr.vx = kr.vy = 0; kr.z = (hoyde3d(U.cx + x, U.cy + y, U) - U.h0) * R.EX; };
        rend.render = function () {}; tempo = 1; H.biter = true;
        if (!R.fot && window.Gange) { Gange.test = true; Gange.start(); }
        await vent(800);
        const t0 = link, komp = setInterval(() => { try { rend.compile(R.scene, R.cam); } catch (e) {} }, 500);
        H.mål(true); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }));
        for (let k = 0; k < 8; k++) { await vent(500); if (R.fot) { R.fot.a += k % 4 < 2 ? .4 : -.4; if (k === 2 || k === 5) sprang(14); } }
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' })); clearInterval(komp);
        const T = H.tall(); H.mål(false);
        ut.bilder = T.n; ut.snitt = +T.snitt.toFixed(2); ut.maks = +T.maks.toFixed(1); ut.nyeProgrammer = link - t0; ut.gikk = !!R.fot;
        ut.forvarm = +(H.varmTid() || 0).toFixed(0); ut.verst = T.kroker.slice(0, 4).map(k => k.k.slice(0, 50) + ' ' + k.maks.toFixed(1) + ' ms');
        const over = T.kroker.filter(k => k.maks > B.krok && !/forvarmKrok/.test(k.k));
        ok(T.n >= 20, 'for få bilder målt (' + T.n + ')');
        ok(T.snitt < B.snitt, 'krokene bruker ' + T.snitt.toFixed(1) + ' ms per bilde i snitt (budsjett ' + B.snitt + ')');
        ok(!over.length, 'kroker over ' + B.krok + ' ms i ett bilde: ' + over.map(k => k.k.slice(0, 60) + ' ' + k.maks.toFixed(0)).join('; '));
        // (3b) plantene regnes i biter (her 0,3 ms per bilde, så det synes også der det er få planter): rett etter et sprang på 14 m skal jobben gå over flere bilder (med biter av: i ett strekk – selvtest)
        const biterSett = async (b) => { H.biter = b; H.vekstMs = .3; sprang(14); let sett = 0; for (let k = 0; k < 20; k++) { await new Promise(r => requestAnimationFrame(r)); if (window.Vegetasjon3d && Vegetasjon3d.vekstJobb && Vegetasjon3d.vekstJobb()) sett++; } return sett; };
        if (window.Vegetasjon3d && Vegetasjon3d.vekstJobb && R.fot && R.ut && R.ut.vegKart) { ut.planteBiter = await biterSett(true); ut.planteStrekk = await biterSett(false); H.biter = true; H.vekstMs = null;
          ok(ut.planteBiter > 0, 'plantene rundt deg ble regnet i ett strekk (ingen bilder med jobben i gang)');
          ok(ut.planteStrekk === 0, 'selvtest: med biter av skulle jobben være ferdig i samme bilde (' + ut.planteStrekk + ')'); }
        else ut.planteBiter = 'ikke prøvd (ingen planter her)';
        // selvtest: en krok som bruker 80 ms én gang skal fanges av målingen
        let brukt = false; const tung = () => { if (brukt) return; brukt = true; const s = performance.now(); while (performance.now() - s < 80); };
        KROKER.ramme3d.push(tung); H.mål(true); await vent(600); const T2 = H.tall(); H.mål(false); const i = KROKER.ramme3d.indexOf(tung); if (i >= 0) KROKER.ramme3d.splice(i, 1);
        ut.selvtestKrok = +((T2.kroker[0] || {}).maks || 0).toFixed(0);
        ok(T2.kroker.some(k => k.maks > B.krok), 'selvtest: en krok på 80 ms ble ikke sett (' + ut.selvtestKrok + ')');
      } finally {
        gl.linkProgram = lp0; rend.render = render0; tempo = tempo0; H.biter = biter0; H.vekstMs = null; H.på = på0; H.mål(false);
        if (!varPå && R.fot && window.Gange) Gange.stopp();
      }
      return ut;
    }, BUDSJETT);
    return { ok: !r.feil.length, tekst: r.feil.length ? r.feil.join(' | ') : (r.i3d === false ? 'Hakk3d finnes (3D er av – programmer og budsjett ikke prøvd)' : `holdet virker (likt materiale: ${r.medHold} nye, selvtest ${r.utenHold}); ${r.bilder} bilder mens du gikk: ${r.snitt} ms i snitt, verste bilde ${r.maks} ms, ${r.nyeProgrammer} nye programmer; plantene over ${r.planteBiter} bilder; selvtest ${r.selvtestKrok} ms fanget`), data: r };
  },
};
