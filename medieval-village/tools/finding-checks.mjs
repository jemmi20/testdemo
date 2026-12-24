// One group of checks for each finding of the VIL-1 review. They use only what
// VIL-1 already offered, so the same file can run against VIL-1, where it must
// fail, and against the corrected version, where it must pass.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const findingParts = ({ open, core }) => {
  const LIVE = `const V = Village, A = V.app, S = A.sim, { Agents, Locations } = V, wait = ms => new Promise(r => setTimeout(r, ms)), job = id => Agents.job(id), at = id => ({ ...Agents.snapshot(id).position }), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), over = j => !['queued', 'running'].includes(job(j.id).status), until = async (f, ms = 20000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) return false; await wait(8); } return true; };`;
  // Send the guard back to their post, so each speed starts from the same place.
  const HOME = `S.configure({ paused: false, speed: 10 }); { const j = Agents.request('npc.guard', { type: 'work' }); await until(() => over(j)); }`;
  const start = async o => { const b = await open(o); await b.run(`localStorage.removeItem('medieval-village-sim'); localStorage.removeItem('medieval-village-sim-backup'); Village.app.gfx.choose('low'); Village.app.sim.reset(); return 0`); return b; };
  return {
    async f1_pause(ok) {
      const b = await start(), r = []; try { for (const speed of [1, 2, 5, 10]) r.push(await b.run(`${LIVE} ${HOME} const seen = []; const off = Agents.onEvent(e => { if (e.job.npc === 'npc.guard') seen.push(e.type + ' ' + e.job.action.type); }); S.configure({ speed: ${speed} }); const from = at('npc.guard'), j = Agents.request('npc.guard', { type: 'move_to', location: 'loc.forge' }), k = Agents.request('npc.guard', { type: 'wait', seconds: 1 }, { replace: false });
          await until(() => gap(at('npc.guard'), from) > 3); S.configure({ paused: true }); const tick = S.time().tick, p = at('npc.guard'); await wait(1200); const q = at('npc.guard'), held = { moved: gap(p, q), ticks: S.time().tick - tick, status: job(j.id).status, queued: job(k.id).status, events: seen.length };
          let jump = 0, last = q, t = S.time().tick; S.configure({ paused: false }); await until(() => { const n = at('npc.guard'), m = S.time().tick; jump = Math.max(jump, gap(n, last) - 0.151 * (m - t)); last = n; t = m; return over(k); }, 30000); off(); return { ...held, jump, seen, end: job(k.id).status };`)); } finally { await b.close(); }
      r.forEach((x, i) => { const v = [1, 2, 5, 10][i]; ok(`${v}x: a villager paused halfway stays exactly where they are`, x.moved === 0 && x.ticks === 0 && x.status === 'running' && x.queued === 'queued' && x.events === 1, `moved ${x.moved.toFixed(2)} m; walk ${x.status}, next action ${x.queued}`); ok(`${v}x: they carry on from there, with each event once and in order`, x.jump <= 0.001 && x.end === 'done' && x.seen.join() === 'started move_to,done move_to,started wait,done wait', `${x.seen.join(', ')}; ${x.jump <= 0.001 ? 'no jump' : `moved ${x.jump.toFixed(2)} m more than its steps allow`}`); });
    },
    async f1_speed(ok) {
      const b = await start(), r = []; try { for (const speed of [1, 2, 5, 10]) r.push(await b.run(`${LIVE} ${HOME} S.configure({ speed: ${speed}, paused: true }); const t = {}, off = Agents.onEvent(e => { if (e.job.npc === 'npc.guard') t[e.type + ' ' + e.job.action.type] = S.time().tick; }); Agents.request('npc.guard', { type: 'move_to', location: 'loc.fountain' }); Agents.request('npc.guard', { type: 'wait', seconds: 4 }, { replace: false }); S.configure({ paused: false }); await until(() => t['done wait'], 30000); off(); return { walk: t['done move_to'] - t['started move_to'], wait: t['done wait'] - t['started wait'] };`)); } finally { await b.close(); }
      const same = k => Math.max(...r.map(x => x[k])) - Math.min(...r.map(x => x[k])) <= 2; ok('a walk takes the same simulated time at every speed', same('walk'), r.map((x, i) => `${[1, 2, 5, 10][i]}x ${x.walk} steps`).join(', ')); ok('so does a timed action', same('wait'), r.map((x, i) => `${[1, 2, 5, 10][i]}x ${x.wait} steps`).join(', '));
    },
    async f2_workplace(ok) {
      const profile = mkdtempSync(join(tmpdir(), 'village-work-')), GO = `const spot = Locations.get('loc.forge'), near = () => Math.min(gap(at('npc.baker'), spot.interaction), spot.work ? gap(at('npc.baker'), spot.work) : 99), go = async () => { S.configure({ speed: 10 }); const j = Agents.request('npc.baker', { type: 'work' }); await until(() => over(j)); return { status: job(j.id).status, near: near(), clip: Agents.snapshot('npc.baker').animation.action }; };`;
      let b = await open({ profile }); try {
        const r = await b.run(`${LIVE} ${GO} S.reset(); const s = S.exportState(); s.villagers['npc.baker'].workplaceLocationId = 'loc.forge'; const set = S.importState(s).ok, first = await go(), none = Agents.request('npc.bard', { type: 'work' }); S.configure({ paused: true }); A.store.save(true); return { set, first, none };`);
        ok('after Pip is reassigned to the forge, work takes him there', r.set && r.first.status === 'done' && r.first.near < 1.4, `${r.first.near.toFixed(1)} m from the forge's working spots`); ok('and he still does his own job there', r.first.clip === 'carry', r.first.clip); ok('someone with no workplace is told so', r.none.status === 'rejected' && r.none.reason === 'no_workplace', `${r.none.status}, ${r.none.reason}`);
        await b.send('Page.reload'); await b.sleep(500); await b.settle(); const again = await b.run(`${LIVE} ${GO} const kept = S.villager('npc.baker').workplaceLocationId; S.configure({ paused: false }); return { kept, ...await go() };`); ok('the same after saving and reloading', again.kept === 'loc.forge' && again.status === 'done' && again.near < 1.4, `${again.near.toFixed(1)} m`);
      } finally { await b.close(); try { rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 }); } catch { /* Chrome may hold it a little longer */ } }
    },
    async f3_stall(ok) {
      const b = await start(), r = []; try { for (const speed of [1, 10]) r.push(await b.run(`${LIVE} S.configure({ speed: ${speed} }); await wait(400); await until(() => !S.time().debt); const frame = () => new Promise(r => requestAnimationFrame(r)); await frame(); const t0 = performance.now(), a = S.time().tick; await wait(200); const stall = performance.now(); while (performance.now() - stall < 3000); await wait(1500); await frame(); return { got: S.time().tick - a, want: (performance.now() - t0) / 100 * ${speed} };`)); } finally { await b.close(); }
      r.forEach((x, i) => { const v = [1, 10][i]; ok(`${v}x: a page that freezes for 3 seconds loses no simulated time`, Math.abs(x.got - x.want) <= 2 + v * 0.5, `${x.got} steps, ${x.want.toFixed(0)} expected`); });
    },
    async f4_fraction(ok) {
      const { make, saver, store, text } = core, run = cycles => { const s = make(); s.advance(0.037); for (let i = 0; i < 50; i++) { if (cycles) { const box = store(), S = saver(s, box); S.save(true); s.reset(); S.load(); } s.advance(0.037); } return s; }, a = run(false), b = run(true); ok('saving and restoring 50 times between steps changes nothing', a.time().tick === b.time().tick && text(a) === text(b), `${a.time().tick - 6000} steps without saving, ${b.time().tick - 6000} with`);
      const c = make(), d = make(); c.advance(0.05); d.advance(0.05); const box = store(), D = saver(d, box); D.save(true); const e = make(); saver(e, box).load(); c.advance(0.05); e.advance(0.05); ok('a save halfway through a step continues to the same next step', c.time().tick === 6001 && e.time().tick === 6001, `${c.time().tick} and ${e.time().tick}`);
    },
  };
};
