// Research only: Crumb's glove in code, built three ways from one description. The game does not load this.
// Frame, from GR-4.1: x across the palm towards the thumb, y from cuff to fingertips, z out of the palm. 1 is the hand's length.
import { loadArt } from '../../inspect-geometry.mjs';
import { add, sub, mul, dot, cross, unit, mix, dist, section, weld, join } from './surface.mjs';
import { tube, attach, refine, drape } from './branch.mjs';

// The hand, one outline per row. left and right: reach to the little finger and the thumb side. back and palm: depth on
// each side. boxy: how square the corners are. side: height of the hand's edge, and half its thickness. lean: how far
// the outline tips forward per unit of depth. bow: how far its ends fall back towards the cuff.
export const HAND = [
  { is: 'cuff lip', y: 0, left: 0.259, right: 0.256, back: -0.168, palm: 0.16, boxy: 0.69, side: 0.007, half: 0.038 },
  { is: 'cuff lip', y: 0.047, left: 0.259, right: 0.256, back: -0.168, palm: 0.16, boxy: 0.69, side: 0.007, half: 0.038 },
  { is: 'cuff', y: 0.047, left: 0.24, right: 0.238, back: -0.149, palm: 0.142, boxy: 0.665, side: 0.01, half: 0.026 },
  { is: 'cuff', y: 0.201, left: 0.228, right: 0.226, back: -0.142, palm: 0.135, boxy: 0.7, side: 0.008, half: 0.026 },
  { is: 'wrist', y: 0.325, left: 0.214, right: 0.231, back: -0.111, palm: 0.108, boxy: 0.77, side: 0.006, half: 0.022 },
  { is: 'wrist', y: 0.426, left: 0.236, right: 0.254, back: -0.094, palm: 0.099, boxy: 0.965, side: 0.002, half: 0.013 },
  { is: 'palm', y: 0.492, left: 0.25, right: 0.27, back: -0.094, palm: 0.099, boxy: 1, side: -0.002, half: 0.004 },
  { is: 'palm', y: 0.625, left: 0.259, right: 0.281, back: -0.091, palm: 0.083, boxy: 1.063, side: 0.003, half: 0.017 },
  { is: 'palm', y: 0.751, left: 0.26, right: 0.275, back: -0.064, palm: 0.066, boxy: 1.005, side: 0, half: 0.013 },
  { is: 'fingers', y: 0.855, left: 0.245, right: 0.246, back: -0.029, palm: 0.097, boxy: 0.863, side: 0.02, half: 0.023 },
  { is: 'fingertip', y: 0.96, left: 0.226, right: 0.238, back: 0.006, palm: 0.134, boxy: 0.9, side: 0.033, half: 0.012, bow: 0.063 },
  { is: 'fingertip', y: 0.992, left: 0.191, right: 0.203, back: 0.069, palm: 0.097, boxy: 1.025, side: 0.083, half: 0.012, lean: -0.35, bow: 0.03 },
];
export const SHAPE = { backCorner: 0.8, palmCorner: 0.88, middle: 0.012, flat: 0.065 }; // where the corners sit, as a share of the reach, and the flat middle of the back and palm

// The thumb. root: where its middle line meets the hand. turn: degrees away from the fingers, across the palm. rise: degrees
// out of the palm. Each outline is [distance from the root, reach along the hand, reach across, shift along, shift across,
// tilt along, tilt across]. A tilt moves one side of the outline further out than the other, per unit of reach.
export const THUMB = {
  root: [0.237, 0.595, 0.066], turn: 56.6, rise: 38.4, roll: 14.4,
  outlines: [[0.073, 0.103, 0.055, -0.009, 0.001, 0.482, 0.008], [0.149, 0.06, 0.037, 0.017, 0.003, 0.168, 0.318], [0.166, 0.032, 0.024, 0.015, 0.003, 0.29, 0.26]],
  base: { along: 0.122, across: 0.071, shift: [-0.017, 0.006], lift: 0.01, tilt: -0.165 }, // the bent first outline, laid on the hand
  sink: 0.05, // candidate A only: how deep the thumb starts inside the hand
};
export const JOINT = { rings: [5, 8], columns: [5, 8] }; // the part of the hand the thumb grows from: wrist's end to palm's end, thumb edge to palm

