# ut12-hakk3d – mindre hakk i 3D (29. nov natt)

Brukeren: «Spillet er litt hakkete, fiks det.» (PC: Intel Iris Xe / Edge; iPhone.) Denne pakka tar 3D: krokene i hvert bilde,
byttet av utsnitt, skyggeprogrammene og det som bygges mens du går. 2D, panelene og KROKER.sim er en annen hjelpers del.

## Slik er det målt
`scratchpad/natt/ut12-hakk3d/maal.js` (ny): starter et nytt spill på /norge med ekte kartdata (dev.py), leir ved Dombås med 18 ferdige
bygg og ti folk, tempo 1×, og måler i 3D mens du flyr (kameraet sirkler og flytter seg 240 m/s, så det kommer nye utsnitt) eller går
(Gå, tasten W, svinger). Tegningen er slått av (`render` = ingenting) – programvare-grafikken her ville ellers fylle tråden – så tallene
er spillets egen regning. Det måles:
- pausene mellom bildene (snitt, 95-persentil, maks, antall over 50 ms) og lange oppgaver (PerformanceObserver), med CPU-profil
  av hva de lange oppgavene består av;
- JS-tid per bilde for hver krok i KROKER.ramme3d/tegn3d/sim og de faste funksjonene i tegn3d (lodTrær, gress3d, kjøretøy3d …);
- NYE SKYGGEPROGRAMMER: `renderer.compile(scene)` hvert 0,7 s og `gl.linkProgram` telles – det er det grafikkortet ellers måtte lage
  i det første bildet der en ting synes (kan ikke tidsmåles her, men tallet er det samme på Iris Xe og iPhone);
- valgfritt Chrome-sporing (`"trace": true`): hva som tok tiden i pausene (tidtakere, stil/oppsett, GC, JS per fil:linje).
`sml.sh` kjører de samme scenarioene mot flere arbeidstrær etter tur: «for» = 110e6cd (før natta), «base» = claude/nattfiks (før denne
pakka), «ny» = denne grenen.

## Det dyreste (funnet)
1. **Skyggeprogrammene ble kastet og laget på nytt ved hvert nytt utsnitt**: three.js kaster et program når det siste materialet som
   brukte det, frigjøres – og det nye utsnittet lager like materialer. Målt 30–39 nye programmer per innsetting, 137–147 på 40 s flyging.
   Å lage et program er tregt på grafikkortet (ANGLE/Direct3D, Safari) og skjer i bildet rett etter byttet. Dette er trolig den
   største enkeltårsaken til hakk ved bytte på brukerens maskiner.
2. **Ting som først synes når du går** (regn/snø, gress, blomster, nærskog, våpenet i hånda …) lagde 21 nye programmer de første
   sekundene etter «Gå».
3. **Blomstene rundt deg** (vegetasjon3d.js oppdaterVekst): 18 000 forsøk i ett strekk hver 12. meter du gikk – 60–90 ms i ett bilde,
   mest fordi hvert forsøk spurte alle leirbyggene (Interior3d.iLeirbygg uten rask boks-test).
4. **Leirens modeller lages på nytt ved hvert bytte** (leir-visning.js lagLeir3d): 70–110 ms av bildet der et utsnitt settes inn (18 bygg).
5. **Fjernbyen** (fjernby3d.js): punktene for holt og hus i ett strekk når fjernringen kom – 73 ms i ett bilde.
6. **Fjernkartet** (fjernkart3d.js): naturfarger på 1024² i ett strekk – 100–120 ms i ett bilde mens du flyr.
7. **Stiene** (sti3d.js) i sett3d: 35–45 ms av byttebildet.
8. **Steiner og busker** (smått3d i index.html): 50–80 ms uten pust i et utsnitt med hus.
9. **Oppløsningen gikk ned og opp igjen etter hakk**: to hakk på 250 ms (et bytte) ga et snitt over 28 ms, oppløsningen ble senket
   (setSize, 15–25 ms + ny tegnebuffer) og hevet igjen litt etter – to ekstra hakk per bytte.
