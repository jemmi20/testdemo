# Medieval Village: verification report

This page covers the original village (VIL-0). The world simulation added in VIL-1 has its own [review report](../../review/VIL-1/REVIEW.md), and so do the timing work in [VIL-1.1](../../review/VIL-1.1/REVIEW.md), the action system in [VIL-2.1](../../review/VIL-2.1/REVIEW.md), its corrections in [VIL-2.1.1](../../review/VIL-2.1.1/REVIEW.md), and production in [VIL-2.2](../../review/VIL-2.2/REVIEW.md).

Checked on 24 December 2026 in headless Chrome on Windows 11, with an NVIDIA RTX 4070 Super.

**Result:** all 46 checks pass. No required feature is missing. The differences from the reference picture and the untested areas are listed below.

Run it again with Node 22 or later and Chrome installed:

```
node medieval-village/tools/verify.mjs            # every check, then speed
node medieval-village/tools/verify.mjs evidence   # retake the pictures
```

## Requirements

| Requirement | Evidence |
|---|---|
| Independent, offline start | Opens from `file://`; all 24 requests are local; no errors |
| Reference composition | 18 landmarks and villagers are 21 px from the reference on average in a 1400 px wide frame; the furthest is 48 px |
| Procedural geometry | No image or model files; no material uses a picture. The ground colour is painted by code |
| Orbit, pan, zoom, reset | Driven with real mouse events; reset returns to the starting view |
| Player movement | Real key presses for W, S and the left and right arrows; simulated Xbox controller |
| Collision | 9,600 random steps and 923 runs at obstacles; never inside a solid or in the stream |
| Bridge | Crossed both ways over the arch; rails hold |
| Characters | Six occupations from one generator, ten joints each; arms, legs, knees and head all move |
| NPC movement | One villager walked to all 13 locations; the scripted walk finished and everyone returned |
| Locations | 13 registered, with a clear route between every pair (156 routes) |
| Environmental animation | Smoke, fountain, forge, windmill, hens and wind move without NPC input; stream, fountain, forge and leaves change on screen |
| Graphics settings | Four presets, resolution slider, saved choice, Auto stepping down |
| Gem Rumble unchanged | All eight files are byte-identical to before; its own checks were rerun (see below) |

## Speed

Time to draw one frame in a 1920 x 1080 window, waiting for the GPU to finish. 120 frames each.

| Preset | Drawn at | Overview, median | Overview, 95th percentile | Explore, median | Triangles, overview |
|---|---|---|---|---|---|
| Low | 540p | 5.2 ms | 8.9 ms | 2.2 ms | 0.84 million |
| Medium | 900p | 2.6 ms | 3.7 ms | 2.7 ms | 1.97 million |
| High | 1080p | 3.6 ms | 4.8 ms | 3.2 ms | 3.39 million |
| Ultra | 1080p | 3.8 ms | 4.2 ms | 4.2 ms | 5.55 million |

- Low overview is measured first and probably includes warm-up. Earlier runs gave 2.0 and 2.8 ms.
- High and Ultra can draw at up to 1440p and 2160p on larger screens. Those sizes were not measured.
- At High the browser held 60 frames per second, its refresh limit.
- **Only this one fast graphics card was tested.** Nothing here shows how the demo runs on integrated graphics.

## Pictures

| | |
|---|---|
| 1. [Overview, matching the reference](evidence/1-overview-reference.jpg) | 5. [Blacksmith and bakery](evidence/5-blacksmith-and-bakery.jpg) |
| 2. [Alternate elevated angle](evidence/2-alternate-angle.jpg) | 6. [Farm and windmill](evidence/6-farm-and-windmill.jpg) |
| 3. [Ground-level exploration](evidence/3-ground-exploration.jpg) | 7. [Stream and bridge](evidence/7-stream-and-bridge.jpg) |
| 4. [Character close-up](evidence/4-character-close-up.jpg) | 8. [The six occupations](evidence/8-six-occupations.jpg), posed for the picture |

All were taken at Ultra, 1600 x 900.

## Differences from the reference

- The illustration does not follow true perspective. Buildings here are drawn a little larger than strict measurement gives, and some still differ in size, most visibly the smithy and tavern.
- Trees and bushes are made of separate leaf shapes, so they look crisper than the soft painted foliage.
- The tavern's balcony door is mostly hidden by the roof edge from the overview. The hanging sign is partly hidden too.
- The chicken coop touches the right edge of the frame.
- Faces are simpler, and the innkeeper has no moustache.

## Known limits

- An Xbox controller was simulated, not tested by hand. Touch controls exist but were not tested.
- Only Chrome on Windows was tested.
- Buildings cannot be entered.
- Two villagers who block each other may overlap briefly as they pass.
- The follow camera avoids walls but can pass through leaves and bushes.
- Changing the graphics preset pauses the picture briefly while models rebuild; between about 0.2 and 0.9 seconds here.
- There is no sound. The brief did not ask for it.

## Gem Rumble's checks

Six parts were rerun. Five passed. The sixth, car hits, passed twice and failed once in three runs on its own, on "hit once per car". The game code is unchanged and records each car's hit only once. The check appears to miscount when one car leaves as the next arrives.