// Independent changes for authoring. 1 is the glove as designed; turn and rise are degrees added.
export const EDITS = { thumbLength: 1, thumbTurn: 0, thumbRise: 0, palmWidth: 1, wristTaper: 1, cuffSize: 1 };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function describe({ hand = HAND, shape = SHAPE, thumb = THUMB, ...edits } = {}) {
  for (const k of Object.keys(edits)) if (!(k in EDITS)) throw Error(`glove: unknown edit ${k}`); const e = { ...EDITS, ...edits };
  const reach = (rows, y) => { const i = Math.max(1, rows.findIndex(r => r.y >= y)); const a = rows[i - 1], b = rows[i]; return a.right + (b.right - a.right) * (y - a.y) / (b.y - a.y); };
  const rows = hand.map(r => { const cuff = 1 + (e.cuffSize - 1) * (1 - smooth(0.06, 0.3, r.y)), wrist = 1 - (e.wristTaper - 1) * 0.35 * smooth(0.05, 0.315, r.y) * (1 - smooth(0.315, 0.48, r.y)), wide = 1 + (e.palmWidth - 1) * smooth(0.315, 0.5, r.y), k = cuff * wrist; return { ...r, left: r.left * k * wide, right: r.right * k * wide, back: r.back * k, palm: r.palm * k }; });
  const root = [thumb.root[0] + 0.94 * (reach(rows, thumb.root[1]) - reach(hand, thumb.root[1])), thumb.root[1], thumb.root[2]]; // the thumb follows the hand's edge. Found by trial: at 1 or 0.9 its base slips off the opening sooner
  return { hand: rows, shape, thumb: { ...thumb, root, seat: { turn: thumb.turn, rise: thumb.rise }, turn: thumb.turn + e.thumbTurn, rise: thumb.rise + e.thumbRise, outlines: thumb.outlines.map(([t, ...r]) => [t * e.thumbLength, ...r]) } };
}

export function handOutlines({ hand, shape: s }) {
  return hand.map(r => { const wide = (r.left + r.right) / 2, c = (r.right - r.left) / 2, slim = Math.min(1, wide / 0.24), corner = z => r.side + (z - r.side) * r.boxy, a = s.middle - s.flat * slim, b = s.middle + s.flat * slim;
    return [[-r.left, r.side - r.half], [-r.left * s.backCorner, corner(r.back)], [a, r.back], [b, r.back], [r.right * s.backCorner, corner(r.back)], [r.right, r.side - r.half], [r.right, r.side + r.half], [r.right * s.palmCorner, corner(r.palm)], [b, r.palm], [a, r.palm], [-r.left * s.palmCorner, corner(r.palm)], [-r.left, r.side + r.half]]
      .map(([x, z]) => [x, r.y + (r.lean || 0) * (z - r.side) - (r.bow || 0) * Math.abs((x - c) / wide) ** 4, z]); });
}
const POINTS = 8, blunt = x => Math.sign(x) * Math.abs(x) ** 0.85;
export function thumbFrame({ thumb: t }) { const r = Math.PI / 180, d = [Math.sin(t.turn * r) * Math.cos(t.rise * r), Math.cos(t.turn * r) * Math.cos(t.rise * r), Math.sin(t.rise * r)], u = unit(sub([0, 1, 0], mul(d, d[1]))), v = cross(d, u), a = t.roll * r; return { d, u: add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), v: sub(mul(v, Math.cos(a)), mul(u, Math.sin(a))) }; }
function thumbOutline(g, [far, along, across, su, sv, tu = 0, tv = 0]) { const { d, u, v } = thumbFrame(g), c = add(g.thumb.root, add(mul(d, far), add(mul(u, su), mul(v, sv)))); return Array.from({ length: POINTS }, (_, i) => { const a = (i + 0.5) / POINTS * 2 * Math.PI, x = along * blunt(Math.cos(a)), y = across * blunt(Math.sin(a)); return add(c, add(add(mul(u, x), mul(v, y)), mul(d, tu * x + tv * y))); }); }
export const thumbOutlines = g => g.thumb.outlines.map(o => thumbOutline(g, o));
// The widest outline, moved down into the hand (A) or laid on its surface (C).
const base = (g, far) => { const b = g.thumb.base; return thumbOutline(g, [far, b.along, b.across, ...b.shift]); };

