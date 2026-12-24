// The named places of the village, as plain data for agents. Each entry has a
// stable id, a type, world coordinates, the spot where an interaction happens
// (with the way to face) and the point a walker should head for. Some also have
// a working spot, where staff stand; elsewhere people work at the interaction spot.
Village.Locations = (() => {
  const all = new Map(), TYPES = ['bakery', 'forge', 'tavern', 'market_stall', 'farm', 'mill', 'residence', 'fountain', 'bridge', 'plaza'];
  // Each position is [x, z]. facing is an angle: 0 looks towards +z, a quarter turn looks towards +x.
  function register({ id, type, name, at, anchor, facing = 0, access = anchor, work = null }) {
    if (all.has(id)) throw Error('Location already registered: ' + id); if (!TYPES.includes(type)) throw Error('Unknown location type: ' + type);
    const point = ([x, z]) => Object.freeze({ x: +x.toFixed(3), y: +Village.Nav.height(x, z).toFixed(3), z: +z.toFixed(3) }); const l = Object.freeze({ id, type, name, position: point(at), interaction: Object.freeze({ ...point(anchor), facing: +facing.toFixed(4) }), access: point(access), work: work && Object.freeze({ ...point(work.at), facing: +work.facing.toFixed(4) }) }); all.set(id, l); return l;
  }
  // A station is a working place inside a location (see sim-config.js). Its anchor is where to stand. Who is using it is the simulation's business.
  function station(id) { const s = typeof id === 'string' && Object.hasOwn(Village.SimConfig.stations, id) ? Village.SimConfig.stations[id] : null, l = s && all.get(s.location); return l ? { id, name: s.name, location: l.id, anchor: s.stand !== 'interaction' && l.work || l.interaction, type: s.type, actions: [...(s.actions || [])], capacity: s.capacity } : null; }
  return { register, station, stations: () => Object.keys(Village.SimConfig.stations).map(station).filter(Boolean), get: id => all.get(id) || null, list: type => [...all.values()].filter(l => !type || l.type === type), TYPES };
})();
