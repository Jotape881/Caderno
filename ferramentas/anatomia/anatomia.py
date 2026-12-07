"""Ossos e partes moles da face em funções de distância (mm). Mesmo referencial de geo.py.
Cada função recebe arrays de pontos (x, y, z) e devolve a distância com sinal (negativa dentro)."""
import numpy as np
from scipy.spatial import cKDTree
from geo import smin, smax, catmull, reamostrar, sd_seg, sd_tubo, sd_elip, sd_poly2d, rot

def ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- curvas
class Curva:
    """curva no plano xy, simétrica, com comprimento de arco com sinal a partir da linha média"""
    def __init__(self, meia, passo=0.25):
        pts = [(-x, y) for (x, y) in reversed(meia[1:])] + list(meia)
        C = catmull(pts, 16); C, _ = reamostrar(C, passo)
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        im = np.argmin(np.abs(C[:, 0]) + np.abs(C[:, 1] - meia[0][1]) * 0.01)
        self.C = C; self.s = d - d[im]
        T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); self.T = T
        N = np.stack([T[:, 1], -T[:, 0]], 1)
        cen = np.array([0, 25.0])
        sg = np.sign(((C - cen) * N).sum(1)); sg[sg == 0] = 1
        # a normal tem de ser contínua: orienta pelo ponto do meio e propaga
        for i in range(1, len(N)):
            if np.dot(N[i], N[i - 1]) < 0: N[i] = -N[i]
        if np.dot(N[im], [0, -1]) < 0: N = -N
        self.N = N; self.tree = cKDTree(C)
    def projetar(self, X, Y):
        """devolve s (com sinal), w (para fora +), t (ao longo da tangente, fora das pontas)"""
        sh = X.shape; P = np.stack([X.ravel(), Y.ravel()], 1)
        _, i = self.tree.query(P, workers=-1)
        dx = P[:, 0] - self.C[i, 0]; dy = P[:, 1] - self.C[i, 1]
        w = dx * self.N[i, 0] + dy * self.N[i, 1]
        t = dx * self.T[i, 0] + dy * self.T[i, 1]
        return self.s[i].reshape(sh), w.reshape(sh), t.reshape(sh)
    def s_de(self, x, y):
        _, i = self.tree.query([x, y]); return abs(self.s[i])
    def ponto(self, s):
        i = np.argmin(np.abs(self.s - s)); return self.C[i], self.N[i], self.T[i]

def estacoes(sabs, h, tab):
    """interpola uma tabela de estações [(s, valores em H_NOS)] em s e h"""
    H_NOS = np.array([0, .12, .3, .5, .7, .85, 1.0])
    ss_ = np.array([e[0] for e in tab])
    out = np.zeros_like(h)
    for k, (s0, vals) in enumerate(tab):
        # peso chapéu
        if k == 0: w = np.where(sabs <= ss_[0], 1.0, np.clip(1 - (sabs - ss_[0]) / (ss_[1] - ss_[0]), 0, 1)) if len(tab) > 1 else np.ones_like(h)
        elif k == len(tab) - 1: w = np.where(sabs >= s0, 1.0, np.clip((sabs - ss_[k - 1]) / (s0 - ss_[k - 1]), 0, 1))
        else:
            w = np.where(sabs < s0, np.clip((sabs - ss_[k - 1]) / (s0 - ss_[k - 1]), 0, 1), np.clip(1 - (sabs - s0) / (ss_[k + 1] - s0), 0, 1))
        w = w * w * (3 - 2 * w)
        out += w * np.interp(h, H_NOS, vals)
    # normaliza pesos (a suavização muda a soma)
    tot = np.zeros_like(h)
    for k, (s0, vals) in enumerate(tab):
        if k == 0: w = np.where(sabs <= ss_[0], 1.0, np.clip(1 - (sabs - ss_[0]) / (ss_[1] - ss_[0]), 0, 1))
        elif k == len(tab) - 1: w = np.where(sabs >= s0, 1.0, np.clip((sabs - ss_[k - 1]) / (s0 - ss_[k - 1]), 0, 1))
        else: w = np.where(sabs < s0, np.clip((sabs - ss_[k - 1]) / (s0 - ss_[k - 1]), 0, 1), np.clip(1 - (sabs - s0) / (ss_[k + 1] - s0), 0, 1))
        tot += w * w * (3 - 2 * w)
    return out / np.maximum(tot, 1e-6)

