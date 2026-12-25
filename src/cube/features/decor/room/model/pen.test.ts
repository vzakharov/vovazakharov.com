import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PEN_KINDS, type PenKind } from '@/cube/shared/backend-protocol';
import type { Furnished } from '@/cube/shared/lib/thing';
import {
  type Find,
  lyingAt,
  type LyingPen,
  maze,
  mazeDoored,
  penQuads,
  planted,
  restroomBy,
  type Setting,
  settingOf,
  traits,
} from '@/cube/entities/world';

import { type Bounds, boundsOf, INSIDE, overlap, within } from '../../place';
import { findIn } from './find';
import { stoodIn } from './furnish';
import { penIn } from './pen';
import { boxOf } from './planted.test-kit';
import { acrossFloor } from './welcome';

const GRAINS = 10_000;

/** Where few rooms have a pen, and furnishing one takes little. */
const MORE_GRAINS = 4 * GRAINS;

const shut = (grain: number): Setting => ({
  room: { n: 4, x: 3n, y: 5n },
  closed: [true, true, true, true],
  doors: [false, false, false, false],
  hole: null,
  grain,
  isRestroom: false,
});

const LAB: Furnished = { decor: [{ thing: 'lab-bench', perRoom: 0.7 }] };
const STORE: Furnished = {
  decor: [
    { thing: 'crate', perRoom: 2 },
    { thing: 'cardboard-box', perRoom: 1 },
  ],
};
const OFFICE: Furnished = { decor: [{ thing: 'desk', perRoom: 0.7 }] };
const LECTURES: Furnished = { decor: [{ thing: 'whiteboard', perRoom: 0.4 }] };
const BATHROOM: Furnished = { decor: [{ thing: 'mirror', perRoom: 0.7 }] };
const NURSERY: Furnished = {
  strewn: ['crayon'],
  decor: [
    { thing: 'bed', perRoom: 0.8 },
    { thing: 'bookshelf', perRoom: 0.4 },
  ],
};

type Found = {
  furnished: Furnished;
  setting: Setting;
  find: Find | null;
  pen: LyingPen;
};

const search = (
  furnished: Furnished,
  grains = GRAINS,
  set: (grain: number) => Setting = shut,
): Found[] =>
  Array.from({ length: grains }, (_, grain) => set(grain)).flatMap(
    (setting) => {
      const find = findIn(setting, furnished.decor);
      const pen = penIn(setting, find, furnished);
      return pen === null ? [] : [{ furnished, setting, find, pen }];
    },
  );

/** The first restroom of floor 10, laid out as `grain` has it. */
function restroom(grain: number): Setting {
  const rolled = maze(planted.seed);
  const found = restroomBy(rolled, { n: 10, x: 0n, y: 0n });
  if (found === null) throw new Error('No restroom where one was');
  return {
    ...settingOf(mazeDoored(rolled), traits(planted.seed), found.room, null),
    grain,
  };
}

const office = search(OFFICE);
const lab = search(LAB, GRAINS / 2);
const lectures = search(LECTURES, GRAINS / 2);
const bathroom = search(BATHROOM, GRAINS / 2);
const restrooms = search(OFFICE, GRAINS / 10, restroom);
const store = search(STORE, MORE_GRAINS);
const nursery = search(NURSERY, MORE_GRAINS);
const everywhere = [
  office,
  lab,
  lectures,
  bathroom,
  restrooms,
  store,
  nursery,
].flat();

/** What `pen` takes up where it lies. */
const spaceOf = (pen: LyingPen): Bounds =>
  boundsOf(penQuads(lyingAt(pen), 1, pen.room, pen));

/** The things of its room whose top a pen lies on. */
const thingsUnder = ({ furnished, setting, pen }: Found): string[] =>
  stoodIn(setting, furnished.decor)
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

/** How many of the rooms furnished as `furnished` have a `thing` in them. */
const having = ({ decor }: Furnished, thing: string, grains = GRAINS): number =>
  Array.from({ length: grains }, (_, grain) =>
    stoodIn(shut(grain), decor),
  ).filter((things) => things.some((each) => each.thing === thing)).length;

