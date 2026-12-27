# The seven r1 stickers on the roof load (owner 2026-12-27: "put them where they actually belong"): each one once, at a real sticker's
# size, a little turned. On the cases it lies flat on one black panel; on the bags and the guitar case it bends with the cloth. It runs
# last, on the load vivo-carga.py built (run vivo-carga.py, splice it, dump that file, then this, then splice again):
#   for n in carga_ k3_ rack_; do GT=<gltf-transform dir> bun scripts/vivo-volcar.mjs <new.glb> $n <dumps>; done
#   uv run --with pillow python -I blender/carga_atlas.py <atlas>
#   uv run --with numpy --with scipy --with pillow python -I scripts/vivo-calcas.py <dumps> <atlas> <out>
#   GT=... bun scripts/vivo-injertar-malla.mjs <out> <new.glb>
# It fails if a sticker leaves its black panel or if the stop cameras lose more than 0.3 % of its word to anything.
# The cameras are scripts/fixtures/camaras-carga.json: the page's own, read at stops 2 and 3 at 390 and 1440.
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

AQUI = os.path.dirname(os.path.abspath(__file__))
ARTE = os.path.join(AQUI, "..", "blender", "props", "calcas-r1")

S = 0.7071068
GIRO_Y = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float)  # the cases' and guitar cases' quarter turn
NODOS = {"k3_bolsa": ((1.42, 2.182075, -0.65005), np.eye(3)), "k3_mochila": ((2.02, 2.13936, -0.679234), np.eye(3)),
         "k3_guitarra_a": ((1.24891, 2.508522, -0.0476), GIRO_Y), "k3_guitarra_b": ((2.191494, 2.508522, -0.0476), GIRO_Y),
         "k3_maleta_a": ((1.373719, 2.241907, -0.0476), GIRO_Y), "k3_maleta_b": ((2.066415, 2.241907, -0.0476), GIRO_Y),
         "k3_alien.004": ((1.72, 2.589398, -0.0476), np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)),
         "k3_dona.004": ((1.72, 2.176463, 1.0552), np.eye(3))}

# face -> (right, up, out) as whoever looks at it sees them
CARAS = {"+z": ((1, 0, 0), (0, 1, 0), (0, 0, 1)), "-z": ((-1, 0, 0), (0, 1, 0), (0, 0, -1)),
         "-x": ((0, 0, 1), (0, 1, 0), (-1, 0, 0)), "+y": ((1, 0, 0), (0, 0, -1), (0, 1, 0))}

# id, node, face, centre (the two world coordinates in the face's plane: x y, x y, z y, x z), turn (degrees, anticlockwise), size
# (of calcas3.json's), stop whose camera reads it, flat
CALCAS = [
    ("r1-gallo", "k3_maleta_a", "+z", (1.300, 2.185), -5, 0.50, 3, True),
    ("r1-placa", "k3_maleta_b", "+z", (2.140, 2.205), 4, 0.64, 3, True),
    ("r1-slogan", "k3_maleta_a", "+z", (1.506, 2.170), 2, 0.46, 3, True),
    ("r1-arriba", "k3_maleta_b", "+z", (1.930, 2.190), -8, 0.55, 3, True),
    ("r1-x-holo", "k3_bolsa", "-z", (1.390, 2.150), -8, 0.60, 2, False),
    ("r1-corazon", "k3_mochila", "-z", (1.993, 2.055), 6, 0.45, 2, False),
    ("r1-bubu", "k3_guitarra_a", "+y", (1.250, 0.315), 82, 0.75, 3, False),
]
# what a cord may not cover, in fractions of the sticker's picture (left, top, right, bottom); the whole art where not listed
LEER = {"r1-gallo": [(0.62, 0.05, 0.82, 0.28), (0.20, 0.70, 0.85, 0.88)], "r1-placa": [(0.12, 0.14, 0.88, 0.80)],
        "r1-corazon": [(0.24, 0.68, 0.76, 0.84)]}
FLOTA = 0.0015  # off the surface: enough not to flicker

leer = lambda f, k: np.fromfile(f, "<f4").reshape(-1, k).astype(float)
indices = lambda f: np.fromfile(f, "<u4").reshape(-1, 3).astype(np.int64)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def malla(dumps, nodo, primitiva=0):
    """World points and triangles of one primitive of the dumped load."""
    P = leer(f"{dumps}/{nodo}-{primitiva}.POSITION.f32", 3)
    if nodo in NODOS:
        t, R = NODOS[nodo]
        P = P @ R.T + np.array(t)
    elif nodo.startswith("rack_"):
        raise ValueError(nodo)
    return P, indices(f"{dumps}/{nodo}-{primitiva}.idx.u32")


