/* Flerspiller, første trinn (22. nov, brukeren: «gjør alt etter en plan du lager» – se docs/plan-flerspiller.md, M2a).
 * Reglene her er uten DOM (Node: require('./flerspiller'); nettleser: globalThis.Flerspiller). Visningen ligger i flerspiller-visning.js.
 *
 * Slik virker M2a: tjenerprogrammet på vertens PC (tjener/riksbrudd-tjener.js) kobler spillerne sammen og lagrer verden. Vertens
 * nettleser regner verden som før (simuleringen er ikke skilt ut fra index.html ennå – det er M0), sender et øyeblikksbilde av det
 * gjestene får se to ganger i sekundet, og tar imot gjestenes kommandoer. Gjestene regner ikke selv; de viser bildet og sender ordre.
 * Samarbeid først (Claudes valg): alle spillerne er på samme side («blå»), og verten gir lag til gjestene (s.eier = gjestens id).
 */
(function (rot) {
  'use strict';
  const VERSJON = 1;
  const r1 = v => Math.round(v * 10) / 10, tall = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const MAKS_STI = 300;          // punkter av ruta som sendes (resten av marsjen, tynnet)
  const MAKS_NAVN = 24, MAKS_BYGG = 400;

  // ---------- lenke og adresse ----------
  // Invitasjonslenken: <side>#spill=<wss-adresse>&kode=<KODE>
  function lesLenke(tekst) {
    const t = String(tekst || '').trim(); const i = t.indexOf('#'); const h = i >= 0 ? t.slice(i + 1) : t;
    const p = {}; for (const del of h.split('&')) { const j = del.indexOf('='); if (j > 0) p[del.slice(0, j)] = decodeURIComponent(del.slice(j + 1)); }
    const adr = rensAdresse(p.spill), kode = rensKode(p.kode);
    return adr && kode ? { adresse: adr, kode } : null;
  }
  // Vertslenken fra tjenerprogrammet: <side>#vert=<wss-adresse> (verten kobler seg til gjennom tunnelen)
  function lesVertLenke(tekst) {
    const t = String(tekst || ''); const m = /[#&]vert=([^&]+)/.exec(t); if (!m) return null;
    const adr = rensAdresse(decodeURIComponent(m[1])); return adr ? { adresse: adr } : null;
  }
  function lagLenke(side, adresse, kode) { return String(side).split('#')[0] + '#spill=' + encodeURIComponent(adresse) + '&kode=' + kode; }
  // http(s) -> ws(s); bare vertsnavn -> ws://navn:8787
  function rensAdresse(a) {
    let s = String(a || '').trim(); if (!s) return null;
    if (/^https?:\/\//i.test(s)) s = s.replace(/^http/i, 'ws');
    if (!/^wss?:\/\//i.test(s)) s = 'ws://' + s + (/:\d+$/.test(s) ? '' : ':8787');
    try { const u = new URL(s); return u.protocol + '//' + u.host; } catch (e) { return null; }
  }
  const rensKode = k => { const s = String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 6 ? s : null; };
  const statusAdresse = ws => String(ws).replace(/^ws/i, 'http') + '/status';
  // En side lastet over https kan bare snakke med wss – eller med ws på denne maskinen (localhost)
  function kanKoble(sideProtokoll, adresse) {
    if (sideProtokoll !== 'https:') return true;
    if (/^wss:/i.test(adresse)) return true;
    try { const h = new URL(adresse).hostname; return h === 'localhost' || h === '127.0.0.1' || h === '[::1]'; } catch (e) { return false; }
  }
  const rensNavn = n => String(n || '').replace(/[<>&"]/g, '').trim().slice(0, MAKS_NAVN) || 'Spiller';

  // ---------- øyeblikksbildet ----------
  function tynnSti(s) {
    if (!s.sti || s.sti.length < 2) return null;
    const rest = s.sti.slice(Math.max(0, s.seg)); const n = rest.length, steg = Math.max(1, Math.ceil(n / MAKS_STI)), ut = [];
    for (let i = 0; i < n; i += steg) ut.push([Math.round(rest[i][0]), Math.round(rest[i][1])]);
    const siste = rest[n - 1]; const u = ut[ut.length - 1]; if (u[0] !== Math.round(siste[0]) || u[1] !== Math.round(siste[1])) ut.push([Math.round(siste[0]), Math.round(siste[1])]);
    return ut;
  }
  function pakkLag(s) {
    const d = { id: s.nid, navn: String(s.navn).replace(/ \(deg\)$/, ''), side: s.side || 'blå', x: r1(s.x), y: r1(s.y), r: +(+s.retning || 0).toFixed(2), l: s.leder || 0,
      m: s.menn.map(m => [m.navn, m.rolle, +(+m.hp).toFixed(2), +(+m.loy || 0).toFixed(2)]) };
    const sti = tynnSti(s); if (sti) { d.sti = sti; d.t = +(+s.timerIgjen || 0).toFixed(2); }
    if (s.eier) d.eier = s.eier; if (s.speider) d.speider = 1; if (s.ingeniør) d.ing = 1; if (s.nedgravd) d.ned = 1; if (s.karakter) d.kar = 1;
    if (s.ammo !== undefined) d.ammo = +(+s.ammo).toFixed(2); if (s.formasjon) d.form = s.formasjon;
    if (s.strid && typeof s.strid === 'object') d.strid = Object.assign({}, s.strid);
    return d;
  }
  function pakkKj(k) {
    return { navn: k.navn, type: k.type, side: k.side || 'blå', antall: k.antall, x: r1(k.x), y: r1(k.y), r: +(+k.retning || 0).toFixed(2) };
  }
  // ser(e): om verten ser laget (tåka gjelder gjestene også – samme side). Egne lag sendes alltid.
  function bilde(o) {
    const lag = o.lag.filter(s => s.side === 'blå' || o.ser(s)).map(pakkLag);
    const kj = (o.kj || []).filter(k => (k.side || 'blå') === 'blå' || o.ser(k)).map(pakkKj);
    const d = { v: VERSJON, tid: +(+o.tid).toFixed(3), tempo: o.tempo, lag, kj };
    if (o.vær) d.vær = o.vær; if (o.leir) d.leir = { x: r1(o.leir.x), y: r1(o.leir.y), navn: String(o.leir.navn || 'Vertens leir') };
    if (o.selskap) d.selskap = String(o.selskap);
    // vertens leirbygg (bare til tegning hos gjestene): type, sted, retning, ferdig; gjerder/veger som punkter. Høyst MAKS_BYGG.
    if (Array.isArray(o.bygg)) d.bygg = o.bygg.slice(0, MAKS_BYGG).map(b => { const q = { t: String(b.type), x: r1(b.x), y: r1(b.y), r: +(+b.ret || 0).toFixed(2), f: b.igjen > 0 ? 0 : 1 };
      if (Array.isArray(b.punkter)) q.p = b.punkter.slice(0, 60).map(([x, y]) => [Math.round(x), Math.round(y)]); return q; });
    // hvor spillerne er (kameraet, eller der de går i 3D): [{ id, navn, x, y, går }]
    if (Array.isArray(o.spillere)) d.sp = o.spillere.filter(p => Number.isFinite(+p.x) && Number.isFinite(+p.y)).map(p => ({ id: String(p.id), navn: rensNavn(p.navn), x: Math.round(p.x), y: Math.round(p.y), går: p.går ? 1 : 0 }));
    return d;
  }
  // Gjesten: lagene i bildet settes inn i lista (samme objekt når id-en finnes), resten tas ut. lag(id) lager et nytt lag.
  function brukBilde(d, liste, nytt) {
    if (!d || d.v !== VERSJON || !Array.isArray(d.lag)) return { ok: false };
    const finnes = new Map(); for (const s of liste) if (s.nid != null) finnes.set(s.nid, s);
    const ny = [];
    for (const q of d.lag) {
      let s = finnes.get(q.id); if (!s) { s = nytt(q); s.nid = q.id; }
      const flytt = Math.hypot(tall(q.x) - s.x, tall(q.y) - s.y);
      s.navn = String(q.navn); s.side = String(q.side || 'blå'); s.x = tall(q.x, s.x); s.y = tall(q.y, s.y); s.retning = tall(q.r, 0); s.leder = tall(q.l, 0);
      s.menn = (q.m || []).map((m, i) => Object.assign(s.menn[i] || {}, { navn: String(m[0]), rolle: String(m[1]), hp: tall(m[2], 1), loy: tall(m[3], .8) }));
      if (q.sti && q.sti.length > 1) { s.sti = q.sti; s.steg = q.sti.map(() => 1); s.seg = 0; s.prog = 0; s.timerIgjen = tall(q.t, 0); } else { s.sti = null; s.steg = null; }
      s.eier = q.eier || null; s.speider = !!q.speider; s.ingeniør = !!q.ing; s.nedgravd = !!q.ned; s.karakter = false; s.figur = !!q.kar;   // en annen spillers figur – aldri gjestens egen karakter (funn 2)
      if (q.ammo !== undefined) s.ammo = tall(q.ammo, 1); if (q.form) s.formasjon = q.form;
      if (q.strid && typeof q.strid === 'object') s.strid = Object.assign({}, q.strid);
      if (flytt > 60) s.siktSkitten = true;
      ny.push(s);
    }
    // lista byttes ut på stedet (ENHETER er en const i index.html)
    liste.length = 0; for (const s of ny) liste.push(s);
    return { ok: true, antall: ny.length };
  }

  // ---------- kommandoer fra gjestene ----------
  // Marsjordre og stopp i første trinn. Svaret: { ok, type, lag, x, y, feil }.
  function sjekkKommando(k, fra, lag) {
    if (!k || typeof k !== 'object') return { ok: false, feil: 'Ugyldig kommando.' };
    if (k.type === 'ordre') {
      const x = +k.x, y = +k.y; if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, feil: 'Ugyldig mål.' };
      const s = lag.find(q => q.nid === k.lag); if (!s) return { ok: false, feil: 'Fant ikke laget.' };
      if (s.side !== 'blå') return { ok: false, feil: 'Det er ikke vårt lag.' };
      if (s.eier !== fra) return { ok: false, feil: `${s.navn} styres av ${s.eier ? 'en annen spiller' : 'verten'}.` };
      return { ok: true, type: 'ordre', lag: s, x, y };
    }
    if (k.type === 'pos') {
      const x = +k.x, y = +k.y; if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, feil: 'Ugyldig sted.' };
      return { ok: true, type: 'pos', x, y, går: !!k.går };
    }
    if (k.type === 'stopp') {
      const s = lag.find(q => q.nid === k.lag); if (!s) return { ok: false, feil: 'Fant ikke laget.' };
      if (s.side !== 'blå' || s.eier !== fra) return { ok: false, feil: `${s.navn} styres ikke av deg.` };
      return { ok: true, type: 'stopp', lag: s };
    }
    return { ok: false, feil: 'Ukjent kommando.' };
  }
  // Neste eier når verten trykker «Gi til»: verten (null) -> gjest 1 -> gjest 2 -> … -> verten
  function nesteEier(nå, gjester) {
    const ider = [null].concat(gjester.map(g => g.id)); const i = ider.indexOf(nå == null ? null : nå);
    return ider[(i + 1) % ider.length];
  }
  // Tiden som skal regnes fram når verden har stått (tjeneren sier hvor lenge): spillminutter ved 1× (sanntid), høyst 7 døgn,
  // ingenting under 2 minutter.
  function framTid(borteSek) { const s = tall(borteSek, 0); if (s < 120) return 0; return Math.min(7 * 24 * 60, s / 60); }


  // ---------- gjester i vertens leir (R18-D, 23. nov – brukeren: «gjester må kunne styre leir») ----------
  // Verten bestemmer hva gjestene får gjøre i leiren. Nivåene (Claudes forslag – kan endres av brukeren):
  //   se    – gjestene ser leiren (Leir-menyen, Folk, Tropper), men kan ikke endre noe
  //   bygg  – bygge, planlegge, flytte, oppgradere, reparere, kjøpe materialer/diesel/mat og sette folk på oppgaver
  //   alt   – også rive, selge, rekruttere og sette opp, endre og oppløse tropper
  // Kassa er felles: det gjestene kjøper, betales av vertens kasse. Standard er «alt» (Claudes valg: brukeren ba om at gjester
  // skal kunne styre leiren – verten kan stramme inn i «Spill sammen»).
  const TILLAT_STANDARD = 'alt';
  const TILLAT = {
    se: { navn: 'Bare se', tekst: 'Gjestene ser leiren, men kan ikke endre noe.', typer: [] },
    bygg: { navn: 'Bygge og folk', tekst: 'Gjestene kan bygge, planlegge, reparere, kjøpe materialer og sette folk på oppgaver.',
      typer: ['bygg', 'byggPlan', 'plan', 'flytt', 'oppgrader', 'reparer', 'prioriter', 'bryter', 'kjøpMateriale', 'kjøpDiesel', 'kjøpMat', 'folk', 'folkFlytt'] },
    alt: { navn: 'Alt', tekst: 'Gjestene kan også rive, selge, rekruttere og lage tropper.', typer: null },
  };
  const rensTillat = v => (TILLAT[v] ? v : TILLAT_STANDARD);
  // null = lov, ellers teksten gjesten får
  function leirLov(nivå, type) {
    const n = rensTillat(nivå), T = TILLAT[n];
    if (n === 'se') return 'Verten har satt leiren til «bare se» for gjester. Be verten endre det under «Spill sammen».';
    if (T.typer && !T.typer.includes(type)) return `Verten lar gjestene bare bygge og sette folk på oppgaver – ${HANDLING[type] || 'dette'} må verten gjøre.`;
    return null;
  }
  // Hva handlingen heter i tekstene over («å rive bygg må verten gjøre»)
  const HANDLING = { riv: 'å rive bygg', selgMateriale: 'å selge materialer', rekrutter: 'å rekruttere', troppOpprett: 'å sette opp tropper',
    troppOppløs: 'å oppløse tropper', troppUtstyr: 'å bytte våpen og utstyr på tropper' };
  // Kommandoene en gjest ikke kjører på speilet sitt først (de lager eller tar bort lag – det skal bare verten gjøre)
  const BARE_HOS_VERTEN = ['troppOpprett', 'troppOppløs', 'troppUtstyr'];

  // Leirens tilstand fra verten til gjestene. L er leirens JSON (Leir.tilJSON – byggene med type, nivå, hp, jobber og framdrift,
  // lager, diesel, planen og folket med oppgavene). Sendes bare når noe er endret (ver øker), og høyst hvert REGLER_LEIR.ms.
  // kvitt: { gjest-id: nummeret på siste kommando verten har kjørt fra gjesten } – gjesten venter med å ta i bruk et eldre speil.
  const REGLER_LEIR = { ms: 1500, ventMaks: 4000 };   // Claudes forslag
  function pakkLeir(o) {
    if (!o || typeof o.L !== 'string') return null;
    const d = { v: VERSJON, ver: tall(o.ver, 0), L: o.L, penger: Math.round(tall(o.penger, 0)), tillat: rensTillat(o.tillat) };
    if (o.leir) d.leir = { x: r1(o.leir.x), y: r1(o.leir.y) };
    if (o.navn) d.navn = String(o.navn).slice(0, 60);
    if (o.bonus && typeof o.bonus === 'object') d.bonus = o.bonus;
    if (o.flagg && typeof o.flagg === 'object') d.flagg = o.flagg;
    if (o.kvitt && typeof o.kvitt === 'object') d.kvitt = Object.assign({}, o.kvitt);
    return d;
  }
  // Skal gjesten ta i bruk dette speilet? Nei hvis verten ennå ikke har kjørt gjestens siste kommando (ellers blinker det gamle
  // tilbake et øyeblikk) – men aldri lenger enn REGLER_LEIR.ventMaks.
  function brukLeirNå(d, id, sendtNr, sendtKl, nå) {
    if (!d || d.v !== VERSJON || typeof d.L !== 'string') return false;
    const kv = d.kvitt && Number.isFinite(+d.kvitt[id]) ? +d.kvitt[id] : 0;
    if (!(sendtNr > kv)) return true;
    return nå - (sendtKl || 0) > REGLER_LEIR.ventMaks;
  }
  // Loggteksten hos verten: «Kari bygger en brakke». info = { bygg: byggets navn, person, oppgave, lag } slått opp av visningen.
  function leirTekst(k, info) {
    const i = info || {}, bn = (i.bygg || 'et bygg').toLowerCase();
    switch (k && k.type) {
      case 'bygg': return `bygger ${i.ny ? 'en ' : ''}${bn}`;
      case 'byggPlan': return 'bygger fra planen';
      case 'plan': return k.handling === 'legg' ? `legger ${bn} i planen` : k.handling === 'flytt' ? 'flytter en skisse i planen' : k.handling === 'tøm' ? 'tømmer planen' : 'fjerner en skisse fra planen';
      case 'riv': return `river ${bn}`;
      case 'flytt': return `flytter ${bn}`;
      case 'oppgrader': return `oppgraderer ${bn}`;
      case 'reparer': return `reparerer ${bn}`;
      case 'prioriter': return `ber byggelaget ta ${bn} først`;
      case 'bryter': return `slår ${bn} ${k.av === false ? 'på' : k.av === true ? 'av' : 'av eller på'}`;
      case 'kjøpDiesel': return `kjøper ${k.liter} l diesel`;
      case 'kjøpMateriale': return `kjøper ${String(k.mengde).replace('.', ',')} ${k.materiale}`;
      case 'selgMateriale': return `selger ${k.materiale}`;
      case 'kjøpMat': return `kjøper ${k.rasjoner} rasjoner mat`;
      case 'folk': return `setter ${i.person || 'en person'} på ${i.oppgave || k.oppgave}`;
      case 'folkFlytt': return `${k.retning === 'minus' ? 'tar en av' : 'setter en til på'} ${i.oppgave || k.oppgave}`;
      case 'rekrutter': return 'rekrutterer en ny i gjengen';
      case 'troppOpprett': return `setter opp ${k.navn || 'en tropp'}`;
      case 'troppOppløs': return `oppløser ${i.lag || 'en tropp'}`;
      case 'troppUtstyr': return `gir ${i.lag || 'en tropp'} nye våpen og utstyr`;
      default: return null;
    }
  }

  // ================= Eget selskap i en felles verden (F1, 30. nov – docs/plan-flerspiller.md kapittel 9) =================
  // Reglene her brukes både av tjeneren (tjener/riksbrudd-tjener.js) og nettleseren. Alle tall er Claudes forslag (kap. 9.2).
  const REGLER = {
    // Krig gjelder først 30 spillminutter etter at den er erklært (varsel til begge)
    krigsvarselMin: 30,
    // En ny leir må ligge minst 2000 m fra de andre spillernes leirer
    leirAvstand: 2000,
    // Fartene som kan velges i en felles verden (⏭ og 600× brukes ikke)
    farter: [1, 10, 60],
    // Et fartsforslag gjelder når alle påloggede har sagt ja innen 60 sekunder (virkelig tid)
    stemmeFristS: 60,
    maksSpillere: 5,
    // Utsnitt: høyst 2 per sekund per spiller, høyst 64 KB, høyst så mange lag/kjøretøy/bygg
    utsnittPerS: 2, maksUtsnittByte: 64 * 1024, maksLag: 100, maksKjøretøy: 60, maksBygg: 400, maksMenn: 200,
    // Skade: høyst 20 treff i én melding
    maksTreff: 20,
    // Handel: høyst 20 varer per side, høyst 10 mrd. kr, tekst høyst 200 tegn, høyst 60 handler i boka per verden
    maksVarer: 20, maksPenger: 1e10, maksMengde: 1e9, maksHandelTekst: 200, maksHandler: 60,
    // Tjeneren sender klokka hvert 5. sekund
    klokkeHvertS: 5,
    // ----- F2a (3. des, kap. 9.5) – Claudes forslag -----
    // Felles tettsteder: høyst så mange med eier i én verden, navnet høyst 40 tegn
    maksTettsteder: 3000, maksTettNavn: 40,
    // (7. des) omrisset av tettstedet som nettleseren sender med meldingen (tjeneren har ikke kartet): høyst så mange punkter og
    // ringer, og høyst så mange km på tvers
    maksOmrissPunkt: 160, maksOmrissRinger: 12, maksOmrissKm: 150,
    // Stillingen: nettleseren sender tallene hvert 30. sekund (og ved endring); tjeneren tar imot høyst hvert 3. sekund per spiller
    stillingHvertS: 30, stillingMinS: 3,
    // Verdensloggen: de siste 100 hendelsene
    maksLogg: 100,
    // Meldinger (til alle og private): høyst 300 tegn
    maksMelding: 300,
    // Merke i kartet til de allierte: vises i 10 spillminutter, høyst 3 fra hver spiller om gangen, teksten høyst 40 tegn
    merkeMin: 10, maksMerker: 3, maksMerkeTekst: 40,
  };
  const FORHOLD = ['fred', 'krig', 'allianse'];

  // Nøkkelen for et par spillere er de to id-ene sortert og satt sammen med «|» (samme svar uansett rekkefølge)
  function parNøkkel(a, b) { const x = String(a), y = String(b); return x < y ? x + '|' + y : y + '|' + x; }

  // Forholdet mellom a og b: 'fred' | 'krig' | 'allianse'. En erklært krig (krigFra) gjelder fra spillminutt krigFra.
  // Uten tid regnes en erklært krig som ikke begynt ennå.
  function forhold(diplomati, a, b, tid) {
    if (a === b) return 'allianse';
    const p = diplomati && diplomati.par ? diplomati.par[parNøkkel(a, b)] : null;
    if (!p) return 'fred';
    if (p.krigFra != null && Number.isFinite(+tid) && +tid >= +p.krigFra) return 'krig';
    return FORHOLD.includes(p.forhold) ? p.forhold : 'fred';
  }
  // Er krigen erklært, men ikke begynt? Gir spillminuttet den begynner, ellers null.
  function krigVarsel(diplomati, a, b, tid) {
    const p = diplomati && diplomati.par ? diplomati.par[parNøkkel(a, b)] : null;
    if (!p || p.krigFra == null) return null;
    return Number.isFinite(+tid) && +tid >= +p.krigFra ? null : +p.krigFra;
  }
  const kopiDiplomati = d => ({ par: JSON.parse(JSON.stringify((d && d.par) || {})) });

  // av vil endre forholdet til med (vil = 'allianse' | 'fred' | 'krig') ved spillminutt tid. Gir en NY diplomati-tilstand
  // (den gamle røres ikke) med { endret: tekst } eller { feil: tekst }.
  //  - krig: én side bestemmer; gjelder etter REGLER.krigsvarselMin (en allianse brytes straks).
  //  - allianse: krever ja fra begge (første gang blir det et forslag, den andre sier ja ved å foreslå det samme).
  //  - fred etter krig: krever ja fra begge. Den som erklærte krig, kan ta den tilbake før den begynner.
  //  - fred fra allianse: én side kan bryte alliansen.
  function nyDiplomati(diplomati, av, med, vil, tid) {
    if (!av || !med) return { feil: 'Mangler spiller.' };
    if (String(av) === String(med)) return { feil: 'Du kan ikke ha et forhold til deg selv.' };
    if (!FORHOLD.includes(vil)) return { feil: 'Ukjent forhold: ' + vil };
    const t = Number.isFinite(+tid) ? +tid : 0;
    const d = kopiDiplomati(diplomati), k = parNøkkel(av, med);
    const p = d.par[k] || { forhold: 'fred', siden: t, forslag: null };
    if (!('forslag' in p)) p.forslag = null;
    const nå = forhold(d, av, med, t), varsel = krigVarsel(d, av, med, t);
    const fraAndre = p.forslag && p.forslag.av !== av ? p.forslag : null;
    const fraMeg = p.forslag && p.forslag.av === av ? p.forslag : null;
    const ferdig = tekst => { d.par[k] = p; d.endret = tekst; return d; };
    if (vil === 'krig') {
      if (nå === 'krig') return { feil: 'Dere er alt i krig.' };
      if (varsel != null) return { feil: 'Krigen er alt erklært.' };
      p.forhold = 'fred'; p.krigFra = t + REGLER.krigsvarselMin; p.erklærtAv = av; p.siden = t; p.forslag = null;
      return ferdig('krig erklært');
    }
    if (vil === 'allianse') {
      if (nå === 'krig' || varsel != null) return { feil: 'Dere er i krig. Slutt fred først.' };
      if (nå === 'allianse') return { feil: 'Dere er alt allierte.' };
      if (fraMeg && fraMeg.vil === 'allianse') return { feil: 'Du har alt foreslått allianse.' };
      if (fraAndre && fraAndre.vil === 'allianse') { p.forhold = 'allianse'; p.siden = t; p.forslag = null; return ferdig('allianse'); }
      p.forslag = { av, vil: 'allianse' };
      return ferdig('allianse foreslått');
    }
    // vil === 'fred'
    if (varsel != null && p.erklærtAv === av) { delete p.krigFra; delete p.erklærtAv; p.forslag = null; p.forhold = 'fred'; return ferdig('krigen tatt tilbake'); }
    if (nå === 'allianse') { p.forhold = 'fred'; p.siden = t; p.forslag = null; return ferdig('alliansen brutt'); }
    if (nå === 'krig' || varsel != null) {
      if (fraMeg && fraMeg.vil === 'fred') return { feil: 'Du har alt foreslått fred.' };
      if (fraAndre && fraAndre.vil === 'fred') { p.forhold = 'fred'; p.siden = t; p.forslag = null; delete p.krigFra; delete p.erklærtAv; return ferdig('fred'); }
      p.forslag = { av, vil: 'fred' };
      return ferdig('fred foreslått');
    }
    if (fraAndre) { p.forslag = null; return ferdig('forslaget avslått'); }
    return { feil: 'Dere har alt fred.' };
  }
  // Gjør erklærte kriger som har begynt (tid >= krigFra) om til forhold 'krig'. Gir de nøklene som ble endret.
  function startKriger(diplomati, tid) {
    const ut = [];
    if (!diplomati || !diplomati.par) return ut;
    for (const [k, p] of Object.entries(diplomati.par)) {
      if (p.krigFra != null && +tid >= +p.krigFra) { p.forhold = 'krig'; p.siden = +p.krigFra; delete p.krigFra; ut.push(k); }
    }
    return ut;
  }

  // Avstemningen om fart. forslag = { tempo, av, ja: [id], nei?: [id], frist (ms) }, pålogget = id-ene til de påloggede.
  // 'ja' når alle påloggede har sagt ja, 'nei' når noen har sagt nei eller fristen er ute, ellers 'venter'.
  function tellStemmer(forslag, pålogget, nå) {
    if (!forslag) return 'nei';
    if (Array.isArray(forslag.nei) && forslag.nei.length) return 'nei';
    if (Number.isFinite(+nå) && Number.isFinite(+forslag.frist) && +nå > +forslag.frist) return 'nei';
    const ja = new Set((forslag.ja || []).map(String));
    const på = (pålogget || []).map(String);
    if (!på.length) return 'nei';
    return på.every(id => ja.has(id)) ? 'ja' : 'venter';
  }
  const gyldigTempo = t => REGLER.farter.includes(+t);

  // ---------- handel ----------
  // Én side av et tilbud: { penger, varer: { navn: mengde } }. Gir den rensede siden eller { feil }.
  function rensSide(s, hvilken) {
    const o = s && typeof s === 'object' ? s : {};
    const penger = o.penger == null ? 0 : +o.penger;
    if (!Number.isFinite(penger) || penger < 0) return { feil: `Ugyldig beløp i det du ${hvilken}.` };
    if (penger > REGLER.maksPenger) return { feil: 'Beløpet er for stort.' };
    const varer = {};
    const inn = o.varer && typeof o.varer === 'object' && !Array.isArray(o.varer) ? o.varer : {};
    const navn = Object.keys(inn);
    if (navn.length > REGLER.maksVarer) return { feil: `Høyst ${REGLER.maksVarer} slags varer.` };
    for (const n of navn) {
      const m = +inn[n], rn = String(n).replace(/[<>&"]/g, '').trim().slice(0, 40);
      if (!rn) return { feil: 'En vare mangler navn.' };
      if (!Number.isFinite(m) || m <= 0) return { feil: `Ugyldig mengde ${rn}.` };
      if (m > REGLER.maksMengde) return { feil: `For mye ${rn}.` };
      varer[rn] = Math.round(m * 1000) / 1000;
    }
    return { penger: Math.round(penger), varer };
  }
  const tomSide = s => !s.penger && !Object.keys(s.varer).length;
  // Et handelstilbud { til, gir, ber, tekst }. Gir { ok: true, tilbud: renset } eller { ok: false, feil }.
  function sjekkHandel(tilbud) {
    if (!tilbud || typeof tilbud !== 'object') return { ok: false, feil: 'Ugyldig tilbud.' };
    if (typeof tilbud.til !== 'string' || !tilbud.til) return { ok: false, feil: 'Hvem er tilbudet til?' };
    const gir = rensSide(tilbud.gir, 'gir'); if (gir.feil) return { ok: false, feil: gir.feil };
    const ber = rensSide(tilbud.ber, 'ber om'); if (ber.feil) return { ok: false, feil: ber.feil };
    if (tomSide(gir) && tomSide(ber)) return { ok: false, feil: 'Tilbudet er tomt.' };
    const tekst = String(tilbud.tekst || '').replace(/[<>]/g, '').slice(0, REGLER.maksHandelTekst);
    return { ok: true, tilbud: { til: tilbud.til, gir, ber, tekst } };
  }

  // ---------- utsnitt (det de andre ser av deg) ----------
  const tallEller = (v, d) => (v == null ? d : Number.isFinite(+v) ? +v : NaN);
  const m0 = v => Math.round(+v);
  const kort = (v, n) => String(v == null ? '' : v).slice(0, n);
  const okNid = v => (typeof v === 'string' && v.length > 0 && v.length <= 40) || (Number.isFinite(v) && v >= 0);
  const okSted = (x, y) => Number.isFinite(+x) && Number.isFinite(+y) && Math.abs(+x) < 1e8 && Math.abs(+y) < 1e8;
  function rensMål(m) {
    if (m == null) return { mål: null };
    if (!Array.isArray(m) || m.length !== 2 || !okSted(m[0], m[1])) return { feil: 'ugyldig mål' };
    return { mål: [m0(m[0]), m0(m[1])] };
  }
  // Sjekker et utsnitt { lag, kjøretøy, leir } (kap. 9.3): størrelse, felt og grenser. Gir { ok: true, u: renset } eller
  // { ok: false, feil }. Bare feltene i protokollen tas med (pluss retningen r, valgfri).
  function sjekkUtsnitt(u) {
    if (!u || typeof u !== 'object') return { ok: false, feil: 'Utsnittet mangler.' };
    let n;
    try { n = JSON.stringify(u).length; } catch (e) { return { ok: false, feil: 'Utsnittet kan ikke leses.' }; }
    if (n > REGLER.maksUtsnittByte) return { ok: false, feil: `Utsnittet er for stort (${Math.round(n / 1024)} KB, høyst ${REGLER.maksUtsnittByte / 1024} KB).` };
    const lag = u.lag == null ? [] : u.lag, kj = u.kjøretøy == null ? [] : u.kjøretøy;
    if (!Array.isArray(lag) || !Array.isArray(kj)) return { ok: false, feil: 'lag og kjøretøy må være lister.' };
    if (lag.length > REGLER.maksLag) return { ok: false, feil: `For mange lag (høyst ${REGLER.maksLag}).` };
    if (kj.length > REGLER.maksKjøretøy) return { ok: false, feil: `For mange kjøretøy (høyst ${REGLER.maksKjøretøy}).` };
    const ut = { lag: [], kjøretøy: [], leir: null };
    for (const s of lag) {
      if (!s || !okNid(s.nid) || !okSted(s.x, s.y)) return { ok: false, feil: 'Et lag mangler nid eller sted.' };
      const mål = rensMål(s.mål); if (mål.feil) return { ok: false, feil: 'Et lag har ' + mål.feil + '.' };
      const menn = tallEller(s.menn, 0), hp = tallEller(s.hp, 0);
      if (!(menn >= 0 && menn <= REGLER.maksMenn) || !(hp >= 0 && hp <= 1e4)) return { ok: false, feil: 'Et lag har ugyldig menn eller hp.' };
      const q = { nid: s.nid, navn: rensNavn(s.navn), x: m0(s.x), y: m0(s.y), mål: mål.mål, menn: Math.round(menn), hp: Math.round(hp * 100) / 100 };
      if (s.type != null) q.type = kort(s.type, 30);
      if (s.r != null && Number.isFinite(+s.r)) q.r = Math.round(+s.r * 100) / 100;
      ut.lag.push(q);
    }
    for (const k of kj) {
      if (!k || !okNid(k.nid) || !okSted(k.x, k.y)) return { ok: false, feil: 'Et kjøretøy mangler nid eller sted.' };
      const mål = rensMål(k.mål); if (mål.feil) return { ok: false, feil: 'Et kjøretøy har ' + mål.feil + '.' };
      const q = { nid: k.nid, type: kort(k.type || 'lastebil', 30), x: m0(k.x), y: m0(k.y), mål: mål.mål };
      if (k.r != null && Number.isFinite(+k.r)) q.r = Math.round(+k.r * 100) / 100;
      // antall kjøretøy i kolonnen og skaden på det fremste (de andre ser når det er skadet eller borte)
      if (Number.isFinite(+k.antall) && +k.antall >= 0 && +k.antall <= 99) q.antall = Math.round(+k.antall);
      if (Number.isFinite(+k.hp) && +k.hp >= 0 && +k.hp <= 1e4) q.hp = Math.round(+k.hp * 100) / 100;
      ut.kjøretøy.push(q);
    }
    if (u.leir != null) {
      const L = u.leir;
      if (typeof L !== 'object' || !okSted(L.x, L.y)) return { ok: false, feil: 'Leiren mangler sted.' };
      const bygg = L.bygg == null ? [] : L.bygg;
      if (!Array.isArray(bygg)) return { ok: false, feil: 'Leirens bygg må være en liste.' };
      if (bygg.length > REGLER.maksBygg) return { ok: false, feil: `For mange bygg (høyst ${REGLER.maksBygg}).` };
      ut.leir = { x: m0(L.x), y: m0(L.y), bygg: [] };
      for (const b of bygg) {
        if (!b || !okNid(b.id) || !okSted(b.x, b.y)) return { ok: false, feil: 'Et bygg mangler id eller sted.' };
        const ret = tallEller(b.ret, 0), nivå = tallEller(b.nivå, 1), hp = tallEller(b.hp, 1);
        if (!Number.isFinite(ret) || !(nivå >= 0 && nivå <= 100) || !(hp >= 0 && hp <= 1e6)) return { ok: false, feil: 'Et bygg har ugyldige tall.' };
        ut.leir.bygg.push({ id: b.id, type: kort(b.type || 'bygg', 30), x: Math.round(+b.x * 10) / 10, y: Math.round(+b.y * 10) / 10, ret: Math.round(ret * 100) / 100, nivå: Math.round(nivå), hp: Math.round(hp * 100) / 100 });
      }
    }
    return { ok: true, u: ut };
  }

  // ---------- leiren ----------
  // andre = liste med { x, y } eller spillere med leir: { leir: { x, y } } (null hoppes over). Avstand til nærmeste leir (Infinity uten).
  function leirAvstand(x, y, andre) {
    let best = Infinity;
    for (const a of andre || []) {
      const p = a && a.leir !== undefined ? a.leir : a;
      if (!p || !Number.isFinite(+p.x) || !Number.isFinite(+p.y)) continue;
      best = Math.min(best, Math.hypot(+p.x - x, +p.y - y));
    }
    return best;
  }
  // true når (x, y) ligger minst REGLER.leirAvstand fra alle de andres leirer
  function leirLovlig(x, y, andre) {
    if (!Number.isFinite(+x) || !Number.isFinite(+y)) return false;
    return leirAvstand(+x, +y, andre) >= REGLER.leirAvstand;
  }

  // ================= F2a: felles tettsteder, stillingen og verdensloggen (3. des, kap. 9.5) =================
  // Tettstedene: { tettsted-id: spiller-id }. Alle reglene er Claudes forslag.
  const tettId = id => (typeof id === 'string' && id.length > 0 && id.length <= 40 ? id : Number.isFinite(id) ? String(id) : null);
  const rensTettNavn = n => String(n == null ? '' : n).replace(/[<>&"]/g, '').trim().slice(0, REGLER.maksTettNavn) || 'tettstedet';
  // ---------- omrisset av et tettsted (7. des – Claudes forslag) ----------
  // Tjeneren har ikke kartet. For at den selv skal kunne se om eieren har lag i tettstedet, sender nettleseren et forenklet omriss
  // med meldingen. deler = ringer [x0, y0, x1, y1, …] (som INFRA.tettsted[i].deler). Svar: de største ringene (høyst
  // maksOmrissRinger), tynnet til høyst maksOmrissPunkt punkter i alt, i hele meter – eller null uten en ring med tre punkter.
  function tettOmriss(deler, maks) {
    const M = Math.max(12, maks || REGLER.maksOmrissPunkt), ringer = [];
    for (const a of deler || []) { if (!a || a.length < 6) continue; let ok = true; for (let i = 0; i < a.length; i++) if (!Number.isFinite(+a[i])) { ok = false; break; } if (ok) ringer.push(a); }
    if (!ringer.length) return null;
    ringer.sort((p, q) => q.length - p.length); const valgt = ringer.slice(0, Math.min(REGLER.maksOmrissRinger, Math.floor(M / 4)));
    // hver ring får sin del av punktene etter størrelsen, minst fire; går det over, tas det av den største
    const sum = valgt.reduce((n, a) => n + (a.length >> 1), 0), vil = valgt.map(a => Math.min(a.length >> 1, Math.max(4, Math.floor(M * (a.length >> 1) / sum)))), ut = [];
    const over = vil.reduce((n, v) => n + v, 0) - M; if (over > 0) vil[0] = Math.max(4, vil[0] - over);
    valgt.forEach((a, q) => { const n = a.length >> 1, ant = vil[q], r = [];
      for (let k = 0; k < ant; k++) { const i = Math.min(n - 1, Math.floor(k * n / ant)) * 2; r.push(Math.round(+a[i]), Math.round(+a[i + 1])); }
      if (r.length >= 6) ut.push(r); });
    return ut.length ? ut : null;
  }
  // Et omriss fra en melding, renset: null når det ikke er ringer av hele tall innenfor grensene
  function rensOmriss(o) {
    if (!Array.isArray(o) || !o.length || o.length > REGLER.maksOmrissRinger) return null;
    let n = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const ut = [];
    for (const r of o) {
      if (!Array.isArray(r) || r.length < 6 || r.length % 2) return null; n += r.length >> 1; if (n > REGLER.maksOmrissPunkt + 8) return null;
      const q = [];
      for (let i = 0; i < r.length; i += 2) { if (!okSted(r[i], r[i + 1])) return null; const x = m0(r[i]), y = m0(r[i + 1]); q.push(x, y); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      ut.push(q);
    }
    if (x1 - x0 > REGLER.maksOmrissKm * 1000 || y1 - y0 > REGLER.maksOmrissKm * 1000) return null;
    return ut;
  }
  // Ligger punktet inne i omrisset? (alle ringene, partall/oddetall – som Garnison.inni)
  function iOmriss(o, x, y) {
    if (!o || !Number.isFinite(+x) || !Number.isFinite(+y)) return false; let inn = false;
    for (const a of o) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
      const xi = a[i], yi = a[i + 1], xj = a[j], yj = a[j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inn = !inn;
    }
    return inn;
  }
  // Hvor mange av lagene (fra et utsnitt: { x, y, menn }) står i omrisset med folk i live?
  const forsvarereI = (o, lag) => (o && Array.isArray(lag) ? lag.filter(s => s && +s.menn > 0 && iOmriss(o, +s.x, +s.y)).length : 0);

  // Kan spilleren «av» ta et tettsted som «eier» har? o = { eier, av, diplomati, tid, pålogget (liste med id-er eller funksjon id -> bool),
  // eierNavn, navn (tettstedet), forsvarere (lag eieren har stående i tettstedet – bare nettleseren vet det) }.
  // Svar: { ok: true } eller { ok: false, grunn: 'fred'|'allianse'|'varsel'|'borte'|'forsvart', tekst }.
  //  - ingen eier (eller du selv): ja
  //  - en annen spiller: bare i krig (ikke mens krigen bare er varslet), bare når eieren er pålogget (borte = vernet),
  //    og ikke mens eieren har lag stående i tettstedet (slå dem ut først)
  function kanTaTettsted(o) {
    const eier = o && o.eier != null ? String(o.eier) : null, av = o ? String(o.av) : '';
    if (!eier || eier === av) return { ok: true };
    const hvem = o.eierNavn || 'en annen spiller', sted = o.navn || 'tettstedet';
    const f = forhold(o.diplomati, av, eier, o.tid);
    if (f !== 'krig') {
      if (f === 'allianse') return { ok: false, grunn: 'allianse', tekst: `${sted} tilhører ${hvem}, som du er alliert med. Du kan ikke ta det.` };
      if (krigVarsel(o.diplomati, av, eier, o.tid) != null) return { ok: false, grunn: 'varsel', tekst: `${sted} tilhører ${hvem}. Krigen er varslet, men gjelder ikke ennå – vent til den begynner.` };
      return { ok: false, grunn: 'fred', tekst: `${sted} tilhører ${hvem}. Dere har fred – du kan bare ta det i krig.` };
    }
    const på = typeof o.pålogget === 'function' ? !!o.pålogget(eier) : Array.isArray(o.pålogget) ? o.pålogget.map(String).includes(eier) : true;
    if (!på) return { ok: false, grunn: 'borte', tekst: `${sted} tilhører ${hvem}, som ikke er pålogget nå. Tettstedene er vernet mens eieren er borte.` };
    if (+o.forsvarere > 0) return { ok: false, grunn: 'forsvart', tekst: `${hvem} har lag i ${sted}. Slå dem ut eller driv dem ut før du kan ta tettstedet.` };
    return { ok: true };
  }
  // En melding om et tettsted fra spilleren «av»: m = { id, navn, tar } (tar = false: jeg har mistet det hos meg, f.eks. til Ravnsund).
  // o = { diplomati, tid, pålogget, navnPå: id -> selskapets navn, forsvarere (valgfri) }. Den gamle tabellen røres ikke.
  // m.omriss (valgfri): det forenklede omrisset av tettstedet (tettOmriss), som tjeneren bruker til å se etter eierens lag.
  // Svar: { ok: true, endret, tett (ny tabell), fra (forrige eier eller null), id, navn } eller { ok: false, feil, grunn, eier, id, navn }.
  function taTettsted(tett, m, av, o) {
    const id = tettId(m && m.id), navn = rensTettNavn(m && m.navn), T = tett && typeof tett === 'object' ? tett : {};
    if (id == null || !av) return { ok: false, feil: 'Ugyldig tettsted.', grunn: 'ugyldig', eier: null, id, navn };
    const eier = T[id] != null ? String(T[id]) : null;
    if (m.tar === false) {
      if (eier !== String(av)) return { ok: true, endret: false, tett: T, fra: eier, id, navn };
      const ny = Object.assign({}, T); delete ny[id];
      return { ok: true, endret: true, tett: ny, fra: eier, id, navn, sluppet: true };
    }
    if (eier === String(av)) return { ok: true, endret: false, tett: T, fra: eier, id, navn };
    if (!eier && Object.keys(T).length >= REGLER.maksTettsteder) return { ok: false, feil: 'Verden har for mange tettsteder med eier.', grunn: 'full', eier, id, navn };
    // (7. des) o.forsvarere: tallet, eller en funksjon (eier, omrisset i meldingen) -> antall lag eieren har i tettstedet
    const fv = !eier || !o || o.forsvarere == null ? 0 : typeof o.forsvarere === 'function' ? +o.forsvarere(eier, rensOmriss(m.omriss)) || 0 : +o.forsvarere || 0;
    const r = kanTaTettsted({ eier, av, diplomati: o && o.diplomati, tid: o && o.tid, pålogget: o && o.pålogget, navn, eierNavn: eier && o && o.navnPå ? o.navnPå(eier) : null, forsvarere: fv });
    if (!r.ok) return { ok: false, feil: r.tekst, grunn: r.grunn, eier, id, navn };
    const ny = Object.assign({}, T); ny[id] = String(av);
    return { ok: true, endret: true, tett: ny, fra: eier, id, navn };
  }
  // Tabellen renset (fra fil eller fra tjeneren): bare gyldige id-er og eiere som finnes (finnes: id -> bool, valgfri)
  function rensTettsteder(t, finnes) {
    const ut = {}; if (!t || typeof t !== 'object' || Array.isArray(t)) return ut;
    for (const [id, eier] of Object.entries(t)) { if (tettId(id) == null || typeof eier !== 'string' || !eier || eier.length > 40) continue; if (finnes && !finnes(eier)) continue; ut[id] = eier; }
    return ut;
  }
  const tellTettsteder = (t, spiller) => Object.values(t || {}).filter(e => e === spiller).length;

  // Stillingen: noen få tall per spiller. Ukjente felt tas ikke med; ugyldige tall blir 0.
  const STILLING_FELT = { verdi: 1e13, penger: 1e13, folk: 1e5, lag: 1e4, mann: 1e5, tettsteder: 1e4, rykte: 100, bygg: 1e4 };
  function rensStilling(s) {
    const ut = {}; if (!s || typeof s !== 'object') return ut;
    for (const [k, maks] of Object.entries(STILLING_FELT)) { if (s[k] == null) continue; const v = +s[k]; ut[k] = Number.isFinite(v) ? Math.max(k === 'penger' || k === 'verdi' ? -maks : 0, Math.min(maks, Math.round(v))) : 0; }
    return ut;
  }
  // Tabellen: én rad per spiller, størst verdi øverst. spillere = [{ id, navn, selskap, farge, på }], stilling = { id: tall },
  // tett = tettstedtabellen (teller tettstedene når den finnes). Spillere uten tall kommer sist.
  function stillingTabell(spillere, stilling, tett) {
    const rader = (spillere || []).map(p => { const s = (stilling && stilling[p.id]) || null, r = rensStilling(s || {});
      if (tett) r.tettsteder = tellTettsteder(tett, p.id);
      return Object.assign({ id: p.id, navn: p.navn, selskap: p.selskap || '', farge: p.farge || '', på: p.på !== false, har: !!s }, r); });
    rader.sort((a, b) => (b.har - a.har) || ((b.verdi != null ? b.verdi : b.penger || 0) - (a.verdi != null ? a.verdi : a.penger || 0)) || String(a.navn).localeCompare(String(b.navn)));
    return rader;
  }

  // Verdensloggen: hendelser { nr, tid (spillminutter), kl (ms), hva, av, med?, fra?, navn?, avN, medN, fraN }. hva er en av LOGG_HVA.
  const LOGG_HVA = ['inn', 'krig erklært', 'krig begynt', 'krigen tatt tilbake', 'allianse', 'alliansen brutt', 'fred', 'handel', 'tettsted', 'tettsted tapt'];
  // Legger hendelsen til (på stedet) med neste nummer og kutter til de siste REGLER.maksLogg. Gir hendelsen, eller null når den er ukjent.
  function loggFør(logg, h, nesteNr) {
    if (!Array.isArray(logg) || !h || !LOGG_HVA.includes(h.hva)) return null;
    const sist = logg.length ? +logg[logg.length - 1].nr || 0 : 0, nr = Math.max(sist + 1, +nesteNr || 1);
    const e = Object.assign({}, h, { nr }); logg.push(e);
    while (logg.length > REGLER.maksLogg) logg.shift();
    return e;
  }
  // Hendelsene etter nummer «sett» (det spilleren har sett), uten dem spilleren selv sto bak alene
  const sidenSist = (logg, sett) => (Array.isArray(logg) ? logg.filter(h => h && +h.nr > (+sett || 0)) : []);
  // Verdens tid som tekst: spillet begynner dag 1 kl. 06:00 (tid = spillminutter siden da)
  function tidTekst(tid) {
    const t = Math.max(0, Math.floor(+tid || 0)) + 6 * 60, d = Math.floor(t / 1440) + 1, m = t % 1440;
    return `dag ${d} kl. ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  // Én linje til spilleren. navn(id) gir selskapets navn nå (ellers navnet fra da det skjedde); meg = din id («du»).
  function loggTekst(h, navn, meg) {
    if (!h) return '';
    const n = (id, lagret) => (id != null && meg != null && String(id) === String(meg) ? 'du' : (navn && id != null && navn(id)) || lagret || 'en spiller');
    const stor = s => s.charAt(0).toUpperCase() + s.slice(1);
    const a = n(h.av, h.avN), b = n(h.med, h.medN), f = h.fra != null ? n(h.fra, h.fraN) : null, sted = h.navn || 'et tettsted';
    switch (h.hva) {
      case 'inn': return a === 'du' ? 'Du kom inn i verden.' : `${a} kom inn i verden.`;
      case 'krig erklært': return `${stor(a)} erklærte krig mot ${b === 'du' ? 'deg' : b}.`;
      case 'krig begynt': return `Krigen mellom ${a === 'du' ? 'deg' : a} og ${b === 'du' ? 'deg' : b} begynte.`;
      case 'krigen tatt tilbake': return `${stor(a)} tok tilbake krigserklæringen mot ${b === 'du' ? 'deg' : b}.`;
      case 'allianse': return `${stor(a)} og ${b} inngikk allianse.`;
      case 'alliansen brutt': return `${stor(a)} brøt alliansen med ${b === 'du' ? 'deg' : b}.`;
      case 'fred': return `${stor(a)} og ${b} sluttet fred.`;
      case 'handel': return `${stor(a)} og ${b} gjorde en handel.`;
      case 'tettsted': return f ? `${stor(a)} tok ${sted} fra ${f === 'du' ? 'deg' : f}.` : `${stor(a)} tok ${sted}.`;
      case 'tettsted tapt': return `${stor(a)} mistet ${sted}.`;
      default: return '';
    }
  }
  // En melding (til alle eller privat) renset: uten < og >, høyst REGLER.maksMelding tegn. Tom = null.
  function rensMelding(t) { if (typeof t !== 'string') return null; const s = t.replace(/[<>]/g, '').slice(0, REGLER.maksMelding); return s.trim() ? s : null; }
  // Et merke i kartet til de allierte: { x, y, tekst } -> renset, eller null
  function rensMerke(m) {
    if (!m || !okSted(m.x, m.y)) return null;
    return { x: m0(m.x), y: m0(m.y), tekst: String(m.tekst == null ? '' : m.tekst).replace(/[<>&"]/g, '').trim().slice(0, REGLER.maksMerkeTekst) };
  }
  // De allierte til en spiller blant id-ene (forholdet 'allianse' nå)
  const allierte = (diplomati, meg, ider, tid) => (ider || []).filter(id => String(id) !== String(meg) && forhold(diplomati, meg, id, tid) === 'allianse');

  // Hjørnene til et bygg i kartets meter (fot = [x0, x1, y0, y1] rundt modellens origo, fronten mot +x, dreid med r)
  function hjørner(b, fot) {
    const c = Math.cos(b.r || 0), s = Math.sin(b.r || 0);
    return [[fot[0], fot[2]], [fot[1], fot[2]], [fot[1], fot[3]], [fot[0], fot[3]]].map(([x, y]) => [b.x + x * c - y * s, b.y + x * s + y * c]);
  }
  const F = { VERSJON, hjørner, lesLenke, lesVertLenke, lagLenke, rensAdresse, rensKode, statusAdresse, kanKoble, rensNavn, pakkLag, pakkKj, bilde, brukBilde,
    sjekkKommando, nesteEier, framTid, tynnSti,
    TILLAT, TILLAT_STANDARD, rensTillat, leirLov, BARE_HOS_VERTEN, REGLER_LEIR, pakkLeir, brukLeirNå, leirTekst,
    REGLER, FORHOLD, parNøkkel, forhold, krigVarsel, nyDiplomati, startKriger, tellStemmer, gyldigTempo, sjekkHandel, sjekkUtsnitt, leirAvstand, leirLovlig,
    tettId, rensTettNavn, tettOmriss, rensOmriss, iOmriss, forsvarereI, kanTaTettsted, taTettsted, rensTettsteder, tellTettsteder, STILLING_FELT, rensStilling, stillingTabell,
    LOGG_HVA, loggFør, sidenSist, tidTekst, loggTekst, rensMelding, rensMerke, allierte };
  if (typeof module !== 'undefined' && module.exports) module.exports = F; else rot.Flerspiller = F;
})(typeof globalThis !== 'undefined' ? globalThis : this);
