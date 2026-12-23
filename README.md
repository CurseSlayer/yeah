# Routine Entry

A first-person physics shooter for the browser, in the spirit of *Standard Procedures* and *Sub Rosa*. Every person is a simulated body on wobbly legs, each mouse button works one hand, guns are reloaded by hand, and limbs break, bleed and come off. It plays alone against bots or online with friends. Models and textures are generated in code, the guns are invented, and the sounds are public-domain recordings; nothing is taken from those games.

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

Up to eight people share a game. One picks **Host a game** and gets a five-letter code; the others pick **Join a game** and type it. Everybody else on the field is a bot, and a new player takes a bot's place. The host's browser runs the bots and the rounds, so the game ends when the host leaves.

How the players reach each other depends on where the page comes from:

| Where | How | Good to know |
| --- | --- | --- |
| `npm start` | Through the server, over a WebSocket | On one network, friends open `http://<your computer's address>:8000`. Over the internet, put it on any host that runs Node |
| A static host such as GitHub Pages | Directly between browsers, over WebRTC | A public [PeerJS](https://peerjs.com) broker introduces the players. The players and the broker can see each other's IP addresses, and some strict networks block it |
| A claude.ai artifact | Through the page's own room | The page has to be shared with the other players first |

Each player's computer decides what happens to their own body, so there is no protection against cheating. Play with people you know.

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
| 4, 5, K | Ball yard only: ball, dummy (offline), respawn |
| P or Esc | Pause |

## Guns

All twelve are made up, with ordinary calibres and mechanisms. Load them the way their real counterparts are loaded: magazines for most, loose rounds for the pump, bolt action, revolver and sawn-off.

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

## How it works

- `src/character.js`: 15 jointed rigid bodies per person. Two-bone IK gives each limb a target pose and limited "muscles" chase it, so bumps, recoil and wounds all disturb it. Also stepping, balance, hands, reloading and injuries.
- `src/items.js`: guns, magazines, balls, grenades, and bullets with travel time, ricochet and penetration.
- `src/fx.js`, `src/audio.js`, `src/post.js`: blood and debris, sound, colour grade.
- `src/map.js`, `src/bot.js`: the level, its navigation grid, and the bots.
- `src/guns.js`: the twelve guns.
- `src/net.js`, `src/links.js`, `src/puppet.js`: what is sent between players, the three ways to send it, and how other players' bodies are replayed. `server.mjs` is the web server and relay.
- `src/main.js`: rounds, input, camera, main loop.

## Tests

With Playwright and Chromium available, this boots the game headless and checks balance, reloading, grabbing, wounds, doors and full bot rounds:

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
