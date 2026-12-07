# Plan: flerspiller i Riksbrudd (22. nov 2026)

Brukeren: «lag en plan for hvordan vi kan legge til multiplayer». Tidligere besluttet: 1–5 spillere i samme Norge, hver med sitt
eget private militærselskap (plan-kollaps.md §10, plan-wardogs.md). Alt her er Claudes forslag til brukeren har bestemt noe annet.

**Bestemt av brukeren 22. nov:** det skal være gratis, og foreløpig kjører tjeneren på **spillerens egen PC** (se kapittel 4).
Senere kan den samme tjeneren flyttes til Cloudflare uten å skrive spillet om.

## 0. Status og Claudes valg (22. nov natt, brukeren: «gjør alt etter en plan du lager … frist 2 timer»)

**Bygget (M2a – første delte verden):** tjenerprogrammet for vertens PC (`tjener/riksbrudd-tjener.js`, ingen avhengigheter,
`start-tjener.bat`, `LESMEG.md`; kan lastes ned fra spillet som `site/tjener/riksbrudd-tjener.zip`) og flerspilleren i
nettleseren (`spill/flerspiller.js` regler, `spill/flerspiller-visning.js` panelet «Spill sammen» i ☰). Gjestene kan sende lagene sine på marsj og stanse dem,
alle ser hvor de andre spillerne er (i kartet og i 3D), og alle kan skrive meldinger. Gjestene ser vertens leirbygg i kartet. Prøvd med to ekte
nettlesere mot tjeneren (`pipeline/fliser/test_flerspiller_e2e.js`) og tunnelen med en falsk cloudflared.

**Gjester styrer leiren (R18-D, 23. nov – brukeren: «gjester må kunne styre leir»):** samarbeid i vertens leir. Verten sender
leirens tilstand (bygg med nivå, helse, jobber og framdrift, lager, diesel, planen, folket med oppgavene, kassa) bare når noe er
endret, og tjeneren gir den siste til gjester som kommer inn. Gjesten ser Leir-menyen, byggpanelet, Folk og Tropper med vertens
tilstand (et speil – gjestens eget lagrede spill røres ikke), og vertens bygg i 2D og 3D som hos verten. Gjesten bygger, river,
setter folk på oppgaver og setter opp tropper gjennom kommandolaget; kassa er vertens. Verten velger i «Spill sammen» hva gjestene
kan i leiren: **bare se**, **bygge og folk** eller **alt** (standard «alt» – Claudes valg), og loggen sier hvem som gjorde hva.

**Også gjort (M0, punkt 4):** felles tilfeldighet – `spill/tilfeldig.js` (frø-basert strøm som kan lagres), og `Math.random`
er byttet ut i regelmodulene (morgen, verden, oppstart, vær, overlevelse, kameravakt, forsvar, trussel). Strømmen lagres med
spillet; hvert nytt spill får sitt eget frø. Laget av en egen skysesjon, kontrollert og flettet.

**Snarveien i M2a:** simuleringen er ikke skilt ut fra index.html ennå (det er M0). Derfor regner **vertens nettleser** verden
som før; tjeneren kobler sammen, videresender og lagrer. Gjestenes nettlesere regner ikke selv – de viser et bilde fra verten
to ganger i sekundet (bare det verten ser – tåka gjelder) og sender ordre. Når M0 er ferdig, flyttes regningen inn i tjeneren
uten at protokollen endres mye.

**Claudes valg for spørsmålene som sto åpne** (kan endres av brukeren):

1. Rett på delt verden (M2), ikke postkasse først – det er det som gjør det til flerspiller.
2. **Samarbeid først:** alle spillerne er på samme side; verten gir lag til gjestene («Styres av» i lagpanelet).
3. **Cloudflare-tunnel** (rask tunnel uten konto, `cloudflared` ved siden av tjeneren). Uten den: bare samme nett.
4. **Verten styrer farten** for alle i M2a (gjestenes fartsknapper gjør ingenting). Avstemning om fart kommer med flere spillere.

