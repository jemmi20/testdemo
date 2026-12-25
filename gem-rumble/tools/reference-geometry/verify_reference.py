"""Checks the exported JSON against the .blend file, and the tools against shapes with known answers.

    blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python verify_reference.py -- \
        --source model.blend --in folder --name glove --profile glove [--parts json,fixtures] [--report checks.json]

Exits with an error if any check fails. Temporary files go to the system's temporary folder.
"""
import argparse
import copy
import json
import math
import os
import re
import subprocess
import sys
import tempfile
import time

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import analyze_reference as A
import extract_reference as X
import refmath as R

PARTS = ("source", "json", "sections", "samples", "schema", "repeat", "views", "planted", "fixtures", "errors")
TOL = {"roundTrip": 1e-9, "planeNormalized": 2e-9, "edgePointNormalized": 2e-9, "surfaceBlenderUnits": 2e-5, "normal": 1e-6, "relativeArea": 1e-5}
CHECKS, RESULTS = [], {}


def ok(part, name, passed, note=""):
    CHECKS.append({"part": part, "name": name, "pass": bool(passed), "note": str(note)})
    print(f"{'pass' if passed else 'FAIL'}  {part}: {name}{f'  ({note})' if note != '' else ''}", flush=True)


def finite(v):
    if isinstance(v, dict): return all(finite(x) for x in v.values())
    if isinstance(v, list): return all(finite(x) for x in v)
    return not isinstance(v, float) or math.isfinite(v)


def valid(v, rule, root, at="$"):
    """The part of JSON Schema that our schema uses. Returns a list of problems."""
    if "$ref" in rule: return valid(v, root["$defs"][rule["$ref"].split("/")[-1]], root, at)
    kinds = {"object": dict, "array": list, "string": str, "boolean": bool, "null": type(None)}
    is_a = lambda t: (isinstance(v, (int, float)) and not isinstance(v, bool)) if t == "number" else (isinstance(v, int) and not isinstance(v, bool)) if t == "integer" else isinstance(v, kinds[t])
    want = rule.get("type")
    if want and not any(is_a(t) for t in (want if isinstance(want, list) else [want])): return [f"{at} is not {want}"]
    bad = []
    if "const" in rule and v != rule["const"]: bad.append(f"{at} is not {rule['const']}")
    if "enum" in rule and v not in rule["enum"]: bad.append(f"{at} is not one of {rule['enum']}")
    if isinstance(v, str) and "pattern" in rule and not re.search(rule["pattern"], v): bad.append(f"{at} has the wrong form")
    if isinstance(v, (int, float)) and not (rule.get("minimum", -math.inf) <= v <= rule.get("maximum", math.inf)): bad.append(f"{at} is out of range")
    if isinstance(v, dict):
        bad += [f"{at}.{k} is missing" for k in rule.get("required", []) if k not in v]
        for k, x in v.items():
            r = rule.get("properties", {}).get(k, rule.get("additionalProperties"))
            if isinstance(r, dict): bad += valid(x, r, root, f"{at}.{k}")
    if isinstance(v, list):
        if not rule.get("minItems", 0) <= len(v) <= rule.get("maxItems", math.inf): bad.append(f"{at} has {len(v)} items")
        for i, x in enumerate(v):
            r = rule["prefixItems"][i] if i < len(rule.get("prefixItems", [])) else rule.get("items")
            if r and len(bad) < 5: bad += valid(x, r, root, f"{at}[{i}]")
    for r in rule.get("allOf", []):
        if not valid(v, r["if"], root, at): bad += valid(v, r["then"], root, at)
    return bad


# ---------- comparing files with the source. Each returns what it measured, so planted mistakes can use it too ----------
class Source:
    """The mesh read straight from Blender, without the extractor's own reading code."""

    def __init__(self, path, mesh):
        self.editing = X.open_source(path)
        o = X.select_mesh(mesh)
        me = o.data
        me.calc_loop_triangles()
        self.object, self.data = o, me
        self.co = [tuple(v.co) for v in me.vertices]
        self.edges = [tuple(e.vertices) for e in me.edges]
        self.polys = [tuple(me.loops[i].vertex_index for i in range(p.loop_start, p.loop_start + p.loop_total)) for p in me.polygons]
        self.tris = [tuple(t.vertices) for t in me.loop_triangles]
        self.world = [o.matrix_world @ v.co for v in me.vertices]
        self.tree = BVHTree.FromPolygons(self.world, self.tris)

    def off(self, p): return self.tree.find_nearest(Vector(p))[3]


def files(folder, name): return {p: R.read(os.path.join(folder, f"{name}-{p}.json")) for p in ("topology", "geometry", "normalized", "landmarks", "measurements", "cross-sections")}


