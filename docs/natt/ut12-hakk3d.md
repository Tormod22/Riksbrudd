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

## Tall før og etter (tegning av, tempo 1×, 1000 × 640; «mobil» = 390 × 844 med CPU ×4)
(FYLLES INN)

## Ikke gjort / gjenstår
(FYLLES INN)
