import { z } from 'zod';

import {
  commandSchema,
  filmingSchema,
  movementSchema,
  seatingSchema,
} from '@/cube/shared/backend-protocol';
import type { PinnedThere } from '@/cube/entities/ledger';

import type { Serving } from '@/cube-backend/shared/session';
import type { WithDb } from '@/cube-backend/shared/sql';
import type { Beings } from '@/cube-backend/features/beings';
import type { Reach } from '@/cube-backend/features/beings/index.no-browser';
import type { Rules } from '@/cube-backend/features/orders';

/** What a page says over its socket, pings aside. */
export const saidSchema = z.union([
  commandSchema,
  movementSchema,
  filmingSchema,
  seatingSchema,
]);

/** The world's time, in milliseconds since the epoch. */
export type WithClock = { clock: () => number };

/** What a world is stood up with. */
export type WorldParts = Rules &
  Serving &
  WithDb &
  WithClock & {
    beings: (reach: Reach) => Beings;
    /** Every creature made, by the drawing it climbs out of. */
    creatures: readonly PinnedThere[];
    /** Has `call` run at an instant, or never, in place of what was asked before. */
    wake: (at: number | null, call: () => void) => void;
  };
