"""Writes one authored Blender mesh, and a report on its whole scene, as JSON. Runs inside Blender:

    blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python extract_reference.py -- \
        --source model.blend --out folder [--name crate] [--mesh "Object name"]

It never saves the .blend file, never repairs the mesh and knows nothing about what the model shows.
"""
import argparse
import math
import os
import sys

import bpy
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import refmath as R


class SelectionError(Exception):
    pass


def rows(m): return [list(r) for r in m]
def script_args(): return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def open_source(path):
    if not os.path.isfile(path): raise SelectionError(f"there is no file at {path}")
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(path), load_ui=False, use_scripts=False)
    return leave_edit_mode()


def leave_edit_mode():
    """A file saved in Edit Mode hides its UVs from scripts. Leaves that mode in memory only, and checks nothing moved."""
    names = []
    for o in sorted((o for o in bpy.context.view_layer.objects if o.type == "MESH" and o.mode == "EDIT"), key=lambda o: o.name):
        shape = lambda: ([tuple(v.co) for v in o.data.vertices], [tuple(e.vertices) for e in o.data.edges], [tuple(p.vertices) for p in o.data.polygons])
        before = shape()
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode="OBJECT")
        if shape() != before: raise RuntimeError(f'leaving Edit Mode changed "{o.name}", so its stored shape is uncertain')
        names.append(o.name)
    return names


