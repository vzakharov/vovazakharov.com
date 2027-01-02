import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { Tended } from '@/cube/shared/backend-protocol';
import { type Pinned, UNALTERED } from '@/cube/entities/ledger';
import { restroomSomewhere, type Room, roomKey } from '@/cube/entities/world';

import { rolled } from '../../floor';
import { restroomWhere } from './home';

const somewhere = restroomSomewhere(rolled, 20, { across: 7n, down: 9n });
if (somewhere === null) throw new Error('No restroom on the floor');
const { room } = somewhere;
/** A room of a metro station, where a restroom was once. */
const TUNNEL = '20/264346/261280';

it('finds a creature where its drawing hangs in a restroom for anybody to see', () => {
  const creature = 'one';
  const cases: Array<[key: string, hung: Tended, home: Room | null]> = [
    [roomKey(room), { creature }, room],
    [TUNNEL, { creature }, null],
    [roomKey(room), { creature, fate: 'hidden' }, null],
    [roomKey(room), {}, null],
  ];
  for (const [key, hung, home] of cases) {
    const drawings = new Map<string, Pinned>([[key, { pinnedAt: 7, ...hung }]]);
    const world = { ...UNALTERED, drawings };
    assert.deepEqual(restroomWhere(world, creature), home);
  }
});
