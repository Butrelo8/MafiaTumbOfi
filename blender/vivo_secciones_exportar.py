"""Live sections spike, step 2: from step 1's vivo-montado.blend to the page's files (public/vivo/, git-ignored: the Tripo cast is
licensed; the preview may serve it, buggyship 2026-11-18 12:40).

  GPU=0 /mnt/e/Blender/blender.exe -b --python-exit-code 1 "$(wslpath -w tmp/vivo/vivo-montado.blend)" \
    --python "$(wslpath -w blender/vivo_secciones_exportar.py)" -- <out_dir (Windows)> <vivo-montado.json (Windows)> \
    [truck_tris=150000] [fig_tris=40000] [tex=1024]

Since 2026-11-19 the live recipe builds step 1 with CABINA_TRIPO=1 (the Tripo seats and console) and runs this step with
VIVO_POSE=<blender/vivo_reparto_volcar.py's dump of the owner's colocar-reparto-v3.blend> (WSLENV=VIVO_POSE): the cast at his
placement, held static. Without it the cast keeps the stand-ins' clips.

Dressing (one live scene carries one set; the stills differ per stop): every stop's common set plus scene 6's truck picks and
scene 1's cab picks (pennant, strawberry); the screen truck as built for scene 3, moved per stop by the page.
Writes escena.glb (truck, dressing, cast with one baked idle clip each, screen truck), mundo.glb (the whole road3 world, the
page moves it and wraps it every period) and vivo.json (stop cameras, boxes, lanes, lamps).
"""
import bpy, json, os, sys
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1:]
OUT, JS = argv[0], argv[1]
TRUCK = int(argv[2]) if len(argv) > 2 else 150000
FIG = int(argv[3]) if len(argv) > 3 else 150000  # 40 k until 2026-11-19: faceted faces live (owner 1.webp; cricketship: as many as the faces need)
TEX = int(argv[4]) if len(argv) > 4 else 1024
NFR = 240  # one world period (192 m at 0.8 m/frame) = the stand-ins' NLA (80 f) x 3; the cast's clip window
d = json.load(open(JS, encoding="utf8"))
sc = bpy.context.scene
O = bpy.data.objects
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------- dressing
g = d["grupos"]
comun = set.intersection(*(set(v) for v in g.values()))
quiero = set(g["montaje-esc6"]) | {n for n in g["montaje-esc1"] if n.split(".")[0] in ("pp_banderin", "pp_fresa")}
for n in quiero | comun:
    O[n].hide_render = O[n].hide_viewport = False  # viewport-hidden objects are skipped by visible() and keep stale matrices
# the bed keeps only the cases, the donut and the alien (montaje.QUITAR_CAJA, owner 2026-11-19 00:24): the unhide above brought
# the removed load back, and the console water bottle (k5_bebida_agua) left caja5 but older dumps still carry it
QUITAR = {"k3_amp", "k3_bocina", "k3_cables", "k3_cerveza", "k3_cobijas", "k3_hielera", "k4_red", "inst_bajo_sexto",
          "inst_requinto", "inst_tololoche", "k3_correa_alien", "k5_bebida_agua"}
for o in [o for o in O if o.name.split(".")[0] in QUITAR]:
    for c in [o, *o.children_recursive]:
        c.hide_render = c.hide_viewport = True
# scene 6's satin rosettes on both outside mirrors (props_placement.monos, P7): live they read as a ridged ball on a stick, and
# they are no G63 part (owner 2026-11-19, 49.png)
for o in [o for o in O if o.type == "MESH" and any(m and m.name.startswith("pp_satin") for m in o.data.materials)]:
    o.hide_render = o.hide_viewport = True
# the lamps the owner turned off in his .blend (blender/luces_leer.py -> props/luces.json; docs/luces-dueno.md)
_LUCES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "props", "luces.json")
_fuera = set(json.load(open(_LUCES, encoding="utf8"))["fuera"]) if os.path.exists(_LUCES) else set()
for o in [o for o in O if o.name.split(".")[0] in _fuera]:
    o.hide_render = o.hide_viewport = True
