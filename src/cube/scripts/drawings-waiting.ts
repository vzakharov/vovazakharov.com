/**
 * Lists the drawings pinned in the restrooms of `/cube` that nothing has been
 * made of, the oldest first, and draws each to a picture as the wall has it,
 * but for the pin. A drawing is met as that picture: its strokes are printed
 * nowhere. Below them it lists the creatures whose drawing hangs no more.
 *
 *   pnpm drawings:waiting                  # the live world's, to tmp/cube/waiting/
 *   pnpm drawings:waiting --world preview  # those of a preview slot's world
 *   pnpm drawings:waiting --out <dir>      # pictures there instead
 */
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

import {
  backendOf,
  type Drawing,
  drawingPathOf,
  ENTRIES,
  JOTTED_ON,
  LEDGER_PATH,
  STROKES,
} from '@/cube/shared/backend-protocol';
import { CREATURES } from '@/cube/features/happenings';

import { waitingIn } from './lib/drawings-waiting';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { say } from '@/kernel/scripts/lib/say';
import { drawInPage, pngOf } from '@/scene/scripts/lib/drawn-page';

const TMP = path.join(REPO_ROOT, 'tmp/cube');
const PICTURES = path.resolve(flag('out') ?? path.join(TMP, 'waiting'));
const ASKED_WORLD = flag('world') ?? 'live';
const BACKEND = backendOf(ASKED_WORLD);

/** How many pixels a picture has to one unit of a sheet. */
const PIXELS = 1.6;

/** The page's entry: each of `sheets` painted, their PNGs left for the script to take. */
const painting = (
  sheets: ReadonlyArray<{ room: string; drawing: Drawing }>,
): string => `import { drawInk, drawSheet } from '@/cube/pages/cube/index.node-safe';
const pictures = ${JSON.stringify(sheets)}.map(({ room, drawing }) => {
  const canvas = document.createElement('canvas');
  canvas.width = ${String(JOTTED_ON.wide * PIXELS)};
  canvas.height = ${String(JOTTED_ON.tall * PIXELS)};
  const context = canvas.getContext('2d');
  drawSheet(context, canvas, room);
  drawInk(context, drawing, canvas);
  return canvas.toDataURL('image/png');
});
Object.assign(globalThis, { drawn: pictures });
`;

async function told(at: string): Promise<unknown> {
  const answer = await fetch(`${BACKEND}${at}`);
  if (!answer.ok) throw new Error(`${at} answered ${String(answer.status)}`);
  return answer.json();
}

const { waiting, bereft } = waitingIn(
  ASKED_WORLD,
  ENTRIES.parse(await told(LEDGER_PATH)),
  CREATURES,
);
const sheets = await Promise.all(
  waiting.map(async ({ room }) => ({
    room,
    drawing: STROKES.parse(await told(drawingPathOf(room))),
  })),
);
const pictures =
  sheets.length === 0
    ? []
    : await drawInPage(
        painting(sheets),
        path.join(TMP, 'waiting-page'),
        z.array(z.string()),
        // Of the game's page only its pens are run, and none of its workers.
        {
          define: { 'process.env': '{}' },
          logOverride: { 'empty-import-meta': 'silent' },
        },
      );

fs.mkdirSync(PICTURES, { recursive: true });
say(`Waiting in the ${ASKED_WORLD} world: ${String(waiting.length)}`);
for (const [nth, { room, receipt, redrawn }] of waiting.entries()) {
  const file = path.join(
    PICTURES,
    `${room.replaceAll('/', '-')}-${String(receipt.at)}.png`,
  );
  fs.writeFileSync(file, pngOf(pictures[nth] ?? ''));
  const since = redrawn === undefined ? '' : ', redrawn since';
  say(
    `restroom ${room}, pinned at ${String(receipt.at)}${since}: ${path.relative(REPO_ROOT, file)}`,
  );
}
for (const { folder, restroom } of bereft) {
  say(`creatures/${folder} has lost its drawing in ${restroom}`);
}
