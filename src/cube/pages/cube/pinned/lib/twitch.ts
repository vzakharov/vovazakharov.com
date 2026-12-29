import type { Timed } from '@/kernel/shared/typings';

import { clamp, clamp01, lerp } from '@/scene/shared/lib/ease';
import type { Point } from '@/scene/shared/lib/plane';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  type Drawing,
  JOTTED_ON,
  pointsIn,
  type Stroke,
} from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import { drawnWhen, type Pinned } from '@/cube/entities/ledger';
import {
  type InRoomOf,
  type RestroomPace,
  restroomTime,
} from '@/cube/entities/world';
import type { FromRoom, Sounded } from '@/cube/features/happenings';

import { placesOf } from '../../paper';

/** How many hours before its night, by its restroom's clock, a drawing first stirs. */
const STIRS_BEFORE = 2;
/** How often a fit may come, in ms, and for how long a frame of it stays. */
const FIT_EVERY = 4000;
const FRAME_LASTS = 125;
/** How often a cry may come, in ms, and between which lengths, in ms, one lasts. */
const CRY_EVERY = 14_000;
const CRY_LASTS = [2500, 7500] as const;
/** The share of the frames of a fit that show the drawing as it was drawn. */
const RESTS = 0.2;
/** The least a stroke is taken to reach from its middle, so that a dot does not spin. */
const LEAST_REACH = 40;
/** How far apart the bends of a stroke are, in the sheet's units. */
const BENDS_EVERY = 260;

/**
 * How hard a drawing twitches, from the first stirrings on to the whole of the
 * night: the share of its strokes that jerk in a frame, and how far, in the
 * sheet's units.
 */
const STRENGTHS = [
  { moving: 0.25, far: 4 },
  { moving: 0.6, far: 6 },
  { moving: 1, far: 8 },
] as const;
/** How many frames there are of each, numbered on from one to the next. */
const FRAMES_EACH = 4;

/**
 * When and how a drawing cries: for `seconds`, twitching all through them. It
 * is told of before it begins, as making it takes a while.
 */
type Given = Sounded & Timed;

/** A cry, and where it comes from. */
export type Cry = Given & FromRoom<'cry'> & InRoomOf;

/** What a drawing is up to at an instant: the numbers of the frames its fits are of just then, and of the one it shows, null while it is still. */
export type Twitch = { frames: readonly number[]; shown: number | null };

const Twitches = roll.struct({
  fit: roll.over(
    roll.key({ slot: roll.int }),
    roll.struct({
      comes: roll.uniform(0, 1),
      from: roll.uniform(0, 1),
      lasts: roll.uniform(0, 1),
    }),
  ),
  cry: roll.over(
    roll.key({ slot: roll.int }),
    roll.struct({
      comes: roll.uniform(0, 1),
      from: roll.uniform(0, 1),
      lasts: roll.uniform(...CRY_LASTS),
      loud: roll.uniform(0.6, 1),
    }),
  ),
  shown: roll.over(
    roll.key({ tick: roll.int }),
    roll.struct({ rests: roll.uniform(0, 1), nth: roll.pick(FRAMES_EACH) }),
  ),
  jerked: roll.over(
    roll.key({ frame: roll.int, stroke: roll.int }),
    roll.struct({
      moves: roll.uniform(0, 1),
      dx: roll.normal(),
      dy: roll.normal(),
      turns: roll.normal(),
      bends: roll.normal(),
      along: roll.uniform(0, 2 * Math.PI),
      phase: roll.uniform(0, 2 * Math.PI),
    }),
  ),
});

const word = pathHash('0');

/** What the drawing of id `sheet` does, and no other. */
const twitches = (sheet: string) =>
  rollWith(Twitches, (path) => word(`cube/twitch/${sheet}/${path}`));

/** The id of the drawing `pinned` in the restroom of key `room`, another once other strokes hang in place of its own. */
export const sheetId = (room: string, pinned: Pinned): string =>
  `drawing/${room}/${drawnWhen(pinned)}`;

/** What a drawing that hangs as it was drawn is up to. */
export const UNSTIRRED: Twitch = { frames: [], shown: null };

/** How far a drawing is stirred by a clock that runs at `pace`: 0 or less by day, 1 through the night. */
const stirAt = (pace: RestroomPace, at: AtEpoch): number =>
  1 - restroomTime(pace, at).untilNight / STIRS_BEFORE;

/** Whether the drawing of id `sheet`, `stir` far stirred, has a fit at `epochMs`. */
function isInFit(sheet: string, stir: number, { epochMs }: AtEpoch): boolean {
  const slot = Math.floor(epochMs / FIT_EVERY);
  const { comes, from, lasts } = twitches(sheet).fit.at({ slot });
  if (comes > lerp(0.1, 0.8, stir ** 2)) return false;
  const long = lerp(0.1, 0.2 + 0.5 * stir, lasts);
  const since = epochMs / FIT_EVERY - slot - from * (1 - long);
  return since >= 0 && since <= long;
}

