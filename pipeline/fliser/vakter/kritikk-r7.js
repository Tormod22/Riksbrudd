// VAKT for kritikkrunde 7 (11. des, Ingrid PC og Jonas telefon):
// 1. Et eget lag uten radiokontakt som har stått uten oppgave i en time langt fra leiren, går hjem selv (TropperSpill.selvHjemSteg)
//    og sier det i loggen. Et nedgravd lag (en utpost) blir stående.
// 2. «Send hjem og oppløs» avbrytes ikke av en radiosjekk (kanOrdreStille / KROKER.kanOrdre), bare av en ny ordre fra spilleren.
// 3. «Send hjem og oppløs» krever radiokontakt som «Til leiren».
// Alt settes tilbake: plassen, ordren og radiokroken.
module.exports = {
  navn: 'kritikkrunde 7 (lag uten radio går hjem, oppløsning)',
  kjør: async (pg, profil) => {
    const feil = [], lytt = e => feil.push(String(e && e.message || e).slice(0, 200)); pg.on('pageerror', lytt);
    const d = await pg.evaluate(async () => {
      const d = { feil: [] }, krev = (b, t) => { if (!b) d.feil.push(t); }, vent = ms => new Promise(r => setTimeout(r, ms));
      const S = window.OppstartSpill && OppstartSpill.tilstand(), L = S && S.leir;
      const s = ENHETER.find(q => q.side === 'blå' && !q.karakter && !q.leirvakt && !q.ai && !q.spøkelse && levende(q) && !q.ombord);
      if (!L || !s || !window.TropperSpill || !TropperSpill.selvHjemSteg) { d.hoppet = 'ingen leir, lag eller selvHjemSteg'; krev(!!(window.TropperSpill && TropperSpill.selvHjemSteg), 'TropperSpill.selvHjemSteg mangler'); return d; }
      const før = { x: s.x, y: s.y, sti: s.sti, nedgravd: s.nedgravd, forsvar: s.forsvar, hjem: s.hjemOppløs, beskutt: s.beskuttTid, ordreTid: s.ordreTid, sistMål: s.sistMål };
      const loggFør = window.logg, linjer = []; window.logg = t => { linjer.push(String(t)); };
      const utenRadio = q => q !== s; KROKER.kanOrdre.push(utenRadio);
      const ventPlan = async () => { for (let i = 0; i < 60 && s.planlegger; i++) await vent(100); };
      try {
        // ute, uten oppgave og uten radio
        s.x = L.x + 2600; s.y = L.y + 900; s.sti = null; s.kø = null; delete s.nedgravd; delete s.forsvar; delete s.hjemOppløs; delete s.beskuttTid; delete s.selvHjemTid;
        krev(!kanOrdreStille(s), 'prøvelaget har fortsatt radiokontakt');
        // 1a. et nedgravd lag blir stående
        s.nedgravd = true; s.roFra = tid - 120; TropperSpill.selvHjemSteg(); await vent(30);
        krev(!s.planlegger && !s.sti, 'et nedgravd lag gikk hjem av seg selv');
        delete s.nedgravd; delete s.roFra;
        // første steg: klokka begynner å telle
        TropperSpill.selvHjemSteg(); krev(s.roFra !== undefined && !s.planlegger, 'laget begynte ikke å telle tida uten oppgave');
        // etter en time: hjem
        s.roFra = tid - TropperSpill.SELVHJEM.vent - 1; const n = TropperSpill.selvHjemSteg();
        d.linje = linjer.find(t => /uten radiokontakt og uten oppgave/.test(t)) || '';
        krev(n === 1 && (s.planlegger || s.sti), 'laget gikk ikke hjem etter en time uten radio');
        krev(/går hjem til leiren/.test(d.linje), 'loggen sa ikke at laget går hjem: «' + linjer.slice(-2).join(' | ') + '»');
        await ventPlan(); s.sti = null;
        // 2. «Send hjem og oppløs» avbrytes ikke av en radiosjekk
        KROKER.kanOrdre.splice(KROKER.kanOrdre.indexOf(utenRadio), 1);
        s.hjemOppløs = true; kanOrdreStille(s); KROKER.kanOrdre.every(f => { try { return f(s); } catch (e) { return true; } });
        krev(s.hjemOppløs === true, 'en radiosjekk avbrøt «Send hjem og oppløs»');
        const p = ordre(s, s.x + 40, s.y, false); krev(!s.hjemOppløs, 'en ny ordre avbrøt ikke «Send hjem og oppløs»'); await p; await ventPlan(); s.sti = null;
        // 3. uten radio: «Send hjem og oppløs» nektes
        KROKER.kanOrdre.push(utenRadio); delete s.hjemOppløs;
        const ok = TropperSpill.sendHjem(s); krev(!ok && !s.hjemOppløs, '«Send hjem og oppløs» gikk gjennom uten radiokontakt');
        krev(linjer.some(t => /ingen radiokontakt/.test(t)), '«Send hjem og oppløs» sa ikke at laget mangler radio');
      } finally {
        const i = KROKER.kanOrdre.indexOf(utenRadio); if (i >= 0) KROKER.kanOrdre.splice(i, 1);
        await ventPlan(); window.logg = loggFør;
        Object.assign(s, { x: før.x, y: før.y, sti: før.sti || null, ordreTid: før.ordreTid, sistMål: før.sistMål }); s.kø = null;
        for (const [k, v] of [['nedgravd', før.nedgravd], ['forsvar', før.forsvar], ['hjemOppløs', før.hjem], ['beskuttTid', før.beskutt]]) { if (v === undefined) delete s[k]; else s[k] = v; }
        for (const q of ENHETER) delete q.roFra; delete s.selvHjemTid; s.siktSkitten = true;
      }
      return d;
    });
    await pg.waitForTimeout(200); pg.off('pageerror', lytt);
    if (feil.length) d.feil.push('feil i siden: ' + [...new Set(feil)].join(' | '));
    return { ok: !d.feil.length, tekst: d.feil.length ? `${profil}: ${d.feil.join('; ')}` : `${profil}: ${d.hoppet || ('hjem uten radio «' + (d.linje || '').slice(0, 80) + '»')}`, data: d };
  }
};
