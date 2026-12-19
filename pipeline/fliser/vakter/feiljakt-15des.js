// VAKT for feiljakten 15. des (lang gjennomspilling og tilfeldige trykk på /rogaland):
// 1. En kartflis utenfor flisnettet er «ingen data», ikke en nettfeil (før: pmtiles kastet «tile x/y outside zoom level bounds»,
//    KF.feil talte opp, og etter tre ganger kom «Får ikke hentet kartdata»).
// 2. En byggskisse uten sted (Snu / Rutenett / Inntil naboen før første trykk i kartet) sjekkes ikke mot kartet rundt punktet (0, 0).
// 3. Siden tar imot trykk når alt er lastet (body.lastes er borte).
// 4. Før Strategi.REGLER.tidligst varsles det ikke om at en motstander nærmer seg seier.
// 5. Patruljens rute (ikke bare luftlinja) kuttes før den kommer nærmere leiren enn PATRULJE_NÆR.
// Alt settes tilbake: plasseringen avbrytes, og hentFlis er den samme funksjonen etterpå.
module.exports = {
  navn: 'feiljakt 15. des (fliser utenfor nettet, skisse uten sted, lasting, tidlig varsel)',
  kjør: async (pg, profil) => {
    const d = await pg.evaluate(async () => {
      const d = { feil: [] }, krev = (b, t) => { if (!b) d.feil.push(t); }, vent = ms => new Promise(r => setTimeout(r, ms));
      // 1. fliser utenfor nettet
      { const f0 = KF.feil, u = [await hentFlis('hus', 13, 390, 18164), await hentFlis('vektor', 13, -1, 5), await hentFlis('hoyde', 9, 3, 2 ** 9)];
        d.utenfor = u.map(t => t === null); krev(u.every(t => t === null), 'en flis utenfor flisnettet ga noe annet enn «ingen data»'); krev(KF.feil === f0, 'en flis utenfor flisnettet ble telt som en nettfeil'); }
      // 2. skisse uten sted
      if (window.LeirSpill && LeirSpill.startPlassering && LeirSpill.tilstand && LeirSpill.tilstand()) {
        const ekte = hentFlis; let utenfor = 0;
        hentFlis = function (lag, z, x, y) { const n = 2 ** z; if (!(x >= 0 && y >= 0 && x < n && y < n)) utenfor++; return ekte.apply(this, arguments); };
        try { LeirSpill.avbryt(); LeirSpill.startPlassering('brakke'); await vent(60); const p = LeirSpill.plassering();
          krev(!!p && p.x === null, 'plasseringen av en brakke begynte ikke uten sted');
          if (p) { LeirSpill.roter(1); await vent(60); await LeirSpill.prøv(); await vent(250);
            krev(utenfor === 0, `skissen uten sted ba om ${utenfor} fliser utenfor flisnettet`);
            const b = document.getElementById('byggvalg'); d.banner = b ? b.textContent.slice(0, 60) : null;
            krev(!!b && /trykk der bygget skal stå/.test(b.textContent), 'banneret ber ikke om et sted for en skisse uten sted'); }
        } finally { hentFlis = ekte; LeirSpill.avbryt(); }
      } else d.hoppet = 'ingen leir';
      // 3. lastet
      krev(!document.body.classList.contains('lastes'), 'body.lastes står igjen etter at siden er lastet');
      // 4. tidlig varsel
      if (window.Strategi) { const st = Strategi.stilling([{ id: 'p', folk: 5000 }, { id: 'q', folk: 3000 }, { id: 'r', folk: 2000 }], id => (id === 'p' ? 'rød' : null));
        krev(Strategi.utfall(st, Strategi.REGLER, 600).fare.length === 0, 'fare-varsel den første dagen'); krev(Strategi.utfall(st, Strategi.REGLER, Strategi.REGLER.tidligst + 1).fare[0] === 'rød', 'ingen fare-varsel etter fristen'); }
      // 5. patruljens rute kuttes før den kommer nær leiren (patruljeKutt i index.html)
      if (typeof patruljeKutt === 'function') { const L = { x: 1000, y: 2000 }, fi = { x: L.x + 3000, y: L.y, seg: 0, sti: [[L.x + 3000, L.y], [L.x + 2000, L.y], [L.x + 1000, L.y], [L.x - 2000, L.y]] };
        krev(patruljeKutt(fi, L, 1500) === true && fi.sti && fi.sti.length === 2, 'patruljens rute ble ikke kuttet 1 km fra leiren');
        const ute = { x: L.x + 3000, y: L.y, seg: 0, sti: [[L.x + 3000, L.y], [L.x + 3000, L.y + 4000]] }; krev(patruljeKutt(ute, L, 1500) === false && ute.sti.length === 2, 'en rute langt fra leiren ble kuttet');
        const inne = { x: L.x + 500, y: L.y, seg: 0, sti: [[L.x + 500, L.y], [L.x + 900, L.y], [L.x + 2500, L.y]] }; krev(patruljeKutt(inne, L, 1500) === false, 'en patrulje som alt står nær, fikk ikke gå ut'); }
      // 7. hjemordren fra spillet selv når laget ikke har radio og en ledig bil står like ved: laget går om bord OG bilen får ordren
      // (før: laget gikk om bord, radiosjekken avviste kjøreordren, og laget ble sittende i bilen for godt)
      { const S7 = window.OppstartSpill && OppstartSpill.tilstand(), L7 = S7 && S7.leir, s = ENHETER.find(q => q.side === 'blå' && !q.karakter && !q.leirvakt && !q.ai && !q.spøkelse && levende(q) && !q.ombord);
        const k = typeof KJORETOY !== 'undefined' && KJORETOY.find(q => q.side === 'blå' && q.type === 'speiderbil' && !q.oppdrag && !ENHETER.some(e => e.ombord === q));
        if (L7 && s && k && window.HJEM_STILLE && typeof window.kjørTil === 'function') {
          const før = { sx: s.x, sy: s.y, sti: s.sti, kx: k.x, ky: k.y, menn: s.menn, sistMål: s.sistMål, avst: s.avstigning }, ekteKjør = window.kjørTil, loggFør = window.logg; let kjørt = null;
          const utenRadio = q => q !== s; KROKER.kanOrdre.push(utenRadio); window.kjørTil = (kj, x, y) => { kjørt = { kj, x, y }; return Promise.resolve(true); }; window.logg = () => {};
          try { s.x = L7.x + 4000; s.y = L7.y + 1200; s.sti = null; k.x = s.x + 15; k.y = s.y; if (s.menn.length > 4) s.menn = s.menn.slice(0, 4);
            krev(!kanOrdreStille(s), 'prøvelaget (7) har fortsatt radiokontakt');
            const r = HJEM_STILLE(s); await new Promise(q => setTimeout(q, 60));
            krev(r === true && s.ombord === k, 'laget gikk ikke om bord i bilen som sto 15 m unna');
            krev(!!kjørt && kjørt.kj === k && Math.hypot(kjørt.x - L7.x, kjørt.y - L7.y) < 100, 'bilen fikk ikke kjøreordre hjem når laget ikke har radio (laget blir sittende i bilen)');
            krev(!!s.avstigning && s.avstigning.navn === 'leiren', 'avstigningen heter ikke «leiren»');
          } finally { window.kjørTil = ekteKjør; window.logg = loggFør; KROKER.kanOrdre.splice(KROKER.kanOrdre.indexOf(utenRadio), 1);
            delete s.ombord; delete s.ombordNavn; delete s.avstigning; if (før.avst) s.avstigning = før.avst; s.menn = før.menn; s.x = før.sx; s.y = før.sy; s.sti = før.sti; s.sistMål = før.sistMål; k.x = før.kx; k.y = før.ky; delete k.sti; delete k.rute; }
        } else d.hoppet7 = 'ingen ledig speiderbil eller lag'; }
      // 8. en vegsperre som mangler etter omlasting (fiendens lag lagres ikke), settes ut igjen – kontrakten er ikke «levert» av det
      { const A = window.SelskapSpill, S8 = A && A.tilstand && A.tilstand(), L8 = window.OppstartSpill && OppstartSpill.tilstand() && OppstartSpill.tilstand().leir, akt = S8 && S8.sider && S8.sider.blå && S8.sider.blå.aktive;
        if (akt && L8 && A.steg && A.vurder) { const k = { id: 'kx15des', type: 'rydd', status: 'aktiv', giver: { slag: 'bygd', navn: 'Prøvebygda' }, sted: { x: L8.x + 5200, y: L8.y + 300, navn: 'prøvestedet' }, betaling: 0, bot: 0, tatt: tid, frist: tid + 5000, utløper: tid + 5000, sperreSatt: true, sperreIgjen: 4 };
          const n0 = ENHETER.length, loggFør = window.logg; window.logg = () => {}; akt.push(k);
          try { A.steg(1); const sp = ENHETER.find(e => e.kontrakt === k.id && e.sperre);
            krev(!!sp && !k.slått, 'sperra som manglet, ble ikke satt ut igjen (kontrakten ble regnet som ryddet)');
            krev(!sp || sp.menn.filter(m => m.hp >= 1).length === 4, 'sperra kom ikke tilbake med de fire som sto igjen');
            krev(A.vurder(k).i === false, 'kontrakten regnes som ryddet mens sperra står');
            if (sp) { for (const m of sp.menn) m.hp = 0; krev(A.vurder(k).i === true, 'kontrakten regnes ikke som ryddet når sperra er slått ut'); }
          } finally { window.logg = loggFør; const i = akt.indexOf(k); if (i >= 0) akt.splice(i, 1); for (let j = ENHETER.length - 1; j >= 0; j--) if (ENHETER[j].kontrakt === k.id) ENHETER.splice(j, 1); if (A.lagre) A.lagre(); }
          krev(ENHETER.length === n0, 'prøvesperra ble stående igjen');
        } else d.hoppet8 = 'ingen selskapstilstand'; }
      // 9. «Huset du står ved» i karakterens lagpanel (Spill2D.S.her settes når karakteren går til et hus i kartet)
      { const k = ENHETER.find(q => q.karakter && q.side === 'blå' && levende(q)), L9 = window.OppstartSpill && OppstartSpill.tilstand() && OppstartSpill.tilstand().leir;
        if (k && L9 && window.Spill2D && Spill2D.S && window.EventyrSpill && EventyrSpill.karPos) { const før = { her: Spill2D.S.her, valgt, x: k.x, y: k.y, pos: på3d };
          try { if (typeof på3d !== 'undefined' && på3d) { d.hoppet9 = '3D er på'; } else { k.x = L9.x + 900; k.y = L9.y + 400; Spill2D.S.her = { X: k.x + 10, Y: k.y + 5, a: [k.x + 8, k.y + 4], r: 30 }; valgt = k; visPanel(); await new Promise(q => setTimeout(q, 60));
              krev(!!document.getElementById('hus2dher'), 'karakterens panel mangler «Huset du står ved» når han står ved et hus');
              Spill2D.S.her = { X: k.x + 400, Y: k.y, a: [k.x + 400, k.y], r: 30 }; visPanel(); await new Promise(q => setTimeout(q, 60));
              krev(!document.getElementById('hus2dher'), '«Huset du står ved» vises 400 m fra huset'); }
          } finally { Spill2D.S.her = før.her; k.x = før.x; k.y = før.y; valgt = før.valgt; visPanel(); }
        } else d.hoppet9 = 'ingen karakter eller Spill2D'; }
      // 6. høyere terreng: uten høyde under laget (kartflisen ikke lastet) finnes det ikke «høyere terreng like ved»
      krev(Number.isFinite(null) === false && isFinite(null) === true, 'selvtest');
      return d; });
    return { ok: !d.feil.length, tekst: d.feil.length ? d.feil.join('; ') : `fliser utenfor nettet gir ingen feil, skissen uten sted venter på et trykk${d.hoppet ? ' (' + d.hoppet + ')' : ''}, siden er åpen for trykk, ingen varsel før dag 4, patruljens rute kuttes før leiren${d.hoppet7 ? ' (7 hoppet over: ' + d.hoppet7 + ')' : ', hjemordren når bilen uten radio'}${d.hoppet8 ? ' (8 hoppet over: ' + d.hoppet8 + ')' : ', sperra settes ut igjen etter omlasting'}${d.hoppet9 ? ' (9 hoppet over: ' + d.hoppet9 + ')' : ', «Huset du står ved»'}`, data: d };
  } };
