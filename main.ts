// main.ts — Sigilfall entry hand-in (Node 22+, standard library only).
// Copies this repo's game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR, default /output) and writes dossier.json there with
// the vendored make.fun library, under the scorer's caps. Running it twice
// produces byte-identical output: the copy is verbatim and buildDossier is
// a pure function of the copied tree.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps: 160 KiB of dossier text, at most 4 screenshots of
// 256 KiB each, and the game tree limits. Only text_max_bytes shapes the
// bytes; the rest make buildDossier refuse what the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Sigilfall: dossier.json written (${dossier.length} bytes) to ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Sigilfall: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
