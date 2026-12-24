// The real work of the village, as actions: making things from recipes, moving
// goods, eating, drinking and resting. Definitions only, like actions.js. What an
// action uses and makes is worked out from its recipe by the simulation, which
// also refuses to apply it until the villager is in place and the work is done (proof).
(() => {
  const V = Village, { define, get } = V.Actions, R = V.Recipes, C = V.SimConfig, USE = R.USE, has = Object.hasOwn, seat = id => typeof id === 'string' && has(C.stations, id) ? C.stations[id] : null;
  const at = (a, world) => { const s = world.station(a.station); return { at: s.anchor, share: 'station', facing: s.anchor.facing }; }, holds = place => has(C.locations, place) && C.storage.includes(place);
  // The station must do this kind of action, and be the type the recipe asks for.
  const fits = (a, type) => { const s = seat(a.station); return !s ? 'unknown_station' : !s.actions.includes(a.type) || type && s.type !== type ? 'wrong_station' : null; };
  const station = { is: 'station', optional: true, bad: 'unknown_station' }, first = (type, kind) => Object.keys(C.stations).find(id => C.stations[id].actions.includes(type) && (!kind || C.stations[id].type === kind));

  // One action for each kind of recipe work. recipe may be left out when there is only one.
  for (const type of ['harvest', 'mill', 'bake', 'smelt', 'craft', 'collect_water']) {
    const recipe = a => { const r = R.get(a.recipe); return r && r.action === type ? r : null; }, owner = (a, end) => end === 'place' ? seat(a.station).location : end, goods = end => a => recipe(a)[end === 'from' ? 'inputs' : 'outputs'].map(g => ({ owner: owner(a, g[end]), resource: g.resource, quantity: g.quantity }));
    define(type, { needs: `recipe (${R.list(type).map(r => r.id).join(' or ')})${R.list(type).length > 1 ? '' : ', may be left out'}, and optional station`, parameters: { recipe: { is: 'recipe', optional: true, bad: 'unknown_recipe' }, station },
      fill: a => { const own = R.list(type); if (a.recipe === undefined && own.length === 1) a.recipe = own[0].id; const r = recipe(a); if (a.station === undefined && r) a.station = first(type, r.station); },
      valid: a => recipe(a) ? fits(a, recipe(a).station) : 'unknown_recipe', eligible: (a, who) => { const w = recipe(a).who; return !w ? null : !w.occupations.includes(who.occupation) ? 'wrong_occupation' : !w.workplaces.includes(who.workplace) ? 'wrong_workplace' : null; },
      station: a => a.station, target: at, inputs: goods('from'), outputs: goods('to'), changes: a => recipe(a).energy ? { energy: -recipe(a).energy } : {}, seconds: a => recipe(a).seconds, gesture: a => recipe(a).animation, proof: true });
  }

  // Eating and drinking: from what the villager carries, or from the storage of the place where they sit.
  const home = (type, world, actor) => { const l = world.home(actor); return Object.keys(C.stations).find(id => C.stations[id].location === l && C.stations[id].actions.includes(type)) || first(type, 'table'); };
  const meal = (type, items, seconds) => define(type, { needs: `${items.length > 1 ? `food (${items.join(' or ')}), ` : ''}optional from ('carried', or 'place' for the storage there) and optional station. Without one, at home`, parameters: { ...(items.length > 1 ? { food: { is: 'choice', of: items, bad: 'not_food' } } : {}), from: { is: 'choice', of: ['carried', 'place'], optional: true, bad: 'bad_from' }, station },
    fill: (a, world, actor) => { if (a.from === undefined) a.from = 'carried'; if (a.station === undefined) a.station = home(type, world, actor); }, valid: a => fits(a) || (!has(USE[type], a.food || items[0]) ? 'not_food' : a.from === 'place' && !holds(seat(a.station).location) ? 'no_storage' : ['carried', 'place'].includes(a.from) ? null : 'bad_from'),
    station: a => a.station, target: at, inputs: a => [{ owner: a.from === 'place' ? seat(a.station).location : 'actor', resource: a.food || items[0], quantity: 1 }], changes: a => USE[type][a.food || items[0]], seconds, gesture: () => 'offer', proof: true });
  meal('eat', Object.keys(USE.eat), USE.eatSeconds); meal('drink', Object.keys(USE.drink), USE.drinkSeconds);
  // The energy is given at the end, for the whole time rested. A rest that is broken off gives none.
  define('rest', { needs: `optional seconds (${USE.restSeconds} if left out) and optional station. Without one, at home`, parameters: { seconds: { is: 'seconds', optional: true, bad: 'bad_duration' }, station }, fill: (a, world, actor) => { if (a.seconds === undefined) a.seconds = USE.restSeconds; if (a.station === undefined) a.station = home('rest', world, actor); },
    valid: a => fits(a) || (a.seconds > 0 ? null : 'bad_duration'), station: a => a.station, target: at, changes: a => ({ energy: Math.min(100, a.seconds * USE.restEnergyPerSecond) }), seconds: a => a.seconds, proof: true });

  // Moving goods between a villager and a place's storage, standing there. Needs no station, so it never blocks the work.
  for (const [type, from, into] of [['deposit', () => 'actor', a => a.location], ['withdraw', a => a.location, () => 'actor']]) define(type, { needs: 'location (one with storage), resource and quantity', parameters: { location: { is: 'place', bad: 'unknown_location' }, resource: { is: 'resource', bad: 'unknown_resource' }, quantity: { is: 'count', bad: 'bad_quantity' } }, valid: a => holds(a.location) ? null : 'no_storage',
    target: (a, world) => { const l = world.location(a.location); return { at: l.interaction, share: 'standing', facing: l.interaction.facing }; }, inputs: a => [{ owner: from(a), resource: a.resource, quantity: a.quantity }], outputs: a => [{ owner: into(a), resource: a.resource, quantity: a.quantity }], seconds: USE.transferSeconds, gesture: () => 'offer', proof: true });

  // The real actions, for menus and checks.
  V.Production = { TYPES: Object.freeze(['harvest', 'mill', 'bake', 'smelt', 'craft', 'collect_water', 'eat', 'drink', 'rest', 'deposit', 'withdraw'].filter(get)), storages: () => [...C.storage] };
})();
