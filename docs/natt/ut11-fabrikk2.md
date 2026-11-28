# ut11-fabrikk2 – stabil bransje og fabrikker lenger unna (28. nov)

Brukeren: «rett punktene som ikke er løst» (fra ut10-fabrikkbygg / ut10-fabrikkekte). Grenen `claude/ut11-fabrikk2` fra `claude/nattfiks`.
Alle tall er **Claudes forslag**.

## 1. Stabil bransje (samme type hver gang, også etter F5)
Feilen: en mathall ved Egersund (hus 6155, uten `ind` i husdataene) ble mølle i fem økter og steinknuser i én. Anslaget brukte høyden fra
den fineste kartflisa som tilfeldigvis var lest (hoydeVed / et annet nivå / 3D), tettheten `TETT` (som ikke finnes globalt – alltid 0 i
huspanelet, et annet tall i plantegningen) og kaiene/infrastrukturen bare hvis de var lest.

Nå (`spill/industri.js` + `spill/industri-visning.js`):
- **Faste kilder** (`Industri.omgFra(x, y, kilder)`, ren regel med test): høyden fra høydeflisene på ETT nivå (`Industri.STABIL.nivå` = 10,
  16 m; hentes selv med `hentFlis('hoyde', 10, …)`), INFRA, kaiene, og tettheten = hus innen 100 m fra husdataene (z13). Bygget selv slås opp
  i husdataene, så midten er den samme uansett hvem som spør (plantegningen brukte omrissets hjørne, huspanelet midten). Mangler noe, svarer
  regelen `{ mangler }` og visningen henter det som mangler.
- **Foreløpig svar**: til de faste kildene er lest, gis det gamle anslaget (som før) – men bare i økta, og bygget står i en venteliste som
  prøves hvert sekund. Blir det endelige svaret et annet, bygges plantegningens modell på nytt (`riksbrudd-industri`-hendelsen sendes).
  Plantegningen sier «(anslår – leser kartdataene …)», og **«Ta i bruk som fabrikk» venter** («Leser kartdataene for bygget …»), så en fabrikk
  aldri får en bransje som skifter.
- **Husket per bygg** i `localStorage` «riksbrudd-industri» = `{ v: 1, tag: HUS_TAG, hus: { nr: [type, x, y] } }` – for hele spilleren
  (bransjen hører til kartet, ikke til leiren; nye husdata = ny tag = tomt). Høyst 4000 bygg. Etter F5 brukes det huskede svaret straks.
  `Industri.forInfo` spør først `Industri.fast(info)`: en **overtatt fabrikk sin lagrede bransje** (`FabrikkbyggSpill.bransjeFor`; eldre lagring
  uten `ind`: bransjen fra maskinen), så det huskede svaret – derfor sier hallen i plantegningen, huspanelet, 3D-interiøret og fabrikken det samme.
- INFRA/kaier som ikke kommer innen 40 s (testsiden, nettet nede) regnes som tomme; svaret huskes, så det skifter ikke når de kommer senere.
- `IndustriSpill.cache.delete(i)` glemmer også det huskede svaret (vaktene rydder prøvebyggene slik). Nye: `IndustriSpill.fastOmg`, `lager()`,
  `lesLager()`, `glemAlt()`, `foreløpig(i)`.

**Prøvd på ekte bygg** (`/rogaland` via dev.py, scratchpad `natt/ut11-fabrikk2/egersund/eg.js`, leiren 600 m fra mathallen):
de første sekundene «sagbruk» (foreløpig, knappen venter), så **mølle (7)** i panelet, hallen og lagringen; F5: mølle straks (før dataene er
lest); to helt nye profiler: foreløpig «sagbruk», endelig **mølle** begge ganger. Tatt over som fabrikk: bransje 7 lagret; etter F5 fortsatt 7.

## 2. Fabrikker lenger unna (1,5–15 km)
`Fabrikkbygg.kanTa` gir nå `{ ok, fjern: true }` mellom `maksAvstand` (1,5 km) og `fjernMaks` (15 km). Reglene i ny fil **`spill/fjernfabrikk.js`**
(uten DOM, test i `test_fabrikkbygg.js` del 8): fabrikken er en egen liten «leir» (`F.L`, `Leir.ny()`) med maskinene, eget lager, eget
drivstoff – maskinene havner IKKE i leirens `L.bygg`.
- **(a) Stasjonerte folk**: ved overtaket lages en utpost (`Utpost.lag`, spill/utpost.js – folkene reiser dit én gang og bor der). Bare de
  driver fabrikken: `U.nå.arbeider` fra folkgangen = arbeidskraften. De setter også maskinene, aggregatet og kjelen i stand (ett lag, ×1,5 med
  tre eller flere). Knappen «Send 2 folk dit» tar to ledige (helst fra «Maskiner»/«fri»), og leiren beholder alltid noen.
