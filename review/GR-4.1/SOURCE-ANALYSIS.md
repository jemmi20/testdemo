# GR-4.1 source analysis: Crumb's glove

Source: `reference/crumb gloves.blend`, SHA-256 `a97572d9…eeecf9`, 106,517 bytes. Saved by Blender 5.0 and read with 5.0.1.

Lengths are in **hand lengths** unless stated: 1 is the distance from the cuff opening to the farthest fingertip, which is 7.71 Blender units. "Measured" comes straight from the shape. "Inferred" is my reading of it.

## Which hand is it?

**The shape is a right hand. The brief calls it the left glove.**

![Six main views and two three-quarter views](../../gem-rumble/docs/evidence/gr-4.1/source-views.png)

In "Bottom: palm side" the palm faces you, the fingers point up and the thumb is on the right. That is a right hand.

- **Measured:** the thumb leans 0.19 and the fingertips curl 0.07 towards the same side. The object is not mirrored in Blender.
- **Inferred:** the side they bend towards is the palm.
- **A possible reason:** Crumb's right hand appears on the left when you face him. In the game's names, "left" is his own left.

Nothing was mirrored. If it should be his left glove, the shape must be mirrored later, on purpose.

## What is in the file

| Object | Type | Used |
|---|---|---|
| `Cube` | Mesh | Yes. It is the glove, and the only mesh |
| `Camera`, `Light` | Camera, light | No |

- **Scene:** metric units, scale 1. No armatures, linked files or embedded scripts.
- **Object:** moved, but not rotated or scaled.
- **Mesh extras:** one material, `Material`, and one UV layer, `UVMap`. No modifiers, vertex groups or shape keys. Every face is flat-shaded.
- **Edit Mode:** the file was saved in Edit Mode, which hides UVs from scripts. The tool leaves that mode in memory only. The points, edges and polygons did not change.
- With no modifiers there is no separate modified shape, so no file for one was written.

## The mesh

| | |
|---|---|
| Vertices, edges, polygons | 174, 341, 169 |
| Polygon types | 158 quads, 4 triangles, 7 n-gons (four with 5 sides, three with 6) |
| Connected pieces | 1 |
| Closed | Yes, with faces pointing outwards |
| Size in Blender units | 4.76 × 7.72 × 2.80 |
| Surface area, volume | 87.36 and 39.40 in Blender units |

### Defects

None of these were found: open edges, edges shared by more than two polygons, loose or doubled points, zero-size faces, reversed faces, self-crossings.

Two things to know:

- **136 of 169 polygons are slightly bent.** Their corners do not lie on one plane, by up to 0.086 Blender units (0.011 hand lengths). Their exact surface depends on how they are split into triangles, so I use Blender's own split.
- **One polygon, number 47, has a hollow corner.**

The self-crossing test skips triangles that share a corner.

## Coordinates

| Axis | Direction | In Blender |
|---|---|---|
| x | Across the palm, towards the thumb | +X |
| y | From wrist to fingertips | −Y |
| z | Out of the palm | −Z |

- **Start point:** the middle of the flat face that closes the cuff.
- **Scale:** the same on every axis, so proportions are kept. There is no mirroring.
- **Tilt:** the shape's own long axis is 4.2° off Blender's Y, because the thumb pulls it sideways. I used Blender's axis, since the glove was modelled along it.
- All matrices, in both directions, are in [glove-normalized.json](inspection/glove-normalized.json).

**These are not Gem Rumble's axes.** The game has +y up, +z forward and Crumb's left at +x.

## Parts and sizes

![Regions and landmarks](../../gem-rumble/docs/evidence/gr-4.1/landmarks.png)

The names are inferred. The sizes are measured.

| Part | From y to y | Main sizes |
|---|---|---|
| Cuff lip | 0 to 0.048 | 0.515 wide, 0.330 thick. Stands out 0.019 all round |
| Cuff | 0.048 to 0.275 | 0.476 × 0.292 below the lip, narrowing towards the wrist |
| Wrist | 0.275 to 0.445 | Smallest at 0.315: 0.460 × 0.225 |
| Palm | 0.445 to 0.760 | 0.533 × 0.151 just past the thumb |
| Fingers | 0.760 to 0.900 | 0.532 × 0.130 at the bend. The tip ends 0.069 towards the palm |
| Fingertip | 0.900 to 1 | Narrows to a thin, blunt ridge |
| Thumb | Beyond its base loop | 0.187 long. Points 60° away from the fingers and 39° towards the palm |

- **Thumb base:** the author modelled a clean loop of seven edges there, so I used it as the border. "Thumb transition" is the ring of 11 polygons around it.
- **Region edges are uneven.** Each polygon belongs to one region, chosen by the average of its corners. On the palm side, one half of the last row is "fingers" and the other "fingertip".
- **The cuff is closed.** A flat face covers it, so it has no opening or wall thickness to measure.

### Not identified

Separate fingers, knuckles, finger joints, a thumb joint, seams and stitching. The mesh has nothing that marks them. Reasons are in [glove-landmarks.json](inspection/glove-landmarks.json).

## Cross-sections

![Exact cross-sections](../../gem-rumble/docs/evidence/gr-4.1/cross-sections.png)

57 cuts: 34 across the hand, 9 across the thumb's direction and 14 lengthwise. Each has exact and simplified outlines.

- **Hand and thumb rarely separate.** Straight across the hand, they are two outlines only between y 0.710 and 0.720. Elsewhere the thumb is a bulge on the hand's outline.
- **Eight cuts have more than one outline.** All are kept separately. One lengthwise cut has three: cuff, thumb and fingertips.
- **No outline is close to a circle.** They range from 1.6 to 9 times as wide as thick across the hand.

Simplified outlines have 12 points across the hand, 8 across the thumb's direction and 24 lengthwise. Greatest distance from the exact outline:

| Where | Greatest error |
|---|---|
| Cuff, wrist, fingers and fingertip | 0.006 |
| Palm, past the thumb | 0.010 |
| Hand with thumb bulge | 0.018 |
| Thumb alone | 0.001 |
| Hand, in cuts angled for the thumb | 0.051. Use these cuts only for the thumb |

## Surface samples

![Surface samples](../../gem-rumble/docs/evidence/gr-4.1/surface-samples.png)

512, 2,048 and 8,192 points, seed 41041. Points follow area, not polygon count: no triangle is more than 1.6 points from its fair share.