/** Asserts that `found` are of the kinds of `shares` and no others, each about as often as its share. */
function areShared(
  found: readonly Found[],
  shares: Partial<Record<PenKind, number>>,
): void {
  const all = Object.values(shares).reduce((sum, share) => sum + share, 0);
  const kinds = PEN_KINDS.filter((kind) => kind in shares);
  assert.deepEqual(new Set(found.map(({ pen }) => pen.kind)), new Set(kinds));
  for (const kind of kinds) {
    const count = found.filter(({ pen }) => pen.kind === kind).length;
    const share = (count / found.length) * (all / (shares[kind] ?? 0));
    assert.ok(share > 0.75 && share < 1.25, `${kind}: ${String(share)}`);
  }
}

describe('penIn', () => {
  it('lies in every seventh room with a desk', () => {
    const share = (7 * office.length) / having(OFFICE, 'desk');
    assert.ok(share > 0.8 && share < 1.1, String(share));
  });

  it('is what one writes with at a desk or a lab bench', () => {
    for (const each of office) assert.ok(thingsUnder(each).includes('desk'));
    for (const each of lab) assert.ok(thingsUnder(each).includes('lab-bench'));
    areShared(office, { ballpoint: 3, pencil: 2 });
    areShared(lab, { ballpoint: 3, pencil: 2, marker: 2 });
  });

  it('is a lipstick under every seventh mirror, and by the sinks of every seventh restroom', () => {
    const mirrored = having(BATHROOM, 'mirror', GRAINS / 2);
    const shares = [
      bathroom.length / mirrored,
      restrooms.length / (GRAINS / 10),
    ];
    for (const share of shares) {
      assert.ok(7 * share > 0.8 && 7 * share < 1.1, shares.join(', '));
    }
    for (const each of [...bathroom, ...restrooms]) {
      assert.equal(each.pen.kind, 'lipstick');
      const under = thingsUnder(each);
      assert.ok(under.includes('mirror') || under.includes('sinks'));
    }
  });

  it('is of any kind on anything else, five times as rarely', () => {
    const share = (35 * store.length) / MORE_GRAINS;
    assert.ok(share > 0.7 && share < 1.1, String(share));
    areShared(store, {
      ballpoint: 6,
      marker: 6,
      pencil: 6,
      crayon: 5,
      lipstick: 1,
    });
    for (const each of store) assert.ok(thingsUnder(each).length > 0);
  });

  it('is a marker in the tray of every third whiteboard', () => {
    const boards = having(LECTURES, 'whiteboard', GRAINS / 2);
    const share = lectures.length / boards;
    assert.ok(share > 0.28 && share < 0.36, String(share));
    areShared(lectures, { marker: 1 });
    for (const each of lectures) {
      assert.ok(thingsUnder(each).includes('whiteboard'));
    }
  });

  it('lies on the floor and on things alike where its kind is strewn about', () => {
    areShared(nursery, { crayon: 1 });
    const share = (35 * nursery.length) / MORE_GRAINS;
    assert.ok(share > 0.8 && share < 1.1, String(share));
    const onBed = nursery.filter((each) => thingsUnder(each).includes('bed'));
    const onFloor = nursery.filter(({ pen }) => pen.at[1] < 0.001);
    assert.equal(onBed.length + onFloor.length, nursery.length);
    assert.ok(Math.min(onBed.length, onFloor.length) > nursery.length / 4);
  });

  it('lies inside the room, in nothing, the room’s find included', () => {
    let beside = 0;
    for (const { furnished, setting, find, pen } of everywhere) {
      const space = spaceOf(pen);
      assert.ok(within(space, INSIDE));
      for (const { quads } of stoodIn(setting, furnished.decor)) {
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

  it('is the same for the same setting, and not of one ink in all', () => {
    for (const { furnished, setting, find, pen } of everywhere) {
      assert.deepEqual(penIn(setting, find, furnished), pen);
    }
    const inks = new Set(office.map(({ pen }) => pen.ink));
    assert.ok(inks.size > 10, String(inks.size));
  });
});