- **(b) Egen strøm**: aggregat (3,5 mill.) + dieseltank (1,5 mill.) – samme bygg og priser som i leiren; **fyrkjele** (4 mill.) som brenner flisen
  fra saga (30 kW, ingen diesel); eller «Koble til strømnettet» (400 000 kr) som bare gir strøm så lenge nettet virker (`Leir.nettKW`).
  `Leir.steg` regnes på fabrikkens egen leir (krokene `hviler`/`nettKW`/`maskinKW` byttes mens den regner). Fyrkjelen brenner bare når en
  maskin vil gå (ellers brant den opp flisen mens saga sto, og saga fikk aldri strøm – funnet i økonomitesten).
- **(c) Frakt**: varene samles i fabrikkens lager. En tur starter når 3 m³ varer venter, råvaren holder under 6 t, eller dieselen er under 40 %:
  ledig lastebil/tømmerbil fra leiren (20 m³ + 2000 l, 9 m/s i snitt + 20 min lasting i hver ende) eller de stasjonerte som bærere (0,25 m³ og
  20 l per person, 1,1 m/s, høyst halvparten av dem). Varene legges i leirens lager (`Leir.leggInn`; det som ikke får plass blir med tilbake),
  råvare (to ganger 6 t) og diesel lastes i leiren og kjøres ut. Ingen bil kjører synlig i kartet – turen regnes (se «ikke gjort»).
- **Fiender** innen 120 m skader maskinene (8 %/t per lag, som i leiren), og **røvere** (bare i et ekte spill, `!navigator.webdriver ||
  FabrikkbyggSpill.test`) kan ta 35 % av varene og skade en maskin (sjanse 10 % per døgn når over 4 m³ ligger der; en firedel med minst tre der).
- **Panelet** (raden i plantegningen og «Fabrikkbygg» i fanen Produksjon): «Din fabrikk (6 km unna)», maskinene, **Mangler: …** i oransje
  («ingen stasjonerte folk», «de stasjonerte folkene er på vei», «ingen strøm ved fabrikken», «tom for diesel ved fabrikken», «fyrkjelen
  trenger flis …», «ingen tømmer ved fabrikken (heller ikke i leiren)», «venter på frakt», «frakt på vei (12 min til leiren)»), en linje med
  folk/strøm/frakt/lager og knappene. Kartet: «Din fabrikk · Mølle – de stasjonerte folkene er på vei».
- Lagres i «riksbrudd-fabrikkbygg» (hus[nr].fjern = `Fjernfabrikk.tilJSON`), lest inn ved F5 (prøvd). «Gi opp» legger ned utposten.
- Kommandolaget: `{ type: 'fabrikkbygg', hus, handling: 'aggregat' | 'drivstofftank' | 'fyrkjele' | 'nett' | 'folk' }`.

## Økonomitesten
Ny strategi i `okosim-fabrikk.js`: **«kontrakter + sagbruk 8 km unna»** (fire rekrutter stasjonert, fyrkjele ved fabrikken, tømmerbil, to på
hogst i leiren; starter først når kassa tåler dobbelt så mye; slår av saga når kassa ikke tåler ti døgn). Krav: saga går mer enn et døgn i
minst 70 % av kjøringene (58 av 60), og den ender ikke over det nære sagbruket (90,5 mot 105,2 mill.). Blakk 7 % (høyst 10 %). **Båndet er lagret**
(`OKO_NYTT_BAND=1`) – også «kontrakter + overtatt sagbruk» fikk sitt bånd skrevet på nytt (små endringer, innenfor båndet).
FUNN (gjelder alle): `Tilfeldig.verden` (Selskap.lever trekker motangrep fra den) fortsetter fra kjøring til kjøring, så en ny strategi
flytter svarene for alle som kjøres etter – selvtesten «uten det lette tilbudet» i okosim-penger.js gikk over grensen (10 %). Å sette strømmen
per kjøring i okosim.js ble prøvd, men da falt to andre krav (eksporten, den selvtesten) – de er stilt inn etter dagens rekkefølge. Løsning her:
strategien setter strømmen tilbake etter hver kjøring (delen «fjernfabrikkTilfeldig»), så de andre får samme svar som før. **Bør rettes i
okosim.js** (frø per kjøring) og kravene stilles på nytt – den som eier økonomitesten.
Funn 2: et sagbruk langt unna på **diesel** taper penger (diesel 3000 kr/l: 15 kW ≈ 13 500 kr/t mot plankene) – med fyrkjele går det i null.

