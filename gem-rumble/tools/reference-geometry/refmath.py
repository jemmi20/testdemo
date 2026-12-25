"""Geometry maths for reference models. Plain Python: no Blender, no other packages.

A mesh here is {"points": [[x, y, z]], "tris": [[a, b, c]], "polyOf": [polygon index of each triangle]}, with
triangles wound so that their normals point outwards.
"""
import bisect
import hashlib
import json
import math
import random

SCHEMA = "reference-geometry/1"


# ---------- vectors and matrices (matrices are 4x4, row by row, and act on column vectors) ----------
def sub(a, b): return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
def add(a, b): return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
def mul(a, k): return [a[0] * k, a[1] * k, a[2] * k]
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def norm(a): return math.sqrt(dot(a, a))
def lerp(a, b, t): return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def unit(a):
    length = norm(a)
    return mul(a, 1 / length) if length else [0.0, 0.0, 0.0]


def matmul(a, b): return [[sum(a[r][k] * b[k][c] for k in range(4)) for c in range(4)] for r in range(4)]
def apply(m, p): return [m[r][0] * p[0] + m[r][1] * p[1] + m[r][2] * p[2] + m[r][3] for r in range(3)]
def turn(m, v): return [m[r][0] * v[0] + m[r][1] * v[1] + m[r][2] * v[2] for r in range(3)]
def det3(m): return dot(m[0][:3], cross(m[1][:3], m[2][:3]))


def inverse(m):
    """Inverse of an affine matrix."""
    d = det3(m)
    if abs(d) < 1e-15: raise ValueError("the matrix flattens space and cannot be inverted")
    a, b, c = m[0][:3], m[1][:3], m[2][:3]
    cols = [mul(cross(b, c), 1 / d), mul(cross(c, a), 1 / d), mul(cross(a, b), 1 / d)]
    rows = [[cols[k][r] for k in range(3)] for r in range(3)]
    t = [m[r][3] for r in range(3)]
    return [rows[r] + [-dot(rows[r], t)] for r in range(3)] + [[0.0, 0.0, 0.0, 1.0]]


def eigen(m):
    """Eigenvalues and vectors of a symmetric 3x3 matrix, largest first (Jacobi rotations)."""
    a, v = [r[:] for r in m], [[float(i == j) for j in range(3)] for i in range(3)]
    for _ in range(60):
        p, q = max(((0, 1), (0, 2), (1, 2)), key=lambda k: abs(a[k[0]][k[1]]))
        if abs(a[p][q]) < 1e-15: break
        h = (a[q][q] - a[p][p]) / (2 * a[p][q])
        t = (1 if h >= 0 else -1) / (abs(h) + math.sqrt(h * h + 1))
        c = 1 / math.sqrt(t * t + 1)
        s = t * c
        for k in range(3): a[k][p], a[k][q] = c * a[k][p] - s * a[k][q], s * a[k][p] + c * a[k][q]
        for k in range(3): a[p][k], a[q][k] = c * a[p][k] - s * a[q][k], s * a[p][k] + c * a[q][k]
        for k in range(3): v[k][p], v[k][q] = c * v[k][p] - s * v[k][q], s * v[k][p] + c * v[k][q]
    out = []
    for i in sorted(range(3), key=lambda i: -a[i][i]):
        axis = [v[k][i] for k in range(3)]
        if max(axis, key=abs) < 0: axis = mul(axis, -1)  # the sign means nothing, so make it repeatable
        out.append((a[i][i], axis))
    return out


# ---------- measuring ----------
def tri_cross(P, t): return cross(sub(P[t[1]], P[t[0]]), sub(P[t[2]], P[t[0]]))


def bounds(P):
    lo, hi = [min(p[k] for p in P) for k in range(3)], [max(p[k] for p in P) for k in range(3)]
    return {"min": lo, "max": hi, "size": sub(hi, lo), "center": mul(add(lo, hi), 0.5)}


