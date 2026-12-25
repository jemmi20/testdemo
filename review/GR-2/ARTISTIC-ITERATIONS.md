# GR-2 artistic iterations

Every pass that was kept or thrown away, in order. Lengths are in game units; a powered-up fighter stands about 2.6 tall. "Tier" is the detail level, 0 to 3. Gaps are upper limits, as in GR-1.

All commands start with `node gem-rumble/tools/inspect-geometry.mjs`. Figures over many poses came from the same inspector functions, called in a loop, because the command line answers one moment at a time. Only the final shapes are in the repository, so numbers for rejected passes cannot be reproduced from it.

## How the inspection narrows down

The wing problem, from the whole fighter to one surface:

| Level | Query | What it told me |
|---|---|---|
| Character | `--fighter morel --powered` | Seven body parts. The armour is one of them, on its own joint |
| Body part | `--part armour` | The wings are two single pieces |
| Group | `--part armour --primitive wing.left` | After the change, ten pieces answer to the old name |
| Primitive | `--part armour --primitive wing.left.upper.core` | 0.110 thick, against 0.050 for its blade |
| Surface: relationship | `--relationship wing.left torso` | Old wing: no contact, gap 0.120 |
| Surface: samples | `--part armour --primitive wing.left.upper.core --samples 24` | Points and directions on the surface |
| Surface: ray | `--ray 0.5,0.9,-3 0,0,1` | From behind: lower core, lower blade, then the sleeve. The wing is in front of the arm, not in it |
| Surface: section | `--section x 0.5 --target wing.left` | Old: one slab 0.066 deep. New: layers across 0.221 |
| Pose | `--pose finisher --time 0.283 --relationship wing.left head` | New wing clears the head by 0.055 |

Add `--powered` to each.

## Morel's wings

Targets: joined to the torso on every tier; thicker at the root than the tip; clear of head, arms and shoulder spikes in every pose; mirror error 0; at most 15% more triangles.

### 1. Two flat boxes become a fan of shards

- **Problem:** the wings looked like boards hung behind Morel.
- **Inspection:** `--relationship wing.left torso`, `--section x 0.5 --target wing.left`
- **Finding:** they touched nothing: gap 0.120 to 0.126. The same 0.066 depth from edge to edge. They also cut the head in 9 of the 12 poses.
- **Correction:** three tapered `prism` shards per side, fanning out from a root crystal set in the back.
- **Result:** joined to the torso. But only 0.013 from the head at rest, and cutting it in run, punches, finisher and special. The shoulder spike was cut in every pose and the arm in three. Each shard narrowed to a point where it should be strongest.
- **Looks:** a much better outline from the front and back.
- **Decision:** idea kept, placement rejected.

### 2. Moved up, back and out, with a core in each shard

- **Problem:** the collisions and weak roots from pass 1.
- **Inspection:** `--relationship wing.left head --pose finisher`, then the same for each piece of the wing
- **Finding:** the shards were now clear of the head. The **root crystal alone** caused every remaining hit. A picture shows one green mass there.
- **Correction:** new fan origin, and a thicker pale core inside each shard.
- **Result:** arm clear by 0.045. Upper shard 0.153 deep at the core and 0.070 at the tip. Head and spike still hit.
- **Looks:** the cores give the wings a crystal grain.
- **Decision:** shards kept, root rejected.

### 3. Narrower, lower root crystal

- **Problem:** the root crystal still hit the head and spike.
- **Correction:** `wing.left.root` shrunk to radii 0.075 × 0.1 × 0.12 and lowered.
- **Result:** no contact with head, arms or spike at any of 177 moments, on any tier. Mirror error 0.
- **Looks:** the wings now grow out of the back instead of hovering.
- **Decision:** kept.

### 4. Upper shard loose on tier 0