def interp_s(sabs, tab):
    xs = [a for a, b in tab]; ys = [b for a, b in tab]
    return np.interp(sabs, xs, ys)

# ---------------------------------------------------------------- mandíbula
CURVA_MAND = [(0, 2.0), (2.8, 2.5), (7.6, 4.1), (12.5, 7.1), (17.1, 12.1), (20.3, 18.8), (23.9, 27.4), (26.5, 38.0),
              (28.7, 48.3), (32.6, 55.0), (38.4, 61.2), (42.4, 67.2), (44.4, 73.0), (45.0, 76.0)]
CM = Curva(CURVA_MAND)
S_TOOTH = {k: CM.s_de(*p) for k, p in zip(['i1', 'i2', 'c', 'p1', 'p2', 'm1', 'm2', 'm3', 'rm', 'r2', 'fim'], CURVA_MAND[1:12])}

def mand_estacoes():
    S = S_TOOTH
    zt = [(0, -11.8), (S['c'], -13.2), (S['p2'], -11.0), (S['m1'], -10.2), (S['m2'], -9.4), (S['m3'], -8.6), (S['rm'], -6.0), (S['r2'], -2.0), (S['fim'], 2.0)]
    zb = [(0, -42.4), (3.0, -42.35), (6.0, -42.15), (S['c'], -41.3), (S['p2'], -38.6), (S['m1'], -36.4), (S['m2'], -34.6), (S['m3'], -33.0), (S['rm'], -31.8), (S['r2'], -31.0), (S['fim'], -30.0)]
    Wb = [(0, [4.6, 7.6, 8.7, 6.4, 4.3, 4.2, 4.2]), (S['c'], [4.0, 5.3, 5.8, 5.6, 5.4, 5.0, 4.2]),
          (S['p2'], [4.2, 5.3, 5.7, 5.8, 5.6, 5.0, 3.9]), (S['m1'], [4.4, 5.8, 6.5, 6.9, 6.8, 6.0, 4.5]),
          (S['m3'], [4.4, 6.0, 7.2, 8.0, 8.4, 7.7, 5.8]), (S['rm'], [4.2, 5.6, 6.6, 7.2, 7.4, 7.0, 6.0]),
          (S['fim'], [3.4, 4.0, 4.4, 4.6, 4.6, 4.4, 4.0])]
    Wl = [(0, [4.4, 7.4, 7.9, 6.9, 5.6, 4.4, 3.4]), (S['c'], [4.6, 6.4, 6.6, 6.0, 5.6, 4.9, 3.8]),
          (S['p2'], [4.4, 5.5, 5.3, 4.8, 5.0, 4.6, 3.6]), (S['m1'], [4.4, 4.9, 4.2, 4.0, 5.0, 4.9, 3.7]),
          (S['m3'], [4.2, 4.4, 3.6, 3.6, 4.7, 4.7, 3.6]), (S['rm'], [4.0, 4.2, 3.6, 3.4, 4.0, 4.2, 3.8]),
          (S['fim'], [3.4, 3.6, 3.6, 3.6, 3.6, 3.6, 3.4])]
    return zt, zb, Wb, Wl

def mand_corpo(X, Y, Z):
    s, w, t = CM.projetar(X, Y)
    sa = np.abs(s)
    zt, zb, Wb, Wl = mand_estacoes()
    ztop = interp_s(sa, zt); zbot = interp_s(sa, zb)
    h = np.clip((Z - zbot) / (ztop - zbot), 0, 1)
    wb = estacoes(sa, h, Wb); wl = estacoes(sa, h, Wl)
    dl = np.maximum(w - wb, -w - wl)
    dv = np.maximum(Z - ztop, zbot - Z)
    d = smax(dl, dv, 3.2)
    d = smax(d, sa - S_TOOTH['fim'], 3.0)
    return d

