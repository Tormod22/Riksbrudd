'use strict';
/* Riksbrudd – PANELENE SOM ÉN FAMILIE (18. nov, runde 2 av nattarbeidet «ui»). Åtte pakker la til egne paneler uten å se hverandre:
 * ulike rammer, skrifter og lukkeknapper, og de åpnet seg oppå hverandre. Denne fila (lastes sist blant panelene) gir:
 *  1. SAMME RAMME: mørk flate, gullkant, tittel i IM Fell English, samme lukkeknapp – for id-ene i NYE (de gamle har stilen fra spillhud.js).
 *  2. FASTE PLASSER: venstre (menyer), høyre (ark), midt (kort). Åpner du et panel, lukkes det som sto på samme plass – ved å trykke
 *     på panelets egen lukkeknapp, så eieren rydder selv. På telefon deler venstre og høyre plass (de dekker hverandre der).
 *     Dette skjer bare rett etter at SPILLEREN har trykket eller tastet (ekte hendelse siste 1,5 s) – eller når Paneler.test = true –
 *     så kontrollskriptet, som åpner panelene fra koden, får ha dem åpne samtidig som før.
 * Reglene øverst er uten DOM (Paneler.plass/viker – test_paneler.js). window.Paneler.
 */
(function (rot) {
  // RUNDE 4: lagpanelet (#panel) står også til venstre (nede) – målt: Leir, Folk og Samfunn lå oppå det (skript natt/ui4/paneler.js)
  // og gruppa av lag (#flytgruppe, nede til venstre på PC der lagpanelet står) – den lå under Leir-menyen og krigskartet
  // RUNDE 6 (kritikeren: «Leir og Folk åpnes til venstre, Tropper og Deg til høyre – uten system»). REGELEN NÅ: alt du åpner fra bunnmenyen
  // (Leir, Folk, Tropper, Krig, Deg – og Region, Verden og Sjø under «Mer») åpnes til VENSTRE, ett om gangen; det som hører til et panel
  // eller et lag (Stridsregler, Tiltak, Sekken fra Deg) og tegnforklaringen åpnes til HØYRE ved siden av; kort med valg står i midten.
  // (kritikerløkka r2) Selskapet står også til venstre (left:10px i selskap-visning.js): åpnes det mens Tropper (eller Leir, Folk …) står,
  // lukkes det andre – før lå de oppå hverandre på PC (Tropper lukket Selskapet, men ikke omvendt)
  const PLASS = { venstre: ['leirmeny', 'folkmeny', 'samfunnmeny', 'region', 'krig', 'panel', 'flytgruppe', 'karakterark', 'tropppanel', 'verdenpanel', 'sjopanel', 'selskap'], høyre: ['krigpanel', 'sekk', 'stridpanel', 'forklaring'], midt: ['personkort', 'evpanel'] };
  const plass = id => Object.keys(PLASS).find(p => PLASS[p].includes(id)) || null;
  // hvilke åpne paneler som må vike når «ny» åpnes (smal = telefon: venstre og høyre er samme plass)
  function viker(ny, åpne, smal) { const p = plass(ny); if (!p) return []; const samme = q => q === p || (smal && p !== 'midt' && q !== 'midt' && q !== null); return åpne.filter(id => id !== ny && samme(plass(id))); }
  const Paneler = { PLASS, plass, viker, test: false };
  if (typeof module !== 'undefined' && module.exports) { module.exports = Paneler; return; }
  rot.Paneler = Paneler;
  const $ = id => document.getElementById(id), ALLE = Object.values(PLASS).flat(), KORT = ['hendelse', 'formkort', 'samfunnkort', 'flytkort', 'krigkort'];
  const NYE = ['region', 'samfunnmeny', 'personkort', 'samfunnkort', 'krigpanel', 'verdenpanel', 'sjopanel', 'evpanel', 'flytkort', 'flytgruppe', 'marsjvalg', 'hendelse'], sel = (e, f = '') => NYE.map(id => `body #${id}${e}${f}`).join(', ');
  const css = document.createElement('style');
  css.textContent = `${sel('')}{ background:linear-gradient(180deg,#241c10 0,#17120a 150px); border:1px solid #8a7440; box-shadow:0 0 0 1px #0d0a06, inset 0 1px 0 rgba(255,230,160,.06), 0 12px 34px rgba(0,0,0,.65); border-radius:4px; color:var(--ink,#e7dcc3); scrollbar-width:thin; scrollbar-color:#5a4f38 transparent; }
${sel(' h2')}{ font-family:"IM Fell English",serif; font-weight:400; font-size:21px; letter-spacing:.03em; margin-top:0; padding-bottom:5px; border-bottom:1px solid #5a4a2a; }
${sel(' h3')}{ font-family:inherit; font-size:13px; letter-spacing:.07em; text-transform:uppercase; color:#c9b26a; font-weight:600; }
#personkort h3, #samfunnkort h3, #hendelse h3, #flytkort h3{ font-family:"IM Fell English",serif; font-size:19px; letter-spacing:.02em; text-transform:none; font-weight:400; color:#f0dc9a; }
${sel(' .lukk')}{ width:30px; height:30px; padding:0; line-height:1; font-size:17px; background:linear-gradient(180deg,#2a2215,#17120a); border:1px solid #5a4a2a; border-radius:3px; color:var(--ink,#e7dcc3); cursor:pointer; float:none; margin:0; }
${sel(' .lukk', ':hover')}{ border-color:#e8d48a; }
${sel(' button:not(.lukk)')}{ background:#241c10; border:1px solid #5a4a2a; color:var(--ink,#e7dcc3); border-radius:3px; font:inherit; } ${sel(' button:not(.lukk):not(:disabled)', ':hover')}{ border-color:#c9b26a; } ${sel(' button', ':disabled')}{ opacity:.45; }
body.spill #region, body.spill #samfunnmeny{ left:10px; top:calc(var(--topp,58px) + 6px); z-index:7; max-height:calc(100% - var(--topp,58px) - 76px); overflow-y:auto; }
body.spill #verdenpanel, body.spill #sjopanel, body.spill #krigpanel, body.spill #karakterark, body.spill #tropppanel, body.spill #sekk{ right:64px; left:auto; top:calc(var(--topp,58px) + 6px); z-index:11; max-height:calc(100% - var(--topp,58px) - 130px); overflow-y:auto; }
/* runde 6: panelene fra bunnmenyen til venstre (samme plass som Leir og Folk) */
body.spill #verdenpanel, body.spill #sjopanel, body.spill #karakterark, body.spill #tropppanel{ left:10px; right:auto; }
/* runde 6: Leir-menyen – fanene Bygg/Lager/Plan/Mål rulles aldri ut av syne: når de ekte fanene er rullet ut, står en kopi fast øverst */
#leirfaner2{ position:sticky; top:0; z-index:4; display:none; flex:none; height:40px; margin-bottom:-40px; background:#1b150d; border-bottom:1px solid #8a7440; box-shadow:0 4px 10px rgba(0,0,0,.5); }
#leirfaner2.på{ display:flex; } #leirfaner2 button{ flex:1; border:none; border-right:1px solid var(--rule,#4a4030); background:#1c1710; color:var(--ink-dim,#a69b82); font:inherit; font-size:14px; cursor:pointer; min-height:40px; }
#leirfaner2 button:last-child{ border-right:none; } #leirfaner2 button.på{ background:var(--panel,#1c170f); color:var(--ink,#e7dcc3); box-shadow:inset 0 -3px 0 #c9b26a; font-weight:600; }
/* runde 4: panelene til høyre står til venstre for zoomknappene (de lå over dem) og slutter over kommandolinja */
body.spill #stridpanel{ right:64px; max-height:calc(100% - var(--topp,58px) - 200px); }
body #region .lukk, body #krigpanel .lukk, body #verdenpanel .lukk, body #sjopanel .lukk, body #evpanel .lukk, body #personkort .lukk{ position:absolute; right:8px; top:8px; }
body #flytgruppe{ z-index:5; } body.kortoppe #personkort, body.kortoppe #evpanel{ display:none !important; }
body #personkort, body #evpanel{ z-index:14; } body #samfunnkort, body #hendelse, body #flytkort{ z-index:15; }
body.kort #region, body.kort #samfunnmeny, body.kort #verdenpanel, body.kort #sjopanel, body.kort #krigpanel{ left:calc(8px + env(safe-area-inset-left,0px)); right:calc(8px + env(safe-area-inset-right,0px)); top:calc(var(--topp,44px) + 4px); bottom:calc(6px + env(safe-area-inset-bottom,0px)); width:auto; max-width:none; max-height:none; overflow-y:auto; z-index:11; }
body.kort #personkort, body.kort #evpanel, body.kort #samfunnkort{ left:calc(8px + env(safe-area-inset-left,0px)); right:calc(8px + env(safe-area-inset-right,0px)); width:auto; max-width:none; max-height:calc(100% - var(--topp,44px) - 20px); overflow-y:auto; transform:none; }
/* når du går på telefon: kameravarselet står til venstre midt på (ikke oppå kompass, minikart, helse eller våpenruta) */
body.kort.minikart3d #kamvarsel{ top:calc(var(--topp,44px) + 176px); } body.kort.gaar #kamvarsel{ left:8px; right:auto; top:46%; width:min(240px, 60vw); }
body.spill #skala, body.spill #nordpil{ left:var(--venstrekant,12px); transition:left .15s, opacity .15s; } body.spill.skalavik #skala, body.spill.skalavik #nordpil{ opacity:0; }
body.spill.minivik #mini2d, body.spill.minivik #minikart{ visibility:hidden; } body.spill.kortflytt :is(#hendelse, #samfunnkort, #flytkort){ left:var(--kortmidt,50%); }
@keyframes panelinn2{ from{ opacity:0; } } #region.på, #samfunnmeny.på, #verdenpanel.på, #sjopanel.på, #krigpanel.på, #evpanel.på, #personkort.på, #samfunnkort.på{ animation:panelinn2 .18s ease-out; }
@media (prefers-reduced-motion:reduce){ #region.på, #samfunnmeny.på, #verdenpanel.på, #sjopanel.på, #krigpanel.på, #evpanel.på, #personkort.på, #samfunnkort.på{ animation:none; } }`;
  document.head.appendChild(css);
  // ---------- ett panel per plass ----------
  let sistEkte = 0; for (const t of ['pointerdown', 'keydown', 'click']) window.addEventListener(t, e => { if (e.isTrusted) sistEkte = performance.now(); }, true);
  const vises = id => { const e = $(id); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  function lukk(id) { const e = $(id); if (!e) return false;
    if (id === 'krig') { if (rot.StrategiSpill && StrategiSpill.erÅpen && StrategiSpill.erÅpen() && $('krigknapp')) { $('krigknapp').click(); return true; } return false; }
    if (id === 'leirmeny') { if ($('leirknapp')) { $('leirknapp').click(); return true; } return false; }
    if (id === 'flytgruppe') { if (rot.FlytSpill && FlytSpill.velg) { FlytSpill.velg([]); return true; } return false; }
    if (id === 'panel') { if (typeof rot.lukkPanel === 'function') { rot.lukkPanel(); return true; } return false; }
    if (id === 'stridpanel') { if (rot.StridSpill && StridSpill.lukk) { StridSpill.lukk(); return true; } e.classList.remove('på'); return true; }
    const b = e.querySelector('.lukk, button[aria-label^="Lukk"]'); if (b) { b.click(); return true; } return false; }
  let før = new Set();
  function sjekk() { const nå = new Set(ALLE.filter(vises)), nye = [...nå].filter(id => !før.has(id));
    if (nye.length && (Paneler.test === true || performance.now() - sistEkte < 1500)) { const smal = document.body.classList.contains('kort'), ny = nye[nye.length - 1];
      for (const id of viker(ny, [...nå], smal)) { if (lukk(id)) nå.delete(id); }
      // et panel på venstre plass dekker lagpanelet nede til venstre: det lukkes (som Leir og Folk alt gjør)
      if ((plass(ny) === 'venstre' || smal) && plass(ny) !== 'midt' && ny !== 'panel' && typeof rot.lukkPanel === 'function' && vises('panel')) rot.lukkPanel(); }
    // KORT MED VALG (hendelse, samfunnskort, spillformkort, flytkort, krigskort – køen i window.Kortkø sørger for ett om gangen):
    // mens et slikt kort står oppe, viker panelene i midten (personkort, «Lag noe»/tilflukt) og kommer tilbake når kortet er besvart
    const kort = KORT.some(vises); if (document.body.classList.contains('kortoppe') !== kort) document.body.classList.toggle('kortoppe', kort);
    // RUNDE 6 (kritikeren kjøpte Kontrollrom til 9 mill. i stedet for Vakttårn): Leir-menyen husket hvor langt du hadde rullet, så neste
    // klikk traff et annet bygg. Den starter nå alltid øverst (fanen er den du sist brukte), og toppen står fast med fanene synlige.
    if (nye.includes('leirmeny')) { const m = $('leirmeny'); if (m) m.scrollTop = 0; }
    faneKopi();
    før = new Set(ALLE.filter(vises)); vik(); }
  // RUNDE 4 (målt på PC 1400 × 820 og 1920 × 1080): et panel til venstre dekket målestokken og nordpila nede til venstre, og et panel
  // til høyre dekket oversikten (#mini2d) og minikartet i 3D nede til høyre. Målestokk og nordpil flyttes til høyre for panelet når det er
  // plass før kommandolinja (ellers viker de); oversikten og minikartet viker mens et panel står over dem. Gjelder bare PC (body.spill).
  const VIK = { luft: 12, skala: 118 };

  const rekt = e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null; };
  const møtes = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4;
  function vik() { const B = document.body, pc = B.classList.contains('spill'); let kant = 0, minivik = false;
    if (pc) { const H = window.innerHeight;
      for (const id of PLASS.venstre) { const e = $(id); if (!vises(id)) continue; const r = rekt(e); if (r && r.bottom > H - 140 && r.left < 60) kant = Math.max(kant, r.right); }
      // (synlighet måles uten visibility: den settes her selv)
      const mini = ['mini2d', 'minikart'].map($).filter(e => e && e.getClientRects().length).map(rekt).filter(Boolean);
      if (mini.length && (!navigator.webdriver || Paneler.test === true)) for (const id of PLASS.høyre) { const e = $(id); if (!vises(id)) continue; const r = rekt(e); if (r && mini.some(m => møtes(r, m))) minivik = true; } }
    let v = '', skjul = false; if (kant > 0) { const kr = vises('kommando') ? rekt($('kommando')) : null; if (!kr || kant + VIK.luft + VIK.skala < kr.left - 8) v = Math.round(kant + VIK.luft) + 'px'; else skjul = true; }
    // (playtest 10. des) panelets høyre kant for «Neste»-lappen (spill/selskap-visning.js), som flytter seg til høyre for panelet
    { const pk = kant > 0 ? Math.round(kant) + 'px' : ''; if (B.style.getPropertyValue('--panelkant') !== pk) { if (pk) B.style.setProperty('--panelkant', pk); else B.style.removeProperty('--panelkant'); } }
    if (B.style.getPropertyValue('--venstrekant') !== v) { if (v) B.style.setProperty('--venstrekant', v); else B.style.removeProperty('--venstrekant'); }
    if (B.classList.contains('skalavik') !== skjul) B.classList.toggle('skalavik', skjul); if (B.classList.contains('minivik') !== minivik) B.classList.toggle('minivik', minivik);
    // kortene i midten (hendelse, samfunnskort, stoppkortet) midt i det frie feltet mellom panelene til venstre og høyre når de får plass
    // der – på 1280–1400 px brede skjermer lå de ellers litt inn over panelet til høyre (målt). Får de ikke plass, står de midt på som før.
    let midt = ''; if (pc && (!navigator.webdriver || Paneler.test === true)) { const kort = ['hendelse', 'samfunnkort', 'flytkort'].filter(vises).map(id => rekt($(id))).filter(Boolean);
      if (kort.length) { let v = 0, h = window.innerWidth; const k0 = Math.min(...kort.map(r => r.top)), k1 = Math.max(...kort.map(r => r.bottom)), iHøyde = r => r && r.top < k1 && r.bottom > k0;
        for (const id of PLASS.venstre) if (vises(id)) { const r = rekt($(id)); if (iHøyde(r)) v = Math.max(v, r.right); }
        for (const id of PLASS.høyre) if (vises(id)) { const r = rekt($(id)); if (iHøyde(r)) h = Math.min(h, r.left); }
        const bredest = Math.max(...kort.map(r => r.width)); if ((v > 0 || h < window.innerWidth) && h - v - 2 * VIK.luft >= bredest) midt = Math.round((v + h) / 2) + 'px'; } }
    if (B.style.getPropertyValue('--kortmidt') !== midt) { if (midt) B.style.setProperty('--kortmidt', midt); else B.style.removeProperty('--kortmidt'); }
    if (B.classList.contains('kortflytt') !== !!midt) B.classList.toggle('kortflytt', !!midt); }
  // RUNDE 6: kopien av fanene i Leir-menyen (første barn i #leirmeny; Leir-menyen tømmer seg ved ny tegning, så den settes inn igjen her)
  let kopiSig = '';
  function faneKopi() { const m = $('leirmeny'); if (!m || !vises('leirmeny')) return; const f = m.querySelector(':scope > .hode .faner'); let k = $('leirfaner2'); if (!f) { if (k) k.classList.remove('på'); return; }
    if (!k) { k = document.createElement('div'); k.id = 'leirfaner2'; k.setAttribute('role', 'tablist'); k.setAttribute('aria-label', 'Fanene i Leir-menyen'); }
    if (m.firstChild !== k) { m.insertBefore(k, m.firstChild); kopiSig = ''; }
    const kn = [...f.querySelectorAll('button')], sig = kn.map(b => b.textContent + (b.classList.contains('på') ? '*' : '')).join('|');
    if (sig !== kopiSig) { kopiSig = sig; k.textContent = ''; for (const b of kn) { const c = document.createElement('button'); c.type = 'button'; c.textContent = b.textContent; if (b.dataset.ikon) c.dataset.ikon = b.dataset.ikon; c.classList.toggle('på', b.classList.contains('på'));
        c.onclick = () => { const id = b.getAttribute('data-fane-knapp'); if (id && rot.LeirSpill && LeirSpill.fane) LeirSpill.fane(id); else b.click(); }; k.appendChild(c); } }
    const ut = f.getBoundingClientRect().bottom < m.getBoundingClientRect().top + 4; if (k.classList.contains('på') !== ut) k.classList.toggle('på', ut); }
  m0: { const m = document.getElementById('leirmeny'); if (m) m.addEventListener('scroll', () => faneKopi(), { passive: true }); }
  // ---------- LESEPAUSE (kritikerløkka r3, Jonas: «spillet fortsetter med 600× mens husleting og menyer er åpne – klokka hoppet fra
  // 14:00 til 18:18 mens jeg leste funnet») ----------
  // Åpnes et panel du leser i mens det går fort (LESEPAUSE.fra og oppover, eller ⏭ spoler), settes farten ned til 1× til panelene er lukket;
  // da går den tilbake til farten du hadde (eller ⏭ spoler videre) – så sant du ikke har valgt en annen fart selv imens. Claudes forslag.
  // I testene (navigator.webdriver) som før, til Paneler.test = true.
  const LESEPAUSE = { fra: 600, paneler: ['funnpanel', 'selskap', 'krig', 'region', 'samfunnmeny', 'folkmeny', 'karakterark', 'verdenpanel', 'sjopanel', 'logghel', 'kommer', 'mkommer', 'flismerliste', 'lapppanel', 'degmeny', 'tropppanel', 'hjelp'] };
  Paneler.LESEPAUSE = LESEPAUSE;
  let lesePause = null;
  const fartKnapp = () => { const b = document.querySelector('[id^=sp].på'); return b ? b.id : null; };
  function lesepause() { if (navigator.webdriver && Paneler.test !== true) return; if (typeof tempo === 'undefined') return;
    const åpne = LESEPAUSE.paneler.filter(vises), spoler = !!(rot.FlytSpill && FlytSpill.spoler && FlytSpill.spoler());
    if (åpne.length && !lesePause && (tempo >= LESEPAUSE.fra || spoler)) { const fra = fartKnapp(), b = $('sp1'); if (!b) return;
      lesePause = { fra, spoler }; b.click(); lesePause.satt = tempo;
      if (rot.FlytSpill && FlytSpill.visKort) FlytSpill.visKort('Farten er satt ned til 1× mens du leser – den går opp igjen når du lukker.', false); }
    else if (!åpne.length && lesePause) { const p = lesePause; lesePause = null;
      // har du valgt en annen fart selv imens, står den
      if (tempo !== p.satt) return;
      if (p.spoler && rot.FlytSpill && FlytSpill.spol) FlytSpill.spol(); else if (p.fra && $(p.fra)) $(p.fra).click(); } }
  Paneler.lesepause = () => lesePause;
  Takt.intervall(lesepause, 250);
  Takt.intervall(sjekk, 120);
  Paneler.sjekk = sjekk; Paneler.åpne = () => ALLE.filter(vises); Paneler.lukk = lukk; Paneler.NYE = NYE; Paneler.vik = vik;
})(typeof globalThis !== 'undefined' ? globalThis : this);