def compare_mesh(src, d):
    t, g, n = d["topology"], d["geometry"], d["normalized"]
    m, count = n["matrices"], len(g["local"]["vertices"])
    out = {
        "counts": [count, len(t["edges"]), len(t["polygons"])] == [len(src.co), len(src.edges), len(src.polys)] == [t["summary"][k] for k in ("vertices", "edges", "polygons")],
        "vertices": [tuple(p) for p in g["local"]["vertices"]] == src.co, "edges": [tuple(e) for e in t["edges"]] == src.edges, "polygons": [tuple(p) for p in t["polygons"]] == src.polys, "triangles": [tuple(x) for x in t["triangulation"]["triangles"]] == src.tris,
        "perItem": all(len(g["local"][k]) == count for k in ("vertices", "vertexNormals")) and all(len(x) == len(src.polys) for x in (t["polygonMaterials"], t["polygonSmooth"], n["polygonRegions"], *(g["local"][k] for k in ("polygonNormals", "polygonAreas", "polygonCenters")))) and len(n["vertices"]) == count,
        "indices": all(0 <= i < count for e in t["edges"] + t["polygons"] + t["triangulation"]["triangles"] for i in e) and {R.edge(a, p[(k + 1) % len(p)]) for p in t["polygons"] for k, a in enumerate(p)} <= {R.edge(*e) for e in t["edges"]},
        "trianglesFill": all(set(x) <= set(t["polygons"][i]) for x, i in zip(t["triangulation"]["triangles"], t["triangulation"]["trianglePolygons"])) and sorted(t["triangulation"]["trianglePolygons"]) == [i for i, p in enumerate(t["polygons"]) for _ in range(len(p) - 2)],
        "materials": t["polygonMaterials"] == [p.material_index for p in src.data.polygons],
        "normals": max(math.dist(a, p.normal) for a, p in zip(g["local"]["polygonNormals"], src.data.polygons)), "unitNormals": max(abs(R.norm(v) - 1) for v in g["local"]["polygonNormals"] + g["local"]["vertexNormals"]),
        "areas": max(abs(a - p.area) for a, p in zip(g["local"]["polygonAreas"], src.data.polygons)),
        "finite": all(finite(x) for x in d.values()),
    }
    there = [R.apply(m["localToNormalized"], p) for p in src.co]
    out["normalizedError"] = max(math.dist(a, b) for a, b in zip(there, n["vertices"]))
    out["roundTripLocal"] = max(math.dist(R.apply(m["normalizedToLocal"], p), q) for p, q in zip(there, src.co))
    out["roundTripWorld"] = max(math.dist(R.apply(m["normalizedToWorld"], R.apply(m["worldToNormalized"], list(p))), p) for p in src.world)
    out["worldError"] = max(math.dist(a, b) for a, b in zip(g["world"]["vertices"], src.world))
    back = [R.apply(m["normalizedToWorld"], p) for p in n["vertices"]]
    out["reconstructionError"] = max(math.dist(a, b) for a, b in zip(back, src.world))
    rot = [r[:3] for r in m["worldToNormalized"][:3]]
    lengths = [R.norm(r) for r in rot]
    out["scaleSpread"] = max(lengths) / min(lengths) - 1
    out["skew"] = max(abs(R.dot(R.unit(rot[a]), R.unit(rot[b]))) for a, b in ((0, 1), (0, 2), (1, 2)))
    out["determinantSign"] = math.copysign(1, R.det3(m["worldToNormalized"]))
    return out


def compare_sections(src, d):
    to, P = d["normalized"]["matrices"]["normalizedToWorld"], [R.apply(d["normalized"]["matrices"]["localToNormalized"], p) for p in src.co]
    sides = {R.edge(t[k], t[(k + 1) % 3]) for t in src.tris for k in range(3)}
    out = {"plane": 0.0, "edge": 0.0, "surface": 0.0, "simplifiedPlane": 0.0, "simplifiedSurfaceSide": 0.0, "realEdges": True, "ordered": True, "counts": True, "points": 0}
    for s in d["cross-sections"]["sections"]:
        o, n = s["plane"]["origin"], s["plane"]["normal"]
        out["counts"] &= s["contourCount"] == len(s["contours"])
        for c in s["contours"]:
            pts = c["exact"]["points"]
            for p, e, t in zip(pts, c["exact"]["meshEdges"], c["exact"]["alongEdge"]):
                out["points"] += 1
                out["plane"] = max(out["plane"], abs(R.dot(R.sub(p, o), n))); out["edge"] = max(out["edge"], math.dist(p, R.lerp(P[e[0]], P[e[1]], t))); out["surface"] = max(out["surface"], src.off(R.apply(to, p)))
                out["realEdges"] &= tuple(e) in sides
            steps = list(zip(pts, pts[1:] + pts[:1])) if c["closed"] else list(zip(pts, pts[1:]))
            out["surface"] = max(out["surface"], *(src.off(R.apply(to, R.lerp(a, b, 0.5))) for a, b in steps))  # the middle of every step is on the surface only when the order is right
            out["ordered"] &= abs(sum(math.dist(a, b) for a, b in steps) - c["perimeter"]) < 1e-7
            for p in c.get("simplified", {}).get("points", []): out["simplifiedPlane"] = max(out["simplifiedPlane"], abs(R.dot(R.sub(p, o), n))); out["simplifiedSurfaceSide"] = max(out["simplifiedSurfaceSide"], src.off(R.apply(to, p)))
    return out


