// The named places of the village, as plain data for agents. Each entry has a
// stable id, a type, world coordinates, the spot where an interaction happens
// (with the way to face) and the point a walker should head for.
Village.Locations = (() => {
  const all = new Map(), TYPES = ['bakery', 'forge', 'tavern', 'market_stall', 'farm', 'mill', 'residence', 'fountain', 'bridge', 'plaza'];
  // Each position is [x, z]. facing is an angle: 0 looks towards +z, a quarter turn looks towards +x.
  function register({ id, type, name, at, anchor, facing = 0, access = anchor }) {
    if (all.has(id)) throw Error('Location already registered: ' + id); if (!TYPES.includes(type)) throw Error('Unknown location type: ' + type);
    const point = ([x, z]) => Object.freeze({ x: +x.toFixed(3), y: +Village.Nav.height(x, z).toFixed(3), z: +z.toFixed(3) }); const l = Object.freeze({ id, type, name, position: point(at), interaction: Object.freeze({ ...point(anchor), facing: +facing.toFixed(4) }), access: point(access) }); all.set(id, l); return l;
  }
  return { register, get: id => all.get(id) || null, list: type => [...all.values()].filter(l => !type || l.type === type), TYPES };
})();
