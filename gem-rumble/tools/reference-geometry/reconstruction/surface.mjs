// Measuring code shared by every candidate and by the reference. Nothing here knows about gloves.
//
// A surface is { P: points, T: triangles as rows of P, N: a shading normal for each corner of each triangle,
// part: a name for each triangle, lines: edges the author drew }. Lengths are in hand lengths.

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a); return l ? mul(a, 1 / l) : [0, 0, 0]; }, mix = (a, b, t) => [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t), dist = (a, b) => len(sub(a, b));
export const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) * 180 / Math.PI, mean = l => l.reduce((s, x) => s + x, 0) / l.length;
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const newell = loop => loop.reduce((n, a, i) => { const b = loop[(i + 1) % loop.length]; return [n[0] + (a[1] - b[1]) * (a[2] + b[2]), n[1] + (a[2] - b[2]) * (a[0] + b[0]), n[2] + (a[0] - b[0]) * (a[1] + b[1])]; }, [0, 0, 0]);
export const triNormal = (S, t) => { const [a, b, c] = S.T[t].map(i => S.P[i]); return cross(sub(b, a), sub(c, a)); };
export const surfaceArea = S => S.T.reduce((s, _, i) => s + len(triNormal(S, i)) / 2, 0);

// Nearest point of triangle abc to p (Ericson, Real-Time Collision Detection, 5.1.5).
function nearestOnTriangle(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, mul(ab, d1 / (d1 - d3)));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, mul(ac, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, mul(sub(c, b), (d4 - d3) / (d4 - d3 + d5 - d6)));
  const k = 1 / (va + vb + vc); return add(a, add(mul(ab, vb * k), mul(ac, vc * k)));
}
// A tree of boxes, so that searches do not have to visit every triangle.
export function tree(S, use = S.T.map((_, i) => i)) {
  const box = use.map(i => { const q = S.T[i].map(v => S.P[v]); return [0, 1, 2].map(k => [Math.min(q[0][k], q[1][k], q[2][k]), Math.max(q[0][k], q[1][k], q[2][k])]); });
  const make = ids => {
    const b = [0, 1, 2].map(k => { let lo = Infinity, hi = -Infinity; for (const i of ids) { lo = Math.min(lo, box[i][k][0]); hi = Math.max(hi, box[i][k][1]); } return [lo, hi]; }); if (ids.length <= 4) return { b, ids };
    const k = [0, 1, 2].reduce((m, i) => b[i][1] - b[i][0] > b[m][1] - b[m][0] ? i : m, 0); ids.sort((x, y) => box[x][k][0] + box[x][k][1] - box[y][k][0] - box[y][k][1] || x - y); const h = ids.length >> 1; return { b, l: make(ids.slice(0, h)), r: make(ids.slice(h)) };
  };
  const root = use.length ? make(use.map((_, i) => i)) : null, away = (b, p) => { let s = 0; for (let k = 0; k < 3; k++) { const d = Math.max(b[k][0] - p[k], 0, p[k] - b[k][1]); s += d * d; } return s; };
  const nearest = p => { let best = Infinity, at = null, tri = -1; const go = n => { if (away(n.b, p) >= best) return; if (n.ids) { for (const i of n.ids) { const [a, b, c] = S.T[use[i]], q = nearestOnTriangle(p, S.P[a], S.P[b], S.P[c]), v = sub(p, q), d = dot(v, v); if (d < best) { best = d; at = q; tri = use[i]; } } } else { const x = away(n.l.b, p), y = away(n.r.b, p); if (x < y) { go(n.l); go(n.r); } else { go(n.r); go(n.l); } } }; if (root) go(root); return { d: Math.sqrt(best), at, tri }; };
  const hits = (o, d) => { const out = []; const go = n => { let lo = -Infinity, hi = Infinity; for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-15) { if (o[k] < n.b[k][0] || o[k] > n.b[k][1]) return; } else { const x = (n.b[k][0] - o[k]) / d[k], y = (n.b[k][1] - o[k]) / d[k]; lo = Math.max(lo, Math.min(x, y)); hi = Math.min(hi, Math.max(x, y)); } } if (lo > hi + 1e-12) return;
    if (!n.ids) { go(n.l); go(n.r); return; } for (const i of n.ids) { const [a, b, c] = S.T[use[i]].map(v => S.P[v]), e = sub(b, a), f = sub(c, a), h = cross(d, f), det = dot(e, h); if (Math.abs(det) < 1e-14) continue; const s = sub(o, a), u = dot(s, h) / det, q = cross(s, e), v = dot(d, q) / det; if (u < 0 || v < 0 || u + v > 1) continue; out.push({ t: dot(f, q) / det, tri: use[i], turn: Math.sign(det) }); } }; if (root) go(root); return out.sort((x, y) => x.t - y.t); };
  const overlapping = (lo, hi, visit) => { const go = n => { for (let k = 0; k < 3; k++) if (n.b[k][0] > hi[k] || n.b[k][1] < lo[k]) return; if (n.ids) n.ids.forEach(i => visit(use[i])); else { go(n.l); go(n.r); } }; if (root) go(root); };
  // How many times the closed surface wraps p, by majority of three slanted rays.
  const wraps = p => { const w = [[0.8123, 0.4107, 0.4141], [-0.3011, 0.9021, -0.3089], [0.2017, -0.3511, 0.9143]].map(d => hits(p, d).reduce((s, h) => s + (h.t > 0 ? h.turn : 0), 0)); return w[0] === w[1] || w[0] === w[2] ? -w[0] : -w[1]; };
  return { nearest, hits, overlapping, inside: p => Math.abs(wraps(p)) > 0 };
}

