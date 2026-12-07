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

Derfor kom feilene i to «pakker» som i de kjøringene vi har, ikke kom samtidig:
- **kortet kom** i de 0,8 sekundene vakta måler farten (hendelsene sjekkes en gang i sekundet): farten 10× → `lokke-r3-angrep`
  feilet, kortet sto igjen → `morgenmøtet` feilet. I de kjøringene overlevde karakteren (kampen gikk saktere).
- **kortet kom ikke** (hvorfor det uteble i akkurat de kjøringene, er ikke undersøkt – sekund-takten, kortkøen eller trekningen):
  kampen gikk i 60× → karakteren falt → `spill i 2D` og `etasjer` feilet, mens `lokke-r3-angrep` og `morgenmøtet` var grønne.
Kortet kan også komme like etter fartsmålingen: da er `lokke-r3-angrep` grønn, men kortet står igjen (sett i prøve 2 under).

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
  Dessuten ser ikke lagene våre røverne under fartsprøven (`KROKER.innsyn`): på mobil 30. nov (`snap-fs2-mob.txt`) feilet samme sjekk med
  «farten ble senket (1)» og `"stoppFør":"alarm:prøve: leiren angripes"` – trolig fordi bølgen kom fra øst, forbi lagene ved Dombås, og ble
  sett i løpet av de 0,8 sekundene (min slutning av dataene; ikke gjenskapt). (Denne siste endringen kom etter kjøringene u14b–d; den er med i mobilkjøringen u14m og PC-kjøringen u14e.)
- `vakter/angrep.js` og `vakter/ut2-balanse.js`: samme mønster (`SpilletSpill.test` på mens tida går, `H.åpen` satt tilbake uten å ta ned
  kortet) – samme retting. `angrep.js` setter også helsa tilbake. (De hadde ikke feilet ennå, men var utsatt for det samme.)
- `vakter/r17-ui.js`: leste «farten før» fra hvilken fartsknapp som lyste. En vakt før (morgenmøtet setter `tempo` rett) hadde latt
  pauseknappen lyse mens farten var 1×, så r17-ui «satte tilbake» til pause, og **alle vaktene etterpå kjørte med stillestående spill**.
  Nå leses farten fra `tempo`. Samme skjøre lesing er rettet i `vakter/skjerm-r3.js`, `vakter/ut1-tid.js` og `vakter/ui.js`.
- `pipeline/fliser/tilstandsvakt.js` (ny) + `pipeline/fliser/sjekk.js` (vaktløkka): **tilstandsvakta** – se under.
- `pipeline/fliser/test_tilstandsvakt.js` (ny): 20 sjekker av reglene.
- `sjekk.js` skriver frøet til den felles tilfeldigheten (`PC frø …`), og `SJEKK_FRO=<tall>` setter det. Det gjør ikke to kjøringer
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

## Kjøringene (hele PC-kontrollen, `bissjekk.sh`, fire kjerner delt med to andre hjelpere)

| Kjøring | Kode | Resultat |
|---|---|---|
| `snap-u14a.txt` (frø 3452126490) | gamle vakter + tilstandslogg | 220 ok, **2 FEIL**: «spill i 2D» og «etasjer» (karakteren død etter `lokke-r3-angrep`), 1290 s |
| `snap-u14b.txt` (frø 3238037680) | rettet (alt unntatt «ligger nede»-merket og merknaden om knappen) | **222 ok, 0 FEIL**, «Alt i orden», 1422 s |
| `snap-u14c.txt` (frø 1119822691) | endelig kode (uten «blinde lag» i lokke-r3, se under) | **222 ok, 0 FEIL**, «Alt i orden», 1305 s |
| `snap-u14d.txt` (frø satt til 3452126490 med `SJEKK_FRO`, samme som første kjøring; `SJEKK_TILSTAND=1`) | endelig kode (uten «blinde lag») | **222 ok, 0 FEIL**, «Alt i orden», 1047 s |
| `snap-u14m.txt` (mobilprofilen, frø tilfeldig) | endelig kode med «blinde lag» i lokke-r3 | **222 ok, 0 FEIL**, «Alt i orden», 741 s |
| `snap-u14e.txt` (PC, frø tilfeldig) | endelig kode med «blinde lag» i lokke-r3 (siste commit) | **222 ok, 0 FEIL**, «Alt i orden», 1097 s |

