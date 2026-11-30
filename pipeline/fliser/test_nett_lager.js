// Test av lagringsplassen per verden (site/dovre-fliser/spill/nett-lager.js). Kjør: node pipeline/fliser/test_nett_lager.js
const L = require('../../site/dovre-fliser/spill/nett-lager.js');
let feil = 0; const sjekk = (ok, t) => { if (!ok) { feil++; console.log('FEIL: ' + t); } };
const innst = new Set(['grafikk', 'lyd', 'kompass']);
sjekk(L.skalLedes('riksbrudd-k1', innst), 'spillet ledes');
sjekk(L.skalLedes('riksbrudd-k2', innst) && L.skalLedes('riksbrudd-verden', innst) && L.skalLedes('riksbrudd-folk-x', innst), 'andre spillnøkler ledes');
sjekk(!L.skalLedes('riksbrudd-nett', innst), 'riksbrudd-nett ledes ikke');
sjekk(!L.skalLedes('riksbrudd-nett@norge', innst), 'riksbrudd-nett med ending ledes ikke');
sjekk(!L.skalLedes('riksbrudd-grafikk', innst) && !L.skalLedes('riksbrudd-lyd', innst), 'innstillingene følger ikke verden');
sjekk(!L.skalLedes('riksbrudd-versjon', innst) && !L.skalLedes('riksbrudd-sider', innst) && !L.skalLedes('riksbrudd-plass-a1', innst) && !L.skalLedes('riksbrudd-stor-hus', innst), 'lagringens egne merker ledes ikke');
sjekk(!L.skalLedes('annet', innst) && !L.skalLedes('riksbrudd@ABC123/riksbrudd-k1', innst), 'andre nøkler og ledede nøkler røres ikke');
sjekk(L.nøkkel('riksbrudd-k1', 'ABC123') === 'riksbrudd@ABC123/riksbrudd-k1', 'nøkkelen: ' + L.nøkkel('riksbrudd-k1', 'ABC123'));
sjekk(L.navnI('riksbrudd@ABC123/riksbrudd-k2', 'ABC123') === 'riksbrudd-k2' && L.navnI('riksbrudd@ZZZ999/riksbrudd-k2', 'ABC123') === null && L.navnI('riksbrudd-k2', 'ABC123') === null, 'navnI');
sjekk(L.aktivFra(JSON.stringify({ eget: { aktiv: 'abc123' } })) === 'ABC123', 'aktiv verden leses (store bokstaver)');
sjekk(L.aktivFra(JSON.stringify({ eget: { aktiv: null } })) === null && L.aktivFra('{}') === null && L.aktivFra('ikke json') === null && L.aktivFra(null) === null, 'uten aktiv verden');
sjekk(L.rensKode('a-b') === null && L.rensKode('KODE12') === 'KODE12', 'rensKode');
console.log(feil ? feil + ' feil' : 'test_nett_lager: alt i orden'); process.exit(feil ? 1 : 0);
