# GR-4.1 — Headless Blender Reference Geometry Extraction

## 1. Objective

Establish a reusable, deterministic geometry extraction pipeline that allows an agent to inspect and understand owner-authored Blender models through structured JSON.

The first reference is Crumb's manually modeled left glove.

Source file:

`C:\Users\jemit\Documents\testdemo\reference\crumb gloves.blend`

Use the locally installed Blender 5.0.1 through its headless Python environment.

The Blender model is geometric reference authority, not a runtime game asset.

## 2. Preflight

- Confirm the current repository, branch, commit and working tree.
- Confirm GR-3 owner acceptance and finalized regression baseline.
- Locate the installed Blender executable.
- Verify its actual version using `--version`.
- Confirm the reference file exists.
- Calculate the source file's SHA-256 hash.
- Inspect the existing GR-1 geometry inspector and GR-3 loft implementation.
- Save this brief as `review/GR-4.1/BRIEF.md`.

Do not modify or resave the original Blender file.

## 3. Headless Blender execution

Use Blender's native `bpy` and `bmesh` APIs through background execution.

Example invocation:

```powershell
& $blender --background "C:\Users\jemit\Documents\testdemo\reference\crumb gloves.blend" --python-exit-code 1 --python "path\to\extract_reference.py"
```

Discover the actual executable path rather than assuming the installation directory.

The extraction must run without opening the Blender GUI or requiring manual interaction.

Disable automatic execution of embedded Blender scripts.

## 4. Source scene inspection

Inspect the complete Blender scene before extracting geometry.

Report:

- Mesh objects and object names.
- Object transforms.
- Scene units.
- Mesh dimensions.
- Vertex, edge and polygon counts.
- Polygon types.
- Modifier stack.
- Materials.
- UV layers.
- Vertex groups.
- Shape keys.
- Armatures, if present.
- Connected components.
- Boundary edges.
- Non-manifold edges.
- Degenerate geometry.
- Mesh orientation and winding.

Identify the glove mesh from the actual scene contents.

Do not assume that its object name is descriptive. Do not include cameras or lights as reference geometry.

## 5. Exact geometry extraction

Export the original authored mesh into JSON.

Preserve:

- Vertex positions and stable source indices.
- Edge connectivity.
- Original polygon connectivity.
- Quad, triangle and n-gon topology.
- Vertex and polygon normals.
- Polygon areas.
- Material assignments.
- Boundary loops.
- Object transformation matrices.
- Triangulated comparison representation.

Keep the original polygon topology separate from the triangulated representation.

If modifiers exist, extract the evaluated geometry separately. Never silently substitute evaluated geometry for the original authored mesh.

## 6. Coordinate normalization

Establish a documented coordinate convention suitable for procedural reconstruction.

Determine:

- Wrist-to-fingertip axis.
- Palm width axis.
- Palm thickness axis.
- Thumb direction.
- Wrist attachment center.
- Reference handedness.

Preserve three coordinate representations:

1. Original Blender object-local coordinates.
2. Blender world coordinates.
3. Normalized reference coordinates.

Record all forward and inverse transformation matrices.

Preserve proportions during normalization. Do not independently scale individual axes.

Do not assume that Blender's coordinate convention matches Gem Rumble's.

Distinguish measured orientation from inferred semantic orientation.

## 7. Geometric analysis

Generate measurements that help an agent understand the glove as a constructed shape.

### Overall measurements

- Bounding box.
- Oriented bounding box.
- Surface area.
- Volume, when mathematically valid.
- Width, height and depth.
- Center of geometry.
- Principal axes.
- Topology statistics.

### Semantic regions

Investigate the following regions:

- Cuff.
- Wrist.
- Palm.
- Finger or mitten body.
- Thumb.
- Thumb-to-palm transition.
- Fingertip region.

Identify meaningful landmarks and dimensions for each region.

Semantic assignments may be inferred from geometry, but must be labeled as inferred rather than owner-authored metadata.

Do not fabricate landmarks that cannot be reliably identified.

## 8. Cross-section extraction

This is a primary deliverable.

Extract ordered cross-section contours through the glove along its principal axes.

Include:

- Longitudinal sections.
- Transverse palm sections.
- Wrist sections.
- Cuff sections.
- Thumb sections.
- Additional sections around the thumb-to-palm transition.

For each section record:

- Plane origin.
- Plane normal.
- Ordered contour points.
- Open or closed status.
- Multiple contour components, where present.
- Width and thickness.
- Perimeter.
- Enclosed area, when valid.
- Contour centroid.

Preserve multiple contours where a plane intersects both the palm and thumb.

Do not collapse branched geometry into a single outline.

Produce both exact intersection contours and simplified contours suitable for future procedural loft authoring.

Record simplification error.

## 9. Surface sampling

Generate deterministic, area-weighted surface point clouds.

Target sample counts:

