/* Riksbrudd – EGET SELSKAP I EN FELLES VERDEN (flerspiller F1, ut13-fs-nett, 30. nov – docs/plan-flerspiller.md kapittel 9).
 * Nettleserens side av protokoll v2: hver spiller har sitt eget selskap og sin egen leir i samme Norge. Din leir regnes her, som i
 * enspiller. Tjeneren på vertens PC har spillerlista, den felles klokka med avstemningen om farten, diplomatiet, handelsboka, meldingene
 * og siste «utsnitt» (lag, kjøretøy, leir) av hver spiller. De andre spillerne vises hos deg gjennom window.Spillere (spill/spillere.js).
 *   - Lagringen: mens du er i verden KODE, ligger spillet ditt under «riksbrudd@KODE/…» (spill/nett-lager.js). Å gå inn i eller ut av en
 *     verden laster siden på nytt, så alle modulene leser fra riktig plass.
 *   - Klokka: tid og tempo følger tjenerens «klokke» mykt (aldri bakover). Ligger du langt bak (du var borte), regnes leiren fram i
 *     600× / 3600× til den felles klokka – «mens du var borte».
 *   - Farten: fartsknappene blir forslag (index.html spør NettSelskap.fangFart); ⏭, pause og 600× brukes ikke.
 *   - Den gamle måten («Hjelp til i en annens leir», spill/flerspiller-visning.js) er uendret.
 * Reglene øverst er uten DOM (Node: require('./nett-selskap'); nettleser: globalThis.NettRegler) – test_nett_selskap.js.
 * Alle tallene er Claudes forslag.
 */
