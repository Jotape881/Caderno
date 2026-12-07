"""Ferramentas de geometria para esculpir a anatomia com funções de distância (SDF).
Unidades em mm. x: direita(-) -> esquerda(+) do paciente; y: anterior(-) -> posterior(+); z: inferior(-) -> superior(+).
Plano oclusal em z = 0."""
import numpy as np

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)

def smax(a, b, k):
    return -smin(-a, -b, k)

def catmull(pts, n=12):
    pts = np.asarray(pts, float); out = []
    for i in range(len(pts) - 1):
        p0 = pts[max(0, i - 1)]; p1 = pts[i]; p2 = pts[i + 1]; p3 = pts[min(len(pts) - 1, i + 2)]
        for k in range(n):
            t = k / n; t2 = t * t; t3 = t2 * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(pts[-1]); return np.array(out)

def reamostrar(P, passo):
    """reamostra uma polilinha com passo uniforme; devolve pontos e comprimento acumulado"""
    P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    L = np.arange(0, d[-1] + 1e-9, passo)
    Q = np.stack([np.interp(L, d, P[:, c]) for c in range(P.shape[1])], 1)
    return Q, L

def sd_seg(px, py, pz, a, b, ra, rb):
    """distância a um segmento com raio variando de ra (em a) a rb (em b)"""
    a = np.asarray(a, float); b = np.asarray(b, float); e = b - a; L2 = (e * e).sum()
    t = np.clip(((px - a[0]) * e[0] + (py - a[1]) * e[1] + (pz - a[2]) * e[2]) / L2, 0, 1)
    dx = px - a[0] - e[0] * t; dy = py - a[1] - e[1] * t; dz = pz - a[2] - e[2] * t
    return np.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t)

def sd_tubo(px, py, pz, P, r):
    """tubo ao longo da polilinha P (Nx3) com raio r (escalar ou lista por ponto)"""
    P = np.asarray(P, float); r = np.broadcast_to(np.asarray(r, float), (len(P),))
    d = np.full(px.shape, 1e9, np.float32)
    for i in range(len(P) - 1):
        d = np.minimum(d, sd_seg(px, py, pz, P[i], P[i + 1], r[i], r[i + 1]))
    return d

def sd_elip(px, py, pz, c, r):
    """aproximação de distância a um elipsoide (boa perto da superfície)"""
    k0 = np.sqrt(((px - c[0]) / r[0]) ** 2 + ((py - c[1]) / r[1]) ** 2 + ((pz - c[2]) / r[2]) ** 2)
    k1 = np.sqrt(((px - c[0]) / r[0] ** 2) ** 2 + ((py - c[1]) / r[1] ** 2) ** 2 + ((pz - c[2]) / r[2] ** 2) ** 2) + 1e-9
    return k0 * (k0 - 1) / k1

def sd_poly2d(u, v, poly):
    """distância com sinal a um polígono 2D (negativa dentro)"""
    poly = np.asarray(poly, float); n = len(poly)
    d = np.full(u.shape, 1e9, np.float32); s = np.ones(u.shape, np.float32)
    for i in range(n):
        a = poly[i - 1]; b = poly[i]; e = b - a; w0 = u - a[0]; w1 = v - a[1]
        t = np.clip((w0 * e[0] + w1 * e[1]) / (e * e).sum(), 0, 1)
        bx = w0 - e[0] * t; by = w1 - e[1] * t
        d = np.minimum(d, bx * bx + by * by)
        c1 = v >= a[1]; c2 = v < b[1]; c3 = e[0] * w1 > e[1] * w0
        flip = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
        s = np.where(flip, -s, s)
    return s * np.sqrt(d)

def rot(ax, ang):
    c, s = np.cos(ang), np.sin(ang); x, y, z = ax
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
                     [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
                     [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])

class Grade:
    """grade regular de pontos (centros de voxel)"""
    def __init__(self, x0, x1, y0, y1, z0, z1, h):
        self.h = h; self.o = (x0, y0, z0)
        self.x = np.arange(x0, x1, h, dtype=np.float32) + h / 2
        self.y = np.arange(y0, y1, h, dtype=np.float32) + h / 2
        self.z = np.arange(z0, z1, h, dtype=np.float32) + h / 2
        self.shape = (len(self.z), len(self.y), len(self.x))  # ordem k, j, i
    def pts(self, sl=None):
        z, y, x = np.meshgrid(self.z, self.y, self.x, indexing='ij')
        return x, y, z
    def sub(self, lo, hi):
        """fatias de índice para uma caixa [lo, hi] em mm"""
        i0 = max(0, int((lo[0] - self.o[0]) / self.h)); i1 = min(len(self.x), int((hi[0] - self.o[0]) / self.h) + 1)
        j0 = max(0, int((lo[1] - self.o[1]) / self.h)); j1 = min(len(self.y), int((hi[1] - self.o[1]) / self.h) + 1)
        k0 = max(0, int((lo[2] - self.o[2]) / self.h)); k1 = min(len(self.z), int((hi[2] - self.o[2]) / self.h) + 1)
        return (slice(k0, k1), slice(j0, j1), slice(i0, i1))
    def pts_sub(self, sl):
        z, y, x = np.meshgrid(self.z[sl[0]], self.y[sl[1]], self.x[sl[2]], indexing='ij')
        return x, y, z
