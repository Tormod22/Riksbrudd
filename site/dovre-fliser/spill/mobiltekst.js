'use strict';
/* Riksbrudd – KORTE MELDINGER OG KNAPPER PÅ TELEFON I 3D (28. nov, pakke «ut11-mobiltekst»).
 *  Problemet: på telefon (390 × 844 og liggende 844 × 390) satte hver fil sin egen plass for lappene og knappene i 3D (bottom 226 px,
 *  top --topp + 150 px …), så de la seg oppå hverandre: inne i et hus lå «3D går tregt» oppå hjelpeteksten, snikemåleren «Skjult –
 *  fiende 300 m unna» oppå «Gå ut», «Gå inn» oppå «Kjør bilen», varslene oppå loggen.
 *  ÉN FELLES REGEL (her, for alle):
 *   1. Hver lapp/knapp beholder plassen filen dens gir den («hjemmet»). Faste ting (statuslinja, kompasset, minikartet, styrespaken,
 *      Huk/Hopp, zoomknappene, bunnmenyen og det som tegnes rett i 3D-bildet, som snikemåleren) flyttes aldri.
 *   2. Det viktigste plasseres først: fiende og angrep (100) → knapper du skal trykke på (80) → kort som venter på svar (70) →
 *      hjelp om stedet du står (60) → brikker og varsler (40) → loggen og tekniske lapper (20).
 *   3. Ligger en lapp oppå noe som alt er plassert, flyttes den rett opp eller ned til nærmeste ledige plass (helst i sin egen retning:
 *      lapper i øvre halvdel nedover, i nedre halvdel oppover), innenfor skjermen. Står den utenfor skjermen, skyves den inn.
 *   4. Er det ingen ledig plass, venter lappen (den skjules) til det blir plass – den kommer tilbake av seg selv.
 *  Bare på telefon (body.kort) i 3D; på PC og i kartet er alt som før. Reglene (ordne) er uten DOM: pipeline/fliser/test_mobiltekst.js.
 *  Andre filer kan melde fra om ting de tegner rett i bildet: Mobiltekst.reserver(id, { l, t, r, b }) (gjelder til neste ramme), og
 *  legge til egne lapper: Mobiltekst.legg('#id', prioritet). window.Mobiltekst.
 */
