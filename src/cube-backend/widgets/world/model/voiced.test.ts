import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  FRAME_CHARACTERS,
  type Talking,
  type Written,
} from '@/cube/shared/backend-protocol';
import type { Room } from '@/cube/entities/world';

import { deathIn, DEEP, idOf, standing } from './world.test-kit';

const ANNA = idOf(1);

const SIGNS: Written[] = [{ sign: 3, at: 2, high: 0, loud: 1 }];

/** What a mouth does over `frames` from frame `at` on. */
const soundOf = (at: number, frames = 8) => ({
  at,
  mouth: 'A'.repeat(frames * FRAME_CHARACTERS),
});

const spoken = (
  at: number,
  signs: Written[] = [],
): Extract<Talking, { talk: 'signs' }> => ({
  talk: 'signs',
  signs,
  sound: soundOf(at),
});

/** Anna signed in, and two who are not, all in `room` and watching it; the first of the two hears her. */
async function met(room: Room = DEEP) {
  const world = standing();
  const anna = await world.signedIn(ANNA);
  const [ear, eye] = [world.page(), world.page()];
  await Promise.all([anna, ear, eye].map(async (page) => page.watch(room)));
  const id = anna.news('welcome')[0]?.body ?? '';
  await ear.hears(id);
  return { ...world, anna, ear, eye, id };
}

describe('a voice', () => {
  it('goes to whoever has it on, and its signs alone to the rest', async () => {
    const { anna, ear, eye, id } = await met();
    await anna.say(spoken(0, SIGNS));
    await anna.say(spoken(8));
    await anna.say({ talk: 'hush', at: 16 });
    const hush = { id, talk: 'hush', at: 16 };
    assert.deepEqual(ear.talk(), [
      { id, ...spoken(0, SIGNS) },
      { id, ...spoken(8) },
      hush,
    ]);
    assert.deepEqual(eye.talk(), [{ id, talk: 'signs', signs: SIGNS }, hush]);
  });

  it('is turned off as it was turned on', async () => {
    const { anna, ear, id } = await met();
    await ear.hears();
    await anna.say(spoken(0, SIGNS));
    assert.deepEqual(ear.talk(), [{ id, talk: 'signs', signs: SIGNS }]);
  });

  it('cannot run ahead of the clock, or go back', async () => {
    const { anna, ear, id } = await met();
    await anna.say(spoken(0));
    await anna.say(spoken(4));
    assert.equal(ear.talk().length, 1);
    await anna.say(spoken(1000));
    assert.deepEqual(ear.talk().at(-1), { id, talk: 'hush', at: 0 });
  });

  it('is refused where a frame of it is cut short', async () => {
    const { anna } = await met();
    const { at, mouth } = soundOf(0);
    const sound = { at, mouth: mouth.slice(1) };
    await assert.rejects(anna.say({ talk: 'signs', signs: [], sound }));
  });
});

describe('whoever talks', () => {
  it('is told whether anybody hears them, as it changes, and not who', async () => {
    const { anna, ear, eye, id } = await met();
    assert.deepEqual(anna.heard(), [true]);
    await eye.hears(id);
    await ear.hears();
    assert.deepEqual(anna.heard(), [true]);
    eye.close();
    assert.deepEqual(anna.heard(), [true, false]);
    assert.deepEqual([...ear.heard(), ...eye.heard()], []);
  });

  it('is heard no more by whoever they walked away from, until they come back', async () => {
    const { anna } = await met();
    await anna.stand({ ...DEEP, x: 9n });
    assert.deepEqual(anna.heard(), [true, false]);
    await anna.stand(DEEP);
    assert.deepEqual(anna.heard(), [true, false, true]);
  });

  it('is heard no more by whoever looks elsewhere', async () => {
    const { anna, ear } = await met();
    await ear.watch({ ...DEEP, x: 9n });
    assert.deepEqual(anna.heard(), [true, false]);
  });

  it('is heard by nobody where players do not meet, or once dead', async () => {
    const above = await met({ n: 3, x: 1n, y: 1n });
    assert.deepEqual(above.anna.heard(), []);
    const { anna, being } = await met();
    being(({ kill }) => {
      kill(ANNA, deathIn(DEEP));
    });
    assert.deepEqual(anna.heard(), [true, false]);
  });
});
