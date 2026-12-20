'use strict';
/* Riksbrudd – FORSVAR AV LEIREN I SPILLET (17. nov, brukeren – se spill/forsvar.js for reglene).
 *  ALARMEN: når røvere er på vei (SpilletSpill.T().aktiv), står det et banner øverst: hvor mange, fra hvilken kant, hvor langt unna og
 *   hvor lenge til de er framme (avstanden bare når noen faktisk ser dem – derfor lønner vakter, tårn og kameraer seg).
 *  «FORSVAR LEIREN»: ett trykk sender alle lag innen 3 km til stillinger på den siden fienden kommer fra – bak sandsekkvollene først –,
 *   lar dem grave seg ned, og gir dem regelen «hold stillingen» til angrepet er over. Folk på «vakt» blir Leirvakta, et eget lag.
 *  BEREDSKAPEN står i Leir-menyen (fanen Bygg): poeng, hva som mangler, og hva som hjelper mest.
 *  RAPPORTEN kommer i loggen når angrepet er over. window.ForsvarSpill. Alarmen setter ikke forsvaret av seg selv – du trykker.
 *  RUNDE 12: unntaket er når du spoler (60× eller mer, også ⏭) mens angrepet pågår, eller angriperne er nesten i leiren: da gjør lagene
 *   hjemme det selv (autoForsvar).
 */
