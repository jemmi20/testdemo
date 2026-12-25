// Research only: a continuous surface with branches. The game does not load this.
//
//   const hand = tube(outlines)                          a closed tube, from the same outlines loft() takes
//   attach(hand, { rings: [5, 8], columns: [3, 6] }, thumbOutlines, { name: 'thumb' })
//   const surface = refine(hand, tier)                   tier 0 to 3
//
// A cage is { points, faces: [{ v, part, ring, column }], soft, joints }. Tier 0 draws the cage as flat facets.
// Higher tiers pass through the same points, with tier + 1 steps along every edge, as loft() does. An edge's curve
// depends on that edge alone, so the faces on both sides of it always meet, whatever their shape.
import { sub, add, mul, dot, cross, len, unit, mix, dist, angle, newell, tree, selfCrossings } from './surface.mjs';

const fail = m => { throw Error('branch: ' + m); }, SHARP = 65, key = (a, b) => a < b ? a + '_' + b : b + '_' + a;
const middle = l => mul(l.reduce(add, [0, 0, 0]), 1 / l.length);

function checkOutlines(rings, what) {
  if (!Array.isArray(rings) || !rings.length) fail(`${what} needs at least one outline`);
  const n = Math.max(...rings.map(r => r.length)); if (n < 3) fail(`${what}: an outline needs at least 3 points`);
  rings.forEach((r, i) => {
    if (r.length === 1 && i === rings.length - 1) return; if (r.length !== n) fail(`${what}: outline ${i} has ${r.length} points and the others ${n}, so they do not correspond`);
    r.forEach((p, k) => { if (p.length !== 3 || !p.every(Number.isFinite)) fail(`${what}: outline ${i}, point ${k} is not three finite numbers`); });
    const size = Math.max(...r.map(p => dist(p, r[0]))); for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (dist(r[a], r[b]) < 1e-5 * Math.max(size, 1e-3)) fail(`${what}: outline ${i} has the same point twice (${a} and ${b})`);
    const N = newell(r); if (len(N) < 1e-4 * size * size) fail(`${what}: outline ${i} encloses no area`);
    crossed(r, N) && fail(`${what}: outline ${i} crosses itself`);
  });
  return n;
}
function crossed(loop, normal) { // seen along its own normal, do two sides of the loop cross?
  const z = unit(normal), x = unit(cross(Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], z)), y = cross(z, x), q = loop.map(p => [dot(p, x), dot(p, y)]), n = q.length, turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (!i && j === n - 1) continue; const [a, b, c, d] = [q[i], q[(i + 1) % n], q[j], q[(j + 1) % n]]; if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) return true; } return false;
}
// Outlines must keep their starting point and direction from one to the next, or the skin between them twists.
function checkOrder(rings, what) {
  for (let i = 1; i < rings.length; i++) { const a = rings[i - 1], b = rings[i], n = a.length; if (b.length === 1) continue; const A = middle(a), B = middle(b), cost = f => a.reduce((s, p, k) => s + dist(sub(p, A), sub(b[f(k)], B)) ** 2, 0), now = cost(k => k);
    if (dot(newell(a), newell(b)) <= 0) fail(`${what}: outline ${i} runs the opposite way to the one before it`);
    for (let s = 1; s < n; s++) if (cost(k => (k + s) % n) < 0.8 * now) fail(`${what}: outline ${i} is turned by ${s} points against the one before it`); }
}

const lid = v => { const out = []; let i = 0, j = v.length - 1; for (; j - i > 2; i++, j--) out.push([v[i], v[i + 1], v[j - 1], v[j]]); if (j - i === 2) out.push([v[i], v[i + 1], v[j]]); return out; }; // closes an end with a ladder of quads, split the way loft() splits them
export function tube(rings, { name = 'body' } = {}) {
  const n = checkOutlines(rings, name); checkOrder(rings, name); if (rings.length < 2) fail(`${name}: a tube needs at least two outlines`);
  const points = [], rows = rings.map(r => r.map(p => points.push([...p]) - 1)), faces = [];
  for (let r = 0; r + 1 < rows.length; r++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = rows[r], b = rows[r + 1]; faces.push({ v: b.length === 1 ? [a[j], a[k], b[0]] : [a[j], a[k], b[k], b[j]], part: name, ring: r, column: j }); }
  for (const v of lid([...rows[0]].reverse())) faces.push({ v, part: name, ring: -1, column: -1, lid: true }); if (rows.at(-1).length > 1) for (const v of lid(rows.at(-1))) faces.push({ v, part: name, ring: rows.length - 1, column: -1, lid: true });
  const ringAxis = sub(middle(rings[1]), middle(rings[0])); if (dot(newell(rings[0]), ringAxis) < 0) faces.forEach(f => { f.v = [f.v[0], ...f.v.slice(1).reverse()]; }); // faces point outwards whichever way the outlines run
  return { points, faces, soft: new Map(), joints: [], around: { [name]: n }, along: { [name]: rows.length } };
}

