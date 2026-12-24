'use strict';
// ---------- tuning: change these to alter the feel ----------
const TUNE = {
  speed: 6, accel: 40, gravity: 25, jump: 9.6, hp: 180,
  punch: [{ dmg: 4, len: 0.26, at: 0.09 }, { dmg: 4, len: 0.26, at: 0.09 }, { dmg: 9, len: 0.44, at: 0.14 }],
  kick: { dmg: 8, len: 0.4, at: 0.08 },
  reach: 1.55, throwDmg: 14, bombDmg: 20, bombRadius: 2.7, shotDmg: 14,
  powerTime: 12, shotCost: 2.5, powerScale: 1.5, maxProps: 7,
};
// dodge is the chance of noticing a car, look how many seconds ahead it is seen
const AI = [{ think: 0.5, attack: 0.45, dmg: 0.7, dodge: 0.45, look: 0.5 }, { think: 0.28, attack: 0.7, dmg: 0.9, dodge: 0.75, look: 0.8 }, { think: 0.14, attack: 0.95, dmg: 1, dodge: 0.95, look: 1.1 }];
// Levels. floor is the ground height at a point. For the camera, zoom pulls it
// back, high is how steeply it looks down and aim is the height it looks at.
const STAGES = {
  quay: { build: Art.arena, solids: Art.solids, floor: () => 0, bound: { x: 10.6, z0: -6.9, z1: 7.1 }, zoom: 1, high: 0.58, aim: 1.2 },
  city: { build: City.build, solids: City.solids, floor: City.floor, bound: { x: 10.8, z0: -6.9, z1: 7.1 }, zoom: 1.24, high: 0.47, aim: 2.5 },
};

const $ = s => document.querySelector(s), rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- renderer and scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.background = (() => { // painted sky; only the top strip is ever visible
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#4fb4ee'); g.addColorStop(0.2, '#c9efff'); g.addColorStop(1, '#c9efff'); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
scene.fog = new THREE.Fog('#a9defa', 34, 100);
const camera = new THREE.PerspectiveCamera(46, 1, 1, 120);
scene.add(new THREE.HemisphereLight('#e4f2ff', '#c7a67c', 2.0));
const sun = new THREE.DirectionalLight('#ffe2b0', 2.7);
sun.position.set(-9, 17, 9); sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -20, right: 19, top: 16, bottom: -14, near: 1, far: 45 });
scene.add(sun);
let stageId = 'quay'; try { const s = localStorage.getItem('gem-rumble-level'); if (Object.hasOwn(STAGES, s)) stageId = s; } catch { /* storage blocked: start at the harbour */ }
let stage = STAGES[stageId], world = stage.world = stage.build(); scene.add(world.group);
Puffs.init(scene); Sound.place(stageId);