Med samme frø som den første kjøringen (`snap-u14d`) fulgte den felles tilfeldigheten samme rekke gjennom de første vaktene, og
kjøringen som før ga to FEIL, var grønn. Den siste lokke-r3-utgaven er også kjørt tre ganger alene på PC med hendelsen forfalt
(`ut14/rot.js l3`): ok, ingenting etterlatt.

Regeltest: `node pipeline/fliser/test_tilstandsvakt.js` (20 sjekker ok). Ingen regelfiler i `site/` er endret, så ingen andre
regeltester gjelder. `node --check` på alle endrede filer.

## Åpent / usikkert

- **`vakter/krig-r2.js` lar 3D stå av** (den åpner Krig-panelet, og `StrategiSpill.åpne()` slår av 3D; `krig.js` slår 3D på igjen
  etter seg, `krig-r2.js` gjør det ikke). `krig-r2` er vakt nr. 24 av 118, så siden 26. nov har de 94 vaktene etter den kjørt **uten
  3D** i den store kontrollen – 3D-delene deres («natur», «lys og skygger», «lys og byger», «lut» … skriver «3D var av») er ikke
  prøvd der. Tilstandsvakta melder det nå hver gang: `merk PC krig-r2 (krig-r2.js) etterlot: 3D er av (var på)`. Jeg har IKKE rettet
  det: med 3D på for alle vaktene blir kontrollen mye tregere (målt i `snap-u14a`: de 24 første vaktene med 3D tok ca. 9 min, de 94
  siste uten 3D ca. 3 min), og 3D-delene til mange vakter har ikke vært kjørt i den store kontrollen på en uke – det kan komme nye
  feil. Det bør avgjøres av hovedøkten. Rettingen er én linje i `krig-r2.js` sin `finally` (som i `krig.js` linje 442:
  `if (d3d0 && !på3d) { await slå3d(true); … vent på R3.ut }`), og da bør «3D av/på» flyttes fra `merk` til brudd i
  `tilstandsvakt.js`.
- **Farten er nå 1× (ikke pause) for vaktene etter `r17-ui`** – slik de kjører alene. Kjøringene etter rettingen var grønne, men
  det er en endring i forholdene for ca. 70 vakter: spilltida går nå litt mens de kjører.
- Knappen som lyser i fartsraden kan vise noe annet enn farten etter vakter som setter `tempo` rett (`morgen.js`, `krig.js`,
  `ut8-kr-krig.js`). Ingen vakt leser den lenger (rettet i fem), og tilstandsvakta melder det ikke; `SJEKK_TILSTAND=1` viser det.
- `SpilletSpill.test` er en grov bryter: den slår på røvere, oppdrag, marked, hendelser i leiren og «karakteren bæres hjem» på en
  gang. Vakter som slår den på mens tida går, bør holde unna det de ikke prøver (som `lokke-r3-angrep` nå gjør med hendelsene).
  Tilstandsvakta fanger det som blir stående igjen, men ikke at en vakt forstyrrer seg selv.
- Vakter som etterlater **lagringsnøkler** (`riksbrudd-…` i localStorage) er ikke brudd i tilstandsvakta. I `snap-u14a` vokste tallet
  fra 43 til 68 gjennom vaktene (angrep +2, forlatt +1, kamp +2, kontrakter +2, krig +3, lokke-r3-angrep +1, okonomi +1, regnskap +5,
  skjerm-r3 +1, ut3-lyd +2, ut5-ledere +2, ut5-oppforsel +2, ut6-mangefolk +1). Ingen feil er sporet til det, men vakter som laster
  spillet på nytt (lagring), leser dem. `SJEKK_TILSTAND=1` viser tallet per vakt.
