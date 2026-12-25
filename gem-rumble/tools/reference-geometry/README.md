# Reference geometry tools

For coding agents. These tools read a model the owner made in Blender and describe it as JSON: exact points and polygons, measurements, cross-sections and surface samples. Blender runs without opening its window. The game uses none of this.

Tested with Blender 5.0.1. Nothing else needs installing.

## Run it

From the project's main folder, in PowerShell:

```powershell
$blender = "C:\Program Files\Blender Foundation\Blender 5.0\blender.exe"   # check yours with: & $blender --version
$tools = "gem-rumble\tools\reference-geometry"
$safe = "--background", "--factory-startup", "--disable-autoexec", "--python-exit-code", "1"
$source = "reference\crumb gloves.blend"
$out = "review\GR-4.1\inspection"

& $blender $safe --python "$tools\extract_reference.py" -- --source $source --out $out --name glove
& $blender $safe --python "$tools\analyze_reference.py" -- --in $out --name glove --profile glove
& $blender $safe --python "$tools\verify_reference.py"  -- --source $source --in $out --name glove --profile glove
& $blender $safe --python "$tools\render_reference.py"  -- --source $source --in $out --name glove --profile glove --out gem-rumble\docs\evidence\gr-4.1
```

Extracting and analysing take a few seconds, pictures about 17 seconds, and the full checks about 35 seconds.

- `--factory-startup` keeps your own add-ons out of the run.
- `--disable-autoexec` blocks scripts stored inside the `.blend` file.
- The `.blend` file is only read. Its SHA-256 is compared before and after.

## Files

| File | What it does |
|---|---|
| `extract_reference.py` | Reads the scene and one mesh, exactly as authored. Knows nothing about gloves |
| `analyze_reference.py` | Adds normalized coordinates, measurements, sections and samples. Reads only the JSON |
| `profiles/generic.py` | Default profile for any mesh: axes from its shape, no named parts |
| `profiles/glove.py` | Everything that is specific to Crumb's glove |
| `render_reference.py` | Draws the source, and separately the JSON in an empty scene |
| `verify_reference.py` | Checks the JSON against the source, and the tools on shapes with known answers |
| `refmath.py` | The shared maths, in plain Python |
| `schema/` | One JSON Schema for every output file |

## Options

| Option | Use |
|---|---|
| `--source`, `--out`, `--in`, `--name` | Where to read and write, and the first part of file names |
| `--mesh "Name"` | Which object to read. Required when a file has more than one mesh |
| `--profile` | `generic` or `glove` |
| `--samples 512,2048,8192` | Sizes of the surface point clouds |
| `--seed` | Random seed, 41041 by default |
| `--sections 8` | Cuts along each axis, for the generic profile |
| `--parts` | Run only some checks, such as `json,fixtures` |
| `--report FILE`, `--validation FILE` | Save the check results, or the measured differences |

An unclear choice of mesh stops with exit code 2 and a list of the meshes. Nothing is guessed.

## What to read first

| Question | File |
|---|---|
| What is in the Blender file? | `scene-inspection.json` |
| How big is each part? | `<name>-measurements.json` |
| What outline does it have here? | `<name>-cross-sections.json`. Use `simplified` for a loft, `exact` for checking |
| Where is the thumb tip, the wrist, and so on? | `<name>-landmarks.json` |
| Which way is up? | `<name>-normalized.json`, under `convention` |
| Exact points and polygons? | `<name>-geometry.json` and `<name>-topology.json` |
| A quick idea of the whole surface? | `<name>-surface-512.json` |

`polygons` is the authored shape. `triangles` is only Blender's own way of splitting it, used for calculating. If the mesh has modifiers, the modified shape goes to a separate `<name>-evaluated.json`.

"Measured" values come straight from the shape. "Inferred" means the agent decided what a part is.

## Add another model

1. Extract it, then analyse it with the generic profile.
2. If its parts need names, copy `profiles/glove.py` and change it. A profile has five functions: `frame`, `regions`, `landmarks`, `sections` and `measurements`. It can also have a `VIEWS` table with picture captions.
3. Run `verify_reference.py` with that profile.

## Rebuild a model in code

[reconstruction/](reconstruction/README.md) holds the GR-4.2 research that rebuilds the glove and compares it with these files.

## Limits

- One mesh object at a time.
- Bones, shape keys and textures are listed, not exported. Vertex weights are exported.
- Bent polygons are measured on Blender's triangles. Another program may split them differently.
- Self-crossing surfaces are found only between triangles that share no corner.
- Sections of a surface with edges shared by three or more polygons stay complete, but how they are divided into contours is arbitrary.
