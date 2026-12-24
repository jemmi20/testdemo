// Moving scenery: stream, fountain, chimney smoke, forge, windmill, hens, wind.
// Runs from the clock alone and knows nothing about characters or NPCs.
Village.Effects = (() => {
  const G = Village.Geo, T = THREE, L = Village.Layout, Ter = Village.Terrain, time = G.clock;

  // Water keeps the scene's light, shadows and fog; only colour and opacity change.
  // The clamp is needed: thin sheets seen edge-on overshoot under anti-aliasing.
  function waterMaterial(body, vertex = '') {
    const m = new T.MeshLambertMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }); m.onBeforeCompile = s => {
      s.uniforms.uTime = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 flow; varying vec4 vFlow; varying vec3 vAt; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = flow; vAt = position;' + vertex);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFlow; varying vec3 vAt; uniform float uTime;\n' + G.NOISE).replace('#include <color_fragment>', body + '\ndiffuseColor = clamp(diffuseColor, vec4(0.), vec4(1.1, 1.1, 1.1, 1.));'); }; m.customProgramCacheKey = () => body + vertex; return m;
  }
  const lines = (P, F, I) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('flow', new T.Float32BufferAttribute(F, 4)); g.setIndex(I); g.computeVertexNormals(); return g; };

  // flow = [distance along, across -1..1, depth of water, 0]
  function stream() {
    const curve = new T.CatmullRomCurve3(Ter.river.map(p => new T.Vector3(p[0], p[2], p[1]))), n = 420, m = 18, P = [], F = [], I = [], len = curve.getLength(), d = new T.Vector3(); for (let i = 0; i <= n; i++) { const c = curve.getPointAt(i / n); curve.getTangentAt(i / n, d); const l = Math.hypot(d.x, d.z), w = c.y + 0.55; for (let k = 0; k <= m; k++) { const u = k / m * 2 - 1, x = c.x - d.z / l * u * w, z = c.z + d.x / l * u * w; P.push(x, L.water, z); F.push(i / n * len, u * w, L.water - Ter.height(x, z), 0); if (i < n && k < m) { const a = i * (m + 1) + k, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } } }
    const mesh = new T.Mesh(lines(P, F, I), waterMaterial(`
      vec2 f = vec2(vFlow.x * .9 - uTime * .55, vFlow.y * 1.5); float deep = smoothstep(.02, .5, vFlow.z);
      float a = noise3(vec3(f * vec2(.9, 1.7), uTime * .22)), b = noise3(vec3(f * vec2(1.7, 2.6) + 7., uTime * .3)); float ripple = a * .6 + b * .4;
      vec3 c = mix(vec3(.17, .50, .53), vec3(.045, .27, .36), deep); c = mix(c, vec3(.18, .55, .62), smoothstep(.45, .75, ripple) * .55);
      float glint = smoothstep(.017, .0, abs(ripple - .52)) * smoothstep(.35, .7, noise3(vec3(f * .8 + 3., uTime * .15)));
      float foam = smoothstep(.17, .03, vFlow.z + (noise3(vec3(f * vec2(2.2, 1.) + 2., uTime * .4)) - .5) * .16) * .8;
      diffuseColor = vec4(mix(c, vec3(.80, .94, .96), clamp(glint * .55 + foam, 0., 1.)), clamp(mix(.30, .54, deep) + glint * .3 + foam * .6, 0., .95));`)); mesh.receiveShadow = true; mesh.renderOrder = 1; return mesh;
  }

  function fountain(f) {
    const g = new T.Group(); g.position.set(f.x, f.y, f.z);
    // Pools: flow = [radius share, angle, pool radius, 0]
    const pool = waterMaterial(`float r = vFlow.x * vFlow.z; float w = sin(r * 17. - uTime * 6. + noise3(vec3(vAt.xz * 5., uTime)) * 3.); float n = noise3(vec3(vAt.xz * 4.2, uTime * .5));
      float lineA = smoothstep(.055, .0, abs(n - .5)); vec3 c = mix(vec3(.10, .46, .62), vec3(.24, .66, .80), n * .8 + w * .1); diffuseColor = vec4(mix(c, vec3(.88, .97, 1.), clamp(lineA * .55 + smoothstep(.93, 1., vFlow.x) * .4, 0., 1.)), .86);`);
    for (const [r, y] of f.pools) { const P = [0, y, 0], F = [0, 0, r, 0], I = [], n = 40, m = 5; for (let k = 1; k <= m; k++) for (let i = 0; i <= n; i++) { const a = i / n * 6.28318; P.push(Math.cos(a) * r * k / m, y, Math.sin(a) * r * k / m); F.push(k / m, a, r, 0); const o = 1 + (k - 1) * (n + 1) + i; if (i < n) { if (k === 1) I.push(0, o + 1, o); else I.push(o - n - 1, o - n, o, o, o - n, o + 1); } } const q = new T.Mesh(lines(P, F, I), pool); q.receiveShadow = true; q.renderOrder = 1; g.add(q); }
    // Falls: thin curved sheets. flow = [share of the way down, across, seed, 0]
    const P = [], F = [], I = []; for (const s of f.falls) for (let j = 0; j < s.n; j++) { const a = (j + 0.5) / s.n * 6.28318, n = 12, m = 4; for (let i = 0; i <= n; i++) { const t = i / n, r = s.from[0] + (s.to[0] - s.from[0]) * t, y = s.from[1] + (s.to[1] - s.from[1]) * t * t + 0.05 * Math.sin(Math.PI * Math.min(1, t * 2)) * (t < 0.5 ? 1 : 0), w = 0.075 + 0.05 * t; for (let k = 0; k <= m; k++) { const u = k / m * 2 - 1, bulge = (1 - u * u) * 0.05; P.push(Math.cos(a) * (r + bulge) - Math.sin(a) * u * w, y, Math.sin(a) * (r + bulge) + Math.cos(a) * u * w); F.push(t, u, j + s.n * 3.1, 0); if (i < n && k < m) { const o = F.length / 4 - 1, b = o + m + 1; I.push(o, o + 1, b, b, o + 1, b + 1); } } } }
    const falls = new T.Mesh(lines(P, F, I), waterMaterial(`float n = noise3(vec3(vFlow.y * 3.4 + vFlow.z * 7., vFlow.x * 3.6 - uTime * 3.4, vFlow.z)); vec3 c = mix(vec3(.36, .76, .90), vec3(.93, .99, 1.), smoothstep(.35, .72, n)); diffuseColor = vec4(c * 1.05, (1. - pow(abs(vFlow.y), 3.) * .8) * mix(.62, .95, n));`, '\ntransformed.xz *= 1. + sin(uTime * 7. + flow.z * 9. + flow.x * 6.) * .012 * flow.x;')); falls.renderOrder = 3; g.add(falls);
    // Jet: a wobbling column with drops flying out of it.
    const jet = new T.LatheGeometry([[0.012, 0.56], [0.05, 0.5], [0.075, 0.4], [0.055, 0.2], [0.06, 0]].map(p => new T.Vector2(...p)), 12), jf = []; for (let i = 0; i < jet.attributes.position.count; i++) jf.push(1 - jet.attributes.position.getY(i) / 0.56, 0, 4, 0); jet.setAttribute('flow', new T.Float32BufferAttribute(jf, 4)); const col = new T.Mesh(jet, falls.material); col.position.y = f.jet; col.renderOrder = 3; g.add(col);
    const N = 150, drops = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: '#d5f4ff', emissive: '#4c93b4', emissiveIntensity: 0.5 }), N), o = new T.Object3D(); drops.frustumCulled = false; g.add(drops);
    const seeds = Array.from({ length: N }, (_, i) => ({ a: G.range(0, 6.28), r: G.range(0.3, 1), t: G.rand(), k: i % 3, j: i })); let shown = N;
    return { group: g, drops, limit(n) { shown = drops.count = Math.round(N * n); }, update(t) { col.scale.set(1 + Math.sin(t * 9) * 0.08, 1 + Math.sin(t * 5.3) * 0.07, 1 + Math.cos(t * 8) * 0.08); for (let i = 0; i < shown; i++) { const s = seeds[i]; if (s.k < 2) { const u = (t * 1.35 + s.t) % 1, r = 0.05 + u * s.r * 0.42; o.position.set(Math.cos(s.a) * r, f.jet + 0.3 + s.r * 0.35 * Math.sin(Math.min(1, u * 2.2) * 1.57) - u * u * 0.95, Math.sin(s.a) * r); o.scale.setScalar(0.021 * (1 - u * 0.4)); } else { // splashes where the falls land
      const q = f.falls[s.j % 2], a = ((s.j >> 1) % q.n + 0.5) / q.n * 6.28318 + (s.r - 0.65) * 0.25, u = (t * 1.9 + s.t) % 1; o.position.set(Math.cos(a) * (q.to[0] + (s.r - 0.6) * u * 0.5), q.to[1] + Math.sin(u * 3.14) * 0.13 * s.r, Math.sin(a) * (q.to[0] + (s.r - 0.6) * u * 0.5)); o.scale.setScalar(0.024 * (1 - u * 0.5)); } o.updateMatrix(); drops.setMatrixAt(i, o.matrix); } drops.instanceMatrix.needsUpdate = true; } };
  }

  // Soft round puffs drawn as points. Used for chimney smoke, forge sparks and mill dust.
  function puffs(max) {
    const g = new T.BufferGeometry(), at = new Float32Array(max * 3), look = new Float32Array(max * 4), size = new Float32Array(max), view = { value: 1 }; g.setAttribute('position', new T.BufferAttribute(at, 3)); g.setAttribute('look', new T.BufferAttribute(look, 4)); g.setAttribute('size', new T.BufferAttribute(size, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uView: view }, vertexShader: 'attribute vec4 look; attribute float size; uniform float uView; varying vec4 vLook; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vLook = look; gl_Position = projectionMatrix * p; gl_PointSize = size * uView * projectionMatrix[1][1] / -p.z; }', fragmentShader: 'varying vec4 vLook; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; float lit = .92 + .1 * -p.y - .06 * p.x; gl_FragColor = vec4(vLook.rgb * lit, vLook.a * pow(1. - r, 1.4)); }' });
    const mesh = new T.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; let n = 0; const shades = {};
    return { mesh, view, clear() { n = 0; }, put(x, y, z, s, hex, a, boost = 1) { if (n >= max) return; const k = hex.isColor ? hex : shades[hex] || (shades[hex] = new T.Color(hex)); at.set([x, y, z], n * 3); look.set([k.r * boost, k.g * boost, k.b * boost, a], n * 4); size[n++] = s; }, done() { g.setDrawRange(0, n); for (const k in g.attributes) g.attributes[k].needsUpdate = true; } };
  }

  function build(world) {
    const group = new T.Group(), river = stream(), fount = fountain(world.fountain), puff = puffs(420); group.add(river, fount.group, puff.mesh);
    // Forge: flames are nested teardrops that stretch and lean; one warm light flickers with them.
    const f = world.fire, flame = new T.LatheGeometry([[0.001, 0], [0.09, 0.03], [0.115, 0.1], [0.075, 0.22], [0.025, 0.33], [0.001, 0.4]].map(p => new T.Vector2(...p)), 10), hues = ['#ff5a12', '#ff9a1f', '#ffd84f'], fires = hues.map((c, i) => { const m = new T.InstancedMesh(flame, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar([1.5, 1.9, 2.2][i]) }), 5); m.frustumCulled = false; group.add(m); return m; }), light = new T.PointLight('#ff8a35', 9, 6.5, 1.6), o = new T.Object3D(), side = [Math.cos(f.ry), -Math.sin(f.ry)], front = [Math.sin(f.ry), Math.cos(f.ry)]; light.position.set(f.x + front[0] * 0.55, f.y + 0.45, f.z + front[1] * 0.55); group.add(light);
    const coal = new T.Mesh(new T.SphereGeometry(1, 12, 6), new T.MeshBasicMaterial({ color: new T.Color('#ff4a10').multiplyScalar(1.4) })); coal.scale.set(0.3, 0.05, 0.2); coal.position.set(f.x, f.y + 0.02, f.z); coal.rotation.y = f.ry; group.add(coal);
    const hens = world.hens.map((h, i) => ({ ...h, turn: h.body.rotation.y, x: h.body.position.x, z: h.body.position.z, phase: i * 2.3 })); let amount = 1, spin = 0; const SMOKE = new T.Color('#f4f6f8'), smoke = SMOKE.clone();
    return {
      group,
      // Fewer particles on lower settings; view is the drawing height in pixels.
      setQuality(share, viewHeight) { amount = share; puff.view.value = viewHeight; fount.limit(share); },
      // Smoke and water drops shine by themselves, so they are told how dark it is.
      setLight(tint, dark) { smoke.copy(SMOKE).multiply(tint); fount.drops.material.emissiveIntensity = 0.5 * (1 - dark * 0.75); },
      update(t, dt) {
        time.value = t; fount.update(t); spin += dt * (0.42 + 0.1 * Math.sin(t * 0.3)); world.blades.rotation.z = -spin; puff.clear();
        const n = Math.round(20 * amount); world.smoke.forEach((s, k) => { for (let i = 0; i < n; i++) { const u = (t * 0.115 + i / n + k * 0.37) % 1, id = Math.floor(t * 0.115 + i / n + k * 0.37) * 7 + i, w = Math.sin(id * 12.9) * 0.5, y = u * 2.3; puff.put(s.x + (Math.sin(u * 7 - t * 0.7 + k) * 0.3 * Math.min(1, u * 2) + u * 0.4 + w * 0.22 * u) * s.size, s.y + y * s.size, s.z + w * u * 0.35, (0.26 + u * 0.55) * s.size, smoke, Math.min(1, u * 9) * (1 - u) ** 1.6 * 0.4); } });
        fires.forEach((m, k) => { for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.105, q = 1 - Math.abs(i - 2) * 0.2, w = Math.sin(t * (7 + i) + i * 2.1 + k) * 0.5 + Math.sin(t * 13 + i * 5 + k * 2) * 0.5, z = k * 0.035 + (i % 2) * 0.05; o.position.set(f.x + side[0] * x + front[0] * z, f.y + 0.02, f.z + side[1] * x + front[1] * z); const s = (1 - k * 0.24) * q; o.scale.set(s * 1.05, s * (1.05 + w * 0.22), s); o.rotation.set(0, f.ry, w * 0.14); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; }); light.intensity = 9 + Math.sin(t * 11) * 1.1 + Math.sin(t * 17.3) * 0.9;
        for (let i = 0; i < 12 * amount; i++) { const u = (t * 0.55 + i * 0.381) % 1, a = i * 2.4; puff.put(f.x + front[0] * (0.1 + u * 0.4) + Math.cos(a) * 0.16 * u + side[0] * Math.sin(t * 2 + a) * 0.13, f.y + 0.15 + u * 0.85, f.z + front[1] * (0.1 + u * 0.4) + side[1] * Math.sin(t * 2 + a) * 0.13, 0.05 * (1 - u * 0.5), '#ffb347', 1 - u, 2); } puff.done();
        for (const h of hens) { const c = (t * 0.32 + h.phase) % 3, peck = c < 1.1 ? Math.max(0, Math.sin(c / 1.1 * Math.PI * 6)) : 0; h.head.rotation.x = peck * 1.25; h.head.position.y = 0.27 - peck * 0.09; h.head.rotation.y = c > 1.4 ? Math.sin(t * 1.7 + h.phase) * 0.5 : 0; const a = h.turn + Math.sin(t * 0.21 + h.phase) * 1.1; h.body.rotation.y = a; h.body.rotation.x = peck * 0.12; }
      },
    };
  }
  return { build };
})();
