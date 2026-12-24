# The cargo sample (director round 2): one net cord and one strap rebuilt round and flat, the grey bag shaped under its cords.
# Same routing and colours. Run it on the dumps of the cargo file as it was BEFORE the sample (git show b1455bd:public/vivo/parada-carga.glb):
#   for n in carga_red carga_red_alien k3_bolsa; do GT=<gltf-transform dir> bun scripts/vivo-volcar.mjs <old.glb> $n <dumps>/$n; done
#   uv run --with numpy --with scipy python -I scripts/vivo-carga.py <dumps> <out>
#   GT=... bun scripts/vivo-injertar-malla.mjs <out> <copy of old.glb>
#   for t in d p; do bun scripts/vivo-horno-trasladar.ts <old.glb> <new.glb> exterior-horno-$t.bin <new.bin>; done
import json
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

DUMPS, SALIDA = sys.argv[1:3]
leer = lambda f, k: np.fromfile(f, "<f4").reshape(-1, k).astype(float)
indices = lambda f: np.fromfile(f, "<u4").reshape(-1, 3).astype(np.int64)
NODO_BOLSA = np.array([1.42, 2.182075, -0.65005])


def guardar(nombre, P, I, N=None, T=None, C=None):
    P.astype("<f4").tofile(f"{SALIDA}/{nombre}.POSITION.f32")
    I.astype("<u4").tofile(f"{SALIDA}/{nombre}.idx.u32")
    for a, v in (("NORMAL", N), ("TEXCOORD_0", T), ("COLOR_0", C)):
        if v is not None:
            v.astype("<f4").tofile(f"{SALIDA}/{nombre}.{a}.f32")


def soldar(P, d=1e4):
    _, primero, w = np.unique(np.round(P * d).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return primero, w.ravel()


def partes(I, w):
    e = np.concatenate([w[I][:, [0, 1]], w[I][:, [1, 2]], w[I][:, [2, 0]]])
    m = w.max() + 1
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (m, m)), directed=False)
    return lab[w]


def anillos(P, I, w):
    """The rings of a swept part, in order: breadth-first from one open end."""
    W = w[I]
    e = np.sort(np.concatenate([W[:, [0, 1]], W[:, [1, 2]], W[:, [2, 0]]]), 1)
    e = e[e[:, 0] != e[:, 1]]
    u, n = np.unique(e, axis=0, return_counts=True)
    vecinos = {}
    for a, b in u:
        vecinos.setdefault(a, set()).add(b)
        vecinos.setdefault(b, set()).add(a)
    borde = {}
    for a, b in u[n == 1]:
        borde.setdefault(a, set()).add(b)
        borde.setdefault(b, set()).add(a)
    inicio, pila = set(), [next(iter(borde))]
    while pila:
        v = pila.pop()
        if v not in inicio:
            inicio.add(v)
            pila += borde[v]
    visto, frente, filas = set(inicio), sorted(inicio), []
    while frente:
        filas.append(frente)
        frente = sorted({b for a in frente for b in vecinos[a]} - visto)
        visto |= set(frente)
    donde = {w[i]: i for i in range(len(P))}
    return [np.array([donde[v] for v in f]) for f in filas]


def curva(c, pasadas=3, partes_por_tramo=4):
    """The centre line, its elbows eased and resampled (Catmull-Rom); the ends stay."""
    c = c.copy()
    for _ in range(pasadas):
        c[1:-1] = 0.5 * c[1:-1] + 0.25 * (c[:-2] + c[2:])
    e = np.concatenate([c[:1], c, c[-1:]])
    sal = []
    for i in range(1, len(e) - 2):
        p0, p1, p2, p3 = e[i - 1:i + 3]
        for t in np.arange(partes_por_tramo) / partes_por_tramo:
            sal.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    sal.append(e[-2])
    return np.array(sal)


unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def barrer(c, seccion, eje):
    """Sweeps the closed 2D `seccion` (with its 2D normals) along `c`; `eje` is the first section axis at each point, or None to
    carry it along without twist."""
    pts, nors = seccion
    t = unit(np.gradient(c, axis=0))
    u = np.zeros_like(c)
    previo = unit(np.cross(t[0], [0, 1, 0] if abs(t[0, 1]) < 0.9 else [1, 0, 0]))
    for i in range(len(c)):
        a = previo if eje is None else eje[i]
        u[i] = previo = unit(a - t[i] * (a @ t[i]))
    v = np.cross(t, u)
    k, n = len(pts), len(c)
    P = (c[:, None] + u[:, None] * pts[None, :, :1] + v[:, None] * pts[None, :, 1:]).reshape(-1, 3)
    N = unit(u[:, None] * nors[None, :, :1] + v[:, None] * nors[None, :, 1:]).reshape(-1, 3)
    I = []
    for i in range(n - 1):
        for j in range(k):
            a, b, d, e = i * k + j, i * k + (j + 1) % k, (i + 1) * k + j, (i + 1) * k + (j + 1) % k
            I += [(a, b, e), (a, e, d)]
    # ends closed, facing along the line
    for i, sentido in ((0, -1), (n - 1, 1)):
        base = len(P)
        P = np.concatenate([P, P[i * k:(i + 1) * k], c[i:i + 1]])
        N = np.concatenate([N, np.repeat(t[i:i + 1] * sentido, k + 1, 0)])
        for j in range(k):
            tri = (base + j, base + (j + 1) % k, base + k)
            I.append(tri if sentido > 0 else tri[::-1])
    return P, N, np.array(I)


def redondo(r, lados=10):
    a = np.arange(lados) / lados * 2 * np.pi
    d = np.stack([np.cos(a), np.sin(a)], 1)
    return d * r, d


def plano(ancho, grueso, radio=0.0022, por_esquina=4):
    pts, nors = [], []
    for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        cx, cy = sx * (ancho / 2 - radio), sy * (grueso / 2 - radio)
        for a in np.linspace(k * np.pi / 2, (k + 1) * np.pi / 2, por_esquina):
            nors.append((np.cos(a), np.sin(a)))
            pts.append((cx + radio * np.cos(a), cy + radio * np.sin(a)))
    return np.array(pts), np.array(nors)


def sin_parte(P, I, lab, cual):
    quedan = lab != cual
    nuevo = np.full(len(P), -1)
    nuevo[quedan] = np.arange(quedan.sum())
    return quedan, nuevo[I[quedan[I[:, 0]]]]


def parte_de(P, I, lab, lo_z, hi_z, x_ancho=1.0):
    """The part running across the truck whose z range is the one asked for."""
    for c in np.unique(lab):
        q = P[lab == c]
        if abs(q[:, 2].min() - lo_z) < 0.02 and abs(q[:, 2].max() - hi_z) < 0.02 and np.ptp(q[:, 0]) > x_ancho:
            return c
    raise SystemExit(f"no part with z {lo_z}..{hi_z}")


informe = {}

# ---- the net: the cord across the front of both bags
P = leer(f"{DUMPS}/carga_red/carga_red-0.POSITION.f32", 3)
Nr = leer(f"{DUMPS}/carga_red/carga_red-0.NORMAL.f32", 3)
I = indices(f"{DUMPS}/carga_red/carga_red-0.idx.u32")
_, w = soldar(P)
lab = partes(I, w)
hilo = parte_de(P, I, lab, -0.71, -0.60)
sub = np.nonzero(lab == hilo)[0]
de = np.full(len(P), -1)
de[sub] = np.arange(len(sub))
filas = anillos(P[sub], de[I[lab[I[:, 0]] == hilo]], soldar(P[sub])[1])
centro = np.array([P[sub][f].mean(0) for f in filas])
c = curva(centro)
cp, cn, ci = barrer(c, redondo(0.007), None)
hilo_nuevo, hilo_viejo = c, centro
quedan, resto = sin_parte(P, I, lab, hilo)
red_p, red_n = np.concatenate([P[quedan], cp]), np.concatenate([Nr[quedan], cn])
red_i = np.concatenate([resto, ci + quedan.sum()])
guardar("red", red_p, red_i, red_n)
giro = lambda q: np.degrees(np.arccos(np.clip((unit(np.diff(q, axis=0))[1:] * unit(np.diff(q, axis=0))[:-1]).sum(1), -1, 1)))
def desvio(nueva, vieja):
    a, b = vieja[:-1], vieja[1:] - vieja[:-1]
    d = []
    for q in nueva:
        t = np.clip(((q - a) * b).sum(1) / np.maximum((b * b).sum(1), 1e-12), 0, 1)
        d.append(np.linalg.norm(a + b * t[:, None] - q, axis=1).min())
    return round(float(max(d)) * 1000, 1)


