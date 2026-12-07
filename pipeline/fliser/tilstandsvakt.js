/* Riksbrudd – TILSTANDSVAKT for kontrollen (ut14, 3. des). Brukes av sjekk.js sin vaktløkke; reglene (etterlattAvVakt) er uten nettleser
 * og prøves i test_tilstandsvakt.js.
 */
'use strict';
// Det en vakt ikke skal etterlate seg. Alle vaktene kjører i samme side, så en vakt som ikke rydder,
// velter en senere vakt – og feilen ble da skrevet på den som kom etter (karakteren død etter «lokke-r3-angrep» ga FEIL i «spill i 2D»
// og «etasjer»; et kort som sto igjen, ga FEIL i «morgenmøtet»). Etter hver vakt leses tilstanden i ETT kall (billig), og vaktløkka
// sammenlikner med tilstanden før: det som er etterlatt, blir en egen FEIL på vakta som gjorde det, og det som lar seg rydde, ryddes
// (ryddEtterVakt) så vaktene etterpå ikke rammes. SJEKK_TILSTAND=1 skriver alt som endret seg etter hver vakt (til feilsøking).
const KORT_MED_VALG = ['hendelse', 'samfunnkort', 'morgenkort', 'formkort', 'krigkort', 'loggvelkommen'];
const tilstandEtterVakt = pg => pg.evaluate(KORT => { const ut = {}, prøv = (k, f) => { try { ut[k] = f(); } catch (e) { ut[k] = 'feil: ' + String(e && e.message).slice(0, 60); } };
  prøv('karakter', () => ENHETER.filter(e => e.karakter === true).length);
  prøv('karakterLever', () => ENHETER.some(e => e.karakter === true && levende(e)));
  prøv('karakterHp', () => { const k = ENHETER.find(e => e.karakter === true); return k ? k.menn.map(m => +(+m.hp).toFixed(2)) : null; });
  prøv('lagnavn', () => ENHETER.map(e => e.navn + (e.side === 'blå' ? '' : ' (' + e.side + ')')));
  prøv('blåMenn', () => ENHETER.filter(e => e.side === 'blå').reduce((n, e) => n + e.menn.filter(m => m.hp > 0).length, 0));
  prøv('kjøretøy', () => KJORETOY.length);
  prøv('tempo', () => tempo);
  prøv('fartsknapp', () => { const b = document.querySelector('#sp0.på, #sp1.på, #sp2.på, #sp3.på, #sp4.på'); return b ? b.id : null; });
  prøv('tid', () => Math.round(tid));
  prøv('ai', () => !!(window.AI && AI.på));
  prøv('d3', () => !!på3d);
  // 3D-utsnittet og kameraet (7. des): vaktene deler 3D-scenen – leses etter at byggingen har falt til ro (ro3d under)
  prøv('utsnitt', () => (på3d && typeof R3 !== 'undefined' && R3 && R3.ut ? [R3.ut.cx, R3.ut.cy, R3.ut.S].map(v => Math.round(v * 10) / 10) : null));
  prøv('bane', () => { if (!på3d || typeof R3 === 'undefined' || !R3 || !R3.bane) return null; const b = {}; for (const k of ['x', 'y', 'avst', 'yaw', 'pitch']) b[k] = Math.round((+R3.bane[k] || 0) * 1000) / 1000; return b; });
  prøv('går', () => !!(typeof R3 !== 'undefined' && R3 && R3.fot));
  prøv('kort', () => KORT.filter(id => { const e = document.getElementById(id); return !!(e && e.classList.contains('på')); }));
  prøv('kortTekst', () => { const id = KORT.find(q => { const e = document.getElementById(q); return !!(e && e.classList.contains('på')); }); return id ? document.getElementById(id).textContent.replace(/\s+/g, ' ').slice(0, 100) : ''; });
  prøv('kortkø', () => (window.Kortkø && Kortkø.venter ? Kortkø.venter().map(q => q.id) : []));
  prøv('angrep', () => (window.SpilletSpill && SpilletSpill.klar() ? SpilletSpill.T().aktiv : null));
  // bølgenummeret og røverlagene (7. des, bare til opplysning i SJEKK_TILSTAND): «seier» uteble i delen etter vaktene i én full kjøring
  prøv('bølge', () => (window.SpilletSpill && SpilletSpill.klar() ? SpilletSpill.T().bølge : null));
  prøv('røverlag', () => ENHETER.filter(e => e.raid).map(e => e.raid));
  prøv('penger', () => Math.round(OppstartSpill.tilstand().penger));
  prøv('folk', () => FolkSpill.tilstand().personer.length);
  prøv('bygg', () => LeirSpill.tilstand().bygg.length);
  prøv('modus', () => (window.KontrollromSpill ? [KontrollromSpill.på(), KontrollromSpill.modus()] : null));
  prøv('prøveflagg', () => Object.keys(window).filter(k => /Spill$/.test(k) && window[k] && window[k].test === true).sort());
  prøv('kroker', () => Object.keys(KROKER).map(k => k + ':' + KROKER[k].length).filter(t => !/:0$/.test(t)).join(','));
  prøv('valgt', () => (valgt ? valgt.navn || true : null));
  // markedet (uten klokkene sine) og salgsandelen: prøveflagget SpilletSpill.test slipper markedet løs – se ryddMarked under
  prøv('marked', () => { const M = window.SpilletSpill && SpilletSpill.klar() ? SpilletSpill.M() : null; if (!M) return null; const k = { ...M }; delete k.ekte; delete k.spilldag; return JSON.stringify(k); });
  prøv('salg', () => (window.Leir && Leir.REGLER ? Leir.REGLER.salg : null));
  // prisene i leiren slik de står (settPriser regner dem ut av markedet – i kontrollen står de ellers på grunnprisene med salg 0,5)
  prøv('priser', () => { const p = {}; for (const [v, m] of Object.entries(Leir.MATERIALER)) if (m && Number.isFinite(m.pris)) p[v] = m.pris; return { p, diesel: Leir.DRIVSTOFF ? Leir.DRIVSTOFF.prisPerLiter : null, mat: window.FolkRegler && FolkRegler.R ? FolkRegler.R.matPris : null }; });
  prøv('nøkler', () => Object.keys(localStorage).filter(k => /^riksbrudd/.test(k)).length);
  prøv('frø', () => (window.Tilfeldig ? Tilfeldig.lagre() : null));
  return ut; }, KORT_MED_VALG).catch(e => ({ feil: String(e && e.message).slice(0, 200) }));
