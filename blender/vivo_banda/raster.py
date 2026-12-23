# uv run --with numpy --with pillow python -I raster.py <rider...>: per texel of the 2048 atlas, bind position, part, coverage
import sys, numpy as np
from PIL import Image
S = 2048
for q in sys.argv[1:]:
    f = lambda n, t: np.fromfile(f'sculpt/{q}-{n}.bin', t)
    pos = f('pos', np.float32).reshape(-1, 3); uv = f('uv', np.float32).reshape(-1, 2) % 1 * S; idx = f('idx', np.uint32).reshape(-1, 3); parte = f('parte', np.uint8)
    nor = f('nor', np.float32).reshape(-1, 3); N = np.zeros((S, S, 3), np.float32)
    P = np.zeros((S, S, 3), np.float32); K = np.zeros((S, S), np.uint8); C = np.zeros((S, S), bool)
    for a, b, c in idx:
        ta, tb, tc = uv[a], uv[b], uv[c]
        x0, y0 = np.floor(np.minimum(np.minimum(ta, tb), tc) - 0.5).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(ta, tb), tc) + 0.5).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, S), min(y1, S)
        if x1 <= x0 or y1 <= y0: continue
        v0, v1 = tb - ta, tc - ta
        den = v0[0] * v1[1] - v1[0] * v0[1]
        if abs(den) < 1e-9: continue
        xs, ys = np.meshgrid(np.arange(x0, x1) + 0.5 - ta[0], np.arange(y0, y1) + 0.5 - ta[1])
        wb = (xs * v1[1] - v1[0] * ys) / den; wc = (v0[0] * ys - xs * v0[1]) / den; wa = 1 - wb - wc
        m = (wa >= -0.02) & (wb >= -0.02) & (wc >= -0.02)
        if not m.any(): continue
        yy, xx = np.nonzero(m); yy += y0; xx += x0
        P[yy, xx] = wa[m, None] * pos[a] + wb[m, None] * pos[b] + wc[m, None] * pos[c]
        N[yy, xx] = wa[m, None] * nor[a] + wb[m, None] * nor[b] + wc[m, None] * nor[c]
        # part by majority of the corners
        K[yy, xx] = sorted((parte[a], parte[b], parte[c]))[1]; C[yy, xx] = True
    np.savez_compressed(f'sculpt/{q}-texel.npz', P=P, K=K, C=C)
    N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-6); np.save(f'sculpt/{q}-texel-n.npy', N)
    try:
        n = np.asarray(Image.open(f'bake/{q}-n.png').convert('RGB'), np.float32) / 127.5 - 1
        z = n[..., 2][C]
        print(q, 'coverage %.1f %%' % (C.mean() * 100), '| inside islands: normal tilt > 30 deg %.2f %%, > 60 deg %.3f %%' % ((z < 0.866).mean() * 100, (z < 0.5).mean() * 100))
    except FileNotFoundError:
        print(q, 'coverage %.1f %%' % (C.mean() * 100))
