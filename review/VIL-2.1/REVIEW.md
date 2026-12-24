# VIL-2.1 review: actions that cannot half-happen, and villagers that stay put

Baseline: VIL-1.1, commit `99d84b8`, with a clean working tree. These changes are not committed or pushed. VIL-2.2 has not been started.

**Result:** all 315 checks pass, twice in a row on the final code: the 214 accepted ones and 101 new. Before the work, 12 of the 14 failing-first checks failed on VIL-1.1; all 14 pass now. Gem Rumble is byte-identical. No critical regression is known.

## Owner acceptance: 0 of 12

Open `medieval-village/index.html` by double-clicking it, then press **Simulation** (or I). After a reload, open the panel again and choose the same villager.

- [ ] 1. The village starts offline.
- [ ] 2. Scroll to **Actions**.
- [ ] 3. Choose a villager at the top, choose **Go to a place**, and press **Do now**. They set off.
- [ ] 4. Choose **Wait**, then **Go to work**, pressing **Add to queue** for each. They happen in order.
- [ ] 5. Choose **Test batch** and press **Do now**. While it runs, press **Cancel action**.
- [ ] 6. Under **Resources**, choose Windmill. Wheat says "10, 2 reserved" during a test batch, and "10" after cancelling.
- [ ] 7. Send a villager somewhere far, such as the stone bridge, and press **Save now** while they walk.
- [ ] 8. Reload. They carry on from the same spot.
- [ ] 9. Start a **Test batch** and press **Save now** when Progress is about halfway.
- [ ] 10. Reload. It continues, then finishes once: the windmill has 2 less wheat and the villager has 1 more wood.
- [ ] 11. Try Pause, Resume and 10× while villagers are busy.
- [ ] 12. The village looks as it did, and Gem Rumble still opens and plays.

A test batch turns 2 wheat and 1 water into 1 wood. That is deliberately no real recipe.

## What changed

| | VIL-1.1 | VIL-2.1 |
|---|---|---|
| Life of an action | Queued, running, done | Seven stages, with only the allowed moves between them |
| What each action is | Built into the villager code | A registry of definitions that anything can add to |
| Goods | Anyone could take anything | An action reserves what it needs. Nothing else can take it |
| Stations | None | Nine, each with a limit |
| Results | None | All applied at once, or none |
| Villagers after a reload | Back at their starting places | Same spot, same action, same progress, same queue |
| Action numbers | Started again at 1 after a reload | Never used again |
| Panel | | New **Actions** section |

There is one engine. `move_to`, `face`, `play`, `wait` and `work` now run through the same stages as the test actions. VIL-1.1's 1,200-operation stress run gives the identical result, including every position and event (`f2efa3772b40213e`).

