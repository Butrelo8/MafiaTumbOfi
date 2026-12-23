# blender -b montaje.blend --python hornear.py -- <rider...>
# Sculpt -> live mesh, both in the live file's bind space (ajuste.json): tangent normals (+Y) and short-range ambient occlusion,
# 2048, on the live UVs. The live mesh is rebuilt from the glb's own arrays (volcar.mjs) and is never exported again.
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from comun import *

SOLO = sys.argv[sys.argv.index('--') + 1:]
ajuste = json.load(open(rf'{D}\sculpt\ajuste.json'))
if 'hector' in SOLO: gorra_hector()

sc = bpy.context.scene
for o in list(sc.collection.all_objects):
    o.hide_render = True
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
for dev in prefs.devices: dev.use = dev.type == 'OPTIX'
sc.cycles.device = 'GPU'
if sc.world is None: sc.world = bpy.data.worlds.new('w')


def bajo(q):
    L = vivo(q)
    me = bpy.data.meshes.new(q + '_vivo')
    me.from_pydata(L['pos'].tolist(), [], L['idx'].tolist())
    uv = me.uv_layers.new(name='UVMap')
    lv = L['idx'].ravel()
    u = L['uv'][lv].astype(np.float32); u[:, 1] = 1 - u[:, 1]
    uv.uv.foreach_set('vector', u.ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.normals_split_custom_set_from_vertices(L['nor'].tolist())
    o = bpy.data.objects.new(q + '_vivo', me); sc.collection.objects.link(o)
    return o


def alto(q):
    a = ajuste[q]
    o = bpy.data.objects.new(q + '_alto', bpy.data.objects[q + '_v5'].data.copy()); sc.collection.objects.link(o)
    M = Matrix(a['R']).to_4x4()
    o.matrix_world = Matrix.Translation(a['t']) @ M @ Matrix.Scale(a['s'], 4)
    return o


for q in SOLO:
    t0 = time.time()
    lo, hi = bajo(q), alto(q)
    mat = bpy.data.materials.new(q + '_bake'); mat.use_nodes = True
    lo.data.materials.append(mat)
    nodo = mat.node_tree.nodes.new('ShaderNodeTexImage')
    mat.node_tree.nodes.active = nodo
    for o in sc.collection.all_objects: o.hide_render = o not in (lo, hi)
    for o in bpy.context.view_layer.objects: o.select_set(False)
    hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    for tipo, espacio, muestras, fondo, nombre in (('NORMAL', 'TANGENT', 4, (0.5, 0.5, 1, 1), 'n'), ('NORMAL', 'OBJECT', 4, (0.5, 0.5, 0.5, 1), 'no'), ('AO', 'TANGENT', 96, (1, 1, 1, 1), 'ao')):
        img = bpy.data.images.new(f'{q}-{nombre}', 2048, 2048, alpha=False)
        img.colorspace_settings.name = 'Non-Color'
        img.generated_color = fondo
        nodo.image = img
        sc.cycles.samples = muestras
        sc.world.light_settings.distance = 0.035  # metres: creases and contacts, nothing that depends on the pose
        bpy.ops.object.bake(type=tipo, use_selected_to_active=True, cage_extrusion=0.002, max_ray_distance=0.006,
                            margin=12, margin_type='EXTEND', use_clear=False, normal_space=espacio)
        img.filepath_raw = rf'{D}\bake\{q}-{nombre}.png'; img.file_format = 'PNG'; img.save()
    print('HORNEADO', q, round(time.time() - t0, 1), 's', flush=True)
    bpy.data.objects.remove(lo); bpy.data.objects.remove(hi)