// det vakta etterlot seg: { feil: [...] } er brudd (FEIL på vakta), { merk: [...] } er ting som bare skrives (se docs/natt/ut14-ustabil.md)
function etterlattAvVakt(f, n) { const feil = [], merk = [], lik = (a, b) => JSON.stringify(a) === JSON.stringify(b), liste = v => (Array.isArray(v) ? v : []);
  if (!f || !n || f.feil || n.feil) return { feil: n && n.feil ? ['tilstanden kunne ikke leses: ' + n.feil] : [], merk, marked: false };
  if (f.karakter >= 1 && !(n.karakter >= 1)) feil.push('karakteren er borte fra kartet');
  else if (f.karakterLever === true && n.karakterLever !== true) feil.push(`karakteren er død (helse ${liste(f.karakterHp).join('/')} -> ${liste(n.karakterHp).join('/')})`);
  const nyeKort = liste(n.kort).filter(id => !liste(f.kort).includes(id)), nyKø = liste(n.kortkø).filter(id => !liste(f.kortkø).includes(id));
  if (nyeKort.length) feil.push(`kort står oppe: ${nyeKort.map(id => '#' + id).join(', ')}${n.kortTekst ? ' («' + n.kortTekst + '»)' : ''}`);
  if (nyKø.length) feil.push(`kort venter i køen: ${nyKø.join(', ')}`);
  if (n.tempo !== f.tempo) feil.push(`farten er ${n.tempo}× (var ${f.tempo}×)`);
  if (n.ai !== f.ai) feil.push(`AI-en er ${n.ai ? 'på' : 'av'} (var ${f.ai ? 'på' : 'av'})`);
  if (!lik(n.prøveflagg, f.prøveflagg)) { const på = liste(n.prøveflagg).filter(k => !liste(f.prøveflagg).includes(k)), av = liste(f.prøveflagg).filter(k => !liste(n.prøveflagg).includes(k));
    feil.push('prøveflagg (.test) endret:' + (på.length ? ' på ' + på.join(', ') : '') + (av.length ? ' av ' + av.join(', ') : '')); }
  if (n.angrep !== f.angrep) feil.push(`røverbølgen (T.aktiv) er ${n.angrep} (var ${f.angrep})`);
  if (!lik(n.lagnavn, f.lagnavn)) { const nye = liste(n.lagnavn).filter(x => !liste(f.lagnavn).includes(x)), borte = liste(f.lagnavn).filter(x => !liste(n.lagnavn).includes(x));
    if (nye.length || borte.length || liste(n.lagnavn).length !== liste(f.lagnavn).length) feil.push('lagene i kartet er endret:' + (nye.length ? ' nye ' + nye.slice(0, 6).join(', ') : '') + (borte.length ? ' borte ' + borte.slice(0, 6).join(', ') : '') + ` (${liste(f.lagnavn).length} -> ${liste(n.lagnavn).length})`); }
  else if (n.blåMenn < f.blåMenn && n.karakterLever === f.karakterLever) feil.push(`${f.blåMenn - n.blåMenn} av våre menn falt (${f.blåMenn} -> ${n.blåMenn} i live)`);
  if (n.går !== f.går) feil.push(`«Gå» er ${n.går ? 'på' : 'av'} (var ${f.går ? 'på' : 'av'})`);
  if (!lik(n.modus, f.modus)) feil.push(`kontrollrommet: ${JSON.stringify(f.modus)} -> ${JSON.stringify(n.modus)}`);
  // (3. des) markedet flyttet prisene mens vakta hadde SpilletSpill.test på: det settes tilbake av kontrollen (ryddMarked) og skrives som
  // merk – senere vakter regner med grunnprisene («ut4-balanse2: flis 5700 / ved 10800» og «stille i testene», full PC-kontroll 3. des)
  const marked = (typeof f.marked === 'string' && typeof n.marked === 'string' && n.marked !== f.marked) || (!!f.priser && !!n.priser && !lik(f.priser, n.priser));
  if (marked) merk.push('markedet flyttet prisene (satt tilbake av kontrollen)');
  else if (n.salg !== f.salg && f.salg != null) feil.push(`salgsandelen er ${n.salg} (var ${f.salg})`);
  // 3D (7. des): slått av/på, utsnittet bygget et annet sted eller kameraet flyttet – kontrollen setter det tilbake (tilbake3d), så
  // neste vakt møter samme 3D som den forrige. Før sto 3D av etter «krig-r2» (94 vakter gikk uten 3D), og etter «karakter» sto kameraet
  // 36 m unna, så neste utsnitt ble bygget ved siden av leiren. Mens du går (R3.fot) flytter kameraet seg selv: det meldes som «Gå».
  let d3 = false;
  if (n.d3 !== f.d3) { merk.push(`3D er ${n.d3 ? 'på' : 'av'} (var ${f.d3 ? 'på' : 'av'})`); d3 = true; }
  else if (n.d3 && f.utsnitt && f.bane && !n.går) { const u = n.utsnitt, b = n.bane || {};
    if (!u || Math.abs(u[0] - f.utsnitt[0]) > .5 || Math.abs(u[1] - f.utsnitt[1]) > .5 || Math.abs(u[2] - f.utsnitt[2]) > .5) { d3 = true;
      merk.push(u ? `3D-utsnittet er flyttet ${Math.round(Math.hypot(u[0] - f.utsnitt[0], u[1] - f.utsnitt[1]))} m (bredde ${Math.round(f.utsnitt[2])} -> ${Math.round(u[2])} m)` : '3D-utsnittet er borte'); }
    else if (['x', 'y', 'avst', 'yaw', 'pitch'].some(k => Math.abs((b[k] || 0) - (f.bane[k] || 0)) > (k === 'yaw' || k === 'pitch' ? .002 : .05))) { d3 = true;
      merk.push(`3D-kameraet er flyttet ${Math.round(Math.hypot((b.x || 0) - f.bane.x, (b.y || 0) - f.bane.y))} m (avstand ${Math.round(f.bane.avst)} -> ${Math.round(b.avst || 0)} m)`); } }
  for (const [k, navn] of [['kjøretøy', 'kjøretøy'], ['folk', 'folk i leiren'], ['bygg', 'bygg i leiren']]) if (n[k] !== f[k]) merk.push(`${navn}: ${f[k]} -> ${n[k]}`);
  if (n.kroker !== f.kroker) merk.push(`krokene: ${f.kroker} -> ${n.kroker}`);
  // (knappen som lyser – fartsknapp – kan være en annen enn farten etter en vakt som satte tempo rett; den leses, men meldes ikke:
  // vaktene skal lese farten fra tempo, og SJEKK_TILSTAND=1 viser hvem som endret den)
  return { feil, merk, marked, d3 }; }
