# GR-2 review: geometry-aware artistic refinement

Baseline: commit `8039c7a2b2a210c07799798f887caef68098b03f`. **Nothing is committed or pushed.**

**Result:** Morel has crystal wings that grow out of the back, Crumb has shaped baker's armour, and both faces have their mouths and eyebrows attached. All 61 GR-2 checks pass. The rules, animation and draw calls are the same as before.

## Owner acceptance: 0 of 6

- [ ] 1. Open `gem-rumble/index.html` and power up as each fighter. The new armour looks right in play.
- [ ] 2. Morel's wings suit the character, including their size: 2.71 from tip to tip, up from 1.90.
- [ ] 3. Crumb still reads as a baker.
- [ ] 4. The mouths and eyebrows sit on the faces.
- [ ] 5. Morel's wings going further through the ground when knocked down is acceptable (see "Got worse").
- [ ] 6. Decide whether to follow the punch recommendation.

![Morel, before and after](../../gem-rumble/docs/evidence/gr-2/morel-turnaround.png)
![Crumb, before and after](../../gem-rumble/docs/evidence/gr-2/crumb-turnaround.png)

## What changed

| File | Change |
|---|---|
| `gem-rumble/art.js` | The two fighters' part lists only. No new shape functions, materials or joints |
| `gem-rumble/tools/refinement-checks.mjs` | New. Checks, evidence and pictures for GR-2 |
| `gem-rumble/docs/evidence/gr-2/` | New. 15 pictures |

**One exception to the brief:** it said the normal forms stay unchanged. During the work you asked for the mouths and eyebrows to be attached, so those pieces moved. Every other piece of the normal forms is bit-identical.

Old names such as `armour.wing.left` still work, now as groups. New pieces have names like `armour.wing.left.upper.blade` and `armour.chestplate.loaf`.

## Morel's wings

Powered up, tier 3 unless stated.

| | Before | After |
|---|---|---|
| Joined to the torso | No, gap 0.120 to 0.126 | Yes, on every tier. Root 0.070 to 0.098 deep |
| Tip to tip | 1.90 | 2.71 |
| One wing: width × height × depth | 0.88 × 1.03 × 0.41 | 1.30 × 1.13 × 0.85 |
| Thickness at root and tip, before the 1.22 power-up scale | 0.05 and 0.05 | Upper 0.110 and 0.050, middle 0.099 and 0.045, lower 0.088 and 0.040 |
| Head | Cut in 9 of 12 poses | Never touched. Least sampled gap 0.040 |
| Arms | Cut in some poses | Never touched. Least sampled gap 0.117 |
| Shoulder spike | Gap 0.177 | Never touched. Gap 0.045 |
| Left against right | Mirrored | Mirrored, error 0 |

Cross-sections, going outward from the middle:

| Distance out | Before: height × depth | After: height × depth |
|---|---|---|
| 0.2 | 0.33 × 0.066 | 0.29 × 0.319 |
| 0.5 | 0.98 × 0.066 | 0.67 × 0.221 |
| 0.9 | 0.14 × 0.066 | 0.90 × 0.188 |
| 1.1 | none | 0.61 × 0.108 |
| 1.3 | none | 0.05 × 0.070 |

"Never" means at 177 moments across all 12 poses, on all four tiers.

## Crumb's armour

| | Before | After |
|---|---|---|
| Pauldrons in the skull | Every pose, up to 0.128 deep | Only when knocked down, 0.018 deep |
| Mitt sunk into pauldron during punches | 0.052 | 0.020 |
| Flames and head | Cut in every pose | Never touched. Least sampled gap 0.053 |
| Flames and arms | Clear | Clear. Least sampled gap 0.094 |
| Chestplate and arms | Gap 0.035 | Gap 0.035 |

The chestplate keeps its original plate and gains a scored loaf. The scores do not appear on tier 0.

## Triangles

Powered up. The limit was 15%. Normal forms have exactly as many as before.

| Tier | Crumb | Morel |
|---|---|---|
| 0 | 1,064 to 1,212 (+13.9%) | 1,216 to 1,376 (+13.2%) |
| 1 | 6,572 to 6,616 (+0.7%) | 5,540 to 5,828 (+5.2%) |
| 2 | 11,480 to 11,904 (+3.7%) | 9,836 to 10,404 (+5.8%) |
| 3 | 19,596 to 20,552 (+4.9%) | 16,356 to 16,900 (+3.3%) |

Draw calls match on every preset: 35 on low and medium, 44 on high and ultra, plus 2 with both powered up. Frame rate was not measured.

## Got worse

- **Knocked down, Morel's wings go 0.51 below the ground**, up from 0.15. Larger wings on a character lying flat cannot avoid it without an animation change.
- When Crumb is knocked down, the mitt sinks up to 0.080 into the pauldron. The worst before, in any pose, was 0.057.

## Why punches look short (nothing changed)

**The cause is joint placement, made worse by large heads. The arm angle is almost right.** The arms hang from the body, not the torso, so the shoulder stays put when the torso twists into a punch.

At full stretch, normal form:

| | Crumb punch | Crumb finisher | Morel punch | Morel finisher |
|---|---|---|---|---|
| Fist beyond torso | 0.186 | 0.207 | 0.173 | 0.177 |
| Fist beyond face | **-0.032** | **-0.028** | **-0.042** | **-0.038** |
| Fist beyond whole head, with nose, hat or cap | -0.103 | -0.099 | -0.430 | -0.426 |
| Reach lost to the arm's angle | 0.016 | 0.012 | 0.015 | 0.011 |
| Reach gained if the shoulder followed the twist | 0.155 | 0.089 | 0.155 | 0.089 |
| Fist beyond face in that case | +0.138 | +0.072 | +0.129 | +0.062 |

- The second punch matches the first. Powered up, distances are 1.22 times larger, with the same pattern.
- **Timing:** a punch can hit from 0.09 s and is within 1% of full stretch by 0.133 s. The finisher is at full stretch at 0.117 s, but can only hit from 0.14 s, when the arm is already rising.
- **Hit distance:** a hit lands with the fighters' centres up to 1.55 apart (1.94 powered up). The fist reaches 0.66 to 0.69, so at the longest range it stops about 0.86 to 0.89 short of the opponent's centre. These figures leave out the step forward during a punch, which narrows that gap.

**Recommendation, in order:**

1. Make the shoulders follow the torso's twist. This alone puts both fists past the face. Morel's would still be under the cap brim, which is 0.26 further out.
2. Move the finisher's hit window to start near 0.11 s, or delay the arm's rise by about 0.03 s.
3. If punches still look short, lengthen the arms by about 0.1 during a punch.
4. Leave the arm angle alone; at most it gains 0.016. Shorten the hit distance only if you want harder fights, because it changes play.

The gains in item 1 are calculated from the measured frames, not tried in the game.

## The five questions

**1. Did measuring improve the artistic decisions?** Yes, mostly about placement. It showed what to move, and how far, and it stopped three attractive versions that cut into the head or arms. It did not help with taste: that the first flames looked like tusks, or that the first face fix softened Crumb's scowl, was only visible in pictures.

**2. Which problems came from geometry rather than screenshots?**
- The size of the wing gap, and the pauldrons sitting inside the skull in every pose
- Which single piece caused Morel's collisions
- The upper shard loose on tier 0
- The uneven inner flames
- Two bread scores buried under the crust
- The cause of the short punches

The floating mouths and eyebrows went the other way: **you saw them first**, and neither GR-1 nor I had flagged them. Measuring then gave the exact gaps.

**3. Which geometry functions were most useful?** `prism`, the only shape that stays sharp on every tier, made the crystals. `sweep` made the flames and bread scores, and `turned` the pauldrons. For inspection, the relationship query did most of the work, followed by symmetry.

**4. Where did the vocabulary become limiting?**
- `prism` tapers one way only, so each shard needs three pieces.
- `sweep` is always round. A flat, blade-like flame is not possible.
- `sweep` and `turned` do not exist on tier 0, so those shapes had to be built twice.
- `turned` takes no rotation, so the tilt is added afterwards.
- No shape can follow another's surface. Every face piece and bread score was placed by measuring.

**5. Which extra ability would help most?** A tapered blade: a `sweep` with separate width and thickness along its length, working on all four tiers. It would make wings, flames, leaves and hair from one piece each. Next best is a way to place a piece on another's surface, which would have prevented the floating faces.

## Missing from the inspector

No GR-1 defect blocked the work, so the tools were not changed. These would help:

- One query that covers every pose and tier. I had to loop over them.
- A list of pieces that touch nothing. That would have caught the faces and the old wings at once.
- The new wing shards record their type but not their original sizes. Measured sizes are correct.

## GR-1's checks

GR-1's checks compare the art with its own older baseline, so changing the art makes some fail. I left that file and its baseline alone. 74 pass and 14 fail, each for an expected reason:

| Fails | Why |
|---|---|
| 2 name lists | New pieces |
| 1 "bit-identical" | Only the two fighters differ, not props or scenery |
| 1 random numbers | More pieces use more of them |
| 8 character sheet comparisons | The art changed |
| 1 triangle count | More triangles; draw calls match |
| 1 `measure`, stops early | It used the old one-piece wing as a sample plate |

That last one leaves two checks unrun. A temporary copy with that one name replaced passes all of `measure`. After acceptance, GR-1's baseline and names should be moved forward.

## Known limitations

- Gaps are upper limits. Contact is tested on every triangle, but only at sampled moments, about 1/30 s apart.
- "Least sampled gap" uses tier 3 and fewer moments.
- Poses leave out movement across the arena.
- Not fixed: Morel's nose floats 0.007 off the face on tier 0, and the eye whites 0.014. On tiers 1 and 2 the nose gap is under 0.001.
- `docs/crumb-sheet.png` and `docs/morel-sheet.png` still show the old art. Export them again after acceptance.
- Medieval Village is untouched. Its suite was not run; one of its checks, about Gem Rumble being unchanged, already failed before GR-1.

## Reproducing this

Needs Node 22 or later, git and Chrome. The full check takes about a minute and a half.

```
node gem-rumble/tools/refinement-checks.mjs --json results.json
node gem-rumble/tools/refinement-checks.mjs evidence review/GR-2/inspection
node gem-rumble/tools/refinement-checks.mjs pictures gem-rumble/docs/evidence/gr-2
```

To rebuild from the baseline, run `git apply` on `GR-2-review.patch`, then `GR-2-visuals.patch`. The first holds the code, the second the pictures.

More: [every pass, kept or rejected](ARTISTIC-ITERATIONS.md), [all check results](verification.json), [measurements](inspection/).
