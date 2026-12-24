# VIL-2.2 review: workstations, recipes, production and consumption

Baseline: VIL-2.1.1, commit `79b3574e862628072aa0cf3ee5c16f798d889454`, with a clean working tree and 150 GB of free disk space. **Nothing is committed or pushed.** VIL-2.3 has not been started.

**Result:** villagers can now harvest, mill, bake, smelt, craft, collect water, eat, drink, rest and carry goods, when asked. All 505 checks pass, twice in a row on the same code. The accepted suite passed 377 of 377 before the work. On VIL-2.1.1, 15 of the 16 failing-first checks fail; all 16 pass now. The village looks the same, and Gem Rumble is byte-identical.

![The production chain test, finished](../../medieval-village/docs/evidence/vil-2.2/6-chain-finished.jpg)

## Owner acceptance: 0 of 14

Open `medieval-village/index.html` by double-clicking it. Press **Simulation** (or I) and scroll to **Actions**. Choose the villager under **Villager**, the action under **New action**, then press **Do now**. **Right now** says whether it can start, and why not. Stocks are under **What the land gives** and **Resources**.

Press **Reset simulation** first if you want the numbers below. 10× shortens the waits.

- [ ] 1. The village starts offline.
- [ ] 2. The **Actions** section shows the production settings: workstation, what it uses and makes, and what is available.
- [ ] 3. **Wren**, Harvest, wheat. Ripe wheat drops by 3 and the farm gains 3 wheat.
- [ ] 4. **Wren**, Mill wheat. The windmill has 2 less wheat and 2 more flour.
- [ ] 5. **Pip**, Bake bread. The bakery has no water at first, so it is refused. Do step 7 with any villager, then ask the same one to Leave goods: 3 water at the bakery. Now Pip can bake: 2 less flour, 1 less water, 3 more bread.
- [ ] 6. The **blacksmith**, Smelt iron, then Craft tools. The forge uses 2 iron ore and 1 wood for 1 iron, then 2 iron and 1 wood for 1 tools.
- [ ] 7. Anyone, Collect water. They now carry 3 water.
- [ ] 8. **Pip**, Eat, bread. Hunger drops by 35, or to 0 if it was lower.
- [ ] 9. **Wren**, Drink. Thirst drops by 40, or to 0.
- [ ] 10. Anyone, Rest. After 30 seconds energy rises by 15, up to 100.
- [ ] 11. Press **Production chain test** in the bar at the bottom. All 11 steps turn green. It takes just under 3 minutes at 1×.
- [ ] 12. Start Bake bread again, press **Save now** about halfway, and reload. It finishes once.
- [ ] 13. Pause stops everything, including the crops. All four speeds work.
- [ ] 14. The village and Gem Rumble look and work as before.

## What was added

**Recipes** are plain data: station, who may do it, what goes in and out and whose it is, time, energy and an animation hint. Every amount is in [RECIPES.md](../../medieval-village/docs/RECIPES.md).

| Recipe | Uses | Makes | Who |
|---|---|---|---|
| Harvest wheat / vegetables | 3 / 2 ripe | 3 wheat / 2 vegetables, at the farm | Farmer |
| Mill wheat | 2 wheat | 2 flour | Farmer |
| Bake bread | 2 flour, 1 water | 3 bread | Baker |
| Smelt iron | 2 iron ore, 1 wood | 1 iron | Blacksmith |
| Craft tools | 2 iron, 1 wood | 1 tools | Blacksmith |
| Collect water | 3 spring water | 3 water, carried | Anyone |

- **Wren the farmer is also the miller.** No villager was added.
- **Sources.** Ripe wheat, ripe vegetables and spring water run down and grow back at a fixed pace, up to a limit. They are reserved like any other goods. Wood and iron ore are finite.
- **Moving goods.** A villager must walk to the place and stand there. Nothing moves before that.
- **Nothing refills by itself.** With too little flour the chain stops at baking and says so.

## One authority, now with proof of work

There is still one way for goods or needs to change through an action: the VIL-2.1.1 commit. Production uses it unchanged and adds two checks.

| Check | When | If not |
|---|---|---|
| The villager has the right occupation and workplace | When asked, on every step, and as results are applied | `wrong_occupation`, `wrong_workplace` |
| The villager is in place and the time is up | As results are applied | `not_in_place`, `not_finished` |

