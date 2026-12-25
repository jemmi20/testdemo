# GR-3 review: Crumb redrawn from a reference picture

Starting point: `70c504b`, the accepted GR-2.1 artwork. The work is in commits `5c633ea` and `e9756bc`, already on `main`. This package was completed after moving to a new PC. **No artwork or game code changed while completing it.**

**Result:** Crumb now follows the supplied chef turnaround on all four detail tiers. All 136 checks pass on the new PC, with the same results as before. Morel, both levels, the rules and the animation are unchanged. The new body does touch itself more in some moves, listed below.

## Owner acceptance: 6 of 6

Accepted by the owner on 25 December 2026, in the GR-4.2 brief.

![The reference, the old Crumb and the new one, on tier 0](../../gem-rumble/docs/evidence/gr-3/reference-match.png)

- [x] 1. **Lowest tier.** In the picture above, the bottom row resembles the reference closely enough, including the simpler hat.
- [x] 2. **Four angles.** He is the same character from the front, three-quarter, side and back.
- [x] 3. **Four tiers.** In [tiers.png](../../gem-rumble/docs/evidence/gr-3/tiers.png), each tier looks better than the last and is still the same Crumb.
- [x] 4. **Normal and powered up.** Open `gem-rumble/index.html`, play as Crumb and power up. Both forms look right. Pictures: [powered.png](../../gem-rumble/docs/evidence/gr-3/powered.png).
- [x] 5. **Play and movement.** Run, jump, punch, kick, carry a crate and use the special. Play feels as before, and the contacts listed below are acceptable for now.
- [x] 6. **Everything else.** Morel, the Harbour and the Crossroads look as before.

The geometry baseline has since moved to `e9756bc`, and the list of expected changes is empty. All 136 checks pass against it: [results](baseline-finalized.json).

## What changed

| File | Change |
|---|---|
| `gem-rumble/art.js` | Crumb's head, body, arms and legs. A new shape function, `loft`. The rolling pin and open left hand for the sheet |
| `gem-rumble/sheet.html` | Crumb's caption and colours, and the rolling pin pose |
| `gem-rumble/tools/geometry-checks.mjs` | New parts `loft` and `crumb`. Crumb's changes listed by name |
| `gem-rumble/tools/redesign-evidence.mjs` | New. Makes the measurements and pictures |
| `gem-rumble/tools/GEOMETRY-INSPECTION.md` | `loft`, the new checks and the retired names. Written with this package |
| `docs/crumb-sheet.png`, `gem-rumble/docs/evidence/gr-3/` | New character sheet and seven pictures |

His armour, joints and material are unchanged.

## Against the reference

12 of 20 measured sizes on tier 0 are within the error of reading the picture. The main misses:

| | Difference |
|---|---|
| Hat band | 6.8% too wide |
| Rear bow | 9.1% too wide |
| Shoes | 4.6% too narrow |

The hat's lobes are simpler and flatter on top. The apron narrows more at the chest, its pocket is very faint, and the hair in front of the ear is plainer. The game's light is warmer than the picture's. The full comparison is in [REFERENCE-ANALYSIS.md](REFERENCE-ANALYSIS.md).

## Across the tiers

| Triangles | Tier 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| Normal, before | 972 | 5,344 | 9,220 | 15,792 |
| Normal, after | 2,096 | 7,748 | 13,712 | 20,776 |
| Powered up, before | 1,212 | 6,616 | 11,904 | 20,552 |
| Powered up, after | 2,336 | 9,020 | 16,396 | 25,536 |

- His outer size changes by at most 0.021 between tiers.
- Higher tiers make the same shapes rounder and smoother. They do not add new features.
- Draw calls are the same as before. The triangles for a whole frame rise by 0.5% to 0.9%.
- **Fault on tier 1, slight on tier 2:** at the back, hair pokes unevenly through the hat band. Tiers 0 and 3 are clean. This was found during this review.

## Contacts between body parts

Tested on every triangle at 60 frames a second, in all 12 poses, on all tiers, normal and powered up. Nothing is known about the moments between frames. "Frames" are for tier 3, normal form.

### Better than before

- Arms no longer enter the head in jumps, punches, when hurt or knocked down.
- The shoulder armour no longer touches the head when he is knocked down.
- Arms enter the head for fewer frames in the special (18 before, 4 now) and the left arm's finisher (26 before, 21 now).

### Worse than before