- Sjekkene som måler tid («takt», «hakk») er ikke undersøkt (de feilet i to gamle kjøringer under last; ikke i mine).
- To grønne kjøringer beviser ikke at alt ustabilt er borte. Det som er vist, er mekanismen (gammel vakt feiler og etterlater
  kortet når hendelsen er forfalt; ny gjør det ikke) og at feilen nå ville blitt skrevet på riktig vakt.

## Slik gjentar du det

- Hele kontrollen med tilstandslogg: `SJEKK_TILSTAND=1 bash <scratchpad>/bissjekk.sh <mappe> <navn> <port>`, så
  `grep "tilstand etter" <scratchpad>/snap-<navn>.txt | grep -v uendret`.
- Gammel mot ny vakt og rot med vilje: `PORT=8972 node <scratchpad>/ut14/rot.js rot|gammel|ny`.

## Tillegg etter flettingen (3. des, hovedøkta)

Fire fulle kontroller på det flettede treet (PC og mobil samtidig, og tre enkeltvakter ved siden av – maskinen har fire kjerner og
var overbelastet, alt gikk 50–60 % tregere) ga fire nye, enkeltstående feil. Ingen av dem var feil i det nye (flerspiller F2a):

| Feil | Årsak | Retting |
|---|---|---|
| PC `kamp`: «⏭ stoppet ikke ved røverne er sett» | 1. lag ble meldt «i kamp med en fiende dere ikke ser»: `skyterPå` pekte på et prøvelag som var tatt bort fra kartet, og kampmeldingen stoppet ⏭ før røverne ble sett. **Liten ekte feil i spillet.** | `spill/forsvar-kamp.js`: et lag som ikke står i `ENHETER`, teller ikke som mål. Vakta `kamp` prøver det (feilen lagt inn med vilje: funnet) og venter høyst 3 s på stoppet. |
| mobil `ut11-mobiltekst`: «utenfor skjermen: mkom» | `#mkom` glir 10 px opp på 0,2 s når den kommer fram, og ble målt midt i bevegelsen (målt: bunn 848 av 844 px i første bilde, 838 når animasjonen er ferdig). Ikke en feil i spillet. | Vakta setter korte animasjoner ferdige før den måler. |
| mobil `bakkekamp`: «skadeindikatoren fikk ingen bue» | Buen legges når neste bilde tegnes; vakta ventet 250 ms. | Vakta venter høyst 4 s til. |
| mobil `ga`: «Gå inn i huset førte deg ikke inn» | Sett mange ganger før på mobil under last (kartet rundt huset og interiøret blir ikke ferdig innen ventetidene). | Ikke rettet – kjør mobil alene hvis den slår til. |

Lærdom: kjør ikke enkeltvakter (`kn.js`) mens en full kontroll går, og helst PC og mobil etter hverandre når resultatet skal telle.

### Mer fra samme kveld (kontrollene én om gangen)

- **`ga` på mobil feilet også alene** (2 av 4 kjøringer). Tre årsaker, alle i vakta:
  1. 3D-delen ventet bare 10 s på kartet. Med programvare-grafikk var det sjelden ferdig, så 3D-delen ble hoppet over («gå: uten 3D» med
     ok) i de fleste kontrollene siden 28. nov – på PC også. Nå ventes det opptil 90 s (vakta tar da 2–4 min).
  2. Kom et nytt 3D-utsnitt mens prøven gikk, var prøvehuset borte (det lå i det gamle utsnittets hindringer). Nå settes huset opp på
     nytt i det nye utsnittet og siste del prøves én gang til.
  3. Reisen til prøvehuset var ikke over da neste del («Esc», «Reis hit») begynte: `lukkValg()` gjør ingenting under en reise, og den nye
     reisen arvet 600× som «farten før». Nå ventes reisen og kartet ut først.
