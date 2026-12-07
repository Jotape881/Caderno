"""Malhas dos modelos 3D das aulas, extraídas das mesmas funções de distância da tomografia.
Grava novo/data/g3/<modelo>.bin: [u32 tamanho do cabeçalho][cabeçalho JSON][blocos binários]."""
import numpy as np, json, gzip, os, struct, time
from skimage import measure
from geo import smin, smax, sd_tubo, sd_seg, sd_poly2d, catmull
import anatomia as A
from dentes import todos, ss
import volume as VOL

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data', 'g3')

def malha(fn, lo, hi, h, proj=True):
    lo = np.asarray(lo, float); hi = np.asarray(hi, float)
    xs = np.arange(lo[0], hi[0] + h, h); ys = np.arange(lo[1], hi[1] + h, h); zs = np.arange(lo[2], hi[2] + h, h)
    Z, Y, X = np.meshgrid(zs, ys, xs, indexing='ij')
    D = fn(X, Y, Z).astype(np.float32)
    # fecha as bordas da caixa
    D[0] = np.maximum(D[0], h); D[-1] = np.maximum(D[-1], h); D[:, 0] = np.maximum(D[:, 0], h); D[:, -1] = np.maximum(D[:, -1], h)
    D[:, :, 0] = np.maximum(D[:, :, 0], h); D[:, :, -1] = np.maximum(D[:, :, -1], h)
    v, f, _, _ = measure.marching_cubes(D, 0.0, spacing=(h, h, h))
    P = np.stack([v[:, 2] + lo[0], v[:, 1] + lo[1], v[:, 0] + lo[2]], 1)
    N = normais(fn, P)
    if proj:
        for _ in range(2):
            d = fn(P[:, 0], P[:, 1], P[:, 2])
            P = P - N * np.clip(d, -h, h)[:, None]
        N = normais(fn, P)
    return P.astype(np.float32), f[:, ::-1].astype(np.int64), N

def normais(fn, P, e=0.12):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    g = np.stack([fn(x + e, y, z) - fn(x - e, y, z), fn(x, y + e, z) - fn(x, y - e, z), fn(x, y, z + e) - fn(x, y, z - e)], 1)
    return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)

def oclusao(fn, P, N):
    ao = np.ones(len(P))
    for k, d in enumerate([0.8, 2.0, 4.0, 7.0]):
        q = P + N * d
        v = fn(q[:, 0], q[:, 1], q[:, 2])
        ao -= np.clip((d - v) / d, 0, 1) * (0.55 / (k + 1.3))
    return np.clip(ao, 0.2, 1.0)

def separar(P, F, N, AO, lab):
    """separa a malha por rótulo de triângulo (voto dos vértices)"""
    tl = lab[F]
    tri = np.where((tl[:, 0] == tl[:, 1]) | (tl[:, 0] == tl[:, 2]), tl[:, 0], np.where(tl[:, 1] == tl[:, 2], tl[:, 1], tl[:, 0]))
    partes = {}
    for k in np.unique(tri):
        ff = F[tri == k]
        usados = np.unique(ff)
        mapa = -np.ones(len(P), np.int64); mapa[usados] = np.arange(len(usados))
        partes[int(k)] = (P[usados], mapa[ff], N[usados], AO[usados])
    return partes

class Pacote:
    def __init__(self): self.meshes = []; self.blocos = []; self.off = 0
    def _add(self, arr):
        b = arr.tobytes(); pad = (-len(b)) % 4
        self.blocos.append(b + b'\0' * pad); o = self.off; self.off += len(b) + pad; return o
    def mesh(self, P, F, N, AO, **attrs):
        if len(F) == 0: return
        nv = len(P)
        q = np.round(P * 50).astype(np.int16)
        n8 = np.clip(np.round(N * 127), -127, 127).astype(np.int8)
        a8 = np.clip(np.round(AO * 255), 0, 255).astype(np.uint8)
        idx = F.astype(np.uint16 if nv < 65536 else np.uint32).ravel()
        e = dict(attrs); e.update({'nv': nv, 'ni': len(idx), 'i32': nv >= 65536,
                                   'p': self._add(q), 'n': self._add(n8), 'a': self._add(a8), 'i': self._add(idx)})
        self.meshes.append(e)
    def gravar(self, nome, extra):
        cab = dict(extra); cab['meshes'] = self.meshes
        js = json.dumps(cab, separators=(',', ':')).encode('utf-8'); pad = (-len(js)) % 4; js += b' ' * pad
        dados = struct.pack('<I', len(js)) + js + b''.join(self.blocos)
        os.makedirs(OUT, exist_ok=True)
        import base64
        open(os.path.join(OUT, nome), 'w').write(base64.b64encode(gzip.compress(dados, 9)).decode())
        print(nome, len(self.meshes), 'malhas', round(os.path.getsize(os.path.join(OUT, nome)) / 1e3), 'KB')

