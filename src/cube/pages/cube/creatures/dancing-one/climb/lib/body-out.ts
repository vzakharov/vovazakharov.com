import { lerp, ramp, smooth, smoothstep } from '@/scene/shared/lib/ease';

import { blended, type Vec3 } from '@/cube/entities/world';

import { facingYaw } from '../../../roam';
import { fromSheet, offSheet, PAPER_PIXEL } from '../../../scene';
import {
  type Body,
  bodyOn,
  type BodyPart,
  moved,
  PIXEL,
  SHEET_FOOT,
  STANCE_MIDDLE,
} from '../../figure';
import { dancing, during, TAP_EVERY } from '../../numbers';
import {
  BODY_BY,
  type Climb,
  comeOff,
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

/** How high its shoulders are, in pixels. */
const HANGS_BY = 700;

/** What the big one does with whatever of it is out of the paper: a leg kicked out of that to the beat, and a sleeve waved. */
function strainedAt(t: number, beat: number): Partial<Body> {
  const nth = Math.floor(beat);
  const kick = Math.sin(Math.PI * (beat - nth)) ** 2;
  const on = (from: number): number =>
    smoothstep(from, from + 0.8, t) *
    (1 - smoothstep(BODY_BY.loose, BODY_BY.pan, t));
  const isLeft = nth % 2 === 0 || t < OUT_AT['right-leg'];
  const [left, right] = [
    isLeft ? kick * on(OUT_AT['left-leg']) : 0,
    isLeft ? 0 : kick * on(OUT_AT['right-leg']),
  ];
  const wave = Math.sin(Math.PI * beat);
  return {
    leftAhead: 260 * left,
    leftUp: 70 * left,
    rightAhead: 260 * right,
    rightUp: 70 * right,
    leftSleeve: 0.35 * wave * on(OUT_AT['left-sleeve']),
    rightSleeve: -0.3 * (1 + wave) * on(OUT_AT['right-sleeve']),
    lean: 0.09 * wave * on(OUT_AT.head - 1.5),
    // The first it sees of the world is a pan.
    nod: 0.55 * during(t, [28, 28.6, 29, 30]),
  };
}

/** The big one: line by line till it has a face, off the wall onto the pan, down, and out of the stall a size bigger with every beat. */
export function bodyOut(climb: Climb, hits: Hits): Out<Body, BodyPart> {
  const { climbedFor: t, spot, pan, home, beats } = climb;
  const beat = beats.at(whenIn(climb, t));
  const loosens = smoothstep(OUT_AT['left-leg'], hits.bodyOnPan - LEAP, t);
  const lies = onSheet(climb, [STANCE_MIDDLE, SHEET_FOOT], PEELED);
  const drawnSize = PAPER_PIXEL / PIXEL;
  const loose = lerp(drawnSize, 0.3, loosens);
  // It hangs by its shoulders, which stay on the sheet, and lets itself down.
  const letDown = HANGS_BY * PIXEL * (loose - drawnSize);
  const paper: Vec3 = [
    lerp(PEELED, 0.035, loosens),
    lies[1] - letDown,
    lies[2],
  ];
  const [, panRight] = fromSheet(spot, pan.at);
  const perch: Vec3 = [pan.offWall, pan.highUp, panRight];
  const lands: Vec3 = [LANDS, 0, 0];
  const [thereOut, thereRight] = fromSheet(spot, home.body);

  const [first, second] = [
    leaping(t, hits.bodyOnPan),
    leaping(t, hits.bodyOnFloor),
  ];
  const now = inTime(climb);
  const goes = ramp(now, hits.bodyOnFloor + 0.3, BODY_BY.there);
  /** How far out it would be by now if it went straight out. */
  const out = lerp(LANDS, 0.488, goes);
  const at = ((): Vec3 => {
    if (goes > 0) {
      const aside = smooth(ramp(out, 0.36, 0.488));
      return [lerp(LANDS, thereOut, goes), 0, thereRight * aside];
    }
    const [from, to, share] =
      second > 0 ? [perch, lands, second] : [paper, perch, first];
    const [away, up, right] = blended(from, to, share);
    return [away, up + 0.12 * share * (1 - share), right];
  })();
  const size = ((): number => {
    if (goes > 0) return sizeAt('body', out);
    const onPan = sizeAt('body', pan.offWall);
    return second > 0
      ? lerp(onPan, sizeAt('body', LANDS), second)
      : lerp(loose, onPan, first);
  })();

  const [u, up, v] = offSheet(spot, at);
  const [layU, layUp, layV] = offSheet(spot, lies);
  const wave = Math.sin(Math.PI * beat);
  const shimmies = during(t, [
    hits.bodyOnPan,
    hits.bodyOnPan + 0.6,
    hits.bodyOnFloor - LEAP - 0.6,
    hits.bodyOnFloor - LEAP,
  ]);
  // Through the stall it holds its sleeves in before it.
  const folded = during(t, [
    hits.bodyOnFloor - LEAP - 0.6,
    hits.bodyOnFloor - LEAP,
    BODY_BY.there - 2.4,
    BODY_BY.there - 0.8,
  ]);
  const isDown = smoothstep(BODY_BY.loose, hits.bodyOnPan, t);
  const drawn = during(t, [
    BODY_BY.there - 0.8,
    BODY_BY.there + 0.2,
    BODY_BY.drawn,
    BODY_BY.drawn + 1.1,
  ]);
  const squashed = [hits.bodyOnPan, hits.bodyOnFloor]
    .map((when) =>
      during(t, [when - 0.05, when + 0.1, when + 0.15, when + 0.8]),
    )
    .reduce((sum, by) => sum + by, 0);
  const strained = strainedAt(t, beat);
  const walks = during(t, [
    hits.bodyOnFloor,
    hits.bodyOnFloor + 0.5,
    BODY_BY.there - 0.5,
    BODY_BY.there,
  ]);
  const stood = bodyOn(
    { u, v, yaw: facingYaw(spot) },
    {
      ...strained,
      up,
      lean: (strained.lean ?? 0) + 0.11 * wave * shimmies + 0.04 * wave * walks,
      crumple: 0.42 * squashed,
      reach: 1.15 * folded,
      leftSleeve:
        (strained.leftSleeve ?? 0) + 0.4 * wave * shimmies + 0.25 * drawn,
      rightSleeve:
        (strained.rightSleeve ?? 0) -
        0.4 * wave * shimmies -
        0.55 * isDown * (1 - drawn),
    },
  );
  return {
    held: moved(
      stood,
      dancing(
        (nth) => ({ does: 'tap', foot: nth % 2 === 0 ? 'left' : 'right' }),
        beat * TAP_EVERY,
        2.2 * walks,
      ),
    ),
    grown: {
      pixel: PIXEL * size,
      thickOf: (part) =>
        t < OUT_AT[part]
          ? null
          : lerp(
              lerp(0.08, 0.5, smoothstep(OUT_AT[part], OUT_AT[part] + 2, t)),
              1,
              isDown,
            ),
      drawn: {
        held: bodyOn(
          { u: layU, v: layV, yaw: facingYaw(spot) },
          { up: layUp, rightSleeve: 0 },
        ),
        pixel: PAPER_PIXEL,
        comeOf: (part) => comeOff(t, OUT_AT[part]),
      },
    },
  };
}
