import type { WithDb } from '@/cube-backend/shared/sql';

import type { Senses } from '../../course';
import { rowsIn } from '../../rows/index.no-browser';
import { type Beings, beingsOf, type Doing } from './beings';

/** What the world hands its beings: what it does for them, and the SQL they keep their rows in. */
export type Reach = Doing & WithDb;

/** The beings of a world that hands them its `Reach`, knowing it by `senses`. */
export const beingsIn =
  (senses: Senses) =>
  ({ db, ...doing }: Reach): Beings =>
    beingsOf({ ...doing, senses, rows: rowsIn(db) });
