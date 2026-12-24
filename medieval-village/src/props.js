// Small objects: furniture, containers, food, tools and signs. Every generator
// returns a list of parts standing on y = 0, facing +z.
Village.Colors = (() => {
  const w = Village.Geo.wood;
  return {
    beam: w('#8a5a33', 0.22, 8), beamDark: w('#6f4527', 0.22, 8), plank: w('#b07a45', 0.24, 9), plankLight: w('#c8935a', 0.24, 9), plankDark: w('#94602f', 0.24, 9), door: w('#8d5a30', 0.26, 10),
    barrel: w('#a56f3f', 0.26, 9), iron: '#4b5058', ironLight: '#8d96a0', steel: '#b9cbd8', stone: ['#9a9ba0', '#8b8d94', '#a8a7a6', '#7f828b', '#b0aca4'], cobble: ['#aba49a', '#b9b0a2', '#9b979a', '#c4b7a2', '#a3a1a5', '#b5a392'],
    plaster: '#f0e4c8', plasterWarm: '#eec978', mortar: '#8d857a', glass: w('#35424f', -1), glassLight: w('#5b7285', -1), straw: w('#cf9c45', 0.32, 16), strawLight: w('#dcae58', 0.32, 16), soil: '#7a5030', soilDark: '#65401f',
    leaf: '#5fae35', leafDark: '#3f8a2c', bread: '#d98f3f', breadDark: '#b96f28', flour: '#f7f2e6', sack: '#d9bd8b', rope: '#c9a468', lamp: '#ffe08a', petals: ['#f58fb8', '#ffffff', '#ffd84a', '#f26d7f'],
  };
})();
Village.Props = (() => {
  const G = Village.Geo, C = Village.Colors, { box, beam, cyl, ball, lump, turned, sweep, plate, poly, place, pick, range, bow } = G;

  function barrel({ r = 0.32, h = 0.78, color = C.barrel, lid = true } = {}) {
    const P = [], bulge = q => r * (0.84 + 0.64 * q * (1 - q));
    P.push(turned(color, 0, 0, 0, [[bulge(0), 0], [bulge(0.25), h * 0.25], [bulge(0.5), h * 0.5], [bulge(0.75), h * 0.75], [bulge(1), h]], { n: 18 }));
    for (const q of [0.12, 0.34, 0.66, 0.88]) P.push(cyl(C.iron, 0, h * q, 0, bulge(q) + 0.014, bulge(q) + 0.014, h * 0.06, 18));
    P.push(cyl(lid ? C.plankLight : C.beamDark, 0, h - 0.02, 0, bulge(1) * 0.99, bulge(1) * 0.99, 0.04, 18)); if (lid) for (const a of [-0.33, 0, 0.33]) P.push(box(C.plankDark, a * r, h + 0.001, 0, 0.012, 0.012, r * 1.4)); return P;
  }
  // Slatted wooden box. open shows the inside, ready for produce.
  function crate({ w = 0.7, h = 0.6, d = 0.7, open = false, brace = !open } = {}) {
    const P = [], rows = Math.max(2, Math.round(h / 0.2)), t = 0.06; P.push(box(C.plankDark, 0, (open ? h * 0.35 : h / 2), 0, w - t, open ? h * 0.7 : h - 0.03, d - t));
    for (let i = 0; i < rows; i++) { const y = (i + 0.5) * h / rows, a = h / rows - 0.02; for (const s of [-1, 1]) P.push(box(pick([C.plank, C.plankLight]), 0, y, s * (d / 2 - t / 2), w, a, t, undefined, 0.02), box(pick([C.plank, C.plankLight]), s * (w / 2 - t / 2), y, 0, t, a, d - t, undefined, 0.02)); }
    if (!open) for (let i = 0; i < 4; i++) P.push(box(C.plank, (i - 1.5) * w / 4, h, 0, w / 4 - 0.015, 0.05, d, undefined, 0.02));
    for (const x of [-1, 1]) for (const z of [-1, 1]) P.push(box(C.plank, x * (w / 2 - 0.02), h / 2 + 0.01, z * (d / 2 - 0.02), 0.1, h + 0.04, 0.1, undefined, 0.025));
    if (brace) for (const s of [-1, 1]) P.push(beam(C.plank, [-w / 2 + 0.08, 0.08, s * (d / 2 + 0.01)], [w / 2 - 0.08, h - 0.08, s * (d / 2 + 0.01)], 0.09, 0.03, 0.01), beam(C.plank, [s * (w / 2 + 0.01), 0.08, -d / 2 + 0.08], [s * (w / 2 + 0.01), h - 0.08, d / 2 - 0.08], 0.03, 0.09, 0.01));
    return P;
  }
  const loaf = (s = 1) => place([lump(C.bread, 0, 0.09, 0, 0.21, 0.12, 0.12, undefined, { rough: 0.05 }), ...[-0.09, 0, 0.09].map(x => box('#f0c179', x, 0.2, 0, 0.025, 0.02, 0.12, [0, 0.5, 0], 0.01))], { s });
  const bun = (s = 1) => place([lump(C.bread, 0, 0.07, 0, 0.12, 0.09, 0.12, undefined, { rough: 0.04 }), ball('#eab469', 0, 0.12, 0, 0.07, 0.045, 0.07)], { s });
  const pretzel = () => [G.part(t => new THREE.TorusGeometry(0.075, 0.032, 5 + t * 2, 10 + t * 4).toNonIndexed(), C.breadDark, [0, 0.05, 0], [1, 1, 1], [Math.PI / 2 - 0.3, 0, 0])];
  const baguette = () => [lump(C.bread, 0, 0.3, 0, 0.065, 0.34, 0.065, undefined, { rough: 0.05 }), ...[0.12, 0.26, 0.4].map(y => box('#f0c179', 0, y, 0.058, 0.07, 0.022, 0.02, [0, 0, 0.6], 0.008))];
  const apple = (color = '#d93a35') => [ball(color, 0, 0.08, 0, 0.09, 0.085, 0.09), cyl(C.beamDark, 0, 0.18, 0, 0.008, 0.01, 0.05, 5)];
  const pumpkin = (r = 0.27) => [...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return ball('#f08a24', Math.cos(a) * r * 0.45, r * 0.72, Math.sin(a) * r * 0.45, r * 0.52, r * 0.72, r * 0.52); }), sweep('#5d7a2c', [[0, r * 1.3, 0], [0.01, r * 1.6, 0], [0.06, r * 1.8, 0.02]], u => 0.035 - u * 0.012)];
  // Fill an open box w by d with items, in jittered rows, stacked up in the middle.
  function heap(make, w, d, y, gap, layers = 2) {
    const P = []; for (let l = 0; l < layers; l++) { const n = Math.max(1, Math.round((w - l * gap) / gap)), m = Math.max(1, Math.round((d - l * gap) / gap)); for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) P.push(...place(make(i, k), { x: (i - (n - 1) / 2) * gap + range(-0.02, 0.02), y: y + l * gap * 0.62, z: (k - (m - 1) / 2) * gap + range(-0.02, 0.02), ry: range(-0.5, 0.5) })); } return P;
  }
  const produceCrate = (make, { w = 0.7, h = 0.4, d = 0.55, gap = 0.18, layers = 2 } = {}) => [...crate({ w, h, d, open: true }), ...heap(make, w - 0.12, d - 0.12, h * 0.72, gap, layers)];
  function sack({ s = 1, open = true } = {}) {
    const P = [turned(C.sack, 0, 0, 0, [[0.2, 0], [0.27, 0.12], [0.25, 0.3], [0.17, 0.44], [0.21, 0.52]], { n: 14 }), cyl(C.rope, 0, 0.43, 0, 0.185, 0.185, 0.035, 12)]; if (open) P.push(ball(C.flour, 0, 0.47, 0, 0.18, 0.1, 0.18)); else P.push(ball(C.sack, 0, 0.5, 0, 0.17, 0.08, 0.17)); return place(P, { s });
  }
  const basket = () => [turned(C.plankLight, 0, 0, 0, [[0.12, 0], [0.17, 0.08], [0.18, 0.18]], { n: 12 }), ...[0.05, 0.11, 0.17].map(y => cyl(C.plankDark, 0, y, 0, 0.155 + y * 0.18, 0.155 + y * 0.18, 0.02, 12)), cyl(C.beamDark, 0, 0.17, 0, 0.15, 0.15, 0.02, 12), sweep(C.plankDark, [[-0.17, 0.17, 0], [-0.12, 0.34, 0], [0, 0.4, 0], [0.12, 0.34, 0], [0.17, 0.17, 0]], 0.014)];

  function bench({ w = 1.3 } = {}) {
    const P = [box(C.plank, 0, 0.36, -0.1, w, 0.08, 0.17), box(C.plankLight, 0, 0.36, 0.09, w, 0.08, 0.17)]; for (const s of [-1, 1]) P.push(box(C.plankDark, s * (w / 2 - 0.2), 0.17, 0, 0.1, 0.33, 0.3), box(C.plankDark, s * (w / 2 - 0.2), 0.05, 0, 0.13, 0.1, 0.38)); return P;
  }
  function picnicTable({ w = 1.5, mugs = true } = {}) {
    const P = []; for (let i = 0; i < 4; i++) P.push(box(pick([C.plank, C.plankLight]), 0, 0.62, (i - 1.5) * 0.18, w, 0.07, 0.17));
    for (const s of [-1, 1]) { P.push(box(C.plank, 0, 0.35, s * 0.62, w, 0.07, 0.22)); for (const e of [-1, 1]) P.push(beam(C.plankDark, [s * w * 0.34, 0.6, e * 0.14], [s * w * 0.34, 0.02, e * 0.5], 0.09)); P.push(box(C.plankDark, s * w * 0.34, 0.3, 0, 0.08, 0.09, 1.42)); }
    if (mugs) P.push(...place(mug(), { x: 0.1, y: 0.655, z: 0.05 }), ...place(mug(), { x: -0.35, y: 0.655, z: -0.12, ry: 2 })); return P;
  }
  const mug = () => [cyl(C.plankLight, 0, 0.07, 0, 0.055, 0.06, 0.14, 12), cyl(C.iron, 0, 0.04, 0, 0.064, 0.064, 0.02, 12), ball('#fff8e6', 0, 0.145, 0, 0.055, 0.03, 0.055), sweep(C.plankDark, [[0.05, 0.11, 0], [0.11, 0.1, 0], [0.11, 0.04, 0], [0.055, 0.03, 0]], 0.012)];

  // Five round petals and a yellow middle, facing up.
  const blossom = (color, s = 0.07) => [place([plate(color, sh => { for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI * 2, b = a - Math.PI / 5; if (!i) sh.moveTo(Math.cos(a) * 0.45, Math.sin(a) * 0.45); else sh.quadraticCurveTo(Math.cos(b) * 1.75, Math.sin(b) * 1.75, Math.cos(a) * 0.45, Math.sin(a) * 0.45); } }, 0.16, { key: 'blossom', bevel: 0 })], { rx: -Math.PI / 2, s })[0], ball(color === '#ffd84a' ? '#e58a1f' : '#ffc93c', 0, s * 0.12, 0, s * 0.32, s * 0.2, s * 0.32, undefined, 2)];
  // A mound of leaves with flowers on top.
  function flowers({ r = 0.3, colors = C.petals, n = 12, h = 0.7 } = {}) {
    const P = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, q = Math.sqrt(i / 9) * r * 0.75; P.push(lump(pick([C.leaf, C.leafDark]), Math.cos(a) * q, r * 0.25 * h, Math.sin(a) * q, r * 0.42, r * 0.45 * h, r * 0.42, undefined, { rough: 0.16, id: i % 3, detail: 2 })); }
    for (let i = 0; i < n; i++) { const a = i * 2.4 + 0.4, q = Math.sqrt((i + 0.5) / n), lean = q * 0.8; P.push(...place(place(blossom(pick(colors), r * 0.22), { rx: lean }), { x: Math.sin(a) * q * r * 0.95, z: Math.cos(a) * q * r * 0.95, y: r * (0.72 - q * q * 0.38) * h, ry: a })); } return P;
  }
  const planter = colors => [...barrel({ r: 0.33, h: 0.5, lid: false }), ...place(flowers({ r: 0.36, colors, n: 14 }), { y: 0.46 })];
  const pot = colors => [turned('#b5643c', 0, 0, 0, [[0.12, 0], [0.17, 0.2], [0.19, 0.24], [0.16, 0.25]], { n: 12 }), ...place(flowers({ r: 0.2, colors, n: 7 }), { y: 0.22 })];

  // Posts and two rails along a line of [x, z] points. ground(x, z) gives the height.
  function fence(pts, ground = () => 0, { h = 0.72, gap = 1.15 } = {}) {
    const P = [], posts = []; pts.forEach((p, i) => { if (!i) return posts.push(p); const a = pts[i - 1], l = Math.hypot(p[0] - a[0], p[1] - a[1]), n = Math.max(1, Math.round(l / gap)); for (let k = 1; k <= n; k++) posts.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]); });
    posts.forEach((p, i) => {
      const y = ground(p[0], p[1]); P.push(box(C.beam, p[0], y + h / 2 - 0.1, p[1], 0.16, h + 0.2, 0.16, [range(-0.04, 0.04), range(-0.3, 0.3), range(-0.04, 0.04)]), box(C.plankLight, p[0], y + h + 0.005, p[1], 0.13, 0.03, 0.13));
      if (i) { const a = posts[i - 1], ya = ground(a[0], a[1]); for (const k of [0.36, 0.74]) P.push(beam(pick([C.plank, C.beam]), [a[0], ya + h * k + range(-0.02, 0.02), a[1]], [p[0], y + h * k + range(-0.02, 0.02), p[1]], 0.07, 0.12, 0.03)); }
    }); return P;
  }
  const arrowBoard = (w, dir) => plate(C.plank, poly([[-w / 2, -0.13], [w / 2 - 0.12, -0.13], [w / 2 + 0.06, 0], [w / 2 - 0.12, 0.13], [-w / 2, 0.13], [-w / 2 + 0.05, 0]].map(([x, y]) => [x * dir, y])), 0.07);
  const signpost = () => [box(C.beam, 0, 0.95, 0, 0.17, 1.9, 0.17), box(C.plankLight, 0, 1.91, 0, 0.14, 0.05, 0.14), ...place([arrowBoard(0.95, 1)], { x: 0.16, y: 1.55, z: 0.12, rz: 0.04 }), ...place([arrowBoard(0.85, 1)], { x: 0.05, y: 1.17, z: 0.12, rz: -0.05 }), lump(C.stone[0], 0.12, 0.04, 0.1, 0.16, 0.1, 0.13, undefined, { flat: true })];

  // Hanging lantern; returns solid and glowing parts separately. The ring is at y = 0.
  function lantern(s = 1) {
    const solid = [cyl(C.iron, 0, -0.1, 0, 0.03, 0.12, 0.09, 6), cyl(C.iron, 0, -0.38, 0, 0.1, 0.08, 0.05, 6), sweep(C.iron, [[-0.04, -0.06, 0], [0, 0.0, 0], [0.04, -0.06, 0]], 0.012)]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; solid.push(beam(C.iron, [Math.cos(a) * 0.105, -0.14, Math.sin(a) * 0.105], [Math.cos(a) * 0.09, -0.37, Math.sin(a) * 0.09], 0.016)); }
    return { solid: place(solid, { s }), glow: place([cyl(C.lamp, 0, -0.255, 0, 0.088, 0.078, 0.21, 6)], { s }) };
  }
  function lampPost() { const l = lantern(1.1), at = { x: -0.42, y: 1.72 }; return { solid: [box(C.beam, 0, 1, 0, 0.17, 2, 0.17), box(C.beam, -0.2, 1.82, 0, 0.75, 0.12, 0.12), bow(C.beamDark, [0, 1.4], [-0.05, 1.7], [-0.32, 1.78], 0.08, 0.08), box(C.plankDark, 0, 0.12, 0, 0.26, 0.24, 0.26), ...place(l.solid, at)], glow: place(l.glow, at) }; }

  // ---------- blacksmith ----------
  function anvil() {
    return [box(C.iron, 0, 0.07, 0, 0.62, 0.14, 0.4), box(C.iron, 0, 0.17, 0, 0.44, 0.1, 0.3), plate(C.iron, s => { s.moveTo(-0.2, 0.2); s.quadraticCurveTo(-0.08, 0.32, -0.16, 0.42); s.lineTo(0.16, 0.42); s.quadraticCurveTo(0.08, 0.32, 0.2, 0.2); s.closePath(); }, 0.26), box(C.ironLight, 0.02, 0.51, 0, 0.6, 0.18, 0.3, undefined, 0.03),
      place([plate(C.iron, s => { s.moveTo(0, -0.085); s.quadraticCurveTo(0.26, -0.03, 0.34, 0.075); s.lineTo(0, 0.085); s.closePath(); }, 0.22)], { x: 0.3, y: 0.51 })[0], box(C.ironLight, -0.36, 0.55, 0, 0.18, 0.08, 0.22)];
  }
  const hammer = (s = 1) => place([cyl(C.plankLight, 0, 0.2, 0, 0.022, 0.026, 0.42, 8), box(C.iron, 0, 0.42, 0, 0.24, 0.11, 0.11, undefined, 0.02)], { s });
  const tongs = () => [sweep(C.iron, [[-0.05, 0, 0], [-0.035, -0.2, 0], [0.02, -0.3, 0], [0.05, -0.4, 0], [0.01, -0.47, 0]], 0.014), sweep(C.iron, [[0.05, 0, 0], [0.035, -0.2, 0], [-0.02, -0.3, 0], [-0.05, -0.4, 0], [-0.01, -0.47, 0]], 0.014)];
  function workbench({ w = 1.25 } = {}) {
    const P = []; for (let i = 0; i < 3; i++) P.push(box(pick([C.plank, C.plankLight]), 0, 0.56, (i - 1) * 0.21, w, 0.1, 0.2)); for (const x of [-1, 1]) { for (const z of [-1, 1]) P.push(box(C.beam, x * (w / 2 - 0.12), 0.26, z * 0.22, 0.13, 0.54, 0.13)); P.push(box(C.beam, x * (w / 2 - 0.12), 0.18, 0, 0.08, 0.09, 0.4)); } P.push(box(C.beam, 0, 0.18, 0, w - 0.3, 0.09, 0.08));
    P.push(...place(place(hammer(0.9), { rx: Math.PI / 2, y: 0.05 }), { x: -0.32, y: 0.61, z: -0.15, ry: 0.7 }), ...place(place(tongs(), { rx: Math.PI / 2 }), { x: 0.32, y: 0.63, z: 0.2, ry: -1 }), place([plate(C.ironLight, poly([[-0.05, 0], [0.05, 0], [0.04, 0.3], [0, 0.4], [-0.04, 0.3]]), 0.03)], { rx: -Math.PI / 2, x: 0.02, y: 0.63, z: 0.15 })[0]); return P;
  }
  const sword = (l = 0.8) => [plate(C.steel, poly([[-0.05, 0], [0.05, 0], [0.045, l * 0.86], [0, l], [-0.045, l * 0.86]]), 0.03), box('#e8f1f6', 0, l * 0.42, 0, 0.012, l * 0.74, 0.036, undefined, 0.004), box(C.iron, 0, -0.02, 0, 0.26, 0.05, 0.06), cyl(C.beamDark, 0, -0.13, 0, 0.025, 0.028, 0.18, 8), ball(C.ironLight, 0, -0.24, 0, 0.04)];
  const shield = () => [plate(C.steel, s => { s.moveTo(-0.24, 0.26); s.quadraticCurveTo(0, 0.34, 0.24, 0.26); s.quadraticCurveTo(0.28, -0.1, 0, -0.34); s.quadraticCurveTo(-0.28, -0.1, -0.24, 0.26); }, 0.05), plate('#a5653a', s => { s.moveTo(-0.18, 0.21); s.quadraticCurveTo(0, 0.27, 0.18, 0.21); s.quadraticCurveTo(0.21, -0.08, 0, -0.26); s.quadraticCurveTo(-0.21, -0.08, -0.18, 0.21); }, 0.08), place([plate('#6fb0d6', poly([[0, -0.12], [0.08, 0], [0, 0.12], [-0.08, 0]]), 0.11)], {})[0], ball(C.steel, 0, 0, 0.05, 0.035)];
  function swordRack({ w = 1.35 } = {}) {
    const P = []; for (const s of [-1, 1]) P.push(beam(C.beam, [s * w / 2, 0, 0.3], [s * w / 2, 0.98, -0.02], 0.09), beam(C.beam, [s * w / 2, 0, -0.3], [s * w / 2, 0.98, 0.02], 0.09), box(C.beamDark, s * w / 2, 0.12, 0, 0.08, 0.08, 0.6)); P.push(box(C.plank, 0, 0.88, 0, w + 0.12, 0.09, 0.09), box(C.plank, 0, 0.2, 0.16, w, 0.08, 0.1));
    for (const x of [-0.42, -0.12]) P.push(...place(place(sword(0.8), { rz: Math.PI }), { x, y: 1.06, z: 0.12, rx: -0.12 })); P.push(...place(shield(), { x: 0.32, y: 0.54, z: 0.17, rx: -0.12 })); return P;
  }

  // ---------- farm ----------
  const cabbage = (color = '#7fc84a') => { const P = [ball('#a9de6c', 0, 0.13, 0, 0.13, 0.12, 0.13)]; for (let i = 0; i < 9; i++) { const o = i > 4, a = i * 1.2566 + (o ? 0.6 : 0), r = o ? 0.13 : 0.08; P.push(...place([lump(o ? color : '#96d45c', 0, 0, 0, o ? 0.15 : 0.11, o ? 0.12 : 0.12, 0.035, undefined, { rough: 0.2, id: i % 3, detail: 2 })], { x: Math.sin(a) * r, z: Math.cos(a) * r, y: o ? 0.08 : 0.13, ry: a, rx: o ? 0.95 : 0.4 })); } return P; };
  const carrotTop = () => { const P = [ball('#f0822a', 0, 0.05, 0, 0.085, 0.09, 0.085), cyl('#e8761f', 0, -0.05, 0, 0.08, 0.02, 0.14, 10)]; for (let i = 0; i < 6; i++) { const a = i * 1.05, l = 0.12; P.push(sweep(pick(['#4f9a2f', '#6ab53b']), [[0, 0.1, 0], [Math.cos(a) * l * 0.3, 0.26, Math.sin(a) * l * 0.3], [Math.cos(a) * l, 0.36, Math.sin(a) * l]], u => 0.026 * (0.6 + Math.sin(u * 3.1)), { steps: 2, sides: 3 })); } return P; };
  const chicken = () => ({ body: [lump('#fbf7ee', 0, 0.2, 0, 0.13, 0.13, 0.17, undefined, { rough: 0.06 }), ball('#fbf7ee', 0, 0.28, -0.15, 0.06, 0.1, 0.06, [-0.6, 0, 0]), ...[-1, 1].flatMap(s => [ball('#efe7d8', s * 0.12, 0.21, -0.02, 0.03, 0.08, 0.11), cyl('#eaa22e', s * 0.05, 0.05, 0, 0.012, 0.012, 0.1, 5), box('#eaa22e', s * 0.05, 0.008, 0.025, 0.06, 0.015, 0.08)])],
    head: [ball('#fbf7ee', 0, 0.07, 0.02, 0.07, 0.1, 0.07), cyl('#f0a52c', 0, 0.09, 0.11, 0.001, 0.025, 0.07, 6, [Math.PI / 2, 0, 0]), ball('#d8342c', 0, 0.18, 0.02, 0.02, 0.045, 0.05), ball('#d8342c', 0, 0.04, 0.085, 0.016, 0.03, 0.016), ...[-1, 1].map(s => ball('#22201e', s * 0.052, 0.1, 0.06, 0.013))] });

  return { barrel, crate, loaf, bun, pretzel, baguette, apple, pumpkin, heap, produceCrate, sack, basket, bench, picnicTable, mug, blossom, flowers, planter, pot, fence, signpost, lantern, lampPost, anvil, hammer, tongs, workbench, sword, shield, swordRack, cabbage, carrotTop, chicken };
})();
