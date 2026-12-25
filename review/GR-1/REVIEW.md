# GR-1 review: agent geometry inspection

Baseline: commit `1c38df920ea70834d00c08986b8270ae5e4b7736`, with a clean working tree. **Nothing is committed or pushed.**

**Result:** the agent can now measure Crumb and Morel in numbers from the command line, with no browser. All 89 checks pass. The game draws the same pixels, uses the same draw calls and plays the same fights as the baseline.

## Owner acceptance: 0 of 5

- [ ] 1. Open `gem-rumble/index.html`. Both levels look and play as before, including powering up.
- [ ] 2. Open `gem-rumble/sheet.html`. Both sheets look as before.
- [ ] 3. Run `node gem-rumble/tools/inspect-geometry.mjs --fighter crumb --part head`. It prints the head's measurements and named pieces.
- [ ] 4. Run `node gem-rumble/tools/geometry-checks.mjs`. It ends with `89 passed, 0 failed`, then a timing table.
- [ ] 5. The names in the table under "Names" suit you. Changing them later breaks saved queries.

## What changed

| File | Change |
|---|---|
| `gem-rumble/art.js` | 42 lines added, 34 removed. Every fighter piece has a name, shape functions record what was asked for, and `merge()` can report where each piece ends up |
| `gem-rumble/tools/inspector.mjs` | New. Measures the meshes |
| `gem-rumble/tools/inspect-geometry.mjs` | New. The command line |
| `gem-rumble/tools/geometry-checks.mjs` | New. The checks |
| `gem-rumble/tools/GEOMETRY-INSPECTION.md` | New. Instructions for agents |
| `gem-rumble/docs/evidence/gr-1/` | New. Seven pictures |

`inspector.mjs` is one file more than the brief listed. Keeping it apart lets the same code run in Node and inside Chrome, which is how the two were compared.

No other game file and no Medieval Village file changed. The village's browser driver, `medieval-village/tools/browser.mjs`, is used as it is, for pictures and browser checks only. Ordinary queries don't need it.

### Names

| Fighter | Pieces |
|---|---|
| Both | `head.skin`, `head.eye.left.white`, `.iris`, `.highlight`, `head.mouth`, `head.nose`, `arm.left.sleeve`, `leg.left.trouser`, and the same on the right |
| Crumb | `head.hair`, `head.eyebrow.left`, `head.hat.band`, `head.hat.crown.main`, `.puff.left`, `torso.shirt`, `torso.apron.bib`, `.pocket`, `torso.neckerchief`, `arm.left.mitt`, `leg.left.shoe`, `armour.pauldron.left`, `armour.chestplate`, `armour.flame.left` |
| Morel | `head.cap.gills`, `head.cap.dome`, `head.cap.spot.front.left` and four more, `torso.tunic`, `torso.belt`, `torso.collar`, `arm.left.hand`, `leg.left.boot`, `armour.spike.left`, `armour.crystal`, `armour.wing.left` |

Left is the fighter's own left. Any prefix, such as `eye.left`, is a group.

## The ten questions, answered without pictures

At detail 3, in game units. Full data: [spatial-analysis.json](inspection/spatial-analysis.json).

| Question | Measured answer |
|---|---|
| Crumb's head size | Skull 1.038 wide, 0.958 high, 0.998 deep. With hair and face 1.077 × 1.018 × 1.129. With the hat, 1.438 high |
| How far the hat extends | 0.481 above the skull. Sideways only 0.011 on his left and 0.021 on his right. Level with it at front and back |
| Are his eyes symmetrical? | The whites and irises are, exactly. The highlights are not: both sit to the same side, 0.036 from mirrored. That looks intended, like one light source |
| Mitts and sleeves | Each mitt's centre is 0.240 below its sleeve's. They overlap by 0.069 in height, and the mitt is 0.049 wider on each side. Left and right are the same |
| Where Morel's wings are attached | **Nowhere solid.** They turn with the body, but float about 0.12 clear of the torso. At detail 3 a corner just grazes the back of the skull; at 0 to 2 it misses by 0.003 or less |
| Wing thickness | 0.050, or 0.061 as drawn when powered up |
| Bounds during a punch | At the hit (0.1 s) Crumb's front moves forward 0.222 and his back 0.233. His lowest point drops 0.029, to just below the floor. Width stays the same |
| Cost of each detail tier | Table below |
| What appears when powered up | Crumb: two pauldrons, chestplate, two flames. Morel: two spikes, crystal, two wings |
| A ray at Crumb's face | Centre: skin, then hair. At his left eye: iris, white, skin, hair |

