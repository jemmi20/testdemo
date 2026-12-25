# Project ledger

The running record of both games: what was done, what was decided and why, and what is still open. Start here, then open the linked review for detail.

**Up to date to commit `0d6bf8a`, plus the commit that accepts GR-4.2, 25 December 2026.** Results are as each review reports them. Only Gem Rumble's geometry checks were rerun on the new PC.

## Where things stand

| Game | Folder | Latest work | State |
|---|---|---|---|
| Gem Rumble, an arena brawler | `gem-rumble/` | GR-3, Crumb redrawn from a reference picture. GR-4.1, tools that read the owner's Blender models | GR-4.2, the glove rebuilt in code. **All accepted.** GR-4.3, putting the glove on Crumb, is under way |
| Medieval Village, a village simulation | `medieval-village/` | VIL-2.2, recipes and production | On `main`, unchanged since `1c55c10`. **Acceptance not recorded** |

The games share no code, with one exception: Gem Rumble's checks use the village's `medieval-village/tools/browser.mjs` to drive Chrome.

## Work history

"Accepted" means the owner's acceptance is written in the review. "Not recorded" means the review's boxes are still unticked, even if later work was built on top.

| Task | Commit | What it did | Checks | Owner acceptance |
|---|---|---|---|---|
| Gem Rumble | `91d3ada` | First playable version | None recorded | Not recorded |
| Gem Rumble | `3f86d84` | Crossroads level, traffic, screen effects | None recorded | Not recorded |
| VIL-0 | `3b5d9c4` | Village, twelve villagers, two cameras | [46 pass](../medieval-village/docs/VERIFICATION.md) | Not recorded |
| [VIL-1](../review/VIL-1/REVIEW.md) | `f92e6cb` | Clock, needs, goods, coins, saving, day and night | 141 pass | Not recorded, 0 of 12 |
| [VIL-1.1](../review/VIL-1.1/REVIEW.md) | `99d84b8` | Pause and speed reach villagers; no time lost in freezes or saves | 214 pass | Not recorded, 0 of 10 |
| [VIL-2.1](../review/VIL-2.1/REVIEW.md) | `f65fde9` | Actions that finish fully or not at all; villagers saved | 315 pass | Not recorded, 0 of 12 |
| [VIL-2.1.1](../review/VIL-2.1.1/REVIEW.md) | `2572ac7`, accepted in `79b3574` | Results limited to what was authorized; stricter saves | 377 pass | **Accepted, 6 of 6** |
| [VIL-2.2](../review/VIL-2.2/REVIEW.md) | `1c55c10` | Recipes, sources, eating, drinking, resting | 505 pass | Not recorded, 0 of 14 |
| Character sheets | `1c38df9` | `sheet.html` for Crumb and Morel | None recorded | Not recorded |
| [GR-1](../review/GR-1/REVIEW.md) | `8039c7a` | Tools that measure the fighters in numbers | 89 pass | Not recorded, 0 of 5 |
| [GR-2](../review/GR-2/REVIEW.md) | `4b275e3` | Morel's crystal wings, Crumb's armour, faces attached | 61 pass | **Accepted** through GR-2.1 |
| [GR-2.1](../review/GR-2.1/REVIEW.md) | `ec57f1c`, baseline moved in `70c504b` | Morel's nose and eyes attached, smaller shoulder armour | 112 and GR-2's 61 pass | **Accepted, 5 of 5** |
| Ledger | `eac0073` | This record | Not applicable | Not applicable |
| [GR-3](../review/GR-3/REVIEW.md) | `5c633ea`, `e9756bc`; review package `05bc799` | Crumb rebuilt on all four detail tiers | 136 pass, also with the baseline moved to `e9756bc` | **Accepted, 6 of 6** |
| [GR-4.1](../review/GR-4.1/REVIEW.md) | `0d6bf8a` | Tools that read a Blender model as JSON, first used on Crumb's glove. No game change | 85 pass, and Gem Rumble's 136 pass | **Accepted, 8 of 8** |
| [GR-4.2](../review/GR-4.2/REVIEW.md) | The commit after `0d6bf8a` | Crumb's glove built in code three ways and measured against the Blender model. Recommends one branched surface. No game change | 75 pass, and Gem Rumble's 136 pass | **Accepted, 9 of 9** |

