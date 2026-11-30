# ut13-fs-nett – eget selskap i en felles verden, nettleserens side (30. nov, hjelper B)

Plan: `docs/plan-flerspiller.md` kapittel 9 (modellen 9.1, reglene 9.2, protokoll v2 9.3). Gren `claude/ut13-fs-nett`.

## Hva som er laget

**`spill/nett-lager.js` (ny, lastes rett etter `lagringsside.js` og `omgjoringer.js`)** – lagringsplass per verden.
Mens siden er i verden KODE (`«riksbrudd-nett».eget.aktiv`), ledes alle nøklene `riksbrudd-…` til `riksbrudd@KODE/riksbrudd-…`.
Unntatt: `riksbrudd-nett`, innstillingene (`LagringSide.INNSTILLINGER`: grafikk, lyd, kompass …) og lagringens egne merker
(`versjon`, `sider`, `ovl`, `plass-…`, `stor-…`). Pakken legger seg over `lagringsside.js` sin innpakning av `Storage.prototype`
(navnet legges om først og gis videre; `riksbrudd@…` får ingen side-ending fordi den ikke begynner med `riksbrudd-`).
`window.NettLager`: `kode`, `sett(kode)` (bytt plass straks – vakten), `nøkler()`, `harSpill()`, reglene `skalLedes`, `nøkkel`,
`navnI`, `aktivFra`. Å gå inn i eller ut av en verden **laster siden på nytt**, så alle modulene leser fra riktig plass fra starten.

**`spill/nett-selskap.js` (ny, lastes rett etter `flerspiller-visning.js`)** – protokoll v2 i nettleseren, `window.NettSelskap`
(reglene uten DOM: `window.NettRegler`).
1. **Spill sammen**: panelet `#nett` har nå valget «Eget selskap» (standard) / «Hjelp til i en annens leir» (den gamle måten,
   uendret). «Gå inn i verden»: kobler til (`hei {v:2, modus:'eget', kode?, navn, token?, selskap}`), tom kode = ny verden; ved
   `velkommen` huskes koden, nøkkelen (`token`) og tjeneren i `«riksbrudd-nett».eget` (`tokens[KODE]`, `kjent`, `aktiv`), og siden
   lastes på nytt. I verden kobler siden seg til av seg selv (også ved omlasting) med nøkkelen. «Gå ut av verden» = `aktiv: null` + omlasting.
   Invitasjonslenke: `#spill=<wss>&kode=KODE&eget=1` (uten `eget=1` som før). Vertslenke `#vert=<wss>&eget=1` fyller inn tjeneren.
2. **Første gang i en verden**: ingen `riksbrudd@KODE/riksbrudd-k1` → startskjermen (som et nytt spill). `Oppstart.gyldigLeir` pakkes
   inn: leiren må ligge minst 2 km fra de andres leirer (`Flerspiller.leirLovlig` når den finnes, ellers egen sjekk) – teksten sier
   hvem som er nærmest og hvor langt unna. Når selskapet har fått navn og farge, sendes et nytt `hei` (så tjeneren har dem).
   **Tilbake i verden**: spillet leses fra verdens plass; ligger egen klokke mer enn 3 spillminutter bak tjenerens, regnes leiren
   fram i 600× (3600× over seks timer) – loggen sier «Verden har gått videre mens du var borte (…). Regner fram …» og «regnet fram».
3. **Utsnitt**: `Spillere.utsnitt()` (reserve: egne lag/kjøretøy/leir i 9.3-formen) høyst hvert 0,5 s når endret, ellers hvert 5. s.
   Innkommende `utsnitt`/`spillere`/`diplomati` → `Spillere.sett(id, { navn, selskap, farge, på, forhold }, utsnitt)` og
   `Spillere.fjern(id)`. `Spillere.påSkade(fn)` → `skade`; innkommende `skade` → `Spillere.brukSkade(m)`. Uten `spill/spillere.js`
   tegner en reserve de andres lag og leirer i 2D (enkle merker i spillerens farge).
4. **Klokka**: `tid`/`tempo` følger `klokke` mykt (bak: 20 % av avstanden per 0,1 s; foran: farten ×0,85 – aldri bakover).
   **Fartsknappene** (`index.html`, én linje i `onclick`): `NettSelskap.fangFart(id, v, e)` gjør 10×/60× til forslag (`fart {tempo}`),
   1× til `fart {tempo:1}`; pause, 600× og ⏭ er av med en kort forklaring. Bare ekte trykk (eller et skript innen 0,5 s etter et ekte
   trykk – telefonens blaknapp i `kompakt.js` og tastene) teller; flyt.js sine automatiske fartsbytter gjør ingenting i en verden.
   Forslag vises i `#nettstemme` øverst: «Kari foreslår 10× for alle. 1 av 2 har sagt ja. 42 s [Ja] [Nei]» → `stemme {ja}`.
5. **Panelet i verden**: kode, felles fart, spillerlista (farge, navn, selskap, pålogget/borte, forhold som merke – «krig om 12 min»
   under varselet), knappene «Foreslå allianse», «Erklær krig» (må bekreftes), «Foreslå fred», «Avslutt alliansen», svar Ja/Nei på
   forslag, «Handel» (skjema: gi/be om penger, planker, betong, stål, diesel, mat + melding → `handel-tilbud`), åpne tilbud med Ja/Nei
   (`handel-svar`), invitasjonslenke (bare med wss-adresse), melding til alle, «Gå ut av verden». Hendelser i loggen: spillere inn/ut,
   forslag, krig erklært/gjelder nå, allianse/fred, handel gjort, skade (reserve), meldinger.
   **`handel-utfør`** kjøres gjennom kommandolaget: ny kommando `nettHandel` (`leir: true`, registreres i nett-selskap.js første gang):
   `OppstartSpill.betal/gi`, `Leir.uttak/leggInn`, `L.drivstoff` (opp til `Leir.kapasitet`), `FolkSpill.tilstand().mat`. Så
   `handel-ferdig {id}` (med `ok:false, feil` når det ikke gikk). Utførte id-er huskes per verden (`eget.utført[KODE]`) så en
   gjentatt `handel-utfør` etter ny tilkobling ikke trekkes to ganger.