The design is in [Architecture](../../medieval-village/docs/ARCHITECTURE.md#npc-action-interface).

## Mandatory scenarios

| # | Scenario | Result |
|---|---|---|
| 1 | Two villagers want the same goods | The first claims them. The other fails with how much is free |
| 2 | Two villagers want a station for one | The second fails with who has it |
| 3 | Cancelled after reserving | Goods and station free, nothing used |
| 4 | Navigation fails after reserving | The same, both with no route and when blocked on the way |
| 5 | Results fail just before being applied | Nothing changed. A retry works |
| 6 | Completion requested twice | Refused at every moment tried |
| 7 | Save and reload halfway through walking | Continues from the same spot |
| 8 | Save and reload halfway through doing | Continues from the same progress |
| 9 | Save just before and just after completion | Completes once; does not complete again |
| 10 | A save with an orphaned reservation | Refused as `orphan_reservation`, and the previous save is used |

7 and 8 were checked with real page reloads as well as rebuilt worlds.

## Evidence

**Breaking off midway.** An error was injected at each of the six points while results are applied. At the first five, nothing had changed. At the sixth, everything had, exactly once. A save taken at each of those points finished exactly once in a new world.

**Destroying and rebuilding.** Seventeen actions by twelve villagers ran for 70 simulated seconds. The world was destroyed and rebuilt from its save at 100 different moments. Every rebuilt world ended exactly like the uninterrupted one, with the same events in the same order. The comparison is exact text, with no tolerance for rounding. It also held when rebuilding every second, at all four speeds, and with pauses, freezes and steps still owed.

**Stress.** 2,400 mixed operations by all twelve villagers, seed `20261225`, with 123 complete rebuilds:

| | |
|---|---|
| Final state | `1a20f82b5e56254b` |
| Every event | `a5a71b2b9ea195f7` |
| Second run, in another browser | Same |
| Same run without rebuilding | Same |

After every operation the save was valid, goods and coins added up, and no claim was orphaned or over its limit. 921 actions each ended exactly once. Villagers met a busy station 67 times and goods reserved by someone else 31 times.

**Old saves.** A save written by the real VIL-1.1 code loaded with every value kept, including 130 steps still owed. Its villagers start from their usual places, because that save never recorded them. VIL-1 saves still load too.

**Damaged saves.** 49 kinds of damaged villager record were refused, kept, and recovered from.

## Speed

Median time to draw one frame at 1920 × 1080 on an RTX 4070 Super. Each is the better of two rounds.

| | VIL-1.1 | VIL-2.1 |
|---|---|---|
| Low, overview | 5.4 ms | 5.1 ms |
| Low, explore | 2.2 ms | 2.2 ms |
| Medium, overview | 3.3 ms | 3.3 ms |
| Medium, explore | 3.1 ms | 3.1 ms |
| High, overview | 3.3 ms | 3.6 ms |
| High, explore | 3.3 ms | 3.4 ms |
| Ultra, overview | 4 ms | 4.1 ms |
| Ultra, explore | 4 ms | 4.1 ms |
| High, overview, nine villagers walking | 4.5 ms | 3.4 ms |
| High, overview, the same at 10× | 4.4 ms | 4.5 ms |
| High, explore, nine villagers walking | 3.6 ms | 3.5 ms |
| High, explore, the same at 10× | 4.6 ms | 4.5 ms |

Moving all twelve villagers, per frame at 60 frames a second. Each is the middle of three runs, old and new in turn:

| Speed | Average, VIL-1.1 | Average, VIL-2.1 | Longest, VIL-1.1 | Longest, VIL-2.1 |
|---|---|---|---|---|
| 1× | 0.21 ms | 0.21 ms | 5.5 ms | 2.3 ms |
| 2× | 0.40 ms | 0.40 ms | 7.5 ms | 2.7 ms |
| 5× | 0.93 ms | 0.83 ms | 19.3 ms | 5.0 ms |
| 10× | 1.57 ms | 1.43 ms | 30.3 ms | 5.5 ms |

**The 33 ms spike at 10× is now 5 to 7 ms.** It came from many villagers planning routes in one step. Each route kept recalculating how hard every grid square is to cross, so that is now worked out once. The routes are the same.

| | |
|---|---|
| Looking up what is reserved, with 24 reservations | About 1.5 microseconds |
| Reserving, applying and closing one action | About 3 microseconds |
| Save size, usual | 6,000 characters, was 3,300 |
| Save size, every queue full | 49,000 characters |
| Making a save | 0.03 ms |
| Restoring one | 0.6 ms |
| Scheduler | Under 0.001 ms per frame, as before |

After 3,000 finished actions, a save was 6 characters longer than after 100.

## Decisions to confirm

1. **Nobody waits for a busy station or for reserved goods.** The action fails at once with the reason, and the next in the queue starts. If two villagers ask in the same step, the one listed first in `people.js` wins.
2. **A station is held during the walk there**, not only while it is used.
3. **A workplace is not a station yet.** `work` still lets several people share a place, standing side by side.
4. **Reset simulation now also stops villagers and sends them back** to where they start. Otherwise their saved positions could never be reset.
5. **If only the villagers' part of a save is damaged and there is no usable backup**, goods, needs and time are kept and villagers start over.
6. **At most 32 actions wait for each villager.**

## Existing checks I changed

- The check that runs the villager code on its own now loads the action definitions with it.
- "Saved as version 2" now says the current version, which is 3.
- "Paused villagers move on without a jump" now compares the distance with the time that passed. It assumed no frame is ever slow, and failed once when one was.

The other 211 are unchanged.

An earlier second run had 2 failures out of 315: that check, and the simulated controller check, which measures real time and had run beside another test group. Both came from slow moments in the test browser. Walking after a resume measures the same as in VIL-1.1. I corrected the first, ran the second apart from the others, and did both full runs again.

## Problems found and fixed

- **From VIL-1.1:** a few standing spots beside cottage doors were enclosed gaps with no way in, so a villager sent there failed with `no_route`. The map now treats such gaps as blocked.
- **From VIL-1.1:** cancelling a gesture left the villager waving. It now stops.
- **During this work:** an action cancelled straight after a rebuild lost its step number. The stress run caught it.

## Limits

- Saves are up to 15 seconds old unless you press **Save now**, or leave or hide the page. After a crash, that much is lost, but nothing half-finished is kept.
- If a save has lost its whole villager part and there is no backup, action numbers start again, because nothing shows how far they had got.
- Changing what an action reserves makes older saves with that action under way invalid, unless a migration is added.
- VIL-1.1 cannot read these saves. It refuses and keeps them.
- Stations have no models. Villagers stand at existing working spots, and wave during test actions.
- After a reload during a **Scripted walk**, villagers finish it but the button shows it as off.
- Tested only in headless Chrome on Windows, with one fast graphics card.

## Files here

| File | Contents |
|---|---|
| `VIL-2.1-review.patch` | Code and documents. Apply on top of `99d84b8` |
| `VIL-2.1-visuals.patch` | Two new pictures of the panel. Apply after the first |
| `verification.json` | Every check from both runs |
| `protected-assets.json` | Fingerprints of the files that had to stay the same |
| `evidence/failing-first.json` | The same checks on VIL-1.1 and on this version |
| `evidence/fault-injection.json` | Errors and saves at each of the six points |
| `evidence/reconstruction.json` | Rebuilt worlds against the uninterrupted one |
| `evidence/migration.json` | Old saves, and every kind of damage tried |
| `evidence/stress.json` | The new stress run, and VIL-1.1's |
| `evidence/performance.json` | All timings, old and new |

The review patch holds the code and documents, not these review files. The village itself looks the same: day, sunset, night and dawn match VIL-1 to within 2 pixels.

```
node medieval-village/tools/verify.mjs            # everything, about 2 minutes
node medieval-village/tools/verify.mjs a_stress   # one part
node medieval-village/tools/verify.mjs compare    # speed against VIL-1.1
```
