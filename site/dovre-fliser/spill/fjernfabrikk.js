/* FABRIKKER LENGER UNNA (ut11-fabrikk2, 28. nov): regler uten DOM. Node: require('./fjernfabrikk'); nettleser: globalThis.Fjernfabrikk
 * (lastes rett etter fabrikkbygg.js). Visningen: spill/fabrikkbygg-visning.js (raden i plantegningen, fanen Produksjon, kartet).
 * Brukeren: «rett punktene som ikke er løst» – et industribygg mer enn 1,5 km fra leiren skal også kunne bli fabrikk:
 *  (a) STASJONERTE FOLK: folk bor ved fabrikken (en utpost, spill/utpost.js) og går ikke fram og tilbake. Bare de driver maskinene der.
 *  (b) EGEN STRØM: et aggregat og en dieseltank ved fabrikken (samme bygg og regler som i leiren, Leir.steg på fabrikkens egen «leir»),
 *      eller en kabel til strømnettet så lenge nettet virker (Leir.nettKW).
 *  (c) FRAKT: varene fra maskinene samles i fabrikkens eget lager, og råvaren og dieselen må fram. En lastebil fra leiren (eller de
 *      stasjonerte folkene som bærere) kjører fram og tilbake: varer til leiren, råvare og diesel til fabrikken.
 *  Fiender nær fabrikken skader maskinene som i leiren, og røvere kan ta varer fra et lager uten vakt (bare i et ekte spill).
 *
 * Fabrikken (F) er et vanlig objekt som lagres med fabrikkbygget («riksbrudd-fabrikkbygg», hus[nr].fjern):
 *  { v: 1, d (meter fra leiren), L (fabrikkens egen leir: bygg = maskinene + aggregat/dieseltank, lager, drivstoff), P (tellingene fra
 *    Produksjon), utpost (id), nett (koblet til strømnettet), frakt (null eller { med, fase: 'til' | 'fra', igjen (spillminutter), last }) }.
 * ALLE TALL ER CLAUDES FORSLAG (REGLER).
 */
