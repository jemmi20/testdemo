# Recipes, stations and sources

What the village can make, where, by whom, and from what. The numbers are development balance: change them in `src/recipes.js` and `src/sim-config.js`, not elsewhere.

## Recipes

| Recipe | Action | Station | Who | Uses | Makes | Time | Energy |
|---|---|---|---|---|---|---|---|
| `recipe.harvest_wheat` | `harvest` | Crop rows | Farmer at the farm | 3 ripe wheat | 3 wheat in the farm store | 15 s | 3 |
| `recipe.harvest_vegetables` | `harvest` | Crop rows | Farmer at the farm | 2 ripe vegetables | 2 vegetables in the farm store | 12 s | 2 |
| `recipe.mill_wheat` | `mill` | Millstone | Farmer at the farm or windmill | 2 wheat | 2 flour | 20 s | 3 |
| `recipe.bake_bread` | `bake` | Oven | Baker at the bakery | 2 flour, 1 water | 3 bread | 30 s | 4 |
| `recipe.smelt_iron` | `smelt` | Anvil | Blacksmith at the forge | 2 iron ore, 1 wood | 1 iron | 25 s | 5 |
| `recipe.craft_tools` | `craft` | Anvil | Blacksmith at the forge | 2 iron, 1 wood | 1 tools | 30 s | 5 |
| `recipe.collect_water` | `collect_water` | Water collection | Anyone | 3 spring water | 3 water, carried | 8 s | 1 |

- One second is one simulated minute at 1×. Walking there is extra.
- Unless noted, goods come from and go to the station's own storage.
- **Wren the farmer is also the miller.** No villager was added.
- Smelting and tool making share the forge's one anvil, so only one can happen at a time.

## Eating, drinking, resting, moving goods

| Action | Uses | Effect | Time | Where |
|---|---|---|---|---|
| `eat` bread | 1 bread | Hunger −35 | 8 s | Home or tavern |
| `eat` vegetables | 1 vegetables | Hunger −20 | 8 s | Home or tavern |
| `drink` | 1 water | Thirst −40 | 4 s | Home or tavern |
| `rest` | Nothing | Energy +0.5 a second, given at the end | 30 s unless told otherwise | Home or tavern |
| `withdraw` | Goods in a store | Now carried | 2 s | Bakery, forge, tavern, market stall, farm, windmill |
| `deposit` | Goods carried | Now in that store | 2 s | The same six |

Food and water come from what the villager carries, or with `from: 'place'` from the tavern's store. Breaking off any of these uses nothing and changes nothing.

## Stations

| Station | Type | Place | At once | Actions |
|---|---|---|---|---|
| Crop rows | `crops` | Farm | 2 | `harvest` |
| Millstone | `millstone` | Windmill | 1 | `mill` |
| Oven | `oven` | Bakery | 1 | `bake` |
| Anvil | `anvil` | Forge | 1 | `smelt`, `craft` |
| Water collection | `water` | Fountain | 2 | `collect_water` |
| Table | `table` | Tavern | 4 | `eat`, `drink`, `rest` |
| Resting place, one in each of 4 cottages | `home` | Cottage | 2 or 3 | `eat`, `drink`, `rest` |

## Sources

| Source | Place | Starts with | Limit | One more every |
|---|---|---|---|---|
| `source.farm.wheat` | Farm | 18 | 30 | 40 simulated minutes |
| `source.farm.vegetables` | Farm | 12 | 24 | 60 simulated minutes |
| `source.fountain.water` | Fountain | 60 | 60 | 2 simulated minutes |

Wood and iron ore have no source. When they run out, the forge stops.

## Adding a recipe

```js
Village.Recipes.define('recipe.bake_pie', {
  name: 'Bake a pie', action: 'bake', station: 'oven',
  who: { occupations: ['baker'], workplaces: ['loc.bakery'] },   // or null for anyone
  inputs: [{ resource: 'resource.flour', quantity: 1, from: 'place' }, { resource: 'resource.vegetables', quantity: 2, from: 'place' }],
  outputs: [{ resource: 'resource.bread', quantity: 1, to: 'place' }],
  seconds: 40, energy: 4, animation: 'carry',
});
```

- `from` is `place`, `actor` or a source id. `to` is `place` or `actor`.
- Put it in `recipes.js`. A recipe with a mistake stops the page from starting and says what is wrong.
- When an action has more than one recipe, requests must name one.
- A new kind of action also needs adding to the list in `production.js` and to a station in `sim-config.js`.
- **Changing an existing recipe makes saves with that recipe under way invalid**, because the save no longer matches what was authorized. Finish the work first, or add a migration.