/** The cry the drawing of id `sheet` gives in `slot`, if it gives one. */
function cryIn(sheet: string, pace: RestroomPace, slot: number): Given | null {
  const opens = slot * CRY_EVERY;
  const stir = stirAt(pace, { epochMs: opens });
  if (stir <= 0) return null;
  const { comes, from, lasts, loud } = twitches(sheet).cry.at({ slot });
  if (comes > lerp(0.1, 0.7, stir ** 2)) return null;
  return {
    sinceEpoch: (opens + from * (CRY_EVERY - lasts)) / 1000,
    seconds: lasts / 1000,
    loudness: loud * lerp(0.25, 0.8, stir),
  };
}

/**
 * The cry the drawing of id `sheet` is at, or is to give next, in a restroom
 * whose clock runs at `pace`; null where none is near. It is silent by day, and
 * the nearer the night, the more often it cries, and the louder.
 */
export function cryAt(
  sheet: string,
  pace: RestroomPace,
  { epochMs }: AtEpoch,
): Given | null {
  const slot = Math.floor(epochMs / CRY_EVERY);
  const now = cryIn(sheet, pace, slot);
  const isOver = now === null || epochMs / 1000 >= now.sinceEpoch + now.seconds;
  return isOver ? cryIn(sheet, pace, slot + 1) : now;
}

/**
 * What the drawing of id `sheet` is up to in a restroom whose clock runs at
 * `pace`: nothing by day, a fit once in a while as the night comes near, and
 * one after another once it has. It has one for as long as it cries, too.
 */
export function twitchAt(
  sheet: string,
  pace: RestroomPace,
  at: AtEpoch,
): Twitch {
  const stir = stirAt(pace, at);
  if (stir <= 0) return UNSTIRRED;
  const first = Math.floor(stir * (STRENGTHS.length - 1)) * FRAMES_EACH;
  const frames = Array.from({ length: FRAMES_EACH }, (_, nth) => first + nth);
  const cry = cryAt(sheet, pace, at);
  const isCrying = cry !== null && at.epochMs / 1000 >= cry.sinceEpoch;
  const { rests, nth } = twitches(sheet).shown.at({
    tick: Math.floor(at.epochMs / FRAME_LASTS),
  });
  const isStill = rests < RESTS || !(isCrying || isInFit(sheet, stir, at));
  return { frames, shown: isStill ? null : first + nth };
}

const middleOf = (points: readonly Point[]): Point => ({
  x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
  y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
});

/** `drawing`, the sheet's of id `sheet`, with its strokes jerked out of place as its `frame` has them, none of them off the paper. */
export function jerked(
  sheet: string,
  drawing: Drawing,
  frame: number,
): Drawing {
  const { jerked: rolled } = twitches(sheet);
  const strength = STRENGTHS[Math.floor(frame / FRAMES_EACH)];
  if (strength === undefined) throw new Error(`A fit has no frame ${frame}`);
  const { moving, far } = strength;
  return drawing.map((stroke, index): Stroke => {
    const { moves, dx, dy, turns, bends, along, phase } = rolled.at({
      frame,
      stroke: index,
    });
    if (moves >= moving) return stroke;
    const places = placesOf(stroke);
    const middle = middleOf(places);
    const reach = Math.max(
      LEAST_REACH,
      ...places.map(({ x, y }) => Math.hypot(x - middle.x, y - middle.y)),
    );
    const angle = (turns * far) / reach;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const [across, down] = [Math.cos(along), Math.sin(along)];
    const points = places.flatMap(({ x, y }) => {
      const [u, v] = [x - middle.x, y - middle.y];
      const waves = ((x * across + y * down) / BENDS_EVERY) * 2 * Math.PI;
      const bend = bends * far * Math.sin(waves + phase);
      return [
        clamp(
          Math.round(middle.x + u * cos - v * sin + dx * far - down * bend),
          0,
          JOTTED_ON.wide,
        ),
        clamp(
          Math.round(middle.y + u * sin + v * cos + dy * far + across * bend),
          0,
          JOTTED_ON.tall,
        ),
      ];
    });
    return { ...stroke, points };
  });
}

/** What is on the paper once only `left` of `drawing`, 0 to 1, still is: its first strokes, the last of them broken off where that much of it ends. */
export function firstOf(drawing: Drawing, left: number): Drawing {
  let room = Math.round(clamp01(left) * pointsIn(drawing));
  return drawing.flatMap((stroke) => {
    const points = stroke.points.slice(0, 2 * room);
    room -= points.length / 2;
    return points.length === 0 ? [] : [{ ...stroke, points }];
  });
}
