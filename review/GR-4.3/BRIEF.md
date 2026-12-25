# GR-4.3 — Production Branching Geometry & Glove Integration

## 1. Objective

Promote the approved GR-4.2 Candidate C reconstruction into Gem Rumble's production geometry authoring system.

Replace Crumb's existing mitts with the procedurally reconstructed gloves based on the owner's Blender reference.

Establish continuous branching geometry as a reusable artistic capability while preserving the existing four-tier graphical detail architecture.

This is a controlled production integration pass, not another open-ended reconstruction experiment.

## 2. Preflight and baseline finalization

- Confirm the repository, branch, current commit and working tree.
- Record GR-4.2 owner acceptance: 9/9.
- Record Candidate C as the approved reconstruction.
- Preserve the accepted GR-4.2 research code, reports and visual evidence.
- Rerun the 75 GR-4.2 research checks and 136 permanent game regression checks.
- Update `docs/LEDGER.md`.
- Commit the accepted GR-4.2 baseline separately before beginning GR-4.3.

Stop if unexpected baseline failures occur.

Save this brief as:

`review/GR-4.3/BRIEF.md`

## 3. Approved reference authority

Source:

`reference/crumb gloves.blend`

Approved reconstruction:

GR-4.2 Candidate C, final iteration C4.

Reference measurements at tier 0:

| Measurement | Accepted result |
|---|---:|
| Average surface deviation | 0.19% |
| Maximum sampled deviation | 1.77% |
| Maximum thumb-junction deviation | 1.4% |
| Connected surfaces | 1 |
| Crossing triangle pairs | 0 |
| Triangles | 340 |

Accepted triangle counts per glove:

- Tier 0: 340
- Tier 1: 1,360
- Tier 2: 3,060
- Tier 3: 5,440

Preserve the approved reconstruction as the artistic baseline.

The small higher-tier fold above the thumb is an accepted research limitation. Do not initiate an unrelated redesign to eliminate it.

Do not modify the original Blender source.

## 4. Production branching geometry function

Introduce a reusable production geometry authoring function based on the successful GR-4.2 branching method.

Suggested name:

`branchedLoft()`

The final name and interface should follow existing production conventions.

The function should accept:

- Parent loft outlines.
- Branch attachment region.
- Branch outlines.
- Branch orientation and correspondence information.
- Existing graphical detail tier.
- Relevant color and shading information.

The function must:

- Generate a parent surface.
- Remove the selected attachment patch.
- Construct a continuous branch.
- Stitch unequal boundary-loop resolutions.
- Preserve consistent outward winding.
- Support nonplanar attachment boundaries.
- Generate continuous shading across smooth junctions.
- Preserve intentional sharp features.
- Participate in existing geometry merging and caching.

Do not embed Crumb-specific dimensions or assumptions in the generic function.

Keep glove construction parameters separate from the branching algorithm.

## 5. Production scope

Promote only the capabilities required by the approved glove.

Required:

- One branch on a structured loft parent.
- Unequal attachment and branch contour resolutions.
- Nonplanar attachment boundaries.
- Shared junction topology.
- Four-tier refinement.
- Deterministic geometry generation.

Not required:

- Arbitrary branching networks.
- Branches growing from other branches.
- General-purpose mesh Boolean operations.
- A subdivision modeling system.
- A visual modeling interface.
- Runtime geometry editing.

Preserve the broader experimental implementation and fixtures for future research.

Do not modify the behavior of the existing `loft()`, `sweep()`, `turned()` or other accepted authoring functions.

## 6. Production and research parity

Before integrating the glove into Crumb, compare the new production function against the approved experimental implementation.

Verify across all four tiers:

- Vertex positions.
- Triangle connectivity.
- Surface dimensions.
- Winding.
- Normals.
- Semantic regions.
- Triangle counts.
- Surface deviation.
- Thumb-junction geometry.

Prefer exact parity where practical.

If production geometry differs, quantify and explain the differences.

Do not silently replace the approved reconstruction with a visually similar but geometrically different implementation.

## 7. Glove construction parameters

Create a dedicated procedural glove description using the approved Candidate C parameters.

