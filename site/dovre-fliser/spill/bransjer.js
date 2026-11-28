/* BRANSJER – det de nye varene fra gass, kraft, verft, bryggeri og kjemi brukes til (28. nov, ut11-bransjer). Regler uten DOM
 * (Node: require('./bransjer'); nettleser: globalThis.Bransjer – lastes rett etter fabrikkbygg-visning.js). Visningen: spill/bransjer-visning.js.
 * Brukeren: «rett punktene som ikke er løst» – bransjene gass, kraft, verft, bryggeri og kjemi hadde ingen produksjonsregel, så et slikt
 * industribygg kunne bare tas over som lager eller verksted.
 *
 * MASKINENE står i spill/produksjon.js (REGLER.maskiner: gassanlegg, kraftstasjon, verft, bryggeri, kjemianlegg) og går med de samme reglene
 * som saga (folk på «Maskiner», strøm, råvare inn og vare ut gjennom lageret, slitasje). Industribyggene tas i bruk som fabrikk med
 * spill/fabrikkbygg.js (bransje -> maskin); gass, bryggeri og kjemi kan også bygges i egen hall (byggesettet: bs_kompressor, bs_bryggekjele,
 * bs_reaktor). Her står det som skjer med varene etterpå:
 *  - PROPAN (t) fra gassanlegget fyrer aggregatene: det fylles på leirens tank som diesel (1 t propan = REGLER.propan.liter l) når tanken har
 *    plass. Det som ikke får plass, blir liggende i lageret og kan selges.
 *  - STRØM fra kraftstasjonen går rett inn i leirens nett (Produksjon: «gir», som fyrkjelen – men ingen varme).
 *  - SJARKER (stk.) fra verftet: en ferdig sjark i lageret sjøsettes når du kjøper en sjark ved en kai (kjøpet tar båten i stedet for pengene).
 *  - ØL (kasser) fra bryggeriet: leiren tar det den drikker inn i hyllene (tinglageret, tingen «øl» – moral); resten selges.
 *  - MEDISIN (kasser) fra kjemianlegget: sykestua og hyllene får smertestillende (tingen «smertestillende» – raskere heling); resten selges.
 *  - RÅVARENE: oljen fra basen og kornet fra byene kom bare til leirer med raffineri eller mølle (kjeder-visning.js). Leirer med gassanlegg/
 *    kjemianlegg eller bryggeri får dem nå også (trengerOlje / trengerKorn).
 * ALLE TALL ER CLAUDES FORSLAG (REGLER).
 */
