/* Riksbrudd – LAGRINGSPLASS PER VERDEN (flerspiller F1, ut13-fs-nett, 30. nov – docs/plan-flerspiller.md kapittel 9.1).
 * I en felles verden med eget selskap har hver spiller sitt eget spill (leir, folk, kasse …) – men det skal ikke blandes med spillet
 * hans alene eller med andre verdener. Mens denne nettleseren er i verden KODE, ledes alle nøklene «riksbrudd-…» som modulene bruker
 * (unntatt «riksbrudd-nett», innstillingene og lagringens egne merker) til «riksbrudd@KODE/riksbrudd-…». Modulene merker ingenting.
 * Hvilken verden denne siden er i, står i «riksbrudd-nett».eget.aktiv (settes av spill/nett-selskap.js, og siden lastes på nytt –
 * da leser alle modulene fra verdens plass fra starten av). Lastes rett etter spill/lagringsside.js og spill/omgjoringer.js.
 * Reglene øverst er uten DOM (Node: require('./nett-lager'); nettleser: globalThis.NettLager) – test_nett_lager.js.
 */
(function (rot) {
  'use strict';
  // ---------- reglene ----------
  const NETT = 'riksbrudd-nett';
  const rensKode = k => { const s = String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length >= 4 && s.length <= 12 ? s : null; };
  // Innstillinger for spilleren (grafikk, lyd, kompass …) følger ikke verdenen; heller ikke lagringens egne merker
  const EGNE = /^riksbrudd-(nett|sider|versjon|ovl|lastet|plass-[\w-]+|stor-[\w-]+)$/;
  function skalLedes(navn, innstillinger) {
    if (typeof navn !== 'string' || !/^riksbrudd-/.test(navn) || EGNE.test(navn)) return false;
    if (/^riksbrudd-nett@/.test(navn)) return false;
    if (innstillinger && innstillinger.has && innstillinger.has(navn.slice(10))) return false;
    return true;
  }
  const nøkkel = (navn, kode) => 'riksbrudd@' + kode + '/' + navn;
  // en nøkkel fra localStorage.key(): hører den til verden kode? -> navnet modulene bruker, ellers null
  function navnI(rå, kode) { const p = 'riksbrudd@' + kode + '/'; return typeof rå === 'string' && rå.indexOf(p) === 0 ? rå.slice(p.length) : null; }
  // aktiv verden fra innholdet i «riksbrudd-nett»
  function aktivFra(tekst) { try { const o = JSON.parse(tekst || '{}'); return o && o.eget ? rensKode(o.eget.aktiv) : null; } catch (e) { return null; } }
  const api = { NETT, EGNE, rensKode, skalLedes, nøkkel, navnI, aktivFra, kode: null };
  rot.NettLager = api;
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (typeof window === 'undefined' || typeof Storage === 'undefined') return;

  // ---------- på siden ----------
  let L = null; try { L = window.localStorage; } catch (e) { L = null; }
  if (!L) return;
  const innst = () => (rot.LagringSide && LagringSide.INNSTILLINGER) || null;
  const led = k => (api.kode && skalLedes(String(k), innst()) ? nøkkel(String(k), api.kode) : k);
  // Storage.prototype er alt pakket inn av lagringsside.js (endingen for siden, databasen, låsen): vi legger navnet om først og gir det videre.
  // Er lagringen sperret, har lagringsside.js gitt siden et vanlig objekt i stedet – da pakkes det objektet.
  const mål = L instanceof Storage ? Storage.prototype : L;
  const g0 = mål.getItem, s0 = mål.setItem, d0 = mål.removeItem;
  const vår = st => st === L;
  mål.getItem = function (k, ...r) { return g0.call(this, vår(this) ? led(k) : k, ...r); };
  mål.setItem = function (k, v, ...r) { return s0.call(this, vår(this) ? led(k) : k, v, ...r); };
  mål.removeItem = function (k, ...r) { return d0.call(this, vår(this) ? led(k) : k, ...r); };
  // sett(kode): bytt plass straks (vakten og testene; spillet laster siden på nytt i stedet, så alle modulene leser på nytt)
  api.sett = k => { api.kode = k ? rensKode(k) : null; return api.kode; };
  // nøklene som ligger i verden kode (navnene modulene bruker)
  api.nøkler = (kode = api.kode) => { const ut = []; if (!kode) return ut; try { for (let i = 0; i < L.length; i++) { const n = navnI(L.key(i), kode); if (n) ut.push(n); } } catch (e) { /* ok */ } return ut; };
  // har verden et spill her fra før (en ferdig leir)?
  api.harSpill = (kode = api.kode) => { try { const t = g0.call(L, nøkkel('riksbrudd-k1', kode)); const S = JSON.parse(t || 'null'); return !!(S && S.ferdig && S.leir); } catch (e) { return false; } };
  // les «riksbrudd-nett» (aldri ledet) og finn verden denne siden er i
  try { api.sett(aktivFra(g0.call(L, NETT))); } catch (e) { api.kode = null; }
  if (api.kode) document.documentElement.classList.add('iverden');
})(typeof globalThis !== 'undefined' ? globalThis : this);
