// ØKONOMITESTEN – del «fabrikkbygg» (ut10-fabrikkbygg, 28. nov; docs/natt/ut10-fabrikkbygg.md).
// Lastes av test_okonomitest.js (alle okosim-*.js i alfabetisk rekkefølge – etter okosim-eksport.js, før okosim-sagbruk.js, men den
// hentes med require her). Strategien «kontrakter + overtatt sagbruk»: som «kontrakter + sagbruk», men i stedet for å bygge sagbruket
// (6 mill. + materialer) tar spilleren et sagbruk i kartet i bruk som fabrikk (Fabrikkbygg.istand: 2,4 mill., ca. 5 t arbeid for
// byggelaget) og bygger bare fyrkjelen. Folkene og salget som i sagbruksstrategien (okosim-sagbruk.js: sagFolk, selgProd).
// Modellen antar (Claudes forslag) at det finnes et sagbruk innen 1,5 km fra leiren – på Dovre og i skogbygder er det vanlig.
'use strict';
const path = require('path');
const O = require('./okosim.js'), SG = require('./okosim-sagbruk.js');
const SP = path.join(__dirname, '../../site/dovre-fliser/spill');
const Leir = require(SP + '/leir.js'), FolkR = require(SP + '/folk.js'); globalThis.Leir = globalThis.Leir || Leir;
const FB = require(SP + '/fabrikkbygg.js'); FB.registrer(Leir);

O.leggTilStrategi({ id: 'fabrikkbygg', navn: 'kontrakter + overtatt sagbruk', fornuftig: true,
  tekst: 'som «kontrakter + sagbruk», men et sagbruk i kartet tas i bruk som fabrikk (istandsetting) i stedet for å bygge et nytt; fyrkjelen bygges',
  start(sim) { O.STRATEGIER.kontrakter.start(sim); sim.følgVarsel = true; },
  time(sim) {
    if (!sim.fabTatt && !Leir.jobber(sim.L).length) { const I = FB.istand(['sagbruk']);
      if (SG.råd(sim, I.kr + Leir.kostnad('fyrkjele').pris) && sim.betal(I.kr, 'fabrikkbygg')) {
        const id0 = Math.max(0, ...sim.L.bygg.map(b => b.id)) + 1; sim.L.bygg.push(...FB.lagBygg({ ind: 1, areal: 400, møbler: [], c: [300, 200], hus: 1, id0 }));
        sim.fabTatt = true; sim.selgProd = true; sim.sagMangler = ['fyrkjele']; sim.sagRekrutter = 4; sim.logg(`sagbruket i kartet tatt i bruk (${O.mill(I.kr)})`); } }
    while (sim.sagRekrutter > 0 && SG.råd(sim, FolkR.R.rekruttPris)) { const r = FolkR.rekrutter(sim.F, sim.L, kr => sim.betal(kr, 'rekruttering'), { årstid: sim.årstid }); if (!r || r.feil) break; sim.sagRekrutter--; }
    if (sim.fabTatt && !sim.sagRekrutter) SG.sagFolk(sim, { maskin: 4, hogst: 2 });
    O.STRATEGIER.kontrakter.time(sim);
  } });

// kravet: å ta over et sagbruk er billigere enn å bygge et nytt, og strategien gir ikke mer enn «kontrakter + sagbruk» med god margin
// (fabrikken skal være et godt kjøp, ikke en ny pengemaskin). Claudes grense: medianen dag 30 høyst 25 mill. over sagbruksstrategien.
O.leggTilKrav({ navn: 'fabrikkbygg', sjekk(RES) {
  const ut = [], med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor((b.length - 1) / 2)] : 0; };
  const kost = FB.istand(['sagbruk']).kr; ut.push({ ok: kost < Leir.BYGG.sagbruk.pris, tekst: `istandsetting av et sagbruk ${O.mill(kost)} mot nytt ${O.mill(Leir.BYGG.sagbruk.pris)}` });
  const F = RES.fabrikkbygg, S = RES.kontraktSag; if (!F || !S) return ut;
  const kF = med(F.map(r => r.slutt)), kS = med(S.map(r => r.slutt)), tatt = F.filter(r => r.sum && r.sum.ut && r.sum.ut.fabrikkbygg).length;
  ut.push({ ok: tatt > F.length * .8, tekst: `«kontrakter + overtatt sagbruk»: tok sagbruket i bruk i ${tatt} av ${F.length} kjøringer` });
  ut.push({ ok: kF <= kS + 25e6, tekst: `«kontrakter + overtatt sagbruk» ender med ${O.mill(kF)} (medianen dag 30) mot ${O.mill(kS)} for «kontrakter + sagbruk» – høyst 25 mill. mer` });
  return ut;
} });

