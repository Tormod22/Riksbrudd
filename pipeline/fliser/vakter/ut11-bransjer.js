'use strict';
// VAKT for «bransjer» (ut11, 28. nov – brukeren: «rett punktene som ikke er løst»: gass, kraft, verft, bryggeri og kjemi hadde ingen
// produksjonsregel, så et slikt industribygg kunne bare tas over som lager/verksted).
// (1) Et prøvehus per bransje 250–650 m fra leiren tas i bruk som fabrikk (kommandolaget) og får sin maskin (fb_gassanlegg, fb_verft,
//     fb_kraftstasjon, fb_bryggeri, fb_kjemianlegg). (2) Med råvare og folk lager de propan, sjarker, øl og medisin i én spilltime, og
//     kraftstasjonen gir 60 kW. (3) BransjeSpill: propanen går på tanken, øl og medisin i hyllene (tinglageret). (4) En ferdig sjark fra
//     verftet tas i stedet for pengene når en sjark kjøpes (Sjo.kjøp). (5) Leir-menyen (fanen Lager) har «Bransjene». (6) Delene i
//     byggesettet (gass, bryggeri, kjemi) finnes som maskiner, i fanen Maskiner og med ikon. Selvtest: et lagerbygg kan ikke bli fabrikk.
// Setter alt tilbake: prøvehusene, byggene, lageret, dieselen, pengene, tinglageret, fabrikklagringen, Leir-menyen, kameraet.
module.exports = {
  navn: 'ut11-bransjer (gass, kraft, verft, bryggeri og kjemi som fabrikk)',
  kjør: async (pg) => {
    const r = await pg.evaluate(async () => {
      const ut = { feil: [] }, ok = (v, t) => { if (!v) ut.feil.push(t); }, vent = ms => new Promise(r => setTimeout(r, ms));
      const FB = window.Fabrikkbygg, FS = window.FabrikkbyggSpill, P2 = window.Plantegning2D, PR = window.Produksjon, BR = window.Bransjer, BRS = window.BransjeSpill, LB = window.Leir;
      if (!FB || !FS || !P2 || !PR || !BR || !BRS || !window.LeirSpill) { ut.feil.push('Fabrikkbygg/FabrikkbyggSpill/Plantegning2D/Bransjer/BransjeSpill mangler'); return ut; }
      const l = LeirSpill.tilstand(), S = OppstartSpill.tilstand(); if (!l || !S) { ut.feil.push('ingen leir'); return ut; }
      const TS = window.TinglagerSpill, Tg = TS && TS.klar && TS.klar() ? TS.T() : null;
      const før = { ider: new Set(l.bygg.map(b => b.id)), lager: JSON.stringify(l.lager), drivstoff: l.drivstoff, penger: S.penger, kam: { x: kam.x, y: kam.y, m: kam.m },
        fokus: P2.S.fokus, etasje: P2.S.etasje, D: JSON.stringify(FS.tilstand()), lagret: localStorage.getItem(FS.NØKKEL), T: Tg ? JSON.stringify(Tg) : null,
        meny: !!document.querySelector('#leirmeny.på') };
      const i3d = typeof på3d !== 'undefined' && på3d, prøve = [];
      const hus = async (i, dx, dy, ind) => { const x = S.leir.x + dx, y = S.leir.y + dy, Pv = [[x, y], [x + 34, y], [x + 34, y + 20], [x, y + 20]], e = { i, t: 6, h: 8, ind };
        P2.prøvehus(Pv, e); prøve.push(i); if (!P2.hus(i)) P2.nyttHus(Pv, e, 0); return { Pv, e }; };
      const BRANSJE = { 4: 'gassanlegg', 9: 'verft', 10: 'kraftstasjon', 13: 'bryggeri', 14: 'kjemianlegg' };
      try {
        // selvtest: et lagerbygg får ingen maskin
        await hus(991100, 240, -80, 11); const V11 = FS.vurder(991100); ut.lager = V11.v && V11.v.feil; ok(V11.v && !V11.v.ok && /lager eller verksted/.test(V11.v.feil), 'lagerbygget ble godtatt som fabrikk: ' + JSON.stringify(V11.v));
        // (1) ett prøvehus per bransje
        const M = {}; let n = 0;
        for (const [ind, mt] of Object.entries(BRANSJE)) { const i = 991110 + n; await hus(i, 250 + n * 90, 60, +ind); n++;
          const V = FS.vurder(i); ok(V.v && V.v.ok, `${mt}: bygget kan ikke tas i bruk (${V.v && V.v.feil})`);
          const svar = FS.kjør({ type: 'fabrikkbygg', hus: i });
          const b = l.bygg.find(q => q.fabrikk === i); M[mt] = b; ok(b && b.type === FB.typeFor(mt), `${mt}: maskinen kom ikke i leiren (${JSON.stringify(svar)})`); }
        ut.maskiner = Object.entries(M).map(([k, b]) => k + ':' + (b ? b.type : '–'));
        // (2) én time i drift med råvare og folk (bare fabrikkmaskinene teller; andre maskiner i leiren får også gå)
        Object.assign(l.lager, { olje: 10, tre: 20, stål: 10, korn: 10 }); const før2 = { propan: l.lager.propan || 0, båt: l.lager.båt || 0, øl: l.lager.øl || 0, medisin: l.lager.medisin || 0 };
        for (const b of Object.values(M)) if (b) { b.igjen = 0; b.av = false; b.hp = 1; }
        const st = PR.steg(PR.ny(), l, 60, { kraft: 40 }); ut.status = Object.fromEntries(Object.entries(M).map(([k, b]) => [k, b && st.status[b.id] ? st.status[b.id].tekst : '–']));
        ut.laget = Object.fromEntries(Object.keys(før2).map(v => [v, Math.round(((l.lager[v] || 0) - før2[v]) * 1000) / 1000]));
        ok(ut.laget.propan > .05 && ut.laget.båt > .01 && ut.laget.øl > .5 && ut.laget.medisin > .3, 'fabrikkene laget ikke varene: ' + JSON.stringify(ut.laget) + ' ' + JSON.stringify(ut.status));
        ut.kw = M.kraftstasjon && st.status[M.kraftstasjon.id] ? st.status[M.kraftstasjon.id].kw : 0; ok(ut.kw >= 59, 'kraftstasjonen gir ikke strøm: ' + ut.kw);
        // (3) propan på tanken, øl og medisin i hyllene
        if (!(LB.kapasitet(l) > 100)) l.bygg.push({ id: Math.max(0, ...l.bygg.map(q => q.id)) + 1, type: 'drivstofftank', x: S.leir.x + 30, y: S.leir.y - 30, ret: 0, igjen: 0, totalt: 60, hp: 1, nivå: 1, pris: 0 });
        const kap = LB.kapasitet(l); l.drivstoff = Math.max(0, kap - 40); l.lager.propan = .2; l.lager.øl = 4; l.lager.medisin = 2;
        const øl0 = BRS.iHylla('øl'), med0 = BRS.iHylla('smertestillende'), d0 = l.drivstoff;
        BRS.steg(60); ut.tank = Math.round(l.drivstoff - d0); ut.hylla = { øl: BRS.iHylla('øl') - øl0, medisin: BRS.iHylla('smertestillende') - med0 };
        ok(ut.tank >= 19, `propanen kom ikke på tanken (${ut.tank} l, plass ${kap})`);
        if (TS && TS.klar && TS.klar()) ok(ut.hylla.øl >= 24 && ut.hylla.medisin >= 20, 'øl/medisin kom ikke i hyllene: ' + JSON.stringify(ut.hylla)); else ut.hylla = 'tinglageret ikke klart';
        // (4) sjøsetting av en ferdig sjark: kjøpet tar båten, ikke pengene
        if (window.Sjo && Sjo.kjøp && Sjo.kjøp.verft) { l.lager.båt = 1.3; const SS = { båter: [] }; let betalt = 0;
          const rk = Sjo.kjøp(SS, 'sjark', { størrelse: 'liten', x: S.leir.x, y: S.leir.y, i: 0, navn: 'Prøvekai' }, kr => { betalt += kr; return true; });
          ut.sjark = { båt: !!(rk && rk.båt), igjen: Math.round(l.lager.båt * 10) / 10, betalt }; ok(rk && rk.båt && betalt === 0 && Math.abs(l.lager.båt - .3) < 1e-6, 'sjøsettingen tok ikke sjarken fra verftet: ' + JSON.stringify(ut.sjark));
          const rk2 = Sjo.kjøp(SS, 'sjark', { størrelse: 'liten', x: S.leir.x, y: S.leir.y, i: 0, navn: 'Prøvekai' }, kr => { betalt += kr; return true; }); ok(rk2 && rk2.båt && betalt > 0, 'uten ferdig sjark skulle kjøpet koste penger'); }
        else ok(false, 'Sjo.kjøp er ikke pakket inn (sjøsettingen mangler)');
        // (5) Leir-menyen, fanen Lager: «Bransjene»
        if (!i3d) { const kn = document.getElementById('leirknapp'); if (kn && !før.meny) kn.click(); await vent(400); if (LeirSpill.fane) LeirSpill.fane('lager'); await vent(1300);
          const li = document.getElementById('bransjeliste'); ut.meny = li ? li.children.length : 0; ok(ut.meny >= 5, 'Leir-menyen mangler «Bransjene» (' + ut.meny + ' linjer)'); }
        // (6) delene i byggesettet
        const ikon = t => !!(window.Ikoner && Ikoner.BYGG[t] && Ikoner.har(Ikoner.BYGG[t])), fane = t => !window.ByggesettRegler || ByggesettRegler.MASKINFANE.includes(t);
        ut.deler = ['bs_kompressor', 'bs_bryggekjele', 'bs_reaktor'].filter(t => { const B = LB.BYGG[t + '_1']; return !!(B && B.maskin && PR.REGLER.maskiner[B.maskinType]) && ikon(t + '_1') && fane(t); }).length;
        ok(ut.deler === 3, 'delene i byggesettet mangler (maskin, fane eller ikon): ' + ut.deler + ' av 3');
      } catch (e) { ut.feil.push('feil: ' + e.message); }
      finally {
        for (const i of prøve) P2.fjernPrøve(i);
        for (let k = l.bygg.length - 1; k >= 0; k--) if (!før.ider.has(l.bygg[k].id)) l.bygg.splice(k, 1);
        l.lager = JSON.parse(før.lager); l.drivstoff = før.drivstoff;
        const nå = OppstartSpill.tilstand().penger; if (nå < før.penger) OppstartSpill.gi(før.penger - nå); else if (nå > før.penger) OppstartSpill.betal(nå - før.penger);
        const D = FS.tilstand(); for (const k of Object.keys(D.hus)) delete D.hus[k]; Object.assign(D.hus, JSON.parse(før.D).hus); if (før.lagret === null) localStorage.removeItem(FS.NØKKEL); else localStorage.setItem(FS.NØKKEL, før.lagret);
        if (Tg && før.T) { const o = JSON.parse(før.T); for (const k of Object.keys(Tg)) delete Tg[k]; Object.assign(Tg, o); if (TS.lagre) TS.lagre(); }
        if (!før.meny && document.querySelector('#leirmeny.på')) { const kn = document.getElementById('leirknapp'); if (kn) kn.click(); }
        BRS.nullstill(); P2.S.fokus = før.fokus; P2.S.etasje = før.etasje; kam.x = før.kam.x; kam.y = før.kam.y; kam.m = før.kam.m; skitten = true; if (LeirSpill.lagre) LeirSpill.lagre();
      }
      return ut;
    });
    return { ok: r.feil.length === 0, tekst: r.feil.length ? r.feil.join('; ') : `maskiner ${r.maskiner.join(', ')}; laget ${JSON.stringify(r.laget)}, kraft ${r.kw} kW; tank +${r.tank} l, hyller ${JSON.stringify(r.hylla)}; sjark ${JSON.stringify(r.sjark)}; meny ${r.meny} linjer, deler ${r.deler}/3; lagerbygg: «${r.lager}»`, data: r };
  },
};
