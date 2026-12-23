import { type Dice, whole } from './dice';
import type { Emblem } from './emblem';
import {
  band,
  counted,
  disc,
  HALF_TURN,
  lens,
  ngon,
  polar,
  rect,
  set,
  type Shape,
  stroke,
} from './shapes';
import { star } from './sky';

export function ship(dice: Dice): Emblem {
  const masts = whole(dice('masts'), 1, 3);
  const mastAt = (i: number) => (masts === 1 ? 0 : -0.5 + i / (masts - 1));
  const wide = masts === 1 ? 0.62 : masts === 2 ? 0.4 : 0.23;
  const topOf = (i: number) => (masts === 3 && i !== 1 ? 0.6 : 0.8);
  const halfAt = (up: number) => wide * (0.92 - 0.45 * Math.max(up, 0));
  /** A sail of mast `i`, square, from `low` to `high` up it, narrower the higher. */
  const sail = (i: number, low: number, high: number): Shape => [
    [
      [mastAt(i) - halfAt(low), low],
      [mastAt(i) + halfAt(low), low],
      [mastAt(i) + halfAt(high), high],
      [mastAt(i) - halfAt(high), high],
    ],
  ];
  return {
    figure: [
      [
        [-0.72, -0.72],
        [0.62, -0.72],
        [0.94, -0.3],
        [-0.94, -0.3],
      ],
      ...counted(masts, (i) => [
        ...stroke([mastAt(i), -0.3], [mastAt(i), topOf(i) + 0.14], 0.05),
        ...sail(i, -0.2, 0.2),
        ...sail(i, 0.27, topOf(i)),
      ]),
    ],
    accent: [
      ...counted(masts, (i) => [
        [
          [mastAt(i), topOf(i) + 0.02],
          [mastAt(i) + 0.3, topOf(i) + 0.1],
          [mastAt(i), topOf(i) + 0.18],
        ],
      ]),
      ...rect([-0.86, -0.48], [0.8, -0.4]),
    ],
    detail: counted(5, (i) => disc([-0.56 + i * 0.27, -0.58], 0.045)),
  };
}

export function tower(dice: Dice): Emblem {
  const stripes = whole(dice('stripes'), 2, 4);
  /** The part of the shaft from `low` to `high` of the way up it. */
  const shaft = (low: number, high: number): Shape => {
    const [half, up] = [
      (t: number) => 0.38 - 0.16 * t,
      (t: number) => -0.95 + 1.25 * t,
    ];
    return [
      [
        [-half(low), up(low)],
        [half(low), up(low)],
        [half(high), up(high)],
        [-half(high), up(high)],
      ],
    ];
  };
  const beam: Shape = [
    [
      [0.24, 0.52],
      [0.98, 0.3],
      [0.98, 0.76],
    ],
  ];
  return {
    figure: [
      ...shaft(0, 1),
      ...rect([-0.32, 0.3], [0.32, 0.38]),
      ...rect([-0.16, 0.38], [0.16, 0.66]),
      [
        [-0.26, 0.66],
        [0.26, 0.66],
        [0, 0.98],
      ],
    ],
    accent: [
      ...counted(stripes, (i) =>
        shaft((2 * i + 1) / (2 * stripes), (i + 1) / stripes),
      ),
      ...beam,
      ...set(beam, { mirrored: true }),
    ],
    detail: [
      ...rect([-0.08, 0.42], [0.08, 0.6]),
      ...rect([-0.09, -0.95], [0.09, -0.72]),
    ],
  };
}

export function key(dice: Dice): Emblem {
  const lobes = whole(dice('lobes'), 1, 4);
  return {
    figure: [
      ...(lobes === 1
        ? band([-0.62, 0], 0.27, 0.15)
        : counted(lobes, (i) =>
            band(
              polar(0.19, HALF_TURN * (0.5 + (2 * i) / lobes), [-0.6, 0]),
              0.17,
              0.11,
            ),
          )),
      ...rect([-0.36, -0.08], [0.96, 0.08]),
      ...counted(whole(dice('teeth'), 2, 4), (i) =>
        rect([0.82 - i * 0.17, -0.38 + (i % 2) * 0.1], [0.93 - i * 0.17, 0]),
      ),
    ],
    accent: [
      ...rect([-0.3, -0.15], [-0.21, 0.15]),
      ...rect([-0.13, -0.13], [-0.06, 0.13]),
    ],
    detail: rect([0, -0.02], [0.88, 0.02]),
  };
}

