# Routine Entry

A physics sandbox and shooter for the browser, in the spirit of *Garry's Mod* and its *Z-City* addon, with the wobbly bodies and two free hands of *Standard Procedures* and *Sub Rosa*. Spawn anything from a menu, go limp on purpose, bolt parts onto 41 guns, patch people up organ by organ, drive, or fight over a wide battlefield with drones overhead. It plays alone against bots or online with friends. Models and textures are generated in code, the guns are invented, and the sounds are public-domain recordings; no code or assets are taken from those games.

## Play

There is no build step. With [Node.js](https://nodejs.org) 18 or newer:

```bash
npm install
```

```bash
npm start
```

Then go to <http://localhost:8000> in a browser on a computer, or open `http://<your computer's address>:8000` on a phone in the same network. Opening `index.html` directly from disk does not work, because browsers block modules on `file://`. GitHub Pages can also host it as it is.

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

- **Grand battle**: up to 20 against 20 (9 against 9 on a phone, at most 12 against 12 online, and up to 28 if you ask for it under **Options**) for the Marrow Crossing, 640 by 420 metres. Two towns face each other over a river, with a bridge, two fords, a sawmill, an orchard, a fuel depot, an airfield and trenches between them, and seven flags. Everybody belongs to a squad of five with a leader, a medic, a gunner and others. See **The grand battle** below.
- **Battlefield**: 6 against 6 (4 against 4 when a phone runs the bots) over Hill 60, 320 by 230 metres of trenches, craters, woods, a village and a quarry, with five flags. Stand by one to take it. Each side has 45 lives, or 30 on a phone, and holding fewer flags drains them. Cars wait at both ends, and mortars fire for either side.
- **Sandbox**: `Q` opens the spawn menu with props, every weapon, attachments, armour, medicine, balls and people of different sizes. `Z` undoes. Alone, you can also turn on invulnerability, endless ammunition, slow motion and low gravity.
- **Homicide**: eight strangers in the works. One is a murderer with a knife, one has a revolver, and nobody is told who. Shoot an innocent and you drop the gun.
- **Raid**: 4 against 4, first to three rounds. Play either side.
- **Hostage**: find the captive, cut them loose, walk them to the van.

Every mode can be played in the afternoon, in rain or at night: see **Time and weather** in the menu. Bots see less in rain and much less in the dark, unless you shoot, smoke or show a light.

## Controls

| Key | What it does |
| --- | --- |
| LMB / RMB | Right hand / left hand. With a weapon: fire or swing, or aim if the hand is on the foregrip. Empty: tap to punch, hold to reach and grab. Holding something: hold and release to throw |
| R | Magazine out, new one, in. Hold to do the whole reload |
| F | Rack the action, pump, work the bolt or lever, close the gun, clear a jam |
| 1, 2, 3, 4, 5 | Long gun, pistol, blade, grenade, smoke grenade |
| 9 | Petrol bottle: hold the mouse button and let go to throw |
| 0 | Trip mine, on the wall, door frame or ground in front of you |
| , | Look into the magazine and count |
| X, N, B | Swap hands, drop, single or automatic fire |
| L | Laser and torch on or off |
| WASD, Shift, C, Space | Move, run, crouch, jump |
| Alt with A or D | Lean |
| G | Go limp, or get up again. At a run it is a dive. While down you can shoot, wriggle, and pull yourself along with your hands |
| V | Kick, or stab with a bayonet |
| 8 | Fire the launcher under the barrel, then load it again |
| Shift while aiming | Hold your breath |
| Wheel while aiming | Turn the power of a scope that zooms |
| J | Send up your scout drone, or go back to your own eyes |
| U | Launch an FPV drone |
| M | Battlefield and sandbox: call six mortar rounds onto the spot you are looking at |
| O | Night vision goggles |
| I | Light a cigarette, or put it out |
| Y | Slow motion, bullet time, normal speed (playing alone) |
| 7 | Shot camera: off, shots that hit somebody, every shot (playing alone) |
| 6 | X-ray of your last shot, full screen. Any key closes it |
| H | Treat your worst injury |
| Tab | Body screen: vital signs, injuries, and everything in your medical pouch. Also works on the person in front of you |
| E | Help the person in front of you: bandage, CPR, cut loose, cuff. Or get into a car, and out again |
| T | Shout for surrender |
| K | Let go, once your heart has stopped and you do not want to wait for help |
| Wheel | Extend a reaching arm, or move what the tractor beam holds |
| Q, Z | In a battle: the map, and in a grand battle orders for your squad |
| Q, Z, K | Sandbox: spawn menu, undo, new body |
| P or Esc | Pause |

### On a phone or tablet

Touch controls appear by themselves, and go away again when you use a mouse. Holding the phone on its side works best.

| Touch | What it does |
| --- | --- |
| Left side of the screen | A stick appears under your thumb. A small push strolls, past the ring runs |
| Drag anywhere else | Look. Dragging from **Fire** or **Aim** works too |
| Fire, Aim | Your right and left hand. The words change with what they hold. Tap **Aim** to stay on the sights, or hold it |
| Yellow line | The thing you can do here, such as picking up, getting in, helping or cuffing. Tap it |
| Reload | The whole reload |
| Switch, Grenade, Crouch, Jump, Kick | As they say |
| Breath, Zoom | Appear while you aim through a scope |
| Body, Spawn, Map, Menu | Body screen, spawn menu in the sandbox, map in a battle, pause |
| More | Going limp, leaning, swapping hands, smoke, orders for your squad, torch, goggles, cigarette, shouting, both drones, the mortar, slow motion, the shot camera, the last x-ray and the rest |

In a car or a drone the buttons change to match. **Options** has the look speed, the button size, and a switch for the slight slowing of the view over an enemy.

Phones draw with less detail: smaller shadows, thinner grass, simpler surfaces, no contact shadows. **Detail** under **Options** changes that, and also helps slow computers. A battle hosted with light detail is 4 against 4.

## The grand battle

- **Map** (`Q`): your side, the flags, the cars, and any enemy who has just fired or been marked by a drone.
- **Coming back**: when you die the map opens by itself. Press the number of a flag your side holds, or `0` for HQ; on a phone, tap it. Fresh people arrive in groups. This works on the ordinary battlefield too.
- **Your squad** (`Z`): press once and they come with you, look somewhere and press again and they go there and hold it, press once more and they do as they like. Online, every player leads a squad.
- **Medics** go to whoever is bleeding or out cold, you included, and patch them up.
- **The troop truck** takes eight. Squadmates nearby climb in when you do, and jump down when you stop at a flag or near the enemy.
- **The river** slows you down, and in the middle you have to swim, which takes both hands. Bullets stop at the surface, and somebody unconscious with their face under will drown. Bots cross at the bridge and the fords.

People more than about 60 metres away are moved in a simpler way to save time, and become full bodies again when you come near or hit them.

## Drones

Only players have them, and not in homicide. Your body stands where you left it while you fly, so hide first.

### Scout (`J`)

| Key | What it does |
| --- | --- |
| WASD, mouse, Shift | Fly and look, faster with Shift |
| Space / C | Up / down |
| LMB or F | Drop one of your grenades |
| RMB | Mark the people in the middle of the picture for your side |
| Wheel | Zoom |
| E | Fly itself home |

The battery lasts under two minutes and the signal fades towards 260 metres. Bots shoot at it when they notice it, and a new one takes 40 seconds.

### FPV (`U`)

A small, fast racer with a warhead tied underneath. It bursts on whatever it hits, once it is a second or so away from you, and hurts cars as well as people. It lasts 50 seconds, and the next one takes 28.

| Key | What it does |
| --- | --- |
| Mouse | Steer |
| W, S, Shift | Faster, slower, flat out |
| A, D, Space, C | Slide sideways, up and down |
| LMB | Set it off |
| E or U | Let it fall |

## Cars

There are a saloon, an open field car with a machine gun, an armoured scout car with a small cannon, and in the grand battle a troop truck. `E` gets in and out.

| Key | What it does |
| --- | --- |
| WASD, Space | Drive, handbrake |
| X | Change seat |
| V | See the car from outside |
| L | Headlights |
| LMB | Fire, in the gunner's seat |

A friend nearby takes the gun while you drive. Rifles do little to the scout car: use the rocket launcher, the 12.7, grenades or an FPV drone.

## Smoke, mortars and cigarettes

- **Smoke** hides people from bots as well as from you, for about half a minute. You carry two.
- **Mortar**: the first round takes six seconds to come down, and the next call takes over a minute. Bots on both sides call them too, on people who stay in one place.
- **Cigarettes** steady the hands and the nerves for a while, cost a little breath, and glow in the dark.

## Fire and trip mines

- **Fire**: a petrol bottle (`9`, two each) or the flamethrower leaves burning ground for a while. People who touch it catch fire, drop things and fall about. Roll on the ground (`G`) or get into water to put yourself out; rain helps. Burns hurt for good.
- **Trip mines** (`0`, two each) arm after two seconds and show a thin red light. They go off when somebody else walks through it, or when they are shot or caught in an explosion.

## Health

There is no health bar, and **people die only when their brain does**. A bullet or blade follows a line through the body, and whatever it passes through is hurt: brain and brain stem, eyes, windpipe, heart, lungs, diaphragm, liver, stomach, spleen, kidneys, intestines, bladder, spine, big veins, arteries and ribs. From then on it is a matter of rates.

- **The brain** lives on blood flow and oxygen. When the heart stops, people faint within seconds and the brain starts to go some seconds later; bring the heart back in time and they live, less whatever died. A bullet can destroy it at once. Even a head that has come off has some seconds left. The body's clock runs about six times faster than a real one.
- **The heart** pumps litres a minute against the resistance of the vessels, which gives the pressure on the body screen. It can flutter, stop, or be squeezed by blood collecting round it.
- **Warmth** falls with blood loss, cold weather and the river. Cold blood clots badly.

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

## Bodies, faces and armour

- **Size**: everybody has their own height and build. Heavy people are harder to knock down and bleed out more slowly, but run and turn slowly. Choose your own under **Body and armour**.
- **Uniforms**: fourteen, from field green and tiger stripe to winter white, old wool and a hired hand's own clothes. Pick yours on the same page, or wear what your side wears. Each side draws a different one for every battle, and medics, gunners and the rest carry the kit of their trade.
- **Running** tires you, and faster under heavy armour. Out of breath you run slowly and aim badly until you have rested.
- **Faces** show pain, fear, effort, a knock on the head, blood loss and death. Eyes swell shut, and blood comes up from a punctured lung.
- **Wounds** change the body's shape: bullets leave a round, scraped hole going in and a torn one coming out. Look into it and you see what lies there: skin, fat, muscle running along the limb, one bone in an upper arm or thigh and two in a forearm or shin, ribs in the chest, gut in the belly. A shot skull cracks and opens where the round came out and otherwise keeps its shape; only clubs, boots and blasts cave it in. The size of each comes from the joules the round left on its way. Heads, arms, legs, hands and ribs can be broken right in and stay on. They come off only when far more than that arrives at once: a 12.7 round through the neck or a limb, a bomb going off within arm's length, or several blows of the axe. No single shot to the head from any gun takes it off. Now and then an arm or a leg is left **hanging by a thread**, a strip of skin and a few sinews: it swings, it is no use, it bleeds badly, and another hit or a good pull has it off. **Options** has a setting for less gore, or none.
- **Pieces of a head** can be shot away while the rest keeps its shape. Every place on a skull remembers the joules let loose in it, and at about 1,500 that part breaks off: one 7.6 mm or 12.7 round, two 5.6 mm, close buckshot, or four or five pistol rounds in the same spot. Rounds spread round the head do not add up. The opening shows jagged bone with loose splinters, and what is left inside, and how much of the brain went with it decides whether somebody can still be saved.
- **Broken bone** is jagged wherever it shows: at the ends of lost limbs, in deep wounds and round a skull.
- **Grenades** take hands, feet, arms and legs off within about a metre, the nearest first, and leave others hanging. Lying down or a step or two back makes all the difference.
- **Being hit** makes people jerk away from the shot and lose their aim. A moment later the free hand goes to the wound, which slows the bleeding but takes that hand off the gun. Open arteries spurt with the heartbeat, weaker as the blood runs low.
- **Armour** has a strength in joules, see below, and every hit takes some of it away. The blocks next to your body show roughly how many are left. A stopped round still hurts, and two in the same spot get through sooner. Pick up a vest or helmet to wear it; the old one drops.

| Armour | Stops | Hits | Weight |
| --- | --- | --- | --- |
| Soft vest | Pistols, buckshot, knives | 5 | 2.6 kg |
| Plate carrier | Rifles, front and back only | 4 | 7.5 kg |
| Heavy armour | Hunting rifles, sides and groin too | 7 | 13 kg |
| Steel helmet | Weak pistol rounds | 2 | 1.3 kg |
| Ballistic helmet | Pistols and magnums | 3 | 1.6 kg |
| Visor helmet | The same and a little more, face too | 4 | 3.4 kg |

Glancing or weak hits use up less than a whole one, and hard ones more. The hits are for the kind of round the piece was made for.

## Small things that make it real

- **Clothes** soak up blood. A stain starts at the hole, spreads while the wound bleeds, runs down to the belt and the trousers, and dries brown in a minute and a half. Exit wounds spatter whoever stands behind, and close shots splash the shooter, their hands and their gun. Vests, helmets and gloves stain too. The gore setting turns this off.
- **Mud and water.** Lying down, crawling and nearby explosions leave dirt on people. Rain and rivers wash them, wet cloth is darker and heavier, and it dries slowly.
- **Scopes** that point at you glint in daylight, from about 30 metres away.
- **Flares** light up the ground below them at night, for both sides.
- **Eyes** need some seconds to get used to the dark when you go indoors, and a moment to get used to the sun when you come out. At night a muzzle flash or an explosion spoils your night sight for a while. **Eyes get used to light and dark** under **Options** turns this off.
- **Blood** dries and darkens in a minute and a half. Until then it is slippery to run on. Rain washes it away, and somebody bleeding who is dragged or crawls leaves a smear.
- **Knocked out** by a blow to the head, people's arms go stiff for a few seconds. A person whose heart has stopped may still gasp now and then. That is not breathing: they need help.
- **Cold air** shows everybody's breath, which can give a hiding place away.
- **Firing** close to dry ground throws up dust.

- **Rain** stops at roofs, car roofs and bridges. It drips from the edges, and puddles fill outside.
- **The dead** go limp and drop where they are. Only a big explosion throws anybody.
- **Places** look lived in: furniture, washing lines, posters, pipes, litter, leaves, trench boards and abandoned stoves. Strip lights can be shot out, and birds go up when somebody fires.

## The arithmetic of a shot

The sums are in [`src/ballistics.js`](src/ballistics.js). The formulas are the usual published ones; the strengths of some materials are fitted so that well-known results come out right.

- **Energy** is half the mass times the speed squared. The rifle's 4 g at 780 m/s is about 1,200 J, the pistol's 8 g at 330 m/s about 440 J, the 12.7 about 15,500 J.
- **In the air** a round loses speed by the standard G1 and G7 drag curves, for the temperature of the day, and drops as it goes. Sound arrives at the speed of sound, so far shots are seen before they are heard.
- **Wind** pushes a round by how much longer it takes than it would without air. It is weaker near the ground, comes in gusts, and also moves grenades, rockets, balls, smoke, rain and drones. The arrow at the top left shows where it blows. Bots allow for it, not perfectly. **Wind** in the menu sets it, and in the sandbox there is a slider.
- **Armour**: hard plates by thickness, calibre, weight and angle (de Marre), woven aramid by energy per area (Cunniff). The round either has more joules than that or it is stopped, and if it gets through it goes on with what is left.
- **Walls, doors, cars and everything else** slow a round by their density and strength along the thickness it really has to cross. It stops inside, comes out slower, or skips off if it strikes flat enough. The rifle goes through a thin brick wall but not a thick one; the pistol goes through a door but not through any brick.
- **In the body** a round turns over, flattens or breaks up, and the joules it leaves behind make the wound.
- **Explosions** have a pressure wave (it hurts ears, then lungs, then everything) and hundreds of splinters, each with its own speed and its own chance to be stopped by a vest.
- **You**: the kick of a gun comes from its bullet, powder and weight. The kilos you carry slow you down and tire you. Falls count by their energy. Barrels heat up and scatter. Loud shots leave your ears ringing, less so under a good helmet.

**Shot figures** show all this for your last round. They are on in the sandbox, and **Options** can turn them on everywhere or off.

## Guns

All 61 are made up, with ordinary calibres and mechanisms. Load them the way their real counterparts are loaded: magazines for most, loose rounds for the pump, bolt and lever actions, revolver and sawn-off.

| Gun | Type |
| --- | --- |
| Zarya R5 rifle | 5.6 mm, automatic, the standard issue |
| Halden C9 carbine | 5.6 mm, light, quick, takes any sight |
| Morava M8 marksman rifle | 7.6 mm, single shots, usually with a scope |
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
| Halden K7 short carbine | 5.6 mm with hardly any barrel: loud and quick through doors |
| Sokol B3 burst rifle | 5.6 mm, three rounds for every pull |
| Shershen 9 machine pistol | 9 mm at eighteen rounds a second |
| Kirpich 45 submachine gun | 11 mm, slow and heavy |
| Kaban 76 belt machine gun | 7.6 mm, a hundred rounds in a box |
| Belka 22 small-bore rifle | Nearly silent, nearly harmless |
| Dubrava 12 double shotgun | Two long barrels, breaks open to load |
| Tuman 40 grenade launcher | One round that bursts where it lands |
| Rys 38 short revolver | Five rounds and two inches of barrel |
| Orlov 44 self-loader | 7.6 mm, eight rounds as fast as you can pull |
| Kolibri 6 target rifle | 6.5 mm on a metal frame, very straight |
| Medved 56 squad gun | 5.6 mm, eighty rounds, light enough to run with |
| Shakal 9 night carbine | Slow heavy 9 mm with the suppressor built in |
| Baraban 12 street gun | 12 bore, twelve shells in a clockwork drum |
| Truba 9 submachine gun | 9 mm, a pipe with a magazine in its side |
| Halden P17 pistol | 9 mm, seventeen rounds |
| Pchela 45 derringer | Two barrels, breaks open to load |
| Tuman 6 rotary launcher | Six 40 mm rounds, loaded one by one |
| Grom 84 rocket launcher | For vehicles. Hurts whoever stands behind you |
| Halden X68 rifle | 6.8 mm at high pressure: more punch than the standard issue, and more kick |
| Kestrel K8 marksman bullpup | 7.6 mm, a full-length barrel in a short rifle |
| Lipa 91 infantry rifle | 7.6 mm steel core, five rounds, worked by hand. A century old |
| Molot S12 heavy self-loader | 12.7 mm without working a bolt. Very heavy |
| Tishina 12 quiet rifle | Slow, heavy 12.7 mm that arrives almost unheard |
| Tarelka 47 pan machine gun | 7.6 mm, 47 rounds in a flat pan on top |
| Ulitka 9 submachine gun | 9 mm, rounds in a spiral tube under the barrel |
| Kabluk 12 twin-tube shotgun | 12 bore, two tubes of shells side by side |
| Lisa 57 pistol | 5.7 mm darts, flat and fast |
| Marta 96 pistol | 7.6 mm, magazine in front of the trigger |
| Kuvalda 50 long revolver | Five 12.7 mm rounds. Use both hands |
| Raketa 26 flare pistol | Hangs a light over the field for half a minute |
| Skat X2 stun gun | Two darts on wires. Both must hit, and plates stop them |
| Liana 76 belt machine gun | 7.6 mm at a thousand rounds a minute, the belt hanging free |
| Tur 127 heavy machine gun | 12.7 mm from a belt. Meant for a tripod, so lie down with it |
| Slon 20 anti-tank rifle | 20 mm, five rounds, nineteen kilos |
| Malina 45S silenced gun | Slow 11 mm, automatic and quiet |
| Kvartet 45 four-barrel pistol | Four barrels, breaks open to load |
| Drema 5 dart pistol | One sleeping dart. They drop some seconds later, alive |
| Zarya 3 flamethrower | Burning petrol, about twenty metres of it, and the wind counts |

Each gun has its own list of attachments, because what fits a carbine with rails does not fit an old wooden rifle or a pistol. Choose them on the **Guns** page or in the sandbox's spawn menu. Each one changes the numbers and the model.

- **Sights**: red dot, tube dot, mini dot, holographic, open reflex, ghost ring, 2x, an old 2.5x, 4x, a 4x with chevrons, and scopes that turn from 1 to 6, 3 to 9 or 5 to 15.
- **Muzzle**: long and short suppressors, brake, compensator, flash hider, slant cut, blast tube, long barrel. A **bayonet** stabs with `V`. On shotguns a choke, a **duckbill** that lays the shot out flat, and a **breaching tube** that blows a door in when pressed against it.
- **Under the barrel**: upright, angled and stub grips, hand stop, bipod, and a **grenade launcher** (`8` fires, `8` again loads).
- **Side**: laser, torch, both, an **infrared laser** that only night vision shows, a **range finder** that also says how far the bullet will drop and drift, a shell holder and a cheek rest.
- **Magazine**: extended, a pull tab for quicker changes, or a drum.

Sights work like real ones. The dot of a red dot or holographic sight stays on the target even when your eye is off centre. Only the glass of a scope magnifies, and it goes dark at the edge when your eye is out of line.

**Jams.** Now and then a self-loading gun fails to feed. A clean, cool one does it about once in 2,500 rounds. A barrel at 300 °C, soot, a swim in the river, or holding a rifle in one hand make it far more likely. `F` or `R` clears it. Revolvers and anything you pump or work by hand never jam. **Guns jamming** under **Options** can be set to never, rarely or more often, and bots have the same trouble.

**Belts.** The belts of machine guns are loose rounds in links. They swing when the gun moves, climb one place into the gun with every shot while links and cases fly out, and get shorter at the end until nothing is left. To reload, the lid goes up, the new belt is laid in, and the lid is slapped down.

**Counting.** `,` takes the magazine out for a look and tells you exactly what is in it.

**Tracers.** One round in four from a machine gun's belt or drum glows, and so do the last three in a rifle magazine, which tells you it is nearly empty.

**A rest.** Lay the gun on a wall, a sandbag or a window sill while aiming and it sways and kicks less.

There are also a kitchen knife, a steel pipe and a fire axe, and in the sandbox a tractor beam that carries and freezes things.

## Bots

Both sides use the same rules. They fire from cover and hide again, pin people down while others go round the side, pull back when hurt, patch themselves up, throw grenades and run from yours. Near misses spoil their aim.

They seldom give up. It takes a gun in the face with nothing left to answer it, or being badly hurt, alone and out of ammunition at once, and more than half never do. **Giving up** under **Options** turns it off or makes it more common. Do not shoot people who have: cuff them with `E`.

Once in a while a soldier who is down and badly hurt, with enemies on top of them and none of their own near, pulls the pin of a last grenade and holds on to it. You are warned if you are close, and have about three seconds to get away. **Last grenades** under **Options** turns it off or makes it more common.

**Holes** in walls, doors, crates, cars and armour are as big as the sums say, for each material: a clean punched ring in steel, splinters along the grain in wood, a crater with a loosened rim in brick and concrete, a star of cracks in glass. A round that gets through leaves a second, wider hole on the far side. Holes in things that move go with them.

## Slow motion, shot camera and x-ray

- **Slow motion** (`Y`) runs the world at a quarter of its speed, and **bullet time** at three hundredths, slow enough to see each bullet cross a room with the shock wave it drags along. The bullet still does exactly what it would have done at full speed.
- **The shot camera** (`7`) rides with your round from the muzzle, stops the clock when it strikes, shows the x-ray, and then the wound, or the hole and its far side. It is off until you turn it on. Any key skips it.
- **The x-ray** opens in the corner whenever you hit something, and `6` shows the last one full screen. It draws the path through each layer in turn: walls and objects cut open, armour plate and fabric, then bones and organs. Beside each stands what it needed, what it was hit with, whether it held, and what was left. In a body, the pale bubble is the hollow the round throws open for a moment, and organs on the way are named, in red if they are badly hurt.

Time can only be slowed when you play alone. Online the corner x-ray still works. **Options** has a setting for each.

## How it works

- `src/character.js`: 15 jointed rigid bodies per person. Two-bone IK gives each limb a target pose and limited "muscles" chase it, so bumps, recoil and wounds all disturb it. When the muscles let go, the same body becomes a ragdoll with joint limits and drag. Also stepping, balance, hands, reloading and first aid.
- `src/health.js`: organs, arteries, blood, breath, pain, consciousness and medicine.
- `src/charmesh.js`, `src/face.js`, `src/wounds.js`, `src/breach.js`, `src/bone.js`, `src/armor.js`: what people look like, their expressions, the damage done to them, and what they wear.
- `src/attach.js`, `src/parts.js`, `src/bench.js`: gun attachments, their models, and the menu pages for guns and bodies.
- `src/sandbox.js`, `src/medic.js`, `src/icons.js`: the spawn menu, the body screen, and the pictures in them.
- `src/soak.js`: blood, mud and water in cloth. `src/tools.js`: the under-barrel launcher, bayonet, stun gun, flares, range finder and scope glint.
- `src/items.js`: guns, magazines, balls, grenades, and bullets with travel time, ricochet and penetration.
- `src/holes.js`: bullet holes, drawn with depth. `src/anatomy.js`: skeleton, organs and bullets as shapes. `src/xray.js`: the cut-open picture of a shot. `src/cinema.js`: slow motion, visible bullets and the shot camera.
- `src/fx.js`, `src/audio.js`, `src/post.js`: blood and debris, sound, colour grade.
- `src/map.js`, `src/bot.js`: the level, its navigation grid, and the bots.
- `src/dress.js`: everything small that makes the maps look used, and the birds. `src/cover.js`: what the rain can and cannot reach.
- `src/fire.js`: petrol, fire and trip mines. `src/feed.js`: belts.
- `src/field.js`, `src/front.js`, `src/battle.js`: the two battlefields, and their flags, squads, lives and reinforcements. `src/distant.js`: the simpler way of moving people who are far away. `src/staff.js`: the map and orders.
- `src/uniforms.js`: camouflage, hats and kit.
- `src/tactics.js`: how the bots use cover, flank, throw grenades and give up.
- `src/optics.js`: lenses, reticles and magnification. `src/drone.js`: both drones. `src/vehicles.js`: the cars. `src/gadgets.js`: smoke, mortars, cigarettes and night vision.
- `src/guns.js`, `src/gunmodels.js`, `src/gunkit.js`, `src/gundetail.js`: what the weapons do, and their models down to the engraving. `src/props.js`: furniture and junk.
- `src/mesh.js`, `src/surface.js`, `src/sky.js`: the modelling kit, the shader that gives cloth, steel, wood, paint and skin their grain and wear, and the sky, rain and night.
- `src/lod.js`: draws far things with fewer triangles. If the game still runs slowly, `pace()` in `src/main.js` softens the picture until it runs smoothly.
- `src/net.js`, `src/links.js`, `src/puppet.js`: what is sent between players, the three ways to send it, and how other players' bodies are replayed. `server.mjs` is the web server and relay.
- `src/touch.js`: the stick, buttons and prompts for phones. Most of them press the same keys a keyboard would.
- `src/main.js`: rounds, input, camera, main loop.

## Tests

With Playwright and Chromium available, this boots the game headless and checks balance, reloading, grabbing, wounds, medicine, ragdolls, bullet holes, the x-ray, the shot camera, the menus, doors, touch controls on a pretend phone, and full bot rounds:

```bash
npm test
```

This puts three browsers into one online game and checks that they agree (`LINK=room` tests the artifact room, and `LINK=peer` tests WebRTC after `npm i --no-save peer`):

```bash
node test/online.mjs            # PART=1, 2 or 3 runs a third of it; LINK=relay, room or peer picks the connection
```

## Third-party work

- `vendor/` holds [three.js](https://threejs.org) (MIT), [Rapier](https://rapier.rs) (Apache 2.0) and [PeerJS](https://peerjs.com) (MIT). The server uses [ws](https://github.com/websockets/ws) (MIT).
- `sounds/` holds public-domain (CC0) recordings. [sounds/CREDITS.md](sounds/CREDITS.md) lists where each one came from. The ball, ricochets, whistle, wind and shouted words are still synthesised.
