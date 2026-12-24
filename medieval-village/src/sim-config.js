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
  // Points per simulated hour, on a scale of 0 to 100. Hunger rises; the others fall.
  needRates: { hunger: 4, energy: -4, social: -3 },
  resources: {
    'resource.wheat': 'Wheat', 'resource.flour': 'Flour', 'resource.bread': 'Bread', 'resource.vegetables': 'Vegetables', 'resource.wood': 'Wood',
    'resource.iron_ore': 'Iron ore', 'resource.iron': 'Iron', 'resource.tools': 'Tools', 'resource.water': 'Water',
  },
  homeTypes: ['residence', 'tavern'], // kinds of place someone can live in
  villagers: {
    'npc.blacksmith': { needs: { hunger: 15, energy: 90, social: 70 }, currency: 30, inventory: { 'resource.tools': 1 } },
    'npc.baker': { needs: { hunger: 5, energy: 85, social: 85 }, currency: 20, inventory: { 'resource.bread': 2 } },
    'npc.merchant': { needs: { hunger: 20, energy: 95, social: 95 }, currency: 60, inventory: {} },
    'npc.farmer': { needs: { hunger: 25, energy: 80, social: 60 }, currency: 18, inventory: { 'resource.water': 2, 'resource.vegetables': 1 } },
    'npc.guard': { needs: { hunger: 10, energy: 75, social: 65 }, currency: 25, inventory: {} },
    'npc.innkeeper': { needs: { hunger: 8, energy: 88, social: 98 }, currency: 45, inventory: {} },
    'npc.bard': { needs: { hunger: 30, energy: 92, social: 100 }, currency: 8, inventory: {} },
    'npc.customer': { needs: { hunger: 35, energy: 90, social: 80 }, currency: 22, inventory: {} },
    'npc.angler': { needs: { hunger: 18, energy: 97, social: 75 }, currency: 3, inventory: {} },
    'npc.child': { needs: { hunger: 12, energy: 100, social: 90 }, currency: 1, inventory: {} },
    'npc.neighbour_1': { needs: { hunger: 14, energy: 91, social: 88 }, currency: 15, inventory: { 'resource.wood': 2 } },
    'npc.neighbour_2': { needs: { hunger: 11, energy: 93, social: 92 }, currency: 17, inventory: { 'resource.bread': 1 } },
  },
  // Where things are done, and how many villagers can do them at once. People stand at the
  // location's working spot, or at its interaction spot if it has none.
  stations: {
    'station.bakery.oven': { name: 'Oven', location: 'loc.bakery', capacity: 1 },
    'station.forge.anvil': { name: 'Anvil', location: 'loc.forge', capacity: 1 },
    'station.mill.millstone': { name: 'Millstone', location: 'loc.mill', capacity: 1 },
    'station.farm.crops': { name: 'Crop rows', location: 'loc.farm', capacity: 2 },
    'station.fountain.water': { name: 'Water collection', location: 'loc.fountain', capacity: 2 },
    'station.residence.blue.rest': { name: 'Resting place', location: 'loc.residence.blue', capacity: 2 },
    'station.residence.red.rest': { name: 'Resting place', location: 'loc.residence.red', capacity: 3 },
    'station.residence.rose.rest': { name: 'Resting place', location: 'loc.residence.rose', capacity: 3 },
    'station.residence.green.rest': { name: 'Resting place', location: 'loc.residence.green', capacity: 2 },
  },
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
