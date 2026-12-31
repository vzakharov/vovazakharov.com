import { clamp01, lerp, ramp, smooth } from '@/scene/shared/lib/ease';

import { TALK } from '@/cube/shared/backend-protocol';

import {
  EM,
  isRest,
  isStop,
  type Line,
  type Press,
  releasedAt,
  type Shape,
  shapeOf,
  type Spot,
  stopOf,
  type Stroke,
  traceOf,
} from '../../line';
import { type Grain, grainOf } from './grains';

/** How fast the line runs, in heads a second: a sound of the middling length is then about as wide as its sign was drawn. */
export const UNROLLS_AT = 1.85;

/** How long the line takes to stop once the key is let go, in seconds. */
const COASTS = 0.12;

/** How far past where it is let go of the line goes while it comes apart, in heads. */
const FALL = 0.5;

/** How long what was written hangs in the air once the key is let go, and how long it then takes to come apart, in seconds. */
const HANGS = 0.2;
const FADES = 0.9;

/** How dark the trace of silence is beside the signs. */
const FAINT = 0.48;

/** How large a speck of breath is, in heads across. */
const SPECK = 0.021;

/** Heads between the dots a stroke comes apart into. */
const DOTTED = 0.015;

/** One sign of a press and its two ends, in heads along the line from the pen. */
export type Part = {
  beginsAt: number;
  /** The end nearer the pen: 0 while it is still being said. */
  inner: number;
  outer: number;
  shapes: ReadonlyArray<{ shape: Shape; hides: number }>;
};

/** What `press` has put on the line by `moment`, newest first, from its first sound on. */
export function partsOf(press: Press, moment: number): Part[] {
  const { signs, spoke } = press;
  if (spoke === null) return [];
  const end = releasedAt(press);
  const since = Math.max(0, moment - end);
  const now = Math.min(moment, end) + COASTS * (1 - Math.exp(-since / COASTS));
  const parts = signs.flatMap((one, i): Part[] => {
    const { at } = one;
    const from = at / TALK.frames;
    if (at < spoke || from > Math.min(moment, end)) return [];
    const next = signs[i + 1]?.at;
    const to = Math.min(end, now, (next ?? Infinity) / TALK.frames);
    const [inner, outer] = [UNROLLS_AT * (now - to), UNROLLS_AT * (now - from)];
    const long = outer - inner;
    if (!isRest(one)) {
      const shapes = [{ shape: shapeOf(one, long), hides: 1 }];
      return [{ beginsAt: at, inner, outer, shapes }];
    }
    const trace = { shape: traceOf(long, inner > 0), hides: FAINT };
    // A stop is struck as it gives, and only then: until the next sound it and a pause are the same.
    const isStruck = inner > 0 && next !== undefined && isStop(next - at);
    const shapes = isStruck
      ? [trace, { shape: stopOf(long), hides: 1 }]
      : [trace];
    return [{ beginsAt: at, inner, outer, shapes }];
  });
  return parts.toReversed();
}

/** Points a dot's width apart along `stroke`. */
function dotted(stroke: readonly Spot[]): Spot[] {
  const out: Spot[] = [];
  let owed = 0;
  for (const [i, [c, d]] of stroke.entries()) {
    const [a, b] = stroke[i - 1] ?? [c, d];
    const by = Math.hypot(c - a, (d - b) * EM);
    for (; owed <= by; owed += DOTTED) {
      const share = by === 0 ? 0 : owed / by;
      out.push([lerp(a, c, share), lerp(b, d, share)]);
    }
    owed -= by;
  }
  return out;
}

/** A dot let go of at `spot`, `gone` of the way to nothing: it drifts `away` and up. */
function mote(
  [x, y]: Spot,
  [ax, ay]: Spot,
  gone: number,
  { turn, roams }: Grain,
  size: number,
): Stroke[] {
  if (gone >= 1) return [];
  const drift = gone ** 1.4 * (0.05 + 0.16 * roams);
  const spot: Spot = [
    x + Math.cos(turn) * gone * 0.06 + ax * drift,
    y + Math.sin(turn) * gone * 0.06 + ay * drift - gone ** 2 * 0.06,
  ];
  return [{ points: [spot], strokeWide: size * (1 - gone) ** 0.7, hides: 1 }];
}

/** The runs of `stroke` that the line holds, each point a place of the page beside how far along it is. */
function heldOf(
  stroke: ReadonlyArray<{ spot: Spot; s: number }>,
  left: number,
): Spot[][] {
  const runs: Spot[][] = [[]];
  for (const { spot, s } of stroke) {
    if (s <= left) runs.at(-1)?.push(spot);
    else if (runs.at(-1)?.length !== 0) runs.push([]);
  }
  return runs.filter((run) => run.length > 1);
}

/**
 * All the ink of `press` along `line` at `moment`: signs as long as their
 * sounds, the trace of silence between them, and the dots they come apart into,
 * past where the line is let go of or everywhere once the key is.
 */
export function unrolled(line: Line, press: Press, moment: number): Stroke[] {
  const loose = Math.max(0, moment - releasedAt(press));
  const apart = ramp(loose, HANGS, HANGS + FADES);
  if (apart === 1) return [];
  const { runsTo } = line;
  /** Let go of, a stroke gives way to its own dots. */
  const whole = clamp01((HANGS - loose) / 0.08);
  const out: Stroke[] = [];
  for (const { beginsAt, inner, outer, shapes } of partsOf(press, moment)) {
    if (inner > runsTo + FALL) break;
    const put = ([u, v]: Spot): { spot: Spot; s: number } => {
      const s = Math.max(0, outer - u);
      const { point, turn } = line.at(s);
      const high = v * line.emAt(s);
      const [x, y] = point;
      return {
        spot: [x + Math.sin(turn) * high, y - Math.cos(turn) * high],
        s,
      };
    };
    const letGo = (point: Spot, nth: number, size: number): Stroke[] => {
      const { spot, s } = put(point);
      const grain = grainOf(beginsAt * 13 + nth);
      const gone = Math.max(ramp(s, runsTo, runsTo + FALL), apart);
      const late = grain.lingers * 0.28;
      return mote(
        spot,
        line.away(spot),
        clamp01((gone - late) / 0.72),
        grain,
        size,
      );
    };
    for (const { shape, hides } of shapes) {
      const strokeWide = shape.strokeWide * lerp(0.5, 1, smooth(outer / 0.15));
      if (whole > 0) {
        for (const stroke of shape.strokes) {
          for (const points of heldOf(
            stroke.map((point) => put(point)),
            runsTo,
          )) {
            out.push({ points, strokeWide, hides: hides * whole });
          }
        }
      }
      if (loose > 0 || outer > runsTo) {
        const dots = shape.strokes.flatMap((stroke) => dotted(stroke));
        for (const [nth, dot] of dots.entries()) {
          if (loose === 0 && outer - dot[0] <= runsTo) continue;
          for (const one of letGo(dot, nth, strokeWide)) {
            out.push({ ...one, hides });
          }
        }
      }
      for (const [nth, speck] of shape.specks.entries()) {
        out.push(...letGo(speck, nth, SPECK));
      }
    }
  }
  return out;
}

/** Seconds at `moment` since the first sound of `press`, null before it. */
export function spokenFor({ spoke }: Press, moment: number): number | null {
  if (spoke === null) return null;
  const since = moment - spoke / TALK.frames;
  return since < 0 ? null : since;
}
