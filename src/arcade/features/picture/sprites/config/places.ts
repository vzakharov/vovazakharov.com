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
  poly,
  twin,
  within,
} from '../model/parts';

const { main, shade, light, second, deep, dark, white } = SLOT;

const flame = ({ strides, swaying, share }: Growth): Part[] => {
  const lean = swaying * 0.16;
  const tall = 0.94 - (strides % 2) * 0.1;
  const licks = 0.5 + share('licks') * 0.2;
  return [
    oval(0, 0.42, 0.62, 0.5),
    area([
      -0.62,
      0.4,
      -0.5 - lean * 0.5,
      -licks * 0.6,
      -0.2,
      -0.04,
      lean,
      -tall,
      0.24,
      -0.1,
      0.52 - lean,
      -licks,
      0.62,
      0.4,
    ]),
    oval(0, 0.5, 0.4, 0.36, second),
    area([-0.36, 0.4, lean * 0.8, -0.36, 0.36, 0.4], second),
    oval(0, 0.62, 0.2, 0.22, white),
  ];
};

const drop = ({ strides }: Growth): Part[] => {
  const top = strides % 2 === 0 ? -0.94 : -0.84;
  return [
    oval(0, 0.3, 0.58, 0.58),
    area([0, top, 0.52, 0.06, -0.52, 0.06]),
    ...within(
      oval(0.24, 0.46, 0.24, 0.3, shade),
      oval(-0.24, 0.22, 0.12, 0.22, white),
    ),
  ];
};

const flower = ({ among, strides, share }: Growth): Part[] => {
  const petals = among('petals', [4, 5, 6, 8]);
  const wide = Math.min(0.32, 1.3 / petals + 0.06);
  const turn = -0.25 + (strides % 2 === 0 ? 0 : 0.02);
  return [
    limb([0, 0], [0, 0.9], 0.07, deep),
    area([0, 0.72, 0.44, 0.44, 0.3, 0.78], deep),
    ...about(0, -0.26, petals, () => 0.38 + share('far') * 0.06, turn).map(
      ([x, y]) => oval(x, y, wide),
    ),
    oval(0, -0.26, 0.24, 0.24, second),
    bead(-0.05, -0.32, 1, 1, white),
  ];
};

const tree = ({ among, share, swaying }: Growth): Part[] => {
  const lean = swaying * 0.04;
  return [
    box(0, 0.62, 0.13, 0.34, deep),
    ...among<readonly Part[]>('crown', [
      [
        oval(lean, -0.24, 0.66, 0.62),
        oval(-0.4, 0.06, 0.34, 0.3),
        oval(0.42, 0.06, 0.34, 0.3),
      ],
      [0.36, -0.04, -0.42].map((y, n) =>
        area([-0.76 + n * 0.16, y, lean, y - 0.54, 0.76 - n * 0.16, y]),
      ),
      about(lean, -0.4, 7, () => 0.72, 0.1).map((tip) =>
        limb([lean, -0.36], tip, 0.12),
      ),
    ]),
    mottle(
      0.24,
      0.3,
      share('seed') * 999,
      among('fruit', [second, light, shade]),
    ),
  ];
};

const fruit = ({ among, strides }: Growth): Part[] => {
  const nod = strides % 2 === 0 ? 0 : 0.04;
  const stem = limb([0, -0.5], [0.16, -0.9 + nod], 0.06, dark);
  const leaf = area([0.12, -0.78, 0.56, -0.94 + nod, 0.44, -0.6], second);
  const gleam = oval(-0.3, -0.06, 0.13, 0.16, white);
  return [
    ...among<readonly Part[]>('kind', [
      [
        stem,
        leaf,
        oval(-0.24, 0.16, 0.5, 0.6),
        oval(0.24, 0.16, 0.5, 0.6),
        gleam,
      ],
      [
        limb([-0.4, 0.3], [0.1, -0.84], 0.05, second),
        limb([0.42, 0.4], [0.1, -0.84], 0.05, second),
        leaf,
        oval(-0.42, 0.42, 0.4),
        oval(0.44, 0.5, 0.38),
        bead(-0.52, 0.3, 1, 1, white),
        bead(0.34, 0.38, 1, 1, white),
      ],
      [stem, leaf, oval(0, 0.34, 0.6, 0.54), oval(0, -0.14, 0.36, 0.42), gleam],
      [
        area([-0.72, -0.4, 0.72, -0.4, 0.4, 0.5, 0, 0.94, -0.4, 0.5]),
        area(
          [-0.76, -0.4, -0.3, -0.76, 0, -0.5, 0.3, -0.76, 0.76, -0.4, 0, -0.2],
          second,
        ),
        ...within(
          ...[-0.3, 0.1, 0.36, -0.06].map((x, n) =>
            bead(x, -0.04 + n * 0.2, 1, 1, light),
          ),
        ),
      ],
    ]),
  ];
};

