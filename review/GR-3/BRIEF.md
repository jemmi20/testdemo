# GR-3 — Reference-Driven Procedural Character Redesign

## Project status

GR-2 and GR-2.1 are approved. GR-3 implementation is already committed but is awaiting owner acceptance.

This is a continuation following a PC migration. Do not restart the implementation.

## Objective

Rebuild Crumb using the supplied chef character turnaround as the artistic authority.

The reference represents the **lowest graphical detail tier**, not the highest.

The existing four-tier graphical upscale system must progressively enhance this same character design while preserving its identity, proportions and silhouette.

## Design requirements

- Oversized rounded head.
- Sculpted brown hair and mustache.
- White chef hat with a defined band and lobed crown.
- Blue clothing.
- White apron with shoulder straps, waist strap and rear bow.
- Yellow gloves with recognizable hand shapes.
- Short legs and brown shoes.
- Rolling pin for character-sheet presentation.

Maintain consistency across front, three-quarter, side and rear views.

## Engineering requirements

- Keep character construction entirely code-based.
- Preserve the existing procedural geometry architecture.
- Use GR-1 geometry inspection capabilities to evaluate the generated artwork beyond screenshots.
- Preserve stable semantic identifiers.
- Preserve the four existing detail tiers.
- Introduce additional reusable geometry functions only where existing functions are insufficient.
- Preserve Morel, environments, gameplay, animation behavior and powered-up functionality.
- Do not introduce external runtime model dependencies or a modeling GUI.

## Continuation instructions

1. Read `docs/LEDGER.md` and `review/GR-3/HANDOFF.md`.
2. Confirm the current checkout and existing GR-3 commits.
3. Verify the existing implementation rather than rebuilding it.
4. Confirm that the 136 reported checks remain reproducible on the new PC.
5. Document known artistic discrepancies and geometry limitations.
6. Do not silently fix deferred animation or articulation issues.

## Complete the review package

Save this brief as `review/GR-3/BRIEF.md`.

Complete:

- `REVIEW.md`
- `REFERENCE-ANALYSIS.md`
- `ARTISTIC-ITERATIONS.md`
- `GEOMETRY-CAPABILITIES.md`
- `verification.json`
- Implementation review patch
- Visual evidence patch
- Inspection evidence patch

Update `gem-rumble/tools/GEOMETRY-INSPECTION.md` to document the new loft capability and Crumb-specific checks.

## Owner acceptance

Provide a concise acceptance checklist covering:

1. Lowest-tier resemblance to the approved reference.
2. Character consistency across all four viewing angles.
3. Progressive graphical enhancement across all four detail tiers.
4. Normal and powered-up appearance.
5. Gameplay and animation regression checks.
6. Preservation of unrelated characters and environments.

Do not move the accepted geometry baseline until the owner approves GR-3.

Update the project ledger with the completed documentation and outstanding limitations.

Stop after delivering the review package. Do not begin GR-4 or GR-5 without authorization.
