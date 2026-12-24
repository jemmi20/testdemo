# VIL-1.1 review: simulation authority and timing

Baseline: VIL-1, commit `f92e6cb`. These changes are not committed or pushed. VIL-2 has not been started.

**Result:** findings F1 to F4 are fixed. All 214 checks pass, twice in a row on the final code. The new finding checks fail 16 of 18 on VIL-1 and pass 18 of 18 now. Gem Rumble is byte-identical. No critical regression is known.

## Owner acceptance: 0 of 10

Open `medieval-village/index.html` by double-clicking it.

- [ ] 1. It starts offline.
- [ ] 2. Press **Scripted walk**, then **Pause** (or P) while villagers are walking.
- [ ] 3. Villagers and the clock both stop. Open **Simulation** (or I) to see the clock.
- [ ] 4. While paused, orbit the view, then press **Explore** and walk around.
- [ ] 5. Resume. Villagers carry on from where they stopped.
- [ ] 6. Try the walk at 1×, 2×, 5× and 10×. Villagers speed up with the clock and do not pass through walls.
- [ ] 7. Press **Save now** and reload. The day, needs, goods and coins are kept. Villagers return to their starting places, as in VIL-1.
- [ ] 8. Switch to another tab for a minute and come back. The clock has not jumped.
- [ ] 9. Under **Developer tools**, move some wheat from the farm to Pip. Both stocks change and the village total does not.
- [ ] 10. Day and night look as they did.

## Findings

### F1. Pause and speed did not reach the villagers

- **Failure:** a villager paused halfway kept walking, about 1.8 m in 1.2 seconds. A walk took 61 simulation steps at 1× and 614 at 10×.
- **Cause:** the frame loop moved villagers with real time, separately from the simulation.
- **Correction:** villagers move only when the simulation takes a step. A step is always the same size, so speed changes how many there are, not how far anyone moves in one.
- **Evidence:** a paused villager moves 0.00 m at every speed, then continues with each event once and in order. The same walk takes 63 steps at every speed. One minute of village life is identical at four speeds and across seven frame patterns.

### F2. Work ignored the assigned workplace

- **Failure:** after Pip was assigned to the forge, `work` sent him 5.6 m away, to his starting spot. Villagers without a workplace were accepted.
- **Cause:** `work` used the position and direction stored when the villager was created.
- **Correction:** `work` looks up the current workplace every time. Six places now have a working spot in the location registry; elsewhere the interaction spot is used. Without a workplace the request is refused with `no_workplace`.
- **Reassigned on the way:** the villager turns towards the new place as part of the same action, with a `replanned` event. If the workplace is removed, the action fails with `no_workplace`.
- **Evidence:** six workers sent to all 13 places arrive and do their usual job. The result is the same after saving and reloading.

### F3. Freezes lost time

- **Failure:** a 3 second freeze at 10× ran 274 steps instead of 472.
- **Cause:** each frame counted for at most one second.
- **Correction:** time during a freeze is owed and repaid over later frames, within a limit per frame. Hidden tabs and pauses owe nothing.
- **Evidence:** five frame patterns, including freezes of 25 seconds, end in the same state. After a real 4 second freeze at 10×, the page repaid the time in 0.6 to 1.0 seconds while still drawing. A real hidden tab stopped the clock and villagers, and returned without a jump.

### F4. Saves lost part of a step

- **Failure:** in a run saved and restored 50 times between steps, 0 steps happened instead of 18.
- **Cause:** saves held whole steps only.
- **Correction:** save version 2 adds the part of a step reached and any steps still owed. Both are whole numbers and are checked on loading.
- **Evidence:** 57 saves between steps gave the same state as no saves at all. A save written by the real VIL-1 code was upgraded with every value kept, and stayed as the backup. 31 kinds of damaged save, 9 of them with bad timing values, were refused, kept, and recovered from.

## Stress test

1,200 mixed operations, seed `20261224`: pauses, speed changes, freezes, hidden tabs, requests, reassignments, transfers, and 56 save and restore cycles.

| | |
|---|---|
| Simulation state | `d341bd8df778b1f6` |
| Whole world, with villagers and events | `f2efa3772b40213e` |
| Second run, in another browser | Same |
| Same run without saving | Same |

All 297 villager actions ended exactly once. Goods and coins were conserved after every operation.

## Speed

