import type {
  DurableObjectState,
  ResponseInit,
  WebSocketPair as Pair,
} from '@cloudflare/workers-types/index.ts';
import { drizzle } from 'drizzle-orm/durable-sqlite';
import { migrate } from 'drizzle-orm/durable-sqlite/migrator';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { LEDGER_PATH } from '@/cube/shared/backend-protocol';
import { themeOf } from '@/cube/entities/theme';
import type { Setting } from '@/cube/entities/world';
import { matchboxIn } from '@/cube/features/decor';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { errorFields, logger } from '@/cube-backend/shared/log';
import { beingsIn, sensed } from '@/cube-backend/features/beings';

import { RETIRED_MARKS, RETIRED_PATH } from './asked';
import migrations from './migrations/migrations';
import { admit } from './socket';
import { waker } from './waker';
import { World } from './world';

declare const WebSocketPair: typeof Pair;

/** The Worker's bindings the object reads. */
const ENV = z.object({
  CUBE_SECRET: z.string().min(32),
  /** `preview` where the world is one to try things in. */
  WORLD: z.string().optional(),
});

/** The object's logger, which names no account. */
const LOG = logger(console, { object: 'cube' });

const failed = (error: unknown): void => {
  LOG.error('failed', errorFields(error));
};

/** Whether a matchbox lies among what stands in `setting`'s room, as the page draws it. */
const hasMatchbox = (setting: Setting): boolean =>
  matchboxIn(setting, themeOf(setting.room.n).decor) !== null;

/** The world, once its tables are migrated, and what wakes it. */
type Awake = { world: World; waking: ReturnType<typeof waker> };

/**
 * The one object holding the world every player shares. Its sockets do not
 * hibernate: a restart drops them and who was where together, and what lasts
 * is in its SQL.
 */
export class LiveCube {
  /** A migration that failed fails each request. */
  readonly #awake: Promise<Awake>;

  constructor(state: DurableObjectState, env: unknown) {
    const { CUBE_SECRET: secret, WORLD: kind } = ENV.parse(env);
    const { storage } = state;
    this.#awake = state.blockConcurrencyWhile(async () => {
      const db = drizzle(storage);
      await migrate(db, migrations);
      const waking = waker(storage, await storage.getAlarm(), failed);
      const world = new World({
        db,
        secret,
        beings: beingsIn(await sensed(showerIn, SHOWER_FLOOR)),
        hasMatchbox,
        givesFreely: kind === 'preview',
        log: LOG,
        clock: () => Date.now(),
        ...pick(waking, 'wake'),
      });
      world.tick();
      return { world, waking };
    });
  }

  /** The runtime's call when the alarm rings, made again where it throws. */
  async alarm(): Promise<void> {
    const { world, waking } = await this.#awake;
    waking.rang();
    world.tick();
  }

  async fetch(request: Request): Promise<Response> {
    const { world } = await this.#awake;
    const { pathname } = new URL(request.url);
    if (pathname === LEDGER_PATH) return Response.json(world.entries());
    if (pathname === RETIRED_PATH) {
      world.retire(RETIRED_MARKS.parse(await request.json()));
      return new Response(null, { status: 204 });
    }
    const { 0: client, 1: socket } = new WebSocketPair();
    socket.accept();
    admit(socket, world, LOG);
    const upgrade = { status: 101, webSocket: client } satisfies ResponseInit;
    return new Response(null, upgrade);
  }
}
