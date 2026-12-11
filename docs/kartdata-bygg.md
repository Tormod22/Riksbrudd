# Hva kartdataene sier om byggene – og hva vi kan legge til (10. des 2026)

Brukeren: «før [Bygg Norge] så må vi komme opp med enda mer ting enn bare sykehjem og legevakt … hva sier kartdataen? Hvor nøyaktig
er den?» Dette er målingen og lista. Ingenting er bygget ennå.

## To kilder

1. **OpenStreetMap (ODbL)** – det spillet bruker i dag (`pipeline/fliser/bygninger.py`, release `kart-hus-17066de338e5`).
   Gir omrisset av bygget og de merkene frivillige har satt: `building=house/apartments/church/…`, `amenity=hospital/fuel/…`,
   `shop=*`, `brand`, takform, etasjer, farge. 4,19 mill. bygg i hele Norge.
2. **Matrikkelen – Bygningspunkt (Kartverket, CC BY 4.0)** – det offentlige registeret. Ett punkt per bygg med
   **bygningstype** (tresifret kode, SSB KLASS 31, 118 av kodene finnes i de fem kommunene under), status, om bygget er et
   **SEFRAK-bygg** (registrert gammelt bygg, oftest før 1900) eller **kulturminne**, og næringsgruppe. Ingen omriss, ingen navn.
   WFS-en `03_veg_bygg.py` brukte, svarer ikke lenger. Lastes ned per kommune eller for hele landet fra Geonorge
   (`POST https://nedlasting.geonorge.no/api/order`, metadataUuid `24d7e9d1-87f6-45a0-b38e-3447f8d7f9a1`, GML/SOSI/FGDB).
   Må krediteres «© Kartverket» i kildeteksten.

## Målt (±1 km rundt fem steder)

| Sted | Bygg i OSM | med matrikkelpunkt inni | OSM-typen stemmer med matrikkelen |
|---|---|---|---|
| Dombås | 1 020 | 95 % | 90 % |
| Bryne | 3 705 | 84 % | 76 % |
| Stavanger sentrum | 5 726 | 96 % | 85 % |
| Trondheim sentrum | 3 394 | 94 % | 74 % |
| Tromsø sentrum | 3 406 | 95 % | 81 % |

- OSM har nesten alle bygg (omrisset er godt, ofte fra flyfoto). Bare ca. 3 % står helt uten type.
- Men typen er grov: «bolig», «uthus», «leilighetsbygg», «næring». Det fine mangler:

| Slag (fem områder) | Matrikkelen | OSM i spillet |
|---|---|---|
| Sykehjem, aldershjem, bo- og service | 43 | 3 |
| Legekontor, legevakt, helsestasjon | 19 | 2 |
| Hotell | 85 | – (bare «næring») |
| Restaurant, kafé, gatekjøkken | 173 | – |
| Bedehus | 20 | – |
| Parkeringshus | 33 | – |
| Idrettshall, ishall, svømmehall | 13 | – |
| Jernbanestasjon | 9 | – |
| Bensinstasjon | 10 | (punktlaget) |

- I hele Norge har OSM-flisene bare **187** helsebygg. I fem kommuner alene har matrikkelen 424.
- Kirker og skoler telles flere ganger i OSM (hver fløy er et eget omriss) – matrikkelen har ett punkt per bygg.
- Gammelt: Stavanger kommune har 2 004 SEFRAK-bygg, Trondheim 908, Tromsø 531 – det OSM ikke vet noe om.

**Konklusjon:** omrisset fra OSM, typen fra matrikkelen. Bygg Norge bør hente matrikkelen for hele landet og gi hvert
OSM-omriss typen til punktet som ligger inni (flest punkter / største bygg vinner når det er flere). Navn og kjeder kommer
fortsatt fra OSM.

## Forslag til nye byggtyper (fra matrikkelens koder; ✱ = også i OSM)

**Bolig og opphold:** våningshus (113), rekkehus/kjedehus (131/133), terrassehus (135), store boligblokker (141–146),
studenthjem (152), boligbrakker (193), helårsbolig brukt som hytte (162), seterhus/sel/rorbu (171), skogskoie/gamme (172),
naust/sjøbu (183) ✱, anneks/garasje til hytte (182).

**Helse og omsorg:** sykehus (719) ✱, sykehjem (721) ✱, bo- og behandlingssenter/aldershjem (722), rehabilitering/kurbad (723),
legekontor/legevakt (731) ✱, helsestasjon (732), tannlege ✱, apotek ✱.

**Beredskap og stat:** politistasjon (821) ✱, brannstasjon/ambulanse (822) ✱, fyr/losstasjon (823), fengsel (819),
tilfluktsrom ✱, rådhus/kontor (311), bank/posthus (312), mediebygning (313), militært anlegg ✱ (`landuse=military`).