// Graphics settings. height caps the drawing height in pixels, before the resolution slider;
// the result is then scaled to the window. models is the detail tier in art.js, 0 to 3.
const GFX = {
  low: { height: 540, shadow: 1024, soft: 1, models: 0 },
  medium: { height: 900, shadow: 1536, soft: 1, models: 1 },
  high: { height: 1440, shadow: 3072, soft: 1.5, models: 2, post: true, ao: 10 },
  ultra: { height: 2160, shadow: 4096, soft: 2, models: 3, post: true, ao: 20 },
};
// Auto starts at the top of this list and steps down if the machine can't hold the frame rate.
const AUTO = [['high', 1440], ['medium', 900], ['medium', 800], ['medium', 720], ['low', 540]]; let quality = 0;
const gfx = { preset: 'auto', scale: 100 }, post = Post(renderer, scene, camera);
try { const s = JSON.parse(localStorage.getItem('gem-rumble-gfx')); if (s && (s.preset === 'auto' || Object.hasOwn(GFX, s.preset))) { gfx.preset = s.preset; gfx.scale = clamp(Math.round(s.scale / 25) * 25 || 100, 50, 200); } } catch { /* storage blocked or damaged: use the defaults */ }
const gfxNow = () => gfx.preset === 'auto' ? AUTO[quality] : [gfx.preset, GFX[gfx.preset].height];
function resize() {
  const w = innerWidth, h = innerHeight, [name, height] = gfxNow(), set = GFX[name];
  const most = Math.min(8192, renderer.capabilities.maxTextureSize) / Math.max(w, h), ratio = Math.min(most, Math.min(devicePixelRatio, height / h) * gfx.scale / 100);
  renderer.setPixelRatio(Math.min(most, Math.max(devicePixelRatio, ratio)));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (sun.shadow.mapSize.x !== set.shadow) { sun.shadow.mapSize.set(set.shadow, set.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  sun.shadow.radius = set.soft; sun.shadow.normalBias = set.soft > 1 ? 0.07 : 0.03; // wider blur needs more offset to avoid stripes
  post.setup(Math.max(1, Math.floor(w * ratio)), Math.max(1, Math.floor(h * ratio)), !!set.post, set.ao); world.detail(!!set.post); Art.setDetail(set.models, scene);
}
function setGfx(preset, scale) {
  if (preset !== gfx.preset) quality = 0;
  gfx.preset = preset; gfx.scale = scale; resize(); showGfx();
  try { localStorage.setItem('gem-rumble-gfx', JSON.stringify(gfx)); } catch { /* not saved, still applied */ }
}
function showGfx() {
  document.querySelectorAll('#gfx button').forEach(b => b.classList.toggle('sel', b.dataset.g === gfx.preset));
  $('#gfx [data-g=auto]').textContent = gfx.preset === 'auto' ? `Auto (${gfxNow()[0]})` : 'Auto';
  $('#scale').value = gfx.scale; $('#scaleText').textContent = gfx.scale + '%';
}
document.querySelectorAll('#gfx button').forEach(b => b.onclick = () => { setGfx(b.dataset.g, gfx.scale); b.blur(); });
$('#scale').oninput = e => setGfx(gfx.preset, +e.target.value);
showGfx();
addEventListener('resize', resize); resize();

// ---------- particles ----------
const FX = (() => {
  const N = 260, m = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.16), new THREE.MeshBasicMaterial(), N);
  const list = Array.from({ length: N }, () => ({ p: V(), v: V(), life: 0, max: 1, s: 1, g: 1 })), o = new THREE.Object3D(), c = new THREE.Color();
  let head = 0; m.frustumCulled = false; scene.add(m);
  for (let i = 0; i < N; i++) m.setColorAt(i, c.set('#fff'));
  return {
    burst(p, color, n, speed, size = 1, g = 14) {
      while (n--) {
        const q = list[head], a = rnd(0, 6.28);
        q.p.copy(p); q.v.set(Math.cos(a) * rnd(0.2, 1), rnd(0.1, 1.1), Math.sin(a) * rnd(0.2, 1)).multiplyScalar(speed);
        q.max = q.life = rnd(0.3, 0.7); q.s = size * rnd(0.6, 1.3); q.g = g;
        m.setColorAt(head, c.set(color)); m.instanceColor.needsUpdate = true; head = (head + 1) % N;
      }
    },
    update(dt) {
      list.forEach((q, i) => {
        q.life -= dt; o.scale.setScalar(q.life > 0 ? q.s * q.life / q.max * 1.4 : 0);
        if (q.life > 0) { q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < 0.05) { q.p.y = 0.05; q.v.y *= -0.4; } o.position.copy(q.p); o.rotation.set(q.life * 9, q.life * 7, i); }
        o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
})();

// ---------- state ----------
let fighters = [], props = [], gems = [], buns = [], shots = [];
let mode = 'title', level = 1, time = 0, propTimer = 0, gemTimer = 0, stop = 0, shake = 0, endT = 0, bannerT = 0;

function makeFighter(kind, name, x, human) {
  const rig = Art.fighter(kind); scene.add(rig.root);
  return {
    kind, name, human, rig, pos: V(x, 0, 0), vel: V(), yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2, hp: TUNE.hp, gems: [], power: 0,
    state: 'move', t: 0, combo: 0, hitDone: false, inv: 0, launch: 0, landed: false, trail: 0, carry: null, ground: true, flash: 0, walk: 0, shotCd: 0, dmg: 1, squash: 0,
    in: { x: 0, z: 0 }, buf: { attack: 0, jump: 0, grab: 0, special: 0 }, ai: { t: 0, goal: 'fight', target: null, side: 1, stuck: 0 },
  };
}
function reset(newMode) {
  fighters.forEach(f => { scene.remove(f.rig.root); f.rig.body.children.forEach(m => m.geometry.dispose()); f.rig.material.dispose(); });
  [...props, ...gems, ...buns, ...shots].forEach(o => scene.remove(o.mesh));
  props = []; gems = []; buns = []; shots = []; Traffic.reset(world);
  mode = newMode; time = 0; propTimer = 6; gemTimer = 1.2; stop = 0; endT = 0;
  fighters = [makeFighter('crumb', 'Crumb', -4, newMode === 'play'), makeFighter('morel', 'Morel', 4, false)];
  fighters[1].dmg = newMode === 'play' ? AI[level].dmg : 1;
  for (const [k, x, z] of [['crate', -2, 3.5], ['barrel', 2.5, -4], ['bomb', 0, -1.8], ['crate', 3, 4.6], ['barrel', -8.5, 3], ['crate', 8.6, -3.5]]) addProp(k, x, 0, z);
  if (newMode === 'play') banner('Fight!', 1);
}
function setStage(id) {
  if (id !== stageId) {
    scene.remove(world.group); stageId = id; stage = STAGES[id]; world = stage.world || (stage.world = stage.build());
    scene.add(world.group); Art.refresh(world.group); world.detail(!!GFX[gfxNow()[0]].post); Sound.place(id);
    try { localStorage.setItem('gem-rumble-level', id); } catch { /* not saved */ }
    reset('title'); showMenu('Gem Rumble', $('#sub').dataset.start, 'Fight (Enter or A)');
  }
  document.querySelectorAll('#level button').forEach(b => b.classList.toggle('sel', b.dataset.l === stageId));
}
function banner(text, secs) { $('#banner').textContent = text; $('#banner').classList.add('on'); bannerT = secs; }

// ---------- collision ----------
const resting = p => !p.held && !p.thrown;
function floorAt(x, z, y, m, self) {
  let h = stage.floor(x, z);
  for (const s of stage.solids) if (x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m && y >= s.h - 0.3) h = Math.max(h, s.h);
  for (const p of props) if (p !== self && resting(p) && Math.hypot(x - p.pos.x, z - p.pos.z) < 0.45 + m && y >= p.pos.y + 0.65) h = Math.max(h, p.pos.y + 0.95);
  return h;
}
function pushOut(o, r, self) { // returns true when something solid was touched
  const p = o.pos; let hit = false;
  for (const s of stage.solids) {
    if (p.y >= s.h - 0.3 || p.x <= s.x0 - r || p.x >= s.x1 + r || p.z <= s.z0 - r || p.z >= s.z1 + r) continue;
    const d = [p.x - s.x0 + r, s.x1 + r - p.x, p.z - s.z0 + r, s.z1 + r - p.z], i = d.indexOf(Math.min(...d));
    if (i === 0) p.x = s.x0 - r; else if (i === 1) p.x = s.x1 + r; else if (i === 2) p.z = s.z0 - r; else p.z = s.z1 + r;
    hit = true;
  }
  for (const q of props) {
    if (q === self || !resting(q) || p.y >= q.pos.y + 0.65 || p.y + 1 < q.pos.y) continue;
    const dx = p.x - q.pos.x, dz = p.z - q.pos.z, d = Math.hypot(dx, dz) || 0.01, R = r + 0.42;
    if (d < R) { p.x = q.pos.x + dx / d * R; p.z = q.pos.z + dz / d * R; hit = true; }
  }
  const x = clamp(p.x, -stage.bound.x, stage.bound.x), z = clamp(p.z, stage.bound.z0, stage.bound.z1);
  if (x !== p.x || z !== p.z) { p.x = x; p.z = z; hit = true; }
  return hit;
}

// ---------- props, gems, food ----------
function addProp(kind, x, y, z) {
  const mesh = Art.prop(kind); mesh.rotation.y = rnd(0, 6.28); scene.add(mesh);
  const p = { kind, mesh, pos: V(x, y, z), vel: V(), held: null, thrown: null, dead: false };
  props.push(p); return p;
}
function smash(p, by) {
  if (p.dead) return; p.dead = true; scene.remove(p.mesh);
  if (p.held) p.held.carry = null;
  const c = p.pos.clone(); c.y += 0.5;
  if (p.kind === 'bomb') {
    Sound.play('boom'); FX.burst(c, '#ffb52e', 30, 9, 2); FX.burst(c, '#ff5a2a', 24, 6, 2.4); FX.burst(c, '#4a4a52', 16, 4, 2.4, -2); shake = 0.55;
    for (const f of fighters) if (f.pos.distanceTo(p.pos) < TUNE.bombRadius) hurt(f, TUNE.bombDmg, f.pos.x - p.pos.x, f.pos.z - p.pos.z, true);
    for (const q of props.slice()) if (!q.dead && q.pos.distanceTo(p.pos) < TUNE.bombRadius) smash(q, by);
  } else {
    Sound.play('crash'); FX.burst(c, '#b98246', 14, 5, 1.6); FX.burst(c, '#6b4424', 8, 4, 1.4);
    if (Math.random() < 0.3) { const m = Art.bun(); scene.add(m); buns.push({ mesh: m, pos: c.clone(), vel: V(0, 4, 0), life: 12 }); }
  }
}
function addGem(id, x, y, z, vx = 0, vy = 0, vz = 0) {
  const mesh = Art.gem(id); scene.add(mesh);
  gems.push({ id, mesh, pos: V(x, y, z), vel: V(vx, vy, vz), wait: vy ? 0.55 : 0 });
}
function dropGem(f, power = 5) {
  if (!f.gems.length) return; const a = rnd(0, 6.28);
  addGem(f.gems.pop(), f.pos.x, f.pos.y + 1.3, f.pos.z, Math.cos(a) * power, 7, Math.sin(a) * power);
}
function fall(o, dt, m, bounce) {
  o.vel.y -= TUNE.gravity * dt; o.pos.addScaledVector(o.vel, dt); pushOut(o, m, o);
  const h = floorAt(o.pos.x, o.pos.z, o.pos.y - Math.min(0, o.vel.y * dt) + 0.05, 0, o);
  if (o.pos.y <= h && o.vel.y <= 0) { o.pos.y = h; o.vel.y = o.vel.y < -3 ? -o.vel.y * bounce : 0; o.vel.x *= 0.6; o.vel.z *= 0.6; return true; }
  return false;
}
function updateItems(dt) {
  if ((propTimer -= dt) < 0) {
    propTimer = 4;
    if (props.length < TUNE.maxProps) addProp(['crate', 'crate', 'barrel', 'bomb'][Math.random() * 4 | 0], rnd(-9, 9), 13, rnd(-5.5, 6));
  }
  // The three gems enter one at a time.
  if ((gemTimer -= dt) < 0) {
    gemTimer = 5;
    const used = [...gems.map(g => g.id), ...fighters.flatMap(f => f.gems)], id = [0, 1, 2].find(i => !used.includes(i));
    if (id !== undefined && !fighters.some(f => f.power > 0)) { addGem(id, rnd(-5, 5), 9, rnd(-3, 4)); }
  }
  for (const p of props.slice()) {
    if (p.dead) continue;
    if (p.held) { const f = p.held; p.pos.set(f.pos.x, f.pos.y + 1.95 * f.rig.root.scale.y, f.pos.z); p.mesh.rotation.set(0, f.yaw, 0); }
    else if (p.thrown) {
      p.vel.y -= 12 * dt; p.pos.addScaledVector(p.vel, dt); p.mesh.rotation.x += 9 * dt;
      const by = p.thrown, victim = fighters.find(f => f !== by && f.inv <= 0 && f.state !== 'ko' && flat(f.pos, p.pos) < 0.95 && p.pos.y < f.pos.y + 1.7 && p.pos.y + 0.9 > f.pos.y);
      if (victim) { if (p.kind !== 'bomb') hurt(victim, TUNE.throwDmg * by.dmg, p.vel.x, p.vel.z, true); smash(p, by); }
      else if (p.pos.y <= floorAt(p.pos.x, p.pos.z, p.pos.y + 0.4, 0, p) || pushOut(p, 0.35, p)) smash(p, by);
    } else {
      const v = p.vel.y; fall(p, dt, 0.4, 0.15);
      if (v < -8) for (const f of fighters) if (flat(f.pos, p.pos) < 0.8 && Math.abs(f.pos.y + 1 - p.pos.y) < 0.8) { hurt(f, 8, f.pos.x - p.pos.x, f.pos.z - p.pos.z, true); smash(p); break; }
    }
    p.mesh.position.copy(p.pos);
  }
  props = props.filter(p => !p.dead);
  for (const g of gems.slice()) {
    if (fall(g, dt, 0.3, 0.55) && g.scatter) { g.vel.x = g.vel.z = 0; g.scatter = false; } g.wait -= dt;
    g.mesh.position.set(g.pos.x, g.pos.y + 0.65 + Math.sin(time * 3 + g.id) * 0.1, g.pos.z); g.mesh.rotation.y += 2.5 * dt;
    if (Math.random() < 0.12) FX.burst(V(g.pos.x + rnd(-0.5, 0.5), g.pos.y + rnd(0.3, 1.2), g.pos.z), '#ffffff', 1, 0.5, 0.6, -1);
    const f = g.wait <= 0 && fighters.find(f => !f.power && !['down', 'ko'].includes(f.state) && flat(f.pos, g.pos) < 0.95 && Math.abs(f.pos.y - g.pos.y) < 1.6);
    if (f) {
      gems.splice(gems.indexOf(g), 1); scene.remove(g.mesh); g.mesh.material.dispose(); f.gems.push(g.id);
      Sound.play('gem'); FX.burst(g.mesh.position, Art.gemColors[g.id], 12, 4);
      if (f.gems.length === 3) powerUp(f);
    }
  }
  for (const b of buns.slice()) {
    fall(b, dt, 0.3, 0.4); b.life -= dt; b.mesh.position.copy(b.pos); b.mesh.rotation.y += 2 * dt; b.mesh.visible = b.life > 3 || Math.sin(b.life * 20) > 0;
    const f = fighters.find(f => f.state === 'move' && flat(f.pos, b.pos) < 0.9 && Math.abs(f.pos.y - b.pos.y) < 1.3);
    if (f) { f.hp = Math.min(TUNE.hp, f.hp + 25); Sound.play('heal'); FX.burst(b.pos, '#9bf08a', 12, 4); }
    if (f || b.life < 0) { buns.splice(buns.indexOf(b), 1); scene.remove(b.mesh); }
  }
  for (const s of shots.slice()) {
    const e = fighters.find(f => f !== s.by); s.life -= dt;
    const want = Math.atan2(e.pos.x - s.pos.x, e.pos.z - s.pos.z), d = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
    s.yaw += clamp(d, -0.9 * dt, 0.9 * dt); // gentle homing
    s.pos.x += Math.sin(s.yaw) * 13 * dt; s.pos.z += Math.cos(s.yaw) * 13 * dt;
    s.mesh.position.copy(s.pos); s.mesh.rotation.x += 8 * dt; s.mesh.rotation.y += 6 * dt;
    if (Math.random() < 0.6) FX.burst(s.pos, s.color, 1, 1.5, 1.5, 0);
    let gone = s.life < 0 || Math.abs(s.pos.x) > 13 || s.pos.z < -8 || s.pos.z > 9;
    if (flat(e.pos, s.pos) < 1 && Math.abs(e.pos.y + 0.8 - s.pos.y) < 1.2 && hurt(e, TUNE.shotDmg * s.by.dmg, Math.sin(s.yaw), Math.cos(s.yaw), true)) gone = true;
    const q = !gone && props.find(p => !p.held && flat(p.pos, s.pos) < 0.8 && Math.abs(p.pos.y + 0.5 - s.pos.y) < 1); if (q) { smash(q, s.by); gone = true; }
    if (stage.solids.some(b => s.pos.x > b.x0 && s.pos.x < b.x1 && s.pos.z > b.z0 && s.pos.z < b.z1 && s.pos.y < b.h)) gone = true;
    if (gone) { FX.burst(s.pos, s.color, 14, 5, 1.6); shots.splice(shots.indexOf(s), 1); scene.remove(s.mesh); s.mesh.material.dispose(); }
  }
}

// ---------- fighting ----------
function powerUp(f) {
  f.power = TUNE.powerTime; f.inv = 0.8; f.shotCd = 0.4; stop = 0.25; shake = 0.3;
  Sound.play('power'); FX.burst(V(f.pos.x, f.pos.y + 1, f.pos.z), f.rig.glow, 40, 8, 1.8);
  if (mode === 'play') banner(f.name + ' powers up!', 1.1);
}
// Used gems fly to three spots a third of a turn apart around the arena,
// choosing the rotation that lands them farthest from both fighters.
function powerDown(f) {
  f.power = 0; f.shotCd = 0;
  let spots, best = -1;
  for (let n = 0; n < 12; n++) {
    const a = rnd(0, 6.28), s = [0, 1, 2].map(i => ({ x: Math.cos(a + i * 2.094) * 8, z: Math.sin(a + i * 2.094) * 5.2 }));
    const near = Math.min(...s.flatMap(p => fighters.map(o => flat(p, o.pos))));
    if (near > best) { best = near; spots = s; }
  }
  const y = f.pos.y + 1.3, vy = 13, t = (vy + Math.sqrt(vy * vy + 2 * TUNE.gravity * y)) / TUNE.gravity;
  while (f.gems.length) {
    const p = spots.pop();
    addGem(f.gems.pop(), f.pos.x, y, f.pos.z, (p.x - f.pos.x) / t, vy, (p.z - f.pos.z) / t);
    Object.assign(gems[gems.length - 1], { wait: t, scatter: true });
  }
}
function setState(f, s) { f.state = s; f.t = 0; f.hitDone = false; }
function hurt(f, dmg, dx, dz, strong) {
  if (f.inv > 0 || f.state === 'ko' || mode === 'over') return false;
  const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  f.hp = Math.max(0, f.hp - dmg); f.flash = 0.14;
  const at = V(f.pos.x - dx * 0.4, f.pos.y + 1, f.pos.z - dz * 0.4);
  FX.burst(at, '#fff6c8', strong ? 16 : 8, strong ? 8 : 5, 1.2);
  Sound.play(strong ? 'big' : 'hit'); stop = Math.max(stop, strong ? 0.09 : 0.045); shake = Math.max(shake, strong ? 0.3 : 0.1);
  if (f.carry && strong) { f.carry.held = null; f.carry.vel.set(0, 2, 0); f.carry = null; }
  if (f.hp <= 0) {
    if (f.power) powerDown(f);
    setState(f, 'ko'); f.vel.set(dx * 9, 8, dz * 9); f.yaw = Math.atan2(-dx, -dz); stop = 0.3;
    mode = mode === 'play' ? 'over' : mode; endT = 0; Sound.play('ko');
    if (mode === 'over') banner(fighters.find(o => o !== f).name + ' wins!', 99);
    return true;
  }
  if (strong) {
    if (!f.power) dropGem(f);
    setState(f, 'down'); f.vel.set(dx * (f.power ? 4 : 7.5), f.power ? 4 : 6.5, dz * (f.power ? 4 : 7.5)); f.yaw = Math.atan2(-dx, -dz);
  } else if (!f.power) { setState(f, 'hurt'); f.vel.x = dx * 2.5; f.vel.z = dz * 2.5; }
  return true;
}
function startAttack(f, foe, n) {
  setState(f, 'attack'); f.combo = n; f.buf.attack = 0; Sound.play('swing');
  if (flat(f.pos, foe.pos) < 2.8) f.yaw = Math.atan2(foe.pos.x - f.pos.x, foe.pos.z - f.pos.z); // aim assist
  else if (f.in.x || f.in.z) f.yaw = Math.atan2(f.in.x, f.in.z);
  if (n < 3) { const v = n === 2 ? 6.5 : 4; f.vel.x = Math.sin(f.yaw) * v; f.vel.z = Math.cos(f.yaw) * v; }
}
function strike(f, foe, a) {
  const boost = f.power ? TUNE.powerScale : 1, sx = Math.sin(f.yaw), sz = Math.cos(f.yaw), reach = TUNE.reach * (f.power ? 1.25 : 1);
  const inFront = o => { const d = flat(f.pos, o.pos); return d < reach && Math.abs(o.pos.y - f.pos.y) < 1.3 && (d < 0.5 || ((o.pos.x - f.pos.x) * sx + (o.pos.z - f.pos.z) * sz) / d > 0.25); };
  if (inFront(foe) && hurt(foe, a.dmg * f.dmg * boost, sx, sz, f.combo >= 2)) return true;
  const p = props.find(p => resting(p) && inFront(p)); if (p) { smash(p, f); return true; }
  return false;
}
function throwProp(f, foe) {
  const p = f.carry; f.carry = null; p.held = null; p.thrown = f;
  const d = flat(f.pos, foe.pos), facing = Math.sin(f.yaw) * (foe.pos.x - f.pos.x) + Math.cos(f.yaw) * (foe.pos.z - f.pos.z);
  let vy = 1.5;
  if (facing > d * 0.5) { f.yaw = Math.atan2(foe.pos.x - f.pos.x, foe.pos.z - f.pos.z); const t = d / 14; vy = clamp((foe.pos.y + 0.4 - p.pos.y) / Math.max(t, 0.12) + 6 * t, -9, 6); }
  p.vel.set(Math.sin(f.yaw) * 14, vy, Math.cos(f.yaw) * 14); setState(f, 'throw'); Sound.play('toss');
}
function fireShot(f) {
  f.shotCd = 0.7; f.power = Math.max(0.05, f.power - TUNE.shotCost); setState(f, 'throw'); Sound.play('shot'); shake = 0.2;
  const foe = fighters.find(o => o !== f), yaw = Math.atan2(foe.pos.x - f.pos.x, foe.pos.z - f.pos.z); f.yaw = yaw;
  for (const a of [-0.32, 0, 0.32]) {
    const color = '#' + f.rig.glow.getHexString(), mesh = new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ color })); scene.add(mesh);
    shots.push({ by: f, mesh, color, yaw: yaw + a, life: 1.6, pos: V(f.pos.x + Math.sin(yaw + a) * 0.8, f.pos.y + 0.9, f.pos.z + Math.cos(yaw + a) * 0.8) });
  }
}
const shotGeo = new THREE.IcosahedronGeometry(0.4, 0);

