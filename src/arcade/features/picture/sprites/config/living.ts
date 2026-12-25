import { SLOT } from '../../colour';
import { eyesAt, type Growth, type Plan } from '../model/growth';
import {
  area,
  bead,
  box,
  limb,
  mottle,
  oval,
  type Part,
  type Point,
  poly,
  twin,
  within,
} from '../model/parts';

const { main, shade, light, second, deep, dark, white } = SLOT;

const HATS = ['brim', 'cone', 'crest', 'helmet', 'hair', 'horns'] as const;

/** Something on the head, its foot at `top`, which tells one person from the next. */
function hat({ among }: Growth, top: number): Part[] {
  const kind = among('hat', HATS);
  switch (kind) {
    case 'brim': {
      return [
        box(0, top, 0.24, 0.16, second),
        box(0, top + 0.14, 0.46, 0.06, second),
      ];
    }
    case 'cone': {
      const foot = top + 0.18;
      return [area([-0.36, foot, 0.04, top - 0.3, 0.36, foot], second)];
    }
    case 'crest': {
      return [
        box(0, top - 0.02, 0.1, 0.2, second),
        oval(0, top + 0.12, 0.36, 0.14, second),
      ];
    }
    case 'helmet': {
      return [oval(0, top + 0.2, 0.42, 0.3, second)];
    }
    case 'hair': {
      return [
        oval(0, top + 0.12, 0.4, 0.2, deep),
        ...twin(box(0.34, top + 0.36, 0.08, 0.24, deep)),
      ];
    }
    case 'horns': {
      return twin(limb([0.22, top + 0.14], [0.42, top - 0.2], 0.08, second));
    }
    default: {
      throw new TypeError(`Not a hat: ${String(kind satisfies never)}`);
    }
  }
}

const person = (growth: Growth): Part[] => {
  const { among, happens, swaying } = growth;
  const stout = among('stout', [0.28, 0.34, 0.4]);
  const hem = stout + 0.18;
  const swing = 0.16 * swaying;
  const leg = (side: number): Part => {
    const foot = side * swaying > 0 ? 0.74 : 0.88;
    return limb([side * 0.17, 0.42], [side * 0.2 + swing, foot], 0.11, deep);
  };
  const arm = (side: number): Part =>
    limb(
      [side * stout, -0.02],
      [side * (stout + 0.24), 0.24 - side * swing],
      0.1,
    );
  return [
    leg(-1),
    leg(1),
    arm(-1),
    arm(1),
    happens('skirt', 0.3)
      ? area([-0.18, -0.16, 0.18, -0.16, hem, 0.56, -hem, 0.56], second)
      : box(0, 0.16, stout, 0.32, second),
    among('head', [oval(0, -0.42, 0.36, 0.33), box(0, -0.42, 0.33, 0.3)]),
    ...eyesAt(growth, 0, -0.38, 0.16, 0.14),
    ...hat(growth, -0.76),
  ];
};

const beast = (growth: Growth): Part[] => {
  const { among, share, happens, swaying, eyes } = growth;
  const long = 0.5 + share('long') * 0.14;
  const foot = 0.74 + share('leg') * 0.14;
  const at = -0.24 - share('neck') * 0.16;
  const paw = (x: number, swing: number, ink: Part['ink']): Part =>
    limb([x, 0.3], [x + swing * 0.16, foot], 0.1, ink);
  const ears = among('ears', [
    [area([0.38, at - 0.16, 0.42, at - 0.56, 0.62, at - 0.2])],
    [oval(0.42, at - 0.28, 0.16, 0.16, second)],
    [limb([0.6, at - 0.2], [0.86, at - 0.52], 0.07, second)],
    [oval(0.32, at, 0.3, 0.38, second)],
  ]);
  return [
    limb(
      [-long, -0.02],
      [-0.9, -0.3 - swaying * 0.14],
      0.08,
      among('tail', [main, second]),
    ),
    paw(-0.42, -swaying, main),
    paw(0.28, swaying, main),
    paw(-0.24, swaying, shade),
    paw(0.44, -swaying, shade),
    oval(-0.08, 0.12, long, 0.32),
    ...(happens('spots', 0.6)
      ? within(mottle(0.34, 0.45, share('seed') * 999, second))
      : []),
    ...ears,
    oval(0.5, at, 0.32, 0.28),
    box(0.76, at + 0.08, 0.18, 0.13, among('muzzle', [light, main])),
    bead(0.92, at + 0.02, 1, 1),
    ...(eyes === 'dots' ? [] : [oval(0.52, at - 0.06, 0.14, 0.14, white)]),
    bead(0.56, at - 0.06, 1, 1),
  ];
};