10. **Telefonen**: HUD-en (tegnHud) satte samme tekst i hvert bilde – stil og oppsett for hele siden ble regnet på nytt hvert bilde;
    byliv3d lagde nye tabeller for hver figur hvert bilde (søppelinnsamling); leirens interiør ble bygget om for alle bygg i samme øyeblikk
    når tingene i leiren endret seg et trinn.

## Rettet
- **spill/hakk3d.js (ny, window.Hakk3d)**: (1) hvert skyggeprogram får ett ekstra «bruk» første gang det sees, så det aldri kastes
  (høyst 220 – resten som før); (2) FORVARMING: tre bilder etter hver innsetting `renderer.compile(scene)` – programmene for alt i scenen,
  også det som ikke synes ennå, lages da i et bilde som uansett er tregt; (3) måling per krok for vakta (`Hakk3d.mål/tall`).
- vegetasjon3d.js: blomster/bregner/siv i biter (generator vekstG, 4 ms per bilde, de gamle står til de nye er klare; samme regning og
  tilfeldighet). På svært treg maskin (snitt over 120 ms – programvare-grafikk/testene) i ett strekk som før. `Vegetasjon3d.vekstJobb()`.
- interior3d.js: `Interior3d.iLeirbygg` tester byggets boks først (samme svar).
- leir-visning.js: modellene til ferdige bygg huskes mellom innsettingene (nøkkel type|nivå|id – modeller-leir2 leser bare b.id og
  b.nivå); de som ikke brukes lenger, frigjøres.
- fjernby3d.js: punktene regnes med kjørAsynk og byttes inn når de er klare (testene: i ett strekk som før).
- fjernkart3d.js: naturfarger i striper på 64 rader med pust.
- sti3d.js: lages som generator; i forbered3d-kroken før byttet (u.stiKlar), ellers som før.
- index.html: pust mellom radene i smått3d; `R.skalaSnitt` (et bilde teller høyst 60 ms) styrer oppløsningen (R.rammeSnitt og
  grafikknivået som før); tegnHud skriver bare det som er endret (hudTekst).
- byliv3d.js: fargene per figur og benkefolket huskes (samme svar). hyller-visning.js: leirens interiør bygges om ett bygg per bilde
  (i testene straks, som før), og tidtakeren gjør ingenting i 2D.

## Tall før og etter (tegning av, tempo 1×, 1000 × 640; «mobil» = 390 × 844 med CPU ×4 struping)
for = 110e6cd (før natta), base = claude/nattfiks (før pakka), ny = denne grenen. Programvare-grafikk og fire delte kjerner: tallene
varierer ±20 % mellom kjøringer; det som teller, er størrelsesordenen. «Nye programmer» er det sikreste tallet.

| Scenario | versjon | pauser > 50 ms | 95 % pause | lange oppgaver (antall / sum / lengste) | verste tegn3d | nye skyggeprogrammer |
|---|---|---|---|---|---|---|
| Dombås, går 25 s (leir med 18 bygg) | for | 15 | 24,9 ms | 10 / 980 ms / 159 ms | 122 ms | 59 |
| | base | 49 | 46,4 ms | 10 / 1333 ms / 241 ms | 219 ms | 58 |
| | ny | 13 | 25,6 ms | 7 / 508 ms / 117 ms | 93 ms | 12 |
| Dombås, flyr 40 s (4–5 nye utsnitt) | for | 26 | 33,4 ms | 26 / 2578 ms / 240 ms | 122 ms | 147 |
| | base | 42 | 38,7 ms | 40 / 3882 ms / 302 ms | 134 ms | 137 |
| | ny | 25–27 | 28,6 ms | 21 / 1600 ms / 205 ms | 83–108 ms | 11 |
| Lillehammer, går 25 s | base | 17 | 32,4 ms | 19 / 1755 ms / 192 ms | 115 ms | 59 |
| | ny | 18 | 27,1 ms | 14 / 1086 ms / 179 ms | 153 ms | 9 |
| Telefon (CPU ×4), går 25 s | base | 212 | 209 ms | 157 / 12 292 ms / 277 ms | 236 ms | 19 |
| | ny | 209–211 | 183–187 ms | 84–88 / 5 900–6 500 ms / 242–422 ms | 204–350 ms | 7 |