_RAMO0 = [(59.5, -17), (54.4, -9), (53.2, -3), (54.0, 3.5), (55.8, 10), (57.8, 15.5), (59.6, 20.0), (61.2, 21.0), (62.8, 18.5), (65.4, 14.2),
        (68.4, 11.2), (71.2, 10.4), (73.8, 12.0), (75.6, 15.6), (76.8, 19.8), (79.6, 22.0), (82.8, 20.0), (83.6, 14), (83.4, 5), (82.6, -6),
        (81.0, -16), (78.8, -23.5), (75.6, -28.6), (71.0, -31.0), (66.5, -30.4), (63.4, -26.5), (62.2, -20)]
def _fechar(P, n=8):
    P = list(P); Q = P[-2:] + P + P[:3]
    C = catmull(Q, n); m = n * 2; return [tuple(c) for c in C[m:len(C) - n * 3 + 1]]
RAMO = _fechar(_RAMO0)

def ramo_mx(Y, Z):
    return 41.2 + 0.19 * (Y - 50) + 0.035 * Z - 3.5 * ss(60, 50, Y) * ss(6, -10, Z)

def mand_ramo(X, Y, Z):
    ax = np.abs(X)
    d2 = sd_poly2d(Y, Z, RAMO)
    xm = ramo_mx(Y, Z)
    T = 1.85 + 1.5 * np.exp(np.minimum(d2, 0) / 3.2) * (1 - 0.9 * ss(-2, -12, Z) * ss(70, 60, Y))
    # processo coronoide mais fino; região do ângulo mais grossa (inserção do masseter)
    T = T * (1 - 0.28 * ss(4, 14, Z) * ss(68, 63, Y)) * (1 + 0.15 * ss(-15, -28, Z))
    d = smax(d2, np.abs(ax - xm) - T, 1.1)
    # côndilo: elipsoide com o polo medial mais posterior
    c = np.array([49.6, 80.4, 23.2]); u = np.array([1.0, -0.26, 0.0]); u /= np.linalg.norm(u); v = np.array([-u[1], u[0], 0.0])
    lx = (ax - c[0]) * u[0] + (Y - c[1]) * u[1]; ly = (ax - c[0]) * v[0] + (Y - c[1]) * v[1]; lz = Z - c[2]
    dc = sd_elip(lx, ly, lz, (0, 0, 0), (9.6, 5.0, 4.8))
    # colo do côndilo
    dn = sd_seg(ax, Y, Z, (46.8, 80.0, 13.0), (49.0, 80.4, 21.0), 3.4, 4.2)
    d = smin(d, smin(dc, dn, 2.5), 2.0)
    # língula: pequena espinha na face medial, à frente do forame
    return d

def envelope_alveolar(X, Y, Z, dentes, dil=1.35, crista=1.7, k=2.6):
    """processo alveolar: raízes dilatadas, cortadas abaixo da junção amelocementária"""
    d = np.full(X.shape, 50.0, np.float32)
    for dt in dentes:
        lo, hi = dt.caixa(6.0)
        m = (X >= lo[0]) & (X <= hi[0]) & (Y >= lo[1]) & (Y <= hi[1]) & (Z >= lo[2]) & (Z <= hi[2])
        if not m.any(): continue
        x, y, z = X[m], Y[m], Z[m]
        out = dt._campo(*dt.local(x, y, z))
        a, b, c = dt.local(x, y, z)
        cr = crista + getattr(dt, 'reabs', 0.0)
        de_ = (dil + getattr(dt, 'dil_extra', 0.0)) * (0.5 + 0.5 * ss(-dt.R * 0.75, -1.0, c))
        e = smax(out - de_, c + cr, 1.0)
        d[m] = smin(d[m], e, k)
    return d