Median time to draw one frame at 1920 × 1080 on an RTX 4070 Super. Each is the better of two rounds.

| | VIL-1 | VIL-1.1 |
|---|---|---|
| Low, overview | 4.6 ms | 2.6 ms |
| Low, explore | 2 ms | 2.5 ms |
| Medium, overview | 2.5 ms | 3.6 ms |
| Medium, explore | 2.5 ms | 2.9 ms |
| High, overview | 3.3 ms | 3.1 ms |
| High, explore | 3.2 ms | 3.2 ms |
| Ultra, overview | 4.1 ms | 3.7 ms |
| Ultra, explore | 3.9 ms | 3.8 ms |
| High, overview, nine villagers walking | 4.5 ms | 4.1 ms |
| High, explore, nine villagers walking | 3.6 ms | 3.4 ms |
| High, overview, the same at 10× | Villagers ignored speed | 5.2 ms |

Moving all twelve villagers, on average per frame at 60 frames a second:

| Speed | Average | 95th percentile | Longest |
|---|---|---|---|
| 1× | 0.32 ms | 1.9 ms | 7.6 ms |
| 2× | 0.544 ms | 1.8 ms | 10.2 ms |
| 5× | 0.882 ms | 1.4 ms | 19.3 ms |
| 10× | 1.4 ms | 2.2 ms | 33.2 ms |

The scheduler itself takes under 0.001 ms per frame. The most steps in one real frame during catch-up was 24, and the slowest took 13 ms.

The low and medium figures vary by about 1 ms between runs, in either direction. In the full run, measured separately, medium overview took 2.8 ms.

## Decisions to confirm

1. **30 seconds is the line between a freeze and sleep.** Browsers do not announce sleep, and a long gap could be either. A shorter gap is repaid; a longer one is skipped and counted. This is the one departure from "retain all foreground time".
2. **Work per frame** stops after 4 ms, or a quarter of a slow frame up to 12 ms, and never exceeds 200 steps.
3. **Steps already owed when you pause** wait, and run when you resume.
4. **Gestures freeze when paused**, but play at normal pace at every speed. Water, smoke, leaves, the windmill and hens never stop.
5. **Villager positions and actions are still not saved**, as in VIL-1.
6. **Workplaces can be changed only from code**, with `setWorkplace`. There is no new button.

## Existing checks I changed

- "While paused, the scripted walk still works" now requires that nobody moves. F1 reverses that rule.
- The sample "newer version" save is now version 9, because 2 is the current version.

The other 139 of VIL-1's 141 checks keep what they expected. The damaged-save check also gained nine timing cases, and the test's list of places now ignores built-in JavaScript names.

## Problems found

- **During this work:** a frame arriving while the tab was hidden could still run owed steps. Fixed. A speed change could bill earlier time at the new speed. Fixed.
- **A test error:** one earlier full run failed a "no jump" check because the test itself read the step count too late. I corrected it, repeated it 24 times across the four speeds, then did both full runs again.
- **From VIL-0, unchanged:** small shading patches on the fountain rims in the first seconds, and Gem Rumble's occasionally miscounting "hit once per car" check. That check passed this time.

## Limits

- One step cannot be split. When many villagers plan routes in the same step it can take longer than the frame limit: up to about 33 ms here.
- In Explore, villagers walk around you, so your position affects where they go.
- VIL-1 cannot read version 2 saves. It refuses and keeps them.
- Sleep itself was tested with a simulated clock, not by putting the computer to sleep.
- Tested only in headless Chrome on Windows, with one fast graphics card.

## Files here

| File | Contents |
|---|---|
| `VIL-1.1-review.patch` | Code, documents and this review. Apply on top of `f92e6cb` |
| `failing-first.json` | The finding checks run against VIL-1, and against this version |
| `verification.json` | Every check, stress test, migration, saving and speed results |
| `protected-assets.json` | Fingerprints of the files that had to stay the same |

There is no visuals patch, because the pictures did not change: day, sunset, night and dawn differ from VIL-1 by at most two pixels, by 1 level in 255. The timing rules are in [Architecture](../../medieval-village/docs/ARCHITECTURE.md#timing).

```
node medieval-village/tools/verify.mjs            # everything, about 100 seconds
node medieval-village/tools/verify.mjs t_stress   # one part
node medieval-village/tools/verify.mjs compare    # speed against VIL-1
```
