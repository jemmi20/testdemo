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
| NPC state | `npc.js` | Villager data and the action interface |
| World simulation | `people.js`, `sim-config.js`, `simulation.js`, `scheduler.js`, `save.js` | The villager roster; starting values; time, needs, resources and money; turning real time into steps; saving |
| Composition | `village.js`, `villagers.js` | Builds the world; defines and draws the villagers |
| Effects | `effects.js` | Water, smoke, forge, windmill, hens, wind |
| Light | `daylight.js` | Turns simulated time into sky, sun, moon, windows and lanterns |
| Inspection | `inspector.js` | The Simulation panel |
| Rendering | `post.js`, `graphics.js` | Screen effects; presets, lights, resolution |
| Control | `input.js`, `camera.js`, `player.js`, `demo.js`, `main.js` | Devices, cameras, the visitor, the scripted walk, the frame loop |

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
| `Simulation` | Clock, pause, speed, need rates, needs, inventories, coins, each villager's home and workplace |
| `Agents` | Where each villager stands, what they are doing, their action queue |
| `People` | Ids, names and occupations, which never change |

`Agents` asks the simulation for workplaces instead of keeping a copy. It has no clock of its own: it moves only when the simulation takes a step. Positions and actions are not saved, so after a reload everyone is back where they start.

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
   |      (goods and coins change only through operations, between steps)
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

### Saving

`Village.SaveStore` keeps three entries in the browser's local storage:

| Entry | Contents |
|---|---|
| `medieval-village-sim` | The latest save: format, save version, time and the whole state |
| `medieval-village-sim-backup` | The good save before it |
| `medieval-village-sim-refused` | A copy of the last save that could not be used |

It saves every 15 seconds, when the page is hidden or closed, after a reset, and when you press **Save now**. Each write is read back to confirm it. A save loads only if every value in it is valid. Otherwise the village uses the backup, then the starting values, and says so in the panel. If the refused text cannot be copied, autosave stays off until you press **Save now**. If another tab has saved since, autosave stops instead of overwriting it.

This is save version 2. It adds `progress` and `debt`, so a restored village carries on from the same part of the same step. Version 1 saves are upgraded when loaded, starting exactly on their saved step; the original becomes the backup at the next save. VIL-1 itself cannot read version 2.

When the saved shape changes again, raise `SCHEMA` in `simulation.js` and add a step to `UPGRADE` in `save.js`.

### Day and night

`daylight.js` blends between a short table of light settings. From 9:30 to 15:30 it uses exactly the original VIL-0 values. It changes only colours and strengths, so nothing is rebuilt. Sun and moon share one light, which swaps while its strength is zero. Six lantern lights always exist and are dark by day; Medium uses three and Low none, though windows and lanterns glow on every setting.

## NPC action interface

`Village.Agents` holds plain data and never touches Three.js, the scene or the renderer. The checks load `npc.js` with no scene at all to prove it.

```js
const job = Village.Agents.request('npc.baker', { type: 'move_to', location: 'loc.fountain' });
// { id: 'job.1', npc: 'npc.baker', status: 'queued', reason: null, action: {…} }

Village.Agents.job(job.id).status;       // queued, running, done, failed or cancelled
Village.Agents.snapshot('npc.baker');    // a copy: id, name, occupation, workplace, spawn, position, facing, animation, job
Village.Agents.onEvent(e => {});         // started, replanned, done, failed, cancelled; e.step is the simulation step
Village.Agents.actions();                // every action and what it needs
```

| Action | Needs |
|---|---|
| `move_to` | `location` (an id) or `position` (`{ x, z }`) |
| `face` | `facing` in radians, or `toward` (an NPC or location id) |
| `play` | `animation`, and optional `seconds` |
| `wait` | `seconds` |
| `work` | A workplace. Walks to its working spot and starts the usual animation |

A bad request returns `rejected` with a reason and changes nothing. A new request replaces the current one unless you pass `{ replace: false }`, which queues it. Requests made while paused wait for the next step.

**Work** always looks up the current workplace, never where the villager started. Without one, the request is refused with `no_workplace`. If the workplace changes while someone is walking there, they turn towards the new one as part of the same action and a `replanned` event is sent. If it is taken away, the action fails with `no_workplace`. Someone already settled at work stays until the next `work` request. If the spot is taken, they stand beside it.

This, with the simulation's operations, is where a local LLM would connect: read snapshots and locations, send an action, wait for the event. There is no model, decision-making, dialogue or memory in the demo today. Needs rise and fall, but nothing acts on them. Villagers idle where they start. The **Scripted walk** button runs the fixed list in `demo.js`.

## Frame order

`main.js` runs input, the scheduler (clock, needs, then villagers), player, daylight, effects, character drawing, camera, then rendering. Effects run from the clock alone, so they carry on whatever the villagers do.

## Movement

Solid things are boxes and circles in `navigation.js`, separate from the visible models. Routes use A* on a 0.25 m grid and prefer paths. The bridge is a raised deck with its own height curve; the stream and steep banks are blocked. If two villagers block each other for a second, they find a new route and may briefly overlap while squeezing past.
