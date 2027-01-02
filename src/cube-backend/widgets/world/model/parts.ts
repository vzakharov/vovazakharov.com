import type { Creature } from '@/cube/features/creatures';

import type { Serving } from '@/cube-backend/shared/session';
import type { WithDb } from '@/cube-backend/shared/sql';
import type { Pushed } from '@/cube-backend/shared/web-push';
import type { Beings } from '@/cube-backend/features/beings';
import type { Reach } from '@/cube-backend/features/beings/index.no-browser';
import type { Rules } from '@/cube-backend/features/orders';

/** The world's time, in milliseconds since the epoch. */
export type WithClock = { clock: () => number };

/** The public half of the key pushes are signed by, in base64url. */
export type WithPushKey = { pushKey: string };

/** How a browser is told something while no page of it is open. */
type Pushing = WithPushKey & {
  /** Has the service of `endpoint` wake its browser, if it is back within so many `seconds`. */
  push: (endpoint: string, seconds: number) => Promise<Pushed>;
};

/** What a world is stood up with. */
export type WorldParts = Rules &
  Serving &
  WithDb &
  WithClock &
  Pushing & {
    beings: (reach: Reach) => Beings;
    creatures: readonly Creature[];
    /** Has `call` run at an instant, or never, in place of what was asked before. */
    wake: (at: number | null, call: () => void) => void;
  };