const bird = ({ share, happens, swaying, strides }: Growth): Part[] => {
  const beak = 0.8 + share('beak') * 0.14;
  const wing = [-0.74, -0.1, 0.46, -0.1][strides] ?? 0;
  const tail = -0.2 + swaying * 0.06;
  return [
    area([-0.36, -0.04, -0.94, tail, -0.9, 0.18, -0.3, 0.24], shade),
    limb([-0.02, 0.4], [0.04, 0.78], 0.05, second),
    limb([0.18, 0.4], [0.24, 0.78], 0.05, second),
    oval(-0.02, 0.1, 0.46, 0.36),
    ...within(oval(0.12, 0.28, 0.34, 0.24, light)),
    ...(happens('crest', 0.5)
      ? [limb([0.3, -0.54], [0.12, -0.78], 0.07, second)]
      : []),
    oval(0.4, -0.32, 0.27, 0.26),
    area([0.58, -0.44, beak, -0.26, 0.58, -0.12], second),
    area([0.16, -0.02, -0.26, 0.1, -0.5, wing, -0.1, wing * 0.8], deep),
    bead(0.46, -0.36, 1, 1),
  ];
};

const fish = ({ share, happens, swaying, eyes }: Growth): Part[] => {
  const tall = 0.34 + share('tall') * 0.22;
  const flick = swaying * 0.14;
  return [
    area([-0.4, 0, -0.94, flick - 0.4, -0.76, 0, -0.94, flick + 0.4], second),
    area([-0.3, -tall * 0.7, 0.02, -tall - 0.34, 0.3, -tall * 0.7], second),
    oval(0.12, 0, 0.66, tall),
    ...within(
      ...(happens('stripes', 0.6)
        ? [box(-0.2, 0, 0.09, 1, second), box(0.14, 0, 0.08, 1, second)]
        : [oval(0.1, tall * 0.7, 0.6, 0.24, light)]),
    ),
    area([0, 0.06, -0.26, 0.3 + flick, 0.12, 0.26], deep),
    ...(eyes === 'dots' ? [] : [oval(0.5, -0.1, 0.15, 0.15, white)]),
    bead(0.54, -0.1, 1, 1),
    ...within(limb([0.7, 0.16], [0.5, 0.2], 0.04, dark)),
  ];
};

const insect = (growth: Growth): Part[] => {
  const { share, happens, among, swaying } = growth;
  const isWinged = happens('winged', 0.55);
  const fat = 0.24 + share('fat') * 0.12;
  const spread = 0.36 + 0.13 * swaying;
  const legs = [-0.12, 0.16, 0.44].flatMap((y, n) => {
    const knee = y - 0.1 + (n % 2 === 0 ? swaying : -swaying) * 0.09;
    return twin(
      limb([0.1, y], [0.52, knee], 0.05, deep),
      limb([0.52, knee], [0.8, knee + 0.26], 0.05, deep),
    );
  });
  const wings = twin(
    oval(0.18 + spread, -0.2, spread, 0.42, second),
    oval(0.14 + spread * 0.8, 0.42, spread * 0.75, 0.32, deep),
  );
  const back = among('back', [
    [box(0, 0.2, 1, 0.07, shade), box(0, 0.5, 1, 0.07, shade)],
    [box(0, 0.34, 0.04, 0.5, dark)],
  ]);
  const face: Growth = isWinged ? { ...growth, eyes: 'dots' } : growth;
  return [
    ...(isWinged ? wings : legs),
    ...twin(limb([0.08, -0.6], [0.32, -0.94], 0.04, isWinged ? light : deep)),
    oval(0, 0.32, fat, 0.5),
    ...(isWinged ? [] : within(...back)),
    oval(0, -0.14, 0.2, 0.2),
    oval(0, -0.5, 0.25, 0.22),
    ...eyesAt(face, 0, -0.52, 0.15, 0.12),
  ];
};

