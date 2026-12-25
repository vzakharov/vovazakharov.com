import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomKey } from '@/cube/entities/world';

import { deathIn, DEEP, idOf, standing } from './world.test-kit';

const MACHINE = `${roomKey(DEEP)}/0`;
const TAKE = { seat: 'take', machine: MACHINE } as const;

describe('a seat at an arcade machine', () => {
  it('is anybody’s, signed in or not, one to a machine', async () => {
    const { page, signedIn } = standing();
    const [guest, player] = [page(), await signedIn(idOf(1))];
    await guest.ask({ do: 'hello', since: 0 });
    await Promise.all([guest, player].map(async (each) => each.watch(DEEP)));
    await guest.sit(TAKE);
    assert.deepEqual(player.machines(), [{ seat: 'taken', machine: MACHINE }]);
    await player.sit(TAKE);
    assert.deepEqual(player.machines().slice(1), [
      { seat: 'refused', machine: MACHINE },
    ]);
    guest.close();
    await player.sit(TAKE);
    assert.deepEqual(player.machines().slice(2), [
      { seat: 'free', machine: MACHINE },
    ]);
  });

  it('is let go of by whoever is killed in it', async () => {
    const { page, signedIn, being } = standing();
    const [player, other] = [await signedIn(idOf(1)), page()];
    await Promise.all([player, other].map(async (each) => each.watch(DEEP)));
    await player.sit(TAKE);
    being(({ kill }) => {
      kill(idOf(1), deathIn(DEEP));
    });
    assert.deepEqual(other.machines().at(-1), {
      seat: 'free',
      machine: MACHINE,
    });
  });
});
