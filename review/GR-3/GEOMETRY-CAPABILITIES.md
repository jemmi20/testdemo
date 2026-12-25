# GR-3 geometry capabilities

GR-3 adds one reusable shape function, `loft`, to `gem-rumble/art.js`. Everything is still built in code, with no model files, new libraries or modeling tools.

## Why the existing shapes were not enough

| Shape | What stops it |
|---|---|
| `box`, `cyl`, `ball` | Fixed outlines. They cannot make a curled mustache, a lobed hat or a hand |
| `sweep` | Always round in section, and absent on tier 0 |
| `turned` | Always round about one axis, and absent on tier 0 |
| `prism` | Tapers one way only, and stays sharp on every tier |

GR-2 reached the same limits, and named two abilities that would help: a shape whose width and thickness vary along its length on all four tiers, and a way to place pieces on another surface. `loft` provides the first. For the second, Crumb's code computes points on his head and hands them to `loft`. That part is specific to his head and is not a general tool.

`cyl` is still used where it fits: the hat band, neck, waist strap and rolling pin.

## `loft(colour, outlines, finest = 4)`

Stretches a skin over a list of outlines, like cloth over the ribs of a boat.

| Input | Meaning |
|---|---|
| `outlines` | A list of closed loops of `[x, y, z]` points, from one end of the shape to the other |
| `finest` | The most steps each facet may be divided into. Lower it for small pieces that need no more detail |

Rules for the outlines:

- Every loop has the same number of points, listed the same way round.
- The first or last outline may be a single point, which makes a rounded tip. Otherwise that end is closed flat.

### How it makes four tiers from one design

| Tier | Steps for each facet | Look |
|---|---|---|
| 0 | 1 | Exactly the given points, as flat facets |
| 1 to 3 | 2 to 4, up to `finest` | Curves through the same points, smoothly shaded |

- Corners sharper than 65 degrees stay corners, so a cube stays a cube.
- Shading is smooth except across edges of more than 40 degrees.
- Faces always point outwards, whichever way the outlines run.

Because every tier passes through the same points, Crumb's outer size changes by at most 0.021 between tiers.

### What the higher tiers add

They make the same design rounder and smoother. They do not add new features such as stitching or strands of hair. Three groups stop gaining triangles early, on purpose:

| Piece | Tier 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| Hat crown | 158 | 638 | 1,438 | 2,558 |
| Head | 212 | 812 | 1,796 | 3,164 |
| One mustache half | 58 | 238 | 538 | 958 |
| Hair | 176 | 692 | 1,544 | 1,544 |
| One eye | 38 | 158 | 158 | 158 |

## Limits

- **Input is not checked.** Loops of different lengths, or listed in opposite directions, give a broken or twisted shape without a message.
- **Flat ends suit simple outlines.** The end is closed with a zigzag, which can fold over itself if the outline has a deep notch.
- **Tips only at the ends.** A single point in the middle is not supported.
- **Neighbouring pieces are smoothed separately.** Where two overlap closely, their edge can become uneven on some tiers. The hair and hat band show this at the back on tier 1, and slightly on tier 2.
- **No bending.** A loft is one rigid shape on one joint, so the apron and elbows cannot flex.
- **The inspector reports only a summary** under `authored`: the number of outlines, points around and `finest`. The points themselves are in `art.js`. Measured sizes are complete.

## Smaller helpers

| Helper | Use |
|---|---|
| `loop` | An oval outline with blunt corners, used for arms and hands |
| `later` | Builds a model only when first asked for. The game never pays for the rolling pin or the open left hand |

## A trap outside `loft`

Cylinders are cached by their taper, rounded to two decimals. A cylinder that is almost straight can replace the straight one that other models use. Make it exactly straight, or taper it by more than 1%. The `baseline` check catches this mistake, and did again when it was planted on purpose for this review.

## Proof

The `loft` part of `geometry-checks.mjs` tests the function alone, on shapes with known answers. All eight checks pass. See [the guide](../../gem-rumble/tools/GEOMETRY-INSPECTION.md#checks).
