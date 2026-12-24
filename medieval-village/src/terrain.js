// Ground height, the painted ground texture, paving and planting masks.
Village.Terrain = (() => {
  const T = THREE, L = Village.Layout, G = Village.Geo;
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Distance from a point to a polyline, plus how far along it the nearest point is.
  function nearest(pts, x, z) { let best = 1e9, seg = 0, k = 0; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], bx = pts[i][0] - ax, bz = pts[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz))), d = Math.hypot(x - ax - bx * t, z - az - bz * t); if (d < best) { best = d; seg = i - 1; k = t; } } return { d: best, seg, k }; }
  // The stream is smoothed into many short pieces so the banks curve.
  const river = (() => { const c = new T.CatmullRomCurve3(L.stream.map(p => new T.Vector3(p[0], p[2], p[1]))); return c.getPoints(120).map(p => [p.x, p.z, p.y]); })();
  // Negative inside the water, counted from the bank.
  function bank(x, z) { const n = nearest(river, x, z), a = river[n.seg], b = river[n.seg + 1]; return n.d - (a[2] + (b[2] - a[2]) * n.k) - Math.sin(x * 1.7 + z) * 0.07 - Math.sin(x * 0.6 - z * 1.9) * 0.08; }
  const inside = (pts, x, z) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, az] = pts[i], [bx, bz] = pts[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
  const rim = [...L.terrace.points, L.terrace.points[0]], edge = (x, z) => nearest(rim, x, z).d * (inside(L.terrace.points, x, z) ? 1 : -1) + Math.sin(x * 2.1 + z * 1.3) * 0.06;

  function height(x, z) {
    let y = 0; const far = Math.max(smooth(24, 60, -z), smooth(22, 55, Math.abs(x)) * 0.8, smooth(16, 45, z) * 0.6); // rolling hills around the village
    if (far > 0) y += far * (2.6 + 1.7 * Math.sin(x * 0.11 + 1) + 1.3 * Math.sin(z * 0.13 + x * 0.05)) * 1.15;
    if (x > 4 && x < 30 && z > -16 && z < 4) { const e = edge(x, z), soft = 0.16 + 2.6 * smooth(-6.8, -9.6, z) + 2.6 * smooth(17, 22, x); y += L.terrace.h * smooth(-soft, soft, e); }
    const b = bank(x, z); if (b < 0.3) y = y * smooth(-0.2, 0.3, b) - 1.12 * smooth(0.16, -0.34, b) - 0.12 * smooth(0, -1.4, b); return y;
  }

  // ---------- painted ground ----------
  const area = { x: -32, z: -44, size: 66 }; let mask = null; const MASK = 528;
  function strokePath(g, k, width, pts, color, extra, wobble) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], 0, p[1]))), len = curve.getLength(), n = Math.ceil(len / 0.16); g.fillStyle = color; g.beginPath();
    for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n), s = i * 0.16, r = width / 2 + extra + wobble * (Math.sin(s * 1.9 + width * 7) + Math.sin(s * 4.3 + 1) * 0.6 + Math.sin(s * 9.1) * 0.35); const x = (p.x - area.x) * k, y = (p.z - area.z) * k; g.moveTo(x + r * k, y); g.arc(x, y, Math.max(0.05, r) * k, 0, 7); } g.fill();
  }
  function layers(g, k, paint) {
    for (const [w, pts] of L.paths) paint(w, pts); for (const [x, z, r] of L.yards) paint(r * 1.3, Array.from({ length: 7 }, (_, i) => [x + Math.cos(i * 1.0472) * r * 0.5, z + Math.sin(i * 1.0472) * r * 0.5]));
  }
  function texture(size) {
    G.reseed(77); const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), k = size / area.size, R = G.range, blot = (color, n, r0, r1) => { for (let i = 0; i < n; i++) { const x = R(0, size), y = R(0, size), r = R(r0, r1) * k, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, color); q.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } };
    g.fillStyle = '#86b04b'; g.fillRect(0, 0, size, size); blot('rgba(158,196,88,.5)', 420, 0.7, 2.6); blot('rgba(92,142,56,.42)', 360, 0.6, 2.2); blot('rgba(182,208,108,.32)', 260, 0.3, 1.1);
    g.lineCap = 'round'; for (let i = 0; i < 26000; i++) { const x = R(0, size), y = R(0, size), l = R(0.05, 0.13) * k; g.strokeStyle = i % 2 ? 'rgba(178,224,92,.35)' : 'rgba(70,136,44,.3)'; g.lineWidth = 0.022 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R(-0.4, 0.4) * l, y - l); g.stroke(); }
    layers(g, k, (w, p) => strokePath(g, k, w, p, 'rgba(116,140,54,.55)', 0.2, 0.09)); layers(g, k, (w, p) => strokePath(g, k, w, p, '#b08a58', 0.07, 0.08)); layers(g, k, (w, p) => strokePath(g, k, w, p, '#cfaa74', -0.02, 0.07)); layers(g, k, (w, p) => strokePath(g, k, w * 0.6, p, 'rgba(226,192,134,.6)', 0, 0.1));
    // Footworn speckle on the dirt only.
    const px = g.getImageData(0, 0, size, size).data, dirt = (x, y) => { const i = ((y | 0) * size + (x | 0)) * 4; return px[i] > 176 && px[i + 2] > 84 && px[i + 1] < 200 && px[i] > px[i + 1] + 12; };
    for (let i = 0; i < 42000; i++) { const x = R(0, size - 1), y = R(0, size - 1); if (!dirt(x, y)) continue; const r = R(0.01, 0.045) * k; g.fillStyle = pickTone(i); g.beginPath(); g.ellipse(x, y, r * 1.5, r, R(0, 3), 0, 7); g.fill(); }
    function pickTone(i) { return ['rgba(160,117,66,.4)', 'rgba(240,210,160,.45)', 'rgba(148,128,104,.45)'][i % 3]; }
    for (const f of L.fields) { g.save(); g.translate((f.x - area.x) * k, (f.z - area.z) * k); g.rotate(-f.ry); const w = f.w * k, d = f.d * k; for (const [grow, color] of [[0.18, '#8a6a38'], [0.05, '#74492c']]) { g.fillStyle = color; g.beginPath(); const n = 40; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, e = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.85, q = 1 + Math.sin(i * 2.3) * 0.02; g.lineTo(Math.cos(a) * e * (w / 2 + grow * k) * q, Math.sin(a) * e * (d / 2 + grow * k) * q); } g.fill(); } g.restore(); }
    g.fillStyle = '#8f8574'; g.beginPath(); g.arc((L.plaza.x - area.x) * k, (L.plaza.z - area.z) * k, (L.plaza.r + 0.05) * k, 0, 7); g.fill();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t;
  }
  // 0 = open grass, up to 1 = path, field or plaza. Used to keep plants off them.
  function bare(x, z) {
    if (!mask) { const c = document.createElement('canvas'); c.width = c.height = MASK; const g = c.getContext('2d', { willReadFrequently: true }), k = MASK / area.size; g.fillStyle = '#000'; g.fillRect(0, 0, MASK, MASK); layers(g, k, (w, p) => strokePath(g, k, w, p, '#fff', 0.1, 0.05)); g.fillStyle = '#fff'; for (const f of L.fields) { g.save(); g.translate((f.x - area.x) * k, (f.z - area.z) * k); g.rotate(-f.ry); g.fillRect((-f.w / 2 - 0.12) * k, (-f.d / 2 - 0.12) * k, (f.w + 0.24) * k, (f.d + 0.24) * k); g.restore(); } g.beginPath(); g.arc((L.plaza.x - area.x) * k, (L.plaza.z - area.z) * k, (L.plaza.r + 0.12) * k, 0, 7); g.fill(); mask = g.getImageData(0, 0, MASK, MASK).data; }
    const i = (x - area.x) / area.size * MASK | 0, j = (z - area.z) / area.size * MASK | 0; return i < 0 || j < 0 || i >= MASK || j >= MASK ? 0 : mask[(j * MASK + i) * 4] / 255;
  }

  // Grid lines are close together in the village and spread out towards the horizon.
  function lines(a, b, step, far) { const v = []; for (let x = a; x <= b + 1e-6; x += step) v.push(x); let s = step; for (let x = b; x < far; ) { s *= 1.3; x += s; v.push(x); } s = step; for (let x = a; x > -far; ) { s *= 1.3; x -= s; v.unshift(x); } return v; }
  const shape = G.tiered(t => {
    const step = [0.42, 0.28, 0.2, 0.16][t], X = lines(-20, 20, step, 95), Z = lines(-14, 13, step, 105), nx = X.length, nz = Z.length, P = new Float32Array(nx * nz * 3), I = new Uint32Array((nx - 1) * (nz - 1) * 6); let o = 0;
    for (const z of Z) for (const x of X) { P[o++] = x; P[o++] = height(x, z); P[o++] = z; } o = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; I[o++] = a; I[o++] = b; I[o++] = a + 1; I[o++] = a + 1; I[o++] = b; I[o++] = b + 1; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeVertexNormals(); return g;
  });
  function build() {
    const mat = new T.MeshLambertMaterial(), map = { value: null };
    mat.onBeforeCompile = s => {
      s.uniforms.uMap = map; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vUp = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vUp; uniform sampler2D uMap;\n' + G.NOISE).replace('#include <color_fragment>', `
        vec3 ground = texture2D(uMap, (vAt.xz - vec2(${area.x.toFixed(1)}, ${area.z.toFixed(1)})) / ${area.size.toFixed(1)}).rgb;
        ground *= 1. + (noise3(vAt * .7) - .5) * .16 + (noise3(vAt * 5.) - .5) * .07;
        // Cut earth on steep banks, with darker bands and stones; wet sand below the water.
        float band = noise3(vec3(vAt.x * 1.6, vAt.y * 7., vAt.z * 1.6)), chip = smoothstep(.62, .72, noise3(vAt * vec3(3.4, 5., 3.4)));
        vec3 earth = mix(vec3(.30, .165, .075), vec3(.50, .30, .15), band); earth = mix(earth, vec3(.52, .38, .24), chip * .6);
        float steep = smoothstep(.90, .74, normalize(vUp).y + (noise3(vAt * 4.) - .5) * .1) * step(length(vAt.xz), 34.);
        ground = mix(ground, earth, steep); ground = mix(ground, mix(vec3(.23, .21, .15), vec3(.40, .35, .24), noise3(vAt * 3.)), smoothstep(-.42, -.72, vAt.y));
        diffuseColor.rgb = ground;`);
    };
    const m = G.solid(shape, mat); let size = 0;
    return { mesh: m, setTexture(n) { if (n === size) return; size = n; if (map.value) map.value.dispose(); map.value = texture(n); } };
  }
  return { height, bank, edge, bare, nearest, river, build, smooth };
})();