// rydder det som lar seg rydde (ett kall til, bare når noe er etterlatt): karakteren, kortene, farten, AI-en og prøveflaggene
const ryddEtterVakt = (pg, f) => pg.evaluate(([f, KORT]) => { const gjort = [], $ = id => document.getElementById(id), prøv = fn => { try { fn(); } catch (e) { gjort.push('feil: ' + String(e && e.message).slice(0, 80)); } };
  prøv(() => { let k = ENHETER.find(e => e.karakter === true);
    if (!k && f.karakter >= 1 && window.KontrollromSpill && KontrollromSpill.deg && KontrollromSpill.deg()) { k = KontrollromSpill.deg(); ENHETER.push(k); gjort.push('karakteren satt inn igjen'); }
    if (k && f.karakterLever === true && !levende(k)) { k.menn.forEach((m, i) => { const hp = (f.karakterHp || [])[i]; m.hp = hp > 0 ? hp : 1; }); delete k.sykTil; gjort.push('karakteren fikk helsa tilbake'); } });
  prøv(() => { for (const id of KORT) { const e = $(id); if (!e || !e.classList.contains('på') || (f.kort || []).includes(id)) continue;
      if (id === 'hendelse' && window.SpilletSpill && SpilletSpill.H && SpilletSpill.H()) SpilletSpill.H().åpen = null;
      if (id === 'samfunnkort' && window.SamfunnSpill && SamfunnSpill.tilstand && SamfunnSpill.tilstand()) SamfunnSpill.tilstand().kort = null;
      e.classList.remove('på'); if (window.Kortkø && Kortkø.ferdig) Kortkø.ferdig(id); gjort.push('#' + id + ' lukket'); }
    if (window.Kortkø && Kortkø.venter) for (const q of Kortkø.venter()) if (!(f.kortkø || []).includes(q.id)) { Kortkø.ferdig(q.id); gjort.push(q.id + ' tatt ut av kortkøen'); } });
  prøv(() => { if (tempo !== f.tempo) { const b = $({ 0: 'sp0', 1: 'sp1', 10: 'sp2', 60: 'sp3', 600: 'sp4' }[f.tempo]); if (b) b.click(); if (tempo !== f.tempo) tempo = f.tempo; gjort.push('farten satt til ' + f.tempo + '×'); } });
  prøv(() => { if (window.AI && !!AI.på !== f.ai) { AI.på = f.ai; gjort.push('AI-en satt ' + (f.ai ? 'på' : 'av')); } });
  prøv(() => { const før = f.prøveflagg || []; for (const k of Object.keys(window)) { if (!/Spill$/.test(k) || !window[k]) continue; const på = window[k].test === true;
      if (på && !før.includes(k)) { window[k].test = false; gjort.push(k + '.test av'); } else if (!på && før.includes(k)) { window[k].test = true; gjort.push(k + '.test på'); } } });
  if (typeof skitten !== 'undefined') skitten = true; return gjort; }, [f, KORT_MED_VALG]).catch(e => ['rydding feilet: ' + String(e && e.message).slice(0, 120)]);

