import { R } from '@/island/shared/globe';
import {
  type RiverNetwork,
  riverWidth,
  STATION,
} from '@/island/entities/terrain';

/**
 * Floats a ribbon's vertex holds, as `RiverVertex` reads them: its place from
 * the planet's centre in metres, as the float nearest each coordinate and
 * what that float leaves over; the unit way to its bank and half the river's
 * width there, metres; and the height its water stands at.
 */
export const RIBBON_FLOATS = 11;

/** A world's rivers as triangles: `RIBBON_FLOATS` a vertex, and 32-bit indices. */
type Ribbons = {
  readonly vertices: Float32Array<ArrayBuffer>;
  readonly indices: Uint32Array<ArrayBuffer>;
};

/**
 * Every river of a network as a flat ribbon at its water's height: two
 * vertices a station, one for each bank and both at the station itself, which
 * the shader moves apart, and two triangles a segment.
 */
export function riverRibbons({ stations, segments }: RiverNetwork): Ribbons {
  const count = stations.length / STATION;
  const joined = new Uint8Array(count);
  for (const segment of segments) joined[segment] = 1;
  const at = (k: number, axis: number) => stations[k * STATION + axis] ?? 0;
  const vertices = new Float32Array(count * 2 * RIBBON_FLOATS);
  const indices: number[] = [];
  for (let k = 0; k < count; k += 1) {
    const before = k > 0 && joined[k - 1] === 1 ? k - 1 : k;
    const after = joined[k] === 1 ? k + 1 : k;
    if (before === after) continue;
    const p = [at(k, 0), at(k, 1), at(k, 2)] as const;
    const along = [
      at(after, 0) - at(before, 0),
      at(after, 1) - at(before, 1),
      at(after, 2) - at(before, 2),
    ] as const;
    const across = [
      p[1] * along[2] - p[2] * along[1],
      p[2] * along[0] - p[0] * along[2],
      p[0] * along[1] - p[1] * along[0],
    ] as const;
    const length = Math.hypot(...across) || 1;
    const water = at(k, 3);
    const half = riverWidth(at(k, 4)) / 2;
    for (const [bank, sign] of [1, -1].entries()) {
      const high = p.map((x) => Math.fround(x * (R + water)));
      vertices.set(
        [
          ...high,
          ...p.map((x, axis) => x * (R + water) - (high[axis] ?? 0)),
          ...across.map((x) => (sign * x) / length),
          half,
          water,
        ],
        (2 * k + bank) * RIBBON_FLOATS,
      );
    }
    if (joined[k] === 1) {
      const a = 2 * k;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  return { vertices, indices: Uint32Array.from(indices) };
}
