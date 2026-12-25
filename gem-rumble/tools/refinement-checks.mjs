// Checks the GR-2 artwork: what was meant to change did, and nothing else.
//   node gem-rumble/tools/refinement-checks.mjs                    every check
//   node gem-rumble/tools/refinement-checks.mjs wings face         only these parts
//   node gem-rumble/tools/refinement-checks.mjs evidence FOLDER    write the inspection JSON files
//   node gem-rumble/tools/refinement-checks.mjs pictures FOLDER    save the before and after pictures
//   add --json FILE to save the results
// "Before" is always commit 8039c7a, read from git into a temporary folder. geometry-checks.mjs is run as it
// is, and must fail only where the artwork was changed on purpose. All measuring is done by inspector.mjs.
import { execFileSync, execFile } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crossings, moved, boundsOf, topology } from './inspector.mjs';
import { GAME, EMPTY, loadInspector, visit } from './inspect-geometry.mjs';

const BASELINE = '8039c7a2b2a210c07799798f887caef68098b03f', REPO = resolve(GAME, '..'), KINDS = ['crumb', 'morel'], TIERS = [0, 1, 2, 3], SIDES = ['left', 'right'], P = { powered: true };
const git = (...a) => execFileSync('git', ['-C', REPO, ...a], { maxBuffer: 1e8 }), plain = s => s.toString().replaceAll('\r\n', '\n');
let before; const old = () => {
  if (before) return before; const root = mkdtempSync(join(tmpdir(), 'gem-gr2-'));
  for (const f of git('ls-tree', '-r', '--name-only', BASELINE, 'gem-rumble').toString().trim().split('\n')) if (!f.includes('/docs/')) { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), git('show', `${BASELINE}:${f}`)); }
  return before = join(root, 'gem-rumble');
};
// What was meant to change. Everything else must be bit-identical.
const MOVED = { crumb: ['head.mouth', 'head.eyebrow.left', 'head.eyebrow.right'], morel: ['head.mouth'] }; // the owner asked for these during GR-2
const REPLACED = { crumb: ['armour.pauldron.right', 'armour.pauldron.left', 'armour.chestplate', 'armour.flame.right', 'armour.flame.left'], morel: ['armour.wing.right', 'armour.wing.left'] };
const ADDED = {
  crumb: [...SIDES.flatMap(s => ['pauldron.S.plate', 'pauldron.S.rim', 'flame.S.stem', 'flame.S.outer', 'flame.S.inner'].map(n => 'armour.' + n.replace('S', s))), 'armour.chestplate.plate', 'armour.chestplate.loaf', ...['right', 'middle', 'left'].map(s => 'armour.chestplate.score.' + s)],
  morel: SIDES.flatMap(s => [`armour.wing.${s}.root`, ...['upper', 'middle', 'lower'].flatMap(b => ['blade', 'stem', 'core'].map(n => `armour.wing.${s}.${b}.${n}`))]),
};
const ONLY = { stem: [0], score: [1, 2, 3] }, tiersOf = id => id.startsWith('armour.flame') && id.endsWith('stem') ? ONLY.stem : id.includes('score') ? ONLY.score : TIERS;
const frames = (ins, kind) => ins.poses.flatMap(pose => pose === 'bind' ? [{ pose }] : ins.inspectPose(kind, pose, { ...P, detail: 0 }).frames.filter((_, i, l) => i % 2 === 0 || i === l.length - 1).map(f => ({ pose, time: f.time })));
const near = (P, box) => { const out = []; for (let i = 0; i < P.length; i += 9) if ([0, 1, 2].every(k => Math.min(P[i + k], P[i + 3 + k], P[i + 6 + k]) <= box.max[k] && Math.max(P[i + k], P[i + 3 + k], P[i + 6 + k]) >= box.min[k])) for (let j = 0; j < 9; j++) out.push(P[i + j]); return new Float64Array(out); }; // triangles that could touch the box
// Which poses make two pieces cut each other, on the exact triangles.
function clashes(ins, kind, a, b, tiers = TIERS, when = frames(ins, kind)) {
  const hit = {}; for (const detail of tiers) for (const f of when) { const rig = ins.rig(kind, { ...P, detail, ...f }), of = ref => { const l = rig.items.filter(i => (i.path + '.').startsWith(ref + '.')).map(i => moved(i.local, i.node.matrixWorld.elements)), out = new Float64Array(l.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of l) { out.set(x, o); o += x.length; } return out; }; const A = of(a), Q = near(of(b), boundsOf(A)), P1 = Q.length ? near(A, boundsOf(Q)) : Q; if (P1.length && crossings(P1, Q).pairs) (hit[f.pose] ||= new Set()).add(detail); }
  return Object.fromEntries(Object.entries(hit).map(([k, v]) => [k, [...v]]));
}
const says = h => Object.entries(h).map(([k, v]) => `${k} on tier ${v.join(', ')}`).join('; ');
const gap = (ins, kind, a, b, o = P) => ins.inspectRelationship(kind, a, b, o);

