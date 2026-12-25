import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { z } from 'zod';

import { logger } from '@/backend/shared/log';
import { recorder } from '@/backend/shared/log/index.test-only';

import {
  base64url,
  DRAWING_PATH,
  drawingPathOf,
  REFUSAL,
  SESSION,
} from '@/cube/shared/backend-protocol';

import {
  DRIVE_DOWN_TOKEN,
  fakeGoogle,
  FOREIGN_TOKEN,
  GOOD_GOOGLE_ID,
  GOOD_TOKEN as token,
} from '@/cube-backend/shared/google/index.test-only';
import { opened } from '@/cube-backend/shared/session';
import type { AskAccount } from '@/cube-backend/entities/account';
import {
  type AccountRecord,
  ANSWER,
  answered,
  EMPTY_RECORD,
} from '@/cube-backend/entities/account/index.test-only';

import { answer } from './answer';

const SECRET = 'a-secret-of-at-least-thirty-two-characters';
const SITE = 'https://vovazakharov.com';
const NOW = new Date(Date.UTC(2026, 11, 11));

const ledger = async (): Promise<string> => Response.json([]).text();

const DOT = [[7, 7]];
/** A world with one drawing in it, in the restroom of key `20/3/3`. */
const drawn = async (room: string): Promise<string> =>
  Response.json(room === '20/3/3' ? DOT : null).text();

/** A logged line's fields that every test reads, the stack left out. */
const LOGGED = z.object({
  level: z.string(),
  event: z.string(),
  route: z.string(),
  ray: z.string(),
});

const keyOf = (fill: number): string =>
  base64url(new Uint8Array(32).fill(fill));

/**
 * A Worker over accounts kept in a map, answering through JSON as the
 * Durable Objects do, a way to call it from `origin`, and what it logged.
 */
function worker({ isPreview = false } = {}) {
  const records = new Map<string, AccountRecord>();
  const { sink, lines } = recorder();
  const log = logger(sink, { ray: 'r1' });
  const marks: string[][] = [];
  const resets = { times: 0 };
  const reset = async (): Promise<void> => {
    await Promise.resolve((resets.times += 1));
  };
  /** How many times yet the world is out of the Worker's reach. */
  const away = { times: 0 };
  const retire = async (retired: readonly string[]): Promise<void> => {
    if (away.times > 0) {
      away.times -= 1;
      throw new Error('The world answered 500');
    }
    await Promise.resolve(marks.push([...retired]));
  };
  const ask: AskAccount = async (address, command) => {
    const after = answered(records.get(address) ?? EMPTY_RECORD, command);
    records.set(address, after.record);
    return ANSWER.parse(await Response.json(after.answer).json());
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
        ask,
        ledger,
        drawn,
        retire,
        now: NOW,
        log,
        reset: isPreview ? reset : null,
      },
    );
  const session = async (key: string) =>
    SESSION.parse(await (await call('/session', { token, key })).json());
  return { records, call, session, lines, marks, away, resets };
}

