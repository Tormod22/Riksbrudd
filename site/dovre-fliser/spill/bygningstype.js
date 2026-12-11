// Bygningstypen fra Matrikkelen (Kartverket, CC BY 4.0) – regler uten DOM (test: pipeline/fliser/test_bygningstype.js).
// Brukeren 10. des: «Sier kartdataen at dette er et sykehus, legevakt, bensinstasjon?» – OSM-omrisset har ofte bare «bygg»;
// byggjobben (pipeline/fliser/bygninger.py + matrikkel.py) legger matrikkelens kode på omrisset: e.mt = bygningstypen (NS 3457,
// tre sifre), e.sf = 1 SEFRAK-bygg (registrert gammelt bygg, oftest før 1900) / 2 kulturminne. Se docs/kartdata-bygg.md.
//
// navn(e)        navnet i panelet («Politistasjon»), null uten kode
// husk(i, e)     byggets nummer -> koden (settes når 3D/2D lager bygget), av(i) leser den – så luten og letingen, som bare har
//                nummeret, kan bruke den
// lut(mt)        faktorer på kategoriene i skapene (lut.js: mat, fersk, drikke, medisin, våpen, ammo, utstyr, sekk)
// leting(mt, sf) faktorer på funnet ved «Let gjennom huset» (leting.js: mat, tre, betong, stål, diesel, penger)
// Alle faktorene er Claudes forslag.
(function (rot) {
  const NAVN = {
    111: 'Enebolig', 112: 'Enebolig med sokkelleilighet', 113: 'Våningshus', 121: 'Tomannsbolig', 122: 'Tomannsbolig', 123: 'Våningshus (tomannsbolig)',
    124: 'Våningshus (tomannsbolig)', 131: 'Rekkehus', 133: 'Kjedehus', 135: 'Terrassehus', 136: 'Småhus med flere boliger',
    141: 'Boligblokk (2 etasjer)', 142: 'Boligblokk (3–4 etasjer)', 143: 'Boligblokk (5 etasjer eller flere)', 144: 'Bygård (2 etasjer)',
    145: 'Bygård (3–4 etasjer)', 146: 'Bygård (5 etasjer eller flere)', 151: 'Bo- og servicesenter', 152: 'Studentbolig', 159: 'Bofellesskap',
    161: 'Hytte', 162: 'Bolig brukt som hytte', 163: 'Våningshus brukt som hytte', 171: 'Seterhus, sel eller rorbu', 172: 'Koie eller gamme',
    181: 'Garasje eller uthus', 182: 'Uthus ved hytte', 183: 'Naust eller sjøbu', 193: 'Boligbrakke', 199: 'Annen bolig',
    211: 'Fabrikk', 212: 'Verksted', 214: 'Renseanlegg', 216: 'Vannverk eller pumpestasjon', 219: 'Industribygg', 221: 'Kraftstasjon',
    223: 'Transformatorstasjon', 229: 'Energibygg', 231: 'Lagerhall', 232: 'Kjøle- og fryselager', 233: 'Silo', 239: 'Lagerbygg',
    241: 'Fjøs eller låve', 243: 'Veksthus', 244: 'Fiskebruk eller oppdrett', 245: 'Redskapshus for fiske', 248: 'Fiskeribygg', 249: 'Landbruksbygg',
    311: 'Kontorbygg eller rådhus', 312: 'Bank eller posthus', 313: 'Mediehus', 319: 'Kontorbygg', 321: 'Kjøpesenter', 322: 'Butikk',
    323: 'Bensinstasjon', 329: 'Forretningsbygg', 330: 'Messe- og kongressbygg', 411: 'Flyterminal eller kontrolltårn',
    412: 'Jernbanestasjon', 415: 'Godsterminal', 416: 'Postterminal', 419: 'Terminalbygg', 429: 'Telebygg', 431: 'Parkeringshus',
    439: 'Garasje eller hangar', 441: 'Trafikkstasjon', 449: 'Vegstasjon', 511: 'Hotell', 512: 'Motell', 519: 'Hotell', 521: 'Pensjonat',
    522: 'Turisthytte eller vandrerhjem', 523: 'Ferieleiligheter', 524: 'Utleiehytte', 529: 'Overnattingssted', 531: 'Restaurant eller kafé',
    532: 'Kantine eller storkjøkken', 533: 'Gatekjøkken eller kiosk', 539: 'Spisested', 611: 'Lekeplassbygg', 612: 'Barnehage',
    613: 'Barneskole', 614: 'Ungdomsskole', 615: 'Barne- og ungdomsskole', 616: 'Videregående skole', 619: 'Skole',
    621: 'Universitet eller høgskole', 623: 'Laboratorium', 629: 'Forskningsbygg', 641: 'Museum', 642: 'Bibliotek',
    643: 'Dyrepark eller botanisk hage', 649: 'Museum eller bibliotek', 651: 'Idrettshall', 652: 'Ishall', 653: 'Svømmehall',
    654: 'Tribune og garderobe', 655: 'Treningssenter', 659: 'Idrettsbygg', 661: 'Kino, teater eller konserthus', 662: 'Samfunnshus',
    663: 'Diskotek', 669: 'Kulturhus', 671: 'Kirke eller kapell', 672: 'Bedehus', 673: 'Gravkapell', 674: 'Moské eller synagoge',
    675: 'Kloster', 679: 'Religiøst bygg', 719: 'Sykehus', 721: 'Sykehjem', 722: 'Aldershjem', 723: 'Rehabiliteringssenter',
    729: 'Sykehjem', 731: 'Legekontor eller legevakt', 732: 'Helsestasjon', 739: 'Helsebygg', 819: 'Fengsel', 821: 'Politistasjon',
    822: 'Brannstasjon', 823: 'Fyr eller losstasjon', 824: 'Radarstasjon', 825: 'Tilfluktsrom', 829: 'Beredskapsbygg', 830: 'Monument',
    840: 'Offentlig toalett',
  };
  const mellom = (k, a, b) => k >= a && k <= b;
  // skapene (lut.js KLASSER[kl].kat ganges med disse)
  function lut(mt) {
    const k = +mt || 0; if (!k) return null;
    if (k === 821 || k === 819) return { våpen: 4, ammo: 5, utstyr: 2, medisin: 1.5 };
    if (k === 822) return { medisin: 4, utstyr: 3 };
    if (k === 825 || k === 829 || k === 824) return { mat: 3, drikke: 3, medisin: 2, utstyr: 2 };
    if (mellom(k, 721, 729) || k === 151) return { medisin: 4, mat: 1.5 };
    if (mellom(k, 731, 739)) return { medisin: 5 };
    if (k === 323) return { drikke: 3, mat: 2, utstyr: 1.5 };
    if (mellom(k, 511, 529)) return { mat: 1.5, drikke: 2.5 };
    if (mellom(k, 531, 539)) return { mat: 3, fersk: 2.5, drikke: 2 };
    if (k === 232) return { mat: 3, fersk: 3 };
    if (k === 233) return { mat: 2 };
    if (mellom(k, 244, 248)) return { utstyr: 2.5, mat: 1.5 };
    if (k === 212 || k === 183) return { utstyr: 3 };
    if (k === 216 || k === 214) return { drikke: 3, utstyr: 2 };
    if (k === 411 || k === 412 || k === 419) return { drikke: 2, mat: 1.5, sekk: 2 };
    if (mellom(k, 651, 659)) return { drikke: 2, medisin: 1.5, sekk: 1.5 };
    if (mellom(k, 161, 172)) return { våpen: 2, ammo: 2, utstyr: 1.5 };
    return null;
  }
  // «Let gjennom huset» (leting.js f.mat, f.tre … ganges med disse); sf: SEFRAK-bygg har mer gammelt tømmer
  function leting(mt, sf) {
    const k = +mt || 0; let f = null;
    if (k === 312) f = { penger: 4 };
    else if (k === 323) f = { diesel: 6, mat: 1.5 };
    else if (k === 232) f = { mat: 3 };
    else if (k === 233 || k === 241) f = { mat: 1.5, tre: 1.5 };
    else if (k === 825 || k === 829) f = { mat: 4, diesel: 2 };
    else if (k === 821) f = { penger: 1.5, stål: 1.5 };
    else if (k === 822 || k === 431) f = { diesel: 2.5 };
    else if (mellom(k, 221, 229) || k === 211 || k === 219) f = { stål: 2 };
    else if (mellom(k, 244, 248)) f = { mat: 2, diesel: 1.5 };
    else if (mellom(k, 531, 539)) f = { mat: 2.5 };
    else if (k === 321) f = { mat: 1.5, penger: 1.5 };
    if (sf & 1) f = { ...(f || {}), tre: ((f && f.tre) || 1) * 1.3 };
    return f;
  }
  const navn = e => (e && NAVN[e.mt]) || null;
  // tillegg i panelet: gammelt bygg / kulturminne
  const merknad = e => !e ? '' : (e.sf & 2 ? 'kulturminne' : e.sf & 1 ? 'gammelt bygg (SEFRAK, oftest før 1900)' : '');
  const KART = new Map();
  function husk(i, e) { if (i == null || !e || !(e.mt || e.sf)) return; if (KART.size > 60000) KART.clear(); KART.set(i, { mt: e.mt || 0, sf: e.sf || 0 }); }
  const av = i => KART.get(i) || null;
  // Klassen for innsiden og fasaden (hus3d, plantegningen, 2D) når typen fra OSM leder feil: «offentlig bygg» (t 3) ble skole med
  // klasserom også for politistasjoner, brannstasjoner og bedehus (sett 11. des: brannstasjonen i Stavanger hadde «Klasserom»).
  // null = bruk regelen fra t som før. Små bygg (under 40 m²) beholder sin klasse. Claudes forslag.
  const KLASSE = {};
  const sett = (kl, ...koder) => { for (const k of koder) KLASSE[k] = kl; };
  sett('kontor', 311, 312, 313, 319, 641, 642, 649, 661, 662, 663, 669, 674, 819, 821, 824);
  sett('lager', 415, 416, 431, 439, 441, 449, 822, 825, 829);
  sett('industri', 214, 216, 221, 223, 229);
  sett('leil', 511, 512, 519, 521, 522, 523, 529);
  sett('butikk', 531, 532, 533, 539);
  sett('hangar', 651, 652, 653, 659);
  sett('kirke', 672, 673, 675, 679);
  sett('terminal', 411, 412, 419);
  // (11. des, Ingrid r3 #12: sykehuset i Egersund hadde bare «Kontor» i plantegningen – OSM kalte det et vanlig stort bygg) helsebyggene
  sett('sykehus', 719, 723); sett('sykehjem', 721, 722, 729); sett('legevakt', 731, 732, 739);
  function klasse(mt, A) { const kl = KLASSE[+mt || 0]; return kl && !(A < 40) ? kl : null; }
  // Skiltet over døra i 3D for bygg folk kjenner igjen (index.html skilt3d): [tekst, bakgrunn, skrift]. Claudes forslag.
  const SKILT = {
    mt821: ['POLITI', '#f3f3f1', '#1d3a8a'], mt822: ['BRANNSTASJON', '#b3121b', '#ffffff'], mt719: ['SYKEHUS', '#ffffff', '#b3121b'],
    mt731: ['LEGEVAKT', '#ffffff', '#1f6a3a'], mt732: ['HELSESTASJON', '#ffffff', '#1f6a3a'], mt721: ['SYKEHJEM', '#efeadf', '#3c4a3a'],
    mt511: ['HOTELL', '#1c2b40', '#e8d9a8'], mt521: ['PENSJONAT', '#2b2420', '#e8d9a8'], mt522: ['TURISTHYTTE', '#7a1f1a', '#ffffff'],
    mt531: ['KAFÉ', '#2e2a26', '#f0e2c0'], mt533: ['GATEKJØKKEN', '#c8901c', '#1a1a1a'], mt312: ['BANK', '#16324f', '#ffffff'],
    mt412: ['STASJON', '#1d2b3a', '#ffffff'], mt641: ['MUSEUM', '#e9e4d8', '#2a2a2a'], mt642: ['BIBLIOTEK', '#e9e4d8', '#2a2a2a'],
    mt651: ['IDRETTSHALL', '#1f3d6b', '#ffffff'], mt652: ['ISHALL', '#1f3d6b', '#ffffff'], mt653: ['SVØMMEHALL', '#13607a', '#ffffff'],
    mt612: ['BARNEHAGE', '#f2d24b', '#2a2a2a'], mt613: ['SKOLE', '#e9e4d8', '#2a2a2a'], mt825: ['TILFLUKTSROM', '#f28c00', '#1a2a6c'],
    mt662: ['SAMFUNNSHUS', '#e9e4d8', '#2a2a2a'], mt819: ['FENGSEL', '#3a3a3a', '#f3f3f1'],
  };
  const SKILT_AV = { 729: 721, 722: 721, 723: 719, 739: 731, 512: 511, 519: 511, 529: 511, 532: 531, 539: 531, 614: 613, 615: 613, 616: 613, 619: 613, 659: 651, 829: 825 };
  function skilt(mt) { const k = +mt || 0; if (!k) return null; const n = 'mt' + (SKILT_AV[k] || k); return SKILT[n] ? n : null; }
  const KILDE = 'Bygningstype: © Kartverket, Matrikkelen (CC BY 4.0)';
  const api = { NAVN, KLASSE, SKILT, navn, merknad, lut, leting, husk, av, klasse, skilt, KILDE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  rot.Bygningstype = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
