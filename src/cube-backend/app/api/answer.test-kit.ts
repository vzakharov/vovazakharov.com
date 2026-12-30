import { logger } from '@/backend/shared/log';
import { recorder } from '@/backend/shared/log/index.test-only';

<<<<<<< ours
import { base64url, sessionSchema } from '@/cube/shared/backend-protocol';
=======
import {
  base64url,
  SESSION_PATH,
  sessionSchema,
} from '@/cube/shared/backend-protocol';
>>>>>>> theirs

import type { Granting, GrantRefusal } from '@/cube-backend/shared/cubon-seals';
import { GOOD_TOKEN as token } from '@/cube-backend/shared/google/index.test-only';
import type { Tending } from '@/cube-backend/shared/tending';
import type { AskAccount } from '@/cube-backend/entities/account';
import {
  type AccountRecord,
  answered,
  answerSchema,
  EMPTY_RECORD,
} from '@/cube-backend/entities/account/index.test-only';

import type { Forgotten } from '../live/asked';
import { answer } from './answer';

export const SECRET = 'a-secret-of-at-least-thirty-two-characters';
export const SITE = 'https://vovazakharov.com';
export const NOW = new Date(Date.UTC(2026, 11, 11));

const ledger = async (): Promise<string> => Response.json([]).text();

export const DOT = [[7, 7]];
/** A world with one drawing in it, in the restroom of key `20/3/3`. */
const drawn = async (room: string): Promise<string> =>
  Response.json(room === '20/3/3' ? DOT : null).text();

/** A world where one claim is good. */
export const GOOD_CLAIM = 'good';
const claimable = async (claim: string): Promise<string> =>
  Response.json({ isGood: claim === GOOD_CLAIM }).text();

export const keyOf = (fill: number): string =>
  base64url(new Uint8Array(32).fill(fill));

/**
 * A Worker over accounts kept in a map, answering through JSON as the
 * Durable Objects do, a way to call it from `origin`, and what it logged.
 */
export function worker({ isPreview = false } = {}) {
  const records = new Map<string, AccountRecord>();
  const { sink, lines } = recorder();
  const log = logger(sink, { ray: 'r1' });
  const forgotten: Forgotten[] = [];
  const tended: Tending[] = [];
  /** Does what it is told once, as the world does by the `seq` it moves on. */
  const tend = async (tending: Tending): Promise<boolean> => {
    const isNews = tended.every(({ seq }) => seq !== tending.seq);
    if (isNews) await Promise.resolve(tended.push(tending));
    return isNews;
  };
  const granted: Granting[] = [];
  /** Grants a cubon once, as the world does by its ID. */
  const grant = async (granting: Granting): Promise<GrantRefusal | null> => {
    const ids = new Set(granted.flatMap(({ cubons }) => cubons));
    if (granting.cubons.some((id) => ids.has(id))) return 'twice';
    await Promise.resolve(granted.push(granting));
    return null;
  };
  const resets = { times: 0 };
  const reset = async (): Promise<void> => {
    await Promise.resolve((resets.times += 1));
  };
  /** How many times yet the world is out of the Worker's reach. */
  const away = { times: 0 };
  const forget = async (player: Forgotten): Promise<void> => {
    if (away.times > 0) {
      away.times -= 1;
      throw new Error('The world answered 500');
    }
    await Promise.resolve(forgotten.push(player));
  };
  const ask: AskAccount = async (address, command) => {
    const after = answered(records.get(address) ?? EMPTY_RECORD, command);
    records.set(address, after.record);
    return answerSchema.parse(await Response.json(after.answer).json());
  };
  const call = async (
    path: string,
    body: unknown,
    { method = 'POST', origin = SITE } = {},
  ): Promise<Response> =>
    answer(
      new Request(`https://cube-backend.test${path}`, {
        method,
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify(body) : null,
      }),
      {
        secret: SECRET,
        googleSecret: null,
        ask,
        ledger,
        drawn,
        tend,
        claimable,
        grant,
        forget,
        now: NOW,
        log,
        reset: isPreview ? reset : null,
      },
    );
  const signIn = async (key: string) =>
<<<<<<< ours
    sessionSchema.parse(await (await call('/session', { token, key })).json());
  return {
    records,
    call,
    signIn,
    lines,
    forgotten,
    tended,
    granted,
    away,
    resets,
  };
=======
    sessionSchema.parse(
      await (await call(SESSION_PATH, { token, key })).json(),
    );
  return { records, call, signIn, lines, forgotten, tended, away, resets };
>>>>>>> theirs
}