function updateFighter(f, foe, dt) {
  const i = f.in, b = f.buf; f.t += dt; f.inv -= dt; f.flash -= dt; f.shotCd -= dt;
  for (const k in b) b[k] -= dt;
  if (f.power > 0 && (f.power -= dt) <= 0) powerDown(f);
  const speed = TUNE.speed * (f.power ? 1.2 : 1) * (f.carry ? 0.75 : 1), len = Math.hypot(i.x, i.z);
  let mx = 0, mz = 0, acc = TUNE.accel;
  if (f.state === 'move') {
    if (len > 0.1) {
      mx = i.x / Math.max(1, len) * speed; mz = i.z / Math.max(1, len) * speed;
      const w = Math.atan2(i.x, i.z); f.yaw += Math.atan2(Math.sin(w - f.yaw), Math.cos(w - f.yaw)) * (1 - Math.exp(-16 * dt));
    }
    if (b.jump > 0 && f.ground) { b.jump = 0; f.vel.y = TUNE.jump; f.ground = false; f.squash = 0.25; Sound.play('jump'); FX.burst(f.pos, '#e8dcc0', 6, 2.5); }
    if (f.carry && (b.grab > 0 || b.attack > 0)) { b.grab = b.attack = 0; throwProp(f, foe); }
    else if (b.special > 0 && f.power > 0 && f.shotCd <= 0) { b.special = 0; fireShot(f); }
    else if (b.attack > 0) startAttack(f, foe, f.ground ? 0 : 3);
    else if (b.grab > 0) {
      const p = props.filter(p => resting(p) && Math.abs(p.pos.y - f.pos.y) < 1.1 && flat(p.pos, f.pos) < 1.6).sort((p, q) => flat(p.pos, f.pos) - flat(q.pos, f.pos))[0];
      if (p) { b.grab = 0; f.carry = p; p.held = f; p.vel.set(0, 0, 0); f.squash = -0.2; Sound.play('grab'); }
    }
    if (!f.ground) acc *= 0.5;
  } else if (f.state === 'attack') {
    const a = f.combo === 3 ? TUNE.kick : TUNE.punch[f.combo]; acc = f.combo === 3 ? 3 : 22;
    if (f.t >= a.at && f.t < a.at + 0.1 && !f.hitDone) f.hitDone = strike(f, foe, a);
    if (f.t >= a.len) { if (f.combo < 2 && b.attack > 0) startAttack(f, foe, f.combo + 1); else setState(f, 'move'); }
  } else if (f.state === 'throw') { acc = 25; if (f.t > 0.28) setState(f, 'move'); }
  else if (f.state === 'hurt') { acc = 9; if (f.t > 0.34) setState(f, 'move'); }
  else if (f.state === 'down') { acc = f.ground ? 14 : 0; if (!f.ground) f.t = Math.min(f.t, 0.3); if (f.t > 0.8) { setState(f, 'move'); f.inv = 0.7; } }
  else if (f.state === 'ko') acc = f.ground ? 12 : 0;
  const dx = mx - f.vel.x, dz = mz - f.vel.z, d = Math.hypot(dx, dz), k = d ? Math.min(1, acc * dt / d) : 0;
  f.vel.x += dx * k; f.vel.z += dz * k; f.vel.y -= TUNE.gravity * dt;
  const oldY = f.pos.y, from = f.launch ? f.pos.clone() : null; f.pos.addScaledVector(f.vel, dt); f.touch = pushOut(f, 0.42);
  const h = floorAt(f.pos.x, f.pos.z, oldY + 0.02, 0.15);
  if (f.ground && f.vel.y <= 0 && f.pos.y > h && f.pos.y - h < 0.25) f.pos.y = h; // walk down kerbs without hopping
  if (f.pos.y <= h && f.vel.y <= 0) {
    if (!f.ground && f.vel.y < -4) { f.squash = -0.28; FX.burst(f.pos, '#e8dcc0', 5, 2); }
    f.pos.y = h; f.vel.y = 0; f.ground = true;
  } else f.ground = false;
  if (from) launchTrail(f, from);
}
function separate() {
  const [a, b] = fighters, d = flat(a.pos, b.pos) || 0.01;
  if (d < 0.85 && Math.abs(a.pos.y - b.pos.y) < 1.2 && ![a, b].some(f => ['down', 'ko'].includes(f.state))) {
    const k = (0.85 - d) / 2 / d, x = (a.pos.x - b.pos.x || 0.01) * k, z = (a.pos.z - b.pos.z) * k; a.pos.x += x; a.pos.z += z; b.pos.x -= x; b.pos.z -= z;
  }
}

