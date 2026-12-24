"""The two flight cases on the roof, rebuilt from their Tripo source (2026-12-24, owner: "low quality models").

The shipped cases read as crumpled liquid chrome, for two reasons. The source's roughness map is near 0 (median 0.02 as shipped), so the
whole case was a mirror; and the 12k decimation carried one smooth normal field over everything, with a noisy normal map on top, so the
flat panels waved and the edges melted. This decimates the 1.97 M source again, splits the normals at the hard edges, drops the normal
map and bakes colour and a corrected roughness / metalness into a fresh atlas. The stickers move onto the new surface.

  uv run -q --with numpy --with scipy --with fast-simplification --with xatlas --with pillow python -I scripts/vivo-maleta.py <flight.glb> <stickers dir> <out dir>

<stickers dir>: the calcas_atlas primitive of each case as raw arrays, k3_maleta_{a,b}-1.{POSITION,TEXCOORD_0}.f32 and .idx.u32, in the
case's node coordinates. Then scripts/vivo-injertar-malla.mjs splices <out dir>/injerto.json.
"""
import io
import json
import struct
import sys

import fast_simplification
import numpy as np
import xatlas
from PIL import Image
from scipy.ndimage import distance_transform_edt, median_filter
from scipy.spatial import cKDTree

FUENTE, CALCAS, SALIDA = sys.argv[1:4]
TRIS = 26000
N = 1024
ESCALA, CENTRO = 0.88, np.array([0.0, 0.212, 0.0])  # the case's size on this roof (docs/handoffs/2026-11-20-carga-nueva.md)
PLIEGUE = np.cos(np.radians(38))
# roughness of brushed aluminium and of the black laminate panels; the source says about 0 for both
RUG_METAL, RUG_PANEL = 0.40, 0.56

b = open(FUENTE, "rb").read()
largo = struct.unpack_from("<I", b, 12)[0]
j = json.loads(b[20:20 + largo])
bin_ = b[28 + largo:]


def acceso(i):
    a = j["accessors"][i]
    v = j["bufferViews"][a["bufferView"]]
    assert not v.get("byteStride")
    tipo = {5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]]
    k = {"VEC3": 3, "VEC2": 2, "SCALAR": 1}[a["type"]]
    return np.frombuffer(bin_, tipo, a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)


def imagen(i):
    v = j["bufferViews"][j["images"][i]["bufferView"]]
    return np.asarray(Image.open(io.BytesIO(bin_[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]])).convert("RGB"))


prim = j["meshes"][0]["primitives"][0]
src_p = (acceso(prim["attributes"]["POSITION"]) - CENTRO) * ESCALA
src_uv = acceso(prim["attributes"]["TEXCOORD_0"])
src_i = acceso(prim["indices"]).reshape(-1, 3)
mat = j["materials"][prim["material"]]
foto = lambda ref: imagen(j["textures"][ref["index"]]["source"])
base = foto(mat["pbrMetallicRoughness"]["baseColorTexture"])
rm = foto(mat["pbrMetallicRoughness"]["metallicRoughnessTexture"])

# ---- geometry: weld, decimate, split the normals where the surface creases
_, primero, inv = np.unique(np.round(src_p * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True)
pos, tri = fast_simplification.simplify(src_p[primero].astype(np.float32), inv.ravel()[src_i].astype(np.int32), target_count=TRIS, agg=4)
tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
cara = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]]).astype(np.float64)
area = np.linalg.norm(cara, axis=1)
tri, cara, area = tri[area > 1e-12], cara[area > 1e-12], area[area > 1e-12]
unit = cara / area[:, None]

esquinas = [[] for _ in range(len(pos))]
for f, t in enumerate(tri):
    for k in range(3):
        esquinas[t[k]].append((f, k))
