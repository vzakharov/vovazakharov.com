import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { type CarriageAt, METRO_FLOOR, roomKey } from '@/cube/entities/world';

import { allRidden, type CarriageNow, keepTrack } from './riders';
import { bodyOn, type Track, visitorAt } from './visitors';

const OF = { line: 7, train: 0, carriage: 1 } as const;

/** Its carriage, `along` a straight that runs east. */
const eastward =
  (along: number): CarriageNow =>
  ({ line }) => {
    const carriage: CarriageAt = {
      along,
      at: [100 + along, 50.5],
      way: [1, 0],
    };
    return line === OF.line ? carriage : null;
  };

const at = (x: number, y: number) => ({
  room: roomKey({
    n: METRO_FLOOR,
    x: BigInt(Math.floor(x)),
    y: BigInt(Math.floor(y)),
  }),
  u: x - Math.floor(x),
  v: y - Math.floor(y),
  yaw: 0,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
});
const seat = { ...OF, ahead: 0.5, right: 0.1, turned: 0 };

/** Where the one body of `tracks` is drawn, in rooms across the floor. */
function drawn(tracks: ReadonlyMap<string, Track>, now: number) {
  const track = tracks.get('her');
  assert.ok(track !== undefined);
  const { room, feet } = bodyOn(track, now);
  return [Number(room.x) + feet[0], Number(room.y) + feet[2]] as const;
}

const near = (one: readonly number[], other: readonly number[]): void => {
  const off = Math.hypot(...one.map((way, axis) => way - (other[axis] ?? 0)));
  assert.ok(off < 1e-6, `${String(one)} and not ${String(other)}`);
};

describe('a body on a train', () => {
  it('keeps its seat in it with no word from its player', () => {
    const tracks = new Map<string, Track>();
    const pose = { ...at(100.5, 50.6), aboard: seat };
    keepTrack(tracks, { id: 'her', pose }, visitorAt(pose), eastward(0));
    const late = performance.now() + 1000;
    near(drawn(allRidden(tracks, eastward(0)), late), [100.5, 50.6]);
    near(drawn(allRidden(tracks, eastward(8.25)), late), [108.75, 50.6]);
  });

  it('is where it was last told of on a line the page does not know', () => {
    const tracks = new Map<string, Track>();
    const aboard = { ...seat, line: 8 };
    const pose = { ...at(100.5, 50.6), aboard };
    keepTrack(tracks, { id: 'her', pose }, visitorAt(pose), eastward(0));
    const late = performance.now() + 1000;
    near(drawn(allRidden(tracks, eastward(8.25)), late), [100.5, 50.6]);
  });

  it('walks in it as it goes, from the seat it had to the one it has', () => {
    const tracks = new Map<string, Track>();
    const pose = { ...at(100.5, 50.6), aboard: seat };
    keepTrack(tracks, { id: 'her', pose }, visitorAt(pose), eastward(0));
    const on = { ...at(104.7, 50.6), aboard: { ...seat, ahead: 0.7 } };
    keepTrack(tracks, { id: 'her', pose: on }, visitorAt(on), eastward(4));
    const { receivedAt } = tracks.get('her') ?? { receivedAt: 0 };
    const moved = allRidden(tracks, eastward(6));
    near(drawn(moved, receivedAt), [106.5, 50.6]);
    near(drawn(moved, receivedAt + 1000), [106.7, 50.6]);
  });

  it('steps off onto where it is told of', () => {
    const tracks = new Map<string, Track>();
    const pose = { ...at(100.5, 50.6), aboard: seat };
    keepTrack(tracks, { id: 'her', pose }, visitorAt(pose), eastward(0));
    const off = at(100.5, 50.9);
    keepTrack(tracks, { id: 'her', pose: off }, visitorAt(off), eastward(0));
    const late = performance.now() + 1000;
    near(drawn(allRidden(tracks, eastward(9)), late), [100.5, 50.9]);
  });

  it('leaves everybody else where they are', () => {
    const tracks = new Map<string, Track>();
    const pose = at(90.5, 50.6);
    keepTrack(tracks, { id: 'her', pose }, visitorAt(pose), eastward(0));
    assert.equal(allRidden(tracks, eastward(1)), tracks);
  });
});