const blob = (growth: Growth): Part[] => {
  const { among, share, swaying, happens } = growth;
  const squash = 0.07 * swaying;
  const wide = 0.72 + share('wide') * 0.14 + squash;
  const tip = -0.8 - squash;
  return [
    ...(happens('stalks', 0.35)
      ? twin(
          limb([0.2, -0.3], [0.34, tip], 0.08),
          oval(0.36, tip, 0.13, 0.13, second),
        )
      : []),
    oval(0, 0.18 + squash, wide, 0.62 - squash),
    box(0, 0.64, wide * 0.94, 0.24),
    ...within(oval(-0.34, -0.12 + squash, 0.16, 0.12, light)),
    ...(happens('warts', 0.5)
      ? [mottle(0.3, 0.25, share('seed') * 999, second)]
      : []),
    ...eyesAt(growth, 0, 0.04 + squash, 0.27, 0.22),
    among('mouth', [
      box(0, 0.5, 0.3, 0.07, dark),
      oval(0, 0.52, 0.17, 0.13, dark),
      area([-0.34, 0.4, 0.34, 0.4, 0, 0.66], dark),
    ]),
  ];
};

const ghost = (growth: Growth): Part[] => {
  const { among, swaying, happens } = growth;
  const folds = among('folds', [3, 4]) * 2;
  const hem = Array.from({ length: folds + 1 }, (_, n): Point => {
    const isLow = (n + Number(swaying > 0)) % 2 === 0;
    return [0.72 - (1.44 * n) / folds, isLow ? 0.92 : 0.6];
  });
  return [
    oval(0, -0.18, 0.72, 0.72),
    poly([[0.72, -0.18], ...hem, [-0.72, -0.18]]),
    ...(happens('arms', 0.4)
      ? twin(limb([0.6, 0.06], [0.88, -0.14 + swaying * 0.1], 0.11))
      : []),
    ...eyesAt(growth, 0, -0.22, 0.3, 0.23),
    ...(happens('mouth', 0.5) ? [oval(0, 0.24, 0.16, 0.18, dark)] : []),
  ];
};

const skull = ({ share, among, strides }: Growth): Part[] => {
  const jaw = 0.3 + share('jaw') * 0.14;
  const gapes = strides % 2 === 1 ? 0.08 : 0;
  const gap = 0.32;
  return [
    box(0, 0.56 + gapes, jaw, 0.28, shade),
    oval(0, -0.16, 0.76, 0.66),
    box(0, 0.34, 0.44, 0.2),
    ...twin(
      among('sockets', [
        oval(gap, -0.02, 0.24, 0.24, dark),
        box(gap, -0.02, 0.2, 0.2, dark),
      ]),
      bead(gap, 0, 1, 1, second),
    ),
    area([0, 0.14, 0.13, 0.36, -0.13, 0.36], dark),
    ...within(
      ...twin(
        box(0.13, 0.62, 0.035, 0.2, dark),
        box(0.36, 0.62, 0.035, 0.2, dark),
      ),
      box(0, 0.56, 1, 0.035, dark),
    ),
  ];
};

const robot = (growth: Growth): Part[] => {
  const { among, share, happens, swaying } = growth;
  const wide = 0.44 + share('wide') * 0.18;
  const foot = (side: number): Part =>
    box(side * 0.26, side * swaying > 0 ? 0.6 : 0.72, 0.13, 0.24, deep);
  const treads = [
    box(0, 0.78, wide + 0.18, 0.18, deep),
    ...within(
      ...[-0.5, -0.1, 0.3, 0.7].map((x) =>
        box(x + swaying * 0.1, 0.78, 0.05, 0.06, light),
      ),
    ),
  ];
  return [
    limb([0, -0.7], [0, -0.9], 0.05, deep),
    oval(0, -0.88, 0.11, 0.11, second),
    ...(happens('treads', 0.45) ? treads : [foot(-1), foot(1)]),
    ...twin(limb([wide, 0.1], [wide + 0.26, 0.34], 0.09, shade)),
    box(0, 0.26, wide, 0.34),
    mottle(0.24, 0.4, share('seed') * 999, second),
    box(0, -0.42, wide * among('head', [0.8, 1, 0.66]), 0.28),
    ...(happens('visor', 0.5)
      ? [
          box(0, -0.42, wide * 0.6, 0.1, dark),
          bead(swaying * 0.2, -0.42, 2, 1, second),
        ]
      : eyesAt(growth, 0, -0.42, 0.22, 0.15)),
  ];
};

