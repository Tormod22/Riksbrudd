#!/usr/bin/env node
// Riksbrudd-tjeneren: kjøres av verten på sin egen PC (se docs/plan-flerspiller.md kapittel 4).
// Bare Node sine innebygde moduler – ingen npm install. HTTP + WebSocket (RFC 6455, skrevet her).
// Bruk: node riksbrudd-tjener.js [--port 8787] [--mappe <dir>] [--tunnel]
'use strict';

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, spawnSync } = require('child_process');

// Reglene for eget selskap (spill/flerspiller.js) brukes både her og i nettleseren. I zip-pakka ligger fila ved siden av
// programmet; i repoet ligger den i site/dovre-fliser/spill/.
function lesRegler() {
  for (const fil of [path.join(__dirname, 'flerspiller.js'), path.join(__dirname, '..', 'site', 'dovre-fliser', 'spill', 'flerspiller.js')]) {
    if (fs.existsSync(fil)) return require(fil);
  }
  console.log('Fant ikke flerspiller.js (reglene). Den skal ligge i samme mappe som riksbrudd-tjener.js. Pakk ut hele zip-fila på nytt.');
  process.exit(1);
}
const FS = lesRegler();

// ---------- Innstillinger ----------

function argVerdi(navn) {
  const i = process.argv.indexOf(navn);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : null;
}
const PORT = parseInt(argVerdi('--port') || process.env.PORT || '8787', 10);
const MAPPE = path.resolve(argVerdi('--mappe') || path.join(__dirname, 'verdener'));
const MED_TUNNEL = process.argv.includes('--tunnel');
const SPILL_ADRESSE = 'https://riksbrudd.vercel.app/norge';

const MAKS_MELDING = 4 * 1024 * 1024;
const MAKS_SPILLERE = FS.REGLER.maksSpillere;
const LAGRE_HVERT_MS = 30 * 1000;
const PING_HVERT_MS = 20 * 1000;
const TIDSAVBRUDD_MS = 60 * 1000;
const KODETEGN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ID_TEGN = 'abcdefghijkmnpqrstuvwxyz23456789';
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

fs.mkdirSync(MAPPE, { recursive: true });

function tilfeldig(tegn, n) {
  const b = crypto.randomBytes(n);
  let s = '';
  for (let i = 0; i < n; i++) s += tegn[b[i] % tegn.length];
  return s;
}

// ---------- Verdener og lagring ----------

const verdener = new Map(); // kode -> verden

function filFor(kode) { return path.join(MAPPE, kode + '.json'); }
function gyldigKode(kode) { return typeof kode === 'string' && /^[A-Z0-9]{4,12}$/.test(kode); }
function normKode(kode) { return typeof kode === 'string' ? kode.trim().toUpperCase() : ''; }

function nyVerden(kode) {
  return { kode, vert: null, gjester: new Set(), tilstand: null, leir: null, endret: false, sistLagret: 0 };
}

// Leser en verden fra fila (dovent: først når en vert ber om koden).
function lesVerden(kode) {
  for (const fil of [filFor(kode), path.join(MAPPE, kode + '.bak.json')]) {
    try {
      const o = JSON.parse(fs.readFileSync(fil, 'utf8'));
      if (o && o.modus === 'eget') return egenFraFil(kode, o);
      const v = nyVerden(kode);
      if (o && o.data !== undefined) {
        v.tilstand = { data: o.data, tid: o.tid === undefined ? null : o.tid, lagretKl: o.lagretKl || new Date().toISOString() };
      }
      return v;
    } catch (e) { /* prøv neste */ }
  }
  return null;
}

function finnVerden(kode) {
  if (verdener.has(kode)) return verdener.get(kode);
  if (!gyldigKode(kode)) return null;
  const v = lesVerden(kode);
  if (v) verdener.set(kode, v);
  return v;
}

function lagre(v) {
  if (v.modus !== 'eget' && !v.tilstand) return;
  const fil = filFor(v.kode);
  const tmp = fil + '.' + process.pid + '.tmp';
  const innhold = v.modus === 'eget' ? JSON.stringify(egenTilFil(v))
    : JSON.stringify({ kode: v.kode, lagretKl: v.tilstand.lagretKl, tid: v.tilstand.tid, data: v.tilstand.data });
  try {
    fs.writeFileSync(tmp, innhold);
    if (fs.existsSync(fil)) fs.copyFileSync(fil, path.join(MAPPE, v.kode + '.bak.json'));
    fs.renameSync(tmp, fil);
    v.endret = false;
    v.sistLagret = Date.now();
  } catch (e) {
    console.log('Klarte ikke å lagre verden ' + v.kode + ': ' + e.message);
    try { fs.unlinkSync(tmp); } catch (e2) { /* ingenting */ }
  }
}

function lagreAlle() { for (const v of verdener.values()) if (v.endret) lagre(v); }

setInterval(() => {
  const nå = Date.now();
  for (const v of verdener.values()) if (v.endret && nå - v.sistLagret >= LAGRE_HVERT_MS) lagre(v);
}, 2000).unref();

function spillere(v) {
  if (v.modus === 'eget') return [...v.spillere.values()].map((p) => ({ id: p.id, navn: p.navn, rolle: p.k ? 'pålogget' : 'borte' }));
  const l = [];
  if (v.vert) l.push({ id: v.vert.id, navn: v.vert.navn, rolle: 'vert' });
  for (const g of v.gjester) l.push({ id: g.id, navn: g.navn, rolle: 'gjest' });
  return l;
}
function alle(v) { return (v.vert ? [v.vert] : []).concat([...v.gjester]); }
function tilAlle(v, o) { const t = JSON.stringify(o); for (const k of alle(v)) k.sendTekst(t); }
function tilGjester(v, o) { const t = JSON.stringify(o); for (const k of v.gjester) k.sendTekst(t); }

// ---------- WebSocket-forbindelse ----------

class Forbindelse {
  constructor(socket) {
    this.socket = socket;
    this.buf = Buffer.alloc(0);
    this.biter = null; // fragmenterte meldinger
    this.lukket = false;
    this.sistSvar = Date.now();
    this.verden = null;
    this.id = null; this.navn = ''; this.rolle = null;
    socket.setNoDelay(true);
    socket.on('data', (d) => this.data(d));
    socket.on('close', () => this.ferdig());
    socket.on('error', () => this.ferdig());
  }

