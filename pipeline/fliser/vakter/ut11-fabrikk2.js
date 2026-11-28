'use strict';
// VAKT for «ut11-fabrikk2» (28. nov – brukeren: «rett punktene som ikke er løst»).
// (1) STABIL BRANSJE: et prøvehus (industri uten ind) får samme type i forInfo, huspanelet og plantegningens hall; etter «F5» (hurtigminnet
//     tømt, lagringen «riksbrudd-industri» lest på nytt) er typen den samme. En overtatt fabrikk har lagret bransjen sin, og hallen bruker
//     den (Industri.fast) – også når anslaget ville sagt noe annet.
// (2) FABRIKK LENGER UNNA: et sagbruk 6 km fra leiren kan tas i bruk (raden sier «… unna»), maskinene kommer IKKE i leiren, en utpost lages for de
//     stasjonerte folkene, panelet sier hva som mangler («ingen stasjonerte folk», «ingen strøm ved fabrikken»), aggregatet kan kjøpes ved fabrikken,
//     to folk kan sendes dit, maskinen går med egne folk, egen diesel og tømmer i fabrikkens lager (Fjernfabrikk.steg), frakt med lastebil
//     bringer plankene til leiren, lagringen tar med alt, og «Gi opp» legger ned utposten.
// Setter alt tilbake: prøvehus, penger, folk (oppgave og utpost), leirens lager og diesel, lagringen (fabrikkbygg, utpost, industri), kameraet.
module.exports = {
  navn: 'ut11-fabrikk2 (stabil bransje, fabrikk lenger unna)',
  kjør: async (pg) => {
    const r = await pg.evaluate(async () => {
      const ut = { feil: [] }, ok = (v, t) => { if (!v) ut.feil.push(t); }, vent = ms => new Promise(r => setTimeout(r, ms));
      const I = window.Industri, IS = window.IndustriSpill, FS = window.FabrikkbyggSpill, FF = window.Fjernfabrikk, P2 = window.Plantegning2D, PT = window.Plantegning;
      if (!I || !IS || !FS || !FF || !P2 || !window.LeirSpill || !window.Utpost) { ut.feil.push('Industri/IndustriSpill/FabrikkbyggSpill/Fjernfabrikk/Plantegning2D/Utpost mangler'); return ut; }
      const l = LeirSpill.tilstand(), S = OppstartSpill.tilstand(); if (!l || !S) { ut.feil.push('ingen leir'); return ut; }
      const Fo = window.FolkSpill && FolkSpill.tilstand();
      const NØ = ['riksbrudd-fabrikkbygg', 'riksbrudd-utpost', 'riksbrudd-industri'], lagret = Object.fromEntries(NØ.map(k => [k, localStorage.getItem(k)]));
      const før = { ider: new Set(l.bygg.map(b => b.id)), lager: JSON.stringify(l.lager), diesel: l.drivstoff, penger: S.penger, kam: { x: kam.x, y: kam.y, m: kam.m }, fokus: P2.S.fokus, etasje: P2.S.etasje,
        folk: Fo ? Fo.personer.map(p => [p.id, p.oppgave]) : [], utposter: Utpost.liste().map(u => u.id), D: JSON.stringify(FS.tilstand()) };
      const i3d = typeof på3d !== 'undefined' && på3d, prøve = [];
      const hus = async (i, dx, dy, ind) => { const x = S.leir.x + dx, y = S.leir.y + dy, Pv = [[x, y], [x + 34, y], [x + 34, y + 20], [x, y + 20]], e = { i, t: 6, h: 8 }; if (ind) e.ind = ind;
        IS.cache.delete(i); P2.prøvehus(Pv, e); prøve.push(i); if (!P2.hus(i)) P2.nyttHus(Pv, e, 0); if (!i3d) P2.seInn({ Pv, e });
        // i 3D tegnes ikke plantegningen (og hver pause varer et helt 3D-bilde): modellen bygges med en gang
        if (!i3d) for (let k = 0; k < 80; k++) { await vent(150); const h = P2.hus(i); if (h && (h.klar || h.feil)) break; } if (P2.modell) P2.modell(i); skitten = true; await vent(i3d ? 50 : 500); return { Pv, e }; };
      const fraRom = rom => { for (const q of rom) for (const t of I.ALLE) if (I.IND[t].hall === q) return t; return 0; };
      const hallType = i => { const m = P2.modell(i), F = m ? PT.figur(m, 1) : null; return F ? fraRom(F.rom.map(q => q.rolle)) : 0; };
      try {
        // ---------- (1) stabil bransje ----------
        ut.selvtest = fraRom(['sagbruk', 'x']) !== fraRom(['mathall']) || I.IND[1].hall !== I.IND[7].hall; ok(ut.selvtest, 'selvtest: hallene skilles ikke');
        const { Pv, e } = await hus(990981, 220, -140, 0), midt = [Pv[0][0] + 17, Pv[0][1] + 10];
        // vent (høyst 8 s) til omgivelsene er lest fra de faste kildene
        let fast = null; for (let k = 0; k < 40 && !(fast = IS.fastOmg({ i: 990981, X: midt[0], Y: midt[1] })); k++) await vent(200);
        ut.fast = !!fast; if (fast) { IS.cache.delete(990981); P2.fjernPrøve(990981); await hus(990981, 220, -140, 0); }
        const tInfo = I.forInfo({ i: 990981, t: 6, kl: 'industri', h: 8, areal: 680, X: midt[0], Y: midt[1] }), tPanel = I.ALLE.find(t => I.panelNavn(e, Pv) === I.tekst(t)) || 0, tHall = hallType(990981);
        ut.typer = { info: tInfo, panel: tPanel, hall: tHall, fast: ut.fast };
        ok(tInfo && tInfo === tPanel && (i3d || tHall === tInfo), 'ulik type for samme bygg: ' + JSON.stringify(ut.typer));
        if (fast) { ok(I.slåOpp(IS.lager(), { i: 990981 }) === tInfo, 'typen er ikke husket i «riksbrudd-industri»');
          // som etter F5: hurtigminnet tømt (uten å glemme lagringen), lagringen lest på nytt
          await vent(500); Map.prototype.clear.call(IS.cache); IS.lesLager();
          const etter = I.forInfo({ i: 990981, t: 6, kl: 'industri', h: 8, areal: 680, X: midt[0] + 3, Y: midt[1] - 4, moh: 999, tett: 99 }); ut.etterF5 = etter;
          ok(etter === tInfo, `typen etter F5 er en annen (${tInfo} -> ${etter})`); }
        // en overtatt fabrikk har lagret bransjen sin: hallen bruker den (her 7 = mølle, uansett anslag)
        { const D = FS.tilstand(), annen = tInfo === 7 ? 1 : 7; D.hus[990981] = { ind: annen, maskiner: [], navn: 'Prøve', c: midt.map(Math.round) };
          const h = P2.hus(990981); if (h) { h.klar = false; h.m0 = null; h.m = null; }
          ut.fabrikk = { fast: I.forInfo({ i: 990981, t: 6, kl: 'industri', h: 8, X: midt[0], Y: midt[1] }), hall: i3d ? '(3D)' : hallType(990981), ventet: annen };
          ok(ut.fabrikk.fast === annen && (i3d || ut.fabrikk.hall === annen), 'den overtatte fabrikkens bransje brukes ikke: ' + JSON.stringify(ut.fabrikk));
          delete D.hus[990981]; }

        // ---------- (2) fabrikk lenger unna ----------
        const { Pv: Pf } = await hus(990982, 6000, 900, 1), V = FS.vurder(990982); ut.vurder = V.v;
        ok(V.v && V.v.ok && V.fjern, 'et sagbruk 6 km unna kan ikke tas som fabrikk lenger unna: ' + JSON.stringify(V.v));
        if (!i3d) { const el = document.getElementById('fbrad'); ut.radFør = el ? el.textContent : ''; ok(/unna/.test(ut.radFør) && /Ta i bruk som fabrikk/.test(ut.radFør), 'raden sier ikke at fabrikken ligger langt unna: ' + ut.radFør); }
        const n0 = l.bygg.length, u0 = Utpost.liste().length, p0 = OppstartSpill.tilstand().penger;
        FS.kjør({ type: 'fabrikkbygg', hus: 990982 }); const F = FS.fjern(990982);
        ok(F && F.L.bygg.some(b => b.type === 'fb_sagbruk'), 'fabrikken lenger unna ble ikke laget');
        ok(l.bygg.length === n0, 'maskinene i en fabrikk lenger unna havnet i leiren');
        ok(Utpost.liste().length === u0 + 1 && F && F.utpost && Utpost.finn(F.utpost), 'ingen utpost for de stasjonerte folkene');
        ok(p0 - OppstartSpill.tilstand().penger === V.I.kr, 'istandsettingen ble ikke betalt');
        ok(FS.bransjeFor(990982) === 1 && I.forInfo({ i: 990982, t: 6, kl: 'industri', X: Pf[0][0] + 17, Y: Pf[0][1] + 10 }) === 1, 'fabrikkens bransje er ikke lagret');
        let rad = FS.fjernRad(990982); ut.mangler0 = (/Mangler: ([^<]*)/.exec(rad) || [])[1];
        ok(/ingen stasjonerte folk/.test(rad) && /ingen strøm ved fabrikken/.test(rad), 'panelet sier ikke hva som mangler: ' + ut.mangler0);
        // aggregat og folk gjennom kommandolaget
        const p1 = OppstartSpill.tilstand().penger; FS.kjør({ type: 'fabrikkbygg', hus: 990982, handling: 'aggregat' });
        ok(F.L.bygg.some(b => b.type === 'aggregat') && p1 - OppstartSpill.tilstand().penger === Leir.BYGG.aggregat.pris, 'aggregatet ved fabrikken ble ikke kjøpt');
        if (Fo && Fo.personer.length >= 4) { FS.kjør({ type: 'fabrikkbygg', hus: 990982, handling: 'folk' }); const U = Utpost.finn(F.utpost); ut.stasjonert = U ? U.folk.length : 0;
          ok(ut.stasjonert === 2, 'to folk ble ikke sendt til fabrikken: ' + ut.stasjonert); }
        // drift med egne folk, egen diesel og tømmer i fabrikkens lager; frakten bringer plankene til leiren
        for (const b of F.L.bygg) b.igjen = 0; F.L.lager.tømmer = 20; F.L.drivstoff = 200; const dieselLeir = l.drivstoff;
        const s1 = FF.steg(F, 30, { folk: { alle: 3, her: 3, arbeider: 3 }, camp: null }), sb = F.L.bygg.find(b => b.type === 'fb_sagbruk');
        ut.drift = { tekst: s1.status[sb.id] && s1.status[sb.id].tekst, tre: F.L.lager.tre, diesel: F.L.drivstoff };
        ok(s1.status[sb.id] && s1.status[sb.id].går && F.L.lager.tre > 0 && F.L.drivstoff < 200 && l.drivstoff === dieselLeir, 'fabrikken går ikke med egne folk og egen diesel: ' + JSON.stringify(ut.drift));
        F.L.lager.tre = 6; const tre0 = l.lager.tre || 0, T = FF.startFrakt(F, l, { biler: 1, folk: { arbeider: 3 } }); ok(T && T.med === 'bil', 'lastebilen kjører ikke');
        if (T) { const mn = Math.ceil(T.igjen) + 1; FF.steg(F, mn, { folk: { alle: 3, her: 3, arbeider: 3 }, camp: l }); ut.levert = Math.round(((l.lager.tre || 0) - tre0) * 10) / 10;
          ok(ut.levert >= 5.9, 'frakten kom ikke fram med plankene: ' + ut.levert); }
        F.frakt = null;
        // lagringen
        FS.lagre(); const tekst = localStorage.getItem(FS.NØKKEL) || ''; ok(/"fjern"/.test(tekst) && /fb_sagbruk/.test(tekst) && /aggregat/.test(tekst), 'fabrikken lenger unna er ikke lagret');
        FS.lesInn(); const F2 = FS.fjern(990982); ok(F2 && F2.L.bygg.length === F.L.bygg.length && F2.utpost === F.utpost, 'fabrikken lenger unna leses ikke inn igjen');
        // «Gi opp»
        const up = F.utpost; FS.kjør({ type: 'fabrikkbygg', hus: 990982, slipp: true }); ok(!FS.fjern(990982) && !Utpost.finn(up) && !FS.tilstand().hus[990982], '«Gi opp» la ikke ned fabrikken og utposten');
      } catch (er) { ut.feil.push('feil: ' + er.message); }
      finally {
        for (const i of prøve) { P2.fjernPrøve(i); IS.cache.delete(i); }
        for (const u of Utpost.liste().slice()) if (!før.utposter.includes(u.id)) { try { Utpost.fjern(u.id); } catch (e) { /* */ } }
        if (Fo) for (const [id, opp] of før.folk) { const p = Fo.personer.find(q => q.id === id); if (p) p.oppgave = opp; }
        for (let k = l.bygg.length - 1; k >= 0; k--) if (!før.ider.has(l.bygg[k].id)) l.bygg.splice(k, 1);
        l.lager = JSON.parse(før.lager); l.drivstoff = før.diesel;
        const nå = OppstartSpill.tilstand().penger; if (nå < før.penger) OppstartSpill.gi(før.penger - nå); else if (nå > før.penger) OppstartSpill.betal(nå - før.penger);
        for (const k of NØ) { if (lagret[k] === null) localStorage.removeItem(k); else localStorage.setItem(k, lagret[k]); }
        FS.lesInn(); if (window.UtpostSpill && UtpostSpill.les) UtpostSpill.les(); IS.lesLager();
        P2.S.fokus = før.fokus; P2.S.etasje = før.etasje; kam.x = før.kam.x; kam.y = før.kam.y; kam.m = før.kam.m; skitten = true; if (LeirSpill.lagre) LeirSpill.lagre();
      }
      return ut;
    });
    return { ok: r.feil.length === 0, tekst: r.feil.length ? r.feil.join('; ') : `typer ${JSON.stringify(r.typer)}, etter F5 ${r.etterF5}, fabrikkens bransje ${JSON.stringify(r.fabrikk)}; fjern: mangler «${r.mangler0}», stasjonert ${r.stasjonert}, drift ${JSON.stringify(r.drift)}, levert ${r.levert} m³`, data: r };
  },
};