describe('answer', () => {
  fakeGoogle();

  it('gives the same public ID for the same Google account and key', async () => {
    const { session } = worker();
    const first = await session(keyOf(1));
    const again = await session(keyOf(1));
    assert.equal(first.publicId, again.publicId);
  });

  it('refuses a second key for the same Google account, and logs why', async () => {
    const { call, session, lines } = worker();
    await session(keyOf(1));
    const response = await call('/session', { token, key: keyOf(2) });
    assert.equal(response.status, 403);
    assert.deepEqual(REFUSAL.parse(await response.json()), { reason: 'other' });
    assert.deepEqual(
      lines.map((line) => LOGGED.extend({ reason: z.string() }).parse(line)),
      [
        {
          level: 'info',
          event: 'refused',
          route: '/session',
          ray: 'r1',
          reason: 'other',
        },
      ],
    );
  });

  it('forgets: the old key is refused, a new one gives a new public ID', async () => {
    const { call, session } = worker();
    const before = await session(keyOf(1));
    assert.equal((await call('/forget', { token })).status, 204);
    const old = await call('/session', { token, key: keyOf(1) });
    assert.deepEqual(REFUSAL.parse(await old.json()), { reason: 'retired' });
    assert.notEqual((await session(keyOf(2))).publicId, before.publicId);
  });

  it('ends the sessions of the key it forgets, and of no other', async () => {
    const { call, session, marks } = worker();
    const markIn = async (key: string) =>
      (await opened(SECRET, (await session(key)).session, NOW))?.mark;
    const first = await markIn(keyOf(1));
    assert.equal(await markIn(keyOf(1)), first);
    await call('/forget', { token });
    assert.deepEqual(marks, [[first]]);
    assert.notEqual(await markIn(keyOf(2)), first);
  });

  it('ends them on the next try where the world was out of reach', async () => {
    const { call, session, marks, away } = worker();
    await session(keyOf(1));
    away.times = 1;
    assert.equal((await call('/forget', { token })).status, 500);
    assert.equal((await call('/forget', { token })).status, 204);
    assert.equal(marks.flat().length, 1);
  });

  it('keeps no Google account ID, only keyed hashes of it', async () => {
    const { records, session } = worker();
    await session(keyOf(1));
    assert.ok(!JSON.stringify([...records]).includes(GOOD_GOOGLE_ID));
  });

  it('answers 401 to a token Google does not vouch for as the cube’s', async () => {
    const { call } = worker();
    const answers = await Promise.all(
      [FOREIGN_TOKEN, 'made-up'].map(async (stranger) =>
        call('/session', { token: stranger, key: keyOf(1) }),
      ),
    );
    assert.deepEqual(
      answers.map(({ status }) => status),
      [401, 401],
    );
  });

  it('logs its own failure and answers a 500 the site can read', async () => {
    const { call, lines } = worker();
    const response = await call('/session', {
      token: DRIVE_DOWN_TOKEN,
      key: keyOf(1),
    });
    assert.equal(response.status, 500);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), SITE);
    assert.deepEqual(
      lines.map((line) =>
        LOGGED.extend({ name: z.string(), message: z.string() }).parse(line),
      ),
      [
        {
          level: 'error',
          event: 'failed',
          route: '/session',
          ray: 'r1',
          name: 'Error',
          message: 'Google Drive answered 503',
        },
      ],
    );
  });

  it('answers 400 to a malformed body, and 404 off its routes', async () => {
    const { call } = worker();
    assert.equal((await call('/session', { token, key: 'short' })).status, 400);
    assert.equal((await call('/elsewhere', {})).status, 404);
    const read = await call('/session', null, { method: 'GET' });
    assert.equal(read.status, 404);
  });

  it('tells the ledger to anybody who asks', async () => {
    const { call } = worker();
    const response = await call('/ledger', null, { method: 'GET' });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), []);
    assert.equal((await call('/ledger', {})).status, 404);
  });

  it('shows anybody what is drawn in a restroom, and 400s what is no room', async () => {
    const { call } = worker();
    const asked = async (path: string) => call(path, null, { method: 'GET' });
    const hung = await asked(drawingPathOf('20/3/3'));
    assert.deepEqual(await hung.json(), DOT);
    assert.equal(await (await asked(drawingPathOf('20/4/3'))).json(), null);
    assert.equal((await asked(drawingPathOf('elsewhere'))).status, 400);
    assert.equal((await asked(DRAWING_PATH)).status, 400);
  });

  it('empties a preview’s world for anybody who asks, and no other', async () => {
    const live = worker();
    assert.equal((await live.call('/reset', {})).status, 404);
    assert.equal(live.resets.times, 0);
    const preview = worker({ isPreview: true });
    const read = await preview.call('/reset', null, { method: 'GET' });
    assert.equal(read.status, 404);
    assert.equal(preview.resets.times, 0);
    assert.equal((await preview.call('/reset', {})).status, 204);
    assert.equal(preview.resets.times, 1);
  });

  it('lets the site read its answers, and no other page', async () => {
    const { call } = worker();
    const allowed = 'Access-Control-Allow-Origin';
    const response = await call('/session', { token, key: keyOf(1) });
    assert.equal(response.headers.get(allowed), SITE);
    const preflight = await call('/session', null, { method: 'OPTIONS' });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get(allowed), SITE);
    const stranger = await call('/session', null, {
      method: 'OPTIONS',
      origin: 'https://evil.example',
    });
    assert.equal(stranger.headers.get(allowed), null);
  });
});