def surface(mesh):
    """Area, area centroid and principal axes, integrated exactly over the triangles."""
    P, total, first = mesh["points"], 0.0, [0.0] * 3
    second = [[0.0] * 3 for _ in range(3)]
    for t in mesh["tris"]:
        a, s = norm(tri_cross(P, t)) / 2, [sum(P[i][k] for i in t) for k in range(3)]
        total += a
        for k in range(3):
            first[k] += a * s[k] / 3
            for j in range(3): second[k][j] += a / 12 * (sum(P[i][k] * P[i][j] for i in t) + s[k] * s[j])
    if not total: raise ValueError("the surface has no area")
    c = mul(first, 1 / total)
    axes = eigen([[second[k][j] / total - c[k] * c[j] for j in range(3)] for k in range(3)])
    return {"area": total, "centroid": c, "axes": [{"axis": v, "spread": math.sqrt(max(0.0, w))} for w, v in axes]}


def solid(mesh):
    """Signed volume and its centroid. Only meaningful for a closed, consistently wound surface."""
    P, v6, c = mesh["points"], 0.0, [0.0] * 3
    for a, b, d in mesh["tris"]:
        v = dot(P[a], cross(P[b], P[d]))
        v6 += v
        for k in range(3): c[k] += v * (P[a][k] + P[b][k] + P[d][k]) / 4
    return {"volume": v6 / 6, "centroid": mul(c, 1 / v6) if abs(v6) > 1e-15 else None}


def oriented_box(P, axes):
    spans = [(min(dot(p, a) for p in P), max(dot(p, a) for p in P)) for a in axes]
    c = [sum(axes[i][k] * sum(spans[i]) / 2 for i in range(3)) for k in range(3)]
    return {"center": c, "axes": axes, "size": [b - a for a, b in spans]}


def nearest_on_triangle(p, a, b, c):
    ab, ac, ap = sub(b, a), sub(c, a), sub(p, a)
    d1, d2 = dot(ab, ap), dot(ac, ap)
    if d1 <= 0 and d2 <= 0: return a
    bp = sub(p, b)
    d3, d4 = dot(ab, bp), dot(ac, bp)
    if d3 >= 0 and d4 <= d3: return b
    vc = d1 * d4 - d3 * d2
    if vc <= 0 <= d1 and d3 <= 0: return lerp(a, b, d1 / (d1 - d3) if d1 != d3 else 0)
    cp = sub(p, c)
    d5, d6 = dot(ab, cp), dot(ac, cp)
    if d6 >= 0 and d5 <= d6: return c
    vb = d5 * d2 - d1 * d6
    if vb <= 0 <= d2 and d6 <= 0: return lerp(a, c, d2 / (d2 - d6) if d2 != d6 else 0)
    va = d3 * d6 - d5 * d4
    if va <= 0 and d4 >= d3 and d5 >= d6:
        k = (d4 - d3) + (d5 - d6)
        return lerp(b, c, (d4 - d3) / k if k else 0)
    k = 1 / (va + vb + vc)
    return add(a, add(mul(ab, vb * k), mul(ac, vc * k)))


def distance_to_surface(p, mesh):
    P = mesh["points"]
    return min(norm(sub(p, nearest_on_triangle(p, P[a], P[b], P[c]))) for a, b, c in mesh["tris"])


# ---------- topology ----------
def edge(a, b): return (a, b) if a < b else (b, a)


