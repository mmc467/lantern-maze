# Lantern Maze — carry the light home

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/mmc467/lantern-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/mmc467/lantern-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A complete maze game for the browser, built for the make.fun "best maze game" competition. You are the keeper of a night garden: each level is a fresh stone maze, and the moon gate — your way out, marked by a mint light pillar — is sealed with vines. Gather the moon-moths scattered through the corridors to unseal it, keep your lantern oil topped up with flasks, and watch the map fill in as you explore. Every run is timed and every step is counted; beat par for three stars.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server). No build step, no network.

- **WASD / arrow keys** walk; **click any tile** to stroll there along the corridors
- **H** hint (−150 pts) — a dotted path to the nearest moth, or to the gate once it opens
- **R** new maze, **N** skip level, **M** sound on/off
- Levels grow (15×11 up to 29×17), need more moths, and braid in more loops; lantern oil burns as you walk, so a wrong turn costs light as well as time

## What's inside

- `game/` — the game: `index.html` plus ES modules split by job (`src/maze.js` generation/solving, `src/render.js` all canvas drawing, `src/audio.js` a WebAudio synth — no audio files, `src/main.js` state/input/scoring). All art is canvas paths and gradients; nothing is loaded from the network.
- `screenshots/` — four real renders (`?shot=play|start|deep|end&seed=7` stages genuine walks through the maze for reproducible shots)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the vendored kit library in `vendor/makefun-game.ts`

<sub>Built for [make.fun](https://make.fun)</sub>
