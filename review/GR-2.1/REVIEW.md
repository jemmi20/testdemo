# GR-2.1 review: artistic refinement closure

Starting point: commit `4b275e3` (GR-2), with a clean tree. All 61 GR-2 checks passed before any change.

**Result:** Morel's nose and eyes are attached on every tier, and Crumb's mitts sink about a third less into the shoulder armour. The permanent checks pass with no temporary changes: 112 of 112, plus all 61 GR-2 checks. Wings and flames still go underground when a fighter lies flat. No small shape change fixes that, so it is left for GR-5.

## Owner acceptance: 5 of 5

The owner accepted the GR-2 artwork and GR-2.1 as a whole on 25 December 2026.

GR-2 was committed with the six boxes in its review unticked. That commit is the artwork baseline, and item 1 accepts it.

- [x] 1. GR-2's artwork is accepted, so commit `4b275e3` may serve as the baseline.
- [x] 2. Morel's face still looks like Morel.
- [x] 3. Crumb's slightly smaller shoulder armour looks right.
- [x] 4. Wings and flames going through the ground when knocked down can wait for GR-5.
- [x] 5. The new character sheets are good: [Crumb](../../docs/crumb-sheet.png), [Morel](../../docs/morel-sheet.png).

Next step, once this is committed: `BASELINE` in `geometry-checks.mjs` moves to the new commit and the `CHANGED` list is emptied.

## Corrections to the GR-2 review

- **Crumb's flames also go underground when he is knocked down, by up to 0.60.** GR-2 reported only Morel's wings. Before GR-2 the flames went 0.12 under.
- **The mitt went 0.112 into the shoulder armour, not 0.080.** GR-2 measured only tier 3 and skipped frames. The worst is on tiers 1 and 2. It also happened in jumps, by 0.110.

## Artwork changes

All intentional. Every other piece is bit-identical to GR-2, on every tier.

### Morel's face

The nose moved back by 0.02 on every tier. The eyes moved back by 0.02 on tier 0 only. Shapes and sizes are the same.

| | Before | After |
|---|---|---|
| Nose, tier 0 | Gap 0.007 | Joined, 0.013 deep |
| Nose, tiers 1 and 2 | Gap under 0.001 | Joined, 0.019 deep |
| Nose, tier 3 | Barely touching, 0.001 deep | Joined, 0.021 deep |
| Eye whites, tier 0 | Gap 0.014 | Joined, 0.005 deep |

Crumb's matching pieces are nearly as deep: nose 0.012 to 0.021, tier 0 eyes 0.005. No face piece is more than half buried.

