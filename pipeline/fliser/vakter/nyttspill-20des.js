// VAKT «nytt spill er rent» (20. des, prøvespilling: et nytt spill med leiren på samme sted som det forrige arvet «17 døde venter på
// begravelse», den forlatte tankbilen og røveravtalen – «Nytt spill» slettet bare seks nøkler, resten lagres per leir = per sted).
// LagringMeny.nyttSpill({ lastInn: false }) skal ta bort ALLE spillnøklene for siden (også en vi legger inn her), la innstillingene stå,
// legge spillet du hadde i «Automatisk» og slippe låsen. Selvtest: den gamle måten (seks nøkler) lar prøvenøkkelen stå. Alt i lagringen
// settes tilbake slik det var.
module.exports = { navn: 'nytt spill er rent (ingen gamle data på samme sted)', kjør: async (pg) => {
  const d = await pg.evaluate(() => {
    const d = { feil: [] }, krev = (b, t) => { if (!b) d.feil.push(t); return !!b; };
    if (!krev(window.LagringMeny && LagringMeny.nyttSpill && window.LagringSide, 'LagringMeny.nyttSpill mangler')) return d;
    const LS = LagringSide, M = LagringMeny, rå = n => LS.tilRå(n);
    const før = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && /^riksbrudd-/.test(k)) før[k] = LS.rå.get(k); }
    const varAktiv = !!(window.LagringSpill && LagringSpill.aktiv());
    try {
      krev(LS.rå.get(rå('riksbrudd-k1')), 'testspillet har ikke noe lagret spill');
      // en nøkkel som et spill lagrer per leir, og en innstilling
      LS.rå.set(rå('riksbrudd-vaktsamfunn'), '{"leir":"1,2","døde":17}'); LS.rå.set(rå('riksbrudd-teknisk'), LS.rå.get(rå('riksbrudd-teknisk')) || '1');
      const innst = LS.rå.get(rå('riksbrudd-teknisk'));
      // selvtest: den gamle måten lar prøvenøkkelen stå
      const gammel = ['riksbrudd-k1', 'riksbrudd-k2', 'riksbrudd-k3', 'riksbrudd-ressurser', 'riksbrudd-verden', 'riksbrudd-k1-utkast'];
      krev(!gammel.includes('riksbrudd-vaktsamfunn') && Object.keys(M.spillNå()).includes('riksbrudd-vaktsamfunn'), 'selvtest: prøvenøkkelen regnes ikke som en spillnøkkel');
      d.før = Object.keys(M.spillNå()).length;
      const r = M.nyttSpill({ lastInn: false }), igjen = Object.keys(M.spillNå());
      krev(r && r.ok && r.fjernet >= d.før, 'nyttSpill svarte ikke ok: ' + JSON.stringify(r));
      krev(igjen.length === 0, 'spillnøkler står igjen etter «Nytt spill»: ' + igjen.join(', '));
      krev(LS.rå.get(rå('riksbrudd-k1')) === null && LS.rå.get(rå('riksbrudd-vaktsamfunn')) === null, 'spillet eller prøvenøkkelen står igjen');
      krev(LS.rå.get(rå('riksbrudd-teknisk')) === innst, 'innstillingen ble slettet');
      const a = M.plass(M.AUTO); krev(a && a.nøkler && a.nøkler['riksbrudd-k1'] && a.nøkler['riksbrudd-vaktsamfunn'], 'spillet du hadde, ligger ikke i «Automatisk»');
      krev(!LS.låst(), 'lagringen står låst etter prøven');
      d.fjernet = r && r.fjernet;
    } catch (e) { d.feil.push('kastet: ' + e.message); }
    finally {
      LS.lås(false); if (window.LagringSpill) { if (varAktiv) LagringSpill.av(false); else if (LagringSpill.aktiv()) LagringSpill.av(true); }
      const nå = []; for (let i = 0; i < localStorage.length; i++) nå.push(localStorage.key(i));
      for (const k of nå) if (k && /^riksbrudd-/.test(k) && !(k in før)) LS.rå.del(k);
      for (const [k, v] of Object.entries(før)) LS.rå.set(k, v);
      let likt = true; for (const [k, v] of Object.entries(før)) if (LS.rå.get(k) !== v) likt = false;
      krev(likt, 'lagringen ble ikke satt tilbake');
    }
    return d;
  });
  return { ok: !d.feil.length, tekst: d.feil.length ? d.feil.join('; ') : `«Nytt spill» tok bort ${d.fjernet} spillnøkler (alle ${d.før}), innstillingene sto, det gamle spillet ligger i «Automatisk»` };
} };
