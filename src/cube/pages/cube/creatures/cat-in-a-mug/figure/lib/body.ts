import { clamp, lerp } from '@/scene/shared/lib/ease';

import {
  blended,
  minus,
  plus,
  type Quad,
  type Room,
  times,
  type Vec3,
} from '@/cube/entities/world';
import { about, panel, turned } from '@/cube/features/happenings';

import type { Filled } from '../../night';
import { bigEarTip, headOf, neckOf } from './head';
import {
  inked,
  type Joint,
  nth,
  type Pens,
  pipeRings,
  type Placing,
  roundAbout,
  settled,
  type Skin,
  skinOf,
  unitOf,
} from './ink';
import type { Stance } from './pose';

/** The green pen's: the mug, its handle and its legs; and the blue pen's: the cat. */
export const MUG_PENS: Pens = { fill: 0xe6_ea_d6, ink: 0x25_62_17 };
export const CAT_PENS: Pens = { fill: 0xd9_df_ef, ink: 0x20_34_a4 };
export const MUG_WATER = 0x8f_bc_cc;

/** The mug's foot and rim, as heights and radii. */
const FOOT = { up: 158, radius: 216 };
const RIM = { up: 821, radius: 312, thick: 24 };
/** Where the water stands in it, from empty to full. */
const LEVEL = { empty: 250, full: 792 };
const STAVES = 16;

/** What it hangs together about: the middle of the mug's foot. */
const HIP: Vec3 = [0, FOOT.up, 0];
/** How far the hip comes down as it sits. */
const SITS = 150;

/** The parts of it that leave the paper each in their own time, the neck being what there is of the cat between its head and the mug. */
export type Part = 'head' | 'neck' | 'paw' | 'mug' | 'handle' | 'legs';

/** How far each foot is from where it stands, in pixels: forward, up and to its right. */
export type Stepping = Record<'left' | 'right', Vec3>;

/** How it holds itself, and where its feet are. */
export type Held = Filled & {
  pose: Stance;
  steps: Stepping;
};

export type Stood = Held & {
  /** How the water leans in it: forward, and to its right. */
  slosh: readonly [number, number];
};

const aroundAt = (up: (z: number) => number, radius: number): Vec3[] =>
  Array.from({ length: STAVES }, (_, side) => {
    const angle = ((side + 0.5) / STAVES) * 2 * Math.PI;
    const z = radius * Math.sin(angle);
    return [radius * Math.cos(angle), up(z), z];
  });

/** The rim as it was drawn, in two halves that miss each other by a line or two. */
const rimAt = (z: number): number => RIM.up - clamp(z / 5, -12, 12);

const MUG_SKIN: Skin = skinOf([
  aroundAt(() => FOOT.up, FOOT.radius - 14),
  aroundAt(() => FOOT.up + 14, FOOT.radius),
  aroundAt(rimAt, RIM.radius),
  aroundAt(rimAt, RIM.radius - RIM.thick),
  aroundAt(() => FOOT.up + 50, FOOT.radius - RIM.thick),
]);

/** How the mug and all it holds hang on its legs. */
export function hung({ lean, stance, puff }: Stance): Placing {
  const [bowed, rocked, twisted] = lean;
  const lean3 = turned(
    about([0, 1, 0], twisted),
    about([1, 0, 0], rocked),
    about([0, 0, 1], -bowed),
  );
  const up: Vec3 = [0, stance[0] - SITS * stance[1], 0];
  return (point) => {
    const [x, y, z] = minus(point, HIP);
    return plus(plus(HIP, up), lean3([x * puff[1], y, z]));
  };
}