// markedet og prisene i leiren som før vakta (markedets klokker – ekte og spilldag – beholdes som de er nå). Prisene settes rett inn:
// SpilletSpill.settPriser() ville regnet dem ut av markedet og satt salgsandelen til markedets (0,8), mens kontrollen ellers står på
// grunnprisene med 0,5 («stille i testene» krever det)
const ryddMarked = (pg, f) => pg.evaluate(([tekst, priser, salg]) => { const SS = window.SpilletSpill, M = SS && SS.klar() ? SS.M() : null; if (!M || typeof tekst !== 'string') return false;
  const ekte = M.ekte, spilldag = M.spilldag; for (const k of Object.keys(M)) delete M[k]; Object.assign(M, JSON.parse(tekst), { ekte, spilldag });
  if (priser) { for (const [v, pris] of Object.entries(priser.p || {})) if (Leir.MATERIALER[v]) Leir.MATERIALER[v].pris = pris; if (priser.diesel != null && Leir.DRIVSTOFF) Leir.DRIVSTOFF.prisPerLiter = priser.diesel; if (priser.mat != null && window.FolkRegler && FolkRegler.R) FolkRegler.R.matPris = priser.mat; }
  if (salg != null) Leir.REGLER.salg = salg;
  try { if (localStorage.getItem('riksbrudd-marked') !== null) localStorage.setItem('riksbrudd-marked', JSON.stringify(M)); } catch (e) { /* uten lagring */ } return true; }, [f.marked, f.priser, f.salg]).catch(() => false);

