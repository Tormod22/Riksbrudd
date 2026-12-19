/* Riksbrudd – SJØEN i kartet (18. nov, nattarbeid; regler: spill/sjo.js). window.SjoSpill.
 * Båter kjøpes ved en kai nær leiren eller et tettsted du holder, seiler over sjøen mellom kaiene (ruta holder seg i vann), tar med lag
 * og varer, fisker, legger miner og kan senkes som sperring. Havner i tettsteder du holder, gir forsyninger som samler seg på kaia.
 * Ferjer kan tas ved ferjekaiene. Styres fra panelet «Sjø» (kommandolinja, Leir-menyen, eller trykk på en kai eller en båt i kartet).
 * Lagres per leir i «riksbrudd-sjo». I testene (navigator.webdriver) kommer ikke havnevarene av seg selv før SjoSpill.test = true.
 */
(function () {
  'use strict';
  // Felles tilfeldighet (M0 punkt 4, R16-E): alt som bestemmer hva som skjer, trekker fra verdens strøm (spill/tilfeldig.js),
  // så verden kan lagres og regnes likt på flere maskiner.
  const tilfV = (typeof Tilfeldig !== 'undefined' && Tilfeldig.verden) || Math.random;
  const SJ = window.Sjo; if (!SJ || typeof KROKER === 'undefined') return;
  const R = SJ.REGLER, TY = SJ.TYPER, NØKKEL = 'riksbrudd-sjo';
  const ut = { test: false }, auto = () => !navigator.webdriver || ut.test;
  let S = SJ.ny(), leirId = '', klar = false, endret = false, sistLagret = 0;
  // valgt: { båt } | { kai: i } | null. modus: 'kai' (neste trykk på en kai = mål), 'punkt' (neste trykk i sjøen = mål)
  let valg = null, modus = null, åpen = false, sistHtml = '', sistTegn = 0, kaiSjekket = false, havnKart = null, havnKartFor = null;
  const el = (t, a = {}, ...barn) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === 'klasse') e.className = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v); } e.append(...barn); return e; };
  const kn = (tekst, fn, a = {}) => { const b = el('button', a, tekst); b.onclick = e => { e.stopPropagation(); fn(); tegnPanel(true); }; return b; };
  const kr = v => (v >= 1e6 ? (v / 1e6).toFixed(v % 1e6 ? 1 : 0).replace('.', ',') + ' mill. kr' : Math.round(v / 1000) + ' 000 kr');
  const km = d => (d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(d < 10000 ? 1 : 0).replace('.', ',') + ' km');
  const tidTekst = min => (min < 60 ? Math.max(1, Math.round(min)) + ' min' : (min / 60).toFixed(min < 600 ? 1 : 0).replace('.', ',') + ' t');
  const spill = () => window.OppstartSpill && OppstartSpill.tilstand();
  const leir = () => { const O = spill(); return O && O.leir ? O.leir : null; };
  const K = () => (window.KaierSpill ? KaierSpill.data() : null);
  const infra = () => (typeof INFRA !== 'undefined' && INFRA ? INFRA : null);
  const vind = () => { const w = window.VAER && (VAER.vind !== undefined ? VAER.vind : VAER.regel && VAER.regel.vind); return typeof w === 'number' ? w : (w && w.fart) || (window.Vind3d && Vind3d.VIND && Vind3d.VIND.fart) || 0; };
  const betal = k => !!(window.OppstartSpill && OppstartSpill.betal(k));
  const merk = () => { endret = true; skitten = true; };

  // ---------- kaier, tettsteder og havner ----------
  function kai(i) { const k = K(); if (!k || i < 0 || i >= k.n) return null; return { i, x: k.x[i], y: k.y[i], t: k.t[i], l: k.l[i], størrelse: Kaier.størrelse(k.t[i], k.l[i]), navn: Kaier.navn(k, i) || Kaier.NAVN[k.t[i]] || 'Kai', tekst: Kaier.tekst(k, i) }; }
  const kaiNavn = i => { const q = kai(i); return q ? q.navn : 'sjøen'; };
  // avstand fra punktet til tettstedet (0 inne i det; ellers til nærmeste hjørne i omrisset)
  function tilBy(by, x, y) { if (window.Garnison && Garnison.inni(by, x, y)) return 0; let d = Infinity; for (const a of by.deler) for (let q = 0; q + 1 < a.length; q += 2) { const v = Math.hypot(a[q] - x, a[q + 1] - y); if (v < d) d = v; } return d; }
  function byerNær(x, y, r) { const I = infra(), utl = []; if (!I || !I.tettsted) return utl; for (const by of I.tettsted) { if (by.bb[0] > x + r || by.bb[2] < x - r || by.bb[1] > y + r || by.bb[3] < y - r) continue; const d = tilBy(by, x, y); if (d <= r) utl.push({ by, d }); } return utl.sort((a, b) => a.d - b.d); }
  const eier = by => (window.TETTSTEDER && window.Garnison ? Garnison.tilstand(TETTSTEDER, by.e.id).eier : null);
  // Hvorfor kan du kjøpe båt her? null = kan ikke.
  function kjøpGrunn(q) { const L = leir(); if (L && Math.hypot(q.x - L.x, q.y - L.y) <= R.kjøpLeir) return 'nær leiren'; const b = byerNær(q.x, q.y, R.kjøpBy).find(o => eier(o.by) === 'blå'); return b ? `i ${b.by.e.navn}, som du holder` : null; }
  const vedLeiren = (x, y) => { const L = leir(); return !!L && Math.hypot(x - L.x, y - L.y) <= R.leirKai; };
  // Havna til et tettsted: nærmeste store kai i tettstedet eller innen R.havnNær – ellers (runde 4) nærmeste middels kai, som gir mindre
  // (Sjo.REGLER.middelsHavn). Huskes per tettsted.
  function havnFor(by) { const k = K(); if (!k) return -1; if (havnKartFor !== k) { havnKart = new Map(); havnKartFor = k; } if (havnKart.has(by.e.id)) return havnKart.get(by.e.id);
    const best = { stor: -1, middels: -1 }, bd = { stor: Infinity, middels: Infinity };
    for (const i of Kaier.iBoks(k, by.bb[0] - R.havnNær, by.bb[2] + R.havnNær, by.bb[1] - R.havnNær, by.bb[3] + R.havnNær)) { const st = Kaier.størrelse(k.t[i], k.l[i]); if (st === 'liten') continue; const d = tilBy(by, k.x[i], k.y[i]); if (d <= R.havnNær && (d < bd[st] || (d === bd[st] && k.l[i] > k.l[best[st]]))) { bd[st] = d; best[st] = i; } }
    const i = best.stor >= 0 ? best.stor : best.middels; havnKart.set(by.e.id, i); return i; }
  let byKart = null, byKartFor = null;
  const byMedId = id => { const I = infra(); if (!I || !I.tettsted) return null; if (byKartFor !== I.tettsted) { byKart = new Map(I.tettsted.map(b => [b.e.id, b])); byKartFor = I.tettsted; } return byKart.get(id) || null; };
  // Havnene du holder: [{ id, navn, folk, kai, by }]
  function havner() { const utl = []; if (!window.TETTSTEDER || !K()) return utl; for (const [id, t] of TETTSTEDER) { if (!t || t.eier !== 'blå') continue; const by = byMedId(id); if (!by) continue; const i = havnFor(by); if (i >= 0) utl.push({ id, navn: by.e.navn, folk: by.e.folk || 0, kai: i, by, størrelse: Kaier.størrelse(K().t[i], K().l[i]) }); } return utl; }
  const havnVedKai = i => havner().find(h => h.kai === i) || null;

  // ---------- leirens lager ----------
  // Legg varene inn i leiren. Gir det som ikke fikk plass.
  function tilLeiren(v) { const rest = SJ.tomLast(), L = window.LeirSpill && LeirSpill.tilstand(), F = window.FolkSpill && FolkSpill.tilstand();
    for (const k of ['tre', 'betong', 'stål']) { const m = v[k] || 0; if (m <= 0) continue; const inn = L && window.Leir ? Leir.leggInn(L, k, m) : 0; rest[k] = m - inn; }
    if (v.drivstoff > 0) { const plass = L && window.Leir ? Math.max(0, Leir.kapasitet(L) - (L.drivstoff || 0)) : 0, inn = Math.min(plass, v.drivstoff); if (L) L.drivstoff = (L.drivstoff || 0) + inn; rest.drivstoff = v.drivstoff - inn; }
    if (v.rasjoner > 0) { if (F) F.mat += v.rasjoner; else rest.rasjoner = v.rasjoner; }
    if (L && LeirSpill.lagre) LeirSpill.lagre(); return rest; }

  // ---------- lag om bord ----------
  const egne = () => ENHETER.filter(s => s.side === 'blå' && levende(s) && !s.leirvakt);
  const omBord = b => ENHETER.filter(s => s.påBåt === b);
  // (kritikerløkka r3, Jonas: «båtpanelet sier bare at laget må stå innen 250 m – jeg fant ingen knapp for å gå om bord») et lag som sitter i et
  // kjøretøy ved båten, går av først; et lag lenger unna kan sendes til båten (sendTilBåt) og går om bord når det er framme (tilBåtSteg)
  function gåOmBord(s, b) { if (s.ombord) { if (Math.hypot(s.x - b.x, s.y - b.y) <= R.ombord && window.TropperSpill && TropperSpill.rett && TropperSpill.rett.gåAv) TropperSpill.rett.gåAv(s); if (s.ombord) { logg(`${s.navn} sitter i et kjøretøy – la dem gå av først.`); return false; } } const f = SJ.ombordFeil(s, b, omBord(b).length); if (f) { logg(`${s.navn}: ${f}`); return false; }
    s.påBåt = b; s.sti = null; s.x = b.x; s.y = b.y; s.siktSkitten = true; logg(`${s.navn} er om bord i ${b.navn}. Gi båten ordre – laget følger med.`); merk(); if (valgt === s) visPanel(); return true; }
  // nærmeste land ved punktet (laget skal ikke settes i vannet)
  async function landVed(x, y) { try { const v = await lagVindu([x - 400, y - 400, x + 400, y + 400], false); let best = null, bd = Infinity; for (let j = 0; j < v.h; j++) for (let i = 0; i < v.w; i++) { const c = v.K[j * v.w + i]; if (c === 3 || c === 255) continue; const cx = v.x0 + (i + .5) * v.r, cy = v.y0 - (j + .5) * v.r, d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = [cx, cy]; } } return bd <= 400 ? best : null; } catch (e) { return null; } }
  async function gåILand(s) { const b = s.påBåt; if (!b) return false; if (b.sti) { logg(`${b.navn} er underveis – vent til båten ligger ved kai.`); return false; } if (b.kai < 0) { logg(`${b.navn} ligger ikke ved en kai. Seil til en kai først.`); return false; }
    const p = (await landVed(b.x, b.y)) || [b.x + 8, b.y + 6]; if (s.påBåt !== b) return false; s.påBåt = null; s.x = p[0] + (tilfV() - .5) * 12; s.y = p[1] + (tilfV() - .5) * 12; s.sti = null; s.siktSkitten = true;
    // landgang: fienden i et tettsted like ved er ikke forberedt på folk fra sjøen
    const fi = byerNær(b.x, b.y, R.landgangNær).find(o => { const e = eier(o.by); return e && e !== 'blå'; });
    if (fi) { s.landgang = tid + R.landgangMin; logg(`${s.navn} går i land ved ${fi.by.e.navn}. Landgang fra sjøen: fienden er overrasket i ${R.landgangMin} minutter.`); } else logg(`${s.navn} har gått i land ved ${kaiNavn(b.kai)}.`);
    merk(); if (valgt === s) visPanel(); tegnPanel(true); return true; }
  // Claudes forslag: et lag innen TIL_BÅT meter kan sendes til båten fra båtpanelet og lagpanelet
  const TIL_BÅT = 15000;
  const kanTilBåt = e => !e.påBåt && !e.karakter && !(e.ombord && e.ombord.påBåt);
  const nærmestTilBåt = b => egne().filter(kanTilBåt).map(e => ({ e, d: Math.hypot(e.x - b.x, e.y - b.y) })).filter(o => o.d <= TIL_BÅT).sort((a, c) => a.d - c.d)[0] || null;
  async function sendTilBåt(s, b) { if (!s || !b || b.sti) return false; const p = (await landVed(b.x, b.y)) || [b.x, b.y]; s.tilBåt = b.id; s.tilBåtTid = tid;
    if (s.ombord && window.OMBORD_ORDRE) { window.OMBORD_ORDRE(s, p[0], p[1]); logg(`${s.navn} kjører til ${b.navn} og går om bord når de er framme.`); }
    else { try { await ordre(s, p[0], p[1]); } catch (e) { /* ordren feilet */ } if (!s.sti && Math.hypot(s.x - b.x, s.y - b.y) > R.ombord) { delete s.tilBåt; logg(`${s.navn} finner ingen rute til ${b.navn}.`); return false; }
      s.tilBåtSti = s.sti; logg(`${s.navn} går til ${b.navn} og går om bord når de er framme.`); }
    if (valgt === s) visPanel(); tegnPanel(true); return true; }
  KROKER.sim.push(() => { if (!klar) return; for (const s of ENHETER) { if (!s.tilBåt) continue; const b = S.båter.find(q => q.id === s.tilBåt);
    if (!b || b.sti || !levende(s) || s.påBåt || (s.sti && s.tilBåtSti && s.sti !== s.tilBåtSti)) { delete s.tilBåt; delete s.tilBåtSti; continue; }
    if (!s.sti && !s.planlegger && !(s.ombord && s.ombord.sti) && Math.hypot(s.x - b.x, s.y - b.y) <= R.ombord) { if (s.ombord && s.avstigning) continue; delete s.tilBåt; delete s.tilBåtSti; gåOmBord(s, b); tegnPanel(true); continue; }
    if (!s.sti && !s.planlegger && !s.ombord && !s.avstigning && tid - (s.tilBåtTid || 0) > 3) { delete s.tilBåt; delete s.tilBåtSti; logg(`${s.navn} kom ikke nær nok ${b.navn} (${km(Math.hypot(s.x - b.x, s.y - b.y))} unna – må være innen ${R.ombord} m).`); } } });
  KROKER.lagTekst.push(s => (s.tilBåt && !s.påBåt ? 'på vei til båten' : null));
  KROKER.kanOrdre.push(s => { if (!s.påBåt) return true; logg(`${s.navn} er om bord i ${s.påBåt.navn}: gi båten ordre, eller sett laget i land ved en kai.`); return false; });
  KROKER.lagTekst.push(s => (s.påBåt ? `om bord i ${s.påBåt.navn}` : s.landgang && tid < s.landgang ? 'landgang: fienden er overrasket' : null));
  KROKER.lagKnapper.push((s, H) => { if (!klar || s.side !== 'blå' || s.karakter) return; if (s.påBåt) { H.appendChild(knapp('Gå i land', false, () => { gåILand(s); })); return; }
    const b = S.båter.find(q => !q.sti && Math.hypot(q.x - s.x, q.y - s.y) <= R.ombord && omBord(q).length < TY[q.type].lag); if (b) { H.appendChild(knapp(`Om bord i ${b.navn}`, false, () => { gåOmBord(s, b); tegnPanel(true); })); return; }
    // (r3) en egen båt lenger unna: «Gå til Småbåt 1» – laget går dit og går om bord
    if (s.tilBåt || s.ombord) return; const n = S.båter.filter(q => !q.sti && omBord(q).length < TY[q.type].lag).map(q => ({ q, d: Math.hypot(q.x - s.x, q.y - s.y) })).filter(o => o.d <= TIL_BÅT).sort((a, c) => a.d - c.d)[0];
    if (n) { const bt = knapp(`Gå til ${n.q.navn} (${km(n.d)})`, false, () => { sendTilBåt(s, n.q); }); bt.title = `Laget går til båten og går om bord`; H.appendChild(bt); } });
  KROKER.ild.push((a, b) => (a.påBåt || b.påBåt || a.landgang || b.landgang ? SJ.ild(a, b, tid) : 1));

  // ---------- kjøretøy om bord (lekter og ferje) ----------
  const biler = () => window.KJORETOY || [];
  const kjOmBord = b => biler().filter(k => k.påBåt === b);
  function kjørOmBord(k, b) { const T = TY[b.type], si = t => { logg(`${k.navn}: ${t}`); return false; }; if (!T.kj) return si(`${T.navn.toLowerCase()} tar ikke kjøretøy – bruk lekter eller ferje.`); if (b.sti || b.kai < 0) return si('båten må ligge ved en kai.');
    if (kjOmBord(b).length >= T.kj) return si(`${b.navn} er full (${T.kj} kjøretøy).`); if (k.oppdrag) return si('kjøretøyet er på oppdrag.'); if (Math.hypot(k.x - b.x, k.y - b.y) > R.ombord) return si(`må stå innen ${R.ombord} m fra båten.`);
    if (k.sti && window.Kjoretoy) Kjoretoy.stopp(k); k.sti = null; k.påBåt = b; k.x = b.x; k.y = b.y; logg(`${k.navn} er kjørt om bord i ${b.navn}.`); merk(); return true; }
  async function kjørILand(k) { const b = k.påBåt; if (!b) return false; if (b.sti || b.kai < 0) { logg(`${b.navn} må ligge ved en kai før kjøretøyene kan kjøre i land.`); return false; } const p = (await landVed(b.x, b.y)) || [b.x + 10, b.y + 8]; if (k.påBåt !== b) return false;
    k.påBåt = null; k.x = p[0] + (tilfV() - .5) * 14; k.y = p[1] + (tilfV() - .5) * 14; k.sti = null; logg(`${k.navn} har kjørt i land ved ${kaiNavn(b.kai)}.`); merk(); tegnPanel(true); return true; }

  // ---------- Regionen (spill/region.js) ----------
  // Regionen frakter alt et tettsted gir, over land til leiren. For at havnebyene ikke skal gi dobbelt, gir sjøen da bare DET VEGEN
  // IKKE FÅR FRAM: er ruta truet eller stengt, legges mangelen på kaia, og du henter den med båt. Uten Regionen (og i testene): ukesvarene.
  let regTid = -1e9, regKart = null;
  function region() { if (!(window.RegionSpill && window.Region && RegionSpill.klar && RegionSpill.klar()) || (navigator.webdriver && !RegionSpill.test)) return null;
    if (!regKart || performance.now() - regTid > 3000) { regTid = performance.now(); try { regKart = RegionSpill.status(); } catch (e) { regKart = null; } } return regKart; }
  const tilVarer = g => ({ tre: g.tre || 0, betong: g.betong || 0, stål: g.stål || 0, drivstoff: g.diesel || 0, rasjoner: g.mat || 0 });
  function regMangel(q) { const st = { loj: q.b.loj, skatt: q.b.skatt, strøm: q.strøm, rute: q.rute.status, uro: q.b.uro, garnison: q.garnison, utenStrøm: window.Garnison ? Garnison.REGLER.strøm.uten : .4 }, folk = q.by.e.folk || 0;
    const full = tilVarer(Region.gir(folk, q.type, { ...st, rute: 'åpen' })), nå = tilVarer(Region.gir(folk, q.type, st)), mangel = {}; for (const k of SJ.VARER) mangel[k] = Math.max(0, full[k] - nå[k]); return { full, mangel, rute: q.rute.status }; }
  // Teksten om hvor varene i havna kommer fra (panelet).
  function havnForklaring(h) { const RK = region(), q = RK && RK.get(h.id); if (!RK) return `Varene samler seg her gjennom uka. Hent dem med båt – det ingen henter, kjøres landevegen en gang i uka, og da kommer bare halvparten fram.`;
    if (!q) return 'Regionen frakter varene herfra over land.'; const m = regMangel(q); return m.rute === 'åpen' ? `Vegen til leiren er åpen: Regionen frakter alt ${h.navn} gir, over land (se Region), og ingenting legges på kaia. Blir vegen truet eller stengt, havner det som ikke kommer fram, her – da henter du det med båt.` : `Vegen til leiren er ${m.rute}: det Regionen ikke får fram over land (${SJ.lastTekst(m.mangel)} per døgn), legges på kaia her. Hent det med båt.`; }

  // ---------- fiske fra kaia med folk ----------
  let leirKaiFor = null, leirKaiSvar = false;
  function leirHarKai() { const k = K(), L = leir(); if (!k || !L) return false; if (leirKaiFor !== k) { leirKaiFor = k; leirKaiSvar = !!Kaier.nær(k, L.x, L.y, R.leirKai); } return leirKaiSvar; }
  const ledige = () => { const F = window.FolkSpill && FolkSpill.tilstand(); return F ? F.personer.filter(p => p.oppgave === 'fri' && p.helse >= .4 && !p.karantene && !p.borte).length : 0; };
  const fiskere = () => (leirHarKai() ? Math.min(S.fiskere || 0, ledige()) : 0);
  function settFiskere(n) { S.fiskere = Math.max(0, Math.min(R.kaiFiske.maks, n)); merk(); }

  // ---------- isen (runde 4 del 2) ----------
  // Pakka «verden» (spill/verden.js + verden-visning.js) legger is på innsjøene etter lang kulde: Verden.islagtVann(V, moh, klasse) med
  // V = VerdenSpill.tilstand(). Sjøkartet har høyden i hver rute, så samme regel brukes rute for rute. Finnes ikke modulen: ingen is.
  function isFor() { const W = window.Verden, VS = window.VerdenSpill; if (!W || typeof W.islagtVann !== 'function' || !VS || typeof VS.tilstand !== 'function') return null;
    let V = null; try { V = VS.tilstand(); } catch (e) { V = null; } if (!V) return null; const Ri = W.REGLER && W.REGLER.is; if (Ri && !(V.frost >= Ri.båt)) return null;
    return moh => { try { return !!W.islagtVann(V, moh, 3); } catch (e) { return false; } }; }

  // ---------- seilas ----------
  // Seil båten til et punkt (kaiI = kaia der, eller -1 for et sted på sjøen). o.vindu: ferdig sjøkart (testene).
  async function seil(b, x, y, kaiI = -1, o = {}) { if (b.planlegger) return { feil: 'planlegger' }; const d = Math.hypot(x - b.x, y - b.y), si = t => { if (!o.stille) logg(`${b.navn}: ${t}`); return { feil: t }; };
    if (d < 30) return si('båten ligger der alt.'); if (d > R.maksSeilas) return si(`for langt i én seilas (over ${R.maksSeilas / 1000} km). Seil i etapper.`);
    if (window.OMRÅDE_OK && !OMRÅDE_OK(x, y)) return si('det ligger utenfor spillkartet.');
    if (kaiI >= 0) { const q = kai(kaiI); if (q && !SJ.passer(b.type, q.størrelse)) return si(`${TY[b.type].navn.toLowerCase()} trenger en ${TY[b.type].kai === 'stor' ? 'stor' : 'middels eller stor'} kai – ${q.navn} er for liten.`); }
    b.planlegger = true; if (!o.stille) logg(`${b.navn}: finner lei over sjøen …`);
    try { let r = null, N = SJ.nivå(d);
      for (let forsøk = 0; forsøk < 2; forsøk++) { const v = o.vindu || await lagVindu([Math.min(b.x, x) - N.pad, Math.min(b.y, y) - N.pad, Math.max(b.x, x) + N.pad, Math.max(b.y, y) + N.pad], false, N.zv);
        const ny = SJ.rute(v, b.x, b.y, x, y, { sperringer: S.sperringer, is: o.is === undefined ? isFor() : o.is }); if (!r || !r.sti || (ny.sti && ny.meter < r.meter)) r = ny;
        // trange sund forsvinner i det grove kartet: prøv en gang til med finere kart når turen ikke er for lang og ruta mangler
        // eller er en lang omveg
        if (o.vindu || N.zv >= 9 || d > 40000 || r.feil === 'sperret' || r.feil === 'is' || (r.sti && r.meter < d * 1.8)) break; N = { zv: N.zv + 1, pad: Math.min(Math.max(N.pad, 6000), 14000) }; }
      if (r.feil) return si(r.feil === 'sperret' ? 'leia er sperret av miner eller et vrak. Rydd sperringen eller velg et annet mål.' : r.feil === 'is' ? 'isen stenger – innsjøen er islagt. Vent på mildvær.' : r.feil === 'start' ? 'båten ligger ikke i sjøen.' : r.feil === 'mål' ? 'det er ikke sjø der.' : 'det går ingen lei over sjøen dit – båten kan ikke gå over land.');
      SJ.settRute(b, r.sti, kaiI); b.friFor = S.sperringer.filter(q => Math.hypot(q.x - b.x, q.y - b.y) <= q.r).map(q => q.id); merk(); if (!o.stille) logg(`${b.navn}: seiler til ${kaiI >= 0 ? kaiNavn(kaiI) : 'stedet på sjøen'}, ${km(r.meter)}, ca. ${tidTekst(r.meter / TY[b.type].fart / 60)}.`); return { meter: r.meter };
    } catch (e) { return si('fikk ikke hentet sjøkartet. Prøv igjen.'); } finally { b.planlegger = false; tegnPanel(true); } }

  // ---------- kjøp, ferje, last, fiske, sperring ----------
  function kjøp(type, i) { const q = kai(i); if (!q) return { feil: 'Finner ikke kaia.' }; if (!kjøpGrunn(q)) { const f = `Du kan bare kjøpe båt ved en kai innen ${km(R.kjøpLeir)} fra leiren eller ved et tettsted du holder.`; logg(f); return { feil: f }; }
    const r = SJ.kjøp(S, type, q, betal); if (r.feil) { logg(r.feil); return r; } logg(`Kjøpt: ${r.båt.navn} (${kr(TY[type].pris)}). Den ligger ved ${q.navn}.`); valg = { båt: r.båt }; merk(); return r; }
  const ferjeNøkkel = q => Math.round(q.x / 50) + ',' + Math.round(q.y / 50);
  // Er det en ferje å ta her? (ferjeterminal i kaidataene, eller en ferjekai fra vegdataene like ved)
  function ferjeHer(q) { if (q.størrelse !== 'stor' && q.t !== 4) return false; if (S.ferjerTatt.includes(ferjeNøkkel(q))) return false; if (q.t === 4) return true; const I = infra(); return !!(I && I.ferjekai && I.ferjekai.some(o => Math.hypot(o.deler[0][0] - q.x, o.deler[0][1] - q.y) <= 500)); }
  function taFerje(i) { const q = kai(i); if (!q || !ferjeHer(q)) return { feil: 'Ingen ferje å ta her.' }; const s = egne().find(e => !e.påBåt && Math.hypot(e.x - q.x, e.y - q.y) <= R.taFerje); if (!s) { const f = `Et av lagene dine må stå innen ${R.taFerje} m fra ferjekaia for å ta ferja.`; logg(f); return { feil: f }; }
    const b = SJ.nyBåt(S, 'ferje', q.x, q.y, i, `Ferja fra ${q.navn}`); S.ferjerTatt.push(ferjeNøkkel(q)); logg(`${s.navn} har tatt ferja ved ${q.navn}. Den er din nå: fire lag og mye last, men bare store kaier.`); valg = { båt: b }; merk(); return { båt: b }; }
  function lastOm(b) { const h = b.kai >= 0 ? havnVedKai(b.kai) : null, H = h && S.havner[h.id]; if (!H) { logg(`${b.navn}: ingen varer å laste her.`); return null; } const t = SJ.lastOm(b, H); logg(`${b.navn} har lastet ${SJ.lastTekst(t)} i ${h.navn}.`); merk(); return t; }
  function loss(b) { if (b.sti || !vedLeiren(b.x, b.y)) { logg(`${b.navn} må ligge ved en kai innen ${km(R.leirKai)} fra leiren for å losse til leiren.`); return null; } const v = SJ.loss(b), rest = tilLeiren(v); b.last = rest;
    const inn = Object.fromEntries(SJ.VARER.map(k => [k, (v[k] || 0) - (rest[k] || 0)])); logg(`${b.navn} har losset ${SJ.lastTekst(inn)} til leiren.` + (SJ.lastVekt(rest) > 0.01 ? ` Det var ikke plass til ${SJ.lastTekst(rest)} – det ligger igjen om bord.` : '')); merk(); return inn; }
  function fisk(b, på) { if (!TY[b.type].fiske) { logg(`${b.navn} kan ikke fiske.`); return; } if (b.sti) SJ.stopp(b); b.fisker = på === undefined ? !b.fisker : !!på; logg(b.fisker ? `${b.navn} fisker nå. Fangsten går rett til leiren når båten ligger innen ${km(R.leirKai)} fra den, ellers i lasterommet.` : `${b.navn} har sluttet å fiske.`); merk(); }
  function miner(b) { if (b.sti) { logg('Stopp båten først.'); return; } const r = SJ.leggMiner(S, b.x, b.y, betal); if (r.feil) { logg(r.feil); return; } logg(`${b.navn} har lagt miner (${kr(R.minePris)}). Ingen båter kommer forbi innen ${R.mineRadius} m – heller ikke dine egne.`); merk(); }
  function senk(b) { for (const k of kjOmBord(b)) { logg(`${k.navn} står om bord – kjør det i land først.`); return; } for (const s of omBord(b)) { logg(`${s.navn} er om bord – sett laget i land først.`); return; } const r = SJ.senk(S, b); if (r.feil) { logg(r.feil); return; } logg(`${b.navn} er senket. Vraket sperrer leia innen ${R.vrakRadius} m for godt.`); if (valg && valg.båt === b) valg = null; merk(); }
  function rydd(id) { const r = SJ.rydd(S, id, betal); if (r.feil) logg(r.feil); else { logg(`Minefeltet er ryddet (${kr(R.ryddPris)}).`); merk(); } }

  // ---------- tiden går ----------
  KROKER.sim.push(dt => { if (!klar) return; const k = K();
    // kaiene kan ha fått nye nummer (nye kartdata): finn kaia båten ligger ved på nytt
    if (k && !kaiSjekket) { kaiSjekket = true; for (const b of S.båter) if (!b.sti) { const f = Kaier.nær(k, b.x, b.y, 90); b.kai = f ? f.i : -1; } }
    for (const b of S.båter) {
      // lagene som sto om bord da spillet ble lagret
      if (b.lag) { for (const n of b.lag) { const s = ENHETER.find(e => e.navn === n && e.side === 'blå'); if (s) s.påBåt = b; } delete b.lag; }
      if (b.kj && biler().length) { for (const n of b.kj) { const k = biler().find(q => q.navn === n && q.side === 'blå'); if (k) k.påBåt = b; } delete b.kj; }
      if (b.sti) { const fr = SJ.steg(b, dt); skitten = true; endret = true;
        const sp = SJ.iSperring(S, b.x, b.y); if (sp && b.sti && !(b.friFor || []).includes(sp.id)) { SJ.stopp(b); logg(`${b.navn} stopper: ${sp.type === 'vrak' ? 'et vrak' : 'et minefelt'} sperrer leia.`); }
        if (fr === 'framme') { window.dispatchEvent(new CustomEvent('riksbrudd-hendelse', { detail: { type: 'båt', tekst: b.navn + ' er framme' } })); logg(b.kai >= 0 ? `${b.navn} ligger ved ${kaiNavn(b.kai)}.` : `${b.navn} er framme og ligger stille.`); tegnPanel(true); } }
      // (runde 4 del 2) skadde båter repareres ved en kai nær leiren
      if (!b.sti && b.kai >= 0 && b.hp !== undefined && b.hp < SJ.maksHp(b) && vedLeiren(b.x, b.y)) { b.hp = SJ.reparer(b, dt); endret = true; }
      if (b.fisker) { const f = SJ.fangst(b, dt, { vind: vind(), årstid: window.VAER && VAER.årstid }); if (f > 0) { const F = window.FolkSpill && FolkSpill.tilstand(); if (F && vedLeiren(b.x, b.y)) F.mat += f; else b.last.rasjoner += Math.min(f, SJ.ledig(b) / R.vekt.rasjoner); b.fangst = (b.fangst || 0) + f; endret = true; } } }
    for (const s of ENHETER) { const b = s.påBåt; if (!b) continue; if ((!S.båter.includes(b) && !S.frakt.includes(b)) || !levende(s)) { s.påBåt = null; continue; } if (s.x !== b.x || s.y !== b.y) { s.x = b.x; s.y = b.y; s.siktSkitten = true; } s.sti = null; s.retning = b.retning; }
    for (const k of biler()) { const b = k.påBåt; if (!b) continue; if (!S.båter.includes(b)) { k.påBåt = null; continue; } if (k.sti) { if (window.Kjoretoy) Kjoretoy.stopp(k); k.sti = null; logg(`${k.navn} står om bord i ${b.navn} – kjør i land ved en kai først.`); } k.x = b.x; k.y = b.y; k.retning = b.retning; }
    // folk fra leiren fisker fra kaia
    { const n = fiskere(); if (n > 0) { const F = FolkSpill.tilstand(), f = SJ.kaiFangst(n, dt, { vind: vind(), årstid: window.VAER && VAER.årstid }); if (f > 0) { F.mat += f; S.kaiFangst = (S.kaiFangst || 0) + f; } } }
    // havnene. Med Regionen: det vegen ikke får fram, legges på kaia. Ellers: varene samler seg, og en gang i uka kjøres resten landevegen
    const RK = region(); if (RK) { for (const h of havner()) { const q = RK.get(h.id); if (!q) continue; const m = regMangel(q), f = h.størrelse === 'middels' ? R.middelsHavn : 1, skal = o => Object.fromEntries(SJ.VARER.map(v => [v, (o[v] || 0) * f]));
          if (SJ.lastVekt(m.mangel) > 0) { SJ.havnMangel(S, h.id, skal(m.mangel), skal(m.full), dt); endret = true; } } S.sistHavn = null; }
    else if (auto()) { const H = havner(); if (H.length) { SJ.havnSteg(S, H, dt); endret = true; if (S.sistHavn === null) S.sistHavn = tid;
        if (tid - S.sistHavn >= R.havnDøgn * 1440) { S.sistHavn = tid; const v = SJ.havnLandeveg(S, H.map(h => h.id)); if (SJ.lastVekt(v) > 0.05) { const rest = tilLeiren(v); const inn = Object.fromEntries(SJ.VARER.map(q => [q, (v[q] || 0) - (rest[q] || 0)]));
            logg(`Ukas varer fra ${H.length === 1 ? 'havna i ' + H[0].navn : H.length + ' havner'} som ingen båt hentet, kom landevegen: ${SJ.lastTekst(inn)} (halvparten gikk tapt på vegen).`); } } } else S.sistHavn = null; }
    const nå = performance.now(); if (endret && nå - sistLagret > 5000) lagre(); if (åpen && nå - sistTegn > 1000) tegnPanel(); });

  // ---------- fiendens forsyning sjøvegen ----------
  // Havnebyer andre holder nær leiren får en forsyningsbåt annethvert døgn. Sperrer du leia (miner, vrak), kommer den ikke fram:
  // garnisonen er avskåret og treffer dårligere til neste båt kommer igjennom. Skjer ikke av seg selv i testene.
  let fraktTeller = 0, fraktOpptatt = false, avskåret = [];
  function fiendeHavner() { const L = leir(), utl = []; if (!L || !window.TETTSTEDER || !K()) return utl; for (const [id, t] of TETTSTEDER) { if (!t || !t.eier || t.eier === 'blå') continue; const by = byMedId(id); if (!by) continue; const i = havnFor(by); if (i < 0) continue; const q = kai(i), d = Math.hypot(q.x - L.x, q.y - L.y); if (d <= R.frakt.innen) utl.push({ id, navn: by.e.navn, side: t.eier, kai: i, by, d }); }
    return utl.sort((a, b) => a.d - b.d).slice(0, R.frakt.maks); }
  const sideNavn = side => (window.Fraksjoner && Fraksjoner.FRAKSJONER && Fraksjoner.FRAKSJONER[side] ? Fraksjoner.FRAKSJONER[side].navn : side === 'rød' ? 'de røde' : 'de grønne');
  function oppdaterAvskåret() { avskåret = []; for (const [id, st] of Object.entries(S.fiende)) { if (!st.avskåret) continue; const by = byMedId(+id) || byMedId(id), t = by && window.TETTSTEDER && TETTSTEDER.get(by.e.id); if (by && t && t.eier && t.eier !== 'blå') avskåret.push(by); else st.avskåret = false; } }
  async function sendFrakt(h, o = {}) { if (fraktOpptatt) return null; fraktOpptatt = true; const st = SJ.fraktBy(S, h.id, tid), k = K(), q = kai(h.kai); st.underveis = true;
    try { // startkaier: 6–25 km unna, en ny for hver gang
      const [d0, d1] = R.frakt.fra, kand = Kaier.iBoks(k, q.x - d1, q.x + d1, q.y - d1, q.y + d1).filter(i => { const d = Math.hypot(k.x[i] - q.x, k.y[i] - q.y); return d >= d0 && d <= d1; }); st.nr = (st.nr || 0) + 1;
      let sperret = false; for (let f = 0; f < Math.min(3, kand.length); f++) { const i = kand[(st.nr * 7 + f * 3) % kand.length], d = Math.hypot(k.x[i] - q.x, k.y[i] - q.y), N = SJ.nivå(d);
        const v = o.vindu || await lagVindu([Math.min(k.x[i], q.x) - N.pad, Math.min(k.y[i], q.y) - N.pad, Math.max(k.x[i], q.x) + N.pad, Math.max(k.y[i], q.y) + N.pad], false, N.zv), r = SJ.rute(v, k.x[i], k.y[i], q.x, q.y, { sperringer: S.sperringer, is: isFor() });
        if (r.sti) { const b = { id: 'f' + h.id, type: 'frakt', hp: R.fiendeBåt.hp, navn: 'Forsyningsbåt', side: h.side, by: h.id, byNavn: h.navn, x: k.x[i], y: k.y[i], kai: -1, sti: r.sti, seg: 0, mål: h.kai, retning: 0, last: SJ.tomLast() }; S.frakt.push(b); endret = true; return b; }
        if (r.feil === 'sperret') sperret = true; }
      // ingen lei: sperret = fienden er avskåret; ellers (innsjø, ingen kaier) prøves det igjen senere uten virkning
      if (sperret) { SJ.fraktSvar(S, h.id, tid, false); oppdaterAvskåret(); logg(`Forsyningsbåten til ${h.navn} kom ikke forbi sperringen. Garnisonen til ${sideNavn(h.side)} der er avskåret og treffer dårligere.`); }
      else { st.underveis = false; st.neste = tid + R.frakt.hverDøgn * 1440; } endret = true; return null;
    } catch (e) { st.underveis = false; st.neste = tid + 120; return null; } finally { fraktOpptatt = false; } }
  const serFrakt = b => S.båter.some(q => Math.hypot(q.x - b.x, q.y - b.y) < 3000) || ENHETER.some(s => s.side === 'blå' && levende(s) && Math.abs(s.x - b.x) < 6000 && Math.abs(s.y - b.y) < 6000 && ser(s, b.x, b.y));
  KROKER.sim.push(dt => { if (!klar) return;
    for (let q = S.frakt.length - 1; q >= 0; q--) { const b = S.frakt[q], fr = SJ.steg(b, dt), sp = SJ.iSperring(S, b.x, b.y); skitten = true;
      // fiendens lag om bord i en båt (runde 4): i land ved kaia, eller senket av en sperring
      if (b.ai) { if (sp) senket(b, null, sp.type === 'vrak' ? 'gikk på et vrak' : 'gikk på en mine'); else if (fr === 'framme') { S.frakt.splice(q, 1); iLandAI(b); } continue; }
      if (sp) { S.frakt.splice(q, 1); SJ.fraktSvar(S, b.by, tid, false); oppdaterAvskåret(); logg(`En forsyningsbåt på veg til ${b.byNavn} ${sp.type === 'vrak' ? 'gikk på vraket' : 'gikk på en mine'} og sank. Garnisonen der er avskåret.`); endret = true; continue; }
      if (fr === 'framme') { S.frakt.splice(q, 1); const var0 = (S.fiende[b.by] || {}).avskåret; SJ.fraktSvar(S, b.by, tid, true); oppdaterAvskåret(); if (var0) logg(`En forsyningsbåt kom fram til ${b.byNavn}. Garnisonen der er ikke lenger avskåret.`); endret = true; } }
    if (!auto()) return; fraktTeller += dt; if (fraktTeller < 30) return; fraktTeller = 0;
    const H = fiendeHavner(); for (const h of H) { const st = SJ.fraktBy(S, h.id, tid); if (!st.underveis && tid >= st.neste) { sendFrakt(h); break; } }
    // byer som ikke lenger er fiendens, glemmes
    for (const id of Object.keys(S.fiende)) if (!H.some(h => String(h.id) === id)) { if (!S.frakt.some(b => String(b.by) === id)) delete S.fiende[id]; } oppdaterAvskåret(); });
  KROKER.ild.push(a => (avskåret.length && a.side !== 'blå' && window.Garnison && avskåret.some(by => Garnison.inni(by, a.x, a.y)) ? R.frakt.avskåret : 1));
  KROKER.lagTekst.push(s => (avskåret.length && s.side !== 'blå' && avskåret.some(by => Garnison.inni(by, s.x, s.y)) ? 'avskåret fra sjøen: treffer dårligere' : null));

  // ---------- fiendens båter kan senkes med ild og bordes (runde 4) ----------
  // Et eget lag som ser en fiendebåt innen R.fiendeBåt.rekkevidde, skyter på den hvert spillminutt (KROKER.ild gjelder: om bord treffer
  // dårlig, ammunisjon og stridsregler teller). Båten har helse; senkes den, er forsyningen tapt (garnisonen avskåret), og soldater om bord
  // mister halvparten. En egen båt med et lag om bord innen R.fiendeBåt.bord fra en forsyningsbåt, border den og tar lasten.
  let ildAkk = 0;
  const friske = s => s.menn.filter(m => m.hp >= 1).length;
  function ildFaktor(s, mål) { let f = 1; for (const fn of KROKER.ild) { try { const v = fn(s, mål); if (typeof v === 'number' && isFinite(v)) f *= v; } catch (e) { /* kroken kjenner ikke båter */ } } return Math.max(0, Math.min(3, f)); }
  function skyttereMot(b) { const r = R.fiendeBåt.rekkevidde, mål = { navn: b.navn, side: b.side, x: b.x, y: b.y, påBåt: b, menn: [], båt: true }, utl = [];
    for (const s of ENHETER) { if (s.side !== 'blå' || !levende(s) || s.karakter || s.ombord || Math.abs(s.x - b.x) > r || Math.abs(s.y - b.y) > r || Math.hypot(s.x - b.x, s.y - b.y) > r) continue;
      // om bord ser de båten, og så nær (150 m) ser alle den – ellers siktfeltet til laget
      let ser1 = !!s.påBåt || Math.hypot(s.x - b.x, s.y - b.y) <= 150; if (!ser1) try { ser1 = ser(s, b.x, b.y); } catch (e) { ser1 = false; } if (!ser1) continue; const n = friske(s); if (n) utl.push({ menn: n, faktor: ildFaktor(s, mål), lag: s }); }
    return utl; }
  function senket(b, lag, hvordan) { const i = S.frakt.indexOf(b); if (i >= 0) S.frakt.splice(i, 1); endret = true; skitten = true;
    if (b.ai) { const om = ENHETER.filter(e => e.påBåt === b); for (const s of om) { s.påBåt = null; const lev = s.menn.filter(m => m.hp > 0).sort((a, c) => a.hp - c.hp); lev.slice(0, SJ.drukner(lev.length)).forEach(m => { m.hp = 0; }); s.siktSkitten = true; if (s.ai) { s.ai.neste = 0; s.ai.mål = null; }
        landVed(b.x, b.y).then(p => { if (p && !s.påBåt) { s.x = p[0]; s.y = p[1]; s.siktSkitten = true; } }); }
      logg(`${b.navn} ${hvordan || `er senket av ${lag ? lag.navn : 'lagene dine'}`}.` + (om.length ? ` ${om.map(e => e.navn).join(' og ')} svømte i land med tap.` : '')); return; }
    SJ.fraktSvar(S, b.by, tid, false); oppdaterAvskåret(); logg(`${lag ? lag.navn : 'Lagene dine'} har senket forsyningsbåten til ${b.byNavn}. Garnisonen til ${sideNavn(b.side)} der er avskåret.`); }
  function bord(q, f) { const i = S.frakt.indexOf(f); if (i < 0) return null; S.frakt.splice(i, 1); const haug = SJ.fraktLast(), fikk = SJ.lastOm(q, haug); SJ.fraktSvar(S, f.by, tid, false); oppdaterAvskåret(); q.jakter = null; endret = true; skitten = true;
    const lag = omBord(q)[0]; logg(`${lag ? lag.navn : 'Laget'} bordet forsyningsbåten til ${f.byNavn} fra ${q.navn} og tok lasten: ${SJ.lastTekst(fikk)}.` + (SJ.lastVekt(haug) > 0.5 ? ` Resten (${SJ.lastTekst(haug)}) fikk ikke plass og gikk over bord.` : '') + ` Mannskapet ble satt i land, og garnisonen i ${f.byNavn} er avskåret.`);
    window.dispatchEvent(new CustomEvent('riksbrudd-hendelse', { detail: { type: 'båt', tekst: 'Forsyningsbåten er bordet' } })); return fikk; }
  // en egen båt jakter en fiendebåt: ny lei mot der den er nå, høyst hvert annet spillminutt
  function jakt(q) { const f = S.frakt.find(b => b.id === q.jakter); if (!f) { q.jakter = null; return; } if (q.planlegger) return;
    const e = q.sti && q.sti[q.sti.length - 1]; if (Math.hypot(f.x - q.x, f.y - q.y) <= R.fiendeBåt.bord) { if (q.sti) SJ.stopp(q); return; }
    if (e && Math.hypot(e[0] - f.x, e[1] - f.y) < 150) return; if (tid - (q.jaktTid || -1e9) < 2) return; q.jaktTid = tid;
    // sikt litt foran båten den jakter (dit den er om ett minutt)
    const n = f.sti && f.sti[f.seg + 1], dx = n ? n[0] - f.x : 0, dy = n ? n[1] - f.y : 0, d = Math.hypot(dx, dy) || 1, fram = Math.hypot(f.x - q.x, f.y - q.y) < 400 ? 0 : Math.min(d, TY[f.type].fart * 60);
    seil(q, f.x + dx / d * fram, f.y + dy / d * fram, -1, { stille: true }).then(r => { if (r && r.feil && !/ligger der alt/.test(r.feil) && q.jakter === f.id) { q.jakter = null; logg(`${q.navn} gir opp jakten: ${r.feil}`); } }); }
  function startJakt(q, f) { if (!omBord(q).length) { logg(`${q.navn}: ta et lag om bord først – det er laget som border.`); return false; } q.jakter = f.id; q.jaktTid = -1e9; q.fisker = false; logg(`${q.navn} setter kurs mot ${f.navn.toLowerCase()} ${f.byNavn ? 'til ' + f.byNavn : ''}.`); jakt(q); merk(); return true; }
  KROKER.sim.push(dt => { if (!klar || (!S.frakt.length && !S.båter.some(q => q.jakter))) return;
    // bording sjekkes hvert steg (båtene går fort forbi hverandre), ilden en gang i spillminuttet
    for (const f of S.frakt.slice()) if (f.type === 'frakt' && !f.ai) for (const q of S.båter) if (SJ.kanBorde(q, omBord(q).length, f)) { bord(q, f); break; }
    ildAkk += dt; if (ildAkk < 1) return; const d = Math.min(ildAkk, 10); ildAkk = 0; ildSteg(d);
    for (const q of S.båter) if (q.jakter) jakt(q); });
  // Ett spillminutt (d) med ild: lagene dine mot fiendens båter, og (runde 4 del 2) fiendens båter tilbake mot dine båter og lag.
  function ildSteg(d) { const ut = { mot: 0, tilbake: 0 };
    for (const f of S.frakt.slice()) { if (!S.frakt.includes(f)) continue;
      if (serFrakt(f)) { const sk = skyttereMot(f); if (sk.length) { ut.mot++; const r = SJ.skadBåt(f, sk, d); if (r) f.beskutt = tid; if (r === 'senket') { senket(f, sk[0].lag); continue; } } }
      if (skytTilbake(f, d)) ut.tilbake++; }
    return ut; }
  // Fiendens båt skyter på det nærmeste innen rekkevidden: en av dine båter, eller et lag på land den ser (R.mot.ser). Skytterne er laget om
  // bord (AI-båten) eller forsyningsbåtens mannskap (R.mot.mannskap). KROKER.ild gjelder (om bord skyter dårlig, mål på båt treffes dårlig).
  const meldt = new Map();
  function meldBeskutt(navn, f) { const t = meldt.get(navn); if (t !== undefined && tid - t < 10) return; meldt.set(navn, tid); logg(`${navn} er under ild fra ${f.ai ? f.navn.toLowerCase() : 'forsyningsbåten til ' + f.byNavn}!`); }
  function skytTilbake(f, d) { const r = R.fiendeBåt.rekkevidde, om = f.ai ? ENHETER.filter(e => e.påBåt === f && levende(e)) : [];
    const n = f.ai ? om.reduce((a, s) => a + friske(s), 0) : R.mot.mannskap; if (!n) return null;
    let mål = null, md = Infinity;
    for (const q of S.båter) { const dd = Math.hypot(q.x - f.x, q.y - f.y); if (dd <= r && dd < md) { md = dd; mål = { båt: q }; } }
    for (const s of ENHETER) { if (s.side !== 'blå' || !levende(s) || s.påBåt || s.ombord || s.karakter || s.leirvakt) continue; const dd = Math.hypot(s.x - f.x, s.y - f.y); if (dd > Math.min(r, R.mot.ser) || dd >= md) continue; md = dd; mål = { lag: s }; }
    if (!mål) return null;
    const skytter = om[0] || { navn: f.navn, side: f.side, x: f.x, y: f.y, påBåt: f, menn: [] }, offer = mål.båt ? { navn: mål.båt.navn, side: 'blå', x: mål.båt.x, y: mål.båt.y, påBåt: mål.båt, menn: [], båt: true } : mål.lag, faktor = ildFaktor(skytter, offer);
    if (mål.båt) { const q = mål.båt, res = SJ.skadBåt(q, [{ menn: n, faktor }], d); if (res) { meldBeskutt(q.navn, f); endret = true; skitten = true; } if (res === 'senket') egenSenket(q, f); return res; }
    const s = mål.lag; s.båtTreff = (s.båtTreff || 0) + SJ.treffPåLag(n, faktor, d); let treff = 0;
    while (s.båtTreff >= 1) { s.båtTreff -= 1; const lev = s.menn.filter(m => m.hp > 0); if (!lev.length) break; const m = lev.find(q => q.hp >= 1) || lev[0]; m.hp = m.hp >= 1 ? .5 : 0; treff++; }
    if (treff) { s.beskuttTid = tid; s.siktSkitten = true; skitten = true; meldBeskutt(s.navn, f); if (valgt === s) visPanel(); } return treff ? 'truffet' : 'bom'; }
  // Din båt synker: laget om bord svømmer i land (SJ.drukner av de levende drukner, de sårede først), kjøretøy og last går ned.
  function egenSenket(q, f) { const i = S.båter.indexOf(q); if (i < 0) return; S.båter.splice(i, 1); if (valg && valg.båt === q) valg = null; endret = true; skitten = true;
    const om = omBord(q), tap = [], kj = kjOmBord(q);
    for (const s of om) { s.påBåt = null; s.sti = null; s.x = q.x; s.y = q.y; s.siktSkitten = true; const lev = s.menn.filter(m => m.hp > 0).sort((a, c) => a.hp - c.hp), n = SJ.drukner(lev.length); lev.slice(0, n).forEach(m => { m.hp = 0; }); tap.push(`${s.navn} mistet ${n}`);
      landVed(q.x, q.y).then(p => { if (p && !s.påBåt) { s.x = p[0] + (tilfV() - .5) * 12; s.y = p[1] + (tilfV() - .5) * 12; s.siktSkitten = true; } }); }
    for (const k of kj) { const j = (window.KJORETOY || []).indexOf(k); if (j >= 0) KJORETOY.splice(j, 1); k.påBåt = null; if (window.Kjoretoy && k.sti) Kjoretoy.stopp(k); }
    logg(`${q.navn} er senket${f ? ` av ${f.ai ? f.navn.toLowerCase() : 'forsyningsbåten til ' + f.byNavn}` : ''}. Lasten er tapt.` + (om.length ? ` ${om.map(s => s.navn).join(' og ')} svømte i land (${tap.join(', ')}).` : '') + (kj.length ? ` ${kj.map(k => k.navn).join(' og ')} gikk ned med båten.` : ''));
    window.dispatchEvent(new CustomEvent('riksbrudd-hendelse', { detail: { type: 'båt', tekst: q.navn + ' er senket' } })); lagre(); tegnPanel(true); }

  // ---------- fiendens lag tar båt (runde 4) ----------
  // Et lag fra AI-en (s.ai) på marsj mot et mål der sjøvegen er mye kortere enn vegen (Sjo.aiTarBåt), med en kai nær seg og en nær målet:
  // laget går til kaia, går om bord i en båt av samme slag som spillerens (sjark), seiler (samme sjøkart og sperringer), og går i land ved
  // kaia nær målet; der tar AI-en over igjen. Høyst én båt per side om gangen. Bare når AI-en er på, og ikke av seg selv i testene.
  let aiAkk = 0, aiNr = 0; const aiOpptatt = new Set();
  KROKER.sim.push(dt => { if (!klar || !auto() || !window.AI || !AI.på) return; aiAkk += dt; if (aiAkk < R.aiBåt.hver) return; aiAkk = 0; aiSteg(); });
  function aiSteg(tving) { const k = K(); if (!k) return null;
    // lag som går mot kaia: om bord når de er framme, ellers gi opp etter en stund
    for (const s of ENHETER) { const p = s.båtPlan; if (!p) continue; if (!levende(s)) { delete s.båtPlan; continue; } if (s.ai) s.ai.neste = Math.max(s.ai.neste || 0, 1800);
      if (Math.hypot(s.x - p.ax, s.y - p.ay) <= R.aiBåt.ombord) { gåOmAI(s, p); continue; }
      if (tid - p.t > R.aiBåt.gåTil || (!s.sti && !s.planlegger)) { delete s.båtPlan; if (s.ai) s.ai.neste = 0; } }
    if (aiOpptatt.size) return null;
    for (const s of ENHETER) { if (!s.ai || s.side === 'blå' || !levende(s) || s.påBåt || s.ombord || s.båtPlan || s.planlegger || !s.sti || !s.ai.mål || (!tving && s.ai.ingenBåt && tid < s.ai.ingenBåt)) continue;
      if (S.frakt.filter(b => b.ai && b.side === s.side).length + ENHETER.filter(e => e.båtPlan && e.side === s.side).length >= R.aiBåt.maks) continue;
      const [mx, my] = s.ai.mål; if (Math.hypot(mx - s.x, my - s.y) < R.aiBåt.minst) continue;
      const a = Kaier.nær(k, s.x, s.y, R.aiBåt.kai), b = Kaier.nær(k, mx, my, R.aiBåt.kai); if (!a || !b || a.i === b.i) continue;
      const veg = SJ.igjenAvSti(s.sti, s.seg || 0, s.x, s.y), anslag = a.d + Math.hypot(k.x[a.i] - k.x[b.i], k.y[a.i] - k.y[b.i]) + b.d;
      if (!SJ.aiTarBåt(veg, anslag)) { s.ai.ingenBåt = tid + 60; continue; }
      return planAI(s, a.i, b.i, veg, [mx, my]); }
    return null; }
  async function planAI(s, ia, ib, veg, mål, o = {}) { aiOpptatt.add(s); try { const k = K(), ax = k.x[ia], ay = k.y[ia], bx = k.x[ib], by = k.y[ib], d = Math.hypot(bx - ax, by - ay), N = SJ.nivå(d);
      const v = o.vindu || await lagVindu([Math.min(ax, bx) - N.pad, Math.min(ay, by) - N.pad, Math.max(ax, bx) + N.pad, Math.max(ay, by) + N.pad], false, N.zv), r = SJ.rute(v, ax, ay, bx, by, { sperringer: S.sperringer, is: o.is === undefined ? isFor() : o.is });
      if (!r.sti || !SJ.aiTarBåt(veg, r.meter + Math.hypot(s.x - ax, s.y - ay))) { if (s.ai) s.ai.ingenBåt = tid + 120; return { feil: r.feil || 'lønner seg ikke' }; }
      if (!levende(s) || s.påBåt) return { feil: 'laget er borte' }; s.båtPlan = { ax, ay, ia, ib, sti: r.sti, meter: r.meter, mål, t: tid }; if (s.ai) s.ai.neste = 1800;
      if (Math.hypot(s.x - ax, s.y - ay) > R.aiBåt.ombord) ordre(s, ax, ay, true);
      if (synlig(s)) logg(`${s.navn} går mot ${kaiNavn(ia)} – det ser ut som de vil ta båt.`); return { plan: s.båtPlan };
    } catch (e) { if (s.ai) s.ai.ingenBåt = tid + 120; return { feil: e.message }; } finally { aiOpptatt.delete(s); } }
  function gåOmAI(s, p) { delete s.båtPlan; const b = { id: 'a' + (++aiNr), type: R.aiBåt.type, ai: true, navn: `Båten til ${sideNavn(s.side)}`, side: s.side, x: p.ax, y: p.ay, kai: -1, sti: p.sti, seg: 0, mål: p.ib, retning: 0, last: SJ.tomLast(), hp: SJ.maksHp({ type: R.aiBåt.type }), målXY: p.mål, byNavn: '' };
    S.frakt.push(b); s.påBåt = b; s.sti = null; s.x = b.x; s.y = b.y; s.siktSkitten = true; if (s.ai) s.ai.neste = 1e9; endret = true; skitten = true;
    if (synlig(s) || serFrakt(b)) logg(`${s.navn} har gått om bord i en båt ved ${kaiNavn(p.ia)}.`); return b; }
  function iLandAI(b) { const om = ENHETER.filter(e => e.påBåt === b); endret = true; skitten = true;
    for (const s of om) { s.påBåt = null; s.x = b.x; s.y = b.y; s.sti = null; s.siktSkitten = true; if (s.ai) { s.ai.neste = 0; s.ai.mål = null; s.ai.ingenBåt = tid + 240; }
      landVed(b.x, b.y).then(p => { if (p && !s.påBåt) { s.x = p[0] + (tilfV() - .5) * 12; s.y = p[1] + (tilfV() - .5) * 12; s.siktSkitten = true; } }); }
    if (om.some(s => synlig(s))) logg(`${om.map(s => s.navn).join(' og ')} går i land ved ${kaiNavn(b.mål)} – fra sjøen.`); }

  // ---------- lagring ----------
  function lagre() { if (!klar) return; sistLagret = performance.now(); endret = false; const d = SJ.tilJSON(S); for (let q = 0; q < S.båter.length; q++) { const n = omBord(S.båter[q]).map(s => s.navn); if (n.length) d.båter[q].lag = n; const kj = kjOmBord(S.båter[q]).map(k => k.navn); if (kj.length) d.båter[q].kj = kj; }
    try { localStorage.setItem(NØKKEL, JSON.stringify({ leir: leirId, ...d })); } catch (e) { /* fullt eller sperret */ } }
  function start() { const L = leir(); if (!L) return; leirId = Math.round(L.x) + ',' + Math.round(L.y); let d = null; try { d = JSON.parse(localStorage.getItem(NØKKEL) || 'null'); } catch (e) { d = null; }
    for (const s of ENHETER) if (s.påBåt) s.påBåt = null; for (const k of biler()) if (k.påBåt) k.påBåt = null; S = d && d.leir === leirId ? SJ.fraJSON(d) : SJ.ny(); for (const st of Object.values(S.fiende)) st.underveis = false; klar = true; valg = null; modus = null; kaiSjekket = false; skitten = true; fraktTeller = 0; setTimeout(oppdaterAvskåret, 0); }
  window.addEventListener('riksbrudd-spill', () => setTimeout(start, 0)); window.addEventListener('pagehide', () => { if (endret) lagre(); });

  // ---------- kartet ----------
  const FARGE = { skrog: '#d8e6f2', kant: '#0f0b07', valgt: '#e8d48a', sti: 'rgba(160,205,240,.85)', mine: '#d0563c', havn: '#e8d48a' };
  // (runde 4) Langt ute tegnes båtene med det felles merkesettet (spill/merker.js) som kaiene og lagene: formen sier hvem den tilhører
  // (eget rektangel, fiendens rute på spissen), fargen er sidens, og en liten båt med mast står inni. Nær nok til at skroget er minst
  // 16 punkter langt, tegnes skroget i riktig størrelse og retning som før.
  function båtMerke(g, b, x, y, valgt, side) { const r = 9, f = Merker.forhold(side); Merker.tegn(g, x, y, { forhold: f, slag: 'tom', farge: typeof sidefarge === 'function' ? sidefarge(side, 'farge') : '#3f5f8f', valgt, r });
    const a = r * .62; g.save(); g.strokeStyle = '#e7dcc3'; g.fillStyle = '#e7dcc3'; g.lineWidth = 1.2; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - a, y + a * .15); g.lineTo(x + a, y + a * .15); g.lineTo(x + a * .55, y + a * .62); g.lineTo(x - a * .55, y + a * .62); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x - a * .1, y + a * .1); g.lineTo(x - a * .1, y - a * .85); g.lineTo(x + a * .55, y - a * .05); g.closePath(); g.stroke();
    // kursen: en kort strek ut av merket når båten går
    if (b.sti) { const v = b.retning || 0; g.beginPath(); g.moveTo(x + Math.sin(v) * r * 1.05, y - Math.cos(v) * r * 1.05); g.lineTo(x + Math.sin(v) * r * 1.7, y - Math.cos(v) * r * 1.7); g.lineWidth = 2; g.stroke(); }
    if (b.hp !== undefined && b.hp < SJ.maksHp(b)) { const w = r * 2; g.fillStyle = 'rgba(15,11,7,.85)'; g.fillRect(x - w / 2, y - r - 7, w, 3.5); g.fillStyle = side === 'blå' ? '#8fb86a' : '#d0563c'; g.fillRect(x - w / 2, y - r - 7, w * b.hp / SJ.maksHp(b), 3.5); }
    g.restore(); }
  function tegnBåt(g, b, x, y, m, valgt, side = 'blå') { const T = TY[b.type]; if (window.Merker && T.lengde / m < 16) { båtMerke(g, b, x, y, valgt, side); if (b.fisker) { g.strokeStyle = '#8fd0c0'; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.beginPath(); g.arc(x, y, 15, 0, 6.283); g.stroke(); g.setLineDash([]); } return; }
    const L = Math.max(T.lengde / m, m < 60 ? 13 : 8), B = Math.max(L * .36, 4); g.save(); g.translate(x, y); g.rotate(b.retning || 0);
    g.beginPath(); g.moveTo(0, -L / 2); g.quadraticCurveTo(B / 2, -L / 4, B / 2, L / 6); g.lineTo(B / 2 * .8, L / 2); g.lineTo(-B / 2 * .8, L / 2); g.lineTo(-B / 2, L / 6); g.quadraticCurveTo(-B / 2, -L / 4, 0, -L / 2); g.closePath();
    g.fillStyle = typeof sidefarge === 'function' ? sidefarge(side, 'lys') : FARGE.skrog; g.strokeStyle = valgt ? FARGE.valgt : FARGE.kant; g.lineWidth = valgt ? 2.4 : 1.3; g.fill(); g.stroke();
    // styrehus (lekteren har last i stedet)
    g.fillStyle = 'rgba(15,11,7,.75)'; if (b.type === 'lekter') g.fillRect(-B * .28, -L * .2, B * .56, L * .45); else g.fillRect(-B * .22, L * .02, B * .44, L * .2); g.restore();
    if (b.fisker) { g.strokeStyle = '#8fd0c0'; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.beginPath(); g.arc(x, y, L * .8 + 4, 0, 6.283); g.stroke(); g.setLineDash([]); } }
  KROKER.tegn.push((g, vx0, vy1) => { if (!klar) return; const m = kam.m, P = (X, Y) => [(X - vx0) / m, (vy1 - Y) / m]; g.save(); g.font = '13px "Cormorant Garamond", serif'; g.textAlign = 'center';
    // sperringer
    if (m < 400) for (const s of S.sperringer) { const [x, y] = P(s.x, s.y), r = Math.max(6, s.r / m); if (x < -r || y < -r || x > VW + r || y > VH + r) continue; g.strokeStyle = FARGE.mine; g.fillStyle = 'rgba(208,86,60,.16)'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.stroke(); g.setLineDash([]);
      g.fillStyle = FARGE.mine; if (s.type === 'vrak') { g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.lineWidth = 2.2; g.stroke(); } else for (let q = 0; q < 5; q++) { const a = q * 1.2566, rr = q ? Math.min(r * .55, 14) : 0; g.beginPath(); g.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 2.6, 0, 6.283); g.fill(); }
      if (m < 40) { g.lineWidth = 3; g.strokeStyle = 'rgba(15,11,7,.85)'; const t = s.type === 'vrak' ? 'Vrak' : 'Miner'; g.strokeText(t, x, y + r + 13); g.fillStyle = FARGE.mine; g.fillText(t, x, y + r + 13); } }
    // havnene du holder: gullring rundt kaia og hva som ligger der
    if (m < 160 && K()) for (const h of havner()) { const q = kai(h.kai), [x, y] = P(q.x, q.y); if (x < -40 || y < -40 || x > VW + 40 || y > VH + 40) continue; g.strokeStyle = FARGE.havn; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 13, 0, 6.283); g.stroke();
      const H = S.havner[h.id], v = H ? SJ.lastVekt(H) : 0; if (m < 60) { const t = v > 0.5 ? `Havn: ${Math.round(v)} på kaia` : 'Din havn'; g.lineWidth = 3; g.strokeStyle = 'rgba(15,11,7,.85)'; g.strokeText(t, x, y - 18); g.fillStyle = FARGE.havn; g.fillText(t, x, y - 18); } }
    // båtene
    for (const b of S.båter) { const [x, y] = P(b.x, b.y), v = valg && valg.båt === b;
      if (b.sti && (v || m < 80)) { g.strokeStyle = FARGE.sti; g.lineWidth = v ? 2 : 1.2; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(x, y); for (let q = b.seg + 1; q < b.sti.length; q++) { const [sx, sy] = P(b.sti[q][0], b.sti[q][1]); g.lineTo(sx, sy); } g.stroke(); g.setLineDash([]); const e = b.sti[b.sti.length - 1], [ex, ey] = P(e[0], e[1]); g.beginPath(); g.arc(ex, ey, 4, 0, 6.283); g.stroke(); }
      if (x < -60 || y < -60 || x > VW + 60 || y > VH + 60) continue; tegnBåt(g, b, x, y, m, v);
      if (m < 30 || v) { const n = omBord(b).length, t = b.navn + (n ? ` (${n} lag)` : ''), yt = window.Etikett ? Etikett.tekst(g, t, x, y + 22, 1) : y + 22; g.lineWidth = 3; g.strokeStyle = 'rgba(15,11,7,.85)'; g.strokeText(t, x, yt); g.fillStyle = '#d8e6f2'; g.fillText(t, x, yt); } }
    // fiendens forsyningsbåter: bare der du ser dem
    for (const b of S.frakt) { if (!serFrakt(b)) continue; const [x, y] = P(b.x, b.y); if (x < -60 || y < -60 || x > VW + 60 || y > VH + 60) continue; g.save(); tegnBåt(g, b, x, y, m, false, b.side); g.restore();
      if (m < 30) { const t = b.ai ? b.navn : `Forsyningsbåt til ${b.byNavn}`; g.lineWidth = 3; g.strokeStyle = 'rgba(15,11,7,.85)'; g.strokeText(t, x, y + 22); g.fillStyle = typeof sidefarge === 'function' ? sidefarge(b.side, 'lys') : '#e0a090'; g.fillText(t, x, y + 22); } }
    for (const q of S.båter) { const f = q.jakter && S.frakt.find(b => b.id === q.jakter); if (!f) continue; const [ax, ay] = P(q.x, q.y), [bx, by] = P(f.x, f.y); g.strokeStyle = 'rgba(232,150,90,.9)'; g.lineWidth = 1.6; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]); }
    if (modus && valg && valg.båt) { const t = modus === 'kai' ? `Trykk på kaia ${valg.båt.navn} skal seile til` : `Trykk i sjøen der ${valg.båt.navn} skal ligge`; g.font = '15px "Cormorant Garamond", serif'; const w = g.measureText(t).width + 20; g.fillStyle = 'rgba(15,11,7,.85)'; g.fillRect(VW / 2 - w / 2, 96, w, 26); g.fillStyle = FARGE.valgt; g.fillText(t, VW / 2, 114); }
    g.restore(); });
  // Trykk i kartet (kalles først fra kaier.js sin trykk-krok): svarer true når trykket er brukt.
  function trykk(X, Y) { if (!klar) return false; const m = kam.m;
    if (modus === 'punkt' && valg && valg.båt) { const b = valg.båt; modus = null; seil(b, X, Y, -1); return true; }
    if (modus === 'kai') return false;
    let best = null, bd = Infinity; for (const b of S.båter) { const d = Math.hypot(b.x - X, b.y - Y); if (d <= Math.max(16 * m, TY[b.type].lengde * .6) && d < bd) { bd = d; best = b; } }
    if (best) { valg = { båt: best }; vis(true); return true; }
    // fiendens båter: si hva det er (og la en valgt båt med lag om bord jakte den)
    for (const f of S.frakt) { if (!serFrakt(f) || Math.hypot(f.x - X, f.y - Y) > Math.max(16 * m, 20)) continue; fiendeInfo(f); return true; }
    return false; }
  function fiendeInfo(f) { const hp = Math.round(100 * (f.hp === undefined ? SJ.maksHp(f) : f.hp) / SJ.maksHp(f)), om = ENHETER.filter(e => e.påBåt === f);
    logg(`${f.ai ? f.navn : 'Forsyningsbåt til ' + f.byNavn} (${sideNavn(f.side)}), helse ${hp} %` + (om.length ? `, ${om.map(e => e.navn).join(' og ')} om bord` : '') + `. Lag innen ${R.fiendeBåt.rekkevidde} m skyter på den.` + (f.type === 'frakt' && !f.ai ? ' En båt med et lag om bord kan borde den (velg båten: «Bord forsyningsbåten»).' : ''));
    if (valg && valg.båt && f.type === 'frakt' && !f.ai && omBord(valg.båt).length) startJakt(valg.båt, f); }
  // Trykk i 3D (runde 4): samme som i 2D – en egen båt, en kai (ankermerket står ikke i 3D, så kaia nærmest trykket innen 60 m), eller et
  // mål for båten som venter på et.
  function trykk3d(X, Y) { if (!klar) return false;
    if (modus === 'punkt' && valg && valg.båt) { const b = valg.båt; modus = null; seil(b, X, Y, -1); return true; }
    const k = K(), f = k ? Kaier.nær(k, X, Y, modus === 'kai' ? 150 : 60) : null;
    if (modus === 'kai' && valg && valg.båt) { if (!f) { logg('Ingen kai der – trykk nærmere kaia.'); return true; } const b = valg.båt; modus = null; seil(b, k.x[f.i], k.y[f.i], f.i); return true; }
    // et valgt lag (kanskje på veg til å få en marsjordre) eller et lag like ved trykket går foran: da tar ikke sjøen trykket
    if ((typeof valgt !== 'undefined' && valgt && valgt.menn) || ENHETER.some(e => Math.abs(e.x - X) < 30 && Math.abs(e.y - Y) < 30 && levende(e) && !e.påBåt)) return false;
    let best = null, bd = Infinity; for (const b of S.båter) { const d = Math.hypot(b.x - X, b.y - Y); if (d <= Math.max(20, TY[b.type].lengde * .7) && d < bd) { bd = d; best = b; } }
    if (best) { valg = { båt: best }; vis(true); return true; }
    for (const q of S.frakt) { if (serFrakt(q) && Math.hypot(q.x - X, q.y - Y) <= Math.max(20, TY[q.type].lengde * .7)) { fiendeInfo(q); return true; } }
    if (f) { valg = { kai: f.i }; vis(true); return true; }
    return false; }
  KROKER.trykk3d.push(trykk3d);
  // Trykk på en kai (fra kaier.js). Svarer true når trykket ga en seilordre (da skriver ikke kaier.js i loggen).
  function kaiTrykk(i) { if (!klar) return false; if (modus === 'kai' && valg && valg.båt) { const b = valg.båt, q = kai(i); modus = null; if (q) seil(b, q.x, q.y, i); return true; }
    // i testene åpnes ikke panelet av seg selv ved et trykk på en kai (det ville ligge oppå det de andre kontrollene trykker på)
    valg = { kai: i }; if (navigator.webdriver && !ut.test) return false; vis(true); return false; }

  // ---------- 3D: enkle båtmodeller ----------
  // Ett lite nett per båt (kasser med hjørnefarger, ett felles materiale, ingen lys). Baugen peker mot +y i modellen.
  const GEO3 = {}; let mat3 = null, R3for = null; const nett3 = new Map();
  function boks(P, C, w, l, h, x, y, z, f, spiss = 0) { const x0 = x - w / 2, x1 = x + w / 2, y0 = y - l / 2, y1 = y + l / 2, z1 = z + h, s = w / 2 * spiss;
    // åtte hjørner; spiss > 0 smalner forenden (baugen)
    const H = [[x0, y0, z], [x1, y0, z], [x1 - s, y1, z], [x0 + s, y1, z], [x0, y0, z1], [x1, y0, z1], [x1 - s, y1, z1], [x0 + s, y1, z1]], F = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]];
    for (const q of F) for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...H[q[i]]); C.push(...f); } }
  function geo3(type) { if (GEO3[type]) return GEO3[type];
    // (19. des) ordentlige båtmodeller fra spill/bater3d.js når de finnes (skrog med baug, overbygg); ellers kassene under
    if (window.Bater3d && Bater3d.klar && Bater3d.klar() && Bater3d.MÅL[type]) { try { return (GEO3[type] = Bater3d.geo(type)); } catch (e) { console.error('båtmodell:', e); } }
    const T = TY[type], L = T.lengde, B = Math.max(2.4, L * .3), P = [], C = [], skrog = type === 'frakt' ? [.25, .27, .3] : type === 'ferje' ? [.86, .86, .82] : [.2, .32, .45], hvit = [.9, .9, .86], mørk = [.16, .15, .14];
    boks(P, C, B, L * .7, 1.3, 0, -L * .15, -.4, skrog); boks(P, C, B, L * .3, 1.3, 0, L * .35, -.4, skrog, .85); boks(P, C, B * .9, L * .68, .12, 0, -L * .15, .9, [.55, .5, .42]);
    if (type === 'lekter') { boks(P, C, B * .7, L * .4, 1.4, 0, -L * .05, 1, [.5, .36, .22]); boks(P, C, B * .45, L * .12, 2.2, 0, -L * .42, 1, hvit); }
    else if (type === 'ferje') { boks(P, C, B * .95, L * .5, 3, 0, -L * .1, 1, hvit); boks(P, C, B * .5, L * .14, 2.4, 0, L * .02, 4, hvit); boks(P, C, 1.6, 1.6, 2.5, 0, -L * .2, 4, mørk); }
    else { boks(P, C, B * .6, L * .26, 1.9, 0, type === 'småbåt' ? L * .02 : -L * .22, 1, hvit); if (type !== 'småbåt') boks(P, C, .25, .25, 3.2, 0, L * .12, 1, mørk); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return (GEO3[type] = g); }
  function rydd3d(R) { for (const m of nett3.values()) if (R && R.scene) R.scene.remove(m); nett3.clear(); }
  KROKER.ramme3d.push(R => { if (!klar || !R.ut || typeof THREE === 'undefined') return; const u = R.ut; if (R3for !== R) { nett3.clear(); R3for = R; if (mat3) mat3.dispose(); mat3 = null; }
    const alle = S.frakt.length ? S.båter.concat(S.frakt.filter(serFrakt)) : S.båter; if (!alle.length && !nett3.size) return; if (!mat3) mat3 = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (const [id, m] of nett3) if (!alle.some(b => b.id === id)) { R.scene.remove(m); nett3.delete(id); }
    for (const b of alle) { let m = nett3.get(b.id); const x = b.x - u.cx, y = b.y - u.cy; if (Math.abs(x) > u.S || Math.abs(y) > u.S) { if (m) m.visible = false; continue; }
      if (!m) { m = new THREE.Mesh(geo3(b.type), mat3); m.name = 'sjo-bat'; R.scene.add(m); nett3.set(b.id, m); }
      // sjøen ligger i null; en innsjø (over 2 moh.) i sin egen høyde
      let h = 0; try { h = hoyde3d(b.x, b.y, u); } catch (e) { h = 0; } m.visible = true; m.position.set(x, y, ((h > 2 ? h : Math.min(.3, Math.max(0, h || 0))) - u.h0) * R.EX + .15); m.rotation.z = -(b.retning || 0);
      // kjølvann (spill/ferje3d.js) bak båter som går
      if (window.Kjølvann && Kjølvann.nyttSpor) { const T = TY[b.type]; if (!m.userData.spor || m.userData.gen !== Kjølvann.gen) { m.userData.spor = Kjølvann.nyttSpor(Math.max(2.4, T.lengde * .3), 30); m.userData.gen = Kjølvann.gen; }
        const a = b.retning || 0, bak = T.lengde * .45; Kjølvann.flytt(m.userData.spor, x - Math.sin(a) * bak, y - Math.cos(a) * bak, m.position.z - .1, b.sti && typeof tempo !== 'undefined' && tempo > 0 ? T.fart : 0, Kjølvann.nå()); } } });

  // ---------- panelet ----------
  const css = document.createElement('style');
  css.textContent = `#sjopanel{ position:fixed; right:10px; top:calc(var(--topp,58px) + 56px); z-index:30; display:none; width:min(380px,94vw); max-height:calc(100vh - var(--topp,58px) - 150px); overflow:auto; padding:10px 12px 12px; background:#1c170f; border:1px solid #c9b26a; color:var(--ink,#e7dcc3); font-size:14px; border-radius:4px; }
#sjopanel.på{ display:block; } #sjopanel h2{ margin:0 26px 6px 0; font:400 19px "IM Fell English",serif; letter-spacing:.03em; } #sjopanel h3{ margin:10px 0 4px; font:600 14px inherit; color:#e8d48a; letter-spacing:.04em; }
#sjopanel .lukk{ position:absolute; right:6px; top:6px; width:28px; height:28px; padding:0; } #sjopanel p{ margin:4px 0; line-height:1.35; } #sjopanel small{ color:#b9ab86; }
#sjopanel button{ font:inherit; font-size:13.5px; padding:5px 9px; margin:3px 4px 3px 0; background:#2a2215; border:1px solid #5a4a2a; color:inherit; border-radius:3px; cursor:pointer; } #sjopanel button:hover{ border-color:#e8d48a; } #sjopanel button.på{ background:#5a4a2a; border-color:#e8d48a; } #sjopanel button[disabled]{ opacity:.45; cursor:default; }
#sjopanel .rad{ display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 0; border-top:1px solid rgba(201,178,106,.18); } #sjopanel .rad > div{ min-width:0; } #sjopanel .rad b{ font-weight:600; }
body.smal #sjopanel, body.kort #sjopanel{ left:0; right:0; top:auto; bottom:0; width:auto; max-height:62vh; border-width:1px 0 0; border-radius:0; }
#sjopanel .linje{ margin:0 0 6px; font-size:13px; color:#cdbf9a; line-height:1.3; } #sjopanel .rad1{ display:flex; gap:6px; overflow-x:auto; flex-wrap:nowrap; padding-bottom:2px; } #sjopanel .rad1 button{ flex:0 0 auto; margin:0; }
#sjopanel button.mer, #sjopanel button.mindre{ border-color:#c9b26a; } #sjopanel .rad1w{ display:flex; gap:6px; align-items:stretch; } #sjopanel .rad1w .rad1{ flex:1 1 auto; min-width:0; } #sjopanel .rad1w > button.mer{ flex:0 0 auto; margin:0; }
body.kort #sjopanel.på.kort{ top:auto; bottom:calc(6px + env(safe-area-inset-bottom,0px)); height:auto; max-height:min(36vh, 230px); padding:8px 10px 9px; }
body.kort #sjopanel.på.kort h2{ font-size:17px; margin:0 34px 2px 0; } body.kort #sjopanel.på.kort .linje{ white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
body.kort.tlfligg #sjopanel.på.kort{ top:auto; max-height:min(52vh, 210px); }
body.kort.smal:not(.tlfligg) #sjopanel.på:not(.kort){ top:auto; max-height:72vh; }`;
  document.head.appendChild(css);
  const panel = el('div', { id: 'sjopanel', role: 'dialog', 'aria-label': 'Sjø' }); document.body.appendChild(panel);
  function vis(på) { const var0 = åpen; åpen = på === undefined ? !åpen : !!på; if (åpen && !var0) mer = false; panel.classList.toggle('på', åpen); if (!åpen) { modus = null; skitten = true; } else tegnPanel(true); }
  // ---------- telefon (runde 4 del 2): lavt bunnark med det viktigste, «Mer» viser alt ----------
  let mer = false;
  const helseTekst = b => { const m = SJ.maksHp(b); return b.hp !== undefined && b.hp < m ? ` · helse ${Math.round(100 * b.hp / m)} %` : ''; };
  const liten = () => { const k = document.body.classList; return k.contains('smal') || k.contains('kort') || innerWidth < 700 || innerHeight < 560; };
  function byggKort(H) { const rad = el('div', { klasse: 'rad1' }), K2 = [];
    if (valg && valg.båt) { const b = valg.båt, T = TY[b.type], om = omBord(b);
      H.append(el('h2', {}, b.navn), el('p', { klasse: 'linje' }, båtStatus(b) + (om.length ? ` · ${om.length} lag om bord` : '') + (SJ.lastVekt(b.last) > .01 ? ` · ${SJ.lastTekst(b.last)}` : '') + helseTekst(b)));
      if (modus) K2.push(kn('Avbryt', () => { modus = null; skitten = true; }, { klasse: 'på' }));
      K2.push(kn('Til kai', () => { modus = modus === 'kai' ? null : 'kai'; skitten = true; }, { 'data-sjo': 'tilkai' }), kn('Til sted', () => { modus = modus === 'punkt' ? null : 'punkt'; skitten = true; }));
      if (b.sti) K2.push(kn('Stopp', () => { SJ.stopp(b); b.jakter = null; merk(); logg(`${b.navn} stopper.`); }));
      else if (om.length && b.kai >= 0) K2.push(kn('Sett i land', () => { for (const q of om) gåILand(q); }));
      else { const s = om.length < T.lag && egne().find(e => kanTilBåt(e) && Math.hypot(e.x - b.x, e.y - b.y) <= R.ombord); if (s) K2.push(kn(`Ta ${s.navn} om bord`, () => gåOmBord(s, b), { 'data-sjo': 'ombord' }));
        else if (om.length < T.lag) { const n = nærmestTilBåt(b); if (n && n.e.tilBåt !== b.id) K2.push(kn(`Send ${n.e.navn} hit`, () => { sendTilBåt(n.e, b); }, { 'data-sjo': 'tilbaat' })); } }
      const f = om.length && !b.jakter && S.frakt.filter(q => q.type === 'frakt' && !q.ai && serFrakt(q)).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];
      if (f && Math.hypot(f.x - b.x, f.y - b.y) < 15000) K2.push(kn('Bord', () => startJakt(b, f), { 'data-sjo': 'bord' }));
      if (T.fiske && !b.sti) K2.push(kn(b.fisker ? 'Slutt fiske' : 'Fisk', () => fisk(b), b.fisker ? { klasse: 'på' } : {}));
    } else if (valg && valg.kai !== undefined && kai(valg.kai)) { const q = kai(valg.kai), L = leir(), h = havnVedKai(valg.kai);
      H.append(el('h2', {}, q.navn), el('p', { klasse: 'linje' }, `${q.størrelse} kai` + (L ? ` · ${km(Math.hypot(q.x - L.x, q.y - L.y))} fra leiren` : '') + (h ? ` · din havn i ${h.navn}` : '')));
      if (kjøpGrunn(q)) for (const id of ['småbåt', 'sjark', 'lekter']) if (SJ.passer(id, q.størrelse)) K2.push(kn(`${{ småbåt: 'Småbåt', sjark: 'Sjark', lekter: 'Lekter' }[id]} ${String(TY[id].pris / 1e6).replace('.', ',')} mill.`, () => kjøp(id, valg.kai), { 'data-kjop': id, title: TY[id].navn + ': ' + TY[id].tekst }));
      if (ferjeHer(q)) K2.push(kn('Ta ferja', () => taFerje(valg.kai), { 'data-sjo': 'ferje' }));
      const her = S.båter.find(b => !b.sti && Math.hypot(b.x - q.x, b.y - q.y) < 60); if (her) K2.push(kn(her.navn, () => { valg = { båt: her }; }));
    } else { const Hv = havner();
      H.append(el('h2', {}, 'Sjøen'), el('p', { klasse: 'linje' }, `${S.båter.length} båt${S.båter.length === 1 ? '' : 'er'} · ${Hv.length} havn${Hv.length === 1 ? '' : 'er'}` + (S.frakt.some(serFrakt) ? ' · fiendens båter i sikte' : '') + (S.båter.length ? '' : ' · trykk på en kai for å kjøpe båt')));
      for (const b of S.båter.slice(0, 3)) K2.push(kn(b.navn, () => { valg = { båt: b }; gåTil(b.x, b.y); }, { 'data-bat': String(b.id) })); }
    // «Mer» står fast til høyre; raden med resten kan rulles sidelengs
    rad.append(...K2); H.append(el('div', { klasse: 'rad1w' }, rad, kn('Mer ▾', () => { mer = true; }, { klasse: 'mer', 'data-sjo': 'mer' }))); }
  const gåTil = (x, y) => { if (typeof på3d !== 'undefined' && på3d) return; kam.x = x; kam.y = y; if (kam.m > 25) kam.m = 12; skitten = true; };
  function båtStatus(b) { if (b.planlegger) return 'finner lei …'; if (b.sti) return `underveis til ${b.mål >= 0 ? kaiNavn(b.mål) : 'et sted på sjøen'}, ${km(SJ.meterIgjen(b))} igjen (ca. ${tidTekst(SJ.minutterIgjen(b))})`; return (b.kai >= 0 ? `ligger ved ${kaiNavn(b.kai)}` : 'ligger stille på sjøen') + (b.fisker ? ' og fisker' : ''); }
  function byggBåt(H, b) { const T = TY[b.type], om = omBord(b);
    H.append(el('h2', {}, b.navn), el('p', {}, el('small', {}, `${T.navn} · ${(T.fart * 1.944).toFixed(0)} knop · ${T.lag} lag · last ${T.last}`)), el('p', {}, båtStatus(b) + '.' + (helseTekst(b) ? ` Helse ${Math.round(100 * b.hp / SJ.maksHp(b))} % – repareres ved en kai nær leiren.` : '')));
    H.append(el('p', {}, `Last: ${SJ.lastTekst(b.last)} (${Math.round(SJ.lastVekt(b.last))} av ${T.last}).`));
    H.append(el('h3', {}, 'Seilas'));
    H.append(kn('Seil til en kai', () => { modus = modus === 'kai' ? null : 'kai'; skitten = true; if (modus) logg(`Trykk på kaia ${b.navn} skal seile til (zoom inn for å se småkaiene).`); }, modus === 'kai' ? { klasse: 'på', 'data-sjo': 'tilkai' } : { 'data-sjo': 'tilkai' }));
    H.append(kn('Seil til et sted på sjøen', () => { modus = modus === 'punkt' ? null : 'punkt'; skitten = true; }, modus === 'punkt' ? { klasse: 'på' } : {}));
    if (b.sti) H.append(kn('Stopp', () => { SJ.stopp(b); merk(); logg(`${b.navn} stopper.`); })); H.append(kn('Vis i kartet', () => gåTil(b.x, b.y)));
    H.append(el('h3', {}, 'Lag om bord'));
    if (!om.length) H.append(el('p', {}, el('small', {}, `Ingen. Plass til ${T.lag} lag – laget må stå innen ${R.ombord} m fra båten.`)));
    for (const s of om) H.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, s.navn)), kn('Sett i land', () => { gåILand(s); }, b.sti || b.kai < 0 ? { disabled: '', title: 'Båten må ligge ved en kai' } : { 'data-sjo': 'iland' })));
    if (!b.sti && om.length < T.lag) { const ved = egne().filter(e => kanTilBåt(e) && Math.hypot(e.x - b.x, e.y - b.y) <= R.ombord);
      for (const s of ved) H.append(el('div', { klasse: 'rad' }, el('div', {}, s.navn, ' ', el('small', {}, s.ombord ? `sitter i ${s.ombord.navn} ved båten` : 'står ved båten')), kn('Ta om bord', () => gåOmBord(s, b), { 'data-sjo': 'ombord' })));
      // (r3) ingen ved båten: det nærmeste laget kan sendes hit
      const n = !ved.length && nærmestTilBåt(b); if (n) H.append(el('div', { klasse: 'rad' }, el('div', {}, n.e.navn, ' ', el('small', {}, n.e.tilBåt === b.id ? 'på vei til båten' : `${km(n.d)} unna`)), n.e.tilBåt === b.id ? '' : kn('Send til båten', () => { sendTilBåt(n.e, b); }, { 'data-sjo': 'tilbaat' }))); }
    if (T.kj) { const kj = kjOmBord(b); H.append(el('h3', {}, `Kjøretøy om bord (${kj.length} av ${T.kj})`));
      for (const k of kj) H.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, k.navn)), kn('Kjør i land', () => { kjørILand(k); }, b.sti || b.kai < 0 ? { disabled: '', title: 'Båten må ligge ved en kai' } : { 'data-sjo': 'kjiland' })));
      if (!b.sti && b.kai >= 0 && kj.length < T.kj) for (const k of biler().filter(q => q.side === 'blå' && !q.påBåt && !q.oppdrag && Math.hypot(q.x - b.x, q.y - b.y) <= R.ombord)) H.append(el('div', { klasse: 'rad' }, el('div', {}, k.navn, ' ', el('small', {}, 'står ved båten')), kn('Kjør om bord', () => kjørOmBord(k, b), { 'data-sjo': 'kjombord' })));
      if (!kj.length) H.append(el('p', {}, el('small', {}, `Kjøretøy som står innen ${R.ombord} m fra båten ved en kai, kan kjøres om bord. Lag som sitter i kjøretøyet, følger med.`))); }
    H.append(el('h3', {}, 'Last og fiske'));
    const h = !b.sti && b.kai >= 0 ? havnVedKai(b.kai) : null, Hh = h && S.havner[h.id];
    if (h) H.append(el('p', {}, `På kaia i ${h.navn}: ${Hh ? SJ.lastTekst(Hh) : 'ingenting ennå'}.`), kn('Last om bord', () => lastOm(b), Hh && SJ.lastVekt(Hh) > 0.05 && SJ.ledig(b) > 0.05 ? { 'data-sjo': 'last' } : { disabled: '' }));
    if (SJ.lastVekt(b.last) > 0.01) H.append(kn('Loss til leiren', () => loss(b), !b.sti && vedLeiren(b.x, b.y) ? { 'data-sjo': 'loss' } : { disabled: '', title: `Båten må ligge innen ${km(R.leirKai)} fra leiren` }));
    if (T.fiske) H.append(kn(b.fisker ? 'Slutt å fiske' : 'Fisk her', () => fisk(b), b.fisker ? { klasse: 'på', 'data-sjo': 'fisk' } : { 'data-sjo': 'fisk' }), el('p', {}, el('small', {}, `Ca. ${String(Math.round(T.fiske * 24)).replace('.', ',')} rasjoner i døgnet. Ingen fangst i storm.`)));
    else if (!h && SJ.lastVekt(b.last) <= 0.01) H.append(el('p', {}, el('small', {}, 'Varer lastes i en havn du holder, og losses ved en kai nær leiren.')));
    { const synligeFi = S.frakt.filter(f => f.type === 'frakt' && !f.ai && serFrakt(f)).map(f => ({ f, d: Math.hypot(f.x - b.x, f.y - b.y) })).filter(o => o.d < 15000).sort((p, q) => p.d - q.d);
      if (synligeFi.length || b.jakter) { H.append(el('h3', {}, 'Fiendens forsyningsbåter'));
        if (b.jakter) H.append(el('p', {}, 'Jakter en forsyningsbåt.'), kn('Avbryt jakten', () => { b.jakter = null; SJ.stopp(b); merk(); }));
        else for (const { f, d } of synligeFi.slice(0, 3)) H.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, `Til ${f.byNavn}`), ' ', el('small', {}, `${km(d)} unna · helse ${Math.round(100 * (f.hp === undefined ? SJ.maksHp(f) : f.hp) / SJ.maksHp(f))} %`)), kn('Bord den', () => startJakt(b, f), om.length ? { 'data-sjo': 'bord' } : { disabled: '', title: 'Ta et lag om bord først' })));
        H.append(el('p', {}, el('small', {}, `Kommer båten innen ${R.fiendeBåt.bord} m med et lag om bord, bordes forsyningsbåten og lasten blir din. Lag innen ${R.fiendeBåt.rekkevidde} m skyter på fiendens båter og kan senke dem.`))); } }
    H.append(el('h3', {}, 'Sperr leia'));
    H.append(kn(`Legg miner her (${kr(R.minePris)})`, () => miner(b), b.sti ? { disabled: '' } : { 'data-sjo': 'miner' }), kn('Senk båten her', () => { if (confirm(`Senke ${b.navn}? Vraket sperrer leia for godt, og båten er tapt.`)) senk(b); }, b.sti ? { disabled: '' } : {}));
    H.append(el('p', {}, el('small', {}, 'Miner og vrak stenger leia for alle båter, også dine egne. Et smalt sund kan stenges helt.')));
    H.append(kn('← Alle båter og havner', () => { valg = null; modus = null; })); }
  function byggKai(H, i) { const q = kai(i); if (!q) { valg = null; return byggOversikt(H); } const L = leir();
    H.append(el('h2', {}, q.navn), el('p', {}, el('small', {}, `${Kaier.NAVN[q.t] || 'Kai'}${q.l > 0 ? ` · ${q.l} m kai` : ''} · ${q.størrelse} kai${L ? ` · ${km(Math.hypot(q.x - L.x, q.y - L.y))} fra leiren` : ''}`)));
    H.append(el('p', {}, q.størrelse === 'stor' ? 'Stor nok for alle båter, også lekter og ferje.' : q.størrelse === 'middels' ? 'Passer for småbåt, sjark og lekter.' : 'Bare småbåt og sjark kan legge til her.'));
    const her = S.båter.filter(b => !b.sti && Math.hypot(b.x - q.x, b.y - q.y) < 60); if (her.length) { H.append(el('h3', {}, 'Båter som ligger her')); for (const b of her) H.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, b.navn), ' ', el('small', {}, SJ.lastTekst(b.last))), kn('Velg', () => { valg = { båt: b }; }))); }
    const h = havnVedKai(i); if (h) { const Hh = S.havner[h.id]; H.append(el('h3', {}, `Havna i ${h.navn}`), el('p', {}, `Du holder ${h.navn}. På kaia nå: ${Hh && SJ.lastVekt(Hh) > 0.05 ? SJ.lastTekst(Hh) : 'ingenting'}.`), el('p', {}, el('small', {}, havnForklaring(h)))); }
    H.append(el('h3', {}, 'Kjøp båt')); const grunn = kjøpGrunn(q);
    if (!grunn) H.append(el('p', {}, el('small', {}, `Du kan kjøpe båt ved kaier innen ${km(R.kjøpLeir)} fra leiren, eller ved et tettsted du holder.`)));
    else { H.append(el('p', {}, el('small', {}, `Du kan kjøpe her (${grunn}).`))); for (const [id, T] of Object.entries(TY)) { if (!T.pris || T.skjult) continue; const ok = SJ.passer(id, q.størrelse); H.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, T.navn), ' ', el('small', {}, kr(T.pris)), el('br'), el('small', {}, ok ? T.tekst : 'Kaia er for liten.')), kn('Kjøp', () => kjøp(id, i), ok ? { 'data-kjop': id } : { disabled: '' }))); } }
    if (ferjeHer(q)) { H.append(el('h3', {}, 'Ferja'), el('p', {}, `Her ligger en ferje. Står et av lagene dine innen ${R.taFerje} m, kan dere ta den.`), kn('Ta ferja', () => taFerje(i), { 'data-sjo': 'ferje' })); }
    H.append(el('p', {}, kn('Vis i kartet', () => gåTil(q.x, q.y)), kn('← Alle båter og havner', () => { valg = null; }))); }
  function byggOversikt(H) { H.append(el('h2', {}, 'Sjøen'));
    if (!K()) H.append(el('p', {}, el('small', {}, 'Kaiene er ikke lastet ennå (eller kartet har ingen).')));
    H.append(el('h3', {}, `Båter (${S.båter.length})`)); if (!S.båter.length) H.append(el('p', {}, 'Du har ingen båter. Trykk på en kai (ankermerket) nær leiren eller i et tettsted du holder, og kjøp en der.'));
    for (const b of S.båter) H.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, b.navn), el('br'), el('small', {}, båtStatus(b) + (omBord(b).length ? ` · ${omBord(b).length} lag om bord` : '') + (SJ.lastVekt(b.last) > 0.01 ? ` · ${SJ.lastTekst(b.last)}` : ''))), kn('Velg', () => { valg = { båt: b }; gåTil(b.x, b.y); }, { 'data-bat': String(b.id) })));
    const Hv = havner(); H.append(el('h3', {}, `Havner du holder (${Hv.length})`)); if (!Hv.length) H.append(el('p', {}, el('small', {}, 'Ingen. Hold et tettsted med en stor kai eller havn: da kan varene derfra hentes sjøvegen.')));
    else H.append(el('p', {}, el('small', {}, region() ? 'Regionen frakter varene fra tettstedene over land. Det vegen ikke får fram fra en havneby (truet eller stengt rute), legges på kaia – hent det med båt. Du får aldri det samme to ganger.' : 'Varene samler seg på kaia gjennom uka. Det ingen båt henter, kjøres landevegen en gang i uka (halvparten kommer fram).')));
    for (const h of Hv) { const Hh = S.havner[h.id], q = kai(h.kai); H.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, h.navn), el('br'), el('small', {}, `på kaia: ${Hh && SJ.lastVekt(Hh) > 0.05 ? SJ.lastTekst(Hh) : 'ingenting ennå'}`)), kn('Vis', () => { valg = { kai: h.kai }; gåTil(q.x, q.y); }))); }
    if (leirHarKai() && window.FolkSpill && FolkSpill.tilstand()) { const n = S.fiskere || 0, akt = fiskere(), led = ledige(); H.append(el('h3', {}, 'Fiske fra kaia'));
      H.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, `${akt} fisker`), n > akt ? el('small', {}, ` (du ba om ${n}, men bare ${led} er ledige)`) : '', el('br'), el('small', {}, `ca. ${String(Math.round(akt * R.kaiFiske.perTime * 24 * 10) / 10).replace('.', ',')} rasjoner i døgnet`)), el('div', {}, kn('−', () => settFiskere(n - 1), n > 0 ? { 'data-sjo': 'fmin', 'aria-label': 'Færre fiskere' } : { disabled: '' }), kn('+', () => settFiskere(n + 1), n < R.kaiFiske.maks ? { 'data-sjo': 'fpluss', 'aria-label': 'Flere fiskere' } : { disabled: '' }))));
      H.append(el('p', {}, el('small', {}, `Folk som står på «fri» i Folk-panelet, kan fiske fra kaia ved leiren (høyst ${R.kaiFiske.maks}). Gir du dem en annen oppgave, slutter de å fiske. Ingen fangst i storm.`))); }
    const Fh = fiendeHavner(); if (Fh.length) { H.append(el('h3', {}, 'Fiendens havner')); for (const h of Fh) { const st = S.fiende[h.id], q = kai(h.kai); H.append(el('div', { klasse: 'rad' }, el('div', {}, el('b', {}, h.navn), ' ', el('small', {}, sideNavn(h.side)), el('br'), el('small', {}, st && st.avskåret ? 'avskåret – forsyningsbåten kommer ikke fram' : S.frakt.some(b => b.by === h.id) ? 'en forsyningsbåt er på veg' : 'får forsyninger sjøvegen annethvert døgn')), kn('Vis', () => { valg = { kai: h.kai }; gåTil(q.x, q.y); }))); }
      H.append(el('p', {}, el('small', {}, 'Sperr leia inn til havna med miner eller et vrak, så kommer ikke forsyningsbåten fram, og garnisonen treffer dårligere.'))); }
    if (S.sperringer.length) { H.append(el('h3', {}, 'Sperringer')); for (const s of S.sperringer) H.append(el('div', { klasse: 'rad' }, el('div', {}, s.type === 'vrak' ? `Vrak${s.navn ? ' (' + s.navn + ')' : ''}` : 'Minefelt', ' ', el('small', {}, `${s.r} m`)), el('div', {}, kn('Vis', () => gåTil(s.x, s.y)), s.type === 'miner' ? kn(`Rydd (${kr(R.ryddPris)})`, () => rydd(s.id)) : ''))); }
    H.append(el('p', {}, el('small', {}, 'Kaiene vises som ankermerker i kartet (☰ → Kaier). Trykk på en kai for å kjøpe båt, eller på en båt for å gi den ordre.'))); }
  function tegnPanel(tving) { if (!åpen) return; sistTegn = performance.now(); if (!tving && window.pekerNede && pekerNede(panel)) return;
    const H = el('div', {}); H.append(el('button', { klasse: 'lukk', 'aria-label': 'Lukk', 'data-lukk': '1' }, '×'));
    if (valg && valg.båt && !S.båter.includes(valg.båt)) valg = null;
    const kort = liten() && !mer; panel.classList.toggle('kort', kort);
    if (kort) byggKort(H);
    else { if (liten()) H.append(kn('▴ Mindre', () => { mer = false; }, { klasse: 'mindre', 'data-sjo': 'mindre' }));
      if (valg && valg.båt) byggBåt(H, valg.båt); else if (valg && valg.kai !== undefined) byggKai(H, valg.kai); else byggOversikt(H); }
    if (H.innerHTML === sistHtml && !tving) return; sistHtml = H.innerHTML; const rull = panel.scrollTop; panel.replaceChildren(...H.childNodes); panel.scrollTop = rull; const l = panel.querySelector('[data-lukk]'); if (l) l.onclick = () => vis(false); }
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && åpen) { if (modus) { modus = null; skitten = true; tegnPanel(true); } else vis(false); } });

  // ---------- inngangene: kommandolinja og Leir-menyen ----------
  (window.KOMMANDO_TILLEGG = window.KOMMANDO_TILLEGG || []).push({ k: 'sjo', navn: 'Sjø', tast: '', tittel: 'Sjøen: båter, havner, fiske og sperringer',
    ikon: '<path d="M3 14h18l-2.5 5h-13z" fill="#000"/><path d="M11 3v10M11 4l6 8h-6" fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round"/>',
    fins: () => klar && (!!K() || S.båter.length > 0), på: () => åpen, trykk: () => { if (!åpen) valg = valg && valg.båt ? valg : null; vis(); } });
  (window.LEIR_MENY = window.LEIR_MENY || []).push((hode, { el: e2, knapp: k2 }) => { if (!klar || (!K() && !S.båter.length)) return; const Hv = havner();
    hode.appendChild(e2('h3', { 'data-fane': 'lager' }, 'Sjøen'));
    hode.appendChild(e2('div', { klasse: 'igang' }, `${S.båter.length} båt${S.båter.length === 1 ? '' : 'er'}, ${Hv.length} havn${Hv.length === 1 ? '' : 'er'}` + (S.båter.some(b => b.fisker) ? `, ${S.båter.filter(b => b.fisker).length} fisker` : '') + '. Båter frakter lag og varer mellom kaiene, fisker og kan sperre sund.'));
    hode.appendChild(k2('Åpne sjøpanelet', () => { valg = null; vis(true); }, { id: 'sjoknapp' })); });

  window.SjoSpill = Object.assign(ut, { tilstand: () => S, klar: () => klar, start, lagre, vis, erÅpen: () => åpen, trykk, kai: kaiTrykk, velg: b => { valg = b ? { båt: b } : null; tegnPanel(true); }, valgt: () => valg, modus: m => { if (m !== undefined) modus = m; return modus; },
    kjøp, sendTilBåt, taFerje, ferjeHer: i => { const q = kai(i); return !!q && ferjeHer(q); }, seil, seilTilKai: (b, i, o) => { const q = kai(i); return q ? seil(b, q.x, q.y, i, o) : Promise.resolve({ feil: 'ingen kai' }); }, gåOmBord, gåILand, omBord, lastOm, loss, fisk, miner, senk, rydd, havner, havnFor, kjørOmBord, kjørILand, kjOmBord, settFiskere, fiskere, leirHarKai, region: () => !!region(), nett3d: () => nett3, rydd3d, fiendeHavner, sendFrakt, avskåret: () => avskåret.map(b => b.e.navn), kjøpGrunn: i => { const q = kai(i); return q ? kjøpGrunn(q) : null; }, tilLeiren, kaiInfo: kai,
    // runde 4
    isFor, fiendeBåter: () => S.frakt, skyttereMot, bord, senket, ildSteg, skytTilbake, egenSenket, startJakt, aiSteg, planAI, gåOmAI, iLandAI, trykk3d, tegnBåt,
    tatteFerjer: () => S.ferjerTatt.map(n => { const [x, y] = String(n).split(',').map(Number); return { x: x * 50, y: y * 50 }; }) });
})();
