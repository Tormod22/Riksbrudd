// VAKT ut14-fs-strid (flerspiller F2a, 3. des): de andre spillernes kjøretøy som mål, flagg, krigslinja, samlet melding og panel
// (spill/spillere.js). Uten tjener: to falske spillere – én i krig med flagg, kjøretøy og leir, én alliert. Kjøretøyets antall og
// helse leses av utsnittet (r), spøkelseskjøretøy havner aldri i KJORETOY, eget lag får krigsspillerens kjøretøy som mål (ikke den
// alliertes, ikke når eieren er borte) og sender påSkade({ mål: { kj } }), brukSkade skader eget kjøretøy (bare fra en i krig),
// treffene samles i ÉN loggmelding og merkes i kartet, krigslinja viser varsel/krig og skriver ikke til DOM når teksten er lik,
// flagget blir et bilde, trykk gir panelet med «Diplomati», «slått ut» og «et kjøretøy er ødelagt» meldes, ruiner huskes.
// I 3D: flaggstanga flyttes ut av trær, og et ekte trykk på en annen spillers leir gir panelet.
// Alt settes tilbake.
module.exports = {
  navn: 'ut14-fs-strid: de andres kjøretøy som mål, flagg, krigslinje, samlet melding og panel',
  kjør: async (pg, profil) => { const res = await pg.evaluate(async () => {
    const feil = [], data = {};
    const sjekk = (b, t) => { if (!b) feil.push(t); };
    const vent = ms => new Promise(r => setTimeout(r, ms));
    if (!window.Spillere || !Spillere.kjMål) return { ok: false, tekst: 'window.Spillere.kjMål mangler', data };
    const O = OppstartSpill.tilstand(), L0 = O && O.leir; if (!L0) return { ok: false, tekst: 'ingen leir', data };
    const egne = ENHETER.filter(s => s.side === 'blå' && !s.karakter && Array.isArray(s.menn) && s.menn.some(m => m.hp >= 1));
    if (!egne.length) return { ok: false, tekst: 'ingen egne lag', data };
    const a = egne[0], R = Spillere.REGLER, K = 'u14k', V = 'u14a';
    // alt som kan endres, huskes
    const tempo0 = tempo, tid0 = tid, valgt0 = valgt, kam0 = { x: kam.x, y: kam.y, m: kam.m }, kopi = new Map();
    for (const s of ENHETER) kopi.set(s, { x: s.x, y: s.y, hp: s.menn.map(m => m.hp), leder: s.leder, ammo: s.ammo, sko: s.skyterPå, ut: s.slattUtMeldt, sti: s.sti });
    const KJ0 = KJORETOY.slice(), kjKopi = new Map(KJORETOY.map(k => [k, { antall: k.antall, skade: k.skade, x: k.x, y: k.y }])), SK0 = SKUDD.length;
    const sendt = [], av = Spillere.påSkade(m => sendt.push(m));
    const NS = window.NettSelskap, varsler0 = NS ? NS.varsler : undefined, haddeVarsler = !!(NS && Object.prototype.hasOwnProperty.call(NS, 'varsler'));
    const nettÅpen = !!(document.getElementById('nett') && document.getElementById('nett').classList.contains('på'));
    const LS = window.LeirSpill && LeirSpill.tilstand(), testBygg = { id: 987655, type: 'brakke', x: L0.x + 30, y: L0.y + 30, ret: 0, nivå: 1, hp: 1, igjen: 0 };
    const loggTekst = () => [...document.querySelectorAll('#logg div')].map(d => d.textContent);
    const fl = { mønster: 'loddrett', farger: ['#7a1f1c', '#f2ead6', '#1f1f22'], symbol: 'stjerne', symbolfarge: '#c9a227', bokstaver: 'NF', bokstavfarge: '#1f1f22' };
    const infoK = (på = true, forhold = 'krig') => ({ navn: 'Ola', selskap: 'Nordfjell AS', farge: '#c0503a', på, forhold, flagg: fl });
    const kx = Math.round(a.x + 6), ky = Math.round(a.y), lx = Math.round(L0.x + 2600), ly = Math.round(L0.y);
    const snitt = (r, o = {}) => ({ lag: o.lag || [{ nid: K + '-1', navn: '1. lag', x: Math.round(a.x + 20), y: Math.round(a.y + 8), mål: null, menn: 12, hp: 12 }],
      kjøretøy: r == null ? [] : [{ nid: K + '-k', type: 'lastebil', x: kx, y: ky, mål: null, r }],
      leir: { x: lx, y: ly, bygg: o.bygg || [{ id: 1, type: 'brakke', x: lx, y: ly + 30, ret: 0, nivå: 1, hp: 1 }, { id: 2, type: 'verksted', x: lx + 40, y: ly, ret: .4, nivå: 1, hp: .3 }] } });
    try {
      tempo = 0;
      Spillere.sett(K, infoK(), snitt(3.4));
      Spillere.sett(V, { navn: 'Per', selskap: 'Vestvakt', farge: '#4aa070', på: true, forhold: 'allianse' },
        { lag: [], kjøretøy: [{ nid: V + '-k', type: 'lastebil', x: Math.round(a.x - 5), y: Math.round(a.y), mål: null }], leir: { x: lx, y: ly + 3000, bygg: [] } });
      const p = Spillere.spiller(K), k = p && p.kjøretøy[0];
      // 1) antall og helse fra utsnittet, aldri i KJORETOY
      sjekk(k && k.antall === 3 && Math.abs(k.skade - .4) < 1e-9, 'kjøretøyet i utsnittet (r 3,4) gir tre kjøretøy med 40 % skade');
      { const q = Spillere.spiller(V).kjøretøy[0]; sjekk(q && q.antall === 1 && q.skade === 0, 'kjøretøy uten antall/r: ett helt'); }
      sjekk(KJORETOY.length === KJ0.length && !KJORETOY.some(q => q.spøkelse || q.spiller), 'spøkelseskjøretøy ligger ikke i KJORETOY');
      // 2) mål: bare i krig, bare når eieren er pålogget
      const q1 = Spillere.kjMål(a, 600); data.mål = q1 ? { nid: q1.kj.nid, avstand: Math.round(q1.avstand) } : null;
      sjekk(q1 && q1.kj.nid === K + '-k' && q1.avstand < 10, 'eget lag får krigsspillerens kjøretøy som mål (ikke den alliertes, som står nærmere)');
      sjekk(!Spillere.kjMål(a, 3), 'kjøretøy lenger unna enn grensa er ikke mål');
      Spillere.sett(K, infoK(false), null); sjekk(!Spillere.kjMål(a, 600), 'eieren er borte: kjøretøyet er vernet');
      Spillere.sett(K, infoK(true, 'fred'), null); sjekk(!Spillere.kjMål(a, 600), 'fred: kjøretøyet er ikke et mål');
      Spillere.sett(K, infoK(), null); sjekk(!!Spillere.kjMål(a, 600), 'krig igjen: mål igjen');
      // 3) den ekte runden (motKjøretøy i enheter-visning.js): treffene går til påSkade med mål.kj, ikke til noe lokalt kjøretøy
      const spøk = ENHETER.find(s => s.spøkelse && s.spiller === K); const sx = spøk.x; spøk.x += 3000;   // laget bort, så kjøretøyet er eneste mål
      if (window.S6 && S6.motKjøretøy) { for (let i = 0; i < 40 && !sendt.some(m => m.mål && m.mål.kj); i++) { for (const s of egne) s.skyterPå = null; S6.motKjøretøy(); } }
      const tilKj = sendt.filter(m => m.mål && m.mål.kj); data.påSkade = tilKj.slice(0, 2);
      sjekk(tilKj.length > 0 && tilKj.every(m => m.til === K && m.mål.kj === K + '-k' && m.treff >= 1 && m.treff <= 20 && m.fra != null), 'egen ild mot kjøretøyet kaller påSkade({ til, mål: { kj }, treff, fra })');
      sjekk(!sendt.some(m => m.til === V), 'ingen skade sendes til den allierte');
      sjekk(k.antall === 3 && Math.abs(k.skade - .4) < 1e-9, 'spøkelseskjøretøyet tar ingen skade lokalt (eieren regner den)');
      spøk.x = sx;
      { const n0 = sendt.length; sjekk(Spillere.treffKj(a, k, 45) && sendt.slice(n0).length === 3 && sendt.slice(n0).every(m => m.treff <= 20 && m.mål.kj === K + '-k'), '45 treff på et kjøretøy blir tre meldinger på høyst 20'); }
      // artilleri: en salve ved kjøretøyet gir treff på det (ganget opp), ikke på den alliertes
      { const n0 = sendt.length; Spillere.nedslag(kx, ky, 6, a); const d = sendt.slice(n0);
        sjekk(d.some(m => m.til === K && m.mål.kj === K + '-k') && d.filter(m => m.mål && m.mål.kj).reduce((n, m) => n + m.treff, 0) === 6 * R.artKjFaktor && !d.some(m => m.til === V), 'artillerinedslag ved kjøretøyet sender ' + 6 * R.artKjFaktor + ' treff på det'); }
      // (7. des) stridsvognkanonen: uten lag i sikte skyter den på krigsspillerens kjøretøy, og skaden sendes til eieren (ganget opp som
      // artilleriet). En prøvevogn som ikke ligger i KJORETOY; krigsspillerens lag flyttes bort så kjøretøyet er eneste mål.
      if (window.S6 && S6.kanon && Spillere.kjFiender) {
        sjekk(Spillere.kjFiender(a).length === 1 && Spillere.kjFiender(a)[0] === k, 'kjFiender: bare krigsspillerens kjøretøy (ikke den alliertes)');
        const vogn = { type: 'stridsvogn', side: 'blå', navn: 'Prøvevogn', x: kx + 150, y: ky, antall: 1 }, spk = ENHETER.find(s => s.spøkelse && s.spiller === K), sx2 = spk.x; spk.x += 30000;
        try {
          const n0 = sendt.length, s0 = { antall: k.antall, skade: k.skade }; let lagMål = false;
          for (let i = 0; i < 80 && !sendt.slice(n0).some(m => m.mål && m.mål.kj); i++) { vogn.skyterPå = null; S6.kanon(vogn); if (vogn.skyterPå && vogn.skyterPå !== k) { lagMål = true; break; } }
          const d = sendt.slice(n0).filter(m => m.mål && m.mål.kj); data.kanon = lagMål ? 'et annet mål sto nærmere – ikke prøvd' : { mål: vogn.skyterPå === k, treff: d.map(m => m.treff) };
          if (!lagMål) {
            sjekk(vogn.skyterPå === k && d.length > 0 && d.every(m => m.til === K && m.mål.kj === K + '-k') && d.reduce((n, m) => n + m.treff, 0) % R.artKjFaktor === 0, 'stridsvognkanonen skyter på krigsspillerens kjøretøy og sender treffene til eieren: ' + JSON.stringify(data.kanon));
            sjekk(k.antall === s0.antall && k.skade === s0.skade && !sendt.slice(n0).some(m => m.til === V), 'kanonen skader ikke kjøretøyet lokalt og treffer ikke den allierte');
            Spillere.sett(K, infoK(true, 'fred'), null); const n1 = sendt.length; for (let i = 0; i < 12; i++) { vogn.skyterPå = null; S6.kanon(vogn); }
            sjekk(vogn.skyterPå !== k && !sendt.slice(n1).some(m => m.mål && m.mål.kj), 'i fred skyter ikke kanonen på kjøretøyet'); Spillere.sett(K, infoK(), null);
          }
        } finally { spk.x = sx2; }
      } else data.kanon = 'S6.kanon mangler';
      // 4) eieren ser et kjøretøy mindre: «et kjøretøy er ødelagt» – og borte: «er ødelagt»
      Spillere.sett(K, infoK(), snitt(2.1)); await vent(30);
      sjekk(loggTekst().some(t => /Nordfjell AS.*et kjøretøy er ødelagt, 2 igjen/.test(t)), 'loggen sier at et kjøretøy i kolonnen er ødelagt (etter egen ild)');
      sjekk(Spillere.spiller(K).kjøretøy[0].antall === 2, 'antallet følger utsnittet');
      // 5) brukSkade mot eget kjøretøy: bare fra en i krig; samlet melding og merker
      const eget = KJORETOY.find(q => (q.side || 'blå') === 'blå'), b = egne[egne.length - 1];
      // et eget bygg skades og blir så ødelagt: «er ødelagt» straks, og bygget skal ikke stå i den samlede meldingen etterpå
      if (LS) { LS.bygg.push(testBygg); Spillere.brukSkade({ fra: K, mål: { bygg: testBygg.id }, treff: 5, fraLag: K + '-1' });
        sjekk(testBygg.hp < 1 && testBygg.hp > .8, 'brukSkade skader eget bygg (' + testBygg.hp + ')');
        for (let i = 0; i < 4 && LS.bygg.includes(testBygg) && testBygg.hp > 0; i++) Spillere.brukSkade({ fra: K, mål: { bygg: testBygg.id }, treff: 20, fraLag: K + '-1' });
        sjekk(loggTekst().some(t => /^Brakke er ødelagt av Nordfjell AS!/.test(t)), 'et ødelagt bygg meldes straks'); }
      if (eget) { const nid = Kommando.nid(eget, KJORETOY), før = { antall: eget.antall, skade: eget.skade || 0 };
        sjekk(!Spillere.brukSkade({ fra: V, mål: { kj: nid }, treff: 4, fraLag: 'x' }) && eget.antall === før.antall && (eget.skade || 0) === før.skade, 'skade på eget kjøretøy fra en alliert gjør ingenting');
        sjekk(Spillere.brukSkade({ fra: K, mål: { kj: nid }, treff: 4, fraLag: K + '-1' }) && ((eget.skade || 0) > før.skade || eget.antall < før.antall || !KJORETOY.includes(eget)), 'brukSkade({ mål: { kj } }) skader eget kjøretøy');
        const u = Spillere.utsnitt().kjøretøy.find(q => q.nid === nid); data.egetKj = u || null;
        if (KJORETOY.includes(eget)) sjekk(u && u.antall === eget.antall && Math.abs(u.hp - (1 - (eget.skade || 0))) < .011 && Math.abs(Spillere.kjTilstand({ r: u.r }).skade - (eget.skade || 0)) < .011, 'eget utsnitt bærer kjøretøyets antall og helse (også i r)');
        sjekk(!Spillere.brukSkade({ fra: K, mål: { kj: 'finnes-ikke' }, treff: 4 }), 'ukjent kjøretøy: ingenting'); }
      else data.egetKj = 'ingen egne kjøretøy – hoppet over';
      const hp0 = b.menn.reduce((n, m) => n + m.hp, 0); Spillere.brukSkade({ fra: K, mål: { lag: Kommando.nid(b, ENHETER) }, treff: 2, fraLag: K + '-1' });
      sjekk(b.menn.reduce((n, m) => n + m.hp, 0) < hp0, 'brukSkade skader eget lag som før');
      data.merker = Spillere.beskutt().length; sjekk(data.merker >= 1, 'merke i kartet der du blir beskutt');
      const før = loggTekst().filter(t => /Du blir beskutt av Nordfjell AS/.test(t)).length; await vent(R.samleMs + 350);
      const meld = loggTekst().filter(t => /Du blir beskutt av Nordfjell AS/.test(t)); data.melding = meld[0] || null;
      // (står en lik melding der fra før, slår loggen dem sammen med «(×2)» – derfor «høyst én ny linje»)
      sjekk(meld.length >= 1 && meld.length <= før + 1 && (!eget || / og /.test(meld[0])), 'ÉN samlet melding «Du blir beskutt av Nordfjell AS: … og …» (fikk ' + (meld.length - før) + ' nye)');
      if (LS) sjekk(meld.length && !/Brakke \(/.test(meld[0]), 'bygget som ble ødelagt, står ikke i den samlede meldingen (' + meld[0] + ')');
      // 6) flagget
      { const c = Spillere.flaggBilde(K); let ulike = 0; if (c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, sett = new Set(); for (let i = 0; i < d.length; i += 4 * 37) sett.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); ulike = sett.size; }
        data.flaggfarger = ulike; sjekk(c && ulike >= 3, 'flagget til krigsspilleren er et bilde med flere farger');
        sjekk(!Spillere.flaggBilde(V), 'spiller uten flagg: ikke noe flaggbilde (merket som før)'); }
      // 7) krigslinja
      const KL = () => document.getElementById('krigslinje');
      Spillere.oppdaterKrigslinje();
      sjekk(KL() && KL().classList.contains('på') && KL().textContent === 'I krig med Nordfjell AS' && document.body.classList.contains('krigsl'), 'krigslinja: «I krig med Nordfjell AS»');
      if (NS) { NS.varsler = () => [{ id: V, navn: 'Vestvakt', minIgjen: 11.4 }]; Spillere.oppdaterKrigslinje();
        sjekk(KL().textContent === 'Krig med Vestvakt om 12 min · I krig med Nordfjell AS' && KL().classList.contains('varsel'), 'krigslinja: varselet teller i hele minutter («' + KL().textContent + '»)'); }
      { let skriv = 0; const mo = new MutationObserver(l => { skriv += l.length; }); mo.observe(KL(), { childList: true, characterData: true, subtree: true, attributes: true });
        for (let i = 0; i < 50; i++) Spillere.oppdaterKrigslinje(); await vent(20); mo.disconnect(); data.skriv = skriv; sjekk(skriv === 0, 'krigslinja skriver ikke til DOM når teksten er lik (' + skriv + ' skrivinger på 50 kall)'); }
      { const r = KL().getBoundingClientRect(); data.linje = { topp: Math.round(r.top), venstre: Math.round(r.left), bredde: Math.round(r.width) }; sjekk(r.width > 60 && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.top < innerHeight / 3, 'krigslinja står øverst og innenfor skjermen'); }
      if (NS) { if (haddeVarsler) NS.varsler = varsler0; else delete NS.varsler; Spillere.oppdaterKrigslinje(); }
      // 8) trykk: panelet med Diplomati
      { kam.x = kx; kam.y = ky; kam.m = 1; sjekk(Spillere.trykk(kx, ky, 14) === true, 'trykk på kjøretøyet treffer');
        const navn = document.getElementById('pnavn').textContent, sub = document.getElementById('psub').textContent, kn = document.getElementById('spdipl'); data.panel = { navn, sub };
        sjekk(navn === 'Nordfjell AS' && /Lastebil/.test(sub) && /×2/.test(sub) && /I krig med deg/.test(sub) && /Pålogget/.test(sub) && !!kn, 'panelet: selskap, kjøretøy, forhold, pålogget og «Diplomati» (' + sub + ')');
        sjekk(Spillere.trykk(lx, ly, 14) === true && /Leiren: 2 bygg, 1 skadet/.test(document.getElementById('psub').textContent), 'trykk på leirmerket: «Leiren: 2 bygg, 1 skadet»');
        sjekk(Spillere.trykk(lx + 40, ly, 14) === true && /30 % helse/.test(document.getElementById('psub').textContent), 'trykk på et bygg: helsa');
        sjekk(Spillere.trykk(lx + 900, ly + 900, 14) === false, 'trykk i tomme skogen: ikke noe panel fra de andre spillerne');
        const kn2 = document.getElementById('spdipl'); if (kn2 && window.NETT && NETT.åpen) { kn2.click(); await vent(60); sjekk(document.getElementById('nett').classList.contains('på'), '«Diplomati» åpner «Spill sammen»'); if (!nettÅpen) NETT.åpen(false); }
        if (typeof lukkPanel === 'function') lukkPanel(); }
      // 9) slått ut av din ild
      { for (const s of egne) s.skyterPå = null; const n0 = sendt.length; for (let i = 0; i < 14 && !sendt.slice(n0).some(m => m.mål && m.mål.lag === K + '-1'); i++) kamprunde();
        if (sendt.slice(n0).some(m => m.mål && m.mål.lag === K + '-1')) { Spillere.sett(K, infoK(), snitt(2.1, { lag: [{ nid: K + '-1', navn: '1. lag', x: Math.round(a.x + 20), y: Math.round(a.y + 8), mål: null, menn: 5, hp: 5 }] })); await vent(30);
          sjekk(loggTekst().some(t => /^1\. lag fra Nordfjell AS er slått ut\./.test(t)), 'loggen: «1. lag fra Nordfjell AS er slått ut.»'); }
        else data.slåttUt = 'egen kamprunde traff ikke laget – hoppet over'; }
      // 10) ruiner: et skadet bygg som forsvinner fra utsnittet
      Spillere.sett(K, infoK(), snitt(2.1, { bygg: [{ id: 1, type: 'brakke', x: lx, y: ly + 30, ret: 0, nivå: 1, hp: 1 }] }));
      { const L = Spillere.spiller(K).leir; sjekk(L && L.bygg.length === 1 && L.ruiner && L.ruiner.length === 1 && L.ruiner[0].type === 'verksted', 'et skadet bygg som blir borte, står igjen som ruin'); }
      // 11) tegningen tåler alt dette (2D), og billig
      { kam.x = lx; kam.y = ly; kam.m = 1; skitten = true; await vent(120); kam.x = kx; kam.y = ky; skitten = true; await vent(120); }
      { const u12 = snitt(4.2); u12.kjøretøy = Array.from({ length: 4 }, (_, i) => ({ nid: 'k' + i, type: 'lastebil', x: kx + i * 20, y: ky + 50, mål: null, r: 3 + i / 10 }));
        const t0 = performance.now(); for (let i = 0; i < 200; i++) { u12.kjøretøy[0].x += 1; Spillere.sett(K, infoK(), u12); }
        data.msPerSett = Math.round((performance.now() - t0) / 200 * 1000) / 1000; sjekk(data.msPerSett < 2, 'sett() er billig (' + data.msPerSett + ' ms per kall)'); }
      // (7. des) flaggstanga i 3D står ikke i et tre: leiren til krigsspilleren legges midt i en trestamme, og stanga skal da stå
      // minst 3 m fra alle stammer (Spillere.sjekk3d().flaggSted)
      if (typeof på3d !== 'undefined' && på3d && typeof R3 !== 'undefined' && R3 && R3.ut && R3.hindre && !R3.bygger && Spillere._bygg3d) {
        const u3 = R3.ut; let tre = null, best = Infinity;
        for (const liste of R3.hindre.values()) for (const o of liste) { if (o.P || !Number.isFinite(o.x)) continue; const d = Math.hypot(o.x, o.y); if (d < best && d < u3.S - 60) { best = d; tre = o; } }
        if (tre) {
          Spillere.sett(K, infoK(), { lag: [], kjøretøy: [], leir: { x: Math.round(u3.cx + tre.x), y: Math.round(u3.cy + tre.y), bygg: [] } }); Spillere._bygg3d(R3);
          const st = Spillere.sjekk3d().flaggSted.find(q => q.id === K); let nær = Infinity;
          if (st) for (const liste of R3.hindre.values()) for (const o of liste) if (!o.P && Number.isFinite(o.x)) nær = Math.min(nær, Math.hypot(o.x - st.x, o.y - st.y));
          data.flagg3d = st ? { flyttet: st.flyttet, nærmesteTre: Math.round(nær * 10) / 10, fraLeiren: Math.round(Math.hypot(st.x - tre.x, st.y - tre.y) * 10) / 10 } : null;
          sjekk(!!st && st.flyttet && nær >= 3 && !hindring3d(st.x, st.y, R3.hindre) && data.flagg3d.fraLeiren <= 40, 'flaggstanga i 3D flyttes ut av treet: ' + JSON.stringify(data.flagg3d));
        } else data.flagg3d = 'ingen trær i utsnittet';
      } else data.flagg3d = 'uten 3D';
      // fjern
      Spillere.fjern(K); Spillere.fjern(V); Spillere.oppdaterKrigslinje();
      sjekk(!KL().classList.contains('på') && !document.body.classList.contains('krigsl'), 'uten spillere: krigslinja er borte');
      sjekk(!Spillere.kjMål(a, 600) && Spillere.alle().length === 0, 'fjern() rydder kjøretøyene');
    } catch (e) { feil.push('unntak: ' + e.message); }
    finally {
      av(); Spillere.fjern(K); Spillere.fjern(V); try { Spillere.oppdaterKrigslinje(); } catch (e) { /* ok */ }
      if (NS) { if (haddeVarsler) NS.varsler = varsler0; else delete NS.varsler; }
      for (const [s, q] of kopi) { if (!ENHETER.includes(s)) continue; s.x = q.x; s.y = q.y; q.hp.forEach((v, i) => { if (s.menn[i]) s.menn[i].hp = v; }); s.leder = q.leder; s.ammo = q.ammo; s.skyterPå = q.sko; s.slattUtMeldt = q.ut; s.sti = q.sti; }
      KJORETOY.length = 0; for (const q of KJ0) KJORETOY.push(q); for (const [q, v] of kjKopi) { q.antall = v.antall; q.skade = v.skade; q.x = v.x; q.y = v.y; }
      if (LS) { LS.bygg = LS.bygg.filter(q => q !== testBygg); try { if (LeirSpill.oppdater3d) LeirSpill.oppdater3d(); if (LeirSpill.lagre) LeirSpill.lagre(); } catch (e) { /* ok */ } }
      SKUDD.length = Math.min(SKUDD.length, SK0);
      kam.x = kam0.x; kam.y = kam0.y; kam.m = kam0.m; tempo = tempo0; tid = tid0; valgt = valgt0; skitten = true;
    }
    return { ok: !feil.length, tekst: feil.length ? feil.join(' | ') : 'kjøretøy som mål, påSkade/brukSkade med kj, samlet melding, merker, flagg, krigslinje, panel, slått ut og ruiner virker', data };
  });
    // (7. des) et EKTE trykk i 3D (mus på PC, finger på mobil) på en annen spillers leirmerke gir panelet med selskapet.
    // Leiren legges et sted i bildet der ingenting annet tar trykket (ikke ved egne bygg eller lag, ikke under en knapp).
    try {
      const sted = await pg.evaluate(() => {
        if (!(typeof på3d !== 'undefined' && på3d && typeof R3 !== 'undefined' && R3 && R3.ut && !R3.bygger) || R3.fot || !window.Spillere || typeof proj3 !== 'function') return null;
        const u = R3.ut, c3 = document.getElementById('c3'), c = c3.getBoundingClientRect(), LS = window.LeirSpill && LeirSpill.tilstand(), bygg = LS ? LS.bygg : [];
        if (typeof lukkPanel === 'function') lukkPanel();
        for (const [dx, dy] of [[70, 0], [-70, 0], [0, 70], [0, -70], [120, 60], [-120, -60], [0, 0], [160, 0], [0, 160]]) {
          const X = Math.round(u.cx + R3.bane.x + dx), Y = Math.round(u.cy + R3.bane.y + dy);
          if (bygg.some(b => Math.hypot(b.x - X, b.y - Y) < 45) || ENHETER.some(s => Math.hypot(s.x - X, s.y - Y) < 45) || KJORETOY.some(k => Math.hypot(k.x - X, k.y - Y) < 45)) continue;
          const q = proj3(X, Y, 0); if (!q) continue; const x = c.left + q[0], y = c.top + q[1];
          if (x < c.left + 20 || y < c.top + 20 || x > c.right - 20 || y > c.bottom - 20 || document.elementFromPoint(x, y) !== c3) continue;
          Spillere.sett('u14t', { navn: 'Ola', selskap: 'Nordfjell AS', farge: '#c0503a', på: true, forhold: 'fred' }, { lag: [], kjøretøy: [], leir: { x: X, y: Y, bygg: [] } });
          return { x, y, X, Y };
        }
        return { utenfor: true };
      });
      if (sted && !sted.utenfor) {
        if (profil && profil !== 'PC') { try { await pg.touchscreen.tap(sted.x, sted.y); } catch (e) { await pg.mouse.click(sted.x, sted.y); } } else await pg.mouse.click(sted.x, sted.y);
        await pg.waitForTimeout(200);
        const etter = await pg.evaluate(() => { const P = document.getElementById('panel'); return { på: P.classList.contains('på'), spiller: P.dataset.spiller || null, navn: document.getElementById('pnavn').textContent, sub: document.getElementById('psub').textContent }; });
        res.data.trykk3d = etter;
        if (!(etter.på && etter.spiller === 'u14t' && etter.navn === 'Nordfjell AS' && /Leiren/.test(etter.sub))) { const t = 'et trykk i 3D på en annen spillers leir ga ikke panelet: ' + JSON.stringify(etter); res.tekst = res.ok ? t : res.tekst + ' | ' + t; res.ok = false; }
        else res.tekst += '; trykk i 3D på leiren gir panelet';
      } else res.data.trykk3d = sted ? 'fant ikke et ledig sted i bildet' : 'uten 3D';
    } catch (e) { res.tekst = (res.ok ? '' : res.tekst + ' | ') + 'unntak i 3D-trykket: ' + e.message; res.ok = false; }
    finally { await pg.evaluate(() => { if (window.Spillere) { Spillere.fjern('u14t'); try { Spillere.oppdaterKrigslinje(); } catch (e) { /* ok */ } } const P = document.getElementById('panel'); if (P && P.dataset.spiller === 'u14t' && typeof lukkPanel === 'function') lukkPanel(); }).catch(() => {}); }
    return res;
  }
};