class Superficie:
    """One face of one piece seen along its outward direction: where a sticker's point lands on it."""

    def __init__(self, dumps, nodo, cara):
        r, u, n = (np.array(v, float) for v in CARAS[cara])
        self.r, self.u, self.n = r, u, n
        P, I = malla(dumps, nodo)
        fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
        vn = np.zeros_like(P)
        for k in range(3):
            np.add.at(vn, I[:, k], fn)
        de_frente = unit(fn) @ n > 0.15
        self.I, self.vn = I[de_frente], unit(vn)
        self.P = P
        self.plano = np.stack([P @ r, P @ u], 1)
        self.alto = P @ n
        self.uv = self.metal = None
        uv = f"{dumps}/{nodo}-0.TEXCOORD_0.f32"
        orm = f"{dumps}/{nodo}-0.orm.webp"
        if os.path.exists(orm):
            self.uv, self.metal = leer(uv, 2), np.asarray(Image.open(orm).convert("RGB"))[..., 2] / 255

    def bajo(self, q):
        """For each (right, up) point: the outermost height, the normal there and the metalness (0 where the piece has none)."""
        t = self.plano[self.I]
        alto, normal, metal = np.full(len(q), -np.inf), np.zeros((len(q), 3)), np.zeros(len(q))
        cerca = (t.max(1) >= q.min(0)).all(1) & (t.min(1) <= q.max(0)).all(1)
        for f, (a, b, c) in zip(np.nonzero(cerca)[0], t[cerca]):
            den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(den) < 1e-12:
                continue
            l1 = ((b[1] - c[1]) * (q[:, 0] - c[0]) + (c[0] - b[0]) * (q[:, 1] - c[1])) / den
            l2 = ((c[1] - a[1]) * (q[:, 0] - c[0]) + (a[0] - c[0]) * (q[:, 1] - c[1])) / den
            dentro = np.nonzero((l1 >= -1e-6) & (l2 >= -1e-6) & (l1 + l2 <= 1 + 1e-6))[0]
            if not len(dentro):
                continue
            w = np.stack([l1[dentro], l2[dentro], 1 - l1[dentro] - l2[dentro]], 1)
            ids = self.I[f]
            h = w @ self.alto[ids]
            gana = h > alto[dentro]
            k = dentro[gana]
            alto[k] = h[gana]
            normal[k] = w[gana] @ self.vn[ids]
            if self.metal is not None:
                uv = w[gana] @ self.uv[ids]
                tam = self.metal.shape[0]
                metal[k] = self.metal[np.clip((uv[:, 1] % 1 * tam).astype(int), 0, tam - 1), np.clip((uv[:, 0] % 1 * tam).astype(int), 0, tam - 1)]
        return alto, unit(normal), metal