Retain meaningful controls for:

- Palm width.
- Palm thickness.
- Wrist taper.
- Cuff size.
- Finger body shape.
- Thumb length.
- Thumb direction.
- Thumb rise.
- Thumb attachment location.
- Thumb-junction shape.

The production glove must be generated entirely from code.

No runtime reading of:

- Blender files.
- Reference vertex arrays.
- Extracted point clouds.
- Reference triangulation.
- GR-4.1 inspection JSON.

Research data may be used by offline verification tools.

Demonstrate that the production construction remains independently editable.

## 8. Left and right glove construction

The reference model was identified during GR-4.1 as a right glove.

Generate both right and left orientations from the same canonical procedural description.

Inspect the actual character coordinate system and existing arm transforms before implementing mirroring.

Verify:

- Correct anatomical thumb placement.
- Correct palm direction.
- Correct wrist orientation.
- Symmetric dimensions.
- Correct reflected normals.
- Correct triangle winding after reflection.
- No negative-scale rendering artifacts.
- No accidental double mirroring.

Do not manually maintain two independent sets of glove construction parameters.

Use a deterministic reflection or equivalent construction transformation.

## 9. Arm geometry separation

Crumb currently shares one arm geometry between both arm instances.

The new gloves require distinct handed geometry.

Introduce the smallest necessary change to support left and right Crumb arm meshes.

Preserve:

- Existing shoulder pivots.
- Existing arm pivots.
- Existing animation hierarchy.
- Existing sleeve geometry.
- Existing arm lengths.
- Existing gameplay transforms.

Morel must continue using its existing arm geometry arrangement.

Investigate whether mirrored geometry can share underlying construction data without compromising correct rendering or inspection.

Do not duplicate unrelated geometry unnecessarily.

## 10. Wrist and sleeve attachment

Use the GR-1 geometry inspector to align the new gloves with Crumb's existing arms.

Measure:

- Wrist attachment center.
- Wrist attachment orientation.
- Sleeve opening dimensions.
- Cuff dimensions.
- Sleeve-to-cuff overlap.
- Surface gaps.
- Penetration depth.
- Visible exposed seams.

The gloves should appear naturally attached to the sleeves.

Avoid:

- Floating gloves.
- Visible holes between sleeves and cuffs.
- Excessive cuff penetration.
- Unnatural wrist offsets.
- Changes to arm length or shoulder position.

Use uniform scaling where possible to preserve the approved glove proportions.

Any additional proportional adjustment must be documented and visually justified.

## 11. Character appearance

Replace the existing production mitts in Crumb's normal and powered forms.

Preserve the accepted GR-3 character design:

- Head and facial features.
- Hair.
- Chef hat.
- Uniform.
- Apron.
- Shoes.
- Body proportions.
- Powered armor.
- Existing color identity.

Use the established glove color palette.

The glove should remain consistent with Crumb's chibi chef appearance.

Do not redesign other character features.

## 12. Graphical detail integration

Integrate the glove with the existing four-tier system.

Tier 0 remains the canonical low-poly construction.

Tiers 1–3 must progressively refine the same authored geometry.

Verify:

- Consistent proportions across tiers.
- Preserved cuff shape.
- Stable wrist attachment.
- Stable thumb placement.
- No branch separation.
- No cracks.
- No unintended holes.
- No inverted triangles.
- No tier-dependent handedness changes.
- No unexpected changes to unrelated geometry.

Preserve existing graphical detail controls and cache behavior.

Do not create a separate glove-specific graphical detail system.

## 13. Geometry inspection integration

Extend the existing GR-1 inspector only where necessary to understand the new branching geometry.

Provide stable semantic identification for:

- Left glove.
- Right glove.
- Cuff.
- Wrist.
- Palm.
- Finger body.
- Thumb.
- Thumb junction.

The inspector must correctly resolve actual generated geometry after merging.

Verify that left and right glove queries do not accidentally return the same transformed surface.

Preserve existing semantic IDs wherever possible.

Document intentional ID changes and update only affected regression expectations.

## 14. Topology validation

Validate the actual production-generated gloves across all four detail tiers.

