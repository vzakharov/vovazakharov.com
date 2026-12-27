import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { roomsAcross } from '@/cube/shared/lib/room-shape';

import { mazeDoored } from './doorway';
import { hintsBeside } from './hint';
import { type HoleOf, holesOf, under } from './hole';
import { maze } from './maze';
import { planted } from './planted';
import { portalsOf } from './portals';
import { cellsFrom, isSameCell, type Room, roomKey } from './room';
import { ringsFrom, straightSteps } from './rooms';
import { endsOf, lotSign } from './sale';

// What the planted world's maze was picked for: another world, or another
// pick, has to have all of this again.

const rolled = maze(planted);
const walls = mazeDoored(rolled);

const roomsOn = (n: number): Room[] =>
  cellsFrom({ x: 0n, y: 0n }, Number(roomsAcross(n))).map((cell) => ({
    n,
    ...cell,
  }));

/** The room of floor `n` with its hole, by a lookup of every room there. */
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

/** How many steps through open walls `to` is from `from`. */
const stepsBetween = (from: Room, to: Room): number =>
  [...ringsFrom(walls, from)].findIndex((ring) =>
    ring.some((room) => isSameCell(room, to)),
  );

describe('the planted maze', () => {
  it('shuts floor 2 between its two eastern rooms alone', () => {
    const [northEast, southEast] = [0n, 1n].map((y) => ({ n: 2, x: 1n, y }));
    assert.ok(northEast && southEast);
    assert.equal(stepsBetween(northEast, southEast), 3);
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
    assert.equal(stepsBetween(landing, exit), 3);
    assert.equal(straightSteps(landing, exit), 1n);
  });

  it('takes more walking to leave each floor from there on, doors aside', async () => {
    const steps = await Promise.all(
      [3, 4, 5, 6, 7].map(async (n) => {
        const { landing, exit } = await endsOn(n);
        return stepsBetween(landing, exit);
      }),
    );
    assert.deepEqual(
      steps,
      steps.toSorted((a, b) => a - b),
    );
    assert.equal(new Set(steps).size, steps.length);
  });

  it('has floor 6’s two portals on one room, in the bottom left quarter', () => {
    const portals = portalsOf(rolled, 6);
    assert.equal(portals.length, 2);
    // A board hangs in each of the two rooms a portal is a wall of.
    const beside = portals.flatMap(({ wall }) =>
      hintsBeside(wall).map(({ room }) => room),
    );
    assert.equal(new Set(beside.map((room) => roomKey(room))).size, 3);
    const middle = roomsAcross(6) / 2n;
    assert.ok(beside.every(({ x, y }) => x < middle && y >= middle));
  });
});
