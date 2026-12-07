"""Dentes com formato anatômico por tipo, em funções de distância no referencial do próprio dente.
Referencial local: a = mésio-distal (+ distal), b = vestíbulo-lingual (+ vestibular), c = eixo longo (+ para a coroa).
Origem no centro da junção amelocementária (JAC)."""
import numpy as np
from geo import smin, smax, catmull, rot

def ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

# tabela: tipo, W (MD), L (VL), H (coroa), R (raiz), inclinação VL (graus, + coroa para vestibular), angulação MD (+ coroa para mesial)
INF = [('i', 5.3, 5.8, 9.0, 12.5, 18, 2), ('i', 5.9, 6.1, 9.5, 14.0, 16, 2), ('c', 6.9, 7.6, 11.0, 16.0, 9, 4),
       ('p', 7.0, 7.7, 8.5, 14.0, 2, 3), ('p', 7.2, 8.1, 8.0, 14.5, -2, 3), ('m', 11.2, 10.4, 7.5, 13.5, -8, 3),
       ('m', 10.5, 10.1, 7.0, 13.0, -10, 4), ('m', 10.0, 9.7, 6.6, 11.5, -12, 6)]
SUP = [('i', 8.6, 7.1, 10.5, 13.0, 22, 4), ('i', 6.6, 6.2, 9.0, 13.0, 19, 7), ('c', 7.6, 8.1, 10.0, 17.0, 12, 8),
       ('p', 7.0, 9.1, 8.5, 14.0, 6, 3), ('p', 6.8, 9.1, 7.8, 14.0, 5, 2), ('m', 10.3, 11.3, 7.5, 12.8, 4, 2),
       ('m', 9.3, 11.1, 7.0, 12.2, 3, 0), ('m', 8.6, 10.6, 6.5, 11.0, 2, -2)]
# centros (x, y) na JAC, lado esquerdo (x > 0)
P_INF = [(2.9, 0.6), (8.2, 2.3), (13.0, 5.7), (17.1, 11.6), (19.8, 18.4), (22.8, 27.2), (25.2, 37.8), (27.2, 47.9)]
P_SUP = [(4.4, -1.5), (11.2, 1.1), (16.5, 5.4), (20.1, 11.5), (22.6, 18.3), (25.4, 26.8), (27.8, 37.0), (29.2, 46.2)]
Z_PONTA_INF = [0.0, 0.0, 0.2, -0.5, -0.6, -0.3, 0.1, 0.6]   # pontas de cúspide inferiores (curva de Spee)
Z_PONTA_SUP = [-2.6, -2.2, -1.6, 0.4, 0.4, 0.5, 0.8, 1.2]

