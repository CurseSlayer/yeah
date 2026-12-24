# Routine Entry

A physics sandbox and shooter for the browser, in the spirit of *Garry's Mod* and its *Z-City* addon, with the wobbly bodies and two free hands of *Standard Procedures* and *Sub Rosa*. Spawn anything from a menu, go limp on purpose, and patch people up organ by organ. It plays alone against bots or online with friends. Models and textures are generated in code, the guns are invented, and the sounds are public-domain recordings; no code or assets are taken from those games.

## Play

There is no build step. With [Node.js](https://nodejs.org) 18 or newer:

```bash
npm install
```

```bash
npm start
```

Then go to <http://localhost:8000> in a desktop browser. Opening `index.html` directly from disk does not work, because browsers block modules on `file://`. GitHub Pages can also host it as it is.

## Play online

Up to eight people share a game. One picks a mode and **Host for friends**, and gets a five-letter code; the others pick **Join a game** and type it. In every mode but the sandbox, bots fill the empty places and a new player takes over a bot. The host's browser runs the bots and the rounds, so the game ends when the host leaves.

How the players reach each other depends on where the page comes from:

| Where | How | Good to know |
| --- | --- | --- |
| `npm start` | Through the server, over a WebSocket | On one network, friends open `http://<your computer's address>:8000`. Over the internet, put it on any host that runs Node |
| A static host such as GitHub Pages | Directly between browsers, over WebRTC | A public [PeerJS](https://peerjs.com) broker introduces the players. The players and the broker can see each other's IP addresses, and some strict networks block it |
| A claude.ai artifact | Through the page's own room | The page has to be shared with the other players first |

Each player's computer decides what happens to their own body, so there is no protection against cheating. Play with people you know.

## Modes

- **Sandbox**: `Q` opens the spawn menu with props, every weapon, medicine, balls and people (dummies, enemies, friends, civilians, bodies). `Z` undoes. Alone, you can also turn on invulnerability, endless ammunition, slow motion and low gravity.
- **Homicide**: eight strangers in the works. One is a murderer with a knife, one has a revolver, and nobody is told who. Shoot an innocent and you drop the gun.
- **Raid**: 4 against 4, first to three rounds. Play either side.
- **Hostage**: find the captive, cut them loose, walk them to the van.

## Controls

| Key | What it does |
| --- | --- |
| LMB / RMB | Right hand / left hand. With a weapon: fire or swing, or aim if the hand is on the foregrip. Empty: tap to punch, hold to reach and grab. Holding something: hold and release to throw |
| R | Magazine out, new one, in. Hold to do the whole reload |
| F | Rack the action, pump, work the bolt or lever, close the gun |
| 1, 2, 3, 4 | Long gun, pistol, blade, grenade |
| X, N, B | Swap hands, drop, single or automatic fire |
| WASD, Shift, C, Space | Move, run, crouch, jump |
| Alt with A or D | Lean |
| G | Go limp, or get up again. At a run it is a dive. While down you can shoot, wriggle, and pull yourself along with your hands |
| V | Kick |
| H | Treat your worst injury |
| Tab | Body screen: vital signs, injuries, and everything in your medical pouch. Also works on the person in front of you |
| E | Help the person in front of you: bandage, CPR, cut loose, cuff |
| T | Shout for surrender |
| Wheel | Extend a reaching arm, or move what the tractor beam holds |
| Q, Z, K | Sandbox: spawn menu, undo, new body |
| P or Esc | Pause |

## Health

There is no health bar. A bullet or blade follows a line through the body, and whatever it passes through is hurt: brain, heart, lungs, liver, stomach, intestines, windpipe, spine, arteries and bones. From then on it is a matter of rates.

- **Blood** leaves through open wounds, faster from an artery, and unseen from organs. Low blood means low pressure, a racing pulse, fainting, and in the end a stopped heart.
- **Oxygen** falls when a lung is punctured and slowly collapses, when the windpipe is hit, or with too much morphine.
- **Pain** brings shock and can knock you out. Adrenaline hides some of it for a while.
- **Broken bones** make you limp, crawl or drop things. A cut spine takes your legs, a broken neck takes everything.

| Item | Use |
| --- | --- |
| Bandage | Closes a wound; an open artery takes two |
| Tourniquet | Stops all bleeding from one arm or leg |
| Splint | Makes a broken limb usable |
| Chest needle | Lets the air out of a collapsed lung |
| Clotting shot, blood bag | For bleeding inside, and for blood already lost |
| Painkillers, morphine | For pain. Two doses of morphine stop the breathing |
| Adrenaline, CPR | Wakes people, and restarts or stands in for a stopped heart |

The numbers are tuned for a game. This is not medical advice.

## Guns

All 22 are made up, with ordinary calibres and mechanisms. Load them the way their real counterparts are loaded: magazines for most, loose rounds for the pump, bolt and lever actions, revolver and sawn-off.

| Gun | Type |
| --- | --- |
| Zarya R5 rifle | 5.6 mm, automatic, the standard issue |
| Halden C9 carbine | 5.6 mm, light, quick, red-dot sight |
| Morava M8 marksman rifle | 7.6 mm, single shots, 3x scope |
| Tundra 31 bolt rifle | 7.6 mm, five rounds, worked by hand |
| Osa 9 submachine gun | 9 mm, automatic, easy to hold |
| Shepot 9S suppressed gun | Slow 9 mm, hard to hear across the yard |
| Medved 60 machine gun | 60-round drum, heavy, slow to bring round |
| Klin 12 pump shotgun | 12 bore, six shells, pump action |
| Kalina P9 pistol | 9 mm, twelve rounds |
| Strizh machine pistol | 9 mm, automatic, hard to control one-handed |
| Bulat 44 revolver | Six heavy rounds, loaded one at a time |
| Dvoika 12 sawn-off | Two barrels, breaks open to load |
| Grom 7 battle rifle | 7.6 mm, automatic, kicks hard |
| Kestrel B5 bullpup | 5.6 mm, long barrel in a short rifle |
| Vesna P5 defence weapon | Tiny fast rounds, forty of them, almost no kick |
| Kuzma 43 submachine gun | Old, wooden, and 71 rounds in the drum |
| Grad 12A automatic shotgun | 12 bore, box magazine, one shot per pull |
| Taiga 44 lever rifle | Seven heavy pistol rounds, worked with a lever |
| Molot 12.7 heavy rifle | 12.7 mm, five rounds, goes through walls of wood |
| Berkut 50 pistol | Seven enormous rounds and a sore wrist |
| Stoyan 45 pistol | 11 mm, eight slow heavy rounds |
| Mysh 22 pocket pistol | Weak and quiet, disappears in a coat |

There are also a kitchen knife, a steel pipe and a fire axe, and in the sandbox a tractor beam that carries and freezes things.

## How it works

- `src/character.js`: 15 jointed rigid bodies per person. Two-bone IK gives each limb a target pose and limited "muscles" chase it, so bumps, recoil and wounds all disturb it. When the muscles let go, the same body becomes a ragdoll with joint limits and drag. Also stepping, balance, hands, reloading and first aid.
- `src/health.js`: organs, arteries, blood, breath, pain, consciousness and medicine.
- `src/sandbox.js`, `src/medic.js`, `src/icons.js`: the spawn menu, the body screen, and the pictures in them.
- `src/items.js`: guns, magazines, balls, grenades, and bullets with travel time, ricochet and penetration.
- `src/fx.js`, `src/audio.js`, `src/post.js`: blood and debris, sound, colour grade.
- `src/map.js`, `src/bot.js`: the level, its navigation grid, and the bots.
- `src/guns.js`, `src/props.js`: the weapons, and the furniture and junk.
- `src/net.js`, `src/links.js`, `src/puppet.js`: what is sent between players, the three ways to send it, and how other players' bodies are replayed. `server.mjs` is the web server and relay.
- `src/main.js`: rounds, input, camera, main loop.

## Tests

With Playwright and Chromium available, this boots the game headless and checks balance, reloading, grabbing, wounds, medicine, ragdolls, the menus, doors and full bot rounds:

```bash
npm test
```

This puts three browsers into one online game and checks that they agree (`LINK=room` tests the artifact room, and `LINK=peer` tests WebRTC after `npm i --no-save peer`):

```bash
node test/online.mjs
```

## Third-party work

- `vendor/` holds [three.js](https://threejs.org) (MIT), [Rapier](https://rapier.rs) (Apache 2.0) and [PeerJS](https://peerjs.com) (MIT). The server uses [ws](https://github.com/websockets/ws) (MIT).
- `sounds/` holds public-domain (CC0) recordings. [sounds/CREDITS.md](sounds/CREDITS.md) lists where each one came from. The ball, ricochets, whistle, wind and shouted words are still synthesised.
