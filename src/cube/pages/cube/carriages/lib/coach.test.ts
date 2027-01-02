import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chanceAt } from '@/dice/shared/roll';

import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import {
  COACH,
  cross,
  dot,
  minus,
  plus,
  times,
  type TrainLook,
  TRAINS,
  type Vec3,
} from '@/cube/entities/world';

import { coachOf } from './coach';
import { NOSE_AT } from './frame';
import { packed } from './pack';
import type { Plate } from './plates';

const KINDS = ['old', 'steel', 'window', 'office'] as const;

/** A few lines' trains of each kind. */
const LOOKS = KINDS.flatMap((kind) =>
  [1, 2, 3].map(
    (nth): TrainLook => ({
      kind,
      carriages: TRAINS[kind].carriages[0],
      worn: nth / 4,
      looksBy: 7919 * nth,
    }),
  ),
);

const SIDE_AT = COACH.half * ROOM_METRES;
const ROOF = COACH.roof * ROOM_METRES;

/** What is turned half round. */
const turned = ([x, y, z]: Vec3): Vec3 => [-x, y, -z];

const turnedAll = ([a, b, c, d]: Plate['around']) =>
  [turned(a), turned(b), turned(c), turned(d)] as const;

/** A half and the one behind it, which is its twin turned round, cabs at both ends. */
function wholeOf(look: TrainLook): readonly Plate[] {
  const half = coachOf(look).half(true);
  return [
    ...half,
    ...half.map((plate) => ({
      ...plate,
      around: turnedAll(plate.around),
      normals: turnedAll(plate.normals),
    })),
  ];
}

const bytesOf = (look: TrainLook): string =>
  Buffer.from(packed(coachOf(look).half(true)).vertices).toString('base64');

type Met = { far: number; isFront: boolean };

/** Whether what one meets there is behind the `first` met, or is the back of one and the same sheet. */
const isBehind = (hit: Met, first: Met): boolean =>
  hit.far > first.far + (hit.isFront ? 1e-9 : -1e-9);

/** How far from `from` the way `to` a face is hit, and whether on its front; null where it is not. */
function hitOn(
  { around: [a, b, c, d] }: Plate,
  from: Vec3,
  to: Vec3,
): Met | null {
  const faces = cross(minus(c, a), minus(d, b));
  const along = dot(faces, to);
  if (Math.abs(along) < 1e-9) return null;
  const far = dot(faces, minus(a, from)) / along;
  if (far <= 0) return null;
  const at = plus(from, times(to, far));
  const isIn = [a, b, c, d].every((corner, nth, all) => {
    const side = minus(all[(nth + 1) % 4] ?? corner, corner);
    return dot(cross(side, minus(at, corner)), faces) >= -1e-9;
  });
  return isIn ? { far, isFront: along < 0 } : null;
}

describe("a train's carriage", () => {
  it('keeps to the room it has beside a platform and under a ceiling', () => {
    for (const look of LOOKS)
      for (const { around, coat } of coachOf(look).half(true))
        for (const [x, y, z] of around) {
          const said = `${look.kind}'s ${coat.part} at ${x}, ${y}, ${z}`;
          assert.ok(Math.abs(z) <= SIDE_AT + 0.06, said);
          assert.ok(y <= ROOF + 0.02 && y >= -0.8, said);
          assert.ok(x >= -1e-6 && x <= NOSE_AT + 0.6, said);
        }
  });

  it('has no hole to look into the back of it through, from outside or from a seat', () => {
    const LOOKED = 250;
    let thrown = 0;
    const die = () => {
      thrown += 1;
      return chanceAt(20, thrown);
    };
    for (const look of LOOKS) {
      const faces = wholeOf(look).filter(
        ({ coat }) => coat.surface !== 'glass',
      );
      const backs: string[] = [];
      for (let nth = 0; nth < LOOKED; nth += 1) {
        const from: Vec3 =
          nth % 2 === 0
            ? [14 * die() - 7, 2 * die() + 0.1, die() < 0.5 ? -2.2 : 2.2]
            : [6 * die() - 3, 1.2 + 0.5 * die(), 0.4 * die() - 0.2];
        const at: Vec3 = [9 * die() - 4.5, 1.9 * die() + 0.05, 2 * die() - 1];
        let first: Met = { far: Infinity, isFront: true };
        let met = '';
        for (const face of faces) {
          const hit = hitOn(face, from, minus(at, from));
          if (hit === null || isBehind(hit, first)) continue;
          first = hit;
          met = `${face.coat.part} ${face.coat.surface} from ${from.join(', ')} to ${at.join(', ')}`;
        }
        if (!first.isFront) backs.push(met);
      }
      // A rim stands millimetres proud of what it runs round, with no back.
      assert.ok(
        backs.length <= LOOKED / 100,
        `${look.kind} ${look.looksBy}: ${backs.join('; ')}`,
      );
    }
  });

  it('is built one way for one line, and another for another', () => {
    for (const look of LOOKS) assert.equal(bytesOf(look), bytesOf(look));
    assert.equal(
      new Set(LOOKS.map((look) => bytesOf(look))).size,
      LOOKS.length,
    );
  });
});
