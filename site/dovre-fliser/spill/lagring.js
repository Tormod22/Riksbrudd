/* Lagring av verden (feiljakt 12. nov: «omlasting nullstiller klokka, årstida, lagene og kjøretøyene»).
 * Reglene øverst er uten DOM (Node: require('./lagring'); nettleser: globalThis.Lagring), visningen nederst kobler dem på spillet.
 * Det som lagres (localStorage «riksbrudd-verden»): klokka (tid i spillminutter), årstida og været, og for egne lag og kjøretøy
 * hvor de står og hvordan de har det (mennenes helse, ammunisjon, antall biler, drivstoff og last). Karakteren, leiren, folket og
 * materialjobbene lagres som før av sine egne deler (k1–k3, ressurser).
 * Fra 16. nov lagres også: hvem som eier tettstedene, sprengt og sperret infrastruktur (en reparasjon som var i gang, må
 * startes på nytt) og oljen på basen.
 * Fra 18. nov lagres også: marsjordre i gang (målet – laget planlegger ruta på nytt og går videre), fiendens lag (motstandernes
 * lag og patruljen: sted, helse, hva de holdt på med), det motstanderne husker (AI.minne) og stillingene de har bygget.
 * Fra 22. nov (R16-E, «lagring av alt») lagres også: kjøreordre for kjøretøy (målet – kolonnen planlegger ruta på nytt, som lagene),
 * enheter i bestilling på basene (køen med tid igjen), minefeltene (MINEFELT) og dronene (DRONER). Hvert slag har sitt eget felt
 * (kjøretøy[].mål, baser, minefelt, droner); gamle lagringer uten feltene virker som før.
 * Røverne i et angrep som er i gang, lagres av spill/trussel-lagring.js («riksbrudd-angrep», fra 19. nov) – ikke her, så de ikke kommer
 * tilbake to ganger.
 * IKKE lagret ennå: kolonner med oppdrag (økonomiens lastebiler, forsyning, ressursturer) starter oppdraget på nytt selv eller står,
 * og salvene fra rakettartilleriet (SALVER) som er i lufta.
 */