def compare_samples(src, d, s):
    to, P, tris = d["normalized"]["matrices"]["normalizedToWorld"], [R.apply(d["normalized"]["matrices"]["localToNormalized"], p) for p in src.co], [list(t) for t in src.tris]
    if d["geometry"]["matrices"]["mirrored"]: tris = [t[::-1] for t in tris]
    areas = [R.norm(R.tri_cross(P, t)) / 2 for t in tris]
    total, hits = sum(areas), [0] * len(tris)
    out = {"count": len(s["samples"]) == s["count"], "surface": 0.0, "barycentric": 0.0, "normal": 0.0, "inside": True, "regions": True}
    for p, n, t, b, r in s["samples"]:
        hits[t] += 1
        out["surface"] = max(out["surface"], src.off(R.apply(to, p))); out["barycentric"] = max(out["barycentric"], math.dist(p, [sum(P[tris[t][k]][i] * b[k] for k in range(3)) for i in range(3)])); out["normal"] = max(out["normal"], math.dist(n, R.unit(R.tri_cross(P, tris[t]))))
        out["inside"] &= min(b) >= -1e-9 and abs(sum(b) - 1) < 1e-8; out["regions"] &= r == d["normalized"]["polygonRegions"][d["topology"]["triangulation"]["trianglePolygons"][t]]
    out["shareError"] = max(abs(h - a / total * s["count"]) for h, a in zip(hits, areas))  # equal shares keep every triangle within 2 points of its due
    return out


def cut_with_blender(src, d, s):
    """The same cut made by Blender's own bisect tool: total length, and how many separate outlines."""
    to = d["normalized"]["matrices"]["normalizedToWorld"]
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in src.world]
    for t in src.tris: bm.faces.new([vs[i] for i in t])
    cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-7, plane_co=R.apply(to, s["plane"]["origin"]), plane_no=R.turn(to, s["plane"]["normal"]))["geom_cut"]
    edges = [e for e in cut if isinstance(e, bmesh.types.BMEdge)]
    left, count = set(edges), 0
    while left:
        stack, count = [left.pop()], count + 1
        while stack:
            for v in stack.pop().verts:
                for e in v.link_edges:
                    if e in left: left.remove(e); stack.append(e)
    length = sum(e.calc_length() for e in edges)
    bm.free()
    return length, count


# ---------- parts ----------
def part_source(a, src):
    m = R.read(os.path.join(a.folder, "source-manifest.json"))
    now = R.sha256(a.source)
    ok("source", "the .blend file is byte for byte the one that was extracted", now == m["sha256Before"] == m["sha256After"] and os.path.getsize(a.source) == m["bytes"], now[:16])
    ok("source", "embedded scripts were blocked and Blender ran without a window", bpy.app.background and not bpy.context.preferences.filepaths.use_scripts_auto_execute and m["safety"]["background"])
    ok("source", "every JSON file names this source", all(R.read(os.path.join(a.folder, f))["sourceSha256"] == now for f in os.listdir(a.folder) if f.endswith(".json") and f != "reconstruction-validation.json"))
    scene = R.read(os.path.join(a.folder, "scene-inspection.json"))
    ok("source", "the scene report lists every object with its type", [(o["name"], o["type"]) for o in scene["objects"]] == sorted((o.name, o.type) for o in bpy.data.objects), ", ".join(f"{o['name']} {o['type']}" for o in scene["objects"]))
    ok("source", "the scene report gives the right modifiers", all(o["mesh"]["modifiers"] == [{"name": m.name, "type": m.type, "inViewport": m.show_viewport, "inRender": m.show_render} for m in bpy.data.objects[o["name"]].modifiers] for o in scene["objects"] if o["isMesh"]))


