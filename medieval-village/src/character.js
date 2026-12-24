// One chibi character generator. Every villager is the same jointed body with
// different features: hair, hat, clothes, colours and things to carry.
// To add a look, add an entry to HAIR, HATS, WEAR or HELD and name it in a spec.
Village.Character = (() => {
  const G = Village.Geo, C = Village.Colors, P = Village.Props, T = THREE, { box, beam, cyl, ball, lump, turned, sweep, plate, place, bow } = G;
  const BODY = { hip: 0.42, shoulder: [0.2, 0.355], neck: 0.42, upperArm: 0.17, thigh: 0.19 };
  // Part of a lathe shape, for aprons and bibs that wrap the front only.
  const wrap = (color, pts, angle, from = 0) => { const made = {}; return G.part(t => made[t] || (made[t] = (() => { const c = new T.SplineCurve(pts.map(p => new T.Vector2(...p))); return new T.LatheGeometry(c.getPoints(4 + t * 3), 8 + t * 5, from - angle / 2, angle).toNonIndexed(); })()), color); };
  const shade = (hex, k) => '#' + new T.Color(hex).multiplyScalar(k).getHexString();

  // ---------- heads. y = 0 is the neck; the face looks along +z ----------
  function face({ skin, eyes = '#2b1c16', brow = '#5a3a24', mood = 'smile', cheeks = true, age = false }) {
    const H = [ball(skin, 0, 0.34, 0, 0.375, 0.35, 0.345, undefined, 5), ball(shade(skin, 0.94), 0, 0.29, 0.345, 0.028, 0.022, 0.022)]; H.forEach(p => { p.jitter = 0; });
    for (const s of [-1, 1]) { H.push(ball(skin, s * 0.365, 0.3, 0.0, 0.055, 0.075, 0.05)); if (cheeks) H.push(ball('#f49a86', s * 0.215, 0.215, 0.262, 0.05, 0.028, 0.02, [0, s * 0.65, 0]));
      if (mood === 'laugh') H.push(...place([bow(eyes, [-0.05, 0], [0, 0.055], [0.05, 0], 0.022, 0.02)], { x: s * 0.135, y: 0.31, z: 0.327, ry: s * 0.36 })); else H.push(ball(eyes, s * 0.132, 0.315, 0.312, 0.04, 0.064, 0.026, [0, s * 0.38, 0]), ball('#ffffff', s * 0.132 + 0.014, 0.342, 0.337, 0.014, 0.017, 0.008), ball('#ffffff', s * 0.132 - 0.012, 0.293, 0.337, 0.007, 0.009, 0.006));
      const a = mood === 'stern' ? -0.32 : 0.12; H.push(...place([box(brow, 0, 0, 0, 0.095, mood === 'stern' ? 0.034 : 0.022, 0.024, [0, 0, -s * a], 0.01)], { x: s * 0.135, y: mood === 'stern' ? 0.405 : 0.42, z: 0.305, ry: s * 0.38 })); }
    if (mood === 'laugh') H.push(...place([plate('#8f3a33', s => { s.moveTo(-0.07, 0.02); s.lineTo(0.07, 0.02); s.quadraticCurveTo(0.06, -0.06, 0, -0.065); s.quadraticCurveTo(-0.06, -0.06, -0.07, 0.02); }, 0.03)], { y: 0.195, z: 0.31, rx: 0.32 })); else if (mood === 'smile') H.push(...place([bow('#a8493f', [-0.05, 0.012], [0, -0.034], [0.05, 0.012], 0.016, 0.02)], { y: 0.2, z: 0.318, rx: 0.3 }));
    if (age) H.push(...[-1, 1].map(s => ball(shade(skin, 0.9), s * 0.13, 0.255, 0.318, 0.04, 0.008, 0.008))); return H;
  }
  const HAIR = {
    // A rounded cap of hair with a fringe of thick locks.
    bowl: c => [ball(c, 0, 0.43, -0.045, 0.405, 0.315, 0.375, undefined, 5), ball(c, 0, 0.3, -0.14, 0.37, 0.3, 0.27), ...[-0.24, -0.13, -0.01, 0.11, 0.23].map((x, i) => lump(c, x, 0.485 - Math.abs(x) * 0.12, 0.285 - x * x * 1.7, 0.085, 0.105, 0.05, [0.25, x * 1.5, x * 0.8 - 0.12 + (i % 2) * 0.24], { rough: 0.06, id: i })), ...[-1, 1].map(s => lump(c, s * 0.355, 0.36, 0.06, 0.055, 0.16, 0.1, [0, 0, s * 0.08], { rough: 0.05 }))],
    long: c => [...HAIR.bowl(c), lump(c, 0, 0.16, -0.21, 0.31, 0.3, 0.17, undefined, { rough: 0.06 }), ...[-1, 1].map(s => lump(c, s * 0.33, 0.17, 0.02, 0.085, 0.24, 0.12, [0, 0, s * -0.12], { rough: 0.07 })), ball(shade(c, 0.9), 0, 0.66, -0.1, 0.06, 0.03, 0.06)],
    short: c => [ball(c, 0, 0.44, -0.07, 0.392, 0.292, 0.345, undefined, 5), ball(c, 0, 0.31, -0.13, 0.365, 0.25, 0.25), ...[-0.16, 0, 0.16].map((x, i) => lump(c, x, 0.6, 0.2 - x * x, 0.1, 0.075, 0.09, [0.4, 0, x], { rough: 0.1, id: i }))],
    // Close-cropped, for wearing under a hat.
    under: c => [ball(c, 0, 0.36, -0.09, 0.372, 0.27, 0.3, undefined, 5), ...[-1, 1].map(s => lump(c, s * 0.352, 0.33, 0.07, 0.045, 0.12, 0.09, undefined, { rough: 0.05 }))],
    none: () => [],
  };
  const BEARD = { full: c => [lump(c, 0, 0.12, 0.17, 0.265, 0.17, 0.19, undefined, { rough: 0.08 }), ...[-1, 1].map(s => lump(c, s * 0.27, 0.22, 0.12, 0.085, 0.15, 0.13, undefined, { rough: 0.08 })), ...[-1, 1].map(s => lump(c, s * 0.06, 0.232, 0.335, 0.075, 0.032, 0.03, [0, s * 0.3, s * -0.28], { rough: 0.05 }))] };
  const HATS = {
    toque: () => [cyl('#fdfbf4', 0, 0.62, -0.01, 0.35, 0.335, 0.2, 20), ...[[0, 0.84, 0, 0.3], [0.21, 0.79, 0.08, 0.2], [-0.21, 0.79, 0.06, 0.2], [0.05, 0.79, -0.2, 0.2], [0.02, 0.8, 0.2, 0.19]].map(([x, y, z, r]) => ball('#fffdf7', x, y, z, r, r * 0.72, r))],
    straw: () => [turned(C.strawLight, 0, 0.53, 0, [[0.62, -0.03], [0.6, 0.0], [0.42, 0.015], [0.34, 0.04], [0.31, 0.2], [0.2, 0.27], [0.01, 0.285]], { n: 24 }), cyl('#b3542f', 0, 0.6, 0, 0.342, 0.352, 0.07, 22)],
    bandana: c => [ball(c || '#b8432f', 0, 0.45, -0.03, 0.405, 0.3, 0.38, undefined, 5), turned(shade(c || '#b8432f', 0.88), 0, 0.43, -0.02, [[0.38, -0.035], [0.408, 0], [0.38, 0.045]], { n: 22 }), lump(c || '#b8432f', -0.36, 0.38, -0.2, 0.07, 0.055, 0.055), lump(c || '#b8432f', -0.42, 0.27, -0.24, 0.045, 0.12, 0.03, [0.2, 0, -0.4]), lump(c || '#b8432f', -0.36, 0.25, -0.28, 0.045, 0.12, 0.03, [0.2, 0, 0.1])],
    cap: c => [lump(c || '#8b8378', 0, 0.6, -0.04, 0.42, 0.13, 0.4, [-0.06, 0, 0], { rough: 0.05 }), lump(shade(c || '#8b8378', 0.85), 0, 0.555, 0.28, 0.24, 0.03, 0.15, [0.2, 0, 0], { rough: 0.02 }), ball(shade(c || '#8b8378', 0.9), 0, 0.73, -0.04, 0.035, 0.02, 0.035)],
    feathered: () => [turned('#6a3f86', 0, 0.54, 0, [[0.5, 0.05], [0.49, 0.0], [0.36, -0.01], [0.33, 0.05]], { n: 22 }), lump('#2f8f7c', 0, 0.66, -0.04, 0.345, 0.17, 0.33, [-0.08, 0, 0], { rough: 0.08 }), cyl('#4a2c60', 0, 0.585, 0, 0.345, 0.355, 0.06, 20), place([plate('#f0a53a', s => { s.moveTo(0, 0); s.quadraticCurveTo(0.17, 0.12, 0.42, 0.3); s.quadraticCurveTo(0.14, 0.3, 0, 0); }, 0.03), plate('#e5552f', s => { s.moveTo(0, 0); s.quadraticCurveTo(0.12, 0.05, 0.36, 0.14); s.quadraticCurveTo(0.14, 0.17, 0, 0); }, 0.03)], { x: 0.26, y: 0.6, z: 0.06, ry: 0.5 })].flat(),
    helmet: () => [turned('#a9b2bc', 0, 0.34, -0.01, [[0.4, 0.03], [0.42, 0.12], [0.405, 0.25], [0.31, 0.41], [0.16, 0.51], [0.02, 0.54]], { n: 26 }), wrap('#a9b2bc', [[0.4, 0.06], [0.425, 0.2], [0.41, 0.42]], Math.PI * 1.25, Math.PI), wrap('#8f99a5', [[0.445, 0.44], [0.45, 0.49], [0.44, 0.54]], Math.PI * 1.1), ...[-1, 1].map(s => ball('#8f99a5', s * 0.42, 0.42, 0.02, 0.04, 0.065, 0.065)), sweep('#c4ccd4', [[0, 0.6, 0.41], [0, 0.76, 0.315], [0, 0.865, 0.16], [0, 0.89, -0.01], [0, 0.865, -0.18], [0, 0.76, -0.335], [0, 0.6, -0.43]], 0.026), ball('#c4ccd4', 0, 0.9, -0.01, 0.045), ...[-1, 1].map(s => wrapSide(s))],
  };
  function wrapSide(s) { const p = plate('#9ba5b0', q => { q.moveTo(-0.1, 0.2); q.lineTo(0.09, 0.2); q.quadraticCurveTo(0.08, -0.04, 0.0, -0.1); q.quadraticCurveTo(-0.1, -0.04, -0.1, 0.2); }, 0.04); return place([p], { x: s * 0.355, y: 0.24, z: 0.16, ry: s * 1.15 })[0]; }

  // ---------- clothes. y = 0 is the hip ----------
  const torsoBase = c => [turned(c, 0, 0, 0, [[0.15, -0.06], [0.2, 0.02], [0.205, 0.14], [0.195, 0.27], [0.16, 0.38], [0.09, 0.44]], { n: 20 })];
  const belt = (c, y = 0.09) => [cyl(c, 0, y, 0, 0.212, 0.215, 0.06, 20), box('#e3b94e', 0, y, 0.212, 0.075, 0.062, 0.025, undefined, 0.01)];
  const flare = (c, len = 0.17, out = 0.27) => turned(c, 0, 0, 0, [[out, -len], [out * 0.92, -len * 0.5], [0.205, 0.08]], { n: 20, smooth: true });
  const WEAR = {
    shirt: s => [...torsoBase(s.shirt), ...belt(s.belt || '#5b3a24')],
    tunic: s => [...torsoBase(s.shirt), flare(s.shirt), ...belt(s.belt || '#5b3a24'), ...[-1, 1].map(k => beam('#efe3c6', [k * 0.045, 0.42, 0.115], [0, 0.3, 0.205], 0.025, 0.02))],
    vest: s => [...torsoBase(s.shirt), wrap(s.vest, [[0.235, -0.13], [0.222, 0.02], [0.222, 0.14], [0.212, 0.27], [0.172, 0.385]], Math.PI * 1.72, Math.PI), ...belt(s.belt || '#5b3a24')],
    // Full front apron with a bib, pocket and neck straps.
    apron: s => [...torsoBase(s.shirt), wrap(s.apron, [[0.262, -0.2], [0.245, -0.08], [0.226, 0.03], [0.224, 0.16], [0.213, 0.27], [0.188, 0.345]], Math.PI * 1.02), cyl(shade(s.apron, 0.8), 0, 0.075, 0, 0.222, 0.226, 0.045, 20), box(shade(s.apron, 0.86), 0, -0.06, 0.262, 0.15, 0.1, 0.02, [-0.12, 0, 0], 0.01), ...[-1, 1].map(k => sweep(shade(s.apron, 0.8), [[k * 0.13, 0.33, 0.145], [k * 0.14, 0.41, 0.05], [k * 0.09, 0.4, -0.12]], 0.018))],
    overalls: s => [...torsoBase(s.shirt), turned(s.overalls, 0, 0, 0, [[0.19, -0.1], [0.222, 0.02], [0.22, 0.13]], { n: 20 }), wrap(s.overalls, [[0.22, 0.1], [0.218, 0.2], [0.2, 0.31]], Math.PI * 0.75), box(shade(s.overalls, 0.85), 0, 0.2, 0.217, 0.13, 0.1, 0.02, undefined, 0.01), ...[-1, 1].flatMap(k => [sweep(s.overalls, [[k * 0.1, 0.29, 0.175], [k * 0.13, 0.4, 0.06], [k * 0.11, 0.38, -0.12], [k * 0.06, 0.14, -0.215]], 0.022), ball('#e8c65a', k * 0.1, 0.285, 0.192, 0.018)])],
    armour: s => [turned('#a4adb8', 0, 0, 0, [[0.2, -0.02], [0.228, 0.08], [0.236, 0.24], [0.19, 0.37], [0.12, 0.43]], { n: 22 }), sweep('#c6ced6', [[0, 0.08, 0.232], [0, 0.17, 0.244], [0, 0.26, 0.238], [0, 0.36, 0.2]], 0.018), cyl('#7b4a2c', 0, 0.045, 0, 0.226, 0.226, 0.05, 20), ...[0, 1].map(i => turned(i ? '#98a2ad' : '#a4adb8', 0, -0.06 - i * 0.075, 0, [[0.25 + i * 0.015, -0.05], [0.24, 0.02], [0.21, 0.07]], { n: 20 })), turned('#8f99a5', 0, 0.38, 0, [[0.17, 0], [0.15, 0.05], [0.13, 0.08]], { n: 18 })],
    dress: s => [...torsoBase(s.shirt), wrap(s.vest, [[0.216, 0.05], [0.22, 0.16], [0.206, 0.28]], Math.PI * 2), turned(s.vest, 0, 0, 0, [[0.335, -0.32], [0.3, -0.18], [0.25, -0.04], [0.208, 0.1]], { n: 24 }), wrap(s.apron, [[0.345, -0.27], [0.312, -0.17], [0.262, -0.04], [0.222, 0.09]], Math.PI * 0.8), cyl(s.apron, 0, 0.085, 0, 0.218, 0.22, 0.04, 20)],
  };

  // ---------- things to carry. y = 0 is the palm; the arm points down ----------
  const HELD = {
    hammer: () => place([cyl(C.plankLight, 0, 0, 0, 0.02, 0.024, 0.42, 8), box(C.iron, 0, 0.21, 0, 0.2, 0.1, 0.1, undefined, 0.02)], { rx: 1.2, z: 0.1 }),
    tongs: () => place(P.tongs(), { rx: -1.5, y: 0.01 }),
    spear: () => [cyl('#7d4f2e', 0, 0.22, 0.03, 0.021, 0.023, 1.75, 8), place([plate('#c2ccd6', s => { s.moveTo(0, 0.3); s.quadraticCurveTo(0.09, 0.1, 0.035, 0); s.lineTo(-0.035, 0); s.quadraticCurveTo(-0.09, 0.1, 0, 0.3); }, 0.035)], { y: 1.09, z: 0.03 })[0], cyl('#8f99a5', 0, 1.07, 0.03, 0.036, 0.03, 0.08, 10)],
    can: () => [turned('#8b99a6', 0, -0.27, 0.02, [[0.12, 0], [0.125, 0.12], [0.1, 0.19]], { n: 16 }), beam('#8b99a6', [0, -0.2, 0.12], [0, -0.06, 0.32], 0.045), cyl('#a3b0bb', 0, -0.045, 0.34, 0.06, 0.035, 0.04, 12, [0.9, 0, 0]), sweep('#73818e', [[0, -0.1, -0.09], [0, 0.0, -0.07], [0, 0.015, 0.04], [0, -0.08, 0.1]], 0.014)],
    basket: () => place(P.basket(), { y: -0.38 }),
    rod: () => place([sweep('#7a4c2c', [[0, -0.14, -0.2], [0, 0.2, 0.3], [0, 0.55, 0.85], [0, 0.72, 1.35]], u => 0.026 - u * 0.016, { steps: 6 }), cyl('#d9b27c', 0, -0.06, -0.09, 0.03, 0.03, 0.09, 8, [0.95, 0, 0])], { ry: -1.15 }),
    sack: () => place(P.sack({ s: 0.52, open: false }), { y: -0.27 }),
    coin: () => [cyl('#f2c84b', 0, -0.02, 0.05, 0.04, 0.04, 0.012, 12, [1.2, 0, 0])],
    // These sit against the chest and need both hands.
    tray: () => place([box(C.plankLight, 0, 0, 0, 0.56, 0.035, 0.3), box(C.plank, 0, 0.025, 0.145, 0.56, 0.04, 0.02), box(C.plank, 0, 0.025, -0.145, 0.56, 0.04, 0.02), ...place(P.loaf(0.72), { x: -0.13, y: 0.015, ry: 0.4 }), ...place(P.loaf(0.72), { x: 0.13, y: 0.015, ry: 0.5 })], { y: 0.13, z: 0.37 }),
    lute: () => place([lump('#c98242', 0, 0, 0, 0.17, 0.21, 0.075, undefined, { rough: 0.02 }), cyl('#4a2c1c', 0, 0.03, 0.062, 0.05, 0.05, 0.03, 14, [Math.PI / 2, 0, 0]), box('#6b4327', 0, 0.36, 0.02, 0.055, 0.36, 0.035), box('#8b5a34', 0, 0.56, -0.015, 0.085, 0.11, 0.035, [-0.5, 0, 0]), box('#4a2c1c', 0, -0.11, 0.07, 0.11, 0.02, 0.02), ...[-0.015, 0, 0.015].map(x => box('#f1e6c8', x, 0.2, 0.072, 0.004, 0.62, 0.004))], { x: -0.06, y: 0.12, z: 0.3, rz: -1.15, ry: -0.1, rx: -0.15 }),
  };
  const TWO_HANDED = ['tray', 'lute'];
  // These hang or stand straight whatever the arm does.
  const UPRIGHT = ['spear', 'basket', 'sack', 'can', 'rod'];

  // spec: { skin, eyes, brow, mood, hair: [style, colour], beard, hat, hatColor, wear, shirt, vest, apron,
  //         overalls, belt, trousers, boots, gloves, sleeves: 'long' | 'rolled', left, right, size }
  function create(spec) {
    const s = { skin: '#f7c9a0', trousers: '#6b5138', boots: '#5a3723', sleeves: 'long', wear: 'shirt', shirt: '#efe6d2', hair: ['bowl', '#6d4428'], size: 1, ...spec }, armour = s.wear === 'armour', hand = s.gloves || s.skin;
    const root = new T.Group(), body = new T.Group(); root.add(body); body.position.y = BODY.hip;
    const bone = (parent, parts, x, y, z = 0) => { const m = parts.length ? G.solid(G.model(parts, { jitter: 0.015 })) : new T.Group(); m.position.set(x, y, z); parent.add(m); return m; };
    const torso = bone(body, WEAR[s.wear](s), 0, 0), hat = HATS[s.hat], hair = HAIR[s.hair[0]](s.hair[1]);
    const head = bone(torso, [...face(s), ...hair, ...(s.beard ? BEARD.full(s.beard) : []), ...(hat ? hat(s.hatColor) : [])], 0, BODY.neck), arms = {}, legs = {};
    for (const [side, k] of [['left', 1], ['right', -1]]) {
      const cloth = armour ? '#98a2ad' : s.shirt, upper = [sweep(cloth, [[0, 0.02, 0], [k * 0.015, -0.08, 0], [k * 0.02, -BODY.upperArm, 0]], u => 0.078 - u * 0.012, { steps: 3, sides: 7 }), ball(cloth, 0, 0, 0, 0.083)]; if (armour) upper.push(turned('#b3bcc6', k * 0.02, -0.055, 0, [[0.13, 0], [0.115, 0.07], [0.05, 0.13], [0.01, 0.14]], { n: 14 }));
      const low = armour ? '#a4adb8' : s.sleeves === 'long' ? cloth : s.skin, fore = [sweep(low, [[0, 0.01, 0], [0, -0.07, 0.005], [0, -0.135, 0.01]], u => 0.066 - u * 0.012, { steps: 3, sides: 7 }), ball(low, 0, 0, 0, 0.066), ball(hand, 0, -0.17, 0.012, 0.066, 0.066, 0.06), ball(hand, -k * 0.045, -0.155, 0.045, 0.024, 0.034, 0.024)]; if (s.sleeves === 'rolled') fore.push(cyl(shade(cloth, 0.95), 0, -0.015, 0, 0.078, 0.078, 0.05, 14)); else if (!armour) fore.push(cyl(shade(cloth, 0.93), 0, -0.115, 0.008, 0.066, 0.064, 0.035, 14)); if (s.gloves) fore.push(cyl(shade(s.gloves, 0.85), 0, -0.105, 0.008, 0.07, 0.062, 0.05, 14));
      const shoulder = bone(torso, upper, k * BODY.shoulder[0], BODY.shoulder[1]), elbow = bone(shoulder, fore, k * 0.02, -BODY.upperArm), grip = new T.Group(); grip.position.set(0, -0.17, 0.03); elbow.add(grip); arms[side] = { shoulder, elbow, grip };
      const hip = bone(body, [sweep(armour ? '#8f99a5' : s.trousers, [[0, 0.05, 0], [0, -0.08, 0], [0, -BODY.thigh, 0]], u => 0.098 - u * 0.018, { steps: 3, sides: 7 })], k * 0.1, -0.02), knee = bone(hip, [sweep(armour ? '#a4adb8' : s.trousers, [[0, 0.02, 0], [0, -0.05, 0], [0, -0.12, 0]], 0.08, { steps: 2, sides: 7 }), cyl(armour ? '#8f99a5' : s.boots, 0, -0.105, 0, 0.09, 0.083, 0.09, 14), lump(armour ? '#8f99a5' : s.boots, 0, -0.165, 0.035, 0.09, 0.062, 0.135, undefined, { rough: 0.02 }), box(shade(armour ? '#6d7681' : s.boots, 0.7), 0, -0.2, 0.035, 0.16, 0.03, 0.25)], 0, -BODY.thigh); if (armour) knee.add(G.solid(G.model([ball('#c4ccd4', 0, 0, 0.055, 0.07, 0.07, 0.05)]))); legs[side] = { hip, knee };
    }
    const held = {}; for (const side of ['left', 'right']) if (s[side]) hold(side, s[side]); root.scale.setScalar(s.size);
    // Put something in a hand, or pass null to empty it.
    function hold(side, name) { if (held[side]) { held[side].parent.remove(held[side]); held[side].geometry.dispose(); held[side] = null; } if (!name) return; if (!HELD[name]) throw Error('Unknown item: ' + name); arms[side].level = UPRIGHT.includes(name); arms[side].grip.rotation.set(0, 0, 0); const m = held[side] = G.solid(G.model(HELD[name]())); (TWO_HANDED.includes(name) ? torso : arms[side].grip).add(m); }
    return { root, body, torso, head, arms, legs, hold, spec: s, phase: G.rand() * 6, walk: 0, moods: 0 };
  }
  return { create, HAIR, HATS, WEAR, HELD, BODY };
})();