Krokene (JS per bilde, Dombås, går): plantene (vegetasjon3d) verste bilde 75 ms -> 9–12 ms; hele tegn3d i snitt 3,5 -> 2,4 ms.
Byttebildet (sett3d) med leir: 184–216 ms -> 62–144 ms (leirmodellene 85–107 ms -> 18 ms). Telefonen: stil/oppsett i pausene
837 -> 598 ms på 12 s (HUD-en skriver bare endringer). Sporing på telefonen viser at det meste av tiden i pausene der er
tidtakere i grensesnittet (1900 tidtakere på 12 s – mobiltekst 150 ms, spillhud, paneler, seier-visning, industri-visning, telefon,
kompakt, narhud 400 ms) og stil/oppsett som de og lerretsteksten (ctx.font) utløser – det er 2D/paneler (en annen hjelpers del).

Vakta `pipeline/fliser/vakter/ut12-hakk3d.js`: holdet (likt materiale etter frigjøring = 0 nye programmer, selvtest uten hold = 1),
budsjett per krok (snitt < 8 ms, ingen krok over 35 ms i ett bilde; selvtest med en krok på 80 ms), plantene i biter (selvtest med
biter av). Feil lagt inn med vilje: plantene i ett strekk igjen (`if (false && …)` i vekstBit) – vakta feilet («plantene rundt deg ble
regnet i ett strekk»). Vaktene inne, ga, figurer, folk, ut9-liv, ut9-mobler, ut9-maskiner, ut11-mobiltekst og ut12-hakk3d er grønne i 3D
på PC og mobil (scratchpad k3n.js, i den rekkefølgen). ut10-skap feiler i 3D – også på claude/nattfiks uten denne pakka (trykk i 2D
mens 3D er på), ikke rørt.

## Ikke gjort / gjenstår
- Tidtakerne i grensesnittet (se over) – flere av dem leser getBoundingClientRect/getComputedStyle og skriver stil hvert 150.–400. ms;
  på telefon er det nå den største posten. Forslag: én felles takt for dem, og bare når noe er endret. Ikke rørt (2D/paneler).
- Lerretsteksten i 3D-overlegget (ctx.font per navn/symbol) utløser stilberegning når siden er «skitten»; hvem som betaler, flytter seg
  (kjoretoy-visning, kompass, byliv …). Felles skriftstreng som settes én gang per bilde ville hjulpet.
- Første «Gå inn» i et hus lager fortsatt interiørets programmer (8 stoffer + 5 småmaterialer) første gang; etter det holdes de.
- Teksturopplastingen (lastOppIBiter, 4096²) og første tegning etter et bytte kan ikke måles med programvare-grafikk. Be brukeren om
  «Mål hakk» (☰) på Iris Xe og iPhone – «bytte»-pausene bør være kortere nå (programmene holdes).
- Vakta går ikke selv (Gå): utsnittet for gangen bygges i over ett minutt med programvare-grafikk og forstyrret vaktene etter. Den
  flyr i stedet og tvinger plantene fram (Vegetasjon3d.tving).
- Grafikken: Hakk3d.HOLD.maks = 220 programmer (Claudes tall). Målt holdt: 53–66.

## Filer
Nye: spill/hakk3d.js (lastes rett etter kvalitet.js), pipeline/fliser/vakter/ut12-hakk3d.js, dette notatet.
Endret: index.html (skripttaggen, smått3d med pust, SKALA_TAK/R.skalaSnitt i størrelse3d, hudTekst i tegnHud), vegetasjon3d.js,
interior3d.js (iLeirbygg), leir-visning.js (MODELL_LAGER, lagLeir3d -> lagLeir3dInne), fjernby3d.js, fjernkart3d.js, sti3d.js,
byliv3d.js, hyller-visning.js. Verktøy i scratchpad natt/ut12-hakk3d/ (maal.js, sml.sh, k3n.js, k3n2.js).
