# ut14-fs-verden – flerspiller F2a: felles tettsteder, stillingen, verdensloggen, private meldinger (3. des, hjelper A)

Plan: `docs/plan-flerspiller.md` kapittel 9.5. Gren `claude/ut14-fs-verden`. Bygger på F1 (`docs/natt/ut13-fs-*.md`).

## Hva som er laget

1. **Felles tettsteder.** Tjeneren har tabellen `tettsteder: { <tettsted-id>: <spiller-id> }` per verden (lagres med verden).
   Reglene ligger i `spill/flerspiller.js` og brukes av både tjeneren og nettleseren:
   `Flerspiller.kanTaTettsted(o)` og `Flerspiller.taTettsted(tabell, melding, av, o)`.
   - Ingen eier: du får det. Du eier det alt: ingenting skjer.
   - En annen spiller eier det: bare i **krig som gjelder** (ikke bare varslet) og bare når **eieren er pålogget**. Ellers avvist
     med en enkel tekst (`grunn`: `fred`, `allianse`, `varsel`, `borte`).
   - Mister du det hos deg (Ravnsund tar det, e.l.), meldes det fritt (`tar: false`).
   - I nettleseren (ikke på tjeneren) i tillegg: du tar det ikke mens eieren har lag (spøkelseslag) inne i tettstedet (`forsvart`).
   Nettleseren (`spill/nett-selskap.js`) sammenligner `TETTSTEDER` med tjenerens tabell hvert sekund (`NettRegler.tettPlan`):
   dine blå tettsteder som tjeneren ikke kjenner, meldes; de andres settes til eieren `'sp:<id>'` hos deg (selskapets farge i kartet
   gjennom `sidefarge`, «tilhører <selskap>» i tettstedpanelet); tar en annen spiller ditt, mister du det lokalt med meldingen
   «Du har mistet … – … har tatt det». Sammenligningen venter til spillet er lest inn (hendelsen `riksbrudd-spill` + 4 s).
   `Garnison.steg` har fått en valgfri sperre (femte parameter): `spill/garnison-visning.js` spør `NettSelskap.tettSperre(by, side, eier)`
   før et inntak går. I fred/allianse står laget uten å ta tettstedet, loggen sier hvorfor (én gang), og panelet til tettstedet
   sier det samme. Ravnsund/Mosevakt hos deg tar aldri en annen spillers tettsted (Claudes valg: det ville ellers «stjålet» det for eieren).
2. **Stillingen.** Hver nettleser sender `stilling { tall }` når tallene endrer seg (høyst hvert 5. s) og ellers hvert 30. s:
   `verdi` (kassa + prisen på de ferdige byggene – Claudes forslag), `penger`, `folk`, `lag`, `mann`, `tettsteder`, `rykte`, `bygg`.
   Tjeneren husker de siste tallene per spiller (også for dem som er borte) og sender dem videre. Panelet «Spill sammen» har
   tabellen «Stillingen» (Selskap, Verdi, Folk, Lag, Tettst., Rykte); tettstedene telles fra den felles tabellen.
3. **Verdensloggen.** Tjeneren husker de 100 siste hendelsene med verdens tid: `inn`, `krig erklært`, `krig begynt`,
   `krigen tatt tilbake`, `allianse`, `alliansen brutt`, `fred`, `handel`, `tettsted`, `tettsted tapt`. Ved pålogging følger loggen
   med i `velkommen` sammen med `sidenSist` (nummeret på den siste hendelsen du så). Nettleseren skriver «Siden sist …» i loggen
   (høyst 4 linjer) og viser alt du gikk glipp av øverst i panelet til du trykker «Lest». Panelet har lista «Hva har skjedd»
   (de 8 siste, «Vis alle N»). Nye hendelser som ikke gjelder deg selv, kommer i loggen som «I verden: …».
4. **Private meldinger.** Over meldingsfeltet: «Til alle» / «Bare <navn>» (de påloggede). Privat går som en egen meldingstype
   (`privat`), så en gammel tjener aldri sender den til alle. Hos mottakeren: «PRIVAT fra Kari (Kari AS) – bare du ser den: «…»»;
   avsenderen får kvittering «Privat til Kari: «…»». Utkastet i feltet overlever at panelet tegnes på nytt.
