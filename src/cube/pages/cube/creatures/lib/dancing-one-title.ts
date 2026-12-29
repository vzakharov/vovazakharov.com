import type { Vec2 } from '@/scene/shared/lib/vec2';

import type { Quad, Room, Vec3 } from '@/cube/entities/world';

import { faceOff, GREEN_PEN } from './dancing-one-line';

/** What is written over it on its sheet, stroke by stroke, in the sheet's pixels. */
const WRITTEN: ReadonlyArray<readonly Vec2[]> = [
  // The
  [
    [80, 58],
    [108, 120],
    [136, 190],
  ],
  [
    [54, 88],
    [118, 53],
    [146, 34],
  ],
  [
    [149, 90],
    [150, 140],
    [158, 160],
    [178, 112],
    [198, 110],
    [213, 146],
  ],
  [
    [244, 132],
    [268, 112],
    [262, 84],
    [238, 90],
    [228, 136],
    [242, 170],
    [266, 163],
  ],
  // dancing
  [
    [424, 102],
    [396, 104],
    [392, 160],
    [408, 178],
    [424, 142],
    [428, 40],
    [446, 153],
  ],
  [
    [514, 120],
    [482, 136],
    [476, 170],
    [490, 172],
    [504, 122],
    [528, 170],
  ],
  [
    [550, 106],
    [551, 141],
    [564, 84],
    [584, 82],
    [601, 145],
  ],
  [
    [672, 109],
    [648, 110],
    [641, 146],
    [656, 161],
    [676, 151],
  ],
  [
    [711, 111],
    [714, 152],
  ],
  [
    [712, 48],
    [719, 54],
  ],
  [
    [740, 110],
    [741, 137],
    [756, 90],
    [770, 94],
    [776, 128],
  ],
  [
    [849, 89],
    [826, 108],
    [832, 143],
    [854, 138],
    [861, 104],
    [874, 180],
    [848, 210],
    [840, 194],
    [885, 150],
  ],
  // one
  [
    [836, 286],
    [842, 260],
    [860, 252],
    [908, 260],
    [896, 292],
    [852, 304],
    [825, 284],
  ],
  [
    [926, 240],
    [927, 288],
    [940, 228],
    [958, 226],
    [967, 278],
  ],
  [
    [1000, 252],
    [1015, 240],
    [1010, 220],
    [990, 224],
    [986, 270],
    [1006, 293],
    [1037, 279],
  ],
];

/** A stretch of a stroke, or of the way to the next, and how far into the writing it starts and ends. */
type Stretch = {
  from: Vec2;
  to: Vec2;
  penFrom: number;
  penTo: number;
  isDown: boolean;
};

const stretches: readonly Stretch[] = (() => {
  const out: Stretch[] = [];
  let penFrom = 0;
  let last: Vec2 | undefined;
  for (const stroke of WRITTEN) {
    for (const [nth, to] of stroke.entries()) {
      if (last !== undefined) {
        const isDown = nth > 0;
        const long = Math.hypot(to[0] - last[0], to[1] - last[1]);
        const penTo = penFrom + long * (isDown ? 1 : 0.5) + 4;
        out.push({ from: last, to, penFrom, penTo, isDown });
        penFrom = penTo;
      }
      last = to;
    }
  }
  return out;
})();
const LONG = stretches.at(-1)?.penTo ?? 1;

/** How big it stands on the floor: room sides to a pixel, and where on the floor the pixel `[545, 30]` is. */
const SPREAD = 0.000_52;
const TOP: Vec2 = [0.47, 0.36];

/** Where a pixel of the title is on the floor, to be read by one coming in. */
const onFloor = ([x, y]: Vec2): Vec2 => [
  TOP[0] - (x - 545) * SPREAD,
  TOP[1] - (y - 30) * SPREAD,
];

/** Where the pen is with `share` of the title written, and whether it writes. */
export function penAt(share: number): { at: Vec2; isDown: boolean } {
  const now = share * LONG;
  const stretch =
    stretches.find(({ penTo }) => penTo >= now) ?? stretches.at(-1);
  if (stretch === undefined) return { at: TOP, isDown: false };
  const { from, to, penFrom, penTo, isDown } = stretch;
  const into = Math.min(1, (now - penFrom) / (penTo - penFrom));
  const at: Vec2 = [
    from[0] + into * (to[0] - from[0]),
    from[1] + into * (to[1] - from[1]),
  ];
  return { at: onFloor(at), isDown };
}

/** Half as wide as a stroke is on the floor, and how high it lies, in room sides. */
const HALF = 0.0028;
const LIES = 0.0012;

/** What of the title is on the floor with `share` of it written. */
export function titleQuads(room: Room, share: number): Quad[] {
  const now = share * LONG;
  const flat = { room, place: (at: Vec3) => at };
  return stretches.flatMap(({ from, to, penFrom, penTo, isDown }) => {
    if (!isDown || now <= penFrom) return [];
    const into = Math.min(1, (now - penFrom) / (penTo - penFrom));
    const [a, b] = [onFloor(from), onFloor(to)];
    const run: Vec2 = [(b[0] - a[0]) * into, (b[1] - a[1]) * into];
    const long = Math.hypot(...run);
    if (long < 1e-5) return [];
    const [east, south] = [(run[0] / long) * HALF, (run[1] / long) * HALF];
    const corner = (along: 0 | 1, side: 1 | -1): Vec3 => {
      const past = along === 0 ? -0.6 : 0.6;
      return [
        a[0] + along * run[0] + past * east - side * south,
        LIES,
        a[1] + along * run[1] + past * south + side * east,
      ];
    };
    return faceOff(
      flat,
      [corner(0, 1), corner(1, 1), corner(1, -1), corner(0, -1)],
      [a[0], -1, a[1]],
      GREEN_PEN,
    );
  });
}
