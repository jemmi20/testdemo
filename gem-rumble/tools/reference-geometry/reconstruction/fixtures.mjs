// Small made-up shapes that have nothing to do with the glove. They show whether the branching method is reusable,
// and that wrong input stops with a reason.
import { tube, attach, drape } from './branch.mjs';
import { add, mul, cross, unit } from './surface.mjs';

const T = 2 * Math.PI, pipe = (n = 12, r = () => 1, rows = 8) => Array.from({ length: rows }, (_, y) => Array.from({ length: n }, (_, i) => [r(y) * Math.cos(i / n * T), y, r(y) * Math.sin(i / n * T)]));
// An outline of n points round c, seen from outside along d: along is its reach towards the parent's length.
export function ring(c, d, along, across = along, n = 8) { const z = unit(d), v = unit(cross(z, [0, 1, 0])), u = cross(v, z); return Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * T; return add(c, add(mul(u, along * Math.cos(a)), mul(v, across * Math.sin(a)))); }); }
const RIGHT = { rings: [2, 5], columns: [10, 14] }, LEFT = { rings: [2, 5], columns: [4, 8] }, arm = (d, sizes, n, from = 1.25, step = 0.6) => sizes.map((s, i) => ring(add([0, 3.5, 0], mul(unit(d), from + i * step)), d, s, s, n));

export const VALID = {
  'perpendicular branch': () => attach(tube(pipe()), RIGHT, arm([1, 0, 0], [0.6, 0.55, 0.55], 8), { name: 'arm' }),
  'angled branch': () => attach(tube(pipe()), RIGHT, [ring([1.12, 3.65, 0], [1, 0.45, 0], 0.62, 0.6), ring([1.7, 4.05, 0], [1, 0.8, 0], 0.5), ring([2.2, 4.5, 0], [1, 0.9, 0], 0.5)], { name: 'arm' }),
  'tapered branch': () => attach(tube(pipe()), RIGHT, [...arm([1, 0, 0], [0.8, 0.5, 0.25], 8), [[3.1, 3.5, 0]]], { name: 'arm' }),
  'nonplanar attachment': () => { const c = tube(pipe(12, y => 1 + 0.18 * Math.sin(y * 1.7))), flat = ring([3, 3.5, 0], [1, 0, 0], 0.85, 0.6, 10); return attach(c, RIGHT, [drape(c, RIGHT, flat, [-1, 0, 0], { lift: -0.06 }), ring([1.8, 3.5, 0], [1, 0, 0], 0.5, 0.4, 10), ring([2.4, 3.5, 0], [1, 0, 0], 0.45, 0.35, 10)], { name: 'arm' }); },
  'unequal counts, 14 to 5': () => attach(tube(pipe()), RIGHT, arm([1, 0, 0], [0.6, 0.5, 0.45], 5), { name: 'arm' }),
  'unequal counts, 14 to 20': () => attach(tube(pipe()), RIGHT, arm([1, 0, 0], [0.6, 0.5, 0.45], 20), { name: 'arm' }),
  'two branches': () => attach(attach(tube(pipe()), RIGHT, arm([1, 0, 0], [0.6, 0.55, 0.5], 8), { name: 'right' }), LEFT, arm([-1, 0, 0], [0.55, 0.4, 0.3], 6), { name: 'left' }),
  'sharp joint': () => attach(tube(pipe()), RIGHT, arm([1, 0, 0], [0.6, 0.55, 0.55], 8), { name: 'arm', join: 'sharp' }),
};
const good = () => arm([1, 0, 0], [0.6, 0.55, 0.55], 8), on = (o, region = RIGHT, c = tube(pipe())) => attach(c, region, o, { name: 'arm' });
export const INVALID = {
  'reversed winding': [() => on(good().map(r => [...r].reverse())), /wrong way round/],
  'one outline reversed': [() => { const o = good(); o[1].reverse(); return on(o); }, /opposite way/],
  'duplicate points': [() => { const o = good(); o[0][3] = [...o[0][2]]; return on(o); }, /same point twice/],
  'flat attachment loop': [() => { const o = good(); o[0] = o[0].map((_, i) => [1.25, 3.5, i * 0.1 - 0.35]); return on(o); }, /encloses no area/],
  'loop shrunk to a point': [() => { const o = good(); o[0] = o[0].map(() => [1.2, 3.5, 0]); return on(o); }, /same point twice/],
  'overlapping regions': [() => on(arm([1, 0, 0.3], [0.5, 0.4], 8), { rings: [4, 6], columns: [11, 14] }, attach(tube(pipe()), RIGHT, good(), { name: 'first' })), /overlaps another branch/],
  'different point counts within a branch': [() => { const o = good(); o[1] = o[1].slice(1); return on(o); }, /do not correspond/],
  'outline turned against the one before': [() => { const o = good(); o[1] = [...o[1].slice(3), ...o[1].slice(0, 3)]; return on(o); }, /is turned by 3 points/],
  'outline that crosses itself': [() => { const o = good(); [o[0][2], o[0][5]] = [o[0][5], o[0][2]]; return on(o); }, /crosses itself|opposite way|turned by/],
  'region all the way round': [() => on(good(), { rings: [2, 5], columns: [0, 12] }), /all the way round/],
  'region off the parent': [() => on(good(), { rings: [5, 9], columns: [10, 14] }), /not on body/],
  'branch that cuts through its parent': [() => on([...good().slice(0, 2), ring([-1.6, 3.5, 0], [1, 0, 0], 0.3)]), /cut through itself/],
  'coordinate that is not a number': [() => { const o = good(); o[1][1][1] = NaN; return on(o); }, /not three finite numbers/],
};
export const plainTube = () => pipe(12, y => 1 + 0.2 * Math.sin(y));
