import { lerp } from '@/scene/shared/lib/ease';

import {
  dense,
  type Dot,
  FISH_PENS,
  type Line,
  lineDrawn,
  type Patch,
  PEN_HALF,
  stretches,
} from '../../drawing';
import { FLANK } from './flank';

/** What its face says, all of it on its left side, both eyes included: how far its mouth has turned up from 0, as it was drawn, to 1, how far that is open, 0 to 1, and how far its eyes are, 1 as they were drawn. */
export type Face = Record<'glad' | 'gapes' | 'eyes', number> & {
  /** Where it looks, ahead and up, from the way it was drawn looking, each -1 to 1. */
  looks: readonly [ahead: number, up: number];
};

/** How far off its skin each thing on it is, so that one is seen on another. */
export const OFF_SKIN = { scribble: 0.9, gills: 1.5, white: 1.7, ink: 2.6 };

/** How far apart the dots of a line are at the most, for it to go round the fish. */
const BENDS_IN = 14;

/** A pen's line over its left side, each dot of it `moved` first. */
const onSkin = (
  line: Line,
  moved: (dot: Dot) => Dot = (dot) => dot,
  tint: number = FISH_PENS.ink,
): Patch[] =>
  stretches(
    line.map((dot) => moved(dot)),
    PEN_HALF,
  ).map((corners) => FLANK.laid(corners, -1, OFF_SKIN.ink, tint));

const line = (name: Parameters<typeof lineDrawn>[0], within = 0.9): Line =>
  dense(lineDrawn(name, within), BENDS_IN);

const EYE = {
  middle: [170, 532] as const satisfies Dot,
  rim: lineDrawn('eye', 1.2).slice(0, -1),
  lines: [
    line('eye'),
    line('eye-round-again', 1.6),
    line('eye-top'),
    line('eye-side'),
    line('eye-filled', 1.4),
    line('eye-light'),
  ],
};
const SMALL_EYE = {
  middle: [79, 530] as const satisfies Dot,
  lines: [line('small-eye', 1.3)],
};
const NOSTRILS = [line('nostril'), line('drop')];
const LIPS = dense(lineDrawn('mouth', 0.5), 9);

type Sliver = readonly [Dot, Dot, Dot, Dot];
/** Where the paper was left bare about either of its eyes. */
const SLIVERS = {
  eye: [
    [
      [136, 519],
      [146, 512],
      [142, 525],
      [140, 526],
    ],
  ],
  small: [
    [
      [63, 552],
      [66, 540],
      [74, 548],
      [68, 551],
    ],
    [
      [85, 516],
      [95, 501],
      [97, 514],
      [92, 520],
    ],
  ],
} as const satisfies Record<string, readonly Sliver[]>;

const bared = (slivers: readonly Sliver[], lids: (dot: Dot) => Dot): Patch[] =>
  slivers.map(([a, b, c, d]) =>
    FLANK.laid([lids(a), lids(b), lids(c), lids(d)], -1, 1.2, FISH_PENS.bare),
  );

/** How far along its mouth the corner it turns down at is, and how high the line of it. */
const MOUTH_LINE = 600;
const MOUTH_BACK = 210;

/** The eye's white, as a face round its middle that goes round the fish with it. */
function whites(lids: (dot: Dot) => Dot): Patch[] {
  const [x, y] = EYE.middle;
  const at = ([right, down]: Dot, share: number): Dot =>
    lids([lerp(x, right, share), lerp(y, down, share)]);
  return EYE.rim.flatMap((dot, nth) => {
    const next = EYE.rim[(nth + 1) % EYE.rim.length] ?? dot;
    return ([0, 0.45, 0.8] as const).map((from, ring) => {
      const to = [0.45, 0.8, 1][ring] ?? 1;
      return FLANK.laid(
        [at(dot, from), at(dot, to), at(next, to), at(next, from)],
        -1,
        OFF_SKIN.white,
        FISH_PENS.bare,
      );
    });
  });
}

/** `dot` as an eye about `middle` has it that is so far open. */
const lidded =
  ([, y]: Dot, eyes: number) =>
  ([right, down]: Dot): Dot => [right, y + (down - y) * eyes];

/** What is inside its mouth, and its lower lip, which is as the upper one but for how far it hangs. */
function gaping(lips: Line, gapes: number): Patch[] {
  if (gapes < 0.03) return [];
  const hangs = ([right, down]: Dot, at: number): Dot => [
    right + 4 * gapes,
    down + 30 * gapes * Math.sin((Math.PI * at) / (lips.length - 1)) ** 0.6,
  ];
  const lower = lips.map((dot, at) => hangs(dot, at));
  return [
    ...lips.slice(1).flatMap((to, at): Patch[] => {
      const [from, under, over] = [lips[at], lower[at], lower[at + 1]];
      if (from === undefined || under === undefined || over === undefined) {
        return [];
      }
      const corners = [from, under, over, to] as const;
      return FLANK.spread(
        corners,
        -1,
        [OFF_SKIN.white, OFF_SKIN.white],
        FISH_PENS.gullet,
      );
    }),
    ...onSkin(lower),
  ];
}

const gladly =
  (glad: number) =>
  ([right, down]: Dot): Dot => {
    const back = Math.max(0, (right - 150) / (MOUTH_BACK - 150));
    const over = down - MOUTH_LINE;
    return [
      right,
      MOUTH_LINE +
        lerp(over, over > 0 ? -0.8 * over : over, glad) -
        13 * glad * back ** 2,
    ];
  };

/** Both its eyes, its nostrils and its mouth, as what its face says has them. */
export function faced({ glad, gapes, looks, eyes }: Face): Patch[] {
  const [ahead, up] = looks;
  const lids = lidded(EYE.middle, eyes);
  const smallLids = lidded(SMALL_EYE.middle, Math.max(0.3, eyes));
  const gazing = ([right, down]: Dot): Dot => {
    const [x, y] = EYE.middle;
    // What looks is the black in the white, which the rim of it holds in.
    const held = Math.min(1, 21 / Math.max(1, Math.hypot(right - x, down - y)));
    return lids([
      x + (right - x) * held - 7 * ahead,
      y + (down - y) * held - 6 * up,
    ]);
  };
  const isLooking = Math.hypot(ahead, up) > 0.02;
  const lips = LIPS.map(gladly(glad));
  return [
    ...bared(SLIVERS.eye, lids),
    ...bared(SLIVERS.small, smallLids),
    ...whites(lids),
    ...EYE.lines.flatMap((each, nth) =>
      onSkin(each, isLooking && nth > 0 ? gazing : lids),
    ),
    ...SMALL_EYE.lines.flatMap((each) => onSkin(each, smallLids)),
    ...NOSTRILS.flatMap((each) => onSkin(each)),
    ...gaping(lips, gapes),
    ...onSkin(lips),
  ];
}
