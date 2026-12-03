# Riksbrudd-tjeneren – spill med venner fra din egen PC

Med dette lille programmet blir PC-en din «vert» for en felles Riksbrudd-verden. Du og opptil fire venner
spiller i nettleseren på riksbrudd.vercel.app som vanlig – PC-en din holder styr på verden og lagrer den.

## 1. Pakk ut

Pakk ut zip-fila til en mappe du finner igjen (høyreklikk → «Pakk ut alle»). Ikke kjør programmet rett fra zip-fila.

## 2. Start tjeneren

Dobbeltklikk på **`start-tjener.bat`**.

- Windows kan si «Windows beskyttet PC-en din». Trykk **Mer info** og så **Kjør likevel**.
- **Første gang** spør det svarte vinduet om det skal hente to ting. Svar **J** på begge:
  - **Node.js** (ca. 90 MB, fra nodejs.org) – det tjeneren kjører på.
  - **cloudflared** (ca. 60 MB, fra Cloudflare) – gir en lenke som virker overalt, også på iPhone. Gratis, ingen konto.
    Uten det kan bare folk på samme nett (samme hus/wifi) bli med.
- Begge legges bare i denne mappa. Ingenting installeres på PC-en. Sletter du mappa, er alt borte.
- Windows kan spørre om brannmuren – trykk «Tillat».

Vinduet skriver så blant annet:

    Riksbrudd-tjeneren kjører på port 8787
    Tunnelen er klar: https://noe-tilfeldig.trycloudflare.com

La vinduet stå åpent så lenge dere spiller.

## 3. Hvis hentingen ikke virker

Da kan du hente tingene selv:

1. **Node.js:** gå til <https://nodejs.org/>, last ned **LTS**-utgaven for Windows og installer den (trykk «Next» på alt).
2. **cloudflared:** søk etter «cloudflared download», gå til Cloudflares egen side og last ned Windows-fila
   (`cloudflared-windows-amd64.exe`). Gi den navnet `cloudflared.exe` og legg den i samme mappe som `start-tjener.bat`.
3. Dobbeltklikk på `start-tjener.bat` igjen.

## 4. Lag verden og inviter

1. Når tunnelen er klar, åpner tjeneren spillet i nettleseren av seg selv med en **vertslenke** (den står også i det svarte
   vinduet: `https://riksbrudd.vercel.app/norge#vert=…`). Panelet «Spill sammen» er åpent med riktig adresse – skriv navnet ditt
   og trykk **Åpne en ny verden**. (Har du startet et nytt spill, lag karakter og leir først, og åpne så vertslenken igjen.)
2. Uten tunnel: ☰ → **Spill sammen**, skriv `ws://localhost:8787` i «Tjeneren». Edge/Chrome kan spørre om siden får bruke
   «enheter på det lokale nettverket» – trykk **Tillat**. Noen nettlesere avviser dette helt; bruk da tunnelen.
3. Panelet viser en **kode** (seks tegn) og en **invitasjonslenke**. Trykk «Kopier lenken».
4. Send lenken til vennene dine (melding, Discord, e-post …). De trykker på den, skriver navnet sitt og trykker «Bli med».
5. Gi vennene lag: velg et av lagene dine, og trykk «Styres av» i lagpanelet til navnet deres står der. De kan da sende
   laget på marsj. Du styrer tiden (pause og fart) for alle.

Du kan også se alt på statussiden: <http://localhost:8787/>.

## 4b. Hver sitt selskap i samme Norge (ny måte)

Dere kan også spille med **hvert sitt selskap og hver sin leir** i det samme Norge. Da er dere naboer: dere kan
holde fred, inngå allianse, handle med hverandre – eller gå til krig.

1. Start tjeneren som før. I «Spill sammen» velger du **eget selskap** og åpner en ny verden. Du får en kode og en lenke.
2. Vennene trykker på lenken, velger også **eget selskap**, og lager sin egen karakter og leir. Leiren må ligge minst
   **2 km** fra de andres leirer.
