# GPU=0 blender-run blender.exe -b montaje.blend --python detalle_malla.py
# Repair of the live mesh where the reduction rippled it (Héctor's jacket, the manager's face) and of Héctor's old lip ring. No
# vertex is added, removed or reordered and no UV or weight changes: positions move onto the sculpt (at most SALTO) and normals are
# read off the sculpt. Héctor's ring is pressed into the skin (a new one is added in the page).
# Reads sculpt/<q>-{pos,nor}.bin (first run keeps them as pos0/nor0 and always starts from those) and writes the repaired pos/nor,
# <q>-parche.bin (float32 rows: old position, new position, new normal) and anillo.json (where the new ring goes).
import os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from comun import *
from mathutils.kdtree import KDTree

SALTO = 0.006
ANILLO = np.array([2.069, 1.518])  # the old ring's centre, front view, bind space
R_ANILLO = 0.021

gorra_hector()
aj = json.load(open(rf'{D}\sculpt\ajuste.json'))


def esculpido_en_bind(q):
    me = bpy.data.objects[q + '_v5'].data
    a = aj[q]; s, R, t = a['s'], np.array(a['R']), np.array(a['t'])
    co, tv, _, _ = esculpido(q)
    vn = np.empty(len(me.vertices) * 3, np.float32); me.vertex_normals.foreach_get('vector', vn)
    return s * co @ R.T + t, tv, vn.reshape(-1, 3) @ R.T


for q in ('hector', 'manager'):
    for n in ('pos', 'nor'):
        f, f0 = rf'{D}\sculpt\{q}-{n}.bin', rf'{D}\sculpt\{q}-{n}0.bin'
        if not os.path.exists(f0): shutil.copy(f, f0)
        shutil.copy(f0, f)
    L = vivo(q)
    pos, nor, parte = L['pos'].astype(np.float64), L['nor'].astype(np.float64), L['parte']
    nuevo, nn = pos.copy(), nor.copy()
    co, tv, vn = esculpido_en_bind(q)
    bvh = BVHTree.FromPolygons(co.tolist(), tv.tolist(), all_triangles=True)
    if q == 'hector':
        sel = (parte == 0) & (pos[:, 1] > 1.02) & (pos[:, 1] < 1.45)
        radio = 0.0022
    else:
        cab = pos[parte == 1]
        sel = (parte == 1) & (pos[:, 1] > 1.50) & (pos[:, 1] < 1.74) & (pos[:, 2] < (cab[:, 2].min() + cab[:, 2].max()) / 2)
        radio = 0.0018
    # sculpt normals averaged over a small ball: its weave and pores are finer than the live mesh can carry
    cerca = KDTree(len(co))
    caja0, caja1 = pos[sel].min(0) - 0.02, pos[sel].max(0) + 0.02
    dentro = np.flatnonzero(((co > caja0) & (co < caja1)).all(1))
    for i in dentro: cerca.insert(co[i], int(i))
    cerca.balance()
    movidos, sueltos = 0, 0
    for i in np.flatnonzero(sel):
        p, fn, _, d = bvh.find_nearest(Vector(pos[i]))
        if d > SALTO or np.dot(fn, nor[i]) < 0.2: sueltos += 1; continue
        cuales = [j for _, j, _ in cerca.find_range(p, radio)]
        n = vn[cuales].sum(0) if cuales else np.array(fn)
        n = n / (np.linalg.norm(n) or 1)
        if np.dot(n, fn) < 0.6: n = np.array(fn)  # a crease: its own side's normal, not the mean of both
        nuevo[i], nn[i] = p, n; movidos += 1
    if q == 'hector':
        rr = np.hypot(pos[:, 0] - ANILLO[0], pos[:, 1] - ANILLO[1])
        cab = pos[parte == 1]
        frente = (parte == 1) & (pos[:, 2] < (cab[:, 2].min() + cab[:, 2].max()) / 2 - 0.1)
        # the skin under the ring: a quadratic z(x, y) fitted to the face round it
        corona = frente & (rr > R_ANILLO + 0.002) & (rr < R_ANILLO + 0.022)
        def base(x, y): return np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], -1)
        dx, dy = pos[:, 0] - ANILLO[0], pos[:, 1] - ANILLO[1]
        A, b = base(dx[corona], dy[corona]), pos[corona, 2]
        w = np.ones(len(b))
        for _ in range(12):  # the mouth crease and what is left of the ring weigh little
            c = np.linalg.lstsq(A * w[:, None], b * w, rcond=None)[0]
            res = np.abs(A @ c - b); w = np.minimum(1, 0.0006 / np.maximum(res, 1e-9))
        dentro_a = frente & (rr < R_ANILLO)
        z = base(dx, dy) @ c
        borde = np.clip((R_ANILLO - rr) / 0.005, 0, 1)
        nuevo[dentro_a, 2] = z[dentro_a] * borde[dentro_a] + pos[dentro_a, 2] * (1 - borde[dentro_a])
        nuevo[dentro_a, :2] = pos[dentro_a, :2]
        gx = c[1] + 2 * c[3] * dx + c[4] * dy; gy = c[2] + c[4] * dx + 2 * c[5] * dy
        cara = np.stack([gx, gy, -np.ones_like(gx)], -1); cara /= np.linalg.norm(cara, axis=-1, keepdims=True)
        con = frente & (rr < R_ANILLO + 0.006)
        mezcla = np.clip((R_ANILLO + 0.006 - rr) / 0.006, 0, 1)[:, None]
        mm = nn * (1 - mezcla) + cara * mezcla; mm /= np.linalg.norm(mm, axis=-1, keepdims=True)
        nn[con] = mm[con]
        centro = [float(ANILLO[0]), float(ANILLO[1]), float(c[0])]
        normal = cara[np.argmin(rr + (~frente) * 9)].tolist()
        json.dump(dict(centro=centro, normal=normal, coef=c.tolist(), radio=R_ANILLO), open(rf'{D}\sculpt\anillo.json', 'w'))
        print('ANILLO pressed', int(dentro_a.sum()), 'vertices; skin z', round(float(c[0]), 4), 'normal', np.round(normal, 3).tolist(), flush=True)
    cambia = (np.abs(nuevo - pos).max(1) > 1e-5) | (np.abs(nn - nor).max(1) > 1e-3)
    nuevo.astype(np.float32).tofile(rf'{D}\sculpt\{q}-pos.bin'); nn.astype(np.float32).tofile(rf'{D}\sculpt\{q}-nor.bin')
    np.hstack([pos[cambia], nuevo[cambia], nn[cambia]]).astype(np.float32).tofile(rf'{D}\sculpt\{q}-parche.bin')
    mov = np.linalg.norm(nuevo - pos, axis=1)[cambia]
    print('PARCHE', q, 'selected', int(sel.sum()), 'snapped', movidos, 'left', sueltos, 'changed', int(cambia.sum()),
          'move mm p50 %.2f p99 %.2f max %.2f' % tuple(np.quantile(mov, (.5, .99, 1)) * 1000), flush=True)
