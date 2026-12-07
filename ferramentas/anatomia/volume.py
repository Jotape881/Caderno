"""Monta o exame simulado (valores parecidos com Hounsfield) a partir das funções de distância.
Uso: python3 volume.py [caso]  -> grava /tmp/vol_<caso>.npy (float32) e o JSON de metadados."""
import numpy as np, sys, time, json
from scipy import ndimage as ndi
from geo import Grade, smin, smax, sd_tubo, sd_elip, sd_seg, rot
import anatomia as A
from dentes import todos, Dente, ss

H = 0.5
GR = (-60.0, 60.0, -24.0, 96.0, -50.0, 50.0)

def caixa_eval(G, fn, lo, hi, fill=50.0):
    out = np.full(G.shape, fill, np.float32)
    sl = G.sub(lo, hi)
    X, Y, Z = G.pts_sub(sl)
    out[sl] = fn(X, Y, Z)
    return out

def occ(d, h=H):
    return np.clip(0.5 - d / h, 0, 1).astype(np.float32)

def pintar(V, a, val):
    """V <- V*(1-a) + val*a"""
    if np.isscalar(val): V += a * (val - V)
    else: V += a * (val - V)

def ruido_bp(shape, s1, s2, seed):
    r = np.random.default_rng(seed).standard_normal(shape).astype(np.float32)
    a = ndi.gaussian_filter(r, s1); b = ndi.gaussian_filter(r, s2)
    n = a - b; n /= n.std() + 1e-6
    return n

def dentes_do_caso(caso):
    ds = todos()
    out = []
    for d in ds:
        if caso == 'implante' and d.nome == 'infE6': continue
        if caso == 'terceiro-molar' and d.nome == 'infD8':
            # incluso, mesioangular, com as raízes encostando no canal
            tp, W, L, Hh, R, incl, ang = A_INF8
            n = Dente('inf', -1, 7, 'm', W, L, Hh, R, -6, 0, (0, 0, 0), (-0.21, 0.98), (-0.98, -0.21))
            # gira em torno do eixo vestíbulo-lingual: coroa para mesial
            ax_b = n.b; Rm = rot(ax_b, np.radians(-52))
            n.c = Rm @ n.c; n.a = Rm @ n.a
            if np.dot(n.c, [0, -1, 0]) < 0:
                Rm = rot(ax_b, np.radians(104)); n.c = Rm @ n.c; n.a = Rm @ n.a
            n.O = np.array([-30.5, 48.4, -11.8])
            n.nome = 'infD8'; n.incluso = True
            out.append(n); continue
        out.append(d)
    return out

from dentes import INF as _INF
A_INF8 = _INF[7]

def canais(caso):
    """lista de (pontos, raio do lúmen) para o canal mandibular, alça e canal incisivo"""
    cs = []
    for lado in (-1, 1):
        P, loop, inc = A.canal_mand(lado)
        if caso == 'terceiro-molar' and lado < 0:
            P = [(-42.6, 65.0, 2.5), (-38.8, 61.5, -7.0), (-33.4, 58.4, -16.6), (-30.2, 54.0, -21.4), (-28.8, 46.0, -22.4)] + P[5:]
        if caso == 'cisto' and lado > 0:
            P = [(x, y, z - 3.2 * np.exp(-((y - 27.6) / 6.0) ** 2)) for (x, y, z) in P]
        cs.append((P, 1.35)); cs.append((loop, 1.2)); cs.append((inc, 0.75))
    return cs

