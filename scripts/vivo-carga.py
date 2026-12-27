# The roof load in the approved look: every net cord swept round and pulled taut over the load, every strap with rounded edges, every
# soft bag (grey, orange backpack, the two guitar cases) with cloth that gives under its cords. Run it on the dumps of the cargo file as
# it was BEFORE the first sample (git show b1455bd:public/vivo/parada-carga.glb, likewise its two exterior-horno bins):
#   for n in carga_red k3_; do GT=<gltf-transform dir> bun scripts/vivo-volcar.mjs <old.glb> $n <dumps>; done
#   uv run --with numpy --with scipy python -I scripts/vivo-carga.py <dumps> <out>
# The splice and the light start from the load that shipped before the donut went under the net (git show 7e575f8:public/vivo/...):
#   cp <7e575f8.glb> <new.glb>; GT=... bun scripts/vivo-injertar-malla.mjs <out> <new.glb>
#   for t in d p; do bun scripts/vivo-horno-trasladar.ts <7e575f8.glb> <new.glb> <7e575f8 exterior-horno-$t.bin> <new.bin>; done
# The net's rope lines are scripts/fixtures/red-lineas.json (the ring centres of blender/g63_correas.py's build, which ships).
# The stickers go on last: scripts/vivo-calcas.py on the result. Do not run vivo-cortar.mjs --cargo-only afterwards: it rebuilds
# parada-carga.glb from camion_extras.glb, which has none of this.
import json
import os
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

DUMPS, SALIDA = sys.argv[1:3]
os.makedirs(SALIDA, exist_ok=True)
AQUI = os.path.dirname(os.path.abspath(__file__))
leer = lambda f, k: np.fromfile(f, "<f4").reshape(-1, k).astype(float)
indices = lambda f: np.fromfile(f, "<u4").reshape(-1, 3).astype(np.int64)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
rng = np.random.default_rng(0)
informe = {}
partes_glb = []  # injerto.json

# node translation and quaternion (scripts/vivo-volcar.mjs prints them)
S = 0.7071068
NODOS = {"k3_bolsa": ((1.42, 2.182075, -0.65005), (0, 0, 0, 1)), "k3_mochila": ((2.02, 2.13936, -0.679234), (0, 0, 0, 1)),
         "k3_guitarra_a": ((1.24891, 2.508522, -0.0476), (0, S, 0, S)), "k3_guitarra_b": ((2.191494, 2.508522, -0.0476), (0, S, 0, S)),
         "k3_maleta_a": ((1.373719, 2.241907, -0.0476), (0, S, 0, S)), "k3_maleta_b": ((2.066415, 2.241907, -0.0476), (0, S, 0, S)),
         "k3_alien.004": ((1.72, 2.589398, -0.0476), (-S, 0, 0, S)), "k3_dona.004": ((1.72, 2.176463, 1.0552), (0, 0, 0, 1))}


def matriz(q):
    x, y, z, w = np.array(q) / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def al_mundo(nodo, P):
    t, q = NODOS[nodo]
    return P @ matriz(q).T + np.array(t)


def al_nodo(nodo, P):
    t, q = NODOS[nodo]
    return (P - np.array(t)) @ matriz(q)


def guardar(nombre, P, I, N=None, T=None, C=None):
    P.astype("<f4").tofile(f"{SALIDA}/{nombre}.POSITION.f32")
    I.astype("<u4").tofile(f"{SALIDA}/{nombre}.idx.u32")
    for a, v in (("NORMAL", N), ("TEXCOORD_0", T), ("COLOR_0", C)):
        ruta = f"{SALIDA}/{nombre}.{a}.f32"
        if v is not None:
            v.astype("<f4").tofile(ruta)
        elif os.path.exists(ruta):
            os.remove(ruta)


def soldar(P, d=1e4):
    _, primero, w = np.unique(np.round(P * d).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return primero, w.ravel()


def partes(I, w):
    e = np.concatenate([w[I][:, [0, 1]], w[I][:, [1, 2]], w[I][:, [2, 0]]])
    m = w.max() + 1
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (m, m)), directed=False)
    return lab[w]


def normales(P, I):
    fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    vn = np.zeros_like(P)
    for k in range(3):
        np.add.at(vn, I[:, k], fn)
    return unit(vn)


def muestras(V, I, N, cuantas):
    """Points spread evenly on the triangles, each with the (smooth) normal there."""
    a = np.linalg.norm(np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]), axis=1)
    f = I[rng.choice(len(I), cuantas, p=a / a.sum())]
    r1, r2 = np.sqrt(rng.random((cuantas, 1))), rng.random((cuantas, 1))
    w = (1 - r1, r1 * (1 - r2), r1 * r2)
    return sum(V[f[:, k]] * w[k] for k in range(3)), unit(sum(N[f[:, k]] * w[k] for k in range(3)))


def grosor(V, I, N):
    """How far a ray going in from each vertex travels before the far wall: a shoulder strap is a few millimetres thick, a body is not."""
    a0, e1, e2 = V[I[:, 0]], V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]]
    g = np.full(len(V), 0.2)
    for i0 in range(0, len(V), 128):
        d = -N[i0:i0 + 128]
        o = V[i0:i0 + 128] + d * 0.0005
        h = np.cross(d[:, None], e2[None])
        det = np.einsum('mfk,fk->mf', h, e1)
        inv = 1 / np.where(np.abs(det) < 1e-12, np.inf, det)
        s0 = o[:, None] - a0[None]
        u = np.einsum('mfk,mfk->mf', s0, h) * inv
        q = np.cross(s0, e1[None])
        v = np.einsum('mfk,mk->mf', q, d) * inv
        t = np.einsum('mfk,fk->mf', q, e2) * inv
        toca = (np.abs(det) > 1e-12) & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0)
        g[i0:i0 + 128] = np.where(toca, t, 0.2).min(1)
    return g


def adyacencia(I, n):
    a = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    A = coo_matrix((np.ones(len(a) * 2), (np.concatenate([a[:, 0], a[:, 1]]), np.concatenate([a[:, 1], a[:, 0]]))), (n, n)).tocsr()
    A.data[:] = 1
    g = np.asarray(A.sum(1)).ravel()
    return lambda x: (A @ x) / np.maximum(g, 1)[:, None]


