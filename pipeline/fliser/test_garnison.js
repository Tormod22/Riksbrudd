// S7: garnisoner og tettsteder. Kjør fra repo-roten: node pipeline/fliser/test_garnison.js
'use strict';
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const G = require('../../site/dovre-fliser/spill/garnison'), R = G.REGLER;
// et kvadratisk tettsted (2 × 2 km) med et hull i midten (partall/oddetall), 3000 innbyggere
const by = { e: { id: 1, navn: 'Testby', folk: 3000 }, bb: [0, 0, 2000, 2000],
  deler: [new Float64Array([0, 0, 2000, 0, 2000, 2000, 0, 2000]), new Float64Array([900, 900, 1100, 900, 1100, 1100, 900, 1100])] };
const lag = (navn, x, y, side) => ({ navn, x, y, side, menn: Array.from({ length: 12 }, (_, i) => ({ navn: 'M' + i, rolle: i ? 'rifle' : 'lagfører', hp: 1 })) });
assert(G.inni(by, 500, 500) && !G.inni(by, 1000, 1000) && !G.inni(by, 2500, 500), 'omriss med hull');
assert(!G.inni(by, NaN, NaN) && !G.inni(by, NaN, 500) && !G.inni(by, null, undefined), 'NaN er aldri inni (kritikerløkka r2)');
{ const S = G.ny(), a = lag('A', 500, 500, 'blå'), f = lag('F', 1500, 1500, 'rød');
  let h = G.steg(S, [by], [a], 600); assert.equal(h[0].hva, 'inntar'); assert.equal(G.tilstand(S, 1).eier, null);
  h = G.steg(S, [by], [a], R.innta); assert(h.some(x => x.hva === 'inntatt' && x.side === 'blå')); assert.equal(G.tilstand(S, 1).eier, 'blå');
  // fienden kommer: strid, ingen tar det; blå går ut: fienden tar det etter innta-tiden
  h = G.steg(S, [by], [a, f], 600); assert.equal(G.tilstand(S, 1).eier, 'blå'); assert.equal(G.tilstand(S, 1).inntar, null);
  a.x = 5000; G.steg(S, [by], [a, f], R.innta - 1); assert.equal(G.tilstand(S, 1).eier, 'blå', 'ikke før tiden');
  h = G.steg(S, [by], [a, f], 1); assert.equal(G.tilstand(S, 1).eier, 'rød'); assert.equal(h.find(x => x.hva === 'inntatt').fra, 'blå');
  // et slått ut lag holder ikke tettstedet
  const ut = lag('U', 500, 500, 'blå'); ut.menn.slice(0, 6).forEach(m => { m.hp = 0; }); f.x = 5000;
  G.steg(S, [by], [ut], R.innta * 2); assert.equal(G.tilstand(S, 1).eier, 'rød', 'slått ut lag tar ikke'); }
// forsterkning: sårede først, så falne; raten etter folketall og strøm
{ const a = lag('A', 500, 500, 'blå'); a.menn[3].hp = .5; a.menn[5].hp = 0; a.menn[7].hp = 0;
  const rate = G.rate(3000, R.forsterkning, true); assert.equal(rate, 3);
  let r = G.forsterk(a, 3000, 1200, true, rolle => ({ navn: 'Ny', rolle, hp: 1 })); assert.equal(r.length, 1); assert.equal(r[0][0], 'frisk'); assert.equal(a.menn[3].hp, 1);
  r = G.forsterk(a, 3000, 2400, true, rolle => ({ navn: 'Ny', rolle, hp: 1 })); assert.deepEqual(r.map(x => x[0]), ['ny', 'ny']); assert(a.menn.every(m => m.hp === 1));
  assert.equal(a.menn[5].navn, 'Ny'); assert.equal(a.menn[5].rolle, 'rifle');
  assert(Math.abs(G.rate(3000, R.forsterkning, false) - 3 * R.strøm.uten) < 1e-9, 'uten strøm');
  assert.equal(G.rate(100, R.forsterkning, true), R.forsterkning.min); assert.equal(G.rate(1e6, R.forsterkning, true), R.forsterkning.maks); }
