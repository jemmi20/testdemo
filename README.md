# Test Demo: a variety of small games

A test repo for trying out different kinds of games as small, playable demos. Each game has its own folder and runs independently of the others.

## Games

| Game | Type | Status |
|---|---|---|
| [Gem Rumble](gem-rumble/) | 3D arena brawler | Playable demo |

More games will be added over time.

## Gem Rumble

![Two chibi fighters in a low-poly harbour square with crates, barrels and a glowing gem](docs/gem-rumble.png)

Crumb the baker takes on Morel the mushroom ranger in a low-poly harbour square. Collect all three gems to power up. Hard hits knock gems loose, so they can be stolen. One player against the computer, with Easy, Normal and Hard settings.

### Play

Download or clone the repo, then open `gem-rumble/index.html` in a desktop browser. There is nothing to install or build, and it works offline. It has been tested in Chrome on Windows.

| Action | Keys |
|---|---|
| Move | WASD or arrow keys |
| Punch (three times for a combo, in the air to kick) | J or Z |
| Jump | K, X or Space |
| Pick up and throw | L or C |
| Special, when powered up | U or V |
| Pause / restart / mute / show FPS | Esc / R / M / F |

### Code

| File | Contents |
|---|---|
| `game.js` | Rules, fighting, computer opponent, camera. Tuning values are in `TUNE` at the top. |
| `art.js` | All models, built in code from simple shapes |
| `audio.js` | Music and sound effects, generated in code |
| `lib/three.min.js` | [Three.js](https://threejs.org/) r160, MIT licence |

## Adding a game

1. Create a folder for it at the top level, with everything it needs inside.
2. Add a row to the Games table above, with a short section on how to play.
