import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MATCHBOX_HOLDS } from '@/cube/shared/backend-protocol';
import type { Furnishing } from '@/cube/shared/lib/thing';
import type { Find, Setting } from '@/cube/entities/world';

import { boundsOf, INSIDE, overlap, within } from '../../place';
import { findIn, ONE_ROOM_IN } from './find';
import { furnished } from './furnish';
import { boxOf } from './planted.test-kit';
import { shut } from './shut.test-kit';

const GRAINS = 40_000;

/** Everything a matchbox is left on, one of each to a crowded room. */
const STORES: readonly Furnishing[] = [
  { thing: 'crate', perRoom: 1 },
  { thing: 'cardboard-box', perRoom: 1 },
  { thing: 'barrel', perRoom: 1 },
];
const OFFICE: readonly Furnishing[] = [
  { thing: 'desk', perRoom: 1 },
  { thing: 'filing-cabinet', perRoom: 1 },
  { thing: 'copier', perRoom: 0.5 },
  { thing: 'lab-bench', perRoom: 0.5 },
];

type Found = { setting: Setting; decor: readonly Furnishing[]; lying: Find };

const search = (decor: readonly Furnishing[], plenty = 1): Found[] =>
  Array.from({ length: GRAINS }, (_, grain) => ({
    ...shut(grain),
    plenty,
  })).flatMap((setting) => {
    const lying = findIn(setting, decor);
    return lying === null ? [] : [{ setting, decor, lying }];
  });

const stores = search(STORES);
const bare = search([{ thing: 'locker', perRoom: 2 }]);
const found = [...stores, ...search(OFFICE), ...bare];

/** How many matches there are in each find of this kind. */
const countsOf = (as: Find['as']): number[] =>
  found
    .filter(({ lying }) => lying.as === as)
    .map(({ lying }) => lying.matches);

describe('findIn', () => {
  it('lies in about one room in ONE_ROOM_IN, whatever stands there', () => {
    for (const lying of [stores, bare, search([])]) {
      const share = (lying.length / GRAINS) * ONE_ROOM_IN;
      assert.ok(share > 0.85 && share < 1.15, String(share));
    }
  });

  it('lies in twice as many rooms with twice the plenty, all the others’ among them', () => {
    const lucky = search(STORES, 2);
    const share = lucky.length / stores.length;
    assert.ok(share > 1.85 && share < 2.15, String(share));
    const at = new Map(
      lucky.map(({ setting, lying }) => [setting.grain, lying]),
    );
    for (const { setting, lying } of stores)
      assert.deepEqual(at.get(setting.grain), lying);
  });

  it('lies on the floor where nothing has a place for it, off the hole', () => {
    assert.ok(bare.every(({ lying }) => lying.at[1] < 0.001));
    for (const { setting } of bare) {
      const holed: Setting = { ...setting, hole: { qx: 1, qy: 0 } };
      const at = findIn(holed, [])?.at;
      assert.ok(
        at && !(Math.abs(at[0] - 0.75) < 0.1 && Math.abs(at[2] - 0.25) < 0.1),
      );
    }
  });

  it('is the same for the same setting', () => {
    for (const { setting, decor, lying } of found) {
      assert.deepEqual(findIn(setting, decor), lying);
    }
  });

  it('lies inside the room, on top of something or the floor, in nothing', () => {
    for (const { setting, decor, lying } of found) {
      const bounds = boxOf(lying);
      assert.ok(within(bounds, INSIDE));
      const quads = furnished(setting, decor).flat();
      const [x, y, z] = lying.at;
      const under = quads.filter((quad) => {
        const { least, most } = boundsOf([quad]);
        return (
          most[1] <= y &&
          y - most[1] < 0.001 &&
          least[0] <= x &&
          most[0] >= x &&
          least[2] <= z &&
          most[2] >= z
        );
      });
      assert.ok(under.length > 0 || y < 0.001, 'something under it');
      for (const quad of quads) {
        assert.ok(!overlap(boundsOf([quad]), bounds, -1e-6));
      }
    }
  });

  it('is a matchbox on things alone, a third of the finds there', () => {
    const [boxes, onThings] = [
      found.filter(({ lying }) => lying.as === 'matchbox'),
      found.filter(({ lying }) => lying.at[1] > 0.001),
    ];
    assert.ok(boxes.every(({ lying }) => lying.at[1] > 0.001));
    const share = boxes.length / onThings.length;
    assert.ok(share > 0.3 && share < 0.4, String(share));
  });

  it('is of one match to a full row in a box, few likelier, and of one loose', () => {
    const inBoxes = countsOf('matchbox');
    assert.deepEqual(
      [...new Set(inBoxes)].toSorted((a, b) => a - b),
      Array.from({ length: MATCHBOX_HOLDS }, (_, i) => i + 1),
    );
    const few = inBoxes.filter((count) => count <= MATCHBOX_HOLDS / 2);
    assert.ok(few.length > inBoxes.length / 2);
    assert.deepEqual([...new Set(countsOf('matches'))], [1]);
  });

  it('lies under a standing eye', () => {
    for (const { lying } of found) assert.ok(lying.at[1] < 0.3);
  });
});