- **Markedet flyttet prisene** (PC: `ut4-balanse2: flis 5700 / ved 10800` og «stille i testene»): `SpilletSpill.test` slipper markedet løs,
  og etter at spillet går i 1× under vaktene (ikke pause som før `r17-ui` ble rettet), er de ti minuttene mellom to markedsdager gått når
  en vakt slår flagget på. Vakta `okonomi` gjør det hver gang. Tilstandsvakta leser nå markedet og prisene i leiren og setter dem tilbake
  etter hver vakt (`ryddMarked`, skrives som `merk … markedet flyttet prisene`).
- **Ikke rettet:** `krig-r2` lar 3D stå av (se over). (Rettet etterpå, se under: de 14 spillminuttene for en reise på 2 min kom ikke av trege bilder,
  men av at den nye reisen arvet 600× fra reisen som alt gikk.)
- **Ekte feil i spillet, rettet:** startet du en ny reise mens en annen gikk («Gå» og «Reis hit» på nytt underveis, eller «Gå inn i
  huset» i kartet), ble 600× husket som «farten du hadde», og spillet sto i 600× da du kom fram. `reis()` i `gange.js` arver nå farten
  fra reisen som går, og starter ikke en ekstra bildeløkke. Vakta `ga` prøver det (to reiser rett etter hverandre; feilen satt inn igjen
  med vilje: `{før: sp1, under: sp4, etter: sp4}`). Spilløkka gir høyst 2,5 spillminutter per bilde i 600×, så en treg telefon kan
  gå så mye over – ikke mer.
