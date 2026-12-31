import { pick } from '@/kernel/shared/lib/collections';

import { clamp01, lerp } from '@/scene/shared/lib/ease';

import {
  blended,
  dot,
  type InRoomOf,
  type Located,
  minus,
  plus,
  type Quad,
  times,
  type Vec3,
} from '@/cube/entities/world';

import {
  DRAWN_BODY,
  DRAWN_LEGS,
  type DrawnLeg,
  FOOT_OF_IT,
  type LegName,
  PEN_LINE,
  SACK,
  SACK_CORNERS,
  STRINGS,
} from './drawn';
import { type Frame, inFrame } from './frame';
import { headOf, type Mien } from './head';
import {
  barePaper,
  leaf,
  type OffPaper,
  type Page,
  paired,
  penLine,
  penned,
  ringed,
} from './pen';

/** A pixel of the picture, in room sides, once it is out: 1.1 m of it from its feet to the knot. */
export const PIXEL_OUT = 0.16e-3;

/** How high over what it stands on the bottom of its body is, in room sides. */
export const HIP_HEIGHT = (FOOT_OF_IT[1] - DRAWN_BODY.to[1]) * PIXEL_OUT;

/** How much thicker than drawn a line is as a leg, and the nib's own thickness on the paper. */
const THICKER = 2.5;

/** The two legs that never reach the ground, and those it walks on. */
const ARMS = ['left-arm', 'right-arm'] as const satisfies readonly LegName[];
type ArmName = (typeof ARMS)[number];
const WALKING_LEGS = [
  'left-side',
  'right-under',
  'right-side',
  'left-under',
] as const satisfies readonly LegName[];
export type WalkingLeg = (typeof WALKING_LEGS)[number];

/** A foot: where in the room, the way and how far its toe goes on from there, and, of one standing, straight up from the ground, which no joint of its leg sinks under. */
export type Foot = Located & { toe: Vec3; up?: Vec3 };

/** Where one of the two short legs is held: at `to`, in the picture's pixels, `by` of the way there from where it is drawn. */
export type Reach = { target: Vec3; by: number };

/** Its size, 1 once it is out, and its depth, 0 being as flat as the paper. */
export type Grown = { bigness: number; solidity: number };

/** It as far as it has come off the paper, on its feet. */
export type Footed = Grown & { feet: Readonly<Record<WalkingLeg, Foot>> };

/** What it is made of, by when each comes off its sheet: the string's ends by either side of the sack, and those by the other with that itself. */
export type Part = 'strings' | 'sack' | 'head' | 'trunk' | LegName;

/** It as it comes off its sheet: some of its parts are out of the paper, and of those not every point. */
export type Peeling = OffPaper & {
  hasLeft: (part: Part) => boolean;
  /** Where a point of the picture is by now, by where it would be were it all `out`. */
  comeTo: (point: Vec3, out: Vec3) => Vec3;
};

/** All there is to see of it at an instant. */
export type Shape = InRoomOf &
  Footed & {
    body: Frame;
    arms: Readonly<Record<ArmName, Reach>>;
    mien: Mien;
    /** How far the sack is undone, from tied to hanging open round its shoulders. */
    undone: number;
    /** The breath in the sack, about 0, and how the string's ends flutter, in radians. */
    puffed: number;
    fluttering: number;
  };

type Flat = readonly [right: number, down: number];

/** The sack's bottom, and how much of its height is left once it has slid down. */
const BOTTOM = 770;
const SLUMPED = 0.6;

/** The two sides of the sack `undone` of the way: past its corner each falls open, outwards. */
function sidesOf(undone: number): Record<'left' | 'right', Flat[]> {
  const fallen = ([x, y]: Flat): Flat => [
    x,
    BOTTOM - (BOTTOM - y) * lerp(1, SLUMPED, undone),
  ];
  const opened = (side: 'left' | 'right', way: 1 | -1): Flat[] => {
    const corner = SACK[side][SACK_CORNERS[side]] ?? SACK[side][0];
    if (corner === undefined) throw new Error('A sack with no corner');
    const isPast = (nth: number) =>
      side === 'left' ? nth < SACK_CORNERS.left : nth > SACK_CORNERS.right;
    return SACK[side].map((point, nth) => {
      if (!isPast(nth)) return fallen(point);
      const far = Math.hypot(point[0] - corner[0], point[1] - corner[1]);
      const hung: Flat = [
        corner[0] + way * far * 0.2,
        corner[1] - far * (side === 'left' ? 0.42 : 0.2),
      ];
      return fallen([
        lerp(point[0], hung[0], undone),
        lerp(point[1], hung[1], undone),
      ]);
    });
  };
  return { left: opened('left', -1), right: opened('right', 1) };
}

