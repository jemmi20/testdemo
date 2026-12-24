// Turns simulated time into light: sky, fog, sun or moon, windows and lanterns.
// It only changes colours and strengths; no model, texture or material is rebuilt.
// Between 9:30 and 15:30 every value is exactly the original daytime look.
Village.Daylight = (() => {
  const T = THREE, h = (a, b = 0) => a * 60 + b;
  // minute, sky and fog, light from above, light from below, its strength, sun colour, strength, direction, smoke colour, lamps 0 to 1
  const EAST = [0.86, 0.3, 0.4], SUN = [-9, 17, 8], WEST = [-0.88, 0.27, 0.38], MOON = [0.4, 0.8, 0.45], NIGHT = ['#17264a', '#7f9fe0', '#39405e', 0.8, '#a9c0ff', 0.85, MOON, '#4a5674', 1], KEYS = [
    [h(0), ...NIGHT], [h(4, 15), ...NIGHT], [h(5), '#4c5f8c', '#93a6d8', '#5a5566', 0.9, '#a9c0ff', 0, MOON, '#7d86a2', 0.9], [h(5, 1), '#4c5f8c', '#93a6d8', '#5a5566', 0.9, '#ff9d6b', 0, EAST, '#7d86a2', 0.9],
    [h(6, 15), '#e9b9a0', '#d9cfe6', '#8f7f72', 1.2, '#ffb37a', 1.5, EAST, '#e6cfc8', 0.35], [h(7, 30), '#c3dcd6', '#e6ebf4', '#a0967a', 1.45, '#ffdcae', 2.0, [-0.05, 0.75, 0.5], '#f6eeea', 0],
    [h(9, 30), '#a9d8d6', '#e9f0fb', '#a39c74', 1.6, '#fff1da', 2.25, SUN, '#ffffff', 0], [h(15, 30), '#a9d8d6', '#e9f0fb', '#a39c74', 1.6, '#fff1da', 2.25, SUN, '#ffffff', 0],
    [h(17, 15), '#d9d2b4', '#ecdfd6', '#a48d6c', 1.42, '#ffd092', 2.15, [-0.78, 0.55, 0.42], '#fbeedd', 0.1], [h(18, 30), '#eda878', '#e0bfcc', '#94756c', 1.18, '#ff9a55', 1.75, WEST, '#f0c4a8', 0.6],
    [h(19, 30), '#8a7298', '#a9a0cf', '#665c70', 0.98, '#ff7f50', 0, WEST, '#9a8ba6', 0.95], [h(19, 31), '#8a7298', '#a9a0cf', '#665c70', 0.98, '#a9c0ff', 0, MOON, '#9a8ba6', 0.95], [h(20, 45), ...NIGHT], [h(24), ...NIGHT],
  ].map(([at, sky, above, below, fill, sun, power, dir, smoke, lamp]) => { const len = Math.hypot(...dir), size = Math.hypot(...SUN); return { at, sky: new T.Color(sky), above: new T.Color(above), below: new T.Color(below), fill, sun: new T.Color(sun), power, dir: dir === SUN ? new T.Vector3(...SUN) : new T.Vector3(...dir).multiplyScalar(size / len), smoke: new T.Color(smoke), lamp }; });
  const SIZE = Math.hypot(...SUN), mix = (a, b, k) => a + (b - a) * k;

  function create({ gfx, world, effects }) {
    const { scene, sky, sun } = gfx, dir = new T.Vector3(), smoke = new T.Color(); let lamp = -1;
    // A few real lights sit in the lanterns. They are always present, dark by day, so nothing recompiles at dusk.
    const lights = world.lamps.map(p => { const l = new T.PointLight('#ffb765', 0, 6.5, 1.5); l.position.set(p.x, p.y, p.z); scene.add(l); return l; });
    function quality() { const n = Village.Graphics.PRESETS[gfx.settings.active].lamps; lights.forEach((l, i) => { l.visible = i < n; }); } gfx.onChange(quality); quality();
    function update(minute) {
      let i = 1; while (KEYS[i].at < minute && i < KEYS.length - 1) i++; const a = KEYS[i - 1], b = KEYS[i], u = Math.max(0, Math.min(1, (minute - a.at) / (b.at - a.at))), k = u * u * (3 - 2 * u);
      scene.background.lerpColors(a.sky, b.sky, k); scene.fog.color.copy(scene.background); sky.color.lerpColors(a.above, b.above, k); sky.groundColor.lerpColors(a.below, b.below, k); sky.intensity = mix(a.fill, b.fill, k);
      sun.color.lerpColors(a.sun, b.sun, k); sun.intensity = mix(a.power, b.power, k); dir.lerpVectors(a.dir, b.dir, k); if (!a.dir.equals(b.dir)) dir.setLength(SIZE); gfx.setSun(dir);
      lamp = mix(a.lamp, b.lamp, k); Village.Geo.night.value = lamp; Village.Geo.mats.glow.color.setScalar(1.45 + lamp * 1.1); for (const l of lights) l.intensity = 9 * lamp; effects.setLight(smoke.lerpColors(a.smoke, b.smoke, k), lamp);
    }
    return { update, lights, get lamp() { return lamp; } };
  }
  return { create };
})();
