# FARSHORE — Chart the Seven Shores

![Best space exploration game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Ryukein19/space-game-20261207/rank.svg)
![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Ryukein19/space-game-20261207/reward.svg)

An entry for the [best space exploration game competition](https://make.fun/bounty/best-space-exploration-game-20261204-1200) on make.fun.

Fly the seed-ship *Farshore* across the Meridian Deep, land the rover
*Tidewalker* on seven strange shores, and gather the samples that will let a
lost people plant a new home. Chart all seven worlds, recover the Old Charts
from Cindral, survey the listening hollow Nadir, and bring the harvest home
to Havenlight Station before the growing season ends.

## How to play

Open `game/index.html` in desktop Chrome — it plays offline, no network
requests, no build step.

- **W / ↑** — thrust · **A / D or ← / →** — turn the ship, drive the rover
- **Click** a world, station or point in space — plot an autopilot course
  (the leg cost in fuel is shown before you commit)
- **E (hold)** — scan a nearby world · sample at a rover flag · scoop gas
  at Ysolde · survey Nadir
- **F** — land the rover · launch back to orbit
- **R** — trade at Havenlight (refuel, repair, sell, upgrades) · restart
  when a run ends
- **B** — refine 2 Deep Ice into 5 fuel · **V** — patch hull with 1 ore
- **M** — minimap zoom · **N** — mute · **P / Esc** — pause · **H** — help

## The game

- **Two scales:** fly the ship between worlds, then land the rover and drive
  it across dunes, ice ridges, lava flats and broken towers to sample sites.
- **A real economy:** fuel, hull, credits and a 12-slot hold. Scanning pays,
  selling pays, contracts pay — and every leg costs its distance in leagues,
  so one tank can never do the whole circuit. Refuel at Havenlight or refine
  Deep Ice from Ostra.
- **A growing season, not a doomsday clock:** 14 Sols. After Sol 14 fuel
  prices double and contracts stop paying — but you can still win.
- **A Shorekeeper's log** that reads like a gardener's journal, and an Atlas
  that tracks every shore from uncharted to sampled.
- **Win:** chart 7/7, recover the Old Charts, survey Nadir, return home.
  **Lose:** run dry away from home, or lose the hull.

## Deterministic screenshots

The game reads `?shot=start|play|discover|end&seed=N` and renders an exact,
reproducible state (seed 7 for the submitted shots). Screenshots in
`screenshots/` are real renders of the game's own code, taken at 1280×720.

## Structure

- `game/index.html` — the page: canvas, no external loads
- `game/src/config.js` — constants, tuning numbers, seeded random, state
- `game/src/world.js` — the Meridian Deep: system layout, charting, scooping
- `game/src/economy.js` — fuel, hull, credits, cargo, contracts, upgrades
- `game/src/log.js` — the Shorekeeper's log
- `game/src/ship.js` — ship physics, autopilot, hazards, scanning
- `game/src/rover.js` — surface view: terrain, driving, sampling
- `game/src/render.js` — all drawing: planets, ship, rover, HUD, overlays
- `game/src/audio.js` — generated bleeps (WebAudio, no files)
- `game/src/shots.js` — the deterministic screenshot states
- `game/src/input.js` — keyboard + mouse
- `game/src/main.js` — boot, game loop, state machine, self-test

## License

MIT — see `LICENSE`.