- **Problem:** found by the automated check, not by eye. On the lowest tier the root crystal is a coarse 20-sided shape.
- **Inspection:** `--detail 0 --relationship wing.left.upper.core wing.left.root`
- **Finding:** a gap of 0.015.
- **Correction:** all cores start 0.04 further in: `at(0)` became `at(-0.04)`.
- **Result:** every shard joined on every tier, still clear of everything.
- **Decision:** kept.

## Crumb's armour

Targets: pauldrons out of the skull; flames that curve and are joined to the back; a chestplate that says "baker"; arms no more obstructed than before; mirror error 0; at most 15% more triangles.

### 1. Dome pauldrons, loaf breastplate, curled flames

- **Problem:** plain balls, a plain box and two straight cones.
- **Inspection:** `--relationship pauldron.left head`, `--relationship flame.left head --pose special`
- **Finding:** the pauldrons were inside the skull in every pose, by up to 0.128. The flames cut the head in every pose too.
- **Correction:** `turned` domes, the whole chestplate as a loaf, `sweep` flames.
- **Result:** 13,416 and 23,220 triangles on tiers 2 and 3, over the limits of 13,202 and 22,535. Apron corners stuck out through the loaf. Pauldrons still in the skull.
- **Looks:** the flames looked like tusks.
- **Decision:** rejected, apart from the loaf idea and the curves.

### 2. Original plate with a loaf emblem, rimmed pauldrons, S-shaped flames

- **Correction:** the old plate came back unchanged with a small scored loaf on it. Cheaper rims. Flames rise, bend back and lick outward.
- **Inspection:** `--relationship flame.left arm.left --pose run`, `--ray 0,0.84,3 0,0,-1`
- **Finding:** within budget. The flames now cut the arm in run, finisher and kick. Two of the three scores were buried under the crust.
- **Looks:** clearly a baker.
- **Decision:** plate and emblem kept, flame path rejected.

### 3. Flames routed behind the body

- **Correction:** the curve leaves the back before spreading. Scores moved to the measured surface of the loaf.
- **Result:** arm clear by 0.058, all three scores showing. The flame root was still 0.034 inside the skull when the body tilts.
- **Decision:** kept, root still to fix.

### 4. Lower flame root

- **Result:** clear of the head by at least 0.056 on tiers 1 to 3. But in a jump the mitt sank 0.117 into the pauldron, against 0.057 before GR-2.
- **Decision:** flames kept, pauldrons rejected.

### 5. Smaller, higher pauldrons

- **Correction:** dome radius 0.16, tilted 0.4 outward. Tier 0 flames trimmed.
- **Result:** pauldrons clear of the head except when knocked down, where they enter by 0.018 (0.128 was the worst before). In punches the mitt sinks 0.020 into the pauldron, down from 0.052.
- **Looks:** shoulders read as armour, and there is a visible neck line.
- **Decision:** kept.

### 6. Uneven inner flames

- **Problem:** found by the automated check. Left and right inner flames differed on tier 2.
- **Inspection:** `--detail 2 --symmetry flame.left flame.right`
- **Finding:** up to 0.011 apart. `sweep` gives the tube an odd number of sides on some tiers, and this curve started more downward than sideways, which turned the two rings differently.
- **First correction:** 6 sides instead of 5. This only moved the fault to tiers 1 and 3. Rejected.
- **Second correction:** one control point raised by 0.02.
- **Result:** mirror error 0 on every tier.
- **Decision:** kept.

## Both faces, at the owner's request

- **Problem:** the owner saw that the mouth and eyebrows were not connected to the face.
- **Inspection:** `--relationship mouth head.skin`, `--relationship eyebrow.left head.skin`
- **Finding:** gaps on every tier: Crumb's mouth 0.012 to 0.026, his eyebrows 0.007 to 0.013, Morel's mouth 0.032 to 0.046.
- **Correction:** each piece moved back to the skin and turned to follow it.
- **First result:** joined, but Crumb's scowl had softened. The eyebrows were tilted further, from 0.2 to 0.33.
- **Final result:** joined and half sunk in, on every tier. Eyebrows clear of the eyes.
- **Decision:** kept. This is the only change to the normal forms.
