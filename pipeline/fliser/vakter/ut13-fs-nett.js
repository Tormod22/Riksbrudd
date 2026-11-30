// Vakt for flerspiller F1, nettleserens side (ut13-fs-nett): «Spill sammen» med valget «Eget selskap», lagringsplassen per verden,
// panelet i en verden (spillere, diplomati, handel), avstemningen om farten og handelen gjennom kommandolaget – uten tjener.
// Alt settes tilbake (riksbrudd-nett, kassa, maten, panelet).
module.exports = {
  navn: 'flerspiller: eget selskap (nett)',
  kjør: async (pg, profil) => {
    const r = await pg.evaluate(async () => {
      const feil = [], data = {}, sj = (ok, t) => { if (!ok) feil.push(t); };
      const S = window.NettSelskap, NL = window.NettLager, N = window.NETT, P = document.getElementById('nett');
      if (!S || !NL || !N || !P || !window.NettRegler) return { feil: ['NettSelskap/NettLager/NETT mangler'], data };
      const nettFør = localStorage.getItem('riksbrudd-nett'), varÅpen = P.classList.contains('på'), lagret = { på: S.på, kode: S.kode, id: S.id, spillere: S.spillere, dipl: S.dipl, handel: S.handel, klokke: S.klokke, utført: S.utført, test: S.test };
      const vent = ms => new Promise(r => setTimeout(r, ms));
      try {
        // 1. valget i «Spill sammen»: eget selskap er standard, den gamle måten finnes
        N.åpen(true); await vent(50);
        sj(!!P.querySelector('button[data-n="modus"][data-v="eget"].på') && !!P.querySelector('#eadr') && !!P.querySelector('button[data-e="inn"]'), 'valget «Eget selskap» med tjener og «Gå inn i verden»');
        P.querySelector('button[data-n="modus"][data-v="leir"]').click(); await vent(30);
        sj(!!P.querySelector('#nadr') && !!P.querySelector('button[data-n="vert"]'), 'den gamle måten («Hjelp til i en annens leir») finnes');
        P.querySelector('button[data-n="modus"][data-v="eget"]').click(); await vent(30);
        sj(!!P.querySelector('#ekode'), 'tilbake til «Eget selskap»');
        // 2. lagringsplassen per verden
        sj(!NL.kode, 'ikke i en verden nå');
        NL.sett('VAKT01');
        localStorage.setItem('riksbrudd-vaktprove', 'v1'); localStorage.setItem('riksbrudd-grafikk-vakt', 'x');
        const nøkler = []; for (let i = 0; i < localStorage.length; i++) nøkler.push(localStorage.key(i));
        sj(nøkler.includes('riksbrudd@VAKT01/riksbrudd-vaktprove') && !nøkler.includes('riksbrudd-vaktprove'), 'spillnøkkelen havner i verdens plass');
        sj(localStorage.getItem('riksbrudd-vaktprove') === 'v1', 'og leses derfra');
        sj(localStorage.getItem('riksbrudd-nett') === nettFør, '«riksbrudd-nett» er den samme i verden');
        sj(NL.nøkler().includes('riksbrudd-vaktprove'), 'NettLager.nøkler');
        localStorage.removeItem('riksbrudd-vaktprove'); localStorage.removeItem('riksbrudd-grafikk-vakt');
        NL.sett(null);
        sj(localStorage.getItem('riksbrudd-vaktprove') === null && localStorage.getItem('riksbrudd@VAKT01/riksbrudd-vaktprove') === null, 'fjernet og ute av verden igjen');
        sj(!!localStorage.getItem('riksbrudd-k1'), 'eget spill leses som før utenfor verden');
        // 3. panelet i en verden (uten tjener)
        S.test = true; S.på = true; S.kode = 'VAKT01'; S.id = 'meg'; S.utført = new Set();
        S.spillere = [{ id: 'meg', navn: 'Meg', selskap: 'Mitt AS', på: true }, { id: 'k', navn: 'Kari', selskap: 'Kari AS', farge: '#a04040', på: true, leir: { x: 0, y: 0 } }];
        S.dipl = { par: {} }; S.handel = [{ id: 77, fra: 'k', til: 'meg', gir: { penger: 5e6 }, ber: { varer: { tre: 1 } }, status: 'venter' }];
        S.klokke = { tid: typeof tid !== 'undefined' ? tid : 0, tempo: 1, forslag: { tempo: 10, av: 'k', ja: ['k'], frist: Date.now() + 60000 }, mottatt: performance.now(), dato: Date.now() };
        N.vis(); await vent(30);
        const t = P.textContent;
        sj(/Kari/.test(t) && /Kari AS/.test(t) && /pålogget/.test(t) && !!P.querySelector('.fh.fred'), 'spillerlista: navn, selskap, pålogget, forhold');
        sj(!!P.querySelector('button[data-e="dipl"][data-v="allianse"]') && !!P.querySelector('button[data-e="krig"]') && !!P.querySelector('button[data-e="handel"]'), 'knappene allianse, krig og handel');
        sj(!!P.querySelector('button[data-e="hsvar"][data-v="1"]') && /5 mill\. kr/.test(t), 'tilbudet fra Kari med Ja/Nei');
        P.querySelector('button[data-e="krig"]').click(); await vent(30);
        sj(/Erklære krig/.test(P.textContent) && !!P.querySelector('button[data-e="dipl"][data-v="krig"]') && !!P.querySelector('button[data-e="avbryt"]'), 'krig må bekreftes');
        P.querySelector('button[data-e="avbryt"]').click(); await vent(30);
        P.querySelector('button[data-e="handel"]').click(); await vent(30);
        sj(!!P.querySelector('.handel input[data-h="gir-penger"]') && !!P.querySelector('.handel input[data-h="ber-diesel"]'), 'handelsskjemaet');
        S.handelMed = null;
        S.dipl = { par: { [NettRegler.parNøkkel('meg', 'k')]: { forhold: 'krig', krigFra: S.klokke.tid + 20 } } }; N.vis(); await vent(30);
        sj(/krig om 20 min/.test(P.textContent) && !!P.querySelector('button[data-e="dipl"][data-v="fred"]'), 'nedtelling til krigen og «Foreslå fred»');
        S.visStemme(); const SB = document.getElementById('nettstemme');
        sj(SB.classList.contains('på') && /Kari foreslår/.test(SB.textContent) && !!SB.querySelector('button[data-s="ja"]'), 'avstemningen om 10× vises');
        sj(S.fangFart('sp4', 600, null) === true && S.fangFart('sp0', 0, null) === true, 'pause og 600× tas av flerspilleren');
        // 4. handelen gjennom kommandolaget: jeg gir 1000 kr og får 2 rasjoner
        const kr0 = OppstartSpill.tilstand().penger, Fo = window.FolkSpill && FolkSpill.tilstand(), mat0 = Fo ? Fo.mat : null;
        S.utførHandel({ id: 'vakt' + Date.now(), fra: 'meg', til: 'k', gir: { penger: 1000 }, ber: { varer: { mat: 2 } } });
        data.kr = [kr0, OppstartSpill.tilstand().penger];
        sj(Math.abs(OppstartSpill.tilstand().penger - (kr0 - 1000)) < 1, 'handelen trakk 1000 kr');
        if (Fo) sj(Math.abs(Fo.mat - (mat0 + 2)) < 1e-6, 'handelen la til 2 rasjoner');
        OppstartSpill.gi(1000); if (Fo) Fo.mat = mat0;
        sj(Math.abs(OppstartSpill.tilstand().penger - kr0) < 1, 'kassa er tilbake');
      } catch (e) { feil.push('kastet: ' + e.message); }
      finally {
        Object.assign(S, lagret, { bekreftKrig: null, handelMed: null }); NL.sett(null); S.visStemme();
        try { if (nettFør === null) localStorage.removeItem('riksbrudd-nett'); else localStorage.setItem('riksbrudd-nett', nettFør); } catch (e) { /* ok */ }
        N.åpen(varÅpen);
      }
      sj(!S.på && !NL.kode && !document.getElementById('nettstemme').classList.contains('på'), 'alt satt tilbake');
      return { feil, data };
    });
    return { ok: !r.feil.length, tekst: r.feil.length ? r.feil.join('; ') : `valg, lagringsplass, panel, avstemning og handel virker (${profil})`, data: r.data };
  },
};
