// Vakt for pakka «én felles takt for grensesnittet» (ut12-takt, 29. nov natt: spill/takt.js og modulene som er flyttet over til den).
// Måler i ca. 3 s mens spillet står som det er: (1) hvor mange tidtakere (setTimeout/setInterval) som går per sekund – Takt.tell teller
// alle, uansett hvem som laget dem – og hvor mange takter den felles takten bruker; (2) hvor mange DOM-skrivinger (MutationObserver-
// poster) det blir per sekund; (3) at ingen jobb i takten feilet underveis; (4) at Takt.tekst/klasse skriver bare når noe er endret.
// Budsjettene er Claudes forslag (målt 29. nov i testmodus: ca. 22–26 tidtakere og 7–36 skrivinger per sekund; før pakka ca. 280 og 53).
// SELVTEST (feil lagt inn med vilje): en setInterval hvert 10. ms som skriver ny tekst – vakta MÅ finne den (både tidtakere og
// skrivinger over budsjettet). Setter alt tilbake (prøveelementet og tidtakeren fjernes).
module.exports = {
  navn: 'én felles takt for grensesnittet (ut12-takt)',
  kjør: async (pg, profil) => {
    const d = await pg.evaluate(async mob => {
      const ut = { feil: [] }, ok = (v, t) => { if (!v) ut.feil.push(t); };
      const T = window.Takt;
      if (!T || !T.tell || !T.plan || !T.hver) return { mangler: true };
      // Claudes forslag: høyst så mange tidtakere, takter og DOM-skrivinger per sekund (telefon litt mer: flere lapper flyttes)
      const B = { tidtakere: 45, takter: 21, dom: mob ? 55 : 45 };
      ut.budsjett = B;
      const vent = ms => new Promise(r => setTimeout(r, ms));
      async function mål(ms) {
        const t0 = { tidtakere: T.tell.tidtakere, takter: T.tell.takter }, f0 = T.plan.jobber.map(j => [j, j.feil]); let n = 0;
        const hvem = new Map(), navn = x => { const e = x && (x.nodeType === 1 ? x : x.parentElement); let s = ''; for (let y = e, k = 0; y && k < 3; y = y.parentElement, k++) s = (y.id ? '#' + y.id : y.tagName.toLowerCase()) + (s ? '>' + s : ''); return s || '?'; };
        const tell = l => { n += l.length; for (const m of l) { const k = navn(m.target) + ' ' + m.type + (m.attributeName ? ':' + m.attributeName : ''); hvem.set(k, (hvem.get(k) || 0) + 1); } };
        const o = new MutationObserver(tell); o.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
        const s0 = performance.now(); await vent(ms); tell(o.takeRecords()); o.disconnect(); const sek = (performance.now() - s0) / 1000;
        const feilet = f0.filter(([j, f]) => j.feil > f).map(([j]) => j.navn + ': ' + String(j.sisteFeil && j.sisteFeil.message || j.sisteFeil).slice(0, 80));
        return { tidtakere: +((T.tell.tidtakere - t0.tidtakere) / sek).toFixed(1), takter: +((T.tell.takter - t0.takter) / sek).toFixed(1), dom: +(n / sek).toFixed(1), feilet, hvem: [...hvem].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ' ' + v) };
      }
      const sjekk = (m, navn) => { const f = [];
        if (m.tidtakere > B.tidtakere) f.push(`${navn}: ${m.tidtakere} tidtakere per s (budsjett ${B.tidtakere})`);
        if (m.takter > B.takter) f.push(`${navn}: ${m.takter} takter per s (budsjett ${B.takter})`);
        if (m.dom > B.dom) f.push(`${navn}: ${m.dom} DOM-skrivinger per s (budsjett ${B.dom}; mest: ${m.hvem.join(', ')})`);
        if (m.feilet.length) f.push(`${navn}: jobber feilet: ${m.feilet.join('; ')}`);
        return f; };
      let prøve = null, rogue = 0;
      // i 3D slås tegningen av mens det måles: testmaskinen tegner i programvare (sekunder per bilde), og da får tidtakerne nesten
      // ikke gå – verken spillets eller selvtestens. Med tegningen av måles det grensesnittet gjør, som på en maskin med grafikkort.
      const R = typeof R3 !== 'undefined' && R3 && R3.renderer && typeof på3d !== 'undefined' && på3d ? R3.renderer : null, render0 = R ? R.render : null;
      if (R) R.render = function () {};
      ut.i3d = !!R;
      try {
        ut.jobber = T.plan.jobber.length; ok(ut.jobber >= 60, 'for få jobber i den felles takten: ' + ut.jobber);
        await vent(600);
        ut.nå = await mål(3000); for (const f of sjekk(ut.nå, 'spillet')) ut.feil.push(f);
        // skriv bare når noe er endret
        prøve = document.createElement('div'); prøve.id = 'taktprove'; prøve.hidden = true; document.body.appendChild(prøve);
        { const o = new MutationObserver(() => {}); o.observe(prøve, { childList: true, attributes: true, characterData: true, subtree: true });
          T.tekst(prøve, 'a'); T.tekst(prøve, 'a'); T.klasse(prøve, 'x', true); T.klasse(prøve, 'x', true); T.skjul(prøve, true); T.attr(prøve, 'data-a', '1'); T.attr(prøve, 'data-a', '1');
          ut.prøveSkriv = o.takeRecords().length; o.disconnect(); ok(ut.prøveSkriv === 3, 'Takt.tekst/klasse/skjul/attr skrev ikke bare ved endring: ' + ut.prøveSkriv + ' poster (skulle vært 3)'); }
        // SELVTEST: en tidtaker hvert 10. ms som skriver ny tekst hver gang – må bli funnet
        let k = 0; rogue = setInterval(() => { prøve.textContent = 'tikk ' + (k++); }, 10);
        ut.selvtest = await mål(1500); clearInterval(rogue); rogue = 0;
        const fs = sjekk(ut.selvtest, 'selvtest');
        ok(fs.some(f => /tidtakere/.test(f)) && fs.some(f => /DOM-skrivinger/.test(f)), 'SELVTEST: en tidtaker hvert 10. ms som skriver, ble ikke funnet: ' + JSON.stringify(ut.selvtest));
      } catch (e) { ut.feil.push('unntak: ' + String(e && e.stack || e).slice(0, 300)); }
      finally { if (rogue) clearInterval(rogue); if (prøve) prøve.remove(); if (R) R.render = render0; }
      return ut;
    }, profil !== 'PC');
    if (d.mangler) return { ok: false, tekst: 'mangler: window.Takt', data: d };
    return { ok: !d.feil.length, tekst: (d.feil.length ? 'FEIL: ' + d.feil.join('; ') + ' – ' : 'ok – ') + (d.i3d ? '3D (tegningen av under målingen); ' : '2D; ') + `${d.jobber} jobber i takten; nå ${d.nå.tidtakere} tidtakere/s (${d.nå.takter} takter/s), ${d.nå.dom} DOM-skrivinger/s; selvtest ${d.selvtest ? d.selvtest.tidtakere + ' tidtakere/s, ' + d.selvtest.dom + ' skrivinger/s (funnet)' : '?'}`, data: d };
  },
};