The second closes a limit noted in the VIL-2.1.1 review: the simulation used to trust the caller about when the work was done. It applies to all eleven new actions. The older test actions are unchanged.

## The cases the brief required

| Case | Result |
|---|---|
| Two villagers, last harvest | One gets it; the other is told how much is free |
| Two bakers, ingredients for one | One bakes; the other is refused as reserved |
| Cancelled halfway | Nothing used or made; goods and station free |
| Moved to another job on the way, at work, or as it finishes | Stops, nothing used, everything free |
| Way to the oven cut off | Fails as blocked, nothing used, everything free |
| Inflated or altered results | 420 tried over all 14 kinds of work, before and after a rebuild: all refused |
| The same lies inside a save | 98 saves, all refused |
| Saved just before and just after completion | 15 bread both ways |
| Saved halfway through baking | Ends exactly like an uninterrupted run, also with a real page reload |
| Goods taken from across the village | Nothing moves until arrival |
| One item too few, for every ingredient of every action | Refused, nothing changed |

## Does everything add up?

The checks keep their own books, using the amounts in the brief, not the recipe registry. For every resource: start + made − used = now.

**3,200 mixed operations**, seed `20270110`, checked after each one. **30 simulated days** of scripted work, checked every hour.

| Resource | Mixed: start | made − used | end | 30 days: start | made − used | end |
| --- | --- | --- | --- | --- | --- | --- |
| wheat | 50 | +10 | 60 | 50 | +242 | 292 |
| flour | 35 | +10 | 45 | 35 | 0 | 35 |
| bread | 25 | +18 | 43 | 25 | +358 | 383 |
| vegetables | 59 | +21 | 80 | 59 | +120 | 179 |
| wood | 12 | −9 | 3 | 12 | −10 | 2 |
| iron ore | 15 | −10 | 5 | 15 | −10 | 5 |
| iron | 8 | −3 | 5 | 8 | −5 | 3 |
| tools | 5 | +4 | 9 | 5 | +5 | 10 |
| water | 212 | +165 | 377 | 212 | +1,919 | 2,131 |

What the land gave, by a separate count of growth and harvest:

| Source | Mixed: start + grown − taken = end | 30 days |
| --- | --- | --- |
| farm.wheat | 18 + 37 − 36 = 19 | 18 + 732 − 720 = 30 |
| farm.vegetables | 12 + 24 − 32 = 4 | 12 + 492 − 480 = 24 |
| fountain.water | 60 + 195 − 195 = 60 | 60 + 2,877 − 2,877 = 60 |

| | Mixed operations | 30 days |
|---|---|---|
| Actions, each ended once | 1,861 | 6,832 |
| Steps | 14,812 | 432,000 |
| Rebuilt from a save | 134 times | Every day, in a second run |
| Forged results refused | 39,767 | Not tried |
| Final state | `83cddb9f8d9c3c66` | `62528224ba6310b5` |
| All events | `48c3df9afa1eda02` | `ac08de1f99f21270` |

Both end identically with and without rebuilding, and in both complete runs of the suite. After every mixed operation, no source or store had more reserved than it held, and no station was over its limit. Moving goods never changed a total.

## Save version 5

Thirst and the sources are saved, so the version goes from 4 to 5.

- **Version 4 saves** keep everything and continue any action under way. Thirst and the sources get their starting values. Saves written by the real VIL-2.1.1 code at three moments ended exactly as when VIL-2.1.1 loads them.
- Damaged version 4 villagers are still refused, as VIL-2.1.1 required. Impossible source values are refused.
- **VIL-2.1.1 cannot read version 5 saves.** It refuses and keeps them.

## Speed

On an RTX 4070 Super, with nothing else running and the versions taking turns.

**Moving all twelve villagers, per frame, in ms.** Middle of three rounds of 2,400 frames.

