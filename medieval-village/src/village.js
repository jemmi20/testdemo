// Puts the village together: takes the plain data in layout.js, builds each
// thing with the generators, registers its solid shape and its named location.
// Returns the scene group plus the few objects that the effects animate.
Village.World = (() => {
  const G = Village.Geo, L = Village.Layout, Nav = Village.Nav, Ter = Village.Terrain, B = Village.Buildings, P = Village.Props, C = Village.Colors, N = Village.Nature, Loc = Village.Locations, { place, range, pick } = G, deg = Math.PI / 180;
  // Turn a point in an object's own space into world [x, z].
  const local = (o, x, z) => { const s = o.s || 1; return [o.x + (x * Math.cos(o.ry) + z * Math.sin(o.ry)) * s, o.z + (z * Math.cos(o.ry) - x * Math.sin(o.ry)) * s]; };

  function build() {
    const group = new THREE.Group(), out = { group, smoke: [], lamps: [], hens: [], plants: [], local }, ground = Ter.build(); out.ground = ground; group.add(ground.mesh); G.reseed(5);
    // Far things use one detail tier less than near ones.
    const mesh = (parts, { far = false, base = null, jitter } = {}) => { const m = G.solid(G.tiered(t => G.merge(parts, far ? Math.max(0, t - 1) : t, { ground: base, jitter }))); group.add(m); return m; };
    const glow = parts => { if (parts.length) { for (const p of parts) { const e = p.m.elements; out.lamps.push({ x: e[12], y: e[13], z: e[14] }); } const m = G.solid(G.model(parts), G.mats.glow, false); m.receiveShadow = false; group.add(m); } };
    const props = [], prop = (parts, x, z, turn = 0, s = 1) => props.push(...place(parts, { x, y: Ter.height(x, z), z, ry: turn * deg, s }));

    // Put up a building. boxes: solid areas in its own space as [x, z, width, depth, height].
    function raise(name, kit, boxes, far) {
      const o = L.buildings[name] || L[name], t = { x: o.x, y: name === 'bridge' ? 0 : Ter.height(o.x, o.z), z: o.z, ry: o.ry || 0, s: o.s || 1 }; Village.Arch.placeKit({ solid: kit.solid, glow: kit.glow, smoke: kit.smoke }, t); const m = mesh(kit.solid, { far, base: name === 'bridge' ? null : t.y }); m.name = name; glow(kit.glow);
      for (const p of kit.smoke) { const e = p.m.elements; out.smoke.push({ x: e[12], y: e[13], z: e[14], size: far ? 0.8 : 1 }); } for (const [x, z, w, d, h] of boxes) { const [a, b] = local(t, x, z); Nav.box(a, b, w * t.s, d * t.s, t.ry, h * t.s); } return t;
    }
    // ---------- buildings ----------
    const tavern = raise('tavern', B.tavern(), [[0, 0, 5.4, 3.5, 5.6], [0.15, 1.95, 1.2, 0.5, 0.5]]), bakery = raise('bakery', B.bakery(), [[0, 0, 4.3, 3.6, 4], [-0.62, 1.95, 2.1, 0.7, 1], [-1.0, 2.55, 0.9, 0.65, 0.5], [-0.12, 2.6, 0.8, 0.65, 0.5], [-1.75, 2.75, 0.6, 0.6, 0.6], [-2.25, 2.0, 0.7, 0.65, 0.8], [-2.65, 1.1, 0.65, 0.65, 0.8], [2.2, 1.75, 0.72, 0.62, 0.9], [2.55, 2.4, 0.62, 0.52, 0.4]]);
    const forge = B.smithy(), smithy = raise('smithy', forge, [...[-1.65, 1.65].flatMap(x => [-1.5, 1.5].map(z => [x, z, 0.4, 0.4, 2.4])), [-0.62, -0.8, 1.65, 1.5, 3.2], [0.95, -0.85, 0.9, 0.55, 0.9]]); { const [x, z] = local(smithy, forge.fire.x, forge.fire.z); out.fire = { x, y: smithy.y + forge.fire.y, z, ry: smithy.ry }; }
    const stall = raise('stall', B.stall({ d: 2.1 }), [[0, 0.95, 2.8, 0.7, 1.1], [0, -0.76, 2.4, 0.55, 0.8], [1.9, 1.0, 0.85, 0.65, 0.5], [2.07, -0.5, 0.9, 0.7, 0.5], [1.9, -1.4, 0.8, 0.8, 0.9], [1.25, -1.8, 0.65, 0.65, 0.8], [-1.35, 1.05, 0.16, 0.16, 2], [-1.35, -1.05, 0.16, 0.16, 2]]);
    const mill = B.windmill(), windmill = raise('windmill', mill, []); Nav.circle(windmill.x, windmill.z, 1.36 * windmill.s, 4.6 * windmill.s); { const [x, z] = local(windmill, mill.hub.x, mill.hub.z), pivot = new THREE.Group(), blades = G.solid(G.model(mill.blades)); pivot.position.set(x, windmill.y + mill.hub.y * windmill.s, z); pivot.scale.setScalar(windmill.s); pivot.rotation.y = windmill.ry; pivot.add(blades); group.add(pivot); out.blades = blades; }
    const coop = raise('coop', B.coop(), [[0, 0, 1.25, 1.15, 1.6], [0, 0.85, 0.45, 0.7, 0.3]]);
    const HOMES = { blue: { roof: '#4679b8', cross: { w: 4.7, d: 2.3 }, chimney: [-0.95, -0.9], w: 3.1, d: 3.8 }, red: { roof: '#cc4f42', chimney: [-0.95, -0.7] }, rose: { roof: '#cf5a50', chimney: [0.95, -0.6], smoke: false }, green: { roof: '#4f9d5e', chimney: [0.95, -0.6], w: 3.4 } }, homes = {};
    for (const [k, opts] of Object.entries(HOMES)) homes[k] = raise(k, B.cottage(opts), [[0, 0, (opts.w || 3.3) + 0.3, (opts.d || 3.6) + 0.3, 3.4], ...(opts.cross ? [[0, -0.75, 4.4, 2.6, 3.4]] : [])], true);
    const fount = B.fountain({ r: L.fountain.r }), fountain = raise('fountain', fount, []); Nav.circle(fountain.x, fountain.z, L.fountain.r + 0.34, 0.6); Nav.circle(fountain.x, fountain.z, 0.8, 1.9); out.fountain = { ...fount.water, x: fountain.x, y: fountain.y, z: fountain.z };
    const span = B.bridge({ length: L.bridge.length, w: L.bridge.w }), bridge = raise('bridge', span, [-1, 1].map(s => [s * (span.width / 2 - 0.02), 0, 0.3, span.length + 0.2, 1.4])); Nav.deck(bridge.x, bridge.z, bridge.ry, span.width - 0.3, span.length + 0.5, v => span.deck(v) + 0.02);

    // ---------- plaza: rings of curved cobbles ----------
    const paving = [], rings = 9, r0 = 1.25, r1 = L.plaza.r; for (let k = 0; k < rings; k++) {
      const a = r0 + (r1 - r0) * k / rings, b = r0 + (r1 - r0) * (k + 1) / rings, n = Math.round(Math.PI * (a + b) / 0.56), cuts = Array.from({ length: n }, (_, i) => (i + range(-0.17, 0.17)) / n * 6.2832 + k); for (let i = 0; i < n; i++) {
        const u = cuts[i], v = i === n - 1 ? cuts[0] + 6.2832 : cuts[i + 1], m = (u + v) / 2, r = (a + b) / 2, x = L.plaza.x + Math.cos(m) * r, z = L.plaza.z + Math.sin(m) * r; if (Math.hypot(x - L.fountain.x, z - L.fountain.z) < L.fountain.r - 0.05) continue;
        const gap = 0.018, e = gap / r, R1 = b - gap - (k === rings - 1 ? range(0, 0.12) : 0), stone = G.plate(pick(C.cobble), s => { const A = u + e - m, Z = v - e - m; s.absarc(-r, 0, R1, A, Z, false); s.absarc(-r, 0, a + gap, Z, A, true); s.closePath(); }, 0.12, { bevel: 0.028 }); stone.jitter = 0.09; paving.push(...place(place([stone], { rx: -Math.PI / 2 }), { x, y: 0.0 + range(-0.01, 0.012), z, ry: -m }));
      }
    } const plaza = mesh(paving); plaza.castShadow = false; plaza.name = 'plaza';

    // ---------- props ----------
    for (const f of L.fences) { props.push(...P.fence(f, Ter.height)); f.slice(1).forEach((p, i) => Nav.wall(f[i], p)); }
    const solidBox = (x, z, w, d, turn, h) => Nav.box(x, z, w, d, turn * deg, h);
    for (const [x, z, a] of L.benches) { prop(P.bench(), x, z, a); solidBox(x, z, 1.3, 0.36, a, 0.4); } for (const [x, z, colors] of L.planters) { prop(P.planter(colors), x, z); Nav.circle(x, z, 0.34, 0.8); } for (const [x, z, a] of L.tables) { prop(P.picnicTable(), x, z, a); solidBox(x, z, 1.5, 1.4, a, 0.7); }
    { const [x, z, a] = L.signpost; prop(P.signpost(), x, z, a); Nav.circle(x, z, 0.14, 1.9); } for (const [x, z, a] of L.lamps) { const l = P.lampPost(), t = { x, y: Ter.height(x, z), z, ry: a * deg }; props.push(...place(l.solid, t)); glow(place(l.glow, t)); Nav.circle(x, z, 0.14, 2); }
    for (const [x, z] of L.barrels) { prop(P.barrel(), x, z, range(0, 90)); Nav.circle(x, z, 0.33, 0.8); } for (const [x, z, s, a] of L.crates) { prop(P.crate({ w: s, h: s * 0.85, d: s }), x, z, a); solidBox(x, z, s, s, a, s); } for (const [x, z] of L.pots) { prop(P.pot(C.petals), x, z); Nav.circle(x, z, 0.18, 0.4); }
    const T = L.smithyTools; prop(P.anvil(), ...T.anvil); solidBox(T.anvil[0], T.anvil[1], 0.7, 0.4, T.anvil[2], 0.6); prop(P.workbench(), ...T.bench); solidBox(T.bench[0], T.bench[1], 1.25, 0.65, T.bench[2], 0.7); prop(P.swordRack(), ...T.rack); solidBox(T.rack[0], T.rack[1], 1.5, 0.6, T.rack[2], 1);

    // ---------- fields ----------
    const crops = { cabbage: [], cabbageDark: [], carrot: [] }; for (const f of L.fields) for (let r = 0; r < f.rows; r++) {
      const v = (r + 0.5) / f.rows * f.d - f.d / 2, [mx, mz] = local(f, 0, v); const soil = G.lump(C.soil, 0, 0, 0, f.w * 0.54, 0.1, f.d / f.rows * 0.36, undefined, { rough: 0.05, id: r }); props.push(...place([soil], { x: mx, y: Ter.height(mx, mz) + 0.02, z: mz, ry: f.ry }));
      for (let c = 0; c < f.cols; c++) { const [x, z] = local(f, (c + 0.5) / f.cols * f.w - f.w / 2 + range(-0.06, 0.06), v + range(-0.05, 0.05)), kind = f.crop === 'mixed' ? (c === 0 || (c === 1 && r) ? 'carrot' : 'cabbage') : f.crop, list = kind === 'cabbage' ? crops[(r + c) % 3 ? 'cabbage' : 'cabbageDark'] : crops.carrot; list.push({ x, y: Ter.height(x, z) + 0.1, z, ry: range(0, 6.28), s: kind === 'carrot' ? range(1.3, 1.65) : range(1.15, 1.45) }); }
    }
    const inst = (shape, spots, mat, shadow, scatter = false) => { if (!spots.length) return null; const m = G.instanced(shape, spots, mat, shadow); if (scatter) out.plants.push({ mesh: m, all: spots.length }); group.add(m); return m; };
    inst(G.model(P.cabbage()), crops.cabbage); inst(G.model(P.cabbage('#5fae43')), crops.cabbageDark); inst(G.model(P.carrotTop()), crops.carrot);

    // ---------- trees, bushes and rocks ----------
    const spot = (x, z, s, more) => ({ x, y: Ter.height(x, z) - 0.03, z, s, ry: range(0, 6.28), ...more }), leaf = G.mats.foliage;
    for (const kind of [0, 1]) { const t = N.tree(kind), s = L.trees.filter(q => q[3] === kind).map(([x, z, k]) => { Nav.circle(x, z, 0.3 * k, 1.6 * k); return spot(x, z, k, { tint: range(0.93, 1.06) }); }); inst(t.trunk, s); inst(t.leaves, s, leaf); }
    { const t = N.pine(), s = L.pines.map(([x, z, k]) => { Nav.circle(x, z, 0.35 * k, 2.5); return spot(x, z, k); }); inst(t.trunk, s); inst(t.leaves, s, leaf); }
    const PETALS = { white: ['#ffffff', '#fff3c4'], pink: ['#f58fb8', '#fbc4d8'], red: ['#ee5f7c', '#f78aa0'] }; for (const color of ['', 'white', 'pink', 'red']) inst(N.bush(color ? { flowers: 7, petals: PETALS[color] } : { light: '#6fae45', dark: '#377a36' }), L.bushes.filter(q => q[3] === color).map(([x, z, k]) => { Nav.circle(x, z, 0.52 * k, 0.6 * k); return spot(x, z, k); }), leaf);
    for (const id of [0, 1, 2]) inst(N.rock(id), L.rocks.filter((_, i) => i % 3 === id).map(([x, z, k]) => { Nav.circle(x, z, 0.5 * k, 0.6 * k); return spot(x, z, k, { y: Math.max(Ter.height(x, z), L.water - 0.18) - 0.06 }); }));
    inst(N.lily(), L.lilies.flatMap(([x, z]) => [[0, 0, 1], [0.42, 0.2, 0.7]].map(([a, b, s]) => ({ x: x + a, y: L.water + 0.03, z: z + b, s: s * 1.15, ry: range(0, 6.28) }))), leaf, false);
    Nav.build();

    // ---------- scattered plants and stones ----------
    G.reseed(31); const open = (x, z, r = 0.12) => Ter.bare(x, z) < 0.3 && Ter.bank(x, z) > 0.28 && Nav.onDeck(x, z) === null && !Nav.hits(x, z, r);
    const scatter = (n, test, make, x0 = -19, x1 = 19, z0 = -30, z1 = 14) => { const list = []; for (let i = 0; i < n * 14 && list.length < n; i++) { const x = range(x0, x1), z = range(z0, z1); if (test(x, z)) list.push(make(x, z)); } return list; }, near = (x, z) => G.rand() < Math.min(1, 1.25 - Math.hypot(x, z + 3) / 30);
    const tint = () => range(0.88, 1.1), tuft = (x, z) => spot(x, z, range(0.7, 1.15), { tint: tint() });
    // Tufts gather in patches, along path edges and around solid things; a long fringe hangs over the banks.
    const patch = (x, z) => Math.sin(x * 1.1 + Math.sin(z * 0.9) * 2) * Math.sin(z * 1.3 + Math.sin(x * 0.7) * 2); inst(N.grass(), scatter(2900, (x, z) => open(x, z) && near(x, z) && (patch(x, z) > 0.32 || Ter.bare(x + 0.28, z) > 0.4 || Ter.bare(x - 0.28, z) > 0.4 || Ter.bare(x, z - 0.28) > 0.4 || Nav.hits(x, z, 0.4) || G.rand() < 0.07), tuft), leaf, false, true);
    inst(N.grass({ n: 8, h: 0.27, spread: 0.16, light: '#97c656', dark: '#558f38' }), [...scatter(800, (x, z) => { const b = Ter.bank(x, z); return b > 0.16 && b < 0.5 && Nav.onDeck(x, z) === null && !Nav.hits(x, z, 0.1) && Ter.bare(x, z) < 0.3 && x > -20; }, (x, z) => spot(x, z, range(0.8, 1.25), { tint: tint() }), -20, 10, -1, 14), ...scatter(300, (x, z) => { const e = Ter.edge(x, z); return e > -0.02 && e < 0.3 && z > -6.8 && x < 17 && Ter.bare(x, z) < 0.3; }, (x, z) => spot(x, z, range(0.75, 1.15), { tint: tint() }), 4, 18, -7, 2)], leaf, false, true);
    for (const [color, n] of [['#ffffff', 90], ['#ffe04d', 60], ['#f7b7d4', 34]]) inst(N.wildflower(color), scatter(n, (x, z) => open(x, z, 0.2) && patch(z, x) > 0.35, (x, z) => spot(x, z, range(0.8, 1.2))), leaf, false, true);
    const EARTHY = ['#b9a68a', '#a39a8c', '#c9b595', '#938b82'], BED = ['#8d8266', '#a3987c', '#6f7a72', '#b5a27a', '#7c6f58', '#93a096'];
    inst(N.pebble(), scatter(420, (x, z) => Ter.bare(x, z) > 0.8 && Math.hypot(x - L.plaza.x, z - L.plaza.z) > L.plaza.r + 0.2 && !Nav.hits(x, z, 0.1) && Nav.onDeck(x, z) === null && !L.fields.some(f => Math.hypot(x - f.x, z - f.z) < 2.6), (x, z) => { const s = range(0.05, 0.2); return spot(x, z, s, { y: Ter.height(x, z) - s * 0.12, sy: 0.45, color: pick(EARTHY) }); }), undefined, false, true);
    inst(N.pebble(), scatter(950, (x, z) => Ter.bank(x, z) < -0.12, (x, z) => { const s = range(0.07, 0.24); return spot(x, z, s, { y: Ter.height(x, z) + s * 0.1, color: pick(BED) }); }, -18, 7, -1, 14), undefined, false, true);
    const propMesh = mesh(props); propMesh.name = 'props';

    // ---------- hens ----------
    const hen = P.chicken(), body = G.model(hen.body), head = G.model(hen.head); for (const [x, z, a] of L.hens) { const g = new THREE.Group(), h = new THREE.Group(); g.position.set(x, Ter.height(x, z), z); g.rotation.y = a; g.scale.setScalar(1.15); h.position.set(0, 0.27, 0.12); h.add(G.solid(head)); g.add(G.solid(body), h); group.add(g); out.hens.push({ body: g, head: h }); }

    // ---------- named locations ----------
    // work: where staff stand, beside or behind the place customers use.
    const door = (o, x, z, gap = 0.75) => ({ anchor: local(o, x, z), access: local(o, x, z + gap), facing: o.ry + Math.PI }), at = o => [o.x, o.z];
    Loc.register({ id: 'loc.plaza', type: 'plaza', name: 'Village plaza', at: [L.plaza.x, L.plaza.z], anchor: [0, 2.7], facing: Math.PI, work: { at: [4.45, -2.3], facing: -20 * deg } }); Loc.register({ id: 'loc.fountain', type: 'fountain', name: 'Fountain', at: at(L.fountain), anchor: [-1.35, 1.35], facing: 135 * deg });
    Loc.register({ id: 'loc.bakery', type: 'bakery', name: 'Bakery', at: at(bakery), ...door(bakery, 1.15, 2.55, 0.5), work: { at: [-2.85, -3.75], facing: 30 * deg } }); Loc.register({ id: 'loc.forge', type: 'forge', name: 'Forge', at: at(smithy), anchor: [-7.3, -0.3], facing: 225 * deg, work: { at: [-8.35, -1.62], facing: 20 * deg } }); Loc.register({ id: 'loc.tavern', type: 'tavern', name: 'Tavern', at: at(tavern), ...door(tavern, 0.15, 2.6), work: { at: [2.35, -6.05], facing: 35 * deg } });
    Loc.register({ id: 'loc.market_stall', type: 'market_stall', name: 'Market stall', at: at(stall), ...door(stall, 0, 1.75, 0.2), work: { at: local(stall, -0.2, 0.36), facing: -60 * deg } }); Loc.register({ id: 'loc.farm', type: 'farm', name: 'Farm', at: [L.fields[1].x, L.fields[1].z], anchor: [10.1, -3.95], facing: -100 * deg, work: { at: [10.05, -4.2], facing: -90 * deg } }); Loc.register({ id: 'loc.mill', type: 'mill', name: 'Windmill', at: at(windmill), ...door(windmill, 0, 1.85, 0.4) });
    for (const [k, name] of [['blue', 'Blue cottage'], ['red', 'Red cottage'], ['rose', 'Rose cottage'], ['green', 'Green cottage']]) Loc.register({ id: `loc.residence.${k}`, type: 'residence', name, at: at(homes[k]), ...door(homes[k], 0, 2.7, 0.5) }); Loc.register({ id: 'loc.bridge', type: 'bridge', name: 'Stone bridge', at: at(bridge), anchor: at(bridge), facing: bridge.ry + Math.PI / 2 });
    out.places = { tavern, bakery, smithy, stall, windmill, coop, homes, bridge }; return out;
  }
  return { build, local };
})();
