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
 *   Spillere.påSkade(fn)              fn({ til, mål: { lag: nid } | { bygg: id }, treff, fra }) når egen ild treffer en annen spiller
 *   Spillere.brukSkade(m)             en innkommende skade-melding: eget lag eller bygg tar skaden
 *   Spillere.farge(side, k)           brukes av sidefarge() i index.html for 'sp:x'
 * Spøkelsene flyttes ikke av marsjen (ingen s.sti), får ingen ordre (ordre() og KROKER.kanOrdre), lagres ikke (lagring.js), skyter ikke
 * hos deg og tar ingen skade hos deg (simulering.js sender treffet til påSkade).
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
    for (const k of kj || []) { if (!k || k.spøkelse || !okXY(k)) continue; const n = nid ? nid(k, kj) : k.nid; if (!okNid(n)) continue; ut.kjøretøy.push({ nid: n, type: k.type, x: rundt(k.x), y: rundt(k.y), mål: mål(k) });
      if (ut.kjøretøy.length >= REGLER.maksKj) break; }
    if (leir && Number.isFinite(leir.x)) { ut.leir = { x: rundt(leir.x), y: rundt(leir.y), bygg: [] };
      for (const b of (L && L.bygg) || []) { const B = BYGG && BYGG[b.type]; if (B && B.linje) continue; if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !okNid(b.id)) continue;
        ut.leir.bygg.push({ id: b.id, type: b.type, x: rundt(b.x), y: rundt(b.y), ret: Math.round((b.ret || 0) * 100) / 100, nivå: b.nivå || 1, hp: Math.round((b.hp == null ? 1 : b.hp) * 100) / 100 });
        if (ut.leir.bygg.length >= REGLER.maksBygg) break; } }
    return ut;
  }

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
  const lagNavn = (navn, info) => `${String(navn || 'Lag').slice(0, 40)} (${(info && info.navn) || 'spiller'})${info && info.på === false ? ' · borte' : ''}`;

  const regler = { REGLER, FORHOLD, erSp, idAv, fiende, sesAlltid, farger, pakkUtsnitt, hpListe, glid, nyttMål, panelTekst, lagNavn };
  if (typeof module !== 'undefined' && module.exports) { module.exports = regler; return; }

  // =====================================================================================================================
  // Visningen (nettleseren)
  // =====================================================================================================================
  const SP = new Map();   // id -> { id, side, info, lag: Map nid -> lag, kj: Map nid -> { nid, type, x, y, g, ... }, leir, byggNøkkel }
  const lyttere = [];
  let glider = null, nøkkel3d = '', meldt = new Map();
  const nå = () => (rot.performance ? performance.now() : Date.now());
  const enheter = () => (typeof ENHETER !== 'undefined' ? ENHETER : []);
  const tegnPåNytt = () => { try { skitten = true; } catch (e) { /* utenfor spillet */ } };
  const forholdAv = id => { const p = SP.get(String(id)); return p ? p.info.forhold : 'fred'; };
  const påAv = id => { const p = SP.get(String(id)); return p ? p.info.på !== false : true; };
  const spiller = x => SP.get(String(erSp(sideAv(x)) ? idAv(sideAv(x)) : x));

  function rensInfo(id, info) {
    const i = info || {};
    return { navn: String(i.navn || 'Spiller ' + id).slice(0, 30), selskap: String(i.selskap || '').slice(0, 40), farge: hex(i.farge) === null ? '#c9a24a' : String(i.farge),
      på: i.på !== false, forhold: FORHOLD[i.forhold] || 'fred' };
  }
  function nyttSpøkelse(p, l) {
    const menn = hpListe(l.menn, l.hp).map((hp, n) => ({ navn: 'Soldat ' + (n + 1), rolle: REGLER.roller[n] || 'rifle', hp, loy: 1 }));
    return { navn: lagNavn(l.navn, p.info), x: +l.x, y: +l.y, side: p.side, speider: l.type === 'speider', leder: 0, sti: null, steg: null, seg: 0, prog: 0, timerIgjen: 0,
      retning: -Math.PI / 2, menn, sikt: null, siktVed: [+l.x, +l.y], siktJobb: false, siktSkitten: false, her: null, planlegger: false,
      spøkelse: true, spiller: p.id, nid: l.nid, spType: l.type || null, spMål: Array.isArray(l.mål) ? l.mål : null, glid: null };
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
        else { s.glid = nyttMål(s.x, s.y, +l.x, +l.y, t); oppdaterMenn(s, l); s.spMål = Array.isArray(l.mål) ? l.mål : null; s.spType = l.type || null; s.spNavn = l.navn; }
        if (navnEndret || s.spNavn !== l.navn) { s.navn = lagNavn(l.navn, p.info); s.spNavn = l.navn; }
      }
      for (const [nid, s] of [...p.lag]) if (!sett.has(nid)) { taUt(s); p.lag.delete(nid); }
      // kjøretøyene (egen liste – ikke i KJORETOY: da ville kjøringen, dieselen og økonomien regnet dem)
      const kjSett = new Set();
      for (const k of (Array.isArray(u.kjøretøy) ? u.kjøretøy : []).slice(0, REGLER.maksKj)) {
        if (!k || k.nid == null || !Number.isFinite(+k.x) || !Number.isFinite(+k.y)) continue; const nid = String(k.nid); kjSett.add(nid);
        let o = p.kj.get(nid);
        if (!o) { o = { nid, type: String(k.type || 'lastebil'), x: +k.x, y: +k.y, retning: 0, glid: null }; p.kj.set(nid, o); }
        else o.glid = nyttMål(o.x, o.y, +k.x, +k.y, t);
        o.type = String(k.type || o.type);
      }
      for (const nid of [...p.kj.keys()]) if (!kjSett.has(nid)) p.kj.delete(nid);
      // leiren
      if (u.leir && Number.isFinite(+u.leir.x)) {
        const bygg = (Array.isArray(u.leir.bygg) ? u.leir.bygg : []).slice(0, REGLER.maksBygg).filter(b => b && Number.isFinite(+b.x) && Number.isFinite(+b.y));
        p.leir = { x: +u.leir.x, y: +u.leir.y, bygg };
        const k = p.leir.x + ',' + p.leir.y + ';' + bygg.map(b => b.id + ':' + b.type + ':' + b.x + ':' + b.y + ':' + b.ret + ':' + b.nivå).join('|');
        if (k !== p.byggNøkkel) p.byggNøkkel = k;
      } else if (u.leir === null) { p.leir = null; p.byggNøkkel = ''; }
    }
    // farge og «borte» på alle lagene: navnet følger med (fargen leses av sidefarge hver gang)
    if (navnEndret && !u) for (const s of p.lag.values()) s.navn = lagNavn(s.spNavn || s.navn, p.info);
    startGliding(); tegnPåNytt();
  }
  function fjern(id) {
    const p = SP.get(String(id)); if (!p) return false;
    for (const s of p.lag.values()) taUt(s);
    SP.delete(String(id)); tegnPåNytt(); return true;
  }
  const alle = () => [...SP.values()].map(p => ({ id: p.id, navn: p.info.navn, farge: p.info.farge, på: p.info.på, forhold: p.info.forhold }));

  // Spillere.fiende(a, b): lag eller sider
  const fiendeSiden = (a, b) => fiende(a, b, forholdAv, påAv);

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
    send({ til: b.spiller, mål: { lag: b.nid }, treff: Math.round(treff), fra: a && a.nid != null ? a.nid : a && rot.Kommando ? Kommando.nid(a, enheter()) : null });
    return true;
  }
  // et bygg i leiren til en annen spiller (artilleri, egne lag som herjer): treff gir REGLER.byggPerTreff hver hos eieren
  function treffBygg(a, id, byggId, treff) {
    const p = SP.get(String(id)); if (!p || !(treff > 0) || !fiendeSiden('blå', p.side)) return false;
    send({ til: p.id, mål: { bygg: byggId }, treff: Math.round(treff), fra: a && a.nid != null ? a.nid : null }); return true;
  }
  // artillerisalve slo ned i (x, y): bygg i leirene til spillere du er i krig med, innen REGLER.salveM, får treff
  function nedslag(x, y, treff, a) {
    let n = 0;
    for (const p of SP.values()) { if (!p.leir || !fiendeSiden('blå', p.side)) continue;
      for (const b of p.leir.bygg) { const d = Math.hypot(b.x - x, b.y - y); if (d > REGLER.salveM) continue; const t = Math.max(1, Math.round(treff * (1 - d / REGLER.salveM))); if (treffBygg(a, p.id, b.id, t)) n++; } }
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
      const sk = Math.floor(nå() / 1000), sist = meldt.get(s); if (sist === undefined || sk - sist >= REGLER.meldSek) { meldt.set(s, sk); if (typeof logg === 'function') logg(`${s.navn} ble beskutt av ${hvem}.`); }
      if (typeof simulering === 'function' && simulering().treff) simulering().treff(s, treff, a);
      tegnPåNytt(); try { if (typeof valgt !== 'undefined' && valgt === s && typeof visPanel === 'function') visPanel(); } catch (e) { /* utenfor spillet */ }
      return true;
    }
    if (m.mål.bygg != null) {
      const L = rot.LeirSpill && LeirSpill.tilstand(); if (!L || !rot.Leir) return false;
      const b = (L.bygg || []).find(q => String(q.id) === String(m.mål.bygg)); if (!b) return false;
      const B = Leir.BYGG[b.type] || {}, r = Leir.skade(L, b.id, treff * REGLER.byggPerTreff);
      if (typeof logg === 'function') logg(r === 'ødelagt' ? `${B.navn || 'Et bygg'} er ødelagt av ${hvem}!` : `${B.navn || 'Et bygg'} ble beskutt av ${hvem} (${Math.round((r || 0) * 100)} % helse).`);
      if (r === 'ødelagt' && LeirSpill.oppdater3d) LeirSpill.oppdater3d();
      if (LeirSpill.lagre) LeirSpill.lagre(); tegnPåNytt(); return true;
    }
    return false;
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

  // ---------- 2D ----------
  function byggHjørner(b) {
    if (rot.Leir && Leir.BYGG[b.type] && !Leir.BYGG[b.type].linje) { try { return Leir.hjørner(b); } catch (e) { /* ukjent type */ } }
    const c = Math.cos(b.ret || 0), s = Math.sin(b.ret || 0); return [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([u, v]) => [b.x + u * c - v * s, b.y + u * s + v * c]);
  }
  function tegn2d(g, vx0, vy1) {
    if (!SP.size) return; const m = kam.m, sx = X => (X - vx0) / m, sy = Y => (vy1 - Y) / m;
    const W = g.canvas.width / (rot.devicePixelRatio || 1) + 200, H = g.canvas.height / (rot.devicePixelRatio || 1) + 200;
    for (const p of SP.values()) {
      const F = farger(p.info.farge, p.info.på);
      if (p.leir) {
        const lx = sx(p.leir.x), ly = sy(p.leir.y);
        if (lx > -400 && ly > -400 && lx < W + 200 && ly < H + 200) {
          g.save();
          if (m < 12) for (const b of p.leir.bygg) { const P = byggHjørner(b); g.beginPath(); P.forEach(([X, Y], i) => (i ? g.lineTo(sx(X), sy(Y)) : g.moveTo(sx(X), sy(Y)))); g.closePath();
            g.globalAlpha = .35 + .5 * Math.max(0, Math.min(1, b.hp == null ? 1 : b.hp)); g.fillStyle = F.farge; g.fill(); g.globalAlpha = 1; g.strokeStyle = F.lys; g.lineWidth = 1.4; g.stroke(); }
          // leirens merke: en firkant med flagg i spillerens farge og navnet
          g.fillStyle = F.farge; g.strokeStyle = '#1c170f'; g.lineWidth = 1.5; g.beginPath(); g.rect(lx - 7, ly - 7, 14, 14); g.fill(); g.stroke();
          g.beginPath(); g.moveTo(lx, ly - 7); g.lineTo(lx, ly - 22); g.strokeStyle = '#e7dcc3'; g.stroke(); g.fillStyle = F.lys; g.fillRect(lx, ly - 22, 10, 7);
          g.font = '600 13px "Cormorant Garamond",serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(15,11,7,.85)';
          const t = (p.info.selskap || p.info.navn) + (p.info.på ? '' : ' · borte') + (p.info.forhold === 'krig' ? ' · krig' : p.info.forhold === 'allianse' ? ' · allianse' : '');
          const yT = rot.Etikett ? Etikett.tekst(g, t, lx, ly + 22, 1) : ly + 22;
          g.strokeText(t, lx, yT); g.fillStyle = F.tekst; g.fillText(t, lx, yT);
          g.restore();
        }
      }
      for (const k of p.kj.values()) {
        const x = sx(k.x), y = sy(k.y); if (x < -40 || y < -40 || x > W || y > H || !visesPunkt(p, k.x, k.y)) continue;
        if (rot.Merker) Merker.tegn(g, x, y, { forhold: Merker.forhold(p.side), slag: 'kjøretøy', type: k.type, farge: F.farge, r: 9 });
        else { g.fillStyle = F.lys; g.fillRect(x - 6, y - 4, 12, 8); }
      }
    }
  }

  // ---------- 3D: byggene og kjøretøyene som enkle kasser i spillerens farge (InstancedMesh, ingen nye lys) ----------
  // Claudes forslag: høyden på et bygg 3,2 m, kjøretøyet 4,5 × 2,2 × 2,2 m
  const BYGG_H = 3.2, KJ_MÅL = [4.5, 2.2, 2.2];
  let M3 = null;   // { bygg, kj, geo, mat, u }
  function rydd3d(R) {
    if (!M3) return; for (const m of [M3.bygg, M3.kj]) if (m) { R.scene.remove(m); }
    M3.geo.dispose(); M3.mat.dispose(); M3 = null;
  }
  function bygg3d(R) {
    const u = R && R.ut; if (!u || !rot.THREE) return;
    rydd3d(R); let nb = 0, nk = 0; for (const p of SP.values()) { nb += p.leir ? p.leir.bygg.length : 0; nk += p.kj.size; }
    if (!nb && !nk) { nøkkel3d = ''; return; }
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0, .5);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    M3 = { geo, mat, bygg: null, kj: null, u };
    const d = new THREE.Object3D(), c = new THREE.Color();
    // instanceColor lages selv i full størrelse (setColorAt på et nett med count 0 lager den for liten – da blir alt svart)
    const farget = (n, navn) => { const m = new THREE.InstancedMesh(geo, mat, n); m.name = navn; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); return m; };
    if (nb) { const m = farget(nb, 'spillere-bygg'); let i = 0;
      for (const p of SP.values()) { if (!p.leir) continue; c.set(farger(p.info.farge, p.info.på).lys);
        for (const b of p.leir.bygg) { const x = b.x - u.cx, y = b.y - u.cy; if (Math.abs(x) > u.S - 5 || Math.abs(y) > u.S - 5) continue;
          const B = rot.Leir && Leir.BYGG[b.type], f = B && B.fot ? B.fot : [-4, 4, -4, 4], k = 1 + ((b.nivå || 1) - 1) * .08;
          const ox = (f[0] + f[1]) / 2, oy = (f[2] + f[3]) / 2, cr = Math.cos(b.ret || 0), sr = Math.sin(b.ret || 0);
          d.position.set(x + ox * cr - oy * sr, y + ox * sr + oy * cr, (hoyde3d(b.x, b.y, u) - u.h0) * (R.EX || 1) - .05);
          d.rotation.set(0, 0, b.ret || 0); d.scale.set(Math.max(1, (f[1] - f[0]) * k), Math.max(1, (f[3] - f[2]) * k), BYGG_H * k * (b.hp == null ? 1 : .4 + .6 * Math.max(0, b.hp))); d.updateMatrix();
          m.setMatrixAt(i, d.matrix); m.setColorAt(i, c); i++; } }
      m.count = i; if (m.instanceColor) m.instanceColor.needsUpdate = true; R.scene.add(m); M3.bygg = m; }
    if (nk) { const m = farget(nk, 'spillere-kjøretøy'); m.count = 0; R.scene.add(m); M3.kj = m; plasserKj(R); }
    nøkkel3d = nøkkel3dNå(u);
  }
  function plasserKj(R) {
    if (!M3 || !M3.kj) return; const u = R.ut, m = M3.kj, d = new THREE.Object3D(), c = new THREE.Color(); let i = 0;
    for (const p of SP.values()) { c.set(farger(p.info.farge, p.info.på).lys);
      for (const k of p.kj.values()) { if (i >= m.instanceMatrix.count) break; const x = k.x - u.cx, y = k.y - u.cy; if (Math.abs(x) > u.S || Math.abs(y) > u.S || !visesPunkt(p, k.x, k.y)) continue;
        d.position.set(x, y, (hoyde3d(k.x, k.y, u) - u.h0) * (R.EX || 1)); d.rotation.set(0, 0, k.retning || 0); d.scale.set(...KJ_MÅL); d.updateMatrix();
        m.setMatrixAt(i, d.matrix); m.setColorAt(i, c); i++; } }
    m.count = i; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  const nøkkel3dNå = u => (u ? u.cx + ',' + u.cy : '') + '#' + [...SP.values()].map(p => p.id + p.info.farge + p.info.på + '/' + p.byggNøkkel + '/' + p.kj.size).join(';');
  function tegn3dOverlegg(g, proj) {
    for (const p of SP.values()) { if (!p.leir) continue; const q = proj(p.leir.x, p.leir.y); if (!q) continue; const F = farger(p.info.farge, p.info.på);
      if (typeof bakÅs === 'function' && bakÅs(q)) continue;
      g.save(); g.font = '600 13px "Cormorant Garamond",serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(15,11,7,.85)';
      const t = (p.info.selskap || p.info.navn) + (p.info.på ? '' : ' · borte'); g.strokeText(t, q[0], q[1] - 26); g.fillStyle = F.tekst; g.fillText(t, q[0], q[1] - 26); g.restore(); }
  }

  function koble() {
    if (typeof KROKER === 'undefined') return;
    // ingen ordre til en annen spillers lag
    KROKER.kanOrdre.push(s => !(s && s.spøkelse));
    KROKER.lagTekst.push(s => (s && s.spøkelse ? panelTekst((SP.get(String(s.spiller)) || {}).info) : null));
    KROKER.tegn.push((g, vx0, vy1) => { try { tegn2d(g, vx0, vy1); } catch (e) { console.error('spillere 2d', e); } });
    KROKER.sim.push(dt => { if (SP.size) herj(dt); });
    // trykk på leiren til en annen spiller (merket eller et bygg): hvem det er og forholdet, i loggen
    KROKER.trykk.push((X, Y) => { if (!SP.size || typeof kam === 'undefined') return false; const r = Math.max(12, 14 * kam.m);
      for (const p of SP.values()) { if (!p.leir) continue; const b = Math.hypot(X - p.leir.x, Y - p.leir.y) < r ? null : p.leir.bygg.find(q => Math.hypot(X - q.x, Y - q.y) < Math.max(8, 8 * kam.m));
        if (b === undefined) continue; const B = b && rot.Leir && Leir.BYGG[b.type];
        if (typeof logg === 'function') logg(`${B ? B.navn + ' i leiren til ' : 'Leiren til '}${panelTekst(p.info)}${b ? ` (${Math.round((b.hp == null ? 1 : b.hp) * 100)} %)` : ''}.`); return true; }
      return false; });
    KROKER.sett3d.push((u, R) => { try { bygg3d(R); } catch (e) { console.error('spillere 3d', e); } });
    KROKER.ramme3d.push(R => { if (!R || !R.ut) return; if (nøkkel3dNå(R.ut) !== nøkkel3d || (M3 && M3.u !== R.ut)) { try { bygg3d(R); } catch (e) { console.error('spillere 3d', e); } } else if (M3 && M3.kj) plasserKj(R); });
    KROKER.tegn3d.push((g, proj) => { try { tegn3dOverlegg(g, proj); } catch (e) { /* overlegget er pynt */ } });
  }

  const api = Object.assign({}, regler, {
    sett, fjern, alle, fiende: fiendeSiden, utsnitt, påSkade: fn => { if (typeof fn === 'function') lyttere.push(fn); return () => { const i = lyttere.indexOf(fn); if (i >= 0) lyttere.splice(i, 1); }; },
    brukSkade, farge, treffSpøkelse, treffBygg, nedslag, sesAlltid: allierte, panelTekst: s => panelTekst((spiller(s) || {}).info),
    spiller: id => { const p = SP.get(String(id)); return p ? { id: p.id, info: Object.assign({}, p.info), lag: [...p.lag.values()], kjøretøy: [...p.kj.values()], leir: p.leir } : null; },
    _lyttere: lyttere, _koble: koble
  });
  rot.Spillere = api;
  koble();
})(typeof globalThis !== 'undefined' ? globalThis : this);
