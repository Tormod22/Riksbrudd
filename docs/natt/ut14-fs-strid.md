# ut14-fs-strid – mer strid mellom spillere (flerspiller F2a, hjelper B, 3. des)

Plan: `docs/plan-flerspiller.md` kapittel 9.5 (punktene «Kjøretøy som mål» og «Flagg og varsel»). Bygger videre på
`docs/natt/ut13-fs-strid.md` (spøkelsene, fiendskap, skade til eieren). Alle tall er Claudes forslag og står i `REGLER` i
`site/dovre-fliser/spill/spillere.js`.

## Hva som er laget

### 1. De andres kjøretøy som mål
- `Spillere.kjMål(a, maks)` → `{ kj, avstand } | null`: nærmeste kjøretøy hos en spiller du er i **krig** med og som er **pålogget**,
  innen `maks` (høyst `kjRekkevidde` = 600 m) og som laget `a` **ser** (`ser(a, x, y)` – samme siktregel som mot Ravnsunds kjøretøy).
- `motKjøretøy()` i `spill/enheter-visning.js` (runden der lag skyter på kjøretøy) spør `Spillere.kjMål` for egne lag; det nærmeste av
  et lokalt fiendekjøretøy og en spillers kjøretøy vinner. Treffene regnes som før (samme treffsjanse, KROKER.ild) og går til
  `Spillere.treffKj(a, kj, treff)` → `påSkade({ til, mål: { kj: nid }, treff, fra })` (deles i meldinger på høyst 20 treff som før).
  Spøkelseskjøretøyet tar ingen skade lokalt.
- Artilleri: `Spillere.nedslag` gir også treff på kjøretøy innen `salveM` av nedslaget (× `artKjFaktor` = 5, fordi eieren regner
  håndvåpentreff).
- Hos eieren: `Spillere.brukSkade({ fra, mål: { kj: nid }, treff, fraLag })` finner eget kjøretøy på nid (`Kommando.nid`) og skader det
  med `window.skadKjoretoy` (samme regel som når Ravnsund treffer: `Enheter.skad`, melder selv når et kjøretøy er ødelagt). Skade fra en
  spiller vi vet vi ikke er i krig med, avvises lokalt.
- Utsnittet (`pakkUtsnitt`) har nå `antall` og `hp` (1 − skaden på det fremste) for hvert kjøretøy.
  **Omvei:** `Flerspiller.sjekkUtsnitt` (tjeneren, hjelper A sin fil) slipper bare `nid, type, x, y, mål, r` for kjøretøy. Derfor ligger
  tallene også i `r` (`kjKode`: heltallet = antallet, desimalene = skaden; 3,4 = tre kjøretøy, 40 % skade). Mottakeren (`kjTilstand`)
  leser `antall`/`hp` når de finnes, ellers `r ≥ 1`, ellers «ett helt kjøretøy». **Forslag til den som fletter:** la `sjekkUtsnitt`
  slippe `antall` (heltall 1–99) og `hp` (0–1) for kjøretøy – da kan `r` få tilbake sin gamle mening.
- Kjøretøyene til de andre ligger fortsatt bare i spillerens egen liste (`p.kj`) – aldri i `KJORETOY`.
- Loggen hos den som skyter: «Lastebil (Kari AS): et kjøretøy er ødelagt, 2 igjen.» / «… er ødelagt.» når kolonnen krymper eller
  forsvinner innen `egenIldSek` (90 s) etter egen ild. 2D: «×3» ved kolonner og helsestolpe når det fremste er skadet.

### 2. Flagg
- `info.flagg` (renses av `rensFlagg`) tegnes med `Oppstart.tegnFlagg`. 2D: flagget på en liten stang ved leirmerket (bildet lages
  én gang per spiller, `Spillere.flaggBilde(id)`). 3D: hvit stang (8 m, InstancedMesh) med flagget som duk (ett plan per spiller,
  CanvasTexture som frigjøres når utsnittet bygges på nytt). Uten flagg: som før. Ingen nye lys.
- Flagget i 3D blafrer ikke (det egne gjør det), og trær ryddes ikke rundt de andres leirer – står leiren i skog, kan flagget stå i et tre.

### 3. Krigsvarsel og kampmeldinger
- Linja øverst (`#krigslinje`, knapp med `role="status"`): «Krig med Kari AS om 12 min» mens krigen er varslet, «I krig med Kari AS»
  mens den varer (flere: nærmeste varsel først, « · » mellom). Leser `NettSelskap.varsler()` når den finnes (hjelper A), ellers egen
  reserve `varslerFra(NettSelskap.dipl, NettSelskap.id, NettSelskap.spillere, tid)`. Oppdateres én gang i sekundet (`Takt.intervall`)
  og etter `sett`/`fjern`; DOM skrives bare når teksten endres (vakta måler 0 skrivinger på 50 kall). Trykk åpner «Spill sammen».
  PC: midt på under statuslinja; i 3D under kompasset. Telefon: over loggen (loggen flyttes en linje ned mens linja vises,
  `body.krigsl`). Skjult i fotomodus, kontrollrommet og kamera.
- Blir du beskutt av en spiller (lag, kjøretøy eller bygg): rødt merke i kartet i `merkeSek` = 6 s (2D og 3D-overlegget,
  `Spillere.beskutt()`), og ÉN samlet melding per motstander: «Du blir beskutt av Kari AS: 1. lag (3 treff), Lastebil og Brakke
  (82 % helse).» – første etter `samleMs` = 1,5 s, deretter høyst én per `meldSek` = 20 s. «… er ødelagt av …!» for bygg kommer straks.
- Slår ilden din ut et lag (`uteAvKamp` = 6 ute, eller ingen igjen) innen 90 s etter at du traff det: «1. lag fra Kari AS er slått ut.»

