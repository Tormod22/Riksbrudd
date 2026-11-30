# ut13-fs-strid – de andre spillerne inne i spillet (flerspiller F1, hjelper C, 30. nov)

Plan: `docs/plan-flerspiller.md` kapittel 9.1 og 9.3. Grensesnitt 1 i FS-BRIEF: `window.Spillere` i `spill/spillere.js`.
Hjelper B kobler det til nettet; her er det prøvd ved å kalle API-et direkte i siden.

## Hva som er laget

`site/dovre-fliser/spill/spillere.js` (én fil): reglene øverst uten DOM (`module.exports` i Node), visningen nederst (`window.Spillere`).
Lastes rett etter `merker.js` i `index.html`.

### API-et (grensesnitt 1)
- `Spillere.sett(id, info, utsnitt)` – info `{ navn, selskap, farge, på, forhold: 'fred'|'krig'|'allianse' }`, utsnitt som i 9.3
  (`{ lag: [{ nid, navn, x, y, mål, menn, hp, type? }], kjøretøy: [{ nid, type, x, y, mål }], leir: { x, y, bygg: [{ id, type, x, y, ret, nivå, hp }] } | null }`).
  Lagene blir spøkelser i `ENHETER` (side `'sp:' + id`, `s.spøkelse = true`, `s.spiller = id`, `s.nid` = eierens nid, navnet «1. lag (Ola)» og
  « · borte» når spilleren ikke er pålogget). Nye posisjoner glir på 0,6 s (en `setInterval` på 50 ms som stopper seg selv når ingenting glir;
  hopp over 2,5 km = ny plass straks). Lag som ikke er med i et nytt utsnitt, tas ut (også `valgt`). Mennene: `menn` levende, `hp` = summen –
  friske først, så sårede (0,5). `utsnitt = null/undefined` endrer bare info (farge, på, forhold). `leir: null` tar bort leiren; mangler feltet, står den.
  Kjøretøyene ligger i en egen liste (IKKE i `KJORETOY` – da ville kjøringen, dieselen og økonomien regnet dem).
  Målt: 0,02–0,05 ms per kall med 12 lag, 4 kjøretøy og 40 bygg (vakta).
- `Spillere.fjern(id)`, `Spillere.alle()` → `[{ id, navn, farge, på, forhold }]`, `Spillere.spiller(id)` (lesing, til panelene).
- `Spillere.fiende(a, b)` – lag eller sider. Blå/rød/grønn som før (ulike sider). `sp:x` mot blå: bare ved **krig** og når spilleren er
  **pålogget** (borte = vernet, som i 9.1). `sp:x` mot rød/grønn og mot andre `sp:y`: aldri.
- `Spillere.utsnitt()` – eget utsnitt i formen fra 9.3: egne lag (side blå, ikke leirvakta, karakteren med `type: 'karakter'`), egne kjøretøy,
  leiren fra `OppstartSpill.tilstand().leir` + `LeirSpill.tilstand().bygg` (gjerder/veger tas ikke med). Hele meter, hp med én desimal, `ret`/`hp`
  på bygg med to. nid fra `Kommando.nid` (gir laget en nid om det mangler). Ca. 0,9 KB for fem lag, fire kjøretøy og ett bygg.
- `Spillere.påSkade(fn)` – `fn({ til, mål: { lag: nid } | { bygg: id }, treff, fra })`, `fra` = skytterens nid. Gir en funksjon som tar lytteren bort.
- `Spillere.brukSkade(m)` – en innkommende `skade`: eget lag (finnes på nid) får treffene med SAMME regel som når Ravnsund treffer
  (`simulering().treff` = den utskilte delen av kamprunden: fordelTreff, treffLogg, ny lagfører, «slått ut»); eget bygg får `Leir.skade`
  (`REGLER.byggPerTreff` = 0,02 helse per treff), `LeirSpill.oppdater3d()` når det er ødelagt, `LeirSpill.lagre()`. Loggen: «1. lag, Dombås ble
  beskutt av Nordfjell AS.» (høyst hvert 20. s per lag) / «Brakke ble beskutt av … (82 % helse).» / «… er ødelagt av …!».
  Skuddstreken tegnes fra spøkelseslaget når det finnes, og skytteren står i `skyterPå` til neste kamprunde (stridsregelen «bare svar»).
  Hvem som skjøt: `m.fra` (spillerens id fra tjeneren; `m.av`/`m.spiller` går foran); skytterlaget: `m.fraLag`.
  En skade fra en spiller vi vet er i fred/allianse, avvises lokalt (forsvar i dybden – tjeneren skal ha stoppet den).
- `sidefarge('sp:x', 'farge'|'lys'|'sti')` gir spillerens farge (`Spillere.farge`): `info.farge` = lys (figurene), mørk = ×0,7 (merkene),
  sti = lysnet rgba; borte = grått `#8a8a82`. `Merker.forhold('sp:x')` = 'fiende' i krig, 'eget' (vennlig merke) i allianse, ellers 'nøytral'.

