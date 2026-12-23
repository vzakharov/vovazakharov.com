import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  dot,
  MATCH,
  minus,
  plus,
  times,
  type Vec3,
  type Walls,
} from '@/cube/entities/world';

import type { Holed, Player } from '../../body';
import { play } from '../../play';
import { allOpen, FRAME, holed } from '../../play.test-kit';
import { glowOf } from './glow';
import { handsOf } from './hands';
import { cuesOf, holds, lastOf, lit, order, through } from './matches.test-kit';

const allShut: Walls = {
  isOpenEast: () => false,
  isOpenSouth: () => false,
};

/** Every frame of `lit`'s match thrown by a body moved `over`, until nothing is left of it. */
function thrown(
  over: Partial<Player['pose']> = {},
  walls: Walls = allOpen,
  here: Holed | null = null,
): Player[] {
  const start = { ...lit, pose: { ...lit.pose, ...over } };
  const flicking = play(start, order('away'), FRAME, walls, here);
  const played = through(flicking, 5, {}, walls, here);
  assert.equal(lastOf(played).thrown, null, 'gone in the end');
  return played;
}

/** The corners of the match `player` holds or has thrown, the one thing of wood there is. */
const cornersOf = (player: Player): Vec3[] =>
  handsOf(player)
    .filter(({ surface }) => surface === 'wood')
    .flatMap(({ corners }) => corners);

/** Where the middle of that match is, null where there is none. */
function middleOf(player: Player): Vec3 | null {
  const corners = cornersOf(player);
  let sum: Vec3 = [0, 0, 0];
  for (const at of corners) sum = plus(sum, at);
  return corners.length === 0 ? null : times(sum, 1 / corners.length);
}

const flying = (played: readonly Player[]): Player[] =>
  played.filter((player) => player.thrown !== null);

const YAWS = [0, 0.7, 1.9, 3.1, 4.4, 5.5];

describe('a match thrown away', () => {
  it('leaves the hand where it was held, and jumps nowhere on its way', () => {
    const played = thrown();
    const middles = played.map((player) => middleOf(player));
    const gone = middles.indexOf(null);
    assert.ok(gone * FRAME > 2, 'lies there a while');
    assert.ok(middles.slice(gone).every((middle) => middle === null));
    for (const [index, middle] of middles.slice(1, gone).entries()) {
      const before = middles[index];
      assert.ok(middle && before);
      const moved = minus(middle, before);
      assert.ok(Math.sqrt(dot(moved, moved)) < 0.03, `frame ${String(index)}`);
    }
  });

  it('comes down flat on the floor, ahead and in the room', () => {
    for (const u of [0.2, 0.5, 0.8]) {
      for (const yaw of YAWS) {
        for (const scale of [1, 0.5]) {
          const played = flying(thrown({ u, v: 0.3, yaw, scale }, allShut));
          const seen = played
            .filter((_, index) => index % 5 === 0)
            .map((player) => cornersOf(player));
          for (const [x, y, z] of seen.flat()) {
            assert.ok(x > 0 && x < 1 && z > 0 && z < 1 && y > -1e-3);
          }
          const lies = seen.findLast((corners) => corners.length > 0);
          assert.ok(lies);
          const top = Math.max(...lies.map(([, y]) => y));
          assert.ok(top < MATCH.head * 3 * scale, 'flat');
        }
      }
    }
  });

  it('lies where it fell while its thrower walks off and turns', () => {
    const landed = flying(thrown()).find(({ cues }) =>
      cues.some((cue) => cue.cue === 'match' && cue.does === 'lands'),
    );
    assert.ok(landed);
    const [still, walked] = [{}, { walk: 1, turnKeys: 1 }].map((input) =>
      lastOf(through(landed, 1, input)),
    );
    assert.ok(still && walked);
    assert.notDeepEqual(still.pose, walked.pose);
    assert.deepEqual(cornersOf(still), cornersOf(walked));
  });

  it('falls into the hole in the floor', () => {
    const { u, v } = { u: 0.25 + 0.55, v: 0.25 + 0.16 };
    const played = thrown({ u, v, yaw: Math.PI }, allOpen, holed);
    const lowest = Math.min(
      ...flying(played).map((player) => middleOf(player)?.[1] ?? 0),
    );
    assert.ok(lowest < -0.1);
  });

  it('gives a light that dies down until it lands, and smokes after', () => {
    const played = flying(thrown());
    const landing = played.findIndex(
      ({ cues }) => cuesOf([{ ...lit, cues }]).length > 0,
    );
    assert.ok(landing > 0);
    for (const [index, player] of played.entries()) {
      assert.equal(glowOf(player) !== null, index < landing);
      assert.equal(holds(handsOf(player), 'flame'), index < landing);
    }
    const lights = played
      .slice(0, landing)
      .map((player) => glowOf(player)?.bright);
    assert.ok((lights.at(-1) ?? 1) < 0.7 * (lights[0] ?? 0));
    assert.ok(
      played
        .slice(landing + 1, -10)
        .every((player) => holds(handsOf(player), 'paper')),
    );
  });
});