def select_mesh(name=None):
    """The mesh object to read. Without a name there must be exactly one, so nothing is ever guessed."""
    meshes = sorted((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: o.name)
    listed = ", ".join(f'"{o.name}"' for o in meshes) or "none"
    if name is not None:
        o = bpy.data.objects.get(name)
        if o is None: raise SelectionError(f'no object is called "{name}". Mesh objects: {listed}')
        if o.type != "MESH": raise SelectionError(f'"{name}" is a {o.type.lower()}, not a mesh. Mesh objects: {listed}')
    else:
        if len(meshes) != 1: raise SelectionError(f"expected one mesh object but found {len(meshes)}: {listed}. Choose one with --mesh")
        o = meshes[0]
    if not o.data.polygons: raise SelectionError(f'"{o.name}" has no polygons')
    return o


def mesh_data(me):
    """A mesh exactly as stored. Coordinates are 32-bit numbers and are written without rounding."""
    me.calc_loop_triangles()
    verts, polys = [list(v.co) for v in me.vertices], [list(p.vertices) for p in me.polygons]
    edges = [list(e.vertices) for e in me.edges]
    attr = me.attributes.get("sharp_edge")
    return {
        "vertices": verts, "edges": edges, "polygons": polys,
        "triangles": [list(t.vertices) for t in me.loop_triangles], "trianglePolygons": [t.polygon_index for t in me.loop_triangles],
        "sharpEdges": [i for i, d in enumerate(attr.data) if d.value] if attr else [],
        "seamEdges": [e.index for e in me.edges if e.use_seam],
        "polygonMaterials": [p.material_index for p in me.polygons], "polygonSmooth": [p.use_smooth for p in me.polygons],
        "vertexNormals": [list(v.normal) for v in me.vertices], "polygonNormals": [list(p.normal) for p in me.polygons],
        "polygonAreas": [p.area for p in me.polygons], "polygonCenters": [list(p.center) for p in me.polygons],
        "uvLayers": [{"name": l.name, "corners": [[list(l.uv[i].vector) for i in p.loop_indices] for p in me.polygons]} for l in me.uv_layers],
    }


def as_mesh(d): return {"points": d["vertices"], "tris": d["triangles"], "polyOf": d["trianglePolygons"]}


def defects(d, topo):
    """Things that can trip up a reconstruction. They are reported and never repaired."""
    V, same = d["vertices"], {}
    for i, p in enumerate(V): same.setdefault(tuple(p), []).append(i)
    bent, dented = [], []
    for i, p in enumerate(d["polygons"]):
        n = d["polygonNormals"][i]
        off = max(abs(R.dot(R.sub(V[k], d["polygonCenters"][i]), n)) for k in p)
        if off > 1e-5: bent.append({"polygon": i, "deviation": R.tidy(off)})
        if len(p) > 3 and any(R.dot(R.cross(R.sub(V[p[k]], V[p[k - 1]]), R.sub(V[p[(k + 1) % len(p)]], V[p[k]])), n) < -1e-9 for k in range(len(p))): dented.append(i)
    tree = BVHTree.FromPolygons(V, d["triangles"], epsilon=0.0)
    hits = sorted({(d["trianglePolygons"][a], d["trianglePolygons"][b]) for a, b in tree.overlap(tree) if a < b and not set(d["triangles"][a]) & set(d["triangles"][b])})
    return {
        **{k: topo[k] for k in ("boundaryEdges", "boundaryLoops", "nonManifoldEdges", "nonManifoldVertices", "looseEdges", "looseVertices", "inconsistentWindingEdges")},
        "zeroLengthEdges": [i for i, (a, b) in enumerate(d["edges"]) if math.dist(V[a], V[b]) < 1e-9],
        "zeroAreaPolygons": [i for i, a in enumerate(d["polygonAreas"]) if a < 1e-12],
        "verticesAtSamePoint": [g for g in same.values() if len(g) > 1],
        "nonPlanarPolygons": bent, "concavePolygons": dented,
        "selfIntersectingPolygons": [list(h) for h in hits],
        "selfIntersectionNote": "Pairs whose triangles share a vertex are not tested.",
    }


def summary(d, topo):
    sides = [len(p) for p in d["polygons"]]
    return {
        "vertices": len(d["vertices"]), "edges": len(d["edges"]), "polygons": len(sides), "triangulated": len(d["triangles"]),
        "polygonTypes": {"triangles": sides.count(3), "quads": sides.count(4), "ngons": sum(s > 4 for s in sides)},
        "polygonsBySides": {str(s): sides.count(s) for s in sorted(set(sides))},
        "components": len(topo["components"]), "closed": R.is_closed(topo),
    }


def orientation(d, topo):
    if not R.is_closed(topo): return "not closed, so inside and outside are undefined"
    return "outwards" if R.solid(as_mesh(d))["volume"] > 0 else "inwards"


def describe_scene():
    sc, u, out = bpy.context.scene, bpy.context.scene.unit_settings, []
    for o in sorted(bpy.data.objects, key=lambda o: o.name):
        one = {
            "name": o.name, "type": o.type, "isMesh": o.type == "MESH", "parent": o.parent.name if o.parent else None, "collections": sorted(c.name for c in o.users_collection),
            "visible": o.visible_get(), "hiddenInRender": o.hide_render, "location": list(o.location), "rotationMode": o.rotation_mode, "rotationEuler": list(o.rotation_euler), "scale": list(o.scale),
            "matrixWorld": rows(o.matrix_world), "constraints": [c.type for c in o.constraints], "animated": bool(o.animation_data and (o.animation_data.action or o.animation_data.drivers)),
        }
        if o.type == "MESH":
            me = o.data
            d = mesh_data(me)
            topo = R.topology(len(d["vertices"]), d["polygons"], d["edges"])
            faults = defects(d, topo)
            one["mesh"] = {
                "data": me.name, "users": me.users, "dimensions": list(o.dimensions), **summary(d, topo),
                "defects": {k: len(v) for k, v in faults.items() if isinstance(v, list)}, "normalsPoint": orientation(d, topo),
                "modifiers": [{"name": m.name, "type": m.type, "inViewport": m.show_viewport, "inRender": m.show_render} for m in o.modifiers],
                "materials": [s.material.name if s.material else None for s in o.material_slots], "uvLayers": [l.name for l in me.uv_layers],
                "vertexGroups": [g.name for g in o.vertex_groups], "shapeKeys": [k.name for k in me.shape_keys.key_blocks] if me.shape_keys else [],
                "armatures": sorted({m.object.name for m in o.modifiers if m.type == "ARMATURE" and m.object} | ({o.parent.name} if o.parent and o.parent.type == "ARMATURE" else set())),
                "attributes": [{"name": a.name, "domain": a.domain, "type": a.data_type} for a in me.attributes],
            }
        out.append(one)
    return {
        "scenes": [s.name for s in bpy.data.scenes], "activeScene": sc.name,
        "units": {"system": u.system, "scaleLength": u.scale_length, "lengthUnit": u.length_unit},
        "blenderAxes": "right-handed, +Z up", "armatures": sorted(a.name for a in bpy.data.armatures), "embeddedScripts": sorted(t.name for t in bpy.data.texts),
        "linkedLibraries": sorted(l.filepath for l in bpy.data.libraries), "objects": out,
    }


def topology_body(d, o):
    topo = R.topology(len(d["vertices"]), d["polygons"], d["edges"])
    return {
        "summary": summary(d, topo), "normalsPoint": orientation(d, topo),
        "note": "polygons is the authored topology, with corners in winding order. triangles is only Blender's own division of those polygons, kept for calculating.",
        "edges": d["edges"], "polygons": d["polygons"], "polygonMaterials": d["polygonMaterials"], "polygonSmooth": d["polygonSmooth"],
        "materials": [s.material.name if s.material else None for s in o.material_slots], "sharpEdges": d["sharpEdges"], "seamEdges": d["seamEdges"],
        "triangulation": {"triangles": d["triangles"], "trianglePolygons": d["trianglePolygons"]},
        "components": topo["components"], "defects": defects(d, topo),
    }


def geometry_body(d, o):
    to_world = rows(o.matrix_world)
    back = R.inverse(to_world)
    return {
        "note": "Local values are Blender's stored 32-bit numbers, unrounded. Row k belongs to source vertex or polygon k.",
        "matrices": {"convention": "row by row, for column vectors: world = localToWorld * local", "localToWorld": to_world, "worldToLocal": R.tidy(back, 12), "mirrored": R.det3(to_world) < 0},
        "local": {k: d[k] for k in ("vertices", "vertexNormals", "polygonNormals", "polygonAreas", "polygonCenters")},
        "world": {"vertices": R.tidy([R.apply(to_world, p) for p in d["vertices"]])},
        "uvLayers": d["uvLayers"],
        "vertexGroups": [{"name": g.name, "weights": [[v.index, w.weight] for v in o.data.vertices for w in v.groups if w.group == g.index]} for g in o.vertex_groups],
    }


def evaluated(o):
    """The mesh after its modifiers. Kept apart, and never used in place of the authored one."""
    if not o.modifiers: return None
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    d = mesh_data(me)
    ev.to_mesh_clear()
    return d


def extract(source, out, name, mesh=None):
    before = R.sha256(source) if os.path.isfile(source) else None
    editing = open_source(source)
    o = select_mesh(mesh)
    os.makedirs(out, exist_ok=True)
    head = {"name": name, "sourceSha256": before}
    scene, d, ev = describe_scene(), mesh_data(o.data), evaluated(o)
    R.write(os.path.join(out, "scene-inspection.json"), "scene", head, scene)
    R.write(os.path.join(out, f"{name}-topology.json"), "topology", head, topology_body(d, o))
    R.write(os.path.join(out, f"{name}-geometry.json"), "geometry", head, geometry_body(d, o))
    extra = os.path.join(out, f"{name}-evaluated.json")
    if ev:
        topo = R.topology(len(ev["vertices"]), ev["polygons"], ev["edges"])
        R.write(extra, "evaluated", head, {"summary": summary(ev, topo), "modifiers": [m.type for m in o.modifiers], **{k: ev[k] for k in ("vertices", "edges", "polygons", "triangles", "trianglePolygons", "polygonNormals", "polygonAreas")}})
    after = R.sha256(source)
    if after != before: raise RuntimeError("the source file changed while it was being read")
    R.write(os.path.join(out, "source-manifest.json"), "manifest", head, {
        "file": os.path.basename(source), "bytes": os.path.getsize(source), "sha256Before": before, "sha256After": after, "savedByBlender": ".".join(map(str, bpy.data.version)),
        "extractedWith": {"blender": bpy.app.version_string, "build": bpy.app.build_hash.decode(), "python": sys.version.split()[0]},
        "safety": {"background": bpy.app.background, "embeddedScriptsAllowed": bpy.context.preferences.filepaths.use_scripts_auto_execute, "factorySettings": bpy.app.factory_startup, "savesSource": False},
        "savedInEditMode": editing, "editModeNote": "These objects were taken out of Edit Mode in memory. Their stored vertices, edges and polygons did not change." if editing else None,
        "selection": {"object": o.name, "data": o.data.name, "how": "named with --mesh" if mesh else "the only mesh object in the file", "excluded": [f"{x.name} ({x.type})" for x in sorted(bpy.data.objects, key=lambda x: x.name) if x != o]},
        "authored": "modifiers are not applied", "evaluatedFile": os.path.basename(extra) if ev else None, "evaluatedNote": None if ev else "The mesh has no modifiers, so there is no separate evaluated shape.",
    })
    return o


def main():
    p = argparse.ArgumentParser(prog="extract_reference.py")
    p.add_argument("--source", required=True); p.add_argument("--out", required=True)
    p.add_argument("--name", default="reference", help="first part of the output file names"); p.add_argument("--mesh", help="object to read, when the file has more than one mesh")
    a = p.parse_args(script_args())
    try: o = extract(a.source, a.out, a.name, a.mesh)
    except SelectionError as e:
        print(f"SELECTION ERROR: {e}", file=sys.stderr)
        sys.stderr.flush()
        os._exit(2)
    print(f'extracted "{o.name}" to {a.out}')


if __name__ == "__main__": main()
