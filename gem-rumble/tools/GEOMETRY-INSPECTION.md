# Inspecting the fighters' geometry

For coding agents. These tools answer questions about Crumb and Morel in numbers, measured on the meshes the game itself generates. They need Node 22 or later. Only `--visual` and some of the checks need Chrome.

```
node gem-rumble/tools/inspect-geometry.mjs --help
```

| File | What it does |
|---|---|
| `inspect-geometry.mjs` | The command line. Loads the real `art.js`, and `animate()` from `game.js` |
| `inspector.mjs` | The measuring code. `loadInspector()` in the file above returns it ready to use |
| `geometry-checks.mjs` | Checks both, and that the game is unchanged |

The game loads none of these.

## Start small, then zoom in

```
I="node gem-rumble/tools/inspect-geometry.mjs --fighter crumb"
$I                                             # bounds, counts and IDs of every part
$I --part head                                 # one line per primitive, plus the groups
$I --part head --primitive hat.band            # everything about one primitive
$I --part head --primitive hat                 # every primitive in a group
$I --part head --primitive skin --samples 20   # points spread over its surface
$I --part head --primitive skin --vertices 0,60   # raw vertices, a page at a time
```

| Question | Query |
|---|---|
| How do two pieces relate? | `--relationship hat.band head.skin` |
| Are they mirror images? | `--symmetry eye.left eye.right` |
| What is in front of what? | `--ray 0,1.3,3 0,0,-1` |
| What does a cut look like? | `--section y 1.3`, with `--target head` for one part |
| How does a move change the shape? | `--pose punch`, with `--time 0.1` for one moment |
| What do the detail tiers cost? | `--compare-detail` |

`--detail 0..3` (default 3), `--powered` and `--pose` work with every query, except that `--compare-detail` always covers all four tiers. `--visual FILE` adds a picture with the pieces you asked about in colour and the rest grey.

From code: `inspectFighter(kind, options)`, `inspectPart(kind, part, options)`, `inspectPrimitive(kind, part, id, options)`, `inspectPose(kind, pose, options)`, `inspectRelationship(kind, a, b, options)`, `inspectSymmetry(kind, a, b, options)`, `inspectRay(kind, origin, direction, options)`, `inspectSection(kind, axis, position, options)` and `compareDetail(kind, options)`.

## Names

A full ID is body part, then primitive: `head.hat.band`, `arm.left.sleeve`. The body part can be left out when only one part has that name. Any prefix is a group: `eye.left`, `apron.bow`, `head`.

- **Left** is the fighter's own left, +x. In a front view it is on the right.
- Both arms draw one stored mesh, and so do both legs. `sharedGeometry` and `instances` show this. Editing one arm edits both.
- A piece that is swapped between the faceted and detailed looks keeps its ID. `visibility.detailTiers` says which version you have.
- IDs are set by `named()` in `art.js`. The checks hold a frozen list, so renaming one must be deliberate.
- GR-3 redrew Crumb and retired ten names with the pieces they described: `head.mouth`, `head.eye.*.white`, `head.eye.*.highlight`, `head.hat.crown.main`, `head.hat.crown.puff.*`, `torso.apron.bib` and `torso.neckerchief`. The hat crown is now the single piece `head.hat.crown`. `arm.*.mitt` still works, as a group of palm and thumb. Morel's names did not change.

## Space and size

Game units and radians. +y is up, +z is forward, and the fighter stands at the origin facing +z.

| Field | Meaning |
|---|---|
| `bounds.local` | Box in the body part's own space, measured from its joint |
| `bounds.world` | Box in the posed fighter, including the 1.22 power-up scale |
| `size` | Extent along the shape's own axes, before it is rotated or powered up. Use this for thickness |
| `authored` | What the code asked for. Compare it with `size` |

A ball's real size is slightly under what was authored, because flat triangles cut inside the curve.

## How far to trust an answer

Each answer has a `method`.