const eye = ({ look, strides, happens }: Growth): Part[] => {
  const open = strides === 3 ? 0.4 : 1;
  const [x, y] = [look[0] * 0.24, look[1] * 0.16];
  return [
    ...(happens('lashes', 0.5)
      ? [-0.6, 0, 0.6].map((at) =>
          limb([at * 0.7, -0.4], [at, -0.88], 0.05, deep),
        )
      : []),
    oval(0, 0, 0.94, 0.66),
    oval(0, 0, 0.76, 0.5 * open, white),
    ...within(
      oval(x, y, 0.36, 0.4 * open, second),
      oval(x, y, 0.17, 0.2 * open, dark),
    ),
    bead(x - 0.12, y - 0.16, 1, 1, white),
  ];
};

const hand = ({ strides, among }: Growth): Part[] => {
  const curl = strides % 2 === 1 ? 0.12 : 0;
  return [
    ...[-0.42, -0.14, 0.14, 0.42].map((x, n) =>
      limb([x, 0.1], [x * 1.15, Math.abs(n - 1.4) * 0.13 + curl - 0.62], 0.115),
    ),
    limb([0.4, 0.4], [0.84, curl], 0.13),
    box(0, 0.3, 0.54, 0.34),
    oval(0, 0.6, 0.5, 0.2),
    box(0, 0.86, 0.4, 0.12, second),
    among('palm', [
      oval(0, 0.32, 0.18, 0.16, second),
      limb([-0.3, 0.3], [0.2, 0.44], 0.04, shade),
    ]),
  ];
};

/** All in one line, and drawn up in the middle as it goes. */
const worm = ({ share, among, strides, eyes }: Growth): Part[] => {
  const fat = 0.17 + share('fat') * 0.07;
  const rise = [0.16, 0.44, 0.3, 0.02][strides] ?? 0;
  const drawn = 1 - rise * 0.24;
  const joints = Array.from({ length: 7 }, (_, n): Point => {
    const along = n / 6;
    const x = (-0.76 + along * 1.24) * drawn;
    return [x, 0.6 - Math.sin(along * Math.PI) * rise * 1.4 - along * 0.2];
  });
  const [headX, headY] = [0.6 * drawn, 0.2];
  const ringed = among('ringed', [second, shade, light]);
  return [
    limb([-0.94 * drawn, 0.68], joints[0] ?? [0, 0], fat * 0.5),
    ...joints.map(([x, y], n) =>
      oval(x, y, fat * 1.12, fat * 1.12, n % 2 === 0 ? main : ringed),
    ),
    oval(headX, headY, 0.3, 0.27),
    limb([headX, headY - 0.2], [headX - 0.06, headY - 0.5], 0.04, second),
    limb([headX + 0.14, headY - 0.2], [headX + 0.2, headY - 0.5], 0.04, second),
    ...(eyes === 'dots'
      ? []
      : [oval(headX + 0.1, headY - 0.04, 0.13, 0.13, white)]),
    bead(headX + 0.14, headY - 0.04, 1, 1),
  ];
};

export const LIVING = {
  person: { facing: 'front', grow: person },
  beast: { facing: 'side', grow: beast },
  bird: { facing: 'side', grow: bird },
  fish: { facing: 'side', grow: fish },
  insect: { facing: 'front', grow: insect },
  blob: { facing: 'front', grow: blob },
  ghost: { facing: 'front', grow: ghost },
  skull: { facing: 'front', grow: skull },
  robot: { facing: 'front', grow: robot },
  eye: { facing: 'front', grow: eye },
  hand: { facing: 'front', grow: hand },
  worm: { facing: 'side', grow: worm },
} satisfies Record<string, Plan>;
