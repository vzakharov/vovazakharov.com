import { cross3, dot3, scaled, unit3, type Vec3 } from '@/gpu/shared/view';

import { type Arch, ARCH_BOARD, PIER_WIDE } from '@/cube/shared/lib/arch';
import { CEILING_HEIGHT, METRE, WALL_HALF } from '@/cube/shared/lib/room-shape';
import type { Surface } from '@/cube/shared/lib/surface';

import {
  type DoorWall,
  leaning,
  minus,
  type Quad,
  type Room,
  wallFrame,
} from '../../room';
import { roomBeyond } from '../../wall';

/** How far an arch stands out of either face of its wall. */
const PROUD = 0.1 * METRE;
/** How long a block of it is along the opening, about. */
const BLOCK = 0.32 * METRE;
/** Half of how long the one at its crown is. */
const KEY_HALF = 0.14 * METRE;
/** The cosine of the sharpest turn that is part of a curve. */
const CURVED = Math.cos(Math.PI / 6);

/** A point or a direction on an arch's wall: along it, and up. */
type Flat = readonly [along: number, up: number];

/** A point on the edge of the opening: where it is, the way out of it there, and the point of the arch's outer edge over it. */
type Rim = { at: Flat; out: Flat; over: Flat };

/** A straight stretch of that edge. */
type Stretch = { from: Rim; to: Rim };

const mixed = (a: Flat, b: Flat, share: number): Flat => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
];

const rimBetween = ({ from, to }: Stretch, share: number): Rim => ({
  at: mixed(from.at, to.at, share),
  out: mixed(from.out, to.out, share),
  over: mixed(from.over, to.over, share),
});

/**
 * Half of `arch`'s opening from the floor to its crown, by the wall's north or
 * west end: its pier, and the curve over that.
 */
function rimOf({ spring, crown, half }: Arch): Stretch[] {
  const points: Flat[] = [
    [PIER_WIDE, 0],
    ...half.map(
      ([along, up]): Flat => [
        PIER_WIDE + along * (0.5 - PIER_WIDE),
        spring + up * (crown - spring),
      ],
    ),
  ];
  const outs = points.slice(1).map((to, nth): Flat => {
    const from = points[nth] ?? to;
    const [along, up] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(along, up);
    return [-up / long, along / long];
  });
  const overs = points.map((at, nth): Flat => {
    const before = outs[nth - 1];
    // The other half meets this one at the crown as its mirror.
    const after: Flat | undefined =
      outs[nth] ?? (before && [-before[0], before[1]]);
    const [one, other] = [before ?? after, after ?? before];
    if (one === undefined || other === undefined) return at;
    const by = PIER_WIDE / (1 + one[0] * other[0] + one[1] * other[1]);
    return [
      Math.max(0, at[0] + (one[0] + other[0]) * by),
      nth === 0
        ? at[1]
        : Math.min(CEILING_HEIGHT, at[1] + (one[1] + other[1]) * by),
    ];
  });
  /** The way out at an end of a stretch: halfway to the next one's, where the two are of one curve. */
  const outAt = (own: Flat, next: Flat | undefined): Flat =>
    next !== undefined && own[0] * next[0] + own[1] * next[1] > CURVED
      ? mixed(own, next, 0.5)
      : own;
  return outs.flatMap((out, nth) => {
    const [from, to] = [points[nth], points[nth + 1]];
    const [overFrom, overTo] = [overs[nth], overs[nth + 1]];
    if (!from || !to || !overFrom || !overTo) return [];
    return {
      from: { at: from, out: outAt(out, outs[nth - 1]), over: overFrom },
      to: { at: to, out: outAt(out, outs[nth + 1]), over: overTo },
    };
  });
}

/** `rim` cut where its blocks end, each piece with the block's colour. */
function laidOf(
  rim: readonly Stretch[],
  { blocks, key }: Arch,
): Array<Stretch & { paint: number }> {
  const longs = rim.map(({ from, to }) =>
    Math.hypot(to.at[0] - from.at[0], to.at[1] - from.at[1]),
  );
  const keyed = longs.reduce((all, long) => all + long, 0) - KEY_HALF;
  const count = Math.round(keyed / BLOCK);
  const each = keyed / count;
  const ends = Array.from({ length: count }, (_, nth) => each * (nth + 1));
  let gone = 0;
  return rim.flatMap((stretch, nth) => {
    const [start, long] = [gone, longs[nth] ?? 0];
    gone += long;
    const cuts = ends
      .map((end) => (end - start) / long)
      .filter((share) => share > 1e-6 && share < 1 - 1e-6);
    const shares = [0, ...cuts, 1];
    return shares.slice(1).map((to, after) => {
      const from = shares[after] ?? 0;
      const middle = start + ((from + to) / 2) * long;
      const block = Math.floor(middle / each);
      return {
        from: rimBetween(stretch, from),
        to: rimBetween(stretch, to),
        paint: block >= count ? key : blocks[block % 2 === 0 ? 0 : 1],
      };
    });
  });
}

