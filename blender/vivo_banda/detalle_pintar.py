# uv run -q --with numpy --with pillow --with scipy python -I detalle_pintar.py      (after detalle_malla.py and raster.py)
# Repaints, in the 2048 source atlases and by 3D position (so both sides of a UV seam get the same paint):
#   Héctor  the jacket's ragged studs off the cloth (sculpt/hector-botones.bin lists them for the domes that replace them, same
#           place and size); the old lip ring and its smudge as skin
#   manager both eyes: the eyeball's outline, the lid line and the pupil as clean curves
# atlas0/<q>.png -> atlas/<q>.png. Also writes sculpt/<q>-pintado.png: the roughness each repainted texel wants (0 = keep).
import json
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

LUZ = np.array([0.0, 0.62, -0.78])  # as texturas.py: from above and in front
AA = 0.0006  # half a texel: the width of a painted edge, metres


def abrir(q):
    z = np.load(f'sculpt/{q}-texel.npz')
    a = np.asarray(Image.open(f'atlas0/{q}.png').convert('RGB'), np.float64) / 255
    return z['P'].astype(np.float64), z['K'], z['C'], np.load(f'sculpt/{q}-texel-n.npy').astype(np.float64), a


def suave(d):
    """Coverage of a texel whose signed distance inside an edge is d."""
    return np.clip(d / (2 * AA) + 0.5, 0, 1)


def mezclar(col, w, nuevo):
    col += (nuevo - col) * w[:, None]


def guardar(q, a, C, tocado, rug):
    # the padding round the islands follows the texels next to it, or mip levels bring the old paint back
    _, (iy, ix) = ndimage.distance_transform_edt(~C, return_indices=True)
    fuera = ~C & tocado[iy, ix]
    a[fuera] = a[iy[fuera], ix[fuera]]
    Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(f'atlas/{q}.png')
    rug[fuera] = rug[iy[fuera], ix[fuera]]
    Image.fromarray(np.clip(rug * 255 + 0.5, 0, 255).astype(np.uint8)).save(f'sculpt/{q}-pintado.png')


def campo(xy, color):
    """A smooth quadratic colour field fitted to the samples, outliers weighted down."""
    def base(p): return np.c_[np.ones(len(p)), p[:, 0], p[:, 1], p[:, 0] ** 2, p[:, 0] * p[:, 1], p[:, 1] ** 2]
    o = xy.mean(0); e = xy.std() or 1
    A = base((xy - o) / e); w = np.ones(len(A))
    for _ in range(8):
        c = np.linalg.lstsq(A * w[:, None], color * w[:, None], rcond=None)[0]
        res = np.linalg.norm(A @ c - color, axis=1); w = np.minimum(1, 0.03 / np.maximum(res, 1e-9))
    lo, hi = np.quantile(color, .03, axis=0), np.quantile(color, .97, axis=0)
    return lambda p: np.clip(base((p - o) / e) @ c, lo, hi)