// ---------- computer player ----------
function think(f, foe, dt) {
  const a = f.ai, i = f.in, L = AI[mode === 'title' ? 1 : level], d = flat(f.pos, foe.pos), foeDown = ['down', 'ko'].includes(foe.state) || foe.inv > 0;
  const nearest = l => l.slice().sort((p, q) => flat(p.pos, f.pos) - flat(q.pos, f.pos))[0];
  if ((a.t -= dt) <= 0) {
    a.t = L.think * rnd(0.7, 1.4); a.act = Math.random() < L.attack; a.side = Math.random() < 0.2 ? -a.side : a.side;
    const g = nearest(gems), bun = f.hp < TUNE.hp * 0.7 && nearest(buns), p = nearest(props.filter(p => resting(p) && p.pos.y < f.pos.y + 1 && p.vel.y > -1));
    if (f.power) a.goal = 'fight';
    else if (f.carry) a.goal = 'throw';
    else if (g && flat(g.pos, f.pos) < d + 4) { a.goal = 'go'; a.target = g; }
    else if (bun) { a.goal = 'go'; a.target = bun; }
    else if (p && (foe.power ? flat(p.pos, f.pos) < 5 : d > 3 && flat(p.pos, f.pos) < 4 && Math.random() < 0.4)) { a.goal = 'prop'; a.target = p; }
    else if (foe.power || (foeDown && Math.random() < 0.6)) a.goal = 'flee';
    else a.goal = 'fight';
  }
  let tx = foe.pos.x - f.pos.x, tz = foe.pos.z - f.pos.z, go = 1;
  if (a.goal === 'go' || a.goal === 'prop') {
    tx = a.target.pos.x - f.pos.x; tz = a.target.pos.z - f.pos.z;
    if (a.goal === 'prop') { if (a.target.dead || a.target.held) a.t = 0; else if (Math.hypot(tx, tz) < 1.4) { f.buf.grab = 0.1; a.t = 0; } }
    else if (a.target.pos.y > f.pos.y + 0.5 && Math.hypot(tx, tz) < 2.5) f.buf.jump = 0.1;
    if (d < 1.4 && a.act && !foeDown) { f.buf.attack = 0.1; }
  } else if (a.goal === 'flee') {
    const cx = -f.pos.x * 0.35, cz = -f.pos.z * 0.35; // drift to the middle to avoid corners
    [tx, tz] = [-tx / d * 3 + cx - tz / d * 2 * a.side, -tz / d * 3 + cz + tx / d * 2 * a.side]; if (d > 7) go = 0;
  } else if (a.goal === 'throw') { if (d < 7 && a.act && !foeDown) f.buf.grab = 0.1; if (d < 3) go = 0.3; }
  else {
    if (f.power && f.shotCd <= 0 && d > 2.5 && d < 9 && a.act && !foeDown) f.buf.special = 0.1;
    if (d < 1.4) { go = 0; if (a.act && !foeDown) f.buf.attack = 0.12; }
    if (foe.pos.y > f.pos.y + 0.6 && d < 2.8) f.buf.jump = 0.1;
  }
  const n = Math.hypot(tx, tz) || 1; i.x = tx / n * go; i.z = tz / n * go;
  a.stuck = f.touch && go && Math.hypot(f.vel.x, f.vel.z) > 1 ? a.stuck + dt : 0;
  if (a.stuck > 0.25) { f.buf.jump = 0.1; a.stuck = 0; }
  const car = Traffic.danger(f, L.look, L.dodge); if (car) { i.x = car.x; i.z = car.z; f.buf.attack = 0; if (car.t < 0.25) f.buf.jump = 0.1; }
}

