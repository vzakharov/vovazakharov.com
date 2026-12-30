import type { Counted } from '@/cube/shared/lib/clock';
import { plus, type Vec3 } from '@/cube/entities/world';

import {
  block,
  heading,
  inLane,
  isWalledAt,
  type Made,
  onSide,
  openSides,
  shutSides,
  sideAt,
} from '../../solid';
import {
  type Act,
  heard,
  NOTHING,
  pick,
  type Ringing,
  type Run,
  shown,
  sounding,
} from '../../staging';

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

/** The ring a phone that began its `run` is on at `now`, if it still rings; between two rings it does. */
export function ringOf(
  { beat, sinceEpoch, chance }: Run & Counted,
  now: number,
): Ringing | null {
  const ring = Math.floor((now - sinceEpoch) / RING.every);
  return ring < RINGS
    ? { phone: phoneAt(chance), ring: `${String(beat)}/${String(ring)}` }
    : null;
}

/** The floor from which a knock comes more often than a hand would knock. */
const INSISTENT = 20;

/** Knocking from inside a wall. */
export const knock: Act = (staging) => {
  const { setting, n, chance } = staging;
  const side = sideAt(shutSides(setting), chance('side'));
  if (side === null) return NOTHING;
  const along = 0.15 + 0.7 * chance('spot');
  const source = onSide(
    setting,
    side,
    isWalledAt(setting, side, along) ? along : 1 - along,
    0.22,
    0,
  );
  const knocks = n >= INSISTENT ? 7 : 3;
  return heard(
    Array.from({ length: knocks }, (_, index) =>
      sounding(staging, 'knock', source, 0.5, [index * 0.45, 0.3]),
    ).flat(),
  );
};

/** Steps going away through a doorway, nobody making them. */
export const footsteps: Act = (staging) => {
  const { setting, lastsFor, chance } = staging;
  const side = sideAt(openSides(setting), chance('side'));
  if (side === null) return NOTHING;
  return heard(
    sounding(staging, 'steps', onSide(setting, side, 0.5, 0, 0.05), 0.5, [
      0,
      lastsFor,
    ]),
  );
};