**Gjenstår (neste runder):** resten av M0 (resten av simuleringen ut av index.html – marsj, patrulje og kamprunde er flyttet til `spill/simulering.js` –, kommandoer for alt, tilfeldigheten i *-visning.js), kjøp utenom kommandolaget hos gjestene
(våpen i Sekk, selskap, morgenmøtet – avvises hos gjestene i dag) som kommandoer, gjestens egen leir og selskap i vertens verden, mot hverandre (M3), og å prøve på ekte med
brukerens PC og cloudflared.

## 1. Hvor vi står i dag (målt i koden 22. nov)

| Hva | I dag | Hva det betyr for flerspiller |
|---|---|---|
| Simuleringen | Går i nettleseren: `sim(dt)` i index.html (3810 linjer), og 45 moduler henger seg på `KROKER.sim` | Må kunne kjøres uten nettleser på en tjener |
| Spillreglene | Mange er skrevet uten DOM (terreng.js, strid.js, leir.js, folk.js, morgen.js, selskap.js …) og har tester i Node | Kan i stor grad gjenbrukes på tjeneren som de er |
| Lagring | 51 moduler lagrer i nettleseren (localStorage), per leir | Lagring må flyttes til tjeneren for delte verdener |
| Tilfeldighet | 28 moduler bruker `Math.random` | Må få en felles «frø»-tilfeldighet for å kunne spilles likt og sjekkes |
| Tid | 1× er sanntid; 10×, 60×, 600× og ⏭ spoler | Felles tid i en delt verden – spoling kan ikke styres av én spiller |
| Sider | Spilleren er «blå»; Ravnsund (rød) og Mosevakt (grønn) er AI | Hver spiller trenger sin egen side-id; AI kan fylle tomme plasser |
| Kartdata | GitHub-releases via `/api/kart` (Vercel) | Uendret – både nettleseren og tjeneren leser de samme kartfilene |
| 3D | Bare i nettleseren | Uendret – tjeneren regner aldri 3D |
| Venner | «Vennelenke» viser en venns leir i kartet (ingen tjener) | Første lille steg finnes alt |

## 2. Valget av modell

| Modell | Slik virker det | For | Mot |
|---|---|---|---|
| **A. Autoritativ tjener** (valgt) | En tjener kjører verden – foreløpig på spillerens egen PC. Nettleseren sender bare ordre og viser det spilleren får se. | Vanskelig å jukse, verden går mens du er borte (passer «1× er sanntid»), tåka regnes på tjeneren | Simuleringen må skilles ut fra index.html |
| B. Én spiller er vert | Vertens nettleser kjører verden, de andre kobler seg til (WebRTC). | Ingen tjener som går hele tiden | Verden stopper når verten går; lett å jukse for verten; vanskelig nettverk på mobil |
| C. Etter tur / postkasse | Hver spiller spiller alene; handlinger mellom spillere (handel, angrep, kontrakter) går via en enkel database. | Enklest, billigst | Ikke ekte samtidig spill; kamper mellom spillere blir «rapporter» |

**Valgt:** A, med tjeneren på spillerens egen PC. C (postkasse for handel, meldinger og kontrakter) kan komme først som et
mellomsteg; postkassen kan da også ligge på PC-en.

## 3. Faser

### M0 – Grunnmur i koden (ingen tjener ennå)
Dette gjør spillet klart, og er nyttig også for enspiller (testing, lagring, færre feil).

1. **Kommandoer:** alt spilleren gjør (ordre, bygg, kjøp, folk på oppgaver, kontrakter, valg i morgenmøtet) går gjennom én funksjon
   `kommando(side, { type, … })`. Da kan de samme kommandoene sendes over nettet senere.
   **Gjort (22. nov):** lagene (R16-A, `spill/kommando.js`) og leiren, folket, troppene og kjøretøyene (R17-4, `spill/kommandoer.js`, 23 typer
   med sjekk av finnes/er din/har råd, og en kontroll i `test_kommando.js` som finner knapper som går forbi). **Gjenstår:** maler, sekk,
   morgenmøtet, selskap, sjø og de andre panelene.
