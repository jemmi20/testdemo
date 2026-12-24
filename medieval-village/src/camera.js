// Two cameras in one: an orbiting overview that starts on the reference view,
// and a follow camera that stays out of walls.
Village.Camera = (() => {
  const L = Village.Layout, Nav = Village.Nav, lim = (v, a, b) => Math.max(a, Math.min(b, v)), HOME = () => ({ yaw: 0, pitch: L.camera.pitch, dist: L.camera.position[1] / Math.sin(L.camera.pitch), x: L.camera.focus[0], y: 0, z: L.camera.focus[2] }), FAR = { yaw: 0, pitch: 0.36, dist: 5.2 };
  function create(camera) {
    const want = HOME(), at = HOME(), f = { ...FAR }, near = { yaw: 0, pitch: 0.36, dist: 5.2, x: 0, y: 1, z: 0 }; let mode = 'overview', blend = 1; const from = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 30 };
    // Keep the reference framing's width on narrow windows.
    const fovFor = base => { const w = Math.tan(base * Math.PI / 360) * 1400 / 788; return camera.aspect < 1400 / 788 ? Math.min(80, Math.atan(w / camera.aspect) * 360 / Math.PI) : base; };
    function set(o) { camera.position.set(o.x + Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist, o.y + Math.sin(o.pitch) * o.dist, o.z + Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist); camera.lookAt(o.x, o.y, o.z); }
    function lens(v) { if (Math.abs(camera.fov - v) > 0.01) { camera.fov = v; camera.updateProjectionMatrix(); return true; } return false; }
    function overview(i, dt) {
      want.yaw -= i.drag.x * 0.005 + i.lookX * dt * 1.8; want.pitch = lim(want.pitch + i.drag.y * 0.004 + i.lookY * dt * 1.2, 0.1, 1.45); want.dist = lim(want.dist * Math.exp(i.drag.zoom + i.zoom * dt * 1.2), 4, 48);
      const k = want.dist * 0.0009, sx = -i.drag.panX * k * 1.2 + i.x * dt * want.dist * 0.5, sy = i.drag.panY * k * 1.9 + i.y * dt * want.dist * 0.5, c = Math.cos(want.yaw), s = Math.sin(want.yaw); want.x = lim(want.x + sx * c - sy * s, -24, 24); want.z = lim(want.z - sx * s - sy * c, -32, 14); // screen up is away from the camera
      const e = 1 - Math.exp(-dt * 11); for (const n in want) at[n] += (want[n] - at[n]) * e; set(at); const low = Village.Terrain.height(camera.position.x, camera.position.z) + 0.5; if (camera.position.y < low) { camera.position.y = low; camera.lookAt(at.x, at.y, at.z); } return fovFor(L.camera.fov);
    }
    function follow(i, dt, p) {
      f.yaw -= i.drag.x * 0.006 + i.lookX * dt * 2.6; f.pitch = lim(f.pitch + i.drag.y * 0.004 + i.lookY * dt * 1.6, -0.12, 1.2); f.dist = lim(f.dist * Math.exp(i.drag.zoom + i.zoom * dt), 2.2, 9);
      // Drift behind the player while walking, unless the view is being turned by hand.
      if (p.speed > 0.4 && !i.drag.x && !i.lookX) { const d = Math.atan2(Math.sin(p.facing + Math.PI - f.yaw), Math.cos(p.facing + Math.PI - f.yaw)); if (Math.abs(d) < 2.5) f.yaw += d * (1 - Math.exp(-dt * 0.9)); }
      const e = 1 - Math.exp(-dt * 14), y = p.position.y + 1.25; near.x += (p.position.x - near.x) * e; near.y += (y - near.y) * e; near.z += (p.position.z - near.z) * e; near.yaw = f.yaw; near.pitch = f.pitch;
      let room = f.dist; for (let d = 0.35; d <= f.dist; d += 0.12) { const h = Math.cos(f.pitch) * d; if (Nav.blocks(near.x + Math.sin(f.yaw) * h, near.y + Math.sin(f.pitch) * d, near.z + Math.cos(f.yaw) * h, 0.2)) { room = Math.max(0.35, d - 0.12); break; } } near.dist += (room - near.dist) * (room < near.dist ? 1 : 1 - Math.exp(-dt * 4)); set(near); return 50;
    }
    return {
      get mode() { return mode; }, get yaw() { return mode === 'overview' ? at.yaw : f.yaw; }, view: want,
      setMode(m, p) { if (m === mode) return; from.p.copy(camera.position); from.q.copy(camera.quaternion); from.fov = camera.fov; blend = 0; mode = m; if (m === 'explore') { Object.assign(f, FAR, { yaw: p.facing + Math.PI }); Object.assign(near, { x: p.position.x, y: p.position.y + 1.25, z: p.position.z, dist: f.dist }); } },
      reset(p) { if (mode === 'overview') { Object.assign(want, HOME()); at.yaw = Math.atan2(Math.sin(at.yaw), Math.cos(at.yaw)); } else Object.assign(f, FAR, { yaw: p.facing + Math.PI }); },
      // Jump straight to a view, for screenshots.
      place(v) { Object.assign(want, v); Object.assign(at, want); blend = 1; },
      // Returns true if the lens changed, so screen effects can be updated.
      update(i, dt, p) { let fov = mode === 'overview' ? overview(i, dt) : follow(i, dt, p); if (blend < 1) { blend = Math.min(1, blend + dt / 0.9); const k = blend * blend * (3 - 2 * blend), P = camera.position.clone(), Q = camera.quaternion.clone(); camera.position.lerpVectors(from.p, P, k); camera.quaternion.slerpQuaternions(from.q, Q, k); fov = from.fov + (fov - from.fov) * k; } return lens(fov); },
    };
  }
  return { create };
})();
