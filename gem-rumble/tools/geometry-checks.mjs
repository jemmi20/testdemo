// The permanent checks: the geometry inspector measures correctly, and the game matches its accepted artwork.
//   node gem-rumble/tools/geometry-checks.mjs                    every check
//   node gem-rumble/tools/geometry-checks.mjs known sheet        only these parts
//   node gem-rumble/tools/geometry-checks.mjs evidence FOLDER    write the inspection JSON files
//   node gem-rumble/tools/geometry-checks.mjs pictures FOLDER    save the before and after sheets
//   add --json FILE to save the results
//   add --baseline COMMIT to compare with another version
// "Before" is commit BASELINE, read from git into a temporary folder. Needs git and Chrome.
// After an accepted artwork change: commit it, move BASELINE to that commit and empty CHANGED.
// The results from GR-1, against the artwork of that time, stay in review/GR-1.
import { execFileSync, execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createInspector, boundsOf, crossings, inside, moved, rayHits, slice, topology } from './inspector.mjs';
import { cut, sweepAll } from './pose-clearance.mjs';
import { GAME, EMPTY, loadArt, loadInspector, motionSource, visit, parse } from './inspect-geometry.mjs';
import { open } from '../../medieval-village/tools/browser.mjs';

const argv = process.argv.slice(2), other = argv.indexOf('--baseline'), BASELINE = other < 0 ? 'ec57f1c' : argv.splice(other, 2)[1], KINDS = ['crumb', 'morel'], TIERS = [0, 1, 2, 3], CLI = join(GAME, 'tools/inspect-geometry.mjs');
const FIELDS = ['head', 'torso', 'armL', 'armR', 'legL', 'legR', 'armour'], near = (a, b, e = 1e-5) => Math.abs(a - b) <= e, all = (a, b, e) => a.length === b.length && a.every((v, i) => near(v, b[i], e));
const hash = (...arrays) => { const h = createHash('sha256'); for (const a of arrays) h.update(typeof a === 'string' ? a : Buffer.from(a.buffer, a.byteOffset, a.byteLength)); return h.digest('hex'); };
const RANDOM = '(seed => { let s = seed; const f = () => { f.used++; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.used = 0; return f; })', seeded = (0, eval)(RANDOM);
const withRandom = (seed, work) => { const real = Math.random, mine = Math.random = seeded(seed); try { return [work(), mine.used]; } finally { Math.random = real; } };
let before; const baselineGame = () => {
  if (before) return before; const root = mkdtempSync(join(tmpdir(), 'gem-before-')), git = (...a) => execFileSync('git', ['-C', resolve(GAME, '..'), ...a], { maxBuffer: 1e8 });
  for (const f of git('ls-tree', '-r', '--name-only', BASELINE, 'gem-rumble').toString().trim().split('\n')) { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), git('show', `${BASELINE}:${f}`)); }
  return before = join(root, 'gem-rumble');
};

// Pieces that differ from BASELINE on purpose, and on which tiers. Every other piece must be bit-identical, and these must differ.
// A piece that was added or removed counts as changed. For example 'head.nose': [0, 1]
const BOTH = ['right', 'left'], CHANGED = { crumb: {}, morel: {} }; // filled in below the IDs
// Lines of sheet.html that were changed on purpose: how each one started. Every other line must still be there.
const PAGE = ["  crumb: { name: 'Crumb', line: 'Baker.", "    normal: [['#fffaf0', 'Hat'], ['#8a4a22'", "    power: [['#ffcf40', 'Gold armour'", "  const extra = [];", "  extra.forEach(o => scene.remove(o));", "    for (const [n, yaw] of VIEWS) row.append("]; // GR-3: colours and text for the new Crumb, who holds his rolling pin on the turnaround

// ---------- frozen IDs: changing one breaks saved queries, so it must be deliberate ----------
const EYES = ['right', 'left'].flatMap(s => ['white', 'iris', 'highlight'].map(p => `head.eye.${s}.${p}`)), limbs = (n, ...p) => ['left', 'right'].flatMap(s => p.map(x => `${n}.${s}.${x}`));
const IDS = {
  crumb: ['head.skin', 'head.nose', 'head.hair', ...BOTH.flatMap(s => ['ear.S', 'eye.S.iris', 'eyebrow.S', 'mustache.S'].map(n => 'head.' + n.replace('S', s))), 'head.hat.band', 'head.hat.crown', 'torso.shirt', 'torso.neck', 'torso.collar.opening', ...['panel', 'pocket', 'waist', 'bow.knot'].map(n => 'torso.apron.' + n), ...BOTH.flatMap(s => ['strap.S', 'bow.S.loop', 'bow.S.tail'].map(n => 'torso.apron.' + n.replace('S', s))), ...limbs('arm', 'sleeve', 'mitt.palm', 'mitt.thumb'), ...limbs('leg', 'trouser', 'shoe'), ...BOTH.flatMap(s => ['pauldron.S.plate', 'pauldron.S.rim', 'flame.S.stem', 'flame.S.outer', 'flame.S.inner'].map(n => 'armour.' + n.replace('S', s))), 'armour.chestplate.plate', 'armour.chestplate.loaf', ...['right', 'middle', 'left'].map(s => 'armour.chestplate.score.' + s)],
  morel: ['head.skin', ...EYES, 'head.mouth', 'head.nose', 'head.cap.gills', 'head.cap.dome', ...['front.left', 'front.right', 'top', 'back.left', 'back.right'].map(s => 'head.cap.spot.' + s), 'torso.tunic', 'torso.belt', 'torso.collar', ...limbs('arm', 'sleeve', 'hand'), ...limbs('leg', 'trouser', 'boot'), 'armour.spike.right', 'armour.spike.left', 'armour.crystal', ...BOTH.flatMap(s => [`armour.wing.${s}.root`, ...['upper', 'middle', 'lower'].flatMap(b => ['blade', 'stem', 'core'].map(n => `armour.wing.${s}.${b}.${n}`))])],
};
// GR-3: Crumb was redrawn from a reference picture. Everything but his armour is new, and these old pieces are gone.
for (const id of IDS.crumb) if (!id.startsWith('armour')) CHANGED.crumb[id] = TIERS;
Object.assign(CHANGED.crumb, Object.fromEntries(['head.eye.right.white', 'head.eye.left.white', 'head.mouth', 'head.hat.crown.main', 'head.hat.crown.puff.left', 'head.hat.crown.puff.right', 'torso.apron.bib', 'torso.neckerchief', 'arm.left.mitt', 'arm.right.mitt'].map(id => [id, TIERS])), { 'head.eye.right.highlight': [1, 2, 3], 'head.eye.left.highlight': [1, 2, 3] });
const redrawn = k => Object.keys(CHANGED[k]).length > 0;
const onTier = (id, d) => id.endsWith('highlight') || id.includes('.score.') ? d > 0 : id.includes('flame') && id.endsWith('stem') ? d === 0 : true; // a few pieces exist only on some tiers
const GROUPS = { crumb: { 'pauldron.left': 2, 'pauldron.right': 2, 'flame.left': 2, 'flame.right': 2, chestplate: 5 }, morel: { 'wing.left': 10, 'wing.right': 10 } }; // names that were single pieces in GR-1

// A made-up fighter with shapes whose answers are known, sent through the game's own merge() and joints.
function fixture(ins) {
  const { Art, THREE } = ins, { box, cyl, ball, turned, hi } = Art.kit, id = (name, p) => Object.assign(p, { id: name }), c = '#808080';
  const head = () => [id('cube', box(c, 0, 0, 0, 1, 1, 1)), id('far', box(c, 3, 0, 0, 1, 1, 1)), id('corner', box(c, 0.75, 0.5, 0.25, 1, 1, 1)), id('small', box(c, 0, 0, 0, 0.2, 0.2, 0.2)), id('stacked', box(c, 0, 2, 0, 1, 1, 1)),
    id('rod.a', box(c, 0, 0, 8, 4, 0.1, 0.1, [0, 0, Math.PI / 4])), id('rod.b', box(c, Math.SQRT1_2, -Math.SQRT1_2, 8, 4, 0.1, 0.1, [0, 0, Math.PI / 4])),
    id('ear.left', box(c, 1, 0, -5, 0.4, 0.6, 0.2, [0.1, 0.2, 0.3])), id('ear.right', box(c, -1, 0, -5, 0.4, 0.6, 0.2, [0.1, -0.2, -0.3])), id('lop.left', box(c, 1, 0, -7, 0.4, 0.4, 0.4)), id('lop.right', box(c, -1.1, 0, -7, 0.4, 0.4, 0.4)),
    id('ball', ball(c, 0, 0, -10, 1, 1, 1, 2)), id('drum', cyl(c, 0, 0, -13, 0.5, 0.5, 1, 12)), id('bowl', hi(turned(c, 0, 0, -16, [[0.5, 0], [0.7, 0.3], [0.7, 0.6], [0.5, 1]])))];
  const one = () => [id('dot', box(c, 0, 0, 0, 0.1, 0.1, 0.1))], pieces = Art.inspect.pieces;
  return createInspector({ THREE, motion: new Function(motionSource())(), Art: { inspect: { kinds: ['fixture'], pieces, parts: (_, piece) => piece === 'head' ? head() : one(), build: Art.inspect.build }, fighter: (_, shapes) => Art.fighter('crumb', shapes) } });
}
const everyQuery = (ins, detail) => KINDS.flatMap(k => [false, true].flatMap(powered => { const o = { detail, powered }, wide = { ...o, full: true, samples: 6 }; return [ins.inspectFighter(k, wide), ins.inspectPart(k, 'head', o), ins.inspectPrimitive(k, 'head', 'eye.left', wide), ins.inspectPose(k, 'punch', wide), ins.inspectRelationship(k, 'torso', 'head.skin', o), ins.inspectSymmetry(k, 'eye.left', 'eye.right', o), ins.inspectRay(k, [0.1, 1.3, 3], [0, 0, -1], o), ins.inspectSection(k, 'y', 1.3, o)]; }).concat(ins.compareDetail(k)));

