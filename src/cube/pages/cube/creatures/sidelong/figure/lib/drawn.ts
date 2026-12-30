/**
 * The drawing `sidelong` climbs out of, line by line, as its maker's pens went:
 * points in the picture's own pixels, right and down, 1600 of them to the height
 * of the sheet. Depth is the one thing added, in the same pixels, towards
 * whoever looks at the picture.
 */

type Dot = readonly [right: number, down: number];
type Line = readonly Dot[];

/** The pens: one for all of it, another for the face. The rest is bare paper. */
export const PEN_INKS = {
  body: 0x24_38_9a,
  face: 0x1d_5c_12,
  bare: 0xf4_f1_e8,
};

/** How wide a pen's line is. */
export const PEN_LINE = 10;

/** The picture's height, and where its middle is. */
export const PICTURE = { tall: 1600, middle: [560, 800] } as const;

/** Under the middle of the body, on the ground its longest legs reach. */
export const FOOT_OF_IT = [545, 1420] as const satisfies Dot;

/**
 * The sack's outline, one line whose two ends cross where it is tied: from
 * where the left side's end lies over to the right, down that side, along the
 * bottom, and up the right side to its own end, over on the left.
 */
export const SACK: { left: Line; right: Line } = {
  left: [
    [648, 182],
    [580, 187],
    [512, 203],
    [455, 256],
    [385, 350],
    [265, 502],
    [180, 602],
    [137, 648],
    [175, 680],
    [270, 738],
    [350, 787],
    [470, 768],
  ],
  right: [
    [650, 758],
    [840, 761],
    [858, 715],
    [880, 615],
    [925, 520],
    [952, 415],
    [973, 312],
    [955, 295],
    [860, 268],
    [760, 236],
    [650, 208],
    [565, 188],
    [500, 168],
  ],
};

/** The corners the two sides hang from once the knot is undone. */
export const SACK_CORNERS = { left: 7, right: 6 } as const;

/** What is left of the string: strokes out of the knot, those by the end of the sack's right side and those by its left's. */
export const STRINGS: { left: readonly Line[]; right: readonly Line[] } = {
  right: [
    [
      [525, 188],
      [512, 140],
      [507, 35],
    ],
    [
      [525, 188],
      [485, 165],
      [372, 127],
    ],
    [
      [500, 168],
      [440, 222],
      [387, 272],
    ],
  ],
  left: [
    [
      [648, 182],
      [652, 165],
      [710, 72],
    ],
    [
      [600, 185],
      [690, 152],
      [795, 120],
    ],
    [
      [597, 185],
      [640, 195],
      [715, 250],
    ],
  ],
};

/** The body, and how deep it is to either side of the picture. */
export const DRAWN_BODY = {
  from: [472, 765],
  to: [650, 1045],
  deep: 78,
} as const;

/** The neck: where it leaves the body, how far it goes up, leaning by `lean` rad, and how far on after its bend. */
export const DRAWN_NECK = {
  from: [543, 760],
  lean: 0.12,
  up: 296,
  on: 100,
  wide: 34,
} as const;

/** The face, as if its chin were at the left and its crown at the right, about the middle of its circle: a point is `[up the face, across it]`, across being up the picture. */
export const DRAWN_FACE = {
  radius: 130,
  lips: [
    [-27, 79],
    [-55, 67],
    [-90, 27],
    [-100, -33],
    [-95, -83],
    [-70, -108],
    [-45, -115],
    [28, -120],
    [5, -93],
    [-15, -53],
    [-23, 7],
    [-27, 79],
  ],
  teeth: [
    [-27, 69],
    [-90, 27],
    [3, 33],
    [-105, -36],
    [-25, -38],
    [-82, -73],
    [-9, -54],
    [-57, -105],
    [3, -99],
  ],
  eyes: [
    [26, 42],
    [58, -20],
  ],
  /** The tooth one of its eyes was drawn on from, the pen not lifted. */
  runOn: [3, 33],
  eye: { long: 47, lean: 0.4 },
} as const;

/** A leg: its joints from the hip to the ankle, how much of the ankle's way each goes with it, its toe, and how deep its hip and its foot are. */
export type DrawnLeg = {
  joints: ReadonlyArray<readonly [right: number, down: number, goes: number]>;
  toe: Dot;
  deep: readonly [hip: number, foot: number];
};

export const DRAWN_LEGS = {
  'left-arm': {
    joints: [
      [470, 1020, 0],
      [425, 1005, 0.1],
      [385, 960, 0.22],
      [340, 885, 0.42],
      [300, 850, 0.55],
      [265, 832, 0.62],
      [285, 900, 0.76],
      [302, 1000, 0.9],
      [288, 1106, 1],
    ],
    toe: [245, 1098],
    deep: [40, 120],
  },
  'right-arm': {
    joints: [
      [660, 1021, 0],
      [720, 1000, 0.12],
      [800, 945, 0.28],
      [860, 845, 0.47],
      [893, 785, 0.58],
      [904, 748, 0.64],
      [918, 830, 0.77],
      [940, 930, 0.93],
      [953, 966, 1],
    ],
    toe: [982, 950],
    deep: [40, 120],
  },
  'left-side': {
    joints: [
      [478, 1050, 0],
      [470, 1100, 0.08],
      [430, 1106, 0.13],
      [320, 1048, 0.27],
      [230, 978, 0.42],
      [140, 845, 0.56],
      [73, 798, 0.66],
      [130, 930, 0.76],
      [172, 1090, 0.87],
      [190, 1345, 1],
    ],
    toe: [75, 1350],
    deep: [-50, -190],
  },
  'right-side': {
    joints: [
      [650, 1045, 0],
      [660, 1165, 0.1],
      [705, 1125, 0.2],
      [790, 1062, 0.37],
      [870, 975, 0.54],
      [894, 908, 0.64],
      [896, 1080, 0.82],
      [887, 1241, 1],
    ],
    toe: [968, 1236],
    deep: [-50, -190],
  },
  'left-under': {
    joints: [
      [531, 1045, 0],
      [530, 1190, 0.12],
      [515, 1284, 0.2],
      [460, 1275, 0.3],
      [370, 1238, 0.45],
      [302, 1193, 0.6],
      [345, 1290, 0.76],
      [388, 1488, 1],
    ],
    toe: [298, 1470],
    deep: [50, 190],
  },
  'right-under': {
    joints: [
      [585, 1045, 0],
      [587, 1240, 0.14],
      [598, 1318, 0.2],
      [680, 1290, 0.38],
      [769, 1250, 0.58],
      [766, 1330, 0.74],
      [766, 1458, 1],
    ],
    toe: [842, 1438],
    deep: [50, 190],
  },
} as const satisfies Record<string, DrawnLeg>;

export type LegName = keyof typeof DRAWN_LEGS;
