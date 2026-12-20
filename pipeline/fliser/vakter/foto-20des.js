'use strict';
// VAKT «fotorealistisk bilde» (20. des, brukeren: «Jeg ønsker at alt skal se fotorealistisk ut»; spill/foto3d.js). I testene er det av.
// Vakta ser at knappen finnes, at det ikke er på av seg selv, og – i 3D – slår «Lys og skygger» og «Fotorealistisk» på: lyssatte
// materialer får riktig lys (uFoto.x = 1), sola ganges opp og himmellyset ned rett før bildet tegnes, etterbehandlingen har
// kontaktskygger, bakkens teksturer byttes til fotografiene, bildet tegnes uten GL-feil og er et annet bilde enn uten. Slås det av
// igjen, er solstyrken, himmellyset og teksturene tilbake (selvtest: bildet med og uten skal være forskjellige, to ganger).
// Pakke 2: overflatestrukturen (FOTO_FLATE) er med i programmene til modeller og hus, men ikke bakken, og husteksturene er skarpe.
module.exports = {
  navn: 'fotorealistisk bilde',
  kjør: async (pg, profil) => {
    const d = await pg.evaluate(async () => {
      const ut = { feil: [] }, krev = (v, t) => { if (!v) ut.feil.push(t); return !!v; };
      const F = window.Foto3d; if (!krev(F && F.init && F.sett && F.på, 'Foto3d mangler')) return ut;
      krev(document.getElementById('vis-foto'), 'knappen «Fotorealistisk» mangler i ☰');
      krev(!F.valgt() && !F.på(), 'fotorealistisk bilde skal være av i testene til det slås på');
      krev(window.Lys3d && Lys3d.nyttAtlas, 'Lys3d.nyttAtlas mangler');
      for (let q = 0; q < 150 && typeof på3d !== 'undefined' && på3d && typeof R3 !== 'undefined' && R3 && (R3.bygger || !R3.ut); q++) await new Promise(r => setTimeout(r, 200));
      const R = typeof R3 !== 'undefined' && R3, i3d = !!(R && R.ut && R.mesh && typeof på3d !== 'undefined' && på3d && !R.bygger); ut.i3d = i3d;
      if (!i3d) { ut.merk = '3D er av: bare reglene prøvd'; return ut; }
      // klokka står stille mens det måles (ellers endrer sola og skyene seg litt mellom bildene)
      const fxFør = KVAL.effekterPå, nivå = KVAL.valg, gl = R.renderer.getContext(), mg = R.målGanger, tempoFør = tempo; tempo = 0;
      // lysstyrken midt i bildet og i fire punkter rundt (leses fra lerretet rett etter tegning)
      // (snittet av lysstyrken i et rutenett på 24 × 16 punkter over hele bildet – enkeltpunkter treffer blader som svaier i vinden)
      const les = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, p = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p); let s = 0, n = 0;
        for (let j = 0; j < 16; j++) for (let i = 0; i < 24; i++) { const o = (Math.floor((j + .5) / 16 * h) * w + Math.floor((i + .5) / 24 * w)) * 4; s += (p[o] * 3 + p[o + 1] * 5 + p[o + 2]) / 9; n++; } return s / n; };
      const tegn = () => { R.målGanger = null; R.lysTid = null; tegn3d(); tegn3d(); const v = les(); R.målGanger = mg; return v; };
      try {
        KVAL.bytt('høy'); KVAL.effekter(true, false); while (gl.getError()) { /* tøm */ }
        // (de første bildene etter at effektene er slått på, er ikke like de neste: skyggekartet og etterbehandlingen kommer i gang)
        // Det ventes til to bilder etter hverandre er like (høyst 5 s) – ellers er «før»-bildet et annet enn «etter»-bildet uten at noe er galt.
        const stabil = async () => { let v = tegn(); for (let q = 0; q < 25; q++) { await new Promise(r => setTimeout(r, 200)); const n = tegn(); if (Math.abs(n - v) < .5) return n; v = n; } return v; };
        tegn(); tegn(); const uten = await stabil(), sol0 = R.sol.intensity, him0 = R.himmelLys.intensity;
        krev(F.U[0] === 0, 'uFoto.x skal være 0 når det er av');
        F.sett(true, false); krev(F.valgt() && F.på(), 'ble ikke slått på');
        const med = tegn();
        krev(F.U[0] === 1 && F.U[1] > .3 && F.U[1] < 1.5, 'uFoto ble ikke satt: ' + [...F.U]);
        const dag = 1 - Math.max(0, Math.min(1, window.NATT && NATT.mørke != null ? NATT.mørke : 0));
        if (dag > .5) krev(R.sol.intensity > sol0 * 1.3 && R.himmelLys.intensity < him0 * 1.001, `sola ble ikke sterkere enn himmellyset (${sol0.toFixed(2)} -> ${R.sol.intensity.toFixed(2)}, ${him0.toFixed(2)} -> ${R.himmelLys.intensity.toFixed(2)})`);
        const fs = window.Filtre && Filtre.sjekk ? Filtre.sjekk() : null; if (fs && fs.standard) krev(fs.ao === true, 'etterbehandlingen har ikke kontaktskygger: ' + JSON.stringify(fs));
        krev(gl.getError() === 0, 'GL-feil med fotorealistisk bilde på');
        krev(Math.abs(med - uten) > Math.max(.4, .025 * uten), `bildet er likt med og uten (${uten.toFixed(1)} / ${med.toFixed(1)})`);
        // bakkens fototeksturer: hentes første gang (venter litt), og de tegnede kommer tilbake når det slås av
        for (let q = 0; q < 40 && !Lys3d.atlasFoto; q++) { await new Promise(r => setTimeout(r, 150)); Lys3d.nyttAtlas(); }
        ut.atlas = !!Lys3d.atlasFoto; if (Lys3d.atlasKilde) krev(Lys3d.atlasFoto === true, 'bakkens fototeksturer ble ikke hentet');
        // PAKKE 2: ruhet og værslitasje på alt uten egen skyggelegger og på husene (FOTO_FLATE i programmet, bildet hentet), og skarpere
        // hus- og takteksturer (TEKST_K ganger målene i koden) der vinduene fortsatt er «glass» for nattlyset
        for (let q = 0; q < 40 && !F.flateHentet && !F.flateFeil; q++) await new Promise(r => setTimeout(r, 150));
        krev(F.flateHentet === true && F.U[2] > 0 && F.U[3] > 0, 'overflatebildet (foto/flate.jpg) ble ikke hentet: ' + [...F.U]);
        if (R.renderer.capabilities.isWebGL2) { tegn(); let med2 = 0, hus = 0, bakke = 0; const kilde = m => { const pr = R.renderer.properties.get(m), pg2 = pr && (pr.currentProgram || pr.program); return pg2 ? gl.getShaderSource(pg2.fragmentShader) || '' : ''; };
          R.scene.traverse(o => { for (const m of [].concat(o.material || [])) { if (!m || !m.isMaterial) continue; const k = kilde(m); if (k.indexOf('#define FOTO_FLATE') < 0) continue; med2++; if (o === R.mesh) bakke++; if (m.map && m.map.image && m.map.image.width >= 128 && m.customProgramCacheKey && m.customProgramCacheKey() === 'natt-vindu') hus++; } });
          ut.flate = { med: med2, hus }; krev(med2 >= 5, 'ingen materialer har overflatestrukturen (FOTO_FLATE): ' + med2); krev(bakke === 0, 'bakken skal ikke ha overflatestrukturen');
          krev(gl.getError() === 0, 'GL-feil med overflatestrukturen'); }
        { const K = typeof TEKST_K === 'number' ? TEKST_K : 0, glass = c => { const dd = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let q = 0; q < dd.length; q += 4) if (dd[q + 2] - dd[q] > 10 && dd[q] < 158) k++; return k / (dd.length / 4); };
          krev(K >= 2, 'TEKST_K mangler'); const v = vinduTekstur().image, t = treTekstur().image, tk = takTekstur().image, ko = byggTekstur('kontor').image;
          krev(v.width === 64 * K && t.width === 64 * K && tk.width === 64 * K && ko.width === 64 * K, `husteksturene er ikke ${64 * K} punkter brede: ${v.width}, ${t.width}, ${tk.width}, ${ko.width}`);
          const gv = glass(v), gt = glass(t), gk = glass(ko); krev(gv > .08 && gt > .08 && gk > .07, `vinduene har for lite glass for nattlyset: ${gv.toFixed(2)}, ${gt.toFixed(2)}, ${gk.toFixed(2)}`);
          krev(glass(tk) < .01, 'taksteinen skal ikke ha «glass»'); ut.tekst = { K, gv: +gv.toFixed(2) };
          // PAKKE 3: bladverket – to bilder i samme størrelse (hvor det er blad, og lys per blad); krona er tett i midten (ellers blir
          // trærne glisne på avstand) og åpen i kanten, og bladene har ulik lyshet
          const ta = TreDeler.tekstur().image, tf = TreDeler.farge().image, N = ta.width, kk = N / 256, da = ta.getContext('2d').getImageData(0, 0, N, N).data, df = tf.getContext('2d').getImageData(0, 0, N, N).data;
          krev(N === 256 * K && tf.width === N, `bladbildene er ikke ${256 * K} punkter: ${N}, ${tf.width}`);
          const dekning = (r0, r1) => { let n = 0, på = 0; for (let y = 0; y < 128 * kk; y += 2) for (let x = 0; x < 128 * kk; x += 2) { const r = Math.hypot(x / kk - 64, y / kk - 64); if (r < r0 || r >= r1) continue; n++; if (da[(y * N + x) * 4 + 1] > 128) på++; } return på / Math.max(1, n); };
          const inne = dekning(0, 28), kant = dekning(46, 56); krev(inne > .75 && kant > .08 && kant < .8 && inne > kant + .1, `bladklasen skal være tettere i midten enn i kanten: ${inne.toFixed(2)} / ${kant.toFixed(2)}`);
          let lo = 255, hi = 0; for (let y = 20 * kk; y < 108 * kk; y += 3) for (let x = 20 * kk; x < 108 * kk; x += 3) { const o = (Math.floor(y) * N + Math.floor(x)) * 4; if (da[o + 1] < 128) continue; if (df[o] < lo) lo = df[o]; if (df[o] > hi) hi = df[o]; }
          krev(hi - lo > 60, `bladene har ikke ulik lyshet (${lo}–${hi})`);
          { const o = (Math.floor(192 * kk) * N + Math.floor(192 * kk)) * 4; krev(da[o + 1] > 250 && df[o] > 250, 'det tette feltet (stammer) skal være helt hvitt i begge bildene'); }
          ut.tre = { inne: +inne.toFixed(2), kant: +kant.toFixed(2), lys: [lo, hi] }; }
        F.sett(false, false); tegn(); const etter = await stabil();
        krev(F.U[0] === 0 && !F.på(), 'ble ikke slått av');
        krev(Math.abs(R.sol.intensity - sol0) < .01 * Math.max(.05, sol0) && Math.abs(R.himmelLys.intensity - him0) < .01 * him0, `lyset kom ikke tilbake (${R.sol.intensity} / ${sol0}, ${R.himmelLys.intensity} / ${him0})`);
        krev(!Lys3d.atlasFoto, 'de tegnede bakketeksturene kom ikke tilbake');
        // (Bildet etterpå sammenlignes ikke med bildet før: skyskyggene driver med den ekte klokka, og bildet lysner eller mørkner av seg
        // selv i løpet av de minuttene vakta bruker – målt 20. des: «før» 2327 i ett forsøk og 2719 i neste. Det som sier at alt er
        // satt tilbake, er tilstanden over (uFoto, sola, himmellyset, bakkens teksturer). I stedet: slått på en gang til skal bildet
        // igjen bli et annet enn rett før.)
        F.sett(true, false); const med2 = tegn(); krev(Math.abs(med2 - etter) > Math.max(.4, .025 * etter), `andre gang på ga ikke et annet bilde (${etter.toFixed(1)} / ${med2.toFixed(1)})`); F.sett(false, false); tegn();
        krev(gl.getError() === 0, 'GL-feil etter at det ble slått av');
        ut.målt = { uten: +uten.toFixed(1), med: +med.toFixed(1), etter: +etter.toFixed(1), sol: [sol0, R.sol.intensity] };
      } catch (e) { ut.feil.push('unntak: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
      finally { try { F.sett(false, false); KVAL.effekter(fxFør, false); KVAL.bytt(nivå); R.målGanger = mg; R.lysTid = null; tegn3d(); } catch (e) { /* ryddingen */ } tempo = tempoFør; }
      return ut;
    });
    return { ok: !d.feil.length, tekst: d.feil.length ? d.feil.join('; ') : (d.merk ? d.merk : 'på og av uten GL-feil, sola sterkere enn himmellyset, kontaktskygger, fototeksturer ' + (d.atlas ? 'hentet' : 'ikke prøvd') + ', overflater ' + JSON.stringify(d.flate || null) + ', teksturer ' + JSON.stringify(d.tekst || null) + ', blader ' + JSON.stringify(d.tre || null) + ', lysstyrke uten / med / etter ' + JSON.stringify(d.målt)) };
  } };