print("VIVO luces fuera", sorted(_fuera), flush=True)


# the screen truck as built for scene 3: its cab (p3_*) plus the box, LED panels, frames and lettering that pantalla_3d.py
# builds as loose objects (parent=False). They are render-hidden outside scene 3, so take every scene-3-only object in its
# footprint (montar.log: PANTALLA3D x -2.28, box y -1.82..3.44, cab ahead; the G-wagon starts at x 0.63) and hang them
# from one empty the page can move per stop (first run: none of it reached escena.glb)
cand = [O[n] for n in set(g["montaje-esc3"]) - comun - quiero if O[n].type in ("MESH", "CURVE", "FONT", "EMPTY")]
for o in cand:
    o.hide_viewport = False  # hidden in the viewport, their matrices and bounds are stale (all at the origin)
bpy.context.view_layer.update()
_dg = bpy.context.evaluated_depsgraph_get()


def centro(o):
    e = o.evaluated_get(_dg)
    if o.type == "EMPTY":
        return e.matrix_world.translation
    return sum((e.matrix_world @ Vector(c) for c in e.bound_box), Vector()) / 8


pantalla = [o for o in cand if -4.0 < centro(o).x < -0.9 and -3.0 < centro(o).y < 11.0]
pantalla = list({o for p in pantalla for o in [p, *p.children_recursive]})
for o in pantalla:
    o.hide_render = o.hide_viewport = False
    o.hide_set(False)
raiz_p = bpy.data.objects.new("pantalla_camion", None)
sc.collection.objects.link(raiz_p)
raiz_p.location = (-2.28, 0.81, 0.0)
bpy.context.view_layer.update()
for o in pantalla:
    if o.parent not in pantalla:
        mw = o.matrix_world.copy()
        o.parent = raiz_p
        o.matrix_world = mw
pantalla.append(raiz_p)
print("VIVO vestuario", len(quiero | comun), "objetos; pantalla", len(pantalla), sorted(o.name for o in pantalla)[:40], flush=True)

mundo = O["mundo"]
del_mundo = set(mundo.children_recursive)
FIGS = [O[q + "_v5"] for q in ("manager", "hector", "alejandro", "diego")]
RIGS = [O[q + "_v5_rig"] for q in ("manager", "hector", "alejandro", "diego")]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vivo_gorra  # Héctor's Dodgers-D cap and its decals (owner 2026-11-20); before `escena` is listed so the decals ship
vivo_gorra.poner(O)


def visible(o):
    return not o.hide_render and o.visible_get() and o.type in ("MESH", "ARMATURE", "EMPTY", "CURVE", "FONT")


escena = [o for o in O if visible(o) and o not in del_mundo and o is not mundo and o.name != "cerros" and o not in pantalla]
dg = bpy.context.evaluated_depsgraph_get()


def tris(o):
    e = o.evaluated_get(dg)
    me = e.to_mesh()
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    e.to_mesh_clear()
    return n


# ---------------------------------------------------------------- the cast: bake one idle clip per rig, then decimate the skin
def asentar_reparto(rigs, padre):
    """Hang each cast rig straight from `padre` (the truck), keeping its frame-0 world matrix, with an identity parent inverse.
    Call it before baking a cast for glTF (any lane's cast export can). Why: the v5 rigs hung from the old stand-in rigs (Diego
    from mx < diego_raiz, outside the truck) with a non-identity matrix_parent_inverse; the baked object keys and the glTF
    node then carried the old parent-relative transform, and live the heads sat 0.06-0.22 m low (Diego 0.9 m, out of his
    seat). vivo-optimizar.mjs zeroed the rigs' translation to hide it."""
    sc.frame_set(0)
    bpy.context.view_layer.update()
    for r in rigs:
        mw = r.matrix_world.copy()
        r.parent = padre
        r.matrix_parent_inverse = Matrix.Identity(4)
        r.matrix_world = mw
    bpy.context.view_layer.update()
    for r in rigs:
        top = next(b for b in r.pose.bones if "HeadTop" in b.name)
        print("VIVO reparto", r.name, "cuelga de", padre.name, "cabeza", [round(v, 3) for v in r.matrix_world @ top.head], flush=True)


