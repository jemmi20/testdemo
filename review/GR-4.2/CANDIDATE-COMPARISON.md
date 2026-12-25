# GR-4.2: the three candidates compared

All distances are percentages of the hand's length. Full data is in [inspection/](inspection/).

## Closeness to your model

| | Tier | Average | 95% are under | 99% are under | Largest | Volume |
|---|---|---|---|---|---|---|
| A | 0 | 0.20 | 0.64 | 1.11 | 2.47 | −0.3% |
| A | 3 | 0.36 | 0.97 | 1.27 | 2.66 | +4.4% |
| B | 0 | 0.15 | 0.50 | 0.98 | 3.86 | −0.3% |
| B | 3 | 0.18 | 0.55 | 1.01 | 3.96 | +0.9% |
| C | 0 | 0.19 | 0.61 | 0.97 | 1.77 | +0.1% |
| C | 3 | 0.37 | 0.97 | 1.24 | 1.77 | +4.8% |

**Smoothing does not bring the shape closer.** Your model has flat facets, and higher tiers bulge out between the same points. That is a smoother look, not a better match.

### By area, tier 0, average / largest

| | A | B | C |
|---|---|---|---|
| Cuff | 0.13 / 1.0 | 0.13 / 0.8 | 0.13 / 1.0 |
| Wrist | 0.23 / 1.2 | 0.24 / 1.2 | 0.23 / 1.2 |
| Palm | 0.16 / 1.3 | 0.06 / 2.4 | 0.16 / 1.3 |
| Fingers | 0.20 / 1.3 | 0.19 / 1.6 | 0.19 / 1.3 |
| Fingertip | 0.23 / 1.5 | 0.26 / 1.4 | 0.24 / 1.2 |
| Thumb | 0.46 / 2.5 | 0.23 / 3.6 | 0.42 / 1.8 |
| **Thumb to palm** | 0.64 / 2.0 | 0.35 / 3.9 | **0.46 / 1.4** |

![Distance from your model](../../gem-rumble/docs/evidence/gr-4.2/deviation-heatmaps.png)

### Outlines seen from the sides, tier 0

| | Front | Side | Top | Three-quarter, palm | Three-quarter, thumb |
|---|---|---|---|---|---|
| A | 97.8% | 96.8% | 98.1% | 98.5% | 98.2% |
| B | 98.1% | 97.9% | 98.3% | 98.7% | 98.2% |
| C | 97.7% | 97.0% | 98.2% | 98.5% | 98.2% |

These hardly separate the three. See [silhouettes.png](../../gem-rumble/docs/evidence/gr-4.2/silhouettes.png) and [cross-sections.png](../../gem-rumble/docs/evidence/gr-4.2/cross-sections.png).

## The thumb joint

| | A | B | C |
|---|---|---|---|
| Line where two shapes cut into each other | 0.67 hand lengths, turning about 82° to 86° | None | None |
| Surface hidden inside | 4.6% to 5.0% | None | None |
| Shift of the gap above the thumb | 0.4% | 2.4% | 0.7% |
| Shift of the thumb's root on the cuff side | 1.3% | 1.0% | 0.4% |
| Shading across the joint, tiers 1 to 3 | Breaks | Breaks at creases | Continuous. One crease, 0.07 hand lengths long, lies beside it on top of the thumb |

## Soundness

| | A | B | C |
|---|---|---|---|
| Pieces | 2 | 1 | 1 |
| Holes or broken edges | None | None | None |
| Crossing triangle pairs, tier 0 / tier 3 | 31 / 119, by design | 0 / 0 | 0 / 0 |

## Cost

| | A | B | C |
|---|---|---|---|
| Triangles, tiers 0 to 3 | 344, 1,320, 2,920, 5,144 | 956, 3,740, 8,348, 14,780 | 340, 1,360, 3,060, 5,440 |
| Against one of Crumb's mitts today | 3.2 to 4.3 times | 8.9 to 12.3 times | 3.1 to 4.5 times |
| Milliseconds to make one, tier 0 / tier 3 | 0.5 / 16 | 1.4 / 48 | 4.2 / 15, or 1.2 / 13 without its crossing test |
| New code for the game | None | None | About 100 lines (estimate) |
| Can be edited by numbers | Yes | Not near the thumb | Yes |
| Useful elsewhere | Already is | No | Yes: any limb, horn or handle that grows out of a shape |

Times are for making the shape once in Node on this PC. They are not frame rates.

## Verdict

- **B is rejected.** One loft cannot hold a gap between thumb and hand. Going from 12 to 24 points lowered the average from 0.19% to 0.15%, but the shelf stayed at every resolution, and 36 points broke the surface.
- **A is good enough at play size.** Its faults are the hard line round the thumb and the hidden surface.
- **C is recommended.** It has the smallest worst error, the softest joint, and costs about the same triangles as A. Its price is new code that has to be maintained.

If the soft joint is not worth new code to you, A is the right choice.