# ------------------------------------------------------------------ the soft bags: welded, subdivided, their sharp dents relaxed
class Bolsa:
    """One soft item: its points welded (V), the triangles on them (W) and the corners with their own UVs (tri_uv)."""

    def __init__(self, nodo, primitiva, subdividir, relajar):
        self.nodo = nodo
        b = f"{DUMPS}/{nodo}-{primitiva}"
        B = leer(f"{b}.POSITION.f32", 3)
        F = indices(f"{b}.idx.u32")
        T = leer(f"{b}.TEXCOORD_0.f32", 2) if os.path.exists(f"{b}.TEXCOORD_0.f32") else None
        self.antes_caja = np.ptp(B, axis=0)
        primero, w = soldar(B, 1e5)
        V, W = al_mundo(nodo, B[primero]), w[F]
        self.tris_antes = len(F)
        uv_f = None if T is None else T[F]
        # the grey bag's side tails and buckles are torn to shreds by the source's decimation: they come out, to be swept again clean
        self.sueltas = []
        if nodo == "k3_bolsa":
            lab = partes(w[F], np.arange(len(V)))[w[F][:, 0]]  # per face
            fuera_ = np.zeros(len(F), bool)
            for c in np.unique(lab):
                q = B[primero][np.unique(w[F][lab == c])]
                if len(q) < 200 and abs(q[:, 0].mean()) > 0.1 and q[:, 1].mean() < -0.02:
                    self.sueltas.append((al_mundo(nodo, q), np.median(uv_f[lab == c].reshape(-1, 2), axis=0)))
                    fuera_ |= lab == c
            assert len(self.sueltas) == 4, "the grey bag's tails and buckles changed"
            usados, W = np.unique(W[~fuera_], return_inverse=True)
            V, W, uv_f = V[usados], W.reshape(-1, 3), uv_f[~fuera_]
        if subdividir:
            V, mitad, W, uv_f = loop(V, W, uv_f)
        else:
            mitad = V
        n = len(V)
        media = adyacencia(W, n)
        N = normales(V, W)
        cuerpo = np.clip((grosor(V, W, N) - 0.03) / 0.05, 0, 1)
        prensa = cuerpo
        for _ in range(4):
            cuerpo = np.minimum(cuerpo, media(cuerpo[:, None]).ravel())
        # thin parts (shoulder straps, buckle ends) keep their own shape: Loop's smoothing frays them
        antes = mitad + prensa[:, None] * (V - mitad)
        suave = antes.copy()
        for _ in range(relajar):  # Taubin: relaxes the planes, elbows and sharp dents without shrinking the bag
            for lam in (0.55, -0.575):
                suave = suave + lam * (media(suave) - suave)
        self.V = antes + prensa[:, None] * (suave - antes)
        # where each tail meets a bottom corner the cloth is torn into spikes: smoothed there, and only there
        for q, _ in self.sueltas:
            if np.ptp(q[:, 1]) < 0.06:
                continue
            pie = q[q[:, 1] < q[:, 1].min() + 0.05]
            d = cKDTree(pie).query(self.V)[0]
            peso = np.clip((0.042 - d) / 0.02, 0, 1)[:, None]
            liso = self.V
            for _ in range(60):
                liso = liso + peso * 0.6 * (media(liso) - liso)
            self.V = liso
        self.W, self.media, self.prensa, self.cuerpo, self.uv_f = W, media, prensa, cuerpo, uv_f

    def solido(self, cuantas=60000):
        N = normales(self.V, self.W)
        gordo = self.prensa[self.W].min(1) > 0.5  # a cord is not held off a shoulder strap
        return muestras(self.V, self.W[gordo], N, cuantas)

    def media_v(self, x, veces):
        for _ in range(veces):
            x = self.media(x)
        return x


def loop(V, W, uv_f):
    """One level of Loop subdivision; also returns the plain midpoint positions of the same vertices."""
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
    mitad = np.concatenate([V, np.array([(V[a] + V[b]) / 2 for a, b in aristas])])
    tri_p, tri_uv = [], []
    for f, t in enumerate(W):
        uv = None if uv_f is None else uv_f[f]
        m = [llave[tuple(sorted((t[k], t[(k + 1) % 3])))] for k in range(3)]
        tri_p += [(t[0], m[0], m[2]), (m[0], t[1], m[1]), (m[2], m[1], t[2]), (m[0], m[1], m[2])]
        if uv is not None:
            muv = [(uv[k] + uv[(k + 1) % 3]) / 2 for k in range(3)]
            tri_uv += [(uv[0], muv[0], muv[2]), (muv[0], uv[1], muv[1]), (muv[2], muv[1], uv[2]), (muv[0], muv[1], muv[2])]
    return V2, mitad, np.array(tri_p), None if uv_f is None else np.array(tri_uv)


# the grey bag keeps the sample's numbers (relaxed 14 passes); the guitar cases' wrinkles read as dents, so they get more
BOLSAS = {"k3_bolsa": Bolsa("k3_bolsa", 0, True, 14), "k3_mochila": Bolsa("k3_mochila", 0, False, 6),
          "k3_guitarra_a": Bolsa("k3_guitarra_a", 0, True, 70), "k3_guitarra_b": Bolsa("k3_guitarra_b", 0, True, 70)}

# ------------------------------------------------------------------ the net
P = leer(f"{DUMPS}/carga_red-0.POSITION.f32", 3)
lineas = [np.array(l) for l in json.load(open(os.path.join(AQUI, "fixtures", "red-lineas.json")))]
HILO = 0.007
MUESTRA = 18  # the rope the first sample rebuilt: the owner approved it, it does not move

# ------------------------------------------------------------------ the net's front goes over the donut (owner 2026-12-27), not round it
DONA = np.array(NODOS["k3_dona.004"][0])
DONA_R, DONA_r = 0.30, 0.122  # scripts/vivo-cortar.mjs's torus
HUNDE = 0.010  # how far a cord presses into the donut
# the hooks: the two back corners (old line 9) and the side hooks of old lines 10 and 11
ESQUINAS = [lineas[9][0].copy(), lineas[9][-1].copy()]
LADOS = [(lineas[n][0].copy(), lineas[n][-1].copy()) for n in (11, 10)]
# room behind the donut for the cords to come up round it
for l in lineas:
    detras = (l[:, 0] > 1.2) & (l[:, 0] < 2.25) & (l[:, 2] > 0.55) & (l[:, 2] < 0.75)
    l[detras, 2] = np.minimum(l[detras, 2], 0.60)
# lines 1-6 stop at their knot with line 12; 2-5 go on over the donut below, the outer two run along the floor to the back corners
NUDOS12 = {}
for k in range(1, 7):
    d, j = cKDTree(lineas[12]).query(lineas[k])
    i = int(np.argmin(np.where(lineas[k][:, 2] > 0.5, d, np.inf)))
    assert d[i] < 0.012, f"line {k} does not cross line 12"
    NUDOS12[k] = lineas[12][j[i]].copy()
    cabo = [NUDOS12[k][None]]
    if k in (1, 6):
        cabo = [np.linspace(ESQUINAS[k == 6], NUDOS12[k], 40)]
    lineas[k] = np.concatenate(cabo + [lineas[k][i + 1:]])
