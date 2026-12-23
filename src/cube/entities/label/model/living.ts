import { type Dice, whole } from './dice';
import type { Emblem } from './emblem';
import {
  band,
  counted,
  disc,
  HALF_TURN,
  lens,
  polar,
  rect,
  set,
  type Shape,
  stroke,
} from './shapes';

export function fish(dice: Dice): Emblem {
  const fat = 0.42 + 0.16 * dice('fat');
  return {
    figure: [
      ...lens([-0.95, 0], [0.6, 0], fat),
      [
        [0.4, 0],
        [0.8, 0],
        [0.98, 0.46],
      ],
      [
        [0.4, 0],
        [0.98, -0.46],
        [0.8, 0],
      ],
    ],
    accent: [
      [
        [-0.4, fat * 0.86],
        [0.16, fat * 0.72],
        [0.22, fat + 0.28],
      ],
      [
        [-0.2, -fat * 0.9],
        [0.1, -fat - 0.24],
        [0.14, -fat * 0.72],
      ],
    ],
    detail: [
      ...disc([-0.64, 0.1], 0.07),
      ...counted(whole(dice('scales'), 2, 4), (i) =>
        band([-0.8 + i * 0.2, 0], 0.4, 0.045, -0.5, 0.5),
      ),
    ],
  };
}

export function bird(dice: Dice): Emblem {
  const lift = 0.5 + 0.45 * dice('lift');
  return {
    figure: [
      ...lens([-0.72, 0.14], [0.5, -0.16], 0.27),
      ...disc([-0.58, 0.24], 0.2),
      [
        [0.24, -0.14],
        [0.98, -0.36],
        [0.92, 0],
      ],
      [
        [-0.34, 0.1],
        [0.3, 0],
        [0.44, lift],
      ],
    ],
    accent: [
      [
        [-0.2, -0.02],
        [0.24, -0.1],
        [0.66, lift * 0.6],
      ],
      [
        [-0.74, 0.32],
        [-1, 0.2],
        [-0.74, 0.16],
      ],
    ],
    detail: [
      ...disc([-0.62, 0.28], 0.045),
      ...stroke([0.5, -0.14], [0.86, -0.18], 0.04),
      ...stroke([0.5, -0.2], [0.86, -0.27], 0.04),
    ],
  };
}

const BOTH_SIDES = [1, -1] as const;

export function cat(dice: Dice): Emblem {
  const wide = 0.09 + 0.05 * dice('eyes');
  return {
    figure: [
      ...disc([0, -0.08], 0.7),
      ...BOTH_SIDES.flatMap(
        (side): Shape => [
          [
            [side * 0.18, 0.5],
            [side * 0.66, 0.2],
            [side * 0.64, 0.98],
          ],
        ],
      ),
    ],
    accent: BOTH_SIDES.flatMap(
      (side): Shape => [
        ...lens([side * 0.1, 0], [side * 0.5, 0.12], wide),
        [
          [side * 0.36, 0.55],
          [side * 0.58, 0.42],
          [side * 0.57, 0.8],
        ],
      ],
    ),
    detail: [
      ...BOTH_SIDES.flatMap((side) => [
        ...lens([side * 0.3, -0.05], [side * 0.3, 0.17], 0.035),
        ...counted(3, (i) =>
          stroke(
            [side * 0.2, -0.3 - i * 0.05],
            [side * 0.62, -0.18 - i * 0.14],
            0.03,
          ),
        ),
        ...stroke([0, -0.34], [side * 0.14, -0.5], 0.04),
      ]),
      [
        [-0.09, -0.2],
        [0, -0.34],
        [0.09, -0.2],
      ],
    ],
  };
}

export function hand(dice: Dice): Emblem {
  const finger = (x: number, top: number): Shape => [
    ...rect([x - 0.095, -0.1], [x + 0.095, top]),
    ...disc([x, top], 0.095),
  ];
  const palm: Partial<Emblem> =
    dice('palm') < 0.6
      ? {
          accent: lens([-0.32, -0.28], [0.32, -0.28], 0.17),
          detail: disc([0, -0.28], 0.1),
        }
      : {
          detail: [
            ...band([-0.42, -0.3], 0.46, 0.045, -0.5, 0.62),
            ...stroke([-0.3, -0.12], [0.24, -0.06], 0.045),
          ],
        };
  return {
    figure: [
      ...rect([-0.42, -0.64], [0.42, 0]),
      ...finger(-0.325, 0.56),
      ...finger(-0.108, 0.8),
      ...finger(0.108, 0.74),
      ...finger(0.325, 0.46),
      ...stroke([0.28, -0.5], [0.72, 0.02], 0.2),
      ...disc([0.72, 0.02], 0.1),
    ],
    accent: [...rect([-0.52, -0.96], [0.52, -0.68]), ...(palm.accent ?? [])],
    detail: palm.detail ?? [],
  };
}

export function eye(dice: Dice): Emblem {
  const lashes = whole(dice('lashes'), 5, 9);
  return {
    figure: [
      ...lens([-0.98, -0.1], [0.98, -0.1], 0.5),
      ...counted(lashes, (i) => {
        const way = HALF_TURN * (0.2 + (0.6 * i) / (lashes - 1));
        const [cos, sin] = [Math.cos(way), Math.sin(way)];
        return stroke(
          [cos * 0.72, 0.02 + sin * 0.5],
          [cos * 1.02, 0.04 + sin * 0.86],
          0.06,
        );
      }),
    ],
    accent: disc([0, -0.1], 0.38),
    detail: [...disc([0, -0.1], 0.18), ...band([0, -0.1], 0.4, 0.045)],
  };
}

export function tree(dice: Dice): Emblem {
  const tiers = whole(dice('tiers'), 2, 4);
  const footOf = (i: number) => -0.55 + (i * 1.05) / tiers;
  return {
    figure: [
      ...rect([-0.09, -0.95], [0.09, -0.5]),
      ...counted(tiers, (i) => {
        const half = 0.74 * (1 - i / (tiers + 1));
        return [
          [
            [-half, footOf(i)],
            [half, footOf(i)],
            [0, footOf(i) + 1.05 / tiers + 0.4],
          ],
        ];
      }),
    ],
    accent: counted(tiers, (i) => [
      ...disc([0.2 - i * 0.05, footOf(i) + 0.14], 0.075),
      ...disc([-0.26 + i * 0.05, footOf(i) + 0.12], 0.075),
    ]),
    detail: counted(tiers, (i) =>
      stroke([-0.1, footOf(i) + 0.24], [0.08, footOf(i) + 0.3], 0.04),
    ),
  };
}

export function flower(dice: Dice): Emblem {
  const petals = whole(dice('petals'), 5, 9);
  const round = (petal: Shape): Shape =>
    counted(petals, (i) =>
      set(petal, { turn: HALF_TURN * (0.5 + (2 * i) / petals) }),
    );
  return {
    figure: round(lens([0.14, 0], [0.98, 0], 1.45 / petals)),
    accent: disc([0, 0], 0.27),
    detail: [
      ...round(stroke([0.36, 0], [0.7, 0], 0.045)),
      ...counted(6, (i) => disc(polar(0.15, (HALF_TURN * i) / 3), 0.035)),
    ],
  };
}
