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
    if not zipsti:
        url = bestill(); zipsti = ut + '.zip'
        print('laster ned', url, flush=True)
        for forsøk in range(4):
            try: urllib.request.urlretrieve(url, zipsti); break
            except Exception as e: print('nedlasting feilet', e, flush=True); time.sleep(30)
    z = zipfile.ZipFile(zipsti)
    navn = [n for n in z.namelist() if n.lower().endswith('.gml')][0]
    with z.open(navn) as s: x, y, t, f = les(s)
    o = np.argsort(x, kind='stable')
    os.makedirs(os.path.dirname(ut) or '.', exist_ok=True)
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


if __name__ == '__main__':
    lag(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
