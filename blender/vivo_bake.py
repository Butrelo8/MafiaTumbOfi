"""Night bake for /vivo-secciones (P1 phase 1, 2026-11-18): the live world's look rendered once in Cycles, so the page can show it
with unlit materials. Runs on step 1's vivo-montado.blend at frame 0 (the frame mundo.glb was exported at).

  /mnt/e/Blender/blender.exe -b tmp/vivo/vivo-montado.blend --python-exit-code 1 --python "$(wslpath -w blender/vivo_bake.py)" \
    -- <out_dir (Windows)> [suelo,ancho,faros,arboles] [samples=64]

Mode `cabina` (ticket 23, 2026-12-17) is separate: it needs no world and no montado file (the old chain's 6x6 cab is not the shipped G63).
It imports the SHIPPED per-stop cuts public/vivo/parada-{cabina,carroceria,brazos}.glb and reparto.glb (the Blender importer keeps their vertex
order 1:1) and bakes the cabin's light per vertex with Cycles (the interior ships COLOR_0 only, no UVs, so a texture bake is out):
  GT_VIVO=<public/vivo, Windows path> GT_CAMARAS=<cameras.json, Windows path> blender-run /mnt/e/Blender/blender.exe -b --factory-startup \
    --python-exit-code 1 --python blender/vivo_bake.py -- <out_dir> cabina [samples=128]     (GT_DOMO / GT_TABLERO / GT_PANTALLA: light powers)
Writes <out_dir>/cabina-horno.npz (+ .json): `cabina/*` holds the rail-camera-visible vertices for desktop, which keeps live lighting on the rest.
`cabina-telefono/*` holds all static cabin vertices for phones so unseen triangles do not get a mesh-wide mean colour. Both contain the static
cabin's Combined radiance (no glossy, the moving hands left out of that pass); cast arms also carry a light-only factor (Diffuse direct +
indirect, multiplied by the texture in the page). scripts/vivo-horno-empaquetar.py writes cabina-horno-{d,p}.bin.

Mode `cabina` with GT_EXTERIOR=<stops, e.g. 4 or 2,3,4> and GT_LARGO=0.25 (ticket 40, 2026-12-20) bakes the exterior cuts' light for the outside stops
(2 front, 3 roof, 4 rear) into <out_dir>/exterior-horno.npz: matte parts (tyres, plastic, wheels, cargo) get a Combined radiance (`ext/<mesh>`);
red calipers stay live so their material hue does not take the bake's red light;
glossy parts (paint, chrome, aluminium, carbon) keep the page's environment and get only a warm-bounce radiance (`warm/<mesh>`, light only, Diffuse
direct + indirect from the headlights behind the truck) and an ambient-occlusion factor (`oclu/<mesh>`). scripts/vivo-horno-empaquetar.py packs it.

Outputs (PNG, 8-bit):
- suelo.png: one 192 m road period, top-down orthographic, x -17.6..11.6 (road, paint, shoulders, gravel, verge), y -16..192.
  Rendered with the scene's own AgX look, so the page shows it unlit and not tone-mapped. The last 16 m are cross-faded with
  the 16 m before y 0 by scripts/vivo-bake-post.py, so the tile wraps without a seam.
- ancho.png: the same period, x -70..50, low resolution: the terrain beyond the gravel.
- faros.png: the truck's two headlights and its emissive parts on a white ground, the truck shadowing it but unseen (Standard
  view, light only), x -8.5..12.5, y -12..44: an additive pool.
- arboles_der.png / arboles_izq.png: the tree scatter seen side-on from the road (orthographic, transparent film): treeline cards.
Lighting for suelo/ancho/arboles: the sky, the moon and the pole lamp (luz_poste) instanced at every lamp post, so the light
repeats with the period. The truck's lights, the fog volume and the one-off buildings are off.
"""
import bpy, math, os, re, sys
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vivo_console import levantar_consola

argv = sys.argv[sys.argv.index("--") + 1:]
OUT = argv[0]
MODOS = (argv[1] if len(argv) > 1 else "suelo,ancho,faros,arboles").split(",")
SPP = int(argv[2]) if len(argv) > 2 else 64
os.makedirs(OUT, exist_ok=True)


LARGO_HORNO = float(os.environ.get("GT_LARGO", "0.10"))  # m: edges longer than this split before the cabin bake (the page reads it from the payload header)