2. **Verden uten nettleser:** simuleringen i `sim(dt)` og krokene den kaller skilles ut i `spill/simulering.js` (navnet `verden.js` er tatt av «verden som gjør noe»), som kan kjøres i Node
   med kartdataene. Visningen (2D, 3D, paneler) leser bare tilstanden. Gjøres i biter, én modul om gangen, med tester.
   **Første bit gjort (22. nov, R16-B):** marsjsteget for lagene, fiendens patrulje (patruljeMål) og kamprunden ligger nå i
   `spill/simulering.js` (`Simulering.lag({ … })` -> `{ steg, kamprunde }`); index.html har bare tynne innpakninger (`sim`,
   `kamprunde`, `patruljeMål`) og tilbakekall for det som vises. Samme oppførsel som før (testet mot en kopi av den gamle koden i
   `pipeline/fliser/test_simulering.js`, som også kjører et spilldøgn i Node uten nettleser). **Gjenstår:** modulene i `KROKER.sim`
   (AI-en i fraksjoner-visning.js, økonomi, forsyning, garnison, leir, folk, krig …) og `KROKER.ild`/`KROKER.fart`-krokene kjører fortsatt
   i siden; `ordre()` (ruteplan via `lagVindu`) og siktfeltene (`s.sikt`) trenger kartdata som tjeneren må kunne lese; kampens
   tilfeldighet (`KRNG = Terreng.frø(1987)`) bør bli `Tilfeldig.verden` og lagres med spillet.
3. **Ren tilstand:** all tilstand som betyr noe for spillet, kan lagres og leses som JSON (lagring.js gjør mye av dette alt).
4. **Felles tilfeldighet:** `Math.random` byttes med en frø-basert tilfeldighet per verden (`Tilfeldig(frø)`).
5. **Side-id overalt:** ingen regel antar at spilleren er «blå» (selskap.js og strategi.js gjør det alt riktig).
6. **Test:** samme kommandoer på samme frø gir nøyaktig samme verden, i Node (`test_simulering.js`).

### M1 – Spillere møtes uten tjener som går hele tiden (billig mellomsteg)
- Postkassene per selskap ligger i en fil på vertens PC (eller senere hos Cloudflare).
- Handel og meldinger mellom spillere, kontrakter fra én spiller til en annen, og vennenes leirer og rykte i kartet.
- Ingen sanntidskamp ennå. Angrep på en annen spillers leir blir en kamp som regnes ut når den angrepne er innlogget, med rapport.

### M2 – Første delte verden (2 spillere, tjener)
- Tjeneren: et lite Node-program med WebSocket («ws») på vertens PC, kjører `simulering.js` i 1× sanntid (se kapittel 4).
- Nettleseren i «nettmodus»: sender kommandoer, får tilstanden 2–5 ganger i sekundet, bare det spilleren ser (tåka regnes på tjeneren).
- Felles klokke: ingen spoling. ⏭ og 10× blir «foreslå fart», som bare gjelder når alle i verden sier ja (eller tas bort i flerspiller).
- Innlogging: invitasjonslenke med kode (ingen konto i første versjon). Spilleren velger selskap, flagg og leir som i dag.
- Lagring på vertens PC (med sikkerhetskopi), og gjenoppkobling hvis nettet faller ut.

### M3 – 1–5 spillere
- Diplomati: allianse, våpenhvile, krig; handel og kontrakter mellom spillere; chat og radio mellom selskaper.
- AI-selskapene fyller tomme plasser og forsvinner når en spiller tar over.
- «Mens du var borte»: rapport ved innlogging (finnes i enspiller fra runde 13–14).

### M4 – Vedvarende verdener
- Verden «går» døgnet rundt: står PC-en av, regnes tiden fram når den starter igjen. Leiren forsvarer seg selv når du er borte
  (K8 i plan-kollaps.md). Skal verden gå hele tiden uten en PC som står på, flyttes tjeneren til Cloudflare.
- Flere verdener samtidig, egne regler per verden (fart, vanskelighetsgrad), enkel administrasjon.