### Kamp mellom spillere
- **Kamprunden** (`spill/simulering.js`): nye valgfrie `m.fiende(a, b)` og `m.påSkade(a, b, treff)` (index.html sender `Spillere.fiende` og
  `Spillere.treffSpøkelse`). Spøkelser skyter ikke; et treff på et spøkelse går til `påSkade` og røres ikke lokalt. Treff-delen er skilt ut
  som `treffPå(b, treff, a)` og eksportert som `simulering().treff` (samme oppførsel – test_simulering.js er grønn).
- **Stridsvogna og artilleriet** (`spill/enheter-visning.js`): `treffPå` sender treff på spøkelser til eieren; kanonen kan sikte på et spøkelse
  i krig; en salve som slår ned innen 60 m fra et bygg i leiren til en spiller i krig, gir 6 treff (avtar med avstanden) på bygget (`Spillere.nedslag`).
- **Egne lag i leiren til en spiller i krig** (innen 120 m av et bygg): byggene skades som når fiender står i din leir (8 % per spilltime),
  sendt som `påSkade({ mål: { bygg } })` i hele treff (KROKER.sim).
- Bygg skades i dag bare av fiender som står i leiren (leir-visning.js «HERJER») og brann/sabotasje – egen ild skader ikke bygg. Derfor er
  de to veiene over (artilleri og herjing) de som gir skade på bygg i en annen spillers leir.

### Det spøkelsene IKKE gjør
- Flyttes av marsjen: de har aldri `s.sti`; `ordre()` returnerer straks for `s.spøkelse` (øverst i ordre i index.html).
- Styres: `KROKER.kanOrdre` nekter, `Kommando.finnLag` hopper over spøkelser (kommando.js), lagpanelet har ingen knapper (bare teksten
  «Ola – Nordfjell AS · krig · Bare eieren styrer laget.»).
- Lagres: `lagring.js` fiendeLag hopper over `s.spøkelse` (egne lag var alt bare side blå).
- Siktberegning: hoppes over i spilløkka (index.html, `!s.spøkelse`) – de ser ingenting hos deg.
- Telles og angripes lokalt: `levende(s)` i index.html er nå `false` for spøkelser (`levendeAlle(s)` er den gamle). Nesten alle lokale
  regler filtrerer på `levende`, så statistikk, morgenmøtet, seier, trusler, forsvar, kontrollrommets «Fiende sett», kompasset, husvern,
  firma, strategi og Ravnsund/Mosevakt (fraksjoner-visning) ser dem ikke. Kamprunden får `levendeAlle` (spøkelser i krig kan skytes på).
- Ravnsund/Mosevakt: i tillegg sier `AI.hvile(a, b)` (fraksjoner-visning.js) hvile når én side er `sp:x` og de ikke er fiender etter
  `Spillere.fiende` – alle som spør AI.hvile (kamprunden, AI-ens fiendelister med hvileHer, kanonen, eskalering, krig-visning) slipper dem.
- Tettsteder: `holdere()` i garnison-visning.js tar ikke med spøkelser (ellers kunne `sp:x` blitt eier av Dombås hos deg).
- Leiren din: fiender i leiren (leir-visning.js HERJER) teller ikke spøkelser – skade på leiren kommer bare fra eieren via `skade`.
- Vakta (folk-visning.js) melder bare spøkelser i krig («Vakta melder: 1. lag (Ola) 440 m fra leiren!»), ikke allierte.
- Statistikken over falne fiender (bakkekamp-visning.js dødeNå) teller ikke spøkelser.

### Synlighet
- `synlig(e)`: allierte spøkelser ses alltid (gjennom tåka); ellers som før (egne lag må se dem). Kjøretøyene til en annen spiller vises når
  de er allierte eller et eget lag ser stedet (eller tåka er av). Leirene står alltid i kartet (merke, flagg, navn « · krig/allianse/borte»).

### Visning
- 2D (KROKER.tegn): byggene som omriss i spillerens farge (Leir.hjørner, gjennomsiktig etter helsa) når kam.m < 12, leirens merke med flagg og
  navn (Etikett), kjøretøyene med Merker.tegn. Lagene tegnes av tegnLag i index.html som andre lag (sidefarge).
- 3D: byggene som kasser (fotavtrykket fra Leir.BYGG, høyde 3,2 m, lavere når de er skadet) og kjøretøyene (4,5 × 2,2 × 2,2 m) i to
  InstancedMesh med instanceColor – ingen nye lys, ett materiale. Bygges på nytt bare når bygg/farge/«på»/antall kjøretøy endres eller nytt
  utsnitt (ikke for hvert kall); kjøretøyene flyttes hver ramme. Leirnavnet i overlegget (KROKER.tegn3d, bakÅs). Soldatene er soldater3d som før.
- Trykk på en annen spillers leir eller bygg (KROKER.trykk): «Brakke i leiren til Ola – Nordfjell AS · krig (100 %).» i loggen.

