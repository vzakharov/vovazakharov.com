import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  dot,
  type Facet,
  forward,
  type LooseSheet,
  minus,
  plus,
  type ThingAt,
  TICKET,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import {
  askedOf,
  type Input,
  isSpread,
  type Player,
  type Spread,
  STILL,
  viewOf,
} from '../../../body';
import { NONE_AROUND, play } from '../../../play';
import { allOpen, FRAME, room } from '../../../play/index.test-only';
import {
  acted,
  beside,
  cornersOf,
  cuesOf,
  lastOf,
  stagesOf,
  through,
} from '../../match/index.test-only';
import { handsOf, sheetOf } from './hands';

const LYING: LooseSheet = {
  room,
  at: [0.4, 0, 0.5],
  yaw: 0.4,
  as: 'haunted-sheet',
  beat: 0,
};
const RUSTLE = { cue: 'sheet' } as const;

const spread: Spread = {
  sheet: LYING,
  held: [0.07, 0, 0.004],
  isTurned: false,
};

const facetsOf = (player: Player): readonly Facet[] =>
  sheetOf(player)?.facets ?? [];

/** The middle of the sheet in the hands of `player`, and how squarely its face looks at the eye, 1 to -1. */
function seenBy(player: Player): { middle: Vec3; facing: number } | null {
  const facets = facetsOf(player);
  if (facets.length === 0) return null;
  const [first, last] = [facets[0], facets.at(-1)];
  assert.ok(first && last);
  const middle = times(plus(first.corners[0], last.corners[2]), 0.5);
  const { ahead } = viewOf(player.pose);
  const facing =
    facets.reduce((sum, { normal }) => sum - dot(normal, ahead), 0) /
    facets.length;
  return { middle, facing };
}

/** How far the sheet's middle goes in the busiest of the frames `played`. */
function busiest(played: readonly Player[]): number {
  const middles = played.map((player) => seenBy(player)?.middle ?? null);
  return Math.max(
    ...middles.map((middle, i) => {
      const before = middles[i - 1];
      return middle && before ? Math.hypot(...minus(middle, before)) : 0;
    }),
  );
}

/** How near the skin of the hands of `player` comes to the middle of each side edge of the sheet's strips. */
function gripped(player: Player): readonly [left: number, right: number] {
  const skin = cornersOf(handsOf(player), 'skin');
  const facets = facetsOf(player);
  const nearest = (from: 0 | 1, to: 2 | 3): number =>
    Math.min(
      ...facets.flatMap(({ corners }) => {
        const [a, b] = [corners[from], corners[to]];
        const way = minus(b, a);
        return skin.map((at) => {
          const share = dot(minus(at, a), way) / dot(way, way);
          const near = plus(a, times(way, Math.min(1, Math.max(0, share))));
          return Math.hypot(...minus(at, near));
        });
      }),
    );
  return [nearest(0, 3), nearest(1, 2)];
}

const given = (over: Partial<Input>): Input => ({ ...STILL, ...over });

const open = lastOf(through(beside, 0.6, { spread }));
const over = lastOf(
  through(open, 0.6, { spread: { ...spread, isTurned: true } }),
);

describe('a sheet just taken', () => {
  const played = acted({ ...NONE_AROUND, finds: [LYING] }, () => ({
    told: 'done',
  }));

  it('is up in both hands, turned over to be read, and turned back', () => {
    const facing = played.flatMap((player) => {
      const { found } = player;
      const isUp = found?.stage === 'raising' && found.foundFor > 0.45;
      return isUp ? [seenBy(player)?.facing ?? 0] : [];
    });
    const back = facing.filter((share) => share < -0.95);
    assert.ok(back.length * FRAME > 1.8, 'long enough for two lines');
    assert.ok((facing[0] ?? 0) > 0.95);
    const down = facing.lastIndexOf(back.at(-1) ?? 0);
    assert.ok(facing.slice(down).some((share) => share > 0.95));
    assert.deepEqual(cuesOf(played), [RUSTLE, RUSTLE, RUSTLE]);
  });

  it('is by its edges in the hands all the way over', () => {
    const turning = played.filter(
      ({ found }) => found !== null && found.overFor > 0 && found.overFor < 0.5,
    );
    assert.ok(turning.length > 20);
    for (const player of turning) {
      const [left, right] = gripped(player);
      assert.ok(left < 0.005 && right < 0.005, `${left} and ${right}`);
    }
  });

  it('goes on to where it is to be spread from wherever it is, with no jump', () => {
    for (const from of [0.2, 0.7, 2, 4.5]) {
      const looking = played.find(
        ({ found }) => found?.stage === 'raising' && found.foundFor >= from,
      );
      assert.ok(looking);
      const on = through(looking, 1.5, { spread });
      assert.ok(isSpread(lastOf(on).found), `from ${from}`);
      // On its way up from the floor it goes no faster than it would have.
      assert.ok(busiest([looking, ...on]) <= busiest(played), `from ${from}`);
    }
  });
});

