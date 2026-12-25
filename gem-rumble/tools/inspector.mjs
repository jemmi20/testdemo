// Measures the fighters' generated meshes. It never runs in the game: index.html does not load it.
// Everything is measured on vertices made by the game's own merge(), fighter() and animate().
// Axes: +x is the fighter's left, +y is up, +z is forward. The fighter stands at the origin facing +z.
export const EXACT = 'exact: measured on the generated triangles, to floating-point precision';
export const SAMPLED = 'sampled: an approximation from a limited set of points';
export const BROAD = 'broad phase: bounding boxes only, not evidence that surfaces touch';
const LIMIT = { samples: 256, vertices: 500, points: 500, hits: 64, probes: 1500, inside: 300 };
const AXES = ['x', 'y', 'z'], FPS = 60;

// ---------- plain vector maths on [x, y, z] ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); };
const at = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], tri = (P, t) => [at(P, t * 3), at(P, t * 3 + 1), at(P, t * 3 + 2)];
const clean = v => typeof v === 'number' ? Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 + 0 : null : Array.isArray(v) || ArrayBuffer.isView(v) ? Array.from(v, clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, clean(x)])) : v;
const whole = (name, v, lo, hi, fallback) => { if (v === undefined || v === null) return fallback; if (!Number.isInteger(v) || v < lo || v > hi) throw Error(`${name} must be a whole number from ${lo} to ${hi}`); return v; };
const point = (name, v) => { if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)) throw Error(`${name} must be three numbers`); return v; };

export function boundsOf(P) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < min[k]) min[k] = P[i]; if (P[i] > max[k]) max[k] = P[i]; }
  return { min, max };
}
const sizeOf = b => sub(b.max, b.min), centerOf = b => b.min.map((v, k) => (v + b.max[k]) / 2);
const joinBounds = list => ({ min: AXES.map((_, k) => Math.min(...list.map(b => b.min[k]))), max: AXES.map((_, k) => Math.max(...list.map(b => b.max[k]))) });
const describe = b => { const [width, height, depth] = sizeOf(b); return { min: b.min, max: b.max, center: centerOf(b), width, height, depth }; };
const triBoxes = P => { const B = new Float64Array(P.length / 9 * 6); for (let t = 0; t < P.length / 9; t++) for (let k = 0; k < 3; k++) { const a = P[t * 9 + k], b = P[t * 9 + 3 + k], c = P[t * 9 + 6 + k]; B[t * 6 + k] = Math.min(a, b, c); B[t * 6 + 3 + k] = Math.max(a, b, c); } return B; };
export function moved(P, m) { // m is a column-major 4x4 matrix
  const out = new Float64Array(P.length);
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) out[i + k] = m[k] * P[i] + m[4 + k] * P[i + 1] + m[8 + k] * P[i + 2] + m[12 + k];
  return out;
}

// Gives vertices that sit at the same place one number, so shared edges can be followed.
export function weld(P, near = 1e-5) {
  const cells = new Map(), ids = new Int32Array(P.length / 3), points = [];
  for (let i = 0; i < ids.length; i++) {
    const p = at(P, i), c = p.map(v => Math.floor(v / near / 4)); let found = -1;
    search: for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const j of cells.get(`${c[0] + x},${c[1] + y},${c[2] + z}`) || []) if (len(sub(points[j], p)) < near) { found = j; break search; }
    if (found < 0) { found = points.push(p) - 1; const key = c.join(); if (cells.has(key)) cells.get(key).push(found); else cells.set(key, [found]); }
    ids[i] = found;
  }
  return { ids, points };
}
export function topology(P) {
  const { ids, points } = weld(P), edges = new Map(); let degenerate = 0;
  for (let i = 0; i < ids.length; i += 3) {
    const t = [ids[i], ids[i + 1], ids[i + 2]]; if (new Set(t).size < 3) { degenerate++; continue; }
    for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = Math.min(a, b) + ',' + Math.max(a, b); edges.set(key, (edges.get(key) || 0) + 1); }
  }
  return { ids, points, degenerate, closed: edges.size > 0 && [...edges.values()].every(n => n === 2) };
}

function nearestOnTriangle(p, [a, b, c]) { // Ericson, Real-Time Collision Detection, 5.1.5
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, ab, d1 / (d1 - d3 || 1));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, ac, d2 / (d2 - d6 || 1));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, sub(c, b), (d4 - d3) / (d4 - d3 + d5 - d6 || 1));
  const n = 1 / (va + vb + vc); return add(add(a, ab, vb * n), ac, vc * n);
}
// Distance from each point to the nearest triangle. Boxes only skip triangles that can't win.
function nearest(points, P, B = triBoxes(P)) {
  return points.map(p => {
    let best = Infinity, on = null;
    for (let t = 0; t < B.length / 6; t++) {
      let far = 0; for (let k = 0; k < 3; k++) { const d = Math.max(B[t * 6 + k] - p[k], 0, p[k] - B[t * 6 + 3 + k]); far += d * d; }
      if (far >= best) continue; const q = nearestOnTriangle(p, tri(P, t)), e = sub(p, q), d = dot(e, e); if (d < best) { best = d; on = q; }
    }
    return { point: p, on, distance: Math.sqrt(best) };
  });
}
const thin = (list, most) => list.length <= most ? list : Array.from({ length: most }, (_, i) => list[Math.floor(i * list.length / most)]);
const corners = P => weld(P).points;