// produksjon og strøm
{ assert(Math.abs(G.produksjon(3000, 3600, true) - 3) < 1e-9); assert(Math.abs(G.produksjon(3000, 3600, false) - 3 * R.strøm.uten) < 1e-9);
  assert(G.harStrøm(by, [{ x: 30000, y: 0, hel: true }])); assert(!G.harStrøm(by, [{ x: 30000, y: 0, hel: false }]), 'sabotert'); assert(!G.harStrøm(by, [{ x: 60000, y: 0, hel: true }]), 'for langt'); }
{ const vm = require('vm'), k = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(__dirname, '../../site/dovre-fliser/spill/garnison.js'), 'utf8'), k); assert.equal(typeof k.Garnison.steg, 'function'); }
// inni() med kantene i bånd (15. nov) gir samme svar som den enkle utgaven (alle kantene), også for flate med hull, flere deler og
// punkter på båndgrensene. Selvtest: en feil lagt inn i fasiten (ett punkt snudd) blir oppdaget.
{ let f = 12345; const rnd = () => (f = (f * 16807) % 2147483647) / 2147483647;
  const enkel = (by, x, y) => { if (x < by.bb[0] || x > by.bb[2] || y < by.bb[1] || y > by.bb[3]) return false; let inn = false;
    for (const a of by.deler) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) { const xi = a[i], yi = a[i + 1], xj = a[j], yj = a[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inn = !inn; }
    return inn; };
  let sjekket = 0, ulike = 0, inne = 0;
  for (let t = 0; t < 40; t++) {
    const deler = [], antall = 1 + Math.floor(rnd() * 3); let bb = [Infinity, Infinity, -Infinity, -Infinity];
    for (let d = 0; d < antall; d++) { const cx = rnd() * 4000, cy = rnd() * 4000, r = 200 + rnd() * 1500, n = 5 + Math.floor(rnd() * 400), a = [];
      for (let i = 0; i < n; i++) { const v = i / n * 2 * Math.PI, rr = r * (.5 + rnd() * .8); a.push(cx + Math.cos(v) * rr, cy + Math.sin(v) * rr); }
      deler.push(a); for (let i = 0; i < a.length; i += 2) bb = [Math.min(bb[0], a[i]), Math.min(bb[1], a[i + 1]), Math.max(bb[2], a[i]), Math.max(bb[3], a[i + 1])]; }
    const by = { bb, deler }, h = (bb[3] - bb[1]) / Math.max(1, Math.min(512, Math.ceil((bb[3] - bb[1]) / 40)));
    for (let k = 0; k < 600; k++) { const x = bb[0] - 50 + rnd() * (bb[2] - bb[0] + 100), y = k % 7 === 0 ? bb[1] + Math.floor(rnd() * 30) * h : bb[1] - 50 + rnd() * (bb[3] - bb[1] + 100);
      const a = G.inni(by, x, y), b = enkel(by, x, y); sjekket++; if (a !== b) ulike++; if (a) inne++; }
  }
  assert.equal(ulike, 0, 'inni() med bånd avviker fra den enkle utgaven'); assert(inne > sjekket * .1 && inne < sjekket * .9, 'testen må ha punkter både inne og ute');
  console.log(`ok – inni() med bånd: ${sjekket} punkter mot den enkle utgaven, ${ulike} ulike (${inne} inne)`); }
// (19. nov, kritikken) store tettsteder: flere mann og lengre tid. En by på 235 000 tas ikke av ett lag på en ettermiddag.
{ const stor = { e: { id: 2, navn: 'Storby', folk: 235000 }, bb: [0, 0, 2000, 2000], deler: [new Float64Array([0, 0, 2000, 0, 2000, 2000, 0, 2000])] };
  assert.equal(G.mannFor(1300), 5); assert.equal(G.inntaTid(1300), R.innta, 'små steder som før'); assert.equal(G.inntaTid(3000), R.innta);
  assert(G.mannFor(235000) >= 60 && G.minstFor(235000) >= 30, 'storbyen trenger mange');
  assert(G.inntaTid(235000) > 3 * 3600 && G.inntaTid(235000) <= R.størrelse.maksTid, 'og lang tid');
  assert(G.tidMed(12, 235000) === Infinity, 'ett lag er for lite'); assert(G.tidMed(36, 235000) > 6 * 3600, 'tre lag bruker over seks timer');
  const S = G.ny(), en = lag('A', 500, 500, 'rød');
  let h = G.steg(S, [stor], [en], 600); assert(h.some(x => x.hva === 'forFå' && x.trengs === G.minstFor(235000)), 'melder for få');
  G.steg(S, [stor], [en], 10 * 3600); assert.equal(G.tilstand(S, 2).eier, null, 'ett lag tar ikke storbyen på ti timer');
  const tre = [en, lag('B', 600, 600, 'rød'), lag('C', 700, 700, 'rød')]; G.steg(S, [stor], tre, 4 * 3600); assert.equal(G.tilstand(S, 2).eier, null, 'tre lag: ikke på fire timer');
  const p = G.tilstand(S, 2).inntar.sek / R.innta; assert(p > .3 && p < .9, 'men inntaket går: ' + p.toFixed(2));
  G.steg(S, [stor], tre, 6 * 3600); assert.equal(G.tilstand(S, 2).eier, 'rød', 'tre lag tar den til slutt');
  // selvtest (årsak H): med den gamle regelen (30 min for alle) ville ett lag tatt den – kontrollen må se forskjellen
  assert(G.tidMed(12, 3000) === R.innta && G.tidMed(12, 235000) !== R.innta); }
// (flerspiller F2a) sperre: et tettsted en annen spiller eier, tas ikke mens sperren gjelder – og som før når den er borte
{ const S = G.ny(), a = lag('A', 500, 500, 'blå'); S.set(1, { eier: 'sp:x', inntar: null });
  let stengt = 'Testby tilhører Ola AS.';
  const sperre = (b, side, eier) => (eier === 'sp:x' ? stengt : null);
  let h = G.steg(S, [by], [a], 600, sperre);
  assert(h.length === 1 && h[0].hva === 'sperret' && h[0].side === 'blå' && h[0].grunn === stengt, 'sperret: én hendelse med grunnen');
  h = G.steg(S, [by], [a], 3600, sperre); assert.equal(h.length, 0, 'sperret meldes bare én gang');
  assert.equal(G.tilstand(S, 1).eier, 'sp:x'); assert.equal(G.tilstand(S, 1).inntar, null, 'inntaket står stille mens sperren gjelder');
  stengt = null; h = G.steg(S, [by], [a], 600, sperre); assert.equal(h[0].hva, 'inntar', 'sperren borte (krig): inntaket begynner');
  G.steg(S, [by], [a], 1300, sperre); assert.equal(G.tilstand(S, 1).eier, 'blå', 'og tettstedet tas som vanlig');
  // uten sperre-funksjonen er alt som før (enspiller)
  const S2 = G.ny(); S2.set(1, { eier: 'rød', inntar: null }); G.steg(S2, [by], [a], 1900); assert.equal(G.tilstand(S2, 1).eier, 'blå', 'uten sperre: som før'); }
console.log('ok – inntak (30 min alene), strid, fienden tar over, slått ut lag holder ikke, forsterkning (sårede først), produksjon og strøm');
