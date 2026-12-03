import { cross, dot, length, R, sub, type Vec3 } from '@/island/shared/globe';
import {
  channelDepth,
  type RiverNetwork,
  shoreOf,
  STATION,
} from '@/island/entities/terrain';

/**
 * Floats a ribbon's vertex holds, as `RiverVertex` reads them: its station's
 * place from the planet's centre in metres, as the float nearest each
 * coordinate and what that float leaves over; the unit way across the river
 * and how far along it the vertex lies, metres, the middle at 0; the height
 * the water stands at; how deep it is over the bed there, metres; and how far
 * down its reach the station lies, metres.
 */
export const RIBBON_FLOATS = 13;

/** Vertices a station holds: a shore, the middle, the other shore. */
const ACROSS = 3;

/** A bank on the inside of a bend reaches at most this share of the bend's radius. */
const INSIDE_BEND = 0.9;

/** The radius of the circle through `a`, `b` and `c`, in their units; infinite on a line. */
function bendRadius(a: Vec3, b: Vec3, c: Vec3): number {
  const ab = length(sub(b, a));
  const bc = length(sub(c, b));
  const ca = length(sub(a, c));
  const twiceArea = length(cross(sub(b, a), sub(c, a)));
  return twiceArea > 0 ? (ab * bc * ca) / (2 * twiceArea) : Infinity;
}

/**
 * Every river of a network as a ribbon of water at its water's height, out to
 * its shores (`shoreOf`), where the carved banks climb out of it, so the land
 * draws the shoreline: three vertices a station, all at the station itself,
 * which the shader moves apart, and four triangles a segment. A bank on the
 * inside of a bend tighter than the river is wide is drawn short of the bend's
 * centre, so a ribbon never folds over itself; a reach ending where another
 * starts — a tributary at its confluence — ends square to that one's flow, so
 * its end lies along the river it joins. `RIBBON_FLOATS` a vertex, and 32-bit
 * indices.
 */
export function riverRibbons({ stations, segments }: RiverNetwork) {
  const count = stations.length / STATION;
  const joined = new Uint8Array(count);
  for (const segment of segments) joined[segment] = 1;
  const at = (k: number, axis: number) => stations[k * STATION + axis] ?? 0;
  const place = (k: number): Vec3 => [at(k, 0), at(k, 1), at(k, 2)];
  const opens = (k: number) =>
    joined[k] === 1 && (k === 0 || joined[k - 1] !== 1);
  /** Each reach's first station, by its place, to the way its river leaves it. */
  const heads = new Map<string, Vec3>();
  for (let k = 0; k < count; k += 1)
    if (opens(k)) heads.set(place(k).join(','), sub(place(k + 1), place(k)));

  const vertices = new Float32Array(count * ACROSS * RIBBON_FLOATS);
  const indices: number[] = [];
  let down = 0;
  for (let k = 0; k < count; k += 1) {
    const before = k > 0 && joined[k - 1] === 1 ? k - 1 : k;
    const after = joined[k] === 1 ? k + 1 : k;
    if (before === after) continue;
    const p = place(k);
    if (before === k) down = 0;
    else down += R * length(sub(p, place(before)));
    const along =
      after === k
        ? (heads.get(p.join(',')) ?? sub(p, place(before)))
        : sub(place(after), place(before));
    const sideways = cross(p, along);
    const across = sideways.map((x) => x / (length(sideways) || 1));
    const water = at(k, 3);
    const flow = at(k, 4);
    const shore = shoreOf(flow);
    const radius =
      before !== k && after !== k
        ? R * bendRadius(place(before), p, place(after))
        : Infinity;
    // Which side the bend's centre lies on: toward the mean of its neighbours.
    const inward = dot(
      sideways,
      sub(sub(place(before), p), sub(p, place(after))),
    );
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
          side === 0 ? channelDepth(flow) : 0,
          down,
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
