/* Riksbrudd – visningene for reglene i spillet.js (16. nov, brukeren: «lag alle 7»): angrep på leiren, marked, oppdrag, kamp når du
 * går selv, hendelser i gjengen (og folk som går rundt i leiren i 3D) og deling av leiren med venner.
 * Alt lagres per leir i localStorage. I de automatiske testene (navigator.webdriver) skjer ingenting av seg selv: SpilletSpill.test = true
 * slår det på. «Ekte tid» er sekunder med spilling (ikke pause, ikke skjult fane) – 1× er sanntid, så ting må også skje uten at klokka spoles.
 */
(function () {
  'use strict';
  // Felles tilfeldighet (M0 punkt 4, R16-E): alt som bestemmer hva som skjer, trekker fra verdens strøm (spill/tilfeldig.js),
  // så verden kan lagres og regnes likt på flere maskiner. Bare lyden (smell) bruker Math.random med vilje – den bare pynter.
  const tilfV = (typeof Tilfeldig !== 'undefined' && Tilfeldig.verden) || Math.random;
  const R = window.Spillet; if (!R) return; const { Trussel, Marked, Oppdrag, Kamp, Hendelser, Deling } = R, LB = window.Leir, FR = window.FolkRegler;
  const r3 = () => (typeof R3 !== 'undefined' ? R3 : null), S = () => window.OppstartSpill && OppstartSpill.tilstand(), L = () => window.LeirSpill && LeirSpill.tilstand(), F = () => window.FolkSpill && FolkSpill.tilstand();
  const api = { test: false }, auto = () => !navigator.webdriver || api.test, kr = v => (LB ? LB.kroner(v) : v + ' kr');
  let leirId = '', klar = false, ekte = 0;
  const les = n => { try { const d = JSON.parse(localStorage.getItem(n) || 'null'); return d && d.leir === leirId ? d.d : null; } catch (e) { return null; } };
  const skriv = (n, d) => { try { localStorage.setItem(n, JSON.stringify({ leir: leirId, d })); } catch (e) { /* fullt eller sperret */ } };
  const el = (tag, eg = {}, ...barn) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(eg)) { if (k === 'klasse') e.className = v; else e.setAttribute(k, v); } e.append(...barn); return e; };
  const meter = d => (d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 10) * 10 + ' m');
  const tidTekst = min => (min >= 1440 ? `${Math.round(min / 144) / 10} døgn`.replace('.', ',') : min >= 60 ? `${Math.round(min / 60)} t` : `${Math.max(1, Math.round(min))} min`);
  async function påLand(x, y) { try { const v = await lagVindu([x - 64, y - 64, x + 64, y + 64], false), [i, j] = Terreng.rute(v, x, y), k = v.K[j * v.w + i]; return k !== 3 && k !== 255 && k !== undefined; } catch (e) { return false; } }
  const deg = () => { const Q = r3(); return Q && Q.fot && Q.ut ? { x: Q.ut.cx + Q.bane.x, y: Q.ut.cy + Q.bane.y } : null; };
  const fiender = () => ENHETER.filter(e => e.side !== 'blå' && levende(e));
  // et kort varsel midt øverst (angrep, oppdrag, hendelser)
  const css = document.createElement('style');
  css.textContent = `#varsel{ position:fixed; left:50%; transform:translateX(-50%); top:calc(var(--topp,58px) + 56px); z-index:12; display:none; max-width:min(560px,90vw); padding:8px 16px; background:rgba(40,16,12,.95); border:1px solid #c96a4a; color:#f6dccb; font-size:15px; text-align:center; }
#varsel.på{ display:block; } #varsel.god{ background:rgba(22,30,16,.95); border-color:#8fb86a; color:#e2f0cf; }
#hendelse{ position:fixed; left:50%; transform:translateX(-50%); top:22%; z-index:13; display:none; width:min(460px,92vw); padding:14px 16px; background:var(--panel,#1c170f); border:1px solid #c9b26a; color:var(--ink,#e7dcc3); box-shadow:0 8px 30px rgba(0,0,0,.6); }
#hendelse.på{ display:block; } #hendelse h3{ margin:0 0 6px; font-size:17px; color:#f0d79a; } #hendelse p{ margin:0 0 10px; line-height:1.35; } #hendelse button{ display:block; width:100%; margin-top:6px; min-height:42px; background:#2a2318; border:1px solid var(--rule,#4a4030); color:var(--ink,#e7dcc3); font:inherit; cursor:pointer; text-align:left; padding:6px 12px; } #hendelse button:disabled{ opacity:.45; }
#skytknapp{ position:fixed; right:78px; bottom:calc(128px + env(safe-area-inset-bottom,0px)); z-index:5; display:none; width:72px; height:72px; border-radius:50%; border:2px solid rgba(240,150,110,.8); background:rgba(60,20,12,.55); color:#f6dccb; font:600 15px sans-serif; touch-action:none; } #skytknapp.på{ display:block; }
#leirmeny .oppdrag{ border:1px solid var(--rule,#4a4030); padding:6px 8px; margin:6px 0; } #leirmeny .oppdrag.tatt{ border-color:#c9b26a; } #leirmeny .oppdrag small{ display:block; color:var(--ink-dim,#a99); } #leirmeny .markedrad{ display:flex; justify-content:space-between; gap:8px; padding:2px 0; font-size:14px; } #leirmeny .opp{ color:#e8a46a; } #leirmeny .ned{ color:#9fc46a; }`;
  document.head.appendChild(css);
  const varselEl = el('div', { id: 'varsel', role: 'status' }); document.body.appendChild(varselEl); let varselTil = 0;
  function varsel(t, god) { varselEl.textContent = t; varselEl.classList.toggle('god', !!god); varselEl.classList.add('på'); varselTil = performance.now() + 9000; logg(t); }
  const meny = () => { if (window.LeirSpill && LeirSpill.visMeny) LeirSpill.visMeny(); };

  // ================= ANGREP =================
  // (kritikerløkka r1, 26. nov, Ingrid: «fire leiesoldater, to nedgravde i Leirvakta og et vakttårn tapte mot ett røverlag») FØRSTE BØLGE er en
  // prøve: høyst «menn» mann, og med lette våpen (pistoler, hagler, noen rifler – Strid.BEVÆPNING.lett). Claudes forslag. Ikke i testene.
  const FØRSTE = { menn: 4, lett: true };
  let T = null;
  const planlegg = () => { const v = Trussel.vent(T.bølge + 1); T.nesteSpill = tid + v.spill; T.nesteEkte = ekte + v.ekte * 60; };
  async function angrep() { const leir = S().leir, nr = T.bølge + 1;
    // vanskelighetsgraden (spill/scenario.js): SPILLREGLER.faktor.røvere ganger antall røverlag (lett 0,6 – hard 1,5), minst ett
    // … og hva spilleren har å møte dem med (Trussel.lagFor): soldater i egne lag og tunge kjøretøy
    const egne = ENHETER.filter(e => e.side === 'blå' && !e.karakter && levende(e)), soldater = egne.reduce((t, e) => t + e.menn.filter(m => m.hp >= 1).length, 0);
    const tunge = (window.KJORETOY || []).filter(k => k.side === 'blå' && (k.type === 'stridsvogn' || k.type === 'rakettartilleri')).length;
    const n = Trussel.lagFor(nr, { soldater, tunge, dag: Math.floor(tid / 1440), faktor: window.SPILLREGLER ? SPILLREGLER.faktor.røvere : 1 }); let s = null;
    for (let k = 0; k < 10 && !s; k++) { const q = Trussel.start(leir, tilfV(), tilfV()); if (await påLand(q.x, q.y)) s = q; } if (!s) { planlegg(); return false; }
    T.bølge = nr; T.aktiv = nr; skriv('riksbrudd-trussel', T);
    const mann = Trussel.menn(nr, soldater, n, window.SPILLREGLER ? SPILLREGLER.faktor.røvere : 1);
    const planer = [], nye = [];
    // (kritikerløkka r2) planen for bølgen (Trussel.velgPlan): rett, omvei, speidere foran, eller tyver om natta – ikke i testene
    const time = ((6 + tid / 60) % 24 + 24) % 24, plan = auto() && Trussel.velgPlan ? Trussel.velgPlan(nr, tilfV(), time, T.sistPlan) : 'rett', side = tilfV() < .5 ? -1 : 1;
    T.sistPlan = plan; T.plan = plan; skriv('riksbrudd-trussel', T);
    const lagerBygg = plan === 'tyver' && L() && window.Leir ? L().bygg.find(b => /lager|container/.test(b.type) && Leir.ferdig(b)) : null;
    for (let i = 0; i < n; i++) { const e = nyttLag(`Røvere ${nr}.${i + 1}`, s.x + (i % 3) * 45, s.y + Math.floor(i / 3) * 45, 'rød'); e.raid = nr; e.fra = { x: s.x, y: s.y }; e.startTid = tid; const tak = nr === 1 && auto() ? Math.min(mann, FØRSTE.menn) : mann; if (!navigator.webdriver && e.menn.length > tak) { e.menn = e.menn.slice(0, tak); e.leder = 0; }
      if (nr === 1 && FØRSTE.lett && auto() && window.Strid && Strid.bevæpn) { try { Strid.bevæpn(e.menn, 'lett'); e.strid = { ...(e.strid || {}), bev: 'lett' }; } catch (x) { /* bevæpningen finnes ikke */ } } ENHETER.push(e); nye.push(e);
      let mx = leir.x + (tilfV() - .5) * 80, my = leir.y + (tilfV() - .5) * 80;
      if (plan === 'omvei') { const W = Trussel.omveiPunkt(leir, s, side, tilfV()); e.omvei = W; e.innfart = W; mx = W.x; my = W.y; }
      if (plan === 'tyver') { e.tyv = true; if (lagerBygg) { mx = lagerBygg.x + (tilfV() - .5) * 10; my = lagerBygg.y + (tilfV() - .5) * 10; } }
      const p = ordre(e, mx, my, true); if (p && p.then) planer.push(p.catch(() => {})); }
    // speiderne: et lite lag fra en annen kant, nærmere – det kommer først
    if (plan === 'speider') { const q = Trussel.speiderStart(leir, s, side, tilfV(), tilfV()); if (await påLand(q.x, q.y)) { const e = nyttLag(`Røvere ${nr}.${n + 1}`, q.x, q.y, 'rød');
      e.menn = e.menn.slice(0, Trussel.PLAN.speider.menn); e.leder = 0; e.raid = nr; e.fra = { x: q.x, y: q.y }; e.startTid = tid; e.prøver = true; ENHETER.push(e); nye.push(e);
      const p = ordre(e, leir.x + (tilfV() - .5) * 80, leir.y + (tilfV() - .5) * 80, true); if (p && p.then) planer.push(p.catch(() => {})); } }
    // (19. nov) anslaget i varselet: tida ruta deres tar (venter høyst 3 s på ruta), ellers Trussel.anslag – så varselet og banneret sier det samme
    if (planer.length) await Promise.race([Promise.all(planer), new Promise(r => setTimeout(r, 3000))]);
    const ruter = nye.filter(e => e.sti && e.timerIgjen > 0).map(e => e.timerIgjen * 60), min = ruter.length ? Math.min(...ruter) : Trussel.anslag(s.meter, 0);
    // (kritikerløkka r2, Ingrid: bølge 2 ble varslet «fra vest», men sett «1,6 km sør») – kanten i varselet er der ruta deres kommer inn mot
    // leiren (Forsvar.innfart), ikke startstedet: det er der de dukker opp, og der «Forsvar leiren» setter lagene
    // (kritikerløkka r3, Ingrid: varselet sa «2 røverlag fra sør», banneret «3 røverlag fra sørøst») – kanten regnes av hovedlagene (ikke
    // speiderne fra en annen kant), og tallet er alle lagene, som i banneret (ForsvarSpill.status bruker de samme e.innfart)
    { const FI = window.Forsvar, hoved = nye.some(e => !e.prøver) ? nye.filter(e => !e.prøver) : nye;
      for (const e of nye) { const p = FI && FI.innfart ? FI.innfart(e.sti, leir) : null; if (p) e.innfart = p; }
      const inn = hoved.map(e => e.innfart).filter(Boolean);
      if (inn.length) { const x = inn.reduce((a, p) => a + p.x, 0) / inn.length, y = inn.reduce((a, p) => a + p.y, 0) / inn.length; s = { ...s, retning: Spillet.retning(x - leir.x, y - leir.y) }; }
      // (28. nov, fiksb – full kontroll: «varselet (vest) og banneret (nord) er ulike») ser en sensor eller et lag dem alt når de drar ut,
      // bruker banneret der de er (ForsvarSpill: de som er sett utenfor leiren går foran ruta) – da sier varselet det samme
      const sett = typeof synlig === 'function' ? nye.filter(e => { try { return synlig(e); } catch (q) { return false; } }) : [];
      if (sett.length) { const x = sett.reduce((a, e) => a + e.x, 0) / sett.length, y = sett.reduce((a, e) => a + e.y, 0) / sett.length; if (Math.hypot(x - leir.x, y - leir.y) > 1) s = { ...s, retning: Spillet.retning(x - leir.x, y - leir.y) }; } }
    // (19. nov, etter kritikken) angrepsbanneret sier det samme (retning, avstand, anslag) – på telefon sto beskjeden tre steder samtidig,
    // så den går bare til loggen her, ikke i et eget varsel midt på skjermen
    // (kritikerløkka r1, Ingrid: tre ulike tider i banneret og loggen) – loggen sier det samme som banneret: når de trolig er framme (Forsvar.når)
    // (20. des, prøvespilling: varselet sa «trolig framme ca. kl. 10–13», og i samme minutt «de venter – de kommer når det blir mørkt»)
    // Røvere som kommer til å vente på mørket (Krig.røverVariant – samme regel som krig-visning.js bruker rett etterpå), venter til
    // skumringen eller høyst R.røvere.venterHøyst: varselet regner ventetida med og sier at de venter, og krig-visning.js tier (T.varsletNatt)
    const Kr = window.Krig, KS = window.KrigSpill; let vent = 0;
    if (Kr && Kr.røverVariant && KS && KS.auto && KS.auto() && Kr.røverVariant(nr, Kr.klokkeTime(tid), nye.length, navigator.webdriver ? undefined : Math.floor(tid / 1440)) === 'natt') {
      const N = Kr.REGLER.natt, t0 = Kr.klokkeTime(tid), tilMørket = (((N.kveld - N.skumring / 2 - t0) % 24) + 24) % 24; vent = Math.min(tilMørket * 60, Kr.REGLER.røvere.venterHøyst); T.varsletNatt = nr; skriv('riksbrudd-trussel', T); }
    const FO = window.Forsvar, når = FO && FO.når ? FO.når(tid, tid + vent + min) : null;
    logg(Trussel.varsel(nr, nye.length, s) + (vent && når ? ` De har stoppet i terrenget og venter på mørket – de er ${når.replace(/^trolig /, 'trolig framme ')}.` : når ? ` De er ${når.replace(/^trolig /, 'trolig framme ')}.` : ` Ventet om ca. ${Math.max(5, Math.round(min / 5) * 5)} min.`) + (Trussel.PLAN_TEKST && Trussel.PLAN_TEKST[plan] ? ' ' + Trussel.PLAN_TEKST[plan] : '')); skitten = true; meny(); return true; }
  // (kritikerløkka r2) OMVEIEN: framme ved punktet (eller stått stille nær det) – videre mot leiren
  KROKER.sim.push(() => { if (!klar || !T || !T.aktiv || !auto() || !S() || !S().leir) return; const leir = S().leir;
    for (const e of ENHETER) if (e.omvei && e.raid === T.aktiv && levende(e) && !e.planlegger && !e.trekker && !e.flykter) { const d = Math.hypot(e.x - e.omvei.x, e.y - e.omvei.y);
      if (d < 120 || (!e.sti && d < 400)) { delete e.omvei; ordre(e, leir.x + (tilfV() - .5) * 80, leir.y + (tilfV() - .5) * 80, true); } } });
  // ---------- (runde 4) RØVERE SOM HAR HERJET trekker seg ut med byttet (Trussel.HERJ) ----------
  // tiden hvert røverlag er inne i leiren (innen Trussel.HERJ.radius fra midten), i spillminutter
  KROKER.sim.push(dt => { if (!klar || !T || !T.aktiv || !auto() || !S() || !S().leir) return; const leir = S().leir;
    // (kjøring 7: røverne sto like utenfor 150 m, men innen 120 m av byggene, og skadet dem i timevis uten å telle som «inne» –
    // nå teller også de som skader bygg: HERJER i leir-visning.js)
    for (const e of ENHETER) if (e.raid === T.aktiv && !e.trekker && levende(e) && !Terreng.slattUt(e.menn) && (Math.hypot(e.x - leir.x, e.y - leir.y) <= Trussel.HERJ.radius || (window.HERJER && HERJER.has(e)))) e.inne = (e.inne || 0) + dt; });
  // (kritikerløkka r3, Jonas) RØVERE SOM GÅR LEI (Trussel.LEI): minutter hvert lag har stått utenfor leiren uten kamp etter at det kom nær
  const iKampNå = e => !!((e.skyterPå && [...e.skyterPå].some(b => b && b.side === 'blå')) || ENHETER.some(s => s.side === 'blå' && s.skyterPå && s.skyterPå.has(e)));
  KROKER.sim.push(dt => leiSteg(dt));
  function leiSteg(dt) { if (!klar || !T || !T.aktiv || !auto() || !S() || !S().leir || !Trussel.stilleSteg) return; const leir = S().leir;
    for (const e of ENHETER) { if (e.raid !== T.aktiv || e.trekker || e.flykter || !levende(e)) continue; const d = Math.hypot(e.x - leir.x, e.y - leir.y);
      if (d <= Trussel.LEI.nær) e.leiNær = true; const kamp = iKampNå(e); if (kamp) e.leiNær = true;
      const inne = d <= Trussel.HERJ.radius || !!(window.HERJER && HERJER.has(e));
      e.stille = Trussel.stilleSteg({ nærVært: !!e.leiNær, inne, kamp, venter: !!e.venterNatt, stille: e.stille }, dt);
      // (ut8-kr-telefon) lag som ikke kommer nærmere leiren (gått seg fast, står og venter langt ute): Trussel.framSteg
      if (Trussel.framSteg) { const f = Trussel.framSteg({ nærmest: e.leiNærmest, stå: e.stå, inne, kamp, venter: !!e.venterNatt, går: !!(e.sti || e.planlegger) }, d, dt); e.leiNærmest = f.nærmest; e.stå = f.stå; } } }
  // laget tar byttet (kassa, lageret, dieselen og maten) og marsjerer bort fra leiren
  function trekkUt(e) { const leir = S().leir, LS = L(), f = F(), H = Trussel.HERJ;
    const b = Trussel.bytte({ penger: S().penger, lager: LS ? LS.lager : {}, diesel: LS ? LS.drivstoff : 0, mat: f ? f.mat : 0 });
    // (kritikerløkka r2) tyvene tar bare varer
    if (e.tyv) b.penger = 0;
    if (b.penger > 0 && !OppstartSpill.betal(b.penger)) b.penger = 0;
    if (LS) { for (const [k, v] of Object.entries(b.lager)) LS.lager[k] = Math.max(0, Math.round(((LS.lager[k] || 0) - v) * 10) / 10); LS.drivstoff = Math.max(0, LS.drivstoff - b.diesel); if (window.LeirSpill && LeirSpill.lagre) LeirSpill.lagre(); }
    if (f) f.mat = Math.max(0, f.mat - b.mat);
    e.trekker = true; e.trekkerFra = tid; e.bytte = b; e.venterNatt = false; bort(e);
    varsel(e.tyv ? `${e.navn} har stjålet fra lageret og stikker av: ${Trussel.bytteTekst(b)}.` : `${e.navn} har herjet i leiren og trekker seg ut med byttet: ${Trussel.bytteTekst(b)}.`); skitten = true; return b; }
  // bort fra leiren: samme vei som de kom (der finnes det en rute), ellers rett ut fra leiren
  function bort(e, tilfeldig) { const leir = S().leir, H = Trussel.HERJ;
    if (e.fra && !tilfeldig) { ordre(e, e.fra.x, e.fra.y, true); return; }
    const a = !tilfeldig && Math.hypot(e.x - leir.x, e.y - leir.y) > 5 ? Math.atan2(e.y - leir.y, e.x - leir.x) : tilfV() * 6.2832;
    ordre(e, leir.x + Math.cos(a) * (H.borte + 400), leir.y + Math.sin(a) * (H.borte + 400), true); }
  // lag som trekker seg ut: fjernes når de er langt nok unna (eller har brukt for lang tid); står de fast, prøver de en annen vei
  function utSteg() { const leir = S().leir, H = Trussel.HERJ;
    for (const e of ENHETER.filter(q => q.trekker || q.flykter)) { const d = Math.hypot(e.x - leir.x, e.y - leir.y);
      if (!levende(e) || d > H.borte || tid - (e.trekkerFra || 0) > H.maksMin) { if (e.raid > 0 && e.raid === T.aktiv) continue; const i = ENHETER.indexOf(e); if (i >= 0) ENHETER.splice(i, 1); if (typeof valgt !== 'undefined' && valgt === e && window.lukkPanel) lukkPanel(); skitten = true; continue; }
      if (!e.sti && !e.planlegger && tilfV() < .25) bort(e, tilfV() < .5); } }
  // (runde 8, PC-kritikeren: «bølge 2 fikk ingen melding om hvordan det gikk») når bølgen er over, gir spill/forsvar-visning.js én rapport
  // (utfallet, det dere tok eller tapte, tapene hos oss og byggene) i loggen og i banneret – også under spoling. Uten den: varselet som før.
  const sumBytte = lag => { const s = { penger: 0, lager: {}, diesel: 0, mat: 0 }; let n = 0;
    for (const e of lag) { const b = e.bytte; if (!b) continue; n++; s.penger += b.penger || 0; s.diesel += b.diesel || 0; s.mat += b.mat || 0; for (const [k, v] of Object.entries(b.lager || {})) s.lager[k] = Math.round(((s.lager[k] || 0) + v) * 10) / 10; }
    return n ? Trussel.bytteTekst(s) : ''; };
  const rapport = (u, tekst, god) => { if (window.ForsvarSpill && ForsvarSpill.slutt) ForsvarSpill.slutt(u); else varsel(tekst, god); };
  function angrepSteg() { if (!T.aktiv) { if (auto() && (tid >= T.nesteSpill || ekte >= T.nesteEkte)) { T.nesteSpill = T.nesteEkte = Infinity; angrep(); } return; }
    const lag = ENHETER.filter(e => e.raid === T.aktiv), leir = S().leir;
    if (auto()) for (const e of lag) { if (e.trekker || e.flykter || !levende(e) || Terreng.slattUt(e.menn)) continue;
      // en tredel ute (Trussel.brutt): røverne gir opp og flykter (bølgen kan da bli slått tilbake); ellers: har de herjet lenge nok, tar de byttet
      if (Trussel.brutt(e.menn)) { e.flykter = true; e.trekkerFra = tid; e.venterNatt = false; bort(e); if (synlig(e)) logg(`${e.navn} gir opp og flykter – for mange av dem er falt eller såret.`); }
      else if (Trussel.herjet(e)) trekkUt(e);
      // (kritikerløkka r3) har stått utenfor leiren uten å angripe lenge: gir opp og går sin vei
      else if (Trussel.lei && Trussel.lei(e)) { e.flykter = true; e.lei = true; e.trekkerFra = tid; e.venterNatt = false; bort(e); logg(`${e.navn} har gitt opp angrepet og trekker seg unna.`); } }
    // (18. nov) bølgen er over når røverne er slått ut ELLER har holdt seg unna leiren en halv spilltime (Trussel.ferdig)
    // (runde 4) … eller når de som er igjen, har trukket seg ut med byttet ('herjet': ingen belønning)
    // (19. nov) røverne starter 3–4 km unna: et lag som ennå ikke har vært nær leiren, er «på vei» og teller ikke som unna (høyst VARSEL.kommerMaks)
    for (const e of lag) if (!e.nærVært && Math.hypot(e.x - leir.x, e.y - leir.y) <= Trussel.borte) e.nærVært = true;
    const påVei = e => !e.nærVært && Number.isFinite(e.startTid) && tid - e.startTid < Trussel.VARSEL.kommerMaks;
    const st = Trussel.ferdig(lag.map(e => ({ lever: levende(e), slåttUt: Terreng.slattUt(e.menn) || !!e.flykter, avstand: Math.hypot(e.x - leir.x, e.y - leir.y), venter: !!e.venterNatt || påVei(e), trekker: !!e.trekker })), T.borteFra === undefined || T.borteFra === null ? 0 : tid - T.borteFra);
    if (st === 'trekker') { if (T.borteFra === undefined || T.borteFra === null) T.borteFra = tid; } else T.borteFra = null;
    if (st === 'herjet') { const f = F(); if (f) f.moral = Math.max(0, f.moral - Trussel.HERJ.moral);
      rapport({ nr: T.aktiv, utfall: 'herjet', tapte: sumBytte(lag) }, `Bølge ${T.aktiv} er over: røverne har trukket seg ut med byttet. Det ble ingen belønning denne gangen – reparer byggene og gjør leiren klar til neste bølge.`);
      // lagene som trekker seg ut, går videre bort (utSteg fjerner dem); resten fjernes nå
      for (const e of lag) { if (e.trekker && levende(e)) { e.raid = -T.aktiv; continue; } const i = ENHETER.indexOf(e); if (i >= 0) ENHETER.splice(i, 1); if (typeof valgt !== 'undefined' && valgt === e && window.lukkPanel) lukkPanel(); }
      T.aktiv = 0; T.borteFra = null; T.herjet = (T.herjet || 0) + 1; planlegg(); skriv('riksbrudd-trussel', T); skitten = true; meny(); return; }
    if (st === 'slått' || st === 'unna') { const b = Trussel.belønning(T.aktiv), f = F(), slapp = !!(window.KrigSpill && KrigSpill.slapp && KrigSpill.slapp(T.aktiv));
      // sabotører som fikk gjort sitt og slapp unna (spill/krig-visning.js): ingen belønning
      if (slapp) { if (f) f.moral = Math.max(0, f.moral - 5); rapport({ nr: T.aktiv, utfall: 'slapp', tapte: sumBytte(lag) }, 'Sabotørene slapp unna. Angrepet er over, men det ble ingen belønning denne gangen.', true); }
      // (kritikerløkka r3) ga de siste opp og gikk (Trussel.lei), trakk røverne seg unna – de ble ikke slått ut
      else { OppstartSpill.gi(b); if (f) f.moral = Math.min(100, f.moral + 5); rapport({ nr: T.aktiv, utfall: st === 'slått' && lag.some(e => e.lei && levende(e)) ? 'unna' : st, tok: `${kr(b)} fra røverne`, tapte: sumBytte(lag) }, st === 'unna' ? `Røverne har trukket seg unna – angrepet er slått tilbake! Dere tok ${kr(b)} fra røverne.` : `Angrepet er slått tilbake! Dere tok ${kr(b)} fra røverne.`, true); }
      // (kritikerløkka r3) lag som lever og ga opp uten å bli slått (Trussel.lei), går sin vei (utSteg tar dem bort når de er langt nok
      // unna) – de forsvinner ikke midt i kartet; resten fjernes nå som før
      for (const e of lag) { if (e.lei && levende(e) && !Terreng.slattUt(e.menn)) { e.raid = -T.aktiv; e.flykter = true; if (!Number.isFinite(e.trekkerFra)) e.trekkerFra = tid; if (!e.sti && !e.planlegger) bort(e); continue; }
        const i = ENHETER.indexOf(e); if (i >= 0) ENHETER.splice(i, 1); if (typeof valgt !== 'undefined' && valgt === e && window.lukkPanel) lukkPanel(); } T.aktiv = 0; T.borteFra = null; planlegg(); skriv('riksbrudd-trussel', T); skitten = true; meny(); return; }
    // røvere som står stille langt fra leiren, får ordren på nytt (ikke lag som er slått ut – de har trukket seg unna)
    for (const e of lag) if (levende(e) && !Terreng.slattUt(e.menn) && !e.trekker && !e.flykter && !e.sti && !e.planlegger && Math.hypot(e.x - leir.x, e.y - leir.y) > 160 && tilfV() < .03) ordre(e, leir.x + (tilfV() - .5) * 80, leir.y + (tilfV() - .5) * 80, true); }

  // ================= MARKED =================
  let M = null; const GRUNN = LB && FR ? { tre: LB.MATERIALER.tre.pris, betong: LB.MATERIALER.betong.pris, stål: LB.MATERIALER.stål.pris, tømmer: LB.MATERIALER.tømmer ? LB.MATERIALER.tømmer.pris : 8000, flis: LB.MATERIALER.flis ? LB.MATERIALER.flis.pris : 3000, ved: LB.MATERIALER.ved ? LB.MATERIALER.ved.pris : 9000, diesel: LB.DRIVSTOFF.prisPerLiter, mat: FR.R.matPris, salg: LB.REGLER.salg } : null;
  // KNAPPHET (natt til 18. nov): i det ekte spillet (ikke i testene, uten api.knapphet = true) koster tre, betong og stål 1,5 × markedsprisen,
  // og markedet har tomme hyller (Marked.LAGER). Salgsprisen er den samme som før (80 % av markedsprisen = ca. halve kjøpsprisen).
  const dyrt = () => !navigator.webdriver || api.knapphet === true, knapt = () => dyrt() && !!M && klar;
  function settPriser() { if (!GRUNN || !M) return; const d = dyrt(); for (const v of ['tre', 'betong', 'stål', 'tømmer', 'flis', 'ved']) if (LB.MATERIALER[v]) LB.MATERIALER[v].pris = Marked.kjøpspris(M, v, GRUNN[v], d); LB.DRIVSTOFF.prisPerLiter = Marked.pris(M, 'diesel', GRUNN.diesel); FR.R.matPris = Marked.pris(M, 'mat', GRUNN.mat); LB.REGLER.salg = d ? Math.round(Marked.SALG / Marked.PÅSLAG * 100) / 100 : Marked.SALG; }
  // Kjøpene går gjennom hyllene: Leir.kjøpMateriale, Leir.kjøpDrivstoff og FolkRegler.kjøpMat pakkes inn (alle som kjøper, bruker dem).
  if (LB && FR) {
    const km = LB.kjøpMateriale, kd = LB.kjøpDrivstoff, kf = FR.kjøpMat, husk = () => skriv('riksbrudd-marked', M);
    LB.kjøpMateriale = (l, type, mengde, betal) => { if (!knapt()) return km(l, type, mengde, betal); const kan = Marked.kan(M, type, mengde); if (!(kan > 0)) return { feil: Marked.tomt(LB.MATERIALER[type].navn.toLowerCase()) };
      const r = km(l, type, kan, betal); if (!r.feil) { Marked.ta(M, type, r.mengde); husk(); if (r.mengde < mengde - 1e-6 && kan < mengde - 1e-6) logg(`Markedet hadde bare ${String(r.mengde).replace('.', ',')} ${LB.MATERIALER[type].enhet} ${LB.MATERIALER[type].navn.toLowerCase()} igjen. Hyllene fylles litt hvert døgn (${Marked.LAGER[type].fyll} ${LB.MATERIALER[type].enhet}) – resten får du ved hogst, riving eller fra tettsteder du holder.`); } return r; };
    LB.kjøpDrivstoff = (l, liter, betal) => { if (!knapt()) return kd(l, liter, betal); const kan = Marked.kan(M, 'diesel', liter); if (!(kan > 0)) return { feil: Marked.tomt('diesel') };
      const r = kd(l, kan, betal); if (!r.feil) { Marked.ta(M, 'diesel', r.liter); husk(); } return r; };
    // (runde 6) salget går gjennom markedets kjøpere: høyst Marked.KJØPER per materiale og døgn
    const sm = LB.selgMateriale;
    LB.selgMateriale = (l, type, mengde, gi) => { if (!knapt() || !Marked.KJØPER[type]) return sm(l, type, mengde, gi); const kan = Marked.kanSelge(M, type, mengde);
      if (!(kan > 0)) return { feil: Marked.fulltSalg(LB.MATERIALER[type].navn.toLowerCase(), type) };
      const r = sm(l, type, kan, gi); if (!r.feil) { Marked.selg(M, type, r.mengde); husk(); } return r; };
    FR.kjøpMat = (f, rasjoner, betal) => { if (!knapt()) return kf(f, rasjoner, betal); const kan = Marked.kan(M, 'mat', rasjoner); if (!(kan > 0)) return { feil: Marked.tomt('mat') };
      const r = kf(f, kan, betal); if (!r.feil) { Marked.ta(M, 'mat', r.rasjoner); husk(); } return r; };
  }
  function markedSteg() { if (!auto() || !M) return; const d = Math.floor(tid / 1440); if (d === M.spilldag && ekte - M.ekte < 600) return; M.spilldag = d; M.ekte = ekte; Marked.steg(M, tilfV); settPriser(); skriv('riksbrudd-marked', M); logg(Marked.tekst(M)); meny(); }

  // ================= OPPDRAG =================
  let O = null, lager = false;
  // (runde 6) to oppdrag ved start, så ett nytt om gangen etter Oppdrag.TAKT (6–10 spilltimer eller 8–14 minutter spilling) – før kom
  // et nytt straks et var gjort, og én tropp kunne tjene 5 mill. kr på et døgn
  async function fyllOppdrag() { if (lager || !auto()) return; const T = Oppdrag.TAKT, start = (O.nr || 0) < T.start;
    if (O.liste.length >= (start ? T.start : T.maks)) return;
    if (!start && O.nesteSpill !== undefined && tid < O.nesteSpill && ekte < (O.nesteEkte || 0)) return;
    lager = true; try { const leir = S().leir, mål = start ? T.start : O.liste.length + 1;
      // høyst én ledig røverpost om gangen – ellers kunne tre poster sperre for trygge oppdrag i tre døgn (gjennomspillingen 19. nov)
      for (let k = 0; k < 12 && O.liste.length < mål; k++) { const o = Oppdrag.lag(leir, ++O.nr, tilfV, tid); if (o.type === 'post' && O.liste.some(q => q.type === 'post' && !q.tatt)) continue;
        // (Ingrid r7 #13: «Hent forsyninger ble levert, men merket sto der dagen etter») – et nytt oppdrag av samme slag legges ikke innen 1 km fra et som nettopp er fullført
        if ((O.ferdige || []).some(q => q.type === o.type && Math.hypot(q.x - o.x, q.y - o.y) < 1000)) continue; if (await påLand(o.x, o.y)) O.liste.push(o); }
      if (!start) { const v = Oppdrag.vent(tilfV); O.nesteSpill = tid + v.spill; O.nesteEkte = ekte + v.ekte; }
      skriv('riksbrudd-oppdrag', O); meny(); } finally { lager = false; } }
  function ta(id) { const o = O.liste.find(q => q.id === id); if (!o || o.tatt) return false; o.tatt = true; o.frist = Math.max(o.frist, tid + 2 * 1440);
    if (o.type === 'post') for (let i = 0; i < o.fiender; i++) { const e = nyttLag(`Røverpost ${o.id}${o.fiender > 1 ? '.' + (i + 1) : ''}`, o.x + i * 40, o.y + i * 25, 'rød'); e.post = o.id; ENHETER.push(e); }
    skriv('riksbrudd-oppdrag', O); logg(`Oppdrag tatt: ${Oppdrag.TYPER[o.type].navn.toLowerCase()}, ${meter(o.meter)} mot ${o.retning}.`); skitten = true; meny(); return true; }
  function fullfør(o, plasser) { const g = { ...o.gir }, f = F(), l = L(), nye = []; let ekstra = '';
    if (g.folk) { let fikk = 0; const n = Oppdrag.medFolk(o, plasser); for (let i = 0; i < n; i++) { const r = f && l && FR ? FR.rekrutter(f, l, () => true) : {}; if (r.person) { fikk++; nye.push(r.person); } }
      if (fikk < n) { g.penger = (g.penger || 0) + (n - fikk) * 2e5; ekstra = ` ${n - fikk} fikk ikke seng og dro videre (de la igjen litt som takk).`; } if (n < g.folk) ekstra += ` ${g.folk - n} måtte bli igjen – det var ikke plass${plasser > 1 ? ' i bilen' : ''} (med en lastebil eller et helikopter får du med flere).`; g.folk = fikk; }
    if (g.penger) OppstartSpill.gi(g.penger); if (g.mat && f) f.mat += g.mat; if (l && LB) { if (g.tre) LB.leggInn(l, 'tre', g.tre); if (g.stål) LB.leggInn(l, 'stål', g.stål); }
    for (const e of ENHETER.filter(q => q.post === o.id)) { const i = ENHETER.indexOf(e); if (i >= 0) ENHETER.splice(i, 1); }
    O.liste.splice(O.liste.indexOf(o), 1); O.gjort = (O.gjort || 0) + 1; O.ferdige = [{ type: o.type, x: o.x, y: o.y }, ...(O.ferdige || [])].slice(0, 4); skriv('riksbrudd-oppdrag', O); if (window.LeirSpill && LeirSpill.lagre) LeirSpill.lagre();
    varsel(`Oppdrag fullført: ${Oppdrag.TYPER[o.type].navn.toLowerCase()}. Dere fikk ${Oppdrag.belønning(g) || 'ingenting'}.${ekstra}`, true);
    // (runde 4, pakke «folk») hendelsen «riksbrudd-oppdrag»: samfunn-visning.js gjør en av de reddede (eller en fange fra røverposten) til spesialist
    try { window.dispatchEvent(new CustomEvent('riksbrudd-oppdrag', { detail: { o, nye } })); } catch (e) { /* uten CustomEvent: ingen spesialist */ }
    if (window.MaalSpill) MaalSpill.sjekk(false); skitten = true; fyllOppdrag(); meny(); }
  // (Jonas r7 #10: «Med bil får du med flere», men speiderbilen ga «1 måtte bli igjen») – et eget lag som er framme i en bil, tar med så
  // mange som det er ledige seter (speiderbil 4, lastebil 12, minus mennene i laget); til fots én
  function ledigeSeter(o) { let best = 1; const T = window.Tropper;
    for (const e of ENHETER) { if (e.side !== 'blå' || !levende(e) || !e.ombord || !Oppdrag.framme(o, [e])) continue;
      const plass = T && T.plass ? T.plass(e.ombord) : 4, friske = Array.isArray(e.menn) ? e.menn.filter(m => m.hp >= 1).length : 0; best = Math.max(best, plass - friske); }
    return best; }
  function oppdragSteg() { if (!O) return; const d = deg(), punkter = ENHETER.filter(e => e.side === 'blå' && levende(e)).map(e => ({ x: e.x, y: e.y }));
    for (const o of [...O.liste]) {
      if (Oppdrag.utløpt(o, tid)) { if (o.tatt) logg(`Oppdraget «${Oppdrag.TYPER[o.type].navn}» gikk ut på tid.`); for (const e of ENHETER.filter(q => q.post === o.id)) ENHETER.splice(ENHETER.indexOf(e), 1); O.liste.splice(O.liste.indexOf(o), 1); skriv('riksbrudd-oppdrag', O); meny(); continue; }
      if (!o.tatt) continue;
      if (o.type === 'post') { if (!ENHETER.some(e => e.post === o.id && levende(e))) fullfør(o); continue; }
      const selv = d && Oppdrag.framme(o, [d]), k = selv && window.KjorSpill && KjorSpill.fører(); if (selv || Oppdrag.framme(o, punkter)) fullfør(o, k ? (k.type === 'heli' ? 6 : 3) : ledigeSeter(o)); }
    if (O.liste.length < 3) fyllOppdrag(); }

  // ================= KAMP NÅR DU GÅR SELV =================
  // Våpenet og ammunisjonen kommer fra sekken (spill/utstyr.js): K.mag og K.res leser og skriver våpenet du har framme
  const U = () => (window.UtstyrSpill && UtstyrSpill.klar() ? UtstyrSpill : null), A = () => (U() ? U().aktivt() : { v: reserveV, def: { ...Kamp.VÅPEN, navn: 'Gevær', ammo: 'x', bredde: 1, hagl: 1 }, reserve: reserveV.res }), reserveV = { mag: Kamp.VÅPEN.magasin, res: Kamp.VÅPEN.reserve };
  const K = { hp: Kamp.HELSE.maks, lader: 0, sist: 0, treff: 0, skadd: 0,
    get mag() { return A().v.mag; }, set mag(n) { A().v.mag = Math.max(0, Math.min(A().def.magasin, n)); },
    get res() { return A().reserve; }, set res(n) { if (U()) { U().tilstand().ting[A().def.ammo] = Math.max(0, Math.round(n)); } else reserveV.res = n; } };
  let lydK = null;
  // Math.random med vilje (bare utseende): støyen i skuddlyden bestemmer ikke hva som skjer.
  function smell() { try { if (localStorage.getItem('riksbrudd-lyd') === 'av') return; lydK = lydK || new (window.AudioContext || window.webkitAudioContext)(); const n = lydK.sampleRate * .12, b = lydK.createBuffer(1, n, lydK.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); const s = lydK.createBufferSource(), g = lydK.createGain(); g.gain.value = .25; s.buffer = b; s.connect(g).connect(lydK.destination); s.start(); } catch (e) { /* ingen lyd */ } }
  function lad() { const nå = performance.now(), a = A(); if (K.lader > nå || a.v.mag === a.def.magasin || !a.reserve) return; K.lader = nå + a.def.lade * 1000; const v = a.v; setTimeout(() => { if (U()) U().lad(v); else { const t = Math.min(a.def.magasin - v.mag, reserveV.res); v.mag += t; reserveV.res -= t; } }, a.def.lade * 1000); }
  function skyt() { const Q = r3(), d = deg(), nå = performance.now(); if (!Q || !d || (window.KjorSpill && KjorSpill.fører()) || (window.MoblerSpill && MoblerSpill.hender()) || nå < K.lader || nå - K.sist < A().def.takt * 1000) return false; if (!K.mag) { lad(); return false; } const W = A().def;
    K.sist = nå; K.mag--; if (!W.stille) smell(); if (window.EventyrSpill && EventyrSpill.skudd) EventyrSpill.skudd(W); const a = Q.fot.a, fx = -Math.sin(a), fy = Math.cos(a);
    if (typeof SKUDD !== 'undefined') SKUDD.push({ a: { x: d.x, y: d.y, side: 'blå' }, b: { x: d.x + fx * 80, y: d.y + fy * 80, side: 'blå' }, til: nå + 1400 });
    const sikt = (avst, v) => (window.Utstyr && W.rekkevidde ? Utstyr.sikter(W, avst, v) : Kamp.sikter(avst, v)), sj = avst => Math.min(.97, (window.Utstyr ? Utstyr.sjanse(W, avst) : Kamp.sjanse(avst)) * (window.OverlevSpill ? OverlevSpill.treff() : 1) * (window.KarakterSpill ? KarakterSpill.treff() : 1) * (window.EventyrSpill && EventyrSpill.treff ? EventyrSpill.treff() : 1) * (window.BakkekampSpill ? BakkekampSpill.treff(avst) : 1));
    let best = null, bd = Infinity; for (const e of fiender()) { const dx = e.x - d.x, dy = e.y - d.y, avst = Math.hypot(dx, dy), v = Math.atan2(fx * dy - fy * dx, fx * dx + fy * dy); if (sikt(avst, v) && avst < bd) { bd = avst; best = e; } }
    // hvert hagl (ett for de fleste våpen, seks for hagla) kan treffe en mann
    // ferdigheten Skyting vokser når du skyter mot en fiende, mest når du treffer (spill/overlev.js)
    if (best && window.OverlevSpill) OverlevSpill.øk('skyting', 1);
    // (R18-C) maskingeværet holder laget du sikter på nede (spill/bakkekamp-visning.js)
    if (best && W.undertrykk && window.BakkekampSpill && BakkekampSpill.skudd) BakkekampSpill.skudd(W, best, bd);
    if (best) for (let h = 0; h < (W.hagl || 1); h++) if (tilfV() < sj(bd)) { const m = best.menn.find(q => q.hp > 0); if (m) { const sk = W.skade * (window.EventyrSpill && EventyrSpill.hodeskudd && EventyrSpill.hodeskudd() ? 2 : 1); m.hp = m.hp - sk < .05 ? 0 : m.hp - sk; if (!m.hp && window.EventyrSpill && EventyrSpill.felt) EventyrSpill.felt(); K.treff = nå; if (window.OverlevSpill) OverlevSpill.øk('skyting', 2); if (!levende(best)) { logg(`${best.navn} er slått ut.`); } skitten = true; } }
    if (!K.mag) lad(); return true; }
  function slåttUt() {
    // et tilfluktssted i nærheten: du våkner der i stedet for i leiren (spill/eventyr-visning.js)
    if (window.EventyrSpill && EventyrSpill.slåttUt && EventyrSpill.slåttUt(K)) return;
    K.hp = 60; K.mag = A().def.magasin; K.res = Math.max(K.res, A().def.magasin * 2); const f = F(); if (f) f.moral = Math.max(0, f.moral - 5); if (window.KjorSpill && KjorSpill.fører()) KjorSpill.ut(true); if (window.Gange) Gange.stopp();
    const Q = r3(), leir = S() && S().leir; if (Q && Q.ut && leir) { Q.bane.x = leir.x - Q.ut.cx; Q.bane.y = leir.y - Q.ut.cy; } varsel('Du ble såret og båret tilbake til leiren. Gjengen mistet litt mot.'); }
  // DU FALLER I KARTET: karakteren er et lag med én mann (K3) og kan bli truffet i en vanlig kamprunde. Før ble han liggende «falt» for
  // godt, mens karakterarket sa «Helse 100 av 100». Nå bæres du til leiren, ligger nede i SYK_TIMER spilltimer (ingen skyter på deg,
  // og du skyter ikke), og er så på beina igjen. Claudes forslag: 6 timer, helse 40, moral −5. Ikke i testene (auto()).
  const SYK_TIMER = 6;
  KROKER.ild.push((a, b) => ((a && a.karakter && a.sykTil > tid) || (b && b.karakter && b.sykTil > tid) ? 0 : 1));
  function faltSteg() {
    if (!auto()) return; const d = ENHETER.find(e => e.karakter && e.side === 'blå'), m = d && d.menn && d.menn[0]; if (!m) return;
    if (m.hp >= 1) { if (d.sykTil) delete d.sykTil; return; }
    if (d.sykTil === undefined) { const falt = m.hp <= 0, leir = S() && S().leir; d.sykTil = tid + SYK_TIMER * 60; m.hp = Math.max(m.hp, .5); d.slattUtMeldt = false;
      if (falt) { if (leir && !(r3() && r3().fot)) { d.x = leir.x + 12; d.y = leir.y + 12; d.sti = null; d.siktSkitten = true; } K.hp = Math.min(K.hp, 40); const f = F(); if (f) f.moral = Math.max(0, f.moral - 5);
        varsel(`Du ble truffet og båret tilbake til leiren. Du ligger nede i ${SYK_TIMER} timer, og gjengen mistet litt mot.`); skitten = true; }
      return; }
    if (tid >= d.sykTil) { m.hp = 1; delete d.sykTil; logg('Du er på beina igjen.'); skitten = true; }
  }
  // (22. nov, W2) dekning bak vegger, biler, steiner og trær like ved deg (spill/bakkekamp-visning.js)
  const dekF = (d, e, f) => f * (window.BakkekampSpill ? BakkekampSpill.dekning(d, e, f) : 1);
  function kampSteg() { const d = deg(); if (!d) { K.hp = Math.min(Kamp.HELSE.maks, K.hp + Kamp.HELSE.hvile * 3); return; } // dekning og sniking (spill/eventyr-visning.js): faktor per fiende – 0 når de ikke har oppdaget deg, mindre når du ligger eller står bak en vegg
    const EV = window.EventyrSpill && EventyrSpill.fiendeFaktor ? EventyrSpill : null;
    // (R18-C) ildkraften per fiendelag regnes med våpentabellen fra 2D-kampen og undertrykkingen (BakkekampSpill.ildkraft); uten den teller hver mann én
    const kraft = (e, avst) => (window.BakkekampSpill && BakkekampSpill.ildkraft ? BakkekampSpill.ildkraft(e, avst) : e.menn.filter(m => m.hp > 0).length);
    const nær = fiender().map(e => { const avst = Math.hypot(e.x - d.x, e.y - d.y); return { avst, menn: kraft(e, avst) * dekF(d, e, EV ? EV.fiendeFaktor(d, e) : 1) }; }).filter(q => q.avst < 300);
    const dek = window.KjorSpill && KjorSpill.fører() ? 'kjøretøy' : window.OverlevSpill && OverlevSpill.iTilflukt() ? 'tilflukt' : window.Interior3d && Interior3d.inne(r3().bane.x, r3().bane.y) ? 'hus' : null, s = Kamp.skade(nær, dek);
    if (s > 0) { K.hp -= s; K.skadd = performance.now(); if (EV && EV.truffet) EV.truffet(s); if (K.hp <= 0) slåttUt(); } else if (!nær.length) K.hp = Math.min(Kamp.HELSE.maks, K.hp + Kamp.HELSE.hvile); }
  const skytKnapp = el('button', { id: 'skytknapp', type: 'button' }, 'Skyt'); document.body.appendChild(skytKnapp); let holder = null;
  skytKnapp.addEventListener('pointerdown', e => { e.preventDefault(); skyt(); holder = setInterval(skyt, 150); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) skytKnapp.addEventListener(t, () => { clearInterval(holder); holder = null; });
  // PC: venstre museknapp når musa er låst i bildet (første klikk låser musa og skyter ikke)
  window.addEventListener('pointerdown', e => { const c = document.getElementById('c3'); if (e.button === 0 && e.pointerType === 'mouse' && c && document.pointerLockElement === c && deg()) skyt(); }, true);
  window.addEventListener('keydown', e => { if ((e.key === 'r' || e.key === 'R') && deg() && !(window.LeirSpill && LeirSpill.plassering())) lad(); });
  KROKER.tegn3d.push(g => { if (!klar || !deg()) return; const nå = performance.now(), x = VW / 2, y = VH - (VW < 900 ? 214 : 70); g.save();
    // helse og ammunisjon nederst, treffmerke i siktet, rød kant når du blir truffet
    if (!window.NarHud) {   // (helse og ammunisjon vises av spill/narhud.js når den er lastet)
    g.fillStyle = 'rgba(20,16,10,.6)'; g.fillRect(x - 81, y - 1, 162, 8); g.fillStyle = K.hp > 40 ? '#9fc46a' : '#e0604a'; g.fillRect(x - 80, y, 160 * Math.max(0, K.hp) / Kamp.HELSE.maks, 6);
    if (!(window.KjorSpill && KjorSpill.fører())) { g.font = '600 13px sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.7)'; g.fillStyle = '#f0e2b0'; const t = nå < K.lader ? 'Lader …' : `${A().def.navn}  ${K.mag} / ${K.res}${VW < 900 ? '' : '  ·  klikk: skyt  ·  R: lad  ·  I: sekk'}`; g.strokeText(t, x, y - 8); g.fillText(t, x, y - 8); }
    }
    if (nå - K.treff < 220) { g.strokeStyle = '#ffd27a'; g.lineWidth = 2; const cx = VW / 2, cy = VH / 2; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(cx + a * 5, cy + b * 5); g.lineTo(cx + a * 11, cy + b * 11); g.stroke(); } }
    if (nå - K.skadd < 900) { const v = (1 - (nå - K.skadd) / 900) * .35; g.strokeStyle = `rgba(224,60,40,${v})`; g.lineWidth = 26; g.strokeRect(0, 0, VW, VH); }
    g.restore(); });

  // ================= HENDELSER I GJENGEN =================
  let H = null; const kort = el('div', { id: 'hendelse', role: 'dialog' }); document.body.appendChild(kort);
  function tilstand() { const f = F(), s = S(); return { folk: f ? f.personer.length : 0, mat: f ? f.mat : 0, penger: s ? s.penger : 0 }; }
  // annenhver gang et kort fra samfunnet (krangler og ønsker med følger som varer, spill/samfunn-visning.js)
  function hendelse() { const f = F(); if (!f || !f.personer.length) return false;
    if (window.SamfunnSpill && SamfunnSpill.våken && SamfunnSpill.våken() && tilfV() < .5 && SamfunnSpill.nyttKort('kort')) { const w = 18 + tilfV() * 10; H.nesteSpill = tid + w * 60; H.nesteEkte = ekte + (14 + tilfV() * 8) * 60; return true; }
    // RUNDE 13 (kritiker H): bare folk som er i leiren nå (ikke på speidertur, jakt eller annet ærend – p.borte), og to forskjellige når kortet gjelder to
    const hjemme = f.personer.filter(q => q && q.navn && !q.borte); if (!hjemme.length) return false;
    const h = Hendelser.velg(tilfV, tilstand(), H.sist); if (!h || (h.to && hjemme.length < 2)) return false; const p = hjemme[Math.floor(tilfV() * hjemme.length)], andre = hjemme.filter(q => q !== p), p2 = h.to ? andre[Math.floor(tilfV() * andre.length)] : null;
    H.åpen = { id: h.id, navn: p.navn, kl: ((6 + tid / 60) % 24 + 24) % 24, ...(p2 ? { navn2: p2.navn } : {}) }; H.sist = h.id; skriv('riksbrudd-hendelser', H); visHendelse(); return true; }
  // (11. des, Ingrid r4 #11: kortet «Liv Bakken har funnet hjemmebrent» kom etter at hun var gått inn i en tropp) – står personen på kortet
  // ikke lenger i leiren, kastes kortet
  const iLeiren = n => { if (!n) return true; try { const f = window.FolkSpill && FolkSpill.tilstand(); return !f || !Array.isArray(f.personer) || f.personer.some(q => q.navn === n); } catch (e) { return true; } };
  function visHendelse() { kort.innerHTML = ''; if (H && H.åpen && (!iLeiren(H.åpen.navn) || !iLeiren(H.åpen.navn2))) H.åpen = null; const å = H && H.åpen, h = å && Hendelser.LISTE.find(q => q.id === å.id); if (!h) { kort.classList.remove('på'); if (window.Kortkø && Kortkø.ferdig) Kortkø.ferdig('hendelse'); return; }
    // én kortkø for alle kortene med valg (spill/samfunn-visning.js): vent på tur, så står aldri to kort oppå hverandre
    if (window.Kortkø && Kortkø.ta && !Kortkø.ta('hendelse', false, visHendelse)) { kort.classList.remove('på'); Kortkø.be('hendelse', visHendelse, { tittel: 'I leiren' }); return; }
    kort.append(el('h3', {}, 'I leiren'), el('p', {}, h.tekst(å.navn, å.navn2, Number.isFinite(å.kl) ? å.kl : ((6 + tid / 60) % 24 + 24) % 24))); const t = tilstand();
    h.valg.forEach((v, i) => { const b = el('button', { type: 'button' }, v.t); b.disabled = !Hendelser.kan(v.v, t); b.onclick = () => velg(i); kort.appendChild(b); }); kort.classList.add('på'); }
  function velg(i) { const å = H.åpen, h = å && Hendelser.LISTE.find(q => q.id === å.id); if (!h) return; const v = h.valg[i].v, f = F(), l = L(); let ut = '';
    if (v.penger < 0) OppstartSpill.betal(-v.penger); else if (v.penger > 0) OppstartSpill.gi(v.penger);
    if (f) { if (v.moral) f.moral = Math.max(0, Math.min(100, f.moral + v.moral)); if (v.mat) f.mat = Math.max(0, f.mat + v.mat);
      const p = f.personer.find(q => q.navn === å.navn); if (v.helse && p) p.helse = Math.max(.1, p.helse + v.helse);
      if (v.folk < 0 && p) { f.personer.splice(f.personer.indexOf(p), 1); ut = ` ${å.navn} har forlatt gjengen.`; }
      if (v.folk > 0) { const r = l && FR ? FR.rekrutter(f, l, () => true) : {}; ut = r.person ? ` ${r.person.navn} er blitt med i gjengen.` : ' Det var ingen ledig seng, så vandreren gikk videre.'; } }
    // (runde 14) et valg kan ha sin egen setning i loggen (summen i kassa)
    if (h.valg[i].logg) ut += ' ' + h.valg[i].logg;
    logg(`${String(h.tekst(å.navn, å.navn2, Number.isFinite(å.kl) ? å.kl : ((6 + tid / 60) % 24 + 24) % 24)).replace(/[.!]\s*$/, '')}. Dere svarte: «${h.valg[i].t.replace(/ \(.*\)$/, '')}».${ut}`); H.åpen = null; const w = 18 + tilfV() * 10; H.nesteSpill = tid + w * 60; H.nesteEkte = ekte + (14 + tilfV() * 8) * 60; skriv('riksbrudd-hendelser', H);
    if (window.LeirSpill && LeirSpill.lagre) LeirSpill.lagre(); visHendelse(); meny(); }
  // kortkøen (samfunn-visning.js): ett kort om gangen, med pause mellom
  // (kritikerløkka r3, Ingrid: resultatet av røverangrepet og hendelseskortet lå oppå hverandre) – et nytt kort venter til rapporten er lukket
  function hendelseSteg() { if (!H || H.åpen || !auto()) return; if (window.ForsvarSpill && ForsvarSpill.rapport && ForsvarSpill.rapport()) return; if (window.Kortkø && !Kortkø.ledig() && (tid >= H.nesteSpill || ekte >= H.nesteEkte)) return; if (tid >= H.nesteSpill || ekte >= H.nesteEkte) { H.nesteSpill = H.nesteEkte = Infinity; if (!hendelse()) { H.nesteSpill = tid + 600; H.nesteEkte = ekte + 600; } } }

  // (folkene som figurer i leiren ligger i spill/folk3d.js)

  // ================= VENNER =================
  let V = []; const lesV = () => { try { V = JSON.parse(localStorage.getItem('riksbrudd-venner') || '[]').filter(q => q && q.kode); } catch (e) { V = []; } for (const v of V) v.d = Deling.les(v.kode, t => !!(LB && LB.BYGG[t] && !LB.BYGG[t].linje)); V = V.filter(v => v.d); };
  const skrivV = () => { try { localStorage.setItem('riksbrudd-venner', JSON.stringify(V.map(v => ({ kode: v.kode })))); } catch (e) { /* fullt */ } };
  function leggTilVenn(tekst) { const m = /venn=([A-Za-z0-9_-]+)/.exec(tekst || ''), kode = m ? m[1] : String(tekst || '').trim(), d = Deling.les(kode, t => !!(LB && LB.BYGG[t] && !LB.BYGG[t].linje)); if (!d) return null;
    V = V.filter(v => !(v.d.x === d.x && v.d.y === d.y)); V.unshift({ kode, d }); V = V.slice(0, 8); skrivV(); skitten = true; return d; }
  function minLenke() { const s = S(), l = L(); if (!s || !s.leir || !l) return null; return location.origin + location.pathname + '#venn=' + Deling.kode(s.fraksjon.navn, window.Oppstart ? Oppstart.hovedfarge(s.fraksjon.flagg) : '#8fc2ef', s.leir, l.bygg.filter(b => !LB.BYGG[b.type].linje && !LB.BYGG[b.type].del && LB.ferdig(b)), minStilling()); }
  // (natt 18. nov) stillingen din følger med i lenka: tettstedene du holder, andelen i krigskartet og dagen – et øyeblikksbilde, ikke sanntid
  function minStilling() { const byer = []; if (window.TETTSTEDER) for (const [id, t] of TETTSTEDER) if (t && t.eier === 'blå') byer.push(String(id)); let andel = 0; try { const K = window.StrategiSpill && StrategiSpill.bilde(); if (K) andel = K.st.sider.blå.andel * 100; } catch (e) { andel = 0; } return { byer, andel, dag: Math.floor(tid / 1440) + 1 }; }
  function vennFraAdressen() { const m = /#venn=([A-Za-z0-9_-]+)/.exec(location.hash || ''); if (!m) return; const d = leggTilVenn(m[1]); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ok */ } if (d) logg(`${d.navn} er lagt til som venn. Leiren deres står i kartet.`); }
  // vennens tettsteder (fra stillingen i koden) får en ring i vennens farge når kartet er zoomet ut eller krigskartet er åpent
  const vennByer = v => { if (!v.d.stilling || !v.d.stilling.byer.length) return []; const alle = (typeof INFRA !== 'undefined' && INFRA && INFRA.tettsted) || []; if (v.byRef && v.byN === alle.length) return v.byRef; const sett = new Set(v.d.stilling.byer); v.byN = alle.length; v.byRef = alle.filter(b => sett.has(String(b.e.id))); return v.byRef; };
  KROKER.tegn.push((g, vx0, vy1) => { if (!V.length) return; const m = kam.m; if (!(m >= 18 || (window.StrategiSpill && StrategiSpill.erÅpen()))) return; g.save(); g.lineWidth = 3; g.setLineDash([5, 4]);
    for (const v of V) for (const b of vennByer(v)) { const x = ((b.bb[0] + b.bb[2]) / 2 - vx0) / m, y = (vy1 - (b.bb[1] + b.bb[3]) / 2) / m; if (x < -40 || y < -40 || x > VW + 40 || y > VH + 40) continue; g.strokeStyle = v.d.farge; g.beginPath(); g.arc(x, y, 16, 0, 6.283); g.stroke(); }
    g.restore(); });
  KROKER.tegn.push((g, vx0, vy1) => { if (!V.length) return; const m = kam.m; g.save();
    for (const v of V) { const d = v.d, x = (d.x - vx0) / m, y = (vy1 - d.y) / m; if (x < -200 || y < -200 || x > VW + 200 || y > VH + 200) continue;
      if (m < 3 && LB) for (const b of d.bygg) { const P = LB.hjørner(b); g.beginPath(); P.forEach(([px, py], i) => (i ? g.lineTo((px - vx0) / m, (vy1 - py) / m) : g.moveTo((px - vx0) / m, (vy1 - py) / m))); g.closePath(); g.globalAlpha = .7; g.fillStyle = d.farge; g.fill(); g.globalAlpha = 1; g.strokeStyle = '#efe6cf'; g.lineWidth = 1; g.stroke(); }
      g.fillStyle = d.farge; g.strokeStyle = '#efe6cf'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x + 13, y - 11); g.lineTo(x, y - 6); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x, y + 3); g.stroke();
      g.font = '600 14px "Cormorant Garamond", serif'; g.textAlign = 'center'; const t = d.navn + ' (venn)', ty = window.Etikett ? Etikett.tekst(g, t, x, y + 17, 1) : y + 17; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(t, x, ty); g.fillStyle = '#f2ead6'; g.fillText(t, x, ty); }
    g.restore(); });

  // ================= KARTET: oppdragene =================
  // (playtest 10. des, telefon: oppdragsmerkene i kartet svarte ikke på trykk) – trykk på merket sier hva det er og åpner fanen Mål i
  // Leir-menyen, der oppdraget tas. Et eget lag nærmere enn merket går foran.
  KROKER.trykk.push((X, Y) => { if (!O || !O.liste.length || kam.m > 40) return false; let best = null, bd = 16 * kam.m;
    for (const o of O.liste) { const d = Math.hypot(o.x - X, o.y - Y); if (d < bd) { bd = d; best = o; } } if (!best) return false;
    if (ENHETER.some(s => s.side === 'blå' && Math.hypot(s.x - X, s.y - Y) < bd)) return false;
    logg(`Oppdrag: ${Oppdrag.TYPER[best.type].navn}${best.tatt ? ' (tatt)' : ''} – se Leir → Mål.`);
    const m = document.getElementById('leirmeny'), lk = document.getElementById('leirknapp'); if (m && lk && !m.classList.contains('på')) lk.click(); if (window.LeirSpill && LeirSpill.fane) LeirSpill.fane('mål'); return true; });
  KROKER.tegn.push((g, vx0, vy1) => { if (!O || !O.liste.length || kam.m > 40) return; g.save(); g.font = '12px sans-serif'; g.textAlign = 'center';
    // (runde 13, kritikk H: «diamantene mister navnet og blir svarte ruter uten forklaring» – navnet sto bare under 6 m per punkt) navnet står
    // alltid (gjennom Etikett: lenger ute med lav viktighet, så det skjules bare når det ikke er plass), og ruta har en lys kjerne
    for (const o of O.liste) { const x = (o.x - vx0) / kam.m, y = (vy1 - o.y) / kam.m; if (x < -30 || y < -30 || x > VW + 30 || y > VH + 30) continue; const f = o.tatt ? '#f0d79a' : 'rgba(240,215,154,.85)';
      g.fillStyle = 'rgba(58,46,24,.88)'; g.strokeStyle = f; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 9, y); g.lineTo(x, y + 9); g.lineTo(x - 9, y); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = f; g.beginPath(); g.moveTo(x, y - 3.5); g.lineTo(x + 3.5, y); g.lineTo(x, y + 3.5); g.lineTo(x - 3.5, y); g.closePath(); g.fill();
      { const P = window.Etikett && Etikett.REGLER.prio, pr = P ? (o.tatt ? P.viktig : kam.m < 6 ? P.kjøretøy : P.sted) : 0, t = Oppdrag.TYPER[o.type] ? Oppdrag.TYPER[o.type].navn : 'Oppdrag';
        g.font = '600 13px "Cormorant Garamond", serif'; const ty = window.Etikett ? Etikett.tekst(g, t, x, y + 23, 1, pr) : y + 23; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(t, x, ty); g.fillStyle = f; g.fillText(t, x, ty); } }
    g.restore(); });
  KROKER.tegn3d.push((g, proj3) => { if (!O) return; const d = deg(), Q = r3(); if (!Q || !Q.ut) return; g.save(); g.font = 'bold 12px sans-serif'; g.textAlign = 'center';
    for (const o of O.liste) { if (!o.tatt) continue; const p = proj3(o.x, o.y); if (!p) continue; const a = d ? Math.hypot(o.x - d.x, o.y - d.y) : Math.hypot(o.x - Q.ut.cx - Q.bane.x, o.y - Q.ut.cy - Q.bane.y), t = `◆ ${Oppdrag.TYPER[o.type].navn} ${meter(a)}`;
      g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(t, p[0], p[1] - 14); g.fillStyle = '#f0d79a'; g.fillText(t, p[0], p[1] - 14); }
    g.restore(); });

  // ================= LEIR-MENYEN =================
  (window.LEIR_MENY = window.LEIR_MENY || []).push((hode, { el: e, knapp }) => { if (!klar) return;
    // markedet (i fanen Lager: overskriften begynner med «Materialer»)
    if (M && GRUNN) { hode.append(e('h3', { 'data-fane': 'lager' }, 'Markedet i dag')); const NAVN = { tre: 'Tre (m³)', betong: 'Betong (m³)', stål: 'Stål (t)', diesel: 'Diesel (liter)', mat: 'Mat (rasjon)' };
      // (15. des) tømmer, flis og ved kom inn i markedet uten navn her: raden het «undefined · på hylla: 53,8». Navnet tas fra
      // materiallista (Leir.MATERIALER) når varen ikke står i NAVN.
      const vareNavn = v => { if (NAVN[v]) return NAVN[v]; const m = window.Leir && Leir.MATERIALER && Leir.MATERIALER[v]; return m && m.navn ? `${m.navn} (${m.enhet || 'm³'})` : v.charAt(0).toUpperCase() + v.slice(1); };
      for (const v of Marked.VARER) { const en = Marked.endring(M, v); hode.append(e('div', { klasse: 'markedrad' }, e('span', {}, vareNavn(v) + (knapt() ? ` · ${Marked.kan(M, v, 1e9) > 0 ? 'på hylla: ' + String(Marked.kan(M, v, 1e9)).replace('.', ',') : 'TOMT'}` : '')), e('span', { klasse: en > 1 ? 'opp' : en < -1 ? 'ned' : '' }, `${kr(Marked.kjøpspris(M, v, GRUNN[v], dyrt()))} ${en > 1 ? '↑' : en < -1 ? '↓' : '→'} ${en > 0 ? '+' : ''}${en} %`))); }
      hode.append(e('small', {}, knapt() ? 'Prisene flytter seg hver dag, og hyllene fylles sakte: det du kjøper tomt i dag, er borte til det kommer mer. Du får omtrent halve kjøpsprisen når du selger. Hogst, riving og tettsteder gir det samme uten å koste penger.'
        : `Prisene flytter seg hver dag. Du får ${Math.round(Marked.SALG * 100)} % av dagens pris når du selger – kjøp billig og selg dyrt.`)); }
    // oppdrag og trussel står ØVERST i fanen Mål (flyttes foran overskriften «Mål» til slutt), vennene nederst
    const første = hode.childNodes.length; hode.append(e('h3', { 'data-fane': 'mål' }, 'Oppdrag'));
    if (O) { if (!O.liste.length) hode.append(e('small', {}, 'Ingen oppdrag akkurat nå – nye kommer snart.'));
      for (const o of O.liste) { const T = Oppdrag.TYPER[o.type], rad = e('div', { klasse: 'oppdrag' + (o.tatt ? ' tatt' : ''), 'data-ikon': o.type === 'hent' ? 'kasse' : o.type === 'redd' ? 'folk' : 'sikte' }, e('b', {}, T.navn), e('small', {}, `${meter(o.meter)} mot ${o.retning} · gir ${Oppdrag.belønning(o.gir)} · frist om ${tidTekst(o.frist - tid)}`), e('small', {}, T.tekst));
        if (!o.tatt) rad.append(knapp('Ta oppdraget', () => ta(o.id))); rad.append(knapp('Vis i kartet', () => { if (typeof på3d !== 'undefined' && på3d) return logg(`Oppdraget ligger ${meter(o.meter)} mot ${o.retning} for leiren.`); kam.x = o.x; kam.y = o.y; kam.m = Math.min(kam.m, 4); skitten = true; })); hode.append(rad); } }
    if (T) hode.append(e('h3', { 'data-fane': 'mål' }, 'Trusselen'), e('small', {}, T.aktiv ? `Bølge ${T.aktiv} angriper nå: ${ENHETER.filter(q => q.raid === T.aktiv && levende(q)).length} røverlag igjen.` : `${T.bølge} angrep slått tilbake. Røverne kommer tilbake – neste bølge har ${Trussel.lag(T.bølge + 1)} lag. Vakttårn, sandsekker og lag ved leiren hjelper.`));
    { const mine = [...hode.childNodes].slice(første), h = [...hode.querySelectorAll('h3')].find(q => q.textContent === 'Mål'); let topp = h; while (topp && topp.parentNode !== hode) topp = topp.parentNode; if (topp) for (const n of mine) hode.insertBefore(n, topp); }
    hode.append(e('h3', { 'data-fane': 'mål' }, 'Venner'), e('small', {}, 'Del leiren og stillingen din med en lenke. Vennens leir og tettstedene vennen holdt da lenka ble laget, vises i kartet og i krigskartet ditt. Dette er ikke sanntid: dere spiller hver for dere, og kartet oppdateres bare når dere bytter nye lenker.'));
    hode.append(knapp('Kopier lenke til leiren min', () => { const u = minLenke(); if (!u) return; (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => logg('Lenken er kopiert. Send den til en venn.'), () => prompt('Kopier lenken og send den til en venn:', u)); }, { id: 'dellenke' }),
      knapp('Legg til en venn', () => { const t = prompt('Lim inn lenken du fikk fra vennen din:'); if (!t) return; const d = leggTilVenn(t); logg(d ? `${d.navn} er lagt til som venn.` : 'Fant ingen leir i den lenken.'); meny(); }, { id: 'leggtilvenn' }));
    for (const v of V) hode.append(e('div', { klasse: 'oppdrag' }, e('b', {}, v.d.navn), e('small', {}, `${v.d.bygg.length} bygg`), knapp('Vis i kartet', () => { kam.x = v.d.x; kam.y = v.d.y; kam.m = Math.min(kam.m, 1); skitten = true; }), knapp('Fjern', () => { V = V.filter(q => q !== v); skrivV(); skitten = true; meny(); })));
  });

  // ================= START OG TAKT =================
  function start() { const s = S(); if (!s || !s.leir) return; leirId = Math.round(s.leir.x) + ',' + Math.round(s.leir.y); ekte = 0;
    T = les('riksbrudd-trussel') || { bølge: 0, aktiv: 0 }; const avbrutt = T.aktiv; T.aktiv = 0; T.borteFra = null;
    // (balansen 18. nov) siden ble lastet på nytt midt i et angrep: røverlagene lagres ikke, og før forsvant de mens bølgenummeret
    // økte. Nå begynner den samme bølgen på nytt om 20 spillminutter / ett minutt spilling (Claudes forslag).
    // (runde 5) røverlagene er lagret (spill/trussel-lagring.js): angrepet fortsetter der det var. Mangler lagringen, som før.
    if (avbrutt && window.TrusselLagringSpill && TrusselLagringSpill.tilbake(avbrutt) > 0) { T.aktiv = avbrutt; T.bølge = Math.max(T.bølge, avbrutt); T.nesteSpill = T.nesteEkte = Infinity; }
    else if (avbrutt) { T.bølge = avbrutt - 1; T.nesteSpill = tid + 20; T.nesteEkte = 60; if (auto()) logg('Røverne som angrep leiren, har samlet seg igjen – de kommer tilbake om litt.'); }
    else { T.nesteSpill = tid + (T.bølge ? Trussel.vent(T.bølge + 1).spill / 2 : Trussel.BALANSE.først.spill); T.nesteEkte = (T.bølge ? Trussel.vent(T.bølge + 1).ekte / 2 : Trussel.BALANSE.først.ekte) * 60; }
    M = les('riksbrudd-marked') || Marked.ny(); M.spilldag = Math.floor(tid / 1440); M.ekte = 0; if (auto()) settPriser();
    O = les('riksbrudd-oppdrag') || { nr: 0, liste: [], gjort: 0 }; if (O.nesteEkte !== undefined) O.nesteEkte = Math.min(O.nesteEkte, Oppdrag.TAKT.ventEkte[1]); for (const o of O.liste) if (o.type === 'post' && o.tatt && !ENHETER.some(e => e.post === o.id)) { for (let i = 0; i < o.fiender; i++) { const e = nyttLag(`Røverpost ${o.id}`, o.x + i * 40, o.y + i * 25, 'rød'); e.post = o.id; ENHETER.push(e); } }
    H = les('riksbrudd-hendelser') || { sist: null, åpen: null }; H.nesteSpill = tid + 8 * 60; H.nesteEkte = 9 * 60; lesV(); vennFraAdressen(); klar = true;
    // (19. des, gjennomspilling: rett etter en omlasting sa budbærerkortet «neste bølge om ca. 12 timer» mens morgenmøtet hadde sagt 3 timer)
    // den lagrede tida for neste bølge (spill/trussel-lagring.js) hentes straks – før ble den hentet i første simuleringssteg, og mens
    // et kort holdt spillet på pause, gjaldt tida som nettopp var satt på nytt over
    if (window.TrusselLagringSpill && TrusselLagringSpill.hentNeste) { try { TrusselLagringSpill.hentNeste(); } catch (e) { /* som før: i første steg */ } }
    visHendelse(); fyllOppdrag(); }
  window.addEventListener('riksbrudd-spill', () => setTimeout(start, 0));
  Takt.intervall(() => { if (performance.now() > varselTil) varselEl.classList.remove('på'); if (!klar || !S() || !S().leir) return; if (tempo > 0 && !document.hidden) ekte++;
    const g = deg(); skytKnapp.classList.toggle('på', !!g && VW < 900 && !(window.KjorSpill && KjorSpill.fører()));
    if (tempo > 0) { utSteg(); angrepSteg(); markedSteg(); oppdragSteg(); hendelseSteg(); kampSteg(); faltSteg(); }
    // (11. des, kritikken: morgenmøtet sa «Røverne drar ut mot leiren nå – varselet kommer straks» hele tida kortet sto oppe) en bølge som
    // er forfalt i spilltid, settes ut også mens spillet står på pause for et kort – da sier møtet at de angriper
    else if (T && !T.aktiv && Number.isFinite(T.nesteSpill) && tid >= T.nesteSpill) angrepSteg(); }, 1000);
  Object.assign(api, { venner: () => V.map(v => v.d), minStilling, start, angrep, ta, fullfør, skyt, lad, hendelse, velg, leggTilVenn, minLenke, settPriser, varsel, knapt, hyller: () => (M ? Marked.hyller(M) : null), markedNå: () => { M.spilldag = -1; const t = api.test; api.test = true; markedSteg(); api.test = t; }, fyllOppdrag,
    T: () => T, M: () => M, O: () => O, K: () => K, H: () => H, V: () => V, klar: () => klar, kampSteg, oppdragSteg, angrepSteg, leiSteg, trekkUt, utSteg });
  api.FØRSTE = FØRSTE;
  window.SpilletSpill = api;
})();
