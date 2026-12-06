/* main.ts — FARSHORE entrypoint.
   Copies game/ and screenshots/ from this repository into the output
   directory (MAKEFUN_OUTPUT_DIR, default '/output') and writes
   dossier.json with buildDossier from vendor/makefun-game.ts.
   Node 22+, standard library only. Paths resolve relative to this file,
   never the working directory. */

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

/* Caps from the competition kit. The dossier text cap (160 KiB) is the
   literal 163840; DOSSIER_MAX_BYTES is the whole-dossier ceiling (1.5 MiB). */
const TEXT_MAX_BYTES = 163840;
const SCREENSHOT_MAX_BYTES = 256 * 1024;

function main(): void {
  mkdirSync(outDir, { recursive: true });

  const gameSrc = join(repoRoot, 'game');
  const gameDst = join(outDir, 'game');
  cpSync(gameSrc, gameDst, { recursive: true });

  const shotsSrc = join(repoRoot, 'screenshots');
  const shotsDst = join(outDir, 'screenshots');
  mkdirSync(shotsDst, { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, shotsDst, { recursive: true });
  }

  const caps: DossierCaps = {
    text_max_bytes: TEXT_MAX_BYTES,
    screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: SCREENSHOT_MAX_BYTES },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: GAME_PATH_MAX_BYTES
  };
  void DOSSIER_MAX_BYTES;
  void INDEX_HTML_MAX_BYTES;

  let dossier: string;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      const refusals = (err as unknown as { refusals?: unknown }).refusals;
      if (Array.isArray(refusals)) {
        for (const refusal of refusals) {
          process.stderr.write('dossier refusal: ' + String(refusal) + '\n');
        }
      } else {
        process.stderr.write('dossier refusal: ' + (err as Error).message + '\n');
      }
      process.exit(1);
    }
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
}

main();