asentar_reparto(RIGS, O["camion"])


def poner_pose(js):
    """The owner's placement (blender/vivo_reparto_volcar.py's dump of colocar-reparto-v3.blend): each rig at his world matrix with his
    evaluated pose, held static (saltyship 2026-11-19 02:25: no idle clips until gate 3), Héctor's bottle where his hand holds it and
    the Tripo console as he moved it. The drivers (stand-in constraints, Diego's sip clip) are cut."""
    p = json.load(open(js, encoding="utf8"))
    T = O["camion"].matrix_world @ Matrix(p["camion"]).inverted()  # his file's truck to this one's
    for q, r in p["rigs"].items():
        rig = O[q + "_v5_rig"]
        if any("ForeArmTw" in k for k in r["huesos"]):  # his file has the wrist twist bones (cast_giro.py): the export's rig gets the same ones
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
            import cast_giro
            cast_giro.agregar_giro(rig, O[q + "_v5"])
        rig.animation_data_clear()
        for c in list(rig.constraints):
            rig.constraints.remove(c)
        for b in rig.pose.bones:
            for c in list(b.constraints):
                b.constraints.remove(c)
            b.location, b.rotation_quaternion, b.rotation_euler, b.scale = (0, 0, 0), (1, 0, 0, 0), (0, 0, 0), (1, 1, 1)
        rig.matrix_world = T @ Matrix(r["mundo"])
        bpy.context.view_layer.update()
        for b in sorted(rig.pose.bones, key=lambda b: len(b.parent_recursive)):  # parents first
            b.matrix = Matrix(r["huesos"][b.name])
            bpy.context.view_layer.update()
        err = max((Matrix(r["huesos"][b.name]).translation - b.matrix.translation).length for b in rig.pose.bones)
        top = next(b for b in rig.pose.bones if "HeadTop" in b.name)
        print("VIVO pose", q, "cabeza", [round(v, 4) for v in rig.matrix_world @ top.head], "dueño", r["cabeza"],
              "error hueso max %.5f m" % err, flush=True)
    # the bottle: every copy of the k5_bebida_mano tree takes the copy his viewport shows (the others' matrices are stale)
    vis = [n for n, o in p["objetos"].items() if n.split(".")[0] == "k5_bebida_mano" and o["visible"]]
    mb = T @ Matrix(p["objetos"][vis[0]]["mundo"])
    copias = [o for o in O if o.name.split(".")[0] == "k5_bebida_mano"]
    for o in copias:
        o.parent = None
        o.matrix_world = mb
    for o in [o for o in copias if not o.hide_render][1:]:  # one bottle, not stacked copies
        for c in [o, *o.children_recursive]:
            c.hide_render = True
    con = O.get("tripo_consola")
    if con and "tripo_consola" in p["objetos"]:  # a dump from the new G63's placement file has no Tripo console (the car has its own)
        con.matrix_world = T @ Matrix(p["objetos"]["tripo_consola"]["mundo"])
    print("VIVO pose botella de", vis[0], "consola", bool(con), flush=True)
    bpy.context.view_layer.update()


POSE = os.environ.get("VIVO_POSE")
if POSE:
    poner_pose(POSE)
    NFR = 2  # a static pose: a two-frame clip keeps the page's one-mixer-per-rig path
    # the montado cut the old stack around the console at its build position; the owner's matrix moves it 0.3 m forward and
    # 20 deg nose-up, into the centre stack under the dash screen (1,266 old faces inside it, 545 through it): cut again here
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import cabina_tripo
    cabina_tripo.borrar_viejos(O["camion"], [O[n] for n in ("tripo_asiento_izq", "tripo_asiento_der", "tripo_consola") if n in O])
