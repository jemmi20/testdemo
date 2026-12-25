// Refines the glove's numbers against the reference, on tier 0. Prints the new tables; it does not change any file.
//   node fit.mjs hand            the hand's outlines, measured away from the thumb
//   node fit.mjs thumb A|C       the thumb, for one candidate
// The base's length and place along the hand are left alone: fitting them pushed it against the edge of its opening.
// Tries each number a little up and down and keeps what lowers the mean square distance. Steps shrink from 0.012 to 0.001.
import { loadReference, score } from './compare.mjs';
import * as G from './glove.mjs';
import * as M from './surface.mjs';

export function descend(start, paths, cost, { steps = [1, 0.5, 0.25, 0.1], seconds = 50, rounds = 3 } = {}) {
  const get = (o, p) => p.path.reduce((x, k) => x[k], o), v = structuredClone(start), set = (p, x) => { const last = p.path.at(-1); p.path.slice(0, -1).reduce((o, k) => o[k], v)[last] = +x.toFixed(p.digits ?? 3); }; let best = cost(v), tries = 1; const from = best, until = Date.now() + seconds * 1000;
  for (const s of steps) for (let r = 0; r < rounds; r++) { let better = false; for (const p of paths) for (const way of [1, -1]) { if (Date.now() > until) return { value: v, from, to: best, tries, ranOut: true }; const old = get(v, p); set(p, old + way * p.step * s); const c = cost(v); tries++; if (c < best * 0.9999) { best = c; better = true; break; } set(p, old); } if (!better) break; }
  return { value: v, from, to: best, tries, ranOut: false };
}
export const handPaths = G.HAND.flatMap((r, i) => Object.keys(r).filter(k => !['is'].includes(k) && !(k === 'y' && i === 0)).map(k => ({ path: [i, k], step: k === 'lean' ? 0.1 : k === 'boxy' ? 0.05 : 0.012 })));
export const thumbPaths = t => [...[0, 1, 2].map(k => ({ path: ['root', k], step: 0.012 })), ...['turn', 'rise', 'roll'].map(k => ({ path: [k], step: 6, digits: 1 })), ...t.outlines.flatMap((o, i) => o.map((_, k) => ({ path: ['outlines', i, k], step: k > 4 ? 0.12 : 0.012 }))), { path: ['base', 'across'], step: 0.012 }, { path: ['base', 'shift', 1], step: 0.012 }];

if (process.argv[1]?.endsWith('fit.mjs')) {
  const R = loadReference(), [what, which] = process.argv.slice(2), show = r => console.log(JSON.stringify(r, null, 0).replaceAll('},{', '},\n{').replaceAll('],[', '],\n['));
  if (what === 'hand') { // thumb left out on both sides
    const away = { thumb: 1, 'thumb-transition': 1 }, there = R.samples.filter((x, i) => i % 5 === 0 && !away[x.area]);
    show(descend(G.HAND, handPaths, h => { try { const S = M.join([G.candidateA(0, { hand: h })]), body = S.T.map((_, i) => i).filter(i => S.part[i] === 'body'), T = M.tree(S, body); let a = 0; for (const x of there) a += T.nearest(x.p).d ** 2; let b = 0, n = 0; for (const x of M.samples(S, 2600)) if (S.part[x.tri] === 'body') { const q = R.tree.nearest(x.p); if (!away[R.S.part[q.tri]] && !(x.p[0] > 0.15 && x.p[1] > 0.42 && x.p[1] < 0.74 && x.p[2] > -0.02)) { b += q.d ** 2; n++; } } return a / there.length + b / n; } catch { return Infinity; } }));
  } else {
    const start = structuredClone(G.THUMB), paths = [...thumbPaths(start), ...(which === 'A' ? [{ path: ['sink'], step: 0.012 }] : [{ path: ['base', 'lift'], step: 0.008 }, { path: ['base', 'tilt'], step: 0.06 }])], make = which === 'A' ? G.candidateA : (t, e) => G.candidateC(t, e, { check: false });
    const near = R.samples.filter(x => x.p[0] > 0.1 && x.p[1] > 0.38 && x.p[1] < 0.8 && x.p[2] > -0.03).filter((_, i) => i % 2 === 0);
    show(descend(start, paths, t => { try { const S = make(0, { thumb: t }), T = M.tree(S), hidden = which === 'A' ? (() => { const B = M.tree(S, S.T.map((_, i) => i).filter(i => S.part[i] === 'body')); return (p, k) => S.part[k] === 'thumb' && B.inside(p); })() : () => false; let a = 0; for (const x of near) a += T.nearest(x.p).d ** 2; let b = 0, n = 0; for (const x of M.samples(S, 3000)) if (x.p[0] > 0.1 && x.p[1] > 0.38 && x.p[1] < 0.8 && x.p[2] > -0.03 && !hidden(x.p, x.tri)) { b += R.tree.nearest(x.p).d ** 2; n++; } return a / near.length + b / n; } catch { return Infinity; } }));
  }
}
