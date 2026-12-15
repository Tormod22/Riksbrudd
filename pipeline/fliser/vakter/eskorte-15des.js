// VAKT for «eskorten trenger eskorte» (15. des; Ingrid r7–r9: «tankbilen kjørte 32 km alene, og kontrakten ble betalt»):
// 1. Kontraktbilen får ikke kjøreordre uten et eget lag om bord eller innen SelskapSpill.ESKORTE.nær – den husker målet og sier hvorfor.
// 2. Med et lag ved bilen slipper ordren gjennom.
// 3. Kjører bilen og eskorten er mer enn ESKORTE.maks unna, stopper bilen og venter.
// I testene er regelen av til SelskapSpill.eskorteTest = true. Alt settes tilbake: kontrakten, bilen, laget, loggen og flagget.
module.exports = {
  navn: 'eskorten trenger eskorte',
  kjør: async (pg, profil) => {
    const d = await pg.evaluate(async () => {
      const d = { feil: [] }, krev = (b, t) => { if (!b) d.feil.push(t); };
      const SS = window.SelskapSpill, SK = window.Selskap;
      if (!SS || !SK || !SS.tilstand || !SS.tilstand() || !SS.eskorteSteg || typeof window.kjørTil !== 'function') { d.hoppet = 'selskapet eller kjøretøyene er ikke startet'; krev(!!(SS && SS.eskorteSteg), 'SelskapSpill.eskorteSteg mangler'); return d; }
      const S = SS.tilstand(), E = SS.ESKORTE; let st = SS.steder ? SS.steder() : [];
      if (st.length < 2) st = [{ navn: 'Prøvebygd', x: S.leir.x + 4000, y: S.leir.y, slag: 'tettsted', id: 'esk15a' }, { navn: 'Prøveby', x: S.leir.x - 2000, y: S.leir.y + 12000, slag: 'tettsted', id: 'esk15b' }];
      let esk = null; for (let i = 0; i < 40 && !esk; i++) { const T = SK.ny(S.leir); esk = SK.lagTilbud(T, 'blå', tid, st, SK.lagRand(i * 17 + 3)).find(k => k.type === 'eskorte') || null; }
      const lag = ENHETER.find(q => q.side === 'blå' && !q.karakter && !q.leirvakt && !q.ai && !q.spøkelse && levende(q) && !q.ombord);
      if (!esk || !lag) { d.hoppet = !esk ? 'ingen eskortetilbud' : 'ingen egne lag'; return d; }
      esk.id = 'esk15-' + Date.now(); esk.nivå = 1; esk.for = 'blå'; S.tilbud.push(esk);
      const før = { x: lag.x, y: lag.y, test: SS.eskorteTest, logg: window.logg, andre: ENHETER.filter(q => q.side === 'blå' && q !== lag).map(q => [q, q.x, q.y]) }, linjer = [];
      window.logg = t => { linjer.push(String(t)); }; SS.eskorteTest = true; let b = null;
      try {
        const g = SS.ta(esk.id); krev(g && g.ok, 'eskorten kunne ikke tas: ' + ((g && g.grunn) || '–'));
        b = KJORETOY.find(k => k.kontrakt === esk.id); krev(!!b, 'kontrakten satte ikke ut en bil');
        if (b) {
          // bilen står for seg selv, 9 km fra alle egne lag
          b.x = S.leir.x + 9000; b.y = S.leir.y + 9000; b.sti = null; for (const [q] of før.andre) { q.x = S.leir.x; q.y = S.leir.y - 200; } lag.x = S.leir.x; lag.y = S.leir.y - 150;
          SS.eskorteSteg();
          // 1. uten eskorte
          const r1 = await window.kjørTil(b, esk.sted.x, esk.sted.y); d.uten = r1 && r1.feil;
          krev(!!(r1 && r1.eskorte) && !b.sti, 'bilen fikk kjøreordre uten eskorte'); krev(Array.isArray(b.eskMål), 'bilen husker ikke målet mens den venter på eskorten');
          krev(linjer.some(t => /kjører ikke uten eskorte/.test(t)), 'loggen sier ikke hvorfor bilen står');
          krev(SS.eskorteVed(b, E.nær) === null, 'eskorteVed fant et lag 9 km unna');
          // 2. med et lag ved bilen
          lag.x = b.x + 80; lag.y = b.y; krev(SS.eskorteVed(b, E.nær) === lag, 'laget 80 m fra bilen teller ikke som eskorte');
          const r2 = await window.kjørTil(b, esk.sted.x, esk.sted.y); d.med = r2 && (r2.feil || 'kjører'); krev(!(r2 && r2.eskorte), 'ordren ble avvist selv om et lag sto ved bilen');
          // 3. underveis uten eskorte (uten ventetid mellom, så simuleringen ikke rekker å flytte bilen)
          b.sti = b.sti || { P: [b.x, b.y, esk.sted.x, esk.sted.y], i: 0 }; lag.x = b.x + E.maks + 800; linjer.length = 0; SS.eskorteSteg();
          krev(!b.sti, 'bilen kjører videre uten eskorte innen ' + E.maks + ' m'); krev(Array.isArray(b.eskMål), 'bilen som stoppet, husker ikke målet');
          krev(linjer.some(t => /venter på eskorten/.test(t)), 'loggen sier ikke at bilen venter på eskorten');
        }
      } catch (e) { d.feil.push('feil: ' + (e && e.message || e)); }
      finally { window.logg = før.logg; SS.eskorteTest = før.test; lag.x = før.x; lag.y = før.y; for (const [q, x, y] of før.andre) { q.x = x; q.y = y; }
        const A = S.sider.blå.aktive, i = A.findIndex(k => k.id === esk.id); if (i >= 0) A.splice(i, 1); S.tilbud = S.tilbud.filter(k => k.id !== esk.id);
        if (b) { const j = KJORETOY.indexOf(b); if (j >= 0) KJORETOY.splice(j, 1); } for (const q of ENHETER) if (q.side === 'blå') q.siktSkitten = true; skitten = true; }
      return d; });
    return { ok: !d.feil.length, tekst: d.feil.length ? d.feil.join('; ') : d.hoppet ? 'ikke prøvd: ' + d.hoppet : 'uten eget lag står bilen og husker målet, med et lag ved bilen slipper ordren gjennom, og bilen stopper når eskorten er langt bak', data: d };
  } };
