"""Layout stills of the site's stops (ticket 19 step 2): the live GLBs in public/vivo/ imported into an empty scene, the cast held at
frame 0 (the page's ?f=0 pose), the screen truck hidden, one Workbench render per camera in cameras.json. Geometry and framing only:
Workbench has no night lighting; the look reference is the page itself (/escena/?f=0&sinpantalla&parada=N).

  ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b --factory-startup --python-exit-code 1 --python blender/estaciones_stills.py \
    -- <out dir (Windows)> <cameras.json (Windows)> [only=<still>,<still>] [info=1] [calibrar=1]

cameras.json: {"stills": {"<file stem>": {"pos": [x,y,z], "mira": [x,y,z], "lens": mm, "res": [w,h], "overlay"?: {...}}}}.
pos / mira are in vivo.json's axes (Blender: x right, +Y forward, z up; the lane is x 1.72) and lens in the page's convention:
  landscape  horizontal half-angle = atan(18 / lens)                      (36 mm film width, as vivoRuta.fovVertical)
  portrait   horizontal half-angle = 0.75 * atan(18 / lens)               (vivoSecciones.ts, the cam.fov line)
so the Blender camera is sensor_fit HORIZONTAL with sensor_width 36 (landscape) or 2 * lens * tan(0.75 * atan(18 / lens)) (portrait).
The script writes the computed sensor_width and fov_h back into cameras.json.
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
# the page draws the cab windows at 15 % opacity; Workbench would draw them opaque grey over the road
for o in O:
    if o.name.split(".")[0] in ("g63_vidrio", "g63_vidrio_cola"):
        o.hide_render = o.hide_viewport = True

sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light, sc.display.shading.color_type, sc.display.shading.show_cavity = "STUDIO", "TEXTURE", False
sc.display.shading.show_shadows = False
sc.render.film_transparent = False
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGB"
sc.world = bpy.data.worlds.new("noche")
sc.world.color = (0.03, 0.04, 0.06)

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