let kit; const fromLoft = (rings, tier, name) => { kit ||= loadArt().Art.kit; const p = kit.loft('#ffffff', rings), g = tier ? p.fine(tier) : p.g, S = weld(g.attributes.position.array, g.attributes.normal.array, name); S.lines = rings.flatMap((r, i) => r.flatMap((p, k) => [[p, r[(k + 1) % r.length]], ...(i ? [[rings[i - 1][k % rings[i - 1].length], p]] : [])])); return S; };

// A: two of the game's own lofts that overlap.
export function candidateA(tier, edits) { const g = describe(edits); return join([fromLoft(handOutlines(g), tier, 'body'), fromLoft([base(g, -g.thumb.sink), ...thumbOutlines(g)], tier, 'thumb')]); }
// C: one surface. The thumb grows out of the hand.
export function cageC(edits, { joint = 'smooth', check = true } = {}) {
  const g = describe(edits), cage = tube(handOutlines(g)), seat = { thumb: { ...g.thumb, ...g.thumb.seat } }; // the opening stays put when the thumb is turned
  const { d, u } = thumbFrame(seat), b = g.thumb.base, flat = base(seat, 0.3), lift = flat.map(p => b.lift + b.tilt * dot(sub(p, add(g.thumb.root, mul(d, 0.3))), u));
  const first = drape(cage, JOINT, flat, mul(d, -1), { lift: lift.map(x => -x) }); return attach(cage, JOINT, [first, ...thumbOutlines(g)], { name: 'thumb', join: joint, check });
}
export const candidateC = (tier, edits, o) => refine(cageC(edits, o), tier);

