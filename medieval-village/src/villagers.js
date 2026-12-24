// Who lives here: looks and starting state for each villager, and the view that
// draws them. The view only reads NPC state; it never decides anything.
Village.Villagers = (() => {
  const deg = Math.PI / 180, PEOPLE = [
    { id: 'npc.blacksmith', name: 'Bram', occupation: 'blacksmith', workplace: 'loc.forge', x: -8.35, z: -1.62, facing: 20 * deg, action: 'hammer', look: { skin: '#eab288', brow: '#4a2a1a', mood: 'stern', hair: ['under', '#5a3018'], beard: '#5a3018', hat: 'bandana', wear: 'apron', shirt: '#d9c6a4', apron: '#94602f', sleeves: 'rolled', trousers: '#57422f', gloves: '#8a5a34', right: 'hammer', size: 1.06 } },
    { id: 'npc.baker', name: 'Pip', occupation: 'baker', workplace: 'loc.bakery', x: -2.85, z: -3.75, facing: 30 * deg, action: 'carry', look: { hair: ['under', '#6d4022'], hat: 'toque', wear: 'apron', shirt: '#fbf8f0', apron: '#ffffff', trousers: '#7a6a55', right: 'tray' } },
    { id: 'npc.merchant', name: 'Tomas', occupation: 'merchant', workplace: 'loc.market_stall', local: ['stall', -0.2, 0.36], facing: -60 * deg, action: 'sell', look: { skin: '#efb88f', mood: 'laugh', hair: ['under', '#7b6a5c'], hat: 'cap', wear: 'apron', shirt: '#e9dcc2', apron: '#8a5c3a', sleeves: 'rolled', size: 1.04 } },
    { id: 'npc.farmer', name: 'Wren', occupation: 'farmer', workplace: 'loc.farm', x: 10.05, z: -4.2, facing: -90 * deg, action: 'pour', look: { hair: ['under', '#8a5429'], hat: 'straw', wear: 'overalls', shirt: '#cf4a38', overalls: '#3f6ca8', trousers: '#3f6ca8', left: 'can' } },
    { id: 'npc.guard', name: 'Alder', occupation: 'guard', workplace: 'loc.plaza', x: 4.45, z: -2.3, facing: -20 * deg, action: 'guard', look: { hair: ['none'], brow: '#6d4428', hat: 'helmet', wear: 'armour', gloves: '#8f99a5', left: 'spear', size: 1.08 } },
    { id: 'npc.innkeeper', name: 'Marta', occupation: 'innkeeper', workplace: 'loc.tavern', x: 2.35, z: -6.05, facing: 35 * deg, action: 'wave', look: { skin: '#f0bb92', age: true, brow: '#7b6654', hair: ['short', '#a08f80'], wear: 'apron', shirt: '#efe4cc', apron: '#6f4c36', trousers: '#5d4b3b', sleeves: 'rolled', size: 1.04 } },
    { id: 'npc.bard', name: 'Finch', occupation: 'bard', x: 3.55, z: -5.65, facing: -5 * deg, action: 'strum', look: { hair: ['under', '#5a3420'], hat: 'feathered', wear: 'vest', shirt: '#2f8f8a', vest: '#5b3f7c', trousers: '#4a3a5c', boots: '#7a4a2a', right: 'lute' } },
    { id: 'npc.customer', name: 'Rowan', occupation: 'villager', local: ['stall', -0.75, 1.85], facing: 128 * deg, action: 'offer', look: { hair: ['bowl', '#4e2c1c'], wear: 'tunic', shirt: '#46709f', belt: '#8a5a34', trousers: '#6b5a48', right: 'sack' } },
    { id: 'npc.angler', name: 'Jory', occupation: 'villager', bridge: [0.4, -0.8], facing: 5 * deg, action: null, look: { hair: ['bowl', '#6b3d22'], wear: 'vest', shirt: '#a3a35c', vest: '#7a5c38', trousers: '#6d5236', left: 'basket', right: 'rod', size: 0.92 } },
    { id: 'npc.child', name: 'Tib', occupation: 'villager', bridge: [-0.35, 0.75], facing: 40 * deg, action: null, look: { hair: ['bowl', '#7a4526'], wear: 'tunic', shirt: '#5c8478', trousers: '#8b6f4f', size: 0.92 } },
    { id: 'npc.neighbour_1', name: 'Emery', occupation: 'villager', x: 5.75, z: 5.45, facing: 8 * deg, action: null, look: { hair: ['bowl', '#5a3420'], wear: 'tunic', shirt: '#6f8f4a', trousers: '#6b5138' } },
    { id: 'npc.neighbour_2', name: 'Linnet', occupation: 'villager', x: 6.95, z: 5.35, facing: -8 * deg, action: null, look: { hair: ['long', '#e0ac52'], brow: '#b07c34', wear: 'dress', shirt: '#f4ead6', vest: '#9c4a48', apron: '#fbf5e8', trousers: '#e9dcc8' } },
  ];
  const rigs = new Map();
  function build(scene, world) {
    for (const p of PEOPLE) { let { x, z } = p; if (p.local) [x, z] = world.local(world.places[p.local[0]], p.local[1], p.local[2]); if (p.bridge) [x, z] = world.local(world.places.bridge, ...p.bridge); Village.Agents.create({ ...p, x, z }); Village.Geo.reseed(p.id.length * 31 + p.name.length); const rig = Village.Character.create(p.look); rigs.set(p.id, rig); scene.add(rig.root); }
  }
  // Copy state onto the models. extra: shown only for things like the player.
  function draw(t, dt) { for (const n of Village.Agents.read()) pose(rigs.get(n.id), n, t, dt); }
  function pose(rig, n, t, dt) { rig.root.position.set(n.position.x, n.position.y, n.position.z); rig.root.rotation.y = n.facing; Village.Animation.update(rig, { base: n.animation.base, action: n.animation.action, speed: n.speed }, t, dt); }
  return { PEOPLE, build, draw, pose, rig: id => rigs.get(id) };
})();
