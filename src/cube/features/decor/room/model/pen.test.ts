import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import type { Furnishing } from '@/cube/shared/lib/thing';
import {
  BALLPOINT_BLUE,
  type Find,
  type LyingPen,
  penQuads,
  planted,
  type Setting,
} from '@/cube/entities/world';

import { type Bounds, boundsOf, INSIDE, overlap, within } from '../../place';
import { BOXES, findIn, ONE_ROOM_IN } from './find';
import { stoodIn } from './furnish';
import { penIn } from './pen';
import { boxOf, plantedSetting } from './planted.test-kit';
import { acrossFloor, welcomeIn } from './welcome';

const GRAINS = 40_000;

const shut = (grain: number): Setting => ({
  room: { n: 4, x: 3n, y: 5n },
  closed: [true, true, true, true],
  doors: [false, false, false, false],
  hole: null,
  grain,
  isRestroom: false,
});

const OFFICE: readonly Furnishing[] = [
  { thing: 'desk', perRoom: 0.7 },
  { thing: 'crate', perRoom: 2 },
  { thing: 'cardboard-box', perRoom: 1 },
];

type Found = { setting: Setting; find: Find | null; pen: LyingPen };

const search = (decor: readonly Furnishing[]): Found[] =>
  Array.from({ length: GRAINS }, (_, grain) => shut(grain)).flatMap(
    (setting) => {
      const find = findIn(setting, decor);
      const pen = penIn(setting, find, decor);
      return pen === null ? [] : [{ setting, find, pen }];
    },
  );

const office = search(OFFICE);

/** What `pen` takes up where it lies. */
const spaceOf = (pen: LyingPen): Bounds => boundsOf(penQuads(pen));

/** The things of `setting`'s room whose top `pen` lies on. */
const thingsUnder = (
  { setting, pen }: Found,
  decor: readonly Furnishing[],
): string[] =>
  stoodIn(setting, decor)
    .filter(({ quads }) =>
      quads.some((quad) => {
        const { least, most } = boundsOf([quad]);
        const [x, y, z] = pen.at;
        const isFlat = quad.normal[1] > 0.999;
        const isUnder = Math.abs(most[1] - y) < 0.001;
        const isOver =
          least[0] <= x && x <= most[0] && least[2] <= z && z <= most[2];
        return isFlat && isUnder && isOver;
      }),
    )
    .map(({ thing }) => thing);

describe('penIn', () => {
  it('lies in about as many rooms as a matchbox does', () => {
    const share = (office.length / GRAINS) * (ONE_ROOM_IN / BOXES);
    assert.ok(share > 0.8 && share < 1.1, String(share));
  });

  it('is never on the floor', () => {
    assert.deepEqual(search([{ thing: 'locker', perRoom: 2 }]), []);
    assert.ok(office.every(({ pen }) => pen.at[1] > 0.05));
  });

  it('lies on a desk wherever the room has one', () => {
    let desks = 0;
    for (const each of office) {
      const things = stoodIn(each.setting, OFFICE).map(({ thing }) => thing);
      const under = thingsUnder(each, OFFICE);
      assert.ok(under.length > 0);
      if (!things.includes('desk')) continue;
      desks += 1;
      assert.ok(under.includes('desk'), under.join(' '));
    }
    assert.ok(desks > 100 && desks < office.length);
  });

  it('lies inside the room, in nothing, the room’s find included', () => {
    let beside = 0;
    for (const { setting, find, pen } of office) {
      const space = spaceOf(pen);
      assert.ok(within(space, INSIDE));
      for (const { quads } of stoodIn(setting, OFFICE)) {
        for (const quad of quads) {
          assert.ok(!overlap(boundsOf([quad]), space, -1e-6));
        }
      }
      if (find === null) continue;
      beside += 1;
      // Turned, two boxes may touch where the things in them do not.
      if (overlap(boxOf(find), space, -1e-6)) {
        assert.ok(acrossFloor(find.at, pen.at) > 0.005);
      }
    }
    assert.ok(beside > 20);
  });

  it('is the same for the same setting, and of its own ink in each', () => {
    for (const { setting, find, pen } of office) {
      assert.deepEqual(penIn(setting, find, OFFICE), pen);
    }
    const inks = new Set(office.map(({ pen }) => pen.ink));
    assert.ok(inks.size > 0.98 * office.length);
  });
});

describe('penIn by the welcome matchbox', async () => {
  const welcome = await welcomeIn(planted);
  const setting = await plantedSetting(welcome.room);
  const pen = penIn(setting, welcome);

  it('is each player’s first, ballpoint blue', () => {
    const first = { ink: BALLPOINT_BLUE, isWelcome: true };
    assert.partialDeepStrictEqual(pen, { ...pick(welcome, 'room'), ...first });
  });

  it('lies on the same desk, within a hand of it and clear of it', () => {
    assert.ok(pen !== null);
    assert.ok(Math.abs(pen.at[1] - welcome.at[1]) < 1e-9);
    const off = acrossFloor(pen.at, welcome.at);
    assert.ok(off > 0.01 && off < 0.06, String(off));
    assert.ok(!overlap(boxOf(welcome), spaceOf(pen), -1e-6));
  });
});
