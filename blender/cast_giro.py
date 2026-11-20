"""Forearm twist bones for the Tripo v5 cast (2026-11-20, laggingdrone): fixes the thin wrist.

The Tripo/Mixamo rigs have no twist bones: the skin goes from the ForeArm bone to the Hand bone over ~2 cm. In the owner's pose Diego's
hands are turned ~165 degrees about the forearm axis (the other three: 10-98), and linear blend skinning collapses a section whose two
bones are that far apart (wrist girth 26.5 cm at rest -> 11.6 cm posed, 44 %). `agregar_giro` adds N deform bones along each forearm
(`mixamorig:<Left|Right>ForeArmTw1..N`, children of the ForeArm, Copy Rotation of the Hand's Y turn at k/(N+1)) and spreads the
ForeArm/Hand skin weight over the forearm: ForeArm -> Tw1 -> ... -> TwN -> Hand, so each step is ~165/(N+1) degrees.

Rest pose and every original bone are untouched; only the wrist/forearm skin weights change, so the rest mesh is identical.
Idempotent (a rig that already has the bones is skipped). Used by blender/colocacion_g63_sentados.py (the placement file) and by
vivo_secciones_exportar.py (the live export, when the owner's dump carries the twist bones).

    import cast_giro; cast_giro.agregar_giro(rig, mesh)   # rig: armature object, mesh: its skin
"""
import bpy
from mathutils import Vector

N = 3  # twist bones per forearm
NODOS = [0.10 + 0.85 * k / (N + 1) for k in range(N + 2)]  # fraction of the forearm (elbow 0 -> wrist 1) where ForeArm, Tw1..N, Hand are full


def nombre(H, k):
    return f"mixamorig:{H}ForeArmTw{k}"


def agregar_giro(rig, malla):
    """Add the twist bones to `rig` and re-weight `malla`. Returns {H: vertices re-weighted} (empty when already there)."""
    hecho = {}
    if nombre("Left", 1) in rig.data.bones:
        return hecho
    prev_activo = bpy.context.view_layer.objects.active
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    eb = rig.data.edit_bones
    for H in ("Left", "Right"):
        fa, mano = eb[f"mixamorig:{H}ForeArm"], eb[f"mixamorig:{H}Hand"]
        paso = (mano.head - fa.head) / (N + 1)
        for k in range(1, N + 1):
            b = eb.new(nombre(H, k))
            b.head, b.tail, b.roll = fa.head + paso * k, fa.head + paso * (k + 1), fa.roll
            b.parent, b.use_connect, b.use_deform = fa, False, True
    bpy.ops.object.mode_set(mode="OBJECT")
    for H in ("Left", "Right"):
        for k in range(1, N + 1):
            c = rig.pose.bones[nombre(H, k)].constraints.new("COPY_ROTATION")
            c.name = "giro_mano"
            c.target, c.subtarget = rig, f"mixamorig:{H}Hand"
            c.euler_order, c.use_x, c.use_y, c.use_z = "YXZ", False, True, False
            c.target_space = c.owner_space = "LOCAL"
            c.influence = k / (N + 1)
    # weights: the ForeArm + Hand share of every skin vertex near the forearm axis moves to the bone that matches its position along it
    me = malla.data
    gi = {g.name: g for g in malla.vertex_groups}
    M = malla.matrix_world.inverted() @ rig.matrix_world  # armature space -> mesh space
    for H in ("Left", "Right"):
        fa, mano = rig.data.bones[f"mixamorig:{H}ForeArm"], rig.data.bones[f"mixamorig:{H}Hand"]
        a, b = M @ fa.head_local, M @ mano.head_local
        eje = b - a
        L = eje.length
        eje.normalize()
        gF, gH = gi[f"mixamorig:{H}ForeArm"], gi[f"mixamorig:{H}Hand"]
        grupos = [gF] + [malla.vertex_groups.new(name=nombre(H, k)) for k in range(1, N + 1)] + [gH]
        n = 0
        for v in me.vertices:
            w = {g.group: g.weight for g in v.groups}
            wf, wh = w.get(gF.index, 0.0), w.get(gH.index, 0.0)
            if wf + wh < 1e-5:
                continue
            d = v.co - a
            s = d.dot(eje) / L
            if (d - eje * (s * L)).length > 0.8 * L:  # not the forearm's own skin
                continue
            W = wf + wh
            if s <= NODOS[0]:
                reparto = {0: W}
            elif s >= NODOS[-1]:
                reparto = {len(NODOS) - 1: W}
            else:
                i = max(j for j in range(len(NODOS) - 1) if NODOS[j] <= s)
                al = (s - NODOS[i]) / (NODOS[i + 1] - NODOS[i])
                reparto = {i: W * (1 - al), i + 1: W * al}
            gF.remove([v.index]) if gF.index in w else None
            gH.remove([v.index]) if gH.index in w else None
            for i, x in reparto.items():
                if x > 1e-6:
                    grupos[i].add([v.index], x, "REPLACE")
            n += 1
        hecho[H] = n
    bpy.context.view_layer.objects.active = prev_activo
    return hecho
