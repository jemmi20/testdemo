# GR-4.2 review: the glove rebuilt in code

**Accepted by the owner on 25 December 2026, 9 of 9. Candidate C, final attempt C4, is the approved glove.** The text below is as it was when you reviewed it. I built your glove in code three ways and measured each against your model. **I recommend C, one continuous surface with the thumb growing out of the palm.** Your `.blend` file and the game are unchanged.

![Your model and the three candidates](../../gem-rumble/docs/evidence/gr-4.2/matched-views.png)

## The answer

Distances are a share of the hand's length, cuff to fingertip, on tier 0.

| | A: two overlapping lofts | B: one loft | C: branched |
|---|---|---|---|
| Average distance from your model | 0.20% | **0.15%** | 0.19% |
| Largest distance | 2.5% | 3.9% | **1.8%** |
| Average where thumb meets palm | 0.64% | **0.35%** | 0.46% |
| Largest where thumb meets palm | 2.0% | 3.9% | **1.4%** |
| Joint on tiers 1 to 3 | Hard line all round the thumb | Shelf above the thumb, folds below | **Soft, with a small fold above the thumb** |
| Triangles, tier 0 / tier 3 | 344 / 5,144 | 956 / 14,780 | 340 / 5,440 |
| New code for the game | None | None | About 100 lines, my estimate |

- **B has the best average and is still the worst glove.** It fills the gap above the thumb with a shelf. Averages alone would have picked it.
- **C and A are equally close overall.** They share one set of numbers. C wins only at the joint, for about the same number of triangles.

![The thumb joint on every tier](../../gem-rumble/docs/evidence/gr-4.2/thumb-junction.png)

## Please decide

1. **C or A?** During play a glove is only about 20 to 35 pixels long on a 1080p screen, by my estimate, and at that size I cannot tell them apart ([small sizes](../../gem-rumble/docs/evidence/gr-4.2/small-sizes.png)). C pays off up close, as on the character sheet. If only play matters, A needs no new code.
2. **The triangle count.** Either glove has about three times the triangles of Crumb's mitt today on tier 0, and over four times on tier 3. Two gloves would add 20% to Crumb on tier 0 and 33% on tier 3. Is that acceptable?

To turn the shapes round yourself, run `node gem-rumble/tools/reference-geometry/reconstruction/reconstruct.mjs viewer`, then open `viewer.html` in that folder.

## Owner acceptance: 9 of 9

- [x] 1. **Three ways tried fairly.** See [ARTISTIC-ITERATIONS.md](ARTISTIC-ITERATIONS.md): six attempts at A, six at B, four at C.
- [x] 2. **Measured against your model.** See [CANDIDATE-COMPARISON.md](CANDIDATE-COMPARISON.md).
- [x] 3. **The thumb joint judged separately.** See the pictures above.
- [x] 4. **Built from meaningful numbers.** Six edits, one number each: [parameter-variations.png](../../gem-rumble/docs/evidence/gr-4.2/parameter-variations.png).
- [x] 5. **All four detail tiers.** See [detail-tiers.png](../../gem-rumble/docs/evidence/gr-4.2/detail-tiers.png).
- [x] 6. **A continuous branch works.** See [BRANCHING-GEOMETRY.md](BRANCHING-GEOMETRY.md).
- [x] 7. **Reusable.** Eight made-up shapes work and 13 kinds of wrong input are refused: [fixtures.png](../../gem-rumble/docs/evidence/gr-4.2/fixtures.png).
- [x] 8. **Nothing else changed.** The `.blend` file, the game and the village are as before.
- [x] 9. **The recommendation for GR-4.3**, below.

## Recommendation for GR-4.3

Use C, and add only what one thumb needs: a function that takes a loft, an opening in it and the thumb's outlines. [BRANCHING-GEOMETRY.md](BRANCHING-GEOMETRY.md#what-the-game-would-need) lists the pieces. GR-4.3 also has to turn the glove to the game's axes, mirror it for the left hand, give each arm its own mesh, and check it against the sleeve and in every pose.

## Checks

| Checks | Result |
|---|---|
| This research | 75 pass, 0 fail |
| Gem Rumble, against the new GR-3 baseline | 136 pass, 0 fail, before and after this work |
| Blender, measuring the same shapes independently | Same averages, to 0.0000005 of the hand's length. It also found C whole on all four tiers |

Details are in [verification.json](verification.json).

**Before this work,** I recorded your acceptance of GR-3 (6 of 6) and GR-4.1 (8 of 8), moved the baseline to GR-3 and added your `.blend` file, in commit `0d6bf8a`. That commit is not pushed.

**Not run:** Gem Rumble's timing measurements after this work, because no game code changed, and Medieval Village's checks, because nothing there changed.

## Know before you accept

- C has a small fold above the thumb on tiers 1 to 3, with a short sharp crease in it. It shows most on tiers 2 and 3. Your model has a tight pocket at the same place.
- The thumb reaches about 0.5% too far towards the fingertips.
- Higher tiers are smoother but not closer to your model: 0.37% on average on tier 3, because your model has flat facets.

More in [LIMITATIONS.md](LIMITATIONS.md).

## Files

| Where | What |
|---|---|
| `gem-rumble/tools/reference-geometry/reconstruction/` | The code and its [guide](../../gem-rumble/tools/reference-geometry/reconstruction/README.md) |
| [inspection/](inspection/) | The 14 reports you asked for, plus every attempt, the rejected alternatives and Blender's results |
| `gem-rumble/docs/evidence/gr-4.2/` | Twelve pictures |
| [RECONSTRUCTION-METHODOLOGY.md](RECONSTRUCTION-METHODOLOGY.md) | How it was measured |
| `GR-4.2-review.patch`, `-evidence.patch`, `-visuals.patch` | Code; reports and documents; pictures. They apply to `0d6bf8a` |

I have not started GR-4.3.
