# The hood ornament's letters: Pirata One "MT", 14.5 cm tall (the owner's pick, 2026-12-24), with a bevel that keeps the outline
# of the first approved still. Writes letras.{POSITION.f32,NORMAL.f32,idx.u32} in glTF axes: x centred, y 0 at the lowest foot,
# z 0 mid depth. Then scripts/vivo-adorno.mjs.
#   blender-run <blender.exe> -b --factory-startup --python-exit-code 1 --python scripts/vivo-adorno.py -- <out dir>
import math
import os
import struct
import sys

import bpy

SALIDA = sys.argv[sys.argv.index("--") + 1]
os.makedirs(SALIDA, exist_ok=True)
FUENTE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "blender", "fuentes", "PirataOne-400.ttf")
S = 0.145 / 0.1858  # against the first still's size

cu = bpy.data.curves.new("mt", "FONT")
cu.body, cu.font = "MT", bpy.data.fonts.load(FUENTE)
cu.align_x, cu.align_y = "CENTER", "BOTTOM_BASELINE"
bisel = 0.0045 * S
cu.size = 0.215 / 0.771 * S  # Blender normalises a font by ascender - descender, not by the cap height
cu.extrude, cu.bevel_depth, cu.offset, cu.bevel_resolution = 0.0162 * S - bisel, bisel, 0.0029 * S - bisel, 2
o = bpy.data.objects.new("mt", cu)
bpy.context.scene.collection.objects.link(o)
bpy.context.view_layer.update()
me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
me.set_sharp_from_angle(angle=math.radians(50))
me.calc_loop_triangles()

# font mesh: x right, y up, z towards the reader. Truck (glTF): the reader stands at -z, their right is -x
xs, ys = [v.co.x for v in me.vertices], [v.co.y for v in me.vertices]
cx, y0 = (min(xs) + max(xs)) / 2, min(ys)
vistos, P, N, I = {}, [], [], []
normales = me.corner_normals
for t in me.loop_triangles:
    for l in t.loops:
        v = me.vertices[me.loops[l].vertex_index].co
        n = normales[l].vector
        p = (-(v.x - cx), v.y - y0, -v.z)
        q = (-n.x, n.y, -n.z)
        k = tuple(round(a, 5) for a in p) + tuple(round(a, 3) for a in q)
        if k not in vistos:
            vistos[k] = len(P)
            P.append(p)
            N.append(q)
        I.append(vistos[k])
for sufijo, datos, fmt in (("POSITION.f32", [c for p in P for c in p], "f"), ("NORMAL.f32", [c for p in N for c in p], "f"), ("idx.u32", I, "I")):
    with open(os.path.join(SALIDA, f"letras.{sufijo}"), "wb") as f:
        f.write(struct.pack(f"<{len(datos)}{fmt}", *datos))
print("LETRAS w h d", round(max(xs) - min(xs), 4), round(max(ys) - y0, 4), "tris", len(me.loop_triangles))
