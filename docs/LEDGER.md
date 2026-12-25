# Project ledger

The running record of both games: what was done, what was decided and why, and what is still open. Start here, then open the linked review for detail.

**Up to date to commit `e9756bc`, 25 December 2026.** Compiled that day from the commits, reviews and GR-3 handoff. No checks were rerun for it; results are as each review reports them.

## Where things stand

| Game | Folder | Latest work | State |
|---|---|---|---|
| Gem Rumble, an arena brawler | `gem-rumble/` | GR-3, Crumb redrawn from a reference picture | On `main`. **Artwork not yet approved** |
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
| [GR-3](../review/GR-3/HANDOFF.md) | `5c633ea`, `e9756bc` | Crumb rebuilt on all four detail tiers | 136 pass | **Waiting** |

Some commit messages do not name their task. `99d84b8` and `1c55c10` both say "Refactor code structure" but are VIL-1.1 and VIL-2.2.

Some reviews say "nothing is committed". That was true when they were written; all of the work above is now on `main`.

## Open items

### Waiting for the owner

1. **GR-3 artwork:** approve it or ask for changes. Known flaws are in the [handoff](../review/GR-3/HANDOFF.md#known-differences-and-flaws).
2. **GR-3 brief:** it is not in the repo. Without it, the finished work cannot be checked against what was asked.
3. **Unticked reviews:** VIL-1, VIL-1.1, VIL-2.1, VIL-2.2 and GR-1 have no recorded acceptance.
4. **Punch reach:** fists stop short of the puncher's own face. GR-2 recommends making the shoulders follow the torso. No decision is recorded.

### To do for GR-3

1. Write `REVIEW.md`, `REFERENCE-ANALYSIS.md`, `ARTISTIC-ITERATIONS.md` and `GEOMETRY-CAPABILITIES.md`. A comment in `gem-rumble/art.js` already points to `REFERENCE-ANALYSIS.md`.
2. Split the patch into three.
3. Describe the `loft` and `crumb` checks in `gem-rumble/tools/GEOMETRY-INSPECTION.md`.
4. After approval, move `BASELINE` in `gem-rumble/tools/geometry-checks.mjs` to the GR-3 commit and empty `CHANGED` and `PAGE`.

### Known problems

| Game | Problem | Status |
|---|---|---|
| Gem Rumble | Wings and flames go underground when a fighter is knocked down | Put off to GR-5, accepted by the owner |
| Gem Rumble | Arms pass through the head in some poses | Older than GR-2. GR-2.1 suggests GR-5 |
| Gem Rumble | Crumb's legs cut into his apron; a carried crate cuts into his hat | Listed in the GR-3 handoff |
| Gem Rumble | Morel's cap floats 0.025 to 0.035 above its gills on tiers 1 to 3 | Left as a known exception |
| Gem Rumble | Morel's wing tip is cut off in one view of the character sheet | Not fixed |
| Gem Rumble | The "hit once per car" check sometimes fails | Believed to be the check miscounting, not the game |
| Village | The check "Gem Rumble is identical to the baseline commit" compares with VIL-0, so it fails now that Gem Rumble has changed | Not fixed. Expect this failure in a full village run |
| Village | Small patches of shading flicker on the fountain in the first seconds | Cause not confirmed |
| Both | No architecture document for Gem Rumble; no README in either game folder | Not started |

Testing so far is in Chrome on Windows. Where a graphics card is recorded, it is one RTX 4070 Super. The village's Xbox controls were only simulated.

### Mentioned as later work

- **GR-5:** knockdown poses, arms and joints. No brief is saved, and nothing describes GR-4.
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
| The baseline moves only after the owner accepts | It must always be approved artwork | GR-2.1, GR-3 | In use |
| Morel's wings and Crumb's flames stay as they are | Every safe setting still left them 0.4 to 0.5 underground | GR-2.1 | Accepted |
| Crumb's rolling pin and open left hand appear only on the character sheet | Reason not recorded | GR-3 | Waiting with GR-3 |
| Crumb's waist strap is exactly straight | Cylinders are cached by rounded taper, so a slight taper changed Morel's trousers and the barrels | GR-3 | Waiting with GR-3 |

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