// ---------- animation ----------
function animate(f, dt) {
  const r = f.rig, sp = Math.hypot(f.vel.x, f.vel.z), running = f.state === 'move' && f.ground && sp > 0.6;
  f.walk += sp * dt * 2.6; f.squash = damp(f.squash, 0, 11, dt);
  let aL = 0, aR = 0, zL = 0.25, zR = -0.25, lL = 0, lR = 0, tilt = 0, twist = 0, y = 0, k = 18;
  if (running) { const s = Math.sin(f.walk); aL = s * 0.9; aR = -s * 0.9; lL = -s * 1.1; lR = s * 1.1; tilt = 0.16; y = Math.abs(Math.cos(f.walk)) * 0.09; }
  else { const s = Math.sin(time * 4 + f.pos.x); y = s * 0.015; aL = -0.5 + s * 0.07; aR = -0.5 - s * 0.07; }
  if (!f.ground && f.state === 'move') { zL = 1.5; zR = -1.5; lL = -0.7; lR = 0.4; }
  if (f.state === 'attack') {
    k = 45; const c = f.combo;
    if (c === 3) { lL = -1.6; lR = 0.6; tilt = -0.25; aL = aR = 0.6; }
    else { const back = f.t < TUNE.punch[c].at * 0.6; if (c === 1) { aR = back ? 0.8 : -1.6; aL = -0.6; twist = back ? -0.5 : 0.5; } else { aL = back ? 0.9 : c === 2 ? -2.5 : -1.6; aR = c === 2 ? 0.8 : -0.6; twist = back ? 0.5 : -0.5; } tilt = 0.2; lL = -0.5; lR = 0.6; if (c === 2 && !back) y = 0.2; }
  }
  if (f.state === 'throw') { k = 35; aL = aR = f.t < 0.05 ? -3 : -1.2; tilt = 0.35; lL = -0.4; lR = 0.5; }
  if (f.carry) { aL = aR = -3; zL = 0.1; zR = -0.1; }
  if (f.state === 'hurt') { k = 40; tilt = -0.4; aL = aR = -0.9; }
  if (f.state === 'down' || f.state === 'ko') { k = 14; tilt = -1.5; y = 0.32; zL = 1.4; zR = -1.4; if (f.state === 'down' && f.t > 0.62) { tilt = 0; y = 0; } }
  if (mode === 'over' && f.state === 'move') { aL = aR = -2.9; y = Math.abs(Math.sin(time * 7)) * 0.35; }
  const D = (o, p, v) => { o[p] = damp(o[p], v, k, dt); };
  D(r.armL.rotation, 'x', aL); D(r.armR.rotation, 'x', aR); D(r.armL.rotation, 'z', zL); D(r.armR.rotation, 'z', zR);
  D(r.legL.rotation, 'x', lL); D(r.legR.rotation, 'x', lR); D(r.body.rotation, 'x', tilt); D(r.torso.rotation, 'y', twist); D(r.body.position, 'y', y);
  r.head.rotation.x = -r.body.rotation.x * 0.45;
  r.body.scale.set(1 - f.squash * 0.5, 1 + f.squash, 1 - f.squash * 0.5);
  const s = damp(r.root.scale.x, f.power ? 1.22 : 1, 10, dt); r.root.scale.setScalar(s);
  r.root.position.copy(f.pos); r.root.rotation.y = f.yaw; r.armour.visible = f.power > 0;
  r.root.visible = !(f.inv > 0 && !f.power && f.state === 'move' && Math.sin(time * 45) > 0.3);
  if (f.flash > 0) r.material.emissive.set('#ffffff'); else r.material.emissive.copy(r.glow);
  r.material.emissiveIntensity = f.flash > 0 ? 0.7 : f.power ? (f.power < 3 ? 0.12 + 0.12 * Math.sin(time * 18) : 0.2) : 0;
  if (f.power && Math.random() < 0.35) FX.burst(V(f.pos.x + rnd(-0.5, 0.5), f.pos.y + 0.2, f.pos.z + rnd(-0.5, 0.5)), r.glow, 1, 1.5, 1.1, -7);
}