def part_json(a, src):
    d = files(a.folder, a.name)
    c = RESULTS["mesh"] = compare_mesh(src, d)
    s = d["topology"]["summary"]
    ok("json", "vertex, edge and polygon counts match the source", c["counts"], f"{s['vertices']}, {s['edges']}, {s['polygons']}")
    ok("json", "every coordinate equals Blender's stored number, in the same order", c["vertices"])
    ok("json", "edges and polygons match corner for corner, with n-gons kept whole", c["edges"] and c["polygons"], s["polygonTypes"])
    ok("json", "the triangulation is separate, matches Blender's and exactly fills each polygon", c["triangles"] and c["trianglesFill"], f"{s['triangulated']} triangles")
    ok("json", "every index resolves and every list has one entry per item", c["indices"] and c["perItem"])
    ok("json", "all numbers are finite and all normals have length 1", c["finite"] and c["unitNormals"] < TOL["normal"])
    ok("json", "normals, areas and materials match the source", c["normals"] == 0 and c["areas"] == 0 and c["materials"])
    ok("json", "normalized coordinates are the source moved by the stated matrix", c["normalizedError"] < TOL["roundTrip"], c["normalizedError"])
    ok("json", "local and world coordinates survive the trip there and back", max(c["roundTripLocal"], c["roundTripWorld"]) < TOL["roundTrip"], max(c["roundTripLocal"], c["roundTripWorld"]))
    ok("json", "normalizing keeps proportions: one scale, right angles, no mirroring", c["scaleSpread"] < 1e-12 and c["skew"] < 1e-12 and c["determinantSign"] > 0)
    ok("json", "the model rebuilt from normalized JSON lands on the source", c["reconstructionError"] < TOL["surfaceBlenderUnits"], f"{c['reconstructionError']:.2e} Blender units at most")
    me = bpy.data.meshes.new("rebuilt")
    me.from_pydata([tuple(p) for p in d["geometry"]["local"]["vertices"]], d["topology"]["edges"], d["topology"]["polygons"])
    ok("json", "Blender finds nothing to repair in the rebuilt mesh", not me.validate() and [tuple(p.vertices) for p in me.polygons] == src.polys)
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in src.world]
    for t in src.tris: bm.faces.new([vs[i] for i in t])
    area, vol, m = sum(f.calc_area() for f in bm.faces), bm.calc_volume(signed=True), d["measurements"]["blenderUnits"]
    closed = all(e.is_manifold and e.is_contiguous for e in bm.edges) and not any(v for v in bm.verts if not v.link_faces)
    ok("json", "surface area and volume agree with Blender's own", abs(m["surfaceArea"] / area - 1) < TOL["relativeArea"] and (abs(m["volume"] / vol - 1) < TOL["relativeArea"] if closed else m["volume"] is None), f"area {m['surfaceArea']:.4f}, volume {m['volume']}")
    ok("json", "closed or open is judged as Blender does", d["topology"]["summary"]["closed"] == closed, "closed" if closed else "not closed")
    bm.free()
    P = d["normalized"]["vertices"]
    ok("json", "landmarks on a source vertex sit exactly on it", all(math.dist(x["position"], P[x["sourceVertex"]]) < 2e-9 for x in d["landmarks"]["landmarks"] if x["sourceVertex"] is not None), f"{len(d['landmarks']['landmarks'])} landmarks")
    ok("json", "region areas add up to the whole surface", abs(sum(r["area"] for r in d["measurements"]["regions"].values()) - d["measurements"]["overall"]["surfaceArea"]) < 1e-7)


def part_sections(a, src):
    d = files(a.folder, a.name)
    c = RESULTS["sections"] = compare_sections(src, d)
    ok("sections", "every contour point lies on its plane", c["plane"] < TOL["planeNormalized"], f"{c['points']} points, {c['plane']:.1e} at most")
    ok("sections", "every contour point lies on the mesh edge it names", c["realEdges"] and c["edge"] < TOL["edgePointNormalized"], f"{c['edge']:.1e} at most")
    ok("sections", "points, and the middle of every step between them, lie on the source surface", c["surface"] < TOL["surfaceBlenderUnits"], f"{c['surface']:.1e} Blender units at most")
    ok("sections", "contours are whole and in order", c["ordered"] and c["counts"])
    ok("sections", "simplified points lie on the plane and on the source surface", c["simplifiedPlane"] < TOL["planeNormalized"] and c["simplifiedSurfaceSide"] < TOL["surfaceBlenderUnits"], f"{c['simplifiedSurfaceSide']:.1e} at most")
    k, worst, wrong = d["normalized"]["convention"]["blenderUnitsPerUnit"], 0, []
    for s in d["cross-sections"]["sections"]:
        length, count = cut_with_blender(src, d, s)
        worst = max(worst, abs(length - k * sum(x["perimeter"] for x in s["contours"])))
        if count != len(s["contours"]): wrong.append(s["id"])
    RESULTS["sections"]["bisectLengthDifference"] = worst
    many = [f"{s['id']} {s['contourCount']}" for s in d["cross-sections"]["sections"] if s["contourCount"] > 1]
    ok("sections", "Blender's own bisect tool gives the same total length", worst < 1e-4, f"{len(d['cross-sections']['sections'])} planes, {worst:.1e} Blender units at most")
    ok("sections", "and the same number of separate contours", not wrong, f"more than one: {', '.join(many) or 'none'}" if not wrong else wrong)


def part_samples(a, src):
    d, RESULTS["samples"] = files(a.folder, a.name), {}
    for f in sorted(f for f in os.listdir(a.folder) if f.startswith(f"{a.name}-surface-")):
        s = R.read(os.path.join(a.folder, f))
        c = RESULTS["samples"][str(s["count"])] = compare_samples(src, d, s)
        ok("samples", f"{s['count']}: every point lies on the source surface, in the triangle it names", c["count"] and c["inside"] and c["surface"] < TOL["surfaceBlenderUnits"] and c["barycentric"] < 1e-8, f"{c['surface']:.1e} Blender units at most")
        ok("samples", f"{s['count']}: normals and regions belong to that triangle", c["normal"] < TOL["normal"] and c["regions"])
        ok("samples", f"{s['count']}: points follow area, not polygon count", c["shareError"] < 2, f"no triangle is more than {c['shareError']:.2f} points from its share")


