// Keeps the simulation in the browser's local storage. Three entries: the
// current save, the previous good save, and a copy of any save that was refused.
// Nothing is loaded without full validation, and nothing refused is thrown away.
Village.SaveStore = (() => {
  const KEY = 'medieval-village-sim', BACKUP = KEY + '-backup', REFUSED = KEY + '-refused', FORMAT = 'medieval-village-simulation', EVERY = 15;
  // storage: a function returning a Storage object; it may throw when storage is blocked.
  function create({ sim, storage, now = () => new Date().toISOString() }) {
    let last = null, good = null, hold = false, since = 0, status = { state: 'new', message: 'Not saved yet', at: null };
    const say = (state, message, at = status.at) => { status = { state, message, at }; return state === 'saved' || state === 'loaded'; };
    const read = k => storage().getItem(k), write = (k, v) => { const s = storage(); s.setItem(k, v); if (s.getItem(k) !== v) throw Error('write not kept'); };
    function take(raw) {
      let d; try { d = JSON.parse(raw); } catch { return { reason: 'it is damaged' }; } if (!d || typeof d !== 'object' || d.format !== FORMAT) return { reason: 'it is not a village save' };
      if (d.schema !== sim.schema) return { reason: `it uses save version ${String(d.schema).slice(0, 12)}, and this village reads version ${sim.schema}` }; const r = sim.importState(d.state); return r.ok ? { at: typeof d.savedAt === 'string' ? d.savedAt : null } : { reason: `it failed a check (${r.reason})` };
    }
    // Call once at the start. Falls back to the previous save, then to the defaults.
    function load() {
      let raw, older; try { raw = read(KEY); older = read(BACKUP); } catch { hold = true; say('unavailable', 'This browser is not allowing saves'); return 'defaults'; }
      if (raw === null && older === null) { say('new', 'Not saved yet'); return 'defaults'; } last = raw;
      const main = raw === null ? { reason: 'it is missing' } : take(raw); if (!main.reason) { good = raw; say('loaded', 'Save loaded', main.at); return 'save'; }
      // Keep the refused text. If that is impossible, stop autosaving so it cannot be overwritten.
      if (raw !== null) try { write(REFUSED, raw); } catch { hold = true; } const spare = older === null ? { reason: 'none' } : take(older), kept = raw === null ? '' : hold ? ' It is still in place, and autosave is off.' : ' A copy was kept.';
      if (!spare.reason) { good = older; say('recovered', `The last save was not used: ${main.reason}. The one before it was loaded.${kept}`, spare.at); return 'backup'; } say('recovered', `The save was not used: ${main.reason}. The village started afresh.${kept}`, null); return 'defaults';
    }
    // manual: asked for by a person, which also overrides a hold or another tab.
    function save(manual = false) {
      since = 0; if (hold && !manual) return false; try {
        const found = read(KEY); if (!manual && found !== null && found !== last) return say('conflict', 'Another tab saved this village. Autosave is off here; Save now to keep this one instead');
        const at = now(), raw = JSON.stringify({ format: FORMAT, schema: sim.schema, savedAt: at, state: sim.exportState() }); if (good !== null) try { write(BACKUP, good); } catch { /* the main save matters more */ } write(KEY, raw); last = good = raw; hold = false; return say('saved', 'Saved', at);
      } catch { return say('failed', 'Could not save. This browser may be blocking storage or be out of space'); }
    }
    function tick(seconds) { since += seconds; if (since >= EVERY) save(); }
    return { load, save, tick, status: () => ({ ...status }), KEY, BACKUP, REFUSED, EVERY };
  }
  return { create };
})();