// Evenly spread random points: equal shares of area, one point in each. The same method as the reference samples.
export function samples(S, count, seed = 42042) {
  const rnd = random(seed), sum = []; let total = 0; S.T.forEach((_, i) => sum.push(total += len(triNormal(S, i)) / 2));
  let t = 0; return Array.from({ length: count }, (_, i) => { const x = (i + rnd()) / count * total; while (sum[t] < x && t < sum.length - 1) t++; const u = Math.sqrt(rnd()), v = rnd(), [a, b, c] = S.T[t].map(k => S.P[k]); return { p: add(add(mul(a, 1 - u), mul(b, u * (1 - v))), mul(c, u * v)), tri: t, bary: [1 - u, u * (1 - v), u * v] }; });
}
export function stats(d) {
  if (!d.length) return null; const s = [...d].sort((a, b) => a - b), at = q => s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)];
  return { samples: s.length, mean: mean(s), rms: Math.sqrt(mean(s.map(x => x * x))), median: at(0.5), p95: at(0.95), p99: at(0.99), max: s.at(-1) };
}

// Where a plane cuts the surface, as loose segments.
export function section(S, origin, normal) {
  const h = S.P.map(p => { const d = dot(sub(p, origin), normal); return Math.abs(d) < 1e-9 ? 1e-9 : d; }), out = [];
  S.T.forEach((t, i) => { const q = []; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if (h[a] > 0 !== h[b] > 0) { const [i, j] = a < b ? [a, b] : [b, a]; q.push(mix(S.P[i], S.P[j], h[i] / (h[i] - h[j]))); } } if (q.length === 2) out.push({ a: q[0], b: q[1], tri: i }); });
  return out;
}
export function alongSegments(list, step = 0.002) { const out = []; for (const s of list) { const n = Math.max(1, Math.ceil(dist(s.a, s.b) / step)); for (let i = 0; i < n; i++) out.push({ p: mix(s.a, s.b, (i + 0.5) / n), tri: s.tri }); } return out; }
export function toSegments(p, list) { let best = Infinity; for (const { a, b } of list) { const v = sub(b, a), l = dot(v, v), t = l ? Math.max(0, Math.min(1, dot(sub(p, a), v) / l)) : 0, d = sub(p, add(a, mul(v, t))), q = dot(d, d); if (q < best) best = q; } return Math.sqrt(best); }

// Volume inside at least one of the surface's closed pieces, from a grid of lines along z. Overlaps count once.
export function solidVolume(S, step = 0.004) {
  const T = tree(S), lo = [0, 1].map(k => Math.min(...S.P.map(p => p[k]))), hi = [0, 1].map(k => Math.max(...S.P.map(p => p[k]))); let sum = 0;
  for (let x = lo[0] + step * 0.501; x < hi[0]; x += step) for (let y = lo[1] + step * 0.503; y < hi[1]; y += step) { let w = 0, from = 0; for (const h of T.hits([x, y, -9], [0, 0, 1])) { const next = w + h.turn; if (w === 0) from = h.t; else if (next === 0) sum += h.t - from; w = next; } }
  return sum * step * step;
}
// Signed volume from the triangles. Exact for one closed surface; overlaps count twice.
export const signedVolume = S => S.T.reduce((s, [a, b, c]) => s + dot(S.P[a], cross(S.P[b], S.P[c])) / 6, 0);

