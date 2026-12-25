"""Turns extracted JSON into normalized coordinates, measurements, cross-sections and surface samples.

    blender --background --factory-startup --python-exit-code 1 --python analyze_reference.py -- --in folder --name glove --profile glove

It reads only the JSON, never the .blend file, so any Python 3.10 or later can run it too:

    python analyze_reference.py --in folder --name glove --profile glove
"""
import argparse
import importlib
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import refmath as R

SEED = 41041


def load(folder, name, profile="generic", sections=8):
    """Everything a profile needs. world is measured from the exact local coordinates."""
    topo, geo = R.read(os.path.join(folder, f"{name}-topology.json")), R.read(os.path.join(folder, f"{name}-geometry.json"))
    return context(topo["polygons"], topo["edges"], topo["triangulation"]["triangles"], topo["triangulation"]["trianglePolygons"], geo["local"]["vertices"], geo["matrices"]["localToWorld"], importlib.import_module(f"profiles.{profile}"), topo["defects"], sections)


def context(polygons, edges, tris, poly_of, vertices, to_world, profile, faults=None, sections=8):
    mirrored = R.det3(to_world) < 0
    if mirrored: tris = [t[::-1] for t in tris]  # a mirrored object turns its faces inside out, so turn them back
    ctx = {"polygons": polygons, "edges": edges, "polygonCount": len(polygons), "mirrored": mirrored, "options": {"sections": sections}, "profile": profile, "local": vertices, "toWorld": to_world,
           "world": {"points": [R.apply(to_world, p) for p in vertices], "tris": tris, "polyOf": poly_of}}
    ctx["closed"] = R.is_closed(faults or R.topology(len(vertices), polygons, edges))
    f = profile.frame(ctx)
    x, y = f["x"], f["y"]
    rot = [x, y, R.cross(x, y)]
    s = 1 / f["length"]
    into = [R.mul(r, s) + [-R.dot(r, f["origin"]) * s] for r in rot] + [[0.0, 0.0, 0.0, 1.0]]
    ctx.update(frame=f, scale=s, worldToNormalized=into, normalizedToWorld=R.inverse(into), localToNormalized=R.matmul(into, to_world))
    ctx["normalizedToLocal"] = R.inverse(ctx["localToNormalized"])
    ctx["mesh"] = {"points": [R.apply(ctx["localToNormalized"], p) for p in vertices], "tris": tris, "polyOf": poly_of}
    ctx["regions"], ctx["regionRules"] = profile.regions(ctx)
    return ctx


def measure(ctx):
    M, P, polys, names = ctx["mesh"], ctx["mesh"]["points"], ctx["polygons"], ctx["regions"]
    s, box = R.surface(M), R.bounds(P)
    areas, normals = [0.0] * len(polys), [[0.0] * 3 for _ in polys]
    for t, i in zip(M["tris"], M["polyOf"]):
        n = R.tri_cross(P, t)
        areas[i] += R.norm(n) / 2; normals[i] = R.add(normals[i], n)
    owner = {}
    for i, p in enumerate(polys):
        for k, a in enumerate(p): owner.setdefault(R.edge(a, p[(k + 1) % len(p)]), []).append(i)
    folds = [math.degrees(math.acos(max(-1, min(1, R.dot(R.unit(normals[u[0]]), R.unit(normals[u[1]])))))) for u in owner.values() if len(u) == 2]
    k3 = ctx["frame"]["length"]
    parts = {}
    for r in ctx["regionRules"]:
        ids = [i for i, n in enumerate(names) if n == r]
        vs = sorted({v for i in ids for v in polys[i]})
        parts[r] = {**ctx["regionRules"][r], "polygons": len(ids), "vertices": len(vs), "area": sum(areas[i] for i in ids), "bounds": R.bounds([P[v] for v in vs]) if vs else None}
    solid = R.solid(M) if ctx["closed"] else None
    return {
        "unit": "normalized units. Multiply lengths by blenderUnitsPerUnit, areas by its square and volumes by its cube", "blenderUnitsPerUnit": k3,
        "overall": {
            "bounds": box, "width": box["size"][0], "length": box["size"][1], "thickness": box["size"][2], "surfaceArea": s["area"], "surfaceCenter": s["centroid"],
            "volume": solid["volume"] if solid else None, "volumeCenter": solid["centroid"] if solid else None, "volumeNote": "The surface is closed, so the volume is valid. Bent polygons are measured on Blender's triangles." if solid else "The surface is not closed, so it has no valid volume.",
            "principalAxes": s["axes"], "orientedBox": R.oriented_box(P, [a["axis"] for a in s["axes"]]), "orientedBoxNote": "Lined up with the principal axes. It is not the smallest possible box."},
        "blenderUnits": {"size": R.bounds(ctx["world"]["points"])["size"], "surfaceArea": s["area"] * k3 ** 2, "volume": solid["volume"] * k3 ** 3 if solid else None},
        "edgeAngles": {"note": "angle between the two polygons at each edge. 0 is flat", "over15": sum(a > 15 for a in folds), "over40": sum(a > 40 for a in folds), "over65": sum(a > 65 for a in folds), "largest": max(folds, default=0), "edges": len(folds)},
        "regions": parts, "profile": ctx["profile"].measurements(ctx),
    }


