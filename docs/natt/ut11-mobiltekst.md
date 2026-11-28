# ut11-mobiltekst – korte meldinger og knapper på telefon i 3D (28. nov)

## Problemet
På telefon (390 × 844 og liggende 844 × 390) satte hver fil sin egen plass for lappene og knappene i 3D (`bottom: 226px`,
`top: calc(var(--topp) + 150px)` …). Målt i et prøvehus på stående telefon (før):
- «Gå ut», «Plukk opp …», «Åpne baderomsskapet», «Sikre huset», «Let gjennom huset» (#inneknapper, 394–618 px) lå oppå
  «Sett deg inn i feltbilen» (#kjorknapp, 522–572) og «Automatgevær» (#byttvapen, 596–636);
- merkelappen «Bolig · ikke gjennomsøkt» (#innelapp) lå oppå «Automatgevær»;
- «3D går tregt» (#grafikkvarsel) lå oppå loggen;
- snikemåleren («Skjult – fiende 300 m unna», tegnet i 3D-bildet midt under siktet) lå under knappekolonnen («Gå ut»);
- angrepsbanneret og varslene la seg der de andre lappene sto.

## Regelen (spill/mobiltekst.js, window.Mobiltekst)
Bare på telefon (`body.kort`) i 3D. PC og 2D-kartet er som før.
1. Hver lapp/knapp beholder plassen filen dens gir den («hjemmet»).
2. Faste ting flyttes aldri: statuslinja, kompasset, minikartet, Huk/Hopp, zoomknappene, bunnmenyen, Skyt/Sikt/Lag/våpenknappen,
   helse- og våpenruta, åpne paneler (resultatet av letingen, valget før du går, kort som venter), og det som tegnes rett i
   3D-bildet: styrespaken og utholdenhetsmåleren (regnet ut her fra `Gange.kropp()`) og snikemåleren
   (`Mobiltekst.reserver('snik', …)` fra eventyr-visning.js).
3. Det viktigste plasseres først (Claudes forslag, `Mobiltekst.PRI`): fiende og angrep 100 (#alarm, #kamvarsel, #kamlapp) →
   knapper 80 («Gå inn/ut» 86, «Sett deg inn» 82, «Let» 80, de andre knappene i huset 76, #kamut) → kort 70 (#gaakort, #flytkort,
   #nestelapp) → stedet 60 (#innehint, #innelapp, #maalstripe, #fartgrunn) → varsler 40 (#varsler, #evrad, #evtoast) → loggen og
   «3D går tregt» 20.
4. Ligger en lapp oppå noe som alt er plassert, flyttes den til nærmeste ledige plass: rett opp eller ned (helst i sin egen retning:
   øvre halvdel nedover, nedre halvdel oppover), eller høyst 80 px til siden (sidelengs teller 1,5 ganger), innenfor skjermen (`ordne()`; flyttingen er CSS `translate`, så filenes egen
   plassering er urørt). Står den utenfor skjermen, skyves den inn.
5. Er det ingen ledig plass, venter lappen (visibility: hidden, klassen `mtvent`) til det blir plass.
6. Navn og merker i 3D-bildet («Inngang», lagnavn) tegnes ikke under lappene: narhud.js legger `Mobiltekst.hull()` til UI_HULL3D.

API: `Mobiltekst.ordne(lapper, W, H, faste)` (uten DOM), `overlapp(liste)`, `reserver(id, {l,t,r,b})` (gjelder 2,5 s),
`legg('#id', prioritet)`, `steg()`, `sist`, `flyttet()`, `på` (av/på), `tving` (vakta: regelen uten 3D).
Tallene (luft 6 px, kant 4 px, 2,5 s, prioritetene) er Claudes forslag.

Også rettet (faste ting oppå faste ting): på stående telefon i bilen lå pedalene (Gå ut, Brems, Gass) over fartsruta
«Feltbil 0 km/t» – ruta er smalere i bilen (CSS i mobiltekst.js, `body.kort.smal.kjorbil`).

## Filer
- NY: `site/dovre-fliser/spill/mobiltekst.js` (lastes sist i index.html, etter logglager.js), `pipeline/fliser/test_mobiltekst.js`,
  `pipeline/fliser/vakter/ut11-mobiltekst.js`.
- ENDRET (fellesfiler, én linje hver):
  - `spill/narhud.js`: `window.UI_HULL3D = … ut.concat(Mobiltekst.hull())` (hullene i klippingen av navn i 3D).
  - `spill/eventyr-visning.js`: snikemåleren melder plassen sin med `Mobiltekst.reserver('snik', …)`.
  - `index.html`: skript-taggen for mobiltekst.js (+ versjonsmerker fra versjon.py).

## Vakta
`vakter/ut11-mobiltekst.js`: telefon i 3D går inn i et prøvehus (som vakta «ga»), viser «3D går tregt», legger prøvelapper der
angrepsbanneret, varslene, hjelpeteksten og en knapp står, og reserverer snikemåleren midt i bildet. Så skal ALLE synlige tekstbokser
og knapper (faste/absolutte elementer med tekst, ikke store paneler) ligge innenfor skjermen og ikke oppå hverandre eller snikemåleren.
Selvtest: med regelen av (`Mobiltekst.på = false`) skal kontrollen finne overlapp. Uten 3D: regelen tvinges på (bare prøvelappene).
PC: ingenting flyttes.

## Ikke gjort
- Navn og merker som tegnes i 3D-bildet (inngangsmerker, lagnavn) flyttes ikke – de klippes bort under lappene som før (nå også under
  knappene i huset og «Sett deg inn»).
- Regelen gjelder ikke 2D-kartet på telefon og ikke PC.

## Prøvd (28. nov)
- Bilder i scratchpad `natt/ut11-mobiltekst/` (før = regelen av, etter = på): `s5-inne-for/etter.png` (stående, inne, angrep +
  snikemåler + «3D går tregt»), `s5-ligg-inne-for/etter.png` (liggende), `ute-etter.png`, `ligg-ute-etter.png`, `s4-bil.png`,
  `s4-ligg-bil.png`, `s4-luft.png`, `s4-ligg-luft.png` (3D ovenfra med angrep og varselbrikke).
- Vaktene ui, telefon, skjerm-r2, skjerm-r3, ut8-kr-telefon og ut11-mobiltekst i 2D (PC og mobil) og inne, ga, ut11-mobiltekst
  (+ telefon, skjerm-r3 på mobil) i 3D (PC og mobil): alle grønne. Feil med vilje (ordne() lar alt stå) → vakta feiler.
- Kjent: lapper med lav prioritet venter (skjules) når det er fullt, f.eks. «Åpne baderomsskapet» under et angrep inne i et lite hus
  på stående telefon; de kommer tilbake når det blir plass.
