"""Hip and leg controls, a seated starting pose and the wrist fix for the owner's G63 placement file (queue 2026-11-20-mto-cast-seated-controls-diego-wrist).

Applies to ANY placement file that already has the hand controls (blender/colocacion_g63_manos.py): his saved file, or a copy. Nothing he
placed moves while the controls are added (bones, crosses, props, hand controls: measured below, 0.0000 m); the seated pose comes last and
only with `sentar` (the default) - `--sin-pose` stops before it.

Per cast member (`posicion_<nombre>` is his cross; every control is a child of it, so moving the cross carries all of them):
  - `cadera_<nombre>`: a cube at the pelvis. G moves the pelvis, R turns it; the spine, chest, head follow (they hang from the Hips bone), the hands
    stay on `mano_*` and the feet on `pie_*` because those hang from the cross. (Copy Location + Copy Rotation, world, on the Hips bone.)
  - `pie_izq/der_<nombre>`: arrows at the ankle. G moves the foot and the leg follows, R turns the foot (Copy Rotation, world, on the Foot bone).
    `rodilla_izq/der_<nombre>`: a small sphere, where the knee points (IK pole). Same recipe as the arms (chain of 2: lower leg + thigh).
  - the leg bones' tails are extended to the next bone's head (the importer leaves a gap, and Blender's IK cannot reproduce a pose with it).
  - the forearm twist bones of blender/cast_giro.py (Diego's thin wrist).
Seated pose (`sentar`): pelvis on the seat cushion (the skin's lowest pelvis vertex 2 mm above the surface, measured by ray cast on the car), the
upper legs along the cushion, the feet flat on the floor under the knees, shins down. The hands keep their targets (reach errors printed).

  GPU=0 ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b <placement .blend (a copy)> --python-exit-code 1 \
    --python blender/colocacion_g63_sentados.py -- <out .blend (Windows)> [--sin-pose]
"""
import bpy, math, os, sys
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cast_giro

A = sys.argv[sys.argv.index("--") + 1:]
SAL = A[0]
SENTAR = "--sin-pose" not in A
O = bpy.data.objects
sc = bpy.context.scene
NOMBRES = ("manager", "hector", "alejandro", "diego")
LADOS = (("izq", "Left"), ("der", "Right"))
INTERIOR = ("g63_piel_blanca", "g63_piel_cafe", "g63_plastico", "g63_carbono", "g63_cromo", "g63_pantalla", "g63_goma")
LEEME_NUEVO = """

CADERA Y PIERNAS (sentados)
  cadera_<nombre>             cubo en la pelvis. G la mueve, R la gira; el torso y la cabeza la siguen, las manos y los pies se quedan en sus controles.
  pie_izq_<nombre> / pie_der_<nombre>   flechas en el tobillo. G mueve el pie y la pierna lo sigue; R gira el pie.
  rodilla_izq_<nombre> / rodilla_der_<nombre>   bolita hacia donde apunta la rodilla. Muévela para abrir, subir o juntar la rodilla.
  Las piernas no se estiran: si pones el pie más lejos de lo que llega, la pierna queda recta y el pie no alcanza el control. Acércalo.
  Los controles cuelgan de la cruz del personaje: si mueves la cruz, la cadera y los pies van con él.
"""


def sin_escala(m):
    return Matrix.LocRotScale(m.to_translation(), m.to_quaternion(), None)


coleccion = bpy.data.collections.get("controles") or bpy.data.collections.new("controles")
if coleccion.name not in sc.collection.children:
    sc.collection.children.link(coleccion)


def vacio(nombre, tipo, tam, mw, padre):
    e = bpy.data.objects.new(nombre, None)
    coleccion.objects.link(e)
    e.empty_display_type, e.empty_display_size = tipo, tam
    e.show_in_front = True
    bpy.context.view_layer.update()
    e.parent = padre
    e.matrix_parent_inverse = padre.matrix_world.inverted()
    e.matrix_world = mw
    return e


def snapshot():
    bpy.context.view_layer.update()
    return {n: {b.name: b.matrix.copy() for b in O[n + "_v5_rig"].pose.bones} for n in NOMBRES}


def error(antes, despues):
    """Max bone-head distance (m) and rotation (deg) between two snapshots over the bones both have (the twist bones are new)."""
    out = {}
    for n in NOMBRES:
        ks = [k for k in antes[n] if k in despues[n]]
        out[n] = (max((antes[n][k].translation - despues[n][k].translation).length for k in ks),
                  max(math.degrees(antes[n][k].to_quaternion().rotation_difference(despues[n][k].to_quaternion()).angle) for k in ks))
    return out


