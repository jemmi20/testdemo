// Where people can walk. Holds solid shapes (boxes and circles), the ground
// height including the bridge, and finds routes on a grid. Knows nothing about
// characters, NPCs or rendering.
Village.Nav = (() => {
  const L = Village.Layout, Ter = Village.Terrain, solids = [], decks = [], CELL = 0.25, B = L.bounds, W = Math.round((B.x1 - B.x0) / CELL), H = Math.round((B.z1 - B.z0) / CELL);
  let grid = null, ground = null, costs = null;

  const circle = (x, z, r, h = 1) => solids.push({ x, z, r, h, reach: r });
  const box = (x, z, w, d, ry = 0, h = 3) => solids.push({ x, z, w: w / 2, d: d / 2, c: Math.cos(ry), s: Math.sin(ry), h, reach: Math.hypot(w, d) / 2 });
  const wall = (a, b, t = 0.16, h = 0.8) => box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) + t, t, -Math.atan2(b[1] - a[1], b[0] - a[0]), h);
  // A raised walkway: walkable inside a w by length rectangle, with its own height curve.
  const deck = (x, z, ry, w, length, height) => decks.push({ x, z, c: Math.cos(ry), s: Math.sin(ry), w: w / 2, l: length / 2, height });
  function onDeck(x, z) { for (const d of decks) { const a = x - d.x, b = z - d.z, u = a * d.c - b * d.s, v = a * d.s + b * d.c; if (Math.abs(u) <= d.w && Math.abs(v) <= d.l) return d.height(v); } return null; }
  const height = (x, z) => { const d = onDeck(x, z); return d === null ? Ter.height(x, z) : Math.max(d, 0); };

  // How to move a circle of radius r out of one solid, or null if clear.
  function push(s, x, z, r) {
    const a = x - s.x, b = z - s.z; if (a * a + b * b > (s.reach + r) ** 2) return null;
    if (s.r) { const l = Math.hypot(a, b) || 0.001, k = s.r + r - l; return k > 0 ? [a / l * k, b / l * k] : null; }
    const u = a * s.c - b * s.s, v = a * s.s + b * s.c, cu = Math.max(-s.w, Math.min(s.w, u)), cv = Math.max(-s.d, Math.min(s.d, v)); let du = u - cu, dv = v - cv; const l = Math.hypot(du, dv); let pu, pv;
    if (l > 0) { if (l >= r) return null; pu = du / l * (r - l); pv = dv / l * (r - l); } else { const eu = s.w - Math.abs(u), ev = s.d - Math.abs(v); if (eu < ev) { pu = Math.sign(u || 1) * (eu + r); pv = 0; } else { pu = 0; pv = Math.sign(v || 1) * (ev + r); } }
    return [pu * s.c + pv * s.s, -pu * s.s + pv * s.c];
  }
  const hits = (x, z, r) => solids.some(s => push(s, x, z, r));
  // Too wet or too steep to stand on, whatever else is there.
  function badGround(x, z) { if (x < B.x0 || x > B.x1 || z < B.z0 || z > B.z1) return true; if (onDeck(x, z) !== null) return false; const e = 0.16, y = Ter.height(x, z); return y < -0.14 || Math.abs(Ter.height(x + e, z) - Ter.height(x - e, z)) > 0.24 || Math.abs(Ter.height(x, z + e) - Ter.height(x, z - e)) > 0.24; }

  const at = (i, j) => j * W + i, cellOf = (x, z) => [Math.max(0, Math.min(W - 1, Math.floor((x - B.x0) / CELL))), Math.max(0, Math.min(H - 1, Math.floor((z - B.z0) / CELL)))], centre = (i, j) => [B.x0 + (i + 0.5) * CELL, B.z0 + (j + 0.5) * CELL];
  // Call once every solid is in place. room is the clearance walkers need.
  function build(room = 0.3) {
    costs = new Float64Array(W * H).fill(-1); grid = new Uint8Array(W * H); ground = new Uint8Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const [x, z] = centre(i, j); if (badGround(x, z)) grid[at(i, j)] = ground[at(i, j)] = 1; }
    for (const s of solids) { s.top = s.h + Ter.height(s.x, s.z); const r = s.reach + room, [i0, j0] = cellOf(s.x - r, s.z - r), [i1, j1] = cellOf(s.x + r, s.z + r); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const [x, z] = centre(i, j); if (push(s, x, z, room)) grid[at(i, j)] = 1; } }
    closePockets();
  }
  // Small gaps between walls can be clear yet have no way in. Block everything outside the largest open area, so nobody is ever sent there.
  function closePockets() {
    const area = new Int32Array(W * H), sizes = [0]; for (let first = 0; first < W * H; first++) if (!grid[first] && !area[first]) { const k = sizes.length, todo = [first]; let size = 0; area[first] = k; while (todo.length) { const n = todo.pop(), i = n % W, j = n / W | 0; size++; for (const [u, v] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (u >= 0 && v >= 0 && u < W && v < H && !grid[at(u, v)] && !area[at(u, v)]) { area[at(u, v)] = k; todo.push(at(u, v)); } } sizes.push(size); }
    const main = sizes.indexOf(Math.max(...sizes)); for (let n = 0; n < W * H; n++) if (!grid[n] && area[n] !== main) grid[n] = 1;
  }
  const walkable = (x, z) => { const [i, j] = cellOf(x, z); return x > B.x0 && x < B.x1 && z > B.z0 && z < B.z1 && !grid[at(i, j)]; };
  function nearestFree(x, z, max = 14) { const [i, j] = cellOf(x, z); if (!grid[at(i, j)]) return [i, j]; let best = null, bd = 1e9; for (let r = 1; r <= max && !best; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= H || grid[at(u, v)]) continue; const d = a * a + b * b; if (d < bd) { bd = d; best = [u, v]; } } return best; }
  function clearLine(a, b) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / (CELL * 0.4)); for (let i = 0; i <= n; i++) if (!walkable(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; }
  // Slightly prefer paths, so people do not cut across flower beds.
  const inField = (x, z) => L.fields.some(f => { const a = x - f.x, b = z - f.z, c = Math.cos(f.ry), s = Math.sin(f.ry); return Math.abs(a * c - b * s) < f.w / 2 + 0.15 && Math.abs(a * s + b * c) < f.d / 2 + 0.15; });
  // Worked out once for each cell, because routes ask for it constantly and the ground never changes.
  const cost = (i, j) => { const n = at(i, j); return costs[n] < 0 ? costs[n] = roughness(i, j) : costs[n]; };
  const roughness = (i, j) => { const [x, z] = centre(i, j); return inField(x, z) ? 5 : Ter.bare(x, z) > 0.5 || onDeck(x, z) !== null ? 1 : 1.35; };

  // Route from one [x, z] to another as a list of points, or null if there is none.
  function findPath(from, to) {
    const s = nearestFree(...from), e = nearestFree(...to); if (!s || !e) return null; const S = at(...s), E = at(...e), g = new Float32Array(W * H).fill(1e9), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), heap = [], key = [];
    const add = (n, f) => { let i = heap.length; heap.push(n); key.push(f); while (i) { const p = (i - 1) >> 1; if (key[p] <= key[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [key[p], key[i]] = [key[i], key[p]]; i = p; } }, take = () => { const n = heap[0], h = heap.pop(), k = key.pop(); if (heap.length) { heap[0] = h; key[0] = k; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && key[c + 1] < key[c]) c++; if (key[i] <= key[c]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; [key[c], key[i]] = [key[i], key[c]]; i = c; } } return n; };
    const guess = n => { const a = Math.abs(n % W - e[0]), b = Math.abs((n / W | 0) - e[1]); return Math.max(a, b) + 0.414 * Math.min(a, b); }; g[S] = 0; add(S, guess(S));
    while (heap.length) { const n = take(); if (n === E) break; if (done[n]) continue; done[n] = 1; const i = n % W, j = n / W | 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { if (!a && !b) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= H) continue; const m = at(u, v); if (grid[m] || (a && b && (grid[at(u, j)] || grid[at(i, v)]))) continue; const q = g[n] + (a && b ? 1.414 : 1) * cost(u, v); if (q < g[m]) { g[m] = q; prev[m] = n; add(m, q + guess(m)); } } }
    if (S !== E && prev[E] < 0) return null; const cells = []; for (let n = E; n >= 0; n = prev[n]) cells.unshift(centre(n % W, n / W | 0)); if (walkable(...to)) cells.push([to[0], to[1]]);
    // Straighten: skip ahead over short clear stretches, but keep following paths.
    const out = [cells[0]]; let i = 0; while (i < cells.length - 1) { let j = Math.min(cells.length - 1, i + 14); while (j > i + 1 && !clearLine(cells[i], cells[j])) j--; out.push(cells[j]); i = j; } return out;
  }
  // Move a walker, sliding along solids and refusing water and cliffs. Returns the new [x, z].
  function move(x, z, dx, dz, r = 0.27, others = []) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1)); for (let k = 0; k < n; k++) {
      const X = x, Z = z; let nx = x + dx / n, nz = z + dz / n; if (badGround(nx, nz)) { if (!badGround(nx, z)) nz = z; else if (!badGround(x, nz)) nx = x; else { nx = x; nz = z; } }
      for (let i = 0; i < 4; i++) { let hit = false; for (const s of solids) { const p = push(s, nx, nz, r); if (p) { nx += p[0]; nz += p[1]; hit = true; } } for (const o of others) { const a = nx - o.x, b = nz - o.z, l = Math.hypot(a, b) || 0.001, q = r + (o.r || 0.25) - l; if (q > 0) { nx += a / l * q; nz += b / l * q; hit = true; } } if (!hit) break; }
      if (badGround(nx, nz) || hits(nx, nz, r - 0.03)) { nx = X; nz = Z; } x = nx; z = nz;
    } return [x, z];
  }
  // Is a point (with height) inside something solid? Used by the camera.
  const blocks = (x, y, z, r = 0.15) => y < height(x, z) + 0.12 || solids.some(s => y < s.top && push(s, x, z, r));
  return { circle, box, wall, deck, height, onDeck, build, walkable, findPath, move, blocks, hits, badGround, solids, CELL };
})();