## 4. Drift: gratis, på din egen PC (valgt 22. nov)

**Slik blir det:** Én spiller er vert. Verten starter et lite tjenerprogram på sin PC (Windows). Programmet kjører verden
(`simulering.js` – foreløpig nettleseren hos verten, se kapittel 0 –, de samme reglene som i spillet) og lagrer den i en fil på PC-en. De andre åpner spillet på riksbrudd.vercel.app som
før og kobler seg til vertens PC med en invitasjonslenke. Kartene hentes som i dag fra kartlageret – PC-en sender bare spillets
tilstand, ikke kart.

**Når PC-en er av eller sover:** verden står stille. Når tjeneren starter igjen, regnes tiden som har gått fram på noen sekunder
(som ⏭ og «mens du var borte» i dag), og alle får en rapport. Slik «går» verden døgnet rundt uten at PC-en må stå på.

**Hvordan vennene når PC-en** (å åpne porter i ruteren er vanskelig og usikkert, så det unngår vi). Begge er gratis:

| Måte | Slik virker det | Hake |
|---|---|---|
| **Cloudflare-tunnel** (anbefalt) | Tjenerprogrammet starter en tunnel og får en https-adresse. Vennene trenger ingenting ekstra – lenken virker også på iPhone. | Uten konto får adressen et tilfeldig navn som skifter hver gang; med en gratis Cloudflare-konto kan den være fast. |
| Tailscale | Et privat nett mellom vennenes maskiner. | Alle må installere appen og bli lagt til. |

**Det tjenerprogrammet må kunne** (bygges i M2):

- Startes med ett dobbeltklikk på Windows (senere som én fil som ikke krever at Node er installert).
- Vise invitasjonslenken og hvem som er koblet til.
- Lagre verden jevnlig, ta sikkerhetskopi, og regne tiden fram ved start.
- Hindre at PC-en sovner mens noen spiller (bare mens tjeneren går).

**Kraft:** en vanlig bærbar holder for 1–5 spillere (Claudes anslag – måles med belastningstesten i M2). Verten spiller selv i
nettleseren på samme PC.

**Senere, også gratis: Cloudflare Durable Objects.** Gratisplanen har hatt Durable Objects siden april 2025 (100 000 forespørsler
per døgn, 5 GB lagring). Da kan verden ligge på nett uten at noen PC står på. Fordi tjeneren skrives som `simulering.js` + et tynt lag
for nettverk og lagring, er flyttingen bare et nytt tynt lag. Hvor mye regning gratisplanen tåler per døgn er ikke bekreftet – det
må måles med en prøve før vi flytter. Andre gratisvalg er vurdert og valgt bort: Render (sovner etter 15 min og mister filene) og
Oracle «Always Free» (krever betalingskort, kvoten ble halvert i 2026).

## 5. Teknisk
- **Vert:** vertens egen PC (kapittel 4). Vercel kan ikke kjøre en tjener som går hele tiden; der ligger fortsatt selve spillet og
  kartlageret.
- **Pris:** 0 kr. Strømmen til PC-en er det eneste.
- **Hemmeligheter:** ingen nøkler i koden. Trengs en Cloudflare-konto for fast adresse, oppretter verten den selv.
- **Nettrafikk:** bare endringer sendes, og bare det spilleren ser. 3D, trær, hus og vær regnes fortsatt i nettleseren.
- **Juks:** tjeneren sjekker hver kommando (har spilleren råd, er laget ditt, har det radiokontakt …).
- **Personvern:** bare spillernavn og invitasjonskode lagres; ingen e-post i første versjon. Vertens IP-adresse vises ikke for de
  andre når tunnelen brukes.
- **Enspiller blir som før:** uten nett kjører verden i nettleseren som i dag.

