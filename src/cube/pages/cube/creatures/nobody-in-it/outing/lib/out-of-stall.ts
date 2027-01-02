import {
  amid,
  clamp01,
  lerp,
  ramp,
  smooth,
  smoothstep,
} from '@/scene/shared/lib/ease';

import { blended, plus, times, type Vec3 } from '@/cube/entities/world';
import { heading } from '@/cube/features/happenings';

import { facingYaw, type Spot, type Standing } from '../../../roam';
import { fromSheet, offSheet, type OverPan } from '../../../scene';
import {
  atEase,
  heldOn,
  hipsOf,
  idling,
  NO_HAIR_ASTIR,
  paced,
  planted,
  type Posture,
  type Stance,
  swivelledBy,
} from '../../acts';
import { PER_UNIT } from '../../figure';

/** Out of its paper and its stall: the sheet's spot, the pan under it, and where that leaves it. */
export type WayOut = OverPan & { outside: Spot };

/** The seconds at which it gropes about with nothing to see by, looks back at the sheet, turns, gets down off the pan and goes out, both sideways. */
const GROPES = { from: 17.6, to: 20.6 };
const LOOKS_BACK = { from: 38.9, to: 42.2 };
const TURNS = { from: 42.8, to: 44.4 };
const GETS_DOWN = { from: 44.6, to: 46.8 };
const GOES_OUT = { from: 47.1, to: 54 };

/** How far nearer the edge of the pan it stands than one sits, which leaves it room to turn before the cistern. */
const TO_THE_EDGE = 0.013;
/** How far from the sheet's wall it stands once it is down, and how far to the right of the sheet: there is more of it behind it than before, and a door to either side. */
const DOWN = { out: 0.205, right: 0.008 };
/** How far it turns to look behind it. */
const ROUND = 2.5;

/** The whole of it `t` seconds into its climb, on the pan and after, as if all of it were out of the paper; what it does of itself goes by the `clock`. */
export function onPan(
  t: number,
  clock: number,
  { spot, pan, outside }: WayOut,
): Posture {
  const [endsOut, endsRight] = fromSheet(spot, outside.at);
  const [, panRight] = fromSheet(spot, pan.at);
  const down = smoothstep(GETS_DOWN.from + 0.6, GETS_DOWN.to, t);
  const gone = smoothstep(GOES_OUT.from, GOES_OUT.to, t);
  const turned = smoothstep(TURNS.from, TURNS.to, t);
  const back =
    smoothstep(LOOKS_BACK.from, LOOKS_BACK.from + 1.2, t) -
    smoothstep(LOOKS_BACK.to - 0.9, LOOKS_BACK.to, t);
  const gropes = amid(t, GROPES.from, GROPES.to, 0.5);
  const into = t - GROPES.from;
  const gropesRound = 0.45 * gropes * Math.sin(2.1 * into);
  const standing = (out: number, right: number): Standing => {
    const [u, , v] = offSheet(spot, [out, 0, right]);
    const yaw = facingYaw(spot) + (Math.PI / 2) * turned;
    return { u, v, yaw: yaw + gropesRound - ROUND * back };
  };
  const wanders = 0.008 * gropes * Math.sin(4.2 * into);
  const perch = pan.offWall + TO_THE_EDGE;
  const onIt = standing(perch, panRight + wanders);
  const out = lerp(DOWN.out, endsOut, gone);
  const right = lerp(DOWN.right, endsRight, gone);
  const at = standing(
    lerp(perch, out, down),
    lerp(panRight + wanders, right, down),
  );
  const ease = atEase(clock);
  const stance: Stance = {
    ...ease,
    hoisted: lerp(pan.highUp, 0, down) + 0.02 * Math.sin(Math.PI * down),
    nods: ease.nods + 0.3 * gropes * Math.sin(4.2 * into + 1) - 0.1 * back,
  };
  const shuffles =
    0.6 * amid(t, TURNS.from, TURNS.to, 0.4) +
    0.5 * gropes +
    0.6 * amid(t, LOOKS_BACK.from, LOOKS_BACK.from + 1.3, 0.3) +
    0.6 * amid(t, LOOKS_BACK.to - 1, LOOKS_BACK.to + 0.1, 0.3);
  const { stance: limping, steps } =
    t > GOES_OUT.from
      ? paced(stance, {
          advanced: (endsOut - DOWN.out) * gone,
          slantwise: -Math.PI / 2,
          liveliness: amid(t, GOES_OUT.from, GOES_OUT.to, 1),
        })
      : swivelledBy(stance, at.yaw - facingYaw(spot), shuffles);
  const unraised = { ...stance, hoisted: 0 };
  const onFloor = planted(standing(out, right), unraised, steps);
  const above = planted(onIt, unraised, steps);
  const foot = (nth: 0 | 1): Vec3 => {
    const from = GETS_DOWN.from + 0.7 * nth;
    const reaches = ramp(t, from, from + 0.9);
    const stood = plus(above[nth], [0, pan.highUp, 0]);
    // Out over the edge of the pan first, and then down.
    const over = smooth(clamp01(1.6 * reaches));
    const [u, , v] = blended(stood, onFloor[nth], over);
    const up = lerp(stood[1], onFloor[nth][1], reaches ** 3);
    return [u, up + 0.012 * Math.sin(Math.PI * reaches), v];
  };
  return {
    held: heldOn(at, limping),
    gesture: idling(clock),
    feet: [foot(0), foot(1)],
    hairs: NO_HAIR_ASTIR,
  };
}

/** A leg with nothing on it yet, feeling about for where it is, as the whole of it is to be in `posture`. */
export function legAlone(
  { held, feet }: Posture,
  t: number,
  nth: 0 | 1,
): { hip: Vec3; foot: Vec3 } {
  const taps = amid(t, 7.6, 17, 0.6) * Math.max(0, Math.sin(2.6 * t + 3 * nth));
  const turn = heading(held.yaw);
  const unit = PER_UNIT * held.scale;
  const isLone = 1 - smoothstep(13, 15.5, t);
  const sways: Vec3 = [
    6 * Math.sin(1.3 * t + nth),
    0,
    5 * Math.sin(1.7 * t + 2 * nth),
  ];
  return {
    hip: plus(hipsOf(held)[nth], turn(times(sways, unit * isLone))),
    foot: plus(feet[nth], turn([12 * unit * taps, 9 * unit * taps, 0])),
  };
}