Some commit messages do not name their task. `99d84b8` and `1c55c10` both say "Refactor code structure" but are VIL-1.1 and VIL-2.2.

Some reviews say "nothing is committed". That was true when they were written; all of the work above is now committed on `main`. `0d6bf8a` and the commit after it were not yet pushed when this was written.

## Open items

### Waiting for the owner

1. **Unticked reviews:** VIL-1, VIL-1.1, VIL-2.1, VIL-2.2 and GR-1 have no recorded acceptance.
2. **Punch reach:** fists stop short of the puncher's own face. GR-2 recommends making the shoulders follow the torso. No decision is recorded.

### Known problems

| Game | Problem | Status |
|---|---|---|
| Gem Rumble | Wings and flames go underground when a fighter is knocked down | Put off to GR-5, accepted by the owner |
| Gem Rumble | Arms pass through the head in some poses | Older than GR-2. GR-2.1 suggests GR-5 |
| Gem Rumble | Crumb's legs cut into his apron, more than before GR-3; his trouser legs always touch on tiers 1 to 3; his right arm cuts his leg in the air kick | New or worse with GR-3. Not fixed, as the brief asked |
| Gem Rumble | A carried crate cuts into Crumb's hat | Not fixed |
| Gem Rumble | At the back, Crumb's hair pokes unevenly through his hat band on tier 1, slightly on tier 2 | Found in the GR-3 review. Not fixed |
| Gem Rumble | Crumb differs from the reference: simpler, flatter hat; hat band 7% and rear bow 9% too wide; faint pocket | Accepted with GR-3 |
| Gem Rumble | Morel's cap floats 0.025 to 0.035 above its gills on tiers 1 to 3 | Left as a known exception |
| Gem Rumble | Morel's wing tip is cut off in one view of the character sheet | Not fixed |
| Gem Rumble | The "hit once per car" check sometimes fails | Believed to be the check miscounting, not the game |
| Gem Rumble | The game has no shape function that joins a thumb to a palm as one smooth surface | Found in GR-4.1. GR-4.2 has a working one in its research code, not in the game |
| Gem Rumble | The rebuilt glove has a small fold above the thumb on tiers 1 to 3, and its thumb is about 0.5% too tall | Found in GR-4.2. See its [limits](../review/GR-4.2/LIMITATIONS.md) |
| Gem Rumble | Both arms draw one mesh, so a glove with its thumb on one side needs a left and a right version | Found in GR-4.1. Not started |
| Reference tools | Tried on one real model, with Blender 5.0.1 only. Part names are inferred, and the glove profile fits only this glove | Known limits |
| Village | The check "Gem Rumble is identical to the baseline commit" compares with VIL-0, so it fails now that Gem Rumble has changed | Not fixed. Expect this failure in a full village run |
| Village | Small patches of shading flicker on the fountain in the first seconds | Cause not confirmed |
| Both | No architecture document for Gem Rumble; no README in either game folder | Not started |

Testing so far is in Chrome on Windows. Where a graphics card is recorded, it is one RTX 4070 Super. The village's Xbox controls were only simulated.

### Mentioned as later work

- **GR-4.3:** putting the rebuilt glove on Crumb, mirrored for the other hand. Authorized, see its [brief](../review/GR-4.3/BRIEF.md).
- **GR-5:** knockdown poses, arms and joints. No brief is saved. It may not start without the owner's authorization.
- **VIL-2.3:** named as next after VIL-2.2. Its contents are not recorded. Villagers have no AI yet.

## Decisions in force

"Confirm" means the review asked the owner to confirm it, or it was a choice made during the work, and no specific answer is recorded.

### Both games

| Decision | Why | Source |
|---|---|---|
| Each game has its own folder and runs without the other | So each stays independent | [README](../README.md) |
| Opens offline from a file, with nothing to install or build | Reason not recorded | README |
| Models are built in code, not loaded from files | Reason not recorded | README, VIL-0 |

### Gem Rumble

