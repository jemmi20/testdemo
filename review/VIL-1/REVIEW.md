# VIL-1 review: world simulation

Baseline `3b5d9c4`. Nothing is committed or pushed. VIL-2 has not been started.

**Result:** 141 of 141 checks pass, twice in a row on the final code. The 46 VIL-0 checks are among them. Gem Rumble is byte-identical and its own suite passes. No critical regression is known.

## Owner acceptance: 0 of 12

Open `medieval-village/index.html` by double-clicking it, with no network if you like.

- [ ] 1. It starts offline.
- [ ] 2. Press **Simulation** (or I). The panel opens.
- [ ] 3. Choose several villagers. Each has their own needs, coins and belongings.
- [ ] 4. Try 1×, 2×, 5× and 10×. The clock changes pace.
- [ ] 5. Press **Pause** (or P). The clock and needs stop.
- [ ] 6. While paused, orbit the view, then press **Explore** and walk around.
- [ ] 7. Resume at 10× and watch a whole day. It takes 2 minutes 24 seconds.
- [ ] 8. Under **Developer tools**, move 5 wheat from the farm to Pip. Both stocks change and the village total does not.
- [ ] 9. Press **Save now**, then reload the page. Your changes are still there.
- [ ] 10. Press **Reset simulation** and confirm. It returns to Day 1, 10:00, at 1×, with the wheat back at the farm.
- [ ] 11. Press **Scripted walk**. The villagers walk as before.
- [ ] 12. Open `gem-rumble/index.html`. It plays as before.

## What was built

- **Simulation**: a clock, needs, nine resources, inventories and coins, independent of graphics and the page.
- **Saving**: automatic and manual, with a backup copy and recovery from damaged saves.
- **Day and night**: sky, sun, moon, lit windows and lanterns.
- **Simulation panel**: time controls, villagers, stock, and developer tools marked as testing only.

[Architecture](../../medieval-village/docs/ARCHITECTURE.md) describes the design and the operations future AI would use.

## Evidence

| Requirement | Result |
|---|---|
| Deterministic replay | The same 30 days, run twice, give the same state on days 1, 10, 20 and 30 |
| Frame-rate independence | Five frame rates, from one frame a second to 144, give the same state. In the live page, time ran at the same pace at about 60 and 9 frames per second |
| Long run | 30 days checked every simulated hour, with 2,322 operations: no invalid need, quantity, balance or clock |
| Transfers | Refused requests change nothing; totals are conserved |
| Saving | The exact state returned after a page reload, and after closing and restarting Chrome |
| Damaged saves | 22 kinds of damaged or incompatible save were refused, the backup loaded, and the bad text kept |
| Storage problems | Blocked, full and silently failing storage, and a second open tab, are all reported without losing the earlier save |
| Daytime look | Three views match VIL-0. At most one pixel differs, by 1 level in 255 |
| Day and night | A full day rebuilds no model, material, texture or shader |
| Offline | All 30 requests are local files |

Pictures, taken at Ultra:

- [Day](../../medieval-village/docs/evidence/vil-1/1-day-12h.jpg), [sunset](../../medieval-village/docs/evidence/vil-1/2-sunset-18h30.jpg), [night](../../medieval-village/docs/evidence/vil-1/3-night-22h.jpg) and [dawn](../../medieval-village/docs/evidence/vil-1/4-dawn-6h15.jpg)
- [Walking at night](../../medieval-village/docs/evidence/vil-1/5-night-exploration.jpg)
- [Villager panel](../../medieval-village/docs/evidence/vil-1/6-inspector-villager.jpg) and [developer tools](../../medieval-village/docs/evidence/vil-1/7-inspector-developer-tools.jpg)

## Speed

Median time to draw one frame at 1920 × 1080 on an RTX 4070 Super. Each is the better of two rounds.

| | VIL-0 | VIL-1, day | VIL-1, night |
|---|---|---|---|
| Low, overview | 2.7 ms | 2.7 ms | 2.6 ms |
| Low, explore | 2.2 ms | 2.5 ms | 2.6 ms |
| Medium, overview | 2.6 ms | 3 ms | 3.4 ms |
| Medium, explore | 2.8 ms | 2.7 ms | 2.9 ms |
| High, overview | 3.1 ms | 3.1 ms | 3.1 ms |
| High, explore | 3 ms | 3 ms | 3.1 ms |
| Ultra, overview | 3.7 ms | 3.6 ms | 3.8 ms |
| Ultra, explore | 3.8 ms | 3.7 ms | 3.7 ms |

Most differences are within 0.4 ms. Medium overview at night shows 0.8 ms more here, but an earlier round showed none, so it is probably noise.

The simulation itself takes about 0.2 microseconds per step. At 10× that is under 0.001 ms per frame. Thirty simulated days run in about 0.1 seconds.

## Decisions to confirm

1. **Pause and speed affect the clock and needs only.** Villagers move in real time, so Scripted walk works while paused.
2. **Positions are not saved.** After a reload, everyone is back at their usual spot.
3. **Hidden time does not count.** The world does not advance while the tab is hidden or the computer sleeps.
4. **Homes are my choice**, since VIL-0 had none: Bram and the guard in the blue cottage, the innkeeper and bard at the tavern, the others spread over the remaining cottages. They are in `people.js`.
5. **Starting goods, coins and rates are provisional.** They are in `sim-config.js`.
6. **Only villagers hold coins.** Places hold goods.

## Problems found

**Already in VIL-0, not changed**

- Three small patches on the fountain's stone rims, about 1,080 pixels in all, are shaded slightly differently in the first seconds. An odd frame can show it later, in about 2 of 100. The untouched VIL-0 build does the same. The cause is not confirmed.
- Gem Rumble's "hit once per car" check sometimes fails, though it passed this time. It failed in 2 of 4 earlier reruns. The check appears to miscount; the game code is unchanged.

**Found and fixed during VIL-1**

- An invalid starting time in the settings was silently accepted.
- Metal beside a lantern was lit far too brightly in a few pixels.
- Smoke colour lagged one frame behind the light.
- The daytime comparison itself was unreliable: it compared slightly different moments when the computer was busy. Both versions now start from the same instant.

## Limits

- Tested only in headless Chrome on Windows, with one fast graphics card.
- The save belongs to one browser on one computer. Clearing site data deletes it.
- Up to 15 seconds can be lost if the browser crashes.
- On Low, lanterns glow but do not light their surroundings. Medium lights three of the six.
- On small windows the panel covers about half the picture.

## Files here

| File | Contents |
|---|---|
| `VIL-1-review.patch` | Code, documents and this review |
| `VIL-1-visuals.patch` | The seven pictures |
| `verification.json` | Every check, replay fingerprints, saving and speed results |
| `protected-assets.json` | Fingerprints of the files that had to stay the same |

Run the checks again with Node 22 or later and Chrome:

```
node medieval-village/tools/verify.mjs            # everything, about 70 seconds
node medieval-village/tools/verify.mjs compare    # speed against VIL-0
```
