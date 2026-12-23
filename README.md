# Routine Entry

A first-person physics shooter for the browser, in the spirit of *Standard Procedures* and *Sub Rosa*. Every person is a simulated body on wobbly legs, each mouse button works one hand, guns are reloaded by hand, and limbs break, bleed and come off. All models, textures and sounds are generated in code; nothing is taken from those games.

## Play

There is no build step. Serve the folder with any static web server and open it in a desktop browser:

```bash
python3 -m http.server 8000
```

Then go to <http://localhost:8000>. Opening `index.html` directly from disk does not work, because browsers block modules on `file://`. GitHub Pages can also host it as it is.

## Modes

- **Raid**: 4 against 4 with bots, first to three rounds. Play either side.
- **Hostage**: find the captive, cut them loose, walk them to the van.
- **Ball yard**: footballs, a basketball hoop, goals, every gun, dummies and grenades.

## Controls

| Key | What it does |
| --- | --- |
| LMB / RMB | Right hand / left hand. With a gun: fire, or aim if the hand is on the foregrip. Empty: tap to punch, hold to reach and grab. Holding something: hold and release to throw |
| R | Magazine out or in. Hold to do the whole reload |
| Z, F | Take a magazine, rack the action or pump |
| X, G | Swap hands, drop |
| 1, 2, 3 | Long gun, pistol, grenade |
| B, H | Single or automatic fire, bandage |
| WASD, Shift | Move, run |
| Q, E, C, Space | Lean left, lean right, crouch, jump |
| V, J | Kick, throw yourself down |
| T | Shout for surrender, cuff, free the captive |
| Wheel | Extend or bend a reaching arm |
| 4, 5, K | Ball yard only: ball, dummy, respawn |
| P or Esc | Pause |

## How it works

- `src/character.js`: 15 jointed rigid bodies per person. Two-bone IK gives each limb a target pose and limited "muscles" chase it, so bumps, recoil and wounds all disturb it. Also stepping, balance, hands, reloading and injuries.
- `src/items.js`: guns, magazines, balls, grenades, and bullets with travel time, ricochet and penetration.
- `src/fx.js`, `src/audio.js`, `src/post.js`: blood and debris, synthesised sound, colour grade.
- `src/map.js`, `src/bot.js`: the level, its navigation grid, and the bots.
- `src/main.js`: rounds, input, camera, main loop.

## Tests

With Playwright and Chromium available, this boots the game headless and checks balance, reloading, grabbing, wounds, doors and full bot rounds:

```bash
node test/all.mjs
```

## Third-party code

`vendor/` holds [three.js](https://threejs.org) (MIT) and [Rapier](https://rapier.rs) (Apache 2.0).