informe["cord"] = {"off_old_line_mm": desvio(c, centro), "rings": len(filas), "sharpest_turn_deg": [round(float(giro(centro).max()), 1), round(float(giro(c).max()), 1)], "sides": [6, 10]}

# ---- the strap over the alien (the one nearer the stop 3 camera)
P2 = leer(f"{DUMPS}/carga_red_alien/carga_red_alien-0.POSITION.f32", 3)
N2 = leer(f"{DUMPS}/carga_red_alien/carga_red_alien-0.NORMAL.f32", 3)
I2 = indices(f"{DUMPS}/carga_red_alien/carga_red_alien-0.idx.u32")
crudo = np.fromfile(f"{DUMPS}/carga_red_alien/carga_red_alien-0.COLOR_0.f32", "<f4")
C2 = crudo.reshape(len(P2), -1).astype(float)
_, w2 = soldar(P2)
lab2 = partes(I2, w2)
cinta = parte_de(P2, I2, lab2, 0.27, 0.33)
sub = np.nonzero(lab2 == cinta)[0]
de = np.full(len(P2), -1)
de[sub] = np.arange(len(sub))
filas = anillos(P2[sub], de[I2[lab2[I2[:, 0]] == cinta]], soldar(P2[sub])[1])
centro, ejes, anchos = [], [], []
for f in filas:
    q = P2[sub][f]
    m = q.mean(0)
    _, _, vt = np.linalg.svd(q - m)
    eje = vt[0] if not ejes or vt[0] @ ejes[-1] > 0 else -vt[0]
    centro.append(m)
    ejes.append(eje)
    anchos.append(np.ptp((q - m) @ eje))
centro, ejes = np.array(centro), np.array(ejes)
c = curva(centro, pasadas=2)
s = np.linspace(0, 1, len(c))
eje = unit(np.stack([np.interp(s, np.linspace(0, 1, len(ejes)), ejes[:, k]) for k in range(3)], 1))
ancho = float(np.median(anchos))
tp, tn, ti = barrer(c, plano(ancho, 0.006), eje)
quedan, resto = sin_parte(P2, I2, lab2, cinta)
# the source colour varies along the strap: keep it ring by ring
por_aro = np.array([C2[sub][f].mean(0) for f in filas])
a_lo_largo = np.stack([np.interp(s, np.linspace(0, 1, len(por_aro)), por_aro[:, k]) for k in range(C2.shape[1])], 1)
k = len(plano(ancho, 0.006)[0])
color = np.concatenate([np.repeat(a_lo_largo, k, 0), np.repeat(a_lo_largo[:1], k + 1, 0), np.repeat(a_lo_largo[-1:], k + 1, 0)])
assert len(color) == len(tp)
guardar("cinta", np.concatenate([P2[quedan], tp]), np.concatenate([resto, ti + quedan.sum()]), np.concatenate([N2[quedan], tn]), C=np.concatenate([C2[quedan], color]))
vieja = P2[sub] - centro[cKDTree(centro).query(P2[sub])[1]]
informe["strap"] = {"off_old_line_mm": desvio(c, centro), "color_spread": np.ptp(C2[sub], axis=0).round(3).tolist(), "old_section_mm": [round(float(np.ptp(np.linalg.norm(vieja, axis=1)) * 1000), 1)], "rings": len(filas), "width_mm": round(ancho * 1000, 1), "thickness_mm": 6, "color_components": C2.shape[1]}