def topology(count, polygons, edges):
    """Defects and connected pieces of a polygon mesh, as authored."""
    uses = {edge(*e): [] for e in edges}
    for i, p in enumerate(polygons):
        for k, a in enumerate(p): uses.setdefault(edge(a, p[(k + 1) % len(p)]), []).append((i, a < p[(k + 1) % len(p)]))
    boundary = sorted(e for e, u in uses.items() if len(u) == 1)
    parent = list(range(count))

    def root(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    for a, b in uses: parent[max(root(a), root(b))] = min(root(a), root(b))
    groups = {}
    for i in range(count): groups.setdefault(root(i), []).append(i)
    where = {r: k for k, r in enumerate(sorted(groups))}
    pieces = [{"vertices": groups[r], "polygons": [], "edges": 0} for r in sorted(groups)]
    for i, p in enumerate(polygons): pieces[where[root(p[0])]]["polygons"].append(i)
    for a, _ in uses: pieces[where[root(a)]]["edges"] += 1
    for p in pieces: p["eulerCharacteristic"] = len(p["vertices"]) - p["edges"] + len(p["polygons"])
    fans = []  # vertices where two or more separate fans of faces touch at one point
    at = {}
    for i, p in enumerate(polygons):
        for k, a in enumerate(p): at.setdefault(a, []).append((p[k - 1], p[(k + 1) % len(p)]))
    for v, ends in sorted(at.items()):
        link = {}
        for a, b in ends: link.setdefault(a, set()).add(b); link.setdefault(b, set()).add(a)
        seen, stack = set(), [min(link)]
        while stack:
            n = stack.pop()
            if n not in seen: seen.add(n); stack += link[n]
        if len(seen) < len(link): fans.append(v)
    return {
        "boundaryEdges": boundary, "boundaryLoops": loops(boundary),
        "nonManifoldEdges": sorted(e for e, u in uses.items() if len(u) > 2),
        "looseEdges": sorted(e for e, u in uses.items() if not u),
        "looseVertices": sorted(set(range(count)) - set(v for e in uses for v in e)),
        "nonManifoldVertices": fans,
        "inconsistentWindingEdges": sorted(e for e, u in uses.items() if len(u) == 2 and u[0][1] == u[1][1]),
        "components": pieces,
    }


def loops(edges):
    """Joins edges end to end. A loop that closes repeats nothing; a chain that does not is marked open."""
    link, out = {}, []
    for a, b in edges: link.setdefault(a, set()).add(b); link.setdefault(b, set()).add(a)
    while link:
        ends = sorted(v for v in link if len(link[v]) % 2)
        start = at = ends[0] if ends else min(link)
        path = [start]
        while link.get(at):
            to = min(link[at])
            for x, y in ((at, to), (to, at)):
                link[x].discard(y)
                if not link[x]: del link[x]
            at = to
            if at == start: break
            path.append(at)
        out.append({"closed": at == start, "vertices": path})
    return out


def is_closed(t): return not (t["boundaryEdges"] or t["nonManifoldEdges"] or t["looseEdges"] or t["inconsistentWindingEdges"])


# ---------- cross-sections ----------
def plane_axes(normal, across):
    """In-plane axes u and v with u x v = normal. u is the given direction, flattened onto the plane."""
    n = unit(normal)
    u = sub(across, mul(n, dot(across, n)))
    if norm(u) < 1e-9: raise ValueError("the across direction is parallel to the plane normal")
    u = unit(u)
    return n, u, cross(n, u)


def section(mesh, origin, normal, across, tol=1e-9):
    """Every contour where a plane cuts the surface, in order.

    A vertex lying on the plane counts as just above it, so each contour stays whole and a face lying in the plane adds
    nothing. Seen from the tip of the normal, outer contours run anticlockwise and holes run clockwise.
    """
    P = mesh["points"]
    n, u, v = plane_axes(normal, across)
    d = [dot(sub(p, origin), n) for p in P]
    d = [0.0 if abs(x) < tol else x for x in d]
    out, into, nodes = {}, {}, {}
    for i, t in enumerate(mesh["tris"]):
        up = [d[k] >= 0 for k in t]
        if all(up) or not any(up): continue
        rise = fall = None
        for k in range(3):
            a, b = t[k], t[(k + 1) % 3]
            if up[k] == up[(k + 1) % 3]: continue
            e = edge(a, b)
            if e not in nodes:
                s = d[e[0]] / (d[e[0]] - d[e[1]])
                nodes[e] = {"edge": list(e), "t": s, "p": lerp(P[e[0]], P[e[1]], s)}
            if up[k]: rise = e
            else: fall = e
        out.setdefault(rise, []).append((fall, i))  # from where the outline leaves the upper side to where it returns
        into[fall] = into.get(fall, 0) + 1
    contours = []
    while any(out.values()):
        live = sorted(e for e in out if out[e])
        heads = [e for e in live if len(out[e]) > into.get(e, 0)]
        start = at = (heads or live)[0]
        path, faces = [at], []
        while out.get(at):
            out[at].sort()
            to, face = out[at].pop(0)
            into[to] -= 1
            faces.append(face)
            at = to
            if at == start: break
            path.append(at)
        closed = at == start
        pts, src, via = [], [], []
        for k, e in enumerate(path):  # points that fall on one vertex are the same point, so keep one
            p = nodes[e]["p"]
            if pts and norm(sub(p, pts[-1])) <= tol * 10:
                if via and k < len(faces): via[-1] = faces[k]
                continue
            pts.append(p); src.append(nodes[e]); via.append(faces[k] if k < len(faces) else None)
        while closed and len(pts) > 1 and norm(sub(pts[0], pts[-1])) <= tol * 10: pts.pop(); src.pop(); via.pop()
        if len(pts) < (3 if closed else 2): continue
        flat = [[dot(sub(p, origin), u), dot(sub(p, origin), v)] for p in pts]
        contours.append({"closed": closed, "points": pts, "flat": flat, "edges": [s["edge"] for s in src], "t": [s["t"] for s in src], "triangles": via, **measure(flat, closed)})
    contours.sort(key=lambda c: (-abs(c["area"] or 0), c["edges"]))
    for c in contours: c["centroid"] = add(origin, add(mul(u, c["flatCentroid"][0]), mul(v, c["flatCentroid"][1])))
    return {"origin": origin, "normal": n, "u": u, "v": v, "contours": contours}


def measure(F, closed):
    n, pairs = len(F), list(zip(F, F[1:] + F[:1])) if closed else list(zip(F, F[1:]))
    lengths = [math.dist(a, b) for a, b in pairs]
    x, y = [p[0] for p in F], [p[1] for p in F]
    out = {"width": max(x) - min(x), "thickness": max(y) - min(y), "perimeter": sum(lengths), "area": None}
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in pairs) / 2 if closed else 0
    if closed and abs(area) > 1e-15:
        out["area"] = area
        out["flatCentroid"] = [sum((a[k] + b[k]) * (a[0] * b[1] - b[0] * a[1]) for a, b in pairs) / (6 * area) for k in (0, 1)]
        out["roundness"] = 4 * math.pi * abs(area) / out["perimeter"] ** 2  # 1 for a circle
        out["solidity"] = abs(area) / polygon_area(hull(F))  # 1 when nothing curves inwards
    else:
        whole = sum(lengths) or 1
        out["flatCentroid"] = [sum((a[k] + b[k]) / 2 * s for (a, b), s in zip(pairs, lengths)) / whole for k in (0, 1)]
    return out