def dente_malhas(pk, d, h=0.42, zona_coroa=None, zona_raiz=None, fn_ao=None, cor_c=None, cor_r=None, extra=None):
    lo, hi = d.caixa(1.5)
    fn = lambda x, y, z: d._campo(*d.local(x, y, z))
    P, F, N = malha(fn, lo, hi, h)
    AO = oclusao(fn_ao or fn, P, N)
    a, b, c = d.local(P[:, 0], P[:, 1], P[:, 2])
    kc = {'i': 2.4, 'c': 2.0, 'p': 1.2, 'm': 0.6}[d.tipo]
    cej = kc * (np.clip(np.abs(a) / (d.W / 2), 0, 1.2)) ** 2 - 0.2
    lab = (c > cej).astype(np.int64)   # 1 = coroa
    partes = separar(P, F, N, AO, lab)
    ex = extra or {}
    if 1 in partes: pk.mesh(*partes[1], cor='dente', brilho=55, zona=zona_coroa, **ex)
    if 0 in partes: pk.mesh(*partes[0], cor='raiz', brilho=22, zona=zona_raiz, **ex)

# ---------------------------------------------------------------- mandíbula inteira (regiões de Dingman)
def zonas_mand(P):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    s, w, t = A.CM.projetar(x, y); sa = np.abs(s)
    S = A.S_TOOTH
    zt, zb, _, _ = A.mand_estacoes()
    crista = A.interp_s(sa, zt)
    lab = np.full(len(P), 2)                         # corpo
    lab[sa < 5.5] = 0                                # sínfise
    lab[(sa >= 5.5) & (sa < S['c'] + 4.0)] = 1       # parassínfise
    alv = (z > crista - 8.5) & (y < 53)
    lab[alv] = 7                                     # processo alveolar
    post = y > 53.5
    lab[post & (z <= -11)] = 3                        # ângulo
    lab[post & (z > -11)] = 4                         # ramo
    lab[(z > 8.5) & (y < 72.5) & (y > 50)] = 5        # coronoide
    lab[(z > 12.5) & (y >= 72.5)] = 6                 # côndilo
    return lab

ZM = ['sinfise', 'parassinfise', 'corpo', 'angulo', 'ramo', 'coronoide', 'condilo', 'alveolar']

def mod_mandibula():
    t0 = time.time()
    ds = todos(); inf = [d for d in ds if d.arc == 'inf']
    fosso = lambda x, y, z: A.smin(A.smin(A.mand_corpo(x, y, z), A.mand_ramo(x, y, z), 6.0), A.envelope_alveolar(x, y, z, inf, dil=1.1), 3.0)
    def fdentes(x, y, z):
        d = np.full(np.shape(x), 50.0)
        for dt in inf:
            lo, hi = dt.caixa(3.0)
            m = (x >= lo[0]) & (x <= hi[0]) & (y >= lo[1]) & (y <= hi[1]) & (z >= lo[2]) & (z <= hi[2])
            if m.any(): d[m] = np.minimum(d[m], dt._campo(*dt.local(x[m], y[m], z[m])))
        return d
    ftudo = lambda x, y, z: np.minimum(fosso(x, y, z), fdentes(x, y, z))
    P, F, N = malha(fosso, (-56, -12, -46), (56, 90, 32), 0.9)
    AO = oclusao(ftudo, P, N)
    print('osso', len(P), len(F), round(time.time() - t0, 1))
    lab = zonas_mand(P)
    pk = Pacote()
    for k, (p, f, n, a) in separar(P, F, N, AO, lab).items():
        pk.mesh(p, f, n, a, cor='osso', brilho=14, zona=ZM[k], osso=True)
    for d in inf:
        dente_malhas(pk, d, 0.55, fn_ao=ftudo)
    print('dentes', round(time.time() - t0, 1))
    can = []
    for lado in (-1, 1):
        Pc, loop, inc = A.canal_mand(lado)
        can.append([list(map(float, p)) for p in Pc] + [list(map(float, p)) for p in loop[1:]])
    pk.gravar('mandibula.txt', {'tubos': [{'pts': c, 'r': 1.35, 'cor': 'canal', 'canal': True} for c in can],
                                   'alvo': [0, 30, -8], 'dist': 210, 'yaw': 0.6, 'pitch': 0.3})