  data(d) {
    this.sistSvar = Date.now();
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    while (!this.lukket) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = (b[0] & 0x80) !== 0;
      const op = b[0] & 0x0f;
      const maskert = (b[1] & 0x80) !== 0;
      let len = b[1] & 0x7f;
      let pos = 2;
      if (len === 126) {
        if (b.length < 4) return;
        len = b.readUInt16BE(2); pos = 4;
      } else if (len === 127) {
        if (b.length < 10) return;
        const hi = b.readUInt32BE(2);
        if (hi !== 0) return this.avbryt(1009);
        len = b.readUInt32BE(6); pos = 10;
      }
      if (len > MAKS_MELDING) return this.avbryt(1009);
      // Rammer fra klienten skal være maskert (RFC 6455 5.1).
      if (!maskert) return this.avbryt(1002);
      if (b.length < pos + 4 + len) return;
      const maske = b.subarray(pos, pos + 4);
      pos += 4;
      const innhold = Buffer.from(b.subarray(pos, pos + len));
      for (let i = 0; i < len; i++) innhold[i] ^= maske[i & 3];
      this.buf = b.subarray(pos + len);
      this.ramme(fin, op, innhold);
    }
  }

  ramme(fin, op, innhold) {
    if (op === 0x8) { this.send(0x8, innhold.subarray(0, 2)); this.lukk(); return; }
    if (op === 0x9) { this.send(0xA, innhold); return; }
    if (op === 0xA) return;
    if (op === 0x1 || op === 0x2) {
      if (fin) { if (op === 0x1) this.melding(innhold.toString('utf8')); return; }
      this.biter = { op, deler: [innhold], len: innhold.length };
      return;
    }
    if (op === 0x0 && this.biter) {
      this.biter.deler.push(innhold);
      this.biter.len += innhold.length;
      if (this.biter.len > MAKS_MELDING) return this.avbryt(1009);
      if (fin) {
        const hel = Buffer.concat(this.biter.deler);
        const tekst = this.biter.op === 0x1;
        this.biter = null;
        if (tekst) this.melding(hel.toString('utf8'));
      }
      return;
    }
    this.avbryt(1002);
  }

  send(op, innhold) {
    if (this.lukket || this.socket.destroyed) return;
    const len = innhold.length;
    let hode;
    if (len < 126) { hode = Buffer.alloc(2); hode[1] = len; }
    else if (len < 65536) { hode = Buffer.alloc(4); hode[1] = 126; hode.writeUInt16BE(len, 2); }
    else { hode = Buffer.alloc(10); hode[1] = 127; hode.writeUInt32BE(Math.floor(len / 4294967296), 2); hode.writeUInt32BE(len >>> 0, 6); }
    hode[0] = 0x80 | op;
    this.socket.write(Buffer.concat([hode, innhold]));
  }
  sendTekst(t) { this.send(0x1, Buffer.from(t, 'utf8')); }
  sendJSON(o) { this.sendTekst(JSON.stringify(o)); }

  avbryt(kode) {
    const b = Buffer.alloc(2); b.writeUInt16BE(kode, 0);
    this.send(0x8, b);
    this.lukk();
  }
  lukk() {
    if (this.lukket) return;
    this.socket.end();
    this.lukket = true;
    setTimeout(() => this.socket.destroy(), 1000).unref();
    this.ferdig();
  }
  feil(tekst, lukk) {
    this.sendJSON({ t: 'feil', tekst });
    if (lukk) { const b = Buffer.alloc(2); b.writeUInt16BE(1000, 0); this.send(0x8, b); this.lukk(); }
  }

  melding(tekst) {
    let m;
    try { m = JSON.parse(tekst); } catch (e) { return; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    try { håndter(this, m); } catch (e) { console.log('Feil i melding (' + m.t + '): ' + e.message); }
  }

  ferdig() {
    this.lukket = true;
    const v = this.verden;
    if (!v) return;
    if (v.modus === 'eget') { egenBorte(this); return; }
    this.verden = null;
    if (v.vert === this) {
      v.vert = null;
      if (v.endret) lagre(v);
      tilGjester(v, { t: 'vertBorte' });
      console.log('Verten (' + this.navn + ') forlot verden ' + v.kode + '.');
    } else {
      v.gjester.delete(this);
      console.log(this.navn + ' forlot verden ' + v.kode + '.');
    }
    tilAlle(v, { t: 'spillere', spillere: spillere(v) });
  }
}

const forbindelser = new Set();

setInterval(() => {
  const nå = Date.now();
  for (const k of forbindelser) {
    if (k.lukket) { forbindelser.delete(k); continue; }
    if (nå - k.sistSvar > TIDSAVBRUDD_MS) { k.socket.destroy(); k.ferdig(); forbindelser.delete(k); continue; }
    k.send(0x9, Buffer.alloc(0));
  }
}, PING_HVERT_MS).unref();

// ---------- Protokollen ----------

function håndter(k, m) {
  if (m.t === 'ping') { k.sendJSON({ t: 'pong' }); return; }
  if (!k.verden) {
    if (m.t === 'hei' && !k.rolle) { if (m.modus === 'eget') heiEget(k, m); else hei(k, m); }
    return;
  }
  if (k.rolle === 'eget') { håndterEget(k, m); return; }
  const v = k.verden;
  switch (m.t) {
    case 'tilstand':
      if (v.vert !== k) return;
      v.tilstand = { data: m.data, tid: m.tid === undefined ? null : m.tid, lagretKl: new Date().toISOString() };
      v.endret = true;
      tilGjester(v, { t: 'tilstand', data: m.data });
      return;
    case 'leir':
      // vertens leir (R18-D): gjestene viser den i Leir-menyen, Folk og Tropper. Sendes bare når noe er endret; den siste huskes
      // (bare i minnet) så en gjest som kommer inn, får den straks.
      if (v.vert !== k) return;
      v.leir = m.data;
      tilGjester(v, { t: 'leir', data: m.data });
      return;
    case 'kommando':
      if (v.vert === k) return;
      if (!v.vert) { k.feil('Verten er ikke tilkoblet.', false); return; }
      v.vert.sendJSON({ t: 'kommando', fra: k.id, navn: k.navn, k: m.k });
      return;
    case 'svar': {
      if (v.vert !== k) return;
      const til = m.til;
      const ut = Object.assign({}, m);
      delete ut.til;
      const tekst = JSON.stringify(ut);
      for (const g of v.gjester) if (til === '*' || g.id === til) g.sendTekst(tekst);
      return;
    }
    case 'melding': {
      if (typeof m.tekst !== 'string') return;
      const tekst = m.tekst.slice(0, 300);
      if (!tekst.trim()) return;
      tilAlle(v, { t: 'melding', fra: k.id, navn: k.navn, tekst });
      return;
    }
    default: return;
  }
}

