// Low-poly models. Each model is a list of coloured primitives merged into one
// mesh, so the whole harbour costs a single draw call.
// Detail tier 0 is the plain faceted look. Tiers 1 to 3 rebuild the same part
// lists with rounded edges, more segments and Bezier curves.
const Art = (() => {
  const T = THREE, geo = {}, m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  const cached = (k, f) => geo[k] || (geo[k] = f());
  const part = (g, color, p, s, r) => ({ g, color, p, s, r: r || [0, 0, 0] });
  const fine = (g, f) => { g.fine = f; return g; }; // f(tier, part) gives the detailed version of a shape
  // type and authored record what was asked for, and named gives a part an ID. Only tools/inspector.mjs reads them.
  const as = (type, authored, p) => { p.type = type; p.authored = authored; return p; }, named = (id, p) => { p.id = id; return p; };
  const box = (c, x, y, z, w, h, d, r) => as('box', { size: [w, h, d] }, part(cached('b', () => fine(new T.BoxGeometry(1, 1, 1), t => rounded(t > 2 ? 2 : 1))), c, [x, y, z], [w, h, d], r));
  const cyl = (c, x, y, z, rt, rb, h, n = 8, r) => as('cylinder', { radiusTop: rt, radiusBottom: rb, height: h, segments: n }, part(cached(`c${(rt / rb).toFixed(2)},${n}`, () => fine(new T.CylinderGeometry(rt / rb, 1, 1, n), (t, p) => {
    const m = p.s[0] * Math.max(1, rt / rb) < 0.1 ? 4 + t * 3 : 6 + t * 9;
    return cached(`c${(rt / rb).toFixed(2)},${m}s`, () => new T.CylinderGeometry(rt / rb, 1, 1, m).toNonIndexed());
  })), c, [x, y, z], [rb, h, rb], r));
  const ball = (c, x, y, z, w, h, d, det = 1, r) => as('sphere', { radii: [w, h, d], subdivisions: det }, part(cached('i' + det, () => fine(new T.IcosahedronGeometry(1, det), (t, p) => bumpy(Math.max(...p.s) < 0.2 ? 1 + t : 2 + t * 2, 0))), c, [x, y, z], [w, h, d], r));
  const lo = p => { p.lo = true; return p; }, hi = p => { p.hi = true; return p; }; // only on tier 0, only on tiers 1 to 3
  const leaf = p => { p.fine = t => bumpy(3 + t * 3, 0.09); p.speckle = true; return p; };
  const rock = p => { p.fine = t => bumpy(1 + t * 2, 0.1, true); p.speckle = true; p.shrink = 0.92; return p; };

  // Box with rounded edges. Each vertex stores which corner it belongs to, so
  // one template fits any size without stretching the rounding.
  const rounded = seg => cached('round' + seg, () => {
    const n = 2 * seg + 1, g = new T.BoxGeometry(2, 2, 2, n, n, n).toNonIndexed(), a = g.attributes.position, N = g.attributes.normal;
    g.corner = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) {
      const v = [a.getX(i), a.getY(i), a.getZ(i)].map((c, k) => {
        const at = Math.round((c + 1) / 2 * n), s = at <= seg ? -1 : 1; g.corner[i * 3 + k] = s;
        return s * Math.tan((s < 0 ? 1 - at / seg : (at - seg - 1) / seg) * Math.PI / 4);
      }), l = Math.hypot(...v);
      N.setXYZ(i, v[0] / l, v[1] / l, v[2] / l);
    }
    return g;
  });
  // Sphere, optionally pushed in and out to look like leaves or rough stone.
  const bumpy = (det, amount, flat = false) => cached(`bump${det},${amount},${flat}`, () => {
    const g = new T.IcosahedronGeometry(1, det), a = g.attributes.position, N = g.attributes.normal, n = new T.Vector3(), x = new T.Vector3(), y = new T.Vector3();
    const push = v => v.normalize().multiplyScalar(1 + amount * (Math.sin(5 * v.x + 1) * Math.sin(6 * v.y + 2) + 0.6 * Math.sin(11 * v.x) * Math.sin(12 * v.y + 1) * Math.sin(11 * v.z + 2)));
    for (let i = 0; i < a.count; i++) {
      n.fromBufferAttribute(a, i).normalize();
      x.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize(); y.crossVectors(n, x);
      const p = push(n.clone()), u = push(n.clone().addScaledVector(x, 0.01)).sub(p), v = push(n.clone().addScaledVector(y, 0.01)).sub(p);
      a.setXYZ(i, p.x, p.y, p.z); u.cross(v).normalize(); N.setXYZ(i, u.x, u.y, u.z);
    }
    g.flat = flat; return g;
  });
  const vec = p => new T.Vector3(...p);
  // Tube along a Bezier curve (3 or 4 points), with a radius that can change along it.
  function sweep(c, pts, radius, steps = 4, sides = 3, paint) {
    const curve = pts.length === 3 ? new T.QuadraticBezierCurve3(...pts.map(vec)) : new T.CubicBezierCurve3(...pts.map(vec));
    const p = hi(as('sweep', { points: pts, radius, steps, sides }, part({}, c, [0, 0, 0], [1, 1, 1]))); p.paint = paint;
    p.fine = t => {
      const n = steps * t, m = sides + t, g = new T.TubeGeometry(curve, n, 1, m), a = g.attributes.position, v = new T.Vector3();
      for (let i = 0; i <= n; i++) {
        const o = curve.getPointAt(i / n), r = radius(i / n);
        for (let k = 0; k <= m; k++) { v.fromBufferAttribute(a, i * (m + 1) + k).sub(o).multiplyScalar(r).add(o); a.setXYZ(i * (m + 1) + k, v.x, v.y, v.z); }
      }
      return g.toNonIndexed();
    };
    return p;
  }
  // Round shape turned on a lathe. pts is a cubic Bezier profile of [radius, height], lowest first.
  function turned(c, x, y, z, pts, paint, from = 0, to = 1) {
    const curve = new T.CubicBezierCurve(...pts.map(q => new T.Vector2(...q))), p = hi(as('lathe', { profile: pts, from, to }, part({}, c, [x, y, z], [1, 1, 1]))); p.paint = paint;
    p.fine = t => { const n = 2 + t * 3; return new T.LatheGeometry(Array.from({ length: n + 1 }, (_, i) => curve.getPoint(from + (to - from) * i / n)), 12 + t * 12).toNonIndexed(); };
    return p;
  }
  // Sail: a three-sided Bezier patch that bellies out in the wind, with both faces drawn.
  function sail(c, p, s, belly) {
    const q = hi(as('sail', { size: s, belly }, part({}, c, p, s))), A = vec([-0.5, 0, 0]), B = vec([0.5, 0, 0]), C = vec([0, 1, 0]), AB = vec([0, -0.05, belly]), BC = vec([0.32, 0.5, belly]), CA = vec([-0.27, 0.5, belly]);
    const at = (u, v) => { const w = 1 - u - v, o = new T.Vector3(); for (const [k, f] of [[A, u * u], [B, v * v], [C, w * w], [AB, 2 * u * v], [BC, 2 * v * w], [CA, 2 * w * u]]) o.addScaledVector(k, f); return o; };
    q.fine = t => {
      const n = 3 + t * 3, P = [], N = [];
      const put = (tri, s) => tri.forEach(([i, j]) => { const u = i / n, v = j / n, o = at(u, v), m = at(u + 0.01, v).sub(o).cross(at(u, v + 0.01).sub(o)).normalize().multiplyScalar(s); P.push(o.x, o.y, o.z + s * 0.015); N.push(m.x, m.y, m.z); });
      for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) for (const t3 of [[[i, j], [i + 1, j], [i, j + 1]], ...(i + j < n - 1 ? [[[i + 1, j], [i + 1, j + 1], [i, j + 1]]] : [])]) { put(t3, 1); put([t3[0], t3[2], t3[1]], -1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g;
    };
    return q;
  }
  // Skin over a list of outlines. Every outline is a closed loop of the same number of points, listed the same way
  // round; one single point makes a rounded tip. Tier 0 draws exactly these points as flat facets. Tiers 1 to 3
  // curve through the same points, tier + 1 steps for each facet, and corners sharper than 65 degrees stay corners.
  function loft(c, rings, finest = 4) {
    const made = {}, p = as('loft', { outlines: rings.length, around: Math.max(...rings.map(r => r.length)), finest }, part(skin(rings, 1), c, [0, 0, 0], [1, 1, 1]));
    p.fine = t => { const s = Math.min(finest, t + 1); return made[s] || (made[s] = skin(rings, s)); }; return p;
  }
  function skin(rings, s) {
    const A = new T.Vector3(), B = new T.Vector3(), sharp = Math.cos(65 * Math.PI / 180), n = Math.max(...rings.map(r => r.length)), m = n * s, last = rings.length - 1;
    // direction of the curve at b, between its neighbours a and c, for a span of the given length
    const lean = (a, b, c, o, len) => { A.subVectors(b, a); B.subVectors(c, b); if (A.lengthSq() < 1e-12 || B.lengthSq() < 1e-12 || A.normalize().dot(B.normalize()) < sharp) return o; return A.subVectors(c, a).normalize().multiplyScalar(len).clone(); };
    const bend = (P, loop, head, tail) => { // points along a curve through P
      const out = [], N = P.length; for (let i = 0; i < (loop ? N : N - 1); i++) {
        const a = P[i], b = P[(i + 1) % N], pre = loop || i ? P[(i + N - 1) % N] : head, post = loop || i < N - 2 ? P[(i + 2) % N] : tail, d = b.clone().sub(a), len = d.length(), u = pre ? lean(pre, a, b, d, len) : d, v = post ? lean(a, b, post, d, len) : d;
        for (let k = 0; k < s; k++) { const t = k / s, t2 = t * t, t3 = t2 * t; out.push(a.clone().multiplyScalar(2 * t3 - 3 * t2 + 1).addScaledVector(u, t3 - 2 * t2 + t).addScaledVector(b, 3 * t2 - 2 * t3).addScaledVector(v, t3 - t2)); }
      } if (!loop) out.push(P[N - 1]); return out;
    };
    let grid = rings.map(r => { const P = r.map(q => new T.Vector3(...q)); return P.length === 1 ? Array(m).fill(P[0]) : s > 1 ? bend(P, true) : P; });
    if (s > 1) { const far = (r, j) => grid[r][(j + m / 2) % m | 0], cols = grid[0].map((_, j) => bend(grid.map(r => r[j]), false, rings[0].length === 1 && far(1, j), rings[last].length === 1 && far(last - 1, j))); grid = cols[0].map((_, r) => cols.map(l => l[r])); }
    const tris = [], end = grid.length - 1, put = (...t) => tris.push(t), near = (a, b) => a.distanceToSquared(b);
    for (let r = 0; r < end; r++) for (let j = 0; j < m; j++) {
      const k = (j + 1) % m, a = grid[r][j], b = grid[r][k], d = grid[r + 1][j], e = grid[r + 1][k];
      if (!r && rings[0].length === 1) put(a, e, d); else if (r === end - 1 && rings[last].length === 1) put(a, b, d); else if (near(a, e) <= near(b, d) + 1e-9) put(a, b, e), put(a, e, d); else put(a, b, d), put(b, e, d);
    }
    const lid = (P, turn) => { for (let i = 0, j = m - 1; j - i > 1;) { const t = (i + j) % 2 === (m - 1) % 2 ? [P[i], P[j], P[++i]] : [P[i], P[j], P[--j]]; put(...turn ? t.reverse() : t); } }; // closes a flat end with a zigzag
    if (rings[0].length > 1) lid(grid[0], false); if (rings[last].length > 1) lid(grid[end], true);
    let size = 0; for (const [a, b, c] of tris) size += a.dot(A.crossVectors(b, c)); if (size < 0) tris.forEach(t => t.reverse()); // faces point outwards whichever way the outlines run
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(tris.flatMap(t => t.flatMap(v => [v.x, v.y, v.z])), 3));
    if (s > 1) { // smooth shading, except across corners of more than 40 degrees
      const face = tris.map(([a, b, c]) => new T.Vector3().crossVectors(B.subVectors(b, a), A.subVectors(c, a))), at = new Map(), key = v => `${Math.round(v.x * 1e5)},${Math.round(v.y * 1e5)},${Math.round(v.z * 1e5)}`, N = [];
      tris.forEach((t, i) => t.forEach(v => { const k = key(v); at.has(k) ? at.get(k).push(face[i]) : at.set(k, [face[i]]); })); const unit = face.map(f => f.clone().normalize());
      tris.forEach((t, i) => t.forEach(v => { A.set(0, 0, 0); for (const f of at.get(key(v))) if (f.dot(unit[i]) > 0.766 * f.length()) A.add(f); if (!A.lengthSq()) A.copy(unit[i]); A.normalize(); N.push(A.x, A.y, A.z); })); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    } else g.computeVertexNormals();
    return g;
  }
  const mat = new T.MeshLambertMaterial({ vertexColors: true });

  function merge(parts, jitter = 0.05, ao = false, tier = 0, trace) { // ao darkens walls towards the ground; trace, if given, is told where each part ends up
    const c = new T.Color(), v = new T.Vector3(), n = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), one = new T.Vector3(1, 1, 1), nm = new T.Matrix3();
    const list = []; let total = 0;
    for (const p of parts) {
      if (tier ? p.lo : p.hi) continue;
      const far = p.p[2] < -18 || Math.abs(p.p[0]) > 20, t = far ? Math.max(p.hi ? 1 : 0, tier - 1) : tier; // distant scenery drops one tier
      const make = p.fine || p.g.fine; let g = t && make ? make(t, p) : p.g;
      if (g.index) g = g.flatCopy || (g.flatCopy = g.toNonIndexed());
      list.push([p, g, t && make && !g.flat]); total += g.attributes.position.count;
    }
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3); let o = 0;
    for (const [p, g, smooth] of list) {
      const a = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv, k3 = g.corner, r = k3 ? Math.min(0.06, Math.min(...p.s) * 0.24) : 0;
      m4.compose(vec(p.p), q.setFromEuler(e.set(...p.r)), k3 ? one : vec(p.s).multiplyScalar(tier && p.shrink || 1));
      if (p.pre) m4.premultiply(p.pre);
      if (trace) trace.push({ part: p, start: o / 3, count: a.count, matrix: m4.toArray(), rounding: r });
      nm.getNormalMatrix(m4); c.set(p.color);
      const wobble = () => 1 + (Math.random() - 0.5) * 2 * jitter, shade = wobble(); let k = shade;
      for (let i = 0; i < a.count; i++, o += 3) {
        if (i % 3 === 0) {
          if ((!smooth || p.speckle) && !p.even) k = wobble();
          if (p.paint) k = shade * p.paint((uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2)) / 3, (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3);
        }
        if (k3) { n.fromBufferAttribute(N, i); v.set(k3[i * 3] * (p.s[0] / 2 - r) + n.x * r, k3[i * 3 + 1] * (p.s[1] / 2 - r) + n.y * r, k3[i * 3 + 2] * (p.s[2] / 2 - r) + n.z * r); }
        else v.fromBufferAttribute(a, i);
        v.applyMatrix4(m4); v.toArray(pos, o);
        const s = ao ? k * (0.72 + 0.28 * Math.min(1, Math.max(0, v.y) / 1.3)) : k;
        col[o] = c.r * s; col[o + 1] = c.g * s; col[o + 2] = c.b * s;
        if (smooth) n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, o);
        else if (i % 3 === 2) { A.fromArray(pos, o - 3); B.fromArray(pos, o - 6); n.copy(v).sub(A).cross(B.sub(A)).normalize(); for (let j = 0; j < 9; j += 3) n.toArray(nor, o - j); }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    return g;
  }
  // A model remembers its parts so its mesh can be rebuilt when the detail tier changes.
  let tier = 0;
  const model = (parts, jitter, ao) => { let made = -1, g; return () => { if (made !== tier) { if (g) g.dispose(); g = merge(parts, jitter, ao, tier); made = tier; } return g; }; };
  const solid = (shape, material = mat) => { const m = new T.Mesh(shape(), material); m.userData.shape = shape; return m; };
  function setDetail(t, scene) { if (t === tier) return; tier = t; refresh(scene); }
  const refresh = root => root.traverse(o => { if (o.userData.shape) o.geometry = o.userData.shape(); });
  function mesh(parts, material, jitter, ao) {
    const m = solid(model(parts, jitter, ao), material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  // ---------- fighters ----------
  // IDs are unique within a body part and tier. The faceted and detailed versions
  // of a piece share one, dots make groups, and left is the fighter's own left (+x).
  const side = a => a < 0 ? 'right' : 'left';
  const face = (skin, iris, jaw, back = 0) => [ // jaw is how far forward the skin is at the mouth, back how much flatter the face is than Crumb's
    ...[-1, 1].flatMap(a => { const eye = `eye.${side(a)}.`; return [
      named(eye + 'white', lo(box('#ffffff', a * 0.17, 0.42, 0.485 - back, 0.15, 0.2, 0.04))), named(eye + 'iris', lo(box(iris, a * 0.155, 0.41, 0.51 - back, 0.09, 0.15, 0.03))),
      named(eye + 'white', hi(ball('#ffffff', a * 0.17, 0.42, 0.462, 0.085, 0.112, 0.045))), named(eye + 'iris', hi(ball(iris, a * 0.158, 0.41, 0.49, 0.052, 0.082, 0.03))), named(eye + 'highlight', hi(ball('#ffffff', a * 0.158 + 0.018, 0.445, 0.515, 0.016, 0.02, 0.01))),
    ]; }),
    named('mouth', box('#7a2b2b', 0, 0.21, jaw, 0.15, 0.05, 0.045, [0.42, 0, 0])),
    named('nose', ball(skin, 0, 0.31, 0.52 - back, 0.055, 0.05, 0.05, 0)),
  ];
  // One outline for loft(): an oval with blunt corners round c, reaching u to the sides and v up. u and v are directions with a length.
  const loop = (c, u, v, n = 8) => { const blunt = x => Math.sign(x) * Math.abs(x) ** 0.8; return Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 * Math.PI, p = blunt(Math.sin(a)), q = blunt(Math.cos(a)); return c.map((x, k) => x + u[k] * p + v[k] * q); }); };
  const looks = {
    crumb: { // drawn from "reference/crumb new design.webp". Sizes measured there are listed in review/GR-3/REFERENCE-ANALYSIS.md
      glow: '#ff8a1e',
      head: () => { const s = '#edcabc', h = '#70432c', m = '#784c35', w = '#eaf1fd', { PI } = Math, turn = v => v * PI / 180;
        // The head as [height, half width, front, back]. Hair and face are placed on this surface.
        const H = [[0.005, 0.18, 0.21, 0.12], [0.047, 0.265, 0.29, 0.19], [0.113, 0.35, 0.365, 0.29], [0.225, 0.43, 0.42, 0.39], [0.34, 0.465, 0.442, 0.435], [0.48, 0.468, 0.446, 0.45], [0.62, 0.45, 0.432, 0.445], [0.76, 0.39, 0.385, 0.4], [0.86, 0.31, 0.3, 0.33]];
        const size = y => { const i = Math.max(1, Math.min(H.length - 1, H.findIndex(r => r[0] >= y))), a = H[i - 1], b = H[i], u = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * u); };
        const on = (deg, y, out = 0) => { const [W, F, B] = size(y), a = turn(deg), f = v => Math.sign(v) * Math.abs(v) ** (Math.cos(a) > 0 ? 0.76 : 0.87); return [(W + out) * f(Math.sin(a)), y, (Math.cos(a) > 0 ? F + out : B + out) * f(Math.cos(a))]; };
        const front = (x, y, out = 0) => { const [W, F] = size(y); return [x, y, F * (1 - Math.min(1, Math.abs(x) / W) ** 2.63) ** (1 / 2.63) + out]; };
        const oval = (x, y, rx, ry, steps, n) => steps.map(([k, out]) => k ? Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 2 * PI; return front(x + rx * k * Math.sin(a), y + ry * k * Math.cos(a), out); }) : [front(x, y, out)]);
        const strand = [[70, 0.63], [79, 0.44], [90, 0.43], [94, 0.52], [110, 0.31], [128, 0.19], [152, 0.13], [180, 0.113]], hair = [...strand, ...strand.slice(0, -1).reverse().map(([a, y]) => [360 - a, y])];
        // hat: how far out and how high the crown is at 16 points round it, so that seven lobes meet in folds
        const fold = [[0.82, 1], [1, 0], [1.03, 0], [0.86, 0.8], [1, 0.1], [1, 0.1], [0.85, 0.8], [1.02, 0.15], [1.04, 0], [0.99, 0.15], [0.82, 1], [1.01, 0.1], [1, 0], [0.86, 0.8], [1.03, 0], [1, 0]];
        const crown = (y, r, dip, lift, tilt = 0.12) => fold.map(([k, f], i) => { const a = i / 8 * PI, q = r * (1 - (1 - k) * (y < 0.94 ? 0.2 : 1)), z = Math.cos(a) * q, Y = y - f * dip + f * lift; return [Math.sin(a) * q, Y + (z + 0.05) * tilt, z - 0.06 - (Y - 0.9) * 0.14]; });
        return [
          named('skin', loft(s, H.map(([y]) => [0, 24, 48, 74, 104, 142, 180, 218, 256, 286, 312, 336].map(a => on(a, y, a > 90 && a < 270 && y > 0.45 ? -0.035 : 0))))),
          named('hair', loft(h, hair.map(([a, low]) => { const top = 0.8, q = t => top + (low - top) * t; return [on(a, top, 0), on(a, q(0.36), 0.022), on(a, q(0.7), 0.034), on(a, low, 0.024), on(a, low + 0.01, -0.03), on(a, top - 0.02, -0.04)]; }), 3)),
          ...[-1, 1].flatMap(a => { const n = side(a), ear = (x, k) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const t = (i + 0.5) / 4 * PI; return [a * (x - 0.035 * Math.max(0, Math.sin(t)) * 0.4 - 0.03 * Math.max(0, -Math.cos(t))), 0.39 + Math.cos(t) * 0.118 * k, -0.09 + Math.sin(t) * 0.075 * k - Math.cos(t) * 0.016]; });
            const lobe = [[-0.012, 0.274, 0.034, 0.04], [0.062, 0.268, 0.073, 0.064], [0.15, 0.24, 0.09, 0.07], [0.24, 0.222, 0.064, 0.058], [0.302, 0.252, 0.042, 0.04]], brow = [[0.096, 0.57, 0.03, 0.022], [0.118, 0.574, 0.043, 0.036], [0.2, 0.596, 0.04, 0.038], [0.286, 0.587, 0.031, 0.034], [0.316, 0.572, 0.014, 0.018]];
            const bar = (l, z, turnBy) => l.map(([x, y, r, d]) => { const c = front(x, y); return [0, 1, 2, 3, 4, 5].map(i => { const t = turn(i * 60 + turnBy); return [a * x, y + Math.sin(t) * r, c[2] + z + Math.cos(t) * d]; }); });
            return [
              named(`ear.${n}`, loft(s, [ear(0.42, 0.75), ear(0.525, 1), ear(0.555, 0.8), ear(0.545, 0.5), [[a * 0.52, 0.385, -0.085]]], 2)),
              named(`eye.${n}.iris`, loft('#2d1b16', oval(a * 0.2, 0.433, 0.042, 0.075, [[1, -0.025], [0.96, 0.01], [0, 0.02]], 10), 2)),
              named(`eyebrow.${n}`, loft(h, bar(brow, 0.004, 30), 2)),
              named(`mustache.${n}`, loft(m, [...bar(lobe, 0.02, 10), [front(a * 0.336, 0.336, 0.016)]])),
            ]; }),
          named('nose', loft(s, oval(0, 0.34, 0.078, 0.056, [[1, -0.02], [0.76, 0.022], [0, 0.034]], 8), 2)),
          named('hat.band', cyl(w, 0, 0.84, -0.025, 0.4, 0.45, 0.27, 16, [-0.12, 0, 0])),
          named('hat.crown', loft(w, [crown(0.95, 0.37, 0, 0), crown(0.878, 0.45, 0, 0.045), crown(0.965, 0.53, 0, 0.025), crown(1.13, 0.515, 0.02, 0, 0.12), crown(1.302, 0.335, 0.065, 0, 0.12), [[0, 1.345, -0.1]]])),
        ]; },
      torso: () => { const b = '#2a86ae', w = '#e2e8f2', n = 10, { PI } = Math, back = '#edf1f8';
        const S = [[-0.012, 0.334, 0.228, 0.25], [0.155, 0.327, 0.232, 0.235], [0.28, 0.302, 0.22, 0.225, 0.9], [0.37, 0.348, 0.2, 0.212, 0.85], [0.455, 0.378, 0.17, 0.188, 0.8], [0.52, 0.315, 0.138, 0.152, 0.75], [0.56, 0.16, 0.115, 0.135]], square = (v, p) => Math.sign(v) * Math.abs(v) ** p, round = ([y, W, F, B, p = 1]) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, c = Math.abs(Math.cos(a)) < 1e-9 ? 0 : Math.cos(a); return [square(Math.sin(a), p) * W, y, square(c, p) * (c > 0 ? F : B)]; }); // the shoulders are squarer, to hold the tops of the sleeves
        const cloth = (y, W, mid, edge, cols = [-1, -0.55, 0, 0.55, 1]) => { const z = u => mid - (mid - edge) * u * u; return [...cols.map(u => [u * W, y, z(u)]), ...[...cols].reverse().filter((_, i) => i % 2 === 0).map(u => [u * W * 0.985, y, z(u) - 0.02])]; }; // a panel hanging in front: outside face, then inside
        const ribbon = (l, t) => l.map(([p, q, d]) => [p, q, q.map((v, i) => v + d[i] * t), p.map((v, i) => v + d[i] * t)]); // a flat band through pairs of edge points, t thick in direction d
        return [
          named('shirt', loft(b, S.map(r => round(r)))), named('neck', cyl('#e2ad92', 0, 0.535, 0.01, 0.12, 0.135, 0.09, 8)), named('collar.opening', loft('#e2b29e', [0.008, -0.03].map(o => [[-0.055, 0.56, 0.125 + o], [0.055, 0.56, 0.125 + o], [0, 0.455, 0.178 + o]]), 1)),
          named('apron.panel', loft(w, [cloth(-0.163, 0.31, 0.288, 0.145), cloth(-0.02, 0.314, 0.282, 0.13), cloth(0.17, 0.303, 0.266, 0.115), cloth(0.285, 0.215, 0.254, 0.175), cloth(0.41, 0.15, 0.226, 0.192)])),
          named('apron.pocket', loft('#dfe2e8', [[0.15, 1, 0.276], [0.13, 1.02, 0.278], [0.03, 0.86, 0.286], [-0.03, 0.45, 0.291]].map(([y, k, z]) => cloth(y, 0.15 * k, z, z - 0.041 * k * k, [-1, 0, 1])), 2)),
          named('apron.waist', Object.assign(cyl(back, 0, 0.158, -0.008, 0.338, 0.338, 0.066, n), { s: [0.338, 0.066, 0.246] })),
          ...[-1, 1].flatMap(a => { const m = side(a), R = l => l.map(p => [a * p[0], p[1], p[2]]), f = l => l.map(R); return [
            named(`apron.strap.${m}`, loft(w, ribbon(f([[[0.108, 0.395, 0.196], [0.152, 0.395, 0.176], [0, 0.3, 1]], [[0.142, 0.5, 0.15], [0.19, 0.496, 0.142], [0.02, 0.6, 0.8]], [[0.15, 0.558, 0.04], [0.2, 0.55, 0.04], [0.15, 1, 0]], [[0.115, 0.56, -0.1], [0.15, 0.535, -0.135], [0.2, 0.9, -0.4]], [[-0.004, 0.562, -0.14], [-0.004, 0.53, -0.175], [0, 0.8, -0.6]]]), 0.017), 2)),
            named(`apron.bow.${m}.loop`, loft(back, ribbon(f([[[0.015, 0.175, -0.25], [0.015, 0.14, -0.25], [0, 0, -1]], [[0.085, 0.165, -0.262], [0.07, 0.085, -0.262], [0, 0, -1]], [[0.142, 0.115, -0.256], [0.112, 0.06, -0.256], [0, 0, -1]]]), 0.034), 2)),
            named(`apron.bow.${m}.tail`, loft(back, ribbon(f([[[0.028, 0.16, -0.252], [-0.004, 0.15, -0.252], [0, 0, -1]], [[0.075, 0.045, -0.262], [0.032, 0.035, -0.262], [0, 0, -1]], [[0.098, -0.04, -0.262], [0.05, -0.058, -0.262], [0, 0, -1]]]), 0.02), 2)),
          ]; }),
          named('apron.bow.knot', loft(back, [[0.03, -0.235], [0.036, -0.28], [0.02, -0.298]].map(([r, z]) => [0, 1, 2, 3, 4, 5].map(i => [Math.sin(i * PI / 3) * r, 0.158 + Math.cos(i * PI / 3) * r * 1.15, z])), 2)),
        ]; },
      arm: () => { // hangs from the shoulder and bends forward at the elbow. The rig has no elbow, so the bend is part of the shape. Both arms share it, so it has no left or right
        const g = '#f0a631', fold = (l, n = 8) => l.map(([top, under, w]) => loop([0, (top[0] + under[0]) / 2, (top[1] + under[1]) / 2], [w, 0, 0], [0, (top[0] - under[0]) / 2, (top[1] - under[1]) / 2], n)); // each outline runs from a point on the back of the arm to one on the inside, as [y, z], and is w to either side
        return [
          named('sleeve', loft('#2a86ae', [[[0, 0.02, 0]], ...fold([[[-0.02, 0.066], [-0.02, -0.066], 0.066], [[-0.09, 0.106], [-0.1, -0.106], 0.103], [[-0.12, 0.1], [-0.275, -0.085], 0.114], [[-0.202, 0.14], [-0.318, 0.024], 0.092]])])),
          named('mitt.palm', loft(g, fold([[[-0.155, 0.13], [-0.32, -0.03], 0.12], [[-0.208, 0.186], [-0.357, 0.036], 0.108], [[-0.262, 0.258], [-0.408, 0.1], 0.12], [[-0.355, 0.308], [-0.452, 0.168], 0.121], [[-0.446, 0.293], [-0.494, 0.222], 0.098]]))),
          named('mitt.thumb', loft(g, fold([[[-0.33, 0.08], [-0.388, 0.022], 0.036], [[-0.41, 0.14], [-0.465, 0.094], 0.044], [[-0.462, 0.212], [-0.506, 0.18], 0.034]], 6), 2)),
        ]; },
      holding: () => { const g = '#f0a631'; return [ // the left arm on the character sheet: palm up, under the rolling pin. The game never shows it
        named('sleeve', loft('#2a86ae', [[[0, 0.02, 0]], loop([0, -0.02, 0], [0.066, 0, 0], [0, 0, 0.066]), loop([0.012, -0.095, 0], [0.103, 0, 0], [0, 0.01, 0.106]), loop([0.035, -0.19, 0.03], [0.112, 0, 0], [0, 0.085, 0.09]), loop([0.06, -0.215, 0.17], [0.092, 0, 0], [0, 0.092, 0.01])])),
        named('mitt.palm', loft(g, [loop([0.058, -0.212, 0.13], [0.116, 0, 0], [0, 0.114, 0.012]), loop([0.078, -0.228, 0.23], [0.1, 0, 0], [0, 0.088, 0.02]), loop([0.08, -0.268, 0.33], [0.112, 0.012, 0], [-0.005, 0.068, 0.02]), loop([0.06, -0.285, 0.44], [0.116, 0.022, 0], [-0.008, 0.06, 0.006]), loop([0.042, -0.262, 0.53], [0.106, 0.024, 0], [-0.012, 0.055, -0.03]), loop([0.03, -0.225, 0.568], [0.074, 0.018, 0], [-0.008, 0.032, -0.03])])),
        named('mitt.thumb', loft(g, [loop([0.13, -0.245, 0.34], [0.045, 0, 0], [0, 0, 0.05], 6), loop([0.172, -0.19, 0.41], [0.042, -0.01, 0], [0, 0.012, 0.046], 6), loop([0.168, -0.135, 0.455], [0.034, 0.006, 0], [0, -0.012, 0.036], 6), [[0.156, -0.108, 0.47]]], 2)),
      ]; },
      leg: () => { const loop = (y, x, f, b, cz = 0) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (i + 0.5) / 4 * Math.PI, c = Math.cos(a); return [Math.sin(a) * x, y, cz + c * (c > 0 ? f : b)]; }); return [
        named('trouser', loft('#286d96', [loop(-0.02, 0.158, 0.17, 0.2), loop(-0.14, 0.15, 0.155, 0.185), loop(-0.31, 0.098, 0.105, 0.115)])),
        named('shoe', loft('#5d3829', [loop(-0.396, 0.1, 0.19, 0.115), loop(-0.355, 0.102, 0.185, 0.118), loop(-0.3, 0.086, 0.11, 0.1)], 2)),
      ]; },
      armour: () => { const gold = '#ffcf40', flame = '#ff7a1a', crust = '#f3a24b', flour = '#fff4dc'; return [
        ...[-1, 1].flatMap(a => { const pad = `pauldron.${side(a)}.`, fire = `flame.${side(a)}.`, tilt = [0, 0, -a * 0.5], lick = most => u => 0.004 + 0.05 * (1 - u) ** 2 + most * Math.sin(Math.PI * u ** 0.75); return [
          named(pad + 'plate', lo(ball(gold, a * 0.38, 0.43, 0, 0.14, 0.13, 0.155, 0))), named(pad + 'plate', Object.assign(turned(gold, a * 0.38, 0.42, 0, [[0.145, 0], [0.145, 0.1], [0.09, 0.14], [0, 0.14]]), { r: tilt })),
          named(pad + 'rim', cyl(flame, a * 0.38, 0.42, 0, 0.15, 0.175, 0.05, 6, tilt)),
          named(fire + 'stem', lo(cyl(flame, a * 0.19, 0.44, -0.38, 0.1, 0.08, 0.56, 5, [-1.27, 0, -a * 0.47]))),
          named(fire + 'outer', lo(cyl(flame, a * 0.62, 0.9, -0.54, 0.01, 0.14, 0.96, 5, [0.11, 0, -a * 0.74]))), named(fire + 'outer', sweep(flame, [[a * 0.06, 0.34, -0.14], [a * 0.28, 0.34, -0.8], [a * 0.5, 0.9, -0.8], [a * 0.95, 1.25, -0.5]], lick(0.12), 6, 5)),
          named(fire + 'inner', lo(cyl(gold, a * 0.21, 0.67, -0.55, 0.01, 0.085, 0.9, 5, [-0.77, 0, -a * 0.29]))), named(fire + 'inner', sweep(gold, [[a * 0.05, 0.36, -0.14], [a * 0.12, 0.3, -0.7], [a * 0.12, 0.7, -0.95], [a * 0.34, 1, -0.8]], lick(0.085), 6, 5)),
        ]; }),
        named('chestplate.plate', box(gold, 0, 0.33, 0.28, 0.44, 0.3, 0.12)), named('chestplate.loaf', ball(crust, 0, 0.33, 0.33, 0.17, 0.1, 0.09, 0)),
        ...[-1, 0, 1].map(i => named('chestplate.score.' + ['right', 'middle', 'left'][i + 1], sweep(flour, [[i * 0.08 - 0.025, 0.27, 0.401 - 0.015 * i * i], [i * 0.08, 0.33, 0.452 - 0.012 * i * i], [i * 0.08 + 0.025, 0.39, 0.401 - 0.015 * i * i]], u => 0.004 + 0.016 * Math.sin(Math.PI * u), 4, 3))),
      ]; },
    },
    morel: {
      glow: '#35e0a0',
      head: () => { const s = '#d9a177', cap = '#7a35b8', d = '#fffaf0'; return [
        named('skin', ball(s, 0, 0.4, 0, 0.5, 0.46, 0.48, 2)), ...face(s, '#1d5a3c', 0.435, 0.02),
        named('cap.gills', cyl(d, 0, 0.66, 0, 0.8, 0.52, 0.12, 10)), named('cap.dome', lo(ball(cap, 0, 0.74, 0, 0.84, 0.5, 0.84, 2))), named('cap.dome', turned(cap, 0, 0.74, 0, [[0.84, -0.04], [0.84, 0.25], [0.35, 0.5], [0, 0.5]])),
        named('cap.spot.front.left', ball(d, 0.36, 1.02, 0.42, 0.16, 0.1, 0.16, 1)), named('cap.spot.front.right', ball(d, -0.4, 1.04, 0.32, 0.2, 0.12, 0.18, 1)), named('cap.spot.top', ball(d, 0.02, 1.2, 0.08, 0.2, 0.08, 0.18, 1)), named('cap.spot.back.left', ball(d, 0.4, 1.06, -0.32, 0.18, 0.1, 0.18, 1)), named('cap.spot.back.right', ball(d, -0.3, 1.08, -0.42, 0.16, 0.1, 0.16, 1))]; },
      torso: () => [named('tunic', cyl('#4f7d3a', 0, 0.26, 0, 0.2, 0.36, 0.6, 8)), named('belt', cyl('#e6c25c', 0, 0.2, 0, 0.33, 0.34, 0.08, 8)), named('collar', cyl('#8fc05a', 0, 0.55, 0, 0.18, 0.33, 0.16, 7))],
      arm: () => [named('sleeve', cyl('#4f7d3a', 0, -0.12, 0, 0.09, 0.13, 0.26, 6)), named('hand', ball('#c98f68', 0, -0.35, 0, 0.15, 0.16, 0.16, 0))],
      leg: () => [named('trouser', cyl('#5c4632', 0, -0.13, 0, 0.12, 0.12, 0.28, 6)), named('boot', box('#3c5e2c', 0, -0.32, 0.05, 0.22, 0.14, 0.34))],
      armour: () => [named('spike.right', cyl('#55f0b0', -0.36, 0.56, 0, 0.02, 0.2, 0.36, 5, [0, 0, 0.7])), named('spike.left', cyl('#55f0b0', 0.36, 0.56, 0, 0.02, 0.2, 0.36, 5, [0, 0, -0.7])), named('crystal', ball('#b8ffd8', 0, 0.36, 0.26, 0.17, 0.2, 0.12, 0)),
        ...[-1, 1].flatMap(a => { const wing = `wing.${side(a)}.`, green = '#55f0b0', pale = '#b8ffd8', b = 0.5; return [
          named(wing + 'root', ball(pale, a * 0.12, 0.38, -0.25, 0.075, 0.1, 0.12, 0)),
          ...[['upper', 0.95, 1.3, 0.3, 0.05, 0], ['middle', 1.35, 1, 0.26, 0.045, -0.03], ['lower', 1.8, 0.75, 0.2, 0.04, -0.06]].flatMap(([id, c, l, w, t, o]) => {
            const at = d => [a * (0.17 + d * Math.sin(c) * Math.cos(b) + o * Math.sin(b)), 0.44 + d * Math.cos(c), -0.3 - d * Math.sin(c) * Math.sin(b) + o * Math.cos(b)], out = [0, a * b, -a * c];
            return [named(wing + id + '.blade', as('prism', {}, part(prism, green, at(l * 0.36), [w, l * 0.64, t], out))), named(wing + id + '.stem', as('prism', {}, part(prism, green, at(l * 0.36), [w, l * 0.36, t], [0, a * b, Math.PI - a * c]))),
              named(wing + id + '.core', as('prism', {}, part(prism, pale, at(-0.04), [w * 0.5, l * 0.7, t * 2.2], out)))];
          }),
        ]; })],
    },
  };
  const rigs = {}, pieces = ['head', 'torso', 'arm', 'leg', 'armour'], grain = 0.03;
  function fighter(kind, shapes) { // shapes swaps in other meshes on the same joints, for inspection
    const look = looks[kind], L = shapes || rigs[kind] || (rigs[kind] = Object.fromEntries(pieces.map(k => [k, model(look[k](), grain)]))), material = new T.MeshLambertMaterial({ vertexColors: true });
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const add = (shape, x, y, z) => { const m = solid(shape, material); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); body.add(m); return m; };
    return {
      root, body, material, glow: new T.Color(look.glow),
      torso: add(L.torso, 0, 0.36, 0), head: add(L.head, 0, 0.9, 0),
      armL: add(L.arm, 0.33, 0.84, 0), armR: add(L.arm, -0.33, 0.84, 0),
      legL: add(L.leg, 0.15, 0.4, 0), legR: add(L.leg, -0.15, 0.4, 0),
      armour: add(L.armour, 0, 0.36, 0),
    };
  }

  // ---------- props and pickups ----------
  const stave = u => [1.05, 0.93, 1, 0.9, 1.08, 0.96][Math.floor(u * 12) % 6];
  const keg = (body, hoop) => [lo(cyl(body, 0, 0.25, 0, 0.47, 0.39, 0.5, 12)), lo(cyl(body, 0, 0.75, 0, 0.39, 0.47, 0.5, 12)),
    turned(body, 0, 0, 0, [[0.39, 0], [0.497, 0.333], [0.497, 0.667], [0.39, 1]], stave), ...[0.01, 0.99].map(y => hi(cyl(body, 0, y, 0, 0.385, 0.385, 0.02, 12))),
    ...[0.14, 0.37, 0.63, 0.86].map(y => { const r = 0.402 + 0.32 * y * (1 - y); return turned(hoop, 0, y, 0, [[r - 0.02, -0.05], [r + 0.022, -0.04], [r + 0.022, 0.04], [r - 0.02, 0.05]]); }),
    ...[cyl(hoop, 0, 0.14, 0, 0.44, 0.42, 0.09, 12), cyl(hoop, 0, 0.37, 0, 0.485, 0.465, 0.08, 12), cyl(hoop, 0, 0.63, 0, 0.465, 0.485, 0.08, 12), cyl(hoop, 0, 0.86, 0, 0.42, 0.44, 0.09, 12)].map(lo)];
  const crateParts = () => {
    const P = [box('#8a5526', 0, 0.45, 0, 0.8, 0.84, 0.8)], plank = ['#c98d4c', '#bd8042', '#d29a58'], edge = '#94602f';
    for (let i = 0; i < 4; i++) {
      const o = -0.3 + i * 0.2;
      P.push(box(plank[i % 3], o, 0.45, 0, 0.18, 0.8, 0.86), box(plank[(i + 1) % 3], 0, 0.45, o, 0.86, 0.8, 0.18), box(plank[i % 3], o, 0.45, 0, 0.18, 0.87, 0.8));
    }
    for (const a of [-1, 1]) {
      P.push(box(edge, 0, 0.45, a * 0.43, 0.13, 0.96, 0.06, [0, 0, 0.78]), box(edge, a * 0.43, 0.45, 0, 0.06, 0.96, 0.13, [0.78, 0, 0]));
      for (const b of [-1, 1]) P.push(box(edge, 0, 0.45 + a * 0.39, b * 0.41, 0.92, 0.13, 0.12), box(edge, b * 0.41, 0.45 + a * 0.39, 0, 0.12, 0.13, 0.92), box(edge, a * 0.41, 0.45, b * 0.41, 0.13, 0.9, 0.13));
    }
    return P;
  };
  const later = make => { let shape; return () => (shape = shape || make())(); }; // built when first asked for, so the game never builds what only the character sheet shows
  const propGeo = {
    crate: model(crateParts()),
    barrel: model([...keg('#ad7038', '#6d747a'), cyl('#c98d4c', 0, 1.0, 0, 0.34, 0.34, 0.02, 12)], 0.09),
    pin: later(() => model([cyl('#e2c9a6', 0, 0, 0, 0.09, 0.09, 0.7, 10), ...[-1, 1].flatMap(a => { const r = a < 0 ? [Math.PI, 0, 0] : undefined; return [cyl('#d3b48a', 0, a * 0.385, 0, 0.03, 0.036, 0.09, 8, r), cyl('#e2c9a6', 0, a * 0.52, 0, 0.05, 0.03, 0.18, 8, r), cyl('#e2c9a6', 0, a * 0.635, 0, 0.032, 0.05, 0.05, 8, r)]; })])), // Crumb's rolling pin, for the character sheet. The game never drops one
    holding: later(() => model(looks.crumb.holding(), grain)), // and the arm that holds it from below
    bomb: model([...keg('#d8281f', '#f7c62f'), cyl('#b51d18', 0, 1.0, 0, 0.34, 0.34, 0.02, 12), cyl('#f7c62f', 0, 1.08, 0, 0.06, 0.08, 0.16, 6)]),
  };
  const prop = kind => { const m = solid(propGeo[kind]); m.castShadow = m.receiveShadow = true; return m; };
  const gemColors = ['#ff3f6e', '#38b4ff', '#ffd62e'];
  const gemGeo = merge([cyl('#ffffff', 0, 0.34, 0, 0.02, 0.29, 0.38, 6), cyl('#ffffff', 0, 0.02, 0, 0.29, 0.25, 0.26, 6), cyl('#ffffff', 0, -0.3, 0, 0.25, 0.02, 0.38, 6)], 0.28);
  const halo = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.4, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const map = new T.CanvasTexture(c);
    return gemColors.map(color => new T.SpriteMaterial({ map, color, transparent: true, depthWrite: false }));
  })();
  const gem = i => {
    const m = new T.Mesh(gemGeo, new T.MeshLambertMaterial({ vertexColors: true, color: gemColors[i], emissive: gemColors[i], emissiveIntensity: 0.5 }));
    const s = new T.Sprite(halo[i]); s.scale.setScalar(2.1); m.add(s); m.castShadow = true; return m;
  };
  const bunGeo = model([box('#f3e3c0', 0, 0.02, 0, 0.8, 0.03, 0.6, [0, 0.5, 0]), ball('#dd8f38', 0, 0.2, 0, 0.42, 0.21, 0.27, 2), ...[-0.18, 0, 0.18].map(x => box('#ffe0a0', x, 0.375, 0, 0.06, 0.06, 0.26, [0, 0.4, 0]))]);
  const bun = () => { const m = solid(bunGeo); m.castShadow = true; return m; };

  // ---------- Lantern Quay ----------
  const solids = [
    { x0: -8.6, x1: -4.8, z0: -6, z1: -3.2, h: 1.1 },
    { x0: 5.4, x1: 8.4, z0: 1.6, z1: 4.4, h: 0.9 },
  ];
  const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const prism = cached('prism', () => {
    const s = new T.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1);
    return new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  });
  function rod(c, a, b, r) { // thin cylinder between two points
    const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), len = d.length();
    const rot = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.divideScalar(len)));
    A.addScaledVector(d, len / 2);
    return cyl(c, A.x, A.y, A.z, r, r, len + r, 5, [rot.x, rot.y, rot.z]);
  }

  function arena() {
    const P = [], D = [], F = [], glow = [], chimneys = [], shores = []; // solid, shadowless detail, floor, unlit
    const at = (x, y, z, ry, parts) => { const m = new T.Matrix4().makeRotationY(ry).setPosition(x, y, z); parts.forEach(p => { p.pre = m; }); return parts; };

    // paving
    const stone = ['#cfc6b4', '#c3baa8', '#d8d0bf', '#b8af9e', '#c9bfad'];
    F.push(box('#a2957e', 0, -0.62, 0, 24.4, 1.2, 17.4), box('#8b806d', 0, -1.3, 0, 24.7, 0.9, 17.7));
    for (let i = 0; i < 15; i++) for (let k = 0; k < 10; k++)
      F.push(box((i + k) % 2 ? pick(stone) : pick(stone.slice(0, 3)), -10.5 + i * 1.5, -0.05, -7 + k * 1.5, 1.45, 0.1, 1.45, [0, 0, 0]));
    for (let x = -11.7; x < 12; x += 1.32) for (const z of [-8.2, 8.2]) F.push(box(pick(['#b9ae9a', '#aea38f', '#c3b8a3']), x + 0.4, -0.06, z, 1.26, 0.18 + R(0, 0.03), 0.92));
    for (let z = -7.2; z < 7.6; z += 1.32) for (const x of [-11.75, 11.75]) F.push(box(pick(['#b9ae9a', '#aea38f', '#c3b8a3']), x, -0.06, z + 0.4, 0.92, 0.18 + R(0, 0.03), 1.26));
    for (let x = -11.6; x < 12; x += 1.5) for (let r = 0; r < 2; r++) F.push(box(pick(['#9a8f7c', '#8d8371', '#a69a86']), x + r * 0.7, -0.45 - r * 0.46, 8.75, 1.4, 0.4, 0.14));
    for (let z = -8; z < 8.4; z += 1.5) for (let r = 0; r < 2; r++) for (const a of [-1, 1]) F.push(box(pick(['#9a8f7c', '#8d8371', '#a69a86']), a * 12.25, -0.45 - r * 0.46, z + r * 0.7, 0.14, 0.4, 1.4));
    shores.push([0, 0, 24.9, 17.9]);

    // grass tufts and flowers
    const tuft = (x, z, s = 1) => { for (let i = 0; i < 5; i++) { const a = i * 1.26 + R(0, 0.5), l = R(0.28, 0.46) * s, green = pick(['#6ea63a', '#86bd48', '#5b9434']), X = x + Math.cos(a) * 0.04, Z = z + Math.sin(a) * 0.04; D.push(lo(cyl(green, x + Math.cos(a) * 0.08, l / 2, z + Math.sin(a) * 0.08, 0.004, 0.045, l, 3, [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5])), sweep(green, [[X, 0, Z], [X + Math.cos(a) * l * 0.1, l * 0.8, Z + Math.sin(a) * l * 0.1], [X + Math.cos(a) * l * 0.65, l * 0.95, Z + Math.sin(a) * l * 0.65]], u => 0.034 * (1 - u) + 0.002, 3, 2)); } };
    const daisy = (x, z) => { tuft(x, z, 0.7); D.push(cyl('#ffffff', x + 0.1, 0.3, z, 0.1, 0.07, 0.04, 7), ball('#ffcb3a', x + 0.1, 0.33, z, 0.045, 0.035, 0.045, 0)); };
    const clover = (x, z) => { for (let i = 0; i < 5; i++) D.push(cyl('#5aa33c', x + R(-0.2, 0.2), 0.05, z + R(-0.15, 0.15), 0.09, 0.09, 0.03, 6)); };
    for (let i = 0; i < 20; i++) { const x = -11.25 + (Math.random() * 16 | 0) * 1.5, z = R(-7, 7.4); if (!solids.some(s => x > s.x0 - 0.2 && x < s.x1 + 0.2 && z > s.z0 - 0.2 && z < s.z1 + 0.2)) (i % 5 === 0 ? daisy : i % 5 === 1 ? clover : tuft)(x, z); }
    for (let i = 0; i < 9; i++) (i % 4 ? tuft : daisy)(-10.6 + i * 2.6 + R(-0.6, 0.6), 7.7);

    // raised stone platforms
    for (const s of solids) {
      const w = s.x1 - s.x0, d = s.z1 - s.z0, x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, tint = ['#a79c8a', '#998e7d', '#b3a894', '#8f8574'];
      P.push(box('#7d7466', x, s.h / 2 - 0.08, z, w - 0.2, s.h - 0.16, d - 0.2), box('#cdbfa4', x, s.h - 0.1, z, w - 0.5, 0.16, d - 0.5));
      const rows = 3, rh = (s.h - 0.18) / rows;
      const side = (len, put) => { for (let r = 0; r < rows; r++) { let u = -len / 2; while (u < len / 2 - 0.05) { const l = Math.min(R(0.5, 0.95), len / 2 - u); put(u + l / 2, rh * (r + 0.5), l - 0.05, R(0.1, 0.16)); u += l; } } };
      side(w, (u, y, l, t) => { for (const a of [-1, 1]) P.push(box(pick(tint), x + u, y, z + a * (d / 2 - 0.08), l, rh - 0.05, t)); });
      side(d, (u, y, l, t) => { for (const a of [-1, 1]) P.push(box(pick(tint), x + a * (w / 2 - 0.08), y, z + u, t, rh - 0.05, l)); });
      const cap = ['#ddd0b6', '#d2c4a8', '#e6dac2'], nx = Math.round(w / 0.8), nz = Math.round((d - 0.8) / 0.7);
      for (let i = 0; i < nx; i++) for (const a of [-1, 1]) P.push(box(pick(cap), s.x0 + (i + 0.5) * w / nx, s.h - 0.09, z + a * (d / 2 - 0.17), w / nx - 0.04, 0.18, 0.44));
      for (let i = 0; i < nz; i++) for (const a of [-1, 1]) P.push(box(pick(cap), x + a * (w / 2 - 0.17), s.h - 0.09, s.z0 + 0.4 + (i + 0.5) * (d - 0.8) / nz, 0.44, 0.18, (d - 0.8) / nz - 0.04));
      for (let i = 0; i < 6; i++) tuft(s.x0 + R(0, w), s.z1 + 0.14); for (let i = 0; i < 2; i++) { tuft(s.x1 + 0.14, R(s.z0, s.z1)); tuft(s.x0 - 0.14, R(s.z0, s.z1)); }
    }

    // houses: the gable faces local +z
    const house = (x, z, ry, w, h, d, wall, roof, side) => {
      const H = [], L = [], G = [], f = d / 2, rise = w * 0.42, slope = Math.atan2(rise, w / 2), len = Math.hypot(rise, w / 2) + 0.45;
      const dark = '#' + new T.Color(wall).multiplyScalar(0.8).getHexString(), lite = '#' + new T.Color(wall).lerp(new T.Color('#fff'), 0.25).getHexString();
      H.push(box(wall, 0, h / 2, 0, w, h, d), part(prism, wall, [0, h, 0], [w, rise, d]), box('#877e70', 0, -0.5, 0, w + 0.24, 2.1, d + 0.24));
      for (let i = 0; i < w / 0.7 - 0.5; i++) H.push(box(pick(['#9c9282', '#8f8575', '#aaa08f']), -w / 2 + 0.35 + i * 0.7, 0.3, f + 0.12, 0.62, 0.42, 0.12));
      H.push(box(lite, 0, h - 0.05, f + 0.03, w + 0.06, 0.14, 0.1));
      for (let i = 0; i < 8; i++) L.push(box(i % 2 ? dark : lite, R(-w * 0.44, w * 0.44), R(0.9, h - 0.4), f + 0.015, R(0.25, 0.42), 0.14, 0.04));
      for (let i = 0; i < 6; i++) for (const a of [-1, 1]) L.push(box(i % 2 ? dark : lite, a * (w / 2 + 0.015), R(0.9, h - 0.4), R(-d * 0.4, d * 0.4), 0.04, 0.14, R(0.25, 0.42)));
      // overlapping roof tiles
      const rows = 7, cols = Math.round((d + 0.6) / 0.5), base = new T.Color(roof);
      for (const a of [-1, 1]) {
        H.push(box('#6d4a30', a * (w / 4 + 0.13), h + rise / 2 - 0.1, 0, len, 0.12, d + 0.5, [0, 0, -a * slope]));
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const u = (r + 0.5) / rows * len, cx = a * Math.cos(slope) * u, cy = h + rise + 0.1 - Math.sin(slope) * u;
          H.push(box('#' + base.clone().multiplyScalar(R(0.84, 1.16)).getHexString(), cx, cy, -(d + 0.6) / 2 + (c + 0.5) * (d + 0.6) / cols, len / rows + 0.1, 0.1, (d + 0.6) / cols - 0.03, [0, 0, -a * (slope - 0.13)]));
        }
      }
      for (let c = 0; c < cols; c++) H.push(cyl(roof, 0, h + rise + 0.14, -(d + 0.6) / 2 + (c + 0.5) * (d + 0.6) / cols, 0.14, 0.17, (d + 0.6) / cols - 0.02, 6, [Math.PI / 2, 0, 0]));
      // door, step, windows with flower boxes
      H.push(box('#d8c8a6', 0, 0.98, f + 0.05, 1.12, 1.86, 0.1), box('#74431f', 0, 0.94, f + 0.1, 0.86, 1.68, 0.08), box('#a89d8b', 0, 0.02, f + 0.4, 1.4, 0.3, 0.6));
      for (const a of [-0.28, 0, 0.28]) L.push(box('#8c5429', a, 0.94, f + 0.145, 0.22, 1.6, 0.03)); L.push(ball('#f7c62f', 0.3, 0.95, f + 0.19, 0.05, 0.05, 0.05, 0));
      for (const a of [-1, 1]) {
        const wx = a * w * 0.29, wy = h * 0.68;
        H.push(box('#f3e6c8', wx, wy, f + 0.05, 0.86, 1.0, 0.1), box('#8a5a2f', wx, wy - 0.56, f + 0.2, 0.96, 0.22, 0.3));
        L.push(box('#3f6f8c', wx, wy, f + 0.09, 0.66, 0.8, 0.06), box('#9fd0e0', wx - 0.14, wy + 0.16, f + 0.125, 0.2, 0.3, 0.02), box('#f3e6c8', wx, wy, f + 0.13, 0.06, 0.8, 0.03), box('#f3e6c8', wx, wy, f + 0.13, 0.66, 0.06, 0.03));
        for (let i = 0; i < 4; i++) L.push(ball(pick(['#4f8f35', '#69a944']), wx - 0.34 + i * 0.23, wy - 0.42, f + 0.22, 0.16, 0.13, 0.15, 0), ball(pick(['#ff5a6e', '#ffd23f', '#ff8fb8', '#ffffff']), wx - 0.34 + i * 0.23, wy - 0.33, f + 0.32, 0.075, 0.075, 0.075, 0));
      }
      const cx = side * w * 0.26, cy = h + rise * 0.55;
      H.push(box('#a99c88', cx, cy + 0.6, -d * 0.12, 0.56, 1.5, 0.56), box('#8b7f6d', cx, cy + 1.38, -d * 0.12, 0.72, 0.16, 0.72), cyl('#b5573b', cx, cy + 1.56, -d * 0.12, 0.13, 0.16, 0.28, 7));
      H.push(box('#3b332c', side * w * 0.43, 1.85, f + 0.2, 0.07, 0.07, 0.4)); L.push(cyl('#3b332c', side * w * 0.43, 1.74, f + 0.38, 0.03, 0.17, 0.16, 6)); G.push(cyl('#ffdf80', side * w * 0.43, 1.53, f + 0.38, 0.12, 0.09, 0.26, 6));
      P.push(...at(x, 0, z, ry, H)); D.push(...at(x, 0, z, ry, L)); glow.push(...at(x, 0, z, ry, G));
      chimneys.push(new T.Vector3(cx, cy + 1.8, -d * 0.12).applyMatrix4(H[0].pre));
      if (!ry) shores.push([x, z, w + 0.6, d + 0.6]); else shores.push([x, z, d + 0.8, w + 0.8]);
    };
    house(-8.9, -11, 0, 4.4, 3.7, 3.4, '#ecca86', '#d2512f', 1);
    house(-3.9, -11.4, 0, 4, 4.7, 3.4, '#e88f7b', '#3f7893', -1);
    house(0.9, -11, 0, 4.1, 3.4, 3.4, '#b9dacb', '#e2952f', 1);
    house(5.8, -11.5, 0, 4.2, 4.2, 3.4, '#efdcbc', '#c8412f', 1);
    house(-15.4, -7, 0.9, 4, 3.9, 3.4, '#a9c4e0', '#d2512f', -1);
    house(-16.4, -0.6, 1.25, 4.2, 3.4, 3.6, '#efcf90', '#3a7089', 1);

    // market stall
    P.push(box('#9a632f', 1.2, 0.5, -7.7, 2.9, 0.9, 0.9), box('#7c4d24', 1.2, 0.98, -7.6, 3.1, 0.1, 1.2));
    for (let i = 0; i < 7; i++) { P.push(box(i % 2 ? '#fff7e6' : '#e8392f', -0.23 + i * 0.475, 2.3, -7.5, 0.475, 0.09, 1.7, [0.36, 0, 0]), box(i % 2 ? '#fff7e6' : '#e8392f', -0.23 + i * 0.475, 1.86, -6.72, 0.475, 0.3, 0.05)); D.push(box('#b87a3e', -0.1 + i * 0.44, 0.5, -7.24, 0.38, 0.8, 0.04)); }
    for (let i = 0; i < 15; i++) D.push(ball(['#e8402f', '#f79a2b', '#7cba3e'][(i / 5) | 0], -0.05 + (i % 5) * 0.14 + ((i / 5) | 0) * 0.92, 1.13 + (i % 2) * 0.08, -7.4 + R(-0.2, 0.2), 0.13, 0.13, 0.13, 1));
    for (const x of [-0.2, 2.6]) P.push(box('#74461f', x, 1.1, -7.05, 0.1, 2.2, 0.1), box('#74461f', x, 1.35, -8.1, 0.1, 2.7, 0.1));

    // lighthouse on its rock, with resting gulls
    const greys = ['#8f918a', '#a19f94', '#7f827d'];
    for (const [x, y, z, a, b, c] of [[15.8, -0.8, -11.5, 4.2, 2, 3.4], [13, -0.9, -10, 2, 1.4, 1.7], [18.5, -0.7, -9.4, 2.6, 1.6, 2], [14.6, -0.9, -8.6, 1.5, 0.9, 1.2]]) P.push(rock(ball(pick(greys), x, y, z, a, b, c, 1, [0, R(0, 6), 0])));
    for (let i = 0; i < 5; i++) { const c = i % 2 ? '#fff4e2' : '#e0402f'; P.push(lo(cyl(c, 16, 1.8 + i * 1.6, -11.8, 1.46 - i * 0.14, 1.6 - i * 0.14, 1.6, 14)), turned(c, 16, 1, -11.8, [[1.8, 0], [1.3, 2.667], [1.15, 5.333], [0.9, 8]], null, i / 5, (i + 1) / 5)); }
    P.push(cyl('#4a5661', 16, 9.1, -11.8, 1.2, 1.2, 0.2, 12), cyl('#c4412f', 16, 10.8, -11.8, 0.02, 0.95, 0.9, 12)); glow.push(cyl('#ffe98a', 16, 9.8, -11.8, 0.6, 0.6, 1.2, 10));
    for (const [x, y, z] of [[13, 0.5, -9.8], [14.7, 0, -8.4], [18.4, 0.9, -9.2]]) D.push(ball('#ffffff', x, y + 0.2, z, 0.16, 0.15, 0.27, 1), ball('#ffffff', x, y + 0.4, z + 0.2, 0.11, 0.11, 0.11, 1), cyl('#f7a02b', x, y + 0.39, z + 0.35, 0.01, 0.04, 0.14, 4, [1.57, 0, 0]), box('#9aa5ad', x, y + 0.25, z - 0.12, 0.34, 0.08, 0.36));
    shores.push([15.6, -10.8, 7.6, 5.4]);

    // jetty
    for (let i = 0; i < 9; i++) P.push(box(pick(['#b87c46', '#a66c39', '#c58b53']), 12.8 + i * 0.7, -0.2, -3, 0.64, 0.14, 2.2));
    for (let i = 0; i < 3; i++) for (const a of [-1, 1]) P.push(cyl('#6b4424', 13.4 + i * 2.3, -0.4, -3 + a * 1.1, 0.14, 0.16, 1.8, 7), cyl('#e8d9b0', 13.4 + i * 2.3, 0.3, -3 + a * 1.1, 0.17, 0.17, 0.12, 7));

    // bollards joined by rope
    const bollard = (x, z) => P.push(cyl('#3c4148', x, 0.09, z, 0.26, 0.31, 0.18, 10), cyl('#4b5159', x, 0.36, z, 0.18, 0.21, 0.5, 10), cyl('#5b626b', x, 0.62, z, 0.27, 0.23, 0.12, 10), ball('#4b5159', x, 0.68, z, 0.24, 0.1, 0.24, 1));
    const rope = (a, b, sag, c, r, n) => { let p = a; for (let i = 1; i <= n; i++) { const u = i / n, q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u]; D.push(lo(rod(i % 2 ? c : '#' + new T.Color(c).multiplyScalar(0.8).getHexString(), p, q, r))); p = q; }
      const mid = f => a.map((v, k) => v + (b[k] - v) * f - (k === 1 ? sag * 4 / 3 : 0)); // same dip, as one smooth curve
      D.push(sweep(c, [a, mid(1 / 3), mid(2 / 3), b], () => r, r > 0.04 ? 16 : 10, 3, r > 0.04 ? (u, v) => (Math.floor(u * 16 + v * 2) % 2 ? 1.05 : 0.78) : null)); };
    for (let i = 0; i < 7; i++) { bollard(-10.8 + i * 3.6, 8.15); if (i) rope([-14.4 + i * 3.6, 0.46, 8.15], [-10.8 + i * 3.6, 0.46, 8.15], 0.3, '#cfa264', 0.06, 12); }
    for (const z of [-6.6, -0.9, 2, 4.9]) bollard(11.7, z);

    // lantern strings: wires, bulbs and pennants
    const posts = [-11.2, -4, 3.6, 11.2], flag = ['#ff6f5e', '#4cc7ae', '#ffc845', '#ff9d6b'];
    posts.forEach(x => P.push(cyl('#5b3d26', x, 1.9, -7.9, 0.08, 0.12, 3.8, 7), cyl('#4a3120', x, 3.8, -7.9, 0.13, 0.13, 0.12, 7)));
    for (let i = 0; i < 3; i++) {
      const a = [posts[i], 3.7, -7.9], b = [posts[i + 1], 3.7, -7.9]; rope(a, b, 0.75, '#5b4632', 0.02, 14);
      for (let k = 1; k < 14; k++) {
        const u = k / 14, x = a[0] + (b[0] - a[0]) * u, y = 3.7 - Math.sin(u * Math.PI) * 0.75;
        if (k % 2) D.push(part(prism, flag[(k >> 1) % 4], [x, y - 0.02, -7.88], [0.3, -0.34, 0.03])); else glow.push(ball('#ffe9a0', x, y - 0.14, -7.9, 0.12, 0.14, 0.12, 1));
      }
    }

    // trees
    const tree = (x, z, s, y = 0) => P.push(lo(cyl('#80532e', x, y + 0.9 * s, z, 0.17 * s, 0.3 * s, 1.9 * s, 7)), lo(cyl('#80532e', x + 0.3 * s, y + 1.7 * s, z, 0.08 * s, 0.12 * s, 0.9 * s, 6, [0, 0, -0.7])),
      sweep('#80532e', [[x, y - 0.05, z], [x + 0.12 * s, y + 0.6 * s, z], [x - 0.14 * s, y + 1.2 * s, z], [x, y + 2.1 * s, z]], u => s * (0.16 + 0.2 * (1 - u) ** 4), 5, 6), sweep('#80532e', [[x - 0.02, y + 1.2 * s, z], [x + 0.1 * s, y + 1.7 * s, z], [x + 0.6 * s, y + 2.2 * s, z]], u => s * (0.12 - 0.05 * u), 4, 5),
      ...[ball('#6cb03c', x, y + 2.7 * s, z, 1.3 * s, 1.15 * s, 1.25 * s, 2), ball('#82c449', x + 0.45 * s, y + 3.1 * s, z + 0.35 * s, 0.85 * s, 0.75 * s, 0.8 * s, 2), ball('#5b9c34', x - 0.5 * s, y + 2.4 * s, z + 0.35 * s, 0.8 * s, 0.65 * s, 0.75 * s, 2)].map(leaf));
    P.push(box('#8b8070', -11.7, -0.7, -9.9, 1.8, 1.4, 2.8), box('#8b8070', 9.9, -0.7, -9.7, 2.8, 1.4, 2.6)); tree(-11.8, -9.5, 1); tree(9.6, -9.6, 1.05);
    P.push(box('#9a8f7c', -14, -0.8, 5, 3.6, 1.6, 3.8), box('#8a6038', -14, 0.02, 5, 2.9, 0.12, 3.1)); shores.push([-14, 5, 4, 4.2]);
    for (let i = 0; i < 4; i++) for (const a of [-1, 1]) P.push(box(pick(['#b9ae9a', '#aea38f', '#c9beaa']), -15.3 + i * 0.87, 0.1, 5 + a * 1.72, 0.83, 0.34, 0.4), box(pick(['#b9ae9a', '#aea38f', '#c9beaa']), -14 + a * 1.62, 0.1, 3.65 + i * 0.9, 0.4, 0.34, 0.86));
    tree(-14.1, 4.8, 1.15); for (let i = 0; i < 9; i++) tuft(-14 + R(-1.3, 1.3), 5 + R(-1.4, 1.4), 1.3);

    // islands on the horizon
    for (const [x, z, s] of [[24, -26, 1], [29, -27, 0.7], [-31, -27, 0.9]]) D.push(...[ball('#8fa66b', x, -1.2, z, 4 * s, 1.9 * s, 1.5, 1), ball('#7c9660', x + 2.6 * s, -1.2, z, 2.6 * s, 1.2 * s, 1.3, 1), ball('#a9a794', x - 2.6 * s, -1.3, z + 0.3, 2 * s, 0.8 * s, 1.2, 1)].map(rock));

    const g = new T.Group();
    // Roof tiles and bricks sit on larger shapes that already cast the same
    // shadow, so leaving them out keeps the shadow pass cheap.
    const big = p => !(p.g.type || '').startsWith('Box') || Math.max(...p.s) >= 1.3;
    g.add(mesh(P.filter(big), mat, 0.035, true));
    const small = mesh(P.filter(p => !big(p)), mat, 0.035, true); small.castShadow = false; g.add(small);
    const floor = mesh(F, mat, 0.02); floor.castShadow = false; g.add(floor);
    const det = mesh(D, mat, 0.04); det.castShadow = false; g.add(det);
    const basic = new T.MeshBasicMaterial({ vertexColors: true, fog: false });
    const lamps = basic.clone(); g.add(solid(model(glow, 0), lamps));
    const cloud = [];
    for (let i = 0; i < 13; i++) { const x = -60 + i * 10 + R(-3, 3), y = R(-4.5, -1); for (let k = 0; k < 5; k++) cloud.push(ball(k % 2 ? '#ffffff' : '#eef8ff', x + k * 1.7 - 3.4, y + Math.sin(k / 4 * Math.PI) * 1.3, -46 + R(-1, 1), R(1.5, 2.3), R(1.1, 1.8), 1.2, 2)); }
    const clouds = solid(model(cloud, 0.01), basic); g.add(clouds);

    // Sea. It stops at z = -30 on purpose: from this high camera that puts a
    // horizon and a strip of sky inside the frame.
    const sg = new T.PlaneGeometry(130, 62, 65, 31).toNonIndexed().rotateX(-Math.PI / 2).translate(0, 0, 1);
    const sp = sg.attributes.position, sc = new Float32Array(sp.count * 3), c = new T.Color(), shallow = new T.Color('#4fd0d6'), deep = new T.Color('#1c86c4');
    for (let i = 0; i < sp.count; i += 3) {
      const x = sp.getX(i), z = sp.getZ(i), off = Math.max(Math.abs(x) - 14, Math.abs(z + 2) - 11, 0);
      c.copy(shallow).lerp(deep, Math.min(1, off / 13)).multiplyScalar(R(0.93, 1.07));
      for (let k = 0; k < 3; k++) c.toArray(sc, (i + k) * 3);
    }
    sg.setAttribute('color', new T.BufferAttribute(sc, 3));
    // On High and Ultra the water also picks up sky colour at low angles and small moving glints.
    const water = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), seaU = { uTime: { value: 0 }, uDetail: { value: 0 } };
    water.onBeforeCompile = s => {
      Object.assign(s.uniforms, seaU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;').replace('#include <project_vertex>', '#include <project_vertex>\nvSea = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea; uniform float uTime, uDetail;').replace('#include <opaque_fragment>', `
        if (uDetail > 0.) {
          float low = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
          outgoingLight = mix(outgoingLight, vec3(.5, .8, .95), low * .55);
          vec2 p = vSea.xz * vec2(1.1, 2.); p += .7 * sin(p.yx * 1.3 + uTime * vec2(.7, .9));
          float web = 1. - abs(sin(p.x + uTime * .5) + sin(p.y - uTime * .4) + sin((p.x + p.y) * .7 + uTime * .3)) / 3.;
          outgoingLight += vec3(.55, .8, .8) * smoothstep(.93, 1., web) * .2 * (1. - smoothstep(18., 45., length(vViewPosition)));
        }
        #include <opaque_fragment>`);
    };
    const sea = new T.Mesh(sg, water); sea.position.y = -1.15; g.add(sea);

    // foam along every shore, plus glints further out; two sets fade in turn
    const foam = [0, 1].map(n => {
      const L = [];
      const blob = (x, z) => L.push(part(cached('disc', () => new T.CircleGeometry(1, 7).rotateX(-Math.PI / 2)), pick(['#ffffff', '#e4fbff', '#c4f3f5']), [x, 0, z], [1, 1, 1], [0, R(0, 6), 0]));
      for (const [x, z, w, d] of shores) for (let u = 0; u < 2 * (w + d); u += 0.3) {
        const o = Math.random() ** 2 * 0.5 + n * 0.1, v = u + R(-0.15, 0.15);
        if (v < w) blob(x - w / 2 + v, z + d / 2 + o); else if (v < w + d) blob(x + w / 2 + o, z + d / 2 - v + w);
        else if (v < 2 * w + d) blob(x + w / 2 - v + w + d, z - d / 2 - o); else blob(x - w / 2 - o, z - d / 2 + v - 2 * w - d);
        const k = L[L.length - 1].s; k[0] = R(0.05, 0.2); k[2] = R(0.05, 0.16);
      }
      for (let i = 0; i < 90; i++) L.push(box('#d8f6ff', R(-55, 55), 0, R(-29, 14), R(0.4, 1.3), 0.02, 0.06));
      const m = new T.Mesh(merge(L, 0), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })); m.position.y = -0.93; g.add(m); return m;
    });

    // boats, gulls, chimney smoke
    const boat = (hull, cloth, x, z, s, ry) => { const m = mesh([box(hull, 0, 0.1, 0, 3, 0.7, 1.2), box(hull, 1.7, 0.2, 0, 0.9, 0.5, 0.85, [0, 0.78, 0]), box('#f5ead2', 0, 0.48, 0, 3.1, 0.1, 1.3), cyl('#6b4424', 0.2, 2.2, 0, 0.06, 0.08, 3.8, 6), lo(part(prism, cloth, [-0.65, 0.95, 0], [1.6, 2.9, 0.05])), lo(part(prism, '#ffffff', [0.95, 0.95, 0], [1.2, 2.2, 0.05])), sail(cloth, [-0.65, 0.95, 0], [1.6, 2.9, 1], 0.4), sail('#ffffff', [0.95, 0.95, 0], [1.2, 2.2, 1], 0.35)]); m.position.set(x, -1, z); m.scale.setScalar(s); m.rotation.y = ry; g.add(m); return m; };
    const boats = [boat('#2f6f8f', '#fff7e6', 17, 1.6, 1.1, 0.2), boat('#a8483c', '#ffffff', -22, -20, 1.1, 0.3), boat('#6b4424', '#ffe9c0', -29, -13, 0.9, -0.4), boat('#2f6f8f', '#ffffff', 15, -24, 0.9, 0.1)];
    const gullGeo = model([ball('#ffffff', 0, 0, 0, 0.13, 0.12, 0.34, 1), box('#f4f7f9', -0.34, 0.1, 0, 0.6, 0.04, 0.22, [0, 0.2, -0.35]), box('#f4f7f9', 0.34, 0.1, 0, 0.6, 0.04, 0.22, [0, -0.2, 0.35]), box('#8d99a3', -0.68, 0.17, -0.06, 0.2, 0.04, 0.14), box('#8d99a3', 0.68, 0.17, -0.06, 0.2, 0.04, 0.14), cyl('#f7a02b', 0, 0, 0.38, 0.01, 0.04, 0.14, 4, [1.57, 0, 0])], 0);
    const gulls = [0, 1, 2, 3, 4].map(() => { const m = solid(gullGeo); g.add(m); return m; });
    const PUFF = 5, smoke = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false }), chimneys.length * PUFF);
    smoke.frustumCulled = false; g.add(smoke);
    const o = new T.Object3D();
    let tick = 0;
    function detail(on) { seaU.uDetail.value = on ? 1 : 0; lamps.color.setScalar(on ? 2.2 : 1); }
    function update(t) {
      seaU.uTime.value = t;
      if (tick++ % 2 === 0) { for (let i = 0; i < sp.count; i++) sp.setY(i, Math.sin(t * 1.3 + sp.getX(i) * 0.7) * 0.09 + Math.cos(t + sp.getZ(i) * 0.9) * 0.09); sp.needsUpdate = true; }
      foam.forEach((f, i) => { f.material.opacity = 0.5 + 0.35 * Math.sin(t * 1.4 + i * Math.PI); });
      boats.forEach((b, i) => { b.position.y = -1 + Math.sin(t * 1.2 + i * 2) * 0.1; b.rotation.z = Math.sin(t + i) * 0.05; });
      gulls.forEach((b, i) => { const a = t * (0.22 + i * 0.03) + i * 1.4, r = 6 + i * 1.5; b.position.set(8 - i * 5 + Math.cos(a) * r, 4.4 + i * 0.4 + Math.sin(t * 0.9 + i) * 0.4, -16 + Math.sin(a) * r * 0.4); b.rotation.set(0, -a, 0.2); b.scale.y = 1 + Math.sin(t * 7 + i) * 1.2; });
      clouds.position.x = Math.sin(t * 0.02) * 5;
      chimneys.forEach((c, i) => { for (let k = 0; k < PUFF; k++) { const u = (t * 0.22 + k / PUFF + i * 0.37) % 1; o.position.set(c.x + Math.sin(u * 5 + i) * 0.15 + u * 0.5, c.y + u * 2, c.z); o.scale.setScalar(Math.sin(Math.min(1, u * 1.15) * Math.PI) * 0.26 + 0.01); o.updateMatrix(); smoke.setMatrixAt(i * PUFF + k, o.matrix); } });
      smoke.instanceMatrix.needsUpdate = true;
    }
    return { group: g, update, detail };
  }
  const kit = { box, cyl, ball, part, leaf, turned, sweep, loft, mesh, solid, model, prism, hi, lo };
  // For tools/inspector.mjs only: builds a fresh mesh the way the game does, and says where each part went.
  const inspect = { kinds: Object.keys(looks), pieces, parts: (kind, piece) => looks[kind][piece](), build: (parts, tier, trace) => merge(parts, grain, false, tier, trace) };
  return { inspect, kit, setDetail, refresh, fighter, prop, gem, bun, arena, solids, gemColors, mat };
})();
