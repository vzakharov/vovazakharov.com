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
import type { RestroomPace } from '@/cube/entities/world';
import { placesOf } from '@/cube/features/paper';

import { stirAt, strainingAt } from './cry';

/** For how long a frame of a drawing's twitching stays, in ms. */
const FRAME_LASTS = 125;
/** The share of those frames that show it as it was drawn: while its cry strains the least, and the most. */
const RESTS = [0.55, 0.1] as const;
/** The least a stroke is taken to reach from its middle, so that a dot does not spin. */
const LEAST_REACH = 40;
/** How far apart the bends of a stroke are, in the sheet's units. */
const BENDS_EVERY = 260;

/**
 * How hard a drawing twitches, from the first stirrings on to the whole of the
 * night: the share of its strokes that jerk in a frame, and how far they go in
 * the middle one of its frames, in the sheet's units.
 */
const STRENGTHS = [
  { moving: 0.25, far: 4 },
  { moving: 0.6, far: 6 },
  { moving: 1, far: 8 },
] as const;
/** How many frames there are of each, numbered on from one to the next, and what share of its `far` the first and the last of them go. */
const FRAMES_EACH = 6;
const GOES = [0.45, 1.55] as const;
/** How many of them, one after another, a cry picks from at any one strain. */
const AS_HARD = 3;

/** What a drawing is up to at an instant: the numbers of the frames it twitches in just then, and of the one it shows, null while it is still. */
export type Twitch = { frames: readonly number[]; shown: number | null };

const Twitches = roll.struct({
  shown: roll.over(
    roll.key({ tick: roll.int }),
    roll.struct({ rests: roll.uniform(0, 1), nth: roll.pick(AS_HARD) }),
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

/** The id of what hangs in the restroom of key `room` for the drawing `pinned` there, another once other strokes hang in place of its own, or a note does. */
export const sheetId = (room: string, pinned: Pinned): string =>
  `${pinned.fate === 'hidden' ? 'note' : 'drawing'}/${room}/${drawnWhen(pinned)}`;

/** What a drawing that hangs as it was drawn is up to. */
export const UNSTIRRED: Twitch = { frames: [], shown: null };

/**
 * What the drawing of id `sheet` is up to in a restroom whose clock runs at
 * `pace`: still but for the heaves of its cry, and jerked the oftener and the
 * farther the harder one strains.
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
  const straining = strainingAt(sheet, pace, at);
  if (straining === null) return { frames, shown: null };
  const { rests, nth } = twitches(sheet).shown.at({
    tick: Math.floor(at.epochMs / FRAME_LASTS),
  });
  const { strained } = straining;
  if (rests < lerp(...RESTS, strained)) return { frames, shown: null };
  const least = Math.round(strained * (FRAMES_EACH - AS_HARD));
  return { frames, shown: first + least + nth };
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
  if (strength === undefined) throw new Error(`There is no frame ${frame}`);
  const { moving } = strength;
  const goes = (frame % FRAMES_EACH) / (FRAMES_EACH - 1);
  const far = strength.far * lerp(...GOES, goes);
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