const PARTS = {
  same(ok) {
    const now = loadInspector(), was = loadInspector(old()), same = (a, b) => Buffer.from(a.local.buffer).equals(Buffer.from(b.local.buffer)), colors = i => { const c = i.built.geometry.attributes.color.array.slice(i.range.start * 3, (i.range.start + i.range.count) * 3); return Buffer.from(c.buffer).toString('base64'); };
    for (const k of KINDS) {
      const moved = new Set(), wrong = []; let kept = 0;
      for (const detail of TIERS) { const a = was.rig(k, { detail }).items, b = new Map(now.rig(k, { detail }).items.map(i => [i.path, i]));
        for (const i of a) { if (REPLACED[k].includes(i.path)) continue; const j = b.get(i.path); if (!j) { wrong.push(i.path + ' is missing'); continue; } if (same(i, j) && (i.joint === 'armour' || colors(i) === colors(j))) kept++; else moved.add(i.path); }
        const names = [...b.keys()], want = [...a.map(i => i.path).filter(p => !REPLACED[k].includes(p)), ...ADDED[k].filter(p => tiersOf(p).includes(detail))]; if ([...names].sort().join() !== want.sort().join()) wrong.push(`names on tier ${detail}`); }
      ok(`${k}: every name from before still works, and new names are the agreed ones`, !wrong.length, wrong.join() || `${ADDED[k].length} new pieces`); ok(`${k}: only the pieces meant to move did; the rest is bit-identical on every tier`, [...moved].sort().join() === [...MOVED[k]].sort().join(), `${kept} comparisons identical; moved: ${[...moved].join(', ')}`);
      ok(`${k}: old armour names still answer, now as groups`, REPLACED[k].every(p => { const r = now.inspectPrimitive(k, 'armour', p.slice(7), P); return r.query === 'group' && r.members.length > 1; }));
      const shows = o => now.inspectFighter(k, o).parts.filter(p => p.visible).map(p => p.part); ok(`${k}: armour shows only when powered up`, !shows({}).includes('armour') && shows(P).includes('armour') && shows({}).length === 6 && shows(P).length === 7);
      const s = now.inspectFighter(k), t = was.inspectFighter(k); ok(`${k}: normal triangle count unchanged`, TIERS.every(detail => now.inspectFighter(k, { detail }).drawn.triangles === was.inspectFighter(k, { detail }).drawn.triangles), `${s.drawn.triangles} and ${t.drawn.triangles} on tier 3`);
    }
    const files = git('diff', '--name-only', BASELINE, '--', 'gem-rumble', 'medieval-village').toString().trim().split('\n').filter(f => !f.startsWith('gem-rumble/docs/') && f !== 'gem-rumble/tools/refinement-checks.mjs'); ok('art.js is the only existing file changed in either game', files.join() === 'gem-rumble/art.js', files.join());
    for (const f of ['game.js', 'tools/inspector.mjs', 'tools/inspect-geometry.mjs', 'tools/geometry-checks.mjs']) ok(`${f} is unchanged`, plain(readFileSync(join(GAME, f))) === plain(readFileSync(join(old(), f))));
    const a = plain(readFileSync(join(GAME, 'art.js'))), b = plain(readFileSync(join(old(), 'art.js'))), cut = s => s.slice(0, s.indexOf('  const face = (')) + s.slice(s.indexOf('  const rigs = {}')); ok('in art.js, only the fighters\' part lists changed: no new shape functions, rig or materials', cut(a) === cut(b));
  },
  sound(ok) {
    const ins = loadInspector(), was = loadInspector(old());
    for (const k of KINDS) {
      let bad = [], flat = 0; for (const detail of TIERS) for (const i of ins.rig(k, { detail }).items) { if (i.joint !== 'armour') continue; const n = i.built.geometry.attributes.normal.array, c = i.built.geometry.attributes.color.array; for (let v = i.range.start; v < i.range.start + i.range.count; v++) if (Math.abs(Math.hypot(n[v * 3], n[v * 3 + 1], n[v * 3 + 2]) - 1) > 1e-3 || !(c[v * 3] >= 0)) { bad.push(i.path + ' ' + detail); break; } if (!i.local.every(Number.isFinite)) bad.push(i.path); const f = topology(i.local).degenerate, pole = i.path.endsWith('plate') && i.path.includes('pauldron') && detail ? 12 * (detail + 1) : 0; if (f !== pole) flat += f || 1; } // a lathe closed at the top has one ring of empty triangles there, like Morel's cap
      ok(`${k}: armour meshes are valid on every tier`, !bad.length && flat === 0, bad.join() || 'finite, unit normals, no collapsed triangles beyond the lathe tips');
      const n = TIERS.map(d => [was, ins].map(x => x.inspectFighter(k, { ...P, detail: d }).drawn.triangles)); ok(`${k}: at most 15% more triangles on every tier, powered up`, n.every(([a, b]) => b <= a * 1.15), n.map(([a, b], d) => `tier ${d}: ${a} to ${b}, +${((b / a - 1) * 100).toFixed(1)}%`).join('; ')); ok(`${k}: each tier is more detailed than the last`, n.every(([, b], d) => !d || b > n[d - 1][1]));
      const again = loadInspector(), ask = x => JSON.stringify([x.inspectFighter(k, { ...P, full: true, samples: 4 }), x.inspectPose(k, 'punch', P)]); ok(`${k}: inspecting twice gives the same answer`, ask(ins) === ask(again));
    }
  },
  face(ok) {
    const ins = loadInspector(), was = loadInspector(old());
    for (const k of KINDS) for (const id of MOVED[k].map(p => p.slice(5))) { const a = TIERS.map(d => gap(was, k, id, 'head.skin', { detail: d })), b = TIERS.map(d => gap(ins, k, id, 'head.skin', { detail: d })); ok(`${k}: ${id} is joined to the face on every tier`, a.every(r => !r.surfaces.cross && r.separation.distance > 0.005) && b.every(r => r.surfaces.cross && r.containment.aInsideB.fraction >= 0.25 && r.containment.aInsideB.fraction <= 0.75), `gap was ${a.map(r => r.separation.distance.toFixed(3)).join(', ')}; now ${b.map(r => Math.round(r.containment.aInsideB.fraction * 100) + '%').join(', ')} sunk in`); }
    ok('crumb: eyebrows still mirror each other', TIERS.every(detail => ins.inspectSymmetry('crumb', 'eyebrow.left', 'eyebrow.right', { detail }).symmetric)); ok('crumb: eyebrows stay clear of the eyes', TIERS.every(detail => SIDES.every(s => !gap(ins, 'crumb', 'eyebrow.' + s, 'eye.' + s, { detail }).surfaces.cross)));
  },
  wings(ok) {
    const ins = loadInspector(), was = loadInspector(old()), k = 'morel', when = frames(ins, k);
    const a = TIERS.map(detail => gap(was, k, 'wing.left', 'torso', { ...P, detail })); ok('before: the wings touched no part of the torso', a.every(r => !r.surfaces.cross && r.separation.distance > 0.1), a.map(r => r.separation.distance).join(', '));
    for (const s of SIDES) {
      const w = 'armour.wing.' + s, root = TIERS.map(detail => gap(ins, k, w + '.root', 'torso', { ...P, detail })); ok(`${s} wing: the root is set into the torso on every tier`, root.every(r => r.surfaces.cross && r.containment.aInsideB.deepest > 0.05), root.map(r => `${r.containment.aInsideB.deepest} deep`).join(', '));
      ok(`${s} wing: every shard is joined to the root through its core`, TIERS.every(detail => ['upper', 'middle', 'lower'].every(b => gap(ins, k, `${w}.${b}.core`, w + '.root', { ...P, detail }).surfaces.cross && ['blade', 'stem'].every(n => gap(ins, k, `${w}.${b}.${n}`, `${w}.${b}.core`, { ...P, detail }).surfaces.cross))));
      const h = Object.fromEntries(['head', 'arm.left', 'arm.right', 'armour.spike.' + s].map(t => [t, clashes(ins, k, w, t, TIERS, when)])); ok(`${s} wing: never cuts the head, arms or shoulder spike, in any pose on any tier`, Object.values(h).every(x => !Object.keys(x).length), Object.entries(h).map(([t, x]) => says(x) && `${t}: ${says(x)}`).filter(Boolean).join() || `${when.length} moments of ${ins.poses.length} poses, 4 tiers`);
    }
    const head = clashes(was, k, 'armour.wing.left', 'head', [3], when); ok('before: the wings cut the head while moving', Object.keys(head).length > 3, says(head)); const e = TIERS.map(detail => ins.inspectSymmetry(k, 'wing.left', 'wing.right', { ...P, detail })); ok('the wings mirror each other exactly on every tier', e.every(r => r.symmetric && r.pairs.length === 10), `largest difference ${Math.max(...e.map(r => r.surfaceError.largest))}`);
  },
  armour(ok) {
    const ins = loadInspector(), was = loadInspector(old()), k = 'crumb', when = frames(ins, k), up = when.filter(f => f.pose !== 'down');
    for (const s of SIDES) {
      const f = 'armour.flame.' + s, p = 'armour.pauldron.' + s, joined = TIERS.map(detail => (detail ? ['outer', 'inner'] : ['stem', 'inner']).map(n => gap(ins, k, `${f}.${n}`, 'torso', { ...P, detail }).surfaces.cross).concat(detail || gap(ins, k, f + '.stem', f + '.outer', { ...P, detail }).surfaces.cross)); ok(`${s} flames: joined to the back on every tier`, joined.flat().every(Boolean));
      const h = Object.fromEntries(['head', 'arm.left', 'arm.right', p].map(t => [t, clashes(ins, k, f, t, TIERS, when)])); ok(`${s} flames: never cut the head, arms or pauldron, in any pose on any tier`, Object.values(h).every(x => !Object.keys(x).length), Object.entries(h).map(([t, x]) => says(x) && `${t}: ${says(x)}`).filter(Boolean).join());
      const c = clashes(ins, k, p, 'head', TIERS, up); ok(`${s} pauldron: clear of the head in every pose except lying knocked down`, !Object.keys(c).length, says(c)); ok(`${s} pauldron: sits on the sleeve on every tier`, TIERS.every(detail => gap(ins, k, p, `arm.${s}.sleeve`, { ...P, detail }).surfaces.cross));
    }
    const head = clashes(was, k, 'armour.pauldron.left', 'head', [3], up); ok('before: the pauldrons cut the head in every pose', Object.keys(head).length === ins.poses.length - 1);
    for (const s of SIDES) { const c = clashes(ins, k, 'armour.chestplate', 'arm.' + s, TIERS, when); ok(`chestplate: never cuts the ${s} arm`, !Object.keys(c).length, says(c)); }
    ok('the loaf is joined to the plate, and the plate to the torso', TIERS.every(detail => gap(ins, k, 'chestplate.loaf', 'chestplate.plate', { ...P, detail }).surfaces.cross && gap(ins, k, 'chestplate.plate', 'torso', { ...P, detail }).surfaces.cross)); ok('all three scores show on the front of the loaf', [1, 2, 3].every(detail => [-0.08, 0, 0.08].every((x, i) => ins.inspectRay(k, [x * 1.22, 0.69 * 1.22, 3], [0, 0, -1], { ...P, detail }).firstVisible === 'armour.chestplate.score.' + ['right', 'middle', 'left'][i])));
    const deep = x => Math.max(...['punch', 'punch-2', 'finisher'].flatMap(pose => [0.1, 0.2].map(time => SIDES.map(s => gap(x, k, 'pauldron.' + s, `arm.${s}.mitt`, { ...P, pose, time }).containment.bInsideA?.deepest || 0)).flat())), [d0, d1] = [was, ins].map(deep); ok('in punches, the mitt sinks no further into the pauldron than before', d1 <= d0, `${d0} before, ${d1} now`);
    ok('pauldrons and flames mirror each other exactly', TIERS.every(detail => ['pauldron', 'flame'].every(g => ins.inspectSymmetry(k, g + '.left', g + '.right', { ...P, detail }).symmetric)));
  },
  async gr1(ok) { // GR-1's own checks, untouched, in several processes
    const run = (...parts) => new Promise(r => { const out = join(dirname(old()), parts[0] + '.json'); execFile(process.execPath, [join(GAME, 'tools/geometry-checks.mjs'), ...parts, '--json', out], { maxBuffer: 1e8 }, () => { try { r(JSON.parse(readFileSync(out))); } catch (e) { r({ checks: [{ part: parts[0], name: 'runs to the end', pass: false, note: e.message }] }); } }); });
    const jobs = [['sheet'], ['play'], ['draw', 'real'], ['baseline', 'ids'], ['measure', 'untouched'], ['repeat', 'known', 'shared']], done = {}; await Promise.all([1, 2, 3].map(async () => { while (jobs.length) { const j = jobs.shift(); done[j[0]] = await run(...j); } })); const b = done.draw, all = Object.values(done).flatMap(d => d.checks), failed = all.filter(c => !c.pass), key = c => `[${c.part}] ${c.name}`;
    const EXPECTED = [...KINDS.map(k => `[ids] ${k}: IDs match the frozen list on every tier`), '[baseline] fighters, props and harbour are bit-identical to the baseline on all tiers', '[baseline] the same number of random numbers is used', ...TIERS.flatMap(t => KINDS.map(k => `[sheet] ${k}, tier ${t}: every view on the character sheet is pixel-identical to the baseline`)), '[draw] draw calls and triangles per frame match the baseline on every preset', '[measure] runs to the end'];
    const extra = failed.map(key).filter(n => !EXPECTED.includes(n)); ok('GR-1 checks: all ran but the two after the stop in "measure"', all.length === 88, `${all.length - failed.length} pass, ${failed.length} fail`);
    // "measure" used the old one-piece wing as its sample of a tilted plate 0.05 thick, and stops there. A copy with only that name changed to a new plate just as thick runs it all.
    const top = dirname(old()), copy = join(top, 'renamed'), helper = 'medieval-village/tools/browser.mjs'; mkdirSync(join(top, dirname(helper)), { recursive: true }); cpSync(join(REPO, helper), join(top, helper)); const file = join(copy, 'tools/geometry-checks.mjs'); cpSync(old(), copy, { recursive: true }); cpSync(join(GAME, 'art.js'), join(copy, 'art.js')); const text = readFileSync(file, 'utf8'), from = "const w = ins.inspectPrimitive('morel', 'armour', 'wing.left');"; writeFileSync(file, text.replace(from, from.replace('wing.left', 'wing.left.upper.blade')));
    const out = join(copy, 'measure.json'); await new Promise(r => execFile(process.execPath, [file, 'measure', '--json', out], r)); const m = JSON.parse(readFileSync(out)); ok('GR-1 "measure" passes in full once that one name points at a new plate', text.split(from).length === 2 && m.checks.length === 22 && m.checks.every(c => c.pass), m.checks.filter(c => !c.pass).map(c => c.name + ' ' + c.note).join('; ') || m.checks.slice(-2).map(c => c.name).join('; ')); ok('GR-1 checks fail only where the artwork was changed on purpose', !extra.length, extra.join('; ')); ok('and every one of those does notice the change', EXPECTED.every(n => failed.some(c => key(c) === n)), EXPECTED.filter(n => !failed.some(c => key(c) === n)).join('; '));
    const only = all.find(c => c.part === 'baseline' && c.name.startsWith('fighters')); ok('there, only the two fighters differ, not props or scenery', only && only.note.split(',').every(n => /^(crumb|morel) \d$/.test(n)), only?.note);
    const d = b.draw, calls = x => Object.entries(x).filter(([k]) => k !== 'loaded').map(([k, v]) => `${k} ${v[0]}`).join(', '); ok('draw calls per frame are the same on every preset', !!d && calls(d.before) === calls(d.after), d && calls(d.after)); const play = all.filter(c => c.part === 'play'); ok('fights play out exactly as before, frame by frame', play.length === 4 && play.every(c => c.pass)); return { failed: failed.map(key), draw: d };
  },
};