export const VIEWS = { front: [[1, 0, 0], [0, 0, 1]], side: [[0, 0, 1], [0, 1, 0]], top: [[1, 0, 0], [0, 1, 0]], 'three-quarter palm': [unit([1, 0, -1]), unit([0.4, 1, 0.4])], 'three-quarter thumb': [unit([0.3, 1, 0]), unit([-0.5, 0.15, 1])] };
// Filled outline seen along one direction, as a grid of yes and no. The frame is fixed, never fitted to the shape.
export function silhouette(S, view, size = 640) {
  const [u, v] = VIEWS[view], g = new Uint8Array(size * size), k = size / 1.5, off = [0.05, 0.5, 0], px = S.P.map(p => { const q = sub(p, off); return [dot(q, u) * k + size / 2, dot(q, v) * k + size / 2]; });
  for (const [a, b, c] of S.T) { const A = px[a], B = px[b], C = px[c], d = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(d) < 1e-12) continue;
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(size - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(size - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + 0.5, Y = y + 0.5, s = ((B[0] - X) * (C[1] - Y) - (B[1] - Y) * (C[0] - X)) / d, t = ((C[0] - X) * (A[1] - Y) - (C[1] - Y) * (A[0] - X)) / d; if (s >= 0 && t >= 0 && s + t <= 1) g[y * size + x] = 1; } }
  return g;
}
export function overlap(a, b) { let both = 0, any = 0; for (let i = 0; i < a.length; i++) { both += a[i] & b[i]; any += a[i] | b[i]; } return both / any; }

// ---------- is it a sound surface? ----------
const key = (a, b) => a < b ? a + '_' + b : b + '_' + a;
export function topology(S) {
  const edges = new Map(), doubled = new Map(), fans = new Map(); let degenerate = 0, reversed = 0; const faces = new Map(); let twin = 0;
  S.T.forEach((t, i) => { if (new Set(t).size < 3 || len(triNormal(S, i)) / 2 < 1e-10) degenerate++; const f = [...t].sort((a, b) => a - b).join(); if (faces.has(f)) twin++; faces.set(f, i); for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], e = key(a, b); edges.has(e) ? edges.get(e).push([i, a]) : edges.set(e, [[i, a]]); (fans.get(a) || fans.set(a, []).get(a)).push(i); } });
  let open = 0, crowded = 0; const root = S.T.map((_, i) => i), find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (const l of edges.values()) { if (l.length === 1) open++; else if (l.length > 2) crowded++; else if (l[0][1] === l[1][1]) reversed++; for (const x of l) root[find(x[0])] = find(l[0][0]); }
  let pinched = 0; for (const [v, l] of fans) { const seen = new Set([l[0]]), stack = [l[0]]; while (stack.length) { const t = stack.pop(); for (const w of S.T[t]) if (w !== v) for (const [o] of edges.get(key(v, w)) || []) if (!seen.has(o)) { seen.add(o); stack.push(o); } } if (seen.size < new Set(l).size) pinched++; }
  const at = new Map(); let doubles = 0; for (const v of fans.keys()) { const k = S.P[v].map(x => Math.round(x * 1e7)).join(); if (at.has(k)) doubles++; at.set(k, v); }
  const pieces = new Set(root.map((_, i) => find(i))).size, V = fans.size, bad = S.P.flat().some(x => !Number.isFinite(x)) || (S.N || []).some(n => n.some(q => !q.every(Number.isFinite) || Math.abs(len(q) - 1) > 1e-6));
  const volume = signedVolume(S); return { vertices: V, edges: edges.size, triangles: S.T.length, pieces, openEdges: open, nonManifoldEdges: crowded, pinchedVertices: pinched, inconsistentWinding: reversed, degenerateTriangles: degenerate, duplicateTriangles: twin, coincidentVertices: doubles, eulerCharacteristic: V - edges.size + S.T.length, signedVolume: volume, outward: volume > 0, finite: !bad };
}
export const sound = t => !t.openEdges && !t.nonManifoldEdges && !t.pinchedVertices && !t.inconsistentWinding && !t.degenerateTriangles && !t.duplicateTriangles && !t.coincidentVertices && t.outward && t.finite;

