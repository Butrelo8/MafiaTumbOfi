"""Ticket 31 numbers: first presented frame against the fully streamed one, and the cast's connected pieces in each.
  uv run -q --with numpy --with pillow --with scipy python -I apertura-diff.py <viewport> <etiqueta>
The cast mask of a frame = pixels that differ from the cast-less frame (sincast) by more than UMBRAL (max channel). A detached limb shows up as a
connected piece of the mask that no body joins: count the pieces above MIN_AREA px in `primero` and in `completo`; the same count and the same
total mask area (within the body's detail) mean the swap does not move the silhouette."""
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

vista, et = sys.argv[1], sys.argv[2]
UMBRAL, MIN_AREA = 12, 150


def leer(n):
    return np.asarray(Image.open(f"{vista}-{et}-{n}.png").convert("RGB")).astype(int)


pri, com, sin = leer("primero"), leer("completo"), leer("sincast")


def masc(f):
    return ndi.binary_closing(np.abs(f - sin).max(axis=2) > UMBRAL, iterations=2)


mp, mc = masc(pri), masc(com)


def piezas(m):
    lab, n = ndi.label(m)
    areas = ndi.sum(m, lab, range(1, n + 1)) if n else []
    return sorted([int(a) for a in areas if a >= MIN_AREA], reverse=True)


d = np.abs(pri - com).max(axis=2)
union = mp | mc
r = {
    "vista": vista, "etiqueta": et, "px": int(d.size),
    "mascara_primero_px": int(mp.sum()), "mascara_completo_px": int(mc.sum()),
    "iou_mascaras": round(float((mp & mc).sum() / max(1, union.sum())), 4),
    "solo_en_primero_px": int((mp & ~mc).sum()), "solo_en_completo_px": int((mc & ~mp).sum()),
    "diff_medio_en_union": round(float(d[union].mean()), 2), "diff_p95_en_union": int(np.percentile(d[union], 95)),
    "diff_fuera_de_union_gt12_px": int(((d > UMBRAL) & ~union).sum()),
    "piezas_primero": piezas(mp), "piezas_completo": piezas(mc),
}
print(json.dumps(r, indent=1))
json.dump(r, open(f"{vista}-{et}-numeros.json", "w"), indent=1)
Image.fromarray(np.clip(np.dstack([d * 4] * 3), 0, 255).astype(np.uint8)).save(f"{vista}-{et}-diff.png")
