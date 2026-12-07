'use strict';
// VAKT for pakka «ut11-mobiltekst» (28. nov): korte meldinger og knapper på telefon i 3D skal ikke ligge oppå hverandre
// (kjent fra før: «3D går tregt» oppå hjelpeteksten inne i et hus, «Skjult fiende» oppå «Gå ut»). Regelen er i spill/mobiltekst.js.
// Telefon: (1) i 3D går vakta inn i et prøvehus (som vakta «ga»), så «Gå ut», «Let gjennom huset», merkelappen, «Sett deg inn i …»,
//     loggen og «3D går tregt» står samtidig; (2) i tillegg legges prøvelapper på samme sted som angrepsbanneret og varslene, og
//     snikemåleren («Skjult – fiende 300 m unna») reserveres midt i bildet; (3) ALLE synlige tekstbokser og knapper (faste og absolutte
//     elementer med tekst, ikke store paneler) skal ligge innenfor skjermen og ikke oppå hverandre eller snikemåleren.
//     Uten 3D settes regelen på med Mobiltekst.tving (bare prøvelappene). Selvtest: med regelen av skal kontrollen finne overlapp.
// PC: regelen gjør ingenting (ingenting flyttet).
// Alt settes tilbake: prøvelappene fjernes, gangen stoppes hvis den ikke var på, prøvehuset tas ut av hindringene, varselnøkkelen.
module.exports = {
  navn: 'korte meldinger på telefon i 3D (ut11-mobiltekst)',
  kjør: async (pg, profil) => {
    const r = await pg.evaluate(async (profil) => {
      const ut = { feil: [] }, krev = (v, t) => { if (!v) ut.feil.push(t); }, vent = ms => new Promise(q => setTimeout(q, ms)), M = window.Mobiltekst;
      krev(M && M.ordne && M.steg, 'window.Mobiltekst mangler'); if (!M || !M.steg) return ut;
      const mobil = profil !== 'PC' && document.body.classList.contains('kort');
      if (!mobil) { await vent(400); ut.flyttet = M.flyttet().length; krev(!M.aktiv() && ut.flyttet === 0, 'på PC skal ingenting flyttes: ' + JSON.stringify(M.flyttet())); return ut; }

      // alle synlige tekstbokser og knapper (ytterste faste/absolutte element med tekst, ikke store paneler eller lerreter)
      const W = innerWidth, H = innerHeight;
      const bokser = () => { const L = [];
        for (const e of document.body.querySelectorAll('*')) { const st = getComputedStyle(e); if (st.position !== 'fixed' && st.position !== 'absolute') continue;
          if (st.visibility === 'hidden' || st.display === 'none' || +st.opacity < .05 || e.tagName === 'CANVAS') continue; const q = e.getBoundingClientRect(); if (q.width < 4 || q.height < 4 || q.width * q.height > W * H * .3) continue;
          if (!(e.innerText || '').trim()) continue;
          let p = e.parentElement, inni = false; while (p && p !== document.body) { const s = getComputedStyle(p); if (s.position === 'fixed' || s.position === 'absolute') { const z = p.getBoundingClientRect(); if (z.width * z.height <= W * H * .3 && z.width > 4) { inni = true; break; } } p = p.parentElement; }
          if (inni) continue; L.push({ id: e.id || (e.className && String(e.className).split(' ')[0]) || e.tagName, r: { l: q.left, t: q.top, r: q.right, b: q.bottom } }); }
        // knappene inne i #inneknapper hver for seg (de ordnes hver for seg)
        const kn = document.getElementById('inneknapper'); if (kn) { const i = L.findIndex(b => b.id === 'inneknapper'); if (i >= 0) L.splice(i, 1);
          for (const b of kn.children) { const st = getComputedStyle(b); if (st.display === 'none' || st.visibility === 'hidden' || !b.getClientRects().length) continue; const q = b.getBoundingClientRect(); L.push({ id: b.id || 'innekn', r: { l: q.left, t: q.top, r: q.right, b: q.bottom } }); } }
        // statuslinja er en beholder med ledig plass (været står i den på stående telefon): radene i den teller, ikke beholderen
        { const i = L.findIndex(b => b.id === 'top'); if (i >= 0) { L.splice(i, 1); for (const e of document.querySelectorAll('.top .stats, .top .knapper')) { if (!e.getClientRects().length) continue; const q = e.getBoundingClientRect(); L.push({ id: 'top ' + e.className.split(' ')[0], r: { l: q.left, t: q.top, r: q.right, b: q.bottom } }); } } }
        return L; };
      // (3. des) korte inngangsanimasjoner settes ferdige før det måles: #mkom glir 10 px opp på 0,2 s når den kommer fram, og ble målt
      // midt i («utenfor skjermen: mkom», full kontroll på mobil 3. des)
      const ferdigAnim = () => { try { for (const a of document.getAnimations()) { const t = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming() : null; if (t && Number.isFinite(t.endTime) && t.endTime <= 1000 && a.playState === 'running') a.finish(); } } catch (e) { /* eldre nettlesere */ } };
      const sjekk = (ekstra) => { ferdigAnim(); const L = bokser().concat(ekstra || []);
        // par som ligger oppå hverandre (1 px slingringsmonn), og bokser utenfor skjermen
        const par = M.overlapp(L.map(b => ({ id: b.id, r: { l: b.r.l + 1, t: b.r.t + 1, r: b.r.r - 1, b: b.r.b - 1 } })));
        const utenfor = L.filter(b => b.r.l < -1 || b.r.t < -1 || b.r.r > W + 1 || b.r.b > H + 1).map(b => b.id);
        return { par: par.map(p => p.join('/')), utenfor, antall: L.length }; };

      const i3 = typeof på3d !== 'undefined' && på3d && typeof R3 !== 'undefined' && R3 && R3.ut && R3.hindre && window.Gange && window.Interior3d;
      const R = i3 ? R3 : null, gikk = !!(R && R.fot), tving0 = M.tving, nøkkel = (() => { try { return localStorage.getItem('riksbrudd-grafikkvarsel'); } catch (e) { return null; } })();
      const prøver = [], husNøkler = []; let hus = null;
      ut.i3d = !!i3;
      try {
        if (i3) {
          // (1) inn i et prøvehus (samme fremgangsmåte som vakta «ga»)
          if (!R.fot) Gange.start(); let t = performance.now(); while ((Gange.venter() || !R.fot) && performance.now() - t < 45000) await vent(100);
          // står du alt inne i et hus, brukes det
          const dk = document.getElementById('dorknapp');
          if (!Interior3d.inne(Gange.kropp().x, Gange.kropp().y)) {
          const U = R.ut, k = Gange.kropp(), x0 = Math.round(k.x) - 5, y0 = Math.round(k.y) + 3;
          const P = [[x0, y0], [x0 + 10, y0], [x0 + 10, y0 + 8], [x0, y0 + 8]]; P.bygg = { i: 4251, t: 0, h: 6, kl: 'hus' };
          P.dør = { x: x0 + 5, y: y0, ux: 1, uy: 0, w: 1, hh: 2.1, z0: (hoyde3d(U.cx + x0 + 5, U.cy + y0 + 4, U) - U.h0) * R.EX }; hus = { P };
          for (let a = Math.floor(x0 / 20); a <= Math.floor((x0 + 10) / 20); a++) for (let q = Math.floor(y0 / 20); q <= Math.floor((y0 + 8) / 20); q++) { const n = a + ',' + q; if (!R.hindre.has(n)) R.hindre.set(n, []); R.hindre.get(n).push(hus); husNøkler.push(n); }
          const kr = Gange.kropp(); R.bane.x = x0 + 5.45; R.bane.y = y0 - 2.5; kr.x = R.bane.x; kr.y = R.bane.y; kr.vx = kr.vy = 0; kr.z = (hoyde3d(U.cx + kr.x, U.cy + kr.y, U) - U.h0) * R.EX; R.fot.a = 0; R.fot.pitch = 0;
          for (let q = 0; q < 12; q++) Interior3d.oppdater(true); Gange.oppdaterKnapper();
          if (dk && dk.classList.contains('på')) { dk.click(); for (let q = 0; q < 90 && Gange.dørHjelp(); q++) Gange.kamera(R, .06); }
          }
          for (let q = 0; q < 6; q++) Interior3d.oppdater(true); Gange.oppdaterKnapper(); await vent(1500);
          ut.inne = !!Interior3d.inne(Gange.kropp().x, Gange.kropp().y); ut.knapp = dk && dk.classList.contains('på') ? dk.textContent : '-';
        } else M.tving = true;
        // «3D går tregt» (lappen i hjørnet)
        try { localStorage.removeItem('riksbrudd-grafikkvarsel'); } catch (e) { /* privat */ } if (window.KVAL && KVAL.programvareVarsel) KVAL.programvareVarsel();
        // (2) prøvelapper der angrepsbanneret, varslene og hjelpeteksten står, og snikemåleren midt i bildet
        const lapp = (id, tekst, css, pri) => { const e = document.createElement('div'); e.id = id; e.textContent = tekst; e.style.cssText = 'position:fixed; z-index:9; box-sizing:border-box; padding:6px 10px; background:rgba(40,12,8,.92); border:1px solid #c0503a; color:#f0e2b0; font-size:14px; ' + css; document.body.appendChild(e); prøver.push(e); M.legg('#' + id, pri); return e; };
        lapp('mtprove-angrep', 'Røvere angriper leiren – 3 lag fra nord', 'left:50%; transform:translateX(-50%); top:calc(var(--topp,58px) + 60px); width:min(360px,92vw);', M.PRI.fiende);
        lapp('mtprove-varsel', 'Lite diesel · 4 t igjen', 'left:10px; top:calc(var(--topp,58px) + 70px); width:200px;', M.PRI.varsel);
        lapp('mtprove-hjelp', 'Inne i huset. Let gjennom huset for mat og materialer.', 'left:50%; transform:translateX(-50%); top:calc(var(--topp,58px) + 90px); width:min(460px,92vw);', M.PRI.sted);
        lapp('mtprove-knapp', 'Gå ut (prøve)', 'left:50%; transform:translateX(-50%); top:50%; width:150px; text-align:center;', M.PRI.knapp);
        const snik = { l: W / 2 - 80, t: H / 2 + 43, r: W / 2 + 80, b: H / 2 + 86 }; M.reserver('snik', snik);
        M.steg(); await vent(500); M.reserver('snik', snik); M.steg();
        const s = sjekk([{ id: 'snikemåler', r: snik }]); ut.sjekk = s; ut.sist = M.sist && M.sist.lapper.map(p => p.id.replace('#', '') + (p.vent ? '(venter)' : p.dy ? `(${p.dy > 0 ? '+' : ''}${p.dy})` : '')).join(' ');
        krev(s.par.length === 0, 'tekstbokser oppå hverandre: ' + s.par.join(', '));
        krev(s.utenfor.length === 0, 'utenfor skjermen: ' + s.utenfor.join(', '));
        // feilsøking (7. des: «utenfor skjermen: top knapper» bare sent i hele mobilkontrollen): hvor ligger boksene, og hva står i knapperaden?
        if (s.utenfor.length) { const rekt = e => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; };
          ut.utenfor = { skjerm: [W, H], kropp: document.body.className, bokser: bokser().filter(b => s.utenfor.includes(b.id)).map(b => [b.id, [b.r.l, b.r.t, b.r.r, b.r.b].map(Math.round)]),
            knapper: [...document.querySelectorAll('.top .knapper > *')].filter(e => e.getClientRects().length).map(e => [e.id || e.textContent.trim().slice(0, 10), e.textContent.trim().slice(0, 10), rekt(e)]) }; }
        const ang = document.getElementById('mtprove-angrep'); krev(ang && getComputedStyle(ang).visibility !== 'hidden', 'angrepsbanneret venter (det skal alltid vises)');
        if (i3) krev(ut.inne && /Gå ut/.test(ut.knapp), 'kom ikke inn i prøvehuset: ' + ut.knapp);
        // selvtest: med regelen av skal kontrollen finne overlapp
        M.på = false; M.steg(); ut.selvtest = sjekk([{ id: 'snikemåler', r: snik }]).par.length; M.på = true; M.steg();
        krev(ut.selvtest > 0, 'selvtest: kontrollen fant ikke overlapp med regelen av');
      } finally {
        for (const e of prøver) e.remove(); M.LAPPER.splice(0, M.LAPPER.length, ...M.LAPPER.filter(l => !/^#mtprove/.test(l[0]))); M.tving = tving0;
        const gv = document.getElementById('grafikkvarsel'); if (gv) gv.remove(); try { if (nøkkel === null) localStorage.removeItem('riksbrudd-grafikkvarsel'); else localStorage.setItem('riksbrudd-grafikkvarsel', nøkkel); } catch (e) { /* privat */ }
        if (R) { for (const n of husNøkler) { const l = R.hindre.get(n); if (l) { const i = l.indexOf(hus); if (i >= 0) l.splice(i, 1); } } if (R.fot && !gikk) Gange.stopp(); }
        M.steg();
      }
      return ut;
    }, profil);
    const ok = r.feil.length === 0;
    return { ok, tekst: ok ? (r.sjekk ? `telefon${r.i3d ? ' i 3D, inne i prøvehuset' : ' (uten 3D, regelen tvunget på)'}: ${r.sjekk.antall} bokser uten overlapp, alt innenfor; ordnet: ${r.sist}; selvtest fant ${r.selvtest} overlapp` : `PC: ingenting flyttet`) : r.feil.join('; '), data: r };
  }
};
