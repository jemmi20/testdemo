# Medieval Village: architecture

The village is a set of plain `<script>` files that share one global, `Village`. There is no build step. ES modules are avoided because browsers refuse to load them from `file://`, and the demo has to open by double-clicking.

## Layers

Each file uses only the ones above it, apart from the exceptions noted.

| Area | Files | Job |
|---|---|---|
| Geometry toolkit | `geometry.js` | Shapes, merging, detail tiers, instancing, shared materials |
| Generators | `props.js`, `architecture.js`, `buildings.js`, `nature.js` | Parameterised objects, building pieces, whole buildings, plants |
| World data | `layout.js` | Positions, paths, stream and fields, as plain numbers |
| Ground | `terrain.js` | Height, stream banks, painted ground |
| Movement | `navigation.js` | Solid shapes, walkable grid, routes, collision |
| Places | `locations.js` | Named locations for agents |
| Characters | `character.js`, `animation.js` | One rig generator; animation clips |
| Actions | `actions.js`, `recipes.js`, `production.js` | What each action needs, claims and changes; what is made from what; the real work of the village |
| NPC state | `npc.js` | Villager data; carries out actions |
| World simulation | `people.js`, `sim-config.js`, `simulation.js`, `scheduler.js`, `save.js` | The villager roster; starting values; time, needs, resources, money and claims; turning real time into steps; saving |
| Composition | `village.js`, `villagers.js` | Builds the world; defines and draws the villagers |
| Effects | `effects.js` | Water, smoke, forge, windmill, hens, wind |
| Light | `daylight.js` | Turns simulated time into sky, sun, moon, windows and lanterns |
| Inspection | `inspector.js` | The Simulation panel |
| Rendering | `post.js`, `graphics.js` | Screen effects; presets, lights, resolution |
| Control | `input.js`, `camera.js`, `player.js`, `demo.js`, `chain.js`, `main.js` | Devices, cameras, the visitor, the scripted walk, the production chain test, the frame loop |

`npc.js` checks animation names against `animation.js`, which reads joint sizes from `character.js`. Neither gives it access to a rig or the scene.

## From parts to meshes

A generator returns a list of parts. A part is a shape, a colour and a matrix. `Geo.place()` moves a list, so lists nest: a loaf goes in a crate, the crate goes beside the bakery. `Geo.merge()` turns a list into one mesh.

A shape is a function of the detail tier (0 to 3), so the same list gives plain or finely rounded geometry. `Geo.setTier()` rebuilds everything when the graphics setting changes. Cottages use one tier less than nearer buildings. Trees, grass, crops and stones are instanced.

The part lists, rounded-box template and tiers come from Gem Rumble's `art.js`, and `post.js` is adapted from its namesake. They are copies: the two demos share no files.

## Characters

`Village.Character.create(spec)` builds every person, including the player. The spec picks from four tables: `HAIR`, `HATS`, `WEAR` and `HELD`, plus colours, beard, mood and size. All rigs have the same ten joints: torso, head, two per arm and two per leg.

To add a look, add an entry to a table. To add an animation, register a function that sets target angles; rigs ease towards them, so clips blend:

```js
Village.Animation.add('knead', (pose, t) => { pose.armL = pose.armR = [-0.9 + Math.sin(t * 5) * 0.2, 0.1]; });
```

## Locations

`Village.Locations.list()` returns 13 frozen records:

```js
{ id: 'loc.bakery', type: 'bakery', name: 'Bakery',
  position: { x, y, z },             // the building
  interaction: { x, y, z, facing },  // where to stand to use it
  access: { x, y, z },               // where to walk to
  work: { x, y, z, facing } }        // where staff stand, or null to use interaction
```

## World simulation

`Village.Simulation` is the only authority on time, needs, resources and money. It never touches Three.js, the page, storage, the wall clock or random numbers, so it runs in plain Node.

```
Future AI -> checked operations -> simulation state -> daylight, panel, saving
          -> action requests    -> Village.Agents   -> character drawing
```

| Who owns it | What |
|---|---|
| `Simulation` | Clock, pause, speed, need rates, needs, inventories, crops and spring water, coins, each villager's home and workplace. Also action numbers, what each action under way is authorized to do, reserved goods, who is using each station, and whether an action's results were applied |
| `Agents` | Where each villager stands, what they are doing, their action queue |
| `Actions`, `Recipes` | Definitions, which never change while running |
| `People` | Ids, names and occupations, which never change |

