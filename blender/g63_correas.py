"""Lays the cargo straps again and softens the net's bends on the SHIPPED roof load, without the full chain: imports
public/vivo/parada-carga.glb (the load, rack and net as the page draws them), rebuilds carga_red_alien (g63_carga.correas_tensas) and carga_red
(its own rope lines, g63_carga.suavizar_red), checks them (g63_carga.medir) and writes a .blend and a GLB of just those two meshes, which
scripts/vivo-correas.mjs splices into camion_extras.glb.

  ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b --factory-startup --python-exit-code 1 --python blender/g63_correas.py -- <parada-carga.glb> <out dir> (Windows paths)
"""
import bpy, os, sys
from mathutils import Vector

ENT, SAL = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=ENT)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import g63_carga as G  # after the reset: it keeps the scene it was imported in

O = bpy.data.objects


def lineas_de_tubos(o):
    """The rope centrelines of the shipped net: faces joined by their edges make one tube, its rings are walked from one open end."""
    v = [o.matrix_world @ p.co for p in o.data.vertices]
    ids = {}
    soldado = [ids.setdefault(tuple(round(c, 4) for c in p), len(ids)) for p in v]
    punto = {j: v[i] for i, j in enumerate(soldado)}
    caras = [[soldado[i] for i in p.vertices] for p in o.data.polygons]
    caras = [c for c in caras if len(set(c)) == len(c)]
    padre = list(range(len(caras)))

    def raiz(i):
        while padre[i] != i:
            padre[i] = padre[padre[i]]
            i = padre[i]
        return i
    de_arista = {}
    for f, c in enumerate(caras):
        for a, b in zip(c, c[1:] + c[:1]):
            de_arista.setdefault((min(a, b), max(a, b)), []).append(f)
    for fs in de_arista.values():   # an edge with more than two faces is two ropes lying on each other: they stay two tubes
        if len(fs) == 2:
            padre[raiz(fs[1])] = raiz(fs[0])
    tubos = {}
    for f in range(len(caras)):
        tubos.setdefault(raiz(f), []).append(f)
    lineas = []
    for fs in tubos.values():
        vecinos, usos = {}, {}
        for f in fs:
            c = caras[f]
            for a, b in zip(c, c[1:] + c[:1]):
                vecinos.setdefault(a, set()).add(b)
                vecinos.setdefault(b, set()).add(a)
                k = (min(a, b), max(a, b))
                usos[k] = usos.get(k, 0) + 1
        abiertos = {}
        for (a, b), n in usos.items():
            if n == 1:
                abiertos.setdefault(a, set()).add(b)
                abiertos.setdefault(b, set()).add(a)
        inicio = [next(iter(abiertos))]
        for a in inicio:   # the whole boundary loop: the first ring
            inicio += [b for b in abiertos[a] if b not in inicio]
        anillo, vistos = set(inicio), set(inicio)
        linea = []
        print("TUBO caras", len(fs), "borde", len(abiertos), "primer anillo", len(inicio), flush=True)
        while anillo:
            if len(anillo) != 6:
                print("TUBO anillo", len(anillo), "en", tuple(round(c, 3) for c in punto[next(iter(anillo))]), "tras", len(linea), flush=True)
            linea.append(sum((punto[i] for i in anillo), Vector()) / len(anillo))
            anillo = {b for a in anillo for b in vecinos[a]} - vistos
            vistos |= anillo
        lineas.append(linea)
    return lineas


items = {o.name.split(".")[0]: o for o in O if o.type == "MESH" and o.name.startswith("k3_")}
alien = items.pop("k3_alien")
rg = G.geom_rack()
camion = O["camion"]
barras = [O[f"rack_barra{k}"] for k in range(3)]
red = O["carga_red"]
G.medir(items, alien, red, O["carga_red_alien"], barras, "antes")
lineas = lineas_de_tubos(red)
print("RED lineas", len(lineas), "puntos", sum(map(len, lineas)), "tris", sum(len(p.vertices) - 2 for p in red.data.polygons), flush=True)
solidos = [G.bvh_mundo(o) for o in (*items.values(), *barras, alien)]
O.remove(red, do_unlink=True)
suaves = G.suavizar_red(lineas, solidos, 0.014)
red = G.malla_red(suaves, camion, solidos)
red.name = red.data.name = "carga_red"
correas = G.correas_tensas(items, alien, red, rg, camion)
print("RED tris", sum(len(p.vertices) - 2 for p in red.data.polygons), "verts", len(red.data.vertices),
      "| CORREAS tris", sum(len(p.vertices) - 2 for p in correas.data.polygons), "verts", len(correas.data.vertices), flush=True)
G.medir(items, alien, red, correas, barras, "correas")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SAL, "correas.blend"), copy=True)
bpy.ops.object.select_all(action="DESELECT")
red.select_set(True)
correas.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(SAL, "correas.glb"), use_selection=True, export_format="GLB", export_yup=True, export_apply=False,
                          export_texcoords=False, export_vertex_color="MATERIAL")
print("CORREAS listo", SAL, flush=True)
