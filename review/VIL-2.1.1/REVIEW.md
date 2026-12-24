# VIL-2.1.1 review: actions do only what was authorized, and saves cannot skip the checks

Baseline: VIL-2.1, commit `f65fde98b080ed8591e90ec62a99ca93e5106412`, with a clean working tree and 155 GB of free disk space. These changes were committed and pushed to `main` as `2572ac7`, with the owner's approval. VIL-2.2 has not been started.

**Result:** both findings are fixed. All 377 checks pass, twice in a row on the same code. Before the work, the full VIL-2.1 suite passed 315 of 315. 14 of the 26 failing-first checks failed on VIL-2.1; all 26 pass now. The village looks the same, and Gem Rumble is byte-identical.

## Owner acceptance: 6 of 6

All six checks were passed by the owner on 24 December 2026.

Open `medieval-village/index.html` by double-clicking it, then press **Simulation** (or I) and scroll to **Actions**. After a reload, open the panel again and choose the same villager.

- [x] 1. The village starts offline and the **Actions** section opens.
- [x] 2. Choose **Test batch** and press **Do now**. When it finishes, the windmill has 2 less wheat, the fountain 1 less water, and the villager 1 more wood.
- [x] 3. Start another and press **Cancel action**. Under **Resources**, the windmill's wheat no longer says "reserved".
- [x] 4. Start another and press **Save now** about halfway. Reload. It carries on and finishes once.
- [x] 5. Your existing save loads. The first time, the panel says "Save loaded and updated from version 3".
- [x] 6. Pause, Resume, all four speeds and the rest of the village work as before.

Do step 5 first if you want to see that message: it appears only on the first load of an old save.

## F1: results were not tied to what was reserved

| | |
|---|---|
| **Failure** | An action could reserve goods for 1 wood, then finish with 99, with iron instead, for another villager, or with energy added. VIL-2.1 accepted 9 of the 10 false claims tried |
| **Cause** | `reserve` checked the results and forgot them. `commit` took a new list from its caller and checked only that it was well formed |
| **Correction** | `reserve` now takes only the request. The simulation works out what the action may do from its definition and keeps that as a frozen record. `commit` applies the record and nothing else |
| **Now** | All 10 are refused as `not_authorized` or `unknown_action`, before and after a reload. The state is identical before and after each, and the real action still finishes correctly |

The record holds the action number, villager, kind of action, inputs, outputs and who gets them, need changes, and station. It replaces the old list of reserved goods, so there is still one inventory authority. It goes when the action ends, so nothing grows. A caller may state what it believes it is finishing; one difference and the commit is refused.

**A related hole, also closed.** Definitions kept a reference to the lists they were made from. Changing such a list while an action was under way raised its output to 99 wood. Definitions now keep their own frozen copy.

| Brief's case | VIL-2.1 | Now |
|---|---|---|
| Increase the output | Accepted | Refused |
| Substitute the resource | Accepted | Refused |
| Redirect the output | Accepted | Refused |
| Change the need effect | Accepted | Refused |
| Use another action's number | Accepted | Refused |
| Change the original request after reserving | No effect | No effect |
| Change the effects after save and restore | Accepted | Refused |
| Finish properly | Once | Once |
| Finish again | Refused, unchanged | Refused, unchanged |

## F2: a save could skip the villager checks

| | |
|---|---|
| **Failure** | A current save with `runtime: null` loaded as a normal save. Villagers went back to their starting places and their actions vanished, with only "Save loaded" |
| **Cause** | `null` was the signal for "old save without villagers", and nothing checked that the save really was old |
| **Correction** | A missing or empty villager part is always refused. Migrations now build a complete one, and it goes through the same full check as any save |
| **Now** | All the malformed saves are refused. A running village is unchanged by them |

| Save | What happens |
|---|---|
| Valid, current | Restored completely |
| Villagers `null`, missing or inconsistent | Refused. The backup is used |
| The same, with no usable backup | Villagers start over; goods, needs and time are kept. The panel says so, and the refused save is kept |
| Valid VIL-2.1 (version 3) | Migrated, with actions under way continuing |
| Valid VIL-1.1 (version 2) or VIL-1 (version 1) | Migrated, with villagers at their usual places |
| Reset simulation | Fresh state |

Everything is checked and made ready before anything is replaced. An error injected while getting ready also left the running village unchanged, and it carried on exactly like one left alone.

### Save version 4

Authorizations are saved, so the version goes from 3 to 4.

- **Version 3 saves** never recorded authorizations. They are rebuilt from the action definitions, which is where VIL-2.1 took them from too. This is accepted only if what each action had reserved matches its definition exactly. Otherwise the villager part is refused, as in the table above. Nothing is guessed.
- Real saves written by the VIL-2.1 code at four moments (walking, working, about to finish, results applied) were migrated. Each ended exactly as when VIL-2.1 loads it.
- **VIL-2.1 cannot read version 4 saves.** It refuses and keeps them.

