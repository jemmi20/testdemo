# GR-3 reference analysis

How Crumb compares with the supplied turnaround, [crumb new design.webp](../../reference/crumb%20new%20design.webp). The reference sets the look of **tier 0**, the lowest tier.

![The reference, the old Crumb and the new one, on tier 0](../../gem-rumble/docs/evidence/gr-3/reference-match.png)

## How it was measured

- The figure is 512 pixels tall in the picture. That was set equal to 2.26 game units, the old Crumb's height, so one pixel is 0.0044 units.
- Picture sizes were read by eye, to about 2 pixels, or 0.009 units.
- Crumb's sizes come from the GR-1 inspector, on the generated meshes.
- The front, side and back views were assumed to be square on. The three-quarter view's turn, 0.62 radians, was estimated by comparing renders.
- The picture has perspective and soft light, so a match in size does not prove the hidden 3D shape is the same.

All numbers: [reference-proportions.json](inspection/reference-proportions.json).

## Proportions

Game units. "Difference" compares tier 0 with the reference.

| Measure | Reference | Old Crumb | Tier 0 | Tier 3 | Difference |
|---|---|---|---|---|---|
| Total height | 2.260 | 2.260 | 2.245 | 2.266 | -0.7% |
| Hat crown, width | 1.073 | 1.070 | 1.060 | 1.087 | -1.2% |
| Hat crown, depth | 1.037 | 0.979 | 1.048 | 1.063 | +1.1% |
| Hat band, width at the brow | 0.843 | 0.799 | 0.900 | 0.899 | **+6.8%** |
| Ear to ear | 1.104 | no ears | 1.110 | 1.111 | +0.6% |
| Head without hat and ears, width | 0.980 | 1.080 | 0.988 | 0.993 | +0.9% |
| Head without hat, depth | 0.923 | 1.050 | 0.915 | 0.926 | -0.8% |
| Chin above the ground | 0.909 | 0.830 | 0.905 | 0.905 | -0.5% |
| Eye, width | 0.093 | 0.150 | 0.084 | 0.086 | -9.4% |
| Eye, height | 0.150 | 0.200 | 0.143 | 0.149 | -4.9% |
| Eyes, middle above the ground | 1.333 | 1.320 | 1.333 | 1.333 | 0.0% |
| Eyebrow, width | 0.207 | 0.191 | 0.220 | 0.220 | +6.0% |
| Mustache, width | 0.667 | none | 0.672 | 0.672 | +0.8% |
| Mustache, height | 0.177 | none | 0.181 | 0.186 | +2.6% |
| Ear, height | 0.203 | none | 0.218 | 0.234 | +7.4% |
| Apron, width | 0.622 | different shape | 0.628 | 0.631 | +0.9% |
| Apron hem above the ground | 0.190 | different shape | 0.197 | 0.197 | +3.8% |
| Waist strap, height | 0.066 | none | 0.066 | 0.066 | -0.3% |
| Rear bow, width | 0.260 | none | 0.284 | 0.284 | **+9.1%** |
| Shoes, outside to outside | 0.512 | 0.530 | 0.488 | 0.504 | -4.6% |

Twelve of the 20 are within the reading error, including both eye sizes, which look large as percentages only because eyes are small. The clear misses are the hat band (0.057 too wide), the rear bow (0.024 too wide) and the shoes (0.024 too narrow).

## Outline

![Tier 0 outline in red, and the old Crumb's in blue, on the reference](../../gem-rumble/docs/evidence/gr-3/outlines.png)

The red outline follows the reference closely in all four views. It leaves it mainly at the hat: the top is flatter, the crown sits slightly further back from the side, and the band sticks out at the brow.

## Design requirements

| Required | Tier 0 | Judgement |
|---|---|---|
| Oversized rounded head | Within 1% in width and depth | Met |
| Sculpted brown hair and mustache | Separate solid pieces. The mustache has two curled halves | Met. The hair in front of the ear is simpler than the reference's stepped edge |
| White hat, defined band, lobed crown | Seven lobes meeting in folds, over a separate band | Met, with the hat differences below |
| Blue clothing | Shirt, sleeves and trousers | Met |
| White apron, shoulder straps, waist strap, rear bow | All present and joined to the body | Met |
| Yellow gloves with recognizable hands | Palm and thumb | Met. The thumb is on the underside, so it is hard to see from the front |
| Short legs, brown shoes | Tapered trousers, rounded shoes | Met |
| Rolling pin on the character sheet | Held across the body as in the reference | Met. Sheet only |

These are my judgements from the pictures and measurements. Whether he resembles the reference well enough is the owner's decision.

## Differences you can see

| Where | Reference | Crumb |
|---|---|---|
| Hat crown | Uneven, overlapping lobes with a rounded top | Seven simpler lobes meeting at one point, flatter on top |
| Hat band | Close to the head | About 7% wider, and sticks out at the brow from the side |
| Apron top | Wide, with nearly upright straps | Narrower, with straps that slant outwards |
| Apron pocket | Faint but readable | Very faint on every tier |
| Hair in front of the ear | Stepped, pointed sideburn | One straight-edged block with a small peak above the ear |
| Ear | Open inner fold | A flat, shallow oval |
| Nose | Blends into the face | A small separate bump |
| Eyes | Dark with a soft sheen | One flat dark colour |
| Colour | Cool, neutral studio light | Warmer, from the game's own light. Whites look cream on the sheet |

Close-ups: [close-ups.png](../../gem-rumble/docs/evidence/gr-3/close-ups.png).

## Colours in the code

| Skin | Hair and brows | Mustache | Hat | Shirt | Trousers | Apron | Mitts | Shoes |
|---|---|---|---|---|---|---|---|---|
| `#edcabc` | `#70432c` | `#784c35` | `#eaf1fd` | `#2a86ae` | `#286d96` | `#e2e8f2` | `#f0a631` | `#5d3829` |

The game adds a small random variation, as it does for every model.
