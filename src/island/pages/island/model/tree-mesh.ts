import {
  cross,
  dot,
  length,
  scaled,
  sub,
  sum,
  unit,
  type Vec3,
} from '@/island/shared/globe';

import {
  type Card,
  type Crown,
  TREE_MATERIALS,
  type TreeSkeleton,
  type Tube,
} from './tree-skeleton';

/**
 * Floats a vertex takes: its place in the tree's own space and its normal
 * there; its `uv`; and its material's index in `TREE_MATERIALS`, how much of
 * the sky's light reaches it (0…1), how far the wind moves it as a share of
 * the tree's height, and a number of its card's own.
 */
export const TREE_VERTEX_FLOATS = 12;

/** A tree as triangles; `indices` count from the mesh's first vertex. */
export type TreeMesh = {
  readonly vertices: Float32Array<ArrayBuffer>;
  readonly indices: Uint16Array<ArrayBuffer>;
};

/** How far a card's normal is bent from its own face toward the crown's outside, so the cards light as one rounded mass. */
const BEND: Readonly<Record<Card['material'], number>> = {
  leaves: 0.8,
  needles: 0.65,
  frond: 0.3,
};

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Out of the crown at `p`: the way its ellipsoid faces there. */
const outOf = ({ middle, radii }: Crown, p: Vec3): Vec3 => {
  const [x, y, z] = sub(p, middle);
  const out: Vec3 = [x / radii[0] ** 2, y / radii[1] ** 2, z / radii[2] ** 2];
  return length(out) < 1e-9 ? [0, 1, 0] : unit(out);
};

/** The share of the sky's light that reaches `p` in the crown: least at its heart and under it. */
function lightIn({ middle, radii }: Crown, p: Vec3): number {
  const [x, y, z] = sub(p, middle);
  const deep = Math.hypot(x / radii[0], y / radii[1], z / radii[2]);
  return (
    (0.3 + 0.7 * smooth(0.2, 1, deep)) *
    (0.72 + 0.28 * smooth(-1, 0.6, y / radii[1]))
  );
}

type Sink = { readonly vertices: number[]; readonly triangles: number[] };

function sweepTube({ points, radii, sides }: Tube, crown: Crown, to: Sink) {
  const first = to.vertices.length / TREE_VERTEX_FLOATS;
  let across: Vec3 = [1, 0, 0];
  let run = 0;
  for (const [k, point] of points.entries()) {
    const before = points[Math.max(0, k - 1)] ?? point;
    const after = points[Math.min(points.length - 1, k + 1)] ?? point;
    const along = unit(sub(after, before));
    // Carried from ring to ring, so the tube never twists.
    const flat = sub(across, scaled(along, dot(across, along)));
    across = length(flat) < 1e-6 ? unit(cross(along, [0, 0, 1])) : unit(flat);
    const other = cross(along, across);
    run += length(sub(point, before)) * (k === 0 ? 0 : 1);
    const radius = radii[k] ?? 0;
    // Dark at the foot, where the ground and the trunk shade each other.
    const light =
      lightIn(crown, point) * (0.5 + 0.5 * smooth(0, 0.07, point[1]));
    for (let s = 0; s <= sides; s++) {
      const turn = (s / sides) * 2 * Math.PI;
      const out = sum(
        scaled(across, Math.cos(turn)),
        scaled(other, Math.sin(turn)),
      );
      to.vertices.push(
        ...sum(point, scaled(out, radius)),
        ...out,
        s / sides,
        run,
        TREE_MATERIALS.indexOf('bark'),
        light,
        point[1] ** 2 * 0.5,
        0,
      );
    }
  }
  const ring = sides + 1;
  for (let k = 0; k + 1 < points.length; k++) {
    for (let s = 0; s < sides; s++) {
      const a = first + k * ring + s;
      to.triangles.push(a, a + ring, a + 1, a + 1, a + ring, a + ring + 1);
    }
  }
}

function layCard({ corners, uv, material, own }: Card, crown: Crown, to: Sink) {
  const first = to.vertices.length / TREE_VERTEX_FLOATS;
  const [a, b, c, d] = corners;
  const face = unit(cross(sub(b, a), sub(d, a)));
  const middle = scaled(sum(sum(a, b), sum(c, d)), 0.25);
  // A frond shows the sky its upper face; any other card, the crown's outside.
  const toward =
    material === 'frond' ? ([0, 1, 0] as const) : outOf(crown, middle);
  const facing = dot(face, toward) < 0 ? scaled(face, -1) : face;
  const [u0, v0, u1, v1] = uv;
  const uvs = [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ] as const;
  for (const [n, corner] of corners.entries()) {
    const bend = BEND[material];
    const normal = unit(
      sum(scaled(facing, 1 - bend), scaled(outOf(crown, corner), bend)),
    );
    to.vertices.push(
      ...corner,
      ...normal,
      ...(uvs[n] ?? uvs[0]),
      TREE_MATERIALS.indexOf(material),
      lightIn(crown, corner),
      corner[1] * (0.4 + Math.hypot(corner[0], corner[2])),
      own,
    );
  }
  to.triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

/** `skeleton` as triangles: its tubes swept, its cards laid, every vertex told its light. */
export function treeMesh({ tubes, cards, crown }: TreeSkeleton): TreeMesh {
  const sink: Sink = { vertices: [], triangles: [] };
  for (const tube of tubes) sweepTube(tube, crown, sink);
  for (const card of cards) layCard(card, crown, sink);
  return {
    vertices: new Float32Array(sink.vertices),
    indices: new Uint16Array(sink.triangles),
  };
}
