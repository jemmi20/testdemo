# GR-4.2 — Procedural Reconstruction & Branching Surface Research

## 1. Objective

Reconstruct the owner-authored Crumb glove using procedural geometry informed by the GR-4.1 extraction pipeline.

Investigate whether the existing geometry vocabulary is sufficient and whether continuous branching surfaces provide a meaningful improvement.

The Blender mesh is the geometric authority.

The final reconstruction must be parameterized, editable through code and compatible with Gem Rumble's existing four-tier graphical detail system.

Do not integrate the reconstructed glove into Crumb during this pass.

## 2. Preflight and baseline finalization

Before beginning research:

- Record GR-3 owner acceptance: 6/6.
- Record GR-4.1 owner acceptance: 8/8.
- Finalize the GR-3 regression baseline.
- Clear GR-3 expected-change declarations.
- Preserve the GR-4.1 extraction tools and evidence.
- Include `reference/crumb gloves.blend` in version control, excluding Blender backup files.
- Rerun the relevant verification suites.
- Update `docs/LEDGER.md`.
- Commit the accepted baseline finalization separately from GR-4.2.

Stop and report any unexpected baseline failures.

Save this brief as `review/GR-4.2/BRIEF.md`.

## 3. Reference authority

Source:

`C:\Users\jemit\Documents\testdemo\reference\crumb gloves.blend`

Use Blender 5.0.1 in headless mode when source inspection is necessary.

Consume the GR-4.1 reference data:

- Exact source topology.
- Normalized geometry.
- Semantic landmarks.
- Cross-section contours.
- Surface measurements.
- Surface point clouds.
- Source triangulation.
- Coordinate transformation matrices.

Verify the source hash before proceeding.

Preserve the source orientation. Handedness correction and mirrored character integration are deferred to GR-4.3.

Do not modify the original Blender file.

## 4. Experimental environment

Create an isolated reconstruction research environment under:

`gem-rumble/tools/reference-geometry/reconstruction/`

Reuse existing geometry authoring and inspection capabilities wherever possible.

The research environment must support:

- Generating each reconstruction candidate.
- Selecting graphical detail tiers 0–3.
- Numerical comparison against the reference.
- Orthographic and three-quarter visual evidence.
- Wireframe inspection.
- Cross-section comparisons.
- Surface deviation visualization.

A lightweight browser-based research viewer is acceptable.

Do not build a modeling GUI or modify the production game interface.

## 5. Reference comparison methodology

Establish a common comparison harness before constructing candidates.

All candidates must use the same:

- Normalized coordinate system.
- Reference scale.
- Surface comparison methodology.
- Camera framing.
- Lighting.
- Sampling resolution.
- Measurement tolerances.

Do not independently stretch axes or automatically align candidates in a way that conceals construction errors.

Measure both reference-to-candidate and candidate-to-reference surface distances.

Report:

- Mean absolute surface deviation.
- Root mean square deviation.
- Median deviation.
- 95th and 99th percentile deviation.
- Maximum sampled deviation.
- Symmetric sampled Hausdorff approximation.
- Surface area difference.
- Volume difference, where valid.
- Landmark displacement.
- Cross-section contour deviation.
- Silhouette intersection-over-union.
- Triangle and vertex counts.

Distinguish sampled measurements from mathematically certified bounds.

Report errors separately for:

- Cuff.
- Wrist.
- Palm.
- Finger body.
- Fingertip.
- Thumb.
- Thumb-to-palm transition.

Do not rely exclusively on whole-model averages that could conceal localized defects.

## 6. Candidate A — Overlapping lofts

Construct the glove using existing procedural capabilities only.

Use separate lofts for:

- Main glove body.
- Thumb.

Include the cuff lip, wrist taper, palm curvature and fingertip profile.

Investigate:

- Thumb placement.
- Thumb root penetration.
- Visible intersection seams.
- Internal overlapping surfaces.
- Normal discontinuities.
- Appearance across all four detail tiers.

The reference's transverse contours include the thumb bulge. Do not blindly reuse these as the main body outlines.

Derive suitable palm-only contours and document the reconstruction decisions.