function hei(k, m) {
  const rolle = m.rolle === 'vert' ? 'vert' : m.rolle === 'gjest' ? 'gjest' : null;
  if (!rolle) return;
  k.id = typeof m.id === 'string' && m.id.trim() ? m.id.trim().slice(0, 64) : tilfeldig(ID_TEGN, 8);
  k.navn = (typeof m.navn === 'string' && m.navn.trim() ? m.navn.trim() : 'Spiller').slice(0, 40);
  const kode = normKode(m.kode);
  let v;
  if (rolle === 'vert') {
    if (kode) {
      if (!gyldigKode(kode)) { k.feil('Ugyldig kode.', true); return; }
      v = finnVerden(kode);
      if (!v) { v = nyVerden(kode); verdener.set(kode, v); }
    } else {
      let ny;
      do { ny = tilfeldig(KODETEGN, 6); } while (verdener.has(ny) || fs.existsSync(filFor(ny)));
      v = nyVerden(ny);
      verdener.set(ny, v);
    }
    if (v.modus === 'eget') { k.feil('Verden ' + kode + ' er for eget selskap. Velg «Eget selskap» for å bli med.', true); return; }
    if (v.vert) { k.feil('Verden har alt en vert.', true); return; }
    if (v.gjester.size + 1 > MAKS_SPILLERE) { k.feil('Verden er full (5 spillere).', true); return; }
    v.vert = k;
  } else {
    v = kode ? verdener.get(kode) : null;
    if (v && v.modus === 'eget') { k.feil('Verden ' + kode + ' er for eget selskap. Velg «Eget selskap» for å bli med.', true); return; }
    if (!v || !v.vert) { k.feil('Fant ingen verden med koden ' + (kode || '(tom)') + ' (er verten på?)', true); return; }
    if (spillere(v).length >= MAKS_SPILLERE) { k.feil('Verden er full (5 spillere).', true); return; }
    v.gjester.add(k);
  }
  k.rolle = rolle;
  k.verden = v;
  let lagret = null;
  if (rolle === 'vert' && v.tilstand) {
    const borteSek = Math.max(0, (Date.now() - Date.parse(v.tilstand.lagretKl)) / 1000);
    lagret = { data: v.tilstand.data, tid: v.tilstand.tid, lagretKl: v.tilstand.lagretKl, borteSek };
  }
  k.sendJSON({ t: 'velkommen', id: k.id, kode: v.kode, rolle, spillere: spillere(v), lagret });
  if (rolle === 'gjest' && v.tilstand) k.sendJSON({ t: 'tilstand', data: v.tilstand.data });
  if (rolle === 'gjest' && v.leir) k.sendJSON({ t: 'leir', data: v.leir });
  if (rolle === 'vert') {
    if (v.gjester.size) tilGjester(v, { t: 'vertTilbake' });
    console.log('');
    console.log('Verden ' + v.kode + ' er åpen (vert: ' + k.navn + ').');
    console.log('  Kode: ' + v.kode);
    skrivInvitasjon(v.kode);
  } else {
    console.log(k.navn + ' koblet til verden ' + v.kode + '.');
  }
  tilAlle(v, { t: 'spillere', spillere: spillere(v) });
}

// ---------- Eget selskap i en felles verden (protokoll v2, docs/plan-flerspiller.md kapittel 9) ----------
// Hver spiller regner sin egen leir i sin egen nettleser. Tjeneren holder det felles: spillerlista (med token, så du får samme
// id når du kommer tilbake), den felles klokka og avstemningen om fart, diplomatiet, handelsboka, meldingene og siste utsnitt av
// hver spiller. Verden går videre (klokka) så lenge tjeneren går, også når ingen er pålogget.
// Valg (Claudes): når ingen er pålogget, går farten tilbake til 1×. Går én av flere, beholdes farten (de som er igjen, sa ja).
// Kommer noen inn (ny eller tilbake), går farten tilbake til 1× og et forslag strykes.

const STEMME_MS = FS.REGLER.stemmeFristS * 1000;
// Bare for testene: --klokkefaktor 600 lar klokka gå 600 ganger fortere enn sanntid (krigsvarselet tar da 3 s)
const KLOKKE_FAKTOR = Math.max(1, +(argVerdi('--klokkefaktor') || 1) || 1);
const KLOKKE_MS = FS.REGLER.klokkeHvertS * 1000;
// En leir som flytter seg mindre enn 50 m, regnes som den samme (ikke ny sjekk mot de andre) – Claudes forslag
const LEIR_SAMME_M = 50;
// Feil om utsnitt og skade sendes høyst hvert 5. sekund til samme spiller (ellers fylles loggen) – Claudes forslag
const FEIL_PAUSE_MS = 5000;

function nyEgenVerden(kode) {
  return { kode, modus: 'eget', vert: null, spillere: new Map(), klokke: { tid: 0, ms: Date.now(), tempo: 1, forslag: null },
    diplomati: { par: {} }, handel: [], nesteHandel: 1, endret: true, sistLagret: 0, sistKlokke: 0,
    // F2a (kap. 9.5): felles tettsteder { tettsted-id: spiller-id }, stillingen { spiller-id: tall }, verdensloggen og merkene til allierte
    tettsteder: {}, stilling: {}, logg: [], nesteLogg: 1, merker: [] };
}

function egenFraFil(kode, o) {
  const v = nyEgenVerden(kode);
  v.vert = typeof o.vert === 'string' ? o.vert : null;
  const tid = o.klokke && Number.isFinite(+o.klokke.tid) ? +o.klokke.tid : 0;
  // etter omstart er ingen pålogget: farten er 1×
  v.klokke = { tid, ms: Date.now(), tempo: 1, forslag: null };
  v.diplomati = o.diplomati && typeof o.diplomati.par === 'object' && o.diplomati.par ? { par: o.diplomati.par } : { par: {} };
  v.handel = Array.isArray(o.handel) ? o.handel : [];
  v.nesteHandel = Number.isFinite(+o.nesteHandel) ? +o.nesteHandel : v.handel.length + 1;
  for (const p of Array.isArray(o.spillere) ? o.spillere : []) {
    if (!p || typeof p.id !== 'string' || typeof p.token !== 'string') continue;
    v.spillere.set(p.id, { id: p.id, token: p.token, navn: p.navn || 'Spiller', selskap: p.selskap || { navn: '', farge: '' },
      leir: p.leir || null, sist: p.sist || 0, utsnitt: p.utsnitt || null, k: null, utsnittKl: [], ventUtsnitt: null, ventTimer: null, feilKl: {},
      settNr: Number.isFinite(+p.settNr) ? +p.settNr : 0, stillingKl: 0 });
  }
  // F2a: en fil fra F1 har ingen av disse – da er de tomme
  v.tettsteder = FS.rensTettsteder(o.tettsteder, (id) => v.spillere.has(id));
  v.stilling = {};
  if (o.stilling && typeof o.stilling === 'object') for (const [id, t] of Object.entries(o.stilling)) if (v.spillere.has(id) && t && typeof t === 'object') v.stilling[id] = Object.assign(FS.rensStilling(t), { tid: +t.tid || 0 });
  v.logg = Array.isArray(o.logg) ? o.logg.filter((h) => h && FS.LOGG_HVA.includes(h.hva) && Number.isFinite(+h.nr)).slice(-FS.REGLER.maksLogg) : [];
  v.nesteLogg = Math.max(Number.isFinite(+o.nesteLogg) ? +o.nesteLogg : 1, v.logg.length ? v.logg[v.logg.length - 1].nr + 1 : 1);
  v.endret = false;
  return v;
}

function egenTilFil(v) {
  return {
    kode: v.kode, modus: 'eget', v: 2, lagretKl: new Date().toISOString(), vert: v.vert,
    klokke: { tid: klokkeTid(v), tempo: v.klokke.tempo }, diplomati: v.diplomati, handel: v.handel, nesteHandel: v.nesteHandel,
    spillere: [...v.spillere.values()].map((p) => ({ id: p.id, token: p.token, navn: p.navn, selskap: p.selskap, leir: p.leir, sist: p.sist, utsnitt: p.utsnitt,
      settNr: p.k ? sisteLoggNr(v) : p.settNr || 0 })),
    tettsteder: v.tettsteder, stilling: v.stilling, logg: v.logg, nesteLogg: v.nesteLogg,
  };
}

