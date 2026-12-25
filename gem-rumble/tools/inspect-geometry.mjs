// Answers questions about a fighter's geometry as JSON. No browser needed, except for --visual.
//   node gem-rumble/tools/inspect-geometry.mjs --help
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createInspector } from './inspector.mjs';

export const GAME = resolve(import.meta.dirname, '..');
const HELP = `Usage: node gem-rumble/tools/inspect-geometry.mjs --fighter crumb|morel [query] [options]

Queries (one at a time; with none, a summary of the whole fighter)
  --part head                        one body part and its primitives
  --part head --primitive hat.band   one primitive, or a group such as eye.left
  --pose punch                       bounds and joints through a move
  --relationship hat.band head.skin  overlap, gap, crossing, offsets
  --symmetry eye.left eye.right      mirror comparison (--axis x --at 0 --tolerance 0.0005)
  --ray 0,1.3,3 0,0,-1               what a ray from the first point meets, in order
  --section y 1.3                    outlines where a plane cuts (--target head for one part)
  --compare-detail                   triangle counts on all four tiers

Options
  --detail 0..3     detail tier (default 3)     --powered        powered-up state
  --pose NAME       pose to measure in          --time 0.1       seconds into the pose
  --full            full data per primitive     --samples N      surface points, up to 256
  --vertices 0,60   raw vertices of a primitive: offset, count (up to 500)
  --points N        points listed per outline   --hidden         include parts not showing
  --out FILE        write the JSON to a file    --compact        one line of JSON
  --visual FILE     also save a picture (--view front|side|back|three-quarter);
                    with a query about named parts, the rest is greyed out`;

// Runs the game's real art.js and takes animate() from game.js, with a stand-in for the few page features they touch.
export function loadArt(game = GAME) {
  const warn = console.warn; console.warn = () => {}; let THREE; try { THREE = createRequire(import.meta.url)(join(game, 'lib/three.min.js')); } finally { console.warn = warn; } // it warns that script builds are deprecated
  const brush = new Proxy({}, { get: (_, k) => k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  const document = { createElement: () => ({ getContext: () => brush }) };
  return { THREE, Art: new Function('THREE', 'document', readFileSync(join(game, 'art.js'), 'utf8') + '\nreturn Art;')(THREE, document) };
}
export function motionSource(game = GAME) {
  const source = readFileSync(join(game, 'game.js'), 'utf8').replaceAll('\r\n', '\n'), take = (name, pattern) => { const m = source.match(pattern); if (!m) throw Error(`game.js no longer has ${name} where the inspector looks for it`); return m[0]; };
  return [take('TUNE', /^const TUNE = \{[\s\S]*?^\};/m), take('damp()', /^const clamp = .* damp = .*$/m), take('animate()', /^function animate\(f, dt\) \{[\s\S]*?^\}/m),
    'const rnd = a => a, V = () => null, FX = { burst() {} }; let time = 0; const mode = "play"; return { TUNE, animate, setTime: t => { time = t; } };'].join('\n');
}
export function loadInspector(game = GAME) {
  const { THREE, Art } = loadArt(game); return Object.assign(createInspector({ THREE, Art, motion: new Function(motionSource(game))() }), { THREE, Art });
}

export function parse(argv) {
  const TAKES = { fighter: 1, part: 1, primitive: 1, pose: 1, relationship: 2, symmetry: 2, ray: 2, section: 2, detail: 1, time: 1, samples: 1, vertices: 1, points: 1, target: 1, axis: 1, at: 1, tolerance: 1, out: 1, visual: 1, view: 1, powered: 0, full: 0, hidden: 0, compact: 0, 'compare-detail': 0, help: 0 }, o = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, ''); if (!argv[i].startsWith('--') || !Object.hasOwn(TAKES, k)) throw Error(`Unknown option ${argv[i]}. Try --help`);
    if (Object.hasOwn(o, k)) throw Error(`--${k} was given twice`);
    const v = argv.slice(i + 1, i + 1 + TAKES[k]); if (v.length < TAKES[k] || v.some(x => x.startsWith('--'))) throw Error(`--${k} needs ${TAKES[k]} value${TAKES[k] > 1 ? 's' : ''}`);
    i += TAKES[k]; o[k] = TAKES[k] === 0 ? true : TAKES[k] === 1 ? v[0] : v;
  }
  const number = (k, s) => { const n = Number(s); if (String(s).trim() === '' || !Number.isFinite(n)) throw Error(`--${k} needs a number`); return n; };
  for (const k of ['detail', 'time', 'samples', 'points', 'at', 'tolerance']) if (k in o) o[k] = number(k, o[k]);
  if (o.ray) o.ray = o.ray.map(s => s.split(',').map(n => number('ray', n)));
  if (o.section) o.section[1] = number('section', o.section[1]);
  if (o.vertices) { const [offset, limit] = o.vertices.split(',').map(n => number('vertices', n)); o.vertices = { offset, limit }; }
  const asked = ['relationship', 'symmetry', 'ray', 'section', 'compare-detail', 'part'].filter(k => o[k]); if (asked.length > 1) throw Error(`Ask one thing at a time, not ${asked.map(k => '--' + k).join(' and ')}`);
  if (o.primitive && !o.part) throw Error('--primitive needs --part'); if (o.vertices && !o.primitive) throw Error('--vertices needs --primitive');
  if (!o.help && !o.fighter) throw Error('--fighter is needed. Try --help'); return o;
}
export function answer(ins, o) {
  const k = o.fighter;
  if (o.relationship) return ins.inspectRelationship(k, ...o.relationship, o); if (o.symmetry) return ins.inspectSymmetry(k, ...o.symmetry, o);
  if (o.ray) return ins.inspectRay(k, ...o.ray, o); if (o.section) return ins.inspectSection(k, ...o.section, o);
  if (o['compare-detail']) return ins.compareDetail(k, o); if (o.primitive) return ins.inspectPrimitive(k, o.part, o.primitive, o);
  if (o.part) return ins.inspectPart(k, o.part, o); return o.pose ? ins.inspectPose(k, o.pose, o) : ins.inspectFighter(k, o);
}

