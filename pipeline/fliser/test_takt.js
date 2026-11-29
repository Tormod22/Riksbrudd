// Test for spill/takt.js (ut12-takt): én felles takt for grensesnittet – planleggeren uten DOM.
const assert = require('assert');
const T = require('../../site/dovre-fliser/spill/takt.js');
let nå = 0; const klokke = () => nå;
const P = T.lag({ grunn: 50, budsjett: 8, vekt: .2 }, klokke);
const logg = [];
// jobber på 100, 120 (-> 100), 150, 400 og 33 (-> 50) ms
const a = P.hver(100, () => logg.push('a')), b = P.hver(120, () => logg.push('b')), c = P.hver(150, () => logg.push('c')), d = P.hver(400, () => logg.push('d')), e = P.hver(33, () => logg.push('e'));
assert.deepStrictEqual(P.jobber.map(j => j.ms), [100, 100, 150, 400, 50], 'ms rundes til rutenettet på 50 ms');
// kjør ett sekund i steg på 10 ms: tell takter (kall av steg som kjørte noe) og jobbkjøringer
let takter = 0; const n = { a: 0, b: 0, c: 0, d: 0, e: 0 };
for (nå = 0; nå <= 1000; nå += 10) { logg.length = 0; if (P.steg(nå)) takter++; for (const k of logg) n[k]++; }
assert.deepStrictEqual(n, { a: 10, b: 10, c: 6, d: 2, e: 20 }, 'hver jobb går så ofte som ms sier: ' + JSON.stringify(n));
assert.strictEqual(takter, 20, 'alle jobbene går i de samme 20 taktene (før: 48 egne oppgaver): ' + takter);
// rutenettet: jobber med samme ms (og ms som går opp i hverandre) har forfall samtidig
{ const Q = T.lag(undefined, klokke); nå = 1234; const x = Q.hver(400, () => {}), y = Q.hver(200, () => {}); assert.strictEqual(Q.jobber[0].neste % 400, 0); assert.strictEqual(Q.jobber[1].neste % 200, 0); }
// les før skriv: alle les-delene i en takt før alle skriv-delene
{ const Q = T.lag(undefined, klokke), spor = []; nå = 0;
  Q.hver(100, { les: () => { spor.push('les1'); return 7; }, skriv: v => spor.push('skriv1:' + v) });
  Q.hver(100, { les: () => { spor.push('les2'); return 8; }, skriv: v => spor.push('skriv2:' + v) });
  Q.hver(100, () => spor.push('skriv3'));
  nå = 100; Q.steg(nå); assert.deepStrictEqual(spor, ['les1', 'les2', 'skriv1:7', 'skriv2:8', 'skriv3'], 'les før skriv: ' + spor); }
// valg.leser: en jobb som bare leser, går sammen med les-delene (før en skriver som ble lagt inn først)
{ const Q = T.lag(undefined, klokke), spor = []; nå = 0; Q.hver(100, () => spor.push('skriv')); Q.hver(100, () => spor.push('leser'), { leser: true }); nå = 100; Q.steg(nå);
  assert.deepStrictEqual(spor, ['leser', 'skriv'], 'leser før skriv: ' + spor); }
// skjult fane, når() og pause
{ const Q = T.lag(undefined, klokke); let ja = 0, skj = 0, lukket = 0, pause = 0, åpen = false; nå = 0;
  Q.hver(100, () => ja++); Q.hver(100, () => skj++, { skjult: true }); Q.hver(100, () => lukket++, { når: () => åpen }); Q.hver(100, () => pause++, { iPause: false });
  for (nå = 100; nå <= 500; nå += 100) Q.steg(nå, { skjult: true });
  assert.deepStrictEqual([ja, skj, lukket, pause], [0, 5, 0, 0], 'skjult fane: bare valg.skjult går');
  for (nå = 600; nå <= 1000; nå += 100) Q.steg(nå, { pause: true });
  assert.deepStrictEqual([ja, skj, lukket, pause], [5, 10, 0, 0], 'pause: iPause = false hopper over; når() = false hopper over');
  åpen = true; nå = 1100; Q.steg(nå); assert.strictEqual(lukket, 1, 'når() = true: jobben går');
  assert.ok(Q.jobber[2].hoppet >= 10, 'hoppet over telles'); }