/** The mug's arm: a square pipe out of its side, round, and back, to a thumb. */
function handleOf(pose: Stance): Skin {
  const { lower, upper, hand, thumb, head, puff } = pose;
  const half = 38;
  const held = times(head, Math.min(1, puff[2]));
  const grips = Math.max(0, puff[2] - 1);
  const tipAt = bigEarTip(pose);
  const over = plus(tipAt, [0, 92, -72]);
  const at = blended(plus(hand, held), over, grips);
  const corner = blended(
    plus(upper, times(held, 0.6)),
    [0.4 * over[0], over[1], Math.min(-470, over[2] - 190)],
    grips,
  );
  const joints: Joint[] = [
    [[0, 672, -262], half],
    [lower, half],
    [corner, half],
    [at, half],
  ];
  const rings = pipeRings(joints, [
    [1, -1, 0],
    [1, 1, 0],
    [-1, 1, 0],
    [-1, -1, 0],
  ]);
  const way = unitOf(minus(at, nth(joints, 2)[0]));
  const last = nth(rings, 3);
  const point = plus(plus(at, times(way, 68)), times(thumb, 104));
  const ahead = last.map((corner_) =>
    plus(plus(corner_, times(way, 42)), times(thumb, 16)),
  );
  const tip = last.map((corner_) =>
    plus(point, times(minus(corner_, at), 0.16)),
  );
  return skinOf([...rings, ahead, tip]);
}

/** Where the cat's arm comes out, through the mug's own side. */
export const PAW_ROOT: Vec3 = [30, 640, 262];

/** The cat's arm, thicker the farther it goes, and the three fingers it ends in. */
function pawOf({ bend, paw }: Stance): Skin[] {
  const bow = (t: number): Vec3 =>
    plus(
      times(PAW_ROOT, (1 - t) ** 2),
      plus(times(bend, 2 * t * (1 - t)), times(paw, t * t)),
    );
  const thick = [60, 66, 74, 84, 88];
  const joints = thick.map((half, at): Joint => [bow(at / 4), half]);
  const way = unitOf(minus(nth(joints, 1)[0], PAW_ROOT));
  const arm = skinOf([
    ...pipeRings(joints, roundAbout(way, 8)),
    nth(
      pipeRings(
        [
          [bow(0.93), 58],
          [bow(1.12), 58],
        ],
        roundAbout(way, 8),
      ),
      1,
    ),
  ]);
  const ahead = unitOf(minus(paw, bend));
  // Up along the paw, or, for one that points up, back over it.
  const over = unitOf(minus([0, 1, 0], times(ahead, ahead[1] * 0.98)));
  const finger = (
    up: number,
    long: number,
    half: number,
    rise: number,
  ): Skin => {
    const root = plus(paw, plus(times(over, up), times(ahead, 10)));
    const tip = plus(root, plus(times(ahead, long), times(over, rise)));
    const middle = times(plus(root, tip), 0.5);
    return skinOf(
      pipeRings(
        [
          [root, half],
          [middle, half],
          [tip, half * 0.55],
        ],
        roundAbout(minus(tip, root), 6),
      ),
    );
  };
  return [
    arm,
    finger(64, 74, 38, 22),
    finger(-6, 92, 32, 0),
    finger(-66, 72, 36, -8),
  ];
}

/** Its feet as they were drawn, pointing away from each other: heights and depths along each. */
const BOOT = [
  [-26, 0, 50],
  [30, 0, 54],
  [100, 0, 52],
  [128, 0, 62],
  [143, 14, 46],
] as const;
const SHOE = [
  [-14, 20, 92],
  [30, 20, 116],
  [80, 20, 126],
  [104, 24, 136],
  [112, 42, 128],
] as const;

/** One leg from under the mug to its foot at `ankle`, the foot turned out by `toe` from forward. */
function legOf(
  hip: Vec3,
  ankle: Vec3,
  foot: typeof BOOT | typeof SHOE,
  toe: number,
  tipped: number,
): Skin[] {
  const turn = turned(about([0, 0, 1], tipped), about([0, 1, 0], -toe));
  const deep = 36;
  const rings = foot.map(([along, low, high]) =>
    (
      [
        [along, low, -deep],
        [along, high, -deep * 0.8],
        [along, high, deep * 0.8],
        [along, low, deep],
      ] as const
    ).map((point) => plus(ankle, turn(point))),
  );
  const top = plus(ankle, turn([0, 44, 0]));
  return [
    skinOf(
      pipeRings(
        [
          [hip, 19],
          [top, 21],
        ],
        roundAbout(minus(top, hip), 5),
      ),
    ),
    skinOf(rings),
  ];
}