BASE = snapshot()
CRUCES = {n: O["posicion_" + n].matrix_world.copy() for n in NOMBRES}
MANOS = {(n, l): O[f"mano_{l}_{n}"].matrix_world.copy() for n in NOMBRES for l, _ in LADOS}
PROPS = {o.name: o.matrix_world.copy() for o in O if o.type == "MESH" and o.name.split(".")[0].startswith("k3_")}

# ---------------------------------------------------------------- wrist: twist bones + forearm skin weights (rest mesh unchanged)
for n in NOMBRES:
    r = cast_giro.agregar_giro(O[n + "_v5_rig"], O[n + "_v5"])
    print("GIRO", n, "vertices re-pesados", r, flush=True)
e1 = error(BASE, snapshot())
print("GIRO huesos originales: error", {n: (round(e1[n][0], 7), round(e1[n][1], 5)) for n in NOMBRES}, flush=True)

# ---------------------------------------------------------------- legs: tails to the child's head, IK + rotation, hip control
controles = []
piernas = {}
caderas = {}
for n in NOMBRES:
    rig, cruz = O[n + "_v5_rig"], O["posicion_" + n]
    if f"cadera_{n}" in O:
        print("YA TIENE controles de cadera y piernas:", n, flush=True)
        caderas[n] = O[f"cadera_{n}"]
        piernas[n] = {l: (O[f"pie_{l}_{n}"], O[f"rodilla_{l}_{n}"]) for l, _ in LADOS}
        continue
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    for H in ("Left", "Right"):
        for padre, hijo in (("UpLeg", "Leg"), ("Leg", "Foot")):
            eb[f"mixamorig:{H}{padre}"].tail = eb[f"mixamorig:{H}{hijo}"].head
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.objects.active = None
    bpy.context.view_layer.update()
    MW = rig.matrix_world
    caderas[n] = c_cad = vacio(f"cadera_{n}", "CUBE", 0.07, sin_escala(MW @ rig.pose.bones["mixamorig:Hips"].matrix), cruz)
    hips = rig.pose.bones["mixamorig:Hips"]
    cl = hips.constraints.new("COPY_LOCATION")
    cl.name = "cadera_pos"
    cl.target = c_cad
    cr = hips.constraints.new("COPY_ROTATION")
    cr.name = "cadera_rot"
    cr.target = c_cad
    controles.append(c_cad)
    piernas[n] = {}
    for lado, H in LADOS:
        muslo, pierna, pie = (rig.pose.bones[f"mixamorig:{H}{k}"] for k in ("UpLeg", "Leg", "Foot"))
        cadera_p, rodilla, tobillo = MW @ muslo.head, MW @ pierna.head, MW @ pie.head
        linea = tobillo - cadera_p
        base = cadera_p + linea * ((rodilla - cadera_p).dot(linea) / linea.length_squared)
        desvio = rodilla - base
        if desvio.length < 0.004:  # an almost straight leg: the knee points where the thigh's own side axis does
            lado_ = MW.to_3x3() @ pierna.x_axis
            desvio = lado_ - linea.normalized() * lado_.dot(linea.normalized())
        c_pie = vacio(f"pie_{lado}_{n}", "ARROWS", 0.05, sin_escala(MW @ pie.matrix), cruz)
        c_rod = vacio(f"rodilla_{lado}_{n}", "SPHERE", 0.03, Matrix.Translation(rodilla + desvio.normalized() * 0.12), cruz)
        ik = pie.constraints.new("IK")
        ik.name = "IK_pie"
        ik.target, ik.pole_target = c_pie, c_rod
        ik.chain_count, ik.use_tail, ik.use_stretch = 2, False, False
        rot = pie.constraints.new("COPY_ROTATION")
        rot.name = "rotacion_pie"
        rot.target = c_pie

        def f(a, ik=ik, MW=MW, pierna=pierna, rodilla=rodilla):
            ik.pole_angle = a
            bpy.context.view_layer.update()
            return (MW @ pierna.head - rodilla).length

        a0 = min((math.radians(g) for g in range(-180, 180, 5)), key=f)
        lo, hi = a0 - math.radians(5), a0 + math.radians(5)
        for _ in range(40):
            m1, m2 = lo + (hi - lo) * 0.382, lo + (hi - lo) * 0.618
            lo, hi = (lo, m2) if f(m1) < f(m2) else (m1, hi)
        ik.pole_angle = (lo + hi) / 2
        bpy.context.view_layer.update()
        piernas[n][lado] = (c_pie, c_rod)
        controles += [c_pie, c_rod]
    e = error(BASE, snapshot())[n]
    print(f"PIERNAS {n}: cadera + IK de ambas piernas, error de hueso max {e[0]:.6f} m, giro max {e[1]:.4f} grados", flush=True)

