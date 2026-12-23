# the similarity (live = s R sculpt + t) of each rider, fitted in bind pose, and how far the live mesh is from the sculpt under it
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from comun import *
salida = {}
SOLO = [a for a in sys.argv[sys.argv.index("--") + 1:]] if "--" in sys.argv else QUIEN
if "hector" in SOLO: gorra_hector()
for q in SOLO:
    L = vivo(q); co, tv, tl, uv = esculpido(q)
    P = L['pos'].astype(np.float64)
    bvh = BVHTree.FromPolygons(co.tolist(), tv.tolist(), all_triangles=True)
    muestra = P[::41]
    cL = (P.min(0) + P.max(0)) / 2; eL = P.max(0) - P.min(0)
    cS = (co.min(0) + co.max(0)) / 2; eS = co.max(0) - co.min(0)
    mejor = None
    for perm in itertools.permutations(range(3)):
        for sg in itertools.product((1, -1), repeat=3):
            R = np.zeros((3, 3))
            for i, p in enumerate(perm): R[i, p] = sg[i]
            if np.linalg.det(R) < 0: continue
            s = float(np.median(eL / (np.abs(R) @ eS)))
            t = cL - s * R @ cS
            x = (muestra - t) @ R / s
            d = np.median([bvh.find_nearest(Vector(v))[3] for v in x[::4]]) * s
            if mejor is None or d < mejor[0]: mejor = (d, s, R, t)
    _, s, R, t = mejor
    for it in range(60):  # ICP with scale (Umeyama) on the closest 80 %
        x = (muestra - t) @ R / s
        near = np.array([bvh.find_nearest(Vector(v))[0] for v in x])
        d = np.linalg.norm(near - x, axis=1); k = d <= np.quantile(d, 0.8)
        A = near[k]; B = muestra[k]; a0 = A.mean(0); b0 = B.mean(0)
        U, S, Vt = np.linalg.svd((B - b0).T @ (A - a0) / k.sum())
        E = np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))])
        R = U @ E @ Vt; s = float(np.trace(np.diag(S) @ E) / ((A - a0) ** 2).sum(1).mean()); t = b0 - s * R @ a0
    # every live vertex: distance in metres and UV distance to the sculpt under it
    x = (P - t) @ R / s
    d = np.empty(len(P)); duv = np.empty(len(P))
    for i, v in enumerate(x):
        pt, _, fi, dist = bvh.find_nearest(Vector(v))
        d[i] = dist * s
        a, b, c = (co[k] for k in tv[fi]); p = np.array(pt)
        v0, v1, v2 = b - a, c - a, p - a
        d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
        den = d00 * d11 - d01 * d01 or 1e-30
        wb, wc = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
        u = uv[tl[fi]]; su = (1 - wb - wc) * u[0] + wb * u[1] + wc * u[2]
        lu = np.array([L['uv'][i, 0] % 1, 1 - L['uv'][i, 1] % 1])
        duv[i] = np.linalg.norm(su - lu)
    print('FIT', q, 's', round(s, 4), 'R', np.round(R, 3).tolist(), 't', np.round(t, 3).tolist(), flush=True)
    for nombre, k in (('body', 0), ('head', 1), ('handL', 2), ('handR', 3)):
        m = L['parte'] == k
        print('DIST', q, nombre, m.sum(), 'mm p50 %.2f p95 %.2f p99 %.2f max %.1f' % (*(np.quantile(d[m], (.5, .95, .99)) * 1000), d[m].max() * 1000),
              '| uv p50 %.4f p95 %.4f, over 0.02: %.1f %%' % (np.quantile(duv[m], .5), np.quantile(duv[m], .95), (duv[m] > .02).mean() * 100), flush=True)
    np.save(rf'{D}\sculpt\{q}-dist.npy', d.astype(np.float32)); np.save(rf'{D}\sculpt\{q}-duv.npy', duv.astype(np.float32))
    salida[q] = dict(s=s, R=R.tolist(), t=t.tolist())
prev = json.load(open(rf'{D}\sculpt\ajuste.json')) if os.path.exists(rf'{D}\sculpt\ajuste.json') else {}; prev.update(salida); json.dump(prev, open(rf'{D}\sculpt\ajuste.json', 'w'))
