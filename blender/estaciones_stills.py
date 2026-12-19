"""Night fallback stills for the four stops: import the live GLBs in public/vivo/, hold the cast at frame 0 (the page's ?f=0 pose),
hide the retired screen truck, add the page's night lighting and render the selected cameras from cameras.json with Cycles.

  ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b --factory-startup --python-exit-code 1 --python blender/estaciones_stills.py \
    -- <out dir (Windows)> <cameras.json (Windows)> [only=<still>,<still>] [samples=32] [info=1] [calibrar=1]

cameras.json: {"stills": {"<file stem>": {"pos": [x,y,z], "mira": [x,y,z], "lens": mm, "res": [w,h], "overlay"?: {...}}}}.
pos / mira are in vivo.json's axes (Blender: x right, +Y forward, z up; the lane is x 1.72) and lens in the page's convention:
  landscape  horizontal half-angle = atan(18 / lens)                      (36 mm film width, as vivoRuta.fovVertical)
  portrait   horizontal half-angle = 0.75 * atan(18 / lens)               (vivoSecciones.ts, the cam.fov line)
so the Blender camera is sensor_fit HORIZONTAL with sensor_width 36 (landscape) or 2 * lens * tan(0.75 * atan(18 / lens)) (portrait).
The script writes the computed sensor_width and fov_h back into cameras.json. The rear B still includes the Veracruz booking plate
used by the live scene.
`calibrar=1` renders the page's opening rail key (pos 1.72,-0.75,1.88) at 1440x900 and prints where the web_pantalla box centre lands in
pixels: the page puts it at 624.2, 683.5 (scripts' calibration run of 2026-12-17).
"""
import bpy, json, math, os, sys
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

ARG = sys.argv[sys.argv.index("--") + 1:]
OUT, CAMJ = ARG[0], ARG[1]
KV = dict(t.split("=", 1) for t in ARG[2:])
VIVO = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "vivo")

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
O = bpy.data.objects
for f in ("escena", "camion_extras", "reparto", "mundo"):
    bpy.ops.import_scene.gltf(filepath=os.path.join(VIVO, f + ".glb"))

# the page's ?f=0: every cast clip at its first frame. The importer leaves the clips on muted NLA tracks, so give each rig its action
for o in O:
    ad = o.animation_data
    if not ad:
        continue
    for tr in ad.nla_tracks:
        tr.mute = False
    if ad.nla_tracks and ad.nla_tracks[0].strips:
        ad.action = ad.nla_tracks[0].strips[0].action
sc.frame_set(0)

# the screen truck is parked 40 m away by the page and dropped by the owner (2026-12-17): never in a still
for o in O:
    if o.name.split(".")[0] == "pantalla_camion" or (o.parent and o.parent.name.split(".")[0] == "pantalla_camion"):
        o.hide_render = o.hide_viewport = True
# The page draws the cab windows at 15 % opacity. Cycles renders their actual material instead of Workbench's opaque grey.
for m in bpy.data.materials:
    if m.name.split(".")[0] in ("g63_vidrio", "g63_vidrio_cola") and m.use_nodes:
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf and "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = 0.15

# Round 3 only: the imported glass uses vertex-colour links, so replace those links for a visible tint.
if KV.get("tint"):
    for m in bpy.data.materials:
        if m.name.split(".")[0] == "web_vidrio" and m.use_nodes:
            bsdf = m.node_tree.nodes.get("Principled BSDF")
            for socket in (bsdf.inputs["Alpha"], bsdf.inputs["Base Color"]):
                for link in list(socket.links):
                    m.node_tree.links.remove(link)
            bsdf.inputs["Alpha"].default_value = float(KV["tint"])
            bsdf.inputs["Base Color"].default_value = (0.015, 0.02, 0.025, 1)

sc.render.engine = "CYCLES"
sc.cycles.samples = int(KV.get("samples", 32))
sc.cycles.use_denoising = True
sc.render.film_transparent = False
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGB"
sc.view_settings.view_transform = "AgX"
sc.view_settings.exposure = 0
sc.view_settings.gamma = 1
sc.render.resolution_percentage = 100

world = bpy.data.worlds.new("noche")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.008, 0.012, 0.022, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1
sc.world = world


def apuntar(o, mira):
    o.rotation_euler = (Vector(mira) - o.location).to_track_quat("-Z", "Y").to_euler()


