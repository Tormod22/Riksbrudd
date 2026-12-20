'use strict';
// VAKT «fotorealistisk bilde» (20. des, brukeren: «Jeg ønsker at alt skal se fotorealistisk ut»; spill/foto3d.js). I testene er det av.
// Vakta ser at knappen finnes, at det ikke er på av seg selv, og – i 3D – slår «Lys og skygger» og «Fotorealistisk» på: lyssatte
// materialer får riktig lys (uFoto.x = 1), sola ganges opp og himmellyset ned rett før bildet tegnes, etterbehandlingen har
// kontaktskygger, bakkens teksturer byttes til fotografiene, bildet tegnes uten GL-feil og er et annet bilde enn uten. Slås det av
// igjen, er solstyrken, himmellyset, teksturene og bildet tilbake (selvtest: bildet med og uten skal være forskjellige).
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
      const les = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, p = new Uint8Array(4); let s = 0; for (const [x, y] of [[.5, .5], [.3, .4], [.7, .4], [.3, .7], [.7, .7], [.5, .25]]) { gl.readPixels(Math.floor(w * x), Math.floor(h * y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); s += p[0] * 3 + p[1] * 5 + p[2]; } return s; };
      const tegn = () => { R.målGanger = null; R.lysTid = null; tegn3d(); tegn3d(); const v = les(); R.målGanger = mg; return v; };
      try {
        KVAL.bytt('høy'); KVAL.effekter(true, false); while (gl.getError()) { /* tøm */ }
        // (de første bildene etter at effektene er slått på, er ikke like de neste: skyggekartet og etterbehandlingen kommer i gang)
        tegn(); tegn(); const uten = tegn(), sol0 = R.sol.intensity, him0 = R.himmelLys.intensity;
        krev(F.U[0] === 0, 'uFoto.x skal være 0 når det er av');
        F.sett(true, false); krev(F.valgt() && F.på(), 'ble ikke slått på');
        const med = tegn();
        krev(F.U[0] === 1 && F.U[1] > .3 && F.U[1] < 1.5, 'uFoto ble ikke satt: ' + [...F.U]);
        const dag = 1 - Math.max(0, Math.min(1, window.NATT && NATT.mørke != null ? NATT.mørke : 0));
        if (dag > .5) krev(R.sol.intensity > sol0 * 1.3 && R.himmelLys.intensity < him0 * 1.001, `sola ble ikke sterkere enn himmellyset (${sol0.toFixed(2)} -> ${R.sol.intensity.toFixed(2)}, ${him0.toFixed(2)} -> ${R.himmelLys.intensity.toFixed(2)})`);
        const fs = window.Filtre && Filtre.sjekk ? Filtre.sjekk() : null; if (fs && fs.standard) krev(fs.ao === true, 'etterbehandlingen har ikke kontaktskygger: ' + JSON.stringify(fs));
        krev(gl.getError() === 0, 'GL-feil med fotorealistisk bilde på');
        krev(Math.abs(med - uten) > 30, `bildet er likt med og uten (${uten} / ${med})`);
        // bakkens fototeksturer: hentes første gang (venter litt), og de tegnede kommer tilbake når det slås av
        for (let q = 0; q < 40 && !Lys3d.atlasFoto; q++) { await new Promise(r => setTimeout(r, 150)); Lys3d.nyttAtlas(); }
        ut.atlas = !!Lys3d.atlasFoto; if (Lys3d.atlasKilde) krev(Lys3d.atlasFoto === true, 'bakkens fototeksturer ble ikke hentet');
        F.sett(false, false); tegn(); const etter = tegn();
        krev(F.U[0] === 0 && !F.på(), 'ble ikke slått av');
        krev(Math.abs(R.sol.intensity - sol0) < .01 * Math.max(.05, sol0) && Math.abs(R.himmelLys.intensity - him0) < .01 * him0, `lyset kom ikke tilbake (${R.sol.intensity} / ${sol0}, ${R.himmelLys.intensity} / ${him0})`);
        krev(!Lys3d.atlasFoto, 'de tegnede bakketeksturene kom ikke tilbake');
        // (skyer, vann og gress beveger seg litt mellom bildene – derfor ikke helt likt)
        krev(Math.abs(etter - uten) < Math.max(12, Math.abs(med - uten) * .5), `bildet er ikke som før etterpå (${uten} / ${med} / ${etter})`);
        krev(gl.getError() === 0, 'GL-feil etter at det ble slått av');
        ut.målt = { uten, med, etter, sol: [sol0, R.sol.intensity] };
      } catch (e) { ut.feil.push('unntak: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
      finally { try { F.sett(false, false); KVAL.effekter(fxFør, false); KVAL.bytt(nivå); R.målGanger = mg; R.lysTid = null; tegn3d(); } catch (e) { /* ryddingen */ } tempo = tempoFør; }
      return ut;
    });
    return { ok: !d.feil.length, tekst: d.feil.length ? d.feil.join('; ') : (d.merk ? d.merk : 'på og av uten GL-feil, sola sterkere enn himmellyset, kontaktskygger, fototeksturer ' + (d.atlas ? 'hentet' : 'ikke prøvd') + ', bildet som før etterpå ' + JSON.stringify(d.målt)) };
  } };
