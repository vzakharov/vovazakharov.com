import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Furnishing } from '@/cube/shared/lib/thing';
import {
  type Lying,
  lyingAt,
  matchboxQuads,
  type Setting,
} from '@/cube/entities/world';

import { boundsOf, INSIDE, overlap, within } from './clear';
import { furnished } from './furnish';
import { matchboxIn, ONE_ROOM_IN } from './matchbox';

const GRAINS = 40_000;

const shut = (grain: number): Setting => ({
  room: { n: 4, x: 3n, y: 5n },
  closed: [true, true, true, true],
  doors: [false, false, false, false],
  hole: null,
  grain,
});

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

type Found = { setting: Setting; decor: readonly Furnishing[]; lying: Lying };

const search = (decor: readonly Furnishing[]): Found[] =>
  Array.from({ length: GRAINS }, (_, grain) => shut(grain)).flatMap(
    (setting) => {
      const lying = matchboxIn(setting, decor);
      return lying === null ? [] : [{ setting, decor, lying }];
    },
  );

const stores = search(STORES);
const found = [...stores, ...search(OFFICE)];

const boxOf = (lying: Lying) =>
  boundsOf(matchboxQuads(lyingAt(lying), 1, lying.room));

describe('matchboxIn', () => {
  it('lies in about one stored room in ONE_ROOM_IN', () => {
    const share = (stores.length / GRAINS) * ONE_ROOM_IN;
    assert.ok(share > 0.75 && share <= 1.1, String(share));
  });

  it('is never in a room with nothing to lie on', () => {
    const bare = [{ thing: 'locker' as const, perRoom: 2 }];
    assert.deepEqual(search(bare), []);
    assert.deepEqual(search([]), []);
  });

  it('is the same for the same setting', () => {
    for (const { setting, decor, lying } of found) {
      assert.deepEqual(matchboxIn(setting, decor), lying);
    }
  });

  it('lies inside the room, on top of something, in nothing', () => {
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
      assert.ok(under.length > 0, 'something under it');
      for (const quad of quads) {
        assert.ok(!overlap(boundsOf([quad]), bounds, -1e-6));
      }
    }
  });

  it('lies under a standing eye', () => {
    for (const { lying } of found) assert.ok(lying.at[1] < 0.3);
  });
});
