/**
 * Gives a player of the cube cubons, each good for one drawing pinned for
 * nothing, which they may pass on to anybody by a link: with no build and no
 * deploy, and an open page of theirs hears of it at once.
 *
 *   WORLD=preview2 CUBE_SECRET=… TO='Foc Muqwib' COUNT=3 RUN=1 pnpm grant:cubon
 *
 * `WORLD` is `live` or a preview slot's. `TO` is a player who has signed in at
 * least once, by the name they are shown by or, where several share that, by
 * public ID. `RUN` names the cubons, so what one run granted no other of the
 * same name grants again. `CUBE_SECRET` is the server's own, so this runs in
 * `.github/workflows/cube-cubon.yml`, which holds it.
 */
import { z } from 'zod';

import { backendOf, shownId } from '@/cube/shared/backend-protocol';

import { granted } from './lib/grant-cubon';

import { say } from '@/kernel/scripts/lib/say';

const { WORLD, CUBE_SECRET, TO, COUNT, RUN } = z
  .object({
    WORLD: z.string(),
    CUBE_SECRET: z.string().min(1),
    TO: z.string(),
    COUNT: z.string(),
    RUN: z.string(),
  })
  .parse(process.env);

const { to, cubons } = await granted(
  backendOf(WORLD),
  CUBE_SECRET,
  { to: TO, count: COUNT, run: RUN },
  new Date(),
);
say(`Granted to ${shownId(to)}, ${to}: ${cubons.join(', ')}`);
