import { SLOT } from '../../colour';
import type { Growth, Plan } from '../model/growth';
import {
  about,
  area,
  bead,
  box,
  limb,
  mottle,
  oval,
  type Part,
  type Point,
  poly,
  within,
} from '../model/parts';

const { shade, light, second, deep, dark, white } = SLOT;

/** `parts` and the same below, for what is drawn pointing right. */
const keeled = (...parts: ReadonlyArray<(side: number) => Part>): Part[] =>
  parts.flatMap((part) => [part(-1), part(1)]);

/** Drawn pointing right, and turned from there. */
const craft = ({ among, share, happens, step }: Growth): Part[] => {
  const sweep = -0.86 + share('sweep') * 0.5;
  const span = 0.62 + share('span') * 0.28;
  const flame = -0.6 - ([0.1, 0.24, 0.16, 0.32][step] ?? 0);
  const hull = among('hull', [
    [area([0.94, 0, -0.5, -0.24, -0.6, 0, -0.5, 0.24])],
    [area([0.94, 0, 0.1, -0.2, -0.6, -0.2, -0.6, 0.2, 0.1, 0.2])],
    [oval(0, 0, 0.72, 0.26), area([0.94, 0, 0.3, -0.18, 0.3, 0.18])],
  ]);
  return [
    area([-0.5, -0.12, flame, 0, -0.5, 0.12], second),
    ...keeled(
      (side) =>
        area(
          [
            0.3 + share('root') * 0.2,
            side * 0.1,
            sweep + 0.2,
            side * span,
            sweep,
            side * span,
            -0.44,
            side * 0.1,
          ],
          shade,
        ),
      (side) =>
        happens('guns', 0.5)
          ? limb([sweep, side * span], [sweep + 0.6, side * span], 0.06, second)
          : box(-0.5, side * 0.34, 0.14, 0.08, deep),
    ),
    ...hull,
    oval(0.22, 0, 0.2, 0.11, light),
    bead(0.28, 0, 1, 1, white),
  ];
};

const wheel = ({ among, step }: Growth): Part[] => {
  const spokes = among('spokes', [3, 4, 5, 6]);
  const turn = step / 4 / spokes;
  const teeth = among('teeth', [true, false]);
  return [
    ...(teeth
      ? about(0, 0, spokes * 2, () => 0.84, turn).map(([x, y]) =>
          oval(x, y, 0.13),
        )
      : []),
    oval(0, 0, teeth ? 0.78 : 0.9),
    oval(0, 0, 0.6, 0.6, dark),
    ...about(0, 0, spokes, () => 0.62, turn).map((tip) =>
      limb([0, 0], tip, 0.08, second),
    ),
    oval(0, 0, 0.24, 0.24, light),
  ];
};

const ball = ({ among, step }: Growth): Part[] => [
  oval(0, 0, 0.84),
  ...within(
    ...among('band', [
      [box(0, 0, 1, 0.16, second)],
      [oval(-0.9 + step * 0.45, 0, 0.3, 1, second)],
      about(0, 0, 3, () => 0.62, step / 12).map(([x, y]) =>
        oval(x, y, 0.24, 0.24, second),
      ),
      [],
    ]),
    oval(-0.32, -0.36, 0.2, 0.16, white),
  ),
];

const gem = ({ among, step }: Growth): Part[] => {
  const cut = among('cut', [
    [-0.52, -0.7, 0.52, -0.7, 0.92, -0.18, 0, 0.92, -0.92, -0.18],
    [0, -0.94, 0.68, 0, 0, 0.94, -0.68, 0],
    [
      -0.4, -0.88, 0.4, -0.88, 0.74, -0.46, 0.74, 0.46, 0.4, 0.88, -0.4, 0.88,
      -0.74, 0.46, -0.74, -0.46,
    ],
  ]);
  const x = [-0.3, 0.3, 0.2, -0.24][step] ?? 0;
  const y = [-0.4, -0.36, 0.3, 0.14][step] ?? 0;
  return [
    area(cut),
    ...within(
      area([-1, -1, 0, -0.2, -0.1, 1, -1, 1], light),
      area([1, -0.18, 0, -0.18, 0, 1, 1, 1], shade),
      box(0, -0.18, 1, 0.05, second),
      limb([x - 0.2, y], [x + 0.2, y], 0.04, white),
      limb([x, y - 0.2], [x, y + 0.2], 0.04, white),
    ),
  ];
};