// Does a segment pass through a triangle? Gives the point, or null.
function pierce(a, b, [p, q, r]) {
  const d = sub(b, a), e1 = sub(q, p), e2 = sub(r, p), h = cross(d, e2), det = dot(e1, h); if (Math.abs(det) < 1e-14) return null;
  const s = sub(a, p), u = dot(s, h) / det; if (u < 0 || u > 1) return null;
  const k = cross(s, e1), v = dot(d, k) / det; if (v < 0 || u + v > 1) return null;
  const t = dot(e2, k) / det; return t < 0 || t > 1 ? null : add(a, d, t);
}
export function crossings(P, Q) { // triangle pairs whose surfaces really cut each other
  const A = triBoxes(P), B = triBoxes(Q), whole = boundsOf(Q), hits = []; let pairs = 0;
  const near = t => AXES.every((_, k) => A[t * 6 + k] <= whole.max[k] && A[t * 6 + 3 + k] >= whole.min[k]);
  for (let i = 0; i < A.length / 6; i++) {
    if (!near(i)) continue; const x = tri(P, i);
    for (let j = 0; j < B.length / 6; j++) {
      if (A[i * 6] > B[j * 6 + 3] || A[i * 6 + 3] < B[j * 6] || A[i * 6 + 1] > B[j * 6 + 4] || A[i * 6 + 4] < B[j * 6 + 1] || A[i * 6 + 2] > B[j * 6 + 5] || A[i * 6 + 5] < B[j * 6 + 2]) continue;
      const y = tri(Q, j), found = []; for (let k = 0; k < 3; k++) for (const h of [pierce(x[k], x[(k + 1) % 3], y), pierce(y[k], y[(k + 1) % 3], x)]) if (h) found.push(h);
      if (found.length) { pairs++; hits.push(...found); }
    }
  }
  return { pairs, bounds: hits.length ? boundsOf(hits.flat()) : null };
}
export function inside(p, P) { // winding number: how much of the sky around p the mesh covers
  let sum = 0;
  for (let t = 0; t < P.length / 9; t++) { const [a, b, c] = tri(P, t).map(v => sub(v, p)), A = len(a), B = len(b), C = len(c); sum += 2 * Math.atan2(dot(a, cross(b, c)), A * B * C + dot(a, b) * C + dot(b, c) * A + dot(c, a) * B); }
  return Math.abs(sum) > 2 * Math.PI;
}
export function rayHits(P, from, dir) { // dir must have length 1
  const hits = [];
  for (let t = 0; t < P.length / 9; t++) {
    const [a, b, c] = tri(P, t), e1 = sub(b, a), e2 = sub(c, a), h = cross(dir, e2), det = dot(e1, h); if (Math.abs(det) < 1e-14) continue;
    const s = sub(from, a), u = dot(s, h) / det, q = cross(s, e1), v = dot(dir, q) / det, d = dot(e2, q) / det;
    if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9 || d < 0) continue;
    const facing = det > 0 ? 'front' : 'back'; if (hits.some(o => Math.abs(o.distance - d) < 1e-6 && o.facing === facing)) continue; // an edge shared by two triangles counts once
    hits.push({ distance: d, point: add(from, dir, d), normal: unit(cross(e1, e2)), facing });
  }
  return hits.sort((a, b) => a.distance - b.distance);
}
export function slice(P, axis, position) { // outlines where a plane cuts the mesh
  const k = AXES.indexOf(axis), { ids, points } = weld(P), cuts = new Map(), links = new Map(), above = i => points[i][k] >= position;
  const cut = (a, b) => { if (a > b) [a, b] = [b, a]; const key = a + ',' + b; if (!cuts.has(key)) { const p = points[a], q = points[b], o = add(p, sub(q, p), (position - p[k]) / (q[k] - p[k])); o[k] = position; cuts.set(key, o); } return key; };
  const link = (a, b) => { if (!links.has(a)) links.set(a, []); links.get(a).push(b); };
  for (let i = 0; i < ids.length; i += 3) {
    const t = [ids[i], ids[i + 1], ids[i + 2]]; if (new Set(t).size < 3) continue;
    const e = [0, 1, 2].filter(j => above(t[j]) !== above(t[(j + 1) % 3])).map(j => cut(t[j], t[(j + 1) % 3])); if (e.length === 2) { link(...e); link(e[1], e[0]); }
  }
  const out = [], take = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { const l = links.get(x); l.splice(l.indexOf(y), 1); } };
  const starts = [...links.keys()].sort((a, b) => links.get(b).length % 2 - links.get(a).length % 2); // loose ends first, then loops
  for (const s of starts) while (links.get(s).length) {
    const path = [s]; let here = s; while (links.get(here).length) { const next = links.get(here)[0]; take(here, next); here = next; if (here === s) break; path.push(here); }
    const pts = path.map(key => cuts.get(key)), closed = here === s; let length = 0, area = 0; const [u, v] = [(k + 1) % 3, (k + 2) % 3];
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if (closed || i < pts.length - 1) length += len(sub(q, p)); area += p[u] * q[v] - q[u] * p[v]; });
    out.push({ closed, points: pts, length, area: closed ? Math.abs(area) / 2 : null });
  }
  return out;
}