def cut(ctx):
    out, M = [], ctx["mesh"]
    authored = {R.edge(*e) for e in ctx["edges"]}
    for q in ctx["profile"].sections(ctx):
        s = R.section(M, q["origin"], q["normal"], q["across"])
        rows = []
        for i, c in enumerate(s["contours"]):
            share = {}
            for k, t in enumerate(c["triangles"]):
                if t is None: continue
                r = ctx["regions"][M["polyOf"][t]]
                share[r] = share.get(r, 0) + math.dist(c["points"][k], c["points"][(k + 1) % len(c["points"])])
            whole = sum(share.values()) or 1
            row = {"contour": i, "closed": c["closed"], "hole": c["area"] is not None and c["area"] < 0, "regions": {r: share[r] / whole for r in sorted(share, key=lambda r: -share[r])},
                   **{k: c[k] for k in ("width", "thickness", "perimeter")}, "area": abs(c["area"]) if c["area"] else None, "centroid": c["centroid"], "roundness": c.get("roundness"), "solidity": c.get("solidity"),
                   "exact": {"points": c["points"], "meshEdges": c["edges"], "alongEdge": c["t"], "onAuthoredEdge": [tuple(e) in authored for e in c["edges"]]}}
            if c["closed"] and c["area"]: row["simplified"] = {"count": q["outline"], **R.simplify(c, q["outline"], s)}
            rows.append(row)
        out.append({"id": q["id"], "group": q["group"], "plane": {k: s[k] for k in ("origin", "normal", "u", "v")}, "contourCount": len(rows), "contours": rows})
    return out


def analyze(folder, name, profile="generic", counts=(512, 2048, 8192), seed=SEED, sections=8):
    ctx = load(folder, name, profile, sections)
    head = {"name": name, "sourceSha256": R.read(os.path.join(folder, "source-manifest.json"))["sourceSha256"]}
    save = lambda part, kind, body: R.write(os.path.join(folder, f"{name}-{part}.json"), kind, head, R.tidy(body))
    f, back = ctx["frame"], ctx["normalizedToLocal"]
    axes = [f["x"], f["y"], R.cross(f["x"], f["y"])]
    R.write(os.path.join(folder, f"{name}-normalized.json"), "normalized", head, {
        **R.tidy({"profile": profile, "about": ctx["profile"].DESCRIPTION, "convention": {
            "handed": "right", "axesInWorld": dict(zip("xyz", axes)), "originInWorld": f["origin"], "blenderUnitsPerUnit": f["length"], "unitsPerBlenderUnit": ctx["scale"], "scaling": "the same on every axis", "mirrored": False, "notes": f["notes"],
            "warning": "These are not Gem Rumble's axes. Convert on purpose when the shape is used."}}),
        "matrices": {"convention": "row by row, for column vectors. The world matrices are not rounded", **{k: ctx[k] for k in ("worldToNormalized", "normalizedToWorld", "localToNormalized", "normalizedToLocal")}},
        **R.tidy({"vertices": ctx["mesh"]["points"], "polygonRegions": ctx["regions"], "regionStatus": "inferred" if profile != "generic" else "not analysed"})})
    marks, missing = ctx["profile"].landmarks(ctx)
    save("landmarks", "landmarks", {"unit": "normalized", "landmarks": [{**m, "blenderLocal": R.apply(back, m["position"])} for m in marks], "notIdentified": missing})
    save("measurements", "measurements", measure(ctx))
    save("cross-sections", "sections", {
        "unit": "normalized", "notes": {
            "exact": "Points where the plane crosses the triangulated surface. Each lies on the mesh edge given, alongEdge of the way from its first vertex to its second.",
            "simplified": "A fixed number of points for a loft outline. All lie on the exact contour, start at the point nearest in angle to +u and run anticlockwise seen from the normal's tip.",
            "error": "maxError is the greatest distance between the two outlines, tested at 17 places on every edge. areaError is a fraction.", "width": "along u", "thickness": "along v",
            "solidity": "area divided by the area of a rubber band around the outline. 1 means no hollows", "roundness": "1 for a circle"},
        "sections": cut(ctx)})
    for n in counts:
        rows = R.sample(ctx["mesh"], n, seed)
        save(f"surface-{n}", "surface", {
            "unit": "normalized", "count": n, "seed": seed, "method": "The surface is cut into equal shares of area and one random point is drawn in each (Python random.Random). triangle is a row of the topology file's triangulation, and barycentric follows its corner order" + (", reversed because the object is mirrored." if ctx["mirrored"] else "."),
            "columns": ["position", "normal", "triangle", "barycentric", "region"],
            "samples": [[r["point"], r["normal"], r["triangle"], r["barycentric"], ctx["regions"][ctx["mesh"]["polyOf"][r["triangle"]]]] for r in rows]})
    return ctx


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser(prog="analyze_reference.py")
    p.add_argument("--in", dest="folder", required=True); p.add_argument("--name", default="reference")
    p.add_argument("--profile", default="generic", choices=sorted(f[:-3] for f in os.listdir(os.path.join(HERE, "profiles")) if f.endswith(".py") and f != "__init__.py"))
    p.add_argument("--samples", default="512,2048,8192", help="point counts, separated by commas"); p.add_argument("--seed", type=int, default=SEED)
    p.add_argument("--sections", type=int, default=8, help="cuts along each axis, for the generic profile")
    a = p.parse_args(argv)
    ctx = analyze(a.folder, a.name, a.profile, [int(n) for n in a.samples.split(",") if n], a.seed, a.sections)
    print(f"analysed {a.name}: {len(ctx['polygons'])} polygons, profile {a.profile}")


if __name__ == "__main__": main()