# ---- the bag: one level of Loop subdivision, relaxed, then pressed in under the net
B = leer(f"{DUMPS}/k3_bolsa/k3_bolsa-0.POSITION.f32", 3)
T = leer(f"{DUMPS}/k3_bolsa/k3_bolsa-0.TEXCOORD_0.f32", 2)
F = indices(f"{DUMPS}/k3_bolsa/k3_bolsa-0.idx.u32")
primero, w = soldar(B, 1e5)
V = B[primero]
W = w[F]
aristas = {}
for f, t in enumerate(W):
    for k in range(3):
        aristas.setdefault(tuple(sorted((t[k], t[(k + 1) % 3]))), []).append(t[(k + 2) % 3])
llave = {e: len(V) + i for i, e in enumerate(aristas)}
medios = np.array([(V[a] + V[b]) * 0.375 + (V[o[0]] + V[o[1]]) * 0.125 if len(o) == 2 else (V[a] + V[b]) / 2 for (a, b), o in aristas.items()])
suma, grado = np.zeros_like(V), np.zeros(len(V))
for a, b in aristas:
    suma[a] += V[b]
    suma[b] += V[a]
    grado[a] += 1
    grado[b] += 1
beta = np.where(grado > 3, (5 / 8 - (3 / 8 + np.cos(2 * np.pi / np.maximum(grado, 3)) / 4) ** 2) / np.maximum(grado, 1), 3 / 16)
V2 = np.concatenate([V * (1 - grado * beta)[:, None] + suma * beta[:, None], medios])
# triangles, on the welded points and on the UV corners side by side, so seams keep their own coordinates
esquina, tri_p, tri_uv = {}, [], []


def rincon(punto, uv):
    k = (punto, round(float(uv[0]), 6), round(float(uv[1]), 6))
    if k not in esquina:
        esquina[k] = len(esquina)
    return esquina[k]


for f, t in enumerate(W):
    uv = T[F[f]]
    m = [llave[tuple(sorted((t[k], t[(k + 1) % 3])))] for k in range(3)]
    muv = [(uv[k] + uv[(k + 1) % 3]) / 2 for k in range(3)]
    for puntos, uvs in (((t[0], m[0], m[2]), (uv[0], muv[0], muv[2])), ((m[0], t[1], m[1]), (muv[0], uv[1], muv[1])),
                        ((m[2], m[1], t[2]), (muv[2], muv[1], uv[2])), ((m[0], m[1], m[2]), (muv[0], muv[1], muv[2]))):
        tri_p.append(puntos)
        tri_uv.append([rincon(p, q) for p, q in zip(puntos, uvs)])
tri_p, tri_uv = np.array(tri_p), np.array(tri_uv)

n = len(V2)
a = np.concatenate([tri_p[:, [0, 1]], tri_p[:, [1, 2]], tri_p[:, [2, 0]]])
A = coo_matrix((np.ones(len(a) * 2), (np.concatenate([a[:, 0], a[:, 1]]), np.concatenate([a[:, 1], a[:, 0]]))), (n, n)).tocsr()
A.data[:] = 1
g = np.asarray(A.sum(1)).ravel()
media = lambda x: (A @ x) / np.maximum(g, 1)[:, None]
def normales(P, I):
    fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    vn = np.zeros_like(P)
    for k in range(3):
        np.add.at(vn, I[:, k], fn)
    return unit(vn)


N = normales(V2, tri_p)
antes = V2.copy()
# only where the bag is a body: a ray going in finds the far wall well away; a shoulder strap is a few millimetres thick
a0, e1, e2 = V2[tri_p[:, 0]], V2[tri_p[:, 1]] - V2[tri_p[:, 0]], V2[tri_p[:, 2]] - V2[tri_p[:, 0]]
grueso = np.full(n, 0.2)
for i0 in range(0, n, 128):
    d = -N[i0:i0 + 128]
    o = V2[i0:i0 + 128] + d * 0.0005
    h = np.cross(d[:, None], e2[None])
    det = np.einsum('mfk,fk->mf', h, e1)
    inv = 1 / np.where(np.abs(det) < 1e-12, np.inf, det)
    s0 = o[:, None] - a0[None]
    u = np.einsum('mfk,mfk->mf', s0, h) * inv
    q = np.cross(s0, e1[None])
    v = np.einsum('mfk,mk->mf', q, d) * inv
    t = np.einsum('mfk,fk->mf', q, e2) * inv
    toca = (np.abs(det) > 1e-12) & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0)
    grueso[i0:i0 + 128] = np.where(toca, t, 0.2).min(1)
