# Glove reconstruction research

For coding agents. This folder rebuilds Crumb's glove in code in three ways and measures each against the owner's Blender model. **The game loads none of it.** Results are in [review/GR-4.2](../../../../review/GR-4.2/REVIEW.md).

## Run it

From the project's main folder. Needs Node 22 or later. Pictures also need Chrome.

```powershell
$glove = "gem-rumble\tools\reference-geometry\reconstruction"

node $glove\reconstruct.mjs check                                  # 75 checks, about 30 seconds
node $glove\reconstruct.mjs measure                                # writes review\GR-4.2\inspection
node $glove\reconstruct.mjs pictures                               # writes gem-rumble\docs\evidence\gr-4.2
node $glove\reconstruct.mjs build C 0 glove.obj thumbLength=1.2    # one shape: A, B or C, on tier 0 to 3
node $glove\reconstruct.mjs viewer                                 # then open viewer.html in this folder
```

Run `measure` with nothing else running, because it also takes timings.

To check the results again in Blender, which shares none of this code:

```powershell
$blender = "C:\Program Files\Blender Foundation\Blender 5.0\blender.exe"
New-Item -ItemType Directory -Force check | Out-Null
foreach ($s in "A0","B0","C0","C1","C2","C3") { node $glove\reconstruct.mjs build $s[0] $s[1] "check\$s.obj" }
& $blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python $glove\crosscheck.py -- check check\result.json
```

## Files

| File | What it does |
|---|---|
| `glove.mjs` | The glove's numbers, and the three candidates |
| `branch.mjs` | The branching method: `tube`, `attach`, `drape`, `refine`. Knows nothing about gloves |
| `surface.mjs` | Distances, sections, outlines, soundness and self-crossing tests |
| `compare.mjs` | The one comparison used for every candidate |
| `fixtures.mjs` | Made-up shapes and wrong input |
| `fit.mjs` | Refines the glove's numbers against the model. Prints them and changes no file |
| `iterations.mjs` | The numbers behind every attempt |
| `subdivide.mjs` | The rejected way to smooth the surface |
| `evidence.mjs`, `viewer.html` | Pictures and the viewer |
| `crosscheck.py` | The same measurements in Blender |

## Change the glove

These can be added to `build`. 1 means as designed, and angles are degrees added.

| Edit | Works from | to |
|---|---|---|
| `thumbLength` | 0.2 | 2.5 |
| `thumbTurn`, away from the fingers | −30 | 60 |
| `thumbRise`, out of the palm | −45 | 55 |
| `palmWidth` | 0.8 | 1.2 |
| `wristTaper` | 0.2 | 1.9 |
| `cuffSize` | 0.4 | 1.3 |

This is where the surface stays sound with one edit at a time, not where it looks good. Some ends are only where testing stopped. Two edits together were not tested. Past the range, `build` may stop with a reason or give a surface that crosses itself, so run a soundness check.
