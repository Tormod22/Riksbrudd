/* S6 – flere enheter: regler uten DOM (Node: require('./enheter'); nettleser: globalThis.Enheter).
 * Stridsvogn (kanon og maskingevær mot lag), rakettartilleri (salve mot et punkt langt unna), radar (ser det som beveger seg på
 * åpen mark) og drone (flyr over fjellet og ser alt innen sikten til batteriet er tomt). Kjøretøyene kjører på vegnettet som
 * de andre (spill/kjoretoy.js). Alle tall er spillverdier (Claudes forslag), ikke fasit. Tid i spillsekunder, avstand i meter.
 */
(function (rot) {
  'use strict';
  const REGLER = {
    stridsvogn: { rekkevidde: 2000, sikt: 1200, kanon: [2, .30], mg: [10, .06], mgRekkevidde: 1000 },   // [skudd per kamprunde, grunnsjanse]
    artilleri: { rekkevidde: 30000, minimum: 2000, ladetid: 3600, flytid: 60, spredning: [80, 300], radius: 150, sjanse: .5 },   // spredning: [observert, blind]
    radar: { rekkevidde: 15000, oppstart: 600 },   // ser bevegelse på åpen mark når den har stått i ro i 10 min
    drone: { fart: 120, levetid: 7200, sikt: 2500, pris: 10 },   // km/t, sekunder, meter, tonn olje
    drivstoff: { stridsvogn: { tank: 1.2, km: 450 }, rakettartilleri: { tank: .4, km: 600 }, radar: { tank: .3, km: 700 } },
    pris: { stridsvogn: 80, rakettartilleri: 90, radar: 50 }, byggetid: { stridsvogn: 4 * 3600, rakettartilleri: 4 * 3600, radar: 2 * 3600 },
    navn: { stridsvogn: 'Stridsvogn', rakettartilleri: 'Rakettartilleri', radar: 'Radarbil' },
    skade: { lastebil: .12, speiderbil: .08, stridsvogn: .01, rakettartilleri: .12, radar: .12 },   // skade per treff fra håndvåpen (1 = ødelagt)
    artilleriSkade: .6,   // skade per treff fra en salve (stridsvogn: en tiendedel)
    // ROLLER (18. nov, Claudes forslag): stridsvogna er til for å knekke stillinger og kjøretøy – kanonen bryr seg ikke om
    // skyttergraver og stillinger (dekkFaktor opphever vernet), river en stilling den treffer (stillingSjanse per treff) og
    // skyter på fiendens kjøretøy når ingen lag er i sikte (kjøretøy: [skudd, grunnsjanse]). Rakettartilleriet river stillinger
    // innen stillingRadius fra nedslaget og er farlig for kjøretøy, men kan ikke skyte nær seg selv.
    roller: { stridsvogn: { dekkFaktor: 1.8, stillingSjanse: .5, kjøretøy: [2, .35], tekst: 'mot stillinger og kjøretøy' },
      rakettartilleri: { stillingRadius: 100, tekst: 'mot stillinger og kolonner langt unna' } },
    // EGEN SIKT (19. nov, Claudes forslag): kanonen skyter bare på mål vogna selv ser (siktfeltet fra tårnet, øyne 3 m oppe, sikt-radien
    // over), eller som et eget lag innen nabo meter fra vogna ser. Det vaktene, kameraene, dronene og radaren melder, kan vogna kjøre mot,
    // men ikke skyte på (meldt = treffaktor for et mål som bare er meldt: 0 = ingen skudd). Siktfeltet regnes på nytt når vogna har flyttet
    // seg flytt meter; har den flyttet seg mer enn gammel meter siden sist, brukes den gamle regelen (sirkel, ikke inn i skog) til det nye er klart.
    // Et lag inne i skogen ser vogna bare innen skog meter. minnes: spillminutter mellom hver melding om et mål vogna ikke ser.
    // kjørMot: meldte fiender innen så mange meter gir knappen «Kjør mot …» i panelet.
    egenSikt: { øyne: 3, nabo: 150, meldt: 0, flytt: 40, gammel: 200, minnes: 30, skog: 150, kjørMot: 6000 },
    styrke: { stridsvogn: 30, speiderbil: 3, lastebil: 1, rakettartilleri: 1, radar: 1 },   // hvor farlig kjøretøyet er for et lag (AI-en)
  };
  // Kjøretøytypene for spill/kjoretoy.js (legges inn i Kjoretoy.TYPER av visningen eller testen).
  const KJORETOY = {
    stridsvogn: { navn: 'Stridsvogn', flertall: 'stridsvogner', maks: 60, lengde: 7.7, bredde: 3.6, avstand: 50, faktor: [1, 1, 1, 1, 1.1, 1.1] },
    rakettartilleri: { navn: 'Rakettartilleri', flertall: 'rakettartilleri', maks: 70, lengde: 10, bredde: 2.6, avstand: 60, faktor: [1, 1, 1.1, 1.3, 1.6, 1.6] },
    radar: { navn: 'Radarbil', flertall: 'radarbiler', maks: 70, lengde: 9, bredde: 2.5, avstand: 60, faktor: [1, 1, 1.1, 1.3, 1.6, 1.6] },
  };

  // Stridsvogn mot et lag: treff i én kamprunde. f: { målISkog, skytterPåMarsj }.
  function kanonrunde(avstand, f, rng) {
    const R = REGLER.stridsvogn; if (avstand > R.rekkevidde) return 0;
    let treff = 0;
    const skyt = ([n, p0], maks) => { if (avstand > maks) return; let p = p0 * (1 - avstand / maks);
      if (f.målISkog) p *= .5; if (f.skytterPåMarsj) p *= .5; for (let i = 0; i < n; i++) if (rng() < p) treff++; };
    skyt(R.kanon, R.rekkevidde); skyt(R.mg, R.mgRekkevidde);
    return treff;
  }

  // Kan stridsvogna skyte på målet? selv: vogna ser det selv; nabo: et eget lag rett ved vogna ser det; meldt: noen andre har meldt
  // det (vakter, kameraer, droner, radar). Gir treffaktoren (1 = full ild, REGLER.egenSikt.meldt for et mål som bare er meldt).
  function kanonFaktor(selv, nabo, meldt) { return selv || nabo ? 1 : meldt ? REGLER.egenSikt.meldt : 0; }
  // Nærmeste mål innen rekkevidden som vogna kan skyte på. mål: [{ x, y, ... }]; faktor(b) = kanonFaktor for b. Gir { mål, avstand, faktor } eller null.
  function velgKanonmål(k, mål, faktor, rekkevidde = REGLER.stridsvogn.rekkevidde) {
    let best = null, bd = rekkevidde, bf = 0;
    for (const b of mål) { const d = Math.hypot(b.x - k.x, b.y - k.y); if (d >= bd) continue; const f = faktor(b); if (!(f > 0)) continue; best = b; bd = d; bf = f; }
    return best ? { mål: best, avstand: bd, faktor: bf } : null;
  }
  // Treff ganget med en faktor under 1: hvert treff står med sannsynlighet f.
  function tynn(treff, f, rng) { if (f >= 1) return treff; let t = 0; for (let i = 0; i < treff; i++) if (rng() < f) t++; return t; }

  // Stridsvogn mot et kjøretøy: treff i én kamprunde (bare kanonen).
  function kanonMotKj(avstand, f, rng) {
    const R = REGLER.stridsvogn, [n, p0] = REGLER.roller.stridsvogn.kjøretøy; if (avstand > R.rekkevidde) return 0;
    let p = p0 * (1 - avstand / R.rekkevidde), treff = 0; if (f && f.skytterPåMarsj) p *= .5; if (f && f.målPåMarsj) p *= .7;
    for (let i = 0; i < n; i++) if (rng() < p) treff++; return treff;
  }
  // Stillinger som rives: av kanonen (treff på et lag som står i stillingen) eller av en salve (innen stillingRadius).
  // stillinger: [{ x, y }]. Gir indeksene som skal bort (høyeste først).
  function rivStillinger(stillinger, x, y, radius, sjanse, rng) {
    const ut = []; for (let i = (stillinger || []).length - 1; i >= 0; i--) { const q = stillinger[i]; if (Math.hypot(q.x - x, q.y - y) <= radius && rng() < sjanse) ut.push(i); } return ut;
  }
  // Artilleri: ett batteri (kjøretøy) med ladetid. Gir { feil } når det ikke kan skyte, ellers en salve { x, y, igjen } underveis.
  function avfyr(kj, mål, observert, rng) {
    const R = REGLER.artilleri, d = Math.hypot(mål[0] - kj.x, mål[1] - kj.y);
    if (kj.sti) return { feil: 'Rakettartilleriet må stå i ro for å skyte.' };
    if ((kj.lader || 0) > 0) return { feil: `Lader om: ${Math.ceil(kj.lader / 60)} min igjen.` };
    if (d > R.rekkevidde) return { feil: `For langt: ${(d / 1000).toFixed(1).replace('.', ',')} km (høyst ${String(R.rekkevidde / 1000).replace('.', ',')} km).` };
    if (d < R.minimum) return { feil: `For nær: minst ${R.minimum / 1000} km.` };
    const s = R.spredning[observert ? 0 : 1], v = rng() * 2 * Math.PI, r = s * Math.sqrt(-2 * Math.log(1 - rng() * .999)) * .6;
    kj.lader = R.ladetid;
    return { salve: { x: mål[0] + Math.cos(v) * r, y: mål[1] + Math.sin(v) * r, mål, igjen: R.flytid, fra: kj.navn, observert } };
  }
  // Nedslaget: treff per lag (begge sider) etter avstanden fra nedslaget til laget. lag: [{ x, y, menn, her? }]. Gir [[lag, treff]].
  // Kjøretøy i nedslaget: 3 sjanser per kjøretøy i kolonnen innen radien. Gir [[kjøretøy, treff]].
  function nedslagKj(salve, kjøretøy, rng) {
    const R = REGLER.artilleri, ut = [];
    for (const k of kjøretøy) { const d = Math.hypot(k.x - salve.x, k.y - salve.y); if (d > R.radius) continue;
      let t = 0; for (let i = 0; i < 3 * k.antall; i++) if (rng() < R.sjanse * (1 - d / R.radius) * .5) t++; ut.push([k, t]); }
    return ut;
  }
  function nedslag(salve, lag, rng) {
    const R = REGLER.artilleri, ut = [];
    for (const s of lag) {
      const d = Math.hypot(s.x - salve.x, s.y - salve.y); if (d > R.radius) continue;
      let p = R.sjanse * (1 - d / R.radius); if (s.her && s.her.k === 1) p *= .7; if (s.nedgravd) p *= .4;
      let treff = 0; for (const m of s.menn) if (m.hp > 0 && rng() < p) treff++;
      ut.push([s, treff]);
    }
    return ut;
  }
  function lad(kj, sek) { if (kj.lader > 0) kj.lader = Math.max(0, kj.lader - sek); }

  // Radar: har stått i ro i «oppstart» sekunder, og målet beveger seg på åpen mark (ikke i skog) innenfor rekkevidden.
  function radarSer(r, e) {
    const R = REGLER.radar;
    return !r.sti && (r.iRo || 0) >= R.oppstart && !!e.sti && !(e.her && e.her.k === 1) && Math.hypot(e.x - r.x, e.y - r.y) <= R.rekkevidde;
  }
  function radarSteg(r, sek) { r.iRo = r.sti ? 0 : (r.iRo || 0) + sek; }

  // Drone: flyr rett til målet og sirkler der til batteriet er tomt.
  function nyDrone({ navn, x, y, mål }) { return { navn, x, y, mål: mål.slice(), igjen: REGLER.drone.levetid, retning: 0, fase: 'flyr' }; }
  function droneSteg(d, sek) {
    const R = REGLER.drone, v = R.fart / 3.6 * sek; d.igjen -= sek;
    if (d.igjen <= 0) { d.fase = 'tom'; return 'tom'; }
    const dx = d.mål[0] - d.x, dy = d.mål[1] - d.y, l = Math.hypot(dx, dy);
    if (l > v) { d.x += dx / l * v; d.y += dy / l * v; d.retning = Math.atan2(dy, dx); d.fase = 'flyr'; return 'flyr'; }
    d.x = d.mål[0]; d.y = d.mål[1]; const kom = d.fase === 'flyr'; d.fase = 'over målet'; return kom ? 'framme' : 'over målet';
  }
  const droneSer = (d, X, Y) => d.fase !== 'tom' && Math.hypot(X - d.x, Y - d.y) <= REGLER.drone.sikt;

  // Skade på en kolonne: treffene deles på kjøretøyene; når skaden når 1, er ett kjøretøy ødelagt (antall går ned).
  // Gir { ødelagt: antall kjøretøy som ble ødelagt nå, borte: hele kolonnen er borte }.
  function skad(kj, treff, artilleri = false) {
    const per = artilleri ? REGLER.artilleriSkade * (kj.type === 'stridsvogn' ? .1 : 1) : (REGLER.skade[kj.type] || .1);
    kj.skade = (kj.skade || 0) + treff * per / Math.sqrt(kj.antall); let ødelagt = 0;
    while (kj.skade >= 1 && kj.antall > 0) { kj.skade -= 1; kj.antall--; ødelagt++; }
    if (kj.antall <= 0) kj.skade = 0;
    return { ødelagt, borte: kj.antall <= 0 };
  }
  const api = { REGLER, KJORETOY, skad, kanonrunde, kanonMotKj, kanonFaktor, velgKanonmål, tynn, rivStillinger, avfyr, nedslag, nedslagKj, lad, radarSer, radarSteg, nyDrone, droneSteg, droneSer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else rot.Enheter = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
