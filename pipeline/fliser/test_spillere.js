// Test av reglene i spill/spillere.js (de andre spillerne i flerspiller, F1 «strid»): fiende-tabellen, fargene, pakking av eget
// utsnitt, menn fra et utsnitt og glidingen. Kjør: node pipeline/fliser/test_spillere.js
const path = require('path');
const S = require(path.join(__dirname, '../../site/dovre-fliser/spill/spillere.js'));
let feil = 0;
const ok = (b, t) => { if (b) console.log('ok   ' + t); else { feil++; console.log('FEIL ' + t); } };

// --- fiende ---
const forhold = { k: 'krig', f: 'fred', a: 'allianse' }, fa = id => forhold[id] || 'fred', på = id => id !== 'borte';
ok(S.fiende('blå', 'rød', fa, på) && S.fiende('rød', 'grønn', fa, på), 'blå/rød/grønn er fiender som før');
ok(!S.fiende('blå', 'blå', fa, på) && !S.fiende('rød', { side: 'rød' }, fa, på), 'samme side er ikke fiende');
ok(S.fiende('blå', 'sp:k', fa, på) && S.fiende({ side: 'sp:k' }, { side: 'blå' }, fa, på), 'krig = fiende (begge veier, lag eller side)');
ok(!S.fiende('blå', 'sp:f', fa, på) && !S.fiende('blå', 'sp:a', fa, på), 'fred og allianse er ikke fiende');
ok(!S.fiende('rød', 'sp:k', fa, på) && !S.fiende('sp:k', 'grønn', fa, på), 'Ravnsund og Mosevakt bryr seg ikke om de andre spillerne');
ok(!S.fiende('sp:k', 'sp:f', fa, på), 'to andre spillere er ikke din sak');
forhold.borte = 'krig'; ok(!S.fiende('blå', 'sp:borte', fa, på), 'en spiller som er borte, er vernet (ikke fiende)');
ok(!S.fiende('blå', 'sp:k'), 'uten forholdstabell: fred');
ok(!S.fiende(null, 'blå') && !S.fiende('blå', {}), 'tomme lag er ikke fiende');
ok(S.sesAlltid('allianse') && !S.sesAlltid('fred') && !S.sesAlltid('krig'), 'bare allierte ses gjennom tåka');