def montar(caso='normal', h=H, verbose=True):
    t0 = time.time()
    def log(*a):
        if verbose: print(f'[{time.time() - t0:6.1f}s]', *a, flush=True)
    G = Grade(*GR, h)
    X, Y, Z = G.pts()
    ds = dentes_do_caso(caso)
    inf = [d for d in ds if d.arc == 'inf']; sup = [d for d in ds if d.arc == 'sup']
    # dente perdido (implante): rebordo cicatrizado
    if caso == 'implante':
        fant = [d for d in todos() if d.nome == 'infE6'][0]
        fant.reabs = 1.6; fant.dil_extra = 0.2
        inf_env = inf + [fant]
    else:
        inf_env = [d for d in inf if not getattr(d, 'incluso', False)]
    # ---------------- osso
    mlo, mhi = (-57, -14, -49), (57, 92, 34)
    dmand = caixa_eval(G, lambda x, y, z: A.smin(A.smin(A.mand_corpo(x, y, z), A.mand_ramo(x, y, z), 6.0),
                                                 A.envelope_alveolar(x, y, z, inf_env, dil=1.1), 3.0), mlo, mhi)
    log('mandíbula')
    if caso == 'terceiro-molar':
        # osso cobrindo o dente incluso (o dente fica dentro do corpo, atrás do segundo molar)
        dm8 = [d for d in ds if getattr(d, 'incluso', False)][0]
        lo, hi = dm8.caixa(5)
        cob = caixa_eval(G, lambda x, y, z: dm8._campo(*dm8.local(x, y, z)) - 1.2, lo, hi)
        cob = np.maximum(cob, Z + 9.0)   # sem osso acima da crista
        dmand = A.smin(dmand, cob, 2.0)
    xlo, xhi = (-60, -16, 3), (60, 72, 50.5)
    def fmax(x, y, z):
        d = A.smin(A.maxila(x, y, z), A.envelope_alveolar(x, y, z, sup, dil=1.1), 2.5)
        cav = np.minimum(A.seio(x, y, z), A.cavidade_nasal(x, y, z))
        cav = A.smax(cav, -A.conchas(x, y, z), 0.5)
        cav = A.smax(cav, -A.septo(x, y, z), 0.3)
        d = A.smax(d, -cav, 0.8)
        d = A.smax(d, -A.canal_incisivo(x, y, z), 0.3)
        return d
    dmax = caixa_eval(G, fmax, xlo, xhi)
    log('maxila')
    tlo, thi = (-66, 38, -6), (66, 97, 50.5)
    def fbase(x, y, z):
        dt = A.smax(A.temporal(x, y, z), -A.conduto_auditivo(x, y, z), 0.5)
        db = A.smax(A.base_media(x, y, z), -A.seio_esfenoidal(x, y, z), 0.5)
        return np.minimum(dt, db)
    dbase = caixa_eval(G, fbase, tlo, thi)
    dhy = caixa_eval(G, A.hioide, (-25, 34, -50), (25, 66, -38))
    dosso = np.minimum(np.minimum(dmand, dmax), np.minimum(dbase, dhy))
    log('base')
    # fratura: fenda oblíqua na parassínfise direita
    frat = None
    if caso == 'fratura':
        p0 = np.array([-10.2, 5.6, -24.0]); n = np.array([0.80, -0.50, 0.22]); n /= np.linalg.norm(n)
        dpl = (X - p0[0]) * n[0] + (Y - p0[1]) * n[1] + (Z - p0[2]) * n[2]
        lim = (Z < -6) & (np.hypot(X - p0[0], Y - p0[1]) < 20)
        frat = np.where(lim, np.abs(dpl) - 0.55, 50.0).astype(np.float32)
    # ---------------- profundidade dentro do osso e mapa de densidade
    massa = dosso < 0
    prof = ndi.distance_transform_edt(massa, sampling=h).astype(np.float32)
    log('distância')
    bp = ruido_bp(G.shape, 0.75, 2.0, 7)
    bp2 = ruido_bp(G.shape, 1.6, 4.0, 11)
    trab = 430 + 300 * np.tanh(1.5 * bp) + 90 * bp2 - 120 * ss(3.0, 9.0, prof)
    T = 1.15 + 1.9 * ss(-24, -38, Z) * (Y < 70) + 0.5 * ((np.abs(X) > 36) & (Y > 52) & (Z < 0))
    T = np.where(Z > 3, 0.85, T)
    cort = 1560 + 70 * bp2
    hu_osso = trab + (cort - trab) * ss(T + 0.45, T - 0.45, prof)
    del bp, bp2, trab, cort
    # ---------------- partes moles
    V = np.full(G.shape, -1000.0, np.float32)
    dpele = A.pele(X, Y, Z)
    dpele = A.smax(dpele, -A.narinas(X, Y, Z), 0.8)
    pintar(V, occ(dpele), 34.0)
    pele_in = occ(dpele + 0.5)
    dgord = A.gordura(X, Y, Z, dpele)
    pintar(V, occ(dgord) * pele_in, -92.0)
    dmus = A.musculos(X, Y, Z)
    pintar(V, occ(dmus) * pele_in, 52.0)
    log('partes moles')
    # ar: vias aéreas, cavidade nasal, seios, conduto
    zo_fn = lambda x, y: A.z_oral(np.abs(x), y, *A.CX.projetar(np.abs(x), y)[:2])
    zo = zo_fn(X, Y)
    dar = np.minimum(A.via_aerea(X, Y, Z), A.ar_oral(X, Y, Z, zo))
    dnas = np.minimum(A.seio(X, Y, Z), A.cavidade_nasal(X, Y, Z))
    dnas = A.smax(dnas, -A.conchas(X, Y, Z), 0.5); dnas = A.smax(dnas, -A.septo(X, Y, Z), 0.3)
    dar = np.minimum(dar, dnas)
    dar = np.minimum(dar, A.smax(A.seio_esfenoidal(X, Y, Z), 40.0 - Z, 1.0))
    dar = np.minimum(dar, A.conduto_auditivo(X, Y, Z))
    pintar(V, occ(dar), -1000.0)
    # mucosa da cavidade nasal e conchas (sem a mucosa do seio, que é fina)
    dcn = A.cavidade_nasal(X, Y, Z)
    muc = np.maximum(dcn, -dcn - 1.1)
    pintar(V, occ(muc) * occ(A.seio(X, Y, Z) * -1.0 - 0.0) * 0 + occ(muc) * (1 - occ(A.seio(X, Y, Z))), 45.0)
    pintar(V, occ(A.conchas(X, Y, Z)), 48.0)
    pintar(V, occ(A.palato_mole(X, Y, Z)), 46.0)
    # órbita e globo ocular (só no alto do volume)
    pintar(V, occ(A.orbita(X, Y, Z)), -80.0)
    pintar(V, occ(A.globo(X, Y, Z)), 18.0)
    log('ar')
    # ---------------- osso por cima
    aosso = occ(dosso)
    if frat is not None:
        aosso = aosso * (1 - occ(frat))
    pintar(V, aosso, hu_osso)
    dentro_osso = occ(dosso + 0.3)
    # seio esfenoidal e septos ficam como estão; canais
    for (P, r) in canais(caso):
        lo = np.min(P, 0) - r - 2.5; hi = np.max(P, 0) + r + 2.5
        dc = caixa_eval(G, lambda x, y, z: sd_tubo(x, y, z, P, r), lo, hi)
        pintar(V, occ(dc - 0.6) * (1 - occ(dc)) * dentro_osso, 1420.0)
        pintar(V, occ(dc) * dentro_osso, 28.0)
    # forame lingual (linha média) e canais nutrícios
    dl = caixa_eval(G, lambda x, y, z: sd_tubo(x, y, z, [(0, 12.5, -30.5), (0, 6.5, -29.0)], 0.5), (-3, 3, -34), (3, 16, -26))
    pintar(V, occ(dl) * dentro_osso, 40.0)
    log('canais')
    # ---------------- dentes
    for d in ds:
        lo, hi = d.caixa(2.0)
        sl = G.sub(lo, hi)
        x, y, z = G.pts_sub(sl)
        out, nuc, pol, esm = d.sdf(x, y, z)
        v = V[sl]; oss = dentro_osso[sl]
        # ligamento periodontal e lâmina dura (só onde há osso)
        a_, b_, c_ = d.local(x, y, z)
        raiz = c_ < 0.6
        pdl = out - 0.28
        lam = out - 0.95
        pintar(v, occ(lam) * (1 - occ(pdl)) * oss * raiz, 1480.0)
        pintar(v, occ(pdl) * oss * raiz, 70.0)
        if getattr(d, 'incluso', False):
            # folículo pericoronário escuro em volta da coroa
            fol = smax(out - 1.4, -c_ - 0.5, 0.5)
            pintar(v, occ(fol) * oss * (c_ > -0.5), 40.0)
        ao = occ(out); an = occ(nuc); ap = occ(pol)
        dentina = 1880 + 120 * np.clip(-nuc / 2.0, 0, 1)
        pintar(v, ao, dentina)
        pintar(v, ao * (1 - an) * esm, 2950.0)
        pintar(v, ap, 75.0)
        V[sl] = v
    log('dentes')
    meta = {}
    # ---------------- alterações de cada caso
    if caso == 'cisto':
        c = np.array([24.4, 27.6, -20.5]); r = np.array([5.3, 6.9, 5.6])
        sl = G.sub(c - r - 3, c + r + 3); x, y, z = G.pts_sub(sl)
        dc = sd_elip(x, y, z, c, r)
        dc = dc + 0.35 * np.sin(x * 1.3) * np.sin(y * 1.1) * 0.6
        v = V[sl]
        pintar(v, occ(dc - 0.9) * (1 - occ(dc)) * (v > 150), 1350.0)
        dente = np.zeros_like(v, bool)
        pintar(v, occ(dc) * (v < 2400), 22.0)
        V[sl] = v
        meta['alvo'] = c.tolist()
    if caso == 'implante':
        c = np.array([24.0, 27.3, 0.0])
        ax_ = np.array([0.04, 0.0, 1.0]); ax_ /= np.linalg.norm(ax_)
        base = np.array([23.6, 27.3, -10.2])   # plataforma na crista
        comp = 10.0; r = 2.05
        sl = G.sub(base - [7, 7, comp + 3], base + [7, 7, 11]); x, y, z = G.pts_sub(sl)
        u = (x - base[0]) * ax_[0] + (y - base[1]) * ax_[1] + (z - base[2]) * ax_[2]
        rx = x - base[0] - ax_[0] * u; ry = y - base[1] - ax_[1] * u; rz = z - base[2] - ax_[2] * u
        rr = np.sqrt(rx * rx + ry * ry + rz * rz)
        rosca = r + 0.28 * np.abs(((u * 1.25) % 1.0) - 0.5) * 2 - 0.14
        ri = np.where(u > -comp + 1.5, rosca, r * np.clip((u + comp) / 1.5, 0.25, 1.0))
        dimp = smax(rr - ri, np.maximum(-comp - u, u - 0.2), 0.3)
        # pilar e coroa metalocerâmica
        dpil = smax(rr - 1.6, np.maximum(-u, u - 4.0), 0.3)
        cor = smax(np.sqrt(((x - base[0]) / 5.4) ** 2 + ((y - base[1]) / 5.0) ** 2) * 5.0 - 5.0, np.maximum(1.8 - u, u - 9.6), 0.8)
        v = V[sl]
        # halo escuro (endurecimento do feixe) em volta do metal
        pintar(v, occ(dimp - 0.5) * (1 - occ(dimp)) * (v > 150), 150.0)
        pintar(v, occ(dimp), 3400.0)
        pintar(v, occ(dpil), 3300.0)
        pintar(v, occ(cor), 3250.0)
        V[sl] = v
        # raias: no plano axial, partindo do metal
        zz = G.z; ks = np.where((zz > base[2] - comp - 1) & (zz < base[2] + 10))[0]
        XX, YY = np.meshgrid(G.x, G.y)
        dx = XX - base[0]; dy = YY - base[1]; rad = np.hypot(dx, dy); th = np.arctan2(dy, dx)
        for k in ks:
            zk = zz[k]
            amp = 1.0 if zk < base[2] + 0.2 else 0.75
            s = (np.cos(th * 7 + 0.4) * 0.5 + np.cos(th * 2 - 0.3) * 0.9 + np.cos(th * 13 + 1.1) * 0.25)
            raia = s * 820 * amp * np.exp(-rad / 12.0) * (rad > 2.6) * ss(36.0, 22.0, rad)
            sl2 = V[k]
            m = sl2 < 3000
            sl2[m] = np.clip(sl2[m] + raia[m], -1000, 3000)
        meta['alvo'] = [base[0], base[1], base[2] - 5.0]
    if caso == 'seio':
        # sinusite odontogênica à esquerda: espessamento da mucosa, nível líquido e lesão no ápice do 26
        lo, hi = (8, 8, 18), (34, 52, 50); sl = G.sub(lo, hi); x, y, z = G.pts_sub(sl)
        ds_ = A.seio(x, y, z)
        v = V[sl]
        espessa = 3.0 + 4.0 * ss(30, 22, z)
        pintar(v, occ(ds_) * (1 - occ(ds_ + espessa)), 30.0)
        pintar(v, occ(ds_) * (z < 29.5), 18.0)
        V[sl] = v
        d26 = [d for d in ds if d.nome == 'supE6'][0]
        ap = d26.O - d26.c * (d26.R - 0.6) + d26.a * 0.0 - d26.b * 0.8
        sl = G.sub(ap - 6, ap + 6); x, y, z = G.pts_sub(sl)
        dl_ = sd_elip(x, y, z, ap, (3.0, 3.2, 3.4))
        v = V[sl]; pintar(v, occ(dl_) * (v < 2400), 25.0); V[sl] = v
        meta['alvo'] = [21.5, 30.0, 27.0]
    if caso == 'terceiro-molar':
        meta['alvo'] = [-30.5, 50.5, -14.0]
    if caso == 'fratura':
        meta['alvo'] = [-10.0, 5.0, -22.0]
    log('caso')
    # efeito de volume parcial do aparelho
    V = ndi.gaussian_filter(V, 0.55)
    return G, V, meta

def curva_pano():
    meia = [(0, 1.6), (3.6, 1.9), (9.1, 3.9), (14.1, 7.4), (18.3, 12.1), (21.2, 18.8), (24.4, 27.3), (27.0, 37.6), (28.8, 47.2),
            (32.0, 55.0), (36.4, 61.0), (40.4, 67.0), (43.2, 73.5), (45.0, 80.0)]
    C = A.Curva(meia, 0.5).C
    return [[round(float(a), 2), round(float(b), 2)] for a, b in C]

if __name__ == '__main__':
    caso = sys.argv[1] if len(sys.argv) > 1 else 'normal'
    G, V, meta = montar(caso)
    np.save(f'/tmp/vol_{caso}.npy', V.astype(np.float32))
    meta.update({'caso': caso, 'shape': list(G.shape), 'h': G.h, 'o': [float(G.x[0]), float(G.y[0]), float(G.z[0])]})
    json.dump(meta, open(f'/tmp/vol_{caso}.json', 'w'))
    print('ok', G.shape, V.min(), V.max())
