"""The inflatable alien on the roof load, rebuilt as a smooth vinyl balloon (2026-12-24, owner: "low quality models").

The shipped mesh was 12,700 open edges in loose patches (a decimated TRELLIS mesh), so it could not be smoothed: this builds the toy
again as a signed distance field on the same pose and envelope (fitted to orthographic views of the old mesh, in the alien's own
node coordinates: x across, y up to the head, z its front), with a welded seam ridge round the silhouette and dents where the
straps press. Eyes, nostrils and mouth are a texture, projected on the face.

  uv run -q --with numpy --with scipy --with scikit-image --with fast-simplification --with pillow python -I scripts/vivo-inflable.py <straps dump base> <out dir>

<straps dump base>: carga_red_alien as raw arrays (.POSITION.f32, .idx.u32), truck coordinates. Then scripts/vivo-injertar-malla.mjs splices <out dir>/injerto.json.
"""
import json
import sys

import fast_simplification
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

CORREAS, SALIDA = sys.argv[1:3]
NODO_T = np.array([1.72000003, 2.58939791, -0.0476])  # the alien node: translation, and -90 degrees about x
PASO = 0.0035
TRIS = 24000
VERDE = (110, 232, 92)

LO = np.array([-0.32, -0.79, -0.17])
HI = np.array([0.32, 0.79, 0.17])
ejes = [np.arange(a, b + PASO, PASO, dtype=np.float32) for a, b in zip(LO, HI)]
X, Y, Z = np.meshgrid(*ejes, indexing="ij")
P = np.stack([X, Y, Z], -1)


