"""Crumb's glove, `reference/crumb gloves.blend`. Every region and landmark here is inferred from the shape.

If the glove is remodelled, THUMB_BASE must be chosen again. The profile stops with a message when that loop is missing.
"""
import math

import refmath as R

DESCRIPTION = "Crumb's mitten: cuff, wrist, palm, fingers and thumb"
OWNER_SAYS = "left"  # from the GR-4.1 brief
THUMB_BASE = [22, 168, 19, 62, 170, 60, 149]  # source vertices of the authored edge loop where the thumb leaves the hand
VIEWS = {"front": "fingertips", "back": "cuff end", "left": "little-finger side", "right": "thumb side", "top": "back of the hand", "bottom": "palm side"}  # what Blender's own views show
STEP = 0.005  # spacing of the scan along the hand, in normalized units


def split_thumb(ctx):
    """Polygons on the thumb side of the base loop, which must be a real loop of edges that cuts the mesh in two."""
    pairs = {R.edge(a, THUMB_BASE[(i + 1) % len(THUMB_BASE)]) for i, a in enumerate(THUMB_BASE)}
    if not pairs <= {R.edge(*e) for e in ctx["edges"]}: raise ValueError("glove profile: the thumb's base loop is not in this mesh. Choose THUMB_BASE again")
    near = {}
    for i, p in enumerate(ctx["polygons"]):
        for k, a in enumerate(p): near.setdefault(R.edge(a, p[(k + 1) % len(p)]), []).append(i)
    sides, left = [], set(range(len(ctx["polygons"])))
    while left:
        side, stack = set(), [min(left)]
        while stack:
            i = stack.pop()
            if i in side: continue
            side.add(i)
            p = ctx["polygons"][i]
            for k, a in enumerate(p):
                e = R.edge(a, p[(k + 1) % len(p)])
                if e not in pairs: stack += near[e]
        sides.append(side); left -= side
    if len(sides) != 2: raise ValueError(f"glove profile: the thumb's base loop makes {len(sides)} pieces, not 2. Choose THUMB_BASE again")
    return min(sides, key=len)


def frame(ctx):
    W = ctx["world"]
    P, longest = W["points"], R.surface(W)["axes"][0]["axis"]
    k = max(range(3), key=lambda k: abs(longest[k]))  # the hand was modelled along a world axis, so use that and record how far off the principal axis is
    axis = [float(i == k) for i in range(3)]
    spans = [min(p[k] for p in P), max(p[k] for p in P)]
    flat = [0.0, 0.0]  # flat area facing out at each end: the cuff is cut off flat, the fingertips are not
    middle = [[0.0] * 3, [0.0] * 3]
    for t in W["tris"]:
        n = R.tri_cross(P, t)
        a, c = R.norm(n) / 2, R.mul(R.add(R.add(P[t[0]], P[t[1]]), P[t[2]]), 1 / 3)
        for end, s in ((0, -1), (1, 1)):
            if n[k] * s / (2 * a) > 0.99 and abs(c[k] - spans[end]) < 0.02 * (spans[1] - spans[0]): flat[end] += a; middle[end] = R.add(middle[end], R.mul(c, a))
    cuff = 0 if flat[0] > flat[1] else 1
    y, origin = R.mul(axis, 1.0 if cuff == 0 else -1.0), R.mul(middle[cuff], 1 / flat[cuff])
    thumb = split_thumb(ctx)
    tip = R.mul([sum(P[v][i] for v in {v for f in thumb for v in ctx["polygons"][f]}) for i in range(3)], 1 / len({v for f in thumb for v in ctx["polygons"][f]}))
    others = [i for i in range(3) if i != k]
    body = {v for i, p in enumerate(ctx["polygons"]) if i not in thumb for v in p}
    size = {i: max(P[v][i] for v in body) - min(P[v][i] for v in body) for i in others}
    w = max(others, key=lambda i: size[i])
    x = [float(i == w) * (1 if tip[w] > origin[w] else -1) for i in range(3)]
    length = max(R.dot(R.sub(p, origin), y) for p in P)
    return {"origin": origin, "x": x, "y": y, "length": length, "notes": {
        "x": "across the palm, towards the thumb. The direction is measured. That this lobe is the thumb is inferred",
        "y": "from wrist to fingertips. The axis is measured. That the flat end is the cuff is inferred",
        "z": "x cross y. See handedness for which side is the palm",
        "origin": "wrist attachment center: middle of the flat area that closes the cuff. Its position is measured, its purpose inferred",
        "scale": "1 unit is the distance from the origin to the farthest fingertip point, along y",
        "tilt": {"degreesFromLongestPrincipalAxis": math.degrees(math.acos(min(1, abs(longest[k])))), "why": "The thumb pulls the principal axis sideways. The glove is modelled along a Blender axis, so that axis is used"},
        "flatAreaAtEnds": {"cuff": flat[cuff], "fingertips": flat[1 - cuff]}, "bodySizeWithoutThumb": {"xyz"[i]: s for i, s in size.items()}}}


