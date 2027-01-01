import { lerp } from '@/scene/shared/lib/ease';
import type { Scaling } from '@/scene/shared/lib/plane';

import {
  cross,
  minus,
  plus,
  type Quad,
  type Room,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import { about, panel } from '@/cube/features/happenings';

import { type Joint, lineOf, type Strip } from './line';
import { BETWEEN_LIPS, BROWN_PEN, isHair, offPaper, partsOf } from './parts';
import { behindAt, onBeard } from './relief';
import {
  type Gesture,
  type Hair,
  type HeldUp,
  PER_UNIT,
  placedAs,
  type Placing,
} from './stance';

/** Within the figure's own frame: where a part of it is for what it is doing. */
type Shift = (point: Vec3) => Vec3;

/** Where the bridge holds each half of the glasses, and the lowest the eyes can roll. */
const HINGES = {
  left: offPaper({ x: 266, y: 400 }, 30),
  right: offPaper({ x: 404, y: 392 }, 30),
};

/** How far down its lower lip goes, and the corners of its mouth in with it. */
const GAPES = 30;

const LEFT = new Set(['left-frame-side', 'left-frame', 'left-eye']);
const RIGHT = new Set(['right-frame', 'right-eye']);

/** How the parts of the face are moved by `gesture`. */
function shiftOf(name: string, gesture: Gesture): Shift {
  const { wraps, look, yawns, drips, splays, slips } = gesture;
  const flat: Shift = ([out, up, right]) => [
    out + (1 - wraps) * behindAt(right),
    up,
    right,
  ];
  const isLeft = LEFT.has(name);
  if (isLeft || RIGHT.has(name)) {
    const [hinge, angle, apart] = isLeft
      ? [HINGES.left, slips[0], splays]
      : [HINGES.right, -slips[1], -splays];
    const turn = about([1, 0, 0], angle);
    const [rolled, lifted] = name.endsWith('eye') ? look : [0, 0];
    const run = name === 'left-eye' ? drips : 0;
    return ([out, up, right]) => {
      // What has run out of its frame hangs there, drawn out.
      const low = Math.max(0, hinge[1] - 14 - up) / 30;
      const own: Vec3 = [out, up + lifted - run * low, right + rolled];
      const [at, level, aside] = plus(hinge, turn(minus(own, hinge)));
      const round = (1 - wraps) * (behindAt(aside) * 0.43);
      return [at + round, level, aside + apart];
    };
  }
  if (name === 'lower-lip') {
    return (point) => {
      const [out, up, right] = flat(point);
      return [out, up - yawns * GAPES, right];
    };
  }
  return name === 'bridge'
    ? ([out, up, right]) => [out, up, right * (1 + splays / 70)]
    : flat;
}

/** Where one hair of the figure is, as the whole of it is `held`, whatever that hair does by itself. */
export function hairPlaced(
  lines: Creature['lines'],
  name: string,
  held: HeldUp,
  own: Hair | null,
): Placing {
  const stands = placedAs(held);
  const rooted = partsOf(lines).hairs.get(name);
  if (rooted === undefined) throw new Error(`No such hair: ${name}`);
  if (own === null) return stands;
  const { grows, tall } = rooted;
  const { pushed, twisted, folded } = own;
  const turn = about([1, 0, 0], twisted);
  return (point) => {
    const [forth, up, aside] = minus(point, grows);
    const shut = lerp(1, 0.35, folded);
    const wide = lerp(1, 1.5, folded * Math.min(1, up / tall));
    return stands(
      plus(plus(grows, pushed), turn([forth, up * shut, aside * wide])),
    );
  };
}

/** What the mouth opens on: a dark line, as far open as the lower lip is down. */
function gape(
  { smirk }: ReturnType<typeof partsOf>,
  { yawns, wraps }: Gesture,
): Strip[] {
  if (yawns <= 0) return [];
  const [first, last] = [smirk[0], smirk.at(-1)];
  if (first === undefined || last === undefined) return [];
  const edge = (share: number, down: number): Vec3 => {
    const x = lerp(first.x, last.x, share);
    const y = lerp(first.y, last.y, share ** 3);
    const open = Math.sin(Math.PI * share) ** 0.6 * yawns * GAPES * down;
    const [out, up, right] = offPaper(
      { x, y },
      onBeard(BETWEEN_LIPS - 4)({ x, y }),
    );
    return [out + (1 - wraps) * behindAt(right), up - open, right];
  };
  return [0, 1, 2, 3, 4, 5].map((nth) => {
    const [from, to] = [nth / 6, (nth + 1) / 6];
    return {
      corners: [edge(from, 1.1), edge(to, 1.1), edge(to, 0), edge(from, 0)],
      along: [from, to, to, from],
      ink: 0x1c_08_1a,
    };
  });
}

/** One of its legs, as crooked as it was drawn, from where its hip is to what its sole is on. */
export type Leg = Scaling & {
  which: 0 | 1;
  hip: Vec3;
  sole: Vec3;
  forwards: Vec3;
};

function legOf(
  { legs }: ReturnType<typeof partsOf>,
  { which, hip, sole, forwards, scale }: Leg,
): Strip[] {
  const drawn = legs[which];
  const [top, toe] = [drawn[0], drawn.at(-1)];
  if (top === undefined || toe === undefined) return [];
  const big = PER_UNIT * scale;
  const right = unit([-forwards[2], 0, forwards[0]]);
  const long = toe.y - top.y;
  const ends = plus(sole, [0, BROWN_PEN.wide * big, 0]);
  // Its front is square to it however it lies, and up where it is straight out before it.
  const front = unit(cross(right, minus(ends, hip)));
  const joints: Joint[] = drawn.map(({ x, y }) => {
    const along = (y - top.y) / long;
    const astray = (x - lerp(top.x, toe.x, along)) * big;
    return {
      at: plus(
        plus(hip, times(minus(ends, hip), along)),
        times(right, -astray),
      ),
      lifts: front,
      along,
    };
  });
  return lineOf(joints, {
    ...BROWN_PEN,
    wide: BROWN_PEN.wide * big,
    bulges: BROWN_PEN.bulges * big,
  });
}

const painted = (
  room: Room,
  { corners, ink }: Strip,
  place: Placing,
  along: Strip['along'],
): Quad => {
  const [a, b, c, d] = corners;
  return panel(
    room,
    [
      place(a, along[0]),
      place(b, along[1]),
      place(c, along[2]),
      place(d, along[3]),
    ],
    { stuff: 'paper', tint: ink },
  );
};

/** Of what is made where it is. */
const inPlace: Placing = (point) => point;

/** The figure as it is seen: where `placeOf` has each of its parts, null for one still on the paper, a hair with whatever that does by itself, and its `legs` where those are. */
export function bodyOf(
  room: Room,
  lines: Creature['lines'],
  gesture: Gesture,
  placeOf: (part: string) => Placing | null,
  legs: readonly Leg[],
): Quad[] {
  const parts = partsOf(lines);
  const quads: Quad[] = [];
  for (const [name, strips] of parts.strips) {
    const place = placeOf(name);
    if (place === null) continue;
    const shift = shiftOf(name, gesture);
    const moved: Placing = isHair(name)
      ? place
      : (point, along) => place(shift(point), along);
    for (const strip of strips)
      quads.push(painted(room, strip, moved, strip.along));
  }
  const mouth = placeOf('smirk');
  if (mouth !== null) {
    for (const strip of gape(parts, gesture))
      quads.push(painted(room, strip, mouth, strip.along));
  }
  for (const leg of legs) {
    for (const strip of legOf(parts, leg))
      quads.push(painted(room, strip, inPlace, strip.along));
  }
  return quads;
}
