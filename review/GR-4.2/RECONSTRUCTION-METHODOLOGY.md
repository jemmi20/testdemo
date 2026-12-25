# GR-4.2: how the glove was rebuilt and measured

## Same rules for every candidate

Each candidate is built straight into GR-4.1's normalized frame: x towards the thumb, y from cuff to fingertips, z out of the palm. **Nothing is moved, stretched or aligned before measuring.** Lengths are in hand lengths: 1 is 7.71 Blender units.

| Measurement | How |
|---|---|
| Distance | 8,192 points on your model to the candidate, and 8,192 back. Mean, root mean square, median, 95th and 99th percentile, largest |
| Symmetric Hausdorff | The largest of those 16,384 distances |
| By area | GR-4.1's parts. A candidate point belongs to the part nearest to it, so names in the candidate cannot hide an error |
| Volume | Exact for one closed surface. For A, overlaps are counted once, on a grid of lines |
| Landmarks | 15 points found by the same rule on every shape, such as "farthest along the thumb's direction" |
| Cross-sections | GR-4.1's planes across the hand and the thumb. Distance between outlines, both ways |
| Outline seen from a side | Shared area divided by combined area, in a fixed frame. Opposite views have the same outline |
| Soundness | Holes, broken edges, reversed or doubled triangles, pieces, and self-crossings including between neighbours |

**These are samples, not guarantees.** The true largest distance can be slightly bigger. Parts of A hidden inside the hand are left out of its distances and reported separately.

## Can the measuring be trusted?

- Your model against itself gives no distance beyond rounding, and full overlap.
- Planted faults are found: a shift of 0.01, a 3% enlargement, a mirrored glove, a damaged thumb, and missing, reversed, doubled, flat and crossing triangles.
- The damaged thumb shows clearly in the thumb and hardly moves the whole-model average. This is why areas are reported separately.
- Blender's own tools give the same mean distances, volumes and crossing counts.

## From your model to numbers

A and C share one description, in `glove.mjs`:

- **The hand:** 12 outlines, from cuff lip to fingertip. Each has a position, a reach to each side, a depth to the back and to the palm, how square its corners are, and the height and thickness of its edge. The last two also bend back at the sides.
- **The thumb:** where it leaves the hand, two angles and a roll, a base outline and three outlines along its length.

**The palm outlines were not copied from the cross-sections**, because those include the thumb's bulge. I read the hand's own points beside the thumb and described the palm as if the thumb were not there.

The numbers were then refined by `fit.mjs`, which nudges each one and keeps what brings the shape closer. I kept the cuff lip straight and set the thumb's base by hand; the reasons are in [ARTISTIC-ITERATIONS.md](ARTISTIC-ITERATIONS.md).

**It is not a copy of your mesh.** No corner of C is one of your points, C has its own 172 corners and connections, and its code never reads the GR-4.1 files.

**B is different.** Near the thumb it follows outlines taken directly from your model, which is the best chance a single loft can be given. That makes B a test of the method, not a glove that can be edited by numbers.

To repeat everything, follow the [guide](../../gem-rumble/tools/reference-geometry/reconstruction/README.md).
