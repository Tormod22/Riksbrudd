// VAKT for spilltesten 10. des (PC- og telefontesteren):
// 1. Troppskjemaet sier når en oppgave blir uten folk («Ingen igjen på «hogst» (hogsten stopper)»), og «Opprett» viser prisen.
// 2. Et lag uten radiokontakt viser «uten radiokontakt», ikke høyde og terreng akkurat nå, og ingen styrkemålere.
// 3. «Neste»-lappen: på PC står den til høyre for lagpanelet når de ellers møtes; på telefon løftes nordpila og målestokken over den.
// Alt settes tilbake.
module.exports = {
  navn: 'spilltesten 10. des (troppskjema, lag uten kontakt, Neste-lappen)',
  kjør: async (pg, profil) => {
    const feil = [], lytt = e => feil.push(String(e && e.message || e).slice(0, 200)); pg.on('pageerror', lytt);
    const d = await pg.evaluate(async () => {
      const d = { feil: [] }, krev = (b, t) => { if (!b) d.feil.push(t); }, vent = ms => new Promise(r => setTimeout(r, ms)), $ = id => document.getElementById(id);
      // 1. troppskjemaet
      const F = window.FolkSpill && FolkSpill.tilstand();
      if (F && window.TropperSpill && window.Tropper) {
        const før = F.personer, mal = F.personer[0] || { navn: 'X', alder: 30, yrke: 'bonde', ferd: {}, helse: 1, lojal: .7, seng: false };
        try {
          F.personer = ['frakt', 'kjøkken', 'bygg', 'bygg', 'hogst', 'vakt'].map((o, i) => ({ ...JSON.parse(JSON.stringify(mal)), id: 9100 + i, navn: 'Prøve ' + (i + 1), oppgave: o, helse: 1, ferd: { ...(mal.ferd || {}), bygg: 1, vakt: 1 } }));
          krev(typeof Tropper.stopper === 'function', 'Tropper.stopper mangler');
          TropperSpill.åpne(); await vent(100);
          for (const id of [9104, 9105]) { const r = document.querySelector(`#tropppanel .p[data-person="${id}"]`); if (r && !r.classList.contains('på')) r.click(); await vent(30); }
          const u = document.querySelector('#tropppanel [data-utstyr]'); if (u && !u.classList.contains('på')) u.click(); await vent(60);
          // det dyreste våpenet til én av dem, så troppen koster noe (det vanlige utstyret kan ligge gratis på leirens lager)
          { const sv = document.querySelector('#tropppanel select[data-vapen="9104"]'), dyr = Object.entries(Tropper.VÅPEN).sort((a, b) => (b[1].pris || 0) - (a[1].pris || 0))[0];
            if (sv && dyr) { sv.value = dyr[0]; sv.dispatchEvent(new Event('change')); await vent(80); } }
          const m = $('troppmister'), k = $('troppopprett'); d.mister = m ? m.textContent : ''; d.knapp = k ? k.textContent : '';
          krev(/«hogst» \(hogsten stopper\)/.test(d.mister) && /«vakt»/.test(d.mister), 'troppskjemaet sier ikke at hogsten stopper: «' + d.mister + '»');
          // prisen står på knappen når troppen koster noe (utstyr fra leirens lager er gratis)
          d.sum = (($('troppsum') || {}).textContent || '').match(/Pris: ([\d\s\u00a0]+) kr/); const pris = d.sum ? +d.sum[1].replace(/\D/g, '') : 0; d.sum = pris;
          krev(pris > 0 ? /kr/.test(d.knapp) : !/kr/.test(d.knapp), `«Opprett» og prisen (${pris} kr) er uenige: «${d.knapp}»`);
          krev(/^Velg 2–4 fra leiren/.test(($('troppvelg') || {}).textContent || '') || /^Velg 2–\d+/.test(($('troppvelg') || {}).textContent || ''), 'teksten «Velg …» mangler');
        } catch (e) { d.feil.push('troppskjema: ' + e.message); }
        finally { F.personer = før; const p = $('tropppanel'), l = p && p.querySelector('.lukk'); if (l) l.click(); else if (p) p.classList.remove('på'); await vent(50); }
      } else d.feil.push('FolkSpill/TropperSpill mangler');
      // 2. lag uten radiokontakt
      const s = ENHETER.find(e => e.side === 'blå' && !e.karakter && levende(e)), valgt0 = valgt;
      if (s) { const skjul = q => q === s; KROKER.skjul.push(skjul);
        try { valgt = s; visPanel(); await vent(400); const t = $('psub').textContent, mål = $('pmaal');
          d.utenKontakt = t; krev(/uten radiokontakt/.test(t) && !/moh\./.test(t), 'lag uten kontakt viser ferske tall: «' + t + '»');
          krev(!mål || !mål.classList.contains('på'), 'styrkemålerne vises uten kontakt');
        } finally { const i = KROKER.skjul.indexOf(skjul); if (i >= 0) KROKER.skjul.splice(i, 1); valgt = valgt0; visPanel(); } }
      // 3. Neste-lappen
      const NS = window.NesteSpill || (window.NesteSpill = {}), velg0 = NS.velg, b = document.body;
      try {
        NS.velg = () => ({ tekst: 'Prøvelapp for vakta: gå ut i verden', så: 'Så: en lang forklaring som gjør lappen bred nok til å møte panelet' });
        if (s) { valgt = s; visPanel(); }
        let lapp = null; for (let n = 0; n < 30; n++) { await vent(100); const e = $('nestelapp'); if (e && e.classList.contains('på') && e.getBoundingClientRect().width > 0) { lapp = e; break; } }
        if (!lapp) d.lapp = 'lappen vises ikke her (ingen kommandolinje)';
        else if (b.classList.contains('spill')) {
          const P = $('panel').getBoundingClientRect(); let L = lapp.getBoundingClientRect();
          for (let n = 0; n < 20 && L.left < P.right && L.bottom > P.top; n++) { await vent(100); L = lapp.getBoundingClientRect(); }
          d.lapp = `panel ${Math.round(P.right)}, lapp ${Math.round(L.left)}–${Math.round(L.right)}`;
          krev(!(L.left < P.right - 2 && L.bottom > P.top && L.top < P.bottom) || L.right > innerWidth - 80, 'lagpanelet dekker Neste-lappen (' + d.lapp + ')');
        } else if (b.classList.contains('kort')) {
          let ok = false, np, sk, L; for (let n = 0; n < 20 && !ok; n++) { await vent(100); L = lapp.getBoundingClientRect(); np = $('nordpil') && $('nordpil').getBoundingClientRect(); sk = $('skala') && $('skala').getBoundingClientRect();
            ok = (!sk || !sk.width || sk.bottom <= L.top + 1) && (!np || !np.width || np.bottom <= L.top + 1); }
          d.lapp = `lapp ${Math.round(L.top)}, målestokk ${sk ? Math.round(sk.bottom) : '–'}, nordpil ${np ? Math.round(np.bottom) : '–'}`;
          krev(ok, 'nordpila eller målestokken står under Neste-lappen (' + d.lapp + ')');
        }
      } finally { if (velg0) NS.velg = velg0; else delete NS.velg; valgt = valgt0; visPanel(); await vent(700); }
      return d;
    });
    await pg.waitForTimeout(200); pg.off('pageerror', lytt);
    if (feil.length) d.feil.push('feil i siden: ' + [...new Set(feil)].join(' | '));
    return { ok: !d.feil.length, tekst: d.feil.length ? `${profil}: ${d.feil.join('; ')}` : `${profil}: troppskjema «${(d.mister || '').slice(0, 70)}», knapp «${d.knapp}», uten kontakt «${(d.utenKontakt || '').slice(0, 50)}», ${d.lapp}`, data: d };
  }
};