// ----- klokka -----
function klokkeTid(v) { const k = v.klokke; return k.tid + (Date.now() - k.ms) / 60000 * k.tempo * KLOKKE_FAKTOR; }
function klokkeMelding(v) {
  const f = v.klokke.forslag;
  return { t: 'klokke', tid: Math.round(klokkeTid(v) * 1000) / 1000, tempo: v.klokke.tempo, forslag: f ? { tempo: f.tempo, av: f.av, ja: f.ja.slice(), frist: f.frist } : null };
}
function settTempo(v, tempo) {
  v.klokke.tid = klokkeTid(v); v.klokke.ms = Date.now();
  v.klokke.tempo = tempo; v.klokke.forslag = null; v.endret = true;
}
function sendKlokke(v) { v.sistKlokke = Date.now(); tilPålogget(v, klokkeMelding(v)); }
// Ser på forslaget: ja -> ny fart, nei -> 1×, venter -> ingenting. Gir true når noe ble endret.
function vurderForslag(v) {
  const f = v.klokke.forslag;
  if (!f) return false;
  const svar = FS.tellStemmer(f, pålogget(v), Date.now());
  if (svar === 'ja') { settTempo(v, f.tempo); return true; }
  if (svar === 'nei') {
    // utløpt frist: forslaget strykes, farten er som før
    v.klokke.forslag = null;
    return true;
  }
  return false;
}

// ----- spillerne -----
function pålogget(v) { return [...v.spillere.values()].filter((p) => p.k).map((p) => p.id); }
function spillerInfo(p) {
  const s = p.selskap || {};
  const o = { id: p.id, navn: p.navn, selskap: s.navn || '', farge: s.farge || '', på: !!p.k, leir: p.leir ? { x: p.leir.x, y: p.leir.y } : null, sist: p.sist || 0 };
  if (s.flagg) o.flagg = s.flagg;
  return o;
}
function spillerListe(v) { return [...v.spillere.values()].map(spillerInfo); }
function tilPålogget(v, o, unntatt) { const t = JSON.stringify(o); for (const p of v.spillere.values()) if (p.k && p.id !== unntatt) p.k.sendTekst(t); }
function tilSpiller(v, id, o) { const p = v.spillere.get(id); if (p && p.k) p.k.sendJSON(o); }
function sendSpillere(v) { tilPålogget(v, { t: 'spillere', spillere: spillerListe(v) }); }
function sendDiplomati(v, hendelse) { const o = { t: 'diplomati', par: v.diplomati.par }; if (hendelse) o.hendelse = hendelse; tilPålogget(v, o); }
function handelFor(v, id) { return v.handel.filter((h) => h.fra === id || h.til === id); }
function sendHandel(v, ider) { for (const id of new Set(ider)) tilSpiller(v, id, { t: 'handel', liste: handelFor(v, id) }); }
function utsnittFor(v, unntatt) {
  const ut = {};
  for (const p of v.spillere.values()) if (p.utsnitt && p.id !== unntatt) ut[p.id] = Object.assign({}, p.utsnitt, { på: !!p.k });
  return ut;
}
// Feil til én spiller, men samme feil (om + nøkkel) høyst hvert FEIL_PAUSE_MS
function feilPause(k, om, tekst, nøkkel) {
  const p = k.spiller; const nå = Date.now(), n = om + ':' + (nøkkel || '');
  if (p && p.feilKl[n] && nå - p.feilKl[n] < FEIL_PAUSE_MS) return;
  if (p) p.feilKl[n] = nå;
  k.sendJSON({ t: 'feil', tekst, om });
}
// ----- F2a: verdensloggen, tettstedene, stillingen (kap. 9.5) -----
function sisteLoggNr(v) { return v.logg.length ? v.logg[v.logg.length - 1].nr : v.nesteLogg - 1; }
function selskapNavn(v, id) { const p = v.spillere.get(id); return p ? (p.selskap && p.selskap.navn) || p.navn : null; }
// Skriver en hendelse i verdensloggen (med verdens tid og navnene slik de var) og sender den til alle som er pålogget
function loggFør(v, h) {
  const e = Object.assign({ tid: Math.round(klokkeTid(v) * 10) / 10, kl: Date.now() }, h);
  if (e.av != null) e.avN = selskapNavn(v, e.av) || undefined;
  if (e.med != null) e.medN = selskapNavn(v, e.med) || undefined;
  if (e.fra != null) e.fraN = selskapNavn(v, e.fra) || undefined;
  const ny = FS.loggFør(v.logg, e, v.nesteLogg);
  if (!ny) return null;
  v.nesteLogg = ny.nr + 1; v.endret = true;
  tilPålogget(v, { t: 'logg', ny: [ny] });
  return ny;
}
function sendTettsteder(v, hendelse) { const o = { t: 'tettsteder', eiere: v.tettsteder }; if (hendelse) o.hendelse = hendelse; tilPålogget(v, o); }
// Merkene til de allierte som fortsatt gjelder (og som denne spilleren får se)
function merkerFor(v, id) {
  const tid = klokkeTid(v);
  v.merker = v.merker.filter((m) => m.til > tid);
  return v.merker.filter((m) => m.fra === id || FS.forhold(v.diplomati, m.fra, id, tid) === 'allianse');
}