// (ut11-fabrikk2) «kontrakter + sagbruk 8 km unna»: som «kontrakter + overtatt sagbruk», men sagbruket ligger 8 km fra leiren
// (spill/fjernfabrikk.js): fire folk stasjoneres der (rekruttert, bor der og arbeider bare på saga), sagbruket får egen fyrkjele, og en
// tømmerbil kjører tømmer og diesel dit og plankene og flisen hjem (Fjernfabrikk.steg hver spilltime). To i leiren hogger tømmer.
// Claudes forslag til modell: de stasjonerte arbeider kl. 07–19, sola som i leiren.
const FF = require(SP + '/fjernfabrikk.js'), PR = require(SP + '/produksjon.js'), { Marked } = require(SP + '/spillet.js'), TILF = require(SP + '/tilfeldig.js'), FJERN_D = 8000;
O.leggTilStrategi({ id: 'fjernfabrikk', navn: 'kontrakter + sagbruk 8 km unna', fornuftig: true,
  tekst: 'som «kontrakter + overtatt sagbruk», men sagbruket ligger 8 km unna: fire stasjonerte folk, egen fyrkjele og tømmerbil som frakter tømmer og planker',
  // den felles strømmen Tilfeldig.verden (Selskap.lever trekker motangrep fra den) fortsetter fra kjøring til kjøring i økonomitesten, så
  // hver ny strategi flytter svarene for strategiene og selvtestene som kjøres etter den (funnet her: selvtesten «uten det lette tilbudet»
  // i okosim-penger.js gikk over grensen). Denne strategien setter strømmen tilbake når kjøringen er ferdig, så de andre får samme svar som før.
  start(sim) { sim.tilfFør = TILF.lagre(); O.STRATEGIER.kontrakter.start(sim); sim.følgVarsel = true; },
  time(sim) {
    const I = FB.istand(['sagbruk']), agg = Leir.BYGG.fyrkjele.pris, bil = PR.REGLER.tømmerbil.pris;
    // en fornuftig spiller venter til kassa tåler dobbelt så mye (fabrikken langt unna gir inntekt først når folk, kjele og frakt er på plass)
    if (!sim.fjF && !Leir.jobber(sim.L).length && SG.råd(sim, 2 * (I.kr + agg + bil + 4 * FolkR.R.rekruttPris)) && sim.betal(I.kr, 'fabrikkbygg')) {
      sim.fjF = FF.ny({ d: FJERN_D, maskiner: FB.lagBygg({ ind: 1, areal: 400, møbler: [], c: [FJERN_D, 0], hus: 1, id0: 1 }) });
      // fyrkjelen ved fabrikken brenner flisen fra saga (ingen diesel); de første 6 m³ flis kjøpes og kjøres dit med første tur
      const k = FF.kjøp(sim.fjF, 'fyrkjele'); sim.betal(k.pris, 'fyrkjele ved fabrikken'); const fl = 6 * Marked.kjøpspris(sim.M, 'flis', Leir.MATERIALER.flis.pris, true);
      if (sim.betal(fl, 'flis')) sim.fjF.L.lager.flis = 6; if (!sim.tømmerbil && sim.betal(bil, 'tømmerbil')) sim.tømmerbil = true;
      sim.fjRekrutter = 4; sim.fjStasjonert = []; sim.selgProd = true; sim.logg(`sagbruket 8 km unna tatt i bruk (${O.mill(I.kr)} + fyrkjele ${O.mill(agg)})`); }
    while (sim.fjRekrutter > 0 && SG.råd(sim, FolkR.R.rekruttPris)) { const r = FolkR.rekrutter(sim.F, sim.L, kr => sim.betal(kr, 'rekruttering'), { årstid: sim.årstid }); if (!r || r.feil) break; sim.fjRekrutter--;
      const p = sim.F.personer[sim.F.personer.length - 1]; if (p) { FolkR.sett(sim.F, p.id, 'fri'); p.stasjonert = true; sim.fjStasjonert.push(p.id); } }
    if (sim.fjF) {
      // en fornuftig spiller slår av saga (den bruker da ingen diesel) når kassa ikke tåler ti døgn faste utgifter, og på igjen når den gjør det
      const av = !SG.råd(sim, 0); for (const b of FF.maskiner(sim.fjF)) { if (av) b.av = true; else delete b.av; }
      // to i leiren på hogst (de stasjonerte står utenfor), én gang
      if (!sim.fjHogst) { sim.fjHogst = true; const P = sim.F.personer.filter(p => !p.stasjonert && p.oppgave !== 'kjøkken' && p.oppgave !== 'vakt').slice(0, 2); for (const p of P) FolkR.sett(sim.F, p.id, 'hogst'); }
      const kl = (6 + sim.t / 60) % 24, her = sim.F.personer.filter(p => p.stasjonert).length, før = sim.L.lager.tre || 0;
      const r = FF.steg(sim.fjF, O.REGLER.stegMin, { folk: { alle: her, her, arbeider: kl >= 7 && kl < 19 ? her : 0 }, camp: sim.L, biler: sim.tømmerbil ? 1 : 0, sol: kl >= 6 && kl < 20 ? 1 : 0 });
      sim.fjLevert = (sim.fjLevert || 0) + Math.max(0, (sim.L.lager.tre || 0) - før); if (r.status && Object.values(r.status).some(q => q.går)) sim.fjGikk = (sim.fjGikk || 0) + 1;
      sim.sum = sim.sum || {}; sim.sum.fjern = { levert: sim.fjLevert, timer: sim.fjGikk || 0 };
    }
    O.STRATEGIER.kontrakter.time(sim);
  },
  // hver morgen: plankene, flisen og veden frakten har brakt til leiren, selges så langt markedet tar imot (som sagbruksdelen gjør i leiren)
  døgn(sim) {
    if (O.STRATEGIER.kontrakter.døgn) O.STRATEGIER.kontrakter.døgn(sim);
    if (!sim.fjF) return; const L = sim.L;
    for (const v of ['tre', 'ved', 'flis']) { const har = Math.floor(Math.max(0, L.lager[v] || 0) * 10) / 10, m = Marked.kanSelge(sim.M, v, har); if (!(m > 0)) continue;
      const kr = Math.round(m * Marked.pris(sim.M, v, Leir.MATERIALER[v].pris) * Marked.SALG); L.lager[v] -= m; Marked.selg(sim.M, v, m); sim.gi(kr, v === 'tre' ? 'planker' : v); }
  } });
