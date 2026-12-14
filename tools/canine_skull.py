"""Reduce the Canine Head Atlas skull for the game's Lab study view.

Run:  blender -b -P tools/canine_skull.py -- <atlas>/assets/skull.glb assets/canine/skull.glb [ratio]

The source is 15 named meshes (14 bone regions + mandible), positions only, 326k triangles, 6 MB.
All regions are joined and welded so the decimation cannot open cracks along region borders, collapsed to
`ratio` of the triangles, split back into the named regions, and written with 16-bit positions
(KHR_mesh_quantization, one shared grid so shared border vertices stay identical) and 16-bit indices.
"""
import bpy, bmesh, json, struct, sys
import numpy as np

src, dst = sys.argv[sys.argv.index("--") + 1:][:2]
ratio = float((sys.argv[sys.argv.index("--") + 1:] + ["0.45"])[2])

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src, merge_vertices=True)
meshes = sorted((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: o.name)
names = [o.name for o in meshes]
for i, o in enumerate(meshes):                       # one material slot per region carries the name through the join
    o.data.materials.clear()
    o.data.materials.append(bpy.data.materials.new(o.name))
bpy.ops.object.select_all(action="DESELECT")
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm = bmesh.new(); bm.from_mesh(ob.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bm.to_mesh(ob.data); bm.free()
before = len(ob.data.polygons)
mod = ob.modifiers.new("d", "DECIMATE"); mod.ratio = ratio
bpy.ops.object.modifier_apply(modifier="d")
me = ob.data; me.calc_loop_triangles()
V = np.empty(len(me.vertices) * 3, "f4"); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3)
T = np.empty(len(me.loop_triangles) * 3, "i4"); me.loop_triangles.foreach_get("vertices", T); T = T.reshape(-1, 3)
M = np.empty(len(me.loop_triangles), "i4"); me.loop_triangles.foreach_get("material_index", M)
slot = [m.name for m in me.materials]
# Blender is Z up; the importer turned glTF (x, y, z) into (x, -z, y). Turn it back.
V = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)
lo, hi = V.min(0), V.max(0); centre = (lo + hi) / 2; scale = float((hi - lo).max() / 2 / 32767)
Q = np.round((V - centre) / scale).astype("<i2")

blob = bytearray(); views = []; accessors = []; gl_meshes = []; nodes = []
def view(data, target, stride=None):
    while len(blob) % 4: blob.append(0)
    v = {"buffer": 0, "byteOffset": len(blob), "byteLength": len(data), "target": target}
    if stride: v["byteStride"] = stride
    blob.extend(data); views.append(v); return len(views) - 1
for name in names:
    tri = T[M == slot.index(name)]
    used, inv = np.unique(tri, return_inverse=True)
    assert len(used) < 65536, name
    q = np.zeros((len(used), 4), "<i2"); q[:, :3] = Q[used]
    accessors.append({"bufferView": view(q.tobytes(), 34962, 8), "componentType": 5122, "count": len(used), "type": "VEC3",
                      "min": q[:, :3].min(0).tolist(), "max": q[:, :3].max(0).tolist()})
    accessors.append({"bufferView": view(inv.astype("<u2").tobytes(), 34963), "componentType": 5123, "count": int(inv.size), "type": "SCALAR"})
    gl_meshes.append({"name": name, "primitives": [{"attributes": {"POSITION": len(accessors) - 2}, "indices": len(accessors) - 1}]})
    nodes.append({"name": name, "mesh": len(gl_meshes) - 1, "translation": centre.tolist(), "scale": [scale] * 3})
    print(f"{name:28s} {len(used):6d} verts {len(tri):6d} tris")
while len(blob) % 4: blob.append(0)
doc = {"asset": {"version": "2.0", "generator": "horse-atlas tools/canine_skull.py",
                 "copyright": "Dog Skull CT, NIH 3D Print Exchange 3DPX-000282 (public domain); bone regions fitted from Cornell CUHL 9 (Hooker et al. 2025, MorphoMuseuM M3#1858/1859)"},
       "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
       "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": gl_meshes,
       "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}
js = json.dumps(doc, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
with open(dst, "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(blob)))
    f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack("<II", len(blob), 0x004E4942)); f.write(blob)
print(f"{before} -> {len(T)} triangles, {28 + len(js) + len(blob)} bytes")