# ---------------------------------------------------------------- canais da mandíbula
def canal_mand(lado=1):
    """trajeto do canal mandibular (lado esquerdo = +1) com forame mentual e canal incisivo"""
    P = [(42.6, 65.0, 2.5), (41.0, 60.5, -5.5), (37.4, 55.5, -13.5), (32.4, 51.0, -19.0), (29.4, 46.0, -21.6), (27.2, 38.5, -23.2),
         (25.2, 30.0, -24.4), (23.0, 22.5, -25.2), (21.3, 16.5, -25.8), (19.6, 12.2, -26.0)]
    loop = [(19.6, 12.2, -26.0), (20.6, 14.0, -24.6), (22.2, 16.0, -23.2), (24.4, 17.6, -22.4), (26.8, 18.5, -21.8)]  # alça anterior e saída
    inc = [(19.6, 12.2, -26.0), (16.0, 8.6, -26.6), (11.0, 5.4, -27.0), (5.5, 3.4, -27.2)]
    f = lambda L: [(lado * x, y, z) for (x, y, z) in L]
    return f(P), f(loop), f(inc)

# ---------------------------------------------------------------- maxila
CURVA_MAX = [(0, 1.0), (4.4, 1.2), (10.7, 3.4), (15.8, 7.4), (19.6, 12.1), (22.1, 18.7), (25.0, 27.1), (27.4, 37.1), (28.9, 46.0),
             (29.6, 52.5), (29.0, 57.0)]
CX = Curva(CURVA_MAX)
SX = {k: CX.s_de(*p) for k, p in zip(['i1', 'i2', 'c', 'p1', 'p2', 'm1', 'm2', 'm3', 'tub'], CURVA_MAX[1:10])}

def z_oral(X, Y, s, w):
    """superfície da abóbada palatina e da crista (altura do osso visto pela boca)"""
    crest = 9.8
    V = 3.5 + 9.5 * ss(0, 22, Y) - 1.0 * ss(40, 52, Y)
    dent = np.clip(-w - 2.5, 0, None)
    z = crest + V * (1 - np.exp(-(dent / 6.5) ** 2))
    return z