![Morel's face, before and after](../../gem-rumble/docs/evidence/gr-2.1/morel-face.png)

### Crumb's shoulder armour

About 9% smaller, 0.02 closer to the body, and tilted a little more. This is the knockdown fix below.

![Shoulder armour, before and after](../../gem-rumble/docs/evidence/gr-2.1/crumb-pauldrons.png)

## Knockdown

### Mitt in the shoulder armour: improved

Deepest overlap over every frame, worst tier:

| Pose | Before GR-2 | GR-2 | Now |
|---|---|---|---|
| Knocked down | 0.052 | 0.112 | **0.076** |
| Jump | 0.057 | 0.110 | **0.077** |
| Punches and finisher | 0.057 | 0.045 | **0.032** |
| Special | 0.055 | 0.040 | **0.025** |
| Hurt | 0.010 | 0.037 | **0.028** |

Knockdowns, jumps and hurt are still deeper than before GR-2. Moving the armour further in puts it into the head.

### Wings and flames in the ground: not fixed

Sweeping them back less raises them, but they soon cut the arms:

| Morel's wings, sweep | Lowest point | Cuts an arm |
|---|---|---|
| **0.5, in the game** | -0.51 | Never |
| 0.4 | -0.41 | Never |
| 0.3 | -0.30 | Finisher |
| 0.1 | -0.11 | Run, punches, finisher |

| Crumb's flames, distance from back | Lowest point | Cuts |
|---|---|---|
| **100%, in the game** | -0.59 | Never |
| 90% | -0.51 | Never |
| 80% | -0.43 | Arm, in the finisher |
| 60% | -0.28 | Arms and head |

The safe settings would still leave them 0.4 to 0.5 underground, while flattening the side view you have now. **I kept the artwork.** The cause is the pose: the back lies on the ground, so anything mounted on it goes below. GR-5 could fold the wings, or rest the fighter higher. Trials are from tier 3.

![Knocked down; the white line is the ground](../../gem-rumble/docs/evidence/gr-2.1/knockdown.png)

## Every pose at 60 frames a second

Every pair of pieces was tested on every triangle, at every frame the inspector generates: both fighters, four tiers, 12 poses, normal and powered up. That is 5,392 posed fighters.

**This is sampling, not a guarantee.** It says nothing about the moments between frames.

- **GR-2.1 adds no overlaps.** Compared with the art before GR-2, the only new contact is Morel's wings joining the torso, as intended.
- Morel's wings and Crumb's flames never cut the head, arms or legs.

Newly discovered overlaps, all older than GR-2 and not changed:

| Fighter | Overlap | When |
|---|---|---|
| Crumb | Arms into head | Jump, punches, finisher, special, carry, hurt, down |
| Morel | Arms into head | Finisher, special, carry |
| Both | Raised leg into chest armour or crystal | Air kick |
| Both | Arms into legs | The rest pose used for inspection |
| Crumb | Arms into legs, briefly | Run, second punch, finisher, kick |
| Morel | Shoulder spikes and chest crystal into head | Every pose |

They come from short arms, large heads and joint placement, so they also belong with GR-5. The shoulder armour and chestplate still touch Crumb's head when he is knocked down.

## Permanent checks

`geometry-checks.mjs` now compares with the GR-2 artwork instead of the art from before GR-1.

**Nothing was loosened to make the new art pass:**

- **Changed pieces are listed by name and tier.** The checks fail if any other piece differs, and also if a listed one does not. On the character sheets, views where no listed piece shows must still match pixel for pixel.
- **Every GR-1 kind of check is still there**, including ray casting, symmetry, bounds, surface relationships and poses. Old names that became groups, such as `armour.wing.left`, are checked too.
- **Two new parts:** `attached` fails if any piece floats, and `poses` runs the sweep above.
- **I planted four mistakes** in a temporary copy. The suite caught all four.

GR-1's own results stay untouched in `review/GR-1`.

### Two weak spots found in the checks

- **Shape order.** Three.js uses random numbers the first time it makes a shape, so one new shape changed the colours of unrelated models. Everything is now built once before comparing.
- **Sound.** The scripted match failed now and then. The game fills its sound buffers from the same random numbers, and Chrome sometimes starts at 44,100 Hz instead of 48,000. Forcing each rate reproduced both outcomes. The check now switches sound on first, and gives the same match at four different rates. Its new seed also covers all four attacks. The game itself was not at fault.

## Unchanged

| | Result |
|---|---|
| Triangles | Same as GR-2 on every tier. At most 13.9% over the original, within 15% |
| Draw calls | Same as before GR-2 on every preset |
| Rules and animation | `game.js` untouched. Fights match before GR-2 on every frame |
| Speed against GR-2 | One frame 31.3 ms before, 30.2 ms after. The difference is noise |
| Medieval Village | No files changed. Its own checks were not run |
| Shape functions, joints, materials | None added |

## Character sheets

They were in `docs/`, not `gem-rumble/docs/` as the brief says, so I replaced them there. Layout, cameras, lighting and poses are the same because `sheet.html` was not changed. Two side effects of that:

- Morel's wing tip is cut off in the three-quarter view, which was framed for the old wings.
- Crumb's caption still says "Flame spikes: two, on the back". There are now four.

## Known limitations

- **Morel's cap floats.** On tiers 1 to 3 the purple shell hangs 0.025 to 0.035 clear of the gills beneath it. It is older than GR-1, was found by the new `attached` check, and is not visible on the sheets. It is outside this brief, so I left it and listed it as a known exception.
- Overlap depths and gaps are sampled, so true values can differ slightly.
- Poses leave out movement across the arena, and getting up after a knockdown.
- Knockdown trials changed one measurement at a time.

## Files

| File | Change |
|---|---|
| `gem-rumble/art.js` | Morel's nose and tier 0 eyes; Crumb's shoulder armour |
| `gem-rumble/tools/geometry-checks.mjs` | The permanent checks, updated |
| `gem-rumble/tools/refinement-checks.mjs` | GR-2 checks, now at every frame and using the permanent checks as they are |
| `gem-rumble/tools/pose-clearance.mjs` | New. The 60 frames a second sweep |
| `gem-rumble/tools/closure-evidence.mjs` | New. Reports, pictures and character sheets |
| `gem-rumble/tools/GEOMETRY-INSPECTION.md` | How to accept an artwork change |

Apply the patches to `4b275e3`: `GR-2.1-review.patch` holds the code, `GR-2.1-visuals.patch` the pictures and sheets, and `GR-2.1-evidence.patch` this review and the actual results.

```
node gem-rumble/tools/geometry-checks.mjs
node gem-rumble/tools/refinement-checks.mjs
node gem-rumble/tools/closure-evidence.mjs reports review/GR-2.1/inspection
```

The first two take two to three minutes each, the reports about three and a half.

Results: [verification](verification.json), [faces](inspection/face-attachments.json), [pose clearance](inspection/pose-clearance.json), [knockdown](inspection/knockdown-analysis.json), [triangle budget](inspection/geometry-budget.json).
