# ut11-bransjer – gass, kraft, verft, bryggeri og kjemi får produksjon (28. nov)

Brukeren: «rett punktene som ikke er løst». Fra ut10-fabrikkbygg: bransjene gass, kraft, verft, bryggeri og kjemi hadde ingen
produksjonsregel, så et slikt industribygg kunne bare tas over som lager eller verksted. Nå har hver en maskin i spillets økonomi.
Grenen `claude/ut11-bransjer` fra `claude/nattfiks`. **Alle tall er Claudes forslag.**

## Bransjene (maskinene i `spill/produksjon.js`, REGLER.maskiner)
| bransje (Industri.IND) | maskin | folk | kW | inn -> ut per time | brukes til |
|---|---|---|---|---|---|
| 4 gass | `gassanlegg` | 2 | 15 | 0,15 t råolje -> 0,1 t propan | propanen fylles på leirens tank (1 t = 100 l diesel) når tanken har plass – aggregatene går på den; resten selges |
| 10 kraft | `kraftstasjon` | 2 | 0 | vannet i elva -> **60 kW** (ingen varme) | strømmen går rett i leirens nett (Produksjon «gir», som fyrkjelen) – ingen diesel |
| 9 verft | `verft` | 3 | 12 | 0,6 m³ planker + 0,1 t stål -> 0,015 sjark (ca. 67 t per sjark) | en ferdig sjark i lageret sjøsettes når du kjøper en sjark ved en kai (kjøpet tar båten, ikke pengene) |
| 13 bryggeri | `bryggeri` | 2 | 8 | 0,2 t korn -> 0,75 kasser øl | leiren bærer inn i hyllene det den drikker (tingen «øl», moral – 3 bokser per person); resten selges |
| 14 kjemi | `kjemianlegg` | 2 | 20 | 0,05 t råolje -> 0,6 kasser medisin | hyllene får smertestillende (tingen «smertestillende», raskere heling – en halv eske per person, minst 4); resten selges |

Balansen (test_bransjer.js del 9): netto verdi per arbeider i timen – saga 3 400 kr, verftet 4 000, bryggeriet 3 250, kjemianlegget 3 100,
gassanlegget 13 500 (raffineriet 13 750; gassen trenger færre folk og mindre strøm, men gir mindre per tonn olje: 67 l mot 80 l),
kraftstasjonen ca. 13 500 regnet som spart diesel (ikke sammenlignbart – strøm er bare verdt noe når leiren trenger den).

Nye varer i `Leir.MATERIALER` (kjede: true – vises i Leir → Lager når dere har noe): **propan** (t, 300 000 kr = 100 l diesel; prisen følger
dieselprisen i markedet, bransjer-visning.js), **båt** «Sjark (fra verftet)» (stk., 2 mill. = en ny sjark, så du ikke kan kjøpe den billig i
lageret og sjøsette den), **øl** (kasser à 24 bokser, 10 000 kr), **medisin** (kasser à 20 esker, 12 000 kr). Varelageret (varelager.js) har
enheter for dem (stativ gassflasker, sjark på bukker, pall øl, pall medisin), lagerblokk ute, og propan/sjark kan brenne.

Råvarene: oljen fra basen og kornet fra byene kom bare til leirer med raffineri/mølle (kjeder-visning.js). `Bransjer.trengerOlje/trengerKorn`:
leirer med gassanlegg/kjemianlegg (uten raffineri) eller bryggeri (uten mølle) får dem nå også (bare når !navigator.webdriver || BransjeSpill.test).

## Industribygg tatt i bruk som fabrikk (`spill/fabrikkbygg.js` – bare tabellene)
`MASKINER` fikk 4 gassanlegg, 9 verft, 10 kraftstasjon, 13 bryggeri, 14 kjemianlegg; `MØBEL` (maskinen står ved kompressoren, båtbukken, turbinen,
bryggekjelen, reaktoren i hallen) og `NAVN`; `UTEN` har nå bare trevare og lager/logistikk. Ellers uendret (kanTa, istand, lagBygg).
Istandsettingen som før: 0,8 mill. + 1,6 mill. per maskin (2,4 mill., 5 t).

## Byggesettet (fanen Maskiner) – gass, bryggeri og kjemi i egen hall
| del | maskin | pris | gulv |
|---|---|---|---|
| Gasskompressor `bs_kompressor` | gassanlegg | 4 mill. | betong |
| Bryggekjele `bs_bryggekjele` | bryggeri | 2,5 mill. | – |
| Kjemireaktor `bs_reaktor` | kjemianlegg | 5 mill. | betong |
Verftet og kraftstasjonen finnes bare i industribygg i kartet (slipp mot sjøen, vann til turbinen). 3D-modellene er de fra ut9-maskiner
(`Maskiner.FABRIKK`: kompressor, bryggekjele, reaktor), ikonene i `Ikoner.BYGG` (bransjer-visning.js), liv i `Maskiner.LIV` (damp/røyk fra
kjele og reaktor, stempel i kompressoren; for fabrikkbyggene også turbinen og verftet), strømprioritet i `Leir.PRIORITET`.