for k, e in ((0, 0), (7, 1)):  # the side edges start at the back corners
    i = int(np.argmin(np.linalg.norm(lineas[k] - ESQUINAS[e], axis=1)))
    lineas[k] = np.concatenate([ESQUINAS[e][None], lineas[k][i + 1:]])
lineas = [l for n, l in enumerate(lineas) if n not in (8, 9, 10, 11)]  # they ran round the donut
MUESTRA -= 4


def curva(c, pasadas=3, partes_por_tramo=4, fijos=()):
    """The centre line, its elbows eased and resampled (Catmull-Rom); the ends and `fijos` stay."""
    c = c.copy()
    pin = c[list(fijos)].copy()
    for _ in range(pasadas):
        c[1:-1] = 0.5 * c[1:-1] + 0.25 * (c[:-2] + c[2:])
        c[list(fijos)] = pin
    e = np.concatenate([c[:1], c, c[-1:]])
    sal = []
    for i in range(1, len(e) - 2):
        p0, p1, p2, p3 = e[i - 1:i + 3]
        for t in np.arange(partes_por_tramo) / partes_por_tramo:
            sal.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    sal.append(e[-2])
    return np.array(sal)


# one graph for the whole net: points two ropes share (under 3 mm) are one knot, stretches two ropes share are one cord
nudos, de_cuerda = [], []
rejilla = {}
for l in lineas:
    ids = []
    for p in l:
        c = tuple(np.floor(p / 0.003).astype(int))
        j = next((j for dx in (-1, 0, 1) for dy in (-1, 0, 1) for dz in (-1, 0, 1) for j in rejilla.get((c[0] + dx, c[1] + dy, c[2] + dz), ())
                  if np.linalg.norm(nudos[j] - p) < 0.003), None)
        if j is None:
            j = len(nudos)
            nudos.append(p)
            rejilla.setdefault(c, []).append(j)
        ids.append(j)
    de_cuerda.append(ids)
usos = {}
for k, ids in enumerate(de_cuerda):
    for j in set(ids):
        usos[j] = usos.get(j, 0) + 1
pos = [p.copy() for p in nudos]
fijo = [False] * len(nudos)
suave18 = curva(lineas[MUESTRA])
for k, j in enumerate(de_cuerda[MUESTRA]):
    pos[j] = suave18[4 * k]
    fijo[j] = True
tramos = {}  # (knot, knot) -> the node ids from the first to the second
for c, ids in enumerate([de_cuerda[MUESTRA]] + [x for i, x in enumerate(de_cuerda) if i != MUESTRA]):
    for k, (a, b) in enumerate(zip(ids, ids[1:])):
        if a == b or (a, b) in tramos or (b, a) in tramos:
            continue
        if c == 0:
            medio = list(suave18[4 * k + 1:4 * k + 4])
        else:
            trozos = max(1, int(np.ceil(np.linalg.norm(pos[b] - pos[a]) / 0.015)))
            medio = [pos[a] + (pos[b] - pos[a]) * i / trozos for i in range(1, trozos)]
        cadena = [a]
        for p in medio:
            cadena.append(len(pos))
            pos.append(p)
            fijo.append(c == 0)
        tramos[(a, b)] = cadena + [b]
for ids in de_cuerda:  # rope ends stay on their hooks
    fijo[ids[0]] = fijo[ids[-1]] = True
for g in (h for par in LADOS for h in par):  # the side edges stay on the hooks the donut cords leave from
    j = int(np.argmin([np.linalg.norm(p - g) for p in pos]))
    assert np.linalg.norm(pos[j] - g) < 0.01, "a side hook is on no rope"
    fijo[j] = True
pos, fijo = np.array(pos), np.array(fijo)
# every rope as node ids
cuerdas = []
for ids in de_cuerda:
    fila = [ids[0]]
    for a, b in zip(ids, ids[1:]):
        if a == b:
            continue
        cad = tramos.get((a, b)) or tramos[(b, a)][::-1]
        fila += cad[1:]
    cuerdas.append(fila)
ab = np.array(sorted({tuple(sorted(e)) for c in cuerdas for e in zip(c, c[1:])}))
usado = np.zeros(len(pos), bool)
usado[ab.ravel()] = True
largo = np.maximum(np.linalg.norm(pos[ab[:, 0]] - pos[ab[:, 1]], axis=1), 0.004)
W = coo_matrix((np.concatenate([1 / largo, 1 / largo]), (np.concatenate([ab[:, 0], ab[:, 1]]), np.concatenate([ab[:, 1], ab[:, 0]]))), (len(pos), len(pos))).tocsr()
pesos = np.maximum(np.asarray(W.sum(1)).ravel(), 1e-9)

# what the cords lie on: hard things keep their surface a rope radius away, soft ones let the cord sink to its middle
duros_p, duros_n = [], []
for nombre in ("k3_maleta_a", "k3_maleta_b", "k3_alien.004", "k3_dona.004"):
    if nombre == "k3_dona.004":  # vivo-cortar.mjs draws the donut as this torus
        u, v = np.meshgrid(np.linspace(0, 2 * np.pi, 220, endpoint=False), np.linspace(0, 2 * np.pi, 80, endpoint=False))
        anillo = np.stack([np.cos(u), 0 * u, np.sin(u)], -1)
        nor = anillo * np.cos(v)[..., None] + np.array([0, 1, 0]) * np.sin(v)[..., None]
        q, m = (anillo * 0.30 + nor * 0.122).reshape(-1, 3) + np.array(NODOS[nombre][0]), nor.reshape(-1, 3)
    else:
        V = al_mundo(nombre, leer(f"{DUMPS}/{nombre}-0.POSITION.f32", 3))
        I = indices(f"{DUMPS}/{nombre}-0.idx.u32")
        primero, w = soldar(V, 1e5)
        V, I = V[primero], w[I]
        q, m = muestras(V, I, normales(V, I), 90000)
    duros_p.append(q)
    duros_n.append(m)
suelos = {k: b.solido() for k, b in BOLSAS.items() if not k.startswith("k3_guitarra")}
fundas = [b.solido() for k, b in BOLSAS.items() if k.startswith("k3_guitarra")]
solidos = [(np.concatenate(duros_p), np.concatenate(duros_n), HILO + 0.0008), (np.concatenate([v[0] for v in suelos.values()]), np.concatenate([v[1] for v in suelos.values()]), -0.001),
           (np.concatenate([v[0] for v in fundas]), np.concatenate([v[1] for v in fundas]), 0.004)]