nuevo_tri = np.zeros_like(tri)
verts, normales = [], []
for v, lista in enumerate(esquinas):
    grupos = []  # [summed normal, corners]
    for f, k in sorted(lista, key=lambda e: -area[e[0]]):
        e1 = pos[tri[f][(k + 1) % 3]] - pos[v]
        e2 = pos[tri[f][(k + 2) % 3]] - pos[v]
        ang = np.arccos(np.clip(e1 @ e2 / (np.linalg.norm(e1) * np.linalg.norm(e2) + 1e-12), -1, 1))
        for g in grupos:
            if g[0] @ unit[f] > PLIEGUE * np.linalg.norm(g[0]):
                g[0] += cara[f] * ang
                g[1].append((f, k))
                break
        else:
            grupos.append([cara[f] * ang, [(f, k)]])
    for n, quienes in grupos:
        for f, k in quienes:
            nuevo_tri[f, k] = len(verts)
        verts.append(pos[v])
        normales.append(n / (np.linalg.norm(n) + 1e-12))
verts, normales = np.float32(verts), np.float32(normales)

# ---- a fresh atlas
atlas = xatlas.Atlas()
atlas.add_mesh(verts, nuevo_tri.astype(np.uint32), normales)
opciones = xatlas.PackOptions()
opciones.resolution, opciones.padding, opciones.bilinear = N, 3, True
corte = xatlas.ChartOptions()
corte.max_cost = 8.0  # fewer, larger charts
atlas.generate(chart_options=corte, pack_options=opciones)
vmap, idx, uv = atlas[0]
pos2, nor2, idx, uv = verts[vmap], normales[vmap], idx.astype(np.uint32), np.float32(uv)

# ---- bake: each texel takes the colour of the nearest source vertex
donde = np.full((N, N, 3), np.nan, np.float32)
for t in idx:
    a, b_, c = uv[t] * N - 0.5
    x0, y0 = np.floor(np.minimum(np.minimum(a, b_), c)).astype(int)
    x1, y1 = np.ceil(np.maximum(np.maximum(a, b_), c)).astype(int)
    den = (b_[1] - c[1]) * (a[0] - c[0]) + (c[0] - b_[0]) * (a[1] - c[1])
    if abs(den) < 1e-9:
        continue
    X, Y = np.meshgrid(np.arange(max(x0, 0), min(x1 + 1, N)), np.arange(max(y0, 0), min(y1 + 1, N)))
    l1 = ((b_[1] - c[1]) * (X - c[0]) + (c[0] - b_[0]) * (Y - c[1])) / den
    l2 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den
    m = (l1 >= -0.02) & (l2 >= -0.02) & (l1 + l2 <= 1.02)
    p = pos2[t]
    donde[Y[m], X[m]] = l1[m, None] * p[0] + l2[m, None] * p[1] + (1 - l1[m] - l2[m])[:, None] * p[2]

lleno = ~np.isnan(donde[..., 0])
arbol = cKDTree(src_p)
_, cerca = arbol.query(donde[lleno], k=4, workers=-1)


def muestra(img, q):
    h, w = img.shape[:2]
    return img[np.clip((src_uv[q, 1] % 1) * h, 0, h - 1).astype(int), np.clip((src_uv[q, 0] % 1) * w, 0, w - 1).astype(int)].astype(np.float32) / 255


color = muestra(base, cerca).mean(1)
# metal or panel: the source's metalness, voted over the neighbours so a boundary stays clean
metal = np.clip((muestra(rm, cerca)[..., 2].mean(1) - 0.3) / 0.4, 0, 1)
rug = RUG_PANEL + (RUG_METAL - RUG_PANEL) * metal
# brushed aluminium: a whisper of the source's own brightness in the roughness, so a flat run is not one dead tone
rug += metal * np.clip(0.75 - color.mean(1), -0.1, 0.2) * 0.25


def rellenar(img):
    """Dilate the charts into the gutters so no mip picks up the background."""
    _, (iy, ix) = distance_transform_edt(~lleno, return_indices=True)
    return img[iy, ix]