5. **`NettSelskap.varsler()`** → `[{ id, navn, farge, minIgjen }]` for kriger som er erklært, men ikke begynt (sortert, nærmest
   først; `navn` = selskapet). Tom utenfor en verden. Regelen: `NettRegler.varsler(dipl, megId, spillere, tidNå)`.
6. **Merke til de allierte.** «Merk et sted for de allierte» → «Velg sted i kartet» (finnes bare når du har en alliert som er
   pålogget): neste trykk i kartet (2D eller 3D) sender `merke { x, y }`. Tjeneren sender det bare til de påloggede allierte (og
   avsenderen). Merket tegnes i 2D-kartet i 10 spillminutter (ditt eget gult, de alliertes lysegrønt). Høyst 3 merker per spiller.

## Filer

- `tjener/riksbrudd-tjener.js` – tabellene `tettsteder`, `stilling`, `logg`, `nesteLogg`, `merker`, og `settNr` per spiller; nye
  meldinger (under). `tjener/LESMEG.md` avsnitt 4b. `site/tjener/riksbrudd-tjener.zip` er pakket på nytt.
- `spill/flerspiller.js` – reglene (uten DOM): `kanTaTettsted`, `taTettsted`, `rensTettsteder`, `tellTettsteder`, `rensStilling`,
  `stillingTabell`, `loggFør`, `sidenSist`, `tidTekst`, `loggTekst`, `rensMelding`, `rensMerke`, `allierte`, `LOGG_HVA`.
- `spill/nett-selskap.js` – `NettRegler.varsler/tettPlan/stillingTall/kortKr`; `NettSelskap.tettSperre/sideNavn/varsler/mineTall/
  sendMelding(tekst, til)/sendMerke(x, y, tekst)`, tilstanden `f2, tett, stilling, verdenslogg, sidenSist, merker`; panelet.
- `spill/flerspiller-visning.js` og `spill/nett-lager.js` er ikke endret (CSS-en for tabellen og loggen ligger i `nett-selskap.js`).
- Fellesfiler (lite): `spill/garnison.js` (`steg(S, byer, lag, sek, sperre)`; hendelsen `sperret`) og `spill/garnison-visning.js`
  (`spNavn`, `eierTekst`, `sperre`, `hvem`, loggen ved `sperret`, hintet i panelet). Uten `NettSelskap.på` er alt som før.
- Tester: `test_flerspiller.js`, `test_tjener_v2.js` (91 sjekker), `test_nett_selskap.js`, `test_garnison.js`.
- Vakt: `pipeline/fliser/vakter/ut14-fs-verden.js` (uten tjener, under 1 s, PC og mobil, tåler at kartet ikke har tettsteder).
  Prøvd med to feil lagt inn med vilje (sperren svarte alltid «ja»; «PRIVAT» fjernet fra meldingen): vakta fant begge.

## Protokollen (v2, nye meldinger – alt det gamle er uendret)

Nettleser → tjener:
- `tettsted { id, navn, tar }` – `tar: true` = jeg har tatt det, `false` = jeg har mistet det.
- `stilling { tall }` – tjeneren tar høyst én hvert 3. s per spiller.
- `privat { til, tekst }` – melding til én spiller (må være pålogget).
- `merke { x, y, tekst }` – merke til de påloggede allierte.

Tjener → nettleser:
- `velkommen` har nå `f2: 1` og `verden.{ tettsteder, stilling, logg, sidenSist, merker }` (`sidenSist` = null for en ny spiller).
- `tettsteder { eiere, hendelse: { id, navn, av, fra, hva: 'tatt'|'tapt' } }` – til alle ved endring.
- `tettsted-avvist { id, navn, eier, grunn, tekst }` – bare til den som prøvde.
- `stilling { fra, tall }`, `logg { ny: [hendelse] }`, `merke { merke: { fra, x, y, tekst, fraTid, til } }`.
- `melding { fra, navn, selskap, tekst, privat: true, til }` – til mottakeren og som kvittering til avsenderen.
- `feil { om: 'melding'|'merke', tekst }` når mottakeren ikke finnes/er borte eller du ikke har noen allierte pålogget.