Candidate A establishes the baseline achievable without expanding the geometry vocabulary.

## 7. Candidate B — Single complex loft

Attempt a continuous glove reconstruction using one loft with complex, noncircular outlines.

Investigate:

- Deeply concave contours.
- Thumb bulge representation.
- Contour correspondence.
- Outline twisting.
- Fingertip curvature.
- Loss of the gap between the thumb and palm.
- End-cap behavior.
- Higher-tier smoothing.

Test several reasonable outline resolutions, including 12 and 24 points where appropriate.

Determine whether increased contour resolution materially improves the reconstruction or merely increases complexity.

Do not conceal topology limitations through overlapping geometry.

If the existing loft cannot faithfully reproduce the reference, document the failure rather than forcing a misleading result.

## 8. Candidate C — Continuous branched surface

Investigate a reusable procedural construction method capable of generating a continuous surface with a branch.

The reference glove provides a concrete example:

- Main palm surface.
- Seven-edge thumb attachment loop.
- Nonplanar attachment boundary.
- Thumb cross-sections with different point counts from the palm.

The research implementation should support:

- Selecting an attachment region on a parent surface.
- Removing the corresponding parent surface patch.
- Constructing a branch from its boundary.
- Connecting the parent and branch through shared topology.
- Supporting unequal boundary and branch contour resolutions.
- Maintaining consistent winding.
- Preserving intentional sharp features.
- Generating continuous shading across the junction.

The exact implementation strategy is open.

Possible approaches include:

- Explicit boundary-loop bridging.
- Local topology transitions.
- Generalized branched lofts.
- Control-cage construction with subdivision.

Evaluate alternatives before selecting a method.

Do not assume that a generalized branched loft is necessarily the best solution.

## 9. Parameterized authoring requirements

Candidate C must not simply reproduce the Blender vertex and face arrays.

The reconstruction should be described through meaningful construction parameters, such as:

- Main body cross-sections.
- Cuff dimensions.
- Wrist taper.
- Palm curvature.
- Finger body dimensions.
- Branch attachment location.
- Branch direction.
- Thumb length.
- Thumb contour dimensions.
- Junction shape.

The extracted JSON may inform these parameters.

It must not become a disguised runtime mesh import.

Demonstrate independent parameter changes to at least:

1. Thumb length.
2. Thumb direction.
3. Palm width.
4. Wrist taper.
5. Cuff size.

Show that these edits produce coherent geometry without manually rewriting the entire mesh.

## 10. Graphical detail compatibility

Generate each viable candidate across tiers 0–3.

Tier 0 is the primary artistic construction baseline.

Higher tiers should refine the same authored shape rather than independently redesign it.

Verify:

- Consistent proportions.
- Stable attachment positions.
- Preserved semantic regions.
- Consistent handedness.
- Progressive surface refinement.
- Preserved cuff features.
- No branch separation during refinement.
- No cracks or unintended holes.

Measure surface deviation separately for every tier.

Do not assume that smoothing necessarily improves agreement with the faceted Blender reference.

Distinguish geometric fidelity from artistic smoothness.

Do not replace the existing graphical upscale architecture.

## 11. Topology and geometry validation

For Candidate C, verify:

- One connected surface.
- Closed topology for this capped glove.
- Consistent outward winding.
- No degenerate triangles.
- No non-manifold edges.
- No duplicate internal junction faces.
- No cracks at the branch attachment.
- No detected self-intersections.
- Valid finite coordinates and normals.
- Deterministic output.

Inspect the thumb junction independently from the rest of the glove.

Where possible, test self-intersections beyond the limitations identified in GR-4.1, including adjacent triangles that intersect outside their legitimately shared boundary.

Document any remaining verifier limitations.

## 12. Generalization fixtures

Do not establish reusability using the glove alone.

Test the selected branching approach on small synthetic examples:

- Straight parent with perpendicular branch.
- Angled branch.
- Tapered branch.
- Nonplanar attachment boundary.
- Unequal contour point counts.
- Two separated branches on one parent.

Include invalid inputs:

- Reversed boundary winding.
- Duplicate boundary points.
- Degenerate attachment loops.
- Overlapping attachment regions.
- Invalid contour correspondence.

Invalid configurations must fail explicitly rather than silently producing corrupted geometry.

Multiple branches are a research fixture, not a requirement to implement arbitrary branching networks.

## 13. Candidate comparison

Produce a consolidated comparison for A, B and C.

Include:

- Numerical reference fidelity.
- Thumb-junction fidelity.
- Topological correctness.
- Visual appearance.
- Parameter editability.
- Detail-tier compatibility.
- Triangle budgets.
- Generation time.
- Implementation complexity.
- Generalization potential.

Compare all candidates fairly.

Candidate C is not automatically the winner because it is more sophisticated.

Recommend the simplest method that satisfies the artistic and geometric requirements.

If Candidate C provides a meaningful improvement, identify the smallest reusable capability suitable for eventual production integration.

## 14. Visual evidence

Produce matched reference and candidate images:

- Front.
- Back.
- Left.
- Right.
- Top.
- Bottom.
- Three-quarter.
- Wireframe.

Additionally provide:

- Enlarged thumb-junction comparisons.
- Cross-section overlays.
- Silhouette overlays.
- Surface deviation heatmaps with a common numerical scale.
- All four graphical detail tiers.
- Parameter variation examples.
- Rejected construction examples where informative.

Render the actual generated geometry.

Do not use image generation or manually retouched screenshots as verification evidence.

## 15. Artistic iteration record

Document each meaningful reconstruction attempt.

For each iteration record:

- Construction method.
- Parameter changes.
- Intended improvement.
- Numerical results.
- Visual results.
- Introduced defects.
- Whether the iteration was retained or rejected.

The objective is to establish whether numerical geometry reference data improves the agent's procedural modeling decisions.

Do not invent historical iterations.

## 16. Scope protection

Do not modify:

- Crumb's production geometry.
- Morel.
- Production `art.js`.
- Gameplay.
- Animation.
- Character articulation.
- Production graphical detail behavior.
- Environments.
- Medieval Village.

Experimental geometry functions must remain isolated.

No runtime Blender dependency.

No imported glove mesh in the game.

No new gameplay mechanics.

No GR-4.3 integration.

Run permanent regression checks against the finalized accepted baseline.

## 17. Deliverables

Create:

```text
review/GR-4.2/
    BRIEF.md
    REVIEW.md
    verification.json
    RECONSTRUCTION-METHODOLOGY.md
    CANDIDATE-COMPARISON.md
    BRANCHING-GEOMETRY.md
    ARTISTIC-ITERATIONS.md
    LIMITATIONS.md
    GR-4.2-review.patch
    GR-4.2-evidence.patch
    GR-4.2-visuals.patch
    inspection/
        reference-validation.json
        candidate-a.json
        candidate-b.json
        candidate-c.json
        surface-deviation.json
        regional-deviation.json
        silhouette-comparison.json
        cross-section-comparison.json
        topology-validation.json
        detail-tier-comparison.json
        parameter-variation.json
        fixture-results.json
        geometry-budget.json
        performance.json
```

Store visual evidence under the established Gem Rumble evidence directory.

Include executable reconstruction and verification commands.

Include the actual reports and results in the evidence patch.

Update `docs/LEDGER.md`.

## 18. Acceptance criteria

GR-4.2 succeeds when:

1. All three construction approaches have been investigated fairly.
2. The reconstructed geometry is quantitatively compared against the Blender reference.
3. The thumb-to-palm transition is independently evaluated.
4. The selected reconstruction is genuinely parameterized.
5. All viable candidates are evaluated across four detail tiers.
6. Continuous branching geometry is either demonstrated or its limitations are established with evidence.
7. Reusability is evaluated through independent fixtures.
8. The original Blender source and production game remain unchanged.
9. A justified recommendation is provided for GR-4.3.

A negative research result is acceptable if it is reproducible and properly documented.

Stop after delivering the review package.

Do not begin GR-4.3.

Do not commit or push GR-4.2 until owner acceptance.