// 3D I RO (7. des): venter til 3D-utsnittet er ferdig bygget og ingen ny bygging er bestilt (to bilder på rad). En vakt som gikk en tur
// eller flyttet kameraet, etterlater en bygging som tar opptil et minutt her – vakta etterpå fikk da et halvferdig 3D («3D var av»,
// småting som manglet). Svarer { ventet (ms), ferdig } – ferdig false = byggingen ble ikke ferdig på tiden.
// UTEN TEGNING MENS DET BYGGES (7. des, målt etter vakta «kamp på bakken»: nærutsnittet etter «Gå» og så utsnittet for kameraet i lufta
// tok 4,5 min hver – 9 min i alt, og kontrollen meldte «3D ble ikke ferdig bygget på 302 s». Ingenting hang: i programvare-grafikk
// tegnes det gamle bildet 1,4 ganger i sekundet og tar alle kjernene, så bakgrunnstråden laget bare én kartflis i sekundet og byggingen
// på siden fikk én bit per bilde.) Som utenTegning i sjekk.js: mens det bygges, tegnes ikke scenen; tegningen er tilbake før svaret.
// ETTERPÅ TEGNES TO EKTE BILDER før svaret (7. des: lysvakta leste vannbildet på grafikkortet rett etter en bygging uten tegning –
// det var ikke sendt ennå, «ulikt lerretet i 4652 verdier»): tegnet() teller kallene til den ekte tegningen.
// STILLE (kildetekst, settes inn i begge funksjonene på siden): tegn(false) slår tegningen av, tegn(true) setter den tilbake,
// iRo(t0, ms) venter til 3D er i ro (svarer { ferdig, av }).
const STILLE = `const stille = () => {}; let rnd = null, r0 = null, stilt = false;
  const tegn = på => { if (på) { if (rnd && rnd.render === stille) rnd.render = r0; rnd = null; return; }
    const r = typeof R3 !== 'undefined' && R3 && R3.renderer; stilt = true; if (!r || r.render === stille) return; if (rnd) tegn(true); rnd = r; r0 = r.render; r.render = stille; };
  const tegnet = async (antall, ms) => { const r = typeof R3 !== 'undefined' && R3 && R3.renderer; if (!r) return 0; const ekte = r.render; let n = 0;
    const teller = function () { n++; return ekte.apply(this, arguments); }; r.render = teller; const t = performance.now();
    try { while (n < antall && performance.now() - t < ms && r.render === teller && på3d && !R3.bygger) await new Promise(q => setTimeout(q, 50)); } finally { if (r.render === teller) r.render = ekte; }
    return n; };
  const bilde = () => new Promise(r => { let ferdig = false; const f = () => { if (!ferdig) { ferdig = true; r(); } }; requestAnimationFrame(() => requestAnimationFrame(f)); setTimeout(f, 600); });
  const iRo = async (t0, ms) => { let rolig = 0;
    try {
      while (performance.now() - t0 < ms) { if (typeof på3d === 'undefined' || !på3d || typeof R3 === 'undefined' || !R3) return { ferdig: true, av: true };
        if (R3.ut && !R3.bygger && !R3.neste) { tegn(true); if (stilt) { stilt = false; rolig = 0; await tegnet(2, 20000); continue; } if (++rolig >= 2) return { ferdig: true }; } else { rolig = 0; tegn(false); }
        await bilde(); }
      return { ferdig: false };
    } finally { tegn(true); } };`;