const star = (growth: Growth): Part[] => {
  const { among, share, step, happens } = growth;
  const points = among('points', [4, 5, 5, 6, 8]);
  const waist = 0.36 + share('waist') * 0.14;
  const swell = step % 2 === 0 ? 0.96 : 0.84;
  const rays = about(
    0,
    0,
    points * 2,
    (n) => (n % 2 === 0 ? swell : waist),
    -0.25,
  );
  return [
    poly(rays),
    oval(0, 0, waist * 0.8, waist * 0.8, light),
    ...(happens('face', 0.35)
      ? [bead(-0.17, -0.02, 1, 1.4), bead(0.17, -0.02, 1, 1.4)]
      : [oval(0, 0, waist * 0.36, waist * 0.36, second)]),
  ];
};

const key = ({ among, step }: Growth): Part[] => {
  const tilt = step % 2 === 0 ? 0 : 0.05;
  const teeth = among('teeth', [[0.3, 0.62], [0.44, 0.7], [0.34]]);
  return [
    limb([-0.1, tilt], [0.86, tilt], 0.11),
    ...teeth.map((x) => box(x + 0.1, 0.24 + tilt, 0.09, 0.24)),
    among('bow', [
      oval(-0.46, tilt, 0.44, 0.44),
      poly(about(-0.46, tilt, 4, () => 0.52, 0)),
      box(-0.46, tilt, 0.38, 0.4),
    ]),
    oval(-0.46, tilt, 0.18, 0.18, 0),
    ...within(limb([-0.1, tilt - 0.06], [0.8, tilt - 0.06], 0.03, light)),
  ];
};

const lamp = ({ among, lit, step }: Growth): Part[] => {
  const glow = lit ? white : second;
  const rays = lit
    ? about(0, -0.12, 8, () => 0.94, step % 2 === 0 ? 0 : 1 / 16).map(
        ([x, y]) => limb([x * 0.86, y * 0.86], [x, y], 0.05, light),
      )
    : [];
  const kind = among('kind', ['lantern', 'bulb', 'candle'] as const);
  if (kind === 'lantern') {
    return [
      ...rays,
      limb([-0.2, -0.7], [0.2, -0.7], 0.06),
      box(0, -0.5, 0.34, 0.1),
      box(0, 0.1, 0.42, 0.5),
      box(0, 0.1, 0.28, 0.4, glow),
      box(0, 0.1, 0.05, 0.4),
      box(0, 0.7, 0.54, 0.12),
    ];
  }
  if (kind === 'bulb') {
    return [
      ...rays,
      box(0, 0.6, 0.24, 0.26, shade),
      oval(0, -0.12, 0.56, 0.56),
      oval(0, -0.12, 0.36, 0.36, glow),
      ...within(box(0, 0.6, 1, 0.05, light)),
    ];
  }
  return [
    ...rays,
    box(0, 0.4, 0.26, 0.5),
    box(0, 0.86, 0.6, 0.1, shade),
    limb([0, -0.1], [0, -0.24], 0.04, dark),
    ...(lit
      ? [oval(0, -0.46, 0.2, 0.32, light), oval(0, -0.4, 0.1, 0.16, white)]
      : []),
    ...within(box(-0.14, 0.4, 0.06, 0.5, light)),
  ];
};

const bell = ({ among, sway }: Growth): Part[] => {
  const flare = among('flare', [0.76, 0.88]);
  return [
    oval(sway * 0.3, 0.74, 0.17, 0.17, second),
    oval(0, -0.82, 0.13, 0.13, shade),
    oval(0, -0.3, 0.46, 0.46),
    area([
      -0.46,
      -0.3,
      0.46,
      -0.3,
      0.56,
      0.3,
      flare,
      0.6,
      -flare,
      0.6,
      -0.56,
      0.3,
    ]),
    ...within(
      box(0, 0.3, 1, 0.07, second),
      limb([-0.26, -0.36], [-0.32, 0.12], 0.07, light),
    ),
  ];
};

