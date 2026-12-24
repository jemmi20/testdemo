// The authority on world time, needs, inventories and money. Knows nothing of
// THREE, the page or storage. State is private: read it through copies, change
// it through the operations below. Every operation returns { ok: true } or
// { ok: false, reason } and changes nothing when it fails.
//
// Where villagers stand and what they are doing belongs to Village.Agents.
Village.Simulation = (() => {
  const SCHEMA = 1, MAX = 1e9, DAY = 1440, NEEDS = ['hunger', 'energy', 'social'];
  const has = Object.hasOwn, plain = o => o !== null && typeof o === 'object' && !Array.isArray(o), copy = o => JSON.parse(JSON.stringify(o)), fail = reason => ({ ok: false, reason }), OK = Object.freeze({ ok: true });
  const sameKeys = (o, keys) => plain(o) && Object.keys(o).length === keys.length && keys.every(k => has(o, k)), clamp = v => v < 0 ? 0 : v > 100 ? 100 : v;

  // people: the roster (id, name, occupation, home, workplace).
  // placeType(id): the kind of a location, or null if there is no such place.
  function create({ config, people, placeType }) {
    const C = copy(config), IDS = people.map(p => p.id), WHO = new Map(people.map(p => [p.id, { name: p.name, occupation: p.occupation }])), PLACES = Object.keys(C.locations), RES = Object.keys(C.resources), PER_DAY = DAY * C.clock.ticksPerMinute;
    { const c = C.clock, whole = (n, a, b) => Number.isInteger(n) && n >= a && n <= b; if (!whole(c.startDay, 1, 1e6) || !whole(c.startMinute, 0, DAY - 1) || !whole(c.ticksPerMinute, 1, 1000) || !Array.isArray(c.speeds) || !c.speeds.length || !c.speeds.every(v => Number.isFinite(v) && v > 0)) throw Error('Bad simulation settings: clock'); }
    let state, rest = 0; // rest: the part of a step not yet reached

    // ---------- validation, shared by the defaults and by saved data ----------
    const goodCount = n => Number.isSafeInteger(n) && n > 0 && n <= MAX, goodMoney = n => Number.isSafeInteger(n) && n >= 0 && n <= MAX, goodStock = s => plain(s) && Object.entries(s).every(([k, n]) => has(C.resources, k) && goodCount(n));
    const goodRates = r => sameKeys(r, NEEDS) && NEEDS.every(k => Number.isFinite(r[k]) && Math.abs(r[k]) <= 1000) && r.hunger >= 0 && r.energy <= 0 && r.social <= 0, goodDay = n => Number.isFinite(n) && n >= 1 && n <= 1440;
    const goodHome = id => id === null || C.homeTypes.includes(placeType(id)), goodWork = id => id === null || placeType(id) !== null;
    function problem(s) {
      if (!sameKeys(s, ['clock', 'settings', 'villagers', 'locations'])) return 'bad_shape'; if (!sameKeys(s.clock, ['tick']) || !Number.isSafeInteger(s.clock.tick) || s.clock.tick < 0 || s.clock.tick > 1e12) return 'bad_clock';
      const t = s.settings; if (!sameKeys(t, ['speed', 'paused', 'realMinutesPerDay', 'needRates']) || !C.clock.speeds.includes(t.speed) || typeof t.paused !== 'boolean' || !goodDay(t.realMinutesPerDay) || !goodRates(t.needRates)) return 'bad_settings';
      if (!sameKeys(s.villagers, IDS)) return 'bad_villagers'; if (!sameKeys(s.locations, PLACES)) return 'bad_locations';
      for (const id of IDS) { const v = s.villagers[id]; if (!sameKeys(v, ['needs', 'inventory', 'currency', 'homeLocationId', 'workplaceLocationId'])) return 'bad_villager:' + id; if (!sameKeys(v.needs, NEEDS) || !NEEDS.every(k => Number.isFinite(v.needs[k]) && v.needs[k] >= 0 && v.needs[k] <= 100)) return 'bad_needs:' + id; if (!goodStock(v.inventory)) return 'bad_inventory:' + id; if (!goodMoney(v.currency)) return 'bad_currency:' + id; if (!goodHome(v.homeLocationId)) return 'bad_home:' + id; if (!goodWork(v.workplaceLocationId)) return 'bad_workplace:' + id; }
      for (const id of PLACES) if (!sameKeys(s.locations[id], ['inventory']) || !goodStock(s.locations[id].inventory)) return 'bad_inventory:' + id; return null;
    }
    // A fresh copy with keys always in the same order, so equal states give equal text.
    const tidy = s => ({ clock: { tick: s.clock.tick }, settings: { speed: s.settings.speed, paused: s.settings.paused, realMinutesPerDay: s.settings.realMinutesPerDay, needRates: pick(s.settings.needRates, NEEDS) }, villagers: Object.fromEntries(IDS.map(id => { const v = s.villagers[id]; return [id, { needs: pick(v.needs, NEEDS), inventory: pick(v.inventory, RES), currency: v.currency, homeLocationId: v.homeLocationId, workplaceLocationId: v.workplaceLocationId }]; })), locations: Object.fromEntries(PLACES.map(id => [id, { inventory: pick(s.locations[id].inventory, RES) }])) });
    const pick = (o, keys) => Object.fromEntries(keys.filter(k => has(o, k)).map(k => [k, o[k]]));
    function defaults() {
      const c = C.clock, villagers = {}; for (const p of people) { const v = C.villagers[p.id]; if (!v) throw Error('No starting values for ' + p.id); villagers[p.id] = { ...v, homeLocationId: p.home || null, workplaceLocationId: p.workplace || null }; }
      const s = { clock: { tick: Math.round(((c.startDay - 1) * DAY + c.startMinute) * c.ticksPerMinute) }, settings: { speed: 1, paused: false, realMinutesPerDay: c.realMinutesPerDay, needRates: C.needRates }, villagers, locations: Object.fromEntries(PLACES.map(id => [id, { inventory: C.locations[id] }])) }, bad = problem(s) || PLACES.find(id => placeType(id) === null); if (bad) throw Error('Bad simulation settings: ' + bad); return copy(tidy(s));
    }

    // ---------- time ----------
    function tick() { state.clock.tick++; const r = state.settings.needRates, k = 1 / (60 * C.clock.ticksPerMinute); for (const id of IDS) { const n = state.villagers[id].needs; n.hunger = clamp(n.hunger + r.hunger * k); n.energy = clamp(n.energy + r.energy * k); n.social = clamp(n.social + r.social * k); } }
    // Run whole steps. Does nothing while paused. Returns the number run.
    function step(n = 1) { if (state.settings.paused || !Number.isSafeInteger(n) || n < 0) return 0; for (let i = 0; i < n; i++) tick(); return n; }
    // Move on by real seconds, at the current speed. The tiny allowance keeps rounding from losing a step.
    function advance(seconds) { if (state.settings.paused || !Number.isFinite(seconds) || seconds <= 0) return 0; rest += seconds * state.settings.speed * PER_DAY / (state.settings.realMinutesPerDay * 60); const n = Math.floor(rest + 1e-6); rest -= n; return step(n); }
    function time() { const t = state.clock.tick % PER_DAY, m = t / C.clock.ticksPerMinute, whole = Math.floor(m); let phase = ''; for (const [name, from] of C.clock.phases) if (m >= from) phase = name; return { tick: state.clock.tick, day: Math.floor(state.clock.tick / PER_DAY) + 1, hour: Math.floor(whole / 60), minute: whole % 60, minuteOfDay: m, phase, speed: state.settings.speed, paused: state.settings.paused }; }
    // Change any of speed, paused, realMinutesPerDay and needRates together.
    function configure(change) { if (!plain(change) || !Object.keys(change).every(k => has(state.settings, k))) return fail('unknown_setting'); const next = { ...state, settings: { ...state.settings, ...copy(change) } }, bad = problem(next); if (bad) return fail(bad); state.settings = next.settings; return OK; }

    // ---------- resources and money ----------
    const stockOf = id => typeof id !== 'string' ? null : has(state.villagers, id) ? state.villagers[id].inventory : has(state.locations, id) ? state.locations[id].inventory : null, known = r => typeof r === 'string' && has(C.resources, r), held = (s, r) => s[r] || 0, put = (s, r, n) => { if (n) s[r] = n; else delete s[r]; };
    const check = (owners, r, n) => owners.some(o => !stockOf(o)) ? 'unknown_owner' : !known(r) ? 'unknown_resource' : !goodCount(n) ? 'bad_quantity' : null;
    function addResource(owner, r, n) { const bad = check([owner], r, n); if (bad) return fail(bad); const s = stockOf(owner), sum = held(s, r) + n; if (sum > MAX) return fail('too_many'); put(s, r, sum); return OK; }
    function removeResource(owner, r, n) { const bad = check([owner], r, n); if (bad) return fail(bad); const s = stockOf(owner); if (held(s, r) < n) return fail('not_enough'); put(s, r, held(s, r) - n); return OK; }
    function transferResource(from, to, r, n) { const bad = check([from, to], r, n); if (bad) return fail(bad); if (from === to) return fail('same_owner'); const a = stockOf(from), b = stockOf(to); if (held(a, r) < n) return fail('not_enough'); if (held(b, r) + n > MAX) return fail('too_many'); put(a, r, held(a, r) - n); put(b, r, held(b, r) + n); return OK; }
    const purse = id => typeof id === 'string' && has(state.villagers, id) ? state.villagers[id] : null;
    function transferCurrency(from, to, n) { const a = purse(from), b = purse(to); if (!a || !b) return fail('unknown_owner'); if (!goodCount(n)) return fail('bad_quantity'); if (a === b) return fail('same_owner'); if (a.currency < n) return fail('not_enough'); if (b.currency + n > MAX) return fail('too_many'); a.currency -= n; b.currency += n; return OK; }
    function setNeed(id, need, value) { const v = purse(id); if (!v) return fail('unknown_owner'); if (!NEEDS.includes(need)) return fail('unknown_need'); if (!Number.isFinite(value) || value < 0 || value > 100) return fail('bad_value'); v.needs[need] = value; return OK; }

    // ---------- reading: copies only ----------
    const villager = id => purse(id) ? { id, ...WHO.get(id), ...copy(state.villagers[id]) } : null, inventory = id => stockOf(id) ? { ...stockOf(id) } : null, currency = id => purse(id) ? purse(id).currency : null;
    function totals() { const resources = Object.fromEntries(RES.map(r => [r, 0])); let money = 0; for (const o of [...IDS, ...PLACES]) for (const [r, n] of Object.entries(stockOf(o))) resources[r] += n; for (const id of IDS) money += state.villagers[id].currency; return { resources, currency: money }; }
    const snapshot = () => ({ time: time(), settings: copy(state.settings), villagers: IDS.map(villager), locations: PLACES.map(id => ({ id, inventory: inventory(id) })), totals: totals() });

    // ---------- whole state ----------
    const exportState = () => tidy(state);
    // Takes over saved state only if every part of it is valid.
    function importState(s) { let bad; try { bad = problem(s); } catch { bad = 'bad_shape'; } if (bad) return fail(bad); state = copy(tidy(s)); rest = 0; return OK; }
    function reset() { state = defaults(); rest = 0; return OK; }
    reset();
    return { schema: SCHEMA, step, advance, time, configure, addResource, removeResource, transferResource, transferCurrency, setNeed, villager, inventory, currency, totals, snapshot, exportState, importState, reset, ids: () => [...IDS], places: () => [...PLACES], resources: () => ({ ...C.resources }), speeds: () => [...C.clock.speeds] };
  }
  return { create, SCHEMA };
})();