(function () {
  // Felles tilfeldighet (M0 punkt 4, R16-E): alt som bestemmer hva som skjer, trekker fra verdens strøm (spill/tilfeldig.js),
  // så verden kan lagres og regnes likt på flere maskiner.
  const tilfV = (typeof Tilfeldig !== 'undefined' && Tilfeldig.verden) || Math.random;
  const FO = window.Forsvar; if (!FO) return;
  const R = FO.R, HOLD = { ild: 'fri', underlegen: 'kjemp', tap: 0, fram: 'nei' };
  const el = (t, a = {}, ...barn) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === 'klasse') e.className = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v); } e.append(...barn); return e; };
  const kn = (tekst, fn, a = {}) => { const b = el('button', a, tekst); b.onclick = fn; return b; };
  const leir = () => { const S = window.OppstartSpill && OppstartSpill.tilstand(); return S && S.leir ? S.leir : null; };
  // «snart framme» sies ikke mens angriperne (usett) er lenger unna enn dette (ca. 10 min marsj + litt) – Claudes tall
  const SNART_LANGT = 1500;
  const T = () => (window.SpilletSpill && SpilletSpill.klar && SpilletSpill.klar() ? SpilletSpill.T() : null);
  // (runde 8, kritikken: «ekte angrep på leiren bruker ikke røverbanneret») hvem som angriper leiren nå: røverbølgen, eller en angrepsgruppe
  // fra en motstander (spill/eskalering-visning.js) i fasen «angriper». Banneret, «Forsvar leiren», varselbrikka og rapporten bruker begge.
  const fraksjon = side => (window.Fraksjoner && Fraksjoner.FRAKSJONER[side] ? Fraksjoner.FRAKSJONER[side].navn : 'Fienden');
  function angrep() { const t = T();
    if (t && t.aktiv) { const r = ENHETER.filter(e => e.raid === t.aktiv && levende(e)); return r.length ? { id: 'r' + t.aktiv, nr: t.aktiv, røvere: true, navn: 'Røverne', lag: r } : null; }
    const ES = window.EskaleringSpill && EskaleringSpill.S ? EskaleringSpill.S() : null; if (!ES || !ES.gruppe) return null;
    for (const side of Object.keys(ES.gruppe)) { const G = ES.gruppe[side]; if (!G || !G.mål || !G.mål.leir || G.fase !== 'angriper') continue;
      const lag = ENHETER.filter(e => e.side === side && e.ai && G.lag.includes(e.navn) && levende(e)); if (lag.length) return { id: 'e' + side + Math.round(G.start || 0), side, røvere: false, navn: fraksjon(side), lag, G }; }
    return null; }
  const røvere = () => { const A = angrep(); return A ? A.lag : []; };
  const egne = () => ENHETER.filter(e => e.side === 'blå' && !e.karakter && !e.leirvakt && levende(e));
  const folk = () => (window.FolkSpill ? FolkSpill.tilstand() : null), fsv = () => (window.FolkSpill ? FolkSpill.forsvar() : { tårn: [], sekker: [], varsling: 0, vakter: 0 });
  const km = m => (m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m / 10) * 10 + ' m');
  let satt = false, sistV = NaN, settV = NaN, omSatt = { id: '', n: 0, t: -1e9 }, snap = null, vakt = null, sistAktiv = '', skade = null;
  // (kritikerløkka r1, Jonas: «Forsvar leiren nå» mot et ekte angrep ga «Øvelse: forsvaret er satt») – øvelse bare når du ba om en øvelse;
  // satt før røverne er på vei (morgenmøtet, varselet) er beredskap, og settes på nytt mot riktig kant når de drar ut (settFør)
  let øv = false, settFør = false;
  // (runde 4) det som skjer av seg selv (mot røverne i leiren, reparasjon, skadevarselet): ikke i testene (navigator.webdriver) uten ForsvarSpill.test
  const auto = () => !navigator.webdriver || !!(window.ForsvarSpill && ForsvarSpill.test);

  // ---------- beredskapen ----------
  function beredskap() { const L = leir(); if (!L) return null; const f = fsv(), t = T(), hjemme = egne().filter(s => Math.hypot(s.x - L.x, s.y - L.y) <= R.nær), ammo = hjemme.length && window.Forsyning ? hjemme.reduce((a, s) => a + Forsyning.ammo(s), 0) / hjemme.length : 1;
    const kam = window.KameraSpill ? KameraSpill.kameraer().reduce((m, c) => Math.max(m, c.r + Math.hypot(c.x - L.x, c.y - L.y)), 0) : 0;
    // (19. nov) et bemannet vakttårn ser røverne på 1,5 km (Spillet.Trussel.VARSEL.tårn)
    const tårnSer = f.tårn && f.tårn.length && window.Spillet && Spillet.Trussel.VARSEL ? Spillet.Trussel.VARSEL.tårn : 0;
    return FO.beredskap({ lag: hjemme.length, tårn: f.tårn.length, sekker: f.sekker.length, varsling: Math.max(f.varsling || 0, kam, tårnSer), vakter: f.vakter || 0, ammo, bølge: t && window.Spillet ? Spillet.Trussel.lag((t.bølge || 0) + (t.aktiv ? 0 : 1)) : 1 }); }

  // ---------- (kritikerløkka r1, 26. nov) REGLENE FOR DET SOM ER NYTT HER – alle tallene er Claudes forslag ----------
  //  vern: angriperne treffer et lag som står i forsvarsstillingen sin (innen «stilling» m fra plassen) med denne faktoren (de ligger i dekning
  //   og kjenner terrenget) – Ingrid: «fire leiesoldater, Leirvakta og et vakttårn tapte mot ett røverlag»
  //  voll: andelen treff et lag bak en sandsekkvoll tar (som i beredskapsteksten); ute: din karakter regnes som «ute» når hun står over «meter»
  //   fra leiren mens leiren angripes, og «nær» = meter til nærmeste angriper som gir et nytt varsel; stopp: sekunder en ⏭-linje står i banneret
  const AR = { vern: .75, stilling: 40, voll: .6, ute: { meter: 500, nær: 900 }, stopp: 9 };
  KROKER.ild.push((a, b) => { if (!satt || !b || b.side !== 'blå' || !b.forsvar || !a || a.side === 'blå') return 1;
    return Math.hypot(b.x - b.forsvar.x, b.y - b.forsvar.y) <= AR.stilling ? AR.vern : 1; });
  // ---------- (kritikerløkka r1) PROGNOSEN: «Med dette forsvaret: god / usikker / dårlig sjanse» (Forsvar.sjanse) ----------
  // Treff per runde på 200 m med de samme treffsjansene som kampen (Terreng.treffsjanse, lagenes våpen), vernet (stillingen, nedgravd, voll)
  // og angriperne: bølgen som pågår, ellers den som ventes (regnet som i spillet-visning.js/forsvar-kamp.js, uten å røre deres tilstand).
  const treffLag = menn => { if (!window.Terreng || !Terreng.treffsjanse) return 0; const d = (FO.SJANSE && FO.SJANSE.avstand) || 200; let t = 0; for (const m of menn) if (!(m.hp < 1)) t += Terreng.treffsjanse(m.våpen || m.rolle, d, {}); return t; };
  function ventetBølge() { const t = T(), TR = window.Spillet && Spillet.Trussel; if (!t || !TR || typeof ROLLER === 'undefined') return null; const nr = (t.bølge || 0) + 1, B = TR.BALANSE;
    const sold = egne().reduce((a, s) => a + s.menn.filter(m => m.hp >= 1).length, 0), f = window.SPILLREGLER ? SPILLREGLER.faktor.røvere : 1, tunge = (window.KJORETOY || []).some(k => k.side === 'blå' && (k.type === 'stridsvogn' || k.type === 'rakettartilleri'));
    const tak = Math.max(1, Math.ceil(sold / B.mennPerLag)) + (tunge ? 1 : 0), dagTak = 1 + Math.floor(Math.max(0, tid) / 1440 / B.dagerPerLag);
    let n = Math.max(1, Math.round(Math.min(TR.lag(nr), tak, dagTak) * f)); const klem = (v, a, b) => Math.max(a, Math.min(b, v)), menn1 = (k) => klem(Math.min(4 + 2 * nr, Math.ceil((sold * f + B.ekstra) / Math.max(1, k))), 5, 12);
    let mann = menn1(n); if (window.KampVarsel && auto()) { const v = KampVarsel.bølgeLag(nr, n, { soldater: sold, faktor: f }); if (v.tvunget) { n = v.n; mann = KampVarsel.bølgeMenn(menn1(1), n); } }
    const SF = window.SpilletSpill && SpilletSpill.FØRSTE; if (nr === 1 && SF && auto()) mann = Math.min(mann, SF.menn);
    const lett = nr === 1 && SF && SF.lett && window.Strid && Strid.BEVÆPNING && Strid.BEVÆPNING.lett;
    const menn = ROLLER.slice(0, mann).map((rolle, i) => { const v = lett ? Strid.BEVÆPNING.lett.våpen(rolle, i) : null; return v ? { rolle, våpen: v, hp: 1 } : { rolle, hp: 1 }; });
    return { nr, n, mann, lag: Array.from({ length: n }, () => ({ menn })) }; }
  function prognose() { const L = leir(); if (!L || !FO.sjanse) return null; const A = angrep(), lag = egne().filter(s => Math.hypot(s.x - L.x, s.y - L.y) <= R.hent);
    const vernFor = s => { let v = satt && s.forsvar ? AR.vern : 1; if (s.nedgravd && window.Feltarbeid && Feltarbeid.REGLER) v *= Feltarbeid.REGLER.vern; if (s.forsvar && s.forsvar.voll) v *= AR.voll; return v; };
    const e = lag.map(s => ({ treff: treffLag(s.menn), menn: s.menn.filter(m => m.hp >= 1).length, vern: vernFor(s) }));
    // Leirvakta: laget som står, ellers de som er satt på «vakt» (de tar opp våpen når du trykker «Forsvar leiren»)
    if (vakt && levende(vakt)) e.push({ treff: treffLag(vakt.menn), menn: vakt.menn.filter(m => m.hp >= 1).length, vern: vernFor(vakt) });
    else { const F = folk(), n = F && window.FolkRegler ? FO.vaktStørrelse(F.personer.filter(p => p.oppgave === 'vakt' && FolkRegler.arbeidsfør(p)).length) : 0;
      if (n) { const m = Array.from({ length: n }, (x, i) => ({ rolle: i ? 'rifle' : 'lagfører', hp: 1 })); e.push({ treff: treffLag(m), menn: n, vern: satt ? AR.vern : 1 }); } }
    const fi = A ? A.lag.filter(q => levende(q) && !q.trekker && !q.flykter).map(q => ({ treff: treffLag(q.menn), menn: q.menn.filter(m => m.hp >= 1).length })) : (ventetBølge() || { lag: [] }).lag.map(q => ({ treff: treffLag(q.menn), menn: q.menn.length }));
    if (!fi.length) return null; const f = fsv(); return FO.sjanse({ egne: e, fiender: fi, tårn: !!(f.tårn && f.tårn.length) }); }

  // ---------- sett forsvaret ----------
  // (19. nov) retningen fra dem du kjenner til; ellers fra startstedet i varselet (så banneret og varselet sier det samme, og ikke røper hvor de er)
  // (runde 8) inne i leiren sier stedet ingenting om retningen («fra sørøst» ble «fra sørvest» når de kom inn): da står den forrige
  // (kritikerløkka r2, Ingrid: «i stilling mot nord/nordvest» mens røverne kom fra sør) – ikke sett: der RUTA deres kommer inn mot leiren
  // (Forsvar.innfart), ikke startstedet (ruta kan svinge rundt en ås og komme inn fra en annen kant); uten rute startstedet. Ingen røvere
  // og ingen kjent kant: NaN (ukjent – forsvaret står da i ring rundt leiren).
  // (kritikerløkka r3, Jonas: «fra sørøst … sist sett 1,8 km SV», loggen «sørvest», og retningen skiftet sørvest → øst → sørøst) – ÉN kilde:
  // der de er nå (sett utenfor leiren), ellers der de sist ble sett (det banneret skriver som «sist sett»), ellers kanten ruta deres kommer
  // inn fra – den samme e.innfart som varselet i loggen brukte (spillet-visning.js), regnet av hovedlagene (ikke speiderne fra en annen kant).
  // Er de inne i leiren eller sist sett der, står den forrige retningen.
  const kommerFra = e => { const L = leir(); return e.innfart || (FO.innfart && L && FO.innfart(e.sti, L, e.seg || 0)) || e.fra || e; };
  const retn = v => (Number.isFinite(v) ? FO.retning(v) : 'ukjent kant');
  let kantLås = null;
  // himmelretningene rundt kompasset; nabo(p, q) = 45° fra hverandre
  const NABO = ['øst', 'nordøst', 'nord', 'nordvest', 'vest', 'sørvest', 'sør', 'sørøst'];
  const nabo = (p, q) => { const i = NABO.indexOf(p), j = NABO.indexOf(q); return i >= 0 && j >= 0 && (Math.abs(i - j) === 1 || Math.abs(i - j) === 7); };
  // kanten som alt er meldt for angrepet når retningen v er den samme eller nabohimmelretningen (loggen sa «kommer fra nordvest –
  // lagene flytter stillingene dit» og så «går i stilling mot vest»), ellers retningen selv
  const kantFor = v => { const r = FO.retning(v), k = kantLås && kantLås.tekst; return k && !/ og /.test(k) && (k === r || nabo(k, r)) && (tid - (kantLås.t || 0) < 720) ? k : r; };

  // den siste egne observasjonen av angriperne i dette angrepet (kartet, radioen, etterretningen, eller det banneret selv så): { x, y, tid }
  function sisteObs(r) { let s = null; const t0 = fra && Number.isFinite(fra.t) ? fra.t - 1 : -Infinity;
    for (const e of r) { const q = sistSettAv(e); if (q && q.tid >= t0 && q.tid <= tid && (!s || q.tid > s.tid)) s = q; }
    if (est && est.sistSett && est.sistSett.tid >= t0 && (!s || est.sistSett.tid > s.tid)) s = est.sistSett; return s; }
  function retningMotFienden() { const L = leir(), r0 = røvere(); if (!r0.length || !L) return sistV;
    const ute = p => Math.hypot(p.x - L.x, p.y - L.y) > R.mot.inne, k = r0.filter(e => kjent(e));
    let r = null;
    if (k.some(ute)) r = k.filter(ute).map(e => ({ x: e.x, y: e.y }));
    else if (k.length) { if (Number.isFinite(sistV)) return sistV; r = k.map(e => ({ x: e.x, y: e.y })); }
    else { const s = sisteObs(r0); if (s && ute(s)) r = [s]; else if (s && Number.isFinite(sistV)) return sistV; else { const h = r0.some(e => !e.prøver) ? r0.filter(e => !e.prøver) : r0; r = h.map(kommerFra); } }
    const x = r.reduce((a, e) => a + e.x, 0) / r.length, y = r.reduce((a, e) => a + e.y, 0) / r.length; if (Math.hypot(x - L.x, y - L.y) > 1) sistV = Math.atan2(y - L.y, x - L.x); return sistV; }
  function leirvakt(plass) { const F = folk(), L = leir(); if (!F || vakt || !window.FolkRegler) return null; const vakter = F.personer.filter(p => p.oppgave === 'vakt' && FolkRegler.arbeidsfør(p)), n = FO.vaktStørrelse(vakter.length); if (!n) return null;
    const s = nyttLag('Leirvakta', plass ? plass.x : L.x + 12, plass ? plass.y : L.y, 'blå'); s.menn = vakter.slice(0, n).map((p, i) => ({ navn: p.navn, rolle: i === 0 ? 'lagfører' : 'rifle', hp: 1, loy: p.lojal || .7, person: p.id })); s.leder = 0; s.leirvakt = true; s.strid = { ...HOLD, bev: 'standard' }; s.forsvar = plass || { x: s.x, y: s.y, voll: false };
    ENHETER.push(s); vakt = s; return s; }
  // laget står inne i et tettsted dere eier (garnison)
  function garnisonI(s) { try { if (typeof INFRA === 'undefined' || !INFRA || !INFRA.tettsted || !window.Garnison || typeof TETTSTEDER === 'undefined') return false;
    for (const by of INFRA.tettsted) { const b = by.bb, t = TETTSTEDER.get(by.e && by.e.id); if (!t || t.eier !== 'blå' || !b || s.x < b[0] || s.x > b[2] || s.y < b[1] || s.y > b[3]) continue; if (Garnison.inni(by, s.x, s.y)) return true; } } catch (e) { /* uten tettsteder */ } return false; }
  // (Ingrid r8 #1: «Forsvar leiren nå» tok Speidertropp 2 fra holdekontrakten i Oltedal) – et lag ved stedet til en kontrakt som pågår
  // (innen 700 m), blir der som en garnison
  const påKontrakt = s => { try { const A = window.SelskapSpill && SelskapSpill.aktive ? SelskapSpill.aktive() : []; return A.some(k => k.sted && k.sted.slag !== 'leir' && Math.hypot(s.x - k.sted.x, s.y - k.sted.y) <= 700); } catch (e) { return false; } };
  function sett(øvelse) { const L = leir(); if (!L) return { feil: 'Ingen leir.' }; const v = retningMotFienden(), f = fsv(), lag0 = egne().filter(s => Math.hypot(s.x - L.x, s.y - L.y) <= R.hent && !s.planlegger && !garnisonI(s) && !påKontrakt(s));
    { const kl = egne().filter(s => Math.hypot(s.x - L.x, s.y - L.y) <= R.hent && påKontrakt(s)); if (kl.length && !satt) logg(`${kl.map(s => s.navn).join(' og ')} ${kl.length > 1 ? 'er' : 'er'} på en kontrakt og blir der – send ${kl.length > 1 ? 'dem' : 'laget'} hjem selv om leiren trenger ${kl.length > 1 ? 'dem' : 'det'} mer.`); }
    // (11. des, Ingrid r4 #7: «2/3 lag går i stilling» regnet med Hentelag 1, som ikke hadde radiokontakt) – bare lag som kan få ordren
    const utenRadio = lag0.filter(s => !kanStille(s)), lag = lag0.filter(s => !utenRadio.includes(s));
    if (utenRadio.length && !satt) logg(`${utenRadio.map(s => s.navn).join(' og ')} har ikke radiokontakt og får ikke beskjed om å gå i stilling.`);
    // (Ingrid r2 #2: «Forsvar leiren nå» tok garnisonen ut av Vikeså, og byen sto uten forsvar) – lag som holder et tettsted dere eier, blir der
    const holdt = egne().filter(s => Math.hypot(s.x - L.x, s.y - L.y) <= R.hent && garnisonI(s)).length;
    if (holdt && !satt) logg(`${holdt === 1 ? 'Ett lag' : holdt + ' lag'} som holder et tettsted, blir der – flytt ${holdt === 1 ? 'det' : 'dem'} selv om leiren trenger ${holdt === 1 ? 'det' : 'dem'} mer.`);
    const fx = L.x + Math.cos(v) * 2000, fy = L.y + Math.sin(v) * 2000; if (Number.isFinite(v)) lag.sort((a, b) => Math.hypot(a.x - fx, a.y - fy) - Math.hypot(b.x - fx, b.y - fy));
    const F = folk(), nVakt = F && window.FolkRegler && !vakt ? FO.vaktStørrelse(F.personer.filter(p => p.oppgave === 'vakt' && FolkRegler.arbeidsfør(p)).length) : 0, vaktStår = !!(vakt && levende(vakt)), plasser = FO.stillinger(L, v, lag.length + (nVakt || vaktStår ? 1 : 0), f.sekker.map(b => ({ x: b.x, y: b.y })));
    const fordelt = FO.fordel(lag, plasser), brukt = new Set(fordelt.map(q => q.plass)); let sendt = 0;
    for (const q of fordelt) { const s = q.lag; if (!s.stridFør && window.StridSpill) { s.stridFør = { ...StridSpill.regel(s) }; s.strid = { ...s.stridFør, ...HOLD }; } s.forsvar = q.plass; if (q.meter > 12 && kanOrdreStille(s)) { ordre(s, q.plass.x, q.plass.y, true); sendt++; } }
    const lv = nVakt ? leirvakt(plasser.find(p => !brukt.has(p))) : null; satt = true; settV = v;
    // (kritikerløkka r2) Leirvakta som alt står, flytter også når kanten skifter
    if (vaktStår) { const p = plasser.find(q => !brukt.has(q)); if (p) { vakt.forsvar = p; if (Math.hypot(vakt.x - p.x, vakt.y - p.y) > 12) ordre(vakt, p.x, p.y, true); } } øv = !!øvelse && !røvere().length; settFør = !øv && !røvere().length;
    if (!snap) snap = { fiender: røvere().length, egne: ENHETER.filter(e => e.side === 'blå' && !e.karakter).reduce((a, s) => a + s.menn.filter(m => m.hp >= 1).length, 0), falne: ENHETER.filter(e => e.side === 'blå' && !e.karakter).reduce((a, s) => a + s.menn.filter(m => m.hp <= 0).length, 0), bygg: window.LeirSpill && LeirSpill.tilstand() ? LeirSpill.tilstand().bygg.map(b => [b.id, b.hp]) : [] };
    // (15. des) «Forsvar: 0 lag går i stilling mot sørvest. De holder stillingen …» sa ingenting: uten lag og uten Leirvakt sies det at
    // ingen er hjemme, og med bare Leirvakta er det den som går i stilling
    { const pre = øvelse ? 'Øvelse' : 'Forsvar', hvor = Number.isFinite(v) ? `mot ${kantFor(v)}` : 'rundt leiren (kanten er ukjent til røverne drar ut)', voll = fordelt.some(q => q.plass.voll) ? ' – bak sandsekkvollene først' : '', slutt = '. De holder stillingen til angrepet er over.';
      if (!fordelt.length && !lv && !vaktStår) logg(`${pre}: ingen lag er hjemme til å forsvare leiren – send et lag hjem, eller sett folk på vakt.`);
      else if (!fordelt.length) logg(`${pre}: Leirvakta${lv ? ` (${lv.menn.length} fra vakta) tar opp våpen og` : ''} går i stilling ${hvor}${slutt}`);
      else logg(`${pre}: ${fordelt.length === 1 ? 'ett' : fordelt.length} lag går i stilling ${hvor}${voll}` + (lv ? `, og Leirvakta (${lv.menn.length} fra vakta) tar opp våpen` : '') + slutt); }
    vis(); skitten = true;
    return { lag: fordelt.length, sendt, vakt: lv ? lv.menn.length : 0, voller: fordelt.filter(q => q.plass.voll).length }; }
  // angrepet er over (eller øvelsen oppheves): reglene tilbake, Leirvakta går hjem, rapport
  // (runde 12) de falne i Leirvakta går ut av folket før laget tas bort (FolkSpill.falne i folk-visning.js) – ellers sto de i Folk med helse 15 %
  function opphev(rapport) { if (window.FolkSpill && FolkSpill.falne) FolkSpill.falne(); for (const s of ENHETER) { if (s.stridFør) { s.strid = s.stridFør; delete s.stridFør; delete s.bevSatt; } delete s.forsvar; }
    // (Ingrid r7 #9: «Ingen tap hos oss», men Tone Lund i Leirvakta falt) – Leirvakta tas bort her, før rapporten: tapene der huskes på angrepet
    if (vakt && fra && fra.menn) { const B = fra.borte || (fra.borte = { falne: [], sår: [] }); for (const m of vakt.menn) { const før = fra.menn.has(m) ? fra.menn.get(m) : 1;
      if (m.hp <= 0 && før > 0) B.falne.push(mannNavn(m, vakt)); else if (m.hp > 0 && m.hp < 1 && før >= 1) B.sår.push(mannNavn(m, vakt)); } }
    if (vakt) { const F = folk(); for (const m of vakt.menn) { const p = F && F.personer.find(q => q.id === m.person); if (p && m.hp < 1) p.helse = Math.min(p.helse, m.hp <= 0 ? .15 : .4); } const i = ENHETER.indexOf(vakt); if (i >= 0) ENHETER.splice(i, 1); if (valgt === vakt) { valgt = null; if (window.lukkPanel) lukkPanel(); } vakt = null; }
    if (rapport && snap) { const nå = ENHETER.filter(e => e.side === 'blå' && !e.karakter), friske = nå.reduce((a, s) => a + s.menn.filter(m => m.hp >= 1).length, 0), falne = nå.reduce((a, s) => a + s.menn.filter(m => m.hp <= 0).length, 0) - snap.falne, L = window.LeirSpill && LeirSpill.tilstand();
      const bygg = L ? snap.bygg.filter(([id, hp]) => { const b = L.bygg.find(q => q.id === id); return !b || b.hp < hp - .01; }).length : 0;
      logg('Etter angrepet: ' + FO.rapport({ fiender: snap.fiender, fienderUte: snap.fiender, falne: Math.max(0, falne), sårede: Math.max(0, snap.egne - friske - Math.max(0, falne)), bygg })); }
    satt = false; øv = false; settFør = false; snap = null; vis(); skitten = true; }

  // (Jonas r7 #11) body.panelaapen: lagpanelet står oppe (CSS-en under lar prognosen i banneret vike på telefon)
  Takt.intervall(() => { const p = document.getElementById('panel'); Takt.klasse(document.body, 'panelaapen', !!(p && p.classList.contains('på'))); }, 400);
  // ---------- alarmen ----------
  const css = document.createElement('style');
  css.textContent = `#alarm{ position:fixed; left:50%; transform:translateX(-50%); top:calc(var(--topp,58px) + 54px); z-index:9; display:none; max-width:min(560px,94vw); padding:7px 10px; background:#2a120d; border:1px solid #e0714f; color:#f3e3d6; font-size:14.5px; box-shadow:0 4px 14px rgba(0,0,0,.5); }
#alarm.på{ display:flex; flex-wrap:wrap; gap:6px 10px; align-items:center; justify-content:center; } #alarm.satt.god{ background:#17200f; border-color:#8fb86a; } #alarm.god b{ color:#cfe8a8; } #alarm .rapport small{ color:#e7dcc3; } #alarm b{ color:#ffb49a; } #alarm small{ color:#d8b8a8; } #alarm button{ background:#4a1d14; border:1px solid #e0714f; color:#fff; min-height:36px; padding:2px 12px; font:inherit; font-size:14px; cursor:pointer; } #alarm button.rolig{ background:#2a2318; border-color:var(--rule,#4a4030); color:var(--ink,#e7dcc3); } #alarm.satt{ background:#1c170f; border-color:#c9b26a; }
body.kort.panelaapen #alarm .alinje.sjanse{ display:none; }
body:not(.gaar) #alarm.på > span:first-child{ white-space:normal; overflow:visible; text-overflow:clip; min-width:12em; }
body:not(.gaar) #alarm.på > span:first-child small{ white-space:normal; }
#alarm > .alinje{ flex:0 0 100%; display:flex; flex-wrap:wrap; gap:4px 8px; align-items:center; justify-content:center; font-size:13px; border-top:1px solid rgba(224,113,79,.25); padding-top:4px; }
#alarm > .alinje button{ min-height:30px; } body.kort #alarm > .alinje .lang{ display:none; }
body.gaar #alarm > .alinje{ display:none; }
body.kort #alarm{ top:calc(var(--topp,58px) + 42px); font-size:13.5px; padding:5px 8px; } body.krig #alarm{ display:none; }
body:has(#morgenkort.på) #alarm.stille, body:has(#hendelse.på) #alarm.stille, body:has(#samfunnkort.på) #alarm.stille, body:has(#loggvelkommen) #alarm.stille{ display:none; }
body.gaar #alarm.på{ flex-wrap:nowrap; padding:3px 8px; gap:6px; font-size:12.5px; max-width:min(560px, calc(100vw - 16px)); } body.gaar #alarm > span:first-child{ min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
body.gaar #alarm button{ min-height:28px; padding:0 8px; font-size:12.5px; flex:none; } body.gaar #alarm.fjern{ display:none; }
#leirmeny .forsvar .sum{ display:flex; justify-content:space-between; align-items:baseline; gap:8px; } #leirmeny .forsvar .strek{ height:11px; background:#2e281e; margin:3px 0 6px; } #leirmeny .forsvar .strek i{ display:block; height:100%; background:#8fc46a; } #leirmeny .forsvar.svak .strek i{ background:#e8a46a; } #leirmeny .forsvar.middels .strek i{ background:#c9b26a; }
#leirmeny .forsvar .p{ display:grid; grid-template-columns:20px 1fr auto; gap:6px; padding:2px 0; font-size:14px; } #leirmeny .forsvar .p small{ color:var(--ink-dim,#a99); } #leirmeny .forsvar .p.ok .h{ color:#9fd08a; } #leirmeny .forsvar .p:not(.ok) .h{ color:#e8a46a; } #leirmeny .forsvar .raad{ margin:6px 0; font-size:13px; color:#e8d7a8; }`;
  document.head.appendChild(css);
  // (11. des, Ingrid r3 #14: banneret begynte med «rlag fra vest» – starten lå bak Selskapet-panelet) står et panel til venstre ved siden
  // av banneret, flytter banneret seg til høyre for panelet når det er plass (som Neste-lappen)
  Takt.intervall(() => { const a = document.getElementById('alarm'); if (!a) return; let v = '';
    if (a.classList.contains('på') && document.body.classList.contains('spill')) { const ar = a.getBoundingClientRect(); let kant = 0;
      const ids = window.Paneler && Paneler.PLASS ? Paneler.PLASS.venstre : ['panel', 'selskap', 'leirmeny'];
      for (const id of ids) { const e = document.getElementById(id); if (!e || !e.getClientRects().length) continue; const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden' || r.width < 40 || r.left > 80) continue; if (r.bottom > ar.top && r.top < ar.bottom) kant = Math.max(kant, r.right); }
      const w = ar.width, midt = (window.innerWidth - w) / 2; if (kant > 0 && midt < kant + 8 && kant + 8 + w <= window.innerWidth - 8) v = Math.round(kant + 8 + w / 2) + 'px'; }
    if (a.style.left !== v) a.style.left = v; }, 400);
  const alarm = el('div', { id: 'alarm', role: 'alert' }); document.body.appendChild(alarm);
  let sistAlarm = '';
  // (19. nov, kritikken: «banneret sier ikke sett ennå mens Vaktlaget er under ild») en røver er kjent når den er synlig, skyter på et
  // av lagene dine, blir skutt på av dem, eller står inne i leiren
  const blåLag = () => ENHETER.filter(s => s.side === 'blå' && levende(s));
  const iStrid = e => (e.skyterPå && [...e.skyterPå].some(b => b && b.side === 'blå')) ? [...e.skyterPå].find(b => b && b.side === 'blå') : blåLag().find(s => s.skyterPå && s.skyterPå.has(e)) || null;
  // (11. des, kritikken: «ikke sett siden» mens røverne sto mellom byggene) røvere innen 80 m av et av leirens bygg ses av folket der
  const vedBygg = e => { const T = window.LeirSpill && LeirSpill.tilstand && LeirSpill.tilstand(); if (!T || !T.bygg) return false; for (const b of T.bygg) if (Math.abs(b.x - e.x) < 80 && Math.abs(b.y - e.y) < 80 && Math.hypot(b.x - e.x, b.y - e.y) <= 80) return true; return false; };
  const kjent = e => { const L = leir(); return synlig(e) || !!iStrid(e) || (L && Math.hypot(e.x - L.x, e.y - L.y) <= R.mot.inne) || vedBygg(e); };
  // anslaget fra varselet: minutter til den første er framme (startstedet og tida de har gått – ikke hvor de faktisk er)
  // (når ruta er lagt: tida som er igjen av marsjen, timerIgjen i timer)
  const anslag = r => { const L = leir(), TR = window.Spillet && Spillet.Trussel; if (!L || !TR || !TR.anslag) return null;
    const m = r.filter(e => (e.sti && e.timerIgjen > 0) || (e.fra && Number.isFinite(e.startTid))).map(e => (e.sti && e.timerIgjen > 0 ? e.timerIgjen * 60 : TR.anslag(Math.hypot(e.fra.x - L.x, e.fra.y - L.y), tid - e.startTid)));
    return m.length ? Math.min(...m) : null; };
  // ---------- (runde 8) ÉN KILDE FOR ANGREPET: ForsvarSpill.status() – banneret, varselbrikka (narhud.js) og rapporten bruker den ----------
  // Telefonkritikeren: banneret sa «ikke sett ennå · kan være framme når som helst» mens kartet viste «Røvere 1.1 · 2 min siden» i leiren, og
  // anslaget hoppet 70 → 231 → 15 min. Nå: sett nå (avstand), ellers «sist sett» (kartet, radioen eller etterretningen – det samme kartet viser),
  // ellers anslaget fra varselet; anslaget glattes (Forsvar.glatt) og står som et spenn når ingen ser dem (Forsvar.spenn).
  const sistSettAv = e => { let s = e.sett && Number.isFinite(e.sett.tid) ? { x: e.sett.x, y: e.sett.y, tid: e.sett.tid } : null;
    const KT = window.KrigSpill && KrigSpill.T ? KrigSpill.T() : null, q = KT && KT.etter ? KT.etter.find(o => o.navn === e.navn) : null;
    if (q && Number.isFinite(q.t) && (!s || q.t > s.tid)) s = { x: q.x, y: q.y, tid: q.t }; return s; };
  let est = null;
  // Claudes forslag: spillminutter etter starten der ruta (når den blir kjent) får erstatte luftlinja i anslaget
  const RUTE_FRIST = 5;
  function status() { const A = angrep(), L = leir(); if (!A || !L) { if (!A) est = null; return null; }
    // (Jonas r6 #4: «2 røverlag» etter at det ene hadde flyktet) – lag som flykter eller trekker seg, telles ikke i banneret
    const r = A.lag.filter(e => !e.flykter && !e.trekker).length ? A.lag.filter(e => !e.flykter && !e.trekker) : A.lag, d = e => Math.hypot(e.x - L.x, e.y - L.y), V = window.Spillet && Spillet.Trussel && Spillet.Trussel.VARSEL, fart = (V && V.fart) || .75;
    const kj = r.filter(e => kjent(e)), nær = kj.length ? Math.min(...kj.map(d)) : null, strid = kj.map(iStrid).find(Boolean) || null;
    // (runde 14, kritiker J) alle egne observasjoner i angrepet (lag, tårn, kamera, radio) står i opptil STATUS.sistSettLang minutter
    const SL = FO.STATUS.sistSettLang || FO.STATUS.sistSett, iAngrepet = q => !Number.isFinite(A.start) || q.tid >= A.start - 1;
    let sist = null; if (!kj.length) for (const e of r) { const q = sistSettAv(e); if (q && tid - q.tid <= SL && tid >= q.tid && iAngrepet(q) && (!sist || q.tid > sist.tid)) sist = q; }
    // (runde 13) det banneret selv så sist (vakttårnet, et kamera, vaktene) når kartet og radioen ikke har noe – ellers sa banneret «ikke sett»
    // rett etter «Røverne er sett»
    if (!kj.length && est && est.id === A.id && est.sistSett && tid - est.sistSett.tid <= SL && tid >= est.sistSett.tid && (!sist || est.sistSett.tid > sist.tid)) sist = { ...est.sistSett };
    // (kritikerløkka r1, Ingrid: «framme om ca. 86 min», «Ventet om ca. 190 min», «framme om ca. 1 min» på 1,8 km) – ÉN regel for anslaget:
    // ruta de går (timerIgjen) når den finnes – som varselet i loggen –, ellers avstanden i snittfarten (Trussel.VARSEL.fart)
    const etaE = e => (e.sti && e.timerIgjen > 0 ? e.timerIgjen * 60 : FO.ankomst(d(e), fart));
    const rå = kj.length ? Math.min(...kj.map(etaE)) : sist ? Math.max(0, FO.ankomst(Math.hypot(sist.x - L.x, sist.y - L.y), fart) - (tid - sist.tid)) : anslag(r);
    // (runde 13, kritiker G: «5–10 min» ble til «3–7 timer» mens klokka gikk) anslaget med minutter kan bare minke så lenge angriperne ikke
    // har snudd (Forsvar.monoton). Første gang de er sett, og når de har snudd, gjelder det nye anslaget. Ser ingen dem, står det ingen
    // minutter i banneret – bare når de trolig kommer (Forsvar.når), regnet fra ruta deres når den finnes.
    if (!est || est.id !== A.id) est = { id: A.id, v: null, t: tid, minNær: Infinity, sett: false };
    const venterAlle = r.length > 0 && r.every(e => e.venterNatt), gårNå = !!est.ventet && !venterAlle; est.ventet = venterAlle;
    if (kj.length || sist) { const dNå = kj.length ? nær : Math.hypot(sist.x - L.x, sist.y - L.y), snudd = FO.harSnudd(est.minNær, dNå, r.every(e => e.trekker || e.flykter)), umulig = !!(FO.umulig && est.v !== null && FO.umulig(Math.max(0, est.v - (tid - est.t)), dNå)), nytt = est.v === null || (kj.length && !est.sett) || snudd || umulig || gårNå;
      // (står de stille eller venter på mørket, teller anslaget ikke ned – men det går heller ikke opp)
      const står = kj.length > 0 && kj.every(e => !e.sti || e.venterNatt), m = FO.monoton(est.v === null ? null : { v: est.v, t: står ? tid : est.t }, rå, tid, nytt);
      if (kj.length) { const q = kj.reduce((a, e) => (Math.hypot(e.x - L.x, e.y - L.y) < Math.hypot(a.x - L.x, a.y - L.y) ? e : a)); est.sistSett = { x: q.x, y: q.y, tid }; } est.v = m ? m.v : null; est.t = tid; est.minNær = snudd ? dNå : Math.min(est.minNær, dNå); if (kj.length) est.sett = true; }
    // ser ingen dem: anslaget fra varselet teller ned og holdes fast (også etter omlasting) – det byttes bare når ruta deres blir kjent første
    // gang i de første RUTE_FRIST spillminuttene etter at de startet (luftlinja sa «5–10 min», ruta over fjellet «5 timer»); senere kan det
    // bare minke, som når de er sett
    else { const harRute = r.some(e => e.sti && e.timerIgjen > 0), tidlig = r.some(e => Number.isFinite(e.startTid) && tid - e.startTid < RUTE_FRIST);
      // (20. des, prøvespilling: røverne ventet åtte timer på mørket uten å bli sett, anslaget telte ned imens, og tre minutter etter at
      // de gikk, sto det «kan være framme snart» – de var en time unna) – mens alle venter, står anslaget stille, og når de går, regnes det på nytt
      const m = FO.monoton(est.v === null ? null : { v: est.v, t: venterAlle ? tid : est.t }, rå, tid, est.v === null || gårNå || (harRute && !est.rute && tidlig));
      est.v = m ? m.v : null; est.t = tid; if (harRute) est.rute = true; }
    const varInne = r.some(e => (e.inne || 0) > 0) || !!(sist && Math.hypot(sist.x - L.x, sist.y - L.y) <= R.mot.inne);
    // (Ingrid r2 #4: «sist sett 1,0 km N … kan være framme når som helst» mens røverne skjøt inne i leiren) – røvere ved leiren som er i
    // ildkamp, er i leiren selv om ingen har sett dem ennå (skuddene høres)
    const skyter = e => !!(e.skyterPå && e.skyterPå.size) || ENHETER.some(s => s.side === 'blå' && s.skyterPå && s.skyterPå.has && s.skyterPå.has(e));
    const iKampUsett = !kj.length && r.some(e => d(e) <= R.mot.inne * 1.5 && skyter(e));
    const min = est.v, iLeiren = (kj.length > 0 && nær <= R.mot.inne) || iKampUsett, syn = kj.find(e => synlig(e)), hvem = syn ? settAv(syn) : '', v = retningMotFienden(), n = r.length;
    // (Ingrid r2 #5: loggen sa «fra to kanter», banneret én retning) – står lagene mer enn 70° fra hverandre sett fra leiren, nevnes begge kantene
    // (11. des, Ingrid r4 #4: «fra nordvest og sørvest» mens ruta kom fra nord) – kantene regnes av lagene noen ser (ellers alle), og et
    // lag som er mer enn 1,6 ganger så langt unna som det nærmeste (eller over 2,5 km), teller ikke: det er en etternøler, ikke en kant
    const kandL = (kj.length ? kj : r).filter(e => d(e) <= 2500 && d(e) <= 1.6 * Math.min(...(kj.length ? kj : r).map(d)));
    let kanter = retn(v); if (kandL.length > 1) { const vs = kandL.map(e => Math.atan2(e.y - L.y, e.x - L.x)); let best = 0, a0 = null, b0 = null;
      for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) { const dv = Math.abs(Math.atan2(Math.sin(vs[i] - vs[j]), Math.cos(vs[i] - vs[j]))); if (dv > best) { best = dv; a0 = vs[i]; b0 = vs[j]; } }
      if (best > 1.22 && FO.retning(a0) !== FO.retning(b0)) kanter = `${FO.retning(a0)} og ${FO.retning(b0)}`; }
    // (11. des, Ingrid r3 #6: «retningen skiftet hele tiden: sørøst, sør og vest, øst, sørøst igjen») – kanten huskes per angrep; den byttes
    // bare når lagene deler seg i to kanter (ikke fordi de går rundt et hus eller en ås på vei inn)
    // to kanter som noen ser samle seg til én, gir én kant igjen (ikke «to kanter» resten av angrepet); første gang noen ser røverne, regnes
    // kanten på nytt fra det de ser (Jonas r4 #12: banneret «fra nord», stopplappen «sett 600 m nordøst»)
    const samlet = kj.length >= 2 && kandL.length >= 2 && !/ og /.test(kanter);
    // (15. des, gjennomspilling: varselet sa «fra sørvest», forsvaret gikk «mot sørvest», rapporten sa «fra vest») – ser noen røverne i
    // nabohimmelretningen til den som alt er meldt, beholdes den meldte: 45° er ikke en ny kant
    if (kantLås && kantLås.id === A.id && kj.length && !kantLås.sett && nabo(kantLås.tekst, kanter)) kantLås.sett = true;
    if (!kantLås || kantLås.id !== A.id || (/ og /.test(kanter) && !/ og /.test(kantLås.tekst)) || (samlet && / og /.test(kantLås.tekst)) || kantLås.tekst === 'ukjent kant' || (kj.length && !kantLås.sett)) kantLås = { t: tid, id: A.id, tekst: kanter, sett: kj.length > 0 }; kanter = kantLås.tekst;
    // (15. des) rapporten etter bølgen sier kanten røverne faktisk ble sett fra (før: kanten fra varselet – «fra vest» etter at banneret
    // hadde sagt «de kommer fra nordøst og sørvest»)
    if (fra && kantLås.sett && kantLås.tekst && kantLås.tekst !== 'ukjent kant') fra.kantSett = kantLås.tekst;
    const overskrift = A.røvere ? `Angrep: ${n === 1 ? 'ett røverlag' : n + ' røverlag'} fra ${kanter}` : `Angrep: ${A.navn} med ${n === 1 ? 'ett lag' : n + ' lag'} fra ${kanter}`;
    let tekst, kort;
    if (iLeiren) { tekst = 'i leiren' + (strid ? ` · i ildkamp med ${strid.navn}` : iKampUsett ? ' · ildkamp (ikke sett ennå)' : ''); kort = strid || iKampUsett ? 'i leiren · ildkamp' : 'i leiren'; }
    else if (kj.length) { tekst = FO.settTekst({ avstand: km(nær), strid: strid ? strid.navn : '', venter: kj.every(e => e.venterNatt), min, hvem }); kort = `${km(nær)} fra leiren` + (strid ? ' · ildkamp' : ''); }
    else if (sist) { const ds = Math.hypot(sist.x - L.x, sist.y - L.y), m2 = Math.max(1, Math.round(tid - sist.tid)), sp = FO.spenn(min), hvor = ds <= R.mot.inne ? 'i leiren' : `${km(ds)} ${FO.retning(Math.atan2(sist.y - L.y, sist.x - L.x))} for leiren`;
      // (runde 14) med klokkeslett: «sist sett 3,5 km N kl. 08:53»
      const hvorK = ds <= R.mot.inne ? 'i leiren' : `${km(ds)} ${FO.retningKort ? FO.retningKort(Math.atan2(sist.y - L.y, sist.x - L.x)) : ''}`.trim(), klS = FO.klTekst ? FO.klTekst(sist.tid) : `for ${m2} min siden`;
      // (kritikerløkka r3, Jonas) har de alt vært i leiren (eller ble sist sett der), sier banneret ikke «kan være framme når som helst»
      tekst = `sist sett ${hvorK} ${klS} · ${varInne ? 'de har vært i leiren – ikke sett siden' : sp ? 'framme om ' + sp : 'kan være framme når som helst'}`; kort = `sist sett ${hvorK} ${klS}`; void hvor; }
    else if (varInne) { tekst = 'har vært i leiren – ikke sett siden'; kort = 'ikke sett siden de var i leiren'; }
    else { const n2 = min === null ? null : FO.når(tid, tid + min); tekst = n2 ? `ikke sett – kommer ${n2}` : 'ikke sett ennå – vakter, tårn og kameraer oppdager dem'; kort = n2 ? `ikke sett · ${n2.replace(/ \(.*\)$/, '')}` : 'ikke sett ennå'; }
    return { id: A.id, røvere: A.røvere, hvem: A.navn, side: A.side || 'rød', antall: n, lag: r, sett: kj.length > 0, kjente: kj, nær, iLeiren, strid, sist, min, overskrift, tekst, kort, retning: retn(v), varInne }; }
  // hvem som så dem: vakttårnet (Trussel.VARSEL.tårn), et kamera, vaktene, eller et lag
  function settAv(e) { const L = leir(), f = fsv(), V = window.Spillet && Spillet.Trussel && Spillet.Trussel.VARSEL; if (!L) return '';
    if (V && f.tårn && f.tårn.some(b => Number.isFinite(b.x) && Math.hypot(b.x - e.x, b.y - e.y) <= V.tårn)) return 'sett fra vakttårnet';
    if (window.KameraSpill && KameraSpill.kameraer().some(c => Math.hypot(c.x - e.x, c.y - e.y) <= c.r)) return 'sett av et kamera';
    if (f.varsling && Math.hypot(e.x - L.x, e.y - L.y) < f.varsling) return 'sett av vaktene'; return ''; }
  // ---------- (runde 13, kritiker G, 86-skapene.png) banneret skal ikke ligge oppå knappene når du går ----------
  // Inne i låven la banneret seg over «Se i skapene», «Sikre huset» og «Gå ut» (#inneknapper står under kompasset på liggende telefon).
  // Når du går (body.gaar): treffer banneret en synlig knapp, prøves plassene under knappene i #inneknapper og så nederst på skjermen;
  // den første plassen uten overlapp brukes (ellers nederst). På PC står #inneknapper nederst, så banneret blir der det er.
  const synligKnapp = b => { if (alarm.contains(b) || !b.getClientRects().length) return false; const c = getComputedStyle(b); if (c.visibility === 'hidden' || c.display === 'none' || +c.opacity === 0) return false; const r = b.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight; };
  const overlapp = (a, r) => !(r.right <= a.left + 1 || r.left >= a.right - 1 || r.bottom <= a.top + 1 || r.top >= a.bottom - 1);
  function plasserAlarm() { if (alarm.style.top || alarm.style.bottom) { alarm.style.top = ''; alarm.style.bottom = ''; }
    if (!alarm.classList.contains('på') || !document.body.classList.contains('gaar') || !alarm.getClientRects().length) return null;
    // (knappene, og boksene i skjermbildet når du går – helse/våpen nederst, spaken – så banneret ikke legger seg oppå dem nederst)
    const knapper = [...document.querySelectorAll('button, #nhud .boks, #nhud .vapen, #nhud .helse, #stikke, #spak, .styrespak')].filter(synligKnapp).map(b => b.getBoundingClientRect()), treff = () => { const a = alarm.getBoundingClientRect(); return knapper.some(r => overlapp(a, r)); };
    if (!treff()) return 'oppe';
    const inne = [...document.querySelectorAll('#inneknapper > button')].filter(synligKnapp).map(b => b.getBoundingClientRect().bottom);
    if (inne.length) { alarm.style.top = Math.round(Math.max(...inne) + 6) + 'px'; if (!treff()) return 'under'; }
    alarm.style.top = 'auto'; alarm.style.bottom = 'calc(8px + env(safe-area-inset-bottom,0px))'; return 'nede'; }
  function vis() { const svar = vis0(); plasserAlarm(); return svar; }
  function vis0() { const L = leir(), r = røvere(); if (!r.length) alarm.classList.remove('fjern'); if (L && !r.length && !satt && rapportNå && visRapport()) return;
    if (rapportNå && rapportNå.vist && (r.length || satt)) rapportNå = null; if (L && !r.length && !satt && skade && visSkade()) return; if (!L || (!r.length && !satt)) { alarm.classList.remove('på'); sistAlarm = ''; return; }
    const sett2 = r.filter(e => kjent(e)), nær = sett2.length ? Math.min(...sett2.map(e => Math.hypot(e.x - L.x, e.y - L.y))) : 0, v = retningMotFienden(); let tekst, liten;
    if (!r.length && øv) { tekst = 'Øvelse: forsvaret er satt'; liten = Number.isFinite(v) ? `mot ${FO.retning(v)}` : 'i ring rundt leiren'; }
    else if (!r.length) { const n = neste(); tekst = 'Forsvaret er satt'; liten = n ? n.tekst.replace(/^Røverne/, 'røverne') : 'lagene venter i stillingene'; const P = prognose(); if (P) liten += ' · ' + P.tekst.replace(/^Med dette forsvaret: /, ''); }
    // (runde 8, telefonkritikeren: «banneret dekker en tredel av bildet når du går selv, også når angrepet er over 3 timer unna») når du går selv
    // (body.gaar), er banneret én smal linje, og er ingen sett og de er over en time unna, står bare varselbrikka (klassen «fjern»)
    else { const st = status(); tekst = st.overskrift; liten = st.tekst; alarm.classList.toggle('fjern', !st.sett && !st.sist && st.min !== null && st.min > 60);
      // (på små skjermer uten forklaringen om tårn og kameraer, så banneret ikke blir høyt)
      if (!st.sett && !st.sist && st.min !== null && !st.varInne && !document.body.classList.contains('kort')) liten += ' – vakttårn og kameraer ser dem før de er framme'; }
    // (kritikerløkka r1) prognosen, din karakter ute, og ⏭-linja står i det samme banneret (Jonas: «tre bannere om samme angrep»)
    const st0 = r.length ? status() : null, P = r.length && st0 && !st0.iLeiren ? prognose() : null, U = r.length ? uteNå() : null, SL = stoppNå();
    const nøkkel = [tekst, liten, satt, P ? P.tekst : '', U ? U.tekst : '', SL ? SL.tekst : '', window.pekerNede && pekerNede(alarm)].join('|'); alarm.classList.add('på'); alarm.classList.toggle('satt', satt); if (nøkkel === sistAlarm) return; if (window.pekerNede && pekerNede(alarm)) return; sistAlarm = nøkkel;
    // (ut8-kr-krig, Ingrid 28. nov: «forsvarsbanneret oppå morgenmøtet») «Forsvaret er satt» uten røvere i kartet viker for et pausekort
    alarm.classList.toggle('stille', !r.length);
    alarm.replaceChildren(el('span', {}, el('b', {}, tekst), ' ', el('small', {}, liten)));
    if (!satt) alarm.append(kn('Forsvar leiren', () => sett(false), { id: 'forsvarknapp' })); else alarm.append(el('small', {}, ENHETER.some(q => q.side === 'blå' && q.forsvar && levende(q)) ? 'lagene holder stillingen' : 'ingen lag forsvarer leiren'), kn(r.length || !øv ? 'Opphev' : 'Avslutt øvelsen', () => opphev(false), { klasse: 'rolig', id: 'opphevknapp' }));
    if (r.length && sett2.length) alarm.append(kn('Vis', () => { const e = sett2.slice().sort((a, b) => Math.hypot(a.x - L.x, a.y - L.y) - Math.hypot(b.x - L.x, b.y - L.y))[0]; if (typeof på3d !== 'undefined' && på3d) return; kam.x = (e.x + L.x) / 2; kam.y = (e.y + L.y) / 2; kam.m = Math.max(1.5, Math.hypot(e.x - L.x, e.y - L.y) * 1.6 / Math.min(VW, VH)); skitten = true; }, { klasse: 'rolig' }));
    else if (r.length) { const st = status(); if (st && st.sist) alarm.append(kn('Vis', () => { if (typeof på3d !== 'undefined' && på3d) return; const q = status(); if (!q || !q.sist) return; kam.x = (q.sist.x + L.x) / 2; kam.y = (q.sist.y + L.y) / 2; kam.m = Math.max(1.5, Math.hypot(q.sist.x - L.x, q.sist.y - L.y) * 1.6 / Math.min(VW, VH)); skitten = true; }, { klasse: 'rolig' })); }
    ekstra(P, U, SL); }
  // ---------- (kritikerløkka r1) linjene under banneret: prognosen, karakteren ute, ⏭ ----------
  const linje = (klasse, ...barn) => el('div', { klasse: 'alinje ' + klasse }, ...barn);
  function ekstra(P, U, SL) {
    if (P) { const [kort, lang] = P.tekst.split(' – '); alarm.append(linje('sjanse ' + P.ord, el('small', { style: `color:${P.ord === 'god' ? '#cfe8a8' : P.ord === 'usikker' ? '#f0d79a' : '#ffb49a'}` }, kort, lang ? el('span', { klasse: 'lang' }, ' – ' + lang) : ''))); }
    if (U) alarm.append(linje('ute', el('small', { style: 'color:#ffd2b8' }, U.tekst), U.kan ? kn('Gå hjem', gåHjem, { klasse: 'rolig', id: 'gahjem' }) : ''));
    // (Jonas r7 #11: to «Vis»-knapper i banneret) – står det alt en «Vis» i banneret, får ⏭-linja ingen egen
    const harVis = [...alarm.querySelectorAll('button')].some(b => b.textContent === 'Vis');
    if (SL) { const v = SL.sted && !harVis ? kn('Vis', () => { if (window.FlytSpill && FlytSpill.visSted) FlytSpill.visSted(SL.sted); }, { klasse: 'rolig' }) : '', sp = SL.medSpol ? kn('Spol videre', () => { stoppL = null; sistAlarm = ''; if (window.FlytSpill) FlytSpill.spol(); vis(); }, { klasse: 'rolig', id: 'alarmspol' }) : '';
      alarm.append(linje('stopp', el('small', {}, '⏭ ' + SL.tekst), v, sp)); } }
  // ⏭-linja: flyt.js gir den hit (ForsvarSpill.stoppLinje) i stedet for et eget kort når banneret står
  let stoppL = null;
  const stoppNå = () => (stoppL && performance.now() < stoppL.til ? stoppL : null);
  function stoppLinje(o) { if (!alarm.classList.contains('på') || !o || !o.tekst) return false; stoppL = { tekst: String(o.tekst), medSpol: !!o.medSpol, sted: o.sted || null, til: performance.now() + AR.stopp * 1000 }; sistAlarm = ''; vis(); return true; }
  // (kritikerløkka r1, Ingrid: «min egen karakter sto ved gården midt i røvernes vei – ingen advarte meg») din karakter ute når leiren angripes
  const karakter = () => ENHETER.find(e => e.karakter && e.side === 'blå' && levende(e)) || null;
  function uteNå() { const L = leir(), k = karakter(), A = angrep(); if (!L || !k || !A) return null; const d = Math.hypot(k.x - L.x, k.y - L.y); if (d <= AR.ute.meter) return null;
    const hvem = A.røvere ? 'røverne' : A.navn, går = typeof R3 !== 'undefined' && R3 && R3.fot, hjem = !!(k.sti && k.sti.length && Math.hypot(k.sti[k.sti.length - 1][0] - L.x, k.sti[k.sti.length - 1][1] - L.y) < 120);
    const nær = A.lag.filter(e => kjent(e)).map(e => Math.hypot(e.x - k.x, e.y - k.y)), dn = nær.length ? Math.min(...nær) : null;
    const tekst = `Du står ${km(d)} ${FO.retning(Math.atan2(k.y - L.y, k.x - L.x))} for leiren – ${hvem} kommer fra ${retn(retningMotFienden())}` + (dn !== null && dn < AR.ute.nær ? ` og er ${km(dn)} fra deg` : '') + (hjem ? ' · du er på vei hjem' : går ? ' · gå mot leiren' : '');
    return { tekst, d, dn, kan: !hjem && !går, k }; }
  function gåHjem() { const L = leir(), k = karakter(); if (!L || !k) return false; if (typeof R3 !== 'undefined' && R3 && R3.fot) { logg('Du går selv – gå mot leiren (kompasset viser veien).'); return false; }
    const r = ordre(k, L.x + 8, L.y - 8); logg('Du går hjem til leiren.'); sistAlarm = ''; vis(); return r !== false; }
  // ---------- (runde 8) RAPPORTEN ETTER HVER BØLGE OG HVERT ANGREP (PC-kritikeren: «bølge 2 fikk ingen melding om hvordan det gikk») ----------
  // Ved starten tas et øyeblikksbilde (friske og falne hos oss, byggene, angriperne). Når angrepet er over, kommer én rapport (Forsvar.sluttRapport):
  // i loggen, og (ikke i testene) i banneret til du lukker den, også når det skjer under spoling – og ⏭ stopper («angrepet er over»).
  let fra = null, rapportNå = null; const gitt = new Set();
  // (11. des, Ingrid r3 #7: rapporten sa «Ingrid Sæther (deg) falt» mens loggen sa «du ligger nede i 6 timer») – du selv telles ikke blant
  // de falne og sårede i lagene; rapporten har sin egen linje for deg («Du ble slått ut» / «Du ble truffet»)
  const blåTall = () => { const Lb = leir(), nå = ENHETER.filter(e => e.side === 'blå' && !e.karakter && Array.isArray(e.menn) && !(Lb && Math.hypot(e.x - Lb.x, e.y - Lb.y) > 3000)); return { friske: nå.reduce((a, s) => a + s.menn.filter(m => m.hp >= 1).length, 0), falne: nå.reduce((a, s) => a + s.menn.filter(m => m.hp <= 0).length, 0) }; };
  const byggNå = () => (window.LeirSpill && LeirSpill.tilstand() ? LeirSpill.tilstand().bygg.map(b => [b.id, b.hp]) : []);
  const hend = (type, tekst, x, y) => { if (!auto()) return; try { window.dispatchEvent(new CustomEvent('riksbrudd-hendelse', { detail: Number.isFinite(x) && Number.isFinite(y) ? { type, tekst, x, y } : { type, tekst } })); } catch (e) { /* eldre nettlesere */ } };
  // (runde 12) helsa til hver mann når angrepet starter, så rapporten kan si HVEM som falt og ble såret (kritiker E)
  const mennNå = () => { const m = new Map(); for (const s of ENHETER) if (s.side === 'blå' && Array.isArray(s.menn)) for (const q of s.menn) m.set(q, q.hp); return m; };
  const mannNavn = (q, s) => (s && s.karakter ? s.navn : s ? `${q.navn} (${s.navn})` : q.navn);
  function navnTap(F0) { const falne = [], sår = []; if (!F0 || !F0.menn) return { falne, sår };
    // (Ingrid r8 #7: bølgerapporten tok med et sår fra kampen 4 km unna) – bare lag innen 3 km fra leiren
    const Lr = leir();
    for (const s of ENHETER) { if (s.side !== 'blå' || s.karakter || !Array.isArray(s.menn)) continue; if (Lr && Math.hypot(s.x - Lr.x, s.y - Lr.y) > 3000) continue; for (const q of s.menn) { const før = F0.menn.has(q) ? F0.menn.get(q) : 1;
      if (q.hp <= 0 && før > 0) falne.push(mannNavn(q, s)); else if (q.hp > 0 && q.hp < 1 && før >= 1) sår.push(mannNavn(q, s)); } }
    return { falne, sår }; }
  const byggNavn = b => (window.Leir && Leir.BYGG[b.type] ? Leir.BYGG[b.type].navn : b.type);
  // (ut8-kr-krig, Ingrid 28. nov: «Røvere 1.1 åpner ild mot Ingrid Sæther (deg) … 3 treff», men rapporten sa «Ingen tap hos oss») karakteren
  // din: helsa (SpilletSpill.K().hp, 0–100) og mannen i karakterlaget (hp 0–1) ved starten og den laveste underveis
  const karNå = () => { const SS = window.SpilletSpill && SpilletSpill.klar && SpilletSpill.klar() && SpilletSpill.K ? SpilletSpill.K() : null, e = ENHETER.find(q => q.side === 'blå' && q.karakter && Array.isArray(q.menn));
    return { hp: SS && Number.isFinite(SS.hp) ? SS.hp : null, lag: e && e.menn[0] ? e.menn[0].hp : null, sykTil: e && e.sykTil > tid ? e.sykTil : null, navn: e ? String(e.navn || '').replace(/\s*\(deg\)\s*$/, '') : '' }; };
  KROKER.sim.push(() => { if (!fra || !fra.kar) return; const k = karNå(); if (k.hp !== null) fra.kar.minHp = Math.min(fra.kar.minHp ?? k.hp, k.hp); if (k.lag !== null) fra.kar.minLag = Math.min(fra.kar.minLag ?? k.lag, k.lag); });
  let løpNr = 0;
  function startAngrep(A, id) { const b = blåTall(); fra = { id, kar: karNå(), løp: ++løpNr, friske: b.friske, falne: b.falne, bygg: byggNå(), menn: mennNå(), lag: A ? A.lag.slice() : [], navn: A ? A.navn : 'Røverne', røvere: A ? A.røvere : true, side: A ? A.side : null, t: tid,
      // (kritikerløkka r1) hvem som kom: «ett røverlag på 6 mann fra nordvest» (til rapporten)
      kom: A ? `${A.røvere ? (A.lag.length === 1 ? 'ett røverlag' : A.lag.length + ' røverlag') : (A.lag.length === 1 ? 'ett lag' : A.lag.length + ' lag') + ' fra ' + A.navn} på ${A.lag.reduce((a, e) => a + (Array.isArray(e.menn) ? e.menn.length : 0), 0)} mann fra ${retn(retningMotFienden())}` : '' }; rapportNå = null; kampMeldt = ''; snartMeldt = ''; settMeldt = '';
    // (kritikerløkka r3) et nytt spill i samme side begynner på bølge 1 igjen: det som er husket om et angrep med samme nøkkel, gjelder ikke
    nærMeldt = ''; uteMeldt = ''; uteNærMeldt = ''; kampStart.delete(id); ventRapport.delete(id); gitt.delete(id); autoGjort.delete(id); spolt.delete(id); }
  // tapene siden starten: falne, sårede, bygg skadet og ødelagt, og hvor mange av angriperne som er slått ut
  function tap(id) { const F0 = fra && fra.id === id ? fra : null, b = blåTall(); if (!F0) return { falne: 0, sårede: 0, skadet: 0, ødelagt: 0, fiender: 0, fienderUte: 0 };
    const B0 = F0.borte || { falne: [], sår: [] }, LS = window.LeirSpill && LeirSpill.tilstand(), N00 = navnTap(F0), falne = F0.menn ? N00.falne.length + B0.falne.length : Math.max(0, b.falne - F0.falne) + B0.falne.length;
    let skadet = 0, ødelagt = 0; const skadetNavn = [], ødelagtNavn = [], skadetBygg = [];
    if (LS) for (const [bid, hp] of F0.bygg) { const q = LS.bygg.find(x => x.id === bid); if (!q || q.hp <= 0) { if (hp > 0) { ødelagt++; ødelagtNavn.push(q ? byggNavn(q) : 'et bygg'); } } else if (q.hp < hp - .01) { skadet++; skadetNavn.push(byggNavn(q)); skadetBygg.push(q.id); } }
    // (kritikerløkka r3, Ingrid: «Ingen tap hos oss», men Mari Bakken ble såret – nye folk i lagene underveis veide opp for de sårede i
    // telleren) – hver mann som var frisk ved starten og nå er såret, teller (navnTap), også når det kom nye til
    const ute = F0.lag.filter(e => !levende(e) || (Array.isArray(e.menn) && Terreng.slattUt(e.menn)) || (e.flykter && !e.lei) || (!ENHETER.includes(e) && !e.lei)).length,
      // (20. des, prøvespilling: «Begge røverlagene ble slått ut» da tre av ti levde og flyktet) lag som ga opp og flyktet med kampklare menn igjen
      flyktet = F0.lag.filter(e => e.flykter && !e.lei && levende(e) && Array.isArray(e.menn) && !Terreng.slattUt(e.menn) && e.menn.some(m => m.hp >= 1)).length, N0 = navnTap(F0), N = { falne: N0.falne.concat(B0.falne), sår: N0.sår.concat(B0.sår) }, sårede = F0.menn ? N.sår.length : Math.max(0, F0.friske - b.friske - falne + B0.falne.length, N.sår.length);
    let deresFalne = 0, deresSåret = 0; for (const e of F0.lag) if (Array.isArray(e.menn)) for (const m of e.menn) { if (m.hp <= 0) deresFalne++; else if (m.hp < 1) deresSåret++; }
    // karakteren: truffet når helsa eller mannen i karakterlaget gikk ned underveis (selv om det er leget igjen)
    let karakter = null; if (F0.kar) { const k0 = F0.kar, k = karNå(), ned = (k0.hp !== null && (k0.minHp ?? k0.hp) < k0.hp - .5) || (k0.lag !== null && (k0.minLag ?? k0.lag) < k0.lag - .01);
      // (20. des, prøvespilling: «Du er såret.» i loggen, så «Du ble truffet – helsa er hel igjen» i rapporten, og «Du er på beina igjen» seks
      // timer senere) – er du såret som soldat (ute av kamp til sykTil), sier rapporten det og når du er på beina
      if (ned) karakter = { navn: k.navn || k0.navn, hp: k.hp, min: k0.minHp ?? null, falt: k.lag !== null && k.lag <= 0, såret: k.sykTil !== null || (k.lag !== null && k.lag > 0 && k.lag < 1), oppe: k.sykTil !== null && typeof klokkeslett === 'function' ? klokkeslett(k.sykTil) : null }; }
    return { falne, sårede, skadet, ødelagt, fiender: F0.lag.length, fienderUte: ute, fienderFlyktet: flyktet, skadetNavn, ødelagtNavn, skadetBygg, kom: (F0.kom || '').replace(/ mann fra [^.]*$/, m => (F0.kantSett ? ' mann fra ' + F0.kantSett : m)), deresFalne, deresSåret, karakter,
      falneNavn: N.falne.length === falne ? N.falne : null, sårNavn: N.sår.length === sårede ? N.sår : null }; }
  // (runde 14, kritiker J: «kampen har begynt» og «slått tilbake» kom samme spillminutt) – rapporten kommer tidligst KAMP.minst
  // spillminutter etter at kampen om leiren begynte; til da venter den (ventRapport), og sluttAvSeg gir ingen egen
  function giRapport(id, u) { if (gitt.has(id)) return null; const k0 = kampStart.get(id);
    if (Number.isFinite(k0) && tid - k0 < KAMP.minst && auto()) { if (!ventRapport.has(id)) ventRapport.set(id, u); return null; }
    ventRapport.delete(id); return giRapportNå(id, u); }
  function giRapportNå(id, u) { if (gitt.has(id)) return null; gitt.add(id); stoppL = null; if (gitt.size > 40) gitt.delete(gitt.values().next().value);
    const r = FO.sluttRapport({ ...tap(id), ...u }); logg(`${r.tittel}. ${r.tekst}`);
    // (kritikerløkka r1, Jonas: «angrepet ble avgjort mens jeg spolte, uten oppsummering») – kom det mens du spolte, står rapporten til du lukker den
    const spoltNå = spolt.has(id) || (typeof tempo !== 'undefined' && tempo >= AUTO.fart);
    if (auto()) { const t0 = tap(id); rapportNå = { ...r, tid, til: spoltNå ? Infinity : performance.now() + 150000, bygg: t0.skadetBygg || [], sår: (t0.sårede || 0) + (t0.falne || 0) }; hend('annet', 'angrepet er over'); } sistAlarm = ''; vis(); return r; }
  // fra spill/spillet-visning.js når en røverbølge er over: { nr, utfall: 'slått' | 'unna' | 'herjet' | 'slapp', tok, tapte }
  function slutt(u) { return giRapport('r' + u.nr, { hvem: 'Røverne', ...u }); }
  // angrepet er over uten at spillet.js meldte det (en motstanders angrepsgruppe, eller en bølge uten melding)
  function sluttAvSeg(id) { if (id.charAt(0) === 'r') { giRapport(id, { hvem: 'Røverne', nr: +id.slice(1), utfall: 'slått' }); return; }
    const F0 = fra && fra.id === id ? fra : null, ES = window.EskaleringSpill && EskaleringSpill.S ? EskaleringSpill.S() : null, side = F0 && F0.side;
    const f = ES && ES.ferdig ? ES.ferdig.slice().reverse().find(q => q.leir && q.side === side && (!F0 || q.t >= F0.t)) : null, T0 = tap(id);
    giRapport(id, { hvem: F0 ? F0.navn : 'Fienden', utfall: f ? f.utfall : T0.fiender && T0.fienderUte >= T0.fiender ? 'oppgitt' : 'ferdig' }); }
  // (kritikerløkka r3, Ingrid: resultatbanneret for bølge 2 kom tilbake ved et senere angrep, 14 spilltimer etter) – rapporten står til du
  // lukker den, men bare til banneret trenger plassen til noe annet etter at rapporten er vist, og høyst RAPPORT_SPILL spillminutter
  // (Claudes tall)
  const RAPPORT_SPILL = 240;
  function visRapport() { const r = rapportNå; if (!r || performance.now() > r.til || (Number.isFinite(r.tid) && (tid - r.tid > RAPPORT_SPILL || tid < r.tid))) { rapportNå = null; return false; } r.vist = true;
    const LS = window.LeirSpill && LeirSpill.tilstand(), sk = LS && window.Leir ? FO.skadet(repListe(LS)) : { n: 0 }, ventende = LS ? repListe(LS).filter(q => !q.opptatt && q.hp < FO.R.rep.varsel) : [];
    const SL = stoppNå(), nøkkel = ['rapport', r.tittel, ventende.length, SL ? SL.tekst : ''].join('|'); alarm.classList.add('på'); alarm.classList.add('satt'); alarm.classList.toggle('god', !!r.god); if (nøkkel === sistAlarm || (window.pekerNede && pekerNede(alarm))) return true; sistAlarm = nøkkel;
    // (skadevarselet etter angrepet står i rapporten når rapporten ikke alt sier det)
    // (ut8-kr-telefon, Jonas: «Brakke, Kjøkken og Sagbruk skadet. 2 bygg er skadet.») – nevner rapporten alt skadde bygg (med navn), kommer ikke
    // et nytt tall i tillegg (det telte bare byggene under 98 % nå)
    alarm.replaceChildren(el('span', { klasse: 'rapport' }, el('b', {}, r.tittel + '.'), ' ', el('small', {}, r.tekst + (sk.n && !/skadet|ødelagt/.test(r.tekst) ? ' ' + sk.tekst + '.' : ''))));
    if (sk.n && ventende.length) alarm.append(kn(`Reparer alle (${Leir.kroner(ventende.reduce((t, q) => t + q.pris, 0))})`, () => { reparerAlle(); rapportNå = null; vis(); }, { id: 'reparerknapp' }));
    // (runde 12) knapper dit det gjelder: det skadde bygget, og Folk (de sårede)
    { const LS2 = window.LeirSpill && LeirSpill.tilstand(), bb = LS2 && r.bygg ? r.bygg.map(i => LS2.bygg.find(q => q.id === i)).filter(Boolean) : [];
      if (bb.length) alarm.append(kn(bb.length === 1 ? `Vis ${byggNavn(bb[0]).toLowerCase()}` : 'Vis byggene', () => { if (typeof på3d !== 'undefined' && på3d) return; kam.x = bb[0].x; kam.y = bb[0].y; kam.m = Math.min(kam.m, 1); if (LeirSpill.velg) LeirSpill.velg(bb[0].id); skitten = true; }, { klasse: 'rolig', id: 'rapportbygg' }));
      if (r.sår && window.FolkSpill && FolkSpill.åpne) alarm.append(kn('De sårede', () => FolkSpill.åpne(), { klasse: 'rolig', id: 'rapportfolk' })); }
    alarm.append(kn('Lukk', () => { rapportNå = null; skade = null; alarm.classList.remove('god'); sistAlarm = ''; vis(); }, { klasse: 'rolig', id: 'rapportlukk' })); if (SL) ekstra(null, null, SL); return true; }

  // ---------- (runde 8) KAMPEN SKAL SYNES: ⏭ stopper når kampen begynner, og når de er snart framme ----------
  // PC-kritikeren: «etter én spoling sto det: alle 1 røverlag er slått ut» – spolingen gikk forbi hele kampen. Første gang et av lagene dine
  // og en angriper skyter på hverandre i et angrep: en linje i loggen og hendelsen «alarm» (flyt.js stopper spolingen og går ned til 1×).
  let kampMeldt = '', snartMeldt = '', snartAkk = 0, kampUte = '', settMeldt = '', settTid = -1e9, uteMeldt = '', uteNærMeldt = '';
  // (runde 14, kritiker J: kampen om leiren var avgjort på ett spillminutt) Claudes forslag: nær = meter – under dette fra leiren senkes
  // farten (før første skudd); innled = spillminutter etter at kampen om leiren begynte der begge sider skyter med faktoren «ild» (de søker
  // dekning, avstanden er stor) – kampen varer lenger; minst = spillminutter fra «kampen har begynt» til rapporten («slått tilbake»)
  const KAMP = { nær: 500, innled: 3, ild: .4, minst: 2 }, kampStart = new Map(), ventRapport = new Map(); let nærMeldt = '';
  KROKER.ild.push((a, b) => { if (!kampStart.size) return 1; const A = angrep(); if (!A) return 1; const k0 = kampStart.get(A.id);
    if (!Number.isFinite(k0) || tid - k0 >= KAMP.innled) return 1;
    const iA = e => A.lag.includes(e); return (iA(a) && b && b.side === 'blå') || (iA(b) && a && a.side === 'blå') ? KAMP.ild : 1; });
  KROKER.sim.push(() => { if (!ventRapport.size) return; for (const [id, u] of [...ventRapport]) { const k0 = kampStart.get(id); if (!Number.isFinite(k0) || tid - k0 >= KAMP.minst) { ventRapport.delete(id); giRapportNå(id, u); } } });
  // Claudes forslag: et eget lag så nær leiren (meter) = kampen om leiren
  const KAMP_VED = 700;
  KROKER.sim.push(dt => { if (!auto()) return; const A = angrep(); if (!A) return;
    // (bare kamp innen 3 km av leiren – R.hent – teller: en patrulje som møter angriperne langt unna, er ikke kampen om leiren)
    // (runde 12, kritiker E: «Kampen om leiren har begynt (Kari (deg) mot Røvere 1.1)» – kampen var med karakteren i en låve 1 km unna):
    // «kampen om leiren» er bare kamp der et eget lag står innen KAMP_VED av leiren; en kamp et annet sted meldes som det den er, én gang
    if (kampMeldt !== A.id) { const L = leir(), e = L && A.lag.find(q => Math.hypot(q.x - L.x, q.y - L.y) <= R.hent && iStrid(q)), b = e && iStrid(e);
      if (b && Math.hypot(b.x - L.x, b.y - L.y) <= KAMP_VED) { kampMeldt = A.id;
        if (!kampStart.has(A.id)) kampStart.set(A.id, tid); if (kampStart.size > 20) kampStart.delete(kampStart.keys().next().value);
        logg(`Kampen om leiren er i gang: ${b.navn} er i ildkamp med ${e.navn}.`); hend('alarm', `kampen om leiren har begynt (${b.navn} mot ${e.navn})`, b.x, b.y); settMeldt = A.id; }
      else if (b && kampUte !== A.id + b.navn) { kampUte = A.id + b.navn; const km2 = km(Math.hypot(b.x - L.x, b.y - L.y));
        logg(b.karakter ? `Du er i ildkamp med ${e.navn}, ${km2} fra leiren.` : `${b.navn} er i ildkamp med ${e.navn}, ${km2} fra leiren.`); hend('alarm', b.karakter ? `du er i ildkamp med ${e.navn} (${km2} fra leiren)` : `${b.navn} er i ildkamp med ${e.navn} (${km2} fra leiren)`, b.x, b.y); } }
    // (runde 14) under KAMP.nær m fra leiren: farten ned (hendelsen «alarm» – flyt.js går til 1×) før første skudd, én gang per angrep
    if (nærMeldt !== A.id) { const L = leir(), q = L ? A.lag.filter(e => !e.flykter && !e.trekker).sort((a, b) => Math.hypot(a.x - L.x, a.y - L.y) - Math.hypot(b.x - L.x, b.y - L.y))[0] : null, dq = q ? Math.hypot(q.x - L.x, q.y - L.y) : Infinity;
      if (dq <= KAMP.nær) { nærMeldt = A.id; const hvem = A.røvere ? 'røverne' : A.navn, txt = kjent(q) ? `${hvem} er ${km(dq)} ${FO.retning(Math.atan2(q.y - L.y, q.x - L.x))} for leiren` : `vaktene hører noe – ${hvem} kan være under ${KAMP.nær} m unna`;
        logg(txt.charAt(0).toUpperCase() + txt.slice(1) + '.'); hend('alarm', txt, kjent(q) ? q.x : undefined, kjent(q) ? q.y : undefined); } }
    // (runde 13, kritiker G: «hele kampen skjedde mens ⏭ spolte») første gang noen ser angriperne: en linje i loggen og hendelsen «alarm» –
    // ⏭ stopper og farten går ned til 1×, og kortet har «Vis» (flyt.js). Én gang per angrep.
    // (15. des, gjennomspilling: «Røverne er sett 2,2 km nordvest for leiren.» og «… 2,2 km fra leiren, de kommer fra nordvest.» i samme
    // minutt) – høyst én slik melding i timen, også om angrepet skulle få ny id underveis
    if (settMeldt !== A.id && !(tid - settTid >= 0 && tid - settTid < 60)) { const L = leir(), kj = L ? A.lag.filter(q => kjent(q)) : [];
      if (kj.length) { settMeldt = A.id; settTid = tid; const e = kj.slice().sort((a, b) => Math.hypot(a.x - L.x, a.y - L.y) - Math.hypot(b.x - L.x, b.y - L.y))[0], d = Math.hypot(e.x - L.x, e.y - L.y), hvem = A.røvere ? 'røverne' : A.navn;
        // (11. des, Jonas r4 #12: banneret sa «fra nord», lappen «nordøst» samtidig) – samme kant som banneret når den er låst for angrepet
        const kantNå0 = kantLås && kantLås.id === A.id && kantLås.tekst && kantLås.tekst !== 'ukjent kant' ? kantLås.tekst : null;
        // (15. des, gjennomspilling: «sett 970 m fra leiren, de kommer fra øst» mens radioen sa «900 m nordvest») – står de et helt annet
        // sted enn kanten som er meldt, sier meldingen hvor de er, og banneret får den kanten
        const her = FO.retning(Math.atan2(e.y - L.y, e.x - L.x)); let kantNå = kantNå0;
        if (kantNå && d > R.mot.inne && !/ og /.test(kantNå) && kantNå !== her && !nabo(kantNå, her)) { kantNå = null; kantLås = { t: tid, id: A.id, tekst: her, sett: true }; }
        const txt = d <= R.mot.inne ? `${hvem} er sett inne i leiren` : kantNå ? `${hvem} er sett ${km(d)} fra leiren, de kommer fra ${kantNå}` : `${hvem} er sett ${km(d)} ${FO.retning(Math.atan2(e.y - L.y, e.x - L.x))} for leiren`;
        logg(txt.charAt(0).toUpperCase() + txt.slice(1) + (satt ? '.' : ' – trykk «Forsvar leiren».')); hend('alarm', txt, e.x, e.y); } }
    // (kritikerløkka r1) din karakter står ute: én linje i loggen og hendelsen «alarm» når angrepet er i gang, og én til når angriperne er nær deg
    { const U = uteNå(); if (U && uteMeldt !== A.id) { uteMeldt = A.id; logg(U.tekst + '. Trykk «Gå hjem» i banneret, eller gå selv.'); hend('alarm', 'du står ute – ' + U.tekst.charAt(0).toLowerCase() + U.tekst.slice(1), U.k.x, U.k.y); }
      if (U && U.dn !== null && U.dn < AR.ute.nær && uteNærMeldt !== A.id) { uteNærMeldt = A.id; const t = `${A.røvere ? 'Røverne' : A.navn} er ${km(U.dn)} fra deg`; logg(t + ' – gå i dekning eller hjem.'); hend('alarm', t.charAt(0).toLowerCase() + t.slice(1), U.k.x, U.k.y); } }
    // senest ca. 10 min før de er framme (Trussel.VARSEL.snart): farten ned og et varsel til – én gang per angrep (sjekkes hvert spillminutt)
    snartAkk += dt; if (snartAkk < 1 || snartMeldt === A.id) return; snartAkk = 0;
    const V = window.Spillet && Spillet.Trussel && Spillet.Trussel.VARSEL, st = status(); if (!V || !st || st.min === null || st.min > V.snart || st.iLeiren || (st.sett && st.nær <= R.mot.inne * .5)) return;
    // (15. des) røvere som venter på mørket (krig-visning.js venterNatt), er ikke «snart framme» – loggen hadde nettopp sagt at de venter
    if ((A.lag || []).some(e => e.venterNatt)) return;
    // (20. des, prøvespilling: «Røverne er snart framme (ca. 9 min)» kom 40 minutter før de var der – de tok en omvei, og anslaget fra
    // varselet kan bare telle ned) – så lenge ingen ser dem og de i virkeligheten er lenger unna enn de rekker på den tida, venter meldingen
    { const L = leir(), lev = (A.lag || []).filter(e => levende(e)), nærmest = L && lev.length ? Math.min(...lev.map(e => Math.hypot(e.x - L.x, e.y - L.y))) : 0;
      if (!st.sett && nærmest > SNART_LANGT) return; }
    snartMeldt = A.id; const hvem = A.røvere ? 'røverne' : A.navn, txt = st.sett || st.sist ? `${hvem} er snart framme (ca. ${Math.max(1, Math.round(st.min))} min)` : `${hvem} kan være framme snart (ikke sett ennå)`;
    logg(txt.charAt(0).toUpperCase() + txt.slice(1) + (satt ? '.' : ' – trykk «Forsvar leiren».')); hend('alarm', txt); });

  // hvert sekund: alarmen, graving i stillingene, og slutten på angrepet
  // (runde 8) angrepet identifiseres med en nøkkel (røverbølgen «r2», en motstanders angrepsgruppe «erød…»): når den skifter, er angrepet over –
  // da kommer rapporten (om spillet.js ikke alt har gitt den), og forsvaret oppheves uten den gamle «Etter angrepet»-linja (rapporten sier det)
  // (11. des, Jonas r3 #2: «karakteren sto alene ved et hus 600 m fra leiren og ble målet for røverne – uten varsel») – er du ute av leiren
  // og angriperne er innen ALENE_M av deg, sies det én gang per angrep (Claudes forslag: 700 m)
  const ALENE_M = 700; let aleneMeldt = '';
  Takt.intervall(() => { if (!auto()) return; const A = angrep(); if (!A) { aleneMeldt = ''; return; } if (aleneMeldt === A.id) return;
    const k = ENHETER.find(e => e.karakter && e.side === 'blå' && levende(e)), S0 = window.OppstartSpill && OppstartSpill.tilstand(), L = S0 && S0.leir; if (!k || !L || Math.hypot(k.x - L.x, k.y - L.y) < 300) return;
    let nd = Infinity; for (const r of A.lag) nd = Math.min(nd, Math.hypot(r.x - k.x, r.y - k.y)); if (nd > ALENE_M) return;
    aleneMeldt = A.id; const t = `${A.navn} er ${Math.round(nd / 10) * 10} m fra deg, og du er alene ${Math.round(Math.hypot(k.x - L.x, k.y - L.y) / 10) * 10} m fra leiren – gå i dekning eller hjem.`;
    logg(t); window.dispatchEvent(new CustomEvent('riksbrudd-hendelse', { detail: { type: 'kontakt', tekst: t, x: k.x, y: k.y } })); }, 1000);
  Takt.intervall(() => { const t = T(), A = angrep(), aktiv = A ? A.id : t && t.aktiv ? 'r' + t.aktiv : '';
    if (sistAktiv && sistAktiv !== aktiv) { if (!gitt.has(sistAktiv) && auto()) sluttAvSeg(sistAktiv); if (satt || snap || vakt) opphev(false); motFerdig(); if (auto()) etterAngrep(); }
    if (aktiv && aktiv !== sistAktiv) { sistV = NaN; startAngrep(A, aktiv);
      // (kritikerløkka r1) forsvaret var satt før de dro ut (kanten var ukjent): nå vet vi hvor de kommer fra – lagene flyttes dit
      if (satt && settFør && A && auto()) { settFør = false; sett(false); } }
    sistAktiv = aktiv;
    snuForsvar(A);
    autoForsvar(A);
    if (typeof tempo === 'undefined' || tempo > 0) { motSteg(); repSteg(); hjemSteg(); }
    if (satt && window.Feltarbeid) for (const s of ENHETER) if (s.forsvar && s.side === 'blå' && !s.sti && !s.planlegger && !s.nedgravd && s.graver == null && !s.forsvar.voll && Math.hypot(s.x - s.forsvar.x, s.y - s.forsvar.y) < 25) Feltarbeid.startGrav(s);
    vis(); }, 1000);

  // ---------- (kritikerløkka r2, Ingrid) FORSVARET SNUR NÅR KANTEN SKIFTER ----------
  // Stillingene ble satt mot startstedet (eller før noen visste noe), men ruta eller vaktene viser at røverne kommer fra en annen kant: da
  // flytter lagene stillingene dit – så lenge ingen er i ildkamp og røverne ikke er for nær. Claudes forslag: SNU.grense (radianer) = 60°,
  // SNU.nær = meter røverne må være unna, SNU.maks = ganger per angrep, SNU.vent = spillminutter mellom hver gang.
  // (15. des, tre gjennomspillinger: i de to der lagene flyttet stillingene mens røverne var 450–520 m unna, ble de tatt på vei ut av
  // skyttergravene – 2 falne og 4 ute av kamp mot 1 såret der de sto. Det tar ca. en spilltime å grave seg ned igjen, og røverne går
  // ca. 1,2 km på den tida.) SNU.nær er derfor 900 m (før 350), og den gjelder alle røverne, ikke bare dem noen har sett.
  // (20. des, prøvespilling: ett røverlag ble sett 2,8 km i øst, lagene flyttet stillingene dit, og elleve minutter senere tilbake mot
  // nordvest der det andre laget kom) – stillingene flyttes ikke for røvere som er lenger unna enn SNU.fjern: da er det tid til å se an.
  const SNU = { grense: Math.PI / 3, nær: 900, maks: 3, vent: 10, fjern: 2000 };
  function snuForsvar(A) { if (!satt || øv || !A || !auto() || !FO.ulik) return false; const L = leir(); if (!L) return false;
    if (omSatt.id !== A.id) omSatt = { id: A.id, n: 0, t: -1e9 };
    if (omSatt.n >= SNU.maks || tid - omSatt.t < SNU.vent || A.lag.some(e => e.planlegger)) return false;
    const v = retningMotFienden(); if (!Number.isFinite(v) || !FO.ulik(v, settV, SNU.grense)) return false;
    if (A.lag.some(e => iStrid(e)) || A.lag.some(e => levende(e) && Math.hypot(e.x - L.x, e.y - L.y) < SNU.nær)) return false;
    { const k = A.lag.filter(e => levende(e) && kjent(e)); if (k.length && k.every(e => Math.hypot(e.x - L.x, e.y - L.y) > SNU.fjern)) return false; }
    // (Ingrid r7 #8, Jonas r7 #8: banneret sa «fra sørøst», loggen «fra sørvest» om samme bølge) – loggen bruker kanten banneret viser
    // (15. des, gjennomspilling: «Røverne kommer fra nord – lagene flytter stillingene dit» og så «går i stilling mot øst») – stillingene
    // flyttes mot v; loggen og banneret sier den kanten (den låste beholdes bare når den er den samme eller nabohimmelretningen)
    const kt = kantFor(v); if (!(kantLås && kantLås.id === A.id && kantLås.tekst === kt)) kantLås = { t: tid, id: A.id, tekst: kt, sett: !!(kantLås && kantLås.id === A.id && kantLås.sett) };
    omSatt.n++; omSatt.t = tid; logg(`${A.røvere ? 'Røverne' : A.navn} kommer fra ${kt} – lagene flytter stillingene dit.`); sett(false); return true; }
  // ---------- (runde 12) LEIREN FORSVARES AV SEG SELV NÅR DU SPOLER ----------
  // PC-kritiker F: «Den andre bølgen tapte jeg fordi den kom mens jeg spolte, og "Forsvar leiren" må trykkes manuelt» (67-krig-dag3.png).
  // Står farten på 60× eller mer (også ⏭) mens et angrep på leiren er i gang – eller er angriperne nærmere enn AUTO.nær – setter lagene
  // hjemme seg i forsvar av seg selv, akkurat som «Forsvar leiren», og loggen sier det. Én gang per angrep: opphever du, står det.
  // Claudes forslag. Ikke i testene uten ForsvarSpill.test.
  const AUTO = { fart: 60, nær: 600 }, autoGjort = new Set(), spolt = new Set();
  function autoForsvar(A) { if (!auto() || !A || satt || autoGjort.has(A.id)) return null; const L = leir(); if (!L) return null;
    if (typeof tempo !== 'undefined' && tempo >= AUTO.fart) spolt.add(A.id);
    const nær = A.lag.some(e => Math.hypot(e.x - L.x, e.y - L.y) <= AUTO.nær); if (!spolt.has(A.id) && !nær) return null;
    autoGjort.add(A.id); const hvem = A.røvere ? 'Røverne' : A.navn;
    logg(spolt.has(A.id) ? `${hvem} kom mens du spolte: lagene hjemme forsvarer leiren av seg selv (som «Forsvar leiren»).` : `${hvem} er nesten i leiren: lagene hjemme forsvarer den av seg selv (som «Forsvar leiren»).`);
    const r = sett(false); return r; }
  // ---------- kartet: pil fra røverne mot leiren, og stillingene ----------
  KROKER.tegn.push((g, vx0, vy1) => { const L = leir(); if (!L) return; const m = kam.m, sx = X => (X - vx0) / m, sy = Y => (vy1 - Y) / m; g.save();
    for (const e of røvere()) { if (!synlig(e)) continue; const x0 = sx(e.x), y0 = sy(e.y), x1 = sx(L.x), y1 = sy(L.y), d = Math.hypot(x1 - x0, y1 - y0); if (d < 30) continue; const ux = (x1 - x0) / d, uy = (y1 - y0) / d, l = Math.min(d - 16, 90);
      g.strokeStyle = 'rgba(232,110,80,.9)'; g.fillStyle = 'rgba(232,110,80,.9)'; g.lineWidth = 2.5; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(x0 + ux * 14, y0 + uy * 14); g.lineTo(x0 + ux * l, y0 + uy * l); g.stroke(); g.setLineDash([]);
      const px = x0 + ux * (l + 8), py = y0 + uy * (l + 8); g.beginPath(); g.moveTo(px, py); g.lineTo(px - ux * 11 - uy * 6, py - uy * 11 + ux * 6); g.lineTo(px - ux * 11 + uy * 6, py - uy * 11 - ux * 6); g.closePath(); g.fill(); }
    // (runde 8) KAMPEN I 2D: munningsglimt ved den som skyter (de første 0,35 s av hver salve i SKUDD) og en pulserende ring med «I ildkamp»
    // ved lagene som skyter eller blir skutt på – egne lag (der du vet hvor de er) og fiender du ser
    { const nå = performance.now(), iKamp = new Set();
      for (const k of SKUDD) { if (!k.a || !k.b) continue; const synA = k.a.side === 'blå' ? !KROKER.skjul.some(f => f(k.a)) : synlig(k.a); if (!synA && !(k.b.side === 'blå' && !KROKER.skjul.some(f => f(k.b)))) continue;
        if (synA) iKamp.add(k.a); if (k.b.side === 'blå' ? !KROKER.skjul.some(f => f(k.b)) : synlig(k.b)) iKamp.add(k.b);
        const alder = 1400 - (k.til - nå); if (!synA || alder > 350) continue; const x = sx(k.a.x), y = sy(k.a.y); if (x < -30 || y < -30 || x > VW + 30 || y > VH + 30) continue;
        const v = Math.atan2(sy(k.b.y) - y, sx(k.b.x) - x), r0 = 9, l = 7 * (1 - alder / 350) + 3; g.strokeStyle = 'rgba(255,236,170,.95)'; g.lineWidth = 2;
        for (const dv of [-.45, 0, .45]) { g.beginPath(); g.moveTo(x + Math.cos(v + dv) * r0, y + Math.sin(v + dv) * r0); g.lineTo(x + Math.cos(v + dv) * (r0 + l), y + Math.sin(v + dv) * (r0 + l)); g.stroke(); }
        g.fillStyle = 'rgba(255,214,120,.9)'; g.beginPath(); g.arc(x + Math.cos(v) * r0, y + Math.sin(v) * r0, 2.6, 0, 6.283); g.fill(); skitten = true; }
      const puls = .55 + .45 * Math.sin(nå / 160);
      for (const s of iKamp) { if (!Array.isArray(s.menn) || !levende(s)) continue; const x = sx(s.x), y = sy(s.y); if (x < -30 || y < -30 || x > VW + 30 || y > VH + 30) continue;
        g.strokeStyle = s.side === 'blå' ? `rgba(255,200,120,${.5 + .4 * puls})` : `rgba(240,110,80,${.5 + .4 * puls})`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 15 + 3 * puls, 0, 6.283); g.stroke();
        if (s.side === 'blå') { g.font = '600 12px "Cormorant Garamond",serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(40,14,8,.9)'; const t = 'I ildkamp', ty = window.Etikett ? Etikett.tekst(g, t, x, y + 30, 1, Etikett.REGLER.prio.viktig) : y + 30; g.strokeText(t, x, ty); g.fillStyle = '#ffb49a'; g.fillText(t, x, ty); } skitten = true; } }
    if (satt) for (const s of ENHETER) { if (!s.forsvar || s.side !== 'blå') continue; const x = sx(s.forsvar.x), y = sy(s.forsvar.y); if (x < -20 || y < -20 || x > VW + 20 || y > VH + 20) continue; g.strokeStyle = s.forsvar.voll ? 'rgba(240,215,154,.95)' : 'rgba(150,190,235,.95)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9, 0, 6.283); g.stroke(); g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.moveTo(x, y - 4); g.lineTo(x, y + 4); g.stroke(); }
    g.restore(); });

  // ---------- (runde 13, kritiker H: «røverne kom aldri – varselet ble flyttet et døgn fram») NESTE BØLGE: én tid og en nedtelling ----------
  // Tida er SpilletSpill.T().nesteSpill (spillminutter), som nå lagres og holdes fast etter omlasting (trussel-lagring.js). Med usikkerhet
  // (Forsvar.når: «trolig i natt (ca. kl. 02–05)») og en nedtelling. Bølgen kan komme før om du spiller lenge i sanntid (spillet-visning.js).
  function neste() { const t = T(); if (!t || t.aktiv || !Number.isFinite(t.nesteSpill)) return null; const igjen = Math.max(0, t.nesteSpill - tid);
    // (runde 14, kritiker I: «om under 1 min · trolig innen en time») – før de er på vei står det når de drar ut, ikke når de er framme
    return { min: igjen, når: FO.når(tid, t.nesteSpill), nedtelling: FO.nedtelling(igjen), tekst: igjen < 1 ? 'Røverne drar ut mot leiren nå – varselet kommer straks' : `Røverne drar ut mot leiren ${FO.når(tid, t.nesteSpill)} – om ${FO.nedtelling(igjen)}` }; }
  // brikke øverst til venstre (narhud.js, VARSEL_TILLEGG) med nedtellingen når neste bølge er under NESTE_BRIKKE spillminutter unna
  // (Claudes forslag: 12 timer). Ikke i testene uten ForsvarSpill.test.
  const NESTE_BRIKKE = 720;
  (window.VARSEL_TILLEGG = window.VARSEL_TILLEGG || []).push(() => { if (!auto()) return []; const n = neste(); if (!n || n.min > NESTE_BRIKKE) return [];
    return [{ i: 'varsel', k: n.min <= 120 ? 'fare' : '', t: FO.utTekst ? FO.utTekst(n.min) : `Røverne om ${n.nedtelling}`, s: n.min < 1 ? 'snart på vei' : n.når, f: () => logg(n.tekst + '.') }]; });
  const nesteLinje = e => { const n = neste(); return n ? e('div', { klasse: 'raad', id: 'nestebolge' }, n.tekst + '.') : ''; };
  // ---------- Leir-menyen: beredskapen ----------
  (window.LEIR_MENY = window.LEIR_MENY || []).push((hode, { el: e, knapp }) => { const B = beredskap(); if (!B) return; const t = T(), neste = t && window.Spillet ? Spillet.Trussel.lag((t.bølge || 0) + 1) : null;
    hode.append(e('h3', { 'data-fane': 'bygg' }, 'Forsvar'));
    const boks = e('div', { klasse: 'forsvar ' + (B.sum < 30 ? 'svak' : B.sum < 55 ? 'svak' : B.sum < 80 ? 'middels' : '') }, e('div', { klasse: 'sum' }, e('b', {}, `Beredskap ${B.sum} av 100 – ${B.ord}`), e('small', {}, t && t.aktiv ? 'angrep pågår' : neste ? `neste bølge: ${neste} røverlag` : '')), nesteLinje(e), e('div', { klasse: 'strek' }, e('i', { style: `width:${B.sum}%` })));
    for (const p of B.punkter) boks.append(e('div', { klasse: 'p' + (p.ok ? ' ok' : ''), 'data-punkt': p.id }, e('span', { klasse: 'h' }, p.ok ? '✓' : '○'), e('span', {}, p.navn, ' ', e('small', {}, p.tekst)), e('small', {}, `${p.poeng}/${p.av}`)));
    if (B.råd.length) boks.append(e('div', { klasse: 'raad' }, 'Dette hjelper mest nå: ' + B.råd[0]));
    { const P = prognose(); if (P) boks.append(e('div', { klasse: 'raad', id: 'forsvarsjanse' }, P.tekst + (t && t.aktiv ? '' : ' mot neste bølge') + '.')); }
    boks.append(satt ? knapp(røvere().length || !øv ? 'Opphev forsvaret' : 'Avslutt øvelsen', () => { opphev(false); if (LeirSpill.visMeny) LeirSpill.visMeny(); }, { id: 'forsvaropphev' }) : knapp(røvere().length ? 'Forsvar leiren nå' : 'Øv: sett lagene i stilling', () => { sett(!røvere().length); if (LeirSpill.visMeny) LeirSpill.visMeny(); }, { id: 'forsvarov' }));
    { const LS = window.LeirSpill && LeirSpill.tilstand(), sk = LS && window.Leir ? FO.skadet(repListe(LS).filter(q => !q.opptatt)) : { n: 0 }, på = repPå();
      boks.append(knapp(`Byggelagene reparerer av seg selv: ${på ? 'på' : 'av'}`, () => { settRep(!repPå()); if (LeirSpill.visMeny) LeirSpill.visMeny(); }, { id: 'reparerauto' }));
      if (sk.n) boks.append(knapp(`${sk.tekst} – reparer alle`, () => { reparerAlle(); if (LeirSpill.visMeny) LeirSpill.visMeny(); }, { id: 'reparerallemeny' })); }
    boks.append(e('small', { style: 'display:block;margin-top:6px;color:var(--ink-dim,#a99)' }, 'Når røverne kommer, står det et banner øverst. «Forsvar leiren» sender alle lag innen 3 km i stilling på den siden fienden kommer fra, bak sandsekkvollene først, og lar dem grave seg ned. Folk på «vakt» blir Leirvakta. Kommer røverne inn i leiren, går lagene hjemme og Leirvakta mot dem av seg selv. Mellom angrepene reparerer ledige byggelag de mest skadde byggene (det koster penger; 300 000 kr blir alltid igjen i kassa).'));
    hode.append(boks); });
  // ---------- (runde 4) MOT RØVERNE I LEIREN: lagene hjemme og Leirvakta går mot dem av seg selv ----------
  // Lag innen 3 km (R.hent) som står stille, er i forsvarsstilling eller allerede går mot røverne – ikke lag på vei et annet sted
  // (en ordre fra deg), om bord eller slått ut. Folk på «vakt» blir Leirvakta som når du trykker «Forsvar leiren».
  const kanStille = s => (window.kanOrdreStille ? kanOrdreStille(s) : true);
  const stiSlutt = s => (s.sti && s.sti.length ? s.sti[s.sti.length - 1] : null);
  const motVår = s => { const e = stiSlutt(s); return !e || (s.motMål && Math.hypot(e[0] - s.motMål.x, e[1] - s.motMål.y) < 25) || (s.forsvar && Math.hypot(e[0] - s.forsvar.x, e[1] - s.forsvar.y) < 25); };
  let motMeldt = false;
  // inne i leiren: nær midten, eller så nær et bygg at de skader det (HERJER i leir-visning.js). (Kjøring 7: Ravnsunds lag
  // raserte leiren på dag 6 mens lagene sto stille – derfor gjelder det alle fiender i leiren, ikke bare røverbølgen.)
  const herjere = () => { const L = leir(); return L ? ENHETER.filter(e => e.side !== 'blå' && levende(e) && Array.isArray(e.menn) && !e.trekker && !e.flykter && !Terreng.slattUt(e.menn) && (Math.hypot(e.x - L.x, e.y - L.y) <= R.mot.inne || (window.HERJER && HERJER.has(e)))) : []; };
  let selvVakt = false;
  function motSteg() { if (!auto()) return; const L = leir(); if (!L) return; const inne = herjere();
    if (!inne.length) { if (motMeldt) motFerdig();
      // Leirvakta som kom av seg selv uten røverbølge (fiender fra en fraksjon), legger ned våpnene når de er ute av leiren
      if (selvVakt && vakt && !satt && !(T() && T().aktiv)) opphev(false); if (!vakt) selvVakt = false; return; }
    if (!vakt) { const lv = leirvakt({ x: L.x + 12, y: L.y, voll: false }); if (lv) { selvVakt = true; logg(`Leirvakta (${lv.menn.length} fra vakta) tar opp våpen.`); } }
    const lag = egne().filter(s => !s.ombord && !s.planlegger && !Terreng.slattUt(s.menn) && Math.hypot(s.x - L.x, s.y - L.y) <= R.hent && motVår(s));
    if (vakt && levende(vakt) && !vakt.planlegger) lag.push(vakt);
    const navn = [];
    for (const q of FO.motHerjere(lag, inne, L)) { const s = q.lag;
      // på vei dit vi sendte laget, og målet har ikke flyttet seg mye; eller står alt nær nok; eller fikk ordre for under 4 s siden
      if (s.sti && s.motMål && Math.hypot(s.motMål.x - q.mål.x, s.motMål.y - q.mål.y) < R.mot.ny) continue;
      if (!s.sti && q.meter <= R.mot.avstand + R.mot.nær) continue;
      // står laget stille og skyter alt (kjøring 6b: lagene flyttet seg hele tiden etter røverne og traff dårlig på marsj)
      if (!s.sti && s.skyterPå && s.skyterPå.size && q.meter <= R.mot.skyter) continue;
      if (performance.now() - (s.motTid || 0) < 4000 || !kanStille(s)) continue;
      s.motHerjer = q.fi.navn; s.motMål = q.mål; s.motTid = performance.now(); ordre(s, q.mål.x, q.mål.y, true); navn.push(s.navn); }
    if (navn.length && !motMeldt) { motMeldt = true; logg(`${inne.some(e => e.raid) ? 'Røverne' : 'Fienden'} er inne i leiren! ${navn.length < 2 ? navn.join('') : navn.slice(0, -1).join(', ') + ' og ' + navn[navn.length - 1]} går mot dem.`); } }
  // røverne er ute av leiren (eller angrepet er over): lagene i forsvarsstilling går tilbake dit
  function motFerdig() { motMeldt = false; for (const s of ENHETER) { if (!s.motMål) continue; const gikk = motVår(s); delete s.motHerjer; delete s.motMål; delete s.motTid; if (gikk && s.forsvar && levende(s) && Math.hypot(s.x - s.forsvar.x, s.y - s.forsvar.y) > 12) ordre(s, s.forsvar.x, s.forsvar.y, true); } }

  // ---------- (runde 4) HJEM IGJEN: lag som trakk seg tilbake av seg selv (stridsreglene), går hjem når faren er over ----------
  function hjemSteg() { if (!auto()) return; const L = leir(); if (!L) return; let n = 0;
    for (const s of egne()) { const v = s.egetValg; if (!v || !/^trakk/.test(v.hva) || s.sti || s.planlegger || s.ombord || s.hjemSendt === v.t || tid - v.t < R.hjem.vent) continue;
      const d = Math.hypot(s.x - L.x, s.y - L.y); if (d < R.hjem.fra || d > R.hent) continue;
      if (ENHETER.some(e => e.side !== 'blå' && levende(e) && Math.hypot(e.x - s.x, e.y - s.y) < R.hjem.fiende)) continue;
      if (!kanStille(s)) continue; s.hjemSendt = v.t; const a = tilfV() * 6.2832; ordre(s, L.x + Math.cos(a) * 40, L.y + Math.sin(a) * 40, true);
      logg(`${s.navn} trakk seg tilbake tidligere og går nå hjem til leiren igjen.`); if (++n >= 3) break; } }

  // ---------- (runde 4) REPARASJON: byggelagene reparerer skadde bygg når de ikke har annet å gjøre ----------
  // Standard på (også i lagrede spill); valget lagres per leir i «riksbrudd-reparer». Bare mellom angrepene, og reserven blir i kassa.
  const REP_NØKKEL = 'riksbrudd-reparer', leirId = () => { const L = leir(); return L ? Math.round(L.x) + ',' + Math.round(L.y) : ''; };
  const repLes = () => { try { const d = JSON.parse(localStorage.getItem(REP_NØKKEL) || 'null'); return d && d.leir === leirId() ? d.d : null; } catch (e) { return null; } };
  let repValg = null;
  const repPå = () => { if (!repValg || repValg.leir !== leirId()) repValg = { leir: leirId(), auto: (repLes() || { auto: true }).auto !== false }; return repValg.auto; };
  function settRep(på) { repPå(); repValg.auto = !!på; try { localStorage.setItem(REP_NØKKEL, JSON.stringify({ leir: leirId(), d: { auto: !!på } })); } catch (e) { /* sperret */ } }
  const bonus = () => (window.OppstartSpill && OppstartSpill.bonus ? OppstartSpill.bonus() : {});
  // byggene som kan repareres: ferdige, ikke ødelagt, ikke opptatt – med prisen
  const repListe = LS => LS.bygg.filter(b => Leir.ferdig(b) && b.hp > 0 && b.hp < 1).map(b => ({ id: b.id, hp: b.hp, opptatt: !!b.arbeid, pris: (Leir.reparerKostnad(b, bonus()) || { pris: 0 }).pris }));
  function reparer(ider, stille) { const LS = window.LeirSpill && LeirSpill.tilstand(); if (!LS) return 0; let n = 0;
    for (const id of ider) { const b = LS.bygg.find(q => q.id === id), r = b && Leir.reparer(LS, id, OppstartSpill.betal, bonus()); if (!r || r.feil) continue; n++;
      if (!stille) logg(`Byggelaget reparerer ${(Leir.BYGG[b.type] || {}).navn ? Leir.BYGG[b.type].navn.toLowerCase() : 'et bygg'} (${Leir.kroner(r.pris)}, ca. ${Leir.tidTekst(r.timer * 60)}).`); }
    if (n) { if (LeirSpill.lagre) LeirSpill.lagre(); if (LeirSpill.visMeny) LeirSpill.visMeny(); skitten = true; } return n; }
  let repSist = 0;
  function repSteg(tving) { if (!auto() || !repPå() || !window.Leir || !window.LeirSpill) return; const t = T(); if (t && t.aktiv) return; if (!tving && performance.now() - repSist < 3000) return; repSist = performance.now();
    const LS = LeirSpill.tilstand(), S = window.OppstartSpill && OppstartSpill.tilstand(); if (!LS || !S) return; const ledige = Leir.byggelag(LS) - Leir.jobber(LS).length; if (ledige <= 0) return;
    // ikke mens fiender er i leiren (byggene ville bli skadet igjen med en gang)
    const L = leir(); if (L && ENHETER.some(e => e.side !== 'blå' && levende(e) && Math.hypot(e.x - L.x, e.y - L.y) <= R.mot.inne + 50)) return;
    reparer(FO.velgReparasjon(repListe(LS), ledige, S.penger)); }
  // «Reparer alle»: alle skadde bygg i køen så langt pengene rekker (uten reserve – du har trykket selv)
  function reparerAlle() { const LS = window.LeirSpill && LeirSpill.tilstand(); if (!LS) return 0; const ider = repListe(LS).filter(q => !q.opptatt && q.hp < 1).sort((a, b) => a.hp - b.hp).map(q => q.id), n = reparer(ider, true);
    logg(n ? `${n} bygg står i køen for reparasjon.` : 'Ingen bygg kunne repareres nå (opptatt, eller ikke nok penger).'); skade = null; vis(); return n; }

  // ---------- (runde 4) SKADEVARSELET etter et angrep: «N bygg er skadet» med knapp ----------
  function etterAngrep() { const LS = window.LeirSpill && LeirSpill.tilstand(); if (!LS || !window.Leir) return; const s = FO.skadet(repListe(LS)); skade = s.n ? { ...s, til: performance.now() + 180000 } : null; vis(); }
  function visSkade() { const LS = window.LeirSpill && LeirSpill.tilstand(); if (!LS || performance.now() > skade.til) { skade = null; return false; } const s = FO.skadet(repListe(LS)); if (!s.n) { skade = null; return false; }
    const ventende = repListe(LS).filter(q => !q.opptatt && q.hp < FO.R.rep.varsel), auto2 = repPå(), liten = ventende.length ? (auto2 ? 'byggelagene reparerer dem etter tur' : 'reparer dem før neste bølge') : 'byggelagene reparerer dem nå';
    const nøkkel = ['skade', s.n, ventende.length, auto2].join('|'); alarm.classList.add('på'); alarm.classList.add('satt'); if (nøkkel === sistAlarm || (window.pekerNede && pekerNede(alarm))) return true; sistAlarm = nøkkel;
    alarm.replaceChildren(el('span', {}, el('b', {}, s.tekst), ' ', el('small', {}, liten)));
    if (ventende.length) alarm.append(kn(`Reparer alle (${Leir.kroner(ventende.reduce((t, q) => t + q.pris, 0))})`, reparerAlle, { id: 'reparerknapp' }));
    alarm.append(kn('Lukk', () => { skade = null; vis(); }, { klasse: 'rolig' })); return true; }

  // VAKTTÅRNET SER RØVERNE PÅ LANGT HOLD (19. nov, Claudes forslag – Spillet.Trussel.VARSEL.tårn, 1,5 km): et bemannet vakttårn er
  // det som gir varsel i tide
  KROKER.ser.push(e => { if (!e || !(e.raid > 0) || e.side === 'blå') return false; const V = window.Spillet && Spillet.Trussel && Spillet.Trussel.VARSEL; if (!V) return false;
    const f = fsv(); return !!(f.tårn && f.tårn.some(b => Number.isFinite(b.x) && Math.hypot(b.x - e.x, b.y - e.y) <= V.tårn)); });
  // etter omlasting (spill/trussel-lagring.js): forsvaret var satt – lagene har plassen og reglene sine igjen
  // (runde 13, kritiker G: «etter omlasting var Forsvar leiren borte») – TrusselLagringSpill.tilbake kalles fra start() i spillet-visning.js
  // FØR SpilletSpill er klar, så T() var null og forsvaret ble ikke satt. Nå settes det også da (bare ikke når vi vet at ingen angriper).
  function gjenopprett() { const t = T(); if ((t && !t.aktiv) || satt) return false; satt = true; sistAlarm = ''; vis(); return true; }
  // anslaget lagres med angrepet (trussel-lagring.js), så det er det samme etter omlasting
  const anslagTilstand = () => (est && Number.isFinite(est.v) ? { id: est.id, v: est.v, t: est.t, minNær: Number.isFinite(est.minNær) ? est.minNær : null, sett: !!est.sett, rute: !!est.rute } : null);
  function settAnslag(o) { if (!o || typeof o.id !== 'string' || !Number.isFinite(o.v) || !Number.isFinite(o.t)) return false;
    est = { id: o.id, v: o.v, t: o.t, minNær: Number.isFinite(o.minNær) ? o.minNær : Infinity, sett: !!o.sett, rute: !!o.rute }; sistAlarm = ''; return true; }
  // (kritikerløkka r1) kampen om leiren pågår: den har begynt (kampStart), eller angriperne er nærmere enn KAMP.nær – da spoler ⏭ ikke i 600× (flyt.js)
  // (ut8-kr-telefon, Jonas: «⏭ holdt meg på 10×» fra 12:56 til 14:24 mens røverne ikke var sett) – kampen regnes bare som i gang når det er
  // skutt de siste KAMP_STILLE spillminuttene (Claudes forslag), eller angriperne er nær
  const KAMP_STILLE = 20; let sisteKamp = -Infinity;
  KROKER.sim.push(() => { const A = angrep(); if (A && A.lag.some(q => levende(q) && iStrid(q))) sisteKamp = tid; });
  function kampPågår() { const A = angrep(), L = leir(); if (!A || !L) return false; if (kampStart.has(A.id) && tid - sisteKamp <= KAMP_STILLE) return true; return A.lag.some(e => !e.trekker && !e.flykter && Math.hypot(e.x - L.x, e.y - L.y) <= KAMP.nær); }
  // (kritikerløkka r3) hvor langt angrepet er kommet – flyt.js senker farten én gang per angrep, først når angriperne er sett, er under
  // KAMP.nær m unna eller kampen har begynt
  // (nøkkel = angrepet og når det startet: et nytt spill i samme side har bølge 1 igjen)
  const fase = () => { const A = angrep(); return A ? { id: A.id, nøkkel: A.id + '@' + (fra && fra.id === A.id ? Math.round(fra.t) + '/' + fra.løp : '?'), sett: settMeldt === A.id, nær: nærMeldt === A.id, kamp: kampStart.has(A.id) } : null; };
  window.ForsvarSpill = { fase, AR, prognose, ventetBølge, uteNå, gåHjem, stoppLinje, kampPågår, bannerOppe: () => alarm.classList.contains('på') && !!alarm.getClientRects().length, øvelse: () => øv, kamp14: { KAMP, kampStart, ventRapport }, beredskap, sett, autoForsvar, AUTO, opphev, gjenopprett, anslagTilstand, settAnslag, neste, kjent, anslag, status, angrep, slutt, rapport: () => rapportNå, lukkRapport: () => { rapportNå = null; vis(); }, erSatt: () => satt, vakt: () => vakt, vis, retning: () => sistV, settRetning: v => { sistV = v; kantLås = null; },
    test: false, motSteg, motFerdig, hjemSteg, herjere, repSteg, reparerAlle, repPå, settRep, etterAngrep, skade: () => skade, lukkSkade: () => { skade = null; vis(); } };
})();