## 6. Risiko
- **index.html er stor og sammenvevd:** å skille ut simuleringen er hovedjobben i M0. Gjøres i små biter med full kontroll mellom hver.
- **Tjenerens kraft:** veisøk (A*), kartdata og AI for 5 spillere må måles – vi lager en belastningstest i M2.
- **Tid i sanntid:** spillerne er ikke på samtidig. Morgenmøtet, kort og angrep må fungere når du ikke er der (K8).
- **Mobilnett:** gjenoppkobling og lite trafikk er viktig fordi brukeren spiller på telefon.
- **Vertens PC:** står den av, kan ingen spille sammen før den starter. Filen med verden må tas sikkerhetskopi av.
- **Vertens fordel:** verten har tjeneren hos seg og kan i prinsippet jukse. Mellom venner er det greit; for åpne verdener
  flyttes tjeneren til Cloudflare.

## 7. Det brukeren må bestemme
1. Skal M1 (handel og meldinger uten tjener) komme først, eller rett på M2 (delt verden)?
2. Samarbeid først (venner mot AI) eller mot hverandre først?
3. Hvilken vert, og hva kan den koste? **Bestemt 22. nov: gratis, på spillerens egen PC.** Når PC-en er av, regnes tiden fram
   ved neste start.
4. Cloudflare-tunnel (vennene trenger ingenting) eller Tailscale (alle installerer en app)? Claude anbefaler tunnelen.
5. Hvordan skal fart fungere i flerspiller: alltid sanntid, eller fart som alle må si ja til?

## 8. Omfang (grovt)
M0 er størst: anslagsvis 3–5 runder med hjelpere (simuleringen ut av index.html i biter, kommandoer, frø, tester). M1: 1–2 runder.
M2: 2–3 runder, inkludert tjenerprogrammet for Windows. M3 og M4: flere runder hver. W1–W4 (selskap, anlegg, kamp, kjøretøy) kan bygges samtidig,
så lenge alt nytt følger M0-reglene (kommandoer, ren tilstand, side-id, frø).

## 9. Skikkelig flerspiller: eget selskap i en felles verden (30. nov)

Brukeren: «Vi trenger en skikkelig multiplayer-versjon av spillet.» Valgt av brukeren 30. nov: **tjeneren på vertens PC**,
**begge deler** (hver spiller har sitt eget selskap og sin egen leir i samme Norge – allianse, handel eller krig mot hverandre),
**fart ved avstemning** (sanntid som standard, raskere bare når alle som er pålogget sier ja).

### 9.1 Modellen (Claudes valg)
Å flytte hele simuleringen (over 300 moduler, 75 som leser «den ene leiren») inn i tjeneren er mange runder arbeid. Derfor:
- **Din egen leir regnes i din egen nettleser**, akkurat som i enspiller (du er «blå» hos deg selv). Alt som finnes i spillet virker da også i flerspiller.
- **Det felles ligger i tjeneren på vertens PC:** spillerlista, den felles klokka og avstemningen, diplomatiet, handelsboka, meldingene og
  siste bilde («utsnitt») av hver spillers lag, kjøretøy og leir. Tjeneren lagrer alt i `verdener/KODE.json` og går videre selv om verten ikke spiller.
- **De andre spillerne** vises hos deg som egne sider `sp:<id>` (i sin farge): lagene deres glir i kartet og i 3D, leirene deres står i kartet.
  De er «spøkelser» hos deg – bare eieren regner dem.
- **Kamp mellom spillere:** den som skyter, regner treffet (som i dag mot Ravnsund/Mosevakt) og sender `skade` via tjeneren til eieren,
  som tar skaden på sitt eget lag/bygg. Tjeneren slipper bare gjennom skade mellom spillere som er i krig.
- **Ravnsund og Mosevakt** er fortsatt hver spillers egne (lokale) fiender. De bryr seg ikke om de andre spillernes spøkelser.
- **Borte = vernet:** er en spiller ikke pålogget, vises lagene og leiren grå («borte») og kan ikke skades (tjeneren slipper ikke skade til dem).
  Når du kommer tilbake, regnes din egen leir fram til den felles klokka med «mens du var borte».
- **Den gamle måten** (gjesten hjelper til i vertens leir, kap. 0) beholdes som valget «Hjelp til i en annens leir».
- **Lagring:** i en verden lagres ditt spill under egne nøkler `riksbrudd@KODE/…` (lagringsnøklene «riksbrudd-…» ledes dit), så enspillerspillet
  ditt og hver verden er hver for seg.