- **To hele mobilkontroller på rad** etter at gå-vakta ventet ut reisen: 224 ok, 0 FEIL begge ganger (før feilet den omtrent annenhver).
- **3D i samme stand før hver vakt (7. des):** `krig-r2` slår 3D på igjen, og hele PC-kontrollen gikk for første gang med 3D på gjennom
  alle vaktene. Åtte vakter feilet – ingen av dem på grunn av spillet:
  - `lut` og `lys`: «karakter» lot 3D-kameraet stå 36 m fra midten, og da `krig-r2` slo 3D av og på, ble utsnittet bygget der. Prøvehuset
    (nummer 4242 i flere vakter) fikk da møblene fra det gamle stedet, 36 m unna.
  - `ut9-liv`, `ut9-maskiner2`, `utseende`: vakta foran hadde gått en tur, og 3D ble bygget på nytt (opptil et minutt på denne maskinen)
    mens vakta kjørte.
  - `ut12-takt`: 157 skrivinger til skjermen i sekundet mens du går i 3D – en ekte sløsing i spillet, rettet (lappen og knappene
    skrives bare når de endrer seg).
  - `ut2-lagring`: med 3D på tar vakta halvannet minutt, og mens den later som lageret er fullt, skrev spillet klokka og verden. De
    nøklene ble stående i databasen etter vakta. Vakta flytter dem nå tilbake og sier hvilke nøkler det gjelder.
  - `ut8-kr-krig`: Krig-panelet lukker 3D, så vakta åpnet det ikke i 3D – og da var det ingen som bestilte ruta forslaget trengte.
    Vakta ber om ruta selv.
  Kontrollen venter nå til 3D er ferdig bygget etter hver vakt og setter 3D av/på, utsnittet og kameraet tilbake (`ro3d`, `tilbake3d` i
  `tilstandsvakt.js`, 8 nye sjekker i `test_tilstandsvakt.js`). Det skrives som `merk`.

  Samme dag, da hele kontrollen ble kjørt på nytt: etter `bakkekamp` (du går i 3D) sto det «3D ble ikke ferdig bygget på 302 s», og
  alle vaktene etterpå ventet 300 s hver. Det så ut som en vranglås, men var det ikke:
  - Målt: byggingen sto ikke stille, den var treg. Etter «Gå» bygges først nærutsnittet (196 kartfliser på nivå 14), så utsnittet for
    kameraet i lufta (162 fliser). Hver tok 4,5 min her – ni minutter i alt. Bakgrunnstråden laget én flis i sekundet, fordi tegningen av
    det gamle bildet (1,4 bilder i sekundet i programvare-grafikk) tok alle kjernene, og byggingen på siden får én bit per bilde.
  - Rettet i kontrollen, ikke i spillet: mens kontrollen venter på 3D, tegnes ikke scenen (som `utenTegning` i sjekk.js), og etterpå
    ventes det på to ekte tegnede bilder. Samme rekkefølge (`bakkekamp`, `lut`, `lys`): 17 s venting + 9 s for å sette 3D tilbake.
    `test_tilstandsvakt.js` kjører `ro3d` og `tilbake3d` mot en liksom-side (41 sjekker; tre feil lagt inn med vilje ble fanget:
    tegningen kom ikke tilbake, det ble tegnet mens det ble bygget, svaret kom før to ekte bilder).
  - `lys` feilet også alene med 3D på – to deler av vakta hadde stått uprøvd siden 3D ble slått av midt i kontrollen:
    «vannbildet på grafikkortet er ulikt lerretet i 4652 verdier» (bare den blå kanalen: vannbildet sendes fra tallrekka
    `u.vann.piksler`, der skogen ligger i den blå kanalen på land; lerretet har ikke den) og «interiøret bygget i biter er ulikt det i
    ett strekk» (rom 8/7: fasiten var laget før du gikk bort til huset; på nært hold får huset den fulle modellen med etasjer).
    Vakta sammenligner nå med tallrekka og lager fasiten der du står. Spillet er uendret.
  - Full PC-kontroll med 3D på hele veien (741b105): 219 ok, 5 FEIL (`lut`, `ui`, `ut9-liv`, `ut9-maskiner2`, `utseende`). Alle fem
    består alene – også utzoomet som i hele kontrollen (utsnitt 6000 m), så utzoomingen var ikke årsaken.
  - `lut`: «Åpne baderomsskapet (E)», kjøleskapet 26 m vest og 239 m nord for prøvehuset. Spillet husker bygningsmodellen etter
    husnummeret (`Plantegning2D.HUS`). I spillet er nummeret ett bygg i hele landet; i kontrollen deler prøvehusene nummer (4242 i
    hoveddelen, `inne` og `lut`) og ligger i hvert sitt utsnitt. Gjenskapt med en sonde som la hus 4242 i minnet 240 m unna (samme
    feil, kjøleskapet i 17,8/305,4). Rettet i kontrollen: `glemHus` tømmer minnet før første vakt og etter hver vakt (huset i fokus og
    registrerte prøvehus beholdes). `test_tilstandsvakt.js` har 45 sjekker; to feil lagt inn med vilje ble funnet. Spillet er uendret.
  - `ut9-liv` og `ut9-maskiner2` («3D: småtingene mangler», «3D: byggesettet tegnet ingenting»): målingen etter hver vakt
    (`SJEKK_MAAL=1`: ca. 550 ms per bilde, 199 000 trekanter, 86–96 ting i scenen hele veien) viste at ingenting hopet seg opp. Årsaken
    sto i tilstanden: 3D-utsnittet lå i 203215/6922743 (Snøhetta, der dyrevakta i hoveddelen slapp det), leiren i 196400/6898900 –
    24,8 km unna. Gjenskapt alene ved å flytte 3D dit først (begge feilet), og borte når 3D settes ved leiren. Rettet i kontrollen:
    `grunn3d` setter 3D ved leiren før første vakt (6000 m bredt, kameraet 7920 m over). De to vaktene sier nå selv «3D-utsnittet
    ligger ikke ved leiren (24,8 km unna)». Maskinvakta krever at alle fire maskinene får plass (to fikk «Ingen vei til bruksplassen» i
    hele kontrollen uten at vakta sa fra – skriver nå hva som står i hallen når det skjer).
  - `gå` (ny i kjøringen etter): «3D lot seg ikke sette tilbake (utsnittet er flyttet 1937 m)». Vakta lot utsnittet ligge 1894 m fra
    kameraet (lov i spillet: innenfor 45 % av bredden). Da kontrollen satte kameraet tilbake i ett hopp, målte spilløkka (`forut3d`)
    en enorm fart og bestilte et utsnitt 43 m «foran deg». `tilbake3d` nullstiller nå fartsmålingen hver gang kameraet settes, og prøver
    en gang til om utsnittet likevel havnet et annet sted. Testet mot en liksom-spilløkke (feilen lagt inn med vilje ble funnet).
  - `ui` og `utseende` besto i neste fulle kjøring uten egne rettinger. `ui` feilet trolig fordi `lut` kastet midt i og lot panelet
    sitt stå (ikke bekreftet); `utseende` («8 fliser tomme etter 9,5 s») er lastavhengig på denne maskinen.
  - `test_tilstandsvakt.js`: 50 sjekker (glemHus, langt hopp, grunn3d – hver med en feil lagt inn med vilje).
  - `ut9-maskiner2` «Ingen vei til bruksplassen» (ballepressa og knuseren, bare i hele kontrollen) hadde TO forklaringer, og bare den
    andre var årsaken i kontrollen:
    1. EKTE FEIL I SPILLET (funnet underveis, rettet): veikartet (spill/vei.js) hadde et vern mot enorme leirer – over 250 000 ruter ble
       ruta doblet (2,4 m, så 4,8 m). Et eneste leirbygg langt unna (en utpost) gjorde altså rutene grove i HELE leiren, og en maskin en
       meter fra veggen fikk ingen vei til bruksplassen. Gjenskapt alene med et lagertelt 1,5 km på skrå fra leiren (800 m rett øst
       holdt ikke: området må være stort i begge retninger; 700 m på skrå ga 2,4 m-ruter og et helt annet kart, men maskinene ble
       godtatt). Nå beholdes ruta, og området krympes rundt midten (`o.midt` = det som sjekkes, ellers `o.start` = leirens midte); det
       som havner utenfor rutenettet, går folk rett mot, som før (folkgang.js `iNett`). Test: `test_fabrikk.js` 9b (slår ut når
       krympingen tas bort: «ruta … er 4.8 m»).
    2. ÅRSAKEN I KONTROLLEN (vakta, ikke spillet): hoveddelen bygger et lukket gjerde UTEN port rundt leiren (K2: hjørnene −60/−60 til
       80/60 m fra midten; porten prøves og avbrytes). Vakta satte hallen 70 m øst – tvers over gjerdet. Stripa øst for gjerdet var
       stengt inne, og maskinene ved østveggen fikk «ingen vei» – spillet hadde rett. Det viste kartet vakta nå skriver når en maskin
       avvises (`d.diag.kart`: '.' nås, '#' sperret, '~' ingen vei): tre kolonner '~' langs hele østsiden, også utenfor hallen.
       Gjenskapt alene med samme gjerde (samme kart). Vakta flytter nå hallen i steg på fire ruter til HELE gulvet nås fra leirens
       midte (`d.hallFlyttet`: [0, 0, 1] i en tom leir, [−4, 0, 3] med gjerdet).
    Lærdom: den første forklaringen passet og lot seg gjenskape, men var ikke årsaken – kartet fra selve kjøringen avgjorde det.
  - `gå` (ny etter at 3D står ved leiren): «pila sto mens huset var bak deg: Bolig 15 m». Vakta satte prøvehusene midt i leiren, med et
    annet bygg 15 m foran. Nå flytter den seg til et ledig sted (`PrøveSted`, 75 m fritt) før husene settes.
  - «seier» i delen etter vaktene (2–3 røverlag sto igjen): spillet starter selv første røverbølge 28 ekte minutter ut i spillet når
    testflagget slås på (`auto` i spillet-visning.js), og kontrollen varer nå lenger enn det. Sjekken skyver bølgeplanen ut
    (`nesteSpill`/`nesteEkte` = Infinity) før den slår på flagget. Ikke en feil i spillet.
  - Hele mobilkontrollen med 3D ved leiren fant en EKTE FEIL I SPILLET på telefon (`ut11-mobiltekst`: «utenfor skjermen: top
    knapper»): når du går ved kontrollrommet, kom knappen «Kontrollrom» inn i raden øverst med hele ordet (79 px). Ti knapper ble
    406 px på en 390 px bred telefon, og 3D-knappen lå fra −22 til 11 px – nesten helt utenfor venstre kant. De andre knappene har
    ikon på telefon (knapper.js); kontrollromknappen manglet. Nå har den et ikon (en skjerm): bare ikonet på telefon, ikon og ord på
    PC. Feilen syntes aldri før fordi 3D sto ved Snøhetta under vaktene, langt fra kontrollrommet. Vakta skriver nå hvor boksene
    ligger og hva som står i knapperaden når noe er utenfor (`ut.utenfor`).
  - Nytt valg i kontrollen: `SJEKK_VAKTER=navn1,navn2` kjører hoveddelen som vanlig og så bare de vaktene (6 min på mobil i stedet
    for 26). Leiren, gjerdet og 3D er da som i hele kontrollen – det enkeltkjøringene (kn7.js) ikke har. Det er ikke hele kontrollen
    (en «merk»-linje sier fra).
  - `ui` («to paneler på samme plass står åpne samtidig: verdenpanel,sjopanel») feilet én av fire fulle mobilkjøringer. Panelene ordnes
    av en takt hvert 120. ms (spill/paneler.js), men med 3D på under vaktene kan ett bilde ta over 0,5 s på denne maskinen, og takten
    kommer ikke til før bildet er ferdig. Vakta leste 320 ms etter åpningen. Første forklaring («begge ble nye i samme takt») ble prøvd
    og stemte IKKE: da viker Verden likevel. Vakta venter nå til takten har ordnet det (høyst 3 s). Ikke en feil i spillet. Dette er
    trolig også grunnen til at `ui` feilet én gang på PC tidligere (da forklart med `lut` – ikke bekreftet).
  - Kjøringene 7. des etter rettingene: PC 223 av 224 (bare maskinvakta, så rettet), mobil 223 av 224 to ganger (først knapperaden, så
    `ui`), «eldre iPhone» 224 av 224.
  - `skjerm-r2` («stripa «Svar på kortet først» står fortsatt») feilet én gang i hele PC-kontrollen av samme grunn som `ui`: et fast
    øyeblikk (0,4 s) mens ett 3D-bilde tar over 0,5 s. Venter nå til spillet har ordnet det (høyst 3 s).
  - ETT NYTT FORSØK (sjekk.js, kjørVakter): slike vakter finnes det trolig flere av – én tilfeldig slo ut i omtrent annenhver fulle
    kjøring etter at 3D ble stående på. En vakt som feiler, ryddes opp etter og kjøres én gang til. Består den da, telles den som
    bestått, men merkes `[USTABIL: besto på andre forsøk; første gang: …]`, får en egen merk-linje, og sluttlinja sier
    «N USTABILE (…)». En ekte feil feiler to ganger og blir FEIL som før. Prøvd med to prøvevakter (én som feiler første gang, én som
    alltid feiler): den første ble «ok … USTABIL», den andre FEIL. `SJEKK_ETT_FORSOK=1` slår ordningen av. USTABILE skal ses på og
    gjøres tålmodige (vent til det spillet skal gjøre, er gjort – ikke et fast øyeblikk); de er ikke «bestått og glemt».
  - SLUTTKJØRINGENE 7. des (3D på gjennom alle vaktene, 3D ved leiren, c08a2de): PC 224 av 224, mobil 224 av 224, «eldre iPhone»
    224 av 224 (kjørt på aa8f782 – samme spillkode; etterpå er bare kontrollen endret). Ingen USTABILE i noen av dem.

