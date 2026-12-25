// The other way to refine a cage that was tried: Catmull-Clark subdivision with sharp creases. Kept to show the comparison.
// It rounds towards the inside of the cage instead of passing through its points, and each step makes four times the faces.
import { add, mul, angle, newell, mix } from './surface.mjs';
import { shade } from './branch.mjs';
const key = (a, b) => a < b ? a + '_' + b : b + '_' + a;
export function subdivide(cage, steps) {
  let P = cage.points, F = cage.faces.map(f => ({ v: f.v, part: f.part, joint: !!f.joint })), sharp = null;
  for (let n = 0; n < steps; n++) {
    const E = new Map(), at = P.map(() => ({ f: [], e: new Set() })), mid = F.map(f => mul(f.v.map(i => P[i]).reduce(add), 1 / f.v.length));
    F.forEach((f, i) => f.v.forEach((a, k) => { const b = f.v[(k + 1) % f.v.length], e = key(a, b); E.has(e) ? E.get(e).push(i) : E.set(e, [i]); at[a].f.push(i); at[a].e.add(b); at[b].e.add(a); }));
    if (!sharp) { sharp = new Set(); for (const [e, [x, y]] of E) if (cage.soft.get(e) !== 'smooth' && angle(newell(F[x].v.map(i => P[i])), newell(F[y].v.map(i => P[i]))) > 65) sharp.add(e); }
    const Q = P.map((p, v) => { const near = [...at[v].e], hard = near.filter(b => sharp.has(key(v, b))), k = near.length; if (hard.length > 2) return p; if (hard.length === 2) return add(mul(p, 0.75), mul(add(P[hard[0]], P[hard[1]]), 0.125)); const f = mul(at[v].f.map(i => mid[i]).reduce(add), 1 / k), e = mul(near.map(b => mix(p, P[b], 0.5)).reduce(add), 1 / k); return mul(add(add(f, mul(e, 2)), mul(p, k - 3)), 1 / k); });
    const edge = new Map(), next = new Set(); for (const [e, [x, y]] of E) { const [a, b] = e.split('_').map(Number), m = mix(P[a], P[b], 0.5); edge.set(e, Q.push(sharp.has(e) ? m : mix(m, mix(mid[x], mid[y], 0.5), 0.5)) - 1); if (sharp.has(e)) { next.add(key(a, edge.get(e))); next.add(key(b, edge.get(e))); } }
    F = F.flatMap((f, i) => { const c = Q.push(mid[i]) - 1, l = f.v.length; return f.v.map((a, k) => ({ v: [a, edge.get(key(a, f.v[(k + 1) % l])), c, edge.get(key(f.v[(k + l - 1) % l], a))], part: f.part, joint: f.joint })); }); P = Q; sharp = next;
  }
  const T = [], part = [], joint = []; for (const f of F) for (let i = 1; i + 1 < f.v.length; i++) { T.push([f.v[0], f.v[i], f.v[i + 1]]); part.push(f.part); joint.push(f.joint); }
  return { P, T, N: shade(P, T, steps ? sharp : null), part, joint, lines: F.map(f => f.v.map(i => P[i])) };
}