// ---------- evidence ----------
function deepest(ins, kind, a, b, when) { let worst = { inside: 0 }, least = { gap: Infinity }; for (const f of when) { const r = gap(ins, kind, a, b, { ...P, detail: 3, ...f }), d = Math.max(r.containment.aInsideB?.deepest || 0, r.containment.bInsideA?.deepest || 0); if (r.surfaces.cross && d >= worst.inside) worst = { inside: d, ...f }; if (r.separation.distance < least.gap) least = { gap: r.separation.distance, ...f }; } return { least, worst: worst.pose ? worst : null }; }
async function measured(pairs) { // the same question about many pairs, before and after, six processes at a time
  const jobs = pairs.flatMap(([k, a, b]) => [old(), GAME].map((dir, i) => ({ k, a, b, dir, i }))), out = {}; await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { while (jobs.length) { const j = jobs.shift(), text = await new Promise((yes, no) => execFile(process.execPath, [import.meta.filename, 'pair', j.k, j.a, j.b, j.dir], (e, o) => e ? no(e) : yes(o))); (out[`${j.a} and ${j.b}`] ||= {})[j.i ? 'after' : 'before'] = JSON.parse(text); } })); return out;
}
const moments = (ins, kind) => frames(ins, kind).filter((f, i, l) => f.pose === 'bind' || i % 5 === 0 || l[i + 1]?.pose !== f.pose);
function punches(ins) {
  const out = {}; for (const k of KINDS) { const hand = k === 'crumb' ? 'mitt' : 'hand'; out[k] = {};
    for (const powered of [false, true]) for (const pose of ['punch', 'punch-2', 'finisher']) {
      const lead = pose === 'punch-2' ? 'right' : 'left', whole = ins.inspectPose(k, pose, { powered }), scale = powered ? 1.22 : 1;
      const list = whole.frames.map(f => { const o = { powered, pose, time: f.time }, rig = ins.rig(k, o), front = ref => Math.max(...rig.items.filter(i => (i.path + '.').startsWith(ref + '.')).map(i => boundsOf(moved(i.local, i.node.matrixWorld.elements)).max[2])), arm = rig.nodes[lead === 'left' ? 'armL' : 'armR'], m = arm.matrixWorld.elements; return { time: f.time, fist: front(`arm.${lead}.${hand}`), torso: front('torso'), skin: front('head.skin'), head: front('head'), shoulder: [m[12], m[13], m[14]], armAngle: arm.rotation.x, bodyTilt: rig.nodes.body.rotation.x, torsoTwist: rig.nodes.torso.rotation.y }; });
      const best = list.reduce((a, b) => b.fist > a.fist + 1e-6 ? b : a), near = list.find(f => f.fist >= best.fist * 0.99), arm = -ins.inspectPart(k, `arm.${lead}`).bounds.local.min[1] * scale, straight = best.shoulder[2] + arm, twist = 0.33 * scale * Math.sin(Math.abs(best.torsoTwist)) * Math.cos(best.bodyTilt), reach = 1.55 * (powered ? 1.25 : 1);
      out[k][pose + (powered ? ', powered up' : '')] = { hitWindow: whole.hitWindow, atHit: list.find(f => f.time >= whole.hitWindow.from - 1e-3), mostExtended: best, within1PercentFrom: near.time, fistBeyond: { torso: best.fist - best.torso, face: best.fist - best.skin, wholeHead: best.fist - best.head }, cause: { armLength: arm, bestPossibleWithThisShoulder: straight, lostToArmAngle: straight - best.fist, stillShortOfHeadWithPerfectAngle: best.head - straight, gainedIfShoulderFollowedTheTwist: twist, thenBeyondHead: straight + twist - best.head, thenBeyondFace: straight + twist - best.skin }, gameplay: { hitDistance: reach, fistReach: best.fist, emptyBeforeOpponentsCentre: reach - best.fist }, frames: list };
    } } return out;
}
async function evidence(folder) {
  const save = (n, v) => { writeFileSync(join(folder, n), JSON.stringify(v, (_, x) => typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x, 1) + '\n'); console.log('wrote', join(folder, n)); }, now = loadInspector(), was = loadInspector(old()), both = f => ({ before: f(was), after: f(now) });
  for (const k of KINDS) for (const [n, x] of [['before', was], ['after', now]]) save(`${k}-${n}.json`, { character: x.inspectFighter(k, P), armour: x.inspectPart(k, 'armour', { ...P, full: true }), face: x.inspectPart(k, 'head') });
  const across = await measured([...['head', 'arm.left', 'spike.left'].map(t => ['morel', 'wing.left', t]), ...[['pauldron.left', 'head'], ['pauldron.left', 'arm.left.mitt'], ['flame.left', 'head'], ['flame.left', 'arm.left'], ['chestplate', 'head'], ['chestplate', 'arm.left'], ['chestplate', 'arm.right']].map(p => ['crumb', ...p])]), pick = a => Object.fromEntries(Object.entries(across).filter(([k]) => k.startsWith('wing') === a)), dims = (x, k, ref) => { const b = x.inspectPrimitive(k, 'armour', ref, P), w = b.bounds.world; return { width: w.width, height: w.height, depth: w.depth, min: w.min, max: w.max }; };
  save('wing-relationships.json', {
    size: both(x => { const l = dims(x, 'morel', 'wing.left'), b = x.inspectFighter('morel', P).bounds; return { oneWing: l, tipToTip: l.max[0] * 2, wholeFighter: [b.width, b.height, b.depth] }; }),
    thickness: { before: was.inspectPrimitive('morel', 'armour', 'wing.left', P).size, after: Object.fromEntries(['upper', 'middle', 'lower'].map(s => [s, { root: now.inspectPrimitive('morel', 'armour', `wing.left.${s}.core`, P).size.depth, tip: now.inspectPrimitive('morel', 'armour', `wing.left.${s}.blade`, P).size.depth }])), note: 'before the 1.22 power-up scale' },
    attachment: both(x => TIERS.map(detail => { const r = gap(x, 'morel', 'wing.left', 'torso', { ...P, detail }); return { detail, verdict: r.verdict, gap: r.separation.distance, method: r.separation.method }; })), rootInTorso: TIERS.map(detail => { const r = gap(now, 'morel', 'wing.left.root', 'torso', { ...P, detail }); return { detail, deepest: r.containment.aInsideB.deepest, fraction: r.containment.aInsideB.fraction, method: r.containment.method }; }),
    acrossPoses: pick(true), symmetry: both(x => TIERS.map(detail => { const r = x.inspectSymmetry('morel', 'wing.left', 'wing.right', { ...P, detail }); return { detail, symmetric: r.symmetric, largest: r.surfaceError.largest, average: r.surfaceError.average }; })),
    sections: both(x => [0.2, 0.35, 0.5, 0.7, 0.9, 1.1, 1.3].map(at => { const s = x.inspectSection('morel', 'x', at, { ...P, target: 'wing.left', points: 8 }); return { x: at, height: s.bounds?.height ?? 0, depth: s.bounds?.depth ?? 0, primitives: s.primitives.map(p => ({ id: p.id, height: p.contours[0].bounds.height, depth: p.contours[0].bounds.depth, area: p.contours[0].area })) }; })), knockedDown: both(x => x.inspectPose('morel', 'down', P).bounds.min[1]),
  });
  save('armor-relationships.json', {
    size: both(x => ({ pauldron: dims(x, 'crumb', 'pauldron.left'), chestplate: dims(x, 'crumb', 'chestplate'), flame: dims(x, 'crumb', 'flame.left') })), acrossPoses: pick(false),
    pauldronInHeadByPose: both(x => Object.fromEntries(['bind', 'punch', 'finisher', 'special', 'down'].map(pose => [pose, gap(x, 'crumb', 'pauldron.left', 'head', { ...P, pose }).containment.aInsideB?.deepest ?? 0]))), flameAndTorso: both(x => TIERS.map(detail => gap(x, 'crumb', 'flame.left', 'torso', { ...P, detail }).verdict)), face: Object.fromEntries(KINDS.flatMap(k => ['mouth', ...k === 'crumb' ? ['eyebrow.left', 'eyebrow.right'] : [], 'nose', 'eye.left.white'].map(id => [`${k} ${id}`, both(x => TIERS.map(detail => { const r = gap(x, k, id, 'head.skin', { detail }); return { detail, joined: r.surfaces.cross, gap: r.separation.distance, sunkIn: r.containment.aInsideB?.fraction }; }))]))),
  });
  save('punch-analysis.json', { note: 'z is forward. Inspector poses leave out the lunge across the arena. "cause" is worked out from the measured frame; nothing was changed in the game.', ...punches(now) });
  save('geometry-budget.json', { limitPercent: 15, ...Object.fromEntries(KINDS.map(k => [k, TIERS.map(detail => { const [a, b] = [was, now].map(x => x.inspectFighter(k, { ...P, detail }).drawn), n = [was, now].map(x => x.inspectFighter(k, { detail }).drawn.triangles); return { detail, poweredBefore: a.triangles, poweredAfter: b.triangles, changePercent: (b.triangles / a.triangles - 1) * 100, normalBefore: n[0], normalAfter: n[1], meshesBefore: a.meshes, meshesAfter: b.meshes }; })])) });
}

