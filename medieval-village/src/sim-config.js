// Starting values and rates for the world simulation. Plain data only: change
// numbers here, then press Reset simulation in the Simulation panel.
Village.SimConfig = {
  clock: {
    ticksPerMinute: 10,        // fixed steps in one simulated minute
    realMinutesPerDay: 24,     // provisional: one day per 24 real minutes at 1x
    startDay: 1, startMinute: 10 * 60,
    speeds: [1, 2, 5, 10],
    phases: [['Night', 0], ['Dawn', 5 * 60], ['Morning', 7.5 * 60], ['Midday', 11 * 60], ['Evening', 16 * 60], ['Night', 20 * 60]], // name, first minute
  },
  // Points per simulated hour, on a scale of 0 to 100. Hunger and thirst rise; the others fall.
  needRates: { hunger: 4, energy: -4, social: -3, thirst: 5 },
  resources: {
    'resource.wheat': 'Wheat', 'resource.flour': 'Flour', 'resource.bread': 'Bread', 'resource.vegetables': 'Vegetables', 'resource.wood': 'Wood',
    'resource.iron_ore': 'Iron ore', 'resource.iron': 'Iron', 'resource.tools': 'Tools', 'resource.water': 'Water',
  },
  homeTypes: ['residence', 'tavern'], // kinds of place someone can live in
  villagers: {
    'npc.blacksmith': { needs: { hunger: 15, energy: 90, social: 70, thirst: 30 }, currency: 30, inventory: { 'resource.tools': 1 } },
    'npc.baker': { needs: { hunger: 5, energy: 85, social: 85, thirst: 15 }, currency: 20, inventory: { 'resource.bread': 2 } },
    'npc.merchant': { needs: { hunger: 20, energy: 95, social: 95, thirst: 25 }, currency: 60, inventory: {} },
    'npc.farmer': { needs: { hunger: 25, energy: 80, social: 60, thirst: 30 }, currency: 18, inventory: { 'resource.water': 2, 'resource.vegetables': 1 } },
    'npc.guard': { needs: { hunger: 10, energy: 75, social: 65, thirst: 35 }, currency: 25, inventory: {} },
    'npc.innkeeper': { needs: { hunger: 8, energy: 88, social: 98, thirst: 10 }, currency: 45, inventory: {} },
    'npc.bard': { needs: { hunger: 30, energy: 92, social: 100, thirst: 20 }, currency: 8, inventory: {} },
    'npc.customer': { needs: { hunger: 35, energy: 90, social: 80, thirst: 30 }, currency: 22, inventory: {} },
    'npc.angler': { needs: { hunger: 18, energy: 97, social: 75, thirst: 25 }, currency: 3, inventory: {} },
    'npc.child': { needs: { hunger: 12, energy: 100, social: 90, thirst: 20 }, currency: 1, inventory: {} },
    'npc.neighbour_1': { needs: { hunger: 14, energy: 91, social: 88, thirst: 22 }, currency: 15, inventory: { 'resource.wood': 2 } },
    'npc.neighbour_2': { needs: { hunger: 11, energy: 93, social: 92, thirst: 18 }, currency: 17, inventory: { 'resource.bread': 1 } },
  },
  // Where things are done, and how many villagers can do them at once. People stand at the
  // location's working spot, or at its interaction spot if it has none or stand says so.
  // type: what recipes ask for. actions: everything that can be done there. Who may do it is in
  // recipes.js. Goods come from and go to the location's own storage, below.
  stations: {
    'station.bakery.oven': { name: 'Oven', location: 'loc.bakery', capacity: 1, type: 'oven', actions: ['bake'] },
    'station.forge.anvil': { name: 'Anvil', location: 'loc.forge', capacity: 1, type: 'anvil', actions: ['smelt', 'craft'] },
    'station.mill.millstone': { name: 'Millstone', location: 'loc.mill', capacity: 1, type: 'millstone', actions: ['mill'] },
    'station.farm.crops': { name: 'Crop rows', location: 'loc.farm', capacity: 2, type: 'crops', actions: ['harvest'] },
    'station.fountain.water': { name: 'Water collection', location: 'loc.fountain', capacity: 2, type: 'water', actions: ['collect_water'] },
    'station.residence.blue.rest': { name: 'Resting place', location: 'loc.residence.blue', capacity: 2, type: 'home', actions: ['eat', 'drink', 'rest'] },
    'station.residence.red.rest': { name: 'Resting place', location: 'loc.residence.red', capacity: 3, type: 'home', actions: ['eat', 'drink', 'rest'] },
    'station.residence.rose.rest': { name: 'Resting place', location: 'loc.residence.rose', capacity: 3, type: 'home', actions: ['eat', 'drink', 'rest'] },
    'station.residence.green.rest': { name: 'Resting place', location: 'loc.residence.green', capacity: 2, type: 'home', actions: ['eat', 'drink', 'rest'] },
    'station.tavern.table': { name: 'Table', location: 'loc.tavern', capacity: 4, type: 'table', actions: ['eat', 'drink', 'rest'], stand: 'interaction' },
  },
  // What the land gives, and grows back. Nothing here belongs to anyone until it is collected.
  // One unit comes back every regrow steps (10 steps are one simulated minute), up to capacity.
  sources: {
    'source.farm.wheat': { name: 'Ripe wheat', location: 'loc.farm', resource: 'resource.wheat', capacity: 30, start: 18, regrow: 400 },
    'source.farm.vegetables': { name: 'Ripe vegetables', location: 'loc.farm', resource: 'resource.vegetables', capacity: 24, start: 12, regrow: 600 },
    'source.fountain.water': { name: 'Spring water', location: 'loc.fountain', resource: 'resource.water', capacity: 60, start: 60, regrow: 20 },
  },
  // Where villagers may leave goods and take them. The fountain is not one: its water has to be collected.
  storage: ['loc.bakery', 'loc.forge', 'loc.tavern', 'loc.market_stall', 'loc.farm', 'loc.mill'],
  // Places that can own resources. Only villagers hold money.
  locations: {
    'loc.bakery': { 'resource.flour': 20, 'resource.bread': 12 },
    'loc.forge': { 'resource.wood': 10, 'resource.iron_ore': 15, 'resource.iron': 8, 'resource.tools': 4 },
    'loc.tavern': { 'resource.bread': 6, 'resource.vegetables': 8, 'resource.water': 10 },
    'loc.market_stall': { 'resource.bread': 4, 'resource.vegetables': 20 },
    'loc.farm': { 'resource.wheat': 40, 'resource.vegetables': 30 },
    'loc.mill': { 'resource.wheat': 10, 'resource.flour': 15 },
    'loc.fountain': { 'resource.water': 200 },
  },
};