Gammelt og nytt sammen: en F1-nettleser overser de nye meldingene og feltene. Mot en F1-tjener (ingen `f2` i `velkommen`) viser
nettleseren verken stillingen, loggen, «Bare <navn>» eller merker, sender ingen av de nye meldingene, og tettstedene er lokale som i F1.
Dette er prøvd i vakta (panelet uten `f2`, ukjent melding) og i `test_tjener_v2.js` (verdensfil uten de nye feltene), men **ikke**
med en ekte F1-tjener i nettleser.

## Tall (alle er Claudes forslag, i REGLER)

`Flerspiller.REGLER`: `maksTettsteder 3000`, `maksTettNavn 40`, `stillingHvertS 30`, `stillingMinS 3`, `maksLogg 100`,
`maksMelding 300`, `merkeMin 10`, `maksMerker 3`, `maksMerkeTekst 40`. `NettRegler.REGLER`: `tettHvertMs 1000`, `tettIgjenMs 5000`,
`tettVentMs 4000`, `stillingMs 30000`, `stillingMinMs 5000`, `loggKort 8`, `sidenSistLogg 4`.

## Prøvd

- Regeltestene over (Node) er grønne.
- To nettlesere (PC 1400×860 og telefon 390×844) mot den ekte tjeneren, `<scratchpad>/natt/fs2-verden/fs2.js`: stillingen hos
  begge, A tar Dombås → B ser «tilhører Ola AS» i panelet og sp-eier i kartet, B stoppes i fred (lokalt og av tjeneren), krig →
  B stoppes mens A har lag der, tar det når A trekker ut, A mister det lokalt med melding, B mister det igjen (ingen eier hos A),
  privat og vanlig melding, `varsler()`, «Hva har skjedd», merke til alliert, B logger av og får «Siden sist» med «Lest».
  Skjermbildene av panelet er sett på (PC og telefon): tabellen får plass på telefonen (340 av 364 px).
- Den gamle ende-til-ende-prøven fra F1 (`e2e.js` med `TJENER=a`) er grønn mot den nye tjeneren.
- Vaktene `ut14-fs-verden` og `ut13-fs-nett` på PC og mobil.

## Ikke gjort / kjente svakheter

- **Andre modulers tekster om et tettsted** er ikke rørt: i panelet til en annen spillers tettsted står fortsatt f.eks. «Send minst
  3 mann – dere har 12 innen 30 km» og knappen «Send Speiderlag» foran forklaringen «… tilhører Ola AS. Dere har fred – du kan bare
  ta det i krig.» Inntaket stoppes likevel.
- Regelen «ikke mens eieren har lag der» gjelder bare i nettleseren. Tjeneren kjenner ikke lagene godt nok og godtar meldingen.
- Tjeneren stoler på nettleseren om at du faktisk har tatt tettstedet (som resten av modellen i 9.1).
- Ravnsund hos deg kan ikke ta en annen spillers tettsted, og eier Ravnsund et tettsted hos deg som tjeneren sier er en spillers,
  vinner tjeneren. Et tettsted Ravnsund eier hos den ene og ingen hos den andre, er forskjellig hos spillerne (som i F1).
- Laster du en gammel lagring i verden der du ikke lenger har et tettsted, meldes det som tapt (og kan tas på nytt).
- Merkene tegnes bare i 2D-kartet (ikke i 3D eller minikartet), har ingen tekst fra panelet (feltet `tekst` finnes i protokollen),
  og huskes ikke av tjeneren over en omstart.
- Stillingen har ingen sortering å velge og ingen historikk. «Hjelp til i en annens leir» er uendret og har ingenting av dette.
- `NettSelskap.varsler()` er laget og prøvd, men ingen i denne grenen viser varslene (det gjør hjelper B).
- Ikke prøvd: tre eller flere spillere i nettleser (bare i `test_tjener_v2.js`), /norge med mange tettsteder (bare Dovre med Dombås),
  3D, og en ekte F1-tjener mot den nye nettleseren.
