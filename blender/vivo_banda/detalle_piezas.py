# uv run -q --with numpy --with pillow --with scipy python -I detalle_piezas.py     (after texturas.py and detalle_rugosidad.py,
#                                                                                   and scripts/vivo-detalle-hornear.mjs volcar)
# The geometry of the detail repair, built into the cast's own meshes (same primitive, same material, no new draw call):
#   manager  eyes rebuilt on the spheres detalle_pintar.py fitted (sculpt/ojos.json, so the gaze is the same): a clean ball, pupil
#            and wet highlight; a heavy upper lid with one crisp edge; a lower lid that closes the socket. The old eye is drawn back
#            inside the ball, not cut out.
#   Héctor   a lip ring through the lower lip at the mouth's corner; the jacket's studs as small domes (sculpt/hector-botones.bin) on
#            flattened bumps; detalle_malla.py's repaired positions.
# Reads mallas/<file>-<mesh>-*.bin, writes mallas/<file>-<mesh>.nuevo-*.bin (plus luz: the old vertex whose baked light each new one
# takes, and factor on that light), and sal/<q>-{color,movil,orm,normal}.png with the new pieces' paint in free atlas blocks
# (scripts/lib/atlas-detalle.json lists them). Run texturas.py again before a second run: it paints over sal/.
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree

S = 2048
MALLAS = {'manager': [('reparto', 'manager_v5'), ('parada-brazos', 'manager_v5_cuerpo')],
          'hector': [('reparto', 'hector_v5'), ('parada-brazos', 'hector_v5'), ('parada-brazos', 'hector_v5_cuerpo')],
          'diego': [('reparto', 'diego_v5'), ('parada-brazos', 'diego_v5_cuerpo')],
          'alejandro': [('reparto', 'alejandro_v5'), ('parada-brazos', 'alejandro_v5_cuerpo')]}
OJOS_MALLAS = {'manager': MALLAS['manager'], 'diego': MALLAS['diego'], 'alejandro': MALLAS['alejandro']}
OJO_BLOQUES = dict(piel0=104, piel1=88, ojo=64, pupila=32, brillo=32, raya=32)
BLOQUES = {'manager': dict(OJO_BLOQUES), 'hector': dict(boton=64, aro=64, **OJO_BLOQUES),
           'diego': dict(OJO_BLOQUES), 'alejandro': dict(OJO_BLOQUES)}
LAMPARA = np.array([-0.25, 0.62, -0.75]); LAMPARA /= np.linalg.norm(LAMPARA)
# the way stop 2's camera looks at the manager, in bind space (from below, from the viewer's right): a turn about y, then about x
_g, _c = -0.389, -0.275
MIRADA = (np.array([[1, 0, 0], [0, np.cos(_c), -np.sin(_c)], [0, np.sin(_c), np.cos(_c)]])
          @ np.array([[np.cos(_g), 0, np.sin(_g)], [0, 1, 0], [-np.sin(_g), 0, np.cos(_g)]]))
# the ring: where it enters (the mouth line) and leaves (under the lower lip), front view, metres
BOCA_ARRIBA, BOCA_ABAJO = np.array([2.0945, 1.5268]), np.array([2.0945, 1.5108])
ARO_R, ARO_r, ARO_GIRO = 0.0095, 0.0022, np.radians(48)


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Malla:
    def __init__(self, archivo, nombre):
        self.base = f'mallas/{archivo}-{nombre}'
        f = lambda k, t: np.fromfile(f'{self.base}-{k}.bin', t)
        self.pos = f('pos', np.float32).reshape(-1, 3).astype(float); self.nor = f('nor', np.float32).reshape(-1, 3).astype(float)
        self.uv = f('uv', np.float32).reshape(-1, 2); self.idx = f('idx', np.uint32).reshape(-1, 3)
        self.joints = f('joints', np.uint8).reshape(-1, 4); self.weights = f('weights', np.float32).reshape(-1, 4)
        self.cabeza = json.load(open(self.base + '.json'))['cabeza']
        self.n0 = len(self.pos)
        self.luz = np.arange(self.n0); self.factor = np.ones(self.n0)
        self.partes = []

    def pegar(self, pos, nor, uv, tris, joints, weights, luz, factor=None):
        base = len(self.pos) + sum(len(p[0]) for p in self.partes)
        self.partes.append((pos, nor, uv, tris + base, joints, weights, luz, np.ones(len(pos)) if factor is None else factor))

    def guardar(self):
        junta = lambda i, viejo: np.concatenate([viejo] + [p[i] for p in self.partes])
        for k, a, t in (('pos', junta(0, self.pos), np.float32), ('nor', junta(1, self.nor), np.float32), ('uv', junta(2, self.uv), np.float32),
                        ('idx', junta(3, self.idx), np.uint32), ('joints', junta(4, self.joints), np.uint8),
                        ('weights', junta(5, self.weights), np.float32), ('luz', junta(6, self.luz), np.int32), ('factor', junta(7, self.factor), np.float32)):
            a.astype(t).tofile(f'{self.base}.nuevo-{k}.bin')
        print('MALLA', self.base, self.n0, '->', len(junta(0, self.pos)), 'vertices,', len(self.idx), '->', len(junta(3, self.idx)), 'triangles')

    def parche(self, datos, normales):
        """detalle_malla.py's rows (old position, new position, new normal), matched by position."""
        d, i = cKDTree(datos[:, :3]).query(self.pos, distance_upper_bound=0.0006)
        k = np.isfinite(d)
        self.pos[k] = datos[i[k], 3:6]
        if normales: self.nor[k] = datos[i[k], 6:9]

    def frente(self, q, radio=0.02, pos=None, tris=None, idx=None, zlim=-0.6):
        """The front-most z of the surface at each (x, y) of q, nan where there is none."""
        idx = self.idx if idx is None else idx
        T = (self.pos if pos is None else pos)[idx if tris is None else idx[tris]]
        lo, hi = q.min(0) - radio, q.max(0) + radio
        k = (T[:, :, 0].max(1) > lo[0]) & (T[:, :, 0].min(1) < hi[0]) & (T[:, :, 1].max(1) > lo[1]) & (T[:, :, 1].min(1) < hi[1]) & (T[:, :, 2].min(1) < zlim)
        a, b, c = T[k, 0], T[k, 1], T[k, 2]
        den = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
        den = np.where(np.abs(den) < 1e-14, np.nan, den)
        z = np.full(len(q), np.nan)
        for i, (x, y) in enumerate(q):
            wb = ((x - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (y - a[:, 1])) / den
            wc = ((b[:, 0] - a[:, 0]) * (y - a[:, 1]) - (x - a[:, 0]) * (b[:, 1] - a[:, 1])) / den
            wa = 1 - wb - wc
            m = (wa >= -1e-7) & (wb >= -1e-7) & (wc >= -1e-7)
            if m.any(): z[i] = (wa * a[:, 2] + wb * b[:, 2] + wc * c[:, 2])[m].min()
        return z


def luz_cercana(M, pos, nor, donde, radio=0.025):
    """For each new vertex, the old vertex among `donde` that is near and faces the same way."""
    d, i = cKDTree(M.pos[donde]).query(pos, k=min(48, len(donde)))
    nota = d + (1 - (M.nor[donde][i] * nor[:, None, :]).sum(-1)) * 0.02 + np.where(d > radio, 1, 0)
    return donde[i[np.arange(len(pos)), nota.argmin(1)]]


def rejilla(P, afuera, cerrada=False):
    """A (rows, columns, 3) grid as positions, normals and triangles facing `afuera` (a function of positions)."""
    nf, nc = P.shape[:2]
    n = nc if cerrada else nc - 1
    a = (np.arange(nf - 1)[:, None] * nc + np.arange(n)[None, :]).ravel()
    b = (np.arange(nf - 1)[:, None] * nc + (np.arange(n)[None, :] + 1) % nc).ravel()
    tris = np.r_[np.c_[a, a + nc, b], np.c_[b, a + nc, b + nc]]
    p = P.reshape(-1, 3)
    cara = np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]])
    hacia = afuera(p)
    if (cara * hacia[tris[:, 0]]).sum() < 0: tris = tris[:, ::-1]; cara = -cara
    nor = np.zeros_like(p)
    for k in range(3): np.add.at(nor, tris[:, k], cara)
    plano = np.linalg.norm(nor, axis=1) < 1e-12
    nor[plano] = hacia[plano]
    return p, unit(nor), tris


