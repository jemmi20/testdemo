// Starts everything and runs the frame loop: input, NPC state, effects, camera,
// drawing. Also drives the small on-screen panel. The scheduler decides how far the
// simulation and its villagers move. The camera, the visitor and the scenery run on
// real time, so pausing the simulation never stops them.
(() => {
  const V = Village, $ = s => document.querySelector(s), gfx = V.Graphics.create($('#view')), { scene, camera } = gfx; let world, effects, cam, player, time = 0, last = null, labels = [], showLabels = false, sim, store, inspector, daylight, scheduler, chain;
    function start() {
    V.Geo.setTier(V.Graphics.PRESETS[gfx.settings.active].tier, scene); world = V.World.build(); scene.add(world.group); effects = V.Effects.build(world); scene.add(effects.group);
    sim = V.Simulation.create({ config: V.SimConfig, people: V.People, placeType: id => { const l = V.Locations.get(id); return l ? l.type : null; } }); V.Villagers.build(scene, world); player = V.Player.create(scene); scheduler = V.Scheduler.create({ sim, agents: V.Agents, others: () => cam.mode === 'explore' ? [player.position] : [] });
    // Loading comes after the villagers exist, because a save also puts them back where they were.
    store = V.SaveStore.create({ sim, agents: V.Agents, storage: () => localStorage }); store.load(); cam = V.Camera.create(camera); V.Input.attach($('#view')); gfx.attach(world, effects); daylight = V.Daylight.create({ gfx, world, effects }); chain = V.ProductionChain.create({ sim }); inspector = V.Inspector.create({ sim, store, agents: V.Agents, locations: V.Locations, scheduler, chain });
    makeLabels(); wire(); setMode('overview');
    // Hidden, frozen or closing: settle what is owed, stop owing, save. Coming back starts counting afresh.
    const leave = () => { scheduler.suspend(); store.save(); }, back = () => { if (!document.hidden && !paused) { last = null; scheduler.resume(); } }; addEventListener('pagehide', leave); addEventListener('pageshow', back); for (const [name, f] of [['visibilitychange', () => document.hidden ? leave() : back()], ['freeze', leave], ['resume', back]]) document.addEventListener(name, f); if (document.hidden) scheduler.suspend();
    advance(0); document.body.classList.add('ready'); requestAnimationFrame(frame);
    V.app = { sim, store, chain, scheduler, inspector, daylight, tickWorld, gfx, scene, camera, world, effects, player, cam, advance, setMode, draw: gfx.render, setLabels, get time() { return time; }, set paused(v) { paused = v; last = null; scheduler.rebase(); if (v) scheduler.suspend(); else scheduler.resume(); } };
  }
  let paused = false; const NOTHING = { x: 0, y: 0, drag: { x: 0, y: 0, panX: 0, panY: 0, zoom: 0 }, lookX: 0, lookY: 0, zoom: 0, run: false, pressed: {} };
  // One picture's worth of the visitor, camera and scenery. Villagers are only drawn here; the scheduler moves them.
  function advance(dt, i = NOTHING) {
    time += dt; const exploring = cam.mode === 'explore', people = []; for (const n of V.Agents.read()) people.push({ x: n.position.x, z: n.position.z, r: 0.2 });
    if (exploring) player.update(i.x, i.y, cam.yaw, i.run, dt, people); if (V.Demo.update()) showDemo(); const t = sim.time(); daylight.update(t.minuteOfDay); effects.update(time, dt); V.Villagers.draw(dt, t.between, t.paused); player.draw(time, dt);
    if (cam.update(i, dt, player)) gfx.post.lens(); if (exploring) gfx.shadowArea(player.position.x, player.position.z, 17); else { const v = cam.view, half = Math.max(11, Math.min(27, v.dist * 0.93)); gfx.shadowArea(v.x, v.z - (half > 20 ? 2.5 : 0), half); } if (showLabels) placeLabels();
  }
  function housekeeping(real) { const s = Math.min(1, real); store.tick(s); inspector.tick(s); }
  // One frame of the simulation without the page's clock. For checks.
  function tickWorld(real) { scheduler.feed(real); housekeeping(real); }
  function frame(now) {
    requestAnimationFrame(frame); if (paused) return; const real = last === null ? 0 : Math.max(0, (now - last) / 1000), dt = Math.min(0.05, real); last = now; const i = V.Input.read();
    if (i.pressed.mode) setMode(cam.mode === 'overview' ? 'explore' : 'overview'); if (i.pressed.reset) cam.reset(player); if (i.pressed.settings) toggleSettings(); if (i.pressed.labels) setLabels(!showLabels); if (i.pressed.wave && cam.mode === 'explore') player.wave();
    if (i.pressed.sim) toggleSim(); if (i.pressed.pause) inspector.pause(); scheduler.frame(now); housekeeping(real); advance(dt, i); gfx.render(); gfx.tick(real); showStats();
  }

  // ---------- panel ----------
  const HELP = { overview: 'Drag to orbit, right-drag or WASD to pan, scroll to zoom', explore: 'WASD or arrows to walk, Shift to run, drag to look, F to wave' };
  function setMode(m) { cam.setMode(m, player); player.show(m === 'explore'); document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); $('#help').textContent = HELP[m]; }
  // Both panels use the right-hand side, so opening one closes the other.
  function toggleSim() { if (inspector.toggle() && !$('#settings').hidden) toggleSettings(); }
  function toggleSettings() { const p = $('#settings'); if (p.hidden && inspector.open) inspector.toggle(false); p.hidden = !p.hidden; $('#gear').setAttribute('aria-expanded', !p.hidden); }
  function showDemo() { $('#demo').textContent = V.Demo.running ? 'Stop scripted walk' : 'Scripted walk'; $('#demo').setAttribute('aria-pressed', V.Demo.running); }
  function showChain() { $('#chain').textContent = chain.running ? 'Stop production test' : 'Production chain test'; $('#chain').setAttribute('aria-pressed', chain.running); }
  function showGfx() { const s = gfx.settings; document.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === s.preset)); $('[data-g=auto]').textContent = s.preset === 'auto' ? `Auto (${s.active})` : 'Auto'; $('#scale').value = s.scale; $('#scaleText').textContent = s.scale + '%'; }
  let shown = 0; function showStats() { if (time - shown < 0.5 || $('#settings').hidden) return; shown = time; const r = gfx.renderer.info.render; $('#stats').textContent = `${Math.round(gfx.fps)} fps, ${gfx.settings.height}p, ${r.calls} draw calls, ${(r.triangles / 1e6).toFixed(2)}M triangles`; }
  function wire() {
    const click = (el, f) => { el.onclick = () => { f(); el.blur(); }; }; document.querySelectorAll('[data-mode]').forEach(b => click(b, () => setMode(b.dataset.mode))); click($('#reset'), () => cam.reset(player)); click($('#gear'), toggleSettings); click($('#simOpen'), toggleSim); click($('#labels'), () => setLabels(!showLabels)); click($('#chain'), () => { if (chain.running) return chain.stop(); chain.start(); if (!inspector.open) toggleSim(); inspector.show('#cSays'); }); chain.onChange(showChain); showChain(); click($('#demo'), () => { if (chain.running) chain.stop(); V.Demo.running ? V.Demo.stop() : V.Demo.start(); showDemo(); });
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
