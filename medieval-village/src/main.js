// Starts everything and runs the frame loop: input, NPC state, effects, camera,
// drawing. Also drives the small on-screen panel. The simulation runs on real
// time beside the picture, so pausing it never stops the camera or the visitor.
(() => {
  const V = Village, $ = s => document.querySelector(s), gfx = V.Graphics.create($('#view')), { scene, camera } = gfx; let world, effects, cam, player, time = 0, last = null, labels = [], showLabels = false, sim, store, inspector, daylight;
    function start() {
    V.Geo.setTier(V.Graphics.PRESETS[gfx.settings.active].tier, scene); world = V.World.build(); scene.add(world.group); effects = V.Effects.build(world); scene.add(effects.group);
    sim = V.Simulation.create({ config: V.SimConfig, people: V.People, placeType: id => { const l = V.Locations.get(id); return l ? l.type : null; } }); store = V.SaveStore.create({ sim, storage: () => localStorage }); store.load(); V.Agents.useWorkplaces(id => sim.villager(id).workplaceLocationId);
    V.Villagers.build(scene, world); player = V.Player.create(scene); cam = V.Camera.create(camera); V.Input.attach($('#view')); gfx.attach(world, effects); daylight = V.Daylight.create({ gfx, world, effects }); inspector = V.Inspector.create({ sim, store, agents: V.Agents, locations: V.Locations });
    makeLabels(); wire(); setMode('overview'); addEventListener('pagehide', () => store.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) store.save(); });
    advance(0); document.body.classList.add('ready'); requestAnimationFrame(frame);
    V.app = { sim, store, inspector, daylight, tickWorld, gfx, scene, camera, world, effects, player, cam, advance, setMode, draw: gfx.render, setLabels, get time() { return time; }, set paused(v) { paused = v; last = null; } };
  }
  let paused = false; const NOTHING = { x: 0, y: 0, drag: { x: 0, y: 0, panX: 0, panY: 0, zoom: 0 }, lookX: 0, lookY: 0, zoom: 0, run: false, pressed: {} };
  // One step of the world. Tests call this directly with their own input.
  function advance(dt, i = NOTHING) {
    time += dt; const exploring = cam.mode === 'explore', people = []; for (const n of V.Agents.read()) people.push({ x: n.position.x, z: n.position.z, r: 0.2 });
    if (exploring) player.update(i.x, i.y, cam.yaw, i.run, dt, people); V.Agents.update(dt, exploring ? [player.position] : []); if (V.Demo.update()) showDemo(); daylight.update(sim.time().minuteOfDay); effects.update(time, dt); V.Villagers.draw(time, dt); player.draw(time, dt);
    if (cam.update(i, dt, player)) gfx.post.lens(); if (exploring) gfx.shadowArea(player.position.x, player.position.z, 17); else { const v = cam.view, half = Math.max(11, Math.min(27, v.dist * 0.93)); gfx.shadowArea(v.x, v.z - (half > 20 ? 2.5 : 0), half); } if (showLabels) placeLabels();
  }
  // Real time, not the clamped picture step, so a slow picture does not slow the world.
  // A gap over a second (a hidden tab, a sleeping computer) counts as one second.
  function tickWorld(real) { const s = Math.min(1, real); sim.advance(s); store.tick(s); inspector.tick(s); }
  function frame(now) {
    requestAnimationFrame(frame); if (paused) return; const real = last === null ? 0 : Math.max(0, (now - last) / 1000), dt = Math.min(0.05, real); last = now; const i = V.Input.read();
    if (i.pressed.mode) setMode(cam.mode === 'overview' ? 'explore' : 'overview'); if (i.pressed.reset) cam.reset(player); if (i.pressed.settings) toggleSettings(); if (i.pressed.labels) setLabels(!showLabels); if (i.pressed.wave && cam.mode === 'explore') player.wave();
    if (i.pressed.sim) toggleSim(); if (i.pressed.pause) inspector.pause(); tickWorld(real); advance(dt, i); gfx.render(); gfx.tick(real); showStats();
  }

  // ---------- panel ----------
  const HELP = { overview: 'Drag to orbit, right-drag or WASD to pan, scroll to zoom', explore: 'WASD or arrows to walk, Shift to run, drag to look, F to wave' };
  function setMode(m) { cam.setMode(m, player); player.show(m === 'explore'); document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); $('#help').textContent = HELP[m]; }
  // Both panels use the right-hand side, so opening one closes the other.
  function toggleSim() { if (inspector.toggle() && !$('#settings').hidden) toggleSettings(); }
  function toggleSettings() { const p = $('#settings'); if (p.hidden && inspector.open) inspector.toggle(false); p.hidden = !p.hidden; $('#gear').setAttribute('aria-expanded', !p.hidden); }
  function showDemo() { $('#demo').textContent = V.Demo.running ? 'Stop scripted walk' : 'Scripted walk'; $('#demo').setAttribute('aria-pressed', V.Demo.running); }
  function showGfx() { const s = gfx.settings; document.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === s.preset)); $('[data-g=auto]').textContent = s.preset === 'auto' ? `Auto (${s.active})` : 'Auto'; $('#scale').value = s.scale; $('#scaleText').textContent = s.scale + '%'; }
  let shown = 0; function showStats() { if (time - shown < 0.5 || $('#settings').hidden) return; shown = time; const r = gfx.renderer.info.render; $('#stats').textContent = `${Math.round(gfx.fps)} fps, ${gfx.settings.height}p, ${r.calls} draw calls, ${(r.triangles / 1e6).toFixed(2)}M triangles`; }
  function wire() {
    const click = (el, f) => { el.onclick = () => { f(); el.blur(); }; }; document.querySelectorAll('[data-mode]').forEach(b => click(b, () => setMode(b.dataset.mode))); click($('#reset'), () => cam.reset(player)); click($('#gear'), toggleSettings); click($('#simOpen'), toggleSim); click($('#labels'), () => setLabels(!showLabels)); click($('#demo'), () => { V.Demo.running ? V.Demo.stop() : V.Demo.start(); showDemo(); });
    document.querySelectorAll('[data-g]').forEach(b => click(b, () => gfx.choose(b.dataset.g))); $('#scale').oninput = e => gfx.choose(gfx.settings.preset, +e.target.value); gfx.onChange(showGfx); showGfx();
  }
  // Name tags read from the same data an agent would see.
  function makeLabels() { const add = (kind, text, at) => { const el = document.createElement('div'); el.className = 'tag ' + kind; el.textContent = text; $('#tags').append(el); labels.push({ el, at }); }; for (const l of V.Locations.list()) add('place', l.name, () => l.type === 'plaza' ? [l.interaction.x, l.interaction.y + 0.2, l.interaction.z] : [l.position.x, l.position.y + (l.type === 'bridge' ? 0.1 : 2.6), l.position.z]); for (const n of V.Agents.list()) add('person', n.occupation === 'villager' ? n.name : `${n.name}, ${n.occupation}`, () => { const p = V.Villagers.rig(n.id).root.position; return [p.x, p.y + 1.95, p.z]; }); }
  function setLabels(on) { showLabels = on; $('#tags').hidden = !on; $('#labels').setAttribute('aria-pressed', on); if (on) placeLabels(); }
  const v = new THREE.Vector3(); function placeLabels() { camera.updateMatrixWorld(); const taken = []; for (const l of labels) { v.set(...l.at()); const d = v.distanceTo(camera.position); v.project(camera); const on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && d < 60; l.el.style.display = on ? '' : 'none'; if (!on) continue; const w = l.w || (l.w = l.el.offsetWidth + 6), x = (v.x + 1) / 2 * innerWidth; let y = (1 - v.y) / 2 * innerHeight; for (let o, n = 0; n < 8 && (o = taken.find(q => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - y) < 26)); n++) y = o.y - 26; taken.push({ x, y, w }); // move up until clear of earlier tags
    l.el.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } }

  // Let the loading message appear before the heavy building work starts.
  requestAnimationFrame(() => setTimeout(() => { try { start(); } catch (e) { $('#loading').textContent = 'The village could not start: ' + e.message; throw e; } }, 20));
})();