# ---------------------------------------------------------------- what must not have moved (before the seated pose)
bpy.context.view_layer.update()
fin = error(BASE, snapshot())
dc = max((CRUCES[k].to_translation() - O["posicion_" + k].matrix_world.to_translation()).length for k in NOMBRES)
dman = max((MANOS[k].to_translation() - O[f"mano_{k[1]}_{k[0]}"].matrix_world.to_translation()).length for k in MANOS)
dp = max((PROPS[k].translation - O[k].matrix_world.translation).length for k in PROPS)
print("SIN MOVER huesos", {n: (round(fin[n][0], 6), round(fin[n][1], 4)) for n in NOMBRES}, "cruces %.7f m, controles de mano %.7f m, props %.7f m" % (dc, dman, dp), flush=True)

# ---------------------------------------------------------------- the car: interior surfaces as a BVH (world space), for contact and inside tests
dg = bpy.context.evaluated_depsgraph_get()


def bvh_coche():
    V, T = [], []
    for nom in INTERIOR:
        o = O[nom]
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        me.calc_loop_triangles()
        k = len(V)
        V += [o.matrix_world @ v.co for v in me.vertices]
        T += [tuple(k + i for i in t.vertices) for t in me.loop_triangles]
        e.to_mesh_clear()
    return BVHTree.FromPolygons(V, T)


BVH = bvh_coche()


def piel(n):
    """World-space coordinates of the member's evaluated skin and, per vertex, its dominant group name."""
    m = O[n + "_v5"]
    e = m.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = e.to_mesh()
    gn = {g.index: g.name for g in m.vertex_groups}
    P = [m.matrix_world @ v.co for v in me.vertices]
    D = []
    for v in m.data.vertices:  # the original's weights (same indices; the armature modifier does not change topology)
        D.append(gn[max(v.groups, key=lambda g: g.weight).group] if v.groups else "")
    e.to_mesh_clear()
    return P, D


def dentro(P):
    """Skin vertices that lie inside a car surface: nearest car triangle within 6 cm and the vertex behind its normal by > 4 mm."""
    k = 0
    for p in P:
        loc, nor, _, d = BVH.find_nearest(p, 0.06)
        if loc is not None and (p - loc).dot(nor) < -0.004:
            k += 1
    return k


def contar(tag):
    for n in NOMBRES:
        P, D = piel(n)
        print(f"DENTRO {tag} {n}: {dentro(P)} de {len(P)} vertices", flush=True)


bpy.context.view_layer.update()
contar("antes de sentar")


def region(n, grupos):
    P, D = piel(n)
    return [p for p, d in zip(P, D) if d in grupos]


PELVIS = ("mixamorig:Hips", "mixamorig:LeftUpLeg", "mixamorig:RightUpLeg")
PIES = tuple(f"mixamorig:{H}{k}" for H in ("Left", "Right") for k in ("Foot", "ToeBase", "Toe_End"))


def abajo(p, desde=0.45):
    """z of the first car surface below (p.x, p.y), starting `desde` above p; None when there is none."""
    h = BVH.ray_cast(Vector((p.x, p.y, p.z + desde)), Vector((0, 0, -1)), 3.0)
    return h[0].z if h[0] else None


def en_pose(n, REST):
    rig = O[n + "_v5_rig"]
    rig.data.pose_position = "REST" if REST else "POSE"
    bpy.context.view_layer.update()