solidos = [(q, m, r, cKDTree(q)) for q, m, r in solidos]
denso = lambda l, paso=0.004: np.concatenate([a + (b - a) * np.linspace(0, 1, max(2, int(np.linalg.norm(b - a) / paso) + 1))[:-1, None] for a, b in zip(l[:-1], l[1:])] + [l[-1:]])
ruta = cKDTree(np.concatenate([denso(l) for l in lineas]))
rutas = ruta.data
CAJA = 0.05  # the routing stays: no point of a cord ends further than this from the old net
SUELO = 1.975


def fuera(q):
    for sq, sn, r, arbol in solidos:
        d, k = arbol.query(q, distance_upper_bound=0.05)
        cerca = np.isfinite(d)
        k = np.where(cerca, k, 0)
        alto = ((q - sq[k]) * sn[k]).sum(1)
        dentro = cerca & (alto < r)
        q = np.where(dentro[:, None], q + sn[k] * (r - alto)[:, None], q)
    q[:, 1] = np.maximum(q[:, 1], SUELO)
    return q


libre = usado & ~fijo
x, previo = pos.copy(), pos.copy()
for it in range(3000):
    meta = (W @ x) / pesos[:, None]
    y = x + 0.9 * (x - previo) + 0.45 * (meta - x)
    y = np.where(libre[:, None], y, x)
    z = fuera(y.copy())
    z = np.where(libre[:, None], z, x)
    d, k = ruta.query(z)
    lejos = (d > CAJA) & libre
    z[lejos] = rutas[k[lejos]] + unit(z[lejos] - rutas[k[lejos]]) * CAJA
    choque = np.linalg.norm(z - y, axis=1) > 1e-6  # where something held it back the momentum dies
    previo = np.where(choque[:, None], z, x)
    x = z
movido = ruta.query(x[libre])[0]
informe["net"] = {"knots_shared": int(sum(1 for v in usos.values() if v > 1)), "moved_mm_p50_p95_max": [round(float(v) * 1000, 1) for v in np.percentile(movido, [50, 95, 100])],
                  "last_step_mm": round(float(np.linalg.norm(x - previo, axis=1).max()) * 1000, 2)}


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


def giros(q):
    d = unit(np.diff(q, axis=0))
    return np.degrees(np.arccos(np.clip((d[1:] * d[:-1]).sum(1), -1, 1)))


def enderezar(q, pins, tol=0.0045):
    """Douglas-Peucker: drops what strays less than `tol` from a straight run, so a free span is straight; ends and `pins` stay."""
    quedan = {0, len(q) - 1, *pins}
    marcas = sorted(quedan)
    pila = list(zip(marcas, marcas[1:]))
    while pila:
        i, j = pila.pop()
        if j - i < 2:
            continue
        a, ab_ = q[i], q[j] - q[i]
        t = np.clip((q[i + 1:j] - a) @ ab_ / max(ab_ @ ab_, 1e-12), 0, 1)
        d = np.linalg.norm(q[i + 1:j] - a - t[:, None] * ab_, axis=1)
        k = int(np.argmax(d))
        if d[k] > tol:
            m = i + 1 + k
            quedan.add(m)
            pila += [(i, m), (m, j)]
    return q[sorted(quedan)]


def redondear(q, radio=0.025, grados=12.0, paso_max=0.085):
    """Every corner of the line as a short arc, so the cord keeps its width through the bend; long spans get a ring every few
    centimetres so the baked light has somewhere to sit."""
    sal = [q[0]]
    for i in range(1, len(q) - 1):
        u, v = q[i] - q[i - 1], q[i + 1] - q[i]
        lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        u, v = u / lu, v / lv
        ang = np.arccos(np.clip(u @ v, -1, 1))
        if np.degrees(ang) <= grados:
            sal.append(q[i])
            continue
        d = min(radio * np.tan(min(ang, 2.6) / 2), 0.48 * lu, 0.48 * lv)
        a, b = q[i] - u * d, q[i] + v * d
        for t in np.linspace(0, 1, int(np.ceil(np.degrees(ang) / grados)) + 1):
            sal.append((1 - t) ** 2 * a + 2 * t * (1 - t) * q[i] + t * t * b)
    sal.append(q[-1])
    fino = [sal[0]]
    for a, b in zip(sal, sal[1:]):
        largo_ = np.linalg.norm(b - a)
        if largo_ < 0.002:
            continue
        n = int(np.ceil(largo_ / paso_max))
        fino += [a + (b - a) * i / n for i in range(1, n + 1)]
    return np.array(fino)


# the bends seen at stop 2 that read as joints in a wire frame: each becomes a curve five rope widths long, the rest of the rope stays
CODOS = [(2.187, 2.486, -0.516), (2.269, 2.455, 0.311), (2.175, 2.422, 0.403), (1.658, 2.287, -0.479),
         (1.812, 2.390, -0.459), (2.246, 2.467, -0.516), (2.006, 2.569, -0.384), (2.021, 2.540, -0.437),
         (2.260, 2.577, -0.490), (1.454, 2.329, -0.614), (1.196, 2.040, -0.610), (1.993, 2.122, -0.701),
         (1.605, 2.025, -0.618), (2.241, 2.021, -0.658), (1.674, 2.245, 0.367),
         (1.419, 2.456, -0.487)]
MEDIO = 0.035  # half that length
curvados, hundidos = [0] * len(CODOS), []


def duro(p):
    """Height of each point over the hard things (the case corners, the alien, the donut), less a rope radius, and that normal."""
    sq, sn, radio, arbol = solidos[0]
    dist, j = arbol.query(p, distance_upper_bound=0.05)
    cerca = np.isfinite(dist)
    j = np.where(cerca, j, 0)
    return np.where(cerca, ((p - sq[j]) * sn[j]).sum(1) - radio, 1), sn[j]


