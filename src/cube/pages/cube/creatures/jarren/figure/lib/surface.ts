import {
  cross,
  dot,
  type InRoomOf,
  type Located,
  minus,
  plus,
  type Quad,
  type Stuff,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

/**
 * Where a point of hers is in the room. Hers are `[x, y, out]`: the pixels of
 * the sheet, across it and down it, and out of it towards whoever looks.
 * `drawn` is where on the sheet the part it belongs to was.
 */
export type Putting = (point: Vec3, drawn: Vec3) => Vec3;

/** Where a part is put, and in which room. */
export type Drafting = InRoomOf & { place: Putting };

/** What carries a point of hers as drawn to where it is as she holds herself. */
export type Moving = (point: Vec3) => Vec3;

/** What was on the sheet at `drawn`. */
type Drawn = { drawn: Vec3 };

/** Something of hers at a point. */
export type FromSheet = Drawn & Located;

/** A surface that faces `out`, by a way of length 1. */
type Outward = { out: Vec3 };

/** A point, and the way a surface faces there. */
type Put = Located & Outward;

/** A place on a surface of hers. */
export type Spot = Drawn & Put;

/** `spot` carried by `moving`. */
export function spotCarried(spot: Spot, moving: Moving): Spot {
  const at = moving(spot.at);
  return { ...spot, at, out: minus(moving(plus(spot.at, spot.out)), at) };
}

/** A way square to `way`, of length 1. */
const squareTo = (way: Vec3): Vec3 =>
  unit(cross(way, Math.abs(way[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0]));

/** The way the surface at `spot` faces once it is put in the room, however flat that leaves it. */
function facingAt(place: Putting, { at, out, drawn }: Spot): Vec3 {
  const here = place(at, drawn);
  const way = (by: Vec3) => minus(place(plus(at, by), drawn), here);
  const aside = squareTo(out);
  const square = cross(way(aside), way(cross(out, aside)));
  return unit(dot(square, way(out)) < 0 ? times(square, -1) : square);
}

/** The face through four points in turn round it, seen from the side they face. */
function facedBy(
  room: Drafting['room'],
  [a, b, c, d]: readonly [Put, Put, Put, Put],
  stuff: Stuff,
): Quad {
  const normal = unit(plus(plus(a.out, b.out), plus(c.out, d.out)));
  const round = cross(minus(c.at, a.at), minus(d.at, b.at));
  const made = { normal, room, ...stuff };
  return dot(round, normal) >= 0
    ? {
        corners: [a.at, b.at, c.at, d.at],
        normals: [a.out, b.out, c.out, d.out],
        ...made,
      }
    : {
        corners: [d.at, c.at, b.at, a.at],
        normals: [d.out, c.out, b.out, a.out],
        ...made,
      };
}

/** The flat face through four points that were at `drawn` on the sheet, seen from the side `out` is. */
export function flat(
  { room, place }: Drafting,
  corners: readonly [Vec3, Vec3, Vec3, Vec3],
  { out, drawn }: Drawn & Outward,
  stuff: Stuff,
): Quad {
  const facing = facingAt(place, { at: corners[0], out, drawn });
  const put = (at: Vec3): Put => ({ at: place(at, drawn), out: facing });
  const [a, b, c, d] = corners;
  return facedBy(room, [put(a), put(b), put(c), put(d)], stuff);
}

/** A pen's line laid on a surface through `spots`, `thick` pixels wide. */
export function penned(
  { room, place }: Drafting,
  spots: readonly Spot[],
  thick: number,
  stuff: Stuff,
): Quad[] {
  const facing = spots.map((spot) => facingAt(place, spot));
  return spots.slice(1).flatMap((to, i) => {
    const from = spots[i] ?? to;
    const [outFrom, outTo] = [facing[i], facing[i + 1]];
    const run = minus(to.at, from.at);
    if (Math.hypot(...run) < 0.5 || !outFrom || !outTo) return [];
    const along = unit(run);
    const aside = times(unit(cross(along, from.out)), thick / 2);
    const over = times(along, thick * 0.3);
    const [start, end] = [minus(from.at, over), plus(to.at, over)];
    return [
      facedBy(
        room,
        [
          { at: place(minus(start, aside), from.drawn), out: outFrom },
          { at: place(minus(end, aside), to.drawn), out: outTo },
          { at: place(plus(end, aside), to.drawn), out: outTo },
          { at: place(plus(start, aside), from.drawn), out: outFrom },
        ],
        stuff,
      ),
    ];
  });
}

/** What lies between rows of as many spots each, seen from the side they face. */
export function quilted(
  { room, place }: Drafting,
  rows: ReadonlyArray<readonly Spot[]>,
  stuff: Stuff,
): Quad[] {
  const put = rows.map((row) =>
    row.map(
      (spot): Put => ({
        at: place(spot.at, spot.drawn),
        out: facingAt(place, spot),
      }),
    ),
  );
  return put.slice(1).flatMap((inner, nth) => {
    const outer = put[nth] ?? inner;
    return outer.slice(1).flatMap((next, i) => {
      const [from, to, over] = [outer[i], inner[i + 1], inner[i]];
      return from && to && over
        ? [facedBy(room, [from, next, to, over], stuff)]
        : [];
    });
  });
}