/** Both of its legs, the boot and the shoe, which stands a little off the ground. */
function legsOf({ pose, steps }: Stood, hang: Placing): Skin[] {
  const [, sat, apart] = pose.stance;
  // Sat down, its legs lie out before it, the toes up.
  const ankle = (z: number, step: Vec3): Vec3 =>
    plus([lerp(0, 330, sat), 24 * sat, z + Math.sign(z) * 90 * sat], step);
  const toe = lerp(Math.PI / 2, 0.5, sat);
  const tipped = 1.25 * sat;
  return [
    ...legOf(
      hang([0, 172, 40]),
      ankle(38 + apart, steps.right),
      BOOT,
      toe,
      tipped,
    ),
    ...legOf(
      hang([0, 172, -14]),
      ankle(-16 - apart, steps.left),
      SHOE,
      -toe,
      tipped,
    ),
  ];
}

/** The water in it, level however the mug leans, from one side to the other. */
function waterOf(
  room: Room,
  { brimful, slosh }: Stood,
  place: Placing,
): Quad[] {
  if (brimful <= 0.02) return [];
  const level = lerp(LEVEL.empty, LEVEL.full, brimful);
  const radius =
    lerp(FOOT.radius, RIM.radius, (level - FOOT.up) / (RIM.up - FOOT.up)) -
    RIM.thick;
  const ring = aroundAt(() => 0, radius).map(([x, , z]) =>
    place([
      x,
      clamp(level + x * slosh[0] + z * slosh[1], FOOT.up + 60, RIM.up - 6),
      z,
    ]),
  );
  return Array.from({ length: STAVES / 2 - 1 }, (_, strip) =>
    panel(
      room,
      [
        nth(ring, strip),
        nth(ring, STAVES - 1 - strip),
        nth(ring, STAVES - 2 - strip),
        nth(ring, strip + 1),
      ],
      { stuff: 'plastic', tint: MUG_WATER },
    ),
  );
}

/**
 * As much of it as is off the paper, `placeOf` telling where each part's points
 * are in the room, null for one still on it: heels at the origin, its mug hung
 * over them. A part's placing has to be one `settled` may take, but for the
 * neck's, which bends while the cat is still in the paper.
 */
export function bodyOf(
  room: Room,
  stood: Stood,
  placeOf: (part: Part) => Placing | null,
): Quad[] {
  const { pose } = stood;
  const hang = hung(pose);
  /** What `drawn` makes of a part, placed by the mug it hangs with. */
  const hanging = (part: Part, drawn: (place: Placing) => Quad[]): Quad[] => {
    const place = placeOf(part);
    if (place === null) return [];
    const hangs: Placing = (point) => place(hang(point));
    return drawn(part === 'neck' ? hangs : settled(hangs));
  };
  const standing = placeOf('legs');
  const legs = standing && settled(standing);
  return [
    ...hanging('mug', (place) => [
      ...inked(room, MUG_SKIN, MUG_PENS, place),
      ...waterOf(room, stood, place),
    ]),
    ...hanging('handle', (place) =>
      inked(room, handleOf(pose), MUG_PENS, place),
    ),
    ...hanging('paw', (place) =>
      pawOf(pose).flatMap((skin) => inked(room, skin, CAT_PENS, place)),
    ),
    ...legsOf(stood, hang).flatMap((skin) =>
      legs === null ? [] : inked(room, skin, MUG_PENS, legs),
    ),
    ...hanging('head', (head) => [
      ...headOf(room, pose, head, CAT_PENS, MUG_PENS.ink),
      ...hanging('neck', (neck) =>
        neckOf(room, pose, { head, neck }, CAT_PENS),
      ),
    ]),
  ];
}
