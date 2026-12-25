"""The profile used when none is named. It orients any mesh by its own shape and says nothing about what it is."""
import refmath as R

DESCRIPTION = "Any mesh: axes from its shape, no named regions"


def frame(ctx):
    """Longest direction to y, next to x. Axes are the world axes nearest to the principal axes."""
    W, axes = ctx["world"], [a["axis"] for a in R.surface(ctx["world"])["axes"]]
    free, picked = [0, 1, 2], []
    for a in axes[:2]:
        k = max(free, key=lambda k: abs(a[k]))
        free.remove(k); picked.append([float(i == k) for i in range(3)])
    y, x = picked
    box = R.bounds(W["points"])
    return {"origin": box["center"], "x": x, "y": y, "length": max(box["size"]), "notes": {
        "x": "measured: world axis nearest the second principal axis", "y": "measured: world axis nearest the longest principal axis", "z": "x cross y",
        "origin": "measured: middle of the bounding box", "scale": "1 unit is the longest side of the bounding box"}}


def regions(ctx): return ["whole"] * ctx["polygonCount"], {"whole": {"status": "not analysed", "rule": "the whole mesh"}}
def landmarks(ctx): return [], []


def sections(ctx):
    b, out = R.bounds(ctx["mesh"]["points"]), []
    for k, name in enumerate("xyz"):
        n, across = [float(i == k) for i in range(3)], [float(i == (k + 1) % 3) for i in range(3)]
        for i in range(ctx["options"]["sections"]):
            o = [0.0, 0.0, 0.0]
            o[k] = b["min"][k] + b["size"][k] * (i + 0.5) / ctx["options"]["sections"]
            out.append({"id": f"{name}{i + 1:02d}", "group": f"across-{name}", "origin": o, "normal": n, "across": across, "outline": 12})
    return out


def measurements(ctx): return {}