def subdividir(pos, nor, col, tri, largo):
    """Edge-based midpoint refinement shared with the page (src/lib/vivoHorno.ts `subdividir`, same rules, so the page numbers the new vertices
    the same way): every edge longer than `largo` is split at its midpoint; new vertex ids follow the sorted (low, high) edge keys of each pass,
    triangles are cut by how many of their edges split (see the rules below). pos/nor/col: float32 (n, 3); tri: int (m, 3)."""
    pos, nor, col, tri = pos.astype(np.float32), nor.astype(np.float32), col.astype(np.float32), tri.astype(np.int64)
    for _ in range(8):
        n = len(pos)
        e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
        e.sort(axis=1)
        clave = np.unique(e[:, 0] * n + e[:, 1])
        a, b = clave // n, clave % n
        d = pos[a].astype(np.float64) - pos[b].astype(np.float64)
        largas = np.sqrt((d * d).sum(axis=1)) > largo
        if not largas.any():
            break
        clave, a, b = clave[largas], a[largas], b[largas]
        medio = n + np.arange(len(clave))
        pos = np.concatenate([pos, ((pos[a].astype(np.float64) + pos[b].astype(np.float64)) / 2).astype(np.float32)])
        nn = nor[a].astype(np.float64) + nor[b].astype(np.float64)
        nn /= np.maximum(np.linalg.norm(nn, axis=1), 1e-12)[:, None]
        nor = np.concatenate([nor, nn.astype(np.float32)])
        col = np.concatenate([col, ((col[a].astype(np.float64) + col[b].astype(np.float64)) / 2).astype(np.float32)])

        def m(x, y):  # midpoint id of edge x-y, -1 if it did not split
            lo, hi = np.minimum(x, y), np.maximum(x, y)
            k = lo * n + hi
            i = np.searchsorted(clave, k)
            i = np.minimum(i, len(clave) - 1)
            return np.where(clave[i] == k, medio[i], -1)
        v0, v1, v2 = tri[:, 0], tri[:, 1], tri[:, 2]
        m01, m12, m20 = m(v0, v1), m(v1, v2), m(v2, v0)
        s01, s12, s20 = m01 >= 0, m12 >= 0, m20 >= 0
        k = s01.astype(int) + s12 + s20
        out = [tri[k == 0]]

        def add(mask, *filas):
            for f in filas:
                out.append(np.stack([x[mask] for x in f], axis=1))
        add(k == 3, (v0, m01, m20), (m01, v1, m12), (m20, m12, v2), (m01, m12, m20))
        add((k == 1) & s01, (v0, m01, v2), (m01, v1, v2))
        add((k == 1) & s12, (v1, m12, v0), (m12, v2, v0))
        add((k == 1) & s20, (v2, m20, v1), (m20, v0, v1))
        # two edges split: rotate to (a, b, c) with the unsplit edge a-b, c the shared vertex; the quad (a, b, mbc, mca) is cut from its lower-id corner
        for falta, (a, b, c, mbc, mca) in ((~s01, (v0, v1, v2, m12, m20)), (~s12, (v1, v2, v0, m20, m01)), (~s20, (v2, v0, v1, m01, m12))):
            mk = (k == 2) & falta
            baja = mk & (a < b)
            alta = mk & (a >= b)
            add(mk, (mbc, c, mca))
            add(baja, (a, b, mbc), (a, mbc, mca))
            add(alta, (a, b, mca), (b, mbc, mca))
        tri = np.concatenate(out)
    return pos, nor, col, tri