def unir(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def elipsoide(c, r):
    q = P - np.float32(c)
    r = np.float32(r)
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def curva(puntos, n=6):
    """The points resampled along a Catmull-Rom spline (radius included), so a bend is round and has no bulge."""
    q = np.float32([puntos[0], *puntos, puntos[-1]])
    t = np.arange(n, dtype=np.float32)[:, None] / n
    tramos = [0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
              for p0, p1, p2, p3 in zip(q, q[1:], q[2:], q[3:])]
    return np.concatenate([*tramos, q[-1:]])


def cadena(puntos, hondo=1.0):
    """A tube through (x, y, z, radius) points; hondo < 1 flattens it front to back."""
    d = np.full(X.shape, 1.0, np.float32)
    pts = curva(puntos)
    for a, b in zip(pts[:-1], pts[1:]):
        r = float(max(a[3], b[3])) + 0.08  # the field only matters near the surface: skip the rest of the grid
        caja = tuple(slice(max(0, int((min(a[k], b[k]) - r - LO[k]) / PASO)), int((max(a[k], b[k]) + r - LO[k]) / PASO) + 2) for k in range(3))
        pa, ab = a[:3], b[:3] - a[:3]
        P_ = P[caja]
        t = np.clip(((P_ - pa) @ ab) / max(float(ab @ ab), 1e-9), 0, 1)
        q = P_ - (pa + t[..., None] * ab)
        q[..., 2] /= hondo
        d[caja] = np.minimum(d[caja], (np.linalg.norm(q, axis=-1) - (a[3] + t * (b[3] - a[3]))) * min(hondo, 1.0))
    return d


# parts, each with the depth of its own seam plane
partes = []
cabeza = unir(elipsoide((-0.055, 0.597, -0.01), (0.192, 0.153, 0.126)), elipsoide((-0.036, 0.468, -0.006), (0.112, 0.118, 0.104)), 0.07)
partes.append((cabeza, -0.01, 0.012))
partes.append((cadena([(-0.022, 0.39, -0.006, 0.036), (-0.018, 0.31, -0.008, 0.036)]), -0.008, 0.026))
tronco = cadena([(-0.016, 0.285, -0.012, 0.052), (-0.012, 0.215, -0.012, 0.118), (-0.008, 0.13, -0.012, 0.132),
                 (0.004, -0.04, -0.013, 0.108), (0.008, -0.19, -0.015, 0.098)], hondo=0.82)
partes.append((tronco, -0.012, 0.018))
for lado, brazo, mano, pierna in (
    (-1, [(-0.105, 0.215, -0.03, 0.036), (-0.2, 0.228, -0.062, 0.045), (-0.226, 0.13, -0.062, 0.043), (-0.211, -0.06, -0.02, 0.037),
          (-0.195, -0.215, 0.038, 0.033), (-0.183, -0.285, 0.072, 0.036)], (-0.18, -0.315),
     [(-0.04, -0.17, -0.02, 0.068), (-0.075, -0.35, -0.028, 0.06), (-0.102, -0.49, -0.03, 0.056), (-0.131, -0.62, -0.03, 0.066),
      (-0.141, -0.675, -0.028, 0.059), (-0.158, -0.718, -0.022, 0.036)]),
    (1, [(0.095, 0.215, -0.03, 0.036), (0.2, 0.228, -0.062, 0.045), (0.228, 0.125, -0.062, 0.043), (0.212, -0.06, -0.02, 0.037),
         (0.183, -0.215, 0.038, 0.033), (0.155, -0.28, 0.072, 0.036)], (0.148, -0.31),
     [(0.052, -0.17, -0.02, 0.068), (0.103, -0.36, -0.028, 0.06), (0.136, -0.49, -0.03, 0.056), (0.177, -0.625, -0.03, 0.066),
      (0.19, -0.675, -0.028, 0.059), (0.207, -0.716, -0.022, 0.036)]),
):
    partes.append((cadena(brazo), None, 0.012))
    z_brazo = brazo
    mx, my = mano
    palma = elipsoide((mx, my, 0.086), (0.066, 0.052, 0.035))
    for dx in (-0.046, -0.0155, 0.0155, 0.046):
        largo = 0.082 - abs(dx) * 0.35
        palma = unir(palma, cadena([(mx + dx, my - 0.012, 0.09, 0.019), (mx + dx * 1.04, my - largo, 0.092, 0.0165)]), 0.006)
    dentro = -lado  # the thumb points at the body
    palma = unir(palma, cadena([(mx + dentro * 0.05, my + 0.012, 0.086, 0.022), (mx + dentro * 0.072, my - 0.045, 0.088, 0.016)]), 0.01)
    partes.append((palma, 0.088, 0.016))
    partes.append((cadena(pierna), -0.028, 0.022))


def zeta(puntos):
    """The depth of a limb's axis at each height: its seam follows it."""
    ys, zs = [p[1] for p in puntos], [p[2] for p in puntos]
    orden = np.argsort(ys)
    return np.interp(Y, np.array(ys)[orden], np.array(zs)[orden]).astype(np.float32)


BRAZOS = [
    [(-0.105, 0.215, -0.03), (-0.226, 0.13, -0.062), (-0.211, -0.06, -0.02), (-0.195, -0.215, 0.038), (-0.183, -0.285, 0.072)],
    [(0.095, 0.215, -0.03), (0.228, 0.125, -0.062), (0.212, -0.06, -0.02), (0.183, -0.215, 0.038), (0.155, -0.28, 0.072)],
]

sdf = None
peso = np.zeros(X.shape, np.float32)
costura_z = np.zeros(X.shape, np.float32)
brazo_i = 0
for d, z, k in partes:
    zc = z
    if z is None:
        zc = zeta(BRAZOS[brazo_i])
        brazo_i += 1
    w = np.exp(-np.clip(d, -0.02, 0.2) / 0.008)
    costura_z += w * zc
    peso += w
    sdf = d.copy() if sdf is None else unir(sdf, d, k)
costura_z /= np.maximum(peso, 1e-9)
sdf += 0.0055  # the old envelope: the tubes run a touch fat otherwise

# the welded seam: a thin flange round the silhouette, with the slight pucker a heat weld leaves on both sides of it
s = Z - costura_z
sdf = sdf - 0.0042 * np.exp(-(s / 0.0042) ** 2) + 0.0011 * np.exp(-((np.abs(s) - 0.012) / 0.005) ** 2)
del peso, costura_z

# the straps press into the vinyl: carve them out, with a soft shoulder
cp = np.fromfile(CORREAS + ".POSITION.f32", "f4").reshape(-1, 3)
ci = np.fromfile(CORREAS + ".idx.u32", "u4").reshape(-1, 3)
# truck (three.js axes, node at origin) -> the alien's node: inverse of -90 degrees about x
local = np.stack([cp[:, 0] - NODO_T[0], -(cp[:, 2] - NODO_T[2]), cp[:, 1] - NODO_T[1]], -1)
rng = np.random.default_rng(1)
a, b, c = local[ci[:, 0]], local[ci[:, 1]], local[ci[:, 2]]
area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
cual = rng.choice(len(ci), 120000, p=area / area.sum())
r1, r2 = np.sqrt(rng.random((len(cual), 1))), rng.random((len(cual), 1))
muestras = a[cual] * (1 - r1) + b[cual] * r1 * (1 - r2) + c[cual] * r1 * r2
muestras = np.concatenate([muestras, local])
muestras = muestras[np.all((muestras > LO) & (muestras < HI), axis=1)]
if len(muestras):
    cerca = np.argwhere(sdf < 0.02)
    lejos, _ = cKDTree(muestras).query(LO + cerca * PASO, distance_upper_bound=0.03)
    hueco = 0.0045 - np.minimum(lejos, 0.03)  # inside this distance of a strap there is no vinyl
    idx = tuple(cerca.T)
    v = sdf[idx]
    k = 0.012
    h = np.clip(0.5 + 0.5 * (v - hueco) / k, 0, 1)  # smooth max
    sdf[idx] = v * h + hueco * (1 - h) + k * h * (1 - h)

vert, tri, _, _ = marching_cubes(sdf, 0.0, spacing=(PASO,) * 3)
vert = (vert + LO).astype(np.float32)
vert, tri = fast_simplification.simplify(vert, tri.astype(np.int32), target_count=TRIS, agg=5)
vert = vert.astype(np.float32)

# smooth normals straight from the field, so the decimated mesh still shades the seam
gx, gy, gz = np.gradient(sdf, PASO)
coord = ((vert - LO) / PASO).T
nor = np.stack([map_coordinates(g, coord, order=1) for g in (gx, gy, gz)], -1)
nor /= np.linalg.norm(nor, axis=1, keepdims=True) + 1e-9
# the winding has to agree with them
cara = np.cross(vert[tri[:, 1]] - vert[tri[:, 0]], vert[tri[:, 2]] - vert[tri[:, 0]])
if (np.einsum("ij,ij->i", cara, nor[tri].sum(1)) < 0).mean() > 0.5:
    tri = tri[:, ::-1]

# ---- the face texture: a front projection of the head; every other triangle reads one plain green texel
CAJA = (-0.275, 0.165, 0.36, 0.80)  # x0, x1, y0, y1 of the projection
N, SS = 512, 4
img = Image.new("RGB", (N * SS, N * SS), VERDE)


def px(x, y):
    return ((x - CAJA[0]) / (CAJA[1] - CAJA[0]) * N * SS, (CAJA[3] - y) / (CAJA[3] - CAJA[2]) * N * SS)


def almendra(cx, cy, largo, ancho, ang, color, punta=0.0):
    """An almond eye: an ellipse narrowing towards its inner end (+t when punta > 0)."""
    t = np.linspace(0, 2 * np.pi, 180)
    u = largo * np.cos(t)
    v = ancho * np.sin(t) * (1 - punta * np.cos(t))
    co, se = np.cos(ang), np.sin(ang)
    ImageDraw.Draw(img).polygon([px(cx + a * co - b * se, cy + a * se + b * co) for a, b in zip(u, v)], fill=color)


almendra(-0.135, 0.562, 0.067, 0.04, np.radians(-31), (7, 9, 8), punta=0.24)
almendra(0.038, 0.578, 0.072, 0.041, np.radians(36), (7, 9, 8), punta=-0.24)
for cx, cy in ((-0.128, 0.579), (0.052, 0.601)):
    almendra(cx, cy, 0.0125, 0.0095, 0.5, (226, 240, 232))
for cx in (-0.058, -0.028):
    almendra(cx, 0.482, 0.0038, 0.0052, 0, (34, 92, 36))
d = ImageDraw.Draw(img)
boca = [px(-0.043 + 0.03 * t, 0.453 - 0.007 * (1 - t * t)) for t in np.linspace(-1, 1, 30)]
d.line(boca, fill=(34, 100, 38), width=int(SS * 3.4), joint="curve")
img.resize((N, N), Image.LANCZOS).save(f"{SALIDA}/inflable.webp", quality=92, method=6)

frente = (vert[tri][:, :, 2].min(1) > 0.0) & (vert[tri][:, :, 1].min(1) > 0.385)
llave = tri.astype(np.int64) * 2 + frente[:, None]
usados, nuevo = np.unique(llave, return_inverse=True)
tri2 = nuevo.reshape(-1, 3).astype(np.uint32)
viejo = usados // 2
con_cara = usados % 2 == 1
pos2, nor2 = vert[viejo], nor[viejo].astype(np.float32)
uv = np.full((len(usados), 2), 0.02, np.float32)
uv[con_cara, 0] = (pos2[con_cara, 0] - CAJA[0]) / (CAJA[1] - CAJA[0])
uv[con_cara, 1] = (CAJA[3] - pos2[con_cara, 1]) / (CAJA[3] - CAJA[2])

pos2.astype("<f4").tofile(f"{SALIDA}/inflable.POSITION.f32")
nor2.astype("<f4").tofile(f"{SALIDA}/inflable.NORMAL.f32")
uv.astype("<f4").tofile(f"{SALIDA}/inflable.TEXCOORD_0.f32")
tri2.astype("<u4").tofile(f"{SALIDA}/inflable.idx.u32")
# roughness a little over the shipped 0.12: that sharp a mirror read as wet plastic
json.dump({"partes": [{"nodo": "k3_alien", "datos": "inflable", "mapas": {"base": "inflable.webp"}, "rugosidad": 0.22}]}, open(f"{SALIDA}/injerto.json", "w"))

# how the straps sit on it: distance of every strap vertex to the new surface, negative = inside the vinyl
dentro = np.all((local > LO) & (local < HI), axis=1)
dist = map_coordinates(sdf, ((local[dentro] - LO) / PASO).T, order=1)
print(json.dumps({"tris": len(tri2), "verts": len(pos2), "min": pos2.min(0).round(3).tolist(), "max": pos2.max(0).round(3).tolist(),
                  "straps_inside": int((dist < 0).sum()), "straps_min_gap_mm": round(float(dist.min()) * 1000, 1),
                  "strap_verts_within_12mm": int((dist < 0.012).sum())}))