O.leggTilDel({ id: 'fjernfabrikkTilfeldig', slutt(sim) { if (sim.tilfFør !== undefined) TILF.les(sim.tilfFør); } });
// kravet: sagbruket langt unna er dyrere (aggregat, frakt, stasjonerte folk) – det ender ikke over det nære sagbruket, men saga går
// og plankene kommer fram til leiren
O.leggTilKrav({ navn: 'fjernfabrikk', sjekk(RES) {
  const ut = [], med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor((b.length - 1) / 2)] : 0; };
  const F = RES.fjernfabrikk, N = RES.fabrikkbygg; if (!F || !N) return ut;
  const kF = med(F.map(r => r.slutt)), kN = med(N.map(r => r.slutt)), gikk = F.filter(r => r.sum && r.sum.fjern && r.sum.fjern.timer > 24).length;
  ut.push({ ok: gikk > F.length * .7, tekst: `«kontrakter + sagbruk 8 km unna»: saga gikk mer enn et døgn i ${gikk} av ${F.length} kjøringer` });
  ut.push({ ok: kF <= kN + 5e6, tekst: `«kontrakter + sagbruk 8 km unna» ender med ${O.mill(kF)} (medianen dag 30) mot ${O.mill(kN)} for det nære sagbruket – ikke mer (frakt, aggregat og stasjonerte folk koster)` });
  return ut;
} });
module.exports = {};
