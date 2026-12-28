import {
  type CubeCell,
  faceToSphere,
  R,
  type Round,
  unit,
  type Vec3,
} from '@/island/shared/globe';

import {
  cellKey,
  cellsAround,
  FINEST_LEVEL,
  type Slope,
  tangentsAt,
  type Tree,
} from '../../../../forest';

/** Cube levels a block lies above its tier's placing cells: it is four of them across. */
const BLOCK_ABOVE = 2;

/** The share of a tier's reach from which its trees start to go, one by one. */
export const THINS_FROM = 0.65;

/** The golden ratio's fraction: its multiples spread evenly over 0…1. */
const GOLDEN = 0.618_033_988_75;

/** The shapes a tree is drawn in. */
const TREE_FORMS = ['broadleaf', 'conifer', 'palm'] as const;

export type TreeForm = (typeof TREE_FORMS)[number];

/** Metres above the sea under which a broadleaf may stand as a palm: none at it, most at the waterline. */
const PALM_BELOW = 9;

/**
 * The form `tree` is drawn in; none for what is no tree. A palm is a broadleaf
 * of the low shore, told by what the tree was already rolled, so the same tree
 * is a palm on every visit.
 */
export function formOf({ kind, height, girth }: Tree): TreeForm | null {
  if (kind === 'conifer') return 'conifer';
  if (kind !== 'broadleaf') return null;
  // `girth` is rolled over 0.8…1.25.
  const rolled = (girth - 0.8) / 0.45;
  return rolled < 1 - height / PALM_BELOW ? 'palm' : 'broadleaf';
}

/** The block of `tier` a placing cell of that tier lies in. */
const blockOf = ({ face, level, x, y }: CubeCell): CubeCell => ({
  face,
  level: level - BLOCK_ABOVE,
  x: x >> BLOCK_ABOVE,
  y: y >> BLOCK_ABOVE,
});

/** The blocks of `tier` holding ground within its reach of the unit direction `p`. */
export function blocksAround(p: Vec3, tier: number): CubeCell[] {
  const found = new Map<number, CubeCell>();
  for (const cell of cellsAround(p, tier)) {
    const block = blockOf(cell);
    found.set(cellKey(block), block);
  }
  return [...found.values()];
}

/** The tier a block's placing cells belong to. */
export const tierOf = ({ level }: CubeCell) =>
  FINEST_LEVEL - BLOCK_ABOVE - level;

/** The placing cells a block is made of. */
export function cellsOf({ face, level, x, y }: CubeCell): CubeCell[] {
  const side = 2 ** BLOCK_ABOVE;
  return Array.from({ length: side * side }, (_, n) => ({
    face,
    level: level + BLOCK_ABOVE,
    x: x * side + (n % side),
    y: y * side + Math.floor(n / side),
  }));
}

/** A block's middle at the sea's level, metres from the planet's centre. */
export function blockCentre({ face, level, x, y }: CubeCell): Vec3 {
  const lines = 2 ** level;
  const p = faceToSphere(
    face,
    (2 * (x + 0.5)) / lines - 1,
    (2 * (y + 0.5)) / lines - 1,
  );
  return [p[0] * R, p[1] * R, p[2] * R];
}

/** Trees of a form that differ in shape, each instance drawn as one of them. */
const FORM_VARIANTS = 3;

/** A form and a variant of it: what one mesh is. */
export type TreeShape = { readonly form: TreeForm; readonly variant: number };

/** Every shape, a form's variants together, in the order instances are packed. */
export const TREE_SHAPES: readonly TreeShape[] = TREE_FORMS.flatMap((form) =>
  Array.from({ length: FORM_VARIANTS }, (_, variant) => ({ form, variant })),
);

/** The index in `TREE_SHAPES` of the shape `tree` is drawn as; none for what is no tree. */
export function shapeOf(tree: Tree): number | null {
  const form = formOf(tree);
  if (form === null) return null;
  const variant = Math.min(
    FORM_VARIANTS - 1,
    Math.floor((tree.spin / (2 * Math.PI)) * FORM_VARIANTS),
  );
  return TREE_FORMS.indexOf(form) * FORM_VARIANTS + variant;
}

/**
 * Floats an instance takes: its foot in metres about the block's centre and
 * the share of the thinning band it goes at; its leaning up, as long as the
 * tree is tall, and its girth; the cosine and sine of its spin, its tint and
 * its shade; the block's slot, the tree's shape, and the ground's normal under
 * it as `octahedral` packs one.
 */
export const INSTANCE_FLOATS = 16;

/** Where one shape's instances lie in a block's buffer. */
export type InstanceRange = {
  readonly first: number;
  readonly length: number;
};

/** Instances sorted by shape: one range per shape of `TREE_SHAPES`. */
export type ByShape = { readonly ranges: readonly InstanceRange[] };

/**
 * A ball holding every foot of a block's trees, in metres about the block's
 * centre, and the tallest tree standing on them.
 */
type TreeBound = Round & { readonly tallest: number };

/** What a block's draw is culled and trimmed by, held beside its buffer. */
export type TreeSpan = ByShape & {
  /** Each instance's share of the thinning band, falling within each range. */
  readonly shares: Float32Array<ArrayBuffer>;
  readonly bound: TreeBound;
};

export type PackedTrees = TreeSpan & {
  readonly data: Float32Array<ArrayBuffer>;
};