sc.frame_start, sc.frame_end = 0, NFR
for rig in RIGS:
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.select_all(action="SELECT")
    bpy.ops.nla.bake(frame_start=0, frame_end=NFR, step=2, only_selected=True, visual_keying=True, clear_constraints=True,
                     clear_parents=False, use_current_action=False, bake_types={"POSE", "OBJECT"})
    bpy.ops.object.mode_set(mode="OBJECT")
    act = rig.animation_data.action
    act.name = rig.name.replace("_v5_rig", "")
    sc.frame_set(0); p0 = [b.matrix.copy() for b in rig.pose.bones]
    sc.frame_set(NFR); p1 = [b.matrix.copy() for b in rig.pose.bones]
    costura = max((a.translation - b.translation).length for a, b in zip(p0, p1))
    print("VIVO clip", act.name, "costura f0-f%d max hueso %.4f m" % (NFR, costura), flush=True)
sc.frame_set(0)
for f in FIGS:
    n = tris(f)
    m = f.modifiers.new("dec", "DECIMATE")
    m.ratio = min(1.0, FIG / n * 0.97)
    bpy.context.view_layer.objects.active = f
    bpy.ops.object.modifier_move_to_index(modifier="dec", index=0)
    bpy.ops.object.modifier_apply(modifier="dec")
    print("VIVO figura", f.name, n, "->", len(f.data.polygons), flush=True)
vivo_gorra.ajustar(O)  # the decimated cap no longer sits where the decals were laid

