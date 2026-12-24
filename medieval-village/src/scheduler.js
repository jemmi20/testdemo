// Turns real time into simulation steps. This is the only place where the two
// meet: the simulation says how much is owed, and this decides when to pay it.
//
//   running   real time is owed to the simulation, a little is paid each frame
//   paused    nothing is owed and nothing is paid
//   away      hidden tab, frozen page or sleeping computer: nothing is owed
//
// One step moves the world clock and needs, then the villagers. Steps never
// change size, so speed only decides how many there are.
Village.Scheduler = (() => {
  // STEP: seconds of villager time in one simulation step. BUDGET: how long one
  // frame may spend on steps, in milliseconds. Slow frames may spend a quarter of their
  // own length, so a slow computer keeps up, but never more than CEILING. MOST: steps in
  // one frame, whatever they cost.
  // AWAY: a gap between frames longer than this many seconds counts as being away.
  const STEP = 0.1, BUDGET = 4, CEILING = 12, MOST = 200, AWAY = 30;

  // now(): milliseconds, on the same clock as frame times. others(): walkers villagers should avoid.
  function create({ sim, agents, now = () => performance.now(), others = () => [], budget = BUDGET, most = MOST }) {
    let last = null, away = false, gap = 0; const stats = { frames: 0, busiest: 0, slowest: 0, gaps: 0, skipped: 0 };
    sim.onStep(tick => agents.update(STEP, others(), tick)); agents.useWorkplaces(sim.workplace); if (agents.attach) agents.attach(sim);

    // The simulation refuses only when paused, or when 30 days are already owed. The second is counted, never hidden.
    function owe(micros) { if (!sim.accrue(micros) && !sim.time().paused) stats.skipped += micros / 1e6; }
    // Owe the simulation everything up to this moment. Whole microseconds of absolute time, so nothing is lost to rounding.
    function sync(at = now()) {
      const t = Math.round(at * 1000); if (away) return; if (last === null) { last = t; gap = 0; return; } const gone = t - last; if (gone <= 0) return; last = t; gap = gone / 1000;
      if (gone > AWAY * 1e6) { stats.gaps++; stats.skipped += gone / 1e6; return; } owe(gone);
    }
    sim.beforeChange(() => sync());
    // Pay some of it back, oldest first. The rest waits for the next frame.
    function pay() { const from = now(), limit = Math.max(budget, Math.min(CEILING, gap / 4)); let n = 0; while (n < most && sim.run(1)) { n++; if (now() - from >= limit) break; } const took = now() - from; stats.frames++; stats.busiest = Math.max(stats.busiest, n); stats.slowest = Math.max(stats.slowest, took); return n; }
    return {
      sync, STEP, BUDGET: budget, CEILING, MOST: most, AWAY,
      frame(at) { if (away) return 0; sync(at); return pay(); },
      // The same with an amount of real seconds instead of a time. For checks.
      feed(seconds) { owe(Math.round(seconds * 1e6)); return pay(); },
      // Time up to this moment still counts; time after it does not, until resume.
      suspend(at = now()) { sync(at); last = null; away = true; }, resume() { if (away) last = null; away = false; },
      // Forget when the last frame was, without being away.
      rebase() { last = null; },
      stats: () => ({ ...stats, away }), clearStats() { Object.assign(stats, { frames: 0, busiest: 0, slowest: 0, gaps: 0, skipped: 0 }); },
    };
  }
  return { create, STEP, BUDGET, CEILING, MOST, AWAY };
})();
