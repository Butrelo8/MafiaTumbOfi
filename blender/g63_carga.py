"""The roof load of the new G63 (2026-11-20 07:30 brief): two flight cases, two guitar cases, one of each bag, the donut and the alien.
Shared by blender/colocacion_g63_carga.py (the owner's placement file), blender/g63_rack.py (the live scene) and blender/g63_red_ajustar.py.
Needs no arguments: import it from a script that already has the rack bars (`rack_barra0-2`) in the scene.

  traer()            the four prepared pieces (blender/assets/carga-nueva/*.glb, from carga_preparar.py), one `k3_<name>` object each, at the
                     origin, centred on its box, scaled to the size in CARGA, with its decals joined in as a second material
  calcas(o, nombre)  the stickers of blender/props/carga_calcas.json glued on `o` (atlas: carga_atlas.py)
  layout(...)        the plan on the rack: world matrix of each piece
  tender(...)        the net over every piece but the alien (carga_red) and the alien's own straps (carga_red_alien)
  medir(...)         the checks of the brief: rope inside items, alien above the net, straps touching the alien, item/item and item/bar overlaps
"""
import bpy, bmesh, math, json, os
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

AQUI = os.path.dirname(os.path.abspath(__file__))
ACTIVOS = os.path.join(AQUI, "assets", "carga-nueva")
O = bpy.data.objects
sc = bpy.context.scene

# the prepared files (one per piece) and what goes on the roof: (name, piece, scale of the downloaded model)
PIEZAS = {"maleta": "maleta-12k.glb", "guitarra": "guitarra-5k.glb", "bolsa": "bolsa-5k.glb", "mochila": "mochila-9k.glb"}
CARGA = (("maleta_a", "maleta", 0.88), ("maleta_b", "maleta", 0.88), ("guitarra_a", "guitarra", 0.94), ("guitarra_b", "guitarra", 0.94),
         ("bolsa", "bolsa", 1.0), ("mochila", "mochila", 0.70))
CX = 1.72                               # the car's centre line
BARRA_ALTO = 0.034                      # g63_rack.BARRA_ALTO
HILO = 0.007                            # net rope radius
CINTA = (0.060, 0.005)                  # strap: width, thickness (a 60 mm ratchet strap: flat, it is seen almost edge-on from stop 3)
CORREA_COLOR = (0.62, 0.135, 0.022)     # linear: the old strap's orange (0.55, 0.12, 0.02), lifted by what the weave takes away
HERRAJE_COLOR = (0.085, 0.085, 0.095)   # ratchet and rail hooks: dark steel
DOBLEZ = 0.012                          # radius a taut strap bends with at a contact


def caja_vert(o):
    vs = [o.matrix_world @ v.co for v in o.data.vertices]
    return Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))), Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))


def activar(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


# ---------------------------------------------------------------- pieces
def traer():
    """-> {"k3_maleta_a": obj, ...}, each at the origin, unrotated, parentless, box-centred."""
    crudos = {}
    for pieza, glb in PIEZAS.items():
        antes = set(O)
        bpy.ops.import_scene.gltf(filepath=os.path.join(ACTIVOS, glb))
        nuevos = [o for o in O if o not in antes]
        malla = next(o for o in nuevos if o.type == "MESH")
        for o in nuevos:
            if o is not malla:
                O.remove(o, do_unlink=True)
        malla.parent = None
        malla.matrix_world = Matrix.Identity(4)
        crudos[pieza] = malla
    salida = {}
    usados = set()
    pendientes = []
    for nombre, pieza, esc in CARGA:       # every copy is taken before any scaling: Mesh.transform on a copy of a scaled mesh scales twice
        if pieza not in usados:
            o = crudos[pieza]
            usados.add(pieza)
        else:
            o = crudos[pieza].copy()
            o.data = crudos[pieza].data.copy()   # single-user: Mesh.transform compounds once per user
            sc.collection.objects.link(o)
        pendientes.append((nombre, pieza, o, esc))
    for nombre, pieza, o, esc in pendientes:
        o.data.transform(Matrix.Scale(esc, 4))
        o.name = o.data.name = "k3_" + nombre
        if pieza == "guitarra":   # the downloaded gig bag is white: the stickers' white die-cut border would vanish on it, so each one gets a colour
            m = o.data.materials[0].copy()
            m.name = "guitarra_" + nombre[-1]
            m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = {"a": (0.030, 0.030, 0.035, 1), "b": (0.20, 0.025, 0.035, 1)}[nombre[-1]]
            o.data.materials[0] = m
        o.rotation_mode = "XYZ"
        o.location = (0, 0, 0)
        salida[o.name] = o
    for k in ("a", "b"):   # the colouring above once never ran (it tested a stale loop variable): the build stops if a guitar case is not coloured
        assert salida["k3_guitarra_" + k].data.materials[0].name == "guitarra_" + k, "guitar case " + k + " lost its colour"
    return salida


# ---------------------------------------------------------------- stickers
def material_calcas():
    m = bpy.data.materials.get("calcas_atlas")
    if m:
        return m
    m = bpy.data.materials.new("calcas_atlas")
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(os.path.join(ACTIVOS, "tex", "calcas_atlas.png"))
    t.image.alpha_mode = "STRAIGHT"
    nt.links.new(t.outputs["Color"], p.inputs["Base Color"])
    nt.links.new(t.outputs["Alpha"], p.inputs["Alpha"])
    p.inputs["Roughness"].default_value = 0.35
    p.inputs["Specular IOR Level"].default_value = 0.6
    m.surface_render_method = "DITHERED"  # the page cuts it at alpha 0.5 (vivo-optimizar.mjs, MASK by name)
    return m


EJES = {  # face -> (normal, right, up) in the piece's local axes, as seen by someone looking at that face
    "+z": ((0, 0, 1), (1, 0, 0), (0, 1, 0)), "-z": ((0, 0, -1), (1, 0, 0), (0, -1, 0)),
    "-y": ((0, -1, 0), (1, 0, 0), (0, 0, 1)), "+y": ((0, 1, 0), (-1, 0, 0), (0, 0, 1)),
    "+x": ((1, 0, 0), (0, 1, 0), (0, 0, 1)), "-x": ((-1, 0, 0), (0, -1, 0), (0, 0, 1)),
}


def calcas(o, nombre, spec=None, atlas=None):
    """Glues each sticker of `nombre` (carga_calcas.json: [{id, cara, u, v, giro, esc}]) onto `o` (at the origin, unrotated): a grid the size of
    the sticker (carga_atlas.json), every vertex projected onto the surface along the face normal and lifted 1.2 mm, UVs on the atlas. The
    quads join `o`'s mesh as a material slot, so the sticker travels with the piece. Returns the number of stickers."""
    spec = spec or json.load(open(os.path.join(AQUI, "props", "carga_calcas.json"), encoding="utf8"))
    atlas = atlas or json.load(open(os.path.join(ACTIVOS, "tex", "calcas_atlas.json"), encoding="utf8"))
    lista = spec.get(nombre, [])
    if not lista:
        return 0
    bpy.context.view_layer.update()
    bvh = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
    lo, hi = caja_vert(o)
    c = (lo + hi) / 2
    ext = hi - lo
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    for s in lista:
        n, r, u = (Vector(v) for v in EJES[s["cara"]])
        a = atlas[s["id"]]
        w, h = a["w"] * s.get("esc", 1.0), a["h"] * s.get("esc", 1.0)
        g = math.radians(s.get("giro", 0))
        r2, u2 = r * math.cos(g) + u * math.sin(g), u * math.cos(g) - r * math.sin(g)
        # face centre on the bounding box, then slid by (u, v)
        cara = c + Vector(n[i] * ext[i] / 2 for i in range(3))
        centro = cara + r * s.get("u", 0) + u * s.get("v", 0)
        nx, ny = max(2, round(w / 0.035)), max(2, round(h / 0.035))
        verts = []
        for j in range(ny + 1):
            fila = []
            for i in range(nx + 1):
                p = centro + r2 * ((i / nx - 0.5) * w) + u2 * ((j / ny - 0.5) * h)
                hit, nor, _, _ = bvh.ray_cast(p + n * 0.10, -n, 0.30)
                q = (hit + nor * 0.0012) if hit else p
                fila.append(bm.verts.new(q))
            verts.append(fila)
        u0, v0, u1, v1 = a["uv"]
        for j in range(ny):
            for i in range(nx):
                f = bm.faces.new((verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]))
                for l, (ii, jj) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    l[uv].uv = (u0 + (u1 - u0) * ii / nx, v0 + (v1 - v0) * jj / ny)
                f.material_index = 0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("calcas_tmp")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material_calcas())
    d = bpy.data.objects.new("calcas_tmp", me)
    sc.collection.objects.link(d)
    if not o.data.materials or o.data.materials[-1] != me.materials[0]:
        o.data.materials.append(me.materials[0])
    bpy.ops.object.select_all(action="DESELECT")
    d.select_set(True)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.join()
    return len(lista)


