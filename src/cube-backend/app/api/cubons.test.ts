import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  claimableSchema,
  claimPathOf,
  CUBON_PATH,
} from '@/cube/shared/backend-protocol';

import { signed } from '@/cube-backend/shared/crypto';
import { type Granting, signedGrant } from '@/cube-backend/shared/cubon-seals';
import { signedTending } from '@/cube-backend/shared/tending';

import { GOOD_CLAIM, keyOf, NOW, SECRET, worker } from './answer.test-kit';

const TWO: Granting = { to: keyOf(1), cubons: ['101-0', '101-1'] };

const minutesFrom = (minutes: number): Date =>
  new Date(NOW.getTime() + minutes * 60_000);

describe('POST /cubon', () => {
  it('has the world grant what was signed for, and logs neither whose nor which', async () => {
    const { call, granted, lines } = worker();
    const token = await signedGrant(SECRET, TWO, NOW);
    assert.equal((await call(CUBON_PATH, { token })).status, 204);
    assert.deepEqual(granted, [TWO]);
    assert.partialDeepStrictEqual(lines, [
      { event: 'granted', count: 2, refusal: null },
    ]);
    const logged = JSON.stringify(lines);
    assert.ok([TWO.to, ...TWO.cubons].every((each) => !logged.includes(each)));
  });

  it('turns away what is unsigned, signed elsewhere or for something else, or expired', async () => {
    const { call, granted } = worker();
    const hide = { room: '20/3/3', seq: 41, fate: 'hidden' } as const;
    const tokens = [
      'made-up',
      JSON.stringify(TWO),
      await signedGrant(`${SECRET}!`, TWO, NOW),
      await signed(SECRET, 'tending', TWO, minutesFrom(5)),
      await signedTending(SECRET, hide, NOW),
      await signedGrant(SECRET, TWO, minutesFrom(-5)),
    ];
    const answers = await Promise.all(
      tokens.map(async (token) => call(CUBON_PATH, { token })),
    );
    assert.deepEqual(
      answers.map(({ status }) => status),
      tokens.map(() => 401),
    );
    assert.equal((await call(CUBON_PATH, TWO)).status, 400);
    assert.deepEqual(granted, []);
  });

  it('answers 409 to the same grant sent twice, however often it is signed', async () => {
    const { call, granted } = worker();
    const sends = async (now: Date) =>
      call(CUBON_PATH, { token: await signedGrant(SECRET, TWO, now) });
    assert.equal((await sends(NOW)).status, 204);
    assert.equal((await sends(minutesFrom(1))).status, 409);
    assert.equal(granted.length, 1);
  });
});

describe('GET /cubon', () => {
  it('says whether a claim is good, to whoever asks', async () => {
    const { call } = worker();
    const says = async (claim: string) => {
      const answer = await call(claimPathOf(claim), null, { method: 'GET' });
      return claimableSchema.parse(await answer.json());
    };
    assert.deepEqual(await says(GOOD_CLAIM), { isGood: true });
    assert.deepEqual(await says('spent'), { isGood: false });
    const none = await call(CUBON_PATH, null, { method: 'GET' });
    assert.equal(none.status, 400);
  });
});