type PaneStuff = { surface: Surface; paint?: number };

/**
 * `arch` in `wall`, each quad in the frame of the room it faces into: two piers
 * and the curve over them with the block for its board, out of both faces of the
 * wall, and what is left of the wall over that. `footOf` is how high the lowest of a room's floor is, from
 * 0 down, where its wall starts.
 */
export function archedWall(
  wall: DoorWall,
  arch: Arch,
  footOf: (room: Room) => number,
): Quad[] {
  const { run, at, own } = wallFrame(wall);
  const { n, x, y } = wall;
  const room = { n, x, y };
  const laid = laidOf(rimOf(arch), arch);
  const deep = WALL_HALF + PROUD;

  const drawn = (isMirrored: boolean, side: -1 | 1): Quad[] => {
    const point = ([along, up]: Flat, across: number): Vec3 =>
      at(isMirrored ? 1 - along : along, side * across, up);
    const way = ([along, up]: Flat): Vec3 =>
      unit3(run(isMirrored ? -along : along, 0, up));
    /** The face with those corners that `toward` points out of; none where it has no width. */
    const pane = (
      [a, b, c, d]: Quad['corners'],
      toward: Vec3,
      stuff: PaneStuff,
      bent?: readonly [Vec3, Vec3],
    ): Quad[] => {
      const over = cross3(minus(c, a), minus(d, b));
      if (Math.hypot(...over) < 1e-7) return [];
      const isOut = dot3(over, toward) > 0;
      const normal = unit3(over);
      const [from, to] = bent ?? [toward, toward];
      return [
        {
          ...stuff,
          room,
          corners: isOut ? [a, b, c, d] : [a, d, c, b],
          normal: isOut ? normal : scaled(normal, -1),
          ...(bent && {
            normals: isOut ? [from, to, to, from] : [from, from, to, to],
          }),
        },
      ];
    };
    const facing = run(0, side, 0);
    /** Half of the block the board over the crown is on: its face, its underside and its end. */
    const boarded = (): Quad[] => {
      const { width, height, hungAt, out } = ARCH_BOARD;
      const end = 0.5 - width / 2;
      const [foot, top] = [hungAt - height / 2, hungAt + height / 2];
      const stuff = { surface: 'plastic', paint: arch.key } as const;
      return [
        ...pane(
          [
            point([end, foot], out),
            point([0.5, foot], out),
            point([0.5, top], out),
            point([end, top], out),
          ],
          facing,
          stuff,
        ),
        ...pane(
          [
            point([end, foot], 0),
            point([0.5, foot], 0),
            point([0.5, foot], out),
            point([end, foot], out),
          ],
          way([0, -1]),
          stuff,
        ),
        ...pane(
          [
            point([end, foot], 0),
            point([end, top], 0),
            point([end, top], out),
            point([end, foot], out),
          ],
          way([-1, 0]),
          stuff,
        ),
      ];
    };
    const ring = laid.flatMap(({ from, to, paint }) => {
      const stuff = { surface: 'plastic', paint } as const;
      const outs = [way(from.out), way(to.out)] as const;
      const ins = [
        way([-from.out[0], -from.out[1]]),
        way([-to.out[0], -to.out[1]]),
      ] as const;
      const isOnEdge = Math.max(from.over[0], to.over[0]) < 1e-9;
      return [
        ...pane(
          [
            point(from.at, 0),
            point(to.at, 0),
            point(to.at, deep),
            point(from.at, deep),
          ],
          ins[0],
          stuff,
          ins,
        ),
        ...pane(
          [
            point(from.at, deep),
            point(to.at, deep),
            point(to.over, deep),
            point(from.over, deep),
          ],
          facing,
          stuff,
        ),
        ...(isOnEdge
          ? []
          : pane(
              [
                point(from.over, WALL_HALF),
                point(to.over, WALL_HALF),
                point(to.over, deep),
                point(from.over, deep),
              ],
              outs[0],
              stuff,
              outs,
            )),
        ...pane(
          [
            point(from.over, WALL_HALF),
            point(to.over, WALL_HALF),
            point([to.over[0], CEILING_HEIGHT], WALL_HALF),
            point([from.over[0], CEILING_HEIGHT], WALL_HALF),
          ],
          facing,
          { surface: 'wall' },
        ),
      ];
    });
    return [...ring, ...boarded()];
  };

  /** The wall under the opening, down to the lowest of the floor there. */
  const under = (side: -1 | 1): Quad[] => {
    const foot = footOf(roomBeyond({ ...wall, toward: side }));
    return foot < 0
      ? [
          leaning(
            at(0, side * WALL_HALF, foot),
            [run(1, 0, 0), run(0, 0, -foot)],
            run(0, side, 0),
            'wall',
          ),
        ]
      : [];
  };

  return own(
    ([-1, 1] as const).flatMap((side) => [
      ...drawn(false, side),
      ...drawn(true, side),
      ...under(side),
    ]),
  );
}