def hector():
    P, K, C, N, a = abrir('hector')
    antes = a.copy()
    rug = np.zeros(C.shape)
    mx, mn = a.max(-1), a.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1e-6)
    cuerpo = C & (K == 0)
    ys, xs = np.nonzero(cuerpo)
    p, n = P[ys, xs], N[ys, xs]
    col = a[ys, xs].copy()
    blanco = (mx[ys, xs] > 0.42) & (sat[ys, xs] < 0.3)
    oscuro = mx[ys, xs] < 0.3
    # studs: white blobs, small and round, with dark cloth round them
    q = p[blanco]
    pares = cKDTree(q).query_pairs(0.0022, output_type='ndarray')
    _, lab = connected_components(coo_matrix((np.ones(len(pares)), (pares[:, 0], pares[:, 1])), (len(q), len(q))), directed=False)
    arbol, oscuros = cKDTree(p), cKDTree(p[oscuro])
    orden = np.argsort(lab); cortes = np.r_[0, np.flatnonzero(np.diff(lab[orden])) + 1, len(orden)]
    pines, ajeno = [], np.zeros(len(p), bool)  # ajeno: white that belongs to the zip, the chain and the like
    indice_blanco = np.flatnonzero(blanco)
    for i in range(len(cortes) - 1):
        m = orden[cortes[i]:cortes[i + 1]]
        c = q[m].mean(0); X = q[m] - c
        r = np.quantile(np.linalg.norm(X, axis=1), 0.95)
        ev = np.sqrt(np.maximum(np.linalg.eigvalsh(X.T @ X / len(m)), 0))[::-1]
        corona = len(arbol.query_ball_point(c, r + 0.006)) - len(arbol.query_ball_point(c, r + 0.0015))
        sombra = len(oscuros.query_ball_point(c, r + 0.006)) - len(oscuros.query_ball_point(c, r + 0.0015))
        if len(m) >= 12 and 0.002 < r < 0.011 and ev[1] / max(ev[0], 1e-9) > 0.45 and sombra / max(corona, 1) > 0.75:
            pines.append((c, r, np.median(col[indice_blanco[m]], axis=0)))
        elif len(m) >= 200 or r >= 0.011:
            ajeno[indice_blanco[m]] = True
    radio = float(np.median([r for _, r, _ in pines]))
    juntos = []  # one ragged blob can break in two: a stud closer than 1.6 radii to another is the same one
    for c, r, t in sorted(pines, key=lambda x: -x[1]):
        for k, (cj, rj, tj) in enumerate(juntos):
            if np.linalg.norm(c - cj) < 1.6 * radio:
                juntos[k] = ((c + cj) / 2, max(r, rj), tj)
                break
        else:
            juntos.append((c, r, t))
    pines = juntos
    tono = np.quantile(np.array([t for _, _, t in pines]), 0.6, axis=0)
    print('hector studs', len(pines), 'radius mm %.1f' % (radio * 1000), 'colour', np.round(tono * 255).astype(int).tolist())
    marcos, centros = [], []
    for c, r, _ in pines:
        r = float(np.clip(r, 0.85 * radio, 1.15 * radio))
        cerca = np.array(arbol.query_ball_point(c, 2.6 * r))
        d = p[cerca] - c
        suelo = cerca[(np.linalg.norm(d, axis=1) > 1.6 * r) & oscuro[cerca]]
        if len(suelo) < 20:
            continue
        eje = n[suelo].mean(0); eje /= np.linalg.norm(eje)
        alto = d @ eje
        plano = d - alto[:, None] * eje
        t = np.linalg.norm(plano, axis=1)
        k = (alto > -1.6 * r) & (alto < 2.2 * r) & (n[cerca] @ eje > -0.2)  # not the far side of a thin edge
        marcos.append((cerca[k], plano[k], t[k], r, eje, np.median(col[suelo], axis=0))); centros.append(c)
    # first take every old blob and its halo off the cloth, then draw: a disc never erases its neighbour
    for i, plano, t, r, eje, tela in marcos:
        w = np.clip((1.9 * r - t) / (0.4 * r), 0, 1) * ~ajeno[i]
        col[i] += (tela - col[i]) * w[:, None]
    # the studs themselves are small domes added in the page: the reduction left their bumps as long stretched triangles, on which
    # no paint has a clean edge. Here: the cloth under each, a soft contact shadow round it, and the list the domes are built from
    botones = []
    for (i, plano, t, r, eje, tela), c in zip(marcos, centros):
        alto = (p[i] - c) @ eje
        suelo = np.median(alto[(t > 1.5 * r) & (t < 2.4 * r)]) if ((t > 1.5 * r) & (t < 2.4 * r)).any() else -0.002
        cima = np.quantile(alto[t < 0.6 * r], 0.97) if (t < 0.6 * r).any() else 0.0
        sombra = np.clip((1.7 * r - t) / (0.7 * r), 0, 1) * ~ajeno[i]
        col[i] *= (1 - 0.3 * sombra)[:, None]
        botones.append(np.r_[c + eje * suelo, eje, r, np.clip(cima - suelo, 0.0015, 0.005)])
    np.array(botones, np.float32).tofile('sculpt/hector-botones.bin')
    print('hector domes', len(botones), 'bump height mm p50 %.1f' % (np.median([b[7] for b in botones]) * 1000),
          'stud colour (srgb)', np.round(tono * 255).astype(int).tolist())
    a[ys, xs] = col
    anillo(a, P, K, C, antes, rug)
    guardar('hector', a, C, np.abs(a - antes).max(-1) > 0.004, rug)


