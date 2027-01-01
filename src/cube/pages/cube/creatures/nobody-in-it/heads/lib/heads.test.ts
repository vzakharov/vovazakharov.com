import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';

import { nightsOut } from '../../../scene/index.test-only';
import { partsOf, PER_UNIT } from '../../figure';
import { EYES_UP, headsIn } from './heads';

const nights = await nightsOut('nobody-in-it', 6);

describe('the heads there are in a room', () => {
  const rooms = nights.flatMap(({ creature, stays, inside }) =>
    stays
      .filter(({ isErrand }) => isErrand)
      .map(({ room }) => ({ creature, setting: inside(room) })),
  );

  it('are there in nearly every one, the same whoever asks', () => {
    const found = rooms.filter(({ creature, setting }) => {
      const heads = headsIn(setting, creature);
      assert.deepEqual(headsIn(setting, creature), heads);
      return heads.length > 0;
    });
    assert.ok(found.length > rooms.length * 0.8);
  });

  it('have all of a face between the floor and the ceiling, and room to stand before that', () => {
    for (const { creature, setting } of rooms) {
      const { up } = partsOf(creature.lines).mask;
      for (const { eyesUp, scale, spot, on } of headsIn(setting, creature)) {
        const highUp = (units: number): number =>
          eyesUp + (units - EYES_UP) * PER_UNIT * scale;
        assert.ok(highUp(up.from) > 0 && highUp(up.to) < CEILING_HEIGHT);
        const [east, south] = [spot.at.u - on.at.u, spot.at.v - on.at.v];
        const before = east * on.facing.u + south * on.facing.v;
        assert.ok(before > 0.1, String(before));
        for (const part of [spot.at.u, spot.at.v, on.at.u, on.at.v])
          assert.ok(part > 0 && part < 1);
      }
    }
  });

  it('are bare walls only where nothing that stands there will do', () => {
    for (const { creature, setting } of rooms) {
      const worn = new Set(headsIn(setting, creature).map(({ as }) => as));
      if (worn.has('wall')) assert.equal(worn.size, 1);
    }
  });
});