// ---------- frame ----------
const camP = V(0, 9, 15), camT = V(0, 1, 0);
function updateCamera(dt) {
  const [a, b] = fighters, d = Math.max(Math.abs(a.pos.x - b.pos.x), Math.abs(a.pos.z - b.pos.z) * 1.5), wide = Math.max(1, 1.6 / camera.aspect);
  const z = clamp(10.5 + d * 0.62, 13.5, 19.5) * wide * stage.zoom, cx = clamp((a.pos.x + b.pos.x) / 2, mode === "title" ? -10 : -6, 6), cz = clamp((a.pos.z + b.pos.z) / 2, -4, 4);
  const off = mode === "title" ? -4.5 : 0;
  camT.x = damp(camT.x, cx + off, 4, dt); camT.y = damp(camT.y, stage.aim, 4, dt); camT.z = damp(camT.z, cz - 1.2, 4, dt);
  camP.x = damp(camP.x, cx * 0.85 + off, 4, dt); camP.y = damp(camP.y, z * stage.high + 1, 4, dt); camP.z = damp(camP.z, cz + z * 0.86, 4, dt);
  shake = Math.max(0, shake - dt * 0.9);
  camera.position.copy(camP); camera.position.x += rnd(-1, 1) * shake * 0.4; camera.position.y += rnd(-1, 1) * shake * 0.4; camera.lookAt(camT);
}
const hudEls = [0, 1].map(i => ({ bars: document.querySelectorAll(`#p${i} .bar i`), gems: document.querySelectorAll(`#p${i} .gems b`), pow: $(`#p${i} .pow`), key: '' }));
function updateHud() {
  $('#hud').style.visibility = mode === 'title' ? 'hidden' : 'visible';
  fighters.forEach((f, i) => {
    const h = hudEls[i], key = f.hp + '|' + f.gems.join() + '|' + Math.ceil(f.power * 10); if (key === h.key) return; h.key = key;
    h.bars.forEach(b => b.style.width = f.hp / TUNE.hp * 100 + '%'); h.pow.style.width = f.power / TUNE.powerTime * 60 + '%';
    h.gems.forEach((g, n) => { g.className = f.gems.includes(n) ? 'on' : ''; g.style.setProperty('--c', Art.gemColors[n]); });
  });
}
function update(dt) {
  if (mode === 'over') { endT += dt; if (endT < 1.2) dt *= 0.4; }
  if ((bannerT -= dt) < 0) $('#banner').classList.remove('on');
  if (stop > 0) { stop -= dt; updateCamera(dt); updateHud(); return; }
  time += dt;
  const [a, b] = fighters;
  if (mode === 'title' && fighters.some(f => f.state === 'ko' && f.t > 3)) reset('title');
  for (const [f, foe] of [[a, b], [b, a]]) {
    if (mode === 'over') f.in.x = f.in.z = 0; else if (f.human) readKeys(f); else think(f, foe, dt);
    updateFighter(f, foe, dt);
  }
  separate(); Traffic.update(dt); updateItems(dt); fighters.forEach(f => animate(f, dt)); FX.update(dt); Puffs.update(dt); updateCamera(dt); updateHud();
  if (mode === 'over' && endT > 2.6 && $('#menu').hidden) showMenu(fighters[0].hp > 0 ? 'You win!' : 'You lose', 'Pick a difficulty and go again.', 'Rematch (Enter or A)');
}

