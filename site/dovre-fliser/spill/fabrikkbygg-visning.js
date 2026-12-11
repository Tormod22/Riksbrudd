'use strict';
/* FABRIKKBYGG – visningen (28. nov, ut10-fabrikkbygg). Reglene: spill/fabrikkbygg.js (window.Fabrikkbygg).
 *  - Plantegningen (Se inn) av et industribygg får raden «Ta i bruk som fabrikk (pris, tid)» – eller hvorfor det ikke går (bransjen har
 *    ingen maskiner, for langt fra leiren). Gjennom kommandolaget (KOMMANDO type «fabrikkbygg»). Når bygget er vårt: maskinene og om de går.
 *  - Maskinene blir bygg i leiren (L.bygg, type fb_<maskin>) ved møblene i huset; byggelaget setter dem i stand (jobb), så går de med de
 *    vanlige reglene (produksjon.js / baering.js): folk på «Maskiner», strøm fra leiren, råvaren og varene bæres fra og til lageret.
 *  - Kartet: «Din fabrikk · Sagbruk» over bygget og en prikk per maskin (grønn = går, gul = står). Fanen Produksjon: «Fabrikkbygg» med
 *    bygget, bransjen, maskinene, folkene og hvorfor de står. Fiender som angriper leiren skader maskinene som andre bygg (leir-visning.js).
 *  - 3D: maskinene beveger seg og lager lyd når de går (Maskiner.LIV for fb_<maskin>, spill/maskiner-visning.js).
 *  - Lagres per leir i «riksbrudd-fabrikkbygg» (hvilke hus som er fabrikker); maskinene selv lagres med leiren («riksbrudd-k2»).
 * window.FabrikkbyggSpill (tilstand, ta, slipp, html, kjør, lagre, lesInn, NØKKEL).
 */
