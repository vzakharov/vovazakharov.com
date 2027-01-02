import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Spot } from '../../line';
import { maze } from '../../maze';
import { METRO_FLOOR, STEPS_DOWN } from '../../metro';
import { cellsFrom, type Room, stepped, STEPS } from '../../room';
import { planted, turnedCorner } from '../../wall';
import { offSide } from './flight';
import { heightAt, mazeBuilt } from './footing';

const rolled = maze(planted);
const { footingOf } = mazeBuilt(rolled);

/** Stations whose pits go over the corners of the rooms their platforms end in, each in the middle of its patch. */
const PATCHES = [
  { x: 321_350n, y: 518_439n },
  { x: 202_923n, y: 252_734n },
  { x: 264_335n, y: 261_280n },
  // Its pit leaves a wedge of the platform at the end, too thin to step onto.
  { x: 351_609n, y: 264_516n },
];
const ACROSS = 34;
/** The shortest end of a platform that steps are due at, in room sides. */
const SHORT = 0.5;

/** A stretch of a platform's end, from its first point to its last, in rooms from the patch's corner. */
type Stretch = { points: readonly [Spot, Spot]; room: Room };

const isSame = ([ax, ay]: Spot, [bx, by]: Spot): boolean =>
  Math.hypot(ax - bx, ay - by) < 1e-6;
const lengthOf = ({ points: [a, b] }: Stretch): number =>
  Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Whether `top` is on a stretch. */
const isOn = (top: Spot, stretch: Stretch): boolean => {
  const [a, b] = stretch.points;
  const round =
    Math.hypot(a[0] - top[0], a[1] - top[1]) +
    Math.hypot(b[0] - top[0], b[1] - top[1]);
  return round - lengthOf(stretch) < 1e-6;
};

/** The ends of the platforms in a patch, each all the stretches that go on into one another. */
function endsOf(stretches: readonly Stretch[]): Stretch[][] {
  const left = new Set(stretches);
  const ends: Stretch[][] = [];
  for (const first of left) {
    left.delete(first);
    const end = [first];
    for (const one of end)
      for (const other of left)
        if (one.points.some((a) => other.points.some((b) => isSame(a, b)))) {
          left.delete(other);
          end.push(other);
        }
    ends.push(end);
  }
  return ends;
}

type InPatchParams = { u: number; v: number };

describe('the steps up to a platform', () => {
  for (const middle of PATCHES)
    it(`go up to every end of one once, about ${String(middle.x)}, ${String(middle.y)}`, () => {
      const corner = {
        x: middle.x - BigInt(ACROSS / 2),
        y: middle.y - BigInt(ACROSS / 2),
      };
      const rooms = cellsFrom(corner, ACROSS)
        .map((cell): Room => ({ n: METRO_FLOOR, ...cell }))
        .filter((room) => rolled.groundOf(room) === 'tunnel');
      const inPatch = (room: Room, { u, v }: InPatchParams): Spot => [
        Number(room.x - corner.x) + u,
        Number(room.y - corner.y) + v,
      ];
      const stretches = rooms.flatMap((room) =>
        footingOf(room).edges.map(
          ({ a, b }): Stretch => ({
            points: [inPatch(room, a), inPatch(room, b)],
            room,
          }),
        ),
      );
      const tops = rooms.flatMap((room) =>
        footingOf(room)
          .flights.filter(({ landing }) => landing === 0)
          .map(({ side, at }) =>
            inPatch(room, offSide(side, at + STEPS_DOWN.wide / 2, 0)),
          ),
      );
      // One the patch cuts off may have its steps past it.
      const whole = endsOf(stretches).filter(
        (end) =>
          end.reduce((sum, one) => sum + lengthOf(one), 0) > SHORT &&
          end
            .flatMap(({ points }) => points.flat())
            .every((on) => on > 1 && on < ACROSS - 1),
      );
      assert.ok(whole.length > 1, `${whole.length} ends`);
      for (const end of whole) {
        const up = tops.filter((top) => end.some((one) => isOn(top, one)));
        const at = end.map(({ room }) => `${room.x}/${room.y}`).join(' ');
        assert.equal(up.length, 1, at);
      }
      for (const room of rooms)
        for (const { side, at, landing } of footingOf(room).flights) {
          if (landing > 0) continue;
          const over = footingOf(stepped(room, STEPS[side]));
          for (const along of [0.1, 0.5, 0.9])
            for (const out of [0.1, 0.5, 0.9]) {
              const on = offSide(
                turnedCorner(side, 2),
                at + along * STEPS_DOWN.wide,
                out * STEPS_DOWN.landing,
              );
              assert.equal(heightAt(over, on), 0, 'no platform past the top');
            }
        }
    });
});