## Both together

Each run was saved, destroyed, rebuilt, attacked with false claims, then continued. Each ended in the same state, with the same events, as a run left alone.

| Case | False claims refused | Finished | Wood made |
|---|---|---|---|
| Finishing normally | 13 of 13 | Once | 1 |
| Cancelling | 13 of 13 | No | 0 |
| Finding the way blocked | 14 of 14 | No: blocked | 0 |
| Two wanting one station | 13 of 13 | Once | 1 |
| An error while finishing | 13 of 13 | Once | 1 |

The first case was also done with a real page reload.

## Stress

The VIL-2.1 run of 2,400 operations, seed `20261225`, was repeated with an attacker acting after every operation.

| | |
|---|---|
| Final state | `b6e4cac357b33fdb`, same as left alone |
| Every event | `a5a71b2b9ea195f7`, same as left alone |
| Actions | 921, each ended exactly once: 325 done, 127 failed, the rest cancelled |
| False claims | 32,287 tried, all refused, nothing changed |
| Bad saves loaded into the running village | 2,728 tried, all refused, nothing changed |
| Saves checked | 2,400 |
| Complete rebuilds from a save | 123 |

Without the new record in the save, the final state is still VIL-2.1's `1a20f82b5e56254b`, and the events are still `a5a71b2b9ea195f7`.

Wheat, water and wood each ended at the starting amount plus what was brought in or made, less what was used; the figures are in `evidence/stress.json`. After every operation the save was valid, coins added up, and no reservation or station was orphaned or over its limit.

## Speed

Times in milliseconds, on an RTX 4070 Super. The three versions took turns.

**Moving all twelve villagers, per frame.** They are all sent somewhere new together every 300 frames, which is what caused the old 33 ms spike. Middle of three rounds of 2,400 frames.

| Speed | Version | Median | p95 | p99 | Longest, each round |
| --- | --- | --- | --- | --- | --- |
| 1x | VIL-1.1 | 0.00 | 0.90 | 1.30 | 32.2, 30.6, 32.0 |
| 1x | VIL-2.1 | 0.00 | 0.90 | 1.30 | 14.8, 15.8, 13.1 |
| 1x | VIL-2.1.1 | 0.00 | 0.80 | 1.30 | 14.8, 15.6, 14.1 |
| 2x | VIL-1.1 | 0.00 | 0.90 | 1.20 | 23.7, 24.8, 23.8 |
| 2x | VIL-2.1 | 0.00 | 0.90 | 1.30 | 6.3, 5.6, 7.0 |
| 2x | VIL-2.1.1 | 0.00 | 0.80 | 1.10 | 5.7, 5.2, 5.7 |
| 5x | VIL-1.1 | 0.30 | 0.80 | 1.10 | 19.0, 22.7, 19.2 |
| 5x | VIL-2.1 | 0.30 | 0.80 | 1.10 | 5.0, 4.7, 5.6 |
| 5x | VIL-2.1.1 | 0.30 | 0.80 | 1.00 | 6.2, 5.1, 5.7 |
| 10x | VIL-1.1 | 0.20 | 1.20 | 1.80 | 20.1, 22.5, 19.2 |
| 10x | VIL-2.1 | 0.20 | 1.30 | 1.80 | 5.2, 5.1, 5.5 |
| 10x | VIL-2.1.1 | 0.20 | 1.20 | 1.90 | 4.9, 5.1, 4.9 |

**The spike at 10× stays fixed.** The longest at 1× includes the first routes planned after the page opens, which are always slower. The page's clock ticks in 0.1 ms.

**Actions and saving**

| What | Version | Median | p95 | Longest |
| --- | --- | --- | --- | --- |
| lookup µs | VIL-2.1 | 0.6 | 1.2 | 1.8 |
| lookup µs | VIL-2.1.1 | 1 | 1.8 | 2 |
| whole action µs | VIL-2.1 | 2 | 3.5 | 5.5 |
| whole action µs | VIL-2.1.1 | 2.5 | 4.5 | 6 |
| save ms | VIL-1.1 | 0.01 | 0.02 | 0.02 |
| save ms | VIL-2.1 | 0.02 | 0.035 | 0.04 |
| save ms | VIL-2.1.1 | 0.03 | 0.045 | 0.05 |
| restore ms | VIL-1.1 | 0.02 | 0.04 | 0.06 |
| restore ms | VIL-2.1 | 0.38 | 0.6 | 0.7 |
| restore ms | VIL-2.1.1 | 0.42 | 0.64 | 0.78 |
| reserve, average µs | VIL-2.1 | 0.233 |  |  |
| reserve, average µs | VIL-2.1.1 | 1.3 |  |  |
| commit, average µs | VIL-2.1 | 1.933 |  |  |
| commit, average µs | VIL-2.1.1 | 1.767 |  |  |
| save size, characters | VIL-1.1 | 3310 |  |  |
| save size, characters | VIL-2.1 | 9017 |  |  |
| save size, characters | VIL-2.1.1 | 10368 |  |  |

