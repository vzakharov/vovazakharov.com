import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Drawing,
  DRAWING_PATH,
  PIN_LICENCE,
} from '@/cube/shared/backend-protocol';

import { signed } from '@/cube-backend/shared/crypto';
import { signedTending, type Tending } from '@/cube-backend/shared/tending';

import { keyOf, NOW, SECRET, worker } from './answer.test-kit';

const HIDE: Tending = { room: '20/3/3', seq: 41, fate: 'hidden' };

const minutesFrom = (minutes: number): Date =>
  new Date(NOW.getTime() + minutes * 60_000);

describe('POST /drawing', () => {
  it('has the world do what was signed for it, and says so', async () => {
    const { call, tended, lines } = worker();
    const token = await signedTending(SECRET, HIDE, NOW);
    assert.equal((await call(DRAWING_PATH, { token })).status, 204);
    assert.deepEqual(tended, [HIDE]);
    assert.partialDeepStrictEqual(lines, [
      { event: 'tended', room: '20/3/3', refusal: null },
    ]);
  });

  it('turns away what is unsigned, signed elsewhere or for something else, or expired, and tells the world nothing', async () => {
    const { call, tended } = worker();
    const tokens = [
      'made-up',
      JSON.stringify(HIDE),
      await signedTending(`${SECRET}!`, HIDE, NOW),
      await signed(SECRET, 'session', HIDE, minutesFrom(5)),
      await signedTending(SECRET, HIDE, minutesFrom(-5)),
    ];
    const answers = await Promise.all(
      tokens.map(async (token) => call(DRAWING_PATH, { token })),
    );
    assert.deepEqual(
      answers.map(({ status }) => status),
      tokens.map(() => 401),
    );
    assert.equal((await call(DRAWING_PATH, HIDE)).status, 400);
    assert.deepEqual(tended, []);
  });

  it('answers 409 to one the world has moved on from, as to one sent twice', async () => {
    const { call } = worker();
    const token = await signedTending(SECRET, HIDE, NOW);
    assert.equal((await call(DRAWING_PATH, { token })).status, 204);
    const again = await call(DRAWING_PATH, { token });
    assert.equal(again.status, 409);
    assert.match(await again.text(), /changed since/);
  });

  it('logs whose a drawing is said to be, and none of its strokes', async () => {
    const { call, lines } = worker();
    const room = '20/3/3';
    const by = keyOf(3);
    const strokes: Drawing = [{ kind: 'marker', ink: 0, points: [7, 7] }];
    const both: Tending[] = [
      { room, seq: 41, by },
      { room, brought: { by, at: 5000, licence: PIN_LICENCE, strokes } },
    ];
    const answers = await Promise.all(
      both.map(async (said) =>
        call(DRAWING_PATH, { token: await signedTending(SECRET, said, NOW) }),
      ),
    );
    for (const { status } of answers) assert.equal(status, 204);
    assert.partialDeepStrictEqual(lines, [
      { event: 'tended', room, by },
      { event: 'tended', room, brought: { by, at: 5000 } },
    ]);
    assert.ok(!JSON.stringify(lines).includes('marker'));
  });

  it('answers 400 to strokes no player could have drawn, though signed', async () => {
    const { call, tended } = worker();
    const strokes = [{ kind: 'marker', ink: 0, points: [701, 0] }];
    const claims = { room: '20/3/3', seq: 41, strokes };
    const token = await signed(SECRET, 'tending', claims, minutesFrom(5));
    assert.equal((await call(DRAWING_PATH, { token })).status, 400);
    assert.deepEqual(tended, []);
  });
});
