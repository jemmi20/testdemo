# GR-4.1: can the game's shape functions make this glove?

**Mostly. `loft()` can make the hand and the thumb as two overlapping shapes. No existing function can join them into one continuous surface.**

This is a reading of `gem-rumble/art.js` against the glove's measurements. I did not rebuild any part of the glove or add any shape function, as the brief asked. Fit figures come from the simplified outlines, not from a finished shape.

Lengths are in hand lengths: 1 is cuff to fingertip.

## Function by function

| Function | Verdict | Why |
|---|---|---|
| `loft()` | **Main tool** | Takes any outline, on all four detail tiers. One tube only, with no branches |
| `sweep()` | No | Always round in section, and missing on tier 0. The thumb is up to 1.5 times as wide as thick |
| `turned()` | No | Always round about one axis, and missing on tier 0. The cuff is 1.6 times as wide as thick |
| `cyl()` stretched to an oval | Possible for the lip only | It would be a separate piece. The loft can make the lip itself |
| `box()`, `ball()` | No | Fixed outlines. A stretched ball is close to the thumb, but loses its flat sides |

## Feature by feature

| Feature | With `loft()` today | What is lost |
|---|---|---|
| Uneven, noncircular outlines | Yes, 12 points | At most 0.006 off on the cuff, wrist and fingers |
| Cuff lip | Yes. Two outlines at almost the same place make the step | Nothing expected. The step is a 90° corner, and `loft` keeps corners over 65° |
| Wrist taper | Yes | Nothing significant |
| Bend towards the palm | Yes. Outlines may shift and tilt | Nothing significant |
| Rounded fingertip | Yes, ending in a small flat outline | A single-point end would pinch it. The real tip is a thin ridge, 9 times as wide as thick |
| Thumb alone | Yes, 8 points | At most 0.001 off |
| **Thumb joined to palm** | **No** | See below |

## The thumb joint

The author's glove is one closed surface. The thumb grows out of a loop of seven edges on the side of the palm. That loop is not flat: its points are up to 0.011 off a plane.

A loft joins each outline to the next, one to one. It cannot turn one outline into two. There are three ways around that:

| | Approach | Works today | Result |
|---|---|---|---|
| A | **Two lofts that overlap:** hand and thumb | Yes | Right silhouette. A visible crease on tiers 1 to 3, because each loft is smoothed by itself. Hidden surfaces inside. This is how Crumb's mitten is made now |
| B | **One loft with the thumb as a bulge** in the hand's outline | Partly | Continuous, but worst where it matters. 12 points are up to 0.018 off, and it takes 24 to get under 0.005. The gap between thumb and hand is lost |
| C | **A new function that joins a loft to a loop on another shape** | No | Matches how the glove was modelled |

B is closer than it sounds. Straight across the hand, the thumb is a separate outline for only 0.010 of the length. But the outline there has deep hollows, and its corners pass 65°, so higher tiers would keep hard edges in the joint.

## What is missing

1. **A branch.** A loft that starts from a loop of points on another loft, leaves that patch out of the first shape, and shares its edge points on every tier.
2. **Smoothing across pieces.** Even with matching points, `loft` works out its curves and shading one shape at a time. The joint would still show on tiers 1 to 3.
3. **Different point counts in one shape.** Every outline in a loft needs the same number. The hand needs 12, the thumb base has 7 and the thumb needs 8. A branch would have to handle this.
4. **Checks on outlines.** `loft` does not notice outlines that are twisted or listed the wrong way round. A branch makes that mistake easier.

The current end cap is not a problem here, because both ends of the hand are simple outlines without deep hollows.

## Something else to settle first: both arms are one mesh

Crumb's two arms draw the same stored mesh, and his current thumb sits in the middle so that it suits both. This glove has its thumb on one side. Used as it is, one of his hands would have the thumb on the wrong side.

A one-sided glove needs a left and a right version, with one mirrored. It also matters that **this model is a right hand**, although the brief calls it left.

## Suggested next step, if you authorize it

Rebuild the glove with approach A first and compare it with this reference. That shows whether the crease is visible at game size. Build the branch function only if it is.

Useful data for that:

- `simplified` outlines in [glove-cross-sections.json](inspection/glove-cross-sections.json): groups `cuff`, `wrist`, `transition`, `palm`, `fingers` and `fingertip` for the hand, and the thumb-only outlines in `thumb-at-45` to `thumb-at-90`.
- Outlines start at matching places only roughly. Check for twist between neighbours.
- For the hand under the thumb, the `transition` outlines include the thumb's bulge. Approach A needs outlines without it, which are not in the data. They would have to be drawn by hand.
