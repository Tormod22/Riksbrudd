# ut13-fs-tjener – tjeneren for «eget selskap i en felles verden» (F1, 30. nov)

Plan: docs/plan-flerspiller.md kapittel 9. Hjelper A. Gren `claude/ut13-fs-tjener`.

## Filer
- `site/dovre-fliser/spill/flerspiller.js` – nye rene regler (Node og nettleser, `Flerspiller.*`), se under. Det gamle er urørt.
- `tjener/riksbrudd-tjener.js` – protokoll v2 (`hei` med `modus: 'eget'`) ved siden av den gamle (`rolle: 'vert'|'gjest'`).
  Leser reglene fra `flerspiller.js` ved siden av seg (zip-pakka) eller `../site/dovre-fliser/spill/flerspiller.js` (repoet).
- `pipeline/fliser/pakk_tjener.py` – pakka har nå også `flerspiller.js`; `--sjekk` sammenligner den også.
- `site/tjener/riksbrudd-tjener.zip` – pakket på nytt.
- `tjener/LESMEG.md` – nytt avsnitt 4b «Hver sitt selskap i samme Norge».
- Tester: `pipeline/fliser/test_flerspiller.js` (reglene), ny `pipeline/fliser/test_tjener_v2.js` (tjeneren, 65 sjekker, ca. 40 s).
- Vakt: `pipeline/fliser/vakter/ut13-fs-tjener.js` (reglene i nettleseren; sjekker `Spillere.utsnitt()` mot `sjekkUtsnitt` hvis C sitt API finnes).
- `site/dovre-fliser/index.html`: bare versjonsmerket på flerspiller.js (versjon.py).

## Reglene (`Flerspiller.*`, alle tall Claudes forslag)
`REGLER = { krigsvarselMin: 30, leirAvstand: 2000, farter: [1, 10, 60], stemmeFristS: 60, maksSpillere: 5, utsnittPerS: 2,
maksUtsnittByte: 65536, maksLag: 100, maksKjøretøy: 60, maksBygg: 400, maksMenn: 200, maksTreff: 20, maksVarer: 20, maksPenger: 1e10,
maksMengde: 1e9, maksHandelTekst: 200, maksHandler: 60, klokkeHvertS: 5 }`, `FORHOLD = ['fred', 'krig', 'allianse']`.
- `parNøkkel(a, b)` → `'a|b'` (sortert).
- `forhold(diplomati, a, b, tid)` → `'fred'|'krig'|'allianse'`. En erklært krig (`krigFra`) regnes som krig når `tid >= krigFra`
  (uten `tid`: ikke begynt). `krigVarsel(d, a, b, tid)` → spillminuttet krigen begynner, eller null.
- `nyDiplomati(diplomati, av, med, vil, tid)` → NY tilstand `{ par, endret: tekst }` eller `{ feil }`. `endret` er en av:
  `'krig erklært'`, `'allianse foreslått'`, `'allianse'`, `'fred foreslått'`, `'fred'`, `'krigen tatt tilbake'`, `'alliansen brutt'`,
  `'forslaget avslått'`. Regler: krig = én side, gjelder etter 30 min, bryter en allianse straks; allianse = begge (den andre sier ja
  ved å foreslå det samme); fred etter krig (også under varselet) = begge, men den som erklærte, kan ta krigen tilbake alene før den
  begynner; fred fra allianse = én side; `fred` når dere har fred og den andre har et forslag = avslå forslaget.
- `startKriger(diplomati, tid)` → nøklene der krigen nå begynte (setter `forhold: 'krig'`, `siden = krigFra`, sletter `krigFra`; endrer på stedet).
- `tellStemmer(forslag, pålogget, nå?)` → `'ja'|'nei'|'venter'` (nei når `forslag.nei` har noen, fristen er ute eller ingen er pålogget).
- `gyldigTempo(t)`, `sjekkHandel(tilbud)` → `{ ok, tilbud: { til, gir: { penger, varer }, ber, tekst } }` eller `{ ok: false, feil }`.
- `sjekkUtsnitt(u)` → `{ ok, u: { lag, kjøretøy, leir } }` (renset: bare feltene i 9.3 + valgfri `r` på lag/kjøretøy; x/y avrundet til
  meter, bygg til 0,1 m) eller `{ ok: false, feil }`.