| Label | Covers | Meaning |
|---|---|---|
| exact | Bounds, counts, centres, rays, sections, `surfaces.cross` | Calculated on every triangle, rounded to six decimals |
| sampled | Gaps, inside fractions, surface error, surface samples | From a limited set of points. A real gap is never larger than the one given, but can be smaller |
| broad phase | `boundingBoxes` | Boxes only. **Overlapping boxes don't mean contact** |

Read `verdict` for contact. Pieces are meant to overlap in this art style, so "surfaces cross" is not a fault.

- Faces lying flat against each other are not counted as crossing.
- Only closed shapes have an inside. Morel's detailed cap dome is open underneath.
- Section areas are per primitive and are not combined where shapes overlap.

## Lofted shapes

Most of Crumb is made with `loft` in `art.js`: a skin stretched over a list of outlines. Tier 0 draws the outlines' own points as flat facets. Tiers 1 to 3 curve through the same points, so proportions hold on every tier.

```
$I --part head --primitive mustache.left       # "type": "loft"
```

- `authored` gives a summary only: `outlines` (how many), `around` (most points in one) and `finest` (most steps for each facet). The points are in `art.js`.
- The shape's position is in its points, so `transform` usually shows no movement, rotation or scaling. Use `bounds` for where it is.
- Outlines are not checked. Give every loop the same number of points, listed the same way round. Only the first and last may be a single point.

[GEOMETRY-CAPABILITIES.md](../../review/GR-3/GEOMETRY-CAPABILITIES.md) has the full description and limits.

## Poses

`bind` (default) has every joint at zero. The others run the game's `animate()` at 60 frames a second, starting from idle: `idle`, `run`, `jump`, `punch`, `punch-2`, `finisher`, `kick`, `special`, `carry`, `hurt`, `down`. Attacks default to the moment they can first hit. Movement across the arena, landing squash and the jump's height are left out.

If `animate()`, `TUNE` or `damp()` in `game.js` is renamed or reshaped, the tool stops and says so.

## Same answer every time

The game varies its colours at random. The inspector uses its own fixed random numbers and then restores the page's, so results repeat exactly. The colour range is therefore an example of what the game can draw, not what one match showed.

## Checks

```
node gem-rumble/tools/geometry-checks.mjs
node gem-rumble/tools/geometry-checks.mjs known ids
```

The full set takes one to three minutes, depending on the computer. Parts: `ids`, `shared`, `measure`, `known`, `loft`, `repeat`, `attached`, `crumb`, `poses`, `untouched`, `baseline`, `sheet`, `play`, `draw`, `real`, `speed`.

They compare the game with its accepted artwork, commit `BASELINE` in `geometry-checks.mjs`. **When you change a piece on purpose**, add its name and tiers to `CHANGED` there. The checks then insist that exactly those pieces differ and nothing else does. Once the owner has accepted and committed the change, move `BASELINE` to that commit and empty `CHANGED`. `PAGE` does the same for lines of `sheet.html`, and is emptied at the same time.

- `loft` tests the shape function alone, on shapes with known answers: a cube keeps its corners, a ball gets rounder on each tier, every tier passes through every given point, surfaces are closed and face outwards, mirrored outlines give mirrored shapes, and results repeat.
- `crumb` tests his design on all four tiers: 25 joins between pieces, left and right symmetry, the same outer size within 0.03, more triangles on each tier, closed pieces, sleeves that stay on the shoulders in sampled moments of every pose, armour only when powered up, and no rolling pin in the game. **It does not judge how much he looks like the reference.**
- `attached` fails if any piece floats free.
- `poses` tests every pair of pieces at every generated frame, 60 a second, on all tiers. If a change makes two pieces cut each other, or stops them, it says so. It cannot see between frames.
- `node gem-rumble/tools/pose-clearance.mjs crumb 3` prints that sweep for one fighter and tier.
- `node gem-rumble/tools/redesign-evidence.mjs reports FOLDER` measures Crumb against the GR-3 reference picture. With `pictures` in place of `reports`, it draws the comparison pictures.
