import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ARCADE_KEY } from '@/cube/shared/backend-protocol';
import { roomKey } from '@/cube/entities/world';

import { deathIn, DEEP, IDLE, idOf, LOT, standing } from './world.test-kit';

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

/** A world, and all its beings are told of where players are: a room, or null for out of them all. */
function minded() {
  const heard: Array<string | null> = [];
  const world = standing({
    inhabited: () => ({
      ...IDLE,
      whereabouts: (_, { room }) => {
        heard.push(room);
      },
      parted: () => {
        heard.push(null);
      },
    }),
  });
  return { ...world, heard: () => heard.splice(0) };
}

describe('a page at the arcade', () => {
  const ANNA = idOf(1);

  it('has its player nowhere in the rooms, coming or going', async () => {
    const { page, signedIn, heard } = minded();
    const watching = page();
    await watching.watch(DEEP);
    const before = watching.told.length;
    const anna = await signedIn(ANNA);
    await anna.sit({ seat: 'take', machine: ARCADE_KEY });
    await anna.sit({ seat: 'coin', text: 'hunt by shoot #7', seed: 7 });
    anna.close();
    assert.equal(watching.told.length, before);
    assert.deepEqual(heard(), []);
  });

  it('does not keep them in the rooms once the page that walks there is closed', async () => {
    const { signedIn, heard } = minded();
    const arcade = await signedIn(ANNA);
    const cube = await signedIn(ANNA);
    await cube.stand(DEEP);
    heard();
    cube.close();
    assert.deepEqual(heard(), [roomKey(DEEP), null]);
    arcade.close();
    assert.deepEqual(heard(), []);
  });

  it('is not taken home with them', async () => {
    const world = minded();
    const arcade = await world.signedIn(ANNA);
    const cube = await world.signedIn(ANNA);
    await cube.stand(DEEP);
    // Turned up elsewhere by its address, and back.
    await cube.arrive(LOT);
    assert.equal(await cube.ask({ do: 'back' }), null);
    world.heard();
    cube.close();
    assert.deepEqual(world.heard(), [roomKey(DEEP), null]);
    arcade.close();
    assert.deepEqual(world.heard(), []);
  });
});