(function (rot) {
  'use strict';
  const tall = v => (Number.isFinite(+v) ? +v : 0);

  const REGLER = {
    // propan: like mye strøm som så mange liter diesel per tonn (spillets dieselskala: raffineriet gir 80 l av et tonn råolje)
    propan: { liter: 100 },
    // øl og medisin: hvor mange ting én kasse er, hvilken ting i katalogen (spill/ting.js), og hvor mange leiren vil ha i hyllene per person
    // (det som er over, blir liggende i lageret til salg)
    øl: { ting: 'øl', perKasse: 24, perPerson: 3 },
    medisin: { ting: 'smertestillende', perKasse: 20, perPerson: .5, minst: 4 },
    // sjark fra verftet: båttypen den blir når den sjøsettes (spill/sjo.js TYPER)
    båt: { type: 'sjark', perStk: 1 },
    // høyst så mange kasser flyttes inn i hyllene i timen (folkene bærer dem)
    bærPerTime: 6,
  };
  // maskintypene (Produksjon) – og hvilke bransjer (Industri.IND) de hører til
  const MASKINER = { gassanlegg: 4, verft: 9, kraftstasjon: 10, bryggeri: 13, kjemianlegg: 14 };
  const VARER = { propan: 'gassanlegg', båt: 'verft', øl: 'bryggeri', medisin: 'kjemianlegg' };

  // bygget er (eller har) maskintypen mt: vanlige maskiner, deler i byggesettet og fabrikkbygg (maskinType i Leir.BYGG)
  const er = (LB, b, mt) => !!b && (b.type === mt || !!(LB && LB.BYGG && LB.BYGG[b.type] && LB.BYGG[b.type].maskinType === mt));
  const finnes = (LB, L, mt) => !!(L && Array.isArray(L.bygg) && L.bygg.some(b => er(LB, b, mt)));
  // råvarene: olje fra basen når leiren har gassanlegg eller kjemianlegg, men ikke raffineri (kjeder-visning tar seg av det da)
  const trengerOlje = (LB, L) => (finnes(LB, L, 'gassanlegg') || finnes(LB, L, 'kjemianlegg')) && !finnes(LB, L, 'raffineri');
  // korn fra byene når leiren har bryggeri, men ikke mølle
  const trengerKorn = (LB, L) => finnes(LB, L, 'bryggeri') && !finnes(LB, L, 'mølle');

  // propanen i lageret på tanken (kap = tankens plass i liter). Gir { tonn, liter } som ble flyttet.
  function propanTilTank(L, kap) {
    const har = tall(L && L.lager && L.lager.propan), lpt = REGLER.propan.liter; if (!(har > 1e-9)) return { tonn: 0, liter: 0 };
    const rom = Math.max(0, tall(kap) - tall(L.drivstoff)), liter = Math.min(har * lpt, rom); if (!(liter > 1e-9)) return { tonn: 0, liter: 0 };
    const tonn = liter / lpt; L.lager.propan = Math.max(0, har - tonn); L.drivstoff = tall(L.drivstoff) + liter; return { tonn, liter };
  }
  // hvor mange kasser av varen (øl | medisin) som bæres inn i hyllene nå: o = { iLager (kasser), iHylla (ting), personer, timer }.
  // Gir { kasser, ting } (heltall kasser; ting = kasser × perKasse)
  function tilHylla(vare, o) {
    const R = REGLER[vare]; if (!R || !o) return { kasser: 0, ting: 0 };
    const vil = Math.max(R.minst || 0, Math.ceil(tall(o.personer) * R.perPerson)), mangler = vil - tall(o.iHylla); if (!(mangler > 0)) return { kasser: 0, ting: 0 };
    const maksBær = Number.isFinite(o.timer) ? Math.max(1, Math.floor(REGLER.bærPerTime * Math.max(0, o.timer) + 1e-9)) : Infinity;
    const kasser = Math.min(Math.floor(tall(o.iLager) + 1e-9), Math.ceil(mangler / R.perKasse), maksBær);
    return kasser > 0 ? { kasser, ting: kasser * R.perKasse } : { kasser: 0, ting: 0 };
  }
  // sjøsetting: tar en sjark fra lageret (true) – ellers false
  function taBåt(L) { const n = tall(L && L.lager && L.lager.båt); if (n + 1e-9 < REGLER.båt.perStk) return false; L.lager.båt = Math.max(0, n - REGLER.båt.perStk); return true; }
  // hvor langt verftet har kommet på neste sjark (0–1)
  const påBåt = L => { const n = tall(L && L.lager && L.lager.båt); return n - Math.floor(n + 1e-9); };
  // linjen i fanen Produksjon / panelet: hva varen brukes til
  const BRUK = {
    propan: 'fyrer aggregatene (1 t = 100 l diesel) – fylles på tanken når den har plass',
    båt: 'en ferdig sjark sjøsettes når dere kjøper en sjark ved en kai (kjøpet tar båten i stedet for pengene)',
    øl: 'leiren tar det den drikker inn i hyllene (moral), resten kan selges',
    medisin: 'sykestua og hyllene får smertestillende (raskere heling), resten kan selges',
    kraft: 'strømmen går rett i leirens nett – ingen diesel',
  };

  const api = { REGLER, MASKINER, VARER, BRUK, er, finnes, trengerOlje, trengerKorn, propanTilTank, tilHylla, taBåt, påBåt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else rot.Bransjer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