## Tall (Claudes forslag, i `REGLER` i spillere.js)
glidMs 600, hoppM 2500, borte `#8a8a82`, byggPerTreff 0,02, herjM 120 / herjPerTime 0,08, salveM 60 (6 treff ved nedslaget), maksLag 60,
maksKj 40, maksBygg 400, meldSek 20. 3D: bygghøyde 3,2 m, kjøretøy 4,5 × 2,2 × 2,2 m.

## Fellesfiler som er endret (små, samlede endringer)
- `index.html`: `sidefarge` (sp:x), `synlig` (allierte), `levende`/`levendeAlle`, `ordre` (spøkelser returnerer), `simulering()` (fiende,
  påSkade, levendeAlle), siktløkka (`!s.spøkelse`), lagpanelets hint, skript-taggen `spill/spillere.js` etter merker.js.
- `spill/simulering.js`: `m.fiende`, `m.påSkade`, spøkelser skyter ikke, `treffPå` skilt ut og eksportert som `treff`.
- `spill/enheter-visning.js`: `treffPå(b, treff, hva, fra)` sender til eieren, kanonens mål (`levendeAlle` for spøkelser), salven husker
  kjøretøyet (`r.salve.kj`) og kaller `Spillere.nedslag`, spøkelser skyter ikke på kjøretøy.
- `spill/fraksjoner-visning.js`: `AI.hvile` for `sp:x`.
- `spill/merker.js`: `Merker.forhold('sp:x')`.
- `spill/lagring.js`: fiendeLag uten spøkelser.
- `spill/kommando.js`: `finnLag` hopper over spøkelser.
- `spill/leir-visning.js`: HERJER uten spøkelser.
- `spill/garnison-visning.js`: `holdere()` uten spøkelser.
- `spill/folk-visning.js`: vakta melder bare spøkelser i krig (`Spillere.fiende`).
- `spill/bakkekamp-visning.js`: falne fiender uten spøkelser.
- `spill/strid-visning.js`: vurderingen (reaksjonene) og «hvem så hvem» (SETT) ser spøkelser bare i krig (`fiendeLever`).
- `spill/kontrollrom-visning.js`: «Fiende sett» tar med spøkelser i krig.

## Prøvd
- `node pipeline/fliser/test_spillere.js` (fiende-tabellen, farger, menn, utsnitt-pakking, gliding, tekster), test_simulering, test_merker,
  test_lagring, test_kommando, test_leir, test_flerspiller, test_tjener og test_flerspiller_e2e (den gamle måten) – alle grønne.
- Vakta `pipeline/fliser/vakter/ut13-fs-strid.js` på PC (2D og med 3D på) og mobil: grønn, ca. 1 s. Feil med vilje (spøkelser lagret i
  lagring.js) ble funnet («spøkelser lagres ikke»).
- Spillet i gang (60×, utsnitt to ganger i sekundet): et eget lag 40 m fra en spiller i krig skjøt, påSkade ble kalt, spøkelset var helt, den
  allierte ble ikke beskutt, ingen sidefeil. På 150 m i skogen så laget ikke spøkelset (som mot Ravnsund).
- Bilder (PC 1400 og mobil 390, 2D og 3D) av en spiller i krig og en alliert som er borte: lagene i spillerens farge (krig = rød rute,
  allianse = vennlig merke), grått og «· borte», leirene med navn, byggene i 2D og 3D, kjøretøyet i 3D.

## Ikke gjort / for B og A
- B: kall `Spillere.sett` for hver spiller (også med `utsnitt = null` når bare info endres), `Spillere.fjern(id)` når en spiller går ut av
  verdenen, `Spillere.påSkade(m => send({ t: 'skade', ...m }))` og `Spillere.brukSkade(m)` for innkommende `skade`.
- Avklart med A (tjeneren i nattfiks): i `skade` fra tjeneren er `m.fra` avsenderens SPILLER-id (gir selskapsnavnet) og `m.fraLag`
  skytterens lag-nid; `brukSkade` bruker dem slik (`m.av`/`m.spiller` godtas også). Tjeneren godtar 1–20 treff per melding: `påSkade`
  deler flere treff i flere meldinger (REGLER.maksTreff = 20), og `brukSkade` tar høyst 20. `Spillere.utsnitt()` består
  `Flerspiller.sjekkUtsnitt` fra nattfiks (prøvd i spillet: ok, 822 byte; ting uten gyldig nid eller sted hoppes over i utsnittet).
  test_spillere.js og vakta sjekker det når `Flerspiller.sjekkUtsnitt` finnes (etter flettingen).
- Kjøretøyene til en annen spiller kan ikke skytes på (de er ikke i KJORETOY), og deres lag om bord vises ikke som om bord.
- Andre spilleres lag kan ikke ta tettsteder hos deg (eierskapet er lokalt; felles tettsteder hører til F2).
- Spøkelser ses ikke av kompasset/minikartet i 3D som fiender (levende), men tegnes i 2D-minikartet når de er synlige.
