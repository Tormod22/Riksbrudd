/*
 * DE ANDRE SPILLERNE (F1 «strid», 30. nov – docs/plan-flerspiller.md kapittel 9.1). Hver spiller regner sin egen leir i sin egen
 * nettleser; de andre spillerne vises hos deg som «spøkelser»: egne sider 'sp:<id>' i ENHETER (s.spøkelse = true, s.spiller = id,
 * s.nid = eierens nid), kjøretøy og leirbygg i spillerens farge. Bare eieren regner dem: her glir de bare mot siste posisjon.
 *
 * Øverst: reglene uten DOM (virker i Node, test pipeline/fliser/test_spillere.js): fiende-tabellen, fargene, pakking av eget utsnitt,
 * menn fra et utsnitt og glidingen. Nederst: visningen i nettleseren (window.Spillere, grensesnitt 1 i FS-BRIEF):
 *   Spillere.sett(id, info, utsnitt)  info = { navn, selskap, farge, på, forhold: 'fred'|'krig'|'allianse' }
 *   Spillere.fjern(id), Spillere.alle() -> [{ id, navn, farge, på, forhold }]
 *   Spillere.fiende(a, b)             to lag eller sider
 *   Spillere.utsnitt()                eget utsnitt (kap. 9.3)
 *   Spillere.påSkade(fn)              fn({ til, mål: { lag: nid } | { bygg: id } | { kj: nid }, treff, fra }) når egen ild treffer en annen spiller
 *   Spillere.brukSkade(m)             en innkommende skade-melding: eget lag, kjøretøy eller bygg tar skaden
 *   Spillere.farge(side, k)           brukes av sidefarge() i index.html for 'sp:x'
 * Spøkelsene flyttes ikke av marsjen (ingen s.sti), får ingen ordre (ordre() og KROKER.kanOrdre), lagres ikke (lagring.js), skyter ikke
 * hos deg og tar ingen skade hos deg (simulering.js sender treffet til påSkade).
 *
 * F2a «strid» (3. des – kapittel 9.5):
 *   – de andres kjøretøy er mål i krig: Spillere.kjMål(a, maks) -> { kj, avstand } (brukes av motKjøretøy i enheter-visning.js) og
 *     Spillere.treffKj(a, kj, treff) som sender påSkade({ til, mål: { kj: nid }, treff, fra }); hos eieren skader brukSkade kjøretøyet
 *     med window.skadKjoretoy. Kjøretøyene ligger i spillerens egen liste (p.kj) – aldri i KJORETOY. Utsnittet har antall og hp for
 *     kjøretøyene; fordi tjenerens sjekkUtsnitt bare slipper nid, type, x, y, mål og r, ligger tallene også i r (kjKode).
 *     (7. des) Stridsvognkanonen skyter også på dem når den ikke ser noe lag: Spillere.kjFiender(a) gir kjøretøyene til dem du er i krig med.
 *   – flagg: info.flagg tegnes med Oppstart.tegnFlagg ved leirmerket i 2D og på en flaggstang i 3D (Spillere.flaggBilde(id)).
 *   – krigslinja øverst (#krigslinje): «Krig med X om 12 min» / «I krig med X» (NettSelskap.varsler() når den finnes, ellers egen
 *     reserve fra NettSelskap.dipl) – skrives bare når teksten endres. Trykk åpner diplomatiet.
 *   – blir du beskutt: merke i kartet (Spillere.beskutt()) og ÉN samlet melding per motstander; «X fra Y er slått ut» når din ild
 *     slo ut et lag, «…: et kjøretøy er ødelagt» når kolonnen mister et kjøretøy.
 *   – trykk på de andres kjøretøy, leir eller bygg (2D og 3D): panelet med selskap, forhold, pålogget/borte og «Diplomati»
 *     (Spillere.trykk(X, Y, r), Spillere.visTing(id, hva)); spøkelseslag får samme knapp i lagpanelet (Spillere.lagKnapper).
 *   – bygg i andres leir: skadde bygg får helsestolpe og farget kant, ødelagte står som ruin en stund (p.leir.ruiner).
 *   – i 3D tegnes de andres kjøretøy med de vanlige modellene (Spillere.kj3d() leses av kjøretøy3d i index.html).
 */