6. Lagringsplassene (lagringsmenyen) gjelder ikke verdener: knappen «Lagre» i kommandolinja er skjult i en verden.

## Tilpasset tjeneren til hjelper A (docs/natt/ut13-fs-tjener.md)
- `diplomati.hendelse { av, med, vil, hva }` gir loggen (krig erklært / allianse foreslått / allianse / fred foreslått / fred / krigen tatt
  tilbake / alliansen brutt / forslaget avslått / krig begynt); uten hendelse sammenlignes før og etter. Under varselet er forholdet
  `fred` med `krigFra` – panelet viser «krig om N min», og den som erklærte, får «Ta tilbake krigserklæringen».
- Nei på allianse = `diplomati {vil:'fred'}` (tjeneren: «forslaget avslått»). Nei på fred under krig finnes ikke hos tjeneren: forslaget
  legges bort i panelet («krigen fortsetter»).
- Tjeneren tar bare imot `hei` først på en forbindelse: når selskapet får navn og farge (etter startskjermen), kobles det til på nytt med
  samme nøkkel. Mine tilbud kan trekkes tilbake (`handel-svar {ja:false}` fra avsenderen). Handelsstatus `tilbud/godtatt/avslått/trukket/ferdig`.
- `skade` videre til `Spillere.brukSkade` som den er (`fra` = spiller-id, `fraLag` = lagets nid). `feil {om:'leir'}` står i loggen.

## Tall (Claudes forslag, `NettRegler.REGLER`)
utsnitt 500 ms / 5000 ms uendret · klokke: bak 20 % per 0,1 s, regn fram over 3 spillminutter (600×, 3600× over 360 min), foran ×0,85 ·
reserver: krigsvarsel 30 min, leiravstand 2000 m (A sine `Flerspiller.REGLER` brukes når de finnes) · skript-trykk teller 0,5 s etter et ekte trykk.

## Fellesfiler endret
- `index.html`: to skript-tagger (`nett-lager.js` etter `omgjoringer.js`, `nett-selskap.js` etter `flerspiller-visning.js`) og én linje
  først i fartsknappenes `onclick` (`if (window.NettSelskap && NettSelskap.fangFart(id, v, e)) return;`, handleren tar nå `e`).
- `spill/flerspiller-visning.js`: valget i `vis()` (eget selskap tegnes av NettSelskap), `data-n="modus"`, `N.valg` (standard 'eget'),
  `N.vis`, lenker med `eget=1` i `fraAdressen`, gamle lenker setter `N.valg = 'leir'`, `vertIgjen` ikke i en verden.

## Prøvd
- `node pipeline/fliser/test_nett_lager.js`, `test_nett_selskap.js` (nye), `test_flerspiller.js`, `test_tjener.js`, `test_kommando.js`,
  `test_lagringsside.js`: grønne. `test_flerspiller_e2e.js` (den gamle måten): grønn.
- Ende til ende i scratchpad `natt/ut13-fs-nett/e2e.js` mot en falsk v2-tjener (`falsk-tjener.js`, Node uten pakker) med to nettlesere
  (PC 1400 og mobil 390): ny verden, B blir med, leir 0,8 km unna avvises, 4,2 km godtas, utsnitt begge veier, 10× ved avstemning,
  skript-trykk ignoreres, 600× av, like klokker, allianse, handel (1 mill. kr mot 5 rasjoner – begge kasser og maten stemmer), krig med
  nedtelling og «gjelder nå», skade fram (reserve), melding, B borte → A alene i 60× → B tilbake med samme id og regnes fram, like
  klokker, ut av verden = eget spill. Invitasjonslenken med `eget=1` på telefon. Alt grønt, ingen sidefeil.
  **Etter at claude/nattfiks (tjeneren til A) er flettet inn, kjørt med `TJENER=a` mot `tjener/riksbrudd-tjener.js`: alle 40 sjekker
  grønne** (krigen gjelder etter 30 spillminutter – testen stemmer seg opp til 60× for å vente). Kjør:
  `TJENER=a BILDE=1 node <scratchpad>/natt/ut13-fs-nett/e2e.js` (port 8985 for siden, 8986 for tjeneren).
- Vakt `pipeline/fliser/vakter/ut13-fs-nett.js` på PC og mobil (0,4–0,8 s); med vilje ødelagt lagringsplass ble funnet.

## Ikke gjort / forbehold
- Lagringsplassene i lagringsmenyen og `LagringStor` er ikke per verden (Lagre-knappen er skjult i en verden).
- Klokka går aldri bakover: er tjenerens klokke langt bak (ny verden-fil med samme kode), går spillet i ×0,85 til den tar igjen.
- `lagringsside.js` sin lås (`lås(true)`) gjelder ikke nøklene i en verden (de begynner med `riksbrudd@`).
- Spillerne har samme farge når flaggene har samme hovedfarge (standardflagget er blått).
