# GR-3 handoff: Crumb's redesign, work in progress

Paused on 25 December 2026 to move to another computer. Not accepted yet, so it lives on the branch `gr-3-crumb`, not on `main`. Starting point: commit `70c504b`.

## Continue on the other computer

```
git clone https://github.com/jemmi20/testdemo.git
cd testdemo
git checkout gr-3-crumb
```

The branch holds everything, including the reference picture. The checks need Node 22 or later and Chrome.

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

| Parts | Result |
|---|---|
| `ids` `shared` `baseline` `attached` `loft` `crumb` | 56 of 56 passed on the final artwork |
| `measure` `known` `repeat` `untouched` | 53 of 53 passed on the final artwork |
| `sheet` | 10 of 10 passed on the final artwork |
| `poses` | 4 of 5. The list of known contacts was then corrected, but **not rerun** |
| `draw` `play` | Passed before the last small fix to the waist strap. **Rerun** |
| `real` `speed` | **Not run** on the new Crumb |

`refinement-checks.mjs` belongs to GR-2 and is expected to fail for the new Crumb.

## Left to do

1. Run `node gem-rumble/tools/geometry-checks.mjs`. All parts should pass.
2. Plant a few mistakes in a throwaway copy to prove the new checks catch them.
3. Write `REVIEW.md`, `REFERENCE-ANALYSIS.md`, `ARTISTIC-ITERATIONS.md`, `GEOMETRY-CAPABILITIES.md` and `verification.json`, and split this patch into the three the brief asks for.
4. Describe the new parts `loft` and `crumb` in `gem-rumble/tools/GEOMETRY-INSPECTION.md`.
5. Owner acceptance. Until then: nothing goes to `main`, and `BASELINE` stays at `ec57f1c`.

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