### 9.2 Regler (Claudes forslag, i REGLER i spill/flerspiller.js)
- Forholdet mellom to spillere er **fred** når de møtes. **Krig** kan den ene erklære; den gjelder etter 30 spillminutter (varsel til begge).
  **Allianse** og **fred etter krig** krever ja fra begge. Allierte ser hverandres lag gjennom tåka.
- Ny leir i en verden må ligge minst 2 km fra de andre spillernes leirer.
- Fart: 1× er standard. En spiller foreslår 10× eller 60×; forslaget gjelder når alle påloggede har sagt ja (frist 60 sekunder). Blir noen
  med, eller noen sier nei, går farten tilbake til 1×. ⏭ og 600× brukes ikke i flerspiller.
- Handel: tilbud med penger og varer begge veier; når mottakeren sier ja, sender tjeneren «utfør» til begge, som trekker og legger til sin del.
  Bare mellom påloggede spillere.
- Høyst 5 spillere per verden (som før).

### 9.3 Protokoll v2 (WebSocket, JSON, `v: 2`; de gamle meldingene for «Hjelp til i leiren» virker som før)
Fra nettleseren:
- `hei {kode, navn, token?, modus: 'eget'|'leir', selskap: {navn, farge, flagg?}, v: 2}`
- `utsnitt {lag: [{nid, navn, x, y, mål: [x, y]|null, menn, hp, type?}], kjøretøy: [{nid, type, x, y, mål}], leir: {x, y, bygg: [{id, type, x, y, ret, nivå, hp}]}|null}` – høyst 2 per s
- `skade {til, mål: {lag: nid} | {bygg: id}, treff, fra: nid}`
- `fart {tempo}` (forslag) og `stemme {ja}`
- `diplomati {med, vil: 'allianse'|'fred'|'krig'}`
- `handel-tilbud {til, gir: {penger, varer: {navn: mengde}}, ber: {…}, tekst}`, `handel-svar {id, ja}`, `handel-ferdig {id}`
- `melding {tekst}`, `ping`
Fra tjeneren:
- `velkommen {id, token, vert, verden: {spillere, klokke, diplomati, handel, utsnitt: {id: utsnitt}}}`
- `spillere [{id, navn, selskap, farge, på, leir: {x, y}|null, sist}]`
- `utsnitt {fra, …}` (videresendt til de andre), `skade {fra, …}` (bare til målet, bare ved krig, bare når målet er pålogget)
- `klokke {tid, tempo, forslag: {tempo, av, ja: [id], frist}|null}` (hvert 5. s og ved endring; tid i spillminutter)
- `diplomati {par: {'a|b': {forhold, siden, forslag: {av, vil}|null, krigFra?}}}`
- `handel {liste: [{id, fra, til, gir, ber, tekst, status}]}`, `handel-utfør {id, gir, ber, fra, til}`
- `melding {fra, navn, tekst}`, `feil {tekst}`, `pong`

### 9.4 Faser
- **F1 (ut13, tre hjelpere samtidig):** A tjeneren og reglene (Node), B nettlaget og panelene i nettleseren, C spøkelser og kamp mellom spillere
  i spillet. Så setter jeg det sammen og prøver med tre nettlesere mot tjeneren.
- **F2:** felles Ravnsund/Mosevakt (verten regner dem), angrep på leirer når eieren er borte (forsvar-hjemme.js), kontrakter mellom spillere.

### 9.5 F2a – mer å gjøre sammen (3. des, brukeren: «jobb med å forbedre enda mer»; alt er Claudes forslag)
Modellen fra 9.1 står: hver nettleser regner sin egen leir, tjeneren holder det som er felles.
- **Felles tettsteder:** tjeneren holder hvem av spillerne som eier hvert tettsted (`tettsteder: { id: spillerId }`). Et tettsted en annen
  spiller eier, kan bare inntas i krig og når eieren er pålogget (borte = vernet). De andre ser det i eierens farge.
