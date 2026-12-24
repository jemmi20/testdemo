// Building pieces: walls, frames, roofs, doors, windows, chimneys, balconies.
// Wall pieces are made facing +z with x along the wall, then hung on a side
// with onWall(). A building collects solid parts, glowing parts and smoke spots.
Village.Arch = (() => {
  const G = Village.Geo, C = Village.Colors, Props = Village.Props, { box, beam, cyl, ball, lump, plate, poly, arch, archRing, ringPlate, bow, place, pick, range } = G;

  const kit = () => ({ solid: [], glow: [], smoke: [] });
  const spot = (x, y, z) => G.part(null, null, [x, y, z]);
  const add = (b, ...lists) => { for (const l of lists) if (Array.isArray(l)) b.solid.push(...l); else for (const k in l) b[k].push(...l[k]); return b; };
  const placeKit = (b, t) => { for (const k in b) place(b[k], t); return b; };
  const SIDES = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 };
  // Hang wall pieces on one side of a w by d box.
  function onWall(piece, side, w, d, x = 0, y = 0, out = 0) {
    const a = SIDES[side], deep = (side === 'front' || side === 'back' ? d : w) / 2 + out, t = { x: Math.sin(a) * deep + Math.cos(a) * x, y, z: Math.cos(a) * deep - Math.sin(a) * x, ry: a };
    return Array.isArray(piece) ? place(piece, t) : placeKit(piece, t);
  }

  // ---------- roofs ----------
  // The ridge runs along x. span is eave to eave, rise is eave to ridge. curve
  // hollows the slope, lift raises the ridge ends like an old sagging roof.
  function roofShape({ length, span, rise, curve = 0.1, lift = 0.2 }) {
    const at = (u, v, s) => [(u - 0.5) * length, rise * (1 - v - curve * Math.sin(Math.PI * v)) + lift * (2 * u - 1) ** 2, s * v * span / 2];
    // Height of the underside above the eave, at distance z from the ridge line.
    const under = z => rise * (1 - Math.abs(z) / (span / 2) - curve * Math.sin(Math.PI * Math.min(1, Math.abs(z) / (span / 2))));
    return { at, under, length, span, rise, lift };
  }
  const TILE = {
    round: (w, l) => s => { s.moveTo(-w / 2, 0); s.lineTo(-w / 2, -l * 0.7); s.quadraticCurveTo(-w * 0.42, -l, 0, -l); s.quadraticCurveTo(w * 0.42, -l, w / 2, -l * 0.7); s.lineTo(w / 2, 0); s.closePath(); },
    slate: (w, l) => s => { s.moveTo(-w / 2, 0); s.lineTo(-w / 2, -l * 0.9); s.quadraticCurveTo(-w * 0.45, -l, -w * 0.3, -l); s.lineTo(w * 0.3, -l); s.quadraticCurveTo(w * 0.45, -l, w / 2, -l * 0.9); s.lineTo(w / 2, 0); s.closePath(); },
    thatch: (w, l, k) => s => { s.moveTo(-w / 2, 0); const n = 6; s.lineTo(-w / 2, -l * 0.86); for (let i = 0; i < n; i++) { const h = Math.abs(Math.sin((i + 1) * 12.9 + k * 4.1)); s.lineTo(-w / 2 + (i + 0.5) * w / n, -l * (0.93 + h * 0.1)); if (i < n - 1) s.lineTo(-w / 2 + (i + 1) * w / n, -l * (0.84 + h * 0.05)); } s.lineTo(w / 2, -l * 0.86); s.lineTo(w / 2, 0); s.closePath(); },
  };
  function roof(shape, { style = 'round', color, row = 0.34, col = 0.34, trim = C.beam, ridge = 'beam', boards = true, thick } = {}) {
    const P = [], { at, length, span, rise } = shape, slope = Math.hypot(span / 2, rise), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), base = new THREE.Color(color), t = thick || (style === 'thatch' ? 0.13 : 0.055);
    const rows = style === 'plank' ? 1 : Math.round(slope / row), cols = Math.round(length / col), wide = length / cols, long = slope / rows * (style === 'plank' ? 1.02 : 1.42);
    for (const s of [-1, 1]) for (let r = 0; r < rows; r++) for (let c = 0; c < cols + (r % 2 && style !== 'plank' ? 1 : 0); c++) {
      let u = (c + 0.5 - (r % 2 && style !== 'plank' ? 0.5 : 0)) / cols; const half = u < 0.001 || u > 0.999; if (half) u = u < 0.5 ? 0.25 / cols : 1 - 0.25 / cols;
      const top = G.vec(at(u, r / rows, s)), low = G.vec(at(u, Math.min(1, (r + 1) / rows), s)), w = (half ? wide / 2 : wide) * 0.97, k = (c * 7 + r * 3) % 5;
      Y.copy(top).sub(low).normalize(); X.set(s, 0, (G.vec(at(Math.min(1, u + 0.01), r / rows, s)).z - top.z)).setY(s * (at(Math.min(1, u + 0.01), 0, s)[1] - at(Math.max(0, u - 0.01), 0, s)[1]) / (length * 0.02)).normalize(); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
      const tone = 1 + range(-0.1, 0.1), tint = style === 'thatch' ? pick([C.straw, C.strawLight]) : style === 'plank' ? pick([C.plank, C.plankDark, C.beam]) : '#' + base.clone().multiplyScalar(tone).getHexString();
      let p; if (style === 'plank') { p = box(tint, 0, -long / 2, 0, w, long, t * 1.3); } else p = plate(tint, TILE[style](w, long, k), t, { key: `${style}${w.toFixed(3)},${long.toFixed(3)},${style === 'thatch' ? k : 0}`, bevel: 0.016 });
      const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(top.addScaledVector(Z, 0.05)); p.m.premultiply(new THREE.Matrix4().makeRotationX(style === 'plank' ? 0 : -0.07)).premultiply(m); P.push(p);
    }
    // Boarding under the tiles, so no light leaks through.
    const seg = 6; for (let i = 0; i < seg; i++) { const u = (i + 0.5) / seg, n = 6, over = [], under = []; for (let k = -n; k <= n; k++) { const q = at(u, Math.abs(k) / n, Math.sign(k) || 1); over.push([q[2], q[1] + 0.015]); under.unshift([q[2] * 0.985, q[1] - 0.09]); } P.push(...place([plate(C.beamDark, poly([...over, ...under]), length / seg + 0.01, { bevel: 0 })], { ry: -Math.PI / 2, x: at(u, 0, 1)[0] }).map(p => { p.m.multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); return p; })); }
    if (boards) for (const u of [0, 1]) for (const s of [-1, 1]) { const n = 5; for (let i = 0; i < n; i++) { const a = at(u, i / n, s), b = at(u, Math.min(1, (i + 1.12) / n), s); if (i === n - 1) { b[1] -= 0.02; } P.push(beam(trim, a, b, 0.13, 0.25)); } }
    const n = 7, o = u => { const q = at(Math.max(0, Math.min(1, u)), 0, 1); return [(u - 0.5) * length, q[1] + (ridge === 'beam' ? 0.09 : 0.05), 0]; };
    if (ridge === 'beam') for (let i = 0; i < n; i++) P.push(beam(trim, o((i - (i ? 0.04 : 0.35)) / n), o((i + 1 + (i === n - 1 ? 0.35 : 0.04)) / n), 0.24, 0.2, 0.06));
    else { const m = Math.round(length / 0.42); for (let i = 0; i < m; i++) { const a = G.vec(o(i / m - (i ? 0.005 : 0.02))), b = G.vec(o((i + 1) / m + 0.012)), l = a.distanceTo(b); P.push(...place([cyl('#' + base.clone().multiplyScalar(range(0.86, 1.02)).getHexString(), 0, 0, 0, 0.135, 0.15, l, 12)], { rz: Math.PI / 2 + Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })); } }
    return P;
  }

  // ---------- walls ----------
  // Rough grey blocks around the foot of a w by d building.
  function foundation(w, d, h = 0.42, { out = 0.07, skip = [] } = {}) {
    const P = [box(C.mortar, 0, h / 2 - 0.15, 0, w + 0.04, h + 0.24, d + 0.04)], rows = Math.max(1, Math.round(h / 0.24));
    for (const side in SIDES) { const len = (side === 'front' || side === 'back' ? w : d) + out * 2; for (let r = 0; r < rows; r++) { let x = -len / 2; while (x < len / 2 - 0.02) { let l = Math.min(range(0.3, 0.55), len / 2 - x); if (len / 2 - x - l < 0.16) l = len / 2 - x; const m = x + l / 2, step = h / rows; if (!skip.some(k => k[0] === side && Math.abs(m - k[1]) < k[2])) P.push(...onWall([box(pick(C.stone), 0, 0, 0, l - 0.025, step - 0.02 + (r === rows - 1 ? range(-0.03, 0.05) : 0), 0.16 + range(0, 0.04), undefined, 0.05)], side, w, d, m, step * (r + 0.5), 0.02)); x += l; } } } return P;
  }
  // Timber posts and rails for one wall. braces: list of [x, dir] curved struts.
  function frame(len, h, { posts = [], rails = [1], braces = [], t = 0.17, color = C.beam, base = 0 } = {}) {
    const P = []; for (const x of [-len / 2 + t * 0.3, len / 2 - t * 0.3, ...posts]) P.push(box(color, x, h / 2, 0.02, t, h, t * 0.8)); for (const y of rails) P.push(box(color, 0, y * h - (y === 1 ? t / 2 : 0) + (y === 0 ? base : 0), 0.03, len + 0.04, t, t * 0.8));
    for (const [x, dir, y0 = 0.1, y1 = 0.92, reach = 0.55] of braces) P.push(...place([bow(color, [x, h * y0], [x + dir * reach * 0.15, h * (y0 + y1) / 2 + 0.12], [x + dir * reach, h * y1], t * 0.72, t * 0.6)], { z: 0.02 })); return P;
  }
  // Worn patches where bricks show through the plaster.
  const patches = (len, h, n, color) => Array.from({ length: n }, () => { const w = range(0.18, 0.34); return box(color, range(-len * 0.42, len * 0.42), range(h * 0.3, h * 0.85), 0.003, w, range(0.09, 0.14), 0.03, [0, 0, range(-0.05, 0.05)], 0.012); });
  // Triangular wall under each end of the roof; shape comes from roofShape().
  const gable = (shape, d, thick = 0.14) => { const n = 7, p = [[-d / 2, -0.02]]; for (let i = -n; i <= n; i++) { const z = i / n * d / 2; p.push([z, shape.under(z) + shape.lift * 0.75 - 0.05]); } p.push([d / 2, -0.02]); return p.length ? { pts: p, thick } : null; };
  const gableParts = (shape, w, d, color, side) => onWall([plate(color, poly(gable(shape, d).pts), 0.14, { bevel: 0 })], side, w - 0.14, d);
  // Plaster box with a gable at each end. y is where the walls start.
  function body({ w, d, h, y = 0, color = C.plaster, shape, drop = 0 }) { const P = [box(color, 0, y + h / 2, 0, w, h, d, undefined, 0.03)]; if (shape) for (const s of ['left', 'right']) P.push(...place(gableParts(shape, w, d, color, s), { y: y + h - drop })); P.forEach(p => { p.jitter = 0; }); return P; }

  // ---------- openings ----------
  function door({ w = 0.78, h = 1.45, surround = 'wood', color = C.door, porthole = false, steps = 1 } = {}) {
    const P = [plate(color, arch(w, h), 0.1)]; for (let i = 1; i < 4; i++) { const x = -w / 2 + i * w / 4, top = h - w / 2 + Math.sqrt(Math.max(0, w * w / 4 - x * x)); P.push(box(C.beamDark, x, top / 2, 0.052, 0.022, top - 0.04, 0.012)); }
    if (surround === 'wood') P.push(...place([plate(C.beam, archRing(w, h, 0.11), 0.2)], { z: 0.03 }));
    else { const tint = surround === 'brick' ? ['#c9764a', '#d98a58', '#b96a42'] : C.stone, r = w / 2 + 0.08, side = Math.round((h - w / 2) / 0.24), top = 9; for (let i = 0; i < side; i++) for (const s of [-1, 1]) P.push(box(pick(tint), s * r, (i + 0.5) * (h - w / 2) / side, 0.04, 0.18, (h - w / 2) / side - 0.015, 0.2)); for (let i = 0; i < top; i++) { const a = (i + 0.5) / top * Math.PI; P.push(...place([box(pick(tint), 0, 0, 0, r * Math.PI / top - 0.012, 0.18, 0.2)], { x: Math.cos(a) * r, y: h - w / 2 + Math.sin(a) * r, z: 0.04, rz: a - Math.PI / 2 })); } }
    for (const y of [h * 0.26, h * 0.62]) P.push(box(C.iron, -w * 0.12, y, 0.065, w * 0.68, 0.055, 0.02, undefined, 0.008)); P.push(ball(C.iron, w * 0.33, h * 0.42, 0.09, 0.045), cyl(C.iron, w * 0.33, h * 0.42, 0.06, 0.065, 0.065, 0.02, 10, [Math.PI / 2, 0, 0]));
    if (porthole) P.push(...place([plate(C.beam, ringPlate(0.13, 0.06), 0.06), cyl(C.glass, 0, 0, 0, 0.14, 0.14, 0.03, 16, [Math.PI / 2, 0, 0])], { y: h * 0.68, z: 0.07 }));
    for (let i = 0; i < steps; i++) P.push(box(pick(C.stone), 0, -0.02 - i * 0.13, 0.2 + i * 0.17, w + 0.4 + i * 0.12, 0.15, 0.34, undefined, 0.05)); return P;
  }
  // kind: square, arch or round. lattice gives diamond leading.
  function window_({ w = 0.5, h = 0.6, kind = 'square', lattice = false, box: flowerBox = false, shutters = null, frameColor = C.beam, sill = true } = {}) {
    const P = [], t = 0.075;
    if (kind === 'round') { const r = w / 2; P.push(cyl(C.glass, 0, 0, 0, r, r, 0.05, 20, [Math.PI / 2, 0, 0]), ...place([plate(frameColor, ringPlate(r - 0.02, t), 0.13)], { z: 0.03 }), box(frameColor, 0, 0, 0.04, 0.045, w, 0.05), box(frameColor, 0, 0, 0.04, w, 0.045, 0.05)); return P; }
    P.push(place([plate(C.glass, kind === 'arch' ? arch(w, h) : poly([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]]), 0.05)], { y: -h / 2 })[0], box(C.glassLight, -w * 0.22, h * 0.12, 0.024, w * 0.2, h * 0.3, 0.012, [0, 0, 0.2], 0.004));
    if (kind === 'arch') P.push(...place([plate(frameColor, archRing(w, h, t), 0.14)], { y: -h / 2, z: 0.03 })); else for (const s of [-1, 1]) P.push(box(frameColor, s * (w / 2 + t / 2), 0, 0.04, t * 1.1, h + t * 2, 0.14), box(frameColor, 0, s * (h / 2 + t / 2), 0.045, w + t * 2.6, t * 1.1, 0.14));
    if (lattice) { const n = 3, clip = (a, b) => beam(C.iron, [a[0], a[1], 0.045], [b[0], b[1], 0.045], 0.018); for (let i = -n; i <= n; i++) for (const s of [-1, 1]) { const c = i * w / n * 1.05, pts = []; for (const [x, y] of [[-w / 2, (-w / 2 - c) * s * 1.2], [w / 2, (w / 2 - c) * s * 1.2]]) pts.push([x, y]); const [a, b] = pts, cut = (p, q) => { if (Math.abs(p[1]) <= h / 2) return p; const y = Math.sign(p[1]) * h / 2, k = (y - p[1]) / (q[1] - p[1]); return [p[0] + (q[0] - p[0]) * k, y]; }; if (Math.min(a[1], b[1]) < h / 2 && Math.max(a[1], b[1]) > -h / 2) { const A = cut(a, b), B = cut(b, a); if (Math.hypot(A[0] - B[0], A[1] - B[1]) > 0.05) P.push(clip(A, B)); } } }
    else P.push(box(frameColor, 0, 0, 0.035, 0.045, h, 0.05), box(frameColor, 0, h * (kind === 'arch' ? 0 : 0.02), 0.035, w, 0.045, 0.05));
    if (sill) P.push(box(frameColor, 0, -h / 2 - 0.1, 0.09, w + 0.3, 0.075, 0.24));
    if (shutters) for (const s of [-1, 1]) { const x = s * (w * 0.75 + t); P.push(box(shutters, x, 0, 0.06, w * 0.5, h + 0.08, 0.06), box(shutters, x, h * 0.28, 0.1, w * 0.5, 0.06, 0.04), box(shutters, x, -h * 0.28, 0.1, w * 0.5, 0.06, 0.04)); }
    if (flowerBox) { P.push(box(C.plankDark, 0, -h / 2 - 0.14, 0.2, w + 0.26, 0.17, 0.24)); for (let i = 0; i < 3; i++) P.push(...place(Props.flowers({ r: 0.16, n: 6 }), { x: (i - 1) * (w + 0.1) / 3, y: -h / 2 - 0.08, z: 0.21 })); }
    return P;
  }
  // Square chimney of stone courses. The top is at y = h.
  function chimney({ w = 0.6, h = 1.6, colors = C.stone, cap = C.stone[2], plaster = null } = {}) {
    const b = kit(), rows = Math.round(h / 0.26); b.solid.push(box(plaster || C.mortar, 0, h / 2, 0, w * 0.94, h, w * 0.94));
    if (!plaster) for (let r = 0; r < rows; r++) for (const side in SIDES) { const split = r % 2 ? [0.55, 0.45] : [0.4, 0.6]; let x = -w / 2; for (const q of split) { b.solid.push(...onWall([box(pick(colors), 0, 0, 0, w * q - 0.02, h / rows - 0.02, 0.1, undefined, 0.035)], side, w, w, x + w * q / 2, (r + 0.5) * h / rows, -0.03)); x += w * q; } }
    else b.solid.push(...['front', 'left', 'right'].flatMap(s => onWall(patches(w, h, 3, '#d9b173'), s, w * 0.94, w * 0.94)));
    for (const s of [-1, 1]) b.solid.push(box(cap, s * w * 0.42, h, 0, w * 0.34, 0.2, w * 1.2, undefined, 0.05), box(cap, 0, h, s * w * 0.42, w * 0.6, 0.2, w * 0.34, undefined, 0.05)); b.solid.push(box('#2e2a2a', 0, h + 0.03, 0, w * 0.55, 0.06, w * 0.55)); b.smoke.push(spot(0, h + 0.1, 0)); return b;
  }
  function balcony({ w = 1.7, d = 0.62, h = 0.52 } = {}) {
    const P = []; for (let i = 0; i < 4; i++) P.push(box(pick([C.plank, C.plankDark]), 0, 0, d * (i + 0.5) / 4, w, 0.09, d / 4 - 0.01)); P.push(box(C.beam, 0, -0.06, d, w + 0.12, 0.17, 0.12), box(C.beam, 0, h, d - 0.02, w + 0.14, 0.1, 0.13));
    const n = Math.round(w / 0.2); for (let i = 1; i < n; i++) P.push(box(C.plank, -w / 2 + i * w / n, h / 2, d - 0.02, 0.065, h, 0.065)); for (const s of [-1, 1]) { P.push(box(C.beam, s * w / 2, h / 2 + 0.03, d - 0.02, 0.13, h + 0.2, 0.13), box(C.beam, s * w / 2, h, d / 2, 0.1, 0.09, d), box(C.beam, s * w / 2, -0.06, d / 2, 0.12, 0.15, d)); for (let i = 1; i < 3; i++) P.push(box(C.plank, s * w / 2, h / 2, i * d / 3, 0.06, h, 0.06)); P.push(...place([bow(C.beam, [0, -0.62], [0.05, -0.2], [d * 0.85, -0.1], 0.11, 0.12)], { x: s * (w / 2 - 0.15), ry: -Math.PI / 2 })); } return P;
  }
  // Lantern on an iron bracket.
  function wallLamp(s = 0.95) { const b = Props.lantern(s); placeKit(b, { y: 0, z: 0.17 }); b.solid.push(box(C.iron, 0, -0.08, 0.02, 0.07, 0.26, 0.04), G.sweep(C.iron, [[0, -0.02, 0.02], [0, 0.07, 0.07], [0, 0.07, 0.15], [0, 0, 0.17]], 0.016)); return { solid: b.solid, glow: b.glow }; }
  // Striped cloth on a slope, with a scalloped front edge. It hangs forward from y = 0.
  function awning({ w = 1.6, out = 0.7, drop = 0.32, stripes = 8, colors = ['#f59a2c', '#fff3dc'], flap = 0.2 } = {}) {
    const P = [], a = Math.atan2(drop, out), l = Math.hypot(out, drop), sw = w / stripes; for (let i = 0; i < stripes; i++) { const c = colors[i % colors.length], x = -w / 2 + (i + 0.5) * sw; P.push(...place([box(c, 0, 0, l / 2, sw + 0.004, 0.035, l, undefined, 0.01)], { x, rx: a }), ...place([plate(c, s => { s.moveTo(-sw / 2, 0.02); s.lineTo(sw / 2, 0.02); s.lineTo(sw / 2, -flap * 0.55); s.quadraticCurveTo(0, -flap * 1.5, -sw / 2, -flap * 0.55); s.closePath(); }, 0.03, { bevel: 0.006 })], { x, y: -drop, z: out })); } return P;
  }

  return { kit, add, spot, placeKit, onWall, roofShape, roof, foundation, frame, patches, body, door, window: window_, chimney, balcony, wallLamp, awning };
})();
