import { cross, dot, length, R, sub, type Vec3 } from '@/island/shared/globe';
import {
  channelDepth,
  floodOf,
  type RiverNetwork,
  riverWidth,
  STATION,
} from '@/island/entities/terrain';

/**
 * Floats a ribbon's vertex holds, as `RiverVertex` reads them: its station's
 * place from the planet's centre in metres, as the float nearest each
 * coordinate and what that float leaves over; the unit way across the river
 * and how far along it the vertex lies, metres, the middle at 0; the height
 * the water stands at; how deep it is over the bed there, metres; how far
 * down its reach the station lies, metres; and the station's own: how deep
 * its middle is, and the share of the ribbon's reach its channel's half-width
 * takes, the rest being the shelf and the meanders' swing.
 */
export const RIBBON_FLOATS = 15;

/** Vertices a station holds: a shore, the middle, the other shore. */
const ACROSS = 3;

/** A bank on the inside of a bend reaches at most this share of the bend's radius. */
const INSIDE_BEND = 0.9;

/** No station: a course's end. */
const NONE = -1;

/** The radius of the circle through `a`, `b` and `c`, in their units; infinite on a line. */
function bendRadius(a: Vec3, b: Vec3, c: Vec3): number {
  const ab = length(sub(b, a));
  const bc = length(sub(c, b));
  const ca = length(sub(a, c));
  const twiceArea = length(cross(sub(b, a), sub(c, a)));
  return twiceArea > 0 ? (ab * bc * ca) / (2 * twiceArea) : Infinity;
}

/**
 * Every river of a network as a level ribbon of water at its water's height,
 * out past its banks over the shelf beyond them (`floodOf`), so the carved
 * ground's own relief draws the shoreline where it climbs out of the water, as
 * it draws the sea's: three vertices a station, all at the station itself,
 * which the shader moves apart, and four triangles a segment. The course runs
 * on through a confluence, the largest river arriving there into the one
 * leaving it, so the two meet along one line across. A bank on the inside of a
 * bend tighter than the river is wide is drawn short of the bend's centre, so
 * a ribbon never folds over itself. `RIBBON_FLOATS` a vertex, and 32-bit
 * indices.
 */
export function riverRibbons({ stations, segments }: RiverNetwork) {
  const count = stations.length / STATION;
  const joined = new Uint8Array(count);
  for (const segment of segments) joined[segment] = 1;
  const at = (k: number, axis: number) => stations[k * STATION + axis] ?? 0;
  const place = (k: number): Vec3 => [at(k, 0), at(k, 1), at(k, 2)];
  /** Stations at one place — the reaches meeting at a confluence — share it. */
  const keyOf = (k: number) => place(k).join(',');
  const opens = (k: number) =>
    joined[k] === 1 && (k === 0 || joined[k - 1] !== 1);
  const closes = (k: number) => k > 0 && joined[k - 1] === 1 && joined[k] !== 1;
  // The course runs on through a confluence: a reach's last station leads to
  // the station after the leaving reach's first, which shares its place, and
  // that first station is led to from the largest arrival's next-to-last.
  const next = Int32Array.from({ length: count }, (_, k) =>
    joined[k] === 1 ? k + 1 : NONE,
  );
  const previous = Int32Array.from({ length: count }, (_, k) =>
    k > 0 && joined[k - 1] === 1 ? k - 1 : NONE,
  );
  const heads = new Map<string, number>();
  for (let k = 0; k < count; k += 1) if (opens(k)) heads.set(keyOf(k), k);
  const largest = new Map<string, number>();
  for (let k = 0; k < count; k += 1) {
    const head = heads.get(keyOf(k));
    if (!closes(k) || head === undefined) continue;
    next[k] = head + 1;
    const known = largest.get(keyOf(k));
    if (known === undefined || at(known, 4) < at(k, 4)) {
      largest.set(keyOf(k), k);
      previous[head] = k - 1;
    }
  }
  /** The station `metres` or more along the course from `k`, by `step`; the last there is short of it. */
  const along = (k: number, step: Int32Array, metres: number) => {
    let reached = k;
    let gone = 0;
    while (gone < metres && (step[reached] ?? NONE) !== NONE) {
      const further = step[reached] ?? NONE;
      gone += R * length(sub(place(further), place(reached)));
      reached = further;
    }
    return reached;
  };

  const vertices = new Float32Array(count * ACROSS * RIBBON_FLOATS);
  const indices: number[] = [];
  let down = 0;
  for (let k = 0; k < count; k += 1) {
    const before = previous[k] ?? NONE;
    const after = next[k] ?? NONE;
    if (before === NONE && after === NONE) continue;
    const p = place(k);
    if (opens(k)) down = 0;
    else down += R * length(sub(p, place(k - 1)));
    const way =
      after === NONE
        ? sub(p, place(before))
        : sub(place(after), before === NONE ? p : place(before));
    const sideways = cross(p, way);
    const across = sideways.map((x) => x / (length(sideways) || 1));
    const water = at(k, 3);
    const flow = at(k, 4);
    const shore = floodOf(flow);
    // The bend over a stretch of the course as long as the river is wide
    // either side, so a bank on its inside never reaches past its centre
    // however closely the stations lie.
    const back = place(along(k, previous, shore));
    const ahead = place(along(k, next, shore));
    const radius = R * bendRadius(back, p, ahead);
    const depth = channelDepth(flow);
    const channel = Math.min(riverWidth(flow) / 2 / shore, 1);
    // Which side the bend's centre lies on: toward the mean of the two ends.
    const inward = dot(sideways, sub(sub(back, p), sub(p, ahead)));
    const high = p.map((x) => Math.fround(x * (R + water)));
    const low = p.map((x, axis) => x * (R + water) - (high[axis] ?? 0));
    for (const [slot, side] of [-1, 0, 1].entries()) {
      const inside = side * inward > 0;
      const reach = inside ? Math.min(shore, INSIDE_BEND * radius) : shore;
      vertices.set(
        [
          ...high,
          ...low,
          ...across,
          side * reach,
          water,
          side === 0 ? depth : 0,
          down,
          depth,
          channel,
        ],
        (ACROSS * k + slot) * RIBBON_FLOATS,
      );
    }
    if (joined[k] === 1) {
      const a = ACROSS * k;
      const b = a + ACROSS;
      indices.push(
        a,
        a + 1,
        b,
        b,
        a + 1,
        b + 1,
        a + 1,
        a + 2,
        b + 1,
        b + 1,
        a + 2,
        b + 2,
      );
    }
  }
  return { vertices, indices: Uint32Array.from(indices) };
}
