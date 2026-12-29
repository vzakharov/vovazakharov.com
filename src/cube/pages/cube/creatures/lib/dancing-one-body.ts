import { clamp, lerp } from '@/scene/shared/lib/ease';

import type { Quad, Room, Vec3 } from '@/cube/entities/world';

import {
  BARE_PAPER,
  BLUE_PAPER,
  BLUE_PEN,
  centroid,
  type Drafting,
  GREEN_PAPER,
  GREEN_PEN,
  HOLLOW,
  INK_WIDE,
  inked,
  inkedRound,
  lid,
  tube,
} from './dancing-one-line';
import { type Body, PIXEL, type Placing, placing } from './dancing-one-pose';

/** A point of the sheet, in its pixels. */
type OnSheet = readonly [x: number, y: number];

/** The middle of its stance on the sheet, and the sheet's lower edge, where it runs off it. */
const MIDDLE = 615;
export const SHEET_FOOT = 1600;

/** How high its waist is, in pixels: what is over it comes down with the trousers. */
const WAIST = 575;

/** The point of the figure `[x, y]` of the sheet is, `ahead` of it. */
const asDrawn = ([x, y]: OnSheet, ahead = 0): Vec3 => [
  ahead,
  SHEET_FOOT - y,
  x - MIDDLE,
];

/** How high a point `high` up is once the trousers are a heap by `crumple`. */
const fallen = (high: number, crumple: number): number =>
  high >= WAIST ? high - WAIST * 0.82 * crumple : high * (1 - 0.82 * crumple);

/** The two trouser legs as they go down the sheet: how far, and from where to where across. */
const LEGS = {
  left: [
    [1040, 500, 556],
    [1130, 485, 588],
    [1220, 468, 608],
    [1350, 442, 594],
    [1480, 418, 558],
    [SHEET_FOOT, 397, 550],
  ],
  right: [
    [1034, 681, 730],
    [1100, 672, 772],
    [1160, 669, 792],
    [1290, 671, 806],
    [1440, 668, 850],
    [SHEET_FOOT, 663, 862],
  ],
} as const;

const LEG_SIDES = 8;

/** A leg's outline at each height of it, its hem off its place as `body` has that foot. */
function legRings(
  which: 'left' | 'right',
  { crumple, ...body }: Body,
): Vec3[][] {
  const away = which === 'left' ? -1 : 1;
  const [ahead, up, aside] = [
    body[`${which}Ahead`],
    body[`${which}Up`],
    away * body[`${which}Aside`],
  ];
  return LEGS[which].map(([y, from, to]) => {
    const down = (y - 1040) / (SHEET_FOOT - 1040);
    const swung = Math.max(0, down) ** 1.6;
    const middle = (from + to) / 2 - MIDDLE;
    const half = ((to - from) / 2) * (1 + 0.45 * crumple * down);
    const deep = lerp(38, 74, Math.max(0, down)) * (1 + 0.6 * crumple);
    return Array.from({ length: LEG_SIDES }, (_, i): Vec3 => {
      const angle = (2 * Math.PI * i) / LEG_SIDES;
      const [out, forth] = [half * Math.cos(angle), deep * Math.sin(angle)];
      // The cloth hangs square to the leg, so a leg swung out shows its hem.
      const tipped = (out * aside + forth * ahead) * (swung / 520);
      return [
        forth + swung * ahead,
        Math.max(0, fallen(SHEET_FOOT - y, crumple) + swung * up + tipped),
        middle + swung * aside + out,
      ];
    });
  });
}

function trousers(drafting: Drafting, body: Body): Quad[] {
  const legs = (['left', 'right'] as const).flatMap((which) => {
    const rings = legRings(which, body);
    const [waist = [], ...rest] = rings;
    const [hem = [], over = []] = rest.toReversed();
    const up = hem.map(
      (corner, i): Vec3 => [
        lerp(corner[0], over[i]?.[0] ?? 0, 0.12),
        lerp(corner[1], over[i]?.[1] ?? 0, 0.12),
        lerp(corner[2], over[i]?.[2] ?? 0, 0.12),
      ],
    );
    const seam = (i: number) => rings.flatMap((ring) => ring.slice(i, i + 1));
    return [
      ...tube(drafting, rings, BLUE_PAPER),
      ...lid(drafting, waist, centroid(over), HOLLOW),
      ...lid(drafting, up, centroid(over), HOLLOW),
      ...inked(drafting, seam(0), BLUE_PEN),
      ...inked(drafting, seam(LEG_SIDES / 2), BLUE_PEN),
      ...inkedRound(drafting, hem, BLUE_PEN),
    ];
  });
  const sunk = ([x, y]: OnSheet, ahead: number): Vec3 => {
    const [, high, across] = asDrawn([x, y]);
    return [ahead, fallen(high, body.crumple), across];
  };
  // The crooked line from leg to leg, before and behind: all the hips it has.
  const hips = [30, -30].flatMap((ahead) =>
    inked(
      drafting,
      [sunk([558, 1055], ahead), sunk([682, 1030], ahead)],
      BLUE_PEN,
    ),
  );
  return [...legs, ...hips];
}

