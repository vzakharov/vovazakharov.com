import type {
  DurableObjectState,
  ResponseInit,
  WebSocketPair as Pair,
} from '@cloudflare/workers-types/index.ts';
import { drizzle } from 'drizzle-orm/durable-sqlite';
import { migrate } from 'drizzle-orm/durable-sqlite/migrator';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { secretSchema } from '@/backend/shared/auth';
import { errorFields, logger } from '@/backend/shared/log';

import {
  browserSchema,
  claimOf,
  CUBON_PATH,
  DRAWING_PATH,
  drawingRoomOf,
  LEDGER_PATH,
  RESET_PATH,
  SHOWN_PATH,
} from '@/cube/shared/backend-protocol';
import { planted, type Setting } from '@/cube/entities/world';
import { CREATURES } from '@/cube/features/creatures';
import { lyingIn, penLyingIn, welcomeIn } from '@/cube/features/decor';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { grantingSchema } from '@/cube-backend/shared/cubon-seals';
import { tendingSchema } from '@/cube-backend/shared/tending';
import { pusherBy } from '@/cube-backend/shared/web-push';
import { pushKeyIn } from '@/cube-backend/entities/ledger';
import { sensed } from '@/cube-backend/features/beings';
import { beingsIn } from '@/cube-backend/features/beings/index.no-browser';
import { migrations, World } from '@/cube-backend/widgets/world';

import {
  FORGOTTEN_PATH,
  forgottenSchema,
  GRANTED_PATH,
  PREVIEW,
  TENDED_PATH,
} from './asked';
import { admit } from './socket';
import { waker } from './waker';

declare const WebSocketPair: typeof Pair;

/** The Worker's bindings the object reads. */
const envSchema = z.object({
  CUBE_SECRET: secretSchema,
  WORLD: z.string().optional(),
});

/** The object's logger, which names no account. */
const LOG = logger(console, { object: 'cube' });

const failed = (error: unknown): void => {
  LOG.error('failed', errorFields(error));
};

const nothing = (): void => {
  // Never called.
};

/** The world, once its tables are migrated, and what wakes it. */
type Awake = { world: World; waking: ReturnType<typeof waker> };

const clock = (): number => Date.now();

/**
 * The one object holding the world every player shares. Its sockets do not
 * hibernate: a restart drops them and who was where together, and what lasts
 * is in its SQL.
 */
export class LiveCube {
  readonly #state: DurableObjectState;
  readonly #secret: string;
  readonly #isPreview: boolean;
  #woken: Promise<PromiseSettledResult<Awake>>;

  constructor(state: DurableObjectState, env: unknown) {
    const { CUBE_SECRET: secret, WORLD: kind } = envSchema.parse(env);
    this.#state = state;
    this.#secret = secret;
    this.#isPreview = kind === PREVIEW;
    this.#woken = state.blockConcurrencyWhile(async () => this.#rouse());
  }

  /**
   * A world that cannot be woken, as when a migration fails, takes the object
   * down, for the runtime to start over at the next request. A preview's stays
   * up, for `#reset` to mend: its tables may be of another branch's making,
   * which no start over changes.
   */
  async #rouse(): Promise<PromiseSettledResult<Awake>> {
    const [woken] = await Promise.allSettled([this.#wake()]);
    if (woken.status === 'rejected' && !this.#isPreview) throw woken.reason;
    return woken;
  }

  /** The world awake; throws what kept it from waking. */
  async #awake(): Promise<Awake> {
    const woken = await this.#woken;
    if (woken.status === 'rejected') throw woken.reason;
    return woken.value;
  }

  async #wake(): Promise<Awake> {
    const { storage } = this.#state;
    const db = drizzle(storage);
    await migrate(db, migrations);
    const waking = waker(storage, await storage.getAlarm(), failed);
    const welcome = await welcomeIn(planted);
    const findIn = (setting: Setting) => lyingIn(setting, welcome);
    const key = await pushKeyIn({ db });
    const world = new World({
      db,
      secret: this.#secret,
      beings: beingsIn(sensed(showerIn, SHOWER_FLOOR)),
      lyingIn: findIn,
      penIn: (setting) => penLyingIn(setting, findIn(setting), welcome),
      isPreview: this.#isPreview,
      creatures: CREATURES,
      log: LOG,
      clock,
      push: await pusherBy(key, clock),
      pushKey: key.publicKey,
      ...pick(waking, 'wake'),
    });
    world.tick();
    return { world, waking };
  }

  /**
   * Forgets all that was ever done in the world, one that could not be woken
   * included. Its pages lose their sockets, and go on showing what they knew
   * until they are loaded again.
   */
  async #reset(): Promise<void> {
    const woken = await this.#woken;
    if (woken.status === 'fulfilled') {
      const { world, waking } = woken.value;
      world.disperse();
      // Last, since everybody's leaving had the beings look round.
      waking.wake(null, nothing);
    }
    this.#woken = this.#state.blockConcurrencyWhile(async () => {
      await this.#state.storage.deleteAll();
      return this.#rouse();
    });
    await this.#awake();
  }

  /** The runtime's call when the alarm rings, made again where it throws. */
  async alarm(): Promise<void> {
    const { world, waking } = await this.#awake();
    waking.rang();
    world.tick();
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    // Before the world is asked for, which is what a reset may have to mend.
    if (pathname === RESET_PATH && this.#isPreview) {
      await this.#reset();
      return new Response(null, { status: 204 });
    }
    const { world } = await this.#awake();
    if (pathname === LEDGER_PATH) return Response.json(world.entries());
    if (pathname === DRAWING_PATH)
      return Response.json(world.drawnIn(drawingRoomOf(request.url)));
    if (pathname === TENDED_PATH)
      return Response.json(
        world.tend(tendingSchema.parse(await request.json())),
      );
    if (pathname === GRANTED_PATH)
      return Response.json(
        world.cubons.grant(grantingSchema.parse(await request.json())),
      );
    if (pathname === CUBON_PATH)
      return Response.json(await world.cubons.claimable(claimOf(request.url)));
    if (pathname === SHOWN_PATH) {
      world.shown(browserSchema.parse(await request.json()).endpoint);
      return new Response(null, { status: 204 });
    }
    if (pathname === FORGOTTEN_PATH) {
      const { marks, account } = forgottenSchema.parse(await request.json());
      world.forget(marks, account);
      return new Response(null, { status: 204 });
    }
    const { 0: client, 1: socket } = new WebSocketPair();
    socket.accept();
    admit(socket, world, LOG);
    const upgrade = { status: 101, webSocket: client } satisfies ResponseInit;
    return new Response(null, upgrade);
  }
}
