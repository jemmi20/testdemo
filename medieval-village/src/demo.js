// A fixed, scripted tour that shows the NPC action interface working. Nobody is
// making decisions here: each villager follows the list below, then goes back.
Village.Demo = (() => {
  const ROUTES = {
    'npc.baker': ['loc.market_stall', 'loc.fountain'], 'npc.blacksmith': ['loc.tavern'], 'npc.guard': ['loc.bridge', 'loc.forge', 'loc.bakery'], 'npc.farmer': ['loc.mill', 'loc.market_stall'], 'npc.innkeeper': ['loc.bakery'], 'npc.merchant': ['loc.farm'], 'npc.neighbour_1': ['loc.residence.green'], 'npc.neighbour_2': ['loc.fountain', 'loc.residence.green'], 'npc.child': ['loc.fountain'],
  };
  const A = Village.Agents; let on = false;
  // Back to work, or for people without a workplace, back to where they started.
  const back = (id, replace) => { const { workplace, spawn } = A.snapshot(id); if (workplace) return A.request(id, { type: 'work' }, { replace }); A.request(id, { type: 'move_to', position: { x: spawn.x, z: spawn.z } }, { replace }); A.request(id, { type: 'face', facing: spawn.facing }, { replace: false }); };
  const stop = () => { on = false; for (const id in ROUTES) back(id, true); };
  function start() { on = true; for (const [id, stops] of Object.entries(ROUTES)) { A.cancel(id); for (const s of stops) { A.request(id, { type: 'move_to', location: s }, { replace: false }); A.request(id, { type: 'play', animation: 'wave', seconds: 1.6 }, { replace: false }); A.request(id, { type: 'wait', seconds: 1.5 }, { replace: false }); } back(id, false); } }
  // Off again by itself once everyone is back.
  function update() { if (on && Object.keys(ROUTES).every(id => { const s = A.snapshot(id); return !s.job && !s.queued; })) { on = false; return true; } return false; }
  return { start, stop, update, ROUTES, get running() { return on; } };
})();