/** Rings the sack is stretched over, from its open front back: how deep, and how much of the outline's size. */
const HOOPS = [
  { z: 110, size: 1 },
  { z: -50, size: 1.04 },
  { z: -200, size: 0.74 },
] as const;

/** The middle of the sack, about which its hoops shrink. */
const HEART: Flat = [560, 520];

/** The ends of the string by one `side` of the sack, drawn out of where that side ends once it is `undone` so far. */
function stringsOf(
  page: Page,
  side: 'left' | 'right',
  { undone, fluttering: flutter }: Shape,
): Quad[] {
  const end = (line: readonly Flat[]) =>
    side === 'left' ? line[0] : line.at(-1);
  const [ends, drawn] = [end(sidesOf(undone)[side]), end(SACK[side])];
  if (ends === undefined || drawn === undefined) return [];
  return STRINGS[side].flatMap((string, nth) => {
    const root = string[0] ?? drawn;
    const sway = flutter * (nth - 1 + (side === 'left' ? 0.5 : -0.5));
    const [cos, sin] = [Math.cos(sway), Math.sin(sway)];
    return penLine(
      page,
      string.map(([x, y], along): Vec3 => {
        const [dx, dy] = [x - root[0], y - root[1]];
        return [
          root[0] + (ends[0] - drawn[0]) + dx * cos - dy * sin,
          root[1] + (ends[1] - drawn[1]) + dx * sin + dy * cos,
          110 + along * (nth - 1) * 45,
        ];
      }),
    );
  });
}

/** The sack it wears: a hood of bare paper, its opening the line as drawn, tied over the crown. */
function sackOf(page: Page, { undone, puffed: breath }: Shape): Quad[] {
  const { left, right } = sidesOf(undone);
  const outline = [...left, ...right];
  const heartDown = BOTTOM - (BOTTOM - HEART[1]) * lerp(1, SLUMPED, undone);
  const [front, waist, back] = HOOPS.map(({ z, size }, nth) =>
    outline.map(([x, y]): Vec3 => {
      const by = size * (1 + (nth === 0 ? 0.4 : 1) * breath);
      return [
        HEART[0] + (x - HEART[0]) * by,
        // Its bottom stays on the body, however it breathes.
        Math.min(y > 700 ? y : BOTTOM, heartDown + (y - heartDown) * by),
        z,
      ];
    }),
  );
  if (!front || !waist || !back) return [];
  const strip = (near: readonly Vec3[], far: readonly Vec3[]): Quad[] => {
    const pairs = near.map((point, nth) => [point, far[nth] ?? point] as const);
    // Undone, it is open between the two ends of the line.
    const joined = undone > 0.02 ? paired(pairs) : ringed(pairs);
    return joined.flatMap(([[a, c], [b, d]]) => leaf(page, [a, b, d, c]));
  };
  const heart: Vec3 = [HEART[0], heartDown + 30, -205];
  return [
    ...strip(front, waist),
    ...strip(waist, back),
    ...ringed(back).flatMap(([a, b]) => [
      ...barePaper(page, [a, b, heart, heart]),
      ...barePaper(page, [b, a, heart, heart]),
    ]),
    ...penLine(page, front),
    ...(undone > 0.02
      ? []
      : penLine(page, [...front.slice(-1), ...front.slice(0, 1)])),
    ...penLine(page, [...back, ...back.slice(0, 1)]),
  ];
}

