// NPC state and the action interface. This file never touches THREE or the
// scene: it holds plain data, moves it over time, and accepts requests. A later
// agent (for example a local LLM) reads snapshots and sends actions; the
// renderer reads the same state and draws it.
//
// It has no clock of its own. The simulation calls update once per step, so
// villagers stop when it pauses and keep pace with its speed.
//
//   Village.Agents.request('npc.baker', { type: 'move_to', location: 'loc.fountain' })
//   Village.Agents.snapshot('npc.baker')
Village.Agents = (() => {
  const npcs = new Map(), jobs = new Map(), listeners = new Set(), SPEED = 1.5, SLICE = 0.05, ROOM = 0.62; let nextJob = 1, clock = 0, stamp = null, workplaceOf = () => null;
  const TYPES = {
    move_to: { needs: 'location (a location id) or position ({ x, z })', check(a) { if (a.location !== undefined) return Village.Locations.get(a.location) ? null : 'unknown_location'; return a.position && Number.isFinite(a.position.x) && Number.isFinite(a.position.z) ? null : 'bad_position'; } },
    face: { needs: 'facing (radians), or toward (an NPC or location id)', check: a => Number.isFinite(a.facing) || where(a.toward) ? null : 'bad_target' },
    play: { needs: 'animation (a clip name) and optional seconds', check: a => Village.Animation.list().includes(a.animation) && (a.seconds === undefined || a.seconds > 0) ? null : 'unknown_animation' },
    wait: { needs: 'seconds', check: a => a.seconds > 0 ? null : 'bad_duration' },
    work: { needs: 'nothing: go to the assigned workplace and do the usual job', check: (a, id) => workplaceOf(id) ? null : 'no_workplace' },
  };
  const where = id => { const n = npcs.get(id), l = Village.Locations.get(id); return n ? n.position : l ? l.position : null; };
  function create({ id, name, occupation, x, z, facing = 0, action = null }) {
    if (npcs.has(id)) throw Error('NPC already exists: ' + id);
    const n = { id, name, occupation, position: { x, y: Village.Nav.height(x, z), z }, facing, animation: { base: 'idle', action }, speed: 0, spawn: Object.freeze({ x, z, facing }), clip: action, queue: [], job: null }; n.before = { ...n.position, facing }; npcs.set(id, n); return n;
  }
  const emit = (type, j) => { for (const f of listeners) f({ type, job: view(j), time: +(clock * SLICE).toFixed(2), step: stamp }); };
  const view = j => j && { id: j.id, npc: j.npc, action: { ...j.action }, status: j.status, reason: j.reason || null };

  // Ask an NPC to do something. Returns at once with a job; its status goes from
  // queued to running, then done, failed, or cancelled. { replace: true } drops earlier requests.
  function request(id, action, { replace = true } = {}) {
    const n = npcs.get(id), type = action && TYPES[action.type], reason = !n ? 'unknown_npc' : !type ? 'unknown_action' : type.check(action, id), j = { id: 'job.' + nextJob++, npc: id, action: { ...action }, status: reason ? 'rejected' : 'queued', reason }; if (reason) return view(j);
    if (replace) cancel(id); jobs.set(j.id, j); n.queue.push(j); if (jobs.size > 200) for (const [k, v] of jobs) if (!['queued', 'running'].includes(v.status)) { jobs.delete(k); break; } return view(j);
  }
  function cancel(id) { const n = npcs.get(id); if (!n) return; for (const j of [n.job, ...n.queue]) if (j) { j.status = 'cancelled'; emit('cancelled', j); } n.job = null; n.queue = []; stop(n); }
  const stop = n => { n.speed = 0; n.animation.base = 'idle'; };
  function finish(n, status, reason) { const j = n.job; n.job = null; stop(n); j.status = status; j.reason = reason; emit(status, j); }

  function begin(n, j) {
    n.job = j; j.status = 'running'; const a = j.action; j.time = 0; j.stuck = 0; j.best = Infinity; j.squeeze = 0; j.tries = 0; n.animation.action = null;
    if (a.type === 'move_to' || a.type === 'work') {
      let to, facing = null; if (a.type === 'work') { const w = station(n, j); if (!w) return finish(n, 'failed', 'no_workplace'); to = w; facing = w.facing; } else if (a.location) { const l = Village.Locations.get(a.location); to = freeSpot(n, l); facing = l.interaction.facing; } else to = a.position;
      const path = Village.Nav.findPath([n.position.x, n.position.z], [to.x, to.z]); if (!path) return finish(n, 'failed', 'no_route'); j.path = path; j.at = 1; j.facing = facing; j.goal = to;
    }
    if (a.type === 'face') { const t = a.toward && where(a.toward); j.facing = t ? Math.atan2(t.x - n.position.x, t.z - n.position.z) : a.facing; } if (a.type === 'play') n.animation.action = a.animation; emit('started', j);
  }
  // Where to work: the assigned place's working spot, looked up each time and never remembered.
  // Someone settled there, or already on their way to work there, keeps it; others stand beside them.
  function station(n, j) { j.place = workplaceOf(n.id); const l = j.place && Village.Locations.get(j.place); if (!l) return null; const s = l.work || l.interaction, keeps = (o, x, z) => { const at = !o.job ? o.position : o.job.action.type === 'work' ? o.job.goal : null; return at && Math.hypot(at.x - x, at.z - z) < ROOM; }; return { ...freeSpot(n, { access: s }, keeps), facing: s.facing }; }
  // Given a new workplace on the way or on arrival: turn towards it. Same action, no second start.
  function replan(n) { const j = n.job, w = station(n, j); if (!w) return finish(n, 'failed', 'no_workplace'); const path = Village.Nav.findPath([n.position.x, n.position.z], [w.x, w.z]); if (!path) return finish(n, 'failed', 'no_route'); Object.assign(j, { path, at: 1, goal: w, facing: w.facing, stuck: 0, best: Infinity, squeeze: 0, tries: 0 }); emit('replanned', j); }
  // If someone already stands at a location, stop beside them instead.
  const stands = (o, x, z) => Math.hypot(o.position.x - x, o.position.z - z) < ROOM;
  function freeSpot(n, l, there = stands) { const c = l.access, taken = (x, z) => [...npcs.values()].some(o => o !== n && there(o, x, z)); if (!taken(c.x, c.z)) return c; for (const r of [0.75, 1.2]) for (let i = 0; i < 10; i++) { const a = i * 0.628, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (!taken(x, z) && Village.Nav.walkable(x, z)) return { x, z }; } return c; }
  const turn = (n, to, dt, rate = 9) => { const d = Math.atan2(Math.sin(to - n.facing), Math.cos(to - n.facing)); n.facing += Math.sign(d) * Math.min(Math.abs(d), rate * dt); return Math.abs(d) < 0.03; };

  function step(n, dt, blockers) {
    if (!n.job) { const j = n.queue.shift(); if (j) begin(n, j); if (!n.job) return; } if (n.job.action.type === 'work' && n.job.place !== workplaceOf(n.id)) { replan(n); if (!n.job) return; } const j = n.job, a = j.action; j.time += dt;
    if (j.path && j.at < j.path.length) {
      const p = n.position, [x, z] = j.path[j.at], dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), last = j.at === j.path.length - 1; if (l < (last ? 0.05 : 0.16)) { j.at++; j.best = Infinity; if (j.at >= j.path.length) stop(n); return; }
      // No closer for a second: find a new route and squeeze past people for a moment. Give up after a few tries.
      if (l < j.best - 0.04) { j.best = l; j.stuck = 0; } else j.stuck += dt; j.squeeze = Math.max(0, j.squeeze - dt);
      if (j.stuck > 1) { if (++j.tries > 6) return finish(n, 'failed', 'blocked'); j.stuck = 0; j.best = Infinity; j.squeeze = 1.2; const path = Village.Nav.findPath([p.x, p.z], [j.goal.x, j.goal.z]); if (path) { j.path = path; j.at = 1; } return; }
      // Step around people in the way.
      let vx = dx / l, vz = dz / l; const others = j.squeeze ? [] : blockers.filter(o => o !== p); for (const o of others) { const ox = o.x - p.x, oz = o.z - p.z, d = Math.hypot(ox, oz), ahead = ox * vx + oz * vz; if (d < 0.95 && ahead > 0) { const side = ox * vz - oz * vx > 0 ? -1 : 1, k = (0.95 - d) * 2.2; vx += dz / l * side * k; vz += -dx / l * side * k; } } const m = Math.hypot(vx, vz) || 1, s = Math.min(SPEED, l / dt);
      const [nx, nz] = Village.Nav.move(p.x, p.z, vx / m * s * dt, vz / m * s * dt, 0.22, others.map(o => ({ x: o.x, z: o.z, r: 0.2 }))), went = Math.hypot(nx - p.x, nz - p.z); turn(n, Math.atan2(vx, vz), dt); p.x = nx; p.z = nz; n.speed = went / dt; n.animation.base = 'walk'; return;
    }
    if (j.facing !== null && j.facing !== undefined && !turn(n, j.facing, dt)) return; if (a.type === 'work') n.animation.action = n.clip;
    if (a.type === 'play') { if (a.seconds === undefined || j.time < a.seconds) return a.seconds === undefined ? finish(n, 'done') : undefined; n.animation.action = null; } if (a.type === 'wait' && j.time < a.seconds) return; finish(n, 'done');
  }
  // extra: other walkers to avoid, such as the player, as { x, z }.
  // Only the simulation's steps should call this. However long dt is, walking and
  // collision are worked out in slices of at most 0.05 s, so nobody can skip through a wall.
  function update(dt, extra = [], tick = null) {
    stamp = tick; const all = [...npcs.values()], blockers = [...all.map(n => n.position), ...extra], slices = Math.max(1, Math.ceil(dt / SLICE - 1e-6)); for (const n of all) Object.assign(n.before, n.position, { facing: n.facing });
    for (let i = 0; i < slices; i++) { clock++; for (const n of all) { step(n, dt / slices, blockers); n.position.y = Village.Nav.height(n.position.x, n.position.z); } }
  }

  // Copies only, so callers cannot change the simulation by accident.
  const snapshot = id => { const n = npcs.get(id); return n ? { id: n.id, name: n.name, occupation: n.occupation, workplace: workplaceOf(n.id), spawn: { ...n.spawn }, position: { ...n.position }, facing: n.facing, animation: { ...n.animation }, job: view(n.job), queued: n.queue.length } : null; };
  // Workplaces belong to the simulation; it supplies this lookup so there is only one copy.
  const useWorkplaces = f => { workplaceOf = f; };
  return { create, useWorkplaces, request, cancel, update, snapshot, list: () => [...npcs.keys()].map(snapshot), job: id => view(jobs.get(id)) || null, onEvent(f) { listeners.add(f); return () => listeners.delete(f); }, actions: () => Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, v.needs])), read: () => npcs.values() };
})();
