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
upper legs along the cushion, the feet flat on the floor under the knees, or hanging with the shins swung back when the floor is out of reach. A
coordinate descent over (pelvis shift, sink, hip recline, spine flexion, head pitch, shin swing, foot reach) minimises the summed uncapped
penetration (bone head -> skin vertex ray against the car; thigh/pelvis weigh 0.25, a soft cushion) plus the hands' miss of their targets; the
spine/neck/head pose is the owner's, restored from `rig["pose_antes_sentar"]` before each try. `--tope=th,phi,psi,alpha` caps the angles in degrees
(default 50,50,60,60; the "slight slouch" is 20,20,25,45), `--solo=<nombre>` seats one member (development). Prints DENTRO per region and the car mesh hit.
Arms (`brazos_a_muslos`, after the seat, so the hand targets never steer the solve): the members in BRAZOS_A_MUSLOS (Diego: the placement left his elbows
13 cm and his wrists 5-6 cm behind the torso) get their hand controls moved onto the thighs, palm down, and their elbow controls down and slightly out;
only the `mano_*` / `codo_*` controls and the elbow pole angle change, so shoulders, fingers, twist bones, hips and seat stay put. Prints FRENTE (elbow
and wrist ahead of the Hips-Spine2 torso plane) and BRAZOS_DENTRO (the arm's skin inside the rest of his own body). `--solo-brazos` does only that,
on a file that is already seated (the seat and legs are not touched); `--sin-brazos` skips it.

  GPU=0 ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b <placement .blend (a copy)> --python-exit-code 1 \
    --python blender/colocacion_g63_sentados.py -- <out .blend (Windows)> [--sin-pose] [--tope=20,20,25,45] [--solo=alejandro] [--solo-brazos] [--sin-brazos]
"""
import bpy, math, os, sys
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cast_giro

A = sys.argv[sys.argv.index("--") + 1:]
SAL = A[0]
SOLO_BRAZOS = "--solo-brazos" in A  # arms only, on a file that is already seated
SENTAR = "--sin-pose" not in A and not SOLO_BRAZOS
BRAZOS = (SENTAR or SOLO_BRAZOS) and "--sin-brazos" not in A
SOLO = [a.split("=")[1] for a in A if a.startswith("--solo=")]  # development: seat only these members
TOPE = dict(zip(("th", "phi", "psi", "alpha"), (50, 50, 60, 60)))  # most the solver may recline, flex the spine, pitch the head, swing the shins back (degrees)
for a in A:
    if a.startswith("--tope="):
        TOPE = dict(zip(("th", "phi", "psi", "alpha"), (float(v) for v in a.split("=")[1].split(","))))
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

# ---------------------------------------------------------------- the car: interior surfaces as a BVH (world space)
dg = bpy.context.evaluated_depsgraph_get()


def bvh_coche():
    V, T, N = [], [], []
    for nom in INTERIOR:
        o = O[nom]
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        me.calc_loop_triangles()
        k = len(V)
        V += [o.matrix_world @ v.co for v in me.vertices]
        T += [tuple(k + i for i in t.vertices) for t in me.loop_triangles]
        N += [nom[4:]] * len(me.loop_triangles)
        e.to_mesh_clear()
    return BVHTree.FromPolygons(V, T), N


BVH, MALLA_DE_TRI = bvh_coche()
REGIONES = (("HeadTop", "cabeza"), ("Head", "cabeza"), ("Neck", "cuello"), ("UpLeg", "muslo"), ("Leg", "pierna"), ("ToeBase", "pie"), ("Toe", "pie"),
            ("Foot", "pie"), ("Hand", "mano"), ("Spine", "torso"), ("Hips", "pelvis"), ("Arm", "brazo"), ("Shoulder", "brazo"))
PESO = {"cabeza": 1.0, "cuello": 1.0, "torso": 1.0, "pierna": 1.0, "pie": 1.0, "brazo": 1.0, "mano": 0.5, "muslo": 0.25, "pelvis": 0.25}  # thigh/pelvis sink into a soft cushion
PELVIS = ("pelvis", "muslo")
CADENA = ("Hips", "Spine", "Spine1", "Spine2", "Neck", "Head")


def region(grupo):
    for k, r in REGIONES:
        if k in grupo:
            return r
    return "otro"


class Piel:
    """A member's skin: per vertex its dominant bone (original weights) and region, so the penetration test can cast from that bone's head."""

    def __init__(self, n):
        self.m, self.rig = O[n + "_v5"], O[n + "_v5_rig"]
        gn = {g.index: g.name for g in self.m.vertex_groups}
        dom = [gn[max(v.groups, key=lambda g: g.weight).group] if v.groups else None for v in self.m.data.vertices]
        self.huesos = sorted({d for d in dom if d and d in self.rig.pose.bones})
        k = {h: i for i, h in enumerate(self.huesos)}
        self.idx = np.array([k.get(d, -1) for d in dom])
        self.reg = np.array([region(d) if d else "otro" for d in dom])
        self.pelvis = np.isin(self.reg, PELVIS)

    def coords(self):
        e = self.m.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = e.to_mesh()
        a = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", a)
        e.to_mesh_clear()
        mw = np.array(self.m.matrix_world)
        return a.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]

    def medir(self, paso=4):
        """Penetration per region, uncapped: cast from the vertex's bone head to the vertex; a car surface hit on the way is `profundidad` deep
        (2 mm slack). Returns {region: [vertices, sum of depths m, max depth m, {car mesh: vertices}]} over every `paso`-th vertex."""
        P = self.coords()
        MW = self.rig.matrix_world
        H = np.array([tuple(MW @ self.rig.pose.bones[h].head) for h in self.huesos])
        sel = np.nonzero(self.idx >= 0)[0][::paso]
        D = P[sel] - H[self.idx[sel]]
        L = np.linalg.norm(D, axis=1)
        out = {}
        for o, d, l, r, q in zip(H[self.idx[sel]].tolist(), (D / np.maximum(L, 1e-9)[:, None]).tolist(), L.tolist(), self.reg[sel].tolist(), P[sel].tolist()):
            if l < 1e-6:
                continue
            h = BVH.ray_cast(Vector(o), Vector(d), l)
            if h[0] is not None and l - h[3] > 0.002:
                s = out.setdefault(r, [0, 0.0, 0.0, {}, list(q), list(q)])  # [4], [5]: corners of the box holding the vertices that are inside
                s[0] += 1
                s[4] = [min(a, b) for a, b in zip(s[4], q)]
                s[5] = [max(a, b) for a, b in zip(s[5], q)]
                s[1] += l - h[3]
                s[2] = max(s[2], l - h[3])
                s[3][MALLA_DE_TRI[h[2]]] = s[3].get(MALLA_DE_TRI[h[2]], 0) + 1
        return out


PIELES = {n: Piel(n) for n in NOMBRES}


def resumen(med):
    return {r: (v[0], round(v[2], 3)) for r, v in sorted(med.items())}


def en_pose(n, REST):
    rig = O[n + "_v5_rig"]
    rig.data.pose_position = "REST" if REST else "POSE"
    bpy.context.view_layer.update()


def abajo(p, desde=0.45):
    """z of the first car surface below (p.x, p.y), starting `desde` above p; None when there is none."""
    h = BVH.ray_cast(Vector((p.x, p.y, p.z + desde)), Vector((0, 0, -1)), 3.0)
    return h[0].z if h[0] else None


bpy.context.view_layer.update()
for n in NOMBRES:
    print("DENTRO antes de sentar", n, resumen(PIELES[n].medir(1)), flush=True)


def sentar(n):
    """Coordinate descent over the seat parameters: forward shift of the pelvis (dy), sink into the cushion, hip recline (th), spine flexion (phi),
    head pitch (psi), the swing back of a hanging shin (alpha) and the foot reach; the cost is the summed uncapped penetration (weighted by region)
    plus the hands' miss of their targets. Returns (params, cost)."""
    rig, piel = O[n + "_v5_rig"], PIELES[n]
    MW = rig.matrix_world
    cad = caderas[n]
    hueso = lambda k: rig.data.bones["mixamorig:" + k]
    fw = sum(((MW @ hueso(f"{H}ToeBase").head_local) - (MW @ hueso(f"{H}Foot").head_local) for H in ("Left", "Right")), Vector())
    fw.z = 0
    fw.normalize()
    lat = fw.cross(Vector((0, 0, 1)))  # rotating about it by +angle tips the top backwards (recline)
    lat_rig = MW.to_3x3().inverted() @ lat
    hips_rest = (MW @ hueso("Hips").matrix_local).to_3x3().to_4x4()
    pie_rest = {H: (MW @ hueso(f"{H}Foot").matrix_local).to_3x3().to_4x4() for H in ("Left", "Right")}
    if "pose_antes_sentar" not in rig:  # the owner's pose of the spine, kept so that running the script again does not stack rotations
        rig["pose_antes_sentar"] = {k: [c for fila in rig.pose.bones["mixamorig:" + k].matrix_basis for c in fila] for k in CADENA[1:]}
    base = {k: Matrix([v[i * 4:i * 4 + 4] for i in range(4)]) for k, v in rig["pose_antes_sentar"].items()}
    en_pose(n, True)
    suela = min(p[2] for p in piel.coords()[piel.reg == "pie"]) - (MW @ hueso("LeftFoot").head_local).z
    en_pose(n, False)
    pos0 = MW @ rig.pose.bones["mixamorig:Hips"].head
    muslo_l, shin_l = (hueso("LeftUpLeg").length * MW.to_scale()[0], hueso("LeftLeg").length * MW.to_scale()[0])
    L = muslo_l + shin_l
    manos = [(f"mano_{l}_{n}", f"mixamorig:{H}Hand") for l, H in LADOS]

    def girar(k, ang):
        """Tip pose bone k about its own head by `ang` radians about the lateral axis (positive = tops back)."""
        bpy.context.view_layer.update()
        pb = rig.pose.bones["mixamorig:" + k]
        M, c = pb.matrix.copy(), pb.matrix.translation.copy()
        pb.matrix = Matrix.Translation(c) @ Matrix.Rotation(ang, 4, lat_rig) @ Matrix.Translation(-c) @ M

    def pies(cojin, reach, alpha):
        """Feet: flat on the floor when the floor is within the leg's reach (leg `reach` of straight), otherwise hanging: the thigh along the
        cushion and the shin straight down, swung back `alpha` (knee bent). The floor is the first car surface under the foot, 10 cm under the cushion top."""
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
                hor, z = 0.97 * muslo_l - 0.97 * shin_l * math.sin(alpha), muslo.z - 0.97 * shin_l * math.cos(alpha)
            tob = Vector((muslo.x, muslo.y, 0)) + fw * hor
            tob.z = z
            c_pie.matrix_world = Matrix.Translation(tob) @ pie_rest[H]
            c_rod.matrix_world = Matrix.Translation(Vector((muslo.x, muslo.y, 0)) + fw * (muslo_l + 0.12) + Vector((0, 0, muslo.z + 0.02)))
        bpy.context.view_layer.update()

    def aplicar(p):
        """Pelvis on the cushion `dy` m forward of where he left it, `sink` m into it, reclined `th`; then the feet; then spine and head."""
        dy, sink, th, phi, psi, alpha, reach = p
        centro = pos0 + fw * dy
        cojin = abajo(centro)
        zh = cojin + 0.1
        for _ in range(3):
            cad.matrix_world = Matrix.Translation(Vector((centro.x, centro.y, zh))) @ Matrix.Rotation(math.radians(th), 4, lat) @ hips_rest
            bpy.context.view_layer.update()
            pies(cojin, reach, math.radians(alpha))
            bajo = []  # how far each pelvis vertex is above the cushion directly under it (hits farther than 15 cm are the backrest or something else)
            for q in piel.coords()[piel.pelvis][::12].tolist():
                h = BVH.ray_cast(Vector((q[0], q[1], q[2] + 0.15)), Vector((0, 0, -1)), 0.30)
                if h[0] is not None:
                    bajo.append(q[2] - h[0].z)
            zh += 0.002 - sink - min(bajo)
        cad.matrix_world = Matrix.Translation(Vector((centro.x, centro.y, zh))) @ Matrix.Rotation(math.radians(th), 4, lat) @ hips_rest
        bpy.context.view_layer.update()
        pies(cojin, reach, math.radians(alpha))
        for k, m in base.items():
            rig.pose.bones["mixamorig:" + k].matrix_basis = m
        for k in ("Spine", "Spine1", "Spine2"):
            girar(k, -math.radians(phi) / 3)
        for k in ("Neck", "Head"):
            girar(k, -math.radians(psi) / 2)
        bpy.context.view_layer.update()

    def costo(p, fino=4):
        aplicar(p)
        med = piel.medir(fino)
        c = sum(PESO[r] * v[1] for r, v in med.items() if r in PESO)
        miss = sum((O[mano].matrix_world.translation - MW @ rig.pose.bones[hb].head).length for mano, hb in manos)
        return c * fino + 200 * miss  # c is over every `fino`-th vertex: x fino ~ per-vertex sum

    paso = lambda k: [x * TOPE[k] / 10 for x in range(11)]
    OPCIONES = (("th", paso("th")), ("phi", paso("phi")), ("psi", paso("psi")), ("dy", (-0.12, -0.08, -0.04, 0, 0.04, 0.08, 0.12, 0.16)),
                ("sink", (0, 0.005, 0.01)), ("alpha", paso("alpha")), ("reach", (0.97, 0.9, 0.82, 0.74, 0.65)))
    P = dict(dy=0.04, sink=0.0, th=0, phi=0, psi=0, alpha=0, reach=0.97)
    orden = ("dy", "sink", "th", "phi", "psi", "alpha", "reach")
    mejor = costo(tuple(P[o] for o in orden))
    for barrido in range(2):
        for k, vals in OPCIONES:
            for v in vals:
                if v == P[k]:
                    continue
                Q = dict(P, **{k: v})
                c = costo(tuple(Q[o] for o in orden))
                if c < mejor:
                    mejor, P = c, Q
        print("BARRIDO", n, barrido, {k: P[k] for k in orden}, "costo %.3f" % mejor, flush=True)
    # fine pass: small steps around the optimum, every 2nd vertex (the coarse sweep leaves mm-deep residues on shins and heads)
    LIM = {"th": (0, TOPE["th"]), "phi": (0, TOPE["phi"]), "psi": (0, TOPE["psi"]), "alpha": (0, TOPE["alpha"]), "sink": (0, 0.01), "reach": (0.5, 0.97)}
    FINO = {"dy": (-0.02, -0.01, 0.01, 0.02), "sink": (-0.005, 0.005), "th": (-3, -1.5, 1.5, 3), "phi": (-3, -1.5, 1.5, 3),
            "psi": (-3, -1.5, 1.5, 3), "alpha": (-6, -3, 3, 6), "reach": (-0.04, -0.02, 0.02)}
    mejor = costo(tuple(P[o] for o in orden), 2)
    for barrido in range(2):
        for k in orden:
            for dv in FINO[k]:
                lo, hi = LIM.get(k, (-9, 9))
                v = min(max(P[k] + dv, lo), hi)
                if v == P[k]:
                    continue
                Q = dict(P, **{k: v})
                c = costo(tuple(Q[o] for o in orden), 2)
                if c < mejor:
                    mejor, P = c, Q
        print("FINO", n, barrido, {k: round(P[k], 3) for k in orden}, "costo %.3f" % mejor, flush=True)
    aplicar(tuple(P[o] for o in orden))
    return P, mejor


if SENTAR:
    for n in SOLO or NOMBRES:
        P, c = sentar(n)
        print("SENTAR", n, P, flush=True)
    for n in SOLO or NOMBRES:
        rig = O[n + "_v5_rig"]
        med = PIELES[n].medir(1)
        print("DENTRO sentado", n, resumen(med), "mallas", {r: v[3] for r, v in med.items()}, flush=True)
        print("DONDE", n, {r: ([round(c, 2) for c in v[4]], [round(c, 2) for c in v[5]]) for r, v in med.items()}, flush=True)
        for lado, H in LADOS:
            print("ALCANCE", n, lado, "muneca a su control %.4f m" % (O[f"mano_{lado}_{n}"].matrix_world.translation - rig.matrix_world @ rig.pose.bones[f"mixamorig:{H}Hand"].head).length,
                  "tobillo a su control %.4f m" % (O[f"pie_{lado}_{n}"].matrix_world.translation - rig.matrix_world @ rig.pose.bones[f"mixamorig:{H}Foot"].head).length, flush=True)
# ---------------------------------------------------------------- seated arms: hands on the thighs (after the seat, so the targets never steer the solve)
# Wrist target per side, metres from his pelvis (Hips head) along the car's axes: +x right, +y toward the knees, +z up. Astra's proposal was
# L 2.00,0.04,1.07 / R 2.22,0.04,1.07 for a pelvis at 2.11,-0.07,1.006, that is (-+0.11, 0.11, 0.064); unverified, tuned by eye and by BRAZOS_DENTRO.
BRAZOS_A_MUSLOS = {"diego": {"izq": (-0.11, 0.11, 0.094), "der": (0.11, 0.11, 0.104)}}
DEDOS_ABAJO = math.radians(10)  # the fingers follow the thigh: pitched down this much from horizontal
CODO_FUERA = 0.8  # the elbow pole: down, and this share of it outward (the rest is down)


def lado_marco(n):
    """(forward, lateral-right, up) of the seated member in world axes: forward along the thighs, right from the left hip to the right hip."""
    rig = O[n + "_v5_rig"]
    MW = rig.matrix_world
    hp = lambda k: MW @ rig.pose.bones["mixamorig:" + k].head
    fw = hp("LeftLeg") + hp("RightLeg") - hp("LeftUpLeg") - hp("RightUpLeg")
    fw.z = 0
    fw.normalize()
    der = hp("RightUpLeg") - hp("LeftUpLeg")
    der -= fw * der.dot(fw)
    der.z = 0
    der.normalize()
    return fw, der, Vector((0, 0, 1))


def frente(n):
    """Elbows and wrists ahead of the torso plane (through Hips and Spine2, normal toward the knees): {(lado, hueso): m}."""
    rig = O[n + "_v5_rig"]
    MW = rig.matrix_world
    hp = lambda k: MW @ rig.pose.bones["mixamorig:" + k].head
    cad, eje = hp("Hips"), hp("Spine2") - hp("Hips")
    nor = (hp("RightUpLeg") - hp("LeftUpLeg")).cross(eje).normalized()
    if nor.dot(hp("LeftLeg") - cad) < 0:
        nor = -nor
    return {(l, h): (hp(f"{H}{k}") - cad).dot(nor) for l, H in LADOS for h, k in (("codo", "ForeArm"), ("muneca", "Hand"))}


def brazos_dentro(n):
    """The arm's skin against the rest of his own body (thigh, pelvis, torso, shirt), per region and side: [vertices inside by more than 2 mm, deepest m, box corners] (the upper arm is left out: the sleeve overlaps the shirt at the armpit by design),
    and for the hands the gap (m) of the closest vertex (negative = inside). The body is the triangles with no arm/hand/shoulder vertex; a vertex is
    inside when it lies behind the nearest body surface point, signed by that face's normal."""
    m = O[n + "_v5"]
    gn = {g.index: g.name for g in m.vertex_groups}
    e = m.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = e.to_mesh()
    me.calc_loop_triangles()
    mw = m.matrix_world
    dom = [gn[max(v.groups, key=lambda g: g.weight).group] if v.groups else "" for v in me.vertices]
    cual = lambda d: "mano" if "Hand" in d else "antebrazo" if "ForeArm" in d else "brazo" if "Arm" in d else "hombro" if "Shoulder" in d else ""
    reg = [cual(d) for d in dom]
    V = [mw @ v.co for v in me.vertices]
    T = [tuple(t.vertices) for t in me.loop_triangles if not any(reg[i] for i in t.vertices)]
    e.to_mesh_clear()
    bvh = BVHTree.FromPolygons(V, T)
    muslo = BVHTree.FromPolygons(V, [t for t in T if all("UpLeg" in dom[i] for i in t)])  # the thighs alone: what the palm rests on
    out, hueco = {}, {}
    for i, r in enumerate(reg):
        if r in ("", "hombro"):
            continue
        k = r + (" izq" if "Left" in dom[i] else " der")
        h = bvh.find_nearest(V[i], 0.06)
        if h[0] is None:
            continue
        sgn = (V[i] - h[0]).dot(h[1])
        if r == "mano":
            hueco[k] = min(hueco.get(k, 9.0), sgn)
            hm = muslo.find_nearest(V[i], 0.2)
            if hm[0] is not None:
                hueco["muslo " + k] = min(hueco.get("muslo " + k, 9.0), (V[i] - hm[0]).dot(hm[1]))
        if sgn < -0.002:
            s = out.setdefault(k, [0, 0.0, list(V[i]), list(V[i])])  # [2], [3]: corners of the box holding the vertices that are inside
            s[0] += 1
            s[1] = max(s[1], -sgn)
            s[2] = [min(a, b) for a, b in zip(s[2], V[i])]
            s[3] = [max(a, b) for a, b in zip(s[3], V[i])]
    return {r: (v[0], round(v[1], 4), [round(c, 2) for c in v[2]], [round(c, 2) for c in v[3]]) for r, v in sorted(out.items()) if r.split()[0] != "brazo"}, \
        {k: round(v, 4) for k, v in sorted(hueco.items())}


def brazos_a_muslos(n):
    rig = O[n + "_v5_rig"]
    MW = rig.matrix_world
    pb = lambda k: rig.pose.bones["mixamorig:" + k]
    hp = lambda k: MW @ pb(k).head
    print("FRENTE antes", n, {f"{l} {h}": round(v, 3) for (l, h), v in frente(n).items()}, flush=True)
    print("BRAZOS_DENTRO antes", n, *brazos_dentro(n), flush=True)
    fw, der, arriba = lado_marco(n)
    pelvis = hp("Hips")
    for lado, H in LADOS:
        c_mano, c_codo = O[f"mano_{lado}_{n}"], O[f"codo_{lado}_{n}"]
        ik = pb(H + "Hand").constraints["IK_mano"]
        hombro, codo0, mun0 = hp(H + "Arm"), hp(H + "ForeArm"), hp(H + "Hand")
        a, b = (codo0 - hombro).length, (mun0 - codo0).length
        dx, dy, dz = BRAZOS_A_MUSLOS[n][lado]
        W = pelvis + der * dx + fw * dy + arriba * dz
        # hand: the fingers keep the way they curl (the control's rotation maps the finger axis and the palm side from where they are now to where they go)
        R0 = c_mano.matrix_world.to_3x3()
        f0 = (hp(H + "HandMiddle1") - mun0).normalized()
        curl = hp(H + "HandMiddle4") - hp(H + "HandMiddle1")
        p0 = (curl - f0 * curl.dot(f0)).normalized()  # the palm side: where the fingertips curl to
        base = lambda f, p: Matrix((f, p, f.cross(p))).transposed()
        f1 = (fw * math.cos(DEDOS_ABAJO) - arriba * math.sin(DEDOS_ABAJO)).normalized()
        p1 = (-arriba - f1 * (-arriba).dot(f1)).normalized()
        c_mano.matrix_world = Matrix.Translation(W) @ (base(f1, p1) @ base(R0.inverted() @ f0, R0.inverted() @ p0).transposed()).to_4x4()
        # elbow: the plane of the bend leans toward the pole (down, slightly outward); the pole angle is fitted so the forearm head lands there
        sentido = der if lado == "der" else -der
        u = W - hombro
        d = u.length
        if d > a + b - 0.002:
            print("AVISO", n, lado, "la muñeca queda a %.3f m del hombro, el brazo llega a %.3f" % (d, a + b), flush=True)
        u.normalize()
        pole = (sentido * CODO_FUERA - arriba).normalized()
        v = (pole - u * pole.dot(u)).normalized()
        ca = max(-1.0, min(1.0, (a * a + d * d - b * b) / (2 * a * d)))
        E = hombro + u * (a * ca) + v * (a * math.sqrt(1 - ca * ca))
        c_codo.matrix_world = Matrix.Translation(E + v * 0.12)

        def f(ang, ik=ik, E=E):
            ik.pole_angle = ang
            bpy.context.view_layer.update()
            return (hp(H + "ForeArm") - E).length

        a0 = min((math.radians(g) for g in range(-180, 180, 5)), key=f)
        lo, hi = a0 - math.radians(5), a0 + math.radians(5)
        for _ in range(40):
            m1, m2 = lo + (hi - lo) * 0.382, lo + (hi - lo) * 0.618
            lo, hi = (lo, m2) if f(m1) < f(m2) else (m1, hi)
        ik.pole_angle = (lo + hi) / 2
        bpy.context.view_layer.update()
        print("ALCANCE brazo", n, lado, "muneca a su control %.4f m, codo a su sitio %.4f m" % ((c_mano.matrix_world.translation - hp(H + "Hand")).length, (hp(H + "ForeArm") - E).length), flush=True)
    print("FRENTE despues", n, {f"{l} {h}": round(v, 3) for (l, h), v in frente(n).items()}, flush=True)
    print("BRAZOS_DENTRO despues", n, *brazos_dentro(n), flush=True)


if BRAZOS:
    for n in BRAZOS_A_MUSLOS:
        if not SOLO or n in SOLO:
            brazos_a_muslos(n)
bpy.ops.wm.save_as_mainfile(filepath=SAL, copy=True)
print("COLOCACION guardado", SAL, flush=True)
