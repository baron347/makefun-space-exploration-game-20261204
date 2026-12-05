# VEILWARD — Chart the Far Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original space exploration game for the make.fun competition
**"Make the best space exploration game"** (best-space-exploration-game-20261204-1200).

## The game

You are the pilot of a small survey ship in Sector 7G. Eight uncharted worlds
orbit the star Helios, plus anomalies, asteroid belts, and one friendly
waystation. Survey all eight worlds, mine ferrite ore and xenocrystal, keep
your fuel and hull alive — then dock at Waystation Halcyon with the map
complete.

- **Fly:** WASD / arrow keys to thrust, or click anywhere to set a course and
  let the autopilot fly you there.
- **Survey:** press **E** near a world or anomaly to scan it (hold position
  while the scan runs). Each survey adds Data and a line to the discovery log.
- **Mine:** press **Q** near a surveyed world to extract ore or crystal.
- **Survive:** thrust burns fuel. Scoop fuel inside the ring around Helios,
  or dock at Halcyon and barter ore for fuel (**R**) and hull repairs (**T**).
  Asteroids hurt; solar flares every 90 seconds punish ships caught in the
  open — shelter behind a world.
- **Win:** survey all 8 worlds, then dock at Waystation Halcyon.
  **Lose:** hull destroyed, or stranded with no fuel and no ore to barter.

Everything is original: the names, the art (all drawn in code on a canvas),
the sounds (WebAudio bleeps, no audio files), and the rules. No network
requests — the game runs offline from static files in a desktop browser.

## Play it

Open `game/index.html` in desktop Chrome. No build step, no server needed
(though any static server works).

## Files

- `main.ts` — the make.fun entrypoint (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` via the vendored
  `vendor/makefun-game.ts` library.
- `game/` — the playable game: `index.html` plus `src/` (config, world
  simulation, renderer, input, audio, screenshot staging).
- `screenshots/` — 4 real renders of the game's own code (1280×480 JPEG).
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.

## Screenshots

The four shots are staged by the game's own autopilot (`game/src/shots.js`,
`?shot=launch|survey|mining|return&seed=7`): launch and first course,
surveying a world, mining ore and crystal, and the voyage home with most of
the sector charted. Same seed, same frames — deterministic.

## License

MIT — see `LICENSE`.