class Calca:
    def __init__(self, dumps, atlas, id, nodo, cara, centro, giro, esc, parada, plana):
        self.id, self.nodo, self.parada, self.plana = id, nodo, parada, plana
        self.sup = Superficie(dumps, nodo, cara)
        a = atlas[id]
        self.w, self.h = a["w"] * esc, a["h"] * esc
        self.uv = (a["uv"][0], 1 - a["uv"][3], a["uv"][2], 1 - a["uv"][1])  # glTF: v down
        self.alfa = np.asarray(Image.open(os.path.join(ARTE, id + ".png")).convert("RGBA"))[..., 3] > 127
        g = np.radians(giro)
        self.der = np.array([np.cos(g), np.sin(g)])
        self.arr = np.array([-np.sin(g), np.cos(g)])
        if cara == "+y":
            centro = (centro[0], -centro[1])
        elif cara == "-z":
            centro = (-centro[0], centro[1])
        self.centro = np.array(centro, float)

    def plano(self, s, t):
        """(right, up) on the face of the picture's point s from the left, t from the top (fractions)."""
        return self.centro + np.outer((s - 0.5) * self.w, self.der) + np.outer((0.5 - t) * self.h, self.arr)

    def arte(self, paso=0.004, cajas=None):
        """Fractions (s, t) of the opaque art, every `paso` metres, inside `cajas` if given."""
        s, t = np.meshgrid(np.linspace(0, 1, int(self.w / paso) + 2), np.linspace(0, 1, int(self.h / paso) + 2))
        s, t = s.ravel(), t.ravel()
        H, W = self.alfa.shape
        dentro = self.alfa[np.minimum((t * H).astype(int), H - 1), np.minimum((s * W).astype(int), W - 1)]
        if cajas:
            dentro &= np.any([(s >= a) & (s <= c) & (t >= b) & (t <= d) for a, b, c, d in cajas], axis=0)
        return s[dentro], t[dentro]

    def mundo(self, s, t):
        """The points on the piece, FLOTA off it, with the surface normal there."""
        q = self.plano(s, t)
        alto, normal, _ = self.sup.bajo(q)
        assert np.isfinite(alto).all(), f"{self.id}: off the piece"
        if self.plana:  # one plane for the whole sticker, fitted to the panel under its art
            alto = np.c_[q, np.ones(len(q))] @ self.ajuste
            normal = np.tile(unit(self.sup.n - self.ajuste[0] * self.sup.r - self.ajuste[1] * self.sup.u), (len(q), 1))
        P = np.outer(q[:, 0], self.sup.r) + np.outer(q[:, 1], self.sup.u) + np.outer(alto, self.sup.n)
        return P + normal * FLOTA, normal

    def asentar(self):
        """Fits the flat stickers' plane and measures how far the art is from lying on its panel."""
        q = self.plano(*self.arte())
        alto, _, metal = self.sup.bajo(q)
        assert np.isfinite(alto).all(), f"{self.id}: off the piece"
        A = np.c_[q, np.ones(len(q))]
        if self.plana:
            self.ajuste = np.linalg.lstsq(A, alto, rcond=None)[0]
            r = alto - A @ self.ajuste
            self.ajuste[2] += max(r.max(), 0)  # never under the skin
            return {"off_plane_mm": [round(float(r.min()) * 1000, 1), round(float(r.max()) * 1000, 1)], "on_metal_pct": round(float((metal > 0.3).mean()) * 100, 2)}
        return {"depth_range_mm": round(float(np.ptp(alto)) * 1000, 1)}

    def malla(self):
        paso = 0.05 if self.plana else 0.008
        nx, ny = max(2, int(np.ceil(self.w / paso))), max(2, int(np.ceil(self.h / paso)))
        s, t = np.meshgrid(np.linspace(0, 1, nx + 1), np.linspace(0, 1, ny + 1))
        s, t = s.ravel(), t.ravel()
        if self.plana:
            P, N = self.mundo(s, t)
        else:  # a corner of the transparent margin may hang past the cloth: it takes its neighbour's depth
            q = self.plano(s, t)
            alto, N, _ = self.sup.bajo(q)
            sin = ~np.isfinite(alto)
            if sin.any():
                k = cKDTree(q[~sin]).query(q[sin])[1]
                alto[sin], N[sin] = alto[~sin][k], N[~sin][k]
            P = np.outer(q[:, 0], self.sup.r) + np.outer(q[:, 1], self.sup.u) + np.outer(alto, self.sup.n) + N * (FLOTA + 0.001)
        u0, v0, u1, v1 = self.uv
        UV = np.stack([u0 + (u1 - u0) * s, v0 + (v1 - v0) * t], 1)
        k = lambda i, j: j * (nx + 1) + i
        I = np.array([tri for j in range(ny) for i in range(nx) for tri in ((k(i, j), k(i, j + 1), k(i + 1, j + 1)), (k(i, j), k(i + 1, j + 1), k(i + 1, j)))])
        if (np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]) @ self.sup.n).sum() < 0:
            I = I[:, ::-1]
        return P, N, UV, I


class Vista:
    """What a stop camera sees of the load: the depth of the nearest thing in each pixel (a z-buffer: the big triangles of a case's
    panel would win over the sticker lying on them if triangles were only sorted and painted)."""

    def __init__(self, dumps, cam, ancho, alto, triangulos):
        self.M = np.array(cam["pv"]).reshape(4, 4).T
        self.ancho, self.alto = ancho, alto
        px, w = self.proyectar(triangulos.reshape(-1, 3))
        px, w = px.reshape(-1, 3, 2), w.reshape(-1, 3)
        ve = (w > 0.05).all(1) & (px[..., 0].max(1) >= 0) & (px[..., 0].min(1) < ancho) & (px[..., 1].max(1) >= 0) & (px[..., 1].min(1) < alto)
        cerca = np.zeros((alto, ancho))  # 1/w, linear across a triangle on screen
        for (a, b, c), iw in zip(px[ve], 1 / w[ve]):
            den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(den) < 1e-9:
                continue
            x0, y0 = max(int(min(a[0], b[0], c[0])), 0), max(int(min(a[1], b[1], c[1])), 0)
            x1, y1 = min(int(max(a[0], b[0], c[0])) + 1, ancho), min(int(max(a[1], b[1], c[1])) + 1, alto)
            if x0 >= x1 or y0 >= y1:
                continue
            x, y = np.arange(x0, x1) + 0.5 - c[0], np.arange(y0, y1)[:, None] + 0.5 - c[1]
            l1, l2 = ((b[1] - c[1]) * x + (c[0] - b[0]) * y) / den, ((c[1] - a[1]) * x + (a[0] - c[0]) * y) / den
            v = np.where((l1 >= 0) & (l2 >= 0) & (l1 + l2 <= 1), l1 * iw[0] + l2 * iw[1] + (1 - l1 - l2) * iw[2], 0)
            np.maximum(cerca[y0:y1, x0:x1], v, out=cerca[y0:y1, x0:x1])
        self.hondo = 1 / np.maximum(cerca, 1e-9)

    def proyectar(self, P):
        """(pixel, depth along the view)."""
        h = np.c_[P, np.ones(len(P))] @ self.M.T
        w = np.where(np.abs(h[:, 3]) < 1e-9, 1e-9, h[:, 3])
        return np.c_[(h[:, 0] / w + 1) * self.ancho / 2, (1 - h[:, 1] / w) * self.alto / 2], h[:, 3]

    def tapado(self, P):
        """(share of the points behind something, share out of the frame)."""
        px, w = self.proyectar(P)
        x, y = np.floor(px[:, 0]).astype(int), np.floor(px[:, 1]).astype(int)
        en = (x >= 0) & (x < self.ancho) & (y >= 0) & (y < self.alto)
        return float((self.hondo[y[en], x[en]] < w[en] - 0.006).sum() / len(P)), float(1 - en.mean())


