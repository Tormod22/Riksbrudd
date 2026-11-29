// Vakt «hakk i 2D» (ut12-hakk2d, 29. nov, brukeren: «Spillet er litt hakkete, fiks det.»).
// Setter opp en leir med 18 bygg og 40 folk og lar spillet gå i 2D (60×) med tidtaking rundt hver krok i KROKER.sim og KROKER.tegn,
// i tillegg til hele sim() og tegn() per bilde, lagringen (lagre i lagring.js) og Folk-gangen. Feiler når én krok bruker mer enn
// BUDSJETT per kall (snitt) eller sim/tegn per bilde blir for dyre. Selvtest: en krok som med vilje bruker 6 ms per kall, legges inn
// og må bli funnet (årsak H: en kontroll som aldri slår ut, er ingen kontroll). Sjekker også kartbufferen: når kameraet står stille og
// flisene er ferdige, tegnes bunnen fra bufferen (og tåka/siktfeltene fra TSBUF), og bildet er likt det som tegnes uten.
// Setter alt tilbake: byggene, folkene, kroklistene, tempo, tid, kamera og KARTBUF.av.
// Tallene i BUDSJETT er Claudes forslag – romslige fordi testmaskinen deles (programvaregrafikk, fire kjerner); målet hos spilleren er
// under 0,3 ms per krok og under 4 ms for alle krokene sammen per bilde.
module.exports = {
  navn: 'hakk i 2D (kostnad per krok og bilde, kartbuffer)',
  kjør: async (pg, profil) => {
    const mob = profil !== 'PC';
    const d = await pg.evaluate(async mob => {
      const BUDSJETT = { krokSnitt: mob ? 2.5 : 1.5, krokMaks: mob ? 60 : 40, simBilde: mob ? 10 : 6, tegnKroker: mob ? 24 : 14, lagre: mob ? 40 : 25, feil: 6 };
      const ut = { feil: [], BUDSJETT }, krev = (b, t) => { if (!b) ut.feil.push(t); };
      if (typeof KROKER === 'undefined' || typeof sim !== 'function' || !window.LeirSpill || !window.FolkSpill) return { ...ut, mangler: true };
      const vent = ms => new Promise(r => setTimeout(r, ms));
      const L = LeirSpill.tilstand(), F = FolkSpill.tilstand(), S = OppstartSpill.tilstand();
      const bygg0 = L.bygg.slice(), neste0 = L.neste, pers0 = F.personer.slice(), fn0 = F.neste, lager0 = { ...L.lager }, tempo0 = tempo, tid0 = tid, kam0 = { ...kam };
      const sim0 = KROKER.sim.slice(), tegn0 = KROKER.tegn.slice(), av0 = typeof KARTBUF !== 'undefined' ? KARTBUF.av : null, på3d0 = typeof på3d !== 'undefined' && på3d;
      const M = {};
      const pakk = (liste, navn) => KROKER[liste].map((f, i) => { const k = liste + ' ' + i + ' ' + (navn[i] || ''); const g = function () { const t = performance.now(); try { return f.apply(this, arguments); }
        finally { const dt = performance.now() - t, j = M[k] || (M[k] = { n: 0, ms: 0, maks: 0 }); j.n++; j.ms += dt; if (dt > j.maks) j.maks = dt; } }; for (const p of Object.keys(f)) g[p] = f[p]; return g; });
      // et kort navn på kroken (første linje av koden) – så feilmeldingen sier hvilken krok det gjelder
      const navnAv = l => KROKER[l].map(f => String(f).replace(/\s+/g, ' ').slice(0, 70));
      const kjørRunde = async (sek) => {
        for (const k of Object.keys(M)) delete M[k];
        const nS = navnAv('sim'), nT = navnAv('tegn'); KROKER.sim.splice(0, KROKER.sim.length, ...pakk('sim', nS)); KROKER.tegn.splice(0, KROKER.tegn.length, ...pakk('tegn', nT));
        // hele sim() og tegn() per bilde: målt i en egen løkke med samme dt som 60× ved 60 bilder i sekundet
        const simT = [], tegnT = []; const t0 = performance.now();
        while (performance.now() - t0 < sek * 1000) { let t = performance.now(); sim(60 / 60 / 60); simT.push(performance.now() - t);
          skitten = true; t = performance.now(); tegn(); tegnT.push(performance.now() - t); await new Promise(r => requestAnimationFrame(r)); }
        KROKER.sim.splice(0, KROKER.sim.length, ...sim0); KROKER.tegn.splice(0, KROKER.tegn.length, ...tegn0);
        const snitt = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
        const tegnKr = Object.entries(M).filter(([k]) => k.startsWith('tegn')).reduce((s, [, j]) => s + j.ms, 0) / (tegnT.length || 1);
        return { bilder: simT.length, sim: +snitt(simT).toFixed(2), simMaks: +Math.max(...simT).toFixed(1), tegn: +snitt(tegnT).toFixed(2), tegnKroker: +tegnKr.toFixed(2),
          kroker: Object.entries(M).map(([k, j]) => ({ k, snitt: +(j.ms / j.n).toFixed(3), maks: +j.maks.toFixed(1), n: j.n })).sort((a, b) => b.snitt - a.snitt) };
      };
      try {
        if (på3d0) slå3d(false);
        tempo = 0; await vent(100);
        // ---------- leiren: 18 bygg, 40 folk, sagbruk og fyrkjele med tømmer ----------
        const nyB = (type, dx, dy) => { if (!Leir.BYGG[type]) return; const id = L.neste++; L.bygg.push({ id, type, x: S.leir.x + dx, y: S.leir.y + dy, ret: 0, igjen: 0, hp: 1, nivå: 1, pris: Leir.BYGG[type].pris, mat: {} }); };
        for (let k = 0; k < 6; k++) nyB('brakke', -60 + k * 17, 40);
        nyB('kjøkken', 25, -22); nyB('verksted', -28, -28); nyB('vakttårn', 55, 0); nyB('kontrollrom', 0, -45); nyB('sykestue', -55, 0);
        nyB('aggregat', 75, -10); nyB('aggregat', 75, 0); nyB('lagertelt', -80, -20); nyB('lagertelt', -80, -5); nyB('sagbruk', 70, 70); nyB('fyrkjele', 95, 70); nyB('radiomast', 30, 30);
        const r = FolkRegler.rng(4242), OPP = ['bygg', 'vakt', 'kjøkken', 'verksted', 'fri', 'stell', 'maskin'];
        while (F.personer.length < 40) FolkRegler.nyPerson(F, r, OPP[F.personer.length % OPP.length]);
        L.lager.tømmer = 400;
        kam.x = S.leir.x; kam.y = S.leir.y; kam.m = .6; skitten = true;
        // oppvarming (veikart, fliser), så målt
        await kjørRunde(1.5);
        const a = ut.runde = await kjørRunde(mob ? 4 : 3);
        ut.dyreste = a.kroker.slice(0, 6);
        for (const k of a.kroker) { krev(k.snitt < BUDSJETT.krokSnitt, `${k.k}: ${k.snitt} ms per kall (budsjett ${BUDSJETT.krokSnitt})`);
          krev(k.maks < BUDSJETT.krokMaks, `${k.k}: lengste kall ${k.maks} ms (budsjett ${BUDSJETT.krokMaks})`); }
        krev(a.sim < BUDSJETT.simBilde, `sim() per bilde ${a.sim} ms (budsjett ${BUDSJETT.simBilde})`);
        krev(a.tegnKroker < BUDSJETT.tegnKroker, `KROKER.tegn per bilde ${a.tegnKroker} ms (budsjett ${BUDSJETT.tegnKroker})`);
        // lagringen (lagring.js) – ett kall, uten å endre noe (lagrer det samme)
        if (window.LagringSpill && LagringSpill.lagre) { const t = performance.now(); LagringSpill.lagre(); ut.lagre = +(performance.now() - t).toFixed(1); krev(ut.lagre < BUDSJETT.lagre, `lagre() ${ut.lagre} ms (budsjett ${BUDSJETT.lagre})`); }
        // ---------- selvtest: en krok som med vilje bruker 6 ms per kall må bli funnet ----------
        { const dyr = function vaktSelvtestDyrKrok() { const t = performance.now(); while (performance.now() - t < BUDSJETT.feil); }; KROKER.sim.push(dyr); sim0.push(dyr);
          const b = await kjørRunde(.8); sim0.pop(); KROKER.sim.splice(0, KROKER.sim.length, ...sim0);
          const funnet = b.kroker.find(k => /vaktSelvtestDyrKrok/.test(k.k));
          ut.selvtest = funnet ? { snitt: funnet.snitt, over: funnet.snitt >= BUDSJETT.krokSnitt } : null;
          krev(funnet && funnet.snitt >= BUDSJETT.krokSnitt, 'selvtesten: den dyre kroken ble ikke funnet: ' + JSON.stringify(ut.selvtest)); }
        // ---------- kartbufferen: stille kamera og ferdige fliser -> bunnen fra bufferen, likt bilde ----------
        if (typeof KARTBUF !== 'undefined') {
          tegn0.length = 0; for (const f of KROKER.tegn) tegn0.push(f);
          const lagre = KROKER.tegn.splice(0, KROKER.tegn.length);   // bare kartet (krokene tegner ting som beveger seg)
          const hud = window.tegnHud; let pr = null;
          const bilde = () => { const g = document.getElementById('c').getContext('2d'), w = 200, h = 200, x0 = Math.floor(document.getElementById('c').width / 2 - 100), y0 = Math.floor(document.getElementById('c').height / 2 - 100); return g.getImageData(x0, y0, w, h).data; };
          let ferdig = false; for (let i = 0; i < 60 && !ferdig; i++) { skitten = true; tegn(); skitten = true; tegn(); ferdig = KARTBUF.nøkkel !== '' && FLISLAST.sist && !FLISLAST.sist.reserve && !FLISLAST.sist.toner; if (!ferdig) await vent(250); }
          const treff0 = KARTBUF.treff; skitten = true; tegn(); const medBuf = bilde(); const brukt = KARTBUF.treff > treff0;
          const ts0 = typeof TSBUF !== 'undefined' ? TSBUF.av : null; if (ts0 !== null) TSBUF.av = true;
          KARTBUF.av = true; skitten = true; tegn(); const utenBuf = bilde(); KARTBUF.av = av0; if (ts0 !== null) TSBUF.av = ts0;
          let sum = 0; for (let i = 0; i < medBuf.length; i++) sum += Math.abs(medBuf[i] - utenBuf[i]); const avvik = sum / medBuf.length;
          ut.kartbuffer = { brukt, avvik: +avvik.toFixed(2), lagret: KARTBUF.lagret, treff: KARTBUF.treff, tsTreff: typeof TSBUF !== 'undefined' ? TSBUF.treff : null };
          KROKER.tegn.splice(0, 0, ...lagre);
          krev(brukt, 'kartbufferen ble ikke brukt med stille kamera og ferdige fliser: ' + JSON.stringify(ut.kartbuffer));
          krev(avvik < 2, 'kartet fra bufferen er ikke likt kartet uten buffer (snittavvik ' + avvik.toFixed(2) + ' av 255)');
          // kameraet flyttes: bufferen brukes ikke (nytt utsnitt)
          const t1 = KARTBUF.treff; kam.x += 37; skitten = true; tegn(); krev(KARTBUF.treff === t1, 'kartbufferen ble brukt etter at kameraet flyttet seg');
        }
      } catch (e) { ut.feil.push('unntak: ' + e.message); }
      finally {
        KROKER.sim.splice(0, KROKER.sim.length, ...sim0); KROKER.tegn.splice(0, KROKER.tegn.length, ...tegn0);
        L.bygg.splice(0, L.bygg.length, ...bygg0); L.neste = neste0; F.personer.splice(0, F.personer.length, ...pers0); F.neste = fn0;
        for (const k of Object.keys(L.lager)) if (!(k in lager0)) delete L.lager[k]; Object.assign(L.lager, lager0);
        if (window.FolkgangSpill && FolkgangSpill.nullstill) FolkgangSpill.nullstill();
        if (typeof KARTBUF !== 'undefined') KARTBUF.av = av0;
        tid = tid0; Object.assign(kam, kam0); tempo = tempo0; skitten = true;
        if (på3d0) slå3d(true);
      }
      return ut;
    }, mob);
    if (d.mangler) return { ok: false, tekst: 'KROKER/sim/LeirSpill mangler', data: d };
    const a = d.runde || {};
    const tekst = d.feil.length ? d.feil.slice(0, 8).join(' | ')
      : `${a.bilder} bilder: sim ${a.sim} ms, tegn ${a.tegn} ms (krokene ${a.tegnKroker}); dyreste: ${(d.dyreste || []).slice(0, 3).map(k => k.k.slice(0, 40) + ' ' + k.snitt).join('; ')}; lagre ${d.lagre} ms; selvtest ${JSON.stringify(d.selvtest)}; kartbuffer ${JSON.stringify(d.kartbuffer)}`;
    return { ok: !d.feil.length, tekst, data: d };
  }
};