def anillo(a, P, K, C, antes, rug):
    cfg = json.load(open('sculpt/anillo.json'))
    c, R = np.array(cfg['centro']), cfg['radio']
    cara = C & (K == 1) & (P[..., 2] < c[2] + 0.06)
    ys, xs = np.nonzero(cara)
    p = P[ys, xs]; col = a[ys, xs]
    dx, dy = p[:, 0] - c[0], p[:, 1] - c[1]
    rr = np.hypot(dx, dy)
    mx, mn = col.max(-1), col.min(-1)
    piel = (col[:, 0] == mx) & (mx > 0.45) & ((mx - mn) / np.maximum(mx, 1e-6) > 0.22)
    corona = (rr > R + 0.002) & (rr < R + 0.024)
    fondo = campo(np.c_[dx, dy][corona & piel], col[corona & piel])
    luma = col @ [0.3, 0.6, 0.1]
    esperado = fondo(np.c_[dx, dy]) @ [0.3, 0.6, 0.1]
    # the mouth line runs from the ring towards +x: fit it outside the ring and carry it in, tapering
    boca = corona & (dx > 0) & (np.abs(dy) < 0.022) & (luma < esperado - 0.07)
    fit = np.polyfit(dx[boca], dy[boca], 2, w=(esperado - luma)[boca])
    dist = np.abs(dy - np.polyval(fit, dx))
    perfil = [np.median(col[boca & (dist < 0.0006)], axis=0), float(np.quantile(dist[boca], 0.6))]
    nuevo = fondo(np.c_[dx, dy])
    final = R * 0.35  # where the line ends: under the new ring
    ancho = perfil[1] * np.clip(0.45 + 0.55 * (dx - final) / (R - final), 0.45, 1)
    raya = np.clip((ancho - np.abs(dy - np.polyval(fit, dx))) / (2 * AA) + 0.5, 0, 1) * suave(dx - final)
    mezclar(nuevo, raya * 0.9, perfil[0])
    w = np.clip((R + 0.005 - rr) / 0.005, 0, 1)
    mezclar(col, w, nuevo)
    a[ys, xs] = col
    r = rug[ys, xs]; r[w > 0.5] = 0.56; rug[ys, xs] = r
    print('hector ring painted out; mouth line points', int(boca.sum()), 'width mm %.1f' % (perfil[1] * 2000))


def circulo(x, y):
    A = np.c_[2 * x, 2 * y, np.ones(len(x))]; b = x * x + y * y; w = np.ones(len(x))
    for _ in range(10):
        s = np.linalg.lstsq(A * w[:, None], b * w, rcond=None)[0]
        r = np.sqrt(s[2] + s[0] ** 2 + s[1] ** 2)
        res = np.abs(np.hypot(x - s[0], y - s[1]) - r); w = np.minimum(1, 0.0008 / np.maximum(res, 1e-9))
    return s[0], s[1], r