const grass = ({ swaying, share }: Growth): Part[] =>
  [-0.7, -0.42, -0.1, 0.2, 0.48, 0.74].map((x, n) =>
    area(
      [
        x - 0.16,
        0.94,
        x + (n % 2 === 0 ? 0.24 : -0.2) + swaying * 0.1,
        -0.2 - share(`blade/${String(n)}`) * 0.7,
        x + 0.16,
        0.94,
      ],
      n % 2 === 0 ? main : shade,
    ),
  );

const water = ({ strides }: Growth): Part[] => {
  const roll = (strides / 4) * 0.66;
  return [
    box(0, 0, 1.1, 1.1, shade),
    ...[-0.62, 0, 0.62].flatMap((y, n) =>
      [-1.3, -0.64, 0.02, 0.68].map((x) => {
        const at = x + roll + (n % 2) * 0.33;
        return area(
          [at, y + 0.12, at + 0.2, y - 0.14, at + 0.44, y + 0.12],
          n === 0 ? light : main,
        );
      }),
    ),
  ];
};

const sand = ({ share }: Growth): Part[] => [
  area([-0.98, 0.9, -0.4, 0.1, 0.1, -0.3, 0.5, 0.2, 0.98, 0.9]),
  mottle(0.16, 0.3, share('seed') * 999, light),
  mottle(0.16, 0.2, share('seed') * 999 + 7, shade),
];

const web = ({ among }: Growth): Part[] => {
  const spokes = among('spokes', [6, 8]);
  const ring = (far: number): Part[] =>
    about(0, 0, spokes, () => far).map((from, n, all) =>
      limb(from, all[(n + 1) % spokes] ?? from, 0.03),
    );
  return [
    ...about(0, 0, spokes, () => 0.96).map((tip) =>
      limb([0, 0], tip, 0.03, shade),
    ),
    ...ring(0.38),
    ...ring(0.74),
  ];
};

const cloud = ({ swaying, share }: Growth): Part[] => [
  oval(-0.46, 0.2, 0.42, 0.32 + share('left') * 0.1),
  oval(0.46, 0.22, 0.44, 0.32 + share('right') * 0.1),
  oval(swaying * 0.05, -0.12, 0.5, 0.46),
  box(0, 0.34, 0.56, 0.2),
  ...within(box(0, 0.54, 1, 0.12, shade), oval(-0.14, -0.3, 0.22, 0.14, light)),
];

const stone = ({ share }: Growth): Part[] => [
  poly(about(0, 0, 11, (n) => 0.72 + share(`edge/${String(n)}`) * 0.26)),
  ...within(
    oval(-0.24, -0.3, 0.34, 0.26, light),
    oval(0.3 - share('pit') * 0.5, 0.34, 0.22, 0.2, shade),
    oval(0.36, -0.12 - share('pit') * 0.3, 0.16, 0.14, shade),
  ),
];

const door = ({ among, happens, strides, isChanged }: Growth): Part[] => {
  const arched = happens('arch', 0.6);
  const frame = (reach: number, ink: Part['ink']): Part[] => [
    ...(arched ? [oval(0, -0.3, 0.66 * reach, 0.62 * reach, ink)] : []),
    box(
      0,
      arched ? 0.34 : 0.04,
      0.66 * reach,
      (arched ? 0.62 : 0.92) - (1 - reach) * 0.1,
      ink,
    ),
  ];
  return [
    ...frame(1, main),
    ...frame(0.72, isChanged ? white : deep),
    ...(isChanged
      ? []
      : among<readonly Part[]>('leaf', [
          within(box(0, 0.1, 0.04, 1, dark)),
          within(
            box(0, 0, 0.46, 0.05, second),
            box(0, 0.5, 0.46, 0.05, second),
          ),
          [box(0, 0.24, 0.3, 0.3, shade)],
        ])),
    bead(0.28, 0.24, 1, 1.4, strides % 2 === 0 ? white : light),
  ];
};