class Dente:
    def __init__(self, arc, lado, n, tipo, W, L, H, R, incl, ang, O, t, nb):
        self.arc, self.lado, self.n, self.tipo = arc, lado, n, tipo
        self.W, self.L, self.H, self.R = W, L, H, R
        up = np.array([0, 0, 1.0 if arc == 'inf' else -1.0])
        a0 = np.array([t[0], t[1], 0.0]); a0 /= np.linalg.norm(a0)
        b0 = np.array([nb[0], nb[1], 0.0]); b0 /= np.linalg.norm(b0)
        # inclinação: gira em torno do eixo mésio-distal levando a coroa para vestibular
        Rb = rot(a0, np.radians(incl) * (1 if np.dot(np.cross(a0, up), b0) > 0 else -1))
        c1 = Rb @ up; b1 = Rb @ b0
        Rm = rot(b1, np.radians(ang) * (1 if np.dot(np.cross(b1, c1), -a0) > 0 else -1))
        self.c = Rm @ c1; self.b = b1; self.a = np.cross(self.b, self.c)
        if np.dot(self.a, a0) < 0: self.a = -self.a
        self.O = np.asarray(O, float)
        self.nome = f"{arc}{'D' if lado < 0 else 'E'}{n + 1}"
        self.raizes = self._raizes()
        self.F = {'inf': 3.0, 'sup': 3.6}[arc] if tipo == 'm' else 5.0
    def _raizes(self):
        W, L, R, tp = self.W, self.L, self.R, self.tipo
        # (a0, b0, deriva a por mm, deriva b por mm, ra0, rb0, comprimento, curvatura distal)
        if tp in 'ic': return [(0, 0, 0.0, 0.0, W * 0.34, L * 0.43, R, 0.6)]
        if tp == 'p':
            if self.arc == 'sup' and self.n == 3:  # primeiro pré-molar superior: duas raízes (V e P)
                return [(0, L * 0.2, 0.0, 0.035, W * 0.3, L * 0.2, R, 0.4), (0, -L * 0.2, 0.0, -0.035, W * 0.28, L * 0.19, R - 0.8, 0.4)]
            return [(0, 0, 0.0, 0.0, W * 0.32, L * 0.4, R, 0.5)]
        if self.arc == 'inf':
            return [(-W * 0.22, 0, -0.04, 0.0, W * 0.2, L * 0.42, R, 1.0), (W * 0.22, 0, 0.025, 0.0, W * 0.19, L * 0.38, R - 0.8, 1.3)]
        return [(-W * 0.2, L * 0.2, -0.025, 0.03, W * 0.19, L * 0.2, R - 1.0, 0.8), (W * 0.22, L * 0.2, 0.035, 0.03, W * 0.17, L * 0.18, R - 1.6, 0.9),
                (0, -L * 0.22, 0.0, -0.07, W * 0.22, L * 0.22, R + 0.4, 0.2)]
    def caixa(self, folga=2.5):
        e = max(self.W, self.L) / 2 + folga
        pts = [self.O + self.c * (self.H + folga), self.O - self.c * (self.R + folga)]
        lo = np.min(pts, 0) - e; hi = np.max(pts, 0) + e
        return lo, hi
    def local(self, px, py, pz):
        dx, dy, dz = px - self.O[0], py - self.O[1], pz - self.O[2]
        a = dx * self.a[0] + dy * self.a[1] + dz * self.a[2]
        b = dx * self.b[0] + dy * self.b[1] + dz * self.b[2]
        c = dx * self.c[0] + dy * self.c[1] + dz * self.c[2]
        return a, b, c
    # ---- perfis da coroa ----
    def perfil(self, t, enc=0.0):
        W, L, tp = self.W, self.L, self.tipo
        if tp == 'i':
            wa = W / 2 * (0.7 + 0.3 * ss(0, 0.6, t)); wb = L / 2 * (0.93 + 0.07 * np.exp(-((t - 0.18) / 0.15) ** 2)) * (1 - 0.8 * ss(0.3, 1.0, t)); p = 2.4
        elif tp == 'c':
            wa = W / 2 * (0.74 + 0.26 * ss(0, 0.55, t)) * (1 - 0.55 * ss(0.7, 1.0, t)); wb = L / 2 * (0.94 + 0.06 * np.exp(-((t - 0.2) / 0.15) ** 2)) * (1 - 0.62 * ss(0.4, 1.0, t)); p = 2.2
        elif tp == 'p':
            wa = W / 2 * (0.74 + 0.285 * ss(0, 0.5, t)); wb = L / 2 * (0.88 + 0.12 * np.exp(-((t - 0.35) / 0.25) ** 2)); p = 2.5
        else:
            wa = W / 2 * (0.82 + 0.205 * ss(0, 0.45, t)); wb = L / 2 * (0.86 + 0.14 * np.exp(-((t - 0.35) / 0.25) ** 2)); p = 3.0
        return np.maximum(wa - enc, 0.25), np.maximum(wb - enc, 0.2), p
    def topo(self, a, b, enc=0.0):
        """altura do topo da coroa (incisal ou oclusal) em função de a, b"""
        W, L, H, tp = self.W, self.L, self.H, self.tipo
        if tp == 'i': return H - enc - 0.25 * (a / (W / 2)) ** 2
        if tp == 'c': return H - enc - 2.4 * np.abs(a) / (W / 2) - 0.3 * (b / (L / 2)) ** 2
        if tp == 'p':
            cs = [(0, L * 0.22, 1.0), (0, -L * 0.2, 0.55 if self.arc == 'inf' else 0.9)]; cH = 2.0; sg = W * 0.3
        elif self.arc == 'inf':
            cs = [(-W * 0.27, L * 0.24, 1), (W * 0.04, L * 0.26, 0.95), (W * 0.33, L * 0.14, 0.75), (-W * 0.24, -L * 0.24, 1.05), (W * 0.17, -L * 0.24, 1.0)]; cH = 2.0; sg = W * 0.17
        else:
            cs = [(-W * 0.22, L * 0.25, 1), (W * 0.2, L * 0.25, 0.9), (-W * 0.18, -L * 0.22, 1.1), (W * 0.24, -L * 0.2, 0.75)]; cH = 2.1; sg = W * 0.2
        g = None
        for (ca, cb, f) in cs:
            gi = f * np.exp(-((a - ca) ** 2 + (b - cb) ** 2) / (2 * sg * sg))
            g = gi if g is None else np.maximum(g, gi)
        return H - enc - cH * (1 - g)
    def _raizes_tab(self):
        return self.raizes
    def _campo(self, a, b, c, enc=0.0, enct=0.0):
        """superfície externa (enc = 0) ou núcleo de dentina (enc = espessura do esmalte) com perfil contínuo coroa-raiz"""
        H = self.H; tp = self.tipo; R = self.R
        t = np.clip(c / H, 0, 1); u = np.clip(-c, 0, None)
        wa_c, wb_c, p_c = self.perfil(t)
        if enc > 0:
            e = enc * ss(0.0, 0.45, t)
            wa_c = np.maximum(wa_c - e, 0.25); wb_c = np.maximum(wb_c - e, 0.2)
        wa0, wb0, p0 = self.perfil(np.zeros(1)); wa0 = float(wa0[0]); wb0 = float(wb0[0])
        multi = len(self.raizes) > 1
        if not multi:
            (a0, b0, da, db, ra0, rb0, Rr, cv) = self.raizes[0]
            q = np.clip(u / Rr, 0, 1)
            f = 1 - 0.62 * q ** 1.5
            wa_r = wa0 * f; wb_r = wb0 * f
            ac = cv * q ** 2 * 1.6; bc = 0.0
        else:
            F = self.F
            q = np.clip(u / F, 0, 1)
            wa_r = wa0 * (1 - 0.1 * q); wb_r = wb0 * (1 - 0.08 * q); ac = 0.0; bc = 0.0
        acima = c >= 0
        wa = np.where(acima, wa_c, wa_r); wb = np.where(acima, wb_c, wb_r)
        p = np.where(acima, p_c, 2.0 + (p0 - 2.0) * np.exp(-u / 2.0))
        aa = a - np.where(acima, 0.0, ac); bb = b - bc
        n = (np.abs(aa / wa) ** p + np.abs(bb / wb) ** p) ** (1 / p)
        lat = (n - 1) * np.minimum(wa, wb) * 0.92
        d = smax(lat, c - self.topo(a, b, enct), 0.5)
        if not multi:
            rmin = max(0.6, min(wa0, wb0) * 0.38)
            d = smax(d, u - self.raizes[0][6], rmin)
            return d
        d = smax(d, u - self.F, 1.4)
        for (a0, b0, da, db, ra0, rb0, Rr, cv) in self.raizes:
            uu = u
            qq = np.clip(uu / Rr, 0, 1)
            acr = a0 + da * uu + cv * qq ** 2 * 1.4; bcr = b0 + db * uu
            ra = ra0 * (1 - 0.55 * qq ** 1.5); rb = rb0 * (1 - 0.55 * qq ** 1.5)
            nr = np.sqrt(((a - acr) / ra) ** 2 + ((b - bcr) / rb) ** 2)
            di = (nr - 1) * np.minimum(ra, rb)
            di = smax(di, uu - Rr, max(0.6, min(ra0, rb0) * 0.6))
            di = smax(di, c - 0.5, 0.5)
            d = smin(d, di, 0.9)
        return d
    def sdf(self, px, py, pz):
        """devolve (dente, núcleo de dentina, polpa, onde há esmalte) no referencial global"""
        a, b, c = self.local(px, py, pz)
        H = self.H; tp = self.tipo
        el = {'i': 0.8, 'c': 1.0, 'p': 1.2, 'm': 1.4}[tp]; et = {'i': 1.0, 'c': 1.5, 'p': 1.7, 'm': 2.0}[tp]
        dout = self._campo(a, b, c)
        dnuc = self._campo(a, b, c, el, et)
        # polpa: câmara + canais
        t = np.clip(c / H, 0, 1); u = np.clip(-c, 0, None)
        wa3, wb3, _ = self.perfil(t * 0.3)
        hc = {'i': 0.5, 'c': 0.5, 'p': 0.35, 'm': 0.2}[tp] * H
        base = -(self.F - 0.6) if len(self.raizes) > 1 else -2.5
        cz = (hc + base) / 2; rz = (hc - base) / 2
        fa = 0.30 if tp == 'm' else 0.27
        ra_, rb_ = wa3 * fa, wb3 * fa
        ch = np.sqrt((a / ra_) ** 2 + (b / rb_) ** 2 + ((c - cz) / rz) ** 2)
        dch = (ch - 1) * np.minimum(np.minimum(ra_, rb_), rz)
        dpc = None
        if len(self.raizes) == 1:
            (a0, b0, da, db, ra0, rb0, Rr, cv) = self.raizes[0]
            wa0, wb0, _ = self.perfil(np.zeros(1)); q = np.clip(u / Rr, 0, 1)
            ra = float(wa0[0]) * (1 - 0.62 * q ** 1.5) * 0.2 + 0.1; rb = float(wb0[0]) * (1 - 0.62 * q ** 1.5) * 0.18 + 0.1
            ac = cv * q ** 2 * 1.6
            dpc = smax((np.sqrt(((a - ac) / ra) ** 2 + (b / rb) ** 2) - 1) * np.minimum(ra, rb), u - (Rr - 0.6), 0.2)
        else:
            for (a0, b0, da, db, ra0, rb0, Rr, cv) in self.raizes:
                qq = np.clip(u / Rr, 0, 1)
                acr = a0 + da * u + cv * qq ** 2 * 1.4; bcr = b0 + db * u
                ra = ra0 * (1 - 0.55 * qq ** 1.5) * 0.24 + 0.08; rb = rb0 * (1 - 0.55 * qq ** 1.5) * 0.2 + 0.08
                dc = smax((np.sqrt(((a - acr) / ra) ** 2 + ((b - bcr) / rb) ** 2) - 1) * np.minimum(ra, rb), u - (Rr - 0.6), 0.2)
                dc = smax(dc, c - (base + 1.0), 0.3)
                dpc = dc if dpc is None else np.minimum(dpc, dc)
        dpolpa = smin(dch, dpc, 0.5)
        kc = {'i': 2.4, 'c': 2.0, 'p': 1.2, 'm': 0.6}[tp]
        cej = kc * (np.clip(np.abs(a) / (self.W / 2), 0, 1.2)) ** 2 - 0.2
        esm = c > cej
        return dout, dnuc, dpolpa, esm

