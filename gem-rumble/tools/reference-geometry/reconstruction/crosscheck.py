"""Checks the results again in Blender, which shares no code with the JavaScript that made them.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python crosscheck.py -- FOLDER OUT.json
FOLDER holds A0.obj, B0.obj, C0.obj to C3.obj, from `reconstruct.mjs build`. The .blend file is only read.
"""
import hashlib, json, math, os, sys
sys.dont_write_bytecode = True
import bmesh, bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

folder, out = sys.argv[sys.argv.index("--") + 1:][:2]
root = os.path.abspath(os.path.join(os.path.dirname(__file__), *[".."] * 4))
blend, data = os.path.join(root, "reference", "crumb gloves.blend"), os.path.join(root, "review", "GR-4.1", "inspection")
digest = lambda: hashlib.sha256(open(blend, "rb").read()).hexdigest()
before = digest()
bpy.ops.wm.open_mainfile(filepath=blend, load_ui=False)
glove = next(o for o in bpy.data.objects if o.type == "MESH")
if glove.mode != "OBJECT": bpy.context.view_layer.objects.active = glove; bpy.ops.object.mode_set(mode="OBJECT")
matrix = json.load(open(os.path.join(data, "glove-normalized.json")))["matrices"]["worldToNormalized"]
to = lambda p: Vector([sum(matrix[r][c] * p[c] for c in range(3)) + matrix[r][3] for r in range(3)])
glove.data.calc_loop_triangles()
reference = BVHTree.FromPolygons([to(glove.matrix_world @ v.co) for v in glove.data.vertices], [tuple(t.vertices) for t in glove.data.loop_triangles])
samples = [Vector(s[0]) for s in json.load(open(os.path.join(data, "glove-surface-8192.json")))["samples"]]
result = {"blender": bpy.app.version_string, "sourceSha256": before, "surfaces": {}}
for name in ("A0", "B0", "C0", "C1", "C2", "C3"):
    points, tris = [], []
    for line in open(os.path.join(folder, name + ".obj")):
        w = line.split()
        if w and w[0] == "v": points.append(Vector(map(float, w[1:])))
        elif w and w[0] == "f": tris.append(tuple(int(i) - 1 for i in w[1:]))
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in points]
    for t in tris: bm.faces.new([vs[i] for i in t])
    bm.normal_update()
    tree = BVHTree.FromPolygons(points, tris, epsilon=0.0)
    crossing = sum(1 for a, b in tree.overlap(tree) if a < b and not set(tris[a]) & set(tris[b]))
    d = [tree.find_nearest(p)[3] for p in samples]
    island, left = 0, set(bm.verts)
    while left:
        island += 1; stack = [left.pop()]
        while stack:
            for e in stack.pop().link_edges:
                for v in e.verts:
                    if v in left: left.remove(v); stack.append(v)
    result["surfaces"][name] = {"triangles": len(tris), "pieces": island, "brokenEdges": sum(not e.is_manifold for e in bm.edges), "brokenVertices": sum(not v.is_manifold for v in bm.verts), "unevenWinding": sum(not e.is_contiguous for e in bm.edges), "volume": bm.calc_volume(signed=True), "crossingPairsThatShareNoCorner": crossing,
                                "referenceToCandidate": {"mean": sum(d) / len(d), "rms": math.sqrt(sum(x * x for x in d) / len(d)), "max": max(d)}, "cornersToReferenceMax": max(reference.find_nearest(p)[3] for p in points)}
    bm.free()
result["sourceUnchanged"] = digest() == before
json.dump(result, open(out, "w", newline="\n"), indent=1)
print(json.dumps(result, indent=1))