// ---------- input and menus ----------
const keys = {}, BTN = { KeyJ: 'attack', KeyZ: 'attack', KeyK: 'jump', KeyX: 'jump', Space: 'jump', KeyL: 'grab', KeyC: 'grab', KeyU: 'special', KeyV: 'special' };
let paused = false;
function readKeys(f) {
  const k = (...c) => c.some(x => keys[x]) ? 1 : 0;
  f.in.x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); f.in.z = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
  if (!f.in.x && !f.in.z) { f.in.x = pad.x; f.in.z = pad.z; }
}
// Xbox controller, using the browser's standard button numbers.
const PAD = { 0: 'jump', 1: 'grab', 2: 'attack', 3: 'special' }, DEAD = 0.25;
const pad = { x: 0, z: 0, held: [], id: -1, row: 0 };
function readPad() {
  pad.x = pad.z = 0;
  const pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(p => p && p.connected && p.mapping === 'standard');
  const g = pads.find(p => p.index === pad.id) || pads[0];
  if (!g) { pad.id = -1; pad.held = []; return; }
  const now = g.buttons.map(b => b.pressed), hit = i => now[i] && !pad.held[i];
  if (pad.id !== g.index) { pad.id = g.index; pad.held = now; }
  if (document.hasFocus()) {
    const [x, z] = g.axes, tilt = Math.hypot(x, z);
    if (tilt > DEAD) { const s = Math.min(1, (tilt - DEAD) / (0.95 - DEAD)) / tilt; pad.x = x * s; pad.z = z * s; }
    const dx = (now[15] ? 1 : 0) - (now[14] ? 1 : 0), dz = (now[13] ? 1 : 0) - (now[12] ? 1 : 0);
    if (dx || dz) { pad.x = dx; pad.z = dz; }
    if (!$('#menu').hidden) {
      const rows = ['#level', '#diff', '#gfx', '#res', '#music', '#effects'], down = (hit(13) ? 1 : 0) - (hit(12) ? 1 : 0), step = (hit(15) || hit(5) ? 1 : 0) - (hit(14) || hit(4) ? 1 : 0);
      if (down || step) { pad.row = clamp(pad.row + down, $('#level').hidden ? 1 : 0, 5); settings(pad.row > 1); rows.forEach((r, i) => $(r).classList.toggle('padrow', i === pad.row)); }
      if (step && pad.row === 0) { const all = Object.keys(STAGES); setStage(all[clamp(all.indexOf(stageId) + step, 0, all.length - 1)]); }
      if (step && pad.row === 1) document.querySelectorAll('#diff button')[clamp(level + step, 0, 2)].click();
      if (step && pad.row === 2) { const all = ['auto', ...Object.keys(GFX)]; setGfx(all[clamp(all.indexOf(gfx.preset) + step, 0, all.length - 1)], gfx.scale); }
      if (step && pad.row === 3) setGfx(gfx.preset, clamp(gfx.scale + step * 25, 50, 200));
      if (step && pad.row > 3) { const k = pad.row === 4 ? 'music' : 'effects'; setVolume(k, clamp(Sound.vol[k] + step * 10, 0, 100)); }
      if (hit(0) || hit(9)) start();
    } else if (mode === 'play') {
      if (hit(9)) pause();
      else for (const i in PAD) if (hit(i)) fighters[0].buf[PAD[i]] = 0.18;
    }
  }
  pad.held = now;
}
addEventListener('gamepaddisconnected', e => { if (e.gamepad.index === pad.id && mode === 'play' && !paused) pause(); });
// Browsers only allow sound after a click or key press, so a controller-only start stays silent until one happens.
for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { if (pad.id >= 0) Sound.init(); });
function showMenu(title, sub, go) { $('#title').textContent = title; $('#sub').textContent = sub; $('#go').textContent = go; $('#menu').hidden = false; $('#level').hidden = mode === 'play'; }
function settings(open) { $('#settings').hidden = !open; $('#controls').hidden = open; $('#more').textContent = open ? 'Show controls' : 'Settings'; }
function setVolume(k, v) { Sound.volume(k, v); showVolume(k); if (k === 'effects') Sound.play('hit'); } // so you can hear the level
function showVolume(k) { $(`#${k} input`).value = Sound.vol[k]; $(`#${k} output`).textContent = Sound.vol[k] ? Sound.vol[k] + '%' : 'Off'; }
for (const k of ['music', 'effects']) { $(`#${k} input`).oninput = e => setVolume(k, +e.target.value); showVolume(k); }
$('#more').onclick = e => { settings($('#settings').hidden); e.target.blur(); };
document.querySelectorAll('#level button').forEach(b => b.onclick = () => { setStage(b.dataset.l); b.blur(); });
function start() {
  Sound.init(); $('#menu').hidden = true;
  if (paused && mode === 'play') { paused = false; return; }
  paused = false; reset('play');
}
$('#go').onclick = start;
document.querySelectorAll('#diff button').forEach(b => b.onclick = () => {
  level = +b.dataset.d; document.querySelectorAll('#diff button').forEach(o => o.classList.toggle('sel', o === b));
  if (mode === 'play') fighters[1].dmg = AI[level].dmg; b.blur();
});
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const menu = !$('#menu').hidden;
  if (/^Arrow|Space/.test(e.code) && !menu) e.preventDefault();
  if (e.repeat) return; keys[e.code] = true;
  if (e.code === 'Enter' && menu) { e.preventDefault(); start(); }
  else if (e.code === 'KeyM') Sound.mute();
  else if (e.code === 'KeyF') $('#fps').style.display = $('#fps').style.display === 'block' ? 'none' : 'block';
  else if (e.code === 'KeyR' && mode !== 'title') { $('#menu').hidden = true; paused = false; reset('play'); }
  else if (e.code === 'Escape' && mode === 'play') { if (paused) start(); else pause(); }
  else if (BTN[e.code] && mode === 'play' && !paused) fighters[0].buf[BTN[e.code]] = 0.18;
});
addEventListener('keyup', e => { keys[e.code] = false; });
function pause() { paused = true; showMenu('Paused', 'Take a breath.', 'Resume (Enter or A)'); }
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (mode === 'play' && !paused) pause(); });

let last = performance.now(), frames = 0, acc = 0, settle = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.max(0, now - last) / 1000; last = now; // the first frame can be stamped before the page finished loading
  if (raw < 0.25) { // ignore tab switches
    frames++; acc += raw;
    if (acc > 1) {
      const fps = frames / acc; frames = acc = 0; $('#fps').textContent = `${fps.toFixed(0)} fps, ${gfxNow()[0]}, ${post.height}p`;
      if (gfx.preset !== 'auto' || fps >= 56) settle = 0; else if (++settle >= 3 && quality < AUTO.length - 1) { quality++; settle = 0; resize(); showGfx(); }
    }
  }
  readPad();
  if (!paused) { update(Math.min(raw, 1 / 30)); world.update(time); }
  post.render();
}
setStage(stageId); reset('title'); requestAnimationFrame(frame);
