// Traffic for the crossroads, plus the puffs of smoke a fighter leaves when a
// car sends them flying. Uses the fighters, props and helpers from game.js.
const ROADS = {
  calm: [6, 9.5],     // seconds of quiet between waves
  speed: 15, turnSpeed: 11, start: 58,
  dmg: 20, push: 11.5, lift: 9.5, // multiplied by each car's power
};

// ---------- round smoke puffs ----------
const Puffs = (() => {
  const N = 220, dummy = new THREE.Object3D(), tone = new THREE.Color(), list = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 1 }));
  let mesh, head = 0;
  return {
    init(scene) {
      mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.28 }), N);
      for (let i = 0; i < N; i++) mesh.setColorAt(i, tone.set('#fff')); mesh.frustumCulled = false; scene.add(mesh); this.clear();
    },
    add(x, y, z, size, life, vx = 0, vy = 0.7, vz = 0) {
      const q = list[head]; q.p.set(x, y, z); q.v.set(vx, vy, vz); q.size = size; q.life = q.max = life;
      mesh.setColorAt(head, tone.setScalar(0.86 + Math.random() * 0.14)); mesh.instanceColor.needsUpdate = true; head = (head + 1) % N;
    },
    ring(p, n, size, speed) { for (let i = 0; i < n; i++) { const a = (i + Math.random() * 0.5) / n * 6.283; this.add(p.x + Math.cos(a) * 0.3, p.y + 0.15, p.z + Math.sin(a) * 0.3, size * (0.7 + Math.random() * 0.5), 0.55 + Math.random() * 0.25, Math.cos(a) * speed, 0.6, Math.sin(a) * speed); } },
    clear() { list.forEach(q => { q.life = 0; }); this.update(0); },
    count: () => list.filter(q => q.life > 0).length,
    update(dt) {
      list.forEach((q, i) => {
        q.life -= dt; let s = 0;
        if (q.life > 0) { // swell quickly, then shrink away while drifting up
          const u = 1 - q.life / q.max; s = q.size * (u < 0.25 ? 0.45 + 0.55 * Math.sin(u / 0.25 * Math.PI / 2) : Math.cos((u - 0.25) / 0.75 * Math.PI / 2));
          q.v.x *= Math.exp(-3 * dt); q.v.z *= Math.exp(-3 * dt); q.p.addScaledVector(q.v, dt);
        }
        dummy.position.copy(q.p); dummy.scale.setScalar(Math.max(0, s)); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
})();

// Call after a fighter has moved. f.launch is how hard they were hit; it runs
// until they come to rest, so the smoke marks the whole flight and slide.
function launchTrail(f, from) {
  if (!f.launch) return;
  if (!['down', 'ko'].includes(f.state)) { f.launch = 0; return; }
  const moved = f.pos.distanceTo(from), jig = () => (Math.random() - 0.5) * 0.3;
  if (!f.landed) {
    f.trail += moved;
    while (f.trail > 0.3) { f.trail -= 0.3; const k = f.trail / Math.max(moved, 0.01); Puffs.add(f.pos.x + (from.x - f.pos.x) * k + jig(), f.pos.y + 0.55 + (from.y - f.pos.y) * k + jig(), f.pos.z + (from.z - f.pos.z) * k + jig(), (0.26 + Math.random() * 0.14) * f.launch, 0.65 + 0.35 * f.launch); }
    if (f.ground) { f.landed = true; f.trail = 0; Puffs.ring(f.pos, 10, 0.3 * f.launch, 3.2); Sound.play('land'); }
  } else {
    f.trail += moved; if (f.trail > 0.45) { f.trail = 0; Puffs.add(f.pos.x + jig(), f.pos.y + 0.12, f.pos.z + jig(), 0.2 * f.launch, 0.5); }
    if (Math.hypot(f.vel.x, f.vel.z) < 0.6) f.launch = 0;
  }
}

// ---------- cars ----------
const Traffic = (() => {
  let cars = [], ribbons = [], timer = 0, axis = 0, phase = 'calm', beep = 0, city = null;
  const flowTex = (() => { // arrows that run along a lane to warn that a car is coming
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.strokeStyle = '#fff'; x.lineWidth = 13; x.lineJoin = 'round'; x.beginPath(); x.moveTo(8, 18); x.lineTo(32, 42); x.lineTo(56, 18); x.stroke();
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; return t;
  })();

  // A route is a list of evenly walked points in world space: straight in, an
  // optional Bezier turn, straight out. dir is +1 or -1 along the road.
  function route(road, dir, turn) {
    const pts = [], far = ROADS.start, add = (a, b) => pts.push([a, b]), B = (p0, p1, p2, p3, t) => { const s = 1 - t; return [0, 1].map(k => s * s * s * p0[k] + 3 * s * s * t * p1[k] + 3 * s * t * t * p2[k] + t * t * t * p3[k]); };
    // a runs in the direction of travel and b is to the driver's right; cars keep right.
    if (!turn) for (let a = -far; a <= far; a += 1) add(a, 2);
    else {
      const right = turn === 'right', p = right ? [[-6.5, 2], [-3, 2], [-2, 3], [-2, 6.5]] : [[-6, 2], [0, 2], [2, 0], [2, -6]];
      for (let a = -far; a < p[0][0]; a += 1) add(a, 2);
      for (let i = 0; i <= 24; i++) add(...B(...p, i / 24));
      for (let b = 7.5; b <= far; b += 1) add(right ? -2 : 2, right ? b : -b);
    }
    const out = pts.map(([a, b]) => { const u = road ? -b * dir : a * dir, v = road ? a * dir : b * dir; return City.toWorld(u, v); });
    let s = 0; return out.map((p, i) => { if (i) s += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); return { x: p[0], z: p[1], s }; });
  }
  function along(path, s) {
    let i = 1; while (i < path.length - 1 && path[i].s < s) i++;
    const a = path[i - 1], b = path[i], d = b.s - a.s || 1, k = (s - a.s) / d;
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: (b.x - a.x) / d, dz: (b.z - a.z) / d };
  }
  function ribbon(path, wide) {
    const near = path.filter(p => Math.hypot(p.x, p.z) < 17), pos = [], uv = [], idx = [];
    near.forEach((p, i) => {
      const a = near[Math.max(0, i - 1)], b = near[Math.min(near.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l * wide / 2, nz = (b.x - a.x) / l * wide / 2;
      pos.push(p.x - nx, 0.035, p.z - nz, p.x + nx, 0.035, p.z + nz); uv.push(0, p.s / 2, 1, p.s / 2);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: flowTex, color: '#ff6a2a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 1; scene.add(m); return m;
  }
  function add(kind, path, speed, delay) {
    const mesh = City.car(kind), c = { ...City.CARS[kind], kind, mesh, path, speed, s: -delay * speed, hit: new Set(), judged: undefined, passed: false, x: 0, z: 0, dx: 0, dz: 1 };
    mesh.visible = false; scene.add(mesh); cars.push(c); return c;
  }
  function wave() {
    axis = Math.random() * 2 | 0; const dir = Math.random() < 0.5 ? 1 : -1, r = Math.random(), turn = r < 0.18 ? 'right' : r < 0.36 ? 'left' : null, speed = turn ? ROADS.turnSpeed : ROADS.speed;
    const kinds = ['taxi', 'hatch', 'van', 'bus'], pick = () => kinds[Math.random() * (turn ? 3 : 4) | 0], main = route(axis, dir, turn);
    add(pick(), main, speed, 0); if (Math.random() < 0.45) add(pick(), main, speed, 0.95 + Math.random() * 0.5);
    ribbons.push(ribbon(main, 2.1));
    // Oncoming traffic only when nobody turns left across it.
    if (turn !== 'left' && Math.random() < 0.5) { const other = route(axis, -dir, null); add(pick(), other, speed, 0.5 + Math.random() * 0.6); ribbons.push(ribbon(other, 2.1)); }
    phase = 'warn'; beep = 0; Sound.play('horn');
  }
  function knock(f, c) {
    // Mostly along the car's path, with a shove to whichever side they were on.
    const side = Math.sign((f.pos.x - c.x) * -c.dz + (f.pos.z - c.z) * c.dx) || 1, dx = c.dx - c.dz * side * 0.45, dz = c.dz + c.dx * side * 0.45, l = Math.hypot(dx, dz);
    if (!hurt(f, ROADS.dmg * c.power, dx, dz, true)) return;
    const k = c.power * (f.power ? 0.65 : 1);
    f.vel.set(dx / l * ROADS.push * k, ROADS.lift * Math.sqrt(k), dz / l * ROADS.push * k); f.pos.y += 0.05; f.ground = false;
    f.launch = k; f.landed = false; f.trail = 0; f.inv = 1.3; shake = Math.max(shake, 0.45);
    for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, q = 1.5 + Math.random() * 3; Puffs.add(f.pos.x, f.pos.y + 0.8, f.pos.z, (0.25 + Math.random() * 0.25) * c.power, 0.5 + Math.random() * 0.3, Math.cos(a) * q, Math.random() * 2.5, Math.sin(a) * q); }
    Sound.play('crunch'); Sound.play('fly');
  }
  return {
    get cars() { return cars; }, route, wave,
    reset(world) {
      cars.forEach(c => scene.remove(c.mesh)); ribbons.forEach(m => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
      cars = []; ribbons = []; phase = 'calm'; timer = 5; city = world && world.lights ? world : null; if (city) city.lights([0, 0]); Puffs.clear();
    },
    update(dt) {
      if (!city) return;
      if (phase === 'calm') { if (mode !== 'over' && (timer -= dt) < 0) wave(); }
      const near = cars.some(c => Math.hypot(c.x, c.z) < 20 && c.mesh.visible);
      if (phase === 'warn') { if ((beep -= dt) < 0) { beep = 0.5; Sound.play('beep'); } if (near) phase = 'go'; }
      const state = [0, 0]; if (phase === 'warn') state[axis] = beep > 0.22 ? 1 : 3; else if (phase === 'go') state[axis] = 2; city.lights(state);
      flowTex.offset.y = -(time * 1.6 % 1);
      const show = phase === 'warn' ? 0.5 + 0.25 * Math.sin(time * 9) : cars.some(c => !c.passed) ? 0.3 : 0;
      ribbons.forEach(m => { m.material.opacity = damp(m.material.opacity, show, 8, dt); });
      for (const c of cars.slice()) {
        c.s += c.speed * dt; if (c.s < 0) continue;
        if (c.s >= c.path[c.path.length - 1].s) { cars.splice(cars.indexOf(c), 1); scene.remove(c.mesh); continue; }
        const p = along(c.path, c.s), a = along(c.path, Math.max(0, c.s - c.len * 0.3)), b = along(c.path, c.s + c.len * 0.3), l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        c.x = p.x; c.z = p.z; c.dx = (b.x - a.x) / l; c.dz = (b.z - a.z) / l;
        c.mesh.visible = true; c.mesh.position.set(c.x, Math.abs(Math.sin(c.s * 1.7)) * 0.03, c.z); c.mesh.rotation.y = Math.atan2(c.dx, c.dz); c.mesh.scale.setScalar(Math.min(1, 0.3 + c.s / 6));
        const from = Math.hypot(c.x, c.z); if (!c.passed && c.s > ROADS.start && from > 9) c.passed = true;
        if (!c.honked && from < 24) { c.honked = true; Sound.play('pass'); }
        const inside = (o, r) => { const x = o.x - c.x, z = o.z - c.z; return Math.abs(x * c.dx + z * c.dz) < c.len / 2 + r && Math.abs(x * c.dz - z * c.dx) < c.wide / 2 + r; };
        for (const f of fighters) {
          if (c.hit.has(f) || !inside(f.pos, 0.34)) continue;
          if (f.pos.y < c.high - 0.25) { if (f.inv <= 0) { c.hit.add(f); knock(f, c); } }
          else if (f.pos.y < c.high + 0.15 && f.vel.y < 0 && f.state === 'move') { f.vel.y = 8; f.squash = 0.25; Sound.play('jump'); Puffs.ring(f.pos, 5, 0.18, 2); } // bounce off the roof
        }
        for (const q of props.slice()) if (!q.dead && !q.held && q.pos.y < c.high && inside(q.pos, 0.4)) smash(q, null);
      }
      if (phase !== 'calm' && !cars.length) {
        ribbons.forEach(m => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }); ribbons = [];
        phase = 'calm'; timer = ROADS.calm[0] + Math.random() * (ROADS.calm[1] - ROADS.calm[0]);
      }
    },
    // For the computer player: which way to step to get out of a car's path, or null.
    danger(f, look, skill) {
      for (const c of cars) {
        if (c.passed || c.hit.has(f)) continue;
        if (c.judged === undefined) c.judged = Math.random() < skill; if (!c.judged) continue;
        for (let t = 0; t < look; t += 0.08) {
          const s = c.s + c.speed * t; if (s < 0 || s >= c.path[c.path.length - 1].s) continue;
          const p = along(c.path, s), x = f.pos.x - p.x, z = f.pos.z - p.z, off = x * -p.dz + z * p.dx;
          if (Math.abs(x * p.dx + z * p.dz) > c.len / 2 + 0.6 || Math.abs(off) > c.wide / 2 + 0.9) continue;
          const side = Math.abs(off) < 0.15 ? (f.ai.side || 1) : Math.sign(off); return { x: -p.dz * side, z: p.dx * side, t };
        }
      }
      return null;
    },
  };
})();
