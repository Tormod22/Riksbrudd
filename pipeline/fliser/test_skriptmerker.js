// Alle spillskriptene i index.html skal ha versjonsmerke i adressen (?v=<hash>): pipeline/fliser/versjon.py oppdaterer bare tagger som
// alt har «?v=», så en ny tagg uten merke blir aldri stemplet – og nettleseren kan bruke en gammel kopi (20. des: seks nye 3D-skript sto
// uten).  node pipeline/fliser/test_skriptmerker.js
const fs = require('fs'), s = fs.readFileSync(__dirname + '/../../site/dovre-fliser/index.html', 'utf8');
const alle = [...s.matchAll(/<script src="(\/dovre-fliser\/spill\/[^"]+)"/g)].map(m => m[1]), uten = alle.filter(a => !/\.js\?v=[0-9a-f]{6,}$/.test(a));
if (alle.length < 100) { console.log('FEIL fant bare ' + alle.length + ' spillskript i index.html'); process.exit(1); }
if (uten.length) { console.log('FEIL skript uten versjonsmerke (skriv «?v=0» i taggen og kjør versjon.py): ' + uten.join(', ')); process.exit(1); }
console.log(`ok – ${alle.length} spillskript har versjonsmerke`);