def polygon_area(F): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(F, F[1:] + F[:1])) / 2


def hull(F):
    pts = sorted(set(map(tuple, F)))

    def half(ps):
        h = []
        for p in ps:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0: h.pop()
            h.append(p)
        return h[:-1]
    return [list(p) for p in half(pts) + half(pts[::-1])]


def to_segment(p, a, b):
    d = [b[0] - a[0], b[1] - a[1]]
    l2 = d[0] ** 2 + d[1] ** 2
    t = max(0.0, min(1.0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l2)) if l2 else 0.0
    return math.dist(p, [a[0] + d[0] * t, a[1] + d[1] * t])


def simplify(contour, count, plane):
    """One contour as exactly `count` points, ready to be one outline of a loft.

    The points that matter least to the area go first. If the contour has too few points, its longest edges are split.
    All points stay on the exact contour. Every outline runs anticlockwise and starts at the point nearest in angle to
    +u, seen from the centroid, so point k of one outline roughly matches point k of the next.
    """
    L, c = [p[:] for p in contour["flat"]], contour["flatCentroid"]
    if contour["area"] < 0: L.reverse()
    while len(L) > count:
        cost = [abs(polygon_area([L[k - 1], L[k], L[(k + 1) % len(L)]])) for k in range(len(L))]
        L.pop(min(range(len(L)), key=lambda k: (cost[k], k)))
    while len(L) < count:
        k = max(range(len(L)), key=lambda k: (math.dist(L[k], L[(k + 1) % len(L)]), -k))
        b = L[(k + 1) % len(L)]
        L.insert(k + 1, [(L[k][0] + b[0]) / 2, (L[k][1] + b[1]) / 2])
    start = min(range(len(L)), key=lambda k: abs(math.atan2(L[k][1] - c[1], L[k][0] - c[0])))
    L = L[start:] + L[:start]

    def far(A, B):  # greatest distance from outline A to outline B, looking at 17 places on every edge
        return max(min(to_segment([a[0] + (b[0] - a[0]) * s / 16, a[1] + (b[1] - a[1]) * s / 16], p, q) for p, q in zip(B, B[1:] + B[:1])) for a, b in zip(A, A[1:] + A[:1]) for s in range(17))
    E = contour["flat"]
    o, u, v = plane["origin"], plane["u"], plane["v"]
    area = abs(contour["area"])
    return {"points": [add(o, add(mul(u, p[0]), mul(v, p[1]))) for p in L], "maxError": max(far(E, L), far(L, E)), "areaError": polygon_area(L) / area - 1}