const house = ({ among, strides }: Growth): Part[] => [
  box(0.42, -0.62, 0.11, 0.24, shade),
  box(0, 0.36, 0.7, 0.54),
  poly(
    [
      [-0.94, -0.12],
      [among('peak', [0, -0.3]), -0.9],
      [0.94, -0.12],
    ],
    second,
  ),
  box(0.2, 0.56, 0.19, 0.34, dark),
  box(-0.32, 0.36, 0.17, 0.17, strides === 3 ? shade : white),
];

const tower = ({ among, strides }: Growth): Part[] => {
  const foot = among('foot', [0.42, 0.58]);
  return [
    area([-0.4, -0.5, 0.4, -0.5, foot, 0.94, -foot, 0.94]),
    ...among<readonly Part[]>('top', [
      [
        box(0, -0.56, 0.58, 0.16),
        ...[-0.44, 0, 0.44].map((x) => box(x, -0.8, 0.14, 0.14)),
      ],
      [area([-0.6, -0.42, 0, -0.96, 0.6, -0.42], second)],
      [
        box(0, -0.62, 0.34, 0.22, strides % 2 === 0 ? white : second),
        box(0, -0.88, 0.44, 0.08, second),
      ],
    ]),
    ...within(box(0.3, 0.4, 0.2, 0.9, shade)),
    box(0, -0.06, 0.11, 0.17, dark),
    box(0, 0.76, 0.17, 0.2, dark),
  ];
};

const pipe = ({ happens, strides }: Growth): Part[] => {
  const upright: Part[] = [
    box(0, 0.24, 0.5, 0.7),
    box(-0.26, 0.24, 0.1, 0.7, light),
    box(0.34, 0.24, 0.14, 0.7, shade),
    box(0, -0.62, 0.74, 0.28),
    box(-0.44, -0.62, 0.12, 0.28, light),
    box(0.56, -0.62, 0.16, 0.28, shade),
    oval(0, -0.86, 0.6, 0.1, dark),
  ];
  return happens('drips', 0.4)
    ? [...upright, bead(-0.1, -0.2 + strides * 0.3, 1, 2, second)]
    : upright;
};

const crate = ({ among }: Growth): Part[] => [
  box(0, 0, 0.92, 0.92),
  box(0, 0, 0.68, 0.68, shade),
  ...among<readonly Part[]>('planks', [
    [limb([-0.66, -0.66], [0.66, 0.66], 0.13)],
    [
      limb([-0.66, -0.66], [0.66, 0.66], 0.11),
      limb([0.66, -0.66], [-0.66, 0.66], 0.11),
    ],
    [box(-0.24, 0, 0.05, 0.68, deep), box(0.24, 0, 0.05, 0.68, deep)],
    [oval(0, 0, 0.36, 0.36, second), oval(0, 0, 0.17, 0.17, shade)],
  ]),
  ...twin(bead(0.8, -0.8, 1, 1, light), bead(0.8, 0.8, 1, 1, light)),
];

const brick = (): Part[] => {
  const row = (y: number, ...across: readonly number[]): Part[] =>
    across.flatMap((x) => [
      box(x, y, 0.44, 0.26),
      box(x, y - 0.2, 0.44, 0.06, light),
    ]);
  return [
    box(0, 0, 1, 1, deep),
    ...row(-0.66, -0.5, 0.52),
    ...row(0, -1, 0, 1),
    ...row(0.66, -0.5, 0.52),
  ];
};

export const PLACE_PLANS = {
  flame: { facing: 'front', grow: flame },
  drop: { facing: 'front', grow: drop },
  flower: { facing: 'front', grow: flower },
  tree: { facing: 'front', grow: tree },
  fruit: { facing: 'front', grow: fruit },
  grass: { facing: 'front', grow: grass },
  water: { facing: 'front', grow: water },
  sand: { facing: 'front', grow: sand },
  web: { facing: 'front', grow: web },
  cloud: { facing: 'front', grow: cloud },
  stone: { facing: 'front', grow: stone },
  door: { facing: 'front', grow: door },
  house: { facing: 'front', grow: house },
  tower: { facing: 'front', grow: tower },
  pipe: { facing: 'front', grow: pipe },
  crate: { facing: 'front', grow: crate },
  brick: { facing: 'front', grow: brick },
} satisfies Record<string, Plan>;
