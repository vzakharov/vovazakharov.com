import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomsAcross } from '@/cube/shared/lib/room-shape';

import { maze } from '../../maze';
import { roomsOn } from '../../maze/index.test-only';
import { portalsOf } from '../../portal';
import { type Room, roomKey } from '../../room';
import {
  type HoleOf,
  holesOf,
  mazeDoored,
  planted,
  straightSteps,
  under,
} from '../../wall';
import { steps } from '../../wall/index.test-only';
import { hintsBeside } from './hint';
import { endsOf, lotSign } from './sale';

// What the planted world's maze was picked for: another world, or another
// pick, has to have all of this again.

const rolled = maze(planted);
const walls = mazeDoored(rolled);

/** The room of floor `n` with its hole; `holeOf` knows every room there. */
const holedRoom = (n: number, holeOf: HoleOf): Room => {
  const found = roomsOn(n).find((room) => holeOf(room) !== null);
  assert.ok(found, `no hole on floor ${n}`);
  return found;
};

/** Where a body lands on floor `n`, and the room with the hole it leaves by. */
async function endsOn(n: number): Promise<{ landing: Room; exit: Room }> {
  const holeOf = await holesOf(planted, [...roomsOn(n - 1), ...roomsOn(n)]);
  const over = holedRoom(n - 1, holeOf);
  const quarter = holeOf(over);
  assert.ok(quarter);
  return { landing: under(over, quarter), exit: holedRoom(n, holeOf) };
}

describe('the planted maze', () => {
  it('shuts floor 2 between its two eastern rooms alone', () => {
    const [northEast, southEast] = [0n, 1n].map((y) => ({ n: 2, x: 1n, y }));
    assert.ok(northEast && southEast);
    assert.equal(steps(walls, northEast, southEast), 3);
  });

  it('has a room to sell on floor 2, for a start in business', async () => {
    const isEnd = endsOf(
      await holesOf(planted, [...roomsOn(1), ...roomsOn(2)]),
    );
    const lots = { sold: new Map(), viewer: null };
    const sold = roomsOn(2).filter(
      (room) => lotSign(walls, lots, room, isEnd) !== null,
    );
    assert.equal(sold.length, 1);
  });

  it('has the way out of floor 3 round the corner from where one lands', async () => {
    const { landing, exit } = await endsOn(3);
    assert.equal(steps(walls, landing, exit), 3);
    assert.equal(straightSteps(landing, exit), 1n);
  });

  it('takes more steps to leave each floor from 4 to 7 than the one above, doors aside', async () => {
    const walks = await Promise.all(
      [3, 4, 5, 6, 7].map(async (n) => {
        const { landing, exit } = await endsOn(n);
        const walk = steps(walls, landing, exit);
        assert.ok(walk !== null, `no way out of floor ${n}`);
        return walk;
      }),
    );
    assert.deepEqual(
      walks,
      walks.toSorted((a, b) => a - b),
    );
    assert.equal(new Set(walks).size, walks.length);
  });

  it('has floor 6’s two portals on one room, in the bottom left quarter', () => {
    const portals = portalsOf(rolled, 6);
    assert.equal(portals.length, 2);
    // A board hangs in each room beside a portal, two to a portal: three rooms
    // for two portals is one room shared.
    const beside = portals.flatMap(({ wall }) =>
      hintsBeside(wall).map(({ room }) => room),
    );
    assert.equal(new Set(beside.map((room) => roomKey(room))).size, 3);
    const middle = roomsAcross(6) / 2n;
    assert.ok(beside.every(({ x, y }) => x < middle && y >= middle));
  });
});
