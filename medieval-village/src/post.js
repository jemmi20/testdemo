// Draws the village at the chosen resolution, then scales it to the screen with a
// sharp bicubic filter. High and Ultra add contact shading, glow and a warm grade.
// Adapted from Gem Rumble's post.js, tuned for a wider view.
Village.Post = (renderer, scene, camera) => {
  const T = THREE, quad = new T.Mesh(new T.PlaneGeometry(2, 2)), stage = new T.Scene(), flatCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false; stage.add(quad);
  const target = (o = {}) => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, ...o });
  const pass = (uniforms, frag, defines = {}) => new T.ShaderMaterial({
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), defines, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 uv0; void main(){ uv0 = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec2 uv0;\n' + frag,
  });
  const main = target({ depthBuffer: true, samples: 4, depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType) });
  const ao = [target({ type: T.UnsignedByteType }), target({ type: T.UnsignedByteType })];
  const glow = [4, 8, 16].map(div => ({ div, a: target(), b: target() }));

  const DEPTH = `uniform sampler2D depth; uniform float near, far;
    float dist(vec2 p){ float d = texture2D(depth, p).x; return near * far / (far - d * (far - near)); }`;
  const aoMat = pass({ depth: main.depthTexture, near: camera.near, far: camera.far, px: new T.Vector2(), view: new T.Vector2() }, DEPTH + `
    uniform vec2 px, view;
    vec3 at(vec2 p){ float z = dist(p); return vec3((p * 2. - 1.) * view * z, -z); }
    void main(){
      vec3 p = at(uv0);
      if (-p.z > 90.) { gl_FragColor = vec4(1.); return; }
      // Take each slope from the nearer neighbour so edges stay clean.
      vec3 r = at(uv0 + vec2(px.x, 0.)) - p, l = p - at(uv0 - vec2(px.x, 0.)), u = at(uv0 + vec2(0., px.y)) - p, d = p - at(uv0 - vec2(0., px.y));
      vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
      vec2 cell = mod(floor(gl_FragCoord.xy), 4.);
      float turn = (cell.x * 4. + cell.y) / 16. * 6.2832, sum = 0.;
      for (int i = 0; i < SAMPLES; i++) {
        float k = (float(i) + .5) / float(SAMPLES), a = turn + float(i) * 2.39996;
        vec3 v = at(uv0 + vec2(cos(a), sin(a)) * sqrt(k) * RADIUS / (view * -p.z * 2.)) - p;
        float len = length(v);
        sum += max(0., dot(n, v) / (len + .001) - .12) * smoothstep(RADIUS * 1.6, RADIUS * .3, len);
      }
      gl_FragColor = vec4(mix(clamp(1. - sum * 2.4 / float(SAMPLES), 0., 1.), 1., smoothstep(50., 90., -p.z)));
    }`, { SAMPLES: 10, RADIUS: '0.75' });
  const aoBlur = pass({ map: ao[0].texture, depth: main.depthTexture, near: camera.near, far: camera.far, px: new T.Vector2() }, DEPTH + `
    uniform sampler2D map; uniform vec2 px;
    void main(){
      float z = dist(uv0), sum = 0., w = 0.;
      for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) {
        vec2 p = uv0 + (vec2(float(x), float(y)) - 1.5) * px; float k = max(.001, 1. - abs(dist(p) - z) * 3.);
        sum += texture2D(map, p).r * k; w += k;
      }
      gl_FragColor = vec4(sum / w);
    }`);
  const bright = pass({ map: main.texture, px: new T.Vector2() }, `uniform sampler2D map; uniform vec2 px;
    void main(){
      vec3 c = vec3(0.);
      for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) c += clamp(texture2D(map, uv0 + (vec2(float(x), float(y)) - .5) * px).rgb, vec3(0.), vec3(4.));
      c *= .25; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.95, 1.7, m), 1.);
    }`);
  const blur = pass({ map: null, dir: new T.Vector2() }, `uniform sampler2D map; uniform vec2 dir;
    void main(){
      gl_FragColor = texture2D(map, uv0) * .227 + (texture2D(map, uv0 + dir * 1.385) + texture2D(map, uv0 - dir * 1.385)) * .316
        + (texture2D(map, uv0 + dir * 3.231) + texture2D(map, uv0 - dir * 3.231)) * .0703;
    }`);
  const final = pass({ map: main.texture, ao: ao[1].texture, g0: glow[0].a.texture, g1: glow[1].a.texture, g2: glow[2].a.texture, size: new T.Vector2(), sharp: 0 }, `
    uniform sampler2D map, ao, g0, g1, g2; uniform vec2 size; uniform float sharp;
    vec3 tap(vec2 p){ return clamp(texture2D(map, p / size).rgb, vec3(0.), vec3(4.)); }
    // Catmull-Rom bicubic upscale in nine reads, plus a little sharpening. The
    // result is held within the nearest pixels' range so edges don't ring.
    vec3 upscale(){
      vec2 p = uv0 * size, m = floor(p - .5) + .5, f = p - m;
      vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f);
      vec2 w = w1 + w2, a = m - 1., b = m + w2 / w, d = m + 2.;
      vec3 c = (tap(vec2(a.x, a.y)) * w0.x + tap(vec2(b.x, a.y)) * w.x + tap(vec2(d.x, a.y)) * w3.x) * w0.y
        + (tap(vec2(a.x, b.y)) * w0.x + tap(vec2(b.x, b.y)) * w.x + tap(vec2(d.x, b.y)) * w3.x) * w.y
        + (tap(vec2(a.x, d.y)) * w0.x + tap(vec2(b.x, d.y)) * w.x + tap(vec2(d.x, d.y)) * w3.x) * w3.y;
      vec3 p0 = tap(m), p1 = tap(m + vec2(1., 0.)), p2 = tap(m + vec2(0., 1.)), p3 = tap(m + 1.);
      vec3 around = (tap(p + vec2(1., 0.)) + tap(p - vec2(1., 0.)) + tap(p + vec2(0., 1.)) + tap(p - vec2(0., 1.))) * .25;
      return clamp(c + (c - around) * .5, min(min(p0, p1), min(p2, p3)), max(max(p0, p1), max(p2, p3)));
    }
    void main(){
      vec3 c = sharp > 0. ? upscale() : texture2D(map, uv0).rgb;
      #if GRADE
      c *= mix(vec3(.36, .29, .33), vec3(1.), texture2D(ao, uv0).r);
      c += texture2D(g0, uv0).rgb * .22 + texture2D(g1, uv0).rgb * .2 + texture2D(g2, uv0).rgb * .18;
      c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.03) * vec3(1.02, 1.01, .97);
      c = mix(c, .8 + .2 * (1. - exp((.8 - c) / .2)), step(.8, c)); // ease highlights into white
      c *= 1. - .12 * smoothstep(.45, .95, length(uv0 - .5) * 1.25);
      #endif
      c = clamp(c, 0., 1.); c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
      c += (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) / 255.; // hides banding in the haze
      gl_FragColor = vec4(c, 1.);
    }`, { GRADE: 1 });

  let effects = true;
  const run = (material, to) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(stage, flatCam); };
  return {
    // w and h are the drawing resolution; the canvas itself can be larger.
    setup(w, h, on, samples) {
      const s = new T.Vector2(w, h), out = renderer.getDrawingBufferSize(new T.Vector2());
      this.height = h; effects = on;
      main.setSize(w, h); final.uniforms.size.value.copy(s); final.uniforms.sharp.value = h < out.y - 1 ? 1 : 0;
      if (final.defines.GRADE !== +on) { final.defines.GRADE = +on; final.needsUpdate = true; }
      if (!on) { [...ao, ...glow.flatMap(g => [g.a, g.b])].forEach(t => t.dispose()); return; }
      const size = (t, div) => t.setSize(Math.max(1, Math.ceil(s.x / div)), Math.max(1, Math.ceil(s.y / div)));
      ao.forEach(t => size(t, 2)); glow.forEach(g => { size(g.a, g.div); size(g.b, g.div); });
      aoMat.uniforms.px.value.set(1 / ao[0].width, 1 / ao[0].height); aoBlur.uniforms.px.value.copy(aoMat.uniforms.px.value);
      this.lens();
      bright.uniforms.px.value.set(2 / s.x, 2 / s.y);
      if (aoMat.defines.SAMPLES !== samples) { aoMat.defines.SAMPLES = samples; aoMat.needsUpdate = true; }
    },
    // Call when the field of view changes.
    lens() { const tan = Math.tan(camera.fov * Math.PI / 360); aoMat.uniforms.view.value.set(tan * camera.aspect, tan); },
    render() {
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      if (effects) { run(aoMat, ao[0]); run(aoBlur, ao[1]); }
      if (effects) glow.forEach((g, i) => {
        if (i === 0) run(bright, g.a);
        for (const [from, to, x, y] of [[i ? glow[i - 1].a : g.a, g.b, 1, 0], [g.b, g.a, 0, 1]]) {
          blur.uniforms.map.value = from.texture; blur.uniforms.dir.value.set(x / g.a.width, y / g.a.height); run(blur, to);
        }
      });
      run(final, null);
    },
  };
};
