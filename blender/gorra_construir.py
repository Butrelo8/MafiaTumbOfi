"""Héctor's Dodgers-D cap, rebuilt (ticket 06 round 2, 2026-12-15): flatten the old Tripo relief logos, bake the cap black and the sparkles
into the base texture, lay two skinned decal patches (D v3, atom) and write the FBX that blender/vivo_gorra.py imports.

  blender.exe -b vivo-montado.blend --python gorra_construir.py -- <gorra_d dir (Windows)>

Needs, under gorra_d/: decals/tex/{dmark,atom}.png (work/preparar_decals.py), decals/estrellas_decal.png (the sparkles, drawn from the photo).
Writes: hector_D_decal.fbx (rig + the flattened figure + decal_dmark + decal_atom; the base texture embedded), base_gorra.png, construir.json.
Everything is band-photo derived and stays out of git (gorra_d/ is under the ignored blender/assets/).

How: the figure is posed in the montado, so the cap is measured in the evaluated (posed) world and written back to the rest-space mesh through the
affine map fitted between the two (the head bone is rigid: the residual is printed). The old logos are found as the near-white texels on the cap;
each cluster is flattened by fitting the cap's own surface (radius from a sphere centre as a polynomial of the direction) on a ring just outside the
logo and putting the logo's vertices on it, fading out over 18 mm. Only those vertices move; weights, order and faces are untouched.
"""
import itertools
import json
import math
import os
import sys

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector

DIR = sys.argv[sys.argv.index("--") + 1]
O = bpy.data.objects
H, RIG = O["hector_v5"], O["hector_v5_rig"]
scn = bpy.context.scene

# his facing and the head axis, measured on the posed montado in round 1 (the 4-view bare render confirmed them)
F = Vector((0.107, 0.994, 0)).normalized()
Lf = Vector((0, 0, 1)).cross(F)  # his left
AX = Vector((2.095, 0.458, 0))
Z_CAP = 1.945  # above this a face is the cap or the brim (the eyes and glasses are lower)
R_IN, R_OUT = 0.012, 0.030  # m from a logo vertex: fully flattened inside, faded out at R_OUT
RING = (0.015, 0.040)  # the ring (distance from a logo vertex) the cap's own surface is fitted on
# img.pixels of an sRGB image is scene-linear: the values below are linear. #252627 (the cap's median in the photo) = sRGB 0.145 = linear 0.0185
CAP_LIN = 0.0185
# placements from round 1 (the owner picked v3 on that sheet): [azimuth deg from the front, + his left; height z; photo px box; scale k]
D_PLACE = dict(tag="dmark", az=6.0, z=2.068, w_px=180, h_px=210, k=0.7)
ATOM_PLACE = dict(tag="atom", az=68.0, z=2.062, w_px=120, h_px=160, k=0.9)
STARS_PLACE = dict(az=-64.0, z=2.07, w_px=100, h_px=118, k=1.15)
REPORT = {}


def log(*a):
    print("GORRA", *a, flush=True)


# ---------------------------------------------------------------- the figure, posed (world) and at rest (local)
me = H.data
N = len(me.vertices)
co = np.empty(N * 3)
me.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
dg = bpy.context.evaluated_depsgraph_get()
e = H.evaluated_get(dg)
mee = e.to_mesh()
cev = np.empty(N * 3)
mee.vertices.foreach_get("co", cev)
cev = cev.reshape(-1, 3)
Mw = np.array(H.matrix_world)
cw = cev @ Mw[:3, :3].T + Mw[:3, 3]
e.to_mesh_clear()
cap_v = np.where(cw[:, 2] > 2.0)[0]
Aff, *_ = np.linalg.lstsq(np.c_[co[cap_v], np.ones(len(cap_v))], cw[cap_v], rcond=None)  # co -> world: [co, 1] @ Aff
LIN, TR = Aff[:3].T, Aff[3]
res = np.linalg.norm(np.c_[co[cap_v], np.ones(len(cap_v))] @ Aff - cw[cap_v], axis=1)
LIN_INV = np.linalg.inv(LIN)
log("rest->posed map over", len(cap_v), "cap vertices: residual max %.4f mm, scale %.4f" % (res.max() * 1000, abs(np.linalg.det(LIN)) ** (1 / 3)))
REPORT["map_residual_mm"] = float(res.max() * 1000)
assert res.max() < 2e-4, "the head is not rigid enough for a single map"