# ---- paint: free atlas blocks, one per piece
def bloques(q):
    ocupado = ndimage.binary_dilation(np.load(f'sculpt/{q}-texel.npz')['C'], iterations=4)
    sal = {}
    for nombre, lado in BLOQUES[q].items():
        u = ndimage.uniform_filter(ocupado.astype(np.float32), lado, origin=-(lado // 2), mode='constant', cval=1)
        ys, xs = np.nonzero(u < 1e-6)
        x, y = int(xs[0]), int(ys[0])
        sal[nombre] = (x, y, lado)
        ocupado[y:y + lado, x:x + lado] = True
    return sal


class Pintura:
    def __init__(self, q):
        self.q = q
        self.m = {k: np.array(Image.open(f'sal/{q}-{k}.png').convert('RGB'), np.float32) / 255 for k in ('color', 'movil', 'orm', 'normal')}
        self.bloques = bloques(q)
        print('BLOQUES', q, self.bloques)

    def uv(self, nombre, st):
        """st in 0..1 inside the block, 6 texels from its edge so a small mip level reads no neighbour."""
        x, y, lado = self.bloques[nombre]
        return (np.array([x, y]) + 6 + np.clip(st, 0, 1) * (lado - 12)) / S

    def pintar(self, nombre, color, movil, rug, metal=0.0, ao=1.0):
        """color and movil: a colour, or a function of the block's st grid."""
        x, y, lado = self.bloques[nombre]
        t = (np.arange(lado) + 0.5 - 6) / (lado - 12)
        st = np.stack(np.meshgrid(t, t), -1).reshape(-1, 2)
        for k, v in (('color', color), ('movil', movil), ('orm', np.array([ao, rug, metal])), ('normal', np.array([0.5, 0.5, 1.0]))):
            a = v(st) if callable(v) else np.broadcast_to(v, (lado * lado, 3))
            self.m[k][y:y + lado, x:x + lado] = a.reshape(lado, lado, 3)

    def guardar(self):
        for k, a in self.m.items():
            Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(f'sal/{self.q}-{k}.png')


def campo(xy, color):
    """A smooth quadratic colour field fitted to the samples, outliers weighted down (as detalle_pintar.py)."""
    base = lambda p: np.c_[np.ones(len(p)), p[:, 0], p[:, 1], p[:, 0] ** 2, p[:, 0] * p[:, 1], p[:, 1] ** 2]
    o = xy.mean(0); e = xy.std() or 1
    A = base((xy - o) / e); w = np.ones(len(A))
    for _ in range(8):
        c = np.linalg.lstsq(A * w[:, None], color * w[:, None], rcond=None)[0]
        res = np.linalg.norm(A @ c - color, axis=1); w = np.minimum(1, 0.03 / np.maximum(res, 1e-9))
    lo, hi = np.quantile(color, .03, axis=0), np.quantile(color, .97, axis=0)
    return lambda p: np.clip(base((p - o) / e) @ c, lo, hi)


# ---- the manager's eyes
def proyeccion(P, C, color, movil, piel, campos, caja=None, zcut=-0.68):
    """The face's own skin as seen from the front, on a grid: what a new piece of skin paints itself with, so no border shows.
    Where the front-most texel there is not skin (eyeball, brow, nose), the fitted field `campos` stands in."""
    H = 0.0006
    x0, y0, nx, ny = (1.14, 1.50, int(0.38 / H), int(0.24 / H)) if caja is None else caja
    k = np.flatnonzero(C.ravel() & (P[..., 2].ravel() < zcut))
    p = P.reshape(-1, 3)[k]
    i, j = ((p[:, 0] - x0) / H).astype(int), ((p[:, 1] - y0) / H).astype(int)
    m = (i >= 0) & (i < nx) & (j >= 0) & (j < ny)
    i, j, k, z = i[m], j[m], k[m], p[m, 2]
    orden = np.argsort(-z)  # the front-most written last
    quien = np.full((ny, nx), -1)
    quien[j[orden], i[orden]] = k[orden]
    hay = (quien >= 0) & piel.ravel()[quien]
    X, Y = np.meshgrid(x0 + (np.arange(nx) + 0.5) * H, y0 + (np.arange(ny) + 0.5) * H)
    XY = np.c_[X.ravel(), Y.ravel()]
    sal = []
    for a, campo_ in zip((color, movil), campos):
        base = campo_(XY).reshape(ny, nx, 3)
        g = np.where(hay[..., None], a.reshape(-1, 3)[quien], base)
        peso = ndimage.gaussian_filter(hay.astype(float), 2.5)[..., None]
        g = base + (ndimage.gaussian_filter((g - base) * hay[..., None], (2.5, 2.5, 0)) / np.maximum(peso, 1e-3)) * np.clip(peso * 2, 0, 1)
        sal.append(g)

    def leer(cual, q):
        fx, fy = np.clip((q[:, 0] - x0) / H - 0.5, 0, nx - 1.001), np.clip((q[:, 1] - y0) / H - 0.5, 0, ny - 1.001)
        a, b = fx.astype(int), fy.astype(int); u, v = (fx - a)[:, None], (fy - b)[:, None]
        g = sal[cual]
        return (g[b, a] * (1 - u) + g[b, a + 1] * u) * (1 - v) + (g[b + 1, a] * (1 - u) + g[b + 1, a + 1] * u) * v
    return leer


def normales_suaves(M, pos, pasos=12):
    """The old surface's normals from its geometry, welded across UV seams and averaged over neighbours."""
    _, de = np.unique(np.round(pos * 1e5).astype(np.int64), axis=0, return_inverse=True)
    de = de.ravel(); n = de.max() + 1
    T = de[M.idx]
    cara = np.cross(pos[M.idx[:, 1]] - pos[M.idx[:, 0]], pos[M.idx[:, 2]] - pos[M.idx[:, 0]])
    nor = np.zeros((n, 3))
    for k in range(3): np.add.at(nor, T[:, k], cara)
    nor = unit(nor)
    for _ in range(pasos):
        suma = nor.copy()
        for a, b in ((0, 1), (1, 2), (2, 0)):
            np.add.at(suma, T[:, a], nor[T[:, b]]); np.add.at(suma, T[:, b], nor[T[:, a]])
        nor = unit(suma)
    if (nor[de][:, 2] * (pos[:, 2] < -1.2)).sum() > 0: nor = -nor
    return nor[de]


NARIZ = np.array([1.3325, 1.580])


def esfera_nariz(M, centro=NARIZ):
    r = np.hypot(*(M.pos[:, :2] - np.asarray(centro)).T)
    k = (r < 0.028) & (M.pos[:, 2] < M.pos[r < 0.012, 2].min() + 0.025)
    p = M.pos[k]
    sol = np.linalg.lstsq(np.c_[2 * p, np.ones(len(p))], (p ** 2).sum(1), rcond=None)[0]
    o = sol[:3]
    return o, float(np.sqrt(sol[3] + o @ o))


def ojos_manager(mallas, pintura):
    E = json.load(open('sculpt/ojos.json'))
    z = np.load('sculpt/manager-texel.npz'); P, K, C = z['P'], z['K'], z['C']
    color, movil = pintura.m['color'].copy(), pintura.m['movil'].copy()
    mx, mn = color.max(-1), color.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-6)
    piel = C & (K == 1) & (color[..., 0] == mx) & (mx > 0.35) & (sat > 0.25) & (P[..., 2] < -0.66)
    nariz = np.hypot(P[..., 0] - 1.3315, P[..., 1] - 1.575) < 0.045
    # the desktop skin a little less waxy, all of the face so no border shows (the eyes keep their gloss)
    cara = C & (K == 1) & (np.abs(pintura.m['orm'][..., 1] - 0.56) < 0.03)
    pintura.m['orm'][..., 1][ndimage.binary_dilation(cara, iterations=2)] = 0.74

    def muestras(e, desde, hasta, arriba):
        r = np.hypot(P[..., 0] - e['c'][0], P[..., 1] - e['c'][1])
        lado = P[..., 1] > e['c'][1] + 0.008 if arriba else P[..., 1] < e['c'][1] - 0.004
        k = piel & ~nariz & lado & (r > e['Ro'] + desde) & (r < e['Ro'] + hasta)
        xy = P[k][:, :2] - e['c']
        return campo(xy, color[k]), campo(xy, movil[k]), int(k.sum())

    blanco_ref = C & (K == 1) & (mx > 0.6) & (sat < 0.15) & (np.hypot(P[..., 0] - E[0]['c'][0], P[..., 1] - 1.6) < 0.035)
    blanco = np.median(color[blanco_ref], axis=0); blanco_m = np.median(movil[blanco_ref], axis=0)
    negro = C & (K == 1) & (mx < 0.2) & (np.hypot(P[..., 0] - E[0]['pupila'][0], P[..., 1] - E[0]['pupila'][1]) < 0.012)
    pupila = np.median(color[negro], axis=0)
    W = 0.072  # half the side of the square of (x, y) round an eye that a skin or ball block spans
    st_de = lambda e, p: (p[:, :2] - e['c']) / (2 * W) + 0.5
    tapa_media = np.mean([e['tapa'] for e in E], axis=0)

    def ojo_blanco(tono):
        def f(st):
            d = (st - 0.5) * 2 * W
            bajo = np.polyval([tapa_media[0], 0, tapa_media[2]], d[:, 0]) - (E[0]['c'][1] + d[:, 1])  # under the lid line
            dentro = E[0]['Ro'] - np.hypot(d[:, 0], d[:, 1])
            sombra = (1 - 0.3 * np.clip(1 - bajo / 0.014, 0, 1)) * (1 - 0.14 * np.clip(1 - dentro / 0.012, 0, 1))
            tinte = 1 - np.clip(1 - dentro / 0.012, 0, 1)[:, None] * np.array([0.0, 0.035, 0.05])
            return tono * sombra[:, None] * tinte
        return f

    pintura.pintar('ojo', ojo_blanco(blanco), ojo_blanco(np.minimum(1, blanco_m * 1.02)), 0.1)
    pintura.pintar('pupila', pupila, pupila, 0.06)
    pintura.pintar('brillo', np.array([1.0, 1.0, 1.0]), np.array([1.0, 1.0, 1.0]), 0.06)
    raya = None
    for n, e in enumerate(E):
        arr, abj = muestras(e, 0.004, 0.02, True), muestras(e, 0.004, 0.018, False)
        print('OJO', n, 'skin samples', arr[2], abj[2])

        def campo_f(cual, arr=arr, abj=abj, e=e):
            def f(q):
                d = q - e['c']
                w = suave(-0.012, 0.02, d[:, 1])[:, None]
                return abj[cual](d) * (1 - w) + arr[cual](d) * w
            return f
        cerca_ = P[..., 0] > 1.3315 if e['c'][0] > 1.3315 else P[..., 0] <= 1.3315
        leer = proyeccion(P, C & cerca_, color, movil, piel & ~nariz, (campo_f(0), campo_f(1)))
        piel_f = lambda cual, e=e, leer=leer: lambda st: leer(cual, e['c'] + (st - 0.5) * 2 * W)
        rho = np.hypot(P[..., 0] - e['c'][0], P[..., 1] - e['c'][1])
        ao = float(np.median(pintura.m['orm'][..., 0][piel & ~nariz & (rho > e['Ro'] + 0.004) & (rho < e['Ro'] + 0.018)]))
        print('OJO', n, 'skin occlusion', round(ao, 3))
        pintura.pintar(f'piel{n}', piel_f(0), piel_f(1), 0.66, ao=ao)
        # white of the old eye left on the face round the outline (it showed as a sliver at the outer corner) turns to skin
        viejo_ = C & (K == 1) & (P[..., 2] < -0.68) & (rho < e['Ro'] + 0.014) & (mx > 0.3) & (sat < 0.3) & (P[..., 1] < e['c'][1] + 0.03)
        for cual, nombre_ in enumerate(('color', 'movil')):
            pintura.m[nombre_][viejo_] = leer(cual, P[viejo_][:, :2])
        if raya is None:
            raya = arr[0](np.array([[0.0, 0.01]]))[0] * np.array([0.5, 0.42, 0.4]); raya_m = arr[1](np.array([[0.0, 0.01]]))[0] * np.array([0.5, 0.42, 0.4])
            pintura.pintar('raya', raya, raya_m, 0.62)

    on, Rn = esfera_nariz(mallas[0])  # fitted on the full mesh: the simplified body has too few vertices there
    for M, fino in zip(mallas, (1.0, 0.4)):
        NC = lambda n: max(8, int(round(n * fino)))
        tex = np.array(Image.open('sal/manager-color.png').convert('RGB'), np.float32) / 255
        M.parche(np.fromfile('sculpt/manager-parche.bin', np.float32).reshape(-1, 9).astype(float), normales=False)
        antes = M.pos.copy()  # the face as it was: the new lids lie on it
        nor_antes = normales_suaves(M, antes)
        # the face's own skin, without brows, moustache and nose: what a new piece of skin may lie on
        ij = (M.uv % 1 * tex.shape[0]).astype(int)
        cv = tex[ij[:, 1], ij[:, 0]]
        es_piel = (cv[:, 0] == cv.max(1)) & (cv.max(1) > 0.35) & (cv.max(1) - cv.min(1) > 0.25 * cv.max(1))
        es_piel &= np.linalg.norm(antes - on, axis=1) > Rn + 0.004
        de_piel = es_piel[M.idx].all(1)
        # the old eye goes back inside the new ball
        for e in E:
            o, R, c, Ro = np.array(e['o']), e['R'], np.array(e['c']), e['Ro']
            v = M.pos - o; d = np.linalg.norm(v, axis=1)
            rho = np.hypot(*(M.pos[:, :2] - c).T)
            k = (M.pos[:, 2] < o[2] - 0.01) & (d < R + 0.008) & (rho < Ro + 0.0015)
            k &= ~((np.hypot(M.pos[:, 0] - 1.3315, M.pos[:, 1] - 1.575) < 0.04) & (d > R + 0.0025))  # the nose
            w = suave(Ro + 0.0015, Ro - 0.003, rho[k])
            nd = d[k] * (1 - w) + np.minimum(d[k], R - 0.007) * w
            M.pos[k] = o + unit(v[k]) * nd[:, None]
        cuello = np.flatnonzero((M.joints == M.cabeza).any(1) & (M.pos[:, 2] < -0.68) & (np.abs(M.pos[:, 1] - 1.62) < 0.12) & (np.abs(M.pos[:, 0] - 1.33) < 0.17))

        for n, e in enumerate(E):
            o, R, c, Ro = np.array(e['o']), e['R'], np.array(e['c']), e['Ro']
            a_t, b_t, c_t = e['tapa']
            linea = lambda x: a_t * (x - c[0]) ** 2 + b_t * (x - c[0]) + c_t
            ux, uy, _ = e['pupila']; ur = 0.017
            # past the sphere's rim the surface goes on back, under the face's skin (stopping at its equator, it stood out as a flat arc)
            esfera = lambda x, y, r: np.stack([x, y, o[2] - np.sqrt(np.maximum(r * r - (x - o[0]) ** 2 - (y - o[1]) ** 2, 0))
                                              + 6 * np.maximum(np.hypot(x - o[0], y - o[1]) - r, 0)], -1)
            fuera = lambda p, o=o: unit(p - o)
            # the ball rides rigidly: one weight set, the mean of the skin round the eye
            anillo_v = cuello[np.abs(np.hypot(*(M.pos[cuello, :2] - c).T) - Ro - 0.008) < 0.006]
            todos = np.bincount(M.joints[anillo_v].ravel(), M.weights[anillo_v].ravel(), minlength=256)
            mejores = np.argsort(todos)[::-1][:4]
            pj, pw = mejores.astype(np.uint8), todos[mejores] / todos[mejores].sum()

            def poner(P3, bloque, st, rigida, afuera=fuera, cerrada=True):
                p, nor, tris = rejilla(P3, afuera, cerrada)
                if not rigida:  # toward the border a new piece of skin shades as the face under it
                    bajo_ = cuello[es_piel[cuello]]
                    w_ = suave(Ro + 0.0008, Ro + 0.0055, np.hypot(*(p[:, :2] - c).T))[:, None]
                    nor = unit(nor * (1 - w_) + nor_antes[bajo_[cKDTree(antes[bajo_]).query(p)[1]]] * w_)
                    # and none of it shows through the side of the nose
                    v_ = p - on; d_ = np.linalg.norm(v_, axis=1)
                    k_ = (d_ < Rn + 0.0025) & (p[:, 2] < on[2])
                    p[k_] = on + v_[k_] * (np.minimum(d_[k_], Rn - 0.0015) / d_[k_])[:, None]
                if rigida: j, w = np.tile(pj, (len(p), 1)), np.tile(pw, (len(p), 1))
                else:
                    cerca = cuello[cKDTree(M.pos[cuello]).query(p)[1]]
                    j, w = M.joints[cerca], M.weights[cerca]
                M.pegar(p, nor, pintura.uv(bloque, st(p) if st else np.full((len(p), 2), 0.5)), tris, j, w, luz_cercana(M, p, nor, cuello, 0.04))

            def disco(cx, cy, radio, r, anillos, sectores):
                t = np.linspace(0, 2 * np.pi, sectores, endpoint=False)
                rr = np.linspace(radio * 0.001, radio, anillos)
                return esfera(cx + rr[:, None] * np.cos(t), cy + rr[:, None] * np.sin(t), r)

            poner(disco(c[0], c[1], Ro + 0.003, R, NC(20), NC(72)), 'ojo', lambda p: st_de(e, p), True)
            poner(disco(ux, uy, ur, R + 0.0007, NC(6), NC(56)), 'pupila', None, True)
            poner(disco(ux + 0.0062, uy - 0.0048, 0.0036, R + 0.0014, 3, NC(20)), 'brillo', None, True)

            # upper lid: from its line up over the ball and into the forehead
            Rm, Rl = Ro + 0.0065, R + 0.0046
            xx = np.linspace(c[0] - Rm, c[0] + Rm, 400)
            cabe = linea(xx) < c[1] + np.sqrt(np.maximum(Rm ** 2 - (xx - c[0]) ** 2, 0))
            x0, x1 = xx[cabe][0], xx[cabe][-1]
            x = x0 + (x1 - x0) * (1 - np.cos(np.linspace(0, np.pi, NC(64)))) / 2
            abajo = linea(x); arriba = np.maximum(c[1] + np.sqrt(np.maximum(Rm ** 2 - (x - c[0]) ** 2, 0)), abajo)
            t = np.linspace(0, 1, NC(18))[:, None]
            Y = abajo + (arriba - abajo) * t; X = np.broadcast_to(x, Y.shape)
            # the skin the lid comes down onto, as one smooth height field: where the brow or dark paint leaves a hole it is filled
            # from beside it. Asked point by point, yes or no, the lid's border jumped in and out of the face (a nick under the brow)
            H, m_ = 0.0008, Rm + 0.004
            lado = int(2 * m_ / H) + 1
            G = c - m_ + H * np.stack(np.meshgrid(np.arange(lado), np.arange(lado)), -1).reshape(-1, 2)
            g = M.frente(G, pos=antes, tris=de_piel)
            hueco = ~(g <= M.frente(G, pos=antes) + 0.003)  # nothing there, or only skin behind something else
            _, (iy, ix) = ndimage.distance_transform_edt(hueco.reshape(lado, lado), return_indices=True)
            suelo = ndimage.gaussian_filter(g.reshape(lado, lado)[iy, ix], 3)
            def meter(p):
                """Past the outline the lid goes down: at the sides it rolls in toward the ball, over the forehead it comes down onto
                the face and lies on it, its border just under."""
                q = p.reshape(-1, 3)
                rho = np.hypot(q[:, 0] - c[0], q[:, 1] - c[1])
                rueda = q[:, 2] + 0.016 * suave(Ro + 0.0012, Rm, rho) ** 1.5
                piel = ndimage.map_coordinates(suelo, ((q[:, :2] - c + m_) / H).T[::-1], order=1, mode='nearest')
                hay = suave(o[2] + 0.012, o[2] - 0.004, piel)  # none of it where the face has gone back behind the ball
                piel = piel - 0.0013 + 0.0036 * suave(Rm - 0.0016, Rm, rho)
                piel = q[:, 2] + (piel - q[:, 2]) * suave(Ro - 0.001, Ro + 0.0032, rho)
                arriba_ = suave(c[1] + 0.012, c[1] + 0.032, q[:, 1]) * hay
                q[:, 2] = rueda + (piel - rueda) * arriba_
                return p
            tapa = meter(esfera(X, Y, Rl))
            if fino == 1.0:  # no nick: asked point by point the lid folded by 16-29 mm between neighbours, on the smooth field by 8
                alto = tapa[..., 1] > c[1] + 0.012
                pliegue = max(np.abs(np.diff(tapa[..., 2], 2, axis=0))[alto[1:-1]].max(), np.abs(np.diff(tapa[..., 2], 2))[alto[:, 1:-1]].max())
                print('PARPADO', n, 'sharpest fold', round(float(pliegue) * 1000, 1), 'mm')
                assert pliegue < 0.012, 'the lid jumps in depth: a nick'
            # none of the old face shows through it: under the lid the old skin goes back, to just past the outline. The flank under the
            # brow lies level with the ball's centre, and the camera sees it: left in place it stood out of the lid as a spur
            q = M.pos[:len(antes)]
            rho_ = np.hypot(*(q[:, :2] - c).T)
            k = np.flatnonzero((rho_ < Rm + 0.0006) & (q[:, 1] > linea(q[:, 0])) & (q[:, 2] < o[2] + 0.006) & (cv.max(1) > 0.35)
                               & (np.linalg.norm(antes - on, axis=1) > Rn + 0.004))
            w = suave(Rm + 0.0006, Rm - 0.0006, rho_[k]) * suave(0, 0.002, q[k, 1] - linea(q[k, 0]))
            q[k, 2] += w * np.maximum(meter(esfera(q[k, 0], q[k, 1], Rl))[:, 2] + 0.0025 - q[k, 2], 0)
            if fino == 1.0:  # seen as stop 2 sees it, no old skin stands in front of the lid
                p_, _, t_ = rejilla(tapa, fuera)
                gira = lambda v, piv=np.r_[c, -0.72]: (v - piv) @ MIRADA.T + piv
                dentro = (np.hypot(*(p_[:, :2] - c).T) < Rm - 0.001) & (p_[:, 1] > linea(p_[:, 0]) + 0.012)
                s_ = gira(p_[dentro])[:, :2]
                delante = int((M.frente(s_, pos=gira(M.pos[:len(antes)]), tris=de_piel) < M.frente(s_, pos=gira(p_), idx=t_) - 0.0003).sum())
                print('PARPADO', n, 'lid points with old skin in front', delante)
                assert not delante, 'the old face shows through the lid'
            poner(tapa, f'piel{n}', lambda p: st_de(e, p), False, cerrada=False)
            # its edge: a short bevel in skin, then the lid line turning in to the ball
            canto = []
            for dy, r in ((0.0, Rl), (-0.0009, Rl - 0.0007), (-0.0014, Rl - 0.0018), (-0.001, R + 0.0004)):
                canto.append(meter(esfera(x, abajo + dy, r)))
            sobre = lambda p: unit(np.c_[np.zeros(len(p)), -np.ones(len(p)) * 0.8, (p[:, 2] - o[2]) / R])
            poner(np.stack(canto[:3]), f'piel{n}', lambda p: st_de(e, p), False, afuera=sobre, cerrada=False)
            poner(np.stack(canto[2:]), 'raya', None, False, afuera=sobre, cerrada=False)

            # lower lid: a soft roll round the ball's lower half, its inner edge the eye's outline, its outer edge under the skin
            sube = np.arcsin(np.clip((linea(c[0] + Ro) - c[1]) / Ro, -1, 1)), np.arcsin(np.clip((linea(c[0] - Ro) - c[1]) / Ro, -1, 1))
            th = np.linspace(np.pi - sube[1] - 0.25, 2 * np.pi + sube[0] + 0.25, NC(80))
            filas = []
            for dr, r in ((-0.0012, R - 0.0006), (-0.0008, R + 0.0009), (0.0006, R + 0.0017), (0.0022, R + 0.0017), (0.0036, R + 0.0008),
                          (0.0044, R - 0.0012), (0.0042, R - 0.006)):
                q = c + (Ro + dr) * np.c_[np.cos(th), np.sin(th)]
                filas.append(esfera(q[:, 0], q[:, 1], r))
            poner(np.stack(filas), f'piel{n}', lambda p: st_de(e, p), False, afuera=lambda p: unit((p - o) * [1, 1, 1.6]), cerrada=False)
        M.guardar()


# the directions, in Héctor's bind space, the camera sees his eyes from (read from the page at stop 2, the same at 390 and 1440),
# and straight ahead
VISTAS = {'hector': ((-0.565, -0.201, -0.8), (0.0, 0.0, -1.0), (-0.35, -0.1, -0.93))}
ANG = np.linspace(-np.pi, np.pi, 90, endpoint=False) + np.pi / 90  # as detalle_pintar.py: the outline's angles


def contorno(e, angulo):
    return np.interp(angulo, ANG, e['borde'], period=2 * np.pi)


def abrir_ojo(M, e, n, antes, de_piel, es_piel, cuello, pintura, st_de, poner, disco, esfera, zcut):
    """A wide-open eye behind glasses: a clean ball on the old dome's own sphere, pupil, highlight and a thin soft rim of skin round
    its outline. No upper lid. The glasses are not touched."""
    o, R, c = np.array(e['o']), e['R'], np.array(e['c'])
    ux, uy, ur = e['pupila']
    nariz_c = np.array([2.1215, 1.60])
    peso = (M.weights * (M.joints == M.cabeza)).sum(1)
    d = np.linalg.norm(antes - o, axis=1)
    rho = np.hypot(*(antes[:, :2] - c).T)
    r_v = contorno(e, np.arctan2(antes[:, 1] - c[1], antes[:, 0] - c[0]))
    cerca = (rho < r_v + 0.01) & (antes[:, 2] < o[2] - 0.02)
    # one bone carries the ball, the skin and the glasses round it, so no pose of the clips changes what is in front of what
    assert (peso[cerca] > 0.99).all(), 'the eye region is not all head'
    delante = cerca & (d >= R + 0.0025)  # in front of the ball: the glasses (and the nose)
    domo = np.flatnonzero((rho < r_v) & (np.abs(d - R) < 0.0022) & (antes[:, 2] < o[2] - 0.02) & ~es_piel)
    assert len(domo) > 50, 'no old eye to take the light from'
    piel_v = cuello[es_piel[cuello]]
    primera = len(M.partes)

    def cabeza_(p):
        j = np.zeros((len(p), 4), np.uint8); j[:, 0] = M.cabeza
        w = np.zeros((len(p), 4)); w[:, 0] = 1
        return j, w

    def pegar(p, nor, tris, bloque, st, donantes):
        M.pegar(p, nor, pintura.uv(bloque, st), tris, *cabeza_(p), luz_cercana(M, p, nor, donantes, 0.04))

    th = np.linspace(-np.pi, np.pi, 96, endpoint=False)
    rumbo, r = np.c_[np.cos(th), np.sin(th)], contorno(e, th)
    s = np.linspace(0.001, 1, 18)[:, None]
    q = c + (s * (r + 0.0012))[..., None] * rumbo
    p, nor, tris = rejilla(esfera(q[..., 0], q[..., 1], R), lambda p: unit(p - o), True)
    pegar(p, nor, tris, 'ojo', st_de(e, p), domo)
    for radio, cx, cy, alto, anillos, lados, bloque in ((ur, ux, uy, 0.0007, 6, 56, 'pupila'),
                                                        (0.0036, ux + 0.0062, uy - 0.0048, 0.0014, 3, 20, 'brillo')):
        p, nor, tris = rejilla(disco(cx, cy, radio, R + alto, anillos, lados), lambda p: unit(p - o), True)
        pegar(p, nor, tris, bloque, np.full((len(p), 2), 0.5), domo)

    # the rim: a low roll over the ball's edge, then down under the skin round it
    H, m_ = 0.0008, e['Ro'] + 0.016
    lado = int(2 * m_ / H) + 1
    G = c - m_ + H * np.stack(np.meshgrid(np.arange(lado), np.arange(lado)), -1).reshape(-1, 2)
    sin_nariz = ~((np.hypot(*(antes[:, :2] - nariz_c).T) < 0.048) & (antes[:, 2] < o[2] - R + 0.012))
    g = M.frente(G, pos=antes, tris=de_piel & sin_nariz[M.idx].all(1), zlim=zcut + 0.3)
    hueco = ~np.isfinite(g)
    _, (iy, ix) = ndimage.distance_transform_edt(hueco.reshape(lado, lado), return_indices=True)
    suelo = ndimage.gaussian_filter(g.reshape(lado, lado)[iy, ix], 4)
    filas = []
    for dr, alto in ((-0.0012, -0.0008), (-0.0004, 0.0004), (0.0007, 0.0009)):
        q = c + (r + dr)[:, None] * rumbo
        filas.append(esfera(q[:, 0], q[:, 1], R + alto))
    # then it lies down on the skin and slips just under it: a rim that dived through the skin drew a hard line, like a bag
    for dr, sobre in ((0.0024, None), (0.0042, -0.0003), (0.0056, 0.0009)):
        q = c + (r + dr)[:, None] * rumbo
        piel_z = ndimage.map_coordinates(suelo, ((q - c + m_) / H).T[::-1], order=1, mode='nearest')
        bola_z = esfera(q[:, 0], q[:, 1], R)[:, 2]
        if sobre is None:  # half way from the ball's edge to the skin
            z = (filas[-1][:, 2] + np.clip(piel_z, bola_z - 0.008, bola_z + 0.018)) / 2
        else:
            z = np.clip(piel_z + sobre, bola_z - 0.012, bola_z + 0.018)
        filas.append(np.c_[q, z])
    P3 = np.stack(filas)
    # and it stays behind whatever of the frame it passes under
    atras = antes[delante]
    cerca_de = cKDTree(atras[:, :2]).query_ball_point(P3[..., :2].reshape(-1, 2), 0.004)
    tope = np.array([atras[i, 2].max() + 0.0018 if i else -np.inf for i in cerca_de]).reshape(P3.shape[:2])
    P3[..., 2] = np.maximum(P3[..., 2], tope)
    p, nor, tris = rejilla(P3, lambda p: unit((p - o) * [1, 1, 1.6]), True)
    nor_antes = normales_suaves(M, antes)
    fuera = np.repeat([0, 0, 0, 0.4, 0.85, 1.0], len(th))[:, None]  # towards its edge the rim shades as the skin under it
    nor = unit(nor * (1 - fuera) + nor_antes[piel_v[cKDTree(antes[piel_v]).query(p)[1]]] * fuera)
    pegar(p, nor, tris, f'piel{n}', st_de(e, p), piel_v)

    # the old eye goes back behind the new ball; what stands in front of it (the glasses) stays where it was
    v = M.pos - o; dv = np.linalg.norm(v, axis=1)
    rho_ = np.hypot(*(M.pos[:, :2] - c).T)
    rr = contorno(e, np.arctan2(M.pos[:, 1] - c[1], M.pos[:, 0] - c[0]))
    k = (peso > 0.5) & (M.pos[:, 2] < o[2] - 0.02) & (rho_ < rr + 0.004) & (dv < R + 0.0022) & (dv > R - 0.02)
    w = suave(rr[k] + 0.004, rr[k] + 0.001, rho_[k])
    M.pos[k] = o + unit(v[k]) * (dv[k] * (1 - w) + np.minimum(dv[k], R - 0.006) * w)[:, None]
    assert np.array_equal(M.pos[delante], antes[delante]), 'the glasses moved'

    # in place of the lid's checks: the ball never through the glasses, and nothing old in front of the ball as the camera sees it
    nuevas = M.partes[primera:]
    base = sum(len(x[0]) for x in M.partes[:primera]) + M.n0
    P_n = np.concatenate([x[0] for x in nuevas]); T_n = np.concatenate([x[3] for x in nuevas]) - base
    F = antes[delante]
    z_n = M.frente(F[:, :2], pos=P_n, idx=T_n, zlim=0)
    hondo = z_n - F[:, 2]
    print('OJO ABIERTO', n, 'points in front of the ball', len(F), 'closest clearance %.1f mm' % (np.nanmin(hondo) * 1000))
    assert not (hondo < 0.001).any(), 'the ball goes through the glasses'
    t = np.linspace(-np.pi, np.pi, 180, endpoint=False)
    s = np.sqrt(np.linspace(0.002, 1, 40))[:, None]
    q = (c + (s * (contorno(e, t) - 0.0015))[..., None] * np.c_[np.cos(t), np.sin(t)]).reshape(-1, 2)
    bola = esfera(q[:, 0], q[:, 1], R)
    cara = es_piel | (d < R + 0.0022)  # not the glasses
    # nor the nose, which stands well in front of the ball and rightly covers its inner corner from the camera's side
    cara &= ~((np.hypot(*(antes[:, :2] - nariz_c).T) < 0.048) & (antes[:, 2] < o[2] - R + 0.012))
    viejos = M.idx[cara[M.idx].all(1)]
    for vista in VISTAS['hector']:
        w_ = -unit(np.array(vista)); u_ = unit(np.cross([0, 1, 0], w_)); gira = lambda a: a @ np.stack([u_, np.cross(w_, u_), w_]).T
        s_ = gira(bola)
        z_v = M.frente(s_[:, :2], pos=gira(M.pos), idx=viejos, zlim=np.inf)
        mal = z_v < s_[:, 2] - 0.0003
        print('OJO ABIERTO', n, 'view', vista, 'ball points with old face in front', int(mal.sum()), 'of', len(mal))
        assert not mal.any(), 'the old face shows in front of the eye'


def ojos(q, mallas, pintura):
    E = json.load(open(f'sculpt/ojos-{q}.json'))['ojos']
    zcut = json.load(open(f'sculpt/ojos-{q}.json'))['zcut']
    nariz = np.mean([e['c'] for e in E], axis=0); nariz[1] -= 0.033
    on, Rn = esfera_nariz(mallas[0], nariz)
    z = np.load(f'sculpt/{q}-texel.npz'); P, K, C = z['P'], z['K'], z['C']
    color, movil = pintura.m['color'].copy(), pintura.m['movil'].copy()
    mx, mn = color.max(-1), color.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-6)
    piel = C & (K == 1) & (color[..., 0] == mx) & (mx > 0.35) & (sat > 0.25) & (P[..., 2] < zcut)
    W = max(0.072, max(e['Ro'] for e in E) + 0.02)
    st_de = lambda e, p: (p[:, :2] - e['c']) / (2 * W) + 0.5

    def muestras(e, desde, hasta, arriba):
        r = np.hypot(P[..., 0] - e['c'][0], P[..., 1] - e['c'][1])
        lado = P[..., 1] > e['c'][1] + 0.008 if arriba else P[..., 1] < e['c'][1] - 0.004
        k = piel & lado & (r > e['Ro'] + desde) & (r < e['Ro'] + hasta)
        xy = P[k][:, :2] - e['c']
        return campo(xy, color[k]), campo(xy, movil[k]), int(k.sum())

    blanco_ref = C & (K == 1) & (P[..., 2] < zcut) & (mx > 0.6) & (sat < 0.15)
    blanco_ref &= np.hypot(P[..., 0] - E[0]['c'][0], P[..., 1] - E[0]['c'][1]) < E[0]['Ro'] * 0.65
    assert blanco_ref.sum() > 20, f'{q}: no white eye samples'
    blanco = np.median(color[blanco_ref], axis=0); blanco_m = np.median(movil[blanco_ref], axis=0)
    negro_ref = C & (K == 1) & (P[..., 2] < zcut) & (mx <= 0.22)
    negro_ref &= np.hypot(P[..., 0] - E[0]['pupila'][0], P[..., 1] - E[0]['pupila'][1]) < E[0]['pupila'][2] * 0.6
    assert negro_ref.sum() > 10, f'{q}: no pupil samples'
    pupila = np.median(color[negro_ref], axis=0)
    W0 = W

    def ojo_blanco(tono):
        def f(st):
            d = (st - 0.5) * 2 * W0
            bajo = np.polyval([np.mean([e['tapa'][0] for e in E]), 0, np.mean([e['tapa'][2] for e in E])], d[:, 0]) - (E[0]['c'][1] + d[:, 1])
            radio = contorno(E[0], np.arctan2(d[:, 1], d[:, 0])) if 'borde' in E[0] else E[0]['Ro']
            dentro = radio - np.hypot(d[:, 0], d[:, 1])
            sombra = (1 - 0.3 * np.clip(1 - bajo / 0.014, 0, 1)) * (1 - 0.14 * np.clip(1 - dentro / 0.012, 0, 1))
            tinte = 1 - np.clip(1 - dentro / 0.012, 0, 1)[:, None] * np.array([0.0, 0.035, 0.05])
            return tono * sombra[:, None] * tinte
        return f

    # the open ball is big and faces the sky: as glossy as the others it mirrors the street and doubles the highlight
    brillante = 'borde' not in E[0]
    pintura.pintar('ojo', ojo_blanco(blanco), ojo_blanco(np.minimum(1, blanco_m * 1.02)), 0.12 if brillante else 0.42)
    pintura.pintar('pupila', pupila, pupila, 0.06 if brillante else 0.42)
    pintura.pintar('brillo', np.array([1.0, 1.0, 1.0]), np.array([1.0, 1.0, 1.0]), 0.06)
    raya = None
    for e in E:
        arr, abj = muestras(e, 0.004, 0.02, True), muestras(e, 0.004, 0.018, False)
        assert arr[2] > 20 and abj[2] > 20, f'{q}: no skin around the eye'

        def campo_f(cual, arr=arr, abj=abj, e=e):
            def f(p):
                d = p - e['c']
                w = suave(-0.012, 0.02, d[:, 1])[:, None]
                return abj[cual](d) * (1 - w) + arr[cual](d) * w
            return f
        caja = (e['c'][0] - W, e['c'][1] - W, int(2 * W / 0.0006), int(2 * W / 0.0006))
        leer = proyeccion(P, C & (P[..., 2] < zcut), color, movil, piel, (campo_f(0), campo_f(1)), caja=caja, zcut=zcut)
        piel_f = lambda cual, e=e, leer=leer: lambda st: leer(cual, e['c'] + (st - 0.5) * 2 * W)
        rho = np.hypot(P[..., 0] - e['c'][0], P[..., 1] - e['c'][1])
        ao = float(np.median(pintura.m['orm'][..., 0][piel & (rho > e['Ro'] + 0.004) & (rho < e['Ro'] + 0.018)]))
        pintura.pintar(f'piel{E.index(e)}', piel_f(0), piel_f(1), 0.66, ao=ao)
        if raya is None:
            raya = arr[0](np.array([[0.0, 0.01]]))[0] * np.array([0.5, 0.42, 0.4])
            raya_m = arr[1](np.array([[0.0, 0.01]]))[0] * np.array([0.5, 0.42, 0.4])
            pintura.pintar('raya', raya, raya_m, 0.62)

    abierto = 'borde' in E[0]  # rider option: a wide-open eye with no upper lid (detalle_pintar.py's ojos_abiertos)
    for M, fino in zip(mallas, (1.0, 0.3 if q == 'diego' else 0.1)):
        NC = lambda n: max(6 if q == 'alejandro' and fino < 0.2 else 8, int(round(n * fino)))
        tex = np.array(Image.open(f'sal/{q}-color.png').convert('RGB'), np.float32) / 255
        parche = Path(f'sculpt/{q}-parche.bin')
        # Héctor's was applied by hector(), which builds on the same mesh before this
        if parche.exists() and not abierto: M.parche(np.fromfile(parche, np.float32).reshape(-1, 9).astype(float), normales=False)
        antes = M.pos.copy()
        nor_antes = normales_suaves(M, antes)
        ij = (M.uv % 1 * tex.shape[0]).astype(int)
        cv = tex[ij[:, 1], ij[:, 0]]
        es_piel = (cv[:, 0] == cv.max(1)) & (cv.max(1) > 0.35) & (cv.max(1) - cv.min(1) > 0.25 * cv.max(1))
        de_piel = es_piel[M.idx].all(1)
        xmin, xmax = min(e['c'][0] - e['Ro'] for e in E), max(e['c'][0] + e['Ro'] for e in E)
        ymin, ymax = min(e['c'][1] - e['Ro'] for e in E), max(e['c'][1] + e['Ro'] for e in E)
        cabeza = (M.joints == M.cabeza).any(1)
        cuello = np.flatnonzero(cabeza & (M.pos[:, 2] < zcut + 0.12) & (M.pos[:, 0] > xmin - 0.025) & (M.pos[:, 0] < xmax + 0.025)
                                & (M.pos[:, 1] > ymin - 0.025) & (M.pos[:, 1] < ymax + 0.025))
        assert len(cuello) > 20, f'{q}: no head weights around the eyes'
        for e in E:
            if abierto: continue
            o, R, c, Ro = np.array(e['o']), e['R'], np.array(e['c']), e['Ro']
            v = M.pos - o; d = np.linalg.norm(v, axis=1)
            rho = np.hypot(*(M.pos[:, :2] - c).T)
            k = (M.pos[:, 2] < o[2] - 0.01) & (d < R + 0.008) & (rho < Ro + 0.0015)
            w = suave(Ro + 0.0015, Ro - 0.003, rho[k])
            nd = d[k] * (1 - w) + np.minimum(d[k], R - 0.007) * w
            M.pos[k] = o + unit(v[k]) * nd[:, None]

        for n, e in enumerate(E):
            o, R, c, Ro = np.array(e['o']), e['R'], np.array(e['c']), e['Ro']
            a_t, b_t, c_t = e['tapa']
            linea = lambda x: a_t * (x - c[0]) ** 2 + b_t * (x - c[0]) + c_t
            ux, uy, ur = e['pupila']
            Rm, Rl = Ro + 0.0065, R + 0.0046
            extension = 6 * min(1.0, Rl / Rm)
            esfera = lambda x, y, r: np.stack([x, y, o[2] - np.sqrt(np.maximum(r * r - (x - o[0]) ** 2 - (y - o[1]) ** 2, 0))
                                              + extension * np.maximum(np.hypot(x - o[0], y - o[1]) - r, 0)], -1)
            fuera = lambda p, o=o: unit(p - o)
            anillo_v = cuello[np.abs(np.hypot(*(M.pos[cuello, :2] - c).T) - Ro - 0.008) < 0.006]
            assert len(anillo_v) > 3, f'{q}: no weights at the eye rim'
            todos = np.bincount(M.joints[anillo_v].ravel(), M.weights[anillo_v].ravel(), minlength=256)
            mejores = np.argsort(todos)[::-1][:4]
            pj, pw = mejores.astype(np.uint8), todos[mejores] / todos[mejores].sum()

            def poner(P3, bloque, st, rigida, afuera=fuera, cerrada=True):
                p, nor, tris = rejilla(P3, afuera, cerrada)
                if not rigida:
                    bajo_ = cuello[es_piel[cuello]]
                    w_ = suave(Ro + 0.0008, Ro + 0.0055, np.hypot(*(p[:, :2] - c).T))[:, None]
                    nor = unit(nor * (1 - w_) + nor_antes[bajo_[cKDTree(antes[bajo_]).query(p)[1]]] * w_)
                    v_ = p - on; d_ = np.linalg.norm(v_, axis=1)
                    k_ = (d_ < Rn + 0.0025) & (p[:, 2] < on[2])
                    p[k_] = on + v_[k_] * (np.minimum(d_[k_], Rn - 0.0015) / np.maximum(d_[k_], 1e-12))[:, None]
                if rigida: j, w = np.tile(pj, (len(p), 1)), np.tile(pw, (len(p), 1))
                else:
                    cerca = cuello[cKDTree(M.pos[cuello]).query(p)[1]]
                    j, w = M.joints[cerca], M.weights[cerca]
                M.pegar(p, nor, pintura.uv(bloque, st(p) if st else np.full((len(p), 2), 0.5)), tris, j, w,
                        luz_cercana(M, p, nor, cuello, 0.04))

            def disco(cx, cy, radio, r, anillos, sectores):
                t = np.linspace(0, 2 * np.pi, sectores, endpoint=False)
                rr = np.linspace(radio * 0.001, radio, anillos)
                return esfera(cx + rr[:, None] * np.cos(t), cy + rr[:, None] * np.sin(t), r)

            if abierto:
                abrir_ojo(M, e, n, antes, de_piel, es_piel, cuello, pintura, st_de, poner, disco, esfera, zcut)
                continue
            poner(disco(c[0], c[1], Ro + 0.003, R, NC(20), NC(72)), 'ojo', lambda p: st_de(e, p), True)
            poner(disco(ux, uy, ur, R + 0.0007, NC(6), NC(56)), 'pupila', None, True)
            poner(disco(ux + 0.0062, uy - 0.0048, 0.0036, R + 0.0014, 3, NC(20)), 'brillo', None, True)

            xx = np.linspace(c[0] - Rm, c[0] + Rm, 400)
            cabe = linea(xx) < c[1] + np.sqrt(np.maximum(Rm ** 2 - (xx - c[0]) ** 2, 0))
            x0, x1 = xx[cabe][0], xx[cabe][-1]
            x = x0 + (x1 - x0) * (1 - np.cos(np.linspace(0, np.pi, NC(64)))) / 2
            abajo = linea(x); arriba = np.maximum(c[1] + np.sqrt(np.maximum(Rm ** 2 - (x - c[0]) ** 2, 0)), abajo)
            t = np.linspace(0, 1, NC(18))[:, None]
            Y = abajo + (arriba - abajo) * t; X = np.broadcast_to(x, Y.shape)
            H, m_ = 0.0008, Rm + 0.004
            asiento = max(0.012, 2 * (Rm - Rl))
            lado = int(2 * m_ / H) + 1
            G = c - m_ + H * np.stack(np.meshgrid(np.arange(lado), np.arange(lado)), -1).reshape(-1, 2)
            g = M.frente(G, pos=antes, tris=de_piel, zlim=zcut + 0.3)
            frente = M.frente(G, pos=antes, zlim=zcut + 0.3)
            assert np.isfinite(g).any(), f'{q}: no face surface under the lid'
            hueco = ~(g <= frente + 0.003)
            _, (iy, ix) = ndimage.distance_transform_edt(hueco.reshape(lado, lado), return_indices=True)
            suelo = ndimage.gaussian_filter(g.reshape(lado, lado)[iy, ix], 10)

            def meter(p):
                q0 = p.reshape(-1, 3)
                rho0 = np.hypot(q0[:, 0] - c[0], q0[:, 1] - c[1])
                rueda = q0[:, 2] + 0.016 * suave(Ro + 0.0012, Rm, rho0) ** 1.5
                skin = ndimage.map_coordinates(suelo, ((q0[:, :2] - c + m_) / H).T[::-1], order=1, mode='nearest')
                hay = suave(o[2] + 0.012, o[2] - 0.004, skin)
                skin = skin - 0.0013 + 0.0036 * suave(Rm - 0.0016, Rm, rho0)
                skin = q0[:, 2] + (skin - q0[:, 2]) * suave(Ro - asiento, Ro + 0.0032, rho0)
                arriba_ = suave(c[1] + 0.012, c[1] + 0.032, q0[:, 1]) * hay
                q0[:, 2] = rueda + (skin - rueda) * arriba_
                return p

            tapa = meter(esfera(X, Y, Rl))
            tapa[..., 2] -= 0.002
            if fino == 1.0:
                alto = tapa[..., 1] > c[1] + 0.012
                pliegue = max(np.abs(np.diff(tapa[..., 2], 2, axis=0))[alto[1:-1]].max(), np.abs(np.diff(tapa[..., 2], 2))[alto[:, 1:-1]].max())
                print('PARPADO', q, n, 'sharpest fold', round(float(pliegue) * 1000, 1), 'mm')
                assert pliegue < 0.012, f'{q}: the lid jumps in depth'
            q0 = M.pos[:len(antes)]
            rho0 = np.hypot(*(q0[:, :2] - c).T)
            borde = max(0.012, Rm - Rl)
            bajo_linea = q0[:, 1] - linea(q0[:, 0])
            k = np.flatnonzero((rho0 < Rm + borde) & (bajo_linea > -borde) & es_piel)
            w = suave(Rm + borde, Rm - 0.0006, rho0[k]) * suave(-borde, 0.002, bajo_linea[k])
            q0[k, 2] += w * np.maximum(meter(esfera(q0[k, 0], q0[k, 1], Rl))[:, 2] + 0.012 - q0[k, 2], 0)
            if fino == 1.0:
                p_, _, t_ = rejilla(tapa, fuera)
                piv = np.r_[c, o[2]]
                gira = lambda v, piv=piv: (v - piv) @ MIRADA.T + piv
                dentro = (np.hypot(*(p_[:, :2] - c).T) < Rm - 0.001) & (p_[:, 1] > linea(p_[:, 0]) + 0.012)
                s_ = gira(p_[dentro])[:, :2]
                viejo = M.frente(s_, pos=gira(M.pos[:len(antes)]), tris=de_piel, zlim=zcut + 0.3)
                nuevo = M.frente(s_, pos=gira(p_), idx=t_, zlim=zcut + 0.3)
                bad = viejo < nuevo - 0.0005
                delante = int(bad.sum())
                print('PARPADO', q, n, 'lid points with old skin in front', delante)
                assert not delante, f'{q}: the old face shows through the lid'
            poner(tapa, f'piel{n}', lambda p: st_de(e, p), False, cerrada=False)
            canto = []
            for dy, r in ((0.0, Rl), (-0.0009, Rl - 0.0007), (-0.0014, Rl - 0.0018), (-0.001, R + 0.0004)):
                p_canto = meter(esfera(x, abajo + dy, r)); p_canto[..., 2] -= 0.002
                canto.append(p_canto)
            sobre = lambda p: unit(np.c_[np.zeros(len(p)), -np.ones(len(p)) * 0.8, (p[:, 2] - o[2]) / R])
            poner(np.stack(canto[:3]), f'piel{n}', lambda p: st_de(e, p), False, afuera=sobre, cerrada=False)
            poner(np.stack(canto[2:]), 'raya', None, False, afuera=sobre, cerrada=False)

            sube = np.arcsin(np.clip((linea(c[0] + Ro) - c[1]) / Ro, -1, 1)), np.arcsin(np.clip((linea(c[0] - Ro) - c[1]) / Ro, -1, 1))
            th = np.linspace(np.pi - sube[1] - 0.25, 2 * np.pi + sube[0] + 0.25, NC(80))
            filas = []
            for dr, r in ((-0.0012, R - 0.0006), (-0.0008, R + 0.0009), (0.0006, R + 0.0017), (0.0022, R + 0.0017), (0.0036, R + 0.0008),
                          (0.0044, R - 0.0012), (0.0042, R - 0.006)):
                xy = c + (Ro + dr) * np.c_[np.cos(th), np.sin(th)]
                filas.append(esfera(xy[:, 0], xy[:, 1], r))
            poner(np.stack(filas), f'piel{n}', lambda p: st_de(e, p), False,
                  afuera=lambda p: unit((p - o) * [1, 1, 1.6]), cerrada=False)
        # where the old vertices pushed back under the eyes were: the desktop's skin normals are read there, or the push shades as a dent
        hundidos = np.flatnonzero(np.abs(M.pos - antes).max(1) > 1e-6)
        np.c_[M.pos[hundidos], antes[hundidos]].astype(np.float32).tofile(f'{M.base}.hundidos.bin')
        M.guardar()