def maxila(X, Y, Z):
    ax = np.abs(X)
    s, w, t = CX.projetar(ax, Y)
    sa = np.abs(s)
    # contorno externo (vestibular) em função de s e z
    zz = np.clip(Z, 8, 50)
    tabW = [(0, [(8, 3.8), (16, 3.6), (21, 3.6), (24.5, 5.0), (27, 4.0), (50, 4.0)]),
            (SX['c'], [(8, 4.2), (16, 4.4), (22, 4.6), (28, 3.4), (36, 4.0), (44, 5.4), (50, 5.0)]),
            (SX['p2'], [(8, 4.6), (16, 5.2), (22, 5.8), (28, 7.2), (36, 7.6), (44, 7.2), (50, 6.4)]),
            (SX['m1'], [(8, 5.0), (16, 6.0), (22, 7.0), (30, 8.6), (38, 8.4), (46, 7.2), (50, 6.6)]),
            (SX['m3'], [(8, 4.8), (16, 5.6), (22, 6.4), (30, 7.0), (40, 6.8), (50, 6.0)]),
            (SX['tub'], [(8, 3.5), (16, 4.4), (22, 5.0), (30, 5.6), (40, 5.4), (50, 5.0)])]
    sk = np.array([a for a, b in tabW]); Wout = np.zeros_like(Z)
    vals = [np.interp(zz, [p[0] for p in b], [p[1] for p in b]) for a, b in tabW]
    idx = np.clip(np.searchsorted(sk, sa) - 1, 0, len(sk) - 2)
    for k in range(len(sk) - 1):
        m = idx == k
        if not m.any(): continue
        f = ss(sk[k], sk[k + 1], sa[m])
        Wout[m] = vals[k][m] * (1 - f) + vals[k + 1][m] * f
    zo = z_oral(ax, Y, s, w)
    d = smax(w - Wout, zo - Z, 1.6)
    d = smax(d, Z - 50.5, 1.0)
    # parede posterior (túber) e palato duro até a espinha nasal posterior
    pal = (w < -4)
    d = np.where(pal, smax(d, Y - 51.5, 1.5), smax(d, sa - (SX['tub'] + 2.0), 2.5))
    # a abóbada só existe dentro da arcada; atrás dela, só túber e lâminas pterigoides
    # espinha nasal anterior
    d = smin(d, sd_seg(X, Y, Z, (0, 0.5, 25.0), (0, -6.5, 25.6), 2.4, 0.6), 1.5)
    # pilar zigomático, corpo e arco do zigomático
    zyg = sd_seg(ax, Y, Z, (31.0, 27.0, 18.5), (41.0, 24.5, 33.0), 4.2, 3.2)
    zyg = smin(zyg, sd_elip(ax, Y, Z, (41.0, 22.5, 39.0), (7.5, 9.5, 8.0)), 3.0)
    k = 1.9
    arco = np.minimum(sd_seg(ax * k, Y, Z, (47.0 * k, 28.0, 38.0), (55.0 * k, 48.0, 35.5), 4.6, 3.6), sd_seg(ax * k, Y, Z, (55.0 * k, 48.0, 35.5), (57.0 * k, 68.0, 31.5), 3.6, 4.2)) / 1.4
    zyg = smin(zyg, arco, 2.5)
    d = smin(d, zyg, 3.0)
    # lâminas pterigoides
    lat = smax(np.abs(ax - (27.0 + 0.15 * (Y - 52))) - 0.9, sd_poly2d(Y, Z, [(51, 14), (58, 13), (64, 22), (64, 50), (51, 50)]), 0.6)
    med = smax(np.abs(ax - 19.5) - 0.8, sd_poly2d(Y, Z, [(51, 12), (55, 10.5), (58, 14), (60, 50), (51, 50)]), 0.6)
    d = smin(d, np.minimum(lat, med), 2.0)
    return d

def seio(X, Y, Z):
    ax = np.abs(X)
    c = (21.0, 31.0, 36.0); r = (9.4, 18.6, 13.2); p = 2.25
    n = (np.abs((ax - c[0]) / r[0]) ** p + np.abs((Y - c[1]) / r[1]) ** p + np.abs((Z - c[2]) / r[2]) ** p) ** (1 / p)
    d = (n - 1) * 9.0
    # recesso alveolar desce entre as raízes dos molares; recesso zigomático para fora
    d = smin(d, sd_elip(ax, Y, Z, (23.6, 31.0, 25.0), (6.2, 12.5, 4.0)), 3.5)
    d = smin(d, sd_elip(ax, Y, Z, (28.5, 25.0, 38.0), (5.0, 7.0, 6.0)), 3.0)
    # bossas irregulares na parede
    d = d + 0.6 * np.sin(Y * 0.55 + 1.3) * np.sin(Z * 0.6) * np.sin(ax * 0.7 + 0.4)
    return d

def cavidade_nasal(X, Y, Z):
    ax = np.abs(X)
    zf = 25.0 + 1.0 * ss(10, -2, Y)
    # largura: meato inferior largo embaixo, estreita para cima; parede lateral abaulada
    Nw = (11.2 + 1.2 * np.exp(-((Z - 28.5) / 3.5) ** 2) + 0.8 * np.exp(-((Z - 39.0) / 3.0) ** 2)
          - 0.13 * np.clip(Z - 40, 0, None) - 2.0 * ss(28.5, 25.0, Z))
    Nw = Nw - 1.5 * ss(14, -2, Y)        # válvula nasal mais estreita na frente
    d = smax(ax - Nw, zf - Z, 2.2)
    d = smax(d, Y - 57.0, 3.0)
    # abertura piriforme em forma de pera
    Aw = 10.0 + 1.5 * np.exp(-((Z - 30) / 4.0) ** 2) - 0.25 * np.clip(Z - 34, 0, None)
    frente = smax(smax(ax - Aw, (zf + 0.5) - Z, 3.0), Y - 12.0, 2.0)
    d = smin(d, frente, 1.5)
    d = smax(d, -(Y + 1.0), 2.0)
    return d

