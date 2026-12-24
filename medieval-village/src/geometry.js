// Procedural geometry toolkit. Everything solid in the village is a list of
// "parts": a shape, a colour and a matrix. Lists can be placed inside other
// lists, then merged into one mesh. Shapes are made per detail tier (0 to 3),
// so the same list gives a plain or a finely rounded model.
// The approach (part lists, rounded-box template, tiers) comes from Gem Rumble's art.js.
const Village = {};
Village.Geo = (() => {
  const T = THREE, cache = {}, cached = (k, f) => cache[k] || (cache[k] = f());
  const vec = p => new T.Vector3(p[0], p[1], p[2]);

  // Repeatable random numbers, so the village is the same on every visit.
  let seed = 1;
  const reseed = n => { seed = n * 7919 + 17; }, rand = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xfffffff) / 0x10000000; };
  const range = (a, b) => a + rand() * (b - a), pick = a => a[rand() * a.length | 0];

  // Colours registered here are drawn with grain: [strength, streaks per unit].
  // Strength -1 marks window glass, which lights up at night.
  const grain = {};
  const wood = (hex, strength = 0.2, streaks = 9) => { grain[hex] = [strength, streaks]; return hex; };

  function part(shape, color, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) {
    const m = new T.Matrix4().compose(vec(p), new T.Quaternion().setFromEuler(new T.Euler(r[0], r[1], r[2])), vec(s));
    return { shape, color, m };
  }
  // Move a whole list of parts. Works in place and returns the list.
  function place(parts, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(s, s, s));
    parts.forEach(p => p.m.premultiply(m)); return parts;
  }

  // ---------- shapes ----------
  const flatten = g => g.index ? g.toNonIndexed() : g;
  // Each vertex of the rounded box remembers its corner, so one template fits any size.
  const roundTemplate = seg => cached('round' + seg, () => {
    const n = 2 * seg + 1, g = new T.BoxGeometry(2, 2, 2, n, n, n).toNonIndexed(), a = g.attributes.position, N = g.attributes.normal; g.corner = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) {
      const v = [a.getX(i), a.getY(i), a.getZ(i)].map((c, k) => { const at = Math.round((c + 1) / 2 * n), s = at <= seg ? -1 : 1; g.corner[i * 3 + k] = s; return s * Math.tan((s < 0 ? 1 - at / seg : (at - seg - 1) / seg) * Math.PI / 4); }), l = Math.hypot(...v);
      N.setXYZ(i, v[0] / l, v[1] / l, v[2] / l);
    }
    return g;
  });
  const unitBox = () => cached('box', () => new T.BoxGeometry(1, 1, 1).toNonIndexed());
  // w, h, d are the finished size; round is the edge radius.
  function box(color, x, y, z, w, h, d, r, round = 0.05) {
    const p = part(t => t ? roundTemplate(t > 2 ? 2 : 1) : unitBox(), color, [x, y, z], [1, 1, 1], r);
    p.size = [w, h, d]; p.round = Math.min(round, Math.min(w, h, d) * 0.3); return p;
  }
  // A squared beam between two points.
  function beam(color, a, b, w, h = w, round = 0.05) {
    const A = vec(a), B = vec(b), d = B.clone().sub(A), len = d.length(), z = d.divideScalar(len), up = Math.abs(z.y) > 0.99 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
    const p = box(color, 0, 0, 0, w, h, len, undefined, round); p.m.makeBasis(x, y, z).setPosition(A.add(B).multiplyScalar(0.5)); return p;
  }
  const cylShape = (ratio, n, open) => t => { const m = t ? Math.max(6, Math.round(n * (0.55 + t * 0.4))) : Math.max(5, n >> 1); return cached(`c${ratio.toFixed(3)},${m},${open}`, () => new T.CylinderGeometry(ratio, 1, 1, m, 1, open).toNonIndexed()); };
  const cyl = (color, x, y, z, top, bottom, h, n = 14, r) => bottom > 0.001 ? part(cylShape(top / bottom, n, false), color, [x, y, z], [bottom, h, bottom], r) : part(cylShape(0.001 / top, n, false), color, [x, y, z], [top, -h, -top], r);
  const ballShape = d => t => cached(`b${Math.max(1, d - 2 + t)}`, () => new T.IcosahedronGeometry(1, Math.max(1, d - 2 + t)));
  const ball = (color, x, y, z, w, h = w, d = w, r, detail = 4) => part(ballShape(detail), color, [x, y, z], [w, h, d], r);
  // Lumpy sphere for rocks, loaves and cloth sacks. flat keeps the facets.
  function lump(color, x, y, z, w, h, d, r, { rough = 0.1, flat = false, detail = 3, id = 0 } = {}) {
    const f = t => cached(`l${rough},${flat},${detail + t},${id}`, () => {
      const g = new T.IcosahedronGeometry(1, Math.max(1, detail - 1 + t)), a = g.attributes.position, N = g.attributes.normal, n = new T.Vector3(), x1 = new T.Vector3(), y1 = new T.Vector3();
      const push = v => v.normalize().multiplyScalar(1 + rough * (Math.sin(3.1 * v.x + 1 + id) * Math.sin(3.7 * v.y + 2) + Math.sin(4.3 * v.z + id * 2) * 0.6 + 0.4 * Math.sin(7 * v.x + 2) * Math.sin(8 * v.y + id) * Math.sin(7 * v.z)));
      for (let i = 0; i < a.count; i++) {
        n.fromBufferAttribute(a, i).normalize(); x1.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize(); y1.crossVectors(n, x1);
        const p = push(n.clone()), u = push(n.clone().addScaledVector(x1, 0.01)).sub(p), v = push(n.clone().addScaledVector(y1, 0.01)).sub(p); a.setXYZ(i, p.x, p.y, p.z); u.cross(v).normalize(); N.setXYZ(i, u.x, u.y, u.z);
      }
      g.flat = flat; return g;
    });
    return part(f, color, [x, y, z], [w, h, d], r);
  }
  // Round shape turned on a lathe. pts are [radius, height] from bottom to top; smooth runs a curve through them.
  function turned(color, x, y, z, pts, { smooth = true, n = 16, s = 1 } = {}) {
    const v = pts.map(q => new T.Vector2(q[0], q[1])), curve = smooth && new T.SplineCurve(v);
    let made = {}; return part(t => made[t] || (made[t] = new T.LatheGeometry(curve ? curve.getPoints(pts.length * (1 + t)) : v, Math.round(n * (0.6 + t * 0.4))).toNonIndexed()), color, [x, y, z], [s, s, s]);
  }
  // Tube along a smooth curve through pts, with a radius that may change along it.
  function sweep(color, pts, radius, { steps = 5, sides = 5 } = {}) {
    const curve = new T.CatmullRomCurve3(pts.map(vec)), rad = typeof radius === 'function' ? radius : () => radius, made = {};
    return part(t => made[t] || (made[t] = (() => {
      const n = steps * (1 + t), m = sides + t * 2, g = new T.TubeGeometry(curve, n, 1, m), a = g.attributes.position, v = new T.Vector3();
      for (let i = 0; i <= n; i++) { const o = curve.getPointAt(i / n), r = rad(i / n); for (let k = 0; k <= m; k++) { v.fromBufferAttribute(a, i * (m + 1) + k).sub(o).multiplyScalar(r).add(o); a.setXYZ(i * (m + 1) + k, v.x, v.y, v.z); } }
      return g.toNonIndexed();
    })()), color);
  }
  // Flat outline (drawn in x/y, centred on z) given thickness and a small bevel.
  // draw(shape) may use curves; key caches outlines that repeat.
  function plate(color, draw, depth, { bevel = 0.02, key } = {}) {
    const make = t => { const s = new T.Shape(); draw(s); const b = t ? Math.min(bevel, depth / 3) : 0; const g = new T.ExtrudeGeometry(s, { depth: depth - 2 * b, curveSegments: 3 + t * 3, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: t > 2 ? 2 : 1 }).translate(0, 0, b - depth / 2); g.flat = true; return g; }, own = {};
    return part(t => key ? cached(`p${key},${depth},${t}`, () => make(t)) : own[t] || (own[t] = make(t)), color);
  }
  const poly = pts => s => { s.moveTo(...pts[0]); pts.slice(1).forEach(p => s.lineTo(...p)); s.closePath(); };
  // Doorway outline: straight sides and a round top.
  const arch = (w, h) => s => { const r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); };
  const archRing = (w, h, t) => s => { arch(w + t * 2, h + t)(s); const p = new T.Path(), r = w / 2; p.moveTo(-r, 0.001); p.lineTo(-r, h - r); p.absarc(0, h - r, r, Math.PI, 0, true); p.lineTo(r, 0.001); p.closePath(); s.holes.push(p); };
  const ringPlate = (r, t) => s => { s.absarc(0, 0, r + t, 0, Math.PI * 2, false); const p = new T.Path(); p.absarc(0, 0, r, 0, Math.PI * 2, true); s.holes.push(p); };
  // A curved brace in the x/y plane, from a to b, bowed towards c.
  const bow = (color, a, c, b, w, depth) => plate(color, s => {
    const n = 8, L = [], R = []; for (let i = 0; i <= n; i++) { const t = i / n, q = 1 - t, x = q * q * a[0] + 2 * q * t * c[0] + t * t * b[0], y = q * q * a[1] + 2 * q * t * c[1] + t * t * b[1], dx = q * (c[0] - a[0]) + t * (b[0] - c[0]), dy = q * (c[1] - a[1]) + t * (b[1] - c[1]), l = Math.hypot(dx, dy); L.push([x - dy / l * w / 2, y + dx / l * w / 2]); R.unshift([x + dy / l * w / 2, y - dx / l * w / 2]); }
    poly([...R, ...L])(s);
  }, depth);

  // ---------- merging ----------
  function merge(parts, tier, { jitter = 0.05, ground = null } = {}) { // ground: darken softly towards this height
    const list = parts.map(p => { const g = flatten(p.shape(tier)); return [p, g, g.attributes.position.count]; }), total = list.reduce((s, l) => s + l[2], 0);
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), gr = new Float32Array(total * 4);
    const v = new T.Vector3(), n = new T.Vector3(), c = new T.Color(), nm = new T.Matrix3(), A = new T.Vector3(), B = new T.Vector3(); let o = 0, q = 0, id = 0;
    for (const [p, g, count] of list) {
      const a = g.attributes.position, N = g.attributes.normal, k = g.corner, size = p.size, flat = g.flat || !tier; nm.getNormalMatrix(p.m); c.set(p.color);
      const h = Math.sin(++id * 78.233) * 43758.5453, tone = 1 + (h - Math.floor(h) - 0.5) * 2 * (p.jitter === undefined ? jitter : p.jitter), gw = grain[p.color], flip = p.m.determinant() < 0;
      // Grain runs along the longest side.
      let long = 1; if (size) long = size[0] > size[1] && size[0] > size[2] ? 0 : size[2] > size[1] ? 2 : 1; const s1 = (long + 1) % 3, s2 = (long + 2) % 3, e = p.m.elements, sc = [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])];
      for (let i = 0; i < count; i++, o += 3, q += 4) {
        const j = flip ? i - i % 3 + (3 - i % 3) % 3 : i;
        if (k) { const r = p.round; n.fromBufferAttribute(N, j); v.set(k[j * 3] * (size[0] / 2 - r) + n.x * r, k[j * 3 + 1] * (size[1] / 2 - r) + n.y * r, k[j * 3 + 2] * (size[2] / 2 - r) + n.z * r); }
        else { v.fromBufferAttribute(a, j); if (size) v.set(v.x * size[0], v.y * size[1], v.z * size[2]); }
        if (gw && gw[0] < 0) { gr[q] = h - Math.floor(h); gr[q + 3] = -1; } else if (gw) { const l = [v.x * sc[0], v.y * sc[1], v.z * sc[2]]; gr[q] = l[s1] * gw[1] + id * 3.7; gr[q + 1] = l[s2] * gw[1] + id; gr[q + 2] = l[long] * 1.1 + id * 1.3; gr[q + 3] = gw[0]; }
        v.applyMatrix4(p.m).toArray(pos, o);
        const f = ground === null ? tone : tone * (0.76 + 0.24 * Math.min(1, Math.max(0, v.y - ground) / 1.1)); col[o] = c.r * f; col[o + 1] = c.g * f; col[o + 2] = c.b * f;
        if (!flat) n.fromBufferAttribute(N, j).applyMatrix3(nm).normalize().toArray(nor, o);
        else if (i % 3 === 2) { A.fromArray(pos, o - 3); B.fromArray(pos, o - 6); n.copy(v).sub(A).cross(B.sub(A)).normalize(); for (let w = 0; w < 9; w += 3) n.toArray(nor, o - w); }
      }
    }
    const out = new T.BufferGeometry(); for (const [name, arr, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['grain', gr, 4]]) out.setAttribute(name, new T.BufferAttribute(arr, size));
    return out;
  }

  // ---------- models that follow the detail tier ----------
  let tier = 2;
  // make(tier) returns a geometry; the result is kept until the tier changes.
  const tiered = make => { let at = -1, g; return () => { if (at !== tier) { if (g) g.dispose(); g = make(tier); at = tier; } return g; }; };
  const model = (parts, opts) => tiered(t => merge(parts, t, opts));
  function solid(shape, material = mats.solid, shadow = true) { const m = new T.Mesh(shape(), material); m.userData.shape = shape; m.castShadow = shadow; m.receiveShadow = true; return m; }
  // spots: [{ x, y, z, ry, rx, rz, s, sx, sy, sz, tint, color }]
  function instanced(shape, spots, material = mats.solid, shadow = true) {
    const m = new T.InstancedMesh(shape(), material, spots.length), o = new T.Object3D(), c = new T.Color(); m.userData.shape = shape; m.castShadow = shadow; m.receiveShadow = true;
    spots.forEach((p, i) => { o.position.set(p.x, p.y || 0, p.z); o.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0, 'YXZ'); const s = p.s || 1; o.scale.set(s * (p.sx || 1), s * (p.sy || 1), s * (p.sz || 1)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(p.color || '#ffffff').multiplyScalar(p.tint || 1)); });
    m.computeBoundingSphere(); return m;
  }
  function setTier(t, root) { if (t === tier) return; tier = t; root.traverse(o => { if (o.userData.shape) o.geometry = o.userData.shape(); }); }

  // ---------- materials ----------
  const NOISE = `float hash3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
  const clock = { value: 0 }, wind = { value: 1 }, night = { value: 0 }, mats = {};
  // Painted look: soft blotches everywhere, plus streaks on wood and straw.
  mats.solid = new T.MeshLambertMaterial({ vertexColors: true });
  mats.solid.onBeforeCompile = s => {
    s.uniforms.uNight = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 grain; varying vec4 vGrain; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = grain; vAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; varying vec4 vGrain; varying vec3 vAt;\n' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
      float tone = 1. + (noise3(vAt * 2.6) - .5) * .13;
      if (vGrain.w > 0.) { float g = noise3(vGrain.xyz); tone += (g - .55) * vGrain.w * 1.6 - smoothstep(.62, .8, noise3(vGrain.xyz * vec3(1.9, 1.9, 1.3) + 9.)) * vGrain.w; }
      // Each window comes on at its own moment, and a few stay dark.
      if (vGrain.w < -.5) totalEmissiveRadiance += vec3(1.5, .82, .3) * (.7 + vGrain.x * .5) * smoothstep(vGrain.x * .5, vGrain.x * .5 + .25, uNight) * step(.1, vGrain.x);
      diffuseColor.rgb = clamp(diffuseColor.rgb * clamp(tone, .3, 1.7), 0., 1.5); // slivers can overshoot under anti-aliasing`)
      // Metal right beside a lantern's flame would otherwise be lit without limit.
      .replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(10.));\n#include <opaque_fragment>');
  };
  // Leaves and grass: lit from both sides the same way, and moved by the wind.
  mats.foliage = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mats.foliage.onBeforeCompile = s => {
    s.uniforms.uTime = clock; s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway; uniform float uTime, uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 at = instanceMatrix[3].xz;
      #else
        vec2 at = position.xz;
      #endif
      float gust = sin(uTime * 1.4 + at.x * .35 + at.y * .22) * .6 + sin(uTime * 2.7 + at.x * .9 + position.y * 2.) * .4;
      transformed.xz += vec2(gust, gust * .5) * sway * uWind; transformed.y += sin(uTime * 3.1 + position.x * 5. + position.z * 4. + at.x) * sway * .25 * uWind;`);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = clamp(diffuseColor.rgb, 0., 1.5);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  mats.glow = new T.MeshBasicMaterial({ vertexColors: true, fog: false });

  return { part, place, box, beam, cyl, ball, lump, turned, sweep, plate, poly, arch, archRing, ringPlate, bow, merge, model, tiered, solid, instanced, setTier, wood, mats, clock, wind, night, NOISE, rand, range, pick, reseed, vec, get tier() { return tier; } };
})();
