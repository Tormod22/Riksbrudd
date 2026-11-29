'use strict';
/* INDUSTRIEN I BYGGENE – visningen (28. nov, ut8-industri). Reglene: spill/industri.js (window.Industri).
 *  - Industri.omgivelser(info): det spillet vet om stedet rundt et bygg (info.X/Y = midten i kartets meter): meter til nærmeste
 *    oljeterminal på land (INFRA.olje type 3), kraftverk (INFRA.kraft), kai/havn (INFRA.ferjekai og kaiene fra spill/kaier.js),
 *    om bygget ligger i et fiskevær (lite tettsted ved sjøen), høyden over havet og helningen rundt (hoydeVed). Svaret huskes per
 *    bygg når kartdataene er lest, så 2D og 3D gir samme industritype.
 *  - Industri.panelNavn(e, P): navnet i huspanelet («Industri – fiskeforedling»), og Industri.panelHint(e) (anslått eller fra dataene).
 *  - Plantegningen får en linje med industritypen og de viktigste maskinene (window.PLAN2D_RAD).
 * window.IndustriSpill (cache, tøm, omgivelser, prøv).
 */
(function () {
  const I = window.Industri; if (!I || typeof document === 'undefined') return;
  if (window.Interior) I.koble(window.Interior);
  const R = I.REGLER;
  // (ut11-fabrikk2) å glemme et bygg i hurtigminnet (vaktene rydder prøvebyggene slik) glemmer også det huskede svaret
  class Minne extends Map { delete(k) { const r = super.delete(k); try { if (LAGER && LAGER.hus[k] !== undefined) { delete LAGER.hus[k]; lagreLager(); } GITT.delete(k); VENT.delete(k); } catch (e) { /* før oppstart */ } return r; } clear() { super.clear(); } }
  const CACHE = new Minne();
  const infra = () => (typeof INFRA !== 'undefined' && INFRA) || null;
  const pkt = o => (o && o.deler && o.deler[0] ? { x: o.deler[0][0], y: o.deler[0][1] } : null);
  function nærmest(liste, x, y, filter) { let d = Infinity; for (const o of liste || []) { if (filter && !filter(o)) continue; const p = pkt(o); if (p) d = Math.min(d, Math.hypot(p.x - x, p.y - y)); } return d; }
  // (ut9-industri2) høyden fra en ferdig kartflis på HVILKET SOM HELST nivå (finest først). hoydeVed leser bare flisene på nivået kartet
  // står på nå – rett etter en zoom (oppstarten går inn på leiren) er de ikke laget ennå, og da manglet høyden (vakta ut8-industri feilet
  // på PC med «omgivelsene ved leiren mangler høyde»).
  function høydeFlis(X, Y) {
    if (typeof FERDIG === 'undefined' || typeof span !== 'function' || typeof res !== 'function' || typeof G === 'undefined' || !G) return null;
    for (let z = 17; z >= 0; z--) { const s = span(z), x = Math.floor((X - G.x0) / s), y = Math.floor((G.y0 - Y) / s), t = FERDIG.get(z + '/' + x + '/' + y);
      if (!t || !t.E) continue; const px = Math.floor((X - (G.x0 + x * s)) / res(z)), py = Math.floor(((G.y0 - y * s) - Y) / res(z)), v = t.E[(py + 1) * (G.T + 2) + px + 1];
      if (v === v && Number.isFinite(v)) return v; }
    return null;
  }
  // høyden: kartflisene i 2D (hoydeVed, ellers et annet nivå), ellers 3D-utsnittet (hoyde3d) når 3D er åpent
  const høyde = (x, y) => { try { let v = typeof hoydeVed === 'function' ? hoydeVed(x, y) : null;
    if (!Number.isFinite(v)) v = høydeFlis(x, y);
    if (!Number.isFinite(v) && typeof hoyde3d === 'function' && typeof R3 !== 'undefined' && R3 && R3.ut) { const u = R3.ut; if (Math.abs(x - u.cx) < u.S && Math.abs(y - u.cy) < u.S) v = hoyde3d(x, y, u); }
    return Number.isFinite(v) ? v : null; } catch (e) { return null; } };
  // ---------- (ut11-fabrikk2) faste kilder: høydeflisene på ett nivå og husdataene ----------
  // Høyden leses fra høydeflisene på nivå I.STABIL.nivå (hentes selv), aldri fra den fineste flisa som tilfeldigvis er lest; tettheten fra
  // husdataene (z13). Samme bygg gir derfor samme omgivelser – og samme bransje – i hver økt, i 2D, 3D og huspanelet.
  const ZH = I.STABIL.nivå, ZHUS = 13, HFLIS = new Map(), HUSF = new Map(), FEIL = new Map(), T0 = performance.now();
  const kartKlar = () => typeof hentFlis === 'function' && typeof span === 'function' && typeof G !== 'undefined' && !!G && typeof LAGFILER !== 'undefined' && !!LAGFILER;
  function bestill(kart, nøkkel, lag) {
    if (kart.has(nøkkel) || bestill.på.has(lag + nøkkel) || (FEIL.get(lag + nøkkel) || 0) > 3) return; bestill.på.add(lag + nøkkel);
    const [z, x, y] = nøkkel.split('/').map(Number);
    hentFlis(lag, z, x, y).then(t => {
      if (lag === 'hoyde') { if (t && t.a) kart.set(nøkkel, { a: t.a, w: t.w }); else if (t === null && FEIL.has(lag + nøkkel)) kart.set(nøkkel, null); else FEIL.set(lag + nøkkel, (FEIL.get(lag + nøkkel) || 0) + 1); }
      else { const ut = []; if (t && t.hus) { const sp = span(z), mx = G.x0 + x * sp, my = G.y0 - y * sp, e = sp / 4096;
        for (const o of t.hus.obj) { const P = o.deler && o.deler[0]; if (!P || !P.length) continue; let cx = 0, cy = 0; for (const [a, c] of P) { cx += a; cy += c; } ut.push([mx + cx / P.length * e, my - cy / P.length * e, o.e ? o.e.i : -1]); } }
        if (t || FEIL.has(lag + nøkkel)) kart.set(nøkkel, ut); else FEIL.set(lag + nøkkel, (FEIL.get(lag + nøkkel) || 0) + 1); }
      // høyst 24 høydefliser og 64 husfliser i minnet (de eldste går ut)
      while (HFLIS.size > 24) HFLIS.delete(HFLIS.keys().next().value); while (HUSF.size > 64) HUSF.delete(HUSF.keys().next().value);
    }, () => FEIL.set(lag + nøkkel, (FEIL.get(lag + nøkkel) || 0) + 1)).finally(() => bestill.på.delete(lag + nøkkel));
  }
  bestill.på = new Set();
  function fastHøyde(X, Y) {
    const s = span(ZH), x = Math.floor((X - G.x0) / s), y = Math.floor((G.y0 - Y) / s), k = ZH + '/' + x + '/' + y;
    if (!HFLIS.has(k)) { bestill(HFLIS, k, 'hoyde'); return undefined; } const t = HFLIS.get(k); if (!t) return null;
    const px = Math.floor((X - (G.x0 + x * s)) / res(ZH)), py = Math.floor(((G.y0 - y * s) - Y) / res(ZH)), v = t.a[(py + 1) * t.w + px + 1];
    return v === v && Number.isFinite(v) ? v : null;
  }
  // husene innen 110 m (null = ikke lest ennå)
  function sentre(X, Y) {
    const s = span(ZHUS), x0 = Math.floor((X - 110 - G.x0) / s), x1 = Math.floor((X + 110 - G.x0) / s), y0 = Math.floor((G.y0 - (Y + 110)) / s), y1 = Math.floor((G.y0 - (Y - 110)) / s); let ut = [], mangler = false;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = ZHUS + '/' + x + '/' + y; if (!HUSF.has(k)) { bestill(HUSF, k, 'hus'); mangler = true; } else ut = ut.concat(HUSF.get(k)); }
    return mangler ? null : ut;
  }
  // kaiene er lest – eller finnes ikke på siden / svarer ikke innen 40 s (Claudes forslag)
  const kaiKlar = () => { const K = window.KaierSpill; return !K || !!K.data() || performance.now() - T0 > 40000; };
  // infrastrukturen: lest, eller ikke kommet innen 40 s (testsiden, nettet nede) – da regnes stedet uten (tomme lister). Svaret huskes,
  // så det endrer seg ikke når infrastrukturen kommer senere.
  const TOM_INFRA = { olje: [], kraft: [], ferjekai: [], tettsted: [] };
  const infraFast = () => infra() || (performance.now() - T0 > 40000 ? TOM_INFRA : null);
  // de faste omgivelsene for bygget, eller null når noe mangler (det som mangler, bestilles)
  function fastOmg(info) {
    if (!kartKlar()) return null;
    let x = Math.round(info.X / 10) * 10, y = Math.round(info.Y / 10) * 10; const utenHus = !LAGFILER.hus;
    const S = utenHus ? null : sentre(x, y);
    // bygget selv i husdataene: midten derfra (samme punkt uansett hvem som spør)
    if (S && Number.isFinite(info.i)) { const m = S.find(q => q[2] === info.i); if (m) { x = Math.round(m[0] / 10) * 10; y = Math.round(m[1] / 10) * 10; } }
    let K = null, KD = null; try { K = window.KaierSpill && KaierSpill.data(); KD = K && window.Kaier ? (qx, qy) => { const f = Kaier.nær(K, qx, qy, R.kai.middels, j => K.t[j] >= 2 || K.l[j] >= 30); return f ? f.d : null; } : null; } catch (e) { KD = null; }
    const r = I.omgFra(x, y, { høyde: fastHøyde, infra: infraFast(), kaiKlar: kaiKlar(), kai: KD, sentre: S, utenHus, i: info.i });
    if (!r.o) return null; r.o.X = x; r.o.Y = y; return r.o;
  }

  // ---------- det huskede svaret («riksbrudd-industri») ----------
  const LNØKKEL = 'riksbrudd-industri', tag = () => (typeof HUS_TAG !== 'undefined' ? HUS_TAG || '' : '');
  let LAGER = I.nyttLager(tag()), lagreSnart = 0;
  try { LAGER = I.lesLager(localStorage.getItem(LNØKKEL), tag()); } catch (e) { /* sperret */ }
  function lagreLager() { clearTimeout(lagreSnart); lagreSnart = setTimeout(() => { try { localStorage.setItem(LNØKKEL, JSON.stringify(LAGER)); } catch (e) { /* fullt */ } }, 400); }
  // typer gitt FØR omgivelsene var ferdig lest (foreløpige) og byggene som venter på dataene
  const GITT = new Map(), VENT = new Map();
  I.fast = info => {
    if (!info || !Number.isFinite(info.i)) return 0;
    // en overtatt fabrikk har lagret bransjen sin – hallen, huspanelet og 3D bruker den
    try { const f = window.FabrikkbyggSpill && FabrikkbyggSpill.bransjeFor ? FabrikkbyggSpill.bransjeFor(info.i) : 0; if (f) return f; } catch (e) { /* uten fabrikker */ }
    return I.slåOpp(LAGER, info);
  };
  I.husk = (info, t, omg) => {
    if (!info || !Number.isFinite(info.i) || !t) return;
    if (omg && omg.fast) { if (I.huskI(LAGER, info, t, omg.X, omg.Y)) lagreLager(); GITT.delete(info.i | 0); VENT.delete(info.i | 0); }
    else { GITT.set(info.i | 0, t); if (!VENT.has(info.i | 0)) VENT.set(info.i | 0, { info: Object.assign({}, info), t0: performance.now() }); }
  };
  // hvert sekund: byggene som fikk et foreløpig svar, prøves igjen. Blir det endelige svaret et annet, tegnes plantegningen på nytt.
  Takt.intervall(() => {
    for (const [i, v] of VENT) {
      if (performance.now() - v.t0 > 180000) { VENT.delete(i); continue; }
      const o = fastOmg(v.info); if (!o) continue;
      CACHE.set(i, o); const t = I.type(Object.assign({}, v.info, { moh: undefined, tett: o.tett }), o), før = GITT.get(i);
      VENT.delete(i); GITT.delete(i); if (I.huskI(LAGER, v.info, t, o.X, o.Y)) lagreLager();
      if (før && før !== t) nyType(i, før, t); else if (typeof skitten !== 'undefined') skitten = true;
    }
  }, 1000);
  function nyType(i, før, t) {
    try { const P2 = window.Plantegning2D, h = P2 && P2.hus(i); if (h && h.klar) { h.klar = false; h.m0 = null; h.m = null; P2.modell(i); } } catch (e) { /* uten plantegning */ }
    if (typeof skitten !== 'undefined') skitten = true;
    try { window.dispatchEvent(new CustomEvent('riksbrudd-industri', { detail: { i, før, type: t } })); } catch (e) { /* gamle nettlesere */ }
  }

  // Omgivelsene rundt (X, Y). null når stedet ikke er kjent (bygget mangler X/Y).
  // (ut11-fabrikk2) Først de faste kildene (fastOmg, o.fast = true). Mangler de ennå (de første sekundene, eller langt fra kartet), gis et
  // foreløpig svar som før – det huskes bare i økta, og bygget prøves igjen hvert sekund til det endelige svaret er der (se over).
  function omgivelser(info) {
    if (!info || !Number.isFinite(info.X) || !Number.isFinite(info.Y)) return null;
    const nøkkel = Number.isFinite(info.i) ? info.i | 0 : null; if (nøkkel !== null && CACHE.has(nøkkel) && CACHE.get(nøkkel).fast) return CACHE.get(nøkkel);
    const f = fastOmg(info); if (f) { if (nøkkel !== null) CACHE.set(nøkkel, f); return f; }
    if (nøkkel !== null && CACHE.has(nøkkel)) return CACHE.get(nøkkel);
    return gammel(info, nøkkel);
  }
  // det foreløpige svaret (som før ut11): fineste høyde som er lest, infrastruktur og kaier hvis de er lest
  function gammel(info, nøkkel) {
    // rundes til 10 m, så 2D (plantegningen) og 3D (hus3d) regner fra samme punkt
    const x = Math.round(info.X / 10) * 10, y = Math.round(info.Y / 10) * 10, F = infra(), o = {};
    if (F) {
      o.olje = nærmest(F.olje, x, y, q => q.e && q.e.type === 3); o.kraft = nærmest(F.kraft, x, y); o.kai = nærmest(F.ferjekai, x, y);
      // fiskevær: et lite tettsted innen 3 km som ligger lavt (ved sjøen)
      let fv = false; for (const by of F.tettsted || []) { const b = by.bb; if (!b) continue; const mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2;
        if (Math.hypot(mx - x, my - y) > 3000 || !((by.e && by.e.folk) < R.fiskevær.folk)) continue; const h = høyde(mx, my); if (h !== null && h < R.fiskevær.moh) { fv = true; break; } }
      o.fiskevær = fv;
    }
    try { const K = window.KaierSpill && KaierSpill.data(); if (K && window.Kaier) { const f = Kaier.nær(K, x, y, R.kai.middels, i => K.t[i] >= 2 || K.l[i] >= 30); if (f) o.kai = Math.min(o.kai === undefined ? Infinity : o.kai, f.d); } } catch (e) { /* uten kaier */ }
    const h0 = høyde(x, y); if (h0 !== null) o.moh = h0;
    // helningen: største høydeforskjell til fire punkter 80 m unna
    if (h0 !== null) { let d = 0; for (const [dx, dy] of [[80, 0], [-80, 0], [0, 80], [0, -80]]) { const h = høyde(x + dx, y + dy); if (h !== null) d = Math.max(d, Math.abs(h - h0)); } o.bratt = d / 80; }
    // (ut9-industri2) svaret huskes i økta (samme bygg = samme foreløpige type i plantegningen, huspanelet og 3D) til det endelige kommer
    o.utenHøyde = h0 === null; o.utenInfra = !F; o.fast = false; if (nøkkel !== null) CACHE.set(nøkkel, o);
    return o;
  }
  I.omgivelser = omgivelser;

  // ---------- huspanelet ----------
  const erIndustri = (t, A, h) => t === 6 || (t === 2 && (h || 6) <= 11 && A > 700);
  const tett = i => { try { return typeof TETT !== 'undefined' && TETT.get ? TETT.get(i) || 0 : 0; } catch (e) { return 0; } };
  function midt(P) { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } return [x / P.length, y / P.length]; }
  function arealAv(P) { let A = 0; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } return Math.abs(A) / 2; }
  // industritypen for et bygg fra husdataene (e = egenskapene, P = omrisset i kartets meter)
  function forHus(e, P) {
    const A = P ? arealAv(P) : 0, [X, Y] = P ? midt(P) : [NaN, NaN], h = e.h || 6;
    const ind = erIndustri(e.t, A, h) ? I.forInfo({ i: e.i, ind: e.ind, t: e.t, h, areal: A, tett: tett(e.i), X, Y }) : e.ind > 0 && I.IND[e.ind] ? e.ind : 0;
    return { ind, kjent: e.ind > 0 && !!I.IND[e.ind], lager: e.t === 12 };
  }
  const BASE = { 1: 'Garasje eller uthus', 2: 'Næringsbygg', 4: 'Landbruksbygg', 5: 'Bygg', 6: 'Industri', 12: 'Lager' };
  // navnet i huspanelet: «Industri – fiskeforedling», «Lager – fiskeforedling», «Garasje eller uthus – kraft og energi» (null = som før)
  function panelNavn(e, P) {
    if (!e) return null; const f = forHus(e, P);
    if (!f.ind) return e.t === 6 ? 'Industri' : null;
    if (f.lager && f.ind === 11) return 'Lager og logistikk';
    const base = erIndustri(e.t, P ? arealAv(P) : 0, e.h) ? 'Industri' : BASE[e.t]; return base ? I.tekst(f.ind, base) : null;
  }
  function panelHint(e, P) { if (!e) return ''; const f = forHus(e, P); if (!f.ind) return ''; return f.kjent ? ' Industritypen er fra kartdataene.' : ' Industritypen er anslått ut fra stedet (havn, oljeanlegg, kraftverk, fjell, skog).'; }
  I.panelNavn = panelNavn; I.panelHint = panelHint; I.forHus = forHus;

  // ---------- plantegningen: linja med industritypen og maskinene ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  (window.PLAN2D_RAD = window.PLAN2D_RAD || []).push((h, n) => {
    if (!h || !h.info || (h.info.kl !== 'industri' && h.info.kl !== 'lager') || n !== 1) return '';
    // samme regel som interiøret (Industri.koble): lageret er et industrilokale bare når dataene sier hvilken industri
    const dInd = h.e && h.e.ind > 0 ? h.e.ind : h.info.ind;
    // (ut9-maskiner2) typen fra hallen i den ferdige modellen når den finnes – anslaget fra omgivelsene kan ha endret seg siden modellen ble
    // laget (før kartdataene var lest), og da sto det «fiskeforedling» over en mathall (Egersund på /rogaland)
    let fraModell = 0; try { const F = h.m && window.Plantegning ? Plantegning.figur(h.m, 1) : null; if (F) for (const r of F.rom) { for (const t of I.ALLE) if (I.IND[t].hall === r.rolle) { fraModell = t; break; } if (fraModell) break; } } catch (e) { /* uten modell */ }
    const ind = fraModell || (h.info.kl === 'lager' ? (dInd > 0 && dInd !== 11 && I.IND[dInd] ? dInd : 11) : I.forInfo(Object.assign({}, h.info, { ind: dInd })));
    const navn = h.info.kl === 'lager' && ind === 11 ? 'Lager og logistikk' : I.tekst(ind, h.info.kl === 'lager' ? 'Lager' : 'Industri');
    const ting = [...new Set(I.innredning(ind).filter(x => x.rom === 'hall').map(x => x.navn.toLowerCase()))].slice(0, 4).join(', ');
    // navnet står alltid (også på telefon, der plantegningen skjuler <small>); maskinene bare på større skjermer
    const anslått = dInd > 0 || I.kjent(h.info) || h.info.kl === 'lager' ? '' : VENT.has(h.i | 0) ? ' (anslår – leser kartdataene …)' : ' (anslått)';
    return `<div class="rad"><span id="plan2dind" style="font-size:.92em;color:var(--ink-dim,#b9ab8a)">${esc(navn)}${anslått}</span>${ting ? '<small> · ' + esc(ting) + '</small>' : ''}</div>`;
  });

  window.IndustriSpill = { cache: CACHE, tøm: () => CACHE.clear(), omgivelser, forHus, panelNavn, fastOmg, lager: () => LAGER, venter: () => VENT.size, gitt: GITT,
    // er typen for bygget i ennå bare et foreløpig anslag (kartdataene leses)? Da venter fabrikkbygget med «Ta i bruk»
    foreløpig: i => VENT.has(i | 0),
    // glem alt som er husket (både økta og lagringen)
    glemAlt: () => { CACHE.clear(); LAGER = I.nyttLager(tag()); GITT.clear(); VENT.clear(); lagreLager(); },
    // last det huskede svaret på nytt fra lagringen (som etter F5)
    lesLager: () => { try { LAGER = I.lesLager(localStorage.getItem(LNØKKEL), tag()); } catch (e) { LAGER = I.nyttLager(tag()); } return LAGER; } };
})();
