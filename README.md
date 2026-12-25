# Test Demo: a variety of small games

A test repo for trying out different kinds of games as small, playable demos. Each game has its own folder and runs independently of the others.

## Games

| Game | Type | Status |
|---|---|---|
| [Gem Rumble](gem-rumble/) | 3D arena brawler | Playable demo |
| [Medieval Village](medieval-village/) | 3D village to explore | Foundation demo |

More games will be added over time.

The [project ledger](docs/LEDGER.md) records what has been done, what was decided and what is still open.

## Gem Rumble

![Two chibi fighters in a low-poly harbour square with crates, barrels and a glowing gem](docs/gem-rumble.png)

Crumb the baker takes on Morel the mushroom ranger in a low-poly harbour square. Collect all three gems to power up. Hard hits knock gems loose, so they can be stolen. One player against the computer, with Easy, Normal and Hard settings.

There are two levels, chosen on the start menu:

- **Harbour**: a quiet square with raised platforms to fight around.
- **Crossroads**: a city junction with traffic. A horn, flashing amber lights and arrows on the road warn you before cars come through. A car does damage, knocks a gem loose and sends the fighter flying with a trail of smoke. Cars hit both fighters, smash crates and set off bombs. You can jump over the low ones. The buildings are simple blocks for now.

### Play

Download or clone the repo, then open `gem-rumble/index.html` in a desktop browser. There is nothing to install or build, and it works offline. It has been tested in Chrome on Windows.

| Action | Keys | Xbox controller |
|---|---|---|
| Move | WASD or arrow keys | Left stick or D-pad |
| Punch (three times for a combo, in the air to kick) | J or Z | X |
| Jump | K, X or Space | A |
| Pick up and throw | L or C | B |
| Special, when powered up | U or V | Y |
| Pause / restart / mute / show FPS | Esc / R / M / F | Menu button to pause |
| Change settings / start, in menus | Mouse / Enter | D-pad / A |

Connect the controller by USB or Bluetooth and press any button so the browser detects it. If you start with the controller, click or press a key once to turn the sound on.

### Sound

Open Settings on the start or pause menu for separate Music and Effects volumes. Each level has its own music. Your choice is remembered.

### Graphics

Change these under Settings on the start or pause menu. Your choice is remembered.

| Setting | What you get |
|---|---|
| Auto | Starts at High and steps down if the game can't stay near 60 fps |
| Low | Up to 540p, simple faceted models, basic shadows |
| Medium | Up to 900p, rounded and curved models, sharper shadows |
| High | Up to 1440p, smoother models, detailed shadows, contact shading, glow and livelier water |
| Ultra | Up to 2160p, with the smoothest models and the finest shadows and shading |

The Resolution slider scales the picture from 50% to 200% of the setting. Lower is faster, higher is smoother. Anything below your screen's resolution is upscaled with a sharpening filter, while text and health bars stay full resolution. Distant scenery always uses simpler models than the arena. Press F to see the frame rate and current resolution.

### Code

| File | Contents |
|---|---|
| `game.js` | Rules, fighting, computer opponent, camera. Tuning values are in `TUNE` at the top. |
| `art.js` | All models, built in code from simple shapes and Bézier curves, at four detail levels |
| `city.js` | The crossroads level and its cars |
| `traffic.js` | Traffic waves, car hits and smoke puffs. Tuning values are in `ROADS` at the top. |
| `post.js` | Upscaling, plus screen effects for the High and Ultra graphics settings |
| `audio.js` | Music and sound effects, generated in code |
| `lib/three.min.js` | [Three.js](https://threejs.org/) r160, MIT licence |

## Medieval Village

![A chibi medieval village with a fountain, bakery, forge, tavern, market stall, windmill and stone bridge](medieval-village/docs/evidence/1-overview-reference.jpg)

A small village to look around, built entirely in code. View it from above or walk through it. Twelve villagers stand at their places, the forge burns, the stream flows and the windmill turns. Day turns to night, when windows and lanterns light up.

This is a foundation for later work. Time passes, villagers get hungry, thirsty and tired, and places hold goods. Villagers can harvest, mill, bake, smelt, craft, fetch water, eat, drink, rest and carry goods, but only when told to from the Simulation panel. They have no AI yet: left alone they idle.

- **Scripted walk** sends them along a fixed route.
- **Production chain test** turns wheat into flour, bread and a meal, one villager after another. It takes just under three minutes at 1×.

### Play

Open `medieval-village/index.html` in a desktop browser. There is nothing to install or build, and it works offline. It has been tested in Chrome on Windows.

| Action | Mouse and keys | Xbox controller |
|---|---|---|
| Switch between Overview and Explore | V or Tab | Y |
| Overview: orbit / pan / zoom | Drag / right-drag or WASD / scroll | Right stick / left stick / triggers |
| Explore: walk / run / look | WASD or arrow keys / Shift / drag | Left stick / A / right stick |
| Explore: wave | F | X |
| Reset the view | R | Press the right stick |
| Labels for people and places | L | |
| Settings | Esc | Menu button |
| Simulation panel | I | |
| Pause or resume time | P | |

Settings has the same Auto, Low, Medium, High and Ultra choices as Gem Rumble, a resolution slider, and the current frame rate.

### Time and saving

A day lasts 24 real minutes. The Simulation panel can pause time or run it at 1, 2, 5 or 10 times speed. It also shows each villager's needs, coins and belongings, and what each place has in stock. Under **Actions** you can ask a villager to do something, queue more, and cancel. Pausing stops the clock, needs and villagers. You can still look around and walk. Time also stops while the tab is hidden.

The village saves itself in your browser every 15 seconds and when you leave. Villagers carry on from where they were. **Reset simulation** starts again from Day 1. Clearing your browser's site data deletes the save.

### Code

The code is in `medieval-village/src/`. [Architecture](medieval-village/docs/ARCHITECTURE.md) explains how it fits together and how to control villagers from code. The [verification report](medieval-village/docs/VERIFICATION.md) lists what was tested, the measured speed and the known limits.

## Adding a game

1. Create a folder for it at the top level, with everything it needs inside.
2. Add a row to the Games table above, with a short section on how to play.