(function (rot) {
  'use strict';
  const VERSJON = 1;
  const tall = (v, reserve = 0) => (Number.isFinite(+v) ? +v : reserve), mellom = (v, a, b) => Math.max(a, Math.min(b, v));
  const r1 = v => Math.round(v * 10) / 10;
  // (kritikerløkka r2, 26. nov, Jonas: et lag og et kjøretøy fikk x/y = NaN, ble lagret som null, og fraJSON kastet dem – troppen var borte
  // etter omlasting, og morgenmøtet sa at de fire «forlot gjengen»). Lagringen skriver aldri NaN: siste gyldige plass (sistGyldig), ellers
  // kjøretøyet laget sitter i. Leses en eldre lagring med null, settes laget/kjøretøyet ved leiren i stedet for å slettes.
  const fin = (x, y) => typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y);
  function plass(e) { if (fin(e.x, e.y)) return [e.x, e.y]; if (Array.isArray(e.sistGyldig) && fin(e.sistGyldig[0], e.sistGyldig[1])) return e.sistGyldig;
    const k = e.ombord; if (k && fin(k.x, k.y)) return [k.x, k.y]; if (k && Array.isArray(k.sistGyldig) && fin(k.sistGyldig[0], k.sistGyldig[1])) return k.sistGyldig; return null; }
  // REGLER: hvor langt fra leirens midte et lag/kjøretøy uten kjent plass settes (meter) – Claudes forslag
  const UKJENT_PLASS = 25;
  // bare x = y = null (NaN lagret som JSON) settes ved leiren; mangler feltene helt, er linja ødelagt og hoppes over som før
  function plassVedLeir(q, leir, n) { if (fin(q.x, q.y)) return q; if (q.x !== null || q.y !== null || !leir || !fin(leir.x, leir.y)) return null; const v = n * 1.1;
    return { ...q, x: leir.x + Math.cos(v) * UKJENT_PLASS, y: leir.y + Math.sin(v) * UKJENT_PLASS, plassUkjent: true }; }
  // ---------- lagene ----------
  function pakkLag(s) {
    const p = plass(s) || [null, null];
    const d = { navn: s.navn, x: p[0] === null ? null : r1(p[0]), y: p[1] === null ? null : r1(p[1]), leder: s.leder || 0, menn: s.menn.map(m => Object.assign({ navn: m.navn, rolle: m.rolle, hp: +(+m.hp).toFixed(3), loy: m.loy }, m.person ? { person: m.person } : {}, m.valgt ? { valgt: m.valgt } : {}, m.erf ? { erf: Math.round(m.erf * 10) / 10 } : {})) };
    if (s.fraFolk) d.fraFolk = true; if (s.utstyr) d.utstyr = s.utstyr; if (s.formasjon && s.formasjon !== 'kile') d.formasjon = s.formasjon; if (s.ombord && s.ombord.navn) d.ombord = s.ombord.navn;   // egne tropper (spill/tropper.js)
    if (s.speider) d.speider = true; if (s.ingeniør) d.ingeniør = true; if (s.nedgravd) d.nedgravd = true;
    if (s.radio) d.radio = s.radio; if (s.ammo !== undefined) d.ammo = +(+s.ammo).toFixed(3);
    // (15. des) granatene laget har igjen (spill/bakkekamp.js Lagkamp: s.granater) – før var beltet fullt igjen etter hver omlasting
    if (Number.isFinite(s.granater)) d.granater = Math.max(0, Math.round(s.granater));
    if (s.strid) d.strid = s.strid;   // stridsreglene og bevæpningen (spill/strid.js)
    if (s.fanger && s.fanger.n > 0) d.fanger = { n: s.fanger.n, side: s.fanger.side }; if (s.bakhold) d.bakhold = true; if (s.krig) d.krig = s.krig;   // spill/krig-visning.js
    // (18. nov) ordren i gang: målet for marsjen. Fiendens lag: siden, og for AI-lagene hva de holdt på med.
    if (s.sti && s.sti.length > 1) { const m = s.sti[s.sti.length - 1]; d.mål = [r1(m[0]), r1(m[1])]; }
    // (runde 13) en ordre som er gitt, men der ruta fortsatt planlegges (ordreMål), lagres også – før gikk den tapt ved omlasting
    else if (Array.isArray(s.ordreMål) && Number.isFinite(s.ordreMål[0]) && Number.isFinite(s.ordreMål[1])) d.mål = [r1(s.ordreMål[0]), r1(s.ordreMål[1])];
    if (s.side && s.side !== 'blå') { d.side = s.side; if (s.ai) d.ai = { hva: s.ai.hva || null, tekst: String(s.ai.tekst || '') }; if (s.slattUtMeldt) d.slåttUt = true; }
    return d;
  }
  // Setter laget slik det ble lagret. Laget står stille (ordren er ikke lagret), og sikten regnes på nytt.
  function brukLag(s, d) {
    s.x = tall(d.x, s.x); s.y = tall(d.y, s.y); s.sti = null; s.steg = null; s.seg = 0; s.prog = 0; s.timerIgjen = 0; s.siktSkitten = true;
    // (15. des) falt: true for dem som alt var falt da spillet ble lagret – ellers meldte folk-visning.js «… er falt. Ta farvel» på nytt
    // etter hver omlasting når spillet sto på pause lenger enn den stille stunden etter lasting
    if (Array.isArray(d.menn) && d.menn.length) s.menn = d.menn.filter(m => m && m.navn).map(m => ({ navn: String(m.navn), rolle: String(m.rolle || 'rifle'), hp: mellom(tall(m.hp, 1), 0, 1), loy: tall(m.loy, .8), ...(m.person && typeof m.person === 'object' ? { person: m.person } : {}), ...(typeof m.valgt === 'string' ? { valgt: m.valgt } : {}), ...(m.erf > 0 ? { erf: +m.erf } : {}), ...(tall(m.hp, 1) <= 0 ? { falt: true } : {}) }));
    if (d.fraFolk) s.fraFolk = true; if (d.utstyr && typeof d.utstyr === 'object') s.utstyr = d.utstyr; if (typeof d.formasjon === 'string') s.formasjon = d.formasjon; if (d.ombord) s.ombordNavn = String(d.ombord);
    s.leder = mellom(Math.round(tall(d.leder, 0)), 0, Math.max(0, s.menn.length - 1));
    if (d.ammo !== undefined) s.ammo = mellom(tall(d.ammo, 1), 0, 1); if (Number.isFinite(d.granater)) s.granater = mellom(Math.round(d.granater), 0, 12);
    if (d.radio) s.radio = d.radio; if (d.nedgravd) s.nedgravd = true;
    if (d.strid && typeof d.strid === 'object') { s.strid = d.strid; delete s.bevSatt; }
    if (Array.isArray(d.mål) && Number.isFinite(d.mål[0]) && Number.isFinite(d.mål[1])) s.målLagret = [d.mål[0], d.mål[1]]; else delete s.målLagret;
    if (d.ai && s.ai) { s.ai.hva = d.ai.hva || null; s.ai.tekst = String(d.ai.tekst || ''); s.ai.mål = null; }
    if (d.slåttUt) s.slattUtMeldt = true;
    if (d.fanger && d.fanger.n > 0) s.fanger = { n: Math.round(tall(d.fanger.n, 0)), side: String(d.fanger.side || 'rød') }; if (d.bakhold) s.bakhold = true; if (d.krig && typeof d.krig === 'object') s.krig = d.krig;
    return s;
  }
  // ---------- kjøretøyene ----------
  function pakkKj(k) {
    const p = plass(k) || [null, null];
    const d = { navn: k.navn, type: k.type, antall: k.antall, x: p[0] === null ? null : r1(p[0]), y: p[1] === null ? null : r1(p[1]), retning: +(+k.retning || 0).toFixed(3) };
    if (k.drivstoff !== undefined) d.drivstoff = +(+k.drivstoff).toFixed(4); if (k.forsyning) d.forsyning = r1(k.forsyning);
    // (22. nov) kjøreordren i gang: siste punkt på ruta (kolonner med oppdrag styres av sin egen modul og tas ikke med)
    const P = k.sti && !k.oppdrag && Array.isArray(k.sti.P) ? k.sti.P : null;
    if (P && P.length >= 2 && Number.isFinite(P[P.length - 2]) && Number.isFinite(P[P.length - 1])) d.mål = [r1(P[P.length - 2]), r1(P[P.length - 1])];
    return d;
  }
  // Kolonnen står der den var (oppdraget er ikke lagret). Hadde den en kjøreordre, står målet i k.målLagret til ruta planlegges på nytt.
  function brukKj(k, d) {
    k.x = tall(d.x, k.x); k.y = tall(d.y, k.y); k.retning = tall(d.retning, k.retning || 0); k.antall = mellom(Math.round(tall(d.antall, k.antall)), 0, 40);
    k.sti = null; k.oppdrag = null; k.framme = false;
    if (d.drivstoff !== undefined) k.drivstoff = mellom(tall(d.drivstoff, 1), 0, 1); if (d.forsyning) k.forsyning = Math.max(0, tall(d.forsyning, 0));
    if (Array.isArray(d.mål) && Number.isFinite(d.mål[0]) && Number.isFinite(d.mål[1])) k.målLagret = [d.mål[0], d.mål[1]]; else delete k.målLagret;
    return k;
  }
  // ---------- basene, minefeltene og dronene (22. nov) ----------
  // basen: { navn, kø: [{ type, igjen, total }] (sekunder byggetid), bygget }. Bare baser med noe i køen tas med.
  const navnOk = v => typeof v === 'string' && v.length > 0 && v.length <= 80, typeOk = v => typeof v === 'string' && /^[a-zæøåA-ZÆØÅ0-9_-]{1,40}$/.test(v);
  function pakkBase(b) { return { navn: b.navn, bygget: Math.max(0, Math.round(tall(b.bygget, 0))), kø: (b.kø || []).filter(j => j && typeOk(j.type)).map(j => ({ type: j.type, igjen: r1(Math.max(0, tall(j.igjen, 0))), total: r1(Math.max(0, tall(j.total, 0))) })) }; }
  function lesBase(d) { if (!d || !navnOk(d.navn) || !Array.isArray(d.kø)) return null;
    return { navn: d.navn, bygget: Math.max(0, Math.round(tall(d.bygget, 0))), kø: d.kø.filter(j => j && typeOk(j.type) && Number.isFinite(j.igjen)).map(j => ({ type: j.type, igjen: Math.max(0, +j.igjen), total: Math.max(+j.igjen, tall(j.total, j.igjen)) })) }; }
  // Legger køen tilbake på basen med samme navn. Gir antallet baser som fikk køen.
  function brukBaser(baser, lagret) { let n = 0; for (const d of lagret || []) { const b = (baser || []).find(q => q.navn === d.navn); if (!b) continue; b.kø = d.kø.map(j => ({ ...j })); b.bygget = d.bygget; n++; } return n; }
  // minefelt: { x, y, side, navn, ladninger } (spill/feltarbeid.js nyttMinefelt)
  const pakkMine = f => ({ navn: f.navn, x: r1(f.x), y: r1(f.y), side: f.side, ladninger: Math.max(0, Math.round(tall(f.ladninger, 0))) });
  const lesMine = d => (d && navnOk(d.navn) && Number.isFinite(d.x) && Number.isFinite(d.y) && typeOk(d.side) && d.ladninger > 0 ? { navn: d.navn, x: d.x, y: d.y, side: d.side, ladninger: Math.round(d.ladninger) } : null);
  // drone: { navn, x, y, mål: [x, y], igjen (sekunder), retning, fase } (spill/enheter.js nyDrone)
  const pakkDrone = q => ({ navn: q.navn, x: r1(q.x), y: r1(q.y), mål: [r1(q.mål[0]), r1(q.mål[1])], igjen: r1(Math.max(0, tall(q.igjen, 0))), retning: +(+q.retning || 0).toFixed(3), fase: q.fase === 'flyr' ? 'flyr' : 'over målet' });
  const lesDrone = d => (d && navnOk(d.navn) && Number.isFinite(d.x) && Number.isFinite(d.y) && Array.isArray(d.mål) && Number.isFinite(d.mål[0]) && Number.isFinite(d.mål[1]) && d.igjen > 0
    ? { navn: d.navn, x: d.x, y: d.y, mål: [d.mål[0], d.mål[1]], igjen: +d.igjen, retning: tall(d.retning, 0), fase: d.fase === 'flyr' ? 'flyr' : 'over målet' } : null);
  const liste = (v, les) => (Array.isArray(v) ? v.map(q => { try { return les(q); } catch (e) { return null; } }).filter(Boolean) : []);
  // ---------- det hele ----------
  // o: { tid, vær (tilstanden fra spill/vaer.js), lag: [egne lag], kjøretøy: [egne kjøretøy], leir: { x, y } }
  function pakk(o) {
    return { versjon: VERSJON, leir: o.leir ? { x: Math.round(o.leir.x), y: Math.round(o.leir.y) } : null, tid: Math.max(0, tall(o.tid, 0)),
      vær: o.vær ? JSON.parse(JSON.stringify(o.vær)) : null, lag: (o.lag || []).map(pakkLag), kjøretøy: (o.kjøretøy || []).map(pakkKj),
      // tettstedene som har en eier: [id, eier]; infrastrukturen som ikke er hel: nøklene («bru:123»); oljen på basen (tonn)
      tettsteder: o.tettsteder ? [...o.tettsteder].filter(([, t]) => t && t.eier).map(([id, t]) => [id, t.eier]) : [],
      infra: o.infra ? [...o.infra].filter(([, t]) => t && t.tilstand && t.tilstand !== 'hel').map(([k]) => k) : [],
      olje: o.olje === undefined || o.olje === null ? null : Math.max(0, r1(tall(o.olje, 0))),
      // (18. nov) fiendens lag, det fraksjonene husker ({ side: { sist, hatt: [id], leir } }) og stillingene deres
      fiender: (o.fiender || []).map(pakkLag), minne: pakkMinne(o.minne),
      stillinger: (o.stillinger || []).filter(q => q && Number.isFinite(q.x) && Number.isFinite(q.y)).map(q => ({ x: r1(q.x), y: r1(q.y), side: q.side, kjent: !!q.kjent })),
      // (22. nov, M0) tilstanden til verdens felles tilfeldighet (spill/tilfeldig.js), så rekka fortsetter likt etter omlasting
      rng: Number.isFinite(o.rng) ? o.rng >>> 0 : null,
      // (22. nov, R16-E) køen på basene, minefeltene og dronene
      baser: (o.baser || []).filter(b => b && navnOk(b.navn) && b.kø && b.kø.length).map(pakkBase),
      minefelt: (o.minefelt || []).filter(f => f && navnOk(f.navn) && Number.isFinite(f.x) && Number.isFinite(f.y) && f.ladninger > 0).map(pakkMine),
      droner: (o.droner || []).filter(q => q && navnOk(q.navn) && Number.isFinite(q.x) && Array.isArray(q.mål) && q.fase !== 'tom' && q.igjen > 0).map(pakkDrone) };
  }
  function pakkMinne(M) { if (!M) return null; const ut = {};
    for (const side of Object.keys(M)) { const m = M[side]; if (!m) continue; ut[side] = { leir: !!m.leir, hatt: [...(m.hatt || [])],
      sist: m.sist && Number.isFinite(m.sist.x) ? { x: r1(m.sist.x), y: r1(m.sist.y), navn: String(m.sist.navn || ''), styrke: tall(m.sist.styrke, 1), t: tall(m.sist.t, 0) } : null }; }
    return ut; }
  // Legger minnet tilbake i AI.minne (hatt er et Set der)
  function brukMinne(M, d) { if (!M || !d) return 0; let n = 0;
    for (const side of Object.keys(M)) { const q = d[side]; if (!q || typeof q !== 'object') continue; const m = M[side]; m.leir = !!q.leir; m.hatt = new Set(Array.isArray(q.hatt) ? q.hatt : []);
      m.sist = q.sist && Number.isFinite(q.sist.x) && Number.isFinite(q.sist.y) ? { x: q.sist.x, y: q.sist.y, navn: String(q.sist.navn || ''), styrke: tall(q.sist.styrke, 1), t: tall(q.sist.t, 0) } : null; n++; }
    return n; }
  // Leser lagringen. Ødelagt, ukjent versjon eller lagret for en annen leir (et annet spill) gir null.
  function fraJSON(t, leir) {
    try { const d = typeof t === 'string' ? JSON.parse(t) : t; if (!d || d.versjon !== VERSJON) return null;
      if (leir && (!d.leir || Math.round(leir.x) !== d.leir.x || Math.round(leir.y) !== d.leir.y)) return null;
      return { versjon: VERSJON, leir: d.leir || null, tid: Math.max(0, tall(d.tid, 0)), vær: d.vær && typeof d.vær === 'object' ? d.vær : null,
        lag: (Array.isArray(d.lag) ? d.lag : []).filter(q => q && q.navn).map((q, n) => plassVedLeir(q, d.leir || leir, n)).filter(Boolean),
        kjøretøy: (Array.isArray(d.kjøretøy) ? d.kjøretøy : []).filter(q => q && q.navn && q.type).map((q, n) => plassVedLeir(q, d.leir || leir, n + 7)).filter(Boolean),
        tettsteder: (Array.isArray(d.tettsteder) ? d.tettsteder : []).filter(q => Array.isArray(q) && q[0] !== undefined && q[0] !== null && typeof q[1] === 'string' && q[1]),
        infra: (Array.isArray(d.infra) ? d.infra : []).filter(k => typeof k === 'string' && /^[a-zæøå]+:.+/.test(k)),
        olje: Number.isFinite(d.olje) && d.olje >= 0 ? d.olje : null,
        fiender: (Array.isArray(d.fiender) ? d.fiender : []).filter(q => q && q.navn && typeof q.side === 'string' && q.side !== 'blå' && Number.isFinite(q.x) && Number.isFinite(q.y)),
        minne: d.minne && typeof d.minne === 'object' ? d.minne : null,
        stillinger: (Array.isArray(d.stillinger) ? d.stillinger : []).filter(q => q && Number.isFinite(q.x) && Number.isFinite(q.y) && typeof q.side === 'string'),
        // gamle lagringer uten feltet gir null (tilfeldigheten fortsetter da som den var)
        rng: Number.isFinite(d.rng) ? d.rng >>> 0 : null,
        // (22. nov) gamle lagringer uten feltene gir tomme lister
        baser: liste(d.baser, lesBase), minefelt: liste(d.minefelt, lesMine), droner: liste(d.droner, lesDrone) };
    } catch (e) { return null; }
  }
  // Legger det lagrede tilbake i listene. finnes: lista (lag eller kjøretøy) som allerede står i spillet; lagNy(d) lager det som mangler
  // (enheter bygget på basen etter spillstart) og gir null når det ikke går. Like navn brukes én gang hver. Gir antallet som ble satt.
  function settTilbake(lagret, finnes, bruk, lagNy) {
    const brukt = new Set(); let n = 0;
    for (const d of lagret) { let e = finnes.find(q => q.navn === d.navn && !brukt.has(q)); if (!e && lagNy) e = lagNy(d); if (!e) continue; brukt.add(e); bruk(e, d); n++; }
    return n;
  }
  // ---------- lagringsplasser og filer (runde 7, 20. nov natt: «Lagre og last», spill/lagringsmeny.js) ----------
  // En plass er et øyeblikksbilde av ALLE spillnøklene for siden (LagringSide.erSpill): { spill: 'Riksbrudd', type: 'lagring', versjon,
  // side, navn, laget (ms), info, nøkler: { 'riksbrudd-k1': tekst, … } }. Fila man laster ned, er det samme. Innstillingene følger ikke med.
  const LS = typeof module !== 'undefined' && module.exports ? require('./lagringsside') : rot.LagringSide;
  // Claudes forslag: en fil eller plass over 8 millioner tegn avvises (localStorage har som regel 5–10 MB for hele siden)
  const PLASS = { versjon: 1, maksTegn: 8e6, navnMaks: 40 };
  const SIDENAVN = { dovre: 'Dovre (/dovre-fliser)', norge: 'Norge (/norge)', rogaland: 'Rogaland (/rogaland)' };
  const tekst2 = (v, n) => String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
  // det menyen viser om et spill: fraksjon, karakter, dag og klokke (som klokka i spillet: tid 0 = dag 1 kl. 06:00), kassa, leiren
  function plassInfo(n) {
    const ut = { fraksjon: '', karakter: '', dag: 1, klokke: '06:00', penger: null, leir: null, tid: 0 }; if (!n) return ut;
    try { const S = JSON.parse(n['riksbrudd-k1']); if (S) { ut.fraksjon = tekst2(S.fraksjon && S.fraksjon.navn, 40); ut.karakter = tekst2(S.karakter && S.karakter.navn, 30);
      ut.penger = Number.isFinite(S.penger) ? Math.round(S.penger) : null; ut.leir = S.leir && Number.isFinite(S.leir.x) && Number.isFinite(S.leir.y) ? { x: Math.round(S.leir.x), y: Math.round(S.leir.y) } : null; } } catch (e) { /* uten k1 */ }
    try { const V = JSON.parse(n['riksbrudd-verden']); if (V && Number.isFinite(V.tid)) ut.tid = Math.max(0, V.tid); } catch (e) { /* uten verden */ }
    const h = 6 + ut.tid / 60; ut.dag = Math.floor(h / 24) + 1; ut.klokke = String(Math.floor(h % 24)).padStart(2, '0') + ':' + String(Math.floor(h % 1 * 60)).padStart(2, '0');
    return ut;
  }
  // nøkler: { navn: tekst } (bare spillnøklene). o: { side, navn, nå }
  function pakkPlass(nøkler, o = {}) {
    const n = {}; for (const [k, v] of Object.entries(nøkler || {})) if (typeof v === 'string' && LS.erSpill(k, v)) n[k] = v;
    const info = plassInfo(n), navn = tekst2(o.navn, PLASS.navnMaks) || standardNavn(info);
    return { spill: 'Riksbrudd', type: 'lagring', versjon: PLASS.versjon, side: o.side || 'dovre', navn, laget: Math.round(o.nå || 0), info, nøkler: n };
  }
  const standardNavn = info => (info.fraksjon ? `${info.fraksjon}, dag ${info.dag}` : `Dag ${info.dag}`);
  // Leser en plass eller en fil. side: siden den skal lastes på. Gir { d } eller { feil: tekst, side? }
  function lesPlass(t, side) {
    if (typeof t === 'string' && t.length > PLASS.maksTegn) return { feil: 'Fila er for stor til å være et lagret spill.' };
    let d = null; try { d = typeof t === 'string' ? JSON.parse(t) : t; } catch (e) { return { feil: 'Fila er ikke et lagret spill (kan ikke leses).' }; }
    if (!d || typeof d !== 'object' || d.spill !== 'Riksbrudd' || d.type !== 'lagring') return { feil: 'Fila er ikke et lagret spill fra Riksbrudd.' };
    if (d.versjon !== PLASS.versjon) return { feil: 'Fila er fra en annen utgave av spillet og kan ikke leses.' };
    if (!d.nøkler || typeof d.nøkler !== 'object') return { feil: 'Fila mangler selve spillet.' };
    const n = {}; for (const [k, v] of Object.entries(d.nøkler)) { if (typeof v !== 'string' || !LS.erSpill(k, v)) return { feil: 'Fila har noe som ikke hører til et spill (' + tekst2(k, 40) + ').' }; n[k] = v; }
    // (G0, 28. nov) et spill lagret med en nyere utgave av spillet kan ikke leses riktig av denne (versjonsmerket i nøklene)
    if (LS && LS.versjonAv && LS.versjonAv(n[LS.VERSJON_NØKKEL]) > LS.VERSJON) return { feil: 'Fila er laget med en nyere utgave av spillet. Last siden på nytt (Ctrl+F5 eller dra ned på telefonen) og prøv igjen.' };
    const S = (() => { try { return JSON.parse(n['riksbrudd-k1']); } catch (e) { return null; } })();
    if (!S || !S.ferdig || !S.leir || !Number.isFinite(S.leir.x) || !Number.isFinite(S.leir.y)) return { feil: 'Fila har ikke et ferdig satt opp spill (leiren mangler).' };
    const fra = Object.prototype.hasOwnProperty.call(SIDENAVN, d.side) ? d.side : 'dovre';
    if (side && fra !== side) return { feil: `Spillet er lagret på ${SIDENAVN[fra]}. Åpne den siden og hent det der.`, side: fra };
    const info = plassInfo(n);
    return { d: { spill: 'Riksbrudd', type: 'lagring', versjon: PLASS.versjon, side: fra, navn: tekst2(d.navn, PLASS.navnMaks) || standardNavn(info), laget: Number.isFinite(d.laget) ? d.laget : 0, info, nøkler: n } };
  }
  // Hva som skal skje når plassen lastes inn: nå = spillnøklene på siden nå ({ navn: tekst }). Alt fra før tas bort (også det plassen
  // ikke har – det hører til spillet som byttes ut), så settes plassens nøkler.
  function byttPlan(nå, plass) {
    const sett = Object.entries(plass.nøkler || {}), har = new Set(sett.map(([k]) => k));
    return { fjern: Object.keys(nå || {}).filter(k => !har.has(k)), sett };
  }
  const tilFil = plass => JSON.stringify(plass);
  // filnavn: riksbrudd-<fraksjon>-dag-3-2026-11-20.json (bare a–z, 0–9 og bindestrek)
  function filnavn(plass, dato) {
    const ren = s => String(s || '').toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
    const d = dato instanceof Date ? dato : new Date(plass && plass.laget || 0);
    return ['riksbrudd', ren(plass && plass.info && plass.info.fraksjon) || 'spill', 'dag', plass && plass.info ? plass.info.dag : 1, d.toISOString().slice(0, 10)].join('-') + '.json';
  }
  const Plass = { REGLER: PLASS, SIDENAVN, info: plassInfo, pakk: pakkPlass, les: lesPlass, byttPlan, tilFil, filnavn, standardNavn };
  const api = { VERSJON, pakk, fraJSON, pakkLag, brukLag, pakkKj, brukKj, settTilbake, pakkMinne, brukMinne, brukBaser, Plass };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  // (G0, 28. nov) spill/lagringsside.js har alt laget Lagring.omgjør – resten legges til
  rot.Lagring = Object.assign(rot.Lagring || {}, api);
  if (typeof document === 'undefined' || typeof KROKER === 'undefined') return;

  // ---------- visningen: kobler lagringen på spillet ----------
  const NØKKEL = 'riksbrudd-verden';
  const spill = () => rot.OppstartSpill && OppstartSpill.tilstand();
  // et lagret spill fantes da siden ble lastet: da leses verden inn igjen ved første «riksbrudd-spill» (ikke når et nytt spill settes opp)
  let fortsetter = !!spill(), aktiv = false, sist = 0, av = false;
  // (runde 7) når verden sist ble lagret, og når det sist feilet (Date.now()) – lagringsmenyen viser «Lagret 12:04»
  let sistOk = 0, sistFeil = 0;
  const egneLag = () => ENHETER.filter(s => s.side === 'blå' && !s.ai && !s.karakter && !s.leirvakt);   // leirvakta (spill/forsvar.js) finnes bare mens angrepet varer
  const egneKj = () => (rot.KJORETOY || []).filter(k => k.side === 'blå');
  // (18. nov) fiendens lag: motstandernes AI-lag og patruljen. Røverne i et angrep og sivile vern lagres ikke.
  // (flerspiller) de andre spillernes lag (s.spøkelse, spill/spillere.js) lagres aldri
  const fiendeLag = () => ENHETER.filter(s => s.side !== 'blå' && !s.spøkelse && !s.raid && !s.leirvakt && !s.vern && !s.post && Array.isArray(s.menn));
  let lagretFiender = null;
  function brukFiender(d) {
    if (!d) return 0;
    const n = settTilbake(d.fiender, fiendeLag(), brukLag, q => { let s = null;
      if (q.ai && rot.AI && AI.nytt && AI.sider.includes(q.side)) { s = AI.nytt(q.side, q.x, q.y); s.navn = q.navn; }
      else if (!q.ai) { s = nyttLag(q.navn, q.x, q.y, q.side); ENHETER.push(s); }
      return s; });
    if (rot.AI && AI.minne) brukMinne(AI.minne, d.minne);
    if (rot.STILLINGER && d.stillinger.length) { STILLINGER.length = 0; for (const q of d.stillinger) STILLINGER.push({ x: q.x, y: q.y, side: q.side, kjent: !!q.kjent }); }
    skitten = true; return n;
  }
  // motstanderne flyttes til leiren når spillet starter (AI.flytt, spill/fraksjoner-visning.js) – det lagrede legges inn etterpå
  if (rot.AI && AI.flytt) { const flytt = AI.flytt; AI.flytt = async function (...a) { const r = await flytt.apply(this, a); if (lagretFiender) { try { brukFiender(lagretFiender); } catch (e) { console.error(e); } } return r; }; }
  // marsjordrene som var i gang: planlegg på nytt (kartet må være lastet; prøver igjen litt senere når ruta ikke finnes ennå)
  function fortsettOrdre() { for (const s of ENHETER) { if (!s.målLagret || s.side !== 'blå') continue; const m = s.målLagret; delete s.målLagret;
    if (levende(s) && Math.hypot(m[0] - s.x, m[1] - s.y) > 30) ordre(s, m[0], m[1], true).catch(() => {}); }
    // (22. nov) kjøreordrene: kolonnen planlegger ruta på nytt (vegnettet lastes ved første ordre)
    for (const k of egneKj()) { if (!k.målLagret) continue; const m = k.målLagret; delete k.målLagret;
      if (k.antall > 0 && !k.oppdrag && Math.hypot(m[0] - k.x, m[1] - k.y) > 30 && typeof rot.kjørTil === 'function') { try { const p = rot.kjørTil(k, m[0], m[1]); if (p && p.catch) p.catch(() => {}); } catch (e) { /* prøves ikke igjen */ } } } }
  function lagre() {
    if (window.NETT && NETT.gjest) return;   // en gjest i en delt verden skal ikke skrive over sitt eget spill
    const S = spill(); if (!aktiv || av || !S || !S.leir) return false;
    try { localStorage.setItem(NØKKEL, JSON.stringify(pakk({ tid, vær: rot.VaerSpill ? VaerSpill.S : null, lag: egneLag(), kjøretøy: egneKj(), leir: S.leir,
      tettsteder: rot.TETTSTEDER || null, infra: rot.INFRA_TILSTAND || null, olje: rot.OLJE && OLJE.BASER[0] ? OLJE.BASER[0].beholdning : null,
      fiender: fiendeLag(), minne: rot.AI && AI.minne ? AI.minne : null, stillinger: rot.STILLINGER || [], rng: rot.Tilfeldig ? Tilfeldig.lagre() : null,
      baser: rot.OLJE && OLJE.BASER ? OLJE.BASER : [], minefelt: rot.MINEFELT || [], droner: rot.DRONER || [] }))); lagreDeg(S.leir); sistOk = Date.now(); return true; } catch (e) { sistFeil = Date.now(); return false; }
  }
  // (15. des) KARAKTERENS PLASS: karakterlaget lagres ikke med lagene (kontrollrommet setter det inn ved leiren hver gang siden lastes),
  // så den som hadde gått to kilometer til et hus i kartet, sto hjemme i leiren igjen etter en omlasting. Plassen skrives i en egen
  // liten nøkkel («riksbrudd-deg», per leir) og settes tilbake i les() – ikke lenger unna enn DEG_MAKS fra leiren.
  const DEG_NØKKEL = 'riksbrudd-deg', DEG_MAKS = 60000, degLag = () => ENHETER.find(s => s.side === 'blå' && s.karakter && !s.spøkelse);
  // (20. des) også ammunisjonen, granatene og helsa som soldat (hp, og når en såret er på beina igjen): en omlasting ga full
  // ammunisjon og frisk karakter midt i en kamp
  function degData(s, L) { const m = s.menn && s.menn[0], d = { leir: Math.round(L.x) + ',' + Math.round(L.y), x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10 };
    if (Number.isFinite(+s.ammo)) d.ammo = +(+s.ammo).toFixed(3); if (Number.isFinite(s.granater)) d.granater = s.granater;
    if (m && Number.isFinite(m.hp)) { d.hp = +(+m.hp).toFixed(3); if (Number.isFinite(m.sykTil)) d.sykTil = Math.round(m.sykTil); }
    return d; }
  function brukDeg(s, d) { s.x = d.x; s.y = d.y; s.sti = null; s.siktSkitten = true;
    if (Number.isFinite(d.ammo)) s.ammo = Math.max(0, Math.min(1, d.ammo)); if (Number.isFinite(d.granater)) s.granater = Math.max(0, Math.min(12, Math.round(d.granater)));
    const m = s.menn && s.menn[0]; if (m && Number.isFinite(d.hp) && d.hp > 0) { m.hp = Math.min(1, d.hp); if (Number.isFinite(d.sykTil)) m.sykTil = d.sykTil; } }
  function lagreDeg(L) { const s = degLag(); if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.y)) return; try { localStorage.setItem(DEG_NØKKEL, JSON.stringify(degData(s, L))); } catch (e) { /* fullt eller sperret */ } }
  function lesDeg(L) { const s = degLag(); if (!s) return false; let d = null; try { d = JSON.parse(localStorage.getItem(DEG_NØKKEL) || 'null'); } catch (e) { d = null; }
    if (!d || d.leir !== Math.round(L.x) + ',' + Math.round(L.y) || !Number.isFinite(d.x) || !Number.isFinite(d.y) || Math.hypot(d.x - L.x, d.y - L.y) > DEG_MAKS) return false;
    brukDeg(s, d); return true; }
  function les() {
    const S = spill(); if (!S || !S.leir) return false; let d = null;
    try { d = fraJSON(localStorage.getItem(NØKKEL), S.leir); } catch (e) { d = null; }
    if (!d) return false;
    // (runde 13) klokka går aldri tilbake: den lille klokkenøkkelen skrives oftere enn verden og kan være litt nyere
    tid = Math.max(d.tid, klokkeLest(S.leir));
    if (d.vær && rot.VaerSpill) { Object.assign(VaerSpill.S, d.vær); VaerSpill.straks(); }
    if (d.rng !== null && rot.Tilfeldig) Tilfeldig.les(d.rng);
    try { lesDeg(S.leir); } catch (e) { /* uten karakter */ }
    settTilbake(d.lag, egneLag(), brukLag, q => { const s = q.ingeniør && rot.nyttIngeniørlag ? nyttIngeniørlag(q.navn, q.x, q.y) : nyttLag(q.navn, q.x, q.y, 'blå', !!q.speider); if (!ENHETER.includes(s)) ENHETER.push(s); return s; });
    settTilbake(d.kjøretøy, egneKj(), brukKj, q => { if (!rot.Kjoretoy || !Kjoretoy.TYPER[q.type] || !(q.antall >= 1)) return null;
      try { const k = Kjoretoy.ny({ navn: q.navn, type: q.type, antall: Math.min(40, Math.round(q.antall)), x: q.x, y: q.y, retning: q.retning || 0 }); KJORETOY.push(k); return k; } catch (e) { return null; } });
    // tettstedene, den ødelagte infrastrukturen og oljen
    if (rot.TETTSTEDER) for (const [id, eier] of d.tettsteder) TETTSTEDER.set(id, { eier, inntar: null });
    if (rot.INFRA_TILSTAND) for (const k of d.infra) INFRA_TILSTAND.set(k, { tilstand: 'sprengt' });
    if (d.olje !== null && rot.OLJE && OLJE.BASER[0]) OLJE.BASER[0].beholdning = d.olje;
    // (22. nov) køen på basene, minefeltene og dronene (listene byttes ut på stedet – modulene holder på samme liste)
    if (rot.OLJE && OLJE.BASER) brukBaser(OLJE.BASER, d.baser);
    if (Array.isArray(rot.MINEFELT)) { MINEFELT.length = 0; for (const f of d.minefelt) MINEFELT.push({ ...f }); }
    if (Array.isArray(rot.DRONER)) { DRONER.length = 0; for (const q of d.droner) DRONER.push({ ...q, mål: q.mål.slice() }); }
    // (18. nov) fiendens lag, minnet og stillingene – og egne marsjordre som var i gang
    lagretFiender = d; try { brukFiender(d); } catch (e) { console.error(e); }
    setTimeout(fortsettOrdre, 1500);
    skitten = true; return true;
  }
  // etter K1 (og etter at kontrollrommet har satt inn karakteren): les verden inn én gang, og lagre fra da av
  // (runde 13) et nytt spill (ingen lagret spill da siden ble lastet): den gamle klokkenøkkelen tas bort – en ny leir på samme sted
  // skulle ellers fått klokka fra det forrige spillet
  const varLagret = fortsetter;
  window.addEventListener('riksbrudd-spill', () => setTimeout(() => { if (fortsetter) { fortsetter = false; les(); } else if (!varLagret) { try { localStorage.removeItem('riksbrudd-klokke'); } catch (e) { /* sperret */ } } aktiv = true; lagre(); }, 0));
  // lagres hvert femte sekund mens spillet går, og når siden skjules eller lukkes.
  // (runde 6, kritikken: «omlasting mister spilltid: 14:19 → 13:59 og 10:57 → 10:45») Ved 600× gikk det 50 spillminutter mellom hver
  // lagring. Nå lagres det oftere jo fortere tiden går: høyst LAGRE.spillMin spillminutter mellom hver gang, men aldri oftere enn hvert
  // LAGRE.minMs millisekund (ved 600×: hvert halve sekund = 5 spillminutter). Også ved beforeunload. Claudes forslag.
  const LAGRE = { maksMs: 5000, minMs: 500, spillMin: 2 };
  KROKER.sim.push(() => { const nå = performance.now(), t = typeof tempo !== 'undefined' && tempo > 0 ? tempo : 1, hver = Math.max(LAGRE.minMs, Math.min(LAGRE.maksMs, LAGRE.spillMin * 60000 / t));
    if (nå - sist < hver) return; sist = nå; lagre(); });
  window.addEventListener('pagehide', () => lagre()); window.addEventListener('beforeunload', () => lagre());
  // ---------- RUNDE 13 (kritiker H: «ordre før omlasting går tapt», «klokka gikk tilbake 15:54 → 15:52 og 06:00 → 05:59») ----------
  // 1. Ordren lagres straks: ordre() merker målet mens ruta planlegges (s.ordreMål) og lagrer verden når den er gitt og når ruta er klar.
  // 2. Hvert trykk på en knapp (kort, møter, paneler) og hver tast lagrer verden like etterpå (LAGRE.straksMs, slått sammen).
  // 3. Mens spillet står på pause (morgenmøtet, et kort) går ikke KROKER.sim – da lagres det hvert sekund når klokka har flyttet seg.
  // 4. Klokka skrives i en egen liten nøkkel («riksbrudd-klokke») høyst hvert LAGRE.klokkeMs millisekund; les() tar den nyeste.
  //    Tallene er Claudes forslag. (Lukkes nettleseren hardt midt i 600×, kan noen få spillminutter fortsatt gå tapt.)
  Object.assign(LAGRE, { straksMs: 120, klokkeMs: 250, pauseMs: 1000 });
  const KLOKKE = 'riksbrudd-klokke', lk = l => Math.round(l.x) + ',' + Math.round(l.y);
  function klokkeLest(leir) { try { const k = JSON.parse(localStorage.getItem(KLOKKE)); return k && k.leir === lk(leir) && Number.isFinite(k.tid) ? Math.max(0, k.tid) : 0; } catch (e) { return 0; } }
  let sistKlokke = 0, sistKlokkeTid = -1, straks = 0, sistLagretTid = -1;
  function skrivKlokke() { const S = spill(); if (!aktiv || av || !S || !S.leir || tid === sistKlokkeTid) return; sistKlokkeTid = tid;
    try { localStorage.setItem(KLOKKE, JSON.stringify({ leir: lk(S.leir), tid })); } catch (e) { /* fullt eller sperret */ } }
  const lagre0 = lagre;
  lagre = function () { const ok = lagre0(); if (ok) { sistLagretTid = tid; skrivKlokke(); } return ok; };
  function lagreStraks() { clearTimeout(straks); straks = setTimeout(() => { straks = 0; lagre(); }, LAGRE.straksMs); }
  // (ut12-hakk2d) sistSim: når KROKER.sim sist gikk. Pauselagringen under gjelder bare når simuleringen står – før lagret den hele verden
  // hvert sekund også mens spillet gikk (klokka flytter seg jo da hele tiden), uansett de 5 sekundene over.
  let sistSim = 0;
  KROKER.sim.push(() => { const nå = performance.now(); sistSim = nå; if (nå - sistKlokke >= LAGRE.klokkeMs) { sistKlokke = nå; skrivKlokke(); } });
  setInterval(() => { if (aktiv && !av && tid !== sistLagretTid && performance.now() - sistSim > LAGRE.pauseMs * 1.5) lagre(); }, LAGRE.pauseMs);
  document.addEventListener('click', e => { if (aktiv && e.target && e.target.closest && e.target.closest('button, [role="button"], a, label, input, select')) lagreStraks(); });
  document.addEventListener('change', () => { if (aktiv) lagreStraks(); });
  document.addEventListener('keydown', e => { if (aktiv && !e.repeat) lagreStraks(); });
  if (typeof rot.ordre === 'function' && !rot.ordre.lagring) { const før = rot.ordre;
    const ny = function (s, X, Y) { if (s && s.side === 'blå' && Number.isFinite(X) && Number.isFinite(Y)) s.ordreMål = [X, Y];
      let p; try { p = før.apply(this, arguments); } finally { lagreStraks(); }
      return Promise.resolve(p).finally(() => { if (s && s.ordreMål && s.ordreMål[0] === X && s.ordreMål[1] === Y) delete s.ordreMål; lagreStraks(); }); };
    ny.lagring = true; ny.flyt = !!før.flyt; rot.ordre = ny; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') lagre(); });
  rot.LagringSpill = { NØKKEL, KLOKKE, LAGRE, nyttSpill: () => !varLagret, lagre: () => lagre(), lagreStraks, klokkeLest, les, brukFiender, fortsettOrdre, fiendeLag, av(v = true) { av = v; }, aktiv: () => aktiv && !av, sist: () => ({ ok: sistOk, feil: sistFeil }) };
})(typeof globalThis !== 'undefined' ? globalThis : this);
