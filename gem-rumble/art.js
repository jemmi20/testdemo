// Low-poly models. Each model is a list of coloured primitives merged into one
// mesh, so the whole harbour costs a single draw call.
const Art = (() => {
  const T = THREE, geo = {}, m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  const cached = (k, f) => geo[k] || (geo[k] = f());
  const part = (g, color, p, s, r) => ({ g, color, p, s, r: r || [0, 0, 0] });
  const box = (c, x, y, z, w, h, d, r) => part(cached('b', () => new T.BoxGeometry(1, 1, 1)), c, [x, y, z], [w, h, d], r);
  const cyl = (c, x, y, z, rt, rb, h, n = 8, r) => part(cached(`c${(rt / rb).toFixed(2)},${n}`, () => new T.CylinderGeometry(rt / rb, 1, 1, n)), c, [x, y, z], [rb, h, rb], r);
  const ball = (c, x, y, z, w, h, d, det = 1, r) => part(cached('i' + det, () => new T.IcosahedronGeometry(1, det)), c, [x, y, z], [w, h, d], r);
  const mat = new T.MeshLambertMaterial({ vertexColors: true });

  function merge(parts, jitter = 0.05, ao = false) { // ao darkens walls towards the ground
    const pos = [], col = [], c = new T.Color(), v = new T.Vector3();
    for (const p of parts) {
      const g = p.g.index ? p.g.toNonIndexed() : p.g, a = g.attributes.position;
      m4.compose(new T.Vector3(...p.p), q.setFromEuler(e.set(...p.r)), new T.Vector3(...p.s));
      if (p.pre) m4.premultiply(p.pre);
      c.set(p.color);
      let k = 1;
      for (let i = 0; i < a.count; i++) {
        if (i % 3 === 0) k = 1 + (Math.random() - 0.5) * 2 * jitter;
        v.fromBufferAttribute(a, i).applyMatrix4(m4);
        const q = ao ? k * (0.72 + 0.28 * Math.min(1, Math.max(0, v.y) / 1.3)) : k;
        pos.push(v.x, v.y, v.z); col.push(c.r * q, c.g * q, c.b * q);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }
  function mesh(parts, material = mat, jitter, ao) {
    const m = new T.Mesh(merge(parts, jitter, ao), material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  // ---------- fighters ----------
  const face = (skin, iris) => [
    box('#ffffff', -0.17, 0.42, 0.485, 0.15, 0.2, 0.04), box('#ffffff', 0.17, 0.42, 0.485, 0.15, 0.2, 0.04),
    box(iris, -0.155, 0.41, 0.51, 0.09, 0.15, 0.03), box(iris, 0.155, 0.41, 0.51, 0.09, 0.15, 0.03),
    box('#7a2b2b', 0, 0.21, 0.495, 0.15, 0.05, 0.03),
    ball(skin, 0, 0.31, 0.52, 0.055, 0.05, 0.05, 0),
  ];
  const looks = {
    crumb: {
      glow: '#ff8a1e',
      head: () => { const s = '#f3bf94', h = '#8a4a22', w = '#fffaf0'; return [
        ball(s, 0, 0.4, 0, 0.52, 0.48, 0.5, 2), ...face(s, '#3b2314'),
        ball(h, 0, 0.5, -0.1, 0.54, 0.44, 0.46), box(h, -0.17, 0.57, 0.5, 0.18, 0.045, 0.05, [0, 0, -0.2]), box(h, 0.17, 0.57, 0.5, 0.18, 0.045, 0.05, [0, 0, 0.2]),
        cyl(w, 0, 0.8, 0, 0.42, 0.4, 0.24, 10), ball(w, 0, 1.06, 0, 0.5, 0.26, 0.5, 2), ball(w, 0.26, 1.13, 0.12, 0.27, 0.22, 0.27), ball(w, -0.27, 1.14, -0.02, 0.27, 0.22, 0.27)]; },
      torso: () => [cyl('#2f8f9d', 0, 0.28, 0, 0.24, 0.31, 0.56, 8), box('#fff4dc', 0, 0.24, 0.24, 0.38, 0.46, 0.12), box('#d9583b', 0, 0.55, 0.05, 0.44, 0.12, 0.42), box('#e8b45a', 0, 0.2, 0.31, 0.2, 0.13, 0.04)],
      arm: () => [cyl('#2f8f9d', 0, -0.12, 0, 0.1, 0.12, 0.26, 6), ball('#f3a24b', 0, -0.36, 0, 0.17, 0.18, 0.18, 0)],
      leg: () => [cyl('#3a4a63', 0, -0.13, 0, 0.13, 0.12, 0.28, 6), box('#6b3f24', 0, -0.32, 0.05, 0.23, 0.14, 0.34)],
      armour: () => [ball('#ffcf40', -0.36, 0.5, 0, 0.2, 0.17, 0.22, 0), ball('#ffcf40', 0.36, 0.5, 0, 0.2, 0.17, 0.22, 0), box('#ffcf40', 0, 0.33, 0.28, 0.44, 0.3, 0.12),
        cyl('#ff7a1a', -0.2, 0.62, -0.34, 0.01, 0.12, 0.6, 5, [-0.6, 0, 0.35]), cyl('#ff7a1a', 0.2, 0.62, -0.34, 0.01, 0.12, 0.6, 5, [-0.6, 0, -0.35])],
    },
    morel: {
      glow: '#35e0a0',
      head: () => { const s = '#d9a177', cap = '#7a35b8', d = '#fffaf0'; return [
        ball(s, 0, 0.4, 0, 0.5, 0.46, 0.48, 2), ...face(s, '#1d5a3c'),
        cyl(d, 0, 0.66, 0, 0.8, 0.52, 0.12, 10), ball(cap, 0, 0.74, 0, 0.84, 0.5, 0.84, 2),
        ball(d, 0.36, 1.02, 0.42, 0.16, 0.1, 0.16, 1), ball(d, -0.4, 1.04, 0.32, 0.2, 0.12, 0.18, 1), ball(d, 0.02, 1.2, 0.08, 0.2, 0.08, 0.18, 1), ball(d, 0.4, 1.06, -0.32, 0.18, 0.1, 0.18, 1), ball(d, -0.3, 1.08, -0.42, 0.16, 0.1, 0.16, 1)]; },
      torso: () => [cyl('#4f7d3a', 0, 0.26, 0, 0.2, 0.36, 0.6, 8), cyl('#e6c25c', 0, 0.2, 0, 0.33, 0.34, 0.08, 8), cyl('#8fc05a', 0, 0.55, 0, 0.18, 0.33, 0.16, 7)],
      arm: () => [cyl('#4f7d3a', 0, -0.12, 0, 0.09, 0.13, 0.26, 6), ball('#c98f68', 0, -0.35, 0, 0.15, 0.16, 0.16, 0)],
      leg: () => [cyl('#5c4632', 0, -0.13, 0, 0.12, 0.12, 0.28, 6), box('#3c5e2c', 0, -0.32, 0.05, 0.22, 0.14, 0.34)],
      armour: () => [cyl('#55f0b0', -0.36, 0.56, 0, 0.02, 0.2, 0.36, 5, [0, 0, 0.7]), cyl('#55f0b0', 0.36, 0.56, 0, 0.02, 0.2, 0.36, 5, [0, 0, -0.7]), ball('#b8ffd8', 0, 0.36, 0.26, 0.17, 0.2, 0.12, 0),
        box('#55f0b0', -0.42, 0.45, -0.32, 0.5, 0.7, 0.05, [0, 0.4, 0.5]), box('#55f0b0', 0.42, 0.45, -0.32, 0.5, 0.7, 0.05, [0, -0.4, -0.5])],
    },
  };
  function fighter(kind) {
    const L = looks[kind], material = new T.MeshLambertMaterial({ vertexColors: true });
    const root = new T.Group(), body = new T.Group(); root.add(body);
    const add = (parts, x, y, z) => { const m = mesh(parts, material, 0.03); m.position.set(x, y, z); body.add(m); return m; };
    return {
      root, body, material, glow: new T.Color(L.glow),
      torso: add(L.torso(), 0, 0.36, 0), head: add(L.head(), 0, 0.9, 0),
      armL: add(L.arm(), 0.33, 0.84, 0), armR: add(L.arm(), -0.33, 0.84, 0),
      legL: add(L.leg(), 0.15, 0.4, 0), legR: add(L.leg(), -0.15, 0.4, 0),
      armour: add(L.armour(), 0, 0.36, 0),
    };
  }

  // ---------- props and pickups ----------
  const keg = (body, hoop) => [cyl(body, 0, 0.25, 0, 0.47, 0.39, 0.5, 12), cyl(body, 0, 0.75, 0, 0.39, 0.47, 0.5, 12),
    cyl(hoop, 0, 0.14, 0, 0.44, 0.42, 0.09, 12), cyl(hoop, 0, 0.37, 0, 0.485, 0.465, 0.08, 12), cyl(hoop, 0, 0.63, 0, 0.465, 0.485, 0.08, 12), cyl(hoop, 0, 0.86, 0, 0.42, 0.44, 0.09, 12)];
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
  const propGeo = {
    crate: merge(crateParts()),
    barrel: merge([...keg('#ad7038', '#6d747a'), cyl('#c98d4c', 0, 1.0, 0, 0.34, 0.34, 0.02, 12)], 0.09),
    bomb: merge([...keg('#d8281f', '#f7c62f'), cyl('#b51d18', 0, 1.0, 0, 0.34, 0.34, 0.02, 12), cyl('#f7c62f', 0, 1.08, 0, 0.06, 0.08, 0.16, 6)]),
  };
  const prop = kind => { const m = new T.Mesh(propGeo[kind], mat); m.castShadow = m.receiveShadow = true; return m; };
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
  const bunGeo = merge([box('#f3e3c0', 0, 0.02, 0, 0.8, 0.03, 0.6, [0, 0.5, 0]), ball('#dd8f38', 0, 0.2, 0, 0.42, 0.21, 0.27, 2), ...[-0.18, 0, 0.18].map(x => box('#ffe0a0', x, 0.375, 0, 0.06, 0.06, 0.26, [0, 0.4, 0]))]);
  const bun = () => { const m = new T.Mesh(bunGeo, mat); m.castShadow = true; return m; };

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
    const tuft = (x, z, s = 1) => { for (let i = 0; i < 5; i++) { const a = i * 1.26 + R(0, 0.5), l = R(0.28, 0.46) * s; D.push(cyl(pick(['#6ea63a', '#86bd48', '#5b9434']), x + Math.cos(a) * 0.08, l / 2, z + Math.sin(a) * 0.08, 0.004, 0.045, l, 3, [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5])); } };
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
    const rock = ['#8f918a', '#a19f94', '#7f827d'];
    for (const [x, y, z, a, b, c] of [[15.8, -0.8, -11.5, 4.2, 2, 3.4], [13, -0.9, -10, 2, 1.4, 1.7], [18.5, -0.7, -9.4, 2.6, 1.6, 2], [14.6, -0.9, -8.6, 1.5, 0.9, 1.2]]) P.push(ball(pick(rock), x, y, z, a, b, c, 1, [0, R(0, 6), 0]));
    for (let i = 0; i < 5; i++) P.push(cyl(i % 2 ? '#fff4e2' : '#e0402f', 16, 1.8 + i * 1.6, -11.8, 1.46 - i * 0.14, 1.6 - i * 0.14, 1.6, 14));
    P.push(cyl('#4a5661', 16, 9.1, -11.8, 1.2, 1.2, 0.2, 12), cyl('#c4412f', 16, 10.8, -11.8, 0.02, 0.95, 0.9, 12)); glow.push(cyl('#ffe98a', 16, 9.8, -11.8, 0.6, 0.6, 1.2, 10));
    for (const [x, y, z] of [[13, 0.5, -9.8], [14.7, 0, -8.4], [18.4, 0.9, -9.2]]) D.push(ball('#ffffff', x, y + 0.2, z, 0.16, 0.15, 0.27, 1), ball('#ffffff', x, y + 0.4, z + 0.2, 0.11, 0.11, 0.11, 1), cyl('#f7a02b', x, y + 0.39, z + 0.35, 0.01, 0.04, 0.14, 4, [1.57, 0, 0]), box('#9aa5ad', x, y + 0.25, z - 0.12, 0.34, 0.08, 0.36));
    shores.push([15.6, -10.8, 7.6, 5.4]);

    // jetty
    for (let i = 0; i < 9; i++) P.push(box(pick(['#b87c46', '#a66c39', '#c58b53']), 12.8 + i * 0.7, -0.2, -3, 0.64, 0.14, 2.2));
    for (let i = 0; i < 3; i++) for (const a of [-1, 1]) P.push(cyl('#6b4424', 13.4 + i * 2.3, -0.4, -3 + a * 1.1, 0.14, 0.16, 1.8, 7), cyl('#e8d9b0', 13.4 + i * 2.3, 0.3, -3 + a * 1.1, 0.17, 0.17, 0.12, 7));

    // bollards joined by rope
    const bollard = (x, z) => P.push(cyl('#3c4148', x, 0.09, z, 0.26, 0.31, 0.18, 10), cyl('#4b5159', x, 0.36, z, 0.18, 0.21, 0.5, 10), cyl('#5b626b', x, 0.62, z, 0.27, 0.23, 0.12, 10), ball('#4b5159', x, 0.68, z, 0.24, 0.1, 0.24, 1));
    const rope = (a, b, sag, c, r, n) => { let p = a; for (let i = 1; i <= n; i++) { const u = i / n, q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (b[2] - a[2]) * u]; D.push(rod(i % 2 ? c : '#' + new T.Color(c).multiplyScalar(0.8).getHexString(), p, q, r)); p = q; } };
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
    const tree = (x, z, s, y = 0) => P.push(cyl('#80532e', x, y + 0.9 * s, z, 0.17 * s, 0.3 * s, 1.9 * s, 7), cyl('#80532e', x + 0.3 * s, y + 1.7 * s, z, 0.08 * s, 0.12 * s, 0.9 * s, 6, [0, 0, -0.7]),
      ball('#6cb03c', x, y + 2.7 * s, z, 1.3 * s, 1.15 * s, 1.25 * s, 2), ball('#82c449', x + 0.45 * s, y + 3.1 * s, z + 0.35 * s, 0.85 * s, 0.75 * s, 0.8 * s, 2), ball('#5b9c34', x - 0.5 * s, y + 2.4 * s, z + 0.35 * s, 0.8 * s, 0.65 * s, 0.75 * s, 2));
    P.push(box('#8b8070', -11.7, -0.7, -9.9, 1.8, 1.4, 2.8), box('#8b8070', 9.9, -0.7, -9.7, 2.8, 1.4, 2.6)); tree(-11.8, -9.5, 1); tree(9.6, -9.6, 1.05);
    P.push(box('#9a8f7c', -14, -0.8, 5, 3.6, 1.6, 3.8), box('#8a6038', -14, 0.02, 5, 2.9, 0.12, 3.1)); shores.push([-14, 5, 4, 4.2]);
    for (let i = 0; i < 4; i++) for (const a of [-1, 1]) P.push(box(pick(['#b9ae9a', '#aea38f', '#c9beaa']), -15.3 + i * 0.87, 0.1, 5 + a * 1.72, 0.83, 0.34, 0.4), box(pick(['#b9ae9a', '#aea38f', '#c9beaa']), -14 + a * 1.62, 0.1, 3.65 + i * 0.9, 0.4, 0.34, 0.86));
    tree(-14.1, 4.8, 1.15); for (let i = 0; i < 9; i++) tuft(-14 + R(-1.3, 1.3), 5 + R(-1.4, 1.4), 1.3);

    // islands on the horizon
    for (const [x, z, s] of [[24, -26, 1], [29, -27, 0.7], [-31, -27, 0.9]]) D.push(ball('#8fa66b', x, -1.2, z, 4 * s, 1.9 * s, 1.5, 1), ball('#7c9660', x + 2.6 * s, -1.2, z, 2.6 * s, 1.2 * s, 1.3, 1), ball('#a9a794', x - 2.6 * s, -1.3, z + 0.3, 2 * s, 0.8 * s, 1.2, 1));

    const g = new T.Group();
    // Roof tiles and bricks sit on larger shapes that already cast the same
    // shadow, so leaving them out keeps the shadow pass cheap.
    const big = p => !p.g.type.startsWith('Box') || Math.max(...p.s) >= 1.3;
    g.add(mesh(P.filter(big), mat, 0.035, true));
    const small = mesh(P.filter(p => !big(p)), mat, 0.035, true); small.castShadow = false; g.add(small);
    const floor = mesh(F, mat, 0.02); floor.castShadow = false; g.add(floor);
    const det = mesh(D, mat, 0.04); det.castShadow = false; g.add(det);
    const basic = new T.MeshBasicMaterial({ vertexColors: true, fog: false });
    g.add(new T.Mesh(merge(glow, 0), basic));
    const cloud = [];
    for (let i = 0; i < 13; i++) { const x = -60 + i * 10 + R(-3, 3), y = R(-4.5, -1); for (let k = 0; k < 5; k++) cloud.push(ball(k % 2 ? '#ffffff' : '#eef8ff', x + k * 1.7 - 3.4, y + Math.sin(k / 4 * Math.PI) * 1.3, -46 + R(-1, 1), R(1.5, 2.3), R(1.1, 1.8), 1.2, 2)); }
    const clouds = new T.Mesh(merge(cloud, 0.01), basic); g.add(clouds);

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
    const sea = new T.Mesh(sg, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })); sea.position.y = -1.15; g.add(sea);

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
    const boat = (hull, sail, x, z, s, ry) => { const m = mesh([box(hull, 0, 0.1, 0, 3, 0.7, 1.2), box(hull, 1.7, 0.2, 0, 0.9, 0.5, 0.85, [0, 0.78, 0]), box('#f5ead2', 0, 0.48, 0, 3.1, 0.1, 1.3), cyl('#6b4424', 0.2, 2.2, 0, 0.06, 0.08, 3.8, 6), part(prism, sail, [-0.65, 0.95, 0], [1.6, 2.9, 0.05]), part(prism, '#ffffff', [0.95, 0.95, 0], [1.2, 2.2, 0.05])]); m.position.set(x, -1, z); m.scale.setScalar(s); m.rotation.y = ry; g.add(m); return m; };
    const boats = [boat('#2f6f8f', '#fff7e6', 17, 1.6, 1.1, 0.2), boat('#a8483c', '#ffffff', -22, -20, 1.1, 0.3), boat('#6b4424', '#ffe9c0', -29, -13, 0.9, -0.4), boat('#2f6f8f', '#ffffff', 15, -24, 0.9, 0.1)];
    const gullGeo = merge([ball('#ffffff', 0, 0, 0, 0.13, 0.12, 0.34, 1), box('#f4f7f9', -0.34, 0.1, 0, 0.6, 0.04, 0.22, [0, 0.2, -0.35]), box('#f4f7f9', 0.34, 0.1, 0, 0.6, 0.04, 0.22, [0, -0.2, 0.35]), box('#8d99a3', -0.68, 0.17, -0.06, 0.2, 0.04, 0.14), box('#8d99a3', 0.68, 0.17, -0.06, 0.2, 0.04, 0.14), cyl('#f7a02b', 0, 0, 0.38, 0.01, 0.04, 0.14, 4, [1.57, 0, 0])], 0);
    const gulls = [0, 1, 2, 3, 4].map(() => { const m = new T.Mesh(gullGeo, mat); g.add(m); return m; });
    const PUFF = 5, smoke = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false }), chimneys.length * PUFF);
    smoke.frustumCulled = false; g.add(smoke);
    const o = new T.Object3D();
    let tick = 0;
    function update(t) {
      if (tick++ % 2 === 0) { for (let i = 0; i < sp.count; i++) sp.setY(i, Math.sin(t * 1.3 + sp.getX(i) * 0.7) * 0.09 + Math.cos(t + sp.getZ(i) * 0.9) * 0.09); sp.needsUpdate = true; }
      foam.forEach((f, i) => { f.material.opacity = 0.5 + 0.35 * Math.sin(t * 1.4 + i * Math.PI); });
      boats.forEach((b, i) => { b.position.y = -1 + Math.sin(t * 1.2 + i * 2) * 0.1; b.rotation.z = Math.sin(t + i) * 0.05; });
      gulls.forEach((b, i) => { const a = t * (0.22 + i * 0.03) + i * 1.4, r = 6 + i * 1.5; b.position.set(8 - i * 5 + Math.cos(a) * r, 4.4 + i * 0.4 + Math.sin(t * 0.9 + i) * 0.4, -16 + Math.sin(a) * r * 0.4); b.rotation.set(0, -a, 0.2); b.scale.y = 1 + Math.sin(t * 7 + i) * 1.2; });
      clouds.position.x = Math.sin(t * 0.02) * 5;
      chimneys.forEach((c, i) => { for (let k = 0; k < PUFF; k++) { const u = (t * 0.22 + k / PUFF + i * 0.37) % 1; o.position.set(c.x + Math.sin(u * 5 + i) * 0.15 + u * 0.5, c.y + u * 2, c.z); o.scale.setScalar(Math.sin(Math.min(1, u * 1.15) * Math.PI) * 0.26 + 0.01); o.updateMatrix(); smoke.setMatrixAt(i * PUFF + k, o.matrix); } });
      smoke.instanceMatrix.needsUpdate = true;
    }
    return { group: g, update };
  }
  return { fighter, prop, gem, bun, arena, solids, gemColors, mat };
})();