| Triangles | Detail 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| Crumb | 972 | 5,344 | 9,220 | 15,792 |
| Crumb, powered up | 1,064 | 6,572 | 11,480 | 19,596 |
| Morel | 1,132 | 4,704 | 8,448 | 13,872 |
| Morel, powered up | 1,216 | 5,540 | 9,836 | 16,356 |

![Morel from behind: the wings float clear of the torso](../../gem-rumble/docs/evidence/gr-1/morel-wing-gap.png)

### Also found, not changed

**No punch reaches past the puncher's own head.** At best, Crumb's fist stops 0.099 behind the front of his head, and Morel's 0.426 behind the front of the cap. Hits are decided by distance, so play is unaffected, but it may explain punches that look short. Fixing this or the wings would be a redesign, which this task ruled out.

## Same game as before

| Compared with the baseline | Result |
|---|---|
| Fighters, props and harbour, all four tiers | Bit-identical, using the same random numbers |
| Character sheets, both fighters, all four tiers | All 136 views pixel-identical |
| 90 seconds of computer fights on each level | Identical on every frame |
| A scripted player match, to the win screen | Identical on every frame |
| Draw calls per frame | Same on every preset: 35 low and medium, 44 high and ultra, plus 2 with both powered up |

| Speed, middle of 9 rounds | Before | After |
|---|---|---|
| Rebuild both fighters on tiers 1 to 3 | 647.5 ms | 560.0 ms |
| Build the harbour | 322.8 ms | 319.7 ms |
| One frame, updated and drawn | 56.8 ms | 56.0 ms |

The differences are noise; there is no measurable cost. These times are for comparing the two versions only. The test waits for the graphics chip on every frame, so they are not the game's frame rate, which was not measured.

## Are the measurements right?

- Inspected vertices match the game's own meshes bit for bit, on every tier.
- Bounds and matrices match a separate calculation with Three.js to within 0.0000005.
- 300 random rays give the same hits as Three.js's own ray caster.
- Known shapes give known answers for gaps, crossings, containment, symmetry and sections. That includes two slanted rods whose boxes overlap but which never touch.
- Joint angles and bounds match the running game on all 236 frames of the three punches, for both fighters, normal and powered up.
- Node and Chrome give identical answers.

### Problems the checks caught on the way

- Colours depended on the order of queries, because Three.js uses random numbers when it first makes a shape. Fixed, and now checked.
- A time reported in one answer could be refused when asked for again. Fixed, and now checked.
- Morel's detail 3 sheet once differed from the baseline as a full-page screenshot. The drawing itself was identical in five loads of each version, so the check now compares what was drawn, not a screenshot.

## Known limitations

- **Gaps are upper limits.** They come from corners against triangles, so a real gap can be slightly smaller. Crossings, bounds, rays and sections are calculated on every triangle.
- Surfaces lying flat against each other are not reported as crossing.
- Only the two fighters can be inspected, not props or scenery.
- Poses leave out movement across the arena, landing squash and jump height. Only the three punches were compared with the running game; the other poses use the same `animate()` code but were not.
- `animate()` is read out of `game.js` by name. If it is renamed, the tool stops with a message.
- The checks compare with commit `1c38df9`. After an accepted model or rule change, `BASELINE` in `geometry-checks.mjs` must be moved forward.
- **One village check fails, and already did.** "Gem Rumble is identical to the baseline commit" compares with VIL-0 and has failed since `sheet.html` was committed. This work adds `art.js` and the new files to its list. I compared the files with git and did not run the village's suite. Fixing the check means editing Medieval Village, which was out of scope.

## Reproducing this

Needs Node 22 or later, git and Chrome.

```
node gem-rumble/tools/geometry-checks.mjs --json results.json
node gem-rumble/tools/geometry-checks.mjs evidence review/GR-1/inspection
node gem-rumble/tools/geometry-checks.mjs pictures gem-rumble/docs/evidence/gr-1
```

To rebuild from the baseline, run `git apply` on `GR-1-review.patch` and then `GR-1-visuals.patch`. The first holds the code, the second the pictures. Both were tested on a clean copy.

[verification.json](verification.json) holds every check, its note and the timings. It joins three runs of the same code: Node checks, browser checks and speed.
