# ut14 – ustabile sjekker i den store kontrollen (3. des 2026)

Oppdraget: finne ROTÅRSAKEN til at «spill i 2D», «etasjer», «lokke-r3-angrep» og «morgenmøtet» feilet i noen fulle PC-kontroller
(`pipeline/fliser/sjekk.js`) og gikk grønt alene – og rette den.

## Kort svar

Alle fire feilene kom fra **én vakt som ikke ryddet etter seg: `vakter/lokke-r3-angrep.js`**. Ingen av dem er en feil en spiller kan
treffe (se «Er det en spillfeil?»). I tillegg lot `vakter/r17-ui.js` spillet stå på pause for alle vaktene etter seg, og
`vakter/krig-r2.js` lar 3D stå av (ikke rettet – se «Åpent»).

| Sett i kontrollen | Hvem gjorde det | Hvorfor |
|---|---|---|
| «spill i 2D: mangler karakter», «etasjer: ingen karakter i kartet» | `lokke-r3-angrep` | Vakta setter et røverlag 30 m fra leiren og kjører 60× i noen sekunder. Røverne skyter på ordentlig, og vakta satte plass og ordre tilbake, men ikke helsa. Noen ganger traff de karakteren din (ett lag med én mann): hp 0. Karakteren sto fortsatt i lista, men var død – og de to vaktene leter etter en *levende* karakter. |
| «lokke-r3-angrep: farten ble senket (10) før røverne var sett» | `lokke-r3-angrep` selv | Vakta slår på `SpilletSpill.test`. Det slipper ikke bare røverne løs, men også hendelsene i leiren (kortet «I leiren»). Første hendelse er forfalt etter 9 minutter med gående spill (`H.nesteEkte = 9 * 60` sekunder) – alene er vakta ferdig lenge før, i den store kontrollen har det gått over 9 minutter. Da kommer kortet ved første sekund-takt med fart, og `flyt.js` senker farten til 10× («noe venter på svaret ditt»). |
| «morgenmøtet: knappene: ; ingen jaktknapp …» | `lokke-r3-angrep` | Vakta satte `H.åpen` tilbake til «ingen hendelse», men lot kortet `#hendelse` stå synlig. Et slikt kort kan ikke lukkes (knappene gjør ingenting uten en åpen hendelse), og kortkøen slipper ikke morgenkortet fram mens et annet kort står oppe. |

Derfor kom feilene i to «pakker» som aldri kom samtidig:
- **kortet kom** (sekund-takten traff de 0,8 sekundene vakta måler i): farten 10× → `lokke-r3-angrep` feilet, kortet sto igjen →
  `morgenmøtet` feilet. Kampen gikk saktere, så karakteren overlevde som regel.
- **kortet kom ikke**: kampen gikk i 60× hele tida → karakteren falt noen ganger → `spill i 2D` og `etasjer` feilet, mens
  `lokke-r3-angrep` og `morgenmøtet` var grønne.

## Bevisene

1. **Tilstandslogg i en full PC-kontroll med de gamle vaktene** (`SJEKK_TILSTAND=1`, resultat i scratchpad `snap-u14a.txt`, frø
   3452126490, 220 ok / 2 FEIL). Etter hver vakt ble spillets tilstand lest. De eneste vaktene som endret noe som betyr noe:
   ```
   krig-r2.js:          d3: true -> false
   lokke-r3-angrep.js:  karakterLever: true -> false | karakterHp: "1" -> "0" | blåMenn: 47 -> 46
   r17-ui.js:           tempo: 1 -> 0
   skjerm-r3.js:        tempo: 0 -> 1
   ```
   `lokke-r3-angrep` og `morgenmøtet` var grønne i den kjøringen, og «spill i 2D» og «etasjer» feilet med «karakter» – samme mønster
   som `snap-diag.txt` fra 30. nov. (Karaktervernet fra 28. nov hjelper ikke her: karakteren er ikke tatt ut av lista, den er død.)
2. **Gammel og ny vakt mot hverandre** (scratchpad `ut14/rot.js`, hendelsen satt til forfalt slik den er etter ni minutter):
   ```
   GAMMEL lokke-r3-angrep (1): ok=false «farten ble senket en gang til i samme angrep (10)»
      etterlot: kort står oppe: #hendelse («I leiren En sliten vandrer står ved porten …»)
   GAMMEL lokke-r3-angrep (2): ok=true   etterlot: kort står oppe: #hendelse («I leiren Arne Sletten snakker om å dra sin vei …»)
   GAMMEL r17-ui (pauseknappen lyser, farten 1×): ok=true   etterlot: farten er 0× (var 1×)
   NY lokke-r3-angrep (1) og (2): ok=true   etterlot: ingenting
   NY r17-ui: ok=true   etterlot: ingenting
   ```
