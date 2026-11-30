// Test av protokoll v2 i tjener/riksbrudd-tjener.js (eget selskap i en felles verden, docs/plan-flerspiller.md kapittel 9.3).
// Starter tjeneren som barneprosess og kobler til tre (og fire) spillere med Node sin innebygde WebSocket (ingen npm-pakker).
// Kjør: node pipeline/fliser/test_tjener_v2.js   (krever Node 22)
'use strict';

const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');

const ROT = path.join(__dirname, '..', '..');
const SKRIPT = path.join(ROT, 'tjener', 'riksbrudd-tjener.js');
// Klokka går 600 ganger fortere i testen: 1× = 10 spillminutter i sekundet, krigsvarselet (30 min) tar 3 s
const FAKTOR = 600;
const prosesser = [];
let mappe;
let antall = 0;

function ledigPort() {
  return new Promise((ok, feil) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); });
    s.on('error', feil);
  });
}

function startTjener(port, skript) {
  return new Promise((ok, feil) => {
    const p = spawn(process.execPath, [skript || SKRIPT, '--port', String(port), '--mappe', mappe, '--klokkefaktor', String(FAKTOR)], { stdio: ['ignore', 'pipe', 'pipe'] });
    prosesser.push(p);
    let ut = '';
    const t = setTimeout(() => feil(new Error('tjeneren startet ikke: ' + ut)), 5000);
    p.stdout.on('data', (d) => { ut += d; if (/kjører på port/.test(ut)) { clearTimeout(t); ok(p); } });
    p.stderr.on('data', (d) => { ut += d; process.stderr.write('[tjener] ' + d); });
    p.on('exit', (k) => { p.ferdig = true; p.kode = k; clearTimeout(t); if (!/kjører på port/.test(ut)) feil(new Error('tjeneren stoppet: ' + ut)); });
  });
}
function stoppTjener(p) {
  return new Promise((ok) => { if (p.ferdig) return ok(); p.on('exit', () => ok()); p.kill('SIGINT'); });
}
const vent = (ms) => new Promise((r) => setTimeout(r, ms));

class Klient {
  constructor(url, navn) {
    this.navn = navn;
    this.meldinger = [];
    this.alle = [];
    this.ventere = [];
    this.lukket = false;
    this.ws = new WebSocket(url);
    this.åpen = new Promise((ok, feil) => { this.ws.onopen = ok; this.ws.onerror = () => feil(new Error('kunne ikke koble til')); });
    this.ws.onmessage = (e) => { const m = JSON.parse(e.data); m.kl = Date.now(); this.meldinger.push(m); this.alle.push(m); this.sjekk(); };
    this.ws.onclose = () => { this.lukket = true; this.sjekk(); };
  }
  sjekk() {
    for (const v of this.ventere.slice()) {
      const i = this.meldinger.findIndex(v.pred);
      if (i >= 0) { const m = this.meldinger.splice(i, 1)[0]; this.ventere.splice(this.ventere.indexOf(v), 1); clearTimeout(v.t); v.ok(m); }
    }
  }
  vent(pred, hva, ms = 3000) {
    if (typeof pred === 'string') { const t = pred; pred = (m) => m.t === t; }
    return new Promise((ok, feil) => {
      const v = { pred, ok, t: setTimeout(() => feil(new Error(this.navn + ' ventet forgjeves på ' + hva + '; har ' + JSON.stringify(this.meldinger.map((m) => m.t)).slice(0, 300))), ms) };
      this.ventere.push(v);
      this.sjekk();
    });
  }
  // ingen melding som passer, i ms millisekunder (ser også på dem som alt har kommet)
  async ingen(pred, hva, ms = 400) {
    if (typeof pred === 'string') { const t = pred; pred = (m) => m.t === t; }
    await vent(ms);
    const m = this.meldinger.find(pred);
    if (m) throw new Error(this.navn + ' fikk uventet ' + hva + ': ' + JSON.stringify(m).slice(0, 200));
  }
  tøm() { this.meldinger.length = 0; }
  send(o) { this.ws.send(JSON.stringify(o)); }
  lukk() {
    return new Promise((ok) => { if (this.lukket) return ok(); const før = this.ws.onclose; this.ws.onclose = () => { før(); ok(); }; this.ws.close(); });
  }
}