bc = np.zeros((N, N, 3), np.float32)
bc[lleno] = color
orm = np.zeros((N, N, 3), np.float32)
orm[lleno] = np.stack([np.ones_like(rug), rug, metal], -1)
# the nearest source vertex speckles: a 3 texel median takes the grain out and keeps the edges
Image.fromarray((median_filter(rellenar(bc), size=(3, 3, 1)) * 255 + 0.5).astype(np.uint8)).save(f"{SALIDA}/maleta-base.webp", quality=82, method=6)
Image.fromarray((rellenar(orm) * 255 + 0.5).astype(np.uint8)).resize((N // 2, N // 2), Image.LANCZOS).save(f"{SALIDA}/maleta-orm.webp", quality=90, method=6)


def guardar(nombre, p, n, t, i):
    p.astype("<f4").tofile(f"{SALIDA}/{nombre}.POSITION.f32")
    n.astype("<f4").tofile(f"{SALIDA}/{nombre}.NORMAL.f32")
    t.astype("<f4").tofile(f"{SALIDA}/{nombre}.TEXCOORD_0.f32")
    i.astype("<u4").tofile(f"{SALIDA}/{nombre}.idx.u32")


guardar("maleta", pos2, nor2, uv, idx)
partes = []
for letra in "ab":
    partes.append({"nodo": f"k3_maleta_{letra}", "material": "maleta", "datos": "maleta", "mapas": {"base": "maleta-base.webp", "orm": "maleta-orm.webp"}, "sin": ["normalTexture"]})

# ---- the stickers, back on the surface: each vertex keeps its place along it and sits 2.5 mm off
rng = np.random.default_rng(0)
a, b_, c = pos2[idx[:, 0]], pos2[idx[:, 1]], pos2[idx[:, 2]]
peso = np.linalg.norm(np.cross(b_ - a, c - a), axis=1)
f = rng.choice(len(idx), 1500000, p=peso / peso.sum())
r1, r2 = np.sqrt(rng.random((len(f), 1))), rng.random((len(f), 1))
suelo = a[f] * (1 - r1) + b_[f] * r1 * (1 - r2) + c[f] * r1 * r2
suelo_n = np.cross(b_[f] - a[f], c[f] - a[f])
suelo_n /= np.linalg.norm(suelo_n, axis=1, keepdims=True) + 1e-12
piso = cKDTree(suelo)
movidos = {}
for letra in "ab":
    p = np.fromfile(f"{CALCAS}/k3_maleta_{letra}-1.POSITION.f32", "<f4").reshape(-1, 3)
    t = np.fromfile(f"{CALCAS}/k3_maleta_{letra}-1.TEXCOORD_0.f32", "<f4").reshape(-1, 2)
    i = np.fromfile(f"{CALCAS}/k3_maleta_{letra}-1.idx.u32", "<u4").reshape(-1, 3)
    # the sticker's own facing, not the surface's under one vertex: a rivet must not fold it
    fn = np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]])
    vn = np.zeros_like(p)
    for k in range(3):
        np.add.at(vn, i[:, k], fn)
    vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
    q = p.copy()
    for v in range(len(p)):
        # the surface the vertex's normal line crosses nearest to it
        cercanos = piso.query_ball_point(p[v], 0.03)
        if not cercanos:
            continue
        d = suelo[cercanos] - p[v]
        a_lo_largo = d @ vn[v]
        lejos_de_la_linea = np.linalg.norm(d - a_lo_largo[:, None] * vn[v], axis=1)
        en_linea = (lejos_de_la_linea < 0.006) & (suelo_n[cercanos] @ vn[v] > 0.3)
        if en_linea.any():
            aqui = a_lo_largo[en_linea]
            q[v] = p[v] + vn[v] * (aqui[np.argmin(np.abs(aqui))] + 0.0025)
    movidos[letra] = float(np.abs(q - p).max())
    guardar(f"calcas_{letra}", q, vn, t, i)
    partes.append({"nodo": f"k3_maleta_{letra}", "material": "calcas_atlas", "datos": f"calcas_{letra}"})

json.dump({"partes": partes}, open(f"{SALIDA}/injerto.json", "w"), indent=1)
print(json.dumps({"tris": len(idx), "verts": len(pos2), "min": pos2.min(0).round(3).tolist(), "max": pos2.max(0).round(3).tolist(),
                  "atlas_used": round(float(lleno.mean()), 2), "stickers_moved_mm": {k: round(v * 1000, 1) for k, v in movidos.items()}}))
