import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { arrivedOn } from '@/cube/entities/world';
import {
  type Input,
  INTRO_STAGE,
  isPastSill,
  type Player,
  standingAt,
  STILL,
} from '@/cube/features/player';

import { settled } from '../../../lens/index.test-only';
import type { Start } from '../../../start';
import { walkOutside } from './walk-outside';

const DT = 1 / 30;
const ahead: Input = { ...STILL, walk: 1 };

/** A walk begun `ashore`, and all it said was happening out of doors. */
function begun(ashore: Start['ashore']) {
  const told: string[] = [];
  let ms = 0;
  let woken = false;
  const outside = walkOutside(ashore, {
    now: () => ms,
    woken: () => woken,
    sounded: (cues) => {
      if (cues.some(({ cue }) => cue === 'say')) told.push('said');
    },
    awoke: () => {
      told.push('awoke');
    },
    climbedIn: () => {
      told.push('climbed in');
    },
    out: (way, isFree) => {
      const now = `${way ?? 'nothing'}, ${isFree ? 'free' : 'held'}`;
      if (told.at(-1) !== now) told.push(now);
    },
  });
  /** Frames of what `press` answers to the last until it ends inside, or `isDone`. */
  const played = (
    press: (at: readonly number[], yaw: number) => Input,
    seconds: number,
    isDone: () => boolean = () => false,
  ): Player | null => {
    let at: readonly number[] = [0, 0, 0];
    let yaw = 0;
    for (let t = 0; t < seconds && !isDone(); t += DT) {
      ms += 1000 * DT;
      const went = outside.frame(press(at, yaw), DT);
      if (went.inside !== null) return went.inside;
      ({ eye: at, yaw } = went.shown.outside);
    }
    return null;
  };
  return {
    outside,
    told,
    played,
    wake: () => {
      woken = true;
    },
  };
}

/** A player gone out past floor 1's sill. */
const past = ((): Player => {
  const player = standingAt({ ...arrivedOn(1), yaw: 1 });
  const { x, y } = player.pose;
  const beyond = [
    { x: x + 1n, y },
    { x: x - 1n, y },
    { x, y: y + 1n },
    { x, y: y - 1n },
  ]
    .map((room) => ({ ...player.pose, ...room }))
    .find((pose) => isPastSill(pose));
  assert.ok(beyond !== undefined);
  return { ...player, pose: beyond };
})();

describe('walkOutside', () => {
  it('sleeps until it is woken, then hands the body over once on the sand', () => {
    const { outside, told, played, wake } = begun('asleep');
    played(() => ahead, 3);
    assert.deepEqual(told, ['wake, held']);
    wake();
    played(
      () => ahead,
      60,
      () => told.includes('nothing, free'),
    );
    assert.deepEqual(told, [
      'wake, held',
      'nothing, held',
      'said',
      'nothing, held',
      'awoke',
      'nothing, free',
    ]);
    assert.ok(outside.isOut());
    assert.ok(!outside.ladderGone());
  });

  it('climbs in by the ladder, which is gone from then on', () => {
    const { outside, told, played } = begun('awake');
    const [footX, , footZ] = INTRO_STAGE.ladder.foot;
    const inside = played(([x = 0, , z = 0], yaw) => {
      const turn = Math.atan2(footZ - z, footX - x) - yaw;
      const yawBy = Math.atan2(Math.sin(turn), Math.cos(turn));
      return { ...ahead, yawBy, use: told.at(-1) === 'climb, free' };
    }, 240);
    assert.equal(inside?.pose.n, 1);
    assert.ok(told.includes('climbed in'));
    assert.ok(!outside.isOut());
    assert.equal(outside.eye(), null);
    assert.ok(outside.ladderGone());
  });

  it('gets the eye used to the room it is in', () => {
    const { outside } = begun(null);
    const pose = arrivedOn(5);
    assert.equal(settled(pose), 1);
    assert.equal(outside.lensIn(pose, DT).indoors, 1);
  });

  it('looks for the ladder at the sill first, and steps off it second', () => {
    const { outside, told, played } = begun(null);
    const stopped = outside.held(past, ahead);
    assert.ok(!isPastSill(stopped.pose));
    assert.ok(outside.isOut());
    const back = played(() => ahead, 60);
    assert.equal(back?.pose.n, 1);
    assert.deepEqual(told.includes('climbed in'), false);
    // The key that took it there is still down.
    assert.ok(!isPastSill(outside.held(past, ahead).pose));
    assert.ok(!outside.isOut());
    const within = standingAt(arrivedOn(1));
    assert.equal(outside.held(within, STILL), within);
    outside.held(past, ahead);
    assert.ok(outside.isOut());
    assert.equal(
      played(
        () => STILL,
        60,
        () => told.at(-1) === 'gone, free' || told.at(-1) === 'nothing, free',
      ),
      null,
    );
    assert.ok(outside.isOut());
  });

  it('refuses a frame out of doors of a body that is in', () => {
    assert.throws(() => begun(null).outside.frame(STILL, DT));
  });
});
