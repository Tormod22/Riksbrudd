# ut12-hakk2d – hakk i 2D, spilløkka og grensesnittet (29. nov natt)

Brukeren: «Spillet er litt hakkete, fiks det.» (PC med Intel Iris Xe / Edge, og iPhone.) Denne pakka tok alt UTENOM tegningen i 3D:
spilløkka (sim/KROKER.sim), 2D-kartet (tegn/KROKER.tegn, kartflisene), DOM-paneler/statuslinja, lagring og jobbene som går hvert
bilde eller hvert sekund.

## Slik ble det målt

Måleskript: scratchpad `natt/ut12-hakk2d/maal.js` (Playwright/Chromium, `--disable-gpu`, `navigator.webdriver` skjult så spillet
oppfører seg som hos spilleren). Det starter et nytt spill på Dovre, legger 18 ferdige bygg (6 brakker, kjøkken, verksted, vakttårn,
kontrollrom, sykestue, 2 aggregat, 2 lagertelt, sagbruk, fyrkjele, radiomast) og 40 folk (noen på «maskin», 400 m³ tømmer), setter
kameraet over leiren (0,6 m per punkt) og spiller 20 s på 1×, 10× og 60×. Kameraet flyttes 40 m hvert 3. sekund (FLYTT=1) eller
står stille (FLYTT=0). PC = 1400 × 860; mobil = 390 × 844, dpr 3 (lerretet 2×), CPU strupet 4× (CDP Emulation.setCPUThrottlingRate).
Måler: rammetid fra rAF (snitt, 95-persentil, antall over 50 ms), lange oppgaver (PerformanceObserver), tid per KROKER.sim- og
KROKER.tegn-krok (pakket inn, navngitt med [[FunctionLocation]]), tid per setInterval/setTimeout/rAF/observatør-jobb (pakket inn i
en init-skript, navngitt med fil:linje), Performance-metrics (LayoutCount/RecalcStyleCount per sekund), heap, CPU-profil (selvtid per
funksjon/fil og hvem som kaller de dyre innebygde), DOM-endringer per element (MutationObserver) og localStorage per nøkkel.
Sammenlignet med `75324f5` (claude/nattfiks før denne pakka) og `110e6cd` (publisert før natt), kjørt rett etter hverandre.

NB: testmaskinen tegner lerretet i programvare (ingen grafikkort). Der koster `drawImage` mye mer enn hos spilleren, så tallene
viser retningen, ikke bildefarten hos ham.

## Hva som var dyrest

Målt på `75324f5` (PC 1×, kameraet flyttes; hovedtråden var full: ca. 1000 ms arbeid per sekund):
1. **Lerretet i 2D** – ca. 460 ms per sekund i `drawImage` (+ like mye i nettleserens eget arbeid). Hvert bilde tegnet hele kartet på
   nytt: forstørrede fliser (reserve, underlag og myke kanter mens de lastes), og så TÅKA OG SIKTFELTENE (`tegnEnheter`/`tegnTåke`):
   fire–seks fullskjerms tegninger med forstørrede siktbilder – målt **22 ms per bilde på PC og 24 ms på mobil**, mer enn kartet selv
   (6 ms når flisene er ferdige). Kartlyset (natt/regn) er i tillegg blandingsmoduser over hele skjermen.
2. **Layout hvert bilde** (21 per sekund = én per bilde): `tegnHud` skrev klokka, MB, hentinger, høyden og målestokken hvert bilde
   (også når teksten var lik), oljetelleren `#sOlje` ble skrevet to ganger per bilde (sim og tegn), og ressurser-visningens tegnekrok leste
   `getBoundingClientRect` på loggen hvert bilde – midt i tegningen, så nettleseren måtte regne ut siden på nytt. Granatknappen fikk ny
   `innerHTML` ti ganger i sekundet.
3. **Lagringen**: «riksbrudd-verden» (ca. 6 kB) ble skrevet 1,2 ganger i sekundet, ikke hvert 5. s: pauselagringen (setInterval hvert
   sekund «når klokka har flyttet seg») slo til hele tiden mens spillet gikk.