const ro3d = (pg, ms = 300000) => pg.evaluate(`(async ms => { ${STILLE}
  const t0 = performance.now(), r = await iRo(t0, ms); return { ventet: Math.round(performance.now() - t0), ...r }; })(${+ms})`).catch(e => ({ ventet: 0, ferdig: false, feil: String(e && e.message).slice(0, 120) }));
// setter 3D tilbake slik det sto før vakta: av/på, kameraet (R3.bane) og – om utsnittet ligger et annet sted – bygger det på nytt der
// (også uten tegning mens det bygges)
const tilbake3d = (pg, f, ms = 300000) => pg.evaluate(`(async (f, ms) => { ${STILLE}
  const gjort = [], t0 = performance.now(), ro = () => iRo(t0, ms);
  try {
    if (!!på3d !== !!f.d3 && typeof slå3d === 'function') { await slå3d(!!f.d3); stilt = true; await ro(); gjort.push('3D slått ' + (f.d3 ? 'på' : 'av')); }
    if (f.d3 && på3d && typeof R3 !== 'undefined' && R3 && f.bane && f.utsnitt && !R3.fot) { await ro();
      // (7. des, vakta «gå» lot utsnittet ligge 1894 m unna) et hopp er ikke fart: spilløkka måler farten til kameraet (forut3d) og
      // bestilte et utsnitt «foran deg» etter hoppet – 3D lot seg ikke sette tilbake. Fartsmålingen nullstilles hver gang kameraet settes.
      const sett = () => { for (const k of Object.keys(f.bane)) R3.bane[k] = f.bane[k]; R3.forut = null; R3.forutT = 0; };
      const u = R3.ut, flyttet = !u || Math.abs(u.cx - f.utsnitt[0]) > .5 || Math.abs(u.cy - f.utsnitt[1]) > .5 || Math.abs(u.S - f.utsnitt[2]) > .5;
      const borte = () => { const v = R3.ut; return !v || Math.abs(v.cx - f.utsnitt[0]) > .5 || Math.abs(v.cy - f.utsnitt[1]) > .5 || Math.abs(v.S - f.utsnitt[2]) > .5; };
      sett(); if (flyttet) { for (let forsøk = 0; forsøk < 2 && borte(); forsøk++) { tegn(false); try { await nytt3dUtsnitt(f.utsnitt[0], f.utsnitt[1], f.utsnitt[2]); } finally { tegn(true); } sett(); if (forsøk) gjort.push('to forsøk'); }
        gjort.push('3D-utsnittet bygget på nytt'); } else gjort.push('3D-kameraet satt tilbake');
      await ro(); sett(); }
  } catch (e) { gjort.push('feil: ' + String(e && e.message).slice(0, 100)); } finally { tegn(true); }
  if (typeof skitten !== 'undefined') skitten = true; return gjort; })(${JSON.stringify({ d3: !!f.d3, bane: f.bane || null, utsnitt: f.utsnitt || null })}, ${+ms})`).catch(e => ['3D lot seg ikke sette tilbake: ' + String(e && e.message).slice(0, 120)]);

// HUSMODELLENE GLEMMES MELLOM VAKTENE (7. des, vakta «lut» i full kontroll med 3D på: «Åpne baderomsskapet», kjøleskapet 240 m unna).
// Spillet husker bygningsmodellen etter husnummeret (Plantegning2D.HUS, nyttHus) – i spillet er nummeret ett bygg i hele landet, men
// prøvehusene i kontrollen deler nummer (4242 i hoveddelen, «inne» og «lut») og ligger i hvert sitt utsnitt. Modellen fra det første
// stedet ble brukt på det neste. glemHus tømmer minnet (huset i fokus og registrerte prøvehus beholdes) og svarer med antallet.
const glemHus = pg => pg.evaluate(`(() => { const P2 = typeof Plantegning2D !== 'undefined' ? Plantegning2D : null; if (!P2 || !P2.HUS || !P2.S) return 0;
  const S = P2.S, behold = new Set(); if (S.fokus && S.fokus.i != null) behold.add(S.fokus.i); if (S.prøve) for (const i of S.prøve.keys()) behold.add(i);
  let n = 0; for (const i of [...P2.HUS.keys()]) if (!behold.has(i)) { P2.HUS.delete(i); n++; }
  if (n) { if (Array.isArray(S.nær)) S.nær = S.nær.filter(h => h && P2.HUS.has(h.i)); S.sist = null; } return n; })()`).catch(() => 0);
