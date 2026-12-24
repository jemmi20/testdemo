// Whole buildings and landmarks, assembled from Arch and Props pieces. Each
// takes options and returns a kit { solid, glow, smoke } with its door facing +z.
Village.Buildings = (() => {
  const G = Village.Geo, C = Village.Colors, A = Village.Arch, P = Village.Props, { box, beam, cyl, ball, lump, turned, sweep, plate, poly, arch, bow, place, pick, range } = G, { kit, add, onWall, placeKit } = A;

  // Cottage with the door in its gable end. cross adds a second roof running sideways.
  function cottage({ w = 3.3, d = 3.6, h = 2.05, rise = 1.95, roof = '#c5463c', style = 'slate', chimney = [0.6, -0.9], cross = false, window = 1, lamp = -1, shutters = null, smoke = true } = {}) {
    const b = kit(), out = 0.42;
    // The ridge runs front to back, so build it sideways and turn it.
    const shape = A.roofShape({ length: d + 0.7, span: w + out * 2, rise, curve: 0.1, lift: 0.16 }), lower = 0.42 * rise / (w / 2 + out) * 0.62;
    const parts = [...A.body({ w: d, d: w, h, shape, drop: lower }), ...place(A.roof(shape, { style, color: roof }), { y: h - lower })]; add(b, place(parts, { ry: -Math.PI / 2 }));
    add(b, A.foundation(w, d, 0.4, { skip: [['front', 0, 0.6]] }));
    for (const s of ['front', 'back']) add(b, onWall([...A.frame(w, h, { rails: [1] }), ...place([bow(C.beam, [-w * 0.33, 0], [-w * 0.3, 0.35], [-w * 0.15, 0.78], 0.13, 0.11), bow(C.beam, [w * 0.33, 0], [w * 0.3, 0.35], [w * 0.15, 0.78], 0.13, 0.11), box(C.beam, 0, rise * 0.8, 0, 0.13, 0.3, 0.1)], { y: h, z: 0.02 })], s, w, d));
    for (const s of ['left', 'right']) add(b, onWall([...A.frame(d, h, { rails: [1] }), ...place(A.window({ w: 0.44, h: 0.52, shutters }), { x: -d * 0.22, y: h * 0.55 }), ...place(A.window({ w: 0.44, h: 0.52, shutters }), { x: d * 0.22, y: h * 0.55 }), ...A.patches(d, h, 2, '#dcc79c')], s, w, d));
    add(b, onWall(A.door({ w: 0.8, h: 1.42, steps: 2 }), 'front', w, d, 0.12, 0.12), onWall(A.window({ w: 0.36, h: 0.42 }), 'front', w, d, -window * w * 0.3, h * 0.58), onWall(A.window({ w: 0.36, h: 0.46, kind: 'arch' }), 'front', w, d, 0, h + rise * 0.36), onWall(A.wallLamp(), 'front', w, d, w * 0.37 * window, h * 0.76));
    if (cross) { // a sideways roof behind the front gable, as on the blue cottage
      const cs = A.roofShape({ length: cross.w, span: cross.d + out * 2, rise: rise * 0.98, curve: 0.1, lift: 0.18 }), z = -d / 2 + cross.d / 2; add(b, place([...A.body({ w: cross.w - 0.6, d: cross.d, h, shape: cs, drop: lower }), ...place(A.roof(cs, { style, color: roof }), { y: h - lower }), ...A.foundation(cross.w - 0.6, cross.d, 0.4)], { z }));
      for (const s of ['left', 'right', 'back', 'front']) { const len = s === 'left' || s === 'right' ? cross.d : cross.w - 0.6; add(b, place(onWall([...A.frame(len, h, { rails: [1] }), ...(s === 'left' || s === 'right' ? [...place(A.window({ w: 0.44, h: 0.52 }), { y: h * 0.55 }), ...place([bow(C.beam, [-len * 0.3, 0], [-len * 0.28, 0.35], [-len * 0.12, 0.8], 0.13, 0.11), bow(C.beam, [len * 0.3, 0], [len * 0.28, 0.35], [len * 0.12, 0.8], 0.13, 0.11)], { y: h, z: 0.02 })] : [])], s, cross.w - 0.6, cross.d), { z })); }
    }
    if (chimney) { const c = A.chimney({ w: 0.56, h: 1.55 }); if (!smoke) c.smoke = []; add(b, placeKit(c, { x: chimney[0], y: h + rise * 0.42, z: chimney[1] })); }
    return b;
  }

  function bakery() {
    const b = kit(), w = 4, d = 3.3, h = 2.1, shape = A.roofShape({ length: w + 0.8, span: d + 1, rise: 2.0, curve: 0.11, lift: 0.26 }), drop = 0.36;
    add(b, A.body({ w, d, h, color: C.plasterWarm, shape, drop }), place(A.roof(shape, { style: 'round', color: '#e8743a', ridge: 'tile', row: 0.33, col: 0.36 }), { y: h - drop }), A.foundation(w, d, 0.24));
    for (const s of ['front', 'back']) add(b, onWall([...A.frame(w, h, { rails: [1] }), ...A.patches(w, h, 4, '#d9a75a')], s, w, d));
    for (const s of ['left', 'right']) add(b, onWall([...A.frame(d, h, { rails: [1] }), ...A.patches(d, h, 4, '#d9a75a'), ...place(A.window({ w: 0.62, h: 0.95, kind: 'arch' }), { y: 1.12 }), ...place(A.window({ w: 0.5, kind: 'round' }), { y: h + 0.62, z: -0.02 })], s, w, d));
    // Shop opening with its counter, bread and awning.
    const sx = -0.62, shop = [box('#5b3b24', 0, 1.12, -0.06, 1.95, 1.15, 0.2), box(C.beam, -1.02, 1.1, 0.04, 0.13, 1.35, 0.2), box(C.beam, 1.02, 1.1, 0.04, 0.13, 1.35, 0.2), box(C.beam, 0, 1.76, 0.05, 2.16, 0.14, 0.2), box(C.plank, 0, 0.86, 0.3, 2.1, 0.09, 0.58), box(C.plankDark, 0, 0.77, 0.52, 2.1, 0.12, 0.08), box(C.plank, 0, 1.3, 0.12, 1.9, 0.06, 0.2)];
    for (const x of [-0.72, -0.24, 0.24, 0.72]) shop.push(...place(P.loaf(1.15), { x, y: 0.9, z: 0.32, ry: 0.35 })); for (let i = 0; i < 6; i++) shop.push(...place(P.bun(0.9), { x: -0.75 + i * 0.3, y: 1.33, z: 0.13 }));
    for (const x of [-0.92, 0.92]) shop.push(...place([bow(C.beam, [0, 0.4], [0.05, 0.66], [0.42, 0.78], 0.09, 0.09)], { x, ry: -Math.PI / 2 }));
    add(b, onWall(shop, 'front', w, d, sx), onWall(A.awning({ w: 2.2, out: 0.78, drop: 0.34, stripes: 9 }), 'front', w, d, sx, 2.08, 0.05));
    add(b, onWall(A.door({ w: 0.8, h: 1.5, surround: 'brick', porthole: true }), 'front', w, d, 1.18, 0.08));
    // Dormer with a round-topped window.
    const ds = A.roofShape({ length: 1.5, span: 1.45, rise: 0.62, curve: -0.12, lift: 0.04 }), dormer = [...place([...A.roof(ds, { style: 'round', color: '#e8743a', ridge: 'tile', row: 0.26, col: 0.3 })], { ry: -Math.PI / 2, y: 0.52 }), box(C.plasterWarm, 0, 0.24, 0, 0.98, 0.72, 1.3), ...place([plate(C.plasterWarm, arch(0.98, 1.02), 0.1)], { y: 0, z: 0.62 }), ...place(A.window({ w: 0.5, h: 0.6, kind: 'arch' }), { y: 0.46, z: 0.68 })]; add(b, place(dormer, { x: 0.35, y: h + 0.32, z: 0.92 }));
    add(b, placeKit(A.chimney({ w: 0.72, h: 1.75, plaster: '#ecd6a4', cap: '#a79c98' }), { x: -1.05, y: h + 0.75, z: 0.35 }));
    // Goods outside.
    const f = d / 2;
    add(b, place(P.produceCrate(() => P.loaf(0.95), { w: 0.85, h: 0.46, d: 0.62, gap: 0.27, layers: 2 }), { x: -1.0, z: f + 0.92 }), place(P.produceCrate(() => P.pretzel(), { w: 0.75, h: 0.44, d: 0.62, gap: 0.17, layers: 3 }), { x: -0.12, z: f + 0.95 }), place(P.sack({ s: 1.25 }), { x: -1.75, z: f + 1.1 }));
    add(b, place(P.crate({ w: 0.68, h: 0.56, d: 0.62 }), { x: -2.25, z: f + 0.35 }), place(P.sack({ s: 0.8, open: false }), { x: -2.25, y: 0.42, z: f + 0.35 }), place(P.crate({ w: 0.62, h: 0.56, d: 0.6 }), { x: -2.65, z: f - 0.55 }), place(P.sack({ s: 1 }), { x: -2.65, y: 0.32, z: f - 0.55 }));
    const bag = P.crate({ w: 0.7, h: 0.5, d: 0.6, open: true }); for (let i = 0; i < 8; i++) bag.push(...place(P.baguette(), { x: (i % 4 - 1.5) * 0.15, y: 0.3, z: (i >> 2) * 0.2 - 0.1, rx: range(-0.12, 0.12), rz: range(-0.16, 0.16) })); add(b, place(bag, { x: 2.2, z: f + 0.1 }), place(P.produceCrate(() => P.pretzel(), { w: 0.6, h: 0.36, d: 0.5, gap: 0.17, layers: 2 }), { x: 2.55, z: f + 0.75 }));
    return b;
  }

  function tavern() {
    const b = kit(), w = 5, d = 3.1, h1 = 1.95, h2 = 1.55, W = w + 0.4, D = d + 0.5, shape = A.roofShape({ length: W + 1.1, span: D + 1.3, rise: 2.35, curve: 0.1, lift: 0.34 }), drop = 0.5, top = h1 + h2;
    add(b, A.body({ w, d, h: h1 }), place(A.body({ w: W, d: D, h: h2, shape, drop }), { y: h1 }), A.foundation(w, d, 0.44, { skip: [['front', 0.15, 0.62]] }), place(A.roof(shape, { style: 'thatch', row: 0.44, col: 0.42 }), { y: top - drop }));
    // Leather straps over the thatch.
    for (const x of [-W * 0.34, W * 0.36]) { const u = x / shape.length + 0.5; for (const s of [-1, 1]) { const at = v => { const q = shape.at(u, v, s); return [x, q[1] + top - drop + 0.2, q[2]]; }; b.solid.push(beam('#7b4a2c', at(0), at(0.16), 0.26, 0.07), beam('#7b4a2c', at(0.15), at(0.3), 0.26, 0.07)); b.solid.push(ball(C.iron, ...at(0.27).map((q, i) => i === 1 ? q + 0.05 : q), 0.04)); } b.solid.push(box('#7b4a2c', x, shape.at(u, 0, 1)[1] + top - drop + 0.24, 0, 0.27, 0.07, 0.34)); }
    for (const s of ['front', 'back']) add(b, onWall(A.frame(w, h1, { rails: [1], posts: [-w * 0.21, w * 0.24] }), s, w, d), place(onWall(A.frame(W, h2, { rails: [0.04, 1], posts: [-W * 0.2, W * 0.22], braces: [[-W * 0.47, 1, 0.1, 0.9, 0.75], [W * 0.47, -1, 0.1, 0.9, 0.75]] }), s, W, D), { y: h1 }));
    for (const s of ['left', 'right']) {
      add(b, onWall([...A.frame(d, h1, { rails: [1], posts: [0.55] }), ...place(A.window({ w: 0.5, h: 0.72, lattice: true, flowers: true, box: true }), { x: -0.45, y: 1.12 }), ...A.patches(d, h1, 2, '#d8c092')], s, w, d));
      add(b, place(onWall([...A.frame(D, h2, { rails: [0.04, 1], braces: [[-D * 0.46, 1, 0.1, 0.92, 0.6], [D * 0.46, -1, 0.1, 0.92, 0.6]] }), ...place(A.window({ w: 0.54, h: 0.72, lattice: true, box: s === 'left' }), { y: h2 * 0.5 }), ...place([box(C.beam, 0, 0.75, 0, 0.16, 1.5, 0.12), bow(C.beam, [-D * 0.4, 0], [-D * 0.3, 0.4], [-0.1, 1.05], 0.14, 0.11), bow(C.beam, [D * 0.4, 0], [D * 0.3, 0.4], [0.1, 1.05], 0.14, 0.11)], { y: h2, z: 0.02 })], s, W, D), { y: h1 }));
      for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) b.solid.push(...place([bow(C.beam, [w / 2, h1 - 0.62], [w / 2 + 0.05, h1 - 0.2], [W / 2 + 0.02, h1 - 0.08], 0.14, 0.15)], { z }).map(p => { if (s === 'left') p.m.premultiply(new THREE.Matrix4().makeScale(-1, 1, 1)); return p; }));
    }
    // Ground floor: door and flowered windows. Upper floor: balcony under a thatched hood.
    add(b, onWall(A.door({ w: 0.92, h: 1.55, steps: 2 }), 'front', w, d, 0.15, 0.12)); for (const x of [-1.7, 1.85]) add(b, onWall(A.window({ w: 0.6, h: 0.74, lattice: true, box: true }), 'front', w, d, x, 1.2));
    add(b, place(onWall([...place(A.door({ w: 0.74, h: 1.42, steps: 0 }), { y: 0.08, z: 0.1 }), ...A.balcony({ w: 2.0, d: 0.72 })], 'front', W, D, 0.15), { y: h1 + 0.03 }));
    const hs = A.roofShape({ length: 2.1, span: 2.25, rise: 1.0, curve: -0.08, lift: 0.1 }), hood = [...place(A.roof(hs, { style: 'thatch', row: 0.4, col: 0.4 }), { ry: -Math.PI / 2, y: 0.95, z: -0.35 }), box(C.plaster, 0, 0.55, -0.4, 1.5, 1.3, 1.5), ...place([plate(C.plaster, poly([[-0.76, 0], [0.76, 0], [0.76, 1.25], [0.4, 1.6], [0, 1.84], [-0.4, 1.6], [-0.76, 1.25]]), 0.1)], { z: 0.38 }), box(C.beam, -0.78, 0.6, 0.36, 0.14, 1.3, 0.14), box(C.beam, 0.78, 0.6, 0.36, 0.14, 1.3, 0.14)]; add(b, place(hood, { x: 0.15, y: top - 0.75, z: D / 2 - 0.35 }));
    const l = P.lantern(1.25); add(b, placeKit(l, { x: 0.15, y: top + 0.93, z: D / 2 + 0.42 })); b.solid.push(beam(C.iron, [0.15, top + 0.9, D / 2 + 0.42], [0.15, top + 1.1, D / 2 + 0.42], 0.03));
    // Hanging sign with a mug.
    const sx = W / 2, sy = h1 + 1.0, sz = D / 2 - 0.25; b.solid.push(beam(C.iron, [sx - 0.1, sy, sz], [sx + 1.05, sy, sz], 0.07), ball(C.iron, sx + 1.07, sy, sz, 0.07), bow(C.iron, [sx, sy - 0.42], [sx + 0.08, sy - 0.1], [sx + 0.45, sy], 0.05, 0.05));
    b.solid[b.solid.length - 1].m.premultiply(new THREE.Matrix4().makeTranslation(0, 0, sz)); const board = [lump(C.plankDark, 0, 0, 0, 0.42, 0.46, 0.06, undefined, { rough: 0.05, id: 4 }), lump(C.plankLight, 0, 0, 0.012, 0.34, 0.38, 0.06, undefined, { rough: 0.05, id: 4 }), ...place(P.mug().map(p => p), { y: -0.2, z: 0.24, s: 2.4 }).map(p => { p.m.premultiply(new THREE.Matrix4().makeScale(1, 1, 0.35)); return p; })]; add(b, place(board, { x: sx + 0.65, y: sy - 0.62, z: sz })); for (const x of [0.42, 0.88]) b.solid.push(beam(C.iron, [sx + x, sy, sz], [sx + x, sy - 0.32, sz], 0.025));
    return b;
  }

  // Open workshop: four posts, a plank roof, the forge, and tools.
  function smithy() {
    const b = kit(), w = 3.3, d = 3, h = 2.35, shape = A.roofShape({ length: w + 1.15, span: d + 1.1, rise: 0.95, curve: 0, lift: 0.12 });
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) { b.solid.push(box(C.beam, x, h / 2, z, 0.23, h, 0.23), box(pick(C.stone), x, 0.14, z, 0.42, 0.32, 0.42, undefined, 0.07)); for (const s of [-1, 1]) if (s * x < 0) b.solid.push(...place([bow(C.beam, [0, h - 0.75], [s * 0.1, h - 0.25], [s * 0.6, h - 0.08], 0.13, 0.13)], { x, z })); b.solid.push(...place([bow(C.beam, [0, h - 0.75], [0.1, h - 0.25], [0.6, h - 0.08], 0.13, 0.13)], { x, z, ry: z > 0 ? Math.PI / 2 : -Math.PI / 2 })); }
    for (const z of [-d / 2, d / 2]) b.solid.push(box(C.beam, 0, h, z, w + 0.7, 0.2, 0.2)); for (const x of [-w / 2, 0, w / 2]) b.solid.push(box(C.beam, x, h + 0.02, 0, 0.18, 0.18, d + 0.6)); for (const x of [-w / 2, w / 2]) b.solid.push(box(C.beam, x, h + 0.4, 0, 0.16, 0.8, 0.16));
    add(b, place(A.roof(shape, { style: 'plank', col: 0.3, trim: C.plankDark, boards: false }), { y: h - 0.12 }));
    // Paved floor.
    for (let i = 0; i < 26; i++) b.solid.push(lump(pick(C.cobble), range(-w * 0.55, w * 0.75), -0.03, range(-d * 0.45, d * 0.72), range(0.2, 0.36), 0.055, range(0.17, 0.28), [0, range(0, 3), 0], { rough: 0.08, id: i % 4, detail: 2 }));
    // Forge: domed stone oven, its mouth open to the front.
    const fx = -0.62, fz = -0.72, forge = [box(C.mortar, 0, 0.4, 0, 1.42, 0.8, 1.05), box(C.mortar, 0, 1.12, -0.16, 1.1, 0.8, 0.7)];
    for (let r = 0; r < 3; r++) for (const s of ['front', 'left', 'right']) { const len = s === 'front' ? 1.5 : 1.15, n = s === 'front' ? 5 : 4; for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * len / n; if (s === 'front' && r < 2 && Math.abs(x) < 0.32) continue; forge.push(...onWall([box(pick(C.stone), 0, 0, 0, len / n - 0.02, 0.245, 0.16, undefined, 0.05)], s, 1.42, 1.08, x, 0.13 + r * 0.26)); } }
    forge.push(box(C.stone[2], 0, 0.84, 0.08, 1.62, 0.13, 1.25, undefined, 0.05)); // hearth slab
    for (let i = 0; i < 9; i++) { const a = (i + 0.5) / 9 * Math.PI; forge.push(...place([box(pick(C.stone), 0, 0, 0, 0.2, 0.22, 0.42, undefined, 0.05)], { x: Math.cos(a) * 0.48, y: 1.0 + Math.sin(a) * 0.5, z: 0.32, rz: a - Math.PI / 2 })); }
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const y = 0.98 + r * 0.24, q = 0.72 - r * r * 0.025, a = Math.PI * (0.02 + 1.96 * (i + (r % 2) * 0.5) / 9) + Math.PI / 2; if (Math.sin(a) > 0.35 && r < 3) continue; forge.push(...place([box(pick(C.stone), 0, 0, 0, 0.42, 0.23, 0.2, undefined, 0.06)], { x: Math.cos(a) * q, y, z: -0.12 + Math.sin(a) * q * 0.72, ry: Math.PI / 2 - a })); }
    for (let i = 0; i < 7; i++) forge.push(...place([cyl(C.plankLight, 0, 0, 0, 0.065, 0.065, 0.5, 8, [Math.PI / 2, 0, 0])], { x: (i % 4 - 1.5) * 0.14 + (i > 3 ? 0.07 : 0), y: 0.1 + (i > 3 ? 0.12 : 0), z: 0.36 }));
    forge.push(box('#2a2020', 0, 0.26, 0.5, 0.6, 0.5, 0.12), box('#2d211f', 0, 1.18, 0.05, 0.72, 0.66, 0.3)); for (let i = 0; i < 9; i++) forge.push(lump('#3a3030', range(-0.3, 0.3), 0.93, range(0.18, 0.42), 0.08, 0.06, 0.08, undefined, { flat: true, id: i % 3 }));
    add(b, place(forge, { x: fx, z: fz })); add(b, placeKit(A.chimney({ w: 0.78, h: 2.5 }), { x: fx, y: 1.7, z: fz - 0.12 }));
    b.fire = { x: fx, y: 0.92, z: fz + 0.3 };
    // Hanging tools along the back, a tool chest and the coal box.
    b.solid.push(beam(C.iron, [0.15, 1.75, -d / 2 + 0.1], [w / 2, 1.75, -d / 2 + 0.1], 0.05)); [0.35, 0.62, 0.9, 1.18].forEach((x, i) => add(b, place(i % 2 ? P.tongs() : place(P.hammer(0.95), { rz: Math.PI }), { x, y: 1.72, z: -d / 2 + 0.16 })));
    add(b, place(P.crate({ w: 0.85, h: 0.6, d: 0.5, open: true }), { x: 0.95, z: -0.85 })); for (let i = 0; i < 6; i++) add(b, place(P.hammer(0.9), { x: 0.65 + i * 0.12, y: 0.42, z: -0.85 + (i % 2) * 0.16 - 0.08, rz: range(-0.2, 0.2), rx: range(-0.15, 0.15), ry: range(0, 2) }));
    return b;
  }

  // Four-post stall with a striped cloth roof. The counter faces +z.
  function stall({ w = 2.7, d = 1.7, colors = ['#cf4436', '#efc55a'] } = {}) {
    const b = kit(), front = 2.32, back = 2.55; for (const x of [-w / 2, w / 2]) { b.solid.push(box(C.beam, x, front / 2, d / 2, 0.14, front, 0.14), box(C.beam, x, back / 2, -d / 2, 0.14, back, 0.14), beam(C.beam, [x, front, d / 2], [x, back + 0.25, -0.1], 0.1), beam(C.beam, [x, back + 0.25, -0.1], [x, back - 0.05, -d / 2], 0.1), box(C.beam, x, front - 0.18, 0, 0.1, 0.1, d)); } b.solid.push(box(C.beam, 0, front, d / 2, w + 0.2, 0.11, 0.11), box(C.beam, 0, back, -d / 2, w + 0.2, 0.11, 0.11));
    add(b, place(A.awning({ w: w + 0.5, out: d / 2 + 0.3, drop: 0.5, stripes: 9, colors, flap: 0.24 }), { y: back + 0.42, z: -0.12 }), place(A.awning({ w: w + 0.5, out: d / 2 + 0.2, drop: 0.5, stripes: 9, colors, flap: 0.2 }), { y: back + 0.42, z: -0.1, ry: Math.PI }));
    // Counter with a cloth, raised crates of fruit behind and beside it.
    b.solid.push(box(C.plankDark, 0, 0.33, d / 2 - 0.12, w - 0.15, 0.62, 0.5), box(C.plank, 0, 0.67, d / 2 - 0.12, w, 0.07, 0.62)); for (let i = 0; i < 9; i++) b.solid.push(box(pick([C.plank, C.plankLight]), -w / 2 + 0.2 + i * (w - 0.4) / 8, 0.33, d / 2 + 0.14, 0.27, 0.6, 0.04, undefined, 0.015));
    b.solid.push(box('#efc452', -0.02, 0.715, d / 2 - 0.1, 0.72, 0.025, 0.66), box('#efc452', -0.02, 0.52, d / 2 + 0.215, 0.72, 0.38, 0.025), cyl(C.ironLight, 0, 0.76, d / 2 - 0.1, 0.1, 0.12, 0.05, 12), sweep(C.iron, [[-0.12, 0.78, d / 2 - 0.1], [0, 0.98, d / 2 - 0.1], [0.12, 0.78, d / 2 - 0.1]], 0.014));
    add(b, place(P.produceCrate(() => P.apple('#c62f3c'), { w: 0.82, h: 0.3, d: 0.6, gap: 0.18, layers: 3 }), { x: -0.86, y: 0.7, z: d / 2 - 0.1, rx: 0.12 }), place(P.produceCrate(() => P.apple('#f39a26'), { w: 0.76, h: 0.3, d: 0.6, gap: 0.18, layers: 3 }), { x: 0.84, y: 0.7, z: d / 2 - 0.1, rx: 0.12 }));
    add(b, place(P.produceCrate(() => [lump('#4f9c3a', 0, 0.1, 0, 0.13, 0.12, 0.13, undefined, { rough: 0.2 })], { w: 1.05, h: 0.62, d: 0.5, gap: 0.2 }), { x: 0.62, z: -d / 2 + 0.32 }), place(P.produceCrate(() => [lump('#3f8d33', 0, 0.07, 0, 0.07, 0.07, 0.22, undefined, { rough: 0.05 })], { w: 1.0, h: 0.62, d: 0.5, gap: 0.16 }), { x: -0.62, z: -d / 2 + 0.32 }));
    // On the ground at the open end.
    add(b, place(P.produceCrate(() => P.apple('#ee5a2c'), { w: 0.78, h: 0.36, d: 0.6, gap: 0.18 }), { x: w / 2 + 0.55, z: d / 2 - 0.05 }), place(P.produceCrate(() => [ball('#9ed25d', 0, 0.12, 0, 0.17), ball('#bfe588', 0, 0.2, 0, 0.1, 0.08, 0.1)], { w: 0.86, h: 0.36, d: 0.66, gap: 0.33, layers: 2 }), { x: w / 2 + 0.72, z: -d / 2 + 0.55 }));
    add(b, place([...P.barrel({ r: 0.38, h: 0.62, lid: false }), ...place(P.pumpkin(0.31), { y: 0.48 })], { x: w / 2 + 0.55, z: -d / 2 - 0.35 }), place(P.barrel({ r: 0.32, h: 0.8 }), { x: w / 2 - 0.1, z: -d / 2 - 0.75 }));
    b.solid.push(cyl(C.ironLight, -w / 2 - 0.02, 1.35, d / 2 + 0.12, 0.13, 0.13, 0.03, 16, [Math.PI / 2, 0, 0]), cyl('#e9c36a', -w / 2 - 0.02, 1.35, d / 2 + 0.135, 0.1, 0.1, 0.03, 16, [Math.PI / 2, 0, 0])); return b;
  }

  // The tower. Its blades are a separate list so they can turn; hub gives their pivot.
  function windmill() {
    const b = kit(), h = 3.3, r0 = 1.2, r1 = 0.82, n = 8, tower = G.part(t => new THREE.CylinderGeometry(r1, r0, h, 12 + t * 6).toNonIndexed(), C.plaster, [0, h / 2, 0]); tower.jitter = 0; b.solid.push(tower);
    const at = (a, y, o = 0) => { const r = r0 + (r1 - r0) * y / h + o; return [Math.sin(a) * r, y, Math.cos(a) * r]; }; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; b.solid.push(beam(C.beam, at(a, 0.1), at(a, h), 0.16, 0.12)); }
    const ring = (y, o, t) => { const m = 16; for (let i = 0; i < m; i++) b.solid.push(beam(C.beam, at(i / m * 6.2832, y, o), at((i + 1.06) / m * 6.2832, y, o), t, t)); }; ring(1.42, 0.07, 0.17); ring(h - 0.05, 0.05, 0.15);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 18; i++) { const a = (i + r * 0.5) / 18 * 6.2832; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.4) continue; b.solid.push(...place([box(pick(C.stone), 0, 0, 0, 0.43, 0.23, 0.2, undefined, 0.06)], { x: Math.sin(a) * (r0 + 0.02), z: Math.cos(a) * (r0 + 0.02), y: 0.12 + r * 0.23, ry: a })); }
    add(b, place(A.door({ w: 0.66, h: 1.12, steps: 1 }), { z: r0 - 0.06, y: 0.08 }), place(A.window({ w: 0.3, h: 0.4, sill: true }), { z: 0.98, y: 2.15, rx: -0.11 }), place(place(A.window({ w: 0.3, h: 0.4 }), { z: 1.0, y: 2.0, rx: -0.11 }), { ry: 1.9 }));
    // Thatched cone.
    for (let r = 0; r < 4; r++) { const y0 = h + 1.3 - r * 0.36, y1 = y0 - 0.5, q1 = 0.12 + (r + 1) * 0.27, q0 = 0.04 + r * 0.27, m = 7 + r * 4; for (let i = 0; i < m; i++) { const a = (i + r * 0.5) / m * 6.2832, l = Math.hypot(q1 - q0, 0.5), w = 2 * Math.PI * q1 / m * 1.06; b.solid.push(...place(place([plate(pick([C.straw, C.strawLight]), s => { s.moveTo(-w * 0.32, 0); s.lineTo(-w / 2, -l * 0.9); for (let k = 0; k < 4; k++) { s.lineTo(-w / 2 + (k + 0.5) * w / 4, -l * (1 + 0.06 * ((k + i) % 2))); s.lineTo(-w / 2 + (k + 1) * w / 4, -l * 0.92); } s.lineTo(w * 0.32, 0); s.closePath(); }, 0.09)], { rx: -Math.atan2(q1 - q0, 0.5) }), { x: Math.sin(a) * q0, y: y0, z: Math.cos(a) * q0, ry: a })); } }
    b.solid.push(cyl(C.straw, 0, h + 0.62, 0, 0.04, 1.0, 1.25, 16), cyl(C.strawLight, 0, h + 1.36, 0, 0.02, 0.09, 0.2, 8));
    // Tail vane at the back.
    b.solid.push(beam(C.beam, [0, h + 0.05, -0.6], [0, h + 0.05, -1.7], 0.08), place([plate('#efe2c4', poly([[0, -0.05], [0.65, -0.32], [0.65, 0.36], [0, 0.08]]), 0.03)], { ry: Math.PI / 2, y: h + 0.05, z: -1.15 })[0], beam(C.beam, [0, h - 0.27, -1.8], [0, h + 0.41, -1.8], 0.06));
    b.solid.push(cyl(C.beamDark, 0, h - 0.12, 0.95, 0.1, 0.13, 0.6, 12, [Math.PI / 2, 0, 0]));
    const blades = [cyl(C.beam, 0, 0, 0.02, 0.19, 0.19, 0.18, 14, [Math.PI / 2, 0, 0]), ball(C.beamDark, 0, 0, 0.13, 0.1, 0.1, 0.07)]; for (let i = 0; i < 4; i++) { const B = [box(C.beam, 0, 1.0, 0, 0.09, 2.0, 0.08), box('#efe2c4', 0.24, 1.2, -0.01, 0.42, 1.42, 0.02, undefined, 0.005), box(C.beam, 0.46, 1.2, 0, 0.06, 1.5, 0.06)]; for (let k = 0; k < 6; k++) B.push(box(C.plankDark, 0.23, 0.48 + k * 0.29, 0.015, 0.5, 0.04, 0.045)); blades.push(...place(B, { rz: i * Math.PI / 2 + 0.75 })); }
    b.blades = blades; b.hub = { x: 0, y: h - 0.12, z: 1.28 }; return b;
  }

  function coop() {
    const b = kit(), w = 1.05, d = 0.95, h = 0.85, s = A.roofShape({ length: d + 0.35, span: w + 0.5, rise: 0.55, curve: 0, lift: 0 }); for (let i = 0; i < 6; i++) { b.solid.push(box(pick([C.plank, C.plankLight]), -w / 2 + (i + 0.5) * w / 6, 0.28 + h / 2, -d / 2, w / 6 - 0.01, h, 0.06), ...(Math.abs(i - 2.5) > 1 ? [box(pick([C.plank, C.plankLight]), -w / 2 + (i + 0.5) * w / 6, 0.28 + h / 2, d / 2, w / 6 - 0.01, h, 0.06)] : []), ...[-1, 1].map(q => box(pick([C.plank, C.plankLight]), q * w / 2, 0.28 + h / 2, -d / 2 + (i + 0.5) * d / 6, 0.06, h, d / 6 - 0.01))); }
    b.solid.push(box('#33261d', 0, 0.28 + h / 2, 0, w - 0.1, h, d - 0.12), box(C.beam, 0, 0.27, 0, w + 0.12, 0.1, d + 0.12), box(C.plank, 0, 0.28 + h * 0.86, d / 2, w, h * 0.3, 0.07), ...[-1, 1].flatMap(x => [-1, 1].map(z => box(C.beam, x * w * 0.45, 0.14, z * d * 0.42, 0.12, 0.3, 0.12))));
    b.solid.push(place([plate(C.plankLight, poly([[-w / 2, 0], [w / 2, 0], [0, 0.42]]), 0.06)], { y: 0.28 + h, z: d / 2 })[0], place([plate(C.plankLight, poly([[-w / 2, 0], [w / 2, 0], [0, 0.42]]), 0.06)], { y: 0.28 + h, z: -d / 2 })[0]); add(b, place(A.roof(s, { style: 'slate', color: '#c47842', row: 0.24, col: 0.24, boards: false }), { ry: -Math.PI / 2, y: 0.28 + h - 0.1 }));
    b.solid.push(beam(C.plank, [0, 0.3, d / 2], [0, 0.02, d / 2 + 0.75], 0.42, 0.05)); for (let i = 1; i < 6; i++) b.solid.push(box(C.beamDark, 0, 0.33 - i * 0.046, d / 2 + i * 0.125, 0.4, 0.035, 0.035)); return b;
  }

  // Three-tier fountain. water lists the pool levels and spouts for the effects module.
  function fountain({ r = 1.62 } = {}) {
    const b = kit(), S = C.stone, ringOf = (R, y, n, h, t, off = 0) => { for (let i = 0; i < n; i++) { const a = (i + off) / n * 6.2832; b.solid.push(...place([box(pick(['#a7a9b0', '#b4b3b4', '#9a9da6']), 0, 0, 0, 2 * Math.PI * R / n * (R + t / 2) / R - 0.02, h, t, undefined, 0.045)], { x: Math.sin(a) * R, z: Math.cos(a) * R, y, ry: a })); } };
    ringOf(r + 0.16, 0.08, 26, 0.18, 0.34); ringOf(r, 0.27, 22, 0.26, 0.24, 0.5); ringOf(r + 0.02, 0.5, 20, 0.17, 0.36); b.solid.push(cyl('#56808f', 0, 0.1, 0, r - 0.08, r - 0.08, 0.1, 32));
    b.solid.push(turned(S[2], 0, 0.1, 0, [[0.42, 0], [0.4, 0.15], [0.24, 0.3], [0.2, 0.5], [0.27, 0.66], [0.22, 0.78]], { n: 20 }), turned('#aeb0b6', 0, 0.86, 0, [[0.2, 0], [0.55, 0.08], [0.82, 0.24], [0.88, 0.34], [0.8, 0.36], [0.6, 0.25], [0.1, 0.2]], { n: 26 }), turned(S[2], 0, 1.05, 0, [[0.2, 0], [0.13, 0.14], [0.16, 0.36], [0.12, 0.5]], { n: 16 }), turned('#aeb0b6', 0, 1.53, 0, [[0.11, 0], [0.32, 0.06], [0.48, 0.18], [0.51, 0.25], [0.45, 0.26], [0.3, 0.18], [0.05, 0.15]], { n: 22 }), turned(S[2], 0, 1.68, 0, [[0.09, 0], [0.07, 0.12], [0.11, 0.18], [0.03, 0.22]], { n: 12 }));
    b.water = { pools: [[r - 0.1, 0.44], [0.78, 1.16], [0.43, 1.74]], falls: [{ n: 8, from: [0.86, 1.2], to: [1.12, 0.46] }, { n: 6, from: [0.49, 1.77], to: [0.66, 1.18] }], jet: 1.88 }; return b;
  }

  // Arched stone bridge along z. Its walkable height is deck(z).
  function bridge({ length = 4.7, w = 2.3, rise = 0.72, span = 2.5, floor = -1.0 } = {}) {
    const b = kit(), L = length / 2, deck = z => rise * Math.max(0, Math.cos(Math.min(1, Math.abs(z) / L) * Math.PI) * 0.5 + 0.5), R = span / 2, spring = -0.62;
    // Side walls: rows of blocks above the arch, with a ring of wedge stones around it.
    for (const s of [-1, 1]) {
      const X = s * w / 2; b.solid.push(...place([plate(C.mortar, sh => { sh.moveTo(-L, floor); for (let i = 0; i <= 20; i++) { const z = -L + i / 20 * length; sh.lineTo(z, deck(z) - 0.08); } sh.lineTo(L, floor); sh.lineTo(R, floor); sh.lineTo(R, spring); for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; sh.lineTo(Math.cos(a) * R, spring + Math.sin(a) * R * 0.8); } sh.lineTo(-R, floor); sh.closePath(); }, 0.3, { bevel: 0 })], { ry: -Math.PI / 2, x: X - s * 0.16 }));
      const inArch = (z, y) => Math.abs(z) < R + 0.24 && y < spring + Math.sqrt(Math.max(0, 1 - (z / (R + 0.26)) ** 2)) * (R * 0.8 + 0.26); for (let r = 0; r < 7; r++) { const y = floor + 0.13 + r * 0.25; let z = -L - 0.02 + (r % 2) * 0.12; while (z < L - 0.1) { const l = range(0.32, 0.5), m = z + l / 2; if (y + 0.1 < deck(m) && !inArch(m, y - 0.06) && m < L) b.solid.push(box(pick(C.stone), X, y, m, 0.14, 0.23, l - 0.025, undefined, 0.045)); z += l; } }
      for (let i = 0; i < 11; i++) { const a = (i + 0.5) / 11 * Math.PI; b.solid.push(...place([box(pick(C.stone), 0, 0, 0, Math.PI * R / 11 * 0.98, 0.26, 0.2, undefined, 0.05)], { x: X + s * 0.02, y: spring + Math.sin(a) * (R * 0.8 + 0.12), z: Math.cos(a) * (R + 0.12), ry: 0, rx: 0 }).map(p => { const m = p.m, pos = new THREE.Vector3().setFromMatrixPosition(m), n = new THREE.Vector3(0, Math.sin(a) * R, Math.cos(a) * R * 0.8).normalize(), x = new THREE.Vector3(0, -n.z, n.y); m.makeBasis(x, n, new THREE.Vector3().crossVectors(x, n)).setPosition(pos); return p; })); }
      const m = 14; for (let i = 0; i < m; i++) { const z0 = -L + i * length / m, z1 = z0 + length / m; b.solid.push(beam(pick(C.stone), [X, deck(z0) + 0.05, z0 + 0.012], [X, deck(z1) + 0.05, z1 - 0.012], 0.32, 0.2, 0.05)); }
      // Wooden rail that follows the curve.
      const posts = [-L + 0.05, -L * 0.52, 0, L * 0.52, L - 0.05], x = X - s * 0.02; posts.forEach((z, i) => { const end = i === 0 || i === 4, t = end ? 0.32 : 0.19, h = end ? 0.86 : 0.66; if (end) b.solid.push(box(C.stone[1], x, 0.1, z, 0.5, 0.42, 0.5, undefined, 0.06)); b.solid.push(box(C.beam, x, deck(z) + h / 2 + 0.12, z, t, h, t, undefined, 0.05), box(C.plankLight, x, deck(z) + h + 0.13, z, t * 1.12, 0.09, t * 1.12)); if (i) { const a = posts[i - 1], k = 4; for (let j = 0; j < k; j++) { const p = a + (z - a) * j / k, q = a + (z - a) * (j + 1.04) / k; b.solid.push(beam(C.beam, [x, deck(p) + 0.6, p], [x, deck(q) + 0.6, q], 0.13, 0.16)); } } });
    }
    // Underside of the arch, then the paved deck.
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI; b.solid.push(...place([box('#777a83', 0, 0, 0, w - 0.3, 0.1, Math.PI * R / 12 + 0.03)], { y: spring + Math.sin(a) * R * 0.8 + 0.05, z: Math.cos(a) * (R + 0.03), rx: Math.PI / 2 - a })); } for (const s of [-1, 1]) b.solid.push(box('#777a83', 0, (floor + spring) / 2, s * (R + 0.05), w - 0.3, spring - floor, 0.1));
    const rows = 13; for (let i = 0; i < rows; i++) { const z = -L + (i + 0.5) * length / rows, z0 = z - length / rows / 2, z1 = z + length / rows / 2, a = Math.atan2(deck(z0) - deck(z1), z1 - z0), l = Math.hypot(z1 - z0, deck(z1) - deck(z0)); b.solid.push(box(C.mortar, 0, deck(z) - 0.07, z, w - 0.3, 0.1, l + 0.03, [a, 0, 0])); let x = -w / 2 + 0.17; while (x < w / 2 - 0.2) { let g = Math.min(range(0.34, 0.54), w / 2 - 0.17 - x); if (w / 2 - 0.17 - x - g < 0.2) g = w / 2 - 0.17 - x; b.solid.push(box(pick(C.cobble), x + g / 2, deck(z) - 0.03, z, g - 0.03, 0.1, l - 0.03, [a, range(-0.04, 0.04), 0], 0.045)); x += g; } }
    b.deck = deck; b.length = length; b.width = w; return b;
  }

  return { cottage, bakery, tavern, smithy, stall, windmill, coop, fountain, bridge };
})();