Required:

- One connected glove surface.
- Closed topology.
- Consistent outward winding.
- No degenerate triangles.
- No non-manifold edges.
- No duplicate internal junction faces.
- No detected self-intersections.
- Finite coordinates and normals.
- Deterministic generation.

Validate both handed orientations.

Validate geometry before and after production transformations and merging where applicable.

Distinguish render-vertex duplication for shading from actual topological disconnection.

Do not report the entire merged arm as a single watertight surface if the sleeve and glove remain separate components.

## 15. Parameter validation

GR-4.2 established that extreme edits can produce higher-tier self-intersections even when tier 0 remains valid.

Address this before production acceptance.

Validate authored branching configurations across every supported detail tier.

Retain executable checks for:

- Reversed winding.
- Duplicate points.
- Degenerate outlines.
- Invalid attachment regions.
- Invalid contour correspondence.
- Nonfinite coordinates.
- Branch-parent intersections.
- Higher-tier self-intersections.

Expensive geometric validation may remain in offline authoring and verification tools.

Do not introduce unnecessary per-frame validation.

Demonstrate that invalid authored configurations cannot silently pass the production acceptance workflow.

Test representative combined parameter changes in addition to the previously tested independent variations.

Document supported parameter ranges.

## 16. Animation compatibility

Use actual game animation sampling rather than manually approximated poses.

Inspect the new gloves during:

- Idle.
- Running.
- Jumping.
- Punching.
- Kicking.
- Special attacks.
- Knockdown.
- Object carrying.
- Object throwing.
- Powered attacks.

Sample relevant animation sequences at 60 Hz using the established inspection workflow.

Measure:

- Glove-to-head intersections.
- Glove-to-torso intersections.
- Glove-to-leg intersections.
- Glove-to-ground intersections.
- Glove-to-glove intersections.
- Glove-to-carried-object intersections.
- Sleeve attachment stability.

Compare against the accepted GR-3 baseline.

Separate pre-existing articulation defects from regressions introduced by the new gloves.

Do not modify animation curves, joint behavior, attack timing, hitboxes or gameplay logic to conceal geometry problems.

Broader articulation corrections remain GR-5 work.

## 17. Grip and rolling pin compatibility

Inspect the character sheet's rolling pin and hand presentation.

Determine whether the new glove can convincingly hold the existing rolling pin.

Measure:

- Grip axis.
- Palm-to-handle alignment.
- Thumb-to-handle relationship.
- Handle penetration.
- Visible gaps.
- Left and right orientation.

Preserve the existing distinction between sheet-only presentation and production gameplay assets.

Do not introduce the rolling pin as a new gameplay weapon.

Do not implement articulated fingers or a dynamic gripping system.

If a convincing grip requires new articulation capabilities, document the limitation for GR-5.

## 18. Geometry and performance budget

Measure the actual production cost rather than relying on GR-4.2 estimates.

Compare the accepted baseline against GR-4.3 for:

- Triangles per glove.
- Triangles per arm.
- Total Crumb triangles.
- Normal and powered forms.
- All four detail tiers.
- Geometry cache entries.
- Geometry memory.
- Draw calls.
- Cold geometry generation time.
- Warm cached generation time.
- Frame processing time.
- Actual rendered frame time where measurable.

Use matched scenes, camera positions, fighter counts, graphical tiers and test conditions.

Run repeated measurements and report median and upper-percentile timings.

Include representative gameplay scenes with multiple fighters.

GR-4.2 estimated approximately 20% additional Crumb triangles at tier 0 and 33% at tier 3.

These are provisional estimates, not an unlimited geometry budget.

Target zero additional draw calls.

If actual costs materially exceed the research estimates or introduce meaningful frame-time regressions, investigate before requesting acceptance.

Do not silently simplify the approved glove to meet a budget.

## 19. Regression protection

Run all applicable permanent regression suites.

Some existing tests intentionally require shared Crumb arm geometry. Update these narrowly to reflect the approved handed-arm construction.

Do not weaken unrelated assertions.

Verify:

- Morel geometry remains unchanged.
- Morel arm sharing remains unchanged.
- Crumb's unrelated geometry remains unchanged.
- Existing authoring functions remain unchanged.
- Existing gameplay remains unchanged.
- Animation transforms remain unchanged.
- Existing graphical tier controls remain unchanged.
- Geometry caching remains deterministic.
- Medieval Village remains unchanged.

Use matched visual and numerical comparisons against the accepted baseline.

Add failing-first tests or planted defects covering:

- Incorrect glove handedness.
- Reversed mirrored winding.
- Floating wrist attachment.
- Broken branch junction.
- Higher-tier self-intersection.
- Incorrect geometry cache reuse between left and right arms.

Demonstrate that the verification suite detects these defects.

## 20. Visual evidence

Produce actual game-rendered evidence.

Required:

- Old and new Crumb comparison.
- Front, back, side and three-quarter views.
- Both gloves individually.
- Enlarged wrist and cuff attachments.
- Enlarged thumb junction.
- Wireframe views.
- All four graphical detail tiers.
- Normal and powered forms.
- Representative animation poses.
- Rolling pin presentation.
- Actual gameplay camera scale.
- Multi-fighter gameplay scene.

Use consistent framing and lighting for baseline comparisons.

Ensure no character features are cropped.

Do not use generated or retouched images as evidence.

## 21. Artistic iteration record

Record every meaningful integration adjustment.

Include:

- Initial attachment.
- Orientation corrections.
- Scaling decisions.
- Cuff adjustments.
- Grip adjustments, if necessary.
- Discovered intersections.
- Geometry cost changes.
- Accepted and rejected alternatives.

Distinguish changes to the glove's intrinsic shape from placement and orientation changes.

Preserve the approved Candidate C shape wherever possible.

## 22. Scope protection

Do not implement:

- New character designs.
- New gameplay mechanics.
- Animation redesign.
- Articulated fingers.
- Skeletal deformation.
- General-purpose branching networks.
- New graphical upscale architecture.
- Runtime Blender dependencies.
- Runtime reference mesh imports.
- Modeling GUI.
- GR-5 articulation work.
- GR-6 independent character creation.

The goal is to establish a reusable production capability through one successful integration.

## 23. Deliverables

Create:

```text
review/GR-4.3/
    BRIEF.md
    REVIEW.md
    verification.json
    PRODUCTION-BRANCHING.md
    GLOVE-INTEGRATION.md
    ARTISTIC-ITERATIONS.md
    PERFORMANCE.md
    REGRESSION-REPORT.md
    LIMITATIONS.md
    GR-4.3-review.patch
    GR-4.3-evidence.patch
    GR-4.3-visuals.patch
    inspection/
        production-parity.json
        glove-parameters.json
        handedness-validation.json
        wrist-attachment.json
        topology-validation.json
        parameter-validation.json
        detail-tier-comparison.json
        animation-intersections.json
        grip-analysis.json
        geometry-budget.json
        cache-analysis.json
        performance.json
        regression-results.json
        fault-injection.json
```

Store visual evidence in the established Gem Rumble evidence directory.

Document reproducible verification commands.

Update `docs/LEDGER.md` with implementation decisions, results and remaining limitations.

## 24. Acceptance criteria

GR-4.3 succeeds when:

1. Continuous branching geometry is available as a reusable production authoring function.
2. Production reconstruction matches the approved Candidate C.
3. Crumb has correctly oriented left and right gloves.
4. Both gloves attach naturally to the existing sleeves.
5. All four graphical detail tiers remain functional.
6. Both glove orientations pass topology validation across every tier.
7. Invalid branching configurations are detected by the authoring verification workflow.
8. Normal and powered appearances are visually accepted.
9. Existing animations and gameplay remain unchanged, with introduced intersections identified.
10. Geometry costs and actual performance are measured and acceptable.
11. Unrelated geometry and permanent regressions remain protected.
12. The new capability requires no imported reference mesh or runtime Blender dependency.

Report ENGINE PASS, PARTIAL or FAIL according to the actual evidence.

Stop after delivering the review package.

Do not begin GR-5.

Do not commit or push GR-4.3 until owner acceptance.