| Contact | Before | Now |
|---|---|---|
| Legs into the apron, all poses together | 54 frames | 150 frames |
| The same on tier 0, where they also touch while he stands | 73 frames | 337 frames |
| The two trouser legs into each other, tiers 1 to 3 | Never | Always, in a sliver about 0.02 wide at the top |
| Right arm into right leg, air kick | 1 frame | 22 of 25 frames |
| Left arm into left leg, air kick | 1 frame | 6 of 25 frames |
| Arms into legs in runs, punches and the finisher | 0 to 3 frames | 1 to 5 frames |

### Still there

- Arms pass through the head while carrying: 23 of 25 frames, 24 before.
- A carried crate cuts into the hat.
- Flames go 0.59 underground when he is knocked down. You put this off to GR-5.
- On the character sheet only, the rolling pin sinks 0.02 into the apron.

These come from a rigid apron, arms without elbows and the existing animation. The brief says not to fix such issues silently, so they were left alone.

## Names

Of the 41 pieces he had, powered up on tier 3, 29 keep their name. `arm.left.mitt` and `arm.right.mitt` still work, now as groups of palm and thumb.

**Ten names were retired**, because their pieces no longer exist: `head.mouth`, the two eye whites, the two eye highlights, `head.hat.crown.main`, the two `head.hat.crown.puff` pieces, `torso.apron.bib` and `torso.neckerchief`. Saved queries that use them are refused with a list of known names. Morel's names are all unchanged.

## Verified on the new PC

| | Result |
|---|---|
| Full check run | 136 passed, 0 failed. Every result and note is identical to the earlier run |
| Measurements | All seven files in `inspection/` regenerated identically |
| Pictures | All seven redrawn. At most 0.015% of pixels differ noticeably |
| Planted mistakes | A shifted mustache tip, tapered waist strap, floating hat crown and renamed pocket were each caught, in a throwaway copy |
| Morel | Every piece bit-identical, and all 68 sheet views pixel-identical |
| Levels and props | Bit-identical on all tiers |
| Play | 90 seconds of computer fights on each level and a scripted match are the same on every frame |

| Speed on this PC, middle of 9 rounds | Before | After |
|---|---|---|
| Rebuild both fighters on tiers 1 to 3 | 179.4 ms | 182.0 ms |
| Build the harbour | 98.5 ms | 94.4 ms |
| One frame, updated and drawn | 1.22 ms | 1.22 ms |

Only compare within this table: the earlier PC gave much slower times. This is not the game's frame rate, which was not measured.

"Before" in the checks is `ec57f1c`. It has the same artwork as `70c504b`, which changed only the checks.

## Limits of this review

- The checks prove that he is well made and that nothing else changed. They cannot judge resemblance or taste. That is what the acceptance list is for.
- The rejected shapes from the original work were not recorded, so [ARTISTIC-ITERATIONS.md](ARTISTIC-ITERATIONS.md) is incomplete.
- Reference sizes were read by eye from a picture with perspective.
- `refinement-checks.mjs` belongs to GR-2, is expected to fail for the new Crumb, and was not run.
- Medieval Village's files are untouched. Its checks were not run. One of them is known to fail because Gem Rumble has changed since VIL-0.
- Tested only in Chrome on Windows.

## Files

| File | Contents |
|---|---|
| [BRIEF.md](BRIEF.md) | The brief |
| [REFERENCE-ANALYSIS.md](REFERENCE-ANALYSIS.md) | Crumb against the reference |
| [ARTISTIC-ITERATIONS.md](ARTISTIC-ITERATIONS.md) | What is known of how he was made |
| [GEOMETRY-CAPABILITIES.md](GEOMETRY-CAPABILITIES.md) | The `loft` function and its limits |
| [verification.json](verification.json) | Every check, the timings and how the results were reproduced |
| [inspection/](inspection/) | Measurements |
| `GR-3-review.patch` | Code, checks and the inspection guide |
| `GR-3-visuals.patch` | The reference, seven pictures and the character sheet |
| `GR-3-evidence.patch` | This review, its documents and the measurements |

The three patches apply to `70c504b`, in any order. They leave out the project ledger and the README link to it. `GR-3-wip.patch` is an older backup that they replace.

```
node gem-rumble/tools/geometry-checks.mjs
node gem-rumble/tools/redesign-evidence.mjs reports review/GR-3/inspection
node gem-rumble/tools/redesign-evidence.mjs pictures gem-rumble/docs/evidence/gr-3
```

GR-4 and GR-5 have not been started.
