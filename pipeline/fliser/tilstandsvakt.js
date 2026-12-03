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
  prøv('går', () => !!(typeof R3 !== 'undefined' && R3 && R3.fot));
  prøv('kort', () => KORT.filter(id => { const e = document.getElementById(id); return !!(e && e.classList.contains('på')); }));
  prøv('kortTekst', () => { const id = KORT.find(q => { const e = document.getElementById(q); return !!(e && e.classList.contains('på')); }); return id ? document.getElementById(id).textContent.replace(/\s+/g, ' ').slice(0, 100) : ''; });
  prøv('kortkø', () => (window.Kortkø && Kortkø.venter ? Kortkø.venter().map(q => q.id) : []));
  prøv('angrep', () => (window.SpilletSpill && SpilletSpill.klar() ? SpilletSpill.T().aktiv : null));
  prøv('penger', () => Math.round(OppstartSpill.tilstand().penger));
  prøv('folk', () => FolkSpill.tilstand().personer.length);
  prøv('bygg', () => LeirSpill.tilstand().bygg.length);
  prøv('modus', () => (window.KontrollromSpill ? [KontrollromSpill.på(), KontrollromSpill.modus()] : null));
  prøv('prøveflagg', () => Object.keys(window).filter(k => /Spill$/.test(k) && window[k] && window[k].test === true).sort());
  prøv('kroker', () => Object.keys(KROKER).map(k => k + ':' + KROKER[k].length).filter(t => !/:0$/.test(t)).join(','));
  prøv('valgt', () => (valgt ? valgt.navn || true : null));
  prøv('nøkler', () => Object.keys(localStorage).filter(k => /^riksbrudd/.test(k)).length);
  prøv('frø', () => (window.Tilfeldig ? Tilfeldig.lagre() : null));
  return ut; }, KORT_MED_VALG).catch(e => ({ feil: String(e && e.message).slice(0, 200) }));
// det vakta etterlot seg: { feil: [...] } er brudd (FEIL på vakta), { merk: [...] } er ting som bare skrives (se docs/natt/ut14-ustabil.md)
function etterlattAvVakt(f, n) { const feil = [], merk = [], lik = (a, b) => JSON.stringify(a) === JSON.stringify(b), liste = v => (Array.isArray(v) ? v : []);
  if (!f || !n || f.feil || n.feil) return { feil: n && n.feil ? ['tilstanden kunne ikke leses: ' + n.feil] : [], merk };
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
  if (n.d3 !== f.d3) merk.push(`3D er ${n.d3 ? 'på' : 'av'} (var ${f.d3 ? 'på' : 'av'})`);
  for (const [k, navn] of [['kjøretøy', 'kjøretøy'], ['folk', 'folk i leiren'], ['bygg', 'bygg i leiren']]) if (n[k] !== f[k]) merk.push(`${navn}: ${f[k]} -> ${n[k]}`);
  if (n.kroker !== f.kroker) merk.push(`krokene: ${f.kroker} -> ${n.kroker}`);
  // (knappen som lyser – fartsknapp – kan være en annen enn farten etter en vakt som satte tempo rett; den leses, men meldes ikke:
  // vaktene skal lese farten fra tempo, og SJEKK_TILSTAND=1 viser hvem som endret den)
  return { feil, merk }; }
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

module.exports = { KORT_MED_VALG, tilstandEtterVakt, etterlattAvVakt, ryddEtterVakt };
