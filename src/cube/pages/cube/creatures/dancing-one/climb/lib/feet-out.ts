import { lerp, ramp, smooth, smoothstep } from '@/scene/shared/lib/ease';

import { yawBetween } from '@/cube/shared/lib/turn';
import { blended, type Vec3 } from '@/cube/entities/world';

import { facingYaw } from '../../../roam';
import { fromSheet, offSheet, PAPER_PIXEL } from '../../../scene';
import {
  type Feet,
  FEET_PIXEL,
  feetOn,
  type FeetPart,
  moved,
} from '../../figure';
import { dancing, diceOf, leapt, type Stepped, TAP_EVERY } from '../../numbers';
import {
  BODY_BY,
  type Climb,
  comeOff,
  FEET_BY,
  type Hits,
  inTime,
  LANDS,
  LEAP,
  leaping,
  onSheet,
  type Out,
  OUT_AT,
  PEELED,
  sizeAt,
  whenIn,
} from './way-out';

/** The feet as they were drawn: how far across the sheet and down it they stand, how big they are to the rest of it, and how they stand there. */
const DRAWN_FEET = {
  at: [547, 454],
  big: 0.87,
  held: { leftAside: 98, rightAside: 98, leftUp: 64 },
} as const;

/** The number their climbs have the chances of. */
const IN_CLIMBS = 99_999;

/** What the feet do on a beat about `t` seconds into a climb: whatever they have to do it with. */
export function feetStep(
  climb: Climb,
  { feetOnPan, feetOnFloor }: Hits,
  beat: number,
): Stepped | null {
  const t = whenIn(climb, climb.beats.of(beat + 0.5));
  const foot = beat % 2 === 0 ? 'left' : 'right';
  if (t < OUT_AT['right-shoe'] + 0.3) return null;
  if (t < OUT_AT['left-shoe'] + 0.3) return { does: 'heel', foot: 'right' };
  if (t < OUT_AT.legs) return { does: 'heel', foot };
  if (t < feetOnPan - LEAP) return { does: 'brush', foot };
  if (t < feetOnPan) return null;
  if (t < feetOnFloor - LEAP) return diceOf(climb.night, IN_CLIMBS).step(beat);
  if (t < feetOnFloor) return null;
  // It has a head, and is loose.
  if (t > OUT_AT.head && t < BODY_BY.pan) return { does: 'hop', foot };
  if (t > BODY_BY.drawn + 0.5) return null;
  const isBar = t > FEET_BY.turned && t < BODY_BY.there && beat % 4 === 3;
  return { does: isBar ? 'kick' : 'tap', foot };
}

/** The feet: a shoe, the other, legs, down onto the pan for a turn on that, and out, to stand and beat time for the rest of it. */
export function feetOut(climb: Climb, hits: Hits): Out<Feet, FeetPart> {
  const { climbedFor: t, spot, pan, home, beats } = climb;
  const facing = facingYaw(spot);
  const swells = smoothstep(OUT_AT['right-shoe'], hits.feetOnPan - LEAP, t);
  const lies = onSheet(climb, DRAWN_FEET.at, PEELED);
  const paper: Vec3 = [lerp(PEELED, 0.035, swells), lies[1], lies[2]];
  const [, panRight] = fromSheet(spot, pan.at);
  const perch: Vec3 = [pan.offWall, pan.highUp, panRight];
  const lands: Vec3 = [LANDS, 0, 0];
  const clear: Vec3 = [0.43, 0, 0];
  const [thereOut, thereRight] = fromSheet(spot, home.feet);
  const there: Vec3 = [thereOut, 0, thereRight];
  const drawn = (DRAWN_FEET.big * PAPER_PIXEL) / FEET_PIXEL;
  const onPan = sizeAt('feet', pan.offWall);

  const now = inTime(climb);
  const spun = smoothstep(hits.feetOnPan + 1.4, hits.feetOnPan + 2.9, now);
  // To the stall it is to come out of, and round again to who may have come in.
  const looks =
    smoothstep(FEET_BY.there - 0.6, FEET_BY.turned, t) *
    (1 - smoothstep(BODY_BY.there + 0.3, BODY_BY.drawn + 0.6, t));
  const [east, south] = [
    spot.at.u - home.feet.u + spot.facing.u * 0.3,
    spot.at.v - home.feet.v + spot.facing.v * 0.3,
  ];
  const yaw = yawBetween(
    facing + 2 * Math.PI * spun,
    Math.atan2(south, east),
    looks,
  );
  const [first, second] = [
    leaping(t, hits.feetOnPan),
    leaping(t, hits.feetOnFloor),
  ];
  const goes = smooth(ramp(now, hits.feetOnFloor, FEET_BY.out));
  const gone = smooth(ramp(now, FEET_BY.out, FEET_BY.there));
  const at = ((): Vec3 => {
    if (goes > 0) return blended(blended(lands, clear, goes), there, gone);
    return second > 0
      ? blended(perch, lands, second)
      : blended(paper, perch, first);
  })();
  const size = ((): number => {
    if (gone > 0) return 1;
    if (second > 0) {
      const out = sizeAt('feet', lerp(LANDS, clear[0], goes));
      return lerp(onPan, out, second);
    }
    return lerp(lerp(drawn, 0.32, swells), onPan, first);
  })();
  const [u, up, v] = offSheet(spot, at);
  const [layU, layUp, layV] = offSheet(spot, lies);
  const drawnStill = 1 - first;
  const stood = feetOn(
    { u, v, yaw },
    {
      leftAside: DRAWN_FEET.held.leftAside * drawnStill,
      rightAside: DRAWN_FEET.held.rightAside * drawnStill,
      leftUp: DRAWN_FEET.held.leftUp * drawnStill,
    },
  );
  const share = first < 1 ? first : second < 1 ? second : 0;
  const jumped = leapt(
    stood,
    [
      [u, up, v],
      [u, up, v],
    ],
    share,
    0.04,
  );
  return {
    held: moved(
      jumped,
      dancing(
        (beat) => feetStep(climb, hits, beat),
        beats.at(whenIn(climb, t)) * TAP_EVERY,
      ),
    ),
    grown: {
      pixel: FEET_PIXEL * size,
      thickOf: (part) =>
        t < OUT_AT[part] ? null : lerp(0.15, 1, comeOff(t, OUT_AT[part])),
      drawn: {
        held: {
          ...feetOn({ u: layU, v: layV, yaw: facing }, DRAWN_FEET.held),
          up: layUp,
        },
        pixel: DRAWN_FEET.big * PAPER_PIXEL,
        comeOf: (part) => comeOff(t, OUT_AT[part]),
      },
    },
  };
}