// B: one loft whose outlines take in the thumb. Near the thumb they follow the reference's own outlines, which is the
// best a single loft could be given. count is the points per outline.
export const RINGS_B = [0.44, 0.453, 0.47, 0.5, 0.535, 0.575, 0.615, 0.655, 0.69, 0.7095];
export function candidateB(tier, reference, { count = 24, pick = 'guided', hold = 0.1, rows = RINGS_B, startAtThumb = true, edits } = {}) {
  const hand = handOutlines(describe(edits)), first = hand.filter(r => r[2][1] < rows[0] - 0.005), last = hand.filter(r => r[2][1] > rows.at(-1)), T = count === 12 ? 6 : count * 0.58 | 0, rest = count - T;
  // Every outline is split at the same two places, the middle of the back and of the palm, so that points correspond.
  const split = loop => { const side = z => loop.reduce((m, p, i) => { const q = loop[(i + 1) % loop.length], x = SHAPE.middle + SHAPE.flat; if (p[0] > x !== q[0] > x) { const c = mix(p, q, (x - p[0]) / (q[0] - p[0])); if (!m || c[2] * z > m.p[2] * z) return { p: c, i }; } return m; }, null), a = side(-1), b = side(1), walk = (s, e) => { const o = [s.p]; for (let i = s.i; i !== e.i;) { i = (i + 1) % loop.length; o.push(loop[i]); } return [...o, e.p]; }; return [walk(a, b), walk(b, a)]; };
  const even = (path, n) => { const L = [0]; path.forEach((p, i) => i && L.push(L[i - 1] + dist(p, path[i - 1]))); return Array.from({ length: n }, (_, k) => { const x = L.at(-1) * k / n; let i = 1; while (L[i] < x) i++; return mix(path[i - 1], path[i], (x - L[i - 1]) / (L[i] - L[i - 1] || 1)); }); };
  const off = (p, a, b) => { const v = sub(b, a), l = dot(v, v), t = l ? Math.max(0, Math.min(1, dot(sub(p, a), v) / l)) : 0; return dist(p, add(a, mul(v, t))) ** 2; };
  const corners = (path, n) => { const D = even(path, 72).concat([path.at(-1)]), m = D.length, c = Array.from({ length: n + 1 }, () => Array(m).fill(Infinity)), from = c.map(r => r.map(() => 0)), E = D.map((a, i) => D.map((b, j) => { if (j <= i) return 0; let s = 0; for (let k = i + 1; k < j; k++) s += off(D[k], a, b); return s + 1e-9 * (j - i) ** 2; })); c[0][0] = 0; for (let k = 1; k <= n; k++) for (let j = k; j < m; j++) for (let i = k - 1; i < j; i++) { const x = c[k - 1][i] + E[i][j]; if (x < c[k][j]) { c[k][j] = x; from[k][j] = i; } } const out = []; for (let k = n, j = m - 1; k; k--) { j = from[k][j]; out.unshift(D[j]); } return out; };
  // 'guided' also picks corners, but charges for sliding along the outline compared with the row before. hold is the price.
  const before = {}, guided = (path, n, side) => { const D = even(path, 72).concat([path.at(-1)]), m = D.length, prev = before[side], c = Array.from({ length: n + 1 }, () => Array(m).fill(Infinity)), from = c.map(r => r.map(() => 0)); c[0][0] = 0; for (let k = 1; k <= n; k++) for (let j = k; j < m; j++) for (let i = k - 1; i < j; i++) { let s = c[k - 1][i] + 1e-9 * (j - i) ** 2 + (prev && k < n ? hold * ((j - prev[k]) / 72) ** 2 : 0); for (let q = i + 1; q < j && s < c[k][j]; q++) s += off(D[q], D[i], D[j]); if (s < c[k][j]) { c[k][j] = s; from[k][j] = i; } } const out = [], ids = []; for (let k = n, j = m - 1; k; k--) { ids[k] = j; j = from[k][j]; out.unshift(D[j]); } before[side] = ids; return out; };
  const take = { even, corners, guided }[pick], ring = loop => { const [x, y] = split(loop), l = [...take(x, T, 0), ...take(y, rest, 1)], turn = startAtThumb ? T >> 1 : 0; return [...l.slice(turn), ...l.slice(0, turn)]; }; // starts at the thumb side, so that loft's end cap runs across the short way
  const rings = [...first.map(ring), ...rows.map(y => ring(contour(reference, y))), ...last.map(ring)]; const S = fromLoft(rings, tier, 'body'); S.rings = rings; return S;
}
// The outline of a surface at height y, as one ordered loop in the same direction as the hand's outlines.
export function contour(S, y) {
  const at = new Map(), k = p => p.map(x => Math.round(x * 1e7)).join(), seg = section(S, [0, y, 0], [0, 1, 0]).filter(s => dist(s.a, s.b) > 1e-7); for (const s of seg) for (const [p, q] of [[s.a, s.b], [s.b, s.a]]) (at.get(k(p)) || at.set(k(p), []).get(k(p))).push(q);
  const start = seg[0].a, out = [start]; let last = null, p = start; for (;;) { const q = at.get(k(p)).find(q => k(q) !== last); last = k(p); if (!q || k(q) === k(start)) break; out.push(q); p = q; if (out.length > seg.length) break; }
  if (out.length < seg.length) throw Error(`the reference has more than one outline at y ${y}`); let s = 0; out.forEach((a, i) => { const b = out[(i + 1) % out.length]; s += a[0] * b[2] - b[0] * a[2]; }); const o = handOutlines(describe())[0]; let h = 0; o.forEach((a, i) => { const b = o[(i + 1) % o.length]; h += a[0] * b[2] - b[0] * a[2]; }); return s * h < 0 ? out.reverse() : out;
}
