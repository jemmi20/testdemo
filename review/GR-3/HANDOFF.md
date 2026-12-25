# GR-3 handoff: Crumb's redesign

On `main` since 25 December 2026, at the owner's request. Starting point: commit `70c504b`.

The checks need Node 22 or later and Chrome. `GR-3-wip.patch` is a backup of the first GR-3 commit against `70c504b`. It is not needed when working from `main`, and it lacks the later fix to the checks.

## Done

- Crumb is rebuilt from the reference on all four tiers: head, mustache, hat, apron with straps and rear bow, arms, hands, legs and shoes. His powered-up armour is unchanged.
- One new shape function, `loft` in `art.js`, for surfaces whose outline changes along their length.
- The rolling pin and the open left hand appear only on the character sheet. The game never builds them.
- Pictures: `gem-rumble/docs/evidence/gr-3/`. Measurements: `review/GR-3/inspection/`. New sheet: `docs/crumb-sheet.png`.

| Triangles, normal form | Tier 0 | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|---|
| Before | 972 | 5,344 | 9,220 | 15,792 |
| After | 2,096 | 7,748 | 13,712 | 20,776 |

## Check results

All 136 checks passed on the final artwork in one run. The results are in `verification.json`. They compare with `ec57f1c`, the accepted GR-2.1 artwork.

- The first full run had one failure, a flaw in the check itself. It read the hair colour `#6e422b` as an infinite number. Colours are now compared as text.
- Four planted mistakes were each caught: a shifted mustache tip, a tapered waist strap, a floating hat crown and a renamed pocket.
- `refinement-checks.mjs` belongs to GR-2 and is expected to fail for the new Crumb.

## Left to do

1. Write `REVIEW.md`, `REFERENCE-ANALYSIS.md`, `ARTISTIC-ITERATIONS.md` and `GEOMETRY-CAPABILITIES.md`, and split the patch into the three the brief asks for.
2. Describe the new check parts `loft` and `crumb` in `gem-rumble/tools/GEOMETRY-INSPECTION.md`.
3. Once the owner approves, move `BASELINE` in `geometry-checks.mjs` to the GR-3 commit and empty `CHANGED` and `PAGE`.

To redo the evidence:

```
node gem-rumble/tools/redesign-evidence.mjs reports review/GR-3/inspection
node gem-rumble/tools/redesign-evidence.mjs pictures gem-rumble/docs/evidence/gr-3
```

## Known differences and flaws

- The hat's lobes are simpler and flatter on top than the reference. Its band is about 7% wider.
- The game's light is warmer than the reference's.
- The apron does not bend, so legs cut into it in most moves. On tier 0 they also touch behind it while he stands.
- His arms brush his legs in runs, kicks and some punches, and still pass through his head in the carry, special and (left arm) finisher poses.
- On the sheet, the rolling pin sinks 0.02 into the apron.
- A carried crate cuts into the hat.

## Findings worth keeping

- Cylinder shapes are cached by taper rounded to two decimals. A 0.3% taper on Crumb's waist strap changed Morel's trousers and the barrels. The strap is now exactly straight. New cylinders can cause this again; the `baseline` check catches it.
- Chrome stalls on single messages of about 2 MB, so the evidence tool sends pictures in slices.
