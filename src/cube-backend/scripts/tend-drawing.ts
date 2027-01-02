/**
 * Does something to one drawing pinned in a restroom of the cube, or takes it
 * back, with no build and no deploy: every open page hears of it at once.
 *
 *   WORLD=preview2 CUBE_SECRET=… ROOM=20/3/3 ASK=hide pnpm tend:drawing
 *
 * `WORLD` is `live` or a preview slot's, and `ASK` one of:
 *
 * - `hide`: a note that it has gone out hangs in its place; its restroom stays
 *   taken;
 * - `let-be`: it is shown again;
 * - `redraw`: `STROKES`, the JSON of a sheet's strokes, hang in place of its
 *   player's own, which nobody is shown from then on;
 * - `undo-redraw`: its player's own hang again;
 * - `sign`: its receipt, which names nobody, as where a creature's drawing was
 *   pinned in another world, says from then on that it is `BY` a player; or,
 *   with `BY=nobody`, names its player no more. Only one a creature climbs out
 *   of can be signed;
 * - `bring`: the drawing that hangs in that restroom of the world `FROM` hangs
 *   in that of `WORLD` too, pinned at the same moment by the same player, or
 *   `BY` another. By that restroom and that moment a creature made of it takes
 *   it for its own in either world.
 *
 * `BY` is a player who has signed in to `WORLD` or to `FROM`, by the name they
 * are shown by or by public ID. **One who never signed in to `WORLD` cannot take
 * their name off there** by deleting their data, as each world has its own
 * players: that is what `BY=nobody` is for.
 *
 * `PINNED_AT`, the `at` of its receipt in the ledger, has it refuse any other
 * drawing that hangs there by now. `CUBE_SECRET` is the server's own, so this
 * runs in `.github/workflows/cube-drawing.yml`, which holds it.
 */
import { z } from 'zod';

import { backendOf } from '@/cube/shared/backend-protocol';

import { tended } from './lib/tend-drawing';

import { say } from '@/kernel/scripts/lib/say';

const { WORLD, CUBE_SECRET, ROOM, ASK, PINNED_AT, STROKES, BY, FROM } = z
  .object({
    WORLD: z.string(),
    CUBE_SECRET: z.string().min(1),
    ROOM: z.string(),
    ASK: z.string(),
    PINNED_AT: z.string().optional(),
    STROKES: z.string().optional(),
    BY: z.string().optional(),
    FROM: z.string().optional(),
  })
  .parse(process.env);

await tended(
  backendOf(WORLD),
  CUBE_SECRET,
  {
    room: ROOM,
    ask: ASK,
    pinnedAt: PINNED_AT,
    strokes: STROKES,
    by: BY,
    from: FROM,
  },
  new Date(),
);
say(`Done: ${ASK} the drawing in ${ROOM}`);