# ---- Héctor: studs and ring
def desapilar(M, original):
    """The reduction fused the old ring into the face, so pressed flat it left two and three layers fighting over the same place.
    What was behind something in the `original` mesh goes back under the skin, and the whole spot takes its phone light from the
    face round it (the shipped light follows the ring's old shape)."""
    cfg = json.load(open('sculpt/anillo.json'))
    c, R, co = np.array(cfg['centro'][:2]), cfg['radio'], cfg['coef']
    lejos = np.hypot(*(M.pos[:, :2] - c).T)
    cara = (M.joints == M.cabeza).any(1) & (M.pos[:, 2] < -0.9)
    v = np.flatnonzero(cara & (lejos < R + 0.002))
    delante = M.frente(original[v, :2], pos=original)
    tapados = v[original[v, 2] > delante + 0.0006]
    dx, dy = (M.pos[tapados, :2] - c).T
    piel = co[0] + co[1] * dx + co[2] * dy + co[3] * dx * dx + co[4] * dx * dy + co[5] * dy * dy
    M.pos[tapados, 2] = np.maximum(M.pos[tapados, 2], piel) + 0.0016
    # one smooth set of normals over the spot (the desktop's skin filter leaves it alone: atlas-detalle.json)
    todos = np.flatnonzero(cara & (lejos < R + 0.006))
    dx, dy = (M.pos[todos, :2] - c).T
    liso = unit(np.c_[co[1] + 2 * co[3] * dx + co[4] * dy, co[2] + co[4] * dx + 2 * co[5] * dy, -np.ones(len(todos))])
    w = suave(R + 0.006, R, lejos[todos])[:, None]
    M.nor[todos] = unit(M.nor[todos] * (1 - w) + liso * w)
    fuera = np.flatnonzero(cara & (lejos > R + 0.003) & (lejos < R + 0.07))
    M.luz[v] = luz_cercana(M, M.pos[v], M.nor[v], fuera, 0.05)
    print('ARO VIEJO', M.base, len(v), 'vertices,', len(tapados), 'hidden ones pushed back')