// ---------- pictures: sheet.html's own shoot(), the same settings for both versions ----------
async function pictures(folder) {
  const { open } = await import('../../medieval-village/tools/browser.mjs'), { PI } = Math, sets = {};
  for (const k of KINDS) {
    const close = k === 'morel' ? [['Back', PI, 0.1], ['Behind, from the side', 2.4, 0.3], ['Side', PI / 2, 0.1], ['Front', 0.35, 0.1]] : [['Front', 0, 0.1], ['Three-quarter', 0.6, 0.15], ['Side', PI / 2, 0.1], ['Back', PI, 0.1]], A = { unit: 128, base: 0.25 };
    sets[`${k}-turnaround`] = [['Front', 0], ['Three-quarter', 0.7], ['Side', PI / 2], ['Back', PI]].map(([n, yaw]) => [n, k, { ...A, yaw, power: true }]); sets[`${k}-close`] = close.map(([n, yaw, up]) => [n, k, { yaw, up, unit: k === 'morel' ? 190 : 260, base: k === 'morel' ? -0.3 : -0.4, power: true }]);
    sets[`${k}-silhouette`] = [['Front', 0], ['Side', PI / 2], ['Back', PI]].map(([n, yaw]) => [n, k, { ...A, yaw, power: true, black: true }]); sets[`${k}-attacks`] = [['Punch', 'Punch', 0.95], ['Combo finisher', 'Combo finisher', 2.5], ['Air kick', 'Air kick', 0.95], ['Punch, from the side', 'Punch', PI / 2]].map(([n, pose, yaw]) => [n, k, { unit: 105, base: 0.6, yaw, pose, power: true }]);
    sets[`${k}-tiers`] = TIERS.map(d => ['Detail ' + d, k, { ...A, yaw: k === 'morel' ? 2.6 : 0.6, power: true }, d]); sets[`${k}-normal`] = [['Front', 0], ['Three-quarter', 0.7], ['Side', PI / 2], ['Back', PI]].map(([n, yaw]) => [n, k, { ...A, yaw }]);
  }
  sets.faces = [['Crumb', 'crumb', 0], ['Crumb', 'crumb', 0.7], ['Crumb', 'crumb', PI / 2], ['Morel', 'morel', 0], ['Morel', 'morel', PI / 2]].map(([n, k, yaw]) => [n, k, { unit: 330, base: -0.78, up: 0.05, yaw }]);
  const shots = Object.entries(sets).flatMap(([set, l]) => l.map(([label, kind, o, d = 3]) => ({ set, label, kind, o, d }))), art = [old(), GAME];
  const done = await Promise.all(art.map(async dir => { const b = await open({ url: EMPTY, width: 800, height: 600, flags: ['--use-angle=d3d11'] }), out = []; try { for (const d of TIERS) { await visit(b, pathToFileURL(join(dir, 'sheet.html')).href + '?detail=' + d, `return document.body?.dataset.ready == 1 && detail === ${d}`); const l = shots.map((s, i) => ({ ...s, i })).filter(s => s.d === d); while (l.length) { const six = l.splice(0, 6), urls = await b.run(`return ${JSON.stringify(six)}.map(s => { const rig = Art.fighter(s.kind), black = s.o.black; scene.add(rig.root); scene.background = new T.Color(black ? '#ffffff' : s.o.power ? '#3b4a55' : '#dfe6ea'); scene.overrideMaterial = black ? new T.MeshBasicMaterial({ color: '#000' }) : null; const c = shoot(rig, { w: 440, h: 440, floor: false, ...s.o, pose: s.o.pose ? POSES[s.o.pose] : undefined }); scene.remove(rig.root); scene.overrideMaterial = null; return c.toDataURL('image/png'); });`); six.forEach((s, i) => { out[s.i] = urls[i]; }); } } } finally { await b.close(); } return out; }));
  const b = await open({ url: EMPTY, width: 800, height: 600 }); try { for (const set of Object.keys(sets)) { const cells = shots.map((s, i) => ({ s, i })).filter(c => c.s.set === set), url = await b.run(`const cells = ${JSON.stringify(cells.map(({ s, i }) => ({ label: s.label, pair: [done[0][i], done[1][i]] })))}, c = document.createElement('canvas'), x = c.getContext('2d'), W = 440; c.width = 90 + cells.length * W; c.height = 34 + 2 * W; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#222'; x.font = '20px sans-serif'; ['Before', 'After'].forEach((t, r) => x.fillText(t, 10, 34 + r * W + W / 2)); for (const [n, cell] of cells.entries()) { x.fillText(cell.label, 100 + n * W, 24); for (const [r, u] of cell.pair.entries()) { const i = new Image(); i.src = u; await i.decode(); x.drawImage(i, 90 + n * W, 34 + r * W, W, W); } } return c.toDataURL('image/png');`); writeFileSync(join(folder, set + '.png'), Buffer.from(url.split(',')[1], 'base64')); } } finally { await b.close(); }
  console.log('wrote', Object.keys(sets).length, 'pictures');
}

