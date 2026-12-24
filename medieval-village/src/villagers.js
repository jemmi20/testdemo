// Draws the villagers listed in people.js. The view only reads NPC state; it
// never decides anything.
Village.Villagers = (() => {
  const PEOPLE = Village.People;
  const rigs = new Map();
  function build(scene, world) {
    for (const p of PEOPLE) { let { x, z } = p; if (p.local) [x, z] = world.local(world.places[p.local[0]], p.local[1], p.local[2]); if (p.bridge) [x, z] = world.local(world.places.bridge, ...p.bridge); Village.Agents.create({ ...p, x, z }); Village.Geo.reseed(p.id.length * 31 + p.name.length); const rig = Village.Character.create(p.look); rigs.set(p.id, rig); scene.add(rig.root); }
  }
  // Copy state onto the models. extra: shown only for things like the player.
  function draw(t, dt) { for (const n of Village.Agents.read()) pose(rigs.get(n.id), n, t, dt); }
  function pose(rig, n, t, dt) { rig.root.position.set(n.position.x, n.position.y, n.position.z); rig.root.rotation.y = n.facing; Village.Animation.update(rig, { base: n.animation.base, action: n.animation.action, speed: n.speed }, t, dt); }
  return { PEOPLE, build, draw, pose, rig: id => rigs.get(id) };
})();