(function () {
  const FB = window.Fabrikkbygg; if (!FB || typeof document === 'undefined') return;
  FB.registrer(window.Leir);
  const NØKKEL = 'riksbrudd-fabrikkbygg', TEGNET = { n: 0 };
  const leirXY = () => { const s = window.OppstartSpill && OppstartSpill.tilstand && OppstartSpill.tilstand(); return s && s.leir ? { x: s.leir.x, y: s.leir.y } : null; };
  const leirId = () => { const l = leirXY(); return l ? Math.round(l.x) + ',' + Math.round(l.y) : ''; };
  let D = FB.nyLogg('');
  // (ut11-fabrikk2) FABRIKKER LENGER UNNA (spill/fjernfabrikk.js): hus[nr].fjern er fabrikkens egen «leir» (maskiner, aggregat, lager, frakt);
  // FJERN = de levende objektene (husnr -> F), skrives tilbake til D ved lagring. SIST = det siste steget (status, mangler) per hus.
  const FF = window.Fjernfabrikk || null, FJERN = new Map(), SIST = new Map();
  function lesInn() { try { D = FB.lesLogg(localStorage.getItem(NØKKEL), leirId()); } catch (e) { D = FB.nyLogg(leirId()); }
    FJERN.clear(); SIST.clear(); if (FF) for (const [i, o] of Object.entries(D.hus)) if (o.fjern) { const F = FF.fraJSON(o.fjern); if (F) FJERN.set(String(i), F); else delete o.fjern; } }
  function lagre() { D.leir = leirId(); for (const [i, F] of FJERN) if (D.hus[i]) D.hus[i].fjern = FF.tilJSON(F);
    try { localStorage.setItem(NØKKEL, JSON.stringify(D)); } catch (e) { /* sperret */ } }
  // (ut11-fabrikk2) STABIL BRANSJE: en overtatt fabrikk har lagret bransjen sin (Industri.fast bruker den – hallen, huspanelet og 3D sier det samme).
  // Eldre lagring uten ind: bransjen fra maskinene.
  function bransjeFor(i) { const o = D.hus[i]; if (!o) return 0; if (o.ind > 0) return o.ind | 0; const l = L(), b = l && o.maskiner && l.bygg.find(q => q.id === o.maskiner[0]), mt = b && Leir.BYGG[b.type] && Leir.BYGG[b.type].maskinType;
    for (const [ind, ms] of Object.entries(FB.MASKINER)) if (mt && ms.includes(mt)) return +ind; return 0; }
  const L = () => { try { return window.LeirSpill && LeirSpill.tilstand ? LeirSpill.tilstand() : null; } catch (e) { return null; } };
  const kroner = v => (window.Oppstart && Oppstart.kroner ? Oppstart.kroner(v) : Math.round(v).toLocaleString('nb-NO') + ' kr');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const P2 = () => window.Plantegning2D || null;
  const midt = Pv => { let x = 0, y = 0; for (const p of Pv) { x += p[0]; y += p[1]; } return [x / Pv.length, y / Pv.length]; };
  const areal = Pv => { let A = 0; for (let k = 0; k < Pv.length; k++) { const a = Pv[k], b = Pv[(k + 1) % Pv.length]; A += a[0] * b[1] - b[0] * a[1]; } return Math.abs(A) / 2; };
  // bransjen for et hus i plantegningen: fra modellens hall (samme som linja i plantegningen), ellers Industri.forHus
  function bransje(h) {
    const I = window.Industri; if (!I || !h) return 0;
    try { const F = h.m && window.Plantegning ? Plantegning.figur(h.m, 1) : null; if (F) for (const r of F.rom) for (const t of I.ALLE) if (I.IND[t].hall === r.rolle) return t; } catch (e) { /* uten modell */ }
    try { const f = I.forHus && I.forHus(h.e, h.Pv); return f ? f.ind : 0; } catch (e) { return 0; }
  }
  // (11. des) bygg der Matrikkelen sier noe annet (brannstasjon, tilfluktsrom, garasje, politi …) er ikke fabrikker – de har sin egen funksjon
  const ikkeFabrikk = e => { const k = +(e && e.mt) || 0, kl = k && window.Bygningstype && Bygningstype.klasse(k, 1000); return !!kl && kl !== 'industri' || [822, 825, 829, 431, 439, 441, 449].includes(k); };
  const industriBygg = h => !!h && h.e && !ikkeFabrikk(h.e) && (h.e.t === 6 || h.e.t === 12 || (h.info && (h.info.kl === 'industri' || h.info.kl === 'lager')));
  // møblene i huset i kartets meter (modellen står i husets egne akser fra h.o)
  function møbler(h) { const ut = []; try { const F = Plantegning.figur(h.m, 1), [ox, oy] = h.o || [0, 0];
    for (const q of F.møbler) { const [a, b, c] = q.P; ut.push({ type: q.type, x: ox + (a[0] + c[0]) / 2, y: oy + (a[1] + c[1]) / 2, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }); } } catch (e) { /* uten modell */ } return ut; }
  function vurder(i) {
    const h = P2() && P2().hus(i); if (!h) return { feil: 'Bygget er ikke lastet.' }; const l = leirXY(); if (!l) return { feil: 'Ingen leir ennå.' };
    const c = midt(h.Pv), ind = bransje(h), A = h.A || areal(h.Pv);
    // (ut11-fabrikk2) STABIL BRANSJE: er bransjen bare anslått foreløpig (kartdataene leses), venter knappen – ellers kunne fabrikken få
    // en bransje som skifter når dataene er lest (Egersund: mathallen var «sagbruk» de første sekundene, så «mølle»)
    if (!D.hus[i] && window.IndustriSpill && IndustriSpill.foreløpig && IndustriSpill.foreløpig(i)) return { feil: 'Leser kartdataene for bygget …', venter: true };
    const v = FB.kanTa({ ind, avstand: Math.hypot(c[0] - l.x, c[1] - l.y), alt: !!D.hus[i], revet: !!(window.HUS_BORT && HUS_BORT.has(+i)) });
    return { h, c, ind, A, v, mt: FB.maskinerFor(ind, A), I: FB.istand(FB.maskinerFor(ind, A)), d: Math.hypot(c[0] - l.x, c[1] - l.y), fjern: !!(V0(v) && v.fjern && FF) };
  }
  const V0 = v => !!(v && v.ok);
  // i testene settes maskinene i stand straks (ingenting skjer av seg selv); FabrikkbyggSpill.test = true gir den vanlige jobben
  const straks = () => !!navigator.webdriver && api.test !== true;
  function ta(i) {
    const V = vurder(i); if (V.feil) return { feil: V.feil }; if (!V.v.ok) return { feil: V.v.feil };
    const l = L(); if (!l) return { feil: 'Leiren finnes ikke.' };
    if (V.I.kr > 0 && !(window.OppstartSpill && OppstartSpill.betal(V.I.kr))) return { feil: `Ikke nok penger til å sette maskinene i stand (${kroner(V.I.kr)}).` };
    const id0 = Math.max(0, ...l.bygg.map(b => b.id)) + 1, B = FB.lagBygg({ ind: V.ind, areal: V.A, møbler: møbler(V.h), c: V.c, hus: +i, id0, straks: straks() });
    if (V.fjern) return taFjern(i, V, B);
    l.bygg.push(...B); const I = window.Industri;
    D.hus[i] = { ind: V.ind, maskiner: B.map(b => b.id), navn: I ? I.tekst(V.ind, 'Fabrikk') : 'Fabrikk', c: V.c.map(Math.round), tid: typeof tid !== 'undefined' ? tid : 0 };
    lagre(); if (window.LeirSpill && LeirSpill.lagre) LeirSpill.lagre(); if (typeof skitten !== 'undefined') skitten = true;
    const navn = B.map(b => FB.NAVN[Leir.BYGG[b.type].maskinType] || b.type).join(' og ').toLowerCase();
    return `Bygget er tatt i bruk som fabrikk: ${navn}. Istandsetting ${kroner(V.I.kr)}` + (B.some(b => b.igjen > 0) ? ` – byggelaget setter maskinene i stand (ca. ${String(V.I.timer).replace('.', ',')} t arbeid).` : '.') + ' Sett folk på «Maskiner».';
  }
  // (ut11-fabrikk2) en fabrikk lenger unna: maskinene i fabrikkens egen «leir», en utpost for de stasjonerte folkene
  function taFjern(i, V, B) {
    const F = FF.ny({ d: V.d, maskiner: B }), I = window.Industri, navn = I ? I.tekst(V.ind, 'Fabrikk') : 'Fabrikk';
    let U = null; try { U = window.Utpost ? Utpost.lag(V.c[0], V.c[1], `${FB.NAVN[Leir.BYGG[B[0].type].maskinType] || 'Fabrikk'} (fabrikk)`, { hus: +i, jobb: 'vakt' }) : null; } catch (e) { U = null; }
    F.utpost = U ? U.id : null; FJERN.set(String(i), F);
    D.hus[i] = { ind: V.ind, maskiner: B.map(b => b.id), navn, c: V.c.map(Math.round), tid: typeof tid !== 'undefined' ? tid : 0, fjern: FF.tilJSON(F) };
    lagre(); if (typeof skitten !== 'undefined') skitten = true;
    const mn = B.map(b => FB.NAVN[Leir.BYGG[b.type].maskinType] || b.type).join(' og ').toLowerCase();
    return `Bygget er tatt i bruk som fabrikk: ${mn}, ${km(V.d)} fra leiren. Istandsetting ${kroner(V.I.kr)}. Fabrikken trenger stasjonerte folk (de bor der), egen strøm (aggregat og diesel, eller strømnettet) og frakt (lastebil) – se raden i plantegningen eller fanen Produksjon.`;
  }
  const km = d => (d < 1000 ? Math.round(d / 10) * 10 + ' m' : (Math.round(d / 100) / 10).toString().replace('.', ',') + ' km');
  // handlingene ved en fabrikk lenger unna: aggregat, dieseltank, kabel til nettet, send folk dit
  function handling(i, hva) {
    const F = FJERN.get(String(i)), o = D.hus[i]; if (!F || !o) return { feil: 'Bygget er ikke en fabrikk lenger unna.' };
    if (FF.KAN_KJØPE.includes(hva)) { const B = Leir.BYGG[hva]; if (F.L.bygg.some(b => b.type === hva)) return { feil: `Fabrikken har alt ${hva === 'aggregat' ? 'et aggregat' : hva === 'fyrkjele' ? 'en fyrkjele' : 'en dieseltank'}.` };
      if (!(window.OppstartSpill && OppstartSpill.betal(B.pris))) return { feil: `Ikke nok penger (${kroner(B.pris)}).` };
      const k = FF.kjøp(F, hva, o.c[0] + 6, o.c[1] + 6); if (k.feil) { OppstartSpill.gi(B.pris); return k; } if (straks()) k.bygg.igjen = 0; lagre();
      return `${B.navn} ved fabrikken (${kroner(B.pris)}) – de stasjonerte folkene setter ${hva === 'fyrkjele' ? 'den' : 'det'} opp.` + (hva === 'fyrkjele' ? ' Den brenner flisen fra saga (ingen diesel), men trenger flis for å komme i gang.' : ''); }
    if (hva === 'nett') { if (F.nett) return { feil: 'Fabrikken er alt koblet til strømnettet.' }; if (!(window.OppstartSpill && OppstartSpill.betal(FF.nettPris()))) return { feil: `Ikke nok penger (${kroner(FF.nettPris())}).` };
      F.nett = true; lagre(); return `Fabrikken er koblet til strømnettet (${kroner(FF.nettPris())}). Det gir strøm så lenge nettet virker.`; }
    if (hva === 'folk') { const Fo = window.FolkSpill && FolkSpill.tilstand(), U = window.Utpost && F.utpost ? Utpost.finn(F.utpost) : null; if (!Fo || !U) return { feil: 'Fant ikke folkene eller utposten.' };
      const FR = window.FolkRegler, ledige = Fo.personer.filter(p => !Utpost.hvor(p.id) && !p.borte && (!FR || FR.arbeidsfør(p))).sort((a, b) => (a.oppgave === 'maskin' ? -1 : 0) - (b.oppgave === 'maskin' ? -1 : 0) || (b.oppgave === 'fri') - (a.oppgave === 'fri'));
      if (ledige.length < 2) return { feil: 'Leiren har ikke to ledige folk å sende (noen må bli igjen).' };
      const sendt = []; for (const p of ledige.slice(0, 2)) if (Utpost.tildel(p, U.id)) sendt.push(p.navn.split(' ')[0]);
      return sendt.length ? `${sendt.join(' og ')} reiser til fabrikken og bor der.` : { feil: 'Fikk ikke sendt noen.' }; }
    return { feil: 'Ukjent valg.' };
  }
  function slipp(i) { const o = D.hus[i]; if (!o) return { feil: 'Bygget er ikke en fabrikk.' }; const l = L();
    { const F = FJERN.get(String(i)); if (F) { try { if (F.utpost && window.Utpost) Utpost.fjern(F.utpost); } catch (e) { /* uten utpost */ } FJERN.delete(String(i)); SIST.delete(String(i)); } }
    if (l) for (let k = l.bygg.length - 1; k >= 0; k--) if (l.bygg[k].fabrikk === +i) l.bygg.splice(k, 1);
    delete D.hus[i]; lagre(); if (window.LeirSpill && LeirSpill.lagre) LeirSpill.lagre(); if (typeof skitten !== 'undefined') skitten = true; return 'Fabrikken er gitt opp – maskinene står igjen i bygget.'; }
  // kommandolaget
  function registrer() { const K = window.Kommando; if (!K || !K.registrer) return false;
    if (!K.finnes('fabrikkbygg')) K.registrer('fabrikkbygg', { leir: true,
      sjekk: k => { if (k.slipp) return D.hus[k.hus] ? null : 'Bygget er ikke en fabrikk.'; if (k.handling) return FJERN.has(String(k.hus)) ? null : 'Bygget er ikke en fabrikk lenger unna.'; const V = vurder(k.hus); if (V.feil) return V.feil; if (!V.v.ok) return V.v.feil;
        const sp = window.OppstartSpill && OppstartSpill.tilstand ? OppstartSpill.tilstand() : null; return sp && sp.penger < V.I.kr ? `Ikke nok penger til å sette maskinene i stand (${kroner(V.I.kr)}).` : null; },
      utfør: k => (k.slipp ? slipp(k.hus) : k.handling ? handling(k.hus, k.handling) : ta(k.hus)), beskriv: k => (k.slipp ? 'gir opp en fabrikk' : k.handling ? 'ordner noe ved en fabrikk lenger unna' : 'tar et industribygg i bruk som fabrikk') });
    return true; }
  const kjør = k => { registrer(); const r = window.KOMMANDO ? KOMMANDO(k) : window.Kommando ? Kommando.utfør(k, {}) : { ok: false, feil: 'Kommandolaget mangler.' };
    if (typeof logg === 'function') logg(r.ok ? (typeof r.svar === 'string' ? r.svar : (r.svar && r.svar.tekst) || 'OK.') : r.feil); return r; };

  // status per maskin (fra produksjon-visning.js)
  const status = id => { try { const s = window.ProduksjonSpill && ProduksjonSpill.status ? ProduksjonSpill.status()[id] : null; return s || null; } catch (e) { return null; } };
  function maskinTekst(id, hus) {
    const F = hus !== undefined ? FJERN.get(String(hus)) : null;
    if (F) { const b = F.L.bygg.find(q => q.id === id); if (!b) return null; const B = Leir.BYGG[b.type], navn = FB.NAVN[B.maskinType] || B.navn;
      if (b.igjen > 0) return { navn, tekst: `settes i stand (${Math.round(Leir.framdrift ? Leir.framdrift(b) * 100 : 0)} %)`, går: false, b };
      const s = (SIST.get(String(hus)) || { status: {} }).status[id]; return { navn, tekst: s ? (s.går ? s.tekst : s.tekst || 'står') : 'venter', går: !!(s && s.går), folk: s ? s.folk : 0, b }; }
    const l = L(), b = l && l.bygg.find(q => q.id === id); if (!b) return null; const B = Leir.BYGG[b.type], navn = FB.NAVN[B.maskinType] || B.navn;
    if (b.igjen > 0) return { navn, tekst: `settes i stand (${Math.round(Leir.framdrift ? Leir.framdrift(b) * 100 : 0)} %)`, går: false };
    const s = status(id); return { navn, tekst: s ? (s.går ? 'går' : s.tekst || 'står') : 'venter', går: !!(s && s.går), folk: s ? s.folk : 0, b }; }

  // ---------- plantegningen: raden ----------
  // (ut10-fabrikkekte, prøvd på telefon) plantegningen på telefon skjuler <small> i radene og alle rader uten .viktig bak «Mer»: knappen
  // «Ta i bruk som fabrikk» og «Din fabrikk: Mølle går» var borte. Radene har nå data-viktig="1" (plantegning-visning.js merk()), og statusen står i et eget span (ikke small).
  { const css = document.createElement('style'); css.textContent = '#plan2d .fbstatus{ color:var(--ink-dim,#a69b82); font-size:.92em; }'; document.head.appendChild(css); }
  (window.PLAN2D_RAD = window.PLAN2D_RAD || []).push((h, n) => {
    if (!h || n !== 1 || !industriBygg(h)) return '';
    const o = D.hus[h.i];
    if (o && FJERN.has(String(h.i))) return fjernRad(h.i);
    if (o) { const M = o.maskiner.map(id => maskinTekst(id)).filter(Boolean);
      return `<div class="rad" id="fbrad" data-viktig="1"><b>Din fabrikk</b><span class="fbstatus">${esc(M.map(m => `${m.navn}: ${m.tekst}`).join(' · ') || 'maskinene er borte')}</span><button type="button" data-fb="slipp" data-hus="${h.i}">Gi opp fabrikken</button></div>`; }
    const V = vurder(h.i); if (V.venter) return `<div class="rad" id="fbrad" data-viktig="1"><span class="fbstatus">Leser kartdataene for bygget … (bransjen bestemmes én gang og huskes)</span></div>`; if (V.feil) return '';
    if (!V.v.ok) return `<div class="rad" id="fbrad"><span class="fbstatus">${esc(V.v.feil)}</span></div>`;
    const navn = V.mt.map(m => FB.NAVN[m]).join(' og ').toLowerCase();
    if (V.fjern) return `<div class="rad" id="fbrad" data-viktig="1"><button type="button" data-fb="ta" data-hus="${h.i}" title="Fabrikken ligger ${esc(km(V.d))} fra leiren: folk må bo der (de går ikke fram og tilbake), den trenger egen strøm (aggregat og diesel, eller strømnettet), og varene må fraktes til leiren.">Ta i bruk som fabrikk (${esc(km(V.d))} unna): ${esc(navn)} (${kroner(V.I.kr)}, ${String(V.I.timer).replace('.', ',')} t)</button><span class="fbstatus">trenger stasjonerte folk, egen strøm og frakt</span></div>`;
    return `<div class="rad" id="fbrad" data-viktig="1"><button type="button" data-fb="ta" data-hus="${h.i}" title="Maskinene (${esc(navn)}) settes i stand og kobles til leirens strøm. Sett folk på «Maskiner».">Ta i bruk som fabrikk: ${esc(navn)} (${kroner(V.I.kr)}, ${String(V.I.timer).replace('.', ',')} t)</button></div>`;
  });
  document.addEventListener('click', e => { const t = e.target && e.target.closest && e.target.closest('[data-fb]'); if (!t) return; e.preventDefault(); e.stopPropagation();
    const hva = t.dataset.fb; kjør(hva === 'slipp' ? { type: 'fabrikkbygg', hus: +t.dataset.hus, slipp: true } : hva === 'ta' ? { type: 'fabrikkbygg', hus: +t.dataset.hus } : { type: 'fabrikkbygg', hus: +t.dataset.hus, handling: hva }); if (typeof skitten !== 'undefined') skitten = true; }, true);

  // ---------- kartet: «Din fabrikk» og en prikk per maskin ----------
  if (typeof KROKER !== 'undefined') KROKER.tegn.push((g, vx0, vy1) => {
    const ider = Object.keys(D.hus); if (!ider.length || typeof kam === 'undefined' || kam.m > 30) return; const m = kam.m, sx = x => (x - vx0) / m, sy = y => (vy1 - y) / m;
    g.save(); g.font = '600 12px "Cormorant Garamond", Georgia, serif'; g.textAlign = 'center';
    for (const i of ider) { const o = D.hus[i]; if (!o.c) continue; const x = sx(o.c[0]), y = sy(o.c[1]); if (x < -80 || y < -40 || x > g.canvas.width + 80 || y > g.canvas.height + 40) continue;
      const M = o.maskiner.map(id => maskinTekst(id, FJERN.has(String(i)) ? i : undefined)).filter(Boolean), går = M.some(q => q.går), t = 'Din fabrikk · ' + (M[0] ? M[0].navn : '') + (FJERN.has(String(i)) && (SIST.get(String(i)) || {}).mangler && SIST.get(String(i)).mangler[0] ? ' – ' + SIST.get(String(i)).mangler[0] : '');
      const ty = window.Etikett ? Etikett.tekst(g, t, x, y - 14, -1, 2) : y - 14; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(t, x, ty); g.fillStyle = '#f0d79a'; g.fillText(t, x, ty);
      M.forEach((q, k) => { g.beginPath(); g.arc(x - (M.length - 1) * 6 + k * 12, ty + 7, 3.5, 0, 6.283); g.fillStyle = q.går ? '#6fbf73' : q.b && q.b.igjen > 0 ? '#9a8f78' : '#e8b04a'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1; g.stroke(); });
      void går; TEGNET.n++; }
    g.restore(); });

  // ---------- (ut11-fabrikk2) fabrikker lenger unna: raden, simuleringen ----------
  // ledige lastebiler i leiren (egne, uten oppdrag og uten ordre), minus dem som alt kjører for en fabrikk
  function ledigeBiler() { if (typeof KJORETOY === 'undefined') return 0; const n = KJORETOY.filter(k => k.side === 'blå' && (k.type === 'lastebil' || k.type === 'tømmerbil') && !k.oppdrag && !(k.sti && k.sti.length) && (k.antall || 1) > 0).length;
    let i = 0; for (const F of FJERN.values()) if (F.frakt && F.frakt.med === 'bil') i++; return Math.max(0, n - i); }
  function folkVed(F) { const U = F.utpost && window.Utpost ? Utpost.finn(F.utpost) : null; if (!U) return { alle: 0, her: 0, arbeider: 0 }; const n = U.nå || {};
    return { alle: U.folk.length, her: n.her || 0, arbeider: n.arbeider || 0 }; }
  // raden i plantegningen (og i fanen Produksjon): maskinene, hva som mangler, og knappene
  function fjernRad(i, iFane) {
    const o = D.hus[i], F = FJERN.get(String(i)); if (!o || !F) return ''; const S = SIST.get(String(i)) || { mangler: FF.mangler(F, { camp: L(), biler: ledigeBiler(), folk: folkVed(F) }, null, folkVed(F).alle, folkVed(F).her) };
    const M = o.maskiner.map(id => maskinTekst(id, i)).filter(Boolean), fo = folkVed(F), agg = F.L.bygg.find(b => b.type === 'aggregat'), tank = F.L.bygg.find(b => b.type === 'drivstofftank');
    const nett = Leir.nettKW && L() ? Leir.nettKW(L()) || 0 : 0, I = window.Industri;
    const lager = FF.varer(F).ut.concat(Object.keys(FF.varer(F).inn)).map(v => `${v} ${String(Math.round((F.L.lager[v] || 0) * 10) / 10).replace('.', ',')} m³`).join(', ');
    const knapper = [`<button type="button" data-fb="folk" data-hus="${i}" title="To ledige folk fra leiren reiser dit og bor der">Send 2 folk dit</button>`];
    if (!agg) knapper.push(`<button type="button" data-fb="aggregat" data-hus="${i}">Aggregat (${kroner(Leir.BYGG.aggregat.pris)})</button>`);
    if (agg && !tank) knapper.push(`<button type="button" data-fb="drivstofftank" data-hus="${i}">Dieseltank (${kroner(Leir.BYGG.drivstofftank.pris)})</button>`);
    const kjele = F.L.bygg.find(b => b.type === 'fyrkjele');
    if (!kjele && FF.varer(F).ut.includes('flis')) knapper.push(`<button type="button" data-fb="fyrkjele" data-hus="${i}" title="Brenner flisen fra saga: 30 kW uten diesel (1 folk)">Fyrkjele (${kroner(Leir.BYGG.fyrkjele.pris)})</button>`);
    if (!F.nett && nett > 0) knapper.push(`<button type="button" data-fb="nett" data-hus="${i}" title="Strøm fra nettet så lenge det virker">Koble til strømnettet (${kroner(FF.nettPris())})</button>`);
    knapper.push(`<button type="button" data-fb="slipp" data-hus="${i}">Gi opp fabrikken</button>`);
    const mangler = S.mangler && S.mangler.length ? `<span class="fbmangler">Mangler: ${esc(S.mangler.join(' · '))}</span>` : '<span class="fbmangler ok">Alt er på plass</span>';
    const linjer = [`${fo.alle} stasjonert${fo.alle === 1 ? '' : 'e'}${fo.alle ? ` (${fo.her} der, ${fo.arbeider} i arbeid)` : ''}`,
      `strøm: ${[agg ? (Leir.ferdig(agg) ? `aggregat, ${Math.round(F.L.drivstoff)} l diesel` : 'aggregatet settes opp') : '', kjele ? (Leir.ferdig(kjele) ? 'fyrkjele' : 'fyrkjelen settes opp') : '', F.nett ? (nett > 0 ? 'strømnettet' : 'nettet virker ikke') : ''].filter(Boolean).join(', ') || 'ingen'}`,
      `frakt: ${F.frakt ? (F.frakt.med === 'bil' ? 'lastebil' : 'bærere') + ` på vei, ${Math.max(1, Math.round(F.frakt.igjen))} min` : FF.fraktTekst(F, ledigeBiler())}`, lager ? 'lager: ' + lager : ''].filter(Boolean);
    const tittel = iFane ? `<b>${esc(o.navn || (I ? I.tekst(o.ind, 'Fabrikk') : 'Fabrikk'))}</b> <small>${esc(km(F.d))} fra leiren</small><br>` : `<b>Din fabrikk (${esc(km(F.d))} unna)</b>`;
    return `<div class="rad fabrikkbygg fbfjern" id="${iFane ? 'fbfane' + i : 'fbrad'}" data-fbhus="${i}" data-viktig="1">${tittel}<span class="fbstatus">${esc(M.map(m => `${m.navn}: ${m.tekst}`).join(' · ') || 'maskinene er borte')}</span>${mangler}<span class="fbstatus">${esc(linjer.join(' · '))}</span><span class="fbknapper">${knapper.join('')}</span></div>`;
  }
  { const css = document.createElement('style'); css.textContent = '.fbfjern .fbmangler{ display:block; color:#e8b04a; font-size:.92em; margin:2px 0; } .fbfjern .fbmangler.ok{ color:#8fc493; } .fbfjern .fbstatus{ display:block; } .fbfjern .fbknapper{ display:flex; flex-wrap:wrap; gap:4px; margin-top:4px; } .fbfjern .fbknapper button{ min-height:34px; }'; document.head.appendChild(css); }
  // hvert steg: fabrikkene lenger unna går med sine egne folk, sin egen strøm og frakten (spill/fjernfabrikk.js)
  const auto = () => !navigator.webdriver || api.test === true;
  let sistLagret = 0;
  if (typeof KROKER !== 'undefined' && FF) KROKER.sim.push(dt => {
    if (!FJERN.size || !(dt > 0)) return; const camp = L(); if (!camp) return;
    let sol = 1; try { const s = window.LeirSpill && LeirSpill.siste ? LeirSpill.siste() : null; if (s && Number.isFinite(s.sol)) sol = s.sol; } catch (e) { /* som dag */ }
    const nettKW = Leir.nettKW ? Leir.nettKW(camp) || 0 : 0;
    for (const [i, F] of FJERN) { const o = D.hus[i]; if (!o) continue;
      let fiender = 0; try { if (typeof ENHETER !== 'undefined') for (const e of ENHETER) if (e.side !== 'blå' && levende(e) && Math.hypot(e.x - o.c[0], e.y - o.c[1]) < FF.REGLER.fare) fiender++; } catch (e) { fiender = 0; }
      const r = FF.steg(F, dt, { folk: folkVed(F), tempo: 1, camp, biler: ledigeBiler(), nettKW, sol, fiender, røverTrekk: auto() ? ((typeof Tilfeldig !== 'undefined' && Tilfeldig.verden) ? Tilfeldig.verden() : .5) : undefined });
      SIST.set(i, r); for (const t of r.melding) if (typeof logg === 'function') logg(t); }
    if (performance.now() - sistLagret > 5000) { sistLagret = performance.now(); lagre(); if (window.LeirSpill && LeirSpill.lagre) LeirSpill.lagre(); }
  });

  // ---------- fanen Produksjon: «Fabrikkbygg» ----------
  function html() {
    const ider = Object.keys(D.hus); if (!ider.length) return ''; const I = window.Industri;
    let s = '<h3>Fabrikkbygg</h3>';
    for (const i of ider) { if (FJERN.has(String(i))) { s += fjernRad(i, true); continue; } const o = D.hus[i], M = o.maskiner.map(id => maskinTekst(id)).filter(Boolean);
      s += `<div class="rad fabrikkbygg" data-fbhus="${i}"><b>${esc(o.navn || (I ? I.tekst(o.ind, 'Fabrikk') : 'Fabrikk'))}</b><br><small>${o.c ? `${Math.round(Math.hypot(o.c[0] - (leirXY() || { x: 0 }).x, o.c[1] - (leirXY() || { y: 0 }).y))} m fra leiren · ` : ''}` +
        esc(M.map(m => `${m.navn}: ${m.tekst}` + (m.folk ? ` (${String(Math.round(m.folk * 10) / 10).replace('.', ',')} folk)` : '')).join(' · ')) + '</small></div>'; }
    return s;
  }
  if (window.ProduksjonSpill && ProduksjonSpill.html && !ProduksjonSpill.html.fabrikkbygg) { const før = ProduksjonSpill.html; ProduksjonSpill.html = (...a) => før(...a) + html(); ProduksjonSpill.html.fabrikkbygg = true; }

  // revne hus: fabrikken forsvinner
  Takt.intervall(() => { try { if (!window.HUS_BORT) return; for (const i of Object.keys(D.hus)) if (HUS_BORT.has(+i)) { slipp(i); if (typeof logg === 'function') logg('Fabrikkbygget er revet – maskinene er borte.'); } } catch (e) { /* neste gang */ } }, 2000);
  // ny leir / lagret spill: les inn på nytt
  window.addEventListener('riksbrudd-spill', () => { lesInn(); });
  lesInn();
  const api = { test: false, tegnet: () => TEGNET.n, tilstand: () => D, ta, slipp, vurder, html, kjør, registrer, lagre, lesInn, NØKKEL, bransje, bransjeFor, fjern: i => FJERN.get(String(i)) || null, sist: i => SIST.get(String(i)) || null, handling, fjernRad, ledigeBiler, folkVed };
  window.FabrikkbyggSpill = api;
})();