def arcada(P, Z, tab, arc, lado, extra_cej=0.0):
    pts = [(lado * x, y) for (x, y) in P]
    # tangentes pela curva que passa pelos centros (com o centro espelhado para a linha média)
    full = [(-lado * P[0][0], P[0][1])] + pts
    C = catmull(np.array(full), 20)
    ds = []
    for n, ((tp, W, L, H, R, incl, ang), (x, y), zt) in enumerate(zip(tab, pts, Z)):
        k = np.argmin(np.hypot(C[:, 0] - x, C[:, 1] - y)); k0 = max(0, k - 2); k1 = min(len(C) - 1, k + 2)
        t = C[k1] - C[k0]; t = t / np.linalg.norm(t)
        if np.dot(t, [lado, 0]) * 1 + 0 < -0.2 and False: t = -t
        # tangente apontando para distal (afastando da linha média)
        if n < len(pts) - 1:
            prox = np.array(pts[n + 1]) - np.array([x, y])
            if np.dot(t, prox) < 0: t = -t
        nb = np.array([t[1], -t[0]])
        if np.dot(nb, [x, y - 25]) < 0: nb = -nb
        Oz = (zt - H) if arc == 'inf' else (zt + H)
        ds.append(Dente(arc, lado, n, tp, W, L, H, R, incl, ang, (x, y, Oz), t, nb))
    return ds

def todos():
    ds = []
    for lado in (-1, 1):
        ds += arcada(P_INF, Z_PONTA_INF, INF, 'inf', lado)
        ds += arcada(P_SUP, Z_PONTA_SUP, SUP, 'sup', lado)
    return ds