- `leirAvstand(x, y, andre)` (Infinity uten andre), `leirLovlig(x, y, andre)` → **true/false**. `andre` kan være `{x, y}` eller
  spillerlista (`{ leir: {x, y}|null }`).

## Protokollen slik den er laget (v2)
Fra nettleseren (alle med `t`):
- `hei { v: 2, modus: 'eget', kode?, navn, token?, selskap: { navn, farge: '#rrggbb', flagg? } }` – **uten kode = ny verden** (den
  som lager den, blir `vert`). Ukjent kode → `feil` og lukk. Ukjent/manglende token = ny spiller (høyst 5 per verden, ellers `feil`
  «Verden er full»). Samme token i et nytt vindu kobler det gamle fra (`feil` «Du koblet til fra et annet sted.»).
  `modus` utelatt eller `'leir'` = den gamle måten (`rolle`), som før.
- `utsnitt { lag: [{nid, navn, x, y, mål: [x,y]|null, menn, hp, type?, r?}], kjøretøy: [{nid, type, x, y, mål, r?}], leir: {x, y, bygg:
  [{id, type, x, y, ret, nivå, hp}]}|null }`
- `skade { til, mål: { lag: nid } | { bygg: id }, treff (1–20), fra: nid? }`
- `fart { tempo }`, `stemme { ja }`
- `diplomati { med, vil: 'allianse'|'fred'|'krig' }`
- `handel-tilbud { til, gir: { penger, varer: { navn: mengde } }, ber: {…}, tekst }`, `handel-svar { id, ja }`, `handel-ferdig { id }`
- `melding { tekst }`, `ping`

Fra tjeneren:
- `velkommen { v: 2, id, token, kode, vert, modus: 'eget', verden: { spillere, klokke, diplomati: { par }, handel, utsnitt: { id: utsnitt } } }`
  (`klokke` er en hel klokke-melding med `t: 'klokke'`; `handel` er bare handlene du er med i; `utsnitt` er de andres, ikke ditt eget).
- `spillere { spillere: [{ id, navn, selskap, farge, på, leir: {x, y}|null, sist, flagg? }] }` – `selskap` er selskapets NAVN (streng),
  `sist` = ms siden 1970 (sist koblet til eller fra). Sendes til alle påloggede ved endring.
- `utsnitt { fra, tid, på: true, lag, kjøretøy, leir }` – til alle andre påloggede; `tid` = klokka da det kom. Lagres per spiller og ligger
  igjen når spilleren går (i `velkommen.verden.utsnitt[id]` med `på: false`).
- `skade { fra: avsenderens spiller-id, til, mål, treff, fraLag?: skytterens nid }` – bare til målet.
- `klokke { tid, tempo, forslag: { tempo, av, ja: [id], frist (ms siden 1970) }|null }` – hvert 5. s og ved endring.
- `diplomati { par: { 'a|b': { forhold, siden, forslag: { av, vil }|null, krigFra?, erklærtAv? } }, hendelse?: { av, med, vil, hva } }`
  – til alle påloggede ved endring; `hva` = `endret` fra nyDiplomati, eller `'krig begynt'` når varselet er ute.
- `handel { liste: [{ id, fra, til, gir, ber, tekst, status, kl, ferdig: [id] }] }` – til de to. Status: `'tilbud'|'godtatt'|'avslått'|'trukket'|'ferdig'`.
- `handel-utfør { id, gir, ber, fra, til }` – til begge når mottakeren sier ja. Sendes IGJEN når en spiller kobler til og har en godtatt
  handel uten `handel-ferdig` fra seg – nettleseren må kjenne igjen id-en og ikke gjøre den to ganger.
