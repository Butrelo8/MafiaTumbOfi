"""Héctor's Dodgers-D cap in the live cast bake (owner 2026-11-20 09:31; rebuilt 2026-12-15 after the 11-20 sources were lost, v3 "photo, simple"
picked 12-15 23:20). Imported by vivo_secciones_exportar.py.

The cap FBX is built by blender/gorra_construir.py from the montado's own `hector_v5` and the reference photo's art (gorra_d/svg, decals/): the old
Tripo relief logos flattened, the cap black, and the skinned D, atom, and sparkle decals 0.6 mm off the cap, weighted like the cap vertices
they sit on. It also accepts the earlier FBX with baked sparkles and two decals. It is band-photo derived: git-ignored, never committed.
Layout under DIR:
  hector_D_decal.fbx   decals/tex/{dmark,atom}.png   decals/nrm/{dmark,atom}_n.png   decals/estrellas_decal.png
DIR is blender/assets/reparto-v5/hector/gorra_d (the durable home: also in the MTO main checkout), or VIVO_GORRA=<dir>. With no DIR the cast keeps
its old cap (printed).

poner(O) is called before the exporter lists what to export: it copies the flattened vertex positions and the base texture into the
montado's `hector_v5` (same vertex order, same weights, same rig: only the cap's vertices move) and hangs the decals from
`hector_v5_rig` as `hector_v5_decal_*`. It does not touch the rig, its pose or the other figures.
ajustar(O) is called after the figure decimate (Héctor goes 1.9 M -> 145 k tris, which moves the cap surface by more than the 0.5 mm the
decals sit at) and lifts any decal vertex that ended under or within CLARO of the decimated surface.
"""
import os

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

DIR = os.environ.get("VIVO_GORRA") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "reparto-v5", "hector", "gorra_d")
CLARO = 0.0005  # m, in the figure's world scale: where the decals sit over the surface (the FBX's own offset)
DECALES = ("dmark", "atom")
ESTRELLAS = "estrellas"
ALISAR = "vivo_gorra_alisar"


def _co(me):
    a = np.empty(len(me.vertices) * 3, np.float64)
    me.vertices.foreach_get("co", a)
    return a.reshape(-1, 3)


def _material(nm):
    """Restore the alpha link lost in the FBX round trip, and the bevel normals for the two embroidered marks."""
    m = bpy.data.materials.new("decal_" + nm)
    m.use_nodes = True
    nt = m.node_tree
    pb = nt.nodes["Principled BSDF"]
    ti = nt.nodes.new("ShaderNodeTexImage")
    texture = "estrellas_decal.png" if nm == ESTRELLAS else os.path.join("tex", nm + ".png")
    ti.image = bpy.data.images.load(os.path.join(DIR, "decals", texture), check_existing=False)
    ti.image.colorspace_settings.name, ti.image.alpha_mode = "sRGB", "STRAIGHT"
    ti.image.pack()
    nt.links.new(ti.outputs["Color"], pb.inputs["Base Color"])
    nt.links.new(ti.outputs["Alpha"], pb.inputs["Alpha"])
    pb.inputs["Roughness"].default_value = 0.75
    m.use_backface_culling = True  # single-sided in the glb: a double-sided blended material is drawn twice by three.js (+4 draw calls for two decals)
    if nm == ESTRELLAS:
        return m
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = bpy.data.images.load(os.path.join(DIR, "decals", "nrm", nm + "_n.png"), check_existing=False)
    tn.image.colorspace_settings.name = "Non-Color"
    tn.image.pack()
    nm_ = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(tn.outputs["Color"], nm_.inputs["Color"])
    nt.links.new(nm_.outputs["Normal"], pb.inputs["Normal"])
    return m


