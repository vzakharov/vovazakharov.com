import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  cross,
  scaled,
  sub,
  sum,
  unit,
  type Vec3,
} from '@/island/shared/globe';

/**
 * What a tree's surface is at a vertex: bark, a card of broad leaves, half a
 * palm frond, or a spray of needles. The shader draws each card's leaves from
 * its `uv`.
 */
export const TREE_MATERIALS = ['bark', 'leaves', 'frond', 'needles'] as const;

export type TreeMaterial = (typeof TREE_MATERIALS)[number];

/** A trunk or a limb: a tube swept along `points`, `radii[i]` thick at each. */
export type Tube = {
  readonly points: readonly Vec3[];
  readonly radii: readonly number[];
  readonly sides: number;
};

/**
 * A flat card of foliage: its corners in order around it, and the `uv` at the
 * first and the third — `u` runs from the first corner to the second, `v` on
 * to the third.
 */
export type Card = {
  readonly corners: readonly [Vec3, Vec3, Vec3, Vec3];
  readonly uv: readonly [number, number, number, number];
  readonly material: Exclude<TreeMaterial, 'bark'>;
  /** A number of the card's own, 0…1, for the shader to tell cards apart by. */
  readonly own: number;
};

/** The ellipsoid a tree's foliage fills. */
export type Crown = { readonly centre: Vec3; readonly radii: Vec3 };

/**
 * A tree before it is a mesh, in its own space: a tree one unit tall standing
 * at the origin with `y` up, which an instance scales to its height.
 */
export type TreeSkeleton = {
  readonly tubes: readonly Tube[];
  readonly cards: readonly Card[];
  readonly crown: Crown;
};

/** The turn between successive limbs that never lines two up: the golden angle. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const STREAM = roll.over(roll.key({ n: roll.int }), roll.uniform(0, 1));

/** Numbers 0…1 rolled one after another under `path`, the same on every run. */
function diceOf(path: string) {
  const words = pathHash('0');
  const rolled = rollWith(STREAM, (at) => words(`${path}/${at}`));
  let n = 0;
  const next = () => {
    n += 1;
    return rolled.at({ n });
  };
  return {
    next,
    between: (lo: number, hi: number) => lo + (hi - lo) * next(),
  };
}

type Dice = ReturnType<typeof diceOf>;

const UP: Vec3 = [0, 1, 0];

/** The unit direction `turn` radians about the trunk and `rise` radians above level. */
const aim = (turn: number, rise: number): Vec3 => [
  Math.cos(turn) * Math.cos(rise),
  Math.sin(rise),
  Math.sin(turn) * Math.cos(rise),
];

/** A unit vector square to `v`, level where `v` is not plumb. */
const sideOf = (v: Vec3): Vec3 =>
  Math.abs(v[1]) > 0.98 ? [1, 0, 0] : unit(cross(v, UP));

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * A limb's points from `from` along `heading`, `long` in all, its heading
 * turning toward `toward` by `bend` of the way over its length.
 */
function sweep(
  from: Vec3,
  heading: Vec3,
  long: number,
  toward: Vec3,
  bend: number,
  steps: number,
): Vec3[] {
  const points = [from];
  let at = from;
  for (let k = 0; k < steps; k++) {
    const t = (k + 0.5) / steps;
    const way = unit(
      sum(scaled(heading, 1 - bend * t), scaled(toward, bend * t)),
    );
    at = sum(at, scaled(way, long / steps));
    points.push(at);
  }
  return points;
}

/** A card `half` wide and tall about `centre`, facing `normal`, turned `spin` in its plane. */
function cardAt(
  centre: Vec3,
  normal: Vec3,
  spin: number,
  half: number,
  own: number,
): Card {
  const a = sideOf(normal);
  const b = cross(normal, a);
  const across = sum(scaled(a, Math.cos(spin)), scaled(b, Math.sin(spin)));
  const along = cross(normal, across);
  const x = scaled(across, half);
  const y = scaled(along, half);
  return {
    corners: [
      sub(sub(centre, x), y),
      sub(sum(centre, x), y),
      sum(sum(centre, x), y),
      sum(sub(centre, x), y),
    ],
    uv: [0, 0, 1, 1],
    material: 'leaves',
    own,
  };
}

/** A clump of leaf cards about `centre`, each facing its own way. */
function clump(centre: Vec3, count: number, half: number, dice: Dice): Card[] {
  return Array.from({ length: count }, () => {
    const normal = aim(dice.between(0, 2 * Math.PI), dice.between(-0.4, 1.3));
    const off: Vec3 = [
      dice.between(-0.4, 0.4) * half,
      dice.between(-0.4, 0.4) * half,
      dice.between(-0.4, 0.4) * half,
    ];
    return cardAt(
      sum(centre, off),
      normal,
      dice.between(0, Math.PI),
      half * dice.between(0.85, 1.2),
      dice.next(),
    );
  });
}