**Handel og mat:** kjøpesenter/varehus (321) ✱, butikk (322) ✱, bensinstasjon (323) ✱, messe/kongress (330), restaurant/kafé
(531) ✱, kantine/sentralkjøkken (532), gatekjøkken/kiosk (533) ✱, bakeri/slakter/apotek ✱ (shop-merker).

**Overnatting:** hotell (511) ✱, motell (512), pensjonat (521), vandrerhjem/turisthytte (522) ✱, utleiehytter/camping (524) ✱.

**Kultur, tro og idrett:** museum (641) ✱, bibliotek (642) ✱, kino/teater/konserthus (661) ✱, samfunnshus/grendehus (662),
idrettshall (651) ✱, ishall (652), svømmehall (653), tribune/garderobe (654), helsestudio (655), bedehus (672),
krematorium/gravkapell (673), moské/synagoge (674), kloster (675), offentlig toalett (840), monument (830).

**Skole:** barnehage (612) ✱, barneskole (613), ungdomsskole (614), videregående (616), universitet/høgskole (621) ✱,
laboratorium (623).

**Samferdsel:** jernbanestasjon (412) ✱, flyterminal/kontrolltårn (411) ✱, godsterminal (415), postterminal (416),
parkeringshus (431) ✱, hangar (439) ✱, trafikktilsyn, vektstasjon (441/449).

**Industri og drift:** fabrikk (211), verksted (212), renseanlegg (214) ✱, vannverk/pumpestasjon (216) ✱, kraftstasjon (221) ✱,
transformatorstasjon (223) ✱, lagerhall (231), kjøle- og fryselager (232), silo ✱.

**Landbruk og fiske:** fjøs/låve/silo (241) ✱, veksthus (243) ✱, oppdrettsanlegg/fiskebygg (244), naust/redskapshus for fiske (245).

**Fra OSM alene (ikke bygg):** telemaster og radiomaster (`man_made=mast/tower`), vindmøller (`power=generator`), demninger,
gruver (`landuse=quarry`), skytebaner, campingplasser, gravplasser (`landuse=cemetery`), havner og kaier (har), bensinstasjoner
(har), ladestasjoner (`amenity=charging_station`), brannkummer/vanntårn (`man_made=water_tower`), bunkere (`military=bunker`).

**Gammelt og verneverdig (matrikkelen):** SEFRAK-merket og kulturminne på bygget – kan gi eldre utseende, tømmer, høyere verdi
eller bedre funn ved leting.

## Hva som må til

1. Hente matrikkelen for hele landet (Geonorge, «landsdekkende», ca. 4 mill. punkter) i Actions – ikke herfra.
2. `bygninger.py`: kople punkt → omriss, ny egenskap `mt` (matrikkelkoden) og `sf` (SEFRAK/kulturminne), og `t` fra koden når
   OSM bare sier bolig/næring/yes.
3. Spillet: velg hvilke av typene over som får egen fasade, interiør og lut (først de som betyr noe i spillet: politi, brann,
   apotek, legekontor, sykehjem, hotell, restaurant, bensinstasjon, lagerhall, kjølelager, kraftstasjon, vannverk, tilfluktsrom).
4. Kildeteksten: «Bygningstyper © Kartverket (CC BY 4.0)».

## Gjort 10.–11. des 2026

- `pipeline/fliser/matrikkel.py` henter Matrikkelen for hele landet (4,26 mill. bygg) fra Geonorge – WFS-en er nede.
- Byggomrissene (release `kart-hus-14fb5f366b15`): 3,92 mill. av 4,19 mill. OSM-bygg fikk matrikkeltypen (93 %), 133 000 fikk ny
  type i spillet, helsebygg 187 → 8 535, 308 000 gamle bygg (SEFRAK). Felt i flisene: `mt` (koden) og `sf` (1 SEFRAK, 2 kulturminne).
- Norgeskartet (release `kart-norge-2023-531a10ecb301`, 137 blokker): vegtype i vektorflisene (gang- og sykkelveger, kanalisert veg,
  ramper, rundkjøringer, ferjer), byggpunkter 3,59 → 4,26 mill.
- Spillet: `spill/bygningstype.js` – navnet i panelet og plantegningen (126 koder), merknad for gamle bygg, merker på taket for politi,
  brann, tilfluktsrom, vannverk og kraft, og lut/leting etter typen. Faktorene er Claudes forslag.

## Gjort 11. des 2026

- `spill/husfunksjon.js`: bygg du tar over, gjør nytte etter typen (sykehus, legekontor, brannstasjon, politi/fengsel, vannverk, kraftstasjon,
  transformator, tilfluktsrom, radar, fyr/telebygg, bensinstasjon, kjølelager, samlingssted); hotell og lagerbygg får større tak.
- Innsiden og fasaden følger typen (`Bygningstype.klasse`): brannstasjonen er en vognhall med utrykningsbiler, politistasjonen kontorer,
  bedehus en kirkesal. Skilt over døra i 3D (`Bygningstype.skilt`).
- Krigskartet viser viktige bygg i tettstedet (`spill/viktigebygg.js`).