def crear_luz(nombre, tipo, pos, mira, energia, color, tam=0):
    ld = bpy.data.lights.new(nombre, tipo)
    ld.energy, ld.color = energia, color
    if tipo == "POINT":
        ld.shadow_soft_size = tam
    elif tipo == "AREA":
        ld.shape, ld.size = "DISK", tam
    elif tipo == "SPOT":
        ld.spot_size, ld.spot_blend = tam, 0.55
    o = bpy.data.objects.new(nombre, ld)
    sc.collection.objects.link(o)
    o.location = pos
    apuntar(o, mira)
    return o


# A cool, low night fill keeps the exterior readable; the dome, screen and headlamps use the live scene's positions.
crear_luz("relleno_lunar", "AREA", (1.72, -1.0, 5.4), (1.72, 0.0, 0.8), 90, (0.20, 0.29, 0.48), 5.0)
crear_luz("luz_domo", "POINT", (1.72, 0.2, 1.78), (1.72, 0.2, 0.8), 3, (1.0, 0.70, 0.42), 0.06)

# The dashboard spill and its location match vivo_bake.py's Cycles pass.
pantallas = [o for o in O if o.type == "MESH" and any(s.material and s.material.name.startswith("web_pantalla") for s in o.material_slots)]
if pantallas:
    puntos = [o.matrix_world @ Vector(c) for o in pantallas for c in o.bound_box]
    centro = sum(puntos, Vector()) / len(puntos)
    crear_luz("luz_tablero", "AREA", (centro.x, centro.y - 0.04, centro.z), (centro.x, centro.y - 1.0, centro.z + 0.25), 40, (0.55, 0.75, 1.0), 0.5)

vivo = json.load(open(os.path.join(VIVO, "vivo.json"), encoding="utf8"))
for i, faro in enumerate(vivo["faros"]):
    crear_luz(f"faro_{i}", "SPOT", faro["pos"], faro["mira"], 250, (1.0, 0.84, 0.62), 0.65)


