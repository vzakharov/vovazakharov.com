/**
 * Has a preview slot's world hang a copy of the drawing of every creature in
 * `CREATURES` that was made in another world, so that it can climb out there
 * too, and takes down the copies no creature here climbs out of. A copy says
 * nothing of whose it is. The creatures that go without are said, with why.
 *
 *   WORLD=preview2 CUBE_SECRET=… pnpm adopt:drawings
 *
 * `CUBE_SECRET` is the previews' own, so `.github/workflows/preview.yml` runs
 * this, once the slot's server is this branch's.
 */
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import {
  backendOf,
  drawingPathOf,
  LEDGER_PATH,
  STROKES,
} from '@/cube/shared/backend-protocol';
import { CREATURES } from '@/cube/features/happenings';

import type { Tending } from '@/cube-backend/shared/tending';

import { adoptingIn, wallsOf } from './lib/adopt-drawings';
import { sent, told } from './lib/tend-drawing';

import { say } from '@/kernel/scripts/lib/say';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const { WORLD, CUBE_SECRET } = z
  .object({ WORLD: z.string(), CUBE_SECRET: z.string().min(1) })
  .parse(process.env);

/** Has this world do `tending`. */
const tends = async (tending: Tending): Promise<void> =>
  sent(backendOf(WORLD), CUBE_SECRET, tending, new Date());

const worlds = new Set([WORLD, ...CREATURES.map(({ hangsIn }) => hangsIn)]);
const walls = new Map(
  await Promise.all(
    [...worlds].map(
      async (world) =>
        [world, wallsOf(await told(backendOf(world), LEDGER_PATH))] as const,
    ),
  ),
);
const { copying, dropping, missing } = adoptingIn(WORLD, CREATURES, (world) => {
  const known = walls.get(world);
  if (known === undefined) throw new Error(`The walls of ${world} are unread`);
  return known;
});

await inTurn(dropping, async ({ room, seq }) => {
  await tends({ room, seq, adopted: null });
  say(`Taken down in ${room}: no creature here climbs out of it`);
});
await inTurn(copying, async ({ creature, original, seq }) => {
  const { hangsIn: from, restroom: room, pinnedAt } = creature;
  const strokes = STROKES.parse(
    await told(backendOf(from), drawingPathOf(room)),
  );
  const adopted = { ...pick(original, 'redrawn'), from, pinnedAt, strokes };
  await tends({ room, seq, adopted });
  say(`Hung in ${room}, from ${from}: what ${creature.name} climbs out of`);
});
for (const { creature, why } of missing)
  say(`Without its drawing here: ${creature.name}, since ${why}`);