def curvar(q):
    """Each of CODOS that `q` runs through, replaced by a curve tangent to the rope MEDIO before and after it."""
    for n, codo in enumerate(CODOS):
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
        d = denso(q, 0.003)
        sd = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(d, axis=0), axis=1))])
        i = int(np.argmin(np.linalg.norm(d - codo, axis=1)))
        if np.linalg.norm(d[i] - codo) > 0.008 or sd[i] < 0.012 or sd[i] > s[-1] - 0.012:
            continue
        m = min(MEDIO, sd[i], s[-1] - sd[i])
        en = lambda t: np.array([np.interp(t, s, q[:, k]) for k in range(3)])
        a, b = en(sd[i] - m), en(sd[i] + m)
        u = unit(a - en(max(sd[i] - m - 0.004, 0))) if sd[i] - m > 0.001 else unit(en(0.004) - q[0])
        v = unit(en(min(sd[i] + m + 0.004, s[-1])) - b) if sd[i] + m < s[-1] - 0.001 else unit(q[-1] - en(s[-1] - 0.004))
        # the two tangents' nearest meeting point steers the curve
        k = u @ v
        if k > 0.999:
            continue
        ta, tb = np.linalg.solve([[1, k], [k, 1]], [(b - a) @ u, (b - a) @ v])
        c = (a + u * np.clip(ta, 0, 2 * m) + b - v * np.clip(tb, 0, 2 * m)) / 2
        t = np.linspace(0, 1, 13)[:, None]
        arco = (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b
        # over a case corner the whole curve lifts, smoothly: pushing its points out one by one leaves kinks
        campana = np.sin(np.pi * t[:, 0])
        for _ in range(4):
            alto, normal = duro(arco)
            k = int(np.argmin(np.where(campana > 0.2, alto, 1)))
            if alto[k] >= -0.001:
                break
            arco = arco - normal[k] * alto[k] / campana[k] * campana[:, None]
        if duro(arco)[0].min() < -0.003:
            hundidos.append((n, round(float(-duro(arco)[0].min()) * 1000, 1)))
        q = np.concatenate([q[s < sd[i] - m - 0.002], arco, q[s > sd[i] + m + 0.002]])
        curvados[n] += 1
    return q


dibujados = set()
red_p, red_n, red_i, centros = [], [], [], []
base, giro_peor = 0, 0.0
for k in [MUESTRA] + [i for i in range(len(cuerdas)) if i != MUESTRA]:
    c = cuerdas[k]
    corridas, actual = [], []  # the stretches no earlier rope has drawn
    for a, b in zip(c, c[1:]):
        e = (min(a, b), max(a, b))
        if e in dibujados:
            if actual:
                corridas.append(actual)
            actual = []
            continue
        dibujados.add(e)
        actual = actual + [b] if actual else [a, b]
    if actual:
        corridas.append(actual)
    for fila in corridas:
        q = x[fila]
        if k != MUESTRA:
            if len(q) > 2:
                pin = [i for i, j in enumerate(fila) if usos.get(j, 0) > 1]
                q = enderezar(q, pin)
            q = curvar(redondear(q))
        keep = np.concatenate([[True], np.linalg.norm(np.diff(q, axis=0), axis=1) > 0.0015])
        q = q[keep]
        if len(q) < 2:
            continue
        if len(q) > 2:
            giro_peor = max(giro_peor, float(np.percentile(giros(q), 98)))
        p, n, i = barrer(q, redondo(HILO), None)
        red_p.append(p)
        red_n.append(n)
        red_i.append(i + base)
        base += len(p)
        centros.append(q)


def cima(xz):
    """Height of a cord's middle resting on the donut, over each plan point; -inf beside it."""
    r = DONA_r + HILO - HUNDE
    q = r * r - (np.hypot(xz[:, 0] - DONA[0], xz[:, 1] - DONA[2]) - DONA_R) ** 2
    return np.where(q >= 0, DONA[1] + np.sqrt(np.maximum(q, 0)), -np.inf)


def tensa(plan, y0, y1):
    """A cord pulled taut over the donut along the plan line `plan` (x, z), from height y0 to y1: the upper hull of what it lies on."""
    plan = np.array(plan, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(plan, axis=0), axis=1))])
    t = np.linspace(0, s[-1], int(s[-1] / 0.002) + 2)
    xz = np.stack([np.interp(t, s, plan[:, k]) for k in range(2)], 1)
    h = cima(xz)
    h[0], h[-1] = y0, y1
    casco = []
    for i in np.nonzero(np.isfinite(h))[0]:
        while len(casco) > 1:
            a, b = casco[-2], casco[-1]
            if (t[b] - t[a]) * (h[i] - h[a]) - (h[b] - h[a]) * (t[i] - t[a]) < 0:
                break
            casco.pop()
        casco.append(i)
    u = np.unique(np.concatenate([t[casco], np.linspace(0, s[-1], int(s[-1] / 0.02) + 2)]))
    y = np.interp(u, t[casco], h[casco])
    q = np.stack([np.interp(u, t, xz[:, 0]), y, np.interp(u, t, xz[:, 1])], 1)
    return q[np.concatenate([[True], np.linalg.norm(np.diff(q, axis=0), axis=1) > 0.0015])]


planta = lambda p: (p[0], p[2])
# two across from the side hooks, one along the back from corner to corner, four from line 12 up and over to that one
FONDO = 1.30
borde = tensa([planta(ESQUINAS[0]), (1.47, FONDO), (1.97, FONDO), planta(ESQUINAS[1])], ESQUINAS[0][1], ESQUINAS[1][1])
sobre_dona = [borde] + [tensa([planta(a), planta(b)], a[1], b[1]) for a, b in LADOS]
for k, x_fin in zip((2, 3, 4, 5), (1.47, 1.63, 1.82, 1.98)):
    y_fin = float(np.interp(x_fin, borde[:, 0], borde[:, 1]))
    sobre_dona.append(tensa([planta(NUDOS12[k]), (x_fin, FONDO)], NUDOS12[k][1], y_fin))
for q in sobre_dona:
    q = redondear(q)
    q = q[np.concatenate([[True], np.linalg.norm(np.diff(q, axis=0), axis=1) > 0.0015])]
    p, n, i = barrer(q, redondo(HILO), None)
    red_p.append(p)
    red_n.append(n)
    red_i.append(i + base)
    base += len(p)
    centros.append(q)
red_p, red_n, red_i = np.concatenate(red_p), np.concatenate(red_n), np.concatenate(red_i)


def dona_hundida(vueltas=160, lados=32):
    """The same torus, finer, giving under the cords that cross it: the surface stays under each cord, swells a little beside it and
    carries their shade in its vertex colour."""
    u = np.arange(vueltas) / vueltas * 2 * np.pi
    v = np.arange(lados) / lados * 2 * np.pi
    U, V = np.meshgrid(u, v, indexing="ij")
    anillo = np.stack([np.cos(U), 0 * U, np.sin(U)], -1)
    N = (anillo * np.cos(V)[..., None] + np.array([0, 1, 0]) * np.sin(V)[..., None]).reshape(-1, 3)
    P = anillo.reshape(-1, 3) * DONA_R + N * DONA_r
    k = lambda i, j: (i % vueltas) * lados + j % lados
    I = np.array([t for i in range(vueltas) for j in range(lados) for t in ((k(i, j), k(i + 1, j), k(i + 1, j + 1)), (k(i, j), k(i + 1, j + 1), k(i, j + 1)))])
    cara = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    if (cara * N[I[:, 0]]).sum() < 0:
        I = I[:, ::-1]
    cordon = np.concatenate([denso(c, 0.003) for c in centros]) - DONA
    arbol = cKDTree(cordon)
    hondo, junto = np.zeros(len(P)), np.full(len(P), 1.0)
    for i, cerca in enumerate(arbol.query_ball_point(P, 0.06)):
        if not cerca:
            continue
        d = cordon[cerca] - P[i]
        alto = d @ N[i]
        lado = np.linalg.norm(d - alto[:, None] * N[i], axis=1)
        roza = alto < HILO
        if not roza.any():
            continue
        hondo[i] = (np.where(roza, HILO + 0.001 - alto, 0) * np.exp(-(np.maximum(lado - HILO, 0) / 0.018) ** 2)).max()
        junto[i] = lado[roza].min()
    hinchado = 0.004 * (junto / 0.028) ** 2 * np.exp(1 - (junto / 0.028) ** 2) * (junto < 0.06)
    Q = P - N * (hondo - hinchado * np.clip(1 - hondo / 0.004, 0, 1))[:, None]
    tono = 1 - 0.35 * np.exp(-(junto / 0.014) ** 2)
    return Q, I, normales(Q, I), np.repeat(tono[:, None], 3, 1), float(hondo.max())