def part_schema(a, src):
    schema = R.read(os.path.join(HERE, "schema", "geometry-reference.schema.json"))
    bad = {f: valid(R.read(os.path.join(a.folder, f)), schema, schema)[:3] for f in sorted(os.listdir(a.folder)) if f.endswith(".json")}
    ok("schema", "every file fits the schema", not any(bad.values()), {f: b for f, b in bad.items() if b} or f"{len(bad)} files")
    d = R.read(os.path.join(a.folder, f"{a.name}-topology.json"))
    d["polygons"][0] = [0, 1]
    ok("schema", "a polygon with two corners is refused", valid(d, schema, schema))


def blender(script, *args):
    return subprocess.Popen([bpy.app.binary_path, "--background", "--factory-startup", "--disable-autoexec", "--python-exit-code", "1", "--python", os.path.join(HERE, script), "--", *args], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace")


def part_repeat(a, src):
    counts = sorted(int(f.split("-")[-1][:-5]) for f in os.listdir(a.folder) if f.startswith(f"{a.name}-surface-"))
    seed = R.read(os.path.join(a.folder, f"{a.name}-surface-{counts[0]}.json"))["seed"] if counts else A.SEED
    text = lambda folder, f: open(os.path.join(folder, f), encoding="utf-8").read()  # reads CRLF as LF, so a Git checkout on Windows still matches
    with tempfile.TemporaryDirectory() as one, tempfile.TemporaryDirectory() as two:
        for script, args in (("extract_reference.py", ["--source", os.path.abspath(a.source)] + (["--mesh", a.mesh] if a.mesh else [])), ("analyze_reference.py", ["--profile", a.profile, "--samples", ",".join(map(str, counts)), "--seed", str(seed)])):
            runs = [blender(script, *args, "--out" if "extract" in script else "--in", d, "--name", a.name) for d in (one, two)]
            for r in runs:
                log = r.communicate()[0]
                if r.returncode: raise RuntimeError(log[-2000:])
        names = sorted(os.listdir(one))
        ok("repeat", "two fresh Blender runs write identical files", names == sorted(os.listdir(two)) and all(text(one, f) == text(two, f) for f in names), f"{len(names)} files")
        diff = [f for f in names if not os.path.exists(os.path.join(a.folder, f)) or text(one, f) != text(a.folder, f)]
        ok("repeat", "and they equal the delivered files", not diff, diff or "all")
        other = os.path.join(two, f"{a.name}-surface-{counts[0]}.json")
        first = R.read(other)["samples"]
        A.analyze(two, a.name, a.profile, [counts[0]], seed + 1)
        ok("repeat", "a different seed gives different samples", R.read(other)["samples"] != first)
    ok("repeat", "the source file is still untouched", R.sha256(a.source) == R.read(os.path.join(a.folder, "source-manifest.json"))["sha256Before"])


def part_views(a, src):
    import render_reference as V
    rows = RESULTS["views"] = V.compare(a.source, a.folder, a.name, a.mesh)
    worst = max(r["differing"] / max(1, r["modelPixels"]) for r in rows)
    ok("views", "pictures of the source and of the JSON shape match in every view", worst < 0.001 and all(r["modelPixels"] > 500 for r in rows), f"{len(rows)} views, at most {worst:.4%} of the model's pixels differ")
    with tempfile.TemporaryDirectory() as tmp:  # the same comparison with one vertex moved must fail
        for f in ("topology", "normalized"):
            d = R.read(os.path.join(a.folder, f"{a.name}-{f}.json"))
            if f == "normalized": d["vertices"][len(d["vertices"]) // 2][0] += 0.03
            with open(os.path.join(tmp, f"{a.name}-{f}.json"), "w", encoding="utf-8") as out: json.dump(d, out)
        spoiled = V.compare(a.source, tmp, a.name, a.mesh)
    ok("views", "one vertex moved by 3% of the model's length shows up", max(r["differing"] / max(1, r["modelPixels"]) for r in spoiled) > 0.001)


def part_planted(a, src):
    """Damages copies of the JSON on purpose. A check that misses the damage would prove nothing."""
    good = files(a.folder, a.name)

    def spoil(change):
        d = copy.deepcopy(good)
        change(d)
        return d

    def move(d): d["geometry"]["local"]["vertices"][5][0] += 1e-6
    def nudge(d): d["normalized"]["vertices"][5][1] += 1e-4
    def flip(d): d["topology"]["polygons"][3].reverse()
    def stretch(d): d["normalized"]["matrices"]["worldToNormalized"][0] = [x * 1.01 for x in d["normalized"]["matrices"]["worldToNormalized"][0]]
    def lift(d): p = d["cross-sections"]["sections"][3]; p["contours"][0]["exact"]["points"][2] = R.add(p["contours"][0]["exact"]["points"][2], R.mul(p["plane"]["normal"], 1e-4))
    def swap(d): p = d["cross-sections"]["sections"][3]["contours"][0]["exact"]; p["points"][2], p["points"][6] = p["points"][6], p["points"][2]
    ok("planted", "a vertex moved by a millionth is noticed", not compare_mesh(src, spoil(move))["vertices"])
    ok("planted", "a moved normalized vertex is noticed", compare_mesh(src, spoil(nudge))["reconstructionError"] > TOL["surfaceBlenderUnits"])
    ok("planted", "a polygon listed backwards is noticed", not compare_mesh(src, spoil(flip))["polygons"])
    ok("planted", "stretching one axis is noticed", compare_mesh(src, spoil(stretch))["scaleSpread"] > 1e-12)
    ok("planted", "a contour point off its plane is noticed", compare_sections(src, spoil(lift))["plane"] > TOL["planeNormalized"])
    c = compare_sections(src, spoil(swap))
    ok("planted", "contour points in the wrong order are noticed", c["surface"] > TOL["surfaceBlenderUnits"] or not c["ordered"])
    s = R.read(os.path.join(a.folder, sorted(f for f in os.listdir(a.folder) if f.startswith(f"{a.name}-surface-"))[0]))
    s["samples"][9][0][2] += 1e-3
    ok("planted", "a sample off the surface is noticed", compare_samples(src, good, s)["barycentric"] > 1e-8)


# ---------- shapes with known answers ----------
BOX = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]


def prism(outline, height, low=1.0):
    """An outline (anticlockwise) pulled up along z. low scales the bottom."""
    n = len(outline)
    v = [(x * low, y * low, 0) for x, y in outline] + [(x, y, height) for x, y in outline]
    return v, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]