def hector(mallas, pintura):
    botones = np.fromfile('sculpt/hector-botones.bin', np.float32).reshape(-1, 8).astype(float)
    parche = np.fromfile('sculpt/hector-parche.bin', np.float32).reshape(-1, 9).astype(float)
    blanco = np.array([225, 223, 223]) / 255
    pintura.pintar('boton', blanco, blanco, 0.36)

    def metal(st):  # a phone draws the cast unlit: the metal is painted by the direction of the surface (sky above, one highlight)
        d = st * 2 - 1
        nx, ny = d[:, 0], -d[:, 1]
        n = unit(np.c_[nx, ny, -np.sqrt(np.clip(1 - nx * nx - ny * ny, 0.02, 1))])
        cara = np.clip(n @ LAMPARA, 0, 1)
        # bright, like silver: the phone multiplies this by the skin's dim light, and a darker paint read as a grey wire
        tono = 0.66 + 0.26 * cara ** 1.5 + 0.12 * np.clip(-n[:, 1], 0, 1) + 0.9 * cara ** 24
        return np.clip(tono[:, None] * np.array([0.96, 0.99, 1.05]), 0, 1)

    pintura.pintar('aro', np.array([228, 232, 238]) / 255, metal, 0.22, metal=1.0)

    for k, M in enumerate(mallas):
        original = M.pos.copy()
        M.parche(parche, normales=True)
        if k != 1: desapilar(M, original)  # parada-brazos' `hector_v5` is arms and hands only: the head is in the body
    # each stud goes to the mesh that holds the cloth under it
    arboles = [cKDTree(M.pos) for M in mallas[1:]]
    dist = np.array([a.query(botones[:, :3])[0] for a in arboles])
    de_quien = {0: np.arange(len(botones)), 1: np.flatnonzero(dist[0] <= dist[1]), 2: np.flatnonzero(dist[1] < dist[0])}

    for k, M in enumerate(mallas):
        # sides of a stud. The opening's file has a size budget: there a stud is one ring and a tip (more sides, fewer vertices)
        SEG = (10, 9, 6)[k]  # full cast, opening's arms (big at stop 1), opening's bodies
        arbol = cKDTree(M.pos)
        # the old bumps go flat under their domes, or their stretched triangles bite into them
        for b in botones:
            c, e, r = b[:3], b[3:6], b[6]
            v = np.array(arbol.query_ball_point(c, 0.015), int)
            if not len(v): continue
            d = M.pos[v] - c; h = d @ e; t = np.linalg.norm(d - h[:, None] * e, axis=1)
            m = (t < 1.5 * r) & (h > -0.0004) & (h < 2.6 * r)
            M.pos[v[m]] -= (h[m] + 0.0004)[:, None] * e
            M.nor[v[m]] = e
        arbol = cKDTree(M.pos)
        cuerpo = M.pos.copy()
        for i in de_quien[k]:
            b = botones[i]
            c, eje, radio, alto = b[:3], unit(b[3:6]), b[6] * 1.12, max(b[7] + 0.0005, b[6] * 0.55)
            if k == 2:  # the simplified body's surface is not the full one's: set the dome on it, along its axis
                v = np.array(arbol.query_ball_point(c, 0.05), int)
                T = M.idx[np.isin(M.idx, v).any(1)]
                a, e1, e2 = cuerpo[T[:, 0]], cuerpo[T[:, 1]] - cuerpo[T[:, 0]], cuerpo[T[:, 2]] - cuerpo[T[:, 0]]
                h = np.cross(eje, e2); det = (e1 * h).sum(1); det = np.where(np.abs(det) < 1e-12, np.nan, det)
                s = c - a; u = (s * h).sum(1) / det; qv = np.cross(s, e1); w = (qv @ eje) / det; t = (e2 * qv).sum(1) / det
                m = (u >= 0) & (w >= 0) & (u + w <= 1) & (np.abs(t) < 0.012)
                if m.any(): c = c + eje * t[m][np.argmin(np.abs(t[m]))]
            x = unit(np.cross([0, 1, 0] if abs(eje[1]) < 0.9 else [1, 0, 0], eje)); y = np.cross(eje, x)
            a = np.arange(SEG) / SEG * 2 * np.pi
            rad = np.cos(a)[:, None] * x + np.sin(a)[:, None] * y
            j = np.arange(SEG); s = (j + 1) % SEG
            if k == 0:
                p = np.concatenate([c + rad * radio - eje * 0.0012, c + rad * radio * 0.74 + eje * alto * 0.7, [c + eje * alto]])
                nor = np.concatenate([unit(rad + eje * 0.25), unit(rad * (0.72 / radio * alto) + eje * 0.7), [eje]])
                tris = np.concatenate([np.c_[j, s, SEG + j], np.c_[s, SEG + s, SEG + j], np.c_[SEG + j, SEG + s, np.full(SEG, 2 * SEG)]])
            else:
                # the ring rides above the cloth: sunk into it, only the tip showed, as a triangular shard
                p = np.concatenate([c + rad * radio + eje * alto * 0.35, [c + eje * alto]])
                nor = np.concatenate([unit(rad * 0.75 + eje * 0.66), [eje]])
                tris = np.c_[j, s, np.full(SEG, SEG)]
            cara = np.cross(p[tris[:, 1]] - p[tris[:, 0]], p[tris[:, 2]] - p[tris[:, 0]])
            if (cara * nor[tris[:, 0]]).sum() < 0: tris = tris[:, ::-1]
            v0 = int(arbol.query(c)[1])
            arriba = 0.66 + 0.34 * np.clip(nor[:, 1] * 0.62 - nor[:, 2] * 0.78, -0.6, 1)
            M.pegar(p, nor, np.tile(pintura.uv('boton', np.array([0.5, 0.5])), (len(p), 1)), tris,
                    np.tile(M.joints[v0], (len(p), 1)), np.tile(M.weights[v0], (len(p), 1)), np.full(len(p), v0), arriba)
        if k != 1:
            aro(M, pintura, 1.0 if k == 0 else 0.55)
        M.guardar()


