/**
 * The cube's Worker as every rehearsal runs it on this machine: the deployed
 * one, on a clock it is told. No `wrangler.jsonc` names it, so no deploy carries
 * it.
 */
import type { DurableObjectState } from '@cloudflare/workers-types/index.ts';
import { drizzle } from 'drizzle-orm/durable-sqlite';
import { z } from 'zod';

import { Account as Saved } from '@/cube-backend/entities/account';
import { ledgerIn } from '@/cube-backend/entities/ledger';
import { worker } from '@/cube-backend/app/api';
import { LiveCube as Live } from '@/cube-backend/app/live';

import {
  readAt,
  REHEARSAL_PATH,
  type RehearsalClock,
  rehearsalClockSchema,
} from './rehearsal-clock';
import { rehearsedWokenSchema, WOKEN_PATH } from './rehearsal-woken';

const realNow = Date.now.bind(Date);
let clock: RehearsalClock = { real: 0, world: 0, rate: 1 };
Date.now = () => readAt(clock, realNow());

/** The machine's instant at which `clock` reads `at`; one that stands still never comes to it. */
const realAt = (at: number): number =>
  clock.rate === 0
    ? realNow() + 3_600_000
    : clock.real + (at - clock.world) / clock.rate;

/** What a timer set by `clock` calls, and when. */
type Due = { call: () => void; due: number };
/** One that waits, and the machine's timer that stands in for it. */
type Timer = Due & { armed: ReturnType<typeof setTimeout> };

const timers = new Map<number, Timer>();
const [arm, disarm] = [
  globalThis.setTimeout.bind(globalThis),
  globalThis.clearTimeout.bind(globalThis),
];
let timed = 0;

/** Has `timer` go off when `clock` comes to its instant. */
const armed = (id: number, { call, due }: Due): Timer['armed'] =>
  arm(
    () => {
      timers.delete(id);
      call();
    },
    Math.max(0, realAt(due) - realNow()),
  );

/** Timers by `clock`, so a socket is given as long to speak as its page takes. */
Object.assign(globalThis, {
  setTimeout: (call: () => void, ms = 0): number => {
    timed += 1;
    const timer = { call, due: Date.now() + ms };
    timers.set(timed, { ...timer, armed: armed(timed, timer) });
    return timed;
  },
  clearTimeout: (id?: number): void => {
    const timer = id === undefined ? undefined : timers.get(id);
    if (id === undefined || timer === undefined) return;
    disarm(timer.armed);
    timers.delete(id);
  },
});

/** Sets `clock` to `next`, and every timer that waits by it. */
function reset(next: RehearsalClock): void {
  clock = next;
  for (const [id, timer] of timers) {
    disarm(timer.armed);
    timer.armed = armed(id, timer);
  }
}

/** `state` whose alarm is set and read by `clock`. */
function onClock(state: DurableObjectState): DurableObjectState {
  const { storage } = state;
  const [set, get] = [
    storage.setAlarm.bind(storage),
    storage.getAlarm.bind(storage),
  ];
  storage.setAlarm = async (at) => set(realAt(Number(at)));
  storage.getAlarm = async () => {
    const at = await get();
    return at === null ? null : readAt(clock, at);
  };
  return state;
}

/** The beings' rows, each one's life the JSON it is kept as. */
const rowsSchema = z.array(z.object({ life: z.string() }));

export class LiveCube extends Live {
  readonly #sql: DurableObjectState['storage']['sql'];
  readonly #ledger: ReturnType<typeof ledgerIn>;

  constructor(state: DurableObjectState, env: unknown) {
    super(onClock(state), env);
    this.#sql = state.storage.sql;
    this.#ledger = ledgerIn(drizzle(state.storage));
  }

  override async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === WOKEN_PATH) return this.#wake(await request.json());
    if (pathname !== REHEARSAL_PATH) return super.fetch(request);
    reset(rehearsalClockSchema.parse(await request.json()));
    await this.alarm();
    const rows = this.#sql.exec('SELECT life FROM being').toArray();
    const lives = rowsSchema.parse(rows).map(({ life }) => life);
    return new Response(`[${lives.join(',')}]`);
  }

  /** Has a player's creature come alive, which their next page to open hears of. */
  #wake(said: unknown): Response {
    const { creature, account, isPushed } = rehearsedWokenSchema.parse(said);
    this.#ledger.keepWoken(creature, account, Date.now());
    if (isPushed) {
      this.#ledger.keepPushed(creature, Date.now());
      this.#ledger.keepShown(creature);
    }
    return new Response();
  }
}

type Env = Parameters<typeof worker.fetch>[1];

/** The deployed account, under the name the config binds. */
export class Account extends Saved {}

const rehearsed = {
  fetch: async (request: Request, env: Env) =>
    [REHEARSAL_PATH, WOKEN_PATH].includes(new URL(request.url).pathname)
      ? env.LIVE.getByName('cube').fetch(request.url, {
          method: 'POST',
          body: await request.text(),
        })
      : worker.fetch(request, env),
};

export default rehearsed;
