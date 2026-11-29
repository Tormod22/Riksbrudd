# ut12-takt – én felles takt for grensesnittet (29. nov natt)

Brukeren: «Spillet er litt hakkete, fiks det.» (PC: Intel Iris Xe / Edge; iPhone.) De to forrige hjelperne (ut12-hakk2d, ut12-hakk3d)
fant at det som var igjen – særlig på telefon – var grensesnittets egne tidtakere: over hundre setInterval-er (100., 120., 150., 250. … ms)
som hver ble en egen oppgave, ofte med lesing av plass/stil (getBoundingClientRect/getComputedStyle) rett etter at en annen hadde skrevet.

## Hva som er laget

**spill/takt.js (ny, window.Takt, lastes som FØRSTE skript i index.html)** – reglene (planleggeren) er uten DOM, test `pipeline/fliser/test_takt.js`.
- `Takt.hver(ms, fn, { les, når, skjult, iPause, leser, navn })` og `Takt.intervall(fn, ms)` (som setInterval, samme rekkefølge på argumentene).
  Alle jobbene står på ett rutenett (tiden delt på ms, ms rundet til 50): jobber som har forfall samtidig, kjøres i SAMME oppgave.
  Høyst én oppgave per 50 ms (i praksis ca. 15 i sekundet) i stedet for én per jobb.
- Først les, så skriv: `les` (og jobber med `leser: true`) kjøres for alle jobbene i takten før noen `skriv`/fn – siden regnes ut høyst
  én gang per takt for dem.
- Hopper over: skjult fane (document.hidden) for jobber uten `skjult: true`; `når: () => false` (lukket panel, 2D/3D, ikke telefon …);
  `iPause: false` i pausen. `Takt.intervall` har `skjult: true` (oppfører seg som setInterval).
- Budsjett: 8 ms per takt (målt glidende snitt per jobb); resten venter til neste takt, de mest forsinkede først (ingen sulter).
- Feil i en jobb meldes som før (kastes på nytt i en egen tidtaker, så de synes på skjermen og i testene) og stopper ikke de andre.
- Skriv bare ved endring: `Takt.tekst / klasse / skjul / attr / stil / html` (samme mønster som hudTekst).
- Telling: `Takt.tell` teller alle tidtakere (setTimeout/setInterval, også taktene) og bilder (rAF) som går, uansett hvem som laget dem;
  `Takt.tall()` gir tid og antall per jobb (navnet er fil:linje der jobben ble laget).

**Flyttet over til takten** (Takt.intervall, ett ord byttet per linje – samme funksjon og samme ms): 116 setInterval-er i 76 filer.
Beholdt som egne setInterval (med vilje): lyd.js (lydstyrken når fanen skjules), flerspiller-visning.js ping og posisjon (nettet),
lagring.js (lagring i pause), og de som lagrer id-en og stopper seg selv (logglager, scenario-visning, skudd mens knappen holdes).
Ekstra for de verste:
- mobiltekst.js: delt i les (plassene) og skriv (flytt/skjul) og bare når regelen gjelder (telefon i 3D) eller noe er flyttet herfra.
- bakkekamp-visning.js: granatklokka (hvert 33. ms = 30 tidtakere i sekundet hele tiden) går nå bare mens en granat er i lufta.
- narhud.js (hullene i 3D-overlegget) og kompakt.js (UI_TOPP3D): leser bare – i takten før skrivingene; narhud bare i 3D.
- flerspiller-visning.js (hvert 100. ms): bare når tilkoblet / en leir venter / tiden regnes fram. strategi-visning.js: bare når krigskartet er åpent.
- Skriv bare ved endring der det ble skrevet samme verdi hvert sekund eller oftere: kommandolinjas knapper (spillhud.js: hidden/på/aria-label),
  værflisa på telefon (spillhud.js), lagerflisenes tittel (lager-visning.js satte title hvert sekund, flistips.js flyttet den til data-tittel
  hvert 0,7 s – nå skrives data-tittel direkte), Gå-knappen (gange.js), Sekk (utstyr.js), Deg/Utenfra (karakter.js), opplæringsboksen
  og ringen (opplaering.js: classList.add('på') ga en skriving hver gang).