export function createInspector({ THREE, Art, motion }) {
  const T = THREE, { kinds, pieces } = Art.inspect, rigs = new Map(), { TUNE } = motion;
  const JOINTS = { head: ['head', 'head'], torso: ['torso', 'torso'], 'arm.left': ['arm', 'armL'], 'arm.right': ['arm', 'armR'], 'leg.left': ['leg', 'legL'], 'leg.right': ['leg', 'legR'], armour: ['armour', 'armour'] };

  // Runs work with its own fixed random numbers, then puts the page's back. Three.js also draws from Math.random.
  function fixed(name, work) {
    const real = Math.random; let s = 2166136261; for (const c of name) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
    Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    try { return work(); } finally { Math.random = real; }
  }
  const quiet = f => (...a) => fixed('query', () => clean(f(...a)));

  function rigFor(kind, tier) {
    if (!kinds.includes(kind)) throw Error(`Unknown fighter "${kind}". Choose from: ${kinds.join(', ')}`);
    const key = kind + tier; if (rigs.has(key)) return rigs.get(key);
    const built = Object.fromEntries(pieces.map(piece => {
      const parts = Art.inspect.parts(kind, piece), trace = []; fixed('warm up', () => Art.inspect.build(parts, tier)); // making a shape template for the first time also uses random numbers, so get that done first
      const geometry = fixed(`${kind}/${piece}/${tier}`, () => Art.inspect.build(parts, tier, trace)); // same seed whichever pieces are asked for
      const ids = trace.map(r => r.part.id); if (ids.some(i => !i) || new Set(ids).size !== ids.length) throw Error(`${kind} ${piece} has a missing or repeated ID on tier ${tier}`);
      return [piece, { geometry, trace, parts }];
    }));
    const nodes = Art.fighter(kind, Object.fromEntries(pieces.map(p => [p, () => built[p].geometry]))), rig = { kind, tier, nodes, items: [] };
    for (const [joint, [piece, field]] of Object.entries(JOINTS)) for (const range of built[piece].trace) rig.items.push({ path: `${joint}.${range.part.id}`, id: range.part.id, joint, piece, node: nodes[field], range, built: built[piece], local: Float64Array.from(built[piece].geometry.attributes.position.array.subarray(range.start * 3, (range.start + range.count) * 3)) });
    rig.showsIn = {}; for (const powered of [false, true]) { pose(rig, 'bind', powered); for (const j in JOINTS) (rig.showsIn[j] ||= []).push(...nodes[JOINTS[j][1]].visible ? [powered ? 'powered' : 'normal'] : []); }
    rigs.set(key, rig); return rig;
  }

  // ---------- poses: a stand-in fighter driven by the game's own animate() ----------
  const CLIPS = {
    bind: null, idle: { len: Math.PI / 2, at: 0 }, run: { run: true, len: 2 * Math.PI / (TUNE.speed * 2.6), at: 0.1 }, jump: { air: true, len: 0.4, at: 0.4 },
    punch: { state: 'attack', combo: 0, ...TUNE.punch[0] }, 'punch-2': { state: 'attack', combo: 1, ...TUNE.punch[1] }, finisher: { state: 'attack', combo: 2, ...TUNE.punch[2] }, kick: { state: 'attack', combo: 3, air: true, ...TUNE.kick },
    special: { state: 'throw', len: 0.28, at: 0.28 }, carry: { carry: true, len: 0.4, at: 0.4 }, hurt: { state: 'hurt', len: 0.34, at: 0.34 }, down: { state: 'down', len: 0.6, at: 0.6 },
  };
  const clipOf = name => { if (!Object.hasOwn(CLIPS, name)) throw Error(`Unknown pose "${name}". Choose from: ${Object.keys(CLIPS).join(', ')}`); return CLIPS[name]; };
  const frameAt = t => Math.ceil(t * FPS - 1e-3); // the slack lets a rounded time from an answer be asked for again
  function pose(rig, name, powered, seconds) { // leaves the rig in that pose; returns the time shown
    const clip = clipOf(name), r = rig.nodes, zero = new T.Vector3();
    for (const o of [r.root, r.body, ...Object.values(JOINTS).map(j => r[j[1]])]) { o.rotation.set(0, 0, 0); o.scale.setScalar(1); } r.root.position.set(0, 0, 0); r.body.position.set(0, 0, 0);
    const f = { rig: r, pos: zero.clone(), vel: zero.clone(), yaw: 0, state: 'move', t: 0, combo: 0, ground: true, walk: 0, squash: 0, carry: null, power: powered ? TUNE.powerTime : 0, inv: 0, flash: 0 };
    motion.setTime(0); if (clip && clip.run) f.vel.z = TUNE.speed * (powered ? 1.2 : 1);
    for (let i = 0; i < 240; i++) { if (f.vel.z) f.walk = 0; motion.animate(f, 1 / FPS); } // settle first: idle, or the start of a stride
    let frame = 0;
    if (!clip) { for (const j of Object.values(JOINTS)) r[j[1]].rotation.set(0, 0, 0); r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0); r.body.scale.setScalar(1); }
    else {
      if (clip.state) { f.state = clip.state; f.combo = clip.combo || 0; } if (clip.air) f.ground = false; if (clip.carry) f.carry = {};
      frame = frameAt(seconds ?? clip.at); if (!Number.isFinite(frame) || frame < 0 || frame > FPS * 10) throw Error('time must be from 0 to 10 seconds');
      if (clip.state && frame > frameAt(clip.len)) throw Error(`${name} lasts ${clip.len} seconds`);
      const first = clip.state ? 0 : 1; for (let i = first; i <= frame; i++) { f.t = i / FPS; motion.setTime(f.t); motion.animate(f, 1 / FPS); } // an action animates once on the frame it starts
    }
    r.root.updateMatrixWorld(true); return frame / FPS;
  }

  function open(kind, o = {}) {
    const tier = whole('detail', o.detail, 0, 3, 3), rig = rigFor(kind, tier), name = o.pose || 'bind', time = pose(rig, name, !!o.powered, o.time);
    return { rig, head: { fighter: kind, detail: tier, pose: name, time: name === 'bind' ? undefined : time, powered: !!o.powered } };
  }
  const world = i => moved(i.local, i.node.matrixWorld.elements), flat = list => { const out = new Float64Array(list.reduce((n, l) => n + l.length, 0)); let o = 0; for (const l of list) { out.set(l, o); o += l.length; } return out; };
  const shown = i => i.node.visible, shapeOf = i => i.range.shape ||= topology(i.local); // meshes here never change, so once is enough

  // "hat.band", "head.hat.band", "eye.left", "head" and so on. Names used by both arms or legs need the side.
  function find(rig, ref) {
    const under = (name, i) => name === ref || name.startsWith(ref + '.'); if (ref === rig.kind) return rig.items;
    let hit = rig.items.filter(i => under(i.path)); if (!hit.length) hit = rig.items.filter(i => under(i.id));
    if (!hit.length) {
      const tiers = [0, 1, 2, 3].filter(t => t !== rig.tier && rigFor(rig.kind, t).items.some(i => under(i.path) || under(i.id)));
      throw Error(tiers.length ? `"${ref}" does not exist at detail ${rig.tier}; it does at ${tiers.join(', ')}` : `Unknown part "${ref}" on ${rig.kind}. Known: ${rig.items.map(i => i.path).join(', ')}`);
    }
    const joints = [...new Set(hit.map(i => i.joint))]; if (joints.length > 1 && !joints.every(j => under(j))) throw Error(`"${ref}" is ambiguous. Use one of: ${joints.map(j => `${j}.${ref}`).join(', ')}`);
    return hit;
  }

  // ---------- measuring ----------
  const matrixOf = p => new T.Matrix4().compose(new T.Vector3(...p.p), new T.Quaternion().setFromEuler(new T.Euler(...p.r)), new T.Vector3(1, 1, 1));
  function authored(p) {
    const a = { ...p.authored };
    if (typeof a.radius === 'function') a.radius = Object.fromEntries([0, 0.25, 0.5, 0.75, 1].map(u => [u, a.radius(u)]));
    return a;
  }
  function jointOf(rig, name) {
    const n = rig.nodes[JOINTS[name][1]], q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(); n.matrixWorld.decompose(p, q, s);
    return { name, parent: 'body', pivot: n.position.toArray(), rotation: n.rotation.toArray().slice(0, 3), pivotWorld: p.toArray(), scaleWorld: s.toArray(), matrixWorld: n.matrixWorld.toArray(), parentMatrixWorld: n.parent.matrixWorld.toArray() };
  }
  function colorOf(i) { // stored vertex colours are linear; the hex values are ordinary sRGB
    const c = i.built.geometry.attributes.color.array, base = new T.Color(i.range.part.color), channel = ['r', 'g', 'b'].reduce((a, b) => base[b] > base[a] ? b : a), k = 'rgb'.indexOf(channel); let lo = Infinity, hi = -Infinity;
    for (let v = i.range.start; v < i.range.start + i.range.count; v++) { const b = c[v * 3 + k] / base[channel]; lo = Math.min(lo, b); hi = Math.max(hi, b); }
    const hex = b => '#' + base.clone().multiplyScalar(b).getHexString();
    return { authored: i.range.part.color, generated: { darkest: hex(lo), lightest: hex(hi), brightness: [lo, hi] } };
  }
  const visibilityOf = (rig, i) => ({ detailTiers: i.range.part.lo ? [0] : i.range.part.hi ? [1, 2, 3] : [0, 1, 2, 3], states: rig.showsIn[i.joint], visibleNow: shown(i) });
  const counts = items => ({ vertices: items.reduce((n, i) => n + i.range.count, 0), triangles: items.reduce((n, i) => n + i.range.count, 0) / 3 });
  // Evenly spread over the surface by area, and the same every time.
  function samplesOf(i, n) {
    const P = i.local, W = world(i), N = i.built.geometry.attributes.normal.array, sums = []; let total = 0;
    for (let t = 0; t < P.length / 9; t++) { const [a, b, c] = tri(P, t); sums.push(total += len(cross(sub(b, a), sub(c, a))) / 2); }
    const radical = (k, base) => { let r = 0, f = 1; while (k) { f /= base; r += f * (k % base); k = Math.floor(k / base); } return r; };
    return Array.from({ length: n }, (_, s) => {
      const want = (s + 0.5) / n * total; let lo = 0, hi = sums.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (sums[m] < want) lo = m + 1; else hi = m; }
      const u = Math.sqrt(radical(s + 1, 2)), v = radical(s + 1, 3), w = [1 - u, u * (1 - v), u * v], mix = (S, o) => [0, 1, 2].map(k => w.reduce((x, y, j) => x + y * S[(o + j) * 3 + k], 0));
      return { triangle: lo, local: mix(P, lo * 3), world: mix(W, lo * 3), normal: unit(mix(N, i.range.start + lo * 3)) };
    });
  }
  function primitive(rig, i, o = {}) {
    const p = i.range.part, own = boundsOf(moved(i.local, matrixOf(p).invert().elements)), top = shapeOf(i), n = whole('samples', o.samples, 0, LIMIT.samples, 0);
    const out = {
      id: i.path, fighter: rig.kind, part: i.joint, primitive: i.id, sharedGeometry: `${rig.kind}/${i.piece}`, instances: rig.items.filter(j => j.range === i.range).map(j => j.path),
      type: p.type, authored: authored(p), transform: { position: p.p, rotation: p.r, scale: p.s, world: new T.Matrix4().multiplyMatrices(i.node.matrixWorld, matrixOf(p)).toArray() },
      size: Object.fromEntries(['width', 'height', 'depth'].map((k, j) => [k, sizeOf(own)[j]])), bounds: { local: describe(boundsOf(i.local)), world: describe(boundsOf(world(i))) },
      geometry: { ...counts([i]), distinctPoints: top.points.length, degenerateTriangles: top.degenerate, closed: top.closed, edgeRounding: i.range.rounding || undefined, firstVertex: i.range.start },
      color: colorOf(i), visibility: visibilityOf(rig, i), joint: jointOf(rig, i.joint),
    };
    if (n) out.samples = { method: SAMPLED, points: samplesOf(i, n) };
    if (o.vertices) {
      const from = whole('vertices.offset', o.vertices.offset, 0, 1e9, 0), many = whole('vertices.limit', o.vertices.limit, 1, LIMIT.vertices, 60), W = world(i), all = i.range.count;
      out.vertices = { offset: from, total: all, next: from + many < all ? from + many : null, points: Array.from({ length: Math.max(0, Math.min(many, all - from)) }, (_, k) => ({ local: at(i.local, from + k), world: at(W, from + k) })) };
    }
    return out;
  }
  const brief = (rig, i) => { const b = describe(boundsOf(world(i))); return { id: i.path, type: i.range.part.type, color: i.range.part.color, triangles: i.range.count / 3, center: b.center, dimensions: [b.width, b.height, b.depth], ...visibilityOf(rig, i) }; };
  function groupsOf(items) { // every dotted prefix that holds more than one primitive
    const found = {}; for (const i of items) { const w = i.id.split('.'); for (let n = 1; n < w.length; n++) (found[w.slice(0, n).join('.')] ||= []).push(i.path); }
    return Object.fromEntries(Object.entries(found).filter(([, l]) => l.length > 1));
  }
  function total(items) { const seen = items.filter(shown), W = flat((seen.length ? seen : items).map(world)); return { ...describe(boundsOf(W)), measured: seen.length ? 'visible primitives' : 'hidden primitives' }; }
  const NOTE = { units: 'game units and radians', axes: '+x fighter\'s left, +y up, +z forward', bounds: EXACT, size: 'extent along the primitive\'s own axes, before rotation: ' + EXACT, local: 'relative to the body part\'s joint', world: 'fighter standing at the origin, facing +z' };

  function inspectFighter(kind, o = {}) {
    const { rig, head } = open(kind, o), seen = rig.items.filter(shown), once = l => l.filter((i, n) => l.findIndex(j => j.range === i.range) === n);
    return {
      query: 'fighter', ...head, notes: NOTE, bounds: total(rig.items), drawn: { ...counts(seen), meshes: new Set(seen.map(i => i.joint)).size }, stored: { ...counts(once(rig.items)), note: 'both arms draw one stored mesh, and so do both legs; armour is stored but hidden until powered up' },
      parts: Object.keys(JOINTS).map(j => { const l = rig.items.filter(i => i.joint === j); return { part: j, sharedGeometry: `${kind}/${l[0].piece}`, visible: shown(l[0]), states: rig.showsIn[j], ...counts(l), bounds: total(l), joint: jointOf(rig, j), primitives: o.full ? l.map(i => primitive(rig, i, o)) : l.map(i => i.id) }; }),
    };
  }
  function inspectPart(kind, part, o = {}) {
    const { rig, head } = open(kind, o); if (!Object.hasOwn(JOINTS, part)) throw Error(`Unknown body part "${part}". Choose from: ${Object.keys(JOINTS).join(', ')}`);
    const l = rig.items.filter(i => i.joint === part);
    return { query: 'part', ...head, notes: NOTE, part, sharedGeometry: `${kind}/${l[0].piece}`, visible: shown(l[0]), ...counts(l), bounds: { local: describe(boundsOf(flat(l.map(i => i.local)))), world: total(l) }, joint: jointOf(rig, part), groups: groupsOf(l), primitives: l.map(i => o.full ? primitive(rig, i, o) : brief(rig, i)) };
  }
  function inspectPrimitive(kind, part, id, o = {}) { // a group such as "eye.left" gives all its members
    const { rig, head } = open(kind, o), l = find(rig, part + '.' + id), one = l.length === 1 && l[0].id === id;
    return one ? { query: 'primitive', ...head, notes: NOTE, ...primitive(rig, l[0], o) } : { query: 'group', ...head, notes: NOTE, id: part + '.' + id, ...counts(l), bounds: { local: describe(boundsOf(flat(l.map(i => i.local)))), world: total(l) }, members: l.map(i => primitive(rig, i, o)) };
  }
  function inspectPose(kind, name, o = {}) {
    const clip = clipOf(name), { rig, head } = open(kind, { ...o, pose: name }), frames = [];
    const joints = () => Object.fromEntries(['body', ...Object.keys(JOINTS)].map(j => [j, (j === 'body' ? rig.nodes.body : rig.nodes[JOINTS[j][1]]).rotation.toArray().slice(0, 3)]));
    const snap = () => { const b = total(rig.items); return { min: b.min, max: b.max, size: [b.width, b.height, b.depth] }; };
    const parts = Object.keys(JOINTS).filter(j => rig.nodes[JOINTS[j][1]].visible).map(j => ({ part: j, bounds: total(rig.items.filter(i => i.joint === j)), joint: jointOf(rig, j) })), now = { bounds: total(rig.items), joints: joints(), parts };
    pose(rig, 'idle', !!o.powered, 0); const start = snap(); let reach = null;
    if (clip) for (let k = 0; k <= frameAt(clip.len); k++) {
      const time = pose(rig, name, !!o.powered, k / FPS), b = snap(); frames.push({ time, ...b, joints: o.full ? joints() : undefined }); reach = reach ? joinBounds([reach, b]) : b;
    }
    return { query: 'pose', ...head, notes: { ...NOTE, motion: 'joint angles come from animate() in game.js at 60 frames a second, starting from idle. Movement of the whole fighter across the arena is left out' }, hitWindow: clip && clip.dmg ? { from: clip.at, to: clip.at + 0.1, length: clip.len } : undefined, ...now, idle: start, changeFromIdle: { min: sub(now.bounds.min, start.min), max: sub(now.bounds.max, start.max), size: sub([now.bounds.width, now.bounds.height, now.bounds.depth], start.size) }, sweptBounds: reach ? describe(reach) : undefined, frames };
  }

  // ---------- relationships ----------
  function insideOf(points, items) { // how many points lie inside any closed primitive, and how deep
    const solid = items.map(i => ({ P: world(i), closed: shapeOf(i).closed })), usable = solid.filter(s => s.closed); if (!usable.length) return null;
    const some = thin(points, LIMIT.inside), hits = some.filter(p => usable.some(({ P }) => { const b = boundsOf(P); return AXES.every((_, k) => p[k] >= b.min[k] && p[k] <= b.max[k]) && inside(p, P); }));
    return { tested: some.length, inside: hits.length, fraction: hits.length / some.length, deepest: hits.length ? Math.max(...nearest(hits, flat(usable.map(s => s.P))).map(h => h.distance)) : 0, openPrimitivesSkipped: solid.length - usable.length };
  }
  function inspectRelationship(kind, a, b, o = {}) {
    const { rig, head } = open(kind, o), A = find(rig, a), B = find(rig, b); if (A.some(i => B.includes(i))) throw Error(`"${a}" and "${b}" share primitives`);
    const P = flat(A.map(world)), Q = flat(B.map(world)), p = boundsOf(P), q = boundsOf(Q), overlap = AXES.map((_, k) => Math.min(p.max[k], q.max[k]) - Math.max(p.min[k], q.min[k])), cut = crossings(P, Q), pc = corners(P), qc = corners(Q);
    let separation;
    if (cut.pairs) separation = { distance: 0, method: EXACT + ' (the surfaces cross)' };
    else { const one = nearest(thin(pc, LIMIT.probes), Q).reduce((x, y) => y.distance < x.distance ? y : x), two = nearest(thin(qc, LIMIT.probes), P).reduce((x, y) => y.distance < x.distance ? y : x), ab = one.distance <= two.distance; separation = { distance: Math.min(one.distance, two.distance), pointOnA: ab ? one.point : two.on, pointOnB: ab ? one.on : two.point, method: SAMPLED + '. Corners against triangles; the true gap can only be equal or smaller' }; }
    const beyond = Object.fromEntries([['left', 0], ['up', 1], ['front', 2]].flatMap(([n, k]) => [[n, p.max[k] - q.max[k]], [{ left: 'right', up: 'down', front: 'back' }[n], q.min[k] - p.min[k]]]));
    const inA = insideOf(pc, B), inB = insideOf(qc, A);
    return {
      query: 'relationship', ...head, a: A.map(i => i.path), b: B.map(i => i.path), visible: { a: A.some(shown), b: B.some(shown) },
      boundingBoxes: { overlap: overlap.every(v => v > 0), overlapByAxis: overlap, method: BROAD },
      surfaces: { cross: cut.pairs > 0, crossingTrianglePairs: cut.pairs, crossingBounds: cut.bounds ? describe(cut.bounds) : null, method: EXACT + '. Faces that only lie flat against each other are not counted' },
      separation, containment: { aInsideB: inA, bInsideA: inB, method: SAMPLED + '. Only closed primitives have an inside' },
      relative: { centerOfAFromB: sub(centerOf(p), centerOf(q)), distanceBetweenCenters: len(sub(centerOf(p), centerOf(q))), sizeRatio: sizeOf(p).map((v, k) => v / sizeOf(q)[k]), aExtendsBeyondB: beyond, method: EXACT },
      verdict: cut.pairs ? 'surfaces cross' : inA && inA.fraction === 1 ? 'a is inside b' : inB && inB.fraction === 1 ? 'b is inside a' : overlap.every(v => v > 0) ? 'boxes overlap, but the surfaces do not cross' : 'apart',
    };
  }
  function mirrorError(P, Q, k, plane) { // how far each corner of mirrored P is from Q's surface, both ways
    const M = P.slice(); for (let i = k; i < M.length; i += 3) M[i] = 2 * plane - M[i];
    const m = boundsOf(M), q = boundsOf(Q), d = [...nearest(corners(M), Q), ...nearest(corners(Q), M)].map(h => h.distance);
    return { centerError: sub(centerOf(q), centerOf(m)), sizeError: sub(sizeOf(q), sizeOf(m)), surfaceError: { largest: Math.max(...d), average: d.reduce((x, y) => x + y, 0) / d.length } };
  }
  function inspectSymmetry(kind, a, b, o = {}) {
    const { rig, head } = open(kind, o), A = find(rig, a), B = find(rig, b), axis = o.axis || 'x', k = AXES.indexOf(axis), plane = o.at ?? 0, tolerance = o.tolerance ?? 0.0005;
    if (k < 0 || !Number.isFinite(plane) || !(tolerance >= 0)) throw Error('axis must be x, y or z, and at and tolerance must be numbers');
    const same = new Set([...A, ...B].map(i => i.joint)).size === 1, get = same ? i => i.local : world, all = mirrorError(flat(A.map(get)), flat(B.map(get)), k, plane), ok = e => e.surfaceError.largest <= tolerance && [...e.centerError, ...e.sizeError].every(v => Math.abs(v) <= tolerance);
    const swap = s => s.replace(/\b(left|right)\b/g, w => w === 'left' ? 'right' : 'left');
    const pairs = A.map(i => { const j = B.find(x => x.path === swap(i.path)) || (A.length === 1 && B.length === 1 ? B[0] : null); if (!j) return { a: i.path, b: null, symmetric: false }; const e = mirrorError(get(i), get(j), k, plane); return { a: i.path, b: j.path, symmetric: ok(e), sameColor: i.range.part.color === j.range.part.color, ...e }; });
    return { query: 'symmetry', ...head, a: A.map(i => i.path), b: B.map(i => i.path), mirror: { axis, at: plane, space: same ? `${A[0].joint} joint` : 'world' }, tolerance, symmetric: ok(all) && pairs.length === B.length && pairs.every(p => p.symmetric), ...all, pairs, method: { centerAndSize: EXACT, surface: SAMPLED + '. Every corner is compared with the other surface' } };
  }
  function inspectRay(kind, origin, direction, o = {}) {
    point('origin', origin); if (!len(point('direction', direction))) throw Error('direction must not be zero');
    const { rig, head } = open(kind, o), dir = unit(direction), hits = rig.items.filter(i => o.hidden || shown(i)).flatMap(i => rayHits(world(i), origin, dir).map(h => ({ id: i.path, visible: shown(i), ...h }))).sort((a, b) => a.distance - b.distance);
    return { query: 'ray', ...head, origin, direction: dir, firstVisible: hits.find(h => h.visible && h.facing === 'front')?.id ?? null, count: hits.length, order: hits.map(h => h.id).filter((x, i, l) => l.indexOf(x) === i), hits: hits.slice(0, LIMIT.hits), method: EXACT + '. Facing "back" is where the ray leaves a shape; the game does not draw those' };
  }
  function inspectSection(kind, axis, position, o = {}) {
    if (!AXES.includes(axis) || !Number.isFinite(position)) throw Error('axis must be x, y or z, and position a number');
    const { rig, head } = open(kind, o), most = whole('points', o.points, 0, LIMIT.points, 24), items = (o.target ? find(rig, o.target) : rig.items).filter(i => o.hidden || shown(i) || o.target);
    const cuts = items.map(i => ({ id: i.path, visible: shown(i), contours: slice(world(i), axis, position).map(c => ({ closed: c.closed, length: c.length, area: c.area, bounds: describe(boundsOf(c.points.flat())), pointCount: c.points.length, points: thin(c.points, most) })) })).filter(c => c.contours.length);
    return { query: 'section', ...head, axis, position, bounds: cuts.length ? describe(joinBounds(cuts.flatMap(c => c.contours.map(x => x.bounds)))) : null, primitives: cuts, method: EXACT + `. Lengths, areas and bounds use every point; at most ${most} points are listed per outline. Areas of overlapping primitives are separate, not combined` };
  }
  function compareDetail(kind, o = {}) {
    const tiers = [0, 1, 2, 3].map(detail => {
      const { rig } = open(kind, { ...o, detail }), seen = rig.items.filter(shown);
      return { detail, drawn: counts(seen), drawnPowered: counts(rig.items), bounds: total(rig.items), parts: Object.fromEntries(Object.keys(JOINTS).map(j => [j, counts(rig.items.filter(i => i.joint === j)).triangles])), primitives: Object.fromEntries(rig.items.map(i => [i.path, i.range.count / 3])) };
    }), ids = tiers.map(t => Object.keys(t.primitives));
    return { query: 'detail', fighter: kind, pose: o.pose || 'bind', powered: !!o.powered, tiers, onlySomeTiers: Object.fromEntries([...new Set(ids.flat())].filter(p => !ids.every(l => l.includes(p))).map(p => [p, [0, 1, 2, 3].filter(t => ids[t].includes(p))])) };
  }
  const api = { inspectFighter, inspectPart, inspectPrimitive, inspectPose, inspectRelationship, inspectSymmetry, inspectRay, inspectSection, compareDetail };
  // rig is for tests and pictures: the posed Three.js objects and where each primitive sits in them.
  return { ...Object.fromEntries(Object.entries(api).map(([n, f]) => [n, quiet(f)])), poses: Object.keys(CLIPS), rig: (kind, o) => fixed('query', () => open(kind, o).rig) };
}
