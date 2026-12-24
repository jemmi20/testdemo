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
| Composition | `village.js`, `villagers.js` | Builds the world; defines and draws the villagers |
| Effects | `effects.js` | Water, smoke, forge, windmill, hens, wind |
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
  access: { x, y, z } }              // where to walk to
```

## NPC action interface

`Village.Agents` holds plain data and never touches Three.js, the scene or the renderer. The checks load `npc.js` with no scene at all to prove it.

```js
const job = Village.Agents.request('npc.baker', { type: 'move_to', location: 'loc.fountain' });
// { id: 'job.1', npc: 'npc.baker', status: 'queued', reason: null, action: {…} }

Village.Agents.job(job.id).status;       // queued, running, done, failed or cancelled
Village.Agents.snapshot('npc.baker');    // a copy: id, name, occupation, workplace, position, facing, animation, job
Village.Agents.onEvent(e => {});         // started, done, failed, cancelled
Village.Agents.actions();                // every action and what it needs
```

| Action | Needs |
|---|---|
| `move_to` | `location` (an id) or `position` (`{ x, z }`) |
| `face` | `facing` in radians, or `toward` (an NPC or location id) |
| `play` | `animation`, and optional `seconds` |
| `wait` | `seconds` |
| `work` | Nothing. Returns to the starting spot and usual animation |

A bad request returns `rejected` with a reason and changes nothing. A new request replaces the current one unless you pass `{ replace: false }`, which queues it.

This is where a local LLM would connect: read snapshots and locations, send an action, wait for the event. There is no model, decision-making, dialogue or memory in the demo today. Villagers idle where they start. The **Scripted walk** button runs the fixed list in `demo.js`.

## Frame order

`main.js` runs input, player, NPC state, effects, character drawing, camera, then rendering. Effects run from the clock alone, so they carry on whatever the villagers do.

## Movement

Solid things are boxes and circles in `navigation.js`, separate from the visible models. Routes use A* on a 0.25 m grid and prefer paths. The bridge is a raised deck with its own height curve; the stream and steep banks are blocked. If two villagers block each other for a second, they find a new route and may briefly overlap while squeezing past.