const last = (points: readonly Vec3[]): Vec3 => points.at(-1) ?? [0, 0, 0];

/** A broadleaf: a trunk forking into rising limbs, each forking again, with a clump of leaves at every end and a shell of them round the crown. */
function broadleaf(dice: Dice): TreeSkeleton {
  const girth = dice.between(0.017, 0.022);
  const top = dice.between(0.56, 0.64);
  const wander = aim(dice.between(0, 2 * Math.PI), 0);
  const trunk = sweep([0, 0, 0], UP, top, wander, 0.12, 5);
  const trunkRadii = trunk.map((_, k) =>
    k === 0 ? girth * 1.7 : girth * lerp(1.05, 0.6, k / 5),
  );
  const crown: Crown = {
    centre: [0, dice.between(0.66, 0.7), 0],
    radii: [dice.between(0.27, 0.33), dice.between(0.27, 0.32), 0.3],
  };
  const tubes: Tube[] = [{ points: trunk, radii: trunkRadii, sides: 7 }];
  const cards: Card[] = [];
  const leaf = dice.between(0.085, 0.1);
  const limbs = 6 + Math.floor(dice.between(0, 2));
  const turned = dice.between(0, 2 * Math.PI);
  for (let k = 0; k < limbs; k++) {
    const t = k / (limbs - 1);
    // Up the trunk from the first fork to its top, the last one the leader.
    const from = trunk[2 + Math.round(t * 3)] ?? last(trunk);
    const turn = turned + k * GOLDEN_ANGLE + dice.between(-0.3, 0.3);
    const rise = lerp(0.35, 1.2, t) + dice.between(-0.12, 0.12);
    const long = lerp(0.33, 0.24, t) * dice.between(0.85, 1.1);
    const limb = sweep(from, aim(turn, rise), long, UP, 0.5, 4);
    const thick = girth * lerp(0.55, 0.4, t);
    tubes.push({
      points: limb,
      radii: limb.map((_, n) => thick * lerp(1, 0.25, n / 4)),
      sides: 5,
    });
    cards.push(...clump(last(limb), 4, leaf, dice));
    for (const [at, side] of [
      [2, 1],
      [3, -1],
    ] as const) {
      const base = limb[at] ?? last(limb);
      const twig = sweep(
        base,
        aim(
          turn + side * dice.between(0.6, 1.1),
          rise * dice.between(0.3, 0.8),
        ),
        long * dice.between(0.4, 0.55),
        UP,
        0.3,
        2,
      );
      tubes.push({
        points: twig,
        radii: [thick * 0.5, thick * 0.3, thick * 0.12],
        sides: 4,
      });
      cards.push(
        ...clump(last(twig), 4, leaf, dice),
        ...clump(twig[1] ?? base, 2, leaf * 0.9, dice),
      );
    }
  }
  // The crown's shell: what closes the gaps between the limbs' ends.
  const shell = 16;
  for (let k = 0; k < shell; k++) {
    const y = 1 - (k + 0.5) / shell / 0.62;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const turn = k * GOLDEN_ANGLE + turned;
    const reach = dice.between(0.74, 0.92);
    cards.push(
      ...clump(
        [
          crown.centre[0] + Math.cos(turn) * ring * crown.radii[0] * reach,
          crown.centre[1] + y * crown.radii[1] * reach,
          crown.centre[2] + Math.sin(turn) * ring * crown.radii[2] * reach,
        ],
        3,
        leaf,
        dice,
      ),
    );
  }
  return { tubes, cards, crown };
}