const flat2 = (n) => { const k = [0, 1, 2].reduce((m, i) => Math.abs(n[i]) > Math.abs(n[m]) ? i : m, 0); return [0, 1, 2].filter(i => i !== k); };
const turn2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function flatOverlap(A, B, n) { // do two triangles in one plane share area? Looks for a line that separates them
  const [i, j] = flat2(n), a = A.map(p => [p[i], p[j]]), b = B.map(p => [p[i], p[j]]), E = 1e-9;
  for (const [X, Y] of [[a, b], [b, a]]) { const s = Math.sign(turn2(...X)); for (let k = 0; k < 3; k++) if (Y.every(q => s * turn2(X[k], X[(k + 1) % 3], q) <= E)) return false; } return true;
}
function pierce(p, q, [a, b, c], n) { // point where segment pq goes through triangle abc
  const x = dot(sub(p, a), n), y = dot(sub(q, a), n); if (x > 0 === y > 0 || Math.abs(x - y) < 1e-18) return null; const o = mix(p, q, x / (x - y)), l = dot(n, n), E = -1e-7 * l;
  return dot(cross(sub(b, a), sub(o, a)), n) >= E && dot(cross(sub(c, b), sub(o, b)), n) >= E && dot(cross(sub(a, c), sub(o, c)), n) >= E ? o : null;
}
// Pairs of triangles that cross. Neighbours are tested too: they may share their corner or edge and nothing else.
export function selfCrossings(S, { between = null, near = 1e-7 } = {}) {
  const T = tree(S), out = { apart: [], cornerNeighbours: [], edgeNeighbours: [] }, n = S.T.map((_, i) => triNormal(S, i)), pts = S.T.map(t => t.map(i => S.P[i])); let tested = 0;
  S.T.forEach((t, i) => { const lo = [0, 1, 2].map(k => Math.min(...pts[i].map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...pts[i].map(p => p[k])));
    T.overlapping(lo, hi, j => { if (j <= i || between && !between(i, j)) return; tested++; const shared = t.filter(v => S.T[j].includes(v)), level = len(cross(unit(n[i]), unit(n[j]))) < 1e-7 && Math.abs(dot(sub(pts[j][0], pts[i][0]), unit(n[i]))) < 1e-9;
      if (shared.length === 3) { out.edgeNeighbours.push([i, j]); return; }
      if (level) { if (flatOverlap(pts[i], pts[j], n[i])) out[['apart', 'cornerNeighbours', 'edgeNeighbours'][shared.length]].push([i, j]); return; }
      if (shared.length === 2) return; // two triangles that are not level meet only in the line their planes share, which is the shared edge
      const free = p => shared.every(v => dist(S.P[v], p) > near), hit = [[i, j], [j, i]].some(([x, y]) => [0, 1, 2].some(k => { const a = S.T[x][k], b = S.T[x][(k + 1) % 3]; if (shared.includes(a) || shared.includes(b)) return false; const o = pierce(S.P[a], S.P[b], pts[y], n[y]); return o && free(o); }));
      if (hit) out[shared.length ? 'cornerNeighbours' : 'apart'].push([i, j]); }); });
  return { ...out, total: out.apart.length + out.cornerNeighbours.length + out.edgeNeighbours.length, tested };
}

// How far shading jumps across the edges that `pick` chooses, in degrees.
export function shadingJumps(S, pick) {
  const at = new Map(), out = []; S.T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], e = key(a, b), m = { [a]: S.N[i][k], [b]: S.N[i][(k + 1) % 3] }; if (at.has(e)) { const [j, o] = at.get(e); if (pick(i, j, a, b)) out.push(Math.max(angle(m[a], o[a]), angle(m[b], o[b]))); } else at.set(e, [i, m]); } });
  return out;
}
// Loose triangles to a surface with shared points.
export function weld(position, normal, part, grid = 1e6) {
  const P = [], at = new Map(), T = [], N = [], names = []; for (let i = 0; i < position.length / 9; i++) { const t = [], n = []; for (let k = 0; k < 3; k++) { const o = i * 9 + k * 3, p = [position[o], position[o + 1], position[o + 2]], q = p.map(x => Math.round(x * grid)).join(); if (!at.has(q)) { at.set(q, P.length); P.push(p); } t.push(at.get(q)); n.push([normal[o], normal[o + 1], normal[o + 2]]); } if (new Set(t).size < 3) continue; T.push(t); N.push(n); names.push(part); }
  return { P, T, N, part: names };
}
export function join(list) { const o = { P: [], T: [], N: [], part: [], lines: [] }; for (const s of list) { const b = o.P.length; o.P.push(...s.P); o.T.push(...s.T.map(t => t.map(i => i + b))); o.N.push(...s.N); o.part.push(...s.part); o.lines.push(...(s.lines || [])); } return o; }