| Decision | Why | Source | Status |
|---|---|---|---|
| Every fighter piece has a fixed name | Renaming breaks saved queries | GR-1 | Confirm |
| Checks compare with the last accepted artwork. Intended changes are listed by piece and tier | Unplanned changes are caught, and so are listed changes that did not happen | GR-2.1 | In use |
| The baseline moves only after the owner accepts. It is now `e9756bc` | It must always be approved artwork | GR-2.1, GR-3 | In use |
| Morel's wings and Crumb's flames stay as they are | Every safe setting still left them 0.4 to 0.5 underground | GR-2.1 | Accepted |
| Crumb's rolling pin and open left hand appear only on the character sheet | Reason not recorded | GR-3 | Accepted with GR-3 |
| The reference picture sets the look of the lowest detail tier; higher tiers refine the same design | Required by the GR-3 brief | GR-3 | In use |
| One set of outlines, drawn with `loft`, makes all four tiers of a shape | Proportions stay the same on every tier | GR-3 | Accepted with GR-3 |
| Ten of Crumb's piece names are retired; `mitt` is now a group | Their pieces no longer exist | GR-3 | Accepted with GR-3 |
| Crumb's waist strap is exactly straight | Cylinders are cached by rounded taper, so a slight taper changed Morel's trousers and the barrels | GR-3 | Accepted with GR-3 |
| The owner's Blender models are references for shape. The game never loads them | Required by the GR-4.1 brief | GR-4.1 | In use |
| The glove model serves both of Crumb's hands, mirrored for the other one | The owner's answer after GR-4.1 found that the model is a right hand | Owner, 25 December 2026 | Decided, not built |
| Reference files are only read, never saved or repaired | The owner's model is the authority | GR-4.1 | In use |
| Each reference model's part names live in its own profile, marked as inferred | The reading tools stay usable for any model | GR-4.1 | Accepted with GR-4.1 |
| The glove research stays outside the game, in `reconstruction/` | Required by the GR-4.2 brief | GR-4.2 | In use |
| Candidate C, final attempt C4, is the approved glove | Smallest worst error, no seam, soft joint | GR-4.2 | Accepted |
| Glove candidates are judged by pictures and by the thumb joint, not by average distance alone | The candidate with the best average has a visible shelf above the thumb | GR-4.2 | Accepted with GR-4.2 |
| Smoothing by subdivision is not used for the glove | It shrinks the shape, moves the designed points and does not fit four tiers | GR-4.2 | Accepted with GR-4.2 |

### Medieval Village

| Decision | Why | Source | Status |
|---|---|---|---|
| Villagers move only when the simulation takes a step | Pause and speed must affect them. Replaces VIL-1, where they moved in real time | VIL-1.1 | Confirm |
| Hidden tabs do not count. A freeze under 30 seconds is repaid; a longer gap is skipped | Browsers do not announce sleep, so a line had to be drawn | VIL-1, VIL-1.1 | Confirm |
| Villagers' positions, actions and queues are saved | They must survive a reload. Replaces VIL-1, where they were not saved | VIL-2.1 | In use |
| An action reserves its goods and station, then applies all its results or none | Goods cannot be taken twice or left half-finished | VIL-2.1 | In use |
| Nobody waits for a busy station or reserved goods; the action fails with a reason | Reason not recorded | VIL-2.1 | Confirm |
| The simulation works out what an action may do; callers cannot change it | VIL-2.1 accepted 9 of 10 false claims | VIL-2.1.1 | Accepted |
| A current save without valid villagers is refused | Actions could vanish without warning | VIL-2.1.1 | Accepted |
| Production needs the right job and place, and the full time | The simulation used to trust the caller | VIL-2.2 | In use |
| Thirst is a fourth need | The brief assumed it existed, but it did not | VIL-2.2 | Confirm |
| Fountain water comes from a spring; the old 200 cannot be taken | Avoids two kinds of fountain water | VIL-2.2 | Confirm |
| Smelting and crafting share one anvil | Reason not recorded | VIL-2.2 | Confirm |
| Homes, starting goods, coins and rates are provisional | VIL-0 had no homes; no source is given for the numbers | VIL-1 | Confirm |

Saves are at version 5. The village upgrades versions 1 to 4. Older builds refuse newer saves and keep them.

## Keeping this up to date

Update the ledger in the same commit as the work it describes:

1. Change the "Up to date to" line. A commit cannot contain its own number, so name the commit before it and the task being added.
2. Add or update the task's row in the work history.
3. Add new decisions with their reason. When one is replaced, say what it replaces.
4. Remove open items that are finished, and add new ones.
5. Mark work as accepted only when the owner says so.
6. Save each brief as `review/<task>/BRIEF.md`.