// Draws the fighter with sheet.html's own shoot(), in the measured pose, using the village's browser driver.
export const EMPTY = 'data:text/html,<script>var Village={app:1}</script>'; // satisfies that driver's wait for a village, so it can be used unchanged
export async function visit(b, url, ready) {
  await b.send('Page.navigate', { url }); for (let i = 0; i < 300; i++) { if (b.errors.length) throw Error(b.errors[0]); if (await b.run(ready).catch(() => false)) return; await b.sleep(100); } throw Error('the page did not get ready: ' + url);
}
async function picture(ins, o, result) {
  const { open } = await import('../../medieval-village/tools/browser.mjs'), VIEWS = { front: 0, 'three-quarter': 0.7, side: Math.PI / 2, back: Math.PI }, view = o.view || 'three-quarter'; if (!Object.hasOwn(VIEWS, view)) throw Error(`--view must be one of ${Object.keys(VIEWS).join(', ')}`);
  const rig = ins.rig(o.fighter, o), r = rig.nodes, named = [...result.a || [], ...result.b || [], ...result.id ? result.members?.map(m => m.id) || [result.id] : []], part = o.part && !o.primitive ? o.part : null;
  const keep = rig.items.filter(i => !named.length && !part || named.includes(i.path) || i.joint === part).map(i => [i.joint, i.range.start, i.range.count]);
  const joints = Object.fromEntries(['root', 'body', 'torso', 'head', 'armL', 'armR', 'legL', 'legR'].map(n => [n, [r[n].rotation.toArray().slice(0, 3), r[n].position.toArray(), r[n].scale.toArray()]]));
  const b = await open({ url: EMPTY, width: 700, height: 700, flags: ['--use-angle=d3d11'] });
  try {
    await visit(b, pathToFileURL(join(GAME, 'sheet.html')).href + '?detail=' + (o.detail ?? 3), 'return document.body?.dataset.ready == 1');
    const url = await b.run(`const rig = Art.fighter(${JSON.stringify(o.fighter)}), J = ${JSON.stringify(joints)}, keep = ${JSON.stringify(keep)}, field = { 'arm.left': 'armL', 'arm.right': 'armR', 'leg.left': 'legL', 'leg.right': 'legR' };
      for (const n of ['torso', 'head', 'armL', 'armR', 'legL', 'legR', 'armour']) { const g = rig[n].geometry = rig[n].geometry.clone(), c = g.attributes.color; for (let i = 0; i < c.count; i++) if (!keep.some(([j, s, m]) => (field[j] || j) === n && i >= s && i < s + m)) { const k = 0.35 + 0.25 * (c.getX(i) + c.getY(i) + c.getZ(i)) / 3; c.setXYZ(i, k, k, k); } }
      scene.add(rig.root); scene.background = new T.Color('#dfe6ea'); const draw = renderer.render.bind(renderer);
      renderer.render = (s, c) => { for (const n in J) { rig[n].rotation.set(...J[n][0]); rig[n].position.set(...J[n][1]); rig[n].scale.set(...J[n][2]); } rig.root.rotation.y = ${VIEWS[view]}; draw(s, c); };
      return shoot(rig, { w: 700, h: 700, unit: 230, base: 0.25, power: ${!!o.powered} }).toDataURL('image/png');`);
    writeFileSync(o.visual, Buffer.from(url.split(',')[1], 'base64'));
  } finally { await b.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const o = parse(process.argv.slice(2)); if (o.help) console.log(HELP);
    else { const ins = loadInspector(), result = answer(ins, o), text = JSON.stringify(result, null, o.compact ? 0 : 1); if (o.visual) await picture(ins, o, result); if (o.out) writeFileSync(o.out, text + '\n'); else console.log(text); }
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
