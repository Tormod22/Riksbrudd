/* Riksbrudd – STRATEGIEN: regler uten DOM (Node: require('./strategi'); nettleser: globalThis.Strategi).
 * (17. nov, brukeren: «vi må få frem strategielementet mye bedre».) Spillet hadde alt som trengs – tettsteder som tas med lag,
 * to motstandere som brer seg, olje og forsterkninger fra det du holder – men ingenting viste krigen som helhet eller sa hva du skulle
 * oppnå. Her er reglene for det: OMRÅDET krigen står om (tettstedene innen 45 km fra leiren, og alltid minst de åtte nærmeste), STILLINGEN (hvor stor del av folket hver
 * side holder), SEIER (60 % av folket i området), FRONTENE (der to siders tettsteder ligger inntil hverandre), forslag til NESTE TREKK
 * og TRUSLENE mot det du holder. Alle tallene er Claudes forslag.
 */
(function (rot) {
  'use strict';
  const REGLER = {
    radius: 45000,      // meter fra leiren: tettstedene innenfor er området krigen står om
    minst: 8,           // … men alltid minst så mange tettsteder (de nærmeste), så området ikke blir tomt i fjellet
    maksRadius: 150000, // og aldri lenger unna enn dette
    minSeier: 3,        // færre tettsteder enn dette i området: ingen seier (det er ingenting å kjempe om)
    seier: .6,          // andel av folket i området som gir seier
    fare: .45,          // en motstander over dette varsles
    front: 20000,       // to tettsteder med ulik eier nærmere enn dette har en front mellom seg
    trussel: 6000,      // fiendtlig lag nærmere et eget tettsted enn dette er en trussel
    marsj: 30000,       // lengste marsj i én ordre (som MARSJ_MAKS i kartet)
    // (19. nov, kritikken: «Ravnsund har overtaket – 69 %» kom kl. 14 dag 1) ingen vinner før det har gått så mange spillminutter
    // (3 døgn – motstanderne samler seg de første 2,5, se Fraksjoner.REGLER.regionFred). Claudes forslag.
    tidligst: 3 * 1440,
    // (15. des, gjennomspilling: «Ravnsund har vunnet på makt» dag 4 kl. 17 – de tok Sauda fra Mosevakt, og Sauda alene er nesten
    // halve folketallet i området; spilleren hadde nettopp tatt sitt første tettsted) en MOTSTANDER kåres ikke til vinner før det har
    // gått så mange spillminutter (9 døgn = fra dag 10). Varselet «holder nå 45 %» kommer som før. Claudes forslag.
    tidligstRival: 9 * 1440,
    // (R1-løkka 26. nov, kritikken: «forslag nr. 1 er Otta – rett etter at fire mann ble utslettet der») et sted der et eget lag nylig ble
    // slått ut (innen «radius» meter, de siste «tid» spillminuttene), trekkes ned («faktor» på poengene) og står etter de andre. Claudes forslag.
    tap: { radius: 3000, tid: 1440, faktor: .2 },
    // (R2-løkka 26. nov) et sted der det kjente forsvaret er minst like stort som alle lagene dere kan sende: poengene ganges med dette
    // (Claudes forslag)
    sterk: .15,
    // (ut8-kr-krig) marsjruta går gjennom fiendtlige tettsteder uten god omveg: poengene ganges med dette (Claudes forslag)
    rute: .3,
  };
  // inntaket etter størrelsen (spill/garnison.js): mann som trengs for full fart og minst
  const GN = typeof module !== 'undefined' && module.exports ? require('./garnison') : null, G = () => GN || rot.Garnison;
  const mannFor = folk => (G() && G().mannFor ? G().mannFor(folk) : 0), minstFor = folk => (G() && G().minstFor ? G().minstFor(folk) : 0);
  // friske mann i et lag (sårede teller ½); egne-lista kan ha lag: { menn } eller mann: tall
  const mennI = q => (q && q.lag && Array.isArray(q.lag.menn) ? q.lag.menn.reduce((v, m) => v + (m.hp >= 1 ? 1 : m.hp > 0 ? .5 : 0), 0) : q && Number.isFinite(q.mann) ? q.mann : 12);
  const avst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // Området: tettstedene [{ id, navn, x, y, folk }] innen radius fra leiren – og er det færre enn R.minst, de nærmeste opp til
  // R.minst (høyst R.maksRadius unna). Størst først. Lista får .radius = hvor langt ut området rekker.
  function område(leir, byer, R = REGLER) {
    const alle = (byer || []).map(b => ({ b, d: avst(b, leir) })).filter(q => q.d <= R.maksRadius).sort((a, c) => a.d - c.d);
    let n = alle.filter(q => q.d <= R.radius).length; if (n < R.minst) n = Math.min(R.minst, alle.length);
    const med = alle.slice(0, n), ut = med.map(q => q.b).sort((a, c) => c.folk - a.folk);
    ut.radius = Math.max(R.radius, med.length ? med[med.length - 1].d * 1.08 : 0); return ut;
  }
  // Stillingen: eierAv(id) gir siden som holder tettstedet (eller null). Gir { folk, byer, sider: { side: { byer, folk, andel } }, nøytral }.
  // (Ø3 byene på laget, kapittel 3.3) avtaleAv(id) -> { side, vekt } | null for tettsteder som IKKE er eid: en handelspartner teller med
  // vekt ½ for siden (resten er nøytralt), og telles i sider[side].partnere. Medlemmer er eid (eier), så de teller fullt som før. Uten
  // avtaleAv brukes api.avtaler (settes av spill/byavtale-visning.js), ellers er stillingen som før.
  function stilling(byer, eierAv, sider = ['blå', 'rød', 'grønn'], avtaleAv) {
    const ut = { folk: 0, byer: byer.length, sider: {}, nøytral: { byer: 0, folk: 0, andel: 0 } }; for (const s of sider) ut.sider[s] = { byer: 0, folk: 0, andel: 0, partnere: 0 };
    const av = avtaleAv || api.avtaler;
    for (const b of byer) { ut.folk += b.folk; const e = eierAv(b.id), m = e && ut.sider[e] ? ut.sider[e] : ut.nøytral;
      const a = !e && av ? av(b.id) : null, p = a && ut.sider[a.side] && a.vekt > 0 ? ut.sider[a.side] : null;
      if (p) { const v = Math.min(1, a.vekt); p.folk += b.folk * v; p.partnere++; m.byer++; m.folk += b.folk * (1 - v); continue; }
      m.byer++; m.folk += b.folk; }
    for (const m of [...Object.values(ut.sider), ut.nøytral]) m.andel = ut.folk ? m.folk / ut.folk : 0;
    return ut;
  }
  // Utfallet: { vinner, side } når en side holder nok, ellers null. leder: siden med størst andel.
  // tid (spillminutter, valgfri): før R.tidligst er det ingen vinner (fra: når en vinner tidligst kan kåres)
  function utfall(st, R = REGLER, tid) {
    let leder = null; for (const [s, m] of Object.entries(st.sider)) if (!leder || m.andel > st.sider[leder].andel) leder = s;
    const forTidlig = Number.isFinite(tid) && tid < (R.tidligst || 0), rivalTidlig = Number.isFinite(tid) && leder !== 'blå' && tid < (R.tidligstRival || 0);
    const vinner = leder && !forTidlig && !rivalTidlig && st.byer >= R.minSeier && st.sider[leder].andel >= R.seier ? leder : null;
    return { vinner, leder, forTidlig, fra: R.tidligst || 0, // (15. des) før R.tidligst varsles det heller ikke om at en motstander nærmer seg seier: startstillingen (en motstander som holder
    // den største byen fra første minutt) ga «holder nå 45 % – de vinner ved 60 %» kl. 06:00 den første dagen
    fare: forTidlig ? [] : Object.entries(st.sider).filter(([s, m]) => s !== 'blå' && st.byer >= R.minSeier && m.andel >= R.fare && (m.andel < R.seier || rivalTidlig)).map(([s]) => s) };
  }
  // Hvor langt et tettsted «rår»: brukes til å farge kartet rundt det.
  const rekkevidde = folk => Math.min(9000, 1800 + 45 * Math.sqrt(Math.max(0, folk)));
  // Frontene: for hvert tettsted med eier, det nærmeste tettstedet med en annen eier innen REGLER.front. Hvert par én gang.
  function fronter(byer, eierAv, R = REGLER) {
    const ut = [], sett = new Set(), med = byer.map(b => ({ b, e: eierAv(b.id) })).filter(q => q.e);
    for (const a of med) { let best = null, bd = R.front; for (const c of med) if (c.e !== a.e) { const d = avst(a.b, c.b); if (d < bd) { bd = d; best = c; } }
      if (!best) continue; const k = a.b.id < best.b.id ? a.b.id + '|' + best.b.id : best.b.id + '|' + a.b.id; if (sett.has(k)) continue; sett.add(k);
      ut.push({ a: a.b, b: best.b, sider: [a.e, best.e], km: bd / 1000, egen: a.e === 'blå' || best.e === 'blå' }); }
    return ut.sort((x, y) => x.km - y.km);
  }
  // Neste trekk for siden: tettstedene den ikke holder, best først. egne: [{ x, y, navn?, ledig?, lag: { menn } }] (lagene som kan sendes),
  // fiender: [{ x, y, styrke }] (de du vet om). Gir [{ by, eier, km, lag, forsvar, innen, poeng, grunn, mann, minst, har, nok, flere }].
  // Poeng: mye folk, kort veg, nøytralt framfor forsvart, og et forsvart tettsted teller mindre jo sterkere forsvaret er.
  // (19. nov, kritikken: «krigskartet foreslår å sende 3 mann for å ta Stavanger/Sandnes») mann/minst: hva tettstedet krever
  // (spill/garnison.js); har: mann i lagene innen marsjavstand; nok: har ≥ minst; flere: lagene (nærmeste først) som til sammen når
  // «mann» – eller alle innen marsjavstand. Et tettsted dere ikke har mann nok til, teller en firedel; ett som trenger flere lag, litt mindre.
  // tap (valgfri): { liste: [{ x, y, tid, navn }], nå } – der egne lag nylig ble slått ut (se REGLER.tap)
  function nyligTapt(b, tap, R = REGLER) { if (!tap || !tap.liste || !R.tap) return null; let best = null;
    for (const q of tap.liste) { if (!q || !Number.isFinite(q.x) || tap.nå - q.tid > R.tap.tid || tap.nå < q.tid - 1) continue; if (avst(q, b) > R.tap.radius) continue; if (!best || q.tid > best.tid) best = q; }
    return best; }
  // (R2-løkka 26. nov, kritikken: «Krig → Neste trekk foreslår Løten – Mosevakts hovedsete med 35 mann – som nr. 1») forsvarAv (valgfri):
  // b -> mann i det kjente forsvaret (bygdevern, fiender sett, anslått garnison). Er forsvaret minst like stort som det dere kan sende
  // (har), regnes stedet som «for sterkt»: det står etter stedene dere kan ta, og poengene ganges med REGLER.sterk (Claudes forslag .15).
  // (ut8-kr-krig, Ingrid 28. nov: «forslag nummer 1 var en felle» – marsjen dit gikk gjennom Lillehammer og Vingnes) ruteAv(b, lag) (valgfri)
  // gir forsvaret på marsjruta { mann, navn, tekst } når den går gjennom fiendtlige tettsteder uten god omveg, ellers null. Slike forslag
  // står etter dem med trygg rute (rang), poengene ganges med R.rute, og forsvaret på ruta regnes med i «for sterkt».
  function trekk(side, byer, eierAv, egne, fiender, R = REGLER, tap = null, forsvarAv = null, ruteAv = null) {
    const ut = [];
    for (const b of byer) { const e = eierAv(b.id); if (e === side) continue;
      let lag = null, km = Infinity; for (const s of egne || []) { const d = avst(s, b) / 1000; if (d < km) { km = d; lag = s; } }
      const forsvar = (fiender || []).filter(f => avst(f, b) <= 2500).reduce((a, f) => a + (f.styrke || 0), 0);
      const mann = mannFor(b.folk), minst = minstFor(b.folk), nære = (egne || []).filter(s => avst(s, b) <= R.marsj).sort((p, q) => avst(p, b) - avst(q, b));
      // (R2-løkka) det kjente forsvaret: lagene som sendes sammen, skal også være flere enn det (anbefalt), ikke bare nå inntakets krav
      let kjent = 0; if (forsvarAv) { try { kjent = Math.max(0, Math.round(+forsvarAv(b) || 0)); } catch (x) { kjent = 0; } }
      const anb = anbefalt(minst, kjent), mål = Math.max(mann, anb);
      const flere = []; let har = 0; for (const s of nære) { if (mål && har >= mål) break; flere.push(s); har += mennI(s); }
      const nok = !minst || har >= minst, ettLag = !anb || (lag && mennI(lag) >= anb);
      const poeng = Math.sqrt(1 + b.folk) / (4 + (km === Infinity ? 60 : km)) * (e ? .8 : 1.15) / (1 + forsvar / 8) * (nok ? 1 : har * 3 >= minst ? .25 : .04) * (ettLag ? 1 : .7);   // (Ingrid r2 #9) en storby dere ikke er i nærheten av å klare, havner langt bak
      const grunn = forsvar > 0 ? 'forsvart' : e ? 'fiendens, uten kjent forsvar' : 'nøytralt', tapt = nyligTapt(b, tap, R);
      // alle lagene innen marsjavstand (ikke bare dem som trengs for full fart) mot det kjente forsvaret
      let rute = null; if (ruteAv && lag) { try { rute = ruteAv(b, lag) || null; } catch (x) { rute = null; } }
      const rm = rute ? Math.max(0, +rute.mann || 0) : 0, alle = Math.floor(nære.reduce((a, s) => a + mennI(s), 0)), sterk = (kjent + rm) > 0 && Math.max(kjent, rm) >= alle;
      ut.push({ by: b, eier: e, km, lag, forsvar, kjent, sterk, anbefalt: anb, innen: km * 1000 <= R.marsj, poeng: poeng * (tapt ? R.tap.faktor : 1) * (sterk ? R.sterk : 1) * (rute ? (R.rute || .3) : 1), grunn, mann, minst, har: Math.floor(har), nok, ettLag, tapt, rute, flere: nok && !ettLag ? flere : lag ? [lag] : [] }); }
    // det dere har mann nok til, står først (en storby dere ikke kan ta ennå, kommer etter); steder der dere nylig tapte et lag, etter
    // de andre dere har mann nok til; steder der forsvaret er for sterkt for det dere har, regnes som steder dere ikke har mann nok til
    // (ut8-kr-krig) en farlig marsjrute teller som et tap: forslaget står etter de trygge
    const rang = t => (t.nok && !t.sterk ? 2 : 0) + (t.tapt || t.rute ? 0 : 1);
    return ut.sort((a, b) => rang(b) - rang(a) || b.poeng - a.poeng);
  }
  // (R2-løkka 26. nov, kritikken: radioen sa «send flere enn 7 mann», loggen «det trengs minst 9») ETT tall for hvor mange mann et sted
  // krever: minst det inntaket krever (Garnison.minstFor), og flere enn det kjente forsvaret (bygdevern og fiender). minst og forsvar i mann.
  const anbefalt = (minst, forsvar) => Math.max(Math.round(minst || 0), forsvar > 0 ? Math.round(forsvar) + 1 : 0);
  // «Her ble Speidertropp 1 slått ut for 2 t siden» (tom tekst uten tap)
  const tapTekst = (t, nå) => { if (!t || !t.tapt) return ''; const m = Math.max(0, Math.round(nå - t.tapt.tid)); return `${t.tapt.navn || 'Et lag'} ble slått ut her for ${m >= 60 ? Math.floor(m / 60) + ' t' : m + ' min'} siden – vurder et sterkere lag`; };
  // teksten om hva et trekk krever: «trenger minst 35 mann (69 for full fart) – dere har 12»
  // (runde 13, kritiker G/H: «trenger 5 mann» i Krig, men «det trengs minst 3 mann, dere har 1» i loggen – to tall for det samme.) Nå står
  // det ene tallet som avgjør om stedet kan tas (minst – under det står inntaket stille) først, og tallet for full fart i parentes.
  // (11. des, kritikken: Sviland sto med både «minst 2 mann (4 for full fart)» og «send minst 6 mann») er stedet forsvart av flere enn
  // inntaket krever, står forsvaret i det samme tallet
  const kravTekst = t => { const f = Math.round(t.forsvar || 0), a = anbefalt(t.minst, f);
    if (f > 0 && a > (t.minst || 0)) return `trenger minst ${a} mann (forsvart av ca. ${f})` + (t.har != null && t.har < a ? ` – dere har ${t.har}` : '');
    return !t.minst ? '' : `trenger minst ${t.minst} mann` + (t.minst < t.mann ? ` (${t.mann} for full fart)` : '') + (t.nok ? '' : ` – dere har ${t.har}`); };
  // mennene i lagene som sendes, mot kravet: { har, minst, mann, nok (≥ minst), full (≥ mann), tekst } – «4 av 5 for full fart: tar stedet saktere»
  // (runde 14, kritiker I: «4 av 7 for full fart – tar stedet, men saktere» om en by som 36 mann forsvarte) forsvar = kjent forsvar i mann
  // (bygdevern, fiender sett eller anslått). Er forsvaret minst like stort som laget, står det «for svakt» og aldri «tar stedet».
  function kravFor(t, lagListe, forsvar = 0) { const har = Math.floor((lagListe || []).reduce((a, s) => a + mennI({ lag: s }), 0)), minst = t.minst || 0, mann = t.mann || 0;
    const nok = !minst || har >= minst, full = !mann || har >= mann, f = Math.round(forsvar || 0), svak = f > 0 && f >= har;
    const tekst = !minst && !svak ? '' : !nok ? `For få: ${har} av ${minst} – tar ikke stedet (det trengs minst ${minst} mann)`
      : svak ? `For svakt: ${har} mann mot et forsvar på ca. ${f} – laget tar ikke stedet` : !full ? (f > 0 ? `${har} av ${mann} for full fart, og stedet er forsvart (ca. ${f} mann) – det må slås først` : `${har} av ${mann} for full fart – tar stedet, men saktere`) : '';
    return { har, minst, mann, nok, full, svak, forsvar: f, tekst }; }
  // Truslene mot det siden holder: tettsteder uten garnison, og tettsteder med en fiende i nærheten. garnison(id) = antall egne lag der.
  function trusler(side, byer, eierAv, garnison, fiender, R = REGLER) {
    const ut = [];
    for (const b of byer) { if (eierAv(b.id) !== side) continue; const g = garnison(b.id) || 0;
      let nær = null, nd = R.trussel; for (const f of fiender || []) { const d = avst(f, b); if (d < nd) { nd = d; nær = f; } }
      if (!nær && g > 0) continue;
      ut.push({ by: b, garnison: g, fiende: nær, km: nær ? nd / 1000 : null, alvor: (nær ? 2 : 0) + (g ? 0 : 1) + b.folk / 1e5 }); }
    return ut.sort((a, b) => b.alvor - a.alvor);
  }
  // (19. nov) en side som holder noe, står ikke med «0 %»: under en halv prosent er «under 1»
  const prosent = a => (a > 0 && a < .005 ? 'under 1' : Math.round(a * 100));
  // entall/flertall: «1 tettsted», «2 tettsteder»
  const tettsteder = n => `${n} tettsted${n === 1 ? '' : 'er'}`;
  const api = { avtaler: null, REGLER, anbefalt, område, stilling, utfall, rekkevidde, fronter, trekk, nyligTapt, tapTekst, trusler, prosent, kravTekst, kravFor, tettsteder };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else rot.Strategi = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