`Agents` asks the simulation for workplaces instead of keeping a copy. It has no clock of its own: it moves only when the simulation takes a step.

```js
const sim = Village.app.sim;
sim.snapshot();                    // a copy of everything: time, settings, villagers, locations, totals
sim.villager('npc.baker');         // needs, inventory, currency, homeLocationId, workplaceLocationId
sim.transferResource('loc.farm', 'npc.baker', 'resource.wheat', 5);  // { ok: true }
sim.transferCurrency('npc.baker', 'npc.guard', 999);                 // { ok: false, reason: 'not_enough' }
sim.addResource(owner, resource, n);     // the only ways to create
sim.removeResource(owner, resource, n);  // or destroy goods
sim.setNeed('npc.guard', 'energy', 50);
sim.setWorkplace('npc.baker', 'loc.forge');  // or null; for development
sim.configure({ speed: 5, paused: false });
```

Every reading is a copy, so changing it has no effect. Every operation checks everything first, and a refused one changes nothing. Quantities are whole numbers, and only villagers hold coins. Operations also work while time is paused.

**Time.** The clock is one whole number that counts fixed steps: ten per simulated minute. The same start and the same operations at the same steps always give the same state. [Timing](#timing) explains how real time becomes steps.

**Needs** are hunger, thirst, energy and social satisfaction, each 0 to 100. Hunger and thirst rise, and high is bad. The other two fall, and high is good. Nothing happens at the ends of the scale: there is no illness or starvation, and low energy does not stop work.

**Starting values** are all in `sim-config.js`. Homes and workplaces are in `people.js`, and are checked against the location registry at start-up.

### Timing

```
real time: frame times, tab hidden or shown
   |
Scheduler: settles what is owed, limits work per frame
   |
Simulation: pause, speed, progress, debt -> one fixed step at a time
   |-- 1. clock and needs
   |-- 2. villagers: movement, collision, timers, action events
   |      and results, applied all at once when an action completes
   v
copies: drawing, daylight, panel, saves
```

| Domain | Runs on | Stops when paused |
|---|---|---|
| World: clock, needs | Simulation steps | Yes |
| Villagers: walking, timers, queues, events | The same steps, 0.1 s of villager time each | Yes |
| Presentation: camera, visitor, panel, water, smoke, leaves, windmill, hens | Real time | No |

A step never changes size. Speed only decides how many steps a second of real time buys, so a villager takes the same steps, hits the same walls and finishes at the same step at 1× and 10×. Each step moves villagers in two slices of 0.05 s, about 7 cm, so nobody can pass through a wall.

Villagers are drawn between their last two steps, using `time().between`. That is only for smooth pictures; nothing reads it back. Their gestures play at normal pace at any speed and freeze when paused. The visitor moves in real time and villagers walk around them, so in Explore the visitor's position is an input to the simulation.

**From real time to steps.** The simulation keeps two whole numbers: `progress`, the part of a step gathered so far, and `debt`, whole steps owed but not yet run. Real time arrives as whole microseconds, so nothing is lost to rounding.

| Situation | What happens |
|---|---|
| Normal frame | Its length is owed and run |
| Page freezes, up to 30 seconds | All of it is owed, and paid back over the next frames |
| Paused | Nothing is owed. Steps already owed wait until you resume |
| Tab hidden, page frozen by the browser, or closing | Time counts up to that moment, then stops |
| Gap over 30 seconds between frames | Treated as sleep: skipped, and counted in `scheduler.stats()` |

**Limits per frame.** Steps stop after 4 ms. A slow frame may use a quarter of its own length, up to 12 ms, and never more than 200 steps. The limit is checked between steps, so one unusually slow step, such as many villagers planning routes at once, can overrun it.

**Changing speed or pausing** first charges the time already gone by at the old setting. Every change does this, whoever makes it.

**Sleep cannot be detected for certain.** Browsers do not announce it. Some stop their clock during sleep, so there is no gap to see. Others show one long gap, which looks the same as a frozen page. Thirty seconds is the dividing line: a shorter sleep is caught up, and a longer freeze is skipped.

If 30 simulated days are ever owed at once, further time is refused and counted as skipped.

### Making and using goods

[RECIPES.md](RECIPES.md) lists every recipe, station and amount, and how to add one.

```
farm crops -> harvest -> farm store -> carried -> windmill store -> mill -> carried -+
fountain   -> collect water ---------------------> carried --------------------------+-> bakery store -> bake -> bread -> eaten
```

- **Every change is an action's result**, applied by `sim.actions.commit` when the work is done. There is no second route and nothing refills by itself, so the chain stops when an ingredient runs out.
- **Recipes are plain data** in `recipes.js`. `production.js` turns them into actions. The simulation works out inputs and outputs from the recipe when the action reserves them.
- **Recipes use the storage of the place where the work is done.** Goods move between places only when a villager takes them (`withdraw`), walks, and leaves them (`deposit`). Collected water is carried by the person who collected it.

**Sources.** Ripe wheat, ripe vegetables and spring water are sources: `sim.sources()` lists them with their place, stock, limit, amount reserved and progress to the next unit. One unit comes back every fixed number of steps, up to the limit, so growth stops while paused and is the same at every speed. Only an action can take from a source, and nothing can be put into one. Actions reserve from sources exactly as from a store, so two villagers can never harvest the same grain. Goods in a source are not in `sim.totals()` until collected. Wood and iron ore have no source: they are finite.

**Who may do it.** A recipe names the occupations and workplaces it accepts, and both must match. This is checked when asked, again on every step, and a last time by the simulation as the results are applied. Otherwise the reason is `wrong_occupation` or `wrong_workplace`. Moving someone to another job stops recipe work they are no longer eligible for. Eating, drinking, resting, collecting water and moving goods are open to everyone.

**Proof of work.** These actions also need a witness. When asked to apply results, the simulation asks `Village.Agents` whether that villager is in place and the time is up. If not, it refuses with `not_finished` or `not_in_place`. This closes the gap left in VIL-2.1.1 for all real work. The two test actions do not have it.

**The production chain test** (`chain.js`) sends eleven ordinary requests, one after another. It compares every inventory and need just before and after each result with what the action reported, and stops at the first failure. It is a fixed script for development, not a decision-maker.

### Saving

`Village.SaveStore` keeps three entries in the browser's local storage:

| Entry | Contents |
|---|---|
| `medieval-village-sim` | The latest save: format, save version, time and the whole state |
| `medieval-village-sim-backup` | The good save before it |
| `medieval-village-sim-refused` | A copy of the last save that could not be used |

A save holds two parts, written together:

| Part | Contents |
|---|---|
| `state` | Clock, settings, needs, goods, sources with their part-grown progress, coins, homes and workplaces |
| `runtime` | For each villager: position, facing, gesture, current action with its progress and route, queue, last result. Then reserved goods, station use, what each action under way is authorized to do, and the next action number |

It saves every 15 seconds, when the page is hidden or closed, after a reset, and when you press **Save now**. Each write is read back to confirm it. A save loads only if every value in it is valid. Otherwise the village uses the backup, then the starting values, and says so in the panel. If the refused text cannot be copied, autosave stays off until you press **Save now**. If another tab has saved since, autosave stops instead of overwriting it.

A restored village carries on exactly as if it had never stopped, down to the same part of the same step. Routes are saved whole, because a new route from the same spot can differ slightly. Heights are worked out again. Not saved: the half-drawn position between two steps, the camera and visitor, and whether the **Scripted walk** button was on. Its villagers still finish their walk. The production chain test is not saved either: the action under way finishes, and the next is not sent.

Both parts must be there. A save without its villagers is refused; only the migrations below may supply them. Everything is checked and made ready before anything is replaced, so a refused save never touches the running village.

The two parts must also agree. Every action under way must have one authorization, identical to what its definition gives. Every reservation must belong to an action under way and match its definition exactly; nothing can be reserved twice over, no station can hold too many, positions must be walkable, and routes must lead to the right place. If only the villagers' part is damaged and there is no usable backup, goods, needs and time are kept and villagers start over from their usual places. Action numbers then carry on after the highest one found in the save.

| Save version | From | When loaded now |
|---|---|---|
| 1 | VIL-1 | Starts exactly on its saved step, then as version 2 |
| 2 | VIL-1.1 | Everything kept; villagers start from their usual places, as they did then |
| 3 | VIL-2.1 | Continues exactly. Authorizations are rebuilt from the definitions, and only if what each action had reserved matches its definition exactly. Otherwise the villagers' part is refused |
| 4 | VIL-2.1.1 | Continues exactly. Thirst and the sources did not exist, so they get their starting values |
| 5 | VIL-2.2 | Continues exactly |

The original of an upgraded save becomes the backup at the next save. Older versions of the village cannot read newer saves.

When the saved shape changes again, raise `SCHEMA` in `simulation.js` and add a step to `UPGRADE` in `save.js`. Changing what an existing action reserves also makes saves with that action under way invalid, so treat it the same way.

### Day and night

`daylight.js` blends between a short table of light settings. From 9:30 to 15:30 it uses exactly the original VIL-0 values. It changes only colours and strengths, so nothing is rebuilt. Sun and moon share one light, which swaps while its strength is zero. Six lantern lights always exist and are dark by day; Medium uses three and Low none, though windows and lanterns glow on every setting.

## NPC action interface

`Village.Agents` holds plain data and never touches Three.js, the scene or the renderer. The checks load it with no scene at all to prove it.

```js
const job = Village.Agents.request('npc.baker', { type: 'move_to', location: 'loc.fountain' });
// { id: 'job.1', npc: 'npc.baker', status: 'queued', reason: null, action: {…} }

Village.Agents.job(job.id).status;       // queued, running, done, failed or cancelled
Village.Agents.snapshot('npc.baker');    // a copy: id, name, occupation, workplace, spawn, position, facing, animation, job
Village.Agents.inspect('npc.baker');     // a copy: current action with stage, progress, reservations and station; queue; last result
Village.Agents.cancel('npc.baker', job.id);  // one action, or everything without an id
Village.Agents.onEvent(e => {});         // started, replanned, done, failed, cancelled; e.step is the simulation step
Village.Agents.onStage(e => {});         // every move from one stage to the next
Village.Agents.actions();                // every action and what it needs
```

| Action | Needs |
|---|---|
| `move_to` | `location` (an id) or `position` (`{ x, z }`) |
| `face` | `facing` in radians, or `toward` (an NPC or location id) |
| `play` | `animation`, and optional `seconds` |
| `wait` | `seconds` |
| `work` | A workplace. Walks to its working spot and starts the usual animation |
| `harvest` | `recipe` (`recipe.harvest_wheat` or `recipe.harvest_vegetables`) |
| `mill`, `bake`, `smelt`, `craft`, `collect_water` | Nothing: each has one recipe |
| `eat` | `food` (`resource.bread` or `resource.vegetables`). Optional `from`: `carried` (usual) or `place` |
| `drink` | Nothing. Optional `from`, as above |
| `rest` | Optional `seconds`, 30 if left out |
| `deposit`, `withdraw` | `location` (one of the six with storage), `resource` and `quantity` |
| `test_batch` | Optional `station`. Development only, see below |
| `test_station` | `station` and `seconds`. Development only |

The recipe actions, `eat`, `drink` and `rest` also take an optional `station`; without one, the usual one is used, and eating, drinking and resting happen at home. What was left out is written into the action when it is accepted, so it cannot change later.

`Village.Agents.preview(id, action)` says whether an action could start now and why not, without asking for it. A bad request returns `rejected` with a reason and changes nothing. A new request replaces the current one unless you pass `{ replace: false }`, which queues it, up to 32 for each villager. Requests made while paused wait for the next step.

### Life of an action

```
requested -> validated -> reserved -> navigating -> executing -> committing -> completed
                 |            |            |             |            |
                 +------------+------------+-------------+------------+--> failed
```

| Stage | Meaning |
|---|---|
| `requested` | The request itself is valid. Waiting its turn. If it cannot be done when that comes, it fails from here |
| `validated` | Its turn has come, and it can be done now |
| `reserved` | The goods and station it needs are set aside, all or none |
| `navigating` | Walking there and turning the right way. Skipped if there is nowhere to go |
| `executing` | Doing it. Only this stage counts towards the duration, in simulation steps |
| `committing` | Its results are being applied |
| `completed`, `failed`, `cancelled` | Over. Everything it reserved is free |

Any action can be cancelled before `committing`, unless its definition says it cannot be interrupted once under way. `status` is a short form: `queued`, `running`, `done`, `failed` or `cancelled`. When an action fails, the next in the queue starts.

### Reserving goods and stations

Reserved goods stay in their owner's stock. Nothing else can take them: transfers, removals and other actions see only the rest, and are refused with `reserved`. `sim.reserved(owner)` lists them.

A station is a working place inside a location, with a limit on how many can use it at once. All ten are listed in `sim-config.js`, with their type, the actions they support and their limit. They have no models of their own; people stand at the location's working spot, or at its visitors' spot for the tavern table. `sim.stations()` shows who is using each. The place is held from `reserved` until the end, including the walk.

**Nobody waits for a busy station or for goods.** The action fails at once with `station_busy`, `reserved` or `not_enough`, and says who has it or how much is free. When two villagers ask in the same step, the one earlier in `people.js` wins, so the result is always the same.

If the simulation's goods are replaced by a reset or import, actions that had reserved some fail with `goods_replaced`.

### What an action is authorized to do

When goods and station are reserved, the simulation works out what the action may do from its definition and keeps it as a frozen record: action number, villager, kind of action, inputs, outputs and who gets them, need changes, and station. The caller passes only the request, never a list of results. The record is saved, and goes when the action ends.

`sim.actions.commit(id)` applies that record and nothing else. A caller may add what it believes it is finishing, such as `{ actor, outputs }`. One difference from the record and the call is refused with `not_authorized`, changing nothing.

For real work, the simulation also asks for [proof](#making-and-using-goods) that the villager is in place and has finished. The test actions have none: for them, `Village.Agents` alone decides when to commit.

### Applying results once

`sim.actions.commit` uses up what the action reserved, makes its outputs, changes the villager's needs, frees the station and marks the action settled. It builds the new state beside the old one and swaps it in with one assignment. A refusal or error before that leaves everything as it was, and the action fails. After it, the action counts as complete whatever else goes wrong. `done` is announced only afterwards.

Every action has a number that is never used again, even after a reload or reset. Only waiting and running actions can commit, and only once. Finished numbers are forgotten, and a forgotten number can do nothing, so there is no list of finished actions to grow.

A sender that may repeat itself can pass `{ ticket: n }`, a number that rises with each request to the same villager. A repeated or older ticket is refused with `duplicate_request`. One number per villager is saved.

| Kept | How much |
|---|---|
| Queue | 32 actions for each villager |
| Finished actions, for `job()` and `action()` | About the last 200, while running. Not saved |
| Last result | One for each villager, saved |
| Next action number, tickets | One, and one for each villager, saved |

### Adding an action

```js
Village.Actions.define('sweep', {
  needs: 'nothing', station: 'station.forge.anvil', seconds: 8, gesture: () => 'wave',
  target: (action, world) => ({ at: world.station('station.forge.anvil').anchor, share: 'station', facing: 0 }),
  inputs: [{ owner: 'loc.forge', resource: 'resource.wood', quantity: 1 }],
  outputs: [{ owner: 'actor', resource: 'resource.tools', quantity: 1 }],
  changes: { energy: -2 },
});
```

`actions.js` lists every field. The definition keeps its own frozen copy of the lists. An action can only use and make what its definition lists. Define it before the save is loaded, or a save that contains it is refused.

To make something new, add a recipe instead: see [RECIPES.md](RECIPES.md).

`test_batch` and `test_station` exist to show all this working. The batch turns 2 wheat from the windmill and 1 water from the fountain into 1 wood, which is no real recipe.

### Work

`work` always looks up the current workplace, never where the villager started. Without one, the request is refused with `no_workplace`. If the workplace changes while someone is walking there, they turn towards the new one as part of the same action and a `replanned` event is sent. If it is taken away, the action fails with `no_workplace`. Someone already settled at work stays until the next `work` request. If the spot is taken, they stand beside it.

This, with the simulation's operations, is where a local LLM would connect: read snapshots and locations, send an action, wait for the event. There is no model, decision-making, dialogue or memory in the demo today. Needs rise and fall, but nothing acts on them. Villagers idle where they start. The **Scripted walk** button runs the fixed list in `demo.js`.

## Frame order

`main.js` builds the villagers before loading the save, which then puts them back where they were. Each frame it runs input, the scheduler (clock, needs, then villagers), player, daylight, effects, character drawing, camera, then rendering. Effects run from the clock alone, so they carry on whatever the villagers do.

## Movement

Solid things are boxes and circles in `navigation.js`, separate from the visible models. Routes use A* on a 0.25 m grid and prefer paths. The cost of each grid square is worked out once and kept. The bridge is a raised deck with its own height curve; the stream and steep banks are blocked. If two villagers block each other for a second, they find a new route and may briefly overlap while squeezing past.
