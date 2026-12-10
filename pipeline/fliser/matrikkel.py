#!/usr/bin/env python3
"""Matrikkelens bygningspunkt for hele landet (Kartverket, CC BY 4.0) -> én liten fil matrikkel.npz.

Hvorfor: WFS-en (wfs.matrikkelen-bygningspunkt) som 03_veg_bygg.py og blokk.py brukte, svarer ikke lenger (des. 2026).
Geonorge leverer i stedet hele landet som én GML-fil (ca. 600 MB zip, 7,7 GB GML, ca. 4,3 mill. bygg).

    python3 matrikkel.py ut/matrikkel.npz            # bestiller og laster ned selv
    python3 matrikkel.py ut/matrikkel.npz fil.zip    # bruker en zip du alt har

Fila: x, y (float32, EPSG:25833), t (uint16 bygningstype, NS 3457 / SSB KLASS 31), f (uint8: 1 = SEFRAK-minne,
2 = kulturminne), bare bygg som står (ikke IG/RA/GR/BR/BF – bare tillatelse, revet, brent eller flyttet).
Lesing: last() gir dict med arrayene, sortert etter x (så et utsnitt finnes med searchsorted).
"""
import io, json, os, re, sys, time, urllib.request, zipfile
import numpy as np

UUID = '24d7e9d1-87f6-45a0-b38e-3447f8d7f9a1'
IKKE_BYGD = {'IG', 'RA', 'GR', 'BR', 'BF'}
STATUS = re.compile(rb'<app:bygningsstatus>(\w+)')
SEF = re.compile(rb'<app:harSefrakminne>(\w+)')
KULT = re.compile(rb'<app:harKulturminne>(\w+)')
POS = re.compile(rb'<gml:pos>(-?[\d.]+) (-?[\d.]+)')
TYPE = re.compile(rb'<app:bygningstype>(\d+)')


def bestill():
    body = json.dumps({'orderLines': [{'metadataUuid': UUID, 'areas': [{'code': '0000', 'type': 'landsdekkende', 'name': 'Hele landet'}],
                                       'projections': [{'code': '25833'}], 'formats': [{'name': 'GML'}]}]}).encode()
    for forsøk in range(5):
        try:
            r = urllib.request.Request('https://nedlasting.geonorge.no/api/order', body, {'Content-Type': 'application/json'})
            d = json.load(urllib.request.urlopen(r, timeout=120))
            f = d['files'][0]
            if f.get('status') == 'ReadyForDownload': return f['downloadUrl']
            print('venter på bestillingen', f.get('status'), flush=True)
        except Exception as e:
            print('bestilling feilet', e, flush=True)
        time.sleep(20 * (forsøk + 1))
    raise SystemExit('fikk ikke bestilt matrikkelen')


def les(strøm):
    xs, ys, ts, fs = [], [], [], []
    rest = b''; n = 0; hoppet = 0
    while True:
        bit = strøm.read(1 << 24)
        if not bit and not rest: break
        data = rest + bit
        slutt = data.rfind(b'</app:Bygning>')
        if slutt < 0:
            if not bit: break
            rest = data; continue
        slutt += len(b'</app:Bygning>')
        for b in data[:slutt].split(b'</app:Bygning>'):
            t = TYPE.search(b); p = POS.search(b)
            if not t or not p: continue
            st = STATUS.search(b)
            if st and st.group(1).decode() in IKKE_BYGD: hoppet += 1; continue
            x, y = float(p.group(1)), float(p.group(2))
            if x > 2e6: x, y = y, x
            f = 0
            m = SEF.search(b)
            if m and m.group(1) == b'true': f |= 1
            m = KULT.search(b)
            if m and m.group(1) == b'true': f |= 2
            xs.append(x); ys.append(y); ts.append(int(t.group(1))); fs.append(f); n += 1
        rest = data[slutt:]
        if not bit: break
        if n and n % 500000 < 4000: print('lest', n, flush=True)
    print('bygg', n, 'hoppet over (ikke bygd/revet)', hoppet, flush=True)
    return np.array(xs, np.float32), np.array(ys, np.float32), np.array(ts, np.uint16), np.array(fs, np.uint8)


def lag(ut, zipsti=None):
    os.makedirs(os.path.dirname(ut) or '.', exist_ok=True)
    if not zipsti:
        url = bestill(); zipsti = ut + '.zip'
        print('laster ned', url, flush=True)
        for forsøk in range(4):
            try: urllib.request.urlretrieve(url, zipsti); break
            except Exception as e: print('nedlasting feilet', e, flush=True); time.sleep(30)
        else: raise SystemExit('fikk ikke lastet ned matrikkelen')
    z = zipfile.ZipFile(zipsti)
    navn = [n for n in z.namelist() if n.lower().endswith('.gml')][0]
    with z.open(navn) as s: x, y, t, f = les(s)
    if len(x) < 1000000: raise SystemExit(f'for få bygg i matrikkelen ({len(x)}) – noe er galt med fila')
    o = np.argsort(x, kind='stable')
    np.savez_compressed(ut, x=x[o], y=y[o], t=t[o], f=f[o])
    print('skrev', ut, os.path.getsize(ut), 'byte', flush=True)


_LAGER = {}
def last(sti):
    if sti not in _LAGER:
        d = np.load(sti); _LAGER[sti] = {k: d[k] for k in ('x', 'y', 't', 'f')}
    return _LAGER[sti]


def utsnitt(sti, b):
    """Byggene i boksen b = (x0, y0, x1, y1): liste av (x, y, t, f)."""
    d = last(sti)
    i0, i1 = np.searchsorted(d['x'], b[0]), np.searchsorted(d['x'], b[2])
    y = d['y'][i0:i1]; m = (y >= b[1]) & (y < b[3])
    return d['x'][i0:i1][m], y[m], d['t'][i0:i1][m], d['f'][i0:i1][m]