(function (rot) {
  'use strict';
  const hent = n => { try { return require(n); } catch (e) { return null; } };
  const NODE = typeof module !== 'undefined' && module.exports;
  const LB = () => rot.Leir || (NODE ? hent('./leir.js') : null);
  const PR = () => rot.Produksjon || (NODE ? hent('./produksjon.js') : null);

  // ---------- REGLER (Claudes forslag) ----------
  const REGLER = {
    // lenger enn Fabrikkbygg.REGLER.maksAvstand (1,5 km) og høyst så langt fra leiren (m)
    maks: (rot.Fabrikkbygg && rot.Fabrikkbygg.REGLER.fjernMaks) || 15000,
    // kabel til strømnettet (kr) – gir strøm bare så lenge nettet virker
    nett: { pris: 400000 },
    // istandsettingen gjøres av de stasjonerte folkene: ett arbeidslag (1 arbeidsminutt per spillminutt), litt raskere med tre eller flere
    lag: { én: 1, mange: 1.5, mangeFra: 3 },
    // frakt: lastebil (m³ per tur, liter diesel i tillegg, fart m/s i snitt med lasting langs vegen, minutter å laste i hver ende)
    // eller bærere (de stasjonerte folkene: m³ og liter per person, gangfart, høyst så mange bærere)
    bil: { m3: 20, liter: 2000, fart: 9, laste: 20 },
    // (bærerne er høyst halvparten av de stasjonerte, så noen blir igjen ved maskinene)
    bærer: { m3: .25, liter: 20, fart: 1.1, laste: 5, maks: 4 },
    // en tur går når så mye varer venter (m³), når råvaren holder kortere enn råTimer, eller dieselen er under dieselAndel av tanken
    start: 3, råTimer: 6, dieselAndel: .4,
    // fiender innen fare meter skader maskinene (som i leiren: 8 % per spilltime per lag)
    fare: 120, skade: .08,
    // røvere (bare i et ekte spill): sjanse per døgn når over varer m³ ligger der; tar tap av varene og skader en maskin. Med minst vakt
    // stasjonerte folk er sjansen en firedel.
    røvere: { perDøgn: .1, varer: 4, tap: .35, skade: .2, vakt: 3 },
  };

  // ---------- en ny fabrikk ----------
  // o = { d (meter fra leiren), maskiner: [bygg fra Fabrikkbygg.lagBygg] }
  function ny(o) {
    const Lb = LB(), L = Lb ? Lb.ny() : { versjon: 2, bygg: [], neste: 1, nesteJobb: 1, drivstoff: 0, lager: {}, plan: [], nestePlan: 1 };
    L.bygg = (o.maskiner || []).map(b => Object.assign({}, b)); L.neste = Math.max(1, ...L.bygg.map(b => b.id + 1));
    const P = PR() ? PR().ny() : { laget: {}, brukt: {}, sto: {}, gikk: 0 };
    return { v: 1, d: Math.round(o.d || 0), L, P, utpost: o.utpost || null, nett: false, frakt: null };
  }
  function fraJSON(o) {
    if (!o || o.v !== 1 || !o.L || !Array.isArray(o.L.bygg)) return null;
    const P = PR(), Lb = LB(), L = Lb && Lb.fraJSON ? Lb.fraJSON(o.L) : o.L;
    // Leir.fraJSON kjenner bare leirens egne felt – maskinene (fb_*) står i BYGG, så de beholdes
    return { v: 1, d: +o.d || 0, L: L && Array.isArray(L.bygg) ? L : o.L, P: P && P.fraJSON ? P.fraJSON(o.P) : o.P || {}, utpost: Number.isFinite(o.utpost) ? o.utpost : null, nett: !!o.nett,
      frakt: o.frakt && Number.isFinite(o.frakt.igjen) && (o.frakt.fase === 'til' || o.frakt.fase === 'fra') ? { med: o.frakt.med === 'bil' ? 'bil' : 'bærere', fase: o.frakt.fase, igjen: o.frakt.igjen, last: Object.assign({}, o.frakt.last || {}), folk: +o.frakt.folk || 0 } : null };
  }
  const tilJSON = F => ({ v: 1, d: F.d, L: F.L, P: { versjon: 1, laget: F.P.laget, brukt: F.P.brukt, sto: F.P.sto, gikk: F.P.gikk }, utpost: F.utpost, nett: F.nett, frakt: F.frakt });

  // ---------- hjelpere ----------
  const maskiner = F => F.L.bygg.filter(b => { const B = LB() && LB().BYGG[b.type]; return !!(B && B.fabrikkbygg); });
  // alle maskinene som går med Produksjon-reglene (fabrikkens egne + en fyrkjele)
  const alleMaskiner = F => F.L.bygg.filter(b => { const B = LB() && LB().BYGG[b.type]; return !!(B && (B.fabrikkbygg || b.type === 'fyrkjele')); });
  const harStrøm = F => F.L.bygg.some(b => (b.type === 'aggregat' || b.type === 'fyrkjele') && LB().ferdig(b)) || F.nett;
  const harAggregat = F => F.L.bygg.some(b => b.type === 'aggregat');
  const tank = F => (LB() && LB().kapasitet ? LB().kapasitet(F.L) : 0);
  const regel = b => { const P = PR(); return P ? P.REGLER.maskiner[b.type] || P.REGLER.maskiner[(LB().BYGG[b.type] || {}).maskinType] : null; };
  // varene maskinene lager (det som skal til leiren) og råvarene de bruker (første oppskrift)
  function varer(F) { const ut = new Set(), inn = {}; for (const b of alleMaskiner(F)) { const M = regel(b); if (!M) continue; for (const v of Object.keys(M.ut || {})) ut.add(v);
    const r = (M.inn || [])[0]; if (r) for (const [v, m] of Object.entries(r)) inn[v] = (inn[v] || 0) + m; } for (const v of Object.keys(inn)) ut.delete(v); return { ut: [...ut], inn }; }
  const sum = o => Object.values(o).reduce((s, v) => s + (v || 0), 0);
  // arbeidslaget av stasjonerte folk (bærerne på tur er borte)
  const arbeidere = (F, ctx) => Math.max(0, ((ctx && ctx.folk && ctx.folk.arbeider) || 0) - (F.frakt && F.frakt.med === 'bærere' ? F.frakt.folk || 0 : 0));

  // det som kan bygges ved fabrikken: aggregat og dieseltank, eller en fyrkjele som brenner flisen fra saga (30 kW, 1 folk – ingen diesel)
  const KAN_KJØPE = ['aggregat', 'drivstofftank', 'fyrkjele'];
  // Kjøp av strøm ved fabrikken: et aggregat eller en dieseltank (byggene fra Leir.BYGG, samme pris; de stasjonerte folkene setter dem opp)
  // Gir { bygg, pris } eller { feil }
  function kjøp(F, type, x, y) {
    const Lb = LB(); if (!KAN_KJØPE.includes(type)) return { feil: 'Kan ikke bygges ved fabrikken.' };
    if (F.L.bygg.some(b => b.type === type)) return { feil: `Fabrikken har alt ${type === 'aggregat' ? 'et aggregat' : type === 'fyrkjele' ? 'en fyrkjele' : 'en dieseltank'}.` };
    const B = Lb.BYGG[type], id = F.L.neste++, b = { id, type, x: x || 0, y: y || 0, ret: 0, igjen: B.tid * 60, totalt: B.tid * 60, hp: 1, nivå: 1, pris: B.pris };
    F.L.bygg.push(b); return { bygg: b, pris: B.pris };
  }
  const nettPris = () => REGLER.nett.pris;

  // ---------- frakten ----------
  // trengs en tur nå? camp = leirens L (lageret og dieselen). Gir { trengs, grunn: 'varer' | 'råvare' | 'diesel' | null, varer, råMangel, diesel }
  function behov(F, camp) {
    const V = varer(F), varerHer = V.ut.reduce((s, v) => s + (F.L.lager[v] || 0), 0);
    let råMangel = 0; for (const [v, m] of Object.entries(V.inn)) { const vil = m * REGLER.råTimer, har = F.L.lager[v] || 0; if (har < vil * .5 && camp && (camp.lager[v] || 0) > .5) råMangel += vil - har; }
    const T = tank(F), diesel = harAggregat(F) && T > 0 && F.L.drivstoff < T * REGLER.dieselAndel && camp && camp.drivstoff > 50 ? T - F.L.drivstoff : 0;
    const grunn = varerHer >= REGLER.start ? 'varer' : råMangel > 0 ? 'råvare' : diesel > 0 ? 'diesel' : null;
    return { trengs: !!grunn, grunn, varer: varerHer, råMangel, diesel };
  }
  // minutter én vei
  const vei = (F, med) => { const R = med === 'bil' ? REGLER.bil : REGLER.bærer; return F.d / R.fart / 60 + R.laste; };
  // kapasiteten på turen (m³ og liter)
  const kap = (med, n) => (med === 'bil' ? { m3: REGLER.bil.m3 * n, liter: REGLER.bil.liter * n } : { m3: REGLER.bærer.m3 * n, liter: REGLER.bærer.liter * n });
  // start en tur: varene lastes ved fabrikken. ctx = { biler (ledige lastebiler), folk: { arbeider } }. Gir turen eller null
  function startFrakt(F, camp, ctx) {
    const B = behov(F, camp); if (!B.trengs) return null;
    const biler = Math.max(0, (ctx && ctx.biler) || 0), folk = (ctx && ctx.folk && ctx.folk.arbeider) || 0;
    const med = biler > 0 ? 'bil' : folk > 0 ? 'bærere' : null; if (!med) return null;
    const n = med === 'bil' ? 1 : Math.min(REGLER.bærer.maks, Math.max(1, Math.floor(folk / 2))), K = kap(med, n), last = {}; let plass = K.m3;
    for (const v of varer(F).ut) { const m = Math.min(plass, F.L.lager[v] || 0); if (m > 1e-6) { last[v] = m; F.L.lager[v] -= m; plass -= m; } }
    F.frakt = { med, fase: 'til', igjen: vei(F, med), last, folk: med === 'bærere' ? n : 0, n };
    return F.frakt;
  }
  // ett steg på frakten (dt spillminutter). Gir en melding når en tur er ferdig, ellers null
  function fraktSteg(F, camp, dt) {
    const T = F.frakt; if (!T) return null; T.igjen -= dt; if (T.igjen > 0) return null;
    const Lb = LB();
    if (T.fase === 'til') {
      // fram i leiren: varene inn i leirens lager (det som ikke får plass, blir med tilbake), så råvare og diesel på
      const levert = {}, igjen = {};
      for (const [v, m] of Object.entries(T.last)) { if (v === 'diesel') continue; const lagt = camp ? Lb.leggInn(camp, v, m) : 0; if (lagt > 1e-6) levert[v] = lagt; if (m - lagt > 1e-6) igjen[v] = m - lagt; }
      const K = kap(T.med, T.n || 1), V = varer(F), last = Object.assign({}, igjen); let plass = K.m3 - sum(igjen);
      for (const [v, m] of Object.entries(V.inn)) { const vil = Math.max(0, m * REGLER.råTimer * 2 - (F.L.lager[v] || 0)), tatt = Math.min(vil, plass, camp ? camp.lager[v] || 0 : 0);
        if (tatt > 1e-6) { camp.lager[v] -= tatt; last[v] = (last[v] || 0) + tatt; plass -= tatt; } }
      if (harAggregat(F) && camp) { const l = Math.min(K.liter, Math.max(0, tank(F) - F.L.drivstoff), Math.max(0, camp.drivstoff - 50)); if (l > 1) { camp.drivstoff -= l; last.diesel = l; } }
      T.fase = 'fra'; T.igjen = vei(F, T.med); T.last = last;
      return { fase: 'til', levert };
    }
    // tilbake ved fabrikken: råvaren og dieselen inn
    const fikk = {};
    for (const [v, m] of Object.entries(T.last)) { if (v === 'diesel') { const l = Math.min(m, Math.max(0, tank(F) - F.L.drivstoff)); F.L.drivstoff += l; fikk.diesel = l; continue; }
      F.L.lager[v] = (F.L.lager[v] || 0) + m; fikk[v] = m; }
    F.frakt = null; return { fase: 'fra', fikk };
  }

  // ---------- ett steg (dt spillminutter) ----------
  // ctx = { folk: { her, arbeider, alle } (de stasjonerte, fra utposten), tempo (arbeidstempoet, 1), ferdighet, sol (0–1), nettKW (strømnettet nå),
  //         camp (leirens L), biler (ledige lastebiler), fiender (fiendtlige lag innen REGLER.fare m), røverTrekk (0–1, bare i et ekte spill) }
  // Gir { status: { id: status fra Produksjon }, mangler: [tekst], kw, melding: [tekst], frakt }
  function steg(F, dt, ctx = {}) {
    const ut = { status: {}, mangler: [], kw: 0, melding: [] }; if (!F || !(dt > 0)) return ut;
    const Lb = LB(), Pr = PR(), M = maskiner(F), alle = (ctx.folk && ctx.folk.alle) || 0, her = (ctx.folk && ctx.folk.her) || 0;
    // 1) istandsettingen (maskinene, aggregatet, tanken): de stasjonerte folkene gjør den først
    let arb = arbeidere(F, ctx) * (ctx.tempo > 0 ? ctx.tempo : 1);
    const jobber = F.L.bygg.filter(b => b.igjen > 0);
    if (jobber.length && arb > 0) { let fart = arb >= REGLER.lag.mangeFra ? REGLER.lag.mange : REGLER.lag.én, t = dt * fart;
      for (const b of jobber) { const tatt = Math.min(b.igjen, t); b.igjen -= tatt; t -= tatt; if (b.igjen <= 1e-9) { b.igjen = 0; ut.melding.push(`${(Lb.BYGG[b.type] || {}).navn || b.type} ved fabrikken er satt i stand.`); } if (t <= 0) break; }
      arb = Math.max(0, arb - 2); }
    // 2) strømmen: Leir.steg på fabrikkens egen leir (bare de ferdige byggene); nettet bare når kabelen er lagt
    const view = Object.assign({}, F.L, { bygg: F.L.bygg.filter(b => Lb.ferdig(b)) });
    const h0 = Lb.hviler, n0 = Lb.nettKW, m0 = Lb.maskinKW;
    Lb.hviler = (L, b) => (L === view && Pr ? Pr.hviler(L, b, arb) : false); Lb.nettKW = () => (F.nett ? Math.max(0, ctx.nettKW || 0) : 0); Lb.maskinKW = L => (L === view ? F.kjeleKW || 0 : 0);
    let r; try { r = Lb.steg(view, dt, ctx.sol === undefined ? 1 : ctx.sol); } finally { Lb.hviler = h0; Lb.nettKW = n0; Lb.maskinKW = m0; }
    F.L.drivstoff = view.drivstoff; F.L.batteri = view.batteri; ut.kw = r.prod;
    // 3) maskinene (Produksjon.steg på fabrikkens lager)
    // fyrkjelen ved fabrikken brenner bare når en av maskinene vil gå (den varmer ingen her) – ellers brant den opp flisen mens saga sto,
    // og saga fikk aldri strøm igjen (funnet i økonomitesten: «kontrakter + sagbruk 8 km unna» sto i 29 døgn)
    const kjeler = view.bygg.filter(b => b.type === 'fyrkjele' && !b.av), vil = Pr && M.some(b => !b.av && b.igjen <= 0 && !Pr.vil(view, b, arb).grunn);
    if (!vil) for (const b of kjeler) b.av = true;
    let p; try { p = Pr ? Pr.steg(F.P, view, dt, { kraft: arb, mangler: r.mangler, ferdighet: ctx.ferdighet || 0 }) : { status: {} }; } finally { if (!vil) for (const b of kjeler) delete b.av; }
    ut.status = p.status; F.kjeleKW = p.kw || 0;
    // 4) frakten
    const camp = ctx.camp || null;
    if (!F.frakt && camp) startFrakt(F, camp, ctx);
    const fm = fraktSteg(F, camp, dt);
    if (fm && fm.fase === 'til') { const t = Object.entries(fm.levert).map(([v, m]) => `${String(Math.round(m * 10) / 10).replace('.', ',')} m³ ${v}`).join(', '); if (t) ut.melding.push(`Frakten fra fabrikken er framme i leiren: ${t}.`); }
    if (fm && fm.fase === 'fra') ut.melding.push('Frakten er tilbake ved fabrikken' + (Object.keys(fm.fikk).length ? ' med ' + Object.entries(fm.fikk).map(([v, m]) => v === 'diesel' ? `${Math.round(m)} l diesel` : `${String(Math.round(m * 10) / 10).replace('.', ',')} m³ ${v}`).join(', ') : '') + '.');
    // 5) fiender nær fabrikken skader maskinene; røvere tar varer fra et lager uten vakt
    if (ctx.fiender > 0) for (const b of M) { const s = Lb.skad(F.L, b.id, REGLER.skade * ctx.fiender * dt / 60); if (s && s.ødelagt) ut.melding.push(`${(Lb.BYGG[b.type] || {}).navn || b.type} er ødelagt av fiender!`); }
    const R = REGLER.røvere, verdier = varer(F).ut.reduce((s, v) => s + (F.L.lager[v] || 0), 0);
    if (ctx.røverTrekk !== undefined && verdier > R.varer) { const sjanse = R.perDøgn * dt / 1440 * (her >= R.vakt ? .25 : 1);
      if (ctx.røverTrekk < sjanse) { for (const v of varer(F).ut) F.L.lager[v] = (F.L.lager[v] || 0) * (1 - R.tap); const b = M[0]; if (b) Lb.skad(F.L, b.id, R.skade);
        ut.melding.push(`Røvere har vært ved fabrikken og tatt ${Math.round(R.tap * 100)} % av varene der.` + (her >= R.vakt ? '' : ' Flere stasjonerte folk holder dem unna.')); ut.røvere = true; } }
    // 6) hva som mangler (panelet)
    ut.mangler = mangler(F, ctx, r, alle, her);
    ut.frakt = F.frakt;
    return ut;
  }
  // det som mangler, i den rekkefølgen spilleren bør ordne det
  function mangler(F, ctx, r, alle, her) {
    const ut = [], Lb = LB();
    if (!alle) ut.push('ingen stasjonerte folk'); else if (!her) ut.push('de stasjonerte folkene er på vei');
    const trengerStrøm = maskiner(F).some(b => { const M = regel(b); return M && M.kw > 0; });
    if (trengerStrøm) { const agg = F.L.bygg.find(b => b.type === 'aggregat'), kjele = F.L.bygg.find(b => b.type === 'fyrkjele');
      if (kjele && Lb.ferdig(kjele) && (F.kjeleKW || 0) > 0) { if (r && r.mangler && maskiner(F).some(b => r.mangler.has(b.id))) ut.push('for lite strøm ved fabrikken'); }
      else if (!agg && !F.nett && !kjele) ut.push('ingen strøm ved fabrikken');
      else if (!agg && !F.nett && kjele && !Lb.ferdig(kjele)) ut.push('fyrkjelen settes opp');
      else if (!agg && !F.nett && kjele) ut.push('fyrkjelen trenger flis (frakt fra leiren, eller et aggregat til saga går)');
      else if (agg && !Lb.ferdig(agg) && !F.nett) ut.push('aggregatet settes opp');
      else if (agg && Lb.ferdig(agg) && F.L.drivstoff <= 0 && !(F.nett && ctx && ctx.nettKW > 0)) ut.push('tom for diesel ved fabrikken');
      else if (F.nett && !agg && !(ctx && ctx.nettKW > 0)) ut.push('strømnettet virker ikke – sett opp et aggregat');
      else if (r && r.mangler && maskiner(F).some(b => r.mangler.has(b.id))) ut.push('for lite strøm ved fabrikken'); }
    const B = behov(F, ctx && ctx.camp), camp = ctx && ctx.camp;
    // råvaren mangler ved fabrikken og leiren har ingen å sende
    for (const [v, m] of Object.entries(varer(F).inn)) if ((F.L.lager[v] || 0) < m * .05 && !(camp && (camp.lager[v] || 0) > .5) && !(v === 'flis' && F.L.bygg.some(b => b.type === 'aggregat' || b.type === 'fyrkjele'))) ut.push(`ingen ${v} ved fabrikken (heller ikke i leiren)`);
    if (F.frakt) ut.push(`frakt på vei (${Math.max(1, Math.round(F.frakt.igjen))} min ${F.frakt.fase === 'til' ? 'til leiren' : 'tilbake'})`);
    else if (B.trengs || varer(F).ut.some(v => (F.L.lager[v] || 0) > .5)) { if (!(ctx && ctx.biler > 0) && !(ctx && ctx.folk && ctx.folk.arbeider > 0)) ut.push('venter på frakt (ingen lastebil eller bærere)'); else if (B.trengs) ut.push('venter på frakt'); }
    return ut;
  }
  // kort tekst om frakten («Lastebil: 20 m³, 42 min hver vei»)
  function fraktTekst(F, biler) { const med = biler > 0 ? 'bil' : 'bærere', R = med === 'bil' ? REGLER.bil : REGLER.bærer, t = Math.round(vei(F, med));
    return med === 'bil' ? `Lastebil: ${R.m3} m³ per tur, ca. ${t} min hver vei` : `Bærere: ${R.m3} m³ per person, ca. ${t < 120 ? t + ' min' : Math.round(t / 6) / 10 + ' t'} hver vei – kjøp en lastebil`; }

  const api = { REGLER, KAN_KJØPE, ny, fraJSON, tilJSON, maskiner, alleMaskiner, varer, behov, kjøp, nettPris, startFrakt, fraktSteg, vei, steg, mangler, fraktTekst, harStrøm, tank };
  if (NODE) module.exports = api; else rot.Fjernfabrikk = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