def manager():
    P, K, C, N, a = abrir('manager')
    antes = a.copy()
    rug = np.zeros(C.shape)
    mx, mn = a.max(-1), a.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1e-6)
    cabeza = C & (K == 1) & (P[..., 2] < -0.66)
    ojos = []
    for ex in (1.413, 1.249):
        zona = cabeza & (np.hypot(P[..., 0] - ex, P[..., 1] - 1.617) < 0.085)
        ys, xs = np.nonzero(zona)
        p = P[ys, xs]; col = a[ys, xs].copy()
        m_, s_ = mx[ys, xs], sat[ys, xs]
        blanco = (m_ > 0.6) & (s_ < 0.15) & (np.hypot(p[:, 0] - ex, p[:, 1] - 1.6) < 0.065)
        # the eyeball is a sphere (rms 0.4 mm)
        A = np.c_[2 * p[blanco], np.ones(blanco.sum())]; s = np.linalg.lstsq(A, (p[blanco] ** 2).sum(1), rcond=None)[0]
        o = s[:3]; R = float(np.sqrt(s[3] + o @ o))
        # outline: the outermost white per direction, below the eyeball's middle, is a circle seen from the front
        ang = np.arctan2(p[blanco, 1] - o[1], p[blanco, 0] - o[0]); rad = np.hypot(p[blanco, 0] - o[0], p[blanco, 1] - o[1])
        bx, by = [], []
        for lo in np.linspace(-np.pi * 0.98, -np.pi * 0.02, 50):
            k = (ang >= lo) & (ang < lo + 0.07)
            if k.sum() > 5:
                rm = np.quantile(rad[k], 0.985); bx.append(o[0] + rm * np.cos(lo + 0.035)); by.append(o[1] + rm * np.sin(lo + 0.035))
        cx, cy, Ro = circulo(np.array(bx), np.array(by))
        # lid line: the highest white per column, a shallow parabola
        px = p[blanco, 0]; tx, ty = [], []
        for lo in np.arange(cx - Ro * 0.9, cx + Ro * 0.9, 0.004):
            k = (px >= lo) & (px < lo + 0.004)
            if k.sum() > 8:
                tx.append(lo + 0.002); ty.append(np.quantile(p[blanco, 1][k], 0.985))
        tx, ty = np.array(tx), np.array(ty)
        w = np.where(ty > np.quantile(ty, 0.8) - 0.004, 1.0, 0.001)  # columns through the pupil have their highest white far lower
        for _ in range(10):
            tapa = np.polyfit(tx - cx, ty, 2, w=w)
            res = ty - np.polyval(tapa, tx - cx); w = np.where(res < -0.0015, 0.001, np.minimum(1, 0.0006 / np.maximum(np.abs(res), 1e-9)))
        bajo = np.polyval(tapa, p[:, 0] - cx) - p[:, 1]  # positive under the lid
        dentro = Ro - np.hypot(p[:, 0] - cx, p[:, 1] - cy)  # positive inside the outline
        esfera = np.abs(np.linalg.norm(p - o, axis=1) - R) < 0.0035
        # pupil: the dark inside the outline and under the lid; its circle from the lower half of its edge
        pup = (m_ < 0.3) & (dentro > 0.006) & (bajo > 0.001) & esfera
        x0, x1 = np.quantile(p[pup, 0], [0.01, 0.99]); y0 = np.quantile(p[pup, 1], 0.005)
        ux, ur = (x0 + x1) / 2, (x1 - x0) / 2; uy = y0 + ur
        tono_blanco = np.median(col[blanco & (dentro > 0.01) & (bajo > 0.006)], axis=0)
        tono_pupila = np.median(col[pup], axis=0)
        ojos.append(dict(o=o.tolist(), R=R, c=[cx, cy], Ro=Ro, tapa=tapa.tolist(), pupila=[ux, uy, ur]))
        print('manager eye %.3f: sphere R %.4f, outline centre (%.4f, %.4f) r %.4f, lid y %.4f, pupil (%.4f, %.4f) r %.4f'
              % (ex, R, cx, cy, Ro, np.polyval(tapa, 0), ux, uy, ur))
        piel = (col[:, 0] == m_) & (m_ > 0.35) & (s_ > 0.25)
        xy = p[:, :2] - [cx, cy]
        abajo = piel & (dentro < -0.003) & (dentro > -0.014) & (bajo > 0.003)
        arriba = piel & (bajo < -0.004) & (bajo > -0.022) & (np.abs(p[:, 0] - cx) < Ro) & (np.hypot(p[:, 0] - cx, p[:, 1] - cy) < Ro + 0.006)
        f_abajo, f_arriba = campo(xy[abajo], col[abajo]), campo(xy[arriba], col[arriba])
        nuevo = col.copy()
        # skin just outside the outline, under the lid; the lid just above its line
        w = np.clip((0.0045 + dentro) / 0.0015, 0, 1) * suave(-dentro) * suave(bajo)
        mezclar(nuevo, w, f_abajo(xy))
        w = np.clip((0.0045 + bajo) / 0.0015, 0, 1) * suave(-bajo) * np.clip((dentro + 0.003) / 0.001, 0, 1)
        mezclar(nuevo, w, f_arriba(xy))
        raya = suave(-bajo) * suave(bajo + 0.0016) * np.clip((dentro + 0.001) / 0.001, 0, 1)
        nuevo *= (1 - 0.22 * raya)[:, None]
        # the eyeball: white with a soft lid shadow and a soft rim, then the pupil
        ojo = suave(dentro) * suave(bajo)
        sombra = (1 - 0.16 * np.clip(1 - bajo / 0.009, 0, 1)) * (1 - 0.1 * np.clip(1 - dentro / 0.007, 0, 1))
        mezclar(nuevo, ojo, tono_blanco * sombra[:, None])
        mezclar(nuevo, ojo * suave(ur - np.hypot(p[:, 0] - ux, p[:, 1] - uy)), np.broadcast_to(tono_pupila, col.shape))
        # only the eyeball, its rim and the lid's edge: not the nose, which stands in front of part of the outline
        k = esfera | ((dentro > -0.0045) & (np.abs(bajo) < 0.0045) & (p[:, 2] < o[2] - 0.02)) | ((dentro > -0.0045) & (bajo > 0) & (p[:, 2] > o[2] - R - 0.004) & (np.linalg.norm(p - o, axis=1) < R + 0.006))
        col[k] = nuevo[k]
        a[ys, xs] = col
        r = rug[ys, xs]; r[k & (ojo > 0.5)] = 0.12; r[k & (ojo <= 0.5)] = 0.56; rug[ys, xs] = r
    json.dump(ojos, open('sculpt/ojos.json', 'w'))  # the fits detalle_piezas.py builds the eyes from
    guardar('manager', a, C, np.abs(a - antes).max(-1) > 0.004, rug)