# ---------------------------------------------------------------- the plan on the rack
def geom_rack():
    """Bars' y, the top of the bars and their x ends, read from rack_barra0-2 (present in the car and in the owner's file)."""
    bpy.context.view_layer.update()
    b = [caja_vert(O[f"rack_barra{k}"]) for k in range(3)]
    return {"ys": [(lo.y + hi.y) / 2 for lo, hi in b], "zb": b[0][1].z, "x0": b[0][0].x, "x1": b[0][1].x, "zt": b[0][1].z - 0.092}


def dim_local(o):
    vs = [v.co for v in o.data.vertices]
    return Vector((max(v.x for v in vs) - min(v.x for v in vs), max(v.y for v in vs) - min(v.y for v in vs), max(v.z for v in vs) - min(v.z for v in vs)))


def caja_en(o, M):
    vs = [M @ v.co for v in o.data.vertices]
    return Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))), Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))


def Mw(loc, rot=(0, 0, 0)):
    from mathutils import Euler
    return Matrix.Translation(Vector(loc)) @ Euler(rot, "XYZ").to_matrix().to_4x4()


def layout(props, rg, dona_caja, alien, variante=1):
    """World matrix of each new piece and of the alien. The flight cases lie lengthwise on the middle and front bars (each rests on two), side by
    side across the roof; a guitar case lies on the outer half of each; the alien lies on the pile, above the net's top, head forward (+y).
    variante picks where the bags stand: 1 the roof ahead of the pile, 2 the roof behind it, 3 on the flight cases beside the guitar cases.
    dona_caja: the donut's world box (his placement stays). Returns ({name: Matrix}, {name: world box})."""
    Z90 = (0, 0, math.pi / 2)
    d = {k: dim_local(o) for k, o in props.items()}
    ya = (rg["ys"][1] + rg["ys"][2]) / 2 - 0.04   # a little behind the middle of the two bars it rests on, to leave room ahead for the bags
    M, B = {}, {}

    def poner(n, loc, rot=(0, 0, 0)):
        M[n] = Mw(loc, rot)
        B[n] = caja_en(props[n] if n in props else alien, M[n])
    for n, lado in (("k3_maleta_a", -1), ("k3_maleta_b", 1)):
        w = d[n].y
        poner(n, (CX + lado * (w / 2 + 0.01), ya, rg["zb"] + d[n].z / 2 + 0.001), Z90)
    for n, ref, lado in (("k3_guitarra_a", "k3_maleta_a", -1), ("k3_guitarra_b", "k3_maleta_b", 1)):
        c = (B[ref][0] + B[ref][1]) / 2
        w, wr = d[n].y, B[ref][1].x - B[ref][0].x
        poner(n, (c.x + lado * (wr / 2 - w / 2 - 0.03), ya, B[ref][1].z + d[n].z / 2 + 0.003), Z90)
    ext_y = (min(B[k][0].y for k in B), max(B[k][1].y for k in B))
    zr = rg["zt"] + 0.002
    yf = rg["ys"][2] + 0.029 + 0.012    # ahead of the front bar (its half width 29 mm) on the roof panel
    if variante == 1:    # both bags side by side on the roof panel ahead of the pile
        for n, dx in (("k3_bolsa", -0.30), ("k3_mochila", 0.30)):
            poner(n, (CX + dx, yf + d[n].y / 2, zr + d[n].z / 2))
    elif variante == 2:  # the small bag behind the pile (between it and the donut), the backpack ahead
        poner("k3_bolsa", (CX - 0.30, ext_y[0] - 0.015 - d["k3_bolsa"].y / 2, zr + d["k3_bolsa"].z / 2))
        poner("k3_mochila", (CX + 0.30, yf + d["k3_mochila"].y / 2, zr + d["k3_mochila"].z / 2))
    else:                # both standing on the pile, on the flight cases' free inner half
        for n, ref, lado in (("k3_bolsa", "k3_maleta_a", 1), ("k3_mochila", "k3_maleta_b", -1)):
            c = (B[ref][0] + B[ref][1]) / 2
            poner(n, (c.x + lado * 0.16, ya, B[ref][1].z + d[n].z / 2 + 0.003))
    # alien: lengthwise on the pile, its underside 3 cm over the highest thing under its footprint (net rope + clearance)
    da = dim_local(alien)
    yaa = ya
    cajas_bajo = [B[k] for k in B]
    for _ in range(2):
        poner("k3_alien", (CX, yaa, 0), (-math.pi / 2, 0, 0))
        a = B["k3_alien"]
        tope = max((b[1].z for b in cajas_bajo if k_overlap(a, b) and b is not a), default=rg["zb"])
        tope = max(tope, dona_caja[1].z if k_overlap(a, dona_caja) else 0)
        zc = tope + 0.03 + da.y / 2
        poner("k3_alien", (CX, yaa, zc), (-math.pi / 2, 0, 0))
    return M, B


