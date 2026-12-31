import { clamp, clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import { spokenFor, unrolled, UNROLLS_AT } from '../../ink';
import {
  BUBBLE,
  bubbleRimAt,
  LAST_TURN,
  type Press,
  releasedAt,
  rimUnder,
  spiralled,
  type Spot,
  type Stroke,
} from '../../line';
import { loudspeakerOff, loudspeakerOn } from './loudspeaker';
import { bangAt, type Loose, type Scrap, scrapsAt } from './scraps';

/**
 * Where a bubble hangs: at 1 to the left of the head as the page has it, which
 * is the talker's right, at -1 to the other side of it, and over the crown
 * halfway between.
 */
export type Aside = { toSide: number };

/** How far to the side of the head a bubble's middle is, and how far over the crown, in heads. */
const [OFF, OVER] = [0.98, 0.385];

/** How much higher it hangs straight over the head than beside it. */
const LIFTED = 0.43;

/** The middle of the full bubble `aside`, from the middle of the crown. */
export const middleAt = ({ toSide }: Aside): Spot => [
  -OFF * toSide,
  -OVER - LIFTED * (1 - toSide ** 2),
];

/** How thick the line round a bubble is, in heads. */
export const BUBBLE_OUTLINE = 0.026;

/** Four corners of a face, counterclockwise as the page is read. */
export type Corners = readonly [Spot, Spot, Spot, Spot];

/** The board a bubble is cut out of. */
export type Board = {
  /** Its edge, all the way round, clockwise. */
  edge: readonly Spot[];
  faces: readonly Corners[];
};

/** A bubble at a moment, all of it from the full one's middle. */
export type Bubble = {
  /** What is written, and what has left the board. */
  ink: readonly Stroke[];
  /** The line round the board, which only its white side has. */
  rim: Stroke | null;
  board: Board | null;
  scraps: readonly Scrap[];
  /** Where the loudspeaker at its shoulder is. */
  loudspeaker: Loose | null;
};

/** The tail's own points as it hangs on the talker's right: its roots, the bends of its two sides, and its tip. */
const TAIL = {
  roots: [-0.23, -0.04],
  bends: [
    [-0.17, 0.17],
    [-0.02, 0.14],
  ],
  tip: [0.2, 0.735],
} as const;

const tipAt = ({ toSide }: Aside): Spot => [TAIL.tip[0] * toSide, TAIL.tip[1]];

/** How finely the rim and each side of the tail are cut. */
const RIM_STEPS = 24;
const TAIL_STEPS = 8;

/** The tail's two sides from root to tip, the page's left one first. */
function tailSides(where: Aside): readonly [Spot[], Spot[]] {
  const share = (where.toSide + 1) / 2;
  const foot = BUBBLE.tall / 2;
  const [[leftBend, leftLow], [rightBend, rightLow]] = TAIL.bends;
  const [left, right] = TAIL.roots;
  const tip = tipAt(where);
  const side = (root: number, bend: Spot): Spot[] => {
    const from = bubbleRimAt(rimUnder(root));
    return Array.from({ length: TAIL_STEPS + 1 }, (_, i): Spot => {
      const t = i / TAIL_STEPS;
      const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
      return [
        a * from[0] + b * bend[0] + c * tip[0],
        a * from[1] + b * bend[1] + c * tip[1],
      ];
    });
  };
  // Hung on the other side, it is the same tail in a mirror.
  return [
    side(lerp(-right, left, share), [
      lerp(-rightBend, leftBend, share),
      foot + lerp(rightLow, leftLow, share),
    ]),
    side(lerp(-left, right, share), [
      lerp(-leftBend, rightBend, share),
      foot + lerp(leftLow, rightLow, share),
    ]),
  ];
}

/** The board of the full bubble. */
function boardOf(where: Aside): Board {
  const [left, right] = tailSides(where);
  const quarter = Math.PI / 2;
  const slices = Array.from({ length: RIM_STEPS + 1 }, (_, i) =>
    bubbleRimAt(-quarter + (i / RIM_STEPS) * Math.PI),
  );
  const faces: Corners[] = slices.slice(1).map(([x, y], i) => {
    const [px, py] = slices[i] ?? [x, y];
    return [
      [-x, y],
      [x, y],
      [px, py],
      [-px, py],
    ];
  });
  for (let i = 0; i < TAIL_STEPS; i += 1) {
    const [a, b, c, d] = [left[i + 1], right[i + 1], right[i], left[i]];
    if (
      a !== undefined &&
      b !== undefined &&
      c !== undefined &&
      d !== undefined
    )
      faces.push([a, b, c, d]);
  }
  const [rootLeft = [0, 0], rootRight = [0, 0]] = [left[0], right[0]];
  const under = ([x, y]: Spot): boolean =>
    y > 0 && x > rootLeft[0] && x < rootRight[0];
  const rim = Array.from({ length: 2 * RIM_STEPS }, (_, i) =>
    bubbleRimAt(quarter + (i / RIM_STEPS) * Math.PI),
  );
  // Clockwise from the foot: up the page's left, over the top and down its right.
  const edge = [
    rootLeft,
    ...rim.filter((spot) => !under(spot)),
    rootRight,
    ...right.slice(1),
    ...left.slice(1, -1).toReversed(),
  ];
  return { edge, faces };
}

/** How long the pop takes, its scraps flying, in seconds. */
const FLIES = 0.5;

/** How long before it pops a bubble swells, in seconds. */
const SWELLS = 0.09;

/** How long a bubble takes to come up, in seconds. */
const COMES = 0.2;

/** The least of a bubble there is. */
const LEAST = 0.42;

/** The bubble of `press` at `moment` of it, hung `aside`; null where there is nothing of it. */
export function bubbleAt(
  press: Press,
  moment: number,
  { toSide }: Aside,
): Bubble | null {
  const end = releasedAt(press);
  const since = spokenFor(press, Math.min(moment, end));
  if (since === null) return null;
  const spiral = spiralled();
  const loose = Math.max(0, moment - end);
  // As big as the line on it needs, however long that is.
  const out = spiral.outTo(Math.min(UNROLLS_AT * since, spiral.runsTo));
  const grown = clamp(
    out + lerp(0.3, 1 - LAST_TURN, clamp01(out / LAST_TURN)),
    LEAST,
    1,
  );
  // It comes up a little too far, as a thing blown does.
  const up = clamp01((since + loose) / COMES) - 1;
  const born = 1 + 2.7 * up ** 3 + 1.7 * up ** 2;
  const [tx, ty] = tipAt({ toSide });
  /** A spot of the full bubble on one of `size`, which its tail's tip holds. */
  const held =
    (size: number) =>
    ([x, y]: Spot): Spot => [tx + (x - tx) * size, ty + (y - ty) * size];
  const small = Math.min(1, grown * born);
  const [ox, oy] = [(1 - small) * tx, (1 - small) * ty];
  const ink = unrolled(spiral, press, moment).map(
    ({ points, ...rest }): Stroke => ({
      ...rest,
      points: points.map(([x, y]): Spot => [x + ox, y + oy]),
    }),
  );
  if (loose === 0) {
    const swells = 1 + 0.08 * smooth((moment - end + SWELLS) / SWELLS);
    const put = held(grown * born * swells);
    const { edge, faces } = boardOf({ toSide });
    const cut = edge.map((spot) => put(spot));
    const [first = [0, 0]] = cut;
    const loudspeaker = loudspeakerOn(toSide, born);
    return {
      ink,
      rim: {
        points: [...cut, first],
        strokeWide: BUBBLE_OUTLINE * Math.min(1, born),
        hides: 1,
      },
      board: {
        edge: cut,
        faces: faces.map(([a, b, c, d]) => [put(a), put(b), put(c), put(d)]),
      },
      scraps: [],
      loudspeaker: { ...loudspeaker, middle: put(loudspeaker.middle) },
    };
  }
  const put = held(grown);
  const share = loose / FLIES;
  const bang = bangAt(share).map(
    ({ points, strokeWide, hides }): Stroke => ({
      points: points.map((spot) => put(spot)),
      strokeWide: strokeWide * grown,
      hides,
    }),
  );
  const loudspeaker = loudspeakerOff(toSide, share);
  return {
    ink: [...ink, ...bang],
    rim: null,
    board: null,
    loudspeaker: loudspeaker && {
      ...loudspeaker,
      middle: put(loudspeaker.middle),
    },
    scraps: scrapsAt(share).map(({ middle, remains, ...scrap }) => ({
      ...scrap,
      middle: put(middle),
      remains: remains * grown,
    })),
  };
}