4. KROKER.tegn-krokene: 7–10 ms per bilde sammen (leir-visning 0,4–0,6 ms – jobblista ble sortert på nytt for hvert bygg –, varelager 0,25,
   kjøretøy 0,2 …); KROKER.sim-krokene ca. 1 ms per bilde. Hundene (leirliv3d) bygget byggliste og hjørner på nytt hvert bilde.
5. Ingen jobb i setInterval/setTimeout var stor (alle under ca. 1 ms per kall på PC). Heapen vokser ikke.


## Hva som er rettet

Alt i `site/dovre-fliser/` (ingen funksjoner er tatt bort; bildet er likt – vakta sammenligner punkt for punkt):
1. **KARTBUFFER** (index.html: `KARTBUF`, `FLISVER`, `kartFerdig`, `kartTilBuffer`, nøkkelen i `tegn()`): bunnen av kartet (bakgrunn,
   vest, fliser, kartlys) tas vare på når kameraet har stått stille i to bilder og ingen flis tones inn / er ufullstendig, og tegnes da med
   én kopi. `FLISVER` øker ved `FERDIG.set/delete/clear` og når en flisjobb er ferdig (også ved feil), så bufferen aldri viser et gammelt
   kart, og manglende fliser bes om igjen. `KartLys.nøkkel()` (kartlys.js) er med i nøkkelen. `KARTBUF.av = true` slår den av.
2. **TÅKE OG SIKT SAMLET** (index.html: `TSBUF`, `tåkeSiktNøkkel`, `tegnSiktLys`, `tegnTåke(mål)`): tåka og de lyse siktfeltene tegnes i
   ett eget lag som gjenbrukes så lenge kameraet, `siktVersjon`, det valgte laget, lagene som ser/lyser, kameraene (`KAMERA_NOKKEL`) og
   dronene er de samme – høyst 1 s gammelt. Samme rekkefølge som før (kildene legges oppå hverandre likt). Målt: 22 -> 1 ms per bilde (PC).
   `KROKER.siktlys` tegnes fortsatt hvert bilde. `TSBUF.av = true` slår det av.
3. **Statuslinja**: `hudTekst(id, t)` i index.html skriver bare når teksten er endret (tegnHud); målestokkens bredde og `hidden` likeså.
   `#sOlje` (okonomi-visning.js) bare ved endring. Granatknappen (bakkekamp-visning.js) bygges bare når tallet endres.
   Ressurser-visningen leser loggens plass bare når det finnes et hogst-/rivefelt, og høyst hvert 0,4 s. Layout: 21 -> 1–3 per sekund.
4. **Lagringen** (lagring.js): pauselagringen hvert sekund gjelder bare når `KROKER.sim` ikke har gått på 1,5 s (pause, kort, møte) –
   ellers lagres verden hvert 5. s som før. 1,2 -> 0,2 skrivinger i sekundet.
5. **Hundene** (leirliv3d.js): regnes høyst ti ganger i sekundet med oppsamlet tid; `Leirliv3d.steg` (vaktene) regner rett (`hundSim.rå`).
6. **Leir-visningens tegnekrok** (leir-visning.js): jobblista én gang per bilde (før én gang per bygg – med byggesettdeler hundrevis).

## Ikke gjort / gjenstår

- 3D-tegningen (annen hjelper). `mobiltekst.js` (bare 3D på telefon, hvert 0,15 s: querySelectorAll + getComputedStyle +
  getBoundingClientRect for ca. 30 elementer) er ikke endret – ikke målt i 3D her.
- Tegningen MENS flisene lastes og mens kameraet drar (reserve/underlag/myke kanter, ny tåke hvert bilde) er som før – bufferen hjelper
  bare når kameraet står stille. På en strupet «telefon» tar det 10–12 s før alle flisene er der; da er bildet like tungt som før.
- KROKER.tegn-krokene tegner fortsatt alt hvert bilde (7–10 ms på PC i testmaskinens programvaretegning); Etikett måler tekst
  (measureText) hvert bilde uten mellomlager.