3. De gamle resultatfilene (`snap-bisA.txt`, `snap-fs2-pc.txt` …) viser det samme fra vakta selv: `"kortÅpne":"…,hendelse,…"`,
   `"stoppFør":"kort:noe venter på svaret ditt"`, og morgenmøtet: `"åpen":false`, `"fold":"kortet sto ikke oppe (annet kort i køen)"`.

## Er det en spillfeil?

Nei, ikke noe av det:
- I spillet blir en karakter som faller, båret tilbake til leiren og er på beina igjen etter noen timer (`faltSteg` i
  `spill/spillet-visning.js`). Det skjer bare når ting går av seg selv (`auto()`), og i kontrollen er det av – derfor ble karakteren
  liggende død.
- Et kort «I leiren» som står oppe uten en åpen hendelse, oppstår bare når noe setter `H.åpen = null` bak ryggen på spillet (vakta).
  Spillet selv lukker kortet i samme funksjon som det nullstiller hendelsen (`velg` → `visHendelse`).
- At farten senkes til 10× når et kort venter på svar, er meningen.

## Hva som er rettet

- `pipeline/fliser/vakter/lokke-r3-angrep.js`: husker mennene og helsa i alle lagene og setter dem tilbake; hendelsene i leiren venter
  (`H.nesteSpill = H.nesteEkte = Infinity`) mens `SpilletSpill.test` er på, og settes tilbake etterpå; står kortet `#hendelse` oppe uten
  en åpen hendelse når vakta er ferdig, tas det ned og meldes ferdig i kortkøen.
- `vakter/angrep.js` og `vakter/ut2-balanse.js`: samme mønster (`SpilletSpill.test` på mens tida går, `H.åpen` satt tilbake uten å ta ned
  kortet) – samme retting. `angrep.js` setter også helsa tilbake. (De hadde ikke feilet ennå, men var utsatt for det samme.)
- `vakter/r17-ui.js`: leste «farten før» fra hvilken fartsknapp som lyste. En vakt før (morgenmøtet setter `tempo` rett) hadde latt
  pauseknappen lyse mens farten var 1×, så r17-ui «satte tilbake» til pause, og **alle vaktene etterpå kjørte med stillestående spill**.
  Nå leses farten fra `tempo`. Samme skjøre lesing er rettet i `vakter/skjerm-r3.js`, `vakter/ut1-tid.js` og `vakter/ui.js`.
- `pipeline/fliser/tilstandsvakt.js` (ny) + `pipeline/fliser/sjekk.js` (vaktløkka): **tilstandsvakta** – se under.
- `pipeline/fliser/test_tilstandsvakt.js` (ny): 20 sjekker av reglene.
- `sjekk.js` skriver frøet til den felles tilfeldigheten (`PC frø …`), og `SJEKK_FRØ=<tall>` setter det. Det gjør ikke to kjøringer
  like (mye bruker `Math.random` og klokka), men hendelser, vær og marked følger frøet.

Ingen filer i `site/` er endret.

## Tilstandsvakta (varig, i sjekk.js)

Etter hver vakt leser vaktløkka spillets tilstand i **ett** `pg.evaluate` (noen millisekunder) og sammenlikner med tilstanden før
vakta. Det vakta etterlot seg, blir **en egen FEIL på den vakta** – ikke på den som kommer etter:

```
FEIL PC lokke-r3-angrep (lokke-r3-angrep.js) etterlot: karakteren er død (helse 1 -> 0) – ryddet av kontrollen: karakteren fikk helsa tilbake
```

Brudd (FEIL): karakteren borte eller død · et kort med valg står oppe (`#hendelse`, `#samfunnkort`, `#morgenkort`, `#formkort`,
`#krigkort`, `#loggvelkommen`) eller venter i kortkøen · farten er en annen · AI-en av/på · et prøveflagg (`…Spill.test`) er endret ·
røverbølgen (`T.aktiv`) er en annen · lag er kommet til eller blitt borte · færre av våre i live · «Gå» av/på · kontrollrommet.

Bare opplysning (linje som begynner med `merk`, ingen FEIL): 3D av/på · antall kjøretøy, folk og bygg · antall kroker.

Det som lar seg rydde, ryddes med en gang (ett kall til, bare når noe er galt), så vaktene etterpå ikke rammes: karakteren settes
inn og får helsa tilbake, kortene lukkes, farten, AI-en og prøveflaggene settes tilbake. Lag som er etterlatt, 3D og røverbølgen
ryddes ikke (bare meldes).

`SJEKK_TILSTAND=1` skriver i tillegg alt som endret seg etter hver vakt (også tid, penger, frø, lagringsnøkler) – til feilsøking.

Prøvd med rot lagt inn med vilje (`ut14/rot.js rot`): død karakter, kort oppe, pause, AI på, prøveflagg og et etterlatt lag ga seks
brudd, fem ble ryddet, og det etterlatte laget sto igjen som brudd (som det skal). Karakteren tatt ut av lista: funnet og satt inn.

