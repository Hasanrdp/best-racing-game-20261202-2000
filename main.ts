// Harborlight Grand Prix — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library, exactly as the
// kit's starter does. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The dossier this program writes is pinned below: after building, the
// program hashes its own dossier.json and refuses to print a success line
// unless the hash matches the pin. If the game changes, run once, read the
// printed hash, and update the pin — the check then guards the hand-in
// against a silent change in what the judge reads.

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Pinned by the build: sha256 and byte count of the dossier this program
// writes for the finished game. Filled in after the first verified run.
const EXPECTED_DOSSIER_SHA256 = '58a44cd1c41501cb70f639b9a7b02a5caeb28bebcf80c89e46a347fb537c7e1d';
const EXPECTED_DOSSIER_BYTES = 445073;

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

let dossier;
try {
  dossier = buildDossier(out, caps);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exit(1);
  }
  throw err;
}

writeFileSync(join(out, 'dossier.json'), dossier);
const bytes = Buffer.byteLength(dossier, 'utf8');
const sha256 = createHash('sha256').update(dossier, 'utf8').digest('hex');

if (EXPECTED_DOSSIER_SHA256 !== 'PENDING') {
  if (sha256 !== EXPECTED_DOSSIER_SHA256 || bytes !== EXPECTED_DOSSIER_BYTES) {
    console.error(
      `main.ts: dossier changed: got sha256 ${sha256} (${bytes} bytes), ` +
        `expected ${EXPECTED_DOSSIER_SHA256} (${EXPECTED_DOSSIER_BYTES} bytes). ` +
        `Update the pin if the game changed on purpose.`,
    );
    process.exit(1);
  }
}

console.log(`dossier.json: ${bytes} bytes, sha256 ${sha256}`);
console.log('hand-in ready: game/, screenshots/ and dossier.json written to ' + out);
