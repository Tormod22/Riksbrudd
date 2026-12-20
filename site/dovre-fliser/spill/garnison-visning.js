'use strict';
// S7 i kartet: tettstedene (INFRA.tettsted) tas med lag, garnisonen forsterkes, tettstedene sender olje til basen.
// Strøm fra kraftverkene (INFRA.kraft, sabotert i INFRA_TILSTAND = uten strøm). Regler: spill/garnison.js.
(function () {
  // Felles tilfeldighet (M0 punkt 4, R16-E): alt som bestemmer hva som skjer, trekker fra verdens strøm (spill/tilfeldig.js),
  // så verden kan lagres og regnes likt på flere maskiner.
  const tilfV = (typeof Tilfeldig !== 'undefined' && Tilfeldig.verden) || Math.random;
  const G = Garnison, R = G.REGLER, S = G.ny(), byer = () => (INFRA && INFRA.tettsted) || [];
  let akk = 0; const LOGG = new Map();   // tettsted-id -> sist meldt inntak (så loggen ikke fylles)
  window.TETTSTEDER = S;
  const kraft = () => (INFRA && INFRA.kraft || []).map(k => ({ x: k.deler[0][0], y: k.deler[0][1], hel: !window.INFRA_TILSTAND || Odeleggelse.tilstand(INFRA_TILSTAND, 'kraft', k.e.id) === 'hel' }));
  const strømFor = by => G.harStrøm(by, kraft());
  // (flerspiller F2a) en annen spillers tettsted har eieren 'sp:<id>': navnet på selskapet kommer fra nettlaget (spill/nett-selskap.js)
  const spNavn = e => (typeof e === 'string' && e.slice(0, 3) === 'sp:' ? (window.NettSelskap && NettSelskap.sideNavn ? NettSelskap.sideNavn(e) : 'en annen spiller') : null);
  const eierTekst = e => e === 'blå' ? 'ditt' : spNavn(e) ? 'tilhører ' + spNavn(e) : e ? (window.Fraksjoner && Fraksjoner.FRAKSJONER[e] ? Fraksjoner.FRAKSJONER[e].eieform : 'fiendens') : 'nøytralt';
  // i en felles verden: nettlaget sier om siden får ta tettstedet nå (null = ja). Utenfor en verden finnes ingen sperre.
  // (11. des, Jonas r3 #1: laget som hentet ingeniøren i Mosjøen, fikk «tar Mosjøen (0 %)» og kontrakten ble brutt) – et sted dere har en
  // kontrakt i (Selskapet, bygdevernet), tas ikke inn: laget er der på oppdrag (sperret med en tom grunn – ingen melding)
  const sperre = (by, side, eier) => (side === 'blå' && !eier && window.PÅ_OPPDRAG_I && PÅ_OPPDRAG_I(by.e.id) ? 'oppdrag'
    : window.NettSelskap && NettSelskap.på && NettSelskap.tettSperre ? NettSelskap.tettSperre(by, side, eier) : null);
  const nyMann = rolle => ({ navn: FORNAVN[Math.floor(tilfV() * FORNAVN.length)] + ' ' + ETTERNAVN[Math.floor(tilfV() * ETTERNAVN.length)], rolle, hp: 1, loy: .6 + tilfV() * .3 });
  const hvem = side => spNavn(side) || (window.Fraksjoner && Fraksjoner.FRAKSJONER[side] ? Fraksjoner.FRAKSJONER[side].navn : 'Fienden');
  const byFor = s => byer().find(by => G.inni(by, s.x, s.y));
  // (runde 14, kritiker J: «Vaktlaget ble garnison i Røysland ×3 på vei forbi») et lag på marsj gjennom et tettsted (målet ligger utenfor)
  // er ikke garnison der og nevnes ikke når stedet tas
  const passerer = (s, by) => { const m = s.sti && s.sti.length ? s.sti[s.sti.length - 1] : null; return !!m && !G.inni(by, m[0], m[1]); };
  // bygdevernet (spill/krig-visning.js) slipper ikke dine lag inn: mens det har mann igjen, går ikke inntaket for deg
  // (et vern dere ikke har møtt ennå – det settes opp av krig-visning.js i samme minutt – regnes også med, når stedet ikke har eier)
  const vernHer = by => { try { const T = window.KrigSpill && KrigSpill.T && KrigSpill.T(); if (!T || !T.vern) return false; const v = T.vern[by.e.id]; if (v > 0) return true;
    return v === undefined && !G.tilstand(S, by.e.id).eier && !!(KrigSpill.auto && KrigSpill.auto()) && !!(window.Krig && Krig.vernMenn && Krig.vernMenn(by.e.folk) > 0); } catch (e) { return false; } };
  const tidTekst = sek => (!isFinite(sek) ? 'for få mann' : sek < 5400 ? Math.round(sek / 60) + ' min' : (Math.round(sek / 360) / 10).toString().replace('.', ',') + ' t');
  // (19. nov) hva et tettsted krever: «trenger ca. 69 mann (minst 35) og ca. 3,8 t»
  // (runde 13, kritiker H: «trenger 5 mann» og «minst 3 mann» om samme sted) begge tallene står alltid: full fart og minst
  const kravTekst = folk => `${G.mannFor(folk) <= 6 ? 'Et lag på ' + G.mannFor(folk) + ' mann' : 'Ca. ' + G.mannFor(folk) + ' mann'}${G.minstFor(folk) < G.mannFor(folk) ? ' (minst ' + G.minstFor(folk) + ')' : ''} tar det på ${tidTekst(G.inntaTid(folk))} uten fiender der`;
  // for regionen (spill/region-visning.js): strømmen til et tettsted og kraftverkene
  window.GarnisonSpill = { strømFor, kraft, byFor, byer, kravTekst, tidTekst, test: false };
  // krigskartet (spill/strategi-visning.js): hva det valgte tettstedet krever
  { const KT = window.KRIG_TILLEGG = window.KRIG_TILLEGG || {}; KT.by = KT.by || [];
    KT.by.push((by, eier) => (eier === 'blå' || !by || !by.e ? null : kravTekst(by.e.folk || 0) + '.')); }

  // ---------- (runde 8) GARNISONENE HOLDER STILLINGEN ----------
  // Kritikken: garnisoner med standardreglene («balansert»: trekk deg når laget er underlegent, eller etter 5 ute) trakk seg ut uten kamp,
  // så tettstedet ble tatt uten kamp. Nå får et eget lag som blir garnison i et tettsted dere holder, reglene «hold stillingen» (kjemp også
  // som underlegne, ingen retrett etter tap, ikke fram) – én gang per opphold, så du kan endre det i lagpanelet (Stridsregler), og det du
  // velger, står. Går laget ut av tettstedet, får det reglene sine tilbake (hvis du ikke har endret dem). Ikke i testene uten GarnisonSpill.test.
  const HOLD = { ild: 'fri', underlegen: 'kjemp', tap: 0, fram: 'nei' }, holder = s => !!s.strid && Object.entries(HOLD).every(([k, v]) => String(s.strid[k]) === String(v));
  const gAuto = () => !navigator.webdriver || !!window.GarnisonSpill.test;
  function holdStilling() { if (!gAuto() || !window.StridSpill || !StridSpill.regel) return;
    for (const s of ENHETER) { if (s.side !== 'blå' || s.karakter || !levende(s) || s.leirvakt || s.forsvar) continue; const by = byFor(s), t = by ? G.tilstand(S, by.e.id) : null, id = t && t.eier === 'blå' ? by.e.id : null;
      if (id && passerer(s, by)) continue;
      if (id && s.garnisonHold !== id) { if (s.garnisonHold === undefined || s.garnisonHold === null) s.garnisonFør = { ...StridSpill.regel(s) }; s.garnisonHold = id;
        if (!holder(s)) { s.strid = window.Strid ? Strid.ren({ ...StridSpill.regel(s), ...HOLD }) : { ...StridSpill.regel(s), ...HOLD }; logg(`${s.navn} er garnison i ${by.e.navn} og holder stillingen (kjemper også mot en sterkere fiende). Vil du at laget skal trekke seg: lagpanelet → Stridsregler.`); } }
      else if (!id && s.garnisonHold) { if (holder(s) && s.garnisonFør) s.strid = s.garnisonFør; s.garnisonHold = null; delete s.garnisonFør; } } }
  window.GarnisonSpill.holdStilling = holdStilling;
  KROKER.sim.push(dt => {
    akk += dt * 3600 / TIME; if (akk < 60) return;   // ett steg per spillminutt
    holdStilling();
    const sek = akk; akk = 0;
    // (R2-løkka 26. nov, kritikken: «Kamp om Elverum: ingen tar tettstedet mens begge sider er der» i over et døgn) et lag som bare går
    // gjennom tettstedet (målet ligger utenfor – f.eks. røvere på vei mot leiren), sperrer ikke for en side som står der: det regnes ikke
    // med når en annen side har lag som står i stedet
    const hendelser = G.steg(S, byer(), holdere(), sek, sperre);
    // (runde 14) bygdevernet holder dine lag ute: inntaket står på null, og «Våre lag tar …» skrives ikke (det sto samtidig med «vil ikke slippe dere inn»)
    if (gAuto()) for (const by of byer()) { const t = S.get(by.e.id); if (t && t.inntar && t.inntar.side === 'blå' && !t.eier && vernHer(by)) t.inntar.sek = 0; }
    for (const h of hendelser) {
      const navn = h.by.e.navn, blå = h.side === 'blå';
      if (blå && h.hva === 'inntar' && gAuto() && vernHer(h.by)) continue;
      // (19. nov) for få mann: meldingen «For få til å ta …» under sier det i stedet
      const forFå = h.hva === 'inntar' && blå && !isFinite(G.tidMed(G.mann(G.lagI(h.by, ENHETER.filter(s => s.side === 'blå'))), h.by.e.folk));
      if (h.hva === 'inntar' && !forFå && (blå || synlig(ENHETER.find(s => s.side === h.side && G.inni(h.by, s.x, s.y)) || {}))) {
        if (performance.now() - (LOGG.get(h.by.e.id) || -1e9) > 5000) { LOGG.set(h.by.e.id, performance.now()); logg(blå ? `${G.lagI(h.by, ENHETER.filter(s => s.side === 'blå')).filter(s => !passerer(s, h.by)).map(s => s.navn).join(' og ') || 'Et lag'} har gått inn i ${navn}. Står laget der i ca. ${tidTekst(G.tidMed(G.mann(G.lagI(h.by, ENHETER.filter(s => s.side === 'blå'))), h.by.e.folk))} uten fiender, blir stedet ditt.` : `${hvem(h.side)} er i ${navn}!`); } }
      // (19. nov) store tettsteder trenger flere mann: si fra når laget er for lite (R2-løkka: meldt i forFåSteg under, med alle lagene)
      if (h.hva === 'forFå' && blå) forFåMeld(h.by, true);
      // (runde 7) et tettsted du holdt, er tapt: si det tydelig (motstanderne angriper nå garnisonene dine)
      if (h.hva === 'inntatt') logg(blå ? `${navn} er vårt.` + ((g => g.length ? ` ${g.length > 1 ? g.slice(0, -1).join(', ') + ' og ' + g[g.length - 1] : g[0]} er garnison.` : ' Laget som tok det, er på vei videre – stedet har ingen garnison.')(G.lagI(h.by, ENHETER.filter(s => s.side === 'blå')).filter(s => !passerer(s, h.by)).map(s => s.navn))) : h.fra === 'blå' ? `Vi har mistet ${navn} – ${hvem(h.side)} har tatt det.` : `${hvem(h.side)} har tatt ${navn}${h.fra && h.fra !== h.side ? ' fra ' + hvem(h.fra) : ''}.`);
      if (h.hva === 'strid') stridMeld(h.by);
      // (flerspiller F2a) tettstedet tilhører en annen spiller, og du får ikke ta det nå: si hvorfor
      if (h.hva === 'sperret' && blå && typeof h.grunn === 'string' && h.grunn !== 'oppdrag' && h.grunn.length > 4) logg(h.grunn);
      skitten = true;
    }
    forFåSteg();
    const b = window.OLJE && OLJE.BASER[0];
    for (const by of byer()) { const t = S.get(by.e.id); if (!t || !t.eier) continue;
      const strøm = strømFor(by);
      if (t.eier === 'blå' && b) b.beholdning += G.produksjon(by.e.folk, sek, strøm);
      // (kritikerløkka r3, Ingrid: «Magne Tangen er rekruttert i Gjøvik og går inn i Stormtropp 2» midt i motangrepet – gratis forsterkning i
      // fronten) – ingen nye rekrutter eller stell mens det er kamp om byen (BYKAMP.om)
      if (gAuto() && kampOm(by, t.eier)) continue;
      for (const s of G.lagI(by, ENHETER.filter(s => s.side === t.eier))) for (const [hva, m] of G.forsterk(s, by.e.folk, sek * (t.eier !== 'blå' && window.RegionSpill && RegionSpill.fordel ? RegionSpill.fordel(t.eier).forsterk : 1), strøm, nyMann))
        if (s.side === 'blå') logg(hva === 'ny' ? `${m.navn} (${m.rolle}) er rekruttert i ${by.e.navn} og går inn i ${s.navn}.` : `${m.navn} (${s.navn}) er frisk igjen etter stell i ${by.e.navn}.`);
    }
    // verkstedene i egne tettsteder reparerer kjøretøy: 10 % skade per spilltime (uten strøm 4 %)
    for (const k of KJORETOY) { if (!k.skade || k.sti) continue; const by = byer().find(b => b.bb[0] <= k.x && k.x <= b.bb[2] && b.bb[1] <= k.y && k.y <= b.bb[3] && G.inni(b, k.x, k.y));
      if (!by || G.tilstand(S, by.e.id).eier !== k.side) continue;
      k.skade = Math.max(0, k.skade - .1 * sek / 3600 * (strømFor(by) ? 1 : R.strøm.uten));
      if (!k.skade && k.side === 'blå') logg(`${k.navn} er reparert på verkstedet i ${by.e.navn}.`); }
  });

  // ---------- (R2-løkka 26. nov) LAGENE I ET TETTSTED REGNES SAMMEN – OG HVEM SOM SPERRER ----------
  // lagene som regnes med i inntaket: alle, unntatt lag som bare går gjennom et tettsted der en annen side har lag som står
  // (flerspiller) de andre spillernes lag (s.spøkelse) tar og holder ikke tettsteder her – bare eieren regner dem
  function holdere() { const B = byer(); return ENHETER.filter(s => { if (s.spøkelse) return false; if (!s.sti || !s.sti.length) return true; const by = B.find(b => s.x >= b.bb[0] && s.x <= b.bb[2] && s.y >= b.bb[1] && s.y <= b.bb[3] && G.inni(b, s.x, s.y));
    if (!by || !passerer(s, by)) return true; return !ENHETER.some(q => q !== s && q.side !== s.side && levende(q) && !(q.sti && passerer(q, by)) && G.inni(by, q.x, q.y)); }); }
  // «Vaktlaget og 2. tropp»
  const liste = L => (L.length <= 1 ? (L[0] ? L[0].navn : 'Laget') : L.slice(0, -1).map(q => q.navn).join(', ') + ' og ' + L[L.length - 1].navn);
  // ETT tall for hva et sted krever (Strategi.anbefalt): det inntaket krever, og mer enn bygdevernet når det står
  const trengs = by => { let v = 0; try { const T = window.KrigSpill && KrigSpill.T && KrigSpill.T(); v = T && T.vern && T.vern[by.e.id] > 0 ? T.vern[by.e.id] : 0; } catch (e) { v = 0; }
    return window.Strategi && Strategi.anbefalt ? Strategi.anbefalt(G.minstFor(by.e.folk || 0), v) : Math.max(G.minstFor(by.e.folk || 0), v ? v + 1 : 0); };
  // for få til å ta stedet: én melding med alle egne lag i stedet og summen; ny melding når summen endrer seg (et lag til kommer fram)
  const FORFÅ = new Map();
  function forFåMeld(by, ny) { if (window.PÅ_OPPDRAG_I && PÅ_OPPDRAG_I(by.e.id)) return; // (20. des, prøvespilling: «For få til å ta Bryne: Vaktlaget har 4 mann der» om et lag som gikk gjennom Bryne på vei til Nærbø) – lag
    // som bare går gjennom stedet, prøver ikke å ta det
    const her = G.lagI(by, ENHETER.filter(s => s.side === 'blå' && !s.karakter)).filter(s => !passerer(s, by)), har = Math.floor(G.mann(her)), n = trengs(by);
    if (!ny && FORFÅ.get(by.e.id) === har) return; FORFÅ.set(by.e.id, har); if (!her.length) return;
    // (20. des: «Send flere lag» mens Vaktlaget alt var på vei dit) – lag som er på vei til stedet, nevnes
    const mål = q => (q.sti && q.sti.length ? q.sti[q.sti.length - 1] : q.ombord && q.avstigning ? [q.avstigning.x, q.avstigning.y] : null);
    const påVei = ENHETER.filter(q => { if (q.side !== 'blå' || q.karakter || q.spøkelse || !levende(q) || her.includes(q)) return false; const m = mål(q); return !!m && G.inni(by, m[0], m[1]); });
    const flere = !påVei.length ? ' Send flere lag.' : ` ${liste(påVei)} er på vei dit${har + Math.floor(G.mann(påVei)) >= n ? '' : ' – men det blir fortsatt for få: send flere lag'}.`;
    logg(`For få til å ta ${by.e.navn} (${nf.format(by.e.folk || 0)} innb.): ${her.length > 1 ? liste(her) + ' har til sammen' : her[0].navn + ' har'} ${har} mann der, det trengs minst ${n}.${flere}`); }
  function forFåSteg() { for (const [id] of FORFÅ) { const t = S.get(id); if (!t || !t.forFå || !t.inntar || t.inntar.side !== 'blå') FORFÅ.delete(id); }
    for (const by of byer()) { const t = S.get(by.e.id); if (t && t.forFå && t.inntar && t.inntar.side === 'blå' && FORFÅ.has(by.e.id)) forFåMeld(by, false); } }
  // to sider i stedet: si hvem den andre siden er (og om dere ser dem), høyst én gang i timen per sted så lenge det er de samme lagene
  const STRID = new Map();
  function stridMeld(by) { const inne = ENHETER.filter(s => levende(s) && !s.karakter && G.inni(by, s.x, s.y)), andre = inne.filter(s => s.side !== 'blå');
    if (!inne.some(s => s.side === 'blå')) { if (andre.some(s => synlig(s))) logg(`Kamp om ${by.e.navn}: ingen tar tettstedet mens begge sider er der.`); return; }
    const nøkkel = andre.map(s => s.navn).sort().join('|'), f = STRID.get(by.e.id); if (f && f.n === nøkkel && tid - f.t < 60) return; STRID.set(by.e.id, { n: nøkkel, t: tid });
    const sett = andre.filter(s => { try { return synlig(s); } catch (e) { return false; } }), usett = andre.length - sett.length;
    const hvemT = [sett.length ? liste(sett) + (sett[0].raid ? ' (røvere)' : sett.every(q => q.side === sett[0].side) ? ` (${hvem(sett[0].side)})` : '') : '', usett ? `${usett === 1 ? 'et lag' : usett + ' lag'} dere ikke ser` : ''].filter(Boolean).join(' og ');
    logg(`Kamp om ${by.e.navn}: ${hvemT || 'en fiende'} står også i tettstedet. Ingen tar det før den ene siden er slått ut eller har trukket seg.`); }

  // ---------- (kritikerløkka r3, Ingrid: «bykampen skjer utenfor bildet – ti mann falt mens kartet sto på leiren») KAMPEN OM EN BY ----------
  // Er det kamp om et tettsted dere holder (en motstanders angrepsgruppe går mot det, eller fiender står i stedet), står banneret #bykamp
  // øverst: hvem som angriper, styrkene på begge sider i og ved byen nå, og tapene siden kampen begynte – med «Vis» (kartet dit). Første
  // gang det skytes, stopper ⏭ / farten går ned én gang (hendelsen «alarm» med stedet, så kortet har «Vis»). Claudes forslag: BYKAMP.nær =
  // meter fra byens kant der fiender regnes med (de står og skyter inn), slutt = spillminutter uten fiender før kampen regnes som over.
  const BYKAMP = { nær: 1200, slutt: 20 };
  const midt = by => ({ x: (by.bb[0] + by.bb[2]) / 2, y: (by.bb[1] + by.bb[3]) / 2 });
  const iNærheten = (by, e) => e.x >= by.bb[0] - BYKAMP.nær && e.x <= by.bb[2] + BYKAMP.nær && e.y >= by.bb[1] - BYKAMP.nær && e.y <= by.bb[3] + BYKAMP.nær;
  const kjemper = e => levende(e) && Array.isArray(e.menn) && !e.trekker && !e.flykter && !(window.Terreng && Terreng.slattUt(e.menn));
  // angrepsgruppen (spill/eskalering-visning.js) som går mot dette stedet nå
  function gruppeMot(by) { const ES = window.EskaleringSpill && EskaleringSpill.S ? EskaleringSpill.S() : null; if (!ES || !ES.gruppe) return null;
    for (const side of Object.keys(ES.gruppe)) { const Gr = ES.gruppe[side]; if (Gr && Gr.mål && !Gr.mål.leir && Gr.mål.id === by.e.id && Gr.fase === 'angriper') return { side, Gr }; } return null; }
  // fiender (andre sider enn eieren) som kjemper i eller like ved byen: angrepsgruppens lag, og andre som står i stedet
  function fienderVed(by, eier) { const g = gruppeMot(by); return ENHETER.filter(e => e.side !== eier && kjemper(e) && !e.karakter && ((g && e.side === g.side && g.Gr.lag.includes(e.navn) && iNærheten(by, e)) || (!e.raid && G.inni(by, e.x, e.y)) || (e.skyterPå && [...e.skyterPå].some(b => b && b.side === eier && G.inni(by, b.x, b.y))))); }
  function kampOm(by, eier) { if (!eier) return false; const f = fienderVed(by, eier); if (!f.length) return false; if (gruppeMot(by)) return true;
    return f.some(e => (e.skyterPå && e.skyterPå.size) || ENHETER.some(s => s.side === eier && s.skyterPå && s.skyterPå.has(e))); }
  const KAMPER = new Map();
  const bkCss = document.createElement('style');
  bkCss.textContent = `#bykamp{ position:fixed; left:50%; transform:translateX(-50%); top:calc(var(--topp,58px) + 54px); z-index:9; display:none; max-width:min(620px,94vw); padding:6px 10px; background:#2a120d; border:1px solid #e0714f; color:#f3e3d6; font-size:14px; box-shadow:0 4px 14px rgba(0,0,0,.5); gap:6px 10px; align-items:center; justify-content:center; flex-wrap:wrap; }
#bykamp.på{ display:flex; } #bykamp b{ color:#ffb49a; } #bykamp small{ color:#e8d0c2; } #bykamp .tall{ display:block; color:#f0dfb4; }
#bykamp button{ background:#2a2318; border:1px solid var(--rule,#4a4030); color:var(--ink,#e7dcc3); min-height:34px; padding:2px 12px; font:inherit; font-size:13.5px; cursor:pointer; }
body.kort #bykamp{ top:calc(var(--topp,58px) + 42px); font-size:13px; padding:4px 8px; width:max-content; max-width:calc(100vw - 16px); box-sizing:border-box; } body.krig #bykamp, body.gaar #bykamp, body.foto #bykamp{ display:none; }`;
  document.head.appendChild(bkCss);
  const bk = document.createElement('div'); bk.id = 'bykamp'; bk.setAttribute('role', 'status'); document.body.appendChild(bk);
  let bkNøkkel = '', bkLukket = '';
  // kartet til byen (2D): hele byen og fiendene ved den i bildet
  function visBy(by) { const gå = () => { const f = fienderVed(by, 'blå'), xs = [by.bb[0], by.bb[2], ...f.map(e => e.x)], ys = [by.bb[1], by.bb[3], ...f.map(e => e.y)];
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); kam.x = (x0 + x1) / 2; kam.y = (y0 + y1) / 2;
      kam.m = Math.max(1.5, Math.min(40, Math.max(x1 - x0, y1 - y0) * 1.25 / Math.max(200, Math.min(VW, VH)))); skitten = true; };
    if (typeof på3d !== 'undefined' && på3d && typeof slå3d === 'function' && !(typeof R3 !== 'undefined' && R3 && R3.fot)) Promise.resolve(slå3d(false)).then(gå, gå); else gå(); }
  const levMenn = L => L.reduce((a, s) => a + s.menn.filter(m => m.hp > 0).length, 0);
  const HP_FØR = new WeakMap();
  function bykampSteg() { try { bykampSteg0(); } finally { for (const s of ENHETER) if (s && s.menn) for (const m of s.menn) HP_FØR.set(m, m.hp); } }
  function bykampSteg0() { if (!gAuto()) { bk.classList.remove('på'); return; } let vis = null;
    for (const id of [...KAMPER.keys()]) if (!byer().some(b => b.e.id === id)) KAMPER.delete(id);
    for (const by of byer()) { const t = S.get(by.e.id); if (!t || t.eier !== 'blå') { KAMPER.delete(by.e.id); continue; }
      const k0 = KAMPER.get(by.e.id), på = kampOm(by, 'blå');
      if (!på) { if (k0 && tid - k0.sist > BYKAMP.slutt) KAMPER.delete(by.e.id); else if (k0) vis = vis || { by, k: k0, rolig: true }; continue; }
      const våre = G.lagI(by, ENHETER.filter(s => s.side === 'blå' && levende(s) && !s.karakter)), deres = fienderVed(by, 'blå');
      const k = k0 || { start: tid, sist: tid, menn: new Map(), lag: new Set(), skudd: false, side: (gruppeMot(by) || {}).side || (deres[0] && deres[0].side) };
      // (11. des, Ingrid r4 #8: «ingen tap» mens loggen meldte en falt) – en mann som falt i samme øyeblikk som kampen ble kjent, telles
      // med helsa han hadde før (HP_FØR, lest hvert steg)
      k.sist = tid; for (const s of [...våre, ...deres]) { k.lag.add(s); for (const m of s.menn) if (!k.menn.has(m)) k.menn.set(m, { side: s.side, hp: HP_FØR.has(m) ? HP_FØR.get(m) : m.hp }); }
      // første skudd i byen: én stopp/nedbremsing med «Vis»
      if (!k.skudd && [...våre, ...deres].some(s => s.skyterPå && s.skyterPå.size)) { k.skudd = true; const c = midt(by);
        logg(`Kampen om ${by.e.navn} har begynt: ${hvem(k.side)} mot ${våre.length ? liste(våre) : 'garnisonen'}.`);
        try { window.dispatchEvent(new CustomEvent('riksbrudd-hendelse', { detail: { type: 'alarm', tekst: `kampen om ${by.e.navn} har begynt`, x: c.x, y: c.y } })); } catch (e) { /* eldre nettlesere */ } }
      KAMPER.set(by.e.id, k); if (!vis || vis.rolig) vis = { by, k, våre, deres }; }
    if (!vis) { bk.classList.remove('på'); bkNøkkel = ''; return; }
    const { by, k } = vis, våre = vis.våre || G.lagI(by, ENHETER.filter(s => s.side === 'blå' && levende(s) && !s.karakter)), deres = vis.deres || [];
    let vF = 0, vS = 0, dF = 0, dS = 0; for (const [m, f] of k.menn) { const vår = f.side === 'blå'; if (m.hp <= 0 && f.hp > 0) { if (vår) vF++; else dF++; } else if (m.hp > 0 && m.hp < 1 && f.hp >= 1) { if (vår) vS++; else dS++; } }
    const tapT = (f, s2) => (f || s2 ? [f ? f + ' falt' : '', s2 ? s2 + ' såret' : ''].filter(Boolean).join(', ') : 'ingen tap');
    const tittel = vis.rolig ? `Kampen om ${by.e.navn} har stilnet` : `Angrep på ${by.e.navn}`;
    const linje = vis.rolig ? `ingen fiender ved byen nå · hos oss i byen: ${tapT(vF, vS)} · hos dem: ${tapT(dF, dS)}`
      : `${hvem(k.side)}: ${deres.length === 1 ? 'ett lag' : deres.length + ' lag'}, ${levMenn(deres)} mann · våre i byen: ${våre.length === 1 ? 'ett lag' : våre.length + ' lag'}, ${levMenn(våre)} mann`;
    const tall = vis.rolig ? '' : `Tap siden kl. ${String(Math.floor(((6 + k.start / 60) % 24 + 24) % 24)).padStart(2, '0')}:${String(Math.floor((((k.start % 60) + 60) % 60))).padStart(2, '0')} – hos oss i byen: ${tapT(vF, vS)} · hos dem: ${tapT(dF, dS)}`;
    const nøkkel = [by.e.id, tittel, linje, tall].join('|'); if (bkLukket === by.e.id + '|' + k.start + (vis.rolig ? 'r' : '')) { bk.classList.remove('på'); return; }
    bk.classList.add('på'); plasserBk(); if (nøkkel === bkNøkkel || (window.pekerNede && pekerNede(bk))) return; bkNøkkel = nøkkel;
    const sp = document.createElement('span'), b = document.createElement('b'), sm = document.createElement('small'); b.textContent = tittel; sm.textContent = ' ' + linje; sp.append(b, sm);
    if (tall) { const t2 = document.createElement('small'); t2.className = 'tall'; t2.textContent = tall; sp.append(t2); }
    const vb = document.createElement('button'); vb.id = 'bykampvis'; vb.textContent = 'Vis'; vb.onclick = () => visBy(by);
    const lb = document.createElement('button'); lb.textContent = '×'; lb.setAttribute('aria-label', 'Lukk'); lb.onclick = () => { bkLukket = by.e.id + '|' + k.start + (vis.rolig ? 'r' : ''); bk.classList.remove('på'); };
    bk.replaceChildren(sp, vb, lb); }
  // under angrepsbanneret for leiren når begge står
  function plasserBk() { const a = document.getElementById('alarm'); if (a && a.classList.contains('på') && a.getClientRects().length && getComputedStyle(a).display !== 'none') { const r = a.getBoundingClientRect(); bk.style.top = Math.round(r.bottom + 6) + 'px'; } else bk.style.top = ''; }
  Takt.intervall(() => { try { bykampSteg(); } catch (e) { /* neste runde */ } }, 1000);
  Object.assign(window.GarnisonSpill, { BYKAMP, kampOm, fienderVed, bykamp: () => [...KAMPER.entries()].map(([id, k]) => ({ id, start: k.start, skudd: k.skudd })), bykampSteg, visBy });

  // ---------- panelene ----------
  KROKER.lagTekst.push(s => { const by = byFor(s); if (!by) return null; const t = G.tilstand(S, by.e.id);
    if (s.side === 'blå' && passerer(s, by)) return `på vei gjennom ${by.e.navn}`;
    return t.eier === s.side ? `garnison i ${by.e.navn}` + (s.side === 'blå' && s.garnisonHold === by.e.id && holder(s) ? ' · holder stillingen' : '') : t.inntar && t.inntar.side === s.side ? `tar ${by.e.navn} (${Math.round(100 * t.inntar.sek / R.innta)} %)` : s.side === 'blå' && window.SelskapSpill && SelskapSpill.oppdragFor && SelskapSpill.oppdragFor(by.e.id) ? `på oppdrag i ${by.e.navn}` : `i ${by.e.navn}`; });
  KROKER.info.push((o) => {
    if (o.lag === 'kraft') { const t = window.INFRA_TILSTAND ? Odeleggelse.tilstand(INFRA_TILSTAND, 'kraft', o.e.id) : 'hel', x = o.deler[0][0], y = o.deler[0][1];
      const n = byer().filter(by => Math.hypot((by.bb[0] + by.bb[2]) / 2 - x, (by.bb[1] + by.bb[3]) / 2 - y) <= R.strøm.radius).length;
      document.getElementById('hint').textContent = (t === 'hel' ? `Gir strøm til ${n} tettsted${n === 1 ? '' : 'er'} innen ${R.strøm.radius / 1000} km. ` : `Sabotert: tettstedene rundt får strøm bare fra andre kraftverk. `) + document.getElementById('hint').textContent;
      return; }
    if (o.lag !== 'tettsted') return;
    const t = G.tilstand(S, o.e.id), strøm = strømFor(o), sub = document.getElementById('psub');
    sub.textContent += ' · ' + eierTekst(t.eier) + (t.inntar ? ` (${t.inntar.side === 'blå' ? 'vi tar det' : hvem(t.inntar.side) + ' tar det'}: ${Math.round(100 * t.inntar.sek / R.innta)} %)` : '');
    const prod = G.rate(o.e.folk, R.produksjon, strøm), fs = G.rate(o.e.folk, R.forsterkning, strøm), gar = G.lagI(o, ENHETER.filter(s => s.side === t.eier && t.eier));
    document.getElementById('hint').textContent = `${strøm ? 'Har strøm' : 'Uten strøm (ingen hele kraftverk innen ' + R.strøm.radius / 1000 + ' km): ' + Math.round(R.strøm.uten * 100) + ' %'}. `
      + `Som ditt gir det ${nf.format(Math.round(prod * 10) / 10)} t olje i timen til basen og forsterker garnisonen med ${nf.format(Math.round(fs * 10) / 10)} mann i timen. `
      + (t.eier ? (gar.length ? 'Garnison: ' + gar.map(s => s.navn).join(', ') + '.' : 'Ingen garnison.') : '')
      // (flerspiller F2a) en annen spillers tettsted: si om du får ta det nå (bare i krig, og når eieren er pålogget)
      + (t.eier === 'blå' ? '' : spNavn(t.eier) && sperre(o, 'blå', t.eier) ? ' ' + sperre(o, 'blå', t.eier) : ' ' + kravTekst(o.e.folk || 0) + '.');
  });

  // ---------- tegning: omrisset i eierens farge, og inntak som en ring som fylles ----------
  KROKER.tegn.push((g, vx0, vy1) => {
    if (!INFRA) return; const m = kam.m, sx = X => (X - vx0) / m, sy = Y => (vy1 - Y) / m;
    g.save(); g.lineJoin = 'round';
    for (const by of byer()) { const t = S.get(by.e.id); if (!t || (!t.eier && !t.inntar)) continue;
      if (sx(by.bb[2]) < -20 || sx(by.bb[0]) > VW + 20 || sy(by.bb[1]) < -20 || sy(by.bb[3]) > VH + 20) continue;
      // (7. des, flerspiller med hele Norge: 990 tettsteder med eier ga 89 ms per bilde mot 25 uten) omrisset tegnes bare når tettstedet
      // er minst 12 piksler på skjermen (ellers sier merket nok), og punkter som ligger under 1,2 piksler fra forrige, hoppes over.
      // Tallene er Claudes forslag.
      if (t.eier && m < 600 && Math.max(by.bb[2] - by.bb[0], by.bb[3] - by.bb[1]) >= 12 * m) { g.beginPath();
        for (const a of by.deler) { let px = sx(a[0]), py = sy(a[1]); g.moveTo(px, py);
          for (let i = 2; i < a.length; i += 2) { const x = sx(a[i]), y = sy(a[i + 1]); if (Math.abs(x - px) < 1.2 && Math.abs(y - py) < 1.2 && i < a.length - 2) continue; g.lineTo(x, y); px = x; py = y; } g.closePath(); }
        g.globalAlpha = .12; g.fillStyle = sidefarge(t.eier, 'lys'); g.fill('evenodd'); g.globalAlpha = 1;
        g.strokeStyle = sidefarge(t.eier, 'sti'); g.lineWidth = 2; g.setLineDash([8, 4]); g.stroke(); g.setLineDash([]); }
      const x = sx((by.bb[0] + by.bb[2]) / 2) - 34, y = sy((by.bb[1] + by.bb[3]) / 2) - 4, r = 9;   // vimpelen ved navnet
      // runde 4: tettstedsmerket fra det felles merkesettet (spill/merker.js) i eierens farge – vimpelen bare som reserve
      if (window.Merker) Merker.tegn(g, x, y, { forhold: Merker.forhold(t.eier), slag: 'tettsted', farge: t.eier ? sidefarge(t.eier, 'farge') : 'rgba(40,34,26,.85)', r });
      else { g.fillStyle = t.eier ? sidefarge(t.eier, 'farge') : 'rgba(40,34,26,.85)'; g.strokeStyle = '#e7dcc3'; g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(x - 4, y + r); g.lineTo(x - 4, y - r); g.lineTo(x + 8, y - r + 4); g.lineTo(x - 4, y - r + 8); g.closePath(); g.fill(); g.stroke(); }
      if (t.inntar) { const p = t.inntar.sek / R.innta; g.strokeStyle = sidefarge(t.inntar.side, 'sti'); g.lineWidth = 3;
        g.beginPath(); g.arc(x, y, 14, -Math.PI / 2, -Math.PI / 2 + 6.283 * p); g.stroke(); }
    }
    g.restore();
  });
})();
