import bpy, numpy as np, json, itertools
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
D = r'E:\tmp\mto-banda'
QUIEN = ['alejandro', 'diego', 'hector', 'manager']

def vivo(q):
    f = lambda n, t: np.fromfile(rf'{D}\sculpt\{q}-{n}.bin', t)
    return dict(pos=f('pos', np.float32).reshape(-1, 3), nor=f('nor', np.float32).reshape(-1, 3), uv=f('uv', np.float32).reshape(-1, 2),
                idx=f('idx', np.uint32).reshape(-1, 3), parte=f('parte', np.uint8))

def esculpido(q):
    me = bpy.data.objects[q + '_v5'].data
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co)
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    tv = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', tv)
    tl = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', tl)
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].uv.foreach_get('vector', uv)
    return co.reshape(-1, 3).astype(np.float64), tv.reshape(-1, 3), tl.reshape(-1, 3), uv.reshape(-1, 2)

def gorra_hector():
    """Héctor's cap was rebuilt after montaje.blend (blender/vivo_gorra.py): same vertex order, only the cap's positions move."""
    o = bpy.data.objects['hector_v5']; me = o.data
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=r'E:\Cursor Projects\MTO\blender\assets\reparto-v5\hector\gorra_d\hector_D_decal.fbx')
    nueva = max((x for x in bpy.data.objects if x not in antes and x.type == 'MESH'), key=lambda x: len(x.data.vertices))
    assert len(nueva.data.vertices) == len(me.vertices)
    a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a)
    b = a.copy(); nueva.data.vertices.foreach_get('co', b)
    mueve = np.abs(b - a).reshape(-1, 3).max(1) > 1e-6
    vn = np.empty_like(a); me.vertices.foreach_get('normal', vn)  # before the move
    propias = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', propias)
    me.vertices.foreach_set('co', b); me.update()
    lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv)
    geo = np.empty_like(a); me.vertex_normals.foreach_get('vector', geo)
    n = propias.reshape(-1, 3); g = geo.reshape(-1, 3)
    n[mueve[lv]] = g[lv[mueve[lv]]]  # the old relief logos' normals would bake back onto the flattened cap
    me.normals_split_custom_set(n)
    print('GORRA moved', int(mueve.sum()), flush=True)