// Faces between two rings and two columns of a part. Columns may run past the last one, as in [10, 13] of 12.
function select(cage, part, { rings: [r0, r1], columns: [c0, c1] }) {
  const n = cage.around[part], last = cage.along[part]; if (!n) fail(`there is no part called ${part}`);
  if (![r0, r1, c0, c1].every(Number.isInteger) || r0 < 0 || r1 >= last || r0 >= r1 || c0 >= c1 || c0 < 0 || c0 >= n) fail(`the attachment region is not on ${part}`); if (c1 - c0 >= n) fail('the attachment region goes all the way round, which would cut the parent in two');
  const want = new Set(); for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) want.add(r + '_' + c % n);
  const found = cage.faces.filter(f => f.part === part && want.has(f.ring + '_' + f.column)); if (found.length !== want.size) fail('the attachment region overlaps another branch'); return found;
}
function rimOf(faces) { // the loop round the removed faces, in the direction the parent's neighbours do not use
  const next = new Map(), all = new Set(faces.flatMap(f => f.v.map((a, i) => a + '>' + f.v[(i + 1) % f.v.length]))); for (const e of all) { const [a, b] = e.split('>').map(Number); if (!all.has(b + '>' + a)) { if (next.has(a)) fail('the attachment region is not one simple patch'); next.set(a, b); } }
  const start = Math.min(...next.keys()), out = [start]; for (let v = next.get(start); v !== start; v = next.get(v)) { out.push(v); if (out.length > next.size) fail('the attachment region has a broken rim'); } if (out.length !== next.size) fail('the attachment region has more than one rim'); return out;
}
// Joins two loops with different numbers of points. Of all ways to walk round both at once, takes the one with the
// shortest cross edges, then pairs triangles into four-sided faces where both loops moved on.
export function stitch(points, A, B) {
  const n = A.length, m = B.length, P = i => points[A[i % n]], Q = (j, s) => points[B[(j + s) % m]]; let best = null;
  const size = dist(middle(A.map(i => points[i])), P(0)) || 1;
  for (let s = 0; s < m; s++) {
    const cost = Array.from({ length: n + 1 }, () => Array(m + 1).fill(Infinity)), from = cost.map(r => r.map(() => 0)); cost[0][0] = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { if (!i && !j) continue; const e = dist(P(i), Q(j, s)) ** 2 + 1e-3 * size * size * Math.abs(i / n - j / m), a = i ? cost[i - 1][j] : Infinity, b = j ? cost[i][j - 1] : Infinity; cost[i][j] = e + Math.min(a, b); from[i][j] = a <= b ? 1 : 2; }
    if (!best || cost[n][m] < best.cost - 1e-12) { const path = []; for (let i = n, j = m; i || j;) { path.push(from[i][j]); from[i][j] === 1 ? i-- : j--; } best = { cost: cost[n][m], s, path: path.reverse() }; }
  }
  const out = []; let i = 0, j = 0; const a = k => A[k % n], b = k => B[(k + best.s) % m], { path } = best;
  for (let k = 0; k < path.length; k++) if (k + 1 < path.length && path[k] !== path[k + 1]) { out.push([a(i), a(i + 1), b(j + 1), b(j)]); i++; j++; k++; } else if (path[k] === 1) { out.push([a(i), a(i + 1), b(j)]); i++; } else { out.push([a(i), b(j + 1), b(j)]); j++; }
  return out;
}
// Grows a branch out of a parent. outlines run from the parent outwards and may have any number of points; the
// first may be bent to follow the parent. join 'smooth' curves and shades across the joint, 'sharp' keeps a crease.
export function attach(cage, region, outlines, { part = 'body', name = 'branch', join = 'smooth', check = true } = {}) {
  if (cage.around[name]) fail(`there is already a part called ${name}`); if (!['smooth', 'sharp'].includes(join)) fail(`join is smooth or sharp, not ${join}`);
  const gone = select(cage, part, region), n = checkOutlines(outlines, name); checkOrder(outlines, name); const rim = rimOf(gone), loop = rim.map(i => cage.points[i]), out = newell(loop);
  if (dot(newell(outlines[0]), out) <= 0) fail(`${name}: its outlines run the wrong way round for this side of ${part}`);
  const points = [...cage.points], rows = outlines.map(r => r.map(p => points.push([...p]) - 1)), dead = new Set(gone), faces = cage.faces.filter(f => !dead.has(f)), first = faces.length;
  stitch(points, rim, rows[0]).forEach((v, i) => faces.push({ v, part: name, ring: -1, column: i, joint: true }));
  for (let r = 0; r + 1 < rows.length; r++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = rows[r], b = rows[r + 1]; faces.push({ v: b.length === 1 ? [a[j], a[k], b[0]] : [a[j], a[k], b[k], b[j]], part: name, ring: r, column: j }); }
  if (rows.at(-1).length > 1) for (const v of lid(rows.at(-1))) faces.push({ v, part: name, ring: rows.length - 1, column: -1, lid: true });
  const used = new Set(faces.flatMap(f => f.v)), inner = new Set(gone.flatMap(f => f.v).filter(v => !used.has(v))), soft = new Map(cage.soft);
  for (const l of [rim, rows[0]]) l.forEach((a, i) => soft.set(key(a, l[(i + 1) % l.length]), join)); for (const f of faces.slice(first)) if (f.joint) f.v.forEach((a, i) => { const e = key(a, f.v[(i + 1) % f.v.length]); if (!soft.has(e)) soft.set(e, 'smooth'); });
  if (inner.size) { const move = points.map((_, i) => i - [...inner].filter(x => x < i).length), r = v => move[v]; for (const f of faces) f.v = f.v.map(r); for (const l of rows) l.forEach((v, i) => { l[i] = r(v); }); rim.forEach((v, i) => { rim[i] = r(v); });
    const old = [...soft]; soft.clear(); for (const [e, k] of old) { const [a, b] = e.split('_').map(Number); if (!inner.has(a) && !inner.has(b)) soft.set(key(r(a), r(b)), k); } cage.joints.forEach(j => { j.rim = j.rim.map(r); j.first = j.first.map(r); }); for (const i of [...inner].sort((a, b) => b - a)) points.splice(i, 1); }
  const made = { points, faces, soft, joints: [...cage.joints, { name, part, rim, first: rows[0], join }], around: { ...cage.around, [name]: n }, along: { ...cage.along, [name]: rows.length } };
  if (check) { const S = refine(made, 0), bad = selfCrossings(S, { between: (i, j) => S.part[i] === name || S.part[j] === name }); if (bad.total) fail(`${name}: the surface would cut through itself in ${bad.total} places`); }
  return Object.assign(cage, made);
}

