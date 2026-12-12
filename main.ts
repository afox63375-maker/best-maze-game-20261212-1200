// The Ninth Lantern — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (game/index.html plus its ES
// modules; no build step, no library, no network request). This program copies
// game/ and screenshots/ from beside itself into the output directory and writes
// dossier.json there with buildDossier from the vendored make.fun library, so
// the judge reads exactly the screenshots and source that ship in this repo.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with `node serve.ts`, then open the printed address.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so a local run refuses exactly what the gate
// would refuse: at most 4 screenshots of 256 KiB, game/ within 993 entries
// and 48 MiB, no path under game/ over 1,000 bytes, dossier text 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  // A one-line receipt for local runs; the grader reads files, not stdout.
  const shots = existsSync(join(here, 'screenshots'))
    ? 'screenshots/ copied'
    : 'no screenshots/ directory';
  console.log(`The Ninth Lantern handed in: game/ + ${shots}, dossier.json ${dossier.length} bytes.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so a local run is where
  // a refusal is read: print the library's reason plainly and fail.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('Check screenshots/ (3-4 PNG/JPEG, each at most 256 KiB) and game/ size, then run again.');
  process.exitCode = 1;
}
