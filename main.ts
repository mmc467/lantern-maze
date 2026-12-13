// Lantern Maze — make.fun hand-in program (Node 22, standard library only).
// The game is the static site under game/ (index.html plus ES modules, no
// build step, no network). This program copies game/ and screenshots/ to
// /output and writes /output/dossier.json with the kit's vendored
// buildDossier, exactly as the competition's gate will rebuild it.
// Locally:  MAKEFUN_OUTPUT_DIR=/tmp/lantern-out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's own caps, so a local run refuses what the scorer would refuse:
// at most 4 screenshots of 256 KiB, at most 993 entries / 48 MiB under game/.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log('Lantern Maze handed in: game/, screenshots/ and dossier.json written to ' + out);
