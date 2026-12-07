// Ledig plass til et prøvehus i 3D (7. des). Vaktene la prøvehuset på en fast plass i utsnittet (f.eks. 40, 60). Da 3D sto på gjennom
// hele kontrollen (krig-r2 slår den på igjen), hadde utsnittet flyttet seg 30 m, og prøvehuset havnet oppå et av leirens bygg: knappen
// sa «Åpne baderomsskapet» i stedet for kjøleskapet, og interiøret ble ulikt. PrøveSted(R, x0, y0, w, h) gir den ønskede plassen når
// den er ledig, ellers den nærmeste ledige (ingen hus, leirbygg eller andre prøvehus innen 12 m): [x, y, flyttet].
// Bruk i en vakt: await pg.evaluate(require('../provehus.js')); og så i siden: const [x0, y0] = PrøveSted(R3, 40, 60, 10, 8);
module.exports = () => {
  window.PrøveSted = (R, x0, y0, w, h, marg = 12) => {
    const u = R && R.ut, hus = new Set();
    if (R && R.hindre) for (const liste of R.hindre.values()) for (const o of liste) if (o && o.P) hus.add(o.P);
    if (u && u.hus && Array.isArray(u.hus.omriss)) for (const P of u.hus.omriss) hus.add(P);
    if (window.Interior3d && Interior3d.aktivP) for (const P of Interior3d.aktivP()) hus.add(P);
    const bokser = [];
    for (const P of hus) { if (!P || !P.length) continue; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const p of P) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } if (Number.isFinite(a + b + c + d)) bokser.push([a, b, c, d]); }
    const ledig = (x, y) => !bokser.some(B => x - marg < B[2] && x + w + marg > B[0] && y - marg < B[3] && y + h + marg > B[1]);
    if (ledig(x0, y0)) return [x0, y0, false];
    const S = u && u.S ? u.S : 1000;
    for (let r = 30; r <= 900; r += 30) for (let i = 0; i < 16; i++) { const v = i * Math.PI / 8, x = Math.round(x0 + Math.cos(v) * r), y = Math.round(y0 + Math.sin(v) * r);
      if (Math.abs(x) > S - 120 || Math.abs(y) > S - 120) continue; if (ledig(x, y)) return [x, y, true]; }
    return [x0, y0, false];
  };
};
