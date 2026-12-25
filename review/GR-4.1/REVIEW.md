# GR-4.1 review: reading a Blender model as data

The tools read your glove without opening Blender's window and describe it exactly in JSON. Your `.blend` file and the game are unchanged.

## Questions, both answered by the owner on 25 December 2026

- **Hand:** the glove is for both hands, mirrored for the other one. That is GR-4.3 work.
- **GR-3:** accepted, and the baseline has moved.

As asked:

1. **Left or right?** The brief calls this Crumb's left glove, but the shape is a **right** hand. In the picture below, "Bottom: palm side" shows the palm with fingers up and the thumb on the right. I did not mirror it. Which hand should it be?
2. **GR-3 is not accepted yet.** The brief asked me to confirm it, but its review still shows 0 of 6 and the baseline is still `ec57f1c`. This work does not depend on it, so I went ahead and left the baseline alone.

![The glove from eight directions](../../gem-rumble/docs/evidence/gr-4.1/source-views.png)

## Owner acceptance: 8 of 8

Accepted by the owner on 25 December 2026, in the GR-4.2 brief.

- [x] 1. **Headless.** The glove can be inspected fully without opening Blender's window.
- [x] 2. **Exact.** The JSON holds the same points, edges and polygons as your model.
- [x] 3. **Coordinates.** The normalized axes are documented and can be reversed. See [SOURCE-ANALYSIS.md](SOURCE-ANALYSIS.md#coordinates).
- [x] 4. **Useful data.** The cross-sections and surface samples are enough to rebuild from.
- [x] 5. **Verified.** The JSON was drawn and measured separately from the model, and matches.
- [x] 6. **Capabilities.** [PROCEDURAL-CAPABILITIES.md](PROCEDURAL-CAPABILITIES.md) says what the game can and cannot build today.
- [x] 7. **Nothing else changed.** The `.blend` file and the game are as before.
- [x] 8. **Reusable.** The tools work on other models.

## What I found

- **The model is clean.** One closed surface: 174 points, 341 edges, 169 polygons, and no open or broken edges. 136 polygons are slightly bent, which is normal for hand modelling.
- **The cuff is closed** by a flat face, so it has no opening or thickness to measure.
- **The game can nearly build it.** `loft()` can make the hand and thumb as two overlapping shapes. It cannot join them into one smooth surface.
- **Crumb's two arms share one mesh.** A glove with its thumb on one side needs a left and a right version.
- **Your file was saved in Edit Mode.** That is harmless. The tool handles it in memory.

## Checks

| Checks | Result |
|---|---|
| Reference tools, on your glove and ten test shapes | 85 pass, 0 fail |
| Gem Rumble's own checks | 136 pass, 0 fail, the same total as before |

- **Same model:** every coordinate equals Blender's stored number. The model rebuilt from normalized JSON is at most 0.0000002 Blender units off.
- **Same picture:** the source and the JSON shape, drawn separately from eight directions, had no differing pixels.
- **Independent cuts:** Blender's own cutting tool gave the same lengths and number of outlines on all 57 planes.
- **Repeatable:** two fresh runs wrote identical files.
- **The checks can fail:** eight planted mistakes were all noticed, such as one point moved by a millionth.
- **Test shapes:** cube, tapered cylinder, L-shape, fork, tunnel, separate pieces, non-manifold, open tube, mirrored, and one with a modifier.

Full results are in [verification.json](verification.json). To repeat them, follow the [tool guide](../../gem-rumble/tools/reference-geometry/README.md).

## Limits

- **Names are my reading.** Palm, wrist, thumb and the rest are inferred from the shape and marked that way. Region borders are uneven, because each polygon belongs to one region.
- **Only one real model has been tried.** The other shapes are small tests.
- **The glove profile fits this glove only.** It names the seven points at the base of the thumb. If you remodel it, the tool stops and asks for new ones.
- **Self-crossings** are not tested between triangles that share a corner.
- **Tested only** with Blender 5.0.1 on this PC.
- **Not run:** Gem Rumble's speed measurements, because no game code changed, and Medieval Village's checks, because nothing there changed.

## Files

| Where | What |
|---|---|
| `gem-rumble/tools/reference-geometry/` | The tools, guide and schema |
| [inspection/](inspection/) | The twelve JSON files |
| `gem-rumble/docs/evidence/gr-4.1/` | Seven pictures |
| `GR-4.1-review.patch` | Tools, guide and schema |
| `GR-4.1-evidence.patch` | The JSON files |
| `GR-4.1-visuals.patch` | The pictures |

The patches apply to commit `05bc799`. They do not contain your `.blend` file, which was committed together with this work. Blender's backup files are left out.

I have not started GR-4.2.