const heart = ({ sway }: Growth): Part[] => {
  const beat = sway > 0 ? 1.08 : 1;
  const lobe = 0.44 * beat;
  return [
    oval(-0.4 * beat, -0.28, lobe, lobe),
    oval(0.4 * beat, -0.28, lobe, lobe),
    area([-0.8 * beat, -0.1, 0, -0.4, 0.8 * beat, -0.1, 0, 0.88 * beat]),
    ...within(
      oval(-0.44, -0.38, 0.16, 0.14, white),
      oval(0.56, 0.06, 0.2, 0.4, shade),
    ),
  ];
};

const book = ({ happens, step }: Growth): Part[] =>
  happens('open', 0.5)
    ? [
        area([0, -0.5, -0.92, -0.7, -0.92, 0.6, 0, 0.8]),
        area([0, -0.5, 0.92, -0.7, 0.92, 0.6, 0, 0.8], shade),
        area([-0.06, -0.44, -0.76, -0.58, -0.76, 0.42, -0.06, 0.6], white),
        area([0.06, -0.44, 0.76, -0.58, 0.76, 0.42, 0.06, 0.6], white),
        ...[-0.2, 0.06, 0.32].map((y) =>
          limb(
            [-0.62, y - 0.06],
            [-0.2, y + 0.02],
            0.04,
            step === 1 ? second : deep,
          ),
        ),
        ...[-0.2, 0.06, 0.32].map((y) =>
          limb([0.2, y + 0.02], [0.62, y - 0.06], 0.04, deep),
        ),
      ]
    : [
        box(0.06, 0.06, 0.62, 0.84, white),
        box(-0.04, -0.02, 0.62, 0.84),
        box(-0.54, -0.02, 0.12, 0.84, shade),
        poly(
          about(0.08, -0.12, 4, () => 0.32, 0),
          second,
        ),
        box(0.08, 0.5, 0.3, 0.06, light),
      ];

const cup = ({ happens, among }: Growth): Part[] => {
  const lip = among('lip', [0.5, 0.62]);
  return [
    ...(happens('ears', 0.6)
      ? [
          oval(-lip, -0.3, 0.3, 0.32),
          oval(lip, -0.3, 0.3, 0.32),
          oval(-lip, -0.3, 0.15, 0.17, 0),
          oval(lip, -0.3, 0.15, 0.17, 0),
        ]
      : []),
    area([-lip, -0.76, lip, -0.76, 0.34, 0.12, 0, 0.3, -0.34, 0.12]),
    box(0, 0.44, 0.1, 0.26, shade),
    box(0, 0.8, 0.44, 0.12),
    box(0, -0.7, lip, 0.1, second),
    ...within(limb([-0.28, -0.5], [-0.2, 0], 0.06, light)),
  ];
};

const egg = ({ among, share, step }: Growth): Part[] => {
  const x = step === 1 ? 0.06 : step === 3 ? -0.06 : 0;
  return [
    oval(x, 0.2, 0.64, 0.66),
    oval(x, -0.16, 0.5, 0.72),
    ...among('shell', [
      [mottle(0.3, 0.35, share('seed') * 999, second)],
      within(
        ...[-0.6, -0.2, 0.2].map((from) =>
          area(
            [from, 0.3, from + 0.2, 0, from + 0.4, 0.3, from + 0.2, 0.2],
            second,
          ),
        ),
      ),
      within(box(0, 0.1, 1, 0.12, second)),
    ]),
    ...within(oval(x - 0.24, -0.34, 0.11, 0.2, white)),
  ];
};

const crown = ({ among, step }: Growth): Part[] => {
  const spikes = among('spikes', [3, 4, 5]);
  const teeth = Array.from({ length: spikes * 2 - 1 }, (_, n): Point => {
    const x = 0.88 - (1.76 * n) / (spikes * 2 - 2);
    return [x, n % 2 === 0 ? -0.6 : 0];
  });
  return [
    poly([[-0.72, 0.66], [0.72, 0.66], ...teeth]),
    ...teeth
      .filter((_, n) => n % 2 === 0)
      .map(([x, y]) => oval(x, y, 0.11, 0.11, light)),
    ...within(box(0, 0.6, 1, 0.13, second)),
    ...[-0.4, 0, 0.4].map((x, n) =>
      bead(x, 0.26, 1.4, 1.4, step === n ? white : deep),
    ),
  ];
};

