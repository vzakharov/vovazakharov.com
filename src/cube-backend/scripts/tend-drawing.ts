/**
 * Does something to one drawing pinned in a restroom of the cube, or takes it
 * back, with no build and no deploy: every open page hears of it at once.
 *
 *   BACKEND=<url> CUBE_SECRET=… ROOM=20/3/3 ASK=hide pnpm tend:drawing
 *
 * `ASK` is one of:
 *
 * - `retire`: it hangs still, and nothing comes out of it, so its player gets
 *   back the cubles held for what was to;
 * - `hide`: the same, and nobody is shown it, though its restroom stays taken;
 * - `let-be`: neither of the two, though what was given back stays so;
 * - `redraw`: `STROKES`, the JSON of a sheet's strokes, hang in place of its
 *   player's own, which nobody is shown from then on;
 * - `undo-redraw`: its player's own hang again.
 *
 * `PINNED_AT`, the `at` of its receipt in the ledger, has it refuse any other
 * drawing that hangs there by now. `CUBE_SECRET` is the server's own, so this
 * runs in `.github/workflows/cube-drawing.yml`, which holds it.
 */
import { z } from 'zod';

import { tended } from './lib/tend-drawing';

import { say } from '@/kernel/scripts/lib/say';

const { BACKEND, CUBE_SECRET, ROOM, ASK, PINNED_AT, STROKES } = z
  .object({
    BACKEND: z.url(),
    CUBE_SECRET: z.string().min(1),
    ROOM: z.string(),
    ASK: z.string(),
    PINNED_AT: z.string().optional(),
    STROKES: z.string().optional(),
  })
  .parse(process.env);

await tended(
  BACKEND,
  CUBE_SECRET,
  { room: ROOM, ask: ASK, pinnedAt: PINNED_AT, strokes: STROKES },
  new Date(),
);
say(`Done: ${ASK} the drawing in ${ROOM}`);