const args = process.argv.slice(2), j = args.indexOf('--json'), file = j < 0 ? null : args.splice(j, 2)[1], [mode, folder] = args;
try {
  if (mode === 'pair') { const [, k, a, b, dir] = args, ins = loadInspector(dir); console.log(JSON.stringify(deepest(ins, k, a, b, moments(ins, k)))); }
  else if (mode === 'evidence' || mode === 'pictures') { if (!folder) throw Error(`${mode} needs a folder`); mkdirSync(folder, { recursive: true }); await (mode === 'evidence' ? evidence : pictures)(folder); }
  else {
    const asked = args.length ? args : Object.keys(PARTS), results = [], extra = {}, seconds = {}; for (const a of asked) if (!PARTS[a]) throw Error(`Unknown part ${a}. Choose from: ${Object.keys(PARTS).join(', ')}`);
    if (asked.length === 1) { const [a] = asked, from = Date.now(), ok = (name, pass, note = '') => results.push({ part: a, name, pass: !!pass, note }); try { const r = await PARTS[a](ok); if (r) extra[a] = r; } catch (e) { ok('runs to the end', false, e.stack); } seconds[a] = (Date.now() - from) / 1000; }
    else { const queue = asked.toSorted((a, b) => (b === 'gr1') - (a === 'gr1')), got = {}; await Promise.all([1, 2].map(async () => { while (queue.length) { const a = queue.shift(), out = join(dirname(old()), `part-${a}.json`); await new Promise(r => execFile(process.execPath, [import.meta.filename, a, '--json', out], { maxBuffer: 1e8 }, r)); try { got[a] = JSON.parse(readFileSync(out)); } catch (e) { got[a] = { checks: [{ part: a, name: 'runs to the end', pass: false, note: e.message }] }; } } })); for (const a of asked) { results.push(...got[a].checks); Object.assign(seconds, got[a].seconds); if (got[a][a]) extra[a] = got[a][a]; } }
    for (const r of results) console.log(r.pass ? 'pass' : 'FAIL', `[${r.part}]`, r.name, r.note ? `(${r.note})` : ''); const failed = results.filter(r => !r.pass).length; console.log(`${results.length - failed} passed, ${failed} failed`);
    if (file) writeFileSync(file, JSON.stringify({ baseline: BASELINE, passed: results.length - failed, failed, seconds, checks: results, ...extra }, null, 1) + '\n'); process.exitCode = failed ? 1 : 0;
  }
} finally { if (before) rmSync(dirname(before), { recursive: true, force: true }); }
