// Every kind of action a villager can be asked to do, as plain definitions.
// Village.Agents carries them out; nothing here moves anyone, touches goods or
// draws. An animation name is only a hint for whoever does the drawing.
//
//   Village.Actions.define('sweep', { needs: 'nothing', seconds: 8, gesture: () => 'wave' })
//
// A definition may hold:
//   needs        what it takes, in words
//   parameters   { name: { is: a kind below, optional, bad: the reason given when it is wrong } }
//   check        (action, world, actor) -> a reason to refuse the request, or null: rules
//                between parameters, and who may do it
//   ready        (action, world, actor) -> a reason why it cannot start now, or null
//   target       (action, world, actor) -> where to go, or null to stay:
//                { at, share, facing, place }. at: a point. share: stand beside whoever is
//                there ('standing'), whoever works there ('working'), or whoever is there or
//                on their way ('station'). facing: radians
//   follows      go to the new workplace if it changes on the way
//   station      a station id, or (action) -> id. One place at it is held until the end
//   inputs       goods used up, and outputs: goods made. Lists of { owner, resource,
//                quantity }, or (action) -> list. 'actor' means the villager doing it.
//                These lists are the only goods an action may use or make
//   changes      { need: amount } added to the villager's needs at the end
//   fill         (action, world, actor): write out settings that were left out, so the stored action says everything
//   valid        (action) -> what is wrong between its own settings, or null. Asked again when a save is loaded
//   eligible     (action, { occupation, workplace }) -> a reason this villager may not do it, or null. Asked
//                when requested, while it is under way, and again before its results are applied
//   proof        its results are applied only once the villager is in place and the time is up
//   seconds      how long it takes once in position, or (action) -> seconds
//   interruptible  false: cannot be cancelled once it is under way
//   gesture      (action, actor) -> an animation name. keep: leave it playing afterwards
//   testing      true for development only
Village.Actions = (() => {
  const all = new Map(), LONGEST = 1e6, plain = o => o !== null && typeof o === 'object' && !Array.isArray(o), number = Number.isFinite;
  // world: lookups supplied by Village.Agents.
  const KINDS = {
    place: (v, world) => typeof v === 'string' && !!world.location(v), station: (v, world) => typeof v === 'string' && !!world.station(v), target: (v, world) => typeof v === 'string' && !!world.spot(v),
    point: v => plain(v) && number(v.x) && number(v.z) && Math.abs(v.x) < 1e4 && Math.abs(v.z) < 1e4, angle: v => number(v) && Math.abs(v) < 1e4, seconds: v => number(v) && v > 0 && v <= LONGEST, clip: (v, world) => world.clips().includes(v),
    recipe: (v, world) => typeof v === 'string' && !!world.recipe(v), resource: (v, world) => typeof v === 'string' && world.resource(v), count: v => Number.isSafeInteger(v) && v > 0 && v <= 1000, choice: (v, world, p) => p.of.includes(v),
  };
  const FIELDS = ['needs', 'parameters', 'check', 'ready', 'target', 'follows', 'station', 'inputs', 'outputs', 'changes', 'seconds', 'interruptible', 'gesture', 'keep', 'testing', 'fill', 'valid', 'eligible', 'proof'];
  // Definitions keep their own frozen copy of every list, so changing the original afterwards changes nothing.
  const own = v => Array.isArray(v) ? Object.freeze(v.map(own)) : plain(v) ? Object.freeze(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, own(x)]))) : v;
  function define(type, def) {
    if (typeof type !== 'string' || !/^[a-z][a-z0-9_]{0,39}$/.test(type)) throw Error('Bad action name'); if (all.has(type)) throw Error('Action already defined: ' + type); const wrong = Object.keys(def).find(k => !FIELDS.includes(k)); if (wrong) throw Error(`Unknown part of action ${type}: ${wrong}`);
    for (const [k, p] of Object.entries(def.parameters || {})) if (k === 'type' || !KINDS[p.is]) throw Error(`Bad parameter of action ${type}: ${k}`);
    for (const k of ['inputs', 'outputs']) if (def[k] && typeof def[k] !== 'function' && !(Array.isArray(def[k]) && def[k].every(g => plain(g) && typeof g.owner === 'string' && typeof g.resource === 'string' && Number.isSafeInteger(g.quantity) && g.quantity > 0))) throw Error(`Bad ${k} of action ${type}`);
    if (def.seconds !== undefined && typeof def.seconds !== 'function' && !KINDS.seconds(def.seconds)) throw Error('Bad seconds of action ' + type); const d = Object.freeze({ interruptible: true, ...def, ...Object.fromEntries(['inputs', 'outputs', 'changes'].filter(k => def[k]).map(k => [k, own(def[k])])), type, parameters: own({ ...def.parameters }) }); all.set(type, d); return d;
  }
  // Takes a request apart. Gives { action: a clean copy } or { reason }.
  function parse(raw, world) {
    const def = plain(raw) && typeof raw.type === 'string' ? all.get(raw.type) : null; if (!def) return { reason: 'unknown_action' }; const action = { type: raw.type };
    for (const k of Object.keys(raw)) { const p = Object.hasOwn(def.parameters, k) ? def.parameters[k] : null, v = raw[k]; if (k === 'type' || v === undefined) continue; if (!p) return { reason: 'unknown_parameter' }; if (!KINDS[p.is](v, world, p)) return { reason: p.bad }; action[k] = p.is === 'point' ? { x: v.x, z: v.z } : v; }
    for (const [k, p] of Object.entries(def.parameters)) if (!p.optional && !Object.hasOwn(action, k)) return { reason: p.bad }; return { action };
  }
  const value = (v, ...given) => typeof v === 'function' ? v(...given) : v;
  // What an action claims and changes, with 'actor' replaced by the villager's id.
  function terms(action, actor) { const d = all.get(action.type), list = l => (value(l, action) || []).map(g => ({ owner: g.owner === 'actor' ? actor : g.owner, resource: g.resource, quantity: g.quantity })); return { inputs: list(d.inputs), outputs: list(d.outputs), needs: { ...value(d.changes, action) }, station: value(d.station, action) || null }; }
  const seconds = action => value(all.get(action.type).seconds, action) || 0;

  define('move_to', { needs: 'location (a location id) or position ({ x, z })', parameters: { location: { is: 'place', optional: true, bad: 'unknown_location' }, position: { is: 'point', optional: true, bad: 'bad_position' } }, check: a => a.location || a.position ? null : 'bad_position',
    target: (a, world) => { if (!a.location) return { at: a.position, facing: null }; const l = world.location(a.location); return { at: l.access, share: 'standing', facing: l.interaction.facing }; } });
  define('face', { needs: 'facing (radians), or toward (an NPC or location id)', parameters: { facing: { is: 'angle', optional: true, bad: 'bad_target' }, toward: { is: 'target', optional: true, bad: 'bad_target' } }, check: a => a.toward || a.facing !== undefined ? null : 'bad_target',
    target: (a, world, actor) => { const to = a.toward && world.spot(a.toward), me = world.spot(actor); return { facing: to ? Math.atan2(to.x - me.x, to.z - me.z) : a.facing }; } });
  define('play', { needs: 'animation (a clip name) and optional seconds', parameters: { animation: { is: 'clip', bad: 'unknown_animation' }, seconds: { is: 'seconds', optional: true, bad: 'bad_duration' } }, seconds: a => a.seconds, gesture: a => a.animation, keep: a => a.seconds === undefined });
  define('wait', { needs: 'seconds', parameters: { seconds: { is: 'seconds', bad: 'bad_duration' } }, seconds: a => a.seconds });
  define('work', { needs: 'nothing: go to the assigned workplace and do the usual job', check: (a, world, actor) => world.workplace(actor) ? null : 'no_workplace', ready: (a, world, actor) => world.location(world.workplace(actor)) ? null : 'no_workplace', follows: true, gesture: (a, actor, usual) => usual, keep: true,
    target: (a, world, actor) => { const place = world.workplace(actor), l = world.location(place); if (!l) return null; const s = l.work || l.interaction; return { at: s, share: 'working', facing: s.facing, place }; } });

  // ---------- development only ----------
  // Made-up actions that show claims, stations and results working. They are not recipes: real production comes later.
  const at = station => (a, world) => { const s = world.station(station(a)); return { at: s.anchor, share: 'station', facing: s.anchor.facing }; }, mill = a => a.station || 'station.mill.millstone', chosen = a => a.station;
  define('test_batch', { needs: 'optional station. Uses 2 wheat from the windmill and 1 water from the fountain, makes 1 wood, costs 5 energy, takes 20 seconds', parameters: { station: { is: 'station', optional: true, bad: 'unknown_station' } }, station: mill, target: at(mill), seconds: 20, gesture: () => 'wave', testing: true,
    inputs: [{ owner: 'loc.mill', resource: 'resource.wheat', quantity: 2 }, { owner: 'loc.fountain', resource: 'resource.water', quantity: 1 }], outputs: [{ owner: 'actor', resource: 'resource.wood', quantity: 1 }], changes: { energy: -5 } });
  define('test_station', { needs: 'station and seconds. Holds a place there and changes nothing', parameters: { station: { is: 'station', bad: 'unknown_station' }, seconds: { is: 'seconds', bad: 'bad_duration' } }, station: chosen, target: at(chosen), seconds: a => a.seconds, gesture: () => 'wave', testing: true });
  return { define, parse, terms, seconds, keeps: a => !!value(all.get(a.type).keep, a), get: type => all.get(type) || null, list: () => [...all.values()] };
})();
