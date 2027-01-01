/**
 * Lists the drawings pinned in the restrooms of `/cube` that nothing climbs out
 * of yet, the oldest first, and draws each to a picture as the wall has it, but
 * for the pin. A drawing is met as that picture: its strokes are printed
 * nowhere, and go to a file beside it, the module a creature made of it keeps
 * them in. Below them it names the ones pinned without a licence, which no
 * creature is made of.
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

import { waitingIn } from './lib/drawings-waiting';
import { drawnFile } from './lib/drawn-file';
import { painted } from './lib/painted';
import { shownIn, told } from './lib/told';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const PICTURES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/waiting'),
);
const ASKED_WORLD = flag('world') ?? 'live';
const BACKEND = backendOf(ASKED_WORLD);

<<<<<<< HEAD
const { waiting, bereft } = waitingIn(
  ASKED_WORLD,
  entriesSchema.parse(await told(BACKEND, LEDGER_PATH)),
  CREATURES,
=======
const { waiting, unlicensed } = waitingIn(
  entriesSchema.parse(await told(BACKEND, LEDGER_PATH)),
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
);
const sheets = await Promise.all(
  waiting.map(async ({ room, receipt, redrawn }) => ({
    restroom: room,
    pinnedAt: receipt.at,
    redrawn,
    drawing: await shownIn(BACKEND, room),
  })),
);
const pictures = await painted(sheets);

fs.mkdirSync(PICTURES, { recursive: true });
say(`Waiting in the ${ASKED_WORLD} world: ${String(waiting.length)}`);
await inTurn(pictures, async (sheet) => {
  const { restroom, pinnedAt, redrawn, picture, drawing } = sheet;
  const file = path.join(
    PICTURES,
    `${restroom.replaceAll('/', '-')}-${String(pinnedAt)}`,
  );
  fs.writeFileSync(`${file}.png`, picture);
  fs.writeFileSync(`${file}.ts`, await drawnFile('it', drawing));
  const since = redrawn === undefined ? '' : ', redrawn since';
  say(
    `restroom ${restroom}, pinned at ${String(pinnedAt)}${since}: ${path.relative(REPO_ROOT, file)}.png`,
  );
});
for (const { room } of unlicensed) say(`restroom ${room}: no licence`);
