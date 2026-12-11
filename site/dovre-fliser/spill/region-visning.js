'use strict';
/* Riksbrudd – REGIONEN i spillet (natt til 18. nov). Regler: spill/region.js. window.RegionSpill.
 * Tettstedene du holder gir varer og skatt som må fram til leiren langs handelsruter; du velger skatt per tettsted, lojaliteten
 * følger, og et tettsted uten lojalitet gjør opprør. Svartebørs, gjenoppbygging og veksling olje ↔ diesel.
 * Panelet «Region» åpnes fra kommandolinja (PC) eller fra Leir-menyen (fanen Lager). Lagres per leir i «riksbrudd-region».
 * I TESTENE (navigator.webdriver) skjer ingenting av seg selv: RegionSpill.test = true slår det på.
 */
(function () {
  // Felles tilfeldighet (M0 punkt 4, R16-E): alt som bestemmer hva som skjer, trekker fra verdens strøm (spill/tilfeldig.js),
  // så verden kan lagres og regnes likt på flere maskiner.
  const tilfV = (typeof Tilfeldig !== 'undefined' && Tilfeldig.verden) || Math.random;
  const RG = window.Region, G = window.Garnison, LB = window.Leir, FR = window.FolkRegler; if (!RG || !G || typeof KROKER === 'undefined') return;
  const R = RG.REGLER, api = { test: false }, auto = () => !navigator.webdriver || api.test;
  const Sp = () => window.OppstartSpill && OppstartSpill.tilstand(), L = () => window.LeirSpill && LeirSpill.tilstand(), F = () => window.FolkSpill && FolkSpill.tilstand();
  const kr = v => (LB ? LB.kroner(v) : Math.round(v) + ' kr'), tall = v => String(Math.round(v * 10) / 10).replace('.', ',');
  const el = (tag, eg = {}, ...barn) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(eg)) { if (k === 'klasse') e.className = v; else e.setAttribute(k, v); } e.append(...barn.filter(b => b !== null && b !== undefined && b !== false)); return e; };
  const kn = (tekst, fn, eg = {}) => { const b = el('button', eg, tekst); b.onclick = e => { e.stopPropagation(); fn(); }; return b; };
  let startTid = 0, åpnet = 0, S = RG.ny(), leirId = '', klar = false, åpen = false, sist = '', spillAkk = 0, statusTid = -1e9, STATUS = new Map(), meldtRute = new Map(), meldtStrøm = new Map();
  const les = () => { try { const d = JSON.parse(localStorage.getItem('riksbrudd-region') || 'null'); return d && d.leir === leirId ? d.d : null; } catch (e) { return null; } };
  const lagre = () => { try { localStorage.setItem('riksbrudd-region', JSON.stringify({ leir: leirId, d: S })); } catch (e) { /* fullt eller sperret */ } };

  // ---------- tettstedene ----------
  const byer = () => (typeof INFRA !== 'undefined' && INFRA && INFRA.tettsted) || [];
  const midt = by => by.midtR || (by.midtR = { x: (by.bb[0] + by.bb[2]) / 2, y: (by.bb[1] + by.bb[3]) / 2 });
  const eier = by => G.tilstand(TETTSTEDER, by.e.id).eier;
  const mine = () => byer().filter(by => eier(by) === 'blå');
  const leir = () => { const s = Sp(); return s && s.leir ? s.leir : null; };
  const pkt = o => ({ x: o.deler[0][0], y: o.deler[0][1] });
  // meter til nærmeste oljeanlegg på land, kai og kraftverk – regnes én gang per tettsted
  function omgivelser(by) {
    const m = midt(by);
    if (!by.omR) { const nærmest = (liste, filter) => { let d = Infinity; for (const o of liste || []) { if (filter && !filter(o)) continue; const p = pkt(o); d = Math.min(d, Math.hypot(p.x - m.x, p.y - m.y)); } return d; };
      by.omR = { olje: nærmest(INFRA.olje, o => o.e.type === 3), kai: nærmest(INFRA.ferjekai), kraft: nærmest(INFRA.kraft), kaier: false }; }
    // kaiene fra OpenStreetMap (spill/kaier.js) tas med når de er lastet: havner og ferjeterminaler teller, småbrygger og småbåthavner gjør ikke
    if (!by.omR.kaier) try { const K = window.KaierSpill && KaierSpill.data(); if (K) { by.omR.kaier = true; const f = window.Kaier.nær(K, m.x, m.y, R.nær.kai, i => K.t[i] >= 3); if (f) by.omR.kai = Math.min(by.omR.kai, f.d); } } catch (e) { by.omR.kaier = true; }
    return by.omR;
  }
  const typeAv = by => RG.type(by.e.folk || 0, omgivelser(by));
  const garnison = by => G.lagI(by, ENHETER.filter(s => s.side === 'blå')).length > 0;
  const strøm = by => (window.GarnisonSpill ? GarnisonSpill.strømFor(by) : true);
  const fiender = () => ENHETER.filter(e => e.side !== 'blå' && levende(e));
  const egne = () => ENHETER.filter(e => e.side === 'blå' && levende(e) && !e.karakter);
  // Stillingen for alle tettstedene dine: strøm, garnison, rute. Regnes høyst hvert tredje sekund.
  function status(tving) {
    if (!tving && performance.now() - statusTid < 3000) return STATUS; statusTid = performance.now();
    const M = mine(), l = leir(), ut = new Map(); if (!l) { STATUS = ut; return ut; }
    const P = M.map(by => ({ id: by.e.id, navn: by.e.navn, x: midt(by).x, y: midt(by).y })), fi = fiender(), eg = egne();
    // (Ø3 byene på laget) et tettsted som blir ditt uten avtale (tatt med makt), får lojaliteten byavtalen sier (api.startLoj, spill/byavtale-visning.js:
    // tillit 10 og frykt 80 – ikke i testene); medlemmene får sin tillit. Uten byavtalen som før (lojStart).
    M.forEach((by, i) => { const ny = !S.byer[by.e.id] || S.byer[by.e.id].tapt, b = RG.by(S, by.e.id, ny && api.startLoj ? api.startLoj(by.e.id) : undefined), rute = RG.rute(P[i], P, l, fi, eg, veger);
      ut.set(by.e.id, { by, b, type: typeAv(by), strøm: strøm(by), garnison: garnison(by), rute }); });
    // (runde 4) tettsteder du har mistet, merkes: tar du dem igjen, er lojaliteten lavere (Region.REGLER.lojGjentatt)
    // (bare når kartdataene er lest og eierskapet er hentet fra lagringen – ti sekunder etter start)
    let mistet = false; if (performance.now() - startTid > 10000) for (const id of Object.keys(S.byer)) { if (ut.has(+id) || ut.has(id) || S.byer[id].tapt) continue; const by = byMedId(+id) || byMedId(id); if (!by || eier(by) === 'blå') continue; if (RG.mistet(S, id)) mistet = true; } if (mistet) lagre();
    STATUS = ut; return ut;
  }

  // ---------- handelsrutene langs vegnettet (runde 4) ----------
  // Når vegnettet er lastet (window.VEGNETT fra spill/kjoretoy-visning.js), følger hvert ledd vegen. En sprengt bru eller tunnel på vegen
  // (spill/odeleggelse.js sperrer lenkene i vegnettet, graf._sperretAv) stenger leddet til den er reparert – ruta tar ikke en omveg rundt
  // den. Uten vegnett, eller uten veg mellom stedene (øyer), gjelder luftlinja. Vegene regnes én om gangen og huskes til sperringene endres.
  const VEG = new Map(); let vegVersjon = '', vegKø = [], vegBedt = false;
  const vegNøkkel = (a, b) => Math.round(a.x / 50) + ',' + Math.round(a.y / 50) + '>' + Math.round(b.x / 50) + ',' + Math.round(b.y / 50);
  function sperrVersjon(g) { const q = g._sperretAv; if (!q || !q.size) return '0'; let sum = 0; for (const e of q) sum = (sum + e * 2654435761) % 4294967296; return q.size + ':' + sum; }
  // vegnettet er stort (ca. 25 MB): det hentes bare på PC når du ser på rutene (Region eller krigskartet åpent), ikke i testene
  function bestillVegnett() { if (vegBedt || window.VEGNETT || !window.lastVegnett || navigator.webdriver || innerWidth < 900 || (navigator.connection && navigator.connection.saveData)) return; vegBedt = true; lastVegnett().then(() => { statusTid = -1e9; }).catch(() => {}); }
  function veger(a, b) { const g = window.VEGNETT; if (!g || !g.rute) return null;
    const v = sperrVersjon(g); if (v !== vegVersjon) { vegVersjon = v; VEG.clear(); vegKø = []; }
    const k = vegNøkkel(a, b); if (VEG.has(k)) return VEG.get(k); if (!vegKø.some(q => q.k === k)) vegKø.push({ k, a, b }); return null; }
  // Hva som bryter vegen, som en hel setning: «brua X er sprengt», «tunnelen X er sperret», «et sprengt krater i vegen (E39)».
  // Vegkratere fra «Spreng vegen her» (spill/odeleggelse-visning.js) ligger i INFRA_TILSTAND som 'veg:<lenke>' og sperres i vegnettet på samme
  // måte (Odeleggelse.oppdaterVegnett legger dem i graf._sperretAv) – derfor stenger de handelsrutene som en sprengt bru.
  function vegNavn(g, e) { try { const l = g.lenke(e), k = l.vegkategori, nr = l.vegnummer; return nr && 'ERF'.includes(k) ? (k === 'E' ? 'E' + nr : k + 'v ' + nr) : ''; } catch (er) { return ''; } }
  const brutteNavn = (g, lenker) => { const navn = new Set(), T = window.INFRA_TILSTAND; for (const e of lenker) { let t = []; try { t = g.infraPåLenke(e); } catch (er) { t = []; }
      const krater = T && T.has && T.has('veg:' + e) && (T.get('veg:' + e).tilstand || 'sprengt') !== 'hel';
      const bru = t.filter(([lag]) => lag === 'bru' || lag === 'tunnel' || lag === 'ferjekai');
      for (const [lag, id] of bru) { const o = typeof INFRA !== 'undefined' && INFRA && (INFRA[lag] || []).find(q => q.e && q.e.id === id); navn.add((lag === 'bru' ? 'brua' : lag === 'tunnel' ? 'tunnelen' : 'ferjekaia') + (o && o.e.navn ? ' ' + o.e.navn : '') + (lag === 'bru' ? ' er sprengt' : ' er sperret')); }
      if (krater || !bru.length) { const v = vegNavn(g, e); navn.add(`et sprengt krater i vegen${v ? ' (' + v + ')' : ''}`); } }
    return [...navn].join(', og '); };
  function regnVeg(job) { const g = window.VEGNETT; if (!g) return; const sp = g._sperretAv ? [...g._sperretAv] : [], spSett = new Set(sp); let r = null;
    // vegen slik den går når alt er helt – så ser vi om en sprengt bru ligger på den
    try { for (const e of sp) g.åpne(e); r = g.rute([job.a.x, job.a.y], [job.b.x, job.b.y], { maksAvstand: 4000 }); } catch (e) { r = null; } finally { for (const e of sp) g.sperr(e); }
    if (!r || !r.noder || r.noder.length < 2) { VEG.set(job.k, null); return; }
    const steg = Math.max(1, Math.ceil(r.noder.length / 200)), sti = [[job.a.x, job.a.y]];
    for (let i = 0; i < r.noder.length; i += steg) sti.push(g.punkt(r.noder[i])); sti.push(g.punkt(r.noder[r.noder.length - 1]), [job.b.x, job.b.y]);
    const brutt = r.lenker.filter(e => spSett.has(e)); VEG.set(job.k, { sti, brutt: brutt.length ? brutteNavn(g, brutt) : null, meter: r.meter }); statusTid = -1e9; }
  Takt.intervall(() => { if (!klar || !vegKø.length || !window.VEGNETT) return; const t0 = performance.now(); while (vegKø.length && performance.now() - t0 < 40) regnVeg(vegKø.shift()); }, 500);
  // (Ø3) en by som er redd dere og har en garnison (api.lydig, spill/byavtale-visning.js), betaler som en rolig by (lojalitet minst 50) selv om
  // tilliten er lav – frykten holder den lydig. Lojaliteten selv (tilliten) stiger som før.
  const stFor = q => ({ loj: q.garnison && api.lydig && api.lydig(q.by.e.id) ? Math.max(q.b.loj, 50) : q.b.loj, skatt: q.b.skatt, strøm: q.strøm, rute: q.rute.status, uro: q.b.uro, garnison: q.garnison, utenStrøm: G.REGLER.strøm.uten, holdt: q.b.holdt });
  // vanskelighetsgraden (window.SPILLREGLER.faktor.penger: lett 1,5, vanlig 1, hard 0,6) gjelder også skatten fra tettstedene
  const pf = () => { const f = window.SPILLREGLER && SPILLREGLER.faktor ? +SPILLREGLER.faktor.penger : 1; return f > 0 ? Math.max(.4, Math.min(1.5, f)) : 1; };
  const medPf = g => { if (g.penger > 0) g.penger *= pf(); return g; };
  const grunnFor = (folk, t) => medPf(RG.grunn(folk, t));
  const girNå = q => medPf(RG.gir(q.by.e.folk || 0, q.type, stFor(q)));
  // (løkka r1) ÉN regel for hva et tettsted gir per døgn (Region.inntekt): holder du det, det det gir nå (= det Lager og Region viser);
  // ellers det det ville gitt rett etter at du tar det, med handelsruta og strømmen slik de er nå (Krig, loggen når du tar det)
  function inntektFor(by) {
    if (!by || !by.e) return null; const q = status().get(by.e.id) || (eier(by) === 'blå' ? status(true).get(by.e.id) : null); if (q) return girNå(q);
    const l = leir(), t = typeAv(by), p = { id: by.e.id, navn: by.e.navn, x: midt(by).x, y: midt(by).y };
    let rute = 'åpen'; try { if (l) { const P = [...mine().map(b => ({ id: b.e.id, navn: b.e.navn, x: midt(b).x, y: midt(b).y })), p]; rute = RG.rute(p, P, l, fiender(), egne(), veger).status; } } catch (e) { rute = 'åpen'; }
    return medPf(RG.inntekt(by.e.folk || 0, t, { b: S.byer[by.e.id], holdt: false, strøm: strøm(by), rute, utenStrøm: G.REGLER.strøm.uten })); }
  // «ca. 40 000 kr per døgn» (bare skatten), eller '' når tettstedet ikke gir penger
  const inntektTekst = by => { const g = inntektFor(by); return g && g.penger > 0 ? `ca. ${kr(RG.krRund(g.penger))} per døgn` : ''; };
  function sum() { const ut = {}; for (const q of status().values()) { const g = girNå(q); for (const k of RG.VARER) if (g[k]) ut[k] = (ut[k] || 0) + g[k]; } return ut; }

  // ---------- takten ----------
  const melding = (t, god) => { if (window.SpilletSpill && SpilletSpill.varsel) SpilletSpill.varsel(t, god); else logg(t); };
  function steg(d) {
    const ST = status();
    for (const q of ST.values()) { const b = q.b, navn = q.by.e.navn, st = stFor(q);
      b.loj = RG.lojSteg(b.loj, st, d);
      // (R3-løkka) døgn holdt: skatten kjøres inn (Region.innkjøring)
      b.holdt = (Number.isFinite(+b.holdt) ? +b.holdt : 0) + d;
      // (Ø3) et medlem gjør ikke opprør (det sier heller opp avtalen, spill/byavtale-visning.js), og en by som er redd dere (frykt fra 50) og har
      // en garnison, er lydig: ingen uro (api.lydig)
      const o = b.medlem || (q.garnison && api.lydig && api.lydig(q.by.e.id)) ? null : RG.opprør(b.loj, q.garnison);
      if (o === 'tapt') { TETTSTEDER.set(q.by.e.id, { eier: null, inntar: null }); b.loj = R.lojEtterOpprør; b.uro = false; b.skatt = 'vanlig'; statusTid = -1e9; skitten = true;
        logg(`OPPRØR i ${navn}! Folket har jaget skatteoppkreverne dine, og tettstedet er nøytralt igjen. Hard skatt uten garnison går ikke i lengden.`); continue; }
      if (o === 'uro' && !b.uro) { b.uro = true; logg(`Uro i ${navn}: folk nekter å levere. Garnisonen holder tettstedet, men det gir bare halvparten til skatten lettes.`); }
      if (!o && b.uro && b.loj > R.opprørVed + 10) { b.uro = false; logg(`${navn} har roet seg.`); }
      // meldinger når ruta eller strømmen skifter
      const fr = meldtRute.get(q.by.e.id), rs = q.rute.status;
      if (fr !== undefined && fr !== rs && rs === 'stengt' && q.rute.brutt && q.rute.brutt.length) logg(`Handelsruta fra ${navn} er STENGT: ${q.rute.brutt[0]}. Ingenting kommer fram landevegen før det er reparert.`);
      else if (fr !== undefined && fr !== rs) logg(rs === 'åpen' ? `Handelsruta fra ${navn} er åpen igjen – ${fr === 'truet' ? 'fiendene nær ruta er borte, og alt kommer fram' : 'varene kommer fram landevegen igjen'}.` : rs === 'truet' ? `Handelsruta fra ${navn} er truet: fiender i nærheten. Bare halvparten kommer fram – sett et lag til å vokte ruta.` : `Handelsruta fra ${navn} er STENGT av fiender. Ingenting kommer fram før de er borte eller et lag vokter ruta.`);
      meldtRute.set(q.by.e.id, rs);
      const fs = meldtStrøm.get(q.by.e.id); if (fs !== undefined && fs !== q.strøm) logg(q.strøm ? `${navn} har fått strømmen tilbake.` : `${navn} har mistet strømmen: tettstedet gir mindre og blir misfornøyd til et kraftverk i nærheten virker igjen.`);
      meldtStrøm.set(q.by.e.id, q.strøm);
      const g = medPf(RG.gir(q.by.e.folk || 0, q.type, st)); for (const k of RG.VARER) if (g[k]) S.pott[k] = (S.pott[k] || 0) + g[k] * d;
    }
    const t0 = Math.floor(S.time); S.time += d * 24; S.døgn += d;
    if (Math.floor(S.time) !== t0) lever();
    // (R3-løkka) rapporten følger spilldøgnet kl. 06–06 (som lønna, dagboka og morgenmøtet), så «det siste døgnet» er samme døgn overalt
    const dag = dagNå(); if (!Number.isFinite(S.dag)) S.dag = dag; else if (dag > S.dag) { nyttDøgn(S.dag); S.dag = dag; }
  }
  const dagNå = () => Math.floor((typeof tid === 'number' && Number.isFinite(tid) ? tid : 0) / 1440) + 1;
  // skatten som faktisk kom inn et døgn (dagboka i spill/penger-visning.js), eller null
  function skattDøgn(n) { try { if (!window.PengerSpill || !PengerSpill.tilstand || !PengerSpill.tilstand() || !(n >= 1)) return null; return (PengerSpill.døgn(n).p || {}).skatt || 0; } catch (e) { return null; } }
  const sisteSkatt = () => skattDøgn(dagNå() - 1);
  const sisteTekst = () => { const v = sisteSkatt(); return v === null ? '' : ` Siste døgn (dag ${dagNå() - 1}, kl. 06–06) kom det inn ${kr(RG.krRund(v))} i skatt.`; };
  // Det som har kommet fram, legges i leiren (hele rasjoner og liter, materialer i tideler). Fullt lager = resten venter (høyst et døgn).
  function lever() {
    const l = L(), f = F(), P = S.pott, fikk = (k, v) => { if (v) S.sist[k] = (S.sist[k] || 0) + v; };
    if (f && P.mat >= 1) { const n = Math.floor(P.mat); f.mat += n; P.mat -= n; fikk('mat', n); }
    if (l) { for (const k of ['tre', 'betong', 'stål']) { if (!(P[k] >= .1)) continue; const m = LB.leggInn(l, k, Math.floor(P[k] * 10) / 10); P[k] -= m; fikk(k, m); P[k] = Math.min(P[k], 30); }
      if (P.diesel >= 1) { const n = Math.max(0, Math.min(Math.floor(P.diesel), Math.floor(LB.kapasitet(l) - l.drivstoff))); l.drivstoff += n; P.diesel -= n; fikk('diesel', n); P.diesel = Math.min(P.diesel, 600); } }
    if (f && l && P.folk >= 1) { const o = window.FolkSpill && FolkSpill.valg ? FolkSpill.valg() : {};
      if (!FR.kanRekruttere(f, l, o)) { const r = FR.rekrutter(f, l, () => true, o); if (r && !r.feil) { P.folk -= 1; fikk('folk', 1); logg(`${r.person.navn} (${r.person.yrke}) kom med handelsruta fra byen og er med i gjengen.`); if (window.SamfunnSpill && SamfunnSpill.ankommet) SamfunnSpill.ankommet(r.person); } }
      P.folk = Math.min(P.folk, 2); }
    if (P.penger >= 1000) { const v = Math.round(P.penger); OppstartSpill.gi(v); P.penger = 0; fikk('penger', v); }
    else if (P.penger <= -1000) { const v = Math.round(-P.penger); P.penger = 0;
      if (OppstartSpill.betal(v)) fikk('penger', -v); else { for (const b of Object.values(S.byer)) if (b.skatt === 'støtte') b.skatt = 'vanlig'; logg('Kassa er tom: støtten til tettstedene er stoppet, og de betaler vanlig skatt igjen.'); } }
    lagre(); if (window.LeirSpill && LeirSpill.lagre) LeirSpill.lagre(); vis();
  }
  function nyttDøgn(dag) {
    const nr = Number.isFinite(dag) ? ` (dag ${dag})` : '';
    if (mine().length) { const t = RG.girTekst(S.sist, kr); logg(t === 'ingenting' ? `Regionen: ingenting kom fram til leiren det siste døgnet${nr}.` : `Regionen ga det siste døgnet${nr}: ${t}.`); }
    S.sist = {};
    // svartebørsen: gårsdagens selger drar, kanskje kommer en ny
    S.børs = { tilbud: RG.Bors.tilbud(tilfV, S.har), dag: Math.floor(S.døgn) };
    // (runde 6, kritikken: «Se «Region»», men ingen knapp het Region i bunnmenyen, og meldingen midt øverst dekket leiren) – nå bare i
    // loggen, med veien dit (Mer → Region), og en liten varselbrikke øverst til venstre som åpner panelet (se VARSEL_TILLEGG under)
    if (S.børs.tilbud.length) { børsSett = false; logg(`Svartebørsen: en selger er i leiren i dag med ${S.børs.tilbud.map(id => RG.Bors.VARER[id].navn.toLowerCase()).join(' og ')}. Se Mer → Region (eller trykk «Svartebørsen» øverst til venstre).`); }
    lagre();
  }
  KROKER.sim.push(dt => { spillAkk += dt / 1440; });
  Takt.intervall(() => { if (!klar || !leir()) return; if (typeof tempo !== 'undefined' && tempo > 0 && !document.hidden) { const d = spillAkk; spillAkk = 0; if (auto() && d > 0) steg(d); } else spillAkk = 0;
    if (åpen) { const lm = document.getElementById('leirmeny'); if ((window.StrategiSpill && StrategiSpill.erÅpen && StrategiSpill.erÅpen()) || (lm && lm.classList.contains('på') && performance.now() - åpnet > 1500)) lukk(); else vis(); } }, 1000);

  // ---------- svartebørsen ----------
  const klokketime = () => (6 + tid / TIME) % 24;
  KROKER.sikt.push(s => (s.side === 'blå' && S.har.nattsikt && RG.Bors.natt(klokketime()) ? RG.Bors.VARER.nattsikt.sikt : 1));
  KROKER.ild.push(a => (a.side === 'blå' && S.har.våpen ? RG.Bors.treff(S.har) : 1));
  function brukMedisin() {
    if (!(S.medisin > 0)) return { feil: 'Dere har ingen medisiner.' }; let n = 0, syke = 0; const V = RG.Bors.VARER.medisin;
    for (const s of ENHETER) { if (s.side !== 'blå') continue; for (const m of s.menn) if (m.hp > 0 && m.hp < 1 && n < V.sårede) { m.hp = 1; n++; } }
    const f = F(); if (f) for (const p of f.personer) if (p.helse < 1) { p.helse = 1; syke++; }
    if (!n && !syke) return { feil: 'Ingen er såret eller syke nå. Medisinene ligger på lager.' };
    S.medisin--; lagre(); skitten = true; const t = `Medisinene er brukt: ${n} sårede soldater er kampklare` + (syke ? ` og ${syke} i leiren er friske` : '') + '.'; logg(t); return { ok: true, sårede: n, syke }; }
  function kjøp(id) {
    if (window.SPILLREGLER && SPILLREGLER.har('ingenKjøp')) return { feil: 'Utfordringen «Ingen kjøp»: dere handler ikke på svartebørsen.' };
    const V = RG.Bors.VARER[id]; if (!V || !S.børs.tilbud.includes(id)) return { feil: 'Selgeren har ikke dette i dag.' };
    if (!RG.Bors.kan(id, S.har)) return { feil: 'Dere har alt dette.' };
    const l = L(); let liter = 0; if (id === 'smugler') { liter = l ? Math.min(V.liter, Math.floor(LB.kapasitet(l) - l.drivstoff)) : 0; if (liter < 1) return { feil: 'Ingen plass til mer diesel: bygg en dieseltank.' }; }
    if (!OppstartSpill.betal(V.pris)) return { feil: `Ikke nok penger (${kr(V.pris)}).` };
    S.børs.tilbud = S.børs.tilbud.filter(q => q !== id); S.har[id] = (S.har[id] || 0) + 1;
    if (id === 'medisin') { S.medisin++; const r = brukMedisin(); if (r.feil) logg('Medisinene er kjøpt og ligger på lager til noen trenger dem (knappen «Bruk medisiner» i Region).'); }
    else if (id === 'smugler') { l.drivstoff += liter; logg(`Smuglerdiesel: ${liter} liter er fylt på tankene.`); if (LeirSpill.lagre) LeirSpill.lagre(); }
    else if (id === 'nattsikt') { logg('Nattsikt kjøpt: lagene dine ser lenger om natta.'); for (const e of ENHETER) if (e.side === 'blå') e.siktSkitten = true; }
    else logg(`${V.navn} kjøpt: lagene dine treffer bedre.`);
    lagre(); skitten = true; vis(true); return { ok: true }; }

  // ---------- motstandernes tettsteder ----------
  // RegionSpill.fordel(side) = { treff, forsterk, antall, typer } – det en motstander får av tettstedene den holder (Region.fordel).
  // Brukes her (KROKER.ild) og i garnison-visning.js (forsterkning). Andre moduler (AI-en) kan lese den samme. Ikke i testene.
  const INGEN = { treff: 1, forsterk: 1, antall: 0, typer: [] }; let fordelTid = -1e9, FORDELER = {};
  function fordel(side) { if (!klar || !auto() || !side || side === 'blå') return INGEN;
    if (performance.now() - fordelTid > 3000) { fordelTid = performance.now(); const T = {}; for (const [id, t] of TETTSTEDER) { if (!t.eier || t.eier === 'blå') continue; const by = byMedId(id); if (by) (T[t.eier] = T[t.eier] || []).push(typeAv(by)); }
      FORDELER = {}; for (const [sd, typer] of Object.entries(T)) FORDELER[sd] = { ...RG.fordel(typer), typer }; }
    return FORDELER[side] || INGEN; }
  // (21. nov) oppslaget huskes så lenge antallet tettsteder er det samme – men ble ett tatt bort og et annet lagt til, sto det gamle igjen
  // (mobilkontrollen: «motstanderens fordel false»). Finnes ikke id-en, lages oppslaget på nytt (høyst én gang i sekundet – ikke alle id-er er tettsteder her).
  let BYID = null; const lagBYID = () => { BYID = { n: byer().length, t: performance.now(), m: new Map(byer().map(by => [by.e.id, by])) }; };
  const byMedId = id => { if (!BYID || BYID.n !== byer().length) lagBYID(); let by = BYID.m.get(id); if (!by && performance.now() - BYID.t > 1000) { lagBYID(); by = BYID.m.get(id); } return by; };
  KROKER.ild.push(a => (a.side !== 'blå' ? fordel(a.side).treff : 1));

  // ---------- veksling olje ↔ diesel ----------
  const base = () => (window.OLJE && OLJE.BASER[0]) || null;
  function veksle(til, tonn = R.veksle.parti) { const b = base(), l = L(); if (!b || !l) return { feil: 'Basen eller leiren er ikke klar.' };
    if (til === 'diesel') { const r = RG.Veksle.tilDiesel(tonn, b.beholdning, LB.kapasitet(l) - l.drivstoff); if (r.feil) return r; b.beholdning -= r.tonn; l.drivstoff += r.liter; logg(`Feltraffineriet: ${r.tonn} t olje ble til ${r.liter} liter diesel.`); if (LeirSpill.lagre) LeirSpill.lagre(); vis(true); return r; }
    const r = RG.Veksle.tilOlje(tonn, l.drivstoff); if (r.feil) return r; l.drivstoff -= r.liter; b.beholdning += r.tonn; logg(`${r.liter} liter diesel er blandet til ${r.tonn} t olje på basen.`); if (LeirSpill.lagre) LeirSpill.lagre(); vis(true); return r; }

  // ---------- gjenoppbygging ----------
  (KROKER.ødelagt = KROKER.ødelagt || []).push((o, hva) => {
    if (hva !== 'reparer' || !auto() || !klar || (o.lag !== 'bru' && o.lag !== 'kraft')) return;
    const a = o.deler[0], x = o.lag === 'bru' ? (a[0] + a[a.length - 2]) / 2 : a[0], y = o.lag === 'bru' ? (a[1] + a[a.length - 1]) / 2 : a[1];
    // bare når det er dine folk som har reparert (et eget lag står ved stedet)
    if (!ENHETER.some(s => s.side === 'blå' && levende(s) && Math.hypot(s.x - x, s.y - y) < 1200)) return;
    const r = gjenoppbygg(x, y), hva2 = o.lag === 'bru' ? 'brua' : 'kraftverket';
    if (r.lojale.length) logg(`Folk i ${r.lojale.join(', ')} setter pris på at dere reparerte ${hva2}: lojaliteten stiger.`);
    if (r.vunnet) melding(`${r.vunnet} slutter seg til dere etter at dere reparerte ${hva2}!`, true);
  });
  function gjenoppbygg(x, y) {
    const fi = fiender(), B = byer().map(by => ({ id: by.e.id, x: midt(by).x, y: midt(by).y, eier: eier(by) || null, fiendeI: fi.some(e => G.inni(by, e.x, e.y)), by }));
    const r = RG.gjenoppbygg(x, y, B), navn = id => B.find(b => b.id === id).by.e.navn, ut = { lojale: [], vunnet: null };
    for (const id of r.lojale) { const b = RG.by(S, id); b.loj = Math.min(100, b.loj + r.pluss); ut.lojale.push(navn(id)); }
    if (r.vunnet !== null) { TETTSTEDER.set(r.vunnet, { eier: 'blå', inntar: null }); RG.by(S, r.vunnet).loj = 60; ut.vunnet = navn(r.vunnet); }
    statusTid = -1e9; skitten = true; lagre(); vis(true); return ut; }

  // ---------- skatt ----------
  function settSkatt(id, skatt) { if (!RG.settSkatt(S, id, skatt)) return false; statusTid = -1e9; lagre(); vis(true); skitten = true; return true; }
  function settAlle(skatt) { for (const by of mine()) RG.settSkatt(S, by.e.id, skatt); statusTid = -1e9; lagre(); vis(true); skitten = true; }

  // ---------- panelet ----------
  const css = document.createElement('style');
  css.textContent = `#region{ position:fixed; left:10px; top:calc(var(--topp,58px) + 56px); z-index:11; display:none; width:min(390px,94vw); max-height:calc(100vh - var(--topp,58px) - 130px); overflow:auto; padding:10px 12px 12px; background:#1c170f; border:1px solid #c9b26a; color:var(--ink,#e7dcc3); font-size:14px; }
#region.på{ display:block; } #region h2{ margin:0 26px 2px 0; font-size:19px; } #region h3{ margin:12px 0 3px; font-size:12.5px; text-transform:uppercase; letter-spacing:.06em; color:var(--ink-dim,#a99); }
#region .lukk{ position:absolute; right:6px; top:4px; background:none; border:0; color:inherit; font-size:22px; min-width:34px; min-height:34px; cursor:pointer; }
#region small{ color:var(--ink-dim,#a99); font-size:12.5px; line-height:1.3; } #region .ingress{ display:block; margin-bottom:4px; }
#region .by{ border:1px solid #4a4030; padding:7px 9px; margin:6px 0; background:#221c12; } #region .by.fare{ border-color:#c96a4a; } #region .by .n{ display:flex; justify-content:space-between; gap:8px; align-items:baseline; } #region .by .n small{ white-space:nowrap; }
#region .by .gir{ margin:3px 0; } #region .by .gir b{ color:#f0d79a; font-weight:600; }
#region .loj{ position:relative; height:9px; background:#2e281e; margin:4px 0 2px; } #region .loj i{ display:block; height:100%; background:#8fb86a; } #region .loj.lav i{ background:#c8553d; } #region .loj.mid i{ background:#e8c547; }
#region .brikker{ display:flex; flex-wrap:wrap; gap:4px; margin:4px 0; } #region .brikke{ padding:1px 7px; border:1px solid #4a4030; font-size:12.5px; } #region .brikke.god{ border-color:#6f8f50; color:#cfe6b4; } #region .brikke.obs{ border-color:#b89a3a; color:#f0dc9a; } #region .brikke.ille{ border-color:#c96a4a; color:#f6c9b6; }
#region .skatt{ display:flex; gap:4px; margin-top:5px; } #region .skatt button{ flex:1; padding:2px 4px; }
#region button{ background:#2a2318; border:1px solid var(--rule,#4a4030); color:var(--ink,#e7dcc3); min-height:34px; padding:2px 10px; font:inherit; font-size:13px; cursor:pointer; } #region button.på{ border-color:#c9b26a; background:#3a3020; color:#f0d79a; } #region button:disabled{ opacity:.45; }
#region .rad{ display:flex; align-items:center; justify-content:space-between; gap:8px; padding:5px 0; border-bottom:1px solid #2e281e; } #region .rad small{ display:block; } #region .kn{ display:flex; flex-wrap:wrap; gap:6px; margin-top:6px; }
#region .sum{ border:1px solid #c9b26a; padding:6px 9px; margin:6px 0; background:#221c12; } #region .sum b{ color:#f0d79a; }
#region h3.blink{ color:#f0c878; text-shadow:0 0 6px rgba(240,200,120,.6); }
body.smal #region, body.kort #region{ left:0; right:0; top:auto; bottom:0; width:auto; max-height:46vh; border-width:1px 0 0; }`;
  document.head.appendChild(css);
  const panel = el('div', { id: 'region', role: 'dialog', 'aria-label': 'Regionen' }); document.body.appendChild(panel);
  const RUTEORD = { åpen: ['åpen', 'god'], truet: ['truet', 'obs'], stengt: ['stengt', 'ille'] };
  const km = m => (m >= 1000 ? tall(m / 1000) + ' km' : Math.round(m / 10) * 10 + ' m');
  function kort(q) {
    const by = q.by, b = q.b, T = RG.TYPER[q.type], g = girNå(q), ro = RUTEORD[q.rute.status], fare = q.rute.status !== 'åpen' || b.loj < 30 || !q.strøm;
    const k = el('div', { klasse: 'by' + (fare ? ' fare' : ''), 'data-by': by.e.id });
    k.append(el('div', { klasse: 'n' }, el('b', {}, by.e.navn), el('small', {}, `${T.navn} · ${(by.e.folk || 0).toLocaleString('nb-NO')} innb.`)));
    k.append(el('div', { klasse: 'gir' }, 'Gir nå (anslag per døgn): ', el('b', {}, RG.girTekst(g, kr))));
    // (R3-løkka) skatten delt opp: det tettstedet betaler, forvaltningen og innkjøringen
    { const sk = RG.skatt(by.e.folk || 0, q.type, stFor(q)), it = RG.innkjøringTekst(b.holdt);
      if (sk.brutto > 0) k.append(el('small', { 'data-skatt-del': '' }, `Skatten: ${kr(RG.krRund(sk.brutto * pf()))} betales, ${kr(RG.krRund(sk.forvaltning * pf()))} går til bygdevern og forvaltning` + (it ? `, ${it}` : '') + '.')); }
    k.append(el('div', { klasse: 'loj ' + (b.loj < 30 ? 'lav' : b.loj < 50 ? 'mid' : '') }, el('i', { style: `width:${Math.round(b.loj)}%` })));
    k.append(el('small', {}, `Lojalitet ${Math.round(b.loj)} av 100 – ${RG.lojOrd(b.loj)}` + (b.uro ? ' (uro: gir halvparten)' : '') + `. Går mot ${RG.lojMål(stFor(q))}.`));
    const br = el('div', { klasse: 'brikker' });
    br.append(el('span', { klasse: 'brikke ' + ro[1] }, 'Rute: ' + ro[0] + (q.rute.via.length ? ' via ' + q.rute.via.join(', ') : '') + (q.rute.langsVeg ? ` · ${km(q.rute.lengde)} veg` : '')));
    br.append(el('span', { klasse: 'brikke ' + (q.strøm ? 'god' : 'ille') }, q.strøm ? 'Har strøm' : `Uten strøm: ${Math.round(G.REGLER.strøm.uten * 100)} %`));
    br.append(el('span', { klasse: 'brikke ' + (q.garnison ? 'god' : 'obs') }, q.garnison ? 'Garnison' : 'Ingen garnison'));
    k.append(br);
    const verst = q.rute.ledd.reduce((a, l) => (l.meter < a.meter ? l : a), { meter: Infinity });
    if (q.rute.brutt && q.rute.brutt.length) k.append(el('small', {}, `Vegen er brutt: ${q.rute.brutt[0]}. Ingenting kommer fram før det er reparert (ingeniørlag).`));
    else if (q.rute.status !== 'åpen') k.append(el('small', {}, `Fiender ${km(verst.meter)} fra ruta. ` + (q.rute.status === 'stengt' ? 'Ingenting kommer fram.' : 'Halvparten kommer fram.') + ' Jag dem bort, eller sett et lag ved ruta som vakt.'));
    else if (verst.vakt && verst.meter < R.rute.truet) k.append(el('small', {}, 'Et av lagene dine vokter ruta.'));
    const sk = el('div', { klasse: 'skatt', role: 'group', 'aria-label': 'Skatt' });
    for (const id of RG.SKATTER) { const X = RG.SKATT[id]; sk.append(kn(X.navn, () => settSkatt(by.e.id, id), { klasse: b.skatt === id ? 'på' : '', title: X.tekst, 'data-skatt': id })); }
    k.append(sk); k.append(el('small', {}, RG.SKATT[b.skatt].tekst));
    k.append(el('div', { klasse: 'kn' }, kn('Vis i kartet', () => visIKart(q))));
    return k;
  }
  function bygg() {
    const ut = el('div'), ST = status(true), l = leir(), s = sum();
    ut.append(kn('×', lukk, { klasse: 'lukk', 'aria-label': 'Lukk' }), el('h2', {}, 'Regionen'));
    ut.append(el('small', { klasse: 'ingress' }, `Tettstedene du holder, sender varer og skatt til leiren hver spilltime. «Per døgn» er et spilldøgn (kl. 06–06), som lønna. «Nå» er et anslag; «siste døgn» er det som kom inn. ${Math.round(R.forvaltning * 100)} % av skatten går til bygdevern og forvaltning. Et nytt tettsted betaler ${Math.round(R.innkjøring.start * 100)} % det første døgnet og full skatt etter ${R.innkjøring.døgn} døgn.`));
    bestillVegnett();
    if (!ST.size) ut.append(el('div', { klasse: 'sum' }, 'Du holder ingen tettsteder ennå. Et lag som står 30 minutter i et tettsted uten fiender, tar det – se under hva de nærmeste er verdt.'));
    else { ut.append(el('div', { klasse: 'sum', id: 'regionsum' }, `${ST.size} tettsted${ST.size === 1 ? '' : 'er'} gir nå (anslag per døgn): `, el('b', {}, RG.girTekst(s, kr)), '.' + sisteTekst()));
      if (!auto()) ut.append(el('small', {}, 'Test: leveransene står stille.'));
      if (ST.size > 1) { const alle = el('div', { klasse: 'skatt' }); for (const id of RG.SKATTER) alle.append(kn('Alle: ' + RG.SKATT[id].navn.toLowerCase(), () => settAlle(id))); ut.append(alle); }
      ut.append(el('h3', {}, 'Tettstedene dine'));
      for (const q of [...ST.values()].sort((a, b) => (b.by.e.folk || 0) - (a.by.e.folk || 0))) ut.append(kort(q)); }
    // de nærmeste du ikke holder
    if (l) { const andre = byer().filter(by => eier(by) !== 'blå').map(by => ({ by, d: Math.hypot(midt(by).x - l.x, midt(by).y - l.y) })).sort((a, b) => a.d - b.d).slice(0, 4);
      if (andre.length) { ut.append(el('h3', {}, 'Verdt å ta'));
        for (const { by, d } of andre) { const t = typeAv(by), e = eier(by), hvem = e ? (window.Fraksjoner && Fraksjoner.FRAKSJONER[e] ? Fraksjoner.FRAKSJONER[e].navn : 'fienden') : 'nøytralt';
          ut.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, by.e.navn), el('small', {}, `${RG.TYPER[t].navn} (${RG.TYPER[t].tekst}) · ${km(d)} · ${hvem}`), el('small', {}, 'Ville gitt: ' + RG.girTekst(grunnFor(by.e.folk || 0, t), kr))),
            kn('Vis', () => { if (typeof på3d !== 'undefined' && på3d) slå3d(false); kam.x = midt(by).x; kam.y = midt(by).y; kam.m = Math.min(Math.max(kam.m, 6), 20); skitten = true; }))); } } }
    // motstanderne har også nytte av tettstedene sine
    { fordelTid = -1e9; const rader = []; for (const sd of ['rød', 'grønn']) { const f = fordel(sd); if (!f.antall) continue; const navn = window.Fraksjoner && Fraksjoner.FRAKSJONER[sd] ? Fraksjoner.FRAKSJONER[sd].navn : sd;
        rader.push(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, navn), el('small', {}, `holder ${f.antall} tettsted${f.antall === 1 ? '' : 'er'}: treff +${Math.round((f.treff - 1) * 100)} %, garnisonene forsterkes ${Math.round((f.forsterk - 1) * 100)} % raskere`)))); }
      if (rader.length) { ut.append(el('h3', {}, 'Motstanderne')); ut.append(...rader); ut.append(el('small', {}, 'Industristeder, byer og oljebyer gir dem bedre våpen; bygder og havner gir folk. Ta tettstedene fra dem, så mister de fordelen.')); } }
    // svartebørsen
    ut.append(el('h3', { id: 'regionbors' }, 'Svartebørsen'));
    if (!S.børs.tilbud.length) ut.append(el('small', {}, 'Ingen selger i leiren i dag. Han dukker opp av og til med ting markedet ikke har – dyrt.'));
    for (const id of S.børs.tilbud) { const V = RG.Bors.VARER[id]; ut.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, V.navn), el('small', {}, V.tekst)), kn(`Kjøp (${kr(V.pris)})`, () => { const r = kjøp(id); if (r.feil) logg(r.feil); }, { 'data-bors': id }))); }
    const eid = []; if (S.har.nattsikt) eid.push('nattsikt'); if (S.har.våpen) eid.push(`tunge våpen ×${S.har.våpen} (treff +${Math.round((RG.Bors.treff(S.har) - 1) * 100)} %)`);
    if (eid.length) ut.append(el('small', {}, 'Dere har: ' + eid.join(', ') + '.'));
    if (S.medisin > 0) ut.append(el('div', { klasse: 'kn' }, kn(`Bruk medisiner (${S.medisin} på lager)`, () => { const r = brukMedisin(); if (r.feil) logg(r.feil); vis(true); })));
    // drivstoff
    const b = base(), le = L();
    if (b && le) { ut.append(el('h3', {}, 'Olje og diesel'));
      ut.append(el('small', { id: 'vekseltekst' }, RG.Veksle.tekst()));
      ut.append(el('div', { klasse: 'rad' }, el('div', {}, `Basen: ${Math.floor(b.beholdning).toLocaleString('nb-NO')} t olje`, el('small', {}, `Leiren: ${Math.floor(le.drivstoff).toLocaleString('nb-NO')} av ${Math.floor(LB.kapasitet(le)).toLocaleString('nb-NO')} l diesel`))));
      ut.append(el('div', { klasse: 'kn' }, kn(`${R.veksle.parti} t olje → ${R.veksle.parti * R.veksle.literPerTonn} l diesel`, () => { const r = veksle('diesel'); if (r.feil) logg(r.feil); }, { id: 'tildiesel' }),
        kn(`${R.veksle.parti * R.veksle.literForTonn} l diesel → ${R.veksle.parti} t olje`, () => { const r = veksle('olje'); if (r.feil) logg(r.feil); }, { id: 'tilolje' }))); }
    // markedets hyller
    const H = window.SpilletSpill && SpilletSpill.knapt && SpilletSpill.knapt() ? SpilletSpill.hyller() : null;
    if (H) { const E = window.Spillet.Marked.ENHET; ut.append(el('h3', {}, 'Markedets hyller'));
      ut.append(el('small', {}, ['tre', 'betong', 'stål', 'diesel', 'mat'].map(v => `${v} ${H[v] >= 1 ? Math.floor(H[v]) + ' ' + E[v] : 'TOMT'}`).join(' · ') + '. Hyllene fylles sakte hvert døgn.')); }
    return ut;
  }
  function vis(tving) { if (!åpen) return; if (!tving && window.pekerNede && pekerNede(panel)) return;
    const ny = el('div'); ny.append(bygg()); if (!tving && ny.innerHTML === sist) return; sist = ny.innerHTML; const topp = panel.scrollTop; panel.replaceChildren(...ny.firstChild.childNodes); panel.scrollTop = topp; }
  // varselbrikken for svartebørsen: står til panelet er åpnet eller selgeren har dratt
  let børsSett = true;
  (window.VARSEL_TILLEGG = window.VARSEL_TILLEGG || []).push(() => (klar && !børsSett && S.børs && S.børs.tilbud && S.børs.tilbud.length && leir()
    ? [{ i: 'kasse', k: 'god', t: 'Svartebørsen', s: 'en selger er i leiren i dag', f: () => åpne('børs') }] : []));
  // åpne('børs') (runde 13, kritiker G: «lappen Svartebørsen åpner Region, og selgeren ligger helt nederst»): panelet rulles til Svartebørsen
  function åpne(del) { if (!klar) return; børsSett = true; if (window.StrategiSpill && StrategiSpill.erÅpen && StrategiSpill.erÅpen()) StrategiSpill.lukk(); if (window.lukkPanel) lukkPanel();
    const lm = document.getElementById('leirmeny'); if (lm && lm.classList.contains('på')) { const k = document.getElementById('leirknapp'); if (k) k.click(); }
    åpen = true; åpnet = performance.now(); panel.classList.add('på'); document.body.classList.add('region'); sist = ''; vis(true); skitten = true;
    if (del === 'børs') { const h = document.getElementById('regionbors'); if (h) { panel.scrollTop = Math.max(0, h.offsetTop - 8); h.classList.add('blink'); setTimeout(() => h.classList.remove('blink'), 1800); } } }
  function lukk() { if (!åpen) return; åpen = false; panel.classList.remove('på'); document.body.classList.remove('region'); skitten = true; }
  // Kartet: 2D, og zoom så hele ruta synes ved siden av panelet
  function visIKart(q) { if (typeof på3d !== 'undefined' && på3d && typeof slå3d === 'function') slå3d(false);
    const P = q.rute.punkter, xs = P.map(p => p.x), ys = P.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const smal = document.body.classList.contains('smal') || document.body.classList.contains('kort'), pb = smal ? 0 : 410;
    kam.m = Math.max(2, Math.max((x1 - x0) * 1.8 / Math.max(200, VW - pb), (y1 - y0) * 1.8 / Math.max(200, VH * (smal ? .45 : 1) - 160)));
    kam.x = (x0 + x1) / 2 - pb / 2 * kam.m; kam.y = (y0 + y1) / 2 - (smal ? VH * .22 * kam.m : -30 * kam.m); skitten = true; }
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && åpen) lukk(); });

  // ---------- kartet: rutene og hva tettstedene gir ----------
  const FARGE = { åpen: '#9fc46a', truet: '#e8c547', stengt: '#d9654a' };
  const krigÅpen = () => !!(window.StrategiSpill && StrategiSpill.erÅpen && StrategiSpill.erÅpen());
  KROKER.tegn.push((g, vx0, vy1) => {
    if (!klar || typeof INFRA === 'undefined' || !INFRA) return; const m = kam.m, tydelig = åpen || krigÅpen(); if (!tydelig && m < 18) return; if (tydelig) bestillVegnett();
    const sx = X => (X - vx0) / m, sy = Y => (vy1 - Y) / m, ST = status(), l = leir(); if (!l) return;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    const tegnet = new Set();
    for (const q of ST.values()) { const P = q.rute.punkter;
      for (let i = 0; i + 1 < P.length; i++) { const nk = P[i].id + '>' + P[i + 1].id; if (tegnet.has(nk)) continue; tegnet.add(nk); const st = q.rute.ledd[i].status;
        const ax = sx(P[i].x), ay = sy(P[i].y), bx = sx(P[i + 1].x), by = sy(P[i + 1].y), V = q.rute.ledd[i].sti;
        // langs vegen når vegnettet er lastet (runde 4), ellers rett linje
        const strek = () => { g.beginPath(); if (V) { g.moveTo(sx(V[0][0]), sy(V[0][1])); for (let n = 1; n < V.length; n++) g.lineTo(sx(V[n][0]), sy(V[n][1])); } else { g.moveTo(ax, ay); g.lineTo(bx, by); } g.stroke(); };
        g.strokeStyle = 'rgba(15,11,7,.7)'; g.lineWidth = 5; g.setLineDash([]); strek();
        g.strokeStyle = FARGE[st]; g.lineWidth = 2.5; g.setLineDash(st === 'åpen' ? [10, 6] : [4, 6]); strek(); g.setLineDash([]);
        if (st !== 'åpen' && tydelig) { const mid = V ? V[Math.floor(V.length / 2)] : null, tx = mid ? sx(mid[0]) : (ax + bx) / 2, ty = mid ? sy(mid[1]) : (ay + by) / 2, t = q.rute.ledd[i].brutt ? (/^brua/.test(q.rute.ledd[i].brutt) ? 'BRUA ER SPRENGT' : 'VEGEN ER BRUTT') : st === 'stengt' ? 'RUTA ER STENGT' : 'ruta er truet'; g.font = '600 12px "Cormorant Garamond",serif'; g.textAlign = 'center';
          g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(t, tx, ty - 6); g.fillStyle = FARGE[st]; g.fillText(t, tx, ty - 6); } } }
    // hva tettstedene er og gir (bare når Region eller krigskartet er åpent)
    if (tydelig) { g.font = '13px "Cormorant Garamond",serif'; g.textAlign = 'center';
      for (const by of byer()) { const c = midt(by); if (Math.hypot(c.x - l.x, c.y - l.y) > 80000) continue; const x = sx(c.x), y = sy(c.y); if (x < -40 || x > VW + 40 || y < -20 || y > VH + 40) continue;
        const q = ST.get(by.e.id); if (!q && (m > 45 && (by.e.folk || 0) < 1000 || m > 90)) continue; const t = typeAv(by), varer = Object.keys(RG.TYPER[t].gir).map(k => ({ mat: 'mat', tre: 'tre', stål: 'stål', betong: 'betong', diesel: 'diesel', folk: 'folk' })[k]).join(' + ');
        const tekst = `${RG.TYPER[t].navn}: ${varer}` + (q ? ` · lojalitet ${Math.round(q.b.loj)}` : '');
        // (runde 12, kritikk F: «Bygd: mat · tre · lojalitet 58» lå oppå stedsnavnene) gjennom Etikett, etter navnene: skjules uten plass
        const ty = window.Etikett ? Etikett.tekst(g, tekst, x, y + 30, 1, Etikett.REGLER.prio.sted) : y + 30;
        g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(tekst, x, ty); g.fillStyle = q ? '#f0d79a' : '#d8cdb4'; g.fillText(tekst, x, ty); } }
    g.restore();
  });

  // ---------- krigskartets panel (runde 4): hva det valgte tettstedet gir nå, og hva det gir hvis du tar det ----------
  // Via kroken window.KRIG_TILLEGG i strategi-visning.js (by, trekk, side). Per døgn: skatt og varer (Region), olje til basen
  // (garnison.js: blå tettsteder sender olje til basen) og strømmen (uten strøm gir tettstedet 40 %).
  const oljeDøgn = (by, st) => G.rate(by.e.folk || 0, G.REGLER.produksjon, st) * 24;
  const fordelTekst = t => (t === 'industri' || t === 'by' || t === 'oljeby' ? `treff +${Math.round(RG.FORDEL.treff * 100)} % for lagene deres` : `garnisonene forsterkes ${Math.round(RG.FORDEL.forsterk * 100)} % raskere`);
  const sideNavn = sd => (window.Fraksjoner && Fraksjoner.FRAKSJONER[sd] ? Fraksjoner.FRAKSJONER[sd].navn : sd);
  function krigBy(by, e) { if (!klar || !by || !by.e) return null; const t = typeAv(by), T = RG.TYPER[t], st = strøm(by), strømOrd = st ? 'har strøm' : `uten strøm (gir ${Math.round(G.REGLER.strøm.uten * 100)} %)`;
    const boks = el('div', { klasse: 'regionlinje', style: 'margin-top:5px;color:#d9c48a;font-size:12.5px;line-height:1.35' }, el('b', { style: 'color:#f0d79a' }, `${T.navn}`), ` – ${T.tekst}.`);
    const linje = tekst => boks.append(el('div', {}, tekst));
    if (e === 'blå') { const q = status().get(by.e.id) || status(true).get(by.e.id);
      if (q) { const it = RG.innkjøringTekst(q.b.holdt); linje(`Gir deg nå (anslag per døgn): ${RG.girTekst(girNå(q), kr)}, og ${tall(oljeDøgn(by, st))} t olje til basen.` + (it ? ` Skatten: ${it}.` : ''));
        linje(`Strøm: ${strømOrd}. Lojalitet ${Math.round(q.b.loj)} (${RG.lojOrd(q.b.loj)}), skatt ${RG.SKATT[q.b.skatt].navn.toLowerCase()}, handelsruta ${q.rute.status}` + (q.rute.brutt && q.rute.brutt.length ? ` (${q.rute.brutt[0]})` : '') + '.'); }
      return boks; }
    // (løkka r1) samme tall som Lager og loggen får når du har tatt det: lojaliteten du starter med og handelsruta slik den er nå
    const g = inntektFor(by), ru = (() => { try { const l = leir(); if (!l) return null; const p = { id: by.e.id, navn: by.e.navn, x: midt(by).x, y: midt(by).y }; return RG.rute(p, [...mine().map(b => ({ id: b.e.id, navn: b.e.navn, x: midt(b).x, y: midt(b).y })), p], l, fiender(), egne(), veger).status; } catch (e) { return null; } })();
    linje(`Hvis du tar det, per døgn med full skatt: ${RG.girTekst(g, kr)}, og ${tall(oljeDøgn(by, st))} t olje til basen. Strøm: ${strømOrd}.` + (ru && ru !== 'åpen' ? ` Handelsruta hjem er ${ru} nå (${ru === 'truet' ? 'halvparten kommer fram' : 'ingenting kommer fram'}).` : ''));
    if (g && g.penger > 0) linje(`Skatten kommer gradvis: ${Math.round(R.innkjøring.start * 100)} % det første døgnet, full etter ${R.innkjøring.døgn} døgn. ${Math.round(R.forvaltning * 100)} % går til bygdevern og forvaltning (er trukket fra).`);
    const b = S.byer[by.e.id]; if (b && b.tapt) linje(`Du har holdt det før: lojaliteten starter på høyst ${R.lojGjentatt}.`);
    if (e && e !== 'blå') linje(`Nå gir det ${sideNavn(e)}: ${fordelTekst(t)}` + (auto() ? '' : ' (står stille i testene)') + '.');
    return boks; }
  function krigTrekk(by) { if (!klar || !by || !by.e) return null; const t = typeAv(by); return `${RG.TYPER[t].navn}: ville gitt ${RG.girTekst(inntektFor(by) || grunnFor(by.e.folk || 0, t), kr)} per døgn`; }
  function krigSide(sd) { if (!klar) return null; if (sd === 'blå') { const n = status().size; return n ? `Tettstedene dine gir per døgn: ${RG.girTekst(sum(), kr)}.` : null; }
    fordelTid = -1e9; const f = fordel(sd); if (!f.antall) return null;
    const d = []; if (f.treff > 1.001) d.push(`treff +${Math.round((f.treff - 1) * 100)} %`); if (f.forsterk > 1.001) d.push(`forsterkninger ${Math.round((f.forsterk - 1) * 100)} % raskere`);
    return `Får av ${f.antall} tettsted${f.antall === 1 ? '' : 'er'}: ${d.concat(['flere lag']).join(', ').replace(/, ([^,]*)$/, ' og $1')}.`; }
  { const KT = window.KRIG_TILLEGG = window.KRIG_TILLEGG || {}; (KT.by = KT.by || []).push(krigBy); (KT.trekk = KT.trekk || []).push(krigTrekk); (KT.side = KT.side || []).push(krigSide); }
  // eldre navn (natt 18. nov): panelet pyntes nå gjennom kroken over
  function pyntKrig() { if (window.StrategiSpill && StrategiSpill.erÅpen && StrategiSpill.erÅpen()) StrategiSpill.takt(); }

  // ---------- tettstedspanelet (trykk på et tettsted i kartet) ----------
  KROKER.info.push(o => { const h = document.getElementById('hint'); if (!h || !klar) return;
    // kraftverket: sabotasje slår tilbake på deg når dine egne tettsteder får strømmen herfra
    if (o.lag === 'kraft') { const x = o.deler[0][0], y = o.deler[0][1], n = mine().filter(by => Math.hypot(midt(by).x - x, midt(by).y - y) <= G.REGLER.strøm.radius);
      if (n.length) h.textContent = `Gir strøm til ${n.length === 1 ? n[0].e.navn : n.length + ' av tettstedene dine'}: uten strøm gir de ${Math.round(G.REGLER.strøm.uten * 100)} % og blir misfornøyde. ` + h.textContent; return; }
    if (o.lag !== 'tettsted') return;
    const t = typeAv(o), T = RG.TYPER[t], q = status(true).get(o.e.id);
    h.textContent += ` ${T.navn} (${T.tekst}): ` + (q ? `gir nå (anslag) ${RG.girTekst(girNå(q), kr)} per døgn. Lojalitet ${Math.round(q.b.loj)} (${RG.lojOrd(q.b.loj)}), skatt: ${RG.SKATT[q.b.skatt].navn.toLowerCase()}, handelsruta er ${q.rute.status}. Skatten velger du i «Region».`
      : `som ditt gir det ${RG.girTekst(inntektFor(o) || grunnFor(o.e.folk || 0, t), kr)} per døgn til leiren med full skatt (det første døgnet ${Math.round(R.innkjøring.start * 100)} % av skatten).`); });

  // (R2-løkka 26. nov, pakke «krig», kritikken: «Tettstedspanelet (Elverum) har ingen "Send"-knapp og viser ikke bygdevernets styrke»)
  // et tettsted du ikke holder: forsvaret (bygdevernet og fiender dere vet om), ett tall for hvor mange mann som trengs (Strategi.anbefalt),
  // og knappene «Send …» (åpner Krig med stedet valgt, så advarslene om radio og forsvar står der), «Gjør avtale» og «Vis i Krig»
  KROKER.info.push((o, H) => { const SS = window.StrategiSpill; if (o.lag !== 'tettsted' || !H || !SS || !SS.bilde || !window.Strategi) return;
    const eierNå = G.tilstand(TETTSTEDER, o.e.id).eier; if (eierNå === 'blå') return;
    // (flerspiller F2a, 3. des) en annen spillers tettsted du ikke får ta nå (fred, allianse eller eieren er borte): verken «Send minst …»
    // eller knappene – forklaringen fra spill/garnison-visning.js står alene i panelet (før sto «Send Speiderlag» foran «Dere har fred»)
    if (window.NettSelskap && NettSelskap.på && NettSelskap.tettSperre && NettSelskap.tettSperre(o, 'blå', eierNå)) return;
    let T = null; try { T = SS.bilde(); } catch (x) { T = null; } const by = T && T.byer.find(b => b.ref === o); if (!by) return;
    const t = T.trekk.find(q => q.by.id === by.id), v = SS.vern ? SS.vern(by) : null, kf = SS.kjentForsvar ? SS.kjentForsvar(by) : { mann: 0 };
    const anb = t ? t.anbefalt : Strategi.anbefalt(G.minstFor(by.folk), kf.mann), h = document.getElementById('hint');
    const vt = v ? (v.oppdrag ? `Bygdevernet slipper dere inn (oppdrag for ${v.oppdrag}).` : v.avtale ? 'Dere har avtale med bygdevernet.' : v.borte ? 'Bygdevernet har gitt opp.' : `Bygdevernet: ${v.mann} mann${v.kjent ? '' : ' (anslått – dere har ikke møtt dem ennå)'}.`) : '';
    const ft = kf.mann - (kf.vern || 0) > 0 ? ` Fiender her: ca. ${kf.mann - (kf.vern || 0)} mann.` : '';
    if (h) h.textContent = `${vt}${ft} Send minst ${anb} mann${t ? ` – dere har ${t.har} innen ${Strategi.REGLER.marsj / 1000} km` : ''}. ` + h.textContent;
    const vis = () => { if (!SS.erÅpen()) SS.åpne(); if (SS.velg) SS.velg(by.id); };
    if (t && t.lag) { const n = t.flere && t.flere.length > 1 ? t.flere.length : 0, b = knapp(n ? `Send ${n} lag` : `Send ${t.lag.navn}`, false, () => { vis(); SS.send(by); });
      b.dataset.tettsend = by.id; if (!t.innen || t.lag.kontakt === false) { b.disabled = true; b.title = !t.innen ? 'For langt for én marsj' : 'Ingen radiokontakt med laget'; } H.append(b); }
    if (v && v.mann > 0 && window.KrigSpill && KrigSpill.vernAvtale) { const b = knapp(`Gjør avtale (${kr(v.pris)})`, false, () => { const KT = KrigSpill.T(); if (KT.vern[by.id] === undefined) KT.vern[by.id] = v.mann; if (KrigSpill.vernAvtale(by.id) && typeof visInfo === 'function') visInfo(o); });
      b.dataset.tettavtale = by.id; H.append(b); }
    const b = knapp('Vis i Krig', false, vis); b.dataset.tettkrig = by.id; H.append(b); });

  // ---------- Leir-menyen (fanen Lager) og kommandolinja ----------
  (window.LEIR_MENY = window.LEIR_MENY || []).push((hode, { el: e, knapp }) => { if (!klar) return;
    hode.append(e('h3', { 'data-fane': 'lager' }, 'Regionen'));
    const n = mine().length, s = n ? sum() : null;
    hode.append(e('small', {}, n ? `${n} tettsted${n === 1 ? '' : 'er'} gir nå (anslag) ${RG.girTekst(s, kr)} per døgn.` + sisteTekst() : 'Du holder ingen tettsteder. De gir mat, materialer, diesel, folk og skatt.'));
    hode.append(knapp('Åpne Region: tettsteder, ruter, skatt, svartebørs', () => åpne(), { id: 'regionknapp' })); });
  (window.KOMMANDO_TILLEGG = window.KOMMANDO_TILLEGG || []).push({ k: 'region', navn: 'Region', tast: '', ikon: "<path d='M3 20h18'/><path d='M5 20v-7l4-3v10'/><path d='M9 20V6l6-2v16'/><path d='M15 20v-9l4 2v7'/><path d='M12 8v1M12 12v1M12 16v1'/>",
    fins: () => klar, på: () => åpen, trykk: () => (åpen ? lukk() : åpne()), tittel: 'Regionen: hva tettstedene gir, handelsruter, skatt og lojalitet, svartebørs',
    merke: () => { let n = 0; for (const q of STATUS.values()) if (q.rute.status !== 'åpen' || q.b.loj < 30) n++; return n || ''; } });

  // ---------- start ----------
  function start() { const s = Sp(); if (!s || !s.leir) return; leirId = Math.round(s.leir.x) + ',' + Math.round(s.leir.y); S = RG.fraJSON(les()); startTid = performance.now(); STATUS = new Map(); statusTid = -1e9; meldtRute = new Map(); meldtStrøm = new Map(); klar = true; }
  window.addEventListener('riksbrudd-spill', () => setTimeout(start, 0));
  Object.assign(api, { glemFordel: () => { fordelTid = -1e9; BYID = null; }, start, åpne, lukk, erÅpen: () => åpen, vis, tilstand: () => S, status: () => status(true), sum, steg, lever, nyttDøgn, sisteSkatt, skattDøgn, girFor: id => { const q = status(true).get(id); return q ? girNå(q) : null; }, inntekt: id => inntektFor(byMedId(id) || byMedId(+id)), inntektTekst: id => inntektTekst(byMedId(id) || byMedId(+id)), settSkatt, settAlle, kjøp, brukMedisin, veksle, gjenoppbygg, typeAv, omgivelser, lagre, fordel, pyntKrig,
    børsNå: ider => { S.børs = { tilbud: ider.filter(id => RG.Bors.VARER[id]), dag: Math.floor(S.døgn) }; vis(true); }, sett: n => { S = RG.fraJSON(n); statusTid = -1e9; vis(true); }, klar: () => klar });
  // (Ø3 byene på laget, spill/byavtale-visning.js) avtalebetalinger og handelsvarer går i potten og kommer fram med lever() som skatten;
  // medlemmene blir dine med tilliten som lojalitet og betaler full skatt med en gang (de valgte dere)
  Object.assign(api, {
    leggIPott: (g, d = 1) => { for (const k of RG.VARER) if (g && g[k]) S.pott[k] = (S.pott[k] || 0) + g[k] * d; },
    typeFor: id => { const by = byMedId(id) || byMedId(+id); return by ? typeAv(by) : 'bygd'; },
    lojFor: id => (S.byer[id] && !S.byer[id].tapt ? S.byer[id].loj : null),
    settLoj: (id, v) => { const b = S.byer[id]; if (b && !b.tapt) { b.loj = Math.max(0, Math.min(100, v)); lagre(); } },
    nyttMedlem: (id, loj) => { TETTSTEDER.set(id, { eier: 'blå', inntar: null }); const b = RG.by(S, id, loj); b.loj = loj; b.medlem = true; b.uro = false; b.holdt = R.innkjøring.døgn; statusTid = -1e9; lagre(); skitten = true; },
    ikkeMedlem: id => { const b = S.byer[id]; if (b) b.medlem = false; TETTSTEDER.set(id, { eier: null, inntar: null }); if (b) RG.mistet(S, id); statusTid = -1e9; lagre(); skitten = true; },
    startLoj: null, lydig: null });
  window.RegionSpill = api;
})();
