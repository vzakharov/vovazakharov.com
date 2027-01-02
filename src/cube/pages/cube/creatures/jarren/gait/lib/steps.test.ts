import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shortTurn } from '@/cube/shared/lib/turn';
import type { InRoom } from '@/cube/entities/world';
import type { Measured } from '@/cube/features/decor';

import { gapBetween, walkable } from '../../../roam';
import { seconds } from '../../../scene/index.test-only';
import {
  ANKLES,
  FOOT_SIDES,
  HER_STRIDE,
  type Side,
  standing,
} from '../../figure';
import { feetUnder, otherOf, type Stance } from './feet';
import { ringAt } from './rings';
import { type Step, stepsOver } from './steps';
import { FOOT_HIGH, type Held, treadAt } from './treading';

const hall: Measured = { clearAt: () => 0.4 };

const stanceAt = (u: number, v: number, yaw: number): Stance => ({
  u,
  v,
  yaw,
  headYaw: yaw,
});

/** Ways across a room, every way about it and each way round at either end. */
const WALKS = [0.05, 0.16, 0.33, 0.6].flatMap((far) =>
  [0, 1, 2, 3, 4, 5].map((turn): readonly [Stance, Stance] => {
    const way = 1.1 * turn + far;
    const [from, to] = [-far / 2, far / 2].map((off) => ({
      u: 0.5 + off * Math.cos(way),
      v: 0.5 + off * Math.sin(way),
    }));
    return [
      stanceAt(from?.u ?? 0, from?.v ?? 0, 2.3 * turn),
      stanceAt(to?.u ?? 0, to?.v ?? 0, 0.7 * turn + 3 * far),
    ];
  }),
);

const walked = ([from, to]: readonly [Stance, Stance]): Step[] =>
  stepsOver(walkable([from, to]), [from, to], {
    floor: hall,
    looksBack: () => false,
  });

const treads = (step: Step): Held[] =>
  seconds(0, 1, 0.05).map((share) => treadAt(step, share, FOOT_HIGH.step));

/** Where `side`'s ankle is over the floor. */
function ankleOf({ mark, pose }: Held, side: Side): InRoom {
  const [x, y, out] = ANKLES[side];
  const ankle = [x + pose[`${side}Along`], y, out] as const;
  const [u, , v] = standing(mark)(ankle, ankle);
  return { u, v };
}

const isAt = (one: InRoom, other: InRoom, within = 1e-6): boolean =>
  gapBetween(one, other) < within;

/** Whether she stands the same at `one` as at `other`. */
const isSame = (one: Stance | Held['mark'], other: Stance): boolean =>
  isAt(one, other) && Math.abs(shortTurn(one.yaw - other.yaw)) < 1e-6;

describe('her steps', () => {
  it('lead from one stance to the other, each from where the last ended', () => {
    for (const [from, to] of WALKS) {
      const steps = walked([from, to]);
      assert.ok(steps.length >= 2);
      let held: Held['mark'] = from;
      for (const step of steps) {
        const begun = treadAt(step, 0, FOOT_HIGH.step).mark;
        assert.ok(isAt(begun, held));
        held = treadAt(step, 1, FOOT_HIGH.step).mark;
      }
      assert.ok(isSame(held, to));
    }
  });

  it('go by turns, and leave the other foot where it is', () => {
    for (const walk of WALKS) {
      const steps = walked(walk);
      for (const [nth, step] of steps.entries()) {
        assert.notEqual(steps[nth - 1]?.side, step.side);
        for (const held of treads(step)) {
          const stays = ankleOf(held, otherOf(step.side));
          assert.ok(isAt(stays, step.about), `${stays.u} ${stays.v}`);
        }
      }
    }
  });

  it('are taken with her feet neither far apart nor through each other', () => {
    const steps = WALKS.flatMap((walk) => walked(walk));
    for (const held of steps.flatMap((step) => treads(step))) {
      const apart = gapBetween(ankleOf(held, 'left'), ankleOf(held, 'right'));
      assert.ok(apart > 0.03 && apart < 1.6 * HER_STRIDE, String(apart));
    }
  });
});

describe('once round on the spot', () => {
  const stance = stanceAt(0.5, 0.5, 0.4);

  it('goes a whole turn about one foot, and ends as it began', () => {
    for (const side of FOOT_SIDES) {
      const steps = ringAt(stance, side, hall);
      const about = feetUnder(stance)[otherOf(side)];
      for (const held of steps.flatMap((step) => treads(step))) {
        assert.ok(isAt(ankleOf(held, otherOf(side)), about));
      }
      const turned = steps.reduce((sum, { by }) => sum + by, 0);
      assert.ok(Math.abs(Math.abs(turned) - 2 * Math.PI) < 1e-9);
      const last = steps.at(-1);
      assert.ok(last);
      assert.ok(isSame(treadAt(last, 1, FOOT_HIGH.step).mark, stance));
    }
  });

  it('is not done where there is no room for it', () => {
    const closet: Measured = { ...hall, clearAt: () => 0.1 };
    assert.deepEqual(ringAt(stance, 'left', closet), []);
  });
});
