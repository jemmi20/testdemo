// The one way every candidate is measured against the reference. Nothing is moved, stretched or aligned first.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join as path, resolve } from 'node:path';
import * as M from './surface.mjs';

export const ROOT = resolve(import.meta.dirname, '../../../..'), DATA = path(ROOT, 'review/GR-4.1/inspection'), SOURCE = path(ROOT, 'reference/crumb gloves.blend');
const read = f => JSON.parse(readFileSync(path(DATA, f), 'utf8'));
export const AREAS = { cuff: ['cuff-lip', 'cuff'], wrist: ['wrist'], palm: ['palm'], fingers: ['fingers'], fingertip: ['fingertip'], thumb: ['thumb'], 'thumb-transition': ['thumb-transition'] }, areaOf = Object.fromEntries(Object.entries(AREAS).flatMap(([a, l]) => l.map(r => [r, a])));
export const sourceHash = () => createHash('sha256').update(readFileSync(SOURCE)).digest('hex');

export function loadReference() {
  const n = read('glove-normalized.json'), t = read('glove-topology.json'), T = t.triangulation.triangles, by = t.triangulation.trianglePolygons, hash = sourceHash();
  for (const f of [n, t]) if (f.sourceSha256 !== hash) throw Error('the reference data was not made from this .blend file');
  const S = { P: n.vertices, T, part: by.map(p => areaOf[n.polygonRegions[p]]), polygon: by, lines: t.edges.map(e => e.map(i => n.vertices[i])) }; S.N = T.map((_, i) => { const q = M.unit(M.triNormal(S, i)); return [q, q, q]; });
  return prepare(S, { hash, polygons: t.polygons, regions: n.polygonRegions });
}
// Everything about the reference that comparisons need, worked out once.
export function prepare(S, more = {}) {
  const s = read('glove-surface-8192.json'), tree = M.tree(S), sections = read('glove-cross-sections.json').sections.filter(x => !x.group.startsWith('longitudinal')).map(x => ({ id: x.id, group: x.group, ...x.plane }));
  const R = { ...more, S, tree, samples: s.samples.map(([p, , , , region]) => ({ p, area: areaOf[region] })), area: M.surfaceArea(S), volume: M.signedVolume(S), grid: M.solidVolume(S), sections: sections.map(x => { const seg = M.section(S, x.origin, x.normal); return { ...x, seg, points: M.alongSegments(seg) }; }), outline: Object.fromEntries(Object.keys(M.VIEWS).map(v => [v, M.silhouette(S, v)])) };
  R.landmarks = landmarks(S, tree); return R;
}

// The same rules find each point on every surface, so names cannot hide a shift. Some are farthest points, some are where a fixed line first meets the surface.
export function landmarks(S, T = M.tree(S)) {
  const far = (d, keep = () => true) => S.P.reduce((m, p) => keep(p) && (!m || M.dot(p, d) > M.dot(m, d) + 1e-9) ? p : m, null), used = new Set(S.T.flat()), hit = (o, d) => { const h = T.hits(o, M.unit(d)).find(x => x.t > 0); return h ? M.add(o, M.mul(M.unit(d), h.t)) : null; };
  void used; const middle = y => { const l = M.alongSegments(M.section(S, [0, y, 0], [0, 1, 0]), 0.001); return M.mul(l.reduce((s, x) => M.add(s, x.p), [0, 0, 0]), 1 / l.length); }, wide = (y, s) => { const l = M.alongSegments(M.section(S, [0, y, 0], [0, 1, 0]), 0.001); return Math.max(...l.map(x => x.p[0] * s)) * s; };
  return {
    'cuff centre': middle(0.024), 'cuff, thumb side': [wide(0.024, 1), 0.024, 0], 'cuff, little finger side': [wide(0.024, -1), 0.024, 0], 'cuff lip step': hit([0.012, 0.2, 0.151], [0, -1, 0]),
    'wrist, thumb side': [wide(0.315, 1), 0.315, 0], 'wrist, little finger side': [wide(0.315, -1), 0.315, 0], 'palm centre': hit([-0.05, 0.6, 1], [0, 0, -1]), 'back of the hand': hit([0, 0.6, -1], [0, 0, 1]), 'palm, little finger side': [wide(0.62, -1), 0.62, 0],
    'finger bend': middle(0.79), fingertip: hit([0.012, 2, 0.075], [0, -1, 0]), 'thumb tip': far([0.598, 0.499, 0.627], p => p[0] > 0.2 && p[1] < 0.8), 'thumb, outermost': far([1, 0, 0], p => p[1] > 0.5 && p[2] > 0.04), 'thumb root, cuff side': hit([0.262, 0.3, 0.1], [0, 1, 0]), 'gap between thumb and hand': hit([0.255, 0.95, 0.092], [0.05, -1, 0]),
  };
}

