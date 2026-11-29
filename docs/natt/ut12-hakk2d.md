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

(se tabellene under – fylles inn)

## Hva som er rettet

(fylles inn)

## Tallene før og etter

(fylles inn)
