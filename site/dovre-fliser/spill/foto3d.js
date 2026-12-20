'use strict';
// FOTOREALISTISK BILDE I 3D (20. des, brukeren: «Jeg ønsker at alt skal se fotorealistisk ut»). Første pakke – det som virker på alt samtidig:
//  1. RIKTIG LYS: fargene på alt som er lyssatt (Lambert, Phong, Standard) regnes om til lineært lys før lyssettingen og tilbake etterpå
//     (gamma 2,2), med filmisk tonekurve (ACES) og eksponering. Før ble lyset ganget inn i skjermfargene – det gir det flate, «tegnede»
//     bildet. Sola er nå flere ganger sterkere enn himmellyset (som ute en klar dag), så solsider blir lyse og skygger tydelige og blålige.
//  2. KONTAKTSKYGGER (spill/filtre.js, STD_AO): mørkere i kroker – der vegg møter bakke, mellom hus og under trær.
//  3. FOTOTEKSTURER PÅ BAKKEN (spill/lys3d.js atlas): gress, lyng, grus og berg fra ekte bilder (Poly Haven, CC0) i stedet for tegnede mønstre.
// Alt henger på «Fotorealistisk» i ☰ → Bilde og lyd (localStorage «riksbrudd-foto»), og gjelder bare når «Lys og skygger» er på
// (KVAL.fx – Høy og Middels grafikk). I testene (navigator.webdriver) er det av til Foto3d.sett(true).
// index.html kaller Foto3d.init(R3) i init3d – før noe materiale er laget (skyggeleggerne i three.js endres). Slås det av, er uFoto.x = 0
// og bildet er nøyaktig som før. Tallene er Claudes forslag. VAKT: GLSL tåler bare ASCII.
(function () {
  const REGLER = {
    // så mye sterkere sola og så mye svakere himmellyset er om dagen (om natta som før), og eksponeringen dag / natt
    sol: 2.4, himmel: .95, eksponering: .8, eksponeringNatt: .5,
    // himmellyset er blåere om dagen (skyggene får farge av himmelen)
    blå: [.9, .97, 1.08],
    gamma: 2.2,
    // kontaktskyggene (spill/filtre.js STD_AO): styrken og minste radius i meter (lenger unna vokser radien med avstanden)
    kontakt: .6, kontaktRadius: 1.1,
    // etterbehandlingens fargesetting (filtre.js) når dette er på: tonekurven gir kontrasten, så S-kurven og metningen dempes
    kontrast: .04, metning: .98,
  };
  // delt av alle materialene: (på 0/1, eksponering, –, –)
  const U = new Float32Array([0, REGLER.eksponering, 0, 0]);
  let ønsket = !navigator.webdriver; try { if (localStorage.getItem('riksbrudd-foto') === 'av') ønsket = false; } catch (e) { /* privat vindu */ }
  const F = { REGLER, U, koblet: false, S: {} };
  window.Foto3d = F;
  // er det på nå? (valget, og at «Lys og skygger» er på på dette grafikknivået)
  F.på = () => !!(ønsket && F.koblet && window.KVAL && KVAL.fx && KVAL.fx.etter);
  F.valgt = () => ønsket;

  // ---------- three.js sine skyggeleggere ----------
  const DEKL = 'uniform vec4 uFoto;\nvec3 fotoAces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }\n';
  const INN = '\n\tif (uFoto.x > 0.5) diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(' + REGLER.gamma.toFixed(1) + '));\n';
  const UT = '\tif (uFoto.x > 0.5) gl_FragColor.rgb = pow(fotoAces(max(gl_FragColor.rgb, vec3(0.0)) * uFoto.y), vec3(' + (1 / REGLER.gamma).toFixed(4) + '));\n';
  F.init = R => {
    if (F.koblet || typeof THREE === 'undefined') return;
    for (const navn of ['lambert', 'phong', 'standard', 'physical', 'toon']) { const lib = THREE.ShaderLib[navn]; if (!lib || lib.fragmentShader.indexOf('uFoto') >= 0) continue;
      if (lib.fragmentShader.indexOf('#include <color_fragment>') < 0 || lib.fragmentShader.indexOf('#include <tonemapping_fragment>') < 0) continue;
      lib.fragmentShader = DEKL + lib.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>' + INN).replace('#include <tonemapping_fragment>', UT + '\t#include <tonemapping_fragment>');
      lib.uniforms.uFoto = { value: U }; }
    F.koblet = true;
  };

  // ---------- lyset ----------
  // Sola og himmellyset settes av lys3d (index.html) og månen av natt3d.js. Her ganges de opp/ned hver ramme: verdien de andre satte
  // huskes (base), og vår egen verdi kjennes igjen neste ramme – så rekkefølgen på modulene spiller ingen rolle.
  const S = F.S;
  function juster(l, k, n) { if (!l) return; if (l.intensity !== S[n + 'Satt']) S[n] = l.intensity; const v = S[n] * k; l.intensity = v; S[n + 'Satt'] = v; }
  function tilbake(l, n) { if (l && S[n] !== undefined && l.intensity === S[n + 'Satt']) l.intensity = S[n]; delete S[n]; delete S[n + 'Satt']; }
  // (kroken bilde3d kalles rett før bildet tegnes – etter alle ramme3d-krokene, så f.eks. bygene i luft3d.js, som setter solstyrken
  // hver ramme, har gjort sitt. Skriptet lastes før filtre.js, så denne kroken kommer først; den svarer false = «har ikke tegnet».)
  KROKER.bilde3d.push(R => { lys(R); return false; });
  function lys(R) {
    const på = F.på(); U[0] = på ? 1 : 0;
    // bakkens fototeksturer følger med når det slås på eller av (også når «Lys og skygger» eller grafikknivået endres)
    if (på !== S.atlas) { S.atlas = på; if (window.Lys3d && Lys3d.nyttAtlas) Lys3d.nyttAtlas(); }
    if (!på) { if (S.var) { tilbake(R.sol, 'sol'); tilbake(R.himmelLys, 'him'); if (S.farge && R.himmelLys) R.himmelLys.color.fromArray(S.farge); S.var = false; S.farge = null; R.lysTid = null; } return; }
    const m = window.NATT && NATT.mørke != null ? Math.max(0, Math.min(1, NATT.mørke)) : 0, dag = 1 - m;
    juster(R.sol, 1 + (REGLER.sol - 1) * dag, 'sol'); juster(R.himmelLys, 1 + (REGLER.himmel - 1) * dag, 'him');
    // blåere himmellys om dagen: fargen lys3d satte huskes og ganges (kjennes igjen på samme måte)
    if (R.himmelLys) { const c = R.himmelLys.color, n = c.r + '|' + c.g + '|' + c.b; if (n !== S.fargeSatt) S.farge = [c.r, c.g, c.b];
      const b = REGLER.blå; c.setRGB(S.farge[0] * (1 + (b[0] - 1) * dag), S.farge[1] * (1 + (b[1] - 1) * dag), S.farge[2] * (1 + (b[2] - 1) * dag)); S.fargeSatt = c.r + '|' + c.g + '|' + c.b; }
    U[1] = REGLER.eksponeringNatt + (REGLER.eksponering - REGLER.eksponeringNatt) * dag; S.var = true;
  }

  // ---------- valget i menyen ----------
  const knapp = document.createElement('button'); knapp.id = 'vis-foto';
  const settKnapp = () => { knapp.textContent = 'Fotorealistisk: ' + (ønsket ? 'på' : 'av'); knapp.classList.toggle('av', !ønsket);
    knapp.title = 'Riktigere lys (sterk sol, blå skygger, filmisk tonekurve), kontaktskygger og fototeksturer på bakken. Gjelder når «Lys og skygger» er på. Slå av hvis bildet går tregt.'; };
  // Slår det på eller av. lagre = false: husk ikke valget (testene).
  F.sett = (på, lagre) => { på = !!på; if (på === ønsket) return på; ønsket = på; settKnapp(); if (window.KVAL) KVAL.v = (KVAL.v || 0) + 1;
    if (lagre !== false) try { localStorage.setItem('riksbrudd-foto', på ? 'på' : 'av'); } catch (e) { /* privat vindu */ }
    if (typeof R3 !== 'undefined' && R3) { R3.lysTid = null; if (window.Lys3d && Lys3d.nyttAtlas) Lys3d.nyttAtlas(); if (typeof byttBakke === 'function') byttBakke(true); }
    return på; };
  knapp.onclick = () => { F.sett(!ønsket); if (typeof logg === 'function') logg('Fotorealistisk bilde: ' + (ønsket ? 'på' : 'av') + '.'); };
  settKnapp(); const lm = document.getElementById('lagmeny'); if (lm) lm.appendChild(knapp);
})();