function rensSelskap(s, navn) {
  const o = s && typeof s === 'object' ? s : {};
  const ut = { navn: FS.rensNavn(o.navn || navn + 's selskap'), farge: /^#[0-9a-fA-F]{3,8}$/.test(String(o.farge || '')) ? String(o.farge) : '#8a9bb0' };
  if (o.flagg && typeof o.flagg === 'object') { try { if (JSON.stringify(o.flagg).length <= 2000) ut.flagg = o.flagg; } catch (e) { /* uten flagg */ } }
  return ut;
}

function heiEget(k, m) {
  const kode = normKode(m.kode);
  let v;
  if (kode) {
    if (!gyldigKode(kode)) { k.feil('Ugyldig kode.', true); return; }
    v = finnVerden(kode);
    if (!v) { k.feil('Fant ingen verden med koden ' + kode + '.', true); return; }
    if (v.modus !== 'eget') { k.feil('Verden ' + kode + ' er for «Hjelp til i en annens leir», ikke for eget selskap.', true); return; }
  } else {
    let ny;
    do { ny = tilfeldig(KODETEGN, 6); } while (verdener.has(ny) || fs.existsSync(filFor(ny)));
    v = nyEgenVerden(ny);
    verdener.set(ny, v);
  }
  const navn = FS.rensNavn(m.navn);
  let p = null, ny = false;
  if (typeof m.token === 'string' && m.token) for (const q of v.spillere.values()) if (q.token === m.token) p = q;
  if (p && p.k && p.k !== k) {
    // samme spiller fra et annet vindu: det gamle kobles fra
    const gammel = p.k; p.k = null; gammel.spiller = null; gammel.verden = null;
    gammel.feil('Du koblet til fra et annet sted.', true);
  }
  if (!p) {
    if (v.spillere.size >= FS.REGLER.maksSpillere) { k.feil('Verden er full (' + FS.REGLER.maksSpillere + ' spillere).', true); return; }
    let id;
    do { id = tilfeldig(ID_TEGN, 8); } while (v.spillere.has(id));
    p = { id, token: tilfeldig(ID_TEGN, 24), navn, selskap: null, leir: null, sist: 0, utsnitt: null, k: null, utsnittKl: [], ventUtsnitt: null, ventTimer: null, feilKl: {},
      settNr: null, stillingKl: 0 };
    v.spillere.set(id, p);
    ny = true;
    console.log(navn + ' er ny i verden ' + v.kode + '.');
  }
  p.navn = navn;
  p.selskap = rensSelskap(m.selskap, navn);
  p.k = k; p.sist = Date.now();
  if (!v.vert) v.vert = p.id;
  k.verden = v; k.rolle = 'eget'; k.id = p.id; k.navn = p.navn; k.spiller = p;
  v.endret = true;
  // noen kom inn: farten tilbake til 1× (de nye har ikke sagt ja)
  const fartEndret = v.klokke.tempo !== 1 || !!v.klokke.forslag;
  if (fartEndret) settTempo(v, 1);
  // F2a: «sidenSist» er nummeret på den siste hendelsen spilleren har sett (null første gang) – nettleseren viser det som er nyere
  const sidenSist = ny ? null : p.settNr || 0;
  k.sendJSON({ t: 'velkommen', v: 2, f2: 1, id: p.id, token: p.token, kode: v.kode, vert: v.vert, modus: 'eget',
    verden: { spillere: spillerListe(v), klokke: klokkeMelding(v), diplomati: { par: v.diplomati.par }, handel: handelFor(v, p.id), utsnitt: utsnittFor(v, p.id),
      tettsteder: v.tettsteder, stilling: v.stilling, logg: v.logg, sidenSist, merker: merkerFor(v, p.id) } });
  sendSpillere(v);
  if (ny) loggFør(v, { hva: 'inn', av: p.id });
  if (fartEndret) tilPålogget(v, klokkeMelding(v), p.id);
  // handler som er godtatt, men som denne spilleren ikke har sagt ferdig på: send «utfør» igjen (nettleseren kjenner igjen id-en)
  for (const h of v.handel) if (h.status === 'godtatt' && (h.fra === p.id || h.til === p.id) && !(h.ferdig || []).includes(p.id)) k.sendJSON(utførMelding(h));
  console.log(p.navn + ' (' + p.selskap.navn + ') er pålogget i verden ' + v.kode + '.');
}

function egenBorte(k) {
  const v = k.verden, p = k.spiller;
  k.verden = null; k.spiller = null;
  if (!v || !p || p.k !== k) return;
  p.k = null; p.sist = Date.now();
  p.settNr = sisteLoggNr(v);
  if (p.ventTimer) { clearTimeout(p.ventTimer); p.ventTimer = null; p.ventUtsnitt = null; }
  v.endret = true;
  if (!pålogget(v).length) { if (v.klokke.tempo !== 1 || v.klokke.forslag) settTempo(v, 1); }
  else if (vurderForslag(v)) sendKlokke(v);
  sendSpillere(v);
  console.log(p.navn + ' forlot verden ' + v.kode + '.');
}

function utførMelding(h) { return { t: 'handel-utfør', id: h.id, gir: h.gir, ber: h.ber, fra: h.fra, til: h.til }; }

function taImotUtsnitt(v, p, m) {
  const r = FS.sjekkUtsnitt(m);
  if (!r.ok) { feilPause(p.k, 'utsnitt', 'Utsnittet ble avvist: ' + r.feil); return; }
  const u = r.u;
  let nyLeir = false;
  if (u.leir) {
    const samme = p.leir && Math.hypot(p.leir.x - u.leir.x, p.leir.y - u.leir.y) < LEIR_SAMME_M;
    if (!samme) {
      const andre = [...v.spillere.values()].filter((q) => q.id !== p.id && q.leir).map((q) => q.leir);
      if (!FS.leirLovlig(u.leir.x, u.leir.y, andre)) {
        const a = Math.round(FS.leirAvstand(u.leir.x, u.leir.y, andre));
        feilPause(p.k, 'leir', 'Leiren din ligger ' + a + ' m fra en annen spillers leir (minst ' + FS.REGLER.leirAvstand + ' m). De andre ser den ikke.');
        u.leir = null;
      } else { p.leir = { x: u.leir.x, y: u.leir.y }; nyLeir = true; }
    }
  }
  p.utsnitt = { fra: p.id, tid: Math.round(klokkeTid(v) * 1000) / 1000, lag: u.lag, kjøretøy: u.kjøretøy, leir: u.leir };
  v.endret = true;
  tilPålogget(v, Object.assign({ t: 'utsnitt' }, p.utsnitt, { på: true }), p.id);
  if (nyLeir) sendSpillere(v);
}

// høyst REGLER.utsnittPerS per sekund; kommer de tettere, sendes det siste videre så snart det er lov
function utsnitt(v, p, m) {
  const nå = Date.now(), n = FS.REGLER.utsnittPerS, kl = p.utsnittKl;
  if (kl.length >= n && nå - kl[kl.length - n] < 1000) {
    p.ventUtsnitt = m;
    if (!p.ventTimer) {
      p.ventTimer = setTimeout(() => {
        p.ventTimer = null;
        const neste = p.ventUtsnitt; p.ventUtsnitt = null;
        if (neste && p.k) utsnitt(v, p, neste);
      }, 1000 - (nå - kl[kl.length - n]) + 5);
    }
    return;
  }
  kl.push(nå); if (kl.length > n) kl.shift();
  taImotUtsnitt(v, p, m);
}

function håndterEget(k, m) {
  const v = k.verden, p = k.spiller;
  if (!p) return;
  switch (m.t) {
    case 'utsnitt': utsnitt(v, p, m); return;
    case 'skade': {
      const til = m.til, mål = m.mål, treff = Math.round(+m.treff);
      const okId = (x) => (typeof x === 'string' && x.length > 0 && x.length <= 40) || Number.isFinite(x);
      const målOk = mål && typeof mål === 'object' && (okId(mål.lag) || okId(mål.bygg) || okId(mål.kj)) && (m.fra == null || okId(m.fra));
      if (typeof til !== 'string' || !v.spillere.has(til) || til === p.id || !målOk || !(treff >= 1 && treff <= FS.REGLER.maksTreff)) { feilPause(k, 'skade', 'Ugyldig skade.'); return; }
      const q = v.spillere.get(til);
      if (FS.forhold(v.diplomati, p.id, til, klokkeTid(v)) !== 'krig') { feilPause(k, 'skade', 'Dere er ikke i krig med ' + q.selskap.navn + ' – skaden telles ikke.', til + ':fred'); return; }
      if (!q.k) { feilPause(k, 'skade', q.selskap.navn + ' er ikke pålogget og kan ikke skades.', til + ':borte'); return; }
      const ut = { t: 'skade', fra: p.id, til, mål: okId(mål.lag) ? { lag: mål.lag } : okId(mål.kj) ? { kj: mål.kj } : { bygg: mål.bygg }, treff };
      if (m.fra != null) ut.fraLag = m.fra;
      q.k.sendJSON(ut);
      return;
    }
    case 'fart': {
      const tempo = +m.tempo;
      if (!FS.gyldigTempo(tempo)) { k.sendJSON({ t: 'feil', tekst: 'Farten kan bare være ' + FS.REGLER.farter.join('×, ') + '×.', om: 'fart' }); return; }
      if (tempo === 1) {
        // sakte ned kan alle gjøre alene
        if (v.klokke.tempo === 1 && !v.klokke.forslag) return;
        settTempo(v, 1); sendKlokke(v); return;
      }
      if (tempo === v.klokke.tempo && !v.klokke.forslag) return;
      v.klokke.forslag = { tempo, av: p.id, ja: [p.id], frist: Date.now() + STEMME_MS };
      vurderForslag(v);
      sendKlokke(v);
      return;
    }
    case 'stemme': {
      const f = v.klokke.forslag;
      if (!f) return;
      if (m.ja) { if (!f.ja.includes(p.id)) f.ja.push(p.id); vurderForslag(v); }
      else settTempo(v, 1);
      sendKlokke(v);
      return;
    }
    case 'diplomati': {
      const med = m.med;
      if (typeof med !== 'string' || !v.spillere.has(med)) { k.sendJSON({ t: 'feil', tekst: 'Fant ikke den spilleren.', om: 'diplomati' }); return; }
      const r = FS.nyDiplomati(v.diplomati, p.id, med, m.vil, klokkeTid(v));
      if (r.feil) { k.sendJSON({ t: 'feil', tekst: r.feil, om: 'diplomati' }); return; }
      v.diplomati = { par: r.par };
      v.endret = true;
      sendDiplomati(v, { av: p.id, med, vil: m.vil, hva: r.endret });
      // forslag og avslag er bare mellom de to – resten står i verdensloggen
      if (FS.LOGG_HVA.includes(r.endret)) loggFør(v, { hva: r.endret, av: p.id, med });
      return;
    }
    case 'handel-tilbud': {
      const r = FS.sjekkHandel(m);
      if (!r.ok) { k.sendJSON({ t: 'feil', tekst: r.feil, om: 'handel' }); return; }
      const til = r.tilbud.til, q = v.spillere.get(til);
      if (!q || til === p.id) { k.sendJSON({ t: 'feil', tekst: 'Fant ikke den spilleren.', om: 'handel' }); return; }
      if (!q.k) { k.sendJSON({ t: 'feil', tekst: q.selskap.navn + ' er ikke pålogget. Handel er bare mellom påloggede.', om: 'handel' }); return; }
      const h = { id: 'h' + v.nesteHandel++, fra: p.id, til, gir: r.tilbud.gir, ber: r.tilbud.ber, tekst: r.tilbud.tekst, status: 'tilbud', kl: Date.now(), ferdig: [] };
      v.handel.push(h);
      // boka holdes liten: de eldste avsluttede tas ut først
      while (v.handel.length > FS.REGLER.maksHandler) {
        const i = v.handel.findIndex((x) => x.status !== 'tilbud' && x.status !== 'godtatt');
        v.handel.splice(i >= 0 ? i : 0, 1);
      }
      v.endret = true;
      sendHandel(v, [p.id, til]);
      return;
    }
    case 'handel-svar': {
      const h = v.handel.find((x) => x.id === m.id);
      if (!h || (h.fra !== p.id && h.til !== p.id)) { k.sendJSON({ t: 'feil', tekst: 'Fant ikke handelen.', om: 'handel' }); return; }
      if (h.status !== 'tilbud') { k.sendJSON({ t: 'feil', tekst: 'Handelen er alt avgjort.', om: 'handel' }); return; }
      if (h.fra === p.id) {
        if (m.ja) return;
        h.status = 'trukket';
      } else if (!m.ja) h.status = 'avslått';
      else {
        const fra = v.spillere.get(h.fra);
        if (!fra || !fra.k) { k.sendJSON({ t: 'feil', tekst: 'Den andre er ikke pålogget nå. Prøv igjen når de er tilbake.', om: 'handel' }); return; }
        h.status = 'godtatt'; h.ferdig = [];
        const u = utførMelding(h);
        tilSpiller(v, h.fra, u); tilSpiller(v, h.til, u);
      }
      v.endret = true;
      sendHandel(v, [h.fra, h.til]);
      return;
    }
    case 'handel-ferdig': {
      const h = v.handel.find((x) => x.id === m.id);
      if (!h || (h.fra !== p.id && h.til !== p.id) || h.status !== 'godtatt') return;
      if (!h.ferdig.includes(p.id)) h.ferdig.push(p.id);
      if (h.ferdig.includes(h.fra) && h.ferdig.includes(h.til)) { h.status = 'ferdig'; loggFør(v, { hva: 'handel', av: h.fra, med: h.til }); }
      v.endret = true;
      sendHandel(v, [h.fra, h.til]);
      return;
    }
    case 'melding': {
      if (typeof m.tekst !== 'string') return;
      const tekst = m.tekst.slice(0, 300);
      if (!tekst.trim()) return;
      tilPålogget(v, { t: 'melding', fra: p.id, navn: p.navn, selskap: p.selskap.navn, tekst });
      return;
    }
    // ----- F2a (kap. 9.5) -----
    case 'privat': {
      // melding til én spiller (en egen meldingstype, så en eldre tjener ikke sender den til alle)
      const tekst = FS.rensMelding(m.tekst), q = typeof m.til === 'string' ? v.spillere.get(m.til) : null;
      if (!tekst) return;
      if (!q || q.id === p.id) { k.sendJSON({ t: 'feil', tekst: 'Fant ikke den spilleren.', om: 'melding' }); return; }
      if (!q.k) { k.sendJSON({ t: 'feil', tekst: q.selskap.navn + ' er ikke pålogget – meldingen kom ikke fram.', om: 'melding' }); return; }
      const ut = { t: 'melding', fra: p.id, navn: p.navn, selskap: p.selskap.navn, tekst, privat: true, til: q.id };
      q.k.sendJSON(ut);
      // kvittering til avsenderen (samme melding, så den kan stå i loggen hos begge)
      k.sendJSON(ut);
      return;
    }
    case 'tettsted': {
      // (7. des) tjeneren ser selv etter om eieren har lag i tettstedet: omrisset kommer med meldingen (tjeneren har ikke kartet),
      // og det første omrisset som er meldt for et tettsted, gjelder til tjeneren startes på nytt (så det ikke kan byttes ut etterpå).
      // Lagene er eierens siste utsnitt. Uten omriss (eldre nettleser) er det som før: bare nettleseren passer på regelen.
      const forsvarere = (eier, omriss) => {
        const tid = FS.tettId(m.id); if (tid == null) return 0;
        if (!v.omriss) v.omriss = new Map();
        let o = v.omriss.get(tid);
        if (!o && omriss && v.omriss.size < FS.REGLER.maksTettsteder) { o = omriss; v.omriss.set(tid, o); }
        const q = v.spillere.get(eier);
        return o && q && q.utsnitt ? FS.forsvarereI(o, q.utsnitt.lag) : 0;
      };
      const r = FS.taTettsted(v.tettsteder, m, p.id, { diplomati: v.diplomati, tid: klokkeTid(v), pålogget: pålogget(v), navnPå: (id) => selskapNavn(v, id), forsvarere });
      if (!r.ok) { k.sendJSON({ t: 'tettsted-avvist', id: r.id, navn: r.navn, eier: r.eier, grunn: r.grunn, tekst: r.feil }); return; }
      if (!r.endret) return;
      v.tettsteder = r.tett; v.endret = true;
      sendTettsteder(v, { id: r.id, navn: r.navn, av: p.id, fra: r.sluppet ? null : r.fra, hva: r.sluppet ? 'tapt' : 'tatt' });
      loggFør(v, r.sluppet ? { hva: 'tettsted tapt', av: p.id, navn: r.navn, sted: r.id } : Object.assign({ hva: 'tettsted', av: p.id, navn: r.navn, sted: r.id }, r.fra ? { fra: r.fra } : {}));
      return;
    }
    case 'stilling': {
      const nå = Date.now();
      if (nå - (p.stillingKl || 0) < FS.REGLER.stillingMinS * 1000) return;
      p.stillingKl = nå;
      const tall = Object.assign(FS.rensStilling(m.tall), { tid: Math.round(klokkeTid(v)) });
      v.stilling[p.id] = tall; v.endret = true;
      tilPålogget(v, { t: 'stilling', fra: p.id, tall });
      return;
    }
    case 'merke': {
      // et sted i kartet til de allierte (vises i REGLER.merkeMin spillminutter)
      const r = FS.rensMerke(m);
      if (!r) return;
      const tid = klokkeTid(v), venner = FS.allierte(v.diplomati, p.id, pålogget(v), tid);
      if (!venner.length) { k.sendJSON({ t: 'feil', tekst: 'Du har ingen allierte som er pålogget – merket ble ikke sendt.', om: 'merke' }); return; }
      v.merker = v.merker.filter((x) => x.til > tid);
      const mine = v.merker.filter((x) => x.fra === p.id);
      if (mine.length >= FS.REGLER.maksMerker) v.merker.splice(v.merker.indexOf(mine[0]), 1);
      const merke = { fra: p.id, x: r.x, y: r.y, tekst: r.tekst, fraTid: Math.round(tid * 10) / 10, til: Math.round((tid + FS.REGLER.merkeMin) * 10) / 10 };
      v.merker.push(merke);
      const ut = { t: 'merke', merke };
      k.sendJSON(ut);
      for (const id of venner) tilSpiller(v, id, ut);
      return;
    }
    default: return;
  }
}

// Klokka, avstemningsfristen og krigsvarslene (hvert sekund)
setInterval(() => {
  const nå = Date.now();
  for (const v of verdener.values()) {
    if (v.modus !== 'eget') continue;
    if (v.klokke.forslag && vurderForslag(v)) sendKlokke(v);
    const startet = FS.startKriger(v.diplomati, klokkeTid(v));
    if (startet.length) {
      v.endret = true;
      for (const k of startet) {
        const [a, b] = k.split('|'), av = v.diplomati.par[k].erklærtAv || a;
        sendDiplomati(v, { av, med: av === a ? b : a, vil: 'krig', hva: 'krig begynt' });
        loggFør(v, { hva: 'krig begynt', av, med: av === a ? b : a });
      }
    }
    if (nå - v.sistKlokke >= KLOKKE_MS) {
      sendKlokke(v);
      // klokka går: lagre den av og til
      v.endret = true;
    }
  }
}, 1000).unref();

// Verdener for eget selskap lastes når tjeneren starter, så klokka deres går (de gamle lastes først når verten kommer).
for (const fil of fs.readdirSync(MAPPE)) {
  const m = /^([A-Z0-9]{4,12})\.json$/.exec(fil);
  if (!m || verdener.has(m[1])) continue;
  try {
    const o = JSON.parse(fs.readFileSync(path.join(MAPPE, fil), 'utf8'));
    if (o && o.modus === 'eget') { const v = lesVerden(m[1]); if (v) verdener.set(m[1], v); }
  } catch (e) { /* lastes heller når noen ber om koden (da prøves .bak også) */ }
}

// ---------- Adresser og invitasjon ----------

let tunnelAdresse = null;
let tunnelProsess = null;

function lokaleAdresser() {
  const ut = [];
  const nett = os.networkInterfaces();
  for (const navn of Object.keys(nett)) {
    for (const a of nett[navn] || []) {
      if ((a.family === 'IPv4' || a.family === 4) && !a.internal) ut.push(a.address);
    }
  }
  return ut;
}

function invitasjon(kode) {
  if (!tunnelAdresse) return null;
  const wss = tunnelAdresse.replace(/^https:/, 'wss:');
  return SPILL_ADRESSE + '#spill=' + encodeURIComponent(wss) + '&kode=' + kode;
}

// Vertslenken åpner spillet og kobler verten til tjeneren GJENNOM TUNNELEN. (22. nov, test på brukerens Windows-PC: nettleseren
// avviste ws://localhost fra den offentlige https-siden, mens tunneladressen virket.)
// Åpner en adresse i standard nettleser (bare med --nettleser, som start-tjener.bat bruker)
function åpneINettleser(url) {
  try {
    const { spawn: sp } = require('child_process');
    if (process.platform === 'win32') sp('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    else if (process.platform === 'darwin') sp('open', [url], { detached: true, stdio: 'ignore' }).unref();
    else sp('xdg-open', [url], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  } catch (e) { /* ikke viktig: lenken står i vinduet */ }
}
function vertslenke() {
  if (!tunnelAdresse) return null;
  return SPILL_ADRESSE + '#vert=' + encodeURIComponent(tunnelAdresse.replace(/^https:/, 'wss:'));
}
function skrivInvitasjon(kode) {
  const lenke = invitasjon(kode);
  if (lenke) {
    console.log('  Invitasjonslenke (send til vennene dine):');
    console.log('  ' + lenke);
  } else {
    console.log('  Ingen tunnel: vennene må være på samme nett og bruke');
    for (const ip of lokaleAdresser()) console.log('    ws://' + ip + ':' + PORT + '   (kode ' + kode + ')');
    console.log('  Det virker bare fra en side lastet over http. Start heller med tunnel (start-tjener.bat).');
  }
}

// ---------- HTTP ----------

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function statusJSON() {
  const liste = [];
  for (const v of verdener.values()) {
    if (v.modus === 'eget') liste.push({ kode: v.kode, modus: 'eget', spillere: spillere(v), harVert: pålogget(v).length > 0, tid: Math.round(klokkeTid(v) * 10) / 10, tempo: v.klokke.tempo });
    else liste.push({ kode: v.kode, spillere: spillere(v), harVert: !!v.vert, tid: v.tilstand ? v.tilstand.tid : null });
  }
  return { verdener: liste, tunnel: tunnelAdresse };
}

function statusside() {
  const s = statusJSON();
  const adr = lokaleAdresser().map((ip) => '<li><code>http://' + esc(ip) + ':' + PORT + '</code> · <code>ws://' + esc(ip) + ':' + PORT + '</code></li>').join('');
  const vl = s.verdener.length ? s.verdener.map((v) => {
    const lenke = invitasjon(v.kode);
    return '<div class="kort"><h3>Verden ' + esc(v.kode) + (v.harVert ? '' : ' <span class="av">(verten er borte)</span>') + '</h3>' +
      '<p>' + (v.spillere.length ? v.spillere.map((p) => esc(p.navn) + ' <small>(' + esc(p.rolle) + ')</small>').join(', ') : 'Ingen tilkoblet') + '</p>' +
      (lenke ? '<p>Invitasjonslenke:<br><a href="' + esc(lenke) + '">' + esc(lenke) + '</a></p>' : '') + '</div>';
  }).join('') : '<p>Ingen verdener ennå. Åpne spillet og velg «Vær vert».</p>';
  return '<!doctype html><html lang="no"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta http-equiv="refresh" content="10"><title>Riksbrudd-tjeneren</title><style>' +
    'body{background:#14161a;color:#ddd6c6;font:16px/1.5 Georgia,serif;margin:0;padding:24px 16px;max-width:760px;margin:auto}' +
    'h1{font-weight:normal;letter-spacing:.05em;color:#e9c98a}h2{font-weight:normal;color:#c8b98f;border-bottom:1px solid #333;padding-bottom:4px}' +
    'code{background:#22252b;padding:1px 5px;border-radius:3px;word-break:break-all}a{color:#9fc3e6;word-break:break-all}' +
    '.kort{background:#1d2026;border:1px solid #30343c;border-radius:6px;padding:4px 14px;margin:10px 0}.av{color:#d08a6a;font-size:.8em}' +
    '</style></head><body><h1>Riksbrudd-tjeneren</h1><p>Kjører på port ' + PORT + '.</p>' +
    '<h2>Adresser</h2><ul>' + (tunnelAdresse ? '<li>Tunnel: <code>' + esc(tunnelAdresse) + '</code></li><li>Vertslenke (åpne den selv): <a href="' + esc(vertslenke()) + '" style="color:#f0d79a">' + esc(vertslenke()) + '</a></li>' : '<li>Ingen tunnel (vennene må være på samme nett).</li>') + adr + '</ul>' +
    '<h2>Verdener</h2>' + vl + '</body></html>';
}

const tjener = http.createServer((req, res) => {
  const sti = (req.url || '/').split('?')[0];
  // Spillet ligger på en offentlig https-side og spør tjeneren på denne PC-en (localhost). Chrome/Edge spør da om lov først
  // (Private Network Access / «lokalt nettverk»): svar ja på forespørselen før selve hentingen.
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Private-Network': 'true', 'Access-Control-Max-Age': '600' });
    res.end();
    return;
  }
  if (req.method === 'GET' && sti === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Private-Network': 'true', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(statusJSON()));
    return;
  }
  if (req.method === 'GET' && sti === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(statusside());
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Fant ikke siden.');
});

tjener.on('upgrade', (req, socket) => {
  const nøkkel = req.headers['sec-websocket-key'];
  if (!nøkkel || String(req.headers.upgrade || '').toLowerCase() !== 'websocket') {
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    return;
  }
  const svar = crypto.createHash('sha1').update(nøkkel + WS_GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + svar + '\r\n\r\n');
  forbindelser.add(new Forbindelse(socket));
});

tjener.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.log('Port ' + PORT + ' er i bruk. Kjører tjeneren alt? Prøv --port 8788.');
  else console.log('Tjenerfeil: ' + e.message);
  process.exit(1);
});

// ---------- Tunnel (cloudflared) ----------

function finnCloudflared() {
  for (const navn of ['cloudflared.exe', 'cloudflared']) {
    const p = path.join(__dirname, navn);
    if (fs.existsSync(p)) return p;
  }
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['cloudflared'], { encoding: 'utf8' });
  if (r.status === 0 && r.stdout.trim()) return r.stdout.trim().split(/\r?\n/)[0];
  return null;
}

