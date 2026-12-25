"""Draws the source model, and separately the exported JSON, without opening Blender's window.

    blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python render_reference.py -- \
        --source model.blend --in folder --name glove --profile glove --out pictures

The JSON pictures are built in an empty scene from the topology and normalized files alone.
"""
import argparse
import importlib
import os
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import extract_reference as X
import refmath as R

# name: (direction the camera looks from, up)
VIEWS = {
    "front": ((0, -1, 0), (0, 0, 1)), "back": ((0, 1, 0), (0, 0, 1)), "left": ((-1, 0, 0), (0, 0, 1)), "right": ((1, 0, 0), (0, 0, 1)),
    "top": ((0, 0, 1), (0, 1, 0)), "bottom": ((0, 0, -1), (0, -1, 0)), "three-quarter": ((1, -1, 0.8), (0, 0, 1)), "three-quarter below": ((1, -1, -0.8), (0, 0, 1)),
}
PAPER = (0.93, 0.93, 0.92)
COLOURS = [(0.93, 0.55, 0.14), (0.16, 0.5, 0.86), (0.2, 0.66, 0.38), (0.84, 0.25, 0.27), (0.56, 0.36, 0.8), (0.1, 0.65, 0.68), (0.9, 0.42, 0.68), (0.55, 0.5, 0.2)]
SIZE = 560


def material(rgb):
    key = "ref-" + "-".join(f"{c:.3f}" for c in rgb)
    m = bpy.data.materials.get(key) or bpy.data.materials.new(key)
    m.diffuse_color = (*rgb, 1); m.roughness = 0.9
    return m


def put(name, data, colours=()):
    o = bpy.data.objects.new(name, data)
    for c in colours: data.materials.append(material(c))
    bpy.context.scene.collection.objects.link(o)
    return o


def solid(points, polygons, colours=((0.72, 0.72, 0.74),), which=None):
    me = bpy.data.meshes.new("json")
    me.from_pydata([tuple(p) for p in points], [], polygons)
    o = put("json", me, colours)
    if which: me.polygons.foreach_set("material_index", which)
    return o


