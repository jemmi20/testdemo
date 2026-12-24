// The production chain test: wheat to flour to bread to a meal, done only with
// ordinary action requests, one after another. A fixed script for checking, not
// anyone deciding what to do. It never touches goods itself. After each action it
// compares what really changed with what the action reported, and it stops at the first failure.
Village.ProductionChain = (() => {
  const A = Village.Agents, W = 'resource.wheat', F = 'resource.flour', Q = 'resource.water', B = 'resource.bread', move = (type, location, resource, quantity) => ({ type, location, resource, quantity });
  const STEPS = [
    ['npc.farmer', { type: 'harvest', recipe: 'recipe.harvest_wheat' }, 'Wren harvests 3 wheat into the farm store'],
    ['npc.neighbour_1', move('withdraw', 'loc.farm', W, 2), 'Emery takes 2 wheat from the farm'], ['npc.neighbour_1', move('deposit', 'loc.mill', W, 2), 'Emery leaves it at the windmill'],
    ['npc.farmer', { type: 'mill', recipe: 'recipe.mill_wheat' }, 'Wren mills 2 wheat into 2 flour'],
    ['npc.neighbour_1', move('withdraw', 'loc.mill', F, 2), 'Emery takes 2 flour from the windmill'], ['npc.neighbour_1', move('deposit', 'loc.bakery', F, 2), 'Emery leaves it at the bakery'],
    ['npc.neighbour_2', { type: 'collect_water', recipe: 'recipe.collect_water' }, 'Linnet collects 3 water at the fountain'], ['npc.neighbour_2', move('deposit', 'loc.bakery', Q, 3), 'Linnet leaves it at the bakery'],
    ['npc.baker', { type: 'bake', recipe: 'recipe.bake_bread' }, 'Pip bakes 3 bread from 2 flour and 1 water'],
    ['npc.customer', move('withdraw', 'loc.bakery', B, 1), 'Rowan takes 1 bread from the bakery'], ['npc.customer', { type: 'eat', food: B, from: 'carried' }, 'Rowan eats it at home'],
  ];
  function create({ sim }) {
    let on = false, at = 0, job = null, before = null, said = 'Not run yet', log = [], listeners = new Set(); const changed = () => listeners.forEach(f => f());
    const read = () => ({ stock: Object.fromEntries([...sim.ids(), ...sim.places()].map(id => [id, sim.inventory(id)])), sources: Object.fromEntries(sim.sources().map(s => [s.id, { [s.resource]: s.stock }])), needs: Object.fromEntries(sim.ids().map(id => [id, sim.villager(id).needs])) });
    const stop = why => { on = false; job = null; said = why; changed(); };
    function next() { if (at >= STEPS.length) return stop(`Finished: all ${STEPS.length} steps done, and every change of goods and needs matched`); const [who, action] = STEPS[at], j = A.request(who, action); job = j.id; log[at] = { text: STEPS[at][2], state: 'under way', id: j.id }; if (j.reason) return broke('refused', j.reason); said = `Step ${at + 1} of ${STEPS.length}`; changed(); }
    function broke(how, reason) { log[at] = { ...log[at], state: how, reason }; stop(`Stopped at step ${at + 1}: ${how}${reason ? ', ' + reason : ''}`); }
    // Did goods and needs change by exactly what the action says, and nothing else?
    function matches(j) {
      const now = read(), r = A.action(j.id).result, want = JSON.parse(JSON.stringify(before.stock)), add = (g, sign) => { const s = want[g.owner]; if (!s) return; s[g.resource] = (s[g.resource] || 0) + sign * g.quantity; if (!s[g.resource]) delete s[g.resource]; }, same = (a, b) => Object.keys({ ...a, ...b }).every(k => (a[k] || 0) === (b[k] || 0)); r.used.forEach(g => add(g, -1)); r.made.forEach(g => add(g, 1));
      const taken = r.used.every(g => !before.sources[g.owner] || before.sources[g.owner][g.resource] - now.sources[g.owner][g.resource] === g.quantity), level = Object.keys(before.needs[j.npc]).every(k => now.needs[j.npc][k] === Math.max(0, Math.min(100, before.needs[j.npc][k] + (r.needs[k] || 0)))); return taken && level && Object.keys(want).every(id => same(want[id], now.stock[id])) ? { hunger: r.needs.hunger ? [before.needs[j.npc].hunger, now.needs[j.npc].hunger] : null } : null;
    }
    // Results are applied between these two moments, with nothing else in between.
    A.onStage(e => { if (on && e.id === job && e.to === 'committing') before = read(); });
    A.onEvent(e => {
      if (!on || e.job.id !== job || !['done', 'failed', 'cancelled'].includes(e.type)) return; if (e.type !== 'done') return broke(e.type, e.job.reason); const m = matches(e.job); if (!m) return broke('goods did not match', null);
      log[at] = { ...log[at], state: 'done', hunger: m.hunger }; at++; next();
    });
    return { STEPS, start() { if (on) return; on = true; at = 0; log = []; next(); }, stop() { if (!on) return; const id = job, who = STEPS[at][0]; broke('stopped', null); A.cancel(who, id); }, report: () => ({ running: on, said, steps: STEPS.map((s, i) => log[i] ? { ...log[i] } : { text: s[2], state: 'waiting' }) }), onChange(f) { listeners.add(f); }, get running() { return on; } };
  }
  return { create, STEPS };
})();