# ---------------------------------------------------------------- the truck: one decimate ratio for its heavy meshes
# the lamps, lenses and grille keep their full mesh (~4 k tris): at the common ratio (0.094 on 2026-11-19) the headlight rings,
# the LED strips and the amber markers (luces_g63 528 tris, Material3.007 2118) came out as loose fragments and the grille
# (parrilla_g63 360) lost its bars
LAMPARA = ("faros", "calaveras", "mica", "g63_", "parrilla_", "u_ambar")
# the Tripo console and roof pod come from Tripo at their live budget (face_limit): at the common ratio the 49 k console became
# 4.6 k tris of shreds (owner 48.png). Only when already light: the old 49 k tripo3 console still takes the common ratio
LIGEROS = ("tripo_consola", "u_consola_techo")
# the Tripo seats (48 k tris each) took the common ratio too and shipped at 4.7 k tris of facets (owner 2026-11-19 18:29,
# Banda/Diego: "seat backs read as shredded facets"): each gets its own share, on top of the truck's budget
ASIENTOS = ("tripo_asiento_izq", "tripo_asiento_der")
ASIENTO = 9000
asientos = [o for o in escena if o.type == "MESH" and o.name in ASIENTOS]
for o in asientos:
    o.modifiers.new("dec", "DECIMATE").ratio = min(1.0, ASIENTO / tris(o))
    print("VIVO asiento", o.name, tris(o), "->", ASIENTO, flush=True)
    # their normal map was baked for the 48 k mesh; on the decimated one, without tangents, the page shades it per triangle
    for m in o.data.materials:
        for l in [l for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED" for l in n.inputs["Normal"].links]:
            m.node_tree.links.remove(l)
pesados = [o for o in escena if o.type == "MESH" and o not in FIGS and not any(m.type == "ARMATURE" for m in o.modifiers)
           and not any(m and m.name.startswith(LAMPARA) for m in o.data.materials)
           and not (o.name.startswith(LIGEROS) and tris(o) <= 8000) and o not in asientos]
total = sum(tris(o) for o in pesados)
r = min(1.0, TRUCK / total * 0.97)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vivo_normales
# the G63's soup: welded first, or the roof falls into big triangles; the roof paint (Material3.004) takes 3x its share and the
# six wheels 0.6x at the same total; the sharp edges are marked after the decimate (marked before, the tailgate smeared).
# Sobel edges against the full mesh, 6 outside views (/mnt/e/tmp/mto-cabina-restos/techo3): F1 0.928 (weld, sharp before)
# -> 0.948 (Material3.004 x3, sharp after), spurious edge px 15,460 -> 7,252; the wheels' 0.6 gives the roll bar its share back
MAS = {"Material3.004": 3.0, **{f"rueda{i}": 0.6 for i in range(6)}}
sopa = [o for o in pesados if tris(o) > 300 and o.name.startswith(("Material", "rueda"))]
rs = vivo_normales.razones(sopa, r, MAS)
for o in pesados:
    if tris(o) > 300:
        if o in sopa:
            vivo_normales.soldar(o, marcar=False)  # (blender/vivo_normales.py)
        o.modifiers.new("dec", "DECIMATE").ratio = rs.get(o, r)
        if o in sopa:
            vivo_normales.afilar(o)
print("VIVO camion tris", total, "ratio", round(r, 4), "soldadas", {o.name: round(rs[o], 4) for o in sopa if rs[o] != r}, flush=True)
# the stickers (calca3: the front art, the white backing on back faces, mixed by Backfacing) shipped as their backing: the glTF
# exporter took the backing's flat white with the art's alpha (owner 2026-11-19 18:29, Caja: "white smudge blobs" on the
# tailgate). The front shader goes straight to the output
frente = []
for m in bpy.data.materials:
    sal = m.node_tree and next((n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output), None)
    mix = sal and sal.inputs["Surface"].links and sal.inputs["Surface"].links[0].from_node
    if mix and mix.type == "MIX_SHADER" and mix.inputs[0].links and mix.inputs[0].links[0].from_socket.name == "Backfacing":
        m.node_tree.links.new(mix.inputs[1].links[0].from_socket, sal.inputs["Surface"])
        frente.append(m.name)
print("VIVO calcas de frente", len(frente), sorted(frente), flush=True)
# the roof pod (caja5 consola_techo, hung from the headliner) at 0.6 of its height, its top kept on the roof: the two front
# reading-lamp lenses show past it at stop 1 (owner 2026-11-19 18:58, via cricketship: "squash it, let's see how it looks")
pods = [o for o in O if o.name.startswith("u_consola_techo") and not o.hide_render
        and not (o.parent and o.parent.name.startswith("u_consola_techo"))]
if pods:
    arriba = max((w @ Vector(c)).z for o in pods for p in [o, *o.children_recursive] if p.type == "MESH"
                 for w in [p.matrix_world] for c in p.bound_box)
    aplastar = Matrix.Translation((0, 0, arriba)) @ Matrix.Diagonal((1, 1, 0.6, 1)) @ Matrix.Translation((0, 0, -arriba))
    for o in pods:
        o.matrix_world = aplastar @ o.matrix_world
    print("VIVO consola de techo x0.6 en z", [o.name for o in pods], "techo z %.3f" % arriba, flush=True)
# the tail lamps lie 1.7 mm behind the dark surround (Material3.001) that takes the common decimate while they keep their
# mesh: its re-cut triangles came through the red (owner 18:29: "the red tail lamps look smeared"). They stand out 5 mm
for o in [o for o in O if o.name.startswith("luz_calavera")]:
    M = o.matrix_world.copy()
    M.translation.y -= 0.005
    o.matrix_world = M
    print("VIVO calavera", o.name, "y -5 mm", flush=True)
for im in bpy.data.images:
    if im.size[0] > TEX or im.size[1] > TEX:
        k = TEX / max(im.size)
        im.scale(max(1, int(im.size[0] * k)), max(1, int(im.size[1] * k)))

# ---------------------------------------------------------------- export
camion = O["camion"]
camion.name = "camion"
pr = raiz_p


def soltar(objs):
    """The glTF sampler raises KeyError: None on an object parented to a bone of an armature left out of the export
    (first run, 2026-11-18): keep its world transform and drop the parent. Parents outside the set go the same way."""
    s = set(objs)
    for o in objs:
        if o.parent and o.parent not in s:
            print("VIVO soltar", o.name, "de", o.parent.name, o.parent_type, o.parent_bone, flush=True)
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw


# one clip per rig: each baked action on its own NLA track named after the rig (exported as NLA_TRACKS, so a rig's clip
# never lands on another rig that shares its bone names); no other object in escena.glb carries animation
for rig in RIGS:
    ad = rig.animation_data
    act = ad.action
    ad.action = None
    for t in list(ad.nla_tracks):
        ad.nla_tracks.remove(t)
    tr = ad.nla_tracks.new()
    tr.name = act.name
    st = tr.strips.new(act.name, 0, act)
    st.name = act.name
for o in escena + pantalla:
    if o.animation_data and o not in RIGS:
        o.animation_data_clear()
print("VIVO pantalla materiales", sorted({s.material.name for o in pantalla if o.type == "MESH" for s in o.material_slots if s.material}), flush=True)
print("VIVO camion en", [round(v, 3) for v in O["camion"].matrix_world.translation], flush=True)


colgados = set()  # what al_camion hung on the truck: props, not the body (vivo.json's truck box stays the body's)


def al_camion(objs):
    """The page sways the truck root (vivoSecciones.ts): a prop on the truck with no parent stays put and floats (cookingdrone measured
    the MT emblem drifting 8 px). Every root object whose box centre lies on the truck (its body box + 0.3 m) hangs from `camion`."""
    ps = [o.matrix_world @ Vector(c) for o in camion.children_recursive if o.type == "MESH" and visible(o) for c in o.bound_box]
    lo = Vector([min(p[i] for p in ps) - 0.3 for i in range(3)])
    hi = Vector([max(p[i] for p in ps) + 0.3 for i in range(3)])
    for o in objs:
        if o.parent or o in (camion, pr, O["cerros"]):
            continue
        c = o.matrix_world.translation if o.type == "EMPTY" else sum((o.matrix_world @ Vector(v) for v in o.bound_box), Vector()) / 8
        if all(lo[i] <= c[i] <= hi[i] for i in range(3)):
            mw = o.matrix_world.copy()
            o.parent = camion
            o.matrix_parent_inverse = Matrix.Identity(4)
            o.matrix_world = mw
            colgados.update([o, *o.children_recursive])
            print("VIVO al camion", o.name, flush=True)
        else:
            print("VIVO raiz fuera del camion", o.name, [round(v, 2) for v in c], flush=True)


def exportar(nombre, objs, anim=False):
    soltar(objs)
    if nombre == "escena.glb":
        al_camion(objs)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    ruta = os.path.join(OUT, nombre)
    bpy.ops.export_scene.gltf(filepath=ruta, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                              export_lights=False, export_cameras=False, export_animations=anim, export_skins=anim,
                              export_animation_mode="NLA_TRACKS", export_force_sampling=True, export_frame_step=2,
                              export_image_format="WEBP", export_draco_mesh_compression_enable=True,
                              export_draco_mesh_compression_level=6)
    print("VIVO GLB", nombre, os.path.getsize(ruta), flush=True)


exportar("escena.glb", escena + pantalla + [O["cerros"]], anim=True)
exportar("mundo.glb", [o for o in del_mundo if visible(o)])
_ys = [(o.matrix_world @ Vector(c)).y for o in del_mundo if visible(o) and o.type == "MESH" for c in o.bound_box]
print("VIVO mundo y", round(min(_ys)), round(max(_ys)), "objetos", sum(visible(o) for o in del_mundo), flush=True)

# ---------------------------------------------------------------- page data (Blender axes)
ruedas = [o.name for o in escena if o.name.lower().startswith(("rueda", "llanta", "wheel"))]


def caja(objs):
    ps = [o.matrix_world @ Vector(c) for o in objs if o.type == "MESH" for c in o.bound_box]
    return {"min": [min(p[i] for p in ps) for i in range(3)], "max": [max(p[i] for p in ps) for i in range(3)]}


cuerpo = [o for o in camion.children_recursive if o.type == "MESH" and o.name not in ruedas and visible(o) and o not in colgados]  # a hidden helper cube made x, z min -1.0
cam = d["camaras"]
c1 = cam["montaje-esc1"]["pos"]
p3 = pr.matrix_world.translation
faros = [o for o in O if o.type == "LIGHT" and o.name.startswith("faro_")]
datos = {
    "camaras": [cam[k] for k in sorted(cam)],
    "camion": caja(cuerpo),  # min x mirrored below: something on the left side reached x -0.23 and swallowed stop 3
    "cabina": {"min": [c1[0] - 0.85, c1[1] - 0.9, 1.0], "max": [c1[0] + 0.85, c1[1] + 1.75, 2.2]},  # refine from the cab mesh
    "parabrisas": c1[1] + 1.6,
    "periodo": 192.0, "velocidad": 19.2,
    "postes": [list(o.matrix_world.translation) for o in O if o.type == "LIGHT" and o.name.startswith("luz_poste")],
    # screen truck per stop, relative to where it was built (scene 3): ahead in the left lane, alongside (3), ahead in our lane (5)
    # (montar.log: PANTALLA3D box x -2.28 y -1.82..3.44 in scene 3, x 1.72 y 10.92..16.18 in scene 5)
    "pantalla": [[0, 40, 0], [0, 40, 0], [0, 0, 0], [0, 40, 0], [4.0, 12.74, 0], [0, 40, 0]],
    "carriles": {"mismo": [-1.775], "contrario": [-7.8, -11.3]},
    "faros": [{"pos": list(o.matrix_world.translation), "mira": list(o.matrix_world @ Vector((0, 0, -10)))} for o in faros],
    "ruedas": ruedas,
}
datos["camion"]["min"][0] = 2 * c1[0] - datos["camion"]["max"][0]  # the body is symmetric about the cab stop's x (1.72)
# stop 4 = four shots, one per member (owner 2026-11-18 19:11; blender/vivo_p1_stills.py CAM4 4-man-4, 4-hec-3, 4-ale-1, 4-die-3):
# camera, look-at (the face), lens, and the end of each one's straight exit leg (P1 SALIDA: no surface crossed, >= 0.257 m)
# look-at moved with each head to the owner's placement (2026-11-19, head tops old -> new: manager +0.245 y -0.013 z, Héctor
# +0.241 y, Alejandro +0.240 y, Diego -0.009 x +0.148 y +0.052 z); cameras and exit legs unchanged (the truck did not move)
datos["banda"] = [
    {"pos": [1.25, 1.45, 2.05], "mira": [1.33, 0.735, 1.827], "lens": 20.0, "salida": [1.25, 3.45, 2.05]},  # manager, windshield
    {"pos": [2.72, 1.05, 2.0], "mira": [2.08, 0.691, 1.80], "lens": 20.0, "salida": [3.4, 1.05, 2.0]},     # Héctor, his window
    {"pos": [0.72, -0.15, 2.0], "mira": [1.33, -0.32, 1.94], "lens": 20.0, "salida": [0.04, -0.15, 2.0]},  # Alejandro, rear left
    {"pos": [2.72, -0.15, 2.0], "mira": [2.111, -0.302, 1.812], "lens": 18.0, "salida": [3.4, -0.15, 2.0]},   # Diego, rear right
]
datos["camaras"][3] = datos["banda"][0]
# stop 3 sits 0.4 m off the body's left side, inside the orbit's 0.35 m margin band: its moves to 4b / 4d lifted 11.8 / 6.9 m.
# A 0.42 m leg straight out to the left (away from the body; the screen truck's side stays 0.92 m off) -> 2.77 / 3.05 m
datos["camaras"][2]["salida"] = [-0.2, -1.9, 2.0]
json.dump(datos, open(os.path.join(OUT, "vivo.json"), "w", encoding="utf8"), indent=1)
# CABINA_CHOQUES=<prefix>: old cab faces against the new cab parts, as shipped (owner's console matrix), without and with the
# common decimate (blender/cabina_choques.py) -> <prefix>-entero.json, <prefix>-diezmado.json
if os.environ.get("CABINA_CHOQUES"):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import cabina_choques
    decs = [m for o in O if o.type == "MESH" for m in o.modifiers if m.name == "dec"]
    for etiqueta, activo in (("entero", False), ("diezmado", True)):
        for m in decs:
            m.show_viewport = activo
        r_ = cabina_choques.medir(os.path.join(OUT, "vivo.json"), etiqueta)
        json.dump(r_, open(os.environ["CABINA_CHOQUES"] + f"-{etiqueta}.json", "w", encoding="utf8"), indent=1)
print("VIVO listo", flush=True)
