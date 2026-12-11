// PUNKTER I KARTET, visningen (11. des 2026). Reglene: spill/punkter.js. Punktene (master, vindturbiner, bunkere, vanntårn, fjellhytter,
// campingplasser, skytebaner, gruver) ligger i hus-flisene (z13, laget «punkt»). Her:
//  - en liten buffer med punktene rundt kartet og rundt egne lag (hentFlis), så trykk og virkninger kan svare med en gang
//  - trykk i 2D (KROKER.trykk) åpner panelet nede til venstre: hva det er, hva det gjør, og «Ta i bruk» (kommandoen punktBruk)
//  - det som er tatt i bruk, lagres per leir i «riksbrudd-punkter» og virker gjennom HusfunksjonSpill (strøm, vann, radio);
//    bunkerne virker alltid for lag som står ved dem (vern), og skytebanen trener lag som står der
// Uten punktdata (eldre hus-release, testsiden) skjer ingenting.
(function () {
  'use strict';
  const PK = window.Punkter, HF = window.Husfunksjon; if (!PK || !HF || typeof KROKER === 'undefined') return;
  const NØKKEL = 'riksbrudd-punkter';
  const nå = () => (typeof tid !== 'undefined' ? tid : 0);
  const si = t => { if (typeof logg === 'function') logg(t); };
  const leirXY = () => { const S = window.OppstartSpill && OppstartSpill.tilstand(); return S && S.leir ? S.leir : null; };
  const leirId = () => { const l = leirXY(); return l ? Math.round(l.x) + ',' + Math.round(l.y) : ''; };
  const kroner = v => (window.Oppstart && Oppstart.kroner ? Oppstart.kroner(v) : Math.round(v).toLocaleString('nb-NO') + ' kr');
  const km = m => (m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km');
  let D = PK.nyLogg('');
  function lesInn() { let t = null; try { t = localStorage.getItem(NØKKEL); } catch (e) { /* sperret */ } D = PK.lesLogg(t, leirId()); return D; }
  function lagre() { D.leir = leirId(); try { localStorage.setItem(NØKKEL, JSON.stringify(D)); } catch (e) { /* sperret */ } }
  window.addEventListener('riksbrudd-spill', () => setTimeout(lesInn, 0));

  // ---------- bufferen ----------
  const BUF = new Map(), LEST = new Set(), VENTER = new Set();
  async function lesFlis(x, y) {
    const k = x + ',' + y; if (LEST.has(k) || VENTER.has(k) || typeof hentFlis !== 'function') return; VENTER.add(k);
    try { const t = await hentFlis('hus', 13, x, y); LEST.add(k); if (!t || !t.punkt) return; const sp = span(13), minx = G.x0 + x * sp, maxy = G.y0 - y * sp, f = sp / 4096;
      for (const o of t.punkt.obj) { const p = o.e && o.e.p; if (!p || p === 1 || !PK.TYPER[p] || !o.deler[0]) continue; const [a, b] = o.deler[0][0];
        const q = { p, x: Math.round(minx + a * f), y: Math.round(maxy - b * f), h: o.e.h || 0, n: o.e.n || '' }; q.k = PK.nøkkel(q); BUF.set(q.k, q); } }
    catch (e) { /* prøv igjen senere */ } finally { VENTER.delete(k); }
    if (BUF.size > 6000) { const n = BUF.size - 5000; let i = 0; for (const k2 of BUF.keys()) { if (i++ >= n) break; if (!D.brukt[k2]) BUF.delete(k2); } }
  }
  const flisVed = (X, Y) => { const sp = span(13); return [Math.floor((X - G.x0) / sp), Math.floor((G.y0 - Y) / sp)]; };
  function fyll() {
    if (typeof span !== 'function' || typeof G === 'undefined' || typeof LAGFILER === 'undefined' || !LAGFILER || !LAGFILER.hus) return;
    const vent = [];
    // kartet når du er nær nok til å se punktene
    if (typeof kam !== 'undefined' && kam.m < 14 && typeof VW !== 'undefined') { const [x0, y0] = flisVed(kam.x - VW / 2 * kam.m, kam.y + VH / 2 * kam.m), [x1, y1] = flisVed(kam.x + VW / 2 * kam.m, kam.y - VH / 2 * kam.m);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) <= 40) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) vent.push([x, y]); }
    // der egne lag står (bunker, skytebane) og rundt leiren
    if (typeof ENHETER !== 'undefined') for (const s of ENHETER) if (s.side === 'blå' && Number.isFinite(s.x)) vent.push(flisVed(s.x, s.y));
    const l = leirXY(); if (l) vent.push(flisVed(l.x, l.y));
    let n = 0; for (const [x, y] of vent) { if (LEST.has(x + ',' + y)) continue; if (n++ > 6) break; lesFlis(x, y); }
  }
  Takt.intervall(() => { try { fyll(); } catch (e) { /* neste gang */ } }, 1500);
  // (11. des, Ingrid r3 #11: «på 4 m/punkt synes ingenting, men et trykk på det tomme stedet åpner panelet») – kartflisene tegner punktene
  // fra nivå 13 (master og turbiner fra 12); lenger ute tegnes de her fra bufferen, litt mindre, så de synes der trykket virker
  if (typeof KROKER !== 'undefined' && KROKER.tegn) KROKER.tegn.push((g, vx0, vy1) => {
    if (typeof kam === 'undefined' || !(kam.m < 14) || typeof niva !== 'function' || typeof SPESIALMERKE === 'undefined' || !BUF.size) return; const z = niva(); if (z >= 13) return;
    const r = kam.m < 6 ? 7 : 6; g.save();
    for (const q of BUF.values()) { if (z >= 12 && (q.p === 2 || q.p === 3)) continue; const tegn = SPESIALMERKE[q.p]; if (!tegn) continue;
      const x = (q.x - vx0) / kam.m, y = (vy1 - q.y) / kam.m; if (x < -12 || y < -12 || x > VW + 12 || y > VH + 12) continue;
      g.save(); g.translate(x, y); g.fillStyle = 'rgba(28,22,13,.88)'; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.fill(); g.strokeStyle = '#d9a441'; g.lineWidth = 1.2; g.stroke();
      g.strokeStyle = g.fillStyle = '#f1ead9'; g.lineWidth = 1.1; g.lineCap = 'round'; tegn(g, r); g.restore(); }
    g.restore(); });

  // ---------- det som virker (HusfunksjonSpill spør) ----------
  function aktive() {
    const u = [];
    for (const k of Object.keys(D.brukt)) { const b = D.brukt[k]; if (Number.isFinite(+b.klar) && +b.klar > nå()) continue; const T = PK.TYPER[b.p]; if (!T || !T.funksjon) continue;
      u.push({ i: 'pk:' + k, f: T.funksjon, x: b.x, y: b.y, navn: b.n || T.navn }); }
    for (const q of BUF.values()) if (PK.TYPER[q.p].lokal) u.push({ i: 'pk:' + q.k, f: PK.TYPER[q.p].lokal, x: q.x, y: q.y, lokal: true, navn: PK.TYPER[q.p].navn });
    return u;
  }

  // ---------- ta i bruk (kommandoen punktBruk) ----------
  const istandTid = () => !navigator.webdriver || api.istandTest === true;
  function registrer() {
    const K = window.Kommando; if (!K || K.finnes('punktBruk')) return !!K;
    K.registrer('punktBruk', { leir: true,
      sjekk: k => { const q = BUF.get(k.punkt) || (D.brukt[k.punkt] && { ...D.brukt[k.punkt], k: k.punkt }); if (!q) return 'Finner ikke punktet i kartet.'; const l = leirXY(); if (!l) return 'Ingen leir ennå.';
        if (k.slipp) return D.brukt[k.punkt] ? null : 'Det er ikke i bruk.';
        const v = PK.kanTaIBruk(q, Math.hypot(q.x - l.x, q.y - l.y), D.brukt); if (!v.ok) return v.feil;
        const F = HF.FUNKSJON[PK.TYPER[q.p].funksjon], sp = window.OppstartSpill && OppstartSpill.tilstand(); return sp && sp.penger < F.kr ? `Ikke nok penger (${kroner(F.kr)}).` : null; },
      utfør: k => taIBruk(k), beskriv: k => (k.slipp ? 'slutter å bruke noe i kartet' : 'tar i bruk noe i kartet') });
    K.registrer('punktLet', { leir: true,
      sjekk: k => { const q = BUF.get(k.punkt); if (!q) return 'Finner ikke stedet i kartet.'; const nl = nærLag(q), v = PK.kanLete(q, nl.d, !!(D.lett || {})[k.punkt]); if (!v.ok) return v.feil;
        // (Ingrid r2 #3) letingen er en ordre til laget – den når ikke fram uten radiokontakt
        if (nl.s && typeof KROKER !== 'undefined' && !kanOrdreStille(nl.s)) return `${nl.s.navn} har ikke radiokontakt – ordren når ikke fram.`; return null; },
      utfør: k => letGjennom(k), beskriv: () => 'leter gjennom et sted i kartet' });
    return true;
  }
  function taIBruk(k) {
    if (k.slipp) { const b = D.brukt[k.punkt]; delete D.brukt[k.punkt]; lagre(); return `${b ? PK.TYPER[b.p].navn : 'Det'} er ikke lenger i bruk.`; }
    const q = BUF.get(k.punkt), T = PK.TYPER[q.p], F = HF.FUNKSJON[T.funksjon];
    if (F.kr > 0 && !(window.OppstartSpill && OppstartSpill.betal(F.kr))) return { feil: `Ikke nok penger (${kroner(F.kr)}).` };
    const b = { p: q.p, x: q.x, y: q.y, n: q.n || '', tid: nå() }; if (istandTid() && F.timer > 0) b.klar = Math.round(nå() + F.timer * 60);
    D.brukt[q.k] = b; lagre();
    return `${T.best || T.navn} settes i stand for ${kroner(F.kr)}${b.klar ? `, klart om ca. ${F.timer} t` : ''}: ${F.tekst}.`;
  }
  // nærmeste egne lag (også karakteren din) ved et punkt: { s, d }
  function nærLag(q) { let s = null, d = Infinity; if (typeof ENHETER !== 'undefined') for (const e of ENHETER) { if (e.side !== 'blå' || e.spøkelse || !Array.isArray(e.menn) || !e.menn.some(m => m.hp > 0)) continue; const a = Math.hypot(e.x - q.x, e.y - q.y); if (a < d) { d = a; s = e; } } return { s, d }; }
  // (11. des) en campingplass eller gruve gjennomsøkes én gang: funnet etter samme regler som husene (spill/leting.js), til leiren som der
  function letGjennom(k) {
    const q = BUF.get(k.punkt), T = PK.TYPER[q.p], L = nærLag(q); D.lett = D.lett || {}; D.lett[k.punkt] = true; lagre();
    const f = window.Leting && Leting.funn ? Leting.funn(T.let.kl, T.let.areal, PK.tall(k.punkt)) : { tomt: true };
    const fikk = window.LeteSpill && LeteSpill.ta ? LeteSpill.ta(f) : { tomt: true };
    const deler = []; if (fikk.mat) deler.push(`${fikk.mat} rasjoner mat`); for (const m of ['tre', 'betong', 'stål']) if (fikk[m]) deler.push(`${String(fikk[m]).replace('.', ',')} ${m === 'stål' ? 't stål' : 'm³ ' + m}`);
    if (fikk.diesel) deler.push(`${fikk.diesel} l diesel`); if (fikk.penger) deler.push(kroner(fikk.penger)); if (fikk.ting && fikk.ting.length) deler.push(`${fikk.ting.length} slags småting`);
    const hvem = L.s ? L.s.navn : 'Laget', sted = q.n ? `${T.navn.toLowerCase()} ${q.n}` : T.navn.toLowerCase();
    return deler.length ? `${hvem} lette gjennom ${sted} og fant ${deler.join(', ')} – det er lagt i leiren.` : `${hvem} lette gjennom ${sted}, men det var tomt.`;
  }
  const kjør = k => { registrer(); const r = window.KOMMANDO ? KOMMANDO(k) : Kommando.utfør(k, {}); if (typeof logg === 'function') { const t = r.ok ? (typeof r.svar === 'string' ? r.svar : null) : r.feil; if (t) logg(t); } return r; };

  // ---------- trykk i kartet og panelet ----------
  function nærmeste(X, Y, r) { let best = null, bd = r; for (const q of BUF.values()) { const d = Math.hypot(q.x - X, q.y - Y); if (d < bd) { bd = d; best = q; } } return best; }
  let valgtPunkt = null;
  function visPanel(q) {
    const T = PK.TYPER[q.p], b = D.brukt[q.k], l = leirXY(), d = l ? Math.hypot(q.x - l.x, q.y - l.y) : Infinity, F = T.funksjon ? HF.FUNKSJON[T.funksjon] : null;
    const $ = id => document.getElementById(id); if (!$('panel')) return;
    $('pnavn').textContent = q.n ? `${T.navn}: ${q.n}` : T.lang;
    const status = b ? (b.klar > nå() ? `settes i stand, klart om ${Math.max(1, Math.round((b.klar - nå()) / 60))} t` : 'i bruk') : null;
    $('psub').textContent = [q.h ? `ca. ${Math.round(q.h)} m høy` : null, l ? `${km(d)} fra leiren` : null, status].filter(Boolean).join(' · ');
    const H = $('handl'); H.innerHTML = ''; $('menn').innerHTML = '';
    const linje = document.createElement('small'); linje.id = 'punkttekst'; linje.style.cssText = 'flex:1 0 100%;color:#c9bd96'; linje.textContent = (b && F ? (b.klar > nå() ? 'Når den er klar: ' : 'Virker: ') + F.tekst : T.tekst.charAt(0).toUpperCase() + T.tekst.slice(1)) + '.' + (T.funksjon === 'mast' ? ' (Gjelder lag med feltradio – kjøp den i lagpanelet eller under Tropper.)' : ''); H.append(linje);
    if (F && !b) { const kn = document.createElement('button'); kn.type = 'button'; kn.id = 'punktbruk';
      const v = PK.kanTaIBruk(q, d, D.brukt); kn.textContent = `Ta i bruk (${kroner(F.kr)}, ca. ${F.timer} t)`; if (!v.ok) { kn.disabled = true; kn.title = v.feil; const sm = document.createElement('small'); sm.style.cssText = 'flex:1 0 100%'; sm.textContent = v.feil; H.append(kn, sm); }
      else { kn.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); kjør({ type: 'punktBruk', punkt: q.k }); visPanel(q); }; H.append(kn); } }
    if (T.let) { const kn = document.createElement('button'); kn.type = 'button'; kn.id = 'punktlet'; const lett = !!(D.lett || {})[q.k], v = PK.kanLete(q, nærLag(q).d, lett);
      kn.textContent = lett ? 'Gjennomsøkt' : 'Let gjennom'; kn.disabled = !v.ok; if (!v.ok) kn.title = v.feil;
      kn.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); kjør({ type: 'punktLet', punkt: q.k }); visPanel(q); }; H.append(kn);
      if (!v.ok && !lett) { const sm = document.createElement('small'); sm.style.cssText = 'flex:1 0 100%'; sm.textContent = v.feil; H.append(sm); } }
    // (11. des, Jonas r2 #12, ønske) «Send et lag hit»: det nærmeste ledige laget (ikke deg selv) får marsjordre dit – gjennom kommandolaget;
    // ordre() melder selv om målet ligger i et tettsted
    if (T.let || T.lokal) { const ledig = typeof ENHETER !== 'undefined' ? ENHETER.filter(e => e.side === 'blå' && !e.karakter && !e.spøkelse && !e.leirvakt && !e.sti && Array.isArray(e.menn) && e.menn.some(m => m.hp > 0)).sort((a, c) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(c.x - q.x, c.y - q.y))[0] : null;
      if (ledig && Math.hypot(ledig.x - q.x, ledig.y - q.y) > PK.REGLER.letR) { const kn = document.createElement('button'); kn.type = 'button'; kn.id = 'punktsend'; kn.textContent = `Send ${ledig.navn} hit`;
        kn.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); const r = window.KOMMANDO ? KOMMANDO({ type: 'ordre', lag: KOMMANDO.nid(ledig), x: q.x, y: q.y }) : null;
          if (r && r.ok === false && r.feil && typeof logg === 'function') logg(r.feil); visPanel(q); }; H.append(kn); } }
    if (b) { const kn = document.createElement('button'); kn.type = 'button'; kn.textContent = 'Slutt å bruke'; kn.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); kjør({ type: 'punktBruk', punkt: q.k, slipp: true }); visPanel(q); }; H.append(kn); }
    $('hint').textContent = 'Fra OpenStreetMap (© OpenStreetMap-bidragsytere, ODbL).';
    if (typeof valgt !== 'undefined') valgt = null; $('panel').classList.add('på'); valgtPunkt = q; if (typeof skitten !== 'undefined') skitten = true;
  }
  KROKER.trykk.push((X, Y) => { if (typeof kam === 'undefined' || kam.m > 9 || (typeof på3d !== 'undefined' && på3d)) return false; const q = nærmeste(X, Y, 12 * kam.m); if (!q) return false; visPanel(q); return true; });
  // i 3D: trykk innen 25 m fra en mast, turbin, bunker … (punktene står i 3D, spill/punkter3d.js)
  if (KROKER.trykk3d) KROKER.trykk3d.push((X, Y) => { if (!Number.isFinite(X) || !Number.isFinite(Y)) return false; const q = nærmeste(X, Y, 25); if (!q) return false; visPanel(q); return true; });

  // ---------- hvert spillminutt: trening på skytebanen og melding når noe er klart ----------
  const meldt = new Set(); let akk = 0, første = true;
  function minutt(dt) {
    for (const k of Object.keys(D.brukt)) { const b = D.brukt[k]; const klar = !(Number.isFinite(+b.klar) && +b.klar > nå()); if (!klar || meldt.has(k)) continue; meldt.add(k);
      if (!første) { const T = PK.TYPER[b.p], F = HF.FUNKSJON[T.funksjon]; si(`${T.best || T.navn}${b.n ? ' (' + b.n + ')' : ''} er satt i stand: ${F.tekst}.`); } }
    første = false;
    if (typeof ENHETER === 'undefined') return;
    const baner = [...BUF.values()].filter(q => PK.TYPER[q.p].trening); if (!baner.length) return;
    for (const s of ENHETER) { if (s.side !== 'blå' || !Array.isArray(s.menn) || s.sti || s.iKamp) continue;
      if (!baner.some(q => Math.hypot(q.x - s.x, q.y - s.y) <= PK.REGLER.treningR)) continue;
      for (const m of s.menn) if (m.hp > 0) m.erf = PK.trening(m.erf, dt); }
  }
  KROKER.sim.push(dt => { akk += dt; if (akk < 1) return; const d = akk; akk = 0; minutt(d); });

  // (11. des, Ingrid r2 #19) punktene innen r meter fra et sted (leirvalget): nærmeste av hver type, { navn, d }
  async function nærHer(X, Y, r = 3000) {
    if (typeof span !== 'function' || typeof G === 'undefined') return []; const [x0, y0] = flisVed(X - r, Y + r), [x1, y1] = flisVed(X + r, Y - r), ps = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) ps.push(lesFlis(x, y)); await Promise.all(ps);
    const best = {}; for (const q of BUF.values()) { const d = Math.hypot(q.x - X, q.y - Y); if (d > r || (best[q.p] && best[q.p].d <= d)) continue; best[q.p] = { p: q.p, d, x: q.x, y: q.y, navn: PK.TYPER[q.p].navn }; }
    return Object.values(best).sort((a, b) => a.d - b.d); }
  const api = { test: false, nærHer, istandTest: false, buffer: () => BUF, aktive, tilstand: () => D, lesInn, lagre, lesFlis, fyll, visPanel, kjør, registrer, taIBruk, valgt: () => valgtPunkt, NØKKEL, steg: minutt };
  window.PunkterSpill = api;
})();
