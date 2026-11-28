// Hand Skyfall Quarry in: copy the static game and its screenshots beside this file into the
// output directory, then write the dossier the judge reads with make.fun's vendored library.
// The grader runs this with /output; locally MAKEFUN_OUTPUT_DIR stands in:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });

for (const folder of ['game', 'screenshots']) {
  const from = join(here, folder);
  if (!existsSync(from)) throw new Error(`missing ${folder}/ beside main.ts`);
  const to = join(out, folder);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

// The scorer's caps, as the kit's gate.json gives them; buildDossier refuses anything over them.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`Skyfall Quarry handed in at ${out}`);
