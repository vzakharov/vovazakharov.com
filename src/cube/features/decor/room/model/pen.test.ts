import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PenKind } from '@/cube/shared/backend-protocol';
import type { Furnished } from '@/cube/shared/lib/thing';
import {
  type Find,
  lyingAt,
  type LyingPen,
  penQuads,
  type Setting,
} from '@/cube/entities/world';

import { type Bounds, boundsOf, INSIDE, overlap, within } from '../../place';
import { BOXES, findIn, ONE_ROOM_IN } from './find';
import { stoodIn } from './furnish';
import { penIn } from './pen';
import { boxOf } from './planted.test-kit';
import { acrossFloor } from './welcome';

const GRAINS = 40_000;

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
const OFFICE: Furnished = {
  decor: [{ thing: 'desk', perRoom: 0.7 }, ...STORE.decor],
};
const LECTURES: Furnished = {
  decor: [
    { thing: 'whiteboard', perRoom: 0.4 },
    { thing: 'chair-stack', perRoom: 0.8 },
  ],
};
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

const search = (furnished: Furnished, grains = GRAINS): Found[] =>
  Array.from({ length: grains }, (_, grain) => shut(grain)).flatMap(
    (setting) => {
      const find = findIn(setting, furnished.decor);
      const pen = penIn(setting, find, furnished);
      return pen === null ? [] : [{ furnished, setting, find, pen }];
    },
  );

const office = search(OFFICE);
const lab = search(LAB, GRAINS / 2);
const lectures = search(LECTURES, GRAINS / 10);
const nursery = search(NURSERY);
const everywhere = [office, lab, lectures, nursery].flat();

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

/** Asserts that `found` are of `kinds` and no others, each about as often. */
function areAlike(found: readonly Found[], kinds: readonly PenKind[]): void {
  assert.deepEqual(new Set(found.map(({ pen }) => pen.kind)), new Set(kinds));
  for (const kind of kinds) {
    const count = found.filter(({ pen }) => pen.kind === kind).length;
    const share = (count / found.length) * kinds.length;
    assert.ok(share > 0.75 && share < 1.25, `${kind}: ${String(share)}`);
  }
}

describe('penIn', () => {
  it('lies in about as many of the rooms with a desk as a matchbox does of any', () => {
    const share =
      (office.length / having(OFFICE, 'desk')) * (ONE_ROOM_IN / BOXES);
    assert.ok(share > 0.8 && share < 1.1, String(share));
  });

  it('is what one writes with at a desk or a lab bench, and lies on nothing else there', () => {
    for (const each of office) assert.ok(thingsUnder(each).includes('desk'));
    for (const each of lab) assert.ok(thingsUnder(each).includes('lab-bench'));
    areAlike(office, ['ballpoint', 'pencil']);
    areAlike(lab, ['ballpoint', 'pencil', 'marker']);
    assert.deepEqual(search(STORE), []);
  });

  it('is a marker in the tray of every third whiteboard', () => {
    const boards = having(LECTURES, 'whiteboard', GRAINS / 10);
    const share = lectures.length / boards;
    assert.ok(share > 0.28 && share < 0.36, String(share));
    areAlike(lectures, ['marker']);
    for (const each of lectures) {
      assert.ok(thingsUnder(each).includes('whiteboard'));
    }
  });

  it('lies on the floor and on things alike where its kind is strewn about', () => {
    areAlike(nursery, ['crayon']);
    const share = (nursery.length / GRAINS) * (ONE_ROOM_IN / BOXES);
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

  it('is the same for the same setting, and of its own ink in each', () => {
    for (const { furnished, setting, find, pen } of everywhere) {
      assert.deepEqual(penIn(setting, find, furnished), pen);
    }
    const inks = new Set(office.map(({ pen }) => pen.ink));
    assert.ok(inks.size > 0.98 * office.length);
  });
});