cuerpo = np.clip((grueso - 0.03) / 0.05, 0, 1)
cuerpo_prensa = cuerpo
for _ in range(4):
    cuerpo = np.minimum(cuerpo, media(cuerpo[:, None]).ravel())
for _ in range(14):  # Taubin: relaxes the planes and elbows without shrinking the bag
    for lam in (0.55, -0.575):
        V2 = V2 + lam * (media(V2) - V2)
V2 = antes + cuerpo_prensa[:, None] * (V2 - antes)


N = normales(V2, tri_p)
# ---- shaping, after the director's note: a trough along each loaded cord, the cloth pushed out beside it, a few broad folds
rng = np.random.default_rng(0)
# the stop 2 camera over the cargo file's coordinates: the folds (PLIEGUES) are drawn on that picture, in its pixels at 1265x1311
cam = {"m": [-2.366937389909358, 0.13434943427684432, 0.47068748951198974, 0.4705992438807342, -1.8646085963806814e-17, 2.5773220543016024, -0.1094622068632534, -0.10944168462342654, 1.2722288470762801, 0.2499524358638964, 0.8756976549060272, 0.8755334769874124, 4.961692503597492, -3.535499095158608, 3.5467740906168066, 3.6061035083419046], "ojo": [0, 1.75, -3.9], "w": 1265, "h": 1311}
M, ojo = np.array(cam["m"]).reshape(4, 4).T, np.array(cam["ojo"])


def pantalla(q):
    h = np.c_[q, np.ones(len(q))] @ M.T
    return np.c_[(h[:, 0] / h[:, 3] + 1) * cam["w"] / 2, (1 - h[:, 1] / h[:, 3]) * cam["h"] / 2]


media_v = lambda x, v: [x := media(x) for _ in range(v)][-1]
Ns = unit(media_v(N, 6))  # the direction the cloth moves in: smoothed, so a push never folds it over itself
# the cords that rest on this bag: the rebuilt one and whatever else of the net passes within 3 cm of it
piel0 = cKDTree(V2 + NODO_BOLSA)
cargados = [hilo_nuevo]
for otro in np.unique(lab):
    if otro == hilo or piel0.query(P[lab == otro])[0].min() > 0.03:
        continue
    sub = np.nonzero(lab == otro)[0]
    de = np.full(len(P), -1)
    de[sub] = np.arange(len(sub))
    aros = anillos(P[sub], de[I[lab[I[:, 0]] == otro]], soldar(P[sub])[1])
    cargados.append(np.array([P[sub][f].mean(0) for f in aros]))
contacto, hombro, libre, cerca_cordon = np.zeros(n), np.zeros(n), np.ones(n), np.full(n, 1.0)
for linea in cargados:
    denso = np.concatenate([linea[i] + (linea[i + 1] - linea[i]) * np.linspace(0, 1, 10)[:, None] for i in range(len(linea) - 1)]) - NODO_BOLSA
    for i, cerca in enumerate(cKDTree(denso).query_ball_point(V2, 0.07)):
        if not cerca:
            continue
        d = denso[cerca] - V2[i]
        alto = d @ Ns[i]
        lado = np.linalg.norm(d - alto[:, None] * Ns[i], axis=1)
        sobre = np.abs(alto) < 0.04
        if not sobre.any():
            continue
        j = np.argmin(np.where(sobre, lado, np.inf))
        u, a = lado[j], alto[j]
        peso = np.exp(-((u / 0.022) ** 2))
        meta = np.clip(a - 0.0055, -0.016, 0.012) * peso  # the cloth meets the cord's underside
        if abs(meta) > abs(contacto[i]):
            contacto[i] = meta
        hombro[i] = max(hombro[i], 0.015 * (u / 0.022) ** 2 * np.exp(1 - (u / 0.022) ** 2))
        libre[i] = min(libre[i], 1 - np.exp(-((u / 0.012) ** 2)))
        cerca_cordon[i] = min(cerca_cordon[i], u)
