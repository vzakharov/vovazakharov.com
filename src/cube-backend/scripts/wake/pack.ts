import { rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { Creature } from '@/cube/features/happenings';
import {
  STIRS_BEFORE,
  type WithDrawing,
} from '@/cube/pages/cube/index.node-safe';

import { SERVERLESS, written } from '../lib/artifact';
import type { Shown } from './nights';
import { wakingOf } from './waking';

import { painted } from '@/cube/scripts/lib/painted';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { bundleStyledEntry, inline } from '@/scene/scripts/lib/bundle';

const SOURCES = path.join(REPO_ROOT, 'src/cube-backend/scripts/wake');

const pictureOf = (name: string): string => `${name}.webp`;

/**
 * Writes to `out` the page of `creatures`, each beside the drawing it climbs
 * out of, whose links open the game on the preview `slot`; tells what it shows.
 */
export async function packed(
  slot: string,
  creatures: ReadonlyArray<Creature & WithDrawing>,
  out: string,
): Promise<Shown> {
  const host = `${slot}.vovazakharov.com`;
  const wakings = await Promise.all(
    creatures.map(async (creature) =>
      wakingOf(creature, {
        game: `https://${host}/cube`,
        picture: pictureOf(creature.name),
      }),
    ),
  );
  const shown = { stirs: STIRS_BEFORE, host, wakings };
  const pictures = await painted(creatures, {
    type: 'image/webp',
    pixels: 0.8,
  });
  const entry = `import ${JSON.stringify(path.join(SOURCES, 'page.ts'))};`;
  const { script, style } = await bundleStyledEntry(entry, {
    define: SERVERLESS,
  });
  // No picture of a creature the page shows no longer is published with it.
  await rm(out, { recursive: true, force: true });
  await written(
    SOURCES,
    `<script id="shown" type="application/json">${inline(JSON.stringify(shown))}</script>
<script>${inline(script)}</script>`,
    style,
    out,
  );
  await Promise.all(
    pictures.map(async ({ name, picture }) =>
      writeFile(path.join(out, pictureOf(name)), picture),
    ),
  );
  return shown;
}