- `melding { fra, navn, selskap, tekst }`, `feil { tekst, om? }`, `pong`.
  `om` = `'utsnitt'|'leir'|'skade'|'fart'|'diplomati'|'handel'` (feil om utsnitt, leir og skade høyst hvert 5. s per sak).

### Avvik fra kap. 9.3 (må B og C vite)
1. **`skade` fra tjeneren:** `fra` er AVSENDERENS SPILLER-ID (som i `utsnitt {fra}`); skytterens lag-nid (klientens `fra`) kommer som `fraLag`.
2. **`spillere`** er `{ t: 'spillere', spillere: [...] }` (som den gamle meldingen), og har `flagg` i tillegg når selskapet har et.
3. **`velkommen`** har også `v`, `kode` og `modus`. **`melding`** har også `selskap`. **`handel`-postene** har også `kl` og `ferdig`.
4. **`utsnitt` videresendt** har også `tid` og `på`. Ugyldig utsnitt sendes ikke videre (avsenderen får `feil om: 'utsnitt'`).
5. **Leiren:** ligger en (ny/flyttet over 50 m) leir under 2 km fra en annen spillers leir, får avsenderen `feil om: 'leir'`, og utsnittet
   går videre med `leir: null` (de andre ser ikke leiren). Den første godkjente leiren står i spillerlista.
6. **`hei` uten kode** lager en ny verden. **`handel-svar { ja: false }` fra avsenderen** trekker tilbudet (`'trukket'`).
7. **`fart { tempo: 1 }`** gjelder straks (alle kan sakte ned alene) og stryker et forslag.

## Valg (Claudes)
- Klokka går i sanntid × tempo så lenge tjeneren går, også når ingen er pålogget; lagres og fortsetter fra samme tid etter omstart
  (tiden tjeneren var av, regnes ikke). Etter omstart er farten 1×.
- Farten går tilbake til 1× når noen kommer inn (ny eller tilbake – de har ikke sagt ja), ved nei, og når ingen er pålogget.
  Går én av flere, beholdes farten (de som er igjen, sa ja), og et forslag som venter, vurderes på nytt. Utløpt frist stryker forslaget
  uten å endre farten.
- Skade slippes bare når `forhold(...) === 'krig'` på tjenerens klokke OG målet er pålogget. Ellers `feil om: 'skade'` til avsenderen.
- Diplomati kan settes også mot spillere som er borte (de er vernet av «pålogget»-regelen). Handel bare mellom påloggede.
- Utsnitt: høyst 2 per sekund (glidende vindu); kommer de tettere, sendes det SISTE videre når det er lov (ingenting går tapt for alltid).
- Lagring: `verdener/KODE.json` (`modus: 'eget'`, `v: 2`, spillere med token, selskap, leir, sist og siste utsnitt, klokke, diplomati,
  handel, nesteHandel) og forrige utgave som `KODE.bak.json`. Lagres hvert 30. s når noe er endret (klokka teller som endring) og ved
  Ctrl+C. Eget-verdener lastes når tjeneren starter (så klokka går); de gamle lastes som før først når verten kommer.
- En verden er enten «eget» eller «leir»; feil `hei` gir en forklarende `feil`.
- `--klokkefaktor N` (bare for testene) lar klokka gå N ganger fortere.

## Ikke gjort
- Ingen endring i nettleseren (B og C). Selskapets `flagg` sendes videre som et vilkårlig objekt (høyst 2000 tegn JSON) – B må rense
  det før det tegnes i HTML.
- Statussiden viser eget-verdener med «pålogget/borte», men ikke diplomati/handel.
- Ingen kontroll av at en handel faktisk er gjort på begge sider (tjeneren stoler på nettleserne), og ingen kontroll av at skaden er
  «riktig» (den som skyter, regner treffet – som planen sier).