// --- farger ---
const F = S.farger('#c0503a');
ok(F.lys === '#c0503a' && /^#[0-9a-f]{6}$/.test(F.farge) && F.farge !== F.lys && /^rgba\(/.test(F.sti), 'fargene avledes av spillerens farge');
ok(S.farger('#c0503a', false).lys === S.REGLER.borte, 'borte = grått');
ok(/^#[0-9a-f]{6}$/.test(S.farger('tull').lys) && S.farger('#abc').lys === '#aabbcc', 'ugyldig farge gir reserve, kort hex virker');

// --- menn fra utsnitt ---
ok(JSON.stringify(S.hpListe(12, 12)) === JSON.stringify(Array(12).fill(1)), '12 friske menn');
const h = S.hpListe(10, 8.5); ok(h.length === 10 && Math.abs(h.reduce((a, b) => a + b, 0) - 8.5) < 1e-9 && h.filter(v => v === .5).length === 3, '10 menn med 8,5 hp: tre sårede');
ok(S.hpListe(0, 0).length === 0 && S.hpListe(500, 1).length === 40 && S.hpListe(3, 'x').every(v => v === 1), 'grensene holder (0, høyst 40, tull = friske)');

// --- pakking av eget utsnitt ---
const lag = [
  { navn: '1. lag, Dombås', x: 198629.4, y: 6897378.6, side: 'blå', nid: 'l1', menn: [{ hp: 1 }, { hp: .5 }, { hp: 0 }, { hp: 1 }], sti: [[1, 2], [198700.2, 6897400.7]] },
  { navn: 'Kari', x: 1, y: 2, side: 'blå', karakter: true, nid: 'l2', menn: [{ hp: 1 }] },
  { navn: 'spøkelse', x: 1, y: 2, side: 'sp:k', spøkelse: true, nid: 'l1', menn: [{ hp: 1 }] }];
const BYGG = { brakke: { fot: [-3, 3, -6, 6] }, gjerde: { linje: true } };
const L = { bygg: [{ id: 3, type: 'brakke', x: 10.4, y: 20.6, ret: 1.23456, nivå: 2, hp: .456 }, { id: 4, type: 'gjerde', punkter: [[0, 0], [5, 5]] }] };
const u = S.pakkUtsnitt(lag, [{ nid: 'k1', type: 'lastebil', x: 5.5, y: 6.4, sti: null }], { x: 100.2, y: 200.7 }, L, null, BYGG);
ok(u.lag.length === 2 && u.lag[0].x === 198629 && u.lag[0].y === 6897379 && u.lag[0].menn === 3 && u.lag[0].hp === 2.5, 'lagene i hele meter, levende menn og hp');
ok(JSON.stringify(u.lag[0].mål) === '[198700,6897401]' && u.lag[1].mål === null && u.lag[1].type === 'karakter' && !('type' in u.lag[0]), 'mål og type');
ok(!u.lag.some(q => q.navn === 'spøkelse'), 'spøkelser er aldri med i eget utsnitt');
ok(u.kjøretøy.length === 1 && u.kjøretøy[0].x === 6 && u.kjøretøy[0].mål === null, 'kjøretøyene');
ok(u.leir && u.leir.x === 100 && u.leir.bygg.length === 1 && u.leir.bygg[0].ret === 1.23 && u.leir.bygg[0].hp === .46 && u.leir.bygg[0].nivå === 2, 'leiren uten gjerder, avrundet');
ok(S.pakkUtsnitt([], [], null, null).leir === null, 'uten leir: null');
const mange = Array.from({ length: 100 }, (_, i) => ({ navn: 'L' + i, x: i, y: i, side: 'blå', nid: 'l' + i, menn: [{ hp: 1 }] }));
ok(S.pakkUtsnitt(mange, [], null, null).lag.length === S.REGLER.maksLag, 'høyst maksLag lag');
ok(JSON.stringify(S.pakkUtsnitt(mange.slice(0, 12), [], { x: 1, y: 1 }, null)).length < 2500, 'kompakt: 12 lag under 2,5 KB');
let n = 0; S.pakkUtsnitt([{ navn: 'a', x: 0, y: 0, menn: [] }], [], null, null, () => 'ny' + (++n)); ok(n === 1, 'nid() kalles for å gi laget en nid');

// tjenerens sjekk (spill/flerspiller.js, fra A) godtar eget utsnitt – når den finnes i denne kopien
{ let FS = null; try { FS = require(path.join(__dirname, '../../site/dovre-fliser/spill/flerspiller.js')); } catch (e) { FS = null; }
  if (FS && FS.sjekkUtsnitt) { ok(FS.sjekkUtsnitt(u).ok && FS.sjekkUtsnitt(S.pakkUtsnitt(mange, [], { x: 1, y: 1 }, null)).ok, 'Flerspiller.sjekkUtsnitt godtar utsnittet'); }
  else console.log('(Flerspiller.sjekkUtsnitt finnes ikke i denne kopien – hoppet over)'); }
ok(S.pakkUtsnitt([{ navn: 'uten', x: 1, y: 1, menn: [] }, { navn: 'NaN', x: NaN, y: 1, nid: 'l9', menn: [] }], [{ type: 'lastebil', x: 1, y: 1 }], null, null).lag.length === 0, 'ting uten nid eller sted hoppes over');

// --- gliding ---
const g = S.nyttMål(0, 0, 100, 0, 1000);
ok(S.glid(g, 1000)[0] === 0 && Math.abs(S.glid(g, 1000 + S.REGLER.glidMs / 2)[0] - 50) < 1e-9 && S.glid(g, 1000 + S.REGLER.glidMs)[2] === true, 'glir fra 0 til 100 på glidMs');
ok(S.glid(g, 99999)[0] === 100 && S.glid(g, 0)[0] === 0, 'holder seg innenfor endene');
const hopp = S.nyttMål(0, 0, S.REGLER.hoppM + 10, 0, 1000); ok(S.glid(hopp, 1000)[0] === S.REGLER.hoppM + 10, 'langt hopp: ny plass med en gang');
ok(S.glid(S.nyttMål(NaN, 0, 5, 5, 0), 0)[0] === 5, 'uten plass: rett dit');

// --- tekster ---
ok(S.panelTekst({ navn: 'Kari', selskap: 'Har AS', forhold: 'allianse', på: true }) === 'Kari – Har AS · allianse', 'lagpanelet: «Kari – Har AS · allianse»');
ok(S.panelTekst({ navn: 'Ola', forhold: 'krig', på: false }) === 'Ola · krig · borte', 'borte og uten selskap');
ok(S.lagNavn('1. lag', { navn: 'Ola', på: false }) === '1. lag (Ola) · borte', 'lagnavnet');
ok(S.erSp('sp:x') && !S.erSp('blå') && !S.erSp(null) && S.idAv('sp:abc') === 'abc', 'erSp/idAv');

console.log(feil ? `${feil} FEIL` : 'alt ok'); process.exit(feil ? 1 : 0);
