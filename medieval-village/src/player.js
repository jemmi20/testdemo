// The visitor you control in exploration mode. Uses the same character rig,
// movement rules and state shape as the villagers.
Village.Player = (() => {
  const LOOK = { hair: ['bowl', '#a4512a'], brow: '#7c3d20', wear: 'tunic', shirt: '#3f8f86', belt: '#c98f3c', trousers: '#5f5346', boots: '#6e4426' }, WALK = 2.3, RUN = 4.0;
  function create(scene) {
    const rig = Village.Character.create(LOOK), n = { position: { x: 0, y: 0, z: 3.2 }, facing: Math.PI, speed: 0, animation: { base: 'idle', action: null } }; let wave = 0; scene.add(rig.root); rig.root.visible = false;
    return {
      ...n, state: n, rig, get position() { return n.position; }, get facing() { return n.facing; }, get speed() { return n.speed; },
      show(on) { rig.root.visible = on; }, wave() { wave = 2; },
      put(x, z, facing = n.facing) { n.position.x = x; n.position.z = z; n.position.y = Village.Nav.height(x, z); n.facing = facing; },
      // x, y: stick direction; yaw: camera heading; people: others to walk around.
      update(x, y, yaw, run, dt, people) {
        const l = Math.min(1, Math.hypot(x, y)), p = n.position; if (l > 0.05 && dt > 0) { const c = Math.cos(yaw), s = Math.sin(yaw), dx = (x * c - y * s) / Math.hypot(x, y), dz = (-x * s - y * c) / Math.hypot(x, y), v = l * (run ? RUN : WALK), [nx, nz] = Village.Nav.move(p.x, p.z, dx * v * dt, dz * v * dt, 0.26, people); n.speed = Math.hypot(nx - p.x, nz - p.z) / dt; p.x = nx; p.z = nz; const to = Math.atan2(dx, dz), d = Math.atan2(Math.sin(to - n.facing), Math.cos(to - n.facing)); n.facing += d * (1 - Math.exp(-dt * 12)); wave = 0; } else n.speed = 0;
        wave = Math.max(0, wave - dt); n.animation.base = l > 0.05 ? 'walk' : 'idle'; n.animation.action = wave > 0 ? 'wave' : null; const h = Village.Nav.height(p.x, p.z); p.y += (h - p.y) * (1 - Math.exp(-dt * 18));
      },
      draw(t, dt) { if (rig.root.visible) Village.Villagers.pose(rig, n, t, dt); },
    };
  }
  return { create };
})();