def k_overlap(a, b, m=0.0):
    return a[0].x < b[1].x - m and a[1].x > b[0].x + m and a[0].y < b[1].y - m and a[1].y > b[0].y + m


# ---------------------------------------------------------------- net and straps
def suavizar(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def altura(cajas, x, y, base, margen):
    z = base
    for a, b in cajas:   # measured from the box grown by 1 cm: the rope (7 mm) never runs through a wall
        d = math.hypot(max(a.x - 0.01 - x, 0, x - b.x - 0.01), max(a.y - 0.01 - y, 0, y - b.y - 0.01))
        z = max(z, base + (b.z + 0.012 - base) * suavizar(1 - d / margen))
    return z


def tubo(bm, pts, r, lados=6):
    anillos = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        n = t.cross(ref).normalized()
        b = t.cross(n).normalized()
        anillos.append([bm.verts.new(p + n * math.cos(2 * math.pi * k / lados) * r + b * math.sin(2 * math.pi * k / lados) * r) for k in range(lados)])
    for i in range(len(anillos) - 1):
        for k in range(lados):
            bm.faces.new((anillos[i][k], anillos[i][(k + 1) % lados], anillos[i + 1][(k + 1) % lados], anillos[i + 1][k]))


def malla(nombre, bm, color, padre):
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.get(color[0]) or bpy.data.materials.new(color[0])
    if not m.use_nodes:
        m.use_nodes = True
        p = m.node_tree.nodes["Principled BSDF"]
        p.inputs["Base Color"].default_value = (*color[1], 1)
        p.inputs["Roughness"].default_value = color[2]
    me.materials.append(m)
    o = bpy.data.objects.new(nombre, me)
    sc.collection.objects.link(o)
    o.parent = padre
    o.matrix_parent_inverse = padre.matrix_world.inverted() if padre else Matrix.Identity(4)
    return o


def malla_red(lineas, padre, solidos=()):
    """carga_red from the ropes' centrelines: round 7 mm tubes, smooth shaded (one vertex per ring point). Any vertex or edge middle of a tube
    that still ends up inside one of `solidos` (BVHs), or within 5 mm of its surface, goes out to 6 mm."""
    bm = bmesh.new()
    for linea in lineas:
        tubo(bm, linea, HILO)

    def fuera(t, p):
        hit, nor, _, d = t.find_nearest(p)
        dentro = _seis_rayos(t, p)
        if not dentro and d >= 0.0052:
            return None
        u = (hit - p) if dentro else (p - hit)
        return hit + (u.normalized() if u.length > 1e-9 else nor) * 0.006 - p
    bm.verts.ensure_lookup_table()
    for _ in range(4):
        movidos = 0
        for t in solidos:
            for verts in [(v,) for v in bm.verts] + [tuple(e.verts) for e in bm.edges]:
                paso = fuera(t, sum((v.co for v in verts), Vector()) / len(verts))
                if paso is not None:
                    movidos += 1
                    for v in verts:
                        v.co += paso
        if not movidos:
            break
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    return malla("carga_red", bm, ("web_red_cuerda", (0.05, 0.05, 0.05), 0.8), padre)


def tender(cajas, alien_obj, rg, padre, paso=0.22):
    """cajas: {name: (lo, hi)} world boxes of every netted piece (everything but the alien). Replaces carga_red (rope 7 mm, 22 cm cells over the
    union of the pieces' footprints + 2 cm, hugging each piece's sides) and carga_red_alien (two 4 cm straps across the alien, over the pile,
    anchored on the middle and front bars just outside the pile). Returns (net, straps)."""
    for n in ("carga_red", "carga_red_alien"):
        v = O.get(n)
        if v:
            me = v.data
            O.remove(v, do_unlink=True)
            bpy.data.meshes.remove(me)
    bx = list(cajas.values())
    x0 = min(a.x for a, b in bx) - 0.02; x1 = max(b.x for a, b in bx) + 0.02
    y0 = min(a.y for a, b in bx) - 0.02; y1 = max(b.y for a, b in bx) + 0.02
    base = rg["zb"] + 0.008
    n, m = max(2, round((x1 - x0) / paso)), max(2, round((y1 - y0) / paso))
    bm = bmesh.new()
    lineas = [("x", x0 + (x1 - x0) * i / n) for i in range(n + 1)] + [("y", y0 + (y1 - y0) * j / m) for j in range(m + 1)]
    for tipo, v in lineas:
        L = int(((y1 - y0) if tipo == "x" else (x1 - x0)) / 0.04)
        pts = [Vector((v, y0 + (y1 - y0) * k / L, 0)) if tipo == "x" else Vector((x0 + (x1 - x0) * k / L, v, 0)) for k in range(L + 1)]
        for p in pts:
            p.z = altura(bx, p.x, p.y, base, 0.035)
        tubo(bm, pts, HILO)
    red = malla("carga_red", bm, ("web_red_cuerda", (0.05, 0.05, 0.05), 0.8), padre)
    correas = correas_tensas({k: O[k] for k in cajas}, alien_obj, red, rg, padre)
    return red, correas


# ---------------------------------------------------------------- the straps: a taut webbing over what is really there
def _envolvente(pts):
    """Upper convex hull of (x, z) points, sorted by x: the line a taut string takes over them from the first to the last."""
    h = []
    for x, z in sorted(pts):
        while len(h) > 1 and (h[-1][0] - h[-2][0]) * (z - h[-2][1]) - (h[-1][1] - h[-2][1]) * (x - h[-2][0]) >= 0:
            h.pop()
        h.append((x, z))
    return h


def _trayecto(bvhs, vertices, y_de_x, xa, xb, za):
    """The strap's centreline from (xa, za) to (xb, za), [(x, z)]: the heights under its whole width are raycast on the real meshes, each sample is
    a disc of radius DOBLEZ whose top lies half a thickness + 4 mm over it, and the string is pulled tight over the discs, so it touches the highest
    things, runs straight between them and bends round at each contact."""
    w, c = CINTA[0], CINTA[1] / 2 + 0.004   # 4 mm: _redondear() takes most of it back at the corners, so the strap presses on what it crosses
    nube = [(xa, za), (xb, za)]
    altos = [(v.x, v.z) for v in vertices if xa < v.x < xb and abs(v.y - y_de_x(v.x)) <= w / 2]
    for i in range(int((xb - xa) / 0.004) + 1):
        x = xa + i * 0.004
        y = y_de_x(x)
        for q in range(13):
            for t in bvhs:
                hit = t.ray_cast(Vector((x, y + (q / 12 - 0.5) * w, 4.0)), Vector((0, 0, -1)))[0]
                if hit:
                    altos.append((x, hit.z))
    tope = {}
    for x, z in altos:
        k = round(x / 0.001)
        tope[k] = max(z, tope.get(k, z))
    for k0, h in tope.items():
        x = k0 * 0.001
        for k in range(17):
            a = math.pi * k / 16
            px = x + DOBLEZ * math.cos(a)
            if xa + DOBLEZ < px < xb - DOBLEZ:   # the first 15 mm at each end belong to the hook on the bar
                nube.append((px, h + c - DOBLEZ + DOBLEZ * math.sin(a)))
    return _envolvente(nube)


def _muestrear(linea, paso):
    """A polyline [(x, z)] resampled: points closer than 6 mm merge, no segment longer than `paso`."""
    limpia = [linea[0]]
    for p in linea[1:-1]:
        if math.dist(p, limpia[-1]) > 0.006:
            limpia.append(p)
    limpia.append(linea[-1])
    sal = [limpia[0]]
    for a, b in zip(limpia, limpia[1:]):
        n = max(1, math.ceil(math.dist(a, b) / paso))
        sal += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
    return sal


def _redondear(linea, vueltas=3):
    """The path resampled every centimetre and its corners averaged out, ends kept: a short soft bend at each contact, the spans between them left straight."""
    pts = _muestrear(linea, 0.010)
    for _ in range(vueltas):
        pts = [pts[0]] + [((a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4) for a, b, c in zip(pts, pts[1:], pts[2:])] + [pts[-1]]
    return pts


def _marcos(pts):
    """(tangent, width direction, outward normal) at every point of a strap path that runs toward +x."""
    sal = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        lado = Vector((0, 1, 0))
        lado = (lado - t * lado.dot(t)).normalized()
        n = t.cross(lado).normalized()
        if n.z < -0.5:
            n = -n
        sal.append((t, lado, n))
    return sal


def _tira(vs, fs, cols, filas, color_de):
    """Quads between consecutive rows of points (all the same length); color_de(row, column) -> rgb."""
    base = len(vs)
    n = len(filas[0])
    for i, fila in enumerate(filas):
        vs.extend(fila)
        cols.extend(color_de(i, j) for j in range(n))
    for i in range(len(filas) - 1):
        for j in range(n - 1):
            a = base + i * n + j
            fs.append((a, a + n, a + n + 1, a + 1))


def _cinta_plana(vs, fs, cols, pts, ancho, grueso, color, tejido=False):
    """A flat ribbon along pts: the face with its weave (ribs and edges darker, a checker between rows and lanes), the back and the two thin edges."""
    m = _marcos(pts)
    carriles = (-1, -0.80, -0.45, -0.20, 0.20, 0.45, 0.80, 1) if tejido else (-1, 1)
    tono = (0.76, 1.0, 0.84, 1.0, 1.0, 0.84, 1.0, 0.76)

    def punto(i, u, s):
        return pts[i] + m[i][1] * (u * ancho / 2) + m[i][2] * (s * grueso / 2)

    def color_de(i, j):
        f = tono[j] * (1.08 if (i + j) % 2 else 0.92) if tejido else 1.0
        return tuple(min(1.0, c * f) for c in color)
    n = range(len(pts))
    _tira(vs, fs, cols, [[punto(i, u, 1) for u in carriles] for i in n], color_de)
    oscuro = tuple(c * 0.82 for c in color)   # back and edges: the same orange, a little darker
    for fila in ([[punto(i, 1, -1), punto(i, -1, -1)] for i in n], [[punto(i, -1, -1), punto(i, -1, 1)] for i in n],
                 [[punto(i, 1, 1), punto(i, 1, -1)] for i in n]):
        _tira(vs, fs, cols, fila, lambda i, j: oscuro)


def _caja(vs, fs, cols, centro, ejes, medidas, color):
    """A box centred on `centro` with its three axes `ejes` and full sizes `medidas`; every face has its own vertices (hard edges)."""
    a, b, c = (e * (m / 2) for e, m in zip(ejes, medidas))
    for n, u, v in ((a, b, c), (-a, c, b), (b, c, a), (-b, a, c), (c, a, b), (-c, b, a)):
        base = len(vs)
        vs.extend([centro + n - u - v, centro + n + u - v, centro + n + u + v, centro + n - u + v])
        cols.extend([color] * 4)
        fs.append((base, base + 1, base + 2, base + 3))


def _trinquete(vs, fs, cols, p, t, lado, n):
    """A ratchet buckle on the strap at p (tangent t, width direction lado, outward n): two side plates, the spool between them and the raised handle."""
    acero = HERRAJE_COLOR
    for s in (-1, 1):
        _caja(vs, fs, cols, p + lado * s * (CINTA[0] / 2 + 0.006) + n * 0.010, (t, lado, n), (0.085, 0.007, 0.022), acero)
    _caja(vs, fs, cols, p + t * 0.012 + n * 0.012, (t, lado, n), (0.022, CINTA[0] + 0.012, 0.018), acero)
    a = math.radians(14)
    t2, n2 = t * math.cos(a) + n * math.sin(a), n * math.cos(a) - t * math.sin(a)
    _caja(vs, fs, cols, p - t * 0.018 + n * 0.028, (t2, lado, n2), (0.080, CINTA[0] + 0.004, 0.006), tuple(x * 1.7 for x in acero))
    _caja(vs, fs, cols, p - t * 0.058 + n * 0.018, (t2, lado, n2), (0.018, CINTA[0] + 0.016, 0.012), tuple(x * 0.6 for x in acero))


def correas_tensas(piezas, alien_obj, red, rg, padre):
    """carga_red_alien: one 50 mm strap over the load at the middle and at the front bar. Each runs from a hook on one end of the bar over the net, the
    cases and the alien to the other end, pulled tight (_trayecto), with a ratchet on one side. The front one hooks on its bar and runs over the load a
    little behind it, so its whole width stays on the flight cases. Returns the object: one mesh, one material, the colours in its vertices."""
    bpy.context.view_layer.update()
    bajo = (*piezas.values(), alien_obj, red, *(O[f"rack_barra{k}"] for k in range(3)))
    bvhs = [bvh_mundo(o) for o in bajo]
    vertices = [o.matrix_world @ v.co for o in bajo for v in o.data.vertices]
    frente = min(caja_vert(o)[1].y for k, o in piezas.items() if "maleta" in k)
    x0, x1, zb = rg["x0"], rg["x1"], rg["zb"]
    xa, xb, za = x0 + 0.012, x1 - 0.012, zb + CINTA[1] / 2 + 0.001
    vs, fs, cols = [], [], []
    for yb, lado_trinquete in ((rg["ys"][1], 1), (rg["ys"][2], 0)):
        dentro = min(yb, frente - 0.045)
        y_de_x = lambda x: yb + (dentro - yb) * suavizar((x - xa) / 0.14) * suavizar((xb - x) / 0.14)
        linea = _trayecto(bvhs, vertices, y_de_x, xa, xb, za)
        print("CORREA", f"y {yb:.3f} -> {dentro:.3f}", "spans (m):", [round(math.dist(a, b), 3) for a, b in zip(linea, linea[1:]) if math.dist(a, b) > 0.05], flush=True)
        suave = _redondear(linea)
        suave = suave[::2] + ([] if len(suave) % 2 else [suave[-1]])
        pts = [Vector((x, y_de_x(x), z)) for x, z in suave]
        _cinta_plana(vs, fs, cols, pts, *CINTA, CORREA_COLOR, tejido=True)
        for sx, borde in ((-1, x0), (1, x1)):   # the hook: from the strap's end round the bar's end to under it
            gancho = [Vector((borde + sx * dx, yb, zb + dz)) for dx, dz in ((-0.026, 0.009), (-0.010, 0.009), (0.004, 0.007), (0.009, -0.002), (0.009, -0.032), (0.003, -0.041), (-0.018, -0.041))]
            _cinta_plana(vs, fs, cols, gancho if sx > 0 else gancho[::-1], 0.034, 0.005, HERRAJE_COLOR)
        # the ratchet: on the first straight run of the chosen side, 45 % of the way from the hook to the first contact
        a, b = (linea[0], linea[1]) if lado_trinquete == 0 else (linea[-1], linea[-2])
        x, z = a[0] + (b[0] - a[0]) * 0.45, a[1] + (b[1] - a[1]) * 0.45
        t = Vector((b[0] - a[0], 0, b[1] - a[1])).normalized()
        n = Vector((-t.z, 0, t.x))
        if n.x * (1 if lado_trinquete else -1) < 0:
            n = -n
        _trinquete(vs, fs, cols, Vector((x, y_de_x(x), z)), t, Vector((0, 1, 0)), n)
    v = O.get("carga_red_alien")
    if v:
        O.remove(v, do_unlink=True)
    me = bpy.data.meshes.new("carga_red_alien")
    me.from_pydata([tuple(p) for p in vs], [], fs)
    capa = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    capa.data.foreach_set("color", [c for col in cols for c in (*col, 1.0)])
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(35))
    me.materials.append(material_correa())
    o = bpy.data.objects.new("carga_red_alien", me)
    sc.collection.objects.link(o)
    o.parent = padre
    o.matrix_parent_inverse = padre.matrix_world.inverted() if padre else Matrix.Identity(4)
    return o


def material_correa():
    """web_correa: matte fabric, its base colour from the mesh's vertex colours (the weave, the edges and the steel of the hardware)."""
    m = bpy.data.materials.get("web_correa") or bpy.data.materials.new("web_correa")
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    c = nt.nodes.new("ShaderNodeVertexColor")
    c.layer_name = "Color"
    nt.links.new(c.outputs["Color"], p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = 0.9
    p.inputs["Metallic"].default_value = 0.0
    return m


# ---------------------------------------------------------------- the net's bends
def suavizar_red(lineas, solidos, minimo, vueltas=6):
    """lineas: the ropes' centrelines. Rounds the stiff, angular bends and keeps the layout: points two ropes share (closer than 3 mm) stay shared,
    rope ends stay where they hook, a few passes of neighbour averaging (kept `minimo` off `solidos`), then a midpoint on the curve wherever a rope
    still turns more than 12 degrees. Returns the new centrelines."""
    nodos, vecinos, fijos, ids, celdas = [], [], set(), [], {}
    for linea in lineas:
        fila = []
        for p in linea:
            c = tuple(int(math.floor(x / 0.003)) for x in p)
            i = next((j for dx in (-1, 0, 1) for dy in (-1, 0, 1) for dz in (-1, 0, 1) for j in celdas.get((c[0] + dx, c[1] + dy, c[2] + dz), ())
                      if (nodos[j] - p).length < 0.003), None)
            if i is None:
                i = len(nodos)
                nodos.append(p.copy())
                vecinos.append(set())
                celdas.setdefault(c, []).append(i)
            if not fila or fila[-1] != i:
                fila.append(i)
        for a, b in zip(fila, fila[1:]):
            vecinos[a].add(b)
            vecinos[b].add(a)
        fijos.update((fila[0], fila[-1]))
        ids.append(fila)
    for _ in range(vueltas):
        nuevos = list(nodos)
        for i, p in enumerate(nodos):
            if i not in fijos and vecinos[i]:
                medio = sum((nodos[j] for j in vecinos[i]), Vector()) / len(vecinos[i])
                nuevos[i] = _fuera(solidos, p.lerp(medio, 0.5), minimo)
        nodos = nuevos
    sal = []
    for fila in ids:
        pts = [nodos[i] for i in fila]
        dobla = [0.0] + [(pts[k] - pts[k - 1]).angle(pts[k + 1] - pts[k], 0.0) for k in range(1, len(pts) - 1)] + [0.0]
        linea = [pts[0]]
        for k in range(len(pts) - 1):
            if max(dobla[k], dobla[k + 1]) > math.radians(12):
                p0, p1, p2, p3 = pts[max(k - 1, 0)], pts[k], pts[k + 1], pts[min(k + 2, len(pts) - 1)]
                linea.append(_fuera(solidos, (-p0 + 9 * p1 + 9 * p2 - p3) / 16, minimo))
            linea.append(pts[k + 1])
        for _ in range(3):   # a chord that passes close to a sharp edge: its middle goes back out too
            fina = [linea[0]]
            for q in linea[1:]:
                medio = (fina[-1] + q) / 2
                fuera = _fuera(solidos, medio.copy(), minimo)
                if (fuera - medio).length > 5e-4 and (fina[-1] - q).length > 0.008:
                    fina.append(fuera)
                fina.append(q)
            linea = fina
        sal.append(linea)
    return sal


# ---------------------------------------------------------------- the checks of the brief
def bvh_mundo(o):
    return BVHTree.FromPolygons([o.matrix_world @ v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons])


def medir(items, alien, red, correas, barras, titulo=""):
    """Prints and returns the numbers: rope vertices inside any netted piece, alien above the net, straps to the alien, overlaps."""
    bpy.context.view_layer.update()
    r = {}
    vs = [red.matrix_world @ v.co for v in red.data.vertices]
    vs += [red.matrix_world @ ((red.data.vertices[a].co + red.data.vertices[b].co) / 2) for a, b in (e.vertices for e in red.data.edges)]
    dentro, en_caja = {}, {}
    for k, o in items.items():
        t = bvh_mundo(o)
        lo, hi = caja_vert(o)
        c = cb = 0
        for v in vs:
            cerca = lo.x - 0.02 < v.x < hi.x + 0.02 and lo.y - 0.02 < v.y < hi.y + 0.02 and lo.z - 0.02 < v.z < hi.z + 0.02
            if lo.x + 0.005 < v.x < hi.x - 0.005 and lo.y + 0.005 < v.y < hi.y - 0.005 and lo.z + 0.005 < v.z < hi.z - 0.005:
                cb += 1   # inside the piece's bounding box (5 mm in): only informative, a draped net can sit in the box of a round piece
            # inside the mesh (a ray hits it in all six directions), or closer to its surface than the rope's own radius: the rope would be through it
            if cerca and (_seis_rayos(t, v) or t.find_nearest(v)[3] < HILO * 0.7):
                c += 1
        dentro[k] = c
        en_caja[k] = cb
    r["cuerda_dentro"] = dentro
    # the straps (hardware included): no sample of a face (corners, edge midpoints, centre) inside a piece, no face of theirs crossing a piece or a rope
    mc = []
    for p in correas.data.polygons:
        q = [correas.matrix_world @ correas.data.vertices[i].co for i in p.vertices]
        mc += q + [(a + b) / 2 for a, b in zip(q, q[1:] + q[:1])] + [sum(q, Vector()) / len(q)]
    tc = bvh_mundo(correas)
    solidas = {k: bvh_mundo(o) for k, o in {**items, "k3_alien": alien}.items()}
    r["correa_dentro"] = {k: sum(1 for v in mc if _seis_rayos(t, v)) for k, t in solidas.items()}
    r["correa_cruza"] = {k: len(tc.overlap(t)) for k, t in {**solidas, "carga_red": bvh_mundo(red)}.items()}
    r["cuerda_en_caja"] = en_caja
    # net vs pieces: nearest rope point clear of the surface (>= 1 mm); counts rope vertices closer than the rope radius
    tr = BVHTree.FromPolygons(vs[:len(red.data.vertices)], [p.vertices[:] for p in red.data.polygons])
    # alien above the net: no net above any alien vertex (ray up), and the smallest gap to the net below
    va = [alien.matrix_world @ v.co for v in alien.data.vertices]
    arriba = sum(1 for v in va[::3] if tr.ray_cast(v, Vector((0, 0, 1)))[0] is not None)
    huecos = [v.z - h.z for v in va[::3] for h in [tr.ray_cast(v, Vector((0, 0, -1)))[0]] if h is not None]
    r["alien_red_encima"] = arriba
    r["alien_hueco_min_m"] = round(min(huecos), 4) if huecos else None
    ta = bvh_mundo(alien)
    vc = [correas.matrix_world @ v.co for v in correas.data.vertices]
    ds = [ta.find_nearest(v)[3] for v in vc]
    r["correa_a_alien_min_m"] = round(min(ds), 4)
    r["correa_a_alien_tocan"] = sum(1 for d in ds if d < 0.012)
    r["correa_dentro_alien"] = sum(1 for d in ds if d < 0.002)
    sol = {k: bvh_mundo(o) for k, o in {**items, "k3_alien": alien}.items()}
    barr = {b.name: bvh_mundo(b) for b in barras}
    cruces = {}
    ks = list(sol)
    for i in range(len(ks)):
        for j in range(i + 1, len(ks)):
            c = len(sol[ks[i]].overlap(sol[ks[j]]))
            if c:
                cruces[f"{ks[i]}~{ks[j]}"] = c
        for b, tb in barr.items():
            c = len(sol[ks[i]].overlap(tb))
            if c:
                cruces[f"{ks[i]}~{b}"] = c
    r["cruces"] = cruces
    print("CARGA medir", titulo, json.dumps(r), flush=True)
    return r


# ---------------------------------------------------------------- the net and the straps as cloth (2026-11-20, owner 09:29: "act as an IRL net")
SIM_SUB = 4             # simulation cells per net cell: the cloth grid is 22 cm / 4 = 5.5 cm, fine enough that no collider slips between its vertices
HOLGURA = 1.03          # slack of the net's ropes over their cut length: it hangs a little between the pieces and never stretches


def _seis_rayos(bvh, p):
    """True when p is enclosed: a ray in each of the six axis directions hits the mesh (robust to the holes and flipped normals of the downloaded pieces)."""
    return all(bvh.ray_cast(p, Vector(d))[0] is not None for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)))