def placa_veracruz():
    """Add the live scene's 0.58 x 0.29 m emissive Veracruz plate to the bumper for still renders."""
    imagen = bpy.data.images.load(os.path.join(VIVO, "placa-veracruz.webp"), check_existing=True)
    mat = bpy.data.materials.new("placa_veracruz_still")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = imagen
    emite = nt.nodes.new("ShaderNodeEmission")
    transparente = nt.nodes.new("ShaderNodeBsdfTransparent")
    mezcla = nt.nodes.new("ShaderNodeMixShader")
    salida = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tex.outputs["Color"], emite.inputs["Color"])
    nt.links.new(tex.outputs["Alpha"], mezcla.inputs[0])
    nt.links.new(transparente.outputs[0], mezcla.inputs[1])
    nt.links.new(emite.outputs[0], mezcla.inputs[2])
    nt.links.new(mezcla.outputs[0], salida.inputs["Surface"])

    mesh = bpy.data.meshes.new("placa_veracruz_mesh")
    mesh.from_pydata(
        [(1.43, -2.01, 0.555), (2.01, -2.01, 0.555), (2.01, -2.01, 0.845), (1.43, -2.01, 0.845)],
        [], [(0, 1, 2, 3)],
    )
    uv = mesh.uv_layers.new(name="UVMap")
    for loop, coord in zip(mesh.polygons[0].loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[loop].uv = coord
    mesh.materials.append(mat)
    ob = bpy.data.objects.new("placa_veracruz", mesh)
    sc.collection.objects.link(ob)


placa_veracruz()

if KV.get("info"):
    for o in O:
        if o.type == "ARMATURE":
            print("ARM", o.name, "action", o.animation_data.action.name if o.animation_data and o.animation_data.action else None)
    for pref in ("camion", "vest_", "k3_", "carga_red", "rack_", "g63_", "w_carretera", "asiento_", "mundo"):
        for o in O:
            if o.name.startswith(pref) and o.parent is None or (o.name.startswith(pref) and o.type == "MESH"):
                bb = [o.matrix_world @ Vector(c) for c in o.bound_box] if o.type == "MESH" else [o.matrix_world.translation]
                lo = [round(min(v[i] for v in bb), 3) for i in range(3)]
                hi = [round(max(v[i] for v in bb), 3) for i in range(3)]
                print("OBJ", o.name, o.type, "parent", o.parent.name if o.parent else None, lo, hi)
    sys.exit(0)


def landmark(material):
    """Pixel position of the bbox centre of every mesh that carries `material`, for the active camera."""
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in O:
        if o.type == "MESH" and any(s.material and s.material.name.startswith(material) for s in o.material_slots):
            for c in o.bound_box:
                w = o.matrix_world @ Vector(c)
                lo = Vector(min(a, b) for a, b in zip(lo, w))
                hi = Vector(max(a, b) for a, b in zip(hi, w))
    c = (lo + hi) / 2
    v = world_to_camera_view(sc, sc.camera, c)
    return [round(v.x * sc.render.resolution_x, 1), round((1 - v.y) * sc.render.resolution_y, 1)]


def camara(pos, mira, lens, res):
    w, h = res
    cd = bpy.data.cameras.new("cam")
    cd.lens, cd.clip_start, cd.clip_end, cd.sensor_fit = lens, 0.02, 3000, "HORIZONTAL"
    cd.sensor_width = 36 if w >= h else 2 * lens * math.tan(0.75 * math.atan(18 / lens))
    c = bpy.data.objects.new("cam", cd)
    sc.collection.objects.link(c)
    p, m = Vector(pos), Vector(mira)
    c.location = p
    c.rotation_euler = (m - p).to_track_quat("-Z", "Y").to_euler()  # three.js lookAt with up = +Z (Blender)
    sc.camera = c
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    return cd, c


if KV.get("calibrar"):
    camara([1.72, -0.75, 1.88], [1.72, 6, 1.45], 20, [1440, 900])
    sc.render.filepath = os.path.join(OUT, "calibra-blender.png")
    bpy.ops.render.render(write_still=True)
    print("CALIBRA web_pantalla px", landmark("web_pantalla"), "web_luz_drl px", landmark("web_luz_drl"), "u_placa_vz px", landmark("u_placa_vz"))
    sys.exit(0)

datos = json.load(open(CAMJ, encoding="utf8"))
solo = set(KV["only"].split(",")) if KV.get("only") else None
ESC = float(KV.get("escala", 1))  # escala=0.5: half-size drafts; cameras.json is only rewritten at escala=1
duplicados = []


def duplicar(spec):
    """A copy of the placa meshes (materials u_placa_*): spec {loc: [x,y,z] where its centre goes, escala, giro_z in degrees}."""
    from mathutils import Matrix
    fuentes = [o for o in O if o.type == "MESH" and any(sl.material and sl.material.name.startswith("u_placa_") for sl in o.material_slots)]
    bb = [o.matrix_world @ Vector(c) for o in fuentes for c in o.bound_box]
    ctr = sum(bb, Vector()) / len(bb)
    M = Matrix.Translation(spec["loc"]) @ Matrix.Rotation(math.radians(spec.get("giro_z", 0)), 4, "Z") @ Matrix.Scale(spec.get("escala", 1), 4) @ Matrix.Translation(-ctr)
    for o in fuentes:
        n = o.copy()
        n.data = o.data.copy()
        sc.collection.objects.link(n)
        w = o.matrix_world.copy()
        n.parent = None
        n.matrix_world = M @ w
        duplicados.append(n)


for nombre, d in datos["stills"].items():
    if solo and nombre not in solo:
        continue
    for n in duplicados:
        O.remove(n, do_unlink=True)
    duplicados.clear()
    if d.get("placa_tablero"):
        duplicar(d["placa_tablero"])
    res = [round(v * ESC) for v in d["res"]]
    cd, c = camara(d["pos"], d["mira"], d["lens"], res)
    d["sensor_width_mm"] = round(cd.sensor_width, 3)
    d["fov_h_deg"] = round(math.degrees(2 * math.atan(cd.sensor_width / 2 / d["lens"])), 2)
    d["rot_euler_deg"] = [round(math.degrees(a), 2) for a in c.rotation_euler]
    sc.render.filepath = os.path.join(OUT, nombre + ".png")
    bpy.ops.render.render(write_still=True)
    print("STILL", nombre, res, flush=True)
if ESC == 1:
    json.dump(datos, open(CAMJ, "w", encoding="utf8"), indent=1, ensure_ascii=False)