| Speed | Version | Median | p95 | p99 | Longest, each round |
| --- | --- | --- | --- | --- | --- |
| 1x | VIL-2.1.1 | 0.00 | 0.80 | 1.00 | 11.5, 11.9, 12.1 |
| 1x | VIL-2.2 | 0.00 | 0.80 | 1.10 | 11.7, 14.0, 13.7 |
| 2x | VIL-2.1.1 | 0.00 | 0.80 | 1.00 | 5.2, 5.7, 5.4 |
| 2x | VIL-2.2 | 0.00 | 0.80 | 1.00 | 5.7, 5.3, 6.0 |
| 5x | VIL-2.1.1 | 0.30 | 0.70 | 1.00 | 4.9, 4.8, 5.0 |
| 5x | VIL-2.2 | 0.30 | 0.70 | 0.90 | 5.1, 4.7, 5.0 |
| 10x | VIL-2.1.1 | 0.20 | 1.20 | 1.70 | 5.7, 4.7, 4.9 |
| 10x | VIL-2.2 | 0.20 | 1.20 | 1.70 | 4.5, 5.3, 4.9 |

**Saving and claims.** The save has four actions under way.

| Median / p95 / longest | VIL-2.1.1 | VIL-2.2 |
| --- | --- | --- |
| Save, ms | 0.025 / 0.035 / 0.04 | 0.03 / 0.04 / 0.05 |
| Restore, ms | 0.4 / 0.52 / 0.66 | 0.4 / 0.54 / 0.76 |
| A minimal action, reserve to finish, µs | 2 / 2.5 / 5 | 2.5 / 3 / 5 |
| Reserve, average µs | 1.367 | 1.467 |
| Commit, average µs | 1.5 | 1.5 |
| Look up reserved goods, µs | 1 / 1.2 / 2 | 1 / 1.2 / 2 |
| One step, everyone idle, µs | 64.5 / 67.5 / 71.5 | 64.5 / 68 / 78.5 |
| Save size, characters | 10,368 | 10,864 |

**Production actions, in microseconds** (thousandths of a ms). Middle of three rounds.

| What | Median | p95 | Longest |
| --- | --- | --- | --- |
| harvest, reserve to finish | 4 | 5 | 9 |
| mill, reserve to finish | 4 | 5 | 8 |
| bake, reserve to finish | 4 | 5 | 8 |
| smelt, reserve to finish | 4 | 5 | 8 |
| withdraw, reserve to finish | 4 | 4 | 16 |
| test batch (existed before), reserve to finish | 4 | 5 | 10 |
| Check a recipe definition | 0.5 | 1 | 2 |
| Check whether a request could start | 1.5 | 2.5 | 3 |
| Refuse contested grain, 0 others waiting | 2 | 3 | 5 |
| Refuse contested grain, 11 others waiting | 2 | 3 | 5 |
| Refuse contested grain, 100 others waiting | 5 | 6 | 8 |
| One step, sources full | 66.8 | 68.6 | 72.6 |
| One step, sources growing | 66.6 | 70.4 | 77.8 |

A step costs the same whether the sources are full or growing. Asking for contested grain gets slower with the number of actions under way, because it adds up their claims; the queue limits keep that bounded. The save did not grow over 30 days: at most 15,163 characters in the first ten and 14,986 in the last ten.

**Drawing one frame** at 1920 × 1080, in ms: median / p95 / longest.

| Scene | VIL-2.1.1 | VIL-2.2 |
| --- | --- | --- |
| low overview | 1.7 / 2 / 2.5 | 1.7 / 1.9 / 2.6 |
| low explore | 1.8 / 2.1 / 6.5 | 1.8 / 2.1 / 2.4 |
| medium overview | 2.9 / 3.4 / 4.2 | 2.9 / 3.3 / 3.9 |
| medium explore | 2.7 / 2.9 / 3.2 | 2.6 / 3 / 3.7 |
| high overview | 3 / 3.3 / 3.7 | 2.9 / 3.2 / 3.5 |
| high overview walking | 3 / 3.8 / 4.2 | 3.1 / 3.9 / 4.2 |
| high overview walking 10x | 3.9 / 4.8 / 5.3 | 4 / 4.7 / 5.2 |
| high explore | 3 / 3.4 / 3.7 | 2.9 / 3.3 / 3.7 |
| high explore walking | 3.1 / 3.8 / 4.4 | 3.2 / 4 / 4.4 |
| high explore walking 10x | 4 / 4.8 / 5.9 | 4 / 4.7 / 7.6 |
| ultra overview | 3.8 / 4.4 / 4.7 | 3.8 / 4.5 / 4.7 |
| ultra explore | 3.7 / 4.1 / 4.7 | 3.8 / 4.2 / 4.7 |

My first drawing comparison showed Low about 1.6 times slower than before. That was the graphics card warming up on whatever was measured first. The speed test now warms up, and the difference is gone. Drawing times in earlier reviews did not have this warm-up.

