'use strict';
// VAKT for «maskiner i egen fabrikk» (ut9-maskiner2, 28. nov): flishogger, filetmaskin, ballepresse og steinknuser i byggesettet.
// (1) Delene finnes i byggesettet (fanen Maskin viser dem) og i Leir.BYGG som maskiner, og har ikon (Ikoner.BYGG).
// (2) En flishogger settes i en blikkhall med to porter, godtas og bestilles; ferdig gjør den tømmer om til flis i én time (Produksjon.steg).
//     Selvtest: uten tømmer står den («tom for tømmer»).
// (3) I 3D (når 3D er på): hallen med de fire maskinene tegnes med modellene (flere bokser enn den gamle ene kassen) uten feil.
// Alt settes tilbake (byggene, lageret, pengene, byggesettet).
module.exports = {
  navn: 'ut9-maskiner2 (maskiner i egen fabrikk)',
  kjør: async (pg) => pg.evaluate(async () => {
    const d = {}, BS = window.ByggesettRegler, LB = window.Leir, PR = window.Produksjon, feil = [], ok = (v, t) => { if (!v) feil.push(t); };
    if (!BS || !window.Byggesett || !window.LeirSpill || !PR) return { ok: false, tekst: 'byggesettet/produksjonen er ikke lastet' };
    const l = LeirSpill.tilstand(), S = OppstartSpill.tilstand(); if (!l || !S) return { ok: false, tekst: 'ingen leir' };
    const NYE = ['bs_flishogger', 'bs_filetmaskin', 'bs_ballepresse', 'bs_knuser'];
    const før = { ider: new Set(l.bygg.map(b => b.id)), lager: JSON.stringify(l.lager), penger: S.penger, V: { ...Byggesett.tilstand() } };
    const o = Byggesett.opphav(), U = BS.U; let id = Math.max(0, ...l.bygg.map(b => b.id)) + 2000;
    try {
      // (1) delene, knappene og ikonene
      for (const t of NYE) { const B = LB.BYGG[t + '_1']; ok(B && B.maskin && PR.REGLER.maskiner[B.maskinType], t + ' mangler i Leir.BYGG eller reglene'); }
      Byggesett.åpne(); Byggesett.velg({ fane: 'maskin' }); await new Promise(r => setTimeout(r, 300));
      { const kn = [...document.querySelectorAll('#byggesett .faner button')].find(b => /maskin/i.test(b.textContent)); if (kn) kn.click(); await new Promise(r => setTimeout(r, 300)); }
      const tekst = (document.getElementById('byggesett') || document.body).textContent; d.knapper = ['Flishogger', 'Filetmaskin', 'Ballepresse', 'Steinknuser'].filter(n => tekst.includes(n));
      ok(d.knapper.length === 4, 'fanen Maskin viser ikke de nye maskinene: ' + d.knapper.join(', '));
      d.ikoner = NYE.filter(t => window.Ikoner && Ikoner.BYGG[t + '_1'] && Ikoner.har(Ikoner.BYGG[t + '_1'])).length; ok(d.ikoner === 4, 'ikonene mangler (' + d.ikoner + ' av 4)');
      // (2) en hall med to porter og en flishogger
      let i0 = Math.round((S.leir.x + 70 - o.ox) / U / 4) * 4, j0 = Math.round((S.leir.y - 60 - o.oy) / U / 4) * 4;
      const M = BS.lagHus({ navn: 'Prøvehall', w: 8, h: 16, s: 4, gulv: 'bs_fundament', stoff: 'blikk', tak: 'bs_tak_blikk', inngang: 'port' });
      const D = M.deler.map(q => ({ ...q })); const p2 = D.find(q => q.a === 'x' && q.j === 16 && q.i === 4); if (p2) p2.type = 'bs_vegg_blikk_port_4';
      // (7. des) Hoveddelen av kontrollen gjerder inn leiren (lukket gjerde ca. 80 m øst for midten). Hallen sto tvers over gjerdet, så stripa
      // bak det var stengt inne, og maskinene ved østveggen fikk «Ingen vei til bruksplassen» – spillet hadde rett, stedet var feil. Hallen
      // flyttes nå i steg på fire ruter til HELE gulvet nås fra leirens midte (ingen bygg, gjerder eller andre vegger i veien).
      if (window.Vei) { const gamle = BS.fraLeir(l, LB).map(a => ({ ...a, ferdig: true })), start = [S.leir.x, S.leir.y];
        const fri = (i, j) => { const deler = gamle.concat(D.map((q, k) => ({ ...q, i: q.i + i, j: q.j + j, u: true, id: 'hall' + k, ferdig: true })));
          const K = Vei.lag({ deler, leir: l, opphav: o, start, midt: [o.ox + (i + 4) * U, o.oy + (j + 8) * U], prøve: true });
          for (let b = .25; b < 16; b += .5) for (let a = .25; a < 8; a += .5) if (!Vei.kanNå({ x: o.ox + (i + a) * U, y: o.oy + (j + b) * U, e: 1 }, { kart: K }).ok) return false;
          return true; };
        const kand = []; for (let b = -10; b <= 10; b++) for (let a = -10; a <= 10; a++) kand.push([a * 4, b * 4]); kand.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));
        let funnet = null, prøvd = 0; for (const [a, b] of kand.slice(0, 80)) { prøvd++; if (fri(i0 + a, j0 + b)) { funnet = [a, b]; break; } }
        if (!funnet) return { ok: false, tekst: 'fant ikke et sted til prøvehallen der hele gulvet nås fra leirens midte (' + prøvd + ' steder prøvd rundt ' + Math.round(o.ox + i0 * U) + '/' + Math.round(o.oy + j0 * U) + ')', data: d };
        d.hallFlyttet = [funnet[0], funnet[1], prøvd]; i0 += funnet[0]; j0 += funnet[1]; }
      for (const q0 of D) { const q = { ...q0, i: q0.i + i0, j: q0.j + j0, u: true }, m = BS.midt(o, q); l.bygg.push({ id: id++, type: q.type, x: m.x, y: m.y, ret: m.ret, igjen: 0, hp: 1, nivå: 1, pris: 0, bs: BS.plassFor(q) }); }
      const sett = async (maskin, i, j, rot) => { Byggesett.velg({ fane: 'maskin', maskin, rot, nivå: 'auto' }); Byggesett.trykk(o.ox + (i + .5) * U, o.oy + (j + .5) * U); await Byggesett.oppdater(); return Byggesett.forslag()[0] || null; };
      const lagt = {};
      for (const [t, i, j] of [['bs_flishogger', 2, 3], ['bs_filetmaskin', 2, 8], ['bs_ballepresse', 5, 3], ['bs_knuser', 5, 9]]) { const q = await sett(t, i0 + i, j0 + j, 1); d[t] = q ? q.feil || 'ok' : 'ingen';
        if (q && !q.feil) { Byggesett.bekreft(true); const b = l.bygg.find(x => !før.ider.has(x.id) && x.type === t + '_1'); if (b) { b.igjen = 0; lagt[t] = b; } } }
      // hjelp til feilsøking (7. des: «Ingen vei til bruksplassen» bare sent i hele kontrollen): hva annet står ved prøvehallen?
      if (NYE.some(t => d[t] !== 'ok') || window.__maskinDiag) { const hx = o.ox + (i0 + 4) * U, hy = o.oy + (j0 + 8) * U;
        d.diag = { V: Byggesett.tilstand(), bygg: l.bygg.length, nye: l.bygg.filter(b => !før.ider.has(b.id)).length, hall: [Math.round(hx), Math.round(hy)], leir: [Math.round(S.leir.x), Math.round(S.leir.y)],
          nær: l.bygg.filter(b => før.ider.has(b.id) && Math.hypot(b.x - hx, b.y - hy) < 45).map(b => b.type + ' ' + Math.round(b.x - hx) + ',' + Math.round(b.y - hy) + (b.bs ? ' bs' : '')).slice(0, 30),
          gjerder: Array.isArray(l.gjerder) ? l.gjerder.length : undefined, forslag: Byggesett.forslag().slice(0, 2).map(q => ({ feil: q.feil, d: q.d })) };
        // nås selve hallen fra leirens midte (uten den nye maskinen)? og hvilke deler står i hallen?
        try { const alle = BS.fraLeir(l, LB).map(a => ({ ...a, ferdig: true })), K = Vei.lag({ deler: alle, leir: l, opphav: o, start: [S.leir.x, S.leir.y], prøve: true }), typer = {};
          for (const a of alle) if (a.i >= i0 - 1 && a.i <= i0 + 9 && a.j >= j0 - 1 && a.j <= j0 + 17) typer[a.type] = (typer[a.type] || 0) + 1;
          d.diag.hallNås = [[2, 12], [5, 12], [5, 3], [5, 9]].map(([i, j]) => { const r = Vei.kanNå({ x: o.ox + (i0 + i + .5) * U, y: o.oy + (j0 + j + .5) * U, e: 1 }, { kart: K }); return r.ok ? 'ja' : r.grunn; }); d.diag.typer = typer;
          // den siste maskinen som ble prøvd: fotavtrykket, bruksplassene (i hallens ruter) og et kart over hallen med maskinen satt inn
          // ('.' nås, '#' sperret, ' ' uten gulv, 'd' rom uten dør, 'l' låst, '~' ingen vei) – nord øverst, en halv rute per tegn
          // (når alle ble godtatt og feilsøkingen er tvunget fram med __maskinDiag: den sist satte maskinen, tatt ut og satt inn igjen)
          const q = Byggesett.forslag()[0], satt = q && q.d ? null : alle.filter(a => /^bs_(knuser|ballepresse)_/.test(a.type)).pop(), dd = q && q.d ? { ...q.d, id: 'ny', ferdig: true } : satt;
          if (dd && window.Fabrikk) { const K2 = Vei.lag({ deler: alle.filter(a => a !== satt).concat([dd]), leir: l, opphav: o, start: [S.leir.x, S.leir.y], prøve: true }), mm = BS.midt(o, dd), Pl = Fabrikk.plasser({ type: dd.type, x: mm.x, y: mm.y, ret: mm.ret });
            const celle = pt => [+((pt.x - o.ox) / U - i0).toFixed(2), +((pt.y - o.oy) / U - j0).toFixed(2)], svar = r => (r.ok ? 'ja' : r.grunn), B0 = LB.BYGG[dd.type] || {};
            d.diag.maskin = { type: dd.type, midt: celle(mm), ret: mm.ret, r: dd.r, fot: B0.fot || [B0.w, B0.h], del: BS.DELER[dd.type] && { s: BS.DELER[dd.type].s, w: BS.DELER[dd.type].w, h: BS.DELER[dd.type].h }, bruks: Pl.bruks.map(pt => [...celle(pt), svar(Vei.kanNå({ x: pt.x, y: pt.y, e: 1, bruksplass: true }, { kart: K2 }))]) };
            const tegn = r => (r.ok ? '.' : /sperret/.test(r.grunn) ? '#' : /gulv/.test(r.grunn) ? ' ' : /dør/.test(r.grunn) ? 'd' : /låst/.test(r.grunn) ? 'l' : '~'), rader = [];
            for (let j = 16.25; j >= -.5; j -= .5) { let rad = ''; for (let i = -.25; i < 8.5; i += .5) rad += tegn(Vei.kanNå({ x: o.ox + (i0 + i) * U, y: o.oy + (j0 + j) * U, e: 1 }, { kart: K2 })); rader.push(rad); }
            d.diag.kart = rader; }
        } catch (e) { d.diag.hallNås = 'feil: ' + String(e && e.message).slice(0, 80); } }
      // (7. des) alle fire skal få plass: i en full kjøring fikk to av dem «Ingen vei til bruksplassen» uten at vakta sa fra
      for (const t of NYE) ok(d[t] === 'ok', t + ' ble ikke godtatt i hallen: ' + d[t]);
      ok(lagt.bs_flishogger, 'flishoggeren ble ikke godtatt i hallen: ' + d.bs_flishogger);
      d.lagt = Object.keys(lagt).length;
      if (lagt.bs_flishogger) { const L = l, b = lagt.bs_flishogger;
        L.lager.tømmer = 10; const f0 = L.lager.flis || 0, r = PR.steg(PR.ny(), L, 60, { kraft: 6 }), s = r.status[b.id]; d.flis = Math.round(((L.lager.flis || 0) - f0) * 100) / 100; d.går = s && s.tekst;
        ok(s && s.går && d.flis > .5, 'flishoggeren laget ikke flis: ' + JSON.stringify({ tekst: d.går, flis: d.flis }));
        L.lager.tømmer = 0; const s2 = PR.steg(PR.ny(), L, 60, { kraft: 6 }).status[b.id]; d.selvtest = s2 && s2.tekst; ok(s2 && !s2.går && /tømmer/.test(s2.tekst), 'selvtest: uten tømmer gikk den likevel: ' + d.selvtest); }
      // (3) 3D
      const i3d = typeof på3d !== 'undefined' && på3d;
      if (i3d && typeof R3 !== 'undefined' && R3 && R3.ut) { const adv = [], gml = console.error;
        // (7. des) leiren må ligge i 3D-utsnittet: i hele kontrollen sto 3D ved Snøhetta, og vakta sa bare «tegnet ingenting»
        { const borte = Math.hypot(S.leir.x - R3.ut.cx, S.leir.y - R3.ut.cy); ok(Math.max(Math.abs(S.leir.x - R3.ut.cx), Math.abs(S.leir.y - R3.ut.cy)) < R3.ut.S - 150, '3D-utsnittet ligger ikke ved leiren (' + (borte / 1000).toFixed(1) + ' km unna) – kontrollen skal sette 3D ved leiren før vaktene (grunn3d)'); } console.error = (...q) => { adv.push(q.join(' ')); gml.apply(console, q); };
        try { if (LeirSpill.oppdater3d) LeirSpill.oppdater3d(); if (window.Byggesett.lag3d) Byggesett.lag3d(); await new Promise(r => setTimeout(r, 1500)); } finally { console.error = gml; }
        let n = 0; R3.scene.traverse(m => { if (m.userData && m.userData.byggesett) n += m.geometry.attributes.position.count / 3; }); d.trekanter = n;
        ok(!adv.length, '3D: feil når hallen tegnes: ' + adv.slice(0, 2).join(' | ')); ok(n > 0, '3D: byggesettet tegnet ingenting');
      } else d.i3d = 'ikke prøvd (3D er av)';
    } catch (e) { feil.push('feil: ' + e.message); }
    finally {
      for (let k = l.bygg.length - 1; k >= 0; k--) if (!før.ider.has(l.bygg[k].id)) l.bygg.splice(k, 1);
      l.lager = JSON.parse(før.lager); const nå = OppstartSpill.tilstand().penger; if (nå < før.penger) OppstartSpill.gi(før.penger - nå); else if (nå > før.penger) OppstartSpill.betal(nå - før.penger);
      Byggesett.velg({ fane: før.V.fane, maskin: før.V.maskin, rot: før.V.rot, nivå: før.V.nivå }); if (!før.V.åpen) Byggesett.lukk();
      if (LeirSpill.lagre) LeirSpill.lagre(); if (typeof skitten !== 'undefined') skitten = true;
      if (typeof på3d !== 'undefined' && på3d && LeirSpill.oppdater3d) LeirSpill.oppdater3d();
    }
    return { ok: !feil.length, tekst: feil.length ? feil.join('; ') : `knapper ${d.knapper.length}, ikoner ${d.ikoner}, ${d.lagt} maskiner satt i hallen, flishogger ${d.flis} m³ flis/t, selvtest «${d.selvtest}»` + (d.trekanter ? `, 3D ${Math.round(d.trekanter)} trekanter` : ', 3D ikke prøvd'), data: d };
  }),
};
