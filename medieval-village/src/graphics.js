// Renderer, lights and graphics settings. Presets follow Gem Rumble's: each sets
// a drawing height, detail tier, shadow size and effects; Auto steps down until
// the frame rate holds. The picture is then scaled up to the window.
Village.Graphics = (() => {
  const PRESETS = {
    low: { height: 540, shadow: 1024, tier: 0, ground: 1024, plants: 0.3, puffs: 0.4, lamps: 0 },
    medium: { height: 900, shadow: 2048, tier: 1, ground: 2048, plants: 0.6, puffs: 0.7, lamps: 3 },
    high: { height: 1440, shadow: 3072, tier: 2, ground: 4096, plants: 1, puffs: 1, lamps: 6, post: true, ao: 10 },
    ultra: { height: 2160, shadow: 4096, tier: 3, ground: 4096, plants: 1, puffs: 1, lamps: 6, post: true, ao: 20 },
  }, AUTO = [['high', 1440], ['medium', 900], ['medium', 720], ['low', 540]], KEY = 'medieval-village-gfx';

  function create(canvas) {
    const T = THREE, renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }), scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 16 / 9, 0.3, 260); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.info.autoReset = false;
    scene.background = new T.Color('#a9d8d6'); scene.fog = new T.Fog('#a9d8d6', 42, 118);
    const sky = new T.HemisphereLight('#e9f0fb', '#a39c74', 1.6), sun = new T.DirectionalLight('#fff1da', 2.25); sun.castShadow = true; scene.add(sky, sun, sun.target);
    const post = Village.Post(renderer, scene, camera), set = { preset: 'auto', scale: 100 }, listeners = []; let step = 0, world = null, effects = null, slow = 0, frames = 0, since = 0, fps = 0;
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && (s.preset === 'auto' || Object.hasOwn(PRESETS, s.preset))) { set.preset = s.preset; set.scale = clean(s.scale); } } catch { /* storage blocked or damaged: use the defaults */ }
    function clean(v) { return Math.max(50, Math.min(200, Math.round(v / 25) * 25 || 100)); }
    const now = () => set.preset === 'auto' ? AUTO[step] : [set.preset, PRESETS[set.preset].height];

    function apply() {
      const w = innerWidth, h = innerHeight, [name, height] = now(), p = PRESETS[name], most = Math.min(8192, renderer.capabilities.maxTextureSize) / Math.max(w, h), ratio = Math.min(most, Math.min(devicePixelRatio, height / h) * set.scale / 100);
      renderer.setPixelRatio(Math.min(most, Math.max(devicePixelRatio, ratio))); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      if (sun.shadow.mapSize.x !== p.shadow) { sun.shadow.mapSize.set(p.shadow, p.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } sun.shadow.radius = p.post ? 2 : 1.2; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
      const H = Math.max(1, Math.floor(h * ratio)); post.setup(Math.max(1, Math.floor(w * ratio)), H, !!p.post, p.ao || 10); if (world) { Village.Geo.setTier(p.tier, scene); world.ground.setTexture(Math.min(p.ground, renderer.capabilities.maxTextureSize)); for (const q of world.plants) q.mesh.count = Math.round(q.all * p.plants); effects.setQuality(p.puffs, H); } listeners.forEach(f => f());
    }
    function choose(preset, scale = set.scale) { if (preset !== 'auto' && !PRESETS[preset]) throw Error('Unknown preset: ' + preset); if (preset !== set.preset) step = 0; set.preset = preset; set.scale = clean(scale); slow = 0; apply(); try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* not saved, still applied */ } }
    // The shadow map follows the view: wide for the overview, tight around the player.
    const SUN = new T.Vector3(-9, 17, 8); function shadowArea(x, z, half) { const texel = half * 2 / sun.shadow.mapSize.x, s = v => Math.round(v / (texel * 8)) * texel * 8; sun.target.position.set(s(x), 0, s(z)); sun.position.copy(sun.target.position).addScaledVector(SUN, 2.4); const c = sun.shadow.camera; if (c.right !== half) { c.left = c.bottom = -half; c.right = c.top = half; c.near = 5; c.far = 110; c.updateProjectionMatrix(); } }
    function render() { renderer.info.reset(); post.render(); }
    // Counts frames; in Auto, three slow seconds in a row drop one step.
    function tick(dt) { frames++; since += dt; if (since < 1) return; fps = frames / since; frames = since = 0; if (set.preset !== 'auto' || fps >= 55) slow = 0; else if (++slow >= 3 && step < AUTO.length - 1) { step++; slow = 0; apply(); } }
    addEventListener('resize', apply); return { renderer, scene, camera, sun, sky, post, apply, choose, shadowArea, render, tick, setSun: v => SUN.copy(v), attach(w, e) { world = w; effects = e; apply(); }, onChange: f => listeners.push(f), get settings() { return { ...set, active: now()[0], height: post.height }; }, get fps() { return fps; } };
  }
  return { create, PRESETS };
})();