def _solido(o, margen):
    """(bvh, box lo, box hi, margin) of a collider in world space: a point is kept `margen` off its surface."""
    lo, hi = caja_vert(o)
    return bvh_mundo(o), lo, hi, margen


def _colisionar(P0, P, w, solidos):
    """Keeps every free point of P (moved from P0, which was outside every solid) `margen` off every solid: a path that crosses a surface stops at it,
    a point closer than the margin goes straight out from the nearest surface point. Works on the numpy array P in place; returns the contact flags."""
    contacto = np.zeros(len(P), bool)
    for t, lo, hi, m in solidos:
        cerca = np.all((P > np.array(lo) - m - 0.05) & (P < np.array(hi) + m + 0.05), axis=1) & (w > 0)
        for i in np.nonzero(cerca)[0]:
            p0, p1 = Vector(P0[i]), Vector(P[i])
            d = p1 - p0
            L = d.length
            if L > 1e-9:
                loc, nor, _, _ = t.ray_cast(p0, d / L, L)
                if loc is not None:   # crossed the surface between the two positions: back to the near side
                    if nor.dot(p0 - loc) < 0:
                        nor = -nor
                    p1 = loc + nor * m
                    contacto[i] = True
            loc, nor, _, dist = t.find_nearest(p1, m)
            if loc is not None:
                u = p1 - loc
                p1 = loc + (u.normalized() if u.length > 1e-9 else nor) * m
                contacto[i] = True
            P[i] = (p1.x, p1.y, p1.z)
    return contacto