/** Its body, a box of bare paper, penned along its edges. */
function trunkOf(page: Page): Quad[] {
  const { from, to, deep } = DRAWN_BODY;
  const ring = (down: number): Vec3[] => [
    [from[0], down, deep],
    [to[0], down, deep],
    [to[0], down, -deep],
    [from[0], down, -deep],
  ];
  const [top, foot] = [ring(from[1]), ring(to[1])];
  const [a, b, c, d] = foot;
  if (!a || !b || !c || !d) return [];
  return [
    ...ringed(
      foot.map((corner, nth) => [corner, top[nth] ?? corner] as const),
    ).flatMap(([[p, s], [q, r]]) => barePaper(page, [p, q, r, s])),
    ...barePaper(page, [d, c, b, a]),
    ...foot.flatMap((corner, nth) =>
      penLine(page, [top[nth] ?? corner, corner]),
    ),
    ...penLine(page, [...foot, a]),
  ];
}

/** Where the end of a leg is drawn, in the picture and its depth. */
export const legEnd = ({ joints, deep }: DrawnLeg): Vec3 => {
  const [right, down] = joints.at(-1) ?? [0, 0];
  return [right, down, deep[1]];
};

/** A leg from its hip to where its foot is, as it is drawn but for how far that has gone, and its toe. */
function legOf(page: Page, name: LegName, { at, toe, up }: Foot): Quad[] {
  const { joints, deep } = DRAWN_LEGS[name];
  const gone = minus(at, page.at(legEnd(DRAWN_LEGS[name])));
  const points = joints.map(([right, down, goes]) => {
    const point = plus(
      page.at([right, down, lerp(deep[0], deep[1], goes)]),
      times(gone, goes),
    );
    const under = up === undefined ? 0 : dot(minus(at, point), up);
    return up === undefined || under <= 0
      ? point
      : plus(point, times(up, under));
  });
  return penned(page, [...points, plus(at, toe)]);
}

/** The point of its picture it would have in the room were all of it out of the paper, `body` being the frame it is held in. */
const outAt = (
  body: Frame,
  { bigness: scale, solidity: deep }: Grown,
  [right, down, z]: Vec3,
): Vec3 =>
  inFrame(body, [
    (right - FOOT_OF_IT[0]) * PIXEL_OUT * scale,
    (FOOT_OF_IT[1] - down) * PIXEL_OUT * scale,
    z * PIXEL_OUT * scale * deep,
  ]);

/** Its picture's page once it is held in the frame `body`. */
const pageOf = (shape: Shape, peeling: Peeling | null): Page => ({
  ...pick(shape, 'room'),
  at: (point) => {
    const out = outAt(shape.body, shape, point);
    return peeling === null ? out : peeling.comeTo(point, out);
  },
  isOff: (point) => peeling === null || peeling.isOff(point),
  nib:
    PEN_LINE *
    PIXEL_OUT *
    shape.bigness *
    lerp(1, THICKER, clamp01(shape.solidity)),
  ...pick(shape.body, 'facewards'),
});

/** One of the two legs that never reach the ground, where it is held. */
function armOf(page: Page, name: ArmName, { target: to, by }: Reach): Quad[] {
  const ankle = legEnd(DRAWN_LEGS[name]);
  const held = blended(ankle, to, by);
  const [x, y] = DRAWN_LEGS[name].toe;
  const tip: Vec3 = [held[0] + x - ankle[0], held[1] + y - ankle[1], held[2]];
  const at = page.at(held);
  return legOf(page, name, { at, toe: minus(page.at(tip), at) });
}

/** Everything there is of it, as quads, or of it all what is out while it is `peeling` off its sheet. */
export function drawnOut(shape: Shape, peeling: Peeling | null = null): Quad[] {
  const page = pageOf(shape, peeling);
  const out = (part: Part, drawn: () => Quad[]): Quad[] =>
    peeling === null || peeling.hasLeft(part) ? drawn() : [];
  return [
    ...out('strings', () => stringsOf(page, 'left', shape)),
    ...out('sack', () => [
      ...sackOf(page, shape),
      ...stringsOf(page, 'right', shape),
    ]),
    ...out('head', () => headOf(page, shape.mien)),
    ...out('trunk', () => trunkOf(page)),
    ...ARMS.flatMap((name) =>
      out(name, () => armOf(page, name, shape.arms[name])),
    ),
    ...WALKING_LEGS.flatMap((name) =>
      out(name, () => legOf(page, name, shape.feet[name])),
    ),
  ];
}
