// VAKT ut13-fs-strid (flerspiller F1, 30. nov): de andre spillerne som spøkelser (spill/spillere.js). To falske spillere – én i krig,
// én i allianse – med lag nær din leir: bare krigsspilleren er fiende, egen kamprunde mot den sender skaden til eieren (påSkade) og
// skader ikke spøkelset, brukSkade skader eget lag og eget bygg (bare fra en i krig), Ravnsund skyter ikke på spøkelser, spøkelser
// lagres ikke (lagre og les inn igjen) og kan ikke få ordre, og fjern() rydder alt. Alt settes tilbake.
module.exports = {
  navn: 'ut13-fs-strid: de andre spillerne (spøkelser, fiendskap og skade)',
  kjør: async (pg) => pg.evaluate(async () => {
    const feil = [], data = {};
    const sjekk = (b, t) => { if (!b) feil.push(t); };
    if (!window.Spillere) return { ok: false, tekst: 'window.Spillere mangler', data };
    const O = OppstartSpill.tilstand(), L0 = O && O.leir; if (!L0) return { ok: false, tekst: 'ingen leir', data };
    const egne = ENHETER.filter(s => s.side === 'blå' && !s.karakter && Array.isArray(s.menn) && s.menn.some(m => m.hp >= 1));
    if (!egne.length) return { ok: false, tekst: 'ingen egne lag', data };
    // alt som kan endres, huskes
    const tempo0 = tempo, tid0 = tid, valgt0 = valgt, kopi = new Map();
    for (const s of ENHETER) kopi.set(s, { x: s.x, y: s.y, hp: s.menn.map(m => m.hp), leder: s.leder, ammo: s.ammo, sko: s.skyterPå, ut: s.slattUtMeldt, sti: s.sti, steg: s.steg, seg: s.seg, prog: s.prog, ti: s.timerIgjen, pl: s.planlegger, ret: s.retning, sett: s.sett, erf: s.menn.map(m => m.erf) });
    const lagret0 = localStorage.getItem(LagringSpill.NØKKEL), SK0 = SKUDD.length;
    const sendt = [], av = Spillere.påSkade(m => sendt.push(m));
    const LS = window.LeirSpill && LeirSpill.tilstand(), testBygg = { id: 987654, type: 'brakke', x: L0.x + 30, y: L0.y + 30, ret: 0, nivå: 1, hp: 1, igjen: 0 };
    let rød0 = null;
    try {
      tempo = 0;
      const a = egne[0], rundt = (dx, dy) => ({ x: Math.round(a.x + dx), y: Math.round(a.y + dy) });
      Spillere.sett('vk', { navn: 'Ola', selskap: 'Nordfjell AS', farge: '#c0503a', på: true, forhold: 'krig' },
        { lag: [{ nid: 'vk-1', navn: '1. lag', ...rundt(25, 0), mål: null, menn: 12, hp: 12 }], kjøretøy: [{ nid: 'vk-k', type: 'lastebil', ...rundt(60, 0), mål: null }],
          leir: { x: L0.x + 2600, y: L0.y, bygg: [{ id: 1, type: 'brakke', x: L0.x + 2600, y: L0.y, ret: 0, nivå: 1, hp: 1 }] } });
      Spillere.sett('va', { navn: 'Per', selskap: 'Vestvakt', farge: '#4aa070', på: true, forhold: 'allianse' },
        { lag: [{ nid: 'va-1', navn: 'Vaktlaget', ...rundt(-25, 0), mål: null, menn: 12, hp: 12 }], kjøretøy: [], leir: null });
      const gk = ENHETER.find(s => s.spøkelse && s.spiller === 'vk'), ga = ENHETER.find(s => s.spøkelse && s.spiller === 'va');
      sjekk(gk && ga && gk.side === 'sp:vk' && gk.nid === 'vk-1', 'sett() lager spøkelseslag i ENHETER med side sp:id og eierens nid');
      sjekk(Spillere.alle().length === 2, 'alle() gir to spillere');
      // fiendskap
      sjekk(Spillere.fiende(a, gk) && !Spillere.fiende(a, ga), 'bare krigsspilleren er fiende');
      sjekk(!Spillere.fiende(PATRULJELAG, gk) && !Spillere.fiende('grønn', gk), 'Ravnsund/Mosevakt er ikke fiender av spøkelsene');
      sjekk(Spillere.fiende('blå', 'rød'), 'blå mot rød er fiender som før');
      sjekk(synlig(ga), 'en alliert ses gjennom tåka');
      sjekk(sidefarge('sp:vk', 'lys') === '#c0503a' && /^#/.test(sidefarge('sp:vk', 'farge')), 'sidefarge gir spillerens farge');
      sjekk(!levende(gk) && levendeAlle(gk), 'spøkelser telles ikke som levende i de lokale reglene');
      // egen kamprunde: treff på krigsspilleren går til påSkade, spøkelset tar ingen skade, den allierte skytes ikke på
      for (let i = 0; i < 12 && !sendt.some(m => m.til === 'vk'); i++) kamprunde();
      const tilK = sendt.filter(m => m.til === 'vk'), tilA = sendt.filter(m => m.til === 'va');
      data.påSkade = tilK.slice(0, 2);
      sjekk(tilK.length > 0 && tilK.every(m => m.mål && m.mål.lag === 'vk-1' && m.treff >= 1 && m.treff <= 20 && m.fra != null), 'egen kamprunde mot krigsspilleren kaller påSkade({ til, mål: { lag }, treff, fra })');
      sjekk(!tilA.length, 'ingen skade sendes til den allierte');
      sjekk(gk.menn.every(m => m.hp === 1), 'spøkelset tar ingen skade lokalt');
      sjekk(!ga.skyterPå || !ga.skyterPå.size, 'spøkelser skyter ikke hos deg');
      sjekk(!egne.some(s => s.skyterPå && s.skyterPå.has(ga)), 'egne lag skyter ikke på den allierte');
      // Ravnsund ved spøkelset: ingen ild mot det
      const fi = PATRULJELAG; rød0 = true;
      if (fi) { fi.x = gk.x + 40; fi.y = gk.y + 15; for (let i = 0; i < 4; i++) kamprunde();
        sjekk(!(fi.skyterPå && (fi.skyterPå.has(gk) || fi.skyterPå.has(ga))), 'Ravnsund skyter ikke på spøkelser');
        sjekk(gk.menn.every(m => m.hp === 1) && ga.menn.every(m => m.hp === 1), 'spøkelsene er hele etter Ravnsunds runde');
        sjekk(!(window.AI && AI.hvile) || (AI.hvile('rød', 'sp:vk') && AI.hvile('blå', 'sp:va') && !AI.hvile('blå', 'sp:vk')), 'AI.hvile: lokale fiender og fred/allianse gir ingen ild, krig gir ild'); }
      // brukSkade: eget lag og eget bygg
      const b = egne[egne.length - 1], nid = KOMMANDO.nid(b), før = b.menn.reduce((n, m) => n + m.hp, 0);
      sjekk(!Spillere.brukSkade({ til: 'meg', mål: { lag: nid }, treff: 4, fra: 'va-1', av: 'va' }) && b.menn.reduce((n, m) => n + m.hp, 0) === før, 'brukSkade fra en alliert gjør ingenting');
      // tjenerens form: fra = avsenderens spiller-id, fraLag = skytterens lag
      sjekk(Spillere.brukSkade({ til: 'meg', mål: { lag: nid }, treff: 4, fra: 'vk', fraLag: 'vk-1' }) && b.menn.reduce((n, m) => n + m.hp, 0) < før, 'brukSkade gir eget lag treff');
      sjekk(!Spillere.brukSkade({ til: 'meg', mål: { lag: nid }, treff: 4, fra: 'va', fraLag: 'va-1' }), 'brukSkade fra en alliert (tjenerens form) gjør ingenting');
      if (LS) { LS.bygg.push(testBygg); Spillere.brukSkade({ til: 'meg', mål: { bygg: testBygg.id }, treff: 5, fra: 'vk-1', av: 'vk' });
        sjekk(testBygg.hp < 1 && testBygg.hp > 0, 'brukSkade skader eget bygg (Leir.skade)'); }
      // artilleri / herjing mot krigsspillerens leir sender skade på bygget
      const n0 = sendt.length; Spillere.nedslag(L0.x + 2600, L0.y, 6, a);
      sjekk(sendt.slice(n0).some(m => m.til === 'vk' && m.mål.bygg === 1), 'nedslag ved krigsspillerens leir sender skade på bygget');
      // ordre: ingen
      await ordre(gk, gk.x + 500, gk.y, true);
      sjekk(!gk.sti && !gk.planlegger, 'ordre() flytter ikke et spøkelse');
      sjekk(KROKER.kanOrdre.some(f => f(gk) === false), 'KROKER.kanOrdre nekter spøkelser');
      const r = KOMMANDO({ type: 'stopp', lag: 'vk-1', stille: true }); sjekk(!r || !r.ok, 'kommandolaget finner ikke spøkelset');
      // gliding: ny posisjon -> laget glir dit
      const x0 = gk.x; Spillere.sett('vk', { navn: 'Ola', selskap: 'Nordfjell AS', farge: '#c0503a', på: true, forhold: 'krig' },
        { lag: [{ nid: 'vk-1', navn: '1. lag', x: Math.round(x0 + 80), y: Math.round(gk.y), mål: null, menn: 11, hp: 10 }], kjøretøy: [], leir: null });
      await new Promise(r => setTimeout(r, 900));
      sjekk(Math.abs(gk.x - (Math.round(x0 + 80))) < 1 && gk.menn.length === 11, 'laget glir til ny plass, mennene følger utsnittet');
      sjekk(ENHETER.filter(s => s.spiller === 'vk').length === 1, 'et nytt utsnitt lager ikke dobbelt');
      // borte = grått og ikke fiende
      Spillere.sett('vk', { navn: 'Ola', selskap: 'Nordfjell AS', farge: '#c0503a', på: false, forhold: 'krig' }, null);
      sjekk(sidefarge('sp:vk', 'lys') === Spillere.REGLER.borte && !Spillere.fiende('blå', gk) && /borte/.test(gk.navn), 'borte: grått, merket «borte» og vernet');
      // lagring: lagre og les inn igjen – ingen spøkelser i lagringen, ingen dobbel
      LagringSpill.lagre(); const t = localStorage.getItem(LagringSpill.NØKKEL) || '';
      sjekk(t.length > 0 && !/sp:v[ka]|Vaktlaget \(Per\)|"vk-1"/.test(t), 'spøkelser lagres ikke');
      const nE = ENHETER.length; try { LagringSpill.les(); } catch (e) { feil.push('les: ' + e.message); }
      sjekk(ENHETER.length === nE && ENHETER.filter(s => s.spøkelse).length === 2, 'les inn igjen: like mange lag, spøkelsene står');
      // utsnitt
      const u = Spillere.utsnitt(); data.utsnitt = { lag: u.lag.length, kj: u.kjøretøy.length, bygg: u.leir ? u.leir.bygg.length : null, byte: JSON.stringify(u).length };
      if (window.Flerspiller && Flerspiller.sjekkUtsnitt) { const s = Flerspiller.sjekkUtsnitt(u); sjekk(s.ok, 'tjenerens sjekkUtsnitt godtar utsnittet (' + (s.feil || '') + ')'); }
      // mange treff deles i meldinger på høyst 20
      { Spillere.sett('vk', { navn: 'Ola', selskap: 'Nordfjell AS', farge: '#c0503a', på: true, forhold: 'krig' }, null);
        const n1 = sendt.length; Spillere.treffBygg(a, 'vk', 1, 45); const d = sendt.slice(n1); sjekk(d.length === 3 && d.every(m => m.treff <= 20) && d.reduce((n, m) => n + m.treff, 0) === 45, '45 treff blir tre meldinger på høyst 20'); }
      sjekk(u.lag.length >= egne.length && !u.lag.some(q => /\((Ola|Per)\)/.test(q.navn)) && u.leir && Number.isInteger(u.leir.x), 'utsnitt(): egne lag og leiren, uten spøkelser');
      // billig: sett() med 12 lag, 4 kjøretøy og 40 bygg, 200 ganger
      { const u12 = { lag: Array.from({ length: 12 }, (_, i) => ({ nid: 'vk-' + i, navn: i + '. lag', x: Math.round(L0.x + 3000 + i * 30), y: Math.round(L0.y), mål: null, menn: 12, hp: 12 })),
          kjøretøy: Array.from({ length: 4 }, (_, i) => ({ nid: 'k' + i, type: 'lastebil', x: Math.round(L0.x + 3000 + i * 20), y: Math.round(L0.y + 50), mål: null })),
          leir: { x: L0.x + 3500, y: L0.y, bygg: Array.from({ length: 40 }, (_, i) => ({ id: i, type: 'brakke', x: L0.x + 3500 + (i % 8) * 20, y: L0.y + Math.floor(i / 8) * 20, ret: 0, nivå: 1, hp: 1 })) } };
        const t0 = performance.now(); for (let i = 0; i < 200; i++) { u12.lag[0].x += 1; Spillere.sett('vk', { navn: 'Ola', selskap: 'Nordfjell AS', farge: '#c0503a', på: true, forhold: 'krig' }, u12); }
        data.msPerSett = Math.round((performance.now() - t0) / 200 * 1000) / 1000; sjekk(data.msPerSett < 2, 'sett() er billig (' + data.msPerSett + ' ms per kall)');
        sjekk(ENHETER.filter(s => s.spiller === 'vk').length === 12, 'tolv spøkelseslag etter 200 kall'); }
      // fjern
      Spillere.fjern('vk'); Spillere.fjern('va');
      sjekk(!ENHETER.some(s => s.spøkelse) && Spillere.alle().length === 0, 'fjern() rydder alt');
    } catch (e) { feil.push('unntak: ' + e.message); }
    finally {
      av(); Spillere.fjern('vk'); Spillere.fjern('va');
      for (const [s, k] of kopi) { if (!ENHETER.includes(s)) continue; s.x = k.x; s.y = k.y; k.hp.forEach((v, i) => { if (s.menn[i]) s.menn[i].hp = v; }); s.leder = k.leder; s.ammo = k.ammo; s.skyterPå = k.sko; s.slattUtMeldt = k.ut; s.sti = k.sti; s.steg = k.steg; s.seg = k.seg; s.prog = k.prog; s.timerIgjen = k.ti; s.planlegger = k.pl; s.retning = k.ret; s.sett = k.sett; k.erf.forEach((v, i) => { if (s.menn[i]) s.menn[i].erf = v; }); }
      if (LS) LS.bygg = LS.bygg.filter(q => q !== testBygg);
      SKUDD.length = Math.min(SKUDD.length, SK0);
      if (lagret0 === null) localStorage.removeItem(LagringSpill.NØKKEL); else localStorage.setItem(LagringSpill.NØKKEL, lagret0);
      tempo = tempo0; tid = tid0; valgt = valgt0; skitten = true;
    }
    return { ok: !feil.length, tekst: feil.length ? feil.join(' | ') : 'spøkelser, fiendskap, påSkade, brukSkade, Ravnsund, lagring, ordre og fjern virker', data };
  })
};