function startTunnel() {
  const exe = finnCloudflared();
  if (!exe) {
    console.log('');
    console.log('Fant ikke cloudflared – fortsetter uten tunnel.');
    console.log('  For at venner utenfor huset skal kunne bli med: last ned cloudflared fra Cloudflares side');
    console.log('  (søk «cloudflared download», velg Windows amd64 .exe), gi fila navnet cloudflared.exe og');
    console.log('  legg den i samme mappe som dette programmet. Start så på nytt.');
    return;
  }
  console.log('Starter tunnel med cloudflared …');
  tunnelProsess = spawn(exe, ['tunnel', '--url', 'http://localhost:' + PORT], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const les = (d) => {
    const m = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m && !tunnelAdresse) {
      tunnelAdresse = m[0];
      console.log('');
      console.log('==========================================================');
      console.log(' Tunnelen er klar: ' + tunnelAdresse);
      console.log('==========================================================');
      const vl = vertslenke();
      console.log('');
      console.log(' DU SOM ER VERT: åpne denne lenken i nettleseren (den åpnes av seg selv nå):');
      console.log(' ' + vl);
      console.log(' Trykk så «Åpne en ny verden» (eller «Åpne verden … igjen»), og send invitasjonslenken til vennene.');
      console.log('');
      if (process.argv.includes('--nettleser')) åpneINettleser(vl);
      for (const v of verdener.values()) if (v.vert) { console.log('Verden ' + v.kode + ':'); skrivInvitasjon(v.kode); }
    }
  };
  tunnelProsess.stdout.on('data', les);
  tunnelProsess.stderr.on('data', les);
  tunnelProsess.on('exit', (kode) => {
    tunnelProsess = null;
    if (!avslutter) { console.log('Tunnelen stoppet (kode ' + kode + '). Vennene når deg ikke før tjeneren startes på nytt.'); tunnelAdresse = null; }
  });
  tunnelProsess.on('error', (e) => console.log('Klarte ikke å starte cloudflared: ' + e.message));
}

// ---------- Start og avslutning ----------

let avslutter = false;
function avslutt() {
  if (avslutter) return;
  avslutter = true;
  console.log('');
  console.log('Lagrer og avslutter …');
  for (const v of verdener.values()) if (v.endret) lagre(v);
  if (tunnelProsess) { try { tunnelProsess.kill(); } catch (e) { /* ingenting */ } }
  process.exit(0);
}
process.on('SIGINT', avslutt);
process.on('SIGTERM', avslutt);
process.on('SIGHUP', avslutt);
process.on('exit', () => { if (!avslutter) lagreAlle(); if (tunnelProsess) { try { tunnelProsess.kill(); } catch (e) { /* ingenting */ } } });

tjener.listen(PORT, '0.0.0.0', () => {
  console.log('Riksbrudd-tjeneren kjører på port ' + PORT);
  console.log('  Statusside: http://localhost:' + PORT + '/');
  for (const ip of lokaleAdresser()) console.log('  På nettet hjemme: http://' + ip + ':' + PORT + '/');
  console.log('  Verdener lagres i ' + MAPPE);
  console.log('  Trykk Ctrl+C for å lagre og avslutte.');
  if (MED_TUNNEL) startTunnel();
});