Q, I, N, C, hondo = dona_hundida()
guardar("dona", Q, I, N, C=C)
partes_glb.append({"nodo": "k3_dona.004", "datos": "dona"})
# no cord through the donut: the exact distance from the tube's surface to every point of every cord
todo = np.concatenate([denso(c, 0.002) for c in centros]) - DONA
sobre = np.hypot(np.hypot(todo[:, 0], todo[:, 2]) - DONA_R, todo[:, 1]) - DONA_r
informe["donut"] = {"cords": len(sobre_dona), "tris": len(I), "dent_max_mm": round(hondo * 1000, 1), "cord_middle_below_skin_max_mm": round(float(-sobre.min()) * 1000, 1)}
assert sobre.min() > HILO - HUNDE - 0.003, f"a cord cuts into the donut: {informe['donut']}"
guardar("red", red_p, red_i, red_n)
partes_glb.append({"nodo": "carga_red", "datos": "red"})
assert all(curvados) and not hundidos, f"a listed bend is on no rope, or its curve cuts a case: {curvados} {hundidos}"
informe["net"].update(tris=len(red_i), cords=len(centros), turn_p98_deg_worst_cord=round(giro_peor, 1), bends_curved=curvados, sunk_mm=hundidos)
json.dump([np.round(c, 4).tolist() for c in centros], open(f"{SALIDA}/cuerdas.json", "w"))


# ------------------------------------------------------------------ the straps and their hooks: same path, rounded edges
def anillos(P, I, w):
    """The rings of a swept part, in order: breadth-first from one open end."""
    Wt = w[I]
    e = np.sort(np.concatenate([Wt[:, [0, 1]], Wt[:, [1, 2]], Wt[:, [2, 0]]]), 1)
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


def plano(ancho, grueso, radio=0.0022, por_esquina=4):
    pts, nors = [], []
    for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        cx, cy = sx * (ancho / 2 - radio), sy * (grueso / 2 - radio)
        for a in np.linspace(k * np.pi / 2, (k + 1) * np.pi / 2, por_esquina):
            nors.append((np.cos(a), np.sin(a)))
            pts.append((cx + radio * np.cos(a), cy + radio * np.sin(a)))
    return np.array(pts), np.array(nors)


P2 = leer(f"{DUMPS}/carga_red_alien-0.POSITION.f32", 3)
N2 = leer(f"{DUMPS}/carga_red_alien-0.NORMAL.f32", 3)
I2 = indices(f"{DUMPS}/carga_red_alien-0.idx.u32")
C2 = np.fromfile(f"{DUMPS}/carga_red_alien-0.COLOR_0.f32", "<f4").reshape(len(P2), -1).astype(float)
_, w2 = soldar(P2)
lab2 = partes(I2, w2)
quitar, nuevas = np.zeros(len(P2), bool), []
cintas = []
for cual in np.unique(lab2):
    sub = np.nonzero(lab2 == cual)[0]
    q = P2[sub]
    caja = np.ptp(q, axis=0)
    larga = caja[0] > 1.0                                           # a strap across the truck
    gancho = not larga and caja[1] > 0.05 and caja[2] > 0.025 and caja[0] < 0.05 and (lab2[I2[:, 0]] == cual).sum() == 48  # its rail hook
    if not (larga or gancho):
        continue                                                    # the ratchet's steel boxes stay
    de = np.full(len(P2), -1)
    de[sub] = np.arange(len(sub))
    filas = anillos(q, de[I2[lab2[I2[:, 0]] == cual]], soldar(q)[1])
    centro, ejes, anchos = [], [], []
    for f in filas:
        r = q[f]
        m = r.mean(0)
        _, _, vt = np.linalg.svd(r - m)
        eje = vt[0] if not ejes or vt[0] @ ejes[-1] > 0 else -vt[0]
        centro.append(m)
        ejes.append(eje)
        anchos.append(np.ptp((r - m) @ eje))
    centro, ejes = np.array(centro), np.array(ejes)
    c = curva(centro, pasadas=2 if larga else 0)
    s = np.linspace(0, 1, len(c))
    eje = unit(np.stack([np.interp(s, np.linspace(0, 1, len(ejes)), ejes[:, k]) for k in range(3)], 1))
    ancho = float(np.median(anchos))
    seccion = plano(ancho, 0.006 if larga else 0.005)
    tp, tn, ti = barrer(c, seccion, eje)
    # the source colour varies along the strap: keep it ring by ring
    por_aro = np.array([C2[sub][f].mean(0) for f in filas])
    a_lo_largo = np.stack([np.interp(s, np.linspace(0, 1, len(por_aro)), por_aro[:, k]) for k in range(C2.shape[1])], 1)
    k = len(seccion[0])
    color = np.concatenate([np.repeat(a_lo_largo, k, 0), np.repeat(a_lo_largo[:1], k + 1, 0), np.repeat(a_lo_largo[-1:], k + 1, 0)])
    assert len(color) == len(tp)
    quitar[sub] = True
    nuevas.append((tp, tn, ti, color))
    cintas.append({"strap" if larga else "hook": round(ancho * 1000, 1), "rings": len(filas)})
quedan = ~quitar
nuevo = np.full(len(P2), -1)
nuevo[quedan] = np.arange(quedan.sum())
ps, ns, cs, ids = [P2[quedan]], [N2[quedan]], [C2[quedan]], [nuevo[I2[quedan[I2[:, 0]]]]]
base = int(quedan.sum())
for tp, tn, ti, color in nuevas:
    ps.append(tp)
    ns.append(tn)
    cs.append(color)
    ids.append(ti + base)
    base += len(tp)
guardar("cinta", np.concatenate(ps), np.concatenate(ids), np.concatenate(ns), C=np.concatenate(cs))
partes_glb.append({"nodo": "carga_red_alien", "datos": "cinta"})
informe["straps"] = cintas