def square(x, y, s=1): return [(x, y), (x + s, y), (x + s, y + s), (x, y + s)]


def join(*shapes):
    v, f = [], []
    for sv, sf in shapes: f += [tuple(i + len(v) for i in p) for p in sf]; v += sv
    return v, f


def fixture(folder, name, shapes, tweak=None):
    """Saves a small .blend file and puts it through the same tools as a real reference."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for i, (v, f) in enumerate(shapes):
        me = bpy.data.meshes.new(f"shape{i}")
        me.from_pydata(v, [], f)
        o = bpy.data.objects.new(f"shape{i}", me)
        bpy.context.scene.collection.objects.link(o)
        if tweak: tweak(o)
    path = os.path.join(folder, f"{name}.blend")
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=path)
    return path


def run(folder, name, shape, tweak=None):
    path, out = fixture(folder, name, [shape], tweak), os.path.join(folder, name)
    X.extract(path, out, name)
    ctx = A.analyze(out, name, "generic", [256])
    d = files(out, name)
    a = argparse.Namespace(source=path, folder=out, name=name, mesh=None)
    src = Source(path, None)
    m, s, p = compare_mesh(src, d), compare_sections(src, d), compare_samples(src, d, R.read(os.path.join(out, f"{name}-surface-256.json")))
    schema = R.read(os.path.join(HERE, "schema", "geometry-reference.schema.json"))
    faithful = all(m[k] for k in ("counts", "vertices", "edges", "polygons", "triangles", "indices", "trianglesFill", "finite")) and m["reconstructionError"] < TOL["surfaceBlenderUnits"] and max(s["plane"], s["edge"]) < 2e-9 and s["surface"] < TOL["surfaceBlenderUnits"] and p["surface"] < TOL["surfaceBlenderUnits"] and p["shareError"] < 2
    problems = [b for f in os.listdir(out) for b in valid(R.read(os.path.join(out, f)), schema, schema)]
    ok("fixtures", f"{name}: extracted, cut and sampled faithfully, and fits the schema", faithful and not problems, problems[:2] or "")
    return d, ctx, out


def world_cut(ctx, origin, normal, across=(1, 0, 0)): return R.section(ctx["world"], list(origin), list(normal), list(across))["contours"]


def part_fixtures(a, src):
    near = lambda x, y, t=1e-6: abs(x - y) < t
    with tempfile.TemporaryDirectory() as tmp:
        d, ctx, _ = run(tmp, "cube", prism(square(0, 0), 1))
        c, m = world_cut(ctx, (0, 0, 0.3), (0, 0, 1)), d["measurements"]
        ok("fixtures", "cube: 8, 12 and 6, volume 1, area 6", list(d["topology"]["summary"].values())[:3] == [8, 12, 6] and near(m["blenderUnits"]["volume"], 1) and near(m["blenderUnits"]["surfaceArea"], 6))
        ok("fixtures", "cube: a cut is one anticlockwise square", len(c) == 1 and near(c[0]["area"], 1) and near(c[0]["perimeter"], 4) and near(c[0]["solidity"], 1) and math.dist(c[0]["centroid"], (0.5, 0.5, 0.3)) < 1e-9)
        ok("fixtures", "cube: a cut exactly through a face does not break", len(world_cut(ctx, (0, 0, 0), (0, 0, 1))) == 0 and len(world_cut(ctx, (0, 0, 1), (0, 0, 1))) == 1)
        d, ctx, _ = run(tmp, "tapered-cylinder", prism([(math.cos(i * math.pi / 8), math.sin(i * math.pi / 8)) for i in range(16)], 2, 0.5))
        want = lambda r: 8 * r * r * math.sin(math.pi / 8)
        ok("fixtures", "tapered cylinder: two 16-sided caps are kept as n-gons", d["topology"]["summary"]["polygonTypes"] == {"triangles": 0, "quads": 16, "ngons": 2})
        ok("fixtures", "tapered cylinder: cuts grow as calculated", all(near(world_cut(ctx, (0, 0, z), (0, 0, 1))[0]["area"], want(0.5 + z / 4)) for z in (0.3, 1.0, 1.7)))
        L = [(0, 0), (2, 0), (2, 1), (1, 1), (1, 2), (0, 2)]
        d, ctx, _ = run(tmp, "concave", prism(L, 1))
        c = world_cut(ctx, (0, 0, 0.5), (0, 0, 1))
        ok("fixtures", "concave: an L keeps its inner corner", len(c) == 1 and near(c[0]["area"], 3) and near(c[0]["solidity"], 3 / 3.5) and near(d["measurements"]["blenderUnits"]["volume"], 3))
        ok("fixtures", "concave: its two hollow polygons are reported", len(d["topology"]["defects"]["concavePolygons"]) == 2)
        fork = [(0, 0), (3, 0), (3, 3), (2, 3), (2, 1), (1, 1), (1, 3), (0, 3)]
        d, ctx, _ = run(tmp, "branched", prism(fork, 1))
        low, high = (world_cut(ctx, (0, y, 0), (0, 1, 0)) for y in (0.5, 2))
        ok("fixtures", "branched: one contour below the fork and two above", [len(low), len(high)] == [1, 2] and near(low[0]["area"], 3) and all(near(x["area"], 1) for x in high))
        frame = ([(x, y, z) for z in (0, 1) for x, y in square(0, 0, 3) + square(1, 1)], [p for i in range(4) for j in [(i + 1) % 4] for p in [(i, j, 8 + j, 8 + i), (4 + j, 4 + i, 12 + i, 12 + j), (8 + i, 8 + j, 12 + j, 12 + i), (j, i, 4 + i, 4 + j)]])
        d, ctx, _ = run(tmp, "tunnel", frame)
        c = world_cut(ctx, (0, 0, 0.5), (0, 0, 1))
        ok("fixtures", "tunnel: the hole is a second, clockwise contour", len(c) == 2 and near(c[0]["area"], 9) and near(c[1]["area"], -1) and d["topology"]["components"][0]["eulerCharacteristic"] == 0)
        d, ctx, _ = run(tmp, "disconnected", join(prism(square(0, 0), 1), prism(square(3, 0, 2), 1)))
        ok("fixtures", "disconnected: two pieces stay two pieces", d["topology"]["summary"]["components"] == 2 and sorted(round(x["area"], 6) for x in world_cut(ctx, (0, 0, 0.5), (0, 0, 1))) == [1, 4])
        d, ctx, _ = run(tmp, "non-manifold", ([(0, 0, 0), (0, 0, 1), (1, 0, 0), (1, 0, 1), (-1, 1, 0), (-1, 1, 1), (-1, -1, 0), (-1, -1, 1)], [(0, 2, 3, 1), (0, 4, 5, 1), (0, 6, 7, 1)]))
        t = d["topology"]
        c = world_cut(ctx, (0, 0, 0.5), (0, 0, 1))
        ok("fixtures", "non-manifold: the edge shared by three polygons is reported, not repaired", t["defects"]["nonManifoldEdges"] == [[0, 1]] and len(t["polygons"]) == 3 and not t["summary"]["closed"] and d["measurements"]["overall"]["volume"] is None)
        ok("fixtures", "non-manifold: its cut keeps all three arms", near(sum(x["perimeter"] for x in c), 1 + 2 * math.sqrt(2)) and not any(x["closed"] for x in c))
        v, f = prism(square(0, 0), 1)
        d, ctx, _ = run(tmp, "open-tube", (v, f[2:]))
        c = world_cut(ctx, (0.5, 0, 0), (1, 0, 0), (0, 1, 0))
        ok("fixtures", "open tube: both rims are boundary loops and a lengthwise cut stays open", [x["closed"] for x in d["topology"]["defects"]["boundaryLoops"]] == [True, True] and len(c) == 2 and not any(x["closed"] for x in c))

        def mirror(o): o.scale, o.location, o.rotation_euler = (-1, 2, 0.5), (3, -1, 2), (0.3, 0.2, 1)
        d, ctx, _ = run(tmp, "mirrored", prism(L, 1), mirror)
        ok("fixtures", "mirrored and moved: reported as mirrored, true size kept, volume still positive", d["geometry"]["matrices"]["mirrored"] and near(d["measurements"]["blenderUnits"]["volume"], 3, 1e-5))
        d, ctx, out = run(tmp, "modified", prism(square(0, 0), 1), lambda o: o.modifiers.new("Smooth", "SUBSURF"))
        e = R.read(os.path.join(out, "modified-evaluated.json"))
        ok("fixtures", "modifier: the authored cube is kept and the modified shape is a separate file", d["topology"]["summary"]["vertices"] == 8 and e["summary"]["vertices"] > 8 and e["modifiers"] == ["SUBSURF"], f"8 and {e['summary']['vertices']} vertices")


def part_errors(a, src):
    with tempfile.TemporaryDirectory() as tmp:
        two = fixture(tmp, "two", [prism(square(0, 0), 1), prism(square(3, 0), 1)])
        cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
        bpy.context.scene.collection.objects.link(cam)
        bpy.ops.wm.save_as_mainfile(filepath=two)
        empty = fixture(tmp, "empty", [([], [])])
        out = os.path.join(tmp, "out")
        cases = [("two meshes and no choice", [two], "expected one mesh object but found 2"), ("a name that does not exist", [two, "--mesh", "glove"], 'no object is called "glove"'), ("a camera chosen as the mesh", [two, "--mesh", "Camera"], "not a mesh"),
                 ("a mesh with no polygons", [empty], "has no polygons"), ("a missing file", [os.path.join(tmp, "none.blend")], "there is no file")]
        runs = [(n, want, blender("extract_reference.py", "--source", *args, "--out", out)) for n, args, want in cases]
        good = blender("extract_reference.py", "--source", two, "--mesh", "shape1", "--out", os.path.join(tmp, "good"))
        for n, want, r in runs:
            log = r.communicate()[0]
            ok("errors", f"{n} stops with a clear message", r.returncode == 2 and want in log, next((l for l in log.splitlines() if "SELECTION ERROR" in l), log[-200:]).replace(tmp, "...")[:170])
        ok("errors", "nothing is written after an error", not os.path.exists(out))
        good.communicate()
        ok("errors", "naming one of the two meshes works", good.returncode == 0 and R.read(os.path.join(tmp, "good", "source-manifest.json"))["selection"]["object"] == "shape1")
        X.extract(fixture(tmp, "cube", [prism(square(0, 0), 1)]), os.path.join(tmp, "cube"), "cube")
        try: A.analyze(os.path.join(tmp, "cube"), "cube", "glove", []); said = "no error"
        except ValueError as e: said = str(e)
        ok("errors", "the glove profile refuses a mesh that is not this glove", "base loop is not in this mesh" in said, said)


def main():
    p = argparse.ArgumentParser(prog="verify_reference.py")
    p.add_argument("--source", required=True); p.add_argument("--in", dest="folder", required=True); p.add_argument("--name", default="reference"); p.add_argument("--profile", default="generic"); p.add_argument("--mesh")
    p.add_argument("--parts", default=",".join(PARTS)); p.add_argument("--report", help="write every check to this file"); p.add_argument("--validation", help="write what was measured to this file")
    a = p.parse_args(X.script_args())
    a.source, a.folder = os.path.abspath(a.source), os.path.abspath(a.folder)
    chosen = a.parts.split(",")
    if set(chosen) - set(PARTS): p.error(f"unknown part. Choose from {', '.join(PARTS)}")
    seconds = {}
    for part in chosen:
        start = time.time()
        try: globals()[f"part_{part}"](a, Source(a.source, a.mesh) if part not in ("schema", "repeat", "views", "fixtures", "errors") else None)
        except Exception as e:
            import traceback
            traceback.print_exc()
            ok(part, "ran to the end", False, repr(e))
        seconds[part] = round(time.time() - start, 2)
    failed = [c for c in CHECKS if not c["pass"]]
    if a.validation:
        R.write(a.validation, "validation", {"name": a.name, "sourceSha256": R.sha256(a.source)}, {"about": "Greatest differences found between the exported JSON and the source mesh. Blender units unless the name says otherwise.", "tolerances": TOL, "results": R.tidy(RESULTS, 12)})
    if a.report:
        with open(a.report, "w", encoding="utf-8", newline="\n") as f: f.write(R.dumps({"passed": len(CHECKS) - len(failed), "failed": len(failed), "blender": bpy.app.version_string, "seconds": seconds, "checks": CHECKS}) + "\n")
    print(f"\n{len(CHECKS) - len(failed)} passed, {len(failed)} failed, {sum(seconds.values()):.0f} s")
    sys.stdout.flush()
    if failed: raise SystemExit(1)


if __name__ == "__main__": main()
