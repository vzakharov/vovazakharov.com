import { SLOT } from '../../colour';
import type { Growth, Plan } from '../model/growth';
import { area, box, limb, oval, type Part, twin, within } from '../model/parts';

const { shade, light, second, deep, dark, white } = SLOT;

const book = ({ happens, strides }: Growth): Part[] =>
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
            strides === 1 ? second : deep,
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
        area([0.4, -0.12, 0.08, 0.2, -0.24, -0.12, 0.08, -0.44], second),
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

const letter = ({ strides }: Growth): Part[] => [
  box(0, 0.06, 0.92, 0.62),
  limb([-0.88, 0.62], [-0.2, 0.06], 0.04, shade),
  limb([0.88, 0.62], [0.2, 0.06], 0.04, shade),
  area([-0.92, -0.56, 0.92, -0.56, 0, 0.24], light),
  limb([-0.92, -0.54], [0, 0.24], 0.04, dark),
  limb([0.92, -0.54], [0, 0.24], 0.04, dark),
  oval(0, 0.2, 0.17, 0.17, strides % 2 === 0 ? second : deep),
];

/** Something with a handle, held up and swaying. */
const tool = ({ among, swaying }: Growth): Part[] => {
  const tilt = swaying * 0.06;
  const kind = among('kind', ['blade', 'hammer', 'spanner', 'brush'] as const);
  const [head, foot] = [0.5 + tilt, -0.5 - tilt];
  const shaft = limb([foot, 0.78], [head * 0.5, -0.24], 0.11, second);
  switch (kind) {
    case 'blade': {
      return [
        area([
          0.9 + tilt,
          -0.9,
          0.62,
          -0.28,
          -0.14,
          0.44,
          -0.36,
          0.22,
          0.34,
          -0.5,
        ]),
        ...within(limb([0.76, -0.76], [-0.2, 0.28], 0.05, light)),
        limb([-0.52, 0.06], [0.06, 0.62], 0.1, second),
        limb([-0.3, 0.38], [-0.74, 0.8], 0.12, deep),
        oval(-0.78, 0.82, 0.15, 0.15, second),
      ];
    }
    case 'hammer': {
      return [
        shaft,
        limb([-0.22, -0.72], [0.74, 0.02], 0.27),
        limb([-0.16, -0.78], [0.72, -0.1], 0.06, light),
        limb([0.6, 0.12], [0.84, -0.18], 0.09, shade),
      ];
    }
    case 'spanner': {
      return [
        limb([-0.52, 0.52], [0.42, -0.42], 0.16),
        oval(0.5, -0.5, 0.42, 0.42),
        area([0.42, -0.62, 0.72, -1, 1, -0.72, 0.62, -0.42], 0),
        oval(-0.58, 0.58, 0.32, 0.32),
        oval(-0.58, 0.58, 0.14, 0.14, dark),
        ...within(limb([-0.4, 0.32], [0.36, -0.44], 0.04, light)),
      ];
    }
    case 'brush': {
      return [
        shaft,
        limb([-0.06, -0.38], [0.56, 0.12], 0.16, shade),
        area([-0.02, -0.52, 0.42, -0.92, 0.94, -0.44, 0.68, 0.02]),
        ...within(
          limb([0.2, -0.44], [0.48, -0.8], 0.04, light),
          limb([0.42, -0.26], [0.72, -0.62], 0.04, light),
        ),
      ];
    }
    default: {
      throw new TypeError(`Not a tool: ${String(kind satisfies never)}`);
    }
  }
};