# ---------- kobling til byggomrissene i OpenStreetMap (bygninger.py) ----------
# Brukeren 10. des: «hva sier kartdataen? Sier den at dette er et sykehus, legevakt, bensinstasjon?» – OSM har omrisset, men sjelden
# typen (187 helsebygg i hele landet); matrikkelen har den offisielle typen for hvert bygg. Målt ±1 km rundt fem steder: 84–96 % av
# OSM-byggene har et matrikkelpunkt inni seg (docs/kartdata-bygg.md).

def til_t(k):
    """Matrikkelens bygningstype -> spillets type t (bygninger.py). None = ingen mening."""
    if 111 <= k <= 136 or k in (193, 199): return 0
    if 141 <= k <= 146 or k == 152: return 10
    if k in (151, 159): return 15
    if 161 <= k <= 172: return 11
    if 181 <= k <= 183: return 1
    if 211 <= k <= 229: return 6
    if 231 <= k <= 239: return 12
    if 241 <= k <= 249: return 4
    if 311 <= k <= 319 or 411 <= k <= 449 or 511 <= k <= 539: return 2
    if 321 <= k <= 330: return 7
    if 611 <= k <= 629: return 9
    if k in (671, 675): return 8
    if 641 <= k <= 669 or 672 <= k <= 679 or 811 <= k <= 840: return 3
    if k == 719: return 13
    if 721 <= k <= 729: return 15
    if 731 <= k <= 739: return 16
    return None


GENERELL = {0, 1, 2, 3, 5, 10}   # OSM-typer som sier lite: hus, uthus, næring, offentlig, ukjent, leilighetsbygg


def prio(k):
    """Når flere matrikkelpunkt ligger i samme omriss: det mest spesielle bygget vinner (sykehus foran bolig foran garasje)."""
    if k >= 900: return 0
    if 181 <= k <= 183: return 1
    if k < 200: return 2
    if k < 300: return 3
    if k < 700: return 4
    return 5


ETASJER = {141: 2, 144: 2, 142: 3.5, 145: 3.5, 143: 6, 146: 6}   # store boligbygg: etasjer etter koden (5+ regnet som 6)


def velg(koder, flagg):
    """(kode, flagg) for ett omriss av punktene inni det."""
    best = max(koder, key=lambda k: (prio(k), koder.count(k), -k))
    f = 0
    for v in flagg: f |= int(v)
    return best, f


def ny_type(t_osm, kode):
    """Typen etter koblingen: matrikkelen bestemmer når OSM bare sier «bygg» eller noe generelt, og matrikkelen sier noe mer
    spesielt (sykehjem, hytte, låve, kirke …). En spesiell OSM-type (butikk, kirke, skole …) beholdes."""
    m = til_t(kode)
    if m is None: return t_osm
    if t_osm == 5: return m
    if t_osm in GENERELL and m not in GENERELL: return m
    if t_osm == 0 and m == 10: return 10
    return t_osm


def koble(ringer, t, h, hk, u, d, C=20000.0):
    """Gir hvert omriss matrikkelens type: u[i]['mt'] = koden, u[i]['sf'] = 1 SEFRAK / 2 kulturminne, t[i] etter ny_type, og høyden
    etter etasjene (ETASJER) når OSM ikke har høyde eller etasjer (hk[i] = 0). d = last(sti) eller samme form. Endrer listene.
    Gir statistikk."""
    import shapely
    from shapely import STRtree
    X, Y, T, F = d['x'], d['y'], d['t'], d['f']
    grupper = {}
    for i, r in enumerate(ringer):
        mx, my = float(r[:, 0].mean()), float(r[:, 1].mean())
        grupper.setdefault((int(mx // C), int(my // C)), []).append(i)
    funnet = endret = høyde = 0
    for idx in grupper.values():
        x0 = min(float(ringer[i][:, 0].min()) for i in idx); x1 = max(float(ringer[i][:, 0].max()) for i in idx)
        y0 = min(float(ringer[i][:, 1].min()) for i in idx); y1 = max(float(ringer[i][:, 1].max()) for i in idx)
        a, b = np.searchsorted(X, x0), np.searchsorted(X, x1, side='right')
        if a >= b: continue
        py = Y[a:b]; m = (py >= y0) & (py <= y1)
        if not m.any(): continue
        px = X[a:b][m]; py = py[m]; pt = T[a:b][m]; pf = F[a:b][m]
        polys = []
        for i in idx:
            try: polys.append(shapely.Polygon(ringer[i]))
            except Exception: polys.append(shapely.Point(ringer[i][0]))
        tre = STRtree(polys)
        pi, gi = tre.query(shapely.points(px.astype(np.float64), py.astype(np.float64)), predicate='within')
        per = {}
        for p, g in zip(pi.tolist(), gi.tolist()): per.setdefault(g, []).append(p)
        for g, ps in per.items():
            i = idx[g]; kode, f = velg([int(pt[p]) for p in ps], [int(pf[p]) for p in ps])
            funnet += 1
            if u[i] is None: u[i] = {}
            if kode < 900: u[i]['mt'] = kode
            if f: u[i]['sf'] = f
            nt = ny_type(t[i], kode)
            if nt != t[i]: t[i] = nt; endret += 1
            if not (hk[i] if i < len(hk) else 1) and kode in ETASJER: h[i] = round(ETASJER[kode] * 3 + 1, 1); høyde += 1
    return {'med matrikkeltype': funnet, 'ny type': endret, 'høyde fra etasjer': høyde}


if __name__ == '__main__':
    lag(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