(function (rot) {
  // Claudes forslag: luft mellom lappene (px), avstand til skjermkanten (px), og hvor lenge en reservert flate i 3D-bildet gjelder (ms)
  // og hvor langt (px) en lapp kan flyttes til siden
  const REGLER = { luft: 6, kant: 4, reservert: 2500, side: 80 };
  // Claudes forslag: prioritetene (høyest plasseres først og flyttes aldri for noe lavere)
  const PRI = { fiende: 100, knapp: 80, kort: 70, sted: 60, varsel: 40, logg: 20 };

  const over = (a, b, luft = 0) => a.l < b.r + luft && b.l < a.r + luft && a.t < b.b + luft && b.t < a.b + luft;
  const flytt = (r, dx, dy) => ({ l: r.l + dx, t: r.t + dy, r: r.r + dx, b: r.b + dy });

  // ordne(lapper, W, H, faste): lapper = [{ id, r: { l, t, r, b } (hjemmet), pri, retning?: 'ned' | 'opp' }], faste = [{ l, t, r, b }].
  // Gir { id: { dx, dy, vent } } – hvor mye hver lapp flyttes, eller vent = true når det ikke er plass.
  function ordne(lapper, W, H, faste = [], R = REGLER) {
    const ut = {}, lagt = faste.map(f => ({ l: f.l, t: f.t, r: f.r, b: f.b }));
    const rekke = lapper.map((p, i) => ({ ...p, i })).sort((a, b) => (b.pri - a.pri) || (a.i - b.i));
    for (const p of rekke) {
      const w = p.r.r - p.r.l, h = p.r.b - p.r.t;
      // inn på skjermen (bredere/høyere enn skjermen: venstre/øverst kant først)
      let dx = 0, dy0 = 0;
      if (p.r.r > W - R.kant) dx = W - R.kant - p.r.r; if (p.r.l + dx < R.kant) dx = R.kant - p.r.l;
      if (p.r.b > H - R.kant) dy0 = H - R.kant - p.r.b; if (p.r.t + dy0 < R.kant) dy0 = R.kant - p.r.t;
      const inne = q => q.t >= R.kant - .5 && q.b <= H - R.kant + .5 && w <= W && h <= H;
      const fri = q => inne(q) && !lagt.some(f => over(q, f, R.luft - .5));
      const hjem = flytt(p.r, dx, dy0);
      let valgt = fri(hjem) ? [dx, dy0] : null;
      if (valgt === null) {
        // kandidatene: rett under eller rett over hver ting som er lagt (og som står i samme kolonne), og litt til siden (høyst
        // R.side px) for ting som står på samme rad – det som flytter lappen kortest, vinner (sidelengs teller 1,5 ganger)
        const ned = (p.retning || ((p.r.t + p.r.b) / 2 < H / 2 ? 'ned' : 'opp')) === 'ned', xs = [dx], ys = [dy0, R.kant - p.r.t, H - R.kant - p.r.b];
        for (const f of lagt) {
          ys.push(f.b + R.luft - p.r.t, f.t - R.luft - p.r.b);
          if (hjem.t < f.b + R.luft && f.t < hjem.b + R.luft) for (const sx of [f.l - R.luft - p.r.r, f.r + R.luft - p.r.l]) if (Math.abs(sx - dx) <= R.side && p.r.l + sx >= R.kant && p.r.r + sx <= W - R.kant) xs.push(sx);
        }
        const kand = []; for (const x of xs) for (const y of ys) kand.push([x, y]);
        const kost = q => Math.abs(q[1] - dy0) + 1.5 * Math.abs(q[0] - dx);
        // nærmest først; like langt: i lappens egen retning
        kand.sort((a, b) => (kost(a) - kost(b)) || (ned ? b[1] - a[1] : a[1] - b[1]));
        for (const q of kand) if (fri(flytt(p.r, q[0], q[1]))) { valgt = q; break; }
      }
      if (valgt === null) { ut[p.id] = { dx: 0, dy: 0, vent: true }; continue; }
      ut[p.id] = { dx: Math.round(valgt[0]), dy: Math.round(valgt[1]), vent: false }; lagt.push(flytt(p.r, valgt[0], valgt[1]));
    }
    return ut;
  }
  // overlapp(rektangler): parene som ligger oppå hverandre (brukes av vakta)
  function overlapp(L, luft = 0) { const ut = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (over(L[i].r, L[j].r, luft)) ut.push([L[i].id, L[j].id]); return ut; }

  const api = { REGLER, PRI, ordne, overlapp, over };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  rot.Mobiltekst = api;
  if (typeof document === 'undefined') return;

  // ---------- visningen ----------
  // lappene og knappene som ordnes (velger → prioritet; en velger kan treffe flere, den første som treffer et element, gjelder).
  // Knappene i #inneknapper ordnes hver for seg (en hel kolonne fikk ofte ikke plass): «Gå inn/ut» først, så «Let gjennom huset».
  const LAPPER = [
    ['#alarm', PRI.fiende], ['#kamvarsel', PRI.fiende], ['#kamlapp', PRI.fiende],
    ['#dorknapp', PRI.knapp + 6], ['#kjorknapp', PRI.knapp + 2], ['#letknapp', PRI.knapp], ['#kamut', PRI.knapp], ['#inneknapper > *', PRI.knapp - 4],
    ['#gaakort', PRI.kort], ['#flytkort', PRI.kort], ['#nestelapp', PRI.kort],
    ['#innehint', PRI.sted], ['#innelapp', PRI.sted], ['#maalstripe', PRI.sted], ['#fartgrunn', PRI.sted],
    ['#varsler', PRI.varsel], ['#evrad', PRI.varsel], ['#evtoast', PRI.varsel],
    ['#logg', PRI.logg], ['#grafikkvarsel', PRI.logg]];
  // det som aldri flyttes: rammen rundt bildet, knappene du styrer med, og paneler du har åpnet (resultatet av letingen, valget før du går)
  const FASTE = ['.top', '#kompass', '#minikart', '#gangeknapper', '.ctl', '#mkom', '#byttvapen', '#skytknapp', '#siktknapp', '#lagkamknapp', '#granatknapp', '#nhud .boks',
    '#funnpanel', '#gaavalg', '#kortpause', '#hendelse', '#samfunnkort', '#morgenkort', '#sekk', '#degmeny', '#lagmeny', '#panel'];
  // (faste ting oppå faste ting) stående telefon i bilen: pedalene (Gå ut, Brems, Gass) er bredere enn Huk/Hopp og la seg over
  // fartsruta «Feltbil 0 km/t» – ruta blir smalere (teksten over tallet kortes av)
  { const st = document.createElement('style'); st.textContent = 'body.kort.smal.kjorbil:not(.tlfligg) #nhud .vapen{ width:70px; }'; document.head.appendChild(st); }
  const reservert = new Map();
  api.reserver = (id, r) => { if (r && isFinite(r.l) && isFinite(r.t)) reservert.set(id, { r, til: performance.now() + REGLER.reservert }); };
  api.legg = (velger, pri) => { if (!LAPPER.some(l => l[0] === velger)) LAPPER.push([velger, pri]); };
  api.LAPPER = LAPPER; api.FASTE = FASTE; api.på = true; api.tving = false; api.hullListe = [];
  api.hull = () => (aktiv() ? api.hullListe : []);

  const flyttet = new Map();
  const synlig = e => { if (!e || !e.isConnected || !e.getClientRects().length) return false; const s = getComputedStyle(e); return s.display !== 'none' && +s.opacity > 0.02; };
  const rekt = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  // hjemmet = der lappen står uten flyttingen herfra
  function hjem(e) { const f = flyttet.get(e), r = rekt(e); return f ? flytt(r, -f.dx, -f.dy) : r; }
  function sett(e, dx, dy, vent) { let f = flyttet.get(e); if (!f) { f = { dx: 0, dy: 0, vent: false, tr: e.style.translate, vis: e.style.visibility }; flyttet.set(e, f); }
    if (f.dx !== dx || f.dy !== dy) { e.style.translate = dx || dy ? `${dx}px ${dy}px` : f.tr; f.dx = dx; f.dy = dy; }
    if (f.vent !== vent) { e.style.visibility = vent ? 'hidden' : f.vis; f.vent = vent; e.classList.toggle('mtvent', vent); } }
  function tilbake(e) { const f = flyttet.get(e); if (!f) return; e.style.translate = f.tr; e.style.visibility = f.vis; e.classList.remove('mtvent'); flyttet.delete(e); }
  // (api.tving: vakta prøver regelen uten 3D)
  const aktiv = () => api.på && document.body.classList.contains('kort') && (api.tving || (typeof på3d !== 'undefined' && !!på3d)) && !document.body.classList.contains('foto');
  api.aktiv = aktiv;

  // (ut12-takt) delt i les (plassene: getBoundingClientRect/getComputedStyle) og skriv (flytt/skjul), så den felles takten kan
  // la alle jobbene lese før noen skriver – siden regnes da ut høyst én gang per takt
  function les() {
    if (!aktiv()) return null; const bort = [];
    const W = window.innerWidth, H = window.innerHeight, nå = performance.now(), faste = [], lapper = [], el = new Map();
    for (const v of FASTE) for (const e of document.querySelectorAll(v)) if (synlig(e) && getComputedStyle(e).visibility !== 'hidden') { const r = rekt(e); if (r.r - r.l > 2 && r.b - r.t > 2) faste.push(r); }
    // det gange.js tegner rett i bildet på smale skjermer: styrespaken (radius 55, startplass 90, VH − 120) og utholdenhetsmåleren
    if (typeof R3 !== 'undefined' && R3 && R3.fot && window.Gange && Gange.kropp) { const k = Gange.kropp();
      if (W < 900) faste.push({ l: 90 - 60, t: H - 120 - 60, r: 90 + 60, b: H - 120 + 60 });
      if (k && k.utholdenhet < .999) faste.push({ l: W / 2 - 62, t: H - (W < 900 ? 140 : 52) - 3, r: W / 2 + 62, b: H - (W < 900 ? 140 : 52) + 8 }); }
    for (const [id, q] of reservert) { if (q.til < nå) reservert.delete(id); else faste.push(q.r); }
    const sett1 = new Set();
    for (const [v, pri] of LAPPER) { let n = 0; for (const e of document.querySelectorAll(v)) { if (sett1.has(e)) continue; sett1.add(e); const id = e.id ? '#' + e.id : v + ':' + n++;
      // en lapp som skjules/vises av sin egen fil: synlig() ser bort fra visibility (den kan være skjult herfra fordi den venter)
      if (!synlig(e)) { bort.push(e); continue; }
      const f = flyttet.get(e); if (!f && getComputedStyle(e).visibility === 'hidden') continue;
      const r = hjem(e); if (r.r - r.l < 2 || r.b - r.t < 2) { bort.push(e); continue; }
      lapper.push({ id, r, pri }); el.set(id, e); } }
    return { svar: ordne(lapper, W, H, faste), el, lapper, faste, bort };
  }
  function skriv(d) {
    if (!d) { for (const e of [...flyttet.keys()]) tilbake(e); api.sist = null; api.hullListe = []; return; }
    const { svar, el, lapper, faste, bort } = d; for (const e of bort) tilbake(e);
    // (ut12-takt) står alt likt flere ganger på rad, går regelen hvert 300. ms i stedet for hvert 150. (se når() under)
    { const sig = window.innerWidth + 'x' + window.innerHeight + ':' + lapper.map(p => p.id + ':' + Math.round(p.r.l) + ',' + Math.round(p.r.t) + ':' + svar[p.id].dx + ',' + svar[p.id].dy + (svar[p.id].vent ? 'v' : '')).join('|') + '|' + faste.length;
      ro = sig === sistSig ? ro + 1 : 0; sistSig = sig; }
    for (const [v, e] of el) { const s = svar[v]; sett(e, s.dx, s.dy, s.vent); }
    // hullene i klippingen av navn/merker i 3D-bildet (narhud.js legger dem til UI_HULL3D): lappene her og det som er reservert
    api.hullListe = lapper.filter(p => !svar[p.id].vent).map(p => { const q = flytt(p.r, svar[p.id].dx, svar[p.id].dy); return [Math.round(q.l - 4), Math.round(q.t - 4), Math.round(q.r - q.l + 8), Math.round(q.b - q.t + 8)]; });
    api.sist = { lapper: lapper.map(p => ({ id: p.id, pri: p.pri, ...svar[p.id] })), faste: faste.length };
  }
  let ro = 0, sistSig = '', hopp = 0;
  const steg = () => skriv(les());
  api.steg = steg;
  // i den felles takten; bare når regelen gjelder (telefon i 3D) eller noe fortsatt er flyttet herfra (det settes tilbake)
  Takt.hver(150, { les: () => { try { return les(); } catch (e) { return null; } }, skriv: d => { try { skriv(d); } catch (e) { /* neste runde */ } } },
    { når: () => { if (!aktiv()) return flyttet.size > 0 || api.sist !== null || api.hullListe.length > 0; if (ro < 4) return true; return (++hopp & 1) === 0; }, navn: 'mobiltekst' });
  api.flyttet = () => [...flyttet].map(([e, f]) => ({ id: e.id || e.className, dx: f.dx, dy: f.dy, vent: f.vent }));
})(typeof globalThis !== 'undefined' ? globalThis : this);