# folds, drawn on the stop 2 picture: from, to, height in metres, half width in pixels; they start at a corner or a strap and die out
PLIEGUES = [((722, 344), (772, 292), 0.011, 9.0), ((828, 340), (783, 288), 0.012, 10.0), ((836, 312), (804, 276), 0.008, 7.0),
            ((756, 198), (736, 252), 0.008, 8.0), ((803, 200), (777, 238), 0.008, 8.0), ((752, 262), (792, 300), 0.007, 7.0)]
S = pantalla(V2 + NODO_BOLSA)
delante = np.clip((unit(ojo - NODO_BOLSA - V2) * N).sum(1) * 3, 0, 1)
pliegue = np.zeros(n)
for a, b, alto, ancho in PLIEGUES:
    a, b = np.array(a, float), np.array(b, float)
    eje = b - a
    largo = np.linalg.norm(eje)
    eje /= largo
    t = (S - a) @ eje / largo
    u = (S - a) @ np.array([-eje[1], eje[0]])
    fuerza = np.clip((t + 0.15) / 0.15, 0, 1) * np.clip(1 - t, 0, 1) ** 0.7
    w = ancho * (1 - 0.45 * np.clip(t, 0, 1))
    pliegue += alto * fuerza * (np.exp(-((u / w) ** 2)) - 0.65 * np.exp(-(((u - 1.7 * w) / w) ** 2)))
pliegue *= delante
# the weight settles: the lowest cloth spreads out over the rack
suelo_y = V2[:, 1].min()
bajo = np.clip(1 - (V2[:, 1] - suelo_y) / 0.11, 0, 1)
fuera = unit((V2 - V2.mean(0)) * [1, 0, 1])
asiento = 0.016 * np.sin(np.pi * np.clip(bajo, 0, 0.9)) * cuerpo_prensa
forma = contacto + (hombro * libre + pliegue * libre) * cuerpo * np.clip(1 + 2 * Ns[:, 1], 0, 1)
forma = 0.5 * (forma + media(forma[:, None]).ravel())
V2 = V2 + Ns * (forma * cuerpo_prensa)[:, None] + fuera * asiento[:, None]
# vertex light to match: no shadow map draws what the cords and the folds would shade, so the cloth carries it
N = normales(V2, tri_p)
hueco = ((media_v(V2, 10) - V2) * N).sum(1)  # positive in a hollow
oscuro = 0.34 * np.clip(hueco / 0.004, 0, 1) + 0.5 * np.exp(-((cerca_cordon / 0.012) ** 2)) + 0.3 * np.clip(-pliegue / 0.004, 0, 1)
claro = 0.12 * np.clip(pliegue / 0.008, 0, 1) + 0.08 * np.clip(-hueco / 0.004, 0, 1)
tono = np.clip(1 - np.clip(oscuro, 0, 0.6) * cuerpo_prensa + claro, 0.4, 1.12)
tono = 0.5 * (tono + media(tono[:, None]).ravel())
N = normales(V2, tri_p)
piel = tri_p[rng.choice(len(tri_p), 200000, p=(lambda a: a / a.sum())(np.linalg.norm(np.cross(V2[tri_p[:, 1]] - V2[tri_p[:, 0]], V2[tri_p[:, 2]] - V2[tri_p[:, 0]]), axis=1)))]
r1, r2 = np.sqrt(rng.random((len(piel), 1))), rng.random((len(piel), 1))
piel_p = V2[piel[:, 0]] * (1 - r1) + V2[piel[:, 1]] * r1 * (1 - r2) + V2[piel[:, 2]] * r1 * r2
piel_n = unit(N[piel[:, 0]] + N[piel[:, 1]] + N[piel[:, 2]])
local = hilo_nuevo - NODO_BOLSA
d, k = cKDTree(piel_p).query(local)
alto = ((local - piel_p[k]) * piel_n[k]).sum(1)[d < 0.025]
viejo = B[F]
vn0 = unit(np.cross(viejo[:, 1] - viejo[:, 0], viejo[:, 2] - viejo[:, 0]))
rr = rng.choice(len(F), 200000, p=(lambda a: a / a.sum())(np.linalg.norm(np.cross(viejo[:, 1] - viejo[:, 0], viejo[:, 2] - viejo[:, 0]), axis=1)))
s1, s2 = np.sqrt(rng.random((len(rr), 1))), rng.random((len(rr), 1))
q0 = viejo[rr, 0] * (1 - s1) + viejo[rr, 1] * s1 * (1 - s2) + viejo[rr, 2] * s1 * s2
antes_local = hilo_viejo - NODO_BOLSA
d0, k0 = cKDTree(q0).query(antes_local)
alto0 = ((antes_local - q0[k0]) * vn0[rr][k0]).sum(1)[d0 < 0.025]
informe["contact"] = {"before": {"over_bag": int(len(alto0)), "buried_over_3mm": int((alto0 < -0.003).sum()), "height_mm_min_med_max": [round(float(v) * 1000, 1) for v in np.percentile(alto0, [0, 50, 100])] if len(alto0) else None},"cord_points_over_bag": int(len(alto)), "buried_over_3mm": int((alto < -0.003).sum()), "centre_height_mm": [round(float(v) * 1000, 1) for v in np.percentile(alto, [0, 50, 100])] if len(alto) else None}
punto = np.zeros(len(esquina), int)
uvs = np.zeros((len(esquina), 2))
for (p, u, v), i in esquina.items():
    punto[i], uvs[i] = p, (u, v)
