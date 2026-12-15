"""Carry the seat drop of blender/g63_nuevo.py (ASIENTO_BAJA) into a .blend that already holds the older car: the owner's placement file, a copy of
it, g63-rack.blend. The car's meshes are untouched in those files (same names, same vertex order as g63-listo.blend), so the vertices the drop
moved are found by comparing two g63_nuevo.py outputs (`--orig` run with ASIENTO_BAJA=0, `--bajado` the run with the drop) and the same
displacement is added here by vertex index. A mesh whose vertices are not the `--orig` ones (the car was edited) is skipped and reported.

  GPU=0 ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b <placement .blend (a copy)> --python-exit-code 1 \
    --python blender/g63_asientos_aplicar.py -- <out .blend (Windows)> --orig=<g63-listo-d0.blend> --bajado=<g63-listo-d12.blend>
"""
import bpy, sys
import numpy as np

A = sys.argv[sys.argv.index("--") + 1:]
SAL = A[0]
ORIG = next(a.split("=", 1)[1] for a in A if a.startswith("--orig="))
BAJADO = next(a.split("=", 1)[1] for a in A if a.startswith("--bajado="))
O = bpy.data.objects


def coords(me):
    a = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get("co", a)
    return a.reshape(-1, 3)


def leer(ruta, nombres):
    antes = set(bpy.data.meshes.keys())
    with bpy.data.libraries.load(ruta) as (src, dst):
        dst.meshes = [n for n in nombres if n in src.meshes]
    nuevos = {m.name: m for m in bpy.data.meshes if m.name not in antes}
    out = {n.split(".")[0] if n.rsplit(".", 1)[-1].isdigit() else n: coords(m) for n, m in nuevos.items()}
    for m in nuevos.values():
        bpy.data.meshes.remove(m)
    return out


nombres = [o.data.name for o in O if o.type == "MESH" and o.name.startswith("g63_") and not o.name.startswith("g63_rueda")]
o0, o1 = leer(ORIG, nombres), leer(BAJADO, nombres)
total = 0
for o in O:
    if o.type != "MESH" or o.data.name not in o0:
        continue
    n = o.data.name
    a, b = o0[n], o1[n]
    d = b - a
    mov = np.abs(d).max(1) > 1e-7
    if not mov.any():
        continue
    cur = coords(o.data)
    if cur.shape != a.shape or np.abs(cur - a).max() > 1e-4:
        print("ASIENTOS OMITIDO", o.name, "no es el coche de --orig:", cur.shape, a.shape, flush=True)
        continue
    cur[mov] += d[mov]
    o.data.vertices.foreach_set("co", cur.reshape(-1))
    o.data.update()
    total += int(mov.sum())
    print("ASIENTOS", o.name, "vertices movidos", int(mov.sum()), "bajada max", round(float(-d[mov, 2].min()), 4), "m", flush=True)
print("ASIENTOS total", total, flush=True)
bpy.ops.wm.save_as_mainfile(filepath=SAL, copy=False)
print("ASIENTOS guardado", SAL, flush=True)
