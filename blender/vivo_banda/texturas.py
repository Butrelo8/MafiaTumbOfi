# uv run -q --with numpy --with pillow --with scipy python -I texturas.py <rider...>
# From the 2048 atlas and the sculpt bakes: the material classes, the desktop normal and occlusion+roughness maps, and the phone's
# colour atlas with the sculpt's relief shaded in (a phone draws the cast unlit, so a normal map would do nothing there).
#   sal/<q>-color.png 2048   sal/<q>-normal.png 2048   sal/<q>-orm.png 2048 (R occlusion, G roughness, B 0)
#   sal/<q>-movil.png 2048 (resized by the packer)     sal/<q>-clases.png (to look at)
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

S = 2048
# eyes (and Héctor's lenses) and the cap's lower edge, read off cabezas.py's front renders (sheet pixels, 700 px per head)
OJOS = {'alejandro': ([(270, 431), (455, 431)], 70, 46), 'diego': ([(250, 402), (458, 402)], 70, 46),
        'hector': ([(246, 405), (453, 405)], 76, 44), 'manager': ([(248, 384), (457, 384)], 72, 46)}
GORRA = {'hector': 256, 'manager': 244}
RUGOSIDAD = dict(tela=0.94, piel=0.56, pelo=0.5, gorra=0.84, ojo=0.12, metal=0.32)
TINTE = dict(tela=(60, 60, 200), piel=(230, 160, 110), pelo=(150, 40, 150), gorra=(40, 150, 60), ojo=(255, 255, 255), metal=(255, 220, 0))
LUZ = np.array([0.0, 0.62, -0.78], np.float32)  # bind space: from above and in front (the figure faces -z), the cab lamps' side
RELIEVE, OCLU = 0.4, 0.42  # how much of the relief term and of the occlusion the phone atlas takes


def leer(f, modo='RGB'):
    return np.asarray(Image.open(f).convert(modo), np.float32) / 255


def cabeza(q):
    pos = np.fromfile(f'sculpt/{q}-pos.bin', np.float32).reshape(-1, 3); parte = np.fromfile(f'sculpt/{q}-parte.bin', np.uint8)
    c = pos[parte == 1]; lo, hi = c.min(0), c.max(0)
    return lo, hi, (lo + hi) / 2, float(max(hi[0] - lo[0], hi[1] - lo[1]) * 1.04)


for q in sys.argv[1:]:
    color = leer(f'atlas/{q}.png')
    z = np.load(f'sculpt/{q}-texel.npz'); P, K, C = z['P'], z['K'], z['C']
    lo, hi, centro, escala = cabeza(q)
    k = escala / 700  # metres per sheet pixel of the head render

    r, g, b = color[..., 0], color[..., 1], color[..., 2]
    mx, mn = color.max(-1), color.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    with np.errstate(divide='ignore', invalid='ignore'):
        tono = np.where(mx == r, (g - b) / np.maximum(mx - mn, 1e-6), 9) * 60  # degrees, only where red leads
    piel = (mx == r) & (mx > 0.3) & (sat > 0.2) & (sat < 0.8) & (tono >= 4) & (tono < 36)
    oscuro = mx < 0.34
    neutro = (sat < 0.2) & (mx > 0.42)
    oro = (mx == r) & (tono >= 32) & (tono < 58) & (sat > 0.3) & (mx > 0.45)

    es_cabeza = K == 1
    frente = P[..., 2] < lo[2] + 0.45 * (hi[2] - lo[2])
    ojo = np.zeros((S, S), bool)
    centros, rx, ry = OJOS[q]
    for px, py in centros:
        ex, ey = centro[0] - (px - 350) * k, centro[1] - (py - 350) * k
        ojo |= (((P[..., 0] - ex) / (rx * k)) ** 2 + ((P[..., 1] - ey) / (ry * k)) ** 2 < 1) & frente
    ojo &= es_cabeza & ~piel
    gorra = np.zeros((S, S), bool)
    if q in GORRA:
        gorra = es_cabeza & (P[..., 1] > centro[1] - (GORRA[q] - 350) * k) & ~piel
    barbilla = lo[1] + 0.12 * (hi[1] - lo[1])
    cuello = (P[..., 1] > barbilla - 0.22) & (P[..., 1] < barbilla + 0.03) & (P[..., 2] < centro[2])

    clase = np.full((S, S), 'tela', dtype=object)
    idx = {n: i for i, n in enumerate(RUGOSIDAD)}
    m = np.full((S, S), idx['tela'], np.uint8)
    m[piel] = idx['piel']
    m[es_cabeza & oscuro] = idx['pelo']
    m[gorra] = idx['gorra']
    m[(es_cabeza | cuello) & (neutro | oro) & ~gorra] = idx['metal']
    m[ojo] = idx['ojo']
    del clase
    nombres = list(RUGOSIDAD)

    # outside the UV islands every map takes the nearest texel inside them, so a mip level never reads another island's padding
    dentro = ndimage.binary_erosion(C, iterations=2)  # an island's rim is where the bake and the raster disagree by a texel
    _, (iy, ix) = ndimage.distance_transform_edt(~dentro, return_indices=True)
    relleno = lambda a: a[iy, ix]
    m = relleno(m)
    rug = np.array([RUGOSIDAD[n] for n in nombres], np.float32)[m]
    if q == 'hector':  # his lenses are a bumpy shell: glossy, they mirror the lamp as a speckle
        rug[m == idx['ojo']] = 1.0
    rug = ndimage.gaussian_filter(rug, 1.2)
    normal = relleno(leer(f'bake/{q}-n.png'))
    # none on skin and eyes: the sculpt's normal was baked against the live mesh's rippled normals, so it puts the patches back on
    # them. They shade from their vertex normals (scripts/vivo-caras-normales.mjs).
    lisa = ndimage.gaussian_filter(np.isin(m, [idx['piel'], idx['ojo']]).astype(np.float32), 1.5)[..., None]
    normal = normal * (1 - lisa) + np.array([0.5, 0.5, 1.0], np.float32) * lisa
    ao = relleno(leer(f'bake/{q}-ao.png', 'L'))
    ao = ndimage.gaussian_filter(ao, 1.0)

    def guardar(nombre, a):
        Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(f'sal/{q}-{nombre}.png')

    guardar('color', color)
    guardar('normal', normal)
    guardar('orm', np.dstack([ao, rug, np.zeros_like(rug)]))

    # phone: relief = how much more (or less) the sculpted normal faces the lamp than the live mesh's own normal
    nh = relleno(leer(f'bake/{q}-no.png')) * 2 - 1
    nh /= np.maximum(np.linalg.norm(nh, axis=-1, keepdims=True), 1e-6)
    nl = np.load(f'sculpt/{q}-texel-n.npy')[iy, ix]
    rel = (nh @ LUZ - nl @ LUZ)
    rel = ndimage.gaussian_filter(rel, 2.0)  # form, not surface grain
    rel = np.clip(1 + RELIEVE * rel, 0.72, 1.18)
    sombra = 1 - OCLU * (1 - ao)
    f = np.where(m == idx['ojo'], 1 - 0.3 * (1 - sombra), sombra * rel)
    guardar('movil', color * f[..., None])
    Image.fromarray(np.array([TINTE[n] for n in nombres], np.uint8)[m]).save(f'sal/{q}-clases.png')
    print(q, ' '.join(f'{n} {100 * (m[C] == i).mean():.1f}%' for i, n in enumerate(nombres)))