guardar("bolsa", V2[punto], tri_uv, N[punto], T=uvs, C=np.repeat(tono[punto, None], 3, 1))
informe["bag"] = {"tris": [len(F), len(tri_uv)], "loaded_cords": len(cargados), "pushed_mm": [round(float(forma.min()) * 1000, 1), round(float(forma.max()) * 1000, 1)],
                  "tone": [round(float(tono.min()), 2), round(float(tono.mean()), 2), round(float(tono.max()), 2)],
                  "size_before": np.ptp(B, axis=0).round(3).tolist(), "size_after": np.ptp(V2, axis=0).round(3).tolist()}

# ---- its sticker, back on the surface
p = leer(f"{DUMPS}/k3_bolsa/k3_bolsa-1.POSITION.f32", 3)
tc = leer(f"{DUMPS}/k3_bolsa/k3_bolsa-1.TEXCOORD_0.f32", 2)
i = indices(f"{DUMPS}/k3_bolsa/k3_bolsa-1.idx.u32")
vn = normales(p, i)
tri = V2[tri_p]
area = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)
f = rng.choice(len(tri), 600000, p=area / area.sum())
r1, r2 = np.sqrt(rng.random((len(f), 1))), rng.random((len(f), 1))
suelo = tri[f, 0] * (1 - r1) + tri[f, 1] * r1 * (1 - r2) + tri[f, 2] * r1 * r2
piso = cKDTree(suelo)
q = p.copy()
for v in range(len(p)):
    cerca = piso.query_ball_point(p[v], 0.04)
    if not cerca:
        continue
    d = suelo[cerca] - p[v]
    a_lo_largo = d @ vn[v]
    en_linea = np.linalg.norm(d - a_lo_largo[:, None] * vn[v], axis=1) < 0.006
    if en_linea.any():
        aqui = a_lo_largo[en_linea]
        q[v] = p[v] + vn[v] * (aqui[np.argmin(np.abs(aqui))] + 0.0025)
guardar("calca", q, i, vn, T=tc)
informe["bag"]["sticker_moved_mm"] = round(float(np.abs(q - p).max()) * 1000, 1)

json.dump({"partes": [{"nodo": "carga_red", "datos": "red"}, {"nodo": "carga_red_alien", "datos": "cinta"},
                      {"nodo": "k3_bolsa", "material": "bolsa", "datos": "bolsa"}, {"nodo": "k3_bolsa", "material": "calcas_atlas", "datos": "calca"}]},
          open(f"{SALIDA}/injerto.json", "w"))
print(json.dumps(informe))