# ------------------------------------------------------------------ the bags, pressed in under the net
# folds, after the director's note: broad, starting at a corner or a cord and dying out. The grey bag's are drawn on the stop 2 picture,
# in its pixels at 1265x1311 (from, to, height in metres, half width in pixels); the others on the bag itself, in world metres
cam = {"m": [-2.366937389909358, 0.13434943427684432, 0.47068748951198974, 0.4705992438807342, -1.8646085963806814e-17, 2.5773220543016024, -0.1094622068632534, -0.10944168462342654, 1.2722288470762801, 0.2499524358638964, 0.8756976549060272, 0.8755334769874124, 4.961692503597492, -3.535499095158608, 3.5467740906168066, 3.6061035083419046], "ojo": [0, 1.75, -3.9], "w": 1265, "h": 1311}
M, ojo = np.array(cam["m"]).reshape(4, 4).T, np.array(cam["ojo"])


def pantalla(q):
    h = np.c_[q, np.ones(len(q))] @ M.T
    return np.c_[(h[:, 0] / h[:, 3] + 1) * cam["w"] / 2, (1 - h[:, 1] / h[:, 3]) * cam["h"] / 2]


PLIEGUES_PANTALLA = {"k3_bolsa": [((722, 344), (772, 292), 0.011, 9.0), ((828, 340), (783, 288), 0.012, 10.0), ((836, 312), (804, 276), 0.008, 7.0),
                                  ((756, 198), (736, 252), 0.008, 8.0), ((803, 200), (777, 238), 0.008, 8.0), ((752, 262), (792, 300), 0.007, 7.0)]}


def pliegues_cuerpo(b):
    """(from, to, height, half width) on the bag, from its own box: up from the two bottom corners, in from the sides, down from the top."""
    lo, hi = b.V[b.prensa > 0.5].min(0), b.V[b.prensa > 0.5].max(0)
    c, m = (lo + hi) / 2, (hi - lo) / 2
    p = lambda x, y, z: c + m * np.array([x, y, z])
    if b.nodo == "k3_mochila":  # stands against the cases, its face to the stop 2 camera (-z)
        return [(p(-0.9, -0.8, -0.7), p(-0.15, -0.1, -1), 0.010, 0.022), (p(0.9, -0.75, -0.7), p(0.2, -0.15, -1), 0.010, 0.024),
                (p(-0.7, 0.55, -0.7), p(-0.1, 0.1, -1), 0.007, 0.018)]
    s = 1 if b.nodo == "k3_guitarra_a" else -1  # lies on a case: seen from above (stop 3) and from its wide end (stop 2)
    return [(p(-0.9 * s, 0.6, -0.55), p(0.1 * s, 1, -0.32), 0.012, 0.030), (p(0.9 * s, 0.6, -0.42), p(0.0, 1, -0.12), 0.011, 0.028),
            (p(-0.7 * s, 0.7, -0.05), p(0.25 * s, 1, -0.22), 0.009, 0.026), (p(-0.85, -0.6, -1), p(-0.25, 0.5, -1), 0.010, 0.026),
            (p(0.85, -0.6, -1), p(0.3, 0.45, -1), 0.010, 0.026)]


def con_forma(b):
    V, tri_p, media, cuerpo_prensa, cuerpo = b.V.copy(), b.W, b.media, b.prensa, b.cuerpo
    n = len(V)
    N = normales(V, tri_p)
    Ns = unit(b.media_v(N, 6))  # the direction the cloth moves in: smoothed, so a push never folds it over itself
    # the cords that rest on this bag: whatever of the net passes within 3 cm of it
    piel0 = cKDTree(V)
    contacto, hombro, libre_, cerca_cordon, cargados = np.zeros(n), np.zeros(n), np.ones(n), np.full(n, 1.0), []
    tope = np.full(n, np.inf)  # under a cord the cloth stays below its middle: a swell never buries it
    funda = b.nodo.startswith("k3_guitarra")
    for linea in centros:
        d_ = denso(linea, 0.006)
        if piel0.query(d_)[0].min() > 0.03:
            continue
        cargados.append(linea)
        for i, cerca in enumerate(cKDTree(d_).query_ball_point(V, 0.07)):
            if not cerca:
                continue
            d = d_[cerca] - V[i]
            alto = d @ Ns[i]
            lado = np.linalg.norm(d - alto[:, None] * Ns[i], axis=1)
            sobre = np.abs(alto) < 0.04
            if not sobre.any():
                continue
            j = np.argmin(np.where(sobre, lado, np.inf))
            u, a = lado[j], alto[j]
            if u < HILO + 0.004:
                tope[i] = min(tope[i], a - 0.003)
            peso = np.exp(-((u / 0.022) ** 2))
            meta = np.clip(a - 0.0055, -0.009 if funda else -0.016, 0.0 if funda else 0.012) * peso  # the cloth meets the cord's underside
            if abs(meta) > abs(contacto[i]):
                contacto[i] = meta
            hombro[i] = max(hombro[i], (0.005 if funda else 0.015) * (u / 0.022) ** 2 * np.exp(1 - (u / 0.022) ** 2))
            libre_[i] = min(libre_[i], 1 - np.exp(-((u / 0.012) ** 2)))
            cerca_cordon[i] = min(cerca_cordon[i], u)
    pliegue = np.zeros(n)
    if b.nodo in PLIEGUES_PANTALLA:
        Spx = pantalla(V)
        delante = np.clip((unit(ojo - V) * N).sum(1) * 3, 0, 1)
        for a, bb, alto, ancho in PLIEGUES_PANTALLA[b.nodo]:
            a, bb = np.array(a, float), np.array(bb, float)
            eje = bb - a
            L = np.linalg.norm(eje)
            eje /= L
            t = (Spx - a) @ eje / L
            u = (Spx - a) @ np.array([-eje[1], eje[0]])
            fuerza = np.clip((t + 0.15) / 0.15, 0, 1) * np.clip(1 - t, 0, 1) ** 0.7
            w = ancho * (1 - 0.45 * np.clip(t, 0, 1))
            pliegue += alto * fuerza * (np.exp(-((u / w) ** 2)) - 0.65 * np.exp(-(((u - 1.7 * w) / w) ** 2)))
        pliegue *= delante
    else:
        piel = cKDTree(V)
        for a, bb, alto, ancho in pliegues_cuerpo(b):
            ia, ib = piel.query(a)[1], piel.query(bb)[1]  # both ends onto the cloth
            a, bb = V[ia], V[ib]
            na = unit(Ns[ia] + Ns[ib])
            eje = bb - a
            L = np.linalg.norm(eje)
            eje /= L
            t = (V - a) @ eje / L
            lado = unit(np.cross(na, eje))
            u = (V - a) @ lado
            fuera_ = np.linalg.norm((V - a) - ((V - a) @ eje)[:, None] * eje - u[:, None] * lado, axis=1)  # off the fold's plane
            mismo = np.clip(Ns @ na * 2, 0, 1) * (fuera_ < 0.08)
            fuerza = np.clip((t + 0.15) / 0.15, 0, 1) * np.clip(1 - t, 0, 1) ** 0.7
            w = ancho * (1 - 0.45 * np.clip(t, 0, 1))
            pliegue += mismo * alto * fuerza * (np.exp(-((u / w) ** 2)) - 0.65 * np.exp(-(((u - 1.7 * w) / w) ** 2)))
    # the weight settles: the lowest cloth spreads out over what it stands on
    suelo_y = V[:, 1].min()
    bajo = np.clip(1 - (V[:, 1] - suelo_y) / 0.11, 0, 1)
    hacia = unit((V - V.mean(0)) * [1, 0, 1])
    asiento = 0.016 * np.sin(np.pi * np.clip(bajo, 0, 0.9)) * cuerpo_prensa
    if b.nodo.startswith("k3_guitarra"):
        asiento *= 0.4
    forma = contacto + (hombro * libre_ + pliegue * libre_) * cuerpo * np.clip(1 + 2 * Ns[:, 1], 0, 1)
    forma = 0.5 * (forma + media(forma[:, None]).ravel())
    forma = np.minimum(forma, tope)
    V = V + Ns * (forma * cuerpo_prensa)[:, None] + hacia * asiento[:, None]
    # vertex light to match: no shadow map draws what the cords and the folds would shade, so the cloth carries it
    N = normales(V, tri_p)
    hueco = ((b.media_v(V, 10) - V) * N).sum(1)  # positive in a hollow
    oscuro = 0.34 * np.clip(hueco / 0.004, 0, 1) + (0.3 if funda else 0.5) * np.exp(-((cerca_cordon / 0.012) ** 2)) + 0.3 * np.clip(-pliegue / 0.004, 0, 1)
    claro = 0.12 * np.clip(pliegue / 0.008, 0, 1) + 0.08 * np.clip(-hueco / 0.004, 0, 1)
    tono = np.clip(1 - np.clip(oscuro, 0, 0.6) * cuerpo_prensa + claro, 0.4, 1.12)
    tono = 0.5 * (tono + media(tono[:, None]).ravel())
    info = {"tris": [b.tris_antes, len(tri_p)], "loaded_cords": len(cargados), "pushed_mm": [round(float(forma.min()) * 1000, 1), round(float(forma.max()) * 1000, 1)],
            "tone": [round(float(tono.min()), 2), round(float(tono.mean()), 2), round(float(tono.max()), 2)]}
    return V, normales(V, tri_p), tono, info