- **Stillingen:** hver spiller sender noen få tall (selskapsverdi, folk, lag, tettsteder, rykte); panelet viser en tabell.
- **Verdensloggen:** tjeneren husker de siste 100 hendelsene (kom inn, krig erklært/startet, allianse, fred, handel, tettsted tatt) med
  verdens tid. Ved pålogging: «Siden sist». Private meldinger til én spiller.
- **Kjøretøy som mål:** de andres kjøretøy kan skytes på i krig (`skade` med `mål: { kj: nid }`), og skaden tas hos eieren.
- **Flagg og varsel:** de andres leirer viser eierens flagg i 2D og 3D; krigsvarselet teller ned øverst; tydelig melding når du blir beskutt.
- **Lettere for verten:** `start-tjener.bat` henter Node.js og cloudflared selv hvis de mangler (ingen installasjon).
- **Etterarbeid 7. des (brukeren: «gjør det som ikke er gjort ennå»):**
  - *Tjeneren passer selv på regelen «ikke mens eieren har lag der»:* nettleseren som vil ta et tettsted, sender omrisset
    (`omriss`, tynnet til høyst 160 punkter i hele meter, `Flerspiller.tettOmriss`). Tjeneren husker det første omrisset per tettsted
    (bare i minnet) og teller eierens lag inne i det fra utsnittet eieren selv sender (`Flerspiller.forsvarereI`). Står det lag der,
    svarer den `forsvart`. Eldre nettlesere uten omriss: som før.
  - *Merker til allierte vises også i 3D* (ring med navnet 6 m over bakken; dempet når en ås står i veien).
  - *Stridsvognkanonen* skyter på kjøretøyene til spillere du er i krig med (skaden tas hos eieren, som for artilleriet).
    Dronene i spillet er bare oppklaring og skyter ikke på noe – det er ikke endret.
  - *Flaggstanga i 3D* ved de andres leir flyttes til nærmeste frie sted (ikke i et tre, et hus eller leirens bygg).
  - *Trykk i 3D* på de andres leir, bygg og kjøretøy gir det samme panelet som i 2D (prøvd med ekte mus/finger i vakta).
  - *`start-tjener.bat` er prøvd på ekte Windows* (GitHub Actions, `.github/workflows/tjener-windows.yml` +
    `pipeline/fliser/test_tjener_windows.ps1`): zip-en pakkes ut i en mappe med mellomrom og «ø» i navnet, og svarene gis som
    tastetrykk i vinduet. Fire tilfeller: uten Node.js og cloudflared (begge hentes, tjeneren svarer, tunnelen kommer opp), andre
    start (ingen spørsmål), nei til Node.js (forklaring, kode 1), Node.js på PC-en og nei til cloudflared. Alle gikk bra.
  - *Hele Norge med alle 990 tettstedene* (siden åpnet som `/norge` lokalt, kartdataene fra den ekte siden): omrisset som sendes
    til tjeneren er gyldig for alle (høyst 160 punkter, størst Oslo med 2,4 kB) og er enig med spillets egen «inne i tettstedet» for
    99,5 % av tilfeldige punkter. Dårligst er Tønsberg (80 %): tettsteder i mange biter mister de minste bitene i forenklingen, så
    tjeneren kan overse et lag som står i en slik bit. Ikke rettet. Å ta imot hele eierlista tar 10 ms. Kartet tegnet 89 ms per bilde
    med alle tettstedene eid (25 uten); omrisset tegnes nå bare når tettstedet er minst 12 piksler stort: 36 ms (31 uten).
  - *Ny nettleser mot gammel tjener* (den som ligger ute, F1): to nettlesere (PC og mobil) gjennom hele løpet, 43 av 43 sjekker ok,
    og det samme mot den nye tjeneren. De nye delene (felles tettsteder, stilling, logg, merker) vises bare når tjeneren kan dem.
- **Fortsatt ikke:** felles Ravnsund/Mosevakt, angrep på leirer når eieren er borte, kontrakter mellom spillere.
