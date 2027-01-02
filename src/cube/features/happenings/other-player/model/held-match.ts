import { smoothstep } from '@/scene/shared/lib/ease';
import type { Scaling } from '@/scene/shared/lib/plane';

import { MATCH_BURNS_FOR, type Worn } from '@/cube/shared/backend-protocol';
import {
  burningAt,
  type Burnt,
  burntAt,
  flameOf,
  flameQuads,
  forward,
  type Gaze,
  type InRoomOf,
  MATCH_GRIP,
  type MatchAt,
  matchQuads,
  minus,
  type Quad,
  type ThingAt,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import { type Arm, mixed } from '../../figure';

/** A fire's light: the room it is in, where it hangs in that room's frame, and how strong it is. */
export type Firelight = InRoomOf & { hangs: Vec3; shines: number };

/**
 * An arm holding a match high and off to its side, clear of the head and the
 * trunk from all round: so far off that the flame is a few pixels, the arm
 * alone says what is held up.
 */
const RAISED: Arm = { armSwing: 1.9, splayed: 0.1, elbow: 0.4 };

/** Seconds the arm takes to come up, how long a burnt-out match stays up, and how long it takes to go down. */
const ARM_TAKES = { up: 0.3, stays: 0.4, down: 0.6 } as const;

/** How strong a burning match's light is, against a whole burning body's. */
const SHINES = 0.27;

/** A match in another player's hand, and how far that arm is up with it, 0 to 1. */
export type Held = Burnt & { armUp: number };

/** The match somebody holds who has on them what they wear, at `seconds` since the epoch; null for none. */
export function heldAt({ struck }: Worn, seconds: number): Held | null {
  if (struck === undefined) return null;
  const caughtFor = seconds - struck / 1000;
  const lowers = MATCH_BURNS_FOR + ARM_TAKES.stays;
  const armUp =
    smoothstep(0, ARM_TAKES.up, caughtFor) -
    smoothstep(lowers, lowers + ARM_TAKES.down, caughtFor);
  return armUp === 0 ? null : { caughtFor, burnt: burntAt(caughtFor), armUp };
}

/** `arm` as it holds up `held`. */
export const holdingUp = (arm: Arm, { armUp }: Held): Arm =>
  mixed(arm, RAISED, armUp);

/** Whose hand a match is in: the room they stand in, and their scale. */
type Holder = InRoomOf & Scaling;

/** Where a match is that runs the way a thing `pinched` in a hand does, held by its tail. */
const matchIn = (
  { centred, lengthwise }: ThingAt,
  { scale }: Scaling,
): MatchAt => ({
  tail: minus(centred, times(lengthwise, MATCH_GRIP * scale)),
  pointing: lengthwise,
});

/** The four ways a flame's papers are turned, so that it is one from wherever it is looked at. */
const AROUND = [0, 1, 2, 3].map((quarter): Gaze => {
  const yaw = (quarter * Math.PI) / 2;
  return { ahead: forward(yaw), right: forward(yaw + Math.PI / 2), up: UP };
});

/** The flame of `held` and the foot it stands on; null once it is out. */
function burning(held: Held, pinched: ThingAt, holder: Holder) {
  if (held.caughtFor >= MATCH_BURNS_FOR) return null;
  const { scale } = holder;
  return {
    ...flameOf(held, scale),
    foot: burningAt(matchIn(pinched, holder), scale, held.burnt),
  };
}

/** The match `held` where its holder has it `pinched`, and its flame. */
export function heldQuads(
  held: Held,
  pinched: ThingAt,
  holder: Holder,
): Quad[] {
  const { room, scale } = holder;
  const flame = burning(held, pinched, holder);
  const stick = matchQuads(matchIn(pinched, holder), scale, room, held.burnt);
  if (flame === null) return stick;
  const { foot, reaches } = flame;
  return [
    ...stick,
    ...AROUND.flatMap((facing) =>
      flameQuads(foot, reaches, held.caughtFor, { facing, room }),
    ),
  ];
}

/** The light of `held`, `pinched` in its holder's hand; null once it is out. */
export function heldLight(
  held: Held,
  pinched: ThingAt,
  holder: Holder,
): Firelight | null {
  const flame = burning(held, pinched, holder);
  if (flame === null) return null;
  const { foot, reaches, bright } = flame;
  const { room, scale } = holder;
  return {
    room,
    hangs: [foot[0], foot[1] + reaches / 2, foot[2]],
    shines: SHINES * bright * scale,
  };
}