def cabina():
    """Per-vertex Cycles bake of the cabin (see the docstring). Bake values are scene-linear; the page's AgX tone-maps them."""
    import json
    from mathutils.bvhtree import BVHTree
    D = os.environ["GT_VIVO"]  # public/vivo, Windows path
    cams = json.load(open(os.environ["GT_CAMARAS"]))["stills"]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    O = bpy.data.objects
    BRAZO = ("Arm", "ForeArm", "Hand")  # mixamo groups; the shoulder stays out, the sleeve starts at the arm

    def importar(archivo, tag):
        antes = set(O)
        bpy.ops.import_scene.gltf(filepath=os.path.join(D, archivo + ".glb"))
        nuevos = [o for o in O if o not in antes]
        for o in nuevos:
            o.name = f"{tag}:{o.name}"
        for a in [o for o in nuevos if o.type == "ARMATURE"]:  # the cast at the pose the page shows at t = 0 (the clip sits in a muted NLA track)
            ad = a.animation_data
            if ad and ad.nla_tracks and ad.nla_tracks[0].strips:
                acc = ad.nla_tracks[0].strips[0].action
                ad.action = acc
                if getattr(acc, "slots", None) and len(acc.slots):
                    ad.action_slot = acc.slots[0]
                sc.frame_set(int(acc.frame_range[0]))
        for o in nuevos:
            if o.type == "MESH" and "vidrio" in o.name:
                o.visible_shadow = False  # the glass is a 15 % sheet in the page: it does not shade the cabin
        return nuevos

    cab = importar("parada-cabina", "cab")
    ext = importar("parada-carroceria", "ext")
    # materials: mostly matte (the page keeps live highlights on trim); the dash display glows cool
    for m in bpy.data.materials:
        pb = m.node_tree.nodes.get("Principled BSDF") if m.node_tree else None
        if pb:
            pb.inputs["Metallic"].default_value = min(pb.inputs["Metallic"].default_value, 0.95)  # no gloss in this pass: a pure metal would bake black, keep a dark diffuse share
            if not m.name.startswith("web_pantalla"):
                pb.inputs["Roughness"].default_value = max(0.6, pb.inputs["Roughness"].default_value)
        if pb and m.name.startswith("web_pantalla"):
            pb.inputs["Emission Color"].default_value = (0.55, 0.75, 1.0, 1.0)
            pb.inputs["Emission Strength"].default_value = float(os.environ.get("GT_PANTALLA", "3.0"))
    # lights: the page's own cab lights as area lamps (blender/transicion.py luces_interior): warm dome under the roof, cool glow at the dial
    def area(nombre, loc, mira, w, h, energia, color):
        ld = bpy.data.lights.new(nombre, "AREA")
        ld.shape, ld.size, ld.size_y, ld.energy, ld.color = "RECTANGLE", w, h, energia, color
        lo = bpy.data.objects.new(nombre, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector(mira) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return lo
    pan = [o for o in cab if o.name.startswith("cab:g63_pantalla")][0]
    cp = sum((pan.matrix_world @ Vector(c) for c in pan.bound_box), Vector()) / 8
    print("CABINA pantalla centro", tuple(round(x, 3) for x in cp), flush=True)
    # the dome is a point light as in the page (it lights the headliner above it as well as the seats below)
    ld = bpy.data.lights.new("luz_domo", "POINT")
    ld.energy, ld.color, ld.shadow_soft_size = float(os.environ.get("GT_DOMO", "3")), (1.0, 0.70, 0.42), 0.06
    domo = bpy.data.objects.new("luz_domo", ld)
    sc.collection.objects.link(domo)
    domo.location = (1.72, 0.2, 1.78)  # vivo.json domoZ
    area("luz_tablero", (cp.x, cp.y - 0.04, cp.z), (cp.x, cp.y - 1.0, cp.z + 0.25), 0.5, 0.12, float(os.environ.get("GT_TABLERO", "40")), (0.55, 0.75, 1.0))
    sc.world = bpy.data.worlds.new("noche")
    sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.010, 0.013, 0.020, 1)
    sc.render.engine = "CYCLES"
    sc.cycles.device = "GPU"
    sc.cycles.samples = SPP
    sc.cycles.use_denoising = False
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    sc.view_settings.view_transform = "Standard"
    dg = bpy.context.evaluated_depsgraph_get()

    # cameras that see the cabin: stops 1 and 3, the steps between, and the three first keys of the old rail
    a, b = cams["19-stop1-consola-h"], cams["19-stop3-fechas-h"]
    CAMS = [(Vector(a["pos"]), Vector(a["mira"])), (Vector(b["pos"]), Vector(b["mira"]))]
    CAMS += [(Vector(cams["19-r3-inside-b-h"]["pos"]), Vector(cams["19-r3-inside-b-h"]["mira"]))]
    CAMS += [(Vector(p), Vector(m)) for p, m in (((1.72, -0.75, 1.88), (1.72, 6, 1.45)), ((1.72, 0.45, 1.8), (1.72, 8, 1.55)), ((1.72, 1.55, 1.95), (1.72, 9, 1.3)))]
    CAMS += [(Vector(a["pos"]).lerp(Vector(b["pos"]), u), Vector(a["mira"]).lerp(Vector(b["mira"]), u)) for u in (0.25, 0.5, 0.75)]
    CAMS_CABINA = CAMS[:]
    CAMS += [(Vector(cams["19-r3-front-b-h"]["pos"]), Vector(cams["19-r3-front-b-h"]["mira"]))]

    def mundo(o):
        oe = o.evaluated_get(dg)
        me = oe.to_mesh()
        n = len(me.vertices)
        v = np.empty(n * 3, np.float32)
        me.vertices.foreach_get("co", v)
        nv = np.empty(n * 3, np.float32)
        me.vertices.foreach_get("normal", nv)
        me.calc_loop_triangles()
        lt = np.empty(len(me.loop_triangles) * 3, np.int32)
        me.loop_triangles.foreach_get("vertices", lt)
        M = np.array(oe.matrix_world)
        oe.to_mesh_clear()
        return v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3], nv.reshape(-1, 3) @ M[:3, :3].T, lt.reshape(-1, 3)

    def arbol(objs):
        V, T, off = [], [], 0
        for o in objs:
            p, _, t = mundo(o)
            V.append(p)
            T.append(t + off)
            off += len(p)
        return BVHTree.FromPolygons(np.concatenate(V).tolist(), np.concatenate(T).tolist(), epsilon=1e-5)

    def vistos(bvh, pos, nor, cameras=None):
        """Mask of world points seen (62 degree cone, wider than a portrait frame's corner, front-facing, unoccluded) from any camera."""
        ok = np.zeros(len(pos), bool)
        cos50 = math.cos(math.radians(62))
        for cp_, cm in (CAMS if cameras is None else cameras):
            eje = np.array(cm - cp_)
            eje /= np.linalg.norm(eje)
            d = pos - np.array(cp_)
            L = np.linalg.norm(d, axis=1)
            u = d / np.maximum(L, 1e-6)[:, None]
            cand = np.nonzero(~ok & (L > 0.05) & (u @ eje >= cos50) & (np.einsum("ij,ij->i", nor, u) <= 0.2))[0]
            for i in cand:
                if bvh.ray_cast(cp_, Vector(u[i]), float(L[i]) - 0.01)[0] is None:
                    ok[i] = True
        return ok

    def refinar(o):
        """Replaces o's mesh by `subdividir`'s refinement (a big flat face gets vertices to carry a gradient); the page does the same on load."""
        me = o.data
        n = len(me.vertices)
        pos = np.empty(n * 3, np.float32)
        me.vertices.foreach_get("co", pos)
        lv = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get("vertex_index", lv)
        cn = np.empty(len(me.loops) * 3, np.float32)
        me.corner_normals.foreach_get("vector", cn)
        nor = np.zeros((n, 3), np.float32)
        nor[lv] = cn.reshape(-1, 3)
        ca = me.color_attributes.get("Color")  # g63_carpaint has no vertex colours: its albedo is the material's
        col = np.zeros((n, 3), np.float32)
        if ca:
            c4 = np.empty(len(ca.data) * 4, np.float32)
            ca.data.foreach_get("color", c4)
            c4 = c4.reshape(-1, 4)[:, :3]
            if ca.domain == "POINT":
                col = c4
            else:
                col[lv] = c4
        me.calc_loop_triangles()
        tri = np.empty(len(me.loop_triangles) * 3, np.int32)
        me.loop_triangles.foreach_get("vertices", tri)
        p2, n2, c2, t2 = subdividir(pos.reshape(-1, 3), nor, col, tri.reshape(-1, 3), LARGO_HORNO)
        nuevo = bpy.data.meshes.new(me.name + "_fino")
        nuevo.from_pydata(p2.tolist(), [], t2.tolist())
        for m in me.materials:
            nuevo.materials.append(m)
        nuevo.normals_split_custom_set_from_vertices(n2.tolist())
        if ca:
            na = nuevo.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
            na.data.foreach_set("color", np.concatenate([c2, np.ones((len(c2), 1), np.float32)], axis=1).ravel())
        o.data = nuevo
        return n, len(p2)

    def preparar(o):
        me = o.data
        if "Horno" not in me.color_attributes:
            idx0 = me.color_attributes.render_color_index
            me.color_attributes.new("Horno", "FLOAT_COLOR", "POINT")
            me.color_attributes.render_color_index = idx0 if idx0 >= 0 else 0  # the albedo keeps coming from the glTF's own attribute
        me.color_attributes.active_color = me.color_attributes["Horno"]

    def hornear(objs, tipo):
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if tipo == "combinado":
            bpy.ops.object.bake(type="COMBINED", target="VERTEX_COLORS", pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "EMIT"}, use_clear=True)
        else:
            bpy.ops.object.bake(type="DIFFUSE", target="VERTEX_COLORS", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)

    def leer(o):
        n = len(o.data.vertices)
        b = np.empty(n * 4, np.float32)
        o.data.color_attributes["Horno"].data.foreach_get("color", b)
        return b.reshape(-1, 4)[:, :3]

    if os.environ.get("GT_EXTERIOR"):
        return exterior(locals())

    salida, resumen = {}, {}
    # ---- static cabin: Combined without gloss, the cast absent (its hands move; the page lights them in the second pass)
    blancos = [o for o in cab if o.type == "MESH" and re.match(r"cab:g63_(aluminio|carbono|carpaint|goma|pantalla|piel_blanca|piel_cafe|plastico)", o.name)]
    orig = {}
    for o in blancos:
        orig[o.name] = refinar(o)
        preparar(o)
    bvh = arbol([o for o in cab + ext if o.type == "MESH" and o.name.split(":")[1].startswith("g63_") and "vidrio" not in o.name])
    print("CABINA hornear estatico", [o.name for o in blancos], "spp", SPP, flush=True)
    hornear(blancos, "combinado")
    for o in blancos:
        pos, nor, _ = mundo(o)
        # Desktop keeps the rail-camera mask and its live-lit remainder. Phones used to fill every unseen
        # triangle with one mesh-wide mean, so their payload gets the full per-vertex bake to remove that edge.
        idx = np.nonzero(vistos(bvh, pos, nor, CAMS_CABINA))[0].astype(np.int32)
        todo = leer(o)
        telefono = todo
        if o.name.endswith(("g63_aluminio", "g63_plastico")):
            todo, _ = levantar_consola(pos, todo, np.array(cp, dtype=np.float32))
        rgb = todo[idx]
        k = "cabina/" + o.name.split(":")[1]
        salida[k + "/idx"], salida[k + "/rgb"], salida[k + "/total"], salida[k + "/w"] = idx, rgb.astype(np.float32), np.array([orig[o.name][0]]), np.array([len(pos)])
        kp = "cabina-telefono/" + o.name.split(":")[1]
        idxp = np.arange(len(pos), dtype=np.int32)
        salida[kp + "/idx"], salida[kp + "/rgb"], salida[kp + "/total"], salida[kp + "/w"] = idxp, telefono.astype(np.float32), np.array([orig[o.name][0]]), np.array([len(pos)])
        resumen[k] = {"tipo": "combinado", "vertices": len(pos), "vistos": int(len(idx)), "rgb_media": [round(float(x), 4) for x in rgb.mean(0)],
                      "rgb_p99": [round(float(x), 4) for x in np.percentile(rgb, 99, axis=0)]}
        resumen[kp] = {"tipo": "combinado-telefono", "vertices": len(pos), "vistos": int(len(idxp)),
                       "rgb_media": [round(float(x), 4) for x in todo.mean(0)], "rgb_p99": [round(float(x), 4) for x in np.percentile(todo, 99, axis=0)]}
        print("CABINA", k, resumen[k], flush=True)

    # ---- cast bodies: light only (Diffuse direct + indirect); the page multiplies it by the texture. Once for the
    # opening cut (parada-brazos, in the first download) and once for the whole cast (reparto, after the first frame)
    for archivo, tag in (("parada-brazos", "brazos"), ("reparto", "reparto")):
        rep = importar(archivo, tag)
        cuerpos = [o for o in rep if o.type == "MESH" and re.match(rf"{tag}:\w+_v5$", o.name)]
        for o in cuerpos:
            preparar(o)
        hornear(cuerpos, "luz")
        bvh2 = arbol([o for o in cab + ext if o.type == "MESH" and o.name.split(":")[1].startswith("g63_") and "vidrio" not in o.name] + cuerpos)
        for o in cuerpos:
            pos, nor, _ = mundo(o)
            n = len(pos)
            vg = {g.index: g.name for g in o.vertex_groups}
            peso = np.zeros(n, np.float32)
            es_brazo = np.zeros(n, bool)
            for v in o.data.vertices:
                for g in v.groups:
                    if g.weight > peso[v.index]:
                        nombre = vg.get(g.group, "")
                        peso[v.index] = g.weight
                        es_brazo[v.index] = any(x in nombre for x in BRAZO) and "Shoulder" not in nombre
            cand = np.arange(n)  # the whole body: the first frame carries only the arm cut, the full cast arrives after it
            m = vistos(bvh2, pos[cand], nor[cand])
            idx = cand[m].astype(np.int32)
            todo = leer(o)
            if os.environ.get("GT_DIAG"):  # light by height of the visible vertices of each rig
                z = pos[idx][:, 2]
                for z0 in np.arange(0.4, 2.2, 0.2):
                    sel = (z >= z0) & (z < z0 + 0.2)
                    print("DIAG", o.name, "z %.1f-%.1f" % (z0, z0 + 0.2), int(sel.sum()), np.round(todo[idx][sel].mean(0), 4).tolist() if sel.any() else None, flush=True)
            rgb = todo[idx]
            k = f"{tag}/" + o.name.split(":")[1]
            salida[k + "/idx"], salida[k + "/rgb"], salida[k + "/total"], salida[k + "/w"] = idx, rgb.astype(np.float32), np.array([n]), np.array([n])
            salida[k + "/resto"] = todo[::10].mean(0).astype(np.float32)  # what no camera sees: one flat factor in the page
            resumen[k] = {"tipo": "luz", "vertices": n, "brazo": int(es_brazo.sum()), "vistos": int(len(idx)),
                          "rgb_media": [round(float(x), 4) for x in rgb.mean(0)], "rgb_p99": [round(float(x), 4) for x in np.percentile(rgb, 99, axis=0)],
                          "resto_media": [round(float(x), 4) for x in todo[::10].mean(0)]}
            print("CABINA", k, resumen[k], flush=True)
        for o in rep:
            bpy.data.objects.remove(o)
    salida["largo"] = np.array([LARGO_HORNO])
    np.savez(os.path.join(OUT, "cabina-horno.npz"), **salida)
    json.dump({"spp": SPP, "meshes": resumen}, open(os.path.join(OUT, "cabina-horno.json"), "w"), indent=1)
    print("BAKE listo cabina", flush=True)


