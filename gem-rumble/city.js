// The crossroads level: streets, buildings, traffic lights and car models.
// Buildings are simple blocks for now. Everything is laid out in street
// coordinates, where one road runs along u and the other along v, and the whole
// set is then turned 45 degrees so both roads cross the screen diagonally.
const City = (() => {
  const T = THREE, { box, cyl, ball, part, leaf, turned, sweep, mesh, solid, model, prism, hi, lo } = Art.kit;
  const ROAD = 4, KERB = 0.15, ROUND = 1.4, S = Math.SQRT1_2;
  const toWorld = (u, v) => [(u + v) * S, (v - u) * S], toStreet = (x, z) => [(x - z) * S, (x + z) * S];
  const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];

  // Pavements are one kerb higher than the road.
  function floor(x, z) {
    const [u, v] = toStreet(x, z), a = Math.abs(u) - ROAD, b = Math.abs(v) - ROAD;
    return a < 0 || b < 0 || (a < ROUND && b < ROUND && Math.hypot(ROUND - a, ROUND - b) > ROUND) ? 0 : KERB;
  }
  const poles = [[-5.1, -5.1], [5.1, 5.1]].map(([u, v]) => toWorld(u, v));
  const solids = poles.map(([x, z]) => ({ x0: x - 0.14, x1: x + 0.14, z0: z - 0.14, z1: z + 0.14, h: 99 }));

  function build() {
    const g = new T.Group(), town = new T.Group(); town.rotation.y = Math.PI / 4; g.add(town);
    const F = [], P = [], D = [], glow = [];
    F.push(box('#5d6068', 0, -0.25, 0, 150, 0.5, 150));

    // pavements, one in each corner of the crossing
    const slab = (su, sv, inset, y, color) => {
      const a = ROAD + inset, r = ROUND - inset, far = 72, b = (u0, u1, v0, v1) => F.push(box(color, su * (u0 + u1) / 2, y / 2, sv * (v0 + v1) / 2, u1 - u0, y, v1 - v0));
      b(a + r, far, a, far); b(a, a + r, a + r, far); F.push(cyl(color, su * (a + r), y / 2, sv * (a + r), r, r, y, 24));
    };
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      slab(su, sv, 0, KERB - 0.012, '#8f8d88'); slab(su, sv, 0.24, KERB, '#bdb8ae');
      for (let i = 0; i < 12; i++) { // joints between paving slabs
        const c = 6 + i * 1.7; F.push(box('#a39e95', su * c, KERB, sv * 15.2, 0.05, 0.012, 21.8), box('#a39e95', su * 15.2, KERB, sv * c, 21.8, 0.012, 0.05));
      }
      for (const [u, v] of [[4.95, 6.6], [6.6, 4.95]]) F.push(box('#e8b63a', su * u, KERB + 0.01, sv * v, u < 5 ? 0.9 : 1.3, 0.03, u < 5 ? 1.3 : 0.9));
    }

    // road paint: crossings, stop lines, centre lines and arrows, on all four arms
    for (let arm = 0; arm < 4; arm++) {
      const m = new T.Matrix4().makeRotationY(arm * Math.PI / 2), add = (c, x, z, w, d, r = 0) => { const p = box(c, x, 0.006, z, w, 0.016, d, [0, r, 0]); p.pre = m; F.push(p); };
      for (let i = 0; i < 7; i++) add('#ece9e0', -3.3 + i * 1.1, 6.6, 0.58, 2.5);
      add('#ece9e0', 2, 8.7, 3.7, 0.35);
      for (const x of [-0.14, 0.14]) add('#e9ae2c', x, 38.6, 0.12, 60);
      for (const x of [-3.75, 3.75]) add('#d9d6cd', x, 38.6, 0.1, 60);
      add('#ece9e0', 2, 12.2, 0.2, 1.9); for (const a of [-1, 1]) add('#ece9e0', 2 + a * 0.3, 11.45, 0.2, 0.95, a * 0.75);
    }
    for (const [u, v] of [[-1.6, 2.4], [14, -2.2], [-2.3, -13]]) F.push(cyl('#474a50', u, 0.006, v, 0.5, 0.5, 0.02, 16), cyl('#6b6e74', u, 0.01, v, 0.4, 0.4, 0.02, 16));

    // buildings
    const brick = ['#b4553d', '#c98a52', '#a8443a', '#d8b26a', '#b96a4a', '#8f4a42'], trim = '#e6d6b8';
    const block = (u, v, w, d, h, color, shop) => { // w along u, d along v
      const su = Math.sign(u), sv = Math.sign(v), near = Math.max(Math.abs(u), Math.abs(v)) < 34;
      P.push(box(color, u, h / 2, v, w, h, d), box(trim, u, h, v, w + 0.36, 0.34, d + 0.36), box('#8b8378', u, h + 0.2, v, w - 0.3, 0.2, d - 0.3), box('#6e675e', u, 0.35, v, w + 0.1, 0.5, d + 0.1));
      if (near) P.push(box('#9ba1a6', u + w * 0.2, h + 0.6, v - d * 0.15, 1.1, 0.7, 0.9));
      // Only the two walls that face a street get windows.
      for (const [len, put] of [[w, (x, y, a, b, t, c, o) => D.push(box(c, u + x, y, v - sv * (d / 2 + o), a, b, t))], [d, (x, y, a, b, t, c, o) => D.push(box(c, u - su * (w / 2 + o), y, v + x, t, b, a))]]) {
        const n = Math.max(1, Math.round(len / 1.9)), step = len / n;
        for (let i = 0; i < n; i++) {
          const x = -len / 2 + step * (i + 0.5);
          put(x, 1.35, step * 0.74, 1.7, 0.1, '#3f5a68', 0.04);
          for (let y = 3.9; y < h - 1; y += 2.2) { put(x, y, 1.02, 1.5, 0.1, trim, 0.03); put(x, y, 0.8, 1.26, 0.1, '#4d7285', 0.06); put(x, y - 0.8, 1.2, 0.14, 0.26, trim, 0.1); }
        }
        put(0, 2.75, len + 0.1, 0.26, 0.2, trim, 0.05);
      }
      if (!shop) return;
      const strips = (len, along) => { const n = Math.round(len / 0.55); for (let i = 0; i < n; i++) { const c = i % 2 ? '#fff4e2' : shop, x = -len / 2 + (i + 0.5) * len / n;
        P.push(along ? box(c, u + x, 2.3, v - sv * (d / 2 + 0.55), len / n, 0.09, 1.25, [sv * -0.42, 0, 0]) : box(c, u - su * (w / 2 + 0.55), 2.3, v + x, 1.25, 0.09, len / n, [0, 0, su * 0.42])); } };
      strips(w * 0.92, true); strips(d * 0.92, false);
    };
    const row = (su, sv, reach, tall) => {
      for (const along of [true, false]) {
        let at = 15.6; const end = along ? reach[0] : reach[1];
        while (at < end) { const w = R(5.4, 7.6), h = R(...tall), c = pick(brick), a = at + w / 2; if (along) block(su * a, sv * 11.9, w, 6.2, h, c, at < 24 && pick(['#3f8f6a', '#d9463a', '#3f7fa8'])); else block(su * 11.9, sv * a, 6.2, w, h, c, at < 24 && pick(['#3f8f6a', '#d9463a', '#3f7fa8'])); at += w + 0.25; }
      }
    };
    block(12, -12, 6.6, 6.6, 4.1, '#c07a4c', '#d9463a'); row(1, -1, [58, 58], [6.6, 10.4]);
    block(-12.6, -12.6, 6.6, 6.6, 7.4, '#b4553d', '#d9463a'); row(-1, -1, [20, 58], [6.4, 9]);
    block(12.6, 12.6, 6.6, 6.6, 7.4, '#b96a4a', '#3f8f6a'); row(1, 1, [58, 20], [6.4, 9]);
    for (const [u, v, w, h, c] of [[27, -28, 9, 21, '#6f9dbb'], [42, -24, 8, 17, '#86aabf'], [24, -44, 8, 18, '#7aa3b8'], [40, -42, 10, 25, '#628fae'], [58, -32, 9, 20, '#7aa3b8'], [32, -60, 9, 22, '#86aabf']]) {
      P.push(box(c, u, h / 2, v, w, h, w)); for (let y = 2; y < h; y += 1.6) D.push(box('#4c7590', u, y, v, w + 0.1, 0.5, w + 0.1)); P.push(box('#dfe6ea', u, h, v, w + 0.3, 0.4, w + 0.3));
    }

    // street trees, lamps, hydrants
    const tree = (u, v, s) => { P.push(sweep('#80532e', [[u, 0.1, v], [u + 0.1, 0.8, v], [u - 0.1, 1.4, v], [u, 2.3 * s, v]], q => s * (0.14 + 0.12 * (1 - q) ** 4), 4, 6), lo(cyl('#80532e', u, 1.1 * s, v, 0.13 * s, 0.22 * s, 2.2 * s, 7)),
      ...[ball('#6cb03c', u, 2.9 * s, v, 1.25 * s, 1.1 * s, 1.2 * s, 2), ball('#82c449', u + 0.4 * s, 3.3 * s, v + 0.3 * s, 0.8 * s, 0.7 * s, 0.8 * s, 2)].map(leaf)); D.push(box('#6a6660', u, KERB + 0.01, v, 1.5, 0.04, 1.5)); };
    for (const [u, v, s] of [[19, -5.6, 0.95], [5.6, -19, 0.95], [31, -5.6, 1], [5.6, -31, 1], [-5.7, -16, 1], [16, 5.7, 1], [-5.7, -29, 1], [29, 5.7, 1]]) tree(u, v, s);
    const lamp = (u, v, du, dv) => { P.push(cyl('#6f767c', u, 2.6, v, 0.06, 0.1, 5, 8), cyl('#5b6268', u, 0.35, v, 0.16, 0.2, 0.5, 8), box('#6f767c', u + du * 0.6, 5.1, v + dv * 0.6, 0.1 + Math.abs(du) * 1.3, 0.1, 0.1 + Math.abs(dv) * 1.3)); glow.push(box('#ffedb0', u + du * 1.1, 5.02, v + dv * 1.1, 0.5, 0.08, 0.5)); };
    lamp(13, -4.7, 0, 1); lamp(4.7, -13, -1, 0); lamp(-4.7, -21, 1, 0); lamp(21, 4.7, 0, -1); lamp(27, -4.7, 0, 1); lamp(4.7, -27, -1, 0);
    for (const [u, v] of [[9, -5], [-5, -10.5], [10.5, 5]]) P.push(turned('#d8392c', u, KERB, v, [[0.2, 0], [0.15, 0.3], [0.22, 0.55], [0.02, 0.75]]), lo(cyl('#d8392c', u, 0.5, v, 0.1, 0.18, 0.7, 8)), box('#b52c22', u, 0.6, v, 0.5, 0.14, 0.14));

    // Traffic lights. The left and right posts warn for one road, the back and front posts for the other.
    const lens = [0, 1].map(() => ['#ff3b2e', '#ffb52e', '#3dff6e'].map(c => ({ on: new T.Color(c), mat: new T.MeshBasicMaterial({ color: c }) })));
    [[5.1, -5.1, 0], [-5.1, -5.1, 1], [5.1, 5.1, 1]].forEach(([u, v, axis]) => {
      P.push(cyl('#6f767c', u, 1.9, v, 0.08, 0.1, 3.6, 8), cyl('#5b6268', u, 0.35, v, 0.18, 0.22, 0.4, 8));
      const head = box('#f0b429', u, 3.9, v, 0.5, 1.45, 0.42, [0, -Math.PI / 4, 0]); P.push(head);
      lens[axis].forEach((l, i) => { const m = new T.Mesh(new T.SphereGeometry(0.16, 14, 10), l.mat); m.position.set(u - 0.15, 4.34 - i * 0.44, v + 0.15); town.add(m); });
    });

    town.add(mesh(P, undefined, 0.03, true));
    const flat = mesh(F, undefined, 0.015); flat.castShadow = false; town.add(flat);
    const small = mesh(D, undefined, 0.03); small.castShadow = false; town.add(small);
    const lit = new T.MeshBasicMaterial({ vertexColors: true, fog: false }), lamps = lit.clone(); town.add(solid(model(glow, 0), lamps));
    const cloud = []; for (let i = 0; i < 11; i++) { const x = -60 + i * 12 + R(-3, 3), y = R(13, 19); for (let k = 0; k < 5; k++) cloud.push(ball(k % 2 ? '#ffffff' : '#eef8ff', x + k * 2 - 4, y + Math.sin(k / 4 * Math.PI) * 1.6, -80, R(1.8, 2.8), R(1.4, 2.2), 1.2, 2)); }
    const clouds = solid(model(cloud, 0.01), lit); g.add(clouds);

    let bright = 1;
    const lights = state => lens.forEach((set, axis) => set.forEach((l, i) => l.mat.color.copy(l.on).multiplyScalar(state[axis] === i ? bright : 0.16)));
    lights([0, 0]);
    return { group: g, lights, detail(on) { bright = on ? 2 : 1; lamps.color.setScalar(on ? 1.9 : 1); }, update(t) { clouds.position.x = Math.sin(t * 0.02) * 5; } };
  }

  // ---------- cars: all face +z, wheels on the ground ----------
  // A side outline with Bezier corners, stretched to the car's width.
  const hull = (color, width, pts, bevel = 0.08) => {
    const make = seg => {
      const s = new T.Shape(), n = pts.length, mid = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      pts.forEach((p, i) => { const a = mid(p, pts[(i + n - 1) % n], 0.22), b = mid(p, pts[(i + 1) % n], 0.22); if (i) s.lineTo(...a); else s.moveTo(...a); s.quadraticCurveTo(...p, ...b); });
      s.closePath();
      return new T.ExtrudeGeometry(s, { depth: width - bevel * 2, curveSegments: seg, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: Math.max(1, seg >> 1) }).translate(0, 0, bevel - width / 2);
    };
    const p = part(make(1), color, [0, 0, 0], [1, 1, 1], [0, -Math.PI / 2, 0]); p.fine = t => { const g = make(1 + t * 2); g.flat = true; return g; }; p.even = true; return p;
  };
  const wheels = (w, front, back, r = 0.36) => [front, back].flatMap(z => [-1, 1].flatMap(a => [cyl('#2b2d33', a * (w / 2 - 0.1), r, z, r, r, 0.26, 14, [0, 0, Math.PI / 2]), cyl('#c9ced3', a * (w / 2 - 0.09), r, z, r * 0.52, r * 0.52, 0.28, 10, [0, 0, Math.PI / 2])]));
  const lampsOn = (w, front, back, y) => [-1, 1].flatMap(a => [box('#fff6cf', a * (w / 2 - 0.32), y, front, 0.34, 0.2, 0.08), box('#c8281e', a * (w / 2 - 0.28), y + 0.04, back, 0.3, 0.2, 0.08)]);
  const plate = (w, front, back) => [box('#d5d9dc', 0, 0.36, front, w * 0.92, 0.18, 0.14), box('#d5d9dc', 0, 0.36, back, w * 0.92, 0.18, 0.14)];
  const GLASS = '#33505f';
  const saloon = (c, L, w, hood, extra = []) => { const f = L / 2, b = -L / 2; return [
    hull(c, w, [[b, 0.3], [b, 0.86], [b + 0.5, 0.95], [hood, 0.93], [f - 0.1, 0.8], [f, 0.3]]),
    hull(GLASS, w - 0.24, [[b + 0.5, 0.85], [b + 0.85, 1.4], [hood - 0.65, 1.4], [hood + 0.1, 0.85]]), hull(c, w - 0.2, [[b + 0.75, 1.34], [b + 0.95, 1.48], [hood - 0.75, 1.48], [hood - 0.55, 1.34]], 0.05),
    box(c, 0, 1.1, (b + hood) / 2, w - 0.2, 0.66, 0.12), ...wheels(w, f - 0.72, b + 0.72), ...lampsOn(w, f, b, 0.64), ...plate(w, f, b), ...extra]; };
  const van = (c, L, w, H, bus) => { const f = L / 2, b = -L / 2, out = [
    hull(c, w, bus ? [[b, 0.35], [b, H], [f - 0.12, H], [f, 1.2], [f, 0.35]] : [[b, 0.35], [b, H], [f - 1.25, H], [f - 0.6, 1.15], [f, 0.98], [f, 0.35]]), ...wheels(w, f - (bus ? 1.4 : 0.8), b + (bus ? 1.6 : 0.85), 0.42), ...lampsOn(w, f + 0.01, b, 0.7), ...plate(w, f, b)];
    if (bus) { out.push(box(GLASS, 0, H - 0.95, f - 0.02, w - 0.3, 1.15, 0.12), box('#ffe58a', 0, H - 0.2, f - 0.08, 1.3, 0.24, 0.12), box('#eef3f0', 0, H + 0.08, -0.6, 1.3, 0.22, 2)); const n = 5; for (let i = 0; i < n; i++) out.push(box(GLASS, 0, H - 0.85, b + 0.9 + i * (L - 1.6) / n + 0.3, w + 0.03, 0.85, (L - 1.6) / n - 0.16)); }
    else out.push(box(GLASS, 0, 1.52, f - 0.98, w - 0.3, 0.72, 0.1, [-0.66, 0, 0]), box(GLASS, 0, 1.5, f - 1.62, w + 0.03, 0.55, 0.62));
    return out; };
  const checks = [-1, 1].flatMap(a => Array.from({ length: 7 }, (_, i) => box(i % 2 ? '#fff4d6' : '#26282c', a * 0.955, 0.7, -1.2 + i * 0.3, 0.02, 0.15, 0.3)));
  const CARS = {
    taxi: { len: 4.2, wide: 1.9, high: 1.45, power: 1, parts: saloon('#f7b91c', 4.2, 1.9, 0.75, [box('#fff4d6', 0, 1.6, -0.45, 0.7, 0.24, 0.26), ...checks]) },
    hatch: { len: 3.6, wide: 1.8, high: 1.45, power: 0.9, parts: saloon('#d6322c', 3.6, 1.8, 0.7) },
    van: { len: 4.5, wide: 2, high: 2.1, power: 1.15, parts: van('#2f7fc4', 4.5, 2, 2.1) },
    bus: { len: 7.4, wide: 2.3, high: 2.8, power: 1.35, parts: van('#4fb35a', 7.4, 2.3, 2.8, true) },
  };
  for (const k in CARS) CARS[k].shape = model(CARS[k].parts, 0.012);
  const car = kind => { const m = solid(CARS[kind].shape); m.castShadow = m.receiveShadow = true; return m; };

  return { build, floor, solids, car, CARS, toWorld, ROAD };
})();
