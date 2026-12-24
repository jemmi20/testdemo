// NPC state and the action interface. This file never touches THREE or the
// scene: it holds plain data, moves it over time, and accepts requests. A later
// agent (for example a local LLM) reads snapshots and sends actions; the
// renderer reads the same state and draws it.
//
// It has no clock of its own. The simulation calls update once per step, so
// villagers stop when it pauses and keep pace with its speed. What each action
// is, is in actions.js. What it claims and changes is kept by the simulation.
//
//   Village.Agents.request('npc.baker', { type: 'move_to', location: 'loc.fountain' })
//   Village.Agents.snapshot('npc.baker')
Village.Agents = (() => {
  const npcs = new Map(), jobs = new Map(), listeners = new Set(), watchers = new Set(), SPEED = 1.5, SLICE = 0.05, ROOM = 0.62, LONGEST_QUEUE = 32, REMEMBERED = 200, Defs = Village.Actions; let clock = 0, stamp = null, workplaceOf = () => null, homeOf = () => null;
  // Used until a simulation is attached: gives out numbers, but has no goods or stations to claim.
  let books = (() => { let next = 1; const OK = { ok: true }; return { issue: () => 'job.' + next++, reserve: (id, actor, action) => { const t = Defs.terms(action, actor); return t.inputs.length || t.outputs.length || t.station ? { ok: false, reason: 'no_simulation' } : OK; }, commit: () => OK, close() {}, settled: () => false, authorized: () => ({ inputs: [], outputs: [], needs: {} }), claims: () => null, able: () => null, consider: () => ({ ok: false, reason: 'no_simulation' }) }; })();

  // The life of an action, and the only moves allowed between stages.
  //   requested   accepted, waiting its turn
  //   validated   its turn has come and it can be done now
  //   reserved    the goods and station it needs are set aside
  //   navigating  walking there, and turning the right way
  //   executing   doing it; only this part counts towards its duration
  //   committing  its results are being applied, all at once
  const MOVES = { requested: ['validated', 'failed', 'cancelled'], validated: ['reserved', 'failed', 'cancelled'], reserved: ['navigating', 'executing', 'failed', 'cancelled'], navigating: ['executing', 'failed', 'cancelled'], executing: ['committing', 'failed', 'cancelled'], committing: ['completed', 'failed'], completed: [], failed: [], cancelled: [], rejected: [] };
  const STATUS = { requested: 'queued', completed: 'done', failed: 'failed', cancelled: 'cancelled', rejected: 'rejected' }, statusOf = j => STATUS[j.stage] || 'running';
  // One bad listener must not stop the village, so its error is reported and the step goes on.
  const tell = (set, e) => { for (const f of [...set]) try { f(e); } catch (error) { console.error(error); } };
  function enter(j, stage) { if (!MOVES[j.stage].includes(stage)) throw Error(`An action cannot go from ${j.stage} to ${stage}`); const from = j.stage; j.stage = stage; if (watchers.size) tell(watchers, { id: j.id, npc: j.npc, from, to: stage, step: stamp }); }

  const where = id => { const n = npcs.get(id), l = Village.Locations.get(id); return n ? n.position : l ? l.position : null; };
  // What action definitions may look up.
  const world = { location: id => id ? Village.Locations.get(id) : null, station: id => Village.Locations.station(id), spot: where, workplace: id => workplaceOf(id), clips: () => Village.Animation.list(), recipe: id => Village.Recipes.get(id), resource: id => Object.hasOwn(Village.SimConfig.resources, id), home: id => homeOf(id) };
  function create({ id, name, occupation, x, z, facing = 0, action = null }) {
    if (npcs.has(id)) throw Error('NPC already exists: ' + id);
    const n = { id, name, occupation, position: { x, y: Village.Nav.height(x, z), z }, facing, animation: { base: 'idle', action }, speed: 0, spawn: Object.freeze({ x, z, facing }), clip: action, queue: [], job: null, ticket: 0, last: null }; n.before = { ...n.position, facing }; npcs.set(id, n); return n;
  }
  const emit = (type, j) => tell(listeners, { type, job: view(j), time: +(clock * SLICE).toFixed(2), step: stamp });
  const plainAction = a => a.position ? { ...a, position: { ...a.position } } : { ...a }, view = j => j && { id: j.id, npc: j.npc, action: plainAction(j.action), status: statusOf(j), reason: j.reason || null };
  // Everything there is to know about one action, as a copy.
  const detail = j => { const c = books.claims(j.id); return { ...view(j), stage: j.stage, detail: j.detail ? JSON.parse(JSON.stringify(j.detail)) : null, seconds: j.time, of: Defs.seconds(j.action), destination: j.trip && j.trip.goal ? { ...j.trip.goal } : null, reserved: c ? c.goods : [], station: c ? c.station : null, expects: expects(j), result: j.result ? JSON.parse(JSON.stringify(j.result)) : null }; };

  const expects = j => { const p = books.authorized(j.id); return p ? { inputs: p.inputs, outputs: p.outputs, needs: p.needs } : null; };

  // Takes a request apart, writes out what was left out, and checks it against this villager. Gives { action } or { action, reason }.
  function understand(id, raw) { const p = npcs.has(id) ? Defs.parse(raw, world) : { reason: 'unknown_npc' }; if (p.reason) return p; const { action } = p, def = Defs.get(action.type); if (def.fill) def.fill(action, world, id); return { action, reason: (def.valid && def.valid(action)) || (def.check && def.check(action, world, id)) || books.able(id, action) || null }; }
  // What would happen if this were asked now: what it uses and makes, where, how long, and why not. Changes nothing.
  function preview(id, raw) { const u = understand(id, raw), a = u.action; if (!a) return { action: null, reason: u.reason, detail: null }; const c = u.reason ? u : books.consider(id, a), p = books.authorize ? books.authorize(id, a).permit : null; return { action: plainAction(a), reason: c.reason || null, detail: c.detail ? JSON.parse(JSON.stringify(c.detail)) : null, seconds: p ? Defs.seconds(a) : 0, ...(p ? JSON.parse(JSON.stringify({ inputs: p.inputs, outputs: p.outputs, needs: p.needs, station: p.station })) : {}) }; }

  // Ask an NPC to do something. Returns at once with a job; its status goes from queued to
  // running, then done, failed, or cancelled. { replace: true } drops earlier requests.
  // ticket: an optional number, higher each time for the same NPC. A repeated or older one is
  // refused, so a request that gets sent twice is only carried out once, even after a reload.
  function request(id, raw, { replace = true, ticket } = {}) {
    const n = npcs.get(id), p = understand(id, raw), late = ticket !== undefined && n && (!Number.isSafeInteger(ticket) || ticket < 1 ? 'bad_ticket' : ticket <= n.ticket ? 'duplicate_request' : null);
    const reason = p.reason || late || (!replace && n.queue.length >= LONGEST_QUEUE ? 'queue_full' : null), j = { id: books.issue(), npc: id, action: p.action || { ...raw }, stage: reason ? 'rejected' : 'requested', reason: reason || null, time: 0, trip: null }; if (reason) { books.close(j.id); return view(j); }
    if (ticket !== undefined) n.ticket = ticket; if (replace) cancel(id); jobs.set(j.id, j); n.queue.push(j); if (jobs.size > REMEMBERED) for (const [k, v] of jobs) if (!['queued', 'running'].includes(statusOf(v))) { jobs.delete(k); break; } return view(j);
  }
  // Drop everything an NPC is doing and planning, or only the action with this id. An action that
  // may not be interrupted carries on. Returns what was cancelled, and what was kept.
  function cancel(id, only = null, reason = null) {
    const n = npcs.get(id), out = { cancelled: [], kept: null }; if (!n) return out; const drop = [], now = n.job; if (now && (only === null || only === now.id)) { if (reason !== 'reset' && (now.stage === 'committing' || now.stage === 'executing' && !Defs.get(now.action.type).interruptible)) out.kept = now.id; else { drop.push(now); n.job = null; stop(n); n.animation.action = null; } }
    n.queue = n.queue.filter(j => only !== null && j.id !== only || !drop.push(j)); for (const j of drop) { end(n, j, j.stage === 'committing' ? 'failed' : 'cancelled', reason); out.cancelled.push(j.id); } return out;
  }
  const stop = n => { n.speed = 0; n.animation.base = 'idle'; };
  // Every action ends here, once. Its claims are free again before anyone is told.
  function end(n, j, stage, reason = null, more = null) { books.close(j.id); enter(j, stage); j.reason = reason; j.detail = more; j.trip = null; n.last = { id: j.id, type: j.action.type, stage, reason, step: stamp }; emit(STATUS[stage], j); }
  function finish(n, stage, reason, more) { const j = n.job; n.job = null; stop(n); if (stage !== 'completed' || !Defs.keeps(j.action)) n.animation.action = null; end(n, j, stage, reason, more); }

  // Its turn has come: check it can be done now, claim what it needs, then plan the way.
  function begin(n, j) {
    n.job = j; n.animation.action = null; const def = Defs.get(j.action.type), no = def.ready && def.ready(j.action, world, n.id); if (no) return finish(n, 'failed', no); enter(j, 'validated');
    let r; try { r = books.reserve(j.id, n.id, j.action); } catch (e) { console.error(e); r = { ok: false, reason: 'bad_definition' }; } if (!r.ok) return finish(n, 'failed', r.reason, r.detail); enter(j, 'reserved'); const trip = plan(n, j); if (typeof trip === 'string') return finish(n, 'failed', trip);
    j.trip = trip; if (trip) enter(j, 'navigating'); emit('started', j);
  }
  // Where to go and how, looked up each time and never remembered. Gives null to stay put, or a reason it cannot be done.
  function plan(n, j) {
    const def = Defs.get(j.action.type), t = def.target ? def.target(j.action, world, n.id) : null; if (!t) return def.follows ? 'no_workplace' : null; const trip = { goal: null, facing: t.facing === undefined ? null : t.facing, place: t.place || null, path: null, at: 0, stuck: 0, best: Infinity, squeeze: 0, tries: 0 }; if (!t.at) return trip;
    // Someone settled at a working spot, or already on their way to work there, keeps it; others stand beside them.
    const settled = (o, x, z) => { const at = !o.job ? o.position : o.job.action.type === 'work' && o.job.trip ? o.job.trip.goal : null; return at && Math.hypot(at.x - x, at.z - z) < ROOM; },
      // At a station, whoever is heading for a spot keeps it too, so people who share one do not meet at the same point.
      claimed = (o, x, z) => stands(o, x, z) || !!(o.job && o.job.trip && o.job.trip.goal && Defs.get(o.job.action.type).station && Math.hypot(o.job.trip.goal.x - x, o.job.trip.goal.z - z) < ROOM), to = t.share ? freeSpot(n, t.at, { working: settled, station: claimed }[t.share] || stands) : t.at;
    trip.goal = { x: to.x, z: to.z }; trip.path = Village.Nav.findPath([n.position.x, n.position.z], [to.x, to.z]); trip.at = 1; return trip.path ? trip : 'no_route';
  }
  // Given a new workplace on the way or on arrival: turn towards it. Same action, no second start.
  function replan(n) { const trip = plan(n, n.job); if (typeof trip === 'string') return finish(n, 'failed', trip); n.job.trip = trip; emit('replanned', n.job); }
  // If someone already stands at a location, stop beside them instead.
  const stands = (o, x, z) => Math.hypot(o.position.x - x, o.position.z - z) < ROOM;
  function freeSpot(n, c, there = stands) { const taken = (x, z) => [...npcs.values()].some(o => o !== n && there(o, x, z)); if (!taken(c.x, c.z)) return c; for (const r of [0.75, 1.2]) for (let i = 0; i < 10; i++) { const a = i * 0.628, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (!taken(x, z) && Village.Nav.walkable(x, z)) return { x, z }; } return c; }
  const turn = (n, to, dt, rate = 9) => { const d = Math.atan2(Math.sin(to - n.facing), Math.cos(to - n.facing)); n.facing += Math.sign(d) * Math.min(Math.abs(d), rate * dt); return Math.abs(d) < 0.03; };

  // Apply the results, then say so. What they are comes from the authorization, not from here. If applying them breaks off, either nothing was changed and the
  // action fails, or everything was and it is complete. Goods never change without the action ending.
  function settle(n) {
    const j = n.job, t = books.authorized(j.id); if (j.stage !== 'committing') enter(j, 'committing'); let r; if (books.settled(j.id)) r = { ok: true }; else try { r = books.commit(j.id, { actor: n.id, type: j.action.type }); } catch (e) { r = books.settled(j.id) ? { ok: true } : { ok: false, reason: 'commit_failed', detail: { error: String(e && e.message || e).slice(0, 200) } }; }
    if (!r.ok) return finish(n, 'failed', r.reason, r.detail); j.result = { used: t.inputs, made: t.outputs, needs: t.needs }; finish(n, 'completed');
  }

  // Is this action really done? In place, for the whole time, and only now being finished. Asked before real work counts.
  function witness(id) { const j = jobs.get(id), n = j && npcs.get(j.npc); if (!n || n.job !== j || j.stage !== 'committing' || j.time < Defs.seconds(j.action)) return 'not_finished'; const p = j.trip && j.trip.path, e = p && p[p.length - 1]; return e && Math.hypot(n.position.x - e[0], n.position.z - e[1]) > 0.1 ? 'not_in_place' : null; }

  function step(n, dt, blockers) {
    if (!n.job) { const j = n.queue.shift(); if (j) begin(n, j); if (!n.job) return; } const j = n.job; if (j.stage === 'committing') return settle(n); if (j.trip && Defs.get(j.action.type).follows && j.trip.place !== workplaceOf(n.id)) { replan(n); if (!n.job) return; } const no = Defs.get(j.action.type).eligible && books.able(n.id, j.action); if (no) return finish(n, 'failed', no); const w = j.trip;
    if (w && w.path && w.at < w.path.length) {
      const p = n.position, [x, z] = w.path[w.at], dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), last = w.at === w.path.length - 1; if (l < (last ? 0.05 : 0.16)) { w.at++; w.best = Infinity; if (w.at >= w.path.length) stop(n); return; }
      // No closer for a second: find a new route and squeeze past people for a moment. Give up after a few tries.
      if (l < w.best - 0.04) { w.best = l; w.stuck = 0; } else w.stuck += dt; w.squeeze = Math.max(0, w.squeeze - dt);
      if (w.stuck > 1) { if (++w.tries > 6) return finish(n, 'failed', 'blocked'); w.stuck = 0; w.best = Infinity; w.squeeze = 1.2; const path = Village.Nav.findPath([p.x, p.z], [w.goal.x, w.goal.z]); if (path) { w.path = path; w.at = 1; } return; }
      // Step around people in the way.
      let vx = dx / l, vz = dz / l; const others = w.squeeze ? [] : blockers.filter(o => o !== p); for (const o of others) { const ox = o.x - p.x, oz = o.z - p.z, d = Math.hypot(ox, oz), ahead = ox * vx + oz * vz; if (d < 0.95 && ahead > 0) { const side = ox * vz - oz * vx > 0 ? -1 : 1, k = (0.95 - d) * 2.2; vx += dz / l * side * k; vz += -dx / l * side * k; } } const m = Math.hypot(vx, vz) || 1, s = Math.min(SPEED, l / dt);
      const [nx, nz] = Village.Nav.move(p.x, p.z, vx / m * s * dt, vz / m * s * dt, 0.22, others.map(o => ({ x: o.x, z: o.z, r: 0.2 }))), went = Math.hypot(nx - p.x, nz - p.z); turn(n, Math.atan2(vx, vz), dt); p.x = nx; p.z = nz; n.speed = went / dt; n.animation.base = 'walk'; return;
    }
    if (j.stage !== 'executing') { if (w && w.facing !== null && !turn(n, w.facing, dt)) return; enter(j, 'executing'); const g = Defs.get(j.action.type).gesture; n.animation.action = g ? g(j.action, n.id, n.clip) || null : null; }
    j.time += dt; if (j.time >= Defs.seconds(j.action)) settle(n);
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
  // The same for actions: the current one, those waiting, and how the last one ended.
  const inspect = id => { const n = npcs.get(id); return n ? { id: n.id, position: { ...n.position }, facing: n.facing, action: n.job && detail(n.job), queue: n.queue.map(detail), last: n.last && { ...n.last }, ticket: n.ticket } : null; };

  // ---------- saving ----------
  // Plain data with nothing left out that decides what happens next. Routes are kept whole, because a new
  // route from the same place can differ slightly. Heights are worked out again.
  const openEnd = v => v === Infinity ? null : v, saved = j => ({ id: j.id, action: plainAction(j.action), stage: j.stage, time: j.time, trip: j.trip && { ...j.trip, goal: j.trip.goal && { ...j.trip.goal }, path: j.trip.path && j.trip.path.map(p => [...p]), best: openEnd(j.trip.best) } });
  function exportRuntime() { return { elapsed: clock, villagers: Object.fromEntries([...npcs.values()].map(n => [n.id, { position: { x: n.position.x, z: n.position.z }, facing: n.facing, walking: n.animation.base === 'walk', gesture: n.animation.action, ticket: n.ticket, current: n.job && saved(n.job), queue: n.queue.map(saved), last: n.last && { ...n.last } }])), ...books.export() }; }
  const claimsOf = villagers => Object.entries(villagers).flatMap(([id, v]) => [v.current, ...v.queue].filter(Boolean).map(a => ({ id: a.id, actor: id, open: a === v.current, action: a.action })));
  // What is wrong with saved villagers, or null. state: the saved goods and settings they belong to.
  function check(s, state) { try { return problem(s, state); } catch { return 'bad_villagers_shape'; } }
  function problem(s, state) {
    const keys = (o, list) => o !== null && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === list.length && list.every(k => Object.hasOwn(o, k)), num = (v, most = 1e4) => Number.isFinite(v) && Math.abs(v) <= most, part = (v, most) => num(v, most) && v >= 0, whole = v => Number.isSafeInteger(v) && v >= 0, Nav = Village.Nav;
    if (!keys(s, ['elapsed', 'villagers', 'next', 'reservations', 'occupancy', 'settled', 'authorizations']) || !whole(s.elapsed)) return 'bad_villagers_shape'; if (!keys(s.villagers, [...npcs.keys()])) return 'bad_villager_list'; const clips = world.clips(), asSaved = { ...world, workplace: id => state.villagers[id].workplaceLocationId, spot: id => s.villagers[id] ? s.villagers[id].position : where(id) };
    for (const [id, v] of Object.entries(s.villagers)) {
      if (!keys(v, ['position', 'facing', 'walking', 'gesture', 'ticket', 'current', 'queue', 'last'])) return 'bad_villager_record:' + id; const { x, z } = v.position; if (!keys(v.position, ['x', 'z']) || !num(x) || !num(z) || Nav.badGround(x, z) || Nav.hits(x, z, 0.15)) return 'bad_position:' + id;
      if (!num(v.facing, 1e6) || typeof v.walking !== 'boolean' || (v.gesture !== null && !clips.includes(v.gesture)) || !whole(v.ticket)) return 'bad_villager_record:' + id; const l = v.last; if (l !== null && (!keys(l, ['id', 'type', 'stage', 'reason', 'step']) || !/^job\.\d+$/.test(l.id) || +l.id.slice(4) >= s.next || !Defs.get(l.type) || !['completed', 'failed', 'cancelled'].includes(l.stage) || (l.reason !== null && !/^[a-z_]{1,40}$/.test(l.reason)) || (l.step !== null && !whole(l.step)))) return 'bad_last_action:' + id;
      if (!Array.isArray(v.queue) || v.queue.length > LONGEST_QUEUE) return 'bad_queue:' + id;
      for (const a of [v.current, ...v.queue]) if (a) {
        const now = a === v.current, bad = 'bad_action:' + id; if (!keys(a, ['id', 'action', 'stage', 'time', 'trip'])) return bad; const p = Defs.parse(a.action, asSaved), def = p.action && Defs.get(p.action.type); if (p.reason || JSON.stringify(p.action) !== JSON.stringify(a.action) || (def.valid && def.valid(p.action)) || (def.check && !def.follows && def.check(p.action, asSaved, id))) return bad;
        if (!now) { if (a.stage !== 'requested' || a.time !== 0 || a.trip !== null) return bad; continue; } const long = Defs.seconds(p.action), w = a.trip; if (!['navigating', 'executing', 'committing'].includes(a.stage) || !part(a.time, long + 1) || (a.stage === 'navigating' ? a.time !== 0 || !w : a.stage === 'executing' ? a.time >= long && long > 0 : a.time < long)) return 'bad_progress:' + id;
        const t = def.target ? def.target(p.action, def.follows && w ? { ...asSaved, workplace: () => w.place } : asSaved, id) : null; if (!w !== !t) return 'bad_destination:' + id;
        if (w) {
          if (!keys(w, ['goal', 'facing', 'place', 'path', 'at', 'stuck', 'best', 'squeeze', 'tries']) || (w.facing !== null && !num(w.facing)) || w.place !== (t.place || null) || !part(w.stuck, 1.1) || !(w.best === null || part(w.best)) || !part(w.squeeze, 1.2) || !whole(w.tries) || w.tries > 6 || !whole(w.at)) return 'bad_route:' + id; if (!w.goal !== !t.at || !w.path !== !t.at) return 'bad_destination:' + id;
          if (w.goal) { if (!keys(w.goal, ['x', 'z']) || !num(w.goal.x) || !num(w.goal.z) || Math.hypot(w.goal.x - t.at.x, w.goal.z - t.at.z) > (t.share ? 1.21 : 0)) return 'bad_destination:' + id; if (!Array.isArray(w.path) || !w.path.length || w.path.length > 500 || w.at < 1 || w.at > Math.max(1, w.path.length) || !w.path.every(q => Array.isArray(q) && q.length === 2 && num(q[0]) && num(q[1]) && Nav.walkable(q[0], q[1]))) return 'bad_route:' + id; const e = w.path[w.path.length - 1]; if (a.stage !== 'navigating' && Math.hypot(x - e[0], z - e[1]) > 0.1) return 'not_in_place:' + id; }
        }
        // Its claims must be exactly what its definition asks for, or nothing at all once its results are applied.
        const need = Defs.terms(p.action, id), done = Array.isArray(s.settled) && s.settled.includes(a.id), sum = list => { const m = {}; for (const g of list) { const k = g.owner + ' ' + g.resource; m[k] = (m[k] || 0) + g.quantity; } return JSON.stringify(Object.entries(m).sort()); }; if (done && a.stage !== 'committing') return 'bad_settled'; if (!Array.isArray(s.reservations) || !Array.isArray(s.occupancy) || sum(s.reservations.filter(r => r.action === a.id)) !== sum(done ? [] : need.inputs)) return 'missing_reservation:' + id; const seat = s.occupancy.find(o => o.action === a.id); if ((seat ? seat.station : null) !== (done ? null : need.station)) return 'missing_occupancy:' + id;
      }
    } return books.check(s, state, claimsOf(s.villagers));
  }
  // Back to the start, telling nobody. Action numbers still carry on.
  function clear() { for (const n of npcs.values()) { for (const j of [n.job, ...n.queue]) if (j) books.close(j.id); const { x, z, facing } = n.spawn; place(n, x, z, facing); n.animation.base = 'idle'; n.animation.action = n.clip; n.job = n.last = null; n.queue = []; n.ticket = 0; } jobs.clear(); clock = 0; stamp = null; }
  function place(n, x, z, facing) { Object.assign(n.position, { x, y: Village.Nav.height(x, z), z }); n.facing = facing; n.speed = 0; Object.assign(n.before, n.position, { facing }); }
  // Everyone at their usual place with nothing to do, in the same form as a save. For older saves, which
  // never recorded villagers, and for starting them over on purpose. next: the first action number to give out.
  const startingRuntime = (next = 1) => ({ elapsed: 0, villagers: Object.fromEntries([...npcs.values()].map(n => [n.id, { position: { x: n.spawn.x, z: n.spawn.z }, facing: n.spawn.facing, walking: false, gesture: n.clip, ticket: 0, current: null, queue: [], last: null }])), next, reservations: [], occupancy: [], settled: [], authorizations: [] });
  // Gets saved villagers that passed the check above ready, and returns the function that puts them in place
  // once their goods are. Everything that could go wrong is done here, before anything changes.
  function prepare(s) {
    s = JSON.parse(JSON.stringify(s)); const back = (id, a) => ({ id: a.id, npc: id, action: a.action, stage: a.stage, reason: null, time: a.time, trip: a.trip && { ...a.trip, best: a.trip.best === null ? Infinity : a.trip.best } }), claims = claimsOf(s.villagers), ready = Object.entries(s.villagers).map(([id, v]) => ({ n: npcs.get(id), v, y: Village.Nav.height(v.position.x, v.position.z), job: v.current && back(id, v.current), queue: v.queue.map(a => back(id, a)) }));
    return () => {
      const r = books.load(s, claims); if (!r.ok) throw Error('Saved actions refused: ' + r.reason); jobs.clear(); clock = s.elapsed; stamp = clock ? books.tick() : null;
      for (const { n, v, y, job, queue } of ready) { Object.assign(n.position, { x: v.position.x, y, z: v.position.z }); n.facing = v.facing; n.speed = 0; Object.assign(n.before, n.position, { facing: n.facing }); n.animation.base = v.walking ? 'walk' : 'idle'; n.animation.action = v.gesture; n.ticket = v.ticket; n.last = v.last; n.job = job; n.queue = queue; for (const j of [job, ...queue]) if (j) jobs.set(j.id, j); }
    };
  }
  // For a reset while running: end every action properly, then send everyone back. Tickets stay used.
  function reset() { for (const id of npcs.keys()) cancel(id, null, 'reset'); for (const n of npcs.values()) { place(n, n.spawn.x, n.spawn.z, n.spawn.facing); n.animation.action = n.clip; n.last = null; } }

  // Workplaces belong to the simulation; it supplies this lookup so there is only one copy.
  const useWorkplaces = f => { workplaceOf = f; };
  // From now on this simulation keeps the numbers, claims and results. If its goods are replaced, actions that had claimed some fail.
  function attach(sim) { books = sim.actions; homeOf = id => sim.villager(id).homeLocationId; books.witness(witness); books.onDrop(ids => { for (const n of npcs.values()) if (n.job && ids.includes(n.job.id)) finish(n, 'failed', 'goods_replaced'); }); }
  const listen = set => f => { set.add(f); return () => set.delete(f); };
  return { create, useWorkplaces, attach, request, preview, cancel, update, snapshot, inspect, list: () => [...npcs.keys()].map(snapshot), job: id => view(jobs.get(id)) || null, action: id => jobs.has(id) ? detail(jobs.get(id)) : null, onEvent: listen(listeners), onStage: listen(watchers), stages: () => JSON.parse(JSON.stringify(MOVES)), actions: () => Object.fromEntries(Defs.list().map(d => [d.type, d.needs])), read: () => npcs.values(), exportRuntime, startingRuntime, check, prepare, clear, reset };
})();