def poner(O):
    fbx = os.path.join(DIR, "hector_D_decal.fbx")
    if not os.path.isfile(fbx):
        print("VIVO gorra: no", fbx, "-> Héctor keeps the old cap", flush=True)
        return False
    viejo, rig = O["hector_v5"], O["hector_v5_rig"]
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=fbx)
    nuevos = [o for o in bpy.data.objects if o not in antes]
    mallas = [o for o in nuevos if o.type == "MESH"]
    nueva = max(mallas, key=lambda o: len(o.data.vertices))  # the main mesh, not whichever imports first
    decales = {o.name.split(".")[0].replace("decal_", ""): o for o in mallas if o is not nueva}
    assert set(decales) in (set(DECALES), {*DECALES, ESTRELLAS}), sorted(decales)

    # the same figure: vertex order, faces and skin weights, only the flattened cap vertices differ
    me_v, me_n = viejo.data, nueva.data
    assert len(me_v.vertices) == len(me_n.vertices) and len(me_v.polygons) == len(me_n.polygons), (len(me_v.vertices), len(me_n.vertices))
    cv, cn = _co(me_v), _co(me_n)
    mueve = np.abs(cn - cv).max(1) > 1e-6
    print(f"VIVO gorra: {len(cv)} vertices, {int(mueve.sum())} move (max {np.linalg.norm(cn - cv, axis=1).max() * 1000:.2f} mm local), "
          f"the rest equal to {np.abs(cn - cv)[~mueve].max():.1e}", flush=True)
    assert 5000 < mueve.sum() < 40000, "the cap's flatten moves ~24 k vertices; a frame mismatch would move them all"
    for i in range(0, len(cv), 997):  # skin weights on a sample: names and weights
        a = sorted((viejo.vertex_groups[g.group].name, round(g.weight, 4)) for g in me_v.vertices[i].groups)
        b = sorted((nueva.vertex_groups[g.group].name, round(g.weight, 4)) for g in me_n.vertices[i].groups)
        assert a == b, (i, a, b)
    me_v.vertices.foreach_set("co", cn.ravel())
    if ESTRELLAS in decales and me_v.has_custom_normals:
        # Carry the repaired region through decimation so old relief normals can be removed on the smaller mesh.
        me_v.attributes.new(ALISAR, "BOOLEAN", "POINT").data.foreach_set("value", mueve)
    me_v.update()
    img = next(n for n in nueva.material_slots[0].material.node_tree.nodes if n.type == "TEX_IMAGE").image
    img.pack()
    nodo = next(n for n in viejo.material_slots[0].material.node_tree.nodes if n.type == "TEX_IMAGE")
    print("VIVO gorra: base texture", nodo.image.name, tuple(nodo.image.size), "->", img.name, tuple(img.size), flush=True)
    nodo.image = img

    for nm, d in decales.items():
        for c in list(d.users_collection):
            c.objects.unlink(d)
        for c in viejo.users_collection:
            c.objects.link(d)
        d.name = d.data.name = "hector_v5_decal_" + nm
        for m in list(d.modifiers):
            d.modifiers.remove(m)
        d.parent, d.parent_type = rig, "OBJECT"
        d.matrix_parent_inverse, d.matrix_basis = viejo.matrix_parent_inverse.copy(), viejo.matrix_basis.copy()
        d.modifiers.new("Armature", "ARMATURE").object = rig
        d.data.materials.clear()
        d.data.materials.append(_material(nm))
    for o in nuevos:  # the imported armature and main mesh were only a source
        if o is nueva or o.type == "ARMATURE":
            bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    print("VIVO gorra: decals", {nm: (len(d.data.vertices), len(d.data.polygons)) for nm, d in decales.items()}, flush=True)
    return True


def ajustar(O):
    """After the figure decimate: decal vertices vs the decimated cap, at rest (object-local space, where both are undeformed)."""
    if "hector_v5_decal_" + DECALES[0] not in O:
        return
    viejo = O["hector_v5"]
    k = abs(viejo.matrix_world.to_3x3().determinant()) ** (1 / 3)  # local -> world scale
    me = viejo.data
    alisar = me.attributes.get(ALISAR)
    if alisar is not None:
        changed = np.empty(len(me.vertices), bool)
        alisar.data.foreach_get("value", changed)
        me.attributes.remove(alisar)
        loops = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get("vertex_index", loops)
        normals = np.empty((len(me.loops), 3), np.float32)
        me.corner_normals.foreach_get("vector", normals.ravel())
        normals[changed[loops]] = 0  # automatic normals on the repaired surface, source normals elsewhere
        me.normals_split_custom_set(normals)
    bvh = BVHTree.FromPolygons([tuple(v.co) for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    for nm in (*DECALES, ESTRELLAS):
        if "hector_v5_decal_" + nm not in O:
            continue
        d = O["hector_v5_decal_" + nm]
        co = _co(d.data)
        s = np.empty(len(co))
        sube = np.zeros((len(co), 3))
        for i, p in enumerate(co):
            loc, nor, _idx, _dist = bvh.find_nearest(tuple(p))
            s[i] = (np.array(p) - np.array(loc)) @ np.array(nor) * k  # signed distance above the decimated surface, world m
            sube[i] = np.array(nor)
        malos = s < CLARO * 0.4
        print(f"VIVO gorra {nm}: height over the decimated cap mm p0 {s.min() * 1000:.2f} p1 {np.percentile(s, 1) * 1000:.2f} "
              f"p50 {np.median(s) * 1000:.2f} p99 {np.percentile(s, 99) * 1000:.2f}; under {CLARO * 400:.1f} mm: {int(malos.sum())} of {len(co)}", flush=True)
        if malos.any():
            co[malos] += sube[malos] * ((CLARO - s[malos]) / k)[:, None]  # up to the same 0.5 mm over the new surface
            d.data.vertices.foreach_set("co", co.ravel())
            d.data.update()
            print(f"VIVO gorra {nm}: lifted {int(malos.sum())} vertices, up to {(CLARO - s[malos]).max() * 1000:.2f} mm", flush=True)