function påstå(b, tekst) { antall++; if (!b) throw new Error('feilet: ' + tekst); }

async function inn(url, navn, hei) {
  const k = new Klient(url, navn);
  await k.åpen;
  k.send(Object.assign({ t: 'hei', v: 2, modus: 'eget', navn, selskap: { navn: navn + ' AS', farge: '#a05030' } }, hei));
  const vel = await k.vent((m) => m.t === 'velkommen' || m.t === 'feil', 'velkommen til ' + navn);
  if (vel.t === 'feil') throw new Error(navn + ' fikk feil: ' + vel.tekst);
  k.vel = vel; k.id = vel.id; k.token = vel.token;
  return k;
}

const lagUtsnitt = (x, y, leir, ekstra) => Object.assign({ t: 'utsnitt', lag: [{ nid: 'l1', navn: '1. lag', x, y, mål: [x + 500, y], menn: 6, hp: 6 }],
  kjøretøy: [{ nid: 'k1', type: 'lastebil', x: x + 10, y, mål: null }], leir }, ekstra || {});
const leirVed = (x, y) => ({ x, y, bygg: [{ id: 'b1', type: 'brakke', x: x + 5, y: y + 5, ret: 0, nivå: 1, hp: 1 }] });

async function main() {
  if (typeof WebSocket !== 'function') throw new Error('Node mangler global WebSocket (krever Node 22)');
  mappe = fs.mkdtempSync(path.join(os.tmpdir(), 'riksbrudd-v2-'));
  const port = await ledigPort();
  let tjener = await startTjener(port);
  const url = 'ws://127.0.0.1:' + port;

  // ---- tre spillere med hvert sitt selskap ----
  const A = await inn(url, 'Kari');
  påstå(/^[A-Z2-9]{6}$/.test(A.vel.kode) && A.vel.v === 2 && A.vel.modus === 'eget' && A.vel.vert === A.id && A.token.length >= 20, 'ny verden: kode, vert og token');
  påstå(A.vel.verden && A.vel.verden.spillere.length === 1 && A.vel.verden.klokke.tempo === 1 && A.vel.verden.diplomati.par && Array.isArray(A.vel.verden.handel), 'velkommen har hele verden');
  const kode = A.vel.kode;
  const B = await inn(url, 'Ola', { kode: kode.toLowerCase() });
  const C = await inn(url, 'Per', { kode });
  påstå(B.id !== A.id && C.id !== B.id && B.vel.vert === A.id && B.vel.kode === kode, 'tre spillere, ulike id-er, samme vert');
  const sp = await A.vent((m) => m.t === 'spillere' && m.spillere.length === 3 && m.spillere.every((p) => p.på), 'spillerlista med tre');
  const pB = sp.spillere.find((p) => p.id === B.id);
  påstå(pB.navn === 'Ola' && pB.selskap === 'Ola AS' && pB.farge === '#a05030' && pB.leir === null && pB.sist > 0, 'spillerlista: navn, selskap, farge, leir, sist');

  // «Hjelp til i leiren» kan ikke bli med i en verden for eget selskap (og omvendt)
  const gammel = new Klient(url, 'gammel'); await gammel.åpen;
  gammel.send({ t: 'hei', rolle: 'gjest', kode, navn: 'Gjest' });
  påstå(/eget selskap/.test((await gammel.vent('feil', 'feil for gammel gjest')).tekst), 'gammel gjest avvises i eget-verden');
  const ukjent = new Klient(url, 'ukjent'); await ukjent.åpen;
  ukjent.send({ t: 'hei', v: 2, modus: 'eget', kode: 'QQQQQQ', navn: 'X' });
  påstå(/Fant ingen verden/.test((await ukjent.vent('feil', 'feil for ukjent kode')).tekst), 'ukjent kode avvises');

  // ---- utsnitt videresendes ----
  A.send(lagUtsnitt(196400, 6898900, leirVed(196400, 6898900)));
  const uB = await B.vent((m) => m.t === 'utsnitt' && m.fra === A.id, 'utsnitt fra Kari');
  await C.vent((m) => m.t === 'utsnitt' && m.fra === A.id, 'utsnitt fra Kari hos Per');
  påstå(uB.på === true && uB.lag[0].nid === 'l1' && uB.lag[0].mål[0] === 196900 && uB.kjøretøy[0].type === 'lastebil' && uB.leir.bygg[0].type === 'brakke', 'utsnittet kom fram med lag, kjøretøy og leir');
  await A.ingen((m) => m.t === 'utsnitt', 'eget utsnitt tilbake', 200);
  const spLeir = await B.vent((m) => m.t === 'spillere' && m.spillere.some((p) => p.id === A.id && p.leir && p.leir.x === 196400), 'leiren i spillerlista');
  påstå(spLeir, 'spillerlista viser leiren');
  // høyst 2 per sekund: fem på rad gir to straks, og det siste kommer etter litt
  B.tøm(); await vent(1100);
  for (let i = 0; i < 5; i++) A.send(lagUtsnitt(196400 + i, 6898900, leirVed(196400, 6898900)));
  await vent(500);
  const straks = B.meldinger.filter((m) => m.t === 'utsnitt' && m.fra === A.id);
  påstå(straks.length === 2, 'høyst 2 utsnitt i sekundet (fikk ' + straks.length + ')');
  const siste = await B.vent((m) => m.t === 'utsnitt' && m.fra === A.id && m.lag[0].x === 196404, 'siste utsnitt etter ventetid', 2500);
  påstå(siste.kl - straks[0].kl >= 950, 'det siste kom etter ventetiden');
  // ugyldig utsnitt avvises
  A.send({ t: 'utsnitt', lag: [{ nid: 'x', x: 'nord', y: 1 }] });
  påstå((await A.vent((m) => m.t === 'feil' && m.om === 'utsnitt', 'feil for ugyldig utsnitt', 2500)).tekst.length > 5, 'ugyldig utsnitt gir feil');
  // leir for nær en annen (1 km) avvises, 5 km er lov
  await vent(1100);
  B.send(lagUtsnitt(197400, 6898900, leirVed(197400, 6898900)));
  påstå(/2000 m/.test((await B.vent((m) => m.t === 'feil' && m.om === 'leir', 'feil for leir for nær')).tekst), 'leir 1 km fra en annen avvises');
  const uNær = await A.vent((m) => m.t === 'utsnitt' && m.fra === B.id, 'Olas utsnitt uten leir');
  påstå(uNær.leir === null && uNær.lag.length === 1, 'utsnittet går videre, men uten leiren');
  await vent(1100);
  B.send(lagUtsnitt(201400, 6898900, leirVed(201400, 6898900)));
  påstå((await A.vent((m) => m.t === 'utsnitt' && m.fra === B.id, 'Olas utsnitt med leir')).leir.x === 201400, 'leir 5 km unna er lov');
  C.send(lagUtsnitt(190000, 6890000, leirVed(190000, 6890000)));
  await A.vent((m) => m.t === 'utsnitt' && m.fra === C.id, 'Pers utsnitt');

  // ---- gjenoppkobling med token gir samme id; utsnittet blir liggende ----
  await C.lukk();
  await A.vent((m) => m.t === 'spillere' && m.spillere.some((p) => p.id === C.id && !p.på), 'Per borte');
  const D = await inn(url, 'Liv', { kode });
  påstå(D.vel.verden.utsnitt[C.id] && D.vel.verden.utsnitt[C.id].på === false && D.vel.verden.utsnitt[A.id].på === true && !D.vel.verden.utsnitt[D.id], 'ny spiller får de andres siste utsnitt (Per borte)');
  const C2 = await inn(url, 'Per', { kode, token: C.token });
  påstå(C2.id === C.id && C2.token === C.token, 'token gir samme id');
  await A.vent((m) => m.t === 'spillere' && m.spillere.length === 4 && m.spillere.every((p) => p.på), 'fire pålogget');
  // et ukjent token gir en ny spiller (den femte); den sjette får ikke plass
  const feilToken = await inn(url, 'Per', { kode, token: 'feil-token' });
  påstå(feilToken.id !== C.id && feilToken.token !== 'feil-token', 'ukjent token gir ny spiller med nytt token');
  const sjette = await inn(url, 'Nr6', { kode }).catch((e) => e);
  påstå(sjette instanceof Error && /full/.test(sjette.message), 'høyst 5 spillere i verden');
  await feilToken.lukk();
  // samme token to ganger: det gamle vinduet kobles fra
  const C3 = await inn(url, 'Per', { kode, token: C.token });
  påstå(C3.id === C.id && /annet sted/.test((await C2.vent('feil', 'feil til gammelt vindu')).tekst), 'samme spiller i nytt vindu kobler fra det gamle');
  await vent(200);
  const Cn = C3;

  // ---- fart ved avstemning ----
  const venteKl = (k, pred, hva) => k.vent((m) => m.t === 'klokke' && pred(m), hva, 4000);
  A.send({ t: 'fart', tempo: 600 });
  påstå((await A.vent((m) => m.t === 'feil' && m.om === 'fart', 'feil for 600×')).tekst.length > 0, '600× er ikke lov');
  A.send({ t: 'fart', tempo: 10 });
  const kf = await venteKl(B, (m) => m.forslag && m.forslag.tempo === 10, 'forslag 10×');
  påstå(kf.tempo === 1 && kf.forslag.av === A.id && kf.forslag.ja.join() === A.id && kf.forslag.frist > Date.now() + 50000, 'forslaget: tempo, av, ja og frist');
  B.send({ t: 'stemme', ja: true });
  påstå((await venteKl(A, (m) => m.forslag && m.forslag.ja.length === 2, 'to ja')).tempo === 1, 'to av fire ja: fortsatt 1×');
  Cn.send({ t: 'stemme', ja: true });
  D.send({ t: 'stemme', ja: true });
  const k10 = await venteKl(A, (m) => m.tempo === 10 && !m.forslag, '10×');
  A.tøm();
  const k10b = await A.vent((m) => m.t === 'klokke' && m.tempo === 10, 'klokke ved 10× (hvert 5. s)', 6500);
  const fart = (k10b.tid - k10.tid) / ((k10b.kl - k10.kl) / 60000) / FAKTOR;
  påstå(fart > 7 && fart < 13, 'klokka går 10 ganger sanntid (målt ' + fart.toFixed(1) + ')');
  // nei gir 1×
  B.send({ t: 'fart', tempo: 60 });
  await venteKl(Cn, (m) => m.forslag && m.forslag.tempo === 60, 'forslag 60×');
  Cn.send({ t: 'stemme', ja: false });
  påstå((await venteKl(A, (m) => m.tempo === 1 && !m.forslag, 'nei -> 1×')).tempo === 1, 'nei gir 1×');
  // alle ja, så kommer en ny spiller inn: 1×
  A.send({ t: 'fart', tempo: 60 });
  await venteKl(D, (m) => m.forslag && m.forslag.tempo === 60, 'forslag 60× hos Liv');
  for (const k of [B, Cn, D]) k.send({ t: 'stemme', ja: true });
  await venteKl(A, (m) => m.tempo === 60, '60×');
  await D.lukk();
  await A.vent((m) => m.t === 'spillere' && m.spillere.filter((p) => p.på).length === 3, 'Liv gikk');
  A.tøm();
  påstå((await A.vent((m) => m.t === 'klokke', 'klokke etter at Liv gikk', 6000)).tempo === 60, 'går én av flere, beholdes farten');
  const D2 = await inn(url, 'Liv', { kode, token: D.token });
  påstå(D2.vel.verden.klokke.tempo === 1, 'ny/tilbake-kommet spiller: farten er 1× i velkommen');
  påstå((await venteKl(A, (m) => m.tempo === 1, '1× når Liv kom tilbake')).tempo === 1, 'de andre får 1× når noen kommer inn');
  // klokka sendes av seg selv hvert 5. sekund
  A.tøm();
  const t0 = Date.now(); await A.vent('klokke', 'klokke av seg selv', 6500);
  påstå(Date.now() - t0 <= 6500, 'klokke hvert 5. sekund');

  // ---- diplomati: krig etter varsel, skade bare ved krig og pålogget ----
  A.send({ t: 'diplomati', med: B.id, vil: 'krig' });
  const dk = await B.vent((m) => m.t === 'diplomati' && m.hendelse && m.hendelse.hva === 'krig erklært', 'krig erklært');
  const nøkkel = [A.id, B.id].sort().join('|');
  const tKrig = dk.par[nøkkel].krigFra;
  påstå(Number.isFinite(tKrig) && dk.par[nøkkel].forhold === 'fred' && dk.hendelse.av === A.id && dk.hendelse.med === B.id, 'krigsvarsel: krigFra satt, fortsatt fred');
  await Cn.vent((m) => m.t === 'diplomati', 'diplomati til alle');
  // under varselet slippes ikke skade gjennom
  A.send({ t: 'skade', til: B.id, mål: { lag: 'l1' }, treff: 2, fra: 'l1' });
  påstå(/ikke i krig/.test((await A.vent((m) => m.t === 'feil' && m.om === 'skade', 'feil for skade i fred')).tekst), 'skade under varselet: avsenderen får feil');
  await B.ingen('skade', 'skade under varselet', 300);
  const krig = await B.vent((m) => m.t === 'diplomati' && m.par[nøkkel].forhold === 'krig', 'krigen begynner', 6000);
  påstå(krig.hendelse && krig.hendelse.hva === 'krig begynt' && krig.par[nøkkel].siden === tKrig, 'krigen begynner etter 30 spillminutter');
  A.send({ t: 'skade', til: B.id, mål: { lag: 'l1' }, treff: 2, fra: 'l7' });
  const sk = await B.vent('skade', 'skade i krig');
  påstå(sk.fra === A.id && sk.til === B.id && sk.mål.lag === 'l1' && sk.treff === 2 && sk.fraLag === 'l7', 'skade i krig kommer fram til målet');
  B.send({ t: 'skade', til: A.id, mål: { bygg: 'b1' }, treff: 1, fra: 'l1' });
  påstå((await A.vent('skade', 'skade tilbake')).mål.bygg === 'b1', 'begge veier i krig (bygg)');
  await Cn.ingen('skade', 'skade til tredjemann', 200);
  // Per er ikke i krig med Ola
  Cn.send({ t: 'skade', til: B.id, mål: { lag: 'l1' }, treff: 1 });
  await B.ingen('skade', 'skade fra Per (fred)', 400);
  // Ola går: skade til en som er borte slippes ikke
  const Btoken = B.token;
  await B.lukk();
  await A.vent((m) => m.t === 'spillere' && m.spillere.some((p) => p.id === B.id && !p.på), 'Ola borte');
  A.tøm();
  A.send({ t: 'skade', til: B.id, mål: { lag: 'l1' }, treff: 3 });
  påstå(/ikke pålogget/.test((await A.vent((m) => m.t === 'feil' && m.om === 'skade', 'feil for skade til borte', 6000)).tekst), 'skade til en som er borte slippes ikke');
  const B2 = await inn(url, 'Ola', { kode, token: Btoken });
  påstå(B2.id === B.id && B2.vel.verden.diplomati.par[nøkkel].forhold === 'krig', 'Ola tilbake med samme id, fortsatt krig');
  await B2.ingen('skade', 'gammel skade etter gjenkomst', 300);
  // allianse krever ja fra begge
  A.send({ t: 'diplomati', med: Cn.id, vil: 'allianse' });
  const n2 = [A.id, Cn.id].sort().join('|');
  const fa = await Cn.vent((m) => m.t === 'diplomati' && m.par[n2] && m.par[n2].forslag, 'allianseforslag');
  påstå(fa.par[n2].forhold === 'fred' && fa.par[n2].forslag.av === A.id && fa.par[n2].forslag.vil === 'allianse', 'allianse: først et forslag');
  A.send({ t: 'diplomati', med: Cn.id, vil: 'allianse' });
  påstå(/alt foreslått/.test((await A.vent((m) => m.t === 'feil' && m.om === 'diplomati', 'feil for dobbelt forslag')).tekst), 'samme forslag to ganger gir feil');
  Cn.send({ t: 'diplomati', med: A.id, vil: 'allianse' });
  påstå((await A.vent((m) => m.t === 'diplomati' && m.par[n2].forhold === 'allianse', 'allianse')).hendelse.hva === 'allianse', 'allianse når begge sier ja');
  A.send({ t: 'diplomati', med: B.id, vil: 'allianse' });
  påstå(/krig/.test((await A.vent((m) => m.t === 'feil' && m.om === 'diplomati', 'feil for allianse i krig')).tekst), 'ikke allianse med en du er i krig med');

  // ---- handel ----
  A.send({ t: 'handel-tilbud', til: B.id, gir: { penger: 250000, varer: { diesel: 400 } }, ber: { varer: { stål: 3 } }, tekst: 'Til brua' });
  const hl = await B2.vent((m) => m.t === 'handel' && m.liste.length === 1, 'handelsliste hos Ola');
  const h = hl.liste[0];
  påstå(h.fra === A.id && h.til === B.id && h.status === 'tilbud' && h.gir.penger === 250000 && h.gir.varer.diesel === 400 && h.ber.varer.stål === 3 && h.tekst === 'Til brua', 'tilbudet i lista til mottakeren');
  await A.vent((m) => m.t === 'handel' && m.liste.length === 1, 'handelsliste hos Kari');
  await Cn.ingen('handel', 'handel til tredjemann', 200);
  A.send({ t: 'handel-svar', id: h.id, ja: true });
  await B2.ingen('handel-utfør', 'utfør når avsenderen sier ja', 300);
  B2.send({ t: 'handel-svar', id: h.id, ja: true });
  const uA = await A.vent('handel-utfør', 'utfør til Kari'), uB2 = await B2.vent('handel-utfør', 'utfør til Ola');
  påstå(uA.id === h.id && uB2.id === h.id && uA.fra === A.id && uA.til === B.id && uA.gir.penger === 250000 && uA.ber.varer.stål === 3, 'handel-utfør til begge');
  await Cn.ingen('handel-utfør', 'utfør til tredjemann', 200);
  A.send({ t: 'handel-ferdig', id: h.id });
  påstå((await B2.vent((m) => m.t === 'handel' && m.liste[0].status === 'godtatt' && m.liste[0].ferdig.length === 1, 'én ferdig')), 'én side ferdig');
  B2.send({ t: 'handel-ferdig', id: h.id });
  påstå((await A.vent((m) => m.t === 'handel' && m.liste[0].status === 'ferdig', 'handelen ferdig')), 'begge ferdig: status ferdig');
  B2.send({ t: 'handel-svar', id: h.id, ja: true });
  påstå(/avgjort/.test((await B2.vent((m) => m.t === 'feil' && m.om === 'handel', 'feil for svar to ganger')).tekst), 'en avgjort handel kan ikke godtas igjen');
  // nei, trukket, ugyldig og til en som er borte
  Cn.send({ t: 'handel-tilbud', til: A.id, gir: { penger: 10 }, ber: {} });
  const h2 = (await A.vent((m) => m.t === 'handel' && m.liste.some((x) => x.fra === Cn.id), 'tilbud fra Per')).liste.find((x) => x.fra === Cn.id);
  A.send({ t: 'handel-svar', id: h2.id, ja: false });
  påstå((await Cn.vent((m) => m.t === 'handel' && m.liste.some((x) => x.id === h2.id && x.status === 'avslått'), 'avslått')), 'nei gir avslått');
  Cn.send({ t: 'handel-tilbud', til: A.id, gir: {}, ber: {} });
  påstå(/tomt/.test((await Cn.vent((m) => m.t === 'feil' && m.om === 'handel', 'feil for tomt tilbud')).tekst), 'tomt tilbud avvises');
  await D2.lukk();
  Cn.send({ t: 'handel-tilbud', til: D.id, gir: { penger: 5 } });
  påstå(/ikke pålogget/.test((await Cn.vent((m) => m.t === 'feil' && m.om === 'handel', 'feil for handel med borte')).tekst), 'ikke handel med en som er borte');
  // en godtatt handel som ikke er ferdig, sendes igjen når spilleren kommer tilbake
  Cn.send({ t: 'handel-tilbud', til: B.id, gir: { varer: { mat: 50 } }, ber: { penger: 900 } });
  const h3 = (await B2.vent((m) => m.t === 'handel' && m.liste.some((x) => x.fra === Cn.id), 'tilbud fra Per til Ola')).liste.find((x) => x.fra === Cn.id);
  B2.send({ t: 'handel-svar', id: h3.id, ja: true });
  await B2.vent((m) => m.t === 'handel-utfør' && m.id === h3.id, 'utfør h3');
  await B2.lukk();
  const B3 = await inn(url, 'Ola', { kode, token: Btoken });
  påstå((await B3.vent((m) => m.t === 'handel-utfør' && m.id === h3.id, 'utfør igjen etter gjenkomst')).ber.penger === 900, 'godtatt men ikke ferdig: utfør sendes igjen');

  // ---- melding ----
  A.send({ t: 'melding', tekst: 'Hei, naboer!' });
  const mB = await B3.vent('melding', 'melding');
  påstå(mB.fra === A.id && mB.navn === 'Kari' && mB.selskap === 'Kari AS' && mB.tekst === 'Hei, naboer!', 'melding til alle');
  A.send({ t: 'ping' });
  påstå(await A.vent('pong', 'pong'), 'ping/pong');

  // ---- lagring og innlesing etter omstart ----
  const før = (await A.vent('klokke', 'klokke før omstart', 6000)).tid;
  await stoppTjener(tjener);
  const fil = path.join(mappe, kode + '.json');
  const lagret = JSON.parse(fs.readFileSync(fil, 'utf8'));
  påstå(lagret.modus === 'eget' && lagret.v === 2 && lagret.spillere.length === 5 && lagret.spillere.every((p) => p.token && p.id) && lagret.klokke.tid >= før, 'verden lagret med spillere, token og klokke');
  påstå(lagret.diplomati.par[nøkkel].forhold === 'krig' && lagret.handel.length >= 3 && lagret.spillere.find((p) => p.id === A.id).utsnitt.leir.x === 196400, 'diplomati, handel og utsnitt lagret');
  påstå(fs.existsSync(path.join(mappe, kode + '.bak.json')), 'forrige utgave som .bak');
  tjener = await startTjener(port);
  const A2 = await inn(url, 'Kari', { kode, token: A.token });
  const w = A2.vel.verden;
  påstå(A2.id === A.id && A2.vel.vert === A.id, 'etter omstart: samme id med token');
  påstå(w.spillere.length === 5 && w.spillere.filter((p) => p.på).length === 1 && w.spillere.find((p) => p.id === B.id).leir.x === 201400, 'etter omstart: spillerlista med leirene');
  påstå(w.diplomati.par[nøkkel].forhold === 'krig' && w.diplomati.par[n2].forhold === 'allianse' && w.klokke.tid >= før && w.klokke.tempo === 1, 'etter omstart: diplomati og klokke');
  påstå(w.handel.some((x) => x.id === h.id && x.status === 'ferdig') && w.utsnitt[B.id] && w.utsnitt[B.id].på === false && w.utsnitt[B.id].leir.x === 201400, 'etter omstart: handel og utsnitt');
  const B4 = await inn(url, 'Ola', { kode, token: Btoken });
  påstå(B4.id === B.id, 'Ola får samme id etter omstart');
  A2.send({ t: 'skade', til: B.id, mål: { lag: 'l1' }, treff: 1 });
  påstå((await B4.vent('skade', 'skade etter omstart')).fra === A.id, 'krigen gjelder etter omstart');
  // den gamle måten fungerer ved siden av
  const vert = new Klient(url, 'vert'); await vert.åpen;
  vert.send({ t: 'hei', rolle: 'vert', navn: 'Gammel vert' });
  const gv = await vert.vent('velkommen', 'gammel velkommen');
  påstå(gv.rolle === 'vert' && /^[A-Z2-9]{6}$/.test(gv.kode) && gv.kode !== kode, '«Hjelp til i leiren» virker ved siden av');
  const v2iGammel = new Klient(url, 'v2iGammel'); await v2iGammel.åpen;
  v2iGammel.send({ t: 'hei', v: 2, modus: 'eget', kode: gv.kode, navn: 'X' });
  påstå(/Hjelp til/.test((await v2iGammel.vent('feil', 'feil for eget i gammel verden')).tekst), 'eget selskap avvises i en gammel verden');
  const st = await (await fetch('http://127.0.0.1:' + port + '/status')).json();
  påstå(st.verdener.some((v) => v.kode === kode && v.modus === 'eget' && v.spillere.length === 5), 'statussiden viser verden');
  await stoppTjener(tjener);

  // ---- zip-pakka: tjeneren finner reglene ved siden av seg ----
  const sj = spawnSync('python3', [path.join(ROT, 'pipeline', 'fliser', 'pakk_tjener.py'), '--sjekk'], { encoding: 'utf8' });
  påstå(sj.status === 0, 'zip-pakka er lik tjener/ og reglene: ' + sj.stdout.trim());
  const ut = fs.mkdtempSync(path.join(os.tmpdir(), 'riksbrudd-zip-'));
  const pk = spawnSync('python3', ['-c', 'import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', path.join(ROT, 'site', 'tjener', 'riksbrudd-tjener.zip'), ut], { encoding: 'utf8' });
  påstå(pk.status === 0 && fs.existsSync(path.join(ut, 'riksbrudd-tjener', 'flerspiller.js')), 'zip-pakka har flerspiller.js');
  const zport = await ledigPort();
  const zt = await startTjener(zport, path.join(ut, 'riksbrudd-tjener', 'riksbrudd-tjener.js'));
  const Z = await inn('ws://127.0.0.1:' + zport, 'Zip');
  påstå(Z.vel.modus === 'eget', 'tjeneren fra zip-pakka virker med eget selskap');
  await Z.lukk();
  await stoppTjener(zt);
  fs.rmSync(ut, { recursive: true, force: true });
}

main().then(() => {
  console.log('ok (' + antall + ' sjekker)');
  for (const p of prosesser) if (!p.ferdig) p.kill('SIGKILL');
  if (mappe) fs.rmSync(mappe, { recursive: true, force: true });
  process.exit(0);
}).catch((e) => {
  console.log('FEIL: ' + e.message);
  for (const p of prosesser) if (!p.ferdig) p.kill('SIGKILL');
  process.exit(1);
});