(function (rot) {
  'use strict';
  // ---------- reglene ----------
  // Claudes forslag
  const REGLER = {
    utsnittMs: 500,        // høyst to utsnitt i sekundet
    utsnittStille: 5000,   // uendret utsnitt sendes likevel hvert 5. sekund
    justerAndel: 0.2,      // så mye av avstanden bak tjenerens klokke som tas igjen per tiendedels sekund
    hoppOver: 3,           // spillminutter bak: mer enn dette = regn leiren fram (i stedet for å skyve klokka)
    framFort: 360,         // mer enn seks spilltimer igjen: 3600×, ellers 600×
    foran: 0.05,           // spillminutter foran tjeneren før farten dempes (klokka går aldri bakover)
    demp: 0.85,            // farten mens du venter på tjenerens klokke
    farter: [1, 10, 60],
    krigVarsel: 30,        // spillminutter fra krigen er erklært til den gjelder (reserve når Flerspiller.REGLER mangler)
    leirAvstand: 2000,     // meter mellom leirene (reserve)
    trykkMs: 500,          // et skript som trykker på farten innen så lang tid etter et ekte trykk, regnes som spilleren
    varer: { tre: 'm³ planker', betong: 'm³ betong', stål: 't stål', diesel: 'l diesel', mat: 'rasjoner mat' },
  };
  const tall = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const parNøkkel = (a, b) => [String(a), String(b)].sort().join('|');
  // tjenerens tid nå (spillminutter): k = { tid, tempo, mottatt (ms) }
  const klokkeNå = (k, nåMs) => (!k ? null : tall(k.tid) + Math.max(0, nåMs - tall(k.mottatt, nåMs)) / 60000 * tall(k.tempo, 1));
  // hvordan klokka her skal følge tjenerens: { tid, tempo, fram } (tid går aldri bakover)
  function juster(lokal, mål, serverTempo, R = REGLER) {
    const d = mål - lokal, t = tall(serverTempo, 1);
    if (d > R.hoppOver) return { tid: lokal, tempo: d > R.framFort ? 3600 : 600, fram: true, igjen: d };
    if (d > 0) return { tid: d < 0.01 ? mål : lokal + d * R.justerAndel, tempo: t, fram: false, igjen: d };
    if (d < -R.foran) return { tid: lokal, tempo: t * R.demp, fram: false, igjen: d };
    return { tid: lokal, tempo: t, fram: false, igjen: d };
  }
  // forholdet til en annen spiller etter diplomatiet { par: { 'a|b': { forhold, forslag, krigFra } } } og klokka: krigen gjelder først fra krigFra
  function forhold(dipl, a, b, tidNå) {
    const p = dipl && dipl.par ? dipl.par[parNøkkel(a, b)] : null; if (!p) return 'fred';
    if (p.krigFra != null && Number.isFinite(+tidNå) && +tidNå < +p.krigFra) return p.forhold === 'krig' ? 'fred' : (p.forhold || 'fred');
    return ['fred', 'krig', 'allianse'].includes(p.forhold) ? p.forhold : 'fred';
  }
  // minutter til krigen gjelder (null når ingen krig er på vei)
  function krigOm(dipl, a, b, tidNå) {
    const p = dipl && dipl.par ? dipl.par[parNøkkel(a, b)] : null;
    if (!p || p.krigFra == null || !Number.isFinite(+tidNå)) return null; const m = +p.krigFra - +tidNå; return m > 0 ? m : null;
  }
  // en del av et tilbud { penger, varer: { navn: mengde } } renset (bare kjente varer, positive tall)
  function rensDel(d) {
    const ut = { penger: Math.max(0, Math.round(tall(d && d.penger))), varer: {} };
    for (const [n, v] of Object.entries((d && d.varer) || {})) if (REGLER.varer[n] && tall(v) > 0) ut.varer[n] = Math.round(tall(v) * 10) / 10;
    return ut;
  }
  const tomDel = d => !d || (!(d.penger > 0) && !Object.keys(d.varer || {}).length);
  // hva meg gir og får i en handel (h = { fra, til, gir, ber }): fra gir «gir» og får «ber»
  function handelDeler(h, meg) {
    if (!h) return null; if (h.fra === meg) return { ut: rensDel(h.gir), inn: rensDel(h.ber), med: h.til };
    if (h.til === meg) return { ut: rensDel(h.ber), inn: rensDel(h.gir), med: h.fra }; return null;
  }
  // kan jeg gi delen? har = { penger, varer: { tre, betong, stål, diesel, mat } } -> null | feiltekst
  function kanGi(del, har) {
    if (del.penger > (har.penger || 0)) return 'Kassa har ikke nok penger.';
    for (const [n, v] of Object.entries(del.varer)) if (v > ((har.varer || {})[n] || 0) + 1e-6) return `Leiren har ikke ${v} ${REGLER.varer[n]}.`;
    return null;
  }
  const kroner = kr => (kr >= 1e6 ? (Math.round(kr / 1e5) / 10).toString().replace('.', ',') + ' mill. kr' : Math.round(kr).toLocaleString('nb-NO') + ' kr');
  function delTekst(d) {
    const deler = []; if (d.penger > 0) deler.push(kroner(d.penger));
    for (const [n, v] of Object.entries(d.varer || {})) deler.push(String(v).replace('.', ',') + ' ' + REGLER.varer[n]); return deler.length ? deler.join(', ') : 'ingenting';
  }
  // sekunder igjen av et forslag (frist i ms siden 1970, eller sekunder igjen da klokka kom)
  function fristSek(forslag, mottatt, nåMs, nåDato) {
    if (!forslag || forslag.frist == null) return null; const f = +forslag.frist;
    return Math.max(0, Math.round(f > 1e11 ? (f - nåDato) / 1000 : f - (nåMs - mottatt) / 1000));
  }
  // leirens plass er lovlig når den ligger minst «avstand» fra de andre leirene: null | { m, hvem }
  function nærmesteLeir(x, y, andre) {
    let best = null; for (const a of andre || []) { if (!a || !Number.isFinite(+a.x)) continue; const m = Math.hypot(a.x - x, a.y - y); if (!best || m < best.m) best = { m, hvem: a.navn || 'en annen spiller' }; }
    return best;
  }
  // enkelt utsnitt av egne lag, kjøretøy og leir (reserve når Spillere.utsnitt mangler)
  function lagUtsnitt(lag, kj, leir, bygg) {
    const r = v => Math.round(v);
    const L = (lag || []).filter(s => s.side === 'blå' && !s.spøkelse && s.menn && s.menn.some(m => m.hp > 0)).slice(0, 60).map(s => {
      const lev = s.menn.filter(m => m.hp > 0), sist = s.sti && s.sti.length ? s.sti[s.sti.length - 1] : null;
      return { nid: s.nid, navn: String(s.navn || '').replace(/ \(deg\)$/, '').slice(0, 30), x: r(s.x), y: r(s.y), mål: sist ? [r(sist[0]), r(sist[1])] : null,
        menn: lev.length, hp: Math.round(lev.reduce((a, m) => a + m.hp, 0) / Math.max(1, lev.length) * 100) / 100, type: s.karakter ? 'karakter' : s.speider ? 'speider' : undefined };
    });
    const K = (kj || []).filter(k => (k.side || 'blå') === 'blå').slice(0, 40).map(k => ({ nid: k.nid || k.navn, type: k.type, x: r(k.x), y: r(k.y), mål: k.mål ? [r(k.mål[0]), r(k.mål[1])] : null }));
    const le = leir ? { x: r(leir.x), y: r(leir.y), bygg: (bygg || []).slice(0, 200).map(b => ({ id: b.id, type: b.type, x: r(b.x), y: r(b.y), ret: Math.round((+b.ret || 0) * 100) / 100, nivå: b.nivå || 1, hp: b.hp != null ? Math.round(b.hp * 100) / 100 : 1 })) } : null;
    return { lag: L, kjøretøy: K, leir: le };
  }
  // ---------- F2a (3. des, docs/plan-flerspiller.md kap. 9.5) – Claudes forslag ----------
  Object.assign(REGLER, {
    tettHvertMs: 1000,     // så ofte sammenlignes tettstedene her med tjenerens tabell
    tettIgjenMs: 5000,     // samme melding om samme tettsted sendes ikke oftere enn dette
    tettVentMs: 4000,      // så lenge etter at spillet er lest inn, ventes det før tettstedene meldes (lagringen leses først)
    stillingMs: 30000,     // stillingen sendes hvert 30. sekund …
    stillingMinMs: 5000,   // … og tidligst 5 sekunder etter forrige når tallene er endret
    loggKort: 8,           // så mange hendelser vises i «Hva har skjedd» før «Vis alle»
    sidenSistLogg: 4,      // så mange «siden sist»-linjer skrives i loggen (resten står i panelet)
  });
  const erSp = side => typeof side === 'string' && side.slice(0, 3) === 'sp:';
  // Krigene som er varslet, men ikke begynt: [{ id, navn, farge, minIgjen }] (spillminutter igjen), den nærmeste først
  function varsler(dipl, megId, spillere, tidNå) {
    const ut = [];
    for (const p of spillere || []) { if (!p || p.id === megId) continue; const m = krigOm(dipl, megId, p.id, tidNå);
      if (m != null) ut.push({ id: p.id, navn: p.selskap || p.navn || 'en annen spiller', farge: p.farge || '#9fd0ff', minIgjen: Math.round(m * 10) / 10 }); }
    return ut.sort((a, b) => a.minIgjen - b.minIgjen);
  }
  // Tettstedene her mot tjenerens tabell. lokal = { id: 'blå'|'rød'|'grønn'|'sp:<id>'|null } (eieren hos deg), tjener = { id: spiller-id },
  // før = tjenerens forrige tabell (bare når en ny tabell nettopp kom). Svar: { sett: [{ id, eier, fra, tapt }] (endres hos deg),
  // send: [{ id, tar }] (meldes til tjeneren) }.
  //  - en annen spiller eier det: vises som 'sp:<id>' hos deg. Står det som ditt hos deg, og tjeneren nettopp ga det bort (før = du):
  //    du har mistet det. Ellers har du nettopp tatt det hos deg: meld det (tjeneren avgjør).
  //  - tjeneren sier det er ditt: er det ikke ditt hos deg lenger (Ravnsund tok det), meldes det tapt.
  //  - ingen eier på tjeneren: ditt hos deg -> meld det; en gammel 'sp:' hos deg -> ingen eier.
  function tettPlan(lokal, tjener, megId, før) {
    const sett = [], send = [], T = tjener || {}, ider = new Set([...Object.keys(lokal || {}), ...Object.keys(T)]);
    for (const id of ider) {
      const harLokalt = Object.prototype.hasOwnProperty.call(lokal || {}, id), l = harLokalt ? lokal[id] || null : null, t = T[id] != null ? String(T[id]) : null;
      // tettsteder som ikke finnes i kartet her, røres ikke
      if (!harLokalt) continue;
      if (t && t !== megId) {
        if (l === 'blå') { if (før && før[id] === megId) sett.push({ id, eier: 'sp:' + t, fra: l, tapt: true }); else send.push({ id, tar: true }); }
        else if (l !== 'sp:' + t) sett.push({ id, eier: 'sp:' + t, fra: l });
      } else if (t === megId) {
        if (erSp(l)) sett.push({ id, eier: 'blå', fra: l }); else if (l !== 'blå') send.push({ id, tar: false });
      } else if (l === 'blå') send.push({ id, tar: true });
      else if (erSp(l)) sett.push({ id, eier: null, fra: l });
    }
    return { sett, send };
  }
  // Tallene til stillingen fra spillet: o = { penger, bygg: [{ pris, igjen }], personer, lag: [{ menn: [{ hp }] }], tettsteder, rykte }.
  // Selskapsverdien (Claudes forslag) = kassa + prisen på de ferdige byggene.
  function stillingTall(o) {
    const q = o || {}, bygg = (q.bygg || []).filter(b => b && !(b.igjen > 0)), lag = (q.lag || []).filter(l => l && l.menn && l.menn.some(m => m.hp > 0));
    const penger = Math.round(tall(q.penger)), verdi = penger + Math.round(bygg.reduce((a, b) => a + tall(b.pris), 0));
    return { verdi, penger, folk: Math.round(tall(q.personer)), lag: lag.length, mann: lag.reduce((a, l) => a + l.menn.filter(m => m.hp > 0).length, 0),
      tettsteder: Math.round(tall(q.tettsteder)), rykte: Math.round(tall(q.rykte)), bygg: bygg.length };
  }
  // «41,5 mill.» / «1,2 mrd.» / «350 000» (kort, til tabellen)
  function kortKr(kr) {
    const v = tall(kr), a = Math.abs(v), f = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
    return a >= 1e9 ? f(v / 1e9) + ' mrd.' : a >= 1e6 ? f(v / 1e6) + ' mill.' : Math.round(v).toLocaleString('nb-NO');
  }
  // Like farger: har to selskaper (nesten) samme farge, eller ligger fargen for nær din egen eller Ravnsund/Mosevakt, får den andre en
  // reservefarge hos deg. Rekkefølgen er etter id, så valget står fast. Claudes forslag: avstand 70 (av 441) og disse reservefargene.
  const RESERVEFARGER = ['#c9a24a', '#8a6fb8', '#3f9aa6', '#c77fa8', '#d07a3a', '#9aa84a', '#d9d2c0'], FARGEAVSTAND = 70;
  function rgb(f) { let m = /^#([0-9a-f]{6})/i.exec(String(f || '')); if (m) { const v = parseInt(m[1], 16); return [v >> 16, (v >> 8) & 255, v & 255]; }
    m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(String(f || '')); return m ? [parseInt(m[1] + m[1], 16), parseInt(m[2] + m[2], 16), parseInt(m[3] + m[3], 16)] : null; }
  function fargeAvstand(a, b) { const x = rgb(a), y = rgb(b); return x && y ? Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) : Infinity; }
  function skillFarger(spillere, egenId, egenFarge, opptatt) {
    const brukt = (opptatt || []).filter(rgb); if (rgb(egenFarge)) brukt.push(egenFarge);
    const nær = f => brukt.some(b => fargeAvstand(f, b) < FARGEAVSTAND), ut = {};
    for (const p of [...(spillere || [])].filter(p => p && p.id != null && p.id !== egenId).sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1))) {
      let f = rgb(p.farge) ? p.farge : null;
      if (!f || nær(f)) f = RESERVEFARGER.find(r => !nær(r)) || f || RESERVEFARGER[0];
      ut[p.id] = f; brukt.push(f);
    }
    return ut;
  }
  const api = { REGLER, parNøkkel, klokkeNå, juster, forhold, krigOm, rensDel, tomDel, handelDeler, kanGi, delTekst, kroner, fristSek, nærmesteLeir, lagUtsnitt,
    erSp, varsler, tettPlan, stillingTall, kortKr, skillFarger, fargeAvstand };
  rot.NettRegler = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // ---------- på siden ----------
  const F = window.Flerspiller || {}, NL = window.NettLager, N = window.NETT;
  const FR = () => { const A = F.REGLER || {}; return Object.assign({}, REGLER, A.krigsvarselMin ? { krigVarsel: A.krigsvarselMin } : {}, A.leirAvstand ? { leirAvstand: A.leirAvstand } : {}); };
  const NØKKEL = 'riksbrudd-nett';
  const les = () => { try { return JSON.parse(localStorage.getItem(NØKKEL) || '{}') || {}; } catch (e) { return {}; } };
  const skriv = o => { try { localStorage.setItem(NØKKEL, JSON.stringify(Object.assign(les(), o))); } catch (e) { /* privat vindu */ } };
  const lesE = () => les().eget || {};
  const skrivE = o => skriv({ eget: Object.assign(lesE(), o) });
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const sikkerLogg = t => { try { logg(t); } catch (e) { /* før spillet er klart */ } };
  const rensNavn = n => (F.rensNavn ? F.rensNavn(n) : String(n || '').replace(/[<>&"]/g, '').trim().slice(0, 24) || 'Spiller');

  const S = { på: !!(NL && NL.kode), kode: NL ? NL.kode : null, ws: null, tilkoblet: false, ønsket: false, forsøk: 0, id: null, vert: null, spillere: [],
    klokke: null, dipl: { par: {} }, handel: [], utsnitt: new Map(), sistTekst: '', sistSendt: 0, fram: false, nytt: false, startet: false,
    sendtSelskap: '', bekreftKrig: null, handelMed: null, status: '', utført: new Set(), sistTrykk: -1e9, meldtKrig: new Set(), test: false,
    // F2a: f2 = tjeneren kan felles tettsteder, stilling, logg, private meldinger og merker (en eldre tjener: false, og delene vises ikke)
    f2: false, tett: {}, tettSendt: new Map(), tettNei: new Set(), tettKlarKl: 0, stilling: {}, stillingTekst: '', stillingKl: 0, verdenslogg: [], sidenSist: [],
    visLogg: false, meldTil: '', utkast: '', merker: [], merkeVelg: false };
  window.NettSelskap = S;
  const meg = () => S.id;
  const navnPå = id => { const p = S.spillere.find(q => q.id === id); return p ? p.navn : 'en annen spiller'; };
  const selskapPå = id => { const p = S.spillere.find(q => q.id === id); return p && p.selskap ? p.selskap : navnPå(id); };
  const andre = () => S.spillere.filter(p => p.id !== S.id);
  const tidNå = () => (typeof tid !== 'undefined' ? tid : 0);
  const klokkeTid = () => (S.klokke ? klokkeNå(S.klokke, performance.now()) : tidNå());
  // forholdet nå: mens krigen er varslet (krigFra er ikke nådd) er det ikke krig ennå – ellers Flerspiller.forhold når den finnes
  function forholdTil(id) {
    const t = klokkeTid(), eget = forhold(S.dipl, S.id, id, t); if (krigOm(S.dipl, S.id, id, t) != null || !F.forhold) return eget;
    try { const f = F.forhold(S.dipl, S.id, id, t); const v = typeof f === 'string' ? f : f && f.forhold; return ['fred', 'krig', 'allianse'].includes(v) ? v : eget; } catch (e) { return eget; }
  }
  const spillKlar = () => { try { const T = window.OppstartSpill && OppstartSpill.tilstand(); return !!(T && T.ferdig && T.leir); } catch (e) { return false; } };
  function selskapNå() {
    try { const T = window.OppstartSpill && OppstartSpill.tilstand(); if (T && T.ferdig && T.fraksjon) {
      const fl = T.fraksjon.flagg, farge = fl && window.Oppstart && Oppstart.hovedfarge ? Oppstart.hovedfarge(fl) : '#6f9fd8';
      return { navn: T.fraksjon.navn || 'Selskapet', farge, flagg: fl || null }; } } catch (e) { /* ok */ }
    return { navn: (lesE().navn || 'Ny spiller') + 's selskap', farge: '#6f9fd8' };
  }

  // ---------- forbindelsen ----------
  function send(o) { if (S.ws && S.ws.readyState === 1) { S.ws.send(JSON.stringify(o)); return true; } return false; }
  function hei() {
    const e = lesE(), sel = selskapNå(); S.sendtSelskap = JSON.stringify(sel);
    send({ t: 'hei', v: 2, modus: 'eget', kode: S.kode || undefined, navn: e.navn || 'Spiller', token: (e.tokens || {})[S.kode] || undefined, selskap: sel, id: N ? N.id : undefined });
  }
  function koble(fn) {
    const e = lesE(); if (!e.adresse) { status('Mangler adressen til tjeneren.'); return; }
    let ws; try { ws = new WebSocket(e.adresse); } catch (x) { status('Fikk ikke koblet til: ' + x.message); return; }
    S.ws = ws; S.ønsket = true; status('Kobler til ' + e.adresse + ' …'); S.vedVelkommen = fn || null;
    ws.onopen = () => { S.forsøk = 0; hei(); };
    ws.onmessage = m => { let o; try { o = JSON.parse(m.data); } catch (x) { return; } try { motta(o); } catch (x) { console.warn('nett-selskap', o.t, x); } };
    ws.onclose = () => {
      if (S.ws !== ws) return; const var_ = S.tilkoblet; S.tilkoblet = false; S.ws = null; vis();
      if (!S.ønsket || !S.på) return;
      if (var_) sikkerLogg('Mistet forbindelsen med tjeneren. Prøver igjen … (leiren din går videre)');
      const vent = Math.min(30, 2 ** Math.min(5, ++S.forsøk)); status(`Ingen forbindelse – prøver igjen om ${vent} s.`);
      clearTimeout(S.igjen); S.igjen = setTimeout(() => { if (S.ønsket && !S.ws) koble(); }, vent * 1000);
    };
    ws.onerror = () => { /* onclose kommer etterpå */ };
  }
  function nyForbindelse() { S.sendtSelskap = JSON.stringify(selskapNå()); const ws = S.ws; S.ws = null; S.tilkoblet = false;
    if (ws) { ws.onclose = null; ws.onmessage = null; try { ws.close(); } catch (e) { /* ok */ } } koble(); }
  function koblFra() { S.ønsket = false; clearTimeout(S.igjen); const ws = S.ws; S.ws = null; S.tilkoblet = false; if (ws) try { ws.close(); } catch (e) { /* ok */ } }

  function motta(m) {
    switch (m.t) {
      case 'velkommen': {
        const v = m.verden || {}; S.id = m.id || S.id; S.vert = m.vert || null; S.kode = m.kode || v.kode || S.kode; S.tilkoblet = true; S.status = '';
        const e = lesE(), tokens = Object.assign({}, e.tokens || {}); if (m.token && S.kode) tokens[S.kode] = m.token;
        const kjent = Object.assign({}, e.kjent || {}); if (S.kode) kjent[S.kode] = { adresse: e.adresse, sist: Date.now() };
        skrivE({ tokens, kjent, id: S.id });
        if (S.vedVelkommen) { const f = S.vedVelkommen; S.vedVelkommen = null; f(m); return; }
        if (Array.isArray(v.spillere)) settSpillere(v.spillere, true);
        if (v.klokke) settKlokke(v.klokke, true);
        if (v.diplomati) settDiplomati(v.diplomati, true);
        if (v.handel) settHandel(v.handel.liste || v.handel, true);
        if (v.utsnitt && typeof v.utsnitt === 'object') for (const [id, u] of Object.entries(v.utsnitt)) if (id !== S.id) taUtsnitt(id, u);
        // F2a: en eldre tjener sender ingen av disse – da er de tomme, og panelet viser dem ikke
        S.f2 = !!(m.f2 || (v.tettsteder && typeof v.tettsteder === 'object'));
        S.stilling = v.stilling && typeof v.stilling === 'object' ? Object.assign({}, v.stilling) : {};
        S.verdenslogg = Array.isArray(v.logg) ? v.logg.slice() : [];
        S.merker = Array.isArray(v.merker) ? v.merker.slice() : [];
        if (S.f2) settTettsteder(v.tettsteder, null, true);
        if (S.f2 && v.sidenSist != null && !S.meldtSiden) { S.meldtSiden = true; visSidenSist(v.sidenSist); }
        S.stillingKl = 0;
        if (!S.meldtInne && (S.meldtInne = true)) sikkerLogg(`Du er i verden ${S.kode}. ${andre().length ? 'Med deg: ' + andre().map(p => p.navn).join(', ') + '.' : 'Ingen andre er her ennå.'}`);
        S.sistSendt = 0; break;
      }
      case 'spillere': settSpillere(m.spillere || m.liste || (Array.isArray(m.data) ? m.data : []), false); break;
      case 'utsnitt': if (m.fra && m.fra !== S.id) taUtsnitt(m.fra, m.data || m); break;
      case 'klokke': settKlokke(m, false); break;
      case 'diplomati': settDiplomati(m, false); break;
      case 'handel': settHandel(m.liste || [], false); break;
      case 'handel-utfør': utførHandel(m); break;
      case 'skade': if (window.Spillere && Spillere.brukSkade) { try { Spillere.brukSkade(m); } catch (e) { console.warn('skade', e); } } else sikkerLogg(`${selskapPå(m.fra)} skyter på deg.`); break;
      case 'melding':
        if (m.privat) sikkerLogg(m.fra === S.id ? `Privat til ${selskapPå(m.til)}: «${m.tekst}»` : `PRIVAT fra ${m.navn || navnPå(m.fra)}${m.selskap ? ' (' + m.selskap + ')' : ''} – bare du ser den: «${m.tekst}»`);
        else sikkerLogg(`${m.navn || navnPå(m.fra)}: «${m.tekst}»`);
        break;
      case 'tettsteder': S.f2 = true; settTettsteder(m.eiere, m.hendelse, false); break;
      case 'tettsted-avvist': tettAvvist(m); break;
      case 'stilling': if (m.fra && m.tall && typeof m.tall === 'object') S.stilling[m.fra] = m.tall; break;
      case 'logg': taLogg(m.ny); break;
      case 'merke': taMerke(m.merke); break;
      case 'feil': status(m.tekst || 'Feil fra tjeneren.'); sikkerLogg(m.tekst || 'Feil fra tjeneren.'); if (!S.tilkoblet) { S.ønsket = false; if (S.vedVelkommen) { S.vedVelkommen = null; } } break;
      default: break;
    }
    vis();
  }

  // ---------- spillerne og utsnittene ----------
  function info(id) { const p = S.spillere.find(q => q.id === id) || {}; return { navn: p.navn || 'Spiller', selskap: p.selskap || '', farge: p.farge || '#9fd0ff', på: p.på !== false, forhold: forholdTil(id), flagg: p.flagg || null }; }
  function oppdaterSpøkelse(id) { const u = S.utsnitt.get(id); if (!u || !window.Spillere || !Spillere.sett) return; try { Spillere.sett(id, info(id), u); } catch (e) { console.warn('Spillere.sett', e); } }
  function taUtsnitt(id, u) { if (!u || typeof u !== 'object') return; const r = { lag: u.lag || [], kjøretøy: u.kjøretøy || u.kjoretoy || [], leir: u.leir || null }; S.utsnitt.set(id, r); oppdaterSpøkelse(id); skitten = true; }
  function settSpillere(liste, stille) {
    const før = new Map(S.spillere.map(p => [p.id, p])); S.spillere = liste.filter(p => p && p.id).map(p => Object.assign({}, p, { navn: rensNavn(p.navn) }));
    // like farger skilles hos deg (din egen farge og Ravnsund/Mosevakt er opptatt)
    try { const F = window.Fraksjoner && Fraksjoner.FRAKSJONER, opptatt = F ? [F.rød && F.rød.lys, F.grønn && F.grønn.lys] : [];
      const kart = skillFarger(S.spillere, S.id, selskapNå().farge, opptatt); for (const p of S.spillere) if (kart[p.id]) p.farge = kart[p.id]; } catch (e) { /* som sendt */ }
    for (const p of S.spillere) { if (p.id === S.id) continue; const f = før.get(p.id);
      if (!stille && !f) sikkerLogg(`${p.navn}${p.selskap ? ' (' + p.selskap + ')' : ''} er med i verden.`);
      else if (!stille && f && f.på !== false && p.på === false) sikkerLogg(`${p.navn} logget av. Leiren og lagene hennes/hans er vernet mens de er borte.`);
      else if (!stille && f && f.på === false && p.på !== false) sikkerLogg(`${p.navn} er tilbake.`);
      oppdaterSpøkelse(p.id); }
    for (const [id] of før) if (!S.spillere.some(p => p.id === id)) { S.utsnitt.delete(id); if (window.Spillere && Spillere.fjern) try { Spillere.fjern(id); } catch (e) { /* ok */ } }
  }
  // ---------- F2a: felles tettsteder (kap. 9.5) ----------
  // Tjeneren har tabellen { tettsted-id: spiller-id }. Hos deg er dine egne «blå» og de andres 'sp:<id>' i TETTSTEDER (spill/garnison-visning.js).
  const TS = () => (window.TETTSTEDER && typeof TETTSTEDER.get === 'function' ? TETTSTEDER : null);
  const byene = () => { try { return (typeof INFRA !== 'undefined' && INFRA && INFRA.tettsted) || []; } catch (e) { return []; } };
  const byMed = id => byene().find(b => b && b.e && String(b.e.id) === String(id)) || null;
  const lokaleEiere = () => { const T = TS(), ut = {}; if (!T) return ut; for (const b of byene()) { const t = T.get(b.e.id); ut[String(b.e.id)] = t && t.eier ? t.eier : null; } return ut; };
  // spillet er lest inn (lagringen også): først da sammenlignes tettstedene
  const tettKlar = () => S.på && S.f2 && spillKlar() && !!TS() && S.tettKlarKl > 0 && performance.now() - S.tettKlarKl > REGLER.tettVentMs;
  function settLokalEier(id, eier) { const T = TS(), by = byMed(id); if (!T || !by) return null; const t = T.get(by.e.id) || {}; T.set(by.e.id, { eier: eier || null, inntar: null }); try { skitten = true; } catch (e) { /* før kartet */ } return { by, før: t.eier || null }; }
  function synkTettsteder(før) {
    if (!tettKlar()) return; const plan = tettPlan(lokaleEiere(), S.tett, S.id, før || null), nå = performance.now();
    for (const q of plan.sett) { const r = settLokalEier(q.id, q.eier); if (!r) continue;
      if (q.tapt) sikkerLogg(`Du har mistet ${r.by.e.navn} – ${selskapPå(q.eier.slice(3))} har tatt det.`); }
    if (!S.tilkoblet) return;
    for (const q of plan.send) { if (q.tar && S.tettNei.has(q.id)) continue; const f = S.tettSendt.get(q.id);
      if (f && f.tar === q.tar && nå - f.kl < REGLER.tettIgjenMs) continue; const by = byMed(q.id);
      S.tettSendt.set(q.id, { tar: q.tar, kl: nå }); const ut = { t: 'tettsted', id: q.id, navn: by ? by.e.navn : '', tar: q.tar };
      // (7. des) omrisset følger med når du tar et tettsted, så tjeneren selv kan se om eieren har lag der
      if (q.tar && by && by.deler && F.tettOmriss) { const o = F.tettOmriss(by.deler); if (o) ut.omriss = o; }
      send(ut); }
  }
  function settTettsteder(eiere, hendelse, stille) {
    const før = S.tett || {}; S.tett = eiere && typeof eiere === 'object' && !Array.isArray(eiere) ? Object.assign({}, eiere) : {};
    // et tettsted tjeneren har gitt deg, kan meldes på nytt senere (f.eks. tapt og tatt igjen)
    for (const id of Object.keys(S.tett)) if (S.tett[id] === S.id) S.tettNei.delete(id);
    synkTettsteder(stille ? null : før);
  }
  // tjeneren sa nei: tettstedet er en annens (fred, allianse eller eieren er borte) – det settes tilbake hos deg, med forklaring
  function tettAvvist(m) {
    if (!m || m.id == null) return; const id = String(m.id);
    if (m.eier && m.eier !== S.id) { S.tett[id] = m.eier; settLokalEier(id, 'sp:' + m.eier); }
    else { S.tettNei.add(id); if (m.grunn !== 'ugyldig') settLokalEier(id, null); }
    sikkerLogg(m.tekst || `Du fikk ikke ${m.navn || 'tettstedet'}.`);
  }
  // spill/garnison-visning.js spør før et inntak går: null = ja, ellers teksten spilleren får (andre sider enn deg: aldri, uten tekst)
  S.tettSperre = (by, side, eier) => {
    if (!S.på || !erSp(eier)) return null; if (side !== 'blå') return 'nei';
    const id = eier.slice(3), p = S.spillere.find(q => q.id === id);
    // en spiller som ikke finnes i verden lenger (gammel lagring): ingen sperre
    if (!p || !F.kanTaTettsted) return null;
    let forsvarere = 0; try { if (typeof ENHETER !== 'undefined' && window.Garnison) forsvarere = ENHETER.filter(q => q.spøkelse && String(q.spiller) === id && q.menn && q.menn.some(x => x.hp > 0) && Garnison.inni(by, q.x, q.y)).length; } catch (e) { forsvarere = 0; }
    const r = F.kanTaTettsted({ eier: id, av: S.id, diplomati: S.dipl, tid: klokkeTid(), pålogget: x => { const q = S.spillere.find(y => y.id === x); return !!q && q.på !== false; }, eierNavn: p.selskap || p.navn, navn: by && by.e ? by.e.navn : '', forsvarere });
    return r.ok ? null : r.tekst;
  };
  // navnet på en side 'sp:<id>' (tettstedpanelet og loggen i spill/garnison-visning.js)
  S.sideNavn = side => (erSp(side) ? selskapPå(side.slice(3)) : null);
  S.varsler = () => (S.på ? varsler(S.dipl, S.id, S.spillere, klokkeTid()) : []);

  // ---------- F2a: stillingen ----------
  function mineTall() {
    const T = window.OppstartSpill && OppstartSpill.tilstand(), L = window.LeirSpill && LeirSpill.tilstand ? LeirSpill.tilstand() : null, Fo = window.FolkSpill && FolkSpill.tilstand ? FolkSpill.tilstand() : null;
    let rykte = 0; try { const SS = window.SelskapSpill && SelskapSpill.tilstand && SelskapSpill.tilstand(); rykte = SS && SS.sider && SS.sider.blå && SS.sider.blå.rykte ? SS.sider.blå.rykte.pålitelig : 0; } catch (e) { rykte = 0; }
    const pris = b => (b.pris != null ? b.pris : window.Leir && Leir.BYGG && Leir.BYGG[b.type] ? Leir.BYGG[b.type].pris : 0);
    return stillingTall({ penger: T ? T.penger : 0, bygg: L ? (L.bygg || []).map(b => ({ pris: pris(b), igjen: b.igjen })) : [], personer: Fo && Fo.personer ? Fo.personer.length : 0,
      lag: typeof ENHETER !== 'undefined' ? ENHETER.filter(q => q.side === 'blå' && !q.spøkelse && !q.karakter) : [], tettsteder: Object.values(lokaleEiere()).filter(e => e === 'blå').length, rykte });
  }
  S.mineTall = mineTall;
  function sendStilling() {
    if (!S.på || !S.f2 || !S.tilkoblet || !spillKlar()) return; const nå = performance.now(); if (nå - S.stillingKl < REGLER.stillingMinMs) return;
    let t; try { t = mineTall(); } catch (e) { return; } const tekst = JSON.stringify(t);
    if (tekst === S.stillingTekst && nå - S.stillingKl < REGLER.stillingMs) return;
    S.stillingTekst = tekst; S.stillingKl = nå; S.stilling[S.id] = Object.assign({}, t, { tid: Math.round(klokkeTid()) }); send({ t: 'stilling', tall: t });
  }
  // ---------- F2a: verdensloggen ----------
  const loggLinje = h => (F.loggTekst ? F.loggTekst(h, id => (S.spillere.some(p => p.id === id) ? selskapPå(id) : null), S.id) : '');
  const tidT = t => (F.tidTekst ? F.tidTekst(t) : '');
  // nye hendelser fra tjeneren: de som ikke gjelder deg selv, får én linje i loggen (dine egne meldes av diplomatiet, handelen og tettstedene)
  function taLogg(ny) {
    for (const h of Array.isArray(ny) ? ny : []) { if (!h || S.verdenslogg.some(q => q.nr === h.nr)) continue; S.verdenslogg.push(h);
      const max = (F.REGLER && F.REGLER.maksLogg) || 100; while (S.verdenslogg.length > max) S.verdenslogg.shift();
      // «kom inn» står alt i loggen fra spillerlista
      const min = h.av === S.id || h.med === S.id || h.fra === S.id, t = loggLinje(h); if (!min && t && h.hva !== 'inn') sikkerLogg('I verden: ' + t); }
  }
  // ved pålogging: det som har skjedd siden sist (kort i loggen, hele lista øverst i panelet til du trykker «Lest»)
  function visSidenSist(sett) {
    const nye = (F.sidenSist ? F.sidenSist(S.verdenslogg, sett) : []).filter(h => loggLinje(h)); S.sidenSist = nye; if (!nye.length) return;
    sikkerLogg(`Siden sist i verden ${S.kode}: ${nye.length === 1 ? 'én hendelse' : nye.length + ' hendelser'}${nye.length > REGLER.sidenSistLogg ? ' – se alle under «Spill sammen»' : ''}.`);
    for (const h of nye.slice(-REGLER.sidenSistLogg)) sikkerLogg(`Siden sist (${tidT(h.tid)}): ${loggLinje(h)}`);
  }
  // ---------- F2a: merker i kartet til de allierte ----------
  function taMerke(mk) {
    if (!mk || !Number.isFinite(+mk.x) || !Number.isFinite(+mk.y)) return; S.merker = S.merker.filter(q => !(q.fra === mk.fra && q.x === mk.x && q.y === mk.y)); S.merker.push(mk);
    if (mk.fra !== S.id) sikkerLogg(`${selskapPå(mk.fra)} har merket et sted i kartet for deg${mk.tekst ? ': «' + mk.tekst + '»' : ''}. Merket står i ${(F.REGLER && F.REGLER.merkeMin) || 10} spillminutter.`);
    else sikkerLogg('Merket er sendt til de allierte.');
    try { skitten = true; } catch (e) { /* før kartet */ }
  }
  const harAlliert = () => andre().some(p => p.på !== false && forholdTil(p.id) === 'allianse');
  S.sendMerke = (x, y, tekst) => send({ t: 'merke', x: Math.round(x), y: Math.round(y), tekst: String(tekst || '').slice(0, 40) });
  S.sendMelding = (tekst, til) => { const t = String(tekst || '').trim().slice(0, 300); if (!t) return false;
    return til ? send({ t: 'privat', til, tekst: t }) : send({ t: 'melding', tekst: t }); };

  // ---------- klokka og avstemningen ----------
  function settKlokke(k, stille) {
    const før = S.klokke; S.klokke = { tid: tall(k.tid), tempo: tall(k.tempo, 1), forslag: k.forslag || null, mottatt: performance.now(), dato: Date.now() };
    const f = S.klokke.forslag, ff = før && før.forslag;
    if (f && (!ff || ff.tempo !== f.tempo || ff.av !== f.av) && f.av !== S.id && !stille) sikkerLogg(`${navnPå(f.av)} foreslår ${f.tempo}× – svar Ja eller Nei øverst på skjermen.`);
    if (før && før.tempo !== S.klokke.tempo && !stille) sikkerLogg(S.klokke.tempo > 1 ? `Farten er nå ${S.klokke.tempo}× – alle sa ja.` : `Farten er tilbake på 1×${ff ? '' : ''}.`);
    else if (ff && !f && før && før.tempo === S.klokke.tempo && !stille) sikkerLogg(`Forslaget om ${ff.tempo}× falt – farten er fortsatt ${S.klokke.tempo}×.`);
    settFartKnapp(S.klokke.tempo); visStemme();
  }
  function settFartKnapp(v) {
    const id = { 1: 'sp1', 10: 'sp2', 60: 'sp3' }[v] || 'sp1';
    for (const b of document.querySelectorAll('.knapper button[id^="sp"]')) { b.classList.toggle('på', b.id === id); b.classList.remove('sist'); }
  }
  // index.html (fartsknappene): i en felles verden er et trykk på farten et forslag. Svar true = trykket er tatt her.
  S.fangFart = (id, v, e) => {
    if (!S.på) return false;
    if (v === 0 || v === 600) { sikkerLogg('I en felles verden brukes ikke pause og 600× – farten stemmes over (1×, 10× eller 60×).'); return true; }
    const ekte = (e && e.isTrusted) || performance.now() - S.sistTrykk < REGLER.trykkMs; if (!ekte) return true;
    if (!S.tilkoblet) { sikkerLogg('Ingen forbindelse med tjeneren – farten følger den felles klokka.'); return true; }
    const k = S.klokke || { tempo: 1 }, f = k.forslag;
    if (f && f.tempo === v && f.av !== S.id) { stem(true); return true; }
    if (v === k.tempo && !f) { settFartKnapp(k.tempo); return true; }
    send({ t: 'fart', tempo: v }); sikkerLogg(v === 1 ? 'Du ber om 1×.' : `Du foreslår ${v}×. Farten endres når alle som er pålogget, har sagt ja.`); settFartKnapp(k.tempo); return true;
  };
  function stem(ja) { send({ t: 'stemme', ja: !!ja }); S.stemt = S.klokke && S.klokke.forslag ? JSON.stringify(S.klokke.forslag) : null; sikkerLogg(ja ? 'Du sa ja.' : 'Du sa nei – farten blir 1×.'); visStemme(); }
  S.stem = stem;
  // følg tjenerens klokke hver tiendedels sekund (og regn fram det som skjedde mens du var borte)
  function følgKlokka() {
    if (!S.på || !S.klokke || !spillKlar() || typeof tid === 'undefined') return;
    if (!S.startet) { S.startet = true; if (!NL.harSpill() || S.nytt) { S.nytt = false; const m = klokkeTid(); if (m > tid) tid = m; } }
    const r = juster(tid, klokkeTid(), S.klokke.tempo);
    if (r.fram) {
      if (!S.fram) { S.fram = true; const t = r.igjen >= 90 ? Math.round(r.igjen / 6) / 10 + ' t' : Math.round(r.igjen) + ' min'; sikkerLogg(`Verden har gått videre mens du var borte (${t}). Regner fram det som skjedde i leiren din …`); }
      tempo = r.tempo;
    } else {
      if (S.fram) { S.fram = false; sikkerLogg('Leiren din er regnet fram til den felles klokka.'); }
      tid = r.tid; tempo = r.tempo;
    }
    // krigen som var på vei, gjelder nå
    for (const p of andre()) { const key = parNøkkel(S.id, p.id), q = S.dipl.par && S.dipl.par[key];
      if (q && q.krigFra != null && klokkeTid() >= q.krigFra && !S.meldtKrig.has(key + ':begynt')) { S.meldtKrig.add(key + ':begynt'); sikkerLogg(`Krigen med ${selskapPå(p.id)} gjelder nå. Lagene deres er fiender.`); oppdaterSpøkelse(p.id); } }
  }
  // ---------- utsnittet ditt ----------
  function mittUtsnitt() {
    if (window.Spillere && Spillere.utsnitt) { try { return Spillere.utsnitt(); } catch (e) { console.warn('Spillere.utsnitt', e); } }
    const T = window.OppstartSpill && OppstartSpill.tilstand(), L = window.LeirSpill && LeirSpill.tilstand ? LeirSpill.tilstand() : null;
    if (typeof ENHETER !== 'undefined' && window.Kommando) for (const s of ENHETER) if (s.nid == null && s.side === 'blå') Kommando.nid(s, ENHETER);
    return lagUtsnitt(typeof ENHETER !== 'undefined' ? ENHETER : [], window.KJORETOY || [], T && T.leir, L ? L.bygg : []);
  }
  function sendUtsnitt() {
    if (!S.på || !S.tilkoblet || !spillKlar()) return; const nå = performance.now(); if (nå - S.sistSendt < REGLER.utsnittMs) return;
    const u = mittUtsnitt(); if (!u) return; const t = JSON.stringify(u);
    if (t === S.sistTekst && nå - S.sistSendt < REGLER.utsnittStille) return;
    S.sistTekst = t; S.sistSendt = nå; send(Object.assign({ t: 'utsnitt' }, u)); S.sendte = (S.sendte || 0) + 1;
    // har selskapet fått navn og farge (startskjermen er ferdig), får tjeneren det med et nytt «hei»
    // (tjeneren tar bare imot «hei» først på en forbindelse: vi kobler til på nytt med samme nøkkel)
    const sel = JSON.stringify(selskapNå()); if (sel !== S.sendtSelskap) nyForbindelse();
  }
  // ---------- diplomatiet ----------
  const VIL = { allianse: 'allianse', fred: 'fred', krig: 'krig' };
  // hendelse fra tjeneren ({ av, med, vil, hva } – hva fra Flerspiller.nyDiplomati / 'krig begynt'): én tydelig linje i loggen
  function diplomatiHendelse(e) {
    if (!e || (e.av !== S.id && e.med !== S.id)) return; const annen = e.av === S.id ? e.med : e.av, hvem = selskapPå(annen), jeg = e.av === S.id;
    const q = S.dipl.par[parNøkkel(S.id, annen)] || {}, om = q.krigFra != null ? Math.max(0, Math.round(q.krigFra - klokkeTid())) : FR().krigVarsel;
    const T = { 'krig erklært': jeg ? null : `${hvem} har erklært krig mot deg! Krigen gjelder om ${om} spillminutter – gjør leiren klar.`,
      'allianse foreslått': jeg ? null : `${hvem} foreslår allianse. Svar under «Spill sammen».`, 'allianse': `Allianse med ${hvem}: dere ser hverandres lag.`,
      'fred foreslått': jeg ? null : `${hvem} foreslår fred. Svar under «Spill sammen».`, 'fred': `Fred med ${hvem}.`,
      'krigen tatt tilbake': jeg ? `Du tok tilbake krigserklæringen mot ${hvem}.` : `${hvem} tok tilbake krigserklæringen.`,
      'alliansen brutt': jeg ? `Du brøt alliansen med ${hvem}.` : `${hvem} har brutt alliansen med deg.`,
      'forslaget avslått': jeg ? null : `${hvem} sa nei til forslaget ditt.` };
    if (e.hva === 'krig begynt') { const k = parNøkkel(S.id, annen) + ':begynt'; if (!S.meldtKrig.has(k)) { S.meldtKrig.add(k); sikkerLogg(`Krigen med ${hvem} gjelder nå. Lagene deres er fiender.`); } return; }
    if (T[e.hva]) sikkerLogg(T[e.hva]);
  }
  function settDiplomati(d, stille) {
    const før = S.dipl || { par: {} }; S.dipl = { par: (d && d.par) || {} };
    if (d && d.hendelse && !stille) { diplomatiHendelse(d.hendelse); for (const p of andre()) oppdaterSpøkelse(p.id); return; }
    for (const p of andre()) {
      const key = parNøkkel(S.id, p.id), a = (før.par || {})[key] || {}, b = S.dipl.par[key] || {}, hvem = selskapPå(p.id);
      if (!stille) {
        if (b.forslag && (!a.forslag || a.forslag.vil !== b.forslag.vil) && b.forslag.av !== S.id) sikkerLogg(`${hvem} foreslår ${b.forslag.vil === 'allianse' ? 'allianse' : 'fred'}. Svar under «Spill sammen».`);
        if (b.krigFra != null && a.krigFra == null) { const om = Math.max(0, Math.round(b.krigFra - klokkeTid()));
          if (S.erklærte !== p.id) sikkerLogg(`${hvem} har erklært krig mot deg! Krigen gjelder om ${om} spillminutter – gjør leiren klar.`); }
        if (a.forhold && b.forhold && a.forhold !== b.forhold) {
          if (b.forhold === 'allianse') sikkerLogg(`Allianse med ${hvem}: dere ser hverandres lag.`);
          else if (b.forhold === 'fred' && a.forhold === 'krig') sikkerLogg(`Fred med ${hvem}.`);
          else if (b.forhold === 'fred' && a.forhold === 'allianse') sikkerLogg(`Alliansen med ${hvem} er over.`);
          else if (b.forhold === 'krig' && b.krigFra == null) sikkerLogg(`Krig med ${hvem}!`);
        }
      }
      oppdaterSpøkelse(p.id);
    }
  }
  function diplomati(med, vil) { if (!VIL[vil]) return; send({ t: 'diplomati', med, vil }); S.bekreftKrig = null; if (vil === 'krig') S.erklærte = med;
    const q = (S.dipl.par || {})[parNøkkel(S.id, med)] || {}, f = forholdTil(med), svar = q.forslag && q.forslag.av !== S.id && q.forslag.vil === vil;
    if (!svar && !(vil === 'fred' && (f === 'allianse' || q.erklærtAv === S.id) || (vil === 'fred' && q.forslag && q.forslag.av !== S.id)))
      sikkerLogg(vil === 'krig' ? `Du erklærer krig mot ${selskapPå(med)}. Den gjelder om ${FR().krigVarsel} spillminutter.` : vil === 'allianse' ? `Du foreslår allianse med ${selskapPå(med)}.` : `Du foreslår fred med ${selskapPå(med)}.`);
    vis(); }
  S.diplomati = diplomati;
  // ---------- handel ----------
  function har() {
    const T = window.OppstartSpill && OppstartSpill.tilstand(), L = window.LeirSpill && LeirSpill.tilstand ? LeirSpill.tilstand() : null, Fo = window.FolkSpill && FolkSpill.tilstand ? FolkSpill.tilstand() : null;
    return { penger: T ? T.penger : 0, varer: { tre: L ? L.lager.tre || 0 : 0, betong: L ? L.lager.betong || 0 : 0, stål: L ? L.lager.stål || 0 : 0, diesel: L ? L.drivstoff || 0 : 0, mat: Fo ? Fo.mat || 0 : 0 } };
  }
  S.har = har;
  function settHandel(liste, stille) {
    const før = new Map(S.handel.map(h => [h.id, h])); S.handel = Array.isArray(liste) ? liste : [];
    if (!stille) for (const h of S.handel) { const f = før.get(h.id);
      if (!f && h.til === S.id) sikkerLogg(`${selskapPå(h.fra)} vil handle: gir ${delTekst(rensDel(h.gir))}, ber om ${delTekst(rensDel(h.ber))}. Svar under «Spill sammen».`);
      else if (f && f.status !== h.status && h.fra === S.id && /nei|avsl/.test(h.status || '')) sikkerLogg(`${selskapPå(h.til)} sa nei til handelen.`); }
  }
  function sendTilbud(til, gir, ber, tekst) {
    const g = rensDel(gir), b = rensDel(ber); if (tomDel(g) && tomDel(b)) return 'Tilbudet er tomt.';
    const ikke = kanGi(g, har()); if (ikke) return ikke;
    const o = { til, gir: g, ber: b, tekst: String(tekst || '').slice(0, 200) };
    if (F.sjekkHandel) { try { const r = F.sjekkHandel(o); const feil = typeof r === 'string' ? r : r && r.feil; if (feil) return feil; } catch (e) { /* tjeneren sjekker */ } }
    send(Object.assign({ t: 'handel-tilbud' }, o)); sikkerLogg(`Tilbud sendt til ${selskapPå(til)}: du gir ${delTekst(g)} og ber om ${delTekst(b)}.`); return null;
  }
  S.sendTilbud = sendTilbud;
  function svarHandel(id, ja) {
    const h = S.handel.find(q => q.id === id); if (!h) return;
    if (ja) { const d = handelDeler(h, S.id), ikke = d && kanGi(d.ut, har()); if (ikke) { sikkerLogg('Du kan ikke si ja: ' + ikke); return; } }
    send({ t: 'handel-svar', id, ja: !!ja }); sikkerLogg(ja ? `Du sa ja til handelen med ${selskapPå(h.fra)}.` : `Du sa nei til handelen med ${selskapPå(h.fra)}.`);
  }
  S.svarHandel = svarHandel;
  // Tjeneren sier at handelen gjelder: hver trekker og legger til sin del (gjennom kommandolaget), og svarer «handel-ferdig»
  function registrerKommando() {
    if (!window.Kommando || Kommando.finnes('nettHandel')) return;
    Kommando.registrer('nettHandel', { leir: true,
      sjekk: k => (!k.ut || !k.inn ? 'Ugyldig handel.' : kanGi(rensDel(k.ut), har())),
      utfør: k => {
        const ut = rensDel(k.ut), inn = rensDel(k.inn), L = LeirSpill.tilstand(), Fo = window.FolkSpill && FolkSpill.tilstand ? FolkSpill.tilstand() : null, igjen = [];
        if (ut.penger > 0 && !OppstartSpill.betal(ut.penger)) throw new Error('kassa');
        for (const [n, v] of Object.entries(ut.varer)) { if (n === 'diesel') L.drivstoff = Math.max(0, (L.drivstoff || 0) - v); else if (n === 'mat') { if (Fo) Fo.mat = Math.max(0, Fo.mat - v); } else Leir.uttak(L, n, v, 'handel'); }
        if (inn.penger > 0) OppstartSpill.gi(inn.penger);
        for (const [n, v] of Object.entries(inn.varer)) {
          if (n === 'diesel') { const p = Math.max(0, Math.min(v, Leir.kapasitet(L) - (L.drivstoff || 0))); L.drivstoff = (L.drivstoff || 0) + p; if (p < v - .5) igjen.push(`${Math.round(v - p)} l diesel (tankene er fulle)`); }
          else if (n === 'mat') { if (Fo) Fo.mat += v; }
          else { const p = Leir.leggInn(L, n, v); if (p < v - .05) igjen.push(`${String(Math.round((v - p) * 10) / 10).replace('.', ',')} ${REGLER.varer[n]} (lageret er fullt)`); }
        }
        try { LeirSpill.lagre(); if (LeirSpill.visMeny) LeirSpill.visMeny(); } catch (e) { /* ok */ }
        return { igjen };
      },
      beskriv: k => `handler med ${selskapPå(k.med)}` });
  }
  function utførHandel(m) {
    if (!m || m.id == null || S.utført.has(m.id)) { if (m && m.id != null) send({ t: 'handel-ferdig', id: m.id }); return; }
    const d = handelDeler(m, S.id); if (!d) return; registrerKommando();
    const k = { type: 'nettHandel', id: m.id, med: d.med, ut: d.ut, inn: d.inn };
    const r = window.KOMMANDO ? KOMMANDO(k) : window.Kommando ? Kommando.utfør(k, { lag: typeof ENHETER !== 'undefined' ? ENHETER : [], side: 'blå', spiller: null }) : { ok: false, feil: 'Kommandolaget mangler.' };
    S.utført.add(m.id); const e = lesE(), u = Object.assign({}, e.utført || {}); u[S.kode] = [...S.utført].slice(-60); skrivE({ utført: u });
    if (r && r.ok !== false) { const igjen = r.svar && r.svar.igjen && r.svar.igjen.length ? ` Fikk ikke plass: ${r.svar.igjen.join(', ')}.` : '';
      sikkerLogg(`Handelen med ${selskapPå(d.med)} er gjort: du ga ${delTekst(d.ut)} og fikk ${delTekst(d.inn)}.${igjen}`); send({ t: 'handel-ferdig', id: m.id }); }
    else { sikkerLogg(`Handelen med ${selskapPå(d.med)} kunne ikke gjøres: ${(r && r.feil) || 'ukjent feil'}`); send({ t: 'handel-ferdig', id: m.id, ok: false, feil: (r && r.feil) || 'feil' }); }
  }
  S.utførHandel = utførHandel;

  // ---------- å gå inn i og ut av en verden ----------
  // Første gang: koble til (tjeneren lager verden når koden er tom), husk koden og nøkkelen, og last siden på nytt i verdens lagringsplass
  function gåInn(adresse, navn, kodeEllerLenke) {
    let adr = F.rensAdresse ? F.rensAdresse(adresse) : adresse, kode = null; const l = F.lesLenke ? F.lesLenke(kodeEllerLenke || '') : null;
    if (l) { adr = l.adresse; kode = l.kode; } else if (kodeEllerLenke && String(kodeEllerLenke).trim()) { kode = F.rensKode ? F.rensKode(kodeEllerLenke) : String(kodeEllerLenke).trim().toUpperCase(); if (!kode) { status('Koden har seks tegn (bokstaver og tall).'); vis(); return; } }
    if (!adr) { status('Ugyldig adresse til tjeneren.'); vis(); return; }
    if (F.kanKoble && !F.kanKoble(location.protocol, adr)) { status('Denne siden er lastet over https og kan bare koble til en wss-adresse (tunnelen) eller tjeneren på denne PC-en (localhost).'); vis(); return; }
    skrivE({ adresse: adr, navn: rensNavn(navn) }); S.kode = kode;
    koble(m => { const k = S.kode; koblFra(); if (!k) { status('Tjeneren ga ingen kode.'); vis(); return; }
      skrivE({ aktiv: k }); status(`Verden ${k} – laster spillet ditt der …`); vis(); if (!S.test) setTimeout(() => location.reload(), 300); });
  }
  S.gåInn = gåInn;
  S.settAdresse = a => { const r = F.rensAdresse ? F.rensAdresse(a) : a; if (r) skrivE({ adresse: r }); };
  function forlat() { koblFra(); skrivE({ aktiv: null }); sikkerLogg('Du går ut av verden. Laster ditt eget spill …'); if (!S.test) setTimeout(() => location.reload(), 300); }
  S.forlat = forlat;

  // ---------- leiren må ligge minst 2 km fra de andres ----------
  function andreLeirer() {
    const ut = []; for (const p of andre()) { const u = S.utsnitt.get(p.id), l = (u && u.leir) || p.leir; if (l && Number.isFinite(+l.x)) ut.push({ x: +l.x, y: +l.y, navn: p.selskap || p.navn }); } return ut;
  }
  function leirFeil(x, y) {
    const A = andreLeirer(); if (!A.length) return null; const R = FR();
    if (F.leirLovlig) { try { const r = F.leirLovlig(x, y, A); if (r === true || r === null || r === undefined || (r && r.ok)) return null;
      if (typeof r === 'string') return r; } catch (e) { /* reserve under */ } }
    const n = nærmesteLeir(x, y, A); if (!n || n.m >= R.leirAvstand) return null;
    return `I en felles verden må leiren ligge minst ${R.leirAvstand / 1000} km fra de andre spillernes leirer. Leiren til ${n.hvem} er bare ${(Math.round(n.m / 100) / 10).toString().replace('.', ',')} km unna.`;
  }
  S.leirFeil = leirFeil;
  if (S.på && window.Oppstart && Oppstart.gyldigLeir) { const g0 = Oppstart.gyldigLeir; Oppstart.gyldigLeir = function (x, y, v) { return g0.call(this, x, y, v) || leirFeil(x, y); }; }

  // ---------- panelet (inne i «Spill sammen», #nett fra flerspiller-visning.js) ----------
  let statusTekst = '';
  function status(t) { statusTekst = t; S.status = t; }
  const kort = s => String(s).slice(0, 40);
  function forholdMerke(id) {
    const f = forholdTil(id), om = krigOm(S.dipl, S.id, id, klokkeTid());
    if (om != null) return `<span class="fh krig">krig om ${Math.ceil(om)} min</span>`;
    return `<span class="fh ${f}">${{ fred: 'fred', krig: 'krig', allianse: 'allianse' }[f]}</span>`;
  }
  function spillerRad(p) {
    const f = forholdTil(p.id), key = parNøkkel(S.id, p.id), q = (S.dipl.par || {})[key] || {}, fs = q.forslag, om = krigOm(S.dipl, S.id, p.id, klokkeTid());
    let h = `<li class="sp"><div class="navn"><i style="background:${esc(p.farge || '#9fd0ff')}"></i><b>${esc(p.navn)}</b> <span>${esc(kort(p.selskap || ''))}</span> ${forholdMerke(p.id)} <span class="${p.på === false ? 'borte' : 'inne'}">${p.på === false ? 'borte' : 'pålogget'}</span></div>`;
    if (fs && fs.av !== S.id && S.lagtBort !== key + JSON.stringify(fs)) h += `<div class="forslag">${esc(p.navn)} foreslår ${fs.vil === 'allianse' ? 'allianse' : 'fred'}. <button data-e="dipl" data-id="${esc(p.id)}" data-v="${esc(fs.vil)}">Ja</button>${fs.vil === 'fred' && (f === 'krig' || om != null) ? `<button data-e="legg" data-id="${esc(p.id)}">Nei</button>` : `<button data-e="dipl" data-id="${esc(p.id)}" data-v="fred">Nei</button>`}</div>`;
    else if (fs && fs.av === S.id) h += `<div class="forslag">Venter på svar om ${fs.vil === 'allianse' ? 'allianse' : 'fred'} …</div>`;
    if (S.bekreftKrig === p.id) h += `<div class="forslag advar">Erklære krig mot ${esc(p.selskap || p.navn)}? Krigen gjelder om ${FR().krigVarsel} spillminutter, og da kan lagene deres skyte på hverandre. <button data-e="dipl" data-id="${esc(p.id)}" data-v="krig">Ja, erklær krig</button><button data-e="avbryt">Avbryt</button></div>`;
    const kn = [];
    if (f === 'fred' && om == null && !fs) kn.push(`<button data-e="dipl" data-id="${esc(p.id)}" data-v="allianse">Foreslå allianse</button>`);
    if (f === 'allianse') kn.push(`<button data-e="dipl" data-id="${esc(p.id)}" data-v="fred">Avslutt alliansen</button>`);
    if (f !== 'krig' && om == null && S.bekreftKrig !== p.id) kn.push(`<button data-e="krig" data-id="${esc(p.id)}">Erklær krig</button>`);
    if (om != null && q.erklærtAv === S.id) kn.push(`<button data-e="dipl" data-id="${esc(p.id)}" data-v="fred">Ta tilbake krigserklæringen</button>`);
    else if ((f === 'krig' || om != null) && !(fs && fs.av === S.id)) kn.push(`<button data-e="dipl" data-id="${esc(p.id)}" data-v="fred">${fs && fs.vil === 'fred' ? 'Godta fred' : 'Foreslå fred'}</button>`);
    if (p.på !== false) kn.push(`<button data-e="handel" data-id="${esc(p.id)}">Handel</button>`);
    return h + (kn.length ? `<div class="rad">${kn.join('')}</div>` : '') + (S.handelMed === p.id ? handelSkjema(p) : '') + '</li>';
  }
  function vareFelt(side) { return `<div class="varer"><label>Penger (kr)<input data-h="${side}-penger" inputmode="numeric" placeholder="0"></label>${Object.entries(REGLER.varer).map(([n, t]) => `<label>${esc(t)}<input data-h="${side}-${n}" inputmode="decimal" placeholder="0"></label>`).join('')}</div>`; }
  function handelSkjema(p) {
    const H = har(); return `<div class="handel"><h3>Tilbud til ${esc(p.navn)}</h3><p>Du har ${esc(kroner(H.penger))}, ${Object.entries(H.varer).map(([n, v]) => Math.round(v * 10) / 10 + ' ' + REGLER.varer[n]).join(', ')}.</p>
      <b>Du gir</b>${vareFelt('gir')}<b>Du ber om</b>${vareFelt('ber')}<label>Melding (valgfritt)<input data-h="tekst" maxlength="200"></label>
      <div class="rad"><button data-e="sendhandel" data-id="${esc(p.id)}">Send tilbudet</button><button data-e="lukkhandel">Avbryt</button></div></div>`;
  }
  function handelListe() {
    const åpne = S.handel.filter(h => (h.fra === S.id || h.til === S.id) && !/ferdig|utført|nei|avsl|ute|trukket/.test(h.status || ''));
    if (!åpne.length) return '';
    return `<section><h3>Handel</h3><ul class="hl">${åpne.map(h => { const inn = h.til === S.id, d = handelDeler(h, S.id);
      return `<li>${inn ? `<b>${esc(selskapPå(h.fra))}</b> gir ${esc(delTekst(d.inn))} og ber om ${esc(delTekst(d.ut))}.${h.tekst ? ` «${esc(h.tekst)}»` : ''}
        ${/ja|godtatt/.test(h.status || '') ? ' <i>Gjøres nå …</i>' : `<div class="rad"><button data-e="hsvar" data-id="${esc(h.id)}" data-v="1">Ja</button><button data-e="hsvar" data-id="${esc(h.id)}" data-v="0">Nei</button></div>`}`
        : `Til <b>${esc(selskapPå(h.til))}</b>: du gir ${esc(delTekst(d.ut))}, ber om ${esc(delTekst(d.inn))}. <i>${/ja|godtatt/.test(h.status || '') ? 'Gjøres nå …' : 'Venter på svar.'}</i>${/ja|godtatt/.test(h.status || '') ? '' : ` <button data-e="trekk" data-id="${esc(h.id)}">Trekk tilbake</button>`}`}</li>`; }).join('')}</ul></section>`;
  }
  S.html = () => {
    const k = S.klokke, e = lesE(), lenke = S.kode && e.adresse && /^wss:/i.test(e.adresse) && F.lagLenke ? F.lagLenke(location.origin + location.pathname, e.adresse, S.kode) + '&eget=1' : null;
    let h = `<section><h3>Verden ${esc(S.kode || '')} · eget selskap</h3><div class="kode">${esc(S.kode || '')}</div>
      <p>${S.tilkoblet ? `Tilkoblet. Felles klokke: <b>${k ? k.tempo : 1}×</b>${S.fram ? ' – regner fram leiren din …' : ''}.` : 'Ikke tilkoblet ennå.'} Leiren din regnes i din nettleser; de andre ser lagene og leiren din.</p></section>`;
    if (S.f2 && S.sidenSist.length) h += `<section class="siden"><h3>Siden sist (${S.sidenSist.length})</h3><ul class="vl">${S.sidenSist.slice(-20).reverse().map(loggRad).join('')}</ul><div class="rad"><button data-e="lest">Lest</button></div></section>`;
    h += `<section><h3>Spillerne</h3>${andre().length ? `<ul class="spl">${andre().map(spillerRad).join('')}</ul>` : '<p>Ingen andre er i verden ennå. Del koden eller lenken.</p>'}</section>`;
    h += handelListe();
    if (S.f2) h += stillingHtml() + loggHtml();
    h += `<section><h3>Inviter</h3>${lenke ? `<div class="lenke">${esc(lenke)}</div><div class="rad"><button data-e="kopier">Kopier lenken</button></div>` : `<p>Gi vennene koden <b>${esc(S.kode || '')}</b> og adressen til tjeneren.</p>`}</section>`;
    h += meldingHtml() + merkeHtml();
    h += `<div class="rad"><button data-e="forlat">Gå ut av verden</button></div><p class="liten">Ute av verden spiller du ditt eget spill som før. Spillet ditt i verden ${esc(S.kode || '')} er lagret for seg.</p>`;
    return h;
  };
  // ----- F2a: stillingen, «Hva har skjedd», meldinger (til alle eller privat) og merker -----
  function stillingHtml() {
    if (!F.stillingTabell) return ''; const rader = F.stillingTabell(S.spillere, S.stilling, S.tett);
    if (!rader.length) return '';
    const celle = (r, k, f) => (r.har ? esc(f ? f(r[k]) : String(r[k] != null ? r[k] : '–')) : '–');
    return `<section><h3>Stillingen</h3><table class="still"><thead><tr><th>Selskap</th><th title="Selskapsverdi: kassa og byggene">Verdi</th><th>Folk</th><th>Lag</th><th title="Tettsteder">Tettst.</th><th>Rykte</th></tr></thead><tbody>${
      rader.map(r => `<tr class="${r.id === S.id ? 'meg' : ''}${r.på ? '' : ' borte'}"><td><i style="background:${esc(r.farge || '#9fd0ff')}"></i>${esc(kort(r.selskap || r.navn))}${r.id === S.id ? ' (deg)' : r.på ? '' : ' (borte)'}</td><td>${celle(r, r.verdi != null ? 'verdi' : 'penger', kortKr)}</td><td>${celle(r, 'folk')}</td><td>${celle(r, 'lag')}</td><td>${esc(String(r.tettsteder || 0))}</td><td>${celle(r, 'rykte')}</td></tr>`).join('')
    }</tbody></table><p class="liten">Verdi = kassa og byggene, i kroner. Tallene oppdateres hvert halve minutt. Spillere som er borte, står med de siste tallene sine.</p></section>`;
  }
  const loggRad = h => `<li><span class="tid">${esc(tidT(h.tid))}</span> ${esc(loggLinje(h))}</li>`;
  function loggHtml() {
    const L = S.verdenslogg.filter(h => loggLinje(h)), n = L.length, vis = (S.visLogg ? L : L.slice(-REGLER.loggKort)).slice().reverse();
    return `<section><h3>Hva har skjedd</h3>${n ? `<ul class="vl">${vis.map(loggRad).join('')}</ul>` : '<p>Ingenting ennå.</p>'}${n > REGLER.loggKort ? `<div class="rad"><button data-e="visalt">${S.visLogg ? 'Vis bare de siste' : 'Vis alle ' + n}</button></div>` : ''}</section>`;
  }
  function meldingHtml() {
    const A = andre().filter(p => p.på !== false), til = S.f2 && A.some(p => p.id === S.meldTil) ? S.meldTil : ''; S.meldTil = til;
    const valg = S.f2 && A.length ? `<div class="rad til" role="group" aria-label="Hvem meldingen er til"><button data-e="til" data-id="" class="${til ? '' : 'på'}" aria-pressed="${!til}">Til alle</button>${A.map(p => `<button data-e="til" data-id="${esc(p.id)}" class="${til === p.id ? 'på' : ''}" aria-pressed="${til === p.id}">Bare ${esc(p.navn)}</button>`).join('')}</div>` : '';
    return `<section><h3>Melding</h3>${valg}<div class="rad"><input id="emld" maxlength="300" value="${esc(S.utkast)}" placeholder="${til ? 'Privat til ' + esc(navnPå(til)) : 'Til alle i verden'}" aria-label="Melding"><button data-e="sendmld">Send</button></div>${til ? `<p class="liten">Bare ${esc(navnPå(til))} ser denne meldingen.</p>` : ''}</section>`;
  }
  function merkeHtml() {
    if (!S.f2 || !harAlliert()) return '';
    return `<section><h3>Merk et sted for de allierte</h3><p class="liten">${S.merkeVelg ? 'Trykk på stedet i kartet nå.' : 'De allierte ser merket i kartet i ' + ((F.REGLER && F.REGLER.merkeMin) || 10) + ' spillminutter.'}</p><div class="rad">${S.merkeVelg ? '<button data-e="merkeav">Avbryt</button>' : '<button data-e="merke">Velg sted i kartet</button>'}</div></section>`;
  }
  S.startHtml = navn => {
    const e = lesE(), kjent = Object.keys(e.kjent || {}).slice(-3), ln = S.innKode && F.lesLenke ? F.lesLenke(S.innKode) : null;
    // en invitasjonslenke fylles inn som tjener og kode (lettere å lese enn hele lenken)
    const adr = ln ? ln.adresse : e.adresse || 'ws://localhost:8787', kode0 = ln ? ln.kode : S.innKode || '';
    return `<section><h3>Eget selskap i en felles verden</h3><p>Du får ditt eget selskap og din egen leir i samme Norge som vennene dine. Dere kan inngå allianse, handle eller gå til krig. Farten stemmes over. Spillet ditt i verden lagres for seg – ditt eget spill røres ikke.</p>
      <label for="enavn">Navnet ditt</label><input id="enavn" value="${esc(navn || e.navn || '')}" maxlength="24">
      <label for="eadr">Tjeneren (tunneladressen, https://….trycloudflare.com – eller ws://localhost:8787)</label><input id="eadr" value="${esc(adr)}">
      <label for="ekode">Verdenskode eller invitasjonslenke (tom = ny verden)</label><input id="ekode" value="${esc(kode0)}" placeholder="ABC123">
      <div class="rad"><button data-e="inn">Gå inn i verden</button></div>
      ${kjent.length ? `<p>Tidligere verdener: ${kjent.map(k => `<button data-e="tilbake" data-v="${esc(k)}">${esc(k)}</button>`).join(' ')}</p>` : ''}</section>
      <p class="status" aria-live="polite">${esc(statusTekst)}</p>`;
  };
  const P = () => document.getElementById('nett');
  function vis() { if (N && N.åpen && P() && P().classList.contains('på')) { try { N.vis(); } catch (e) { /* ok */ } } }
  function felt(rot0, side) { const d = { penger: 0, varer: {} };
    for (const i of rot0.querySelectorAll(`input[data-h^="${side}-"]`)) { const n = i.dataset.h.slice(side.length + 1), v = parseFloat(String(i.value).replace(/\s/g, '').replace(',', '.')) || 0; if (n === 'penger') d.penger = v; else d.varer[n] = v; }
    return d; }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#nett button[data-e]'); if (!b) return; const n = b.dataset.e, id = b.dataset.id, v = b.dataset.v, p = P();
    if (n === 'inn') gåInn((p.querySelector('#eadr') || {}).value, (p.querySelector('#enavn') || {}).value, (p.querySelector('#ekode') || {}).value);
    else if (n === 'tilbake') gåInn(((lesE().kjent || {})[v] || {}).adresse || lesE().adresse, lesE().navn, v);
    else if (n === 'forlat') forlat();
    else if (n === 'krig') { S.bekreftKrig = id; }
    else if (n === 'avbryt') { S.bekreftKrig = null; }
    else if (n === 'dipl') diplomati(id, v);
    else if (n === 'handel') { S.handelMed = S.handelMed === id ? null : id; }
    else if (n === 'lukkhandel') { S.handelMed = null; }
    else if (n === 'sendhandel') { const boks = b.closest('.handel'); const f = sendTilbud(id, felt(boks, 'gir'), felt(boks, 'ber'), (boks.querySelector('[data-h="tekst"]') || {}).value); if (f) { status(f); sikkerLogg(f); } else S.handelMed = null; }
    else if (n === 'hsvar') svarHandel(isNaN(+id) ? id : +id, v === '1');
    else if (n === 'trekk') { send({ t: 'handel-svar', id: isNaN(+id) ? id : +id, ja: false }); sikkerLogg('Du trakk tilbudet tilbake.'); }
    else if (n === 'legg') { const q = (S.dipl.par || {})[parNøkkel(S.id, id)] || {}; S.lagtBort = parNøkkel(S.id, id) + JSON.stringify(q.forslag || null); sikkerLogg(`Du sa nei til fred med ${selskapPå(id)} – krigen fortsetter.`); }
    else if (n === 'lest') { S.sidenSist = []; }
    else if (n === 'visalt') { S.visLogg = !S.visLogg; }
    else if (n === 'til') { S.meldTil = id || ''; }
    else if (n === 'sendmld') { sendUtkast(); }
    else if (n === 'merke') { S.merkeVelg = true; if (N && N.åpen) N.åpen(false); sikkerLogg('Trykk på stedet i kartet du vil vise de allierte.'); return; }
    else if (n === 'merkeav') { S.merkeVelg = false; }
    else if (n === 'kopier') { const l = p.querySelector('.lenke'); if (l && navigator.clipboard) navigator.clipboard.writeText(l.textContent).then(() => status('Lenken er kopiert.'), () => status('Kunne ikke kopiere – merk teksten og kopier selv.')); }
    vis();
  });
  // panelet stanser tastetrykkene selv (flerspiller-visning.js), så lytteren ligger på panelet
  // utkastet huskes (panelet tegnes på nytt), og sendes med Enter eller «Send» – til alle, eller privat til den som er valgt
  function sendUtkast() { const el = P() && P().querySelector('#emld'), t = String((el && el.value) || S.utkast || '').trim(); if (!t) return;
    if (S.meldTil && !S.f2) S.meldTil = '';
    if (S.sendMelding(t, S.meldTil || null)) { S.utkast = ''; if (el) el.value = ''; } else sikkerLogg('Ingen forbindelse med tjeneren – meldingen ble ikke sendt.'); }
  if (P()) { P().addEventListener('keydown', e => { if (e.target && e.target.id === 'emld' && e.key === 'Enter') { S.utkast = e.target.value; sendUtkast(); } });
    P().addEventListener('input', e => { if (e.target && e.target.id === 'emld') S.utkast = e.target.value; }); }
  // et ekte trykk eller tastetrykk (kompakt.js og taster.js trykker på fartsknappene for spilleren)
  window.addEventListener('pointerdown', e => { if (e.isTrusted) S.sistTrykk = performance.now(); }, true);
  window.addEventListener('keydown', e => { if (e.isTrusted) S.sistTrykk = performance.now(); }, true);
  // ⏭ brukes ikke i en felles verden
  document.addEventListener('click', e => {
    if (!S.på) return; const b = e.target.closest && e.target.closest('#nesteh'); if (!b) return;
    e.stopImmediatePropagation(); e.preventDefault(); sikkerLogg('⏭ brukes ikke i en felles verden – foreslå 10× eller 60× i stedet.');
  }, true);

  // ---------- avstemningen øverst på skjermen ----------
  const css = document.createElement('style');
  css.textContent = `#nettstemme{ position:fixed; z-index:45; left:50%; transform:translateX(-50%); top:calc(var(--topp, 56px) + 8px); width:min(380px, calc(100vw - 32px)); box-sizing:border-box;
  background:#16120c; border:1px solid var(--hover); color:var(--ink); padding:8px 12px; font-size:14px; display:none; border-radius:4px; box-shadow:0 4px 18px rgba(0,0,0,.5); }
#nettstemme.på{ display:block; } #nettstemme .rad{ display:flex; gap:8px; margin-top:6px; } #nettstemme button{ flex:1; background:var(--panel); border:1px solid var(--rule); color:var(--ink); padding:7px 10px; font:inherit; font-weight:600; cursor:pointer; min-height:36px; }
#nettstemme button.ja{ border-color:var(--hover); color:var(--hover); } #nettstemme .tid{ float:right; color:var(--ink-dim); font-family:'JetBrains Mono', monospace; }
#nett .spl, #nett .hl{ list-style:none; padding:0; margin:0; } #nett li.sp{ border-top:1px solid var(--rule); padding:7px 0; } #nett li.sp .navn{ display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
#nett li.sp i{ width:12px; height:12px; border-radius:2px; display:inline-block; border:1px solid rgba(0,0,0,.6); } #nett li.sp span{ color:var(--ink-dim); font-size:12.5px; }
#nett .fh{ border:1px solid var(--rule); padding:0 6px; border-radius:9px; font-size:12px; } #nett .fh.krig{ color:#f08a6a; border-color:#f08a6a; } #nett .fh.allianse{ color:#9fd0a0; border-color:#9fd0a0; }
#nett li.sp span.borte{ color:#8a8a8a; } #nett li.sp span.inne{ color:#9fd0a0; } #nett .forslag{ margin:5px 0; color:var(--ink); } #nett .forslag button{ margin-left:6px; } #nett .liten{ font-size:12px; }
#nett .handel{ margin-top:6px; padding:6px; border:1px solid var(--rule); } #nett .varer{ display:grid; grid-template-columns:1fr 1fr; gap:4px 8px; margin:3px 0 6px; } #nett .varer label{ margin:0; }
#nett .hl li{ border-top:1px solid var(--rule); padding:6px 0; } #nett .valg{ margin-bottom:8px; }
#nett table.still{ width:100%; border-collapse:collapse; font-size:13px; } #nett table.still th{ text-align:right; font-weight:600; color:var(--ink-dim); font-size:12px; padding:2px 3px; border-bottom:1px solid var(--rule); }
#nett table.still th:first-child, #nett table.still td:first-child{ text-align:left; } #nett table.still td{ text-align:right; padding:4px 3px; border-bottom:1px solid var(--rule); font-variant-numeric:tabular-nums; white-space:nowrap; }
#nett table.still td:first-child{ white-space:normal; overflow-wrap:anywhere; } #nett table.still i{ width:10px; height:10px; border-radius:2px; display:inline-block; margin-right:5px; border:1px solid rgba(0,0,0,.6); }
#nett table.still tr.meg td{ color:var(--hover); } #nett table.still tr.borte td{ color:#9a958a; }
#nett .vl{ list-style:none; padding:0; margin:0; } #nett .vl li{ border-top:1px solid var(--rule); padding:4px 0; font-size:13.5px; } #nett .vl .tid{ color:var(--ink-dim); font-size:12px; margin-right:4px; white-space:nowrap; }
#nett section.siden{ border:1px solid var(--hover); padding:6px 8px; margin-bottom:8px; } #nett .til button.på{ border-color:var(--hover); color:var(--hover); background:#1d1810; } #nett .til{ flex-wrap:wrap; margin-bottom:5px; }
#nett #emld{ flex:1; min-width:0; }
html.iverden #sp0, html.iverden #sp4, html.iverden #nesteh{ opacity:.35; }
html.iverden :is(#kommando,#kommer,#mkom,#mkommer) button[data-k="lagre"]{ display:none; }`;
  document.head.appendChild(css);
  const SB = document.createElement('div'); SB.id = 'nettstemme'; SB.setAttribute('role', 'status'); document.body.appendChild(SB);
  function visStemme() {
    const k = S.klokke, f = k && k.forslag; if (!S.på || !f) { SB.classList.remove('på'); SB.innerHTML = ''; return; }
    const sek = fristSek(f, k.mottatt, performance.now(), Date.now()), ja = Array.isArray(f.ja) ? f.ja : [], påL = S.spillere.filter(p => p.på !== false).length || 1, minJa = ja.includes(S.id) || f.av === S.id;
    const h = `<span class="tid">${sek != null ? sek + ' s' : ''}</span>${f.av === S.id ? 'Du foreslår' : esc(navnPå(f.av)) + ' foreslår'} <b>${f.tempo}×</b> for alle. ${ja.length} av ${påL} har sagt ja.
      ${minJa ? '<div class="rad"><span>Venter på de andre …</span></div>' : '<div class="rad"><button class="ja" data-s="ja">Ja</button><button data-s="nei">Nei</button></div>'}`;
    if (SB.innerHTML !== h && !(window.pekerNede && pekerNede(SB))) SB.innerHTML = h; SB.classList.add('på');
  }
  SB.addEventListener('click', e => { const b = e.target.closest('button[data-s]'); if (b) stem(b.dataset.s === 'ja'); });

  // ---------- reserve: de andre i kartet når spill/spillere.js mangler ----------
  if (typeof KROKER !== 'undefined') KROKER.tegn.push((g, vx0, vy1) => {
    if (!S.på || (window.Spillere && Spillere.sett)) return; const m = kam.m; g.save(); g.font = '600 13px "Cormorant Garamond", serif'; g.textAlign = 'center';
    for (const [id, u] of S.utsnitt) { const I = info(id), farge = I.på ? I.farge : '#8a8a8a';
      if (u.leir) { const x = (u.leir.x - vx0) / m, y = (vy1 - u.leir.y) / m; g.fillStyle = 'rgba(11,13,16,.85)'; g.strokeStyle = farge; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 10, y + 7); g.lineTo(x - 10, y + 7); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#e8e2d4';
        const t = (I.selskap || I.navn) + (I.på ? '' : ' (borte)'), ty = window.Etikett ? Etikett.tekst(g, t, x, y + 22, 1, Etikett.REGLER.prio.leir) : y + 22; g.fillText(t, x, ty);
        if (m < 3) for (const b of u.leir.bygg || []) { const bx = (b.x - vx0) / m, by = (vy1 - b.y) / m; g.fillRect(bx - 4 / Math.max(.3, m), by - 4 / Math.max(.3, m), 8 / Math.max(.3, m), 8 / Math.max(.3, m)); } }
      for (const s of u.lag || []) { const x = (s.x - vx0) / m, y = (vy1 - s.y) / m; g.fillStyle = farge; g.strokeStyle = '#0b0d10'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); g.stroke();
        if (m < 12) { g.fillStyle = '#e8e2d4'; const ty = window.Etikett ? Etikett.tekst(g, s.navn, x, y - 10, -1, Etikett.REGLER.prio.egne) : y - 10; if (ty != null) g.fillText(s.navn, x, ty); } } }
    g.restore();
  });

  // ---------- F2a: merkene fra de allierte i kartet, og trykket som setter ditt eget ----------
  if (typeof KROKER !== 'undefined') {
    // ett merke på skjermpunktet (x, y): ring med kors og teksten over. (7. des) Samme tegning i kartet og i 3D.
    const tegnMerke = (g, x, y, q, t) => { const p = S.spillere.find(z => z.id === q.fra) || {}, farge = q.fra === S.id ? '#e8c36a' : '#a8e6a8';
      g.strokeStyle = '#0b0d10'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.stroke(); g.strokeStyle = farge; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(x - 17, y); g.lineTo(x - 6, y); g.moveTo(x + 6, y); g.lineTo(x + 17, y); g.moveTo(x, y - 17); g.lineTo(x, y - 6); g.moveTo(x, y + 6); g.lineTo(x, y + 17); g.stroke();
      const tekst = (q.fra === S.id ? 'Ditt merke' : (p.selskap || p.navn || 'Alliert')) + (q.tekst ? ': ' + q.tekst : '') + ` (${Math.max(1, Math.ceil(q.til - t))} min)`;
      g.lineWidth = 3; g.strokeStyle = 'rgba(11,13,16,.9)'; g.strokeText(tekst, x, y - 22); g.fillStyle = '#f0e6cf'; g.fillText(tekst, x, y - 22); };
    KROKER.tegn.push((g, vx0, vy1) => {
      if (!S.på || !S.merker.length) return; const t = klokkeTid(), m = kam.m; S.merker = S.merker.filter(q => q.til > t); g.save(); g.font = '600 13px "Cormorant Garamond", serif'; g.textAlign = 'center';
      for (const q of S.merker) tegnMerke(g, (q.x - vx0) / m, (vy1 - q.y) / m, q, t);
      g.restore();
    });
    // (7. des) merkene også i 3D (før bare i kartet): 6 m over bakken. Bak en ås eller et hus tegnes merket svakere, så du ser
    // hvor det er uten at det ser ut som det står foran åsen. S.merker3d = det som ble tegnet sist (for kontrollen).
    if (KROKER.tegn3d) KROKER.tegn3d.push((g, proj3) => {
      S.merker3d = []; if (!S.på || !S.merker.length || typeof R3 === 'undefined' || !R3 || !R3.ut || !R3.cam) return;
      const t = klokkeTid(), u = R3.ut; S.merker = S.merker.filter(q => q.til > t); g.save(); g.font = '600 13px "Cormorant Garamond", serif'; g.textAlign = 'center';
      for (const q of S.merker) {
        if (Math.abs(q.x - u.cx) > u.S || Math.abs(q.y - u.cy) > u.S) continue;
        let p = proj3(q.x, q.y, 6), skjult = false;
        if (!p && typeof projFørst === 'function' && typeof hoyde3d === 'function' && !(R3.fot && window.Interior3d && Interior3d.inne(R3.bane.x, R3.bane.y))) {
          p = projFørst(new THREE.Vector3(q.x - u.cx, q.y - u.cy, (hoyde3d(q.x, q.y) - u.h0) * R3.EX + 6)); skjult = !!p; }
        if (!p) continue;
        g.globalAlpha = skjult ? .45 : 1; tegnMerke(g, p[0], p[1], q, t); S.merker3d.push({ x: q.x, y: q.y, sx: Math.round(p[0]), sy: Math.round(p[1]), skjult });
      }
      g.restore();
    });
    const settMerke = (X, Y) => { if (!S.på || !S.merkeVelg) return false; S.merkeVelg = false; if (!S.sendMerke(X, Y, '')) sikkerLogg('Ingen forbindelse med tjeneren – merket ble ikke sendt.'); return true; };
    KROKER.trykk.unshift(settMerke); if (KROKER.trykk3d) KROKER.trykk3d.unshift(settMerke);
  }

  // ---------- løkka ----------
  let sistTett = 0;
  const tikk = () => { følgKlokka(); sendUtsnitt(); if (S.klokke && S.klokke.forslag) visStemme();
    if (S.på && S.f2) { const nå = performance.now();
      // tettstedene sammenlignes først når spillet er lest inn («riksbrudd-spill» under); reserven er 20 s etter at leiren finnes
      if (!S.tettKlarKl && spillKlar()) { S.spillKlarKl = S.spillKlarKl || nå; if (nå - S.spillKlarKl > 20000) S.tettKlarKl = nå; }
      if (nå - sistTett > REGLER.tettHvertMs) { sistTett = nå; try { synkTettsteder(null); sendStilling(); } catch (e) { console.warn('nett-selskap F2a', e); } } } };
  if (window.Takt && Takt.intervall) Takt.intervall(tikk, 100, { når: () => S.på }); else setInterval(tikk, 100);
  setInterval(() => { if (S.tilkoblet) send({ t: 'ping' }); }, 15000);
  setInterval(() => { if (S.på && P() && P().classList.contains('på') && !(window.pekerNede && pekerNede(P()))) vis(); }, 2000);
  // skade fra dine skudd på en annen spiller (spill/spillere.js) går til tjeneren
  const kobleSkade = () => { if (window.Spillere && Spillere.påSkade && !S.skadeKoblet) { S.skadeKoblet = true; Spillere.påSkade(m => send(Object.assign({ t: 'skade' }, m))); } };
  // i verden: koble til av seg selv (også i testene – siden er bare i en verden når noen har bedt om det)
  function start() {
    kobleSkade(); if (!S.på) return; const e = lesE(); S.utført = new Set(((e.utført || {})[S.kode]) || []);
    S.nytt = !NL.harSpill();
    if (S.nytt) setTimeout(() => sikkerLogg(`Verden ${S.kode}: lag ditt eget selskap og velg en leirplass minst ${FR().leirAvstand / 1000} km fra de andre spillernes leirer.`), 1500);
    koble();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 50)); else setTimeout(start, 50);
  window.addEventListener('riksbrudd-spill', () => { kobleSkade(); S.sistSendt = 0; S.tettKlarKl = performance.now(); });
  S.koble = koble; S.koblFra = koblFra; S.send = send; S.motta = motta; S.vis = vis; S.visStemme = visStemme; S.mittUtsnitt = mittUtsnitt; S.følgKlokka = følgKlokka;
  S.styrer = () => S.på;
})(typeof globalThis !== 'undefined' ? globalThis : this);