def lines(paths, rgb, thick):
    cu = bpy.data.curves.new("lines", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", thick, 1
    for pts, closed in paths:
        s = cu.splines.new("POLY")
        s.points.add(len(pts) - 1)
        for p, q in zip(s.points, pts): p.co = (*q, 1)
        s.use_cyclic_u = closed
    return put("lines", cu, [rgb])


def dots(points, radius, rgb):
    corners, faces = [(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)], [(0, 1, 2), (0, 3, 1), (0, 2, 3), (1, 3, 2)]
    return solid([[p[k] + c[k] * radius for k in range(3)] for p in points for c in corners], [[i * 4 + k for k in f] for i in range(len(points)) for f in faces], [rgb])


class Stage:
    """One camera with fixed framing, so every view has the same scale."""

    def __init__(self, center, reach):
        sc = bpy.context.scene
        sc.render.engine, sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = "BLENDER_WORKBENCH", SIZE, SIZE, 100
        sc.render.image_settings.file_format, sc.render.image_settings.compression, sc.view_settings.view_transform = "PNG", 100, "Standard"
        d = sc.display
        d.shading.light, d.shading.color_type, d.shading.show_cavity, d.render_aa = "STUDIO", "MATERIAL", False, "8"
        sc.render.film_transparent, sc.render.image_settings.color_mode = True, "RGBA"  # the background would otherwise come from each file's own world
        cam = bpy.data.cameras.new("ref")
        cam.type, cam.ortho_scale, cam.clip_end = "ORTHO", reach * 1.12, reach * 20
        self.camera, self.center, self.reach, self.texts = put("ref", cam), Vector(center), reach, []
        sc.camera = self.camera

    def write(self, text, at, size, centred=False):
        t = bpy.data.curves.new("text", "FONT")
        t.body, t.size = text, size
        if centred: t.align_x = t.align_y = "CENTER"
        o = put("text", t, [(0.08, 0.08, 0.1)])
        o.matrix_world = Matrix.Translation(at) @ self.turn.to_4x4()
        self.texts.append(o)

    def look(self, away, up):
        back = Vector(away).normalized()
        right = Vector(up).cross(back).normalized()
        self.right, self.up, self.back = right, back.cross(right), back
        self.turn = Matrix((right, self.up, back)).transposed()
        self.camera.matrix_world = Matrix.Translation(self.center + back * self.reach * 5) @ self.turn.to_4x4()
        for o in self.texts: bpy.data.objects.remove(o)
        self.texts = []

    def shoot(self, caption=""):
        r = self.reach
        if caption: self.write(caption, self.center + self.back * r * 4 - self.right * r * 0.53 - self.up * r * 0.535, r * 0.036)
        with tempfile.TemporaryDirectory() as d:
            bpy.context.scene.render.filepath = os.path.join(d, "x.png")
            bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(os.path.join(d, "x.png"))
            px = np.empty(SIZE * SIZE * 4, dtype=np.float32)
            im.pixels.foreach_get(px)
            bpy.data.images.remove(im)
        px = px.reshape(SIZE, SIZE, 4)
        px[:, :, :3] = px[:, :, :3] * px[:, :, 3:] + np.array(PAPER, dtype=np.float32) * (1 - px[:, :, 3:])
        px[:, :, 3] = 1
        return px


def sheet(tiles, across, path):
    down = -(-len(tiles) // across)
    out = np.ones((down * SIZE, across * SIZE, 4), dtype=np.float32) * np.array([*PAPER, 1], dtype=np.float32)
    for i, t in enumerate(tiles): y, x = (down - 1 - i // across) * SIZE, i % across * SIZE; out[y:y + SIZE, x:x + SIZE] = t
    im = bpy.data.images.new("sheet", across * SIZE, down * SIZE)
    im.pixels.foreach_set(out.ravel())
    im.filepath_raw, im.file_format = os.path.abspath(path), "PNG"
    im.save()
    bpy.data.images.remove(im)


def framing(points):
    b = R.bounds(points)
    return b["center"], max(b["size"])


def source_stage(path, mesh=None):
    X.open_source(path)
    o = X.select_mesh(mesh)
    for x in bpy.data.objects: x.hide_render = x != o
    o.data.materials.clear()
    o.data.materials.append(material((0.72, 0.72, 0.74)))
    o.modifiers.clear()
    pts = [list(o.matrix_world @ v.co) for v in o.data.vertices]
    return o, pts, Stage(*framing(pts))


def json_shape(folder, name):
    """The model rebuilt from its normalized coordinates and put back in Blender's world."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    topo, nrm = R.read(os.path.join(folder, f"{name}-topology.json")), R.read(os.path.join(folder, f"{name}-normalized.json"))
    to = nrm["matrices"]["normalizedToWorld"]
    return topo, nrm, to, [R.apply(to, p) for p in nrm["vertices"]]


def view_pixels(stage):
    out = {}
    for v, (a, up) in VIEWS.items(): stage.look(a, up); out[v] = stage.shoot()
    return out


def compare(source, folder, name, mesh=None):
    """Draws the source and the JSON shape alike and counts the pixels that differ."""
    was = view_pixels(source_stage(source, mesh)[2])
    topo, _, _, pts = json_shape(folder, name)
    solid(pts, topo["polygons"])
    now = view_pixels(Stage(*framing(pts)))
    return [{"view": v, "pixels": SIZE * SIZE, "modelPixels": int((np.abs(was[v] - was[v][0, 0]).max(axis=2) > 0.01).sum()), "differing": int((np.abs(was[v] - now[v]).max(axis=2) > 4 / 255).sum())} for v in VIEWS]


def draw(source, folder, name, out, profile="generic", mesh=None):
    os.makedirs(out, exist_ok=True)
    seen = getattr(importlib.import_module(f"profiles.{profile}"), "VIEWS", {})
    label = lambda v: v.capitalize() + (f": {seen[v]}" if v in seen else "")

    def tour(stage, note, views=VIEWS):
        tiles = []
        for v in views: stage.look(*VIEWS[v]); tiles.append(stage.shoot(f"{label(v)} ({note})"))
        return tiles
    o, pts, stage = source_stage(source, mesh)
    sheet(tour(stage, "source"), 4, os.path.join(out, "source-views.png"))
    thin = stage.reach * 0.0016
    lines([([pts[i] for i in e.vertices], False) for e in o.data.edges], (0.1, 0.12, 0.2), thin)
    four = ["top", "bottom", "right", "three-quarter below"]
    sheet(tour(stage, "source edges", four), 4, os.path.join(out, "source-wireframe.png"))

    topo, nrm, to, pts = json_shape(folder, name)
    solid(pts, topo["polygons"])
    stage = Stage(*framing(pts))
    sheet(tour(stage, "from JSON"), 4, os.path.join(out, "json-views.png"))

    cuts = R.read(os.path.join(folder, f"{name}-cross-sections.json"))["sections"]
    groups = list(dict.fromkeys(q["group"] for q in cuts))
    lengthwise = [g for g in groups if g.startswith("longitudinal")]
    for file, kind in (("cross-sections.png", "exact"), ("simplified-outlines.png", "simplified")):
        tiles = []
        for note, chosen in (("outlines across", [g for g in groups if g not in lengthwise]), ("outlines lengthwise", lengthwise)):
            if not chosen: continue
            json_shape(folder, name)
            stage = Stage(*framing(pts))
            for i, g in enumerate(chosen):
                paths = [([R.apply(to, p) for p in c[kind]["points"]], c["closed"]) for q in cuts if q["group"] == g for c in q["contours"] if kind in c]
                lines(paths, COLOURS[groups.index(g) % len(COLOURS)], thin * 1.3)
                if kind == "simplified": dots([p for path, _ in paths for p in path], thin * 2.6, (0.1, 0.12, 0.2))
            tiles += tour(stage, f"{note}, {kind}", ["bottom", "three-quarter below"])
        sheet(tiles, 4, os.path.join(out, file))

    names = list(dict.fromkeys(nrm["polygonRegions"]))
    marks = R.read(os.path.join(folder, f"{name}-landmarks.json"))["landmarks"]
    json_shape(folder, name)
    solid(pts, topo["polygons"], [tuple(0.35 + 0.6 * c for c in COLOURS[i % len(COLOURS)]) for i in range(len(names))], [names.index(r) for r in nrm["polygonRegions"]])
    stage, tiles = Stage(*framing(pts)), []
    for v in four[:3]:
        stage.look(*VIEWS[v])
        extra = []
        for i, m in enumerate(marks):
            p = Vector(R.apply(to, m["position"]))
            front = p + stage.back * (stage.reach * 2 - (p - stage.center).dot(stage.back))  # in front of the model, so none is hidden
            extra.append(dots([front], thin * 3.2, (0.75, 0.05, 0.1)))
            stage.write(str(i + 1), front + stage.right * thin * 11 + stage.up * thin * 9 + stage.back * thin * 20, stage.reach * 0.036, True)
        tiles.append(stage.shoot(f"{label(v)} (inferred)"))
        for o in extra: bpy.data.objects.remove(o)
    json_shape(folder, name)
    stage = Stage(*framing(pts))
    stage.look(*VIEWS["top"])
    corner, gap = stage.center - stage.right * stage.reach * 0.5 + stage.up * stage.reach * 0.47, stage.reach * 0.0385
    for i, m in enumerate(marks): stage.write(f"{i + 1}  {m['id']}", corner - stage.up * gap * i, stage.reach * 0.034)
    for i, r in enumerate(names):
        at = corner - stage.up * gap * (len(marks) + 1 + i)
        dots([at + stage.right * gap * 0.3 + stage.up * gap * 0.25], gap * 0.28, tuple(0.35 + 0.6 * c for c in COLOURS[i % len(COLOURS)])); stage.write(r, at + stage.right * gap, stage.reach * 0.034)
    tiles.append(stage.shoot())
    sheet(tiles, 4, os.path.join(out, "landmarks.png"))

    tiles = []
    for file in sorted((f for f in os.listdir(folder) if f.startswith(f"{name}-surface-")), key=lambda f: int(f.split("-")[-1][:-5])):
        json_shape(folder, name)
        stage, s = Stage(*framing(pts)), R.read(os.path.join(folder, file))
        for i, r in enumerate(names):
            some = [R.apply(to, x[0]) for x in s["samples"] if x[4] == r]
            if some: dots(some, stage.reach * 0.1 / s["count"] ** 0.5, COLOURS[i % len(COLOURS)])
        stage.look(*VIEWS["bottom"])
        tiles.append(stage.shoot(f"{label('bottom')} ({s['count']} samples)"))
    if tiles: sheet(tiles, len(tiles), os.path.join(out, "surface-samples.png"))


def main():
    p = argparse.ArgumentParser(prog="render_reference.py")
    for k in ("--source", "--out"): p.add_argument(k, required=True)
    p.add_argument("--in", dest="folder", required=True); p.add_argument("--name", default="reference"); p.add_argument("--profile", default="generic"); p.add_argument("--mesh")
    a = p.parse_args(X.script_args())
    draw(a.source, a.folder, a.name, a.out, a.profile, a.mesh)
    print(f"drew {a.name} to {a.out}")


if __name__ == "__main__": main()
