// What can be made from what: plain data, with no drawing, movement or decisions.
// Change numbers here. production.js turns these into actions villagers can do.
//
//   Village.Recipes.get('recipe.bake_bread')
//
// A recipe holds:
//   name        in words
//   action      the kind of action that carries it out
//   station     the type of station it needs (see stations in sim-config.js)
//   who         { occupations, workplaces }: both must match. null: anyone
//   inputs      [{ resource, quantity, from }]. from: 'place' (the station's own storage),
//               'actor' (what the villager carries) or a source id (see sources in sim-config.js)
//   outputs     [{ resource, quantity, to }]. to: 'place' or 'actor'
//   seconds     how long it takes once in position. One second is one simulated minute
//   energy      energy it costs, 0 or more
//   animation   a hint for whoever does the drawing
Village.Recipes = (() => {
  const all = new Map(), has = Object.hasOwn, plain = o => o !== null && typeof o === 'object' && !Array.isArray(o), FIELDS = ['name', 'action', 'station', 'who', 'inputs', 'outputs', 'seconds', 'energy', 'animation'], names = l => Array.isArray(l) && l.length > 0 && l.every(s => typeof s === 'string' && s), own = v => v && typeof v === 'object' ? Object.freeze(Array.isArray(v) ? v.map(own) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, own(x)]))) : v;
  // What is wrong with a recipe, or null.
  function problem(id, r) {
    const C = Village.SimConfig; if (typeof id !== 'string' || !/^recipe\.[a-z][a-z0-9_]{0,39}$/.test(id)) return 'bad id'; if (!plain(r) || !FIELDS.every(k => has(r, k)) || Object.keys(r).length !== FIELDS.length) return 'missing or unknown parts';
    if (typeof r.name !== 'string' || !r.name || typeof r.action !== 'string' || !/^[a-z][a-z0-9_]{0,39}$/.test(r.action)) return 'bad name or action'; if (!Object.values(C.stations).some(s => s.type === r.station && s.actions.includes(r.action))) return 'no station does this'; if (r.who !== null && !(plain(r.who) && Object.keys(r.who).sort().join() === 'occupations,workplaces' && names(r.who.occupations) && names(r.who.workplaces))) return 'bad who';
    const goods = (l, end) => Array.isArray(l) && l.length > 0 && l.every(g => plain(g) && Object.keys(g).length === 3 && has(g, end) && has(C.resources, g.resource) && Number.isSafeInteger(g.quantity) && g.quantity > 0 && g.quantity <= 1000 && (g[end] === 'place' || g[end] === 'actor' || end === 'from' && has(C.sources, g.from) && C.sources[g.from].resource === g.resource));
    if (!goods(r.inputs, 'from')) return 'bad inputs'; if (!goods(r.outputs, 'to')) return 'bad outputs'; if (!Number.isFinite(r.seconds) || r.seconds <= 0 || r.seconds > 1e5) return 'bad seconds'; if (!Number.isFinite(r.energy) || r.energy < 0 || r.energy > 100) return 'bad energy'; return typeof r.animation === 'string' && r.animation ? null : 'bad animation';
  }
  function define(id, r) { const bad = all.has(id) ? 'already defined' : problem(id, r); if (bad) throw Error(`Recipe ${id}: ${bad}`); const d = Object.freeze({ id, ...own(r) }); all.set(id, d); return d; }
  const W = 'resource.wheat', at = (resource, quantity, from = 'place') => ({ resource, quantity, from }), to = (resource, quantity, to = 'place') => ({ resource, quantity, to });
  // Wren the farmer also runs the windmill: nobody is a miller, and no villager was added for it.
  const farm = { occupations: ['farmer'], workplaces: ['loc.farm'] }, mill = { occupations: ['farmer'], workplaces: ['loc.farm', 'loc.mill'] }, bakery = { occupations: ['baker'], workplaces: ['loc.bakery'] }, forge = { occupations: ['blacksmith'], workplaces: ['loc.forge'] };

  // ---------- development balance ----------
  define('recipe.harvest_wheat', { name: 'Harvest wheat', action: 'harvest', station: 'crops', who: farm, inputs: [at(W, 3, 'source.farm.wheat')], outputs: [to(W, 3)], seconds: 15, energy: 3, animation: 'pour' });
  define('recipe.harvest_vegetables', { name: 'Harvest vegetables', action: 'harvest', station: 'crops', who: farm, inputs: [at('resource.vegetables', 2, 'source.farm.vegetables')], outputs: [to('resource.vegetables', 2)], seconds: 12, energy: 2, animation: 'pour' });
  define('recipe.mill_wheat', { name: 'Mill wheat', action: 'mill', station: 'millstone', who: mill, inputs: [at(W, 2)], outputs: [to('resource.flour', 2)], seconds: 20, energy: 3, animation: 'offer' });
  define('recipe.bake_bread', { name: 'Bake bread', action: 'bake', station: 'oven', who: bakery, inputs: [at('resource.flour', 2), at('resource.water', 1)], outputs: [to('resource.bread', 3)], seconds: 30, energy: 4, animation: 'carry' });
  define('recipe.smelt_iron', { name: 'Smelt iron', action: 'smelt', station: 'anvil', who: forge, inputs: [at('resource.iron_ore', 2), at('resource.wood', 1)], outputs: [to('resource.iron', 1)], seconds: 25, energy: 5, animation: 'hammer' });
  define('recipe.craft_tools', { name: 'Craft tools', action: 'craft', station: 'anvil', who: forge, inputs: [at('resource.iron', 2), at('resource.wood', 1)], outputs: [to('resource.tools', 1)], seconds: 30, energy: 5, animation: 'hammer' });
  define('recipe.collect_water', { name: 'Collect water', action: 'collect_water', station: 'water', who: null, inputs: [at('resource.water', 3, 'source.fountain.water')], outputs: [to('resource.water', 3, 'actor')], seconds: 8, energy: 1, animation: 'pour' });

  // What eating, drinking, resting and moving goods do. Hunger and thirst: high is bad. Energy: high is good.
  const USE = own({ eat: { 'resource.bread': { hunger: -35 }, 'resource.vegetables': { hunger: -20 } }, drink: { 'resource.water': { thirst: -40 } }, eatSeconds: 8, drinkSeconds: 4, restEnergyPerSecond: 0.5, restSeconds: 30, transferSeconds: 2 });
  return { define, problem, USE, get: id => all.get(id) || null, list: action => [...all.values()].filter(r => !action || r.action === action) };
})();
