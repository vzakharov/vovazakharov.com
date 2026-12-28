import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  dot,
  type Facet,
  minus,
  plus,
  type Takeable,
  times,
  type Vec3,
} from '@/cube/entities/world';

import {
  askedOf,
  foundOf,
  type Input,
  type Player,
  standingAt,
} from '../../../body';
import { type Around, NONE_AROUND, play } from '../../../play';
import { allOpen, fire, FRAME, room, use } from '../../../play/index.test-only';
import {
  acted,
  allShut,
  beside,
  BOX,
  cornersOf,
  cuesOf,
  held,
  holds,
  lastOf,
  lit,
  order,
  stagesOf,
  through,
} from '../../match/index.test-only';
import { handsOf, sheetOf } from './hands';

const lying = { room, at: [0.4, 0.16, 0.5], yaw: 0.4 } as const;
const having = (find: Takeable): Around => ({ ...NONE_AROUND, finds: [find] });

const withBox = having({ ...lying, as: 'matchbox', matches: 2 });
const withMatch = having({ ...lying, as: 'matches', matches: 1 });
const withPen = having({ ...lying, as: 'pen', kind: 'ballpoint', ink: 0 });
const withSheet = having({
  ...lying,
  at: [0.4, 0, 0.5],
  as: 'haunted-sheet',
  beat: 0,
});

/** How far `at` is from the nearest point of a rectangle. */
function apartFrom({ corners: [a, b, , d] }: Facet, at: Vec3): number {
  const out = minus(at, a);
  let nearest = a;
  for (const side of [minus(b, a), minus(d, a)]) {
    const share = dot(out, side) / dot(side, side);
    nearest = plus(nearest, times(side, Math.min(1, Math.max(0, share))));
  }
  return Math.hypot(...minus(at, nearest));
}

const skinOf = (player: Player): number =>
  cornersOf(handsOf(player), 'skin').length;

describe('taking a find', () => {
  it('waits with its hand on the box for the world, then has it', () => {
    let asked = 0;
    const played = acted(withBox, (player) => {
      if (askedOf(player) === 'take') asked += 1;
      return { told: asked > 30 ? 'done' : null };
    });
    assert.deepEqual(stagesOf(played), ['reaching', 'asking', 'raising']);
    assert.ok(asked > 30);
    assert.deepEqual(cuesOf(played), [{ cue: 'matchbox' }]);
    for (const player of played) {
      const isHeld = player.found?.stage === 'raising';
      assert.equal(holds(handsOf(player), 'paper'), isHeld);
    }
    assert.equal(lastOf(played).pose.u, beside.pose.u);
  });

  it('opens it on the matches in it, and shuts it', () => {
    const played = acted(withBox, () => ({ told: 'done' }));
    const matchSeen = played.map((player) => holds(handsOf(player), 'wood'));
    const [first, last] = [
      matchSeen.indexOf(true),
      matchSeen.lastIndexOf(true),
    ];
    assert.ok((last - first) * FRAME > 1, 'long enough to be seen');
    assert.ok(matchSeen.slice(first, last).every(Boolean));
    assert.ok(last < played.length - 10, 'shut before it is put away');
  });

  it('is of loose matches with no box to them', () => {
    const played = acted(withMatch, () => ({ told: 'done' }));
    assert.deepEqual(stagesOf(played), ['reaching', 'raising']);
    assert.ok(played.every((player) => !holds(handsOf(player), 'paper')));
    assert.ok(played.some((player) => holds(handsOf(player), 'wood')));
    assert.deepEqual(cuesOf(played), [{ cue: 'match', does: 'comes up' }]);
  });

  it('has a pen’s cap off and on again, held all the while', () => {
    const played = acted(withPen, () => ({ told: 'done' }));
    assert.deepEqual(cuesOf(played), [{ cue: 'cap' }]);
    const off = played
      .flatMap(({ found }) => (found === null ? [] : [foundOf(found)]))
      .filter(({ drawn }) => drawn > 0);
    assert.ok(off.some(({ drawn }) => drawn === 1));
    assert.ok(off.every(({ helping }) => helping === 1));
  });

  it('has a sheet up in both hands', () => {
    const played = acted(withSheet, () => ({ told: 'done' }));
    const alone = skinOf(played[5] ?? beside);
    assert.ok(alone > 0);
    assert.ok(played.some((player) => skinOf(player) === 2 * alone));
  });

  it('comes away empty when refused', () => {
    const played = acted(withBox, () => ({ told: 'refused' }));
    assert.deepEqual(stagesOf(played), ['reaching', 'withdrawing']);
    assert.deepEqual(cuesOf(played), []);
    assert.ok(played.every((player) => !holds(handsOf(player), 'paper')));
  });

  it('is beyond a small body, and one looking away', () => {
    for (const over of [{ scale: 0.5 }, { yaw: 0 }]) {
      const start = standingAt({ ...beside.pose, ...over });
      const next = play(start, use, FRAME, allOpen, null, withBox);
      assert.equal(next.found, null);
    }
  });
});