3. Alle ser hverandres lag, kjøretøy og leirer i kartet (i selskapets farge). Er noen ikke pålogget, står tingene
   deres grått og kan ikke skades.

Slik virker det:
- **Tiden** er felles og går i sanntid (1×). Vil du spille fortere, foreslår du 10× eller 60×. Det skjer først når
  **alle som er pålogget** har sagt ja (innen ett minutt). Sier noen nei, eller kommer noen inn i verden, går farten
  tilbake til 1×. Når alle har gått, går den også tilbake til 1×.
- **Krig** kan én spiller erklære alene, men den begynner først **30 spillminutter** senere (begge får varsel). Bare
  spillere i krig kan skade hverandre, og bare når den andre er pålogget.
- **Allianse**, og **fred etter en krig**, krever ja fra begge. Den som erklærte krig, kan ta den tilbake før den begynner.
- **Handel**: send et tilbud med penger og varer begge veier. Sier den andre ja, får begge sin del. Bare mellom
  spillere som er pålogget.
- **Tettstedene er felles.** Tar du et tettsted, ser alle at det er ditt (selskapets farge i kartet og navnet i
  panelet). Et tettsted en annen spiller eier, kan du bare ta når dere er **i krig** og eieren er **pålogget** –
  ellers får du en forklaring i loggen. Mister du et tettsted til en annen spiller, mister du det også i ditt spill.
- **Stillingen** i «Spill sammen» viser alle selskapene: verdi (kassa og byggene), folk, lag, tettsteder og rykte.
  Tallene sendes hvert halve minutt. Spillere som er borte, står med de siste tallene sine.
- **Hva har skjedd**: tjeneren husker de 100 siste hendelsene (krig, allianse, fred, handel, tettsteder, nye spillere)
  med verdens tid. Når du kommer tilbake, står det du gikk glipp av øverst («Siden sist»).
- **Meldinger** kan gå til alle eller til **bare én** spiller. En privat melding er tydelig merket hos mottakeren.
- **Merk et sted**: har du en alliert som er pålogget, kan du merke et sted i kartet for de allierte. Merket står i
  10 spillminutter.
- Høyst 5 selskaper i én verden.
- Tjeneren husker hvem du er (nettleseren din får en nøkkel), så du får tilbake samme selskap når du kobler til igjen –
  også etter at tjeneren er startet på nytt. Bruk samme nettleser.
- Klokka i verden går så lenge tjeneren går, også når ingen spiller. Når tjeneren er av, står den stille.

Den gamle måten – å hjelpe til i vertens leir – finnes fortsatt («Hjelp til i en annens leir», punkt 4 over). En verden
er enten den ene eller den andre.

## 5. Avslutte

Trykk **Ctrl+C** i det svarte vinduet (eller lukk det). Verden lagres først. Neste gang du starter tjeneren og åpner
spillet, åpnes verden igjen av seg selv (eller trykk «Åpne verden … igjen»), og tiden som har gått, regnes fram.

## Godt å vite

- Verdenene ligger i mappa `verdener` ved siden av programmet (`KODE.json`, og forrige utgave som `KODE.bak.json`).
  Ta gjerne en kopi av mappa av og til.
- Pakk ut **hele** zip-fila: tjeneren trenger `flerspiller.js` (spillereglene) i samme mappe.
- Tunneladressen skifter hver gang du starter. Send en ny lenke til vennene da.
- Når PC-en er av eller sover, står verden stille.
- Annen port: åpne et kommandovindu i mappa og skriv `node riksbrudd-tjener.js --port 8788 --tunnel`.
- Med «Hjelp til i en annens leir» er det vertens nettleser som regner verden, så verten må holde spillet åpent mens dere
  spiller. Med hvert sitt selskap regner hver nettleser sin egen leir; tjeneren holder styr på det dere har felles.
  Se docs/plan-flerspiller.md (kapittel 9).
