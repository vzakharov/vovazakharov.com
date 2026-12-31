import { clamp, lerp } from '@/scene/shared/lib/ease';

import {
  minus,
  plus,
  type Quad,
  type Room,
  times,
  type Vec3,
} from '@/cube/entities/world';
import { about, turned } from '@/cube/features/happenings';

import {
  inked,
  nth,
  type Pens,
  type Placing,
  putDown,
  settled,
  type Skin,
  skinOf,
  strokesOf,
  unitOf,
} from './ink';
import type { Stance } from './pose';

/** A point of the drawing by its own pixels, across from the left and down from the top. */
type Penned = readonly [across: number, down: number];

/** The heels' line and the mug's middle, on the drawing. */
const SOLES = 1545;
const MIDDLE = 480;

/** What the head turns about: low in it, where it sits on what is in the mug. */
export const NECK_ROOT: Vec3 = [0, 850, -46];
/** Where the cat stands in the mug, and how thick it is there. */
const INSIDE_MUG = { up: 215, foot: 170, neck: 96 };

/** The head's outline, left and right at each height, its right brow pushed in as it was drawn. */
const OUTLINE = [
  [399, 462, 548],
  [420, 408, 580],
  [462, 368, 632],
  [515, 350, 684],
  [572, 344, 719],
  [628, 354, 706],
  [682, 386, 660],
  [728, 430, 604],
  [757, 484, 564],
] as const;
/** How deep the head is, for its width. */
const DEEP = 0.84;
const AROUND = 14;

/** The head's middle, half its width and half its depth at `down` of the drawing. */
function girthAt(down: number) {
  const held = clamp(down, 399, 757);
  const below = OUTLINE.findIndex(([at]) => at >= held);
  const [to, from] = [
    nth(OUTLINE, below),
    nth(OUTLINE, Math.max(0, below - 1)),
  ];
  const share = to === from ? 0 : (held - from[0]) / (to[0] - from[0]);
  const [left, right] = [
    lerp(from[1], to[1], share),
    lerp(from[2], to[2], share),
  ];
  const half = (right - left) / 2;
  return { middle: (left + right) / 2, half, deep: half * DEEP };
}

const upAt = (down: number): number => SOLES - down;
const rightAt = (across: number): number => MIDDLE - across;

const HEAD: Skin = skinOf(
  OUTLINE.map(([down]) => {
    const { middle, half, deep } = girthAt(down);
    return Array.from({ length: AROUND }, (_, side): Vec3 => {
      const angle = ((side + 0.5) / AROUND) * 2 * Math.PI;
      return [
        deep * Math.cos(angle),
        upAt(down),
        rightAt(middle + half * Math.sin(angle)),
      ];
    });
  }),
);

/** The point of the face the drawing has at `[across, down]`. */
function onFace([across, down]: Penned): Vec3 {
  const { middle, half, deep } = girthAt(down);
  const off = clamp((across - middle) / half, -0.98, 0.98);
  return [deep * Math.sqrt(1 - off * off) + 3, upAt(down), rightAt(across)];
}

/** A line of the drawing laid on the face, in steps short enough to go round it. */
const laidOn = (points: readonly Penned[]) =>
  strokesOf(
    points.flatMap((to, leg) => {
      const from = points[leg - 1] ?? to;
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const steps = Math.max(1, Math.ceil(long / 16));
      return Array.from({ length: steps }, (_, step) => {
        const share = (step + 1) / steps;
        return onFace([
          lerp(from[0], to[0], share),
          lerp(from[1], to[1], share),
        ]);
      });
    }),
  );

/** The green pen's lines: the eye gone over twice, the one left open, and what is in them. */
const EYES = {
  level: 564,
  lids: [
    [
      [440, 530],
      [464, 538],
      [468, 552],
      [462, 584],
      [440, 590],
      [421, 582],
      [415, 560],
      [420, 537],
      [440, 530],
    ],
    [
      [424, 540],
      [418, 578],
      [433, 592],
    ],
    [
      [558, 547],
      [566, 541],
      [600, 543],
      [627, 553],
      [624, 578],
      [613, 595],
      [592, 596],
      [571, 585],
      [566, 570],
      [570, 556],
    ],
  ],
  pupils: [
    [
      [455, 552],
      [426, 558],
      [424, 573],
      [444, 574],
      [448, 558],
    ],
    [
      [588, 556],
      [589, 573],
    ],
  ],
} as const satisfies Record<string, unknown>;

const MOUTH = laidOn([
  [436, 641],
  [438, 655],
  [456, 662],
  [514, 668],
  [533, 659],
  [554, 638],
]);

/** The blue pen's lines that went on into the head: the end of the small ear, and of the big. */
const OVERSHOT = [
  ...laidOn([
    [425, 402],
    [441, 414],
    [458, 431],
  ]),
  ...laidOn([
    [702, 540],
    [664, 588],
    [623, 641],
  ]),
];

/** An ear between two roots on the head, and where its tip is laid back, as drawn, and pricked. */
type Ear = { roots: readonly [Penned, Penned]; tips: readonly Penned[] };
const SMALL_EAR: Ear = {
  roots: [
    [378, 452],
    [446, 426],
  ],
  tips: [
    [312, 436],
    [377, 340],
    [392, 296],
  ],
};
const BIG_EAR: Ear = {
  roots: [
    [640, 470],
    [694, 584],
  ],
  tips: [
    [838, 604],
    [785, 400],
    [742, 330],
  ],
};