def conchas(X, Y, Z):
    ax = np.abs(X)
    inf = smax(np.sqrt(((ax - 9.0 - 0.02 * (Y - 30)) / 3.4) ** 2 + ((Z - 31.5) / 6.0) ** 2) * 3.4 - 3.4, np.maximum(4.0 - Y, Y - 54.0), 4.0)
    med = smax(np.sqrt(((ax - 6.6) / 2.6) ** 2 + ((Z - 42.5) / 5.8) ** 2) * 2.6 - 2.6, np.maximum(16.0 - Y, Y - 52.0), 4.0)
    # pontes até a parede lateral
    inf = smin(inf, smax(np.abs(Z - 34.0) - 1.0, np.maximum(np.maximum(9.0 - ax, ax - 13.5), np.maximum(10.0 - Y, Y - 52.0)), 0.8), 1.5)
    med = smin(med, smax(np.abs(Z - 46.0) - 1.0, np.maximum(np.maximum(6.5 - ax, ax - 12.0), np.maximum(22.0 - Y, Y - 50.0)), 0.8), 1.5)
    return np.minimum(inf, med)

def septo(X, Y, Z):
    d = smax(np.abs(X + 0.6 * np.sin(Y / 9.0)) - 0.9, np.maximum(25.5 - Z, Y - 54.0), 0.5)
    return smax(d, -(Y + 6.0), 1.0)

def canal_incisivo(X, Y, Z):
    return sd_tubo(X, Y, Z, [(0, 6.2, 12.0), (0, 8.2, 18.0), (0, 10.5, 25.5)], [1.4, 1.3, 1.5])

# ---------------------------------------------------------------- base do crânio e temporal
def temporal(X, Y, Z):
    ax = np.abs(X)
    zf = 32.0 - 6.2 * np.exp(-((Y - 70.5) / 4.8) ** 2) - 5.0 * np.exp(-((Y - 88.0) / 2.4) ** 2)
    zf = zf + 3.0 * ss(56, 64, ax)
    esp = 2.2 + 4.0 * np.exp(-((Y - 70.5) / 5.0) ** 2) + 3.0 * np.exp(-((Y - 88.0) / 3.0) ** 2)
    pe = (np.sqrt(((ax - 50.0) / 13.5) ** 2 + ((Y - 80.5) / 19.0) ** 2) - 1) * 13.0
    d = smax(np.maximum(zf - Z, Z - (zf + esp)), pe, 3.0)
    # paredes do conduto auditivo e mastoide (atrás)
    d = smin(d, smax(np.sqrt((Y - 93.0) ** 2 + (Z - 27.0) ** 2) - 6.5, np.maximum(46.0 - ax, ax - 64.0), 1.0), 2.0)
    d = smin(d, sd_elip(ax, Y, Z, (51.0, 100.0, 19.0), (8.0, 7.0, 12.0)), 3.0)
    # processo estiloide
    d = smin(d, sd_seg(ax, Y, Z, (40.0, 90.0, 24.0), (34.5, 80.0, -2.0), 1.8, 0.7), 1.5)
    return d

def conduto_auditivo(X, Y, Z):
    ax = np.abs(X)
    return smax(np.sqrt((Y - 93.0) ** 2 + (Z - 27.0) ** 2) - 3.8, np.maximum(47.0 - ax, ax - 70.0), 1.0)