def calca(nodo, V, W):
    """The stickers of `nodo`, back on its surface (world)."""
    b = f"{DUMPS}/{nodo}-1"
    p = al_mundo(nodo, leer(f"{b}.POSITION.f32", 3))
    i = indices(f"{b}.idx.u32")
    vn = normales(p, i)
    suelo = muestras(V, W, normales(V, W), 600000)[0]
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
            q[v] = p[v] + vn[v] * (aqui.max() + 0.0025)
    R = matriz(NODOS[nodo][1])
    uv = f"{b}.TEXCOORD_0.f32"  # the guitar cases' stickers ship without coordinates
    guardar(f"calca_{nodo}", al_nodo(nodo, q), i, vn @ R, T=leer(uv, 2) if os.path.exists(uv) else None)
    partes_glb.append({"nodo": nodo, "material": "calcas_atlas", "datos": f"calca_{nodo}"})
    return round(float(np.linalg.norm(q - p, axis=1).max()) * 1000, 1)


def pieza(q):
    """A torn strap tail or buckle as a clean rounded band along its own length."""
    m = q.mean(0)
    _, _, vt = np.linalg.svd(q - m)
    s = (q - m) @ vt[0]
    hebilla = np.ptp(s) < 0.06
    cortes = np.linspace(s.min(), s.max(), 3 if hebilla else max(3, int(np.ptp(s) / 0.014)) + 1)
    paso = cortes[1] - cortes[0]
    if hebilla:
        centro = m + vt[0] * cortes[:, None]
    else:
        centro = np.array([q[np.abs(s - c) < paso].mean(0) for c in cortes])
    anchos = np.ptp(((q - m) @ vt[1])) if hebilla else np.median([np.ptp((q[np.abs(s - c) < paso] - m) @ vt[1]) for c in cortes])
    ancho = float(np.clip(anchos, 0.008, 0.03))
    grueso = float(np.clip(np.ptp((q - m) @ vt[2]), 0.006, 0.010)) if hebilla else 0.0035
    linea = centro if hebilla else curva(centro, pasadas=1, partes_por_tramo=2)
    return barrer(linea, plano(ancho, grueso, radio=grueso * 0.4), np.tile(vt[1], (len(linea), 1)))


for nodo, b in BOLSAS.items():
    V, N, tono, info = con_forma(b)
    R = matriz(NODOS[nodo][1])
    local, nl, tri = al_nodo(nodo, V), N @ R, b.W
    color = np.repeat(tono[:, None], 3, 1)
    uvs = None
    if b.uv_f is not None:  # one vertex per (point, UV) corner, so the seams keep their own coordinates
        llaves = np.c_[tri.ravel(), np.round(b.uv_f.reshape(-1, 2), 6)]
        _, primero, inv = np.unique(llaves, axis=0, return_index=True, return_inverse=True)
        punto = tri.ravel()[primero]
        uvs = b.uv_f.reshape(-1, 2)[primero]
        tri = inv.ravel().reshape(-1, 3)
        local, nl, color = local[punto], nl[punto], color[punto]
    for q, uv in b.sueltas:
        p, n_, i = pieza(q)
        tri = np.concatenate([tri, i + len(local)])
        local, nl = np.concatenate([local, al_nodo(nodo, p)]), np.concatenate([nl, n_ @ R])
        uvs, color = np.concatenate([uvs, np.tile(uv, (len(p), 1))]), np.concatenate([color, np.ones((len(p), 3))])
    guardar(nodo, local, tri, nl, T=uvs, C=color)
    partes_glb.append({"nodo": nodo, "material": nodo[3:], "datos": nodo})
    info["sticker_moved_mm"] = calca(nodo, V, b.W)
    info["size_change_mm"] = np.round((np.ptp(al_nodo(nodo, V), axis=0) - b.antes_caja) * 1000, 1).tolist()
    informe[nodo] = info

json.dump({"partes": partes_glb}, open(f"{SALIDA}/injerto.json", "w"))
print(json.dumps(informe, indent=1))