- 512 points — lightweight agent overview.
- 2,048 points — intermediate comparison.
- 8,192 points — detailed reconstruction reference.

Each sample should contain:

- Position.
- Surface normal.
- Source triangle identifier.
- Barycentric coordinates.
- Semantic region, if available.

Use a documented fixed random seed.

Avoid sampling bias caused by uneven polygon density.

## 10. Procedural construction analysis

Inspect the extracted geometry and determine which existing Gem Rumble authoring functions could potentially reproduce it.

Evaluate:

- `loft()`
- `sweep()`
- `turned()`
- Existing primitives.
- Combinations of existing functions.

Pay particular attention to:

- Continuous thumb-to-palm geometry.
- Noncircular cross-sections.
- Cuff lip.
- Wrist taper.
- Rounded fingertip profile.
- Branching surface topology.

Identify limitations in the existing authoring vocabulary.

Do not implement new production geometry functions during this pass.

Do not reconstruct the glove yet.

## 11. Visual inspection evidence

Generate headless Blender evidence from the actual source mesh.

Required views:

- Front.
- Back.
- Left.
- Right.
- Top.
- Bottom.
- Three-quarter.
- Wireframe topology.
- Cross-section visualization.
- Semantic landmark visualization.

Use consistent orthographic framing for the six principal views.

Also generate visualizations of the extracted JSON geometry independently of the original Blender mesh.

The purpose is to verify that the exported representation faithfully describes the source.

## 12. Reusable tooling

Create a reusable research tool under:

`gem-rumble/tools/reference-geometry/`

Suggested structure:

```text
reference-geometry/
    extract_reference.py
    analyze_reference.py
    verify_reference.py
    README.md
    schema/
        geometry-reference.schema.json
```

Adapt the structure if justified.

The extraction tool must accept configurable source paths, mesh selection, output directories and sampling parameters.

Do not hardcode Crumb-specific assumptions into the generic extraction layer.

Keep glove-specific semantic analysis separate.

Prefer Blender's existing Python capabilities before introducing additional dependencies.

## 13. Verification

Provide executable verification covering:

- Source Blender file remains byte-identical.
- Original vertex and polygon counts match the exported data.
- Original topology is preserved.
- All indices resolve correctly.
- Coordinates and normals are finite.
- Coordinate transformations round-trip correctly.
- JSON reconstruction matches source geometry.
- Cross-section points lie on their declared planes and source surfaces within documented tolerances.
- Point-cloud samples lie on the source surface.
- Sampling is deterministic.
- Multiple contour components are preserved.
- Invalid or ambiguous mesh selection produces an explicit error.
- Repeated extraction produces identical canonical geometry data.

Add synthetic fixtures for:

- Simple cube.
- Tapered cylinder.
- Concave mesh.
- Branched mesh.
- Disconnected components.
- Non-manifold geometry.

Do not assume the reference glove is watertight or manifold.

Report source defects without silently repairing them.

## 14. Scope protection

Do not modify:

- Crumb's production geometry.
- Morel.
- `art.js` production authoring functions.
- Gameplay.
- Animation.
- Existing graphical detail tiers.
- Accepted regression baselines.
- Medieval Village.

Run the relevant permanent regression checks to demonstrate that production behavior remains unchanged.

No runtime Blender dependency.

No imported glove asset in the game.

No GUI development.

## 15. Deliverables

Create:

```text
review/GR-4.1/
    BRIEF.md
    REVIEW.md
    verification.json
    SOURCE-ANALYSIS.md
    PROCEDURAL-CAPABILITIES.md
    GR-4.1-review.patch
    GR-4.1-evidence.patch
    GR-4.1-visuals.patch
    inspection/
        source-manifest.json
        scene-inspection.json
        glove-topology.json
        glove-geometry.json
        glove-normalized.json
        glove-landmarks.json
        glove-cross-sections.json
        glove-measurements.json
        glove-surface-512.json
        glove-surface-2048.json
        glove-surface-8192.json
        reconstruction-validation.json
```

Store visual evidence in the established Gem Rumble evidence directory.

Document how to reproduce the extraction using the locally installed Blender executable.

Update `docs/LEDGER.md` with the new research pass and outstanding limitations.

## 16. Acceptance criteria

GR-4.1 succeeds when:

1. The agent can inspect the glove entirely through headless Blender.
2. Exact authored geometry and topology are faithfully represented in JSON.
3. The normalized reference has a documented, reversible coordinate system.
4. Cross-sections and surface samples provide meaningful reconstruction data.
5. The extracted geometry can be independently visualized and numerically verified.
6. The agent identifies the procedural capabilities required to reproduce the glove.
7. The original Blender file and production game remain unchanged.
8. The extraction pipeline is reusable for future reference models.

Stop after delivering the review package.

Do not begin GR-4.2.

Do not commit or push until owner acceptance.