EYE_PIXELS = {'alejandro': ((270, 431), (455, 431)), 'diego': ((250, 402), (458, 402))}


def centros_ojos(q, pos, parte):
    cabeza = pos[parte == 1]
    lo, hi = cabeza.min(0), cabeza.max(0)
    centro = (lo + hi) / 2
    escala = max(hi[0] - lo[0], hi[1] - lo[1]) * 1.04
    k = escala / 700
    return [[float(centro[0] - (x - 350) * k), float(centro[1] - (y - 350) * k)] for x, y in EYE_PIXELS[q]], float(lo[2] + 0.45 * (hi[2] - lo[2]))


def ojos_rider(q):
    P, K, C, N, a = abrir(q)
    antes = a.copy()
    rug = np.zeros(C.shape)
    mx, mn = a.max(-1), a.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1e-6)
    pos = np.fromfile(f'sculpt/{q}-pos.bin', np.float32).reshape(-1, 3)
    parte = np.fromfile(f'sculpt/{q}-parte.bin', np.uint8)
    centros, zcut = centros_ojos(q, pos, parte)
    fits = []
    for ex, ey in centros:
        zona = C & (K == 1) & (P[..., 2] < zcut) & (np.hypot(P[..., 0] - ex, P[..., 1] - ey) < 0.085)
        ys, xs = np.nonzero(zona)
        p, col = P[ys, xs], a[ys, xs].copy()
        m_, s_ = mx[ys, xs], sat[ys, xs]
        blanco = (m_ > 0.6) & (s_ < 0.15) & (np.hypot(p[:, 0] - ex, p[:, 1] - ey) < 0.065)
        A = np.c_[2 * p[blanco], np.ones(blanco.sum())]
        sol = np.linalg.lstsq(A, (p[blanco] ** 2).sum(1), rcond=None)[0]
        o = sol[:3]; R = float(np.sqrt(sol[3] + o @ o))
        ang = np.arctan2(p[blanco, 1] - o[1], p[blanco, 0] - o[0])
        rad = np.hypot(p[blanco, 0] - o[0], p[blanco, 1] - o[1])
        bx, by = [], []
        for lo in np.linspace(-np.pi * 0.98, -np.pi * 0.02, 50):
            k = (ang >= lo) & (ang < lo + 0.07)
            if k.sum() > 5:
                rm = np.quantile(rad[k], 0.985); bx.append(o[0] + rm * np.cos(lo + 0.035)); by.append(o[1] + rm * np.sin(lo + 0.035))
        cx, cy, Ro = circulo(np.array(bx), np.array(by))
        px = p[blanco, 0]; tx, ty = [], []
        for lo in np.arange(cx - Ro * 0.9, cx + Ro * 0.9, 0.004):
            k = (px >= lo) & (px < lo + 0.004)
            if k.sum() > 8:
                tx.append(lo + 0.002); ty.append(np.quantile(p[blanco, 1][k], 0.985))
        tx, ty = np.array(tx), np.array(ty)
        w = np.where(ty > np.quantile(ty, 0.8) - 0.004, 1.0, 0.001)
        for _ in range(10):
            tapa = np.polyfit(tx - cx, ty, 2, w=w)
            res = ty - np.polyval(tapa, tx - cx)
            w = np.where(res < -0.0015, 0.001, np.minimum(1, 0.0006 / np.maximum(np.abs(res), 1e-9)))
        bajo = np.polyval(tapa, p[:, 0] - cx) - p[:, 1]
        dentro = Ro - np.hypot(p[:, 0] - cx, p[:, 1] - cy)
        pup = (m_ < 0.3) & (dentro > 0.006) & (bajo > 0.001)
        x0, x1 = np.quantile(p[pup, 0], [0.01, 0.99]); y0 = np.quantile(p[pup, 1], 0.005)
        ux, ur = (x0 + x1) / 2, (x1 - x0) / 2; uy = y0 + ur
        fits.append(dict(o=o.tolist(), R=R, c=[float(cx), float(cy)], Ro=float(Ro), tapa=tapa.tolist(), pupila=[float(ux), float(uy), float(ur)]))
        print(q, 'eye sphere R %.4f, outline (%.4f, %.4f) r %.4f, pupil (%.4f, %.4f) r %.4f' % (R, cx, cy, Ro, ux, uy, ur))

        piel = (col[:, 0] == m_) & (m_ > 0.35) & (s_ > 0.25)
        xy = p[:, :2] - [cx, cy]
        abajo = piel & (dentro < -0.003) & (dentro > -0.014) & (bajo > 0.003)
        arriba = piel & (bajo < -0.004) & (bajo > -0.022) & (np.abs(p[:, 0] - cx) < Ro) & (np.hypot(p[:, 0] - cx, p[:, 1] - cy) < Ro + 0.006)
        f_abajo, f_arriba = campo(xy[abajo], col[abajo]), campo(xy[arriba], col[arriba])
        nuevo = col.copy()
        w = np.clip((0.0045 + dentro) / 0.0015, 0, 1) * suave(-dentro) * suave(bajo)
        mezclar(nuevo, w, f_abajo(xy))
        w = np.clip((0.0045 + bajo) / 0.0015, 0, 1) * suave(-bajo) * np.clip((dentro + 0.003) / 0.001, 0, 1)
        mezclar(nuevo, w, f_arriba(xy))
        raya = suave(-bajo) * suave(bajo + 0.0016) * np.clip((dentro + 0.001) / 0.001, 0, 1)
        nuevo *= (1 - 0.22 * raya)[:, None]
        tono_blanco = np.median(col[blanco & (dentro > 0.01) & (bajo > 0.006)], axis=0)
        tono_pupila = np.median(col[pup], axis=0)
        ojo = suave(dentro) * suave(bajo)
        sombra = (1 - 0.16 * np.clip(1 - bajo / 0.009, 0, 1)) * (1 - 0.1 * np.clip(1 - dentro / 0.007, 0, 1))
        mezclar(nuevo, ojo, tono_blanco * sombra[:, None])
        ux, uy, ur = fits[-1]['pupila']
        mezclar(nuevo, ojo * suave(ur - np.hypot(p[:, 0] - ux, p[:, 1] - uy)), np.broadcast_to(tono_pupila, col.shape))
        esfera = np.abs(np.linalg.norm(p - o, axis=1) - R) < 0.0035
        k = esfera | ((dentro > -0.0045) & (np.abs(bajo) < 0.0045) & (p[:, 2] < o[2] - 0.02)) | ((dentro > -0.0045) & (bajo > 0) & (p[:, 2] > o[2] - R - 0.004) & (np.linalg.norm(p - o, axis=1) < R + 0.006))
        col[k] = nuevo[k]
        a[ys, xs] = col
        r = rug[ys, xs]; r[k & (ojo > 0.5)] = 0.12; r[k & (ojo <= 0.5)] = 0.56; rug[ys, xs] = r
    json.dump(dict(zcut=zcut, ojos=fits), open(f'sculpt/ojos-{q}.json', 'w'))
    guardar(q, a, C, np.abs(a - antes).max(-1) > 0.004, rug)


hector()
manager()
for q in (sys.argv[1:] or list(EYE_PIXELS)):
    ojos_rider(q)
