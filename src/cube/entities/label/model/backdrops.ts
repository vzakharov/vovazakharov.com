import type { Spot } from '@/cube/shared/lib/label';

import { type Dice, whole } from './dice';
import {
  band,
  counted,
  disc,
  type Half,
  HALF_TURN,
  polar,
  rect,
  type Shape,
} from './shapes';

/** Far enough to be past a label's edge from anywhere on it. */
const PAST = 4;

const beams = (from: Spot, count: number): Shape =>
  counted(count, (i) => [
    [
      from,
      polar(PAST, (2 * i * HALF_TURN) / count, from),
      polar(PAST, ((2 * i + 1) * HALF_TURN) / count, from),
    ],
  ]);

/**
 * What is printed large across a field `half` its size each way, under all
 * else; what reaches past the field is cut off there.
 */
export type Backdrop = (dice: Dice, half: Half) => Shape;

const nothing: Backdrop = () => [];

const burst: Backdrop = (dice) => beams([0, 0], whole(dice('beams'), 8, 20));

const dawn: Backdrop = (dice, { up }) => [
  ...beams([0, -up], 2 * whole(dice('beams'), 7, 13)),
  ...disc([0, -up], 0.5 * up),
];

const stripes: Backdrop = (dice, { along }) => {
  const count = whole(dice('count'), 4, 8);
  const [wide, lean] = [along / count, dice('lean') < 0.5 ? 0 : 0.7];
  return counted(2 * count, (i) => {
    const x = -2 * along + 2 * i * wide;
    return [
      [
        [x - lean, -1],
        [x + wide - lean, -1],
        [x + wide + lean, 1],
        [x + lean, 1],
      ],
    ];
  });
};

const bars: Backdrop = (dice, { along, up }) => {
  const count = whole(dice('count'), 2, 5);
  const high = (2 * up) / (2 * count + 1);
  return counted(count, (i) => {
    const y = -up + (2 * i + 1) * high;
    return rect([-along, y], [along, y + high]);
  });
};

const chequers: Backdrop = (dice, { along, up }) => {
  const rows = 2 * whole(dice('count'), 2, 3);
  const side = (2 * up) / rows;
  const columns = Math.ceil((2 * along) / side);
  return counted(rows * columns, (i) => {
    const [row, column] = [Math.floor(i / columns), i % columns];
    if ((row + column) % 2 === 1) return [];
    const [x, y] = [(column - columns / 2) * side, -up + row * side];
    return rect([x, y], [x + side, y + side]);
  });
};

const halo: Backdrop = (dice, { up }) =>
  disc([0, 0], up * (0.84 + 0.12 * dice('wide')));

const rings: Backdrop = (dice, { along }) => {
  const count = whole(dice('count'), 3, 5);
  const wide = along / count / 2;
  return [
    ...disc([0, 0], wide),
    ...counted(count, (i) => band([0, 0], (2 * i + 2.5) * wide, wide)),
  ];
};

const halves: Backdrop = (dice, { along, up }) =>
  dice('way') < 0.5
    ? rect([-along, -up], [along, 0])
    : [
        [
          [-along, -up],
          [along, -up],
          [along, up],
        ],
      ];

const lozenge: Backdrop = (_, { along, up }) => [
  [
    [0, -up],
    [along, 0],
    [0, up],
    [-along, 0],
  ],
];

const dots: Backdrop = (dice, { along, up }) => {
  const rows = whole(dice('count'), 4, 6);
  const apart = (2 * up) / rows;
  const columns = Math.ceil((2 * along) / apart);
  return counted(rows * columns, (i) => {
    const [row, column] = [Math.floor(i / columns), i % columns];
    const x = (column - (columns - 1) / 2 + (row % 2) / 2 - 0.25) * apart;
    return disc([x, -up + (row + 0.5) * apart], 0.26 * apart);
  });
};

const waves: Backdrop = (dice, { along, up }) => {
  const [r, rows] = [0.24, whole(dice('rows'), 2, 5)];
  const columns = Math.ceil(along / r) + 1;
  return counted(rows * columns, (i) => {
    const [row, column] = [Math.floor(i / columns), i % columns];
    const x = (2 * column - columns + 1 + (row % 2)) * r;
    return band([x, -up + row * 0.27], r, 0.09, 0, HALF_TURN);
  });
};

/** Every backdrop there is, the plain field once among them. */
export const BACKDROPS: readonly Backdrop[] = [
  nothing,
  burst,
  dawn,
  stripes,
  bars,
  chequers,
  halo,
  rings,
  halves,
  lozenge,
  dots,
  waves,
];
