import type { TurnOf } from '@/cube/entities/world';

import type { WithDb } from '@/cube-backend/shared/sql';

import { amongBought, type Senses } from '../../course';
import { rowsIn } from '../../rows/index.no-browser';
import { type Beings, beingsOf, type Doing } from './beings';

/** What the world hands its beings: what it does for them, the turns its rooms were bought in, and the SQL they keep their rows in. */
export type Reach = Doing & WithDb & { turnOf: TurnOf };

/** The beings of a world that hands them its `Reach`, knowing it by `senses`. */
export const beingsIn =
  (senses: Senses) =>
  ({ db, turnOf, ...doing }: Reach): Beings =>
    beingsOf({
      ...doing,
      senses: amongBought(senses, turnOf),
      rows: rowsIn(db),
    });
