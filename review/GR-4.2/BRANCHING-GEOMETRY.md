# GR-4.2: a surface that branches

**It works.** `branch.mjs` grows a thumb out of a palm as one closed surface, on all four detail tiers. The same code also handled eight made-up shapes.

![Made-up shapes](../../gem-rumble/docs/evidence/gr-4.2/fixtures.png)

## How it works

1. **Tube.** The hand's outlines become a simple mesh. This takes the same outlines as the game's `loft`.
2. **Opening.** A patch of the hand is chosen by outline and column, and removed. Its rim has 12 points.
3. **First outline.** The thumb's base is laid onto the hand, so it follows the hand's bend. It has 8 points and is not flat.
4. **Stitch.** Rim and base are joined. Of all ways to walk round both loops, the shortest is used. This is what allows different point counts: 14 to 5 and 14 to 20 also work.
5. **Refine.** Tier 0 is the mesh as designed. Higher tiers curve through the same points, with tier + 1 steps for each edge, as `loft` does.

**Why it cannot crack:** each edge's curve depends only on that edge, so the faces on both sides always get the same points.

**Sharp and soft:** corners over 65° stay sharp, as in `loft`, except at a joint, which is soft unless `join: 'sharp'` is asked for.

## Alternatives considered

| Approach | Result |
|---|---|
| **Stitch two loops, then curve through the points** | **Chosen.** Keeps every designed point on every tier, and uses the game's own tier steps |
| Stitch, then Catmull-Clark subdivision | Built and measured. Softest joint, but it shrinks the glove by 3% to 4%, moves its points by up to 3%, and offers only 340, 1,368 or 5,472 triangles, which does not fit four tiers |
| One general branching loft | Not built. The outline would have to split in two at one height, but the thumb leaves the palm along a slanted, bent loop |
| Overlapping shapes, then cut away the inside | Not built. The seam would still need stitching and smoothing |

[rejected.png](../../gem-rumble/docs/evidence/gr-4.2/rejected.png) shows the rejected shapes.

## What was checked

| Check | Result |
|---|---|
| One closed surface, facing out, no zero-size or doubled triangles | Glove and all eight shapes, every tier |
| No self-crossing, including between neighbouring triangles | Same |
| Shading across the joint | Largest jump 0.000002° on tiers 1 to 3. The thumb itself has one short crease just beside the joint, where its corner is over 65° |
| Every tier 0 point kept on higher tiers | Yes |
| Without a branch, it equals the game's `loft` | Exactly on tier 0. Within 0.5% on tiers 1 to 3 |
| Same input, same result | Identical |

**Refused with a reason:** outlines that run backwards, repeat a point, enclose no area, cross themselves, have different counts within a branch or are turned against each other; openings that overlap, go all the way round or leave the parent; branches that cut through the parent; and values that are not numbers.

## What the game would need

Only one thumb per hand, so the smallest useful addition is:

- **One function** that takes hand outlines, an opening, and thumb outlines, and returns a shape with `loft`'s four tiers.
- **Inside it:** the stitch, the base laid on the hand, and the refinement for three- and four-sided faces.
- **Leave out:** more than one branch, sharp joints and subdivision. Input and crossing tests can stay in the checks, not in the game. That also makes building faster.

`loft` itself need not change, so nothing already accepted would move.