/**
 * Tree heights about its foot within which a tree's mesh and the shade it
 * lays stay. The crown leans under one. The shadow's patch in
 * `tree-shade.wgsl`, thrown at most three heights off a crown under one
 * height high and wide, girth up to 1.25, and spread 1.3 past that, ends
 * under 7.5.
 */
export const DRAWN_HEIGHTS = 8;

/**
 * The share of the thinning band under which a tree of a tier reaching
 * `reach` is gone at `away` metres from the eye: the inverse of the shaders'
 * `treeGoneAt`, whose trees stand while `away` is no more than it.
 */
export const goneShareAt = (away: number, reach: number): number =>
  (away / reach - THINS_FROM) / (1 - THINS_FROM);

/**
 * The start of `range`, in `shares` (falling within the range), whose trees
 * have a share of at least `least`: the ones a draw may still need.
 */
export function standingIn(
  shares: Float32Array,
  { first, length }: InstanceRange,
  least: number,
): InstanceRange {
  let low = 0;
  let high = length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((shares[first + middle] ?? 0) >= least) low = middle + 1;
    else high = middle;
  }
  return { first, length: low };
}

/** The ball about `feet` (metres about a block's centre, three to a foot). */
function boundOf(feet: readonly number[], tallest: number): TreeBound {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const [at, value] of feet.entries()) {
    const axis = at % 3;
    low[axis] = Math.min(low[axis] ?? 0, value);
    high[axis] = Math.max(high[axis] ?? 0, value);
  }
  const middle = (axis: number) => ((low[axis] ?? 0) + (high[axis] ?? 0)) / 2;
  const centre: Vec3 =
    feet.length === 0 ? [0, 0, 0] : [middle(0), middle(1), middle(2)];
  let radius = 0;
  for (let at = 0; at + 2 < feet.length; at += 3) {
    radius = Math.max(
      radius,
      Math.hypot(
        (feet[at] ?? 0) - centre[0],
        (feet[at + 1] ?? 0) - centre[1],
        (feet[at + 2] ?? 0) - centre[2],
      ),
    );
  }
  return { centre, radius, tallest };
}

/**
 * A unit vector as two numbers in −1…1: its direction on the octahedron,
 * unfolded onto a square. `groundNormal` of `tree-shade.wgsl` folds it back.
 */
export function octahedral([x, y, z]: Vec3): readonly [number, number] {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z);
  const u = x / sum;
  const v = y / sum;
  if (z >= 0) return [u, v];
  return [
    (1 - Math.abs(v)) * (u < 0 ? -1 : 1),
    (1 - Math.abs(u)) * (v < 0 ? -1 : 1),
  ];
}

/**
 * A block's trees as instances about `centre`, each shape's together: `cells`
 * holds what `treesIn` rolled for each of the block's cells, `slot` is the
 * block's place in the layer's table of offsets, and `slopeOf` reads the
 * ground's slope under a tree (`slopeAt`).
 */
export function packTrees(
  cells: ReadonlyArray<readonly Tree[]>,
  centre: Vec3,
  slot: number,
  slopeOf: (tree: Tree) => Slope,
): PackedTrees {
  const shaped = cells
    .flatMap((trees) =>
      trees.flatMap((tree, n) => {
        const shape = shapeOf(tree);
        // A tree's own share of the thinning band, the same on every visit.
        return shape === null
          ? []
          : [{ tree, shape, share: ((n + 1) * GOLDEN) % 1 }];
      }),
    )
    // The trees that go last first, so a draw at any distance keeps a start.
    .toSorted((a, b) => b.share - a.share);
  const data = new Float32Array(shaped.length * INSTANCE_FLOATS);
  const shares = new Float32Array(shaped.length);
  const feet: number[] = [];
  let tallest = 0;
  let at = 0;
  const ranges = TREE_SHAPES.map((_, index) => {
    const first = at;
    for (const { tree, shape, share } of shaped) {
      if (shape !== index) continue;
      const { p, height, tall, girth, lean, spin, tint, shade } = tree;
      const radius = R + height;
      const [east, north] = tangentsAt(p);
      const up = unit([
        p[0] + east[0] * lean[0] + north[0] * lean[1],
        p[1] + east[1] * lean[0] + north[1] * lean[1],
        p[2] + east[2] * lean[0] + north[2] * lean[1],
      ]);
      const [rises, climbs] = slopeOf(tree);
      const ground = octahedral(
        unit([
          p[0] - east[0] * rises - north[0] * climbs,
          p[1] - east[1] * rises - north[1] * climbs,
          p[2] - east[2] * rises - north[2] * climbs,
        ]),
      );
      data.set(
        [
          p[0] * radius - centre[0],
          p[1] * radius - centre[1],
          p[2] * radius - centre[2],
          share,
          up[0] * tall,
          up[1] * tall,
          up[2] * tall,
          girth,
          Math.cos(spin),
          Math.sin(spin),
          tint,
          shade,
          slot,
          shape,
          ...ground,
        ],
        at * INSTANCE_FLOATS,
      );
      shares[at] = share;
      feet.push(
        p[0] * radius - centre[0],
        p[1] * radius - centre[1],
        p[2] * radius - centre[2],
      );
      tallest = Math.max(tallest, tall);
      at += 1;
    }
    return { first, length: at - first };
  });
  return { data, ranges, shares, bound: boundOf(feet, tallest) };
}