**Vakter**
- `pipeline/fliser/vakter/ut12-takt.js` (ny): måler 3 s – tidtakere per sekund (Takt.tell, budsjett 45), takter per sekund (21) og
  DOM-skrivinger per sekund (MutationObserver, budsjett 45 PC / 55 telefon), at ingen jobb feilet, og at Takt.tekst/klasse/skjul/attr
  skriver bare ved endring. I 3D slås tegningen av mens det måles (programvare-grafikk: sekunder per bilde, da går nesten ingen tidtakere).
  SELVTEST (feil lagt inn med vilje): en setInterval hvert 10. ms som skriver ny tekst – funnet hver gang (ca. 120 tidtakere og 110
  skrivinger per sekund). Før selvtesten virket i 3D, fant den IKKE feilen (5 tidtakere/s med programvare-tegning) – derfor tegningen av.
- ut10-skap feilet i 3D (også på claude/nattfiks): vakta trykket i 2D-kartet (KROKER.trykk) mens 3D var på. I 3D er 2D-kartet skjult,
  og leirskap-visning.js sin 2D-krok svarer bevisst nei når på3d (leir-visning.js tok da trykket og åpnet byggpanelet). Feilen lå i
  vakta: i 3D åpnes skapet nå slik knappen «Åpne kjøleskapet» / E gjør (LeirskapSpill.åpne); 2D som før. Spillet er ikke endret.
- ut8-kr-telefon feilet også i 3D på claude/nattfiks (to steg): Marsjer og «Vis i kartet» flytter bevisst ikke 2D-kartet i 3D. I 3D prøver
  vakta nå selve innrammingen (Telefonro.visMarsj) og at «Vis i kartet» sier i loggen hvor oppdraget ligger.

## Tallene før og etter

TALL

## Ikke gjort / gjenstår
- Jobbene gjør det samme arbeidet som før når de går (bare samlet, og noen sjeldnere/bare når de trengs). De dyreste per kall på telefon
  (mobiltekst, spillhud.oppdater/passInn, visTlfVær, skjermlag, telefon.pass, paneler.sjekk) leser og skriver fortsatt om hverandre inne i
  seg selv – bare mobiltekst er delt i les/skriv. Neste steg: del de andre på samme måte (`{ les, skriv }`).
- rAF-løkkene i fps.js og flerspiller-visning.js (glid) går fortsatt hvert bilde (billige).
- Lerretsteksten i 3D-overlegget (ctx.font) – se ut12-hakk3d.
- Testmaskinen har ikke grafikkort; tallene viser retningen. Be brukeren om «Mål hakk» på Iris Xe og iPhone.

## Filer
Ny: spill/takt.js, pipeline/fliser/test_takt.js, pipeline/fliser/vakter/ut12-takt.js, dette notatet.
Endret: index.html (skripttaggen for takt.js, første skript), 76 filer i spill/ (setInterval -> Takt.intervall), mobiltekst.js,
bakkekamp-visning.js, narhud.js, kompakt.js, flerspiller-visning.js, strategi-visning.js, spillhud.js, lager-visning.js, flistips.js,
gange.js, utstyr.js, karakter.js, opplaering.js; vaktene ut10-skap.js og ut8-kr-telefon.js.
Verktøy (scratchpad natt/ut12-takt/): maal.js (tidtakere per kilde, stil/layout, lange oppgaver, rammetid, DOM-skrivinger, jobbene i
Takt; `{"mob","cpu","d3","sek"}`), probe-tom.js (skrivinger med samme verdi, med kilde), kn.js / k3n.js (vaktene i 2D / 3D), base/
(claude/nattfiks før pakka, for før-målingene).