def a_local(pw):
    return (pw - TR) @ LIN_INV.T


# the base texture and each vertex's texel
img = next(n for n in H.material_slots[0].material.node_tree.nodes if n.type == "TEX_IMAGE").image
W, HH = img.size
buf = np.empty(W * HH * 4, np.float32)
img.pixels.foreach_get(buf)
TEX = buf.reshape(HH, W, 4)[:, :, :3].copy()
ALPHA_ORIG = buf.reshape(HH, W, 4)[:, :, 3].copy()
uvd = me.uv_layers[0].data
lv = np.empty(len(me.loops), np.int32)
me.loops.foreach_get("vertex_index", lv)
uvl = np.empty(len(me.loops) * 2)
uvd.foreach_get("uv", uvl)
uvl = uvl.reshape(-1, 2)
vu = np.zeros((N, 2))
vu[lv] = uvl
tx = TEX[np.clip((vu[:, 1] * HH).astype(int), 0, HH - 1), np.clip((vu[:, 0] * W).astype(int), 0, W - 1)]
mx, mn = tx.max(1), tx.min(1)
sat = (mx - mn) / np.maximum(mx, 1e-6)

# ---------------------------------------------------------------- the old relief logos: near-white texels on the cap, clustered at 1.5 cm
cap = cw[:, 2] > Z_CAP
idx = np.where(cap & (mx > 0.7) & (sat < 0.25))[0]
P = cw[idx]
cell = 0.015
d = {}
for i, kk in enumerate(map(tuple, np.floor(P / cell).astype(int))):
    d.setdefault(kk, []).append(i)
seen, comps = set(), []
for kk in d:
    if kk in seen:
        continue
    st, mem = [kk], []
    seen.add(kk)
    while st:
        c = st.pop()
        mem += d[c]
        for dx, dy, dz in itertools.product((-1, 0, 1), repeat=3):
            nb = (c[0] + dx, c[1] + dy, c[2] + dz)
            if nb in d and nb not in seen:
                seen.add(nb)
                st.append(nb)
    comps.append(np.array(mem))
comps = [idx[m] for m in comps if len(m) >= 300]
log("logo clusters:", [(len(c), cw[c].mean(0).round(3).tolist()) for c in comps])
assert 1 <= len(comps) <= 4, len(comps)

# a sphere through the dome gives every direction a radius; the cap's own surface is that radius as a smooth function of direction
dome = np.where((cw[:, 2] > 2.03))[0]
A_ = np.c_[2 * cw[dome], np.ones(len(dome))]
sol, *_ = np.linalg.lstsq(A_, (cw[dome] ** 2).sum(1), rcond=None)
C = sol[:3]
log("dome sphere centre", C.round(3).tolist(), "radius %.4f" % math.sqrt(sol[3] + C @ C))