// en feil stopper ikke de andre
{ const Q = T.lag(undefined, klokke); let ok = 0; nå = 0; Q.hver(100, () => { throw new Error('x'); }); Q.hver(100, () => ok++); nå = 100; Q.steg(nå);
  assert.strictEqual(ok, 1); assert.strictEqual(Q.jobber[0].feil, 1); }
// budsjett: tunge jobber fordeles på flere takter, de mest forsinkede først, ingen sulter
{ let t = 0; const Q = T.lag({ grunn: 50, budsjett: 8, vekt: .5 }, () => t), kjørt = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) Q.hver(100, () => { t += 5; kjørt[i]++; });
  let maksPerTakt = 0;
  for (let s = 100; s <= 3000; s += 50) { t = s; const før = kjørt.reduce((a, b) => a + b, 0); Q.steg(t); if (s > 100) maksPerTakt = Math.max(maksPerTakt, kjørt.reduce((a, b) => a + b, 0) - før); }
  assert.ok(maksPerTakt <= 2, 'budsjettet 8 ms gir høyst to jobber på 5 ms per takt etter første takt (da er kostnaden ukjent; den første jobben går alltid): ' + maksPerTakt);
  assert.ok(Math.min(...kjørt) > 10 && Math.max(...kjørt) - Math.min(...kjørt) <= 2, 'ingen sulter: ' + kjørt); }
// stopp
{ const Q = T.lag(undefined, klokke); let k = 0; nå = 0; const id = Q.hver(100, () => k++); nå = 100; Q.steg(nå); Q.stopp(id); nå = 200; Q.steg(nå); assert.strictEqual(k, 1); assert.strictEqual(Q.neste(), Infinity); }
// skriv bare når noe er endret (falske elementer)
{ const el = () => ({ textContent: 'a', hidden: false, style: { left: '1px' }, a: {}, classList: { s: new Set(['x']), contains(k) { return this.s.has(k); }, toggle(k, p) { if (p) this.s.add(k); else this.s.delete(k); } },
    getAttribute(k) { return k in this.a ? this.a[k] : null; }, setAttribute(k, v) { this.a[k] = v; }, hasAttribute(k) { return k in this.a; }, removeAttribute(k) { delete this.a[k]; }, innerHTML: '' });
  const E = el(), n0 = T.skrevet.n;
  assert.strictEqual(T.tekst(E, 'a'), false); assert.strictEqual(T.tekst(E, 'b'), true); assert.strictEqual(E.textContent, 'b');
  assert.strictEqual(T.klasse(E, 'x', true), false); assert.strictEqual(T.klasse(E, 'x', false), true); assert.strictEqual(T.klasse(E, 'x', 0), false);
  assert.strictEqual(T.skjul(E, false), false); assert.strictEqual(T.skjul(E, true), true);
  assert.strictEqual(T.attr(E, 't', 'q'), true); assert.strictEqual(T.attr(E, 't', 'q'), false); assert.strictEqual(T.attr(E, 't', null), true); assert.strictEqual(T.attr(E, 't', null), false);
  assert.strictEqual(T.stil(E, 'left', '1px'), false); assert.strictEqual(T.stil(E, 'left', '2px'), true);
  assert.strictEqual(T.html(E, '<b>1</b>'), true); E.innerHTML = '<b>1</b>'; assert.strictEqual(T.html(E, '<b>1</b>'), false);
  assert.strictEqual(T.tekst(null, 'x'), false);
  assert.strictEqual(T.skrevet.n - n0, 7, 'sju skrivinger telt'); }
// en jobb som er forsinket en hel periode, venter ikke på budsjettet (trege bilder: taktene kommer sjelden)
{ let t = 0; const Q = T.lag({ grunn: 50, budsjett: 8, vekt: 1 }, () => t), kjørt = [0, 0, 0];
  for (let i = 0; i < 3; i++) Q.hver(100, () => { t += 6; kjørt[i]++; });
  t = 100; Q.steg(t); t = 1000; const før = kjørt.slice(); Q.steg(t);
  assert.deepStrictEqual(kjørt.map((k, i) => k - før[i]), [1, 1, 1], 'forsinkede jobber går alle i samme takt: ' + kjørt); }
console.log('test_takt: alle prøver ok');