/** The two lines its chest is what is left between, each a brace now, before and behind. */
const BRACES: ReadonlyArray<readonly OnSheet[]> = [
  [
    [532, 636],
    [585, 740],
    [640, 850],
    [670, 950],
    [676, 1030],
  ],
  [
    [360, 815],
    [415, 893],
    [470, 948],
    [523, 992],
    [540, 1045],
  ],
];

/** A sleeve on the sheet: where it hangs from, and its corners there, over and under, and at its open end, over and under. */
type Sleeve = { from: OnSheet; corners: readonly OnSheet[]; way: 1 | -1 };

const SLEEVES: Readonly<Record<'left' | 'right', Sleeve>> = {
  left: {
    from: [456, 917],
    corners: [
      [390, 842],
      [523, 992],
      [187, 1145],
      [120, 978],
    ],
    way: -1,
  },
  right: {
    from: [607, 900],
    corners: [
      [547, 778],
      [667, 1023],
      [955, 630],
      [860, 500],
    ],
    way: 1,
  },
};

/** How far a sleeve is raised, and swung forward, in radians. */
type Swung = { liftedBy: number; swungOut: number };

/** Where the point `at` of a sleeve is, `ahead` of its middle, with that raised by `raised` and swung forward by `reach`. */
function sleeved(
  { from, way }: Sleeve,
  at: OnSheet,
  ahead: number,
  { liftedBy: raised, swungOut: reach }: Swung,
): Vec3 {
  const [x, y] = [at[0] - from[0], from[1] - at[1]];
  const [cos, sin] = [Math.cos(raised), way * Math.sin(raised)];
  const [out, high] = [x * cos - y * sin, x * sin + y * cos];
  const along = way * out;
  return [
    along * Math.sin(reach) + ahead * Math.cos(reach),
    SHEET_FOOT - from[1] + high,
    from[0] -
      MIDDLE +
      way * (along * Math.cos(reach) - ahead * Math.sin(reach)),
  ];
}

function sleeve(
  drafting: Drafting,
  which: 'left' | 'right',
  body: Body,
): Quad[] {
  const cut = SLEEVES[which];
  const { reach } = body;
  const turn = { liftedBy: body[`${which}Sleeve`], swungOut: reach };
  const [over = cut.from, under = cut.from, low = cut.from, high = cut.from] =
    cut.corners;
  const ring = (a: OnSheet, b: OnSheet, deep: number): Vec3[] => [
    sleeved(cut, a, deep, turn),
    sleeved(cut, b, deep, turn),
    sleeved(cut, b, -deep, turn),
    sleeved(cut, a, -deep, turn),
  ];
  const [shoulder, end] = [ring(over, under, 44), ring(high, low, 66)];
  const up = end.map((corner, i): Vec3 => {
    const back = shoulder[i] ?? corner;
    return [
      lerp(corner[0], back[0], 0.1),
      lerp(corner[1], back[1], 0.1),
      lerp(corner[2], back[2], 0.1),
    ];
  });
  const inside = centroid(shoulder);
  return [
    ...tube(drafting, [shoulder, end], GREEN_PAPER),
    ...lid(drafting, shoulder, centroid(end), GREEN_PAPER),
    ...lid(drafting, up, inside, HOLLOW),
    ...inkedRound(drafting, shoulder, GREEN_PEN),
    ...inkedRound(drafting, end, GREEN_PEN),
    ...shoulder.flatMap((corner, i) =>
      inked(drafting, [corner, end[i] ?? corner], GREEN_PEN),
    ),
  ];
}

/** The bag it has for a head, round from where its line starts to where that ends short of itself. */
const BAG: readonly OnSheet[] = [
  [525, 768],
  [488, 716],
  [457, 684],
  [448, 652],
  [350, 687],
  [352, 748],
  [386, 822],
  [470, 822],
  [522, 803],
  [538, 778],
];
const CHIN: OnSheet = [440, 822];
const EYES: readonly OnSheet[] = [
  [387, 746],
  [473, 739],
];

/** Half of how deep the bag is, in pixels. */
const BAG_DEEP = 62;