def base_media(X, Y, Z):
    """corpo do esfenoide e clivo (basioccipital)"""
    esf = smax((np.sqrt((X / 14.0) ** 2 + ((Y - 66.0) / 14.0) ** 2) - 1) * 14.0, 41.0 - Z, 3.0)
    # clivo: placa inclinada de (y=74, z=48) a (y=104, z=14)
    a = np.array([74.0, 48.0]); b = np.array([104.0, 14.0]); e = (b - a) / np.linalg.norm(b - a); n = np.array([e[1], -e[0]])
    dn = (Y - a[0]) * n[0] + (Z - a[1]) * n[1]; dt = (Y - a[0]) * e[0] + (Z - a[1]) * e[1]
    larg = 12.5 - 0.08 * dt
    cl = smax(np.abs(dn + 4.5) - 5.0 * np.sqrt(np.clip(1 - (X / larg) ** 2, 0.05, 1)), np.maximum(-dt, dt - np.linalg.norm(b - a)), 2.0)
    cl = smax(cl, np.abs(X) - larg, 2.0)
    return smin(esf, cl, 3.0)

def seio_esfenoidal(X, Y, Z):
    return sd_elip(X, Y, Z, (0, 66.0, 54.0), (11.5, 12.0, 11.0))

def hioide(X, Y, Z):
    corpo = sd_seg(X, Y, Z, (-11, 40.5, -47.0), (11, 40.5, -47.0), 2.6, 2.6)
    cornos = np.minimum(sd_seg(X, Y, Z, (10.5, 42.0, -47.0), (19.5, 62.0, -43.5), 1.8, 1.2), sd_seg(X, Y, Z, (-10.5, 42.0, -47.0), (-19.5, 62.0, -43.5), 1.8, 1.2))
    return smin(corpo, cornos, 1.5)

# ---------------------------------------------------------------- partes moles
def pele(X, Y, Z):
    ax = np.abs(X)
    zp = [-60, -50, -46, -42, -36, -28, -20, -12, -4, 0, 4, 12, 20, 26, 34, 44, 56]
    yf = [8, 4, -4, -11, -13.5, -11.0, -11.5, -12.5, -12.5, -12.0, -12.5, -12.0, -10.0, -9.0, -8.0, -7.0, -6.0]
    yfront = np.interp(Z, zp, yf)
    xl = np.interp(Z, [-60, -46, -38, -20, 0, 30, 56], [52, 56, 64, 70, 72, 72, 70])
    yc = 42.0; ry = yc - yfront
    n = ((ax / xl) ** 3 + (np.clip(yc - Y, 0, None) / ry) ** 3) ** (1 / 3)
    d = (n - 1) * np.minimum(xl, ry)
    d = smax(d, Y - 130, 1.0)
    # lábios
    li = sd_elip(X, Y, Z, (0, -12.0, -9.0), (24.0, 7.0, 8.0))
    ls = sd_elip(X, Y, Z, (0, -14.0, 8.5), (25.0, 7.5, 8.5))
    # mento mole
    me = sd_elip(X, Y, Z, (0, -10.0, -35.0), (17.0, 7.5, 9.0))
    # nariz
    zn = np.clip(Z, 24, 58); prof = np.interp(zn, [24, 27, 31, 36, 44, 58], [-14, -24, -31.5, -29, -22, -15])
    largura = np.interp(zn, [24, 27, 31, 40, 58], [15, 17, 14, 9, 7])
    nar = smax(smax(np.abs(X) / largura * 6 - 6, prof - Y, 2.5), np.maximum(23.0 - Z, Z - 60), 2.0)
    d = smin(d, smin(li, ls, 2.0), 3.0); d = smin(d, me, 4.0); d = smin(d, nar, 3.0)
    return d

def narinas(X, Y, Z):
    ax = np.abs(X)
    return smin(sd_elip(ax, Y, Z, (5.0, -15.0, 27.0), (2.6, 7.0, 3.0)), sd_elip(ax, Y, Z, (6.5, -4.0, 30.0), (3.4, 6.0, 4.0)), 2.0)