const NODE = {
  ids(ok) {
    const ins = loadInspector();
    for (const k of KINDS) {
      const seen = TIERS.map(d => ins.rig(k, { detail: d }).items.map(i => i.path));
      ok(`${k}: IDs match the frozen list on every tier`, seen.every((l, d) => [...l].sort().join() === IDS[k].filter(i => onTier(i, d)).sort().join()), `${seen[0].length} on tier 0, ${seen[3].length} on 1 to 3`);
      ok(`${k}: names from GR-1 that became groups still answer, and measure all their pieces`, Object.entries(GROUPS[k]).every(([g, n]) => { const q = ins.inspectPrimitive(k, 'armour', g, { powered: true }), l = ins.rig(k, { powered: true }).items.filter(i => i.id.startsWith(g + '.')), b = l.map(i => ins.inspectPrimitive(k, 'armour', i.id, { powered: true }).bounds.world); return q.query === 'group' && q.members.length === n && l.length === n && [0, 1, 2].every(a => near(q.bounds.world.min[a], Math.min(...b.map(x => x.min[a]))) && near(q.bounds.world.max[a], Math.max(...b.map(x => x.max[a])))); }));
      ok(`${k}: no ID repeats within a tier`, seen.every(l => new Set(l).size === l.length));
    }
    const pad = d => ins.inspectPrimitive('crumb', 'armour', 'pauldron.left.plate', { detail: d }), dome = d => ins.inspectPrimitive('morel', 'head', 'cap.dome', { detail: d });
    ok('replaced shapes keep their ID across tiers', [pad, dome].every(f => f(0).type === 'sphere' && f(3).type === 'lathe'), 'shoulder plate and cap dome, sphere to lathe');
    ok('groups gather their primitives', ins.inspectPrimitive('crumb', 'head', 'hat').members.length === 2 && ins.inspectPrimitive('morel', 'head', 'eye.left', { detail: 0 }).members.length === 2 && ins.inspectPrimitive('crumb', 'torso', 'apron').members.length === 10);
    const fails = f => { try { f(); return ''; } catch (e) { return e.message; } };
    ok('unclear and unknown names are refused with help', /arm\.left\.sleeve/.test(fails(() => ins.inspectRelationship('crumb', 'sleeve', 'head'))) && /Known/.test(fails(() => ins.inspectRelationship('crumb', 'tail', 'head'))) && /does at 1, 2, 3/.test(fails(() => ins.inspectPrimitive('morel', 'head', 'eye.left.highlight', { detail: 0 }))));
    ok('bad input is refused', [() => parse(['--fighter', 'crumb', '--detail', 'x']), () => parse(['--fighter', 'crumb', '--ray', '0,0', '0,0,x']), () => parse(['--bogus']), () => ins.inspectFighter('crumb', { detail: 4 }), () => ins.inspectRay('crumb', [0, 0, 0], [0, 0, 0]), () => ins.inspectPose('crumb', 'punch', { time: 5 }), () => ins.inspectFighter('crumb', { full: true, samples: 9999 }), () => ins.inspectSection('crumb', 'w', 1)].every(f => fails(f)));
  },
  shared(ok) {
    const ins = loadInspector(), { Art } = ins;
    for (const k of KINDS) {
      const r = Art.fighter(k); ok(`${k}: the game still shares one arm and one leg mesh`, r.armL.geometry === r.armR.geometry && r.legL.geometry === r.legR.geometry);
      const hand = k === 'crumb' ? 'mitt.palm' : 'hand', [l, x] = ['arm.left', 'arm.right'].map(p => ins.inspectPrimitive(k, p, hand));
      ok(`${k}: left and right are separate instances of one geometry`, l.id !== x.id && l.sharedGeometry === x.sharedGeometry && l.geometry.firstVertex === x.geometry.firstVertex && all(l.bounds.local.min, x.bounds.local.min, 0) && near(l.bounds.world.center[0] - x.bounds.world.center[0], 0.66) && l.instances.join() === x.instances.join() && l.instances.length === 2, `x ${l.bounds.world.center[0]} and ${x.bounds.world.center[0]}`);
      const f = ins.inspectFighter(k); ok(`${k}: shared meshes are stored once and drawn twice`, f.drawn.triangles + f.parts.find(p => p.part === 'armour').triangles - f.stored.triangles === f.parts.filter(p => p.part.endsWith('.left')).reduce((n, p) => n + p.triangles, 0));
    }
  },
  measure(ok) { // against fresh production meshes and Three.js's own matrices, boxes and ray caster
    const ins = loadInspector(), { Art, THREE: T } = ins;
    for (const k of KINDS) for (const powered of [false, true]) {
      let same = true, bounds = true, transforms = true, counts = true, worst = 0;
      for (const detail of TIERS) {
        const real = Art.fighter(k), scene = new T.Group(); scene.add(real.root); Art.setDetail(detail, scene); Art.refresh(scene);
        const rig = ins.rig(k, { detail, powered }), f = ins.inspectFighter(k, { detail, powered, full: true }); if (powered) real.root.scale.setScalar(1.22); real.root.updateMatrixWorld(true);
        f.parts.forEach(p => {
          const m = real[FIELDS[['head', 'torso', 'arm.left', 'arm.right', 'leg.left', 'leg.right', 'armour'].indexOf(p.part)]], a = m.geometry.attributes.position, items = rig.items.filter(i => i.joint === p.part);
          same &&= Buffer.concat(items.map(i => Buffer.from(Float32Array.from(i.local).buffer))).equals(Buffer.from(a.array.buffer)); counts &&= p.vertices === a.count && p.triangles === a.count / 3;
          transforms &&= all(p.joint.matrixWorld, m.matrixWorld.toArray(), 1e-6);
          p.primitives.forEach((q, j) => {
            const start = items[j].range.start, L = new T.Box3(), W = new T.Box3(), v = new T.Vector3(); for (let i = start; i < start + items[j].range.count; i++) { v.fromBufferAttribute(a, i); L.expandByPoint(v); W.expandByPoint(v.applyMatrix4(m.matrixWorld)); }
            for (const [b, o] of [[L, q.bounds.local], [W, q.bounds.world]]) { const e = Math.max(...b.min.toArray().map((x, i) => Math.abs(x - o.min[i])), ...b.max.toArray().map((x, i) => Math.abs(x - o.max[i]))); worst = Math.max(worst, e); bounds &&= e < 1e-5; }
          });
        });
      }
      Art.setDetail(0, new T.Group()); const s = `${k}${powered ? ', powered up' : ''}`;
      ok(`${s}: inspected vertices are the game's, bit for bit, on all four tiers`, same); ok(`${s}: vertex and triangle counts match`, counts); ok(`${s}: joint matrices match Three.js`, transforms); ok(`${s}: local and world bounds match a separate count over the vertices`, bounds, `largest difference ${worst.toExponential(1)}`);
      const vis = ins.inspectFighter(k, { powered, detail: 1 }).parts; ok(`${s}: armour ${powered ? 'shows' : 'is hidden'}, everything else shows`, vis.every(p => p.visible === (p.part !== 'armour' || powered)) && vis.find(p => p.part === 'armour').states.join() === 'powered');
    }
    const w = ins.inspectPrimitive('morel', 'armour', 'wing.left.upper.blade'); ok('size is taken along the shape\'s own axes', near(w.size.depth, 0.05, 1e-6) && w.bounds.local.depth > 0.1, `wing blade 0.05 thick; its box is ${w.bounds.local.depth} deep`);
    let bad = 0, hits = 0; const rnd = seeded(7), caster = new T.Raycaster();
    for (const k of KINDS) {
      const rig = ins.rig(k, { detail: 1, pose: 'punch' }), r = rig.nodes; r.material.side = T.DoubleSide;
      for (let n = 0; n < 150; n++) {
        const from = [rnd() * 6 - 3, rnd() * 3, 3], to = [rnd() - 0.5, 0.3 + rnd() * 1.6, rnd() - 0.5], dir = to.map((v, i) => v - from[i]), mine = ins.inspectRay(k, from, dir, { detail: 1, pose: 'punch' });
        caster.set(new T.Vector3(...from), new T.Vector3(...dir).normalize()); const theirs = caster.intersectObjects(FIELDS.slice(0, 6).map(f => r[f]), false).map(h => h.distance), d = mine.hits.map(h => h.distance); hits += d.length;
        if (d.length !== theirs.length || !all(d, theirs, 1e-4)) bad++;
      }
      r.material.side = T.FrontSide;
    }
    ok('300 random rays agree with Three.js\'s own ray caster', bad === 0, `${hits} hits, ${bad} rays differ`);
  },
  known(ok) {
    const ins = loadInspector(), F = fixture(ins), o = { detail: 0 }, rel = (a, b, x = o) => F.inspectRelationship('fixture', a, b, x);
    let r = rel('cube', 'far'); ok('two cubes 2 apart: gap 2', r.verdict === 'apart' && near(r.separation.distance, 2) && r.separation.method.startsWith('sampled') && near(r.relative.centerOfAFromB[0], -3) && near(r.relative.aExtendsBeyondB.right, 3));
    r = rel('cube', 'corner'); ok('overlapping cubes: crossing found in the right place', r.surfaces.cross && r.separation.distance === 0 && all(r.boundingBoxes.overlapByAxis, [0.25, 0.5, 0.75]) && all(r.surfaces.crossingBounds.min, [0.25, 0.9, -0.25]) && all(r.surfaces.crossingBounds.max, [0.5, 1.4, 0.5]));
    r = rel('small', 'cube'); ok('a cube inside a cube: inside, gap 0.4, no crossing', r.verdict === 'a is inside b' && !r.surfaces.cross && near(r.separation.distance, 0.4) && r.containment.aInsideB.fraction === 1 && r.containment.bInsideA.fraction === 0);
    r = rel('rod.a', 'rod.b'); ok('slanted rods: boxes overlap, but no contact is claimed', r.boundingBoxes.overlap && !r.surfaces.cross && r.containment.aInsideB.inside === 0 && near(r.separation.distance, 0.9) && /do not cross/.test(r.verdict) && r.boundingBoxes.method.startsWith('broad phase'), `gap ${r.separation.distance}`);
    const sym = (a, b, x) => F.inspectSymmetry('fixture', a, b, { ...o, ...x });
    r = sym('ear.left', 'ear.right'); ok('mirrored, rotated boxes are symmetrical', r.symmetric && r.surfaceError.largest < 1e-6); r = sym('lop.left', 'lop.right'); ok('a 0.1 offset is measured and fails', !r.symmetric && near(r.centerError[0], -0.1) && near(r.surfaceError.largest, 0.1)); ok('the mirror plane can be moved', sym('lop.left', 'lop.right', { at: -0.05 }).symmetric);
    const twist = sym('ear.left', 'ear.right', { axis: 'z', at: -5 }); ok('the wrong mirror axis fails', !twist.symmetric);
    const ray = F.inspectRay('fixture', [-5, 0.9, 0], [2, 0, 0], o), d = ray.hits.filter(h => !h.id.includes('corner')).map(h => [h.id.slice(5), h.distance, h.facing]);
    ok('a ray meets nested cubes in order, at the right distances', JSON.stringify(d.map(h => [h[0], h[2]])) === JSON.stringify([['cube', 'front'], ['small', 'front'], ['small', 'back'], ['cube', 'back'], ['far', 'front'], ['far', 'back']]) && all(d.map(h => h[1]), [4.5, 4.9, 5.1, 5.5, 7.5, 8.5]) && all(ray.hits[0].normal, [-1, 0, 0])); ok('a ray that misses says so', F.inspectRay('fixture', [0, 9, 0], [0, 1, 0], o).count === 0);
    const cut = (target, axis, at, detail = 0) => F.inspectSection('fixture', axis, at, { target, detail }).primitives.flatMap(p => p.contours);
    let c = cut('cube', 'y', 1); ok('section of a cube: one square, area 1', c.length === 1 && c[0].closed && near(c[0].area, 1) && near(c[0].length, 4)); c = cut('rod.a', 'x', 0); ok('section of a rod at 45 degrees: 0.1 by 0.1414', c.length === 1 && near(c[0].area, 0.01 * Math.SQRT2));
    c = cut('drum', 'y', 1.01); ok('section of a 12-sided drum: the polygon\'s exact area', c.length === 1 && c[0].closed && near(c[0].area, 12 / 2 * Math.sin(Math.PI / 6) / 4), `${c[0].area}`);
    c = cut('ball', 'y', 0.9, 3); ok('section of a ball: just under a circle', c.length === 1 && c[0].area < Math.PI && c[0].area > Math.PI * 0.99, `${c[0].area} of ${Math.PI.toFixed(4)}`); c = cut('ball', 'y', 1.5, 3); ok('off-centre section of a ball: smaller circle', near(c[0].area, Math.PI * 0.64, 0.03), `${c[0].area} of ${(Math.PI * 0.64).toFixed(4)}`);
    c = cut('bowl', 'x', 0, 3); ok('section of an open bowl: two open lines, no area', c.length === 2 && c.every(x => !x.closed && x.area === null)); ok('a plane beyond the shape gives nothing', cut('cube', 'y', 5).length === 0);
    const { THREE: T } = ins, flat = g => Float64Array.from(g.toNonIndexed().attributes.position.array), ball = flat(new T.IcosahedronGeometry(1, 3).index ? new T.IcosahedronGeometry(1, 3) : Object.assign(new T.IcosahedronGeometry(1, 3), { toNonIndexed() { return this; } })), cube = flat(new T.BoxGeometry(2, 2, 2));
    ok('inside and outside of a ball', inside([0, 0, 0], ball) && inside([0.9, 0.1, 0.1], ball) && !inside([1.1, 0, 0], ball)); ok('closed and open shapes are told apart', topology(cube).closed && !topology(cube.slice(9)).closed && topology(ball).closed); ok('a ray through an edge or corner counts once', rayHits(cube, [0, 0, 5], [0, 0, -1]).length === 2 && rayHits(cube, [0.5, 0.5, 5], [0, 0, -1]).length === 2); ok('a ball poking through a cube crosses it', crossings(ball.map(v => v * 1.2), cube).pairs > 0 && crossings(ball.map(v => v * 0.9), cube).pairs === 0);
    const s = slice(ball, 'z', 0.2)[0], rr = s.points.map(p => Math.hypot(...p)); ok('outline points lie on the surface', Math.max(...rr) <= 1 + 1e-6 && Math.min(...rr) > 0.97);
    const smp = F.inspectPrimitive('fixture', 'head', 'cube', { ...o, samples: 60 }).samples.points; ok('surface samples lie on the surface, spread over all faces', smp.every(p => near(Math.max(...p.local.map(Math.abs)), 0.5)) && new Set(smp.map(p => p.normal.map(Math.round).join())).size === 6);
    const page = [0, 20].map(offset => F.inspectPrimitive('fixture', 'head', 'cube', { ...o, vertices: { offset, limit: 20 } }).vertices); ok('vertices come in pages, never all by default', page[0].points.length === 20 && page[0].next === 20 && page[1].points.length === 16 && page[1].next === null && !F.inspectPrimitive('fixture', 'head', 'cube', o).vertices);
  },
  repeat(ok) {
    const a = loadInspector(), b = loadInspector(), run = i => TIERS.map(d => hash(JSON.stringify(everyQuery(i, d)))), first = run(a);
    ok('asking twice gives identical answers', first.join() === run(a).join()); ok('a fresh inspector asked in reverse order agrees', TIERS.toReversed().map(d => hash(JSON.stringify(everyQuery(b, d)))).reverse().join() === first.join());
    const whole = a.inspectPose('crumb', 'punch'); ok('every reported time can be asked for again and gives that frame', whole.frames.length === 17 && whole.frames.every(f => { const p = a.inspectPose('crumb', 'punch', { time: f.time }); return p.time === f.time && all(p.bounds.max, f.max, 0) && all(p.bounds.min, f.min, 0); }));
    const cli = execFileSync(process.execPath, [CLI, '--fighter', 'morel', '--full', '--powered', '--samples', '5', '--compact'], { maxBuffer: 1e8 }).toString().trim(); ok('a separate process agrees, colours included', cli === JSON.stringify(a.inspectFighter('morel', { full: true, powered: true, samples: 5 })));
  },
  attached(ok) { // no piece of a fighter may float. One already did before the inspector existed: on tiers 1 to 3 Morel's cap shell, with its spots, hangs just clear of the gills
    const ins = loadInspector(), rel = (k, a, b, detail) => ins.inspectRelationship(k, a, b, { detail, powered: true });
    for (const k of KINDS) {
      const loose = [], KNOWN = k === 'morel' ? [1, 2, 3].flatMap(d => ['dome', 'spot.front.left', 'spot.front.right', 'spot.top', 'spot.back.left', 'spot.back.right'].map(n => `head.cap.${n} on tier ${d}`)) : []; for (const detail of TIERS) { const l = ins.rig(k, { detail, powered: true }).items.map(i => { const P = moved(i.local, i.node.matrixWorld.elements); return { id: i.path, P, box: boundsOf(P) }; }), rest = new Set(l.slice(1)), queue = [l[0]]; while (queue.length) { const a = queue.pop(); for (const b of rest) if (cut(a.P, a.box, b.P, b.box)) { rest.delete(b); queue.push(b); } } loose.push(...[...rest].map(p => `${p.id} on tier ${detail}`)); }
      ok(`${k}: every piece is joined to the rest of the fighter on every tier${KNOWN.length ? ', but for the cap shell already known' : ''}`, loose.sort().join() === KNOWN.sort().join(), loose.filter(l => !KNOWN.includes(l)).join(', '));
      for (const id of k === 'crumb' ? ['nose', ...BOTH.flatMap(s => ['eye.S.iris', 'eyebrow.S', 'mustache.S', 'ear.S'].map(n => n.replace('S', s)))] : ['nose', 'mouth', 'eye.left.white', 'eye.right.white']) { const l = TIERS.map(d => rel(k, id, 'head.skin', d)); ok(`${k}: ${id} is set into the face, at most half buried, on every tier`, l.every(r => r.surfaces.cross && r.containment.aInsideB.deepest > 0.004 && r.containment.aInsideB.fraction <= 0.5), l.map(r => `${r.containment.aInsideB.deepest} deep`).join(', ')); }
    }
  },
  loft(ok) { // the shape function on its own, with shapes whose answers are known
    const { THREE: T } = loadArt(), { Art } = loadInspector(), { loft } = Art.kit, P = g => Float64Array.from(g.attributes.position.array), at = (p, t) => P(t ? p.fine(t) : p.g), volume = Q => { let v = 0; for (let i = 0; i < Q.length; i += 9) v += (Q[i] * (Q[i + 4] * Q[i + 8] - Q[i + 5] * Q[i + 7]) - Q[i + 1] * (Q[i + 3] * Q[i + 8] - Q[i + 5] * Q[i + 6]) + Q[i + 2] * (Q[i + 3] * Q[i + 7] - Q[i + 4] * Q[i + 6])) / 6; return v; };
    const has = (Q, p) => { for (let i = 0; i < Q.length; i += 3) if (Math.hypot(Q[i] - p[0], Q[i + 1] - p[1], Q[i + 2] - p[2]) < 1e-5) return true; return false; }, ring = (r, y, n = 12) => Array.from({ length: n }, (_, i) => [Math.sin(i / n * 2 * Math.PI) * r, y, Math.cos(i / n * 2 * Math.PI) * r]);
    const cube = [[[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]], ball = [-90, -60, -30, 0, 30, 60, 90].map(a => Math.abs(a) === 90 ? [[0, Math.sign(a), 0]] : ring(Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)));
    ok('a cube stays a cube on every tier: corners are kept sharp', TIERS.every(t => near(volume(at(loft('#fff', cube), t)), 8, 1e-6) && topology(at(loft('#fff', cube), t)).closed));
    const v = TIERS.map(t => volume(at(loft('#fff', ball), t))); ok('a faceted ball gets rounder on each tier, towards the true volume', v.every((x, i) => x < 4 / 3 * Math.PI && (!i || x > v[i - 1])) && v[3] > 4.1, `${v.map(x => x.toFixed(3)).join(', ')} of 4.189`);
    ok('every tier passes through every authored point', TIERS.every(t => { const Q = at(loft('#fff', ball), t); return ball.flat().every(p => has(Q, p)); })); ok('surfaces are closed, with no empty triangles', TIERS.every(t => { const s = topology(at(loft('#fff', ball), t)); return s.closed && !s.degenerate; }));
    ok('faces point outwards whichever way the outlines are listed', TIERS.every(t => [ball, ball.toReversed(), ball.map(r => r.toReversed())].every(b => volume(at(loft('#fff', b), t)) > 3)));
    ok('a mirrored outline gives the mirrored shape', TIERS.every(t => { const lump = ball.map((r, i) => r.map(p => [p[0] + 0.1 * i, p[1], p[2] * 1.3])), A = topology(at(loft('#fff', lump), t)).points, B = at(loft('#fff', lump.map(r => r.map(p => [-p[0], p[1], p[2]]))), t); return A.every(p => has(B, [-p[0], p[1], p[2]])); }));
    ok('the same outlines give the same mesh, and "finest" limits the steps', hash(at(loft('#fff', ball), 3)) === hash(at(loft('#fff', ball), 3)) && at(loft('#fff', ball, 2), 3).length === at(loft('#fff', ball), 1).length); const n = loft('#fff', ball).fine(3), N = n.attributes.normal, Q = P(n); let worst = 1; for (let i = 0; i < N.count; i++) worst = Math.min(worst, N.getX(i) * Q[i * 3] + N.getY(i) * Q[i * 3 + 1] + N.getZ(i) * Q[i * 3 + 2]); ok('smooth normals follow a ball', worst > 0.985, `worst ${worst.toFixed(4)}`);
  },
  crumb(ok) { // the design from the reference picture
    const ins = loadInspector(), k = 'crumb', rel = (a, b, detail, o) => ins.inspectRelationship(k, a, b, { detail, ...o }), JOINED = [['hair', 'head.skin'], ['hat.band', 'head.skin'], ['hat.band', 'hair'], ['hat.crown', 'hat.band'], ['mustache.left', 'mustache.right'], ['apron.panel', 'shirt'], ['apron.waist', 'shirt'], ['apron.waist', 'apron.panel'], ['apron.bow.knot', 'apron.waist'], ...BOTH.flatMap(s => [[`apron.strap.${s}`, 'shirt'], [`apron.strap.${s}`, 'apron.panel'], [`apron.bow.${s}.loop`, 'apron.bow.knot'], [`apron.bow.${s}.tail`, 'apron.bow.knot'], [`arm.${s}.sleeve`, 'shirt'], [`arm.${s}.mitt.palm`, `arm.${s}.sleeve`], [`leg.${s}.shoe`, `leg.${s}.trouser`], [`leg.${s}.trouser`, 'shirt']])];
    const loose = JOINED.flatMap(([a, b]) => TIERS.filter(d => !rel(a, b, d).surfaces.cross).map(d => `${a} and ${b} on tier ${d}`)); ok('hair, hat, apron, straps, bow, sleeves and shoes are each joined to what they belong to, on every tier', !loose.length, loose.join(', ') || `${JOINED.length} joints`);
    for (const g of ['mustache', 'eye', 'eyebrow', 'ear', 'apron.strap', 'apron.bow']) ok(`the ${g} is symmetrical on every tier`, TIERS.every(detail => ins.inspectSymmetry(k, g + '.left', g + '.right', { detail }).symmetric));
    const box = d => { const b = ins.inspectFighter(k, { detail: d }).bounds; return [...b.min, ...b.max]; }, first = box(0), drift = Math.max(...[1, 2, 3].map(d => Math.max(...box(d).map((v, i) => Math.abs(v - first[i]))))); ok('every tier has the same proportions: the outer bounds move by less than 0.03', drift < 0.03, drift.toFixed(3));
    const sizes = TIERS.map(d => ins.inspectFighter(k, { detail: d }).drawn.triangles); ok('each tier is more detailed than the last', sizes.every((n, i) => !i || n > sizes[i - 1] * 1.4), sizes.join(', '));
    const flat = TIERS.flatMap(d => ins.rig(k, { detail: d }).items.filter(i => i.joint !== 'armour').filter(i => { const t = topology(i.local); return !t.closed || t.degenerate || !i.local.every(Number.isFinite); }).map(i => `${i.path} on tier ${d}`)); ok('every piece is a closed mesh with no empty triangles, on every tier', !flat.length, flat.join(', '));
    const held = BOTH.flatMap(s => TIERS.flatMap(d => ins.poses.filter(p => p !== 'bind').flatMap(pose => [0, 0.1, 0.2].filter(time => !rel(`arm.${s}.sleeve`, 'shirt', d, { pose, time }).surfaces.cross).map(time => `${s} ${pose} ${time} tier ${d}`)))); ok('the sleeves stay joined to the shoulders in every pose', !held.length, held.slice(0, 5).join(', '));
    ok('only his head, body, arms and legs show until he powers up', ins.inspectFighter(k).parts.find(p => p.part === 'armour').visible === false && ins.inspectFighter(k, { powered: true }).parts.find(p => p.part === 'armour').visible === true); const game = readFileSync(join(GAME, 'game.js'), 'utf8'); ok('the game never uses the rolling pin', !/['"`]pin['"`]/.test(game) && /'pin'/.test(readFileSync(join(GAME, 'sheet.html'), 'utf8')));
  },
  async poses(ok) { // at every generated frame, not between them
    // Everything that cuts anything else, as union over tiers and forms. '*' is every pose. A new pair or pose fails, and so does one that goes away.
    const ALL = ins => ins.poses, ins = loadInspector(), arms = { head: { crumb: ['finisher,special,carry', 'special,carry'], morel: ['finisher,special,carry', 'special,carry'] }, legs: { crumb: ['run,punch,finisher,kick', 'run,punch-2,finisher,kick'], morel: ['bind', 'bind'] } };
    const KNOWN = k => ({ 'head and torso': '*', 'torso and leg.left': '*', 'torso and leg.right': '*', ...Object.fromEntries(['left', 'right'].flatMap((s, i) => [[`torso and arm.${s}`, '*'], [`head and arm.${s}`, arms.head[k][i]], [`arm.${s} and leg.${s}`, arms.legs[k][i]], ...k === 'crumb' ? [[`torso and armour.pauldron.${s}`, '*'], [`arm.${s} and armour.pauldron.${s}`, '*'], [`torso and armour.flame.${s}`, '*']] : [[`torso and armour.spike.${s}`, '*'], [`arm.${s} and armour.spike.${s}`, '*'], [`head and armour.spike.${s}`, '*'], [`torso and armour.wing.${s}`, '*']]])), ...k === 'crumb' ? { 'leg.left and leg.right': '*', 'torso and armour.chestplate': '*', 'head and armour.chestplate': 'down', 'leg.left and armour.chestplate': 'kick', 'armour.flame.right and armour.flame.left': '*' } : { 'torso and armour.crystal': '*', 'head and armour.crystal': '*', 'leg.left and armour.crystal': 'kick' } });
    const all = await sweepAll(); let samples = 0; for (const k of KINDS) {
      const seen = {}, forms = TIERS.flatMap(d => ['normal', 'powered'].map(f => all[k][d][f])); for (const f of forms) { samples += f.samples; for (const [p, v] of Object.entries(f.crossings)) for (const pose in v) (seen[p] ||= new Set()).add(pose); }
      const want = Object.fromEntries(Object.entries(KNOWN(k)).map(([p, v]) => [p, v === '*' ? ALL(ins) : v.split(',')])), wrong = [...new Set([...Object.keys(seen), ...Object.keys(want)])].flatMap(p => { const a = [...seen[p] || []], b = want[p] || [], extra = a.filter(x => !b.includes(x)), gone = b.filter(x => !a.includes(x)); return [...extra.length ? [`new: ${p} in ${extra}`] : [], ...gone.length ? [`gone: ${p} in ${gone}`] : []]; });
      ok(`${k}: at every generated frame, the only pieces that cut each other are the known ones`, !wrong.length, wrong.join('; ') || `${Object.keys(want).length} known pairs`);
      ok(`${k}: every frame of every pose was tested, on all tiers, normal and powered up`, forms.every(f => ALL(ins).every(p => f.poses[p] === (p === 'bind' ? 1 : ins.inspectPose(k, p, { detail: 0 }).frames.length))), `${forms[0].samples} poses each`);
    } ok('nothing was skipped', samples === 5392, `${samples} posed fighters`);
  },
  untouched(ok) {
    const ins = loadInspector(), { Art, THREE: T } = ins, scene = new T.Group(), rigs = KINDS.map(k => Art.fighter(k)); rigs.forEach(r => scene.add(r.root)); Art.setDetail(3, scene);
    const state = () => hash(...rigs.flatMap(r => FIELDS.flatMap(f => ['position', 'normal', 'color'].map(a => r[f].geometry.attributes[a].array)))) + JSON.stringify(rigs.map(r => [r.root.toJSON().object, FIELDS.map(f => r[f].geometry.uuid)])), was = state(), real = Math.random;
    TIERS.forEach(d => everyQuery(ins, d)); ok('the game\'s live meshes, poses and visibility are unchanged by every query', state() === was); ok('Math.random is put back', Math.random === real);
    const [plain] = withRandom(5, () => [Math.random(), Math.random(), Math.random()]), [mixed, used] = withRandom(5, () => { const l = [Math.random()]; everyQuery(ins, 1); l.push(Math.random()); try { ins.inspectPart('crumb', 'tail'); } catch { /* expected */ } l.push(Math.random()); return l; }); ok('queries take nothing from the game\'s random numbers, even when they fail', plain.join() === mixed.join() && used === 3);
  },
  baseline(ok) { // the edited art.js against the old one, with the same random numbers
    const make = game => { const [{ THREE: T, Art }] = withRandom(9, () => loadArt(game)), out = {}; let draws = 0; for (const warm of [true, false]) // making a shape's template for the first time takes random numbers too, so everything is built once before it is compared
      for (const d of TIERS) for (const name of [...KINDS, 'crate', 'barrel', 'bomb', 'bun', 'gem', 'arena']) { const [h, n] = withRandom(11 + d, () => { const s = new T.Group(); Art.setDetail(d, s); if (KINDS.includes(name)) { const r = Art.fighter(name).root; s.add(r); Art.refresh(s); const l = []; r.traverse(m => l.push([m.type, m.position, m.rotation.toArray(), m.visible, m.castShadow, redrawn(name) ? 0 : m.geometry?.attributes.position.count])); return JSON.stringify(l); } const o = name === 'bun' ? Art.bun() : name === 'gem' ? Art.gem(1) : name === 'arena' ? Art.arena().group : Art.prop(name); s.add(o); Art.refresh(s); const l = []; o.traverse(m => { if (m.geometry) for (const a of Object.values(m.geometry.attributes)) if (a.array) l.push(a.array); l.push(JSON.stringify([m.type, m.position, m.rotation.toArray(), m.visible, m.castShadow])); }); return hash(...l); }); const own = KINDS.includes(name) && redrawn(name); out[`${name} ${d}`] = own ? h : h + n; if (!own && !warm) draws += n; if (warm) out[`${name} ${d}`] = null; } return { out, draws }; };
    const old = make(baselineGame()), now = make(GAME), bad = Object.keys(old.out).filter(k => old.out[k] !== now.out[k]); ok('props, harbour and the fighters\' joints are bit-identical to the baseline on all tiers', bad.length === 0, bad.join() || `${Object.keys(old.out).length} models`);
    const [was, is] = [baselineGame(), GAME].map(loadInspector), bytes = i => hash(...['position', 'normal', 'color'].map(a => i.built.geometry.attributes[a].array.slice(i.range.start * 3, (i.range.start + i.range.count) * 3)));
    for (const k of KINDS) { let same = 0; const wrong = []; for (const d of TIERS) { const [a, b] = [was, is].map(x => new Map(x.rig(k, { detail: d }).items.map(i => [i.path, bytes(i)]))); for (const id of new Set([...a.keys(), ...b.keys()])) { const differs = a.get(id) !== b.get(id), meant = !!CHANGED[k][id]?.includes(d); if (differs !== meant) wrong.push(`${id} on tier ${d} ${differs ? 'changed' : 'did not change'}`); else if (!differs) same++; } } ok(`${k}: every piece is bit-identical to the baseline, but for the listed changes`, !wrong.length, wrong.join('; ') || `${same} identical; listed: ${Object.keys(CHANGED[k]).join(', ') || 'none'}`); }
    ok('the same number of random numbers is used, redrawn fighters left out', old.draws === now.draws, `${now.draws}`);
  },
};

// ---------- in Chrome ----------
const chrome = (width = 1280, height = 720) => open({ url: EMPTY, width, height, flags: ['--use-angle=d3d11'] }), page = (game, file) => pathToFileURL(join(game, file)).href;
// Making a shape's template for the first time takes random numbers, so a new shape would shift every later one. When the page makes its
// renderer, with Art loaded and nothing built yet, every model is built once. The numbers then start again
// and the models are rebuilt, because they remember their last mesh. Both versions get the same.
// Every model starts from its own number, so a redrawn fighter cannot change the shades of what is built after it.
const WARM = `{ const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...a) { if (/webgl/.test(type) && typeof Art !== 'undefined') { HTMLCanvasElement.prototype.getContext = real; for (const again of [false, true]) for (const d of [0, 1, 2, 3]) { let i = 0; Art.setDetail(d, new THREE.Group()); for (const make of [() => Art.fighter('crumb'), () => Art.fighter('morel'), ...['crate', 'barrel', 'bomb'].map(n => () => Art.prop(n)), Art.bun, () => Art.gem(1), ...(again || /sheet/.test(location.pathname) ? [] : [Art.arena])]) { seedRandom(++i); const o = make(), g = new THREE.Group(); g.add(o.root || o.group || o); Art.refresh(g); } } Art.setDetail(0, new THREE.Group()); seedRandom(1); window.warmed = true; if (/sheet/.test(location.pathname)) { const { fighter, prop } = Art; Art.fighter = (k, s) => { seedRandom(k === 'crumb' ? 1 : 2); return fighter(k, s); }; Art.prop = k => { seedRandom(3); return prop(k); }; } } return real.call(this, type, ...a); }; }`;
const fixRandom = b => b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.seedRandom = s => { Math.random = ${RANDOM}(s); }; seedRandom(1); ${WARM}` });
async function sheets(b, game, detail) { await visit(b, page(game, 'sheet.html') + '?detail=' + detail, 'return document.body?.dataset.ready == 1'); const at = await b.run('return ["crumb", "morel"].map(k => { const r = document.getElementById(k).getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, width: r.width, height: r.height, scale: 1 }; })'), out = []; for (const clip of at) out.push(Buffer.from((await b.send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true })).data, 'base64')); return out; }
const still = b => b.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.requestAnimationFrame = () => 0;' }), game = (b, dir) => visit(b, page(dir, 'index.html'), 'return typeof fighters !== "undefined" && fighters.length === 2');
const both = (work, ...size) => Promise.all([baselineGame(), GAME].map(async dir => { const b = await chrome(...size); try { const r = await work(b, dir); if (b.errors.length) throw Error(b.errors[0]); return r; } finally { await b.close(); } }));
const BROWSER = {
  async sheet(ok) { // compares what WebGL drew, not a screenshot: Chrome's page capture itself varies slightly now and then
    const [old, now] = await both(async (b, dir) => { await fixRandom(b); const l = {}; for (const d of TIERS) { await visit(b, page(dir, 'sheet.html') + '?detail=' + d, `return document.body?.dataset.ready == 1 && window.warmed && detail === ${d}`);
      Object.assign(l, await b.run(`const out = {}; for (const k of ['crumb', 'morel']) { out[k + ', tier ${d}'] = []; for (const c of document.querySelectorAll('#' + k + ' canvas')) { const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let drawn = 0; for (let i = 3; i < p.length; i += 4) if (p[i]) drawn++; out[k + ', tier ${d}'].push([...new Uint8Array(await crypto.subtle.digest('SHA-256', p))].join() + ' ' + drawn); } } return out;`)); } return l; }, 1920, 1080);
    // Views in order: 4 normal and a portrait, 4 powered up and a portrait, 6 normal poses, 1 powered pose. Armour shows only when powered up, a face from anywhere but behind.
    const POWERED = [5, 6, 7, 8, 9, 16], BEHIND = [3, 8], shows = (id, i) => id.startsWith('armour') ? POWERED.includes(i) : id.startsWith('head') ? !BEHIND.includes(i) : true;
    for (const n of Object.keys(now)) { const [, k, d] = n.match(/^(\w+), tier (\d)$/), ids = Object.entries(CHANGED[k]).filter(([, t]) => t.includes(+d)).map(([id]) => id), may = now[n].map((_, i) => ids.some(id => shows(id, i))), stray = now[n].flatMap((h, i) => !may[i] && h !== old[n][i] ? [i] : []), dull = may.some(Boolean) && now[n].every((h, i) => h === old[n][i]);
      ok(`${n}: every view on the character sheet is pixel-identical to the baseline, but where a listed change shows`, now[n].length === 17 && !stray.length && !dull && now[n].every(h => +h.split(' ')[1] > 5000), stray.length ? `views ${stray} differ` : `${may.filter(m => !m).length} of 17 views must match, and do`); }
    ok('the comparison can fail: tiers 0 and 3 differ in every view', now['crumb, tier 0'].every((h, i) => h !== now['crumb, tier 3'][i])); const [a, b] = [baselineGame(), GAME].map(d => readFileSync(join(d, 'sheet.html'), 'utf8').replaceAll('\r\n', '\n').split('\n')), gone = a.filter(l => !b.includes(l)); ok('the sheet page itself is unchanged, but for the listed lines', gone.length === PAGE.length && PAGE.every(p => gone.some(l => l.startsWith(p))) && (PAGE.length > 0 || a.length === b.length), `${gone.length} lines replaced, ${b.length - a.length} added`);
  },
  async play(ok) { // the same random numbers and fixed time steps must give the same fights. Sound is switched on before the numbers start: it uses some, and how many depends on the audio device's sample rate, which can differ between two launches
    const [old, now] = await both(async (b, dir) => {
      await fixRandom(b); await still(b); await game(b, dir);
      return b.run(`const out = {}; let h; const add = v => { for (const c of String(v)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); };
        const watch = () => { for (const f of fighters) { add([f.pos.toArray(), f.hp, f.state, f.power, f.gems, f.yaw]); for (const n of ['root', 'body', 'torso', 'head', 'armL', 'armR', 'legL', 'legR']) { const o = f.rig[n]; add([o.position.toArray(), o.rotation.toArray(), o.scale.toArray()]); } add([f.rig.armour.visible, f.rig.material.emissiveIntensity]); } add([camera.position.toArray(), props.length, gems.length, buns.length, shots.length]); };
        setGfx('low', 100);
        for (const place of ['quay', 'city']) { setStage(place); seedRandom(3); h = 1; reset('title'); time = 0; let powered = 0, kos = 0, was = 0; for (let i = 0; i < 5400; i++) { update(1 / 60); world.update(time); watch(); if (fighters.some(f => f.power > 0)) powered++; const ko = fighters.some(f => f.state === 'ko'); if (ko && !was) kos++; was = ko; } out[place] = { hash: h, powered, kos }; }
        setStage('quay'); Sound.init(); seedRandom(2); h = 1; start(); time = 0; const seen = new Set(), p = fighters[0], keysAt = { 0: ['KeyD', 1], 50: ['KeyD', 0], 60: ['KeyK'], 120: ['KeyJ'], 132: ['KeyJ'], 144: ['KeyJ'], 200: ['KeyK'], 210: ['KeyJ'], 260: ['KeyW', 1], 300: ['KeyW', 0], 480: ['KeyU'] };
        for (let i = 0; i < 700; i++) { const k = keysAt[i]; if (k) dispatchEvent(new KeyboardEvent('keydown', { code: k[0] })); if (k && k[1] !== 1) dispatchEvent(new KeyboardEvent('keyup', { code: k[0] })); if (i === 320) { p.pos.set(props[0].pos.x + 1, 0, props[0].pos.z); p.vel.set(0, 0, 0); setState(p, 'move'); p.buf.grab = 0.18; } if (i === 360) p.buf.grab = 0.18; if (i === 400) { p.gems = [0, 1, 2]; setState(p, 'move'); powerUp(p); }
          update(1 / 60); watch(); seen.add(p.state + (p.state === 'attack' ? p.combo : '')); if (p.carry) seen.add('carry'); if (p.power) seen.add('power'); if (shots.length) seen.add('shot'); if (!p.ground) seen.add('air'); }
        out.player = { hash: h, seen: [...seen].sort() }; const foe = fighters[1]; foe.inv = 0; hurt(foe, 999, 1, 0, true); for (let i = 0; i < 400; i++) { update(1 / 60); watch(); } out.end = { hash: h, mode, title: $('#title').textContent, menu: !$('#menu').hidden }; return out;`);
    });
    for (const p of ['quay', 'city']) ok(`${p}: 90 seconds of computer fights match the baseline on every frame`, old[p].hash === now[p].hash && now[p].powered > 0, `${now[p].kos} knockouts, ${now[p].powered} powered-up frames`);
    ok('a scripted player match matches on every frame', old.player.hash === now.player.hash && ['air', 'attack0', 'attack1', 'attack2', 'attack3', 'carry', 'power', 'shot', 'throw'].every(s => now.player.seen.includes(s)), now.player.seen.join(', ')); ok('winning still ends the match with the menu', old.end.hash === now.end.hash && now.end.mode === 'over' && now.end.menu && now.end.title === 'You win!', now.end.title);
  },
  async draw(ok) {
    const [old, now] = await both(async (b, dir) => { await fixRandom(b); await still(b); await game(b, dir); return b.run(`const out = {}; reset('play'); fighters.forEach(f => { f.human = true; }); renderer.info.autoReset = false; for (const p of ['low', 'medium', 'high', 'ultra']) { setGfx(p, 100); for (const on of [false, true]) { fighters.forEach(f => { f.power = on ? 12 : 0; }); fighters.forEach(f => animate(f, 1 / 60)); renderer.info.reset(); post.render(); out[p + (on ? ' powered' : '')] = [renderer.info.render.calls, renderer.info.render.triangles]; } } out.loaded = [...document.scripts].map(s => s.src.split('/').pop()).join(); return out;`); });
    const list = (x, n) => Object.entries(x).filter(([k]) => k !== 'loaded').map(([k, v]) => `${k} ${v[n]}`).join(', '); ok('draw calls per frame match the baseline on every preset', list(old, 0) === list(now, 0), list(now, 0));
    // Each preset draws every fighter a whole number of times (the picture, the shadow and so on), so a redrawn one must account for the whole difference.
    const [was, is] = [baselineGame(), GAME].map(loadInspector), extra = Object.keys(now).filter(k => k !== 'loaded').map(p => { const o = { detail: ['low', 'medium', 'high', 'ultra'].indexOf(p.split(' ')[0]), powered: p.includes('powered') }, d = KINDS.reduce((n, k) => n + is.inspectFighter(k, o).drawn.triangles - was.inspectFighter(k, o).drawn.triangles, 0), diff = now[p][1] - old[p][1]; return { p, diff, d, times: d ? diff / d : diff ? NaN : 0 }; });
    ok('triangles per frame match the baseline on every preset, but for the redrawn fighters', extra.every(e => Number.isInteger(e.times) && e.times >= 0 && e.times <= 4 && (!e.d || e.times)), extra.map(e => `${e.p} ${now[e.p][1]} (+${e.diff}, ${e.times} times ${e.d})`).join(', ')); ok('the game loads the same scripts', old.loaded === now.loaded); ok('the game does not load the inspector', !/inspect/.test(now.loaded), now.loaded); return { before: old, after: now };
  },
  async real(ok) { // the inspector's numbers against the running game itself
    const ins = loadInspector(), b = await chrome();
    try {
      await still(b); await game(b, GAME);
      const seen = await b.run(`setGfx('ultra', 100); const out = {}, names = ['body', 'head', 'torso', 'armL', 'armR', 'legL', 'legR', 'armour'];
        for (const kind of [0, 1]) for (const powered of [false, true]) for (const [clip, combo] of [['punch', 0], ['punch-2', 1], ['finisher', 2]]) {
          reset('play'); props.forEach(p => scene.remove(p.mesh)); props = []; gemTimer = propTimer = 999; stop = 0; const f = fighters[kind], foe = fighters[1 - kind]; f.human = foe.human = true; f.pos.set(0, 0, 0); foe.pos.set(0, 0, -6); f.yaw = 0; f.inv = 0;
          const step = () => { if (powered) f.power = 12; update(1 / 60); }; for (let i = 0; i < 240; i++) { time = -1 / 60; step(); }
          startAttack(f, foe, combo); f.t = -1 / 60; time = -1 / 60; const frames = [];
          while (frames.length < 40) { step(); if (f.state !== 'attack') break; f.rig.root.updateMatrixWorld(true); const lo = [9, 9, 9], hi = [-9, -9, -9], v = new THREE.Vector3(); for (const n of names.slice(1)) { const m = f.rig[n]; if (!m.visible) continue; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).sub(f.pos).toArray().forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); }); } } frames.push({ lo, hi, joints: names.map(n => f.rig[n].rotation.toArray().slice(0, 3)) }); }
          out[[f.kind, powered, clip]] = frames; } return out;`);
      let joints = 0, bounds = 0, frames = 0, lengths = true; const diff = (a, c) => Math.max(...a.map((v, i) => Math.abs(v - c[i])));
      for (const [key, list] of Object.entries(seen)) { const [k, p, clip] = key.split(','), mine = ins.inspectPose(k, clip, { powered: p === 'true', full: true }).frames; lengths &&= list.length > 14 && list.length <= mine.length && mine.length - list.length < 2; list.forEach((f, i) => { frames++; joints = Math.max(joints, ...['body', 'head', 'torso', 'arm.left', 'arm.right', 'leg.left', 'leg.right', 'armour'].map((j, n) => diff(f.joints[n], mine[i].joints[j]))); bounds = Math.max(bounds, diff(f.lo, mine[i].min), diff(f.hi, mine[i].max)); }); }
      ok('joint angles match the running game on every frame of all three punches', joints < 1e-5 && lengths, `${frames} frames, largest difference ${joints.toExponential(1)}`); ok('world bounds match the running game on those frames', bounds < 1e-5, `largest difference ${bounds.toExponential(1)}`);
      const source = readFileSync(join(GAME, 'tools/inspector.mjs'), 'utf8').replace(/^export /gm, ''), text = d => JSON.stringify(everyQuery(ins, d));
      const inPage = await b.run(`const createInspector = (() => { ${source}; return createInspector; })(); const ins = createInspector({ THREE, Art, motion: new Function(${JSON.stringify(motionSource())})() }); const KINDS = ${JSON.stringify(KINDS)}, everyQuery = ${everyQuery}, live = () => fighters.map(f => ['head', 'torso', 'armL', 'legL', 'armour'].map(n => { const a = f.rig[n].geometry.attributes; return [f.rig[n].geometry.uuid, a.position.array.reduce((x, y) => x + y, 0), a.color.array.reduce((x, y) => x + y, 0)]; }).join()).join(); const was = live(), text = [0, 3].map(d => JSON.stringify(everyQuery(ins, d))); return { text, same: was === live() };`);
      // Colours are compared as text: read as a number, the 6e422 in #6e422b would be infinite.
      const numbers = s => (s.match(/(?<![#\w])-?\d+(\.\d+)?(e-?\d+)?/g) || []).map(Number), words = s => s.replace(/(?<![#\w])-?\d+(\.\d+)?(e-?\d+)?/g, '#'); let worst = 0, shape = true; [0, 3].forEach((d, n) => { const a = text(d), c = inPage.text[n]; shape &&= words(a) === words(c); const x = numbers(a), y = numbers(c); for (let i = 0; i < x.length; i++) worst = Math.max(worst, Math.abs(x[i] - y[i])); });
      ok('Chrome and Node give the same answers', shape && worst < 1e-5, `largest difference ${worst.toExponential(1)}`); ok('inspecting inside a running game leaves its meshes alone', inPage.same); if (b.errors.length) throw Error(b.errors[0]);
    } finally { await b.close(); }
  },
};
// Alternates old and new in two open pages, so slow moments hit both alike.
async function speed() {
  const pages = []; try {
    for (const dir of [baselineGame(), GAME]) { const b = await chrome(1600, 900); pages.push(b); await fixRandom(b); await still(b); await game(b, dir); await b.run(`setGfx('medium', 100); reset('play'); fighters.forEach(f => { f.human = true; }); paused = true; window.timeIt = f => { const t = performance.now(); f(); return performance.now() - t; }; window.pixel = new Uint8Array(4); return 0;`); }
    const TESTS = { 'rebuild both fighters on tiers 1 to 3': 'timeIt(() => { for (const t of [1, 2, 3]) Art.setDetail(t, fighters[0].rig.root.parent); })', 'build the harbour': 'timeIt(() => { Art.arena(); })', 'one frame, updated and drawn': '(() => { const gl = renderer.getContext(); return timeIt(() => { for (let i = 0; i < 6; i++) { update(1 / 60); post.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); } }) / 6; })()' }, out = {};
    for (const [name, code] of Object.entries(TESTS)) { const t = [[], []]; for (let n = 0; n < 11; n++) for (const i of n % 2 ? [1, 0] : [0, 1]) { const ms = await pages[i].run(`return ${code}`); if (n > 1) t[i].push(ms); } const mid = l => l.sort((a, c) => a - c)[l.length >> 1]; out[name] = { beforeMs: +mid(t[0]).toFixed(2), afterMs: +mid(t[1]).toFixed(2), rounds: t[0].length }; }
    return out;
  } finally { for (const b of pages) await b.close(); }
}

// ---------- the ten questions, answered only with inspector queries ----------
function questions(ins) {
  const c = 'crumb', m = 'morel', P = { powered: true }, box = b => [b.width, b.height, b.depth], rel = (k, a, b, o) => { const r = ins.inspectRelationship(k, a, b, o); return { a, b, verdict: r.verdict, gap: r.separation.distance, gapMethod: r.separation.method, crossing: r.surfaces.crossingBounds, containment: r.containment, relative: r.relative }; };
  const head = ins.inspectPart(c, 'head'), hat = rel(c, 'hat', 'head.skin'), hair = rel(c, 'hat', 'hair'), eyes = ins.inspectSymmetry(c, 'eye.left', 'eye.right'), wing = ins.inspectPart(m, 'armour', P), W = ins.inspectPrimitive(m, 'armour', 'wing.left.upper.blade', P);
  const punch = [false, true].map(powered => { const p = ins.inspectPose(c, 'punch', { powered }); return { powered, at: p.time, idle: p.idle, atHit: p.bounds, change: p.changeFromIdle, swept: p.sweptBounds, frontByFrame: p.frames.map(f => [f.time, f.max[2]]), furthestForward: p.parts.map(x => [x.part, x.bounds.max[2]]), headAndLeftArmFrontByFrame: p.frames.map(f => { const q = ins.inspectPose(c, 'punch', { powered, time: f.time }).parts, z = n => q.find(x => x.part === n).bounds.max[2]; return [f.time, z('head'), z('arm.left')]; }) }; });
  const spot = { center: [0, 1.3, 3], 'left eye': [0.17, 1.32, 3] }, gone = k => { const a = ins.inspectFighter(k), b = ins.inspectFighter(k, P); return { appears: b.parts.filter(p => p.visible && !a.parts.find(q => q.part === p.part).visible).flatMap(p => p.primitives.map(i => `${p.part}.${i}`)), normal: { size: box(a.bounds), ...a.drawn }, powered: { size: box(b.bounds), ...b.drawn } }; };
  return { fighterDetail: 3, note: 'Every value comes from an inspector query on generated geometry. Gaps marked sampled are upper limits.', answers: [
    { question: 'What are Crumb\'s actual head dimensions?', skull: ins.inspectPrimitive(c, 'head', 'skin').size, headWithoutHat: (() => { const l = head.primitives.filter(p => !p.id.includes('.hat.')), lo = [0, 1, 2].map(k => Math.min(...l.map(p => p.center[k] - p.dimensions[k] / 2))), hi = [0, 1, 2].map(k => Math.max(...l.map(p => p.center[k] + p.dimensions[k] / 2))); return hi.map((v, k) => +(v - lo[k]).toFixed(6)); })(), wholeHeadPart: box(head.bounds.local) },
    { question: 'How far does his chef\'s hat extend beyond his head?', beyondSkull: hat.relative.aExtendsBeyondB, beyondHair: hair.relative.aExtendsBeyondB, bandAndSkull: rel(c, 'hat.band', 'head.skin') },
    { question: 'Are his eyes symmetrically positioned?', symmetric: eyes.symmetric, tolerance: eyes.tolerance, pairs: eyes.pairs, tier0: ins.inspectSymmetry(c, 'eye.left', 'eye.right', { detail: 0 }).symmetric },
    { question: 'How are his mitts positioned relative to his sleeves?', left: rel(c, 'arm.left.mitt', 'arm.left.sleeve'), right: rel(c, 'arm.right.mitt', 'arm.right.sleeve') },
    { question: 'Where are Morel\'s powered-up wings attached?', joint: wing.joint, centers: wing.primitives.filter(p => p.id.includes('wing')).map(p => [p.id, p.center]), againstEveryOtherPart: ['left', 'right'].map(s => ({ wing: s, detail: TIERS.map(detail => ({ detail, parts: ['torso', 'head', `arm.${s}`, `leg.${s}`, `spike.${s}`, 'crystal'].map(x => { const r = ins.inspectRelationship(m, 'wing.' + s, x, { ...P, detail }); return { part: x, cross: r.surfaces.cross, gap: r.separation.distance }; }) })) })), nearestTorso: ins.inspectRelationship(m, 'wing.left', 'torso', P).separation, touchesOnHead: ['left', 'right'].map(s => ['head.skin', 'cap.gills', 'cap.dome'].map(x => { const r = ins.inspectRelationship(m, 'wing.' + s, x, P); return [s, x, r.surfaces.cross, r.surfaces.crossingBounds]; })) },
    { question: 'How thick are Morel\'s wings?', authoredScale: W.size, asDrawnPoweredUp: Object.fromEntries(Object.entries(W.size).map(([k, v]) => [k, +(v * W.joint.scaleWorld[0]).toFixed(6)])), boundingBoxDepth: W.bounds.local.depth },
    { question: 'How do the fighter\'s world-space bounds change during a punch?', fighter: c, punch },
    { question: 'How does geometry complexity change between detail tiers?', triangles: Object.fromEntries(KINDS.map(k => [k, ins.compareDetail(k).tiers.map(t => ({ detail: t.detail, normal: t.drawn.triangles, powered: t.drawnPowered.triangles }))])) },
    { question: 'Which primitives become visible when powered up?', ...Object.fromEntries(KINDS.map(k => [k, gone(k)])) },
    { question: 'What surfaces does a ray directed toward Crumb\'s face encounter?', rays: Object.fromEntries(Object.entries(spot).map(([n, from]) => { const r = ins.inspectRay(c, from, [0, 0, -1]); return [n, { from, order: r.order, hits: r.hits }]; })) },
  ] };
}

// ---------- running ----------
const args = argv, j = args.indexOf('--json'), file = j < 0 ? null : args.splice(j, 2)[1], [mode, folder] = args, save = (name, v) => { writeFileSync(join(folder, name), JSON.stringify(v, null, 1) + '\n'); console.log('wrote', join(folder, name)); };
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) try {
  if (mode === 'evidence' || mode === 'pictures') { if (!folder) throw Error(`${mode} needs a folder`); mkdirSync(folder, { recursive: true }); }
  if (mode === 'evidence') {
    const ins = loadInspector(); for (const k of KINDS) save(k + '.json', { normal: ins.inspectFighter(k, { full: true }), powered: ins.inspectFighter(k, { powered: true }) });
    save('spatial-analysis.json', questions(ins)); save('detail-comparison.json', Object.fromEntries(KINDS.map(k => [k, ins.compareDetail(k)])));
  } else if (mode === 'pictures') {
    for (const [name, dir] of [['before', baselineGame()], ['after', GAME]]) { const b = await chrome(1920, 1080); try { await fixRandom(b); const l = await sheets(b, dir, 3); KINDS.forEach((k, i) => writeFileSync(join(folder, `${k}-sheet-${name}.png`), l[i])); } finally { await b.close(); } }
  } else {
    const parts = { ...NODE, ...BROWSER }, asked = args.length ? args : [...Object.keys(parts), 'speed'], results = [], extra = {}, seconds = {}; for (const a of asked) if (!parts[a] && a !== 'speed') throw Error(`Unknown part ${a}. Choose from: ${[...Object.keys(parts), 'speed'].join(', ')}`);
    const go = async name => { const ok = (check, pass, note = '') => results.push({ part: name, name: check, pass: !!pass, note }); const from = Date.now(); try { const r = await parts[name](ok); if (r) extra[name] = r; } catch (e) { ok('runs to the end', false, e.stack); } seconds[name] = (Date.now() - from) / 1000; };
    if (asked.some(a => ['sheet', 'play', 'draw', 'speed', 'baseline'].includes(a))) baselineGame();
    if (args.length === 1 || asked.every(a => !NODE[a])) { for (const a of asked.filter(a => NODE[a])) await go(a); }
    else { // each part of the Node checks gets its own process, three at a time
      const queue = asked.filter(a => NODE[a]); await Promise.all([1, 2, 3].map(async () => { while (queue.length) { const a = queue.shift(), out = join(dirname(baselineGame()), a + '.json'); await new Promise(r => execFile(process.execPath, [import.meta.filename, a, '--json', out, '--baseline', BASELINE], { maxBuffer: 1e8 }, r)); try { const r = JSON.parse(readFileSync(out)); results.push(...r.checks); Object.assign(seconds, r.seconds); } catch (e) { results.push({ part: a, name: 'runs to the end', pass: false, note: e.message }); } } }));
    }
    const queue = asked.filter(a => BROWSER[a]); await Promise.all([1, 2].map(async () => { while (queue.length) await go(queue.shift()); }));
    if (asked.includes('speed')) extra.speed = await speed(); // alone, so nothing else skews it
    for (const r of results) console.log(r.pass ? 'pass' : 'FAIL', `[${r.part}]`, r.name, r.note ? `(${r.note})` : '');
    const failed = results.filter(r => !r.pass).length; console.log(`${results.length - failed} passed, ${failed} failed`); if (extra.speed) console.table(extra.speed);
    if (file) writeFileSync(file, JSON.stringify({ baseline: BASELINE, passed: results.length - failed, failed, seconds, checks: results, ...extra }, null, 1) + '\n'); process.exitCode = failed ? 1 : 0;
  }
} finally { if (before) rmSync(dirname(before), { recursive: true, force: true }); }
