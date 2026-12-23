import { plus, type Setting, type Vec3 } from '@/cube/entities/world';

import { block, heading, inLane, type Made } from '../../solid';
import { pick } from '../lib/pick';
import { playing } from './schedule';
import { type Act, type Run, shown, sounding } from './staging';

const PHONE_PAINTS = [0x8a_1f_1a, 0xc8_c0_a8, 0x12_12_14] as const;

/** A ring and the pause after it, and how much of that is ringing, in seconds. */
const RING = { every: 3, long: 1.3 } as const;
const RINGS = 6;

/** Where the phone stands, and which way round. */
const phoneAt = (chance: Run['chance']): Vec3 => [
  inLane(chance('u')),
  0,
  inLane(chance('v')),
];

/**
 * A telephone on the floor of an empty room: it rings `RINGS` times and then
 * stands there. For whoever has it `offHook` it does not ring, and what is on
 * it is in their hand.
 */
export const phone: Act = (staging) => {
  const { setting, age, chance, offHook } = staging;
  const made: Made = {
    stuff: 'plastic',
    tint: pick(PHONE_PAINTS, chance('paint')),
  };
  const at = phoneAt(chance);
  const turn = heading(2 * Math.PI * chance('yaw'));
  const cradle = block(
    setting.room,
    plus(at, [0, 0.006, 0]),
    [0.04, 0.012, 0.03],
    turn,
    made,
  );
  if (offHook === true) return shown(cradle);
  const ringing = age % RING.every < RING.long && age < RINGS * RING.every;
  const jolt = ringing ? 0.0015 * Math.sin(age * 60) : 0;
  return shown(
    [
      ...cradle,
      ...block(
        setting.room,
        plus(at, [jolt, 0.017 + Math.abs(jolt), 0]),
        [0.012, 0.008, 0.045],
        turn,
        made,
      ),
    ],
    Array.from({ length: RINGS }, (_, ring) =>
      sounding(staging, 'ring', at, 0.7, [ring * RING.every, RING.long]),
    ).flat(),
  );
};

/**
 * A phone ringing: where it stands, and which ring it is on, told apart from
 * every other there ever is in that room.
 */
export type Ringing = { phone: Vec3; ring: string };

/**
 * The phone ringing in `setting`'s room on floor `n` at `now`, seconds since
 * the epoch, if one is; between two rings it still is.
 */
export function phoneIn(
  setting: Setting,
  n: number,
  now: number,
): Ringing | null {
  const plan = playing(setting, n, 'brief', now);
  if (plan?.kind !== 'phone') return null;
  const ring = Math.floor((now - plan.sinceEpoch) / RING.every);
  if (ring >= RINGS) return null;
  return {
    phone: phoneAt(plan.chance),
    ring: `${String(plan.beat)}/${String(ring)}`,
  };
}