## Filer
- Nye: `spill/bransjer.js` (regler uten DOM: REGLER, propanTilTank, tilHylla, taBåt, påBåt, trengerOlje, trengerKorn, BRUK),
  `spill/bransjer-visning.js` (window.BransjeSpill: KROKER.sim, sjøsetting via innpakning av `Sjo.kjøp`, «Bransjene» i Leir-menyen fanen Lager,
  ikoner), `pipeline/fliser/test_bransjer.js`, `pipeline/fliser/vakter/ut11-bransjer.js`, `docs/natt/ut11-bransjer-hjelp.json`.
- Fellesfiler endret (små, samlet):
  - `index.html`: to skript-tagger rett etter `fabrikkbygg-visning.js` (+ versjon.py).
  - `spill/produksjon.js`: fem maskiner i REGLER.maskiner, rekkefølge, enhet, VARENAVN; `oppskrift` bruker `M.innTekst` («vannet i elva» i stedet
    for «fjellet»); `merke` viser to desimaler for små mengder (0,02 stk./t).
  - `spill/leir.js`: fire varer i MATERIALER.
  - `spill/varelager.js`: enhet, ute-blokk, VARER og brenner for de fire varene.
  - `spill/fabrikkbygg.js`: MASKINER, UTEN, MØBEL, NAVN (tabellene).
  - `spill/byggesett.js`: tre deler i NYE (over «LYS») og i MASKINFANE.
  - `spill/maskiner.js`: LIV for fb_/bs_-typene og FABRIKK for de tre delene.
  - `pipeline/fliser/test_fabrikkbygg.js` og `vakter/ut10-fabrikkbygg.js`: selvtesten «kan ikke bli fabrikk» bruker nå et lagerbygg (11) i stedet
    for et bryggeri (13), som nå har maskin.

## Prøvd
- `test_bransjer.js` (ny, alt ok): tabellen, regler/navn/møbel i hallen/liv/oppskrift for alle fem, én time drift gir riktig vare og «tom for …»
  uten råvare, kraftstasjonen 60 kW uten varme og 0 uten folk, varene i MATERIALER/varelageret (enhetene stemmer med tallet), tingene finnes,
  propan på tanken bare det som får plass, øl/medisin i hyllene (behov, lager, bæring), sjøsetting tar bare en hel sjark, olje/korn når
  raffineri/mølle mangler, delene i byggesettet, balansen per arbeider, sjark i lageret ikke billigere enn en ny.
- test_produksjon, test_fabrikk, test_fabrikkbygg, test_fabrikkmaskiner, test_byggesett, test_kjeder, test_maskiner, test_industri,
  test_varelager, test_leir, test_ting, test_tinglager, test_kommando, test_interior – ok. **Økonomitesten ok** (ingen strategi bruker de nye
  maskinene, så båndene er uendret), **test_balanse ok**.
- Vakt `ut11-bransjer` ok på PC og mobil (ca. 3 s): fem prøvehus tatt i bruk gjennom kommandolaget, en time drift (propan 0,1, sjark 0,015,
  øl 0,75, medisin 0,6, 60 kW), +20 l på tanken av 0,2 t propan, 48 bokser øl og 20 esker i hyllene, sjøsetting uten penger (og med penger når
  ingen sjark er ferdig), «Bransjene» i Leir-menyen, delene med fane og ikon; selvtest: lagerbygget avvises.
  Feil med vilje (bryggeriet tatt ut av tabellen) -> vakta feilet («bryggeri: maskinen kom ikke i leiren», «Bransjene» 4 linjer) og testen feilet.
- Vaktene ut10-fabrikkbygg, ut9-maskiner, ut9-maskiner2, ut5-fabrikk ok på PC og mobil.
- Bilder (scratchpad `natt/ut11-bransjer/`): plantegningen av et bryggeri med «Ta i bruk som fabrikk: bryggeri (2,4 mill. kr, 5 t)» (PC/mobil),
  etter overtaket («Din fabrikk · Bryggeri») og fanen Lager med «Bransjene» og lagerplassen (pall øl, stativ gassflasker, sjark på bukker,
  pall medisin) (PC/mobil); i 3D en blikkhall med bryggekjele, kompressor og reaktor fra byggesettet (hall3d*-pc.png / -mob.png).

## Ikke gjort / valg
- Kraftstasjonen sjekker ikke selv at det er vann/kraftverk ved bygget – bransjen «kraft» anslås allerede bare nær kraftverk (industri.js), og
  med husdata er bygget merket power=plant. Ingen salg av strøm til byene (byavtaler).
- Verftet reparerer ikke kjøretøy/båter; sjarken sjøsettes bare gjennom det vanlige kjøpet ved en kai (ingen egen knapp).
- Kjemi lager bare medisin (ikke gjødsel/sprengstoff) – medisin passer det spillet trenger nå (syke, sykestua).
- Propanen går alltid på tanken først (ingen bryter for å selge den i stedet).
- Ingen strategi i økonomitesten (okosim) bruker de nye maskinene – kan legges til når de skal låses i båndene.
- Trevare (snekker) har fortsatt ingen maskin (ikke med i oppdraget).
- OBS til fletting: `Fabrikkbygg.kan(ind)` er `!!MASKINER[ind]` – en tom liste gir «kan», men ingen maskiner (fant det med feilen med vilje).