## Filer
- Nye: `spill/fjernfabrikk.js`, `pipeline/fliser/test_industristabil.js`, `pipeline/fliser/vakter/ut11-fabrikk2.js`, dette notatet, hjelpen.
- Endret (eies av ut8/ut10, videreført her): `spill/industri.js` (forInfo spør `fast`/`husk`; `omgFra`, `STABIL`, lagringshjelpere),
  `spill/industri-visning.js` (faste kilder, venteliste, lagring), `spill/fabrikkbygg.js` (bare `REGLER.fjernMaks` og én linje i `kanTa` –
  tabellen bransje→maskin er ikke rørt), `spill/fabrikkbygg-visning.js` (bransjeFor, fjerne fabrikker, rad, simulering, lagring),
  `pipeline/fliser/test_fabrikkbygg.js` (2,5 km er nå «fjern», 20 km for langt; del 8), `pipeline/fliser/vakter/ut10-fabrikkbygg.js` (selvtesten
  «for langt» bruker 20 km), `pipeline/fliser/okosim-fabrikk.js`, `pipeline/fliser/okonomitest-band.json`.
- Fellesfil: `site/dovre-fliser/index.html` – én skript-tagg `spill/fjernfabrikk.js` mellom `fabrikkbygg.js` og `fabrikkbygg-visning.js`
  (+ versjon.py).

## Prøvd
- `test_industristabil.js`, `test_fabrikkbygg.js`, test_industri, test_produksjon, test_fabrikk, test_kjeder, test_maskiner,
  test_fabrikkmaskiner, test_kommando, test_plantegning, test_interior, test_leir – ok. Økonomitesten ok.
- Vaktene ut11-fabrikk2, ut10-fabrikkbygg, ut9-industri2, ut8-industri ok på PC og mobil (Dovre-testsiden; også etter 30 s ventetid, da
  den faste veien brukes), og i 3D (ut11 33 s etter at ventingen på plantegningen ble tatt bort i 3D; ut10-fabrikkbygg tok 414 s i 3D –
  den venter på plantegningsmodeller som ikke bygges i 3D, ikke rettet her). Feil med vilje: `Industri.fast` uten fabrikkens bransje + `kanTa` uten `fjern` -> vakta feilet på ni punkter,
  testen på to.
- Bilder (scratchpad `natt/ut11-fabrikk2/`): `pc-1…5`, `mob-1…5` (Dovre-prøvehus 6 km unna: knappen, «Mangler», kartet, fanen Produksjon),
  `egersund/pc-1-fjern-knapp.png`, `pc-2-fjern-tatt.png`, `pc-3-ny-profil-mathall.png` (ekte bygg).

## Ikke gjort / begrensninger
- Frakten er regnet, ikke kjørt: lastebilen blir stående i leiren (den telles som opptatt mens turen pågår). Kjøretøyoppdrag (k.oppdrag)
  med ekte kjøring er ikke koblet på.
- Røvere/rivaler går ikke selv mot fabrikken; fiender som kommer innen 120 m gjør skade, og «røvere» er en hendelse med sjanse.
- Maskinene i en fabrikk lenger unna animeres ikke i 3D (Maskiner.LIV leser ProduksjonSpill.status, som bare har leirens maskiner), og
  fiskemottaket der teller ikke for båtene (kjeder-visning.js ser bare leiren).
- Fanen Produksjon sier fortsatt «Ingen maskiner ennå» øverst når den eneste fabrikken ligger langt unna (seksjonen «Fabrikkbygg» står lenger ned).
- De første sekundene etter oppstart (kartdataene leses) er typen foreløpig; knappen venter, men huspanelet kan vise den foreløpige typen
  et øyeblikk.
