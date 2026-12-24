// Keeps the village in the browser's local storage: the simulation's state, and
// the runtime (where villagers are and what they are doing). Three entries: the
// current save, the previous good save, and a copy of any save that was refused.
// Nothing is loaded without full validation, and nothing refused is thrown away.
Village.SaveStore = (() => {
  const KEY = 'medieval-village-sim', BACKUP = KEY + '-backup', REFUSED = KEY + '-refused', FORMAT = 'medieval-village-simulation', EVERY = 15;
  // Older save versions, each turned into the next (or the version it names) as { state, runtime }, or into { reason }. This is the only
  // way villagers can be missing from a save. The result is then checked in full, like any other save.
  // 5 added thirst and what the land gives. Both begin at their starting values; everything else is kept.
  const grow = (s, sim) => { const now = sim.starting(); if (Object.hasOwn(s, 'sources') || Object.hasOwn(s.settings.needRates, 'thirst') || Object.values(s.villagers).some(v => Object.hasOwn(v.needs, 'thirst'))) return null; return { ...s, settings: { ...s.settings, needRates: { ...s.settings.needRates, thirst: now.settings.needRates.thirst } }, villagers: Object.fromEntries(Object.entries(s.villagers).map(([id, v]) => [id, { ...v, needs: { ...v.needs, thirst: now.villagers[id] ? now.villagers[id].needs.thirst : 0 } }])), sources: now.sources }; };
  const UPGRADE = {
    // 1 kept whole steps only. The part of a step it lost is unknown, so the clock starts exactly on its step.
    1: ({ state }) => { const c = state && state.clock; return c && Object.keys(c).join() === 'tick' ? { state: { ...state, clock: { tick: c.tick, progress: 0, debt: 0 } } } : { reason: 'bad_shape' }; },
    // 2 did not save villagers. They start from their usual places, as they did then. That part is made in the form 4 has.
    2: ({ state }, { agents }) => ({ state, runtime: agents ? agents.startingRuntime() : null, version: 4 }),
    // 3 did not save what each action under way was authorized to do. Its definition says so, and the check
    // afterwards refuses it unless what the action had reserved is exactly what that definition asks for.
    3({ state, runtime }, { sim, agents }) {
      if (!agents || !runtime) return { state, runtime }; if (Object.hasOwn(runtime, 'authorizations')) return { reason: 'bad_villagers_shape', villagersOnly: true }; const authorizations = [];
      try { for (const [id, v] of Object.entries(runtime.villagers)) if (v.current) { const is = sim.actions.authorize(id, v.current.action); if (!is.ok) return { reason: 'unknown_authorization', villagersOnly: true }; authorizations.push({ action: v.current.id, ...is.permit }); } } catch { return { reason: 'bad_villagers_shape', villagersOnly: true }; }
      const number = a => +String(a.action).slice(4); return { state, runtime: { ...runtime, authorizations: authorizations.sort((a, b) => number(a) - number(b)) } };
    },
    4: ({ state, runtime }, { sim }) => { let s = null; try { s = grow(state, sim); } catch { /* not the shape 4 has */ } return s ? { state: s, runtime } : { reason: 'bad_shape' }; },
  }, FIRST_WITH_VILLAGERS = 3;
  // Everything that decides what happens next, as plain data.
  const capture = ({ sim, agents = null }) => ({ state: sim.exportState(), runtime: agents ? agents.exportRuntime() : null });
  // Takes over captured data only if all of it is valid and its parts agree. Everything is checked and made ready first, so a refusal changes nothing.
  // Without agents only the simulation's state is looked at.
  function restore({ sim, agents = null }, data) {
    let state, runtime; try { ({ state, runtime } = JSON.parse(JSON.stringify(data))); } catch { return { ok: false, reason: 'bad_shape' }; } let reason = sim.checkState(state); if (reason) return { ok: false, reason }; if (!agents) return sim.importState(state);
    reason = runtime === undefined || runtime === null ? 'no_villagers' : agents.check(runtime, state); if (reason) return { ok: false, reason, villagersOnly: true }; let place; try { place = agents.prepare(runtime); } catch { return { ok: false, reason: 'bad_villagers_shape', villagersOnly: true }; } agents.clear(); sim.importState(state); place(); return { ok: true };
  }
  // storage: a function returning a Storage object; it may throw when storage is blocked.
  // agents: leave out to keep only the simulation's state.
  function create({ sim, agents = null, storage, now = () => new Date().toISOString() }) {
    let last = null, good = null, hold = false, since = 0, status = { state: 'new', message: 'Not saved yet', at: null };
    const say = (state, message, at = status.at) => { status = { state, message, at }; return state === 'saved' || state === 'loaded'; };
    const read = k => storage().getItem(k), write = (k, v) => { const s = storage(); s.setItem(k, v); if (s.getItem(k) !== v) throw Error('write not kept'); };
    // startOver: keep only the simulation's state and send villagers to their starting places, for when their part is damaged.
    function take(raw, startOver = false) {
      let d; try { d = JSON.parse(raw); } catch { return { reason: 'it is damaged' }; } if (!d || typeof d !== 'object' || d.format !== FORMAT) return { reason: 'it is not a village save' }; const failed = r => ({ reason: `it failed a check (${r.reason})`, villagersOnly: !!r.villagersOnly });
      let version = d.schema, data = { state: d.state, runtime: d.runtime }; while (version !== sim.schema && Object.hasOwn(UPGRADE, version) && typeof version === 'number') { if (startOver && version === FIRST_WITH_VILLAGERS) { version++; continue; } data = UPGRADE[version](data, { sim, agents }); if (data.reason) return failed(data); version = data.version || version + 1; }
      if (version !== sim.schema) return { reason: `it uses save version ${String(d.schema).slice(0, 12)}, and this village reads version ${sim.schema}` }; if (startOver) data = { state: data.state, runtime: agents.startingRuntime(firstUnused(raw, d)) };
      const r = restore({ sim, agents }, data); return r.ok ? { from: d.schema, at: typeof d.savedAt === 'string' ? d.savedAt : null } : failed(r);
    }
    // Above every action number found anywhere in a damaged save, so none is used twice.
    const firstUnused = (raw, d) => { const next = d.runtime && d.runtime.next; return Math.max(1, ...[...raw.matchAll(/"job\.(\d{1,14})"/g)].map(m => +m[1] + 1), Number.isSafeInteger(next) && next <= 1e14 ? next : 1); };
    // Call once at the start. Falls back to the previous save, then to the defaults.
    function load() {
      let raw, older; try { raw = read(KEY); older = read(BACKUP); } catch { hold = true; say('unavailable', 'This browser is not allowing saves'); return 'defaults'; }
      if (raw === null && older === null) { say('new', 'Not saved yet'); return 'defaults'; } last = raw;
      const main = raw === null ? { reason: 'it is missing' } : take(raw); if (!main.reason) { good = raw; say('loaded', main.from === sim.schema ? 'Save loaded' : `Save loaded and updated from version ${main.from}`, main.at); return 'save'; }
      // Keep the refused text. If that is impossible, stop autosaving so it cannot be overwritten.
      if (raw !== null) try { write(REFUSED, raw); } catch { hold = true; } const spare = older === null ? { reason: 'none' } : take(older), kept = raw === null ? '' : hold ? ' It is still in place, and autosave is off.' : ' A copy was kept.';
      if (!spare.reason) { good = older; say('recovered', `The last save was not used: ${main.reason}. The one before it was loaded.${kept}`, spare.at); return 'backup'; }
      // Only the villagers' part is damaged, and there is nothing older: keep the goods, needs and time.
      if (main.villagersOnly) { const part = take(raw, true); if (!part.reason) { say('recovered', `Villagers were sent back to their starting places: ${main.reason}. Goods, needs and time were kept.${kept}`, part.at); return 'partly'; } } say('recovered', `The save was not used: ${main.reason}. The village started afresh.${kept}`, null); return 'defaults';
    }
    // manual: asked for by a person, which also overrides a hold or another tab.
    function save(manual = false) {
      since = 0; if (hold && !manual) return false; try {
        const found = read(KEY); if (!manual && found !== null && found !== last) return say('conflict', 'Another tab saved this village. Autosave is off here; Save now to keep this one instead');
        const at = now(), raw = JSON.stringify({ format: FORMAT, schema: sim.schema, savedAt: at, ...capture({ sim, agents }) }); if (good !== null) try { write(BACKUP, good); } catch { /* the main save matters more */ } write(KEY, raw); last = good = raw; hold = false; return say('saved', 'Saved', at);
      } catch { return say('failed', 'Could not save. This browser may be blocking storage or be out of space'); }
    }
    function tick(seconds) { since += seconds; if (since >= EVERY) save(); }
    return { load, save, tick, status: () => ({ ...status }), KEY, BACKUP, REFUSED, EVERY };
  }
  return { create, capture, restore };
})();