## Differences from the brief

1. **Thirst did not exist.** The brief calls it an existing need, but the village had hunger, energy and social satisfaction. I added it as a fourth need, rising 5 points an hour.
2. **Eating and resting at home use the spot outside the door**, since there are no interiors. The tavern got a table station for four at its existing visitors' spot. No model was added.
3. **The fountain's old 200 water stays but cannot be withdrawn.** Water has to be collected from its new spring. Otherwise there would be two kinds of fountain water.
4. **Smelting and crafting share the one anvil**, so only one can happen at a time.
5. **The production chain test is not saved.** After a reload the action under way finishes, but the next is not sent.

## Decisions and limits

1. Rest gives its energy at the end. A rest that is broken off gives none.
2. Low energy never stops work, and nothing happens at 100 hunger or thirst. The brief excluded starvation.
3. Existing animations stand in: watering for harvesting, holding out a hand for milling, carrying bread for baking.
4. Changing a recipe makes saves with that recipe under way invalid.
5. The developer tools in the panel can still add goods and set needs directly, as before.
6. On windows narrower than about 1260 px, the panels now stop above the button bar, because the new button made it wider.
7. Tested only in headless Chrome on Windows, with one fast graphics card.

## Existing checks I changed

- Checks that compare with older versions now leave out thirst and sources, which those versions lack. The old fingerprints still match.
- Checks expecting nine stations or save version 4 now expect ten and 5. The one using thirst as an unknown need now uses another word.
- The VIL-2.1.1 stress run leaves out the new tavern table, so its random choices stay the same.
- `compare` and `costs` now compare with VIL-2.1.1 only.
- Checks that reload the page now wait until the old page has gone.

**Two failures on the way to two clean runs.** Both were in accepted checks, with the computer very busy. I changed the checks, not the village.

1. "After a reload it continues from the same moment" failed once. It counted steps by polling, so a stall made it notice late. A forced stall reproduced this: the action ended after exactly 118 steps, but was noticed after 164. It now uses the exact finishing step and allows 2 steps of difference instead of 25.
2. "A damaged save falls back to the one before it" failed once: the panel's message was "Saved" instead of the recovery message. The likely cause is the 15-second autosave replacing the message before a very slow check read it. **I could not reproduce that delay.** Recovery itself worked in 48 of 48 further tries under the same load. The check now notes the message as soon as the page has loaded.

## Files here

| File | Contents |
|---|---|
| `VIL-2.2-review.patch` | Code, checks and documents. Apply on top of `79b3574` |
| `VIL-2.2-visuals.patch` | The six new pictures |
| `verification.json` | Every check from both runs, and the two failed attempts |
| `protected-assets.json` | Fingerprints of 83 files that had to stay the same |
| `evidence/failing-first.json` | The same checks on VIL-2.1.1 and on this version |
| `evidence/recipes.json` | Every recipe and station as the running village reports them, and what each really changed |
| `evidence/accounting.json` | The mixed operations and the 30 days |
| `evidence/authority.json` | Forged results, tampered saves, physical access, sources and needs |
| `evidence/reconstruction.json` | Rebuilt worlds, migrated saves, and the real reload |
| `evidence/chain.json` | The production chain test: finished, short of flour, and interrupted |
| `evidence/performance.json` | All timings |

Pictures, in `medieval-village/docs/evidence/vil-2.2/`: [inspector](../../medieval-village/docs/evidence/vil-2.2/1-production-inspector.jpg), [harvest](../../medieval-village/docs/evidence/vil-2.2/2-chain-harvest.jpg), [milling](../../medieval-village/docs/evidence/vil-2.2/3-chain-milling.jpg), [water](../../medieval-village/docs/evidence/vil-2.2/4-chain-water.jpg), [baking](../../medieval-village/docs/evidence/vil-2.2/5-chain-baking.jpg), [finished](../../medieval-village/docs/evidence/vil-2.2/6-chain-finished.jpg).

Day, sunset, night and dawn match the accepted village to within 3 pixels.

```
git apply review/VIL-2.2/VIL-2.2-review.patch review/VIL-2.2/VIL-2.2-visuals.patch   # on 79b3574
node medieval-village/tools/verify.mjs                                              # everything
node medieval-village/tools/verify.mjs costs compare                                # speed against VIL-2.1.1
```