def _relajar(pts, aristas, pines, solidos, suelo=None, holgura=1.0, pasos=2500, etiqueta=""):
    """Ropes as position-based dynamics: `pts` (Vectors, all outside `solidos`), `aristas` (i, j) ropes that may go slack but never longer than their starting
    length * holgura, `pines` held where they start, gravity, velocity damping, collisions with `solidos` [(bvh, lo, hi, margin)] and, for a strap, a `suelo`
    (per point minimum z). Steps until 40 steps in a row each moved the points under 0.1 mm on average over the last 10 (settled) or `pasos`. Returns (positions, mean move
    over the last 10 steps in mm, largest in mm, steps run)."""
    n = len(pts)
    P = np.array([tuple(p) for p in pts], float)
    ia = np.array([a for a, b in aristas]); ib = np.array([b for a, b in aristas])
    R = np.linalg.norm(P[ia] - P[ib], axis=1) * holgura
    w = np.ones(n)
    w[list(pines)] = 0.0
    usado, color = {}, []   # edge colouring: no two edges of one colour share a point, so each colour is relaxed in one vectorised pass
    for a, b in aristas:
        c = 0
        while c in usado.get(a, ()) or c in usado.get(b, ()):
            c += 1
        usado.setdefault(a, set()).add(c)
        usado.setdefault(b, set()).add(c)
        color.append(c)
    color = np.array(color)
    grupos = [np.nonzero(color == c)[0] for c in range(color.max() + 1)]
    V = np.zeros_like(P)
    dt, g, amort = 1 / 60, 9.81, 0.90
    hist, quietos = [], 0
    for paso in range(1, pasos + 1):
        P0 = P.copy()
        V[:, 2] -= g * dt
        V *= amort
        P = P0 + V * w[:, None] * dt
        for ronda in range(3):
            for _ in range(12):
                for gr in grupos:
                    a, b = ia[gr], ib[gr]
                    d = P[b] - P[a]
                    L = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
                    c = (np.maximum(L - R[gr], 0) / L)[:, None] * d
                    wa, wb = w[a][:, None], w[b][:, None]
                    s = np.maximum(wa + wb, 1e-9)
                    P[a] += c * wa / s
                    P[b] -= c * wb / s
            contacto = _colisionar(P0, P, w, solidos)
            if suelo is not None:
                P[:, 2] = np.maximum(P[:, 2], suelo)
        V = (P - P0) / dt
        V[contacto] *= 0.5
        hist = (hist + [P.copy()])[-11:]
        if paso % 100 == 0 or paso == 1:
            dm = np.linalg.norm(hist[-1] - hist[0], axis=1) * 1000
            print("SIM", etiqueta, "paso", paso, "z mean", round(float(P[:, 2].mean()), 3), "move/10 mean", round(float(dm.mean()), 3), "mm max", round(float(dm.max()), 1), flush=True)
        quietos = quietos + 1 if len(hist) == 11 and np.linalg.norm(hist[-1] - hist[0], axis=1).mean() < 0.0001 else 0
        if quietos >= 40:   # 40 steps in a row under 0.1 mm: not a pause on the way
            break
    dm = np.linalg.norm(hist[-1] - hist[0], axis=1) * 1000
    return [Vector(p) for p in P], float(dm.mean()), float(dm.max()), paso