Reserving costs more, because the simulation now works out the authorization itself. It happens once per action. The save in this test has four actions under way and is larger by one record for each action under way.

**Drawing one frame** at 1920 × 1080: median / p95 / longest of 120 frames. Each is the better of two rounds.

| Scene | VIL-1.1 median / p95 / longest | VIL-2.1 median / p95 / longest | VIL-2.1.1 median / p95 / longest |
| --- | --- | --- | --- |
| low overview | 4.8 / 5.9 / 7 | 2.9 / 3.7 / 4 | 3 / 3.6 / 4.1 |
| low explore | 2.1 / 3.6 / 4.7 | 2.7 / 3.3 / 3.6 | 2.7 / 3.3 / 3.7 |
| medium overview | 2.4 / 2.7 / 3.3 | 2.6 / 3.5 / 4.4 | 2.6 / 3 / 3.3 |
| medium explore | 2.5 / 2.9 / 3.1 | 2.5 / 3 / 4.1 | 2.7 / 3.4 / 3.9 |
| high overview | 3.2 / 3.6 / 3.9 | 3.2 / 3.6 / 3.7 | 3.2 / 4.3 / 5.3 |
| high overview walking | 4.2 / 5.7 / 6.5 | 4.1 / 5.2 / 6.4 | 4.1 / 5.3 / 6.7 |
| high overview walking 10x | 5.2 / 6.9 / 9.6 | 5.1 / 6.5 / 7.1 | 5.2 / 6.6 / 7.4 |
| high explore | 3.2 / 3.5 / 3.9 | 3.2 / 3.7 / 3.8 | 3.2 / 3.6 / 4 |
| high explore walking | 3.3 / 4 / 4.6 | 3.3 / 4 / 4.4 | 3.3 / 4.1 / 4.4 |
| high explore walking 10x | 4.2 / 5.4 / 7.6 | 4.2 / 5.1 / 5.7 | 4.1 / 4.8 / 5.4 |
| ultra overview | 3.8 / 4.1 / 4.3 | 3.8 / 4.2 / 4.7 | 3.9 / 4.3 / 4.9 |
| ultra explore | 3.9 / 4.2 / 5.3 | 3.9 / 4.1 / 4.3 | 3.9 / 4.3 / 4.8 |

Small differences either way are measurement noise. No drawing code changed.

## Existing checks I changed

- Three places that called `reserve` directly with their own list of goods now name an action, because a list is no longer accepted.
- "A save without villagers is allowed on purpose" is now "is refused". It tested exactly what F2 forbids.
- "Saved as version 3" now says the current version.
- "Paused villagers move on without a jump" now counts any steps still owed when the pause began. If the page stalls just before you press Pause, that moment is walked off after Resume. VIL-2.1 behaves the same: 0.15 m for each step owed.
- Two checks no longer fail if Chrome is slow to release its temporary folder.

It took three attempts to get two clean runs in a row:

1. Both runs had the same 2 failures. One was that folder. The other was a real fault: my change used a function that exists only in browsers, and the check that runs villagers without one caught it. Fixed.
2. The first run had 1 failure, the pause check above, and the second had none. I reproduced it on both versions by forcing a stall, and corrected the check.
3. Both runs passed.

## Decisions and limits

1. **With no usable backup, a damaged villager part still keeps goods, needs and time.** VIL-2.1 did this too. I read it as the "authorized recovery" in the brief; it is announced and never counts as a normal load. The alternative is to start the whole village afresh.
2. The simulation checks what is applied, not whether the villager has walked there and done the work. The villager code still decides when to finish.
3. Changing what an action uses or makes invalidates saves with that action under way, unless a migration is added.
4. Tested only in headless Chrome on Windows, with one fast graphics card.

## Files here

| File | Contents |
|---|---|
| `VIL-2.1.1-review.patch` | Code, checks and documents. Apply on top of `f65fde9` |
| `verification.json` | Every check from both runs |
| `protected-assets.json` | Fingerprints of 77 files that had to stay the same |
| `evidence/failing-first.json` | The same checks on VIL-2.1 and on this version |
| `evidence/authorization.json` | Every false claim, and every tampered record |
| `evidence/save-validation.json` | Malformed, migrated and recovered saves, including real reloads |
| `evidence/cross-boundary.json` | The five cases above |
| `evidence/reconstruction.json` | Rebuilt worlds, and errors at each point of finishing |
| `evidence/stress.json` | The stress run, attacked and left alone |
| `evidence/performance.json` | All timings, for all three versions |

There is no visuals patch: day, sunset, night and dawn match VIL-1 to within 2 pixels.

```
git apply review/VIL-2.1.1/VIL-2.1.1-review.patch     # on f65fde9
node medieval-village/tools/verify.mjs                # everything
node medieval-village/tools/verify.mjs costs compare  # speed against VIL-1.1 and VIL-2.1
```
