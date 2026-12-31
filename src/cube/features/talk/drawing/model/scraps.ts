import { smooth } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { BUBBLE, bubbleRimAt, type Spot, type Stroke } from '../../line';

/** How many slices the bubble is torn into, each of them in two. */
const SLICES = 11;

const Tear = roll.over(
  roll.key({ slice: roll.int }),
  roll.struct({
    cut: roll.uniform(0, 0.6),
    /** How far out along the cut before the slice it is torn across. */
    across: roll.uniform(0.42, 0.62),
    flown: roll.over(
      roll.key({ part: roll.int }),
      roll.struct({
        flies: roll.uniform(0.35, 0.85),
        wheels: roll.uniform(-3.5, 3.5),
        tumble: roll.uniform(5, 14),
      }),
    ),
  }),
);

const rolled = rollWith(Tear, (path) =>
  pathHash('0')(`cube/talk/scraps/${path}`),
);

type WithMiddle = { middle: Spot };

/** What is torn off: its outline about its own `middle`. */
type Torn = WithMiddle & {
  shape: readonly Spot[];
  /** Which of its points lie on the bubble's rim, whose line they keep. */
  rim: readonly Spot[];
};

/** A piece the bubble is torn into. */
type Piece = Torn & {
  /** How far it flies, in heads, how far round it turns and how fast it tumbles. */
  flies: number;
  wheels: number;
  tumble: number;
};

const middleOf = (shape: readonly Spot[]): Spot => {
  let [x, y] = [0, 0];
  for (const [px, py] of shape) {
    x += px / shape.length;
    y += py / shape.length;
  }
  return [x, y];
};

const TAU = 2 * Math.PI;

function torn(): Piece[] {
  const cutAt = (slice: number): number =>
    ((slice + rolled.at({ slice: slice % SLICES }).cut) / SLICES) * TAU;
  return Array.from({ length: SLICES }, (_, slice) => {
    const { across, flown } = rolled.at({ slice });
    const [from, to] = [cutAt(slice), cutAt(slice + 1)];
    const rim = Array.from({ length: 7 }, (_unused, i) =>
      bubbleRimAt(from + ((to - from) * i) / 6),
    );
    const next = rolled.at({ slice: (slice + 1) % SLICES }).across;
    const [first = [0, 0], last = [0, 0]] = [rim[0], rim.at(-1)];
    const near: Spot = [first[0] * across, first[1] * across];
    const far: Spot = [last[0] * next, last[1] * next];
    const parts = [
      { shape: [near, ...rim, far], isRim: true },
      { shape: [[0, 0] satisfies Spot, near, far], isRim: false },
    ];
    return parts.map(({ shape, isRim }, part): Piece => {
      const middle = middleOf(shape);
      const about = ([x, y]: Spot): Spot => [x - middle[0], y - middle[1]];
      return {
        middle,
        shape: shape.map((spot) => about(spot)),
        rim: isRim ? rim.map((spot) => about(spot)) : [],
        ...flown.at({ part }),
      };
    });
  }).flat();
}

let pieces: Piece[] | null = null;

/** How a flat piece of a page hangs, or flies. */
export type Loose = WithMiddle & {
  /** How large it still is, 1 as it was torn off. */
  remains: number;
  /** How far it has turned on the page and how far it has tumbled about its own upright, in radians. */
  wheeled: number;
  tumbled: number;
};

/** A scrap of the bubble in the air. */
export type Scrap = Torn & Loose;

/** The bubble's scraps `share` of the way from the pop to nothing. */
export function scrapsAt(share: number): Scrap[] {
  if (share >= 1) return [];
  pieces ??= torn();
  const out = 1 - (1 - share) ** 2.6;
  const remains = 1 - smooth((share - 0.35) / 0.65);
  if (remains < 0.03) return [];
  return pieces.map(({ middle: [x, y], shape, rim, flies, wheels, tumble }) => {
    const off = Math.hypot(x, y * 1.4) || 1;
    return {
      shape,
      rim,
      middle: [
        x + (x / off) * flies * out,
        y + ((y * 1.4) / off) * flies * out * 0.8 + 0.35 * share ** 2,
      ],
      remains,
      wheeled: wheels * out,
      tumbled: share * tumble,
    };
  });
}

/** How many lines a comic bangs with. */
const BANGS = 12;

/** The lines round the bubble as it pops, `share` of the way through. */
export function bangAt(share: number): Stroke[] {
  if (share >= 0.5) return [];
  return Array.from({ length: BANGS }, (_, i) => {
    const angle = ((i + 0.5) / BANGS) * TAU;
    const at = (out: number): Spot => [
      (BUBBLE.wide / 2) * out * Math.cos(angle),
      (BUBBLE.tall / 2) * out * Math.sin(angle) * 1.15,
    ];
    const far = 1.2 + 1.1 * share + 0.1 * (i % 2);
    return {
      points: [at(1.02 + 0.9 * share), at(far)],
      strokeWide: 0.03 * (1 - share),
      hides: 1,
    };
  });
}