def sentar(n):
    rig = O[n + "_v5_rig"]
    MW = rig.matrix_world
    cad = caderas[n]
    hueso = lambda k: rig.data.bones["mixamorig:" + k]
    # forward = the way the toes point in rest, horizontal; hips_rest = the rig's upright pelvis; foot_rest = each foot's flat orientation
    fw = sum(((MW @ hueso(f"{H}ToeBase").head_local) - (MW @ hueso(f"{H}Foot").head_local) for H in ("Left", "Right")), Vector())
    fw.z = 0
    fw.normalize()
    hips_rest = (MW @ hueso("Hips").matrix_local).to_3x3().to_4x4()
    pie_rest = {H: (MW @ hueso(f"{H}Foot").matrix_local).to_3x3().to_4x4() for H in ("Left", "Right")}
    # in REST: the sole's depth under the ankle (lowest foot vertex minus the Foot head)
    en_pose(n, True)
    suela = min(p.z for p in region(n, PIES)) - (MW @ hueso("LeftFoot").head_local).z
    en_pose(n, False)
    pos0 = MW @ rig.pose.bones["mixamorig:Hips"].head
    muslo_l, shin_l = (hueso("LeftUpLeg").length * MW.to_scale()[0], hueso("LeftLeg").length * MW.to_scale()[0])
    L = muslo_l + shin_l

    def pies(cojin, reach):
        """Feet: flat on the floor when the floor is within the leg's reach (leg `reach` of straight), otherwise hanging: the thigh along the
        cushion and the shin straight down. The floor is the first car surface under the foot, starting 10 cm under the cushion top."""
        for lado, H in LADOS:
            c_pie, c_rod = piernas[n][lado]
            muslo = MW @ rig.pose.bones[f"mixamorig:{H}UpLeg"].head
            g = abajo(Vector((muslo.x, muslo.y, 0)) + fw * muslo_l + Vector((0, 0, cojin - 0.1)), 0.0)
            z_suelo = (g if g is not None else -9.0) - suela + 0.002
            z_cuelga = muslo.z - 0.97 * shin_l
            if z_suelo >= z_cuelga:  # the floor is within reach
                hor = math.sqrt(max((reach * L) ** 2 - (muslo.z - z_suelo) ** 2, 0.0))
                z = z_suelo
            else:
                hor, z = 0.97 * muslo_l, z_cuelga
            tob = Vector((muslo.x, muslo.y, 0)) + fw * hor
            tob.z = z
            c_pie.matrix_world = Matrix.Translation(tob) @ pie_rest[H]
            c_rod.matrix_world = Matrix.Translation(Vector((muslo.x, muslo.y, 0)) + fw * (muslo_l + 0.12) + Vector((0, 0, muslo.z + 0.02)))
        bpy.context.view_layer.update()

    def aplicar(dy, reach):
        """Pelvis upright on the cushion `dy` m forward of where he left it (its lowest skin vertex 2 mm over the surface), then the feet."""
        centro = pos0 + fw * dy
        cojin = abajo(centro)
        zh = cojin + 0.1
        for _ in range(4):
            cad.matrix_world = Matrix.Translation(Vector((centro.x, centro.y, zh))) @ hips_rest
            bpy.context.view_layer.update()
            pies(cojin, reach)
            zh += cojin + 0.002 - min(p.z for p in region(n, PELVIS))
        cad.matrix_world = Matrix.Translation(Vector((centro.x, centro.y, zh))) @ hips_rest
        bpy.context.view_layer.update()
        pies(cojin, reach)

    mejor = None
    for dy in (0.0, 0.02, 0.04, 0.06, 0.08, 0.10):
        for reach in (0.97, 0.93, 0.88, 0.82):
            aplicar(dy, reach)
            k = dentro(piel(n)[0])
            if mejor is None or k < mejor[0]:
                mejor = (k, dy, reach)
            if k == 0:
                break
        if mejor[0] == 0:
            break
    aplicar(mejor[1], mejor[2])
    return mejor


if SENTAR:
    for n in NOMBRES:
        print("SENTAR", n, "(dentro, dy, alcance)", sentar(n), flush=True)
    contar("sentado")
    for n in NOMBRES:
        rig = O[n + "_v5_rig"]
        for lado, H in LADOS:
            print("ALCANCE", n, lado, "muneca a su control %.4f m" % (O[f"mano_{lado}_{n}"].matrix_world.translation - rig.matrix_world @ rig.pose.bones[f"mixamorig:{H}Hand"].head).length,
                  "tobillo a su control %.4f m" % (O[f"pie_{lado}_{n}"].matrix_world.translation - rig.matrix_world @ rig.pose.bones[f"mixamorig:{H}Foot"].head).length, flush=True)
bpy.ops.wm.save_as_mainfile(filepath=SAL, copy=True)
print("COLOCACION guardado", SAL, flush=True)
