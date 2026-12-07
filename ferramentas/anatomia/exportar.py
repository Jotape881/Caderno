"""Converte os volumes em arquivos compactos para o caderno: um exame base e, para cada caso, só o bloco que muda."""
import numpy as np, json, gzip, os, sys
from volume import curva_pano
import anatomia as A

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'tc')
CASOS = ['normal', 'terceiro-molar', 'cisto', 'implante', 'seio', 'fratura']

def cod(V):
    return np.clip(np.round((V + 1024.0) / 16.0), 0, 255).astype(np.uint8)

def grava(nome, arr):
    import base64
    open(os.path.join(OUT, nome), 'w').write(base64.b64encode(gzip.compress(np.ascontiguousarray(arr).tobytes(), 9)).decode())
    return os.path.getsize(os.path.join(OUT, nome))

def main():
    os.makedirs(OUT, exist_ok=True)
    m0 = json.load(open('/tmp/vol_normal.json'))
    base = cod(np.load('/tmp/vol_normal.npy'))
    nz, ny, nx = base.shape
    tam = grava('base.txt', base)
    print('base', base.shape, round(tam / 1e6, 2), 'MB')
    meta = {'versao': 2, 'n': [nx, ny, nz], 'h': m0['h'], 'o': m0['o'], 'escala': [16, -1024],
            'arcada': curva_pano(), 'trz': [-47.0, 33.0], 'casos': {}}
    # canais para a sobreposição (lado direito e esquerdo, sem a alça)
    can = []
    for lado in (-1, 1):
        P, loop, inc = A.canal_mand(lado)
        can.append([[round(c, 2) for c in p] for p in P] + [[round(c, 2) for c in p] for p in loop[1:]])
    meta['canais'] = can
    meta['casos']['normal'] = {'alvo': [23.9, 27.4, -14.0]}
    for c in CASOS[1:]:
        if not os.path.exists(f'/tmp/vol_{c}.npy'):
            print('falta', c); continue
        mc = json.load(open(f'/tmp/vol_{c}.json'))
        v = cod(np.load(f'/tmp/vol_{c}.npy'))
        dif = np.argwhere(v != base)
        if len(dif) == 0:
            meta['casos'][c] = {'alvo': mc.get('alvo')}; continue
        k0, j0, i0 = dif.min(0); k1, j1, i1 = dif.max(0) + 1
        bloco = v[k0:k1, j0:j1, i0:i1]
        tam = grava(f'{c}.txt', bloco)
        ent = {'arq': f'{c}.txt', 'caixa': [int(i0), int(j0), int(k0), int(i1 - i0), int(j1 - j0), int(k1 - k0)], 'alvo': mc.get('alvo')}
        if c == 'terceiro-molar':
            can2 = [list(x) for x in can]
            P = [(-42.6, 65.0, 2.5), (-38.8, 61.5, -7.0), (-33.4, 58.4, -16.6), (-30.2, 54.0, -21.4), (-28.8, 46.0, -22.4)] + A.canal_mand(-1)[0][5:]
            can2[0] = [[round(q, 2) for q in p] for p in P] + can[0][len(A.canal_mand(-1)[0]):]
            ent['canais'] = can2
        if c == 'cisto':
            can2 = [list(x) for x in can]
            P = [(x, y, z - 3.2 * np.exp(-((y - 27.6) / 6.0) ** 2)) for (x, y, z) in A.canal_mand(1)[0]]
            can2[1] = [[round(float(q), 2) for q in p] for p in P] + can[1][len(P):]
            ent['canais'] = can2
        meta['casos'][c] = ent
        print(c, bloco.shape, round(tam / 1e3), 'KB')
    json.dump(meta, open(os.path.join(OUT, 'meta.json'), 'w'), separators=(',', ':'))

if __name__ == '__main__':
    main()
