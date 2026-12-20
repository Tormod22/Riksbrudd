'use strict';
/* Riksbrudd – TROPPER DU LAGER SELV, i spillet (17. nov, brukeren – reglene i spill/tropper.js).
 * «Tropper» i Leir-menyen (fanen Bygg): «Lag ny tropp» åpner et panel der du krysser av folk fra leiren (2–12), gir troppen navn,
 * velger bevæpning og eventuelt et kjøretøy som står i leiren. Folkene går ut av leirens folk og blir et lag (s.fraFolk) du gir
 * ordre som de andre. «Oppløs» ved leiren sender dem som lever, hjem igjen. KJØRETØY: en tropp kan gå om bord i en ledig speiderbil
 * (4) eller lastebil (12) innen 60 m – da følger den kjøretøyet til du trykker «Gå av». Lagene du starter med, kan også oppløses
 * og settes sammen på nytt. window.TropperSpill.
 */
(function () {
  // Felles tilfeldighet (M0 punkt 4, R16-E): alt som bestemmer hva som skjer, trekker fra verdens strøm (spill/tilfeldig.js),
  // så verden kan lagres og regnes likt på flere maskiner.
  const tilfV = (typeof Tilfeldig !== 'undefined' && Tilfeldig.verden) || Math.random;
  const TR = window.Tropper; if (!TR) return; const R = TR.R;
  const el = (t, a = {}, ...barn) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === 'klasse') e.className = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v); } e.append(...barn); return e; };
  const kn = (tekst, fn, a = {}) => { const b = el('button', a, tekst); b.onclick = fn; return b; };
  const leir = () => { const S = window.OppstartSpill && OppstartSpill.tilstand(); return S && S.leir ? S.leir : null; };
  const folk = () => (window.FolkSpill ? FolkSpill.tilstand() : null);
  const egne = () => ENHETER.filter(e => e.side === 'blå' && !e.karakter && !e.leirvakt && !e.ai);
  const vedLeir = o => { const L = leir(); return !!L && Math.hypot(o.x - L.x, o.y - L.y) <= R.nær; };
  const bærer = k => ENHETER.find(e => e.ombord === k);
  const biler = () => (window.KJORETOY || []).filter(k => k.side === 'blå' && TR.plass(k) > 0 && !k.sti && !k.oppdrag);
  // (runde 14, kritiker J: forslaget sa «i en speiderbil», men Kjøretøy hadde bare «Til fots» – bilen sto litt over 300 m unna)
  // Claudes forslag: en bil innen BIL_NÆR meter fra leiren kan velges (troppen settes opp ved bilen). Biler som ikke kan velges, står
  // i lista som grå valg med grunnen.
  // (Ingrid r8 #6: leiren lå 1,2 km fra vegen, bilen kom aldri nærmere, og alle lag måtte gå) – 1500 m (Claudes forslag; før 800)
  const BIL_NÆR = 1500;
  const bilNær = (k, L) => !!L && Math.hypot(k.x - L.x, k.y - L.y) <= BIL_NÆR;
  function bilGrunn(k, L) { if (k.oppdrag) return 'på oppdrag'; if (k.sti) return 'kjører'; const b = bærer(k); if (b) return `${b.navn} sitter i den`; if (k.hp <= 0) return 'ødelagt';
    if (L) { const d = Math.hypot(k.x - L.x, k.y - L.y); if (d > BIL_NÆR) return `${String(Math.round(d / 100) / 10).replace('.', ',')} km fra leiren – kjør den hjem først`; } return ''; }
  const lagre = () => { if (window.LeirSpill && LeirSpill.lagre) LeirSpill.lagre(); if (window.LagringSpill && LagringSpill.lagre) LagringSpill.lagre(); };
  // (kritikerløkka r3) lageret for troppenes utstyr, per leir i localStorage «riksbrudd-troppslager» (TR.tilLager / TR.prisMedLager)
  const LAGER_NØKKEL = 'riksbrudd-troppslager';
  const leirId = () => { const L = leir(); return L ? Math.round(L.x) + ',' + Math.round(L.y) : ''; };
  function lesLager() { try { const d = JSON.parse(localStorage.getItem(LAGER_NØKKEL) || 'null'); if (d && d.leir === leirId() && d.lager) return { våpen: { ...(d.lager.våpen || {}) }, utstyr: { ...(d.lager.utstyr || {}) } }; } catch (e) { /* tomt */ } return TR.tomtLager ? TR.tomtLager() : { våpen: {}, utstyr: {} }; }
  function lagreLager(L) { try { localStorage.setItem(LAGER_NØKKEL, JSON.stringify({ leir: leirId(), lager: L })); } catch (e) { /* fullt eller sperret */ } }
  let valgte = new Set(), navn = '', bev = 'standard', bil = '', sist = '', våpen = {}, utstyr = new Set(), malValgt = null;
  // (runde 8) hvem forslagene lar bli igjen og bygge (TR.behold), og advarslene når leiren mister byggerne eller kokken
  const holdIgjen = P => TR.behold ? TR.behold(P) : [];
  const jobberNå = () => { const L = window.LeirSpill && LeirSpill.tilstand && LeirSpill.tilstand(); try { return L && window.Leir && Leir.jobber ? Leir.jobber(L).length : 0; } catch (e) { return 0; } };
  const harKjøkken = () => { try { const L = window.LeirSpill && LeirSpill.tilstand && LeirSpill.tilstand(); return !!(L && L.bygg.some(b => b.type === 'kjøkken' && b.igjen <= 0)) || !!(window.Byggesett && Byggesett.romBruk && (Byggesett.romBruk() || {}).kjøkken); } catch (e) { return true; } };
  const advarslerNå = (personer, ider) => (TR.advarsler ? TR.advarsler(personer, ider, { jobber: jobberNå(), kjøkken: harKjøkken() }) : []);

  // KOMMANDOLAGET (R17-4): knappene og TropperSpill går gjennom window.KOMMANDO (spill/kommandoer.js: troppOpprett, troppOppløs,
  // troppUtstyr, omBord, gåAv); kommandoene kaller de «rette» funksjonene her (TropperSpill.rett). Svaret er det samme som før.
  const kom = k => { const r = window.KOMMANDO ? KOMMANDO(k) : { ok: false, feil: 'Kommandolaget mangler.' }; return r.svar != null ? r.svar : r.ok ? r.svar : { feil: r.feil }; };
  // kjøretøyet sendes som nid (navnet når kommandolaget mangler)
  const nidKj = k => (k ? (window.Kommando ? Kommando.nid(k, window.KJORETOY || []) : k.navn) : null);
  function opprett(ider, navnet, bevId, kjøretøy, o = {}) { return kom({ type: 'troppOpprett', personer: ider, navn: navnet, bev: bevId, kjøretøy: nidKj(kjøretøy), våpen: o.våpen, utstyr: o.utstyr, mal: o.mal }); }
  function opprettRett(side, ider, navnet, bevId, kjøretøy, o = {}) { const F = folk(), L = leir(); if (!F || !L) return { feil: 'Ingen leir.' }; const P = F.personer.filter(p => ider.includes(p.id)), r = TR.opprett(P, navnet); if (r.feil) return r;
    const k = kjøretøy || null; if (k && TR.plass(k) < r.menn.length) return { feil: `Det er bare plass til ${TR.plass(k)} i ${k.navn}.` };
    // våpen valgt mann for mann og utstyr til troppen betales samlet – ellers en ferdig bevæpning som før
    const egen = o.våpen && Object.keys(o.våpen).length > 0, ut = (o.utstyr || []).filter(u => TR.UTSTYR[u]), lager = TR.prisMedLager ? lesLager() : null, vl = egen ? P.map(q => o.våpen[q.id] || 'rifle') : [], sum = lager ? TR.prisMedLager(vl, ut, lager).sum : TR.pris(vl, ut);
    const B = !egen && window.Strid && Strid.BEVÆPNING[bevId], alt = sum + (B && B.pris > 0 ? B.pris : 0); if (alt > 0 && !(window.OppstartSpill && OppstartSpill.betal(alt))) return { feil: `Ikke råd til våpnene og utstyret (${alt.toLocaleString('nb-NO')} kr).` };
    // (r3) det som fantes på lageret, tas derfra (gratis)
    let fraLager = ''; if (lager) { const r0 = TR.prisMedLager(vl, ut, lager, true); fraLager = TR.lagerTekst(r0.fra); if (fraLager) lagreLager(lager); }
    F.personer = F.personer.filter(p => !ider.includes(p.id)); const v = tilfV() * 6.283, s = nyttLag(r.navn, k ? k.x : L.x + Math.cos(v) * 25, k ? k.y : L.y + Math.sin(v) * 25, side || 'blå'); s.menn = r.menn; s.leder = 0; s.fraFolk = true;
    if (egen) TR.utrust(s, Object.fromEntries(P.map(q => [q.id, o.våpen[q.id] || 'rifle']))); if (ut.length) { s.utstyr = {}; for (const u of ut) s.utstyr[u] = true; }
    if (window.StridSpill) { const st = StridSpill.regel(s); if (egen) { s.strid = { ...st, bev: 'egen' }; StridSpill.regel(s); } else if (B && bevId !== 'standard') { s.strid = { ...st, bev: bevId }; StridSpill.regel(s); } } if (k) s.ombord = k; if (o.mal) s.mal = o.mal; ENHETER.push(s);
    if (s.utstyr && s.utstyr.feltradio) { if (window.KontrollromSpill && KontrollromSpill.girRadio) KontrollromSpill.girRadio(s, 'felt'); else s.radio = 'felt'; } lagre(); skitten = true;
    logg(`${r.navn} er satt opp: ${r.menn.length} fra leiren, ${r.menn[0].navn} leder` + (k ? `, om bord i ${k.navn}` : '') + (fraLager ? `. Fra lageret: ${fraLager}` : '') + '.'); return { lag: s }; }
  function oppløs(s) { return kom({ type: 'troppOppløs', lag: KOMMANDO.nid(s), stille: true }); }
  function oppløsRett(s) { const F = folk(); if (!F) return { feil: 'Leiren har ingen folk-liste.' }; if (!vedLeir(s)) return { feil: `${s.navn} må stå innen ${R.nær} m fra leiren for å oppløses.` };
    (window.LAG_OPPLØST || (window.LAG_OPPLØST = new Set())).add(s.navn);
    // (Jonas r7 #16) bilen troppen gikk av, kjører hjem til leiren når troppen oppløses der
    { const L0 = leir(), k = s.sistBil && (window.KJORETOY || []).find(q => q.navn === s.sistBil && q.side === 'blå');
      if (L0 && k && !k.sti && !k.oppdrag && !bærer(k) && Math.hypot(k.x - L0.x, k.y - L0.y) > BIL_HJEM.leir && window.KOMMANDO && window.Kommando) { const r = KOMMANDO({ type: 'kjør', kjøretøy: Kommando.nid(k, window.KJORETOY || []), x: L0.x + 25, y: L0.y - 15 }); if (r && r.ok !== false) logg(`${k.navn} kjører hjem til leiren.`); } }
    // (kritikerløkka r3, Ingrid: «å oppløse troppen kostet utstyret») kjøpte våpen og utstyr legges på lager i leiren
    let påLager = ''; if (TR.tilLager) { const r0 = TR.tilLager(lesLager(), s); påLager = TR.lagerTekst(r0.inn); if (påLager) lagreLager(r0.lager); }
    const hjem = TR.oppløs(s, window.FolkRegler ? FolkRegler.OPPGAVER : []); for (const p of hjem) { p.id = F.neste++; F.personer.push(p); } const i = ENHETER.indexOf(s); if (i >= 0) ENHETER.splice(i, 1); if (valgt === s) { valgt = null; if (window.lukkPanel) lukkPanel(); }
    lagre(); skitten = true; logg(`${s.navn} er oppløst: ${hjem.length} er tilbake i leiren (de står som «fri» i Folk).` + (påLager ? ` Utstyret er lagt på lager i leiren (${påLager}) – en ny tropp får det gratis.` : '')); return { hjem: hjem.length, påLager }; }

  // ---------- utstyret virker ----------
  KROKER.sikt.push(s => (s.utstyr && s.utstyr.kikkert ? TR.UTSTYR.kikkert.sikt : 1));
  let utAkk = 0;
  KROKER.sim.push(dt => { utAkk += dt; if (utAkk < 1) return; utAkk = 0;
    for (const s of ENHETER) { if (!s.utstyr) continue;
      // ekstra ammunisjon: halvparten av det som ble brukt siden sist, kommer tilbake
      if (s.utstyr.ammo && s.ammo !== undefined) { if (s.ammoSist !== undefined && s.ammo < s.ammoSist) s.ammo += (s.ammoSist - s.ammo) * (1 - TR.UTSTYR.ammo.sparer); s.ammoSist = s.ammo; }
      if (s.utstyr.sanitet) { if (s.stellTid === undefined) s.stellTid = tid; if (TR.pleie(s, (tid - s.stellTid) / 60)) { s.stellTid = tid; logg(`${s.navn}: saniteten har fått en såret kampklar igjen.`); if (valgt === s) visPanel(); } else if (!s.menn.some(m => m.hp > 0 && m.hp < 1)) s.stellTid = tid; } } });
  KROKER.lagTekst.push(s => (s.utstyr ? Object.keys(s.utstyr).filter(u => TR.UTSTYR[u]).map(u => TR.UTSTYR[u].navn.toLowerCase()).join(', ') || null : null));

  // ---------- om bord ----------
  function gåOmBord(s, k) { return KOMMANDO({ type: 'omBord', lag: KOMMANDO.nid(s), kjøretøy: nidKj(k) }).ok; }
  function gåOmBordRett(s, k, stille) { const f = TR.ombordFeil(s, k, Math.hypot(s.x - k.x, s.y - k.y), !!bærer(k)); if (f) { if (!stille) logg(`${s.navn}: ${f}`); return false; } s.ombord = k; s.sti = null; if (!stille) logg(`${s.navn} er om bord i ${k.navn}. Gi kjøretøyet ordre – troppen følger med.`); if (valgt === s) visPanel(); return true; }
  function gåAv(s) { if (!s.ombord) return; KOMMANDO({ type: 'gåAv', lag: KOMMANDO.nid(s) }); }
  // (kritikerløkka r2) går av der kjøretøyet står – er kjøretøyets plass ugyldig (NaN), der troppen sist var
  function gåAvRett(s) { if (!s.ombord) return; const k = s.ombord; s.ombord = null; delete s.ombordNavn; delete s.kjørFeil; s.sistBil = k.navn;
    const p = Number.isFinite(k.x) && Number.isFinite(k.y) ? [k.x + 6, k.y + 4] : Number.isFinite(s.x) && Number.isFinite(s.y) ? [s.x, s.y] : s.sistGyldig || k.sistGyldig || [s.x, s.y]; s.x = p[0]; s.y = p[1]; s.siktSkitten = true; logg(`${s.navn} har gått av ${k.navn}.`); if (valgt === s) visPanel(); skitten = true; }
  KROKER.sim.push(() => { for (const s of ENHETER) { if (s.ombordNavn && !s.ombord) { const k = (window.KJORETOY || []).find(q => q.navn === s.ombordNavn && q.side === 'blå'); if (k) s.ombord = k; delete s.ombordNavn; }
      if (!s.ombord) continue; const k = s.ombord; if (!(window.KJORETOY || []).includes(k) || !levende(s)) { s.ombord = null; continue; } if (Number.isFinite(k.x) && Number.isFinite(k.y) && !(Math.hypot(s.x - k.x, s.y - k.y) <= 2)) { s.x = k.x; s.y = k.y; skitten = true; } s.sti = null; s.retning = k.retning || s.retning; } });
  // (11. des, kritikkene: «speiderbilen blir stående igjen ved nødlageret uten melding») går troppen mer enn BIL_HJEM.fra meter fra kjøretøyet
  // den gikk av, og står kjøretøyet ledig, kjører det hjem til leiren av seg selv – og loggen sier det. Claudes forslag. I testene bare med
  // TropperSpill.bilHjemTest = true.
  const BIL_HJEM = { fra: 600, leir: 300, vent: 2500 }; let bilAkk = 0;
  (window.KJ_TEKST = window.KJ_TEKST || []).push(k => (k.venterPå && !k.sti ? `venter på ${k.venterPå}` : null));
  KROKER.sim.push(dt => { bilAkk += dt; if (bilAkk < 1) return; bilAkk = 0; if (navigator.webdriver && !(window.TropperSpill && TropperSpill.bilHjemTest)) return;
    const L = leir(); if (!L || !window.KOMMANDO || !window.Kommando) return;
    for (const s of ENHETER) { if (!s.sistBil || s.ombord) { if (s.ombord) delete s.sistBil; continue; }
      const k = (window.KJORETOY || []).find(q => q.navn === s.sistBil && q.side === 'blå'); if (!k || !levende(s)) { delete s.sistBil; continue; }
      // (15. des) en kontraktbil (eskorten, spill/selskap-visning.js) kjører aldri «hjem» til leiren når laget går av den
      if (k.kontrakt) { delete s.sistBil; delete k.venterPå; continue; }
      if (k.sti || k.oppdrag || bærer(k) || ENHETER.some(e => e.hentBil === k.navn)) { delete k.venterPå; continue; }
      // (11. des, Jonas r4 #5: «speiderbilen kjørte hjem uten troppen») – bilen venter på troppen så lenge den er på vei til et mål i nærheten
      // (der vegen sluttet), og kjører hjem når troppen går hjem eller er langt unna. Bilpanelet sier hvem den venter på.
      const d = Math.hypot(s.x - k.x, s.y - k.y), m = s.sistMål, hjemover = !!(m && Math.hypot(m[0] - L.x, m[1] - L.y) <= BIL_HJEM.leir);
      // (11. des, Jonas r5 #8: etter «Hold Mære» gikk laget 5,7 km hjem til fots mens bilen sto 394 m unna) – skal troppen hjem og bilen
      // har ventet på den, går troppen til bilen, går om bord og kjører hjem (én gang per tur; uten radio kjører bilen hjem som før)
      if (hjemover && k.venterPå === s.navn && d <= BIL_HJEM.vent && Math.hypot(s.x - L.x, s.y - L.y) > 1500 && !(tid - (s.hjemMedBilTid ?? -1e9) < 180) && !s.hentBil && !s.hjemMedBil && TR.friske(s) <= TR.plass(k) && window.kanOrdreStille && kanOrdreStille(s)) {
        s.hjemMedBil = true; s.hjemMedBilTid = tid; logg(`${s.navn} går til ${k.navn} (${Math.round(d)} m) og kjører hjem.`);
        hentBil(s, k).then(ok => { if (!ok) delete s.hjemMedBil; }); continue; }
      // (Ingrid r7 #18, Jonas r7 #16: bilen ble stående 375–482 m fra leiren etter at troppen gikk hjem til fots) – er troppen hjemme, kjører bilen også hjem
      const hjemme = Math.hypot(s.x - L.x, s.y - L.y) <= BIL_HJEM.leir;
      if (!hjemme && (d <= BIL_HJEM.fra || (!hjemover && d <= BIL_HJEM.vent))) { k.venterPå = s.navn; continue; }
      delete k.venterPå; delete s.sistBil; if (Math.hypot(k.x - L.x, k.y - L.y) <= BIL_HJEM.leir) continue;
      const r = KOMMANDO({ type: 'kjør', kjøretøy: Kommando.nid(k, window.KJORETOY || []), x: L.x + 25, y: L.y - 15 });
      if (r && r.ok !== false) logg(`${k.navn} kjører hjem til leiren – ${s.navn} ${hjemme ? 'er alt hjemme' : hjemover ? 'går hjem' : 'er langt unna'}.`); } });
  // (11. des, Ingrid r5 #5: meldingen kom 10–25 ganger mens bilen kjørte – andre deler av spillet spør også) – høyst én gang i minuttet per tropp
  const ombordSagt = new WeakMap();
  const ombordKrok = s => { if (!s.ombord) return true; const n = performance.now(); if (!(n - (ombordSagt.get(s) || -1e9) < 60000) && (!window.NYLIG_TRYKK || NYLIG_TRYKK())) { ombordSagt.set(s, n); logg(`${s.navn} sitter i ${s.ombord.navn}: trykk «Kjør dit», eller la troppen gå av først.`); } return false; };
  KROKER.kanOrdre.push(ombordKrok);
  // (R17 funn 15) «Marsjer» heter «Kjør dit» når troppen sitter på (index.html), og ordren går til kjøretøyet: det kjører langs vegene
  // så nær målet som det kommer, og troppen går av der (s.avstigning – strategi-visning.js lar den gå av når kjøretøyet står).
  // Svarer true når ordren er tatt hånd om (også når den ble avvist, f.eks. uten radiokontakt).
  // (15. des) stille = ordren kommer fra spillet selv (HJEM_STILLE: laget drar hjem uten radiokontakt): da spørres ikke radiokrokene –
  // før gikk laget om bord i bilen, ordren ble avvist fordi laget ikke hadde radio, og de ble sittende i bilen for godt
  window.OMBORD_ORDRE = (s, X, Y, stille, hvor) => { s.sistMål = [X, Y];
    const k = s && s.ombord; if (!k) return false;
    if (!stille && !KROKER.kanOrdre.filter(f => f !== ombordKrok).every(f => f(s))) return true;
    if (!Number.isFinite(X) || !Number.isFinite(Y)) return true;
    delete s.kjørFeil; const avst = s.avstigning = { x: X, y: Y, navn: hvor || 'målet', t: tid };
    if (!window.KOMMANDO || !window.Kommando) return false;
    KOMMANDO({ type: 'kjør', kjøretøy: Kommando.nid(k, window.KJORETOY || []), x: X, y: Y });
    // (20. des) et mål bilen ikke kan kjøre til (utenfor spillkartet) avvises med en gang – da sies ikke «kjører med … og går av» etterpå
    if (s.avstigning === avst) logg(`${s.navn} kjører med ${k.navn} og går av ved ${hvor || 'målet'}.`); skitten = true; return true; };
  // (kritikerløkka 26. nov, Jonas på telefon: «Kjør dit» + trykk i kartet ga bare «… trykk «Kjør dit»»). Med berøring tok marsjkroken i
  // flyt.js trykket først (bekreftelsen «Gå / Avbryt»), og den spør KROKER.kanOrdre – der stopper ombordKrok enhver ordre til en tropp om
  // bord. Denne kroken ligger foran og sender målet til kjøretøyet (OMBORD_ORDRE), både i 2D og 3D.
  const ombordMål = (X, Y) => {
    if (modus !== 'marsj' || !valgt || !valgt.ombord || valgt.side !== 'blå') return false;
    if (window.FlytSpill && FlytSpill.gruppe && FlytSpill.gruppe().length > 1) return false;
    modus = null; window.OMBORD_ORDRE(valgt, X, Y); visPanel(); skitten = true; return true; };
  ombordMål.mål = true; KROKER.trykk.unshift(ombordMål); if (KROKER.trykk3d) KROKER.trykk3d.unshift(ombordMål);

  // ---------- når bilen ikke kommer fram (kritikerløkka r2, 26. nov) ----------
  // Jonas: «Kjør dit» ga «kom ikke av gårde (finner ingen veg dit)» først etter 30 spillminutter, og så ingenting. Nå får troppen svaret
  // med en gang kjøretøyet har prøvd (window.KJ_UTFALL i kjoretoy-visning.js): kjører den, er avstigningen «i gang» (strategi-visning.js
  // lar troppen gå av når bilen står); står den alt der, går troppen av med en gang; finnes ingen veg, sier loggen det tydelig, og
  // lagpanelet får «Gå av og marsjer dit» (s.kjørFeil = målet).
  (window.KJ_UTFALL = window.KJ_UTFALL || []).push((k, r, X, Y) => {
    const s = bærer(k); if (!s || !s.avstigning) return false; const a = s.avstigning;
    if (!r.feil) { a.kjørt = true; delete s.kjørFeil; if (r.framme) { logg(`${s.navn}: ${k.navn} står alt ved ${a.navn} – troppen går av.`); return true; } return false; }
    delete s.avstigning;
    // utenfor spillkartet kan troppen heller ikke gå: ingen «Gå av og marsjer dit»
    if (/utenfor spillkartet/.test(String(r.feil))) { logg(`${k.navn} kan ikke kjøre dit: målet ligger utenfor spillkartet${window.SPILLOMRÅDE && SPILLOMRÅDE.navn ? ' (' + SPILLOMRÅDE.navn + ')' : ''}. Velg et mål innenfor.`); if (valgt === s) visPanel(); skitten = true; return true; }
    s.kjørFeil = { x: a.x, y: a.y, navn: a.navn };
    logg(`${k.navn} når ikke ${a.navn} med bil: ${String(r.feil).replace(/\.$/, '').replace(/^./, c => c.toLowerCase())}. Trykk «Gå av og marsjer dit» hos ${s.navn}, eller velg et mål ved en veg.`);
    if (valgt === s) visPanel(); skitten = true; return true; });
  function gåAvOgMarsjer(s) { const m = s.kjørFeil; if (!m) return; gåAv(s);
    // gåAv går gjennom kommandolaget; ordren gis når troppen faktisk står på bakken
    setTimeout(() => { if (s.ombord || !levende(s)) return; delete s.kjørFeil; try { const p = ordre(s, m.x, m.y); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ordren feilet */ } if (valgt === s) visPanel(); }, 50); }
  KROKER.lagTekst.push(s => (s.ombord && s.kjørFeil ? `${s.ombord.navn} kommer ikke fram med bil` : null));
  // Første «Kjør dit» henter vegkartet (opptil et halvt minutt). Med høy fart gikk 30 spillminutter før svaret kom, og strategi-visning.js
  // ga opp («kom ikke av gårde») – så mens vegkartet hentes, venter avstigningen (a.t flyttes fram).
  KROKER.sim.push(() => { if (window.VEGNETT) return; for (const s of ENHETER) { const a = s.avstigning; if (a && !a.kjørt && s.ombord) a.t = tid; } });

  // ---------- mål i vann (kritikerløkka r2, Ingrid) ----------
  // ordre() i index.html spør her når ruta ikke finnes: ligger målet i en rute man ikke kan gå i (vann), gis to forslag på land –
  // nærmeste framkommelige rute (innen BREDD_SØK m), og første framkommelige rute på linja fra målet tilbake mot laget. BREDD_SØK er Claudes forslag.
  const BREDD_SØK = 1500;
  window.MÅL_PÅ_LAND = (v, sx, sy, X, Y) => {
    if (!v || !v.K || typeof Terreng === 'undefined') return [];
    const [ti, tj] = Terreng.rute(v, X, Y), inne = (i, j) => i >= 0 && j >= 0 && i < v.w && j < v.h, fram = (i, j) => inne(i, j) && Terreng.fart(v.K[j * v.w + i], v.V ? v.V[j * v.w + i] : 0) > 0;
    if (fram(ti, tj)) return [];
    const ut = [], n = Math.ceil(BREDD_SØK / v.r); let best = null, bd = Infinity;
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const d = a * a + b * b; if (d < bd && fram(ti + a, tj + b)) { bd = d; best = [ti + a, tj + b]; } }
    if (best) ut.push(Terreng.senter(v, best[0], best[1]));
    const L = Math.hypot(sx - X, sy - Y), steg = Math.max(1, Math.ceil(L / (v.r / 2)));
    for (let q = 1; q <= steg; q++) { const x = X + (sx - X) * q / steg, y = Y + (sy - Y) * q / steg, [i, j] = Terreng.rute(v, x, y); if (fram(i, j)) { ut.push(Terreng.senter(v, i, j)); break; } }
    return ut; };

  // ---------- aldri NaN (kritikerløkka r2) ----------
  // Et lag med x/y = NaN (fra et kjøretøy som mistet ruta) ødela garnisonen, krigskartet og lagringen. Siste gyldige plass huskes
  // (s.sistGyldig) og settes tilbake; uten den: kjøretøyet laget sitter i, ellers leiren.
  let nanMeldt = new Set();
  KROKER.sim.push(() => { for (const s of ENHETER) { if (Number.isFinite(s.x) && Number.isFinite(s.y)) { s.sistGyldig = [s.x, s.y]; continue; }
    const k = s.ombord, L = leir(), p = s.sistGyldig || (k && Number.isFinite(k.x) && Number.isFinite(k.y) ? [k.x, k.y] : L ? [L.x + 15, L.y + 15] : [kam.x, kam.y]);
    s.x = p[0]; s.y = p[1]; s.sti = null; s.siktSkitten = true; skitten = true;
    if (s.side === 'blå' && !nanMeldt.has(s)) { nanMeldt.add(s); logg(`${s.navn} mistet ruta og står der de sist var.`); } } });
  KROKER.lagTekst.push(s => (s.ombord ? `om bord i ${s.ombord.navn}` : s.fraFolk ? 'egen tropp' : null));
  // (11. des, kritikkene: «en knapp Til leiren i lagpanelet», og speiderbilen ble stående igjen når troppen gikk hjem) «Til leiren»:
  // sitter troppen på, kjører kjøretøyet hjem; står et ledig eget kjøretøy innen R.bord, går troppen om bord og kjører; ellers marsjerer de
  // (11. des, Ingrid r5 #4: «radiokontakt» og samtidig «Til leiren (ingen radio)» for en tropp i bilen) – radiosjekken for «Til leiren» ser
  // bort fra at troppen sitter på (ombordKrok sier nei til vanlige ordre, men bilen kan få ordren)
  const utenBil = (s, f) => { const o = s.ombord; if (!o) return f(); s.ombord = null; try { return f(); } finally { s.ombord = o; } };
  function tilLeiren(s) { const L = leir(); if (!L) return; const X = L.x + 20, Y = L.y + 20;
    // (Ingrid r2 #3: «Til leiren» virket uten radiokontakt, mens forsvarsordren ikke nådde fram) – samme regel som annen ordre
    if (!utenBil(s, () => KROKER.kanOrdre.every(f => f(s)))) { logg(`${s.navn} kan ikke få ordre nå – ingen radiokontakt.`); return; }
    // (Ingrid r6 #1, Jonas r6 #1: laget gikk av og på bilen i ring nær leiren) – innen 600 m fra leiren går laget, uten bil
    if (!s.ombord && Math.hypot(s.x - L.x, s.y - L.y) > 600) { let best = null, bd = R.bord; for (const k of biler()) { if (bærer(k)) continue; const d = Math.hypot(s.x - k.x, s.y - k.y); if (d <= bd && TR.friske(s) <= TR.plass(k)) { bd = d; best = k; } }
      if (best) gåOmBord(s, best);
      // (Jonas r9 #3: laget sto ved Speiderbil 1, 835 m fra leiren, men gikk til fots) – en ledig bil innen 300 m: laget går til den og kjører hjem
      else { let nær = null, nd = 300; for (const k of biler()) { if (bærer(k)) continue; const d = Math.hypot(s.x - k.x, s.y - k.y); if (d < nd && TR.friske(s) <= TR.plass(k)) { nd = d; nær = k; } }
        if (nær) { s.hjemMedBil = true; s.hjemMedBilTid = tid; logg(`${s.navn} går til ${nær.navn} (${Math.round(nd)} m) og kjører hjem.`); hentBil(s, nær).then(ok => { if (!ok) delete s.hjemMedBil; }); if (typeof visPanel === 'function') visPanel(); return; } } }
    if (s.ombord && window.OMBORD_ORDRE) { OMBORD_ORDRE(s, X, Y, false, 'leiren'); }
    else KOMMANDO({ type: 'ordre', lag: KOMMANDO.nid(s), x: X, y: Y });
    if (typeof visPanel === 'function') visPanel(); }
  KROKER.lagKnapper.push((s, H) => { if (s.side !== 'blå' || s.karakter || s.leirvakt || !leir() || vedLeir(s) || s.spøkelse) return;
    const b = knapp('Til leiren', false, () => tilLeiren(s)); b.id = 'tilleirknapp'; b.title = s.ombord ? `${s.ombord.navn} kjører ${s.navn} hjem til leiren` : `${s.navn} går hjem til leiren (med et ledig kjøretøy innen ${R.bord} m kjører de)`;
    // (11. des, Jonas r3 #10) uten radiokontakt ser knappen dempet ut og sier hvorfor
    if (!utenBil(s, () => kanOrdreStille(s))) { b.style.opacity = '.55'; b.title = `${s.navn} har ikke radiokontakt og kan ikke få ordre nå`; b.textContent = 'Til leiren (ingen radio)'; } H.appendChild(b); });
  KROKER.lagKnapper.push((s, H) => { if (s.side !== 'blå' || s.karakter) return; if (s.ombord) { if (s.kjørFeil) { const b = knapp('Gå av og marsjer dit', false, () => gåAvOgMarsjer(s)); b.id = 'gaaavmarsj'; H.appendChild(b); } H.appendChild(knapp('Gå av', false, () => gåAv(s))); return; }
    if (!s.leirvakt && vedLeir(s)) { const b = knapp('Våpen og utstyr', false, () => endre(s)); b.id = 'utstyrknapp'; H.appendChild(b); }
    let best = null, bd = R.bord; for (const k of biler()) { if (bærer(k)) continue; const d = Math.hypot(s.x - k.x, s.y - k.y); if (d <= bd && TR.friske(s) <= TR.plass(k)) { bd = d; best = k; } } if (best) { const b = knapp(`Gå om bord i ${best.navn}`, false, () => gåOmBord(s, best)); b.id = 'ombordknapp'; H.appendChild(b); return; }
    // (kritikerløkka r3, Ingrid: «Speiderbil 1 ble stående ved låven – troppen kunne ikke gå om bord») et ledig eget kjøretøy lenger unne (innen
    // HENT_BIL): «Hent Speiderbil 1» – troppen går dit og går om bord når den er framme (hentBilSteg)
    if (s.hentBil) return; let hent = null, hd = HENT_BIL; for (const k of biler()) { if (bærer(k) || ENHETER.some(e => e !== s && e.hentBil === k.navn)) continue; const d = Math.hypot(s.x - k.x, s.y - k.y); if (d < hd && TR.friske(s) <= TR.plass(k)) { hd = d; hent = k; } }
    if (hent) { const b = knapp(`Hent ${hent.navn} (${hd >= 1000 ? String(Math.round(hd / 100) / 10).replace('.', ',') + ' km' : Math.round(hd) + ' m'})`, false, () => hentBil(s, hent)); b.id = 'hentbilknapp'; b.title = `${s.navn} går til ${hent.navn} og går om bord`; H.appendChild(b); } });
  KROKER.lagTekst.push(s => (s.hentBil && !s.ombord ? `går for å hente ${s.hentBil}` : null));
  // Claudes forslag: et eget kjøretøy innen 3 km kan hentes til fots
  const HENT_BIL = 3000;
  async function hentBil(s, k) { if (!utenBil(s, () => kanOrdreStille(s))) return false;   // (Ingrid r7 #6) spillet spør selv: ingen «ordren når ikke fram» i loggen
 s.hentBil = k.navn; s.hentBilTid = tid;
    try { await ordre(s, k.x, k.y); } catch (e) { /* ordren feilet */ }
    if (!s.sti && Math.hypot(s.x - k.x, s.y - k.y) > R.bord) { delete s.hentBil; logg(`${s.navn} finner ingen rute til ${k.navn}.`); if (valgt === s) visPanel(); return false; }
    // (20. des) på vei hjem har «går til … og kjører hjem» alt sagt det
    s.hentBil = k.navn; s.hentBilSti = s.sti; if (!s.hjemMedBil) logg(`${s.navn} går for å hente ${k.navn} og går om bord når de er framme.`); if (valgt === s) visPanel(); return true; }
  KROKER.sim.push(() => { for (const s of ENHETER) { if (!s.hentBil) continue; const k = (window.KJORETOY || []).find(q => q.navn === s.hentBil && q.side === 'blå');
    // en ny ordre (en annen rute enn den hentBil ga) avbryter hentingen
    if (!k || !levende(s) || s.ombord || bærer(k) || (s.sti && s.hentBilSti && s.sti !== s.hentBilSti)) { delete s.hentBil; delete s.hentBilSti; delete s.hjemMedBil; continue; }
    if (Math.hypot(s.x - k.x, s.y - k.y) <= R.bord && !k.sti) { delete s.hentBil; delete s.hentBilSti; s.sti = null;
      // (20. des) på vei hjem kjører bilen selv – «Gi kjøretøyet ordre» ville vært feil beskjed
      if (s.hjemMedBil) gåOmBordRett(s, k, true); else gåOmBord(s, k);
      if (s.hjemMedBil) { delete s.hjemMedBil; const L = leir(); if (L && s.ombord === k && typeof window.kjørTil === 'function') { s.avstigning = { x: L.x, y: L.y, navn: 'leiren', t: tid }; window.kjørTil(k, L.x, L.y); } }
      continue; }
    if (!s.sti && !s.planlegger && tid - (s.hentBilTid || 0) > 2) { delete s.hentBil; logg(`${s.navn} kom ikke helt fram til ${k.navn} (${Math.round(Math.hypot(s.x - k.x, s.y - k.y))} m unna). Gi en ny ordre nærmere bilen.`); if (valgt === s) visPanel(); } } });
  (window.KJ_TEKST = window.KJ_TEKST || []).push(k => { const s = bærer(k); return s ? `frakter ${s.navn}` : null; });

  // ---------- oppløs fra lagpanelet (runde 8, kritiker D: «ingen synlig måte å oppløse en tropp») ----------
  // Ved leiren (innen R.nær): «Oppløs troppen» – første trykk spør (knappen sier hva som skjer), andre trykk oppløser.
  // Ute: «Send hjem og oppløs» – troppen marsjerer hjem og oppløses når den er innen R.nær; en ny ordre fra deg avbryter det.
  // BEKREFT_MS (Claudes forslag): så lenge står spørsmålet før knappen går tilbake.
  const BEKREFT_MS = 6000; let spør = null;
  const kanOppløses = s => s.side === 'blå' && !s.karakter && !s.leirvakt && !s.ai && levende(s);
  function sendHjem(s) { const L = leir(); if (!L || !kanOppløses(s)) return false; if (vedLeir(s)) return !oppløs(s).feil;
    // (Ingrid r7 #7: «Send hjem og oppløs» gikk gjennom uten radio, mens «Til leiren» var grå) – samme regel som annen ordre
    if (!utenBil(s, () => kanOrdreStille(s))) { logg(`${s.navn} kan ikke få ordre nå – ingen radiokontakt.`); return false; }
    if (s.ombord) gåAv(s); const v = tilfV() * 6.283; delete s.hjemOppløs;
    try { const p = ordre(s, L.x + Math.cos(v) * 30, L.y + Math.sin(v) * 30); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ordren feilet: laget blir stående */ }
    // settes ETTER ordren: ordre() avbryter oppløsningen ved en ny ordre fra spilleren (Jonas/Ingrid r7 #7)
    s.hjemOppløs = true;
    logg(`${s.navn} går hjem til leiren og oppløses når de er framme (en ny ordre avbryter det).`); if (valgt === s) visPanel(); return true; }
  KROKER.lagKnapper.push((s, H) => { if (!kanOppløses(s)) return; const n = TR.friske(s), nær = vedLeir(s), klar = spør && spør.s === s && performance.now() < spør.til;
    if (nær) { const b = knapp(klar ? `Bekreft: oppløs (${n} til leiren)` : 'Oppløs troppen', false, () => { if (spør && spør.s === s && performance.now() < spør.til) { spør = null; const r = oppløs(s); if (r.feil) logg(r.feil); if (window.LeirSpill && LeirSpill.visMeny) LeirSpill.visMeny(); return; }
        spør = { s, til: performance.now() + BEKREFT_MS }; logg(`Trykk «Bekreft» for å oppløse ${s.navn}: de ${n} som lever, går tilbake til arbeid i leiren (som «fri» i Folk)${s.utstyr || s.menn.some(m => m.valgt && m.valgt !== 'rifle') ? '. Kjøpte våpen og utstyr legges på lager i leiren – en ny tropp får dem gratis' : ''}.`); visPanel();
        setTimeout(() => { if (spør && spør.s === s && performance.now() >= spør.til) { spør = null; if (valgt === s) visPanel(); } }, BEKREFT_MS + 50); });
      b.id = 'opplosknapp'; b.title = 'De som lever, går tilbake til arbeid i leiren'; if (klar) b.classList.add('oppløs-klar'); H.appendChild(b); return; }
    if (s.hjemOppløs) return; const b = knapp('Send hjem og oppløs', false, () => sendHjem(s)); b.id = 'opplosknapp'; b.title = `Troppen marsjerer hjem og oppløses innen ${R.nær} m fra leiren`; if (!nær && !utenBil(s, () => kanOrdreStille(s))) { b.style.opacity = '.55'; b.title = `${s.navn} har ikke radiokontakt og kan ikke få ordre nå`; } H.appendChild(b); });
  KROKER.lagTekst.push(s => (s.hjemOppløs ? 'på vei hjem for å oppløses' : null));
  // (Jonas r7 #1: «den automatiske hjem-ordren kommer ikke fram») – en hjemordre fra spillet selv (ingen radiosjekk): et lag om bord
  // kjører bilen hjem (en vanlig marsjordre slettes for lag om bord), ellers går det. Svarer false når det ikke gikk.
  function hjemStille(s) { const L = leir(); if (!L || !s) return false; const X = L.x + 20, Y = L.y + 20;
    // (Jonas r8 #3: bilen kjørte tom hjem mens laget gikk 3–4 km, bilen sto 6 m unna) – står en ledig bil innen R.bord, går laget om bord
    if (!s.ombord && Math.hypot(s.x - L.x, s.y - L.y) > 600) { let best = null, bd = R.bord; for (const k of biler()) { if (bærer(k) || k.oppdrag) continue; const d = Math.hypot(s.x - k.x, s.y - k.y); if (d <= bd && TR.friske(s) <= TR.plass(k)) { bd = d; best = k; } }
      if (best) { gåOmBordRett(s, best, true); }
      // (Ingrid r9 #12: bilen sto 160 m unna, men laget gikk 1,1 km hjem) – en ledig bil innen 300 m: laget går til den og kjører hjem
      else { let nær = null, nd = 300; for (const k of biler()) { if (bærer(k) || k.oppdrag) continue; const d = Math.hypot(s.x - k.x, s.y - k.y); if (d < nd && TR.friske(s) <= TR.plass(k)) { nd = d; nær = k; } }
        if (nær && !s.hentBil) { s.hjemMedBil = true; s.hjemMedBilTid = tid; hentBil(s, nær).then(ok => { if (!ok) { delete s.hjemMedBil; const p = ordre(s, X, Y, true); if (p && p.catch) p.catch(() => {}); } }); return true; } } }
    if (s.ombord && window.OMBORD_ORDRE) { OMBORD_ORDRE(s, X, Y, true, 'leiren'); return true; }
    try { const p = ordre(s, X, Y, true); if (p && p.catch) p.catch(() => {}); return true; } catch (e) { return false; } }
  window.HJEM_STILLE = hjemStille;
  // ---------- (11. des, kritikkrunde 7: Ingrid #2, #5, #20) LAG UTEN RADIO SOM ER FERDIGE, GÅR HJEM ----------
  // «Hentelaget sto 16 t i Tau med personen», «Hentelag 1 ble stående 20 t utenfor radio etter at det var framme». Et eget lag som står
  // uten oppgave og uten radiokontakt i SELVHJEM.vent spillminutter, går (eller kjører) hjem selv, sier det i loggen og stopper ⏭.
  // Ikke: lag i forsvar, garnison, nedgravd (en utpost du har satt), om bord på vei, i kamp (beskutt siste 30 min), ved et sted med en
  // holdekontrakt som pågår, eller ved en kontraktbil som venter (eskorte). Claudes forslag: vent 60 min, minst 600 m fra leiren.
  const SELVHJEM = { vent: 60, fra: 600, kamp: 30, hold: 700, bil: 400 };
  let selvAkk = 0;
  function bliIgjen(s) {
    if (s.forsvar || s.garnisonHold || s.nedgravd || s.graver || s.hjemOppløs || s.jakt) return true;
    if (s.beskuttTid !== undefined && tid - s.beskuttTid < SELVHJEM.kamp) return true;
    // (15. des) kamp mot bygdevernet (krig-visning.js setter vernKampTid hver runde) er også kamp
    if (s.vernKampTid !== undefined && tid - s.vernKampTid >= 0 && tid - s.vernKampTid < SELVHJEM.kamp) return true;
    // (15. des) et lag som er i ferd med å ta tettstedet det står i (store steder tar timer), blir til det er gjort
    try { const by = window.GarnisonSpill && GarnisonSpill.byFor ? GarnisonSpill.byFor(s) : null, t = by && typeof TETTSTEDER !== 'undefined' ? TETTSTEDER.get(by.e.id) : null;
      if (t && t.inntar && t.inntar.side === s.side) return true; } catch (e) { /* uten tettsteder */ }
    const aktive = window.SelskapSpill && SelskapSpill.aktive ? SelskapSpill.aktive() : [];
    for (const k of aktive) {
      if (k.type === 'hold' && k.sted && Math.hypot(s.x - k.sted.x, s.y - k.sted.y) <= SELVHJEM.hold) return true;
      if (k.type === 'eskorte') { const b = (window.KJORETOY || []).find(q => q.navn === k.bil); if (b && Math.hypot(s.x - b.x, s.y - b.y) <= SELVHJEM.bil) return true; } }
    return false; }
  KROKER.sim.push(dt => { selvAkk += dt; if (selvAkk < 1) return; selvAkk = 0;
    if (navigator.webdriver && !(window.TropperSpill && TropperSpill.selvHjemTest)) return; selvHjemSteg(); });
  function selvHjemSteg() { const L = leir(); if (!L) return 0; let n = 0;
    for (const s of ENHETER) { if (s.side !== 'blå' || s.karakter || s.leirvakt || s.ai || s.spøkelse || !levende(s)) continue;
      const opptatt = s.sti || s.planlegger || (s.kø && s.kø.length) || (s.ombord && (s.ombord.sti || s.ombord.rute)) || s.avstigning;
      if (opptatt || Math.hypot(s.x - L.x, s.y - L.y) <= SELVHJEM.fra || kanOrdreStille(s) || bliIgjen(s)) { delete s.roFra; continue; }
      // et forsøk som ikke førte laget hjem (ingen vei), prøves høyst hver tredje spilltime
      if (s.selvHjemTid !== undefined && tid - s.selvHjemTid < 180) continue;
      if (s.roFra === undefined) { s.roFra = tid; continue; }
      // (Ingrid r8 #11: «en time uten oppgave» 14 min etter leveringen) – tida regnes fra en kontrakt ved stedet ble levert
      { const lv = window.SelskapSpill && SelskapSpill.levertVed ? SelskapSpill.levertVed(s.x, s.y, 1500) : -Infinity; if (lv > s.roFra) s.roFra = lv; }
      if (tid - s.roFra < SELVHJEM.vent) continue;
      // (15. des) grunnen sies FØR «… kjører med lastebilen og går av ved leiren» (før kom den sist)
      delete s.roFra; s.selvHjemTid = tid;
      const t = `${s.navn} har stått uten radiokontakt og uten oppgave i en time og går hjem til leiren`;
      logg(t + '.'); if (!hjemStille(s)) continue; n++; try { window.dispatchEvent(new CustomEvent('riksbrudd-hendelse', { detail: { type: 'annet', tekst: t, x: s.x, y: s.y } })); } catch (e) { /* uten flyt */ } }
    return n; }
  // (r7 #7) avbrytes nå i ordre() i index.html og ved Stopp – før slettet radiosjekkene (kanOrdre) oppløsningen
  let hjemAkk = 0;
  function hjemSteg() { let n = 0; for (const s of ENHETER.slice()) { if (!s.hjemOppløs) continue; if (!levende(s)) { delete s.hjemOppløs; continue; } if (vedLeir(s)) { delete s.hjemOppløs; const r = oppløsRett(s); if (r.feil) logg(r.feil); else n++; } } return n; }
  KROKER.sim.push(dt => { hjemAkk += dt; if (hjemAkk < .5) return; hjemAkk = 0; hjemSteg(); });

  // ---------- panelet ----------
  const css = document.createElement('style');
  css.textContent = `#tropppanel{ position:fixed; right:10px; top:calc(var(--topp,58px) + 56px); z-index:30; display:none; width:min(400px,94vw); max-height:calc(100vh - var(--topp,58px) - 120px); overflow:auto; padding:10px 12px 12px; background:#1c170f; border:1px solid #c9b26a; color:var(--ink,#e7dcc3); font-size:14px; }
#tropppanel.på{ display:block; } #tropppanel h2{ margin:0 28px 2px 0; font-size:19px; } #tropppanel h3{ margin:12px 0 4px; font-size:12.5px; text-transform:uppercase; letter-spacing:.06em; color:var(--ink-dim,#a99); } #tropppanel small{ color:var(--ink-dim,#a99); }
#tropppanel .lukk{ position:absolute; right:6px; top:4px; background:none; border:0; color:inherit; font-size:22px; min-width:34px; min-height:34px; cursor:pointer; }
#tropppanel input, #tropppanel select, #tropppanel button{ background:#2a2318; border:1px solid var(--rule,#4a4030); color:var(--ink,#e7dcc3); min-height:36px; padding:2px 10px; font:inherit; font-size:14px; } #tropppanel input, #tropppanel select{ width:100%; box-sizing:border-box; } #tropppanel button{ cursor:pointer; } #tropppanel button.hoved{ border-color:#c9b26a; } #tropppanel button:disabled{ opacity:.5; }
#tropppanel label{ display:grid; grid-template-columns:96px 1fr; gap:8px; align-items:center; margin:5px 0; }
#tropppanel .p{ display:grid; grid-template-columns:26px 1fr auto; gap:6px; align-items:center; padding:5px 4px; border-bottom:1px solid #2e281e; cursor:pointer; } #tropppanel .p.på{ background:#2f2819; } #tropppanel .p .h{ width:20px; height:20px; border:1px solid #c9b26a; text-align:center; line-height:18px; } #tropppanel .p small{ display:block; }
body.smal #tropppanel, body.kort #tropppanel{ left:0; right:0; top:auto; bottom:0; width:auto; max-height:70vh; border-width:1px 0 0; }
#tropppanel .maler{ display:grid; grid-template-columns:1fr 1fr; gap:6px; } #tropppanel .maler button{ text-align:left; padding:6px 9px; } #tropppanel .maler button small{ display:block; font-size:12px; line-height:1.25; }
#tropppanel .p select{ width:auto; min-height:30px; padding:0 4px; font-size:13px; } #tropppanel .u{ display:grid; grid-template-columns:26px 1fr auto; gap:6px; align-items:center; padding:5px 4px; border-bottom:1px solid #2e281e; cursor:pointer; } #tropppanel .u.på{ background:#2f2819; } #tropppanel .u .h{ width:20px; height:20px; border:1px solid #c9b26a; text-align:center; line-height:18px; } #tropppanel .u small{ display:block; }
#tropppanel .sum{ margin-top:10px; padding:8px 9px; border:1px solid #5a4a2a; background:#241d12; font-size:13.5px; line-height:1.45; } #tropppanel .sum b{ color:#e8d48a; } #tropppanel .sum .advar{ color:#e8b06a; }
#tropppanel .stopp{ margin-top:10px; padding:8px 10px; border:1px solid #c0603a; background:#3a1d12; color:#f2c9a8; font-size:13.5px; line-height:1.4; } #tropppanel .stopp div + div{ margin-top:3px; }
#tropppanel small.hold{ color:#c9b98a; } #panel button.oppløs-klar{ border-color:#e0804a; background:#4a2414; color:#f6d2b4; }
#tropppanel .kolonner, #tropppanel .kol{ display:contents; }
#tropppanel .liste{ margin:6px 0 4px; } #tropppanel .liste .l{ display:flex; justify-content:space-between; align-items:center; gap:8px; padding:5px 2px; border-bottom:1px solid #2e281e; }
#tropppanel .liste .l small{ display:block; line-height:1.3; } #tropppanel .liste .l small.radio{ color:#9fb98a; } #tropppanel .liste .l.uten small.radio{ color:#e8a46a; } #tropppanel .liste .l button{ flex:none; min-height:32px; }
#tropppanel .kol h2{ font-size:16px; margin:2px 0 1px; } #tropppanel .kol .liste{ margin-bottom:8px; } #tropppanel h2.ny{ margin-top:14px; padding-top:10px; border-top:1px solid #5a4a2a; }
#tropppanel .opprett{ position:sticky; bottom:-12px; z-index:2; margin:10px -12px -12px; padding:8px 12px; background:#17120a; border-top:1px solid #5a4a2a; } #tropppanel .opprett button{ min-height:40px; }
#leirmeny .tropper .t{ display:flex; justify-content:space-between; align-items:center; gap:8px; padding:4px 0; border-bottom:1px solid #2e281e; font-size:14px; } #leirmeny .tropper .t small{ display:block; color:var(--ink-dim,#a99); }`;
  document.head.appendChild(css);
  const panel = el('div', { id: 'tropppanel', role: 'dialog', 'aria-label': 'Tropper' }); document.body.appendChild(panel);
  const lukk = () => { panel.classList.remove('på'); endrer = null; };
  // ---------- bytte våpen og utstyr på en tropp som finnes (17. nov, brukeren) ----------
  // Bare ved leiren. Du betaler for det nye; det som byttes ut, gir ingenting tilbake.
  let endrer = null, nyVåpen = {}, nyUtstyr = new Set();
  const nåVåpen = m => m.valgt || '';
  function endre(s) { if (!vedLeir(s)) { logg(`${s.navn} må stå innen ${R.nær} m fra leiren for å bytte våpen og utstyr.`); return false; } endrer = s; nyVåpen = {}; s.menn.forEach((m, i) => { nyVåpen[i] = nåVåpen(m); }); nyUtstyr = new Set(Object.keys(s.utstyr || {}).filter(u => TR.UTSTYR[u])); if (s.radio === 'felt') nyUtstyr.add('feltradio'); panel.classList.add('på'); sist = ''; vis(true); return true; }
  function endrePris(s) { let sum = 0; s.menn.forEach((m, i) => { const v = nyVåpen[i]; if (m.hp > 0 && v && v !== nåVåpen(m)) sum += TR.VÅPEN[v].pris; }); for (const u of nyUtstyr) if (!(s.utstyr && s.utstyr[u]) && !(u === 'feltradio' && s.radio === 'felt')) sum += TR.UTSTYR[u].pris; return sum; }
  function brukEndring(s) { return kom({ type: 'troppUtstyr', lag: KOMMANDO.nid(s), våpen: Object.fromEntries(Object.entries(nyVåpen).map(([i, v]) => [i, v || ''])), utstyr: [...nyUtstyr] }); }
  // det kommandoen gjør: våpen mann for mann (tom = rifle) og utstyret til troppen; nyVåpen/nyUtstyr er det panelet har valgt
  function brukEndringRett(s, våpen, utstyr) { if (våpen) nyVåpen = { ...våpen }; if (utstyr) nyUtstyr = new Set(utstyr); const sum = endrePris(s); if (sum > 0 && !(window.OppstartSpill && OppstartSpill.betal(sum))) return { feil: `Ikke råd (${sum.toLocaleString('nb-NO')} kr).` };
    s.menn.forEach((m, i) => { const v = nyVåpen[i]; if (v && TR.VÅPEN[v]) m.valgt = v; else delete m.valgt; }); const u = {}; for (const id of nyUtstyr) u[id] = true; s.utstyr = Object.keys(u).length ? u : undefined; if (!s.utstyr) delete s.utstyr;
    if (window.StridSpill) { const st = StridSpill.regel(s); s.strid = { ...st, bev: 'egen' }; s.bevSatt = null; StridSpill.regel(s); }
    if (nyUtstyr.has('feltradio') && s.radio !== 'felt') { if (window.KontrollromSpill && KontrollromSpill.girRadio) KontrollromSpill.girRadio(s, 'felt'); else s.radio = 'felt'; }
    lagre(); skitten = true; logg(`${s.navn} har fått nye våpen og utstyr${sum ? ' for ' + sum.toLocaleString('nb-NO') + ' kr' : ''}.`); return { sum }; }
  function byggEndre(s) { const f = document.createDocumentFragment(), FM = window.Formasjon; f.append(kn('×', lukk, { klasse: 'lukk', 'aria-label': 'Lukk' }), el('h2', {}, 'Våpen og utstyr'), el('small', {}, `${s.navn}. Du betaler for det nye; det som byttes ut, gir ingenting tilbake.`));
    f.append(el('h3', {}, 'Mannskapet')); s.menn.forEach((m, i) => { if (!(m.hp > 0)) return; const sv = el('select', { 'data-mann': String(i), 'aria-label': 'Våpen til ' + m.navn }); sv.append(el('option', { value: '' }, `Som rollen (${m.rolle})`)); for (const [vid, V] of Object.entries(TR.VÅPEN)) { const o = el('option', { value: vid }, V.navn + (V.pris && vid !== nåVåpen(m) ? ` · ${(V.pris / 1000).toLocaleString('nb-NO')} 000 kr` : '')); sv.append(o); } sv.value = nyVåpen[i] || '';
      sv.onchange = () => { nyVåpen[i] = sv.value; vis(true); }; f.append(el('div', { klasse: 'p', style: 'cursor:default;grid-template-columns:1fr auto' }, el('span', {}, el('b', {}, m.navn), el('small', {}, `${m.rolle}${m.hp < 1 ? ' · såret' : ''}${FM ? ' · ' + FM.NIVÅ[FM.nivå(m.erf || 0)].toLowerCase() : ''}`)), sv)); });
    f.append(el('h3', {}, 'Utstyr til troppen')); for (const [uid, U] of Object.entries(TR.UTSTYR)) { const har = !!(s.utstyr && s.utstyr[uid]) || (uid === 'feltradio' && s.radio === 'felt'), på = nyUtstyr.has(uid), rad = el('div', { klasse: 'u' + (på ? ' på' : ''), 'data-utstyr': uid, role: 'checkbox', 'aria-checked': String(på), tabindex: '0' }, el('span', { klasse: 'h' }, på ? '✓' : ''), el('span', {}, el('b', {}, U.navn), el('small', {}, U.tekst)), el('small', {}, har ? 'har' : U.pris.toLocaleString('nb-NO') + ' kr'));
      rad.onclick = () => { if (uid === 'feltradio' && s.radio === 'felt') return; if (nyUtstyr.has(uid)) nyUtstyr.delete(uid); else nyUtstyr.add(uid); vis(true); }; f.append(rad); }
    const sum = endrePris(s), kasse = window.OppstartSpill && OppstartSpill.tilstand() ? OppstartSpill.tilstand().penger : 0; f.append(el('div', { klasse: 'sum', id: 'troppsum' }, 'Pris for endringene: ', el('b', {}, sum.toLocaleString('nb-NO') + ' kr'), sum > kasse ? el('span', { klasse: 'advar' }, ' – ikke råd') : ''));
    f.append(el('div', { klasse: 'opprett' }, kn('Bruk endringene', () => { const r = brukEndring(s); if (r.feil) { logg(r.feil); return; } lukk(); if (valgt === s) visPanel(); }, { klasse: 'hoved', id: 'troppbruk' })));
    return f; }
  // ---------- (runde 12, PC-kritiker F: «"Tropper"-knappen åpner bare "Lag ny tropp" og viser ikke troppene du har») ----------
  // Øverst i panelet: troppene og lagene du har – navn, mann, hvor de er, radiokontakt og «Velg». «Lag ny tropp» står under.
  const KR = () => (window.KontrollromSpill && KontrollromSpill.på && KontrollromSpill.på() ? KontrollromSpill : null);
  function hvor(s) { const L = leir(), k = KR(), I = k && k.info ? k.info(s) : null, kontakt = !k || !k.kanNå || k.kanNå(s), gb = k && k.garnisonI ? k.garnisonI(s) : null;
    if (!kontakt && I && I.meldt && L && window.Kontrollrom) return `sist meldt dag ${Math.floor(I.meldt.tid / 1440) + 1} ${typeof klokkeslett === 'function' ? klokkeslett(I.meldt.tid) : ''}, ${Kontrollrom.retning(L, I.meldt)} for leiren`;
    if (!kontakt) return 'ukjent – ikke meldt';
    if (s.ombord) return (s.ombord.sti ? 'kjører i ' : 'om bord i ') + s.ombord.navn + (s.avstigning ? ' mot ' + s.avstigning.navn : '');
    if (gb) return 'garnison i ' + gb.e.navn; if (vedLeir(s)) return 'i leiren';
    const mot = s.sti && s.sti.length ? s.sti[s.sti.length - 1] : null; if (s.planlegger) return 'planlegger marsj';
    return (s.sti ? 'på marsj · ' : '') + (L && window.Kontrollrom ? Kontrollrom.retning(L, mot ? { x: mot[0], y: mot[1] } : s, 'leiren') + (mot ? ' (målet)' : '') : ''); }
  function velgLag(s) { const k = KR(), I = k && k.info ? k.info(s) : null, ser = !k || !k.kanNå || k.kanNå(s), p = ser || !(I && I.meldt) ? s : I.meldt;
    valgt = s; kam.x = p.x; kam.y = p.y; if (typeof på3d !== 'undefined' && på3d && typeof slå3d === 'function') slå3d(false); lukk(); visPanel(); skitten = true; }
  // (runde 13, kritiker H: «Vaktlaget 4 av 4 mann» etter at én var falt og én såret) friske, sårede og falne hver for seg – de falne
  // trekkes fra straks de er meldt i loggen (folk-visning.js melder dem med en gang, også uten radiokontakt)
  const mannTekst = s => (window.StrategiSpill && StrategiSpill.mannTekst ? StrategiSpill.mannTekst(s) : `${TR.friske(s)} av ${s.menn.length} mann`);
  function liste(f) { const lag = egne().filter(levende); if (!lag.length) return false; const k = KR();
    f.append(el('h2', {}, 'Troppene dine'), el('small', {}, `${lag.length} ${lag.length === 1 ? 'lag' : 'lag og tropper'} · trykk «Velg» for å gi ordre i kartet.`));
    const boks = el('div', { klasse: 'liste', id: 'troppliste' });
    for (const s of lag) { const n = TR.friske(s), kontakt = !k || !k.kanNå || k.kanNå(s), gb = kontakt && k && k.garnisonI ? k.garnisonI(s) : null;
      boks.append(el('div', { klasse: 'l' + (kontakt ? '' : ' uten'), 'data-tropp': s.navn }, el('div', {}, el('b', {}, s.navn), el('small', { 'data-mann': s.navn }, `${mannTekst(s)} · ${hvor(s)}`),
        el('small', { klasse: 'radio' }, !k ? '' : gb ? `radiokontakt over radioen i ${gb.e.navn}` : kontakt ? 'radiokontakt' : 'ingen radiokontakt' + (k.hvorfor ? ': ' + k.hvorfor(s) : ''))), kn('Velg', () => velgLag(s), { 'data-velg': s.navn }))); }
    f.append(boks); return true; }
  function bygg() { if (endrer) { if (!ENHETER.includes(endrer) || !levende(endrer)) endrer = null; else return byggEndre(endrer); } const F = folk(), L = leir(), f = document.createDocumentFragment(); f.append(kn('×', lukk, { klasse: 'lukk', 'aria-label': 'Lukk' }));
    // liggende telefon (to kolonner i full høyde): lista står øverst i venstre kolonne, så folkene til høyre fortsatt synes
    const lf = document.createDocumentFragment(), harListe = liste(lf), ligg = document.body.classList.contains('tlfligg'); if (!ligg) f.append(lf);
    // (playtest 10. des: «Velg 2–12» øverst, men «høyst 4 i speiderbil» lenger ned) – teksten følger taket når kjøretøyet er valgt
    const hintVelg = el('small', { id: 'troppvelg' }, `Velg ${R.min}–${R.maks} fra leiren. De slutter å arbeide i leiren og blir soldater.`);
    f.append(el('h2', harListe && !ligg ? { klasse: 'ny' } : {}, harListe && ligg ? 'Tropper' : 'Lag ny tropp'), hintVelg);
    const inp = el('input', { type: 'text', maxlength: '30', value: navn, id: 'troppnavn', 'aria-label': 'Navn på troppen' }); inp.oninput = () => { navn = inp.value; }; const kol1 = el('div', { klasse: 'kol kol1' }), kol2 = el('div', { klasse: 'kol kol2' }); f.append(el('div', { klasse: 'kolonner' }, kol1, kol2)); if (ligg && harListe) kol1.append(lf, el('h3', {}, 'Lag ny tropp')); kol1.append(el('label', {}, el('span', {}, 'Navn'), inp));
    // ferdige forslag: velger de best egnede, våpen, utstyr og et ledig kjøretøy av riktig type
    // (runde 8) forslagene lar alltid to stå igjen på «bygg» (TR.behold) – teksten følger antallet forslaget faktisk gir
    { const alle = F ? F.personer.filter(p => !window.FolkRegler || FolkRegler.arbeidsfør(p)) : [], hold = holdIgjen(alle), ledig = alle.length - hold.length, m = el('div', { klasse: 'maler' });
      for (const [id, M] of Object.entries(TR.MALER)) { const n = Math.min(M.n, ledig), b = kn('', () => brukMal(id), Object.assign({ 'data-mal': id }, ledig < R.min ? { disabled: '' } : {})); b.append(el('b', {}, `${M.navn} (${Math.max(0, n)})`), el('small', {}, TR.malTekst(id, Math.max(0, n)))); m.append(b); }
      const navnH = hold.map(id => (alle.find(p => p.id === id) || {}).navn).filter(Boolean);
      kol1.append(el('h3', {}, 'Forslag'), m, el('small', { klasse: 'hold', id: 'troppbehold', style: 'display:block;margin-top:5px;line-height:1.35' }, ledig < R.min
        ? (alle.length ? `For få folk til et forslag: ${navnH.join(' og ')} blir igjen og bygger. Rekrutter flere i Folk, eller oppløs en tropp ved leiren.` : 'Ingen i leiren. Rekrutter i Folk, eller oppløs en tropp ved leiren.')
        : `Forslagene lar ${navnH.join(' og ')} bli igjen og bygge i leiren. Vil du ha dem med, kryss dem av selv.`)); }
    if (window.Strid && !Object.keys(våpen).length) { const sel = el('select', { id: 'troppbev' }); for (const id of Strid.VALGBARE) { const B = Strid.BEVÆPNING[id], o = el('option', { value: id }, `${B.navn} – ${B.kort}${B.pris ? ' (' + B.pris.toLocaleString('nb-NO') + ' kr)' : ''}`); if (id === bev) o.selected = true; sel.append(o); } sel.onchange = () => { bev = sel.value; }; kol1.append(el('label', {}, el('span', {}, 'Bevæpning'), sel)); }
    const ledige = biler().filter(k => !bærer(k) && bilNær(k, L)), sb = el('select', { id: 'troppbil' }); sb.append(el('option', { value: '' }, 'Til fots')); for (const k of ledige) { const o = el('option', { value: k.navn }, `${k.navn} (plass til ${TR.plass(k)})`); if (k.navn === bil) o.selected = true; sb.append(o); }
    for (const k of (window.KJORETOY || []).filter(q => q.side === 'blå' && TR.plass(q) > 0 && !ledige.includes(q))) sb.append(el('option', { value: '', disabled: '' }, `${k.navn} – ${bilGrunn(k, L) || 'ikke ledig'}`)); sb.onchange = () => { bil = sb.value; vis(true); };
    // (R17 funn 15: skjemaet sto på «Til fots», men malen satte troppen om bord) – lista viser alltid det som brukes ved «Opprett»: et
    // kjøretøy som ikke lenger er ledig, nullstilles, og verdien settes på lista selv (ikke bare på valget)
    if (bil && !ledige.some(q => q.navn === bil)) bil = ''; sb.value = bil;
    kol1.append(el('label', {}, el('span', {}, 'Kjøretøy'), sb));
    { const kv = ledige.find(q => q.navn === bil); kol1.append(el('small', { klasse: 'hold', id: 'troppbiltekst', style: 'display:block;margin-top:3px;line-height:1.35' }, kv
      ? `Troppen går om bord i ${kv.navn}. Da gir du ordre med «Kjør dit», og troppen går av ved målet (eller med «Gå av»).` : 'Troppen går til fots.')); }
    const P = F ? F.personer.filter(p => !window.FolkRegler || FolkRegler.arbeidsfør(p)) : []; valgte = new Set([...valgte].filter(id => P.some(p => p.id === id)));
    const k = ledige.find(q => q.navn === bil), tak = k ? Math.min(R.maks, TR.plass(k)) : R.maks; hintVelg.textContent = `Velg ${R.min}–${tak} fra leiren${k ? ` (høyst ${tak} i ${k.navn})` : ''}. De slutter å arbeide i leiren og blir soldater.`; kol2.append(el('h3', {}, `Folk (${valgte.size} valgt${k ? ', høyst ' + tak + ' i ' + k.navn : ''})`));
    if (!P.length) kol2.append(el('small', {}, 'Ingen arbeidsføre i leiren. Rekrutter flere i Folk.'));
    for (const p of P.slice().sort((a, b) => ((b.ferd && b.ferd.vakt) || 0) - ((a.ferd && a.ferd.vakt) || 0))) { const på = valgte.has(p.id), rad = el('div', { klasse: 'p' + (på ? ' på' : ''), 'data-person': String(p.id), role: 'checkbox', 'aria-checked': String(på), tabindex: '0' }, el('span', { klasse: 'h' }, på ? '✓' : ''), el('span', {}, el('b', {}, p.navn), el('small', {}, `${p.alder} år · ${p.yrke} · nå: ${p.oppgave}`)), el('span', { style: 'text-align:right' }, el('small', {}, `strid ${Math.round(((p.ferd && p.ferd.vakt) || .9) * 100)} %${p.helse !== undefined && p.helse < .99 ? ' · helse ' + Math.round(p.helse * 100) + ' %' : ''}${window.Formasjon && Formasjon.nivå(p.erf || 0) ? ' · ' + Formasjon.NIVÅ[Formasjon.nivå(p.erf)].toLowerCase() : ''}`)));
      if (på) { const sv = el('select', { 'data-vapen': String(p.id), 'aria-label': 'Våpen til ' + p.navn }); for (const [vid, V] of Object.entries(TR.VÅPEN)) { const o = el('option', { value: vid }, V.navn + (V.pris ? ` · ${(V.pris / 1000).toLocaleString('nb-NO')} 000 kr` : '')); if ((våpen[p.id] || 'rifle') === vid) o.selected = true; sv.append(o); }
        sv.onclick = e => e.stopPropagation(); sv.onchange = () => { våpen[p.id] = sv.value; vis(true); }; rad.lastChild.append(sv); }
      rad.onclick = () => { if (valgte.has(p.id)) { valgte.delete(p.id); delete våpen[p.id]; } else if (valgte.size < tak) valgte.add(p.id); else logg(`Høyst ${tak} i denne troppen.`); vis(true); }; kol2.append(rad); }
    if (P.length > R.min) kol2.append(el('div', { style: 'margin-top:6px;display:flex;gap:6px' }, kn('Velg de best egnede', () => { valgte = new Set(TR.foreslå(P, Math.min(tak, Math.max(R.min, valgte.size || 6)), holdIgjen(P))); vis(true); }, { id: 'troppbeste' }), kn('Fjern alle', () => { valgte = new Set(); våpen = {}; vis(true); })));
    // utstyr
    kol2.append(el('h3', {}, 'Utstyr til troppen')); for (const [uid, U] of Object.entries(TR.UTSTYR)) { const på = utstyr.has(uid), rad = el('div', { klasse: 'u' + (på ? ' på' : ''), 'data-utstyr': uid, role: 'checkbox', 'aria-checked': String(på), tabindex: '0' }, el('span', { klasse: 'h' }, på ? '✓' : ''), el('span', {}, el('b', {}, U.navn), el('small', {}, U.tekst)), el('small', {}, U.pris.toLocaleString('nb-NO') + ' kr'));
      rad.onclick = () => { if (utstyr.has(uid)) utstyr.delete(uid); else utstyr.add(uid); vis(true); }; kol2.append(rad); }
    // oppsummering: pris, ildkraft mot et vanlig lag, og hva leiren mister (prisNå står også på «Opprett», playtest 10. des)
    let prisNå = 0;
    { const VP = P.filter(p => valgte.has(p.id)), egen = Object.keys(våpen).length > 0, vl = VP.map(p => våpen[p.id] || 'rifle'), B = !egen && window.Strid ? Strid.BEVÆPNING[bev] : null, lgr = TR.prisMedLager ? TR.prisMedLager(egen ? vl : [], [...utstyr], lesLager()) : null, sum = (lgr ? lgr.sum : TR.pris(egen ? vl : [], [...utstyr])) + (B ? B.pris : 0), boks = el('div', { klasse: 'sum', id: 'troppsum' });
      prisNå = sum;
      { const fl = lgr && TR.lagerTekst(lgr.fra); if (fl) boks.append(el('div', {}, el('small', {}, `Fra lageret i leiren (gratis): ${fl}`))); }
      const kasse = window.OppstartSpill && OppstartSpill.tilstand() ? OppstartSpill.tilstand().penger : 0; boks.append(el('div', {}, 'Pris: ', el('b', {}, sum.toLocaleString('nb-NO') + ' kr'), sum > kasse ? el('span', { klasse: 'advar' }, ' – ikke råd') : ''));
      if (VP.length >= R.min && window.Strid && window.Terreng) { const prøve = TR.opprett(VP, 'x'); if (!prøve.feil) { if (egen) TR.utrust(prøve, Object.fromEntries(VP.map(q => [q.id, våpen[q.id] || 'rifle']))); else Strid.bevæpn(prøve.menn, bev); if (egen) Strid.bevæpn(prøve.menn, 'egen');
          const std = Array.from({ length: 12 }, (_, i) => ({ hp: 1, rolle: TR.ROLLER[i] })), kr = d => Strid.kraft(prøve.menn, d, {}, 1, Terreng.treffsjanse), ks = d => Strid.kraft(std, d, {}, 1, Terreng.treffsjanse), pst = d => (ks(d) > 0 ? Math.round(kr(d) / ks(d) * 100) : 0);
          // (19. nov, kritikken: «ildkraften stiger med avstanden – 25 % på 100 m, 26 % på 400 m, 31 % på 800 m») Prosentene er
          // troppen MOT et vanlig lag (som har maskingevær, som treffer dårlig på langt hold), så de kan stige. Nå står treffene først
          // (de faller med avstanden), og sammenligningen etter, med forklaring.
          const tr = d => { const v = kr(d); return (v > 0 && v < .1 ? v.toFixed(2) : String(Math.round(v * 10) / 10)).replace('.', ','); };
          boks.append(el('div', { id: 'troppkraft' }, 'Treff per salve: ', el('b', {}, `${tr(100)} på 100 m`), `, ${tr(400)} på 400 m, ${tr(800)} på 800 m. `,
            el('small', { style: 'display:block;margin-top:2px;line-height:1.3;color:var(--ink-dim,#a99)' }, `Mot et vanlig lag på tolv: ${pst(100)} %, ${pst(400)} % og ${pst(800)} % av deres ildkraft${pst(400) > pst(100) || pst(800) > pst(400) ? ' – andelen stiger med avstanden fordi maskingeværene i et vanlig lag treffer dårlig på langt hold' : ''}.`))); } }
      const tap = TR.mister(VP), tl = Object.entries(tap).map(([o, n]) => `${n} fra ${o}`); const st = TR.stopper ? TR.stopper(P, [...valgte]) : [];
      if (tl.length) boks.append(el('div', { klasse: 'advar', id: 'troppmister' }, 'Leiren mister: ' + tl.join(', ') + '.' + (st.length ? ' Ingen igjen på ' + st.map(x => `«${x.oppgave}» (${x.tekst})`).join(', ') + ' – sett noen der i Folk etterpå.' : '')));
      if (utstyr.has('sanitet') && VP.length < 4) boks.append(el('div', { klasse: 'advar' }, 'Sanitetsutstyret trenger en sanitet: velg minst fire.'));
      kol2.append(boks); }
    // (runde 8, kritiker D) advarsel når leiren står uten byggere eller kokk etter at troppen går – rett over knappen, og knappen sier «likevel»
    const adv = valgte.size ? advarslerNå(F ? F.personer : [], [...valgte]) : [];
    // (R17 funn 14) advarselen står rett over knappen i den faste raden nederst – før lå den nederst i høyre kolonne, utenfor bildet
    const advBoks = adv.length ? el('div', { klasse: 'stopp', id: 'troppadvar', role: 'alert', style: 'margin:0 0 6px;line-height:1.35' }, ...adv.map(t => el('div', {}, '⚠ ' + t))) : '';
    const ok = valgte.size >= R.min && valgte.size <= tak; f.append(el('div', { klasse: 'opprett' }, advBoks, kn(ok ? (adv.length ? `Opprett likevel (${valgte.size})` : `Opprett troppen (${valgte.size})`) + (prisNå > 0 ? ' · ' + Leir.kroner(prisNå) : '') : `Velg minst ${R.min}`, () => { const stopp = TR.stopper ? TR.stopper(P, [...valgte]) : []; const r = opprett([...valgte], navn || 'Tropp', bev, k, { våpen: Object.fromEntries(Object.entries(våpen).filter(([id]) => valgte.has(+id))), utstyr: [...utstyr], mal: malValgt && (navn || '').startsWith(TR.MALER[malValgt].navn) ? malValgt : null }); if (r.feil) { logg(r.feil); return; } if (stopp.length) logg('Ingen igjen på ' + stopp.map(x => `«${x.oppgave}»`).join(', ') + ': ' + stopp.map(x => x.tekst).join(', ') + '. Sett noen der i Folk.'); valgte = new Set(); våpen = {}; utstyr = new Set(); navn = ''; bil = ''; lukk(); valgt = r.lag; visPanel(); if (window.LeirSpill && LeirSpill.visMeny) LeirSpill.visMeny(); }, Object.assign({ klasse: 'hoved', id: 'troppopprett' }, ok ? {} : { disabled: '' }))));
    return f; }
  function brukMal(id) { const M = TR.MALER[id], F = folk(), L = leir(); if (!M || !F) return; malValgt = id; const P = F.personer.filter(p => !window.FolkRegler || FolkRegler.arbeidsfør(p)), ider = TR.foreslå(P, M.n, holdIgjen(P));
    valgte = new Set(ider); våpen = {}; ider.forEach((pid, i) => { const v = M.våpen[i] || 'rifle'; if (v !== 'rifle') våpen[pid] = v; }); if (!Object.keys(våpen).length && ider.length) våpen[ider[0]] = 'rifle'; utstyr = new Set(M.utstyr);
    const k = M.bil ? biler().find(q => q.type === M.bil && !bærer(q) && bilNær(q, L) && TR.plass(q) >= ider.length) : null; bil = k ? k.navn : '';
    if (!navn || /^\d+\. tropp$/.test(navn) || Object.values(TR.MALER).some(q => navn.startsWith(q.navn))) navn = `${M.navn} ${egne().filter(e => e.fraFolk).length + 1}`; vis(true); }
  function vis(tving) { if (!panel.classList.contains('på')) return; if (!tving && window.pekerNede && pekerNede(panel)) return; const a = document.activeElement; if (!tving && a && panel.contains(a) && /INPUT|SELECT/.test(a.tagName)) return; const ny = el('div'); ny.append(bygg()); if (!tving && ny.innerHTML === sist) return; sist = ny.innerHTML; const topp = panel.scrollTop, kr = [...panel.querySelectorAll('.kol')].map(k => k.scrollTop); panel.replaceChildren(...ny.childNodes); panel.scrollTop = topp; panel.querySelectorAll('.kol').forEach((k, i) => { k.scrollTop = kr[i] || 0; }); }
  // (kritikerløkka r2, Ingrid) Selskapet og Tropper ligger på samme plass til venstre – Selskapet lukkes når Tropper åpnes
  function åpne() { if (window.SelskapSpill && SelskapSpill.erÅpen && SelskapSpill.erÅpen()) { try { SelskapSpill.vis(false); } catch (e) { /* */ } } endrer = null; if (!navn) navn = `${egne().filter(e => e.fraFolk).length + 1}. tropp`; panel.classList.add('på'); sist = ''; vis(true); }
  Takt.intervall(() => vis(false), 2000); window.addEventListener('keydown', e => { if (e.key === 'Escape' && panel.classList.contains('på')) lukk(); });
  (window.LEIR_MENY = window.LEIR_MENY || []).push((hode, { el: e, knapp: k2 }) => { if (!folk() || !leir()) return; hode.append(e('h3', { 'data-fane': 'bygg' }, 'Tropper'));
    const boks = e('div', { klasse: 'tropper' }, e('small', { style: 'display:block;color:var(--ink-dim,#a99);margin-bottom:4px' }, 'Sett sammen egne tropper av folk fra leiren, med bevæpning og kjøretøy. Oppløs en tropp ved leiren for å få folkene hjem.'), k2('Lag ny tropp', åpne, { id: 'nytropp' }));
    for (const s of egne()) { const n = TR.friske(s), nær = vedLeir(s); boks.append(e('div', { klasse: 't' }, e('div', {}, e('b', {}, s.navn), e('small', {}, `${n} mann` + (s.fraFolk ? ' · egen tropp' : '') + (s.ombord ? ` · om bord i ${s.ombord.navn}` : '') + (nær ? '' : ' · ute'))), k2('Oppløs', () => { if (!confirm(`Oppløse ${s.navn}? De ${n} som lever, går tilbake til leiren.`)) return; const r = oppløs(s); if (r.feil) logg(r.feil); if (LeirSpill.visMeny) LeirSpill.visMeny(); }, nær ? { 'data-opplos': s.navn } : { disabled: '', title: `Må stå innen ${R.nær} m fra leiren` }))); }
    hode.append(boks); });
  window.TropperSpill = { bilHjemTest: false, selvHjemTest: false, SELVHJEM, selvHjemSteg, rett: { opprett: opprettRett, oppløs: oppløsRett, endre: brukEndringRett, gåOmBord: gåOmBordRett, gåAv: gåAvRett, bærer }, sendHjem, hjemSteg, opprett, oppløs, gåOmBord, gåAv, åpne, lukk, bærer, endre, brukEndring, settEndring: (i, v) => { nyVåpen[i] = v; }, settUtstyr: (u, på) => { if (på) nyUtstyr.add(u); else nyUtstyr.delete(u); }, endrePris: () => (endrer ? endrePris(endrer) : 0), brukMal, valg: () => ({ valgte: [...valgte], våpen: { ...våpen }, utstyr: [...utstyr], bil }) };
})();
