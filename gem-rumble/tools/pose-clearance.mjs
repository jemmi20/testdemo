// Which pieces of a fighter cut each other while it moves: every pair, at every frame the inspector can generate (60 a second).
//   node gem-rumble/tools/pose-clearance.mjs crumb 3          one fighter on one tier, as JSON
//   add a folder to measure another copy of the game
// Contact is tested on every triangle, but only AT the frames. Nothing is known about the moments between them.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { boundsOf, crossings, moved } from './inspector.mjs';
import { GAME, loadInspector } from './inspect-geometry.mjs';

const AXES = [0, 1, 2], join = l => { const out = new Float64Array(l.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of l) { out.set(x, o); o += x.length; } return out; };
const apart = (p, q) => AXES.some(k => p.max[k] < q.min[k] || p.min[k] > q.max[k]);
export function near(P, box) { // the triangles that could touch the box
  const out = []; for (let i = 0; i < P.length; i += 9) if (AXES.every(k => Math.min(P[i + k], P[i + 3 + k], P[i + 6 + k]) <= box.max[k] && Math.max(P[i + k], P[i + 3 + k], P[i + 6 + k]) >= box.min[k])) for (let j = 0; j < 9; j++) out.push(P[i + j]); return new Float64Array(out);
}
export function cut(A, a, B, b) { // do two meshes (with their bounds) really cut each other? The same answer as crossings(), sooner
  if (apart(a, b)) return false; const Q = near(B, a); if (!Q.length) return false; const P = near(A, boundsOf(Q));
  for (let i = 0; i < P.length; i += 360) if (crossings(P.subarray(i, i + 360), Q).pairs) return true; return false;
}
export const groupOf = i => i.joint !== 'armour' ? i.joint : 'armour.' + i.id.split('.').slice(0, /^(chestplate|crystal)/.test(i.id) ? 1 : 2).join('.');
export const framesOf = (ins, kind, powered) => ins.poses.flatMap(pose => pose === 'bind' ? [{ pose }] : ins.inspectPose(kind, pose, { powered, detail: 0 }).frames.map(f => ({ pose, time: f.time })));

export function sweep(ins, kind, detail) {
  const out = {}; for (const powered of [false, true]) {
    const frames = framesOf(ins, kind, powered), hits = {}, fixed = new Map(), lowest = {}; let tests = 0;
    for (const { pose, time } of frames) {
      const rig = ins.rig(kind, { detail, powered, pose, time }), groups = {}; for (const i of rig.items) if (i.node.visible) (groups[groupOf(i)] ||= []).push(i);
      const l = Object.entries(groups).map(([name, items]) => { const P = moved(join(items.map(i => i.local)), items[0].node.matrixWorld.elements); return { name, joint: items[0].joint, P, box: boundsOf(P) }; });
      for (const g of l) { const y = g.box.min[1], was = lowest[pose]?.[g.name]; if (!was || y < was.y) (lowest[pose] ||= {})[g.name] = { y, time }; }
      for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
        const A = l[a], B = l[b], key = `${A.name} and ${B.name}`, rigid = A.joint === B.joint; tests++; // pieces on one joint never move against each other
        const hit = rigid && fixed.has(key) ? fixed.get(key) : cut(A.P, A.box, B.P, B.box); if (rigid) fixed.set(key, hit);
        const at = (hits[key] ||= {})[pose] ||= []; if (hit) at.push(time ?? null);
      }
    }
    out[powered ? 'powered' : 'normal'] = { samples: frames.length, pairTests: tests, lowest, crossings: Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).filter(([, t]) => t.length))]).filter(([, v]) => Object.keys(v).length)), clear: Object.entries(hits).filter(([, v]) => Object.values(v).every(t => !t.length)).map(([k]) => k), poses: Object.fromEntries(ins.poses.map(p => [p, frames.filter(f => f.pose === p).length])) };
  }
  return out;
}
export async function sweepAll(dir = GAME, kinds = ['crumb', 'morel'], tiers = [3, 2, 1, 0]) { // one process for each fighter and tier, five at a time
  const jobs = tiers.flatMap(t => kinds.map(k => [k, t])), out = {}; await Promise.all([1, 2, 3, 4, 5].map(async () => { while (jobs.length) { const [k, t] = jobs.shift(); const text = await new Promise((yes, no) => execFile(process.execPath, [import.meta.filename, k, t, dir], { maxBuffer: 1e8 }, (e, o) => e ? no(e) : yes(o))); (out[k] ||= {})[t] = JSON.parse(text); } })); return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) { const [kind, detail, dir] = process.argv.slice(2); console.log(JSON.stringify(sweep(loadInspector(dir), kind, +detail))); }