# ---------- surface samples ----------
def sample(mesh, count, seed):
    """Points spread evenly by area. The surface is cut into `count` equal shares and one point is drawn in each."""
    P, sums, total, rnd = mesh["points"], [], 0.0, random.Random(seed)
    for t in mesh["tris"]: total += norm(tri_cross(P, t)) / 2; sums.append(total)
    out = []
    for i in range(count):
        k = min(bisect.bisect_right(sums, (i + rnd.random()) / count * total), len(sums) - 1)
        r, s = math.sqrt(rnd.random()), rnd.random()
        bary = [round(1 - r, 9), round(r * (1 - s), 9)]
        bary.append(round(1 - bary[0] - bary[1], 9))
        a, b, c = (P[j] for j in mesh["tris"][k])
        out.append({"triangle": k, "barycentric": bary, "point": [a[j] * bary[0] + b[j] * bary[1] + c[j] * bary[2] for j in range(3)], "normal": unit(tri_cross(P, mesh["tris"][k]))})
    return out


# ---------- files ----------
def tidy(v, places=9):
    """Rounds calculated numbers, so the same input always gives the same text."""
    if isinstance(v, float):
        if not math.isfinite(v): raise ValueError("a calculated number is not finite")
        return round(v, places) + 0.0
    if isinstance(v, dict): return {k: tidy(x, places) for k, x in v.items()}
    if isinstance(v, (list, tuple)): return [tidy(x, places) for x in v]
    return v


def dumps(v, pad=""):
    line = json.dumps(v, ensure_ascii=False, allow_nan=False)
    if len(line) < 150 or not isinstance(v, (dict, list)) or (isinstance(v, list) and not any(isinstance(x, (dict, list)) for x in v)): return line
    inner = pad + " "
    if isinstance(v, dict): return "{\n" + ",\n".join(f"{inner}{json.dumps(k)}: {dumps(x, inner)}" for k, x in v.items()) + f"\n{pad}}}"
    return "[\n" + ",\n".join(inner + dumps(x, inner) for x in v) + f"\n{pad}]"


def write(path, kind, head, body):
    with open(path, "w", encoding="utf-8", newline="\n") as f: f.write(dumps({"schema": SCHEMA, "kind": kind, **head, **body}) + "\n")


def read(path):
    with open(path, encoding="utf-8") as f: return json.load(f)


def sha256(path):
    with open(path, "rb") as f: return hashlib.sha256(f.read()).hexdigest()