def _fuera(bvhs, p, minimo):
    """p out of every solid to `minimo` from its surface: an enclosed point (a hole or flipped normals of a downloaded model) goes straight up until free,
    then the nearest-surface push, all solids in turn until none moves it."""
    for _ in range(8):
        movido = False
        for t in bvhs:
            for _ in range(80):
                if not _seis_rayos(t, p):
                    break
                p = p + Vector((0, 0, 0.01))
                movido = True
            hit, nor, _, d = t.find_nearest(p)
            if hit is not None and d < minimo:
                u = p - hit
                p = hit + (u.normalized() if u.length > 1e-9 else nor) * minimo
                movido = True
        if not movido:
            break
    return p


def tender_fisica(piezas, alien_obj, rg, padre, paso=0.22):
    """Same job and result as tender(), but the net is settled by a physical relaxation (a position-based rope net: ropes never stretch past their
    cut length, may go slack, gravity, contact with the solids) instead of laid by formula. `piezas` {name: object} (everything but the alien) are the
    colliders, the roof and the three bars too, and the alien is a ceiling over the net. The net starts as a tent over the pieces (rim 10 cm outside,
    cut 3 % slack), is held at the rack's hooks (the six points where the side edges meet the bars) and falls until it rests on the pieces and sags between
    them; it is stepped until settled. The ropes are the grid lines every SIM_SUB cells. The two straps are correas_tensas(). Returns (net, straps) like tender()."""
    for n in ("carga_red", "carga_red_alien"):
        v = O.get(n)
        if v:
            me = v.data
            O.remove(v, do_unlink=True)
            bpy.data.meshes.remove(me)
    bpy.context.view_layer.update()
    bx = [caja_vert(o) for o in piezas.values()]
    cola = 0.10                              # the net's rim lies this far outside the pieces: where the tent reaches down to the hooks on the bars' ends
    x0 = min(a.x for a, b in bx) - cola; x1 = max(b.x for a, b in bx) + cola
    y0 = min(a.y for a, b in bx) - cola; y1 = max(b.y for a, b in bx) + cola
    base = rg["zb"] + 0.008
    n, m = max(2, round((x1 - x0) / paso)), max(2, round((y1 - y0) / paso))
    N, M = n * SIM_SUB, m * SIM_SUB
    idx = lambda i, j: j * (N + 1) + i
    pts = [Vector((x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * j / M, 0)) for j in range(M + 1) for i in range(N + 1)]
    for p in pts:
        p.z = altura(bx, p.x, p.y, base, cola) + 0.015   # a taut cargo net: a tent from the tops down to the rim, not hugging the walls
    aristas = [(idx(i, j), idx(i + 1, j)) for j in range(M + 1) for i in range(N)] + [(idx(i, j), idx(i, j + 1)) for j in range(M) for i in range(N + 1)]
    pines = []
    for yb in rg["ys"]:                       # the hooks: the side edges' vertices nearest to each bar, at the bars' top
        j = min(range(M + 1), key=lambda j: abs(y0 + (y1 - y0) * j / M - yb))
        for i in (0, N):
            pines.append(idx(i, j))
            pts[idx(i, j)].z = base
    # the roof as a plane under everything, the pieces, the bars and the alien as solids
    suelo_me = bpy.data.meshes.new("sim_suelo")
    suelo_me.from_pydata([(x0 - 1, y0 - 1, rg["zt"]), (x1 + 1, y0 - 1, rg["zt"]), (x1 + 1, y1 + 1, rg["zt"]), (x0 - 1, y1 + 1, rg["zt"])], [], [(0, 1, 2, 3)])
    suelo = bpy.data.objects.new("sim_suelo", suelo_me)
    sc.collection.objects.link(suelo)
    bpy.context.view_layer.update()
    ta = bvh_mundo(alien_obj)
    duros = [bvh_mundo(o) for o in piezas.values()] + [bvh_mundo(O[f"rack_barra{k}"]) for k in range(3)] + [bvh_mundo(suelo)]
    libre = 0.014                             # centreline off a piece: the rope's radius 7 mm + 7 mm (medir counts anything closer than 0.7 of the radius)
    for i, p in enumerate(pts):               # start state outside every solid: under the alien's underside, over the pieces
        if i in pines:
            continue
        hit = ta.ray_cast(Vector((p.x, p.y, rg["zt"] - 0.5)), Vector((0, 0, 1)))[0]
        if hit is not None and p.z > hit.z - 0.012:
            p.z = hit.z - 0.012
        p.z = _fuera(duros, p, libre).z
    cols = [_solido(o, libre) for o in piezas.values()] + [_solido(O[f"rack_barra{k}"], libre) for k in range(3)] + [_solido(suelo, libre)]
    cols.append((ta, *caja_vert(alien_obj), 0.012))
    fin, mov, mx, pasos = _relajar(pts, aristas, pines, cols, holgura=HOLGURA, etiqueta="red")
    O.remove(suelo, do_unlink=True)
    bpy.data.meshes.remove(suelo_me)
    print("SIM red", f"{N + 1}x{M + 1} vertices, {len(pines)} hooks, {pasos} steps, mean move in the last 10 {mov:.3f} mm, largest {mx:.3f} mm", flush=True)
    solidos = duros[:-1]
    lineas = [[fin[idx(i, j)] for j in range(M + 1)] for i in range(0, N + 1, SIM_SUB)] + [[fin[idx(i, j)] for i in range(N + 1)] for j in range(0, M + 1, SIM_SUB)]
    cuerdas = []
    for linea in lineas:
        sal = []
        for k, p in enumerate(linea):
            q = _fuera(solidos, p.copy(), libre)
            if k:   # a midpoint where the chord between two samples passes close to a solid (a sharp edge): put it back out
                mid = _fuera(solidos, (sal[-1] + q) / 2, libre)
                if (mid - (sal[-1] + q) / 2).length > 1e-4:
                    sal.append(mid)
            sal.append(q)
        cuerdas.append(sal)
    red = malla_red(suavizar_red(cuerdas, solidos + [ta], libre), padre, solidos + [ta])
    correas = correas_tensas(piezas, alien_obj, red, rg, padre)
    return red, correas
