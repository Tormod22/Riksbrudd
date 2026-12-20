// VAKT «fredstid ved leiren» (20. des, gjennomspilling dag 5: loggen sa «fiendens patrulje – fredstid, angriper ikke», og så åpnet
// vaktlaget selv ild mot tolv mann 470 m fra leiren; laget ble slått ut og byggene skadet). Krever, med fredstiden slått på
// (AI.test) og klokka på dag 5 (etter regionfreden, før motstanderne angriper leiren): at et eget lag ved leiren ikke åpner ild mot
// et lag fra en motstander (ildkrokene gir 0), og at motstanderen heller ikke gjør det; at et eget lag langt fra leiren slåss som
// før; at begge skyter når en av dem er beskutt; at røvere ikke er med i freden; og at et fredelig lag inne i leiren ikke skader
// byggene, mens et beskutt lag gjør det (selvtest). Alt settes tilbake (klokka, AI.test, lagene, bygget).
module.exports = { navn: 'fredstid ved leiren', kjør: async (pg) => {
  const d = await pg.evaluate(async () => {
    const ut = { feil: [] }, krev = (ok, t) => { if (!ok) ut.feil.push(t); return !!ok; };
    if (!window.AI || !AI.leirFred || !AI.regionFred || !window.OppstartSpill || !window.LeirSpill) return { uten: true, feil: [] };
    const S0 = OppstartSpill.tilstand(), L = S0 && S0.leir, LS = LeirSpill.tilstand(); if (!L || !LS) return { uten: true, feil: [] };
    const blå = ENHETER.find(s => s.side === 'blå' && !s.karakter && levende(s)); if (!blå) return { uten: true, feil: [] };
    const tid0 = tid, test0 = AI.test, tempo0 = tempo, før = { x: blå.x, y: blå.y, sti: blå.sti, beskutt: blå.beskuttTid }, n0 = ENHETER.length, logg0 = loggLinjer.slice();
    const fi = nyttLag('Prøvelag (fred)', L.x + 300, L.y + 40, 'rød'); fi.ai = { hjem: [L.x + 9000, L.y] }; if (!ENHETER.includes(fi)) ENHETER.push(fi);
    const b = LS.bygg.find(q => q.hp > .5 && !q.arbeid && q.ferdig !== false), hp0 = b ? b.hp : null, bx = b && b.x, by = b && b.y;
    // (selvtesten i punkt 6 lar et beskutt fiendelag stå i leiren mens spillet går: det kan såre eller felle en av dine – mennene,
    // ammunisjonen og «beskutt»-merket i alle egne lag huskes og settes tilbake etterpå; funnet av hele mobilkontrollen 20. des)
    const egne0 = ENHETER.filter(s => s.side === 'blå' && s.menn).map(s => ({ s, menn: s.menn.map(m => Object.assign({}, m)), ammo: s.ammo, bes: s.beskuttTid }));
    const ild = (a, c) => KROKER.ild.reduce((p, f) => { let v = 1; try { v = f(a, c); } catch (e) { v = 1; } return p * (Number.isFinite(v) ? v : 1); }, 1);
    try {
      AI.test = true; tempo = 0; tid = 4 * 1440 + 300; blå.sti = null; blå.x = L.x + 20; blå.y = L.y; delete blå.beskuttTid; delete fi.beskuttTid;
      krev(AI.leirFred() && !AI.regionFred(), `klokka står ikke i fredstiden mot leiren (leirFred ${AI.leirFred()}, regionFred ${AI.regionFred()})`);
      // 1. ved leiren: ingen skyter først
      krev(ild(blå, fi) === 0, 'et eget lag ved leiren åpner ild mot et fredelig lag (' + ild(blå, fi) + ')');
      krev(ild(fi, blå) === 0, 'motstanderens lag åpner ild mot laget ditt i fredstiden (' + ild(fi, blå) + ')');
      // 2. er en av dem beskutt, slåss begge
      fi.beskuttTid = tid; krev(ild(blå, fi) > 0 && ild(fi, blå) > 0, 'beskutt lag: ilden er fortsatt sperret'); delete fi.beskuttTid;
      blå.beskuttTid = tid; krev(ild(blå, fi) > 0, 'eget lag som er beskutt, får ikke svare'); delete blå.beskuttTid;
      // 3. langt fra leiren slåss laget ditt som før (det er sendt ut)
      blå.x = L.x + (AI.FRED_VED_LEIR || 2500) + 400; fi.x = blå.x + 280; krev(ild(blå, fi) > 0, 'et eget lag langt fra leiren får ikke åpne ild'); blå.x = L.x + 20; fi.x = L.x + 300;
      // 4. røvere er ikke med i freden
      fi.raid = 99; krev(ild(blå, fi) > 0, 'laget ditt holder ilden mot røvere'); delete fi.raid;
      // 5. etter fredstiden (dag 12) gjelder ingenting av dette
      tid = 12 * 1440; krev(ild(blå, fi) > 0 && ild(fi, blå) > 0, 'ilden er sperret etter fredstiden'); tid = 4 * 1440 + 300;
      // 6. et fredelig lag inne i leiren skader ikke byggene; et beskutt lag gjør det (selvtest)
      if (b && typeof sim === 'function') { fi.x = bx + 10; fi.y = by + 10; fi.sti = null; for (let i = 0; i < 6; i++) sim(.5);
        krev(Math.abs(b.hp - hp0) < 1e-9, `et fredelig lag skadet et bygg i leiren (${hp0} -> ${b.hp})`); ut.fredelig = b.hp;
        fi.x = bx + 10; fi.y = by + 10; fi.sti = null; fi.beskuttTid = tid; for (let i = 0; i < 6; i++) { fi.beskuttTid = tid; sim(.5); }
        krev(b.hp < hp0 - 1e-6 || !LS.bygg.includes(b), 'selvtest: et beskutt lag inne i leiren skadet ikke bygget (' + b.hp + ')'); ut.beskutt = b.hp; }
    } catch (e) { ut.feil.push('unntak: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
    // tilbake
    { const i = ENHETER.indexOf(fi); if (i >= 0) ENHETER.splice(i, 1); } if (b && LS.bygg.includes(b)) b.hp = hp0;
    for (const q of egne0) { q.s.menn.forEach((m, i) => { const k = q.menn[i]; if (!k) return; for (const n of Object.keys(m)) if (!(n in k)) delete m[n]; Object.assign(m, k); });
      if (q.ammo === undefined) delete q.s.ammo; else q.s.ammo = q.ammo; if (q.bes === undefined) delete q.s.beskuttTid; else q.s.beskuttTid = q.bes; }
    blå.x = før.x; blå.y = før.y; blå.sti = før.sti; if (før.beskutt === undefined) delete blå.beskuttTid; else blå.beskuttTid = før.beskutt;
    tid = tid0; AI.test = test0; tempo = tempo0; loggLinjer.length = 0; loggLinjer.push(...logg0); if (window.LoggDemp && LoggDemp.nullstill) LoggDemp.nullstill(); skitten = true;
    ut.igjen = ENHETER.length - n0; return ut;
  });
  if (d.uten) return { ok: true, tekst: 'ikke prøvd (ingen leir eller ingen egne lag)' };
  return { ok: !d.feil.length && d.igjen === 0, tekst: d.feil.length ? d.feil.join('; ') : `ved leiren skyter ingen først, beskutte og utsendte lag slåss, røvere som før; fredelig lag i leiren: bygget ${d.fredelig}, beskutt: ${d.beskutt}` };
} };
