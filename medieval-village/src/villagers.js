// Draws the villagers listed in people.js. The view only reads NPC state; it
// never decides anything.
Village.Villagers = (() => {
  const PEOPLE = Village.People;
  const rigs = new Map();
  function build(scene, world) {
    for (const p of PEOPLE) { let { x, z } = p; if (p.local) [x, z] = world.local(world.places[p.local[0]], p.local[1], p.local[2]); if (p.bridge) [x, z] = world.local(world.places.bridge, ...p.bridge); Village.Agents.create({ ...p, x, z }); Village.Geo.reseed(p.id.length * 31 + p.name.length); const rig = Village.Character.create(p.look); rigs.set(p.id, rig); scene.add(rig.root); }
  }
  // Copy state onto the models. Villagers move in steps, so they are drawn part of
  // the way (between, 0 to 1) from their last step to the newest. That keeps walking
  // smooth and, while time is paused, perfectly still. Legs follow the ground actually
  // covered, up to a brisk run so they do not blur at high speed.
  let clock = 0; const shown = new Map(), STRIDE = 4.5;
  function draw(dt, between, still) {
    if (!still) clock += dt; for (const n of Village.Agents.read()) {
      const a = n.before, b = n.position, mix = k => a[k] + (b[k] - a[k]) * between, turn = Math.atan2(Math.sin(n.facing - a.facing), Math.cos(n.facing - a.facing)), here = { x: mix('x'), y: mix('y'), z: mix('z') }, was = shown.get(n.id) || here; shown.set(n.id, here);
      pose(rigs.get(n.id), { position: here, facing: turn ? a.facing + turn * between : n.facing, animation: n.animation, speed: dt > 0 ? Math.min(STRIDE, Math.hypot(here.x - was.x, here.z - was.z) / dt) : 0 }, clock, dt);
    }
  }
  function pose(rig, n, t, dt) { rig.root.position.set(n.position.x, n.position.y, n.position.z); rig.root.rotation.y = n.facing; Village.Animation.update(rig, { base: n.animation.base, action: n.animation.action, speed: n.speed }, t, dt); }
  return { PEOPLE, build, draw, pose, rig: id => rigs.get(id) };
})();