### 4. Trykk på de andres ting
- Trykk på et kjøretøy, leirmerket eller et bygg (2D via `KROKER.trykk`, 3D via `KROKER.trykk3d`) åpner det vanlige panelet (`#panel`)
  med selskapet, hva det er (f.eks. «Lastebil ×2, 90 % helse», «Leiren: 3 bygg, 2 skadet»), spilleren, forholdet («I krig med deg»,
  «Alliert med deg», «Fred») og «Pålogget»/«Borte (kan ikke skades)», og knappen «Diplomati» (`NETT.åpen(true)`).
  Spøkelseslag velges som før av kartet; lagpanelet deres får samme knapp (`Spillere.lagKnapper`, kalt fra `visPanel`).

### 5. Bygg i andres leir
- Skade begge veier er prøvd over den ekte tjeneren (se under). Skadde bygg: oransje/rød kant og helsestolpe (nær), mørkere i 3D.
  Et skadet eller nylig truffet bygg som forsvinner fra utsnittet, står som **ruin** (mørk flate, rød stiplet kant og kryss) i
  `ruinSek` = 10 min (`p.leir.ruiner`). Ruinen tegnes bare i 2D.

### 6. De andres kjøretøy i 3D
- `kjøretøy3d()` i `index.html` tegner `Spillere.kj3d()` (synlige kjøretøy, gjenbrukt liste) med de vanlige modellene i samme
  InstancedMesh som egne kjøretøy, litt tonet mot spillerens farge, høyst 6 per kolonne. Kassene fra F1 brukes bare når modellene mangler.

## Delte filer som er endret
- `site/dovre-fliser/index.html`: (1) `visPanel`: én linje etter «blå»-blokka – `else if (s.spøkelse && window.Spillere &&
  Spillere.lagKnapper) Spillere.lagKnapper(s, H);` (2) `kjøretøy3d()`: en blokk rett før den siste telleløkka som tegner
  `Spillere.kj3d()`.
- `site/dovre-fliser/spill/enheter-visning.js`: `motKjøretøy()` – to linjer (spør `Spillere.kjMål`; treff på et spøkelseskjøretøy
  går til `Spillere.treffKj` i stedet for `skadKj`).
- Ellers bare egne filer: `spill/spillere.js`, `pipeline/fliser/test_spillere.js`, `pipeline/fliser/vakter/ut14-fs-strid.js`, dette
  notatet og hjelpeteksten. Tjeneren, `nett-selskap.js` og `flerspiller.js` er ikke rørt.

## Prøvd
- `node pipeline/fliser/test_spillere.js` (regler: kjKode/kjTilstand, utsnittet gjennom `Flerspiller.sjekkUtsnitt`, slått ut,
  krigslinja, reserven for varsler, samlet melding, panel, flagg).
- Vakt `ut14-fs-strid` (uten tjener, ca. 3 s, PC og telefon, to ganger på rad og sammen med `ut13-fs-strid`). Feil lagt inn med vilje
  (krigssjekken tatt ut av `kjMål`): vakta meldte fire feil.
- Ende til ende med to nettlesere (PC 1400×860 og telefon 390×844) mot den ekte tjeneren i arbeidskopien
  (`scratchpad/natt/fs2-strid/e2e.js`): flagget kommer fram begge veier, varselet «Krig med Kari AS om 30 min» teller ned til
  «I krig med Kari AS», Bs kjøretøy er ikke mål i varseltida, As lag skyter på Bs kolonne og B mister kjøretøyhelse hos seg, A ser
  skaden i utsnittet (gjennom `r`), B får én samlet melding og merke, bygg skades begge veier og en ruin vises, trykk på leiren gir
  panelet og «Diplomati» åpner «Spill sammen», borte = vernet.
- Den gamle ende-til-ende-prøven (`fs-samlet/e2e.js`, R og porter byttet) mot denne kopien og den ekte tjeneren: 43 av 43, to
  ganger på rad. Underveis feilet den på «B regner fram «mens du var borte»»: den nye meldingen «… er slått ut» skjøv linja ut av
  loggen (seks linjer). Rettet: «slått ut»/«ødelagt» om de andres ting meldes ikke mens eget spill regnes fram (`NettSelskap.fram`).
  Prøven står likevel på kanten – «Verden har gått videre mens du var borte» er sjette og siste linje i loggen når den sjekkes.
- Skjermbilder sett på: PC 1400×860 og telefon 390×844 i 2D (flagg, «×3», helsestolpe, merker, krigslinja, panelet, ruin), og i 3D
  på begge (flaggstang med flagg, de andres lastebiler som modeller, krigslinja under kompasset / til venstre for minikartet).

## Ikke gjort / kjente mangler
- **Sett i prøvene (fra F1, ikke rettet her):** når en spiller kommer tilbake og leiren regnes fram i 600×, skyter lagene hans i
  600× på den andres lag som står i nærheten – den andre får mange minutters ild på et sekund. Bør vurderes av den som eier klokka
  (f.eks. ingen ild mot spøkelser mens `NettSelskap.fram` er sann).
- Stridsvognas kanon (`kanon()` i enheter-visning.js) og droner skyter ikke på de andres kjøretøy – bare lagene og artilleriet.
- De andres kjøretøy skyter ikke hos deg (eieren regner sin egen ild, som for lagene).
- Flagget i 3D blafrer ikke; ruiner og merkene «×3»/helsestolpe finnes bare i 2D (3D har merket der du blir beskutt i overlegget).
- Trær ryddes ikke i de andres leirer i 3D (fra F1): bygg og flaggstang kan stå i skog.
- `r` brukes til antall/skade til tjeneren slipper `antall`/`hp` (se over).
