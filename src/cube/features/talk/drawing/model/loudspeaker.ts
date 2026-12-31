import { smooth } from '@/scene/shared/lib/ease';

import { BUBBLE, type Spot } from '../../line';
import type { Loose } from './scraps';

/** Half of how wide a loudspeaker is, in heads, however large its bubble. */
export const LOUDSPEAKER = 0.18;

/** A figure is drawn fifty of these to the edge of the disc it is on. */
const PART = (LOUDSPEAKER * 1.05) / 50;

/** What a bubble is cut out of, on the side its line is written on. */
export const CARD_WHITE = 0xfd_fc_f7;

/** What a loudspeaker is painted in while it is on, and while it is off, crossed out in red. */
const ON = { disc: 0x2f_9e_62, body: CARD_WHITE, lines: CARD_WHITE } as const;
const OFF = { disc: CARD_WHITE, body: 0x1a_15_10, lines: 0x8b_2a_20 } as const;

/** The box a loudspeaker's cone comes out of, and the cone: each four corners, counterclockwise as the page is read. */
const BODY = [
  [
    [-24, 10],
    [-12, 10],
    [-12, -10],
    [-24, -10],
  ],
  [
    [-12, 10],
    [4, 24],
    [4, -24],
    [-12, -10],
  ],
] as const;

const CROSS = [
  [
    [17, -9],
    [35, 9],
  ],
  [
    [35, -9],
    [17, 9],
  ],
] as const;

/** How finely a wave is cut. */
const WAVE_CUTS = 4;

/** The `nth` wave of sound out of the cone, down its bow. */
const waveOf = (nth: number): Spot[] =>
  Array.from({ length: WAVE_CUTS + 1 }, (_, i): Spot => {
    const t = i / WAVE_CUTS;
    const bow = 2 * t * (1 - t);
    return [
      (16 + 11 * nth) * (1 - bow) + (24 + 14 * nth) * bow,
      (12 + 7 * nth) * (2 * t - 1),
    ];
  });

/** What a loudspeaker is painted in: its disc, and the body and the lines of the figure on it. */
type Paints = Record<'disc' | 'body' | 'lines', number>;

/** What is drawn on a loudspeaker's disc, about its middle. */
type Figure = {
  paints: Paints;
  body: ReadonlyArray<readonly [Spot, Spot, Spot, Spot]>;
  /** The lines beside the cone: waves of sound, or a cross where there are none. */
  lines: ReadonlyArray<readonly Spot[]>;
  /** How thick those are, in heads. */
  thick: number;
};

/** The figure of a loudspeaker that `isOn`, or is crossed out. */
export function figureOf(isOn: boolean): Figure {
  const put = ([x, y]: Spot): Spot => [(x - (isOn ? 8 : 4)) * PART, y * PART];
  return {
    paints: isOn ? ON : OFF,
    thick: 6 * PART,
    body: BODY.map(([a, b, c, d]) => [put(a), put(b), put(c), put(d)]),
    lines: (isOn ? [waveOf(0), waveOf(1)] : CROSS).map((line) =>
      line.map((spot) => put(spot)),
    ),
  };
}

/** Where on the full bubble's page a loudspeaker is held: at its shoulder away from the head, over the crown at its top. */
const heldAt = (toSide: number): Spot => [
  (-BUBBLE.wide / 2) * toSide,
  -BUBBLE.tall * (0.5 - 0.1 * toSide ** 2),
];

/** The loudspeaker of a bubble that is up, `born` of its size. */
export const loudspeakerOn = (toSide: number, born: number): Loose => ({
  middle: heldAt(toSide),
  remains: born,
  wheeled: 0,
  tumbled: 0,
});

/** It falling off, `share` of the way from the pop to nothing; null once it is nothing. */
export function loudspeakerOff(toSide: number, share: number): Loose | null {
  const remains = 1 - smooth((share - 0.55) / 0.45);
  if (remains < 0.03) return null;
  const [x, y] = heldAt(toSide);
  const out = 1 - (1 - share) ** 2.6;
  return {
    middle: [x - 0.25 * out * toSide, y - 0.25 * share + 1.05 * share ** 2],
    remains,
    wheeled: 0,
    tumbled: 7 * share,
  };
}
