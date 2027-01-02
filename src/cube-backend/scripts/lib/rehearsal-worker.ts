/**
 * The cube's Worker as every rehearsal runs it on this machine: the deployed
 * one, on a clock it is told. No `wrangler.jsonc` names it, so no deploy carries
 * it.
 */
import type { DurableObjectState } from '@cloudflare/workers-types/index.ts';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { Account as Saved } from '@/cube-backend/entities/account';
import { worker } from '@/cube-backend/app/api';
import { LiveCube as Live } from '@/cube-backend/app/live';

import { REHEARSAL_PATH, rehearsalClockSchema } from './rehearsal-clock';
import { toldClock } from './told-clock';

const clock = toldClock();
Date.now = clock.now;
Object.assign(globalThis, pick(clock, 'setTimeout', 'clearTimeout'));

/** `state` whose alarm is set and read by `clock`. */
function onClock(state: DurableObjectState): DurableObjectState {
  const { storage } = state;
  const [set, get] = [
    storage.setAlarm.bind(storage),
    storage.getAlarm.bind(storage),
  ];
  storage.setAlarm = async (at) => set(clock.realAt(Number(at)));
  storage.getAlarm = async () => {
    const at = await get();
    return at === null ? null : clock.worldAt(at);
  };
  return state;
}

/** The beings' rows, each one's life the JSON it is kept as. */
const rowsSchema = z.array(z.object({ life: z.string() }));

export class LiveCube extends Live {
  readonly #sql: DurableObjectState['storage']['sql'];

  constructor(state: DurableObjectState, env: unknown) {
    super(onClock(state), env);
    this.#sql = state.storage.sql;
  }

  override async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname !== REHEARSAL_PATH) {
      return super.fetch(request);
    }
    clock.tell(rehearsalClockSchema.parse(await request.json()));
    await this.alarm();
    const rows = this.#sql.exec('SELECT life FROM being').toArray();
    const lives = rowsSchema.parse(rows).map(({ life }) => life);
    return new Response(`[${lives.join(',')}]`);
  }
}

type Env = Parameters<typeof worker.fetch>[1];

/** The deployed account, under the name the config binds. */
export class Account extends Saved {}

const rehearsed = {
  fetch: async (request: Request, env: Env) =>
    new URL(request.url).pathname === REHEARSAL_PATH
      ? env.LIVE.getByName('cube').fetch(request.url, {
          method: 'POST',
          body: await request.text(),
        })
      : worker.fetch(request, env),
};

export default rehearsed;