- Bildefarten er ikke tak-begrenset i 2D (alt som beveger seg tegnes i hvert bilde).
- Testmaskinen har ikke grafikkort: hos spilleren (Iris Xe, iPhone) er `drawImage` billigere, så gevinsten der er mindre i ms, men det
  er samme arbeid som er borte (mindre varme/batteri, mer luft til simuleringen).


## Tallene før og etter

Kjørt rett etter hverandre på samme maskin (en annen hjelper målte 3D samtidig – noe støy). «> 50 ms» = bilder over 50 ms i 20 s.
«Lerret» = tid i nettleserens tegnefunksjoner (drawImage, fill …) per sekund. Spilløkka = hele rAF-løkka (sim + tegn) per sekund.
På mobil (4× strupet) er nesten alle bilder over 50 ms både før og etter – se snitt og 95-persentil der; «> 50 ms» stiger fordi det er
flere bilder. «JS ms/s» stiger etter fordi det tegnes 2,5 ganger så mange bilder – per bilde er JS-tida lavere (ca. 3,4 -> 2,0 ms på PC).


### PC 1400 × 860, kamera flyttes hvert 3. s

| Versjon | Tempo | Bilder/s | Snitt ms | 95-pers. ms | > 50 ms | Lange oppgaver n / ms / maks | Layout per s / ms | Stil per s / ms | JS ms/s | Lerret ms/s | Spilløkka ms/s | Heap MB vekst |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 110e6cd (før natt) | 1× | 20.2 | 49.9 | 66.7 | 117 | 127 / 7744 / 119 | 21.2 / 5.7 | 50.9 / 5.5 | 60.4 | 468.2 | 531.13 | 3 |
| 110e6cd (før natt) | 10× | 20.8 | 48.4 | 66.7 | 111 | 114 / 6796 / 89 | 22.2 / 5.3 | 52.2 / 5.7 | 66.3 | 462 | 531.47 | 3.8 |
| 110e6cd (før natt) | 60× | 20.8 | 48.3 | 66.7 | 91 | 101 / 5896 / 117 | 22.9 / 4.9 | 52.1 / 5.6 | 69 | 455.3 | 527.64 | 15.8 |
| 75324f5 (nattfiks, før) | 1× | 20.3 | 49.6 | 66.7 | 107 | 103 / 6441 / 135 | 21.4 / 5.1 | 50.1 / 5.5 | 68.4 | 462.4 | 531.31 | 13.6 |
| 75324f5 (nattfiks, før) | 10× | 20.2 | 49.6 | 66.7 | 99 | 112 / 6435 / 122 | 21.7 / 5.6 | 49.7 / 6.2 | 71.3 | 452.3 | 527.08 | -0.9 |
| 75324f5 (nattfiks, før) | 60× | 19.8 | 50.7 | 66.7 | 117 | 117 / 7037 / 92 | 22.2 / 5.5 | 49.1 / 5.8 | 70 | 456.2 | 528.91 | -4 |
| etter (ut12-hakk2d) | 1× | 52.8 | 19.1 | 33.4 | 12 | 14 / 859 / 79 | 1 / 0.2 | 61.4 / 5.1 | 102.5 | 92.2 | 209.1 | 3.6 |
| etter (ut12-hakk2d) | 10× | 52 | 19.2 | 33.4 | 6 | 7 / 429 / 76 | 1.6 / 0.6 | 60.8 / 5.6 | 109.1 | 78.5 | 203.2 | 5.6 |
| etter (ut12-hakk2d) | 60× | 52.9 | 19 | 33.3 | 11 | 14 / 784 / 64 | 3.2 / 0.6 | 61.9 / 5.5 | 107.8 | 86.9 | 211.26 | -2 |

### PC 1400 × 860, kamera står stille

