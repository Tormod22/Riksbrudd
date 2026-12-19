// Vakt 19. des (brukeren: «en bør ikke starte med en hel lastebilkolonne»): nye spill har ÉN lastebil, og kjøretøy som bygges på
// basen får aldri et navn som er i bruk. Setter kolonnen i testspillet tilbake etterpå.
module.exports = {
  navn: 'starten: én lastebil, ikke en kolonne',
  kjør: async (pg, profil) => pg.evaluate(() => {
    const feil = [], O = window.OppstartSpill, Ø = window.Okonomi;
    if (!O || !O.kuttKolonne || !Ø || !Ø.ledigNavn || !window.KJORETOY) return { ok: false, tekst: 'OppstartSpill.kuttKolonne eller Okonomi.ledigNavn mangler' };
    const k = KJORETOY.find(q => q.navn === '1. lastebilkolonne');
    if (!k) return { ok: false, tekst: 'testspillet har ikke «1. lastebilkolonne»' };
    const før = { antall: k.antall, navn: k.navn };
    // i testene er starten som før (fire lastebiler) til flagget settes
    if (O.tilstand() && O.tilstand().enLastebil) feil.push('testspillet har flagget enLastebil');
    // (testspillet kan alt ha en «Lastebil 1» fra basen – da heter den nye «Lastebilen»; to like navn skal det aldri bli)
    const opptatt = KJORETOY.some(q => q !== k && q.navn === 'Lastebil 1'), r = O.kuttKolonne(true);
    if (r !== k || k.antall !== 1 || k.navn !== (opptatt ? 'Lastebilen' : 'Lastebil 1') || KJORETOY.filter(q => q.navn === k.navn).length !== 1) feil.push(`kolonnen ble ${k.antall} × «${k.navn}»`);
    const fikk = k.navn;
    // et nytt kjøretøy fra basen kan ikke hete det samme
    const nytt = Ø.ledigNavn('Lastebil 1', KJORETOY.map(q => q.navn));
    if (nytt === 'Lastebil 1' || KJORETOY.some(q => q.navn === nytt)) feil.push('nytt kjøretøy fikk et navn som er i bruk: ' + nytt);
    k.antall = før.antall; k.navn = før.navn; if (typeof skitten !== 'undefined') skitten = true;
    if (!KJORETOY.some(q => q.navn === '1. lastebilkolonne' && q.antall === før.antall)) feil.push('kolonnen ble ikke satt tilbake');
    return { ok: !feil.length, tekst: feil.length ? feil.join('; ') : `kolonnen på ${før.antall} blir «${fikk}» i nye spill, neste fra basen heter «${nytt}»` };
  }),
};