/** A conifer: one straight trunk and whorls of drooping boughs that shorten to its tip, each a level spray of needles over a hanging one. */
function conifer(dice: Dice): TreeSkeleton {
  const girth = dice.between(0.014, 0.018);
  const wide = dice.between(0.17, 0.22);
  const tubes: Tube[] = [
    {
      points: [0, 0.03, 0.3, 0.65, 1].map((y): Vec3 => [0, y, 0]),
      radii: [1.6, 1, 0.75, 0.42, 0.04].map((share) => share * girth),
      sides: 6,
    },
  ];
  const cards: Card[] = [];
  const whorls = 11 + Math.floor(dice.between(0, 3));
  const lowest = dice.between(0.14, 0.22);
  for (let w = 0; w < whorls; w++) {
    const t = w / (whorls - 1);
    const y = lerp(lowest, 0.95, t);
    const long = wide * (1 - t) ** 0.85 + 0.025;
    const boughs = t > 0.8 ? 4 : 5;
    const turned = dice.between(0, 2 * Math.PI);
    for (let b = 0; b < boughs; b++) {
      const turn =
        turned + (b * 2 * Math.PI) / boughs + dice.between(-0.2, 0.2);
      const rise = lerp(-0.3, 0.5, t) + dice.between(-0.1, 0.1);
      const reach = long * dice.between(0.8, 1.15);
      const from: Vec3 = [0, y + dice.between(-0.012, 0.012), 0];
      const bough = sweep(from, aim(turn, rise), reach, [0, -1, 0], 0.35, 2);
      tubes.push({
        points: bough,
        radii: [girth * 0.22 * (1 - t) + 0.001, girth * 0.1 * (1 - t), 0],
        sides: 3,
      });
      const tip = last(bough);
      const out = unit(sub(tip, from));
      const side = scaled(sideOf(out), reach * 0.42);
      const own = dice.next();
      // The spray lying on the bough, widest at its middle.
      cards.push({
        corners: [
          sub(from, scaled(side, 0.4)),
          sub(tip, side),
          sum(tip, side),
          sum(from, scaled(side, 0.4)),
        ],
        uv: [0, 0, 1, 1],
        material: 'needles',
        own,
      });
      // And what hangs under it.
      const hang: Vec3 = [0, -reach * 0.38, 0];
      cards.push({
        corners: [sum(from, scaled(hang, 0.5)), sum(tip, hang), tip, from],
        uv: [0, 0, 1, 1],
        material: 'needles',
        own: 1 - own,
      });
    }
  }
  return {
    tubes,
    cards,
    crown: { centre: [0, 0.55, 0], radii: [wide, 0.45, wide] },
  };
}

/** A palm: a thin trunk leaning into a curve, and at its head a crown of arching fronds, each a midrib with a row of leaflets down either side. */
function palm(dice: Dice): TreeSkeleton {
  const girth = dice.between(0.013, 0.016);
  const lean = aim(dice.between(0, 2 * Math.PI), 0);
  const tall = dice.between(0.8, 0.86);
  const trunk = sweep(
    [0, 0, 0],
    unit(sum(UP, scaled(lean, 0.22))),
    tall,
    sub(UP, scaled(lean, 0.1)),
    0.9,
    6,
  );
  const head = last(trunk);
  const tubes: Tube[] = [
    {
      points: trunk,
      radii: trunk.map(
        (_, k) => girth * (k === 0 ? 1.5 : lerp(1.05, 0.8, k / 6)),
      ),
      sides: 6,
    },
  ];
  const cards: Card[] = [];
  const fronds = 11 + Math.floor(dice.between(0, 4));
  const turned = dice.between(0, 2 * Math.PI);
  const pieces = 5;
  for (let f = 0; f < fronds; f++) {
    const turn = turned + f * GOLDEN_ANGLE;
    // The young stand up at the middle, the old hang at the rim.
    const rise = lerp(1.2, -0.25, (f + dice.next()) / fronds);
    const long = dice.between(0.3, 0.4);
    const rib = sweep(head, aim(turn, rise), long, [0, -1, 0], 0.75, pieces);
    const own = dice.next();
    for (let k = 0; k < pieces; k++) {
      const [a, b] = [rib[k] ?? head, rib[k + 1] ?? head];
      const out = unit(sub(b, a));
      const level = sideOf(out);
      const dip = scaled(unit(cross(level, out)), -0.45);
      for (const hand of [1, -1]) {
        // A frond is narrow at its foot, widest past its middle, and comes to a point.
        const edge = (t: number) =>
          scaled(
            unit(sum(scaled(level, hand), dip)),
            long * 0.2 * Math.sin(Math.PI * lerp(0.12, 1, t)) ** 0.6,
          );
        const [t0, t1] = [k / pieces, (k + 1) / pieces];
        cards.push({
          corners: [a, b, sum(b, edge(t1)), sum(a, edge(t0))],
          uv: [t0, 0, t1, 1],
          material: 'frond',
          own,
        });
      }
    }
  }
  return {
    tubes,
    cards,
    crown: { centre: head, radii: [0.3, 0.2, 0.3] },
  };
}

const GROWN = { broadleaf, conifer, palm } as const;

/**
 * The skeleton of the `variant`th tree of a form, a pure function of the two:
 * every number in it is rolled under the form's own path.
 */
export const treeSkeleton = (
  form: keyof typeof GROWN,
  variant: number,
): TreeSkeleton =>
  GROWN[form](diceOf(`tree-skeleton/${form}/${String(variant)}`));