describe('taking a find on the move', () => {
  const run: Partial<Input> = { walk: 1, running: true };
  const told: Partial<Input> = { told: 'done' };

  it('keeps the feet and the gaze the player’s, all the way', () => {
    const played = acted(withBox, () => ({ ...told, ...run, yawBy: 0.01 }));
    const free = through(beside, (played.length - 1) * FRAME, {
      ...run,
      yawBy: 0.01,
    });
    const [last, unhindered] = [lastOf(played), free[played.length - 2]];
    assert.ok(unhindered !== undefined);
    assert.ok(Math.abs(last.pose.yaw - unhindered.pose.yaw) < 1e-6);
    const went = Math.hypot(last.pose.u - 0.52, last.pose.v - 0.52);
    assert.ok(went + Math.abs(Number(last.pose.x - room.x)) > 0.5);
  });

  it('never has the feet wait for the world', () => {
    const played = acted(withBox, ({ found }) => ({
      ...run,
      told: (found?.foundFor ?? 0) > 1 ? 'done' : null,
    }));
    const asking = played.filter(({ found }) => found?.stage === 'asking');
    const [first, last] = [asking.at(0)?.pose, asking.at(-1)?.pose];
    assert.ok(first !== undefined && last !== undefined);
    assert.ok(first.u !== last.u);
  });

  it('is drawn wherever the body has got to, another floor too', () => {
    const played = acted(withBox, () => ({ ...told, ...run }));
    const { found } = played[40] ?? beside;
    assert.equal(found?.stage, 'raising');
    for (const over of [{}, { x: 40n }, { n: 4 }]) {
      const pose = { ...beside.pose, ...over };
      const quads = handsOf({ ...beside, pose, found });
      assert.ok(quads.length > 0);
      for (const { corners } of quads) {
        for (const corner of corners) {
          assert.ok(
            Math.hypot(corner[0] - pose.u, corner[2] - pose.v) < 0.45,
            'within an arm of the body',
          );
        }
      }
    }
  });

  it('has it in the hand from when the world gives it, however far the body runs meanwhile', () => {
    for (const around of [withBox, withSheet]) {
      const played = acted(around, () => ({ ...told, ...run }));
      for (const player of played.filter((_, frame) => frame % 12 === 0)) {
        const quads = handsOf(player);
        const paper =
          sheetOf(player)?.facets ??
          quads.filter(({ surface }) => surface === 'paper');
        if (paper.length === 0) continue;
        const apart = Math.min(
          ...cornersOf(quads, 'skin').map((at) =>
            Math.min(...paper.map((quad) => apartFrom(quad, at))),
          ),
        );
        assert.ok(apart < 0.002, `apart by ${String(apart)}`);
      }
    }
  });

  it('is cut short by a matchbox’s key, by firing and by a door, each doing its own at once', () => {
    const looking = (from: Player): Player => {
      const raising = acted(withBox, () => told, from).find(
        ({ found }) => found?.stage === 'raising',
      );
      assert.ok(raising);
      return raising;
    };
    const free = looking(beside);
    const keyed = play(free, order({ box: BOX }), FRAME, allOpen, null);
    assert.equal(keyed.found, null);
    assert.equal(keyed.match?.box, BOX);

    const armed = looking(held);
    const fired = play(armed, fire, FRAME, allOpen, null);
    assert.equal(fired.found, null);
    assert.equal(lastOf(through(fired, 1.2)).match?.state, 'lit');

    const by = { ...free, pose: { ...free.pose, u: 0.75, v: 0.75, yaw: 0 } };
    const opened = play(by, use, FRAME, allShut, null);
    assert.equal(opened.found, null);
    assert.notEqual(opened.door, null);
  });

  it('goes on through a press that nothing answers', () => {
    const reaching = play(beside, use, FRAME, allOpen, null, withBox);
    for (const press of [use, fire, order('denied')]) {
      const next = play(reaching, press, FRAME, allOpen, null);
      assert.equal(next.found?.stage, 'reaching');
    }
  });

  it('hears nothing told in the frame it is begun in, which is of another', () => {
    const input = { ...use, ...told };
    const begun = play(beside, input, FRAME, allOpen, null, withBox);
    assert.equal(begun.found?.told, null);
  });

  it('has a match in the hands out of the way meanwhile, a burning one still burning', () => {
    for (const from of [held, lit]) {
      const played = acted(withMatch, () => told, from);
      assert.ok(played.some(({ match }) => match?.handsUp === 0));
      const after = lastOf(through(lastOf(played), 1));
      assert.equal(after.match?.handsUp, 1);
      assert.equal(after.match.state, from.match?.state);
      assert.equal(after.match.box, BOX);
    }
  });
});