describe('a ticket held open', () => {
  it('is by its edges in both hands, where the page has it', () => {
    const ticket: Spread = { ...spread, sheet: { ...LYING, cut: TICKET } };
    const up = lastOf(through(beside, 0.6, { spread: ticket }));
    const [left, right] = gripped(up);
    assert.ok(left < 0.005 && right < 0.005, `${left} and ${right}`);
    const [whole, half] = [seenBy(open), seenBy(up)];
    assert.ok(whole && half);
    assert.ok(Math.hypot(...minus(whole.middle, half.middle)) < 1e-6);
  });
});

describe('a sheet held open', () => {
  it('comes out of the pocket to where the page has it, and stays', () => {
    assert.ok(isSpread(open.found));
    const { eye, ahead, up } = viewOf(open.pose);
    const [forth, , above] = spread.held;
    const wanted = plus(eye, plus(times(ahead, forth), times(up, above)));
    const seen = seenBy(open);
    assert.ok(seen !== null && seen.facing > 0.999);
    assert.ok(Math.hypot(...minus(seen.middle, wanted)) < 1e-6);
    assert.ok(isSpread(lastOf(through(open, 5, { spread })).found));
  });

  it('shows its back for as long as that is asked for', () => {
    assert.ok((seenBy(over)?.facing ?? 0) < -0.999);
    assert.ok(!isSpread(over.found));
    assert.ok(isSpread(lastOf(through(over, 0.6, { spread })).found));
  });

  it('goes down before another comes up in its place', () => {
    const other: Spread = { ...spread, sheet: { ...LYING, beat: 1 } };
    const played = through(open, 1.5, { spread: other });
    const beats = played.flatMap(({ found }) =>
      found?.find.as === 'haunted-sheet' ? [found.find.beat] : [],
    );
    const swapped = beats.indexOf(1);
    assert.ok(swapped > 0 && beats.lastIndexOf(0) < swapped);
    const last = lastOf(played).found;
    assert.ok(isSpread(last) && last?.find.as === 'haunted-sheet');
    assert.equal(last.find.beat, 1);
    for (const one of [played.slice(0, swapped), played.slice(swapped + 1)])
      assert.ok(busiest(one) < 0.012);
  });

  it('goes back into the pocket, from its back too', () => {
    for (const from of [open, over]) {
      const going = through(from, 0.6);
      assert.equal(lastOf(going).found, null);
      assert.ok(busiest([from, ...going]) < 0.012);
    }
  });

  it('stays in the pocket of a body in the middle of something', () => {
    const busy: Player = { ...beside, act: { act: 'landing', actFor: 0 } };
    const next = play(busy, given({ spread }), FRAME, allOpen, null);
    assert.equal(next.found, null);
  });
});

/** The stages of the act alone through `played`. */
const stagesIn = (played: readonly Player[]): string[] =>
  stagesOf(played.map((player) => ({ ...player, found: null })));

describe('pinning it up', () => {
  const faceward = times(forward(beside.pose.yaw), -1);
  const wall: ThingAt = {
    centred: plus([0.52, 0.29, 0.52], times(faceward, -0.12)),
    lengthwise: UP,
    faceward,
  };
  /** Every frame of it, the world having `told` something once it is asked. */
  const pinned = (told: Input['told'], from = open): Player[] => {
    const played = [play(from, given({ pin: wall }), FRAME, allOpen, null)];
    while (lastOf(played).act !== null) {
      const last = lastOf(played);
      const isAsked = askedOf(last) === 'pin';
      const input = given({ told: isAsked ? told : null });
      played.push(play(last, input, FRAME, allOpen, null));
    }
    return played;
  };

  it('is held to the wall until the world has it, and left there', () => {
    const played = pinned('done');
    const stages = ['reaching', 'touching', 'withdrawing'];
    assert.deepEqual(stagesIn(played), stages);
    assert.equal(lastOf(played).found, null);
    const after = played.filter(
      ({ act }) => act?.act === 'pinning' && act.stage !== 'reaching',
    );
    for (const player of after) {
      const { middle } = seenBy(player) ?? { middle: null };
      assert.ok(middle !== null);
      assert.ok(Math.hypot(...minus(middle, wall.centred)) < 1e-6);
      assert.deepEqual([player.pose.u, player.pose.v], [0.52, 0.52]);
    }
    assert.ok(busiest([open, ...played]) < 0.012);
  });

  it('keeps the hands out of the wall', () => {
    for (const player of [...pinned('done'), ...pinned('refused')]) {
      const depths = cornersOf(handsOf(player), 'skin').map((at) =>
        dot(minus(wall.centred, at), faceward),
      );
      assert.ok(Math.max(...depths) < 1e-6);
    }
  });

  it('comes back in the hands, and goes into the pocket, where the world refuses', () => {
    const played = pinned('refused');
    const last = lastOf(played);
    assert.ok(last.found !== null);
    const going = through(last, 0.6);
    assert.ok(busiest([open, ...played, ...going]) < 0.012);
    assert.equal(lastOf(going).found, null);
  });

  it('waits for a sheet that is not up yet, and turns it to its face first', () => {
    const early = lastOf(through(beside, 0.1, { spread }));
    for (const from of [early, over]) {
      const played = pinned('done', from);
      const stages = ['readying', 'reaching', 'touching', 'withdrawing'];
      assert.deepEqual(stagesIn(played), stages);
      assert.ok(busiest([from, ...played]) < 0.012);
    }
  });
});