| Versjon | Tempo | Bilder/s | Snitt ms | 95-pers. ms | > 50 ms | Lange oppgaver n / ms / maks | Layout per s / ms | Stil per s / ms | JS ms/s | Lerret ms/s | Spilløkka ms/s | Heap MB vekst |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 75324f5 (nattfiks, før) | 1× | 20.4 | 49.5 | 83.3 | 104 | 109 / 7078 / 150 | 21.5 / 5.3 | 49.5 / 5.6 | 67.1 | 461.6 | 523.77 | 10.1 |
| 75324f5 (nattfiks, før) | 10× | 20.6 | 48.6 | 66.7 | 100 | 100 / 5736 / 94 | 22.1 / 5.7 | 50.4 / 5.9 | 67 | 451.6 | 521.3 | 11.2 |
| 75324f5 (nattfiks, før) | 60× | 19.5 | 51.6 | 83.2 | 126 | 156 / 9305 / 127 | 21.7 / 5.9 | 47.5 / 5.8 | 74.2 | 443.2 | 522.28 | -2 |
| etter (ut12-hakk2d) | 1× | 52.7 | 19.1 | 33.4 | 12 | 12 / 811 / 108 | 1 / 0.3 | 62.6 / 5.4 | 105.4 | 87.7 | 212.61 | -5.3 |
| etter (ut12-hakk2d) | 10× | 48.8 | 20.6 | 33.4 | 10 | 13 / 748 / 68 | 1.7 / 0.4 | 58.6 / 5.8 | 112.9 | 81.3 | 214.48 | 4.8 |
| etter (ut12-hakk2d) | 60× | 50.6 | 19.9 | 33.4 | 10 | 9 / 518 / 64 | 3.2 / 0.8 | 60.5 / 6 | 113.9 | 80.5 | 215.32 | -5.8 |

### Mobil 390 × 844, CPU 4× strupet, kamera flyttes hvert 3. s

| Versjon | Tempo | Bilder/s | Snitt ms | 95-pers. ms | > 50 ms | Lange oppgaver n / ms / maks | Layout per s / ms | Stil per s / ms | JS ms/s | Lerret ms/s | Spilløkka ms/s | Heap MB vekst |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 110e6cd (før natt) | 1× | 3.2 | 316.2 | 449.9 | 74 | 74 / 21466 / 441 | 3.3 / 3.4 | 16.4 / 48.1 | 88.7 | 462.7 | 519.71 | -8.2 |
| 110e6cd (før natt) | 10× | 3.9 | 261.2 | 316.7 | 88 | 87 / 20861 / 330 | 4 / 4 | 19.3 / 55.6 | 91 | 464.8 | 524.32 | -9 |
| 110e6cd (før natt) | 60× | 3.6 | 283.1 | 366.6 | 80 | 80 / 20767 / 418 | 3.7 / 3.3 | 18 / 60.2 | 106 | 450.7 | 525.12 | -1.8 |
| 75324f5 (nattfiks, før) | 1× | 2.9 | 364.4 | 500 | 66 | 66 / 21303 / 476 | 2.9 / 3.7 | 15.1 / 52.5 | 99.3 | 465 | 525.08 | -2.3 |
| 75324f5 (nattfiks, før) | 10× | 3.6 | 281.1 | 350 | 82 | 82 / 20911 / 362 | 3.7 / 3.5 | 18.5 / 62.6 | 97.7 | 452.2 | 521.86 | 13.7 |
| 75324f5 (nattfiks, før) | 60× | 3.5 | 299.5 | 383.4 | 76 | 75 / 20036 / 389 | 3.6 / 4.1 | 17.9 / 61.6 | 130.8 | 420 | 518.33 | -30.1 |
| etter (ut12-hakk2d) | 1× | 6.6 | 155.7 | 349.9 | 144 | 141 / 19819 / 408 | 0 / 0 | 13.9 / 20.4 | 121.1 | 247.6 | 341.44 | -11.8 |
| etter (ut12-hakk2d) | 10× | 9.3 | 109.2 | 233.3 | 188 | 189 / 19146 / 297 | 0.2 / 0.1 | 17.4 / 24.3 | 149.4 | 197.3 | 327.81 | 0.7 |
| etter (ut12-hakk2d) | 60× | 8.5 | 120.4 | 250 | 180 | 184 / 19941 / 337 | 1.2 / 1.2 | 17.8 / 37.5 | 148.4 | 212.9 | 339.95 | 13.5 |

