// Character animation. A clip is a function that returns joint angles for a
// moment in time; rigs ease towards them, so clips blend without setup.
// Future jobs only need a new entry: Village.Animation.add('knead', (p, t) => {...}).
Village.Animation = (() => {
  // Arms hang down at 0. Negative x swings a limb forward; z lifts it sideways.
  const rest = () => ({ y: 0, lean: 0, turn: 0, tilt: 0, nod: 0, look: 0, armL: [0.05, 0.16], armR: [0.05, 0.16], elbowL: -0.25, elbowR: -0.25, legL: 0, legR: 0, kneeL: 0, kneeR: 0, speed: 9 });
  const clips = {
    idle(p, t) { const b = Math.sin(t * 2.1); p.y = b * 0.006; p.armL[1] += b * 0.02; p.armR[1] += b * 0.02; p.look = Math.sin(t * 0.43) * 0.28 + Math.sin(t * 0.17 + 2) * 0.2; p.nod = Math.sin(t * 0.61) * 0.05; p.tilt = Math.sin(t * 0.5) * 0.03; },
    walk(p, t, rig) { const s = Math.sin(rig.walk), c = Math.cos(rig.walk); p.legL = -s * 0.75; p.legR = s * 0.75; p.kneeL = Math.max(0, c) * 0.85; p.kneeR = Math.max(0, -c) * 0.85; p.armL[0] = s * 0.6; p.armR[0] = -s * 0.6; p.elbowL = p.elbowR = -0.5; p.y = Math.abs(c) * 0.035 - 0.01; p.lean = 0.07; p.turn = s * 0.1; p.look = -s * 0.06; p.speed = 16; },
    hammer(p, t) { const k = (t * 1.05) % 1, up = k < 0.55 ? Math.sin(k / 0.55 * Math.PI / 2) : Math.max(0, 1 - (k - 0.55) / 0.13); p.armR = [-0.75 - up * 1.35, 0.12]; p.elbowR = -0.45 - up * 0.75; p.armL = [-0.95, -0.05]; p.elbowL = -0.35; p.lean = 0.2 - up * 0.12; p.nod = 0.22; p.look = 0; p.speed = 26; },
    carry(p) { p.armL = [-0.72, -0.1]; p.armR = [-0.72, -0.1]; p.elbowL = p.elbowR = -0.8; },
    strum(p, t) { p.armL = [-0.95, 0.42]; p.elbowL = -1.25; p.armR = [-0.5, 0.3]; p.elbowR = -1.25 + Math.sin(t * 8) * 0.18; p.tilt = Math.sin(t * 2) * 0.09; p.turn = Math.sin(t * 2) * 0.08; p.y = Math.abs(Math.sin(t * 2)) * 0.015; },
    wave(p, t) { p.armL = [-0.3, 2.35 + Math.sin(t * 6) * 0.1]; p.elbowL = -0.5 + Math.sin(t * 6) * 0.35; p.tilt = 0.06; },
    guard(p) { p.armL = [-0.3, 0.75]; p.elbowL = -0.7; p.look *= 1.3; },
    pour(p, t) { p.armL = [-1.05 + Math.sin(t * 1.3) * 0.06, 0.1]; p.elbowL = -0.4; p.nod = 0.18; p.turn = Math.sin(t * 0.7) * 0.12; p.lean = 0.1; },
    offer(p, t) { const k = Math.sin(t * 1.4) * 0.5 + 0.5; p.armR = [-0.9 - k * 0.25, 0.1]; p.elbowR = -0.55; p.nod = k * 0.08; },
    sell(p, t) { const k = Math.sin(t * 1.7) * 0.5 + 0.5; p.armR = [-0.95, 0.35 + k * 0.4]; p.elbowR = -0.9; p.armL = [-0.6, 0.2]; p.elbowL = -0.8; p.tilt = Math.sin(t * 1.7) * 0.06; },
  };
  const add = (name, clip) => { clips[name] = clip; };
  // state: { base: 'idle' | 'walk', action, speed }. The action plays over the base pose.
  function update(rig, state, t, dt) {
    const p = rest(), time = t + rig.phase, ease = (o, k, v) => { o[k] += (v - o[k]) * (1 - Math.exp(-p.speed * dt)); };
    rig.walk += (state.speed || 0) * dt * 5.4; clips[state.base in clips ? state.base : 'idle'](p, time, rig); if (state.action && clips[state.action]) { const legs = [p.legL, p.legR, p.kneeL, p.kneeR]; clips[state.action](p, time, rig); [p.legL, p.legR, p.kneeL, p.kneeR] = legs; } if (state.look !== undefined && state.look !== null) p.look = Math.max(-1, Math.min(1, state.look));
    ease(rig.body.position, 'y', Village.Character.BODY.hip + p.y); ease(rig.torso.rotation, 'x', p.lean); ease(rig.torso.rotation, 'y', p.turn); ease(rig.head.rotation, 'x', p.nod - p.lean * 0.6); ease(rig.head.rotation, 'y', p.look); ease(rig.head.rotation, 'z', p.tilt);
    for (const [side, a, e, l, k, m] of [['left', p.armL, p.elbowL, p.legL, p.kneeL, 1], ['right', p.armR, p.elbowR, p.legR, p.kneeR, -1]]) { const A = rig.arms[side], G = rig.legs[side]; ease(A.shoulder.rotation, 'x', a[0]); ease(A.shoulder.rotation, 'z', a[1] * m); ease(A.elbow.rotation, 'x', e); if (A.level) A.grip.quaternion.copy(rig.torso.quaternion).multiply(A.shoulder.quaternion).multiply(A.elbow.quaternion).invert(); ease(G.hip.rotation, 'x', l); ease(G.knee.rotation, 'x', k); }
  }
  return { update, add, list: () => Object.keys(clips) };
})();