function head(drafting: Drafting, body: Body, lids: number): Quad[] {
  const { room, inkWide } = drafting;
  const { nod, rightSleeve, reach } = body;
  const [cos, sin] = [Math.cos(nod), Math.sin(nod)];
  const hinge = SHEET_FOOT - CHIN[1];
  /** Nodded about its chin. */
  const place = ([ahead, high, across]: Vec3): Vec3 =>
    drafting.place([
      ahead * cos + (high - hinge) * sin,
      hinge + (high - hinge) * cos - ahead * sin,
      across,
    ]);
  const own = { room, place, inkWide };
  const outline = (ahead: number, share: number): Vec3[] =>
    BAG.map(([x, y]) =>
      asDrawn([lerp(440, x, share), lerp(745, y, share)], ahead),
    );
  const [front, back] = [outline(BAG_DEEP, 0.95), outline(-BAG_DEEP, 0.9)];
  const rings = [back, outline(0, 1.04), front];
  const eyes = EYES.flatMap(([x, y]) => {
    const [wide, tall] = [8, lerp(9, 1.5, lids)];
    const ring = (ahead: number): Vec3[] => [
      asDrawn([x - wide, y - tall], ahead),
      asDrawn([x + wide, y - tall], ahead),
      asDrawn([x + wide, y + tall], ahead),
      asDrawn([x - wide, y + tall], ahead),
    ];
    const [root, tip] = [ring(BAG_DEEP - 2), ring(BAG_DEEP + 7)];
    return [
      ...tube(own, [root, tip], GREEN_PEN),
      ...lid(own, tip, centroid(root), GREEN_PEN),
    ];
  });
  // Its mouth goes out through its cheek and is tied to its sleeve, which pulls it.
  const [ahead, high, across] = sleeved(SLEEVES.right, [547, 778], 48, {
    liftedBy: rightSleeve,
    swungOut: reach,
  });
  const cheek = BAG_DEEP + 5;
  const tied = drafting.place([
    ahead,
    high + 70 * clamp(rightSleeve, -1.6, 0.7),
    across,
  ]);
  const mouth = inked(
    { room, place: (at) => at, inkWide },
    [
      place(asDrawn([393, 765], cheek)),
      place(asDrawn([526, 778], cheek)),
      tied,
    ],
    GREEN_PEN,
  );
  return [
    ...tube(own, rings, BARE_PAPER),
    ...lid(own, front, centroid(back), BARE_PAPER),
    ...lid(own, back, centroid(front), BARE_PAPER),
    ...inked(own, front, BLUE_PEN),
    ...inked(own, back, BLUE_PEN),
    ...eyes,
    ...mouth,
  ];
}

/** How the big one stands: leaning, it goes over the edge of a hem, and not through the floor. */
const stood = (body: Body, pixel: number): Placing =>
  placing(
    {
      ...body,
      up:
        body.up +
        pixel *
          (248 * Math.abs(Math.sin(body.lean)) +
            90 * Math.abs(Math.sin(body.bow))),
    },
    pixel,
  );

/** Where a point of the sheet is in the room with the big one as `body` has it, `pixel` room sides to a pixel. */
export function onBody(body: Body, at: OnSheet, pixel = PIXEL): Vec3 {
  const [ahead, high, across] = asDrawn(at);
  return stood(body, pixel)([ahead, fallen(high, body.crumple), across]);
}

/** How big it is, and how thin: 1 as it stands in the room, near 0 where it is lines on a sheet. */
export type Grown = { pixel: number; standsOut: number };

export const FULL_SIZE: Grown = { pixel: PIXEL, standsOut: 1 };

/** The big one: its bag of a head, two boxes of sleeves, and trousers the paper ended before the feet of. */
export function bodyQuads(
  room: Room,
  body: Body,
  { pixel, standsOut }: Grown,
  lids: number,
): Quad[] {
  const stands = stood(body, pixel);
  const drafting: Drafting = {
    room,
    place: ([ahead, high, across]) => stands([ahead * standsOut, high, across]),
    inkWide: INK_WIDE * (pixel / PIXEL),
  };
  const drop = WAIST - fallen(WAIST, body.crumple);
  /** What is over the waist comes down with it. */
  const upper: Drafting = {
    ...drafting,
    place: ([ahead, high, across]) =>
      drafting.place([ahead, high - drop, across]),
  };
  return [
    ...trousers(drafting, body),
    ...BRACES.flatMap((brace) =>
      [34, -34].flatMap((ahead) =>
        inked(
          upper,
          brace.map((at) => asDrawn(at, ahead)),
          GREEN_PEN,
        ),
      ),
    ),
    ...sleeve(upper, 'left', body),
    ...sleeve(upper, 'right', body),
    ...head(upper, body, lids),
  ];
}