### Mobil 390 × 844, CPU 4× strupet, kamera står stille

| Versjon | Tempo | Bilder/s | Snitt ms | 95-pers. ms | > 50 ms | Lange oppgaver n / ms / maks | Layout per s / ms | Stil per s / ms | JS ms/s | Lerret ms/s | Spilløkka ms/s | Heap MB vekst |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 75324f5 (nattfiks, før) | 1× | 3 | 347.1 | 466.6 | 63 | 63 / 19801 / 501 | 3 / 3.5 | 15.9 / 52.1 | 97.4 | 446.4 | 506.62 | 0.3 |
| 75324f5 (nattfiks, før) | 10× | 3.4 | 298.2 | 399.9 | 73 | 72 / 19504 / 378 | 3.5 / 3.9 | 18 / 59.5 | 106.4 | 454.3 | 529.59 | -14.6 |
| 75324f5 (nattfiks, før) | 60× | 3.6 | 289.8 | 366.7 | 75 | 75 / 19725 / 383 | 3.7 / 4.2 | 18.4 / 59.7 | 110.9 | 452 | 532.75 | 10.8 |
| etter (ut12-hakk2d) | 1× | 7.4 | 137.3 | 283.3 | 156 | 157 / 19579 / 401 | 0 / 0 | 14.2 / 18.3 | 118.4 | 235.8 | 331.06 | -0.2 |
| etter (ut12-hakk2d) | 10× | 10.2 | 101.8 | 216.7 | 207 | 210 / 18984 / 294 | 0.2 / 0.3 | 17.2 / 23.3 | 152.5 | 170.4 | 295.76 | 0.5 |
| etter (ut12-hakk2d) | 60× | 7.7 | 133.8 | 266.7 | 161 | 161 / 19106 / 340 | 1.2 / 1 | 16.5 / 39.8 | 162 | 207.8 | 349.03 | 9.6 |


#### Dyreste jobber, PC 1×, før -> etter (ms per sekund)

- raf index.html:3645: 531.31 -> 209.1 (maks 85.6 -> 44.8)
- tegn spill/leir-visning.js:720: 12.81 -> 23.95 (maks 23.6 -> 6.9)
- sim spill/folkgang-visning.js:56: 5.02 -> 6.03 (maks 5.7 -> 5.3)
- tegn spill/varelager-visning.js:146: 4.9 -> 12.31 (maks 2.8 -> 2.5)
- raf før: 3.94 -> 1.76 (maks 83 -> 36.9)
- tegn spill/kjoretoy-visning.js:204: 3.62 -> 7.07 (maks 2.1 -> 2.2)
- tegn spill/ressurser-visning.js:183: 2.65 -> 4.18 (maks 1.4 -> 1.3)
- tegn spill/produksjon-visning.js:224: 2.57 -> 5.18 (maks 0.9 -> 0.4)
- tegn spill/leir2d.js:507: 2.53 -> 6.59 (maks 0.8 -> 2.9)
- tegn spill/okonomi-visning.js:91: 2.42 -> 4.51 (maks 3.5 -> 1.1)
- sim spill/leir-visning.js:192: 2.36 -> 5.36 (maks 0.5 -> 2.4)
- tegn spill/leir2d.js:548: 2.01 -> 6.59 (maks 0.8 -> 2.9)
- sim spill/okonomi-visning.js:25: 1.94 -> ? (maks 9.1 -> ?)
- tegn spill/ressurser-visning.js:164: 1.56 -> 4.18 (maks 1.1 -> 1.3)
- tegn spill/baering-visning.js:90: 1.48 -> 3.41 (maks 0.7 -> 1.7)

Lagring per nøkkel (før -> etter, skrivinger per s / kB per s):
- riksbrudd-verden: 1.18 / 7 -> 0.19 / 1.1
- riksbrudd-varer: 0.24 / 1.5 -> 0.24 / 1.5
- riksbrudd-klokke: 4.52 / 0.2 -> 4.03 / 0.2
- riksbrudd-baering: 0.19 / 0.1 -> 0.19 / 0.1

