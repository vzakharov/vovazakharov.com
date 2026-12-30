import type {
  DurableObjectState,
  ResponseInit,
  WebSocketPair as Pair,
} from '@cloudflare/workers-types/index.ts';
import { drizzle } from 'drizzle-orm/durable-sqlite';
import { migrate } from 'drizzle-orm/durable-sqlite/migrator';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { SECRET } from '@/backend/shared/auth';
import { errorFields, logger } from '@/backend/shared/log';

import {
  claimOf,
  CUBON_PATH,
  DRAWING_PATH,
  drawingRoomOf,
  LEDGER_PATH,
  RESET_PATH,
} from '@/cube/shared/backend-protocol';
import { planted, type Setting } from '@/cube/entities/world';
import { CREATURES } from '@/cube/features/creatures';
import { lyingIn, penLyingIn, welcomeIn } from '@/cube/features/decor';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { GRANTING } from '@/cube-backend/shared/cubons';
import { TENDING } from '@/cube-backend/shared/tending';
import { sensed } from '@/cube-backend/features/beings';
import { beingsIn } from '@/cube-backend/features/beings/index.no-browser';

import {
  FORGOTTEN,
  FORGOTTEN_PATH,
  GRANTED_PATH,
  PREVIEW,
  TENDED_PATH,
} from './asked';
import migrations from './migrations/migrations';
import { admit } from './socket';
import { waker } from './waker';
import { World } from './world';

declare const WebSocketPair: typeof Pair;

/** The Worker's bindings the object reads. */
const ENV = z.object({
  CUBE_SECRET: SECRET,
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

/**
 * The one object holding the world every player shares. Its sockets do not
 * hibernate: a restart drops them and who was where together, and what lasts
 * is in its SQL.
 */
export class LiveCube {
  readonly #state: DurableObjectState;
  readonly #secret: string;
  readonly #isPreview: boolean;
  /** A migration that failed fails each request. */
  #awake: Promise<Awake>;

  constructor(state: DurableObjectState, env: unknown) {
    const { CUBE_SECRET: secret, WORLD: kind } = ENV.parse(env);
    this.#state = state;
    this.#secret = secret;
    this.#isPreview = kind === PREVIEW;
    this.#awake = state.blockConcurrencyWhile(async () => this.#wake());
  }

  async #wake(): Promise<Awake> {
    const { storage } = this.#state;
    const db = drizzle(storage);
    await migrate(db, migrations);
    const waking = waker(storage, await storage.getAlarm(), failed);
    const welcome = await welcomeIn(planted);
    const findIn = (setting: Setting) => lyingIn(setting, welcome);
    const world = new World({
      db,
      secret: this.#secret,
      beings: beingsIn(sensed(showerIn, SHOWER_FLOOR)),
      lyingIn: findIn,
      penIn: (setting) => penLyingIn(setting, findIn(setting), welcome),
      isPreview: this.#isPreview,
      creatures: CREATURES,
      log: LOG,
      clock: () => Date.now(),
      ...pick(waking, 'wake'),
    });
    world.tick();
    return { world, waking };
  }

  /**
   * Forgets all that was ever done in the world. Its pages lose their sockets,
   * and go on showing what they knew until they are loaded again.
   */
  async #reset(): Promise<void> {
    const { world, waking } = await this.#awake;
    world.disperse();
    // Last, since everybody's leaving had the beings look round.
    waking.wake(null, nothing);
    this.#awake = this.#state.blockConcurrencyWhile(async () => {
      await this.#state.storage.deleteAll();
      return this.#wake();
    });
    await this.#awake;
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
    if (pathname === DRAWING_PATH)
      return Response.json(world.drawnIn(drawingRoomOf(request.url)));
    if (pathname === TENDED_PATH)
      return Response.json(world.tend(TENDING.parse(await request.json())));
    if (pathname === GRANTED_PATH)
      return Response.json(
        world.cubons.grant(GRANTING.parse(await request.json())),
      );
    if (pathname === CUBON_PATH)
      return Response.json(await world.cubons.claimable(claimOf(request.url)));
    if (pathname === FORGOTTEN_PATH) {
      const { marks, account } = FORGOTTEN.parse(await request.json());
      world.forget(marks, account);
      return new Response(null, { status: 204 });
    }
    if (pathname === RESET_PATH && this.#isPreview) {
      await this.#reset();
      return new Response(null, { status: 204 });
    }
    const { 0: client, 1: socket } = new WebSocketPair();
    socket.accept();
    admit(socket, world, LOG);
    const upgrade = { status: 101, webSocket: client } satisfies ResponseInit;
    return new Response(null, upgrade);
  }
}
