#!/usr/bin/env python3
"""Packs blender/vivo_bake.py's `cabina` bake (cabina-horno.npz) into the page's per-vertex payloads (ticket 23).

The phone uses `cabina-telefono/*` (all vertices, exported under `cabina/*` in the bin); desktop keeps the rail-visible `cabina/*` set and
its live-lit remainder. This lets the phone avoid the old mesh-mean fill without changing the desktop bake.

  [HORNO_REF_NPZ=<older cabina-horno.npz>] uv run -q --with numpy python -I scripts/vivo-horno-empaquetar.py <cabina-horno.npz> <out_dir> [cabin exposure=1] [cast exposure=1] [cast fill=0] [desktop factor=0.3]

HORNO_REF_NPZ is for when one rider's pose changed and the others must keep their bytes: each rider's exposure and the header's gain depend on every
rider's mean light, so one moved rider would shift all of them a little. With it, the exposure reference and the gain come from the older bake
(packed with the same arguments) and only the riders whose light changed come out different.

After packing the cabin, run scripts/vivo-caras-suavizar.mjs once: it evens out the light on the riders' face skin in cabina-horno-reparto-p.bin.

Given blender/vivo_bake.py's exterior bake (exterior-horno.npz, ticket 40) it writes <out_dir>/exterior-horno-{d,p}.bin (matte radiance `ext/*`, exposure = argument 3),
exterior-calido-{d,p}.bin (warm bounce `warm/*`, argument 3 times HORNO_CALIDO, default 1) and exterior-oclu-{d,p}.bin (ambient occlusion `oclu/*`, always at
exposure 1), same layout (one gain each, so the dim matte values do not share a quantisation range with the bright bounce). Writes <out_dir>/cabina-horno-{d,p}.bin (desktop, phone) for the opening cut (cabina + brazos: in the first download) and
<out_dir>/cabina-horno-reparto-p.bin (the whole cast on phones, loaded with reparto.glb after the first frame). Each file is a gzip stream
(the page reads it through DecompressionStream) of:
  u32 header length, header JSON {"gain": g, "bits": [lumabits, chromabits], "mesh": [{"k": "cabina/g63_plastico", "v": vertices of
  the mesh (the page skips a mesh whose count differs), "w": vertices after the page refines it with `subdividir` (edges longer than the header's "l" split), "n": baked count, "r": [r, g, b] flat factor for the rest of a cast body}, ...]}, then per mesh
  its sorted vertex indices as varint deltas followed by three planes of n bytes: G, R-G and B-G (chroma centred on 128).
A byte v stands for linear value gain * (v / 255) ** 2.2 (green; the phone's cabin and cast meshes carry their own gain) and, for the chroma planes, the difference of the two gamma-coded
channels. The page decodes into a float colour attribute, so no shader changes. Phone cabin and cast: 8 and 8 bits. The other streams drop
low bits so gzip finds the runs: 7 and 6 on a phone, 8 and 6 on desktop.
"""
import gzip, json, os, struct, sys
import numpy as np

npz = np.load(sys.argv[1])
sal = sys.argv[2]
# multiply every baked value (static cabin / cast arms and bodies): the header's gain carries them, no re-bake
EXPOSICION_FASE = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
EXPOSICION = EXPOSICION_FASE
EXPOSICION_REPARTO = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
# the page's live fill (hemisphere, environment) lit the cast from every side; the bake's cab roof blocks the dome from a cap's crown. A constant added to the cast's
# light factor (after exposure) stands in for it
RELLENO_REPARTO = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
claves = sorted({k.rsplit("/", 1)[0] for k in npz.files if "/" in k})
CAST = [k for k in claves if k.startswith(("brazos/", "reparto/"))]
APERTURA = [k for k in claves if k.startswith(("cabina/", "brazos/"))]
APERTURA_P = [k for k in claves if k.startswith(("cabina-telefono/", "brazos/"))]
REPARTO = [k for k in claves if k.startswith("reparto/")]
RADIANCIA = [k for k in claves if k.startswith("ext/")]
CALIDO_K = [k for k in claves if k.startswith("warm/")]
OCLUSION_EXT = [k for k in claves if k.startswith("oclu/")]
CALIDO = float(os.environ.get("HORNO_CALIDO", "1"))


def varint(a):
    out = bytearray()
    for x in a:
        x = int(x)
        while x >= 0x80:
            out.append((x & 0x7F) | 0x80)
            x >>= 7
        out.append(x)
    return bytes(out)


def _luz(k, z=npz):
    return float(z[k + "/rgb"].mean())


