/**
 * Takes the screenshots the paper on this game is illustrated with: moments of
 * races the game's own bot plays, on a bare background and in the colours of the
 * paper's plots, light and dark, with the lettering in the paper's font.
 *
 *   pnpm shoot:tsim
 *
 * The same code takes the same pictures, so run it again when the game's look or
 * rules change, look at what it wrote, and render the paper anew. It needs the
 * TeX installation `pnpm content:tex` needs, for the font.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

import type { Still } from './lib/stills';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { dataUrlBytes, drawInPage } from '@/scene/scripts/lib/drawn-page';

const SHOTS_DIR = path.join(REPO_ROOT, 'research/spiking-race/shots');
const PAGE_DIR = path.join(REPO_ROOT, 'tmp/shoot-tsim');

/** The cuts of the paper's font the picture's lettering is set in, as CSS asks for them. */
const FACES = [
  { file: 'lmroman10-regular.otf', weight: '500', style: 'normal' },
  { file: 'lmroman10-bold.otf', weight: '700', style: 'normal' },
  { file: 'lmroman10-italic.otf', weight: '500', style: 'italic' },
];

const stillsSchema: z.ZodType<Still[]> = z.array(
  z.object({ name: z.string(), light: z.string(), dark: z.string() }),
);

const ENTRY = `import { takeStills } from '@/tsim-demo/scripts/lib/stills';
const faces = ${JSON.stringify(FACES)}.map(({ file, weight, style }) =>
  new FontFace('Paper', 'url(/' + file + ')', { weight, style }).load());
Promise.all(faces).then((loaded) => {
  for (const face of loaded) document.fonts.add(face);
  Object.assign(globalThis, { drawn: takeStills('Paper') });
});
`;

fs.mkdirSync(PAGE_DIR, { recursive: true });
for (const { file } of FACES) {
  const found = execFileSync('kpsewhich', [file], { encoding: 'utf8' }).trim();
  fs.copyFileSync(found, path.join(PAGE_DIR, file));
}
const stills = await drawInPage(ENTRY, PAGE_DIR, stillsSchema);
fs.mkdirSync(SHOTS_DIR, { recursive: true });
for (const { name, light, dark } of stills) {
  for (const [scheme, png] of Object.entries({ light, dark })) {
    const file = path.join(SHOTS_DIR, `${name}.${scheme}.png`);
    fs.writeFileSync(file, dataUrlBytes(png));
    process.stdout.write(`${path.relative(REPO_ROOT, file)}\n`);
  }
}