const round = (x, d = 6) => typeof x === 'number' ? +x.toFixed(d) : Array.isArray(x) ? x.map(v => round(v, d)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, round(v, d)])) : x; export { round };
// Which points of a surface made of several overlapping pieces lie hidden inside another piece.
export function hiddenTest(S) { const parts = [...new Set(S.part)], twoPieces = M.topology(S).pieces > 1 && parts.length > 1; if (!twoPieces) return () => false; const T = Object.fromEntries(parts.map(p => [p, M.tree(S, S.T.map((_, i) => i).filter(i => S.part[i] === p))])); return (p, tri) => parts.some(q => q !== S.part[tri] && T[q].inside(p)); }

export function compare(S, R, { count = 8192, full = true } = {}) {
  const T = M.tree(S), hidden = hiddenTest(S), there = R.samples.filter((_, i) => i % Math.ceil(R.samples.length / count) === 0).map(x => ({ d: T.nearest(x.p).d, area: x.area })), all = M.samples(S, count), shown = all.filter(x => !hidden(x.p, x.tri)), back = shown.map(x => { const h = R.tree.nearest(x.p); return { d: h.d, area: R.S.part[h.tri] }; });
  const both = [...there, ...back].map(x => x.d), out = { referenceToCandidate: M.stats(there.map(x => x.d)), candidateToReference: M.stats(back.map(x => x.d)), bothWays: M.stats(both), sampledHausdorff: Math.max(...both) };
  out.regions = Object.fromEntries(Object.keys(AREAS).map(a => { const x = there.filter(s => s.area === a).map(s => s.d), y = back.filter(s => s.area === a).map(s => s.d); return [a, { referenceToCandidate: M.stats(x), candidateToReference: M.stats(y), bothWays: M.stats([...x, ...y]) }]; }));
  if (!full) return out;
  const area = M.surfaceArea(S), share = shown.length / all.length, vol = M.solidVolume(S), closed = M.topology(S).pieces === 1; out.area = { reference: R.area, candidate: area, visible: area * share, visibleDifference: area * share / R.area - 1, hiddenShare: 1 - share };
  out.volume = { reference: R.volume, candidate: closed ? M.signedVolume(S) : vol, difference: (closed ? M.signedVolume(S) / R.volume : vol / R.grid) - 1, method: closed ? 'exact, from the triangles' : 'overlapping pieces counted once, on a grid of lines 0.004 apart' };
  const mine = landmarks(S, T); out.landmarks = Object.fromEntries(Object.entries(R.landmarks).map(([k, p]) => [k, { reference: p, candidate: mine[k], moved: p && mine[k] ? M.dist(p, mine[k]) : null }]));
  out.sections = R.sections.map(s => { const seg = M.section(S, s.origin, s.normal), pts = M.alongSegments(seg).filter(x => !hidden(x.p, x.tri)); if (!pts.length) return { id: s.id, group: s.group, missing: true }; const a = s.points.map(x => M.toSegments(x.p, seg)), b = pts.map(x => M.toSegments(x.p, s.seg)); return { id: s.id, group: s.group, mean: M.mean([...a, ...b]), max: Math.max(...a, ...b) }; });
  out.silhouettes = Object.fromEntries(Object.keys(M.VIEWS).map(v => [v, M.overlap(R.outline[v], M.silhouette(S, v))]));
  out.counts = { triangles: S.T.length, vertices: new Set(S.T.flat()).size, drawnVertices: S.T.length * 3 }; return out;
}
// Fast score used while refining parameters: mean square distance both ways.
export function score(S, R, count = 1024) { const c = compare(S, R, { count, full: false }); return c.referenceToCandidate.rms ** 2 + c.candidateToReference.rms ** 2; }
