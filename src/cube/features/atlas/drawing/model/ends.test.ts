import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { pick } from '@/kernel/shared/lib/collections';

import {
  type Cell,
  holesOf,
  planted,
  type Quarter,
  type Room,
  under,
} from '@/cube/entities/world';

import { type Known, placeOf } from '../../chart';
import { type Ends, endsFrom } from './ends';

/** Every room of floor `n`. */
const roomsOn = (n: number): Room[] => {
  const across = Array.from({ length: 2 ** (n - 1) }, (_, i) => BigInt(i));
  return across.flatMap((y) => across.map((x) => ({ n, x, y })));
};

/** A map that has every room of floor `n`, those of `stood` having been stood in. */
const mapOf = (n: number, stood: readonly Cell[]): Known => ({
  rooms: new Map(roomsOn(n).map((room) => [placeOf(room), room])),
  walls: new Map(),
  opened: new Set(),
  portals: new Set(),
  crossed: new Set(),
  walked: new Set(stood.map((room) => placeOf(room))),
});

/** What `endsOn` has of the floor of `known` once it has looked everywhere. */
async function found(
  endsOn: ReturnType<typeof endsFrom>,
  n: number,
  known: Known,
): Promise<Ends> {
  const { isWhole, ...ends } = endsOn(n, known);
  if (isWhole) return ends;
  await setImmediate();
  return found(endsOn, n, known);
}

/** The room of floor `n` with its hole, and that hole's quarter. */
async function holedOn(n: number): Promise<{ room: Room; quarter: Quarter }> {
  const holeOf = await holesOf(planted, roomsOn(n));
  for (const room of roomsOn(n)) {
    const quarter = holeOf(room);
    if (quarter !== null) return { room, quarter };
  }
  throw new Error(`No hole on floor ${String(n)}`);
}

describe('the ends of a floor', () => {
  /** Floor 5's hole and the room of it the hole of floor 4 drops into. */
  let hole: Awaited<ReturnType<typeof holedOn>>;
  let landedIn: Room;
  before(async () => {
    const above = await holedOn(4);
    hole = await holedOn(5);
    landedIn = under(above.room, above.quarter);
  });

  it('are found once their rooms have been stood in', async () => {
    const { hole: down, landing } = await found(
      endsFrom(planted),
      5,
      mapOf(5, roomsOn(5)),
    );
    const { room, ...inQuarter } = hole;
    assert.deepEqual(down, { ...pick(room, 'x', 'y'), ...inQuarter });
    assert.equal(landing && placeOf(landing), placeOf(landedIn));
  });

  it('are not told of in rooms only seen', async () => {
    const others = roomsOn(5).filter(
      (room) =>
        ![hole.room, landedIn].some((own) => placeOf(own) === placeOf(room)),
    );
    assert.deepEqual(await found(endsFrom(planted), 5, mapOf(5, others)), {
      hole: null,
      landing: null,
    });
  });

  it('are told of anew to another player only where they stood', async () => {
    const endsOn = endsFrom(planted);
    await found(endsOn, 5, mapOf(5, roomsOn(5)));
    const { hole: down, landing } = await found(
      endsOn,
      5,
      mapOf(5, [landedIn]),
    );
    assert.equal(down, null);
    assert.equal(landing && placeOf(landing), placeOf(landedIn));
  });
});