// MÅLING ETTER HVER VAKT (7. des, SJEKK_MAAL=1): tid per bilde (tre bilder etter hverandre), hva som ligger i 3D-scenen og på
// grafikkortet, og farten i spillet. Brukes til å finne vakter som bare feiler sent i hele kontrollen (bildene kommer for sjelden,
// eller noe hoper seg opp). Svarer med en kort tekst; uten 3D bare tiden per bilde.
const mål3d = pg => pg.evaluate(`(async () => { const t = []; let f = performance.now();
  for (let i = 0; i < 3; i++) { await new Promise(r => { let ferdig = false; const g = () => { if (!ferdig) { ferdig = true; r(); } }; requestAnimationFrame(g); setTimeout(g, 8000); }); const n = performance.now(); t.push(Math.round(n - f)); f = n; }
  const R = typeof R3 !== 'undefined' && R3 && R3.renderer ? R3 : null, d3 = typeof på3d !== 'undefined' && på3d; let ting = 0, synlig = 0;
  if (R && R.scene) R.scene.traverse(m => { ting++; if (m.visible && (m.isMesh || m.isPoints || m.isLine)) synlig++; });
  const inf = R ? R.renderer.info : null;
  return 'bilde ' + t.join('/') + ' ms' + (typeof tempo !== 'undefined' ? ', fart ' + tempo : '') + (R ? ', 3D ' + (d3 ? 'på' : 'av') + ', S ' + (R.ut ? Math.round(R.ut.S) : '-') + ', ting ' + ting + ' (' + synlig + ' tegnes), trekanter ' + inf.render.triangles + ', kall ' + inf.render.calls + ', geometrier ' + inf.memory.geometries + ', teksturer ' + inf.memory.textures : '')
    + (performance.memory ? ', minne ' + Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : ''); })()`).catch(e => 'måling feilet: ' + String(e && e.message).slice(0, 80));
// 3D VED LEIREN FØR FØRSTE VAKT (7. des, «liv i leiren» og «maskiner i egen fabrikk» feilet bare i hele kontrollen: «småtingene
// mangler», «byggesettet tegnet ingenting»). Hoveddelen av kontrollen lot 3D stå ved Snøhetta (dyrevakta), 25 km fra leiren – vaktene
// som ser etter leiren i 3D, fant ingenting. Alene sto 3D ved leiren. grunn3d setter utgangspunktet: utsnittet midt på leiren,
// GRUNN3D.S m bredt og kameraet rett over (som en spiller som ser på leiren sin). Uten 3D eller uten leir gjøres ingenting.
const GRUNN3D = { S: 6000, avst: 7920, yaw: 0, pitch: .75 };
const grunn3d = async (pg, ms = 300000) => {
  const leir = await pg.evaluate(`(() => { const O = typeof OppstartSpill !== 'undefined' ? OppstartSpill : null, s = O && O.tilstand ? O.tilstand() : null, l = s && s.leir;
    return typeof på3d !== 'undefined' && på3d && typeof R3 !== 'undefined' && R3 && R3.ut && l && Number.isFinite(l.x) && Number.isFinite(l.y) ? [l.x, l.y] : null; })()`).catch(() => null);
  if (!leir) return null;
  return tilbake3d(pg, { d3: true, utsnitt: [leir[0], leir[1], GRUNN3D.S], bane: { x: 0, y: 0, avst: GRUNN3D.avst, yaw: GRUNN3D.yaw, pitch: GRUNN3D.pitch } }, ms); };
module.exports = { KORT_MED_VALG, tilstandEtterVakt, etterlattAvVakt, ryddEtterVakt, ryddMarked, ro3d, tilbake3d, glemHus, mål3d, grunn3d, GRUNN3D };