const earAt = ([across, down]: Penned, x: number): Vec3 => [
  x,
  upAt(down),
  rightAt(across),
];

/** The middle of an ear's roots, and its tip, `pricked` or laid back and `pulled` out. */
function rootAndTip({ roots, tips }: Ear, pricked: number, pulled: number) {
  const [back, drawn, up] = [nth(tips, 0), nth(tips, 1), nth(tips, 2)];
  const towards = pricked < 0 ? back : up;
  const by = Math.abs(pricked);
  const bare = earAt(
    [lerp(drawn[0], towards[0], by), lerp(drawn[1], towards[1], by)],
    0,
  );
  const root = times(plus(earAt(roots[0], 0), earAt(roots[1], 0)), 0.5);
  return {
    root,
    tip: plus(bare, times(unitOf(minus(bare, root)), pulled)),
  };
}

function earOf(ear: Ear, pricked: number, pulled: number, thick: number): Skin {
  const { roots } = ear;
  const { root, tip } = rootAndTip(ear, pricked, pulled);
  const ring = (share: number): Vec3[] =>
    (
      [
        [roots[0], -1],
        [roots[0], 1],
        [roots[1], 1],
        [roots[1], -1],
      ] as const
    ).map(([from, side]) => {
      const start = earAt(from, side * thick);
      const to = plus(tip, [side * 3, 0, 0]);
      return plus(times(start, 1 - share), times(to, share));
    });
  // Pulled out, it goes thin long before its tip, as whatever is pulled does.
  const waist = 0.5 + 0.0006 * pulled;
  const middle = ring(waist).map((point) => {
    const heart = plus(times(root, 1 - waist), times(tip, waist));
    return plus(heart, times(minus(point, heart), 1 - 0.0022 * pulled));
  });
  return skinOf([ring(0), middle, ring(0.97)]);
}

/** The head turned and moved as `pose` has it. */
function headed({ head, nod, puff }: Stance): Placing {
  const [bowed, turnedBy, rocked] = nod;
  const turn = turned(
    about([1, 0, 0], rocked),
    about([0, 0, 1], -bowed),
    about([0, 1, 0], -turnedBy),
  );
  const at = plus(NECK_ROOT, head);
  return (point) => plus(at, turn(times(minus(point, NECK_ROOT), puff[0])));
}

/** Where the tip of the cat's big ear is, by the mug it is in. */
export const bigEarTip = (pose: Stance): Vec3 =>
  headed(pose)(rootAndTip(BIG_EAR, pose.ears[1], pose.ears[2]).tip);

/** The cat's face, drawn with the mug's pen. */
function faceOf(
  room: Room,
  { eyes }: Stance,
  ink: number,
  place: Placing,
): Quad[] {
  const [open, right, up] = eyes;
  const lid = clamp(open, 0.04, 1.35);
  const line = (points: readonly Penned[]) =>
    putDown(room, laidOn(points), ink, place);
  const lidded = ([across, down]: Penned): Penned => [
    across,
    EYES.level + (down - EYES.level) * lid,
  ];
  return [
    ...EYES.lids.flatMap((points) =>
      line(points.map((point) => lidded(point))),
    ),
    ...(open < 0.3
      ? []
      : EYES.pupils.flatMap((points) =>
          line(
            points.map(([across, down]) =>
              lidded([across - 13 * right, down - 12 * up]),
            ),
          ),
        )),
    ...putDown(room, MOUTH, ink, place),
  ];
}

/** A ring about the mug's own middle, `up` in it. */
const ringAt = (up: number, radius: number): Vec3[] =>
  Array.from({ length: 10 }, (_, side) => {
    const angle = (side / 10) * 2 * Math.PI;
    return [radius * Math.cos(angle), up, radius * Math.sin(angle)];
  });

/** The cat's head, its ears and its face, `placed` by the hands of the mug it is in. */
export function headOf(
  room: Room,
  pose: Stance,
  placed: Placing,
  pens: Pens,
  green: number,
): Quad[] {
  const own = headed(pose);
  const place = settled((point) => placed(own(point)));
  const [small, big, pulled] = pose.ears;
  return [
    ...inked(room, HEAD, pens, place),
    ...inked(room, earOf(SMALL_EAR, small, 0, 20), pens, place),
    ...inked(room, earOf(BIG_EAR, big, pulled, 26), pens, place),
    ...putDown(room, OVERSHOT, pens.ink, place),
    ...faceOf(room, pose, green, place),
  ];
}

/** Where the cat's neck begins, under its chin. */
const COLLAR = 860;
const TRUNK_SKIN = skinOf([
  ringAt(INSIDE_MUG.up, INSIDE_MUG.foot),
  ringAt(INSIDE_MUG.up + 230, INSIDE_MUG.foot),
  ringAt(COLLAR, INSIDE_MUG.neck),
]);

/** As much of the rest of the cat as there is, down in the mug: its upper end goes with the head, its lower one where `neck` has it. */
export function neckOf(
  room: Room,
  pose: Stance,
  { head, neck }: Record<'head' | 'neck', Placing>,
  pens: Pens,
): Quad[] {
  const own = headed(pose);
  const lowered = pose.head[1];
  const squat = lowered < 0 ? 1 + lowered / 500 : 1;
  return inked(room, TRUNK_SKIN, pens, (point) => {
    const [x, y, z] = point;
    return y > 600
      ? head(own(plus([x, y - COLLAR, z], plus(NECK_ROOT, [0, 30, 0]))))
      : neck([x, INSIDE_MUG.up + (y - INSIDE_MUG.up) * squat, z]);
  });
}