(function (rot) {
  'use strict';

  // Claudes forslag (alle tallene)
  const REGLER = {
    // lagene glir mot ny posisjon på 0,6 s (utsnittene kommer to ganger i sekundet)
    glidMs: 600,
    // lengre hopp enn dette er ikke gliding, men en ny plass (lastet på nytt, kjørt med 600× hos eieren)
    hoppM: 2500,
    // farge når spilleren ikke er pålogget («borte»)
    borte: '#8a8a82',
    // skade på et bygg per treff (andel av helsa)
    byggPerTreff: .02,
    // egne lag innen så mange meter fra et bygg i leiren til en spiller du er i krig med, skader bygget som fiender i egen leir (8 % per spilltime)
    herjM: 120, herjPerTime: .08,
    // artillerisalve: bygg innen så mange meter fra nedslaget får treff
    salveM: 60,
    // høyst så mange ting fra én spiller (et utsnitt som er større, kuttes)
    maksLag: 60, maksKj: 40, maksBygg: 400,
    // tjeneren godtar 1–20 treff per skade-melding (spill/flerspiller.js) – flere treff sendes som flere meldinger
    maksTreff: 20,
    // «Lag X ble beskutt av …» meldes høyst hvert 20. sekund per lag
    meldSek: 20,
    // F2a (3. des): egne lag skyter på de andre spillernes kjøretøy innen så mange meter (som mot Ravnsunds kjøretøy i enheter-visning.js)
    kjRekkevidde: 600,
    // et artillerinedslag innen salveM fra et kjøretøy teller som så mange håndvåpentreff per salvetreff (eieren regner med håndvåpenregelen)
    artKjFaktor: 5,
    // «Du blir beskutt av …: …» samles i én melding: første melding etter så mange ms, og så høyst én per meldSek per motstander
    samleMs: 1500,
    // merket i kartet der du blir beskutt, står så mange sekunder
    merkeSek: 6,
    // «Lag X fra … er slått ut» meldes når laget blir slått ut innen så mange sekunder etter at din ild traff det
    egenIldSek: 90,
    // et ødelagt bygg i en annen spillers leir vises som ruin i kartet i så mange sekunder
    ruinSek: 600,
    // et lag er slått ut når så mange er ute av kamp (Terreng.UTE_AV_KAMP)
    uteAvKamp: 6,
    // flagget ved leirmerket i 2D (punkter) og på stanga i 3D (meter: stangas høyde, dukens bredde og høyde)
    flagg2d: [24, 16], flagg3d: [8, 1.8, 1.2],
    // menn i et spøkelseslag (rollene som i nyttLag)
    roller: ['lagfører', 'nestlagfører', 'skarpskytter', 'sanitet', 'radio', 'maskingevær', 'maskingevær', 'rifle', 'rifle', 'rifle', 'rifle', 'rifle']
  };
  const FORHOLD = { fred: 'fred', krig: 'krig', allianse: 'allianse' };

  const erSp = side => typeof side === 'string' && side.slice(0, 3) === 'sp:';
  const sideAv = x => (x == null ? null : typeof x === 'string' ? x : x.side || null);
  const idAv = side => (erSp(side) ? side.slice(3) : null);

  // To lag eller sider er fiender: blå/rød/grønn som før (ulike sider); en annen spiller (sp:x) mot deg (blå) bare ved krig og når
  // spilleren er pålogget (borte = vernet); mot Ravnsund og Mosevakt (rød/grønn) og mot andre spillere aldri – de er ikke dine.
  // forholdAv(id) -> 'fred'|'krig'|'allianse' (ukjent = fred), påAv(id) -> false når spilleren er borte
  function fiende(a, b, forholdAv, påAv) {
    const A = sideAv(a), B = sideAv(b); if (!A || !B || A === B) return false;
    const sa = erSp(A), sb = erSp(B); if (!sa && !sb) return true;
    if (sa && sb) return false;
    const sp = sa ? A : B, annen = sa ? B : A; if (annen !== 'blå') return false;
    const id = idAv(sp); if (påAv && påAv(id) === false) return false;
    return (forholdAv ? forholdAv(id) : 'fred') === 'krig';
  }
  // allierte ses gjennom tåka
  const sesAlltid = (forhold) => forhold === 'allianse';

  // Farger: info.farge er den lyse fargen (figurene); den mørke (merkene) og stien avledes. Borte = grått.
  function hex(f) { const m = /^#?([0-9a-f]{6})$/i.exec(String(f || '').trim()); if (m) return parseInt(m[1], 16);
    const k = /^#?([0-9a-f]{3})$/i.exec(String(f || '').trim()); if (!k) return null; const [r, g, b] = k[1].split('').map(c => parseInt(c + c, 16)); return (r << 16) | (g << 8) | b; }
  const tilHex = v => '#' + (v & 0xffffff).toString(16).padStart(6, '0');
  function farger(farge, på = true) {
    let v = hex(på === false ? REGLER.borte : farge); if (v === null) v = hex('#c9a24a');
    const r = v >> 16, g = (v >> 8) & 255, b = v & 255, mørk = k => Math.round(k * .7), lys = k => Math.round(k + (255 - k) * .25);
    const tekst = k => Math.round(k + (255 - k) * .55);
    return { farge: tilHex((mørk(r) << 16) | (mørk(g) << 8) | mørk(b)), lys: tilHex(v), sti: `rgba(${lys(r)},${lys(g)},${lys(b)},.9)`, tekst: tilHex((tekst(r) << 16) | (tekst(g) << 8) | tekst(b)) };
  }

  const rundt = v => Math.round(Number(v) || 0);
  const mål = s => (s && Array.isArray(s.sti) && s.sti.length ? [rundt(s.sti[s.sti.length - 1][0]), rundt(s.sti[s.sti.length - 1][1])] : null);
  // Eget utsnitt (kap. 9.3), kompakt: hele meter, hp med én desimal. lag: egne lag, kj: egne kjøretøy, leir: { x, y } og L (Leir-tilstanden),
  // nid(ting, liste) gir ting en nid (Kommando.nid i siden). BYGG = Leir.BYGG (linjer – gjerder – tas ikke med).
  function pakkUtsnitt(lag, kj, leir, L, nid, BYGG) {
    const ut = { lag: [], kjøretøy: [], leir: null };
    // (tjenerens Flerspiller.sjekkUtsnitt avviser hele utsnittet når én ting mangler nid eller sted – slike hoppes over her)
    const okNid = v => (typeof v === 'string' && v.length > 0 && v.length <= 40) || (Number.isFinite(v) && v >= 0), okXY = t => Number.isFinite(+t.x) && Number.isFinite(+t.y);
    for (const s of lag || []) { if (!s || s.spøkelse || !Array.isArray(s.menn) || !okXY(s)) continue; const lev = s.menn.filter(q => q.hp > 0), n = nid ? nid(s, lag) : s.nid; if (!okNid(n)) continue;
      const o = { nid: n, navn: String(s.navn || 'Lag').slice(0, 40), x: rundt(s.x), y: rundt(s.y), mål: mål(s), menn: lev.length,
        hp: Math.round(lev.reduce((n, q) => n + Math.min(1, q.hp), 0) * 10) / 10 };
      const type = s.karakter ? 'karakter' : s.ingeniør ? 'ingeniør' : s.speider ? 'speider' : null; if (type) o.type = type;
      ut.lag.push(o); if (ut.lag.length >= REGLER.maksLag) break; }
    for (const k of kj || []) { if (!k || k.spøkelse || !okXY(k)) continue; const n = nid ? nid(k, kj) : k.nid; if (!okNid(n)) continue; const ant = Math.max(1, Math.round(k.antall == null ? 1 : k.antall)), sk = Math.max(0, Math.min(.99, Number(k.skade) || 0));
      // antall og helse (hp = 1 − skaden på det fremste kjøretøyet). Tjenerens sjekkUtsnitt slipper i dag bare nid, type, x, y, mål og r:
      // derfor ligger de to tallene også i r (kjKode) – mottakeren leser antall/hp når de finnes, ellers r.
      ut.kjøretøy.push({ nid: n, type: k.type, x: rundt(k.x), y: rundt(k.y), mål: mål(k), antall: ant, hp: Math.round((1 - sk) * 100) / 100, r: kjKode(ant, sk) });
      if (ut.kjøretøy.length >= REGLER.maksKj) break; }
    if (leir && Number.isFinite(leir.x)) { ut.leir = { x: rundt(leir.x), y: rundt(leir.y), bygg: [] };
      for (const b of (L && L.bygg) || []) { const B = BYGG && BYGG[b.type]; if (B && B.linje) continue; if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !okNid(b.id)) continue;
        ut.leir.bygg.push({ id: b.id, type: b.type, x: rundt(b.x), y: rundt(b.y), ret: Math.round((b.ret || 0) * 100) / 100, nivå: b.nivå || 1, hp: Math.round((b.hp == null ? 1 : b.hp) * 100) / 100 });
        if (ut.leir.bygg.length >= REGLER.maksBygg) break; } }
    return ut;
  }

  // Kjøretøyets antall og skade i ett tall: heltallet er antallet, desimalene skaden på det fremste (0–0,99). 3,4 = tre kjøretøy, 40 % skade.
  function kjKode(antall, skade) { return Math.max(1, Math.min(99, Math.round(antall || 1))) + Math.round(Math.max(0, Math.min(.99, Number(skade) || 0)) * 100) / 100; }
  // Fra et kjøretøy i et utsnitt: { antall, skade, kjent } – antall/hp når de finnes, ellers r (minst 1), ellers ukjent (ett helt kjøretøy)
  function kjTilstand(k) {
    if (k && Number.isFinite(+k.antall) && +k.antall >= 1) return { antall: Math.min(99, Math.round(+k.antall)), skade: Math.max(0, Math.min(.99, 1 - (Number.isFinite(+k.hp) ? +k.hp : 1))), kjent: true };
    if (k && Number.isFinite(+k.r) && +k.r >= 1) { const a = Math.min(99, Math.floor(+k.r + 1e-9)); return { antall: a, skade: Math.max(0, Math.min(.99, Math.round((+k.r - a) * 100) / 100)), kjent: true }; }
    return { antall: 1, skade: 0, kjent: false };
  }
  // Hvor mange i et lag som er ute av kamp, når laget hadde `full` mann på det meste: full − de friske (sårede er halvt ute, som i Terreng)
  function uteAv(full, menn, hp) { const l = hpListe(menn, hp); return Math.max(0, Math.round(full || 0) - l.filter(v => v >= 1).length); }
  const slåttUt = (full, menn, hp) => !(menn > 0) || uteAv(full, menn, hp) >= REGLER.uteAvKamp;

  // Mennene i et spøkelseslag fra { menn, hp }: friske (hp 1) først, så sårede (hp 0,5), så mange at summen stemmer.
  function hpListe(menn, hp) {
    const n = Math.max(0, Math.min(40, Math.round(Number(menn) || 0))), sum = Math.max(0, Math.min(n, Number.isFinite(+hp) ? +hp : n));
    const såret = Math.max(0, Math.min(n, Math.round(2 * (n - sum)))), ut = [];
    for (let i = 0; i < n; i++) ut.push(i < n - såret ? 1 : .5);
    return ut;
  }

  // Gliding: g = { fx, fy, tx, ty, t0 } -> [x, y, ferdig]
  function glid(g, nå, ms = REGLER.glidMs) {
    const t = ms > 0 ? Math.max(0, Math.min(1, (nå - g.t0) / ms)) : 1, e = t * t * (3 - 2 * t);
    return [g.fx + (g.tx - g.fx) * e, g.fy + (g.ty - g.fy) * e, t >= 1];
  }
  // nytt mål for et lag som står på (x, y): glid dit, eller hopp når det er langt
  function nyttMål(x, y, tx, ty, nå) {
    if (!Number.isFinite(x) || Math.hypot(tx - x, ty - y) > REGLER.hoppM) return { fx: tx, fy: ty, tx, ty, t0: nå - REGLER.glidMs };
    return { fx: x, fy: y, tx, ty, t0: nå };
  }

  // Tekst i lagpanelet: «Kari – Har AS · allianse» (+ « · borte»)
  function panelTekst(info) {
    if (!info) return 'En annen spiller.';
    const f = FORHOLD[info.forhold] || 'fred';
    return `${info.navn || 'Spiller'}${info.selskap ? ' – ' + info.selskap : ''} · ${f === 'krig' ? 'krig' : f === 'allianse' ? 'allianse' : 'fred'}${info.på === false ? ' · borte' : ''}`;
  }
  const hvemAv = info => (info && (info.selskap || info.navn)) || 'en annen spiller';
  // Krigsvarselet øverst: «Krig med Kari AS om 12 min» mens krigen er varslet, «I krig med Kari AS» mens den varer.
  // varsler = [{ navn, minIgjen }], iKrig = [navn]. Gir { tekst, klasse: 'varsel'|'krig' } eller null.
  function minTekst(m) { const n = Math.max(1, Math.ceil(m)); return n >= 90 ? `${Math.round(n / 60)} t` : `${n} min`; }
  const ramse = l => (l.length <= 1 ? l.join('') : l.slice(0, -1).join(', ') + ' og ' + l[l.length - 1]);
  function krigslinje(varsler, iKrig) {
    const v = (varsler || []).filter(q => q && q.minIgjen > 0).sort((a, b) => a.minIgjen - b.minIgjen), k = (iKrig || []).filter(Boolean), deler = [];
    if (v.length) deler.push(v.map(q => `Krig med ${q.navn || 'en annen spiller'} om ${minTekst(q.minIgjen)}`).join(' · '));
    if (k.length) deler.push('I krig med ' + ramse(k));
    return deler.length ? { tekst: deler.join(' · '), klasse: v.length ? 'varsel' : 'krig' } : null;
  }
  // Reserve når NettSelskap.varsler mangler: fra diplomatiet { par: { 'a|b': { krigFra } } }, egen id, spillerne [{ id, navn, selskap }] og tida
  function varslerFra(dipl, meg, spillere, tidNå) {
    const ut = []; if (!dipl || !dipl.par || meg == null || !Number.isFinite(+tidNå)) return ut;
    for (const p of spillere || []) { if (!p || String(p.id) === String(meg)) continue; const q = dipl.par[[String(meg), String(p.id)].sort().join('|')];
      if (!q || q.krigFra == null || !(+q.krigFra > +tidNå)) continue; ut.push({ id: p.id, navn: p.selskap || p.navn || 'en annen spiller', farge: p.farge || null, minIgjen: +q.krigFra - +tidNå }); }
    return ut;
  }
  // Én samlet melding når en spiller skyter på deg: ting = [{ navn, treff, hp? }] (hp 0–1 for bygg)
  function beskuttTekst(hvem, ting) {
    const d = (ting || []).map(t => `${t.navn}${t.hp != null ? ` (${Math.round(t.hp * 100)} % helse)` : t.treff > 1 ? ` (${t.treff} treff)` : ''}`);
    return d.length ? `Du blir beskutt av ${hvem}: ${ramse(d)}.` : `Du blir beskutt av ${hvem}.`;
  }
  const forholdOrd = f => (f === 'krig' ? 'I krig med deg' : f === 'allianse' ? 'Alliert med deg' : 'Fred');
  // Panelet når du trykker på en annen spillers ting: { tittel, linjer }
  function tingPanel(info, hva) {
    const i = info || {};
    return { tittel: i.selskap || i.navn || 'En annen spiller', linjer: [hva || null, i.selskap && i.navn ? 'Spiller: ' + i.navn : null, forholdOrd(FORHOLD[i.forhold] || 'fred'), i.på === false ? 'Borte (kan ikke skades)' : 'Pålogget'].filter(Boolean) };
  }
  // Flagget fra spillerinfoen, renset: { mønster, farger: [a, b, c], symbol, symbolfarge, bokstaver, bokstavfarge } eller null
  function rensFlagg(fl) {
    if (!fl || typeof fl !== 'object' || !Array.isArray(fl.farger) || fl.farger.length < 3 || !fl.farger.every(c => hex(c) !== null)) return null;
    const t = (v, n) => String(v == null ? '' : v).slice(0, n), f = v => (hex(v) === null ? '#f2ead6' : String(v));
    return { mønster: t(fl.mønster, 20), farger: fl.farger.slice(0, 3).map(String), symbol: t(fl.symbol, 20) || 'ingen', symbolfarge: f(fl.symbolfarge), bokstaver: t(fl.bokstaver, 3), bokstavfarge: f(fl.bokstavfarge) };
  }
  const lagNavn = (navn, info) => `${String(navn || 'Lag').slice(0, 40)} (${(info && info.navn) || 'spiller'})${info && info.på === false ? ' · borte' : ''}`;

  const regler = { REGLER, FORHOLD, erSp, idAv, fiende, sesAlltid, farger, pakkUtsnitt, hpListe, glid, nyttMål, panelTekst, lagNavn,
    kjKode, kjTilstand, uteAv, slåttUt, krigslinje, varslerFra, beskuttTekst, tingPanel, rensFlagg, minTekst };
  if (typeof module !== 'undefined' && module.exports) { module.exports = regler; return; }

  // =====================================================================================================================
  // Visningen (nettleseren)
  // =====================================================================================================================
  const SP = new Map();   // id -> { id, side, info, lag: Map nid -> lag, kj: Map nid -> { nid, type, x, y, g, ... }, leir, byggNøkkel }
  const lyttere = [];
  let glider = null, nøkkel3d = '';
  // F2a: merkene der du blir beskutt [{ x, y, til }], og det som samles til én melding per motstander
  const BESKUTT = [], SAMLE = new Map();
  const loggfør = t => { try { if (typeof logg === 'function') logg(t); } catch (e) { /* utenfor spillet */ } };
  const kjNavn = (type, info) => { let n = 'Kjøretøy'; try { const T = rot.Kjoretoy && Kjoretoy.TYPER[type]; if (T && T.navn) n = T.navn; } catch (e) { /* ukjent type */ } return `${n} (${hvemAv(info)})`; };
  const nå = () => (rot.performance ? performance.now() : Date.now());
  const enheter = () => (typeof ENHETER !== 'undefined' ? ENHETER : []);
  const tegnPåNytt = () => { try { skitten = true; } catch (e) { /* utenfor spillet */ } };
  const forholdAv = id => { const p = SP.get(String(id)); return p ? p.info.forhold : 'fred'; };
  const påAv = id => { const p = SP.get(String(id)); return p ? p.info.på !== false : true; };
  const spiller = x => SP.get(String(erSp(sideAv(x)) ? idAv(sideAv(x)) : x));

  function rensInfo(id, info) {
    const i = info || {};
    return { navn: String(i.navn || 'Spiller ' + id).slice(0, 30), selskap: String(i.selskap || '').slice(0, 40), farge: hex(i.farge) === null ? '#c9a24a' : String(i.farge),
      på: i.på !== false, forhold: FORHOLD[i.forhold] || 'fred', flagg: rensFlagg(i.flagg) };
  }
  function nyttSpøkelse(p, l) {
    const menn = hpListe(l.menn, l.hp).map((hp, n) => ({ navn: 'Soldat ' + (n + 1), rolle: REGLER.roller[n] || 'rifle', hp, loy: 1 }));
    return { navn: lagNavn(l.navn, p.info), x: +l.x, y: +l.y, side: p.side, speider: l.type === 'speider', leder: 0, sti: null, steg: null, seg: 0, prog: 0, timerIgjen: 0,
      retning: -Math.PI / 2, menn, sikt: null, siktVed: [+l.x, +l.y], siktJobb: false, siktSkitten: false, her: null, planlegger: false,
      spøkelse: true, spiller: p.id, nid: l.nid, spType: l.type || null, spMål: Array.isArray(l.mål) ? l.mål : null, glid: null,
      spFull: Math.max(0, Math.round(+l.menn || 0)), spUte: slåttUt(+l.menn || 0, l.menn, l.hp), truffetVed: 0 };
  }
  function oppdaterMenn(s, l) {
    // skrives hver gang (billig): noe lokalt kan ha rørt mennene, men bare eieren bestemmer helsa
    const hp = hpListe(l.menn, l.hp); while (s.menn.length > hp.length) s.menn.pop();
    hp.forEach((v, n) => { if (s.menn[n]) s.menn[n].hp = v; else s.menn.push({ navn: 'Soldat ' + (n + 1), rolle: REGLER.roller[n] || 'rifle', hp: v, loy: 1 }); });
    if (!s.menn[s.leder] || s.menn[s.leder].hp < 1) s.leder = Math.max(0, s.menn.findIndex(q => q.hp >= 1));
  }
  function taUt(s) {
    const E = enheter(), i = E.indexOf(s); if (i >= 0) E.splice(i, 1);
    try { if (typeof valgt !== 'undefined' && valgt === s) { valgt = null; const P = document.getElementById('panel'); if (P) P.classList.remove('på'); } } catch (e) { /* utenfor spillet */ }
  }
  function startGliding() { if (!glider) glider = setInterval(glidSteg, 50); }
  function glidSteg() {
    const t = nå(); let noe = false;
    for (const p of SP.values()) {
      for (const s of p.lag.values()) { if (!s.glid) continue; const [x, y, ferdig] = glid(s.glid, t); if (Math.hypot(x - s.x, y - s.y) > .05) s.retning = Math.atan2(y - s.y, x - s.x);
        s.x = x; s.y = y; s.siktVed = [x, y]; if (ferdig) s.glid = null; noe = true; }
      for (const k of p.kj.values()) { if (!k.glid) continue; const [x, y, ferdig] = glid(k.glid, t); if (Math.hypot(x - k.x, y - k.y) > .05) k.retning = Math.atan2(y - k.y, x - k.x);
        k.x = x; k.y = y; if (ferdig) k.glid = null; noe = true; }
    }
    if (noe) tegnPåNytt(); else { clearInterval(glider); glider = null; }
  }

  function sett(id, info, u) {
    id = String(id); let p = SP.get(id);
    if (!p) { p = { id, side: 'sp:' + id, info: null, lag: new Map(), kj: new Map(), leir: null, byggNøkkel: '' }; SP.set(id, p); }
    const før = p.info; p.info = rensInfo(id, info);
    const navnEndret = !før || før.navn !== p.info.navn || før.på !== p.info.på;
    const t = nå(), E = enheter();
    if (u && typeof u === 'object') {
      // lagene
      const sett = new Set();
      for (const l of (Array.isArray(u.lag) ? u.lag : []).slice(0, REGLER.maksLag)) {
        if (!l || l.nid == null || !Number.isFinite(+l.x) || !Number.isFinite(+l.y)) continue; const nid = String(l.nid); sett.add(nid);
        let s = p.lag.get(nid);
        if (!s) { s = nyttSpøkelse(p, l); p.lag.set(nid, s); E.push(s); }
        else { s.glid = nyttMål(s.x, s.y, +l.x, +l.y, t); oppdaterMenn(s, l); s.spMål = Array.isArray(l.mål) ? l.mål : null; s.spType = l.type || null; s.spNavn = l.navn;
          // slått ut av din ild: «1. lag fra Kari AS er slått ut» (én gang; bare når din ild traff laget nylig – og ikke mens leiren din
          // regnes fram etter at du har vært borte: da går kampen i 600×, og loggen skal vise «Verden har gått videre mens du var borte»)
          s.spFull = Math.max(s.spFull || 0, Math.round(+l.menn || 0)); const ute = slåttUt(s.spFull, l.menn, l.hp);
          if (ute && !s.spUte && s.truffetVed && t - s.truffetVed < REGLER.egenIldSek * 1000 && !regnerFram()) loggfør(`${String(l.navn || 'Et lag').slice(0, 40)} fra ${hvemAv(p.info)} er slått ut.`);
          s.spUte = ute; }
        if (navnEndret || s.spNavn !== l.navn) { s.navn = lagNavn(l.navn, p.info); s.spNavn = l.navn; }
      }
      for (const [nid, s] of [...p.lag]) if (!sett.has(nid)) { taUt(s); p.lag.delete(nid); }
      // kjøretøyene (egen liste – ikke i KJORETOY: da ville kjøringen, dieselen og økonomien regnet dem)
      const kjSett = new Set();
      for (const k of (Array.isArray(u.kjøretøy) ? u.kjøretøy : []).slice(0, REGLER.maksKj)) {
        if (!k || k.nid == null || !Number.isFinite(+k.x) || !Number.isFinite(+k.y)) continue; const nid = String(k.nid); kjSett.add(nid);
        let o = p.kj.get(nid);
        if (!o) { o = { nid, type: String(k.type || 'lastebil'), x: +k.x, y: +k.y, retning: 0, glid: null, spøkelse: true, spiller: p.id, side: p.side, antall: 1, skade: 0, truffetVed: 0 }; p.kj.set(nid, o); }
        else o.glid = nyttMål(o.x, o.y, +k.x, +k.y, t);
        o.type = String(k.type || o.type); o.navn = kjNavn(o.type, p.info); o.sti = Array.isArray(k.mål) ? k.mål : null;
        // antallet og skaden (eieren bestemmer): et kjøretøy som din ild nettopp traff og som nå er færre, meldes
        const T = kjTilstand(k); if (T.antall < o.antall && o.truffetVed && t - o.truffetVed < REGLER.egenIldSek * 1000 && !regnerFram()) loggfør(`${o.navn}: et kjøretøy er ødelagt, ${T.antall} igjen.`);
        o.antall = T.antall; o.skade = T.skade;
      }
      for (const [nid, o] of [...p.kj]) if (!kjSett.has(nid)) { if (o.truffetVed && t - o.truffetVed < REGLER.egenIldSek * 1000 && !regnerFram()) loggfør(`${o.navn} er ødelagt.`); p.kj.delete(nid); }
      // leiren
      if (u.leir && Number.isFinite(+u.leir.x)) {
        const bygg = (Array.isArray(u.leir.bygg) ? u.leir.bygg : []).slice(0, REGLER.maksBygg).filter(b => b && Number.isFinite(+b.x) && Number.isFinite(+b.y));
        // et bygg som var skadet og nå er borte, er ødelagt: det står som ruin i kartet en stund (p.ruiner)
        const før = p.leir, ruiner = (før && før.ruiner ? før.ruiner : []).filter(r => r.til > t);
        if (før) for (const b of før.bygg) if ((b.hp != null && b.hp < .5 || b.truffetVed && t - b.truffetVed < REGLER.egenIldSek * 1000) && !bygg.some(q => String(q.id) === String(b.id))) ruiner.push({ x: b.x, y: b.y, type: b.type, ret: b.ret, til: t + REGLER.ruinSek * 1000 });
        if (før) for (const b of bygg) { const g = før.bygg.find(q => String(q.id) === String(b.id)); if (g) { b.herj = g.herj; b.truffetVed = g.truffetVed; } }
        p.leir = { x: +u.leir.x, y: +u.leir.y, bygg, ruiner: ruiner.slice(-40) };
        // nøkkelen for 3D: helsa i firedeler (så byggene ikke lages på nytt for hvert treff)
        const k = p.leir.x + ',' + p.leir.y + ';' + bygg.map(b => b.id + ':' + b.type + ':' + b.x + ':' + b.y + ':' + b.ret + ':' + b.nivå + ':' + Math.ceil(Math.max(0, Math.min(1, b.hp == null ? 1 : b.hp)) * 4)).join('|');
        if (k !== p.byggNøkkel) p.byggNøkkel = k;
      } else if (u.leir === null) { p.leir = null; p.byggNøkkel = ''; }
    }
    // farge og «borte» på alle lagene: navnet følger med (fargen leses av sidefarge hver gang)
    if (navnEndret && !u) for (const s of p.lag.values()) s.navn = lagNavn(s.spNavn || s.navn, p.info);
    if (navnEndret) for (const o of p.kj.values()) o.navn = kjNavn(o.type, p.info);
    // flagget er nytt: bildet til kartet lages på nytt når det trengs
    if (!før || JSON.stringify(før.flagg) !== JSON.stringify(p.info.flagg)) { p.flaggC = null; p.flaggNr = (p.flaggNr || 0) + 1; }
    startGliding(); tegnPåNytt(); krigslinjeSnart();
  }
  // true mens eget spill regnes fram til den felles klokka (spill/nett-selskap.js) – da meldes ikke «slått ut»/«ødelagt» om de andre
  const regnerFram = () => !!(rot.NettSelskap && NettSelskap.fram);
  function fjern(id) {
    const p = SP.get(String(id)); if (!p) return false;
    for (const s of p.lag.values()) taUt(s);
    { const S = SAMLE.get(String(id)); if (S) { if (S.ur) clearTimeout(S.ur); SAMLE.delete(String(id)); } }
    SP.delete(String(id)); tegnPåNytt(); krigslinjeSnart(); return true;
  }
  const alle = () => [...SP.values()].map(p => ({ id: p.id, navn: p.info.navn, farge: p.info.farge, på: p.info.på, forhold: p.info.forhold }));

  // Spillere.fiende(a, b): lag eller sider
  // mens eget spill regnes fram til den felles klokka (600×), er ingen spillere fiender: ellers skyter lagene dine i 600× på naboen
  const fiendeSiden = (a, b) => (regnerFram() && (spiller(a) || spiller(b)) ? false : fiende(a, b, forholdAv, påAv));

  function farge(side, k) { const p = spiller(side); return farger(p ? p.info.farge : null, p ? p.info.på : false)[k]; }

  // ---------- skade mellom spillere ----------
  function send(m) {
    let igjen = Math.max(0, Math.round(m.treff || 0));
    while (igjen > 0) { const t = Math.min(REGLER.maksTreff, igjen); igjen -= t; const del = Object.assign({}, m, { treff: t });
      for (const f of lyttere) { try { f(del); } catch (e) { console.error('Spillere.påSkade', e); } } }
  }
  // egen ild (kamprunden, stridsvogna, artilleriet) traff et spøkelseslag: eieren tar skaden
  function treffSpøkelse(a, b, treff) {
    if (!b || !b.spøkelse || !(treff > 0)) return false;
    if (a && !fiendeSiden(a, b)) return false;
    b.truffetVed = nå();
    send({ til: b.spiller, mål: { lag: b.nid }, treff: Math.round(treff), fra: a && a.nid != null ? a.nid : a && rot.Kommando ? Kommando.nid(a, enheter()) : null });
    return true;
  }
  // F2a: de andre spillernes kjøretøy som mål. kjMål(a, maks): det nærmeste kjøretøyet til en spiller du er i krig med, som laget a ser
  // innen maks meter (kalles av motKjøretøy i enheter-visning.js – samme treffregler som mot Ravnsunds kjøretøy).
  function kjMål(a, maks) {
    if (!SP.size || !a) return null; let best = null, bd = Math.min(Number.isFinite(maks) ? maks : REGLER.kjRekkevidde, REGLER.kjRekkevidde);
    for (const p of SP.values()) { if (!p.kj.size || !fiendeSiden(a, p.side)) continue;
      for (const k of p.kj.values()) { if (!(k.antall > 0)) continue; const d = Math.hypot(k.x - a.x, k.y - a.y); if (d >= bd) continue;
        let sett = false; try { sett = ser(a, k.x, k.y); } catch (e) { sett = false; } if (sett) { bd = d; best = k; } } }
    return best ? { kj: best, avstand: bd } : null;
  }
  // (7. des) alle kjøretøyene til spillere a er i krig med (og som er pålogget) – stridsvognkanonen velger blant dem selv
  function kjFiender(a) {
    const ut = []; if (!SP.size || !a) return ut;
    for (const p of SP.values()) { if (!p.kj.size || !fiendeSiden(a, p.side)) continue; for (const k of p.kj.values()) if (k.antall > 0) ut.push(k); }
    return ut;
  }
  // egen ild traff et kjøretøy hos en annen spiller: eieren tar skaden (Enheter.skad hos eieren)
  function treffKj(a, k, treff) {
    if (!k || !k.spøkelse || !(treff > 0)) return false; const p = SP.get(String(k.spiller)); if (!p || !fiendeSiden(a || 'blå', p.side)) return false;
    k.truffetVed = nå();
    send({ til: p.id, mål: { kj: k.nid }, treff: Math.round(treff), fra: a && a.nid != null ? a.nid : a && a.menn && rot.Kommando ? Kommando.nid(a, enheter()) : null }); return true;
  }
  // et bygg i leiren til en annen spiller (artilleri, egne lag som herjer): treff gir REGLER.byggPerTreff hver hos eieren
  function treffBygg(a, id, byggId, treff) {
    const p = SP.get(String(id)); if (!p || !(treff > 0) || !fiendeSiden('blå', p.side)) return false;
    const b = p.leir && p.leir.bygg.find(q => String(q.id) === String(byggId)); if (b) b.truffetVed = nå();
    send({ til: p.id, mål: { bygg: byggId }, treff: Math.round(treff), fra: a && a.nid != null ? a.nid : null }); return true;
  }
  // artillerisalve slo ned i (x, y): bygg i leirene til spillere du er i krig med, innen REGLER.salveM, får treff
  function nedslag(x, y, treff, a) {
    let n = 0;
    for (const p of SP.values()) { if (!p.leir || !fiendeSiden('blå', p.side)) continue;
      for (const b of p.leir.bygg) { const d = Math.hypot(b.x - x, b.y - y); if (d > REGLER.salveM) continue; const t = Math.max(1, Math.round(treff * (1 - d / REGLER.salveM))); if (treffBygg(a, p.id, b.id, t)) n++; } }
    // kjøretøyene til spillere du er i krig med, nær nedslaget (eieren regner håndvåpentreff – derfor ganget opp)
    for (const p of SP.values()) { if (!p.kj.size || !fiendeSiden('blå', p.side)) continue;
      for (const k of p.kj.values()) { const d = Math.hypot(k.x - x, k.y - y); if (d > REGLER.salveM) continue; if (treffKj(a, k, Math.max(1, Math.round(treff * (1 - d / REGLER.salveM))) * REGLER.artKjFaktor)) n++; } }
    return n;
  }
  // Egne lag inne i leiren til en spiller du er i krig med: byggene skades som når fiender står i din leir (KROKER.sim)
  function herj(dt) {
    for (const p of SP.values()) { if (!p.leir || !p.leir.bygg.length || !fiendeSiden('blå', p.side)) continue;
      if (Math.min(...enheter().filter(s => s.side === 'blå').map(s => Math.hypot(s.x - p.leir.x, s.y - p.leir.y)), Infinity) > 3000) continue;
      for (const s of enheter()) { if (s.side !== 'blå' || s.spøkelse || !s.menn || !s.menn.some(q => q.hp >= 1)) continue;
        for (const b of p.leir.bygg) { if (Math.hypot(s.x - b.x, s.y - b.y) > REGLER.herjM) continue;
          b.herj = (b.herj || 0) + REGLER.herjPerTime * dt / 60;
          if (b.herj >= REGLER.byggPerTreff) { const t = Math.floor(b.herj / REGLER.byggPerTreff); b.herj -= t * REGLER.byggPerTreff; treffBygg(s, p.id, b.id, t); } } } }
  }

  // En skade-melding fra en annen spiller: m = { til, mål: { lag } | { bygg }, treff, fra } (+ av/spiller: hvem som skjøt, når tjeneren sender det)
  function brukSkade(m) {
    if (!m || !m.mål || !(+m.treff > 0)) return false;
    const treff = Math.min(REGLER.maksTreff, Math.round(+m.treff));
    // fra tjeneren: m.fra = avsenderens spiller-id, m.fraLag = skytterens lag-nid (m.av/m.spiller godtas også)
    const avId = m.av != null ? m.av : m.spiller != null ? m.spiller : m.fra != null ? m.fra : null, p = avId != null ? SP.get(String(avId)) || null : null;
    // en spiller vi vet er i fred eller allianse med oss, kan ikke skade (tjeneren skal ha stoppet det)
    if (p && p.info.forhold !== 'krig') return false;
    const hvem = p ? (p.info.selskap || p.info.navn) : 'en annen spiller';
    if (m.mål.lag != null) {
      const s = enheter().find(q => q.side === 'blå' && !q.spøkelse && q.nid != null && String(q.nid) === String(m.mål.lag)); if (!s || !Array.isArray(s.menn)) return false;
      // skytteren (spøkelseslaget) for skuddstreken
      const a = p && m.fraLag != null ? [...p.lag.values()].find(q => String(q.nid) === String(m.fraLag)) || null : null;
      if (a && typeof SKUDD !== 'undefined') SKUDD.push({ a, b: s, til: nå() + 1400 });
      // skytteren «skyter på» laget til neste kamprunde: stridsreglene «bare svar» og meldingene om ildkamp ser det (kamprunden nullstiller det)
      if (a) { a.skyterPå = a.skyterPå || new Set(); a.skyterPå.add(s); }
      samle(avId, hvem, s.navn, treff, null); merk(s.x, s.y);
      if (typeof simulering === 'function' && simulering().treff) simulering().treff(s, treff, a);
      tegnPåNytt(); try { if (typeof valgt !== 'undefined' && valgt === s && typeof visPanel === 'function') visPanel(); } catch (e) { /* utenfor spillet */ }
      return true;
    }
    if (m.mål.kj != null) {
      // et eget kjøretøy (kolonne): samme regel som når Ravnsund treffer det (Enheter.skad via skadKjoretoy – melder selv når noe er ødelagt)
      const K = typeof KJORETOY !== 'undefined' ? KJORETOY : [], k = K.find(q => (q.side || 'blå') === 'blå' && !q.spøkelse && q.nid != null && String(q.nid) === String(m.mål.kj)); if (!k) return false;
      const a = p && m.fraLag != null ? [...p.lag.values()].find(q => String(q.nid) === String(m.fraLag)) || null : null;
      if (a && typeof SKUDD !== 'undefined') SKUDD.push({ a, b: k, til: nå() + 1400 });
      samle(avId, hvem, k.navn || 'Et kjøretøy', treff, null); merk(k.x, k.y);
      try { k.angrepet = tid; } catch (e) { /* utenfor spillet */ }
      if (typeof rot.skadKjoretoy === 'function') rot.skadKjoretoy(k, treff, false, hvem);
      else if (rot.Enheter && Enheter.skad) { const r = Enheter.skad(k, treff, false); if (r && r.borte) { const i = K.indexOf(k); if (i >= 0) K.splice(i, 1); loggfør(`${k.navn} er ødelagt (${hvem}).`); } }
      tegnPåNytt(); return true;
    }
    if (m.mål.bygg != null) {
      const L = rot.LeirSpill && LeirSpill.tilstand(); if (!L || !rot.Leir) return false;
      const b = (L.bygg || []).find(q => String(q.id) === String(m.mål.bygg)); if (!b) return false;
      const B = Leir.BYGG[b.type] || {}, r = Leir.skade(L, b.id, treff * REGLER.byggPerTreff); merk(b.x, b.y);
      // (ødelagt meldes straks – da skal ikke den samlede meldingen etterpå si «Brakke (14 % helse)» om det samme bygget)
      if (r === 'ødelagt') { const S = SAMLE.get(String(avId == null ? '?' : avId)); if (S) S.ting.delete(B.navn || 'Et bygg'); loggfør(`${B.navn || 'Et bygg'} er ødelagt av ${hvem}!`); }
      else samle(avId, hvem, B.navn || 'Et bygg', treff, r || 0);
      if (r === 'ødelagt' && LeirSpill.oppdater3d) LeirSpill.oppdater3d();
      if (LeirSpill.lagre) LeirSpill.lagre(); tegnPåNytt(); return true;
    }
    return false;
  }

  // Én samlet melding per motstander: «Du blir beskutt av Kari AS: 1. lag (3 treff), Lastebil og Brakke (82 % helse).» – første gang etter
  // REGLER.samleMs, så høyst én per REGLER.meldSek (det som kommer imens, samles opp til neste melding)
  function samle(avId, hvem, navn, treff, hp) {
    const nøkkel = String(avId == null ? '?' : avId); let S = SAMLE.get(nøkkel); if (!S) { S = { hvem, ting: new Map(), sist: -1e9, ur: null }; SAMLE.set(nøkkel, S); }
    S.hvem = hvem; const t = S.ting.get(navn) || { navn, treff: 0, hp: null }; t.treff += treff; if (hp != null) t.hp = hp; S.ting.set(navn, t);
    if (S.ur) return; const om = Math.max(REGLER.samleMs, S.sist + REGLER.meldSek * 1000 - nå());
    S.ur = setTimeout(() => { S.ur = null; S.sist = nå(); const ting = [...S.ting.values()]; S.ting.clear(); if (ting.length) loggfør(beskuttTekst(S.hvem, ting)); }, om);
  }
  // Merke i kartet der du blir beskutt (står REGLER.merkeSek; flere treff på samme sted forlenger merket)
  function merk(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return; const til = nå() + REGLER.merkeSek * 1000; let m = BESKUTT.find(q => Math.hypot(q.x - x, q.y - y) < 40);
    if (m) { m.til = til; m.x = x; m.y = y; } else { m = { x, y, til }; BESKUTT.push(m); if (BESKUTT.length > 12) BESKUTT.shift(); }
    setTimeout(() => { for (let i = BESKUTT.length - 1; i >= 0; i--) if (BESKUTT[i].til <= nå()) BESKUTT.splice(i, 1); tegnPåNytt(); }, REGLER.merkeSek * 1000 + 60);
    tegnPåNytt();
  }

  // Eget utsnitt (kap. 9.3)
  function utsnitt() {
    const egne = enheter().filter(s => s.side === 'blå' && !s.spøkelse && !s.leirvakt && Array.isArray(s.menn));
    const kj = (typeof KJORETOY !== 'undefined' ? KJORETOY : []).filter(k => (k.side || 'blå') === 'blå' && !k.spøkelse && k.antall !== 0);
    const O = rot.OppstartSpill && OppstartSpill.tilstand(), L = rot.LeirSpill && LeirSpill.tilstand && LeirSpill.tilstand();
    const nid = rot.Kommando ? (t, liste) => Kommando.nid(t, liste) : t => t.nid;
    return pakkUtsnitt(egne, kj, O && O.leir, L, (t, liste) => nid(t, liste === egne ? enheter() : liste), rot.Leir ? Leir.BYGG : null);
  }

  // ---------- synlighet ----------
  const allierte = s => { const p = spiller(s); return !!p && sesAlltid(p.info.forhold); };
  const egneSer = (x, y) => { try { return enheter().some(s => s.side === 'blå' && levende(s) && ser(s, x, y)); } catch (e) { return false; } };
  const visesPunkt = (p, x, y) => { try { if (!VIS.taake) return true; } catch (e) { return true; } return sesAlltid(p.info.forhold) || egneSer(x, y); };

  // kjøretøyet vises (svaret huskes 400 ms – i 3D spørres det hver ramme)
  function visesKj(p, k) { const t = nå(); if (k.sesVed !== undefined && t - k.sesVed < 400) return k.ses; k.sesVed = t; k.ses = visesPunkt(p, k.x, k.y); return k.ses; }
  // flaggbildet til kartet (48 × 32, lages én gang per flagg med flaggtegningen i spill/oppstart.js)
  function flaggBilde(p) {
    if (p.flaggC !== null && p.flaggC !== undefined) return p.flaggC || null;
    p.flaggC = false; const fl = p.info.flagg; if (!fl || !rot.Oppstart || !Oppstart.tegnFlagg || !rot.document) return null;
    try { const c = document.createElement('canvas'); c.width = 48; c.height = 32; Oppstart.tegnFlagg(c.getContext('2d'), fl, 48, 32); p.flaggC = c; } catch (e) { p.flaggC = false; }
    return p.flaggC || null;
  }

  // ---------- 2D ----------
  function byggHjørner(b) {
    if (rot.Leir && Leir.BYGG[b.type] && !Leir.BYGG[b.type].linje) { try { return Leir.hjørner(b); } catch (e) { /* ukjent type */ } }
    const c = Math.cos(b.ret || 0), s = Math.sin(b.ret || 0); return [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([u, v]) => [b.x + u * c - v * s, b.y + u * s + v * c]);
  }
  // helsestolpe under et bygg eller kjøretøy (bare når det er skadet)
  function stolpe(g, x, y, w, andel) { const a = Math.max(0, Math.min(1, andel));
    g.fillStyle = 'rgba(15,11,7,.8)'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, 5); g.fillStyle = a > .6 ? '#9fc46a' : a > .3 ? '#e0b53a' : '#e0604a'; g.fillRect(x - w / 2, y, w * a, 3); }
  function tegnMerker(g, sx, sy) {
    const t = nå(); for (const q of BESKUTT) { if (q.til <= t) continue; const x = sx(q.x), y = sy(q.y);
      g.save(); g.strokeStyle = '#e0604a'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 17, 0, 6.2832); g.stroke(); g.strokeStyle = 'rgba(224,96,74,.45)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 24, 0, 6.2832); g.stroke();
      g.fillStyle = '#e0604a'; g.beginPath(); g.arc(x + 15, y - 15, 7, 0, 6.2832); g.fill(); g.fillStyle = '#1c170f'; g.font = '700 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', x + 15, y - 14.5); g.restore(); }
  }
  function tegn2d(g, vx0, vy1) {
    if (!SP.size && !BESKUTT.length) return; const m = kam.m, sx = X => (X - vx0) / m, sy = Y => (vy1 - Y) / m;
    const W = g.canvas.width / (rot.devicePixelRatio || 1) + 200, H = g.canvas.height / (rot.devicePixelRatio || 1) + 200;
    for (const p of SP.values()) {
      const F = farger(p.info.farge, p.info.på);
      if (p.leir) {
        const lx = sx(p.leir.x), ly = sy(p.leir.y);
        if (lx > -400 && ly > -400 && lx < W + 200 && ly < H + 200) {
          g.save();
          if (m < 12) {
            const omriss = b => { const P = byggHjørner(b); g.beginPath(); P.forEach(([X, Y], i) => (i ? g.lineTo(sx(X), sy(Y)) : g.moveTo(sx(X), sy(Y)))); g.closePath(); };
            // ruiner: bygg som er ødelagt (mørk flate med kryss)
            for (const r of p.leir.ruiner || []) { if (r.til <= nå()) continue; omriss(r); g.fillStyle = 'rgba(20,16,12,.75)'; g.fill(); g.strokeStyle = '#e0604a'; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]);
              const x = sx(r.x), y = sy(r.y); g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); }
            for (const b of p.leir.bygg) { const hp = Math.max(0, Math.min(1, b.hp == null ? 1 : b.hp)), skadet = hp < .95; omriss(b);
              g.globalAlpha = .35 + .5 * hp; g.fillStyle = F.farge; g.fill(); g.globalAlpha = 1;
              // skadde bygg: oransje (under halv helse rød) kant og en helsestolpe
              g.strokeStyle = skadet ? (hp < .5 ? '#e0604a' : '#e0b53a') : F.lys; g.lineWidth = skadet ? 2 : 1.4; g.stroke();
              if (skadet && m < 6) stolpe(g, sx(b.x), sy(b.y) - 2, 18, hp); } }
          // leirens merke: en firkant med flagg i spillerens farge og navnet
          g.fillStyle = F.farge; g.strokeStyle = '#1c170f'; g.lineWidth = 1.5; g.beginPath(); g.rect(lx - 7, ly - 7, 14, 14); g.fill(); g.stroke();
          // eierens flagg (info.flagg) på stanga – uten flagg en liten duk i spillerens farge som før; borte = blekere
          { const fb = flaggBilde(p), [fw, fh] = REGLER.flagg2d;
            if (fb) { g.beginPath(); g.moveTo(lx, ly - 7); g.lineTo(lx, ly - 14 - fh); g.strokeStyle = '#e7dcc3'; g.lineWidth = 2; g.stroke();
              g.globalAlpha = p.info.på ? 1 : .55; g.drawImage(fb, lx + 1, ly - 14 - fh, fw, fh); g.globalAlpha = 1; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.strokeRect(lx + 1, ly - 14 - fh, fw, fh); }
            else { g.beginPath(); g.moveTo(lx, ly - 7); g.lineTo(lx, ly - 22); g.strokeStyle = '#e7dcc3'; g.stroke(); g.fillStyle = F.lys; g.fillRect(lx, ly - 22, 10, 7); } }
          g.font = '600 13px "Cormorant Garamond",serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(15,11,7,.85)';
          const t = (p.info.selskap || p.info.navn) + (p.info.på ? '' : ' · borte') + (p.info.forhold === 'krig' ? ' · krig' : p.info.forhold === 'allianse' ? ' · allianse' : '');
          const yT = rot.Etikett ? Etikett.tekst(g, t, lx, ly + 22, 1) : ly + 22;
          g.strokeText(t, lx, yT); g.fillStyle = F.tekst; g.fillText(t, lx, yT);
          g.restore();
        }
      }
      for (const k of p.kj.values()) {
        const x = sx(k.x), y = sy(k.y); if (x < -40 || y < -40 || x > W || y > H || !visesKj(p, k)) continue;
        if (rot.Merker) Merker.tegn(g, x, y, { forhold: Merker.forhold(p.side), slag: 'kjøretøy', type: k.type, farge: F.farge, r: 9 });
        else { g.fillStyle = F.lys; g.fillRect(x - 6, y - 4, 12, 8); }
        // skadet kjøretøy: helsestolpe; flere i kolonnen: «×3»
        if (k.skade > .02) stolpe(g, x, y + 12, 18, 1 - k.skade);
        if (k.antall > 1) { g.font = '700 10px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 2.5; g.strokeStyle = 'rgba(15,11,7,.85)'; g.strokeText('×' + k.antall, x + 11, y - 8); g.fillStyle = F.tekst; g.fillText('×' + k.antall, x + 11, y - 8); g.textBaseline = 'alphabetic'; }
      }
    }
    if (BESKUTT.length) tegnMerker(g, sx, sy);
  }

  // ---------- 3D: byggene og kjøretøyene som enkle kasser i spillerens farge (InstancedMesh, ingen nye lys) ----------
  // Claudes forslag: høyden på et bygg 3,2 m, kjøretøyet 4,5 × 2,2 × 2,2 m
  const BYGG_H = 3.2, KJ_MÅL = [4.5, 2.2, 2.2];
  let M3 = null;   // { bygg, kj, geo, mat, u, stang, stangGeo, dukGeo, duker: [nett med eget bilde] }
  function rydd3d(R) {
    if (!M3) return; for (const m of [M3.bygg, M3.kj, M3.stang, ...(M3.duker || [])]) if (m) { R.scene.remove(m); }
    for (const m of M3.duker || []) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); }
    for (const g of [M3.geo, M3.stangGeo, M3.dukGeo]) if (g) g.dispose();
    M3.mat.dispose(); M3 = null;
  }
  // De andre leirenes flagg i 3D: en stang per leir (ett instansnett) og en duk med eierens flagg (ett lite bilde per spiller, høyst fire).
  // Duka står stille (ingen regning per ramme). Uten flagg: ingen stang, som før.
  function flagg3d(R, u) {
    const med = [...SP.values()].filter(p => p.leir && p.info.flagg && rot.Oppstart && Oppstart.tegnFlagg && Math.abs(p.leir.x - u.cx) < u.S - 5 && Math.abs(p.leir.y - u.cy) < u.S - 5);
    if (!med.length) return; const [H, B, Hd] = REGLER.flagg3d, d = new THREE.Object3D(), hvit = new THREE.Color(0xe4e1d8);
    const sg = new THREE.CylinderGeometry(.045, .07, H, 8); sg.rotateX(Math.PI / 2); sg.translate(0, 0, H / 2); M3.stangGeo = sg;
    const st = new THREE.InstancedMesh(sg, M3.mat, med.length); st.name = 'spillere-stang'; st.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(med.length * 3), 3);
    const dg = new THREE.PlaneGeometry(B, Hd); dg.rotateX(Math.PI / 2); M3.dukGeo = dg; M3.duker = [];
    // (7. des) stanga settes på nærmeste frie sted ved leirmerket: ikke i et tre (3 m fra stammen), et hus eller et av leirens bygg.
    // Før sto den alltid midt i leirmerket – og hos deg kan det stå ei gran der. M3.flaggSted = hvor stengene står (for kontrollen).
    const opptatt = (p, X, Y) => {
      if (p.leir.bygg.some(b => Math.hypot(b.x - u.cx - X, b.y - u.cy - Y) < 7)) return true;
      const rute = R.hindre; if (!rute) return false;
      for (let cx = Math.floor((X - 3) / 20); cx <= Math.floor((X + 3) / 20); cx++) for (let cy = Math.floor((Y - 3) / 20); cy <= Math.floor((Y + 3) / 20); cy++)
        for (const o of rute.get(cx + ',' + cy) || []) if (!o.P && Math.hypot(o.x - X, o.y - Y) < 3) return true;
      return typeof hindring3d === 'function' && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => hindring3d(X + a, Y + b, rute));
    };
    const friPlass = (p, x, y) => { if (!opptatt(p, x, y)) return [x, y, false];
      for (let r = 3; r <= 36; r += 3) for (let k = 0; k < 10; k++) { const v = k * Math.PI / 5 + r, X = x + Math.cos(v) * r, Y = y + Math.sin(v) * r; if (Math.abs(X) < u.S - 2 && Math.abs(Y) < u.S - 2 && !opptatt(p, X, Y)) return [X, Y, true]; }
      return [x, y, false]; };
    M3.flaggSted = [];
    med.forEach((p, i) => { const [x, y, flyttet] = friPlass(p, p.leir.x - u.cx, p.leir.y - u.cy), z = (hoyde3d(x + u.cx, y + u.cy, u) - u.h0) * (R.EX || 1);
      M3.flaggSted.push({ id: p.id, x, y, flyttet });
      d.position.set(x, y, z - .1); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix(); st.setMatrixAt(i, d.matrix); st.setColorAt(i, hvit);
      let c = null; try { c = document.createElement('canvas'); c.width = 192; c.height = 128; Oppstart.tegnFlagg(c.getContext('2d'), p.info.flagg, 192, 128); } catch (e) { c = null; }
      if (!c) return; const tex = new THREE.CanvasTexture(c); tex.anisotropy = 2;
      const duk = new THREE.Mesh(dg, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })); duk.name = 'spillere-flagg'; duk.userData.spiller = p.id;
      duk.position.set(x + .08 + B / 2, y, z + H - .15 - Hd / 2); R.scene.add(duk); M3.duker.push(duk); });
    st.instanceMatrix.needsUpdate = true; st.instanceColor.needsUpdate = true; R.scene.add(st); M3.stang = st;
  }
  function bygg3d(R) {
    const u = R && R.ut; if (!u || !rot.THREE) return;
    rydd3d(R); let nb = 0, nk = 0, nf = 0; for (const p of SP.values()) { nb += p.leir ? p.leir.bygg.length : 0; nk += p.kj.size; nf += p.leir && p.info.flagg ? 1 : 0; }
    // kjøretøyene tegnes med de vanlige modellene av kjøretøy3d i index.html (Spillere.kj3d) – kassene er bare reserven
    if (modellerFins()) nk = 0;
    if (!nb && !nk && !nf) { nøkkel3d = ''; return; }
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0, .5);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    M3 = { geo, mat, bygg: null, kj: null, u };
    const d = new THREE.Object3D(), c = new THREE.Color();
    // instanceColor lages selv i full størrelse (setColorAt på et nett med count 0 lager den for liten – da blir alt svart)
    const farget = (n, navn) => { const m = new THREE.InstancedMesh(geo, mat, n); m.name = navn; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); return m; };
    if (nb) { const m = farget(nb, 'spillere-bygg'); let i = 0;
      for (const p of SP.values()) { if (!p.leir) continue; const lys = farger(p.info.farge, p.info.på).lys;
        for (const b of p.leir.bygg) { const x = b.x - u.cx, y = b.y - u.cy; if (Math.abs(x) > u.S - 5 || Math.abs(y) > u.S - 5) continue;
          // skadde bygg er mørkere (sotet) og lavere
          c.set(lys).multiplyScalar(.4 + .6 * Math.max(0, Math.min(1, b.hp == null ? 1 : b.hp)));
          const B = rot.Leir && Leir.BYGG[b.type], f = B && B.fot ? B.fot : [-4, 4, -4, 4], k = 1 + ((b.nivå || 1) - 1) * .08;
          const ox = (f[0] + f[1]) / 2, oy = (f[2] + f[3]) / 2, cr = Math.cos(b.ret || 0), sr = Math.sin(b.ret || 0);
          d.position.set(x + ox * cr - oy * sr, y + ox * sr + oy * cr, (hoyde3d(b.x, b.y, u) - u.h0) * (R.EX || 1) - .05);
          d.rotation.set(0, 0, b.ret || 0); d.scale.set(Math.max(1, (f[1] - f[0]) * k), Math.max(1, (f[3] - f[2]) * k), BYGG_H * k * (b.hp == null ? 1 : .4 + .6 * Math.max(0, b.hp))); d.updateMatrix();
          m.setMatrixAt(i, d.matrix); m.setColorAt(i, c); i++; } }
      m.count = i; if (m.instanceColor) m.instanceColor.needsUpdate = true; R.scene.add(m); M3.bygg = m; }
    if (nk) { const m = farget(nk, 'spillere-kjøretøy'); m.count = 0; R.scene.add(m); M3.kj = m; plasserKj(R); }
    if (nf) { try { flagg3d(R, u); } catch (e) { console.error('spillere flagg 3d', e); } }
    nøkkel3d = nøkkel3dNå(u);
  }
  function plasserKj(R) {
    if (!M3 || !M3.kj) return; const u = R.ut, m = M3.kj, d = new THREE.Object3D(), c = new THREE.Color(); let i = 0;
    for (const p of SP.values()) { c.set(farger(p.info.farge, p.info.på).lys);
      for (const k of p.kj.values()) { if (i >= m.instanceMatrix.count) break; const x = k.x - u.cx, y = k.y - u.cy; if (Math.abs(x) > u.S || Math.abs(y) > u.S || !visesKj(p, k)) continue;
        d.position.set(x, y, (hoyde3d(k.x, k.y, u) - u.h0) * (R.EX || 1)); d.rotation.set(0, 0, k.retning || 0); d.scale.set(...KJ_MÅL); d.updateMatrix();
        m.setMatrixAt(i, d.matrix); m.setColorAt(i, c); i++; } }
    m.count = i; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  const modellerFins = () => !!(rot.Kjoretoy3d && rot.Kjoretoy && Kjoretoy.TYPER);
  const nøkkel3dNå = u => (u ? u.cx + ',' + u.cy : '') + '#' + [...SP.values()].map(p => p.id + p.info.farge + p.info.på + '/' + p.byggNøkkel + '/' + (modellerFins() ? 0 : p.kj.size) + '/' + (p.flaggNr || 0)).join(';');
  // De andre spillernes kjøretøy til kjøretøy3d i index.html (hver ramme i 3D): [{ type, x, y, retning, farge, antall }] – bare de som vises.
  // Lista gjenbrukes (ingen nye objekter per ramme utover det som trengs).
  const KJ3D = [];
  function kj3d() {
    KJ3D.length = 0; if (!SP.size) return KJ3D;
    for (const p of SP.values()) { if (!p.kj.size) continue; const farge = farger(p.info.farge, p.info.på).lys;
      for (const k of p.kj.values()) { if (!visesKj(p, k)) continue; k.farge3d = farge; KJ3D.push(k); } }
    return KJ3D;
  }
  function tegn3dOverlegg(g, proj) {
    for (const p of SP.values()) { if (!p.leir) continue; const q = proj(p.leir.x, p.leir.y); if (!q) continue; const F = farger(p.info.farge, p.info.på);
      if (typeof bakÅs === 'function' && bakÅs(q)) continue;
      g.save(); g.font = '600 13px "Cormorant Garamond",serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(15,11,7,.85)';
      const t = (p.info.selskap || p.info.navn) + (p.info.på ? '' : ' · borte'); g.strokeText(t, q[0], q[1] - 26); g.fillStyle = F.tekst; g.fillText(t, q[0], q[1] - 26); g.restore(); }
    // merkene der du blir beskutt
    if (BESKUTT.length) { const t = nå(); for (const m of BESKUTT) { if (m.til <= t) continue; const q = proj(m.x, m.y); if (!q) continue;
      g.save(); g.strokeStyle = '#e0604a'; g.lineWidth = 2.5; g.beginPath(); g.arc(q[0], q[1], 17, 0, 6.2832); g.stroke(); g.fillStyle = '#e0604a'; g.beginPath(); g.arc(q[0] + 15, q[1] - 15, 7, 0, 6.2832); g.fill();
      g.fillStyle = '#1c170f'; g.font = '700 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', q[0] + 15, q[1] - 14.5); g.restore(); } }
  }

  // ---------- krigsvarselet øverst ----------
  // «Krig med Kari AS om 12 min» (NettSelskap.varsler() – reserve: diplomatiet og klokka) og «I krig med Kari AS». Én rolig linje under
  // statuslinja; DOM skrives bare når teksten endres. Et trykk åpner «Spill sammen».
  let KL = null, klTekst = '', klUr = null;
  function varslerNå() {
    const N = rot.NettSelskap; if (!N) return [];
    try { if (typeof N.varsler === 'function') return N.varsler() || []; } catch (e) { /* reserven under */ }
    let t = NaN; try { t = tid; } catch (e) { /* utenfor spillet */ }
    try { return varslerFra(N.dipl, N.id, N.spillere, t); } catch (e) { return []; }
  }
  function krigslinjeNå() { if (!SP.size) return null; const iKrig = [...SP.values()].filter(p => p.info.forhold === 'krig').map(p => hvemAv(p.info)); return krigslinje(varslerNå(), iKrig); }
  function åpneDiplomati() { try { if (rot.NETT && NETT.åpen) NETT.åpen(true); else loggfør('Diplomatiet finner du under «Spill sammen» i menyen.'); } catch (e) { console.warn('diplomati', e); } }
  function oppdaterKrigslinje() {
    if (!rot.document) return; const k = krigslinjeNå(), tekst = k ? k.klasse + '|' + k.tekst : '';
    if (tekst === klTekst) return; klTekst = tekst;
    if (!KL) { if (!k) return; const css = document.createElement('style');
      css.textContent = `#krigslinje{ position:fixed; z-index:6; left:50%; transform:translateX(-50%); top:calc(var(--topp, 58px) + 6px); max-width:min(520px, calc(100vw - 24px)); box-sizing:border-box; display:none;
  padding:3px 12px 3px 10px; background:rgba(22,18,12,.9); border:1px solid #6a5f42; border-left:4px solid #e0b53a; border-radius:3px; color:var(--ink, #e7dcc3); font:600 14.5px "Cormorant Garamond", serif;
  white-space:nowrap; overflow:hidden; text-overflow:ellipsis; cursor:pointer; }
#krigslinje.på{ display:block; } #krigslinje.krig{ border-left-color:#e0604a; }
body.foto #krigslinje, body.ikontrollrom #krigslinje, body.ikamera #krigslinje{ display:none; }
body.kompass3d #krigslinje{ top:calc(var(--topp, 58px) + 52px); }
body.kort #krigslinje{ font-size:13px; padding:2px 9px 2px 7px; max-width:calc(100vw - 16px); top:calc(var(--topp, 44px) + 6px); }
body.kort.kompass3d #krigslinje{ top:calc(var(--topp, 44px) + 60px); left:8px; transform:none; max-width:calc(100vw - 128px); }
body.kort.krigsl #logg{ top:calc(var(--topp, 44px) + 48px); } body.kort.kompass3d.krigsl #logg{ top:calc(var(--topp, 44px) + 102px); }`;
      document.head.appendChild(css); KL = document.createElement('button'); KL.id = 'krigslinje'; KL.type = 'button'; KL.setAttribute('role', 'status'); KL.title = 'Trykk for diplomatiet'; KL.onclick = åpneDiplomati; document.body.appendChild(KL); }
    KL.textContent = k ? k.tekst : ''; KL.className = k ? 'på ' + k.klasse : '';
    // på telefon ligger loggen øverst til venstre: den flyttes en linje ned mens krigslinja vises
    document.body.classList.toggle('krigsl', !!k);
  }
  function krigslinjeSnart() { if (klUr || !rot.document) return; klUr = setTimeout(() => { klUr = null; try { oppdaterKrigslinje(); } catch (e) { console.warn('krigslinje', e); } }, 40); }

  // ---------- trykk på de andres ting: et lite panel (panelet nede til venstre) med selskap, forhold, pålogget/borte og «Diplomati» ----------
  function diplomatiKnapp() { const b = document.createElement('button'); b.type = 'button'; b.id = 'spdipl'; b.textContent = 'Diplomati'; b.title = 'Åpner «Spill sammen»: krig, fred, allianse og handel'; b.onclick = åpneDiplomati; return b; }
  function visTing(p, hva) {
    const P = rot.document && document.getElementById('panel'); if (!P) { loggfør(`${hva ? hva + ' – ' : ''}${panelTekst(p.info)}.`); return; }
    try { if (typeof valgt !== 'undefined') valgt = null; if (rot.valgtKjoretoy && valgtKjoretoy() && rot.slippKjoretoy) slippKjoretoy(); } catch (e) { /* utenfor spillet */ }
    const T = tingPanel(p.info, hva), sett = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
    sett('pnavn', T.tittel); sett('psub', T.linjer.join(' · ')); sett('hint', p.info.forhold === 'krig' ? 'Dere er i krig: lagene dine skyter på lagene, kjøretøyene og leiren deres.' : 'Bare eieren styrer dette.');
    const M = document.getElementById('menn'); if (M) M.innerHTML = '';
    const H = document.getElementById('handl'); if (H) { H.innerHTML = ''; H.appendChild(diplomatiKnapp()); }
    P.classList.add('på'); P.dataset.spiller = p.id; tegnPåNytt();
  }
  // trykk i kartet (X, Y i kartets meter; r = hvor nær i meter): kjøretøy, så leirmerket, så et bygg
  function trykkTing(X, Y, r) {
    for (const p of SP.values()) for (const k of p.kj.values()) if (Math.hypot(X - k.x, Y - k.y) < r && visesKj(p, k)) {
      visTing(p, `${kjNavn(k.type, null).replace(/ \(.*$/, '')}${k.antall > 1 ? ' ×' + k.antall : ''}${k.skade > .02 ? `, ${Math.round((1 - k.skade) * 100)} % helse` : ''}`); return true; }
    for (const p of SP.values()) { if (!p.leir) continue;
      if (Math.hypot(X - p.leir.x, Y - p.leir.y) < r * 1.2) { const sk = p.leir.bygg.filter(b => b.hp != null && b.hp < .95).length; visTing(p, `Leiren: ${p.leir.bygg.length} bygg${sk ? `, ${sk} skadet` : ''}`); return true; }
      const b = p.leir.bygg.find(q => Math.hypot(X - q.x, Y - q.y) < Math.max(8, r * .7)); if (!b) continue;
      const B = rot.Leir && Leir.BYGG[b.type]; visTing(p, `${B ? B.navn : 'Bygg'} i leiren, ${Math.round((b.hp == null ? 1 : b.hp) * 100)} % helse`); return true; }
    return false;
  }

  function koble() {
    if (typeof KROKER === 'undefined') return;
    // ingen ordre til en annen spillers lag
    KROKER.kanOrdre.push(s => !(s && s.spøkelse));
    KROKER.lagTekst.push(s => (s && s.spøkelse ? panelTekst((SP.get(String(s.spiller)) || {}).info) : null));
    KROKER.tegn.push((g, vx0, vy1) => { try { tegn2d(g, vx0, vy1); } catch (e) { console.error('spillere 2d', e); } });
    KROKER.sim.push(dt => { if (SP.size) herj(dt); });
    // trykk på en annen spillers kjøretøy, leirmerke eller bygg: panelet med selskap, forhold, pålogget/borte og «Diplomati»
    KROKER.trykk.push((X, Y) => { if (!SP.size || typeof kam === 'undefined') return false;
      // et lag som står der (også en annen spillers), velges som vanlig av kartet – da tar vi ikke trykket
      try { for (const s of enheter()) if (Math.hypot(s.x - X, s.y - Y) / kam.m < 22 && (!VIS.taake || synlig(s))) return false; } catch (e) { /* utenfor spillet */ }
      return trykkTing(X, Y, Math.max(12, 14 * kam.m)); });
    // i 3D: trykk på bakken ved leiren, et bygg eller et kjøretøy
    if (KROKER.trykk3d) KROKER.trykk3d.push((X, Y) => (SP.size ? trykkTing(X, Y, 14) : false));
    // krigslinja øverst følger klokka (varselet teller ned): ett kall i sekundet, og DOM skrives bare når teksten endres
    if (rot.Takt && Takt.intervall) Takt.intervall(() => { if (SP.size || klTekst) oppdaterKrigslinje(); }, 1000); else setInterval(() => { if (SP.size || klTekst) oppdaterKrigslinje(); }, 1000);
    KROKER.sett3d.push((u, R) => { try { bygg3d(R); } catch (e) { console.error('spillere 3d', e); } });
    KROKER.ramme3d.push(R => { if (!R || !R.ut) return; if (nøkkel3dNå(R.ut) !== nøkkel3d || (M3 && M3.u !== R.ut)) { try { bygg3d(R); } catch (e) { console.error('spillere 3d', e); } } else if (M3 && M3.kj) plasserKj(R); });
    KROKER.tegn3d.push((g, proj) => { try { tegn3dOverlegg(g, proj); } catch (e) { /* overlegget er pynt */ } });
  }

  const api = Object.assign({}, regler, {
    sett, fjern, alle, fiende: fiendeSiden, utsnitt, påSkade: fn => { if (typeof fn === 'function') lyttere.push(fn); return () => { const i = lyttere.indexOf(fn); if (i >= 0) lyttere.splice(i, 1); }; },
    brukSkade, farge, treffSpøkelse, treffBygg, nedslag, sesAlltid: allierte, panelTekst: s => panelTekst((spiller(s) || {}).info),
    spiller: id => { const p = SP.get(String(id)); return p ? { id: p.id, info: Object.assign({}, p.info), lag: [...p.lag.values()], kjøretøy: [...p.kj.values()], leir: p.leir } : null; },
    // F2a: kjøretøy som mål, flagg, varsel og panel
    kjMål, kjFiender, treffKj, kj3d, krigslinje: krigslinjeNå, oppdaterKrigslinje, varsler: varslerNå, trykk: trykkTing, visTing: (id, hva) => { const p = SP.get(String(id)); if (p) visTing(p, hva); return !!p; },
    lagKnapper: (s, H) => { if (s && s.spøkelse && H) H.appendChild(diplomatiKnapp()); }, åpneDiplomati,
    beskutt: () => BESKUTT.filter(q => q.til > nå()).map(q => ({ x: q.x, y: q.y })), flaggBilde: id => { const p = SP.get(String(id)); return p ? flaggBilde(p) : null; },
    sjekk3d: () => (M3 ? { bygg: M3.bygg ? M3.bygg.count : 0, kasser: M3.kj ? M3.kj.count : 0, stenger: M3.stang ? M3.stang.count : 0, flagg: (M3.duker || []).length, flaggSted: (M3.flaggSted || []).slice() } : { bygg: 0, kasser: 0, stenger: 0, flagg: 0, flaggSted: [] }),
    _bygg3d: R => bygg3d(R),
    _lyttere: lyttere, _koble: koble
  });
  rot.Spillere = api;
  koble();
})(typeof globalThis !== 'undefined' ? globalThis : this);