def exterior(k):
    """Exterior bake of the outside stops (ticket 40); `k` is cabina()'s local scope (importar, refinar, preparar, hornear, leer, mundo, arbol, vistos...)."""
    import json
    sc, O, cams, cab, ext = k["sc"], k["O"], k["cams"], k["cab"], k["ext"]
    mundo, arbol, vistos, refinar, preparar, hornear, leer = (k[n] for n in ("mundo", "arbol", "vistos", "refinar", "preparar", "hornear", "leer"))
    paradas = [int(x) for x in os.environ["GT_EXTERIOR"].split(",")]
    for o in list(O):  # the cabin's dome and dial lights stay out of the exterior's light
        if o.type == "LIGHT":
            bpy.data.objects.remove(o)
    if 2 in paradas or 3 in paradas:
        k["importar"]("parada-carga", "carga")
    carga = [o for o in O if o.name.startswith("carga:")]
    mallas = [o for o in ext + carga if o.type == "MESH"]
    cam = lambda n: (Vector(cams[n]["pos"]), Vector(cams[n]["mira"]))
    CAMS = []
    if 2 in paradas:
        CAMS += [cam("19-r3-front-b-h"), cam("19-r3-front-b-v")]
    if 3 in paradas:
        CAMS += [cam("19-stop2-techo-h"), cam("19-stop2-techo-v")]
    if 4 in paradas:  # the rear stop and the swept leg from the roof stop (vivoRuta.evaluar: smoothstep between the two poses)
        (rp, rm), (tp, tm) = cam("19-r3-rear-b-h"), cam("19-stop2-techo-h")
        for u in (0.0, 0.25, 0.5, 0.75, 1.0):
            t = u * u * (3 - 2 * u)
            CAMS.append((tp.lerp(rp, t), tm.lerp(rm, t)))
    zs = [mundo(o)[0][:, 2].min() for o in mallas if o.name.split(":")[1].startswith("g63_goma")]
    suelo_z = float(min(zs))
    print("EXT suelo z", round(suelo_z, 3), "camaras", len(CAMS), "paradas", paradas, flush=True)
    me = bpy.data.meshes.new("suelo_bake")
    me.from_pydata([(-40, -40, suelo_z), (40, -40, suelo_z), (40, 40, suelo_z), (-40, 40, suelo_z)], [], [(0, 1, 2, 3)])
    suelo = bpy.data.objects.new("suelo_bake", me)
    sc.collection.objects.link(suelo)
    ms = bpy.data.materials.new("asfalto")
    ms.use_nodes = True
    ms.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.05, 0.05, 0.055, 1)
    ms.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.9
    me.materials.append(ms)
    suelo.visible_camera = False

    def foco(nombre, tipo, loc, mira, energia, color, **kw):
        ld = bpy.data.lights.new(nombre, tipo)
        ld.energy, ld.color = energia, color
        for a, b in kw.items():
            setattr(ld, a, b)
        lo = bpy.data.objects.new(nombre, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        if mira is not None:
            lo.rotation_euler = (Vector(mira) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return lo
    E = lambda n, d: float(os.environ.get(n, d))
    cal = (1.0, 0.74, 0.44)
    # luz_poste: the road's sodium lamp (vivo.json / blender/mundo.py), brought to the rear's side of the truck; faros_atras: the headlights of a car close
    # behind (stop 4), low, warm and wide
    poste = foco("poste", "POINT", (3.95, -6.0, 8.75), None, E("GT_POSTE", "4000"), cal, shadow_soft_size=0.3)
    foco("faros_atras", "AREA", (1.2, -5.0, suelo_z + 0.55), (1.72, -2.0, suelo_z + 0.45), E("GT_FAROS", "250"), (1.0, 0.86, 0.62), shape="RECTANGLE", size=1.4, size_y=0.25)
    frios = [foco("luna", "SUN", (0, 0, 10), (0.3, 0.2, 0), E("GT_LUNA", "0.08"), (0.6, 0.7, 1.0), angle=0.1), poste]  # the page's pole lamps stay live on the glossy parts: their bounce is the headlights only
    fondo = sc.world.node_tree.nodes["Background"].inputs
    fondo[0].default_value = (0.020, 0.028, 0.050, 1)
    fondo[1].default_value = E("GT_MUNDO", "1.0")
    sc.world.light_settings.distance = E("GT_AO", "1.2")
    bvh = arbol([o for o in cab + ext + carga if o.type == "MESH" and "vidrio" not in o.name] + [suelo])
    MATE = re.compile(r"(?:ext:g63_(goma|plastico|rin_negro)|carga:(rueda\d|carga_red))")  # red pinza stays live; k3_* props stay live because `subdividir` carries no uv
    BRILLO = re.compile(r"ext:g63_(carpaint|cromo|aluminio|carbono)")
    mates = [o for o in mallas if MATE.match(o.name)]
    brillos = [o for o in mallas if BRILLO.match(o.name)]
    orig = {}
    for o in mates + brillos:
        orig[o.name] = refinar(o)
        preparar(o)
    salida, resumen = {}, {}

    def suavizar(v, tri, veces):
        """Averages each vertex with its mesh neighbours `veces` times: an AO or bounce value per vertex of a coarse face smears into fans and streaks around
        small details (a badge, a handle), a few passes of the neighbour mean remove them without changing the broad gradient."""
        a = np.concatenate([tri[:, 0], tri[:, 1], tri[:, 2], tri[:, 1], tri[:, 2], tri[:, 0]])
        b = np.concatenate([tri[:, 1], tri[:, 2], tri[:, 0], tri[:, 0], tri[:, 1], tri[:, 2]])
        grado = np.maximum(np.bincount(a, minlength=len(v)), 1)[:, None]
        for _ in range(veces):
            suma = np.zeros_like(v)
            np.add.at(suma, a, v[b])
            v = 0.5 * v + 0.5 * suma / grado
        return v

    def guardar(prefijo, o, escalar=False, suave=0):
        pos, nor, tri = mundo(o)
        idx = np.nonzero(vistos(bvh, pos, nor, CAMS))[0].astype(np.int32)
        if o.name == "carga:carga_red_alien":  # the page lights a triangle with an unbaked vertex live: on the straps, a bright patch with hard edges
            idx = np.arange(len(pos), dtype=np.int32)
        todo = leer(o)
        if suave:
            todo = suavizar(todo, tri, suave)
        rgb = todo[idx]
        if escalar:
            rgb = np.repeat(rgb[:, :1], 3, axis=1)
        kk = prefijo + "/" + o.name.split(":", 1)[1]
        salida[kk + "/idx"], salida[kk + "/rgb"], salida[kk + "/total"], salida[kk + "/w"] = idx, rgb.astype(np.float32), np.array([orig[o.name][0]]), np.array([len(pos)])
        resumen[kk] = {"vertices": len(pos), "vistos": int(len(idx)), "rgb_media": [round(float(x), 4) for x in rgb.mean(0)] if len(idx) else None}
        print("EXT", kk, resumen[kk], flush=True)
    print("EXT hornear mate", [o.name for o in mates], "spp", SPP, flush=True)
    hornear(mates, "combinado")
    for o in mates:
        guardar("ext", o)
    print("EXT hornear oclusion", [o.name for o in brillos], flush=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in brillos:
        o.select_set(True)
    bpy.context.view_layer.objects.active = brillos[0]
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS", use_clear=True)
    for o in brillos:
        guardar("oclu", o, escalar=True, suave=int(E("GT_SUAVE", "4")))
    print("EXT hornear calido", flush=True)
    for l in frios:
        l.hide_render = True
    fondo[1].default_value = 0.0
    hornear(brillos, "luz")
    for o in brillos:
        guardar("warm", o, suave=int(E("GT_SUAVE", "4")))
    salida["largo"] = np.array([LARGO_HORNO])
    np.savez(os.path.join(OUT, "exterior-horno.npz"), **salida)
    json.dump({"spp": SPP, "paradas": paradas, "meshes": resumen}, open(os.path.join(OUT, "exterior-horno.json"), "w"), indent=1)
    print("BAKE listo exterior", flush=True)


if MODOS == ["cabina"]:
    cabina()
    sys.exit(0)
sc = bpy.context.scene
sc.frame_set(0)
bpy.context.view_layer.update()
O = bpy.data.objects
P = 192.0
Y0, Y1 = -16.0, P  # rendered span; the post step cross-fades [176, 192] with [-16, 0]

SUELO = ("w_carretera", "w_borde", "w_carril", "w_op_", "w_grava", "w_acot", "w_terreno", "w_boton", "w_pasto+", "w_pasto-")
ARBOLES = ("w_copa", "w_arbusto")

sc.render.engine = "CYCLES"
sc.cycles.device = "GPU"
sc.cycles.samples = SPP
sc.cycles.use_denoising = True
sc.render.film_transparent = False
sc.render.use_motion_blur = False
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "OPTIX"

# the pole lamps: luz_poste lives in the instanced collection w_farola (pole, arm, lamp, light; blender/mundo.py farolas()),
# instanced every 64 m under mundo, so keeping the instancers renders one light per post and the light repeats with the
# period. Their pole and arm stay out of the camera (they would print on the top-down tile) but still cast shadows.
for o in bpy.data.collections["w_farola"].all_objects:
    if o.type != "LIGHT":
        o.visible_camera = False
FAROLAS = [o for o in O if o.name.startswith("w_farola_") and o.name[9:].lstrip("-").isdigit()]  # not the x1..x3 sign lamps (one-off)
copias = [O["luz_poste"]]
print("BAKE farolas", len(FAROLAS), "luz_poste en", [c.name for c in O["luz_poste"].users_collection], flush=True)


def solo(prefijos, luces):
    """Render only meshes whose name starts with one of `prefijos` (and their instancers), plus the lights in `luces`."""
    for o in O:
        if o.type == "LIGHT":
            o.hide_render = o not in luces
        elif o.type in ("MESH", "CURVE", "FONT", "EMPTY", "CURVES", "POINTCLOUD"):
            o.hide_render = not (o.name.startswith(prefijos) or (o in FAROLAS and luces is not FAROS))


def camara(centro, mira_dir, escala, w, h):
    cd = bpy.data.cameras.new("bake")
    cd.type, cd.ortho_scale, cd.clip_start, cd.clip_end = "ORTHO", escala, 0.1, 2000
    co = bpy.data.objects.new("bake", cd)
    sc.collection.objects.link(co)
    co.location = centro
    co.rotation_euler = Vector(mira_dir).to_track_quat("-Z", "Y").to_euler()  # local Y (image up) toward world Z; straight down it keeps world Y up
    sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    return co


def render(nombre):
    sc.render.filepath = os.path.join(OUT, nombre)
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if sc.render.film_transparent else "RGB"
    sc.render.image_settings.color_depth = "8"
    bpy.ops.render.render(write_still=True)
    print("BAKE escrito", nombre, sc.render.resolution_x, sc.render.resolution_y, flush=True)


luna = [o for o in O if o.type == "LIGHT" and o.name == "luna"]
FAROS = [o for o in O if o.type == "LIGHT" and o.name.startswith("faro_")]
mira_abajo = (0, 0, -1)
if "suelo" in MODOS:
    solo(SUELO, luna + copias)
    x0, x1 = -17.6, 11.6
    h = 4096
    w = round(h * (x1 - x0) / (Y1 - Y0) / 8) * 8
    x1 = x0 + (Y1 - Y0) * w / h
    camara(((x0 + x1) / 2, (Y0 + Y1) / 2, 60), mira_abajo, Y1 - Y0, w, h)
    print("BAKE suelo x", x0, round(x1, 3), "y", Y0, Y1, flush=True)
    render("suelo.png")
if "ancho" in MODOS:
    solo(SUELO, luna + copias)
    camara((-10, (Y0 + Y1) / 2, 60), mira_abajo, Y1 - Y0, 576, 1000)
    print("BAKE ancho x", -10 - (Y1 - Y0) * 576 / 1000 / 2, -10 + (Y1 - Y0) * 576 / 1000 / 2, "y", Y0, Y1, flush=True)
    render("ancho.png")
if "arboles" in MODOS:
    solo(ARBOLES, luna + copias)
    sc.render.film_transparent = True
    for lado, sx in (("der", 1), ("izq", -1)):
        zc, alto = 14.0, 32.0  # z -2..30
        w = 2048
        hpx = round(w * alto / (Y1 - Y0) / 8) * 8
        camara((0, (Y0 + Y1) / 2, zc), (sx, 0, 0), Y1 - Y0, w, hpx)
        print("BAKE arboles", lado, "z", zc - (Y1 - Y0) * hpx / w / 2, zc + (Y1 - Y0) * hpx / w / 2, flush=True)
        render(f"arboles_{lado}.png")
    sc.render.film_transparent = False
if "faros" in MODOS:
    faros = FAROS
    me = bpy.data.meshes.new("bake_suelo")
    me.from_pydata([(-40, -20, 0), (40, -20, 0), (40, 80, 0), (-40, 80, 0)], [], [(0, 1, 2, 3)])
    pl = bpy.data.objects.new("bake_suelo", me)
    sc.collection.objects.link(pl)
    m = bpy.data.materials.new("bake_blanco")
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (1, 1, 1, 1)
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1.0
    me.materials.append(m)
    solo(("bake_suelo",), faros)
    # the truck stays in the light paths but not in the camera: its body shadows the pool, its emissive parts (underglow, tail
    # lamps) light the ground under it. The pool is fixed to the truck in the page, so these shadows are right there too.
    for o in O["camion"].children_recursive:
        if o.type in ("MESH", "CURVE", "FONT"):
            o.hide_render, o.visible_camera = False, False
    wl = sc.world.node_tree.nodes["Background"].inputs[1]
    fuerza = wl.default_value
    wl.default_value = 0.0
    vt = sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure
    sc.view_settings.view_transform, sc.view_settings.look = "Standard", "None"
    sc.view_settings.exposure = float(os.environ.get("FAROS_EV", "-4"))
    camara((2.0, 16.0, 60), mira_abajo, 56.0, 384, 1024)
    print("BAKE faros x -8.5..12.5 y -12..44, Standard, EV", sc.view_settings.exposure, [(o.name, [round(v, 2) for v in o.matrix_world.translation]) for o in faros], flush=True)
    render("faros.png")
    wl.default_value = fuerza
    sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = vt
print("BAKE listo", flush=True)