# ---------------------------------------------------------------- terceiro molar incluso (lado direito)
def mod_terceiro():
    t0 = time.time()
    ds = VOL.dentes_do_caso('terceiro-molar')
    inf = [d for d in ds if d.arc == 'inf']
    env = [d for d in inf if not getattr(d, 'incluso', False)]
    m8 = [d for d in inf if getattr(d, 'incluso', False)][0]
    def fosso(x, y, z):
        d = A.smin(A.smin(A.mand_corpo(x, y, z), A.mand_ramo(x, y, z), 6.0), A.envelope_alveolar(x, y, z, env, dil=1.1), 3.0)
        cob = np.maximum(m8._campo(*m8.local(x, y, z)) - 1.2, z + 9.0)
        d = A.smin(d, cob, 2.0)
        # recorte do bloco
        caixa = np.maximum(np.maximum(18.0 - y, y - 74.0), np.maximum(z - 12.0, -x - 52.0))
        caixa = np.maximum(caixa, x + 12.0)
        return np.maximum(d, caixa)
    sel = [d for d in inf if d.lado < 0 and d.n in (4, 5, 6)] + [m8]
    def fd(x, y, z):
        d = np.full(np.shape(x), 50.0)
        for dt in sel:
            d = np.minimum(d, dt._campo(*dt.local(x, y, z)))
        return d
    ftudo = lambda x, y, z: np.minimum(fosso(x, y, z), fd(x, y, z))
    P, F, N = malha(fosso, (-54, 16, -42), (-10, 76, 14), 0.7)
    AO = oclusao(ftudo, P, N)
    pk = Pacote()
    pk.mesh(P, F, N, AO, cor='osso', brilho=14, zona='osso', osso=True)
    zon = {5: ('primeiro', 'primeiro'), 6: ('segundo', 'segundo')}
    for d in sel:
        if getattr(d, "incluso", False): dente_malhas(pk, d, 0.45, "coroa", "raizes", fn_ao=fd)
        elif d.n in zon: dente_malhas(pk, d, 0.5, zon[d.n][0], zon[d.n][1], fn_ao=fd)
        else: dente_malhas(pk, d, 0.45, None, None, fn_ao=fd)
    print('terceiro', len(P), round(time.time() - t0, 1))
    Pc = [(-42.6, 65.0, 2.5), (-38.8, 61.5, -7.0), (-33.4, 58.4, -16.6), (-30.2, 54.0, -21.4), (-28.8, 46.0, -22.4)] + A.canal_mand(-1)[0][5:]
    Pc = [p for p in Pc if p[1] > 17]
    ling = [(-31.0, 74.0, 10.0), (-27.0, 64.0, 4.0), (-23.4, 55.0, -2.5), (-21.6, 48.0, -6.0), (-20.0, 40.0, -9.5), (-16.5, 31.0, -13.0)]
    pk.gravar('terceiro.txt', {'tubos': [{'pts': [list(map(float, p)) for p in Pc], 'r': 1.4, 'cor': 'canal', 'zona': 'canal'},
                                             {'pts': [list(map(float, p)) for p in ling], 'r': 1.05, 'cor': 'nervo', 'zona': 'lingual'}],
                                  'alvo': [-30, 46, -12], 'dist': 105, 'yaw': -(np.pi / 2 + 0.25), 'pitch': 0.18, 'xray': True})

# ---------------------------------------------------------------- ATM (referencial local do côndilo esquerdo)
def mod_atm():
    c0 = np.array([49.6, 80.4, 23.2])
    def fcond(x, y, z):
        X = x + c0[0]; Y = y + c0[1]; Z = z + c0[2]
        d = A.mand_ramo(X, Y, Z)
        return np.maximum(d, np.maximum(-44.0 - z, np.maximum(-9.6 - y, y - 11.5)))
    P, F, N = malha(fcond, (-16, -16, -46), (16, 14, 9), 0.55)
    AO = oclusao(fcond, P, N)
    pk = Pacote()
    pk.mesh(P, F, N, AO, cor='osso', brilho=16, zona='condilo', osso=True, papel='condilo')
    # fossa e eminência: perfil do modelo anterior, com concavidade de lado a lado
    fundo = catmull([[-34, 8], [-26, 6], [-18, 3.6], [-12, 2.2], [-8, 4], [-4, 8.5], [0, 11.8], [4, 11], [7, 7.5], [10, 3.2], [12, 3.6], [15, 9], [18, 12]], 6)
    poly = [tuple(p) for p in fundo] + [(18, 19), (-34, 17)]
    def ftemp(x, y, z):
        zz = z - 1.4 * (np.clip(np.abs(x) / 11.0, 0, 1.4)) ** 2
        d = sd_poly2d(y, zz, poly)
        d = smax(d, np.abs(x) - 12.5, 3.0)
        return d
    P, F, N = malha(ftemp, (-15, -36, 0), (15, 20, 21), 0.6)
    AO = oclusao(lambda x, y, z: np.minimum(ftemp(x, y, z), fcond(x, y, z - 4.2)), P, N)
    pk.mesh(P, F, N, AO, cor='temporal', brilho=12, zona='temporal', osso=True, papel='temporal')
    pk.gravar('atm.txt', {})

if __name__ == '__main__':
    import sys
    alvo = sys.argv[1:] or ['mandibula', 'terceiro', 'atm']
    for m in alvo:
        {'mandibula': mod_mandibula, 'terceiro': mod_terceiro, 'atm': mod_atm}[m]()