def vistas(dumps):
    """The two stop cameras that read stickers, at both widths, over everything on the roof that can stand in front of one."""
    nombres = [f[:-len("-0.POSITION.f32")] for f in os.listdir(dumps) if f.endswith("-0.POSITION.f32") and f.startswith(("k3_", "carga_"))]
    tris = []
    for n in nombres:
        P, I = malla(dumps, n)
        tris.append(P[I])
    tris = np.concatenate(tris)
    camaras = json.load(open(os.path.join(AQUI, "fixtures", "camaras-carga.json")))
    return {(p, w): Vista(dumps, camaras[f"p{p}-{w}"], w * 3, h * 3, tris) for p in (2, 3) for w, h in ((390, 844), (1440, 900))}


def medir(c, vs):
    s, t = c.arte(0.004, LEER.get(c.id))
    leido = c.mundo(s, t)[0]
    todo = c.mundo(*c.arte(0.006))[0]
    sal = {}
    for w in (390, 1440):
        v = vs[(c.parada, w)]
        sal[w] = {"read_covered_pct": round(v.tapado(leido)[0] * 100, 1), "art_covered_pct": round(v.tapado(todo)[0] * 100, 1),
                  "off_frame_pct": round(v.tapado(todo)[1] * 100, 1)}
    return sal


if __name__ == "__main__":
    DUMPS, ATLAS, SALIDA = sys.argv[1:4]
    os.makedirs(SALIDA, exist_ok=True)
    atlas = json.load(open(os.path.join(ATLAS, "calcas_atlas.json"), encoding="utf8"))
    calcas = [Calca(DUMPS, atlas, *fila) for fila in CALCAS]
    vs = vistas(DUMPS)
    informe, mal = {}, []
    for c in calcas:
        info = c.asentar()
        info.update(medir(c, vs))
        info["size_cm"] = [round(c.w * 100, 1), round(c.h * 100, 1)]
        informe[c.id] = info
        if c.plana and (info["on_metal_pct"] > 0.5 or max(map(abs, info["off_plane_mm"])) > 2.5):
            mal.append((c.id, "not on its black panel"))
        if any(info[w]["read_covered_pct"] > 0.3 or info[w]["off_frame_pct"] > 0 for w in (390, 1440)):
            mal.append((c.id, "covered or out of frame"))
    partes = []
    for nodo in sorted({n for n in NODOS if n.startswith(("k3_maleta", "k3_guitarra", "k3_bolsa", "k3_mochila"))}):
        suyas = [c.malla() for c in calcas if c.nodo == nodo]
        if not suyas:
            partes.append({"nodo": nodo, "material": "calcas_atlas", "quitar": True})
            continue
        base = np.cumsum([0] + [len(m[0]) for m in suyas])
        P, N, UV = (np.concatenate([m[k] for m in suyas]) for k in range(3))
        I = np.concatenate([m[3] + base[i] for i, m in enumerate(suyas)])
        t, R = NODOS[nodo]
        for nombre, v in (("POSITION", (P - np.array(t)) @ R), ("NORMAL", N @ R), ("TEXCOORD_0", UV)):
            v.astype("<f4").tofile(f"{SALIDA}/calca_{nodo}.{nombre}.f32")
        I.astype("<u4").tofile(f"{SALIDA}/calca_{nodo}.idx.u32")
        partes.append({"nodo": nodo, "material": "calcas_atlas", "datos": f"calca_{nodo}"})
    json.dump({"partes": partes}, open(f"{SALIDA}/injerto.json", "w"))
    print(json.dumps(informe, indent=1))
    assert not mal, mal