def aro(M, pintura, fino):
    zA, zB = M.frente(np.stack([BOCA_ARRIBA, BOCA_ABAJO]))
    A, B = np.array([*BOCA_ARRIBA, zA]), np.array([*BOCA_ABAJO, zB])
    medio, cuerda = (A + B) / 2, unit(A - B)
    fuera = np.array([-np.sin(ARO_GIRO), 0, -np.cos(ARO_GIRO)])  # out of the face, turned to the corner's side so the hole reads
    fuera = unit(fuera - cuerda * (fuera @ cuerda))
    d = np.sqrt(max(ARO_R ** 2 - (np.linalg.norm(A - B) / 2) ** 2, 0))
    centro = medio + fuera * d
    eje = np.cross(cuerda, fuera)
    punto = lambda a: centro + ARO_R * (np.cos(a)[..., None] * fuera + np.sin(a)[..., None] * cuerda)
    # it must go through the skin: the wire's centre line changes side exactly twice
    a = np.linspace(0, 2 * np.pi, 181)[:-1]
    linea = punto(a)
    detras = linea[:, 2] > M.frente(linea[:, :2])
    cruces = int((detras != np.roll(detras, 1)).sum())
    print('ARO', M.base, 'crosses the skin', cruces, 'times; in front', f'{100 * (~detras).mean():.0f} %', 'centre', centro.round(4).tolist())
    assert cruces == 2, 'the ring does not go through the lip'
    cabeza = np.flatnonzero((M.joints == M.cabeza).any(1) & (np.linalg.norm(M.pos - centro, axis=1) < 0.06))
    v0 = cabeza[cKDTree(M.pos[cabeza]).query(medio)[1]]

    def st(n):  # the phone's painted metal is read by direction
        return pintura.uv('aro', np.c_[0.5 + 0.5 * n[:, 0], 0.5 - 0.5 * n[:, 1]] * 1.0)

    def poner(P, centros):
        p, nor, tris = rejilla(P, lambda q: unit(q - centros), cerrada=True)
        nor = unit(p - centros)
        M.pegar(p, nor, st(nor), tris, np.tile(M.joints[v0], (len(p), 1)), np.tile(M.weights[v0], (len(p), 1)), luz_cercana(M, p, nor, cabeza, 0.04))

    pasos, lados = int(48 * fino), int(14 * fino) + 1
    t = np.linspace(0, 2 * np.pi, pasos + 1)
    b = np.linspace(0, 2 * np.pi, lados, endpoint=False)
    c = punto(t); rad = unit(c - centro)
    anillo = c[:, None] + ARO_r * (np.cos(b)[None, :, None] * rad[:, None] + np.sin(b)[None, :, None] * eje)
    poner(anillo, np.repeat(c, lados, axis=0))
    bc = punto(np.array(-0.55))  # the bead, low on the front
    lat, lon = np.linspace(0, np.pi, int(12 * fino) + 1), np.linspace(0, 2 * np.pi, int(18 * fino), endpoint=False)
    m = np.stack([np.sin(lat)[:, None] * np.cos(lon), np.repeat(np.cos(lat)[:, None], len(lon), 1), np.sin(lat)[:, None] * np.sin(lon)], -1)
    bola = bc + ARO_r * 1.55 * m
    poner(bola, np.broadcast_to(bc, (bola.shape[0] * bola.shape[1], 3)))


