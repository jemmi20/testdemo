# GR-3 artistic iterations

**The pass-by-pass record is incomplete.** The redesign was made on another PC, and only its result was committed (`5c633ea`). Unlike GR-2, no log of rejected shapes was kept. This page lists only what the code, commits, handoff and measurements show. It does not reconstruct the missing passes.

Lengths are in game units. "Tier" is the detail level, 0 to 3.

## Changes on record

### 1. Waist strap made exactly straight

- **Problem:** the waist strap had a 0.3% taper. Morel's trousers and the harbour's barrels changed too.
- **Finding:** cylinders are cached by their taper, rounded to two decimals. A nearly straight strap took the place of the straight cylinder those models use.
- **Correction:** the strap has the same radius, 0.338, at top and bottom.
- **Result:** Morel, the props and the harbour are bit-identical to before.
- **Lesson:** a new cylinder with a very slight taper can cause this again. The `baseline` check catches it.

### 2. A separate arm for the rolling pin

- **Problem:** both arms draw one shared mesh, so the left hand cannot be open while the right is closed.
- **Decision:** the open left hand and the pin are extra models that only the character sheet asks for. The game never builds them.
- **Result:** the sheet matches the reference pose, and the fighters keep their shared arm mesh.
- **Left over:** the pin sinks 0.02 into the apron.

### 3. Known contacts corrected

- **Problem:** the new body touches itself in different poses than the old one, so the `poses` check failed on its list of known contacts.
- **Correction:** the list was updated to what was measured. The artwork was not changed.
- **Result:** the check passes. Every contact is in the [review](REVIEW.md#contacts-between-body-parts), including the ones that got worse.

### 4. Colours compared as text

- **Problem:** one check failed on the hair colour `#6e422b`, because it read `6e422` as a number too large to hold.
- **Correction:** the check compares colours as text. The artwork was not changed.

## Design choices visible in the code

The reasons in quotation marks or marked "code" are written in `art.js`. Where none is recorded, this says so.

| Choice | Reason |
|---|---|
| One set of outlines drives all four tiers | Code: tier 0 draws the outlines' own points as flat facets, and tiers 1 to 3 curve through the same points. This keeps the proportions the same |
| Hair, eyes, eyebrows, mustache and nose are placed by formulas that follow the head's surface | Code: "Hair and face are placed on this surface". GR-2 asked for something like this after faces were found floating |
| The hat crown is one piece with seven lobes, not three balls | Code: "so that seven lobes meet in folds" |
| The bend at the elbow is part of the arm's shape | Code: "The rig has no elbow" |
| Shoulders are squarer than the body | Code: "to hold the tops of the sleeves" |
| No mouth and no eye whites | Not recorded. The reference shows neither |
| The armour is unchanged | Preserving powered-up behaviour is required by the brief |

## Before and after

| | Before (`70c504b`) | After |
|---|---|---|
| Sizes within reading error of the reference | Most parts did not exist | 12 of 20 |
| Head width against the reference | +10% | +0.9% |
| Head depth against the reference | +14% | -0.8% |
| Triangles, normal form, tiers 0 to 3 | 972, 5,344, 9,220, 15,792 | 2,096, 7,748, 13,712, 20,776 |

Pictures: [against the reference](../../gem-rumble/docs/evidence/gr-3/reference-match.png), [outlines](../../gem-rumble/docs/evidence/gr-3/outlines.png), [all tiers](../../gem-rumble/docs/evidence/gr-3/tiers.png).

## This session

The artwork was not changed while completing the review package. Flaws found were written down, not fixed.