DOM-endringer per s (før -> etter):
- childList #sOlje: 40.6 -> 0
- childList #sDag: 20.3 -> 0
- childList #sKB: 20.3 -> 0
- childList #sReq: 20.3 -> 0
- childList #sH: 20.3 -> 0.3
- childList #skalaTekst: 20.3 -> 0
- childList #granatknapp: 17.7 -> 0
- attributes >div.top>div.stats>div.lager@title: 8.1 -> 8
- attributes >html>body.spill@class: 7.4 -> 0
- attributes #kommer>button@hidden: 5.1 -> 5

**Kort:** PC 20 -> 49–53 bilder/s, 95-persentil 67–83 -> 33 ms, bilder over 50 ms 99–126 -> 6–12 per 20 s, lange oppgaver 6–9 s -> 0,4–0,9 s
per 20 s, layout 21 -> 1–3 per s, lerret 460 -> 80–90 ms/s, spilløkka per bilde ca. 26 -> 4 ms. Mobil (4× strupet): 3–3,6 -> 6,6–10 bilder/s,
snitt 290–360 -> 100–155 ms. Etter lastingen, stille kamera på 60× (probe3.js): ca. 14 bilder/s mot 3,5.


## Vakt og prøver

- `pipeline/fliser/vakter/ut12-hakk2d.js`: legger 18 bygg og 40 folk, kjører `sim()` (60×) og `tegn()` i 3–4 s med tidtaking rundt hver
  krok i KROKER.sim og KROKER.tegn; feiler når én krok bruker mer enn 1,5 ms (mobil 2,5) per kall i snitt eller 40/60 ms i lengste kall,
  sim() per bilde over 6/10 ms, tegnekrokene sammen over 14/24 ms per bilde, eller `LagringSpill.lagre()` over 25/40 ms. SELVTEST: en krok
  som bruker 6 ms per kall legges inn og MÅ bli funnet (den ble det: 6,0–6,2 ms). Kartbufferen: brukt med stille kamera og ferdige fliser,
  likt bilde med og uten KARTBUF/TSBUF (avvik 0 av 255), ikke brukt etter at kameraet flyttet seg. Setter alt tilbake. Grønn på PC og mobil.
- Vaktene ui, telefon, ut11-mobiltekst, spill2d, leir2d, ut8-kr-telefon og ut9-liv: grønne på PC og mobil (`kn.js`). ut9-liv fant at
  `Leirliv3d.steg` ikke lenger flyttet hunden etter tidsbegrensningen – rettet (`hundSim.rå`).
- Regeltester: test_lagring, test_kartlys, test_leirliv, test_ressurser, test_bakkekamp, test_leir, test_okonomi, test_kommando,
  test_tilfeldig, test_etikett – grønne.
- Bilder: scratchpad `natt/ut12-hakk2d/bilde-pc.png`, `bilde-mobil.png` (og `-utenbuffer` – like).
- Verktøy (scratchpad `natt/ut12-hakk2d/`): `maal.js` (målingen), `tabell.js` (tabellene), `probe.js` (hvem endrer DOM), `probe2.js`
  (ms per del av tegn()), `probe3.js` (treff i bufferne under spill, også strupet), `kjor-slutt.sh`.

## API

- `KARTBUF` { c, nøkkel, forrige, treff, lagret, av }, `FLISVER`, `kartFerdig(z, liste)`, `kartTilBuffer(nøkkel)` – index.html.
- `TSBUF` { c, nøkkel, tid, maksMs: 1000, treff, tegnet, av }, `tåkeSiktNøkkel(sider)`, `tegnSiktLys(g, sider, vx0, vy1, m)`,
  `tegnTåke(mål = ctx)` – index.html. Nye ting som endrer tåka i 2D uten å endre siktVersjon/kamera/lag/droner/kameraer, må inn i
  `tåkeSiktNøkkel` (ellers kommer de med høyst 1 s forsinkelse).
- `hudTekst(id, tekst)` – index.html. `KartLys.nøkkel()` – kartlys.js. `hundSim.rå` – leirliv3d.js.