# the old ring is baked into the sculpt's normal, occlusion and phone shading too: smooth skin over it there
def sin_aro_viejo(pintura):
    cfg = json.load(open('sculpt/anillo.json'))
    z = np.load('sculpt/hector-texel.npz'); P, K, C = z['P'], z['K'], z['C']
    c, R = np.array(cfg['centro']), cfg['radio']
    k = C & (K == 1) & (P[..., 2] < c[2] + 0.06)
    rr = np.hypot(P[..., 0] - c[0], P[..., 1] - c[1])
    corona = k & (rr > R + 0.008) & (rr < R + 0.022)
    color, movil, orm, normal = (pintura.m[n] for n in ('color', 'movil', 'orm', 'normal'))
    w = np.where(k, np.clip((R + 0.008 - rr) / 0.007, 0, 1), 0)[..., None]
    piel = corona & (color.max(-1) > 0.45)
    razon = np.median(movil[piel] / color[piel], axis=0)
    movil += (color * razon - movil) * w
    normal += (np.array([0.5, 0.5, 1.0]) - normal) * w
    orm[..., 0] += (np.median(orm[..., 0][piel]) - orm[..., 0]) * w[..., 0]
    # contact shadow where the new ring enters and leaves
    for p, f in ((BOCA_ARRIBA, 0.22), (BOCA_ABAJO, 0.32)):
        s = 1 - f * np.clip(1 - np.hypot((P[..., 0] - p[0] + 0.001) / 0.0052, (P[..., 1] - p[1]) / 0.0042), 0, 1)
        s = np.where(k, s, 1)[..., None]
        color *= s; movil *= s
    _, (iy, ix) = ndimage.distance_transform_edt(~C, return_indices=True)
    fuera = ~C & (w[iy, ix, 0] > 0)
    for a in (color, movil, orm, normal): a[fuera] = a[iy[fuera], ix[fuera]]


pm, ph = Pintura('manager'), Pintura('hector')
ojos_manager([Malla(*m) for m in MALLAS['manager']], pm)
sin_aro_viejo(ph)
h = [Malla(*m) for m in MALLAS['hector']]
hector(h, ph)
# his eyes only on the full cast, on the same mesh as the ring and studs: the opening's file has no room under its size cap
ojos('hector', h[:1], ph)
seleccion = sys.argv[1:] or ['diego', 'alejandro']
for q in seleccion:
    p = Pintura(q)
    ojos(q, [Malla(*m) for m in OJOS_MALLAS[q]], p)
    p.guardar()
pm.guardar(); ph.guardar()
aro_viejo = json.load(open('sculpt/anillo.json'))
(Path(__file__).resolve().parents[2] / 'scripts/lib/atlas-detalle.json').write_text(json.dumps(dict(
    bloques={q: {n: [x / S, y / S, l / S] for n, (x, y, l) in p.bloques.items()}
             for q, p in [('manager', pm), ('hector', ph)] + [(q, Pintura(q)) for q in seleccion]},
    liso={'hector': [*aro_viejo['centro'][:2], aro_viejo['radio']]})) + '\n')
