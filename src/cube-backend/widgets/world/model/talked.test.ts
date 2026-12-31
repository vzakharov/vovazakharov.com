import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MOST_SIGNS, type Written } from '@/cube/shared/backend-protocol';
import type { Room } from '@/cube/entities/world';

import { deathIn, DEEP, idOf, standing } from './world.test-kit';

const ANNA = idOf(1);

/** Signs that begin at `ats`, in frames since the key went down. */
const signsAt = (...ats: number[]): Written[] =>
  ats.map((at) => ({ sign: 3, at, high: 0, loud: 1 }));

/** Anna signed in, and somebody who is not, both in `room` and watching it. */
async function met(room: Room = DEEP) {
  const world = standing();
  const [anna, other] = [await world.signedIn(ANNA), world.page()];
  await anna.watch(room);
  await other.watch(room);
  const [body] = anna.news('welcome');
  return { ...world, anna, other, id: body?.body ?? '' };
}

describe('talk', () => {
  it('goes to everybody who sees who talks, signed in or not, and never back', async () => {
    const { anna, other, id, page } = await met();
    const elsewhere = page();
    await elsewhere.watch({ ...DEEP, x: 9n });
    const signs = signsAt(0, 12);
    await anna.say({ talk: 'signs', signs });
    await anna.say({ talk: 'hush', at: 30 });
    assert.deepEqual(other.talk(), [
      { id, talk: 'signs', signs },
      { id, talk: 'hush', at: 30 },
    ]);
    assert.deepEqual(anna.talk(), []);
    assert.deepEqual(elsewhere.talk(), []);
  });

  it('is nobody’s who is not signed in', async () => {
    const { anna, other } = await met();
    await other.say({ talk: 'signs', signs: signsAt(0) });
    assert.deepEqual(anna.talk(), []);
  });

  it('is not heard where players do not meet', async () => {
    const { anna, other } = await met({ n: 3, x: 1n, y: 1n });
    await anna.say({ talk: 'signs', signs: signsAt(0) });
    assert.deepEqual(other.talk(), []);
  });

  it('cannot run ahead of the clock, or go back', async () => {
    const { anna, other, id, clock } = await met();
    await anna.say({ talk: 'signs', signs: signsAt(0) });
    await anna.say({ talk: 'signs', signs: signsAt(5, 4) });
    await anna.say({ talk: 'signs', signs: signsAt(0) });
    assert.equal(other.talk().length, 1);
    clock.now += 10_000;
    await anna.say({ talk: 'signs', signs: signsAt(1000) });
    assert.equal(other.talk().length, 2);
    await anna.say({ talk: 'hush', at: 2 });
    assert.deepEqual(other.talk().at(-1), { id, talk: 'hush', at: 1000 });
  });

  it('goes on as another press where its beginning was held up on the way', async () => {
    const { anna, other, id, clock } = await met();
    await anna.say({ talk: 'signs', signs: signsAt(0) });
    await anna.say({ talk: 'signs', signs: signsAt(400) });
    clock.now += 100;
    await anna.say({ talk: 'signs', signs: signsAt(410) });
    clock.now += 100;
    await anna.say({ talk: 'signs', signs: signsAt(420) });
    await anna.say({ talk: 'hush', at: 425 });
    assert.deepEqual(other.talk(), [
      { id, talk: 'signs', signs: signsAt(0) },
      { id, talk: 'hush', at: 0 },
      { id, talk: 'signs', signs: signsAt(410) },
      { id, talk: 'signs', signs: signsAt(420) },
      { id, talk: 'hush', at: 425 },
    ]);
  });

  it('is refused outright where one message carries too much of it', async () => {
    const { anna, other } = await met();
    const signs = signsAt(
      ...Array.from({ length: MOST_SIGNS + 1 }, (_, i) => i),
    );
    await assert.rejects(anna.say({ talk: 'signs', signs }));
    assert.deepEqual(other.talk(), []);
  });

  it('is hushed for whoever signs out in the middle of it', async () => {
    const { anna, other, id } = await met();
    await anna.say({ talk: 'signs', signs: signsAt(0, 20) });
    await anna.ask({ do: 'hello', since: 0 });
    assert.deepEqual(other.talk().at(-1), { id, talk: 'hush', at: 20 });
  });

  it('ends with the body it came from', async () => {
    const { anna, other, being } = await met();
    await anna.say({ talk: 'signs', signs: signsAt(0) });
    being(({ kill }) => {
      kill(ANNA, deathIn(DEEP));
    });
    await anna.say({ talk: 'signs', signs: signsAt(10) });
    await anna.say({ talk: 'hush', at: 20 });
    assert.equal(other.talk().length, 1);
  });
});
