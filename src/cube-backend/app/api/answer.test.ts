import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { z } from 'zod';

import {
  DRAWING_PATH,
  drawingPathOf,
<<<<<<< HEAD
  refusalSchema,
=======
  LEDGER_PATH,
  refusalSchema,
  RESET_PATH,
  SESSION_PATH,
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
} from '@/cube/shared/backend-protocol';

import {
  DRIVE_DOWN_TOKEN,
  fakeGoogle,
  FOREIGN_TOKEN,
  GOOD_GOOGLE_ID,
  GOOD_TOKEN as token,
} from '@/cube-backend/shared/google/index.test-only';

import { DOT, keyOf, SITE, worker } from './answer.test-kit';

/** A logged line's fields that every test reads, the stack left out. */
const loggedSchema = z.object({
  level: z.string(),
  event: z.string(),
  route: z.string(),
  ray: z.string(),
});

describe('answer', () => {
  fakeGoogle();

  it('gives the same public ID for the same Google account and key', async () => {
    const { signIn } = worker();
    const first = await signIn(keyOf(1));
    const again = await signIn(keyOf(1));
    assert.equal(first.publicId, again.publicId);
  });

  it('refuses a second key for the same Google account, and logs why', async () => {
    const { call, signIn, lines } = worker();
    await signIn(keyOf(1));
    const response = await call(SESSION_PATH, { token, key: keyOf(2) });
    assert.equal(response.status, 403);
    assert.deepEqual(refusalSchema.parse(await response.json()), {
      reason: 'other',
    });
    assert.deepEqual(
      lines.map((line) =>
        loggedSchema.extend({ reason: z.string() }).parse(line),
      ),
      [
        {
          level: 'info',
          event: 'refused',
          route: SESSION_PATH,
          ray: 'r1',
          reason: 'other',
        },
      ],
    );
  });

  it('keeps no Google account ID, only keyed hashes of it', async () => {
    const { records, signIn } = worker();
    await signIn(keyOf(1));
    assert.ok(!JSON.stringify([...records]).includes(GOOD_GOOGLE_ID));
  });

  it('answers 401 to a token Google does not vouch for as the cube’s', async () => {
    const { call } = worker();
    const answers = await Promise.all(
      [FOREIGN_TOKEN, 'made-up'].map(async (stranger) =>
        call(SESSION_PATH, { token: stranger, key: keyOf(1) }),
      ),
    );
    assert.deepEqual(
      answers.map(({ status }) => status),
      [401, 401],
    );
  });

  it('logs its own failure and answers a 500 the site can read', async () => {
    const { call, lines } = worker();
    const response = await call(SESSION_PATH, {
      token: DRIVE_DOWN_TOKEN,
      key: keyOf(1),
    });
    assert.equal(response.status, 500);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), SITE);
    assert.deepEqual(
      lines.map((line) =>
        loggedSchema
          .extend({ name: z.string(), message: z.string() })
          .parse(line),
      ),
      [
        {
          level: 'error',
          event: 'failed',
          route: SESSION_PATH,
          ray: 'r1',
          name: 'Error',
          message: 'Google Drive answered 503',
        },
      ],
    );
  });

  it('answers 400 to a malformed body, and 404 off its routes', async () => {
    const { call } = worker();
    assert.equal(
      (await call(SESSION_PATH, { token, key: 'short' })).status,
      400,
    );
    assert.equal((await call('/elsewhere', {})).status, 404);
    const read = await call(SESSION_PATH, null, { method: 'GET' });
    assert.equal(read.status, 404);
  });

  it('tells the ledger to anybody who asks', async () => {
    const { call } = worker();
    const response = await call(LEDGER_PATH, null, { method: 'GET' });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), []);
    assert.equal((await call(LEDGER_PATH, {})).status, 404);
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
    assert.equal((await live.call(RESET_PATH, {})).status, 404);
    assert.equal(live.resets.times, 0);
    const preview = worker({ isPreview: true });
    const read = await preview.call(RESET_PATH, null, { method: 'GET' });
    assert.equal(read.status, 404);
    assert.equal(preview.resets.times, 0);
    assert.equal((await preview.call(RESET_PATH, {})).status, 204);
    assert.equal(preview.resets.times, 1);
  });

  it('lets the site read its answers, and no other page', async () => {
    const { call } = worker();
    const allowed = 'Access-Control-Allow-Origin';
    const response = await call(SESSION_PATH, { token, key: keyOf(1) });
    assert.equal(response.headers.get(allowed), SITE);
    const preflight = await call(SESSION_PATH, null, { method: 'OPTIONS' });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get(allowed), SITE);
    const stranger = await call(SESSION_PATH, null, {
      method: 'OPTIONS',
      origin: 'https://evil.example',
    });
    assert.equal(stranger.headers.get(allowed), null);
  });
});