/** Something woven, worn or hung. */
const cloth = ({ among, happens, swaying }: Growth): Part[] => {
  const kind = among('kind', ['shirt', 'flag', 'towel'] as const);
  const wave = swaying * 0.07;
  switch (kind) {
    case 'shirt': {
      return [
        ...twin(area([0.3, -0.76, 0.96, -0.3, 0.72, 0.08, 0.4, -0.12])),
        area([-0.48, -0.76, 0.48, -0.76, 0.5 + wave, 0.84, -0.5 + wave, 0.84]),
        oval(0, -0.78, 0.22, 0.2, 0),
        ...within(
          ...(happens('striped', 0.5)
            ? [box(0, 0.02, 0.6, 0.11, second), box(0, 0.46, 0.6, 0.11, second)]
            : [oval(0, 0.16, 0.24, 0.24, second)]),
          ...twin(limb([0.5, -0.1], [0.5, 0.8], 0.04, shade)),
        ),
      ];
    }
    case 'flag': {
      return [
        limb([-0.76, -0.9], [-0.76, 0.92], 0.07, deep),
        area([
          -0.7,
          -0.8,
          -0.1,
          -0.68 + wave,
          0.4,
          -0.86,
          0.94,
          -0.72 - wave,
          0.94,
          0.2 - wave,
          0.4,
          0.06,
          -0.1,
          0.24 + wave,
          -0.7,
          0.12,
        ]),
        ...within(
          ...(happens('crossed', 0.5)
            ? [box(-0.12, -0.3, 0.12, 1, second), box(0, -0.3, 1, 0.12, second)]
            : [oval(0.12, -0.32, 0.26, 0.26, second)]),
        ),
        oval(-0.76, -0.9, 0.12, 0.12, light),
      ];
    }
    case 'towel': {
      return [
        area([
          -0.66,
          -0.8,
          0.66,
          -0.8,
          0.72 + wave,
          0.7,
          0.36 + wave,
          0.62,
          0 + wave,
          0.74,
          -0.36 + wave,
          0.62,
          -0.6 + wave,
          0.7,
        ]),
        ...[-0.48, -0.16, 0.16, 0.5].map((x) =>
          limb([x + wave, 0.62], [x + wave, 0.9], 0.05, second),
        ),
        ...within(
          box(0, -0.5, 1, 0.08, second),
          box(0, 0.38, 1, 0.08, second),
          limb([-0.24, -0.3], [-0.2, 0.2], 0.05, shade),
        ),
        box(0, -0.84, 0.86, 0.09, deep),
      ];
    }
    default: {
      throw new TypeError(`Not a cloth: ${String(kind satisfies never)}`);
    }
  }
};

/** Something baked. */
const cake = ({ among, strides }: Growth): Part[] => {
  const kind = among('kind', ['tiers', 'slice', 'bun'] as const);
  const flame = strides % 2 === 0 ? 0.13 : 0.09;
  switch (kind) {
    case 'tiers': {
      return [
        box(0, 0.6, 0.84, 0.28),
        box(0, 0.04, 0.54, 0.3),
        ...[-0.6, -0.2, 0.2, 0.6].map((x) => oval(x, 0.4, 0.17, 0.18, light)),
        ...[-0.32, 0, 0.32].map((x) => oval(x, -0.18, 0.15, 0.17, light)),
        limb([0, -0.36], [0, -0.6], 0.06, second),
        oval(0, -0.76, flame, 0.17, white),
        ...within(box(0, 0.76, 1, 0.07, second)),
      ];
    }
    case 'slice': {
      return [
        area([-0.88, 0.1, 0.84, -0.46, 0.84, 0.66, -0.88, 0.72]),
        area([-0.88, 0.1, 0.5, -0.64, 0.84, -0.46], light),
        ...within(
          area([-0.88, 0.32, 0.84, 0.02, 0.84, 0.2, -0.88, 0.46], second),
        ),
        oval(0.3, -0.62, 0.2, 0.2, second),
        oval(0.24, -0.68, 0.06, 0.06, white),
      ];
    }
    case 'bun': {
      return [
        area([-0.62, 0.1, 0.62, 0.1, 0.46, 0.86, -0.46, 0.86], second),
        ...within(
          ...[-0.3, 0, 0.3].map((x) =>
            limb([x * 1.2, 0.2], [x, 0.84], 0.05, deep),
          ),
        ),
        oval(0, -0.02, 0.8, 0.4),
        oval(0, -0.34, 0.5, 0.34),
        ...within(oval(-0.24, -0.38, 0.17, 0.12, light)),
        oval(0, -0.72, 0.17, 0.17, second),
      ];
    }
    default: {
      throw new TypeError(`Not a cake: ${String(kind satisfies never)}`);
    }
  }
};

export const GOODS = {
  book: { facing: 'front', grow: book },
  cup: { facing: 'front', grow: cup },
  letter: { facing: 'front', grow: letter },
  tool: { facing: 'front', grow: tool },
  cloth: { facing: 'front', grow: cloth },
  cake: { facing: 'front', grow: cake },
} satisfies Record<string, Plan>;