def via_aerea(X, Y, Z):
    """orofaringe, nasofaringe e o espaço entre a língua e o palato mole"""
    oro_cy = np.interp(Z, [-60, -40, -20, 0, 10], [74, 75, 74.5, 73.5, 72.5])
    wx = np.interp(Z, [-60, -45, -30, -10, 5, 15], [8, 10, 12, 11, 8, 7])
    wy = np.interp(Z, [-60, -45, -30, -10, 5, 15], [5, 6.5, 6.0, 5.5, 4.0, 3.5])
    oro = smax((np.sqrt((X / wx) ** 2 + ((Y - oro_cy) / wy) ** 2) - 1) * np.minimum(wx, wy), Z - 22.0, 2.0)
    naso = smax(sd_elip(X, Y, Z, (0, 63.0, 34.0), (11.0, 8.5, 11.0)), 24.0 - Z, 2.0)
    d = smin(oro, naso, 3.0)
    # coanas ligam a cavidade nasal à nasofaringe
    coana = smax(smax(np.abs(X) - 10.5, np.maximum(25.5 - Z, Z - 44.0), 2.0), np.maximum(50.0 - Y, Y - 64.0), 2.0)
    d = smin(d, coana, 2.0)
    return d

def palato_mole(X, Y, Z):
    return sd_tubo(X * 0.55, Y, Z, [(0, 51.5, 22.5), (0, 58.0, 17.0), (0, 63.5, 10.0), (0, 66.0, 5.5)], [4.6, 4.8, 4.0, 2.8])

def ar_oral(X, Y, Z, zo):
    """fina lâmina de ar entre o dorso da língua e o palato, mais atrás"""
    ax = np.abs(X)
    zz = np.interp(Y, [24, 52, 60, 68], [0, 0, 0, 0])
    top = np.where(Y < 51.5, zo - 0.6, 22.5 - 5.0 * ss(51.5, 66, Y) - 3.5)
    d = smax(np.maximum(Z - top, (top - 2.2 - 1.2 * ss(30, 55, Y)) - Z), np.maximum(ax - (13.0 - 0.1 * np.clip(Y - 40, 0, None)), np.maximum(26.0 - Y, Y - 69.0)), 1.2)
    return d

def gordura(X, Y, Z, dpele):
    """camadas de gordura: subcutânea, bola de Bichat, parafaríngea e região parotídea"""
    ax = np.abs(X)
    sub = np.maximum(dpele + 5.0, -dpele - 1.6)   # 1,6 a 5 mm abaixo da pele
    bichat = sd_elip(ax, Y, Z, (39.0, 34.0, 10.0), (6.5, 12.0, 11.0))
    paraf = sd_elip(ax, Y, Z, (22.0, 68.0, 12.0), (5.0, 10.0, 16.0))
    paro = sd_elip(ax, Y, Z, (50.0, 88.0, 2.0), (9.0, 8.0, 20.0))
    return np.minimum(np.minimum(sub, bichat), np.minimum(paraf, paro))

def musculos(X, Y, Z):
    """masseter, pterigoide medial, temporal e língua (um pouco mais densos que a gordura)"""
    ax = np.abs(X)
    xm = ramo_mx(Y, Z)
    mas = smax(np.maximum(ax - (xm + 12.0), xm + 2.5 - ax), sd_poly2d(Y, Z, [(54, 36), (60, -28), (70, -33), (80, -26), (78, 36)]), 2.0)
    ptm = smax(np.maximum(xm - 2.5 - ax, ax - (xm - 13.0 + 0.25 * (Y - 60))), sd_poly2d(Y, Z, [(56, 30), (60, 22), (78, -29), (70, -33), (60, -10), (54, 25)]), 2.0)
    lin = smax(sd_elip(X, Y, Z, (0, 30.0, -6.0), (22.0, 36.0, 15.0)), Z - 2.0, 2.0)
    return np.minimum(np.minimum(mas, ptm), lin)

def globo(X, Y, Z):
    ax = np.abs(X)
    return sd_elip(ax, Y, Z, (31.5, 6.0, 63.0), (12.0, 12.0, 12.0))

def orbita(X, Y, Z):
    ax = np.abs(X)
    return smax(sd_elip(ax, Y, Z, (29.0, 16.0, 62.0), (14.0, 24.0, 14.5)), 49.0 - Z, 1.5)