const letter = ({ step }: Growth): Part[] => [
  box(0, 0.06, 0.92, 0.62),
  limb([-0.88, 0.62], [-0.2, 0.06], 0.04, shade),
  limb([0.88, 0.62], [0.2, 0.06], 0.04, shade),
  area([-0.92, -0.56, 0.92, -0.56, 0, 0.24], light),
  limb([-0.92, -0.54], [0, 0.24], 0.04, dark),
  limb([0.92, -0.54], [0, 0.24], 0.04, dark),
  oval(0, 0.2, 0.17, 0.17, step % 2 === 0 ? second : deep),
];

/** A sign of no known tongue. */
const mark = ({ among, step }: Growth): Part[] => {
  const pulse = step % 2 === 0 ? second : light;
  return [
    ...among<readonly Part[]>('sign', [
      [
        oval(0, 0, 0.88),
        oval(0, 0, 0.62, 0.62, 0),
        oval(0, 0, 0.34, 0.34, pulse),
      ],
      [
        poly(about(0, 0, 4, () => 0.92)),
        poly(
          about(0, 0, 4, () => 0.58),
          0,
        ),
        poly(
          about(0, 0, 4, () => 0.34),
          pulse,
        ),
      ],
      [
        limb([-0.66, -0.66], [0.66, 0.66], 0.2),
        limb([0.66, -0.66], [-0.66, 0.66], 0.2),
        oval(0, 0, 0.22, 0.22, pulse),
      ],
      [
        box(0, 0, 0.24, 0.88),
        box(0, 0, 0.88, 0.24),
        oval(0, 0, 0.22, 0.22, pulse),
      ],
      [
        poly(about(0, 0.1, 3, () => 0.96, -0.25)),
        poly(
          about(0, 0.14, 3, () => 0.44, -0.25),
          pulse,
        ),
      ],
      [
        area([
          0.2, -0.92, -0.6, 0.16, -0.06, 0.16, -0.24, 0.92, 0.6, -0.2, 0.06,
          -0.2,
        ]),
        limb([0, 0], [0.1, -0.5], 0.05, pulse),
      ],
      [
        box(0, 0, 0.84, 0.84),
        box(0, 0, 0.6, 0.6, 0),
        limb([-0.3, 0.3], [0.3, -0.3], 0.14, pulse),
      ],
    ]),
  ];
};

const tooth = (x: number, y: number): Part => oval(x, y, 0.25, 0.22);

const bone = ({ step }: Growth): Part[] => {
  const turn = [0, 0.03, 0, -0.03][step] ?? 0;
  return [
    limb([-0.5, 0.42 + turn], [0.5, -0.42 - turn], 0.14),
    tooth(-0.7, 0.34),
    tooth(-0.42, 0.68),
    tooth(0.7, -0.34),
    tooth(0.42, -0.68),
    ...within(limb([-0.4, 0.26], [0.44, -0.44], 0.05, light)),
  ];
};

export const THINGS = {
  craft: { facing: 'round', grow: craft },
  wheel: { facing: 'front', grow: wheel },
  ball: { facing: 'front', grow: ball },
  gem: { facing: 'front', grow: gem },
  star: { facing: 'front', grow: star },
  key: { facing: 'front', grow: key },
  lamp: { facing: 'front', grow: lamp },
  bell: { facing: 'front', grow: bell },
  heart: { facing: 'front', grow: heart },
  book: { facing: 'front', grow: book },
  cup: { facing: 'front', grow: cup },
  egg: { facing: 'front', grow: egg },
  crown: { facing: 'front', grow: crown },
  letter: { facing: 'front', grow: letter },
  mark: { facing: 'front', grow: mark },
  bone: { facing: 'front', grow: bone },
} satisfies Record<string, Plan>;