// ---------- detail tiers ----------
// steps is how many pieces each edge is cut into. finest stops a small shape from being cut further, as in loft().
export function refine(cage, tier, { finest = 4 } = {}) {
  const s = Math.min(finest, tier + 1), { points: C, faces } = cage, P = C.map(p => [...p]), T = [], part = [], joint = [], lines = [], hard = new Set(), edges = new Map(), normals = faces.map(f => unit(newell(f.v.map(i => C[i])))), at = C.map(() => []);
  faces.forEach((f, i) => f.v.forEach((a, k) => { const b = f.v[(k + 1) % f.v.length], e = key(a, b); edges.has(e) ? edges.get(e).push(i) : edges.set(e, [i]); at[a].push([i, b, f.v[(k + f.v.length - 1) % f.v.length]]); }));
  const sharp = new Set(); for (const [e, l] of edges) { if (l.length !== 2) fail('the cage is not closed'); const how = cage.soft.get(e); if (how === 'sharp' || how !== 'smooth' && angle(normals[l[0]], normals[l[1]]) > SHARP) sharp.add(e); lines.push(e.split('_').map(Number)); }
  // The direction in which each edge leaves its two corners, with the length of the edge.
  const tangent = new Map(); C.forEach((p, v) => {
    const ring = [], turn = new Map(at[v].map(([f, next, prev]) => [next, [prev, f]])); let w = at[v][0][1]; do { ring.push(w); w = turn.get(w)[0]; } while (w !== at[v][0][1] && ring.length <= at[v].length); if (ring.length !== at[v].length) fail('the cage is pinched at a corner');
    const n = ring.length, through = (a, b) => { const x = sub(p, C[a]), y = sub(C[b], p); return angle(x, y) > SHARP ? null : unit(sub(C[b], C[a])); }, set = (to, d) => tangent.set(v + '>' + to, mul(d, dist(p, C[to]))), plain = to => tangent.set(v + '>' + to, sub(C[to], p)), crease = ring.filter(b => sharp.has(key(v, b)));
    const normal = () => unit(at[v].reduce((sum, [f, a, b]) => add(sum, mul(normals[f], angle(sub(C[a], p), sub(C[b], p)))), [0, 0, 0])), lay = (to, N) => { const d = sub(C[to], p), q = sub(d, mul(N, dot(d, N))); len(q) < 0.2 * len(d) ? plain(to) : set(to, unit(q)); };
    if (n === 4 && !ring.some(b => cage.soft.has(key(v, b)))) for (const i of [0, 1]) { const a = ring[i], b = ring[i + 2], d = through(a, b); if (d) { set(b, d); set(a, mul(d, -1)); } else { plain(a); plain(b); } }
    else if (crease.length === 2) { const [a, b] = crease, d = through(a, b); for (const w of ring) plain(w); if (d) { set(b, d); set(a, mul(d, -1)); } }
    else if (crease.length) ring.forEach(plain); else { const N = normal(); ring.forEach(w => lay(w, N)); }
  });
  const curve = (a, b, t) => { const p = C[a], q = C[b], u = tangent.get(a + '>' + b), v = tangent.get(b + '>' + a), t2 = t * t, t3 = t2 * t; return [0, 1, 2].map(k => p[k] * (2 * t3 - 3 * t2 + 1) + u[k] * (t3 - 2 * t2 + t) + q[k] * (3 * t2 - 2 * t3) - v[k] * (t3 - t2)); };
  const onEdge = new Map(), edge = (a, b, k) => { if (!k) return a; if (k === s) return b; const [i, j, m] = a < b ? [a, b, k] : [b, a, s - k], e = i + '_' + j; if (!onEdge.has(e)) onEdge.set(e, Array.from({ length: s - 1 }, (_, x) => P.push(curve(i, j, (x + 1) / s)) - 1)); return onEdge.get(e)[m - 1]; };
  for (const e of sharp) { const [a, b] = e.split('_').map(Number); for (let k = 0; k < s; k++) hard.add(key(edge(a, b, k), edge(a, b, k + 1))); }
  faces.forEach((f, id) => {
    const put = (a, b, c) => { T.push([a, b, c]); part.push(f.part); joint.push(!!f.joint); }, [a, b, c, d] = f.v;
    if (f.v.length === 4) { // tensor patch from the four edge curves, without twist
      const h = t => { const t2 = t * t, t3 = t2 * t; return [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2]; }, t = (x, y) => tangent.get(x + '>' + y);
      const inner = (u, v) => { const U = h(u), V = h(v); return [0, 1, 2].map(k => U[0] * V[0] * C[a][k] + U[2] * V[0] * C[b][k] + U[2] * V[2] * C[c][k] + U[0] * V[2] * C[d][k] + V[0] * (U[1] * t(a, b)[k] - U[3] * t(b, a)[k]) + V[2] * (U[1] * t(d, c)[k] - U[3] * t(c, d)[k]) + U[0] * (V[1] * t(a, d)[k] - V[3] * t(d, a)[k]) + U[2] * (V[1] * t(b, c)[k] - V[3] * t(c, b)[k])); };
      const g = Array.from({ length: s + 1 }, (_, j) => Array.from({ length: s + 1 }, (_, i) => !j ? edge(a, b, i) : j === s ? edge(d, c, i) : !i ? edge(a, d, j) : i === s ? edge(b, c, j) : P.push(inner(i / s, j / s)) - 1));
      for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const [w, x, y, z] = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]]; !f.lid && dist(P[w], P[y]) <= dist(P[x], P[z]) + 1e-6 ? (put(w, x, y), put(w, y, z)) : (put(w, x, z), put(x, y, z)); }
    } else { // cubic triangle with the same edge curves (Vlachos and others, Curved PN Triangles, 2001)
      const t = (x, y) => add(C[x], mul(tangent.get(x + '>' + y), 1 / 3)), E = mul([t(a, b), t(b, a), t(b, c), t(c, b), t(c, a), t(a, c)].reduce(add), 1 / 6), V = mul(add(add(C[a], C[b]), C[c]), 1 / 3), M = add(E, mul(sub(E, V), 0.5));
      const inner = (u, v, w) => [[C[a], u ** 3], [C[b], v ** 3], [C[c], w ** 3], [t(a, b), 3 * u * u * v], [t(b, a), 3 * u * v * v], [t(b, c), 3 * v * v * w], [t(c, b), 3 * v * w * w], [t(c, a), 3 * w * w * u], [t(a, c), 3 * w * u * u], [M, 6 * u * v * w]].reduce((q, [p, k]) => add(q, mul(p, k)), [0, 0, 0]);
      const g = Array.from({ length: s + 1 }, (_, j) => Array.from({ length: s + 1 - j }, (_, i) => !j ? edge(a, b, i) : !i ? edge(a, c, j) : i + j === s ? edge(b, c, j) : P.push(inner(1 - (i + j) / s, i / s, j / s)) - 1));
      for (let j = 0; j < s; j++) for (let i = 0; i + j < s; i++) { put(g[j][i], g[j][i + 1], g[j + 1][i]); if (i + j < s - 1) put(g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]); }
    }
  });
  return { P, T, N: shade(P, T, s > 1 ? hard : null), part, joint, lines: lines.map(([a, b]) => Array.from({ length: s + 1 }, (_, k) => P[edge(a, b, k)])), hard };
}
// Tier 0 is flat. Above it, a corner's shading averages every facet that can be reached without crossing a sharp edge.
export function shade(P, T, hard) {
  const face = T.map(([a, b, c]) => cross(sub(P[b], P[a]), sub(P[c], P[a]))); if (!hard) return face.map(n => [unit(n), unit(n), unit(n)]);
  const by = new Map(); T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const e = key(t[k], t[(k + 1) % 3]); by.has(e) ? by.get(e).push(i) : by.set(e, [i]); } });
  const N = T.map(() => [null, null, null]); T.forEach((t, i) => t.forEach((v, k) => { if (N[i][k]) return; const seen = new Set([i]), stack = [i]; while (stack.length) { const f = stack.pop(); for (const w of T[f]) if (w !== v) { const e = key(v, w); if (!hard.has(e)) for (const o of by.get(e) || []) if (!seen.has(o)) { seen.add(o); stack.push(o); } } } const n = unit([...seen].reduce((s, f) => add(s, face[f]), [0, 0, 0])); for (const f of seen) N[f][T[f].indexOf(v)] = n; }));
  return N;
}

// Where straight lines from a flat outline, along a direction, meet the faces of a region. Gives the bent first
// outline of a branch: its shape comes from the outline, its bend from the parent.
export function drape(cage, region, outline, direction, { part = 'body', lift = 0 } = {}) {
  const S = { P: cage.points, T: [] }; for (const f of select(cage, part, region)) for (let i = 1; i + 1 < f.v.length; i++) S.T.push([f.v[0], f.v[i], f.v[i + 1]]); const T = tree(S), d = unit(direction);
  return outline.map((p, i) => { const h = T.hits(p, d).find(x => x.turn > 0); if (!h) fail(`point ${i} of the outline falls outside the attachment region`); return add(p, mul(d, h.t + (Array.isArray(lift) ? lift[i] : lift))); });
}