export function crown(dice: Dice): Emblem {
  const spikes = whole(dice('spikes'), 3, 5);
  /** How far across spike `i` is, -1 to 1. */
  const across = (i: number) => (2 * i) / (spikes - 1) - 1;
  const tipOf = (i: number) =>
    [across(i) * 0.84, 0.4 + 0.28 * (1 - Math.abs(across(i)))] as const;
  return {
    figure: [
      ...rect([-0.72, -0.7], [0.72, -0.2]),
      ...counted(spikes, (i) => [
        [
          [Math.max(-0.72, across(i) * 0.7 - 0.32), -0.2],
          [Math.min(0.72, across(i) * 0.7 + 0.32), -0.2],
          tipOf(i),
        ],
      ]),
    ],
    accent: [
      ...counted(spikes, (i) => disc(tipOf(i), 0.12)),
      ...rect([-0.72, -0.4], [0.72, -0.32]),
    ],
    detail: counted(spikes, (i) => ngon([across(i) * 0.56, -0.55], 0.09, 4)),
  };
}

export function anchor(dice: Dice): Emblem {
  const wide = 0.3 + 0.14 * dice('stock');
  const fluke: Shape = [
    [
      [0.5, -0.3],
      [0.92, -0.42],
      [0.78, 0.08],
    ],
  ];
  return {
    figure: [
      ...band([0, 0.74], 0.15, 0.09),
      ...rect([-0.07, -0.82], [0.07, 0.6]),
      ...band([0, -0.16], 0.68, 0.15, 1.08 * HALF_TURN, 1.92 * HALF_TURN),
      ...fluke,
      ...set(fluke, { mirrored: true }),
    ],
    accent: rect([-wide, 0.3], [wide, 0.43]),
    detail: rect([-0.02, -0.72], [0.02, 0.22]),
  };
}

/** A match alight, as on the label of the first box there was. */
export function flame(dice: Dice): Emblem {
  const lean = 0.3 * (dice('lean') - 0.5);
  const leaf = (foot: number, half: number, at: number, tip: number): Shape => {
    /** A place on its edge, `share` of the way from its widest to its tip. */
    const edge = (side: 1 | -1, share: number) =>
      [
        side * half * (1 - share + 0.14 * share * (1 - share) * 4) +
          lean * share,
        at + (tip - at) * share,
      ] as const;
    return [
      [
        [0, foot],
        edge(1, 0),
        edge(1, 0.5),
        [lean, tip],
        edge(-1, 0.5),
        edge(-1, 0),
      ],
    ];
  };
  return {
    figure: [
      ...leaf(-0.4, 0.46, 0.08, 0.98),
      ...rect([-0.07, -0.98], [0.07, -0.3]),
    ],
    accent: leaf(-0.32, 0.3, 0, 0.56),
    detail: leaf(-0.24, 0.13, -0.06, 0.2),
  };
}

export function horseshoe(dice: Dice): Emblem {
  const nails = 2 * whole(dice('nails'), 2, 4);
  const [from, to] = [0.7 * HALF_TURN, 2.3 * HALF_TURN];
  return {
    figure: band([0, 0.06], 0.7, 0.34, from, to),
    accent: set(star(dice).figure, { at: [0, 0.06], size: 0.36 }),
    detail: counted(nails, (i) =>
      disc(
        polar(0.7, from + ((to - from) * (i + 0.5)) / nails, [0, 0.06]),
        0.06,
      ),
    ),
  };
}

/** The cube they are found in, a hole in its top. */
export function cube(dice: Dice): Emblem {
  const [far, up] = [0.84, 0.46];
  const top: Shape = [
    [
      [0, -up],
      [far, 0],
      [0, up],
      [-far, 0],
    ],
  ];
  const side: Shape = [
    [
      [0.03, -0.06],
      [0.03, -0.96],
      [far, -up - 0.02],
      [far, up - 0.08],
    ],
  ];
  return {
    figure: [...set(top, { at: [0, up] }), ...set(side, { mirrored: true })],
    accent: side,
    detail: [
      ...set(top, { at: [0, up], size: 0.24 + 0.14 * dice('hole') }),
      ...lens([-0.44, -0.42], [-0.44, -0.14], 0.05),
    ],
  };
}
