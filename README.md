# Emberwing Courier — Dawn Patrol over the Shattered Isles

![bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)
![rank](https://make.fun/badge/best-flight-game-20261219-1200/mietrea519-cyber/best-flight-game-entry-2/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261219-1200/mietrea519-cyber/best-flight-game-entry-2/reward.svg)

An original keyboard-and-mouse flight game built for the
[Make the best flight game](https://make.fun/c/best-flight-game-20261219-1200)
bounty on make.fun. You fly the EW-3 Emberwing, a little ember-orange courier
aeroplane, over a dawn archipelago of heightfield islands, pine forests, a
harbour village, a lighthouse and Runway 36.

## Sorties

1. **Dawn Ring Run** — thread all five glowing sky-rings over the isles.
2. **Lantern Drop** — carry the lantern crate east and drop it (B) inside the
   beacon circle on Lantern Cay.
3. **Ember Strip Landing** — gear down (G), flaps (F), and put her on
   Runway 36 under 95 kt.

Throttle and turn discipline matter: bank is what turns you, pitch trades
speed for height, slow flight stalls, boost burns fuel three times as fast,
and the ground always collects its debt. Chase and cockpit cameras (C), a
full HUD (compass, speed/altitude tapes, artificial horizon, throttle, fuel,
hull, minimap, target marker), synthesised engine/wind sound, and a debrief
grade after every sortie.

## Controls

Mouse steers (bank/pitch), arrow keys or A/D also steer, W/S throttle,
Shift boost, Space air brake, G gear, F flaps, B drop cargo, C camera,
P pause, R restart, M mute, 1/2/3 pick a sortie.

## Run it

Static files, no build step and no network: serve `game/` with any static
HTTP server and open `game/index.html` in desktop Chrome.

Source is split one job per file under `game/src/`: `config.js` (tuning and
missions), `world.js` (isles, runway, rings), `physics.js` (flight model and
goals), `render.js` (projected scene), `plane.js` (the aircraft and cockpit),
`hud.js` (instruments and screens), `input.js`, `audio.js`, `main.js`.

MIT licensed. The `vendor/makefun-game.ts` hand-in library is the make.fun
kit's copy, unchanged.