def scan(ctx):
    """Size of the largest outline at even steps from cuff (0) to fingertips (1)."""
    if "scan" not in ctx:
        rows = []
        for i in range(1, round(1 / STEP)):
            c = R.section(ctx["mesh"], [0, i * STEP, 0], [0, 1, 0], [1, 0, 0])["contours"]
            rows.append({"y": i * STEP, "area": c[0]["area"], "width": c[0]["width"], "thickness": c[0]["thickness"], "perimeter": c[0]["perimeter"], "center": c[0]["centroid"], "count": len(c)})
        ctx["scan"] = rows
    return ctx["scan"]


def limits(ctx):
    """Where each region starts along y, found from changes in the outline."""
    if "limits" in ctx: return ctx["limits"]
    rows = scan(ctx)
    lip = max(range(1, len(rows) // 4), key=lambda i: rows[i - 1]["perimeter"] - rows[i]["perimeter"])
    before = [r for r in rows if rows[lip]["y"] <= r["y"] < 0.5]
    wrist = min(before, key=lambda r: r["area"])
    slim = [r["y"] for r in before if r["area"] <= 1.1 * wrist["area"]]
    split = [r["y"] for r in rows if r["count"] > 1]
    lean = lambda i: (rows[i + 5]["center"][2] - rows[i - 5]["center"][2]) / (rows[i + 5]["y"] - rows[i - 5]["y"])
    first = next(i for i, r in enumerate(rows) if r["y"] > max(split) + 5 * STEP)
    slopes = [(rows[i]["y"], lean(i)) for i in range(first, len(rows) - 15)]
    top = max(s for _, s in slopes)
    bend = next(y for y, s in slopes if s > top / 2)
    after = [r for r in rows if r["y"] > max(split)]
    widest = max(r["width"] for r in after)
    ctx["limits"] = {"lipEnd": rows[lip]["y"] - STEP / 2, "wristNarrowest": wrist["y"], "wristStart": min(slim), "wristEnd": max(slim), "thumbSeparate": [min(split), max(split)], "fingerBend": bend, "fingertip": next(r["y"] for r in after if r["width"] < 0.9 * widest)}
    return ctx["limits"]


def regions(ctx):
    L, thumb = limits(ctx), split_thumb(ctx)
    P, ring = ctx["mesh"]["points"], set(THUMB_BASE)
    names, polys = [], ctx["polygons"]
    for i, p in enumerate(polys):
        y = sum(P[v][1] for v in p) / len(p)
        if i in thumb: names.append("thumb")
        elif ring & set(p): names.append("thumb-transition")
        else: names.append("cuff-lip" if y < L["lipEnd"] else "cuff" if y < L["wristStart"] else "wrist" if y < L["wristEnd"] else "palm" if y < L["fingerBend"] else "fingers" if y < L["fingertip"] else "fingertip")
    rules = {
        "cuff-lip": f"before y {L['lipEnd']:.4f}, where the outline steps in the most. Includes the flat face that closes the cuff",
        "cuff": f"from the lip to y {L['wristStart']:.3f}", "wrist": f"y {L['wristStart']:.3f} to {L['wristEnd']:.3f}, where the outline's area is within 10% of its smallest",
        "palm": f"y {L['wristEnd']:.3f} to {L['fingerBend']:.3f}", "fingers": f"y {L['fingerBend']:.3f} to {L['fingertip']:.3f}, from where the middle line starts to bend. One mitten body with no separate fingers",
        "fingertip": f"past y {L['fingertip']:.3f}, where the width drops below 90% of the finger body's widest",
        "thumb": f"beyond the authored edge loop through source vertices {THUMB_BASE}", "thumb-transition": "polygons of the hand that touch that loop"}
    return names, {k: {"status": "inferred", "rule": v + ("" if k.startswith("thumb") else ". Polygons are placed by the average of their corners, so edges are uneven")} for k, v in rules.items()}


def thumb_axis(ctx):
    P, thumb = ctx["mesh"]["points"], split_thumb(ctx)
    mean = lambda vs: R.mul([sum(P[v][k] for v in vs) for k in range(3)], 1 / len(vs))
    base = mean(THUMB_BASE)
    inner = sorted({v for f in thumb for v in ctx["polygons"][f]} - set(THUMB_BASE))
    axis = R.unit(R.sub(mean(inner), base))
    tip = max(inner, key=lambda v: R.dot(R.sub(P[v], base), axis))
    return base, axis, tip, R.dot(R.sub(P[tip], base), axis)


def handedness(ctx):
    """Which hand this is, from three directions: fingers, thumb and palm."""
    rows, L = scan(ctx), limits(ctx)
    near = lambda y: min(rows, key=lambda r: abs(r["y"] - y))
    curl = rows[-3]["center"][2] - near(L["wristNarrowest"])["center"][2]
    base, axis, tip, length = thumb_axis(ctx)
    lean = ctx["mesh"]["points"][tip][2] - near(L["wristNarrowest"])["center"][2]
    if curl * lean <= 0: return {"status": "uncertain", "why": "the fingers and thumb bend to opposite sides", "ownerSays": OWNER_SAYS, "agrees": None}
    palm = [0.0, 0.0, math.copysign(1.0, curl)]
    hand = "left" if R.dot(R.cross(palm, [0, 1, 0]), [1, 0, 0]) > 0 else "right"
    return {
        "status": "inferred", "geometry": hand, "ownerSays": OWNER_SAYS, "agrees": hand == OWNER_SAYS, "palmFaces": palm,
        "evidence": {"fingertipOffsetTowardsPalm": abs(curl), "thumbTipOffsetTowardsPalm": abs(lean), "mirroredInBlender": ctx["mirrored"]},
        "rule": "On a left hand, palm x fingers points to the thumb. On a right hand it points away from it",
        "action": "Reported only. Nothing was mirrored"}


def landmarks(ctx):
    L, P = limits(ctx), ctx["mesh"]["points"]
    names, polys, out = regions(ctx)[0], ctx["polygons"], []
    used = lambda r: sorted({v for i, p in enumerate(polys) if names[i] in r for v in p})
    body = used(["cuff-lip", "cuff", "wrist", "palm", "fingers", "fingertip", "thumb-transition"])

    def put(id, region, point, how, vertex=None): out.append({"id": id, "region": region, "position": point, "sourceVertex": vertex, "positionIs": "measured", "meaningIs": "inferred", "method": how})
    def at(id, region, v, how): put(id, region, P[v][:], how, v)
    put("wrist-attachment-center", "cuff-lip", [0.0, 0.0, 0.0], "middle of the flat area that closes the cuff")
    lip = used(["cuff-lip"])
    for id, k, s in (("cuff-opening-thumb-side", 0, 1), ("cuff-opening-little-finger-side", 0, -1), ("cuff-opening-palm-side", 2, 1), ("cuff-opening-back-side", 2, -1)): at(id, "cuff-lip", max(lip, key=lambda v: P[v][k] * s), "farthest cuff lip vertex in that direction")
    slice_at = lambda y: R.section(ctx["mesh"], [0, y, 0], [0, 1, 0], [1, 0, 0])["contours"][0]
    put("cuff-lip-step-center", "cuff-lip", slice_at(L["lipEnd"])["centroid"], "middle of the outline where the lip steps in")
    c = slice_at(L["wristNarrowest"])
    put("wrist-narrowest-center", "wrist", c["centroid"], "middle of the outline with the smallest area between cuff and thumb")
    for id, s in (("wrist-thumb-side", 1), ("wrist-little-finger-side", -1)): put(id, "wrist", max(c["points"], key=lambda p: p[0] * s), "widest point of that outline")
    palm = [v for v in used(["palm", "thumb-transition"]) if v in body and v not in THUMB_BASE]
    at("palm-little-finger-edge", "palm", min(palm, key=lambda v: P[v][0]), "farthest palm vertex from the thumb side")
    put("finger-bend-center", "fingers", slice_at(L["fingerBend"])["centroid"], "middle of the outline where the middle line starts to bend")
    at("fingertip", "fingertip", max(body, key=lambda v: P[v][1]), "farthest vertex from the cuff")
    base, axis, tip, length = thumb_axis(ctx)
    put("thumb-base-center", "thumb", base, "average of the thumb's base loop")
    at("thumb-tip", "thumb", tip, "farthest thumb vertex along the thumb's axis")
    cleft = max((v for v in used(["thumb"]) if P[v][1] <= L["thumbSeparate"][0] + 1e-9), key=lambda v: P[v][1])
    at("thumb-cleft", "thumb", cleft, "vertex where outlines across the hand split into hand and thumb")
    at("thumb-outer-junction", "thumb-transition", min(THUMB_BASE, key=lambda v: P[v][1]), "base loop vertex nearest the cuff")
    missing = [{"name": n, "why": w} for n, w in (
        ("separate fingers and finger gaps", "the finger end is one smooth mitten body"), ("knuckles and finger joints", "no edges or bumps mark them. Only one overall bend can be measured"),
        ("thumb joint", "the thumb has no crease along its length"), ("seams, stitching and fold lines", "no seam or sharp edge is marked"),
        ("inside of the cuff", "the cuff is closed by a flat face, so there is no opening or wall thickness to measure"))]
    return out, missing


def sections(ctx):
    L, out = limits(ctx), []

    def put(id, group, origin, normal, across, outline=12): out.append({"id": id, "group": group, "origin": origin, "normal": normal, "across": across, "outline": outline})
    def cut(group, ys):
        for y in ys: put(f"{group}-{round(y * 1000):03d}", group, [0.0, y, 0.0], [0.0, 1.0, 0.0], [1.0, 0.0, 0.0])
    between = lambda a, b, n: [round(a + (b - a) * i / (n - 1), 3) for i in range(n)]
    lo, hi = L["thumbSeparate"]
    base_y = [ctx["mesh"]["points"][v][1] for v in THUMB_BASE]
    cut("cuff", [round(L["lipEnd"] / 2, 3), round(L["lipEnd"] - 0.003, 3), round(L["lipEnd"] + 0.006, 3), round((L["lipEnd"] + L["wristStart"]) / 2, 3), round(L["wristStart"] - 0.01, 3)])
    cut("wrist", sorted({*between(L["wristStart"], L["wristEnd"], 3), round(L["wristNarrowest"], 3)}))
    cut("transition", between(min(base_y) - 0.01, lo - 0.004, 9) + between(lo + 0.002, hi, 3))
    cut("palm", between(hi + 0.006, L["fingerBend"], 3))
    cut("fingers", between(L["fingerBend"] + 0.03, L["fingertip"], 5))
    cut("fingertip", between(L["fingertip"] + 0.02, 0.995, 5))
    b = R.bounds(ctx["mesh"]["points"])
    for i in range(7):
        x = round(b["min"][0] + b["size"][0] * (i + 0.5) / 7, 3)
        put(f"side-{i + 1}", "longitudinal-side", [x, 0.0, 0.0], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0], 24)
        z = round(b["min"][2] + b["size"][2] * (i + 0.5) / 7, 3)
        put(f"flat-{i + 1}", "longitudinal-flat", [0.0, 0.0, z], [0.0, 0.0, 1.0], [1.0, 0.0, 0.0], 24)
    base, axis, tip, length = thumb_axis(ctx)
    for f in (-0.3, -0.15, 0.0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9): put(f"thumb-{'in' if f < 0 else 'at'}-{abs(round(f * 100)):02d}", "thumb" if f >= 0 else "thumb-transition", R.add(base, R.mul(axis, f * length)), axis, [0.0, 1.0, 0.0], 8)
    return out


def measurements(ctx):
    L, rows = limits(ctx), scan(ctx)
    base, axis, tip, length = thumb_axis(ctx)
    near = lambda y: {k: v for k, v in min(rows, key=lambda r: abs(r["y"] - y)).items() if k in ("y", "width", "thickness", "perimeter", "area")}
    lip, neck = near(L["lipEnd"] - 0.01), near(L["lipEnd"] + 0.01)
    past = [r for r in rows if r["y"] > L["thumbSeparate"][1]]
    P, ring = ctx["mesh"]["points"], THUMB_BASE
    return {
        "status": "sizes are measured, names are inferred", "unit": "normalized, hand length = 1", "handedness": handedness(ctx), "limitsAlongY": L,
        "cuffLip": {**lip, "length": L["lipEnd"], "standsProud": {"eachSideAcross": (lip["width"] - neck["width"]) / 2, "eachSideThrough": (lip["thickness"] - neck["thickness"]) / 2}},
        "cuffBelowLip": neck, "wristNarrowest": near(L["wristNarrowest"]), "handJustPastThumb": near(L["thumbSeparate"][1] + STEP), "handWidestPastThumb": max(r["width"] for r in past),
        "fingerBend": {**near(L["fingerBend"]), "tipOffsetTowardsPalm": abs(rows[-3]["center"][2] - min(rows, key=lambda r: abs(r["y"] - L["fingerBend"]))["center"][2])},
        "thumb": {"axis": axis, "length": length, "baseLoopLength": sum(math.dist(P[a], P[ring[i - 1]]) for i, a in enumerate(ring)), "degreesFromFingers": math.degrees(math.acos(axis[1])), "degreesTowardsPalm": math.degrees(math.asin(abs(axis[2]))),
                  "separateFromHand": {"from": L["thumbSeparate"][0], "to": L["thumbSeparate"][1], "note": "the only part of y where an outline across the hand shows hand and thumb apart"}},
        "scanAlongY": [{k: r[k] for k in ("y", "width", "thickness", "perimeter", "area", "center", "count")} for r in rows[::4]],
    }
