// Vakt for flerspiller F2a, verden (ut14-fs-verden): felles tettsteder (reglene, sperren og tabellen fra tjeneren), stillingen,
// «Hva har skjedd», «Siden sist», private meldinger, varsler() og merker – uten tjener (NettSelskap.test, som ut13-fs-nett.js).
// Alt settes tilbake (riksbrudd-nett, TETTSTEDER, tilstanden i NettSelskap, panelet).
module.exports = {
  navn: 'flerspiller: felles verden (tettsteder, stilling, logg, meldinger)',
  kjør: async (pg, profil) => {
    const r = await pg.evaluate(async () => {
      const feil = [], data = {}, sj = (ok, t) => { if (!ok) feil.push(t); };
      const S = window.NettSelskap, N = window.NETT, P = document.getElementById('nett'), F = window.Flerspiller, R = window.NettRegler, G = window.Garnison;
      if (!S || !N || !P || !F || !R || !G) return { feil: ['NettSelskap/NETT/Flerspiller/NettRegler/Garnison mangler'], data };
      if (!F.kanTaTettsted || !F.taTettsted || !R.tettPlan || !R.varsler || !S.tettSperre || !S.varsler) return { feil: ['F2a-reglene mangler (kanTaTettsted, taTettsted, tettPlan, varsler, tettSperre)'], data };
      const nettFør = localStorage.getItem('riksbrudd-nett'), varÅpen = P.classList.contains('på');
      const felt = ['på', 'kode', 'id', 'spillere', 'dipl', 'handel', 'klokke', 'utført', 'test', 'tilkoblet', 'f2', 'tett', 'tettSendt', 'tettNei', 'tettKlarKl', 'stilling', 'verdenslogg', 'sidenSist', 'visLogg', 'meldTil', 'utkast', 'merker', 'merkeVelg'];
      const lagret = {}; for (const k of felt) lagret[k] = S[k];
      const T = window.TETTSTEDER && typeof TETTSTEDER.get === 'function' ? TETTSTEDER : null, tettFør = T ? [...T.entries()].map(([k, v]) => [k, v ? Object.assign({}, v) : v]) : null;
      const vent = ms => new Promise(r => setTimeout(r, ms)), loggT = () => document.getElementById('logg').textContent;
      const nå = typeof tid !== 'undefined' ? tid : 0, par = R.parNøkkel('meg', 'k');
      const fred = { par: {} }, krig = { par: { [par]: { forhold: 'krig', krigFra: nå - 1 } } }, varslet = { par: { [par]: { forhold: 'fred', krigFra: nå + 20 } } }, alli = { par: { [par]: { forhold: 'allianse' } } };
      try {
        // 1. reglene (de samme som tjeneren bruker)
        const kan = (d, o) => F.kanTaTettsted(Object.assign({ eier: 'k', av: 'meg', diplomati: d, tid: nå, pålogget: ['k', 'meg'], eierNavn: 'Kari AS', navn: 'Vaktby' }, o || {}));
        sj(kan(fred).ok === false && kan(fred).grunn === 'fred' && /fred/.test(kan(fred).tekst) && /Kari AS/.test(kan(fred).tekst), 'i fred tas ikke en annens tettsted, med forklaring');
        sj(kan(alli).grunn === 'allianse' && kan(varslet).grunn === 'varsel', 'allianse og varslet krig: nei');
        sj(kan(krig).ok === true, 'i krig, eieren pålogget: ja');
        sj(kan(krig, { pålogget: ['meg'] }).grunn === 'borte', 'eieren borte: vernet');
        sj(kan(krig, { forsvarere: 1 }).grunn === 'forsvart', 'eieren har lag i tettstedet: nei');
        sj(kan(fred, { eier: null }).ok === true, 'uten eier: ja');
        const o = { diplomati: fred, tid: nå, pålogget: ['k', 'meg'], navnPå: () => 'Kari AS' };
        const t1 = F.taTettsted({}, { id: 7, navn: 'Vaktby', tar: true }, 'meg', o);
        sj(t1.ok && t1.endret && t1.tett['7'] === 'meg', 'taTettsted: ledig tettsted blir ditt');
        const t2 = F.taTettsted({ 7: 'k' }, { id: 7, navn: 'Vaktby', tar: true }, 'meg', o);
        sj(t2.ok === false && t2.eier === 'k' && t2.grunn === 'fred', 'taTettsted: en annens i fred avvises');
        const t3 = F.taTettsted({ 7: 'k' }, { id: 7, navn: 'Vaktby', tar: true }, 'meg', Object.assign({}, o, { diplomati: krig }));
        sj(t3.ok && t3.tett['7'] === 'meg' && t3.fra === 'k', 'taTettsted: i krig tas det fra eieren');
        const t4 = F.taTettsted({ 7: 'meg' }, { id: 7, tar: false }, 'meg', o);
        sj(t4.ok && t4.endret && t4.tett['7'] == null, 'taTettsted: tapt hos deg meldes fritt');
        const pl = R.tettPlan({ 1: 'blå', 2: null, 3: 'blå', 4: 'sp:k', 5: 'rød' }, { 2: 'k', 3: 'k', 5: 'meg' }, 'meg', { 3: 'meg' });
        const finn = (l, id) => l.find(q => String(q.id) === String(id));
        sj(finn(pl.send, 1) && finn(pl.send, 1).tar === true, 'tettPlan: mitt nye tettsted meldes');
        sj(finn(pl.sett, 2) && finn(pl.sett, 2).eier === 'sp:k', 'tettPlan: Karis tettsted blir sp:k hos meg');
        sj(finn(pl.sett, 3) && finn(pl.sett, 3).tapt === true, 'tettPlan: tettstedet Kari tok fra meg, mistes lokalt');
        sj(finn(pl.sett, 4) && finn(pl.sett, 4).eier === null, 'tettPlan: Kari har mistet det – ingen eier her');
        sj(finn(pl.send, 5) && finn(pl.send, 5).tar === false, 'tettPlan: tapt til Ravnsund meldes');
        const vr = R.varsler(varslet, 'meg', [{ id: 'meg', navn: 'Meg' }, { id: 'k', navn: 'Kari', selskap: 'Kari AS', farge: '#a04040' }], nå);
        sj(vr.length === 1 && vr[0].id === 'k' && vr[0].navn === 'Kari AS' && Math.abs(vr[0].minIgjen - 20) < 0.2 && R.varsler(krig, 'meg', [{ id: 'k' }], nå).length === 0, 'varsler(): varslet krig med minutter igjen, tom når krigen gjelder');
        // 2. Garnison.steg med sperre (egen tabell, ikke spillets)
        { const by = { e: { id: 1, navn: 'Vaktby', folk: 500 }, bb: [0, 0, 1000, 1000], deler: [new Float64Array([0, 0, 1000, 0, 1000, 1000, 0, 1000])] };
          const a = { id: 'A', side: 'blå', x: 500, y: 500, menn: Array.from({ length: 12 }, () => ({ hp: 1 })) }, GS = G.ny(); GS.set(1, { eier: 'sp:k', inntar: null });
          let h = G.steg(GS, [by], [a], 600, () => 'Vaktby tilhører Kari AS.');
          sj(h.length === 1 && h[0].hva === 'sperret' && G.tilstand(GS, 1).eier === 'sp:k' && !G.tilstand(GS, 1).inntar, 'Garnison.steg: sperret tettsted tas ikke');
          h = G.steg(GS, [by], [a], 600, () => null);
          sj(h.length > 0 && h[0].hva === 'inntar', 'Garnison.steg: uten sperre begynner inntaket'); }
        // 3. en verden uten tjener: Kari er med
        S.test = true; S.på = true; S.kode = 'VAKT02'; S.id = 'meg'; S.utført = new Set(); S.tilkoblet = false; S.f2 = true; S.handel = [];
        S.spillere = [{ id: 'meg', navn: 'Meg', selskap: 'Mitt AS', farge: '#3060a0', på: true }, { id: 'k', navn: 'Kari', selskap: 'Kari AS', farge: '#a04040', på: true, leir: { x: 0, y: 0 } }];
        S.dipl = fred; S.klokke = { tid: nå, tempo: 1, forslag: null, mottatt: performance.now(), dato: Date.now() };
        S.tett = {}; S.tettSendt = new Map(); S.tettNei = new Set(); S.merker = []; S.sidenSist = []; S.visLogg = false; S.meldTil = ''; S.utkast = '';
        S.stilling = { meg: { verdi: 41e6, penger: 40e6, folk: 10, lag: 4, tettsteder: 0, rykte: 50 }, k: { verdi: 12e6, penger: 12e6, folk: 7, lag: 2, tettsteder: 1, rykte: 44 } };
        S.verdenslogg = [{ nr: 1, tid: nå, hva: 'krig erklært', av: 'k', med: 'meg' }, { nr: 2, tid: nå + 1, hva: 'tettsted', av: 'k', id: '9', navn: 'Vaktby' }];
        // 3a. tettstedet i kartet: tabellen fra tjeneren gir sp:k, sperren følger diplomatiet
        const byer = (typeof INFRA !== 'undefined' && INFRA && INFRA.tettsted) || [], by = T ? byer.find(b => b && b.e && b.e.id != null) : null;
        data.kart = !!by;
        if (by) {
          const id = String(by.e.id), eier = () => (T.get(by.e.id) || {}).eier || null;
          // spillet er lest inn for lenge siden: tabellen fra tjeneren tas i bruk straks
          S.tettKlarKl = Math.max(0.001, performance.now() - 5000);
          T.set(by.e.id, { eier: null, inntar: null });
          S.motta({ t: 'tettsteder', eiere: { [id]: 'k' } });
          sj(eier() === 'sp:k', 'tettstedet tjeneren sier er Karis, eies av sp:k hos deg (fikk ' + eier() + ')');
          sj(S.sideNavn('sp:k') === 'Kari AS', 'sideNavn gir selskapet');
          const s1 = S.tettSperre(by, 'blå', 'sp:k');
          sj(typeof s1 === 'string' && /fred/.test(s1) && /Kari AS/.test(s1), 'sperren i fred sier hvorfor: ' + s1);
          sj(S.tettSperre(by, 'rød', 'sp:k') === 'nei', 'Ravnsund tar aldri en spillers tettsted');
          S.dipl = krig; sj(S.tettSperre(by, 'blå', 'sp:k') === null, 'i krig er sperren borte');
          S.spillere[1].på = false; sj(/ikke er pålogget/.test(S.tettSperre(by, 'blå', 'sp:k') || ''), 'eieren borte: vernet');
          S.spillere[1].på = true; S.dipl = fred;
          sj(S.tettSperre(by, 'blå', 'rød') === null, 'vanlige fiender sperres ikke');
          // (3. des) panelet til Karis tettsted i fred: forklaringen står der, uten «Send minst …» og uten «Send»-knapp foran
          if (typeof visInfo === 'function' && by.lag === 'tettsted') { visInfo(by); await vent(30);
            const hint = (document.getElementById('hint') || {}).textContent || '', pan = document.getElementById('panel'); data.tettHint = hint.slice(0, 200);
            sj(/fred/.test(hint) && /Kari AS/.test(hint), 'panelet sier hvorfor du ikke får ta tettstedet: ' + hint.slice(0, 160));
            sj(!/Send minst/.test(hint) && !pan.querySelector('[data-tettsend]'), 'panelet til en annens tettsted i fred har verken «Send minst» eller «Send»-knapp: ' + hint.slice(0, 160));
            if (window.lukkPanel) lukkPanel(); }
          // jeg tok det (tjeneren ga meg det) – så tar Kari det: borte hos meg også, med melding
          S.motta({ t: 'tettsteder', eiere: { [id]: 'meg' } }); sj(eier() === 'blå', 'tjeneren ga meg tettstedet: blått hos meg');
          S.motta({ t: 'tettsteder', eiere: { [id]: 'k' } });
          sj(eier() === 'sp:k' && /Du har mistet/.test(loggT()), 'Kari tok det fra meg: mistet lokalt, med melding');
          S.motta({ t: 'tettsteder', eiere: {} }); sj(eier() === null, 'Kari mistet det: ingen eier hos meg');
          // avvist av tjeneren: settes tilbake med forklaringen
          T.set(by.e.id, { eier: 'blå', inntar: null });
          S.motta({ t: 'tettsted-avvist', id, navn: by.e.navn, eier: 'k', grunn: 'fred', tekst: 'Vaktprøve: avvist.' });
          sj(eier() === 'sp:k' && /Vaktprøve: avvist/.test(loggT()), 'avvist: tilbake til eieren, forklaringen i loggen');
          S.tett = { 9: 'k' };
        } else S.tett = { 9: 'k' };
        // 3b. panelet: stillingen, hva har skjedd, siden sist, privat melding
        S.sidenSist = [S.verdenslogg[1]];
        N.åpen(true); N.vis(); await vent(40);
        let t = P.textContent;
        const tab = P.querySelector('table.still');
        sj(!!tab && tab.querySelectorAll('tbody tr').length === 2 && /Mitt AS \(deg\)/.test(tab.textContent) && /Kari AS/.test(tab.textContent) && /41 mill/.test(tab.textContent) && /12 mill/.test(tab.textContent), 'Stillingen: to rader med verdi (' + (tab ? tab.textContent.slice(0, 120) : 'ingen tabell') + ')');
        if (tab) { data.tabell = [Math.round(tab.getBoundingClientRect().width), P.clientWidth]; sj(tab.getBoundingClientRect().width <= P.clientWidth + 1, 'Stillingen får plass i panelet (' + data.tabell.join(' av ') + ' px)'); }
        sj(/Hva har skjedd/.test(t) && /Kari AS tok Vaktby/.test(t) && /Kari AS erklærte krig mot deg/.test(t) && /dag \d+ kl\. \d\d:\d\d/.test(t), '«Hva har skjedd» med hendelsene og verdens tid');
        const siden = P.querySelector('section.siden');
        sj(!!siden && /Siden sist \(1\)/.test(siden.textContent) && !!siden.querySelector('button[data-e="lest"]'), '«Siden sist» øverst med «Lest»');
        if (siden) { siden.querySelector('button[data-e="lest"]').click(); await vent(40); sj(!P.querySelector('section.siden'), '«Lest» tar bort «Siden sist»'); }
        const bare = P.querySelector('button[data-e="til"][data-id="k"]');
        sj(!!bare && /Bare Kari/.test(bare.textContent) && !!P.querySelector('button[data-e="til"][data-id=""].på'), 'meldingen kan sendes til alle eller bare Kari');
        if (bare) { bare.click(); await vent(40); sj(/Bare Kari ser denne meldingen/.test(P.textContent) && /Privat til Kari/.test((P.querySelector('#emld') || {}).placeholder || ''), 'valgt «Bare Kari»: tydelig at den er privat'); }
        S.motta({ t: 'melding', fra: 'k', navn: 'Kari', selskap: 'Kari AS', tekst: 'vaktord 4471', privat: true, til: 'meg' });
        sj(/PRIVAT fra Kari/.test(loggT()) && /vaktord 4471/.test(loggT()), 'privat melding er tydelig merket hos mottakeren');
        // 3c. varsler(), ny hendelse og merke
        S.dipl = varslet; const v = S.varsler();
        sj(v.length === 1 && v[0].id === 'k' && v[0].navn === 'Kari AS' && v[0].minIgjen > 19 && v[0].minIgjen <= 20.1, 'NettSelskap.varsler(): ' + JSON.stringify(v));
        S.dipl = fred; sj(S.varsler().length === 0, 'varsler() er tom i fred');
        S.motta({ t: 'logg', ny: [{ nr: 3, tid: nå + 2, hva: 'tettsted tapt', av: 'k', id: '9', navn: 'Vaktby' }] }); await vent(40);
        sj(S.verdenslogg.length === 3 && /Kari AS mistet Vaktby/.test(P.textContent) && /I verden: Kari AS mistet Vaktby/.test(loggT()), 'ny hendelse kommer i panelet og loggen');
        S.dipl = alli; S.motta({ t: 'merke', merke: { fra: 'k', x: 200000, y: 6900000, tekst: 'vaktmerke', fraTid: nå, til: nå + 10 } });
        sj(S.merker.length === 1 && /har merket et sted/.test(loggT()), 'merke fra en alliert tas imot');
        // (7. des) merket vises også i 3D: ett merke der kameraet ser, tegnes i overlegget (S.merker3d = det som ble tegnet sist)
        if (typeof på3d !== 'undefined' && på3d && typeof R3 !== 'undefined' && R3 && R3.ut && !R3.bygger && R3.bane && typeof tegn3d === 'function') {
          const mx = Math.round(R3.ut.cx + R3.bane.x), my = Math.round(R3.ut.cy + R3.bane.y);
          S.motta({ t: 'merke', merke: { fra: 'k', x: mx, y: my, tekst: 'her', fraTid: nå, til: nå + 10 } }); tegn3d();
          const m3 = (S.merker3d || []).find(q => q.x === mx && q.y === my); data.merke3d = m3 ? [m3.sx, m3.sy, m3.skjult] : null;
          sj(!!m3 && m3.sx > 0 && m3.sx < innerWidth && m3.sy > 0 && m3.sy < innerHeight, 'merket fra en alliert tegnes i 3D der kameraet ser: ' + JSON.stringify(S.merker3d));
          S.merker = []; tegn3d(); sj(S.merker3d.length === 0, 'uten merker tegnes ingen i 3D');
        } else data.merke3d = 'uten 3D';
        // 3d. en F1-tjener (uten f2): ingenting av dette vises, og ukjente meldinger tåles
        S.f2 = false; S.motta({ t: 'noe-helt-ukjent', x: 1 }); N.vis(); await vent(40);
        sj(!P.querySelector('table.still') && !P.querySelector('button[data-e="til"]') && !/Hva har skjedd/.test(P.textContent) && !!P.querySelector('#emld'), 'gammel tjener: ingen stilling/logg/privat, men meldinger til alle');
      } catch (e) { feil.push('kastet: ' + e.message); }
      finally {
        for (const k of felt) S[k] = lagret[k];
        S.bekreftKrig = null; S.handelMed = null;
        if (T && tettFør) { T.clear(); for (const [k, v] of tettFør) T.set(k, v); }
        try { if (nettFør === null) localStorage.removeItem('riksbrudd-nett'); else localStorage.setItem('riksbrudd-nett', nettFør); } catch (e) { /* ok */ }
        N.åpen(varÅpen); try { N.vis(); } catch (e) { /* ok */ }
      }
      sj(!S.på && !S.f2 === !lagret.f2 && P.classList.contains('på') === varÅpen, 'alt satt tilbake');
      if (T && tettFør) sj(T.size === tettFør.length && tettFør.every(([k, v]) => ((T.get(k) || {}).eier || null) === ((v || {}).eier || null)), 'tettstedene er som før');
      return { feil, data };
    });
    return { ok: !r.feil.length, tekst: r.feil.length ? r.feil.join('; ') : `felles tettsteder, stilling, verdenslogg, private meldinger, varsler og merker virker${r.data.kart ? '' : ' (uten tettsteder i kartet)'} (${profil})`, data: r.data };
  },
};
