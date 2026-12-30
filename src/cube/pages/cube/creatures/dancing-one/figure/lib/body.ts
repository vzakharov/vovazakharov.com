import { clamp, lerp } from '@/scene/shared/lib/ease';

import {
  blended,
  type Quad,
  type Room,
  type Vec3,
} from '@/cube/entities/world';

import {
  BARE_PAPER,
  BLUE_PAPER,
  BLUE_PEN,
  centroid,
  type Drafting,
  GREEN_PEN,
  HOLLOW,
  INK_WIDE,
  inked,
  inkedRound,
  lid,
  tube,
} from './line';
import {
  type Body,
  type Grown,
  onItsWay,
  PIXEL,
  type Placing,
  placing,
  type Side,
} from './pose';
import {
  asDrawn,
  fallen,
  type OnSheet,
  SHEET_FOOT,
  STANCE_MIDDLE,
  WAIST,
} from './sheet';
import { brace, sleeve, sleeved, SLEEVES } from './sleeve';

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
function legRings(which: Side, { crumple, ...body }: Body): Vec3[][] {
  const away = which === 'left' ? -1 : 1;
  const [ahead, up, aside] = [
    body[`${which}Ahead`],
    body[`${which}Up`],
    away * body[`${which}Aside`],
  ];
  return LEGS[which].map(([y, from, to]) => {
    const down = (y - 1040) / (SHEET_FOOT - 1040);
    const swung = Math.max(0, down) ** 1.6;
    const middle = (from + to) / 2 - STANCE_MIDDLE;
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

function leg(drafting: Drafting, which: Side, body: Body): Quad[] {
  const rings = legRings(which, body);
  const [waist = [], ...rest] = rings;
  const [hem = [], over = []] = rest.toReversed();
  const up = hem.map((corner, i) => blended(corner, over[i] ?? corner, 0.12));
  const seam = (i: number) => rings.flatMap((ring) => ring.slice(i, i + 1));
  return [
    ...tube(drafting, rings, BLUE_PAPER),
    ...lid(drafting, waist, centroid(over), HOLLOW),
    ...lid(drafting, up, centroid(over), HOLLOW),
    ...inked(drafting, seam(0), BLUE_PEN),
    ...inked(drafting, seam(LEG_SIDES / 2), BLUE_PEN),
    ...inkedRound(drafting, hem, BLUE_PEN),
  ];
}

/** The crooked line from leg to leg, before and behind: all the hips it has. */
function hips(drafting: Drafting, { crumple }: Body): Quad[] {
  const sunk = (at: OnSheet, ahead: number): Vec3 => {
    const [, high, across] = asDrawn(at);
    return [ahead, fallen(high, crumple), across];
  };
  return [30, -30].flatMap((ahead) =>
    inked(
      drafting,
      [sunk([558, 1055], ahead), sunk([682, 1030], ahead)],
      BLUE_PEN,
    ),
  );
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

/** What it is put together of, each by itself a line or two of the sheet. */
export type BodyPart =
  | 'left-leg'
  | 'right-leg'
  | 'hips'
  | 'left-sleeve'
  | 'right-sleeve'
  | 'head';

/** The big one: its bag of a head, two boxes of sleeves, and trousers the paper ended before the feet of. */
export function bodyQuads(
  room: Room,
  body: Body,
  lids: number,
  {
    pixel = PIXEL,
    thickOf = () => 1,
    drawn,
  }: Partial<Grown<Body, BodyPart>> = {},
): Quad[] {
  const stands = stood(body, pixel);
  const lies = drawn === undefined ? stands : stood(drawn.held, drawn.pixel);
  // What is over the waist comes down with it.
  const drop = WAIST - fallen(WAIST, body.crumple);
  const part = (
    name: BodyPart,
    of: (drafting: Drafting) => Quad[],
    sunk = 0,
  ): Quad[] => {
    const thick = thickOf(name);
    if (thick === null) return [];
    const come = drawn?.comeOf(name) ?? 1;
    const place = onItsWay(stands, lies, come);
    return of({
      room,
      place: ([ahead, high, across]) =>
        place([ahead * thick, high - sunk, across]),
      inkWide: INK_WIDE * (lerp(drawn?.pixel ?? pixel, pixel, come) / PIXEL),
    });
  };
  const arm = (which: Side): Quad[] =>
    part(
      `${which}-sleeve`,
      (drafting) => [
        ...brace(drafting, which),
        ...sleeve(drafting, which, body),
      ],
      drop,
    );
  return [
    ...part('left-leg', (drafting) => leg(drafting, 'left', body)),
    ...part('right-leg', (drafting) => leg(drafting, 'right', body)),
    ...part('hips', (drafting) => hips(drafting, body)),
    ...arm('left'),
    ...arm('right'),
    ...part('head', (drafting) => head(drafting, body, lids), drop),
  ];
}
