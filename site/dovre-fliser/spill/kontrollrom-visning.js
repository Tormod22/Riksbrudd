'use strict';
// K3 – kontrollrommet (regler: spill/kontrollrom.js). Karakteren din er en figur på kartet («Kari (deg)»), som går dit du sender den
// eller der du går selv i førsteperson. Står du ved et ferdig kontrollrom med strøm, kan du «Gå inn»: da får du kontrollrom-skjermen
// (radio til venstre, feeds til høyre, kartet i midten) og ser lagene med radiokontakt der de er. Ute ser du lagene der de sist meldte
// seg, og med nettbrett der de er (men fiender bare meldt). Radioen: håndradio/feltradio, leirens radio (mast eller ikke) og terrenget.
// Radiomasten (brukeren 12. nov): nivå 1, 2 og 3 gir feltradioene 15, 25 og 40 km (8 km uten mast, håndradio 3 km). Rekkevidden står i
// lagpanelet, i radiolista i kontrollrommet, i byggpanelet for masten (leir-visning.js) og i meldingen når en ordre ikke når fram.
// Kroker: KROKER.innsyn/skjul/kanOrdre (index.html), KROKER.sim, KROKER.tegn, KROKER.lagKnapper/lagTekst, KROKER.ramme3d.
// Lagres i nettleseren («riksbrudd-k3»): karakterens plass, nettbrettet og hvilke lag som har feltradio.
(function () {
  const K = Kontrollrom, R = K.REGLER, NØKKEL = 'riksbrudd-k3';
  let T = null, deg = null, inne = false, av = false, feed = null, akk = 0, kontaktAkk = 99, radiolog = [];
  const spill = () => window.OppstartSpill && OppstartSpill.tilstand();
  const aktiv = () => !av && !!spill() && !!deg;
  const les = () => { try { return JSON.parse(localStorage.getItem(NØKKEL)) || null; } catch (e) { return null; } };
  const lagre = () => { if (!T || !deg) return; T.karakter = { x: Math.round(deg.x), y: Math.round(deg.y) }; T.inne = inne; try { localStorage.setItem(NØKKEL, JSON.stringify(T)); } catch (e) { /* privat vindu */ } };
  const info = new Map();   // lag -> { kontakt, meldt: { x, y, tid }, før, sist: {} }
  // Et nytt lag som står ved leiren (innen 1200 m, der terrenget ikke regnes) har kontakt med en gang – ellers sto det
  // «ingen radiokontakt: 0 km fra leiren» i panelet til første kontroll var gjort
  const nærLeiren = s => { try { const L = spill().leir; return Math.hypot(s.x - L.x, s.y - L.y) <= 1200; } catch (e) { return false; } };
  // to egne lag så nær hverandre snakker sammen: det ene bærer meldingene til det andre (Claudes tall)
  const RELÉ = 300;
  const lagInfo = s => { if (!info.has(s)) info.set(s, { kontakt: nærLeiren(s), meldt: null, før: null, sist: {} }); return info.get(s); };

  // ---------- hvor du er ----------
  const kontrollrom = () => { const L = window.LeirSpill && LeirSpill.tilstand(); return L ? L.bygg.filter(b => b.type === 'kontrollrom' && Leir.virker(b)) : []; };
  const harStrøm = b => !(window.LeirSpill && LeirSpill.siste().mangler.has(b.id));
  // Hvorfor du ikke kan gå inn: si hva som mangler og hva du gjør med det
  function hvorforIkke() {
    const L = window.LeirSpill && LeirSpill.tilstand(), alle = L ? L.bygg.filter(b => b.type === 'kontrollrom') : [], ferdige = kontrollrom();
    if (!alle.length) return 'Du har ikke noe kontrollrom ennå. Bygg ett fra Leir-menyen (fanen Bygg).';
    if (!ferdige.length) return 'Kontrollrommet er ikke ferdig bygget ennå. Leir-menyen viser hvor langt byggelaget er kommet.';
    if (!deg) return 'Du må stå ved kontrollrommet for å gå inn.';
    const m = Math.min(...ferdige.map(b => Math.hypot(b.x - deg.x, b.y - deg.y)));
    return `Du står ${m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km'} fra kontrollrommet. Velg deg selv og gå dit for å gå inn.`;
  }
  const vedKontrollrom = () => deg && kontrollrom().find(b => Math.hypot(b.x - deg.x, b.y - deg.y) <= R.inne + 12);
  const inneMedStrøm = () => { if (!inne) return false; const b = vedKontrollrom(); return !!b && harStrøm(b); };
  const modus = () => (aktiv() ? K.modus(inneMedStrøm(), T.nettbrett) : null);
  const nær = s => deg && Math.hypot(s.x - deg.x, s.y - deg.y) <= R.nær;
  // (runde 8, PC-kritikeren: lagene i leiren sto som «meldt 23:54» mens røverne angrep, og røverne de så, ble ikke vist) – egne lag i og ved
  // leiren er hjemme: de vises der de er, og det de ser, står på kartet. Claudes forslag: innen HJEMME meter fra leirens midte (lag 1 km
  // ute er fortsatt «sist meldt» – K3-testen i sjekk.js). Karakteren som går i 3D (Gange) eller lastes på nytt, finnes igjen i ENHETER.
  const HJEMME = 600;
  const hjemme = s => { if (s.side !== 'blå') return false; const S = spill(); return !!(S && S.leir) && Math.hypot(s.x - S.leir.x, s.y - S.leir.y) <= HJEMME; };
  // RUNDE 12 (PC-kritiker F: «Stormtropp 1 vises ved leiren som "ingen kontakt, sist 06:07" i flere døgn, mens Krig-panelet sier garnison
  // i Svorkmo»): et lag som står i et tettsted dere holder, er garnison og bruker radioen i tettstedet – det melder seg derfra, vises der det
  // er og kan få ordre. (Claudes forslag: tettstedets radio når leiren uansett avstand.) Svaret huskes et par sekunder per lag.
  const garnCache = new WeakMap();
  function garnisonI(s) {
    if (!s || s.side !== 'blå' || s.karakter || !window.Garnison || typeof TETTSTEDER === 'undefined' || typeof INFRA === 'undefined' || !INFRA || !INFRA.tettsted) return null;
    const c = garnCache.get(s), nå = performance.now(); if (c && nå - c.t < 2000 && Math.abs(c.x - s.x) < 5 && Math.abs(c.y - s.y) < 5) return c.by;
    let by = null; for (const b of INFRA.tettsted) { if (s.x < b.bb[0] || s.x > b.bb[2] || s.y < b.bb[1] || s.y > b.bb[3]) continue;
      if (Garnison.inni(b, s.x, s.y) && Garnison.tilstand(TETTSTEDER, b.e.id).eier === 'blå') { by = b; break; } }
    garnCache.set(s, { t: nå, x: s.x, y: s.y, by }); return by; }
  const syn = s => K.innsyn(modus(), { karakter: s.karakter, nær: nær(s) || hjemme(s) || !!garnisonI(s), kontakt: lagInfo(s).kontakt });
  // stille sjekk (uten melding i loggen): når en ordre fram til laget nå? (krigskartet og troppelista bruker den)
  const kanNå = s => !aktiv() || s.karakter || s.side !== 'blå' || nær(s) || hjemme(s) || !!garnisonI(s) || lagInfo(s).kontakt;
  KROKER.innsyn.push(s => !aktiv() || syn(s).fiender);
  KROKER.skjul.push(s => aktiv() && s.side === 'blå' && !s.karakter && !syn(s).live);
  const radioSagt = new WeakMap();
  KROKER.kanOrdre.push(s => { if (!aktiv() || s.karakter || nær(s) || lagInfo(s).kontakt || garnisonI(s)) return true;
    // (Ingrid r4 #1: «ingen radiokontakt» opptil ×100 – flere deler av spillet spør) – høyst én melding per lag hvert 8. sekund
    { const n = performance.now(); if (!(n - (radioSagt.get(s) || -1e9) < 8000) && (!window.NYLIG_TRYKK || NYLIG_TRYKK())) { radioSagt.set(s, n); logg(`${s.navn}: ingen radiokontakt – ordren når ikke fram. ${stor(hvorfor(s))}.`); } } return false; });

  // ---------- radioen ----------
  // rekkevidden til den beste radiomasten med strøm (0 uten)
  function mast() { const L = window.LeirSpill && LeirSpill.tilstand(); const m = L ? L.bygg.filter(b => b.type === 'radiomast' && Leir.virker(b) && harStrøm(b)).reduce((m, b) => Math.max(m, Leir.effekt(b).rekkevidde), 0) : 0;
    // (R18-B) kommandosenteret og antennene i leiren (spill/leirvirkning.js) gir feltradioene lengre rekkevidde
    // (11. des) en mast i kartet som er tatt i bruk (spill/punkter.js, HusfunksjonSpill)
    const ekstra = (L && window.LeirvirkningSpill ? LeirvirkningSpill.leiren().radio : 0) + (L && window.HusfunksjonSpill ? HusfunksjonSpill.samlet().radio || 0 : 0); return ekstra > 0 ? Math.max(m, K.LEIR.uten) + ekstra : m; }
  // (R18-B) satellittterminalen: terrenget stopper ikke feltradioen
  const satellitt = s => (s.radio || 'hånd') === 'felt' && !!(window.LeirvirkningSpill && LeirvirkningSpill.leiren().satellitt);
  const stor = t => t.charAt(0).toUpperCase() + t.slice(1);
  // «12 km fra leiren – håndradioen når 3 km (kjøp feltradio)»
  const hvorfor = s => { const S = spill(); return K.utenKontakt(s.radio || 'hånd', mast(), Math.hypot(s.x - S.leir.x, s.y - S.leir.y)); };
  // leirens radio nå: «radiomast nivå 2 – feltradio 25 km, håndradio 3 km» (står øverst i radiolista og brukes av byggpanelet)
  function radioStatus() {
    const L = window.LeirSpill && LeirSpill.tilstand(), master = L ? L.bygg.filter(b => b.type === 'radiomast' && Leir.ferdig(b)) : [], m = mast();
    const best = master.filter(b => Leir.virker(b) && harStrøm(b)).sort((a, b) => Leir.effekt(b).rekkevidde - Leir.effekt(a).rekkevidde)[0];
    const hva = best ? `radiomast nivå ${best.nivå || 1}` : master.length ? 'radiomasten virker ikke (strøm eller skade)' : 'ingen radiomast';
    return `${stor(hva)} – feltradio ${K.km(K.rekkevidde('felt', m))}, håndradio ${K.km(K.rekkevidde('hånd', m))}`;
  }
  const høyde = (v, x, y) => { const [i, j] = Terreng.rute(v, x, y); const h = v.H[Math.max(0, Math.min(v.h - 1, j)) * v.w + Math.max(0, Math.min(v.w - 1, i))]; return h === h ? h : 0; };
  // Kontakt mellom laget og leiren: rekkevidden etter radioene, kortere når terrenget står i veien (profil i 128 m-ruter)
  async function sjekkKontakt(s) {
    const S = spill(), I = lagInfo(s), L = S.leir, d = Math.hypot(s.x - L.x, s.y - L.y), m = mast(), r = K.rekkevidde(s.radio || 'hånd', m);
    let k = d <= r;
    // (runde 12) garnisonen i et tettsted dere holder, melder seg over tettstedets radio
    if (!k && garnisonI(s)) { if (!I.kontakt && I.før) radio(s, `Kontakt over radioen i ${garnisonI(s).e.navn}.`, true); I.kontakt = true; I.garnison = garnisonI(s).e.navn; I.rekkevidde = r; return; }
    I.garnison = null;
    if (k && d > 1200 && !satellitt(s)) { try {
      const v = await lagVindu([Math.min(s.x, L.x) - 300, Math.min(s.y, L.y) - 300, Math.max(s.x, L.x) + 300, Math.max(s.y, L.y) + 300], false, 7), n = 24, P = [];
      for (let i = 0; i <= n; i++) P.push(høyde(v, s.x + (L.x - s.x) * i / n, s.y + (L.y - s.y) * i / n));
      k = K.kontakt(d, r, K.blokkert(P, P[0] + R.antenne, P[n] + (m ? R.mastHøyde : 4), d));
    } catch (e) { /* uten terrengdata: bare avstanden */ } }
    // (runde 12) også når terrenget står i veien: garnisonen bruker radioen i tettstedet
    if (!k && garnisonI(s)) { if (!I.kontakt && I.før) radio(s, `Kontakt over radioen i ${garnisonI(s).e.navn}.`, true); I.kontakt = true; I.garnison = garnisonI(s).e.navn; I.rekkevidde = r; return; }
    // (11. des, Ingrid r4 #2: Hentelag 1 sto 31 m fra Speidertropp 2, som hadde kontakt, og var likevel «uten radiokontakt» i tre døgn)
    // – et lag uten kontakt får kontakt gjennom et annet eget lag med kontakt innen RELÉ meter (de snakker sammen, radioen bærer meldingen)
    I.relé = null;
    if (!k) { const v = ENHETER.find(q => q !== s && q.side === 'blå' && !q.karakter && levende(q) && info.has(q) && info.get(q).kontakt && !info.get(q).relé && Math.hypot(q.x - s.x, q.y - s.y) <= RELÉ);
      if (v) { if (!I.kontakt && I.før) radio(s, `Kontakt igjen gjennom ${v.navn}.`, true); I.kontakt = true; I.relé = v.navn; I.rekkevidde = r; return; } }
    if (I.kontakt && !k) radio(s, 'Kontakten er brutt.', true);
    if (!I.kontakt && k && I.før) radio(s, 'Kontakt igjen.', true);
    I.kontakt = k; I.rekkevidde = r;
  }
  function radio(s, tekst, fraLeiren) {
    const m = { tid, fra: s.navn, tekst, leir: !!fraLeiren }; radiolog.unshift(m); radiolog.length = Math.min(radiolog.length, 60);
    // høres i kontrollrommet, på nettbrettet, og ute når du er innen håndradioens rekkevidde av leiren
    const S = spill(), hører = modus() !== 'ute' || (deg && Math.hypot(deg.x - S.leir.x, deg.y - S.leir.y) <= K.RADIO.hånd.meter);
    // rutinemeldingene («Alt rolig») står bare i radiolista i kontrollrommet: i loggen skjøv de ut alt annet
    if (hører && tekst !== K.RUTINE) logg(`📻 ${s.navn}: ${tekst}`);
    if (inne) visRadio();
  }
  function rapport(s, t) {
    const I = lagInfo(s), ute = s.menn.filter(q => q.hp < 1).length;
    // (flerspiller) en annen spillers lag meldes bare i krig (Spillere.fiende); levende() er false for spøkelser
    const fiender = ENHETER.filter(e => e.side !== 'blå' && (e.spøkelse ? !!window.Spillere && Spillere.fiende('blå', e) && levendeAlle(e) : levende(e)) && ser(s, e.x, e.y)).map(e => ({ id: ENHETER.indexOf(e), navn: e.navn, x: e.x, y: e.y, e }));
    // våpenhvile (spill/krig-visning.js, AI.hvile): lag fra en side dere har hvile med, meldes ikke som «Fiende sett» (de står likevel på kartet)
    const hvile = f => !!(window.AI && AI.hvile && AI.hvile('blå', f.e.side));
    const nå = { marsj: !!s.sti, ute, underIld: SKUDD.some(k => k.b === s), fiender: fiender.filter(f => !hvile(f)), sted: K.retning(spill().leir, s, 'leiren') };
    const før = I.før || { marsj: nå.marsj, ute };
    // (Jonas r7 #14: «Framme. Posisjon ca. 150 m …» når laget bare flyttet seg til dekning eller gikk om bord) – «Framme» bare etter en marsj
    // på minst KORT_MARSJ meter, og ikke når laget gikk om bord. Claudes forslag: 300 m
    if (nå.marsj && (!før.marsj || !I.marsjFra)) I.marsjFra = [s.x, s.y];
    if (før.marsj && !nå.marsj) { const f0 = I.marsjFra; nå.kort = !!s.ombord || (!!f0 && Math.hypot(s.x - f0[0], s.y - f0[1]) < 300); I.marsjFra = null; }
    const tekster = K.meldinger(s, før, nå, I.sist, t); I.før = nå;
    for (const f of fiender) f.e.sett = { x: f.x, y: f.y, tid };   // det som meldes, står på kartet som «sist sett»
    // (11. des, Ingrid r9 #8: en tropp med feltradio kjørte flere km med kontakt og sto likevel som «sist meldt … 150 m vest for leiren»)
    // – med kontakt melder laget posisjonen hele tida (rapport kalles bare når laget har kontakt), så siste melding er siste punkt med kontakt
    I.meldt = { x: s.x, y: s.y, tid };
    for (const x of tekster) radio(s, x);
  }
  KROKER.sim.push(dt => {
    if (deg && !ENHETER.includes(deg)) deg = ENHETER.find(s => s.karakter) || deg;
    if (!aktiv()) return; const t = tid;
    akk += dt; kontaktAkk += dt;
    if (kontaktAkk >= 3) { kontaktAkk = 0; for (const s of ENHETER) if (s.side === 'blå' && !s.karakter && levende(s)) sjekkKontakt(s); }
    if (akk >= 1) { akk = 0;
      for (const s of ENHETER) if (s.side === 'blå' && !s.karakter && levende(s) && lagInfo(s).kontakt) rapport(s, t);
      const L = spill().leir, iLeiren = Math.hypot(deg.x - L.x, deg.y - L.y) <= R.nettbrett.ladeAvstand, ls = window.LeirSpill && LeirSpill.siste();
      K.batteri(T.nettbrett, 1, iLeiren, !!ls && ls.prod > 0);
      if (inne && !inneMedStrøm() && !T.mørkMeldt) { T.mørkMeldt = true; logg('Kontrollrommet er mørkt: ingen strøm.'); } else if (inneMedStrøm()) T.mørkMeldt = false;
      visStatus(); if (inne) visSkjerm(); skitten = true;
      if (Math.floor(t) % 5 === 0) lagre(); }
  });

  // ---------- (R2-løkka 26. nov) VARSEL VED MARSJORDREN: LAGET MISTER RADIOKONTAKTEN UNDERVEIS ----------
  // Kritikken: «Vaktlaget mistet radiokontakten på vei til en by 6,7 km unna, og jeg hørte ikke fra det på åtte timer» – ingenting sa fra
  // da ordren ble gitt. Nå sier loggen det når ruta går ut av radioens rekkevidde fra leiren (luftlinje; terrenget kan gjøre den kortere),
  // og hvor langt ut på marsjen det skjer. Bare for ordre spilleren gir (ikke stille ordre), og ikke for garnisoner i egne tettsteder.
  (KROKER.rute = KROKER.rute || []).push((s, v, r, X, Y, stille) => {
    if (stille || !aktiv() || !s || s.side !== 'blå' || s.karakter || !r || !r.sti || r.sti.length < 2) return null;
    const S = spill(), L = S && S.leir; if (!L) return null; const rm = K.rekkevidde(s.radio || 'hånd', mast());
    let gått = 0; for (let i = 1; i < r.sti.length; i++) { const [ax, ay] = r.sti[i - 1], [bx, by] = r.sti[i], d = Math.hypot(bx - ax, by - ay);
      if (Math.hypot(bx - L.x, by - L.y) > rm) { let lo = 0, hi = 1; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (Math.hypot(ax + (bx - ax) * m - L.x, ay + (by - ay) * m - L.y) > rm) hi = m; else lo = m; }
        const etter = gått + d * hi, felt = (s.radio || 'hånd') === 'felt', n = felt ? 'feltradioen' : 'håndradioen';
        const råd = !felt ? 'feltradio (Tropper → laget) eller en radiomast gir lengre rekkevidde' : 'en radiomast, eller et høyere nivå på masten, gir lengre rekkevidde';
        logg(`Merk: ${s.navn} mister radiokontakten etter ca. ${K.km(Math.max(100, Math.round(etter / 100) * 100))} av marsjen – ${n} når ${K.km(rm)} fra leiren (kortere bak åser). Ute av kontakt kan laget ikke få nye ordre; ${råd}.`);
        return null; }
      gått += d; }
    return null; });
  // «for 5 min siden», «for 2 t 10 min siden»
  const siden = m => { m = Math.max(0, Math.round(m)); return m < 1 ? 'nå nettopp' : m < 60 ? `for ${m} min siden` : `for ${Math.floor(m / 60)} t${m % 60 ? ' ' + (m % 60) + ' min' : ''} siden`; };
  // ---------- kartet: egne lag «sist meldt» ----------
  KROKER.tegn.push((g, vx0, vy1) => {
    if (!aktiv()) return;
    for (const s of ENHETER) { if (s.side !== 'blå' || s.karakter || !levende(s) || syn(s).live) continue; const I = lagInfo(s), p = I.meldt; if (!p) continue;
      const [x, y] = tilSkjerm(p.x, p.y, vx0, vy1); if (x < -40 || y < -40 || x > VW + 40 || y > VH + 40) continue;
      g.save(); g.globalAlpha = .75; g.fillStyle = sidefarge('blå', 'farge'); g.strokeStyle = '#e7dcc3'; g.setLineDash([3, 2]); g.lineWidth = 1.3;
      g.beginPath(); g.rect(x - 11, y - 8, 22, 16); g.fill(); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      g.font = 'italic 12px "Cormorant Garamond",serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(20,16,10,.85)';
      // (R2-løkka) lag med kontakt vises der de er; her står bare de uten kontakt – med hvor lenge siden de sist meldte seg
      const t = `${s.navn} · ${I.kontakt ? 'meldt' : 'ingen kontakt, sist meldt'} ${klokkeslett(p.tid)}` + (I.kontakt ? '' : ` (${siden(tid - p.tid)})`); const ty = window.Etikett ? Etikett.tekst(g, t, x, y - 13, -1) : y - 13; g.strokeText(t, x, ty); g.fillStyle = '#e7dcc3'; g.fillText(t, x, ty); g.restore(); }
    if (deg) { const [x, y] = tilSkjerm(deg.x, deg.y, vx0, vy1); g.save(); g.strokeStyle = '#f0d79a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 14, 0, 6.283); g.stroke(); g.restore(); }
  });

  // ---------- lagpanelet ----------
  KROKER.lagTekst.push(s => { if (!aktiv() || s.side !== 'blå') return null; if (s.karakter) return 'deg · ' + { kontrollrom: 'i kontrollrommet', nettbrett: `nettbrett ${(+T.nettbrett.batteri).toFixed(1).replace('.', ',')} t`, ute: 'ute' }[modus()];
    const I = lagInfo(s), gb = garnisonI(s); return `${K.RADIO[s.radio || 'hånd'].navn.toLowerCase()} ${K.km(K.rekkevidde(s.radio || 'hånd', mast()))} · ${gb && !(I.kontakt && !I.garnison) ? 'radiokontakt over radioen i ' + gb.e.navn : I.kontakt ? 'radiokontakt' : 'ingen radiokontakt: ' + hvorfor(s)}`; });
  KROKER.lagKnapper.push((s, H) => {
    if (!aktiv()) return;
    if (s.karakter) {
      const b = vedKontrollrom(); if (b) H.appendChild(knapp(inne ? 'Gå ut av kontrollrommet' : 'Gå inn i kontrollrommet', inne, () => (inne ? gåUt() : gåInn())));
      if (!T.nettbrett.har) H.appendChild(knapp(`Kjøp nettbrett (${Oppstart.kroner(R.nettbrett.pris)})`, false, () => { if (!OppstartSpill.betal(R.nettbrett.pris)) { logg('Ikke nok penger.'); return; } T.nettbrett = { har: true, batteri: R.nettbrett.timer }; lagre(); logg('Du har kjøpt et nettbrett: lagene med radiokontakt vises der de er, også når du er ute.'); visPanel(); visStatus(); }));
      return; }
    // (11. des, Jonas r3 #10) knappen er dempet når radioen ikke kan bringes ut (laget er uten kontakt og langt fra leiren)
    const radioStille = q => { const o = q.ombord; q.ombord = null; try { return kanOrdreStille(q); } finally { q.ombord = o; } };
    const radioFram = () => { const L0 = window.OppstartSpill && OppstartSpill.tilstand() && OppstartSpill.tilstand().leir; return (L0 && Math.hypot(s.x - L0.x, s.y - L0.y) <= 600) || radioStille(s); };
    if ((s.radio || 'hånd') === 'hånd') { const kb = H.appendChild(knapp(`Kjøp feltradio (${Oppstart.kroner(K.RADIO.felt.pris)})`, false, () => {
      // (Ingrid r2 #3) radioen må fram til laget: det må ha kontakt (så noen kan bringe den) eller stå innen 300 m fra leiren
      { const L = window.OppstartSpill && OppstartSpill.tilstand() && OppstartSpill.tilstand().leir, nær = L && Math.hypot(s.x - L.x, s.y - L.y) <= 600;
        // (Ingrid r7 #6: «Hentelag 2 har ikke radiokontakt» om et lag ved leiren med radiokontakt i panelet) – samme spørsmål som panelet,
        // uten bilen (et lag om bord får ellers «nei» fra troppene) og uten melding i loggen; ved leiren er 600 m
        if (!nær && !radioStille(s)) { logg(`${s.navn} har ikke radiokontakt, og ingen kan bringe radioen ut. Få laget hjem til leiren først.`); return; } }
      if (!OppstartSpill.betal(K.RADIO.felt.pris)) { logg('Ikke nok penger.'); return; } s.radio = 'felt'; T.radio[s.navn] = 'felt'; lagre(); kontaktAkk = 99;
      logg(`${s.navn} har fått feltradio: den når ${K.km(K.rekkevidde('felt', mast()))} nå. ${K.forklaring()}`); visPanel(); })); kb.title = K.forklaring(); kb.setAttribute('data-stortkjop', 'ja');
      if (!radioFram()) { kb.style.opacity = '.55'; kb.title = `${s.navn} har ikke radiokontakt, og ingen kan bringe radioen ut – få laget hjem til leiren først`; } }
  });

  // ---------- kontrollrom-skjermen ----------
  const css = document.createElement('style');
  css.textContent = `#kontrollrom{ position:fixed; inset:0; z-index:7; display:none; pointer-events:none; }
#kontrollrom.på{ display:block; }
#kontrollrom .glass{ position:absolute; inset:0; background:radial-gradient(ellipse at center, rgba(40,90,50,.06) 40%, rgba(5,12,6,.55) 100%),
  repeating-linear-gradient(0deg, rgba(0,0,0,.08) 0 1px, transparent 1px 3px); }
#kontrollrom .topp{ position:absolute; left:50%; transform:translateX(-50%); top:calc(var(--topp,58px) + 6px); pointer-events:auto; background:#0e130d; border:1px solid #3c5a35;
  color:#9fd88f; font:600 14px/1 ui-monospace,Menlo,Consolas,monospace; letter-spacing:.08em; padding:8px 12px; display:flex; gap:10px; align-items:center; }
#kontrollrom .topp button{ background:#1b2a18; border:1px solid #3c5a35; color:#c9f0bc; min-height:34px; padding:2px 10px; cursor:pointer; font:inherit; letter-spacing:0; }
#kontrollrom .side{ position:absolute; top:calc(var(--topp,58px) + 56px); bottom:calc(60px + env(safe-area-inset-bottom,0px)); width:min(300px, 40vw); pointer-events:auto;
  background:rgba(10,16,10,.9); border:1px solid #3c5a35; color:#a9e29a; font:13px/1.4 ui-monospace,Menlo,Consolas,monospace; display:flex; flex-direction:column; }
#kontrollrom .side h3{ margin:0; padding:8px 10px; border-bottom:1px solid #3c5a35; font-size:13px; letter-spacing:.12em; color:#c9f0bc; }
#kontrollrom .side .innhold{ overflow:auto; padding:6px 10px; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; touch-action:pan-y; }
#kontrollrom .venstre{ left:10px; } #kontrollrom .høyre{ right:64px; }
#kontrollrom .topp{ white-space:nowrap; max-width:calc(100vw - 20px); box-sizing:border-box; } #kontrollrom .topp span{ overflow:hidden; text-overflow:ellipsis; min-width:0; }
#kontrollrom .melding{ margin-bottom:6px; } #kontrollrom .melding b{ color:#e6f7c8; font-weight:600; } #kontrollrom .melding.leir{ color:#7fae73; }
#kontrollrom .feed{ display:flex; justify-content:space-between; align-items:center; gap:6px; padding:5px 0; border-bottom:1px solid #22341f; }
#kontrollrom .feed button{ background:#1b2a18; border:1px solid #3c5a35; color:#c9f0bc; min-height:34px; padding:2px 10px; cursor:pointer; font:inherit; }
#kontrollrom .feed button:disabled{ opacity:.4; cursor:default; }
#kontrollrom.mørk .glass{ background:rgba(2,3,2,.92); }
body.kort #kontrollrom .side{ width:min(250px, 30vw); bottom:calc(8px + env(safe-area-inset-bottom,0px)); } body.kort #kontrollrom .høyre{ right:calc(52px + env(safe-area-inset-right,0px)); }
body.kort #kontrollrom .venstre{ left:calc(8px + env(safe-area-inset-left,0px)); }
body.kort #kontrollrom .topp{ font-size:12px; letter-spacing:.03em; padding:5px 8px; gap:6px; } body.kort #kontrollrom .topp button{ min-height:28px; }
@media (max-width:700px){ #kontrollrom .side, body.kort #kontrollrom .side{ top:auto; height:34vh; width:calc(50vw - 15px); bottom:calc(60px + env(safe-area-inset-bottom,0px)); }
  body.kort #kontrollrom .høyre{ right:10px; } body.kort.ikontrollrom .ctl{ bottom:calc(34vh + 68px + env(safe-area-inset-bottom,0px)); } }`;
  document.head.appendChild(css);
  const el = (tag, eg = {}, ...barn) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(eg)) { if (k === 'klasse') e.className = v; else e.setAttribute(k, v); } e.append(...barn); return e; };
  const skjerm = el('div', { id: 'kontrollrom', 'aria-label': 'Kontrollrommet' }), glass = el('div', { klasse: 'glass' }), topp = el('div', { klasse: 'topp' });
  const venstre = el('div', { klasse: 'side venstre' }, el('h3', {}, 'RADIO'), el('div', { klasse: 'innhold' })), høyre = el('div', { klasse: 'side høyre' }, el('h3', {}, 'FEEDS'), el('div', { klasse: 'innhold' }));
  skjerm.append(glass, topp, venstre, høyre); document.body.appendChild(skjerm);
  const kNapp = el('button', { id: 'kontrollknapp', title: 'Kontrollrommet' }, 'Kontrollrom'); kNapp.hidden = true;
  document.querySelector('.knapper').insertBefore(kNapp, document.getElementById('meny'));
  kNapp.onclick = () => (inne ? gåUt() : gåInn());
  const st = el('div', {}, el('span', {}, 'du er'), ' ', el('b', { id: 'sHvor' }, '–')); st.hidden = true; document.querySelector('.stats').appendChild(st);
  function visStatus() {
    st.hidden = !aktiv(); document.body.classList.toggle('ikontrollrom', !st.hidden && inne); if (st.hidden) { kNapp.hidden = true; return; }
    const m = modus(); document.getElementById('sHvor').textContent = m === 'kontrollrom' ? 'i kontrollrommet' : m === 'nettbrett' ? `ute, nettbrett ${Math.round(T.nettbrett.batteri)} t` : inne ? 'i mørkt kontrollrom' : 'ute';
    kNapp.hidden = !vedKontrollrom() && !inne; kNapp.classList.toggle('på', inne);
  }
  // radio og feeds tegnes på nytt hvert spillminutt: behold plassen du har bladd til
  function visRadio() { const I = venstre.querySelector('.innhold'), rulle = I.scrollTop; I.innerHTML = '';
    // rekkevidden nå, og regelen bak (brukeren 12. nov: vis rekkevidden der radiokontakten forklares)
    I.appendChild(el('div', { klasse: 'melding leir rekkevidde', title: K.forklaring() }, radioStatus() + '.'));
    for (const m of radiolog.slice(0, 40)) I.appendChild(el('div', { klasse: 'melding' + (m.leir ? ' leir' : '') }, `${klokkeslett(m.tid)} `, el('b', {}, m.fra), `: ${m.tekst}`));
    if (!radiolog.length) I.appendChild(el('div', {}, 'Ingen meldinger ennå.')); I.scrollTop = rulle; }
  function visFeeds() { const I = høyre.querySelector('.innhold'), rulle = I.scrollTop; I.innerHTML = '';
    for (const s of ENHETER) { if (s.side !== 'blå' || !levende(s)) continue; const k = s.karakter || lagInfo(s).kontakt;
      const b = el('button', {}, feed === s ? 'Lukk' : 'Se'); b.disabled = !k; b.onclick = () => (feed === s ? lukkFeed() : åpneFeed(s));
      I.appendChild(el('div', { klasse: 'feed' }, el('span', {}, `${s.navn}${k ? '' : ' (ingen kontakt)'}`), b)); } I.scrollTop = rulle; }
  function visSkjerm() {
    const mørk = inne && !inneMedStrøm(); skjerm.classList.toggle('mørk', mørk); topp.innerHTML = '';
    topp.append(el('span', {}, mørk ? 'KONTROLLROM · INGEN STRØM' : `KONTROLLROM · ${spill().fraksjon.navn.toUpperCase()}${feed ? ' · FEED: ' + feed.navn.toUpperCase() : ''}`));
    if (feed) { const b = el('button', {}, 'Tilbake til kartet'); b.onclick = lukkFeed; topp.appendChild(b); }
    const ut = el('button', {}, 'Gå ut'); ut.onclick = gåUt; topp.appendChild(ut);
    venstre.style.display = høyre.style.display = mørk ? 'none' : ''; if (!mørk) { visRadio(); visFeeds(); }
  }
  function gåInn() {
    const b = vedKontrollrom(); if (!b) { logg(hvorforIkke()); return false; }
    inne = true; deg.x = b.x; deg.y = b.y; deg.sti = null; skjerm.classList.add('på'); visSkjerm(); visStatus(); lagre(); kontaktAkk = 99; skitten = true;
    if (!harStrøm(b)) logg('Kontrollrommet har ikke strøm: skjermene er mørke.'); return true;
  }
  function gåUt() { if (feed) lukkFeed(); inne = false; skjerm.classList.remove('på'); visStatus(); lagre(); skitten = true; }
  // Feed: 3D-bildet der laget står (førsteperson ved laget)
  async function åpneFeed(s) {
    feed = s; visSkjerm(); kam.x = s.x; kam.y = s.y; kam.m = 300 / (VH * 1.1);
    if (!på3d) await slå3d(true); else await nytt3dUtsnitt(s.x, s.y, utsnittS(300));
    if (feed !== s || !window.Gange) return; valgt = s; if (R3.fot) Gange.stopp(); Gange.start(); visSkjerm();
  }
  function lukkFeed() { feed = null; if (window.Gange && typeof R3 !== 'undefined' && R3 && R3.fot) Gange.stopp(); if (på3d) slå3d(false); visSkjerm(); }
  // går du selv (førsteperson) med deg selv valgt, flytter figuren din seg med deg
  KROKER.ramme3d.push(R3x => { if (!aktiv() || feed || !R3x.fot || valgt !== deg || !R3x.ut) return; deg.x = R3x.ut.cx + R3x.bane.x; deg.y = R3x.ut.cy + R3x.bane.y; });

  // ---------- start ----------
  function start() {
    const S = spill(); if (!S) return;
    T = les() || {}; T.nettbrett = T.nettbrett || { har: false, batteri: 0 }; T.radio = T.radio || {};
    deg = ENHETER.find(s => s.karakter);
    if (!deg) { const p = T.karakter || { x: S.leir.x + 12, y: S.leir.y - 12 };
      deg = nyttLag(S.karakter.navn + ' (deg)', p.x, p.y, 'blå'); deg.menn = deg.menn.slice(0, 1); deg.menn[0].navn = S.karakter.navn; deg.karakter = true; ENHETER.push(deg); }
    for (const s of ENHETER) if (s.side === 'blå' && T.radio[s.navn]) s.radio = T.radio[s.navn];
    inne = !!T.inne && !!vedKontrollrom(); skjerm.classList.toggle('på', inne); if (inne) visSkjerm();
    kontaktAkk = 99; visStatus(); skitten = true;
  }
  window.addEventListener('riksbrudd-spill', () => setTimeout(start, 0));
  window.KontrollromSpill = { girRadio: (s, t) => { s.radio = t; T.radio[s.navn] = t; lagre(); }, start, gåInn, gåUt, åpneFeed, lukkFeed, modus, deg: () => deg, info: lagInfo, radiolog: () => radiolog, sjekkKontakt, rapport, mast, radioStatus, hvorfor, kanNå, garnisonI, på: () => aktiv(),
    // (runde 12) hvor langt ordrene når fram for et lag (radioen laget har nå, eller r = 'felt'/'hånd'): meter fra leiren, uten terrenget
    rekkevidde: (s, r) => K.rekkevidde(r || (s && s.radio) || 'hånd', mast()),
    av: v => { av = v !== false; skitten = true; }, lagre, NØKKEL };
})();