near = np.where(cw[:, 2] > Z_CAP - 0.02)[0]
move_w = np.zeros((N, 3))  # world displacement
moved_d = np.full(N, 9.0)  # distance to the nearest logo vertex, for the paint-out below
for ci, cl in enumerate(comps):
    Sp = cw[cl][:: max(1, len(cl) // 700)]
    dist = np.empty(len(near))
    for a0 in range(0, len(near), 4000):
        dist[a0 : a0 + 4000] = np.sqrt(((cw[near[a0 : a0 + 4000], None, :] - Sp[None]) ** 2).sum(2)).min(1)
    moved_d[near] = np.minimum(moved_d[near], dist)
    cen = cw[cl].mean(0)
    zlip = 2.012 if cen[2] > 2.04 else 0.0  # keep the brim's lip under the D; the brim text sits on the lip itself
    reg = near[dist < R_OUT]
    ring = near[(dist > RING[0]) & (dist < RING[1]) & (cw[near, 2] > zlip - 0.005)]
    u0 = (cen - C) / np.linalg.norm(cen - C)
    e1 = np.cross(u0, (0, 0, 1))
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(u0, e1)

    def basis(pts):
        rho = np.linalg.norm(pts - C, axis=1)
        u = (pts - C) / rho[:, None]
        a, b = (u @ e1) * 2.0, (u @ e2) * 2.0
        return rho, u, np.stack([a**i * b**j for i in range(5) for j in range(5 - i)], 1)

    if not zlip:  # the brim lettering is a thin strip on the lip: a polynomial cannot follow the crease, so relax the vertices instead (thin relief low-passes away)
        w = np.clip((R_OUT - dist[dist < R_OUT]) / (R_OUT - 0.016), 0, 1)  # the lettering's relief reaches past its bright texels: flat out to 16 mm
        w = w * w * (3 - 2 * w)
        sel = np.zeros(N, bool)
        sel[reg] = True
        ed = np.empty(len(me.edges) * 2, np.int32)
        me.edges.foreach_get("vertices", ed)
        ed = ed.reshape(-1, 2)
        ed = ed[sel[ed[:, 0]] | sel[ed[:, 1]]]
        nodes = np.unique(ed)
        rm = -np.ones(N, np.int64)
        rm[nodes] = np.arange(len(nodes))
        ed = rm[ed]
        Wn = np.zeros(len(nodes))
        Wn[rm[reg]] = w
        Pn = cw[nodes].copy()
        P0 = Pn.copy()
        deg = np.bincount(ed.ravel(), minlength=len(nodes)).astype(float)
        for _ in range(1200):
            acc = np.bincount(ed[:, 0], Pn[ed[:, 1], 0], len(nodes)) + np.bincount(ed[:, 1], Pn[ed[:, 0], 0], len(nodes))
            acy = np.bincount(ed[:, 0], Pn[ed[:, 1], 1], len(nodes)) + np.bincount(ed[:, 1], Pn[ed[:, 0], 1], len(nodes))
            acz = np.bincount(ed[:, 0], Pn[ed[:, 1], 2], len(nodes)) + np.bincount(ed[:, 1], Pn[ed[:, 0], 2], len(nodes))
            Pn += (0.5 * Wn / np.maximum(deg, 1))[:, None] * (np.stack([acc, acy, acz], 1) - deg[:, None] * Pn)
        mvn = Pn - P0
        move_w[nodes] += mvn
        REPORT[f"cluster{ci}"] = dict(verts=int(len(cl)), region=int(len(reg)), method="laplace", max_move_mm=float(np.linalg.norm(mvn, axis=1).max() * 1000))
        log("cluster", ci, "(laplace) region", len(reg), "max move %.2f mm" % (np.linalg.norm(mvn, axis=1).max() * 1000))
        continue
    rho_r, _, B_r = basis(cw[ring])
    keep = np.ones(len(ring), bool)
    for _ in range(3):  # drop the outliers (panel seams, eyelets) and refit
        coef, *_ = np.linalg.lstsq(B_r[keep], rho_r[keep], rcond=None)
        r_ = rho_r - B_r @ coef
        keep = np.abs(r_) < 3 * max(r_[keep].std(), 1e-4)
    log("cluster", ci, "ring", len(ring), "fit residual std %.3f mm (%d kept)" % (r_[keep].std() * 1000, keep.sum()), "region", len(reg))
    rho, u, B = basis(cw[reg])
    w = np.clip((R_OUT - dist[dist < R_OUT]) / (R_OUT - R_IN), 0, 1)
    w = w * w * (3 - 2 * w)
    if zlip:
        wz = np.clip((cw[reg, 2] - zlip) / 0.010, 0, 1)
        w = w * wz * wz * (3 - 2 * wz)
    new = rho + w * (B @ coef - rho)
    move_w[reg] += u * (new - rho)[:, None]
    REPORT[f"cluster{ci}"] = dict(verts=int(len(cl)), region=int(len(reg)), fit_std_mm=float(r_[keep].std() * 1000), max_move_mm=float(np.abs(new - rho).max() * 1000))
    log("cluster", ci, "max move %.2f mm" % (np.abs(new - rho).max() * 1000))

mv = np.linalg.norm(move_w, axis=1) > 1e-9
co_new = co.copy()
co_new[mv] = co[mv] + move_w[mv] @ LIN_INV.T
me.vertices.foreach_set("co", co_new.ravel())
me.update()
log("flattened:", int(mv.sum()), "vertices move (max %.2f mm world)" % (np.linalg.norm(move_w, axis=1).max() * 1000))
REPORT["moved_vertices"] = int(mv.sum())
cw_new = cw + move_w

# ---------------------------------------------------------------- the texture: cap black, the old logos painted out, the sparkles
fc = np.empty(len(me.polygons) * 3, np.int32)
me.polygons.foreach_get("vertices", fc)
fc = fc.reshape(-1, 3)
assert (np.array([len(p.vertices) for p in me.polygons[:5000]]) == 3).all(), "the figure is meant to be triangles"
ls = np.empty(len(me.polygons), np.int32)
me.polygons.foreach_get("loop_start", ls)
cfaces = np.where(cw_new[fc].mean(1)[:, 2] > Z_CAP)[0]
log("cap faces", len(cfaces))
tri_uv = np.stack([uvl[ls[cfaces] + k] for k in range(3)], 1) * (W, HH)  # (n, 3, 2) px
tri_pw = cw_new[fc[cfaces]]  # (n, 3, 3)
mask = np.zeros((HH, W), bool)
posmap = np.full((HH, W, 3), np.nan, np.float32)
for t in range(len(cfaces)):  # barycentric raster, texel centres
    a, b, c = tri_uv[t]
    x0, x1 = int(math.floor(min(a[0], b[0], c[0]))), int(math.ceil(max(a[0], b[0], c[0])))
    y0, y1 = int(math.floor(min(a[1], b[1], c[1]))), int(math.ceil(max(a[1], b[1], c[1])))
    if x1 < 0 or y1 < 0 or x0 >= W or y0 >= HH:
        continue
    xs, ys = np.meshgrid(np.arange(max(x0, 0), min(x1, W - 1) + 1), np.arange(max(y0, 0), min(y1, HH - 1) + 1))
    px, py = xs + 0.5, ys + 0.5
    den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(den) < 1e-12:
        continue
    l1 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / den
    l2 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / den
    l3 = 1 - l1 - l2
    ok = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02)
    if not ok.any():
        continue
    xi, yi = xs[ok], ys[ok]
    mask[yi, xi] = True
    posmap[yi, xi] = (l1[ok, None] * tri_pw[t, 0] + l2[ok, None] * tri_pw[t, 1] + l3[ok, None] * tri_pw[t, 2])
log("cap texels", int(mask.sum()))
ma = tri_uv.reshape(-1, 3, 2)
ua = 0.5 * np.abs((ma[:, 1, 0] - ma[:, 0, 0]) * (ma[:, 2, 1] - ma[:, 0, 1]) - (ma[:, 2, 0] - ma[:, 0, 0]) * (ma[:, 1, 1] - ma[:, 0, 1]))
v1, v2 = tri_pw[:, 1] - tri_pw[:, 0], tri_pw[:, 2] - tri_pw[:, 0]
aa = 0.5 * np.linalg.norm(np.cross(v1, v2), axis=1)
dens = np.sqrt(aa[ua > 1e-6] / ua[ua > 1e-6])
log("texel size on the cap (world) median %.3f mm" % (np.median(dens) * 1000))
REPORT["texel_mm"] = float(np.median(dens) * 1000)

def crece(m, n):
    for _ in range(n):
        g = m.copy()
        g[1:] |= m[:-1]
        g[:-1] |= m[1:]
        g[:, 1:] |= m[:, :-1]
        g[:, :-1] |= m[:, 1:]
        m = g
    return m


lum = TEX.max(2)
sat_t = (TEX.max(2) - TEX.min(2)) / np.maximum(TEX.max(2), 1e-6)
fabric = crece(mask, 8) & (sat_t < 0.35) & (lum > 0.08) & (lum < 0.7)  # grown: the islands' padding texels shade the border seams otherwise
fabric_mean = float(lum[fabric].mean())
log("cap fabric texels", int(fabric.sum()), "mean linear value %.3f ->" % fabric_mean, CAP_LIN)
out = TEX.copy()
out[fabric] *= CAP_LIN / fabric_mean
# the old logos: every cap texel within R_OUT of a logo vertex goes to fabric (the relief's own side-wall islands carry grey and white texels alike),
# the region grown 6 px so the islands' border texels (outside the raster) go too when they are light
ty, txx = np.where(mask)
pp = posmap[ty, txx]
dd = np.full(len(pp), 9.0)
for cl in comps:
    Sp = cw[cl][:: max(1, len(cl) // 700)]
    for a0 in range(0, len(pp), 4000):
        dd[a0 : a0 + 4000] = np.minimum(dd[a0 : a0 + 4000], np.sqrt(((pp[a0 : a0 + 4000, None, :] - Sp[None]) ** 2).sum(2)).min(1))
reg_t = np.zeros((HH, W), bool)
reg_t[ty[dd < R_OUT], txx[dd < R_OUT]] = True
logo = reg_t | (crece(reg_t, 6) & (lum > 0.45) & (sat_t < 0.3))
logo = crece(logo, 2) & (sat_t < 0.3)  # the antialiased edge; skin texels (saturated) stay
rng = np.random.default_rng(0)
# any other near-white, unsaturated texel on the cap (the lip's leftovers) is not fabric either
out[crece(mask, 3) & (lum > 0.5) & (sat_t < 0.3)] = CAP_LIN
out[logo] = (CAP_LIN * (1 + 0.04 * rng.standard_normal((int(logo.sum()), 1))) * np.array([1.0, 1.0, 1.0]))
log("old logo texels painted out", int(logo.sum()))
REPORT["logo_texels"] = int(logo.sum())


def frame_at(az, z):
    """The surface point at azimuth az (0 = front, + his left) and height z, its normal and tangents, from a ray cast onto the figure (posed, flattened)."""
    a = math.radians(az)
    dirn = (F * math.cos(a) + Lf * math.sin(a)).normalized()
    origin = Vector((AX.x, AX.y, z)) + dirn * 0.9
    ok, loc, nor, _i, ob, _m = scn.ray_cast(bpy.context.evaluated_depsgraph_get(), origin, -dirn, distance=1.5)
    assert ok and ob.name == H.name, ("no cap hit", az, z, ok)
    up = Vector((0, 0, 1))
    up_t = (up - nor * up.dot(nor)).normalized()
    right_t = up_t.cross(nor).normalized()  # image-right = up x outward
    return loc, nor, right_t, up_t


for o in O:  # ray_cast sees every visible object
    if o is not H and o.type in {"MESH", "CURVE", "LIGHT", "CAMERA", "EMPTY", "SURFACE", "FONT", "META"}:
        o.hide_render = o.hide_viewport = True
bpy.context.view_layer.update()
a_, b_ = frame_at(90, 2.05), frame_at(-90, 2.05)
PX_M = (a_[0] - b_[0]).length / 420.0  # metres per photo pixel: the cap is 420 px across in refs/cap_crop.png
log("metres per photo px %.5f" % PX_M)

# sparkles on his right: planar projection of the PNG along the surface normal, painted into the cap texels
st = STARS_PLACE
loc, nor, rt, ut = frame_at(st["az"], st["z"])
sw_, sh_ = st["w_px"] * PX_M * st["k"], st["h_px"] * PX_M * st["k"]
sp = bpy.data.images.load(os.path.join(DIR, "decals", "estrellas_decal.png"), check_existing=False)
spw, sph = sp.size
sb = np.empty(spw * sph * 4, np.float32)
sp.pixels.foreach_get(sb)
star_a = sb.reshape(sph, spw, 4)[:, :, 3]  # row 0 = bottom
GROW = int(os.environ.get("GORRA_STAR_GROW", "2"))  # px of the sparkle PNG: the arms are thinner than two texels at 2048
for _ in range(GROW):
    g = star_a.copy()
    g[1:] = np.maximum(g[1:], star_a[:-1])
    g[:-1] = np.maximum(g[:-1], star_a[1:])
    g[:, 1:] = np.maximum(g[:, 1:], star_a[:, :-1])
    g[:, :-1] = np.maximum(g[:, :-1], star_a[:, 1:])
    star_a = g
ys_, xs_ = np.where(mask & (np.linalg.norm(np.nan_to_num(posmap, nan=99) - np.array(loc), axis=2) < 0.07))
pw = posmap[ys_, xs_].astype(np.float64)
facing = ((pw - C) / np.linalg.norm(pw - C, axis=1)[:, None]) @ np.array(nor)
rel = pw - np.array(loc)
uu = (rel @ np.array(rt)) / sw_ + 0.5
vv = (rel @ np.array(ut)) / sh_ + 0.5
ok = (facing > 0.6) & (uu >= 0) & (uu < 1) & (vv >= 0) & (vv < 1)
al = star_a[np.clip((vv[ok] * sph).astype(int), 0, sph - 1), np.clip((uu[ok] * spw).astype(int), 0, spw - 1)]
SPARK = np.array([0.89, 0.89, 0.90])  # linear: sRGB 0.95
yy, xx = ys_[ok], xs_[ok]
out[yy, xx] = out[yy, xx] * (1 - al[:, None]) + SPARK * al[:, None]
log("sparkle texels painted", int((al > 0.5).sum()), "box %.1f x %.1f mm" % (sw_ * 1000, sh_ * 1000))
REPORT["sparkle_texels"] = int((al > 0.5).sum())

# write the base texture (lossless) and point the figure's material at it
rgba = np.empty((HH, W, 4), np.float32)
rgba[:, :, :3], rgba[:, :, 3] = np.clip(out, 0, 1), ALPHA_ORIG
img.pixels.foreach_set(rgba.ravel())
img.update()
png = os.path.join(DIR, "base_gorra.png")
img.filepath_raw = png
img.file_format = "PNG"
img.save()
if img.packed_file:
    img.unpack(method="REMOVE")
img.name = "base_gorra"
log("base texture ->", png)


# ---------------------------------------------------------------- the decals
from mathutils import kdtree  # noqa: E402

kd = kdtree.KDTree(len(cap_v))
for j, vi in enumerate(cap_v):
    kd.insert(Vector(co_new[vi]), j)
kd.balance()


def hacer_decal(pl):
    tag = pl["tag"]
    loc, nor, rt, ut = frame_at(pl["az"], pl["z"])
    w, h = pl["w_px"] * PX_M * pl["k"], pl["h_px"] * PX_M * pl["k"]
    t = bpy.data.images.load(os.path.join(DIR, "decals", "tex", tag + ".png"), check_existing=False)
    tw, th = t.size
    tb = np.empty(tw * th * 4, np.float32)
    t.pixels.foreach_get(tb)
    ta = tb.reshape(th, tw, 4)[:, :, 3]  # row 0 = bottom, like the UV's v
    m = Matrix((rt, ut, nor)).transposed().to_4x4()
    m.translation = loc + nor * 0.02
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=80, y_subdivisions=80, size=1.0)
    p = bpy.context.active_object
    p.name = "decal_" + tag
    p.scale = (w, h, 1)
    bpy.ops.object.transform_apply(scale=True)
    p.matrix_world = m
    bm = bmesh.new()
    bm.from_mesh(p.data)
    uvl_ = bm.loops.layers.uv.active
    keep = set()
    for f in bm.faces:  # a face stays when any ink falls inside its UV box
        us = [l[uvl_].uv.x for l in f.loops]
        vs_ = [l[uvl_].uv.y for l in f.loops]
        x0, x1 = int(min(us) * tw), int(max(us) * tw) + 1
        y0, y1 = int(min(vs_) * th), int(max(vs_) * th) + 1
        if ta[max(y0, 0) : min(y1, th), max(x0, 0) : min(x1, tw)].max(initial=0) > 0.02:
            keep.add(f.index)
    bm.faces.ensure_lookup_table()
    grown = set(keep)
    for i in keep:
        for v in bm.faces[i].verts:
            grown.update(f.index for f in v.link_faces)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in grown], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(p.data)
    bm.free()
    sw = p.modifiers.new("sw", "SHRINKWRAP")
    sw.target, sw.wrap_method = H, "PROJECT"
    sw.use_negative_direction, sw.use_positive_direction, sw.use_project_z = True, False, True
    sw.offset, sw.wrap_mode, sw.cull_face = 0.0006, "ABOVE_SURFACE", "OFF"
    bpy.context.view_layer.objects.active = p
    bpy.ops.object.modifier_apply(modifier="sw")
    pco = np.empty(len(p.data.vertices) * 3)
    p.data.vertices.foreach_get("co", pco)
    pco = pco.reshape(-1, 3)
    mw_ = np.array(p.matrix_world)
    pw_ = pco @ mw_[:3, :3].T + mw_[:3, 3]
    off = (pw_ - np.array(loc)) @ np.array(nor)
    log(tag, "decal", len(pco), "vertices", len(p.data.polygons), "faces; box %.1f x %.1f mm" % (w * 1000, h * 1000),
        "heights over the plane through the hit %.1f..%.1f mm" % (off.min() * 1000, off.max() * 1000))
    assert off.max() < 0.019, "some decal vertices were not projected onto the cap"
    pl_local = a_local(pw_)
    p.data.vertices.foreach_set("co", pl_local.ravel())
    p.data.update()
    p.parent, p.matrix_parent_inverse, p.matrix_basis = RIG, H.matrix_parent_inverse.copy(), H.matrix_basis.copy()
    p.modifiers.new("Armature", "ARMATURE").object = RIG
    for k in range(len(pl_local)):  # weights from the nearest cap vertex
        _c, j, _d = kd.find(Vector(pl_local[k]))
        for g in me.vertices[cap_v[j]].groups:
            nm = H.vertex_groups[g.group].name
            vg = p.vertex_groups.get(nm) or p.vertex_groups.new(name=nm)
            vg.add([k], g.weight, "REPLACE")
    REPORT[tag] = dict(vertices=len(pco), faces=len(p.data.polygons), box_mm=[w * 1000, h * 1000])
    p.hide_viewport = True  # the next ray_cast must not hit this patch
    return p


decales = [hacer_decal(D_PLACE), hacer_decal(ATOM_PLACE)]

fbx = os.path.join(DIR, "hector_D_decal.fbx")
bpy.ops.object.select_all(action="DESELECT")
for o in [H, RIG] + decales:
    o.hide_viewport = o.hide_render = False
    o.select_set(True)
bpy.context.view_layer.objects.active = H
bpy.ops.export_scene.fbx(filepath=fbx, use_selection=True, object_types={"ARMATURE", "MESH"}, add_leaf_bones=False, bake_anim=False,
                         path_mode="COPY", embed_textures=True, use_mesh_modifiers=False)
REPORT["fbx_bytes"] = os.path.getsize(fbx)
json.dump(REPORT, open(os.path.join(DIR, "construir.json"), "w"), indent=1)
log("FBX", fbx, REPORT["fbx_bytes"], "bytes")
log("LISTO")
