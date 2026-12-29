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

import {
  backendOf,
  entriesSchema,
  LEDGER_PATH,
} from '@/cube/shared/backend-protocol';
import { CREATURES } from '@/cube/features/happenings';

import { waitingIn } from './lib/drawings-waiting';
import { painted } from './lib/painted';
import { shownIn, told } from './lib/told';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { say } from '@/kernel/scripts/lib/say';

const PICTURES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/waiting'),
);
const ASKED_WORLD = flag('world') ?? 'live';
const BACKEND = backendOf(ASKED_WORLD);

const { waiting, bereft } = waitingIn(
  ASKED_WORLD,
  entriesSchema.parse(await told(BACKEND, LEDGER_PATH)),
  CREATURES,
);
const sheets = await Promise.all(
  waiting.map(async ({ room, receipt, redrawn }) => ({
    restroom: room,
    pinnedAt: receipt.at,
    redrawn,
    drawing: await shownIn(BACKEND, room),
  })),
);
const pictures = await painted(sheets, { type: 'image/png', pixels: 1.6 });

fs.mkdirSync(PICTURES, { recursive: true });
say(`Waiting in the ${ASKED_WORLD} world: ${String(waiting.length)}`);
for (const { restroom, pinnedAt, redrawn, picture } of pictures) {
  const file = path.join(
    PICTURES,
    `${restroom.replaceAll('/', '-')}-${String(pinnedAt)}.png`,
  );
  fs.writeFileSync(file, picture);
  const since = redrawn === undefined ? '' : ', redrawn since';
  say(
    `restroom ${restroom}, pinned at ${String(pinnedAt)}${since}: ${path.relative(REPO_ROOT, file)}`,
  );
}
for (const { name, restroom } of bereft) {
  say(`${name} has lost its drawing in ${restroom}`);
}