# the riders sit at different distances from the dome, so a physical bake leaves the far ones near black where the live page's fill lit them all;
# each cast rig's exposure is pulled toward the common level by (reference / its mean) ** 0.6 (reference: the geometric mean of the rigs' means)
_RIGS = sorted({k.rsplit("/", 1)[0] for k in npz.files if k.endswith("/rgb") and k.startswith("reparto/")})
_BASE = np.load(os.environ["HORNO_REF_NPZ"]) if os.environ.get("HORNO_REF_NPZ") else npz  # the bake whose level (reference and gain) is kept
_REF = float(np.exp(np.mean([np.log(_luz(k, _BASE)) for k in _RIGS]))) if _RIGS else 1.0


def exp(k, z=npz):
    if k.startswith("oclu/"):
        return 1.0
    if k.startswith("warm/"):
        return EXPOSICION * CALIDO
    if not k.startswith(("brazos/", "reparto/")):
        return EXPOSICION
    rig = k.split("/")[1]
    return EXPOSICION_REPARTO * (_REF / _luz("reparto/" + rig, z)) ** 0.6


def relleno(k):
    return RELLENO_REPARTO if k.startswith(("brazos/", "reparto/")) else 0.0


def empaquetar(ks, bits, por_malla=False):
    lb, cb = bits
    vals = np.concatenate([_BASE[k + "/rgb"] * exp(k, _BASE) + relleno(k) for k in ks])
    gain = float(np.percentile(vals.max(axis=1), 99.5))  # brighter than this clips (the dial itself)
    cuerpos, meta = [], []
    for k in ks:
        idx, rgb = npz[k + "/idx"], npz[k + "/rgb"] * exp(k) + relleno(k)
        if k.startswith("cabina-telefono/") and len(idx) != int(npz[k + "/w"][0]):
            raise ValueError(f"{k}: phone bake covers {len(idx)} of {int(npz[k + '/w'][0])} refined vertices")
        o = np.argsort(idx)
        idx, rgb = idx[o], rgb[o]
        # a mesh's own gain: under the shared one a dark plastic part used a sliver of the range and came out in green and purple patches
        propio = float(np.percentile(rgb.max(axis=1), 99.9)) if por_malla else gain
        g = np.clip(rgb / propio, 0, 1) ** (1 / 2.2) * 255
        r8, g8, b8 = (np.round(g[:, i]).astype(np.int32) for i in range(3))
        ql, qc = 8 - lb, 8 - cb
        redondear = lambda x, q: np.clip(((x + (1 << q >> 1)) >> q) << q, 0, 255)  # to the nearest step: flooring would tint everything green
        g8 = redondear(g8, ql)
        dr = redondear(r8 - g8 + 128, qc)
        db = redondear(b8 - g8 + 128, qc)
        cuerpos.append(varint(np.diff(idx, prepend=0)) + g8.astype(np.uint8).tobytes() + dr.astype(np.uint8).tobytes() + db.astype(np.uint8).tobytes())
        nombre = k.replace("cabina-telefono/", "cabina/", 1)
        m = {"k": nombre, "v": int(npz[k + "/total"][0]), "w": int(npz[k + "/w"][0]), "n": int(len(idx))}
        if por_malla:
            m["gain"] = round(propio, 5)
        if k + "/resto" in npz.files:
            m["r"] = [round(float(x) * exp(k) + relleno(k), 4) for x in npz[k + "/resto"]]
        meta.append(m)
    cab = json.dumps({"gain": round(gain, 5), "l": float(npz["largo"][0]), "bits": [lb, cb], "mesh": meta}, separators=(",", ":")).encode()
    return gzip.compress(struct.pack("<I", len(cab)) + cab + b"".join(cuerpos), 9, mtime=0)


# the cast is lit live on desktop (its hands move): its payload is for phones only
# desktop adds the baked radiance to the live lights (hemisphere, environment), so it takes DESKTOP times the phone's exposure
DESKTOP = float(sys.argv[6]) if len(sys.argv) > 6 else 0.3
EXT_TIERS = (("d", (8, 6)), ("p", (7, 6)))
for nombre, ks, tiers in (("cabina-horno", APERTURA, (("d", (8, 6)), ("p", (8, 8)))), ("cabina-horno-reparto", REPARTO, (("p", (8, 8)),)),
                          ("exterior-horno", RADIANCIA, EXT_TIERS), ("exterior-calido", CALIDO_K, EXT_TIERS), ("exterior-oclu", OCLUSION_EXT, EXT_TIERS)):
    if not ks:
        continue
    for t, bits in tiers:
        EXPOSICION = EXPOSICION_FASE * (DESKTOP if t == "d" else 1.0)
        fuente = APERTURA_P if nombre == "cabina-horno" and t == "p" else ks
        incluidos = [k for k in fuente if t == "p" or not k.startswith(("brazos/", "reparto/"))]
        b = empaquetar(incluidos, bits, t == "p" and nombre.startswith("cabina"))
        open(f"{sal}/{nombre}-{t}.bin", "wb").write(b)
        print(f"{nombre}-{t}.bin", len(b), "bytes", sum(len(npz[k + '/idx']) for k in incluidos), "vertices")
