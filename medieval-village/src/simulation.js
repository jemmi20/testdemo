// The authority on world time, needs, inventories and money. Knows nothing of
// THREE, the page or storage. State is private: read it through copies, change
// it through the operations below. Every operation returns { ok: true } or
// { ok: false, reason } and changes nothing when it fails.
//
// Time is one whole number of fixed steps. Real time reaches it as whole
// microseconds (accrue), waits as progress and debt, and is run off in steps (run).
//
// Where villagers stand and what they are doing belongs to Village.Agents, which
// moves only when a step here tells it to (onStep). What an action is authorized to use
// and make, and whether that was applied, is kept here beside the goods (actions).
Village.Simulation = (() => {
  const SCHEMA = 5, MAX = 1e9, DAY = 1440, NEEDS = ['hunger', 'energy', 'social', 'thirst'];
  const has = Object.hasOwn, plain = o => o !== null && typeof o === 'object' && !Array.isArray(o), copy = o => JSON.parse(JSON.stringify(o)), fail = reason => ({ ok: false, reason }), OK = Object.freeze({ ok: true });
  const sameKeys = (o, keys) => plain(o) && Object.keys(o).length === keys.length && keys.every(k => has(o, k)), clamp = v => v < 0 ? 0 : v > 100 ? 100 : v;

  // people: the roster (id, name, occupation, home, workplace).
  // placeType(id): the kind of a location, or null if there is no such place.
  // probe(point): called at each stage of applying an action's results. For checks, which may throw from it.
  function create({ config, people, placeType, probe = () => {} }) {
    const C = copy(config), IDS = people.map(p => p.id), WHO = new Map(people.map(p => [p.id, { name: p.name, occupation: p.occupation }])), PLACES = Object.keys(C.locations), RES = Object.keys(C.resources), SOURCES = C.sources || {}, SPRINGS = Object.keys(SOURCES), PER_DAY = DAY * C.clock.ticksPerMinute;
    { const c = C.clock, whole = (n, a, b) => Number.isInteger(n) && n >= a && n <= b; if (!whole(c.startDay, 1, 1e6) || !whole(c.startMinute, 0, DAY - 1) || !whole(c.ticksPerMinute, 1, 1000) || !Array.isArray(c.speeds) || !c.speeds.length || !c.speeds.every(v => Number.isFinite(v) && v > 0)) throw Error('Bad simulation settings: clock'); }
    const STATIONS = C.stations || {}; for (const [id, s] of Object.entries(STATIONS)) if (!plain(s) || placeType(s.location) === null || !Number.isInteger(s.capacity) || s.capacity < 1 || s.capacity > 100) throw Error('Bad simulation settings: ' + id);
    for (const [id, s] of Object.entries(SOURCES)) if (!/^source\./.test(id) || !plain(s) || placeType(s.location) === null || !has(C.resources, s.resource) || ![s.capacity, s.regrow, s.start + 1].every(n => Number.isSafeInteger(n) && n > 0 && n <= 1e6) || s.start > s.capacity) throw Error('Bad simulation settings: ' + id);
    let state, crumbs = 0, busy = false, settle = () => {}; const followers = [], MOST_DEBT = PER_DAY * 30;
    // Progress towards the next step is counted in whole units, so no rounding can creep in:
    // each real microsecond adds speed x PER_DAY of them, and a step costs this many.
    const cost = s => Math.round(s.realMinutesPerDay * 60e6);

    // ---------- validation, shared by the defaults and by saved data ----------
    const within = (n, most) => Number.isSafeInteger(n) && n >= 0 && !Object.is(n, -0) && n <= most;
    const goodCount = n => Number.isSafeInteger(n) && n > 0 && n <= MAX, goodMoney = n => Number.isSafeInteger(n) && n >= 0 && n <= MAX, goodStock = s => plain(s) && Object.entries(s).every(([k, n]) => has(C.resources, k) && goodCount(n));
    const goodRates = r => sameKeys(r, NEEDS) && NEEDS.every(k => Number.isFinite(r[k]) && Math.abs(r[k]) <= 1000) && r.hunger >= 0 && r.thirst >= 0 && r.energy <= 0 && r.social <= 0, goodDay = n => Number.isFinite(n) && n >= 1 && n <= 1440;
    const goodHome = id => id === null || C.homeTypes.includes(placeType(id)), goodWork = id => id === null || placeType(id) !== null;
    function problem(s) {
      if (!sameKeys(s, ['clock', 'settings', 'villagers', 'locations', 'sources'])) return 'bad_shape'; if (!sameKeys(s.clock, ['tick', 'progress', 'debt']) || !within(s.clock.tick, 1e12)) return 'bad_clock';
      const t = s.settings; if (!sameKeys(t, ['speed', 'paused', 'realMinutesPerDay', 'needRates']) || !C.clock.speeds.includes(t.speed) || typeof t.paused !== 'boolean' || !goodDay(t.realMinutesPerDay) || !goodRates(t.needRates)) return 'bad_settings'; if (!within(s.clock.progress, cost(t) - 1) || !within(s.clock.debt, MOST_DEBT)) return 'bad_timing';
      if (!sameKeys(s.villagers, IDS)) return 'bad_villagers'; if (!sameKeys(s.locations, PLACES)) return 'bad_locations';
      for (const id of IDS) { const v = s.villagers[id]; if (!sameKeys(v, ['needs', 'inventory', 'currency', 'homeLocationId', 'workplaceLocationId'])) return 'bad_villager:' + id; if (!sameKeys(v.needs, NEEDS) || !NEEDS.every(k => Number.isFinite(v.needs[k]) && v.needs[k] >= 0 && v.needs[k] <= 100)) return 'bad_needs:' + id; if (!goodStock(v.inventory)) return 'bad_inventory:' + id; if (!goodMoney(v.currency)) return 'bad_currency:' + id; if (!goodHome(v.homeLocationId)) return 'bad_home:' + id; if (!goodWork(v.workplaceLocationId)) return 'bad_workplace:' + id; }
      for (const id of PLACES) if (!sameKeys(s.locations[id], ['inventory']) || !goodStock(s.locations[id].inventory)) return 'bad_inventory:' + id;
      if (!sameKeys(s.sources, SPRINGS)) return 'bad_sources'; for (const id of SPRINGS) { const v = s.sources[id], d = SOURCES[id]; if (!sameKeys(v, ['stock', 'progress']) || !within(v.stock, d.capacity) || !within(v.progress, v.stock < d.capacity ? d.regrow - 1 : 0)) return 'bad_source:' + id; } return null;
    }
    // A fresh copy with keys always in the same order, so equal states give equal text.
    const tidy = s => ({ clock: { tick: s.clock.tick, progress: s.clock.progress, debt: s.clock.debt }, settings: { speed: s.settings.speed, paused: s.settings.paused, realMinutesPerDay: s.settings.realMinutesPerDay, needRates: pick(s.settings.needRates, NEEDS) }, villagers: Object.fromEntries(IDS.map(id => { const v = s.villagers[id]; return [id, { needs: pick(v.needs, NEEDS), inventory: pick(v.inventory, RES), currency: v.currency, homeLocationId: v.homeLocationId, workplaceLocationId: v.workplaceLocationId }]; })), locations: Object.fromEntries(PLACES.map(id => [id, { inventory: pick(s.locations[id].inventory, RES) }])), sources: Object.fromEntries(SPRINGS.map(id => [id, { stock: s.sources[id].stock, progress: s.sources[id].progress }])) });
    const pick = (o, keys) => Object.fromEntries(keys.filter(k => has(o, k)).map(k => [k, o[k]]));
    function defaults() {
      const c = C.clock, villagers = {}; for (const p of people) { const v = C.villagers[p.id]; if (!v) throw Error('No starting values for ' + p.id); villagers[p.id] = { ...v, homeLocationId: p.home || null, workplaceLocationId: p.workplace || null }; }
      const s = { clock: { tick: Math.round(((c.startDay - 1) * DAY + c.startMinute) * c.ticksPerMinute), progress: 0, debt: 0 }, settings: { speed: 1, paused: false, realMinutesPerDay: c.realMinutesPerDay, needRates: C.needRates }, villagers, locations: Object.fromEntries(PLACES.map(id => [id, { inventory: C.locations[id] }])), sources: Object.fromEntries(SPRINGS.map(id => [id, { stock: SOURCES[id].start, progress: 0 }])) }, bad = problem(s) || PLACES.find(id => placeType(id) === null); if (bad) throw Error('Bad simulation settings: ' + bad); return copy(tidy(s));
    }

    // ---------- time ----------
    function tick() { state.clock.tick++; const r = state.settings.needRates, k = 1 / (60 * C.clock.ticksPerMinute); for (const id of IDS) { const n = state.villagers[id].needs; n.hunger = clamp(n.hunger + r.hunger * k); n.energy = clamp(n.energy + r.energy * k); n.social = clamp(n.social + r.social * k); n.thirst = clamp(n.thirst + r.thirst * k); } for (const id of SPRINGS) { const s = state.sources[id], d = SOURCES[id]; if (s.stock < d.capacity && ++s.progress >= d.regrow) { s.stock++; s.progress = 0; } } for (const f of followers) f(state.clock.tick); }
    // Something that moves with the simulation, called once at the end of every step.
    function onStep(f) { followers.push(f); return () => { const i = followers.indexOf(f); if (i >= 0) followers.splice(i, 1); }; }
    // A follower may pause or restore the simulation, but cannot start steps inside a step.
    function each(more) { if (busy) return 0; busy = true; let n = 0; try { while (!state.settings.paused && more(n)) { tick(); n++; } } finally { busy = false; } return n; }
    // Run whole steps at once, beside whatever is owed. For tools and checks. Does nothing while paused. Returns the number run.
    function step(n = 1) { return Number.isSafeInteger(n) && n > 0 ? each(i => i < n) : 0; }
    // Owe the simulation some real time, in whole microseconds, at the current speed. Nothing is owed while paused.
    function accrue(micros) {
      if (state.settings.paused || !Number.isSafeInteger(micros) || micros <= 0) return false; const c = state.clock, price = cost(state.settings), sum = c.progress + micros * state.settings.speed * PER_DAY, debt = c.debt + Math.floor(sum / price); if (!Number.isSafeInteger(sum) || debt > MOST_DEBT) return false; c.debt = debt; c.progress = sum % price; return true;
    }
    // Run up to this many of the steps owed. Returns the number run.
    function run(most = Infinity) { return each(n => { if (n >= most || state.clock.debt < 1) return false; state.clock.debt--; return true; }); }
    // Owe some real seconds and run them all now. For tools and checks; the page uses the scheduler, which spreads the work.
    function advance(seconds) { if (state.settings.paused || !Number.isFinite(seconds) || seconds <= 0) return 0; const exact = seconds * 1e6 + crumbs, micros = Math.round(exact); if (micros > 0 && !accrue(micros)) return 0; crumbs = exact - micros; return run(); }
    function time() { const t = state.clock.tick % PER_DAY, m = t / C.clock.ticksPerMinute, whole = Math.floor(m); let phase = ''; for (const [name, from] of C.clock.phases) if (m >= from) phase = name; return { tick: state.clock.tick, day: Math.floor(state.clock.tick / PER_DAY) + 1, hour: Math.floor(whole / 60), minute: whole % 60, minuteOfDay: m, phase, between: state.clock.progress / cost(state.settings), debt: state.clock.debt, speed: state.settings.speed, paused: state.settings.paused }; }
    // Whoever feeds in real time registers here, so time already gone by is owed under the old settings before they change.
    const beforeChange = f => { settle = f; };
    // Change any of speed, paused, realMinutesPerDay and needRates together.
    function configure(change) { settle(); if (!plain(change) || !Object.keys(change).every(k => has(state.settings, k))) return fail('unknown_setting'); const next = { clock: state.clock, settings: { ...state.settings, ...copy(change), ...(plain(change.needRates) ? { needRates: { ...state.settings.needRates, ...change.needRates } } : {}) }, villagers: state.villagers, locations: state.locations, sources: state.sources }, had = cost(state.settings); if (!goodDay(next.settings.realMinutesPerDay)) return fail('bad_settings'); const price = cost(next.settings); next.clock = { ...state.clock, progress: Math.min(price - 1, Math.floor(state.clock.progress / had * price)) }; const bad = problem(next); if (bad) return fail(bad); if (price !== had) state.clock.progress = next.clock.progress; state.settings = next.settings; return OK; }

    // ---------- resources and money ----------
    const stockOf = id => typeof id !== 'string' ? null : has(state.villagers, id) ? state.villagers[id].inventory : has(state.locations, id) ? state.locations[id].inventory : null, known = r => typeof r === 'string' && has(C.resources, r), held = (s, r) => s[r] || 0, put = (s, r, n) => { if (n) s[r] = n; else delete s[r]; };
    const check = (owners, r, n) => owners.some(o => !stockOf(o)) ? 'unknown_owner' : !known(r) ? 'unknown_resource' : !goodCount(n) ? 'bad_quantity' : null;
    // Goods set aside for an action stay in their owner's stock, but nothing else may take them.
    const setAside = (owner, r) => { let n = 0; for (const a of state.books.live.values()) for (const g of goodsOf(a)) if (g.owner === owner && g.resource === r) n += g.quantity; return n; }, lack = (owner, r, n) => { const has = heldBy(state, owner, r); return has < n ? 'not_enough' : has - setAside(owner, r) < n ? 'reserved' : null; };
    // What an owner has. A source counts as the owner of what is ripe, but only actions may take from it, and nothing can be put back.
    const heldBy = (s, owner, r) => has(SOURCES, owner) ? SOURCES[owner].resource === r ? s.sources[owner].stock : 0 : held((has(s.villagers, owner) ? s.villagers : s.locations)[owner].inventory, r);
    function addResource(owner, r, n) { const bad = check([owner], r, n); if (bad) return fail(bad); const s = stockOf(owner), sum = held(s, r) + n; if (sum > MAX) return fail('too_many'); put(s, r, sum); return OK; }
    function removeResource(owner, r, n) { const bad = check([owner], r, n); if (bad) return fail(bad); const s = stockOf(owner), short = lack(owner, r, n); if (short) return fail(short); put(s, r, held(s, r) - n); return OK; }
    function transferResource(from, to, r, n) { const bad = check([from, to], r, n); if (bad) return fail(bad); if (from === to) return fail('same_owner'); const a = stockOf(from), b = stockOf(to), short = lack(from, r, n); if (short) return fail(short); if (held(b, r) + n > MAX) return fail('too_many'); put(a, r, held(a, r) - n); put(b, r, held(b, r) + n); return OK; }
    const purse = id => typeof id === 'string' && has(state.villagers, id) ? state.villagers[id] : null;
    function transferCurrency(from, to, n) { const a = purse(from), b = purse(to); if (!a || !b) return fail('unknown_owner'); if (!goodCount(n)) return fail('bad_quantity'); if (a === b) return fail('same_owner'); if (a.currency < n) return fail('not_enough'); if (b.currency + n > MAX) return fail('too_many'); a.currency -= n; b.currency += n; return OK; }
    function setNeed(id, need, value) { const v = purse(id); if (!v) return fail('unknown_owner'); if (!NEEDS.includes(need)) return fail('unknown_need'); if (!Number.isFinite(value) || value < 0 || value > 100) return fail('bad_value'); v.needs[need] = value; return OK; }
    // Where someone works from now on, or null for nowhere. For development until a later version manages jobs.
    function setWorkplace(id, location) { const v = purse(id); if (!v) return fail('unknown_owner'); if (location !== null && (typeof location !== 'string' || !goodWork(location))) return fail('unknown_location'); v.workplaceLocationId = location; return OK; }

    // ---------- actions: identity, authorization, claims and results ----------
    // Village.Agents decides what happens; this keeps the books. Every action has a number that is
    // never used again. While it waits or runs it is live. A live action may be authorized once (reserve),
    // then apply its results once (commit), then it is closed and forgotten. A closed or unknown action
    // can do nothing, so no list of finished ones is needed.
    //
    // The authorization says who does it, which kind of action it is, what it uses and makes and for whom,
    // which needs it changes, and the station it holds. It is worked out here from the definition, never
    // taken from the caller, and it is frozen. Claims and results are both read from it, so what is applied
    // is always what was authorized.
    const PERMIT = ['actor', 'type', 'inputs', 'outputs', 'needs', 'station'], freeze = o => { if (o && typeof o === 'object') Object.values(Object.freeze(o)).forEach(freeze); return o; }, text = o => JSON.stringify(o);
    const live = id => typeof id === 'string' ? state.books.live.get(id) : undefined, goodsOf = a => a.permit && !a.settled ? a.permit.inputs : [], seatOf = a => a.permit && !a.settled ? a.permit.station : null, users = station => { const out = []; for (const [id, a] of state.books.live) if (seatOf(a) === station) out.push(id); return out; };
    function issue() { const id = 'job.' + state.books.next++; state.books.live.set(id, { permit: null, settled: false }); return id; }
    // The same owner and resource listed twice counts as one larger amount.
    function merged(list) { const out = []; for (const g of list) { const same = out.find(o => o.owner === g.owner && o.resource === g.resource); if (same) same.quantity += g.quantity; else out.push({ owner: g.owner, resource: g.resource, quantity: g.quantity }); } return out; }
    // taking: goods to be used up, which may come from a source.
    const badGoods = (list, taking = false) => { if (!Array.isArray(list)) return 'bad_goods'; for (const g of list) { const bad = !plain(g) ? 'bad_goods' : taking && typeof g.owner === 'string' && has(SOURCES, g.owner) ? SOURCES[g.owner].resource !== g.resource ? 'unknown_resource' : goodCount(g.quantity) ? null : 'bad_quantity' : check([g.owner], g.resource, g.quantity); if (bad) return bad; } return null; }, badNeeds = change => !plain(change) || Object.entries(change).some(([k, v]) => !NEEDS.includes(k) || !Number.isFinite(v)) ? 'bad_needs' : null;
    // What this villager may do with this action, by its definition. Changes nothing.
    function authorize(actor, action) {
      if (!purse(actor)) return fail('unknown_actor'); if (!plain(action) || !Village.Actions.get(action.type)) return fail('bad_definition'); const a = copy(action), d = Village.Actions.get(a.type), wrong = d.valid && d.valid(a); if (wrong) return fail(wrong); const t = Village.Actions.terms(a, actor), bad = badGoods(t.inputs, true) || badGoods(t.outputs) || badNeeds(t.needs); if (bad) return fail(bad); if (t.station !== null && (typeof t.station !== 'string' || !has(STATIONS, t.station))) return fail('unknown_station');
      return { ok: true, permit: freeze({ actor, type: a.type, inputs: merged(t.inputs), outputs: merged(t.outputs), needs: pick(t.needs, NEEDS), station: t.station }) };
    }
    // Why this villager may not do this now, by occupation and workplace, or null.
    const able = (actor, action) => { const d = Village.Actions.get(action.type); return d && d.eligible && purse(actor) ? d.eligible(action, { occupation: WHO.get(actor).occupation, workplace: state.villagers[actor].workplaceLocationId }) : null; };
    // Could this start now? Gives its authorization, or the reason it cannot. Changes nothing.
    function consider(actor, action) {
      const is = authorize(actor, action); if (!is.ok) return is; const no = able(actor, action); if (no) return fail(no); const { inputs, station } = is.permit;
      for (const g of inputs) { const why = lack(g.owner, g.resource, g.quantity); if (why) return { ...fail(why), detail: { ...g, available: heldBy(state, g.owner, g.resource) - setAside(g.owner, g.resource) } }; }
      if (station !== null) { const by = users(station); if (by.length >= STATIONS[station].capacity) return { ...fail('station_busy'), detail: { station, usedBy: by } }; } return is;
    }
    // Authorize an action and claim everything it needs, or do nothing. Its results are checked now too, so nobody sets out for nothing.
    function reserve(id, actor, action) {
      const a = live(id); if (!a || a.permit) return fail('unknown_action'); const is = consider(actor, action); if (!is.ok) return is; state.books.live.set(id, { permit: is.permit, action: copy(action), settled: false }); return OK;
    }
    // Does everything the caller says about an action match its authorization? Parts left out are not checked, and never used.
    function agrees(permit, said) {
      if (said === undefined) return true; const sorted = list => text(merged(list).map(g => text([g.owner, g.resource, g.quantity])).sort());
      try { if (!plain(said)) return false; const s = copy(said); return Object.keys(said).every(k => PERMIT.includes(k) && (k === 'inputs' || k === 'outputs' ? !badGoods(s[k], k === 'inputs') && sorted(s[k]) === sorted(permit[k]) : k === 'needs' ? !badNeeds(s[k]) && text(pick(s[k], NEEDS)) === text(permit[k]) : s[k] === permit[k])); } catch { return false; }
    }
    // Apply exactly what was authorized: use up what the action claimed, make its outputs, change its
    // villager's needs, free its station and mark it settled. The new state is built beside the old one and
    // swapped in by a single assignment, so a refusal or an error at any earlier point leaves everything as it was.
    // Real work also needs a witness: Village.Agents, saying the villager is in place and the time is up.
    // said: optional, any parts of the authorization as the caller understands them. One difference and it is refused.
    // It can be set only once.
    const nobody = () => 'not_finished'; let witness = nobody;
    function commit(id, said) {
      const a = live(id); if (!a || !a.permit) return fail('unknown_action'); if (a.settled) return fail('already_committed'); const P = a.permit; if (!agrees(P, said)) return fail('not_authorized'); const no = able(P.actor, a.action) || (Village.Actions.get(P.type).proof ? witness(id) : null); if (no) return fail(no); probe('checked', id);
      const next = { ...state, villagers: { ...state.villagers }, locations: { ...state.locations }, sources: { ...state.sources }, books: { next: state.books.next, live: new Map(state.books.live) } }, fresh = new Set(), record = owner => { const group = has(next.villagers, owner) ? next.villagers : next.locations; if (!fresh.has(owner)) { fresh.add(owner); group[owner] = copy(group[owner]); } return group[owner]; };
      for (const g of P.inputs) { if (has(SOURCES, g.owner)) { const s = next.sources[g.owner]; if (s.stock < g.quantity) return fail('not_enough'); next.sources[g.owner] = { ...s, stock: s.stock - g.quantity }; continue; } const s = record(g.owner).inventory, left = held(s, g.resource) - g.quantity; if (left < 0) return fail('not_enough'); put(s, g.resource, left); } probe('inputs taken', id);
      for (const g of P.outputs) { const s = record(g.owner).inventory, sum = held(s, g.resource) + g.quantity; if (sum > MAX) return fail('too_many'); put(s, g.resource, sum); } probe('outputs made', id);
      const n = record(P.actor).needs; for (const [k, v] of Object.entries(P.needs)) n[k] = clamp(n[k] + v); probe('needs changed', id);
      next.books.live.set(id, { ...a, settled: true }); probe('claims released', id); state = next; probe('applied', id); return OK;
    }
    // Finished, failed or cancelled: whatever it still claims is free again.
    const close = id => state.books.live.delete(id), settled = id => !!live(id) && live(id).settled, authorized = id => { const a = live(id); return a && a.permit ? copy(a.permit) : null; };
    // Claims rest on the goods they were made against. When those are replaced, the actions holding them are dropped.
    let onDrop = () => {}; function drop() { const ids = []; for (const [id, a] of state.books.live) if (goodsOf(a).length) { ids.push(id); state.books.live.delete(id); } if (ids.length) onDrop(ids); }
    const number = id => typeof id === 'string' && /^job\.[1-9]\d{0,14}$/.test(id) ? +id.slice(4) : 0, inOrder = () => [...state.books.live].sort((a, b) => number(a[0]) - number(b[0]));
    const exportBooks = () => ({ next: state.books.next, reservations: inOrder().flatMap(([id, a]) => goodsOf(a).map(g => ({ action: id, ...g }))), occupancy: inOrder().filter(([, a]) => seatOf(a) !== null).map(([id, a]) => ({ action: id, station: seatOf(a) })), settled: inOrder().filter(([, a]) => a.settled).map(([id]) => id), authorizations: inOrder().filter(([, a]) => a.permit).map(([id, a]) => ({ action: id, ...copy(a.permit) })) });
    // What is wrong with saved books, or null. world: the state they belong to. actions: every waiting or running action as { id, actor, open, action }.
    function checkBooks(b, world, actions) {
      if (!Number.isSafeInteger(b.next) || b.next < 1 || b.next > 1e14 || ![b.reservations, b.occupancy, b.settled, b.authorizations].every(Array.isArray)) return 'bad_actions'; const open = new Map(), ids = new Set(); for (const a of actions) { const n = number(a.id); if (!n || n >= b.next || ids.has(a.id)) return 'bad_action_id'; ids.add(a.id); if (a.open) open.set(a.id, a); }
      const done = new Set(b.settled); if (done.size !== b.settled.length || b.settled.some(id => !open.has(id))) return 'bad_settled'; const sum = new Map(), claimed = new Set(), used = {};
      for (const r of b.reservations) { if (!sameKeys(r, ['action', 'owner', 'resource', 'quantity']) || badGoods([r], true)) return 'bad_reservation'; if (!open.has(r.action) || done.has(r.action)) return 'orphan_reservation'; const once = r.action + ' ' + r.owner + ' ' + r.resource, k = r.owner + ' ' + r.resource; if (claimed.has(once)) return 'bad_reservation'; claimed.add(once); sum.set(k, (sum.get(k) || 0) + r.quantity); if (sum.get(k) > heldBy(world, r.owner, r.resource)) return 'over_reserved'; }
      const seated = new Set(); for (const o of b.occupancy) { if (!sameKeys(o, ['action', 'station']) || typeof o.station !== 'string' || !has(STATIONS, o.station) || seated.has(o.action)) return 'bad_occupancy'; if (!open.has(o.action) || done.has(o.action)) return 'orphan_occupancy'; seated.add(o.action); if ((used[o.station] = (used[o.station] || 0) + 1) > STATIONS[o.station].capacity) return 'over_capacity'; }
      // Every action under way has one authorization. It must be what its definition gives, and its claims must be what it authorizes.
      const seen = new Set(); for (const p of b.authorizations) {
        if (!sameKeys(p, ['action', ...PERMIT]) || seen.has(p.action)) return 'bad_authorization'; const a = open.get(p.action); if (!a) return 'orphan_authorization'; seen.add(p.action); const is = authorize(a.actor, a.action), over = done.has(p.action); if (!is.ok || text({ action: p.action, ...is.permit }) !== text(p)) return 'wrong_authorization';
        if (text(b.reservations.filter(r => r.action === p.action).map(r => [r.owner, r.resource, r.quantity])) !== text(over ? [] : p.inputs.map(g => [g.owner, g.resource, g.quantity]))) return 'wrong_reservation'; if (seated.has(p.action) !== (!over && p.station !== null) || b.occupancy.some(o => o.action === p.action && o.station !== p.station)) return 'wrong_occupancy';
      } return seen.size === open.size ? null : 'missing_authorization';
    }
    // Takes over saved books that belong to the state now in place, only if they pass the check above.
    function importBooks(b, actions) { const bad = checkBooks(b, state, actions); if (bad) return fail(bad); const books = { next: Math.max(b.next, state.books.next), live: new Map() }; for (const a of actions) { const p = b.authorizations.find(q => q.action === a.id); books.live.set(a.id, { permit: p ? freeze(copy(pick(p, PERMIT))) : null, action: copy(a.action), settled: b.settled.includes(a.id) }); } state = { ...state, books }; return OK; }
    const actions = { tick: () => state.clock.tick, issue, authorize, consider, able, reserve, commit, close, settled, authorized, claims: id => { const a = live(id); return a ? { goods: copy(goodsOf(a)), station: seatOf(a) } : null; }, export: exportBooks, check: checkBooks, load: importBooks, onDrop(f) { onDrop = f; }, witness(f) { if (witness === nobody) witness = f; } };

    // ---------- reading: copies only ----------
    const workplace = id => purse(id) ? purse(id).workplaceLocationId : null;
    // How much of an owner's stock is set aside, by resource; and every station with who is using it.
    const reserved = owner => Object.fromEntries(RES.map(r => [r, setAside(owner, r)]).filter(e => e[1])), sources = () => SPRINGS.map(id => { const d = SOURCES[id], s = state.sources[id]; return { id, name: d.name, location: d.location, resource: d.resource, capacity: d.capacity, stock: s.stock, reserved: setAside(id, d.resource), minutesEach: d.regrow / C.clock.ticksPerMinute, progress: s.progress / d.regrow }; }), stations = () => Object.entries(STATIONS).map(([id, s]) => ({ id, ...s, usedBy: users(id) }));
    const villager = id => purse(id) ? { id, ...WHO.get(id), ...copy(state.villagers[id]), inventory: inventory(id) } : null, inventory = id => stockOf(id) ? pick(stockOf(id), RES) : null, currency = id => purse(id) ? purse(id).currency : null;
    function totals() { const resources = Object.fromEntries(RES.map(r => [r, 0])); let money = 0; for (const o of [...IDS, ...PLACES]) for (const [r, n] of Object.entries(stockOf(o))) resources[r] += n; for (const id of IDS) money += state.villagers[id].currency; return { resources, currency: money }; }
    const snapshot = () => ({ time: time(), settings: copy(state.settings), villagers: IDS.map(villager), locations: PLACES.map(id => ({ id, inventory: inventory(id) })), totals: totals() });

    // ---------- whole state ----------
    const exportState = () => tidy(state);
    // Takes over saved state only if every part of it is valid.
    function importState(s) { const bad = checkState(s); if (bad) return fail(bad); settle(); replace(copy(tidy(s))); return OK; }
    function reset() { settle(); replace(defaults()); return OK; }
    // Action numbers carry on, so an old one can never come back.
    function replace(s) { state = { ...s, books: state.books }; crumbs = 0; drop(); }
    const checkState = s => { try { return problem(s); } catch { return 'bad_shape'; } };
    state = { ...defaults(), books: { next: 1, live: new Map() } };
    return { schema: SCHEMA, onStep, beforeChange, step, accrue, run, advance, time, configure, addResource, removeResource, transferResource, transferCurrency, setNeed, setWorkplace, actions, workplace, reserved, stations, sources, starting: defaults, checkState, villager, inventory, currency, totals, snapshot, exportState, importState, reset, ids: () => [...IDS], places: () => [...PLACES], resources: () => ({ ...C.resources }), speeds: () => [...C.clock.speeds] };
  }
  return { create, SCHEMA };
})();
